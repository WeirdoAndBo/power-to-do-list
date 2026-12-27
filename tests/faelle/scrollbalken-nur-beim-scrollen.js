// Am Desktop ist der Scrollbalken einer langen Spalte nur zu sehen, während gescrollt wird, und verschiebt dabei nichts.
test('Scrollbalken am Desktop nur beim Scrollen sichtbar', async () => {
 const width = frame.style.width;
 try {
  frame.style.width = '1000px';
  frame.style.maxWidth = 'none';
  await freshApp();
  if (!win.matchMedia('(hover:hover)').matches || !win.CSS.supports('selector(::-webkit-scrollbar)')) return;
  const d = saved(); d.tasks.g8.t = 'Liste: Lang';
  d.tasks.g8.list = Array.from({ length: 40 }, (_, i) => ({ id: 'n' + i, t: 'Punkt ' + i, done: false }));
  win.localStorage.setItem(KEY, JSON.stringify(d));
  await loadApp();
  const col = win.eval('scrollParentY')($('.titem[data-id="g8"] .litem'));
  expect(col && col.matches('.colkarten'), 'Lange Spalte scrollt nicht');
  const sichtbar = () => win.getComputedStyle(col, '::-webkit-scrollbar-thumb').backgroundColor !== 'rgba(0, 0, 0, 0)';
  const breite = col.clientWidth;
  expect(win.getComputedStyle(col).scrollbarWidth === 'auto', 'scrollbar-width gesetzt: Chrome ignoriert die eigenen Maße');
  expect(!sichtbar(), 'Balken ist ohne Scrollen zu sehen');
  col.scrollTop = 40;
  await sleep(100);
  expect(!sichtbar(), 'Balken blitzt beim Zurückholen der Position auf');
  col.scrollTop = 80;
  await sleep(100);
  expect(sichtbar(), 'Balken fehlt beim Scrollen');
  expect(col.clientWidth === breite, 'Inhalt verrutscht beim Einblenden');
  await sleep(1100);
  expect(!sichtbar(), 'Balken verschwindet nach dem Scrollen nicht');
 } finally {
  frame.style.width = width;
  frame.style.maxWidth = '';
  await freshApp();
 }
});
