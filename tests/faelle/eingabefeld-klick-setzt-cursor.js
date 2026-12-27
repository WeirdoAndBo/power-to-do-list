// Ein Klick ins Eingabefeld setzt den Cursor, das Artenmenü öffnet nur das „+“. In langen Spalten steht das Feld fest
// unten und klappt schon beim Drücken nach oben auf: Der Klick landet dann auf dem Feld statt auf dem Text darin.
test('Klick ins Eingabefeld setzt den Cursor und öffnet nicht das Artenmenü', async () => {
 const check = async (name, input, plus) => {
  const box = input().parentElement;
  doc.activeElement?.blur();
  await sleep(60);
  await click(box);
  expect(!$('.kindmenu'), `${name}: Klick ins Feld öffnet das Artenmenü`);
  expect(doc.activeElement === input(), `${name}: Klick ins Feld setzt den Cursor nicht`);
  await click(box);
  expect(!$('.kindmenu') && doc.activeElement === input(), `${name}: Zweiter Klick ins offene Feld nimmt den Cursor weg`);
  await click(box.querySelector(plus));
  expect($('.kindmenu'), `${name}: „+“ öffnet das Artenmenü nicht`);
  await click(box.querySelector(plus));
  expect(!$('.kindmenu'), `${name}: „+“ schließt das Artenmenü nicht`);
 };
 const data = { ...testData(), view: 'baum', planDays: '3' };
 for (let i = 0; i < 20; i++) {
  data.tasks['LK' + i] = { ...data.tasks.K8, id: 'LK' + i, area: 'fin', created: Date.now() + i };
  data.tasks['LT' + i] = { ...data.tasks.g8, id: 'LT' + i, t: 'Lang ' + i, in: 'LK' + i };
 }
 localStorage.setItem(KEY, JSON.stringify(data));
 try {
  await loadApp();
  expect($('.colfuss .colnewin[data-area="fin"]'), 'Lange Spalte: Feld steht nicht fest unten');
  await check('Lange Spalte', () => $('.colnewin[data-area="fin"]'), '.cnplus');
  await check('Kurze Spalte', () => $('.colnewin[data-area="orga"]'), '.cnplus');
  await click('.wrap>.switch [data-view="heute"]');
  await sleep(300);
  await check('Tagesplan', () => $('.daynewin'), '.cnplus');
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
