// Verzweigung in Ketten: Ein To-Do schaltet mehrere parallele frei (Umzugstermin → Bescheid sagen, Absperrung, Auto),
// auch mit einem gemeinsamen Ende danach. Anlegen über die „+“-Linien, Anzeige, Abhaken, Tagesplan und Fokusmodus.
const verzweigung = async (todos, change = () => {}) => {
 const d = testData();
 Object.assign(d.tasks, { UM: { ...d.tasks.K1, id: 'UM', t: 'Umzug', prio: 50 } });
 todos.forEach(([id, ...needs], ord) => { d.tasks[id] = { ...d.tasks.g8, id, t: 'To-Do ' + id, in: 'UM', ord, needs }; });
 change(d);
 localStorage.setItem(KEY, JSON.stringify(d));
 await loadApp();
 await zeige(false);
};
const umzugZeile = id => $(`.tc[data-id="UM"] .titem[data-id="${id}"]`);
const umzugArt = id => umzugZeile(id).style.getPropertyValue('--d') + [...umzugZeile(id).querySelectorAll('.trow>.rl')].map(r => ' ' + r.className.split(' ')[1].slice(1) + r.style.getPropertyValue('--r')).join('');
const umzugOrdnung = () => Object.values(saved().tasks).filter(t => t.in === 'UM' && !t.done).sort((a, b) => a.ord - b.ord).map(t => t.id).join();
const wartetAuf = id => [...saved().tasks[id].needs].sort().join();

