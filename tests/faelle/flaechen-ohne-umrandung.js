// Spalten, Balken und Leisten grenzen sich nur durch ihre Fläche ab, ohne hauchdünne Umrandung. Abhakkreise
// behalten ihre Linie.
test('Spalten und Balken ohne Umrandung', async () => {
 const own = localStorage.getItem('powerliste-theme');
 const ringOf = el => /0px 0px 0px [\d.]+px/.test(win.getComputedStyle(el).boxShadow);
 try {
  for (const theme of ['light', 'dark']) {
   localStorage.setItem('powerliste-theme', theme);
   await freshApp();
   win.eval(`state.cats[0].subs.unshift(newSammlung()); state.openCat = state.cats[0].id; render();`);
   await sleep(60);
   const cols = $$('.cat.open .cols > .col:not(.coladd)');
   expect(cols.some(c => c.classList.contains('colsammlung')) && cols.length > 1, 'Sammlung oder andere Spalten fehlen');
   cols.forEach(c => expect(!ringOf(c) && win.getComputedStyle(c).borderTopWidth === '0px', `Spalte im Modus ${theme} hat eine Umrandung: ${c.className}`));
   const bar = win.getComputedStyle($('.qbar')).boxShadow;
   expect(!/0px -1px 0px/.test(bar), 'Eingabeleiste hat eine dünne Linie: ' + bar);
   expect(ringOf($('.cat.open .check:not(.ring):not(.rep):not([aria-checked=true])')), 'Abhakkreis hat seine Linie verloren');
  }
 } finally {
  if (own === null) localStorage.removeItem('powerliste-theme'); else localStorage.setItem('powerliste-theme', own);
  await freshApp();
 }
});
