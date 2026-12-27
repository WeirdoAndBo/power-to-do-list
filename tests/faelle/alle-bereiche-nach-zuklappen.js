// Desktop: Beim Aufklappen rückt ein Bereich nach oben, die Leisten darüber rutschen aus dem Bild. Nach dem Zuklappen
// müssen sie wieder zu sehen sein. Vorher hielt leerer Platz unter den Leisten die Seite an der alten Stelle fest.
test('Desktop: Nach dem Zuklappen sind wieder alle Bereiche sichtbar', async () => {
 const bars = () => $$('#acc>.catbar:not(.new)').map(b => b.getBoundingClientRect());
 const edge = () => win.eval('overviewTopEdge()');
 const allVisible = () => bars().every(r => r.top >= edge() - 1 && r.bottom <= win.innerHeight + 1);
 const toggle = async id => { win.eval(`toggleBereich(${JSON.stringify(id)})`); await sleep(700); };
 // Startet mit den drei Beispielbereichen und „count“ weiteren; open = offener Bereich oder null
 const setup = async (count, open) => {
  await freshApp();
  win.eval(`for (let i = 0; i < ${count}; i++) state.cats.push({ id: 'x' + i, name: 'Bereich ' + i, color: '#7aa35a', subs: [{ id: 'xk' + i, name: 'Alles' }] });
   state.openCat = ${JSON.stringify(open)}; state.openMore = []; save(); render(); scrollTo(0, 0);`);
  await sleep(200);
 };
 try {
  frame.style.width = '1100px';
  await sleep(200);
  // Kein anderer Bereich offen
  await setup(6, null);
  expect(allVisible(), 'Testaufbau: Die Leisten passen nicht ins Fenster');
  await toggle('x5');
  expect(!allVisible(), 'Testaufbau: Beim Aufklappen rutscht nichts aus dem Bild');
  await toggle('x5');
  expect(allVisible(), 'Alle zu: Leisten fehlen im Bild');
  expect(win.scrollY === 0, 'Alle zu: Seite steht nicht oben, sondern bei ' + win.scrollY);
  // Passen alle Leisten ins Fenster, lässt sich die Seite nicht scrollen, auch wenn es knapp ist
  const scrollable = () => doc.documentElement.scrollHeight - win.innerHeight;
  frame.style.height = Math.ceil($('.catbar.new').getBoundingClientRect().bottom + 20) + 'px';
  await sleep(200);
  await toggle('x5');
  await toggle('x5');
  expect(scrollable() <= 0, `Alle zu und alles passt ins Fenster, trotzdem scrollt die Seite um ${scrollable()}px`);
  await click('[data-view="heute"]');
  await click('.wrap>.switch [data-view="baum"]');
  expect(scrollable() <= 0, 'Nach dem Wechsel aus dem Tagesplan scrollt die Seite wieder');
  frame.style.height = '';
  await sleep(200);
  // Ein anderer Bereich bleibt offen: Die Leisten sind da, der offene bleibt offen
  await setup(3, 'arbeit');
  await toggle('x2');
  await toggle('x2');
  expect($('.cat.open[data-cat="arbeit"]'), 'Der andere offene Bereich ist zugegangen');
  expect(allVisible(), 'Ein anderer offen: Leisten fehlen im Bild');
  // Sehr viele Bereiche: Die eben zugeklappte Leiste bleibt im Bild
  await setup(25, null);
  await toggle('x24');
  await toggle('x24');
  const last = $('.catbar[data-cat="x24"]').getBoundingClientRect();
  expect(last.top >= edge() - 1 && last.bottom <= win.innerHeight, 'Viele Bereiche: Die zugeklappte Leiste ist nicht im Bild');
 } finally {
  frame.style.width = '';
  frame.style.height = '';
  await sleep(200);
  await freshApp();
 }
});
