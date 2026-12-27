// Freischaltdatum (task.sperreBis): eingestellt unter „Freischaltung und Abhängigkeit“. Bis dahin ist das To-Do ausgegraut und
// nicht abhakbar, was danach kommt wartet mit, „Nur Startklares“ zeigt es nicht.
const tagIn = n => win.eval(`addDaysToKey(todayKey(), ${n})`);
const wartet = id => win.eval(`isWaiting(getTask('${id}'))`);
const zeile = id => $(`#acc .titem[data-id="${id}"]:not(.mirror)`);
async function lockStellen(name, value) {
 const field = $(`#modal [name="${name}"]`);
 if (field.type === 'checkbox') field.checked = value; else field.value = value;
 field.dispatchEvent(new win.Event('change', { bubbles: true }));
 await sleep(30);
}
async function lockOeffnen(id) {
 win.eval(`itemOverlay('${id}', 'dep')`);
 await sleep(100);
}
// Zwei To-Dos in einer Kette (s1 → s2) und eins allein (s3)
async function lockDaten() {
 await freshApp();
 await zeige(false);
 win.eval(`(() => {
  const ort = cardOf(allTasks().find(t => !t.done && isIn(t, state.openCat) && cardOf(t) && cardOf(t).area));
  const karte = newCard({ cat: ort.cat, area: ort.area, prio: 900 }), solo = newCard({ cat: ort.cat, area: ort.area, prio: 901 });
  const neu = (id, card, ord, needs) => { state.tasks[id] = { id, t: id, needs, soft: [], done: false, doneAt: null, goal: false, cat: null, prio: 0, created: 1, in: card.id, ord }; };
  neu('s1', karte, 0, []); neu('s2', karte, 1, ['s1']); neu('s3', solo, 0, []);
  save(); render();
 })()`);
}
test('Freischaltdatum: einstellen graut aus, Abhaken geht nicht, die Kette wartet mit', async () => {
 await lockDaten();
 await lockOeffnen('s1');
 expect(!$('#modal .ulockat').offsetHeight, 'Datumsfelder stehen schon ausgeschaltet da');
 const auge = () => $('#modal .uself .eyesw').getAttribute('aria-checked');
 expect(auge() === 'true', 'Das To-Do ist vorher nicht startklar');
 await lockStellen('locked', true);
 await lockStellen('ldate', tagIn(3));
 await lockStellen('ltime', '14:30');
 expect(auge() === 'false' && $('#modal [data-sec=dep] .accv').textContent.includes('14:30'), 'Auge und Text zeigen das Datum nicht gleich');
 expect(!saved().tasks.s1.sperreBis && !wartet('s1'), 'Gilt schon vor „Fertig“');
 await click('#modal [data-v="ok"]');
 await sleep(50);
 expect(saved().tasks.s1.sperreBis === tagIn(3) + 'T14:30', 'Nicht gespeichert: ' + saved().tasks.s1.sperreBis);
 expect(zeile('s1').classList.contains('wait') && zeile('s1').querySelector('.locklbl').textContent.includes('14:30'), 'Nicht ausgegraut oder ohne Datum');
 expect(zeile('s2').classList.contains('wait'), 'Das To-Do danach wartet nicht');
 await click(zeile('s1').querySelector('.check'));
 await sleep(400);
 expect(!saved().tasks.s1.done, 'Ließ sich vor dem Datum abhaken');
 // Abbrechen verwirft, Ausschalten nimmt das Datum weg
 await lockOeffnen('s1');
 await lockStellen('locked', false);
 await click('#modal .ovbtns [data-v=""]');
 expect(wartet('s1'), 'Abbrechen hat das Datum entfernt');
 await lockOeffnen('s1');
 await lockStellen('locked', false);
 await click('#modal [data-v="ok"]');
 expect(!wartet('s1') && !('sperreBis' in saved().tasks.s1), 'Ausschalten entfernt das Datum nicht');
 await freshApp();
});
test('Freischaltdatum: das Auge macht trotzdem startklar, ein neues Datum gilt wieder', async () => {
 await lockDaten();
 await lockOeffnen('s1');
 await lockStellen('locked', true);
 await click('#modal .uself .eyesw');
 expect($('#modal .uself .eyesw').getAttribute('aria-checked') === 'true', 'Auge schaltet nicht um');
 await click('#modal [data-v="ok"]');
 expect(!wartet('s1') && saved().tasks.s1.ready === 'yes' && saved().tasks.s1.sperreBis, 'Von Hand startklar gilt nicht');
 await lockOeffnen('s1');
 await lockStellen('ldate', tagIn(5));
 await click('#modal [data-v="ok"]');
 expect(wartet('s1') && !saved().tasks.s1.ready, 'Neues Datum gilt nicht');
 await freshApp();
});
test('Freischaltdatum: „Nur Startklares“, Tagesplan, erreichter Zeitpunkt und Wiederholung', async () => {
 await lockDaten();
 win.eval(`setLock(getTask('s1'), addDaysToKey(todayKey(), 2)); setLock(getTask('s3'), addDaysToKey(todayKey(), 2)); save(); render()`);
 expect(zeile('s1') && zeile('s3'), 'Unter „Alles“ fehlt ein gesperrtes To-Do');
 await zeige(true);
 expect(!zeile('s1') && !zeile('s2') && !zeile('s3'), '„Nur Startklares“ zeigt Gesperrtes');
 // Neben einem startklaren auf derselben Karte: eingeklappt daran
 win.eval(`getTask('s2').needs = []; save(); render()`);
 expect(zeile('s2') && !zeile('s1') && zeile('s2').querySelector('.fcount'), 'Gesperrtes hängt nicht eingeklappt am Startklaren');
 win.eval(`setToday('s3', true, todayKey()); save(); setView('heute')`);
 await sleep(100);
 expect(zeile('s3').classList.contains('wait') && zeile('s3').querySelector('.locklbl'), 'Im Tagesplan nicht ausgegraut');
 expect(!win.eval(`fokusQueue().some(t => t.id === 's3')`), 'Der Fokus schlägt Gesperrtes vor');
 // Zeitpunkt erreicht: von selbst frei
 win.eval(`getTask('s3').sperreBis = todayKey(); unlockChecked = unlockAt(getTask('s3')) - 1; checkUnlocks()`);
 expect(!zeile('s3').classList.contains('wait') && !zeile('s3').querySelector('.locklbl'), 'Wird nicht von selbst frei');
 // Wiederkehrendes kommt erst ab dem Datum von selbst in den Tagesplan
 win.eval(`getTask('s1').rep = { days: [0,1,2,3,4,5,6], from: todayKey(), end: 'never' }; applyRepeats()`);
 expect(!win.eval(`getTask('s1').today`), 'Wiederkehrendes kommt trotz Sperre in den Tagesplan');
 win.eval(`getTask('s1').sperreBis = todayKey(); applyRepeats()`);
 expect(win.eval(`getTask('s1').today`), 'Wiederkehrendes kommt nach dem Datum nicht in den Tagesplan');
 await freshApp();
});
