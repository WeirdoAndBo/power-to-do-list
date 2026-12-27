// Sortierung in der Bibliothek (A–Z, Z–A) an Kategorie, Themenkarte und Liste. Sortiert wird nur die Anzeige.
const sortNames = (root, sel) => [...root.querySelectorAll(sel)].map(el => el.textContent.trim()).join();
const sortWahl = async mode => {
 await ovSec('sort');
 await click(`#modal [name=sort][value="${mode}"]`);
 await ovOk();
};
const sortSec = () => $('#modal [data-sec="sort"]');
test('Bibliothekskarte sortieren: deutsch, Neues sortiert sich ein, von Hand kommt zurück', async () => {
 try {
  await bibApp(() => {});
  win.eval(`{ const c = newCard({ id: 'S1', t: 'Rezepte', theme: true, cat: 'arbeit', area: 'fin' }); let last = '';
   ['Zimt', 'apfel', 'Öl', 'Band 10', 'Ofen', 'Band 2', 'Ähre'].forEach(t => { last = insertTodo(t, c, 'at', last).id; }); save(); render(); }`);
  const names = () => sortNames($('.tc[data-id="S1"]'), '.titem h3 .t');
  const hand = 'Zimt,apfel,Öl,Band 10,Ofen,Band 2,Ähre';
  win.eval(`itemOverlay('S1')`);
  await sleep(80);
  expect(!sortSec().offsetParent, 'Sortierung steht ohne Bibliothek da');
  await ovCheck('bib');
  expect(sortSec().offsetParent, 'Sortierung fehlt nach dem Einschalten der Bibliothek');
  await sortWahl('az');
  expect(names() === 'Ähre,apfel,Band 2,Band 10,Ofen,Öl,Zimt', 'A–Z: ' + names());
  win.eval(`insertTodo('Curry', getTask('S1'), 'at', ''); save(); render();`);
  expect(names() === 'Ähre,apfel,Band 2,Band 10,Curry,Ofen,Öl,Zimt', 'Neues ist nicht einsortiert: ' + names());
  // Ziehen auf derselben Karte ändert nichts
  const id = t => todos().find(x => x.t === t).id;
  $(`.titem[data-id="${id('Curry')}"]`).scrollIntoView({ block: 'center' });
  const box = $(`.titem[data-id="${id('Ähre')}"]`).getBoundingClientRect();
  await dragPath($(`.titem[data-id="${id('Zimt')}"] .ttext`), [[box.left + 60, box.top + 6], [box.left + 60, box.top + 4]]);
  expect(names().endsWith('Zimt') && $('#toast').textContent.includes('Von Hand'), 'Ziehen: ' + names() + ' | ' + $('#toast').textContent);
  win.eval(`itemOverlay('S1')`);
  await sleep(80);
  await sortWahl('za');
  expect(names() === 'Zimt,Öl,Ofen,Curry,Band 10,Band 2,apfel,Ähre', 'Z–A: ' + names());
  win.eval(`itemOverlay('S1')`);
  await sleep(80);
  await sortWahl('');
  expect(names() === 'Curry,' + hand && !('sortierung' in saved().tasks.S1), 'Reihenfolge von Hand ist weg: ' + names());
 } finally {
  await freshApp();
 }
});
test('Bibliotheksspalte sortieren: Wichtiges oben, unter jeder Zwischenüberschrift für sich, Ziehen wechselt nur den Abschnitt', async () => {
 try {
  await bibApp(d => {
   Object.keys(d.tasks).forEach(id => { if (d.tasks[id].in === 'K5') delete d.tasks[id]; });
   delete d.tasks.K5;
  });
  win.eval(`{ const at = { cat: 'arbeit', area: 'fin' };
   const add = t => { const c = newCard(at); insertTodo(t, c, 'at', ''); return c.id; };
   const ids = [add('Miete'), add('Auto'), add('Liste: Belege'), addColHead('Alt', at).id, add('Strom'), add('Gas')];
   setListOrder(ids); save(); allTasks().find(t => t.t === 'Miete').important = true; save(); render(); kategorieActions('arbeit', 'fin'); }`);
  await sleep(80);
  expect(!sortSec().offsetParent, 'Sortierung steht bei einer To-Do-Kategorie da');
  await ovAct('kindmenu');
  await click('#modal .ovkmenu [data-kind="bib"]');
  await sortWahl('az');
  const names = () => sortNames($('.col[data-area="fin"] .bibliste'), '.titem h3 .t, .dht');
  expect(names() === 'Miete,Auto,Belege,Alt,Gas,Strom', 'Spalte: ' + names());
  const card = t => $(`.titem[data-id="${todos().find(x => x.t === t).id}"]`);
  // „Auto“ unter „Alt“ ziehen: landet dort an seinem Platz im Alphabet
  card('Strom').scrollIntoView({ block: 'center' });
  let box = card('Strom').closest('.card').getBoundingClientRect();
  await dragPath(card('Auto').querySelector('.ttext'), [[box.left + 60, box.bottom + 2], [box.left + 60, box.bottom + 4]]);
  expect(names() === 'Miete,Belege,Alt,Auto,Gas,Strom', 'Nach dem Ziehen: ' + names());
  win.eval(`delete getBereich('arbeit').subs.find(k => k.id === 'fin').sortierung; save(); render();`);
  expect(names().startsWith('Miete,Belege,Alt,') && names().indexOf('Strom') < names().indexOf('Gas'), 'Reihenfolge von Hand ist weg: ' + names());
 } finally {
  await freshApp();
 }
});
test('Liste in der Bibliothek sortieren: Abgehaktes unten, Punkte wechseln den Abschnitt, außerhalb ruht es', async () => {
 try {
  await bibApp(d => { d.tasks.K5.bibliothek = true; });
  win.eval(`{ const l = insertTodo('Liste: Packen', getTask('K5'), 'at', ''); l.id;
   ['Zelt', 'Lampe', 'Axt', '---Essen', 'Reis', 'Brot'].forEach(t => addListItem(l, t)); l.list[2].done = true; save(); render(); }`);
  const list = todos().find(t => t.t === 'Liste: Packen').id;
  const names = () => sortNames($(`.llist[data-list="${list}"]`), '.lt');
  win.eval(`itemOverlay('${list}')`);
  await sleep(80);
  await sortWahl('az');
  expect(names() === 'Lampe,Zelt,Axt,Essen,Brot,Reis', 'Liste: ' + names());
  const stored = () => saved().tasks[list].list.map(p => p.t).join();
  expect(stored() === 'Zelt,Lampe,Axt,---Essen,Reis,Brot', 'Gespeicherte Reihenfolge verändert');
  win.eval(`{ const l = getTask('${list}'), id = t => l.list.find(p => p.t === t).id;
   moveListItems(l, ['Zelt', 'Lampe', 'Axt', '---Essen', 'Brot', 'Reis'].map(id)); }`);
  expect(stored() === 'Zelt,Lampe,Axt,---Essen,Reis,Brot', 'Ziehen im Abschnitt ändert die Reihenfolge von Hand');
  win.eval(`{ const l = getTask('${list}'), id = t => l.list.find(p => p.t === t).id;
   moveListItems(l, ['Lampe', 'Axt', '---Essen', 'Brot', 'Zelt', 'Reis'].map(id)); }`);
  expect(names() === 'Lampe,Axt,Essen,Brot,Reis,Zelt', 'Abschnitt nicht gewechselt: ' + names());
  win.eval(`delete getTask('K5').bibliothek; save(); render();`);
  expect(names() === 'Lampe,Axt,Essen,Zelt,Reis,Brot', 'Außerhalb der Bibliothek wird noch sortiert: ' + names());
 } finally {
  await freshApp();
 }
});
