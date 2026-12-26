// Wiederkehrend oder getimt gestellt, bleibt ein To-Do auf seiner Themenkarte. Einzelne To-Dos kommen in den Abschnitt.
async function einstellen(id, name, value) {
 win.eval(`itemOverlay('${id}', '${name === 'every' ? 'rep' : 'due'}')`);
 await sleep(80);
 const field = $(`#modal [name=${name}][value=${value}]`);
 field.checked = true;
 field.dispatchEvent(new win.Event('change', { bubbles: true }));
 await sleep(30);
}
const karteVon = id => saved().tasks[saved().tasks[id].in];
test('Neues To-Do auf einer Themenkarte wiederkehrend oder getimt gestellt: bleibt dort, lässt sich herausziehen', async () => {
 for (const [name, value, sec, cls] of [['every', 'daily', 'regel', 'regsec'], ['timed', 'on', 'zeit', 'zeitsec']]) {
  await freshApp();
  await zeige(false);
  win.eval("openTodoInsert('K1', 'at', 'ex')");
  await sleep(60);
  const input = $('.tc[data-id="K1"] .tinsrow .tinput');
  input.value = 'Blumen gießen';
  await pressKey(input, 'Enter');
  await pressKey($('.tc[data-id="K1"] .tinsrow .tinput'), 'Escape');
  const id = todos().find(t => t.t === 'Blumen gießen').id;
  await einstellen(id, name, value);
  await ovOk();
  expect(karteVon(id).id === 'K1' && !karteVon(id)[sec], `${sec}: To-Do ist aus der Karte gerutscht`);
  if (sec === 'regel') expect(saved().tasks[id].today, 'Wiederkehrendes To-Do auf der Karte steht nicht im Tagesplan');
  await loadApp();
  win.eval('save(); render()');
  await zeige(false);
  expect(karteVon(id).id === 'K1', `${sec}: Nach dem Neuladen ist es aus der Karte gerutscht`);
  // Von Hand in den Abschnitt ziehen
  const box = $(`.col[aria-label="Akquise"] details.${cls}`);
  expect(box, `${sec}: Kein Abschnitt zum Hineinziehen`);
  if (!box.open) await click(box.querySelector('summary'));
  const zone = $(`.col[aria-label="Akquise"] details.${cls} .list.zone`);
  zone.scrollIntoView({ block: 'center' });
  await sleep(60);
  const r = zone.getBoundingClientRect();
  await dragTo($(`.tc[data-id="K1"] .titem[data-id="${id}"] .ttext`), r.x + 40, r.y + 6);
  expect(karteVon(id).id !== 'K1' && karteVon(id)[sec], `${sec}: In den Abschnitt gelegt, steht es nicht dort`);
 }
 await freshApp();
});
test('Zwischen wiederkehrend und getimt gewechselt: bleibt auf der Themenkarte', async () => {
 await freshApp();
 await einstellen('ex', 'every', 'daily');
 await ovOk();
 await einstellen('ex', 'timed', 'on');
 await ovOk();
 expect(saved().tasks.ex.due && !saved().tasks.ex.rep && saved().tasks.ex.in === 'K1', 'Getimt gestellt, rutscht es heraus');
 await einstellen('ex', 'every', 'daily');
 await ovOk();
 expect(!saved().tasks.ex.due && saved().tasks.ex.rep && saved().tasks.ex.in === 'K1', 'Wieder wiederkehrend, rutscht es heraus');
 await einstellen('ex', 'every', 'none');
 await ovOk();
 expect(!saved().tasks.ex.frei && saved().tasks.ex.in === 'K1', 'Ohne Wiederholung bleibt ein Rest stehen');
 await freshApp();
});
test('Themenkarte in „Regelmäßig“: ein To-Do darauf getimt gestellt bleibt dort', async () => {
 await freshApp();
 win.eval("['r1', 'g5'].forEach(id => { getTask(id).rep = { days: [0,1,2,3,4,5,6], from: todayKey(), end: 'never' }; getTask(id).needs = []; }); save(); render();");
 expect(karteVon('r1').id === 'K5' && karteVon('r1').regel, 'Karte mit nur Wiederkehrendem steht nicht in „Regelmäßig“');
 await einstellen('r1', 'timed', 'on');
 await ovOk();
 expect(karteVon('r1').id === 'K5' && karteVon('g5').id === 'K5' && karteVon('r1').regel, 'Karte ist zerfallen');
 // Karte innerhalb des Abschnitts verschieben lässt sie ganz
 win.eval("dropCard('K5', { cat: 'arbeit', area: 'fin', bl: false, sec: 'regel' }, ['K5'])");
 await sleep(80);
 expect(karteVon('r1').id === 'K5' && karteVon('g5').id === 'K5', 'Karte zerfällt beim Verschieben im Abschnitt');
 await freshApp();
});
test('Einzelnes To-Do wiederkehrend oder getimt gestellt: kommt wie bisher in seinen Abschnitt', async () => {
 for (const [name, value, sec] of [['every', 'daily', 'regel'], ['timed', 'on', 'zeit']]) {
  await freshApp();
  await einstellen('g8', name, value);
  await ovOk();
  expect(karteVon('g8')[sec], `${sec}: Einzelnes To-Do steht nicht im Abschnitt`);
 }
 await freshApp();
});
