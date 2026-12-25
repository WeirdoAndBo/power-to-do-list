// Updates: Die App lädt sich nur neu, wenn auf dem Server eine höhere VERSION steht, höchstens einmal pro Version.
// Wechselnde ETags (GitHub Pages liefert je nach Server andere) lösen nichts aus.
test('Update: Neuladen und Meldung nur einmal pro neuer Version, Kategorie bleibt', async () => {
 const SESSION = ['powerliste-update-geladen', 'powerliste-update-versucht', 'powerliste-update-spalte'];
 const SHOWN = 'powerliste-update-gemeldet';
 const ownShown = localStorage.getItem(SHOWN);
 const reset = () => { SESSION.forEach(k => sessionStorage.removeItem(k)); localStorage.removeItem(SHOWN); };
 let serverVersion = '';
 let etag = 0;
 let loads = 0;
 const countLoad = () => { loads++; };
 // Der Server im Test: gibt für sw.js die gewünschte Version und bei jeder Anfrage einen anderen ETag zurück
 const fakeServer = () => {
  win.fetch = async url => new win.Response(/sw\.js$/.test(url) ? `const VERSION = '${serverVersion}';` : '', { headers: { etag: `"${etag++}"` } });
 };
 // Zur App zurückkommen, mehr als 20 Sekunden nach der letzten Prüfung
 const comeBack = async () => {
  const later = Date.now() + 60000 * (etag + 1);
  win.Date.now = () => later;
  win.dispatchEvent(new win.Event('focus'));
  await sleep(600);
  win = frame.contentWindow;
  doc = frame.contentDocument;
 };
 const toastShown = () => !$('#toast').hidden && /Neue Version/.test($('#toast').textContent);
 try {
  frame.style.width = '390px';
  reset();
  await freshApp();
  const running = win.eval('APP_VERSION');
  const newer = win.eval('isNewerVersion');
  expect(newer('1.10.0-d', '1.9.3-d') && newer('2.0.0', '1.99.9') && !newer('1.9.3-d', '1.9.3-d') && !newer('1.9.3', '1.10.0'), 'Versionen werden falsch verglichen');
  frame.addEventListener('load', countLoad);

  fakeServer();
  serverVersion = running;
  for (let i = 0; i < 3; i++) await comeBack();
  expect(loads === 0, 'App lädt neu, obwohl die Version gleich ist');
  serverVersion = '0.0.1-d';
  await comeBack();
  expect(loads === 0, 'App lädt neu, obwohl der Server eine ältere Version liefert');

  win.eval('currentColumn = 1');
  serverVersion = '999.0.0-d';
  await comeBack();
  expect(loads === 1, `Neue Version: ${loads} statt 1 Mal neu geladen`);
  expect(toastShown(), 'Meldung zur neuen Version fehlt');
  expect(win.eval('currentColumn') === 1 && $('#cols').scrollLeft > 0, 'Nach dem Update steht wieder die erste Kategorie da');

  // Der Server lieferte noch die alten Dateien: nicht immer wieder neu laden
  fakeServer();
  await comeBack();
  expect(loads === 1, 'App lädt für dieselbe Version noch einmal neu');
  // Selbst wenn doch noch einmal neu geladen wird, kommt die Meldung nicht wieder
  sessionStorage.removeItem('powerliste-update-versucht');
  fakeServer();
  await comeBack();
  expect(loads === 2 && !toastShown(), 'Meldung kommt für dieselbe Version ein zweites Mal');
 } finally {
  frame.removeEventListener('load', countLoad);
  reset();
  if (ownShown !== null) localStorage.setItem(SHOWN, ownShown);
  frame.style.width = '';
  await freshApp();
 }
});
