// Die „+“-Linien beim Drüberfahren (zwischen To-Dos, Karten und Spalten) sind am Desktop aus, auch bei Listen von
// früher ohne diese Einstellung. Unter Menü ⋯ → Darstellung lassen sie sich einschalten, das Popup bleibt dabei offen.
test('Desktop: Mouseover-Linien sind aus und unter Darstellung einschaltbar', async () => {
 frame.style.width = '1100px';
 await sleep(200);
 try {
  // undefined fällt beim Speichern weg: Liste ohne die Einstellung
  localStorage.setItem(KEY, JSON.stringify({ ...testData(), hoverLinien: undefined }));
  await loadApp();
  await zeige(false);
  const move = (el, x, y) => el.dispatchEvent(new win.PointerEvent('pointermove', { bubbles: true, clientX: x, clientY: y, pointerType: 'mouse' }));
  const da = sel => $$(sel).some(l => !l.hidden && l.offsetParent !== null);
  // Fährt nacheinander an ein To-Do, zwischen zwei Karten und zwischen zwei Spalten
  const linien = () => {
   const item = $('.col[data-area="akq"] .tc:not(.hc) .titem'), r = item.getBoundingClientRect();
   move(item, item.querySelector('.ttext').getBoundingClientRect().left + 20, r.top + 3);
   const todo = da('.rowins');
   const zone = $('.col[data-area="akq"] .list.zone'), k = zone.querySelector(':scope > .card').getBoundingClientRect();
   move(zone, k.left + 40, k.top - 10);
   const karte = da('.rowins.onbg');
   const a = $('.col[data-area="akq"]').getBoundingClientRect(), b = $('.col[data-area="fin"]').getBoundingClientRect();
   move($('#cols'), (a.right + b.left) / 2, a.top + 80);
   return [todo, karte, da('.colins')].join();
  };
  const menue = () => win.eval('void themeDialog()');
  const zu = async () => { await click('#modal .mclose'); await sleep(300); };
  const schalter = () => $('#modal [name="hoverlinien"]');
  expect(linien() === 'false,false,false', 'Ohne Einstellung erscheinen Linien (To-Do, Karte, Spalte): ' + linien());
  menue();
  expect(schalter()?.checked === false, 'Schalter fehlt im Menü oder ist an');
  await click(schalter());
  expect(schalter()?.checked === true && saved().hoverLinien === true, 'Schalter geht nicht an, oder das Menü ist zu');
  await zu();
  expect(linien() === 'true,true,true', 'Eingeschaltet fehlen Linien (To-Do, Karte, Spalte): ' + linien());
  await loadApp();
  expect(linien() === 'true,true,true', 'Nach dem Neuladen ist die Einstellung weg');
  menue();
  await click(schalter());
  await zu();
  expect(saved().hoverLinien === false && linien() === 'false,false,false', 'Linien lassen sich nicht wieder ausschalten');
  // Schmal wie am Handy gibt es diese Linien nicht, also auch keinen Schalter
  frame.style.width = '390px';
  await sleep(200);
  menue();
  expect($('#modal [name="anim"]') && !schalter(), 'Schalter steht auch am Handy da');
  await zu();
 } finally {
  frame.style.width = '';
  await sleep(200);
  await freshApp();
 }
});
