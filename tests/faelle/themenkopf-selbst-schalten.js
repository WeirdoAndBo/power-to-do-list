// Kopf einer Karte selbst ein- und ausschalten: Mehrere To-Dos bekommen von selbst keinen, eingeschaltet und benannt wird
// er in den Einstellungen jedes To-Dos der Karte, ausgeschaltet am Kopf. Karte K5 (Arbeit, Finanzen): r1 → g5
const KOPF_REP = { days: [0, 1, 2, 3, 4, 5, 6], from: '2000-01-01', end: 'never' };
async function kopfLaden(change = () => {}) {
 const d = testData();
 change(d.tasks);
 localStorage.setItem(KEY, JSON.stringify(d));
 await loadApp();
 await zeige(false);
}
const kopfVon = id => $(`.tc[data-id="${id}"] > .chd`);
const kopfAus = async id => { await plusLinien(`.tc[data-id="${id}"] .chd .t`); await click('#npanel .npmenu'); await ovCheck('khead', false); await ovOk(); };
test('Bestehender leerer Kopf verschwindet, die Kette bleibt zusammen', async () => {
 await kopfLaden(tasks => { Object.assign(tasks.K5, { note: 'Belege im Ordner', today: true, todayOrder: 1 }); ['r1', 'g5'].forEach(id => Object.assign(tasks[id], { today: true, todayBy: 'K5', todayOrder: 1 })); });
 win.eval('save(); render()');
 const s = saved().tasks;
 expect(!kopfVon('K5') && !s.K5.theme && s.r1.in === 'K5' && s.g5.in === 'K5' && s.g5.needs.join() === 'r1', 'Leerer Kopf noch da oder Kette zerfallen');
 expect(!s.K5.today && s.r1.today && s.g5.today && !s.r1.todayBy, 'Die geplanten To-Dos stehen nicht einzeln im Tagesplan');
 expect(s.K5.kopfAus.note === 'Belege im Ordner', 'Die Notiz am Kopf ist weg');
 await freshApp();
});
test('Kopf in den Einstellungen jedes To-Dos der Karte einschalten und benennen, ohne Namen bleibt er aus', async () => {
 for (const id of ['r1', 'g5']) {
  await kopfLaden();
  await todoActionsOf(id);
  expect($('#modal [name=khead]') && !$('#modal [name=khead]').checked && $('#modal [name=kname]').hidden, 'Schalter fehlt oder ist schon an: ' + id);
  await ovCheck('khead');
  expect(!$('#modal [name=kname]').hidden, 'Das Feld für den Namen geht nicht auf');
  await setField('#modal [name=kname]', 'Buchhaltung');
  await ovOk();
  expect(kopfVon('K5')?.querySelector('.t').textContent === 'Buchhaltung' && saved().tasks.g5.in === 'K5', 'Der Kopf steht nicht auf der Karte: ' + id);
 }
 // An der Karte mit Kopf: dort umbenennen, und ein einzelnes To-Do hat den Schalter nicht
 await todoActionsOf('r1');
 await setField('#modal [name=kname]', 'Steuer');
 await ovOk();
 expect(saved().tasks.K5.t === 'Steuer', 'Umbenennen über das To-Do geht nicht');
 await todoActionsOf('g8');
 expect(!$('#modal [name=khead]'), 'Ein einzelnes To-Do hat den Schalter für den Kopf');
 await ovCancel();
 await kopfLaden();
 await todoActionsOf('r1');
 await ovCheck('khead');
 await ovOk();
 expect(!kopfVon('K5') && !saved().tasks.K5.theme, 'Ohne Namen steht ein leerer Kopf da');
 await freshApp();
});
test('Kopf ausschalten merkt sich Name, Notiz, Wiederholung und Markierung, Einschalten bringt sie zurück', async () => {
 await kopfLaden(tasks => { Object.assign(tasks.K5, { t: 'Buchhaltung', note: 'Notiz', rep: KOPF_REP, important: true }); });
 const vorher = saved().tasks.K5;
 expect(vorher.regel && vorher.today, 'Ausgangslage: Die Karte wiederholt sich nicht');
 await kopfAus('K5');
 let s = saved().tasks;
 expect(!kopfVon('K5') && !s.K5.t && !s.K5.rep && !s.K5.regel && !s.K5.important, 'Der Kopf oder seine Einstellungen gelten noch');
 expect(s.r1.in === 'K5' && s.g5.in === 'K5' && s.g5.needs.join() === 'r1' && s.r1.today, 'Die Kette ist nicht zusammen geblieben');
 await click('#undo');
 expect(saved().tasks.K5.t === 'Buchhaltung', 'Rückgängig holt den Kopf nicht zurück');
 await kopfAus('K5');
 await todoActionsOf('g5');
 await ovCheck('khead');
 expect($('#modal [name=kname]').value === 'Buchhaltung', 'Der alte Name steht nicht im Feld');
 await ovOk();
 s = saved().tasks;
 expect(s.K5.t === 'Buchhaltung' && s.K5.note === 'Notiz' && s.K5.rep && s.K5.regel && s.K5.important && !s.K5.kopfAus, 'Nach dem Einschalten fehlt etwas');
 expect(s.K5.today && s.r1.todayBy === 'K5' && s.g5.todayBy === 'K5', 'Die Karte steht nicht wieder als Ganzes im Tagesplan');
 // Auch über den Schalter in den Einstellungen der Karte und in denen eines To-Dos
 await dblclick('.tc[data-id="K5"] .chd .t');
 await click('#npanel .npmenu');
 await ovCheck('khead', false);
 await ovOk();
 expect(!kopfVon('K5') && saved().tasks.K5.kopfAus.t === 'Buchhaltung', 'Der Schalter in den Einstellungen der Karte wirkt nicht');
 await freshApp();
});
test('Leerer Kopf einer Karte, die sich als Ganzes wiederholt, bleibt stehen', async () => {
 await kopfLaden(tasks => { tasks.K5.rep = KOPF_REP; });
 win.eval('save(); render()');
 expect(kopfVon('K5') && saved().tasks.K5.rep, 'Die Wiederholung hört unbemerkt auf');
 await freshApp();
});
test('Ohne Kopf: wiederkehrende und getimte To-Dos bleiben nach dem Ausschalten in der Kette', async () => {
 await kopfLaden(tasks => { Object.assign(tasks.K5, { t: 'Buchhaltung', rep: KOPF_REP }); tasks.r1.rep = KOPF_REP; tasks.g5.due = '2099-01-01'; });
 await kopfAus('K5');
 const s = saved().tasks;
 expect(s.r1.in === 'K5' && s.g5.in === 'K5' && s.g5.needs.includes('r1'), 'Die Kette ist auseinandergefallen');
 await freshApp();
});
test('Tagesplan: Kette ohne Kopf zeigt klein das unterste To-Do, mit Kopf den Namen', async () => {
 const plan = tasks => { ['r1', 'g5'].forEach(id => Object.assign(tasks[id], { today: true, todayOrder: 1 })); tasks.g8.today = true; tasks.g8.todayOrder = 2; };
 const label = id => $(`#daylist .titem[data-id="${id}"] .hlabel`)?.textContent;
 await kopfLaden(plan);
 await click('[data-view="heute"]');
 expect(label('r1') === 'Rechnungen für November schreiben', 'Unter dem Startklaren steht nicht das unterste To-Do: ' + label('r1'));
 expect(label('g8') === undefined, 'Ein einzelnes To-Do hat einen kleinen Namen');
 await click('#daylist .titem[data-id="r1"] .fcount');
 expect($('#daylist .titem[data-id="g5"]') && label('g5') === undefined, 'Das unterste To-Do zeigt sich selbst noch einmal');
 await kopfLaden(tasks => { plan(tasks); tasks.K5.t = 'Buchhaltung'; });
 await click('[data-view="heute"]');
 expect(label('r1') === 'Buchhaltung', 'Mit Kopf steht nicht der Name der Karte: ' + label('r1'));
 await freshApp();
});
