// Seitenpanel für Bereiche (nur Desktop): Ein Doppelklick auf den Namen zeigt rechts die Einstellungen und bearbeitet am Kopf
// Name und Farbe. mitSeite, seiteAuf, seiteFeld, seiteOffen und seiteStellen stehen in seitenpanel-desktop.js, bereichVon in
// bereichsfarbe-doppeltipp.js.
const berKopf = id => $(`#acc .cat.open[data-cat="${id}"] > .cathead .cname`) || $(`#acc .catbar[data-cat="${id}"] b`);
const berNamen = () => saved().cats.map(b => b.name).join();
test('Seitenpanel Bereich: Doppelklick zeigt rechts alle Einstellungen, offen und zugeklappt', async () => {
 for (const width of ['1400px', '1000px', '640px']) await mitSeite(width, async () => {
  const vorher = win.eval('snapshot()');
  for (const id of ['arbeit', 'hobby']) {
   await seiteAuf(berKopf(id));
   expect(seiteOffen() && !modalOpen(), `Seitenpanel fehlt (${id}, ${width})`);
   expect(seiteFeld('name').value === bereichVon(id).name && seiteFeld('desc') && seiteFeld('color') && $('#npanel [data-ov="pos"]') && $('#npanel [data-ov="dupwith"]') && $('#npanel [data-ov="delall"]'), `Es fehlt etwas (${id}, ${width})`);
   const kopf = berKopf(id);
   expect(kopf.querySelector('.renin') === doc.activeElement && kopf.querySelector('.editsym') && !kopf.querySelector('.editdots, .editdel'), `Am Kopf stehen nicht genau Name und Farbe (${id}, ${width})`);
   expect(kopf.getBoundingClientRect().right <= $('#npanel').getBoundingClientRect().left, `Der Kopf liegt unter dem Panel (${id}, ${width})`);
   if (id === 'arbeit') expect(win.getComputedStyle($('#acc .tc[data-id="K1"]')).opacity === '1', `Karten des Bereichs sind gedämpft (${width})`);
  }
  await click('#npanel .npclose');
  await sleep(80);
  expect(!seiteOffen() && win.eval('snapshot()') === vorher, `Ansehen ändert etwas (${width})`);
 });
});
test('Doppelklick auf einen anderen Kopf, während einer bearbeitet wird: das neue Namensfeld bleibt', async () => {
 await mitSeite('1200px', async () => {
  for (const [von, zu] of [[() => berKopf('arbeit'), () => berKopf('hobby')], [() => katKopf('akq'), () => katKopf('fin')]]) {
   await seiteAuf(von());
   $('#acc .renin').value = 'Geändert';
   await seiteAuf(zu());
   expect($$('#acc .renin').length === 1 && zu().querySelector('.renin') === doc.activeElement && seiteOffen(), 'Das neue Namensfeld fehlt');
   expect(von().textContent.includes('Geändert'), 'Der erste Name ist nicht gespeichert');
   await click('#npanel .npclose');
   await sleep(80);
  }
 });
});
test('Seitenpanel Bereich: Verlassen speichert, „Abbrechen“ und Escape verwerfen', async () => {
 await mitSeite('1200px', async () => {
  const alt = bereichVon('arbeit');
  await seiteAuf(berKopf('arbeit'));
  await seiteStellen('name', 'Beruf');
  await seiteStellen('desc', 'Geld verdienen');
  await click('#npanel [data-ov="col"]');
  const farbe = win.eval('EARTH_COLORS[7]');
  await click(`#npanel .swatches input[value="${farbe}"]`);
  await click('#npanel [data-ov="pos"]');
  await click('#npanel [data-ov="posdown"]');
  await click('#npanel .npclose');
  await sleep(80);
  const neu = bereichVon('arbeit');
  expect(!seiteOffen() && neu.name === 'Beruf' && neu.desc === 'Geld verdienen' && neu.color === farbe && saved().cats[1].id === 'arbeit', '× speichert nicht alles: ' + JSON.stringify([neu.name, neu.desc, neu.color, berNamen()]));
  await undoLast();
  expect(bereichVon('arbeit').name === alt.name && bereichVon('arbeit').color === alt.color && saved().cats[0].id === 'arbeit', 'Rückgängig geht nicht');
  for (const wie of ['Abbrechen', 'Escape']) {
   await seiteAuf(berKopf('arbeit'));
   await seiteStellen('name', 'Weg damit');
   if (wie === 'Escape') await pressKey(seiteFeld('name'), 'Escape');
   else await click('#npanel .mfoot [data-v=""]');
   await sleep(80);
   expect(!seiteOffen() && bereichVon('arbeit').name === alt.name, `${wie} verwirft nicht`);
  }
  // Am Kopf Name und Farbe ändern, dann ins Panel: bleibt offen und zeigt beides
  await seiteAuf(berKopf('arbeit'));
  await click('.cathead .editsym');
  await click($$('.symmenu .earth label')[0]);
  $('.cathead .renin').value = 'Kopf';
  seiteFeld('desc').focus();
  await sleep(500);
  const sand = win.eval('EARTH_COLORS[0]');
  expect(seiteOffen() && seiteFeld('name').value === 'Kopf' && $('#npanel [name=color]:checked').value === sand && bereichVon('arbeit').color === sand && $('#npanel').style.getPropertyValue('--c') === sand, 'Panel zeigt Name oder Farbe vom Kopf nicht');
  await click('#npanel .npclose');
 });
});
test('Seitenpanel Bereich: Duplizieren, Neuer Bereich, Löschen, Wechsel zu einer Kategorie', async () => {
 await mitSeite('1200px', async () => {
  await seiteAuf(berKopf('arbeit'));
  await seiteStellen('desc', 'Merken');
  await seiteAuf($('#acc .cat.open .col[data-area="akq"] > .colhead h2'));
  expect(bereichVon('arbeit').desc === 'Merken' && seiteOffen() && seiteFeld('katart'), 'Wechsel zur Kategorie speichert nicht oder zeigt sie nicht');
  await pressKey($('.colhead .renin'), 'Escape');
  await sleep(100);
  await seiteAuf(berKopf('hobby'));
  $('#npanel .npseite').focus();
  await sleep(400);
  await click('#npanel [data-sec=dup] .acch');
  await click('#npanel [data-ov="dupwith"]');
  await sleep(100);
  expect(!seiteOffen() && /Hobby,Hobby \(Kopie\)$/.test(berNamen()), 'Duplizieren geht nicht: ' + berNamen());
  await seiteAuf(berKopf('hobby'));
  $('#npanel .npseite').focus();
  await sleep(400);
  await click('#npanel [data-ov="new"]');
  await sleep(100);
  expect(modalOpen() && !seiteOffen() && /Neuer Bereich/.test($('#modal').textContent), 'Neuer Bereich öffnet nicht');
  await closeModal();
  await seiteAuf(berKopf('hobby'));
  await click('#npanel .danger .acch');
  await click('#npanel [data-ov="delall"]');
  await sleep(100);
  expect(!bereichVon('hobby') && !seiteOffen(), 'Löschen geht nicht');
  await undoLast();
  expect(bereichVon('hobby'), 'Löschen lässt sich nicht zurücknehmen');
 });
});
