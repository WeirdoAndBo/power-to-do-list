// Eine Themenkarte, deren To-Dos alle abgehakt unter „Erledigt“ liegen, gilt als leer: unten steht die feste
// „+“-Linie. Kommt ein erledigtes To-Do zurück, ist die Linie wieder weg.
test('„+“-Linie, wenn alle To-Dos einer Themenkarte erledigt sind, weg nach Wieder öffnen', async () => {
 frame.style.width = '1100px';
 await sleep(200);
 try {
  localStorage.setItem(KEY, JSON.stringify(gapData()));
  await loadApp();
  const line = () => $('.tc[data-id="CQ"]>.tadd');
  expect(!line(), 'Karte mit offenen To-Dos hat die feste „+“-Linie');
  await click('.titem[data-id="q1"] .check');
  await sleep(400);
  expect(!line(), 'Mit einem offenen To-Do steht die Linie schon da');
  await click('.titem[data-id="q2"] .check');
  await sleep(400);
  expect(saved().tasks.q1.done && saved().tasks.q2.done, 'q1 und q2 sind nicht abgehakt');
  expect($('.tc[data-id="CQ"]') && !saved().tasks.CQ.done, 'Karte ist selbst abgehakt oder verschwunden');
  expect(line(), 'Karte mit nur erledigten To-Dos zeigt keine „+“-Linie');
  // Über die Linie ein neues To-Do anlegen
  await click(line());
  const input = $('.tc[data-id="CQ"] .tinsrow .tinput');
  expect(input, 'Linie öffnet kein Feld');
  input.value = 'Q neu';
  await pressKey(input, 'Enter');
  await pressKey($('.tc[data-id="CQ"] .tinsrow .tinput'), 'Escape');
  expect(todos().some(t => t.in === 'CQ' && t.t === 'Q neu' && !t.done), 'Neues To-Do fehlt in der Karte');
  expect(!line(), 'Linie steht noch, obwohl wieder ein To-Do offen ist');
  // Neues To-Do löschen, dann ein erledigtes wieder öffnen
  const neu = todos().find(t => t.t === 'Q neu');
  const d = saved(); delete d.tasks[neu.id];
  localStorage.setItem(KEY, JSON.stringify(d));
  await loadApp();
  expect(line(), 'Nach dem Löschen des neuen To-Dos fehlt die Linie');
  const row = $$('.drow').find(r => r.querySelector('[data-act="dmenu"][data-id="q1"]'));
  expect(row, 'Erledigtes q1 steht nicht unter „Erledigt“');
  row.closest('details').open = true;
  await click(row.querySelector('[data-act="dmenu"]'));
  await ovPick('os', 'now');
  await ovOk();
  await sleep(300);
  expect(!saved().tasks.q1.done, 'q1 ist nicht wieder offen');
  expect(!line(), 'Nach dem Wieder öffnen steht die Linie noch');
 } finally {
  frame.style.width = '';
  await sleep(200);
  await freshApp();
 }
});
