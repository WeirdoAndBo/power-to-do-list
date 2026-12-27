// Ziehen auf Themenkarten: nach rechts gerückt wird ein To-Do ein neuer Zweig (Hilfen aus ketten-andocken.js und fokusmodus.js)
const zweigZiehen = async (id, ref, teil, art = 'mouse', zurueck = false) => {
 const b = andockZeile(ref).getBoundingClientRect();
 const text = andockZeile(id).querySelector('.ttext');
 const x = text.getBoundingClientRect().x + 5;
 const y = teil === 0 ? b.top + 2 : teil === 1 ? b.bottom - 2 : b.top + b.height * teil;
 let label = '';
 await dragPath(text, [[x, y], [x + 40, y], ...(zurueck ? [[x, y]] : [])], art, () => { label = $('.tlist.dropsim .phtag')?.textContent; });
 return label;
};
const ZWEIG_FAELLE = [
 // [Karte, auf welche Zeile, Höhe, erwartetes needs je To-Do, Reihenfolge, Hinweis]
 ['zwischen a und b', [['a'], ['b', 'a'], ['x']], 'a', 1, { x: 'a', b: 'a' }, 'a,x,b', 'neuer Zweig'],
 ['von unten in dieselbe Lücke', [['a'], ['b', 'a'], ['x']], 'b', 0, { x: 'a', b: 'a' }, 'a,x,b', 'neuer Zweig'],
 ['auf der unteren Hälfte von a', [['a'], ['b', 'a'], ['x']], 'a', 0.65, { x: 'a', b: 'a' }, 'a,x,b', 'neuer Zweig'],
 ['unter dem letzten der Kette', [['a'], ['b', 'a'], ['x']], 'b', 1, { x: 'a', b: 'a' }, 'a,b,x', 'neuer Zweig'],
 ['danach kommt noch etwas', [['a'], ['b', 'a'], ['c', 'b'], ['x']], 'a', 1, { x: 'a', b: 'a', c: 'b,x' }, 'a,x,b,c', 'neuer Zweig'],
 ['zwischen zwei Zweigen', [['t'], ['a', 't'], ['b', 't'], ['x']], 'a', 1, { x: 't', a: 't', b: 't' }, 't,a,x,b', 'neuer Zweig'],
 ['unter dem letzten Zweig', [['t'], ['a', 't'], ['b', 't'], ['x']], 'b', 1, { x: 't', a: 't', b: 't' }, 't,a,b,x', 'neuer Zweig'],
 ['zwischen Zweigen einer Zusammenführung', [['a'], ['b'], ['c', 'a', 'b'], ['x']], 'a', 1, { x: '', a: '', b: '', c: 'a,b,x' }, 'a,x,b,c', 'neuer Zweig'],
 ['selbst aus der Kette', [['a'], ['b', 'a'], ['x', 'b']], 'a', 1, { x: 'a', b: 'a' }, 'a,x,b', 'neuer Zweig'],
 ['ganz oben', [['a'], ['b', 'a'], ['x']], 'a', 0, { x: '', a: '', b: 'a,x' }, 'x,a,b', 'neuer Zweig'],
 ['neben einem einzelnen: Kette', [['a'], ['x']], 'a', 1, { x: 'a', a: '' }, 'a,x', 'Kette · danach']
];
test('Ziehen: nach rechts gerückt = neuer Zweig', async () => {
 for (const [name, karte, ref, teil, needs, ordnung, hinweis] of ZWEIG_FAELLE) {
  await andockKarte(karte);
  const label = await zweigZiehen('x', ref, teil);
  const ist = Object.keys(needs).map(id => id + ':' + andockBraucht(id)).join(' ');
  expect(ist === Object.keys(needs).map(id => id + ':' + needs[id]).join(' ') && andockOrdnung() === ordnung, `${name}: ${ist}, ${andockOrdnung()}`);
  expect(label === hinweis, `${name}: Hinweis „${label}“`);
 }
});
test('Ziehen: neuer Zweig am Handy, zurück nach links, Rückgängig', async () => {
 await andockKarte([['a'], ['b', 'a'], ['x']]);
 await zweigZiehen('x', 'a', 1, 'touch');
 expect(andockBraucht('x') === 'a' && andockBraucht('b') === 'a', 'Mit dem Finger wird es kein Zweig');
 expect(toastText().includes('neuer Zweig'), 'Meldung falsch: ' + toastText());
 await click('#undo');
 expect(!andockBraucht('x') && andockBraucht('b') === 'a', 'Rückgängig nimmt den Zweig nicht zurück');
 await zweigZiehen('x', 'a', 1, 'mouse', true);
 expect(!andockBraucht('x') && andockBraucht('b') === 'a,x', 'Zurück nach links ist es nicht wieder parallel');
 await freshApp();
});
