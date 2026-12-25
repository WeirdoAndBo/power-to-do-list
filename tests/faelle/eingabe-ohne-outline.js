// Eine aktive Eingabe bekommt keine Outline: weder Rand noch Ring noch outline, hell und dunkel.
test('Aktive Eingabe ohne Outline', async () => {
 const own = localStorage.getItem('powerliste-theme');
 const style = el => win.getComputedStyle(el);
 const check = async (name, input) => {
  const box = input.parentElement;
  const before = style(box).boxShadow;
  input.focus();
  await sleep(250);
  expect(doc.activeElement === input, `${name}: Feld ist nicht aktiv`);
  for (const el of [box, input]) {
   const cs = style(el);
   expect(cs.outlineStyle === 'none', `${name}: outline ${cs.outline}`);
   expect(cs.borderTopWidth === '0px' || cs.borderTopColor === 'rgba(0, 0, 0, 0)', `${name}: Rand ${cs.border}`);
  }
  if (!box.matches('.colnew')) expect(style(box).boxShadow === before, `${name}: Ring ${style(box).boxShadow}`);
  input.blur();
 };
 try {
  for (const theme of ['light', 'dark']) {
   localStorage.setItem('powerliste-theme', theme);
   frame.style.width = '';
   await sleep(200);
   await freshApp();
   await check(`Spaltenende, ${theme}`, $('.colnewin[data-area="fin"]'));
   await click('.fabbtn');
   await sleep(250);
   await check(`Runder Knopf, ${theme}`, $('.fabin'));
   await click('.wrap>.switch [data-view="heute"]');
   await sleep(100);
   if ($('.daynewin')) await check(`Tagesplan, ${theme}`, $('.daynewin'));
   frame.style.width = '390px';
   await sleep(200);
   await freshApp();
   await check(`Handy, ${theme}`, $('#qin'));
  }
 } finally {
  if (own === null) localStorage.removeItem('powerliste-theme'); else localStorage.setItem('powerliste-theme', own);
  frame.style.width = '';
  await sleep(200);
  await freshApp();
 }
});
