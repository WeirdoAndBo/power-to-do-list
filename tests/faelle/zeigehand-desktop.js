// Mauszeiger am Desktop: Was auf einen Klick reagiert, zeigt die Zeigehand. mitSeite und katKopf stehen in seitenpanel-*.js.
test('Zeigehand am Desktop: über Kategorien, Bereichskopf, Themenkarten und To-Dos', async () => {
 await mitSeite('1200px', async () => {
  win.eval(`getTask('K5').t = 'Buchhaltung'; save(); render()`);
  const zeiger = el => win.getComputedStyle(el).cursor;
  const bereich = $('#acc .cat.open > .cathead');
  const karte = $('#acc .tc[data-id="K5"] > .chd');
  for (const [was, el] of [
   ['Kategorie', katKopf('akq')], ['Kategorie neben dem Namen', katKopf('akq').parentElement],
   ['Bereich', bereich.querySelector('.cname')], ['Bereich neben dem Namen', bereich],
   ['Themenkarte', karte.querySelector('.t')], ['Themenkarte neben dem Text', karte],
   ['To-Do', titleOf('b')], ['To-Do neben dem Text', titleOf('b').closest('.ttext')],
  ]) expect(zeiger(el) === 'pointer', `${was}: ${zeiger(el)} statt Zeigehand`);
  doc.body.classList.add('coldrag');
  expect(zeiger(katKopf('akq')) === 'grabbing', 'Beim Ziehen fehlt die greifende Hand');
  doc.body.classList.remove('coldrag');
  await dblclick(katKopf('akq'));
  expect(zeiger($('.colhead .renin')) === 'text', 'Im Namensfeld fehlt der Textcursor');
  await pressKey($('.colhead .renin'), 'Escape');
 });
});
