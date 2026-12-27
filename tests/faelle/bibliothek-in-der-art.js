// Bibliothek oben bei der Art: Schalter unter den Kartenarten, Auswahl „To-Do“ oder „Bibliothek“ bei Kategorien.
const artName = () => $('#modal .ovkname').textContent;
const artOffen = () => !$('#modal .ovkmenu').hidden;
test('Bibliothek bei der Art: Schalter unter den Kartenarten, nur bei „Themenkarte“', async () => {
 try {
  await bibApp(() => {});
  win.eval(`itemOverlay('K5')`);
  await sleep(80);
  expect(!$('#modal .ovmain [name=bib]'), 'Der alte Schalter steht noch weiter unten');
  await ovAct('kindmenu');
  const sw = $('#modal .ovkmenu .ovbib');
  expect(sw.getBoundingClientRect().height > 0 && win.getComputedStyle(sw).borderTopWidth === '1px', 'Schalter oder Linie fehlt unter den Arten');
  await click(sw.querySelector('label'));
  expect(artOffen() && artName() === 'Bibliothekskarte', 'Eingeschaltet steht oben: ' + artName());
  await click('#modal .ovname');
  expect(!artOffen(), 'Tipp daneben schließt das Menü nicht');
  await ovOk();
  expect(saved().tasks.K5.bibliothek === true, 'Einstellung nicht gespeichert');
 } finally {
  await freshApp();
 }
});
test('Bibliothek bei der Art: To-Do in einem Schritt zur Bibliothekskarte', async () => {
 try {
  await bibApp(() => {});
  win.eval(`itemOverlay('g8')`);
  await sleep(80);
  await ovAct('kindmenu');
  const sw = () => $('#modal .ovbib').getBoundingClientRect().height;
  expect(sw() === 0, 'Schalter steht schon beim Einzel-To-Do da');
  await click('#modal .ovkmenu [data-kind="theme"]');
  expect(artOffen() && sw() > 0, 'Nach „Themenkarte“ erscheint der Schalter nicht');
  await click('#modal .ovbib label');
  await ovOk();
  const card = saved().tasks.K8;
  expect(card.theme && card.bibliothek === true, 'Karte ist keine Bibliothekskarte');
 } finally {
  await freshApp();
 }
});
test('Kategorieart: To-Do oder Bibliothek, bei der Sammlung keine Auswahl', async () => {
 try {
  await bibApp(() => {});
  const { cat, area } = saved().tasks.K5;
  const kategorie = () => saved().cats.find(b => b.id === cat).subs.find(k => k.id === area);
  const waehle = async art => {
   win.eval(`kategorieActions('${cat}', '${area}')`);
   await sleep(80);
   await ovAct('kindmenu');
   expect($$('#modal .ovkmenu [role=option]').length === 2, 'Es sollen zwei Arten zur Wahl stehen');
   await click(`#modal .ovkmenu [data-kind="${art}"]`);
   expect(!artOffen() && !$('#modal [name=bib]'), 'Menü bleibt offen oder der alte Schalter ist noch da');
  };
  await waehle('bib');
  expect(artName() === 'Kategorie: Bibliothek', 'Oben steht: ' + artName());
  expect($('#modal .ovsym').getBoundingClientRect().height === 0, 'Eigenes Symbol ist bei „Bibliothek“ noch wählbar');
  await ovOk();
  expect(kategorie().bibliothek === true, 'Bibliothek nicht gespeichert');
  await waehle('todo');
  await ovOk();
  expect(!kategorie().bibliothek, 'Zurück auf „To-Do“ nicht gespeichert');
  // Sammlung: hier diese Kategorie dazu gemacht
  win.eval(`getBereich('${cat}').subs.find(k => k.id === '${area}').inbox = true; kategorieActions('${cat}', '${area}')`);
  await sleep(80);
  expect(!$('#modal .ovkbtn') && $('#modal .ovkind').textContent.trim() === 'Kategorie', 'Sammlung hat eine Auswahl der Art');
  await ovCancel();
 } finally {
  await freshApp();
 }
});
