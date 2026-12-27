// Buchrücken nur am größten Bibliothekselement: an der Bibliothekskarte in einer To-Do-Spalte, sonst nur an der Spalte.
test('Buchrücken: an der Karte nur in einer To-Do-Spalte, nicht in einer Bibliotheksspalte', async () => {
 try {
  await bibApp(d => { d.tasks.K5.bibliothek = true; });
  const { cat, area } = saved().tasks.K5;
  const card = () => $('.tc[data-id="K5"]');
  const spine = card().querySelector('.cardspine');
  expect(spine && spine.querySelector('.books') && !card().querySelector('.chd .books'), 'Bücherstapel steht nicht im Buchrücken der Karte');
  expect(card().querySelector('.chd').getBoundingClientRect().left >= spine.getBoundingClientRect().right - 1, 'Kopf liegt auf dem Buchrücken');
  win.eval(`getBereich('${cat}').subs.find(k => k.id === '${area}').bibliothek = true; state.openCat = '${cat}'; save(); render()`);
  await sleep(80);
  expect($(`.col[data-area="${area}"] .colspine`) && !$('.colbib .cardspine'), 'Karte in der Bibliotheksspalte hat einen eigenen Buchrücken');
  const style = win.getComputedStyle(card());
  expect(card().querySelector('.chd .books') && style.paddingLeft === '0px', 'Bücherstapel fehlt im Kopf oder die Karte ist eingerückt');
  expect(parseFloat(style.borderTopLeftRadius) < parseFloat(style.borderTopRightRadius), 'Ecken zum Buchrücken hin sind nicht weniger rund');
 } finally {
  await freshApp();
 }
});
