// Einzeln geteilte Themenkarten (js/app/21-teilen.js). Der Abgleich selbst: tests/sync-zwei-geraete.js, Teil 24.
const geteilteKarte = async () => {
 await freshApp();
 win.eval(`
  state.verbindungen = [{ id: 'v1', repo: 'a/b', token: 'x', salt: 's', key: 'k', iterations: 1, ich: 'i', ichName: 'Bo', ichSeit: 1 }];
  const c = newCard({ id: 'fest', t: 'Fest', theme: true, cat: 'arbeit', area: 'verw', geteilt: 'teil1', mit: 'v1' });
  state.tasks.a1 = { ...createTask('Zelt', { in: 'fest', ord: 0 }) };
  save(); state.openCat = 'arbeit'; render();`);
 return win.eval("allCards().find(c => c.geteilt).id");
};
test('Geteilte Themenkarte: Herzen im Kopf, nur sie und ihre To-Dos gehören dazu', async () => {
 const id = await geteilteKarte();
 expect($(`.card[data-id="${id}"] .chd .herzen`), 'Die Herzen fehlen');
 expect($$('.herzen').length === 1, 'Herzen auch an anderen Karten');
 expect(win.eval('Object.keys(PowerStore.places(state)).every(k => { const t = state.tasks[k.slice(6)]; return cardOf(t).geteilt; })'), 'Es gehört etwas anderes dazu');
});
test('Geteilte Themenkarte: bleibt eine Themenkarte, auch ohne Namen und ohne To-Dos', async () => {
 const id = await geteilteKarte();
 win.eval(`headOff(getTask('${id}')); changeKind('${id}', 'list'); getTask('${id}').t = ''; save()`);
 expect(win.eval(`isTheme(getTask('${id}'))`), 'Der Kopf ist weg');
 win.eval(`todosOf(getTask('${id}')).forEach(t => deleteTask(t.id)); save()`);
 expect(win.eval(`!!getTask('${id}')`), 'Die leere Karte ist verschwunden');
});
test('Geteilte Themenkarte: Löschen fragt, für wen', async () => {
 const id = await geteilteKarte();
 win.eval(`void askDelete('${id}')`);
 await sleep(50);
 expect($$('#modal [data-v^="del"]').map(b => b.dataset.v).join() === 'delall,delkeep,delboth', 'Falsche Auswahl');
 await click('#modal [data-v=""]');
 await freshApp();
});
