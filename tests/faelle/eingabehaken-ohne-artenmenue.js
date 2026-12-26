// Der Haken einer Eingabe trägt nur ein: Langes Drücken und Rechtsklick öffnen kein Menü mit den Arten mehr.
// Die Art kommt allein aus dem Menü am „+“ und gilt auch, wenn der Haken lange gedrückt wurde.
test('Haken der Eingabe: langes Drücken öffnet kein Menü und trägt normal ein', async () => {
 const hold = async tick => {
  const r = tick.getBoundingClientRect();
  pointer(tick, 'pointerdown', r.x + 5, r.y + 5, 'touch');
  await sleep(600);
  expect(!$('.ctxmenu'), 'Langes Drücken auf den Haken öffnet noch ein Menü');
  pointer(tick, 'pointerup', r.x + 5, r.y + 5, 'touch');
  tick.click();
  await sleep(100);
 };
 const check = async (name, input, plus, tick) => {
  const type = text => { input().focus(); input().value = text; input().dispatchEvent(new win.Event('input', { bubbles: true })); };
  type(name + ' einzeln');
  tick().dispatchEvent(new win.MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
  await sleep(60);
  expect(!$('.ctxmenu'), `${name}: Rechtsklick auf den Haken öffnet noch ein Menü`);
  await hold(tick());
  expect(todos().some(t => t.t === name + ' einzeln'), `${name}: Loslassen trägt das To-Do nicht ein`);
  type(name + ' Liste');
  await click(plus());
  await click('.kindmenu [data-kind="list"]');
  await click(plus());
  await hold(tick());
  expect(todos().some(t => t.t === `Liste: ${name} Liste`), `${name}: Wahl am „+“ gilt nicht`);
 };
 try {
  await freshApp();
  const input = () => $('.colnewin[data-area="fin"]');
  await check('Spaltenende', input, () => input().parentElement.querySelector('.cnplus'), () => input().parentElement.querySelector('.cnok'));
  frame.style.width = '390px';
  await sleep(200);
  await freshApp();
  await check('Handy', () => $('#qin'), () => $('.qadd'), () => $('.qok'));
 } finally {
  frame.style.width = '';
  await sleep(200);
  await freshApp();
 }
});
