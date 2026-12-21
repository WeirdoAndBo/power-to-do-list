// Eine wiederholte Themenkarte ohne To-Dos steht an ihrem Tag im Tagesplan (als Päckchen nur mit Kopf und
// Abhak-Knopf). Abgehakt wandert sie nach „Heute geschafft“.
test('Wiederholte Themenkarte ohne To-Dos steht im Tagesplan', async () => {
 try {
  const d = testData();
  d.view = 'heute';
  d.tasks.KR = { id: 'KR', kind: 'card', t: 'Wochenplanung', theme: true, needs: [], soft: [], done: false, doneAt: null, goal: false,
   cat: 'arbeit', area: 'akq', backlog: false, prio: 0, created: Date.now(), rep: { days: [0, 1, 2, 3, 4, 5, 6], from: '2000-01-01', end: 'never' } };
  localStorage.setItem(KEY, JSON.stringify(d));
  await loadApp();
  expect(saved().tasks.KR && saved().tasks.KR.today, 'Die Themenkarte ist heute nicht eingeplant');
  const pack = () => $('#daylist .pack[data-id="KR"]');
  expect(pack(), 'Die Themenkarte ohne To-Dos steht nicht im Tagesplan');
  expect(!pack().classList.contains('hwait'), 'Die leere Themenkarte steht ausgegraut da');
  const check = pack().querySelector('.check[data-act="check"][data-id="KR"]');
  expect(check, 'Kein Abhak-Knopf an der leeren Themenkarte');
  await click(check);
  await sleep(400);
  expect(saved().tasks.KR.done, 'Abhaken der leeren Themenkarte klappt nicht');
  expect(!pack(), 'Abgehakte Themenkarte bleibt im Plan');
  expect($('#daylist ~ details.done, .daywrap details.done') && /Wochenplanung/.test($('.daywrap details.done').textContent), 'Abgehakte Themenkarte fehlt in „Heute geschafft“');
 } finally {
  await freshApp();
 }
});
