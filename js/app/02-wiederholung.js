// Meine Power-Liste, Teil 02: Wiederholte To-Dos: wann sie fällig sind und wie sie in den Tagesplan kommen.
// Alle Teile teilen sich einen Namensraum; die Reihenfolge steht in index.html (siehe DEVELOPING.md).
/* ---------- Wiederholte To-Dos ----------
   Optionales Feld task.rep (fehlt = einmaliges To-Do), wird wie alle Felder auf andere Geräte mitgenommen:
     rep = { days: [0 … 6]   Wochentage, an denen es dran ist (0 = Montag … 6 = Sonntag; alle sieben = täglich),
             from: 'JJJJ-MM-TT'  erster Tag (der Tag, an dem die Wiederholung eingestellt wurde),
             every: 2 | 3   optional: nur jeden 2. bzw. 3. Tag, ab from gezählt (dann sind alle sieben Wochentage gesetzt),
             end: 'never' | 'count' | 'date'   dauerhaft / für n Tage (ab from mitgezählt) / bis einschließlich until,
             n: Anzahl Tage (bei 'count'), until: 'JJJJ-MM-TT' (bei 'date') }
   task.repDone = Tag, an dem es zuletzt abgehakt wurde. Am nächsten fälligen Tag danach ist es wieder offen.
   task.repAuto = Tag, an dem es zuletzt von selbst in den Tagesplan kam. Das passiert einmal pro fälligem Tag;
                  wer es an dem Tag wieder herausnimmt, bekommt es erst am nächsten fälligen Tag wieder.
   Beides erledigt applyRepeats() beim Öffnen, beim Zurückkehren zur App und nach dem Einstellen.
   Abhaken (toggleDone) nimmt ein wiederholtes To-Do nicht aus seiner Kette: Am nächsten fälligen Tag wartet, was
   danach kommt, wieder darauf. Nach dem letzten Tag ist es ein ganz normales To-Do (bleibt so, wie es ist). */
