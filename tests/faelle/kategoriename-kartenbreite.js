// Kategoriekopf: Symbol und Name zusammen laufen höchstens so breit wie eine Karte in der Spalte, lange Namen brechen um.
// mitSeite und plusLinien stehen in anderen Testdateien bzw. in tests/test.html.
test('Kategoriename: mit Symbol höchstens so breit wie eine Karte, lange Namen brechen um', async () => {
 for (const width of ['1400px', '390px']) for (const bib of [false, true]) await mitSeite(width, async () => {
  for (const name of ['Lebensversicherungsgesellschaftsangestelltenunterlagen', 'Kundengewinnung und Akquise für das ganze kommende Jahr']) {
   win.eval(`Object.assign(getBereich('arbeit').subs.find(k => k.id === 'akq'), { name: '${name}', icon: 'people', bibliothek: ${bib} }); save(); render()`);
   await sleep(80);
   const col = $('#acc .cat.open .col[data-area="akq"]');
   const h2 = col.querySelector('.colhead h2');
   const karte = col.querySelector('.card').getBoundingClientRect();
   const range = doc.createRange();
   range.selectNodeContents(h2);
   const inhalt = range.getBoundingClientRect();
   const wo = `${width}, ${bib ? 'Bibliothek' : 'To-Do'}, ${name}`;
   expect(h2.querySelector('.kico') && h2.textContent === name, `Symbol oder Name fehlt (${wo})`);
   expect(inhalt.left >= karte.left - 1 && inhalt.right <= karte.right + 1, `Breiter als die Karte (${wo})`);
   expect(h2.getBoundingClientRect().width >= karte.width - 3, `Nutzt nicht die ganze Kartenbreite (${wo})`);
   expect(inhalt.height > 20, `Bricht nicht um (${wo})`);
  }
 });
});
