// Handy: Die Eingabe unten klappt über die Spalte, dahinter bewegt sich nichts, auch wenn dabei etwas eingetragen wird
// oder der Browser die Seite wegen der Tastatur nach oben schiebt. Scrollen lässt sich die Spalte trotzdem.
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
   // Seite von selbst verschoben: zurück. Mit dem Finger verschoben: bleibt.
   doc.body.style.minHeight = '3000px';
   win.scrollTo(0, 60);
   await sleep(80);
   expect(win.scrollY === 0, `${view}: verschobene Seite kommt nicht zurück (${win.scrollY})`);
   win.dispatchEvent(new win.Event('touchmove'));
   win.scrollTo(0, 60);
   await sleep(80);
   expect(win.scrollY === 60, `${view}: Seite lässt sich beim Tippen nicht mehr selbst scrollen`);
   win.scrollTo(0, 0);
   doc.body.style.minHeight = '';
   doc.activeElement.blur();
   await sleep(60);
   expect(box(column()) === before, `${view}: Zuklappen ändert die Spalte`);
  }
 } finally {
  frame.style.width = '';
  await sleep(200);
  await freshApp();
 }
});
