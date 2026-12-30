// Übertragen an: Getimtes wandert jeden Tag weiter, bis es abgehakt oder neu getimt wird, Wiederkehrendes bis zu seinem
// nächsten fälligen Tag, auch wenn die App am fälligen Tag zu war. Beim Leeren (Ende des Zeitraums) fliegt alles heraus.
// setup bekommt die Liste und day(n) = Tag in n Tagen; danach lädt die App neu, zuletzt geöffnet vor zwei Wochen.
async function uebertragNachPause(setup) {
 await freshApp();
 const day = n => win.eval(`addDaysToKey(todayKey(), ${n})`);
 const d = testData();
 Object.assign(d, { planDays: 'week', heuteCarry: 'carry', view: 'heute', clearCheck: Date.now() - 14 * 864e5 });
 setup(d, day);
 localStorage.setItem(KEY, JSON.stringify(d));
 await loadApp();
 return { tasks: saved().tasks, day };
}
const weeklyOn = (day, from) => ({ days: [win.eval(`weekdayOfKey('${day}')`)], from, end: 'never' });

test('Übertragen: Getimtes und Wiederkehrendes wandert auf heute, solange nicht geleert wird', async () => {
 const { tasks, day } = await uebertragNachPause((d, day) => {
  d.planDays = '3';
  Object.assign(d.tasks.g8, { due: day(-8), dueAuto: day(-8), today: true, todayDay: day(-8) });
  Object.assign(d.tasks.ex, { rep: { ...weeklyOn(day(-8), day(-8)), interval: 'week', step: 2 }, repAuto: day(-8), today: true, todayDay: day(-8) });
 });
 ['g8', 'ex'].forEach(id => expect(tasks[id].today && tasks[id].todayDay === day(0), id + ' wurde nicht auf heute übertragen: ' + tasks[id].todayDay));
 await freshApp();
});
test('Übertragen: Am Ende der Woche wird alles geleert, auch Getimtes und Wiederkehrendes', async () => {
 const { tasks } = await uebertragNachPause((d, day) => {
  const rep = { ...weeklyOn(day(-8), day(-22)), interval: 'week', step: 2 };
  Object.assign(d.tasks.g8, { due: day(-8), dueAuto: day(-8), today: true, todayDay: day(-8) });
  Object.assign(d.tasks.ex, { rep, repAuto: day(-8), today: true, todayDay: day(-8) });
  // am fälligen Tag war die App zu, seitdem wurde geleert
  Object.assign(d.tasks.a, { rep: { ...rep }, repAuto: day(-22) });
 });
 ['g8', 'ex', 'a'].forEach(id => expect(!tasks[id].today, id + ' steht nach dem Leeren noch im Tagesplan'));
 await freshApp();
});
test('Übertragen: Neu getimt steht es nicht mehr heute, sondern erst am neuen Tag', async () => {
 await uebertragNachPause((d, day) => {
  d.planDays = 'today';
  Object.assign(d.tasks.g8, { due: day(-2), dueAuto: day(-2), today: true, todayDay: day(-2) });
 });
 expect(saved().tasks.g8.today, 'Getimtes wurde nicht übertragen');
 win.eval(`setDue(getTask('g8'), addDaysToKey(todayKey(), 5)); applyRepeats(); save();`);
 expect(!saved().tasks.g8.today, 'Neu getimt, steht aber weiter heute im Tagesplan');
 await freshApp();
});
test('Übertragen: War die App am fälligen Tag zu, steht Wiederkehrendes danach im Tagesplan', async () => {
 const { tasks, day } = await uebertragNachPause((d, day) => {
  d.planDays = '3';
  // wöchentlich, zuletzt vor zwei Tagen fällig; davor vor neun Tagen abgehakt
  Object.assign(d.tasks.g8, { rep: weeklyOn(day(-2), '2000-01-01'), repAuto: day(-9), repDone: day(-9), done: true, doneAt: Date.now() - 9 * 864e5 });
 });
 expect(!tasks.g8.done && tasks.g8.today && tasks.g8.todayDay === day(0), 'Verpasstes steht nicht heute im Tagesplan: ' + JSON.stringify(tasks.g8));
 // Von Hand herausgenommen kommt es erst am nächsten fälligen Tag wieder
 win.eval(`setToday('g8', false); applyRepeats(); save();`);
 expect(!saved().tasks.g8.today, 'Herausgenommenes kommt von selbst wieder');
 await freshApp();
});
test('Ohne Übertragen: verpasstes Wiederkehrendes und Getimtes von letzter Woche kommen nicht in den Tagesplan', async () => {
 const { tasks } = await uebertragNachPause((d, day) => {
  delete d.heuteCarry;
  Object.assign(d.tasks.g8, { rep: weeklyOn(day(-2), '2000-01-01'), repAuto: day(-9) });
  Object.assign(d.tasks.ex, { due: day(-8), dueAuto: day(-8), today: true, todayDay: day(-8) });
 });
 expect(!tasks.g8.today, 'Verpasstes Wiederkehrendes kam ohne Übertragen in den Tagesplan');
 expect(!tasks.ex.today, 'Getimtes blieb ohne Übertragen stehen');
 await freshApp();
});
test('Übertragen: Neu eingestellte Wiederholung holt nichts von vor dem Einstellen nach', async () => {
 const { tasks } = await uebertragNachPause((d, day) => {
  d.planDays = '3';
  d.tasks.g8.rep = { ...weeklyOn(day(-3), day(-3)), interval: 'week', step: 2 };
 });
 expect(!tasks.g8.today, 'Termin von vor dem Einstellen steht im Tagesplan');
 await freshApp();
});
