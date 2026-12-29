// Wiederholung alle x Tage, Wochen, Monate oder Jahre (rep.interval, rep.step) und Resttage in den Einstellungen
const wdhTag = n => win.eval(`addDaysToKey(todayKey(), ${n})`);
const wdhWahl = async (name, value) => {
 const radio = $(`#modal input[name=${name}][value="${value}"]`);
 radio.checked = true;
 radio.dispatchEvent(new Event('change', { bubbles: true }));
 await sleep(60);
};
const wdhFeld = async (name, value) => {
 const field = $(`#modal [name=${name}]`);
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
 const folge = (unit, step, from, after, count) => win.eval(`(() => { const rep = stepRep('${unit}', ${step}, '${from}'); let day = '${after}'; const out = [];
  for (let i = 0; i < ${count}; i++) { day = nextDueAfter(rep, day); out.push(day); } return out.join(' '); })()`);
 const gleich = (ist, soll) => expect(ist === soll, `${ist} statt ${soll}`);
 gleich(folge('week', 2, '2026-12-29', '2026-12-29', 3), '2027-01-12 2027-01-26 2027-02-09');
 gleich(folge('week', 3, '2026-12-29', '2026-01-01', 3), '2026-12-29 2027-01-19 2027-02-09');
 gleich(folge('month', 1, '2027-01-31', '2027-01-31', 4), '2027-02-28 2027-03-31 2027-04-30 2027-05-31');
 gleich(folge('year', 1, '2024-02-29', '2026-12-01', 3), '2027-02-28 2028-02-29 2029-02-28');
 gleich(folge('day', 5, '2026-12-29', '2026-12-29', 2), '2027-01-03 2027-01-08');
 gleich(folge('month', 3, '2026-11-30', '2026-11-30', 2), '2027-02-28 2027-05-30');
 // isDueOn und nextDueAfter sagen über drei Jahre dasselbe
 const falsch = win.eval(`[['day', 2], ['day', 17], ['week', 1], ['week', 2], ['week', 5], ['month', 1], ['month', 4], ['year', 1], ['year', 2]].filter(([unit, step]) => {
  const rep = stepRep(unit, step, '2026-01-31');
  let day = '2025-12-01', due = nextDueAfter(rep, day);
  for (let i = 0; i < 1100; i++) { day = addDaysToKey(day, 1); if (isDueOn(rep, day) !== (day === due)) return true; if (day === due) due = nextDueAfter(rep, day); }
  return false; }).join()`);
 gleich(falsch, '');
});
test('Größere Wiederholungen: monatlich einstellen, erster Termin, Enddatum', async () => {
 await wdhOeffnen();
 expect($$('#modal input[name=every]').map(i => i.value).join() === 'none,daily,weekly,step', 'Auswahl „Wie oft“ stimmt nicht');
 await wdhWahl('every', 'step');
 expect(/^Alle 2 Wochen /.test(wdhKopf()), 'Vorschlag: ' + wdhKopf());
 await wdhFeld('unit', 'month');
 expect(/^Alle 2 Monate am /.test(wdhKopf()), 'Monate: ' + wdhKopf());
 await wdhFeld('step', '1');
 await wdhFeld('rfrom', wdhTag(5));
 expect(/^Jeden Monat am \d+\.$/.test(wdhKopf()), 'Kopf: ' + wdhKopf());
 expect(/^Nächster Termin: /.test(wdhInfo()), 'Nächster Termin fehlt: ' + wdhInfo());
 await wdhWahl('end', 'date');
 await wdhFeld('until', wdhTag(99));
 expect(/, noch 100 Tage$/.test(wdhKopf()) && /Noch 100 Tage, letzter Tag: /.test(wdhInfo()), 'Resttage: ' + wdhKopf() + ' / ' + wdhInfo());
 await ovOk();
 const { rep, today } = saved().tasks.g8;
 expect(rep.interval === 'month' && rep.step === 1 && rep.from === wdhTag(5) && rep.end === 'date' && rep.until === wdhTag(99), 'Gespeichert: ' + JSON.stringify(rep));
 expect(!today, 'Vor dem ersten Termin steht es schon im Tagesplan');
 // Ältere App-Fassungen lesen nur days: gültige Wochentage, kein „jeden 2. Tag“
 expect(rep.days.length === 1 && rep.days[0] === win.eval(`weekdayOfKey('${rep.from}')`) && !('every' in rep), 'Für ältere Fassungen nicht lesbar: ' + JSON.stringify(rep));
 // Öffnen und „Fertig“ ohne Änderung lässt alles, wie es ist
 await todoActionsOf('g8');
 await ovOk();
 expect(JSON.stringify(saved().tasks.g8.rep) === JSON.stringify(rep), '„Fertig“ ohne Änderung hat etwas verändert');
});
test('Größere Wiederholungen: jeden 2. Sonntag und jeden letzten Freitag im Monat', async () => {
 await freshApp();
 const folge = (from, nth, step = 1) => win.eval(`(() => { const rep = { ...stepRep('month', ${step}, '${from}'), nth: ${nth} }; let day = '${from}'; const out = [isDueOn(rep, day)];
  for (let i = 0; i < 4; i++) { day = nextDueAfter(rep, day); out.push(day, isDueOn(rep, day), !isDueOn(rep, addDaysToKey(day, 7))); } return out.join(' '); })()`);
 const soll = tage => 'true ' + tage.map(t => t + ' true true').join(' ');
 const so = folge('2027-01-10', 2), fr = folge('2027-01-29', -1), mo = folge('2027-02-01', 1, 3);
 expect(so === soll(['2027-02-14', '2027-03-14', '2027-04-11', '2027-05-09']), '2. Sonntag: ' + so);
 expect(fr === soll(['2027-02-26', '2027-03-26', '2027-04-30', '2027-05-28']), 'Letzter Freitag: ' + fr);
 expect(mo === soll(['2027-05-03', '2027-08-02', '2027-11-01', '2028-02-07']), '1. Montag alle 3 Monate: ' + mo);
 // Einstellen
 await wdhOeffnen();
 await wdhWahl('every', 'step');
 expect($('#modal .rmon').hidden, 'Tag im Monat steht auch bei Wochen da');
 await wdhFeld('unit', 'month');
 await wdhFeld('step', '1');
 await wdhFeld('rfrom', '2027-01-10');
 const optionen = () => [...$('#modal [name=mon]').options].map(o => o.textContent).join();
 expect(!$('#modal .rmon').hidden && optionen() === 'am 10.,am 2. Sonntag', 'Auswahl: ' + optionen());
 await wdhFeld('mon', 'nth');
 expect(wdhKopf() === 'Jeden Monat am 2. So', 'Kopf: ' + wdhKopf());
 // Anderer erster Termin: Die Auswahl geht mit, am 5. Sonntag bleibt nur „letzter“
 await wdhFeld('rfrom', '2027-01-31');
 expect(optionen() === 'am 31.,am letzten Sonntag' && wdhKopf() === 'Jeden Monat am letzten So', 'Am 31.: ' + optionen() + ' / ' + wdhKopf());
 await wdhFeld('rfrom', '2027-01-10');
 await ovOk();
 const { rep } = saved().tasks.g8;
 expect(rep.interval === 'month' && rep.nth === 2 && rep.days.join() === '6', 'Gespeichert: ' + JSON.stringify(rep));
 await todoActionsOf('g8');
 expect($('#modal [name=mon]').value === 'nth', 'Beim Öffnen steht nicht der Wochentag da');
 await ovOk();
 expect(JSON.stringify(saved().tasks.g8.rep) === JSON.stringify(rep), '„Fertig“ ohne Änderung hat etwas verändert');
});
test('Größere Wiederholungen: jährlich Erledigtes ist erst am nächsten Termin wieder offen', async () => {
 const lade = async (from, repDone, extra = {}) => {
  await freshApp();
  const d = testData();
  Object.assign(d.tasks.g8, { rep: { days: [win.eval(`weekdayOfKey('${from}')`)], from, end: 'never', interval: 'year', step: 1 }, repDone, done: true, doneAt: Date.now() - 864e5, today: false, todayDay: null, ...extra });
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
 expect(wdhKopf() === 'Jeden 2. Tag' && /^Nächster Termin: [^.]*\d+\.\d+\.\d*\.$/.test(wdhInfo()) && $('#modal [name=step]').value === '2' && $('#modal [name=unit]').value === 'day', 'Dauerhaft zeigt ein Ende: ' + wdhKopf() + ' / ' + wdhInfo());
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
test('Größere Wiederholungen: „Alle x“ mit Anzahl Tage zählt ab dem ersten Termin', async () => {
 await wdhOeffnen(t => { t.rep = { days: alleTage, from: wdhTag(-10), every: 2, end: 'count', n: 30 }; });
 expect(wdhKopf() === 'Jeden 2. Tag, noch 20 Tage', 'Resttage: ' + wdhKopf());
 await wdhFeld('step', '5');
 await wdhFeld('n', '40');
 expect(wdhKopf() === 'Jeden 5. Tag, noch 30 Tage', 'Nach der Änderung: ' + wdhKopf());
 await ovOk();
 const { rep, today } = saved().tasks.g8;
 expect(rep.interval === 'day' && rep.step === 5 && rep.from === wdhTag(-10) && !('every' in rep) && today, 'Gespeichert: ' + JSON.stringify(rep));
});
test('Größere Wiederholungen: im Menü am „+“ wählen', async () => {
 await freshApp();
 await zeige(false);
 await click($('.colnewin[data-area="fin"]').parentElement.querySelector('.cnplus'));
 await click('.kindmenu [data-act="kindrep"]');
 await click('.kindmenu [data-act="kindmode"][data-v="step"]');
 await click('.kindmenu [data-act="kindunit"][data-v="month"]');
 await click('.kindmenu [data-act="kindstep"][data-d="1"]');
 expect($$('.kindmenu [data-act="kindmode"][aria-pressed="true"]').map(b => b.dataset.v).join() === 'step' && $('.kindmenu .kstep b').textContent === 'Alle 3', '„Alle 3“ ist nicht gewählt');
 const field = $('.kindmenu .kdate');
 field.value = wdhTag(3);
 field.dispatchEvent(new Event('change', { bubbles: true }));
 await type('.colnewin[data-area="fin"]', 'Miete prüfen');
 $('.colnewin[data-area="fin"]').dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
 await sleep(200);
 const task = Object.values(saved().tasks).find(t => t.t === 'Miete prüfen');
 expect(task && task.rep.interval === 'month' && task.rep.step === 3 && task.rep.from === wdhTag(3) && !task.today, 'Angelegt: ' + JSON.stringify(task && task.rep));
 await freshApp();
});
