// Desktop: In einer langen Spalte steht das Feld „Neues To-Do“ fest am unteren Rand, in einer kurzen direkt unter den Karten.
test('Eingabefeld am Spaltenende steht in langen Spalten fest unten', async () => {
 const data = { ...testData(), view: 'baum' };
 for (let i = 0; i < 20; i++) {
  data.tasks['LK' + i] = { ...data.tasks.K8, id: 'LK' + i, area: 'fin', created: Date.now() + i };
  data.tasks['LT' + i] = { ...data.tasks.g8, id: 'LT' + i, t: 'Lang ' + i, in: 'LK' + i };
 }
 localStorage.setItem(KEY, JSON.stringify(data));
 await loadApp();
 try {
  const col = area => $(`.col[data-area="${area}"]`);
  const cards = () => col('fin').querySelector('.colkarten');
  const box = el => el.getBoundingClientRect();
  const field = () => col('fin').querySelector('.colnew');
  const atBottom = () => { const gap = box(col('fin')).bottom - box(field()).bottom; return gap >= 0 && gap < 20; };
  expect(col('orga').querySelector('.colkarten > .list + .colnew'), 'Kurze Spalte: Feld steht nicht direkt unter den Karten');
  expect(atBottom(), 'Lange Spalte: Feld steht oben gescrollt nicht am unteren Rand');
  cards().scrollTop = 99999;
  expect(atBottom(), 'Lange Spalte: Feld steht ganz unten nicht am unteren Rand');
  expect(box(col('fin').querySelector('.zdone')).bottom <= box(col('fin').querySelector('.colfuss')).top + 1, 'Feld verdeckt das Ende der Spalte');
  cards().scrollTop = 0;
  const input = field().querySelector('input');
  input.focus();
  input.value = 'Neu am Ende';
  await pressKey(input, 'Enter');
  const last = () => [...col('fin').querySelectorAll('.colkarten > .list > .card')].at(-1);
  expect(last().textContent.includes('Neu am Ende') && box(last()).bottom <= box(field()).top + 1, 'Neues To-Do ist nicht zu sehen');
  expect(atBottom() && doc.activeElement === field().querySelector('input'), 'Feld bleibt nach dem Eintragen nicht offen am unteren Rand');
  doc.activeElement.blur();
  await sleep(60);
  // Kurze Spalte wird durch das Aufklappen lang und wieder kurz
  win.eval(`allCards().filter(c => c.area === 'fin' && c.id !== 'K5').forEach(c => { c.backlog = true; }); save(); render()`);
  await sleep(60);
  expect(!col('fin').querySelector('.colfuss'), 'Spalte mit zugeklapptem Backlog ist kurz, das Feld steht trotzdem fest');
  col('fin').querySelector('details[data-bl="1"]').open = true;
  await sleep(60);
  expect(col('fin').querySelector('.colfuss') && atBottom(), 'Offenes langes Backlog: Feld steht nicht am unteren Rand');
 } finally {
  await freshApp();
 }
});
