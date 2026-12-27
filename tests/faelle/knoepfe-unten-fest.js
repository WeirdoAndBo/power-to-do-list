// In jedem Overlay mit Hauptknopf steht die Knopfleiste unten fest, egal wie weit der Inhalt gescrollt ist.
test('Overlays: Bestätigen und Abbrechen stehen unten fest', async () => {
 const { width, height } = frame.style;
 const overlays = [
  ['Neuer Bereich', 'bereichDialog()', 'Anlegen'],
  ['Neue Kategorie', `kategorieDialog('arbeit')`, 'Anlegen'],
  ['Neues To-Do', 'newTaskDialog()', 'Anlegen'],
  ['Unter-To-Do', `addTask('', 'g1')`, 'Hinzufügen'],
  ['Pausenbalken', `pauseDialog('pb')`, 'Löschen Abbrechen Fertig'],
  ['Bereich', `bereichActions('arbeit')`, 'Abbrechen Fertig'],
  ['Kategorie', `kategorieActions('arbeit', 'akq')`, 'Abbrechen Fertig'],
  ['To-Do', `itemOverlay('g1')`, 'Abbrechen Fertig'],
  ['Tagesplan', 'heuteSettingsDialog()', 'Abbrechen Fertig'],
  ['Synchronisation', 'PowerSync.openSettings()', 'So richtest du das ein Verbinden']
 ];
 try {
  // 800 = Handy, 400 = Handy mit offener Tastatur (sie verkleinert das Fenster)
  for (const [px, high] of [[360, 800], [360, 400], [1000, 700]]) {
   frame.style.maxWidth = 'none';
   frame.style.width = px + 'px';
   frame.style.height = high + 'px';
   await freshApp();
   win.eval(`state.dayHeads = [{ id: 'pb', t: 'Pause', day: dayStart(), order: 1, pause: true }]`);
   for (const [name, open, labels] of overlays) {
    const wo = `${name} (${px} × ${high})`;
    win.eval(`void ${open}`);
    await sleep(60);
    expect(modalOpen(), `${wo}: Overlay geht nicht auf`);
    const box = $('#modal .box');
    const foot = $('#modal .box>.mfoot');
    expect(foot, `${wo}: Knopfleiste fehlt`);
    expect([...foot.querySelectorAll('.btn')].map(b => b.textContent.trim()).join(' ') === labels, `${wo}: Beschriftung geändert: ${foot.textContent}`);
    const scrolls = box.scrollHeight > box.clientHeight + 1;
    if (px < 601 || scrolls) {
     for (const top of [0, 99999]) {
      box.scrollTop = top;
      const gap = box.getBoundingClientRect().bottom - foot.getBoundingClientRect().bottom;
      expect(Math.abs(gap) < 1.5, `${wo}: Knopfleiste steht nicht unten (Abstand ${gap})`);
     }
     // Ganz unten steht der Inhalt über der Leiste, nicht dahinter
     expect($('#modal .mbody').getBoundingClientRect().bottom <= foot.getBoundingClientRect().top + 1, `${wo}: Inhalt endet hinter der Leiste`);
    }
    await click('#modal .mclose');
   }
  }
 } finally {
  Object.assign(frame.style, { width, height, maxWidth: '' });
  await freshApp();
 }
});

test('Overlay am Handy: Mit Tastatur bleibt das Feld über der Knopfleiste sichtbar', async () => {
 const { width, height } = frame.style;
 try {
  Object.assign(frame.style, { width: '360px', height: '800px' });
  await freshApp();
  win.eval('void PowerSync.openSettings()');
  await sleep(60);
  const field = $('#modal [name=pass]');
  field.focus();
  await sleep(800);
  frame.style.height = '420px';
  await sleep(100);
  // Im Rahmen meldet der Browser die Tastatur nicht von selbst
  win.visualViewport.dispatchEvent(new win.Event('resize'));
  await sleep(200);
  const box = field.getBoundingClientRect();
  expect(box.top >= 0 && box.bottom <= $('#modal .mfoot').getBoundingClientRect().top, 'Das Feld liegt hinter der Knopfleiste');
 } finally {
  Object.assign(frame.style, { width, height });
  await freshApp();
 }
});
