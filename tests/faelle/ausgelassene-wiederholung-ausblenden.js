// Eine kommende Wiederholung, die an ihrem Tag aus der Planung genommen wird, steht dort nicht mehr (auch nicht blass).
const TAEGLICH = { days: [0, 1, 2, 3, 4, 5, 6], from: '2000-01-01', end: 'never' };
async function ausblendenApp(change = () => {}) {
 await freshApp();
 const d = testData();
 Object.assign(d, { planDays: '7', view: 'heute', planen: true });
 d.tasks.g8.rep = { ...TAEGLICH };
 d.tasks.K5.t = 'Buchhaltung';
 d.tasks.K5.rep = { ...TAEGLICH };
 change(d);
 localStorage.setItem(KEY, JSON.stringify(d));
 await loadApp();
}
const kommtAm = (id, n) => $(`#daylist .dcol[data-day="${win.eval(`addDaysToKey(todayKey(), ${n})`)}"] .rnext[data-id="${id}"]`);
const zahlAm = n => +$(`#daylist .dcol[data-day="${win.eval(`addDaysToKey(todayKey(), ${n})`)}"] .dcount`).textContent;
test('Ausgelassene Wiederholung verschwindet von ihrem Tag, Rückgängig holt sie zurück', async () => {
 await ausblendenApp();
 for (const id of ['g8', 'K5']) {
  const day = kommtAm(id, 2).dataset.day, count = zahlAm(2);
  await click(kommtAm(id, 2).querySelector('[data-act="repskip"]'));
  await click(`.ctxmenu .dpick[data-day="${day}"]`);
  expect(!kommtAm(id, 2), id + ' steht am ausgeschalteten Tag noch da');
  expect(zahlAm(2) === count - 1, id + ' zählt am ausgeschalteten Tag noch mit: ' + zahlAm(2));
  expect(kommtAm(id, 1) && kommtAm(id, 3), id + ' fehlt auch an anderen Tagen');
  expect(toastText().includes('ausgelassen') && $('#undo'), 'Kein Hinweis mit „Rückgängig“');
  await click('#undo');
  expect(kommtAm(id, 2) && !saved().tasks[id].repSkip, 'Rückgängig holt ' + id + ' nicht zurück');
 }
 await freshApp();
});
test('Ausgelassene Wiederholung: früher ausgeschaltete Tage sind auch nicht mehr zu sehen', async () => {
 await ausblendenApp(d => {
  const morgen = win.eval('addDaysToKey(todayKey(), 1)'), uebermorgen = win.eval('addDaysToKey(todayKey(), 2)');
  Object.assign(d.tasks.g8, { repSkip: [morgen, uebermorgen], repMoved: [uebermorgen] });
 });
 expect(!kommtAm('g8', 1) && !kommtAm('g8', 2) && kommtAm('g8', 3), 'Ausgelassene Tage stehen noch im Tagesplan');
 win.eval('save()');
 expect(!('repMoved' in saved().tasks.g8), 'Das alte Feld repMoved bleibt gespeichert');
 await freshApp();
});
