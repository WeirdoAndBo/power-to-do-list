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
