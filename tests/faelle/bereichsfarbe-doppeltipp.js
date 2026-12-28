// Doppeltipp auf den Namen eines Bereichs bearbeitet Name und Farbe an Ort und Stelle, offen und zugeklappt
// (mitSeite steht in seitenpanel-desktop.js)
const bereichVon = id => saved().cats.find(b => b.id === id);
test('Bereich: Doppeltipp bearbeitet Name und Farbe', async () => {
 for (const width of ['320px', '390px', '1200px']) for (const offen of [true, false]) await mitSeite(width, async () => {
  const wo = `${width}, ${offen ? 'offen' : 'zugeklappt'}`;
  win.eval(`state.openCat = ${offen ? "'arbeit'" : 'null'}; save(); render()`);
  await sleep(100);
  const zeile = () => $(offen ? '#acc .cat.open[data-cat="arbeit"]' : '#acc .catbar[data-cat="arbeit"]');
  const name = () => [...zeile().querySelectorAll(offen ? '.cname, .ct .bname' : 'b')].find(el => el.offsetParent);
  const alt = bereichVon('arbeit');
  await dblclick(name());
  const feld = zeile().querySelector('.renin');
  expect(feld && feld === doc.activeElement && zeile().querySelector('.editsym svg'), `Namensfeld oder Farbknopf fehlt (${wo})`);
  expect(feld.offsetWidth >= 90, `Zu wenig Platz für den Namen: ${feld.offsetWidth} (${wo})`);
  await click(zeile().querySelector('.editsym'));
  const menue = $('.symmenu').getBoundingClientRect();
  expect(menue.left >= 0 && menue.right <= win.innerWidth && menue.top >= feld.getBoundingClientRect().bottom && menue.bottom <= win.innerHeight, `Farbauswahl ragt hinaus oder verdeckt den Namen (${wo})`);
  expect($('.symmenu input:checked').value === alt.color && $$('.symmenu .swatches').length === 5, `Farbauswahl unvollständig (${wo})`);
  const wahl = $$('.symmenu .earth label')[7], farbe = wahl.querySelector('input').value;
  await click(wahl);
  expect(feld === doc.activeElement && !$('.symmenu') && bereichVon('arbeit').color === alt.color, `Farbwahl beendet das Bearbeiten (${wo})`);
  expect(zeile().style.getPropertyValue('--c') === farbe, `Die gewählte Farbe ist nicht gleich zu sehen (${wo})`);
  feld.value = 'Beruf';
  await pressKey(feld, 'Enter');
  expect(bereichVon('arbeit').color === farbe && bereichVon('arbeit').name === 'Beruf', `Name und Farbe nicht gespeichert (${wo})`);
  await undoLast();
  expect(bereichVon('arbeit').color === alt.color && bereichVon('arbeit').name === alt.name, `Rückgängig nimmt nicht beides zurück (${wo})`);
  await sleep(500);
  await dblclick(name());
  await click(zeile().querySelector('.editsym'));
  await click($$('.symmenu .bright label')[0]);
  await pressKey(zeile().querySelector('.renin'), 'Escape');
  expect(bereichVon('arbeit').color === alt.color && zeile().style.getPropertyValue('--c') === alt.color, `Escape verwirft die Farbe nicht (${wo})`);
 });
});
test('Farbreihe „Sand und Erde“: in jeder Farbauswahl, Schrift gut lesbar, hebt sich von den Karten ab', async () => {
 await freshApp();
 const farben = win.eval('EARTH_COLORS');
 const reihe = () => $$('#modal .swatches.earth input[name=color]').map(i => i.value).join();
 await bereichActions('arbeit');
 await ovAct('col');
 expect(reihe() === farben.join(), 'Reihe fehlt in den Einstellungen des Bereichs');
 $$('#modal .swatches.earth label')[2].click();
 await sleep(30);
 await ovOk();
 expect(bereichVon('arbeit').color === farben[2], 'Farbe wird nicht gespeichert');
 win.eval('bereichDialog()');
 await sleep(50);
 expect(reihe() === farben.join(), 'Reihe fehlt beim Anlegen eines Bereichs');
 const probe = doc.createElement('b');
 doc.body.append(probe);
 try {
  for (const mode of ['light', 'dark']) {
   doc.documentElement.dataset.theme = mode;
   for (const c of farben) {
    probe.style.cssText = `--c:${c};color:var(--on,#fff);background:var(--card)`;
    const stil = win.getComputedStyle(probe);
    expect(contrastOf(stil.color, c) >= 4.5, `Schrift auf ${c} (${mode}) nur ${contrastOf(stil.color, c).toFixed(1)} : 1`);
    if (mode === 'dark') expect(contrastOf(stil.backgroundColor, c) >= 3, `${c} geht auf dunklen Karten unter`);
   }
  }
 } finally {
  await freshApp();
 }
});
