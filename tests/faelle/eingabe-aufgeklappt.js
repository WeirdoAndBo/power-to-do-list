// Beim Tippen ist jede Eingabe zweizeilig: oben der Text, darunter links das „+“ und rechts der Haken. Die Art lässt
// sich so auch mit halb getipptem Text noch ändern, der Cursor bleibt dabei im Feld.
test('Eingabe klappt beim Tippen auf, Art bleibt über das „+“ änderbar', async () => {
 const check = async (name, input, plusSel, okSel) => {
  const part = sel => input().parentElement.querySelector(sel);
  const box = el => el.getBoundingClientRect();
  const before = box(input().parentElement).height;
  input().focus();
  await sleep(60);
  expect(box(input().parentElement).height > before + 25, `${name}: Feld klappt mit Cursor nicht auf`);
  for (const sel of [plusSel, okSel]) expect(part(sel).offsetParent && box(part(sel)).top >= box(input()).bottom - 1, `${name}: ${sel} steht nicht unter dem Text`);
  input().value = 'Einkaufen';
  input().dispatchEvent(new win.Event('input', { bubbles: true }));
  await sleep(30);
  await click(part(plusSel));
  expect($('.kindmenu'), `${name}: Menü geht beim Tippen nicht auf`);
  expect(doc.activeElement === input(), `${name}: Cursor ist nicht mehr im Feld`);
  const menu = box($('.kindmenu')), text = box(input());
  expect(menu.bottom <= text.top || menu.top >= text.bottom, `${name}: Menü verdeckt den Text`);
  await click('.kindmenu [data-kind="list"]');
  expect(input().value === 'Einkaufen', `${name}: Text ist weg`);
  await pressKey(input(), 'Enter');
  await sleep(100);
  const task = todos().find(t => t.t === 'Liste: Einkaufen');
  expect(task && Array.isArray(task.list), `${name}: nicht als Liste eingetragen`);
  doc.activeElement?.blur();
  await sleep(60);
  expect(Math.abs(box(input().parentElement).height - before) < 2, `${name}: leeres Feld klappt nicht wieder zu`);
 };
 try {
  await freshApp();
  await check('Spaltenende', () => $('.colnewin[data-area="fin"]'), '.cnplus', '.cnok');
  await freshApp();
  await click('.fabbtn');
  doc.activeElement?.blur();
  await sleep(300);
  await check('Runder Knopf', () => $('.fabin'), '.fabplus', '.fabok');
  frame.style.width = '390px';
  await sleep(200);
  await freshApp();
  await check('Handy', () => $('#qin'), '.qadd', '.qok');
 } finally {
  frame.style.width = '';
  await sleep(200);
  await freshApp();
 }
});
