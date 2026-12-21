// Abschnittssets: Ein wiederholtes To-Do, das noch in keinem Abschnitt steht, an einem kommenden Tag einsortieren
// gilt auch für die Tage danach (nicht für die davor). Ist es schon einsortiert, gilt Ziehen an einem kommenden Tag
// nur für diesen Tag.
test('Abschnittssets: erstes Einsortieren an einem kommenden Tag gilt für die Folgetage', async () => {
 const d = { ...testData(), view: 'heute', planDays: '3', headSets: [{ id: 'tag', name: 'Mein Tag', heads: ['Morgens', 'Mittag', 'Abend'], on: true }] };
 d.tasks.ex.rep = { days: [0, 1, 2, 3, 4, 5, 6], from: '2000-01-01', end: 'never' };
 try {
  localStorage.setItem(KEY, JSON.stringify(d));
  await loadApp();
  const cols = () => $$('#daylist .dcards').map(el => el.dataset.day);
  const colOrder = key => $$(`#daylist .dcards[data-day="${key}"] > :is(.card, .rnext, .dhead)`).map(el => el.classList.contains('dhead') ? el.textContent.trim() : el.dataset.id);
  const under = (key, head) => { const o = colOrder(key); return o[o.indexOf(head) + 1] === 'ex'; };
  const [today, tomorrow, third] = cols();
  const move = (key, head) => win.eval(`(() => { const list = document.querySelector('#daylist .dcards[data-day="${key}"]');
   const el = list.querySelector('[data-id="ex"]');
   const h = [...list.querySelectorAll('.dhead')].find(x => x.textContent.includes('${head}'));
   h.after(el); saveDayOrder(el); render(); })()`);
  expect(colOrder(tomorrow).includes('ex') && colOrder(third).includes('ex'), 'Wiederholtes To-Do steht nicht an den kommenden Tagen');
  const todayBefore = colOrder(today).join();
  move(tomorrow, 'Mittag');
  await sleep(60);
  expect(under(tomorrow, 'Mittag') && under(third, 'Mittag'), 'Erstes Einsortieren morgen gilt nicht für übermorgen: ' + colOrder(third).join());
  expect(colOrder(today).join() === todayBefore, 'Heute rutscht mit: ' + colOrder(today).join());
  // Schon einsortiert: Ziehen übermorgen gilt nur dort
  move(third, 'Abend');
  await sleep(60);
  expect(under(third, 'Abend') && under(tomorrow, 'Mittag'), 'Ausnahme an einem kommenden Tag wirkt auf andere Tage: ' + colOrder(tomorrow).join());
 } finally {
  await freshApp();
 }
});
