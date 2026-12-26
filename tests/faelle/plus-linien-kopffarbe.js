// „+“-Linien nach einem Tipp auf den Text (.eline) und die schwebende Linie am Desktop (.rowins) haben die Farbe des
// Kartenkopfs. Nach einem Tipp sind die Knöpfe nicht ausgefüllt, nur gestrichelt umrandet; schwebend sind
// sie gefüllt (sie liegen über anderem), mit Schrift in Schwarz oder Weiß. Im hellen und im dunklen Modus.
test('„+“-Linien nach einem Tipp und beim Drüberfahren in der Farbe des Kartenkopfs', async () => {
 const own = localStorage.getItem('powerliste-theme');
 frame.style.width = '1100px';
 await sleep(200);
 const bw = ['oklch(0 0 0)', 'oklch(1 0 0)', 'rgb(0, 0, 0)', 'rgb(255, 255, 255)'];
 const pruefe = (el, was, head) => {
  const cs = win.getComputedStyle(el);
  const karte = win.getComputedStyle($('.tc[data-id="CQ"]')).backgroundColor;
  expect(cs.borderTopStyle === 'dashed' && cs.borderTopColor === head, `${was}: Rand ${cs.borderTopStyle} ${cs.borderTopColor} statt gestrichelt in Kopffarbe ${head}`);
  expect(cs.backgroundColor === karte, `${was}: ausgefüllt mit ${cs.backgroundColor} statt wie die Karte ${karte}`);
  expect(win.getComputedStyle(el.querySelector('span')).backgroundColor === 'rgba(0, 0, 0, 0)', `${was}: Plus ist hinterlegt`);
 };
 try {
  for (const theme of ['light', 'dark']) {
   localStorage.setItem('powerliste-theme', theme);
   localStorage.setItem(KEY, JSON.stringify(gapData()));
   await loadApp();
   const head = win.getComputedStyle($('.tc[data-id="CQ"] .chd')).backgroundColor;
   await plusLinien(titleOf('q1'));
   const pills = $$('.tc[data-id="CQ"] .eline em');
   expect(pills.length >= 2, `Modus ${theme}: ein Tipp zeigt keine „+“-Linien`);
   pills.forEach(em => pruefe(em, `Modus ${theme}, Knopf nach einem Tipp`, head));
   // Schrift dünner und blasser als der Text des To-Dos
   const todo = win.getComputedStyle(titleOf('q1')), knopf = win.getComputedStyle(pills[0]);
   expect(+knopf.fontWeight <= 500 && knopf.color !== todo.color, `Modus ${theme}: Schrift im Knopf hebt sich nicht vom To-Do ab (${knopf.fontWeight}, ${knopf.color})`);
   expect(pills[0].getBoundingClientRect().height >= 27, `Modus ${theme}: Knopf zu niedrig`);
   const dash = win.getComputedStyle($('.tc[data-id="CQ"] .eline'), '::before').borderTopColor;
   expect(dash === head, `Modus ${theme}: Linie ${dash} statt Kopffarbe ${head}`);
   // Schwebende Linie am Desktop: gleiche Gestaltung (die App legt sie beim Drüberfahren in die Spalte)
   const col = $('.tc[data-id="CQ"]').closest('.col');
   const line = win.document.createElement('button');
   line.className = 'rowins';
   line.innerHTML = '<i><span>+</span><b>danach</b></i>';
   col.append(line);
   const ri = win.getComputedStyle(line.querySelector('i'));
   expect(ri.backgroundColor === head, `Modus ${theme}: schwebende Linie ${ri.backgroundColor} statt Kopffarbe ${head}`);
   expect(bw.includes(ri.color), `Modus ${theme}: Schrift der schwebenden Linie nicht schwarz oder weiß: ${ri.color}`);
   line.remove();
  }
 } finally {
  if (own === null) localStorage.removeItem('powerliste-theme'); else localStorage.setItem('powerliste-theme', own);
  frame.style.width = '';
  await sleep(200);
  await freshApp();
 }
});
