// Im Bearbeitungsmodus ist die Zeile des To-Dos getönt. Die Karte muss sie an ihren runden Ecken abschneiden,
// sonst liegt am Desktop (Maus) ein eckiger Kasten über der Karte. Übersicht und Tagesplan, Handy und Desktop.
test('Beim Bearbeiten behält die Karte ihre runden Ecken', async () => {
 const breite = frame.style.width;
 await freshApp();
 try {
  for (const width of ['390px', '1200px']) {
   frame.style.width = width;
   frame.style.maxWidth = 'none';
   await sleep(150);
   await zeige(false);
   for (const ansicht of ['Übersicht', 'Tagesplan']) {
    if (ansicht === 'Tagesplan') {
     win.eval(`setToday('g8', true); save(); setView('heute')`);
     await sleep(100);
    }
    // g8 = einzelnes To-Do, c = erstes und g1 = letztes auf einer Themenkarte
    for (const id of ansicht === 'Übersicht' ? ['g8', 'c', 'g1'] : ['g8']) {
     const wo = `${id}, ${ansicht}, ${width}`;
     const item = () => $(`#acc .titem[data-id="${id}"]:not(.mirror)`);
     await dblclick(item().querySelector('.t'));
     expect(item().matches('.editing'), `Bearbeitungsmodus ist nicht offen (${wo})`);
     const card = win.getComputedStyle(item().closest('.card'));
     expect(parseFloat(card.borderTopLeftRadius) > 0 && /clip|hidden/.test(card.overflow), `Die getönte Zeile ragt eckig über die Karte (${wo})`);
     await pressKey(item().querySelector('.tinput'), 'Escape');
    }
   }
  }
 } finally {
  frame.style.width = breite;
  frame.style.maxWidth = '';
 }
});
