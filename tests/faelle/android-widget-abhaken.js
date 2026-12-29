// Im Android-Widget Abgehaktes übernimmt die App über android/app/src/main/assets/bruecke.js (powerHaken).
// bruecke() steht in android-widget.js.
async function widgetApp() {
 const b = await bruecke();
 win.eval(`{ Object.values(state.tasks).forEach(t => { t.today = false; t.todayDay = null; delete t.rep; });
  const c = newCard({ id: 'A1', t: 'Karte', theme: true, cat: state.cats[0].id }); let last = '';
  ['Eins', 'Zwei', 'Jeden Tag', 'Wöchentlich'].forEach(t => { last = insertTodo(t, c, 'at', last).id; });
  const find = t => allTasks().find(x => x.t === t);
  find('Jeden Tag').rep = { days: [0, 1, 2, 3, 4, 5, 6], from: dayKeyOf(planDate(-9)) };
  find('Wöchentlich').rep = { days: [weekdayOfKey(dayKeyOf(planDate(-1)))], from: dayKeyOf(planDate(-9)) };
  save(); applyRepeats();
  ['Eins', 'Zwei'].forEach(t => { if (!find(t).today) setToday(find(t).id, true, todayKey()); });
  save(); render(); }`);
 const id = t => todos().find(x => x.t === t).id;
 const day = offset => win.eval(`dayKeyOf(planDate(${offset}))`);
 const tap = async (...taps) => {
  win.powerHaken(taps.map(([t, fertig, offset], i) => ({ id: id(t), fertig, tag: day(offset), zeit: Date.now() - (offset ? 864e5 : 0) + i })));
  await sleep(700 * taps.length);
 };
 const rows = () => b.rows(0);
 const doneRows = () => b.at(0).fertig;
 const taken = () => b.messages.filter(m => m.art === 'uebernommen').length;
 return { ...b, id, day, tap, rows, doneRows, taken };
}
test('Android-Widget: abhaken und wieder öffnen', async () => {
 try {
  const { messages, id, tap, rows, doneRows, taken } = await widgetApp();
  expect(messages.some(m => m.art === 'bereit'), 'Brücke meldet sich nicht bereit');
  await tap(['Eins', true, 0]);
  expect(saved().tasks[id('Eins')].done && taken() === 1, 'Nicht abgehakt');
  expect(doneRows().map(x => x.t).join() === 'Eins', 'Erledigtes steht nicht unten: ' + JSON.stringify(rows()));
  // Zweimal geschickt ändert nichts
  await tap(['Eins', true, 0]);
  expect(saved().tasks[id('Eins')].done, 'Doppelt geschickt öffnet wieder');
  await tap(['Eins', false, 0]);
  expect(!saved().tasks[id('Eins')].done && !doneRows().length && rows().some(x => x.t === 'Eins'), 'Nicht wieder offen');
  // Wiederholtes lässt sich auch in der Übersicht wieder öffnen, die Ansicht bleibt
  const view = saved().view;
  await tap(['Jeden Tag', true, 0]);
  expect(saved().tasks[id('Jeden Tag')].done, 'Wiederholtes nicht abgehakt');
  await tap(['Jeden Tag', false, 0]);
  expect(!saved().tasks[id('Jeden Tag')].done && saved().view === view, 'Wiederholtes nicht wieder offen');
 } finally { await freshApp(); }
});
test('Android-Widget: gestern Abgehaktes zählt für gestern', async () => {
 try {
  const { id, day, tap, taken } = await widgetApp();
  await tap(['Jeden Tag', true, -1], ['Wöchentlich', true, -1], ['Zwei', true, -1], ['Eins', false, -1]);
  expect(taken() === 4, 'Nicht alles übernommen: ' + taken());
  expect(!saved().tasks[id('Jeden Tag')].done, 'Das heutige Wiederholte ist mit abgehakt');
  const week = saved().tasks[id('Wöchentlich')];
  expect(week.done && week.repDone === day(-1), 'Wöchentliches: ' + JSON.stringify(week));
  const zwei = saved().tasks[id('Zwei')];
  expect(zwei.done && zwei.doneAt < Date.now() - 8e7, 'Falsche Zeit: ' + zwei.doneAt);
 } finally { await freshApp(); }
});
test('Android-Widget: Abhaken wartet, solange jemand tippt', async () => {
 try {
  const { id, tap } = await widgetApp();
  win.eval('themeDialog()');
  await sleep(80);
  await tap(['Eins', true, 0]);
  expect(!saved().tasks[id('Eins')].done && modalOpen(), 'Popup gestört');
  await closeModal();
  await sleep(1200);
  expect(saved().tasks[id('Eins')].done, 'Danach nicht abgehakt');
  // Unbekanntes To-Do (inzwischen gelöscht) wird einfach abgehakt gemeldet
  win.powerHaken([{ id: 'gibtsnicht', fertig: true, tag: '2020-01-01', zeit: 1 }]);
  await sleep(200);
 } finally { await freshApp(); }
});
