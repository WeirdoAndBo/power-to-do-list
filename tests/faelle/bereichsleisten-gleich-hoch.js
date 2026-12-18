// Zugeklappte Bereichsleisten sind immer gleich hoch, und zwar so hoch wie der Kopf eines aufgeklappten Bereichs.
// Vorher verteilte das Grid #acc eine per JS gesetzte Mindesthöhe auf alle Leisten: Je weiter unten der zuletzt
// offene Bereich lag, desto dicker wurden die Leisten nach dem Zuklappen (Desktop). Am Handy waren die Leisten
// 6px niedriger als der Bereichskopf.
test('Zugeklappte Bereichsleisten gleich hoch wie der Bereichskopf', async () => {
 try {
  for (const width of ['1100px', '390px']) {
   frame.style.width = width;
   await sleep(200);
   await freshApp();
   win.eval(`['Hobby', 'Haushalt', 'Gesundheit'].forEach(n => state.cats.push({ id: 'x' + n, name: n, color: '#7aa35a', subs: [{ id: 'x' + n + 'k', name: 'Alles' }] })); save(); render();`);
   await sleep(200);
   const ids = win.eval('state.cats.map(b => b.id)');
   for (const id of ids) {
    // aufklappen (falls zu), Kopfhöhe messen, wieder zuklappen
    if (!$(`#acc>.cat.open[data-cat="${id}"]`)) win.eval(`toggleBereich(${JSON.stringify(id)})`);
    await sleep(700);
    const head = Math.round($(`#acc>.cat.open[data-cat="${id}"]>.cathead`).getBoundingClientRect().height);
    win.eval(`toggleBereich(${JSON.stringify(id)})`);
    await sleep(700);
    const bars = $$('#acc>.catbar:not(.new)').map(b => Math.round(b.getBoundingClientRect().height));
    expect(bars.length === ids.length, `${width}: ${bars.length} Leisten statt ${ids.length}`);
    expect(bars.every(h => h === head), `${width}: Nach „${id}“ sind die Leisten ${bars.join('/')}px hoch, der Bereichskopf ${head}px`);
   }
  }
 } finally {
  frame.style.width = '';
  await sleep(200);
  await freshApp();
 }
});
