// Desktop: Karten stehen links und rechts gleich weit vom Rand ihrer Spalte, auch wenn die Spalte scrollt (Platz für den
// Scrollbalken) oder links einen Buchrücken hat. mitSeite steht in seitenpanel-desktop.js.
test('Kartenabstand am Desktop: links und rechts gleich, in langen, kurzen und Bibliotheksspalten', async () => {
 for (const width of ['1400px', '1000px']) await mitSeite(width, async () => {
  win.eval(`getBereich('arbeit').subs.find(k => k.id === 'fin').bibliothek = true;
   for (let i = 0; i < 40; i++) {
    state.tasks['lk' + i] = { ...getTask('K8'), id: 'lk' + i };
    state.tasks['lt' + i] = { ...getTask('g8'), id: 'lt' + i, t: 'Lang ' + i, in: 'lk' + i, today: true };
   }
   state.planDays = 'tomorrow'; save(); render()`);
  const pruefe = (spalten, kartenbox) => spalten.map(col => {
   const box = col.querySelector(kartenbox);
   const karte = box.querySelector('.card');
   if (!karte) return null;
   const rand = col.getBoundingClientRect(), k = karte.getBoundingClientRect();
   const links = k.left - rand.left - (parseFloat(win.getComputedStyle(col).getPropertyValue('--spine')) || 0);
   const rechts = rand.right - k.right;
   expect(Math.abs(links - rechts) < 1, `Links ${links}px, rechts ${rechts}px (${width}, ${col.dataset.area || col.dataset.day})`);
   return { scrollt: box.scrollHeight > box.clientHeight, links };
  }).filter(Boolean);
  await sleep(80);
  const kategorien = pruefe($$('#acc .cat.open .col:not(.coladd)'), '.colkarten');
  expect(kategorien.some(s => s.scrollt) && kategorien.some(s => !s.scrollt), `Lange oder kurze Spalte fehlt (${width})`);
  expect(kategorien.every(s => Math.abs(s.links - kategorien[0].links) < 1), `Abstand je nach Spalte verschieden (${width})`);
  win.eval(`state.view = 'heute'; render()`);
  await sleep(80);
  expect(pruefe($$('#daylist.daycols > .dcol'), '.dcards').some(s => s.scrollt), `Lange Tagesspalte fehlt (${width})`);
 });
});
