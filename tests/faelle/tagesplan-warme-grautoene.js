// Die Grautöne im Tagesplan sind wärmer als in der Übersicht (mehr Rot als Blau), hell und dunkel, am Handy
// und am Desktop. Die Übersicht behält ihr kühles Grau.
test('Tagesplan: warme Grautöne, Übersicht unverändert kühl', async () => {
 const own = localStorage.getItem('powerliste-theme');
 const bg = selector => win.getComputedStyle($(selector)).backgroundColor;
 const warmth = selector => { const [r, , b] = rgbOf(bg(selector)); return r - b; };
 try {
  for (const width of ['390px', '1100px']) {
   frame.style.width = width;
   await sleep(200);
   for (const theme of ['light', 'dark']) {
    localStorage.setItem('powerliste-theme', theme);
    await freshApp();
    const where = `${width}, ${theme}`;
    expect(warmth('body') < 0, `${where}: Übersicht ist nicht mehr kühl (${bg('body')})`);
    await click('.wrap>.switch [data-view="heute"]');
    await sleep(300);
    for (const selector of ['body', '.dayhd', width === '390px' ? '.wrap>.switch' : '.wrap>header']) {
     expect(warmth(selector) > 0, `${where}: ${selector} ist im Tagesplan nicht warm (${bg(selector)})`);
    }
    await click('.wrap>.switch [data-view="baum"]');
    await sleep(300);
    expect(warmth('body') < 0, `${where}: Übersicht bleibt nach dem Tagesplan warm (${bg('body')})`);
   }
  }
 } finally {
  if (own === null) localStorage.removeItem('powerliste-theme'); else localStorage.setItem('powerliste-theme', own);
  frame.style.width = '';
  await sleep(200);
  await freshApp();
 }
});
