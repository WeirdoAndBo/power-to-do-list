// Seitenpanel für Kategorien (nur Desktop): Ein Doppelklick auf den Spaltenkopf zeigt rechts die Einstellungen und
// bearbeitet am Kopf Name und Symbol, ein einfacher Klick öffnet nichts. mitSeite, seiteFeld, seiteOffen und seiteStellen stehen in seitenpanel-desktop.js.
const katKopf = id => $(`#acc .cat.open .col[data-area="${id}"] > .colhead h2`);
const katVon = (id, b = 'arbeit') => saved().cats.find(c => c.id === b).subs.find(k => k.id === id);
const katNamen = (b = 'arbeit') => saved().cats.find(c => c.id === b).subs.map(k => k.name).join();
const katMenue = id => katKopf(id).dispatchEvent(new win.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 200, clientY: 300 }));

test('Seitenpanel Kategorie: Doppelklick auf den Kopf zeigt rechts alle Einstellungen, ihre Spalte bleibt kräftig', async () => {
 for (const width of ['1400px', '1000px', '640px']) await mitSeite(width, async () => {
  const vorher = win.eval('snapshot()');
  await seiteAuf(katKopf('akq'));
  await sleep(250);
  expect(seiteOffen() && !modalOpen(), `Seitenpanel fehlt (${width})`);
  expect(seiteFeld('name').value === 'Akquise' && seiteFeld('katart') && seiteFeld('ob') && seiteFeld('desc') && $('#npanel .ovsym') && $('#npanel [data-ov="dupwith"]') && $('#npanel [data-ov="delall"]'), `Es fehlt etwas (${width})`);
  const kopf = katKopf('akq').getBoundingClientRect();
  expect(kopf.left >= 0 && kopf.right <= $('#npanel').getBoundingClientRect().left, `Der Kopf liegt unter dem Panel (${width})`);
  const blass = id => win.getComputedStyle($(`#acc .tc[data-id="${id}"]`)).opacity;
  expect(blass('K1') === '1' && blass('K5') === '0.5', `Falsche Spalte gedämpft (${width})`);
  await seiteAuf(katKopf('fin'));
  expect(seiteFeld('name').value === 'Finanzen' && $$('.npseite').length === 1, `Wechsel zur anderen Kategorie geht nicht (${width})`);
  $('#npanel .npseite').focus();  // beendet das Bearbeiten am Kopf wie ein Mausklick
  await plusLinien(katKopf('fin'));
  expect(!seiteOffen() && !doc.body.classList.contains('npseitig'), `Noch ein Klick schließt nicht (${width})`);
  expect(win.eval('snapshot()') === vorher, `Ansehen ändert etwas (${width})`);
 });
});
test('Seitenpanel Kategorie: Verlassen speichert, „Abbrechen“ und Escape verwerfen', async () => {
 await mitSeite('1200px', async () => {
  await seiteAuf(katKopf('akq'));
  await seiteStellen('name', 'Kunden');
  await seiteStellen('desc', 'Neue Leute');
  await click('#npanel [data-ov="kindmenu"]');
  await click('#npanel [data-ov="kindpick"][data-kind="bib"]');
  await click('#npanel [name=sort][value=za]');
  await click('#npanel [data-ov="pos"]');
  await click('#npanel [data-ov="posdown"]');
  await seiteAuf(titleOf('r1'));
  const k = katVon('akq');
  expect(k.name === 'Kunden' && k.desc === 'Neue Leute' && k.bibliothek && k.sortierung === 'za', 'Doppelklick auf ein To-Do speichert nicht');
  expect(/Finanzen,Kunden,Orga$/.test(katNamen()), 'Position nicht übernommen: ' + katNamen());
  expect(seiteOffen() && win.eval('seite.id') === 'r1', 'Das To-Do ist danach nicht offen');
  await undoLast();
  expect(katVon('akq').name === 'Akquise' && !katVon('akq').bibliothek && /Akquise,Finanzen/.test(katNamen()), 'Rückgängig geht nicht');
  for (const wie of ['Abbrechen', 'Escape']) {
   await seiteAuf(katKopf('akq'));
   await seiteStellen('name', 'Weg damit');
   if (wie === 'Escape') await pressKey(seiteFeld('name'), 'Escape');
   else await click('#npanel .mfoot [data-v=""]');
   expect(!seiteOffen() && katVon('akq').name === 'Akquise', `${wie} verwirft nicht`);
  }
  await seiteAuf(katKopf('fin'));
  await seiteStellen('ob', 'privat');
  await click('#npanel .mfoot [data-v="ok"]');
  await sleep(100);
  expect(!katVon('fin') && katVon('fin', 'privat') && where('r1').cat === 'privat', 'Anderer Bereich nicht übernommen');
 });
});
test('Seitenpanel Kategorie: Änderungen in der Liste daneben gehen nicht verloren', async () => {
 await mitSeite('1200px', async () => {
  await seiteAuf(katKopf('akq'));
  await seiteStellen('name', 'Getippt');
  await click('#npanel [data-ov="posdown"]');
  win.eval(`state = JSON.parse(snapshot()); getBereich('arbeit').subs.find(k => k.id === 'akq').desc = 'Vom anderen Gerät'; save(); renderInBackground()`);
  await sleep(80);
  expect(seiteFeld('name').value === 'Getippt' && seiteFeld('desc').value === 'Vom anderen Gerät', 'Panel gleicht sich nicht an oder vergisst Getipptes');
  await click('#npanel .npclose');
  expect(katVon('akq').name === 'Getippt' && katVon('akq').desc === 'Vom anderen Gerät' && /Finanzen,Getippt/.test(katNamen()), 'Speichern verliert etwas: ' + katNamen());
 });
});
test('Seitenpanel Kategorie: Duplizieren, Neue Kategorie, Löschen und Rechtsklick', async () => {
 await mitSeite('1200px', async () => {
  await seiteAuf(katKopf('orga'));
  await seiteStellen('name', 'Büro');
  await click('#npanel [data-sec=dup] .acch');
  await click('#npanel [data-ov="dupwith"]');
  await sleep(100);
  expect(!seiteOffen() && /Büro,Büro \(Kopie\)$/.test(katNamen()), 'Duplizieren geht nicht: ' + katNamen());
  await seiteAuf(katKopf('orga'));
  await click('#npanel [data-ov="new"]');
  await sleep(100);
  expect(modalOpen() && !seiteOffen() && /Neue Kategorie/.test($('#modal').textContent), 'Neue Kategorie öffnet nicht');
  await closeModal();
  await seiteAuf(katKopf('orga'));
  await click('#npanel .danger .acch');
  await click('#npanel [data-ov="delkeep"]');
  await sleep(100);
  expect(!katVon('orga') && saved().tasks.g8 && !seiteOffen(), 'Löschen geht nicht');
  await undoLast();
  expect(katVon('orga'), 'Löschen lässt sich nicht zurücknehmen');
  katMenue('akq');
  await sleep(60);
  expect($('.ctxmenu [data-act="kren"]') && $('.ctxmenu [data-act="kdel"]') && !seiteOffen(), 'Rechtsklick öffnet nicht das Menü');
  await click('.ctxmenu [data-act="kren"]');
  await sleep(60);
  expect($('.colhead .renin') && !seiteOffen(), 'Umbenennen im Menü bearbeitet nicht nur am Kopf');
  await pressKey($('.colhead .renin'), 'Escape');
  katMenue('akq');
  await sleep(60);
  await click('.ctxmenu [data-act="editsub"]');
  expect(modalOpen(), 'Einstellungen im Menü öffnen nicht das Overlay');
  await ovCancel();
 });
});
test('Seitenpanel Kategorie: Doppelklick bearbeitet auch Name und Symbol am Kopf, ein Klick öffnet nichts', async () => {
 await mitSeite('1200px', async () => {
  await plusLinien(katKopf('akq'));
  expect(!$('#npanel.on') && !$('.colhead .renin'), 'Ein einfacher Klick öffnet etwas');
  await seiteAuf(katKopf('akq'));
  const kopf = katKopf('akq');
  expect(kopf.querySelector('.renin') === doc.activeElement && seiteOffen() && seiteFeld('name').value === 'Akquise', 'Doppelklick öffnet nicht Namensfeld und Panel');
  expect(kopf.querySelector('.editsym') && !kopf.querySelector('.editdots, .editdel'), 'Es soll am Kopf nur Name und Symbol geben');
  await click(kopf.querySelector('.editsym'));
  const wahl = $$('.symmenu label')[3];
  const symbol = wahl.querySelector('input').value;
  await click(wahl);
  expect(kopf.querySelector('.renin') === doc.activeElement && !$('.symmenu') && !katVon('akq').icon, 'Symbolwahl beendet das Bearbeiten');
  await pressKey(kopf.querySelector('.renin'), 'Enter');
  await sleep(60);
  expect(katVon('akq').icon === symbol && katVon('akq').name === 'Akquise' && !seiteOffen(), 'Enter speichert das Symbol nicht oder lässt das Panel offen');
  await seiteAuf(katKopf('akq'));
  await click('.editsym');
  await click($$('.symmenu label')[5]);
  $('.colhead .renin').value = 'Nein';
  await click('.editsym');
  await pressKey($('.colhead .renin'), 'Escape');
  await sleep(60);
  expect(katVon('akq').icon === symbol && katVon('akq').name === 'Akquise' && !$('.symmenu') && !seiteOffen(), 'Escape verwirft nicht');
  // Zwei verschiedene Köpfe schnell hintereinander sind kein Doppelklick
  await click(katKopf('akq'));
  await plusLinien(katKopf('fin'));
  expect(!$('.colhead .renin') && !seiteOffen(), 'Klick auf zwei Köpfe gilt als Doppelklick');
  // Am Kopf umbenennen, dann ins Panel klicken: bleibt offen und zeigt den neuen Namen
  await seiteAuf(katKopf('akq'));
  $('.colhead .renin').value = 'Kunden';
  seiteFeld('desc').focus();
  await sleep(500);
  expect(seiteOffen() && seiteFeld('name').value === 'Kunden' && katVon('akq').name === 'Kunden' && !$('.colhead .renin'), 'Panel ist zu oder zeigt den alten Namen');
  // Offenes Panel mit Getipptem: erst speichern, dann derselbe Kopf noch einmal
  await seiteStellen('desc', 'Noch schnell');
  await seiteAuf(katKopf('akq'));
  expect($('.colhead .renin')?.value === 'Kunden' && seiteOffen() && katVon('akq').desc === 'Noch schnell', 'Doppelklick bei offenem Panel geht nicht');
  // Ein Klick auf den Kopf schließt und speichert
  await seiteStellen('desc', 'Mit Klick');
  await plusLinien(katKopf('akq'));
  expect(!seiteOffen() && katVon('akq').desc === 'Mit Klick', 'Ein Klick auf den Kopf schließt oder speichert nicht');
 });
});
test('Seitenpanel Kategorie: am Handy kommt kein Panel, dafür ⋯ und Mülleimer am Kopf', async () => {
 await mitSeite('390px', async () => {
  await plusLinien(katKopf('akq'));
  expect(!$('#npanel.on'), 'Ein Tipp öffnet am Handy etwas');
  await dblclick(katKopf('akq'));
  expect($('.colhead .editdots') && $('.colhead .editdel') && !$('#npanel.on'), 'Doppeltipp zeigt nicht ⋯ und Mülleimer');
  await pressKey($('.colhead .renin'), 'Escape');
 });
});
