// Handy: Doppeltipp auf den Namen einer Kategorie bearbeitet Name und Symbol an Ort und Stelle (katKopf und katVon stehen
// in seitenpanel-kategorien.js, mitSeite in seitenpanel-desktop.js)
test('Kategorie am Handy: Doppeltipp bearbeitet Name und Symbol', async () => {
 for (const width of ['390px', '320px']) await mitSeite(width, async () => {
  await dblclick(katKopf('akq'));
  const kopf = katKopf('akq');
  const feld = kopf.querySelector('.renin');
  expect(feld === doc.activeElement && kopf.querySelector('.editsym'), `Namensfeld oder Symbolknopf fehlt (${width})`);
  expect(feld.offsetWidth >= 90 && kopf.scrollWidth <= kopf.clientWidth + 1, `Zu wenig Platz für den Namen (${width})`);
  await click('.editsym');
  const menue = $('.symmenu').getBoundingClientRect();
  expect(menue.left >= 0 && menue.right <= win.innerWidth && menue.top >= feld.getBoundingClientRect().bottom && menue.bottom <= win.innerHeight, `Symbolauswahl ragt hinaus oder verdeckt den Namen (${width})`);
  const wahl = $$('.symmenu label')[3];
  const symbol = wahl.querySelector('input').value;
  await click(wahl);
  expect(feld === doc.activeElement && !$('.symmenu') && !katVon('akq').icon, `Symbolwahl beendet das Bearbeiten (${width})`);
  feld.value = 'Kunden';
  await pressKey(feld, 'Enter');
  expect(katVon('akq').icon === symbol && katVon('akq').name === 'Kunden' && katKopf('akq').querySelector('.kico'), `Name und Symbol nicht gespeichert (${width})`);
  await undoLast();
  expect(!katVon('akq').icon && katVon('akq').name === 'Akquise', `Rückgängig nimmt nicht beides zurück (${width})`);
  await sleep(500);
  await dblclick(katKopf('akq'));
  await click('.editsym');
  await click($$('.symmenu label')[5]);
  await pressKey($('.colhead .renin'), 'Escape');
  expect(!katVon('akq').icon, `Escape verwirft das Symbol nicht (${width})`);
 });
});