const WEEKDAY_NAMES = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const DAY_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
function addDaysToKey(key, days) {
 const date = dateOfKey(key);
 date.setDate(date.getDate() + days);
 return dayKeyOf(date);
}
const weekdayOfKey = key => (dateOfKey(key).getDay() + 6) % 7;  // 0 = Montag … 6 = Sonntag
function validRep(rep) {
 return !!rep && typeof rep === 'object' && Array.isArray(rep.days) && rep.days.length > 0
  && rep.days.every(d => Number.isInteger(d) && d >= 0 && d <= 6) && DAY_KEY_PATTERN.test(rep.from || '');
}
// Letzter Tag der Wiederholung ('JJJJ-MM-TT') oder null = dauerhaft
function repLastDay(rep) {
 if (rep.end === 'count' && Number.isInteger(rep.n) && rep.n > 0) return addDaysToKey(rep.from, rep.n - 1);
 if (rep.end === 'date' && DAY_KEY_PATTERN.test(rep.until || '')) return rep.until;
 return null;
}
// Abstand in Tagen (1 = jeden Tag bzw. jede Woche an den gewählten Tagen, 2 = jeden zweiten Tag, 3 = jeden dritten)
const repEvery = rep => rep.every === 2 || rep.every === 3 ? rep.every : 1;
const daysBetweenKeys = (a, b) => Math.round((dateOfKey(b) - dateOfKey(a)) / 86400000);
function isDueOn(rep, key) {
 const last = repLastDay(rep);
 return key >= rep.from && (!last || key <= last) && rep.days.includes(weekdayOfKey(key))
  && daysBetweenKeys(rep.from, key) % repEvery(rep) === 0;
}
// Der letzte fällige Tag bis einschließlich key (null = keiner)
function lastDueOnOrBefore(rep, key) {
 for (let back = 0; back < 7; back++) {
  const day = addDaysToKey(key, -back);
  if (day < rep.from) return null;
  if (isDueOn(rep, day)) return day;
 }
 return null;
}
// Wiederholt sich das To-Do (noch)? Nach dem letzten Tag nicht mehr.
// Auch Themenkarten können sich wiederholen (card.rep, gleiches Format)
function isRepeating(task) {
 if (!task || !validRep(task.rep)) return false;
 const last = repLastDay(task.rep);
 return !last || todayKey() <= last;
}
const isDaily = rep => rep.days.length === 7 && repEvery(rep) === 1;
// „Täglich“, „Jeden 2. Tag“, „Jede Woche Mo, Do“; mit long zusätzlich das Ende („, bis Fr 18.12.“)
function repText(rep, long = false) {
 const what = repEvery(rep) > 1 ? `Jeden ${repEvery(rep)}. Tag` : isDaily(rep) ? 'Täglich'
  : `Jede Woche ${[...rep.days].sort().map(d => WEEKDAY_NAMES[d]).join(', ')}`;
 if (!long) return what;
 const last = repLastDay(rep);
 if (!last) return `${what}, dauerhaft`;
 const date = dateOfKey(last);
 return `${what}, bis ${WEEKDAY_NAMES[weekdayOfKey(last)]} ${date.getDate()}.${date.getMonth() + 1}.${date.getFullYear() === planDate(0).getFullYear() ? '' : date.getFullYear()}`;
}
// Öffnet wiederholte To-Dos am nächsten fälligen Tag wieder und legt sie an fälligen Tagen in den Tagesplan.
// Gibt true zurück, wenn sich etwas geändert hat (dann speichern und neu zeichnen).
// Wiederholte Themenkarten (card.rep) kommen danach dran: Am fälligen Tag ist die Karte wieder offen und
// steht mit allen ihren offenen To-Dos im Tagesplan (über den Schalter am Kopf, setToday). Die To-Dos darin sind
// normale To-Dos (einmal erledigt = erledigt) oder haben eine eigene Wiederholung (dann zuerst die To-Dos, damit
// die heute fälligen schon wieder offen sind, wenn die Karte sie mitnimmt).
// task.repSkip = Tage ('JJJJ-MM-TT'), an denen es nicht von selbst in den Tagesplan kommt (Schalter in der
// Mehrtagesplanung ausgeschaltet). Vergangene Tage fallen wieder heraus.
function applyRepeats() {
 const today = todayKey();
 let changed = false;
 [...allTasks(), ...allCards()].forEach(task => {
  if (task.rep === undefined) return;
  if (!validRep(task.rep)) { delete task.rep; changed = true; return; }
  const due = lastDueOnOrBefore(task.rep, today);
  if (task.done && due && (task.repDone || '') < due) {
   task.done = false;
   task.doneAt = null;
   changed = true;
  }
  if (Array.isArray(task.repSkip)) {
   const keep = task.repSkip.filter(day => DAY_KEY_PATTERN.test(day) && day >= today);
   if (keep.length !== task.repSkip.length) { changed = true; if (keep.length) task.repSkip = keep; else delete task.repSkip; }
  }
  // Wartet ein wiederholtes To-Do auf der Karte noch auf ein normales To-Do davor, bleibt es dort ausgegraut und
  // kommt nicht in den Tagesplan. Sobald alles davor erledigt ist, kommt es (noch am selben Tag) dazu.
  if (!isCard(task) && repWaitsOnNormal(task)) return;
  if (isDueOn(task.rep, today) && !task.done && task.repAuto !== today) {
   task.repAuto = today;
   if ((task.repSkip || []).includes(today)) { changed = true; return; }
   if (isCard(task)) setToday(task.id, true, today);
   else if (!task.today) setToday(task.id, true, today);
   else task.todayDay = today;
   changed = true;
  }
 });
 return changed;
}
// Letzter Zeitpunkt (bis jetzt), an dem laut Einstellung geleert wird. null = nie.
function lastClearMoment(now = Date.now()) {
 const mode = heuteClear();
 if (mode === 'never') return null;
 if (mode === 'weekly') {
  const wanted = Number.isInteger(state.heuteClearDay) ? state.heuteClearDay : 0;
  for (let back = 0; back <= 7; back++) {
   const date = new Date(now);
   date.setDate(date.getDate() - back);
   date.setHours(23, 59, 0, 0);
   if (date.getDay() === wanted && date.getTime() <= now) return date.getTime();
  }
  return null;
 }
 return midnightOf(now - dayShiftHours() * ONE_HOUR) + dayShiftHours() * ONE_HOUR;
}
// Beim Übertragen wird nur am Ende des Gesamtzeitraums geleert. „Einmal pro Woche“ und „Nie“ gelten wie gewählt.
// Bei täglichem Leeren: „Diese Woche“ endet nach Sonntag (geleert Montag früh), „Arbeitswoche“ nach Freitag
// (Samstag früh). Rollende Zeiträume (Morgen, 3 oder 7 Tage) haben kein Ende, dort wird nicht automatisch geleert.
function carryClearMoment(now = Date.now()) {
 const mode = heuteClear();
 if (mode === 'never' || mode === 'weekly') return lastClearMoment(now);
 const plan = planDaysSetting();
 if (plan !== 'week' && plan !== 'workweek') return null;
 const date = planDate(0, now);
 const weekday = (date.getDay() + 6) % 7;  // 0 = Montag … 6 = Sonntag
 const back = plan === 'week' ? weekday : (weekday + 2) % 7;  // Tage seit dem letzten Montag bzw. Samstag
 date.setDate(date.getDate() - back);
 date.setHours(dayShiftHours(), 0, 0, 0);
 return date.getTime();
}
// Ist seit der letzten Prüfung ein Zeitpunkt zum Leeren vorbeigekommen? Dann kommen alle To-Dos aus „Heute“,
// deren Tag vorbei ist. Gibt true zurück, wenn dabei noch offene To-Dos in „Heute“ lagen.
// Danach kommen wiederholte To-Dos, die heute dran sind, wieder (offen) in den Tagesplan (applyRepeats).
// repeatedOnNewDay = true, wenn sich dabei etwas geändert hat (dann neu zeichnen).
let repeatedOnNewDay = false;
function startNewDayIfNeeded() {
 const hadOpenToday = clearPastDays();
 repeatedOnNewDay = applyRepeats();
 if (repeatedOnNewDay) save();
 return hadOpenToday;
}
function clearPastDays() {
 const now = Date.now();
 if (state.clearCheck === undefined) state.clearCheck = typeof state.day === 'number' ? state.day : now;
 const moment = carryOver() ? carryClearMoment(now) : lastClearMoment(now);
 state.day = dayStart();
 if (!moment || moment <= state.clearCheck) {
  // Übertragen: Seit der letzten Prüfung hat ein neuer Tag begonnen → Offenes vergangener Tage auf heute,
  // Erledigtes vergangener Tage aus dem Tagesplan
  const dayChange = midnightOf(now - dayShiftHours() * ONE_HOUR) + dayShiftHours() * ONE_HOUR;
  if (carryOver() && dayChange > state.clearCheck) {
   const today = todayKey(now);
   Object.values(state.tasks).filter(task => task.today && (task.todayDay || '') < today).forEach(task => {
    if (task.done) { task.today = false; task.todayDay = null; } else task.todayDay = today;
   });
   state.clearCheck = now;
   save();
   return false;
  }
  state.clearCheck = now;
  return false;
 }
 // Stehen bleibt, was ab dem Tag nach dem Leeren geplant ist. Bei „Wochentag 23:59 Uhr“ ist das der Folgetag.
 const next = new Date(moment);
 if (heuteClear() === 'weekly') { next.setHours(12, 0, 0, 0); next.setDate(next.getDate() + 1); }
 const keep = heuteClear() === 'weekly' ? dayKeyOf(next) : todayKey(moment);
 const past = task => task.today && (task.todayDay || '') < keep;
 const hadOpenToday = allTasks().some(task => past(task) && !task.done);
 // auch der Heute-Schalter am Kopf einer Karte
 Object.values(state.tasks).forEach(task => { if (past(task)) { task.today = false; task.todayDay = null; } });
 // Übertragen: Was danach noch von vergangenen Tagen übrig ist (in diesem Zeitraum), wandert auf heute
 if (carryOver()) {
  const today = todayKey(now);
  Object.values(state.tasks).filter(task => task.today && !task.done && (task.todayDay || '') < today).forEach(task => { task.todayDay = today; });
 }
 state.clearCheck = now;
 save();
 return hadOpenToday;
}
