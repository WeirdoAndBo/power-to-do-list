// Ein To-Do auf einer Themenkarte wird wiederkehrend oder getimt: Die Karte selbst bleibt an ihrer Position in der Spalte.
async function stelleEin(id, name, value) {
 win.eval(`itemOverlay('${id}', '${name === 'every' ? 'rep' : 'due'}')`);
 await sleep(80);
 const field = $(`#modal [name=${name}][value=${value}]`);
 field.checked = true;
 field.dispatchEvent(new win.Event('change', { bubbles: true }));
 await sleep(30);
 await ovOk();
}
test('Alle To-Dos einer Themenkarte wiederkehrend oder getimt gestellt: Karte bleibt an ihrer Position', async () => {
 for (const [name, value] of [['every', 'daily'], ['timed', 'on']]) {
  const d = testData();
  d.view = 'baum';
  // Drei Karten in Finanzen: die Themenkarte K5 in der Mitte
  Object.assign(d.tasks.K5, { t: 'Rechnungen', prio: 2 });
  Object.assign(d.tasks.K8, { area: 'fin', prio: 3 });
  Object.assign(d.tasks.K4, { cat: 'arbeit', area: 'fin', prio: 1 });
  localStorage.setItem(KEY, JSON.stringify(d));
  await loadApp();
  const order = () => $$('.col[data-area="fin"] .list.zone[data-bl="0"]:not([data-sec]) .tc').map(el => el.dataset.id).join();
  const before = order();
  expect(before === 'K8,K5,K4', 'Ausgangslage stimmt nicht: ' + before);
  for (const id of ['r1', 'g5']) {
   await stelleEin(id, name, value);
   const s = saved().tasks;
   expect(s[id].in === 'K5' && !s.K5.regel && !s.K5.zeit && order() === before, `${name}: Karte ist nach ${id} gewandert: ${order()}`);
  }
 }
 await freshApp();
});
test('Themenkarte mit einem einzigen To-Do: wiederkehrend oder getimt gestellt bleibt die Karte in Zeitnah', async () => {
 for (const [name, value] of [['every', 'daily'], ['timed', 'on']]) {
  await freshApp();
  win.eval("getTask('K8').t = 'Orga'; getTask('K8').theme = true; save(); render();");
  await stelleEin('g8', name, value);
  const s = saved().tasks;
  expect(s.g8.in === 'K8' && !s.K8.regel && !s.K8.zeit, `${name}: Karte ist in den Abschnitt gewandert`);
 }
 await freshApp();
});
test('Im Fokus auf einen anderen Tag verschoben: Themenkarte mit nur einem To-Do bleibt in Zeitnah', async () => {
 await freshApp();
 win.eval("getTask('K8').t = 'Orga'; getTask('K8').theme = true; setToday('g8', true); save(); render(); startFokus('g8'); fokusVerschieben(addDaysToKey(todayKey(), 1));");
 await sleep(100);
 const s = saved().tasks;
 expect(s.g8.due && s.g8.in === 'K8' && !s.K8.zeit, 'Karte ist nach „Getimt“ gewandert');
 await freshApp();
});
test('Neues To-Do auf einer Themenkarte in „Regelmäßig“ oder „Getimt“: bleibt darauf, die Karte bleibt im Abschnitt', async () => {
 for (const [sec, set, name, value] of [
  ['regel', "t.rep = { days: [0,1,2,3,4,5,6], from: todayKey(), end: 'never' }", 'every', 'daily'],
  ['zeit', 'setDue(t, addDaysToKey(todayKey(), 3))', 'timed', 'on']]) {
  await freshApp();
  win.eval(`getTask('K5').t = 'Routine'; ['r1', 'g5'].forEach(id => { const t = getTask(id); t.needs = []; ${set}; }); save(); render();`);
  expect(saved().tasks.K5[sec], `${sec}: Karte steht nicht im Abschnitt`);
  win.eval("insertTodo('Neu', getTask('K5'), 'at', 'g5'); save(); render();");
  const id = todos().find(t => t.t === 'Neu').id;
  expect(saved().tasks[id].in === 'K5' && saved().tasks.K5[sec], `${sec}: Neues To-Do ist heruntergerutscht`);
  await stelleEin(id, name, value);
  expect(saved().tasks[id].in === 'K5' && saved().tasks.K5[sec], `${sec}: Nach dem Einstellen ist es heruntergerutscht`);
 }
 await freshApp();
});
