// Was in der Übersicht zusammen auf einer Karte steht, steht am selben Tag auch im Tagesplan auf einer Karte, mit und ohne
// Kopf und egal wie viele To-Dos davon geplant sind. Karte FT aus fokusData: t1 → t3, daneben t2 (Liste) und hier noch t4
async function zusammenLaden(kopf, change = () => {}, extra = {}) {
 const d = fokusData();
 Object.assign(d.tasks.FT, { t: kopf, theme: true });
 d.tasks.t4 = { ...d.tasks.t2, id: 't4', t: 'Farbe kaufen', list: undefined, ord: 3 };
 change(d.tasks);
 localStorage.setItem(KEY, JSON.stringify(Object.assign(d, extra)));
 await loadApp();
}
const fuerHeute = (tasks, ids) => ids.forEach((id, i) => Object.assign(tasks[id], { today: true, todayOrder: 1.5 + i }));
const planKarten = () => $$('#daylist .card').map(c => c.dataset.id).join();
const zeilenVon = id => $$(`#daylist .card[data-id="${id}"] .titem`).map(r => r.dataset.id).join();
test('Tagesplan: zwei von mehreren To-Dos einer Karte geplant, beide stehen auf einer Karte', async () => {
 for (const kopf of ['Umzug', '']) {
  // „Unterkunft“ (2) liegt der Reihenfolge nach zwischen t2 (1.5) und t4 (2.5)
  await zusammenLaden(kopf, tasks => fuerHeute(tasks, ['t2', 't4']));
  expect(planKarten() === 'f1,t2,u,s' && zeilenVon('t2') === 't2,t4', `Kopf „${kopf}“: Die To-Dos stehen nicht zusammen: ${planKarten()} / ${zeilenVon('t2')}`);
  const namen = $$('#daylist .card[data-id="t2"] .hlabel').map(e => e.textContent).join();
  expect(namen === (kopf ? 'Umzug,Umzug' : ''), 'Der Kartenname steht nicht unter jedem To-Do: ' + namen);
  expect($$('#daylist .card[data-id="t2"] .fkplay').length === 2, 'Einzeln geplante To-Dos haben keinen eigenen Play-Knopf');
  // Abhaken des ersten: Die Karte bleibt an ihrem Platz
  await click('#daylist .titem[data-id="t2"] .check');
  await sleep(500);
  expect(planKarten() === 'f1,t4,u,s', 'Nach dem Abhaken rutscht die Karte weg: ' + planKarten());
 }
 await freshApp();
});
test('Tagesplan: ganz geplante Karte ohne Namen bleibt zusammen, wenn ihr leerer Kopf verschwindet', async () => {
 await zusammenLaden('', tasks => {
  Object.assign(tasks.FT, { today: true, todayOrder: 1.5 });
  ['t1', 't2', 't3', 't4'].forEach(id => Object.assign(tasks[id], { today: true, todayBy: 'FT', todayOrder: 1.5 }));
 });
 win.eval('save(); render()');
 expect(!saved().tasks.FT.theme, 'Ausgangslage: Der leere Kopf ist noch da');
 expect(planKarten() === 'f1,t1,u,s' && zeilenVon('t1') === 't1,t2,t4', 'Die Karte ist zerfallen: ' + planKarten() + ' / ' + zeilenVon('t1'));
 // Wartendes ist eingeklappt, der Pfeil klappt es auf
 await click('#daylist .titem[data-id="t1"] .fcount');
 expect(zeilenVon('t1').split(',').sort().join() === 't1,t2,t3,t4', 'Der Pfeil klappt das Wartende nicht auf: ' + zeilenVon('t1'));
 await freshApp();
});
test('Tagesplan: Karte mit einzeln geplanten To-Dos als Ganzes ziehen', async () => {
 await zusammenLaden('', tasks => fuerHeute(tasks, ['t2', 't4']));
 const grip = $('#daylist .card[data-id="t2"] .cgrip');
 grip.focus();
 await pressKey(grip, 'ArrowDown');
 await sleep(100);
 const s = saved().tasks;
 expect(planKarten() === 'f1,u,t2,s' && s.t2.todayOrder === s.t4.todayOrder, 'Die Karte zieht nicht als Ganzes: ' + planKarten());
 await loadApp();
 expect(planKarten() === 'f1,u,t2,s', 'Der Platz ist nach dem Neuladen weg: ' + planKarten());
 await freshApp();
});
test('Tagesplan über mehrere Tage: zusammen steht nur, was am selben Tag geplant ist', async () => {
 await zusammenLaden('Umzug', tasks => fuerHeute(tasks, ['t1', 't2', 't4']), { planDays: '3' });
 const [heute, morgen] = win.eval('planWindow()');
 win.eval(`['t1','t2','t4'].forEach(id => { getTask(id).todayDay = id === 't1' ? '${heute}' : '${morgen}'; }); save(); render()`);
 const tag = key => $$(`#daylist .dcards[data-day="${key}"] .card`).map(c => c.dataset.id).join();
 expect(tag(heute) === 'f1,t1,u,s' && tag(morgen) === 't2' && zeilenVon('t2') === 't2,t4', `Tage stimmen nicht: ${tag(heute)} | ${tag(morgen)} / ${zeilenVon('t2')}`);
 await freshApp();
});
test('Tagesplan: Kette über zwei Karten reißt die geplanten To-Dos einer Karte nicht auseinander', async () => {
 // t4 wartet auf „Unterkunft“ (andere Karte), t1 ist startklar: t4 bleibt bei t1, eingeklappt
 await zusammenLaden('Umzug', tasks => { fuerHeute(tasks, ['t1', 't4']); tasks.t4.needs = ['u']; });
 expect(planKarten() === 'f1,t1,u,s' && zeilenVon('t1') === 't1', 'Die Karte stimmt nicht: ' + planKarten() + ' / ' + zeilenVon('t1'));
 await click('#daylist .titem[data-id="t1"] .fcount');
 expect(zeilenVon('t1').includes('t4'), 't4 steht nicht bei t1: ' + zeilenVon('t1'));
 await freshApp();
});
