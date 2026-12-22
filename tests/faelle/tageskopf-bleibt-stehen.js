// Der Kopf mit dem Datum bleibt im Tagesplan beim Scrollen stehen. Bei mehreren Tagen scrollt die Seite selbst gar
// nicht, nur die Karten in den Spalten.
test('Tagesplan: Kopf mit dem Datum bleibt beim Scrollen stehen', async () => {
 try {
  for (const width of ['390px', '1100px']) {
   frame.style.maxWidth = 'none';
   frame.style.width = width;
   await sleep(200);
   for (const planDays of ['1', '3']) {
    const d = { ...testData(), view: 'heute', planDays };
    for (let i = 0; i < 25; i++) {
     d.tasks['kv' + i] = { ...d.tasks.K8, id: 'kv' + i };
     d.tasks['tv' + i] = { ...d.tasks.g8, id: 'tv' + i, t: 'Viel zu tun ' + i, in: 'kv' + i, today: true };
    }
    localStorage.setItem(KEY, JSON.stringify(d));
    await loadApp();
    await sleep(100);
    const where = `${width}, ${planDays} Tag(e)`;
    const top = () => Math.round($('.dayhd').getBoundingClientRect().top);
    const before = top();
    win.scrollTo({ top: 99999, behavior: 'instant' });
    await sleep(100);
    expect(top() === before, `${where}: Kopf scrollt weg (${before} → ${top()})`);
    if (planDays === '1') {
     expect(win.scrollY > 100, `${where}: Liste ist zu kurz zum Prüfen`);
    } else {
     expect(win.scrollY === 0, `${where}: Die Seite lässt sich um ${win.scrollY}px schieben`);
     const cards = $('#daylist .dcol.dnow .dcards');
     cards.scrollTop = 200;
     expect(cards.scrollTop === 200, `${where}: Die Spalte scrollt nicht in sich`);
    }
   }
  }
 } finally {
  frame.style.width = '';
  frame.style.maxWidth = '';
  await sleep(200);
  await freshApp();
 }
});
