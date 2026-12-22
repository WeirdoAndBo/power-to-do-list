// Am Handy sind nirgends Scrollbalken zu sehen, gescrollt werden kann trotzdem. Am Desktop bleiben die schmalen Balken.
test('Scrollbalken am Handy ausgeblendet, am Desktop da', async () => {
 const width = frame.style.width;
 try {
  for (const [px, phone] of [[390, true], [1000, false]]) {
   frame.style.width = px + 'px';
   frame.style.maxWidth = 'none';
   await freshApp();
   const root = frame.contentDocument.documentElement;
   const hidden = phone || win.matchMedia('(hover:none)').matches;
   const box = frame.contentDocument.createElement('div');
   box.innerHTML = '<div class="cat"><div class="col"></div></div><div class="box"></div><div class="ctxmenu"></div><div class="fkmitte"></div><textarea></textarea>';
   frame.contentDocument.body.append(box);
   const bar = el => win.getComputedStyle(el).scrollbarWidth;
   if (hidden) {
    for (const el of [root, ...root.querySelectorAll('*')]) expect(bar(el) === 'none', `${px}px: Scrollbalken an ${el.tagName} ${el.className}`);
    const col = box.querySelector('.col');
    expect(win.getComputedStyle(col).overflowY === 'auto', 'Spalte lässt sich am Handy nicht mehr scrollen');
   } else {
    expect(bar(box.querySelector('.col')) === 'thin', 'Desktop: schmaler Scrollbalken der Spalte fehlt');
    expect(bar(box.querySelector('.box')) === 'auto', 'Desktop: Scrollbalken im Popup fehlt');
   }
   box.remove();
  }
 } finally {
  frame.style.width = width;
  frame.style.maxWidth = '';
  await freshApp();
 }
});
