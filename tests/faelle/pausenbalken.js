// Pausenbalken im Tagesplan: „Pause: Text“ wird ein farbiger, eckiger Balken mit dem Text in der Mitte (ohne Text
// leer), kein To-Do. Doppeltipp: Text und Farbe; die Farbe gilt für alle Pausenbalken, auch neue. Standard: ruhiges Blau.
test('Tagesplan: Pausenbalken mit „Pause:“', async () => {
 try {
  localStorage.setItem(KEY, JSON.stringify({ ...testData(), view: 'heute' }));
  await loadApp();
  const before = todoCount();
  for (const text of ['Pause: Mittagessen', 'pause:']) {
   await type('#qin', text);
   win.eval('quickAdd()');
   await sleep(80);
  }
  expect(todoCount() === before, 'Aus „Pause:“ wurde ein To-Do');
  const bars = () => $$('#daylist .dhead.dpause');
  expect(bars().length === 2, `Statt 2 Pausenbalken ${bars().length}`);
  expect(bars()[0].textContent.trim() === 'Mittagessen' && bars()[1].textContent.trim() === '', 'Text der Balken: ' + bars().map(b => b.textContent.trim()).join('|'));
  const css = win.getComputedStyle(bars()[0]);
  expect(css.borderTopLeftRadius === '0px', 'Pausenbalken hat runde Ecken');
  expect(sameColor(css.backgroundColor, '#4b70b9'), 'Pausenbalken nicht im ruhigen Blau: ' + css.backgroundColor);
  expect(win.getComputedStyle(bars()[0].querySelector('.dpt')).textAlign === 'center', 'Text steht nicht mittig');
  // So breit wie die Linie eines Abschnitts
  await type('#qin', '---Nachmittag');
  win.eval('quickAdd()');
  await sleep(80);
  const head = $('#daylist .dhead:not(.dpause)');
  expect(Math.abs(head.getBoundingClientRect().width - bars()[0].getBoundingClientRect().width) < 1, 'Pausenbalken ist nicht so breit wie die Abschnittslinie');
  // Doppeltipp: Farbe für alle
  await dblclick(bars()[1].querySelector('.dpt'));
  expect(modalOpen(), 'Doppeltipp öffnet kein Popup');
  const pick = $('#modal input[name="color"][value="#3f7d6a"]');
  pick.checked = true;
  $('#modal input[name="t"]').value = 'Luft holen';
  await click('#modal [data-v="ok"]');
  await sleep(80);
  expect(saved().pauseColor === '#3f7d6a', 'Farbe nicht gespeichert');
  expect(bars().every(b => sameColor(win.getComputedStyle(b).backgroundColor, '#3f7d6a')), 'Nicht alle Pausenbalken haben die neue Farbe');
  expect(bars()[1].textContent.trim() === 'Luft holen', 'Text nicht geändert');
  await type('#qin', 'Pause: Spaziergang');
  win.eval('quickAdd()');
  await sleep(80);
  expect(sameColor(win.getComputedStyle(bars().at(-1)).backgroundColor, '#3f7d6a'), 'Neuer Pausenbalken hat nicht die eingestellte Farbe');
  // Löschen im Popup
  await dblclick(bars()[0].querySelector('.dpt'));
  await click('#modal [data-v="del"]');
  await sleep(80);
  expect(bars().length === 2, 'Löschen im Popup klappt nicht');
  // Als Zeile eines Abschnittssets
  win.eval(`state.headSets = [{ id: 's', name: 'Tag', heads: ['Morgens', 'Pause: Mittag', 'Abend'], on: true }]; applyHeadSets(); save(); render();`);
  await sleep(60);
  expect($$('#daylist .dhead.dpause').some(b => b.textContent.trim() === 'Mittag'), 'Zeile „Pause:“ im Set wird kein Pausenbalken');
 } finally {
  await freshApp();
 }
});
