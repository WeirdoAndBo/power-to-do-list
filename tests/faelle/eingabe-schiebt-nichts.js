// Handy: Die Eingabe unten klappt über die Spalte, dahinter bewegt sich nichts, auch wenn dabei etwas eingetragen wird
// oder die Tastatur aufgeht.
test('Eingabe unten verschiebt die Spalte nicht', async () => {
 const box = el => { const r = el.getBoundingClientRect(); return `${Math.round(r.top)}/${Math.round(r.height)}`; };
 try {
  frame.style.width = '390px';
  await sleep(200);
  for (const [view, sel] of [['baum', '#cols > .col'], ['heute', '#daylist.daycols > .dcol']]) {
   localStorage.setItem(KEY, JSON.stringify({ ...testData(), view, planDays: '3', openCat: 'arbeit' }));
   await loadApp();
   await sleep(60);
   const column = () => $(sel);
   expect(column(), `${view}: keine Spalte da`);
   const before = box(column());
   const page = doc.documentElement.scrollHeight;
   $('#qin').focus();
   await sleep(60);
   expect($('.qfield').classList.contains('fopen'), `${view}: Feld klappt nicht auf`);
   expect(box(column()) === before, `${view}: Aufklappen ändert die Spalte (${box(column())} statt ${before})`);
   expect(doc.documentElement.scrollHeight === page, `${view}: Seite wird beim Aufklappen länger`);
   win.render();
   win.dispatchEvent(new win.Event('resize'));
   expect(box(column()) === before, `${view}: Neu zeichnen beim Tippen ändert die Spalte (${box(column())} statt ${before})`);
   // Tastatur: Sie verkleinert das Fenster. Die Leiste steht direkt darüber, die Spalte bleibt.
   const full = frame.style.height;
   const height = win.innerHeight;
   frame.style.height = height - 300 + 'px';
   await sleep(150);
   const keyboardThere = win.innerHeight < height - 200;
   const gap = win.innerHeight - $('.dock').getBoundingClientRect().bottom;
   const during = box(column());
   win.render();
   const redrawn = box(column());
   const scrolled = win.scrollY;
   $('#qin').blur();
   win.render();
   const closing = box(column());
   frame.style.height = full;
   await sleep(150);
   expect(keyboardThere, `${view}: Fenster wird im Test nicht kleiner`);
   expect(Math.abs(gap) < 1, `${view}: Leiste steht nicht direkt über der Tastatur (Lücke ${gap})`);
   expect(during === before && redrawn === before && !scrolled, `${view}: Tastatur verschiebt die Spalte (${during}, ${redrawn}, ${scrolled} statt ${before})`);
   expect(closing === before, `${view}: Spalte ändert sich, während die Tastatur zugeht (${closing})`);
   doc.activeElement.blur();
   await sleep(60);
   expect(box(column()) === before, `${view}: Zuklappen ändert die Spalte`);
  }
 } finally {
  frame.style.height = '';
  frame.style.width = '';
  await sleep(200);
  await freshApp();
 }
});
