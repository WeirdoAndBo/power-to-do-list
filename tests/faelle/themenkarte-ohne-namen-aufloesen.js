// Eine Themenkarte ohne Namen gibt es nur noch, wenn sich die ganze Karte wiederholt oder ein Datum hat. Steht nach Löschen
// oder Herunterziehen nur noch ein To-Do darauf, wird sie wieder ein normales To-Do. Mit Namen bleibt sie Themenkarte, und
// Abhaken allein löst sie nicht auf.
const K5_REP = { days: [0, 1, 2, 3, 4, 5, 6], from: '2000-01-01', end: 'never' };
// Karte K5 (Arbeit, Finanzen): r1 → g5
async function k5Laden(change = () => {}) {
 const d = testData();
 d.tasks.K5.rep = K5_REP;
 change(d.tasks);
 localStorage.setItem(KEY, JSON.stringify(d));
 await loadApp();
 await zeige(false);
}
const k5El = () => $('.tc[data-id="K5"]');
const k5Theme = () => !!saved().tasks.K5.theme && k5El().classList.contains('hashead') && !!k5El().querySelector('.chd');
const k5Plain = () => !saved().tasks.K5.theme && !!k5El() && !k5El().classList.contains('hashead') && !k5El().querySelector('.chd');
async function todoLoeschen(id) {
 await dblclick(titleOf(id));
 await click(`.titem[data-id="${id}"] .editdel`);
}
test('Themenkarte ohne Namen: nach dem Löschen bis auf eins wieder ein normales To-Do, Rückgängig holt sie zurück', async () => {
 await k5Laden(tasks => { tasks.x1 = { ...tasks.r1, id: 'x1', t: 'Belege sortieren', ord: 2 }; });
 await todoLoeschen('x1');
 expect(k5Theme(), 'Mit zwei To-Dos ist es keine Themenkarte mehr');
 await todoLoeschen('r1');
 expect(k5Plain(), 'Mit einem To-Do ist es noch eine Themenkarte');
 expect(saved().tasks.g5.in === 'K5', 'Das übrige To-Do liegt nicht mehr an seinem Platz');
 await click('#undo');
 expect(k5Theme() && saved().tasks.r1, 'Rückgängig holt die Themenkarte nicht zurück');
 await freshApp();
});
test('Themenkarte ohne Namen: nach dem Herunterziehen wieder ein normales To-Do', async () => {
 await k5Laden();
 // auf eine andere Karte
 await zeige(false);
 const auf = win.eval("placeTodo('r1', 'K8', 'g8', 'after', false)");
 win.eval('save(); render()');
 expect(auf === true && k5Plain(), 'Auf eine andere Karte gezogen: bleibt Themenkarte');
 expect(!saved().tasks.K8.theme && saved().tasks.r1.in === 'K8', 'Die Zielkarte hat von selbst einen Kopf bekommen');
 // in eine andere Spalte, als eigene Karte (mit der Maus, breites Fenster)
 frame.style.width = '1100px';
 await sleep(200);
 try {
  await k5Laden();
  const last = [...$$('.col[data-area="akq"] .list.zone > .card')].at(-1).getBoundingClientRect();
  await dragTo($('.titem[data-id="r1"] .ttext'), last.x + 120, last.bottom + 4);
  expect(where('r1').area === 'akq', 'Das To-Do wurde nicht heruntergezogen');
  expect(k5Plain(), 'Als eigene Karte heruntergezogen: bleibt Themenkarte');
 } finally {
  frame.style.width = '';
 }
 await freshApp();
});
test('Themenkarte ohne Namen im Fokus: wird sie aufgelöst, zeigt der Fokus das übrige To-Do', async () => {
 await k5Laden();
 win.eval("startFokus('K5')");
 await sleep(60);
 win.eval("deleteWithUndo('r1')");
 await sleep(60);
 expect($('#fokus .fktitel')?.textContent === saved().tasks.g5.t && !$('#fokus .fkart'), 'Der Fokus zeigt nicht das übrige To-Do');
 await click('#fokus [data-fk="close"]');
 await freshApp();
});
test('Themenkarte mit Namen bleibt auch mit einem To-Do eine Themenkarte', async () => {
 await k5Laden(tasks => { tasks.K5.t = 'Buchhaltung'; });
 await todoLoeschen('r1');
 expect(k5Theme() && saved().tasks.K5.t === 'Buchhaltung', 'Die benannte Themenkarte wurde aufgelöst');
 await freshApp();
});
test('Themenkarte ohne Namen: Abhaken löst sie nicht auf, Löschen neben Erledigtem schon', async () => {
 await k5Laden(tasks => { tasks.x1 = { ...tasks.r1, id: 'x1', t: 'Belege sortieren', ord: 2 }; });
 await click('.titem[data-id="r1"] .check');
 await click('.titem[data-id="x1"] .check');
 await sleep(400);
 expect(k5Theme(), 'Abhaken löst die Themenkarte auf');
 await click('.drow [data-act="check"][data-id="x1"]');
 await todoLoeschen('x1');
 expect(k5Plain(), 'Neben einem erledigten To-Do bleibt es eine Themenkarte');
 const s = saved().tasks;
 expect(s.r1 && s.r1.done && s.r1.in !== 'K5', 'Das erledigte To-Do ist weg oder hängt noch an der Karte');
 expect($$('.drow [data-id="r1"][data-act="check"]').length === 1 && $$('.drow').length === 1, 'Das erledigte To-Do steht nicht genau einmal unter „Erledigt“');
 await freshApp();
});
test('Themenkarte ohne Namen: Tagesplan, Wiederholung und Markierung gehen auf das übrige To-Do über', async () => {
 await k5Laden(tasks => { tasks.K5.important = true; });
 expect(saved().tasks.K5.today, 'Die wiederholte Karte steht nicht im Tagesplan');
 await todoLoeschen('r1');
 const s = saved().tasks;
 expect(k5Plain() && !s.K5.rep && !s.K5.today, 'An der Karte hängt noch etwas');
 expect(s.g5.rep && s.g5.important && s.g5.today && !s.g5.todayBy && s.K5.regel, 'Das To-Do hat Wiederholung, Wichtig oder Tagesplan nicht übernommen');
 await freshApp();
});
