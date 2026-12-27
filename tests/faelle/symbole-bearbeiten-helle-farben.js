// ⋯ und Mülleimer neben dem Bearbeitungsfeld heben sich bei hellen und dunklen Bereichsfarben vom Grund ab.
// Vorher waren sie auf der zugeklappten Leiste grau, auf Karten in der blassen Bereichsfarbe bzw. halb durchsichtig.
test('⋯ und Mülleimer im Bearbeitungsmodus mit genug Kontrast, auch bei hellen Farben', async () => {
 // Farbe mit Durchsichtigkeit auf den Grund gerechnet
 const auf = (color, opacity, grund) => {
  const a = rgbOf(color), b = rgbOf(grund);
  return `rgb(${a.map((v, i) => Math.round(v * opacity + b[i] * (1 - opacity))).join(',')})`;
 };
 const pruefe = (box, grund, wo, knoepfe = [['.editdots', '⋯'], ['.editdel', 'Mülleimer']]) => {
  expect(box, `Bearbeitungsmodus fehlt (${wo})`);
  for (const [cls, name] of knoepfe) {
   const knopf = box.querySelector(cls);
   expect(knopf, `${name} fehlt (${wo})`);
   const farbe = auf(win.getComputedStyle(knopf.querySelector('svg')).color, +win.getComputedStyle(knopf).opacity, grund);
   const k = contrastOf(farbe, grund);
   expect(k >= 4, `${name} hebt sich zu wenig ab (${wo}): ${k.toFixed(1)} : 1`);
  }
 };
 // To-Do und Kartenthema: ⋯ steht im Notizpanel, neben dem Feld nur der Mülleimer
 const nurMuell = [['.editdel', 'Mülleimer']];
 const bg = el => win.getComputedStyle(el).backgroundColor;
 try {
  await freshApp();
  await zeige(false);
  for (const theme of ['light', 'dark']) {
   doc.documentElement.dataset.theme = theme;
   for (const farbe of ['#f1d17f', '#9ccc3c', '#4b70b9']) {
    const wo = `${farbe}, ${theme}`;
    win.eval(`state.cats.forEach(b => { b.color = '${farbe}'; }); state.openCat = 'arbeit'; save(); render()`);
    await sleep(200);
    await dblclick(titleOf('b'));
    const text = $('.titem[data-id="b"] .t.editing');
    pruefe(text, bg(text.closest('.trow')), 'To-Do, ' + wo, nurMuell);
    pruefe($('#npanel'), bg($('#npanel')), 'Notizpanel, ' + wo, [['.npmenu', '⋯'], ['.npclose', '×']]);
    win.eval(`render(); startHeadEdit('K1')`);
    const kopf = $('.tc[data-id="K1"] .chd.editing');
    pruefe(kopf, kopf && bg(kopf), 'Kartenthema, ' + wo, nurMuell);
    win.eval(`render(); startBereichRename('arbeit')`);
    pruefe($('.cathead .renaming'), farbe, 'offener Bereich, ' + wo);
    win.eval(`state.openCat = null; save(); render(); startBereichRename('privat')`);
    pruefe($('.catbar .renaming'), farbe, 'zugeklappter Bereich, ' + wo);
   }
  }
 } finally {
  await freshApp();
 }
});
