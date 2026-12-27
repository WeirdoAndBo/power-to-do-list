// Einstellungen am Handy: Mit Notiz zeigt das Feld mindestens 8 Zeilen, leer bleibt es klein.
test('Einstellungen am Handy: befüllte Notiz mindestens 8 Zeilen hoch, leere klein', async () => {
 const { width, height, maxWidth } = frame.style;
 const zeilen = el => {
  const s = win.getComputedStyle(el);
  return (el.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom)) / parseFloat(s.lineHeight);
 };
 const lang = Array.from({ length: 20 }, (_, i) => `Zeile ${i + 1}`).join('\n');
 const oeffne = async note => {
  win.eval(`getTask('g1').note = ${JSON.stringify(note)}; void itemOverlay('g1')`);
  await sleep(60);
  return [...$('#modal .notebox').children].find(el => el.getClientRects().length);
 };
 try {
  Object.assign(frame.style, { width: '360px', height: '640px', maxWidth: 'none' });
  await freshApp();
  for (const [was, note] of [['kurz', 'Kurz'], ['lang', lang], ['kurz mit Link', 'https://example.org'], ['lang mit Link', lang + '\nhttps://example.org']]) {
   const feld = await oeffne(note);
   expect(zeilen(feld) >= 7.99, `Notiz ${was}: nur ${zeilen(feld).toFixed(1)} Zeilen`);
   if (note.startsWith(lang)) {
    feld.scrollTop = 99999;
    expect(feld.scrollTop > 0, `Notiz ${was}: lässt sich nicht scrollen`);
   }
   await click('#modal .mclose');
  }
  const leer = await oeffne('');
  expect(zeilen(leer) < 5, `Leeres Feld ist ${zeilen(leer).toFixed(1)} Zeilen hoch`);
  leer.value = 'Text';
  expect(zeilen(leer) >= 7.99, 'Feld wächst beim Schreiben nicht');
  await click('#modal .mclose');
  frame.style.width = '1000px';
  await sleep(100);
  await freshApp();
  expect(zeilen(await oeffne('Kurz')) < 5, 'Am Desktop hat sich die Höhe geändert');
  await click('#modal .mclose');
 } finally {
  Object.assign(frame.style, { width, height, maxWidth });
  await freshApp();
 }
});
