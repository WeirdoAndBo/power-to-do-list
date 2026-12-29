// Wiederholung alle 2 oder 3 Wochen, monatlich und jährlich (rep.interval) und Resttage in den Einstellungen
const wdhTag = n => win.eval(`addDaysToKey(todayKey(), ${n})`);
const wdhWahl = async (name, value) => {
 const radio = $(`#modal input[name=${name}][value="${value}"]`);
 radio.checked = true;
 radio.dispatchEvent(new Event('change', { bubbles: true }));
 await sleep(60);
};
const wdhFeld = async (name, value) => {
 const field = $(`#modal input[name=${name}]`);
 field.value = value;
 field.dispatchEvent(new Event('change', { bubbles: true }));
 await sleep(60);
};
const wdhKopf = () => $('#modal [data-sec="rep"] .accv').textContent;
const wdhInfo = () => $('#modal .repinfo').textContent;
async function wdhOeffnen(change) {
 await freshApp();
 if (change) {
  const d = testData();
  change(d.tasks.g8);
  localStorage.setItem(KEY, JSON.stringify(d));
  await loadApp();
 }
 await zeige(false);
 await todoActionsOf('g8');
 await ovSec('rep');
}
const alleTage = [0, 1, 2, 3, 4, 5, 6];
test('Größere Wiederholungen: Termine stimmen, auch am Monatsende und im Schaltjahr', async () => {
 await freshApp();
 const folge = (interval, from, after, count) => win.eval(`(() => { const rep = intervalRep('${interval}', '${from}'); let day = '${after}'; const out = [];
  for (let i = 0; i < ${count}; i++) { day = nextDueAfter(rep, day); out.push(day); } return out.join(' '); })()`);
 const gleich = (ist, soll) => expect(ist === soll, `${ist} statt ${soll}`);
 gleich(folge('2w', '2026-12-29', '2026-12-29', 3), '2027-01-12 2027-01-26 2027-02-09');
 gleich(folge('3w', '2026-12-29', '2026-01-01', 3), '2026-12-29 2027-01-19 2027-02-09');
 gleich(folge('month', '2027-01-31', '2027-01-31', 4), '2027-02-28 2027-03-31 2027-04-30 2027-05-31');
 gleich(folge('year', '2024-02-29', '2026-12-01', 3), '2027-02-28 2028-02-29 2029-02-28');
 // isDueOn und nextDueAfter sagen über drei Jahre dasselbe
 const falsch = win.eval(`['2w', '3w', 'month', 'year'].filter(interval => {
  const rep = intervalRep(interval, '2026-01-31');
  let day = '2025-12-01', due = nextDueAfter(rep, day);
  for (let i = 0; i < 1100; i++) { day = addDaysToKey(day, 1); if (isDueOn(rep, day) !== (day === due)) return true; if (day === due) due = nextDueAfter(rep, day); }
  return false; }).join()`);
 gleich(falsch, '');
});
test('Größere Wiederholungen: monatlich einstellen, erster Termin, Enddatum', async () => {
 await wdhOeffnen();
 for (const v of ['2w', '3w', 'month', 'year']) expect($(`#modal input[name=every][value="${v}"]`), 'Option fehlt: ' + v);
 await wdhWahl('every', 'month');
 await wdhFeld('rfrom', wdhTag(5));
 expect(/^Jeden Monat am \d+\.$/.test(wdhKopf()), 'Kopf: ' + wdhKopf());
 expect(/^Nächster Termin: /.test(wdhInfo()), 'Nächster Termin fehlt: ' + wdhInfo());
 expect($('#modal .rcountrow').hidden, '„Anzahl Tage“ steht bei monatlich noch da');
 await wdhWahl('end', 'date');
 await wdhFeld('until', wdhTag(99));
 expect(/, noch 100 Tage$/.test(wdhKopf()) && /Noch 100 Tage, letzter Tag: /.test(wdhInfo()), 'Resttage: ' + wdhKopf() + ' / ' + wdhInfo());
 await ovOk();
 const { rep, today } = saved().tasks.g8;
 expect(rep.interval === 'month' && rep.from === wdhTag(5) && rep.end === 'date' && rep.until === wdhTag(99), 'Gespeichert: ' + JSON.stringify(rep));
 expect(!today, 'Vor dem ersten Termin steht es schon im Tagesplan');
 // Ältere App-Fassungen lesen nur days: gültige Wochentage, kein „jeden 2. Tag“
 expect(rep.days.length === 1 && rep.days[0] === win.eval(`weekdayOfKey('${rep.from}')`) && !('every' in rep), 'Für ältere Fassungen nicht lesbar: ' + JSON.stringify(rep));
 // Öffnen und „Fertig“ ohne Änderung lässt alles, wie es ist
 await todoActionsOf('g8');
 await ovOk();
 expect(JSON.stringify(saved().tasks.g8.rep) === JSON.stringify(rep), '„Fertig“ ohne Änderung hat etwas verändert');
});
test('Größere Wiederholungen: jährlich Erledigtes ist erst am nächsten Termin wieder offen', async () => {
 const lade = async (from, repDone, extra = {}) => {
  await freshApp();
  const d = testData();
  Object.assign(d.tasks.g8, { rep: { days: [win.eval(`weekdayOfKey('${from}')`)], from, end: 'never', interval: 'year' }, repDone, done: true, doneAt: Date.now() - 864e5, today: false, todayDay: null, ...extra });
  localStorage.setItem(KEY, JSON.stringify(d));
  await loadApp();
  return saved().tasks.g8;
 };
 const vorEinemJahr = n => win.eval(`(() => { const d = dateOfKey(addDaysToKey(todayKey(), ${n})); d.setFullYear(d.getFullYear() - 1); return dayKeyOf(d); })()`);
 const ruht = await lade(vorEinemJahr(20), vorEinemJahr(20));
 expect(ruht.done && !ruht.today, 'Drei Wochen vor dem Termin ist es schon wieder offen');
 const dran = await lade(vorEinemJahr(0), vorEinemJahr(0));
 expect(!dran.done && dran.today, 'Am Termin ist es nicht offen im Tagesplan');
 // Ausgelassener Termin gilt auch nach vielen Wochen noch als ausgelassen
 const aus = await lade(vorEinemJahr(-60), vorEinemJahr(-60), { repSkip: [wdhTag(-60)] });
 expect(aus.done && (aus.repSkip || []).length === 1, 'Ausgelassener Termin gilt nachträglich als fällig');
});
test('Resttage: laufende Wiederholung zeigt sie, nur das Ende ändern hält den Takt', async () => {
 await wdhOeffnen(t => { t.rep = { days: alleTage, from: wdhTag(-9), end: 'count', n: 30 }; });
 expect(wdhKopf() === 'Täglich, noch 21 Tage' && /^Noch 21 Tage, letzter Tag: /.test(wdhInfo()), 'Resttage: ' + wdhKopf() + ' / ' + wdhInfo());
 await ovOk();
 expect(saved().tasks.g8.rep.from === wdhTag(-9), 'Ansehen startet die Dauer neu');
 await wdhOeffnen(t => { t.rep = { days: alleTage, from: wdhTag(-3), every: 2, end: 'never' }; });
 expect(wdhKopf() === 'Jeden 2. Tag' && wdhInfo() === '', 'Dauerhaft zeigt ein Ende: ' + wdhKopf() + ' / ' + wdhInfo());
 await wdhWahl('end', 'date');
 await wdhFeld('until', wdhTag(0));
 expect(wdhKopf() === 'Jeden 2. Tag, nur noch heute', 'Letzter Tag: ' + wdhKopf());
 await wdhFeld('until', wdhTag(10));
 await ovOk();
 const rep = saved().tasks.g8.rep;
 expect(rep.from === wdhTag(-3) && rep.every === 2 && rep.until === wdhTag(10), 'Takt verschoben: ' + JSON.stringify(rep));
});
test('Resttage: beendete Wiederholung bleibt beendet, wenn man nur „Fertig“ tippt', async () => {
 await wdhOeffnen(t => { t.rep = { days: alleTage, from: wdhTag(-30), end: 'date', until: wdhTag(-2) }; });
 expect(wdhKopf() === 'Täglich, beendet' && /^Beendet seit /.test(wdhInfo()), 'Anzeige: ' + wdhKopf() + ' / ' + wdhInfo());
 await ovOk();
 expect(saved().tasks.g8.rep.until === wdhTag(-2), '„Fertig“ hat sie wieder gestartet');
});
test('Größere Wiederholungen: aus „Anzahl Tage“ wird beim Wechsel das gleiche Enddatum', async () => {
 await wdhOeffnen(t => { t.rep = { days: alleTage, from: wdhTag(-9), end: 'count', n: 30 }; });
 await wdhWahl('every', '2w');
 expect($('#modal input[name=end][value=date]').checked && $('#modal input[name=until]').value === wdhTag(20), 'Enddatum: ' + $('#modal input[name=until]').value);
 await ovOk();
 const rep = saved().tasks.g8.rep;
 expect(rep.interval === '2w' && rep.end === 'date' && rep.until === wdhTag(20), 'Gespeichert: ' + JSON.stringify(rep));
});
test('Größere Wiederholungen: im Menü am „+“ wählen', async () => {
 await freshApp();
 await zeige(false);
 await click($('.colnewin[data-area="fin"]').parentElement.querySelector('.cnplus'));
 await click('.kindmenu [data-act="kindrep"]');
 await click('.kindmenu [data-act="kindmode"][data-v="month"]');
 expect($$('.kindmenu [data-act="kindmode"][aria-pressed="true"]').map(b => b.dataset.v).join() === 'month', 'Es ist nicht nur „Monat“ gewählt');
 const field = $('.kindmenu .kdate');
 field.value = wdhTag(3);
 field.dispatchEvent(new Event('change', { bubbles: true }));
 await type('.colnewin[data-area="fin"]', 'Miete prüfen');
 $('.colnewin[data-area="fin"]').dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
 await sleep(200);
 const task = Object.values(saved().tasks).find(t => t.t === 'Miete prüfen');
 expect(task && task.rep.interval === 'month' && task.rep.from === wdhTag(3) && !task.today, 'Angelegt: ' + JSON.stringify(task && task.rep));
 await freshApp();
});
