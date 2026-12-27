// Seitenpanel für Kategorien (nur Desktop): Ein Klick auf den Spaltenkopf zeigt rechts die Einstellungen, ein Doppelklick
// bearbeitet nur Name und Symbol. mitSeite, seiteFeld, seiteOffen und seiteStellen stehen in seitenpanel-desktop.js.
const katKopf = id => $(`#acc .cat.open .col[data-area="${id}"] > .colhead h2`);
const katVon = (id, b = 'arbeit') => saved().cats.find(c => c.id === b).subs.find(k => k.id === id);
const katNamen = (b = 'arbeit') => saved().cats.find(c => c.id === b).subs.map(k => k.name).join();
const katMenue = id => katKopf(id).dispatchEvent(new win.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 200, clientY: 300 }));

test('Seitenpanel Kategorie: Klick auf den Kopf zeigt rechts alle Einstellungen, ihre Spalte bleibt kräftig', async () => {
 for (const width of ['1400px', '1000px', '640px']) await mitSeite(width, async () => {
  const vorher = win.eval('snapshot()');
  await plusLinien(katKopf('akq'));
  await sleep(250);
  expect(seiteOffen() && !modalOpen(), `Seitenpanel fehlt (${width})`);
  expect(seiteFeld('name').value === 'Akquise' && seiteFeld('katart') && seiteFeld('ob') && seiteFeld('desc') && $('#npanel .ovsym') && $('#npanel [data-ov="dupwith"]') && $('#npanel [data-ov="delall"]'), `Es fehlt etwas (${width})`);
  const kopf = katKopf('akq').getBoundingClientRect();
  expect(kopf.left >= 0 && kopf.right <= $('#npanel').getBoundingClientRect().left, `Der Kopf liegt unter dem Panel (${width})`);
  const blass = id => win.getComputedStyle($(`#acc .tc[data-id="${id}"]`)).opacity;
  expect(blass('K1') === '1' && blass('K5') === '0.5', `Falsche Spalte gedämpft (${width})`);
  await plusLinien(katKopf('fin'));
  expect(seiteFeld('name').value === 'Finanzen' && $$('.npseite').length === 1, `Wechsel zur anderen Kategorie geht nicht (${width})`);
  await plusLinien(katKopf('fin'));
  expect(!seiteOffen() && !doc.body.classList.contains('npseitig'), `Noch ein Klick schließt nicht (${width})`);
  expect(win.eval('snapshot()') === vorher, `Ansehen ändert etwas (${width})`);
 });
});
test('Seitenpanel Kategorie: Verlassen speichert, „Abbrechen“ und Escape verwerfen', async () => {
 await mitSeite('1200px', async () => {
  await plusLinien(katKopf('akq'));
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
   await plusLinien(katKopf('akq'));
   await seiteStellen('name', 'Weg damit');
   if (wie === 'Escape') await pressKey(seiteFeld('name'), 'Escape');
   else await click('#npanel .mfoot [data-v=""]');
   expect(!seiteOffen() && katVon('akq').name === 'Akquise', `${wie} verwirft nicht`);
  }
  await plusLinien(katKopf('fin'));
  await seiteStellen('ob', 'privat');
  await click('#npanel .mfoot [data-v="ok"]');
  await sleep(100);
  expect(!katVon('fin') && katVon('fin', 'privat') && where('r1').cat === 'privat', 'Anderer Bereich nicht übernommen');
 });
});
test('Seitenpanel Kategorie: Änderungen in der Liste daneben gehen nicht verloren', async () => {
 await mitSeite('1200px', async () => {
  await plusLinien(katKopf('akq'));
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
  await plusLinien(katKopf('orga'));
  await seiteStellen('name', 'Büro');
  await click('#npanel [data-sec=dup] .acch');
  await click('#npanel [data-ov="dupwith"]');
  await sleep(100);
  expect(!seiteOffen() && /Büro,Büro \(Kopie\)$/.test(katNamen()), 'Duplizieren geht nicht: ' + katNamen());
  await plusLinien(katKopf('orga'));
  await click('#npanel [data-ov="new"]');
  await sleep(100);
  expect(modalOpen() && !seiteOffen() && /Neue Kategorie/.test($('#modal').textContent), 'Neue Kategorie öffnet nicht');
  await closeModal();
  await plusLinien(katKopf('orga'));
  await click('#npanel .danger .acch');
  await click('#npanel [data-ov="delkeep"]');
  await sleep(100);
  expect(!katVon('orga') && saved().tasks.g8 && !seiteOffen(), 'Löschen geht nicht');
  await undoLast();
  expect(katVon('orga'), 'Löschen lässt sich nicht zurücknehmen');
  katMenue('akq');
  await sleep(60);
  expect($('.ctxmenu [data-act="kren"]') && $('.ctxmenu [data-act="kdel"]') && !seiteOffen(), 'Rechtsklick öffnet nicht das Menü');
  await click('.ctxmenu [data-act="editsub"]');
  expect(modalOpen(), 'Einstellungen im Menü öffnen nicht das Overlay');
  await ovCancel();
 });
});
test('Seitenpanel Kategorie: Doppelklick bearbeitet nur Name und Symbol', async () => {
 await mitSeite('1200px', async () => {
  await dblclick(katKopf('akq'));
  await sleep(450);
  const kopf = katKopf('akq');
  expect(kopf.querySelector('.renin') && !seiteOffen(), 'Doppelklick bearbeitet nicht oder öffnet das Panel');
  expect(kopf.querySelector('.editsym') && !kopf.querySelector('.editdots, .editdel'), 'Es soll nur Name und Symbol geben');
  await click(kopf.querySelector('.editsym'));
  const wahl = $$('.symmenu label')[3];
  const symbol = wahl.querySelector('input').value;
  await click(wahl);
  expect(kopf.querySelector('.renin') === doc.activeElement && !$('.symmenu') && !katVon('akq').icon, 'Symbolwahl beendet das Bearbeiten');
  await pressKey(kopf.querySelector('.renin'), 'Enter');
  expect(katVon('akq').icon === symbol && katVon('akq').name === 'Akquise', 'Symbol allein wird nicht gespeichert');
  await dblclick(katKopf('akq'));
  await click('.editsym');
  await click($$('.symmenu label')[5]);
  $('.colhead .renin').value = 'Nein';
  await click('.editsym');
  await pressKey($('.colhead .renin'), 'Escape');
  expect(katVon('akq').icon === symbol && katVon('akq').name === 'Akquise' && !$('.symmenu'), 'Escape verwirft nicht');
  // Zwei verschiedene Köpfe schnell hintereinander sind kein Doppelklick
  await click(katKopf('akq'));
  await plusLinien(katKopf('fin'));
  expect(!$('.colhead .renin') && seiteFeld('name').value === 'Finanzen', 'Klick auf zwei Köpfe gilt als Doppelklick');
  // Offenes Panel mit Getipptem: erst speichern, dann bearbeiten
  await seiteStellen('desc', 'Noch schnell');
  await dblclick(katKopf('fin'));
  await sleep(500);
  expect($('.colhead .renin')?.value === 'Finanzen' && !seiteOffen() && katVon('fin').desc === 'Noch schnell', 'Doppelklick bei offenem Panel geht nicht');
 });
});
test('Seitenpanel Kategorie: am Handy bleibt alles wie bisher', async () => {
 await mitSeite('390px', async () => {
  await plusLinien(katKopf('akq'));
  expect(!$('#npanel.on'), 'Ein Tipp öffnet am Handy etwas');
  await dblclick(katKopf('akq'));
  expect($('.colhead .editdots') && $('.colhead .editdel') && !$('.colhead .editsym'), 'Doppeltipp zeigt nicht ⋯ und Mülleimer');
  await pressKey($('.colhead .renin'), 'Escape');
 });
});
