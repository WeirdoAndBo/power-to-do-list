// Am Handy steht die Notiz als markierbarer Text da, solange man nicht schreibt. Den Langtipp selbst macht das Handy,
// hier wird die Markierung nachgestellt, die er setzt.
test('Handy: Notiz lässt sich markieren, ohne sie zu bearbeiten (Notizpanel und Fokus, mit und ohne Link)', async () => {
 const breite = frame.style.width;
 await freshApp();
 try {
  frame.style.width = '390px';
  await sleep(150);
  for (const note of ['Erste Zeile\nZweite Zeile', 'Siehe ikea.de\nZweite Zeile']) {
   for (const wo of ['#npanel', '#fokus']) {
    const was = `${wo}, „${note.split('\n')[0]}“`;
    await freshApp();
    await zeige(false);
    win.eval(`getTask('b').note = ${JSON.stringify(note)}; setToday('b', true); save(); render()`);
    if (wo === '#fokus') win.eval(`startFokus('b')`); else await plusLinien(titleOf('b'));
    await sleep(500);
    const text = $(wo + ' .noteview'), feld = $(wo + ' .notebox textarea');
    const finger = async (art, el = text) => {
     el.dispatchEvent(new win.PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }));
     if (art === 'lang') await sleep(700);
     el.dispatchEvent(new win.PointerEvent('pointerup', { bubbles: true, pointerType: 'touch' }));
    };
    expect(text.getClientRects().length && !feld.getClientRects().length, `Notiz steht nicht als Text da (${was})`);
    expect(win.getComputedStyle(text).userSelect === 'text', `Notiz lässt sich nicht markieren (${was})`);
    await finger('lang');
    await click(text);
    expect(doc.activeElement !== feld, `Loslassen nach dem Langtipp bearbeitet (${was})`);
    const auswahl = text.shadowRoot.getSelection ? text.shadowRoot.getSelection() : win.getSelection();
    auswahl.selectAllChildren(text.box);
    expect(auswahl.toString().includes('Zweite Zeile'), `Markierter Text fehlt (${was})`);
    // „Alles auswählen“ meint nur die Notiz, sonst steht der Griff am Anfang ganz oben auf der Seite
    doc.execCommand('selectAll');
    expect(auswahl.toString().trim() === text.box.textContent && text.shadowRoot.contains(auswahl.anchorNode) && text.shadowRoot.contains(auswahl.focusNode), `„Alles auswählen“ bleibt nicht in der Notiz (${was})`);
    await finger('kurz');
    auswahl.removeAllRanges();
    await click(text);
    expect(doc.activeElement !== feld, `Aufheben der Markierung bearbeitet (${was})`);
    await finger('kurz');
    await click(text);
    expect(doc.activeElement === feld && feld.getClientRects().length && feld.value === note, `Ein kurzer Tipp bearbeitet nicht (${was})`);
    feld.blur();
    await sleep(400);
    expect(text.getClientRects().length, `Nach dem Schreiben nicht wieder als Text (${was})`);
   }
  }
 } finally {
  frame.style.width = breite;
  await freshApp();
 }
});
test('Handy: Tipp in die Notiz setzt den Cursor dorthin, leere Notiz bleibt ein Feld', async () => {
 const breite = frame.style.width;
 await freshApp();
 try {
  frame.style.width = '390px';
  await sleep(150);
  await zeige(false);
  win.eval(`getTask('b').note = 'Erste Zeile\\nZweite Zeile'; delete getTask('ex').note; save(); render()`);
  await plusLinien(titleOf('b'));
  await sleep(500);
  const text = $('#npanel .noteview'), feld = $('#npanel textarea');
  const stelle = doc.createRange();
  stelle.setStart(text.box.firstChild, 14);
  stelle.setEnd(text.box.firstChild, 15);
  const r = stelle.getBoundingClientRect();
  text.dispatchEvent(new win.MouseEvent('click', { bubbles: true, cancelable: true, clientX: r.left + 1, clientY: (r.top + r.bottom) / 2 }));
  expect(doc.activeElement === feld && feld.selectionStart === 14 && feld.selectionEnd === 14, `Cursor steht bei ${feld.selectionStart} statt 14`);
  feld.blur();
  await click('#npanel .npclose');
  await sleep(500);
  await plusLinien(titleOf('ex'));
  expect($('#npanel textarea').getClientRects().length, 'Leere Notiz ist kein Eingabefeld');
 } finally {
  frame.style.width = breite;
  await freshApp();
 }
});
