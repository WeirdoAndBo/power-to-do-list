/* ============================================================================
   Meine Power-Liste – die gesamte App-Logik in einer Datei.
   Eine Übersicht für Menschen, die hier etwas ändern wollen, steht in DEVELOPING.md.

   Grundprinzip: Der ganze Zustand liegt im Objekt `state`. Jede Änderung läuft so ab:
     state verändern → save() (speichert im Browser) → render() (baut die Ansicht neu).
   Die Ansichten sind Funktionen, die HTML als Text zurückgeben. Sie enden auf „Html“,
   z. B. todoCardHtml(). Texte von Nutzer*innen immer mit esc(...) einsetzen,
   sonst kann fremdes HTML eingeschleust werden.

   Wörter: Im Code heißen Dinge so wie in der App (Bereich, Kategorie, Ziel, Vorher-To-Do).
   Nur die Felder im GESPEICHERTEN Datenformat haben noch ihre alten, kurzen Namen.
   Die bleiben so, damit gespeicherte Listen und Sicherungsdateien weiter laden:
     state.cats           = die Bereiche (z. B. Arbeit, Privat)
     bereich.subs         = die Kategorien eines Bereichs (z. B. Akquise, Finanzen)
     task.t               = Titel eines To-Dos
     task.cat / task.area = eigener Bereich / eigene Kategorie eines To-Dos (IDs)
     task.needs           = Vorher-To-Dos „geht sonst nicht“ (sperren)
     task.soft            = Vorher-To-Dos „würde nur helfen“ (sperren nicht)
     state.view           = 'baum' (Übersicht, Filter „Alles“), 'jetzt' (Übersicht, Filter „Nur Startklares“), 'heute' (Heute)
     state.machbar        = 1.1.8: merkt sich den Filter der Übersicht (true = Nur Startklares), auch während „Heute“
     state.planen         = Schalter „Planen“ an/aus: nur wenn an, stehen hinter To-Dos und Kartenköpfen die Heute-Schalter
     state.openCat        = ID des aufgeklappten Bereichs

   Aufbau der Datei (Abschnitte mit „----------“ markiert):
     Einstellungen → Hilfen → Laden/Speichern → Datenlogik → Ort (Bereich/Kategorie)
     → Ansichten → Seite aufbauen → Popup & Hinweis → Vorher-Liste im Popup
     → Ziehen mit Maus/Finger → Abläufe (Dialoge) → Datensicherung → Ereignisse → Start
   ============================================================================ */
// Die geschweifte Klammer hält alle Namen dieser Datei privat (nichts landet in „window“).
{
/* ---------- Einstellungen ---------- */
// Wo und wie die Liste gespeichert wird, steht nur in js/store.js (PowerStore), der Abgleich zwischen Geräten in js/sync.js.
// APP_VERSION = Stand der App (immer gleich wie VERSION in sw.js).
// FORMAT = Version des gespeicherten Datenformats. Nur erhöhen, wenn sich die Datenstruktur
// ändert, und dann in migrate() nachziehen.
const APP_VERSION = '1.15.8-d';
const FORMAT = 2;
// Kennung in Sicherungsdateien
const BACKUP_APP_NAME = 'power-liste';
// Farben, die beim Anlegen eines Bereichs zur Auswahl stehen.
// 1.1.11: Bereichsfarben dunkler und ruhiger: als große Fläche blenden sie nicht, weiße Schrift hat mindestens 4,8 : 1.
const COLORS = ['#4b70b9', '#8f6c35', '#7b67a5', '#3f7d6a', '#a45f57', '#367b8a', '#966184', '#69727e',
 // 1.15.0 (Bo): ein paar mehr in derselben Reihe, dazu Grau als unbunte Farbe
 '#5a7f3a', '#b07a2e', '#5b5fae', '#ad5a7a', '#7a7a7a'];
// 1.15.0 (Bo): Blasse Reihe für weniger Farbe und Reiz: dieselben Farben, halb durchsichtig (Hex mit Alpha), damit
// sie im hellen und im dunklen Modus passen (der Hintergrund scheint durch)
const PALE_COLORS = COLORS.map(c => c + '80');
// Die hellen Farben bis 1.1.10 werden beim Laden auf die neuen umgestellt (migrate).
const OLD_COLORS = { '#5b8def': '#4b70b9', '#e0a03a': '#8f6c35', '#9b7fd1': '#7b67a5', '#4fae8c': '#3f7d6a', '#e07a6a': '#a45f57', '#3fa3b5': '#367b8a', '#d27fb0': '#966184', '#8a96a3': '#69727e' };
// Grau für alles ohne Bereich
const GRAY = '#69727e';
// Ein „Tag“ beginnt morgens um 4 Uhr, damit späte Abende noch zum Vortag zählen.
const DAY_STARTS_AT_HOUR = 4;
const ONE_HOUR = 60 * 60 * 1000; // in Millisekunden

// Kleine SVG-Symbole
const ICON_TICK = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 8.5l3 3 6-7"/></svg>';
const ICON_TRASH = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>';
const ICON_DOTS = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>';
const ICON_EYE = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const ICON_EYE_OFF = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a9.6 9.6 0 0 0 4.4-1.1M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
const ICON_GRIP = '<svg width="12" height="20" viewBox="0 0 12 20" fill="currentColor"><circle cx="3" cy="4" r="1.5"/><circle cx="9" cy="4" r="1.5"/><circle cx="3" cy="10" r="1.5"/><circle cx="9" cy="10" r="1.5"/><circle cx="3" cy="16" r="1.5"/><circle cx="9" cy="16" r="1.5"/></svg>';
const ICON_GRIP_WIDE = '<svg width="14" height="20" viewBox="0 0 14 20" fill="currentColor"><circle cx="4" cy="4" r="1.6"/><circle cx="10" cy="4" r="1.6"/><circle cx="4" cy="10" r="1.6"/><circle cx="10" cy="10" r="1.6"/><circle cx="4" cy="16" r="1.6"/><circle cx="10" cy="16" r="1.6"/></svg>';
const ICON_CHEVRON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg>';
const ICON_CARD_SMALL = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="4.5" width="17" height="15" rx="3"/><path d="M3.5 9.5h17M7.5 13.5h6M7.5 16.5h4"/></svg>';
const ICON_CLOSE = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';

/* ---------- Hilfen ---------- */
// $ = ein Element per CSS-Selektor finden
const $ = selector => document.querySelector(selector);
// esc = Text sicher in HTML einsetzen (macht aus < ein &lt; usw.)
const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = text => String(text ?? '').replace(/[&<>"']/g, ch => HTML_ESCAPES[ch]);
// uid = neue zufällige ID, z. B. „k3j9x0a“
const uid = () => Math.random().toString(36).slice(2, 9);
// pluralS(3) = 's', pluralS(1) = '' – für „1 Vorher-To-Do“ / „3 Vorher-To-Dos“
const pluralS = count => count > 1 ? 's' : '';

/* ---------- Zustand ---------- */
// Wird gespeichert:
let state;                      // die ganze Liste (siehe seed() und DEVELOPING.md)
// Gilt nur für diese Sitzung (wird NICHT gespeichert):
let undoSnapshot = null;        // Kopie von state als Text, für „Rückgängig“
let toastTimer;                 // Timer des Hinweises unten
let currentColumn = 0;          // Nummer der sichtbaren Kategorie-Spalte
let deskTarget = null;          // 1.2.0, Desktop: zuletzt angeklickte Spalte in einem anderen offenen Bereich { cat, area }
let columnJumpUntil = 0;        // bis wann gerade per Kategorie-Navigation gescrollt wird
let lastRenderedBereich;        // welcher Bereich beim letzten render() offen war
let ignoreClicksUntil = 0;      // Zeitpunkt, bis zu dem Klicks ignoriert werden (direkt nach dem Ziehen)
const openBacklogs = new Set(); // aufgeklappte Backlog-Abschnitte (Version C: sonst zu)
const openChains = new Set();   // aufgeklappte Ziel-Ketten auf Karten

/* ---------- Tag ---------- */
// Mitternacht des Tages, in dem der Zeitpunkt liegt
function midnightOf(timestamp) {
 const date = new Date(timestamp);
 date.setHours(0, 0, 0, 0);
 return date.getTime();
}
// Beginn des aktuellen Tages (heute 4 Uhr, oder gestern 4 Uhr, wenn es noch vor 4 Uhr ist)
function dayStart() {
 const shift = DAY_STARTS_AT_HOUR * ONE_HOUR;
 return midnightOf(Date.now() - shift) + shift;
}
/* 1.5.0: Einstellungen für „Heute“ (⋯ im Kopf von „Heute“ → heuteSettingsDialog)
   state.heuteClear  = wann „Heute“ geleert wird: 'morning' (jeden Morgen um 4 Uhr, Standard), 'midnight' (0 Uhr),
                       'weekly' (am Wochentag state.heuteClearDay um 23:59 Uhr; 0 = Sonntag … 6 = Samstag), 'never'.
   state.planDays    = Planungszeitraum: 'today' (Standard), 'tomorrow', '3', '7' (Tage ab heute), 'week' (Mo–So),
                       'workweek' (Mo–Fr; am Wochenende die nächste).
   task.todayDay     = Tag, für den das To-Do geplant ist ('JJJJ-MM-TT'). Fehlt er (ältere Daten), zählt es als heute.
   Geleert werden nur To-Dos, deren Tag vorbei ist. Was für später geplant ist (z. B. „Morgen“), bleibt stehen.
   1.6.0: „Heute“ heißt in der App „Tagesplan“ (im Code bleibt es bei heute/today).
   state.planDays 'tomorrow' umfasst heute UND morgen; neu Eingeplantes landet standardmäßig auf morgen (planDefaultDay).
   state.heuteCarry  = was bei Mehrtagesplanung mit Nicht-Erledigtem vergangener Tage passiert:
                       'remove' (Standard): zum Leerungszeitpunkt fliegt der vergangene Tag heraus (wie bisher).
                       'carry': es wandert zum Tageswechsel auf den nächsten Tag (todayDay = heute). „Liste leeren“
                       gilt dann nur am Ende des Gesamtzeitraums (carryClearMoment), sonst höbe es den Übertrag auf. */
const heuteClear = () => ['morning', 'midnight', 'weekly', 'never'].includes(state.heuteClear) ? state.heuteClear
 : (state.dailyReset === false ? 'never' : 'morning');
const planDaysSetting = () => ['today', 'tomorrow', '3', '7', 'week', 'workweek'].includes(state.planDays) ? state.planDays : 'today';
// 1.6.0: Mehrtagesplanung = jeder Planungszeitraum außer „Nur heute“ (auch am Sonntag in „Diese Woche“)
const isMultiDay = () => planDaysSetting() !== 'today';
// 1.15.0 (Bo): Übertragen geht bei jedem Planungszeitraum, auch bei „Nur heute“ (Häkchen unter dem Zeitraum)
const carryOver = () => state.heuteCarry === 'carry';
// Hinweis unter „Liste leeren“, solange Übertragen an ist
const CARRY_CLEAR_NOTE = 'Übertragen ist an: Nicht Erledigtes wandert jeden Tag weiter und wird dabei nicht geleert. „Liste leeren“ räumt Erledigtes weg und leert den Rest erst am Ende des Zeitraums (bei „Diese Woche“ und „Arbeitswoche“) bzw. am gewählten Wochentag.';
// Ab wann ein Kalendertag als „heute“ gilt: um 0 Uhr, wenn um Mitternacht geleert wird, sonst um 4 Uhr
const dayShiftHours = () => heuteClear() === 'midnight' ? 0 : DAY_STARTS_AT_HOUR;
const dayKeyOf = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
// Datum (Mitternacht) des laufenden Tages, plus offset Tage
function planDate(offset = 0, now = Date.now()) {
 const date = new Date(now - dayShiftHours() * ONE_HOUR);
 date.setHours(12, 0, 0, 0);
 date.setDate(date.getDate() + offset);
 return date;
}
const todayKey = (now = Date.now()) => dayKeyOf(planDate(0, now));
const dateOfKey = key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12); };
// Die Tage des Planungszeitraums (Liste von Schlüsseln), ab heute
function planWindow(mode = planDaysSetting()) {
 const today = planDate(0);
 const weekday = (today.getDay() + 6) % 7;  // 0 = Montag … 6 = Sonntag
 const range = (from, count) => Array.from({ length: count }, (_, i) => dayKeyOf(planDate(from + i)));
 switch (mode) {
  case 'tomorrow': return range(0, 2);  // 1.6.0: heute bleibt planbar
  case '3': return range(0, 3);
  case '7': return range(0, 7);
  case 'week': return range(0, 7 - weekday);
  case 'workweek': return weekday >= 5 ? range(7 - weekday, 5) : range(0, 5 - weekday);
  default: return range(0, 1);
 }
}
// 1.6.0: Tag, auf den ein To-Do ohne Tageswahl kommt: bei „Morgen“ morgen, sonst der erste Tag des Zeitraums
function planDefaultDay() {
 const keys = planWindow();
 return planDaysSetting() === 'tomorrow' ? keys[1] : keys[0];
}
// Für welchen Tag ein To-Do in „Heute“ steht. Vergangene (nicht geleerte) Tage zählen als heute.
function shownDayOf(task) {
 const key = task.todayDay || '';
 const today = todayKey();
 return key > today ? key : today;
}
// „Heute“, „Morgen“ oder „Mo 7.12.“
function dayLabel(key, short = false) {
 const today = todayKey();
 if (key === today) return 'Heute';
 if (key === dayKeyOf(planDate(1))) return 'Morgen';
 const date = dateOfKey(key);
 const weekday = date.toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '');
 return short ? weekday : `${weekday} ${date.getDate()}.${date.getMonth() + 1}.`;
}
/* ---------- 1.10.0 (Bo): Wiederholte To-Dos ----------
   Optionales Feld task.rep (fehlt = einmaliges To-Do), wird wie alle Felder auf andere Geräte mitgenommen:
     rep = { days: [0 … 6]   Wochentage, an denen es dran ist (0 = Montag … 6 = Sonntag; alle sieben = täglich),
             from: 'JJJJ-MM-TT'  erster Tag (der Tag, an dem die Wiederholung eingestellt wurde),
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
function isDueOn(rep, key) {
 const last = repLastDay(rep);
 return key >= rep.from && (!last || key <= last) && rep.days.includes(weekdayOfKey(key));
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
// 1.12.0: Auch Themenkarten können sich wiederholen (card.rep, gleiches Format)
function isRepeating(task) {
 if (!task || !validRep(task.rep)) return false;
 const last = repLastDay(task.rep);
 return !last || todayKey() <= last;
}
const isDaily = rep => rep.days.length === 7;
// „Täglich“, „Jede Woche Mo, Do“; mit long zusätzlich das Ende („, bis Fr 18.12.“)
function repText(rep, long = false) {
 const what = isDaily(rep) ? 'Täglich' : `Jede Woche ${[...rep.days].sort().map(d => WEEKDAY_NAMES[d]).join(', ')}`;
 if (!long) return what;
 const last = repLastDay(rep);
 if (!last) return `${what}, dauerhaft`;
 const date = dateOfKey(last);
 return `${what}, bis ${WEEKDAY_NAMES[weekdayOfKey(last)]} ${date.getDate()}.${date.getMonth() + 1}.${date.getFullYear() === planDate(0).getFullYear() ? '' : date.getFullYear()}`;
}
const repSummary = rep => repText(rep, true).replace(/\.?$/, '.');
// Öffnet wiederholte To-Dos am nächsten fälligen Tag wieder und legt sie an fälligen Tagen in den Tagesplan.
// Gibt true zurück, wenn sich etwas geändert hat (dann speichern und neu zeichnen).
// 1.12.0 (Bo): Wiederholte Themenkarten (card.rep) kommen danach dran: Am fälligen Tag ist die Karte wieder offen und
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
// 1.6.0: Beim Übertragen wird nur am Ende des Gesamtzeitraums geleert. „Einmal pro Woche“ und „Nie“ gelten wie gewählt.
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
// 1.10.0: Danach kommen wiederholte To-Dos, die heute dran sind, wieder (offen) in den Tagesplan (applyRepeats).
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
  // 1.6.0: Übertragen: Seit der letzten Prüfung hat ein neuer Tag begonnen → Offenes vergangener Tage auf heute,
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
 // 1.1.2: auch der Heute-Schalter am Kopf einer Karte
 Object.values(state.tasks).forEach(task => { if (past(task)) { task.today = false; task.todayDay = null; } });
 // 1.6.0: Übertragen: Was danach noch von vergangenen Tagen übrig ist (in diesem Zeitraum), wandert auf heute
 if (carryOver()) {
  const today = todayKey(now);
  Object.values(state.tasks).filter(task => task.today && !task.done && (task.todayDay || '') < today).forEach(task => { task.todayDay = today; });
 }
 state.clearCheck = now;
 save();
 return hadOpenToday;
}

/* ---------- Laden, Speichern, Beispieldaten ----------
   seed() liefert die Beispieldaten beim ersten Start (und für „Beispiel wiederherstellen“).
   Gleichzeitig ist es die beste Beschreibung des Datenmodells, siehe DEVELOPING.md. */
function seed() {
 const now = Date.now();
 // Ein To-Do: id, t (Titel), needs/soft (IDs der Vorher-To-Dos), done/doneAt, goal (ist ein Ziel),
 // cat/area (eigener Bereich/eigene Kategorie, sonst geerbt), prio (höher = weiter oben), created,
 // optional: today, todayBy (wer es nach „Heute“ mitgenommen hat), todayOrder (Reihenfolge in Heute), backlog
 const task = (id, title, extra = {}) => ({
  id, t: title, needs: [], soft: [], done: false, goal: false, cat: null, prio: 0, created: now, doneAt: null, ...extra
 });
 // Startzustand: nur je eine Beispielkarte in der ersten Kategorie jedes Bereichs.
 const list = [
  task('bsp1', 'Beispiel To-Do', { goal: true, cat: 'arbeit', area: 'verw' }),
  task('bsp2', 'Beispiel To-Do', { goal: true, cat: 'privat', area: 'hobso' })
 ];
 const tasks = {};
 list.forEach(t => { tasks[t.id] = t; });
 // Animationen aus, wenn das Gerät „Bewegung reduzieren“ eingestellt hat
 let anim = true;
 try { anim = !matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
 return {
  name: 'Meine Power-Liste',
  tasks,
  cats: [ // Bereiche, jeweils mit ihren Kategorien (subs)
   { id: 'arbeit', name: 'Arbeit', color: '#4b70b9',
     sammlung: true, subs: [newSammlung(), { id: 'verw', name: 'Verwaltung' }, { id: 'akq', name: 'Akquise & Marketing' }, { id: 'daily', name: 'Daily business' }] },
   { id: 'privat', name: 'Privat', color: '#8f6c35',
     sammlung: true, subs: [newSammlung(), { id: 'hobso', name: 'Hobby & Sozial' }, { id: 'alltag', name: 'Alltag & Lebensorga' }, { id: 'proj', name: 'Projekte' }] }
  ],
  openCat: 'arbeit',
  view: 'jetzt',
  machbar: true,
  inbox: [],
  anim,
  day: dayStart(),
  format: FORMAT
 };
}
/* Version C: „Sammlung“ = voreingestellte Kategorie in jedem Bereich zum schnellen Notieren, ohne Zeitnah und
   Backlog (kategorie.inbox). Sie lässt sich umbenennen und löschen und mit dem Auge im Kategorie-Knopf ein- und
   ausblenden (kategorie.hidden). bereich.sammlung merkt sich, dass sie schon einmal angelegt wurde, damit sie
   nach dem Löschen nicht wiederkommt. */
const newSammlung = () => ({ id: uid(), name: 'Sammlung', icon: 'inbox', inbox: true });
function addSammlung(bereich) {
 if (bereich.sammlung) return;
 bereich.subs.unshift(newSammlung());
 bereich.sammlung = true;
}
// Bringt gespeicherte oder importierte Daten auf das aktuelle Format.
// Daten ohne Formatnummer stammen aus dem Prototyp (= Format 1).
function migrate(data) {
 data.inbox = data.inbox || [];
 data.cats.forEach(bereich => { bereich.subs = bereich.subs || []; addSammlung(bereich); });
 // 1.1.11: alte, helle Bereichsfarben auf die ruhigeren umstellen
 data.cats.forEach(bereich => { const c = String(bereich.color || '').toLowerCase(); if (OLD_COLORS[c]) bereich.color = OLD_COLORS[c]; });
 if (data.openCat === undefined) data.openCat = data.cats[0] ? data.cats[0].id : null;
 // Version C: „Machbar“ ist kein eigener Tab mehr, sondern ein Schalter in der Übersicht.
 // Wer bisher im Tab „Machbar“ war (view 'jetzt'), landet in der Übersicht mit Schalter an.
 if (typeof data.machbar !== 'boolean') data.machbar = data.view === 'jetzt';
 Object.values(data.tasks).forEach(task => {
  task.needs = task.needs || [];
  task.soft = task.soft || [];
 });
 // Version D (Format 2): Karten. Alte Haupt-To-Dos mit Unter-To-Dos werden zu Karten ohne Kopf (adoptLoose).
 // Die Hilfsfunktionen arbeiten mit `state`, deshalb kurz auf die neuen Daten umstellen.
 const current = state;
 state = data;
 try { normalizeCards(); } finally { state = current; }
 data.format = FORMAT;
 return data;
}
// Liest die Liste aus dem Speicher (js/store.js). Gibt es keine (oder ist sie kaputt): Beispieldaten.
function load() {
 try {
  const data = PowerStore.read();
  if (data && data.tasks && data.cats) {
   const older = (data.format || 1) < FORMAT;
   const migrated = migrate(data);
   // Umgestellte Daten gleich so speichern (Version D: Karten), damit sie nicht bei jedem Start neu umgebaut werden
   if (older) PowerStore.write(migrated);
   return migrated;
  }
 } catch (e) {}
 return migrate(seed());
}
// 1.15.1 (Bo): Regel „Wird ein To-Do geplant, kommt alles mit, was davor erledigt werden muss“ gilt auch, wenn
// das Davor erst nachträglich dazukommt (davor eingefügt, hingezogen, verknüpft, auf einem anderen Gerät ergänzt).
// Dafür merkt sich die App bei jedem Speichern, was vor jedem geplanten To-Do steht (beforeBaseline). Was seitdem
// neu davor steht und noch nicht geplant ist, wird an denselben Tag mitgeplant. Was schon vorher davor stand und
// bewusst nicht geplant ist, bleibt so.
let beforeBaseline = new Map();
function plannedBeforeSets() {
 const sets = new Map();
 allTasks().forEach(task => { if (task.today && !task.done) sets.set(task.id, taskAndAllBefore(task.id)); });
 return sets;
}
const resetBeforeBaseline = () => { beforeBaseline = plannedBeforeSets(); };
function planNewBefore() {
 beforeBaseline.forEach((oldSet, id) => {
  const task = getTask(id);
  if (!task || isCard(task) || !task.today || task.done) return;
  // Mitgenommenes hängt am selben, der es mitgenommen hat (so geht es beim Ausschalten mit raus)
  const by = task.todayBy && getTask(task.todayBy) && !isCard(getTask(task.todayBy)) ? task.todayBy : task.id;
  taskAndAllBefore(id).forEach(otherId => {
   if (oldSet.has(otherId)) return;
   const other = getTask(otherId);
   if (!other || isCard(other) || other.done || other.today) return;
   Object.assign(other, { today: true, todayBy: by, todayDay: task.todayDay || null, todayOrder: nextTodayOrder(), backlog: false });
   if (cardOf(other)) cardOf(other).backlog = false;
  });
 });
 resetBeforeBaseline();
}
// Speichert die Liste (js/store.js). Der Speicher merkt sich dabei auch, was sich geändert hat,
// damit die Synchronisation es auf andere Geräte bringen kann.
function save() {
 normalizeCards();
 planNewBefore();
 PowerStore.write(state);
 syncShortcuts();
}
// Momentaufnahme des Zustands als Text, für „Rückgängig“
const snapshot = () => JSON.stringify(state);

/* ---------- Datenlogik: wer gehört zu wem ----------
   Die To-Dos bilden ein Netz: needs = geht ohne das nicht (sperrt), soft = hilft nur.
   Ein Vorher-To-Do kann zu mehreren To-Dos gehören. „Eltern“ eines To-Dos sind die To-Dos,
   vor denen es erledigt werden soll. */
const getTask = id => state.tasks[id];
const getBereich = id => state.cats.find(bereich => bereich.id === id);
// Version D: In state.tasks liegen auch die Karten (kind: 'card'). allTasks() sind nur die To-Dos.
const isCard = task => !!task && task.kind === 'card';
const allTasks = () => Object.values(state.tasks).filter(t => !isCard(t));
const allCards = () => Object.values(state.tasks).filter(isCard);
// Noch offene „geht sonst nicht“-Vorher-To-Dos (IDs). Leer = das To-Do ist machbar.
// 1.8.5: „Direkt machbar“ (task.free) gibt es nicht mehr, daraus sind Zusammenführungen geworden (migrateFree).
const isOpen = id => getTask(id) && !getTask(id).done;
const openNeeds = task => task.needs.filter(isOpen);
// 1.8.5 (Bo): Machbar von Hand (optionales Feld task.ready, im ⋯ eines To-Dos): 'yes' = direkt machbar, auch wenn es
// noch auf etwas wartet; 'no' = noch nicht machbar, auch ohne Abhängigkeit; fehlt = automatisch (nach den Linien).
// Gilt nur fürs Ausgrauen, „Nur Startklares“ und den Tagesplan. Die Linien (openNeeds) bleiben, wie sie sind.
const isWaiting = task => !task.done && (task.ready === 'no' || (task.ready !== 'yes' && openNeeds(task).length > 0));
// 1.0.47: Alle noch offenen Unter-To-Dos (needs und soft). Für „Nur Startklares“ und das Ausgrauen in der
// Übersicht: Ein To-Do ist erst startklar, wenn keines seiner Unter-To-Dos mehr offen ist.
const openBefore = task => isWaiting(task) ? openNeeds(task) : [];
// Alle To-Dos, vor denen id kommt (needs und soft)
const parentsOf = id => allTasks().filter(parent => parent.needs.includes(id) || parent.soft.includes(id));

// Alle Ziele, zu denen ein To-Do gehört, auch über mehrere Ebenen
function goalsOf(id) {
 const goals = [];
 const seen = new Set();
 const toVisit = [id];
 while (toVisit.length) {
  const current = toVisit.pop();
  if (seen.has(current) || !getTask(current)) continue;
  seen.add(current);
  if (getTask(current).goal && current !== id) goals.push(getTask(current));
  parentsOf(current).forEach(parent => toVisit.push(parent.id));
 }
 return goals;
}
// Das To-Do selbst plus alle seine Vorher-To-Dos, alle Ebenen (als Set von IDs)
function taskAndAllBefore(id) {
 const seen = new Set();
 const toVisit = [id];
 while (toVisit.length) {
  const current = toVisit.pop();
  if (seen.has(current) || !getTask(current)) continue;
  seen.add(current);
  toVisit.push(...getTask(current).needs, ...getTask(current).soft);
 }
 return seen;
}
// Alle Wege vom To-Do hoch bis zu einem Ziel (bei geteilten Schritten mehrere).
// Jeder Weg ist eine Liste von IDs, beginnend mit dem To-Do selbst.
function pathsToGoals(id, seen = new Set()) {
 if (seen.has(id)) return [];
 const isStart = seen.size === 0;
 const seenWithMe = new Set(seen).add(id);
 const task = getTask(id);
 const parents = parentsOf(id);
 if (!parents.length || (task.goal && !isStart)) return [[id]];
 return parents.flatMap(parent => pathsToGoals(parent.id, seenWithMe).map(path => [id, ...path]));
}
// Welche To-Dos als Vorher-To-Do (canPrecede) bzw. als Ziel (canFollow) verknüpft werden dürfen,
// ohne dass ein Kreis entsteht
function canPrecede(parentId) {
 const parent = getTask(parentId);
 return allTasks().filter(t => !t.done && t.id !== parentId && !taskAndAllBefore(t.id).has(parentId)
  && !parent.needs.includes(t.id) && !parent.soft.includes(t.id));
}
function canFollow(id) {
 return allTasks().filter(t => !t.done && t.id !== id && !taskAndAllBefore(id).has(t.id)
  && !t.needs.includes(id) && !t.soft.includes(id));
}
// Macht task zum Vorher-To-Do von parent. kind: 'hard' = geht sonst nicht, 'help' = würde nur helfen.
// Bei „geht sonst nicht“ rutscht task in der Sortierung über parent.
// 1.7.7: „Würde nur helfen“ gibt es nicht mehr, kind wird nicht mehr beachtet.
function linkBefore(parent, task) {
 parent.needs.push(task.id);
 task.prio = Math.max(task.prio, parent.prio + 1);
}
// Legt ein neues To-Do an und gibt es zurück (speichert noch nicht)
function createTask(title, extra = {}) {
 const task = {
  id: uid(), t: title, needs: [], soft: [], done: false, goal: false, cat: null, prio: 0,
  created: Date.now(), doneAt: null, ...extra
 };
 // 1.5.0: Neu in „Heute“ angelegt = für den Standardtag des Planungszeitraums (bei „Morgen“ also für morgen)
 if (task.today && !task.todayDay) task.todayDay = planDefaultDay();
 state.tasks[task.id] = ensureList(task);
 return task;
}
/* Version C: Listen. Beginnt der Text eines To-Dos mit „Liste:“, hat es eine einfache Abhak-Liste (task.list,
   Einträge {id, t, done}). Die Einträge sind keine eigenen To-Dos. Nimmt man „Liste:“ wieder weg, ist die Liste
   ausgeblendet, aber nicht gelöscht; mit „Liste:“ ist sie wieder da. */
const LIST_PATTERN = /^\s*liste\s*:\s*/i;
const isList = task => !!task && LIST_PATTERN.test(task.t);
const shownTitle = task => isList(task) ? task.t.replace(LIST_PATTERN, '') || 'Liste' : task.t;
function ensureList(task) {
 if (isList(task) && !Array.isArray(task.list)) task.list = [];
 return task;
}
// Sortierung: höhere prio zuerst, sonst das ältere zuerst
const byPrio = (a, b) => b.prio - a.prio || a.created - b.created;
// 1.7.2: Hat eine Karte ein wichtiges offenes To-Do? 1.7.5: oder ist die ganze Karte wichtig (card.important)?
const hasImportant = card => !!(card && card.important && !card.done) || openTodosOf(card).some(t => t.important);
const byImportantThenPrio = (a, b) => hasImportant(b) - hasImportant(a) || byPrio(a, b);

/* ---------- Version D: Karten und Ketten ----------
   Eine Karte (kind: 'card') liegt wie ein To-Do in state.tasks, damit Speichern, Sicherung und Abgleich sie wie
   jedes andere Ding behandeln. Felder der Karte: id, kind, t (Titel des Kopfs, '' = kein Kopf), cat/area (Ort),
   backlog, prio (Reihenfolge in der Spalte), created, done/doneAt (nur mit Kopf: Kopf abgehakt), needs/soft (leer).
   Ein To-Do auf einer Karte: in = ID der Karte, ord = Platz auf der Karte (0 = ganz oben, das Erste zuerst).
   Kette: Hat ein To-Do das To-Do direkt darüber in needs, hängt es daran (Linie zwischen den Häkchen) und ist
   ausgegraut, bis das darüber erledigt ist. Weitere needs = „Erst freischalten nach …“ (Stift), ohne Linie.
   „Parallel“ = hängt an nichts. */
const byOrd = (a, b) => (a.ord ?? 0) - (b.ord ?? 0) || a.created - b.created;
// Karte eines To-Dos (bei einer Karte: sie selbst). null = gehört (noch) zu keiner Karte.
function cardOf(task) {
 if (!task) return null;
 if (isCard(task)) return task;
 const card = getTask(task.in);
 return isCard(card) ? card : null;
}
const todosOf = card => card ? allTasks().filter(t => t.in === card.id).sort(byOrd) : [];
const openTodosOf = card => todosOf(card).filter(t => !t.done);
const hasHead = card => !!(card && typeof card.t === 'string' && card.t.trim());
// 1.1.12: Themenkarte = Karte mit Kopf (der Kopf darf leer sein). Aus einem einzelnen To-Do wird eine, sobald ein
// zweites To-Do dazukommt (Kette oder parallel). Sie bleibt Themenkarte, auch wenn nur noch ein To-Do darauf steht.
const isTheme = card => !!(card && (card.theme || hasHead(card)));
// Lesbarer Name einer Karte: Kopf, sonst das erste offene To-Do
const cardLabel = card => hasHead(card) ? card.t : ((openTodosOf(card)[0] || todosOf(card)[0] || {}).t || 'Karte');
function newCard(extra = {}) {
 const card = { id: uid(), kind: 'card', t: '', needs: [], soft: [], done: false, doneAt: null, goal: false,
  cat: null, area: null, backlog: false, prio: 0, created: Date.now(), ...extra };
 state.tasks[card.id] = card;
 return card;
}
/* 1.8.5 (Bo): Zusammenführung. Ein To-Do kann auf mehrere To-Dos derselben Karte warten, die nicht aufeinander
   aufbauen (Bewerbung abschicken wartet auf „Lebenslauf schreiben“ und „Bewerbungsfoto machen“). Jedes davon ist
   das Ende eines eigenen Zweigs (der wieder eine Kette sein kann). Auf der Karte gilt dafür (treeifyCard):
   jedes offene To-Do wird höchstens von einem To-Do derselben Karte gebraucht (chainNext), und die Zweige stehen
   direkt über dem To-Do, das auf sie wartet, jeder Zweig am Stück. Ein Vorgänger = Kette, mehrere = Zusammenführung.
   chainPreds = alle To-Dos derselben Karte, auf die task wartet (stehen darüber), von oben nach unten. */
function chainPreds(task) {
 const card = cardOf(task);
 if (!card || isCard(task)) return [];
 return [...new Set(task.needs)].map(getTask).filter(t => t && t.in === card.id && byOrd(t, task) < 0).sort(byOrd);
}
// Das To-Do direkt darüber, an dem task hängt (bei einer Zusammenführung das Ende des untersten Zweigs)
const chainPrev = task => chainPreds(task).at(-1) || null;
// Das To-Do derselben Karte, das auf task wartet (darunter). Offene zuerst.
function chainNext(task) {
 const card = cardOf(task);
 if (!card || isCard(task)) return null;
 const below = todosOf(card).filter(t => byOrd(t, task) > 0 && t.needs.includes(task.id));
 return below.find(t => !t.done) || below[0] || null;
}
// task und alles auf seiner Karte, worauf es (über beliebig viele Schritte) wartet, von oben nach unten
function subtreeOf(task) {
 const seen = new Set([task]);
 const visit = t => chainPreds(t).forEach(p => { if (!seen.has(p)) { seen.add(p); visit(p); } });
 visit(task);
 return [...seen].sort(byOrd);
}
const renumber = list => list.forEach((t, i) => { t.ord = i; });
const replaceNeed = (task, oldId, newId) => {
 task.needs = [...new Set(task.needs.map(x => x === oldId ? newId : x).filter(Boolean))];
};
// Nimmt ein To-Do aus seiner Kette: A → B → C, B raus = A → C. 1.8.5: Wartete B auf mehrere (Zusammenführung),
// wartet C danach auf alle diese.
function unhook(task) {
 const preds = chainPreds(task).map(p => p.id);
 const next = chainNext(task);
 if (next) next.needs = [...new Set(next.needs.flatMap(x => x === task.id ? preds : [x]))];
 task.needs = task.needs.filter(x => !preds.includes(x));
}
// Setzt ein (schon ausgehängtes) To-Do auf eine Karte. kind:
//   'before' = davor (in die Kette von ref), 'after' = danach (in die Kette nach ref),
//   'parallel' = direkt unter ref, ohne Linie zu ref, 'parbefore' = über den Anfang von ref (samt allem davor).
//   1.8.5: Wartet etwas auf ref, wartet es bei 'parallel' und 'parbefore' auch auf das neue To-Do (Zusammenführung,
//   ein zweiter Zweig neben ref). Am Ende einer Kette (es wartet nichts auf ref) ist es wie bisher ganz unabhängig.
//   'at' = direkt hinter ref (refId leer = ganz oben): liegt die Stelle mitten in einer Kette, kommt es hinein,
//   zwischen zwei Zweigen einer Zusammenführung wird es ein weiterer Zweig.
function hookTodo(task, card, kind, refId) {
 const ref = refId ? getTask(refId) : null;
 const list = todosOf(card).filter(t => t !== task);
 let index = 0;
 if (kind === 'before' && ref) {
  index = list.indexOf(ref);
  // 1.8.5: Das neue To-Do übernimmt alles, worauf ref wartete (auch mehrere Zweige), ref wartet dann darauf
  const preds = chainPreds(ref).map(p => p.id);
  task.needs.push(...preds);
  ref.needs = [...ref.needs.filter(x => !preds.includes(x)), task.id];
 } else if (kind === 'after' && ref) {
  index = list.indexOf(ref) + 1;
  const next = chainNext(ref);
  if (next) replaceNeed(next, ref.id, task.id);
  task.needs.push(ref.id);
 } else if (kind === 'parbefore' && ref) {
  // 1.4.1: parallel davor = über den Anfang von ref (samt allem davor), ohne Linie
  index = list.indexOf(subtreeOf(ref).filter(t => t !== task)[0] || ref);
  const next = chainNext(ref);
  if (next && next !== task) next.needs.push(task.id);
 } else if (kind === 'parallel' && ref) {
  index = list.indexOf(ref) + 1;
  const next = chainNext(ref);
  if (next && next !== task) next.needs.push(task.id);
 } else {
  index = ref && list.includes(ref) ? list.indexOf(ref) + 1 : 0;
  const below = list[index];
  if (ref && below && below.needs.includes(ref.id)) {
   replaceNeed(below, ref.id, task.id);
   task.needs.push(ref.id);
  } else if (ref) {
   const next = chainNext(ref);
   if (next && !next.done && next !== task) next.needs.push(task.id);
  }
 }
 if (index < 0) index = list.length;
 task.needs = [...new Set(task.needs)].filter(x => x !== task.id);
 delete task.free;   // 1.7.7-Rest (gibt es seit 1.8.5 nicht mehr)
 task.in = card.id;
 task.goal = false;
 task.cat = null;
 task.area = null;
 task.backlog = !!card.backlog;
 list.splice(index, 0, task);
 renumber(list);
 if (card.done) { card.done = false; card.doneAt = null; }
}
// Neues To-Do auf einer Karte anlegen (speichert noch nicht)
function insertTodo(text, card, kind, refId) {
 const task = createTask(text, { in: card.id, ord: 0, backlog: !!card.backlog });
 const ref = refId && getTask(refId);
 // Neues To-Do vor einem To-Do in „Heute“: kommt mit nach „Heute“ (wie beim Heute-Schalter)
 if (ref && ref.today && !ref.done && kind === 'before') { task.today = true; task.todayBy = ref.todayBy || ref.id; task.todayDay = ref.todayDay || null; task.todayOrder = nextTodayOrder(); }
 // 1.1.9: Karte mit Themenkopf ist für heute: neues To-Do darauf auch
 else if (card.today && !card.done) { task.today = true; task.todayBy = card.id; task.todayDay = card.todayDay || null; task.todayOrder = card.todayOrder; }
 hookTodo(task, card, kind, refId);
 return task;
}
// To-Do an eine andere Stelle (auch auf eine andere Karte) ziehen
function moveTodo(id, cardId, afterId) {
 const task = getTask(id);
 const card = getTask(cardId);
 if (!task || !isCard(card) || afterId === id) return false;
 unhook(task);
 hookTodo(task, card, 'at', afterId || '');
 return true;
}
// 1.4.1: To-Do per Ziehen neben ein anderes To-Do (ref) setzen. side = 'before' (darüber) oder 'after' (darunter).
// chain = true: in die Kette (davor bzw. danach, mit Linie). chain = false: parallel, ohne Linie; liegt ref in
// einer Kette, kommt es über deren Anfang bzw. unter deren Ende. Ohne ref: ganz oben auf die Karte.
// Gibt true (umgesetzt), false (geht nicht) oder 'cycle' (würde sich selbst blockieren, state ist dann verändert) zurück.
function placeTodo(id, cardId, refId, side, chain) {
 const task = getTask(id);
 const card = getTask(cardId);
 const ref = refId ? getTask(refId) : null;
 if (!task || !isCard(card) || refId === id || (refId && !ref)) return false;
 unhook(task);
 if (!ref) hookTodo(task, card, 'at', '');
 else if (chain) hookTodo(task, card, side === 'before' ? 'before' : 'after', ref.id);
 else hookTodo(task, card, side === 'before' ? 'parbefore' : 'parallel', ref.id);
 if ([...task.needs, ...task.soft].some(x => x !== task.id && taskAndAllBefore(x).has(task.id))) return 'cycle';
 return true;
}
// To-Do unter die Karte ziehen: wird eine eigene Karte an diesem Ort. order = IDs der Karten der Ablagefläche
// von oben nach unten, an der Stelle der neuen Karte steht die ID des To-Dos.
function todoToNewCard(id, { cat, area, bl }, order) {
 const task = getTask(id);
 const oldCard = cardOf(task);
 if (!task) return null;
 unhook(task);
 const card = newCard({ cat: cat || null, area: area || null, backlog: bl === undefined ? !!(oldCard && oldCard.backlog) : !!bl });
 hookTodo(task, card, 'at', '');
 if (order) order.map(x => x === id ? card.id : x).forEach((x, i) => { if (getTask(x)) getTask(x).prio = order.length - i; });
 return card;
}
// Bringt Karten und To-Dos in Ordnung. Läuft bei jedem Speichern und beim Laden alter Daten:
// To-Dos ohne Karte bekommen eine (adoptLoose), leere Karten ohne Kopf verschwinden, Plätze werden durchgezählt.
function normalizeCards() {
 adoptLoose();
 migrateFree();
 sortRegular();
 allCards().forEach(card => {
  const todos = todosOf(card);
  if (!todos.length && !hasHead(card)) { delete state.tasks[card.id]; return; }
  if (todos.length > 1 || hasHead(card)) card.theme = true;
  if (card.done && todos.some(t => !t.done)) { card.done = false; card.doneAt = null; }
  card.needs = [];
  card.soft = [];
  renumber(todos);
  treeifyCard(card);
  todos.forEach(t => { t.backlog = !!card.backlog; });
 });
 // 1.7.7: „Würde nur helfen“ gibt es nicht mehr (wurde seit Version D nirgends mehr angezeigt). Reste aus alten Daten weg.
 allTasks().forEach(t => { if (t.soft && t.soft.length) t.soft = []; });
}
/* 1.11.0 (Bo): Abschnitt „Regelmäßig“ (über dem Backlog). Karten, auf denen nur wiederholte To-Dos stehen, haben
   karte.regel = true und stehen dort (nie im Backlog). Wiederholte To-Dos dürfen überall hin (einfügen, ziehen,
   „Wiederholen …“), rutschen aber beim Speichern von selbst dorthin: Steht ein wiederholtes To-Do auf einer Karte mit
   offenen normalen To-Dos, kommt jedes wiederholte To-Do dieser Karte auf eine eigene Karte in derselben Spalte.
   Kommt umgekehrt ein normales To-Do auf eine Regelmäßig-Karte, rutscht es auf eine eigene Karte in Zeitnah.
   Endet die Wiederholung (isRepeating), wird die Karte wieder eine normale. */
function sortRegular() {
 const split = (card, list, extra) => {
  list.forEach(t => { unhook(t); });
  list.forEach(t => { t.in = newCard({ cat: card.cat, area: card.area, prio: card.prio, ...extra }).id; t.ord = 0; });
 };
 allCards().forEach(card => {
  const todos = todosOf(card);
  // 1.12.0 (Bo): Eine wiederholte Themenkarte steht als Ganzes in „Regelmäßig“, mit allem, was darauf liegt
  // (normale und wiederholte To-Dos). Nichts rutscht heraus.
  if (isRepeating(card)) { card.regel = true; card.backlog = false; return; }
  const reps = todos.filter(isRepeating);
  const others = todos.filter(t => !isRepeating(t) && !t.done);
  if (!reps.length) { if (card.regel) delete card.regel; return; }
  if (!others.length) { card.regel = true; card.backlog = false; return; }
  if (card.regel) split(card, others, { backlog: false });
  else split(card, reps, { regel: true, backlog: false });
 });
}
/* 1.8.5: „Direkt machbar“ (task.free, 1.7.7 bis 1.8.4) wird zur Zusammenführung. Ein freies Glied F wartete nicht
   auf das To-Do darüber, wer darunter hing, wartete aber auf beide. Jetzt: F wartet auf nichts, das nächste normale
   Glied darunter wartet direkt auf F und auf alles, was es über F hinweg brauchte. Belege → Login (direkt machbar)
   → abschicken wird: abschicken wartet auf Belege und auf Login (zwei Zweige). Weil 1.7.7 alte Karten, auf denen
   ein To-Do auf zwei unabhängige To-Dos wartete, genau so in eine Kette gelegt hat, kommen diese damit zurück.
   Läuft bei jedem Speichern, also auch für Daten von Geräten mit älterer Version. */
function migrateFree() {
 if (!allTasks().some(t => t.free)) return;
 const extra = new Map();
 allTasks().forEach(t => {
  if (t.free || t.done) return;
  const add = [];
  const seen = new Set([t.id]);
  for (let p = chainPrev(t); p && p.free && !seen.has(p.id); p = chainPrev(p)) {
   seen.add(p.id);
   const above = chainPrev(p);
   if (above && !above.done && !t.needs.includes(above.id) && !add.includes(above.id)) add.push(above.id);
  }
  if (add.length) extra.set(t, add);
 });
 allTasks().filter(t => t.free).forEach(t => {
  const prev = chainPrev(t);
  if (prev) t.needs = t.needs.filter(x => x !== prev.id);
  delete t.free;
 });
 extra.forEach((add, t) => { t.needs.push(...add); });
}
/* 1.8.5 (Bo): Auf einer Karte gibt es Ketten (1 → 2 → 3), Paralleles und Zusammenführungen (ein To-Do wartet auf
   mehrere Zweige direkt darüber). Abhängigkeiten von anderen Karten bleiben in needs und werden beim Zeichnen
   gespiegelt (mirrorIds). Läuft bei jedem Speichern und beim Laden (normalizeCards), bringt also auch alte Daten und
   Daten von anderen Geräten in diese Form. Nur offene To-Dos zählen:
   - Wartet ein To-Do auf eines weiter unten auf derselben Karte (nur nach Abgleich alter Geräte denkbar): fällt weg.
   - Wartet ein To-Do auf X und auf etwas, das ohnehin schon auf X wartet: X fällt weg (doppelt).
   - Warten zwei To-Dos auf dasselbe X (Abzweig): Das untere wartet stattdessen auf das obere (das selbst auf X
     wartet). Strenger, aber keine Abhängigkeit geht verloren; ein To-Do steht immer nur an einer Stelle.
   - Reihenfolge: Jedes To-Do steht direkt unter seinen Zweigen, jeder Zweig am Stück. Zweige und Bäume bleiben in der
     Reihenfolge ihres jeweils obersten To-Dos. */
function treeifyCard(card) {
 for (let round = 0; round < 200; round++) {
  const list = todosOf(card);
  const open = list.filter(t => !t.done);
  const pos = new Map(open.map((t, i) => [t.id, i]));
  const own = t => [...new Set(t.needs)].filter(x => pos.has(x));
  let changed = false;
  open.forEach(t => {
   const down = own(t).filter(x => pos.get(x) >= pos.get(t.id));
   if (down.length) { t.needs = t.needs.filter(x => !down.includes(x)); changed = true; }
  });
  if (changed) continue;
  const ancestors = t => {
   const seen = new Set();
   const visit = x => own(getTask(x)).forEach(y => { if (!seen.has(y)) { seen.add(y); visit(y); } });
   visit(t.id);
   return seen;
  };
  open.forEach(t => {
   const need = own(t);
   const extra = need.filter(x => need.some(y => y !== x && ancestors(getTask(y)).has(x)));
   if (extra.length) { t.needs = t.needs.filter(x => !extra.includes(x)); changed = true; }
  });
  if (changed) continue;
  const succ = new Map();
  for (const t of open) {
   for (const x of own(t)) {
    if (!succ.has(x)) { succ.set(x, t); continue; }
    const first = succ.get(x);
    t.needs = [...new Set(t.needs.map(y => y === x ? first.id : y))];
    changed = true;
    break;
   }
   if (changed) break;
  }
  if (changed) continue;
  // Reihenfolge: Zweige (in ihrer bisherigen Reihenfolge) direkt über dem To-Do, das auf sie wartet
  const children = new Map(open.map(t => [t.id, []]));
  const roots = [];
  open.forEach(t => { const s = succ.get(t.id); if (s) children.get(s.id).push(t); else roots.push(t); });
  // Zweige und Bäume in der Reihenfolge, in der ihr oberstes To-Do steht
  const top = new Map();
  const topOf = t => {
   if (!top.has(t.id)) top.set(t.id, Math.min(pos.get(t.id), ...children.get(t.id).map(topOf)));
   return top.get(t.id);
  };
  const byTop = (a, b) => topOf(a) - topOf(b);
  const order = [];
  const emit = t => { children.get(t.id).sort(byTop).forEach(emit); order.push(t); };
  roots.sort(byTop).forEach(emit);
  if (order.every((t, i) => t === open[i])) return;
  let k = 0;
  renumber(list.map(t => t.done ? t : order[k++]));
  return;
 }
}
// To-Dos ohne Karte (alte Daten mit Haupt-To-Do und Unter-To-Dos, oder frisch über ein älteres Popup angelegt):
// Jedes oberste To-Do bekommt eine Karte ohne Kopf. Seine Unter-To-Dos stehen darüber, in der Reihenfolge, in der
// man sie erledigt; das bisherige Haupt-To-Do ist das letzte. „Hilft nur“ entfällt.
function adoptLoose() {
 const loose = allTasks().filter(t => !cardOf(t));
 if (!loose.length) return;
 loose.forEach(t => { delete t.in; });
 const looseIds = new Set(loose.map(t => t.id));
 const beforeOf = t => [...t.needs, ...t.soft].filter(x => looseIds.has(x));
 const hasLooseParent = id => loose.some(p => p.needs.includes(id) || p.soft.includes(id));
 const seen = new Set();
 const roots = [...loose.filter(t => !hasLooseParent(t.id)).sort(byPrio), ...loose];  // danach: Reste aus Kreisen
 roots.forEach(root => {
  if (seen.has(root.id)) return;
  const order = [];
  const visit = t => {
   if (!t || seen.has(t.id)) return;
   seen.add(t.id);
   beforeOf(t).forEach(x => visit(getTask(x)));
   order.push(t);
  };
  visit(root);
  // Hängt das oberste vor einem To-Do, das schon auf einer Karte steht: auf diese Karte, direkt davor
  const cardedParent = allTasks().find(p => cardOf(p) && (p.needs.includes(root.id) || p.soft.includes(root.id)));
  let card;
  let list;
  if (cardedParent) {
   card = cardOf(cardedParent);
   list = todosOf(card);
   list.splice(list.indexOf(cardedParent), 0, ...order);
  } else {
   const bereichId = bereicheOf(root)[0] || null;
   card = newCard({
    cat: bereichId, area: bereichId ? kategorieIn(root, bereichId) || null : null,
    backlog: !!root.backlog, prio: root.prio || 0, created: root.created || Date.now()
   });
   list = order;
  }
  order.forEach(t => {
   t.in = card.id;
   t.goal = false;
   t.cat = null;
   t.area = null;
   t.soft = [];
  });
  renumber(list);
 });
}

// „Heute“ an/aus. Beim Anschalten kommen alle offenen Vorher-To-Dos (alle Ebenen) mit;
// sie merken sich in todayBy, wer sie mitgenommen hat. Beim Ausschalten gehen nur die
// mit raus, die mitgenommen wurden – selbst markierte bleiben. Gibt die Anzahl der
// mitgenommenen bzw. mit entfernten Vorher-To-Dos zurück.
const nextTodayOrder = () => Math.max(0, ...allTasks().map(t => t.todayOrder || 0)) + 1;
// 1.5.0: day = Tag im Planungszeitraum ('JJJJ-MM-TT'), Standard ist der erste Tag des Zeitraums. Ist das To-Do schon
// geplant, wechselt es (mit allem, was es mitgenommen hat) auf den neuen Tag.
function setToday(id, on, day = planDefaultDay()) {
 const task = getTask(id);
 let count = 0;
 if (on && !task.today) task.todayOrder = nextTodayOrder();
 task.today = on;
 task.todayDay = on ? day : null;
 task.todayBy = null;
 if (on) task.backlog = false;
 // Version D: Backlog gilt für die ganze Karte. Ein To-Do für heute holt seine Karte aus dem Backlog.
 if (on && cardOf(task)) cardOf(task).backlog = false;
 // 1.1.9: Schalter am Themenkopf = alle offenen To-Dos der Karte nach „Heute“ (und beim Ausschalten wieder raus,
 // sofern sie über den Kopf mitgekommen sind). Neue To-Dos auf so einer Karte kommen gleich mit (insertTodo).
 if (isCard(task)) {
  if (on) task.backlog = false;
  todosOf(task).filter(t => !t.done).forEach(other => {
   if (on && !other.today) {
    other.today = true;
    other.todayBy = id;
    other.todayDay = day;
    other.todayOrder = task.todayOrder;
    count++;
   } else if (on && other.todayBy === id) {
    other.todayDay = day;
   } else if (!on && other.today && other.todayBy === id) {
    other.today = false;
    other.todayBy = null;
    other.todayDay = null;
    count++;
   }
  });
  return count;
 }
 taskAndAllBefore(id).forEach(otherId => {
  if (otherId === id) return;
  const other = getTask(otherId);
  if (other.done) return;
  if (on && !other.today) {
   other.today = true;
   other.todayBy = id;
   other.todayDay = day;
   other.todayOrder = nextTodayOrder();
   other.backlog = false;
   count++;
  } else if (on && other.todayBy === id) {
   other.todayDay = day;
  } else if (!on && other.today && other.todayBy === id) {
   other.today = false;
   other.todayBy = null;
   other.todayDay = null;
   count++;
  }
 });
 return count;
}

/* ---------- Ort: in welchem Bereich und welcher Kategorie ein To-Do steht ----------
   Ein eigener Bereich (task.cat) gewinnt. Ohne eigenen erbt das To-Do Bereich und Kategorie
   von seinen Zielen. Orte werden als Text „bereichId|kategorieId“ weitergereicht,
   z. B. „arbeit|akq“. Leer („|“) = „Ohne Bereich“. */

// In welchem Bereich (oder welchen Bereichen) ein To-Do angezeigt wird (Liste von IDs)
function bereicheOf(task) {
 // Version D: Karten haben ihren Ort, To-Dos stehen dort, wo ihre Karte steht
 if (isCard(task)) return task.cat && getBereich(task.cat) ? [task.cat] : [];
 if (cardOf(task)) return bereicheOf(cardOf(task));
 if (task.cat && getBereich(task.cat)) return [task.cat];
 const found = new Set();
 goalsOf(task.id).forEach(goal => {
  if (goal.cat && getBereich(goal.cat)) found.add(goal.cat);
 });
 return [...found];
}
// In welcher Kategorie eines Bereichs ein To-Do angezeigt wird:
// die eigene, sonst die vom Ziel geerbte, sonst die erste des Bereichs
function kategorieIn(task, bereichId, seen = new Set()) {
 const bereich = getBereich(bereichId);
 if (!bereich || !bereich.subs.length) return '';
 const firstKategorie = (bereich.subs.find(k => !k.inbox) || bereich.subs[0]).id;
 if (!isCard(task) && cardOf(task)) return kategorieIn(cardOf(task), bereichId, seen);
 if (isCard(task)) return task.cat === bereichId && bereich.subs.some(k => k.id === task.area) ? task.area : firstKategorie;
 if (seen.has(task.id)) return firstKategorie;
 seen.add(task.id);
 if (task.cat === bereichId && bereich.subs.some(k => k.id === task.area)) return task.area;
 if (task.cat !== bereichId) {
  for (const parent of parentsOf(task.id)) {
   if (bereicheOf(parent).includes(bereichId)) return kategorieIn(parent, bereichId, seen);
  }
 }
 return firstKategorie;
}
// Gehört ein To-Do in diesen Bereich (und, falls angegeben, diese Kategorie)?
// bereichId '' = „Ohne Bereich“
function isIn(task, bereichId, kategorieId = '') {
 if (!bereichId) return !bereicheOf(task).length;
 return bereicheOf(task).includes(bereichId) && (!kategorieId || kategorieIn(task, bereichId) === kategorieId);
}
// Die Spalten eines Bereichs: seine Kategorien, oder eine einzige Spalte, wenn er keine hat
function columnsOf(bereich) {
 const shown = bereich && bereich.subs ? bereich.subs.filter(k => !k.hidden) : [];
 if (shown.length) return shown;
 return [{ id: '', name: bereich ? bereich.name : '' }];
}
// 1.15.4: Eingangsort eines Bereichs. Die eine Regel für alles, was ohne genaue Kategorie in einen Bereich kommt
// (Schnelleingabe mit Bereichswahl, runder „+“-Knopf, Eingabe im Tagesplan, Karte oder To-Do auf eine Bereich-Leiste
// ziehen): die Sammlung, wenn sie zu sehen ist, sonst die erste sichtbare Spalte. Gibt die Kategorie-ID zurück
// ('' = Bereich ohne Kategorien).
function eingangOf(bereich) {
 if (!bereich) return '';
 const sammlung = (bereich.subs || []).find(k => k.inbox && !k.hidden);
 return (sammlung || columnsOf(bereich)[0]).id || '';
}
// Alle Bereiche, dazu „Ohne Bereich“, falls es To-Dos ohne Bereich gibt
function visibleBereiche() {
 const list = state.cats.map(bereich => ({ ...bereich }));
 if (allTasks().some(task => !bereicheOf(task).length)) {
  list.push({ id: '', name: 'Ohne Bereich', color: GRAY, subs: [] });
 }
 return list;
}
// 1.0.53: Reihenfolge auf dem Bildschirm. Der aufgeklappte Bereich steht immer oben, die übrigen in der
// gespeicherten Reihenfolge (state.cats, anfangs so, wie man sie angelegt hat; per Ziehen änderbar).
// Die gespeicherte Reihenfolge selbst ändert sich beim Aufklappen nicht.
function displayedBereiche() {
 const list = visibleBereiche();
 // 1.2.0, Desktop: mehrere Bereiche können offen sein, alle bleiben in der gespeicherten Reihenfolge stehen
 if (!isNarrow()) return list;
 const open = list.find(b => b.id === state.openCat);
 return open ? [open, ...list.filter(b => b !== open)] : list;
}
// 1.0.53: Bereich `id` in der gespeicherten Reihenfolge vor den Bereich `beforeId` setzen, so wie er auf dem
// Bildschirm vor ihm abgelegt wurde (null = ans Ende). Liegt der aufgeklappte Bereich oben und wird davor
// abgelegt, kommt der gezogene ganz nach vorne. Gibt true zurück, wenn sich etwas geändert hat.
function moveBereich(id, beforeId) {
 const bereich = getBereich(id);
 if (!bereich || beforeId === id) return false;
 const before = state.cats.map(b => b.id);
 const others = state.cats.filter(b => b.id !== id);
 // Desktop (1.2.0): Offene Bereiche rücken nicht nach oben, also gilt die gespeicherte Reihenfolge ohne Ausnahme
 const openId = isNarrow() ? state.openCat : null;
 let at;
 if (beforeId && beforeId === openId && openId !== id) at = 0;
 else if (beforeId && others.some(b => b.id === beforeId)) at = others.findIndex(b => b.id === beforeId);
 else {
  // Ans Ende der Leisten: hinter den letzten Bereich, der unten als Leiste steht
  const lastBar = others.filter(b => b.id !== openId).at(-1);
  at = lastBar ? others.indexOf(lastBar) + 1 : others.length;
 }
 others.splice(at, 0, bereich);
 if (others.every((b, i) => b.id === before[i])) return false;
 undoSnapshot = snapshot();
 state.cats = others;
 save();
 render();
 toast(openId === id && others.length > 1
  ? `„${esc(bereich.name)}“ verschoben. Solange er offen ist, steht er oben.`
  : `„${esc(bereich.name)}“ verschoben.`, true);
 return true;
}
// Ort eines To-Dos als Text „bereichId|kategorieId“
function placeOf(task) {
 const bereichId = bereicheOf(task)[0] || '';
 return bereichId + '|' + (bereichId ? kategorieIn(task, bereichId) : '');
}
// Lesbarer Name eines Orts, z. B. „Arbeit · Akquise“
// Version C: Kategorien können ein Symbol vor dem Namen haben (kategorie.icon, optional).
// Dezente Linien-Symbole (SVG, 24er-Raster), sie nehmen die Farbe des Bereichs an.
const KATEGORIE_ICONS = {
 briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>',
 mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
 phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
 money: '<circle cx="12" cy="12" r="9"/><path d="M15 9a3.5 3.5 0 1 0 0 6M8 11h5M8 13h5"/>',
 chart: '<path d="M4 4v16h16"/><path d="M8 16v-4M12 16V8M16 16v-6"/>',
 pen: '<path d="M14 4l6 6L9 21H3v-6z"/><path d="M12 6l6 6"/>',
 calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
 checklist: '<path d="M10 6h10M10 12h10M10 18h10"/><path d="M3.5 6l1.5 1.5L7.5 5M3.5 12l1.5 1.5 2.5-2.5M3.5 18l1.5 1.5 2.5-2.5"/>',
 megaphone: '<path d="M3 10v4l12 5V5z"/><path d="M15 9a3 3 0 0 1 0 6M6 15l1 5h3l-1-4"/>',
 bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/>',
 wrench: '<path d="M15 4a5 5 0 0 0-4.6 6.9L4 17.3V20h2.7l6.4-6.4A5 5 0 0 0 20 9l-3 1-2-2 1-3z"/>',
 laptop: '<rect x="5" y="5" width="14" height="10" rx="1.5"/><path d="M3 19h18"/>',
 receipt: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h7M9 16h7"/>',
 box: '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>',
 home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10M10 20v-6h4v6"/>',
 sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16v4M17 18h4"/>',
 cart: '<path d="M3 4h2l2.5 11h11L21 8H6.5"/><circle cx="9" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/>',
 pot: '<path d="M4 10h16v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M2 10h20M9 4v3M12 3v4M15 4v3"/>',
 leaf: '<path d="M5 19c0-9 5-14 15-14 0 10-5 15-14 15"/><path d="M5 19l8-8"/>',
 heart: '<path d="M12 20s-8-4.6-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.4 12 20 12 20z"/>',
 activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
 pill: '<rect x="2.5" y="8.5" width="19" height="7" rx="3.5" transform="rotate(-45 12 12)"/><path d="M9.5 9.5l5 5"/>',
 people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
 gift: '<rect x="3" y="8" width="18" height="5" rx="1"/><path d="M5 13v8h14v-8M12 8v13M12 8S10 3 7.5 4.5 9 8 12 8zM12 8s2-5 4.5-3.5S15 8 12 8z"/>',
 pin: '<path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
 book: '<path d="M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0 0 4h13v-2"/>',
 palette: '<path d="M12 3a9 9 0 1 0 0 18c1 0 1.5-.7 1.5-1.5 0-1.2-1-1.5-1-2.5s.7-1.5 1.5-1.5H17a4 4 0 0 0 4-4c0-4.7-4-8.5-9-8.5z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>',
 music: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
 camera: '<path d="M3 8h4l2-3h6l2 3h4v12H3z"/><circle cx="12" cy="13.5" r="3.5"/>',
 star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
 inbox: '<path d="M3 13l3-8h12l3 8v6H3z"/><path d="M3 13h5l1.5 2.5h5L16 13h5"/>',
 // 1.15.0 (Bo): mehr Symbole für Lebens-, Hobby- und Alltagsbereiche
 broom: '<path d="M19 3l-7.5 7.5"/><path d="M11.5 10.5l2 2c-.5 3-2.5 6-5.5 8.5L3 15.5c2.5-3 5.5-5 8.5-5z"/><path d="M6.5 18l2-2M9 20l1.5-1.5"/>',
 paw: '<circle cx="7" cy="10" r="1.8"/><circle cx="10.5" cy="6.5" r="1.8"/><circle cx="14.5" cy="6.5" r="1.8"/><circle cx="18" cy="10" r="1.8"/><path d="M12.5 11.5c-3 0-5.5 3.5-5.5 6 0 1.5 1 2.5 2.5 2.5 1.2 0 2-.6 3-.6s1.8.6 3 .6c1.5 0 2.5-1 2.5-2.5 0-2.5-2.5-6-5.5-6z"/>',
 dumbbell: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
 ball: '<circle cx="12" cy="12" r="9"/><path d="M12 7l4 3-1.5 4.5h-5L8 10z"/><path d="M12 3v4M16 10l4.5-1.5M14.5 14.5l2.5 4M9.5 14.5l-2.5 4M8 10L3.5 8.5"/>',
 bike: '<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l4-7h5l3 7M10 9l3 7h-7M14 6h3"/>',
 car: '<path d="M4 16V12l2-5h12l2 5v4"/><path d="M3 16h18v2H3zM4 12h16"/><circle cx="7.5" cy="18.5" r="1.5"/><circle cx="16.5" cy="18.5" r="1.5"/>',
 plane: '<path d="M10.5 21l1.5-6 6 2 1-2-6.5-4V5a1.5 1.5 0 0 0-3 0v6L3 15l1 2 6-2-1.5 6z"/>',
 sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
 umbrella: '<path d="M3 12a9 9 0 0 1 18 0z"/><path d="M12 12v6.5a2 2 0 0 0 4 0M12 3V2"/>',
 gamepad: '<path d="M7 8h10a5 5 0 0 1 5 5v1.5a3 3 0 0 1-5.4 1.8L15 14H9l-1.6 2.3A3 3 0 0 1 2 14.5V13a5 5 0 0 1 5-5z"/><path d="M7 11v3M5.5 12.5h3"/><circle cx="16" cy="11.5" r=".6"/><circle cx="18" cy="13.5" r=".6"/>',
 film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 8h4M3 12h4M3 16h4M17 8h4M17 12h4M17 16h4"/>',
 coffee: '<path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 10h1.5a2.5 2.5 0 0 1 0 5H17M8 3v3M12 3v3"/>',
 bed: '<path d="M3 19V6M3 14h18v5M21 14v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="11" r="2"/>',
 shirt: '<path d="M8 3l-5 3 2 4 3-1v12h8V9l3 1 2-4-5-3a4 4 0 0 1-8 0z"/>',
 baby: '<circle cx="12" cy="12" r="9"/><circle cx="9" cy="11" r=".6"/><circle cx="15" cy="11" r=".6"/><path d="M9.5 15a3.5 3.5 0 0 0 5 0M12 3c1 1.5.5 3-1 3"/>',
 school: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2.5 9 2.5 12 0v-5M22 9v6"/>',
 piggy: '<path d="M5 11a7 6 0 0 1 12-3l3-1v4l1 1v3l-2 .5-1.5 2.5V20h-3v-1.5h-4V20h-3v-2.5A6 6 0 0 1 5 11z"/><path d="M10 7.5h3"/><circle cx="15.5" cy="11" r=".6"/>',
 trash: '<path d="M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3"/>',
 flower: '<circle cx="12" cy="9" r="2"/><path d="M12 7a2.5 2.5 0 1 1 2 -3.5A2.5 2.5 0 1 1 15.5 8 2.5 2.5 0 1 1 13.5 11.5 2.5 2.5 0 1 1 10.5 11.5 2.5 2.5 0 1 1 8.5 8 2.5 2.5 0 1 1 10 3.5 2.5 2.5 0 0 1 12 7z"/><path d="M12 11v10M12 17c-2 0-4-1.5-4-3.5 2 0 4 1.5 4 3.5zM12 19c2 0 4-1.5 4-3.5-2 0-4 1.5-4 3.5z"/>',
 tree: '<path d="M12 3l6 8h-3l4 5H5l4-5H6z"/><path d="M12 16v5"/>',
 mountain: '<path d="M2 20l7-12 4 6 3-4 6 10z"/><path d="M7.5 10.5l1.5 1.5 1.5-1.5"/>',
 tooth: '<path d="M7 3c-2.5 0-4 2-4 4.5 0 3 2 4 2.5 7S6.5 21 8 21s1.5-5 4-5 2.5 5 4 5 2-3.5 2.5-6.5S21 10.5 21 7.5 19.5 3 17 3c-2 0-3 1-5 1S9 3 7 3z"/>',
 globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z"/>'
};
// Früher gewählte Emojis zeigen das passende Linien-Symbol (gespeichert bleibt, was da ist)
const EMOJI_ICONS = { '💼': 'briefcase', '📞': 'phone', '💰': 'money', '📊': 'chart', '📝': 'pen', '📅': 'calendar', '📣': 'megaphone',
 '💡': 'bulb', '🛠️': 'wrench', '💻': 'laptop', '🏠': 'home', '🧹': 'broom', '🛒': 'cart', '🍳': 'pot', '🌱': 'leaf', '🐾': 'paw',
 '❤️': 'heart', '🏃': 'activity', '🧘': 'heart', '💊': 'pill', '👨‍👩‍👧': 'people', '🎉': 'gift', '✈️': 'plane', '🚗': 'car', '📚': 'book',
 '🎨': 'palette', '🎵': 'music', '📷': 'camera', '⚽': 'ball', '🧾': 'receipt', '📦': 'box', '📥': 'inbox' };
const iconKey = kategorie => kategorie && kategorie.icon ? (KATEGORIE_ICONS[kategorie.icon] ? kategorie.icon : EMOJI_ICONS[kategorie.icon] || '') : '';
const iconSvg = key => `<svg class="kico" viewBox="0 0 24 24" aria-hidden="true">${KATEGORIE_ICONS[key]}</svg>`;
const katName = kategorie => kategorie.name;
// Name mit Symbol davor, für Reiter und Spaltenkopf (HTML)
const katLabelHtml = kategorie => (iconKey(kategorie) ? iconSvg(iconKey(kategorie)) : '') + esc(kategorie.name);
function iconPickerHtml(selected = '', color = '') {
 const key = iconKey({ icon: selected });
 return `<div class="icons" role="radiogroup" aria-label="Symbol"${color ? ` style="--c:${color}"` : ''}>`
  + `<label class="noicon" title="Kein Symbol"><input type="radio" name="icon" value=""${key ? '' : ' checked'}>–</label>`
  + Object.keys(KATEGORIE_ICONS).map(k => `<label title="${k}"><input type="radio" name="icon" value="${k}"${k === key ? ' checked' : ''}>${iconSvg(k)}</label>`).join('')
  + '</div>';
}
function placeName(bereichId, kategorieId) {
 const bereich = getBereich(bereichId);
 if (!bereich) return 'Ohne Bereich';
 const kategorie = bereich.subs.find(k => k.id === kategorieId);
 return bereich.name + (kategorie ? ' · ' + katName(kategorie) : '');
}
// Der gerade sichtbare Ort, als Vorbelegung für „Neues To-Do“
function currentPlace() {
 // 1.2.0, Desktop: zuletzt angeklickte Spalte eines anderen offenen Bereichs (deskTarget)
 if (deskTarget && !isNarrow() && openBereichIds().includes(deskTarget.cat)
  && getBereich(deskTarget.cat)?.subs.some(k => k.id === deskTarget.area && !k.hidden)) return deskTarget.cat + '|' + deskTarget.area;
 const bereichId = state.openCat ?? (state.cats[0] ? state.cats[0].id : '');
 const bereich = getBereich(bereichId);
 const kategorie = bereich && bereich.subs.length
  ? columnsOf(bereich)[Math.min(currentColumn, columnsOf(bereich).length - 1)]
  : null;
 return (bereichId || '') + '|' + (kategorie && kategorie.id ? kategorie.id : '');
}
// Farbe eines To-Dos = Farbe seines Bereichs (grau ohne Bereich)
function colorOf(task) {
 const bereich = getBereich(bereicheOf(task)[0]);
 return bereich ? bereich.color : GRAY;
}

/* ---------- Bausteine für Auswahlfelder ---------- */
// <option>-Liste von To-Dos, Ziele mit ◆ davor
function taskOptionsHtml(tasks, selectedId) {
 return tasks.map(task => `<option value="${task.id}"${task.id === selectedId ? ' selected' : ''}>`
  + `${task.goal ? '◆ ' : ''}${esc(task.t)}</option>`).join('');
}
// <option>-Liste der Kategorien eines Bereichs
function kategorieOptionsHtml(bereichId, selectedId) {
 const bereich = getBereich(bereichId);
 if (!bereich) return '';
 return bereich.subs.map(k => `<option value="${k.id}"${k.id === selectedId ? ' selected' : ''}>${esc(katName(k))}</option>`).join('');
}
// Auswahl „Wohin“: erst Bereich, dann Kategorie (nur die des gewählten Bereichs;
// ohne Kategorien wird die zweite Auswahl ausgeblendet). Das Ergebnis steht im
// versteckten Feld name="place" als „bereichId|kategorieId“.
function placePickerHtml(selected) {
 const [bereichId, kategorieId] = selected.split('|');
 const bereich = getBereich(bereichId);
 const bereichOptions = state.cats.map(b => `<option value="${b.id}"${b.id === bereichId ? ' selected' : ''}>${esc(b.name)}</option>`).join('')
  + `<option value=""${!bereich ? ' selected' : ''}>Ohne Bereich</option>`;
 const showKategorie = bereich && bereich.subs.length;
 return `<div class="pick"><input type="hidden" name="place" value="${esc(selected)}">`
  + `<label class="lbl">Bereich</label><select class="field" data-pick="cat">${bereichOptions}</select>
 <div class="pkat"${showKategorie ? '' : ' hidden'}><label class="lbl">Kategorie</label>`
  + `<select class="field" data-pick="kat">${kategorieOptionsHtml(bereichId, kategorieId)}</select></div></div>`;
}
// Auswahl „Geht sonst nicht“ (hard) / „Würde nur helfen“ (help)
function kindChoiceHtml(preselected = 'hard') {
 return `<div class="seg" role="radiogroup" aria-label="Wie wichtig vorher?">`
  + `<label><input type="radio" name="kind" value="hard"${preselected === 'hard' ? ' checked' : ''}>Geht sonst nicht</label>`
  + `<label><input type="radio" name="kind" value="help"${preselected === 'help' ? ' checked' : ''}>Würde nur helfen</label></div>`;
}

/* ---------- Ansichten ----------
   Jede Funktion hier gibt ein Stück HTML als Text zurück. Die Variable `color` ist
   die Farbe des Bereichs; sie landet als CSS-Variable --c im HTML. */

// 1.10.0: Kontur eines wiederholten To-Dos: zwei halbkreisförmige Pfeile im Uhrzeigersinn, Lücken links und rechts
const ICON_REPEAT_RING = '<svg class="repsvg" viewBox="0 0 24 24" aria-hidden="true"><circle class="rfill" cx="12" cy="12" r="8"/>'
 + '<path class="rarrows" d="M2.42 8.51A10.2 10.2 0 0 1 21.24 7.69M18.3 5.62L21.24 7.69L21.56 4.1M21.58 15.49A10.2 10.2 0 0 1 2.76 16.31M5.7 18.38L2.76 16.31L2.44 19.9"/></svg>';
// Runder Abhak-Knopf
// 1.7.2: Ein wichtiges To-Do (task.important) hat einen signalroten Kreis (.imp)
function checkButtonHtml(task, color) {
 // 1.7.5: Offene Listen haben statt des Kreises einen Fortschrittsring (listRingHtml)
 // 1.12.0 (Bo): Wiederholte Listen: Kontur wie beim wiederholten To-Do (zwei Pfeile), innen das Listensymbol
 const repList = isList(task) && !isCard(task) && isRepeating(task);
 if (isList(task) && !isCard(task) && !task.done && !repList) return listRingHtml(task, color, (task.list || []).length, (task.list || []).filter(item => item.done).length);
 const imp = task.important && !task.done;
 // 1.10.0: Wiederholte To-Dos: Statt der Kreislinie zwei halbrunde Pfeile (Symbol für Wiederholung)
 const rep = isRepeating(task);
 return `<button class="check${imp ? ' imp' : ''}${rep ? ' rep' : ''}" role="checkbox" aria-checked="${!!task.done}"`
  + ` aria-label="${task.done ? 'Wieder öffnen' : 'Abhaken'}: ${imp ? 'Wichtig: ' : ''}${rep ? `Wiederholt (${repText(task.rep)}): ` : ''}${esc(task.t)}"`
  + ` data-act="check" data-id="${task.id}" style="--c:${color}">${rep ? ICON_REPEAT_RING : ''}${repList ? ICON_REPEAT_LIST : ''}${ICON_TICK}</button>`;
}
const ICON_REPEAT_LIST = `<svg class="replsvg" viewBox="0 0 24 24" aria-hidden="true"><g class="ricon">${'<path d="M9.6 8.5h6M9.6 12h6M9.6 15.5h6M7 8.5h.01M7 12h.01M7 15.5h.01"/>'}</g></svg>`;
// 1.12.0: Kopf einer wiederholten Themenkarte, auf der noch etwas offen ist: die Pfeile als Anzeige (abhaken geht
// erst, wenn nichts mehr offen ist, wie bei jeder Themenkarte)
const repeatMarkHtml = (card, color) => `<span class="check rep rmark" role="img" style="--c:${color}" aria-label="Wiederholt sich: ${esc(repText(card.rep))}" title="${esc(repText(card.rep, true))}">${ICON_REPEAT_RING}</span>`;
/* 1.7.5: Fortschrittsring einer Liste (Progress Ring). Eine gestrichelte Kreislinie mit so vielen Strichen, wie die
   Liste Punkte hat; abgehakte Punkte sind farbig gefüllt, im Uhrzeigersinn ab oben. In der Mitte steht leicht
   durchsichtig ein Listensymbol. Ab RING_MAX_DASHES Punkten wären die Striche zu kurz: dann ein durchgehender Ring,
   der sich füllt. Antippen hakt die ganze Liste ab wie bisher der Kreis (data-act="check").
   Auch der Kopf einer Themenkarte „Liste: …“ zeigt ihn (Striche = To-Dos der Karte); solange dort noch etwas offen
   ist, ist er nur Anzeige (asButton = false). Wichtig = roter Ring wie beim Kreis. */
const RING_MAX_DASHES = 24;
const ICON_LIST_SMALL = '<path d="M9.6 8.5h6M9.6 12h6M9.6 15.5h6M7 8.5h.01M7 12h.01M7 15.5h.01"/>';
function ringArc(from, to, r = 10) {
 const point = deg => { const a = (deg - 90) * Math.PI / 180; return `${(12 + r * Math.cos(a)).toFixed(2)} ${(12 + r * Math.sin(a)).toFixed(2)}`; };
 if (to - from >= 359.9) return `M12 ${12 - r}a${r} ${r} 0 1 1 0 ${2 * r}a${r} ${r} 0 1 1 0 ${-2 * r}`;
 return `M${point(from)}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${point(to)}`;
}
function listRingSvg(total, done) {
 let track = '', fill = '';
 if (!total) track = `<path class="rtrack" d="${ringArc(0, 360)}"/>`;
 else if (total > RING_MAX_DASHES) {
  track = `<path class="rtrack" d="${ringArc(0, 360)}"/>`;
  if (done) fill = `<path class="rdone" d="${ringArc(0, 360 * done / total)}"/>`;
 } else {
  const step = 360 / total;
  const gap = total === 1 ? 0 : Math.min(18, step * 0.32);
  for (let i = 0; i < total; i++) {
   const d = ringArc(i * step + gap / 2, (i + 1) * step - gap / 2);
   if (i < done) fill += `<path class="rdone" d="${d}"/>`; else track += `<path class="rtrack" d="${d}"/>`;
  }
 }
 return `<svg class="ringsvg" viewBox="0 0 24 24" aria-hidden="true">${track}${fill}<g class="ricon">${ICON_LIST_SMALL}</g></svg>`;
}
function listRingHtml(task, color, total, done, asButton = true) {
 const imp = task.important && !task.done;
 const tag = asButton ? 'button' : 'span';
 const state = total ? `${done} von ${total} erledigt` : 'noch leer';
 const attrs = asButton
  ? ` role="checkbox" aria-checked="false" aria-label="Ganze Liste abhaken: ${imp ? 'Wichtig: ' : ''}${esc(shownTitle(task))} (${state})" data-act="check" data-id="${task.id}" title="Liste: ${state}"`
  : ` role="img" aria-label="Liste: ${state}" title="Liste: ${state}"`;
 return `<${tag} class="check ring${imp ? ' imp' : ''}"${attrs} style="--c:${color}">${listRingSvg(total, done)}${asButton ? ICON_TICK : ''}</${tag}>`;
}
// Schalter „Heute“ auf Karten und (klein, mini = true) in der Übersicht.
// 1.1.4: Nur zu sehen, wenn der Schalter „Planen“ an ist (state.planen), und ohne das Wort „Heute“.
// 1.5.0: Umfasst der Planungszeitraum mehrere Tage, steht am eingeschalteten Schalter klein der Tag („Mo“).
// Antippen klappt dann die Tagesschalter auf (openDayPicker).
// 1.12.0: previewDay = { key, id, on } solange eine kommende Wiederholung im Mehrtagesplan gezeichnet wird. Ihre
// Schalter zeigen dann diesen Tag und schalten nur ihn (data-act="repskip", siehe toggleRepeatSkip).
let previewDay = null;
function todaySwitchHtml(task, mini) {
 if (previewDay) {
  if (task.id !== previewDay.id) return '';  // To-Dos einer wiederholten Themenkarte: Schalter nur am Kopf
  const { key, on } = previewDay;
  return `<button class="today hasday" role="switch" aria-checked="${on}" data-act="repskip" data-id="${previewDay.id}" data-day="${key}"`
   + ` aria-label="${esc(task.t)}: ${on ? `kommt ${dayLabel(key)} von selbst` : `${dayLabel(key)} ausgelassen`}" title="${on ? 'Diesmal auslassen' : 'Doch einplanen'}">`
   + `<span>${esc(dayLabel(key, true))}</span><i></i></button>`;
 }
 // 1.1.7: In „Heute“ stehen die Schalter immer da (dort gibt es kein „Planen“)
 if (!state.planen && state.view !== 'heute') return '';
 const day = task.today ? shownDayOf(task) : '';
 const showDay = task.today && (planWindow().length > 1 || day !== todayKey());
 const what = task.today ? dayLabel(day) : '';
 return `<button class="today${mini ? ' tmini' : ''}${showDay ? ' hasday' : ''}" role="switch" aria-checked="${!!task.today}"`
  + ` data-act="today" data-id="${task.id}" aria-label="${esc(task.t)}: ${task.today ? `geplant für ${what}` : 'planen'}"`
  + ` title="${planWindow().length > 1 ? 'Tag wählen' : 'Für heute'} – mit allen Vorher-To-Dos">`
  + `${showDay ? `<span>${esc(dayLabel(day, true))}</span>` : ''}<i></i></button>`;
}
// Titel eines To-Dos. 1.15.2-d: Einmal antippen = direkt hier bearbeiten (vorher seit 1.0.47 doppelt) (Enter speichert, Escape bricht ab),
// siehe startRename. Einmal antippen tut nichts, so lässt sich die Karte auch am Text anfassen und ziehen.
function titleHtml(task, noFold = false) {
 // 1.7.5: Das Schild „Liste 1/4“ vor dem Titel ist weg. Den Stand zeigt der Fortschrittsring (listRingHtml),
 // „Liste kopieren“ steht im Overlay ⋯ und im Rechtsklick-Menü. Hinter dem Titel steht ein kleiner Pfeil-Chip
 // (Dropdown-Chip), der die Punkte sofort auf- und zuklappt. Einmal auf den Titel tippen klappt weiter auch.
 // 1.8.9: Im Chip steht vor dem Pfeil, wie viele Punkte erledigt sind (1/4)
 const listItems = task.list || [];
 const count = `<small class="lcount">${listItems.filter(item => item.done).length}/${listItems.length}</small>`;
 const chip = isList(task) && !noFold
  ? ` <button type="button" class="lfold lchip${task.listClosed ? '' : ' lopen'}" data-act="lfold" data-id="${task.id}" aria-expanded="${!task.listClosed}"`
   + ` aria-label="${esc(shownTitle(task))}: Punkte ${task.listClosed ? 'aufklappen' : 'zuklappen'}" title="${task.listClosed ? 'Punkte zeigen' : 'Punkte zuklappen'}">${listItems.length ? count : ''}${ICON_CHEVRON}</button>`
  : '';
 return `<span class="t" data-act="rename" data-id="${task.id}" tabindex="0" role="button" title="Antippen: Text bearbeiten" aria-label="${esc(task.t)} – Text bearbeiten">${esc(shownTitle(task))}</span>${chip}`;
}
// 1.9.0: Themenkarte ein- oder ausklappen (Pfeil rechts im Kopf)
function toggleCardFold(id) {
 const card = getTask(id);
 if (!isCard(card)) return;
 if (card.closed) delete card.closed; else card.closed = true;
 save();
 render();
 document.querySelector(`.cfold[data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
}
// Liste ein- oder ausklappen. Erst nach kurzer Wartezeit, denn ein zweites Antippen bearbeitet den Text.
let listFoldTimer = null;
function toggleListFold(id, wait = DOUBLE_TAP_MS) {
 clearTimeout(listFoldTimer);
 listFoldTimer = setTimeout(() => {
  const task = getTask(id);
  if (!task || !isList(task) || document.querySelector('.titem.editing, .tinput:focus')) return;
  if (listHasChainFold(id)) { toggleListAndChain(id); return; }
  task.listClosed = !task.listClosed;
  if (!task.listClosed) delete task.listClosed;
  save();
  render();
 }, wait);
}
// 1.7.2: Eine Liste, an der in „Nur Startklares“ eingeklappte To-Dos hängen, hatte zwei Pfeile (Liste und Kette).
// Jetzt steht nur noch der Pfeil der Kette (mit Anzahl) da; er klappt Listenpunkte und Kette zusammen auf und zu.
// Offen = Punkte oder Kette sichtbar; Zuklappen schließt beides, Aufklappen öffnet beides.
const listHasChainFold = id => !!document.querySelector(`.titem[data-id="${CSS.escape(id)}"]>.trow .fcount`);
const listChainOpen = task => foldOpen.has(task.id) || !task.listClosed;
function toggleListAndChain(id) {
 const task = getTask(id);
 if (!task) return;
 if (listChainOpen(task)) { foldOpen.delete(id); task.listClosed = true; }
 else { foldOpen.add(id); delete task.listClosed; }
 save();
 render();
}
// Abhak-Liste unter einem Listen-To-Do: offene Punkte oben, erledigte blass darunter, ganz unten ein Feld für
// den nächsten Punkt (Enter = hinzufügen und gleich weiter). Punkt doppelt antippen = Text bearbeiten (leer = löschen).
// 1.1.1: Einmal auf den Titel einer Liste tippen klappt die Punkte ein oder aus (toggleListFold). Optionales Feld
// task.listClosed (fehlt = offen); es wird wie alle Felder auf andere Geräte mitgenommen.
function listHtml(task, color) {
 if (!isList(task) || task.listClosed) return '';
 const items = [...(task.list || [])].sort((a, b) => a.done - b.done);
 const itemsHtml = items.map(item => `<div class="litem${item.done ? ' ldone' : ''}" data-i="${item.id}">`
  + `<button class="lcheck" role="checkbox" aria-checked="${!!item.done}" data-act="lcheck" data-id="${task.id}" data-i="${item.id}" aria-label="${esc(item.t)} ${item.done ? 'wieder öffnen' : 'abhaken'}">${ICON_TICK}</button>`
  + `<span class="lt" data-act="lren" data-id="${task.id}" data-i="${item.id}" tabindex="0" role="button" title="Doppelt tippen: Text bearbeiten" aria-label="${esc(item.t)} – Text bearbeiten (doppelt tippen)">${esc(item.t)}</span>`
  + `<button class="mini del ldel" data-act="ldel" data-id="${task.id}" data-i="${item.id}" aria-label="${esc(item.t)} aus der Liste löschen" title="Löschen">${ICON_TRASH}</button></div>`).join('');
 const add = task.done ? '' : `<textarea class="tinput linput" rows="1" data-id="${task.id}" placeholder="+ Punkt" enterkeyhint="done" aria-label="Neuer Punkt in ${esc(shownTitle(task))}" autocomplete="off"></textarea>`;
 return `<div class="llist" data-act="none" style="--c:${color}">${itemsHtml}${add}</div>`;
}
// 1.0.45: Liste als Text, z. B. „Baumarkt“ und darunter „- Schrauben“. Erledigte Punkte stehen mit „✓“ unten,
// in derselben Reihenfolge wie auf der Karte.
function listAsText(task) {
 const items = [...(task.list || [])].sort((a, b) => a.done - b.done);
 return [shownTitle(task), ...items.map(item => (item.done ? '✓ ' : '- ') + item.t)].join('\n');
}
// In die Zwischenablage. 1.0.46: Am Handy robuster. Erst navigator.clipboard (gibt es nur bei https), sonst ein
// unsichtbares Textfeld mit execCommand (so wie es auch iPhones annehmen). Klappt beides nicht, zeigt
// copyList den Text in einem Popup zum Selbst-Kopieren.
function copyViaTextarea(text) {
 const previous = document.activeElement;
 const area = document.createElement('textarea');
 area.value = text;
 area.setAttribute('readonly', '');                    // keine Tastatur am Handy
 area.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px;border:0;padding:0';
 document.body.append(area);
 let ok = false;
 try {
  area.focus({ preventScroll: true });
  area.select();
  area.setSelectionRange(0, text.length);              // iPhone markiert sonst nichts
  ok = document.execCommand('copy');
 } catch (e) {}
 area.remove();
 getSelection()?.removeAllRanges();
 previous?.focus?.({ preventScroll: true });
 return ok;
}
async function copyText(text) {
 // writeText muss direkt im Tippen aufgerufen werden (vor jedem await), sonst lehnt das iPhone ab
 if (navigator.clipboard?.writeText) {
  try {
   await navigator.clipboard.writeText(text);
   return true;
  } catch (e) {}
 }
 return copyViaTextarea(text);
}
async function copyList(taskId) {
 const task = getTask(taskId);
 if (!isList(task)) return;
 const count = (task.list || []).length;
 const text = listAsText(task);
 if (await copyText(text)) {
  toast(`Liste kopiert (${count} ${count === 1 ? 'Punkt' : 'Punkte'}).`, false, true);
  return;
 }
 // Notlösung: Text markiert zeigen, dann geht „Kopieren“ über das Menü des Handys
 const shown = modal(`<h2>Liste kopieren</h2>
  <p>Automatisch ging es hier nicht. Der Text ist markiert: gedrückt halten und „Kopieren“ wählen.</p>
  <textarea class="field copyarea" readonly rows="${Math.min(10, count + 2)}" aria-label="Liste als Text">${esc(text)}</textarea>`);
 const area = $('#modal .copyarea');
 if (area) { area.focus({ preventScroll: true }); area.select(); area.setSelectionRange(0, text.length); }
 await shown;
}
const listItem = (task, itemId) => (task && task.list || []).find(item => item.id === itemId);
function focusListInput(taskId) {
 const input = document.querySelector(`.linput[data-id="${taskId}"]`);
 if (input) input.focus();
 return !!input;
}
function addListItem(task, text) {
 ensureList(task);
 task.list.push({ id: uid(), t: text, done: false });
}
function toggleListItem(taskId, itemId) {
 const item = listItem(getTask(taskId), itemId);
 if (!item) return;
 undoSnapshot = snapshot();
 item.done = !item.done;
 save();
 render();
}
function deleteListItem(taskId, itemId) {
 const task = getTask(taskId);
 if (!listItem(task, itemId)) return;
 undoSnapshot = snapshot();
 task.list = task.list.filter(item => item.id !== itemId);
 save();
 render();
 toast('Punkt gelöscht.', true);
}
// Punkt direkt bearbeiten: Enter speichert, Escape bricht ab, leer = löschen
// 1.0.50: Bearbeitungsfeld für Titel und Listenpunkte. Ein Textfeld (textarea), das so viele Zeilen hoch ist wie
// der Text (wächst beim Tippen mit). Zeilenumbrüche gibt es nicht: Enter speichert, eingefügte Umbrüche werden Leerzeichen.
function editField(value, label) {
 const field = document.createElement('textarea');
 field.className = 'tinput tarea';
 field.rows = 1;
 field.value = value;
 field.setAttribute('aria-label', label);
 field.setAttribute('autocomplete', 'off');
 field.setAttribute('enterkeyhint', 'done');
 // 1.1.2: Das Feld ist immer genau so hoch wie der Text. Ändert sich seine Breite (z. B. weil im Bearbeitungsmodus
 // der Heute-Schalter verschwindet), wird neu gemessen; vorher blieb es oft eine Zeile zu hoch.
 let measuredWidth = 0;
 if (window.ResizeObserver) new ResizeObserver(() => {
  if (!field.isConnected || field.clientWidth === measuredWidth) return;
  measuredWidth = field.clientWidth;
  fitEditField(field);
 }).observe(field);
 field.addEventListener('input', () => {
  if (/[\r\n]/.test(field.value)) {
   const at = field.selectionStart;
   field.value = field.value.replace(/\r?\n/g, ' ');
   field.setSelectionRange(at, at);
  }
  fitEditField(field);
 });
 return field;
}
function fitEditField(field) {
 field.style.height = 'auto';
 field.style.height = field.scrollHeight + 'px';
}
function startItemEdit(el) {
 const task = getTask(el.dataset.id);
 const item = listItem(task, el.dataset.i);
 if (!item || el.querySelector('.tinput')) return;
 const input = editField(item.t, 'Punkt bearbeiten');
 el.textContent = '';
 el.append(input);
 fitEditField(input);
 input.focus();
 input.setSelectionRange(input.value.length, input.value.length);
 let finished = false;
 const finish = keep => {
  if (finished) return;
  finished = true;
  const text = input.value.trim();
  if (keep && text !== item.t) {
   undoSnapshot = snapshot();
   if (text) item.t = text;
   else task.list = task.list.filter(x => x !== item);
   save();
  }
  render();
 };
 input.addEventListener('keydown', event => {
  event.stopPropagation();
  if (event.key === 'Enter') { event.preventDefault(); finish(true); }
  if (event.key === 'Escape') { event.preventDefault(); finish(false); }
 });
 input.addEventListener('blur', () => finish(true));
 input.addEventListener('click', event => event.stopPropagation());
}
// 1.7.2: Feld „+ Punkt“ ist ein mehrzeiliges Textfeld (textarea), das mit dem Text wächst. So bleibt ein langer
// Punkt beim Tippen ganz lesbar. Zeilenumbrüche gibt es nicht (Enter fügt hinzu, eingefügte Umbrüche = Leerzeichen).
document.addEventListener('input', event => {
 const field = event.target;
 if (!field.matches || !field.matches('textarea.linput')) return;
 if (/[\r\n]/.test(field.value)) {
  const at = field.selectionStart;
  field.value = field.value.replace(/\r?\n/g, ' ');
  field.setSelectionRange(at, at);
 }
 fitEditField(field);
});
// Feld „+ Punkt“: Enter fügt hinzu und bleibt im Feld, Escape oder Enter im leeren Feld beendet
document.addEventListener('keydown', event => {
 const input = event.target;
 if (!input.classList || !input.classList.contains('linput')) return;
 event.stopPropagation();
 if (event.key === 'Escape') { input.value = ''; fitEditField(input); input.blur(); return; }
 if (event.key !== 'Enter') return;
 event.preventDefault();
 const text = input.value.trim();
 const task = getTask(input.dataset.id);
 if (!text || !task) { input.blur(); return; }
 input.value = '';
 undoSnapshot = snapshot();
 addListItem(task, text);
 save();
 render();
 focusListInput(task.id);
}, true);
document.addEventListener('focusout', event => {
 const input = event.target;
 if (!input.classList || !input.classList.contains('linput')) return;
 const text = input.value.trim();
 const task = getTask(input.dataset.id);
 if (!text || !task) return;
 input.value = '';
 undoSnapshot = snapshot();
 addListItem(task, text);
 save();
 setTimeout(render);
});
// Version C: Backlog-Abschnitt einer Spalte, wie „Zeitnah“ aufgebaut (gleiche Karten), aber einklappbar.
// Karten lassen sich zwischen Zeitnah und Backlog hin und her ziehen (auch auf die zugeklappte Überschrift).
function backlogSectionHtml(bereich, kategorie, count, inner) {
 const key = bereich.id + '|' + kategorie.id;
 return `<details class="blsec zone" data-drop="zone" data-cat="${bereich.id}" data-area="${kategorie.id}" data-bl="1" data-k="${esc(key)}"${openBacklogs.has(key) ? ' open' : ''}>`
  + `<summary class="zlabel">Backlog · ${count}</summary>${inner}</details>`;
}
// Unsichtbarer Streifen zwischen den Karten einer Spalte: neues To-Do ganz oben (eigene Karte) an dieser Stelle.
// Version C: Die Frage aus dem Eingabefeld steht beim Drüberfahren klein neben dem „+“ (insertLabelHtml).
const ROOT_QUESTION = 'Neues To-Do';
// Version C 1.0.34: Am Handy gibt es das Wort „zeitnah“ nicht. Was nicht im Backlog liegt, ist einfach dran.
// wideNarrow(a, b) zeigt a am Desktop und b am Handy (CSS-Klassen .wide/.narrow, Grenze 600px).
const wideNarrow = (wide, narrow) => `<span class="wide">${wide}</span>` + (narrow ? `<span class="narrow">${narrow}</span>` : '');
const BACK_FROM_BACKLOG = wideNarrow('in Zeitnah', 'aus dem Backlog');
const insertLabelHtml = question => `<span aria-hidden="true">+</span><em aria-hidden="true">${esc(question)}</em>`;
// last = Linie unter dem Hinweis einer leeren Liste (Zeitnah, Sammlung): immer sichtbar
function insertRootHtml(bereich, kategorie, afterId, tag = 'div', backlog = false, last = false) {
 return `<${tag} class="insroot${last ? ' last' : ''}"><button class="ins" data-act="insroot" data-cat="${bereich.id}" data-area="${kategorie.id}" data-bl="${backlog ? 1 : 0}" data-after="${afterId || ''}"`
  + ` style="--c:${bereich.color}" aria-label="Hier ein neues To-Do in ${esc(kategorie.name || bereich.name)} anlegen">${insertLabelHtml(ROOT_QUESTION)}</button></${tag}>`;
}
// Kleiner Papierkorb-Knopf für Listenzeilen (Erledigt, Heute geschafft, Danach dran)
function deleteMiniHtml(task) {
 return `<button class="mini del" data-act="del" data-id="${task.id}" aria-label="${esc(task.t)} löschen">${ICON_TRASH}</button>`;
}
// Aufklappbarer Kasten „Erledigt · N“
// 1.1.11: Erledigte To-Dos stehen wie in „Heute“ auf eigenen Karten (das Häkchen ist so sichtbar), mit dem
// Thema ihrer Karte klein darunter; der Text ist durchgestrichen und grau.
// 1.10.1 (Bo): ⋯ vor dem Mülleimer öffnet die Einstellungen (todoActions bzw. cardActions), auch Doppeltipp auf den Text
function doneRowHtml(task, color) {
 const card = cardOf(task);
 const label = card && hasHead(card) && card !== task ? `<small class="hlabel">${esc(card.t)}</small>` : '';
 const menu = `<button class="mini dmenu" data-act="dmenu" data-id="${task.id}" aria-haspopup="dialog" aria-label="${esc(task.t)}: Einstellungen" title="Einstellungen">${ICON_DOTS}</button>`;
 return `<div class="drow dcard" style="--c:${color}">${checkButtonHtml(task, color)}<div class="dtext"><span class="dt" data-act="dren" data-id="${task.id}">${esc(shownTitle(task))}</span>${label}</div>`
  + `${menu}${deleteMiniHtml(task)}</div>`;
}
function doneBoxHtml(tasks, color) {
 if (!tasks.length) return '';
 const rows = tasks.map(task => doneRowHtml(task, color)).join('');
 return `<details class="done"><summary>Erledigt · ${tasks.length}</summary>${rows}</details>`;
}
/* ---------- Version D: Karte mit To-Dos ----------
   Oben ein dicker farbiger Rand, in dem der Fortschritt läuft. Darunter optional der Kopf (Titel ohne Kästchen;
   ein Kästchen erst, wenn keine offenen To-Dos mehr auf der Karte stehen). Dann die offenen To-Dos, das erste
   oben. Hängt ein To-Do am To-Do darüber, verbindet sie eine senkrechte Linie zwischen den Häkchen, und es ist
   ausgegraut, bis das darüber erledigt ist. ⋯ oben rechts: Kopf, Verschieben, Karte löschen.
   „Nur Startklares“ (collapse): ausgegraute To-Dos sind eingeklappt; der Pfeil neben dem Heute-Schalter des
   To-Dos davor klappt sie auf (foldOpen, gilt nur für diese Sitzung). */
const foldOpen = new Set();
// Zeile eines To-Dos. o.up/o.down = Linie nach oben/unten, o.fold = Pfeil zum Aufklappen, o.menu = ⋯ der Karte
// 1.8.5: o.depth = Einrückung (Zweig einer Zusammenführung), o.rails = Linien weiter links, die durch die Zeile laufen:
// [Spalte, 'full' (senkrecht durch), 'tee' (durch, mit kurzer Linie zum eigenen Häkchen), 'corner' (oberster Zweig:
// vom Häkchen nach links und dann nach unten)]
function todoItemHtml(task, color, o = {}) {
 const rails = o.rails || [];
 const cls = `${isWaiting(task) ? ' wait' : ''}${task.done ? ' tdone' : ''}${o.up ? ' lku' : ''}${o.down ? ' lkd' : ''}${o.mirror ? ' mirror' : ''}${o.depth ? ' ind' : ''}${rails.length ? ' rails' : ''}`;
 const railHtml = rails.map(([col, kind]) => `<i class="rl r${kind}" style="--r:${col}" aria-hidden="true"></i>`).join('');
 // In einer Liste unter dem To-Do laufen die Linien senkrecht weiter
 const list = rails.length ? listHtml(task, color).replace(/^<div class="llist"([^>]*)>/, m => m + rails.map(([col]) => `<i class="rl rfull" style="--r:${col}" aria-hidden="true"></i>`).join('')) : listHtml(task, color);
 return `<div class="titem${cls}" data-id="${task.id}" style="--c:${color}${o.depth ? `;--d:${o.depth}` : ''}">${tagLinesHtml(task, 'tagl')}<div class="trow">${railHtml}${o.num || ''}${checkButtonHtml(task, color)}`
  + `<div class="ttext" data-act="rename" data-id="${task.id}"><h3>${titleHtml(task, !!o.fold)}${o.fold || ''}</h3>${o.headLabel || ''}</div>`
  + `${task.done ? '' : todaySwitchHtml(task)}${o.menu || ''}</div>${list}</div>`;
}
/* ---------- 1.7.0: Gespiegelte To-Dos (Abhängigkeiten sichtbar machen) ----------
   Hängt ein To-Do über „Erst freischalten nach …“ an einem anderen To-Do X (auf einer anderen Karte), steht X direkt
   über ihm wie ein ganz normales Kettenglied, mit Linie. Ist X selbst noch ausgegraut (in seiner Kette oder mit
   eigener Abhängigkeit), stehen auch alle noch offenen To-Dos davor dabei, das Erste zuerst.
   1.7.1 (Bo): kein eigenes Aussehen, keine Einrückung. Der Spiegel ist ein normales .titem mit der Klasse .mirror.
   Er ist keine Kopie: dieselbe ID, Abhaken, Heute-Schalter und Bearbeiten (Doppeltipp) wirken auf dasselbe To-Do,
   also an beiden Stellen. Gespeichert wird nichts, der Spiegel entsteht beim Zeichnen aus needs: Datenformat,
   Sicherung und Synchronisation bleiben gleich, Löschen (deleteTask nimmt X aus allen needs) lässt ihn verschwinden.
   Nicht gespiegelt werden die eigene Kettenlinie (aboveId) und To-Dos derselben Karte (die stehen schon da).
   Ziehen geht nur am Original (NO_DRAG), „+“-Linien beim Drüberfahren gibt es am Spiegel nicht (rowSpot). */
// 1.7.7: present = IDs, die in dieser Kette schon dastehen (werden nicht noch einmal gespiegelt). Gespiegelt wird jedes
// offene Vorher-To-Do, das hier nicht schon steht, auch von derselben Karte (im Tagesplan fehlt z. B. ein Glied,
// das nicht für heute geplant ist). Ohne present wie bisher: alles außer der eigenen Karte.
function mirrorIds(task, aboveId, present = null) {
 if (!task || task.done || isCard(task)) return [];
 const ids = [];
 const home = cardOf(task);
 const seen = new Set([task.id]);
 const here = id => present ? present.has(id) : !!home && cardOf(getTask(id)) === home;
 // Tiefensuche über offene needs: erst alles davor, dann das To-Do selbst. seen schützt vor Kreisen
 // (die eigentlich nicht entstehen können, nach einem Abgleich zweier Geräte aber denkbar sind).
 const visit = id => {
  if (seen.has(id) || here(id)) return;
  seen.add(id);
  const other = getTask(id);
  if (!other || other.done || isCard(other)) return;
  openNeeds(other).forEach(visit);
  ids.push(id);
 };
 openNeeds(task).filter(x => x !== aboveId).forEach(visit);
 return ids;
}
// 1.4.0, Desktop: Die „+“-Linien davor/danach/parallel stehen nicht mehr im To-Do, sondern schweben (rowSpot, .rowins).
// 1.1.2: Kein Knopf mehr rechts neben dem Heute-Schalter. Direkt hinter dem Text steht klein und grau ein Pfeil mit
// der Anzahl der eingeklappten Glieder. Einmal auf das To-Do tippen klappt die Kette auf und zu (toggleFoldSoon),
// wie bei einer Liste; doppelt tippen bearbeitet weiter den Text.
const foldButtonHtml = (task, count) => {
 const open = isList(task) ? listChainOpen(task) : foldOpen.has(task.id);
 return ` <span class="fcount${open ? ' fopen' : ''}" data-act="fold" data-id="${task.id}" role="button" tabindex="0" aria-expanded="${open}"`
  + ` aria-label="${open ? 'Folgende To-Dos einklappen' : `${count} folgende${count > 1 ? '' : 's'} To-Do${pluralS(count)} zeigen`}"`
  + ` title="${open ? 'Einklappen' : 'Was danach kommt'}">${ICON_CHEVRON}<small>${count}</small></span>`;
};
// Welche To-Dos stehen sichtbar auf der Karte? Jedes To-Do, das nicht wartet, ist ein „Anker“; wartende hängen
// am Anker darüber und sind mit collapse eingeklappt, solange der Anker nicht aufgeklappt ist.
function visibleTodos(todos, collapse) {
 const followers = new Map();
 const shown = [];
 let anchor = null;
 todos.forEach(task => {
  const waits = isWaiting(task);
  if (!waits || !anchor) {
   anchor = task;
   followers.set(task.id, []);
   shown.push(task);
   return;
  }
  followers.get(anchor.id).push(task);
  if (!collapse || foldOpen.has(anchor.id)) shown.push(task);
 });
 return { shown, followers };
}
// Mehrere To-Dos untereinander, mit Linien zwischen verbundenen Nachbarn
// withHead (nur „Heute“): unter dem To-Do klein der Kopf seiner Karte, beim nächsten To-Do derselben Karte nicht noch einmal
// firstNum (1.7.2, Tagesplan): Positionszahl vor der ersten Zeile
function todoRowsHtml(shown, followers, color, collapse, firstMenu = '', between = null, withHead = false, firstNum = '') {
 /* 1.7.0: Vor jedes To-Do kommen seine gespiegelten Vorher-To-Dos (mirrorIds), als normale Zeilen.
    1.8.5 (Bo): Die Zeilen bilden Bäume. Jede Zeile hängt an der ersten Zeile darunter, die auf sie wartet. Hängt an
    einer Zeile genau eine andere, ist das eine Kette (senkrechte Linie zwischen den Häkchen, gleiche Einrückung).
    Hängen mehrere daran (Zusammenführung), sind diese Zweige leicht eingerückt: Vom Häkchen des wartenden To-Dos
    geht eine Linie senkrecht nach oben, von jedem Zweigende eine kurze Linie nach links an diese Linie.
    Gespiegelt wird pro Baum (auf der Karte: was am selben Ende hängt; im Tagesplan: die ganze Karte), nichts doppelt. */
 const rootOf = task => {
  let t = task;
  const seen = new Set([t]);
  for (let next = chainNext(t); next && !next.done && !seen.has(next); next = chainNext(t)) { seen.add(next); t = next; }
  return t.id;
 };
 const groups = new Map();
 const rows = [];
 shown.forEach((task, i) => {
  const key = withHead ? 'plan' : rootOf(task);
  if (!groups.has(key)) groups.set(key, new Set());
  const present = groups.get(key);
  mirrorIds(task, null, present).forEach(id => { rows.push({ task: getTask(id), mirror: true, key }); present.add(id); });
  rows.push({ task, i, key });
  present.add(task.id);
 });
 // Baum: jede Zeile hängt an der ersten Zeile darunter (im selben Baum), die auf sie wartet
 rows.forEach((row, j) => {
  row.kids = [];
  row.up = rows.slice(j + 1).find(r => r.key === row.key && openNeeds(r.task).includes(row.task.id)) || null;
 });
 rows.forEach(row => { if (row.up) row.up.kids.push(row); });
 const order = [];
 const emit = (row, depth) => {
  row.depth = depth;
  row.kids.forEach(kid => emit(kid, row.kids.length > 1 ? depth + 1 : depth));
  order.push(row);
 };
 rows.filter(row => !row.up).forEach(row => emit(row, 0));
 order.forEach(row => { row.rails = []; });
 order.forEach((row, j) => {
  if (row.kids.length < 2) return;
  const first = order.indexOf(row.kids[0]);
  for (let k = first; k < j; k++) {
   const kind = k === first ? 'corner' : row.kids.includes(order[k]) ? 'tee' : 'full';
   order[k].rails.push([row.depth, kind]);
  }
 });
 return order.map((row, j) => {
  const { task } = row;
  const prev = order[j - 1] && order[j - 1].task;
  const count = !row.mirror && collapse && followers.has(task.id) ? followers.get(task.id).length : 0;
  // „+“ zwischen den To-Dos (Desktop): vor jedem eigenen To-Do samt seinen Spiegeln, nicht mitten hinein
  const lastOwn = order.slice(0, j).reverse().find(r => !r.mirror);
  const gap = between && !(prev && order[j - 1].mirror) ? between(lastOwn && lastOwn.task) : '';
  return gap + todoItemHtml(task, row.mirror ? colorOf(task) : color, {
   up: row.kids.length > 0,
   down: !!row.up && row.up.kids.length === 1,
   depth: row.depth,
   rails: row.rails,
   mirror: row.mirror,
   fold: count ? foldButtonHtml(task, count) : '',
   menu: row.i === 0 ? firstMenu : '',
   num: j === 0 ? firstNum : '',
   headLabel: withHead ? headLabelHtml(task, prev) : ''
  });
 }).join('') + (between && shown.length ? between(order.filter(r => !r.mirror).at(-1).task) : '');
}
// 1.1.1: „Heute“ zeigt unter dem To-Do ganz klein, in der Farbe des Bereichs, den Kopf seiner Karte (falls es einen gibt)
function headLabelHtml(task, above) {
 const card = cardOf(task);
 if (!card || !hasHead(card) || (above && cardOf(above) === card)) return '';
 return `<small class="hlabel">${esc(card.t)}</small>`;
}
function todoCardHtml(card, color, { collapse = false } = {}) {
 const all = todosOf(card);
 const open = all.filter(t => !t.done);
 const doneCount = all.length - open.length;
 const pct = all.length ? Math.round(doneCount / all.length * 100) : (card.done ? 100 : 0);
 const theme = isTheme(card);
 // 1.7.5: Themenkarte „Liste: …“: vorn im Kopf der Fortschrittsring (ein Strich pro To-Do der Karte) statt Kästchen.
 // Abhaken lässt er sich erst, wenn nichts mehr offen ist (wie das Kästchen sonst).
 const listHead = theme && isList(card) && !card.done;
 const headCheck = listHead && !isRepeating(card) ? listRingHtml(card, color, all.length, doneCount, !open.length)
  : !open.length ? checkButtonHtml(card, color) : isRepeating(card) ? repeatMarkHtml(card, color) : '';
 // 1.1.12: Kein Kartenmenü mehr. Leerer Kopf: grauer Platzhalter „Kartenthema“ mit Cursor, ein Tipp benennt ihn.
 const title = hasHead(card)
  ? `<span class="t" data-act="hren" data-id="${card.id}" tabindex="0" role="button" title="Doppelt tippen: Kopf bearbeiten">${esc(shownTitle(card))}</span>`
  : `<span class="t tph" data-act="hren" data-id="${card.id}" tabindex="0" role="button" aria-label="Kartenthema eingeben">Kartenthema</span>`
  // 1.4.3, Desktop: Ein leerer Kopf ist gleich ein offenes Textfeld (ein Klick, tippen, Enter = Kartentitel)
  + `<input class="hin" data-id="${card.id}" placeholder="Kartenthema" autocomplete="off" enterkeyhint="done" aria-label="Kartenthema eingeben">`;
 // 1.9.0: Themenkarten lassen sich mit dem Pfeil am rechten Rand des Kopfs einklappen (card.closed, fehlt = offen;
 // wird wie alle Felder auf andere Geräte mitgenommen). Zugeklappt zeigt der Chip erledigt/alle vor dem Pfeil.
 const closed = theme && !!card.closed;
 const fold = theme
  ? `<button type="button" class="lchip cfold${closed ? '' : ' lopen'}" data-act="cfold" data-id="${card.id}" aria-expanded="${!closed}"`
   + ` aria-label="Karte ${esc(shownTitle(card) || 'ohne Thema')} ${closed ? 'aufklappen' : 'zuklappen'}" title="${closed ? 'Karte aufklappen' : 'Karte zuklappen'}">`
   // 1.12.0 (Bo): Neben dem Pfeil steht nur, wie viele To-Dos noch offen sind (nichts, wenn alles erledigt ist)
   + `${closed && open.length ? `<small class="lcount" aria-label="${open.length} offen">${open.length}</small>` : ''}${ICON_CHEVRON}</button>`
  : '';
 const head = theme
  ? `<div class="chd">${headCheck}<h3 class="ht">${title}</h3>${card.done ? '' : todaySwitchHtml(card)}${fold}</div>`
  : '';
 const { shown, followers } = closed ? { shown: [], followers: new Map() } : visibleTodos(open, collapse);
 // Desktop: „+“ zwischen den To-Dos beim Drüberfahren (am Handy ausgeblendet)
 const between = above => `<button class="ins tins" data-act="tins" data-card="${card.id}" data-after="${above ? above.id : ''}" style="--c:${color}"`
  + ` aria-label="Hier ein To-Do einfügen">${insertLabelHtml('To-Do')}</button>`;
 const rows = todoRowsHtml(shown, followers, color, collapse, '', between);
 return `<article class="card tc${theme ? ' hashead' : ''}${theme && !hasHead(card) ? ' nohead' : ''}${closed ? ' cclosed' : ''}${card.important && !card.done ? ' cimp' : ''}" data-id="${card.id}" style="--c:${color}">${theme ? tagLinesHtml(card, 'ctagl') : ''}`
  // 1.1.7: Fortschrittslinie nur bei Karten mit Themenkopf, zwischen Kopf und To-Dos
  + (theme ? `${head}<div class="cprog" aria-hidden="true"><i style="width:${pct}%"></i></div>` : '') + `<div class="tlist">${rows}</div></article>`;
}
// Eine Kategorie-Spalte (gleich für Übersicht und „Nur Startklares“): Zeitnah, Backlog und Erledigt.
// Die Sammlung hat kein Zeitnah und Backlog.
function cardColumnHtml(bereich, kategorie) {
 const collapse = state.view === 'jetzt';
 const here = card => isIn(card, bereich.id, kategorie.id);
 // 1.7.2: Karten mit einem wichtigen offenen To-Do stehen ganz oben (in Zeitnah, Backlog und Sammlung)
 const shownCards = allCards().filter(c => here(c) && !c.done && (isTheme(c) || openTodosOf(c).length)).sort(byImportantThenPrio);
 const doneItems = [
  ...allTasks().filter(t => t.done && cardOf(t) && here(cardOf(t))),
  ...allCards().filter(c => here(c) && c.done)
 ].sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
 const cardsHtml = (cards, bl) => insertRootHtml(bereich, kategorie, '', 'div', bl)
  + cards.map(c => todoCardHtml(c, bereich.color, { collapse }) + insertRootHtml(bereich, kategorie, c.id, 'div', bl)).join('');
 if (kategorie.inbox) {
  const dropTarget = `data-drop="zone" data-cat="${bereich.id}" data-area="${kategorie.id}" data-bl="0"`;
  const empty = shownCards.length ? '' : `<div class="empty" style="--c:${bereich.color}">Jetzt notieren, später sortieren!</div>`;
  return `<div class="list zone sammlung" ${dropTarget}>${cardsHtml(shownCards, false)}${empty}</div>${colNewHtml(bereich, kategorie)}${doneBoxHtml(doneItems, bereich.color)}`;
 }
 const regular = shownCards.filter(c => c.regel);
 const soon = shownCards.filter(c => !c.backlog && !c.regel);
 const backlog = shownCards.filter(c => c.backlog && !c.regel);
 const dropTarget = `data-drop="zone" data-cat="${bereich.id}" data-area="${kategorie.id}"`;
 const emptyText = backlog.length || regular.length ? `Gerade nichts ${wideNarrow('zeitnah', 'dran')}.` : `Noch nichts in ${esc(kategorie.name || bereich.name)}.`;
 const soonHtml = soon.length ? cardsHtml(soon, false)
  : insertRootHtml(bereich, kategorie, '') + `<div class="empty" style="--c:${bereich.color}">${emptyText}</div>`;
 const backlogHtml = `<div class="list">${backlog.length ? cardsHtml(backlog, true)
  : insertRootHtml(bereich, kategorie, '', 'div', true) + `<div class="empty" style="--c:${bereich.color}">Leer. Zieh To-Dos hierher, die gerade nicht dran sind.</div>`}</div>`;
 // 1.11.0 (Bo): „Regelmäßig“ über dem Backlog, nur wenn es dort etwas gibt (siehe sortRegular)
 const regularHtml = regular.length ? `<p class="zlabel zreg">Regelmäßig · ${regular.length}</p>`
  + `<div class="list zone regsec" ${dropTarget} data-bl="0">${regular.map(c => todoCardHtml(c, bereich.color, { collapse })).join('')}</div>` : '';
 return `<p class="zlabel zsoon">Zeitnah</p><div class="list zone" ${dropTarget} data-bl="0">${soonHtml}</div>${colNewHtml(bereich, kategorie)}
 ${regularHtml}${backlogSectionHtml(bereich, kategorie, backlog.length, backlogHtml)}${doneBoxHtml(doneItems, bereich.color)}`;
}
// 1.3.0, Desktop: Am Ende jeder Spalte ein Eingabefeld „+ Neues To-Do“. Enter legt eine neue Karte unten in der
// Spalte an (Zeitnah bzw. Sammlung), das Feld bleibt für das nächste offen. Am Handy ausgeblendet (CSS).
// 1.4.0: Das ganze Feld ist ein <label>: Ein Klick auch auf das „+“ setzt den Cursor hinein. Beim Tippen weicht das
// „+“ links einem Haken rechts (der macht dasselbe wie Enter), wie bei der Schnelleingabe.
function colNewHtml(bereich, kategorie) {
 return `<label class="colnew" style="--c:${bereich.color}">${kindButtonHtml('cnplus', `col:${bereich.id}|${kategorie.id}`)}`
  + `<input class="colnewin" data-cat="${bereich.id}" data-area="${kategorie.id}" placeholder="Neues To-Do" autocomplete="off" enterkeyhint="done"`
  + ` aria-label="Neues To-Do in ${esc(kategorie.name || bereich.name)}">`
  + `<button type="button" class="cnok" data-act="cnok" aria-label="Eintragen">${ICON_CHECK_SMALL}</button></label>`;
}
// 1.7.2: Reihenfolge der Karten im Tagesplan. entries = [[To-Do, wartet], …]. Sortiert nach todayOrder (gleiche
// Zahl, z. B. über den Schalter am Themenkopf: in Kartenreihenfolge). Danach bekommen die To-Dos einer Themenkarte
// an einem Tag ihre Plätze in Kartenreihenfolge, damit Umsortieren auf der Karte auch im Tagesplan gilt.
function dayPlanOrder(entries) {
 const sorted = entries.slice().sort(([a], [b]) => (a.todayOrder ?? 1e12) - (b.todayOrder ?? 1e12)
  || (a.in && a.in === b.in ? byOrd(a, b) : byPrio(a, b)) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
 const groups = new Map();
 sorted.forEach((entry, i) => {
  const [task] = entry;
  if (!task.in) return;
  const key = shownDayOf(task) + '|' + task.in;
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(i);
 });
 const result = sorted.slice();
 groups.forEach(slots => {
  if (slots.length < 2) return;
  const inCardOrder = slots.map(i => sorted[i]).sort(([a], [b]) => byOrd(a, b));
  slots.forEach((slot, k) => { result[slot] = inCardOrder[k]; });
 });
 return result;
}
// Tab „Heute“: To-Dos, mit denen man anfangen kann, als Karten (ziehbar). Was in derselben Kette danach wartet
// (und auch in „Heute“ steht), hängt eingeklappt darunter; der Pfeil neben dem Heute-Schalter klappt es auf.
function heuteViewHtml() {
 const today = allTasks().filter(t => t.today && !t.done);
 // 1.1.9: To-Dos derselben Karte stehen in der Reihenfolge der Karte (seit 1.7.2 über dayPlanOrder, ohne Zwang,
 // direkt beieinander zu stehen)
 const multi = isMultiDay();
 // 1.7.7: Eine Kette ist im Tagesplan eine Karte mit einer Positionszahl. Jedes To-Do hängt unter dem obersten
 // To-Do seiner Kette, das (am selben Tag) im Tagesplan steht, auch wenn dieses selbst noch wartet (hwait).
 // Bis 1.7.6 hingen To-Dos nur unter freien To-Dos; zwei wartende Glieder derselben Kette waren zwei Karten.
 const inPlan = new Set(today.map(t => t.id));
 // 1.8.5 (Bo): Wartet ein To-Do auf mehrere Zweige (Zusammenführung), hängt es unter dem Zweig, der im Plan am
 // spätesten dran ist (höchste Position). Es kommt erst dran, wenn alle Zweige erledigt sind, und rückt nie auf die
 // Position eines Zweigs vor, solange ein anderer noch offen ist (siehe passDayPosition).
 const tops = new Map();
 const topOf = (task, day, seen) => {
  // oberstes To-Do im Plan (am Tag day) auf dem Weg von task nach oben, task selbst eingeschlossen
  const key = task.id + '|' + day;
  if (tops.has(key)) return tops.get(key);
  if (seen.has(task.id)) return null;
  seen.add(task.id);
  const above = headAbove(task, day, seen);
  const top = above || (inPlan.has(task.id) && (!multi || shownDayOf(task) === day) ? task : null);
  seen.delete(task.id);
  tops.set(key, top);
  return top;
 };
 const headAbove = (task, day, seen) => openNeeds(task).map(getTask).filter(Boolean)
  .map(prev => topOf(prev, day, seen)).filter(Boolean)
  .reduce((best, top) => !best || (top.todayOrder ?? -1) > (best.todayOrder ?? -1) ? top : best, null);
 const chainHead = task => task.ready === 'yes' ? null : headAbove(task, shownDayOf(task), new Set([task.id]));
 const heads = new Map(today.map(t => [t.id, chainHead(t)]));
 const entries = today.filter(t => !heads.get(t.id));
 const followers = new Map(entries.map(t => [t.id, []]));
 today.forEach(t => { const head = heads.get(t.id); if (head) followers.get(head.id).push(t); });
 const free = entries.filter(t => !isWaiting(t));
 const orphans = entries.filter(isWaiting);
 const doneToday = allTasks().filter(t => t.today && t.done && t.doneAt >= dayStart()).sort((a, b) => b.doneAt - a.doneAt);
 const date = new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
 // 1.7.2: Einstellung „Reihenfolge“ (state.heuteNumbers): Positionszahl vor jeder Karte, je Tag ab 1
 const numbers = state.heuteNumbers === true;
 const dayCard = (task, waiting, n) => {
  const color = colorOf(task);
  const after = followers.get(task.id).sort(byOrd);
  const shown = [task, ...(foldOpen.has(task.id) ? after : [])];
  const fol = new Map([[task.id, after]]);
  const num = numbers && n ? `<span class="hnum" aria-label="Position ${n}">${n}</span>` : '';
  // 1.12.0 (Bo): Mehrtagesplanung: alles, was für einen späteren Tag geplant ist, hat einen gestrichelten Rand (.dlater)
  const later = multi && shownDayOf(task) > todayKey();
  return `<article class="card tc hc${waiting ? ' hwait' : ''}${num ? ' hasnum' : ''}${later ? ' dlater' : ''}" data-id="${task.id}" style="--c:${color}">`
   + `<button class="cgrip" data-act="grip" data-id="${task.id}" aria-label="${esc(task.t)} verschieben (Pfeiltasten hoch/runter)">${ICON_GRIP}</button>`
   + `<div class="tlist">${todoRowsHtml(shown, fol, color, true, '', null, true, num)}</div></article>`;
 };
 const emptyText = orphans.length ? 'Gerade ist nichts frei.' : `Noch nichts für heute.<br>Schalte ${wideNarrow('den „Planungsmodus“', '„Planen“')} an und dann bei einem To-Do den Schalter.`;
 // 1.7.2: Innerhalb eines Tages gilt die eigene Reihenfolge des Tagesplans (todayOrder), auch für Wartende (hwait).
 // So bleibt eine Karte genau dort, wo man sie hingezogen hat, auch zwischen To-Dos anderer Themenkarten.
 // To-Dos derselben Themenkarte am selben Tag behalten dabei die Reihenfolge der Karte: Sie tauschen nur
 // untereinander die Plätze, die sie im Tagesplan belegen (umgekehrte Kopplung zu saveDayOrder, siehe 1.1.9).
 const cards = dayPlanOrder([...free.map(t => [t, false]), ...orphans.map(t => [t, true])]);
 // 1.6.0: Bei Mehrtagesplanung eine Spalte pro Tag des Zeitraums (auch leere Tage), dazu Tage außerhalb des
 // Zeitraums, für die noch etwas geplant ist (z. B. nach dem Umstellen des Zeitraums). Karten lassen sich
 // zwischen den Spalten ziehen (dragDayCard → saveDayOrder setzt den Tag).
 const days = [...new Set([...(multi ? planWindow() : []), ...cards.map(([t]) => shownDayOf(t))])].sort();
 const sectioned = !multi && (days.length > 1 || (days.length === 1 && days[0] !== todayKey()));
 const sectionTitle = key => {
  const date = dateOfKey(key);
  const label = dayLabel(key);
  const weekday = date.toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '');
  return label === 'Heute' || label === 'Morgen' ? `${label} · ${weekday} ${date.getDate()}.${date.getMonth() + 1}.` : label;
 };
 // 1.10.1 (Bo): Wiederholte To-Dos stehen bei Mehrtagesplanung an jedem späteren Tag des Zeitraums, an dem sie dran
 // sind. In den Plan kommen sie wie bisher erst an dem Tag selbst (applyRepeats). Wer es für diesen Tag schon von Hand
 // eingeplant hat, sieht nur die echte Karte.
 // 1.12.0 (Bo): Sie sehen aus wie die anderen Karten späterer Tage (gestrichelt, .dlater), mit Tagesschalter. Ihn
 // ausschalten = an diesem Tag nicht von selbst einplanen (task.repSkip), die Karte bleibt blass stehen (.rskip),
 // einschalten = doch. Wiederholte Themenkarten stehen dort mit allen To-Dos, die an dem Tag mitkämen.
 const repeating = multi ? [...allTasks(), ...allCards()].filter(isRepeating) : [];
 const dueCards = key => repeating.filter(t => isCard(t) && isDueOn(t.rep, key));
 const repeatsOn = key => {
  if (key <= todayKey() || !planWindow().includes(key)) return [];
  const cardsDue = new Set(dueCards(key));
  return repeating.filter(t => isDueOn(t.rep, key) && !(t.today && !t.done && shownDayOf(t) === key)
   && !(!isCard(t) && cardsDue.has(cardOf(t))));
 };
 const repeatCard = (task, key) => {
  const color = colorOf(task);
  const skipped = (task.repSkip || []).includes(key);
  // 1.12.1 (Bo): Heute abgehakt gilt nur für heute. An einem späteren fälligen Tag steht die Wiederholung offen da
  // (gezeichnet wird eine offene Kopie, gespeichert bleibt das echte To-Do abgehakt).
  const fresh = t => t.done && isRepeating(t) && isDueOn(t.rep, key) ? { ...t, done: false, doneAt: null } : t;
  const rows = (isCard(task) ? todosOf(task).filter(t => !t.done || isRepeating(t)) : [task]).map(fresh);
  previewDay = { key, id: task.id, on: !skipped };
  let html;
  try {
   html = rows.map((t, i) => todoItemHtml(t, color, { headLabel: i === 0 && !isCard(task) ? headLabelHtml(t, null) : '' })).join('');
   if (isCard(task)) {
    // Kopf der Karte als eigene Zeile (mit Pfeilen und Schalter für die ganze Karte), darunter ihre To-Dos
    html = `<div class="titem rhead" data-id="${task.id}" style="--c:${color}"><div class="trow">${repeatMarkHtml(task, color)}`
     + `<div class="ttext"><h3><span class="t" data-act="dren" data-id="${task.id}" title="Doppelt tippen: Einstellungen">${esc(shownTitle(task) || cardLabel(task))}</span></h3>`
     + `<small class="hlabel">Themenkarte · ${esc(repText(task.rep))}</small></div>${todaySwitchHtml(task)}</div></div>` + html;
   }
  } finally { previewDay = null; }
  return `<article class="tc hc rnext dlater${skipped ? ' rskip' : ''}" data-id="${task.id}" style="--c:${color}" aria-label="Wiederholt sich: ${esc(shownTitle(task) || cardLabel(task))}">`
   + `<div class="tlist">${html}</div></article>`;
 };
 // 1.14.1 (Bo): Bei mehreren Tagen steht „Heute geschafft“ ganz unten in der Heute-Spalte (scrollt mit ihr), damit
 // die Spalten so hoch wie möglich sein können. Mit nur einem Tag wie bisher unter der Liste.
 const doneHtml = doneToday.length
  ? `<details class="done"><summary>Heute geschafft · ${doneToday.length}</summary>`
   + doneToday.map(t => doneRowHtml(t, colorOf(t))).join('')
   + '</details>'
  : '';
 const columnHtml = key => {
  const date = dateOfKey(key);
  const inDay = cards.filter(([t]) => shownDayOf(t) === key);
  const repeats = repeatsOn(key);
  const count = inDay.length + repeats.length;
  const label = dayLabel(key);
  const long = date.toLocaleDateString('de-DE', { weekday: 'long' });
  const title = label === 'Heute' || label === 'Morgen' ? label : long;
  const outside = !planWindow().includes(key);
  return `<section class="dcol${key === todayKey() ? ' dnow' : ''}${outside ? ' dout' : ''}" data-day="${key}" aria-label="${esc(title)}, ${date.getDate()}.${date.getMonth() + 1}.">`
   + `<h3 class="dchd"><b>${esc(title)}</b><small>${date.getDate()}.${date.getMonth() + 1}.</small>`
   + `<span class="dcount" aria-label="${count} geplant">${count || ''}</span></h3>`
   + `<div class="dcards" data-day="${key}">${inDay.map(([t, waiting], i) => dayCard(t, waiting, i + 1)).join('')}${repeats.map(t => repeatCard(t, key)).join('')}`
   + `<p class="dempty">${outside ? 'Liegt außerhalb des Zeitraums' : 'Nichts geplant'}</p>${key === todayKey() ? doneHtml : ''}</div>${dayNewHtml(key, title)}</section>`;
 };
 const freeHtml = multi ? days.map(columnHtml).join('')
  : !cards.length ? `<div class="empty">${emptyText}</div>`
  : !sectioned ? cards.map(([t, waiting], i) => dayCard(t, waiting, i + 1)).join('')
  : days.map(key => `<p class="dsec">${esc(sectionTitle(key))}</p>`
   + cards.filter(([t]) => shownDayOf(t) === key).map(([t, waiting], i) => dayCard(t, waiting, i + 1)).join('')).join('');
 // 1.1.7: Statt des Schalters „Jeden Tag leeren“ ein kleines ⋯ (ohne Kreis) mit dem Punkt „Morgens leeren“
 // 1.5.0: Das ⋯ öffnet die Einstellungen von „Heute“ (heuteSettingsDialog), kein kleines Menü mehr
 const dayMenu = `<button class="daymenu" data-act="daymenu" aria-haspopup="dialog" aria-label="Tagesplan: Einstellungen" title="Einstellungen">${ICON_DOTS}</button>`;
 // 1.1.6, Handy: Oben ein grauer Kopf wie der Bereichskopf mit Tag und Datum und „Planen“, darunter die Modi.
 // Am Desktop bleibt die alte Zeile (.dayhead); am Handy steht dort nur noch „Jeden Tag leeren“.
 // 1.6.3: Bei Mehrtagesplanung steht im Kopf der Zeitraum (heuteRangeHtml), sonst das heutige Datum
 const headText = multi ? heuteRangeHtml() : date;
 const dayview = `<div class="dayview" style="--c:${GRAY}"><div class="cathead dayhd"><span class="cname">${headText}</span>${dayMenu}</div></div>`;
 return `${dayview}<section class="col daywrap${multi ? ' multi' : ''}" style="--c:${GRAY}"><div class="dayhead"><p>${headText}</p>${dayMenu}</div>
 <div class="list${multi ? ' daycols' : ''}" id="daylist">${freeHtml}</div>
 ${multi ? '' : doneHtml}</section>`;
}
// 1.13.0 (Bo), Desktop: Unter jeder Tagesspalte ein eigenes Eingabefeld, wie „+ Neues To-Do“ in den Spalten der
// Übersicht (colNewHtml). Was man dort einträgt, steht für genau diesen Tag im Tagesplan (dayNewAdd). Am Handy
// ausgeblendet (CSS), dort schreibt die Schnelleingabe unten in den Tag, der gerade zu sehen ist (shownPlanDay).
function dayNewHtml(key, title) {
 return `<label class="colnew daynew" style="--c:${GRAY}">${kindButtonHtml('cnplus', 'day:' + key)}`
  + `<input class="daynewin" data-day="${key}" placeholder="Neues To-Do" autocomplete="off" enterkeyhint="done"`
  + ` aria-label="Neues To-Do im Tagesplan für ${esc(title)}">`
  + `<button type="button" class="cnok" data-act="dnok" aria-label="Eintragen">${ICON_CHECK_SMALL}</button></label>`;
}
// 1.6.3: Zeitraum des Tagesplans für den Kopf, vom ersten bis zum letzten Tag des Planungszeitraums.
// Lang (breite Fenster): „Samstag, 6. bis Montag, 8. Dezember“. Kurz (Handy, passt in den Kopf): „Sa 6. – Mo 8.12.“.
// Beide stehen im HTML, CSS zeigt je nach Breite eine davon (.rlong / .rshort).
function heuteRangeText(keys = planWindow()) {
 const from = dateOfKey(keys[0]);
 const to = dateOfKey(keys[keys.length - 1]);
 const weekday = (date, style) => date.toLocaleDateString('de-DE', { weekday: style }).replace('.', '');
 const month = date => date.toLocaleDateString('de-DE', { month: 'long' });
 if (keys.length === 1) {
  return { long: `${weekday(from, 'long')}, ${from.getDate()}. ${month(from)}`, short: `${weekday(from, 'short')} ${from.getDate()}.${from.getMonth() + 1}.` };
 }
 const sameMonth = from.getMonth() === to.getMonth() && from.getFullYear() === to.getFullYear();
 const long = `${weekday(from, 'long')}, ${from.getDate()}.${sameMonth ? '' : ` ${month(from)}`} bis ${weekday(to, 'long')}, ${to.getDate()}. ${month(to)}`;
 const short = `${weekday(from, 'short')} ${from.getDate()}.${sameMonth ? '' : `${from.getMonth() + 1}.`} – ${weekday(to, 'short')} ${to.getDate()}.${to.getMonth() + 1}.`;
 return { long, short };
}
function heuteRangeHtml() {
 const { long, short } = heuteRangeText();
 return `<span class="rlong">${esc(long)}</span><span class="rshort" aria-hidden="true">${esc(short)}</span>`;
}
// „3 zeitnah · 2 im Backlog“ für die Leiste eines Bereichs
function bereichCountsText(bereich) {
 const open = allTasks().filter(t => !t.done && isIn(t, bereich.id));
 const soon = open.filter(t => !t.backlog).length;
 const inBacklog = open.length - soon;
 // &nbsp; = geschütztes Leerzeichen: „2 im Backlog“ bricht auf dem Handy nicht mitten durch
 return `${soon}&nbsp;zeitnah${inBacklog ? ` · ${inBacklog}&nbsp;im&nbsp;Backlog` : ''}`;
}
// Bereich zugeklappt: eine Leiste
function bereichBarHtml(bereich) {
 return `<button class="catbar" data-act="opencat" data-cat="${bereich.id}" data-drop="cat" style="--c:${bereich.color}" aria-expanded="false">`
  + `<span class="cball" aria-hidden="true">${ICON_CHEVRON}</span><b>${esc(bereich.name)}</b><small>${bereichCountsText(bereich)}</small>${ICON_CHEVRON}</button>`;
}
// 1.1.4: Schalter „Planen“ im Kopf eines aufgeklappten Bereichs (und oben in „Heute“), dort, wo bis 1.1.3
// „Nur Startklares“ stand (das ist jetzt ein eigener Modus oben). An = hinter allen To-Dos und Kartenköpfen
// stehen die Heute-Schalter. Aus = keine Heute-Schalter. Gilt überall gleich, gemerkt nur auf diesem Gerät.
function planenSwitchHtml(color) {
 const on = !!state.planen;
 return `<button class="mswitch planen" role="switch" aria-checked="${on}" data-act="planen" style="--c:${color}"`
  + ` title="${on ? 'Fertig mit Planen: Schalter ausblenden' : 'Schalter einblenden, um To-Dos für heute einzuplanen'}"><span>${wideNarrow('Planungsmodus', 'Planen')}</span><i></i></button>`;
}
// 1.8.9, Handy: Filtersymbol im Bereichskopf rechts neben „Planen“. Es blendet die Zeile „Alles / Nur Startklares“
// unter dem Kopf ein und aus (gemerkt nur auf diesem Gerät, FILTER_ROW_KEY). Ist „Nur Startklares“ an, während die
// Zeile zu ist, zeigt ein Punkt am Symbol, dass gefiltert wird.
const FILTER_ROW_KEY = 'powerliste-filterzeile';
let filterRow = false;
try { filterRow = localStorage.getItem(FILTER_ROW_KEY) === '1'; } catch (e) {}
function toggleFilterRow() {
 filterRow = !filterRow;
 try { localStorage.setItem(FILTER_ROW_KEY, filterRow ? '1' : '0'); } catch (e) {}
 render();
 document.querySelector('.mfbtn')?.focus();
}
const ICON_FILTER = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16l-6.2 7.4V18l-3.6 2v-7.6z"/></svg>';
function filterButtonHtml() {
 const filtered = state.view === 'jetzt';
 return `<button class="iconbtn mfbtn${filtered ? ' filtered' : ''}" data-act="filter" aria-pressed="${filterRow}" aria-label="Filter ${filterRow ? 'ausblenden' : 'einblenden'}"`
  + ` title="${filtered ? 'Gefiltert: nur Startklares. ' : ''}Tippen: Filter ${filterRow ? 'ausblenden' : 'einblenden'}">${ICON_FILTER}</button>`;
}
// 1.1.5, Handy: die drei Modi unter dem Bereichskopf (und ab 1.1.6 unter dem Tageskopf in „Heute“)
// 1.1.8 (Variante A): Oben wechselt man nur noch zwischen Übersicht und Heute. „Startklares“ ist ein Filter der
// Übersicht unter dem Bereichskopf: Alles / Nur Startklares.
function modesHtml() {
 return `<div class="mfilter" role="group" aria-label="Filter">`
  + [['baum', 'Alles'], ['jetzt', 'Nur Startklares']]
   .map(([v, label]) => `<button data-view="${v}" aria-pressed="${state.view === v}">${label}</button>`).join('') + `</div>`;
}
// Bereich aufgeklappt: Kopf, Kategorie-Navigation (kleine Knöpfe) und die Spalten nebeneinander
function bereichOpenHtml(bereich, primary = true) {
 const name = esc(bereich.name);
 const editButton = bereich.id
  // 1.6.0: Kein Stift mehr. Doppeltipp auf den Namen = Bearbeitungsmodus mit ⋯ (Overlay) und Mülleimer.
  ? '' : '';
 // Handy (Version C 1.0.40): Der farbige Kreis links trägt den Pfeil und klappt den Bereich zu.
 // Daneben Name und „Planen“. 1.6.0: Doppeltipp auf den Namen = Bearbeitungsmodus (Textfeld, ⋯, Mülleimer).
 const editing = false;
 const mobileTitle = !bereich.id ? ''
  : `<div class="ctm"><button class="cdot" data-act="opencat" data-cat="${bereich.id}" aria-expanded="true" aria-label="Bereich ${name} zuklappen" title="Zuklappen"><i>${ICON_CHEVRON}</i></button>`
   + `<span class="cname" title="Doppelt tippen: umbenennen">${name}</span></div>`;
 const head = `<div class="cathead${editing ? ' editing' : ''}"><button class="ct${bereich.id ? '' : ' keep'}" data-act="opencat" data-cat="${bereich.id}" aria-expanded="true" title="Zuklappen">`
  + `<i></i>${name} <small>${bereichCountsText(bereich)}</small></button>${mobileTitle}${editing ? '' : planenSwitchHtml(bereich.color) + filterButtonHtml() + editButton}`
  // Version C: Pfeil zum Auf- und Zuklappen ganz rechts außen
  + (editing ? '' : `<button class="iconbtn cattog" data-act="opencat" data-cat="${bereich.id}" aria-expanded="true" aria-label="Bereich ${name} zuklappen" title="Zuklappen">${ICON_CHEVRON}</button>`) + `</div>`;
 const tabs = bereich.id
  ? `<nav class="subtabs" aria-label="Kategorien von ${name}">`
   + bereich.subs.map(k => {
    const i = columnsOf(bereich).indexOf(k);
    const eye = k.inbox
     ? `<span class="eye" data-act="eye" data-id="${bereich.id}" data-s="${k.id}" role="button" tabindex="0" aria-label="${esc(k.name)} ${k.hidden ? 'einblenden' : 'ausblenden'}" title="${k.hidden ? 'Einblenden' : 'Ausblenden'}">${k.hidden ? ICON_EYE_OFF : ICON_EYE}</span>`
     : '';
    if (k.hidden) return `<button class="tab off" data-act="eye" data-id="${bereich.id}" data-s="${k.id}" style="--c:${bereich.color}" aria-label="${esc(k.name)} einblenden">${katLabelHtml(k)}${eye}</button>`;
    return `<button class="tab" data-act="gocol" data-i="${i}" data-drop="zone" data-cat="${bereich.id}" data-area="${k.id}"`
     + ` style="--c:${bereich.color}" aria-current="${currentPlace() === bereich.id + '|' + k.id}">${katLabelHtml(k)}${eye}</button>`;
   }).join('')
   + `<button class="tab new" data-act="newsub" data-id="${bereich.id}">+ Kategorie</button></nav>`
  : '';
 // Handy: statt der Kategorie-Knöpfe dezente Pfeile links und rechts neben den Spalten.
 // Kurz tippen = eine Spalte weiter, lange drücken = Menü mit allen Kategorien (siehe openKatMenu).
 const arrow = (dir, label) => bereich.id
  ? `<button class="colarrow ${dir > 0 ? 'next' : 'prev'}" data-act="colstep" data-d="${dir}" data-id="${bereich.id}" aria-haspopup="menu"`
   + ` aria-label="${label} (lange drücken: alle Kategorien)" title="${label} · lange drücken: alle Kategorien">${ICON_CHEVRON}</button>`
  : '';
 const columns = columnsOf(bereich).map(kategorie => {
  // Griff zum Umsortieren der Spalten, nur wenn es mehr als eine Spalte gibt
  const columnGrip = columnsOf(bereich).length > 1
   ? `<button class="colgrip" data-cat="${bereich.id}" data-s="${kategorie.id}" aria-label="Kategorie ${esc(kategorie.name)} verschieben, mit Pfeil links oder rechts">${ICON_GRIP}</button>`
   : '';
  // 1.0.41: Das Auge oben in der Sammlung (1.0.38) ist wieder weg. Am Handy ist die Sammlung immer zu sehen.
  const hideEye = '';
  const columnHead = bereich.subs.length
   ? `<div class="colhead">${columnGrip}<h2 style="--c:${bereich.color}">${katLabelHtml(kategorie)}</h2>${hideEye}</div>`
   : '';
  const content = cardColumnHtml(bereich, kategorie);
  return `<section class="col${kategorie.inbox ? ' colsammlung' : ''}" data-area="${kategorie.id}" aria-label="${esc(kategorie.name)}">${columnHead}${content}</section>`;
 }).join('')
  // Handy (Version C 1.0.35): nach der letzten Spalte eine leere Spalte mit „+“ für eine neue Kategorie
  + (bereich.id ? `<section class="col coladd" aria-label="Neue Kategorie"><button class="addcol" data-act="newsub" data-id="${bereich.id}">`
   + `<span aria-hidden="true">+</span>Neue Kategorie</button></section>` : '');
 // 1.1.5, Handy: Bei offenem Bereich steht der Bereichskopf ganz oben, darunter die drei Modi, darunter die Spalten.
 // Der Umschalter oben und das Menü ⋯ sind dann ausgeblendet (CSS body.compact), hier steht eine Kopie der Modi.
 return `<section class="cat open" data-cat="${bereich.id}" style="--c:${bereich.color}" aria-label="${name}">
 ${head}
 ${modesHtml()}
 ${tabs}
 <div class="colwrap${bereich.id ? '' : ' noarrows'}">${arrow(-1, 'Vorherige Kategorie')}<div class="cols"${primary ? ' id="cols"' : ''}>${columns}</div>${arrow(1, 'Nächste Kategorie')}</div></section>`;
}

/* ---------- Seite aufbauen ---------- */
// Baut die ganze Seite aus state neu auf. Nach jeder Änderung an state aufrufen (nach save()).
function render() {
 closeKatMenu();
 document.body.classList.toggle('noanim', !state.anim);
 document.body.classList.toggle('vheute', state.view === 'heute');
 // 1.15.1 (Bo): Der runde „+“-Knopf steht auch im Tagesplan mit mehreren Tagen. Seine Zeilen schließen nur beim
 // Wechsel zwischen Übersicht und Tagesplan, und wenn der Knopf gerade nicht zu sehen ist (Tagesplan nur heute)
 if (fabOpen && (state.view !== fabView || (state.view === 'heute' && !isMultiDay()))) setFabOpen(false, false);
 fabView = state.view;
 hot = null;
 // 1.1.2, Handy: Der Name der Liste steht nur oben, solange alle Bereiche zugeklappt sind. Sonst rückt der
 // Umschalter Übersicht/Heute an seine Stelle (CSS body.compact). Gilt auch in „Heute“, damit nichts springt.
 document.body.classList.toggle('compact', state.openCat !== null && visibleBereiche().some(b => b.id === state.openCat));
 // 1.1.5, Handy: Bereich offen (nicht in „Heute“) = Bereichskopf ganz oben, Modi darunter, kein Menü ⋯ (CSS body.areaopen)
 // 1.1.6: In „Heute“ genauso (oben der Tageskopf statt des Bereichskopfs)
 document.body.classList.toggle('areaopen', state.view === 'heute' || (document.body.classList.contains('compact') && state.view !== 'heute'));
 const nameField = $('#name');
 if (document.activeElement !== nameField) nameField.value = state.name;
 document.title = state.name || 'Meine Liste';
 // 1.1.4: drei Modi oben: Übersicht ('baum'), Startklares ('jetzt'), Heute ('heute')
 // 1.1.8: oben nur Übersicht / Heute; „Übersicht“ ist gedrückt bei Alles und bei Nur Startklares
 document.querySelectorAll('.wrap>.switch [data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === (state.view === 'heute' ? 'heute' : 'baum')));
 document.body.classList.toggle('planen', !!state.planen);
 document.body.classList.toggle('filterrow', filterRow);
 $('#inboxSlot').innerHTML = state.inbox.length
  ? `<button class="inbox" data-act="inbox">Später einsortieren · <b>${state.inbox.length}</b></button>`
  : '';
 if (state.view === 'heute') {
  // 1.7.2: Tagesspalten bleiben seitlich, wo sie waren (z. B. nach dem Ziehen auf den dritten Tag am Handy)
  const dayScroll = $('#daylist.daycols')?.scrollLeft || 0;
  // 1.13.1 (Bo): Jede Tagesspalte scrollt in sich. Senkrechte Position jeder Spalte (nach Tag) merken
  const dayTops = new Map([...document.querySelectorAll('#daylist.daycols .dcards')].map(el => [el.dataset.day, el.scrollTop]));
  $('#acc').innerHTML = heuteViewHtml();
  const dayCols = $('#daylist.daycols');
  if (dayCols && dayScroll) dayCols.scrollLeft = dayScroll;
  fitDayColumns();
  document.querySelectorAll('#daylist.daycols .dcards').forEach(el => { if (dayTops.get(el.dataset.day)) el.scrollTop = dayTops.get(el.dataset.day); });
  lastRenderedBereich = undefined;
  updateQuickBar();
  return;
 }
 // Übersicht (Modus Übersicht oder Startklares): Bereiche untereinander, einer davon aufgeklappt
 if (state.openCat !== null && !visibleBereiche().some(b => b.id === state.openCat)) {
  const first = visibleBereiche()[0];
  state.openCat = first ? first.id : null;
 }
 // 1.0.53: aufgeklappter Bereich oben, die übrigen in der gespeicherten Reihenfolge
 const bereiche = displayedBereiche();
 const openBereich = bereiche.find(b => b.id === state.openCat);
 currentColumn = Math.max(0, Math.min(currentColumn, columnsOf(openBereich).length - 1));
 const scrollBefore = $('#cols')?.scrollLeft || 0;
 // Spalten scrollen in sich (Höhe = Bildschirm): senkrechte Position jeder Spalte merken
 const columnScrollBefore = [...document.querySelectorAll('#cols > .col')].map(col => col.scrollTop);
 // 1.2.0, Desktop: weitere offene Bereiche behalten ihre Scroll-Positionen ebenfalls
 const otherScroll = new Map([...document.querySelectorAll('#acc .cat.open[data-cat]')].map(section => {
  const sectionCols = section.querySelector('.cols');
  return [section.dataset.cat, { left: sectionCols ? sectionCols.scrollLeft : 0, tops: sectionCols ? [...sectionCols.children].map(col => col.scrollTop) : [] }];
 }));
 const openIds = openBereichIds();
 $('#acc').innerHTML = bereiche.map(b => b === openBereich ? bereichOpenHtml(b, true)
  : openIds.includes(b.id) ? bereichOpenHtml(b, false) : bereichBarHtml(b)).join('')
  + `<button class="catbar new" data-act="newcat">+ Bereich</button>`;
 document.querySelectorAll('#acc .cat.open[data-cat] .cols:not(#cols)').forEach(sectionCols => {
  const before = otherScroll.get(sectionCols.closest('.cat').dataset.cat);
  if (!before) return;
  sectionCols.scrollLeft = before.left;
  [...sectionCols.children].forEach((col, i) => { if (before.tops[i]) col.scrollTop = before.tops[i]; });
 });
 // Seitliche Position der Spalten wiederherstellen (gleicher Bereich) oder zur aktuellen Spalte springen
 const cols = $('#cols');
 if (cols) {
  fitColumns();
  if (lastRenderedBereich === state.openCat) {
   cols.scrollLeft = scrollBefore;
   [...cols.children].forEach((col, i) => { if (columnScrollBefore[i]) col.scrollTop = columnScrollBefore[i]; });
  } else if (otherScroll.has(state.openCat)) {
   // 1.2.0, Desktop: war schon offen (als weiterer Bereich), also bleibt alles, wie es war
   const before = otherScroll.get(state.openCat);
   cols.scrollLeft = before.left;
   [...cols.children].forEach((col, i) => { if (before.tops[i]) col.scrollTop = before.tops[i]; });
  } else if (currentColumn) {
   const column = cols.children[currentColumn];
   if (column) cols.scrollLeft = column.offsetLeft - cols.offsetLeft;
  }
 }
 lastRenderedBereich = state.openCat;
 updateColumnEdges();
 markTouchStrips();
 deskSyncTarget(true);
 updateQuickBar();
 markQuickTarget();
 syncKindButtons();
}
/* Handy (ohne Maus, kein Drüberfahren): Statt aller „+“-Linien ist pro Spalten-Liste nur die unterste
   zu sehen (Klasse .tvis). */
function markTouchStrips() {
 // Im Backlog bleibt das „+“ versteckt (wie am Desktop)
 document.querySelectorAll('#acc [data-drop="zone"]:not([data-bl="1"])').forEach(zone => {
  const strips = [...zone.querySelectorAll('.insroot')].filter(x => x.closest('[data-drop="zone"]') === zone);
  if (strips.length) strips.at(-1).classList.add('tvis');
 });
}
// Blendet die Kanten der Spalten aus, wenn man seitlich weiterwischen kann (CSS-Klassen ovf, ovf-l, ovf-r)
function updateColumnEdges() {
 // 1.3.0, Desktop: in jedem offenen Bereich (dort stehen die Randpfeile nur, wenn es in der Richtung weitergeht)
 const all = isNarrow() ? [$('#cols')] : [...document.querySelectorAll('#acc .cat.open .cols')];
 all.forEach(cols => {
  if (!cols) return;
  const bereichEl = cols.closest('.cat');
  const overflows = cols.scrollWidth > cols.clientWidth + 4;
  bereichEl.classList.toggle('ovf', overflows);
  bereichEl.classList.toggle('ovf-r', overflows && cols.scrollLeft < cols.scrollWidth - cols.clientWidth - 4);
  bereichEl.classList.toggle('ovf-l', overflows && cols.scrollLeft > 4);
 });
}
// Markiert den Knopf der Kategorie-Spalte Nr. index in der Kategorie-Navigation als aktuell
function markCurrentTab(index) {
 // 1.2.0: über den Ort (Bereich und Kategorie), damit es auch mit mehreren offenen Bereichen stimmt
 const [cat, area] = currentPlace().split('|');
 document.querySelectorAll('.tab[data-i]').forEach(b => b.setAttribute('aria-current', b.dataset.cat === cat && b.dataset.area === area));
 updateQuickBar();
 markQuickTarget();
}
// Zu Kategorie-Spalte Nr. index wischen/scrollen. Mit highlight leuchtet die Spalte kurz auf
// (Klick in der Kategorie-Navigation), damit man sieht, wo man gelandet ist.
function goToColumn(index, highlight = false) {
 currentColumn = index;
 const cols = $('#cols');
 const column = cols && cols.children[index];
 if (column) {
  // Während des Scrollens die Markierung nicht vom Scroll-Ereignis umsetzen lassen
  // (die letzte Spalte kann oft nicht ganz nach links rutschen)
  columnJumpUntil = Date.now() + 800;
  cols.scrollTo({ left: column.offsetLeft - cols.offsetLeft, behavior: state.anim ? 'smooth' : 'auto' });
  if (highlight) {
   column.classList.remove('jump');
   void column.offsetWidth; // Animation neu starten, auch bei zweitem Klick
   column.classList.add('jump');
   setTimeout(() => column.classList.remove('jump'), 1100);
  }
 }
 markCurrentTab(index);
}
addEventListener('resize', updateColumnEdges);

/* ---------- Handy: Pfeile neben den Spalten und Menü mit allen Kategorien (Version C 1.0.34) ----------
   Kurz tippen auf ‹ oder › = eine Spalte weiter (am Ende geht es vorne wieder los).
   Lange drücken (oder Rechtsklick) = kleines Menü mit allen Kategorien, ausgeblendeten zum Einblenden
   und „+ Kategorie“. Die Einträge sind normale Knöpfe mit data-act und laufen durch den Klick-Verteiler unten. */
const LONG_PRESS_MS = 450;
let longPress = null;          // { timer, x, y, button } solange ein Pfeil gedrückt gehalten wird
let swallowArrowClick = false; // Loslassen nach langem Drücken ist kein Klick
function stepColumn(direction, button) {
 const count = columnsOf(visibleBereiche().find(b => b.id === state.openCat)).length;
 if (count < 2) { openKatMenu(button); return; }
 goToColumn((currentColumn + direction + count) % count, true);
}
function closeKatMenu() {
 const menu = document.querySelector('.ctxmenu');
 if (menu) menu.remove();
 popMenuKey = null;
}
// 1.1.2: Ein Menü (z. B. ⋯) geht beim erneuten Tippen auf denselben Knopf wieder zu. Das Tippen schließt es schon
// beim Aufsetzen (pointerdown, siehe unten); der Klick danach darf es dann nicht gleich wieder öffnen.
let popMenuKey = null;
let skipMenuKey = null, skipMenuUntil = 0;
const menuKey = el => el && el.dataset ? `${el.dataset.act || ''}:${el.dataset.id || ''}` : '';
// Kleines Menü neben einem Knopf (anchor). html = Inhalt. Links vom Bildschirm-Mittelpunkt öffnet es nach rechts.
// 1.2.1: Ist der Knopf ein ⋯ (drei Punkte), geht das Menü von den Punkten aus auf: Die Punkte liegen dann rechts oben
// im Menü, genau an ihrer alten Stelle (passt es unten nicht hin, rechts unten und das Menü geht nach oben auf).
const isDotsButton = el => !!el && el.querySelectorAll(':scope > svg circle').length === 3;
function openPopMenu(anchor, html, label) {
 const key = menuKey(anchor);
 const wasOpen = !!document.querySelector('.ctxmenu') && popMenuKey === key;
 closeKatMenu();
 if (wasOpen || (skipMenuKey === key && Date.now() < skipMenuUntil)) { skipMenuKey = null; return; }
 popMenuKey = key;
 const menu = document.createElement('div');
 menu.className = 'ctxmenu';
 menu.setAttribute('role', 'menu');
 menu.setAttribute('aria-label', label);
 const bereichEl = anchor.closest('.cat');
 if (bereichEl) menu.style.setProperty('--c', bereichEl.style.getPropertyValue('--c'));
 menu.innerHTML = html;
 document.body.append(menu);
 const r = anchor.getBoundingClientRect();
 if (isDotsButton(anchor)) { placeDotsMenu(menu, anchor, r); return; }
 const width = menu.offsetWidth;
 const left = r.left + r.width / 2 < innerWidth / 2 ? r.right + 6 : r.left - width - 6;
 menu.style.left = Math.max(8, Math.min(left, innerWidth - width - 8)) + 'px';
 const top = Math.max(8, Math.min(r.top, innerHeight - menu.offsetHeight - 8));
 menu.style.top = top + 'px';
 menu.querySelector('button')?.focus({ preventScroll: true });
}
function placeDotsMenu(menu, anchor, r) {
 const pad = 6;
 const dots = document.createElement('button');
 dots.type = 'button';
 dots.className = 'ctxdots';
 dots.dataset.act = 'closemenu';
 dots.setAttribute('aria-label', 'Menü schließen');
 dots.innerHTML = anchor.querySelector('svg').outerHTML;
 dots.style.width = r.width + 'px';
 dots.style.height = r.height + 'px';
 menu.classList.add('fromdots');
 menu.style.setProperty('--dh', r.height + 'px');
 menu.prepend(dots);
 const width = Math.max(menu.offsetWidth, r.width + 2 * pad);
 const height = menu.offsetHeight;
 const up = r.top - pad + height > innerHeight - 8 && r.bottom + pad - height >= 8;
 if (up) menu.classList.add('up');
 const left = Math.max(8, Math.min(r.right + pad - width, innerWidth - width - 8));
 const top = up ? r.bottom + pad - menu.offsetHeight : Math.max(8, Math.min(r.top - pad, innerHeight - height - 8));
 menu.style.left = left + 'px';
 menu.style.top = top + 'px';
 // Die Punkte im Menü genau über die Punkte darunter legen (auch wenn das Menü am Rand verschoben wurde)
 dots.style.left = (r.left - left) + 'px';
 dots.style.top = (r.top - top) + 'px';
 menu.querySelector('button:not(.ctxdots)')?.focus({ preventScroll: true });
}
function openKatMenu(anchor) {
 const bereich = getBereich(anchor.dataset.id);
 if (!bereich) return;
 const columns = columnsOf(bereich);
 const items = bereich.subs.map(k => {
  const i = columns.indexOf(k);
  return k.hidden
   ? `<button role="menuitem" class="off" data-act="eye" data-id="${bereich.id}" data-s="${k.id}">${katLabelHtml(k)}<small>einblenden</small></button>`
   : `<button role="menuitem" data-act="gocol" data-i="${i}" data-cat="${bereich.id}"${i === currentColumn ? ' aria-current="true"' : ''}>${katLabelHtml(k)}</button>`;
 }).join('') + `<hr><button role="menuitem" class="new" data-act="newsub" data-id="${bereich.id}">+ Kategorie</button>`;
 openPopMenu(anchor, items, `Kategorien von ${bereich.name}`);
 if (navigator.vibrate) try { navigator.vibrate(10); } catch (e) {}
}
document.addEventListener('pointerdown', event => {
 // Tippen außerhalb des Menüs schließt es
 const menu = document.querySelector('.ctxmenu');
 if (menu && !menu.contains(event.target)) {
  const anchor = event.target.closest && event.target.closest('[data-act]');
  if (anchor && menuKey(anchor) === popMenuKey) { skipMenuKey = popMenuKey; skipMenuUntil = Date.now() + 1000; }
  closeKatMenu();
 }
 const arrow = event.target.closest && event.target.closest('.colarrow, .qarrow');
 if (!arrow || event.button > 0 || !arrow.dataset.id) return;
 swallowArrowClick = false;
 clearTimeout(longPress?.timer);
 longPress = {
  x: event.clientX, y: event.clientY, button: arrow,
  timer: setTimeout(() => { swallowArrowClick = true; longPress = null; openKatMenu(arrow); }, LONG_PRESS_MS)
 };
}, true);
document.addEventListener('pointermove', event => {
 if (longPress && Math.hypot(event.clientX - longPress.x, event.clientY - longPress.y) > 10) { clearTimeout(longPress.timer); longPress = null; }
}, true);
['pointerup', 'pointercancel'].forEach(type => document.addEventListener(type, () => {
 if (longPress) { clearTimeout(longPress.timer); longPress = null; }
}, true));
// Version C 1.0.40, Handy: Bereichskopf (oder zugeklappte Leiste) lange drücken = Popup „Bereich bearbeiten“
// (Name, Farbe, Löschen). Nicht auf dem Schalter „Nur Startklares“.
let headPress = null;
// 1.0.44: Nach dem langen Drücken markiert das Handy sonst Text im Popup (z. B. „bearbeiten“). Kurz keine Textauswahl.
let noSelectUntil = 0;
let swallowHoldClick = false;  // der Klick, der beim Loslassen nach dem langen Drücken noch kommt
document.addEventListener('selectstart', event => { if (Date.now() < noSelectUntil) event.preventDefault(); }, true);
['pointerup', 'touchend'].forEach(type => document.addEventListener(type, () => {
 // Kommt nach dem Loslassen kein Klick (je nach Handy), darf der nächste echte Tipp nicht verschluckt werden
 if (swallowHoldClick) setTimeout(() => { swallowHoldClick = false; }, 350);
 if (Date.now() < noSelectUntil) setTimeout(() => { if (!document.activeElement?.matches?.('input,textarea')) getSelection()?.removeAllRanges(); }, 0);
}, true));
// 1.0.53: Nach dem langen Drücken hebt sich der Kopf an. Jetzt ziehen = Reihenfolge der Bereiche ändern
// (dragBereich). Loslassen, ohne zu bewegen = Popup „Bereich bearbeiten“ (am Handy, wie bisher).
// Gilt für jeden Finger, auch auf Tablets; das Popup nur am Handy (am Desktop gibt es den Stift).
document.addEventListener('pointerdown', event => {
 swallowHoldClick = false;  // neuer Finger = neuer Klick
 clearTimeout(headPress?.timer);
 headPress = null;
 if (event.button > 0 || !event.target.closest || !$('#modal').hidden) return;
 if (event.pointerType === 'mouse' || (!isNarrow() && event.pointerType !== 'touch' && event.pointerType !== 'pen')) return;
 const head = bereichHeadAt(event.target);
 if (!head) return;
 const id = bereichIdOf(head);
 head.classList.add('pressing');
 const startX = event.clientX, startY = event.clientY;
 headPress = {
  x: startX, y: startY, head,
  timer: setTimeout(() => {
   head.classList.remove('pressing');
   headPress = null;
   ignoreClicksUntil = Date.now() + 600;  // Loslassen ist kein Klick (klappt nicht zu)
   try { navigator.vibrate?.(12); } catch (e) {}
   noSelectUntil = Date.now() + 1500;
   swallowHoldClick = true;
   // 1.1.6: Lange drücken nur noch zum Umsortieren. „Bereich bearbeiten“ öffnet sich per Doppeltipp auf den Kopf.
   dragBereich(event, head);
  }, HOLD_MS)
 };
}, true);
// Kopf bzw. Leiste eines echten Bereichs unter dem Zeiger (nicht „Ohne Bereich“, nicht auf Schaltern/Stift/Feldern)
function bereichHeadAt(target) {
 if (!target.closest || !target.closest('#acc')) return null;
 const head = target.closest('.cathead, .catbar:not(.new)');
 if (!head || target.closest('.mswitch, .iconbtn, input, textarea')) return null;
 const id = bereichIdOf(head);
 return id && getBereich(id) ? head : null;
}
function bereichIdOf(head) {
 return head.matches('.catbar') ? head.dataset.cat : head.querySelector('[data-act="opencat"]')?.dataset.cat;
}
document.addEventListener('pointermove', event => {
 if (headPress && Math.hypot(event.clientX - headPress.x, event.clientY - headPress.y) > HOLD_SLOP) { clearTimeout(headPress.timer); headPress.head.classList.remove('pressing'); headPress = null; }
}, true);
['pointerup', 'pointercancel'].forEach(type => document.addEventListener(type, () => {
 if (headPress) { clearTimeout(headPress.timer); headPress.head.classList.remove('pressing'); headPress = null; }
}, true));
document.addEventListener('contextmenu', event => {
 if (isNarrow() && event.target.closest && event.target.closest('.cathead, .catbar:not(.new)')) event.preventDefault();
});
// Rechtsklick oder Kontextmenü-Taste auf einem Pfeil: gleiches Menü. Am Handy kein Browser-Menü beim langen Drücken.
document.addEventListener('contextmenu', event => {
 const arrow = event.target.closest && event.target.closest('.colarrow, .qarrow');
 if (!arrow || !arrow.dataset.id) return;
 event.preventDefault();
 if (!document.querySelector('.ctxmenu')) { swallowArrowClick = event.pointerType === 'touch' || !!longPress; openKatMenu(arrow); }
});
// Menü mit Escape schließen, mit Pfeiltasten durch die Einträge gehen
document.addEventListener('keydown', event => {
 const menu = document.querySelector('.ctxmenu');
 if (!menu) return;
 if (event.key === 'Escape') { event.stopPropagation(); closeKatMenu(); return; }
 if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
  const items = [...menu.querySelectorAll('button')];
  const i = items.indexOf(document.activeElement);
  const step = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : -1;
  items[(i + step + items.length) % items.length]?.focus();
  event.preventDefault();
  event.stopPropagation();
 }
}, true);

/* ---------- Version C 1.0.35, Handy: Schnelleingabe unten ----------
   Statt des Knopfs „+ Neues To-Do“ steht unten eine Eingabezeile. Was man dort tippt, landet mit Enter in
   der Spalte, die gerade zu sehen ist (deren Name steht klein darüber), unten an der Liste. Das Feld bleibt
   offen, man kann gleich das nächste tippen.
   Links und rechts davon runde Pfeile: eine Kategorie weiter (ausgegraut am Anfang/Ende), lange drücken =
   Menü mit allen Kategorien. Der kleine Pfeil darunter fährt den Block nach oben aus: Dort stellt man selbst
   ein, wohin es geht (Bereich, Kategorie, oben/unten, Backlog). Solange ausgefahren, gilt diese Wahl.
   „Mit davor/danach …“ öffnet das große Popup mit dem getippten Text. Nur am Handy (bis 600 px). */
let quickOpen = false;   // Einsortier-Optionen ausgefahren?
// 1.0.54: Fragt das „+“ nach dem Bereich? In „Heute“ und wenn kein Bereich aufgeklappt ist (ohne ausgefahrene Optionen).
const quickAsksBereich = () => !quickOpen && (state.view === 'heute' || state.openCat === null);
function quickTargetPlace() {
 return quickOpen ? $('#qopts [name=place]').value : currentPlace();
}
// 1.13.0 (Bo): Tag, für den die Schnelleingabe im Tagesplan einträgt. Bei Mehrtagesplanung, wenn immer nur eine
// Tagesspalte zu sehen ist (Handy), der Tag dieser Spalte, wie in der Übersicht die sichtbare Kategorie. Sonst wie
// bisher der Standardtag (planDefaultDay).
function shownPlanDay() {
 const cols = $('#daylist.daycols');
 const first = cols && cols.querySelector('.dcol');
 if (!first || first.offsetWidth < cols.clientWidth * 0.9) return planDefaultDay();
 const columns = [...cols.querySelectorAll('.dcol')];
 const index = Math.round(cols.scrollLeft / Math.max(1, columns[1] ? columns[1].offsetLeft - first.offsetLeft : first.offsetWidth));
 const column = columns[Math.max(0, Math.min(index, columns.length - 1))];
 return column.dataset.day || planDefaultDay();
}
// Beim Blättern durch die Tage den Hinweis im Feld („für morgen“) mitziehen
let dayScrollTimer = 0;
document.addEventListener('scroll', event => {
 if (event.target.id !== 'daylist') return;
 clearTimeout(dayScrollTimer);
 dayScrollTimer = setTimeout(updateQuickBar, 60);
}, true);
// Name der Ziel-Spalte über der Zeile, Pfeile aus/an
function updateQuickBar() {
 const bar = $('#qbar');
 if (!bar) return;
 const heute = state.view === 'heute';
 const [bereichId, kategorieId] = quickTargetPlace().split('|');
 const bereich = getBereich(bereichId);
 const backlog = quickOpen && $('#qopts [name=bl]')?.checked;
 // Version C 1.0.36: Wohin es geht, steht im Hinweistext des Felds (kein Schild mehr darüber)
 const kategorie = bereich && bereich.subs.find(k => k.id === kategorieId);
 const where = kategorie ? kategorie.name : placeName(bereichId, kategorieId);
 // 1.0.37: kurz halten, das Feld ist schmal. Für Vorlesehilfen steht es ausführlich im aria-label.
 const asks = quickAsksBereich();
 const hint = heute && !quickOpen ? `für ${dayLabel(shownPlanDay()).replace(/^(Heute|Morgen)$/, w => w.toLowerCase())}` : asks ? 'Neues To-Do' : `in „${where}“${backlog ? ' · Backlog' : ''}`;
 const input = $('#qin');
 input.placeholder = hint;
 input.setAttribute('aria-label', heute && !quickOpen ? `Neues To-Do im Tagesplan für ${dayLabel(shownPlanDay())}` : asks ? 'Neues To-Do (fragt nach dem Bereich)' : `Neues To-Do in ${where}${backlog ? ', Backlog' : ''}`);
 // 1.0.53: Ist kein Bereich aufgeklappt (und nichts ausdrücklich gewählt), bleibt das Plus neutral (Anthrazit).
 // 1.0.54: in „Heute“ ebenso.
 const neutral = asks;
 bar.style.setProperty('--c', neutral ? 'var(--neutral)' : bereich ? bereich.color : GRAY);
 bar.classList.toggle('qneutral', neutral);
 const open = visibleBereiche().find(b => b.id === state.openCat);
 const count = open && !heute ? columnsOf(open).length : 0;
 // 1.0.43: In „Heute“ keine Pfeile, das Feld nimmt ihren Platz ein
 bar.classList.toggle('qheute', heute);
 // 1.2.1: In der Übersicht mit allen Bereichen zu ebenfalls ohne Pfeile (Feld so breit wie in „Heute“)
 bar.classList.toggle('qwide', !heute && !open);
 bar.querySelectorAll('.qarrow').forEach(arrow => {
  const d = +arrow.dataset.d;
  // Nicht disabled: lange drücken (Menü mit allen Kategorien) soll auch am Ende gehen
  const off = !count || (d < 0 ? currentColumn <= 0 : currentColumn >= count - 1);
  arrow.classList.toggle('off', off);
  arrow.setAttribute('aria-disabled', off);
  arrow.dataset.id = open && open.id ? open.id : '';
 });
 syncDockHeight();
}
// Höhe der Leiste unten als CSS-Variable --dockh: Der Hinweis (Toast) steht immer knapp darüber
function syncDockHeight() {
 const dock = document.querySelector('.dock');
 if (dock) document.documentElement.style.setProperty('--dockh', dock.offsetHeight + 'px');
}
addEventListener('resize', () => { syncDockHeight(); fitColumns(); fitDayColumns(); });
/* 1.1.1: Eine Spalte endet genau über der Leiste unten (Handy) bzw. über dem Knopf „+ Neues To-Do“, gemessen von
   ihrer Oberkante auf der Seite (nicht im Fenster). So sieht man das Ende der Spalte, ohne die Seite zu schieben.
   Steht der Bereich weit unten, ist die Spalte mindestens 300 px hoch; dann schiebt man die Seite ein Stück. */
const DOCK_OVERLAP = 22; // = Rundung der Leiste unten (.qbar, border-radius in app.css)
function fitColumns() {
 const col = document.querySelector('#cols > .col');
 if (!col) return;
 const dock = document.querySelector('.dock');
 const dockHeight = dock ? dock.offsetHeight : 96;
 const top = col.getBoundingClientRect().top + window.scrollY;
 // 1.1.2, Handy: Die Spalte reicht ohne Lücke bis an die Leiste unten, sogar etwas unter ihre runden Ecken
 const room = window.innerHeight - dockHeight - top + (isNarrow() ? DOCK_OVERLAP : -10);
 document.documentElement.style.setProperty('--colmax', Math.max(300, Math.round(room)) + 'px');
}
/* 1.13.1 (Bo): Tagesplan mit mehreren Tagen. Die beiden Leisten oben (Umschalter und Tageskopf) bleiben stehen
   (CSS „1.13.1“), jede Tagesspalte ist höchstens so hoch, dass sie über der Leiste unten endet, und scrollt in sich
   (.dcards), „Heute geschafft“ steht ganz unten in der Heute-Spalte (seit 1.14.1). Ihr Kopf mit dem Datum und das Feld „+ Neues To-Do“ darunter bleiben dabei stehen. So schiebt eine
   lange Spalte die kürzeren nicht mehr aus dem Bild. --daymax = Höhe einer Spalte, --swh = Höhe des Umschalters
   am Handy (dort steht der Tageskopf direkt darunter). */
function fitDayColumns() {
 const root = document.documentElement.style;
 const bar = document.querySelector('.wrap>.switch');
 root.setProperty('--swh', (bar && isNarrow() ? bar.offsetHeight : 0) + 'px');
 const list = $('#daylist.daycols');
 if (!list) return;
 const dock = document.querySelector('.dock');
 let dockHeight = dock && getComputedStyle(dock).display !== 'none' ? dock.offsetHeight : 0;
 // 1.15.1 (Bo): Mit mehreren Tagen steht am Desktop statt der Leiste der runde „+“-Knopf; die Spalten enden über ihm
 const fab = $('#fab');
 if (fab && getComputedStyle(fab).display !== 'none') dockHeight = Math.max(dockHeight, window.innerHeight - fab.getBoundingClientRect().top);
 const top = list.getBoundingClientRect().top + window.scrollY;
 const pad = 16;  // Innenabstand von #daylist unten (Schatten der Spalten)
 const room = window.innerHeight - dockHeight - top - pad + (isNarrow() ? DOCK_OVERLAP : 0);
 root.setProperty('--daymax', Math.max(240, Math.round(room)) + 'px');
}
// Version C 1.0.37: Tastatur. Der Viewport-Tag (interactive-widget=resizes-visual) sorgt dafür, dass die Tastatur
// die Seite nicht neu anordnet (Spalten bleiben, wie sie sind), aber der sichtbare Teil (visualViewport) kleiner
// wird. Daraus berechnet die App, wie viel die Tastatur verdeckt, und schiebt die Leiste unten (und Popups)
// genau darüber. --kb = verdeckte Höhe. (1.0.36 hatte overlays-content: Dann meldet Android die Tastatur gar
// nicht, und sie lag über dem Feld.)
let lastCovered = 0;  // wie viel die Tastatur zuletzt verdeckt hat
let typingSince = 0;  // wann zuletzt ein Textfeld den Fokus bekommen hat
document.addEventListener('focusin', () => { if (isTyping()) typingSince = Date.now(); }, true);
const isTyping = () => !!document.activeElement && document.activeElement.matches('input:not([type=checkbox]):not([type=radio]),textarea,[contenteditable]');
function placeDockAboveKeyboard() {
 const view = window.visualViewport;
 const dock = document.querySelector('.dock');
 if (!view || !dock) return;
 const covered = Math.max(0, Math.round(innerHeight - view.height - view.offsetTop));
 // 1.0.38: Nur wenn das eigene Feld (oder die Optionen) aktiv ist, rutscht die Leiste über die Tastatur.
 // Tippt man woanders (Titel, Popup …), bleibt sie unten und ist ausgeblendet.
 // 1.0.39: Geht die Tastatur zu (am Handy meist mit der Zurück-Taste), endet auch die Eingabe:
 // Das Feld verliert den Fokus (Text bearbeiten speichert dabei wie beim Wegtippen).
 // 1.1.1: Nicht, wenn das Feld eben erst den Fokus bekommen hat. Sonst schloss sich die gerade geöffnete Bearbeitung
 // gleich wieder, wenn die Tastatur vom vorigen Feld noch am Zugehen war (kurzes Aufflackern).
 if (lastCovered > 80 && covered < 20 && isTyping() && Date.now() - typingSince > 1200) document.activeElement.blur();
 lastCovered = covered;
 const own = covered && dock.contains(document.activeElement);
 dock.style.transform = own ? `translateY(${-covered}px)` : '';
 dock.classList.toggle('kbhide', !!covered && !own);
 document.documentElement.style.setProperty('--kb', covered + 'px');
}
window.visualViewport?.addEventListener('resize', placeDockAboveKeyboard);
window.visualViewport?.addEventListener('scroll', placeDockAboveKeyboard);
// Manche Handys melden die Tastatur erst etwas später: nach dem Antippen eines Felds noch ein paar Mal nachsehen
['focusin', 'focusout'].forEach(type => document.addEventListener(type, () => {
 [50, 200, 400, 700].forEach(ms => setTimeout(placeDockAboveKeyboard, ms));
}));
// Haken in der Eingabezeile: Tippen soll die Tastatur nicht schließen
document.addEventListener('pointerdown', event => {
 if (event.target.closest && event.target.closest('.qadd, .qok, .qhmenu, .thmenu')) event.preventDefault();
});
// 1.0.57: Solange man in der Leiste tippt (oder Text im Feld steht), weicht das „+“ links einem Haken rechts.
// Der Haken macht dasselbe wie die Fertig-Taste der Tastatur. Leeres Feld und Fokus weg: das „+“ ist zurück.
function syncQuickTyping() {
 const bar = $('#qbar');
 const input = $('#qin');
 if (!bar || !input) return;
 const dock = bar.closest('.dock');
 bar.classList.toggle('qtyping', (!!dock && dock.contains(document.activeElement)) || !!input.value);
 markQuickTarget();
}
// Der sichtbare der beiden Knöpfe (für das Menü „Zu welchem Bereich?“)
const quickButton = () => $('#qbar').classList.contains('qtyping') ? $('.qok') : $('.qadd');
['focusin', 'focusout', 'input'].forEach(type => document.addEventListener(type, () => setTimeout(syncQuickTyping, 0)));
function quickStep(direction) {
 const open = visibleBereiche().find(b => b.id === state.openCat);
 const count = open ? columnsOf(open).length : 0;
 const to = currentColumn + direction;
 if (to < 0 || to >= count) return;
 goToColumn(to, true);
 updateQuickBar();
}
function setQuickOpen(on) {
 quickOpen = on;
 const bar = $('#qbar');
 bar.classList.toggle('open', on);
 bar.querySelector('.qmore').setAttribute('aria-expanded', on);
 const opts = $('#qopts');
 if (on) {
  opts.innerHTML = placePickerHtml(currentPlace())
   + `<div class="qline"><div class="seg qpos" role="radiogroup" aria-label="Wo in der Spalte?">`
   + `<label><input type="radio" name="qpos" value="top">Oben</label><label><input type="radio" name="qpos" value="bottom" checked>Unten</label></div>`
   + `<label class="opt"><input type="checkbox" name="bl"> Backlog</label></div>`
   + `<button type="button" class="link qfull" data-act="qfull">Mehrere mit davor/danach …</button>`;
 }
 opts.inert = !on;
 updateQuickBar();
 setTimeout(syncDockHeight, 320); // nach dem Ausfahren
}
// Ausgefahrene Optionen einklappen (z. B. mit der Zurück-Taste). true = war offen.
function closeQuickOptions() {
 if (!quickOpen) return false;
 setQuickOpen(false);
 return true;
}
// 1.0.43: In „Heute“ fragt das „+“ (oder Enter), zu welchem Bereich das To-Do gehört.
// Es landet in der Sammlung dieses Bereichs und steht für heute. Bei nur einem Bereich ohne Frage.
// 1.0.54: Genauso, wenn in der Übersicht kein Bereich aufgeklappt ist (dann nicht für heute).
function quickAdd(bereichId, asTheme = false) {
 const input = $('#qin');
 if (!input.value.trim()) { input.focus({ preventScroll: true }); return; }
 asTheme = asTheme || choiceKindOf(input) === 'theme';
 const heuteMode = state.view === 'heute' && !quickOpen;
 const asks = quickAsksBereich();
 if (asks && bereichId === undefined) { askBereich(input, quickButton(), asTheme); return; }
 closeKatMenu();
 let [cat, area] = quickTargetPlace().split('|');
 if (asks) {
  const bereich = getBereich(bereichId);
  cat = bereich ? bereich.id : '';
  area = eingangOf(bereich);
 }
 const place = {
  cat, area,
  backlog: quickOpen && $('#qopts [name=bl]').checked,
  top: quickOpen && $('#qopts [name=qpos]:checked')?.value === 'top',
  today: heuteMode,
  todayDay: heuteMode ? shownPlanDay() : undefined
 };
 const task = enterEntry(input, place, asTheme);
 if (!task) return;
 // Kein Bereich offen: kurz sagen, wo es gelandet ist (man sieht es sonst nicht)
 if (asks && !heuteMode) toast(`„${esc(task.t)}“ liegt in ${placeName(cat, area)}.`);
 if (isCard(task) && task.theme) {
  if (openTodoInsertIfShown(task)) return;
  if (!asks || heuteMode) toast(`Themenkarte „${esc(task.t)}“ liegt in ${placeName(cat, area)}.`);
 }
 input.focus({ preventScroll: true });
}
document.addEventListener('keydown', event => {
 if (event.target.id !== 'qin') return;
 if (event.key === 'Enter') { event.preventDefault(); quickAdd(); }
 if (event.key === 'Escape') { event.preventDefault(); if (!closeQuickOptions()) event.target.blur(); }
});
document.addEventListener('change', event => {
 if (event.target.closest && event.target.closest('#qopts')) setTimeout(updateQuickBar, 0);
});
/* ---------- 1.4.0, Desktop: runder „+“-Knopf rechts unten ----------
   Ersetzt in der Übersicht die Schnelleingabe unten, seit 1.15.1 auch im Tagesplan mit mehreren Tagen (nur heute: Leiste). Ein Klick öffnet für jeden Bereich eine
   Eingabezeile (wie die Schnelleingabe am Handy: dunkle Pille, links „+“ in der Bereichsfarbe, beim Tippen rechts
   ein Haken = Enter). Was man dort einträgt, landet in der Sammlung des Bereichs (ohne Sammlung: erste Spalte).
   Das „+“ des Knopfs dreht sich dabei zum „×“, das schließt die Zeilen wieder (ebenso Escape). */
let fabOpen = false;
let fabView = null;  // Ansicht beim letzten Zeichnen (render schließt die Zeilen beim Wechsel der Ansicht)
const ICON_PLUS_SMALL = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';
const ICON_CHECK_SMALL = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
// Wohin der Knopf einträgt: die Sammlung des Bereichs, sonst seine erste sichtbare Spalte

function fabRowsHtml() {
 return state.cats.map(bereich => {
  const kategorie = bereich.subs.find(k => k.id === eingangOf(bereich));
  return `<div class="fabfield" style="--c:${bereich.color}">${kindButtonHtml('fabplus', 'fab:' + bereich.id)}`
   + `<input class="fabin" data-cat="${bereich.id}" data-area="${kategorie ? kategorie.id : ''}" placeholder="Neues To-Do ${esc(bereich.name)}"`
   + ` aria-label="Neues To-Do in ${esc(bereich.name)}${kategorie && kategorie.name && kategorie.name !== bereich.name ? ' · ' + esc(kategorie.name) : ''}" autocomplete="off" enterkeyhint="done">`
   + `<button type="button" class="fabok" data-act="fabok" aria-label="In ${esc(bereich.name)} eintragen">${ICON_CHECK_SMALL}</button></div>`;
 }).join('');
}
function setFabOpen(on, focus = true) {
 const fab = $('#fab');
 if (!fab) return;
 fabOpen = on;
 fab.classList.toggle('open', on);
 const button = fab.querySelector('.fabbtn');
 button.setAttribute('aria-expanded', on);
 button.setAttribute('aria-label', on ? 'Eingaben schließen' : 'Neues To-Do in eine Sammlung');
 button.title = on ? 'Schließen' : 'Neues To-Do';
 const panel = $('#fabpanel');
 if (on) {
  panel.innerHTML = fabRowsHtml();
  syncKindButtons();
  panel.inert = false;
  if (focus) (panel.querySelector(`.fabin[data-cat="${CSS.escape(state.openCat || '')}"]`) || panel.querySelector('.fabin'))?.focus({ preventScroll: true });
 } else {
  if (panel.contains(document.activeElement)) button.focus({ preventScroll: true });
  panel.inert = true;
 }
 syncFabTyping();
}
// Beim Tippen (oder mit Text im Feld) weicht das „+“ links dem Haken rechts
function syncFabTyping() {
 document.querySelectorAll('.fabfield').forEach(field => {
  const input = field.querySelector('.fabin');
  field.classList.toggle('typing', field.contains(document.activeElement) || !!input.value);
 });
}
['focusin', 'focusout', 'input'].forEach(type => document.addEventListener(type, () => setTimeout(syncFabTyping, 0)));
function fabAdd(input, asTheme = false) {
 if (!input) return;
 const { cat, area } = input.dataset;
 const task = enterEntry(input, { cat, area }, asTheme);
 if (!task) return;
 const theme = isCard(task) && task.theme;
 toast(`${theme ? 'Themenkarte ' : ''}„${esc(task.t)}“ liegt in ${placeName(cat, area)}.`, true);
 if (theme && openTodoInsertIfShown(task)) { syncFabTyping(); return; }
 input.focus({ preventScroll: true });
 syncFabTyping();
}
document.addEventListener('keydown', event => {
 const input = event.target;
 if (!input.matches || !input.matches('.fabin')) return;
 event.stopPropagation();
 if (event.key === 'Enter') { event.preventDefault(); fabAdd(input); }
 if (event.key === 'Escape') { event.preventDefault(); setFabOpen(false); }
});
// Haken: Tippen soll das Feld nicht verlassen
document.addEventListener('pointerdown', event => {
 if (event.target.closest && event.target.closest('.fabok')) event.preventDefault();
});
/* ---------- 1.6.0: Namen an Ort und Stelle umbenennen (Bereich, Kategorie) ----------
   Doppeltipp (Desktop: Doppelklick) auf einen Namen heißt überall: hier umbenennen. Wie beim To-Do-Text:
   Enter oder woanders hintippen speichert, Escape bricht ab, leer = alter Name bleibt. */
function renameInPlace(el, value, label, commit, { onMenu, onDelete } = {}) {
 if (!el || el.querySelector('.renin')) return;
 const input = document.createElement('input');
 input.className = 'renin';
 input.value = value;
 input.setAttribute('aria-label', label);
 input.setAttribute('autocomplete', 'off');
 input.setAttribute('enterkeyhint', 'done');
 el.textContent = '';
 el.append(input);
 // 1.6.0: Bearbeitungsmodus wie beim To-Do: ⋯ (Overlay mit allen Aktionen) und Mülleimer neben dem Feld
 const extra = (cls, icon, title, run) => {
  if (!run) return;
  const b = document.createElement('button');
  b.type = 'button'; b.className = cls; b.innerHTML = icon; b.title = title; b.setAttribute('aria-label', title);
  b.addEventListener('mousedown', event => event.preventDefault());
  b.addEventListener('pointerdown', event => event.stopPropagation());
  b.addEventListener('click', event => { event.stopPropagation(); finish(true); run(); });
  el.append(b);
 };
 extra('mini linkbtn editdots', ICON_DOTS, 'Alle Aktionen', onMenu);
 extra('mini del editdel', ICON_TRASH, 'Löschen', onDelete);
 el.classList.add('renaming');
 input.focus();
 input.select();
 let finished = false;
 const finish = keep => {
  if (finished) return;
  finished = true;
  const text = input.value.trim();
  if (keep && text && text !== value) {
   undoSnapshot = snapshot();
   commit(text);
   save();
  }
  render();
 };
 input.addEventListener('keydown', event => {
  event.stopPropagation();
  if (event.key === 'Enter') { event.preventDefault(); finish(true); }
  if (event.key === 'Escape') { event.preventDefault(); finish(false); }
 });
 input.addEventListener('blur', () => finish(true));
 // Tippen ins Feld klappt nichts auf oder zu und startet kein Ziehen
 ['click', 'pointerdown', 'dblclick'].forEach(type => input.addEventListener(type, event => event.stopPropagation()));
}
// Name eines Bereichs: im offenen Kopf (sichtbarer Name) oder in der Leiste des zugeklappten Bereichs
function startBereichRename(id) {
 const bereich = getBereich(id);
 if (!bereich || !id) return;
 const visible = el => el && el.offsetParent !== null;
 const sel = CSS.escape(id);
 const el = [...document.querySelectorAll(`#acc .cat.open[data-cat="${sel}"] > .cathead .cname, #acc .cat.open[data-cat="${sel}"] > .cathead .ct .bname`)].find(visible)
  || document.querySelector(`#acc .catbar[data-cat="${sel}"] b`);
 renameInPlace(el, bereich.name, 'Name des Bereichs', text => { bereich.name = text; },
  { onMenu: () => bereichActions(id), onDelete: () => deleteBereich(id) });
}
function startKategorieRename(bereichId, kategorieId) {
 const bereich = getBereich(bereichId);
 const kategorie = bereich && bereich.subs.find(k => k.id === kategorieId);
 if (!kategorie) return;
 const head = document.querySelector(`#acc .cat.open[data-cat="${CSS.escape(bereichId)}"] .col[data-area="${CSS.escape(kategorieId)}"] > .colhead h2`);
 renameInPlace(head, kategorie.name, 'Name der Kategorie', text => { kategorie.name = text; },
  { onMenu: () => kategorieActions(bereichId, kategorieId), onDelete: () => deleteKategorie(bereichId, kategorieId) });
}
// Beim Wischen durch die Spalten den passenden Knopf in der Kategorie-Navigation markieren
// (14 = Abstand zwischen Spalten in px, siehe .cat .cols in app.css)
document.addEventListener('scroll', event => {
 const cols = event.target;
 if (!cols || cols.id !== 'cols') return;
 updateColumnEdges();
 // 1.2.0, Desktop: mehrere Spalten sind zugleich zu sehen; aktuell ist die zuletzt angeklickte, nicht die ganz links
 if (!isNarrow()) return;
 if (Date.now() < columnJumpUntil) return;
 const columnWidth = cols.firstElementChild?.offsetWidth || 1;
 const index = Math.round(cols.scrollLeft / (columnWidth + 14));
 if (index !== currentColumn) {
  currentColumn = index;
  markCurrentTab(index);
 }
}, { capture: true, passive: true });
// Desktop: die zuletzt angetippte Spalte gilt als aktuelle Kategorie (Ziel der Schnelleingabe unten, Vorbelegung
// bei „Neues To-Do“). 1.2.0: auch in weiteren offenen Bereichen (deskTarget); die Spalte bekommt einen hellen Rand.
document.addEventListener('pointerdown', event => {
 // 1.3.0, Desktop: Spalten muss man nicht mehr anklicken; die Schnelleingabe schreibt in die erste sichtbare
 // Spalte des Bereichs, der oben steht (deskSyncTarget)
 if (!isNarrow()) return;
 const column = event.target.closest && event.target.closest('#acc .cat.open .cols > .col:not(.coladd)');
 if (!column) return;
 if (column.parentElement.id === 'cols') {
  currentColumn = [...column.parentElement.children].indexOf(column);
  deskTarget = null;
 } else if (!isNarrow()) {
  deskTarget = { cat: column.closest('.cat').dataset.cat, area: column.dataset.area };
 }
 if (!isNarrow()) { markCurrentTab(currentColumn); markQuickTarget(); }
}, true);
// 1.2.0, Desktop: Die Spalte, in die die Schnelleingabe unten schreibt, hat einen hellen Rand (.qtarget)
function markQuickTarget() {
 document.querySelectorAll('#acc .col.qtarget').forEach(col => col.classList.remove('qtarget'));
 // 1.3.0: Der Rand erscheint nur, solange man unten tippt
 if (isNarrow() || state.view === 'heute' || quickAsksBereich() || !$('#qbar')?.classList.contains('qtyping')) return;
 const [cat, area] = quickTargetPlace().split('|');
 const section = [...document.querySelectorAll('#acc .cat.open[data-cat]')].find(el => el.dataset.cat === cat);
 const col = section && [...section.querySelectorAll('.cols > .col')].find(el => el.dataset.area === area);
 if (col) col.classList.add('qtarget');
}

/* ---------- 1.3.0, Desktop: Bereiche über die volle Breite, Randpfeile, Eingabe per Drüberfahren ----------
   - Randpfeile: nur wenn es seitlich weitergeht, und erst wenn die Maus in die Nähe des Rands kommt (.near-l/.near-r).
     Klick = eine Spalte weiter, lange drücken oder Rechtsklick = Menü mit allen Kategorien (openKatMenu).
   - Zwischen zwei Spalten erscheint beim Drüberfahren eine senkrechte gestrichelte Linie mit „+“ (neue Kategorie).
   - 1.4.0: Waagerechte „+“-Linien liegen als eine schwebende Linie (.rowins, je Spalte eine) über dem Zwischenraum,
     nichts rückt mehr auseinander. Sie erscheinen nur, wenn die Maus im Zwischenraum ist (oberer bzw. unterer Rand
     eines To-Dos, ROW_BAND), nicht auf dem To-Do selbst. Immer nur eine Stelle auf einmal (hot):
       über dem ersten To-Do einer Kette „+ davor“, zwischen zwei Gliedern und unter einer Kette „+ danach“
       (beginnt links am Text), unter dem letzten To-Do einer Kette links beim Abhak-Kreis „+ parallel“
       (beginnt links am Abhak-Kreis); zwischen zwei Karten „+ Neues To-Do“ (neue Karte an dieser Stelle). */
let hot = null;   // { col, key, … }: die Stelle, an der gerade eine „+“-Linie zu sehen ist
let lastHoverY = 0;  // letzte Höhe der Maus (für die Richtung im Zwischenraum)
const ROW_BAND = 12; // so weit (px) vom oberen/unteren Rand eines To-Dos gilt die Maus als „im Zwischenraum“
// Zeigt die schwebende Linie an der Stelle spot (oder keine, spot = null)
function setHot(spot) {
 if (!spot && !hot) return;
 if (spot && hot && hot.key === spot.key && hot.col === spot.col) return;
 document.querySelectorAll('.rowins').forEach(el => { el.hidden = true; });
 hot = spot || null;
 if (!spot) return;
 const col = spot.col;
 let line = col.querySelector(':scope > .rowins');
 if (!line) {
  line = document.createElement('button');
  line.type = 'button';
  line.className = 'rowins';
  line.tabIndex = -1;
  line.innerHTML = '<i><span aria-hidden="true">+</span><b></b></i>';
  col.append(line);
 }
 const box = col.getBoundingClientRect();
 line.hidden = false;
 line.classList.toggle('onbg', spot.kind === 'root');
 line.dataset.act = spot.kind === 'root' ? 'rowroot' : 'hline';
 line.dataset.k = spot.kind;
 line.dataset.id = spot.id || '';
 line.rootButton = spot.ins || null;
 line.querySelector('b').textContent = spot.kind === 'root' ? '' : spot.label;
 line.setAttribute('aria-label', spot.aria);
 line.style.left = (spot.x0 - box.left - col.clientLeft + col.scrollLeft) + 'px';
 line.style.width = Math.max(40, spot.x1 - spot.x0) + 'px';
 line.style.top = (spot.y - box.top - col.clientTop + col.scrollTop) + 'px';
}
// Linie an einem To-Do auf einer Karte: davor / danach / parallel (null = Maus ist auf dem To-Do selbst)
function rowSpot(col, card, event) {
 const items = [...card.querySelectorAll('.titem')].filter(el => !el.classList.contains('tdone') && !el.classList.contains('src-drag') && !el.classList.contains('mirror'));
 const y = event.clientY;
 // 1.4.3: Richtung der Maus. Liegen „danach“ des oberen und „davor“ des unteren To-Dos beide in Reichweite,
 // gewinnt nach unten „danach“ (oberes To-Do) und nach oben „davor“ (unteres To-Do).
 const down = y >= lastHoverY;
 let best = null;
 items.forEach((item, i) => {
  const r = item.getBoundingClientRect();
  const top = Math.abs(y - r.top) + (down ? 0.5 : 0), bottom = Math.abs(y - r.bottom) + (down ? 0 : 0.5);
  if (y < r.top + ROW_BAND && y > r.top - ROW_BAND && (!best || top < best.d)) best = { d: top, i, edge: 'top' };
  if (y > r.bottom - ROW_BAND && y < r.bottom + ROW_BAND && (!best || bottom < best.d)) best = { d: bottom, i, edge: 'bottom' };
 });
 if (!best) return null;
 // 1.4.3: Zwischen zwei To-Dos, die nicht verkettet sind, liegen „danach“ (oberes) und „davor“ (unteres) an derselben
 // Stelle. Es bleibt die Linie des To-Dos, von dem die Maus in den Zwischenraum kommt: von oben „danach“, von unten „davor“.
 if (hot && hot.col === col && hot.edge) {
  const j = items.findIndex(el => el.dataset.id === hot.id);
  if (j >= 0) {
   const rj = items[j].getBoundingClientRect();
   const stay = hot.edge === 'bottom' ? Math.abs(y - rj.bottom) < ROW_BAND && y > rj.bottom - ROW_BAND
    : Math.abs(y - rj.top) < ROW_BAND && y < rj.top + ROW_BAND;
   if (stay) best = { d: 0, i: j, edge: hot.edge };
  }
 }
 let i = best.i, edge = best.edge;
 // Zwischen zwei Gliedern einer Kette ist „davor“ des unteren dasselbe wie „danach“ des oberen: immer „danach“
 if (edge === 'top' && i > 0 && items[i].classList.contains('lku') && items[i - 1].classList.contains('lkd')) { i -= 1; edge = 'bottom'; }
 const item = items[i];
 const r = item.getBoundingClientRect();
 const row = item.querySelector(':scope > .trow');
 const text = item.querySelector('.ttext');
 const check = row && row.firstElementChild;
 if (!row || !text || !check) return null;
 const textLeft = text.getBoundingClientRect().left;
 let kind = edge === 'top' ? 'before' : 'after';
 // Unter dem letzten To-Do einer Kette: links (beim Abhak-Kreis) = parallel
 if (edge === 'bottom' && !item.classList.contains('lkd') && event.clientX < textLeft - 4) kind = 'parallel';
 const neighbour = edge === 'top' ? items[i - 1] : items[i + 1];
 const cardBox = card.getBoundingClientRect();
 let lineY;
 if (edge === 'top') lineY = neighbour ? (neighbour.getBoundingClientRect().bottom + r.top) / 2 : r.top;
 else lineY = neighbour ? (r.bottom + neighbour.getBoundingClientRect().top) / 2 : Math.min(r.bottom + 2, cardBox.bottom - 2);
 const label = { before: 'davor', after: 'danach', parallel: 'parallel' }[kind];
 const title = item.querySelector('h3 .t')?.textContent || '';
 return { col, key: `${item.dataset.id}|${kind}`, kind, id: item.dataset.id, label, aria: `Neues To-Do ${label}: ${title}`,
  edge, x0: kind === 'parallel' ? check.getBoundingClientRect().left : textLeft, x1: row.getBoundingClientRect().right - 8, y: lineY };
}
// Linie zwischen zwei Karten einer Spalte: „+ Neues To-Do“ (die nach der letzten Karte nicht, dort steht das Feld)
function gapSpot(col, target, event) {
 const zone = target.closest('.list');
 if (!zone || target.closest('.card')) return null;
 const roots = [...zone.querySelectorAll(':scope > .insroot')].filter(el => el.nextElementSibling);
 let best = null, dist = 14;
 roots.forEach(el => {
  const d = Math.abs(event.clientY - el.getBoundingClientRect().top);
  if (d < dist) { dist = d; best = el; }
 });
 if (!best) return null;
 const ins = best.querySelector('.ins');
 const z = zone.getBoundingClientRect();
 return { col, key: `root|${ins.dataset.after}|${ins.dataset.bl}`, kind: 'root', ins, label: 'Neues To-Do', aria: ins.getAttribute('aria-label') || 'Neues To-Do',
  x0: z.left + 6, x1: z.right - 6, y: best.getBoundingClientRect().top };
}
function deskSyncTarget(force) {
 if (isNarrow() || state.view === 'heute') return;
 const sections = [...document.querySelectorAll('#acc .cat.open[data-cat]')];
 if (!sections.length) return;
 const top = document.querySelector('.wrap>header')?.getBoundingClientRect().bottom || 52;
 let best = null, bestShown = -Infinity;
 sections.forEach(section => {
  const r = section.getBoundingClientRect();
  const shown = Math.min(r.bottom, innerHeight) - Math.max(r.top, top);
  if (shown > bestShown) { bestShown = shown; best = section; }
 });
 const cols = best.querySelector('.cols');
 const columns = cols ? [...cols.children].filter(c => !c.classList.contains('coladd')) : [];
 if (!columns.length) return;
 const left = cols.getBoundingClientRect().left;
 const first = columns.find(c => c.getBoundingClientRect().right > left + 60) || columns[0];
 const next = { cat: best.dataset.cat, area: first.dataset.area };
 if (!force && deskTarget && deskTarget.cat === next.cat && deskTarget.area === next.area) return;
 deskTarget = next;
 if (!force) { updateQuickBar(); markQuickTarget(); }
}
let deskScrollFrame = 0;
document.addEventListener('scroll', event => {
 if (isNarrow()) return;
 if (event.target.matches && event.target.matches('.cols')) { updateColumnEdges(); hideColIns(); }
 cancelAnimationFrame(deskScrollFrame);
 deskScrollFrame = requestAnimationFrame(() => deskSyncTarget());
}, { capture: true, passive: true });
// Randpfeil: zur nächsten (bzw. vorigen) Spalte, die noch nicht ganz links steht
function deskStepColumn(button, direction) {
 const cols = button.closest('.colwrap')?.querySelector('.cols');
 if (!cols) return;
 const base = cols.getBoundingClientRect().left - cols.scrollLeft;
 const lefts = [...cols.children].map(c => c.getBoundingClientRect().left - base);
 const x = cols.scrollLeft;
 let to = direction > 0 ? lefts.find(l => l > x + 8) : [...lefts].reverse().find(l => l < x - 8);
 if (to === undefined) to = direction > 0 ? cols.scrollWidth : 0;
 cols.scrollTo({ left: to, behavior: state.anim ? 'smooth' : 'auto' });
}
// Menü am Randpfeil: zu Spalte Nr. index im Bereich bereichId springen
function deskGoColumn(bereichId, index) {
 const section = document.querySelector(`#acc .cat.open[data-cat="${CSS.escape(bereichId)}"]`);
 const cols = section && section.querySelector('.cols');
 const column = cols && cols.children[index];
 if (!column) return;
 cols.scrollTo({ left: column.getBoundingClientRect().left - cols.getBoundingClientRect().left + cols.scrollLeft, behavior: state.anim ? 'smooth' : 'auto' });
 if (cols.id === 'cols') currentColumn = index;
}
const EDGE_NEAR = 110;  // ab diesem Abstand zum Rand (px) erscheinen Abdunklung und Pfeil
function hideColIns() { document.querySelectorAll('.colins').forEach(el => { el.hidden = true; }); }
// Senkrechte Linie mit „+“ zwischen zwei Spalten (eine pro offenem Bereich, wird bei Bedarf angelegt)
function showColIns(wrap, left, right, bereichId, afterId) {
 let line = wrap.querySelector(':scope > .colins');
 if (!line) {
  line = document.createElement('button');
  line.type = 'button';
  line.className = 'colins';
  line.dataset.act = 'newsubat';
  line.innerHTML = '<span aria-hidden="true">+</span>';
  wrap.append(line);
 }
 const box = wrap.getBoundingClientRect();
 const cols = wrap.querySelector('.cols').getBoundingClientRect();
 line.hidden = false;
 line.dataset.id = bereichId;
 line.dataset.after = afterId;
 line.setAttribute('aria-label', 'Neue Kategorie hier einfügen');
 line.title = 'Neue Kategorie hier einfügen';
 line.style.left = ((left + right) / 2 - box.left) + 'px';
 line.style.top = (cols.top - box.top) + 'px';
 line.style.height = cols.height + 'px';
}
document.addEventListener('pointermove', event => {
 if (event.pointerType !== 'mouse' || isNarrow()) return;
 const target = event.target;
 if (!target.closest) return;
 // Randpfeile
 const wrap = target.closest('#acc .cat.open .colwrap');
 document.querySelectorAll('.colwrap.near-l, .colwrap.near-r').forEach(w => { if (w !== wrap) w.classList.remove('near-l', 'near-r'); });
 if (wrap) {
  const r = wrap.getBoundingClientRect();
  wrap.classList.toggle('near-l', event.clientX - r.left < EDGE_NEAR);
  wrap.classList.toggle('near-r', r.right - event.clientX < EDGE_NEAR);
 }
 // Linie für eine neue Kategorie zwischen zwei Spalten
 if (!target.closest('.colins')) {
  let shown = false;
  const cols = wrap && !event.buttons && !target.closest('.colarrow') && !['dnd', 'treedrag', 'coldrag', 'catdrag'].some(c => document.body.classList.contains(c)) && wrap.querySelector('.cols');
  if (cols) {
   const columns = [...cols.children];
   for (let i = 0; i < columns.length - 1 && !shown; i++) {
    if (columns[i + 1].classList.contains('coladd')) break;
    const a = columns[i].getBoundingClientRect(), b = columns[i + 1].getBoundingClientRect();
    if (event.clientX >= a.right - 4 && event.clientX <= b.left + 4 && event.clientY >= a.top && event.clientY <= Math.max(a.bottom, b.bottom)) {
     showColIns(wrap, a.right, b.left, wrap.closest('.cat').dataset.cat, columns[i].dataset.area);
     shown = true;
    }
   }
  }
  if (!shown) hideColIns();
 }
 deskHover(event);
}, { passive: true });
document.documentElement.addEventListener('pointerleave', () => { setHot(null); hideColIns(); document.querySelectorAll('.colwrap.near-l, .colwrap.near-r').forEach(w => w.classList.remove('near-l', 'near-r')); });
function deskHover(event) {
 const target = event.target;
 if (state.view === 'heute' || !$('#modal').hidden || document.querySelector('.ctxmenu')
  || ['dnd', 'treedrag', 'coldrag', 'catdrag'].some(c => document.body.classList.contains(c))) { setHot(null); return; }
 // Mit gedrückter Taste (Ziehen, Markieren) bleibt alles, wie es ist
 if (event.buttons) return;
 if (target.closest('.rowins')) return;
 // 1.7.0: Über gespiegelten To-Dos keine „+“-Linien
 if (target.closest('.titem.mirror')) { setHot(null); return; }
 const col = target.closest('#acc .cat.open .col:not(.coladd)');
 if (!col || col.querySelector('.insrow, .tinsrow, .titem.editing, .chd.editing, .t.editing, .lt.editing')) { setHot(null); return; }
 const card = target.closest('.tc:not(.hc)');
 setHot(card ? rowSpot(col, card, event) : gapSpot(col, target, event));
 lastHoverY = event.clientY;
}
// 1.4.0: Kein Einrasten an den Bereichen mehr. Die Seite scrollt ganz normal; links und rechts bleibt ein
// fingerbreiter Rand frei, über dem das Mausrad immer die Seite (und nicht eine Spalte) bewegt.
// Feld „+ Neues To-Do“ am Ende einer Spalte: Enter = neue Karte ganz unten, Escape = leeren
document.addEventListener('keydown', event => {
 const input = event.target;
 if (!input.matches || !input.matches('.colnewin')) return;
 event.stopPropagation();
 if (event.key === 'Escape') { input.value = ''; input.blur(); return; }
 if (event.key !== 'Enter') return;
 event.preventDefault();
 colNewAdd(input);
}, true);
// Haken im Feld: Tippen soll das Feld nicht verlassen
document.addEventListener('pointerdown', event => {
 if (event.target.closest && event.target.closest('.cnok')) event.preventDefault();
});
/* ---------- 1.7.2: Themenkarte direkt anlegen ----------
   Langes Drücken (oder Rechtsklick) auf den Haken einer Eingabe (Schnelleingabe unten, Desktop-„+“, „+ Neues To-Do“
   am Spaltenende) zeigt „Als Themenkarte erstellen“. Der getippte Text wird dann nicht zum To-Do, sondern zum Kopf
   einer neuen, leeren Themenkarte; darin öffnet sich gleich das Feld für das erste To-Do.
   Am Desktop geht dasselbe mit Umschalt+Enter im Feld. */
/* 1.12.0 (Bo): Das Menü am Haken zeigt alle drei Arten (Einzel-To-Do, Liste, Themenkarte) und darunter den Schalter
   „Wiederholen“. pendingEntry merkt sich die Wahl für den Text, der gerade eingetragen wird (auch über die Frage nach
   dem Bereich hinweg). Liste = „Liste: “ vor dem Text. Mit „Wiederholen“ öffnet sich danach gleich „Wiederholen …“. */
/* ---------- 1.15.5: Gemeinsamer Kern aller Eingabefelder ----------
   Schnelleingabe, runder „+“-Knopf, Feld am Spaltenende und Feld unter einer Tagesspalte tragen alle über enterEntry
   ein. Jedes Feld sagt nur, wohin es geht (place); gleich ist überall:
   - leeres Feld: nichts eintragen, nur den Cursor hineinsetzen
   - Art (Einzel-To-Do, Liste, Themenkarte, Wiederholung) aus dem Menü am „+“ bzw. am Haken (createEntry)
   - Platz in der Spalte: unten, mit place.top oben (entryPrio)
   - Rückgängig möglich, dann speichern und neu anzeigen
   Fehlt die Kategorie, gilt der Eingangsort des Bereichs (eingangOf). Fragt ein Feld nach dem Bereich, dann über
   askBereich, und das gewählte Feld trägt danach mit diesem Bereich ein (enterWithBereich). */
// place = { cat, area, backlog, top, today, todayDay }. Gibt das neue To-Do bzw. die neue Karte zurück, null bei leerem Feld.
function enterEntry(input, place, asTheme = false) {
 const text = input.value.trim();
 if (!text) { input.focus({ preventScroll: true }); return null; }
 asTheme = asTheme || choiceKindOf(input) === 'theme';
 const cat = place.cat || '', area = place.area || '', backlog = !!place.backlog;
 undoSnapshot = snapshot();
 const extra = { goal: true, cat: cat || null, area: area || null, backlog, prio: entryPrio(cat, area, backlog, place.top) };
 if (place.today) Object.assign(extra, { today: true, todayDay: place.todayDay });
 const task = createEntry(text, extra, asTheme, input);
 input.value = '';
 save();
 render();
 return task;
}
// Platz einer neuen Karte in ihrer Spalte: höhere prio steht weiter oben, bei gleicher prio das ältere zuerst.
// Unten = kleinste prio (das Neue ist das jüngste), oben = eins mehr als die größte.
function entryPrio(cat, area, backlog, top = false) {
 const prios = allCards().filter(c => !c.done && !!c.backlog === backlog && isIn(c, cat, area)).map(c => c.prio);
 return top ? Math.max(0, ...prios) + 1 : Math.min(0, ...prios);
}
// Nach dem Eintragen am Spaltenende bzw. unter einer Tagesspalte: Themenkarte → Feld für ihr erstes To-Do, Liste →
// Feld für ihren ersten Punkt, sonst wieder ins selbe Feld (es wurde neu aufgebaut, darum per Selektor suchen)
function refocusAfterEntry(task, selector) {
 if (isCard(task) && task.theme && openTodoInsertIfShown(task)) return;
 if (isList(task) && focusListInput(task.id)) return;
 const again = document.querySelector(selector);
 if (again) { again.focus({ preventScroll: true }); again.scrollIntoView({ block: 'nearest' }); }
}
// „Zu welchem Bereich?“ über dem Haken bzw. „+“ des Felds, rechtsbündig (auch wenn die Tastatur offen ist).
// Die Wahl trägt aus genau diesem Feld ein (enterWithBereich).
let bereichAskSource = null;
function askBereich(input, anchor, asTheme) {
 const bereiche = state.cats;
 if (bereiche.length < 2) { enterWithBereich(input, bereiche[0] ? bereiche[0].id : '', asTheme); return; }
 bereichAskSource = input;
 const items = `<p class="qhq">Zu welchem Bereich?</p>` + bereiche.map(b => `<button role="menuitem" data-act="qheute" data-id="${b.id}"${asTheme ? ' data-theme="1"' : ''} style="--c:${b.color}"><i></i>${esc(b.name)}</button>`).join('');
 openPopMenu(anchor, items, 'Bereich wählen');
 const menu = document.querySelector('.ctxmenu');
 if (!menu) return;
 menu.classList.add('qhmenu');
 const r = anchor.getBoundingClientRect();
 menu.style.top = Math.max(8, r.top - menu.offsetHeight - 10) + 'px';
 menu.style.left = Math.max(8, Math.min(r.right - menu.offsetWidth, innerWidth - menu.offsetWidth - 8)) + 'px';
 if (document.activeElement !== input && input.value) input.focus({ preventScroll: true });
}
function enterWithBereich(input, bereichId, asTheme) {
 if (!input || !input.isConnected) return;
 if (input.id === 'qin') quickAdd(bereichId, asTheme);
 else if (input.matches('.daynewin')) dayNewAdd(input, bereichId, asTheme);
}
let pendingEntry = null;  // { text, kind: 'single' | 'list' | 'theme' }
// source = Eingabefeld, aus dem eingetragen wird: Seine Wahl im Menü am „+“ (entryChoice, 1.14.0) gilt, solange
// nicht das Menü am Haken (pendingEntry) etwas anderes sagt, und ist danach verbraucht.
function createEntry(text, extra, asTheme, source) {
 const pick = pendingEntry && pendingEntry.text === text ? pendingEntry : null;
 pendingEntry = null;
 const choice = source ? takeEntryChoice(source) : null;
 const kind = pick ? pick.kind : asTheme ? 'theme' : choice && choice.kind || 'single';
 let entry;
 if (kind === 'theme') {
  entry = newCard({ t: text, theme: true, cat: extra.cat || null, area: extra.area || null, backlog: !!extra.backlog, prio: extra.prio || 0 });
  if (extra.today) { entry.today = true; entry.todayDay = extra.todayDay || planDefaultDay(); }
 } else entry = createTask(kind === 'list' && !isList({ t: text }) ? 'Liste: ' + text : text, extra);
 if (choice && choice.rep) entry.rep = { days: choice.rep.daily ? [0, 1, 2, 3, 4, 5, 6] : [...choice.rep.days].sort(), from: todayKey(), end: 'never' };
 // 1.13.1 (Bo): Wird ein To-Do gleich mit Wiederholung angelegt und ist es heute dran, steht es sofort im Tagesplan
 // (nicht erst am nächsten fälligen Tag). applyRepeats ändert innerhalb eines Tages nur, was noch nicht dran war.
 if (validRep(entry.rep)) applyRepeats();
 return entry;
}
// Feld für das erste To-Do in der neuen Karte, wenn sie gerade zu sehen ist
function openTodoInsertIfShown(card) {
 if (!isCard(card) || !document.querySelector(`#acc .tc[data-id="${CSS.escape(card.id)}"]`)) return false;
 openTodoInsert(card.id, 'at', '');
 return true;
}
const SUBMIT_TICKS = '.qok, .fabok, .cnok';
const tickInputOf = tick => tick.matches('.qok') ? $('#qin') : tick.parentElement.querySelector('.fabin, .colnewin, .daynewin');
let themeSource = null;   // Feld, aus dem „Als Themenkarte erstellen“ eintragen soll
let tickPress = null;     // { timer, x, y } solange ein Haken gedrückt gehalten wird
function openThemeMenu(tick) {
 const input = tickInputOf(tick);
 if (!input) return;
 if (!input.value.trim()) { toast('Erst das Thema eintippen, dann den Haken lange drücken.'); input.focus({ preventScroll: true }); return; }
 themeSource = input;
 // 1.14.0 (Bo): ohne „Wiederholen“ (ein Tipp auf eine Art trägt sofort ein). Wiederholen geht im Menü am „+“.
 const kind = (k, label) => `<button role="menuitem" data-act="askind" data-kind="${k}">${KIND_ICONS[k]}${label}</button>`;
 openPopMenu(tick, `<p class="qhq">Eintragen als</p>` + kind('single', KIND_NAMES.single) + kind('list', KIND_NAMES.list) + kind('theme', KIND_NAMES.theme), 'Eintragen als');
 const menu = document.querySelector('.ctxmenu');
 if (!menu) return;
 menu.classList.add('thmenu');
 const color = tick.closest('[style*="--c"]')?.style.getPropertyValue('--c');
 if (color) menu.style.setProperty('--c', color);
 // Über dem Haken, rechtsbündig (wie die Bereichswahl der Schnelleingabe), auch wenn die Tastatur offen ist
 const r = tick.getBoundingClientRect();
 menu.style.top = Math.max(8, r.top - menu.offsetHeight - 8) + 'px';
 menu.style.left = Math.max(8, Math.min(r.right - menu.offsetWidth, innerWidth - menu.offsetWidth - 8)) + 'px';
 // Das Feld behält den Fokus (die Tastatur bleibt offen)
 input.focus({ preventScroll: true });
}
function addAsTheme(kind = 'theme') {
 const input = themeSource;
 themeSource = null;
 if (!input || !input.isConnected) return;
 const text = input.value.trim();
 pendingEntry = text ? { text, kind } : null;
 const asTheme = kind === 'theme';
 if (input.id === 'qin') quickAdd(undefined, asTheme);
 else if (input.matches('.fabin')) fabAdd(input, asTheme);
 else if (input.matches('.daynewin')) dayNewAdd(input, undefined, asTheme);
 else colNewAdd(input, asTheme);
}
const ICON_REPEAT_SMALL = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
 + '<path d="M2.42 8.51A10.2 10.2 0 0 1 21.24 7.69M18.3 5.62L21.24 7.69L21.56 4.1M21.58 15.49A10.2 10.2 0 0 1 2.76 16.31M5.7 18.38L2.76 16.31L2.44 19.9"/></svg>';
/* ---------- 1.14.0 (Bo): Menü am „+“ der Eingabe ----------
   Das „+“ links in einer Eingabe (Schnelleingabe unten am Handy, Feld am Spaltenende und unter den Tagesspalten am
   Desktop, Zeilen des runden „+“-Knopfs) öffnet die Wahl der Art (Einzel-To-Do, Liste, Themenkarte) und darunter
   kompakt „Wiederholen“ mit Täglich oder Wochentagen. Anders als am Haken trägt ein Tipp auf eine Art nichts ein:
   Er merkt sich die Wahl für das nächste Eintragen aus diesem Feld (entryChoice), und das Menü bleibt offen, damit
   man noch die Wiederholung einstellen kann. Zu geht es mit einem weiteren Tipp aufs „+“ (oder daneben, Escape).
   Solange eine Wahl gilt, steht statt des „+“ das Symbol der Art. createEntry verbraucht die Wahl. */
let entryChoice = null;   // { key, kind: null | 'single' | 'list' | 'theme', rep: null | { daily: bool, days: [0–6] } }
const entryKeyOf = input => input.id === 'qin' ? 'q'
 : input.matches('.fabin') ? 'fab:' + input.dataset.cat
 : input.matches('.daynewin') ? 'day:' + input.dataset.day
 : `col:${input.dataset.cat}|${input.dataset.area}`;
const choiceFor = key => entryChoice && entryChoice.key === key ? entryChoice : null;
const choiceKindOf = input => (choiceFor(entryKeyOf(input)) || {}).kind || null;
function takeEntryChoice(input) {
 const choice = choiceFor(entryKeyOf(input));
 if (choice) entryChoice = null;
 return choice;
}
const ICON_REPEAT_TINY = ICON_REPEAT_SMALL.replace(/width="18" height="18"/, 'width="11" height="11"').replace('stroke-width="2"', 'stroke-width="3"');
function kindButtonInner(key) {
 const choice = choiceFor(key);
 if (!choice) return ICON_PLUS_SMALL;
 if (!choice.kind) return ICON_REPEAT_SMALL;
 return KIND_ICONS[choice.kind] + (choice.rep ? `<i class="krep">${ICON_REPEAT_TINY}</i>` : '');
}
function kindButtonLabel(key) {
 const choice = choiceFor(key);
 if (!choice) return 'Art des neuen Eintrags wählen';
 return `Neuer Eintrag: ${choice.kind ? KIND_NAMES[choice.kind] : 'To-Do'}${choice.rep ? ', ' + kindRepText(choice.rep) : ''} (ändern)`;
}
const kindRepText = rep => rep.daily ? 'täglich' : 'jede Woche ' + [...rep.days].sort().map(d => WEEKDAY_NAMES[d]).join(', ');
function kindButtonHtml(cls, key) {
 return `<button type="button" class="${cls} kplus${choiceFor(key) ? ' kchosen' : ''}" data-act="kindmenu" data-id="${esc(key)}" aria-haspopup="menu"`
  + ` aria-label="${esc(kindButtonLabel(key))}">${kindButtonInner(key)}</button>`;
}
// Alle „+“ auf den Stand der Wahl bringen (nach dem Zeichnen und nach jeder Änderung im Menü)
function syncKindButtons() {
 document.querySelectorAll('[data-act="kindmenu"]').forEach(button => {
  const key = button.dataset.id;
  const inner = kindButtonInner(key);
  if (button.dataset.shown !== inner) { button.innerHTML = inner; button.dataset.shown = inner; }
  button.classList.toggle('kchosen', !!choiceFor(key));
  button.setAttribute('aria-label', kindButtonLabel(key));
 });
}
const kindAnchorOf = key => [...document.querySelectorAll('[data-act="kindmenu"]')].find(b => b.dataset.id === key && b.offsetParent !== null);
function kindMenuHtml(key) {
 const choice = choiceFor(key) || {};
 const rep = choice.rep;
 const kind = k => `<button role="menuitemradio" data-act="kindpick" data-kind="${k}" aria-checked="${choice.kind === k}">${KIND_ICONS[k]}${KIND_NAMES[k]}<b class="kmark" aria-hidden="true"></b></button>`;
 const pressed = (on, attrs, label) => `<button type="button" ${attrs} aria-pressed="${!!on}">${label}</button>`;
 return `<p class="qhq">Neuer Eintrag als</p>` + kind('single') + kind('list') + kind('theme')
  + `<hr><button role="menuitemcheckbox" class="repitem" data-act="kindrep" aria-checked="${!!rep}">${ICON_REPEAT_SMALL}Wiederholen<i></i></button>`
  + (rep ? `<div class="krepset"><div class="kmode" role="group" aria-label="Wie oft">`
    + pressed(rep.daily, 'data-act="kindmode" data-v="daily"', 'Täglich') + pressed(!rep.daily, 'data-act="kindmode" data-v="weekly"', 'Wochentage') + `</div>`
    + (rep.daily ? '' : `<div class="kdays" role="group" aria-label="Wochentage">`
      + WEEKDAY_NAMES.map((name, d) => pressed(rep.days.includes(d), `data-act="kindday" data-d="${d}"`, name)).join('') + `</div>`)
    + `</div>` : '');
}
// Über dem „+“, linksbündig; passt es oben nicht hin, darunter. Bleibt beim Wachsen (Wiederholen) unten stehen.
function placeKindMenu(menu, anchor) {
 if (!anchor) return;
 const r = anchor.getBoundingClientRect();
 const height = menu.offsetHeight, width = menu.offsetWidth;
 let top = r.top - height - 8;
 if (top < 8) top = Math.max(8, Math.min(r.bottom + 8, innerHeight - height - 8));
 menu.style.top = top + 'px';
 menu.style.left = Math.max(8, Math.min(r.left - 6, innerWidth - width - 8)) + 'px';
}
function openKindMenu(button) {
 const key = button.dataset.id;
 openPopMenu(button, kindMenuHtml(key), 'Art des neuen Eintrags');
 const menu = document.querySelector('.ctxmenu');
 if (!menu || popMenuKey !== menuKey(button)) return;  // war offen: der Tipp hat es geschlossen
 menu.classList.add('thmenu', 'kindmenu');
 menu.dataset.key = key;
 const color = button.closest('[style*="--c"]')?.style.getPropertyValue('--c');
 if (color) menu.style.setProperty('--c', color);
 placeKindMenu(menu, button);
}
function changeKindChoice(button) {
 const menu = button.closest('.kindmenu');
 if (!menu) return;
 const key = menu.dataset.key;
 const old = choiceFor(key);
 const choice = { key, kind: old ? old.kind : null, rep: old && old.rep ? { daily: old.rep.daily, days: [...old.rep.days] } : null };
 const act = button.dataset.act;
 if (act === 'kindpick') choice.kind = choice.kind === button.dataset.kind ? null : button.dataset.kind;
 else if (act === 'kindrep') choice.rep = choice.rep ? null : { daily: true, days: [weekdayOfKey(todayKey())] };
 else if (act === 'kindmode' && choice.rep) choice.rep.daily = button.dataset.v === 'daily';
 else if (act === 'kindday' && choice.rep) {
  const d = +button.dataset.d;
  const days = choice.rep.days;
  // Mindestens ein Wochentag bleibt an (sonst wäre es nie dran)
  if (days.includes(d)) { if (days.length > 1) days.splice(days.indexOf(d), 1); } else days.push(d);
 }
 entryChoice = choice.kind || choice.rep ? choice : (old ? null : entryChoice);
 const focused = document.activeElement && menu.contains(document.activeElement)
  ? `[data-act="${act}"]${button.dataset.kind ? `[data-kind="${button.dataset.kind}"]` : ''}${button.dataset.v ? `[data-v="${button.dataset.v}"]` : ''}${button.dataset.d ? `[data-d="${button.dataset.d}"]` : ''}` : null;
 menu.innerHTML = kindMenuHtml(key);
 placeKindMenu(menu, kindAnchorOf(key));
 if (focused) menu.querySelector(focused)?.focus({ preventScroll: true });
 syncKindButtons();
}
// Das „+“ nimmt beim Tippen keinen Fokus (sonst verschwindet es am Desktop wie beim Tippen ins Feld)
document.addEventListener('pointerdown', event => {
 if (event.target.closest && event.target.closest('.cnplus, .fabplus, .kindmenu')) event.preventDefault();
});
// Der Klick, der beim Loslassen nach dem langen Drücken auf den Haken noch kommt, trägt nichts ein
let tickHeld = null;
document.addEventListener('click', event => {
 if (!tickHeld) return;
 const held = tickHeld;
 tickHeld = null;
 if (held.contains(event.target)) { event.stopPropagation(); event.preventDefault(); }
}, true);
document.addEventListener('pointerdown', event => {
 clearTimeout(tickPress?.timer);
 tickPress = null;
 tickHeld = null;
 const tick = event.target.closest && event.target.closest(SUBMIT_TICKS);
 if (!tick || event.button > 0) return;
 tickPress = {
  x: event.clientX, y: event.clientY,
  timer: setTimeout(() => {
   tickPress = null;
   tickHeld = tick;
   noSelectUntil = Date.now() + 1000;
   if (navigator.vibrate) try { navigator.vibrate(10); } catch (e) {}
   openThemeMenu(tick);
  }, LONG_PRESS_MS)
 };
}, true);
document.addEventListener('pointermove', event => {
 if (tickPress && Math.hypot(event.clientX - tickPress.x, event.clientY - tickPress.y) > 10) { clearTimeout(tickPress.timer); tickPress = null; }
}, true);
['pointerup', 'pointercancel'].forEach(type => document.addEventListener(type, () => {
 if (tickPress) { clearTimeout(tickPress.timer); tickPress = null; }
}, true));
document.addEventListener('contextmenu', event => {
 const tick = event.target.closest && event.target.closest(SUBMIT_TICKS);
 if (!tick) return;
 event.preventDefault();
 if (!tickPress && !document.querySelector('.thmenu')) openThemeMenu(tick);
});
// Umschalt+Enter in einem der Felder = gleich als Themenkarte eintragen (am window, damit es vor den Enter-Regeln
// der einzelnen Felder drankommt)
window.addEventListener('keydown', event => {
 const input = event.target;
 if (event.key !== 'Enter' || !event.shiftKey || !input.matches || !input.matches('#qin, .fabin, .colnewin, .daynewin')) return;
 event.preventDefault();
 event.stopImmediatePropagation();
 if (!input.value.trim()) return;
 themeSource = input;
 addAsTheme();
}, true);
function colNewAdd(input, asTheme = false) {
 const { cat, area } = input.dataset;
 const task = enterEntry(input, { cat, area }, asTheme);
 if (!task) return;
 refocusAfterEntry(task, `#acc .colnewin[data-cat="${CSS.escape(cat)}"][data-area="${CSS.escape(area)}"]`);
}

// 1.13.0 (Bo), Desktop: Feld unter einer Tagesspalte. Enter = neues To-Do für diesen Tag, unten in der Spalte. Wie die
// Schnelleingabe im Tagesplan fragt es (bei mehr als einem Bereich) zuerst nach dem Bereich und legt das To-Do in
// dessen Sammlung (ohne Sammlung: erste Kategorie).
function dayNewAdd(input, bereichId, asTheme = false) {
 if (!input.value.trim()) { input.focus({ preventScroll: true }); return; }
 asTheme = asTheme || choiceKindOf(input) === 'theme';
 const bereiche = state.cats;
 if (bereichId === undefined && bereiche.length > 1) { askBereich(input, input.parentElement.querySelector('.cnok'), asTheme); return; }
 closeKatMenu();
 const bereich = getBereich(bereichId) || (bereiche.length === 1 ? bereiche[0] : null);
 const day = input.dataset.day;
 const task = enterEntry(input, { cat: bereich ? bereich.id : '', area: eingangOf(bereich), today: true, todayDay: day }, asTheme);
 if (!task) return;
 refocusAfterEntry(task, `#daylist .daynewin[data-day="${CSS.escape(day)}"]`);
}
document.addEventListener('keydown', event => {
 const input = event.target;
 if (!input.matches || !input.matches('.daynewin')) return;
 event.stopPropagation();
 if (event.key === 'Escape') { input.value = ''; input.blur(); return; }
 if (event.key !== 'Enter') return;
 event.preventDefault();
 dayNewAdd(input);
}, true);

/* ---------- Popup & Hinweis ---------- */
// buttonHtml(wert, beschriftung, art): Knopf für Popups. art 'pri' = Hauptknopf, 'ghost' = unauffällig
const buttonHtml = (value, label, kind = '') => `<button type="button" class="btn ${kind}" data-v="${value}">${label}</button>`;

// Liest alle Felder mit name="…" aus dem Popup, dazu unter _pre die Einträge der Vorher-Liste
function readModalValues(modalEl) {
 const values = {
  _pre: [...modalEl.querySelectorAll('.prerow')]
   .map(row => ({ t: row.querySelector('input').value.trim(), l: +row.dataset.l }))
   .filter(entry => entry.t)
 };
 modalEl.querySelectorAll('[name]').forEach(field => {
  if (field.type === 'radio') {
   if (field.checked) values[field.name] = field.value;
  } else if (field.type === 'checkbox') {
   values[field.name] = field.checked;
  } else {
   values[field.name] = field.value.trim();
  }
 });
 return values;
}
/* ---------- Zurück-Taste (Android, auch in der installierten App) ----------
   Ist ein Popup offen, legt die App einen eigenen Eintrag in den Verlauf („popup“).
   Die Zurück-Taste nimmt dann diesen Eintrag weg: Das schließt das Popup (wie „Abbrechen“).
   Wird ein Popup auf anderem Weg geschlossen (Knopf, Escape), nimmt die App ihren Eintrag selbst wieder weg.
   Version C 1.0.35: Am Handy fliegt man mit „Zurück“ nicht mehr aus der App. Unter allem liegen zwei eigene
   Einträge: „base“ und darüber „home“. Zurück ohne offenes Popup landet auf „base“, die App legt „home“
   sofort wieder darauf. Ist die Schnelleingabe ausgefahren, klappt sie zuerst ein. Zweimal schnell
   hintereinander fragt die App „App verlassen?“. Ja = die App geht wirklich zurück (bzw. schließt sich). */
let closeOpenModal = null;   // schließt das gerade offene Popup (wie Abbrechen)
let backGuard = false;       // liegt gerade ein eigener Eintrag im Verlauf?
let ignoreNextPop = false;   // nächstes popstate kommt von uns selbst (history.back), nichts tun
let leaving = false;         // „App verlassen?“ mit Ja beantwortet: alle eigenen Einträge überspringen
let lastHomeBack = 0;        // wann zuletzt „Zurück“ ohne offenes Popup gedrückt wurde
const EXIT_DOUBLE_MS = 700;  // so schnell hintereinander gilt als Doppeldruck
const layerOpen = () => !$('#modal').hidden;
// Nur am Handy bzw. als installierte App. Am Desktop-Browser bleibt „Zurück“ normal.
const exitGuardWanted = () => matchMedia('(hover:none)').matches || matchMedia('(display-mode: standalone)').matches;
function armExitGuard() {
 if (!exitGuardWanted()) return;
 try {
  const kind = history.state?.powerliste;
  if (kind === 'home') return;
  // Nach einem Neuladen mit offenem Popup: Der Eintrag wird zu „home“
  if (kind === 'popup') { history.replaceState({ powerliste: 'home' }, ''); return; }
  if (kind !== 'base') history.replaceState({ powerliste: 'base' }, '');
  history.pushState({ powerliste: 'home' }, '');
 } catch (e) {}
}
// Erst nach einem Moment prüfen: Oft folgt auf ein geschlossenes Popup sofort das nächste.
function syncBackGuard() {
 setTimeout(() => {
  if (layerOpen() && !backGuard) {
   try { history.pushState({ powerliste: 'popup' }, ''); backGuard = true; } catch (e) {}
  } else if (!layerOpen() && backGuard) {
   backGuard = false;
   ignoreNextPop = true;
   history.back();
  }
 }, 0);
}
addEventListener('popstate', () => {
 const kind = history.state?.powerliste;
 if (leaving) { if (kind === 'base' || kind === 'home') history.back(); return; }
 // 1.0.39: Steht man in einem Eingabefeld (Tastatur schon zu), beendet „Zurück“ zuerst nur die Eingabe
 if (!ignoreNextPop && isTyping()) {
  document.activeElement.blur();
  if (backGuard) { backGuard = false; syncBackGuard(); }  // Popup bleibt offen, Eintrag neu anlegen
  else if (kind === 'base') armExitGuard();
  return;
 }
 if (ignoreNextPop) {
  ignoreNextPop = false;
  // Wurde inzwischen schon das nächste Popup geöffnet, braucht es wieder einen Eintrag
  if (kind !== 'popup') { backGuard = false; syncBackGuard(); }
  return;
 }
 if (backGuard) {
  backGuard = false;
  if (!$('#modal').hidden && closeOpenModal) closeOpenModal(null);
  if (kind === 'base') armExitGuard();
  syncBackGuard();
  return;
 }
 if (kind === 'base') { armExitGuard(); backAtHome(); }
});
// „Zurück“ gedrückt, ohne dass ein Popup offen ist
function backAtHome() {
 if (closeQuickOptions()) return;
 const now = Date.now();
 if (now - lastHomeBack < EXIT_DOUBLE_MS) { lastHomeBack = 0; askLeave(); return; }
 lastHomeBack = now;
 toast('Zum Verlassen zweimal schnell „Zurück“ drücken.', false, true);
}
async function askLeave() {
 const r = await modal(`<h2>App verlassen?</h2><p>Deine Liste ist gespeichert.</p>`
  + `<div class="btns">${buttonHtml('', 'Nein', 'ghost')}${buttonHtml('yes', 'Ja', 'pri')}</div>`, { ask: true });
 if (r.v !== 'yes') return;
 // Erst den Eintrag des Popups wegnehmen lassen (syncBackGuard), dann über „home“ und „base“ zurück
 setTimeout(() => {
  leaving = true;
  history.back();
  // Ging es nicht weiter zurück (die App war der erste Eintrag), bleibt die App offen:
  // Dann schließt die nächste Zurück-Taste sie, ohne zu fragen.
  setTimeout(() => {
   if (document.visibilityState !== 'visible') return;
   leaving = false;
   try { window.close(); } catch (e) {}
   if (history.state?.powerliste !== 'base') return;
   toast('Noch einmal „Zurück“ drücken zum Schließen.', false, true);
  }, 700);
 }, 150);
}

// modal(html): zeigt ein Popup und wartet, bis es geschlossen wird. Ergebnis: {v, vals}
//   v = data-v des gedrückten Knopfs (null bei Escape/Klick daneben)
//   vals = Werte aller Felder mit name="…" im Popup, _pre = Einträge der Vorher-Liste
// Benutzung: const r = await modal(`<h2>…</h2> … ${buttonHtml('ok', 'Fertig', 'pri')}`); if (r.v === 'ok') …
// 1.6.0: Zwei Arten, auf Handy und Desktop gleich:
//   Overlay (Standard): fast ganzer Bildschirm, kleiner Rand rundum, X rechts oben. Einstellungen gelten sofort,
//     das X schließt. Nur beim Neu anlegen bzw. Verschieben gibt es zusätzlich einen Hauptknopf (X = verwerfen).
//   Frage ({ ask: true }): kleines Kästchen in der Mitte für Ja/Nein-Fragen wie „Löschen?“, ohne X.
// Die Tastatur geht nie von selbst auf: Der Cursor kommt erst, wenn man ins Feld tippt (Handy und Desktop).
// 1.15.0: sticky = true: Klick daneben schließt nicht (Overlay mit Entwurf, sonst wäre alles weg).
// data-enter="selektor" an einem Feld: Enter drückt diesen Knopf statt des Hauptknopfs.
function modal(html, { ask = false, sticky = false } = {}) {
 return new Promise(resolve => {
  const modalEl = $('#modal');
  const previousFocus = document.activeElement;
  $('#toast').hidden = true;
  modalEl.classList.toggle('ask', ask);
  modalEl.innerHTML = `<div class="box${ask ? ' askbox' : ''}" role="${ask ? 'alertdialog' : 'dialog'}" aria-modal="true" tabindex="-1">`
   + `${ask ? '' : `<button type="button" class="mclose" aria-label="Schließen" title="Schließen">${ICON_CLOSE}</button>`}${html}</div>`;
  modalEl.hidden = false;
  modalEl.querySelector('.box').scrollTop = 0;
  // Fokus aufs Popup selbst (nicht in ein Feld). Bei einer Frage auf den Hauptknopf, damit Enter antwortet.
  if (ask && !isTouch()) (modalEl.querySelector('.btn.pri') || modalEl.querySelector('button'))?.focus();
  else modalEl.querySelector('.box').focus({ preventScroll: true });

  const close = value => {
   if (closeOpenModal === close) closeOpenModal = null;
   const vals = readModalValues(modalEl);
   modalEl.hidden = true;
   modalEl.innerHTML = '';
   modalEl.onclick = null;
   document.removeEventListener('keydown', onKeyDown);
   previousFocus?.focus?.();
   resolve({ v: value, vals });
   syncBackGuard();
  };
  closeOpenModal = close;
  syncBackGuard();
  // Escape schließt. Enter im Titel oder in einer Vorher-Zeile fügt eine neue Vorher-Zeile an,
  // sonst drückt Enter den Hauptknopf.
  const onKeyDown = event => {
   if (event.key === 'Escape') close(null);
   if (event.key !== 'Enter' || !event.target.matches('input.field')) return;
   event.preventDefault();
   if (event.target.dataset.enter) { modalEl.querySelector(event.target.dataset.enter)?.click(); return; }
   const preList = modalEl.querySelector('.prelist');
   if (preList && event.target.name === 'text') { addPreRow(preList, null, 0); return; }
   if (preList && event.target.matches('.pre') && event.target.value.trim()) {
    const row = event.target.closest('.prerow');
    addPreRow(preList, row, +row.dataset.l);
    return;
   }
   const mainButton = modalEl.querySelector('.btn.pri');
   if (mainButton) close(mainButton.dataset.v);
   else event.target.blur();  // 1.6.0: Einstellungen gelten sofort, Enter schließt nur die Tastatur
  };
  document.addEventListener('keydown', onKeyDown);
  modalEl.onclick = event => {
   // Loslassen nach langem Drücken (Popup ging unter dem Finger auf) ist kein Klick ins Popup
   if (swallowHoldClick) { swallowHoldClick = false; return; }
   const rowButton = event.target.closest('[data-row]');
   if (rowButton) { preRowAction(rowButton); return; }
   if (event.target.closest('.mclose')) { close(null); return; }
   const button = event.target.closest('[data-v]');
   if (button) close(button.dataset.v);
   else if (event.target === modalEl && !sticky) close(null);
  };
 });
}
// Rückgängig: state auf den Stand vor der letzten Änderung (undoSnapshot) zurücksetzen.
// Version C 1.0.39: Der Knopf „Rückgängig“ erscheint nur noch, wenn etwas gelöscht oder geändert wurde,
// nicht beim Anlegen. undoSnapshot wird trotzdem auch beim Anlegen gesetzt.
function undoLast() {
 if (!undoSnapshot) return;
 state = JSON.parse(undoSnapshot);
 resetBeforeBaseline();
 save();
 render();
 $('#toast').hidden = true;
}
// toast: kurzer Hinweis unten, verschwindet nach 7 Sekunden.
// withUndo = true zeigt „Rückgängig“ (undoLast).
// 1.1.2: Am Handy erscheinen Hinweise nach Änderungen nicht mehr (sie störten mehr, als sie halfen). Nur was
// man wirklich wissen muss (important = true: Fehler, Kopieren, Zurück-Taste, neuer Tag, Synchronisation) kommt noch.
function toast(message, withUndo, important) {
 if (!important && isNarrow()) return;
 const toastEl = $('#toast');
 clearTimeout(toastTimer);
 toastEl.innerHTML = `<span>${message}</span>${withUndo ? '<button id="undo">Rückgängig</button>' : ''}`;
 toastEl.hidden = false;
 if (withUndo) {
  $('#undo').onclick = undoLast;
 }
 toastTimer = setTimeout(() => toastEl.hidden = true, 7000);
}

/* ---------- Vorher-Liste im Popup „Neues To-Do“ ----------
   Jede Zeile ist ein Vorher-To-Do. Einrückung (data-l = Ebene) heißt: kommt vor dem Eintrag darüber. */
const prePlaceholder = level => level ? 'Und davor?' : 'z. B. Einkaufen';
function preRowHtml(level) {
 return `<div class="prerow" data-l="${level}" style="--l:${level}">`
  + `<span class="grip" aria-hidden="true" title="Ziehen: hoch/runter = Reihenfolge, links/rechts = Ebene">${ICON_GRIP_WIDE}</span>`
  + `<input class="field pre" placeholder="${prePlaceholder(level)}" autocomplete="off" aria-label="Vorher-To-Do">`
  + `<button type="button" class="mini" data-row="ind" title="Kommt davor (einrücken)" aria-label="Kommt vor dem Eintrag darüber">↳</button>`
  + `<button type="button" class="mini" data-row="up" aria-label="Nach oben">↑</button>`
  + `<button type="button" class="mini" data-row="rm" aria-label="Entfernen">×</button></div>`;
}
// Der Teil im Popup mit Frage, Vorher-Liste und Hinweis. Bei einem Ziel: „Was gehört dazu?“
// (ein Ziel ist erreicht, wenn alle To-Dos erledigt sind). Bei einem To-Do: „Muss etwas anderes vorher passieren?“
function preListHtml() {
 return `<label class="lbl only-goal">Was gehört dazu? Welche To-Dos braucht es, damit das Ziel erreicht ist?</label>`
  + `<label class="lbl only-sub">Muss etwas anderes vorher passieren?</label><div class="prelist"></div>`
  + `<button type="button" class="link preadd" data-row="add"><span class="only-goal">+ To-Do</span><span class="only-sub">+ Vorher-To-Do</span></button>`
  + `<p class="prehint"><span class="only-goal">Das Ziel ist erreicht, wenn alles davon erledigt ist. </span>`
  + `Darf leer bleiben. Ziehen am Griff oder ↳: ein Eintrag muss vor dem darüber passieren.</p>`;
}
// Sorgt dafür, dass jede Zeile höchstens eine Ebene tiefer ist als die darüber
function fixLevels(list) {
 let previous = -1;
 list.querySelectorAll('.prerow').forEach(row => {
  const level = Math.min(+row.dataset.l, previous + 1);
  row.dataset.l = level;
  row.style.setProperty('--l', level);
  row.querySelector('input').placeholder = prePlaceholder(level);
  previous = level;
 });
}
// Neue Zeile einfügen (nach der Zeile `after`, sonst am Ende)
function addPreRow(list, after, level) {
 const temp = document.createElement('div');
 temp.innerHTML = preRowHtml(level);
 const row = temp.firstElementChild;
 if (after) after.after(row);
 else list.append(row);
 fixLevels(list);
 row.querySelector('input').focus();
}
// Knöpfe an den Zeilen: add = neue Zeile, rm = entfernen, up = nach oben, ind = einrücken
function preRowAction(button) {
 const list = $('#modal .prelist');
 const row = button.closest('.prerow');
 const action = button.dataset.row;
 if (action === 'add') { addPreRow(list, null, 0); return; }
 if (action === 'rm') {
  const neighbour = row.nextElementSibling || row.previousElementSibling;
  row.remove();
  fixLevels(list);
  (neighbour?.querySelector('input') || $('#modal .preadd'))?.focus();
  return;
 }
 if (action === 'up') {
  const previous = row.previousElementSibling;
  if (previous) { previous.before(row); fixLevels(list); }
  row.querySelector('input').focus();
  return;
 }
 if (action === 'ind') {
  const previous = row.previousElementSibling;
  const maxLevel = previous ? +previous.dataset.l + 1 : 0;
  const level = +row.dataset.l;
  row.dataset.l = level < maxLevel ? level + 1 : 0;
  fixLevels(list);
  row.querySelector('input').focus();
 }
}
// Legt die im Popup eingetippten Vorher-To-Dos an. Eingerückte Zeilen kommen vor die Zeile darüber.
function createPreTasks(root, entries, today) {
 const stack = [root];
 entries.forEach(({ t: title, l: level }) => {
  const depth = Math.min(level, stack.length - 1);
  const task = createTask(title, { today, backlog: !!root.backlog });
  linkBefore(stack[depth], task, 'hard');
  stack.length = depth + 1;
  stack.push(task);
 });
}

/* ---------- Version C: Popup „Neues To-Do“ wie eine Karte ----------
   Oben Bereich, Kategorie und „Erst mal ins Backlog“. Darunter eine Karte: Titel und Unter-To-Dos.
   Enter = nächstes Unter-To-Do (Enter in einer leeren Zeile legt alles an), Tab = kommt davor (eine Ebene
   tiefer), Umschalt+Tab = eine Ebene zurück, Rücktaste in leerer Zeile = Zeile weg.
   „+“ zwischen den Zeilen wie auf der Karte. Die Zeilen sind .prerow, readModalValues liest sie als _pre. */
function newRowHtml(level) {
 return `<div class="prerow nrow" data-l="${level}" style="--l:${level}"><span class="ncheck" aria-hidden="true"></span>`
  + `<input class="field pre" placeholder="Unter-To-Do" autocomplete="off" aria-label="Unter-To-Do">`
  + `<button type="button" class="mini del" data-nrow="rm" aria-label="Zeile entfernen">${ICON_TRASH}</button></div>`;
}
// Ebenen in Ordnung bringen und die „+“-Streifen neu setzen
function refreshNewRows(list) {
 list.querySelectorAll('.nins').forEach(x => x.remove());
 const rows = [...list.querySelectorAll('.nrow')];
 let previous = -1;
 rows.forEach(row => {
  const level = Math.max(0, Math.min(+row.dataset.l, previous + 1));
  row.dataset.l = level;
  row.style.setProperty('--l', level);
  previous = level;
 });
 const strip = level => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'ins nins';
  b.dataset.nlevel = level;
  b.style.setProperty('--l', level);
  b.setAttribute('aria-label', 'Hier ein Unter-To-Do einfügen');
  b.innerHTML = insertLabelHtml('Unter-To-Do');
  return b;
 };
 list.prepend(strip(0));
 rows.forEach((row, i) => {
  const level = +row.dataset.l;
  row.after(strip(level + 1));             // direkt darunter: kommt davor (eine Ebene tiefer)
  let j = i;
  while (j + 1 < rows.length && +rows[j + 1].dataset.l > level) j++;
  let anchor = rows[j];
  while (anchor.nextElementSibling && anchor.nextElementSibling.classList.contains('nins')) anchor = anchor.nextElementSibling;
  anchor.after(strip(level));               // nach allem, was dazugehört: gleiche Ebene
 });
}
function addNewRow(list, where, level) {
 const temp = document.createElement('div');
 temp.innerHTML = newRowHtml(level);
 const row = temp.firstElementChild;
 if (where && where.classList.contains('nins')) where.replaceWith(row);
 else if (where) where.after(row);
 else list.append(row);
 refreshNewRows(list);
 row.querySelector('input').focus();
 return row;
}
/* ---------- Version C 1.0.35, Handy: Popup „Neues To-Do“ für mehrere To-Dos ----------
   Enter legt kein Unter-To-Do an, sondern ein weiteres To-Do (eigene Karte). Unter der Zeile, in der man
   gerade tippt, steht eine Leiste „+ davor / + danach“:
   davor  = neue Zeile eine Ebene tiefer direkt darunter (muss vorher passieren),
   danach = neue Zeile an die Stelle dieser Zeile, die Zeile selbst rutscht eine Ebene tiefer
            (das neue To-Do braucht dann dieses). Bei der obersten Zeile wird das neue zum Titel der Karte.
   Enter in einer leeren Zeile = fertig (Anlegen). Rücktaste in einer leeren Zeile = Zeile weg.
   Gilt am Handy (bis 600 px). Am Desktop bleibt das Popup wie bisher (newTaskDialog). */
const isNarrow = () => matchMedia('(max-width:600px)').matches;
// 1.2.0: Bedienung nach Eingabegerät, Aussehen nach Breite. isTouch = Gerät ohne Maus (kein Drüberfahren).
const isTouch = () => matchMedia('(hover:none)').matches;
const M_PLACEHOLDER = { top: 'Was ist zu tun?', before: 'Was muss vorher passieren?', after: 'Was kommt danach?' };
function mRowHtml(level, kind = level ? 'before' : 'top') {
 return `<div class="mrow" data-l="${level}" style="--l:${level}"><span class="ncheck" aria-hidden="true"></span>`
  + `<input class="field mrin" placeholder="${M_PLACEHOLDER[kind]}" autocomplete="off" enterkeyhint="done" aria-label="${level ? 'Unter-To-Do' : 'To-Do'}">`
  + `<button type="button" class="mini del" data-mrow="rm" aria-label="Zeile entfernen">${ICON_TRASH}</button></div>`;
}
const mCardHtml = () => `<div class="ncard mcard">${mRowHtml(0)}</div>`;
// Rows einer Karte: die oberste (Ebene 0) ist der Titel, darunter die Unter-To-Dos mit Ebenen
const mRows = card => [...card.querySelectorAll('.mrow')];
function mSetLevel(row, level) {
 row.dataset.l = level;
 row.style.setProperty('--l', level);
 row.querySelector('input').setAttribute('aria-label', level ? 'Unter-To-Do' : 'To-Do');
}
// Die Zeile und alles, was zu ihr gehört (die tieferen Zeilen direkt darunter)
function mSubtree(row) {
 const rows = mRows(row.closest('.mcard'));
 const i = rows.indexOf(row);
 const level = +row.dataset.l;
 let j = i;
 while (j + 1 < rows.length && +rows[j + 1].dataset.l > level) j++;
 return rows.slice(i, j + 1);
}
// Leiste „+ davor / + danach“ unter die Zeile setzen, in der man gerade ist
function mShowBar(row) {
 const box = row.closest('.mcards');
 box.querySelectorAll('.mbar').forEach(x => x.remove());
 box.querySelectorAll('.mrow.cur').forEach(x => x.classList.remove('cur'));
 row.classList.add('cur');
 const bar = document.createElement('div');
 bar.className = 'mbar nbar';
 bar.style.marginLeft = `calc(30px + ${+row.dataset.l} * 22px)`;
 bar.innerHTML = '<button type="button" data-madd="before"><span aria-hidden="true">+</span>davor</button>'
  + '<button type="button" data-madd="after"><span aria-hidden="true">+</span>danach</button>';
 row.after(bar);
}
function mFocus(row) {
 const input = row.querySelector('input');
 input.focus();
 mShowBar(row);
}
function mAdd(row, where) {
 const temp = document.createElement('div');
 const level = +row.dataset.l;
 if (where === 'before') {
  temp.innerHTML = mRowHtml(level + 1, 'before');
  row.after(temp.firstElementChild);
  mFocus(row.nextElementSibling.classList.contains('mbar') ? row.nextElementSibling.nextElementSibling : row.nextElementSibling);
  return;
 }
 // danach: neue Zeile an diese Stelle, die Zeile mit allem darunter eine Ebene tiefer
 const subtree = mSubtree(row);
 temp.innerHTML = mRowHtml(level, level ? 'after' : 'top');
 const fresh = temp.firstElementChild;
 if (!level) fresh.querySelector('input').placeholder = M_PLACEHOLDER.after;
 row.before(fresh);
 subtree.forEach(r => mSetLevel(r, +r.dataset.l + 1));
 mFocus(fresh);
}
// Neue Karte (weiteres To-Do) nach der Karte von row
function mAddCard(afterCard) {
 const temp = document.createElement('div');
 temp.innerHTML = mCardHtml();
 const card = temp.firstElementChild;
 afterCard.after(card);
 mFocus(card.querySelector('.mrow'));
 card.scrollIntoView({ block: 'nearest' });
}
function mRemove(row) {
 const card = row.closest('.mcard');
 const rows = mRows(card);
 const i = rows.indexOf(row);
 const cards = [...card.parentElement.querySelectorAll('.mcard')];
 let target;
 if (rows.length === 1) {
  if (cards.length === 1) { row.querySelector('input').value = ''; mFocus(row); return; }
  const k = cards.indexOf(card);
  const neighbour = cards[k - 1] || cards[k + 1];
  card.remove();
  target = mRows(neighbour).at(-1);
 } else {
  // Was darunter hing, rückt eine Ebene hoch (nichts geht verloren)
  mSubtree(row).slice(1).forEach(r => mSetLevel(r, Math.max(0, +r.dataset.l - 1)));
  row.remove();
  const rest = mRows(card);
  if (+rest[0].dataset.l !== 0) mSetLevel(rest[0], 0);
  target = rest[Math.max(0, i - 1)];
 }
 card.parentElement?.querySelectorAll('.mbar').forEach(x => x.remove());
 mFocus(target);
}
// Liest alle Karten: [{ t, pre: [{ t, l }] }]. Leere Zeilen fallen weg, die Ebenen bleiben stimmig.
function mReadCards(box) {
 return [...box.querySelectorAll('.mcard')].map(card => {
  let entries = mRows(card).map(row => ({ t: row.querySelector('input').value.trim(), l: +row.dataset.l })).filter(e => e.t);
  if (!entries.length) return null;
  const top = entries[0];
  const base = top.l;
  entries = entries.slice(1).map(e => ({ t: e.t, l: Math.max(0, e.l - base - 1) }));
  return { t: top.t, pre: entries };
 }).filter(Boolean);
}
async function newTasksDialogMobile(text = '', place = currentPlace()) {
 const bereich = getBereich(place.split('|')[0]);
 let result = [];
 const pending = modal(`<h2>Neues To-Do</h2>
  ${placePickerHtml(place)}
  <label class="opt"><input type="checkbox" name="bl"> Erst mal ins Backlog</label>
  <div class="mcards" style="--c:${bereich ? bereich.color : GRAY}">${mCardHtml()}</div>
  <p class="prehint">Enter: nächstes To-Do · „+ davor“ / „+ danach“ unter der Zeile: was vorher oder danach passiert · Enter in leerer Zeile: fertig</p>
  <div class="btns">${buttonHtml('ok', 'Anlegen', 'pri')}</div>`);
 const modalEl = $('#modal');
 const box = modalEl.querySelector('.mcards');
 const first = box.querySelector('.mrow');
 first.querySelector('input').value = text;
 // 1.2.1: Am Handy keine Tastatur von selbst (siehe modal)
 if (isTouch()) mShowBar(first); else mFocus(first);
 const listening = new AbortController();
 const once = { signal: listening.signal };
 modalEl.querySelector('[data-pick=cat]').addEventListener('change', event => {
  const chosen = getBereich(event.target.value);
  box.style.setProperty('--c', chosen ? chosen.color : GRAY);
 });
 // Vor dem Schließen die Karten lesen (danach ist das Popup leer)
 modalEl.addEventListener('click', event => {
  if (event.target.closest('.btn.pri')) result = mReadCards(box);
  const add = event.target.closest('[data-madd]');
  if (add) { event.stopPropagation(); mAdd(box.querySelector('.mrow.cur') || mRows(box).at(-1), add.dataset.madd); return; }
  const remove = event.target.closest('[data-mrow="rm"]');
  if (remove) { event.stopPropagation(); mRemove(remove.closest('.mrow')); }
 }, { capture: true, signal: listening.signal });
 // Tippen auf „+ davor/danach“ soll die Tastatur nicht erst zu- und dann wieder aufklappen
 modalEl.addEventListener('pointerdown', event => { if (event.target.closest('[data-madd]')) event.preventDefault(); }, once);
 modalEl.addEventListener('focusin', event => {
  const row = event.target.closest && event.target.closest('.mrow');
  if (row && !row.classList.contains('cur')) mShowBar(row);
 }, once);
 modalEl.addEventListener('keydown', event => {
  const input = event.target;
  const row = input.closest && input.closest('.mrow');
  if (!row) return;
  if (event.key === 'Enter') {
   event.preventDefault();
   event.stopPropagation();
   if (!input.value.trim()) { modalEl.querySelector('.btn.pri').click(); return; }
   mAddCard(row.closest('.mcard'));
  } else if (event.key === 'Backspace' && !input.value) {
   event.preventDefault();
   mRemove(row);
  }
 }, once);
 const r = await pending;
 listening.abort();
 if (r.v !== 'ok' || !result.length) return false;
 undoSnapshot = snapshot();
 const today = state.view === 'heute';
 const [cat, area] = r.vals.place.split('|');
 const now = Date.now();
 let subs = 0;
 result.forEach((entry, i) => {
  // created + i: die To-Dos stehen in der Spalte in der Reihenfolge, in der sie getippt wurden
  const created = createTask(entry.t, { goal: true, cat: cat || null, area: area || null, today, backlog: !!r.vals.bl && !today, created: now + i });
  if (isList(created)) entry.pre.forEach(e => addListItem(created, e.t));
  else createPreTasks(created, entry.pre, today);
  subs += entry.pre.length;
 });
 save();
 render();
 const n = result.length;
 return true;
}
async function newTaskDialog(text = '', place = currentPlace()) {
 if (isNarrow()) return newTasksDialogMobile(text, place);
 const bereich = getBereich(place.split('|')[0]);
 const pending = modal(`<h2>Neues To-Do</h2>
  ${placePickerHtml(place)}
  <label class="opt"><input type="checkbox" name="bl"> Erst mal ins Backlog</label>
  <div class="ncard" style="--c:${bereich ? bereich.color : GRAY}">
   <div class="nhead"><span class="ncheck" aria-hidden="true"></span><input class="field ntitle" name="text" value="${esc(text)}" placeholder="Was ist zu tun?" autocomplete="off" enterkeyhint="done" aria-label="Titel"></div>
   <div class="nlist"></div>
  </div>
  <p class="prehint">Enter: nächstes Unter-To-Do · Tab: kommt davor (eine Ebene tiefer) · Umschalt+Tab: zurück · Enter in leerer Zeile: fertig</p>
  <div class="btns">${buttonHtml('ok', 'Anlegen', 'pri')}</div>`);
 const modalEl = $('#modal');
 const list = modalEl.querySelector('.nlist');
 refreshNewRows(list);
 // Die Zuhörer gelten nur für dieses Popup (sonst sammeln sie sich bei jedem Öffnen an)
 const listening = new AbortController();
 const once = { signal: listening.signal };
 // Farbe der Karte folgt dem gewählten Bereich
 modalEl.querySelector('[data-pick=cat]').addEventListener('change', event => {
  const chosen = getBereich(event.target.value);
  modalEl.querySelector('.ncard').style.setProperty('--c', chosen ? chosen.color : GRAY);
 });
 modalEl.addEventListener('click', event => {
  const strip = event.target.closest('.nins');
  if (strip) { event.stopPropagation(); addNewRow(list, strip, +strip.dataset.nlevel); return; }
  const remove = event.target.closest('[data-nrow="rm"]');
  if (remove) {
   event.stopPropagation();
   const row = remove.closest('.nrow');
   row.remove();
   refreshNewRows(list);
  }
 }, { capture: true, signal: listening.signal });
 modalEl.addEventListener('keydown', event => {
  const input = event.target;
  if (input.name === 'text' && event.key === 'Enter') {
   event.preventDefault();
   event.stopPropagation();
   const first = list.querySelector('.nrow input');
   if (first) first.focus();
   else addNewRow(list, list.querySelector('.nins'), 0);
   return;
  }
  const row = input.closest && input.closest('.nrow');
  if (!row) return;
  const level = +row.dataset.l;
  if (event.key === 'Enter') {
   event.preventDefault();
   event.stopPropagation();
   if (!input.value.trim()) { modalEl.querySelector('.btn.pri').click(); return; }
   // Neue Zeile auf gleicher Ebene, hinter allem, was zu dieser Zeile gehört
   const rows = [...list.querySelectorAll('.nrow')];
   let j = rows.indexOf(row);
   while (j + 1 < rows.length && +rows[j + 1].dataset.l > level) j++;
   addNewRow(list, rows[j], level);
  } else if (event.key === 'Tab') {
   event.preventDefault();
   event.stopPropagation();
   row.dataset.l = event.shiftKey ? Math.max(0, level - 1) : level + 1;
   refreshNewRows(list);
   input.focus();
  } else if (event.key === 'Backspace' && !input.value) {
   event.preventDefault();
   const rows = [...list.querySelectorAll('.nrow')];
   const previous = rows[rows.indexOf(row) - 1];
   row.remove();
   refreshNewRows(list);
   (previous ? previous.querySelector('input') : modalEl.querySelector('.ntitle')).focus();
  }
 }, once);
 const r = await pending;
 listening.abort();
 if (r.v !== 'ok' || !r.vals.text) return false;
 undoSnapshot = snapshot();
 // Im Tab „Heute“ angelegte To-Dos kommen gleich nach „Heute“
 const today = state.view === 'heute';
 const [cat, area] = r.vals.place.split('|');
 const created = createTask(r.vals.text, { goal: true, cat: cat || null, area: area || null, today, backlog: !!r.vals.bl && !today });
 const count = r.vals._pre.length;
 // Titel „Liste: …“: die Zeilen werden Punkte der Liste statt Unter-To-Dos
 if (isList(created)) r.vals._pre.forEach(entry => addListItem(created, entry.t));
 else createPreTasks(created, r.vals._pre, today);
 save();
 render();
 return true;
}

/* ---------- Ziehen mit Maus oder Finger ---------- */
/* 1.8.7: Gemeinsames Grundgerüst. Alle Zieh-Stellen laufen über startDrag(), damit sich Ziehen überall gleich anfühlt:
   - Start: erst ab DRAG_START px Bewegung zählt es als Ziehen, sonst bleibt es ein Klick.
     Am Finger vorher kurz halten (HOLD_MS), wer gleich wischt, scrollt normal.
   - Anheben: Entweder hebt sich das Element selbst an und folgt dem Zeiger, die anderen rücken sanft zur Seite
     (mode 'lift': Tagesplan, Listenpunkte, Vorher-Liste), oder ein angehobenes Schwebebild folgt dem Zeiger und
     das Original wird blass (mode 'ghost': Karten, To-Dos, Spalten, Bereiche; dort zeigt eine Linie das Ziel).
   - Rand-Scrollen: Am Rand scrollt es weiter, auch wenn der Zeiger stillhält. Oben/unten die Seite oder der
     Bereich, in dem man zieht (z. B. eine Spalte), je näher am Rand, desto schneller. Links/rechts die Spalten
     (scrollX): Zeigt das Fenster nur eine Spalte (Handy), kommt nach kurzem Hinhalten (DRAG_PAGE_MS) genau die
     nächste, sonst gleitet es stufenlos.
   - Aufräumen und Abbruch: Schwebebild, Linie und Klassen verschwinden. Esc oder ein vom Browser abgebrochenes
     Ziehen (pointercancel) ändern nichts. Das Loslassen nach dem Ziehen zählt nicht als Klick.
   Wohin etwas kommt (Ziel, Einsortieren), entscheidet jede Stelle selbst: move() beim Bewegen, drop() beim Loslassen. */
const DRAG_START = 4;        // so weit (px) bewegen, bis es als Ziehen zählt
const DRAG_EDGE = 44;        // so nah am Rand (px) beginnt das Mitscrollen
const DRAG_PAGE_MS = 450;    // so lange am Rand hinhalten, bis am Handy die nächste Spalte kommt
const HOLD_MS = 320;         // Finger: so lange halten, bis es sich anhebt (auch an Bereichsköpfen)
const HOLD_SLOP = 10;        // Finger: so weit darf er sich beim Halten bewegen, sonst ist es Scrollen
let activeDrag = null;       // das laufende Ziehen (für Esc und isBusy)
let touchDragging = false;   // während des Ziehens mit dem Finger: Seite nicht scrollen lassen
// Wie schnell es am Rand scrollt (px pro Bild), je tiefer im Randbereich, desto schneller
const edgeStep = depth => Math.min(22, 4 + Math.max(0, depth) / 2);
// Schild mit Namen, das dem Zeiger folgt (Schwebebild für To-Dos, Spalten und Bereiche)
function dragTag(text, color, extraClass = '') {
 const tag = document.createElement('div');
 tag.className = 'colghost dragghost ' + extraClass;
 tag.textContent = text;
 tag.style.setProperty('--c', color);
 return tag;
}
// Natürliche Lage eines Elements ohne laufende Gleit-Animation, damit beim Einsortieren nichts hin- und herspringt
function naturalBox(el) {
 const box = el.getBoundingClientRect();
 const transform = getComputedStyle(el).transform;
 const m = new DOMMatrixReadOnly(transform === 'none' ? undefined : transform);
 return { top: box.top - m.m42, bottom: box.bottom - m.m42, height: box.height };
}
// Findet das erste Element in `items`, über dessen Mitte der Zeiger (Höhe y) steht
function itemBelow(items, dragged, y) {
 for (const item of items) {
  if (item === dragged) continue;
  const box = naturalBox(item);
  if (y < box.top + box.height / 2) return item;
 }
 return null;
}
// Oben/unten am Rand: erst der Bereich unter dem Zeiger, der selbst scrollt (Spalte, Popup), dann die Seite.
// Gibt true zurück, wenn sich etwas bewegt hat.
function dragScrollY(x, y) {
 for (let el = document.elementFromPoint(x, y); el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
  const overflow = getComputedStyle(el).overflowY;
  if ((overflow !== 'auto' && overflow !== 'scroll') || el.scrollHeight <= el.clientHeight + 1) continue;
  const box = el.getBoundingClientRect();
  const before = el.scrollTop;
  if (y < box.top + DRAG_EDGE) el.scrollTop -= edgeStep(box.top + DRAG_EDGE - y);
  else if (y > box.bottom - DRAG_EDGE) el.scrollTop += edgeStep(y - box.bottom + DRAG_EDGE);
  if (el.scrollTop !== before) return true;
  break;
 }
 // Seite: oben unter der Kopfzeile, unten über der Leiste mit dem runden Knopf etwas mehr Platz
 const top = 60, bottom = 80;
 const before = scrollY;
 if (y < top) scrollBy(0, -edgeStep(top - y));
 else if (y > innerHeight - bottom) scrollBy(0, edgeStep(y - innerHeight + bottom));
 return scrollY !== before;
}
// Eine Spalte weiter (Handy): Kategorie-Spalten über goToColumn, sonst um eine Spaltenbreite
function pageColumns(scroller, side) {
 if (scroller.id === 'cols') {
  const index = currentColumn + side;
  if (index < 0 || index > scroller.children.length - 1) return false;
  goToColumn(index);
  return true;
 }
 const width = scroller.firstElementChild.getBoundingClientRect().width + (parseFloat(getComputedStyle(scroller).columnGap) || 0);
 const left = Math.round(scroller.scrollLeft / width + side) * width;
 if (left < 0 || left > scroller.scrollWidth - scroller.clientWidth + 2) return false;
 scroller.scrollTo({ left, behavior: state.anim ? 'smooth' : 'auto' });
 return true;
}
// Spalten-Bereich, der beim Ziehen seitlich mitscrollt: der aufgeklappte Bereich unter dem Zeiger (sonst der aktuelle)
function colsAt(y) {
 const all = [...document.querySelectorAll('#acc .cat.open .cols')];
 const hit = all.find(el => { const box = el.getBoundingClientRect(); return y >= box.top && y <= box.bottom; });
 const cols = hit || $('#cols');
 return cols && cols.scrollWidth > cols.clientWidth + 4 ? cols : null;
}
/* startDrag(event, options) – event ist das pointerdown (oder etwas mit clientX, clientY, pointerType).
   options:
    source     das gezogene Element
    mode       'lift' (Element hebt sich an und folgt) oder 'ghost' (Schwebebild folgt, Original wird blass)
    ghost      bei 'ghost': das Schwebebild; ghostAt 'grab' = bleibt da, wo man es angefasst hat (Kopie einer Karte),
               sonst ein Schild über dem Zeiger (so bleiben Linie und Hinweis darunter frei)
    others     bei 'lift': () => die Elemente, die beim Einsortieren zur Seite gleiten (d.slide)
    followX    bei 'lift': false = folgt nur senkrecht (Vorher-Liste: waagerecht wählt man dort die Ebene)
    bodyClass  Klasse am body während des Ziehens (für die Gestaltung der Ablageziele)
    scrollX    () => Element, das seitlich mitscrollt (oder null)
    move(d)    nach jeder Bewegung und nach jedem Mitscrollen (d.x, d.y = Zeiger)
    drop(d)    beim Loslassen, wenn gezogen und nicht abgebrochen wurde
    end(d)     immer zum Schluss (eigenes Aufräumen; d.moved, d.cancelled)
    cancel(d)  bei Abbruch nach dem Ziehen (z. B. Reihenfolge zurücksetzen). Bei 'lift' kehrt das Element
               automatisch an seinen alten Platz zurück. */
function startDrag(event, o) {
 const source = o.source;
 const d = {
  x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY,
  touch: event.pointerType && event.pointerType !== 'mouse',
  moved: false, cancelled: false, running: true, paging: false, edgeSide: 0, edgeSince: 0,
  // Linie, die zeigt, wo etwas landet (farbig, optional mit Beschriftung)
  line: null,
  showLine(left, width, top, label = '', chain = false) {
   if (!this.line) {
    this.line = document.createElement('div');
    this.line.className = 'treeline';
    this.line.style.setProperty('--c', o.color || getComputedStyle(source).getPropertyValue('--c'));
   }
   Object.assign(this.line.style, { left: left + 'px', width: width + 'px', top: top - 1 + 'px' });
   if (label) this.line.dataset.label = label; else delete this.line.dataset.label;
   this.line.classList.toggle('chain', chain);
   if (!this.line.isConnected) document.body.append(this.line);
  },
  hideLine() { this.line?.remove(); },
  // DOM ändern und die Elemente (bei 'lift' sonst o.others) von ihrer alten Stelle sanft hingleiten lassen
  slide(fn, els = o.others ? o.others() : []) {
   if (!state.anim || !els.length) { fn(); return; }
   els = els.filter(el => el !== source);
   const before = new Map(els.map(el => [el, naturalBox(el).top]));
   fn();
   before.forEach((top, el) => {
    const shift = top - naturalBox(el).top;
    if (Math.abs(shift) > 1) el.animate([{ transform: `translateY(${shift}px)` }, { transform: 'none' }], { duration: 180, easing: 'ease-out' });
   });
  },
  // nach dem Hingleiten beim Loslassen (sonst bricht die Animation ab)
  later(fn) { if (this.settle) setTimeout(fn, this.settle); else fn(); },
  settle: 0
 };
 activeDrag = d;
 const lift = o.mode === 'lift';
 const ghost = o.ghost || null;
 const home = { parent: source.parentNode, next: source.nextSibling };
 const scroller = o.scrollX ? o.scrollX() : null;
 // Abstand zwischen Zeiger und Element, damit es nicht zum Zeiger springt
 const box0 = source.getBoundingClientRect();
 const grabX = d.x - (box0.left + box0.width / 2), grabY = d.y - (box0.top + box0.height / 2);
 const offX = d.x - box0.left, offY = d.y - box0.top;
 let dx = 0, dy = 0;
 const follow = () => {
  if (lift) {
   const box = source.getBoundingClientRect();
   // Mitte ohne die aktuelle Verschiebung (scale und rotate verschieben die Mitte nicht)
   const cx = box.left + box.width / 2 - dx, cy = box.top + box.height / 2 - dy;
   dx = o.followX === false ? 0 : d.x - grabX - cx;
   dy = d.y - grabY - cy;
   source.style.setProperty('--dx', dx + 'px');
   source.style.setProperty('--dy', dy + 'px');
  } else if (ghost && ghost.isConnected) {
   if (o.ghostAt === 'grab') {
    ghost.style.left = d.x - offX + 'px';
    ghost.style.top = d.y - offY + 'px';
   } else {
    ghost.style.left = Math.max(4, Math.min(d.x - 24, innerWidth - ghost.offsetWidth - 4)) + 'px';
    ghost.style.top = d.y - 64 + 'px';
   }
  }
 };
 // Anheben: 'lift' sofort beim Aufnehmen, am Finger (nach dem Halten) auch das Original bei 'ghost'
 if (lift) source.classList.add('dragging', 'dlift');
 else if (d.touch) source.classList.add('held');
 if (d.touch) touchDragging = true;
 if (ghost && o.ghostAt === 'grab') Object.assign(ghost.style, { width: box0.width + 'px', left: box0.left + 'px', top: box0.top + 'px', margin: 0 });
 const begin = () => {
  d.moved = true;
  document.body.classList.add('dragging-now');
  if (o.bodyClass) document.body.classList.add(o.bodyClass);
  if (scroller) scroller.classList.add('dragx');  // während des Ziehens rastet nichts ein
  if (!lift) {
   source.classList.remove('held');
   source.classList.add('src-drag');
   if (ghost) document.body.append(ghost);
  }
 };
 // Rand-Scrollen, läuft jedes Bild, solange gezogen wird
 const scrollEdges = now => {
  let scrolled = dragScrollY(d.x, d.y);
  if (scroller) {
   const box = scroller.getBoundingClientRect();
   const side = d.x < box.left + DRAG_EDGE ? -1 : d.x > box.right - DRAG_EDGE ? 1 : 0;
   const single = scroller.firstElementChild && scroller.firstElementChild.getBoundingClientRect().width > box.width * 0.8;
   if (side !== d.edgeSide) { d.edgeSide = side; d.edgeSince = now; }
   if (side && single) {
    // Handy: eine Spalte pro Bildschirm → nach kurzem Hinhalten genau eine weiter
    if (now - d.edgeSince > DRAG_PAGE_MS && pageColumns(scroller, side)) {
     d.paging = true;
     setTimeout(() => { d.paging = false; d.edgeSince = performance.now(); if (d.running) o.move?.(d); }, state.anim ? 380 : 30);
    }
   } else if (side) {
    // Desktop: stufenlos, schneller je näher am Rand
    const before = scroller.scrollLeft;
    scroller.scrollLeft += side * edgeStep(side < 0 ? box.left + DRAG_EDGE - d.x : d.x - box.right + DRAG_EDGE);
    scrolled = scrolled || scroller.scrollLeft !== before;
   }
  }
  return scrolled;
 };
 const tick = now => {
  if (!d.running) return;
  if (d.moved && !d.paging && scrollEdges(now)) o.move?.(d);
  if (d.moved) follow();
  requestAnimationFrame(tick);
 };
 requestAnimationFrame(tick);
 const onMove = moveEvent => {
  d.x = moveEvent.clientX;
  d.y = moveEvent.clientY;
  if (!d.moved) {
   if (Math.hypot(d.x - d.startX, d.y - d.startY) < DRAG_START) return;
   begin();
  }
  if (!d.paging) o.move?.(d);
  follow();
 };
 const finish = upEvent => {
  if (!d.running) return;
  d.running = false;
  activeDrag = null;
  removeEventListener('pointermove', onMove);
  removeEventListener('pointerup', finish);
  removeEventListener('pointercancel', finish);
  removeEventListener('keydown', onKey, true);
  if (upEvent.type === 'pointercancel') d.cancelled = true;
  // Aufräumen
  const fromX = dx, fromY = dy;
  ghost?.remove();
  d.hideLine();
  source.classList.remove('dragging', 'dlift', 'held', 'src-drag');
  source.style.removeProperty('--dx');
  source.style.removeProperty('--dy');
  document.body.classList.remove('dragging-now');
  if (o.bodyClass) document.body.classList.remove(o.bodyClass);
  if (scroller) scroller.classList.remove('dragx');
  if (d.touch) touchDragging = false;
  // Loslassen nach dem Ziehen (oder nach dem Halten am Finger) ist kein Klick
  if (d.moved || d.touch) ignoreClicksUntil = Date.now() + 350;
  if (d.moved && d.cancelled) {
   if (lift && home.parent) home.parent.insertBefore(source, home.next && home.next.parentNode === home.parent ? home.next : null);
   o.cancel?.(d);
  } else if (d.moved) {
   // Beim Loslassen gleitet ein angehobenes Element an seinen neuen Platz und senkt sich
   if (lift && state.anim && (fromX || fromY)) {
    source.animate([{ transform: `translate(${fromX}px,${fromY}px) scale(1.03)` }, { transform: 'none' }], { duration: 160, easing: 'ease-out' });
    d.settle = 170;
   }
   o.drop?.(d);
  }
  o.end?.(d);
 };
 const onKey = keyEvent => {
  if (keyEvent.key !== 'Escape') return;
  keyEvent.preventDefault();
  keyEvent.stopPropagation();
  finish({ type: 'pointercancel' });
 };
 addEventListener('pointermove', onMove);
 addEventListener('pointerup', finish);
 addEventListener('pointercancel', finish);
 addEventListener('keydown', onKey, true);
 return d;
}

// 1) Vorher-Liste im Popup: senkrecht = Reihenfolge, waagerecht = Ebene (kommt davor)
document.addEventListener('pointerdown', event => {
 const grip = event.target.closest('#modal .grip');
 if (!grip) return;
 event.preventDefault();
 const row = grip.closest('.prerow');
 const list = row.parentElement;
 const startLevel = +row.dataset.l;
 startDrag(event, {
  source: row,
  mode: 'lift',
  followX: false,
  others: () => [...list.querySelectorAll('.prerow')],
  move(d) {
   const target = itemBelow(list.querySelectorAll('.prerow'), row, d.y);
   if (target) { if (target.previousElementSibling !== row) d.slide(() => target.before(row)); }
   else if (list.lastElementChild !== row) d.slide(() => list.append(row));
   // 26 px nach rechts = eine Ebene tiefer
   row.dataset.l = Math.max(0, startLevel + Math.round((d.x - d.startX) / 26));
   fixLevels(list);
  },
  cancel() { row.dataset.l = startLevel; },
  end: () => fixLevels(list)
 });
});

// 2) Tab „Heute“: Karten per Griff ziehen oder mit Pfeiltasten verschieben
// Merkt sich die Reihenfolge der Karten in „Heute“
function saveDayOrder() {
 const list = $('#daylist');
 if (!list) return;
 // 1.6.0: Liegt eine Karte jetzt in einer anderen Tagesspalte, wandert sie auf diesen Tag
 list.querySelectorAll('.dcards .card').forEach(cardEl => {
  const task = getTask(cardEl.dataset.id);
  const day = cardEl.closest('.dcards').dataset.day;
  if (task && task.today && shownDayOf(task) !== day) moveToDay(task, day);
 });
 const tasks = [...list.querySelectorAll('.card')].map(cardEl => getTask(cardEl.dataset.id)).filter(Boolean);
 tasks.forEach((task, i) => { task.todayOrder = i + 1; });
 // 1.1.9: Reihenfolge innerhalb einer Karte gilt auch auf der Karte (und umgekehrt, siehe dayPlanOrder).
 // 1.7.2: nur unter To-Dos desselben Tages. Wer ein To-Do auf einen späteren Tag schiebt, ändert die Karte nicht.
 const byCard = new Map();
 tasks.forEach(task => {
  if (!task.in) return;
  const key = task.in + '|' + shownDayOf(task);
  byCard.set(key, [...(byCard.get(key) || []), task]);
 });
 byCard.forEach((anchors, key) => { if (anchors.length > 1) reorderCardByAnchors(getTask(key.split('|')[0]), anchors); });
 save();
}
// 1.1.9: Ordnet die Ketten einer Karte so, dass die genannten To-Dos (mit allem, was in ihrer Kette hängt) in
// dieser Reihenfolge stehen. Ketten ohne eines dieser To-Dos bleiben an ihrem Platz.
function reorderCardByAnchors(card, anchors) {
 if (!isCard(card)) return;
 const list = todosOf(card);
 const segments = [];
 // 1.8.5: Eine Zusammenführung ist mit allen ihren Zweigen ein Abschnitt
 list.forEach(t => {
  const segs = [...new Set(chainPreds(t).map(p => segments.find(s => s.includes(p))).filter(Boolean))];
  if (!segs.length) { segments.push([t]); return; }
  const merged = segs.sort((a, b) => segments.indexOf(a) - segments.indexOf(b)).flat();
  const at = segments.indexOf(segs[0]);
  segs.forEach(seg => segments.splice(segments.indexOf(seg), 1));
  segments.splice(at, 0, [...merged, t]);
 });
 const segOf = t => segments.find(s => s.includes(t));
 const moving = [...new Set(anchors.map(segOf).filter(Boolean))];
 const slots = segments.map((s, i) => moving.includes(s) ? i : -1).filter(i => i >= 0);
 const result = segments.slice();
 slots.forEach((slot, k) => { result[slot] = moving[k]; });
 renumber(result.flat());
}
// 1.6.0: Verschiebt ein To-Do im Tagesplan auf einen anderen Tag, mit allem, was es mitgenommen hat (todayBy)
// und was am selben Tag in seiner Kette wartet
function moveToDay(task, day) {
 const from = shownDayOf(task);
 task.todayDay = day;
 allTasks().forEach(other => {
  if (other === task || !other.today || other.done || shownDayOf(other) !== from) return;
  if (other.todayBy === task.id || [...taskAndAllBefore(other.id)].includes(task.id)) other.todayDay = day;
 });
}
// Tagesspalte unter dem Zeiger (nur bei Mehrtagesplanung), sonst null
function dayColumnAt(x) {
 return [...document.querySelectorAll('#daylist .dcards')].find(el => {
  const box = el.closest('.dcol').getBoundingClientRect();
  return x >= box.left && x <= box.right;
 }) || null;
}
// 1.7.2: Ziehen im Tagesplan. Hoch/runter = Reihenfolge im Tag, seitwärts = anderer Tag (bei Mehrtagesplanung).
// 1.7.5: Die Karte hebt sich beim Aufnehmen an und folgt dem Zeiger, die anderen Karten rücken sanft zur Seite.
// 1.8.7: Anheben, Folgen und Rand-Scrollen (auch das Blättern der Tage am Handy) macht startDrag.
function dragDayCard(event, grip) {
 const cardEl = grip.closest('.card');
 let list = cardEl.parentElement;
 const cols = $('#daylist.daycols');
 startDrag(event, {
  source: cardEl,
  mode: 'lift',
  others: () => [...document.querySelectorAll('#daylist .card')],
  scrollX: () => cols,
  move(d) {
   if (cols) {
    const column = dayColumnAt(d.x);
    if (column && column !== list) { list = column; d.slide(() => list.prepend(cardEl)); }
   }
   const target = itemBelow(list.querySelectorAll('.card'), cardEl, d.y);
   if (target) {
    if (target.previousElementSibling !== cardEl) d.slide(() => target.before(cardEl));
   } else if (![...list.querySelectorAll('.card')].pop()?.isSameNode(cardEl)) {
    const empty = list.querySelector('.dempty');
    d.slide(() => { if (empty) empty.before(cardEl); else list.append(cardEl); });
   }
  },
  drop(d) {
   saveDayOrder();
   d.later(render);
  },
  cancel: () => render()
 });
}
document.addEventListener('keydown', event => {
 const grip = event.target.closest && event.target.closest('#daylist .cgrip');
 if (!grip || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
 event.preventDefault();
 const cardEl = grip.closest('.card');
 if (event.key === 'ArrowUp' && cardEl.previousElementSibling) cardEl.previousElementSibling.before(cardEl);
 if (event.key === 'ArrowDown' && cardEl.nextElementSibling?.matches('.card')) cardEl.nextElementSibling.after(cardEl);
 // 1.6.0: Pfeil links/rechts = in die Tagesspalte davor/danach
 const column = cardEl.closest('.dcol');
 const next = column && (event.key === 'ArrowLeft' ? column.previousElementSibling : event.key === 'ArrowRight' ? column.nextElementSibling : null);
 if (next) next.querySelector('.dcards').prepend(cardEl);
 saveDayOrder();
 render();
 document.querySelector(`.cgrip[data-id="${cardEl.dataset.id}"]`)?.focus();
});

// 2b) Punkte einer Abhak-Liste ziehen: hoch/runter = Reihenfolge. Offene Punkte bleiben bei den offenen,
//     erledigte bei den erledigten (die Liste zeigt offene immer oben).
function dragListItem(event, row) {
 const list = row.parentElement;
 const task = getTask(row.querySelector('.lcheck')?.dataset.id);
 if (!task) return;
 const sameKind = () => [...list.querySelectorAll('.litem')].filter(el => el.classList.contains('ldone') === row.classList.contains('ldone'));
 startDrag(event, {
  source: row,
  mode: 'lift',
  others: sameKind,
  move(d) {
   const items = sameKind();
   const target = itemBelow(items, row, d.y);
   if (target) {
    if (target.previousElementSibling !== row) d.slide(() => target.before(row));
   } else {
    const last = items[items.length - 1];
    if (last !== row) d.slide(() => last.after(row));
   }
  },
  drop(d) {
   const order = [...list.querySelectorAll('.litem')].map(el => el.dataset.i);
   d.later(() => moveListItems(task, order));
  },
  cancel: () => render()
 });
}
// Übernimmt die neue Reihenfolge (Liste von Punkt-IDs) in task.list
function moveListItems(task, order) {
 const byId = new Map((task.list || []).map(item => [item.id, item]));
 const sorted = order.map(id => byId.get(id)).filter(Boolean);
 const rest = (task.list || []).filter(item => !sorted.includes(item));
 const next = [...sorted, ...rest];
 if (next.every((item, i) => item === task.list[i])) { render(); return; }
 undoSnapshot = snapshot();
 task.list = next;
 save();
 render();
}

// 3) Karte ziehen (Übersicht, Filter „Alles“ oder „Nur Startklares“).
//    Ablageziele (data-drop im HTML): Listen einer Spalte (Zeitnah, Backlog, Sammlung), Knöpfe der
//    Kategorie-Navigation, Bereich-Leisten. In den Listen öffnet sich eine Lücke an der Stelle, an der die Karte landet.
// Karten, die direkt in dieser Ablagefläche liegen (ohne skip)
const dropItems = (zone, skip) => [...zone.querySelectorAll('.card')]
 .filter(el => el !== skip && el.closest('[data-drop]') === zone);
// 1.8.8: Ablagefläche unter dem Zeiger. Steht er in einer Spalte, aber auf keiner Liste (Spaltenkopf, „Zeitnah“,
// Feld „+ Neues To-Do“, Freiraum unten), zählt die nächstgelegene Liste dieser Spalte: So kommt man leicht an
// den Anfang und das Ende einer Spalte.
function dropZoneAt(under, y) {
 const zone = under?.closest('[data-drop]');
 if (zone || !under) return zone || null;
 const col = under.closest('#acc .cat.open .col:not(.coladd)');
 if (!col) return null;
 const distance = el => { const box = el.getBoundingClientRect(); return y < box.top ? box.top - y : y > box.bottom ? y - box.bottom : 0; };
 const lists = [...col.querySelectorAll('[data-drop][data-bl]')].filter(gapList);
 return lists.sort((a, b) => distance(a) - distance(b))[0] || null;
}
// Die Liste einer Ablagefläche, in der sich eine Lücke öffnen kann (zugeklapptes Backlog, Knöpfe, Leisten: keine)
function gapList(zone) {
 if (!zone || zone.dataset.bl === undefined) return null;
 if (zone.matches('.list')) return zone;
 return zone.matches('details[open]') ? zone.querySelector(':scope > .list') : null;
}
/* 1.8.8: Lücke beim Ziehen von Karten und To-Dos zwischen die Karten einer Liste. Die Karten rücken sanft
   auseinander, die Lücke steht genau da, wo das Gezogene beim Loslassen landet (auch vor der ersten und hinter der
   letzten Karte). Die gezogene Karte (hide) macht beim Aufnehmen der Lücke Platz, damit nichts springt.
   Steht der Zeiger über einer Karte (To-Do hineinziehen), bleibt die Lücke blass stehen (idle): Würde sie sich
   schließen, rutschte die Karte unter dem Zeiger weg, und die Lücke ginge auf und zu.
   Wichtige Karten stehen immer oben (byImportantThenPrio): Die Lücke geht deshalb für eine nicht wichtige Karte
   nie über eine wichtige und für eine wichtige nie unter eine nicht wichtige.
   d = startDrag-Objekt, height = Höhe der Lücke, important = das Gezogene ist wichtig. */
function dropGap(d, { height, important, hide = null }) {
 const el = document.createElement('div');
 el.className = 'dropgap';
 el.style.height = height + 'px';
 const cardsAround = () => [...document.querySelectorAll('#acc .cat.open .col .card')];
 const isImportant = cardEl => hasImportant(getTask(cardEl.dataset.id));
 let started = false;
 const gap = {
  zone: null,   // Ablagefläche, in der die Lücke gerade steht
  hidden: hide, // die Karte, die der Lücke Platz gemacht hat
  // Beim ersten Mal: Die Lücke nimmt den Platz der gezogenen Karte ein
  start() {
   if (started || !hide) return;
   started = true;
   hide.before(el);
   hide.classList.add('src-gone');
   gap.zone = hide.closest('[data-drop]');
  },
  // Zeiger über einer Karte: Lücke bleibt, wo sie ist, nur blass
  idle() {
   gap.start();
   el.classList.add('idle');
  },
  // Lücke in zone an die Stelle für die Zeigerhöhe y setzen (keine Liste: Lücke schließen). Gibt true zurück,
  // wenn sie jetzt in einer Liste steht.
  place(zone, y) {
   gap.start();
   el.classList.remove('idle');
   const list = gapList(zone);
   if (!list) {
    if (el.isConnected) d.slide(() => el.remove(), cardsAround());
    gap.zone = null;
    return false;
   }
   const items = dropItems(zone, hide);
   let beforeEl = itemBelow(items, null, y);
   const firstPlain = items.find(c => !isImportant(c)) || null;
   if (!important && beforeEl && isImportant(beforeEl)) beforeEl = firstPlain;
   if (important && firstPlain && (!beforeEl || items.indexOf(beforeEl) > items.indexOf(firstPlain))) beforeEl = firstPlain;
   const last = items.at(-1);
   const there = beforeEl ? el.nextElementSibling === beforeEl : last ? last.nextElementSibling === el : el.parentNode === list;
   if (!there || gap.zone !== zone) {
    d.slide(() => {
     if (beforeEl) beforeEl.before(el);
     else if (last) last.after(el);
     else list.prepend(el);
    }, cardsAround());
   }
   gap.zone = zone;
   return true;
  },
  // IDs der Karten der Liste von oben nach unten, an der Stelle der Lücke steht id
  order(id) {
   return [...gap.zone.querySelectorAll('.card, .dropgap')]
    .filter(x => x === el || (x !== hide && x.closest('[data-drop]') === gap.zone))
    .map(x => x === el ? id : x.dataset.id);
  },
  // Aufräumen (nach dem Loslassen oder Abbruch)
  remove() {
   el.remove();
   hide?.classList.remove('src-gone');
  }
 };
 return gap;
}
// Reihenfolge der Ablagefläche zone mit id an der Stelle der Lücke, bei zugeklapptem Backlog ans Ende.
// skip = Karte, die nicht mehr dort steht (die gezogene)
function dropOrder(gap, zone, id, skip) {
 if (gap.zone === zone) return gap.order(id);
 return [...dropItems(zone, skip).map(el => el.dataset.id), id];
}
// Landet die Karte cardId (in order unter id) genau dort, wo sie schon steht? Dann ändert sich nichts.
const sameOrder = (zone, order, id, cardId) =>
 order.map(x => x === id ? cardId : x).join() === dropItems(zone, null).map(el => el.dataset.id).join();
// To-Do ziehen: Karte einer Liste unter dem Zeiger, nach ihrer Lage ohne Gleit-Animation (sonst würde die Lücke
// flackern). Der Rand oben und unten (DROP_EDGE) gehört schon zum Zwischenraum, so trifft man ihn leichter.
const DROP_EDGE = 10;
function cardInZoneAt(zone, y, skip) {
 if (!gapList(zone)) return null;
 return dropItems(zone, skip).find(el => {
  const box = naturalBox(el);
  return y >= box.top + DROP_EDGE && y <= box.bottom - DROP_EDGE;
 }) || null;
}
function dragCard(event, grip) {
 const id = grip.dataset.id;
 const source = grip.closest('.card');
 const card = getTask(id);
 // Schwebebild: eine Kopie der Karte (ohne aufgeklappte Unterlisten)
 const ghost = source.cloneNode(true);
 ghost.classList.add('dragghost');
 ghost.querySelectorAll(':scope > ul').forEach(el => el.remove());
 let over = null;          // Ablageziel ohne Lücke (Knopf, Leiste, zugeklapptes Backlog) unter dem Zeiger
 let zone = null;          // Ablagefläche unter dem Zeiger
 let gap = null;
 const setOver = el => {
  if (el === over) return;
  over?.classList.remove('over');
  over = el;
  over?.classList.add('over');
 };
 startDrag(event, {
  source,
  mode: 'ghost',
  ghost,
  ghostAt: 'grab',
  bodyClass: 'dnd',
  scrollX: () => colsAt(event.clientY),
  move(d) {
   gap ||= dropGap(d, { height: source.offsetHeight, important: hasImportant(card), hide: source });
   zone = dropZoneAt(document.elementFromPoint(d.x, d.y), d.y);
   setOver(gap.place(zone, d.y) ? null : zone);
  },
  end() {
   setOver(null);
   gap?.remove();
  },
  drop() {
   if (!zone) return;
   const drop = zone.dataset;
   if (drop.drop === 'cat') {
    // Auf eine Bereich-Leiste: an den Eingangsort des Bereichs (eingangOf)
    moveTo(id, { cat: drop.cat, area: eingangOf(getBereich(drop.cat)) });
   } else if (drop.bl !== undefined) {
    // In Zeitnah, Backlog oder Sammlung einer Spalte: an die Stelle der Lücke
    const order = dropOrder(gap, zone, id, source);
    if (!sameOrder(zone, order, id, id)) dropCard(id, { cat: drop.cat, area: drop.area, bl: drop.bl === '1' }, order);
   } else {
    moveTo(id, { cat: drop.cat, area: drop.area });
   }
  }
 });
}

// 4) Kategorie-Spalten am Griff im Spaltenkopf ziehen. Eine farbige Kante zeigt, wo die Spalte landet.
//    Erreicht der Zeiger den Rand der Spalten, wird automatisch seitlich gescrollt.
function dragColumn(event, grip) {
 const source = grip.closest('.col');
 const cols = source.parentElement;
 const columns = [...cols.children].filter(c => !c.classList.contains('coladd'));
 const from = columns.indexOf(source);
 const kategorieId = grip.dataset.s;
 const bereichId = grip.dataset.cat;
 let to = from;              // Zielstelle
 const clearMarks = () => columns.forEach(c => c.classList.remove('dropl', 'dropr'));
 startDrag(event, {
  source,
  mode: 'ghost',
  ghost: dragTag(source.querySelector('h2').textContent, getComputedStyle(source).getPropertyValue('--c')),
  bodyClass: 'coldrag',
  scrollX: () => cols,
  // Zielstelle aus der Zeigerposition bestimmen und die Kante anzeigen
  move(d) {
   clearMarks();
   let before = columns.findIndex(c => {
    const box = c.getBoundingClientRect();
    return d.x < box.left + box.width / 2;
   });
   if (before < 0) before = columns.length;   // hinter die letzte Spalte
   to = before > from ? before - 1 : before;
   if (to === from) return;
   if (before < columns.length) columns[before].classList.add('dropl');
   else columns[columns.length - 1].classList.add('dropr');
  },
  end: clearMarks,
  drop: () => moveKategorie(bereichId, kategorieId, to)
 });
}
// Tastatur: Griff im Spaltenkopf fokussieren, Pfeil links/rechts verschiebt die Spalte
document.addEventListener('keydown', event => {
 const grip = event.target.closest && event.target.closest('.colgrip');
 if (!grip || !$('#modal').hidden || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
 event.preventDefault();
 const { cat: bereichId, s: kategorieId } = grip.dataset;
 const bereich = getBereich(bereichId);
 if (!bereich) return;
 const index = columnsOf(bereich).findIndex(k => k.id === kategorieId);
 moveKategorie(bereichId, kategorieId, index + (event.key === 'ArrowRight' ? 1 : -1));
 document.querySelector(`.colgrip[data-cat="${bereichId}"][data-s="${kategorieId}"]`)?.focus({ preventScroll: true });
});

// 4b) 1.0.53: Bereiche untereinander umsortieren. Maus: Kopf bzw. Leiste drücken und ziehen.
//     Finger: lange drücken, dann ziehen (siehe headPress oben). Eine farbige Linie zeigt die Zielstelle.
//     Tastatur: Kopf bzw. Leiste fokussieren, Alt + Pfeil hoch/runter.
//     Die Reihenfolge steckt in state.cats (wie bisher gespeichert und in der Sicherung).
function bereichRows() {
 return [...$('#acc').children].filter(el => el.matches('.cat.open, .catbar:not(.new)')
  && getBereich(el.matches('.catbar') ? el.dataset.cat : bereichIdOf(el.querySelector('.cathead'))));
}
const rowBereichId = row => row.matches('.catbar') ? row.dataset.cat : bereichIdOf(row.querySelector('.cathead'));
function dragBereich(event, head) {
 const id = bereichIdOf(head);
 const bereich = getBereich(id);
 const source = head.matches('.catbar') ? head : head.closest('.cat');
 if (!bereich || !source) return;
 const rows = bereichRows();
 let beforeRow = null;   // Zeile, vor der der Bereich landet (null = ans Ende)
 startDrag(event, {
  source,
  mode: 'ghost',
  ghost: dragTag(bereich.name, bereich.color, 'catghost'),
  color: bereich.color,
  bodyClass: 'catdrag',
  move(d) {
   beforeRow = itemBelow(rows, source, d.y);
   const others = rows.filter(r => r !== source);
   if (!others.length) return;
   const y = beforeRow ? beforeRow.getBoundingClientRect().top - 4 : others.at(-1).getBoundingClientRect().bottom + 4;
   const box = $('#acc').getBoundingClientRect();
   d.showLine(box.left + 8, box.width - 16, y);
  },
  drop: () => moveBereich(id, beforeRow ? rowBereichId(beforeRow) : null)
 });
}
document.addEventListener('pointerdown', event => {
 if (event.pointerType !== 'mouse' || event.button > 0 || !$('#modal').hidden) return;
 const head = bereichHeadAt(event.target);
 if (!head) return;
 event.preventDefault();   // keine Textauswahl; der Klick (auf-/zuklappen) kommt trotzdem an
 dragBereich(event, head);
});
document.addEventListener('keydown', event => {
 if (!event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') || !$('#modal').hidden) return;
 const head = event.target.closest && bereichHeadAt(event.target.closest('.catbar, .cathead [data-act="opencat"]') || document.body);
 if (!head) return;
 event.preventDefault();
 const id = bereichIdOf(head);
 const ids = bereichRows().map(rowBereichId);
 const i = ids.indexOf(id);
 if (i < 0) return;
 if (event.key === 'ArrowUp' && i > 0) moveBereich(id, ids[i - 1]);
 if (event.key === 'ArrowDown' && i < ids.length - 1) moveBereich(id, ids[i + 2] ?? null);
 document.querySelector(`#acc .catbar[data-cat="${id}"], #acc .cathead [data-act="opencat"][data-cat="${id}"]`)?.focus({ preventScroll: true });
});


// 5b) Version D: Ein To-Do ziehen. Auf eine Karte (dieselbe oder eine andere): an die markierte Stelle; liegt sie
//     mitten in einer Kette, kommt es in die Kette. Unter/zwischen die Karten einer Spalte, auf einen Kategorie-Knopf
//     oder eine Bereich-Leiste: wird eine eigene Karte (steht es allein auf einer Karte ohne Kopf, zieht die Karte um).
// 1.4.1: Einsortieren beim Ziehen. Über einem To-Do hinhalten = parallel; eine kleine Bewegung nach rechts
// (Einrücken, INDENT_ON px ab der Stelle, an der man über dem Ziel am weitesten links war) = in die Kette.
// Zurück nach links (unter INDENT_OFF) = wieder parallel. Eine neue Karte fängt immer parallel an (1.10.1: vorher
// jedes neue To-Do, siehe dragTodo).
const INDENT_ON = 22;
const INDENT_OFF = 12;
const CHAIN_INDENT = 26;   // so weit rückt die Ziel-Linie für „in die Kette“ ein
function dropIndent(prev, key, x) {
 if (!prev || prev.key !== key) return { key, anchor: x, chain: false };
 if (!prev.chain) {
  const anchor = Math.min(prev.anchor, x);
  return { key, anchor, chain: x - anchor >= INDENT_ON };
 }
 if (x - prev.anchor < INDENT_OFF) return { key, anchor: x, chain: false };
 return prev;
}
// Sichtbares To-Do am Anfang (side 'before') bzw. Ende ('after') der Kette, in der task auf cardEl steht.
// Das gezogene To-Do (skipId) und eingeklappte To-Dos zählen nicht.
function chainEdgeEl(cardEl, task, side, skipId) {
 if (!task) return null;
 const elOf = t => t.id !== skipId && cardEl.querySelector(`.titem:not(.mirror)[data-id="${CSS.escape(t.id)}"]`);
 // 1.8.5: parallel davor = über den Anfang von task (samt allem davor), parallel danach = direkt unter task
 if (side !== 'before') return elOf(task) || null;
 return subtreeOf(task).map(elOf).find(Boolean) || null;
}
/* 1.10.1 (Bo): Vorschau beim Ziehen eines To-Dos auf eine Karte. Statt nur einer Linie mit Haken zeigt die Karte
   schon beim Ziehen, wie sie nach dem Loslassen aussähe: Das To-Do steht als blasse Zeile (.dropph) genau an seiner
   künftigen Stelle, mit genau den Verbindungslinien, die es dort bekäme (Kette davor/danach, Zweig einer
   Zusammenführung, parallel ohne Linie). Dafür wird das Ablegen zur Probe ausgeführt (placeTodo + normalizeCards
   wie beim echten Loslassen), die Karte gezeichnet und der Zustand danach wiederhergestellt (trialRun). */
// Führt fn aus und stellt danach alle To-Dos und Karten genau so wieder her, wie sie vorher waren
// (dieselben Objekte, dieselbe Reihenfolge). Gibt zurück, was fn zurückgibt.
function trialRun(fn) {
 const saved = Object.entries(state.tasks).map(([id, task]) => [id, task, JSON.stringify(task)]);
 try {
  return fn();
 } finally {
  Object.keys(state.tasks).forEach(id => { delete state.tasks[id]; });
  saved.forEach(([id, task, json]) => {
   Object.keys(task).forEach(key => { delete task[key]; });
   Object.assign(task, JSON.parse(json));
   state.tasks[id] = task;
  });
 }
}
const dropLabel = t => !t.refId ? 'hierher' : t.chain ? (t.side === 'before' ? 'Kette · davor' : 'Kette · danach') : 'parallel';
// Die To-Do-Liste (.tlist) der Karte t.cardId, so wie sie nach dem Ablegen von id an t aussähe, mit der Zeile des
// To-Dos als Vorschau. null = geht nicht (würde sich selbst blockieren o. Ä.).
function dropPreview(id, t, color, collapse) {
 return trialRun(() => {
  if (placeTodo(id, t.cardId, t.refId, t.side, t.chain) !== true) return null;
  normalizeCards();
  const card = getTask(t.cardId);
  const task = getTask(id);
  if (!isCard(card) || !task || task.in !== card.id) return null;
  // „Nur Startklares“: Landet das To-Do unter einem eingeklappten Anker, ist dieser in der Vorschau aufgeklappt
  const { followers } = visibleTodos(todosOf(card).filter(x => !x.done), collapse);
  const anchor = [...followers].find(([, after]) => after.includes(task))?.[0];
  const unfold = anchor && !foldOpen.has(anchor);
  if (unfold) foldOpen.add(anchor);
  let html;
  try { html = todoCardHtml(card, color, { collapse }); } finally { if (unfold) foldOpen.delete(anchor); }
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  const list = tpl.content.querySelector('.tlist');
  const row = list && list.querySelector(`.titem:not(.mirror)[data-id="${CSS.escape(id)}"]`);
  if (!row) return null;
  row.classList.add('dropph');
  row.querySelector('.trow')?.insertAdjacentHTML('beforeend', `<em class="phtag">${esc(dropLabel(t))}</em>`);
  list.classList.add('dropsim');
  list.setAttribute('aria-hidden', 'true');
  return list;
 });
}
function dragTodo(event, item) {
 const id = item.dataset.id;
 const task = getTask(id);
 const srcCard = cardOf(task);
 if (!task || !srcCard) return;
 const color = item.style.getPropertyValue('--c');
 // Steht es allein auf einer Karte ohne Kopf, zieht die ganze Karte um: Sie macht der Lücke Platz
 const alone = todosOf(srcCard).length === 1 && !isTheme(srcCard);
 const srcCardEl = item.closest('.card');
 let target = null;
 let over = null;
 const setOver = el => {
  if (el === over) return;
  over?.classList.remove('over');
  over = el;
  over?.classList.add('over');
 };
 let indent = null;   // 1.4.1: Einrück-Bewegung über dem Ziel (dropIndent)
 let gap = null;      // 1.8.8: Lücke zwischen den Karten (dropGap)
 // 1.10.1: Vorschau auf einer Karte: { cardEl, key, list } (list = Vorschau-Liste, die echte ist ausgeblendet)
 let preview = null;
 const clearPreview = () => {
  if (!preview) return;
  preview.list.remove();
  preview.cardEl.querySelector('.tlist.simhide')?.classList.remove('simhide');
  preview = null;
 };
 // Zeigt die Vorschau für target auf cardEl. false = keine Vorschau möglich (dann die Linie zeigen).
 const showPreview = (cardEl, t) => {
  const key = [t.cardId, t.refId, t.side, t.chain].join('|');
  if (preview && preview.cardEl === cardEl && preview.key === key) return true;
  const real = cardEl.querySelector('.tlist:not(.dropsim)');
  if (!real || cardEl.classList.contains('cclosed')) return false;
  const list = dropPreview(id, t, cardEl.style.getPropertyValue('--c') || color, state.view === 'jetzt');
  if (!list) return false;
  if (preview && preview.cardEl === cardEl && preview.list.innerHTML === list.innerHTML) { preview.key = key; return true; }
  clearPreview();
  real.classList.add('simhide');
  real.after(list);
  preview = { cardEl, key, list };
  return true;
 };
 startDrag(event, {
  source: item,
  mode: 'ghost',
  ghost: dragTag(shownTitle(task), color),
  color,
  bodyClass: 'treedrag',
  scrollX: () => colsAt(event.clientY),
  move(d) {
   const { x, y } = d;
   gap ||= dropGap(d, {
    height: alone ? srcCardEl.offsetHeight : Math.max(48, item.offsetHeight + 14),
    important: alone ? hasImportant(srcCard) : !!task.important,
    hide: alone ? srcCardEl : null
   });
   const under = document.elementFromPoint(x, y);
   const zone = dropZoneAt(under, y);
   // 1.8.8: In einer Liste zählt die Lage der Karten ohne Gleit-Animation, und ihr Rand gehört schon zum Zwischenraum
   const cardEl = zone ? cardInZoneAt(zone, y, gap.hidden) : under && under.closest('#acc .tc:not(.hc)');
   if (cardEl) {
    gap.idle();
    setOver(null);
    document.body.classList.remove('dnd');
    const cardId = cardEl.dataset.id;
    // 1.10.1: Steht schon eine Vorschau auf dieser Karte, zählen deren Zeilen (die echte Liste ist ausgeblendet)
    const list = preview && preview.cardEl === cardEl ? preview.list : cardEl.querySelector('.tlist');
    const items = list ? [...list.querySelectorAll('.titem:not(.mirror):not(.dropph)')].filter(el => el !== item) : [];  // 1.7.0: nicht neben einen Spiegel
    // 1.10.1: Die Einrück-Bewegung gilt für die ganze Karte (vorher je To-Do): Sonst würde die Vorschau beim
    // Weiterrücken zur Nachbarzeile wieder auf „parallel“ springen und die Zeilen hin- und herschieben.
    indent = dropIndent(indent, cardId, x);
    const placeholder = preview && preview.cardEl === cardEl ? preview.list.querySelector('.dropph') : null;
    const phBox = placeholder && placeholder.getBoundingClientRect();
    let refEl = null;
    if (phBox && target && target.cardId === cardId && y >= phBox.top && y <= phBox.bottom) {
     // Zeiger auf der Vorschau-Zeile selbst: Stelle bleibt, nur parallel/Kette kann wechseln
     target = { ...target, chain: !!target.refId && indent.chain };
    } else if (!items.length) {
     target = { cardId, refId: '', side: 'after', chain: false };
    } else {
     // 1.4.1: Ziel = das To-Do unter dem Finger (sonst das nächste). Obere Hälfte = davor, untere = danach.
     // Hinhalten = parallel, kleine Bewegung nach rechts (Einrücken) = in die Kette.
     const boxes = items.map(el => [el, el.getBoundingClientRect()]);
     const hit = boxes.find(([, b]) => y >= b.top && y <= b.bottom)
      || boxes.reduce((best, cur) => Math.abs(y - (cur[1].top + cur[1].height / 2)) < Math.abs(y - (best[1].top + best[1].height / 2)) ? cur : best);
     refEl = hit[0];
     const side = y < hit[1].top + hit[1].height / 2 ? 'before' : 'after';
     target = { cardId, refId: refEl.dataset.id, side, chain: indent.chain };
    }
    // 1.10.1 (Bo): Vorschau = die Karte so, wie sie nach dem Loslassen aussähe, mit dem To-Do als blasser Zeile
    // samt seinen Verbindungslinien (dropPreview). Nur wenn das nicht geht (würde sich selbst blockieren,
    // zugeklappte Karte), wie bisher die farbige Linie.
    if (showPreview(cardEl, target)) d.hideLine();
    else {
     clearPreview();
     const cardBox = cardEl.getBoundingClientRect();
     const ref = target.refId && cardEl.querySelector(`.tlist .titem:not(.mirror)[data-id="${CSS.escape(target.refId)}"]`);
     if (!ref) {
      const listBox = (cardEl.querySelector('.tlist') || cardEl).getBoundingClientRect();
      d.showLine(cardBox.left + 10, cardBox.width - 20, listBox.top, 'hierher');
     } else {
      const { side, chain } = target;
      const refBox = ref.getBoundingClientRect();
      // 1.8.5: in einem eingerückten Zweig beginnt die Linie auf dessen Höhe
      const depth = +(ref.style.getPropertyValue('--d') || 0);
      const left = cardBox.left + 10 + depth * 22 + (chain ? CHAIN_INDENT : 0);
      let lineY;
      if (chain) lineY = side === 'before' ? refBox.top : refBox.bottom;
      else {
       // Parallel kommt nicht mitten in eine Kette: davor = über ihren Anfang, danach = unter ihr Ende
       const edge = chainEdgeEl(cardEl, getTask(ref.dataset.id), side, id) || ref;
       lineY = side === 'before' ? edge.getBoundingClientRect().top : edge.getBoundingClientRect().bottom;
      }
      d.showLine(left, cardBox.right - 10 - left, lineY, dropLabel(target), chain);
     }
    }
   } else {
    // Zwischen die Karten (Lücke), auf einen Kategorie-Knopf oder eine Bereich-Leiste
    indent = null;
    clearPreview();
    d.hideLine();
    document.body.classList.toggle('dnd', !!zone);
    setOver(gap.place(zone, y) ? null : zone);
    target = zone ? { zone } : null;
   }
  },
  end() {
   document.body.classList.remove('dnd');
   setOver(null);
   gap?.remove();
   clearPreview();
  },
  drop() {
   if (!target) return;
   const before = snapshot();
   if (target.cardId) {
    const placed = placeTodo(id, target.cardId, target.refId, target.side, target.chain);
    if (placed === 'cycle') { state = JSON.parse(before); toast('Geht nicht: Das würde sich selbst blockieren.'); return; }
    if (!placed || snapshot() === before) return;
    undoSnapshot = before;
    save();
    render();
    const ref = getTask(target.refId);
    toast(target.chain && ref ? `In der Kette ${target.side === 'before' ? 'vor' : 'nach'} „${esc(shownTitle(ref))}“.`
     : target.cardId === srcCard.id ? 'Parallel einsortiert.' : `„${esc(task.t)}“ steht jetzt parallel auf einer anderen Karte.`, true);
    return;
   }
   const drop = target.zone.dataset;
   const area = drop.drop === 'cat' ? eingangOf(getBereich(drop.cat)) : drop.area;
   const bl = drop.bl === undefined ? undefined : drop.bl === '1';
   // 1.8.8: Reihenfolge genau so, wie die Lücke es gezeigt hat (die Karte des To-Dos bleibt mitgezählt, wenn sie bleibt)
   const order = drop.bl !== undefined ? dropOrder(gap, target.zone, id, gap.hidden) : null;
   if (alone) {
    // Die Karte selbst zieht um (gleiche Karte, nur anderer Platz)
    if (!order) moveTo(srcCard.id, { cat: drop.cat, area });
    else if (!sameOrder(target.zone, order, id, srcCard.id)) dropCard(srcCard.id, { cat: drop.cat, area, bl }, order.map(x => x === id ? srcCard.id : x));
    return;
   }
   todoToNewCard(id, { cat: drop.cat, area, bl }, order);
   undoSnapshot = before;
   save();
   render();
   toast(`„${esc(task.t)}“ ist jetzt eine eigene Karte.`, true);
  }
 });
}

// 6) Version C: Gezogen wird, wo man anfasst – keine Griffe mehr.
//    Maus: drücken und bewegen. Finger: kurz halten (HOLD_MS), dann ziehen; wer gleich wischt, scrollt normal.
//    Knöpfe, Schalter, Häkchen und Eingabefelder starten kein Ziehen. Ein kurzer Klick auf den Text bearbeitet ihn.
// 1.7.0: .titem.mirror = gespiegeltes To-Do, wird nicht gezogen (das Original schon).
// 1.7.7: Im Tagesplan zieht man am Spiegel die ganze Karte (dort wird nie ein einzelnes To-Do gezogen).
const NO_DRAG = 'button, input, select, textarea, summary, a, label, details.chain, .tinput, .eline, .tc:not(.hc) .titem.mirror';
document.addEventListener('touchmove', event => { if (touchDragging) event.preventDefault(); }, { passive: false });
// Was würde hier gezogen? Gibt [Funktion, Element] zurück oder null.
function dragTargetAt(target) {
 if (!target.closest || target.closest(NO_DRAG) || !target.closest('#acc')) return null;
 // Punkt einer Abhak-Liste (vor dem To-Do prüfen, sonst würde das ganze To-Do gezogen)
 const listRow = target.closest('.llist .litem');
 if (listRow) return [dragListItem, listRow];
 // Version D: To-Do auf einer Karte (nicht in „Heute“, dort wird die ganze Karte gezogen)
 const todoItem = target.closest('.tc:not(.hc) .titem');
 if (todoItem && !todoItem.classList.contains('editing')) return [dragTodo, todoItem];
 const dayCard = target.closest('#daylist .card');
 if (dayCard) return [dragDayCard, dayCard];
 const card = target.closest('.card');
 if (card) return [dragCard, card];
 const head = target.closest('.colhead');
 if (head && head.querySelector('.colgrip')) return [dragColumn, head.querySelector('.colgrip')];
 return null;
}
document.addEventListener('pointerdown', event => {
 if (event.button > 0 || !$('#modal').hidden) return;
 // Wird gerade ein Text bearbeitet: nicht ziehen. 1.1.1: Auch nicht gleich speichern und schließen, damit man mit
 // offener Bearbeitung scrollen kann. Erst ein Tipp woanders hin (der Browser nimmt dem Feld dann den Fokus)
 // oder die Zurück-Taste beendet die Bearbeitung.
 if (document.activeElement && document.activeElement.classList.contains('tinput') && !document.activeElement.classList.contains('linput') && event.target !== document.activeElement) {
  return;
 }
 const found = dragTargetAt(event.target);
 if (!found) return;
 const [dragHere, element] = found;
 if (event.pointerType === 'mouse') {
  event.preventDefault();   // keine Textauswahl beim Ziehen; der Klick kommt trotzdem an
  dragHere(event, element);
  return;
 }
 // Finger oder Stift: erst nach kurzem Halten (anheben, aufräumen und „kein Klick danach“ macht startDrag)
 const startX = event.clientX;
 const startY = event.clientY;
 const stop = () => {
  clearTimeout(timer);
  removeEventListener('pointermove', onMove);
  removeEventListener('pointerup', stop);
  removeEventListener('pointercancel', stop);
 };
 const onMove = moveEvent => {
  if (Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) > HOLD_SLOP) stop();
 };
 const timer = setTimeout(() => {
  stop();
  try { navigator.vibrate?.(12); } catch (e) {}
  // 1.0.54: Langes Drücken macht nur noch eins: anheben und ziehen. Verschieben und Abhängigkeiten: Doppeltipp
  // auf den Text → ⋯ (todoActions).
  dragHere(event, element);
 }, HOLD_MS);
 addEventListener('pointermove', onMove);
 addEventListener('pointerup', stop);
 addEventListener('pointercancel', stop);
});
// Langes Drücken soll auf dem Handy kein Kontextmenü öffnen
document.addEventListener('contextmenu', event => { if (touchDragging) event.preventDefault(); });

/* ---------- Abläufe (Dialoge) ---------- */
// „+“ zwischen den Karten einer Spalte: neues To-Do (eigene Karte) genau an dieser Stelle der Spalte.
function startInsertRoot(button) {
 const { cat, area, bl } = button.dataset;
 const afterId = button.dataset.after || null;
 const zone = button.closest('[data-drop]');
 const order = zone ? dropItems(zone, null).map(el => el.dataset.id) : [];
 const box = document.createElement('div');
 box.className = 'insrow insrowroot';
 box.style.setProperty('--c', button.style.getPropertyValue('--c'));
 box.innerHTML = `<input class="tinput" placeholder="${ROOT_QUESTION}" aria-label="Neues To-Do" autocomplete="off" enterkeyhint="done">`;
 button.replaceWith(box);
 const input = box.querySelector('input');
 input.focus();
 let finished = false;
 const finish = keep => {
  if (finished) return;
  finished = true;
  const text = input.value.trim();
  if (!keep || !text) { render(); return; }
  undoSnapshot = snapshot();
  const task = createTask(text, { goal: true, cat: cat || null, area: area || null, backlog: bl === '1', today: state.view === 'heute' && bl !== '1' });
  order.splice(afterId ? order.indexOf(afterId) + 1 : 0, 0, task.id);
  order.forEach((id, i) => { if (getTask(id)) getTask(id).prio = order.length - i; });
  save();
  render();
  if (isList(task) && focusListInput(task.id)) return;
  const cardId = (getTask(task.id) || {}).in || task.id;
  document.querySelector(`.ins[data-act="insroot"][data-cat="${cat}"][data-area="${area}"][data-bl="${bl}"][data-after="${cardId}"]`)?.click();
 };
 input.addEventListener('keydown', event => {
  event.stopPropagation();
  if (event.key === 'Enter') { event.preventDefault(); finish(true); }
  if (event.key === 'Escape') { event.preventDefault(); finish(false); }
 });
 input.addEventListener('blur', () => finish(true));
 input.addEventListener('click', event => event.stopPropagation());
}
// Text eines To-Dos direkt an Ort und Stelle bearbeiten. Enter (oder woanders hintippen) speichert, Escape bricht ab.
function startRename(titleEl) {
 const task = getTask(titleEl.dataset.id);
 if (!task || titleEl.querySelector('.tinput')) return;
 const input = editField(task.t, 'Text bearbeiten');
 titleEl.textContent = '';
 titleEl.append(input);
 // 1.0.54: Stift im Bearbeitungsfeld (vorher 🔗) öffnet „Ordnen“: wohin (Bereich, Kategorie, Zeitnah/Backlog)
 // und Abhängigkeiten (kommt erst nach … / gehört auch zu …). Ersetzt das Menü beim langen Drücken.
 const linkButton = document.createElement('button');
 linkButton.type = 'button';
 // 1.1.7: drei Punkte statt Stift. Seit 1.6.0 öffnen sie das Overlay todoActions.
 linkButton.className = 'mini linkbtn editpen editdots';
 linkButton.innerHTML = ICON_DOTS;
 linkButton.title = 'Verschieben, Abhängigkeit';
 linkButton.setAttribute('aria-label', 'Menü: Verschieben, Abhängigkeit');
 linkButton.setAttribute('aria-haspopup', 'menu');
 titleEl.append(linkButton);
 // 1.0.48: Mülleimer im Bearbeitungsfeld, ganz rechts: gelöscht wird dort, wo man bearbeitet
 const deleteButton = document.createElement('button');
 deleteButton.type = 'button';
 deleteButton.className = 'mini del editdel';
 deleteButton.innerHTML = ICON_TRASH;
 deleteButton.title = 'Löschen';
 deleteButton.setAttribute('aria-label', `${task.t} löschen`);
 titleEl.append(deleteButton);
 titleEl.classList.add('editing');
 fitEditField(input);
 input.focus();
 input.setSelectionRange(input.value.length, input.value.length);
 let finished = false;
 // Version D: kleiner Bearbeitungsmodus auf der Karte. Über dem To-Do „+ To-Do davor“, darunter „+ To-Do danach“
 // und über die ganze Breite „+ To-Do parallel“. Antippen speichert den Text und öffnet dort ein Eingabefeld.
 const item = titleEl.closest('.titem');
 const card = cardOf(task);
 // 1.13.1 (Bo): auch im Tagesplan (nicht an kommenden Wiederholungen, die nur Vorschau sind)
 if (item && card && !item.closest('.rnext')) {
  item.classList.add('editing');
  const line = (kind, label) => {
   const b = document.createElement('button');
   b.type = 'button';
   b.className = 'eline e' + kind;
   b.style.setProperty('--c', item.style.getPropertyValue('--c'));
   // 1.7.2: gestrichelte Linie mit „+ …“ darauf statt Kasten (CSS .eline)
   b.innerHTML = `<em><span aria-hidden="true">+</span>${label}</em>`;
   b.addEventListener('mousedown', event => event.preventDefault());
   b.addEventListener('pointerdown', event => event.stopPropagation());
   b.addEventListener('click', event => {
    event.stopPropagation();
    finished = true;
    const text = input.value.trim();
    if (text && text !== task.t) { undoSnapshot = snapshot(); task.t = text; ensureList(task); save(); }
    openTodoInsert(card.id, kind, task.id);
   });
   return b;
  };
  item.before(line('before', 'To-Do davor'));
  item.after(line('after', 'To-Do danach'), line('parallel', 'To-Do parallel'));
 }
 // Fokus im Feld lassen, damit das Antippen des Stifts nicht erst das Feld schließt
 linkButton.addEventListener('mousedown', event => event.preventDefault());
 linkButton.addEventListener('pointerdown', event => event.stopPropagation());
 deleteButton.addEventListener('mousedown', event => event.preventDefault());
 deleteButton.addEventListener('pointerdown', event => event.stopPropagation());
 deleteButton.addEventListener('click', event => {
  event.stopPropagation();
  finished = true;            // nichts speichern, das To-Do kommt weg (mit Rückgängig)
  deleteWithUndo(task.id);
 });
 linkButton.addEventListener('click', event => {
  event.stopPropagation();
  finished = true;
  const text = input.value.trim();
  const before = snapshot();
  if (text && text !== task.t) { undoSnapshot = before; task.t = text; ensureList(task); save(); }
  render();
  todoActions(task.id);  // 1.6.0: Overlay statt kleinem Menü
 });
 const finish = keep => {
  if (finished) return;
  finished = true;
  const text = input.value.trim();
  if (keep && text && text !== task.t) {
   undoSnapshot = snapshot();
   const becameList = !isList(task) && LIST_PATTERN.test(text);
   task.t = text;
   ensureList(task);
   save();
   render();
   toast(becameList ? 'Jetzt eine Liste. Punkte unten eintippen.' : 'Gespeichert.', true);
   if (becameList) focusListInput(task.id);
  } else {
   render();
  }
 };
 input.addEventListener('keydown', event => {
  event.stopPropagation();
  if (event.key === 'Enter') { event.preventDefault(); finish(true); }
  if (event.key === 'Escape') { event.preventDefault(); finish(false); }
 });
 input.addEventListener('blur', () => finish(true));
 input.addEventListener('click', event => event.stopPropagation());
}
// Version D: Eingabefeld für ein neues To-Do auf der Karte cardId. kind/refId wie bei hookTodo.
// Enter legt an und öffnet gleich das nächste Feld (davor: wieder davor, sonst hinter dem neuen).
function openTodoInsert(cardId, kind, refId) {
 const card = getTask(cardId);
 if (!isCard(card)) { render(); return; }
 // Mit „Nur Startklares“ die Karte ganz aufklappen, sonst wäre das neue To-Do gleich wieder eingeklappt
 todosOf(card).forEach(t => foldOpen.add(t.id));
 render();
 // 1.13.1 (Bo): Im Tagesplan gibt es die Themenkarte nicht als Ganzes. Das Feld kommt dort an das To-Do, an dem man
 // bearbeitet hat (in dessen Tageskarte .hc), und das neue To-Do kommt an denselben Tag (planInsertedLikeRef).
 const inHeute = state.view === 'heute';
 const dayItem = inHeute && refId ? document.querySelector(`#acc .hc:not(.rnext) .titem:not(.mirror)[data-id="${CSS.escape(refId)}"]`)
  || document.querySelector(`#acc .hc:not(.rnext) .titem[data-id="${CSS.escape(refId)}"]`) : null;
 const cardEl = inHeute ? dayItem && dayItem.closest('.hc') : document.querySelector(`#acc .tc[data-id="${cardId}"]`);
 if (!cardEl) return;
 const itemOf = id => !id ? null : inHeute ? (id === refId ? dayItem : null) : cardEl.querySelector(`.titem[data-id="${id}"]`);
 const box = document.createElement('div');
 box.className = 'insrow tinsrow';
 box.style.setProperty('--c', cardEl.style.getPropertyValue('--c'));
 const label = { before: 'To-Do davor', after: 'To-Do danach', parallel: 'To-Do parallel' }[kind] || 'Neues To-Do';
 box.innerHTML = `<input class="tinput" placeholder="${label}" aria-label="${label}" autocomplete="off" enterkeyhint="done">`;
 const ref = getTask(refId);
 if (kind === 'before' && itemOf(refId)) itemOf(refId).before(box);
 else if (itemOf(refId)) itemOf(refId).after(box);
 else cardEl.querySelector('.tlist')?.prepend(box);
 if (!box.isConnected) cardEl.querySelector('.tlist').append(box);
 const input = box.querySelector('input');
 input.focus();
 let finished = false;
 const finish = keep => {
  if (finished) return;
  finished = true;
  const text = input.value.trim();
  if (!keep || !text || !isCard(getTask(cardId))) { render(); return; }
  undoSnapshot = snapshot();
  const task = insertTodo(text, getTask(cardId), kind, refId);
  if (inHeute) planInsertedLikeRef(task, getTask(refId), kind, getTask(cardEl.dataset.id));
  save();
  if (isList(task)) { render(); focusListInput(task.id); return; }
  // 1.1.2: Das nächste Feld „davor“ kommt vor das eben angelegte To-Do (vorher landete es dahinter)
  if (kind === 'before') openTodoInsert(cardId, 'before', task.id);
  else openTodoInsert(cardId, kind === 'at' ? 'at' : kind, task.id);
 };
 input.addEventListener('keydown', event => {
  event.stopPropagation();
  if (event.key === 'Enter') { event.preventDefault(); finish(true); }
  if (event.key === 'Escape') { event.preventDefault(); finish(false); }
 });
 input.addEventListener('blur', () => finish(true));
 input.addEventListener('click', event => event.stopPropagation());
}
// 1.13.1 (Bo): Neues To-Do aus dem Bearbeitungsmodus im Tagesplan kommt an denselben Tag wie das To-Do, an dem es
// angelegt wurde, und an dieselbe Stelle: davor = übernimmt den Platz der Tageskarte (das bisherige hängt jetzt
// darunter), danach = hängt in derselben Tageskarte, parallel = eigene Tageskarte direkt hinter dieser (dayCardTask).
function planInsertedLikeRef(task, ref, kind, dayCardTask) {
 if (!task || !ref || !ref.today || ref.done) return;
 task.today = true;
 task.todayDay = ref.todayDay || null;
 task.backlog = false;
 if (kind === 'before') {
  // insertTodo hat es schon eingeplant (mit todayBy, damit es beim Ausschalten von ref mit herausgeht)
  task.todayOrder = (dayCardTask || ref).todayOrder ?? nextTodayOrder();
 } else {
  task.todayBy = null;
  task.todayOrder = kind === 'parallel' ? ((dayCardTask || ref).todayOrder ?? 0) + 0.5 : (ref.todayOrder ?? nextTodayOrder());
 }
}
// Version D: Kopf einer Karte bearbeiten (oder neu anlegen). Leer = kein Kopf.
function startHeadEdit(cardId) {
 const card = getTask(cardId);
 const cardEl = document.querySelector(`#acc .tc[data-id="${cardId}"]`);
 if (!isCard(card) || !cardEl) return;
 let head = cardEl.querySelector('.chd');
 if (!head) {
  head = document.createElement('div');
  head.className = 'chd';
  cardEl.prepend(head);
  cardEl.classList.add('hashead');
 }
 const input = editField(card.t || '', 'Kartenthema');
 input.placeholder = 'Kartenthema';
 head.textContent = '';
 head.append(input);
 // 1.1.12: Wie beim To-Do: drei Punkte (Karte verschieben) und Mülleimer (ganze Karte löschen)
 const mk = (cls, icon, label) => {
  const b = document.createElement('button');
  b.type = 'button'; b.className = cls; b.innerHTML = icon; b.title = label; b.setAttribute('aria-label', label);
  b.addEventListener('mousedown', event => event.preventDefault());
  b.addEventListener('pointerdown', event => event.stopPropagation());
  head.append(b);
  return b;
 };
 const dots = mk('mini linkbtn editpen editdots', ICON_DOTS, 'Menü der Karte');
 dots.setAttribute('aria-haspopup', 'menu');
 const trash = mk('mini del editdel', ICON_TRASH, 'Ganze Karte löschen');
 head.classList.add('editing');
 fitEditField(input);
 input.focus();
 input.setSelectionRange(input.value.length, input.value.length);
 let finished = false;
 const finish = keep => {
  if (finished) return;
  finished = true;
  const text = input.value.trim();
  if (keep && text !== (card.t || '')) {
   undoSnapshot = snapshot();
   card.t = text;
   card.theme = true;
   save();
  }
  render();
 };
 trash.addEventListener('click', event => {
  event.stopPropagation();
  finished = true;
  deleteWithUndo(cardId);
 });
 dots.addEventListener('click', event => {
  event.stopPropagation();
  finish(true);
  cardActions(cardId);  // 1.6.0: Overlay mit allem zur Karte (vorher nur „Karte verschieben …“)
 });
 input.addEventListener('keydown', event => {
  event.stopPropagation();
  if (event.key === 'Enter') { event.preventDefault(); finish(true); }
  if (event.key === 'Escape') { event.preventDefault(); finish(false); }
 });
 input.addEventListener('blur', () => finish(true));
 input.addEventListener('click', event => event.stopPropagation());
}
// 1.4.3, Desktop: offenes Textfeld im leeren Kopf. Enter (oder Feld verlassen) macht den Text zum Kartentitel,
// Escape leert es wieder.
function commitHeadInput(input) {
 const card = getTask(input.dataset.id);
 const text = input.value.trim();
 if (!isCard(card) || !text || hasHead(card)) return false;
 undoSnapshot = snapshot();
 card.t = text;
 card.theme = true;
 save();
 render();
 return true;
}
document.addEventListener('keydown', event => {
 const input = event.target;
 if (!input.matches || !input.matches('.hin')) return;
 event.stopPropagation();
 if (event.key === 'Enter') { event.preventDefault(); if (!commitHeadInput(input)) input.blur(); }
 if (event.key === 'Escape') { event.preventDefault(); input.value = ''; input.blur(); }
}, true);
document.addEventListener('focusout', event => {
 if (event.target.matches && event.target.matches('.hin') && event.target.value.trim()) setTimeout(() => commitHeadInput(event.target), 0);
});
// Einträge im Menü ⋯ einer Karte (auch beim Rechtsklick auf die Karte, 1.2.0)
// 1.15.0 (Bo): wie das Akkordeon im Overlay der Themenkarte
function cardMenuItemsHtml(card) {
 const item = (act, label) => `<button role="menuitem" data-act="${act}" data-id="${card.id}">${label}</button>`;
 return item('tset', 'Einstellungen …') + item('tmark', 'Markierung setzen …') + item('trep', 'Wiederkehren einstellen …')
  + `<hr><button role="menuitem" class="danger" data-act="carddel" data-id="${card.id}">Karte löschen</button>`;
}
// 1.1.2: Einmal auf ein To-Do mit eingeklappter Kette tippen = auf/zu. Wartet kurz, denn doppelt tippen bearbeitet.
let foldTimer = null;
function toggleFoldSoon(id) {
 clearTimeout(foldTimer);
 foldTimer = setTimeout(() => {
  if (document.querySelector('.titem.editing, .tinput:focus')) return;
  toggleFold(id);
 }, DOUBLE_TAP_MS);
}
function toggleFold(id) {
 if (foldOpen.has(id)) foldOpen.delete(id);
 else foldOpen.add(id);
 render();
}
// Abhaken oder wieder öffnen. Version D: kein Popup mehr danach. Das To-Do, das in der Kette darunter wartet,
// ist danach von selbst nicht mehr ausgegraut. Erledigte To-Dos verschwinden von der Karte nach „Erledigt“.
// 1.7.0: mirrorEl = der gespiegelte To-Do (.mirror), auf dem abgehakt wurde. Er verschwindet mit dem Original.
async function toggleDone(id, mirrorEl = null) {
 const task = getTask(id);
 if (!task) return;
 undoSnapshot = snapshot();
 if (task.done) {
  task.done = false;
  task.doneAt = null;
  delete task.repDone;
  save();
  render();
  return;
 }
 const els = [...new Set([document.querySelector(`#acc .titem:not(.mirror)[data-id="${id}"], #acc .card[data-id="${id}"]`), mirrorEl])].filter(Boolean);
 if (els.length && state.anim) {
  els.forEach(el => {
   el.querySelector('.check')?.setAttribute('aria-checked', 'true');
   el.classList.add('leaving');
  });
  await new Promise(resolve => setTimeout(resolve, 320));
 }
 // 1.2.1: Ein ausgegrautes To-Do (davor ist noch etwas offen) abhaken: Nur dieses To-Do fällt heraus,
 // die Kette drumherum bleibt bestehen (A → B → C, B abhaken = A → C, C bleibt gesperrt).
 passDayPosition(task);
 // 1.10.0: Ein wiederholtes To-Do bleibt in seiner Kette (am nächsten fälligen Tag ist es wieder offen) und merkt
 // sich den Tag, an dem es abgehakt wurde (applyRepeats)
 if (isRepeating(task)) task.repDone = todayKey();
 else spliceOutOfChain(task);
 task.done = true;
 task.doneAt = Date.now();
 save();
 render();
}
// 1.7.7: Positionszahl im Tagesplan gehört der ganzen Kette. Wird ein geplantes To-Do abgehakt, übernimmt das
// nächste Glied seiner Kette (am selben Tag geplant, wartet direkt darauf) seinen Platz (todayOrder). So rückt in
// „1 → 2 → 3“ das nachfolgende Glied auf die 1, bevor die nächste Karte aufrückt.
function passDayPosition(task) {
 if (!task.today || task.todayOrder == null) return;
 const day = shownDayOf(task);
 allTasks().forEach(other => {
  // 1.8.5: Wartet other noch auf einen anderen Zweig, bekommt es die Position erst von dem, der zuletzt fertig wird
  if (other !== task && other.today && !other.done && other.needs.includes(task.id) && shownDayOf(other) === day
   && !openNeeds(other).some(x => x !== task.id)) {
   other.todayOrder = task.todayOrder;
  }
 });
}
// 1.2.1: Nimmt ein noch gesperrtes To-Do aus allen Ketten, bevor es abgehakt wird. Wer es brauchte, braucht danach
// das, was davor noch offen war (needs bleibt needs, soft bleibt soft). Ohne offene Vorher-To-Dos ändert sich nichts.
function spliceOutOfChain(task) {
 const hard = openNeeds(task);
 const soft = task.soft.filter(id => getTask(id) && !getTask(id).done);
 if (!hard.length && !soft.length) return;
 const uniq = list => [...new Set(list)];
 allTasks().forEach(other => {
  if (other === task) return;
  if (other.needs.includes(task.id)) {
   other.needs = uniq(other.needs.flatMap(id => id === task.id ? hard : [id]));
   other.soft = uniq([...other.soft, ...soft]).filter(id => !other.needs.includes(id));
  } else if (other.soft.includes(task.id)) {
   other.soft = uniq(other.soft.flatMap(id => id === task.id ? [...hard, ...soft] : [id]));
  }
 });
 task.needs = task.needs.filter(id => !hard.includes(id));
 task.soft = task.soft.filter(id => !soft.includes(id));
}
// Popup „Muss etwas anderes vorher passieren?“ (Knopf „+ Vorher-To-Do“ auf Karten)
async function askBefore(id) {
 const task = getTask(id);
 const existing = canPrecede(id);
 const pickExisting = existing.length
  ? `<details style="margin-top:10px"><summary class="link" style="cursor:pointer">Oder ein To-Do wählen, das schon da ist</summary>`
   + `<select class="field" name="link" style="margin-top:8px"><option value="">–</option>${taskOptionsHtml(existing)}</select></details>`
  : '';
 const r = await modal(`<h2>${task.goal ? 'Was gehört noch dazu?' : 'Muss etwas anderes vorher passieren?'}</h2><p>${task.goal ? 'Ziel' : 'Für'}: ${esc(task.t)}</p>
  <input class="field" name="text" placeholder="z. B. Erst klären, wer zuständig ist" autocomplete="off" aria-label="Muss etwas anderes vorher passieren?">
  ${pickExisting}
  ${kindChoiceHtml()}<div class="btns">${buttonHtml('', 'Nichts, ich kann loslegen', 'ghost')}${buttonHtml('ok', 'Hinzufügen', 'pri')}</div>`);
 if (r.v !== 'ok') return;
 const before = snapshot();
 // Entweder ein vorhandenes To-Do verknüpfen oder ein neues anlegen
 const other = r.vals.link ? getTask(r.vals.link) : r.vals.text ? createTask(r.vals.text) : null;
 if (!other) return;
 linkBefore(task, other, r.vals.kind);
 if (!r.vals.link) other.backlog = !!task.backlog;
 if (task.today && r.vals.kind !== 'help' && !other.today) { other.today = true; other.todayDay = task.todayDay || null; }
 undoSnapshot = before;
 save();
 render();
}
// Popup „Neues Ziel / Neues To-Do“ (Knopf + unten und + in jeder Spalte).
//   text = Vorbelegung des Titels, parent = To-Do, vor das das neue kommen soll,
//   mode = 'sub' öffnet direkt „Unter-To-Do“, place = vorbelegter Ort „bereichId|kategorieId“
//   (ohne: der gerade sichtbare Ort). Gibt true zurück, wenn etwas angelegt wurde.
async function addTask({ text = '', parent = null, mode = null, place = currentPlace() } = {}) {
 const openBereichId = place.split('|')[0];
 const context = parent;
 const candidates = allTasks().filter(t => !t.done);
 const asSub = mode ? mode === 'sub' : !!context;
 // Version C: Neues To-Do ohne Zusammenhang (weißer Knopf unten, „Später einsortieren“) = Popup wie eine Karte
 if (!asSub) return newTaskDialog(text, place);
 // Vorauswahl bei „Kommt vor“: das To-Do aus dem Zusammenhang, sonst das erste Ziel im offenen Bereich
 const preselected = context || (candidates.find(p => p.goal && isIn(p, openBereichId)) || {}).id;
 const parentTask = parent && getTask(parent);
 const betweenOption = parentTask && parentTask.needs.length
  ? `<label class="opt"><input type="checkbox" name="between"> Dazwischen einfügen – was bisher vor „${esc(parentTask.t)}“ kam, kommt dann vor das neue</label>`
  : '';
 // Die Klassen only-goal/only-sub blendet das CSS je nach gewählter Art aus
 const r = await modal(`<h2><span class="only-goal">Neues Ziel</span><span class="only-sub">Neues To-Do</span></h2>
  <input class="field" name="text" value="${esc(text)}" placeholder="${asSub ? 'Was ist zu tun?' : 'Was willst du erreichen? z. B. Neue Kund*innen gewinnen'}" autocomplete="off" aria-label="Titel">
  <div class="seg"><label><input type="radio" id="w-goal" name="what" value="goal"${asSub ? '' : ' checked'}>Neues Ziel</label><label><input type="radio" id="w-sub" name="what" value="sub"${asSub ? ' checked' : ''}>Unter-To-Do</label></div>
  <div class="only-goal">${placePickerHtml(place)}<label class="opt"><input type="checkbox" name="bl"> Erst mal ins Backlog</label></div>
  <div class="only-sub"><label class="lbl">Kommt vor</label><select class="field" name="parent">${taskOptionsHtml(candidates, preselected)}</select>
  ${betweenOption}</div>
  ${preListHtml()}
  <div class="btns">${buttonHtml('ok', 'Hinzufügen', 'pri')}</div>`);
 if (r.v !== 'ok' || !r.vals.text) return false;
 undoSnapshot = snapshot();
 // Im Tab „Heute“ angelegte To-Dos kommen gleich nach „Heute“
 const today = state.view === 'heute';
 const preEntries = r.vals._pre;
 let created;
 if (r.vals.what === 'goal') {
  const [cat, area] = r.vals.place.split('|');
  created = createTask(r.vals.text, { goal: true, cat: cat || null, area: area || null, today, backlog: !!r.vals.bl && !today });
 } else {
  const before = getTask(r.vals.parent);
  if (!before) return false;
  created = createTask(r.vals.text, { today, backlog: !!before.backlog && !today });
  // „Dazwischen einfügen“: die bisherigen Vorher-To-Dos wandern zum neuen To-Do
  if (r.vals.between && before.id === parent) {
   created.needs.push(...before.needs);
   before.needs = [];
  }
  linkBefore(before, created, 'hard');
 }
 createPreTasks(created, preEntries, today);
 const count = preEntries.length;
 save();
 render();
 return true;
}
// Liste „Später einsortieren“ abarbeiten (bleibt offen, bis „Fertig“ gedrückt wird)
async function sortInbox() {
 for (;;) {
  if (!state.inbox.length) return;
  const rows = state.inbox.map(item => `<div class="lrow"><span>${esc(item.t)}</span>`
   + `<button class="btn" data-v="sort:${item.id}" style="min-height:40px">Einsortieren</button>`
   + `<button class="mini" data-v="rm:${item.id}" aria-label="Löschen">×</button></div>`).join('');
  const r = await modal(`<h2>Später einsortieren</h2><p>Was dir zwischendurch eingefallen ist.</p>
   ${rows}
`);
  if (!r.v) return;
  const [action, itemId] = r.v.split(':');
  const item = state.inbox.find(i => i.id === itemId);
  if (!item) continue;
  if (action === 'rm') {
   undoSnapshot = snapshot();
   state.inbox = state.inbox.filter(i => i !== item);
   save();
   render();
   continue;
  }
  const before = snapshot();
  if (await addTask({ text: item.t, parent: item.ctx && getTask(item.ctx) ? item.ctx : null })) {
   state.inbox = state.inbox.filter(i => i.id !== itemId);
   undoSnapshot = before;
   save();
   render();
  }
 }
}
// Löst die Verbindung „beforeId kommt vor task“. Gehört das Vorher-To-Do danach
// zu nichts mehr, wird es zu einem eigenen Ziel.
function unlinkBefore(task, beforeId) {
 task.needs = task.needs.filter(id => id !== beforeId);
 task.soft = task.soft.filter(id => id !== beforeId);
 if (getTask(beforeId) && !parentsOf(beforeId).length) getTask(beforeId).goal = true;
}
// Ein vorhandenes To-Do verknüpfen: asBefore = true „kommt vorher“, sonst „zahlt auch ein auf“
async function linkExisting(task, asBefore) {
 const choices = asBefore ? canPrecede(task.id) : canFollow(task.id);
 const pending = modal(`<h2>${asBefore ? 'Was muss vorher erledigt sein?' : 'Wozu gehört es noch?'}</h2><p>Auch aus anderen Bereichen.</p>`
  + (choices.length ? `<label class="lbl">Bereich</label><select class="field" name="lb" aria-label="Bereich"></select>`
   + `<div class="lkat"><label class="lbl">Kategorie</label><select class="field" name="lk" aria-label="Kategorie"></select></div>`
   + `<label class="lbl">To-Do</label><select class="field" name="o" aria-label="To-Do"></select>` : '<p>Gerade passt nichts.</p>')
  + `${choices.length ? `<div class="btns">${buttonHtml('ok', 'Verknüpfen', 'pri')}</div>` : ''}`);
 // Version C: Schritt für Schritt wählen – erst Bereich, dann Kategorie, dann das To-Do.
 // Es stehen nur Bereiche und Kategorien zur Wahl, in denen auch etwas Passendes liegt.
 const bereichSelect = $('#modal [name=lb]');
 const kategorieSelect = $('#modal [name=lk]');
 const taskSelect = $('#modal [name=o]');
 if (bereichSelect) {
  const option = (value, text, selected) => `<option value="${value}"${selected ? ' selected' : ''}>${esc(text)}</option>`;
  const [ownBereich, ownKategorie] = placeOf(task).split('|');
  const bereiche = visibleBereiche().filter(b => choices.some(t => isIn(t, b.id)));
  const fillTasks = () => {
   const bereich = getBereich(bereichSelect.value);
   const inPlace = choices.filter(t => isIn(t, bereichSelect.value, bereich && bereich.subs.length ? kategorieSelect.value : ''));
   taskSelect.innerHTML = taskOptionsHtml(inPlace);
  };
  const fillKategorien = preferred => {
   const bereich = getBereich(bereichSelect.value);
   const kategorien = bereich ? bereich.subs.filter(k => choices.some(t => isIn(t, bereich.id, k.id))) : [];
   const chosen = kategorien.find(k => k.id === preferred) || kategorien[0];
   kategorieSelect.innerHTML = kategorien.map(k => option(k.id, k.name, k === chosen)).join('');
   kategorieSelect.closest('.lkat').hidden = !kategorien.length;
   fillTasks();
  };
  const startBereich = bereiche.find(b => b.id === ownBereich) || bereiche[0];
  bereichSelect.innerHTML = bereiche.map(b => option(b.id, b.name, b === startBereich)).join('');
  fillKategorien(ownKategorie);
  bereichSelect.addEventListener('change', () => fillKategorien(''));
  kategorieSelect.addEventListener('change', fillTasks);
 }
 const q = await pending;
 if (q.v !== 'ok' || !q.vals.o || !getTask(q.vals.o)) return;
 if (asBefore) unlockAfter(task, getTask(q.vals.o));
 else linkBefore(getTask(q.vals.o), task, 'hard');
}
// Version D: task erst freischalten, wenn other erledigt ist. Steht other auf derselben Karte weiter unten,
// rutscht task unter das Ende von others Kette (parallel), damit die Reihenfolge oben → unten stimmt.
function unlockAfter(task, other) {
 if (!task.needs.includes(other.id)) task.needs.push(other.id);
 const card = cardOf(task);
 if (card && other.in === card.id && byOrd(other, task) > 0) {
  // 1.8.5: task kommt unter das Ende von others Kette (wartet auf other, treeifyCard hängt es ans Ende)
  const keep = task.needs.filter(x => !chainPreds(task).some(p => p.id === x));
  unhook(task);
  task.needs = [...new Set([...task.needs, ...keep])];
  let end = other;
  for (let next = chainNext(end); next && next !== task; next = chainNext(end)) end = next;
  hookTodo(task, card, 'parallel', end.id);
 }
}
// Löschen mit Hinweis und „Rückgängig“ (Papierkorb-Knopf)
function deleteWithUndo(id) {
 const task = getTask(id);
 if (!task) return;
 undoSnapshot = snapshot();
 const label = isCard(task) ? cardLabel(task) : task.t;
 const count = isCard(task) ? todosOf(task).length : 0;
 deleteTask(id);
 save();
 render();
 toast(isCard(task) ? `Karte „${esc(label)}“ gelöscht${count ? ` – mit ${count} To-Do${pluralS(count)}` : ''}.` : `„${esc(label)}“ gelöscht.`, true);
}
// Version D: Löscht ein To-Do (die Kette schließt sich: A → B → C, B weg = A → C) oder eine ganze Karte
// mit allen ihren To-Dos. Verbindungen anderer To-Dos dorthin fallen weg.
function deleteTask(id) {
 const task = getTask(id);
 if (!task) return;
 const ids = new Set(isCard(task) ? [id, ...todosOf(task).map(t => t.id)] : [id]);
 if (!isCard(task)) unhook(task);
 ids.forEach(x => { delete state.tasks[x]; });
 allTasks().forEach(t => {
  t.needs = t.needs.filter(x => !ids.has(x));
  t.soft = t.soft.filter(x => !ids.has(x));
  if (ids.has(t.todayBy)) t.todayBy = null;
 });
}
// Bereich löschen, nach Sicherheitsfrage. Die To-Dos bleiben und stehen danach unter „Ohne Bereich“.
// Gibt true zurück, wenn gelöscht wurde.
const colorChoicesHtml = (currentColor, list = COLORS) => list.map((color, i) => `<label style="--c:${color}" aria-label="${list === PALE_COLORS ? 'Blasse ' : ''}Farbe ${i + 1}">`
 + `<input type="radio" name="color" value="${color}"${currentColor === color ? ' checked' : ''}></label>`).join('');
// Bereich anlegen (ohne id) oder seine Einstellungen (mit id): Name und Farbe.
// 1.6.0: Einstellungen gelten sofort (X schließt). Löschen steht im ⋯ des Bereichs (bereichMenuItemsHtml).
async function bereichDialog(id) {
 const bereich = id ? getBereich(id) : null;
 if (id && !bereich) return;
 if (bereich) { await bereichActions(id); return; }  // 1.15.0: Einstellungen = Overlay des Bereichs
 const r = await modal(`<h2>Neuer Bereich</h2>
  <label class="lbl" for="b-name">Name</label><input class="field" id="b-name" name="name" placeholder="z. B. Freund*innen" aria-label="Name" autocomplete="off">
  <label class="lbl">Farbe</label><div class="swatches">${colorChoicesHtml(COLORS[state.cats.length % COLORS.length])}</div>
  <p class="ovsub">Blass</p><div class="swatches pale">${colorChoicesHtml('', PALE_COLORS)}</div>
  <div class="btns">${buttonHtml('ok', 'Anlegen', 'pri')}</div>`);
 if (r.v !== 'ok' || !r.vals.name) return;
 undoSnapshot = snapshot();
 const created = { id: uid(), name: r.vals.name, color: r.vals.color, subs: [] };
 addSammlung(created);
 state.cats.push(created);
 state.openCat = created.id;
 currentColumn = 0;
 save();
 render();
}
/* ---------- 1.12.0 (Bo): Art eines To-Dos ----------
   Es gibt drei Arten: Einzel-To-Do, Liste (Text beginnt mit „Liste:“, Punkte in task.list) und Themenkarte (Karte
   mit Kopf). Wiederholen ist ein Zusatz, den jede Art haben kann (task.rep bzw. card.rep).
   Umstellen (⋯ → „Art: … “ bzw. Rechtsklick → „Art ändern …“):
   - Einzel ↔ Liste: nur „Liste:“ vorn dazu oder weg. Die Punkte bleiben gespeichert (wie bisher beim Umbenennen).
   - Einzel/Liste → Themenkarte: Der Text wird der Kopf. Stand das To-Do allein auf seiner Karte, wird genau diese
     Karte zur Themenkarte, sonst kommt eine neue Themenkarte direkt darüber in dieselbe Spalte. Punkte einer Liste
     werden To-Dos auf der Karte (Erledigtes bleibt erledigt). Wiederholung, Wichtig und Tagesplan gehen mit.
   - Themenkarte → Liste: Der Kopf wird eine Liste, die To-Dos der Karte werden ihre Punkte (Verbindungen fallen weg).
   - Themenkarte → Einzel: leer = der Kopf wird ein To-Do; genau ein offenes To-Do = dieses bleibt als Einzel-To-Do,
     der Kopf fällt weg. Mit mehr offenen To-Dos geht es nicht (dann als Liste umstellen). */
const KIND_NAMES = { single: 'Einzel-To-Do', list: 'Liste', theme: 'Themenkarte' };
const KIND_ICONS = {
 single: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8"/></svg>',
 list: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9.6 7.5h8M9.6 12h8M9.6 16.5h8M5.5 7.5h.01M5.5 12h.01M5.5 16.5h.01"/></svg>',
 theme: ICON_CARD_SMALL
};
const kindOf = task => isCard(task) ? 'theme' : isList(task) ? 'list' : 'single';
const KIND_FIELDS = ['rep', 'repDone', 'repAuto', 'repSkip', 'important', 'today', 'todayDay', 'todayOrder', 'tags', 'note'];
// Wiederholung, Wichtig und Tagesplan von from auf to übertragen (bei from danach weg)
function passKindFields(from, to) {
 KIND_FIELDS.forEach(key => {
  if (from[key] === undefined || from[key] === null || from[key] === false) delete to[key];
  else to[key] = from[key];
  delete from[key];
 });
 to.todayBy = null;
 if (!to.today) { to.today = false; to.todayDay = null; }
}
function changeKind(id, kind) {
 const task = getTask(id);
 if (!task || task.done || kindOf(task) === kind) return null;
 if (!isCard(task)) {
  if (kind === 'list') { task.t = 'Liste: ' + task.t; ensureList(task); return task; }
  if (kind === 'single') { task.t = shownTitle(task); return task; }
  // → Themenkarte
  const old = cardOf(task);
  const alone = old && !isTheme(old) && todosOf(old).length === 1;
  const card = alone ? old : newCard({ cat: old ? old.cat : task.cat || null, area: old ? old.area : task.area || null,
   backlog: !!(old ? old.backlog : task.backlog), prio: (old ? old.prio : task.prio || 0) + 0.5 });
  card.t = shownTitle(task);
  card.theme = true;
  passKindFields(task, card);
  const items = isList(task) ? task.list || [] : [];
  deleteTask(task.id);
  items.forEach((item, i) => {
   const todo = createTask(item.t, { in: card.id, ord: i, backlog: !!card.backlog, done: !!item.done, doneAt: item.done ? Date.now() : null });
   if (card.today && !todo.done) Object.assign(todo, { today: true, todayBy: card.id, todayDay: card.todayDay, todayOrder: card.todayOrder });
  });
  return card;
 }
 // Themenkarte → Liste oder Einzel-To-Do (die Karte bleibt an ihrem Platz, ohne Kopf)
 const todos = todosOf(task);
 // Themenkarte mit genau einem offenen To-Do → dieses To-Do ist dann ein Einzel-To-Do (der Kopf fällt weg).
 // Erledigte To-Dos der Karte kommen je auf eine eigene Karte am selben Ort (bleiben unter „Erledigt“).
 const openOnCard = todos.filter(t => !t.done);
 // 1.15.0 (Bo): Mit mehreren offenen To-Dos zerfällt die Karte in Einzel-To-Dos, jedes auf einer eigenen Karte direkt
 // darunter (das Overlay sagt es vorher). Die Verbindungen zwischen ihnen fallen weg, das erste bleibt auf dieser Karte.
 if (kind === 'single' && openOnCard.length > 1) {
  const ids = new Set(todos.map(t => t.id));
  todos.forEach(t => { t.needs = t.needs.filter(x => !ids.has(x)); });
  openOnCard.slice(1).forEach((t, i) => {
   const own = newCard({ cat: task.cat, area: task.area, backlog: !!task.backlog, prio: (task.prio || 0) - (i + 1) * 0.01 });
   t.in = own.id;
   t.ord = 0;
   if (task.important && !t.important) t.important = true;
   if (Array.isArray(task.tags) && !t.tags) t.tags = [...task.tags];
  });
  openOnCard.splice(1);
 }
 if (kind === 'single' && openOnCard.length === 1) {
  const only = openOnCard[0];
  todos.filter(t => t.done).forEach(t => {
   unhook(t);
   t.in = newCard({ cat: task.cat, area: task.area, backlog: !!task.backlog, prio: task.prio, done: true, doneAt: t.doneAt }).id;
   t.ord = 0;
  });
  // Wiederholung, Wichtig, Tagesplan der Karte gehen auf das To-Do, wenn es selbst keine eigenen hat
  KIND_FIELDS.forEach(key => {
   if (task[key] !== undefined && task[key] !== null && task[key] !== false && (only[key] === undefined || only[key] === null || only[key] === false)) only[key] = task[key];
   delete task[key];
  });
  if (only.today && only.todayBy === task.id) only.todayBy = null;
  task.t = '';
  delete task.theme;
  delete task.closed;
  delete task.regel;
  return only;
 }
 const list = todos.map(t => ({ id: uid(), t: shownTitle(t), done: !!t.done }));
 todos.forEach(t => deleteTask(t.id));
 const title = shownTitle(task) || 'Ohne Titel';
 const todo = createTask(kind === 'list' ? 'Liste: ' + title : title, { in: task.id, ord: 0, backlog: !!task.backlog });
 if (kind === 'list') todo.list = list;
 passKindFields(task, todo);
 task.t = '';
 delete task.theme;
 delete task.closed;
 delete task.regel;
 return todo;
}
/* ---------- 1.15.0 (Bo): Ein Overlay für alles. Das ⋯ öffnet es direkt (kein Zwischenmenü). ----------
   Grundaufbau, für jedes Ding gleich, nur verschieden „bestückt“ (ovShellHtml):
     1. oben klein in Großbuchstaben die Art: Bereich, Kategorie, Themenkarte, Einzel-To-Do, Liste, Tagesplan.
        Bei To-Dos und Themenkarten ist das ein Auswahlmenü (mit Symbol): Art umstellen.
     2. Name (bei Kategorie mit Symbol davor, bei Bereich mit Farbe davor), darunter Notiz bzw. Beschreibung
     3. „In: …“ bzw. „Position“ (Ort mit Auswahlmenüs, Reihenfolge per Ziehen), darunter inAfter (z. B. die
        aufklappbare Positionsliste). 1.15.8 (Bo): Name und Beschreibung stehen direkt unter der Art, der Ort danach.
     4. „Einstellungen“ als Akkordeon. Aktionen ohne Aufklappen (Liste kopieren, Neu erstellen) sind einfache Zeilen.
        Löschen steht immer ganz unten, rot, mit Mülleimer und kurzer Rückfrage im aufgeklappten Punkt.
     5. unten „Abbrechen“ und „Fertig“, oben rechts das X.
   Entwurf: Erst „Fertig“ übernimmt die Änderungen. „Abbrechen“, X und Esc verwerfen sie (state zurück auf den
   Stand vor dem Öffnen). Klick daneben schließt nicht. Ausnahmen, die sofort gelten:
     - Markierungen anlegen und löschen (sie gelten für alle To-Dos, state.tags)
     - Aktionen (Duplizieren, Neu erstellen, Löschen, Liste kopieren). Duplizieren und Neu erstellen übernehmen
       vorher, was im Overlay geändert wurde, und schließen es.
   Freischaltung und Abhängigkeiten ändern state gleich (damit die Kette im Overlay stimmt), werden bei „Abbrechen“
   aber mit verworfen. Art und Ort werden erst bei „Fertig“ umgestellt. */
const ICON_COPY = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>';
const ICON_PLUS_ROW = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';
const OV_KIND_LABELS = { bereich: 'Bereich', kategorie: 'Kategorie', theme: 'Themenkarte', single: 'Einzel-To-Do', list: 'Liste', heute: 'Tagesplan' };
// Markierungen (Tags): state.tags = [{ id, name, color }], am To-Do bzw. an der Themenkarte task.tags = [IDs].
// Knallige Farben, damit sie sich von den gedeckten Bereichsfarben abheben. Rot bleibt „Wichtig!“ vorbehalten.
const TAG_COLORS = ['#ff2d95', '#ff7a00', '#ffc400', '#19c26b', '#00bcd4', '#2f6bff', '#a033ff'];
const allTags = () => Array.isArray(state.tags) ? state.tags : [];
const tagsOf = task => (task && Array.isArray(task.tags) ? task.tags : []).map(id => allTags().find(g => g.id === id)).filter(Boolean);
// Linien am linken Rand (To-Do-Zeile bzw. ganze Themenkarte). Der Name steht im Tooltip und für Screenreader.
function tagLinesHtml(task, cls) {
 const tags = tagsOf(task);
 if (!tags.length || task.done) return '';
 return `<span class="${cls}" role="img" aria-label="Markierung: ${esc(tags.map(g => g.name).join(', '))}" title="${esc(tags.map(g => g.name).join(', '))}">`
  + tags.map(g => `<i style="--tg:${g.color}"></i>`).join('') + '</span>';
}
// Verweise auf gelöschte Markierungen entfernen
function cleanTagRefs() {
 const ids = new Set(allTags().map(g => g.id));
 Object.values(state.tasks).forEach(t => {
  if (!Array.isArray(t.tags)) return;
  const keep = t.tags.filter(id => ids.has(id));
  if (keep.length) t.tags = keep; else delete t.tags;
 });
}

// ---- Bausteine ----
// 1.15.3 (Bo): Alle Punkte sind beim Öffnen zugeklappt. Offen ist nur ein Punkt, den man gezielt gewählt hat
// (z. B. „Markierung setzen …“ im Menü oder Löschen per Wischen). Die aktuelle Einstellung (.accv) steht am Handy
// klein und grau unter dem Titel statt dahinter, damit der Titel nicht hässlich umbricht.
const ovAccHtml = (sec, title, body, { value = '', open = false, cls = '', icon = '' } = {}) =>
 `<section class="acc${cls ? ' ' + cls : ''}" data-sec="${sec}"><button type="button" class="acch" data-ov="acc" aria-expanded="${open}">${icon}<span class="acctw"><span class="acct">${title}</span>`
 + `<small class="accv">${value}</small></span>${ICON_CHEVRON}</button><div class="accb"${open ? '' : ' hidden'}>${body}</div></section>`;
const ovActHtml = (act, title, icon, cls = '') => `<button type="button" class="acch accact${cls ? ' ' + cls : ''}" data-ov="${act}">${icon}<span class="acct">${title}</span></button>`;
// Löschen: ganz unten, rot, Mülleimer. Aufgeklappt die Rückfrage mit den Knöpfen (buttons = [[act, label, cls]])
const ovDeleteHtml = (title, question, buttons, open) => ovAccHtml('del', title,
 `<p class="ovq">${question}</p><div class="ovqbtns"><button type="button" class="btn ghost" data-ov="accclose">Abbrechen</button>`
 + buttons.map(([act, label, cls]) => `<button type="button" class="btn ${cls || ''}" data-ov="${act}">${label}</button>`).join('') + '</div>',
 { cls: 'danger', icon: ICON_TRASH, open });
function ovShellHtml({ kind, kindHtml = '', inHtml = '', inAfter = '', mainHtml = '', accHtml = '', afterAcc = '' }) {
 return `<div class="ov" data-kind="${kind}"><div class="ovkind">${kindHtml || `<span class="ovklbl">${OV_KIND_LABELS[kind]}</span>`}</div>`
  + `<div class="ovmain">${mainHtml}</div>`
  + (inHtml ? `<div class="ovin">${inHtml}</div>` : '') + inAfter
  + `<h3 class="ovsec">Einstellungen</h3><div class="ovacc">${accHtml}</div>${afterAcc}`
  + `<div class="btns ovbtns">${buttonHtml('', 'Abbrechen', 'ghost')}${buttonHtml('ok', 'Fertig', 'pri')}</div></div>`;
}
// Öffnet das Overlay. handlers: { [data-ov]: (button, box) => … } für die Knöpfe im Overlay, onChange(event, box).
// Gibt { v, vals } zurück (v = 'ok' bei „Fertig“, sonst eine Aktion oder null/'' = verwerfen).
async function ovRun(html, handlers = {}, onChange = null, setup = null) {
 const pending = modal(html, { sticky: true });
 const box = $('#modal .box');
 const listening = new AbortController();
 const only = { signal: listening.signal };
 box.addEventListener('click', event => {
  const button = event.target.closest('[data-ov]');
  if (!button || !box.contains(button)) return;
  const act = button.dataset.ov;
  if (act === 'acc') {
   const open = button.getAttribute('aria-expanded') !== 'true';
   button.setAttribute('aria-expanded', open);
   button.nextElementSibling.hidden = !open;
   return;
  }
  if (act === 'accclose') {
   const head = button.closest('.acc').querySelector('.acch');
   head.setAttribute('aria-expanded', 'false');
   head.nextElementSibling.hidden = true;
   return;
  }
  if (handlers[act]) handlers[act](button, box, event);
 }, only);
 if (onChange) {
  box.addEventListener('change', event => onChange(event, box), only);
  box.addEventListener('input', event => onChange(event, box), only);
 }
 if (setup) setup(box, only);
 const r = await pending;
 listening.abort();
 return r;
}
const ovClose = value => { if (closeOpenModal) closeOpenModal(value); };
// Verwerfen: state zurück. Markierungen (global) bleiben, wie sie jetzt sind.
function ovDiscard(before) {
 const tags = allTags();
 state = JSON.parse(before);
 if (tags.length) state.tags = tags; else delete state.tags;
 cleanTagRefs();
 save();
 render();
}
const ovOption = (value, text, selected, disabled = false) => `<option value="${esc(value)}"${selected ? ' selected' : ''}${disabled ? ' disabled' : ''}>${esc(text)}</option>`;
const ovSelect = (name, label, options, cls = '') => `<select class="ovsel${cls ? ' ' + cls : ''}" name="${name}" aria-label="${label}">${options}</select>`;

/* ---- Position per Ziehen (Kategorie in ihrem Bereich, Bereich in der Liste der Bereiche) ----
   Ein kleines Auswahlmenü „Position 2“ klappt die Liste mit Nummern auf. Die eigene Zeile ist hervorgehoben und
   lässt sich am Griff ziehen (oder mit den Pfeilen eine Stelle hoch/runter). list = [{ id, name }], ownId. */
function ovPosHtml(list, ownId) {
 return list.map((x, i) => x.id === ownId
  ? `<li class="cur" data-id="${esc(x.id)}"><b class="ovpnum">${i + 1}</b><span class="ovpgrip" aria-hidden="true">${ICON_GRIP}</span><span class="ovpname">${esc(x.name)}</span>`
   + `<button type="button" class="mini" data-ov="posup" aria-label="Eine Stelle nach oben">↑</button><button type="button" class="mini" data-ov="posdown" aria-label="Eine Stelle nach unten">↓</button></li>`
  : `<li data-id="${esc(x.id)}"><b class="ovpnum">${i + 1}</b><span class="ovpname">${esc(x.name)}</span></li>`).join('');
}
function ovPosRenumber(box) {
 const items = [...box.querySelectorAll('.ovpos li')];
 items.forEach((li, i) => { li.querySelector('.ovpnum').textContent = i + 1; });
 const cur = items.findIndex(li => li.classList.contains('cur'));
 const button = box.querySelector('.ovposbtn b');
 if (button) button.textContent = cur + 1;
 return cur;
}
const ovPosIndex = box => [...box.querySelectorAll('.ovpos li')].findIndex(li => li.classList.contains('cur'));
const ovPosHandlers = {
 pos: (button, box) => {
  const list = box.querySelector('.ovpos');
  list.hidden = !list.hidden;
  button.setAttribute('aria-expanded', !list.hidden);
 },
 posup: (button, box) => { const li = button.closest('li'); if (li.previousElementSibling) li.previousElementSibling.before(li); ovPosRenumber(box); button.focus(); },
 posdown: (button, box) => { const li = button.closest('li'); if (li.nextElementSibling) li.nextElementSibling.after(li); ovPosRenumber(box); button.focus(); }
};
// Ziehen am Griff (Maus und Finger)
function ovPosSetup(box, only) {
 box.addEventListener('pointerdown', event => {
  const li = event.target.closest('.ovpos li.cur');
  if (!li || event.target.closest('button')) return;
  event.preventDefault();
  li.setPointerCapture?.(event.pointerId);
  li.classList.add('drag');
  const move = e => {
   const others = [...li.parentElement.children].filter(x => x !== li);
   const below = others.find(x => { const r = x.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; });
   if (below) below.before(li); else li.parentElement.append(li);
   ovPosRenumber(box);
  };
  const up = () => {
   li.classList.remove('drag');
   li.removeEventListener('pointermove', move);
   li.removeEventListener('pointerup', up);
   li.removeEventListener('pointercancel', up);
  };
  li.addEventListener('pointermove', move);
  li.addEventListener('pointerup', up);
  li.addEventListener('pointercancel', up);
 }, only);
}
const ovPosRowHtml = (list, ownId, label) => {
 const index = list.findIndex(x => x.id === ownId);
 return `<span class="ovinl">Position</span><button type="button" class="ovposbtn" data-ov="pos" aria-expanded="false" aria-label="${label}: Position ändern"><b>${index + 1}</b>${ICON_CHEVRON}</button>`;
};

/* ---- Wiederkehren (Wiederholung, 1.10.0) im Akkordeon ----
   Wie oft: Nie / Täglich / An bestimmten Wochentagen. Wie lange: Dauerhaft / Für X Tage / Bis zu einem Datum.
   Übernommen wird es erst mit „Fertig“; nur eine echte Änderung zählt ab heute (rep.from). */
function repBodyHtml(task) {
 const today = todayKey();
 const rep = validRep(task.rep) ? task.rep : null;
 const every = !rep ? 'none' : isDaily(rep) ? 'daily' : 'weekly';
 const days = rep && !isDaily(rep) ? rep.days : [weekdayOfKey(today)];
 const end = rep && ['count', 'date'].includes(rep.end) ? rep.end : 'never';
 const n = rep && Number.isInteger(rep.n) && rep.n > 0 ? rep.n : 30;
 const until = rep && DAY_KEY_PATTERN.test(rep.until || '') ? rep.until : addDaysToKey(today, 30);
 const radio = (name, value, label, sub, checked) => `<label class="srow"><input type="radio" name="${name}" value="${value}"${checked ? ' checked' : ''}>`
  + `<span class="tx">${label}${sub ? `<small>${sub}</small>` : ''}</span><i aria-hidden="true"></i></label>`;
 const weekdays = WEEKDAY_NAMES.map((name, d) => `<label><input type="checkbox" name="wd${d}"${days.includes(d) ? ' checked' : ''}><b>${name}</b></label>`).join('');
 return `<div class="hset repset"><h3 class="shd">Wie oft</h3><div class="sgrp">`
  + radio('every', 'none', 'Nicht wiederholen', '', every === 'none')
  + radio('every', 'daily', 'Täglich', '', every === 'daily')
  + radio('every', 'weekly', 'An bestimmten Tagen jede Woche', '', every === 'weekly')
  + `<div class="wdays" role="group" aria-label="Wochentage">${weekdays}</div>`
  + `</div><div class="rhow"${every === 'none' ? ' hidden' : ''}><h3 class="shd">Wie lange</h3><div class="sgrp">`
  + radio('end', 'never', 'Dauerhaft', '', end === 'never')
  + radio('end', 'count', 'Für eine Anzahl Tage', 'ab heute mitgezählt', end === 'count')
  + `<div class="repn rcount"><input class="field" type="number" name="n" min="1" max="3650" inputmode="numeric" value="${n}" aria-label="Anzahl Tage"><span>Tage</span></div>`
  + radio('end', 'date', 'Bis zu einem Datum', 'einschließlich', end === 'date')
  + `<div class="repn rdate"><input class="field" type="date" name="until" min="${today}" value="${until}" aria-label="Letzter Tag"></div>`
  + `</div></div><p class="snote">${isCard(task) ? 'An jedem fälligen Tag steht die Karte mit allen offenen To-Dos darin von selbst im Tagesplan.'
   : 'Abgehakt gilt nur für den Tag: Am nächsten fälligen Tag ist es wieder offen und steht von selbst im Tagesplan.'}</p></div>`;
}
// Wiederholung aus den Feldern (null = keine). Ohne Wochentag wäre es nie dran: dann der heutige Tag.
function repFromVals(vals) {
 if (!vals.every || vals.every === 'none') return null;
 const today = todayKey();
 let days = WEEKDAY_NAMES.map((_, d) => d).filter(d => vals[`wd${d}`]);
 if (vals.every === 'daily') days = [0, 1, 2, 3, 4, 5, 6];
 if (!days.length) days = [weekdayOfKey(today)];
 const rep = { days, from: today, end: vals.end || 'never' };
 const count = Math.round(Number(vals.n));
 if (rep.end === 'count') rep.n = count > 0 ? Math.min(count, 3650) : 1;
 if (rep.end === 'date') rep.until = DAY_KEY_PATTERN.test(vals.until || '') && vals.until >= today ? vals.until : today;
 return rep;
}
const repSame = (a, b) => (!a && !b) || (!!a && !!b && a.days.join() === b.days.join() && (a.end || 'never') === b.end
 && (b.end !== 'count' || a.n === b.n) && (b.end !== 'date' || a.until === b.until));
function applyRep(task, vals) {
 const old = validRep(task.rep) ? task.rep : null;
 const next = repFromVals(vals);
 if (repSame(old, next)) return;
 if (!next) { delete task.rep; delete task.repDone; delete task.repAuto; delete task.repSkip; return; }
 task.rep = next;
 delete task.repAuto;   // neu eingestellt: heute darf es (wieder) von selbst in den Tagesplan
}
const repValueText = rep => rep ? repText(rep) : 'Nie';

/* ---- Markierung setzen ----
   „Wichtig!“ (wie bisher: roter Kreis, steht ganz oben; bei der Themenkarte rote Linie) und eigene Markierungen.
   Eigene Markierungen sind eine schmale Linie am linken Rand: an der To-Do-Zeile, bei einer Themenkarte am ganzen
   Kartenrand (neben einer schon vorhandenen Linie). „+ Markierung“ legt eine neue an (gilt dann für alle To-Dos),
   der Mülleimer daneben löscht sie überall. checked = Set der angehakten IDs ('imp' = Wichtig). */
function markBodyHtml(checked) {
 const chip = (name, label, color, on) => `<label class="tagchip${color ? '' : ' imp'}"${color ? ` style="--tg:${color}"` : ''}>`
  + `<input type="checkbox" name="${name}"${on ? ' checked' : ''}><i aria-hidden="true"></i><span>${label}</span></label>`;
 return `<div class="tags"><div class="tagrow">${chip('important', 'Wichtig!', '', checked.has('imp'))}</div>`
  + allTags().map(g => `<div class="tagrow" data-tag="${g.id}">${chip('tag_' + g.id, esc(g.name), g.color, checked.has(g.id))}`
   + `<button type="button" class="mini tagdel" data-ov="tagdel" data-tag="${g.id}" aria-label="Markierung „${esc(g.name)}“ löschen" title="Löschen">${ICON_TRASH}</button></div>`).join('')
  + `</div><button type="button" class="link tagadd" data-ov="tagnew">+ Markierung</button>`
  + `<div class="tagnew" hidden><input class="field" name="_tagname" placeholder="Name, z. B. Anrufen" autocomplete="off" aria-label="Name der Markierung" data-enter=".tagnew [data-ov=tagok]">`
  + `<div class="tagcols" role="radiogroup" aria-label="Farbe">${TAG_COLORS.map((c, i) => `<label style="--tg:${c}" aria-label="Farbe ${i + 1}"><input type="radio" name="_tagcolor" value="${c}"${i === 0 ? ' checked' : ''}></label>`).join('')}</div>`
  + `<div class="ovqbtns"><button type="button" class="btn ghost" data-ov="tagno">Abbrechen</button><button type="button" class="btn" data-ov="tagok">Anlegen</button></div></div>`
  + `<p class="snote">Eigene Markierungen gelten für alle To-Dos. Sie erscheinen als schmale Linie am linken Rand.</p>`;
}
const markChecked = box => new Set([...box.querySelectorAll('.tags input[type=checkbox]:checked')].map(i => i.name === 'important' ? 'imp' : i.name.slice(4)));
const markValueText = checked => [checked.has('imp') ? 'Wichtig!' : '', ...allTags().filter(g => checked.has(g.id)).map(g => g.name)].filter(Boolean).join(', ') || 'Keine';
function markRefresh(box, checked) {
 const body = box.querySelector('[data-sec=mark] .accb');
 body.innerHTML = markBodyHtml(checked);
 box.querySelector('[data-sec=mark] .accv').textContent = markValueText(checked);
}
const markHandlers = {
 tagnew: (button, box) => { box.querySelector('.tagnew').hidden = false; button.hidden = true; box.querySelector('[name=_tagname]').focus(); },
 tagno: (button, box) => markRefresh(box, markChecked(box)),
 tagok: (button, box) => {
  const name = box.querySelector('[name=_tagname]').value.trim();
  if (!name) { box.querySelector('[name=_tagname]').focus(); return; }
  const color = (box.querySelector('[name=_tagcolor]:checked') || {}).value || TAG_COLORS[0];
  const tag = { id: uid(), name, color };
  state.tags = [...allTags(), tag];
  const checked = markChecked(box);
  checked.add(tag.id);   // neu angelegt = gleich für dieses To-Do gesetzt
  markRefresh(box, checked);
 },
 tagdel: (button, box) => {
  const row = button.closest('.tagrow');
  const tag = allTags().find(g => g.id === button.dataset.tag);
  if (!tag) return;
  row.innerHTML = `<span class="tagask">„${esc(tag.name)}“ überall entfernen?</span><button type="button" class="btn ghost" data-ov="tagkeep">Nein</button>`
   + `<button type="button" class="btn danger" data-ov="tagkill" data-tag="${tag.id}">Entfernen</button>`;
 },
 tagkeep: (button, box) => markRefresh(box, markChecked(box)),
 tagkill: (button, box) => {
  const id = button.dataset.tag;
  const checked = markChecked(box);
  state.tags = allTags().filter(g => g.id !== id);
  if (!state.tags.length) delete state.tags;
  cleanTagRefs();
  checked.delete(id);
  markRefresh(box, checked);
 }
};
function applyMarks(task, vals) {
 if (vals.important) task.important = true; else delete task.important;
 const ids = allTags().filter(g => vals['tag_' + g.id]).map(g => g.id);
 if (ids.length) task.tags = ids; else delete task.tags;
}

/* ---- Freischaltung und Abhängigkeit ----
   Davor (worauf das To-Do wartet), das To-Do selbst und danach (was auf es wartet), untereinander wie die Kette auf
   der Karte. Hinter jedem To-Do ein Schalter mit Auge: weiß = startklar, grau durchgestrichen = ausgegraut.
   Voreingestellt ist er automatisch (nach den Linien). Von Hand umgestellt steht „↺ automatisch“ daneben.
   × löst eine Verbindung. Darunter „+ Erst freischalten nach …“ (Bereich → Kategorie → To-Do). */
function eyeSwitchHtml(t) {
 if (t.done) return '<span class="eyedone">erledigt</span>';
 const ready = !isWaiting(t);
 return (t.ready ? `<button type="button" class="eyeauto" data-ov="eyeauto" data-id="${t.id}" title="Wieder automatisch (nach den Linien)">↺ automatisch</button>` : '')
  + `<button type="button" class="eyesw" data-ov="eye" data-id="${t.id}" role="switch" aria-checked="${ready}"`
  + ` aria-label="${esc(shownTitle(t))}: ${ready ? 'startklar' : 'ausgegraut'}" title="${ready ? 'Startklar. Antippen: ausgrauen' : 'Ausgegraut. Antippen: startklar machen'}"><i>${ready ? ICON_EYE : ICON_EYE_OFF}</i></button>`;
}
function unlockBodyHtml(task) {
 const befores = [...new Set(task.needs)].map(getTask).filter(t => t && !isCard(t));
 const afters = allTasks().filter(t => t.needs.includes(task.id));
 const home = cardOf(task);
 const where = t => cardOf(t) !== home ? `<small>${esc(placeName(...placeOf(t).split('|')))}</small>` : '';
 const row = (t, cls, unlink) => `<li class="${cls}${t.done ? ' udone' : isWaiting(t) ? ' uwait' : ''}"><span class="udot" aria-hidden="true"></span>`
  + `<span class="utx">${esc(shownTitle(t))}${where(t)}</span>${unlink ? `<button type="button" class="mini" data-ov="${unlink}" data-id="${t.id}" aria-label="Verbindung zu „${esc(shownTitle(t))}“ lösen" title="Verbindung lösen">×</button>` : ''}${eyeSwitchHtml(t)}</li>`;
 return `<p class="ulbl">Davor</p>${befores.length ? `<ol class="uchain">${befores.map(t => row(t, '', 'unbefore')).join('')}</ol>` : '<p class="snote">Nichts. Es wartet auf nichts.</p>'}`
  + `<ol class="uchain uself">${row(task, 'self', '')}</ol>`
  + `<p class="ulbl">Danach</p>${afters.length ? `<ol class="uchain">${afters.map(t => row(t, '', 'unafter')).join('')}</ol>` : '<p class="snote">Nichts wartet darauf.</p>'}`
  + `<button type="button" class="link" data-ov="linknew">+ Erst freischalten nach …</button>`
  + `<div class="ulink" hidden><select class="ovsel" name="_lb" aria-label="Bereich"></select><select class="ovsel" name="_lk" aria-label="Kategorie"></select>`
  + `<select class="ovsel" name="_lo" aria-label="To-Do"></select><div class="ovqbtns"><button type="button" class="btn ghost" data-ov="linkno">Abbrechen</button>`
  + `<button type="button" class="btn" data-ov="linkok">Verknüpfen</button></div></div>`
  + `<p class="snote">Das Auge zeigt, ob ein To-Do startklar ist (weiß) oder ausgegraut (grau). Antippen stellt es von Hand um.</p>`;
}
const unlockValueText = task => {
 const n = openNeeds(task).length;
 return task.ready === 'yes' ? 'von Hand startklar' : task.ready === 'no' ? 'von Hand ausgegraut' : n ? `wartet auf ${n}` : 'startklar';
};
function unlockRefresh(box, id) {
 const task = getTask(id);
 const sec = box.querySelector('[data-sec=dep]');
 if (!task || !sec) return;
 sec.querySelector('.accb').innerHTML = unlockBodyHtml(task);
 sec.querySelector('.accv').textContent = unlockValueText(task);
 render();
}
// Schalter: zeigt den tatsächlichen Zustand. Stimmt die Wahl mit „automatisch“ überein, fällt task.ready weg.
function toggleReady(t) {
 const makeReady = isWaiting(t);
 t.ready = makeReady ? 'yes' : 'no';
 const auto = openNeeds(t).length > 0;   // automatisch ausgegraut?
 if (makeReady === !auto) delete t.ready;
}
function unlockHandlers(id) {
 return {
  eye: (button, box) => { const t = getTask(button.dataset.id); if (t) toggleReady(t); unlockRefresh(box, id); box.querySelector(`[data-ov=eye][data-id="${CSS.escape(button.dataset.id)}"]`)?.focus(); },
  eyeauto: (button, box) => { const t = getTask(button.dataset.id); if (t) delete t.ready; unlockRefresh(box, id); },
  unbefore: (button, box) => { unlinkBefore(getTask(id), button.dataset.id); unlockRefresh(box, id); },
  unafter: (button, box) => { const other = getTask(button.dataset.id); if (other) unlinkBefore(other, id); unlockRefresh(box, id); },
  linknew: (button, box) => {
   const task = getTask(id);
   const choices = canPrecede(id);
   const panel = box.querySelector('.ulink');
   if (!choices.length) { panel.innerHTML = '<p class="snote">Gerade passt nichts.</p>'; panel.hidden = false; button.hidden = true; return; }
   const lb = panel.querySelector('[name=_lb]'), lk = panel.querySelector('[name=_lk]'), lo = panel.querySelector('[name=_lo]');
   const [ownB, ownK] = placeOf(task).split('|');
   const bereiche = visibleBereiche().filter(b => choices.some(t => isIn(t, b.id)));
   const fillTasks = () => {
    const bereich = getBereich(lb.value);
    lo.innerHTML = taskOptionsHtml(choices.filter(t => isIn(t, lb.value, bereich && bereich.subs.length ? lk.value : '')));
   };
   const fillKat = preferred => {
    const bereich = getBereich(lb.value);
    const kats = bereich ? bereich.subs.filter(k => choices.some(t => isIn(t, bereich.id, k.id))) : [];
    const chosen = kats.find(k => k.id === preferred) || kats[0];
    lk.innerHTML = kats.map(k => ovOption(k.id, k.name, k === chosen)).join('');
    lk.hidden = !kats.length;
    fillTasks();
   };
   const start = bereiche.find(b => b.id === ownB) || bereiche[0];
   lb.innerHTML = bereiche.map(b => ovOption(b.id, b.name, b === start)).join('');
   fillKat(ownK);
   lb.onchange = () => fillKat('');
   lk.onchange = fillTasks;
   panel.hidden = false;
   button.hidden = true;
  },
  linkno: (button, box) => unlockRefresh(box, id),
  linkok: (button, box) => {
   const other = getTask(box.querySelector('[name=_lo]').value);
   if (other) unlockAfter(getTask(id), other);
   unlockRefresh(box, id);
  }
 };
}

/* ---- Overlay eines To-Dos oder einer Themenkarte ----
   openSec = Akkordeon-Punkt, der gleich offen ist ('mark', 'rep', 'dep', 'del'; vom Rechtsklick-Menü). */
async function itemOverlay(id, openSec = '') {
 let item = getTask(id);
 if (!item) return;
 // Karte ohne Kopf = Einzel-To-Do darauf
 if (isCard(item) && !isTheme(item)) { const first = todosOf(item)[0]; if (first) itemOverlay(first.id, openSec); return; }
 const before = snapshot();
 const asCard = isCard(item);
 const card = cardOf(item);
 const kindNow = kindOf(item);
 const [ownB, ownK] = placeOf(item).split('|');
 const ownC = !asCard && card && isTheme(card) ? card.id : '';
 const statusNow = item.done ? 'done' : (card || item).backlog ? 'bl' : 'now';
 const openTodos = asCard ? openTodosOf(item) : [];
 // Art: Auswahlmenü mit Symbol
 const kinds = ['single', 'list', 'theme'];
 const kindHtml = item.done
  ? `<span class="ovklbl">${KIND_ICONS[kindNow]}${KIND_NAMES[kindNow]}</span>`
  : `<button type="button" class="ovkbtn" data-ov="kindmenu" aria-haspopup="listbox" aria-expanded="false" aria-label="Art: ${KIND_NAMES[kindNow]}. Ändern">`
   + `<span class="ovkic">${KIND_ICONS[kindNow]}</span><span class="ovkname">${KIND_NAMES[kindNow]}</span>${ICON_CHEVRON}</button>`
   + `<div class="ovkmenu" role="listbox" aria-label="Art" hidden>${kinds.map(k => `<button type="button" role="option" data-ov="kindpick" data-kind="${k}" aria-selected="${k === kindNow}">`
    + `${KIND_ICONS[k]}<span>${KIND_NAMES[k]}</span></button>`).join('')}</div><input type="hidden" name="kind" value="${kindNow}">`;
 const inHtml = `<span class="ovinl">In</span>${ovSelect('ob', 'Bereich', '')}${ovSelect('ok', 'Kategorie', '')}`
  + (asCard ? '' : ovSelect('oc', 'Themenkarte', ''))
  + ovSelect('os', 'Zeitnah, Backlog oder Erledigt', '', 'ovstat');
 const text = asCard ? (item.t || '') : shownTitle(item);
 const mainHtml = `<p class="ovhint ovkhint" role="status" hidden></p>`
  + `<label class="lbl" for="o-text">${asCard ? 'Thema' : 'Text'}</label><input class="field ovname" id="o-text" name="text" value="${esc(text)}" autocomplete="off"${asCard ? ' placeholder="Kartenthema"' : ''}>`
  + `<label class="lbl" for="o-note">Notizen</label><textarea class="field ovnote" id="o-note" name="note" rows="3" placeholder="Details, Links, Gedanken …">${esc(item.note || '')}</textarea>`;
 const checked = new Set([...(item.important ? ['imp'] : []), ...tagsOf(item).map(g => g.id)]);
 const rep = validRep(item.rep) ? item.rep : null;
 const accHtml = ovAccHtml('mark', 'Markierung setzen', markBodyHtml(checked), { value: esc(markValueText(checked)), open: openSec === 'mark' })
  + ovAccHtml('rep', 'Wiederkehren einstellen', repBodyHtml(item), { value: repValueText(rep), open: openSec === 'rep' })
  + (asCard || item.done ? '' : ovAccHtml('dep', 'Freischaltung und Abhängigkeit ändern', unlockBodyHtml(item), { value: unlockValueText(item), open: openSec === 'dep' }))
  + (!asCard && isList(item) ? ovActHtml('lcopy', 'Liste kopieren', ICON_COPY) : '')
  + ovDeleteHtml(asCard ? 'Themenkarte löschen' : 'Löschen',
   asCard ? `Die Themenkarte${openTodos.length ? ` mit ${todosOf(item).length} To-Do${pluralS(todosOf(item).length)}` : ''} löschen?` : 'Dieses To-Do löschen?',
   [['delok', 'Löschen', 'danger']], openSec === 'del');
 const html = ovShellHtml({ kind: kindNow, kindHtml, inHtml, mainHtml, accHtml });

 // „In“: Bereich → Kategorie → Themenkarte → Zeitnah/Backlog/Erledigt
 const fillIn = (box, keep = {}) => {
  const ob = box.querySelector('[name=ob]'), ok = box.querySelector('[name=ok]'), oc = box.querySelector('[name=oc]'), os = box.querySelector('[name=os]');
  const b = keep.b ?? ob.value;
  ob.innerHTML = visibleBereiche().map(x => ovOption(x.id, x.name, x.id === b)).join('');
  const bereich = getBereich(ob.value);
  const kats = bereich ? bereich.subs : [];
  const k = kats.find(x => x.id === (keep.k ?? ok.value)) || kats.find(x => !x.inbox) || kats[0];
  ok.innerHTML = kats.map(x => ovOption(x.id, katName(x), x === k)).join('');
  ok.hidden = !kats.length;
  const kat = k || null;
  const themeKind = box.querySelector('[name=kind]')?.value === 'theme';
  if (oc) {
   const cards = allCards().filter(c => !c.done && isTheme(c) && isIn(c, ob.value, kat ? kat.id : '')).sort(byImportantThenPrio);
   const c = keep.c ?? oc.value;
   oc.innerHTML = ovOption('', 'Ohne Themenkarte', !c) + cards.map(x => ovOption(x.id, 'Themenkarte: ' + (shownTitle(x) || 'ohne Thema'), x.id === c)).join('');
   oc.hidden = themeKind;
  }
  const s = keep.s ?? os.value;
  const inbox = !!(kat && kat.inbox);
  const cantFinish = asCard && openTodosOf(item).length > 0;
  os.innerHTML = ovOption('now', inbox ? 'Offen' : 'Zeitnah', s === 'now' || (inbox && s === 'bl'))
   + (inbox ? '' : ovOption('bl', 'Backlog', s === 'bl'))
   + ovOption('done', cantFinish ? 'Erledigt (erst wenn alles darauf erledigt ist)' : 'Erledigt', s === 'done', cantFinish);
  // Auf eine Themenkarte: Zeitnah/Backlog gilt für die ganze Karte, also wie die Karte
  const target = oc && !oc.hidden && getTask(oc.value);
  if (target && os.value !== 'done') os.value = target.backlog && !inbox ? 'bl' : 'now';
 };
 const kindHint = (box, k) => {
  const hint = box.querySelector('.ovkhint');
  let textHint = '';
  if (k !== kindNow) {
   if (asCard && k === 'single' && openTodos.length > 1) textHint = `Die Themenkarte wird in ${openTodos.length} einzelne To-Dos zerlegt, jedes auf einer eigenen Karte. Das Thema${hasHead(item) ? ` „${esc(item.t)}“` : ''} und die Verbindungen zwischen ihnen fallen weg.`;
   else if (asCard && k === 'single') textHint = openTodos.length ? 'Das To-Do auf der Karte bleibt als Einzel-To-Do, das Thema fällt weg.' : 'Das Thema wird ein Einzel-To-Do.';
   else if (asCard && k === 'list') textHint = todosOf(item).length ? 'Die To-Dos der Karte werden Punkte der Liste. Verbindungen fallen weg.' : 'Das Thema wird eine Liste.';
   else if (k === 'theme') textHint = isList(item) && (item.list || []).length ? 'Der Text wird das Thema einer Karte, die Punkte werden To-Dos darauf.' : 'Der Text wird das Thema einer Karte, To-Dos kommen darunter.';
   else if (k === 'list') textHint = 'Wird eine Liste mit Punkten zum Abhaken.';
   else textHint = 'Wird ein Einzel-To-Do. Die Punkte der Liste bleiben gespeichert.';
   textHint += ' Gilt mit „Fertig“.';
  }
  hint.innerHTML = textHint;
  hint.hidden = !textHint;
 };
 const handlers = {
  ...markHandlers,
  ...(asCard ? {} : unlockHandlers(item.id)),
  kindmenu: (button, box) => {
   const menu = box.querySelector('.ovkmenu');
   menu.hidden = !menu.hidden;
   button.setAttribute('aria-expanded', !menu.hidden);
   if (!menu.hidden) menu.querySelector('[aria-selected=true]')?.focus();
  },
  kindpick: (button, box) => {
   const k = button.dataset.kind;
   box.querySelector('[name=kind]').value = k;
   box.querySelectorAll('.ovkmenu [role=option]').forEach(o => o.setAttribute('aria-selected', o === button));
   const head = box.querySelector('.ovkbtn');
   head.querySelector('.ovkic').innerHTML = KIND_ICONS[k];
   head.querySelector('.ovkname').textContent = KIND_NAMES[k];
   head.setAttribute('aria-expanded', 'false');
   box.querySelector('.ovkmenu').hidden = true;
   box.querySelector('.ov').dataset.kind = k;
   kindHint(box, k);
   fillIn(box);
   head.focus();
  },
  lcopy: async (button, box) => {
   const t = getTask(item.id);
   if (!t || !isList(t)) return;
   const text = listAsText(t);
   const count = (t.list || []).length;
   if (await copyText(text)) { toast(`Liste kopiert (${count} ${count === 1 ? 'Punkt' : 'Punkte'}).`, false, true); return; }
   // Notlösung: Text markiert zeigen, dann geht „Kopieren“ über das Menü des Handys
   if (!box.querySelector('.copyarea')) {
    button.insertAdjacentHTML('afterend', `<div class="copywrap"><p class="snote">Automatisch ging es hier nicht. Der Text ist markiert: gedrückt halten und „Kopieren“ wählen.</p>`
     + `<textarea class="field copyarea" readonly rows="${Math.min(10, count + 2)}" aria-label="Liste als Text">${esc(text)}</textarea></div>`);
   }
   const area = box.querySelector('.copyarea');
   area.focus({ preventScroll: true });
   area.select();
   area.setSelectionRange(0, text.length);
  },
  delok: () => ovClose('del')
 };
 const onChange = (event, box) => {
  const name = event.target.name;
  if (event.type === 'change' && (name === 'ob' || name === 'ok' || name === 'oc')) fillIn(box);
  if (name === 'every' || name === 'end' || /^wd\d$/.test(name) || name === 'n' || name === 'until') {
   const vals = readModalValues(box);
   box.querySelector('.rhow').hidden = !vals.every || vals.every === 'none';
   box.querySelector('[data-sec=rep] .accv').textContent = repValueText(repFromVals(vals));
  }
  if (event.target.closest('.tags')) box.querySelector('[data-sec=mark] .accv').textContent = markValueText(markChecked(box));
 };
 const r = await ovRun(html, handlers, onChange, box => {
  fillIn(box, { b: ownB, k: ownK, c: ownC, s: statusNow });
 });
 if (r.v === 'del') {
  ovDiscard(before);
  deleteWithUndo(item.id);
  return;
 }
 if (r.v !== 'ok' || !getTask(item.id)) { ovDiscard(before); return; }
 const v = r.vals;
 item = getTask(item.id);
 // Text, Notiz, Markierung, Wiederholung
 if (asCard) {
  item.t = v.text;
  item.theme = true;
 } else if (v.text) {
  item.t = isList(item) ? 'Liste: ' + v.text : v.text;
  ensureList(item);
 }
 if (v.note) item.note = v.note; else delete item.note;
 applyMarks(item, v);
 applyRep(item, v);
 // Art (Einzel-To-Do, Liste, Themenkarte)
 if (v.kind && v.kind !== kindNow && !item.done) {
  const result = changeKind(item.id, v.kind);
  if (result) item = result;
 }
 // Ort, Zeitnah/Backlog, Erledigt
 await applyPlace(item, { b: v.ob || '', k: getBereich(v.ob) && getBereich(v.ob).subs.length ? v.ok : '', c: isCard(item) ? '' : v.oc || '', s: v.os || 'now' }, ownC);
 applyRepeats();
 save();
 render();
 if (snapshot() !== before) { undoSnapshot = before; toast('Gespeichert.', true); }
}
// Ort eines To-Dos bzw. einer Themenkarte nach dem Overlay einstellen (d = { b, k, c, s })
async function applyPlace(item, d, ownC) {
 const id = item.id;
 const wantDone = d.s === 'done';
 const kat = getBereich(d.b) && getBereich(d.b).subs.find(k => k.id === d.k);
 const bl = d.s === 'bl' && !(kat && kat.inbox);
 // Wieder öffnen (z. B. ein Erledigtes zurück nach Zeitnah)
 if (item.done && !wantDone) { item.done = false; item.doneAt = null; delete item.repDone; }
 const home = cardOf(item);
 const zoneTop = () => Math.max(0, ...allCards().filter(c => !c.done && isIn(c, d.b, d.k)).map(c => c.prio || 0)) + 1;
 if (!isCard(item) && d.c && getTask(d.c) && d.c !== (home && home.id)) {
  // Auf eine (andere) Themenkarte, ans Ende
  const target = getTask(d.c);
  const last = todosOf(target).filter(t => t.id !== id).at(-1);
  moveTodo(id, target.id, last ? last.id : '');
 } else if (!isCard(item) && !d.c && ownC && home && home.id === ownC) {
  // Von der Themenkarte herunter: eigene Karte, oben am gewählten Ort
  const fresh = todoToNewCard(id, { cat: d.b, area: d.k, bl }, null);
  if (fresh) fresh.prio = zoneTop();
 } else if (placeOf(getTask(id)) !== d.b + '|' + d.k) {
  await moveTo(id, { cat: d.b, area: d.k });
 }
 const t = getTask(id);
 const c = t && (isCard(t) ? t : cardOf(t));
 if (c && !wantDone && !c.done && !!c.backlog !== bl && !(d.c && d.c === c.id && d.c !== ownC)) await moveTo(c.id, { bl });
 if (wantDone && getTask(id) && !getTask(id).done && !(isCard(getTask(id)) && openTodosOf(getTask(id)).length)) await toggleDone(id);
}
// Seit 1.15.0 öffnen ⋯ und Doppeltipp auf Erledigtes direkt das Overlay
const todoActions = (id, openSec) => itemOverlay(id, openSec);
const cardActions = (id, openSec) => itemOverlay(id, openSec);
const doneActions = id => itemOverlay(id);

/* ---- Overlay einer Kategorie ----
   In: Bereich (Auswahl) · Position (Liste mit Nummern, eigene Zeile ziehen). Symbol (antippen = Auswahl) und Name,
   Beschreibung. Einstellungen: Duplizieren (mit oder ohne To-Dos, direkt dahinter), Neue Kategorie, Löschen
   (Rückfrage: Abbrechen / Löschen inklusive aller To-Dos / Löschen und To-Dos in die Sammlung). */
async function kategorieActions(bereichId, kategorieId, openSec = '') {
 const bereich = getBereich(bereichId);
 const kategorie = bereich && bereich.subs.find(k => k.id === kategorieId);
 if (!kategorie) return;
 const before = snapshot();
 const symbolHtml = icon => icon && KATEGORIE_ICONS[icon] ? iconSvg(icon) : '<span class="nosym">–</span>';
 const posList = bId => {
  const subs = getBereich(bId).subs.filter(k => k.id !== kategorie.id).map(k => ({ id: k.id, name: k.name + (k.hidden ? ' (ausgeblendet)' : '') }));
  const index = bId === bereichId ? bereich.subs.indexOf(kategorie) : subs.length;
  subs.splice(index, 0, { id: kategorie.id, name: kategorie.name });
  return subs;
 };
 const inHtml = `<span class="ovinl">In</span>${ovSelect('ob', 'Bereich', state.cats.map(b => ovOption(b.id, b.name, b.id === bereichId)).join(''), kategorie.inbox ? 'ovlock' : '')}`
  + ovPosRowHtml(posList(bereichId), kategorie.id, kategorie.name);
 const inAfter = `<ol class="ovpos" hidden aria-label="Reihenfolge der Kategorien">${ovPosHtml(posList(bereichId), kategorie.id)}</ol>`
  + (kategorie.inbox ? '<p class="ovhint">Die Sammlung gehört fest zu ihrem Bereich.</p>' : '');
 const mainHtml = `<label class="lbl" for="k-name">Name</label><div class="ovnamerow" style="--c:${bereich.color}"><button type="button" class="ovsym" data-ov="sym" aria-expanded="false" aria-label="Symbol wählen" title="Symbol wählen">${symbolHtml(iconKey(kategorie))}</button>`
  + `<input class="field ovname" id="k-name" name="name" value="${esc(kategorie.name)}" autocomplete="off"></div>`
  + `<div class="ovsyms" hidden>${iconPickerHtml(kategorie.icon, bereich.color)}</div>`
  + `<label class="lbl" for="k-desc">Beschreibung</label><textarea class="field ovnote" id="k-desc" name="desc" rows="2" placeholder="Worum geht es hier? (kurz)">${esc(kategorie.desc || '')}</textarea>`;
 const count = allTasks().filter(t => isIn(t, bereichId, kategorie.id)).length;
 const accHtml = ovAccHtml('dup', 'Kategorie duplizieren', `<p class="ovq">Die Kopie kommt direkt hinter diese Kategorie.</p><div class="ovqbtns">`
   + `<button type="button" class="btn" data-ov="dupwith">Mit allen To-Dos</button><button type="button" class="btn" data-ov="dupwithout">Ohne To-Dos</button></div>`, { open: openSec === 'dup' })
  + ovActHtml('new', 'Neue Kategorie erstellen', ICON_PLUS_ROW)
  + ovDeleteHtml('Kategorie löschen', `Bist du sicher? Die Kategorie „${esc(kategorie.name)}“ wird komplett gelöscht.${count ? ` Darin ${count === 1 ? 'liegt 1 To-Do' : `liegen ${count} To-Dos`}.` : ' Sie ist leer.'}`,
   count ? [['delall', 'Löschen inklusive aller To-Dos', 'danger'], ...(kategorie.inbox ? [] : [['delkeep', 'Löschen und To-Dos in die Sammlung', '']])] : [['delall', 'Löschen', 'danger']],
   openSec === 'del');
 const html = ovShellHtml({ kind: 'kategorie', inHtml, inAfter, mainHtml, accHtml });
 const handlers = {
  ...ovPosHandlers,
  sym: (button, box) => { const p = box.querySelector('.ovsyms'); p.hidden = !p.hidden; button.setAttribute('aria-expanded', !p.hidden); },
  dupwith: () => ovClose('dup:1'), dupwithout: () => ovClose('dup:0'),
  new: () => ovClose('new'), delall: () => ovClose('delall'), delkeep: () => ovClose('delkeep')
 };
 const onChange = (event, box) => {
  if (event.target.name === 'icon') {
   box.querySelector('.ovsym').innerHTML = symbolHtml(event.target.value);
   box.querySelector('.ovsyms').hidden = true;
   box.querySelector('.ovsym').setAttribute('aria-expanded', 'false');
  }
  if (event.type === 'change' && event.target.name === 'ob') {
   const b = getBereich(event.target.value);
   box.querySelector('.ovpos').innerHTML = ovPosHtml(posList(b.id), kategorie.id);
   box.querySelector('.ovnamerow').style.setProperty('--c', b.color);
   box.querySelector('.icons').style.setProperty('--c', b.color);
   ovPosRenumber(box);
  }
  if (event.target.name === 'name') { const cur = box.querySelector('.ovpos li.cur .ovpname'); if (cur) cur.textContent = event.target.value; }
 };
 let index = bereich.subs.indexOf(kategorie);
 const r = await ovRun(html, handlers, onChange, (box, only) => {
  ovPosSetup(box, only);
  if (kategorie.inbox) box.querySelector('[name=ob]').disabled = true;
  ['pointerup', 'click', 'change'].forEach(type => box.addEventListener(type, () => { index = ovPosIndex(box); }, only));
 });
 if (r.v === 'delall' || r.v === 'delkeep') { ovDiscard(before); removeKategorie(bereichId, kategorie.id, r.v === 'delkeep'); return; }
 if (!r.v || (r.v !== 'ok' && r.v !== 'new' && !r.v.startsWith('dup:'))) { ovDiscard(before); return; }
 const v = r.vals;
 if (v.name) kategorie.name = v.name;
 setIcon(kategorie, v.icon);
 if (v.desc) kategorie.desc = v.desc; else delete kategorie.desc;
 const toId = kategorie.inbox ? bereichId : v.ob || bereichId;
 let target = getBereich(toId);
 if (toId !== bereichId) moveKategorieTo(bereichId, kategorie.id, toId, index);
 else if (index !== bereich.subs.indexOf(kategorie)) {
  bereich.subs.splice(bereich.subs.indexOf(kategorie), 1);
  bereich.subs.splice(index, 0, kategorie);
 }
 if (r.v.startsWith('dup:')) {
  duplicateKategorie(target.id, kategorie.id, target.id, target.subs.indexOf(kategorie) + 1, r.v === 'dup:1');
 }
 save();
 render();
 if (snapshot() !== before) { undoSnapshot = before; toast(r.v.startsWith('dup:') ? 'Kategorie dupliziert.' : 'Gespeichert.', true); }
 if (r.v === 'new') kategorieDialog(target.id, null, kategorie.id);
}
// Kategorie löschen (nach der Rückfrage im Overlay). keep = To-Dos in die Sammlung des Bereichs, sonst mit weg.
function removeKategorie(bereichId, kategorieId, keep) {
 const bereich = getBereich(bereichId);
 const kategorie = bereich && bereich.subs.find(k => k.id === kategorieId);
 if (!kategorie) return;
 undoSnapshot = snapshot();
 let sammlung = bereich.subs.find(k => k.inbox && k !== kategorie);
 if (keep && !sammlung) {
  // Sammlung wurde früher gelöscht: neu anlegen, damit die To-Dos einen Platz haben
  sammlung = newSammlung();
  bereich.subs.unshift(sammlung);
  bereich.sammlung = true;
 }
 const here = t => t.cat === bereichId && t.area === kategorieId;
 Object.values(state.tasks).filter(here).forEach(t => {
  if (!getTask(t.id)) return;
  if (keep) { t.cat = bereichId; t.area = sammlung.id; } else deleteTask(t.id);
 });
 bereich.subs.splice(bereich.subs.indexOf(kategorie), 1);
 Object.values(state.tasks).forEach(t => { if (t.area === kategorieId) t.area = null; });
 currentColumn = 0;
 save();
 render();
 toast(keep ? `Kategorie gelöscht. Die To-Dos liegen jetzt in der Sammlung.` : 'Kategorie mit allen To-Dos gelöscht.', true, true);
}
// Bisherige Aufrufe (Mülleimer im Bearbeitungsmodus): öffnen das Overlay mit der Rückfrage
const deleteKategorie = (bereichId, kategorieId) => kategorieActions(bereichId, kategorieId, 'del');

/* ---- Overlay eines Bereichs ----
   Position (Liste mit Nummern, eigene Zeile ziehen). Farbe (antippen = Auswahl: kräftige und blasse Reihe) und
   Name, Beschreibung. Einstellungen: Duplizieren (mit oder ohne To-Dos, direkt dahinter), Neuer Bereich, Löschen
   (Rückfrage: Abbrechen / Löschen inklusive aller To-Dos / Löschen und To-Dos ohne Bereich behalten). */
async function bereichActions(id, openSec = '') {
 const bereich = getBereich(id);
 if (!bereich || !id) return;
 const before = snapshot();
 const list = state.cats.map(b => ({ id: b.id, name: b.name }));
 const inHtml = ovPosRowHtml(list, bereich.id, bereich.name);
 const inAfter = `<ol class="ovpos" hidden aria-label="Reihenfolge der Bereiche">${ovPosHtml(list, bereich.id)}</ol>`;
 const mainHtml = `<label class="lbl" for="b-name">Name</label><div class="ovnamerow"><button type="button" class="ovcol" data-ov="col" style="--c:${bereich.color}" aria-expanded="false" aria-label="Farbe wählen" title="Farbe wählen"></button>`
  + `<input class="field ovname" id="b-name" name="name" value="${esc(bereich.name)}" autocomplete="off"></div>`
  + `<div class="ovcols" hidden><p class="ovsub">Kräftig</p><div class="swatches">${colorChoicesHtml(bereich.color, COLORS)}</div>`
  + `<p class="ovsub">Blass <small>für weniger Farbe und Reiz</small></p><div class="swatches pale">${colorChoicesHtml(bereich.color, PALE_COLORS)}</div></div>`
  + `<label class="lbl" for="b-desc">Beschreibung</label><textarea class="field ovnote" id="b-desc" name="desc" rows="2" placeholder="Worum geht es hier? (kurz)">${esc(bereich.desc || '')}</textarea>`;
 const count = allTasks().filter(t => isIn(t, id)).length;
 const accHtml = ovAccHtml('dup', 'Bereich duplizieren', `<p class="ovq">Die Kopie kommt direkt hinter diesen Bereich, mit allen Kategorien.</p><div class="ovqbtns">`
   + `<button type="button" class="btn" data-ov="dupwith">Mit allen To-Dos</button><button type="button" class="btn" data-ov="dupwithout">Ohne To-Dos</button></div>`, { open: openSec === 'dup' })
  + ovActHtml('new', 'Neuen Bereich erstellen', ICON_PLUS_ROW)
  + ovDeleteHtml('Bereich löschen', `Bist du sicher? Der Bereich „${esc(bereich.name)}“ wird mit allen ${bereich.subs.length} Kategorien komplett gelöscht.${count ? ` Darin ${count === 1 ? 'liegt 1 To-Do' : `liegen ${count} To-Dos`}.` : ''}`,
   count ? [['delall', 'Löschen inklusive aller To-Dos', 'danger'], ['delkeep', 'Löschen und To-Dos ohne Bereich behalten', '']] : [['delall', 'Löschen', 'danger']],
   openSec === 'del');
 const html = ovShellHtml({ kind: 'bereich', inHtml, inAfter, mainHtml, accHtml });
 const handlers = {
  ...ovPosHandlers,
  col: (button, box) => { const p = box.querySelector('.ovcols'); p.hidden = !p.hidden; button.setAttribute('aria-expanded', !p.hidden); },
  dupwith: () => ovClose('dup:1'), dupwithout: () => ovClose('dup:0'),
  new: () => ovClose('new'), delall: () => ovClose('delall'), delkeep: () => ovClose('delkeep')
 };
 const onChange = (event, box) => {
  if (event.target.name === 'color') {
   box.querySelector('.ovcol').style.setProperty('--c', event.target.value);
   box.querySelector('.ovcols').hidden = true;
   box.querySelector('.ovcol').setAttribute('aria-expanded', 'false');
  }
  if (event.target.name === 'name') { const cur = box.querySelector('.ovpos li.cur .ovpname'); if (cur) cur.textContent = event.target.value; }
 };
 let index = state.cats.indexOf(bereich);
 const r = await ovRun(html, handlers, onChange, (box, only) => {
  ovPosSetup(box, only);
  ['pointerup', 'click', 'change'].forEach(type => box.addEventListener(type, () => { index = ovPosIndex(box); }, only));
 });
 if (r.v === 'delall' || r.v === 'delkeep') { ovDiscard(before); removeBereich(id, r.v === 'delkeep'); return; }
 if (!r.v || (r.v !== 'ok' && r.v !== 'new' && !r.v.startsWith('dup:'))) { ovDiscard(before); return; }
 const v = r.vals;
 if (v.name) bereich.name = v.name;
 if (v.color) bereich.color = v.color;
 if (v.desc) bereich.desc = v.desc; else delete bereich.desc;
 if (index >= 0 && index !== state.cats.indexOf(bereich)) {
  state.cats.splice(state.cats.indexOf(bereich), 1);
  state.cats.splice(index, 0, bereich);
 }
 if (r.v.startsWith('dup:')) duplicateBereich(id, r.v === 'dup:1');
 save();
 render();
 if (snapshot() !== before) { undoSnapshot = before; toast(r.v.startsWith('dup:') ? 'Bereich dupliziert.' : 'Gespeichert.', true); }
 if (r.v === 'new') bereichDialog();
}
// Bereich löschen (nach der Rückfrage im Overlay). keep = To-Dos bleiben und stehen unter „Ohne Bereich“.
function removeBereich(id, keep) {
 const bereich = getBereich(id);
 if (!bereich) return;
 undoSnapshot = snapshot();
 Object.values(state.tasks).filter(t => t.cat === id).forEach(t => {
  if (!getTask(t.id)) return;
  if (keep) { t.cat = null; t.area = null; } else deleteTask(t.id);
 });
 state.cats = state.cats.filter(b => b !== bereich);
 if (state.openCat === id) state.openCat = state.cats[0] ? state.cats[0].id : null;
 save();
 render();
 toast(keep ? 'Bereich gelöscht. Die To-Dos stehen jetzt unter „Ohne Bereich“.' : 'Bereich mit allen To-Dos gelöscht.', true, true);
 return true;
}
const deleteBereich = id => bereichActions(id, 'del');
// Bereich duplizieren: „Name (Kopie)“ direkt dahinter, mit allen Kategorien (withTodos: auch mit den offenen To-Dos)
function duplicateBereich(id, withTodos) {
 const from = getBereich(id);
 if (!from) return;
 const copy = { id: uid(), name: `${from.name} (Kopie)`, color: from.color, subs: [], ...(from.desc ? { desc: from.desc } : {}), ...(from.sammlung ? { sammlung: true } : {}) };
 state.cats.splice(state.cats.indexOf(from) + 1, 0, copy);
 from.subs.forEach(k => {
  const sub = { ...JSON.parse(JSON.stringify(k)), id: uid() };
  copy.subs.push(sub);
  if (withTodos) copyCardsInto(id, k.id, copy.id, sub.id);
 });
}

/* ---- Tagesplan: Einstellungen als Akkordeon ----
   Positionsnummerierung, Planungszeitraum (darunter: Nicht Erledigtes auf den nächsten Tag übertragen, für jeden
   Zeitraum), Liste leeren. Die Auswahl gilt zur Vorschau gleich (der Tagesplan dahinter zeigt es), „Abbrechen“ nimmt
   alles zurück, „Fertig“ behält es. */
async function heuteSettingsDialog(openSec = '') {
 const before = snapshot();
 const radio = (name, value, label, sub, checked) => `<label class="srow"><input type="radio" name="${name}" value="${value}"${checked ? ' checked' : ''}>`
  + `<span class="tx">${label}${sub ? `<small>${sub}</small>` : ''}</span><i aria-hidden="true"></i></label>`;
 const clearDay = Number.isInteger(state.heuteClearDay) ? state.heuteClearDay : 0;
 const weekdays = [1, 2, 3, 4, 5, 6, 0].map(d => `<label><input type="radio" name="clearday" value="${d}"${d === clearDay ? ' checked' : ''}>`
  + `<b>${['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][d]}</b></label>`).join('');
 const numText = () => state.heuteNumbers === true ? 'Mit Zahlen' : 'Ohne Zahlen';
 const planText = () => (PLAN_DAY_CHOICES.find(([v]) => v === planDaysSetting()) || [, ''])[1] + (carryOver() ? ', mit Übertrag' : '');
 const clearText = () => (HEUTE_CLEAR_CHOICES.find(([v]) => v === heuteClear()) || [, ''])[1];
 const accHtml = ovAccHtml('num', 'Positionsnummerierung', `<div class="hset"><div class="sgrp">`
   + radio('numbers', 'off', 'Ohne Zahlen', '', state.heuteNumbers !== true)
   + radio('numbers', 'on', 'Mit Positionszahlen', '1, 2, 3 … vor den To-Dos, in der Reihenfolge des Tagesplans', state.heuteNumbers === true) + '</div></div>',
   { value: numText(), open: openSec === 'num' })
  + ovAccHtml('plan', 'Planungszeitraum', `<div class="hset"><div class="sgrp">`
   + PLAN_DAY_CHOICES.map(([value, label]) => radio('plan', value, label, planRangeText(value), planDaysSetting() === value)).join('')
   + `</div><label class="opt carryopt"><input type="checkbox" name="carry"${state.heuteCarry === 'carry' ? ' checked' : ''}>`
   + `<span>Nicht Erledigtes auf den nächsten Tag übertragen<small>Bis es erledigt ist. Sonst fliegt es beim Leeren heraus.</small></span></label></div>`,
   { value: esc(planText()), open: openSec === 'plan' })
  + ovAccHtml('clear', 'Liste leeren', `<div class="hset"><div class="sgrp">`
   + HEUTE_CLEAR_CHOICES.map(([value, label, sub]) => radio('clear', value, label, sub, heuteClear() === value)
    + (value === 'weekly' ? `<div class="wdays" role="radiogroup" aria-label="Wochentag">${weekdays}</div>` : '')).join('')
   + `</div><p class="snote hcarrynote" role="note"${carryOver() ? '' : ' hidden'}>${CARRY_CLEAR_NOTE}</p></div>`,
   { value: esc(clearText()), open: openSec === 'clear' });
 const afterAcc = `<p class="snote hsum ovsum" role="status"><b>So wirkt es:</b> <span>${esc(heuteSummaryText())}</span></p>`
  + `<p class="snote">Geleert wird nur, was für einen vergangenen Tag geplant war.</p>`;
 const html = ovShellHtml({ kind: 'heute', accHtml, afterAcc });
 const onChange = (event, box) => {
  if (event.type !== 'change') return;
  const input = event.target;
  if (input.name === 'carry') { if (input.checked) state.heuteCarry = 'carry'; else delete state.heuteCarry; }
  else if (input.name === 'numbers') { if (input.value === 'on') state.heuteNumbers = true; else delete state.heuteNumbers; }
  else if (input.name === 'clear') { state.heuteClear = input.value; delete state.dailyReset; }
  else if (input.name === 'clearday') {
   state.heuteClearDay = +input.value;
   state.heuteClear = 'weekly';
   box.querySelector('input[name=clear][value=weekly]').checked = true;
  } else if (input.name === 'plan') state.planDays = input.value;
  else return;
  // Ein Wechsel der Einstellung zählt nicht als verpasstes Leeren
  state.clearCheck = Date.now();
  render();
  box.querySelector('[data-sec=num] .accv').textContent = numText();
  box.querySelector('[data-sec=plan] .accv').textContent = planText();
  box.querySelector('[data-sec=clear] .accv').textContent = clearText();
  box.querySelector('.hcarrynote').hidden = !carryOver();
  box.querySelector('.hsum span').textContent = heuteSummaryText();
 };
 const r = await ovRun(html, {}, onChange);
 if (r.v !== 'ok') { ovDiscard(before); return; }
 state.clearCheck = Date.now();
 save();
 render();
 if (snapshot() !== before) undoSnapshot = before;
}

// 1.6.0: Menü ⋯ eines Bereichs (rechts oben im Kopf; am Desktop auch per Rechtsklick). Löschen immer ganz unten.
function bereichMenuItemsHtml(bereich, withToggle = false) {
 const open = openBereichIds().includes(bereich.id);
 // 1.15.0 (Bo): wie das Akkordeon im Overlay des Bereichs
 return `<button role="menuitem" data-act="editcat" data-id="${bereich.id}">Einstellungen …</button>`
  + `<button role="menuitem" data-act="bren" data-id="${bereich.id}">Umbenennen</button>`
  + (withToggle ? `<button role="menuitem" data-act="opencat" data-cat="${bereich.id}">${open ? 'Zuklappen' : 'Aufklappen'}</button>` : '')
  + `<hr><button role="menuitem" data-act="bdup" data-id="${bereich.id}">Bereich duplizieren …</button>`
  + `<button role="menuitem" data-act="newcat">Neuen Bereich erstellen …</button>`
  + `<hr><button role="menuitem" class="danger" data-act="bdel" data-id="${bereich.id}">Bereich löschen …</button>`;
}
// Kategorie in einen (anderen) Bereich und an eine Stelle verschieben. Ihre To-Dos kommen mit.
function moveKategorieTo(fromBereichId, kategorieId, toBereichId, index) {
 const from = getBereich(fromBereichId);
 const to = getBereich(toBereichId);
 const kategorie = from.subs.find(k => k.id === kategorieId);
 undoSnapshot = snapshot();
 from.subs.splice(from.subs.indexOf(kategorie), 1);
 if (to !== from) {
  // Gibt es die Kennung im Ziel-Bereich schon, bekommt die Kategorie eine neue
  const oldId = kategorie.id;
  if (to.subs.some(k => k.id === oldId)) kategorie.id = uid();
  Object.values(state.tasks).forEach(t => {
   if (t.cat === fromBereichId && t.area === oldId) { t.cat = toBereichId; t.area = kategorie.id; }
  });
 }
 to.subs.splice(Math.min(index, to.subs.length), 0, kategorie);
 state.openCat = toBereichId;
 currentColumn = Math.max(0, columnsOf(to).indexOf(kategorie));
 save();
 render();
 goToColumn(currentColumn);
 toast(`„${esc(kategorie.name)}“ verschoben${to !== from ? ` nach ${esc(to.name)}` : ''}.`, true);
}
// Kategorie duplizieren: neue Kategorie „Name (Kopie)“, mit Kopien aller offenen To-Dos darin (withTodos, Standard)
// (mit ihren Unter-To-Dos, Ketten und Listen; ohne „Heute“).
function duplicateKategorie(fromBereichId, kategorieId, toBereichId, index, withTodos = true) {
 const from = getBereich(fromBereichId);
 const to = getBereich(toBereichId);
 const kategorie = from.subs.find(k => k.id === kategorieId);
 undoSnapshot = snapshot();
 const copy = { id: uid(), name: `${kategorie.name} (Kopie)`, ...(kategorie.icon ? { icon: kategorie.icon } : {}), ...(kategorie.desc ? { desc: kategorie.desc } : {}) };
 if (withTodos) copyCardsInto(fromBereichId, kategorieId, toBereichId, copy.id);
 to.subs.splice(Math.min(index, to.subs.length), 0, copy);
 state.openCat = toBereichId;
 currentColumn = Math.max(0, columnsOf(to).indexOf(copy));
 save();
 render();
 goToColumn(currentColumn);
}
// Version D: Karten einer Kategorie mit ihren offenen To-Dos kopieren (Kopf, Ketten, Listen, Markierungen; ohne „Heute“)
function copyCardsInto(fromBereichId, kategorieId, toBereichId, toKategorieId) {
 const cards = allCards().filter(c => !c.done && isIn(c, fromBereichId, kategorieId));
 const originals = cards.flatMap(c => openTodosOf(c));
 const newIds = new Map([...cards, ...originals].map(t => [t.id, uid()]));
 [...cards, ...originals].forEach(t => {
  const c = JSON.parse(JSON.stringify(t));
  c.id = newIds.get(t.id);
  c.needs = t.needs.filter(x => newIds.has(x)).map(x => newIds.get(x));
  c.soft = [];
  delete c.today; delete c.todayOrder; delete c.todayBy; delete c.todayDay;
  c.created = Date.now();
  if (Array.isArray(c.list)) c.list = c.list.map(item => ({ ...item, id: uid() }));
  if (isCard(t)) { c.cat = toBereichId; c.area = toKategorieId; }
  else c.in = newIds.get(t.in);
  state.tasks[c.id] = c;
 });
}
// Auge im Kategorie-Knopf: Sammlung ein- und ausblenden
function toggleKategorieHidden(bereichId, kategorieId) {
 const bereich = getBereich(bereichId);
 const kategorie = bereich && bereich.subs.find(k => k.id === kategorieId);
 if (!kategorie) return;
 if (kategorie.hidden) delete kategorie.hidden;
 else kategorie.hidden = true;
 state.openCat = bereichId;
 const index = columnsOf(bereich).indexOf(kategorie);
 currentColumn = Math.max(0, index);
 save();
 render();
 if (index >= 0) goToColumn(index, true);
}
function setIcon(kategorie, icon) {
 if (icon) kategorie.icon = icon;
 else delete kategorie.icon;
 return kategorie;
}
// Kategorie anlegen (ohne kategorieId) oder ihre Einstellungen (mit kategorieId): Name und Symbol.
// 1.6.0: Einstellungen gelten sofort (X schließt). Verschieben, Duplizieren und Löschen stehen im ⋯ der Kategorie.
// afterId (1.3.0, Desktop): neue Kategorie direkt hinter dieser Kategorie einfügen (Plus zwischen den Spalten)
async function kategorieDialog(bereichId, kategorieId, afterId) {
 const bereich = getBereich(bereichId);
 if (!bereich) return;
 const kategorie = kategorieId ? bereich.subs.find(k => k.id === kategorieId) : null;
 if (kategorieId && !kategorie) return;
 if (kategorie) { await kategorieActions(bereichId, kategorieId); return; }  // 1.15.0: Overlay der Kategorie
 const firstHint = !bereich.subs.length && allTasks().some(t => isIn(t, bereichId))
  ? `<p class="prehint">Was schon in ${esc(bereich.name)} liegt, kommt erst mal in diese erste Kategorie.</p>`
  : '';
 const r = await modal(`<h2>Neue Kategorie</h2><p>in ${esc(bereich.name)}</p>
  <label class="lbl" for="k-name">Name</label><input class="field" id="k-name" name="name" placeholder="z. B. Akquise" autocomplete="off" aria-label="Name">
  <label class="lbl">Symbol</label>${iconPickerHtml('', bereich.color)}
  ${firstHint}
  <div class="btns">${buttonHtml('ok', 'Anlegen', 'pri')}</div>`);
 if (r.v !== 'ok' || !r.vals.name) return;
 undoSnapshot = snapshot();
 const neu = setIcon({ id: uid(), name: r.vals.name }, r.vals.icon);
 const after = afterId ? bereich.subs.findIndex(k => k.id === afterId) : -1;
 if (after >= 0) bereich.subs.splice(after + 1, 0, neu);
 else bereich.subs.push(neu);
 currentColumn = Math.max(0, columnsOf(bereich).indexOf(neu));
 if (isNarrow()) state.openCat = bereichId;
 else makePrimaryBereich(bereichId);
 save();
 render();
 goToColumn(currentColumn);
}
// 1.6.0: Menü ⋯ einer Kategorie (rechts im Spaltenkopf; am Desktop auch per Rechtsklick). Löschen immer ganz unten.
function kategorieMenuItemsHtml(bereich, kategorie, withNew = false) {
 const item = (act, label, cls = '') => `<button role="menuitem"${cls ? ` class="${cls}"` : ''} data-act="${act}" data-id="${bereich.id}" data-s="${kategorie.id}">${label}</button>`;
 // 1.15.0 (Bo): wie das Akkordeon im Overlay der Kategorie
 return item('editsub', 'Einstellungen …') + item('kren', 'Umbenennen')
  + '<hr>' + item('kdup', 'Kategorie duplizieren …')
  + (withNew ? `<button role="menuitem" data-act="newsubat" data-id="${bereich.id}" data-after="${kategorie.id}">Neue Kategorie erstellen …</button>` : '')
  + '<hr>' + item('kdel', 'Kategorie löschen …', 'danger');
}
// Setzt eine Kategorie an Stelle `to` (0 = ganz links). Die Reihenfolge der Spalten ist einfach die
// Reihenfolge in bereich.subs und wird damit gespeichert und in der Sicherung mitgenommen.
// hasSnapshot = true: undoSnapshot wurde schon gesetzt (aus dem Popup), dann auch ohne Bewegung speichern.
// Version C: `to` zählt nur die sichtbaren Spalten; ausgeblendete Kategorien bleiben an ihrem Platz.
function moveKategorie(bereichId, kategorieId, to, hasSnapshot) {
 const bereich = getBereich(bereichId);
 if (!bereich) return;
 const visible = columnsOf(bereich);
 const from = visible.findIndex(k => k.id === kategorieId);
 to = Math.max(0, Math.min(to, visible.length - 1));
 if (from < 0 || (from === to && !hasSnapshot)) return;
 if (!hasSnapshot) undoSnapshot = snapshot();
 const [kategorie] = visible.splice(from, 1);
 visible.splice(to, 0, kategorie);
 let next = 0;
 bereich.subs = bereich.subs.map(k => k.hidden ? k : visible[next++]);
 state.openCat = bereichId;
 currentColumn = to;
 save();
 render();
 // Die verschobene Spalte sichtbar halten
 const cols = $('#cols');
 const column = cols && cols.children[to];
 if (column) {
  const left = column.offsetLeft - cols.offsetLeft;
  if (left < cols.scrollLeft || left + column.offsetWidth > cols.scrollLeft + cols.clientWidth + 2) goToColumn(to);
 }
 if (from !== to) toast(`„${esc(kategorie.name)}“ verschoben.`, true);
}
/* Zeitnah ⇄ Backlog und Verschieben in einen anderen Bereich / eine andere Kategorie.
   cat/area = neuer Ort (undefined = Ort nicht ändern), bl = true ins Backlog, false nach Zeitnah
   (undefined = nicht ändern). Geht ein To-Do ins Backlog, fragt die App einmal, ob die ganze Kette mitkommt. */
async function moveTo(id, { cat, area, bl }) {
 const task = getTask(id);
 if (!task) return;
 // Version D: Ein To-Do auf einer Karte an einen anderen Ort = es wird dort eine eigene Karte (steht es allein
 // auf einer Karte ohne Kopf, zieht einfach die Karte um). Zeitnah/Backlog gilt immer für die ganze Karte.
 if (!isCard(task) && cardOf(task)) {
  const card = cardOf(task);
  const alone = todosOf(card).length === 1 && !isTheme(card);
  if (cat !== undefined && !alone && placeOf(task) !== (cat || '') + '|' + (area || '')) {
   const before = snapshot();
   todoToNewCard(id, { cat, area, bl }, null);
   undoSnapshot = before;
   save();
   render();
   toast(`„${esc(task.t)}“ liegt jetzt in ${placeName(cat, area)}.`, true);
   return true;
  }
  return moveTo(card.id, { cat, area, bl });
 }
 const before = snapshot();
 const messages = [];
 if (cat !== undefined) {
  const newPlace = (cat || '') + '|' + (area || '');
  if (placeOf(task) !== newPlace) {
   task.cat = cat || null;
   task.area = area || null;
   messages.push('liegt jetzt in ' + placeName(cat, area));
  }
 }
 if (bl !== undefined && bl !== !!task.backlog) {
  if (bl) {
   const ids = await askWhatGoesToBacklog(task);
   if (!ids) { state = JSON.parse(before); render(); return null; } // abgebrochen: alles zurück
   ids.forEach(otherId => {
    const other = getTask(otherId);
    other.backlog = true;
    if (other.today) { other.today = false; other.todayBy = null; }
    if (isCard(other)) todosOf(other).forEach(t => { t.today = false; t.todayBy = null; });
   });
   messages.push(ids.length > 1 ? `ist mit ${ids.length - 1} weiteren im Backlog` : 'ist im Backlog');
  } else {
   // Zurück nach Zeitnah: die Vorher-To-Dos im Backlog kommen mit
   const ids = [id, ...[...taskAndAllBefore(id)].filter(x => x !== id && getTask(x).backlog && !getTask(x).done)];
   ids.forEach(x => { getTask(x).backlog = false; });
   messages.push(ids.length > 1 ? `ist mit ${ids.length - 1} Vorher-To-Do${ids.length > 2 ? 's' : ''} zurück ${BACK_FROM_BACKLOG}` : `ist zurück ${BACK_FROM_BACKLOG}`);
  }
 }
 if (!messages.length) return false;
 undoSnapshot = before;
 save();
 render();
 toast(`„${esc(isCard(task) ? cardLabel(task) : task.t)}“ ${messages.join(' und ')}.`, true);
 return true;
}
// Karte wurde abgelegt: an den neuen Ort (moveTo) und, falls order angegeben ist, in diese Reihenfolge.
// order = IDs der Karten in der Ablagefläche von oben nach unten (mit der gezogenen). Die Reihenfolge wird
// über prio gespeichert (höher = weiter oben), so wie überall sonst sortiert wird.
async function dropCard(id, place, order) {
 const before = snapshot();
 // Liegt es schon hier (auch geerbt vom Ziel), bleibt der Ort, wie er ist – nur Zeitnah/Backlog und Reihenfolge zählen
 if (isIn(getTask(id), place.cat, place.area)) place = { bl: place.bl };
 const moved = await moveTo(id, place);
 if (moved === null) return;
 if (order) order.forEach((otherId, i) => { if (getTask(otherId)) getTask(otherId).prio = order.length - i; });
 if (snapshot() === before) return;
 undoSnapshot = before;
 save();
 render();
 if (!moved) toast('Reihenfolge geändert.', true);
}
// Fragt, was mit ins Backlog kommt. Gibt die IDs zurück, oder null bei „Abbrechen“.
async function askWhatGoesToBacklog(task) {
 const id = task.id;
 const goal = task.goal ? null : goalsOf(id).find(g => !g.done && !g.backlog);
 const openBefore = [...taskAndAllBefore(id)].filter(x => x !== id && !getTask(x).done && !getTask(x).backlog);
 if (!goal && !openBefore.length) return [id];
 const wholeGoal = goal ? [...taskAndAllBefore(goal.id)].filter(x => !getTask(x).done) : [];
 const n = openBefore.length;
 const question = goal
  ? ` gehört zum Ziel „${esc(goal.t)}“.`
  : ` hat ${n} offene${n > 1 ? '' : 's'} Vorher-To-Do${pluralS(n)}.`;
 const q = await modal(`<h2>Kommt die ganze Kette mit ins Backlog?</h2><p>„${esc(task.t)}“${question}</p>
     <div class="btns">${buttonHtml('', 'Abbrechen', 'ghost')}${buttonHtml('one', 'Nur dieses To-Do')}${goal ? buttonHtml('goal', 'Das ganze Ziel', 'pri') : buttonHtml('chain', 'Ja, alles', 'pri')}</div>`, { ask: true });
 if (!q.v) return null;
 if (q.v === 'goal') return wholeGoal;
 if (q.v === 'chain') return [id, ...openBefore];
 return [id];
}
// Einstellungen (Knopf ··· oben rechts)
// Version C 1.0.43: Die drei Punkte neben dem Namen der Liste öffnen ein kleines Menü.
// 1.1.3: Die Wolke der Synchronisation (Zustand: Punkt grün/blau/grau/rot) steht nicht mehr oben im Kopf, sondern
// hier hinter „Synchronisation“. js/sync.js legt sie weiter unsichtbar in #syncSlot ab; hier wird sie kopiert.
function openAppMenu(anchor) {
 if (document.querySelector('.ctxmenu.appmenu')) { closeKatMenu(); return; }
 const cloud = $('#syncSlot .syncbtn');
 const cloudHtml = cloud ? `<span class="syncmark ${[...cloud.classList].filter(c => c.startsWith('sync-')).join(' ')}" title="${esc(cloud.title)}">${cloud.innerHTML}</span>` : '';
 openPopMenu(anchor, `<button role="menuitem" data-act="about">Über diese App</button>`
  + `<button role="menuitem" class="syncitem" data-act="sync"${cloud ? ` aria-label="${esc(cloud.getAttribute('aria-label'))}"` : ''}>Synchronisation …${cloudHtml}</button>`
  + `<button role="menuitem" data-act="backup">Datensicherung …</button>`
  + `<button role="menuitem" data-act="theme">Darstellung …</button>`
  + `<button role="menuitem" data-act="kurzbefehle">Kurzbefehle …</button>`
  + `<button role="menuitemcheckbox" class="animitem" data-act="anim" aria-checked="${!!state.anim}">Sanfte Animationen<i></i></button>`
  // 1.2.0: Übersicht der Tastenkürzel, nur mit Maus und Tastatur
  + (isTouch() ? '' : `<button role="menuitem" data-act="keys">Tastenkürzel</button>`), 'Menü');
 document.querySelector('.ctxmenu')?.classList.add('appmenu');
}
// 1.8.0: Darstellung Hell / Dunkel / Automatisch (folgt dem System). Pro Gerät gespeichert, nicht synchronisiert:
// Jedes Gerät hat eigenes Licht und eigene Systemeinstellung. Eigener Schlüssel statt state, damit das Inline-Skript
// im <head> von index.html das Design vor dem ersten Zeichnen setzen kann. Die Farben selbst: light-dark() in app.css.
const THEME_KEY = 'powerliste-theme';
const THEME_CHOICES = [
 ['auto', 'Automatisch', 'Wie am Gerät eingestellt, wechselt mit'],
 ['light', 'Hell', ''],
 ['dark', 'Dunkel', '']
];
const darkQuery = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
function themeSetting() {
 try { const t = localStorage.getItem(THEME_KEY); return t === 'light' || t === 'dark' ? t : 'auto'; } catch (e) { return 'auto'; }
}
function applyTheme() {
 const theme = themeSetting();
 if (theme === 'auto') delete document.documentElement.dataset.theme;
 else document.documentElement.dataset.theme = theme;
 // Statusleiste am Handy / Fensterleiste der installierten App in der Hintergrundfarbe
 const dark = theme === 'dark' || (theme === 'auto' && !!darkQuery?.matches);
 document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#141618' : '#f4f5f7');
}
function setTheme(theme) {
 try { if (theme === 'auto') localStorage.removeItem(THEME_KEY); else localStorage.setItem(THEME_KEY, theme); } catch (e) { /* privater Modus */ }
 applyTheme();
}
darkQuery?.addEventListener?.('change', applyTheme);
async function themeDialog() {
 const current = themeSetting();
 const pending = modal(`<h2>Darstellung</h2><div class="hset"><div class="sgrp" role="radiogroup" aria-label="Darstellung">`
  + THEME_CHOICES.map(([value, label, sub]) => `<label class="srow"><input type="radio" name="theme" value="${value}"${current === value ? ' checked' : ''}>`
   + `<span class="tx">${label}${sub ? `<small>${sub}</small>` : ''}</span><i aria-hidden="true"></i></label>`).join('')
  + `</div><p class="snote">Gilt sofort, nur auf diesem Gerät.</p></div>`);
 $('#modal .box').addEventListener('change', event => { if (event.target.name === 'theme') setTheme(event.target.value); });
 await pending;
}
function toggleAnim(button) {
 state.anim = !state.anim;
 save();
 document.body.classList.toggle('noanim', !state.anim);
 button.setAttribute('aria-checked', state.anim);
}
// 1.5.0: Einstellungen von „Heute“ (⋯ im Kopf von „Heute“). Am Handy Vollbild mit X wie alle Popups.
// Jede Auswahl gilt sofort.
const HEUTE_CLEAR_CHOICES = [
 ['morning', `Jeden Morgen um ${DAY_STARTS_AT_HOUR} Uhr`, 'Späte Abende zählen noch zum Vortag'],
 ['midnight', 'Jeden Tag um 0 Uhr', ''],
 ['weekly', 'Einmal pro Woche', 'am gewählten Tag um 23:59 Uhr'],
 ['never', 'Nie', 'Du nimmst To-Dos selbst heraus']
];
const PLAN_DAY_CHOICES = [
 ['today', 'Nur heute'], ['tomorrow', 'Heute und morgen'], ['3', '3 Tage ab heute'], ['7', '7 Tage ab heute'],
 ['week', 'Diese Woche (Mo–So)'], ['workweek', 'Arbeitswoche (Mo–Fr)']
];
// „Sa 5. – Mo 7.12.“ usw. unter jeder Wahl des Planungszeitraums
function planRangeText(mode) {
 const keys = planWindow(mode);
 const text = key => { const d = dateOfKey(key); return `${d.toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '')} ${d.getDate()}.${d.getMonth() + 1}.`; };
 const range = keys.length > 1 ? `${text(keys[0])} – ${text(keys[keys.length - 1])}` : text(keys[0]);
 if (mode === 'workweek' && keys[0] !== todayKey()) return `nächste: ${range}`;
 if (mode === 'week' && keys.length < 7) return `noch ${range}`;
 if (mode === 'tomorrow') return `${text(keys[1])} · Heute ${text(keys[0])} lässt sich weiter planen`;
 return range;
}
// 1.6.0: „Nicht Erledigtes“ bei Mehrtagesplanung
const HEUTE_CARRY_CHOICES = [
 ['remove', 'Entfernen', 'Der vergangene Tag wird geleert'],
 ['carry', 'Auf den nächsten Tag übertragen', 'Bis es erledigt ist']
];
// 1.6.0: Ein Satz unter den Einstellungen, was die gewählte Kombination bewirkt
function heuteSummaryText() {
 const clear = heuteClear();
 const time = clear === 'midnight' ? '0 Uhr' : `${DAY_STARTS_AT_HOUR} Uhr`;
 const weekday = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'][Number.isInteger(state.heuteClearDay) ? state.heuteClearDay : 0];
 const plan = planDaysSetting();
 if (!isMultiDay() && !carryOver()) {
  return {
   morning: `Jeden Morgen um ${time} wird der Tagesplan geleert.`,
   midnight: 'Jeden Tag um 0 Uhr wird der Tagesplan geleert.',
   weekly: `Am ${weekday} um 23:59 Uhr wird der Tagesplan geleert. Bis dahin bleibt Nicht Erledigtes stehen.`,
   never: 'Der Tagesplan wird nie automatisch geleert. Du nimmst To-Dos selbst heraus.'
  }[clear];
 }
 if (!carryOver()) {
  return {
   morning: `Jeden Morgen um ${time} wird der vergangene Tag geleert. Was für die nächsten Tage geplant ist, bleibt.`,
   midnight: 'Jeden Tag um 0 Uhr wird der vergangene Tag geleert. Was für die nächsten Tage geplant ist, bleibt.',
   weekly: `Vergangene Tage werden erst am ${weekday} um 23:59 Uhr geleert. Bis dahin rutscht Nicht Erledigtes in „Heute“.`,
   never: 'Es wird nie geleert. Nicht Erledigtes vergangener Tage rutscht in „Heute“.'
  }[clear];
 }
 const carry = `Nicht Erledigtes wandert jeden Tag um ${time} auf den nächsten Tag.`;
 if (clear === 'weekly') return `${carry} Am ${weekday} um 23:59 Uhr wird alles Übrige geleert.`;
 if (clear === 'never') return `${carry} Geleert wird nie automatisch.`;
 if (plan === 'week') return `${carry} Geleert wird erst am Ende des Zeitraums: Montag um ${time}, nach dem Sonntag.`;
 if (plan === 'workweek') return `${carry} Geleert wird erst am Ende des Zeitraums: Samstag um ${time}, nach dem Freitag.`;
 if (plan === 'today') return `${carry} Erledigtes fliegt dabei heraus. Nicht Erledigtes bleibt, bis du es erledigst oder herausnimmst.`;
 return `${carry} Der Zeitraum rollt jeden Tag mit und hat kein Ende, darum wird nichts automatisch geleert. Es bleibt, bis du es erledigst oder herausnimmst.`;
}
function aboutDialog() {
 modal(`<h2>Über diese App</h2>
  <p><b>Alles bleibt auf diesem Gerät.</b> Kein Konto, kein Tracking, keine Werbung. Deine Liste liegt im Speicher dieses Browsers und wird nirgendwohin geschickt.</p>
  <p><b>Synchronisation (freiwillig):</b> Wenn du sie einrichtest (Menü ⋯ → Synchronisation), wird deine Liste auf dem Gerät mit deinem Passwort verschlüsselt und in einem privaten GitHub-Repository abgelegt, damit deine anderen Geräte sie abgleichen können. Lesen kann sie nur, wer das Passwort kennt.</p>
  <p><b>Datensicherung:</b> Weil nichts in einer Cloud liegt, speichere ab und zu eine Sicherung als Datei (Menü ⋯ → Datensicherung). Damit holst du deine Liste auch auf ein anderes Gerät. Löschst du die Website-Daten des Browsers, ist die Liste sonst weg.</p>
  <p><b>Funktioniert offline:</b> Einmal geöffnet, läuft die App auch ohne Internet.</p>`);
}
/* ---------- 1.8.6: Kurzbefehle: Schnelleingabe direkt in die Sammlung eines Bereichs ----------
   Ein Link mit ?neu=<Bereich> öffnet die App gleich mit dem Eingabefeld für die Sammlung dieses Bereichs
   (Handy: Schnelleingabe unten, Desktop: Eingabezeilen am runden „+“). <Bereich> darf die ID, der Name oder die
   Nummer (1 = erster Bereich) sein. ?neu= ohne Bereich öffnet nur das Feld (es fragt dann nach dem Bereich).
   Android zeigt die Links als Kurzbefehle beim langen Drücken auf das App-Symbol. Dafür schreibt syncShortcuts die
   Bereiche in einen Cache, aus dem sw.js die Kurzbefehle ins Manifest einbaut. */
const SHORTCUTS_CACHE = 'kurzbefehle-powerliste'; // gleich wie in sw.js
let shortcutsWritten = '';
function syncShortcuts() {
 if (typeof caches === 'undefined' || PowerStore.isTest) return;
 const json = JSON.stringify(state.cats.map(b => ({ id: b.id, name: b.name })));
 if (json === shortcutsWritten) return;
 shortcutsWritten = json;
 caches.open(SHORTCUTS_CACHE)
  .then(cache => cache.put('./kurzbefehle.json', new Response(json, { headers: { 'Content-Type': 'application/json' } })))
  .catch(() => {});
}
const shortcutUrl = bereich => new URL('./?neu=' + encodeURIComponent(bereich.id), location.href).href;
// Liest ?neu=… und nimmt es aus der Adresse (sonst ginge das Feld bei jedem Neuladen wieder auf). null = kein Link.
function takeNeuLink() {
 try {
  const params = new URLSearchParams(location.search);
  if (!params.has('neu')) return null;
  const value = params.get('neu') || '';
  params.delete('neu');
  const rest = params.toString();
  history.replaceState(history.state, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
  return value;
 } catch (e) { return null; }
}
function bereichFromLink(value) {
 const wanted = value.trim().toLowerCase();
 if (!wanted) return null;
 return state.cats.find(b => b.id === value)
  || state.cats.find(b => b.name.trim().toLowerCase() === wanted)
  || (/^\d+$/.test(wanted) ? state.cats[+wanted - 1] : null)
  || null;
}
function openNeuFromLink(value) {
 const bereich = bereichFromLink(value);
 if (value.trim() && !bereich) toast(`Den Bereich „${esc(value)}“ gibt es nicht. Das neue To-Do fragt nach dem Bereich.`, false, true);
 if (state.view === 'heute') state.view = state.machbar ? 'jetzt' : 'baum';
 if (bereich && isNarrow()) {
  state.openCat = bereich.id;
  const columns = columnsOf(bereich);
  currentColumn = Math.max(0, columns.findIndex(k => k.inbox));
 }
 save();
 render();
 if (!isNarrow()) {
  setFabOpen(true, false);
  (bereich && $(`#fabpanel .fabin[data-cat="${CSS.escape(bereich.id)}"]`) || $('#fabpanel .fabin'))?.focus({ preventScroll: true });
  return;
 }
 if (bereich) goToColumn(currentColumn);
 updateQuickBar();
 $('#qin')?.focus({ preventScroll: true });
 // Spalten werden erst nach dem Zeichnen richtig breit: Position und Fokus kurz danach noch einmal setzen
 setTimeout(() => {
  if (bereich) goToColumn(currentColumn);
  updateQuickBar();
  $('#qin')?.focus({ preventScroll: true });
 }, 150);
}
function kurzbefehleDialog() {
 const rows = state.cats.map((bereich, i) => `<div class="scrow" style="--c:${bereich.color}"><i></i><span>${esc(bereich.name)}${i < 4 ? '' : ' <small>(nicht im App-Symbol)</small>'}</span>`
  + `<button type="button" class="btn ghost" data-copy="${esc(shortcutUrl(bereich))}">Link kopieren</button></div>`).join('');
 modal(`<h2>Kurzbefehle</h2>
  <p>Damit öffnet die App gleich das Eingabefeld für die Sammlung eines Bereichs.</p>
  <p><b>Android:</b> App-Symbol lange drücken, dann einen Bereich antippen. Die ersten vier Bereiche stehen dort. Einen Eintrag kannst du gedrückt halten und auf den Startbildschirm ziehen, dann hat er ein eigenes Symbol. Neue oder umbenannte Bereiche übernimmt Android von selbst, aber mit Verzögerung (bis zu einem Tag, wenn die App zu ist und WLAN da ist).</p>
  <p><b>iPhone:</b> Kurzbefehle am App-Symbol gibt es dort für Web-Apps nicht. Die Links unten öffnen Safari, und Safari hat eine eigene Liste, getrennt von der installierten App (außer mit Synchronisation).</p>
  <div class="sclist">${rows || '<p>Noch keine Bereiche.</p>'}</div>`);
 const modalEl = $('#modal');
 const listening = new AbortController();
 modalEl.addEventListener('click', async event => {
  const button = event.target.closest('[data-copy]');
  if (!button) return;
  event.stopPropagation();
  if (await copyText(button.dataset.copy)) toast('Link kopiert.', false, true);
  else button.insertAdjacentHTML('afterend', `<input class="field" readonly value="${esc(button.dataset.copy)}" aria-label="Link">`);
 }, { capture: true, signal: listening.signal });
 const stop = new MutationObserver(() => { if (modalEl.hidden) { listening.abort(); stop.disconnect(); } });
 stop.observe(modalEl, { attributes: true, attributeFilter: ['hidden'] });
}
async function settingsDialog() {
 const r = await modal(`<h2>Datensicherung</h2>
  <p>Speichere ab und zu eine Sicherung als Datei. Damit holst du deine Liste auch auf ein anderes Gerät.</p>
  <div class="btns" style="justify-content:flex-start;margin-top:10px">${buttonHtml('export', 'Sicherung speichern')}${buttonHtml('import', 'Sicherung laden')}</div>
  <div class="btns">${buttonHtml('reset', 'Beispiel wiederherstellen', 'ghost')}${buttonHtml('copy', 'Daten kopieren', 'ghost')}</div>`);
 if (!r.v) return;
 if (r.v === 'import') {
  save();
  render();
  $('#importFile').click(); // öffnet die Dateiauswahl, weiter geht es in importFile()
  return;
 }
 if (r.v === 'reset') {
  undoSnapshot = snapshot();
  state = seed();
  save();
  render();
  toast('Beispiel wiederhergestellt.', true);
  return;
 }
 save();
 render();
 if (r.v === 'export') exportData();
 if (r.v === 'copy') {
  try {
   await navigator.clipboard.writeText(snapshot());
   toast('Kopiert.', false, true);
  } catch (e) {
   toast('Kopieren ging hier nicht.', false, true);
  }
 }
}

/* ---------- Datensicherung: Export und Import als JSON-Datei ----------
   Aufbau der Datei: {app:'power-liste', format:<Datenformat>, appVersion, exportedAt, data:<kompletter Zustand>} */
// data: welche Liste (sonst die aktuelle), suffix: Zusatz im Dateinamen
function exportData(data = state, suffix = '') {
 const date = new Date();
 const twoDigits = n => String(n).padStart(2, '0');
 const backup = { app: BACKUP_APP_NAME, format: FORMAT, appVersion: APP_VERSION, exportedAt: date.toISOString(), data };
 const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 1)], { type: 'application/json' }));
 const link = document.createElement('a');
 link.href = url;
 link.download = `power-liste-${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}${suffix ? '-' + suffix : ''}.json`;
 document.body.append(link);
 link.click();
 link.remove();
 setTimeout(() => URL.revokeObjectURL(url), 4000);
 toast('Sicherung gespeichert.', false, true);
}
// Regeln für eine Sicherung: IDs nur aus Buchstaben, Ziffern, _ und -; Farben als #rgb … #rrggbbaa
const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const COLOR_PATTERN = /^#[0-9a-fA-F]{3,8}$/;
const isOptionalId = value => value == null || ID_PATTERN.test(value);
const isOptionalIdList = value => value == null || (Array.isArray(value) && value.every(id => ID_PATTERN.test(id)));
function isValidTask(key, task) {
 return task && typeof task === 'object' && ID_PATTERN.test(key) && task.id === key && typeof task.t === 'string'
  && isOptionalIdList(task.needs) && isOptionalIdList(task.soft)
  && isOptionalId(task.cat) && isOptionalId(task.area) && isOptionalId(task.todayBy)
  && isOptionalId(task.in) && (task.kind == null || task.kind === 'card')
  && (task.list == null || (Array.isArray(task.list) && task.list.every(item => item && typeof item.t === 'string' && typeof item.id === 'string')));
}
function isValidBereich(bereich) {
 const validKategorien = bereich.subs == null
  || (Array.isArray(bereich.subs) && bereich.subs.every(k => k && ID_PATTERN.test(k.id) && typeof k.name === 'string' && (k.icon == null || typeof k.icon === 'string')));
 return ID_PATTERN.test(bereich.id) && typeof bereich.name === 'string' && COLOR_PATTERN.test(bereich.color) && validKategorien;
}
function isValidInbox(inbox) {
 return Array.isArray(inbox) && inbox.every(item => item && ID_PATTERN.test(item.id) && typeof item.t === 'string' && isOptionalId(item.ctx));
}
// Prüft eine Sicherung. Gibt {data, when} zurück oder einen Fehlertext.
// Nimmt auch rohe Daten aus „Daten kopieren“ an (ohne die Hülle {app, format, data}).
function readBackup(text) {
 let parsed;
 try { parsed = JSON.parse(text); } catch (e) { return 'Die Datei ist keine gültige Sicherung.'; }
 const wrapped = parsed && parsed.app === BACKUP_APP_NAME && parsed.data;
 const format = wrapped ? +parsed.format || 1 : +(parsed && parsed.format) || 1;
 if (format > FORMAT) return 'Die Sicherung stammt aus einer neueren Version der App. Bitte erst die App aktualisieren.';
 const data = wrapped ? parsed.data : parsed;
 if (!data || typeof data !== 'object' || !data.tasks || typeof data.tasks !== 'object'
  || Array.isArray(data.tasks) || !Array.isArray(data.cats)) return 'In der Datei stehen keine To-Dos.';
 const damaged = 'Die Datei ist beschädigt.';
 for (const [key, task] of Object.entries(data.tasks)) {
  if (!isValidTask(key, task)) return damaged;
 }
 for (const bereich of data.cats) {
  if (!bereich || !isValidBereich(bereich)) return damaged;
 }
 if (data.inbox != null && !isValidInbox(data.inbox)) return damaged;
 if (!isOptionalId(data.openCat) || !['heute', 'jetzt', 'baum', undefined].includes(data.view)) return damaged;
 // 1.2.0: weitere offene Bereiche am Desktop (nur auf diesem Gerät); Unbrauchbares einfach weglassen
 if (data.openMore !== undefined && !(Array.isArray(data.openMore) && data.openMore.every(isOptionalId))) delete data.openMore;
 return { data: migrate(data), when: wrapped && parsed.exportedAt };
}
async function importFile(file) {
 let text;
 try { text = await file.text(); } catch (e) { toast('Die Datei ließ sich nicht lesen.', false, true); return; }
 const result = readBackup(text);
 if (typeof result === 'string') { toast(result, false, true); return; }
 const openCount = Object.values(result.data.tasks).filter(t => !t.done).length;
 const date = result.when ? new Date(result.when) : null;
 const dateText = date && !isNaN(date) ? ` · vom ${date.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })}` : '';
 const q = await modal(`<h2>Sicherung laden?</h2><p>${esc(file.name)}${dateText}</p>`
  + `<p>Darin: ${openCount} offene To-Do${openCount === 1 ? '' : 's'}. Deine jetzige Liste wird dadurch ersetzt. Gleich danach kannst du es noch rückgängig machen.</p>
  <div class="btns">${buttonHtml('', 'Abbrechen', 'ghost')}${buttonHtml('ok', 'Laden', 'pri')}</div>`, { ask: true });
 if (q.v !== 'ok') return;
 undoSnapshot = snapshot();
 state = result.data;
 openChains.clear();
 openBacklogs.clear();
 currentColumn = 0;
 startNewDayIfNeeded();
 save();
 render();
 toast('Sicherung geladen.', true);
}
$('#importFile').addEventListener('change', event => {
 const file = event.target.files && event.target.files[0];
 event.target.value = '';
 if (file) importFile(file);
});

/* ---------- Ereignisse ---------- */
// Im Popup: Art „Neues Ziel“/„Unter-To-Do“ gewechselt → anderer Platzhalter im Titelfeld.
// Bereich gewählt → passende Kategorien anzeigen. Ergebnis landet im Feld name="place".
document.addEventListener('change', event => {
 const field = event.target;
 if (field.matches && field.matches('#modal [name=what]')) {
  const titleField = $('#modal [name=text]');
  if (titleField) titleField.placeholder = field.value === 'goal' ? 'Was willst du erreichen? z. B. Neue Kund*innen gewinnen' : 'Was ist zu tun?';
  return;
 }
 if (!field.matches || !field.matches('[data-pick]')) return;
 const picker = field.closest('.pick');
 const bereichSelect = picker.querySelector('[data-pick=cat]');
 const kategorieSelect = picker.querySelector('[data-pick=kat]');
 if (field === bereichSelect) {
  kategorieSelect.innerHTML = kategorieOptionsHtml(bereichSelect.value, '');
  picker.querySelector('.pkat').hidden = !kategorieSelect.options.length;
 }
 picker.querySelector('[name=place]').value = bereichSelect.value + '|' + (kategorieSelect.options.length ? kategorieSelect.value : '');
});
// Auf-/Zuklappen merken: Ziel-Ketten auf Karten und Backlog-Kästen
document.addEventListener('toggle', event => {
 const details = event.target;
 if (!details.matches) return;
 if (details.matches('details.chain')) {
  if (details.open) openChains.add(details.dataset.id);
  else openChains.delete(details.dataset.id);
 }
 if (details.matches('details.blsec')) {
  if (details.open) openBacklogs.add(details.dataset.k);
  else openBacklogs.delete(details.dataset.k);
 }
}, true);
// Heute-Schalter geklickt
// 1.5.0: Mehrere Tage im Planungszeitraum: erst die Tagesschalter aufklappen. day = gewählter Tag aus diesem Menü.
// 1.12.0: Kommende Wiederholung an einem Tag auslassen oder doch einplanen (Schalter im Mehrtagesplan)
function toggleRepeatSkip(id, day) {
 const task = getTask(id);
 if (!task || !DAY_KEY_PATTERN.test(day || '')) return;
 undoSnapshot = snapshot();
 const skip = new Set(task.repSkip || []);
 if (skip.has(day)) skip.delete(day); else skip.add(day);
 if (skip.size) task.repSkip = [...skip].sort(); else delete task.repSkip;
 save();
 render();
 toast(skip.has(day) ? `${dayLabel(day)} ausgelassen.` : `${dayLabel(day)} wieder eingeplant.`, true);
}
function toggleToday(id, button, day) {
 const task = getTask(id);
 if (!task) return;
 if (day === undefined && planWindow().length > 1 && button && button.isConnected) { openDayPicker(button, id); return; }
 const wasInBacklog = !!(cardOf(task) || task).backlog;
 const on = day === undefined ? !task.today : !(task.today && shownDayOf(task) === day);
 const count = setToday(id, on, day);
 if (count > 0 && task.today) {
  toast(`Mit ${count} To-Do${pluralS(count)} davor im Tagesplan.` + (wasInBacklog ? ` Aus dem Backlog${wideNarrow(' nach Zeitnah', '')} geholt.` : ''));
 } else if (wasInBacklog && task.today) {
  toast(`Im Tagesplan und aus dem Backlog${wideNarrow(' nach Zeitnah', '')} geholt.`);
 }
 save();
 // Im Tab „Heute“ gleitet die Karte erst sanft hinaus
 if (state.view === 'heute' && !task.today) {
  const cardEl = button?.closest('.card');
  if (cardEl && state.anim) {
   cardEl.classList.add('leaving');
   setTimeout(render, 280);
   return;
  }
 }
 render();
}
// 1.5.0: Tagesschalter. Der Schalter faltet sich nach links zu einem Schalter pro Tag des Planungszeitraums auf.
// Antippen eines Tages plant das To-Do dort ein (oder nimmt es, wenn es dort schon steht, wieder heraus) und faltet
// alles wieder zu dem einen Schalter zusammen. Tippen daneben schließt, ohne etwas zu ändern.
function openDayPicker(button, id) {
 const task = getTask(id);
 if (!task) return;
 const current = task.today ? shownDayOf(task) : '';
 const html = planWindow().map(key => {
  const date = dateOfKey(key);
  return `<button role="menuitemradio" class="dpick" data-act="todayday" data-id="${id}" data-day="${key}" aria-checked="${key === current}"`
   + ` aria-label="${esc(dayLabel(key))}${key === current ? ' (ausgewählt, nochmal tippen = herausnehmen)' : ''}">`
   + `<b>${esc(dayLabel(key, true))}</b><small>${date.getDate()}.${date.getMonth() + 1}.</small><i></i></button>`;
 }).join('');
 openPopMenu(button, html, `${task.t}: Tag wählen`);
 const menu = document.querySelector('.ctxmenu');
 if (!menu) return;
 menu.classList.add('daypick');
 const color = button.closest('[style*="--c"]')?.style.getPropertyValue('--c');
 if (color) menu.style.setProperty('--c', color);
 // Rechts bündig mit dem Schalter, auf seiner Höhe; wächst nach links aus ihm heraus
 const r = button.getBoundingClientRect();
 menu.style.left = Math.max(8, Math.min(r.right + 6 - menu.offsetWidth, innerWidth - menu.offsetWidth - 8)) + 'px';
 menu.style.top = Math.max(8, Math.min(r.top + r.height / 2 - menu.offsetHeight / 2, innerHeight - menu.offsetHeight - 8)) + 'px';
 menu.style.transformOrigin = `${r.left + r.width / 2 - parseFloat(menu.style.left)}px 50%`;
 (menu.querySelector('[aria-checked=true]') || menu.querySelector('button'))?.focus({ preventScroll: true });
}
// Ansicht wechseln: 'baum' (Übersicht, Alles), 'jetzt' (Übersicht, Nur Startklares), 'heute' (Tagesplan).
// 1.4.3: „Nur Startklares“ zeigt immer nur die startklaren To-Dos, alle aufgeklappten Ketten gehen zu.
function setView(view) {
 state.view = view;
 if (view === 'jetzt') foldOpen.clear();
 save();
 render();
}
// Filter der Übersicht (Zeile unter dem Bereichskopf, Taste S). Gemerkt in state.machbar.
function setFilter(view) {
 state.machbar = view === 'jetzt';
 setView(view);
}
// Schalter „Planen“ an/aus (1.1.4)
function setPlanen(on) {
 state.planen = on;
 save();
 render();
 document.querySelector('.mswitch.planen')?.focus();
}
/* 1.2.0, Desktop: Mehrere Bereiche können gleichzeitig offen sein. state.openCat ist der „erste“ offene Bereich
   (zuletzt geöffnet; seine Spalten haben id="cols"), state.openMore die übrigen offenen (nur auf diesem Gerät,
   LOCAL_ONLY in store.js). Am Handy zählt nur state.openCat, dort ist immer höchstens ein Bereich offen. */
function openBereichIds() {
 const ids = state.openCat === null ? [] : [state.openCat];
 if (!isNarrow()) (state.openMore || []).forEach(id => { if (!ids.includes(id)) ids.push(id); });
 const visible = visibleBereiche().map(b => b.id);
 return ids.filter(id => visible.includes(id));
}
function setOpenMore(list) {
 const more = [...new Set(list)].filter(id => id !== state.openCat && id !== null && id !== undefined);
 if (more.length) state.openMore = more;
 else delete state.openMore;
}
// Macht einen offenen Bereich zum ersten (z. B. Klick auf einen Kategorie-Knopf in einem anderen offenen Bereich)
function makePrimaryBereich(bereichId) {
 if (state.openCat === bereichId) return false;
 const more = (state.openMore || []).filter(id => id !== bereichId);
 if (state.openCat !== null) more.unshift(state.openCat);
 state.openCat = bereichId;
 setOpenMore(more);
 return true;
}
// Bereich auf-/zuklappen
function toggleBereich(bereichId) {
 if (!isNarrow()) {
  // Desktop: Aufklappen schließt keinen anderen Bereich, Zuklappen nur diesen einen
  deskTarget = null;
  $('#acc').style.minHeight = '';
  if (openBereichIds().includes(bereichId)) {
   const more = (state.openMore || []).filter(id => id !== bereichId && id !== state.openCat);
   if (state.openCat === bereichId) { state.openCat = more.length ? more.shift() : null; currentColumn = 0; }
   setOpenMore(more);
  } else {
   makePrimaryBereich(bereichId);
   currentColumn = 0;
  }
  save();
  render();
  // 1.3.0: Der geöffnete Bereich rastet oben an der Kopfleiste ein
  if (state.openCat === bereichId) deskScrollBereichToTop(bereichId);
  return;
 }
 state.openCat = state.openCat === bereichId ? null : bereichId;
 currentColumn = 0;
 save();
 render();
 if (state.openCat !== null) document.querySelector('.cat.open')?.scrollIntoView({ block: 'nearest', behavior: state.anim ? 'smooth' : 'auto' });
}
// 1.7.2, Desktop: Der Kopf des eben geöffneten Bereichs steht wie am Handy direkt unter der App-Kopfzeile (8px Abstand).
// Vorher rutschte er unter die feste Kopfzeile. Reicht die Seite nach unten nicht, kommt unten Platz dazu.
function deskScrollBereichToTop(bereichId) {
 const el = document.querySelector(`#acc .cat.open[data-cat="${CSS.escape(bereichId)}"]`);
 if (!el) return;
 const bar = document.querySelector('.wrap>.switch');
 const barBottom = bar && getComputedStyle(bar).position === 'fixed' ? bar.getBoundingClientRect().bottom : 0;
 const y = Math.max(0, el.getBoundingClientRect().top + scrollY - barBottom - 8);
 const acc = $('#acc');
 acc.style.minHeight = '';
 const missing = y + innerHeight - document.documentElement.scrollHeight;
 if (missing > 0) acc.style.minHeight = (acc.offsetHeight + missing) + 'px';
 scrollTo({ top: y, behavior: state.anim ? 'smooth' : 'auto' });
}
// 1.1.6: Tipp auf den Kopf des offenen Bereichs. Einmal = zuklappen (nach kurzer Wartezeit), zweimal = bearbeiten.
let headTapTimer = null;
// 1.1.12: Gilt auch für die Leiste eines zugeklappten Bereichs: einmal = aufklappen, zweimal = bearbeiten.
// Ein Tipp direkt auf den Pfeil klappt sofort (arrowTap), ohne auf einen zweiten Tipp zu warten.
let headTapKey = '';
function headTap(bereichId) {
 const key = String(bereichId);
 if (headTapTimer && headTapKey === key) {
  clearTimeout(headTapTimer);
  headTapTimer = null;
  if (getBereich(bereichId)) startBereichRename(bereichId);
  else toggleBereich(bereichId);
  return;
 }
 clearTimeout(headTapTimer);
 headTapKey = key;
 const wasOpen = openBereichIds().includes(bereichId);
 headTapTimer = setTimeout(() => {
  headTapTimer = null;
  if (openBereichIds().includes(bereichId) === wasOpen) { toggleBereich(bereichId); }
 }, HEAD_TAP_MS);
}
function arrowTap(bereichId) {
 clearTimeout(headTapTimer);
 headTapTimer = null;
 toggleBereich(bereichId);
}
const HEAD_TAP_MS = 320;
// 1.0.47: Text bearbeiten erst beim zweiten Antippen desselben Titels bzw. Listenpunkts kurz hintereinander.
// Einmal antippen tut nichts; so lassen sich Karten mit viel Text auch am Text anfassen und verschieben.
const DOUBLE_TAP_MS = 450;
let lastTap = { key: '', at: 0 };
function secondTap(el) {
 const key = `${el.dataset.act}:${el.dataset.id}:${el.dataset.i || ''}`;
 const now = Date.now();
 const again = lastTap.key === key && now - lastTap.at < DOUBLE_TAP_MS;
 lastTap = again ? { key: '', at: 0 } : { key, at: now };
 return again;
}
// Alle Klicks laufen hier zusammen. Jeder Knopf im HTML trägt data-act="…" (und meist data-id),
// hier steht, was dann passiert. Neuer Knopf = data-act im HTML setzen + hier ein neues case.
document.addEventListener('click', event => {
 if (!$('#modal').hidden || Date.now() < ignoreClicksUntil) return;
 if (event.target.closest('details.chain')) return;
 const viewButton = event.target.closest('[data-view]');
 if (viewButton) {
  // 1.1.8: Oben Übersicht / Heute. „Übersicht“ öffnet sich mit dem zuletzt gewählten Filter (state.machbar).
  // Der Filter unter dem Bereichskopf schaltet zwischen Alles ('baum') und Nur Startklares ('jetzt').
  const wanted = viewButton.dataset.view;
  if (viewButton.closest('.mfilter')) setFilter(wanted === 'jetzt' ? 'jetzt' : 'baum');
  else setView(wanted === 'heute' ? 'heute' : (state.machbar ? 'jetzt' : 'baum'));
  return;
 }
 const button = event.target.closest('[data-act]');
 // 1.1.5: Ein Tipp irgendwo auf den Kopf des offenen Bereichs (Name, Pfeil, Hintergrund) klappt ihn zu.
 // Ausnahme: Knöpfe im Kopf (Planen, Stift). 1.1.6, Handy: Doppeltipp = „Bereich bearbeiten“; deshalb klappt
 // ein einzelner Tipp erst nach kurzer Wartezeit zu (headTap).
 // 1.2.0: Mit der Maus (breites Fenster) klappt ein Klick sofort; ein Klick auf den Namen tut nichts, denn
 // Doppelklick auf den Namen = „Bereich bearbeiten“ (dblclick-Listener unten). Mit Finger wie bisher (headTap).
 const openHead = state.openCat !== null && event.target.closest('.cat.open > .cathead');
 if (openHead && !event.target.closest('.mswitch, .iconbtn:not(.cdot), input')) {
  const headId = bereichIdOf(openHead) ?? state.openCat;
  if (isNarrow() || isTouch()) { if (event.target.closest('.cdot')) arrowTap(headId); else headTap(headId); return; }
  if (event.target.closest('.cname')) return;
  if (!button) { toggleBereich(headId); return; }
 }
 // 1.1.12, Handy: Leiste eines zugeklappten Bereichs. Pfeil = sofort aufklappen, sonst wie beim offenen Kopf.
 const bar = (isNarrow() || isTouch()) && event.target.closest('#acc .catbar:not(.new)');
 if (bar) {
  if (event.target.closest('.cball, .catbar > svg')) arrowTap(bar.dataset.cat);
  else headTap(bar.dataset.cat);
  return;
 }
 // 1.6.0: Doppeltipp auf den Kopf einer Kategorie-Spalte = umbenennen an Ort und Stelle (vorher Popup)
 const colHead = event.target.closest('.cat .col > .colhead');
 if (colHead && !button) {
  const h2 = colHead.querySelector('h2');
  const section = colHead.closest('.cat');
  if (h2 && section && !h2.querySelector('.renin') && secondTap(h2) && getBereich(section.dataset.cat)?.subs.length) startKategorieRename(section.dataset.cat, colHead.closest('.col').dataset.area);
  return;
 }
 if (!button) return;
 const id = button.dataset.id;
 if (button.closest('.ctxmenu') && button.dataset.act !== 'anim' && !button.closest('.kindmenu')) closeKatMenu();  // Animationen-Schalter: Menü bleibt offen
 switch (button.dataset.act) {
  case 'check': toggleDone(id, button.closest('.mirror')); break;
  case 'closemenu': break;  // 1.2.1: ⋯ im offenen Menü schließt es (schon oben erledigt)
  case 'block': askBefore(id); break;
  case 'today': toggleToday(id, button); break;
  case 'repskip': toggleRepeatSkip(id, button.dataset.day); break;
  case 'del': deleteWithUndo(id); break;
  case 'add': addTask(); break;
  case 'rename':
   // 1.15.2-d (Bo, zum Ausprobieren): Einmal auf den Text tippen öffnet sofort den Bearbeitungsmodus.
   // Listen und Ketten klappen nur noch über den Pfeil daneben (.lfold bzw. .fcount) auf und zu.
   clearTimeout(listFoldTimer); clearTimeout(foldTimer);
   startRename(button.matches('.t') ? button : button.querySelector('.t'));
   break;
  case 'lcopy': copyList(id); break;
  // 1.10.1: Erledigte To-Dos (Kasten „Erledigt“, „Heute geschafft“): ⋯ oder Doppeltipp auf den Text = Einstellungen
  case 'dmenu': doneActions(id); break;
  case 'dren': if (secondTap(button)) doneActions(id); break;
  case 'lfold': event.stopPropagation(); clearTimeout(listFoldTimer); clearTimeout(foldTimer); toggleListFold(id, 0); break;
  case 'lcheck': toggleListItem(id, button.dataset.i); break;
  case 'ldel': deleteListItem(id, button.dataset.i); break;
  case 'lren': if (secondTap(button)) startItemEdit(button); break;
  case 'insroot': startInsertRoot(button); break;
  case 'inbox': sortInbox(); break;
  case 'menu': openAppMenu(button); break;
  case 'about': closeKatMenu(); aboutDialog(); break;
  case 'kurzbefehle': closeKatMenu(); kurzbefehleDialog(); break;
  case 'theme': closeKatMenu(); themeDialog(); break;
  case 'sync': closeKatMenu(); PowerSync.openSettings(); break;
  case 'backup': closeKatMenu(); settingsDialog(); break;
  case 'anim': toggleAnim(button); break;
  case 'qheute': { const source = bereichAskSource || $('#qin'); bereichAskSource = null; enterWithBereich(source, button.dataset.id, button.dataset.theme === '1'); break; }
  case 'astheme': addAsTheme(); break;
  case 'askind': addAsTheme(button.dataset.kind); break;
  case 'kindmenu': openKindMenu(button); break;
  case 'kindpick': case 'kindrep': case 'kindmode': case 'kindday': changeKindChoice(button); break;
  case 'planen': setPlanen(!state.planen); break;
  case 'cfold': toggleCardFold(id); break;
  case 'filter': toggleFilterRow(); break;
  case 'daymenu': heuteSettingsDialog(); break;
  case 'gocol': {
   // 1.3.0, Desktop: Menü am Randpfeil (lange drücken) springt in der Spalte des eigenen Bereichs
   if (!isNarrow() && button.dataset.cat) { closeKatMenu(); deskGoColumn(button.dataset.cat, +button.dataset.i); break; }
   // 1.2.0, Desktop: Knopf in einem weiteren offenen Bereich macht diesen zum ersten
   const section = button.closest('#acc .cat.open[data-cat]');
   deskTarget = null;
   if (section && !section.querySelector('#cols') && makePrimaryBereich(section.dataset.cat)) { currentColumn = +button.dataset.i; save(); render(); }
   goToColumn(+button.dataset.i, true);
   break;
  }
  case 'colstep':
   if (swallowArrowClick) { swallowArrowClick = false; break; }
   if (!isNarrow()) deskStepColumn(button, +button.dataset.d);
   else stepColumn(+button.dataset.d, button);
   break;
  case 'newsubat': kategorieDialog(id, null, button.dataset.after); break;
  case 'qstep':
   if (swallowArrowClick) { swallowArrowClick = false; break; }
   quickStep(+button.dataset.d);
   break;
  case 'qmore': setQuickOpen(!quickOpen); break;
  case 'qadd': quickAdd(); break;
  // 1.15.1 (Bo): Keine Zeile ist gleich aktiv, so zeigt jede ihr „+“ mit der Auswahl der Kartenart
  case 'fab': setFabOpen(!fabOpen, false); break;
  case 'cnok': colNewAdd(button.parentElement.querySelector('.colnewin')); break;
  case 'dnok': dayNewAdd(button.parentElement.querySelector('.daynewin')); break;
  case 'fabok': fabAdd(button.parentElement.querySelector('.fabin')); break;
  case 'qfull': {
   const text = $('#qin').value.trim();
   const place = quickTargetPlace();
   $('#qin').value = '';
   setQuickOpen(false);
   newTaskDialog(text, place);
   break;
  }
  case 'bren': startBereichRename(id); break;
  case 'bdel': deleteBereich(id); break;
  case 'eye': toggleKategorieHidden(id, button.dataset.s); break;
  case 'newcat': bereichDialog(); break;
  case 'editcat': bereichActions(id); break;
  case 'bdup': bereichActions(id, 'dup'); break;
  case 'opencat': toggleBereich(button.dataset.cat); break;
  case 'newsub': kategorieDialog(id); break;
  case 'editsub': kategorieActions(id, button.dataset.s); break;
  case 'kren': startKategorieRename(id, button.dataset.s); break;
  case 'kdup': kategorieActions(id, button.dataset.s, 'dup'); break;
  case 'kdel': kategorieActions(id, button.dataset.s, 'del'); break;
  case 'fold': event.stopPropagation(); clearTimeout(listFoldTimer); clearTimeout(foldTimer); if (isList(getTask(id))) toggleListAndChain(id); else toggleFold(id); break;
  case 'tins': openTodoInsert(button.dataset.card, 'at', button.dataset.after); break;
  // 1.2.0: „+ To-Do davor / danach / parallel“ beim Drüberfahren (Desktop) und im Rechtsklick-Menü
  case 'rowroot': { const root = button.rootButton; setHot(null); if (root) root.click(); break; }
  case 'hline': case 'tbefore': case 'tafter': case 'tpar': {
   const kind = button.dataset.k || { tbefore: 'before', tafter: 'after', tpar: 'parallel' }[button.dataset.act];
   const card = cardOf(getTask(id));
   if (card) openTodoInsert(card.id, kind, id);
   break;
  }
  case 'tedit': {
   const title = document.querySelector(`#acc .titem[data-id="${CSS.escape(id)}"] .t[data-act="rename"]`);
   if (title) startRename(title);
   break;
  }
  case 'ttoday': toggleToday(id, document.querySelector(`#acc .titem[data-id="${CSS.escape(id)}"] .today`)); break;
  case 'todayday': toggleToday(id, document.querySelector(`#acc [data-act="today"][data-id="${CSS.escape(id)}"]`), button.dataset.day); break;
  case 'keys': closeKatMenu(); shortcutsDialog(); break;
  case 'hren': if (button.classList.contains('tph') || secondTap(button)) startHeadEdit(id); break;
  case 'carddel': deleteWithUndo(id); break;
  case 'tset': itemOverlay(id); break;
  case 'tmark': itemOverlay(id, 'mark'); break;
  case 'trep': itemOverlay(id, 'rep'); break;
  case 'tkind': itemOverlay(id); break;
  case 'tdep': itemOverlay(id, 'dep'); break;
  case 'tlinks': itemOverlay(id, 'dep'); break;
 }
});
// Tastatur: Enter/Leertaste auf Titeln bearbeitet, Pfeiltasten wechseln die Kategorie
document.addEventListener('keydown', event => {
 if (!$('#modal').hidden) return;
 if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('.t[data-act="hren"]')) {
  event.preventDefault();
  startHeadEdit(event.target.dataset.id);
  return;
 }
 // 1.2.0: Leertaste hakt ab (siehe Tastenkürzel unten), Enter und F2 bearbeiten
 if ((event.key === 'Enter' || event.key === 'F2') && !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey
  && event.target.matches('.t[data-act="rename"]')) {
  event.preventDefault();
  startRename(event.target);
  return;
 }
 if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('.eye[data-act="eye"]')) {
  event.preventDefault();
  event.stopPropagation();
  toggleKategorieHidden(event.target.dataset.id, event.target.dataset.s);
  return;
 }
 if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('.lt[data-act="lren"]')) {
  event.preventDefault();
  startItemEdit(event.target);
  return;
 }
 if (event.target.matches('.tab[data-i]') && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) {
  const count = columnsOf(visibleBereiche().find(b => b.id === state.openCat)).length;
  goToColumn((currentColumn + (event.key === 'ArrowRight' ? 1 : count - 1)) % count);
  document.querySelector(`.tab[data-i="${currentColumn}"]`)?.focus();
 }
});
/* ---------- 1.2.0, Desktop: Rechtsklick, Doppelklick, Tastenkürzel ----------
   Mit der Maus gibt es dieselben Menüs wie ⋯ bzw. langes Drücken am Handy, nur zusätzlich per Rechtsklick.
   Keine Funktion gibt es nur per Rechtsklick oder nur per Taste. Mit Finger (isTouch) bleibt alles wie am Handy. */
// Kleines Menü an der Stelle des Mauszeigers (at = {x, y}) oder unter dem Element anchor (Kontextmenü-Taste)
function openContextMenu(html, label, anchor, at) {
 closeKatMenu();
 const menu = document.createElement('div');
 menu.className = 'ctxmenu';
 menu.setAttribute('role', 'menu');
 menu.setAttribute('aria-label', label);
 const colored = anchor.closest('[style*="--c"]');
 if (colored) menu.style.setProperty('--c', colored.style.getPropertyValue('--c'));
 menu.innerHTML = html;
 document.body.append(menu);
 const r = anchor.getBoundingClientRect();
 const x = at ? at.x : r.left + 12;
 const y = at ? at.y : r.bottom + 4;
 menu.style.left = Math.max(8, Math.min(x, innerWidth - menu.offsetWidth - 8)) + 'px';
 menu.style.top = Math.max(8, Math.min(y, innerHeight - menu.offsetHeight - 8)) + 'px';
 menu.querySelector('button')?.focus({ preventScroll: true });
}
// Menü eines To-Dos: Bearbeiten, „+ To-Do davor / danach / parallel“ (nicht in „Heute“), Heute,
// Verschieben, Abhängigkeiten und Löschen
// 1.15.0 (Bo): Unter dem Bearbeiten die Punkte wie im Akkordeon des Overlays (öffnen es mit dem Punkt aufgeklappt)
function todoContextMenuHtml(task, inHeute) {
 const item = (act, label) => `<button role="menuitem" data-act="${act}" data-id="${task.id}">${label}</button>`;
 return item('tedit', 'Bearbeiten')
  + (inHeute || !cardOf(task) ? '' : item('tbefore', '+ To-Do davor') + item('tafter', '+ To-Do danach') + item('tpar', '+ To-Do parallel'))
  + (task.done ? '' : '<hr>' + item('ttoday', task.today ? 'Aus dem Tagesplan nehmen' : 'Für heute'))
  + '<hr>' + item('tset', 'Einstellungen …') + item('tmark', 'Markierung setzen …') + item('trep', 'Wiederkehren einstellen …')
  + (task.done ? '' : item('tdep', 'Freischaltung und Abhängigkeit …'))
  + (isList(task) ? item('lcopy', 'Liste kopieren') : '')
  + '<hr>' + `<button role="menuitem" class="danger" data-act="del" data-id="${task.id}">Löschen</button>`;
}
const bereichContextMenuHtml = bereich => bereichMenuItemsHtml(bereich, true);
const kategorieContextMenuHtml = (bereich, kategorie) => kategorieMenuItemsHtml(bereich, kategorie, true);
document.addEventListener('contextmenu', event => {
 if (isTouch() || event.defaultPrevented || !$('#modal').hidden) return;
 const target = event.target;
 if (!target.closest || target.closest('input, textarea, select, .ctxmenu, .tinput')) return;
 // Kontextmenü-Taste der Tastatur: kein Mauszeiger, das Menü kommt unter das Element
 const at = event.clientX || event.clientY ? { x: event.clientX, y: event.clientY } : null;
 const item = target.closest('#acc .titem:not(.editing)');
 if (item) {
  const task = getTask(item.dataset.id);
  if (!task) return;
  event.preventDefault();
  openContextMenu(todoContextMenuHtml(task, !!item.closest('.hc')), 'To-Do', item.querySelector('.t') || item, at);
  return;
 }
 const cardEl = target.closest('#acc .card.tc:not(.hc)');
 if (cardEl && isCard(getTask(cardEl.dataset.id))) {
  event.preventDefault();
  openContextMenu(cardMenuItemsHtml(getTask(cardEl.dataset.id)), 'Karte', cardEl, at);
  return;
 }
 const colHead = target.closest('#acc .cat .col > .colhead');
 if (colHead) {
  const section = colHead.closest('.cat');
  const bereich = getBereich(section.dataset.cat);
  const kategorie = bereich && bereich.subs.find(k => k.id === colHead.closest('.col').dataset.area);
  if (!kategorie) return;
  event.preventDefault();
  openContextMenu(kategorieContextMenuHtml(bereich, kategorie), 'Kategorie', colHead, at);
  return;
 }
 const head = target.closest('#acc .cat.open > .cathead, #acc .catbar:not(.new)');
 if (head) {
  const bereich = getBereich(bereichIdOf(head));
  if (!bereich || !bereich.id) return;
  event.preventDefault();
  openContextMenu(bereichContextMenuHtml(bereich), 'Bereich', head, at);
 }
});
// Doppelklick auf den Namen im Bereichskopf = umbenennen (1.6.0, wie Doppeltipp am Handy). Spaltenkopf: secondTap im Klick-Listener
document.addEventListener('dblclick', event => {
 if (isNarrow() || isTouch() || !$('#modal').hidden || !event.target.closest) return;
 const name = event.target.closest('#acc .cat.open > .cathead .cname');
 if (name) {
  const id = bereichIdOf(name.closest('.cathead'));
  if (getBereich(id) && id) startBereichRename(id);
 }
});
// Tastenkürzel. Einzelne Buchstaben wirken nur, wenn gerade kein Textfeld aktiv ist.
const SHORTCUTS = [
 ['N', 'Neues To-Do (öffnet die Eingabe: Desktop-Übersicht rechts unten, sonst unten)'],
 ['P', '„Planungsmodus“ an oder aus'],
 ['S', 'Filter „Alles“ / „Nur Startklares“'],
 ['1 / 2', 'Übersicht / Tagesplan'],
 ['↑ ↓', 'Zum To-Do darüber / darunter'],
 ['Leertaste', 'Abhaken'],
 ['Enter oder F2', 'Bearbeiten'],
 ['Umschalt + Enter', '+ To-Do davor'],
 ['Strg + Enter', '+ To-Do danach'],
 ['Alt + Enter', '+ To-Do parallel'],
 ['T', 'Für heute an oder aus'],
 ['→ ←', 'Kette oder Liste auf- und zuklappen'],
 ['Alt + ↑ ↓', 'To-Do auf der Karte nach oben / unten'],
 ['Entf', 'Löschen (mit Rückgängig)'],
 ['Strg + Z', 'Rückgängig'],
 ['Kontextmenü-Taste', 'Menü des To-Dos (wie Rechtsklick)'],
 ['Esc', 'Menü, Popup oder Eingabe schließen'],
 ['?', 'Diese Übersicht']
];
async function shortcutsDialog() {
 await modal(`<h2>Tastenkürzel</h2><dl class="keys">${SHORTCUTS.map(([keys, what]) => `<dt>${keys}</dt><dd>${what}</dd>`).join('')}</dl>
`);
}
// Fokus nach dem Neuaufbau wieder auf das To-Do (oder, wenn es weg ist, auf das daneben) setzen
function focusTodoTitle(...ids) {
 setTimeout(() => {
  for (const id of ids) {
   const title = id && document.querySelector(`#acc .titem[data-id="${CSS.escape(id)}"] .t[data-act="rename"]`);
   if (title) { title.focus({ preventScroll: false }); return; }
  }
 }, 0);
}
// Tasten auf einem To-Do (sein Titel hat den Fokus). true = Taste wurde benutzt.
function todoKey(event, title) {
 const item = title.closest('.titem');
 const id = item.dataset.id;
 const task = getTask(id);
 if (!task) return false;
 const key = event.key;
 const all = [...document.querySelectorAll('#acc .titem .t[data-act="rename"]')];
 const index = all.indexOf(title);
 const neighbour = () => (all[index + 1] || all[index - 1])?.closest('.titem')?.dataset.id;
 const card = cardOf(task);
 const inHeute = !!item.closest('.hc');
 if ((key === 'ArrowDown' || key === 'ArrowUp') && event.altKey) {
  if (!card || inHeute) return false;
  const open = todosOf(card).filter(t => !t.done);
  const i = open.indexOf(task);
  const afterId = key === 'ArrowUp' ? (i >= 2 ? open[i - 2].id : '') : open[i + 1]?.id;
  if ((key === 'ArrowUp' && i <= 0) || (key === 'ArrowDown' && afterId === undefined)) return true;
  undoSnapshot = snapshot();
  moveTodo(id, card.id, afterId);
  save();
  render();
  toast('Verschoben.', true);
  focusTodoTitle(id);
  return true;
 }
 if (event.altKey || event.ctrlKey || event.metaKey) {
  if (key !== 'Enter') return false;
 }
 if (key === 'ArrowDown' || key === 'ArrowUp') {
  all[index + (key === 'ArrowDown' ? 1 : -1)]?.focus();
  return true;
 }
 if (key === ' ') {
  const next = neighbour();
  toggleDone(id);
  focusTodoTitle(id, next);
  return true;
 }
 if (key === 'Enter' && (event.shiftKey || event.ctrlKey || event.metaKey || event.altKey)) {
  if (!card || item.closest('.rnext')) return true;
  openTodoInsert(card.id, event.shiftKey ? 'before' : event.altKey ? 'parallel' : 'after', id);
  return true;
 }
 if (key === 't' || key === 'T') {
  const next = neighbour();
  toggleToday(id, item.querySelector('.today'));
  focusTodoTitle(id, next);
  return true;
 }
 if (key === 'Delete') {
  const next = neighbour();
  deleteWithUndo(id);
  focusTodoTitle(next);
  return true;
 }
 if (key === 'ArrowRight' || key === 'ArrowLeft') {
  const wantOpen = key === 'ArrowRight';
  const fold = item.querySelector(':scope > .trow .fcount');
  if (fold && fold.classList.contains('fopen') !== wantOpen) toggleFold(id);
  else if (isList(task) && !task.listClosed !== wantOpen) {
   task.listClosed = !wantOpen;
   if (!task.listClosed) delete task.listClosed;
   save();
   render();
  } else return true;
  focusTodoTitle(id);
  return true;
 }
 return false;
}
document.addEventListener('keydown', event => {
 if (!$('#modal').hidden || event.defaultPrevented || document.querySelector('.ctxmenu')) return;
 const target = event.target;
 if (target.matches && target.matches('input, textarea, select, [contenteditable="true"]')) return;
 const mod = event.ctrlKey || event.metaKey;
 if (mod && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'z') {
  if (undoSnapshot) { event.preventDefault(); undoLast(); }
  return;
 }
 const title = target.closest && target.closest('#acc .titem .t[data-act="rename"]');
 if (title && todoKey(event, title)) { event.preventDefault(); event.stopPropagation(); return; }
 if (mod || event.altKey) return;
 const pressView = view => document.querySelector(`.wrap>.switch [data-view="${view}"]`)?.click();
 switch (event.key) {
  case 'n': case 'N': {
   // 1.4.0, Desktop-Übersicht: öffnet die Eingaben des runden „+“-Knopfs
   if ($('#fab') && getComputedStyle($('#fab')).display !== 'none') { event.preventDefault(); setFabOpen(true); break; }
   const input = $('#qin');
   if (!input || !input.offsetParent) return;
   event.preventDefault();
   input.focus();
   break;
  }
  case 'p': case 'P': event.preventDefault(); setPlanen(!state.planen); break;
  case '1': event.preventDefault(); pressView('baum'); break;
  case '2': event.preventDefault(); pressView('heute'); break;
  case 's': case 'S':
   if (state.view === 'heute') return;
   event.preventDefault();
   setFilter(state.view === 'jetzt' ? 'baum' : 'jetzt');
   break;
  case '?': event.preventDefault(); shortcutsDialog(); break;
 }
});
// Name der Liste oben
$('#name').addEventListener('change', event => {
 state.name = event.target.value.trim() || 'Meine Liste';
 save();
 render();
});
$('#name').addEventListener('keydown', event => { if (event.key === 'Enter') event.target.blur(); });

/* ---------- Start: Daten laden, ggf. neuen Tag beginnen, anzeigen ---------- */
// version-d: Die Eingabetaste der Handy-Tastatur heißt überall gleich („Fertig“ bzw. Haken), nie „Senden“ oder
// „Öffnen“. Ein freies Wort wie „OK“ erlaubt der Browser nicht. Neue Felder bekommen es auch ohne eigenes Attribut.
const TEXT_FIELDS = 'input:not([type]),input[type=text],input[type=search],input[type=email],input[type=url],input[type=number],textarea';
function setDoneKeys(root) {
 if (!root.querySelectorAll) return;
 if (root.matches(TEXT_FIELDS)) root.setAttribute('enterkeyhint', 'done');
 root.querySelectorAll(TEXT_FIELDS).forEach(field => field.setAttribute('enterkeyhint', 'done'));
}
setDoneKeys(document.body);
new MutationObserver(changes => changes.forEach(change => change.addedNodes.forEach(setDoneKeys)))
 .observe(document.body, { childList: true, subtree: true });
applyTheme();
state = load();
resetBeforeBaseline();
const neuLink = takeNeuLink(); // 1.8.6: Kurzbefehl ?neu=<Bereich>
// 1.0.41: Am Handy lässt sich die Sammlung nicht mehr ausblenden. Wer sie dort ausgeblendet hatte, sieht sie wieder.
if (isNarrow()) {
 let shown = false;
 state.cats.forEach(b => (b.subs || []).forEach(k => { if (k.inbox && k.hidden) { k.hidden = false; shown = true; } }));
 if (shown) save();
}
const hadOpenToday = startNewDayIfNeeded();
render();
armExitGuard();
// Synchronisation (js/sync.js). Ohne Einrichtung passiert dort nichts, die App bleibt rein lokal.
// Gerade beschäftigt = Popup offen, es wird gezogen oder getippt. Dann wartet der Abgleich mit dem Anzeigen.
const isBusy = () => !$('#modal').hidden || !!activeDrag
 || !!(document.activeElement && document.activeElement.matches('input:not([type=checkbox]),textarea,select,[contenteditable]'));
PowerSync.init({
 format: FORMAT,
 getState: () => state,
 // Liste von einem anderen Gerät übernehmen
 applyState(next) {
  state = migrate(next);
  resetBeforeBaseline(); // Was das andere Gerät geplant hat, gilt so (nur eigene Änderungen danach planen mit)
  undoSnapshot = null; // „Rückgängig“ würde sonst die Änderungen vom anderen Gerät zurückdrehen
  if ($('#undo')) $('#toast').hidden = true;
  startNewDayIfNeeded();
  save();
  render();
 },
 isBusy, modal, buttonHtml, esc, exportData,
 toast: message => toast(message, false, true) // Hinweise der Synchronisation kommen auch am Handy
});
syncShortcuts();
if (neuLink !== null) openNeuFromLink(neuLink);
if (hadOpenToday) toast('Guten Morgen. Der Tagesplan ist wieder leer – Offenes steht weiter in der Übersicht.', false, true);
// Beim Zurückkehren zur App (z. B. am nächsten Morgen) prüfen, ob ein neuer Tag begonnen hat
document.addEventListener('visibilitychange', () => {
 if (document.visibilityState !== 'visible') return;
 if (startNewDayIfNeeded()) {
  render();
  toast('Neuer Tag. Der Tagesplan ist wieder leer.', false, true);
 } else if (repeatedOnNewDay) render();
});
// Offline-Betrieb und Updates: Der Service Worker legt alle Dateien der App lokal ab. Er greift nur über http(s), nicht bei file://.
// Updates: Beim Start und jedes Mal, wenn die App wieder in den Vordergrund kommt, fragt sie nach einer neuen Fassung.
// Ist eine da, lädt sich die App einmal neu. Die Liste bleibt dabei erhalten, denn sie liegt im localStorage
// und ist schon gespeichert (save() nach jeder Änderung). Ist gerade ein Popup offen (oder wird gezogen), wartet das Neuladen,
// bis die App das nächste Mal im Hintergrund ist, damit nichts Halbgetipptes verloren geht.
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
 const UPDATE_FLAG = 'powerliste-update-geladen';
 const hadController = !!navigator.serviceWorker.controller;
 let reloadPending = false;
 let reloading = false;
 const reloadNow = () => {
  if (reloading) return;
  reloading = true;
  // Ein gerade bearbeitetes Textfeld zuerst verlassen: Das speichert den Text (blur → save).
  try { document.activeElement?.blur?.(); } catch (e) {}
  try { sessionStorage.setItem(UPDATE_FLAG, '1'); } catch (e) {}
  location.reload();
 };
 navigator.serviceWorker.addEventListener('controllerchange', () => {
  if (!hadController) return; // allererste Installation: nichts neu zu laden
  if (isBusy()) reloadPending = true;
  else reloadNow();
 });
 document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && reloadPending) reloadNow();
 });
 // Zweiter Weg, unabhängig von der Versionsnummer: Eine installierte App am Handy bleibt oft im Hintergrund
 // „wach“ und lädt beim Öffnen nichts neu. Deshalb fragt sie beim Zurückkommen nur kurz (HEAD, ohne Inhalt) nach dem
 // Stand ihrer Dateien auf dem Server (ETag bzw. Datum). Hat sich eine Datei geändert, lädt sie sich einmal neu,
 // auch wenn jemand vergessen hat, VERSION zu erhöhen.
 const APP_FILES = ['./', 'css/app.css', 'js/store.js', 'js/sync.js', 'js/app.js'];
 const readFingerprint = () => Promise.all(APP_FILES.map(file =>
  fetch(file, { method: 'HEAD', cache: 'no-store' })
   .then(response => response.ok ? (response.headers.get('etag') || response.headers.get('last-modified') || '') : null)
   .catch(() => null)
 )).then(parts => parts.includes(null) ? null : parts.join('|'));
 let fingerprint = null;
 let lastCheck = 0;
 readFingerprint().then(value => { fingerprint = value; });
 const checkFiles = () => {
  if (reloading || Date.now() - lastCheck < 20000) return;
  lastCheck = Date.now();
  readFingerprint().then(value => {
   if (!value) return; // kein Netz: nichts tun
   if (!fingerprint) { fingerprint = value; return; }
   if (value === fingerprint) return;
   if (isBusy()) reloadPending = true;
   else reloadNow();
  });
 };
 navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(registration => {
  document.addEventListener('visibilitychange', () => {
   if (document.visibilityState === 'visible') registration.update().catch(() => {});
  });
 }).catch(() => {});
 document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') checkFiles();
 });
 window.addEventListener('focus', checkFiles);
 window.addEventListener('pageshow', event => { if (event.persisted) checkFiles(); });
 try {
  if (sessionStorage.getItem(UPDATE_FLAG)) {
   sessionStorage.removeItem(UPDATE_FLAG);
   if (!hadOpenToday) toast(`Neue Version ${APP_VERSION} geladen. Deine Liste ist unverändert.`, false, true);
  }
 } catch (e) {}
 // Den Browser bitten, die gespeicherte Liste nicht bei Platzmangel von selbst zu löschen.
 navigator.storage?.persist?.().catch(() => {});
}
}
