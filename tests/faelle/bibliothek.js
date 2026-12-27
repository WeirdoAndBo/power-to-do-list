// Bibliothek: Kategorien und Themenkarten zum Nachschlagen, ohne Abhak-Knöpfe und nicht im Tagesplan.
async function bibApp(change) {
 await freshApp();
 const d = testData();
 Object.assign(d.tasks.K5, { t: 'Buchhaltung', theme: true });
 change(d);
 localStorage.setItem(KEY, JSON.stringify(d));
 await loadApp();
 await zeige(false);
}
const bibIds = () => todos().filter(t => t.in === 'K5' && !t.done).map(t => t.id);
test('Bibliothekskarte: Schalter in den Einstellungen, ohne Kästchen, nicht geplant und wieder zurück', async () => {
 try {
  await bibApp(() => {});
  const first = bibIds()[0];
  win.eval(`setToday('${first}', true); save(); render(); itemOverlay('K5')`);
  await sleep(80);
  await ovCheck('bib');
  await ovOk();
  expect(saved().tasks.K5.bibliothek === true, 'Einstellung nicht gespeichert');
  const card = $('.tc[data-id="K5"]');
  expect(card.classList.contains('bib') && card.querySelector('.cardspine .books') && !card.querySelector('.chd .books'), 'Bücherstapel fehlt im Buchrücken der Karte');
  expect(!card.querySelector('.check, .lcheck, .today'), 'Abhak-Knopf oder Planungsschalter steht noch da');
  expect(card.querySelectorAll('.bibdot').length > 0, 'Punkte fehlen');
  expect(!saved().tasks[first].today, 'Eintrag steht noch im Tagesplan');
  win.eval(`toggleDone('${first}')`);
  await sleep(60);
  expect(!saved().tasks[first].done, 'Eintrag ließ sich abhaken');
  await plusLinien(titleOf(first));
  expect($$('.eline').length === 2, 'Es sollen nur „darüber“ und „darunter“ dastehen');
  win.eval(`hidePlusLines(); itemOverlay('K5')`);
  await sleep(80);
  await ovCheck('bib', false);
  await ovOk();
  expect(!saved().tasks.K5.bibliothek && $('.tc[data-id="K5"] .titem .check'), 'Karte ist nicht wieder normal');
 } finally {
  await freshApp();
 }
});
test('Bibliothekskategorie: eine Liste mit Bücherstapel, ohne Ketten, das Datum ruht nur', async () => {
 try {
  await bibApp(d => { d.tasks.K5.due = '2020-01-01'; });
  const { cat, area } = saved().tasks.K5;
  win.eval(`state.openCat = '${cat}'; render(); kategorieActions('${cat}', '${area}')`);
  await sleep(80);
  await ovAct('kindmenu');
  await click('#modal .ovkmenu [data-kind="bib"]');
  await ovOk();
  const col = $(`.col[data-area="${area}"]`);
  expect(col.classList.contains('colbib') && col.querySelector('.colhead .colspine .books'), 'Spalte ist keine Bibliothek');
  expect(!col.querySelector('.titem .check') && !col.querySelector('.zsecs'), 'Kästchen oder Abschnitte stehen noch da');
  expect(col.querySelector('.tc[data-id="K5"]'), 'Karte fehlt');
  expect(win.getComputedStyle(col.querySelector('.tc[data-id="K5"] > .chd')).borderBottomWidth !== '0px', 'Trennlinie unter dem Kopf fehlt');
  win.eval(`createTask('Einzelner Eintrag', { cat: '${cat}', area: '${area}' }); save(); render();`);
  const solo = todos().find(t => t.t === 'Einzelner Eintrag').id;
  expect($(`.titem[data-id="${solo}"]`) && !$(`.titem[data-id="${solo}"] .bibdot`), 'Einzelner Eintrag hat einen Punkt');
  await plusLinien(titleOf(solo));
  expect($$('.eline').length === 2, 'Antippen eines einzelnen Eintrags zeigt keine Linien');
  expect(saved().tasks.K5.due === '2020-01-01' && !win.eval(`hasDue(getTask('K5'))`), 'Datum soll gespeichert bleiben, aber ruhen');
  win.eval(`{ const c = newCard({ t: 'Neu', theme: true, cat: '${cat}', area: '${area}' });
   const a = insertTodo('Eintrag A', c, 'at', ''); insertTodo('Eintrag B', c, 'after', a.id); insertTodo('Eintrag C', c, 'before', a.id); save(); render(); }`);
  const list = ['C', 'A', 'B'].map(t => todos().find(x => x.t === 'Eintrag ' + t));
  expect(list.every(t => !t.needs.length) && list.map(t => t.ord).join() === '0,1,2', 'Reihenfolge falsch oder Kette entstanden');
 } finally {
  await freshApp();
 }
});
test('Ein To-Do wartet nicht auf einen Eintrag der Bibliothek', async () => {
 try {
  await bibApp(d => { d.tasks.K5.bibliothek = true; });
  const id = bibIds()[0];
  const other = todos().find(t => t.in !== 'K5' && !t.done && !t.needs.length).id;
  win.eval(`getTask('${other}').needs.push('${id}'); save(); render();`);
  expect(!win.eval(`isWaiting(getTask('${other}'))`), 'To-Do bleibt für immer gesperrt');
 } finally {
  await freshApp();
 }
});
