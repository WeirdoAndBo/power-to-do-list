// Abgleich: Ein Gerät, das tagelang zu war, erlebt beim Öffnen zuerst den Tageswechsel. Der ist keine Änderung von Hand
// und darf nichts überschreiben. Hier der Teil nach dem Abgleich; mit zwei Geräten prüft es tests/sync-zwei-geraete.js.
test('Abgleich: Tagesplan vergangener Tage vom anderen Gerät wird aufgeräumt', async () => {
 await freshApp();
 const day = win.eval('todayKey()'), past = '2000-01-01';
 // before = Stand dieses Geräts vor dem Abgleich; danach stehen beide To-Dos mit einem alten Tag im Tagesplan
 const run = (carry, beforeToday) => win.eval(`(() => {
  const [a, b] = allTasks().slice(0, 2);
  if ('${carry}') { state.heuteCarry = 'carry'; state.planDays = '3'; } else { delete state.heuteCarry; delete state.planDays; }
  Object.assign(a, { today: true, todayDay: '${past}', done: true, doneAt: 1 });
  Object.assign(b, { today: true, todayDay: '${past}', done: false, doneAt: null });
  state.clearCheck = Date.now();
  const before = JSON.parse(JSON.stringify(state));
  if (!${beforeToday}) [a, b].forEach(t => { before.tasks[t.id].today = false; before.tasks[t.id].todayDay = null; });
  startNewDayIfNeeded(before);
  return JSON.stringify([a, b].map(t => [t.today, t.todayDay, t.done]));
 })()`);
 expect(run('', false) === JSON.stringify([[false, null, true], [false, null, false]]), 'Alter Tagesplan ist nach dem Abgleich noch da');
 expect(run('carry', false) === JSON.stringify([[false, null, true], [true, day, false]]), 'Mit Übertrag muss Offenes auf heute, Erledigtes heraus');
 expect(run('', true) === JSON.stringify([[true, past, true], [true, past, false]]), 'Was hier schon so im Plan stand, darf der Abgleich nicht anfassen');
});
