// Handy: Nach dem Eintragen bleibt die Eingabe aufgeklappt und der Cursor im Feld, auch wenn die Eingabetaste die
// Tastatur schließt (nachgestellt durch ein kleineres Fenster). Schließt man die Tastatur später selbst, klappt sie zu.
test('Eingabe bleibt nach dem Eintragen für das nächste To-Do offen', async () => {
 try {
  frame.style.width = '390px';
  await sleep(200);
  await freshApp();
  // Die Tastatur verkleinert das Fenster (interactive-widget=resizes-content)
  const setKeyboard = async height => { frame.style.height = height ? 700 - height + 'px' : ''; await sleep(100); };
  const open = () => doc.activeElement === $('#qin') && $('.qfield').classList.contains('fopen') && !$('.dock').classList.contains('kbhide');
  $('#qin').focus();
  await setKeyboard(300);
  expect($('#qin').getAttribute('enterkeyhint') === 'enter', 'Eingabetaste heißt „Fertig“ und schließt die Tastatur');
  await sleep(1300);
  await setField('#qin', 'Erstes');
  await pressKey($('#qin'), 'Enter');
  await setKeyboard(0);
  expect(open(), 'Nach Enter ist die Eingabe zu');
  await setKeyboard(300);
  await setField('#qin', 'Zweites');
  await click('.qok');
  await sleep(100);
  expect(open(), 'Nach dem Haken ist die Eingabe zu');
  expect(['Erstes', 'Zweites'].every(t => todos().some(x => x.t === t)), 'Nicht beide To-Dos eingetragen');
  await sleep(1300);
  await setKeyboard(0);
  await sleep(60);
  expect(!open(), 'Tastatur schließen lässt die Eingabe offen');
 } finally {
  frame.style.height = '';
  frame.style.width = '';
  await sleep(200);
  await freshApp();
 }
});
test('Nach Liste und Themenkarte springt der Cursor in den ersten Punkt bzw. das erste To-Do', async () => {
 const add = async (kind, text, input, plus) => {
  input().focus();
  await click(input().parentElement.querySelector(plus));
  await click(`.kindmenu [data-kind="${kind}"]`);
  input().value = text;
  await pressKey(input(), 'Enter');
  await sleep(150);
 };
 const check = async (name, input, plus) => {
  await add('list', 'Einkauf', input, plus);
  const list = todos().find(t => t.t === 'Liste: Einkauf');
  expect(list && doc.activeElement.matches(`.linput[data-id="${list.id}"]`), `${name}: Cursor steht nicht im ersten Punkt der Liste`);
  await add('theme', 'Umzug', input, plus);
  const card = Object.values(saved().tasks).find(c => c.kind === 'card' && c.t === 'Umzug');
  expect(card && doc.activeElement.matches('.tinput') && doc.activeElement.closest(`.tc[data-id="${card.id}"]`), `${name}: Cursor steht nicht im ersten To-Do der Themenkarte`);
 };
 try {
  await freshApp();
  await click('.fabbtn');
  await sleep(300);
  win.eval(`state.view = 'baum'; render();`);
  await check('Runder Knopf', () => $(`.fabin[data-cat="${win.eval('state.openCat')}"]`), '.fabplus');
  frame.style.width = '390px';
  await sleep(200);
  await freshApp();
  await check('Handy', () => $('#qin'), '.qadd');
 } finally {
  frame.style.width = '';
  await sleep(200);
  await freshApp();
 }
});
