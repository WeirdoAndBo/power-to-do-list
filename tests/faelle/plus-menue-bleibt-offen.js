// Das Menü am „+“ einer Eingabe geht nicht von selbst zu: Abgleich und Neuladen warten, solange es offen ist, und
// zeichnet die App im Hintergrund doch neu, bleibt es stehen. Zu geht es am „+“, im Eingabefeld und daneben.
test('Menü am „+“ bleibt offen, bis man aufs „+“, ins Feld oder daneben tippt', async () => {
 const tap = async el => {
  const r = el.getBoundingClientRect();
  pointer(el, 'pointerdown', r.x + 5, r.y + 5, 'touch');
  pointer(el, 'pointerup', r.x + 5, r.y + 5, 'touch');
  el.click();
  await sleep(60);
 };
 const check = async (name, plus, input) => {
  expect(!win.eval('isBusy()'), `${name}: App gilt schon vorher als beschäftigt`);
  await tap(plus());
  expect($('.kindmenu'), `${name}: Menü geht nicht auf`);
  expect(win.eval('isBusy()'), `${name}: Abgleich und Neuladen warten nicht auf das offene Menü`);
  await click('.kindmenu [data-kind="list"]');
  const menu = $('.kindmenu');
  win.eval('renderInBackground()');
  await sleep(60);
  expect($('.kindmenu') === menu, `${name}: Neu zeichnen im Hintergrund schließt das Menü`);
  expect(plus().classList.contains('kchosen'), `${name}: Wahl nach dem Neuzeichnen weg`);
  await tap(plus());
  expect(!$('.kindmenu'), `${name}: Tipp aufs „+“ schließt nicht`);
  await sleep(1100);
  await tap(plus());
  expect($('.kindmenu'), `${name}: Menü geht nicht wieder auf`);
  await tap(input());
  expect(!$('.kindmenu'), `${name}: Tipp ins Feld schließt nicht`);
  doc.activeElement?.blur();
  await sleep(60);
  await tap(plus());
  expect($('.kindmenu'), `${name}: Menü geht nach dem Feld nicht wieder auf`);
  await tap(doc.body);
  expect(!$('.kindmenu'), `${name}: Tipp daneben schließt nicht`);
 };
 try {
  await freshApp();
  const input = () => $('.colnewin[data-area="fin"]');
  await check('Desktop', () => input().parentElement.querySelector('.cnplus'), input);
  frame.style.width = '390px';
  await sleep(200);
  await freshApp();
  await check('Handy', () => $('#qbar .qadd'), () => $('#qin'));
  await freshApp(); // die gemerkte Wahl „Liste“ gilt sonst weiter, der nächste Tipp nähme sie zurück
  await click('.wrap>.switch [data-view="heute"]');
  await sleep(300);
  await check('Handy, Tagesplan', () => $('#qbar .qadd'), () => $('#qin'));
 } finally {
  frame.style.width = '';
  await sleep(200);
  await freshApp();
 }
});
