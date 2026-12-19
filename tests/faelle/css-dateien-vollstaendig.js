// Die Gestaltung steht in mehreren Dateien in css/. Jede muss in index.html eingebunden sein, wirklich geladen werden
// und in sw.js in FILES stehen (gleiche Reihenfolge), sonst fehlt sie offline oder die Reihenfolge der Regeln stimmt nicht.
test('CSS-Dateien: alle geladen und in gleicher Reihenfolge offline abgelegt', async () => {
 await freshApp();
 const links = [...frame.contentDocument.querySelectorAll('link[rel="stylesheet"]')];
 const css = links.map(l => l.getAttribute('href'));
 expect(css.length >= 2 && css.every(h => /^css\/[a-z]+\.css$/.test(h)), `Unerwartete Stylesheets in index.html: ${css.join(', ')}`);
 for (const l of links) {
  let rules = 0;
  try { rules = l.sheet?.cssRules.length || 0; } catch (e) { rules = 0; }
  expect(rules > 0, `${l.getAttribute('href')} wurde nicht geladen oder ist leer`);
 }
 const sw = await (await fetch('../sw.js', { cache: 'no-store' })).text();
 const files = (sw.match(/const FILES = \[([\s\S]*?)\];/) || [])[1] || '';
 const inSw = [...files.matchAll(/'\.\/(css\/[^']+)'/g)].map(m => m[1]);
 expect(inSw.join('|') === css.join('|'), `sw.js FILES (${inSw.join(', ')}) passt nicht zu index.html (${css.join(', ')})`);
});
