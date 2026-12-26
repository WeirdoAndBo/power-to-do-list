// Doppeltipp (Doppelklick) auf den Text = bearbeiten, ein einzelner Tipp darauf ändert nichts (er zeigt nur die „+“-Linien, siehe einfachtipp-pluslinien.js). Übersicht und Tagesplan.
test('Text eines To-Dos: ein Tipp ändert nichts, Doppeltipp bearbeitet (Handy und Desktop, Übersicht und Tagesplan)', async () => {
 const frame = document.getElementById('app');
 const breite = frame.style.width;
 await freshApp();
 for (const width of ['390px', '1200px']) {
  frame.style.width = width;
  frame.style.maxWidth = 'none';
  await sleep(150);
  await zeige(false);
  for (const ansicht of ['Übersicht', 'Tagesplan']) {
   if (ansicht === 'Tagesplan') {
    win.eval(`setToday('b', true); save(); setView('heute')`);
    await sleep(100);
   }
   const wo = `${ansicht}, ${width}`;
   const text = () => $('#acc .titem[data-id="b"]:not(.mirror) .t');
   expect(text(), `To-Do fehlt (${wo})`);
   const vorher = win.eval('snapshot()');
   await click(text());
   expect(!$('.tinput:not(.linput)') && !modalOpen(), `Ein Tipp auf den Text öffnet schon etwas (${wo})`);
   await sleep(500);
   await click(text());
   expect(!$('.tinput:not(.linput)'), `Zwei langsame Tipps gelten als Doppeltipp (${wo})`);
   expect(win.eval('snapshot()') === vorher, `Ein Tipp auf den Text ändert etwas (${wo})`);
   await sleep(500);
   // Auch neben dem Text, im Textbereich der Zeile
   await dblclick(text().closest('.ttext'));
   const field = $('#acc .titem[data-id="b"] .tinput');
   expect(field && doc.activeElement === field, `Doppeltipp öffnet den Bearbeitungsmodus nicht (${wo})`);
   await pressKey(field, 'Escape');
  }
 }
 frame.style.width = breite;
 frame.style.maxWidth = '';
 await freshApp();
});
test('Fokusmodus: Doppeltipp auf den Text bearbeitet, Rückgängig nimmt es zurück', async () => {
 await freshApp();
 win.eval(`setToday('b', true); save(); setView('heute'); startFokus('b')`);
 await sleep(100);
 const text = () => $('#fokus .fktitel .fktext');
 const alt = getTaskTitle('b');
 await click(text());
 expect(!$('#fokus .tinput'), 'Ein Tipp öffnet im Fokus schon das Feld');
 await sleep(500);
 await dblclick(text());
 const field = $('#fokus .tinput');
 expect(field && doc.activeElement === field, 'Doppeltipp öffnet im Fokus kein Feld');
 field.value = 'Neuer Text im Fokus';
 await pressKey(field, 'Enter');
 expect(getTaskTitle('b') === 'Neuer Text im Fokus' && text().textContent === 'Neuer Text im Fokus', 'Text im Fokus nicht gespeichert: ' + getTaskTitle('b') + ' | ' + text()?.textContent);
 await click('#fokus [data-fk="undo"]');
 expect(getTaskTitle('b') === alt, 'Rückgängig im Fokus nimmt die Textänderung nicht zurück');
 await freshApp();
});
test('Kreis lange drücken (Finger) hakt nicht ab, ein kurzer Tipp schon', async () => {
 await freshApp();
 await zeige(false);
 const kreis = () => $('.titem[data-id="b"]:not(.mirror) .check');
 const finger = type => kreis().dispatchEvent(new win.PointerEvent(type, { bubbles: true, cancelable: true, pointerType: 'touch', pointerId: 7, isPrimary: true, button: 0 }));
 finger('pointerdown');
 await sleep(900);
 finger('pointerup');
 await click(kreis());
 await sleep(400);
 expect(!saved().tasks.b.done, 'Lange drücken hakt das To-Do ab');
 finger('pointerdown');
 finger('pointerup');
 await click(kreis());
 await sleep(400);
 expect(saved().tasks.b.done, 'Kurzer Tipp hakt nicht mehr ab');
 await freshApp();
});
