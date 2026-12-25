// Eine Themenkarte ohne offene To-Dos steht nicht im Tagesplan, auch nicht als Vorschau an späteren Tagen. Was auf
// der wiederholten Karte steht, kommt an ihrem Tag mit; ein wiederholtes To-Do darauf an seinem nächsten Tag wieder.
function leereKarteData(planDays, todos = {}) {
 const d = testData();
 Object.assign(d, { view: 'heute', planDays });
 // Wiederholt sich jede Woche am heutigen und am morgigen Wochentag
 const days = win.eval('[0, 1].map(n => weekdayOfKey(addDaysToKey(todayKey(), n)))');
 const base = { needs: [], soft: [], done: false, doneAt: null, goal: false, prio: 0, created: Date.now() };
 d.tasks.PK = { ...base, id: 'PK', kind: 'card', t: 'Papierkram', theme: true, cat: 'arbeit', area: 'akq', backlog: false,
  rep: { days, from: '2000-01-01', end: 'never' } };
 Object.entries(todos).forEach(([id, extra], i) => { d.tasks[id] = { ...base, id, t: id, cat: null, in: 'PK', ord: i, ...extra }; });
 return d;
}
const papierkram = () => $$('#daylist [data-id="PK"]');
const planRow = id => $(`#daylist .pack[data-id="PK"]:not(.rnext) .titem[data-id="${id}"]`);
test('Leere Themenkarte steht nicht im Tagesplan, ihr erstes To-Do kommt gleich dazu', async () => {
 try {
  await freshApp();
  localStorage.setItem(KEY, JSON.stringify(leereKarteData('today')));
  await loadApp();
  expect(saved().tasks.PK.today, 'Die wiederholte Themenkarte ist heute nicht eingeplant');
  expect(!papierkram().length, 'Leere Themenkarte steht im Tagesplan');
  win.eval("insertTodo('Post öffnen', getTask('PK'), 'end'); save(); render()");
  await sleep(50);
  const neu = Object.values(saved().tasks).find(t => t.t === 'Post öffnen');
  expect(neu.today && planRow(neu.id), 'Neues To-Do auf der eingeplanten Themenkarte steht nicht im Tagesplan');
  await click(planRow(neu.id).querySelector('.check'));
  await sleep(450);
  expect(!papierkram().length, 'Themenkarte bleibt nach dem letzten To-Do leer im Tagesplan stehen');
  expect($(`details.done [data-id="${neu.id}"]`), 'Abgehaktes To-Do fehlt in „Heute geschafft“');
 } finally {
  await freshApp();
 }
});
test('Leere Themenkarte steht auch an späteren Tagen nicht im Tagesplan', async () => {
 try {
  await freshApp();
  // Ein erledigtes To-Do und eins, das sich erst übermorgen wiederholt: morgen ist nichts davon offen
  const heute = win.eval('todayKey()');
  const uebermorgen = win.eval('[weekdayOfKey(addDaysToKey(todayKey(), 2))]');
  localStorage.setItem(KEY, JSON.stringify(leereKarteData('7', {
   alt: { done: true, doneAt: Date.now() - 2 * 864e5 },
   spaeter: { done: true, doneAt: Date.now(), repDone: heute, rep: { days: uebermorgen, from: '2000-01-01', end: 'never' } },
  })));
  await loadApp();
  expect($$('#daylist .dcol').length === 7, 'Nicht 7 Tagesspalten');
  expect(!papierkram().length, 'Leere Themenkarte steht in der Mehrtagesplanung');
  expect($$('#daylist .dcol')[2].querySelector('.rnext[data-id="spaeter"]'), 'Das wiederholte To-Do fehlt an seinem eigenen Tag');
 } finally {
  await freshApp();
 }
});
test('Wiederholtes To-Do auf wiederholter Themenkarte: abgehakt und am nächsten Tag der Wiederholung wieder da', async () => {
 try {
  await freshApp();
  const rep = { days: win.eval('[0, 1].map(n => weekdayOfKey(addDaysToKey(todayKey(), n)))'), from: '2000-01-01', end: 'never' };
  localStorage.setItem(KEY, JSON.stringify(leereKarteData('7', { blaetter: { t: 'Blätterhaufen wegsortieren', rep }, brief: { t: 'Brief abheften' } })));
  await loadApp();
  expect(planRow('blaetter') && planRow('brief'), 'Nicht alle To-Dos der Themenkarte stehen heute im Tagesplan');
  for (const id of ['blaetter', 'brief']) { await click(planRow(id).querySelector('.check')); await sleep(450); }
  expect(!$$('#daylist .dcol')[0].querySelector('.pack[data-id="PK"]'), 'Abgearbeitete Themenkarte steht heute noch leer da');
  const vorschau = $$('#daylist .dcol')[1].querySelector('.rnext[data-id="PK"]');
  expect(vorschau && vorschau.querySelector('.titem[data-id="blaetter"] .check[aria-checked="false"]'), 'Wiederholtes To-Do steht morgen nicht offen da');
  expect(!vorschau.querySelector('.titem[data-id="brief"]'), 'Einmaliges, erledigtes To-Do steht morgen wieder da');
  // Einen Tag weiter: alles Gemerkte liegt einen Tag zurück
  const d = saved();
  const gestern = win.eval('addDaysToKey(todayKey(), -1)');
  ['PK', 'blaetter', 'brief'].forEach(id => {
   const t = d.tasks[id];
   ['todayDay', 'repAuto', 'repDone'].forEach(feld => { if (t[feld]) t[feld] = gestern; });
   if (t.doneAt) t.doneAt -= 864e5;
  });
  d.clearCheck -= 864e5;
  win.localStorage.setItem(KEY, JSON.stringify(d));
  await loadApp();
  expect(planRow('blaetter') && !saved().tasks.blaetter.done, 'Wiederholtes To-Do steht am nächsten Tag nicht wieder offen im Tagesplan');
  expect(!planRow('brief') && saved().tasks.brief.done, 'Einmaliges To-Do kam wieder');
 } finally {
  await freshApp();
 }
});
