// × unten rechts im Notizpanel verlässt die Ansicht nach einem Tipp auf ein To-Do oder den Kopf einer Themenkarte.
test('Notizpanel: × rechts in der Ecke schließt Panel und Linien, Wechseln und noch ein Tipp gehen weiter', async () => {
 const breite = frame.style.width;
 const offen = () => !!$('#npanel.on');
 const zu = wo => expect(!offen() && !$('.eline') && !$('.npwahl') && !doc.body.classList.contains('npopen') && !modalOpen(), `Nach × ist noch etwas offen (${wo})`);
 await freshApp();
 try {
  for (const width of ['390px', '1200px']) {
   frame.style.width = width;
   frame.style.maxWidth = 'none';
   await sleep(150);
   await zeige(false);
   win.eval(`getTask('K5').t = 'Buchhaltung'; getTask('b').t = 'Ein sehr langer Text, der im Panel niemals in eine einzige Zeile passt und deshalb mit Punkten endet'; save(); render()`);
   const vorher = win.eval('snapshot()');
   for (const [was, ziel] of [['To-Do', () => titleOf('b')], ['Themenkarte', () => $('#acc .tc[data-id="K5"] .chd .t')]]) {
    const wo = `${was}, ${width}`;
    await plusLinien(ziel());
    await sleep(250);
    const p = $('#npanel').getBoundingClientRect(), x = $('#npanel.on .npclose').getBoundingClientRect(), m = $('#npanel .npmenu').getBoundingClientRect();
    expect(p.right - x.right <= 16 && x.top - p.top <= 8 && x.left >= m.right && x.top === m.top, `× steht nicht rechts neben ⋯ in der Ecke (${wo})`);
    expect(x.width >= 44 && x.height >= 36, `× ist zu klein zum Tippen (${wo})`);
    await click('#npanel .npclose');
    zu(wo);
   }
   // Hin und her springen, dann schließt noch ein Tipp auf den Text wie bisher
   await plusLinien(titleOf('b'));
   await plusLinien(titleOf('ex'));
   expect(offen() && win.eval('notizId') === 'ex', `Wechsel zu einem anderen To-Do geht nicht (${width})`);
   await plusLinien(titleOf('ex'));
   zu(`noch ein Tipp, ${width}`);
   expect(win.eval('snapshot()') === vorher, `Öffnen und Schließen ändert etwas (${width})`);
  }
 } finally {
  frame.style.width = breite;
  frame.style.maxWidth = '';
  await freshApp();
 }
});
test('Notizpanel: × beim Schreiben sichert Text und Notiz', async () => {
 await freshApp();
 await zeige(false);
 await dblclick(titleOf('b'));
 $('.titem[data-id="b"] .tinput').value = 'Neuer Text';
 await sleep(500);
 await click('#npanel .npclose');
 expect(saved().tasks.b.t === 'Neuer Text' && !$('#npanel.on') && !$('.tinput'), 'Getippter Text fehlt oder die Bearbeitung bleibt offen');
 await sleep(500);
 await plusLinien(titleOf('b'));
 const feld = $('#npanel textarea');
 feld.focus();
 feld.value = 'Neue Notiz';
 await click('#npanel .npclose');
 expect(saved().tasks.b.note === 'Neue Notiz' && !$('#npanel.on') && !$('.eline'), 'Getippte Notiz fehlt oder das Panel bleibt offen');
 await freshApp();
});
