// Bibliotheksspalte: farbig wie die anderen Spalten, Buchrücken links mit Bücherstapel, eigenes Symbol vor dem Namen.
test('Bibliotheksspalte: Buchrücken mit Bücherstapel, die Kategorie behält ihr Symbol', async () => {
 try {
  await freshApp();
  const d = testData();
  Object.assign(d.cats[0].subs.find(k => k.id === 'fin'), { bibliothek: true, icon: 'money' });
  localStorage.setItem(KEY, JSON.stringify(d));
  await loadApp();
  await zeige(false);
  win.eval(`state.openCat = 'arbeit'; render()`);
  await sleep(80);
  const col = $('.col[data-area="fin"]'), spine = col.querySelector('.colspine');
  expect(spine.querySelector('.books'), 'Bücherstapel fehlt im Buchrücken');
  expect(col.querySelector('.colhead h2 .kico') && !col.querySelector('.colhead h2 .books'), 'Eigenes Symbol steht nicht vor dem Namen');
  expect(!$('.col[data-area="akq"] .colspine'), 'To-Do-Spalte hat einen Buchrücken');
  const on = el => win.getComputedStyle(el.querySelector('.colhead h2')).color;
  expect(on(col) === on($('.col[data-area="akq"]')), 'Schrift im Kopf hat eine andere Farbe als in den anderen Spalten');
  expect(col.querySelector('.card').getBoundingClientRect().left >= spine.getBoundingClientRect().right, 'Karte liegt auf dem Buchrücken');
 } finally {
  await freshApp();
 }
});
