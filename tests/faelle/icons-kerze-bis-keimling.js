// Die Symbole von Kerze bis Keimling stehen in der Auswahl, ragen nicht aus ihrem Raster und lassen sich speichern.
test('Kategorie-Symbole Kerze bis Keimling: in der Auswahl, vollständig sichtbar, am Spaltenkopf', async () => {
 await freshApp();
 const box = doc.createElement('div');
 box.innerHTML = win.eval('iconPickerHtml()');
 doc.body.append(box);
 try {
  for (const key of ['candle', 'cake', 'givinghand', 'brain', 'raccoon', 'leaftree', 'carrot', 'sprout']) {
   const svg = box.querySelector(`input[value="${key}"] + svg`);
   expect(svg, `Symbol fehlt in der Auswahl: ${key}`);
   const rand = svg.getBoundingClientRect();
   for (const form of svg.querySelectorAll('path,rect')) {
    const r = form.getBoundingClientRect();
    expect(r.width + r.height > 0, `Form ohne Größe: ${key}`);
    expect(r.left >= rand.left - .5 && r.right <= rand.right + .5 && r.top >= rand.top - .5 && r.bottom <= rand.bottom + .5,
     `Symbol ragt aus dem Rand: ${key}`);
   }
  }
 } finally {
  box.remove();
 }
 win.eval(`state.openCat = 'arbeit'; getBereich('arbeit').subs[0].icon = 'raccoon'; save(); render()`);
 expect(saved().cats.find(b => b.id === 'arbeit').subs[0].icon === 'raccoon', 'Symbol nicht gespeichert');
 expect($('.colhead .kico'), 'Symbol fehlt am Spaltenkopf');
});
