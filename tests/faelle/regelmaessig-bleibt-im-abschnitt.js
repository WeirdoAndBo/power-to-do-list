// Ein wiederholtes To-Do bleibt in „Regelmäßig“ an seinem Platz, wenn etwas davor, danach oder parallel dazukommt.
// Das Neue steht mit auf seiner Karte im Abschnitt.
async function regelmaessigMitNachbarn() {
 const d = testData();
 d.view = 'baum';
 // Drei Karten in Finanzen, alles täglich, r1 allein auf K5 in der Mitte
 Object.assign(d.tasks.K8, { area: 'fin', prio: 3 });
 Object.assign(d.tasks.K5, { t: '', prio: 2 });
 Object.assign(d.tasks.K4, { cat: 'arbeit', area: 'fin', prio: 1 });
 d.tasks.g5.in = 'K4';
 d.tasks.g5.ord = 99;
 Object.values(d.tasks).filter(t => ['K8', 'K5', 'K4'].includes(t.in)).forEach(t => {
  t.needs = [];
  t.rep = { days: [0, 1, 2, 3, 4, 5, 6], from: '2000-01-01', end: 'never' };
 });
 localStorage.setItem(KEY, JSON.stringify(d));
 await loadApp();
 win.eval('save(); applyRepeats(); save(); render();');
 await zeige(false);
}
const imAbschnitt = () => $$('.col[data-area="fin"] .regsec .tc').map(el => el.dataset.id).join();
for (const art of ['before', 'after', 'parallel']) {
 test(`Regelmäßiges To-Do bleibt im Abschnitt an seinem Platz, wenn im Tagesplan etwas dazukommt (${art})`, async () => {
  await regelmaessigMitNachbarn();
  const vorher = imAbschnitt();
  expect(vorher === 'K8,K5,K4', 'Ausgangslage stimmt nicht: ' + vorher);
  win.eval("state.view = 'heute'; save(); render();");
  await plusLinien('#daylist .titem[data-id="r1"] .t');
  await click('.eline.e' + art);
  $('.tinsrow .tinput').value = 'Beleg suchen';
  await pressKey($('.tinsrow .tinput'), 'Enter');
  await pressKey($('.tinsrow .tinput'), 'Escape');
  const neu = todos().find(t => t.t === 'Beleg suchen');
  const pruefe = wann => {
   const s = saved().tasks;
   expect(s.r1.in === 'K5' && s.K5.regel && !s.r1.frei && !s.K5.backlog, `${wann}: Das regelmäßige To-Do ist aus dem Abschnitt gerutscht`);
   expect(imAbschnitt() === vorher, `${wann}: Die Reihenfolge im Abschnitt hat sich geändert: ${imAbschnitt()}`);
  };
  await loadApp();
  await zeige(false);
  pruefe('Nach dem Anlegen');
  expect(neu.in === 'K5' && $(`.regsec .tc[data-id="K5"] .titem[data-id="${neu.id}"]`), 'Das neue To-Do steht nicht mit auf der Karte im Abschnitt');
  win.eval(`toggleDone('${neu.id}')`);
  await sleep(500);
  pruefe('Nach dem Abhaken');
  await freshApp();
 });
}
test('Regelmäßige Karte mit normalem To-Do: herausgezogen bleibt sie draußen, zurückgezogen steht sie ganz im Abschnitt', async () => {
 await regelmaessigMitNachbarn();
 win.eval("insertTodo('Beleg suchen', getTask('K5'), 'before', 'r1'); save(); render();");
 win.eval("dropCard('K5', { cat: 'arbeit', area: 'fin', bl: false, sec: '' }, null)");
 await sleep(80);
 expect(!saved().tasks.K5.regel && saved().tasks.r1.in === 'K5', 'Herausgezogen steht die Karte noch in „Regelmäßig“');
 win.eval("dropCard('K5', { cat: 'arbeit', area: 'fin', bl: false, sec: 'regel' }, null)");
 await sleep(80);
 const s = saved().tasks;
 expect(s.K5.regel && s.r1.in === 'K5' && todos().find(t => t.t === 'Beleg suchen').in === 'K5', 'Zurückgezogen steht die Karte nicht als Ganzes in „Regelmäßig“');
 await freshApp();
});
