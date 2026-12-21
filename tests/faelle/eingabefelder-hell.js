// Eingabefelder unten (Schnelleingabe, Eingabezeilen am Desktop) im hellen Modus hell, im dunklen Modus wie vorher.
// Eine feine Umrandung haben nur die Eingabezeilen am Desktop, die Schnelleingabe liegt auf leicht getönter Fläche.
test('Eingabefelder im hellen Modus hell, im dunklen wie vorher', async () => {
 const own = localStorage.getItem('powerliste-theme');
 try {
  for (const [theme, bg] of [['light', 'rgb(255, 255, 255)'], ['dark', 'rgb(236, 238, 240)']]) {
   localStorage.setItem('powerliste-theme', theme);
   await loadApp();
   for (const sel of ['.qfield', '.fabfield']) {
    const el = $(sel);
    if (!el) continue;
    const cs = win.getComputedStyle(el);
    expect(cs.backgroundColor === bg, `${sel} im Modus ${theme}: Hintergrund ${cs.backgroundColor} statt ${bg}`);
    const ring = theme === 'light' && sel === '.fabfield';
    const hasRing = /rgba\(20, 25, 30, 0\.14\) 0px 0px 0px 1px/.test(cs.boxShadow);
    expect(hasRing === ring, `${sel} im Modus ${theme}: Umrandung ${ring ? 'fehlt' : 'ist zu sehen'}`);
   }
   if (win.innerWidth <= 600) {
    const bar = win.getComputedStyle($('.qbar')).backgroundColor;
    const want = theme === 'light' ? 'rgb(236, 238, 241)' : 'rgb(30, 33, 36)';
    expect(bar === want, `Fläche hinter der Schnelleingabe im Modus ${theme}: ${bar} statt ${want}`);
   }
   if (theme === 'light') {
    const input = $('#qin');
    const fg = win.getComputedStyle(input).color;
    expect(contrastOf(fg, 'rgb(255, 255, 255)') >= 7, 'Schrift im hellen Feld zu blass: ' + fg);
   }
  }
 } finally {
  if (own === null) localStorage.removeItem('powerliste-theme'); else localStorage.setItem('powerliste-theme', own);
  await freshApp();
 }
});
