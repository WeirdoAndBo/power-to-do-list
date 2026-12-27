// Ziehen auf Themenkarten: zwischen zwei unabhängigen To-Dos = parallel, zwischen zwei Gliedern oder auf ein To-Do (Andocken) = Kette, mit den Linien schon in der Vorschau
const andockKarte = async (todos) => {
 const d = testData();
 d.tasks.AN = { ...d.tasks.K1, id: 'AN', t: 'Umzug', prio: 50 };
 todos.forEach(([id, ...needs], ord) => { d.tasks[id] = { ...d.tasks.g8, id, t: 'To-Do ' + id, in: 'AN', ord, needs }; });
 localStorage.setItem(KEY, JSON.stringify(d));
 await loadApp();
 await zeige(false);
 $('#cols').scrollLeft = 0;   // ein Test davor kann zur letzten Spalte gescrollt haben
 await sleep(60);
};
const andockZeile = id => $(`.tc[data-id="AN"] .titem[data-id="${id}"]`);
const andockBraucht = id => [...saved().tasks[id].needs].sort().join();
const andockOrdnung = () => Object.values(saved().tasks).filter(t => t.in === 'AN').sort((a, b) => a.ord - b.ord).map(t => t.id).join();
// Zieht id auf die Zeile ref, teil = 0 (oberer Rand) bis 1 (unterer Rand), und gibt die Vorschau zurück
const andocken = async (id, ref, teil, art = 'mouse') => {
 const b = andockZeile(ref).getBoundingClientRect();
 const x = andockZeile(id).querySelector('.ttext').getBoundingClientRect().x + 5;
 const y = teil === 0 ? b.top + 2 : teil === 1 ? b.bottom - 2 : b.top + b.height * teil;
 let bild = null;
 await dragPath(andockZeile(id).querySelector('.ttext'), [[x, y]], art, () => {
  const zeile = $('.tlist.dropsim .dropph');
  bild = zeile && { text: zeile.querySelector('.phtag').textContent, oben: zeile.matches('.lku') || !!zeile.querySelector('.rl'), unten: zeile.classList.contains('lkd') };
 });
 return bild;
};
test('Ziehen: auf ein To-Do gezogen (Andocken) = Kette, von oben davor, von unten danach', async () => {
 await andockKarte([['a'], ['b'], ['x']]);
 let bild = await andocken('x', 'a', 0.65);
 expect(bild?.text === 'Kette · danach' && bild.oben, 'Vorschau zeigt die Verbindung nach oben nicht: ' + JSON.stringify(bild));
 expect(andockBraucht('x') === 'a' && !andockBraucht('b') && andockOrdnung() === 'a,x,b', 'x hängt nicht nach a: ' + andockOrdnung());
 await click('#undo');
 bild = await andocken('x', 'a', 0.35, 'touch');
 expect(bild?.text === 'Kette · davor' && bild.unten, 'Vorschau zeigt die Verbindung nach unten nicht: ' + JSON.stringify(bild));
 expect(andockBraucht('a') === 'x' && !andockBraucht('x') && andockOrdnung() === 'x,a,b', 'x steht nicht vor a: ' + andockOrdnung());
});
test('Ziehen: zwischen zwei To-Dos = parallel, zwischen zwei Gliedern = in die Kette, von beiden Seiten der Lücke gleich', async () => {
 for (const [ref, teil] of [['a', 1], ['b', 0]]) {
  await andockKarte([['a'], ['b'], ['x']]);
  const bild = await andocken('x', ref, teil);
  expect(bild?.text === 'parallel' && !bild.oben && !bild.unten, 'Vorschau ist nicht parallel: ' + JSON.stringify(bild));
  expect(['a', 'b', 'x'].every(id => !andockBraucht(id)) && andockOrdnung() === 'a,x,b', 'x steht nicht für sich dazwischen');
  // zwischen zwei Gliedern: genau dort in die Kette
  await andockKarte([['a'], ['b', 'a'], ['x']]);
  await andocken('x', ref, teil);
  expect(andockBraucht('x') === 'a' && andockBraucht('b') === 'x' && andockOrdnung() === 'a,x,b', 'x steht nicht zwischen a und b in der Kette');
  // zwischen zwei Zweigen: ein weiterer Zweig
  await andockKarte([['t'], ['a', 't'], ['b', 't'], ['x']]);
  await andocken('x', ref, teil);
  expect(['a', 'x', 'b'].every(id => andockBraucht(id) === 't') && andockOrdnung() === 't,a,x,b', 'x ist kein weiterer Zweig: ' + andockOrdnung());
 }
});
test('Ziehen: ganz oben und unter dem letzten hängt ein To-Do an nichts', async () => {
 await andockKarte([['a'], ['b', 'a'], ['c', 'b']]);
 await andocken('b', 'c', 1);
 expect(!andockBraucht('b') && andockBraucht('c') === 'a' && andockOrdnung() === 'a,c,b', 'b ist unten nicht unabhängig: ' + andockOrdnung());
 await andocken('b', 'a', 0);
 expect(!andockBraucht('b') && !andockBraucht('a') && andockBraucht('c') === 'a' && andockOrdnung() === 'b,a,c', 'b ist oben nicht unabhängig: ' + andockOrdnung());
 await freshApp();
});