test('Verzweigung: „danach“ und dann „parallel“ macht Zweige, die auf dasselbe To-Do warten', async () => {
 await verzweigung([['t']]);
 const neu = async (id, linie, texte) => {
  await plusLinien(titleOf(id));
  await click('.eline.e' + linie);
  for (const text of texte) { $('.tinsrow .tinput').value = text; await pressKey($('.tinsrow .tinput'), 'Enter'); }
  await pressKey($('.tinsrow .tinput'), 'Escape');
  return texte.map(text => Object.values(saved().tasks).find(t => t.t === text).id);
 };
 const [a] = await neu('t', 'after', ['Leuten Bescheid sagen']);
 const [b, c] = await neu(a, 'parallel', ['Absperrung beantragen', 'Auto mieten']);
 expect($$('.eline').length === 0, 'Pluslinien bleiben stehen');
 expect([a, b, c].every(id => wartetAuf(id) === 't'), 'Die Zweige warten nicht alle auf den Termin');
 expect(umzugOrdnung() === ['t', a, b, c].join(), 'Reihenfolge falsch: ' + umzugOrdnung());
 expect(umzugZeile('t').classList.contains('lkd') && [a, b, c].map(umzugArt).join('|') === '1 tee0|1 tee0|1 end0', 'Linien falsch: ' + [a, b, c].map(umzugArt).join('|'));
 expect([a, b, c].every(id => umzugZeile(id).classList.contains('wait')), 'Zweige sind nicht ausgegraut');
 // Termin gefunden: alle drei auf einmal startklar, Rückgängig sperrt sie wieder
 await click('.tc[data-id="UM"] .titem[data-id="t"] .check');
 await sleep(400);
 expect([a, b, c].every(id => !umzugZeile(id).matches('.wait, .rails')), 'Nach dem Abhaken sind nicht alle Zweige startklar');
 await undoLast();
 expect([a, b, c].every(id => umzugZeile(id).classList.contains('wait') && wartetAuf(id) === 't'), 'Rückgängig stellt die Verzweigung nicht wieder her');
});
test('Parallel zu einem startklaren To-Do ist startklar, Ziehen unter die Kette macht unabhängig', async () => {
 await verzweigung([['t'], ['a', 't']]);
 win.eval(`insertTodo('Frei', getTask('UM'), 'parallel', 't'); save(); render()`);
 const frei = Object.values(saved().tasks).find(t => t.t === 'Frei').id;
 expect(!wartetAuf(frei) && !umzugZeile(frei).classList.contains('wait') && saved().tasks.a.needs.includes(frei), 'Paralleles zum startklaren ist nicht startklar, oder das danach wartet nicht auf beide');
 win.eval(`placeTodo('${frei}', 'UM', 'a', 'after', false); save(); render()`);
 expect(!wartetAuf(frei) && wartetAuf('a') === 't' && umzugOrdnung() === 't,a,' + frei, 'Unter die Kette gezogen ist es nicht unabhängig');
});
test('Verzweigung mit gemeinsamem Ende: Zweige öffnen und schließen sich an einer Linie', async () => {
 await verzweigung([['t'], ['a', 't'], ['b', 't'], ['b2', 'b'], ['z', 'a', 'b2']]);
 expect(umzugOrdnung() === 't,a,b,b2,z' && wartetAuf('b') === 't' && wartetAuf('z') === 'a,b2', 'Verbindungen haben sich beim Laden verändert');
 expect(['a', 'b', 'b2'].map(umzugArt).join('|') === '1 tee0|1 tee0|1 tee0' && umzugZeile('z').classList.contains('lku'), 'Linien falsch: ' + ['a', 'b', 'b2'].map(umzugArt).join('|'));
 // Neuer Zweig neben a: wartet auf t, z wartet auch auf ihn
 await plusLinien(titleOf('a'));
 await click('.eline.eparallel');
 $('.tinsrow .tinput').value = 'Dazu';
 await pressKey($('.tinsrow .tinput'), 'Enter');
 await pressKey($('.tinsrow .tinput'), 'Escape');
 const neu = Object.values(saved().tasks).find(t => t.t === 'Dazu').id;
 expect(wartetAuf(neu) === 't' && saved().tasks.z.needs.includes(neu), 'Neuer Zweig ist nicht zwischen t und z');
 // Löschen des Anfangs: die Zweige bleiben, z wartet weiter auf alle
 win.eval(`deleteTask('t'); save(); render()`);
 expect(!wartetAuf('a') && !wartetAuf('b') && saved().tasks.z.needs.length === 3, 'Nach dem Löschen stimmen die Verbindungen nicht');
});
test('Verzweigung: davor, danach und Herauslösen erhalten die Zweige', async () => {
 await verzweigung([['t'], ['a', 't'], ['b', 't']]);
 const davor = win.eval(`(() => { const n = insertTodo('Neu', getTask('UM'), 'after', 't'); save(); render(); return n.id; })()`);
 expect(wartetAuf('a') === davor && wartetAuf('b') === davor && wartetAuf(davor) === 't', '„danach“ steht nicht zwischen t und allen Zweigen');
 win.eval(`deleteTask('${davor}'); save(); render()`);
 expect(wartetAuf('a') === 't' && wartetAuf('b') === 't', 'Verzweigung schließt sich nach dem Löschen nicht');
 win.eval(`unlinkBefore(getTask('a'), 't'); save(); render()`);
 expect(!wartetAuf('a') && wartetAuf('b') === 't' && umzugOrdnung() === 't,b,a', 'Gelöster Zweig: ' + umzugOrdnung());
 // „Erst freischalten nach …“ auf ein To-Do, auf das schon etwas wartet: weiterer Zweig
 win.eval(`unlockAfter(getTask('a'), getTask('t')); save(); render()`);
 expect(wartetAuf('a') === 't' && wartetAuf('b') === 't', 'Freischaltung macht keine Verzweigung');
});
test('Verzweigung: zwei Gruppen nacheinander, Verschachtelung und überkreuzte Abhängigkeiten', async () => {
 await verzweigung([['a'], ['b'], ['c', 'a', 'b'], ['d', 'a', 'b'], ['e', 'd'], ['f', 'd']]);
 expect(['a', 'b', 'c', 'd', 'e', 'f'].map(umzugArt).join('|') === '1 corner0|1 tee0|1 tee0 knot0|1 end0|2 tee1|2 end1', 'Linien falsch: ' + ['a', 'b', 'c', 'd', 'e', 'f'].map(umzugArt).join('|'));
 // b wartet auf x und y, a nur auf x: lässt sich nicht als Zweige zeichnen, b wartet dann auf a (und so auf x)
 await verzweigung([['x'], ['y'], ['a', 'x'], ['b', 'x', 'y']]);
 expect(wartetAuf('a') === 'x' && wartetAuf('b') === 'a,y', 'Überkreuztes falsch aufgelöst: ' + wartetAuf('a') + ' / ' + wartetAuf('b'));
 // Wartet ein Zweig zusätzlich auf eine andere Karte, steht deren To-Do (Spiegel) in diesem Zweig
 await verzweigung([['t'], ['a', 't', 'g8'], ['b', 't']]);
 expect(wartetAuf('a') === 'g8,t' && wartetAuf('b') === 't', 'Verbindung zur anderen Karte verändert die Zweige');
 expect(['g8', 'a', 'b'].map(umzugArt).join('|') === '1 tee0|1|1 end0' || ['g8', 'a', 'b'].map(umzugArt).join('|') === '1 tee0|1 full0|1 end0', 'Spiegel im Zweig falsch: ' + ['g8', 'a', 'b'].map(umzugArt).join('|'));
});
test('Verzweigung im Tagesplan und im Fokusmodus', async () => {
 await verzweigung([['t'], ['a', 't'], ['b', 't'], ['c', 't']]);
 win.eval(`['a', 'b', 'c'].forEach(id => setToday(id, true)); save(); setView('heute')`);
 await sleep(150);
 expect(saved().tasks.t.today, 'Der Termin kommt nicht mit in den Tagesplan');
 const karte = () => $('#daylist .titem[data-id="t"]')?.closest('.card') || $('#daylist .titem[data-id="a"]')?.closest('.card');
 await click(karte().querySelector('.fcount'));
 expect([...karte().querySelectorAll('.titem')].map(x => x.dataset.id).join() === 't,a,b,c' && karte().querySelector('.titem[data-id="c"] .rl.rend'), 'Zweige stehen im Tagesplan nicht unter dem Termin');
 win.eval(`startFokus('t')`);
 await sleep(200);
 expect($('#fokus .fkketteknopf').textContent.includes('Schritt 1 von 4'), 'Fokus zählt die Zweige nicht: ' + $('#fokus .fkketteknopf').textContent);
 await click('#fokus .fkcheck');
 await sleep(700);
 expect($('#fokus .fktitel').textContent.includes('To-Do a') && $('#fokus .fkketteknopf').textContent.includes('Schritt 2 von 4'), 'Nach dem Termin kommt nicht der erste Zweig');
 await click('#fokus .fkcheck');
 await sleep(700);
 expect($('#fokus .fktitel').textContent.includes('To-Do b') && $('#fokus .fkketteknopf').textContent.includes('Schritt 3 von 4'), 'Danach kommt nicht der nächste Zweig');
 win.eval('closeFokus()');
 await freshApp();
});
test('Paralleles anlegen: Schalter entscheidet, ob es auf dasselbe wartet', async () => {
 const anlegen = async (id, umschalten, texte) => {
  await plusLinien(titleOf(id));
  await click('.eline.eparallel');
  const stand = $('.inswahl')?.getAttribute('aria-checked');
  if (umschalten) await click('.inswahl');
  expect(doc.activeElement === $('.tinsrow .tinput'), 'Der Schalter nimmt dem Feld den Cursor');
  for (const text of texte) { $('.tinsrow .tinput').value = text; await pressKey($('.tinsrow .tinput'), 'Enter'); }
  await pressKey($('.tinsrow .tinput'), 'Escape');
  return [stand, ...texte.map(text => Object.values(saved().tasks).find(t => t.t === text).id)];
 };
 // Neben einem grauen: voreingestellt an. Aus = startklar, das danach wartet auf beide (Foto und Lebenslauf)
 await verzweigung([['termin'], ['foto', 'termin'], ['ab', 'foto']]);
 const [an, lebenslauf, zeugnis] = await anlegen('foto', true, ['Lebenslauf', 'Zeugnis']);
 expect(an === 'true' && !wartetAuf(lebenslauf) && !wartetAuf(zeugnis) && !umzugZeile(lebenslauf).classList.contains('wait'), 'Ausgeschaltet wartet es trotzdem');
 expect(wartetAuf('foto') === 'termin' && saved().tasks.ab.needs.length === 3, 'Das danach wartet nicht auf alle drei');
 expect(umzugOrdnung() === ['termin', 'foto', lebenslauf, zeugnis, 'ab'].join(), 'Reihenfolge falsch: ' + umzugOrdnung());
 // Neben einem startklaren: voreingestellt aus = steht für sich. An = das danach wartet auch darauf
 await verzweigung([['t'], ['a', 't']]);
 const [aus, kartons] = await anlegen('t', false, ['Kartons']);
 expect(aus === 'false' && !wartetAuf(kartons) && wartetAuf('a') === 't' && umzugOrdnung() === 't,a,' + kartons, 'Kartons steht nicht für sich: ' + umzugOrdnung());
 const [, foto] = await anlegen('t', true, ['Foto']);
 expect(!wartetAuf(foto) && wartetAuf('a') === [foto, 't'].sort().join(), 'Das danach wartet nicht auch auf das neue');
 // Nichts zu entscheiden: kein Schalter
 await plusLinien(titleOf(kartons));
 await click('.eline.eparallel');
 expect(!$('.inswahl'), 'Schalter steht da, obwohl nichts zu entscheiden ist');
 await pressKey($('.tinsrow .tinput'), 'Escape');
 // Mitten in einem Zweig verändert es die anderen Zweige nicht
 await verzweigung([['t'], ['a', 't'], ['a2', 'a'], ['b', 't']]);
 await anlegen('a', true, ['Mitten']);
 expect(wartetAuf('b') === 't' && wartetAuf('a') === 't', 'Ein anderer Zweig wartet plötzlich auf mehr: ' + wartetAuf('b'));
 await freshApp();
});
