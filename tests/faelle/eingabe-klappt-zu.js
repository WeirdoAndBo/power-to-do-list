// Tippt man woanders hin, ist die Eingabe wieder einzeilig, auch mit halb getipptem Text. Der Text bleibt stehen, der
// Haken bleibt zum Eintragen. Solange die Maustaste unten ist, verschiebt sich nichts.
test('Eingabe klappt beim Tippen daneben zu, auch mit Text', async () => {
 const check = async (name, input, okSel) => {
  const height = () => input().parentElement.getBoundingClientRect().height;
  const small = height();
  for (const text of ['', 'Halb getippt']) {
   input().focus();
   input().value = text;
   input().dispatchEvent(new win.Event('input', { bubbles: true }));
   await sleep(60);
   expect(height() > small + 25, `${name}: klappt nicht auf`);
   pointer(doc.body, 'pointerdown', 3, 3);
   input().blur();
   await sleep(40);
   expect(height() > small + 25, `${name}: klappt schon vor dem Loslassen zu`);
   pointer(doc.body, 'pointerup', 3, 3);
   input().focus();
   doc.body.click();
   await sleep(60);
   expect(doc.activeElement !== input(), `${name}: Tippen daneben lässt den Cursor im Feld`);
   expect(Math.abs(height() - small) < 2, `${name}, Text „${text}“: bleibt aufgeklappt (${height()} statt ${small})`);
   expect(input().value === text, `${name}: Text ist weg`);
   expect((input().parentElement.querySelector(okSel).offsetParent !== null) === !!text, `${name}, Text „${text}“: Haken stimmt nicht`);
  }
 };
 try {
  await freshApp();
  await check('Spaltenende', () => $('.colnewin[data-area="fin"]'), '.cnok');
  await freshApp();
  await click('.fabbtn');
  doc.activeElement?.blur();
  await sleep(300);
  await check('Runder Knopf', () => $('.fabin'), '.fabok');
  frame.style.width = '390px';
  await sleep(200);
  await freshApp();
  await check('Handy', () => $('#qin'), '.qok');
 } finally {
  frame.style.width = '';
  await sleep(200);
  await freshApp();
 }
});
