// Im Plus-Widget der Android-App Eingetragenes übernimmt die App über bruecke.js (powerEintraege), genauso wie eine
// Zeile am runden „+“ am Computer. bruecke() steht in android-widget.js.
test('Android-Plus-Widget: Eingetragenes landet in der Sammlung des Bereichs', async () => {
 try {
  const { messages, plan } = await bruecke();
  const cats = saved().cats;
  expect(plan().bereiche.map(b => b.n).join() === cats.map(c => c.name).join() && cats.some(c => c.id === plan().vorne), 'Bereiche fehlen: ' + JSON.stringify(plan().bereiche));
  const entry = (nr, text, wahl = null, cat = cats[1].id) => ({ nr, cat, text, wahl, zeit: Date.now() });
  const list = [entry('a', 'Milch kaufen'), entry('b', 'Packen', { kind: 'list', rep: null, due: null }),
   entry('c', 'Umzug', { kind: 'theme', rep: null, due: null }),
   entry('d', 'Blumen', { kind: null, rep: { daily: false, days: [1, 3], unit: null, step: 2, from: win.eval('todayKey()') }, due: null }),
   entry('e', 'Müll', { kind: null, rep: { daily: true, days: [1], unit: 'week', step: 3, from: win.eval('todayKey()') }, due: null }),
   entry('f', 'Zahnarzt', { kind: 'single', rep: null, due: '2099-05-04' }), entry('g', 'Verwaist', null, 'gibtsnicht')];
  win.powerEintraege(list);
  win.powerEintraege(list); // noch einmal geschickt, bevor die Bestätigung ankam
  await sleep(500);
  win.powerEintraege(list.slice(0, 1));
  await sleep(200);
  expect(messages.filter(m => m.art === 'eingetragen').map(m => m.nr).join() === 'a,b,c,d,e,f,g', 'Bestätigungen: ' + JSON.stringify(messages.filter(m => m.art === 'eingetragen')));
  const all = Object.values(saved().tasks);
  const find = t => { const hits = all.filter(x => (x.t || '').includes(t)); expect(hits.length === 1, `${t}: ${hits.length}-mal`); return hits[0]; };
  const milk = find('Milch kaufen');
  const card = saved().tasks[milk.in];
  expect(card.cat === cats[1].id && card.area === win.eval('eingangOf(state.cats[1])'), 'Falscher Platz: ' + JSON.stringify(card));
  expect(win.eval(`isList(getTask('${find('Packen').id}'))`), 'Keine Liste');
  expect(find('Umzug').theme, 'Keine Themenkarte');
  expect(find('Blumen').rep.days.join() === '1,3', 'Wochentage: ' + JSON.stringify(find('Blumen').rep));
  expect(find('Müll').rep.interval === 'week' && find('Müll').rep.step === 3, 'Alle x: ' + JSON.stringify(find('Müll').rep));
  expect(find('Zahnarzt').due === '2099-05-04', 'Datum fehlt');
  expect(saved().tasks[find('Verwaist').in].cat === cats[0].id, 'Bereich gelöscht: nicht im ersten Bereich');
 } finally { await freshApp(); }
});
test('Android-Widget „Heute“: Eingetragenes steht im Tagesplan', async () => {
 try {
  const { day, messages } = await bruecke();
  win.powerEintraege([{ nr: 'h', cat: win.eval('state.cats[1].id'), text: 'Paket abholen', wahl: null, heute: true, zeit: Date.now() },
   { nr: 'i', cat: win.eval('state.cats[1].id'), text: '---Abends', wahl: null, heute: true, zeit: Date.now() }]);
  await sleep(300);
  const task = Object.values(saved().tasks).find(t => t.t === 'Paket abholen');
  expect(task && task.today && saved().tasks[task.in].cat === saved().cats[1].id && day(0).includes('Paket abholen'), 'Nicht für heute: ' + JSON.stringify(task));
  expect(saved().dayHeads.some(h => h.t === 'Abends'), 'Abschnitt fehlt');
  expect(messages.at(-1).art === 'eingetragen', 'Bestätigung kommt vor dem neuen Stand');
 } finally { await freshApp(); }
});
test('Android-Widget „Heute“: Tipp öffnet den Tagesplan oder das To-Do an seinem Ort', async () => {
 try {
  await bruecke();
  win.eval(`{ const b = state.cats[1], k = b.subs.at(-1);
   const c = newCard({ id: 'Z1', t: 'Ziel', theme: true, cat: b.id, area: k.id });
   const eins = insertTodo('Zuerst', c, 'at', ''); const zwei = insertTodo('Danach', c, 'at', eins.id);
   zwei.needs = [eins.id]; state.openCat = state.cats[0].id; state.view = 'baum'; save(); render(); }`);
  const id = t => todos().find(x => x.t === t).id;
  win.powerZeigen('');
  expect(saved().view === 'heute', 'Tagesplan nicht offen');
  for (const t of ['Zuerst', 'Danach']) {
   win.powerZeigen(id(t));
   await sleep(300);
   const el = [...doc.querySelectorAll(`#acc .titem[data-id="${id(t)}"]`)].find(e => e.offsetParent);
   const r = el && el.getBoundingClientRect();
   expect(saved().view !== 'heute' && r && r.left >= 0 && r.right <= win.innerWidth && r.top >= 0 && r.top < win.innerHeight, `${t} ist nicht zu sehen: ` + JSON.stringify(r));
   win.powerZeigen('');
  }
  win.powerZeigen('gibtsnicht');
  expect(saved().view === 'heute', 'Gelöschtes To-Do: Tagesplan nicht offen');
 } finally { await freshApp(); }
});
test('Android-Widget „Heute“: Planungsschalter nimmt To-Dos aus dem Tag', async () => {
 try {
  const { at, day, messages } = await bruecke();
  win.eval(`{ Object.values(state.tasks).forEach(t => { t.today = false; t.todayDay = null; delete t.rep; });
   const make = (id, t, titles) => { const c = newCard({ id, t, theme: !!t, cat: state.cats[0].id }); titles.forEach(x => insertTodo(x, c, 'at', '')); };
   make('P1', '', ['Einzeln']); make('P2', 'Paket', ['Oben', 'Unten']); make('P3', '', ['Bleibt']);
   ['Einzeln', 'Bleibt'].forEach(x => setToday(allTasks().find(t => t.t === x).id, true, todayKey()));
   setToday('P2', true, todayKey()); save(); render(); }`);
  await sleep(450);
  const pack = at(0).karten.find(k => k.k);
  expect(pack && pack.k === 'P2' && at(0).karten.filter(k => k.k).length === 1, 'Themenkarte nicht erkannt: ' + JSON.stringify(at(0)));
  const id = todos().find(t => t.t === 'Einzeln').id;
  const list = [id, 'P2'].map(x => ({ id: x, tag: win.eval('todayKey()'), zeit: 7 }));
  win.powerPlanung(list);
  await sleep(300);
  win.powerPlanung(list); // noch einmal geschickt: plant nicht wieder ein
  await sleep(300);
  expect(day(0).join() === 'Bleibt', 'Noch im Tag: ' + day(0));
  expect(!saved().tasks.P2.today && messages.filter(m => m.art === 'herausgenommen').length === 4, 'Themenkarte oder Bestätigung: ' + JSON.stringify(messages.slice(-4)));
 } finally { await freshApp(); }
});
