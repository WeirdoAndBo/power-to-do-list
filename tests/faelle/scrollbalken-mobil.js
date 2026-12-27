// Am Handy sind nirgends Scrollbalken zu sehen, gescrollt werden kann trotzdem. Am Desktop siehe scrollbalken-nur-beim-scrollen.js.
test('Scrollbalken am Handy ausgeblendet', async () => {
 const width = frame.style.width;
 try {
  for (const px of [390, 1000]) {
   frame.style.width = px + 'px';
   frame.style.maxWidth = 'none';
   await freshApp();
   const root = frame.contentDocument.documentElement;
   const hidden = px === 390 || win.matchMedia('(hover:none)').matches;
   const box = frame.contentDocument.createElement('div');
   box.innerHTML = '<div class="cat"><div class="col"><div class="colkarten"></div></div></div><div class="box"></div><div class="ctxmenu"></div><div class="fkmitte"></div><textarea></textarea>';
   frame.contentDocument.body.append(box);
   const bar = el => win.getComputedStyle(el).scrollbarWidth;
   if (hidden) {
    for (const el of [root, ...root.querySelectorAll('*')]) expect(bar(el) === 'none', `${px}px: Scrollbalken an ${el.tagName} ${el.className}`);
    const col = box.querySelector('.colkarten');
    expect(win.getComputedStyle(col).overflowY === 'auto', 'Spalte lässt sich am Handy nicht mehr scrollen');
   }
   box.remove();
  }
 } finally {
  frame.style.width = width;
  frame.style.maxWidth = '';
  await freshApp();
 }
});
