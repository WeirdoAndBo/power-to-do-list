// Die Android-App liest den Tagesplan über android/app/src/main/assets/bruecke.js aus der Web-App. Diese Tests merken,
// wenn sich hier etwas ändert, das die Brücke braucht.
async function bruecke() {
 await freshApp();
 const messages = [];
 win.PowerAndroid = { postMessage: text => messages.push(JSON.parse(text)) };
 win.eval(await (await fetch('../android/app/src/main/assets/bruecke.js')).text());
 const plan = () => messages.filter(m => m.art === 'tagesplan').at(-1);
 const at = offset => plan().tage[win.eval(`dayKeyOf(planDate(${offset}))`)];
 // Alle To-Dos eines Tages untereinander, mit eingeklappten und erledigten
 const rows = offset => [...at(offset).karten.flatMap(k => k.z || []).flatMap(z => [z, ...z.f]), ...at(offset).fertig];
 return { messages, plan, at, rows, day: offset => rows(offset).map(x => x.t) };
}
test('Android-Widget bekommt den Tagesplan von heute und den nächsten Tagen', async () => {
 try {
  const { messages, plan, day } = await bruecke();
  expect(plan() && Object.keys(plan().tage).length === 7, 'Kein Tagesplan für sieben Tage');
  expect(/^#/.test(messages.find(m => m.art === 'farbe')?.farbe), 'Farbe der Leisten fehlt');
  win.eval(`{ Object.values(state.tasks).forEach(t => { t.today = false; t.todayDay = null; delete t.rep; });
   const c = newCard({ id: 'A1', t: 'Karte', theme: true, cat: state.cats[0].id }); let last = '';
   ['Heute dran', 'Morgen dran', 'Jeden Tag', 'Erledigt'].forEach(t => { last = insertTodo(t, c, 'at', last).id; });
   const find = t => allTasks().find(x => x.t === t);
   find('Jeden Tag').rep = { days: [0, 1, 2, 3, 4, 5, 6], from: dayKeyOf(planDate(1)) };
   ['Heute dran', 'Erledigt'].forEach(t => { setToday(find(t).id, true, todayKey()); });
   setToday(find('Morgen dran').id, true, dayKeyOf(planDate(1)));
   find('Erledigt').done = true; find('Erledigt').doneAt = Date.now();
   save(); render(); }`);
  await sleep(450);
  expect(day(0).join() === 'Heute dran,Erledigt', 'Heute: ' + day(0)); // Erledigtes unten, zum Wieder-Öffnen
  expect(day(1).sort().join() === 'Jeden Tag,Morgen dran', 'Morgen: ' + day(1));
  expect(day(3).join() === 'Jeden Tag', 'In drei Tagen: ' + day(3));
  // Übertragen: Offenes von heute steht morgen auch noch da
  win.eval(`state.heuteCarry = 'carry'; save();`);
  await sleep(450);
  expect(day(1).includes('Heute dran'), 'Übertragenes fehlt morgen: ' + day(1));
 } finally {
  await freshApp();
 }
});
test('Android-App: Sicherung und „App verlassen“ gehen an Android', async () => {
 try {
  const { messages } = await bruecke();
  win.eval('exportData()');
  await sleep(200);
  const file = messages.find(m => m.art === 'datei');
  expect(file && /^power-liste-.*\.json$/.test(file.name) && JSON.parse(file.text).app === 'power-liste', 'Sicherung kommt nicht an');
  win.eval(`history.replaceState({ powerliste: 'base' }, ''); history.back();`);
  expect(messages.some(m => m.art === 'verlassen'), 'Verlassen kommt nicht an');
  messages.length = 0;
  win.close();
  expect(messages.some(m => m.art === 'verlassen'), 'Fenster schließen kommt nicht an');
 } finally {
  await freshApp();
 }
});
