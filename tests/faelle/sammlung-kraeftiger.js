// Die Sammlung ist kräftiger getönt, damit sich die Köpfe der Themenkarten darin abheben. Sie bleibt aber
// blasser als die anderen Kategorien. Am Handy und am Desktop, im hellen und im dunklen Modus.
test('Sammlung kräftig genug für Kartenköpfe, aber blasser als andere Kategorien', async () => {
 const own = localStorage.getItem('powerliste-theme');
 try {
  for (const width of ['390px', '1100px']) {
   frame.style.width = width;
   await sleep(200);
   for (const theme of ['light', 'dark']) {
    localStorage.setItem('powerliste-theme', theme);
    // Eine Themenkarte in die Sammlung legen
    const d = gapData();
    d.cats[0].subs.unshift({ id: 'sam', name: 'Sammlung', icon: 'inbox', inbox: true });
    d.tasks.CQ.area = 'sam';
    localStorage.setItem(KEY, JSON.stringify(d));
    await loadApp();
    const col = $('.col.colsammlung');
    const head = $('.col.colsammlung .tc[data-id="CQ"] .chd');
    expect(col && head, `${width}, ${theme}: Themenkarte in der Sammlung nicht gefunden`);
    const colBg = win.getComputedStyle(col).backgroundColor;
    const headBg = win.getComputedStyle(head).backgroundColor;
    const other = win.getComputedStyle($('.col[data-area="fin"]')).backgroundColor;
    const k = contrastOf(colBg, headBg);
    expect(k >= 1.3, `${width}, ${theme}: Kartenkopf hebt sich kaum von der Sammlung ab (Kontrast ${k.toFixed(2)})`);
    expect(!sameColor(colBg, other), `${width}, ${theme}: Sammlung sieht aus wie die anderen Kategorien`);
    // Blasser: im hellen Modus heller, im dunklen dunkler als die anderen Spalten
    const l = c => rgbOf(c).reduce((a, b) => a + b, 0);
    expect(theme === 'light' ? l(colBg) > l(other) : l(colBg) < l(other),
     `${width}, ${theme}: Sammlung (${colBg}) nicht blasser als die anderen Kategorien (${other})`);
   }
  }
 } finally {
  if (own === null) localStorage.removeItem('powerliste-theme'); else localStorage.setItem('powerliste-theme', own);
  frame.style.width = '';
  await sleep(200);
  await freshApp();
 }
});
