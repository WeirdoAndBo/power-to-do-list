// Haken einer Eingabe: kurz tippen trägt unten ein, langes Drücken oder Rechtsklick öffnet die Wahl „oben oder unten
// einfügen“ (kein Menü mit den Arten). Die Art kommt weiter aus dem Menü am „+“.
const typeInto = (input, text) => { input.focus(); input.value = text; input.dispatchEvent(new win.Event('input', { bubbles: true })); };
const holdTick = async (tick, pointerType = 'touch') => {
 const r = tick.getBoundingClientRect();
 pointer(tick, 'pointerdown', r.x + 5, r.y + 5, pointerType);
 await sleep(600);
 pointer(tick, 'pointerup', r.x + 5, r.y + 5, pointerType);
 tick.click();
 await sleep(60);
};
const pickPlace = async top => {
 expect($$('.placemenu [data-act="addplace"]').length === 2, 'Langes Drücken auf den Haken zeigt nicht „oben“ und „unten“');
 expect(!$('.ctxmenu [data-kind]'), 'Im Menü am Haken stehen noch die Arten');
 await click(`.placemenu [data-top="${top ? 1 : 0}"]`);
 await sleep(60);
};
test('Haken lange drücken: oben oder unten in der Spalte einfügen', async () => {
 const check = async (name, area, input, plus, tick, pointerType) => {
  const order = () => $$(`.col[data-area="${area}"] > .colkarten > .list.zone > .card`).map(c => c.textContent);
  const count = todoCount();
  typeInto(input(), name + ' oben');
  await holdTick(tick(), pointerType);
  expect(todoCount() === count, `${name}: Loslassen nach langem Drücken trägt schon ein`);
  await pickPlace(true);
  expect(order()[0].includes(name + ' oben'), `${name}: To-Do steht nicht oben`);
  typeInto(input(), name + ' unten');
  tick().dispatchEvent(new win.MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
  await sleep(60);
  await pickPlace(false);
  expect(order().at(-1).includes(name + ' unten'), `${name}: To-Do steht nicht unten`);
  typeInto(input(), name + ' kurz');
  await click(tick());
  expect(order().at(-1).includes(name + ' kurz'), `${name}: Kurz tippen trägt nicht unten ein`);
  typeInto(input(), name + ' Liste');
  await click(plus());
  await click('.kindmenu [data-kind="list"]');
  await click(plus());
  await holdTick(tick(), pointerType);
  await pickPlace(true);
  expect(todos().some(t => t.t === `Liste: ${name} Liste`) && order()[0].includes(name + ' Liste'), `${name}: Wahl am „+“ gilt nicht`);
  typeInto(input(), '');
  await holdTick(tick(), pointerType);
  expect(!$('.ctxmenu'), `${name}: Leeres Feld öffnet ein Menü`);
 };
 try {
  await freshApp();
  await zeige(false);
  const part = sel => () => $('.colnewin[data-area="fin"]').parentElement.querySelector(sel);
  await check('Spaltenende', 'fin', part('.colnewin'), part('.cnplus'), part('.cnok'), 'mouse');
  frame.style.width = '390px';
  await sleep(200);
  await freshApp();
  const area = () => win.eval('currentPlace()').split('|')[1];
  await check('Handy', area(), () => $('#qin'), () => $('.qadd'), () => $('.qok'), 'touch');
 } finally {
  frame.style.width = '';
  await sleep(200);
  await freshApp();
 }
});
test('Tagesplan: Haken lange drücken fügt oben oder unten an dem Tag ein', async () => {
 try {
  localStorage.setItem(KEY, JSON.stringify({ ...testData(), view: 'heute', planDays: '3' }));
  await loadApp();
  const day = $('.daynewin').dataset.day;
  const input = () => $(`.daynewin[data-day="${day}"]`);
  const items = () => $$(`.dcards[data-day="${day}"] > :is(.card, .dhead)`).map(c => c.textContent);
  for (const [text, top] of [['Tag oben', true], ['Tag unten', false], ['---Morgens', true]]) {
   typeInto(input(), text);
   await holdTick(input().parentElement.querySelector('.cnok'));
   await pickPlace(top);
   if (!text.startsWith('---')) await click('.ctxmenu [data-act="qheute"]');
   const at = items().findIndex(t => t.includes(text.replace('---', '')));
   expect(at === (top ? 0 : items().length - 1), `„${text}“ steht an Platz ${at + 1} von ${items().length}`);
  }
 } finally {
  await freshApp();
 }
});
