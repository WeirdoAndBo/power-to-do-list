// Meine Power-Liste, Teil 02: Wiederholte To-Dos: wann sie fällig sind und wie sie in den Tagesplan kommen.
// Alle Teile teilen sich einen Namensraum; die Reihenfolge steht in index.html (siehe DEVELOPING.md).
/* ---------- Wiederholte To-Dos ----------
   Optionales Feld task.rep (fehlt = einmaliges To-Do), wird wie alle Felder auf andere Geräte mitgenommen:
     rep = { days: [0 … 6]   Wochentage, an denen es dran ist (0 = Montag … 6 = Sonntag; alle sieben = täglich),
             from: 'JJJJ-MM-TT'  erster Tag (der Tag, an dem die Wiederholung eingestellt wurde),
             every: 2 | 3   optional: nur jeden 2. bzw. 3. Tag, ab from gezählt (dann sind alle sieben Wochentage gesetzt),
             interval: 'day' | 'week' | 'month' | 'year', step: 1 … 999   optional: alle step Tage, Wochen, Monate oder
                            Jahre, ab from gezählt. from ist dann der gewählte erste Termin (darf auch später oder früher
                            als heute sein), days enthält nur dessen Wochentag: Für ein Gerät mit einer App-Fassung, die
                            interval noch nicht kennt, ist das eine gültige wöchentliche Wiederholung. So löscht oder
                            ändert es nichts daran. Was sich ohne interval sagen lässt (täglich, jeden 2. oder 3. Tag,
                            jede Woche), wird weiter so gespeichert, siehe stepRep,
             nth: 1 … 4 | -1   optional, nur bei 'month': nicht am selben Datum, sondern am 1. bis 4. bzw. letzten (-1)
                            Wochentag des Monats, z. B. am 2. Sonntag. Welcher Wochentag, sagt from,
             end: 'never' | 'count' | 'date'   dauerhaft / für n Tage (ab from mitgezählt) / bis einschließlich until,
             n: Anzahl Tage (bei 'count'), until: 'JJJJ-MM-TT' (bei 'date') }
   task.repDone = Tag, an dem es zuletzt abgehakt wurde. Am nächsten fälligen Tag danach ist es wieder offen.
   task.repAuto = Tag, an dem es zuletzt von selbst in den Tagesplan kam. Das passiert einmal pro fälligem Tag;
                  wer es an dem Tag wieder herausnimmt, bekommt es erst am nächsten fälligen Tag wieder.
                  Ist „Übertragen“ an (carryOver) und war die App am fälligen Tag zu oder wartete es da noch, kommt es
                  stattdessen beim nächsten Mal auf heute (missed in applyRepeats). Fehlt das Feld (neu eingestellt),
                  zählt gestern: Was vor dem Einstellen fällig gewesen wäre, wird nicht nachgeholt.
   Beides erledigt applyRepeats() beim Öffnen, beim Zurückkehren zur App und nach dem Einstellen.
   Abhaken (toggleDone) nimmt ein wiederholtes To-Do nicht aus seiner Kette: Am nächsten fälligen Tag wartet, was
   danach kommt, wieder darauf. Bis dahin ist es nur im Tagesplan abgehakt („Heute geschafft“). In der Übersicht steht
   es weiter offen an seiner Stelle, nicht in „Erledigt“ (doneUntilNext, looksOpen); nur am letzten fälligen Tag einer
   begrenzten Wiederholung ist es beim Abhaken überall abgehakt und kommt nach „Erledigt“. Nach dem letzten Tag ist es ein ganz normales To-Do (bleibt so, wie es ist). */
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
// Frei gewählter Abstand (rep.interval, rep.step). null = keiner.
const REP_UNITS = { day: 'Tage', week: 'Wochen', month: 'Monate', year: 'Jahre' };
const REP_MAX_STEP = 999;
const repInterval = rep => typeof rep.interval === 'string' && Object.hasOwn(REP_UNITS, rep.interval)
 && Number.isInteger(rep.step) && rep.step > 0 && rep.step <= REP_MAX_STEP ? rep.interval : null;
const intervalDays = rep => rep.step * (rep.interval === 'day' ? 1 : rep.interval === 'week' ? 7 : 0);  // 0 = zählt nach Monaten
const intervalMonths = rep => rep.step * (rep.interval === 'year' ? 12 : 1);
const repNth = rep => rep.interval === 'month' && [1, 2, 3, 4, -1].includes(rep.nth) ? rep.nth : 0;  // 0 = am selben Datum
// Der wievielte seines Wochentags im Monat ist dieser Tag? { nth: 1 … 5, last: ist es der letzte? }
function weekdayInMonth(key) {
 const date = dateOfKey(key), day = date.getDate();
 return { nth: Math.ceil(day / 7), last: day + 7 > new Date(date.getFullYear(), date.getMonth() + 1, 0, 12).getDate() };
}
// Wiederholung „alle step unit, zum ersten Mal am from“
function stepRep(unit, step, from) {
 const rep = { days: [0, 1, 2, 3, 4, 5, 6], from, end: 'never' };
 if (unit === 'day' && step <= 3) return step === 1 ? rep : { ...rep, every: step };
 rep.days = [weekdayOfKey(from)];
 return unit === 'week' && step === 1 ? rep : { ...rep, interval: unit, step };
}
// Termin Nummer count (0 = from). Gibt es den Tag im Monat nicht (31., 29.2.), gilt der letzte Tag des Monats.
function intervalDay(rep, count) {
 const days = intervalDays(rep);
 if (days) return addDaysToKey(rep.from, count * days);
 const [year, month, day] = rep.from.split('-').map(Number);
 const first = new Date(year, month - 1 + count * intervalMonths(rep), 1, 12);
 const lastDay = new Date(first.getFullYear(), first.getMonth() + 1, 0, 12).getDate();
 const nth = repNth(rep), weekday = dateOfKey(rep.from).getDay();
 const inMonth = nth > 0 ? 1 + (weekday - first.getDay() + 7) % 7 + (nth - 1) * 7
  : nth < 0 ? lastDay - (first.getDay() + lastDay - 1 - weekday + 7) % 7 : Math.min(day, lastDay);
 return dayKeyOf(new Date(first.getFullYear(), first.getMonth(), inMonth, 12));
}
// Nummer des letzten Termins bis einschließlich key (-1 = noch keiner)
function intervalCount(rep, key) {
 if (key < rep.from) return -1;
 const days = intervalDays(rep);
 if (days) return Math.floor(daysBetweenKeys(rep.from, key) / days);
 const [year, month] = rep.from.split('-').map(Number), [toYear, toMonth] = key.split('-').map(Number);
 const count = Math.floor(((toYear - year) * 12 + toMonth - month) / intervalMonths(rep));
 return intervalDay(rep, count) > key ? count - 1 : count;
}
// Abstand in Tagen (1 = jeden Tag bzw. jede Woche an den gewählten Tagen, 2 = jeden zweiten Tag, 3 = jeden dritten)
const repEvery = rep => rep.every === 2 || rep.every === 3 ? rep.every : 1;
const daysBetweenKeys = (a, b) => Math.round((dateOfKey(b) - dateOfKey(a)) / 86400000);
function isDueOn(rep, key) {
 const last = repLastDay(rep);
 if (key < rep.from || (last && key > last)) return false;
 if (repInterval(rep)) return intervalDay(rep, intervalCount(rep, key)) === key;
 return rep.days.includes(weekdayOfKey(key))
  && daysBetweenKeys(rep.from, key) % repEvery(rep) === 0;
}
// Wiederholt sich das To-Do (noch)? Nach dem letzten Tag nicht mehr, außer es ist danach noch von Hand eingeplant
// (repExtra, z. B. die letzte Wiederholung auf einen Tag später verschoben).
// Auch Themenkarten können sich wiederholen (card.rep, gleiches Format)
function isRepeating(task) {
 if (!task || !validRep(task.rep) || inBibliothek(task)) return false;
 const last = repLastDay(task.rep), today = todayKey();
 return !last || today <= last || repExtraOf(task).some(day => day >= today);
}
// Nächster fälliger Tag nach key ('JJJJ-MM-TT'); null = keiner mehr, die Wiederholung endet vorher.
// Das Muster wiederholt sich spätestens nach 21 Tagen (Wochentage × jeder 2. oder 3. Tag).
function nextDueAfter(rep, key) {
 if (repInterval(rep)) {
  const day = intervalDay(rep, intervalCount(rep, key) + 1), end = repLastDay(rep);
  return end && day > end ? null : day;
 }
 const start = key < rep.from ? rep.from : addDaysToKey(key, 1);
 const last = repLastDay(rep);
 for (let ahead = 0; ahead < 21; ahead++) {
  const day = addDaysToKey(start, ahead);
  if (last && day > last) return null;
  if (isDueOn(rep, day)) return day;
 }
 return null;
}
/* Einzelne Tage von Hand ändern, ohne die Wiederholung (task.rep) anzufassen. An jedem anderen Tag gilt sie wie eingestellt.
   task.repExtra = Tage ('JJJJ-MM-TT'), an denen es zusätzlich dran ist: über die Tagesauswahl am Planungsschalter,
                   dorthin gezogen, oder weil es schon für einen späteren Tag im Tagesplan stand, als es heute fällig
                   wurde (applyRepeats). An diesen Tagen ist es dran wie an einem fälligen Tag: Es ist wieder offen, kommt
                   von selbst in den Tagesplan und steht vorher als kommende Wiederholung im Mehrtagesplan.
                   Vergangene Tage fallen wieder heraus.
   task.repSkip  = fällige Tage, an denen es diesmal ausfällt: Es kommt nicht in den Tagesplan und wird nicht wieder
                   offen, auch im Mehrtagesplan steht es dort nicht. Wieder einschalten geht über die Tagesauswahl am
                   Planungsschalter. Vergangene Tage bleiben noch REP_LOOKBACK Tage stehen, bei frei gewählten Abständen
                   (rep.interval) bis zum nächsten Termin, sonst gälte es nachträglich als fällig.
   Beide ändert nur setRepeatDay. */
const REP_LOOKBACK = 21;
function repExtraOf(task) {
 if (!Array.isArray(task.repExtra) || !validRep(task.rep)) return [];
 return task.repExtra.filter(day => DAY_KEY_PATTERN.test(day) && day >= task.rep.from).sort();
}
// Ist das To-Do an diesem Tag dran: laut Wiederholung oder zusätzlich von Hand eingeplant? (auch, wenn es ausfällt)
const isRepDay = (task, key) => isDueOn(task.rep, key) || repExtraOf(task).includes(key);
const isRepSkipped = (task, key) => (task.repSkip || []).includes(key);
// Nächster Tag nach key, an dem es wieder dran ist (Wiederholung oder zusätzlich eingeplant); null = keiner mehr
function nextRepDayAfter(task, key) {
 let next = nextDueAfter(task.rep, key);
 while (next && isRepSkipped(task, next)) next = nextDueAfter(task.rep, next);
 const extra = repExtraOf(task).find(day => day > key && !isRepSkipped(task, day)) || null;
 return !next ? extra : !extra || next < extra ? next : extra;
}
// Letzter Tag bis key, an dem es dran war (laut Wiederholung oder zusätzlich eingeplant); null = keiner
function lastRepDayOnOrBefore(task, key) {
 if (repInterval(task.rep)) {
  const end = repLastDay(task.rep);
  let count = intervalCount(task.rep, end && end < key ? end : key);
  while (count >= 0 && isRepSkipped(task, intervalDay(task.rep, count))) count--;
  const due = count >= 0 ? intervalDay(task.rep, count) : null;
  const extra = repExtraOf(task).filter(day => day <= key && !isRepSkipped(task, day)).pop() || null;
  return !due || (extra && extra > due) ? extra : due;
 }
 for (let back = 0; back < REP_LOOKBACK; back++) {
  const day = addDaysToKey(key, -back);
  if (day < task.rep.from) return null;
  if (isRepDay(task, day) && !isRepSkipped(task, day)) return day;
 }
 return null;
}
// Liste von Tagen am To-Do ergänzen oder kürzen (leer = Feld weg)
function setDayInList(task, field, day, on) {
 const days = new Set(Array.isArray(task[field]) ? task[field] : []);
 if (on) days.add(day); else days.delete(day);
 if (days.size) task[field] = [...days].sort(); else delete task[field];
}
// Steht ein wiederholtes To-Do an diesem Tag im Plan? Heute zählt nur, was wirklich im Tagesplan liegt, an späteren
// Tagen auch die kommende Wiederholung.
const isPlannedOn = (task, day) => !!task.today && shownDayOf(task) === day && (day === todayKey() || !task.done);
const isRepeatOn = (task, day) => isPlannedOn(task, day)
 || (day > todayKey() && isRepDay(task, day) && !isRepSkipped(task, day));
// Wiederholtes To-Do an einem einzelnen Tag nach heute ein- oder ausschalten
function setRepeatDay(task, day, on) {
 if (!on && isPlannedOn(task, day)) setToday(task.id, false);
 const due = isDueOn(task.rep, day);
 setDayInList(task, 'repExtra', day, on && !due);
 setDayInList(task, 'repSkip', day, !on && due);
 if (on) (cardOf(task) || task).backlog = task.backlog = false;
}
// Kommt es heute von Hand in den Tagesplan und steht dort schon für einen späteren Tag, bleibt es an dem Tag eingeplant
function keepLaterDay(task) {
 if (task.today && !task.done && shownDayOf(task) > todayKey()) setRepeatDay(task, shownDayOf(task), true);
}
// Ist es heute schon dran gewesen oder steht es noch im heutigen Tagesplan?
const hasRepeatToday = task => isPlannedOn(task, todayKey()) || (task.done && task.repDone === todayKey());
// Eine kommende Wiederholung (from, nach heute) auf einen anderen Tag verschieben, auch auf heute. Steht es dort schon,
// fällt nur from aus.
function moveRepeatDay(task, from, to) {
 if (to > todayKey()) setRepeatDay(task, to, true);
 else if (!hasRepeatToday(task)) {
  keepLaterDay(task);
  if (canReopenRepeatToday(task)) setRepeatOpenToday(task, true);
  setToday(task.id, true, todayKey());
 }
 setRepeatDay(task, from, false);
}
// Für heute von Hand eingeplant, obwohl es heute nicht dran ist und seit seinem letzten Tag abgehakt auf den nächsten
// wartet: Heute ist es dann zusätzlich dran, also wieder offen (wie an einem fälligen Tag). Wer es wieder aus dem
// Tagesplan nimmt, ohne es abgehakt zu haben, findet es wieder abgehakt (wartet auf den nächsten Tag).
const canReopenRepeatToday = task => isRepeating(task) && task.done && (task.repDone || '') < todayKey();
const wasReopenedToday = task => isRepeating(task) && !task.done && (!isRepDay(task, todayKey()) || isRepSkipped(task, todayKey()))
 && DAY_KEY_PATTERN.test(task.repDone || '') && task.repDone < todayKey()
 && task.repDone >= (lastRepDayOnOrBefore(task, todayKey()) || '');
function setRepeatOpenToday(task, open) {
 task.done = !open;
 // Wieder abgehakt: zählt für den Tag, an dem es zuletzt abgehakt wurde (nicht für „Heute geschafft“)
 task.doneAt = open ? null : dateOfKey(task.repDone).getTime();
}
// Abgehakt, kommt aber noch einmal wieder: bleibt abgehakt an seiner Stelle (meist „Regelmäßig“) stehen und kommt
// nicht nach „Erledigt“. Erst wer es am letzten fälligen Tag einer begrenzten Wiederholung abhakt, findet es in
// „Erledigt“ (dann gibt es keinen nächsten fälligen Tag mehr).
const doneUntilNext = task => !!task && task.done && isRepeating(task) && !!nextRepDayAfter(task, todayKey());
const isDaily = rep => rep.days.length === 7 && repEvery(rep) === 1;
// „Alle 2 Wochen am Di“, „Jeden Monat am 12.“, „Jeden Monat am 2. So“, „Alle 3 Monate am 12.“, „Jedes Jahr am 12.3.“, „Jeden 5. Tag“
function intervalText(rep) {
 const { interval, step } = rep, date = dateOfKey(rep.from);
 if (interval === 'day') return `Jeden ${step}. Tag`;
 const what = step > 1 ? `Alle ${step} ${REP_UNITS[interval]}` : { week: 'Jede Woche', month: 'Jeden Monat', year: 'Jedes Jahr' }[interval];
 const weekday = WEEKDAY_NAMES[weekdayOfKey(rep.from)], nth = repNth(rep);
 return `${what} am ${interval === 'week' ? weekday : nth ? `${nth < 0 ? 'letzten' : nth + '.'} ${weekday}` : `${date.getDate()}.${interval === 'year' ? `${date.getMonth() + 1}.` : ''}`}`;
}
// „Fr 18.12.“, in einem anderen Jahr „Fr 18.12.2027“
function repDateText(key) {
 const date = dateOfKey(key);
 return `${WEEKDAY_NAMES[weekdayOfKey(key)]} ${date.getDate()}.${date.getMonth() + 1}.${date.getFullYear() === planDate(0).getFullYear() ? '' : date.getFullYear()}`;
}
// Wie lange eine begrenzte Wiederholung noch geht: „noch 12 Tage“, heute und der letzte Tag mitgezählt ('' = dauerhaft)
function repLeftText(rep) {
 const last = repLastDay(rep);
 if (!last) return '';
 const left = daysBetweenKeys(todayKey(), last) + 1;
 return left < 1 ? 'beendet' : left === 1 ? 'nur noch heute' : `noch ${left} Tage`;
}
// „Täglich“, „Jeden 2. Tag“, „Jede Woche Mo, Do“, „Alle 2 Wochen Di“, „Jeden Monat am 12.“; mit long zusätzlich das
// Ende („, bis Fr 18.12.“)
function repText(rep, long = false) {
 const what = repInterval(rep) ? intervalText(rep)
  : repEvery(rep) > 1 ? `Jeden ${repEvery(rep)}. Tag` : isDaily(rep) ? 'Täglich'
  : `Jede Woche ${[...rep.days].sort().map(d => WEEKDAY_NAMES[d]).join(', ')}`;
 if (!long) return what;
 const last = repLastDay(rep);
 if (!last) return `${what}, dauerhaft`;
 return `${what}, bis ${repDateText(last)}`;
}
// Kurz für den Kopf einer Themenkarte: „täglich“, „montags“, „Di • Do • Sa“, „jeden 2. Tag“, „monatlich am 12.“
const WEEKDAY_ADVERBS = ['montags', 'dienstags', 'mittwochs', 'donnerstags', 'freitags', 'samstags', 'sonntags'];
function repDaysText(rep) {
 if (repInterval(rep)) return intervalText(rep).replace('Jeden Monat', 'monatlich').replace('Jedes Jahr', 'jährlich').replace(/^[AJ]/, c => c.toLowerCase());
 if (repEvery(rep) > 1) return `jeden ${repEvery(rep)}. Tag`;
 if (isDaily(rep)) return 'täglich';
 const days = [...rep.days].sort();
 return days.length === 1 ? WEEKDAY_ADVERBS[days[0]] : days.map(d => WEEKDAY_NAMES[d]).join(' • ');
}
// Öffnet wiederholte To-Dos am nächsten fälligen Tag wieder und legt sie an fälligen Tagen in den Tagesplan.
// Gibt true zurück, wenn sich etwas geändert hat (dann speichern und neu zeichnen).
// Wiederholte Themenkarten (card.rep) kommen danach dran: Am fälligen Tag ist die Karte wieder offen und
// steht mit allen ihren offenen To-Dos im Tagesplan (über den Schalter am Kopf, setToday). Die To-Dos darin sind
// normale To-Dos (einmal erledigt = erledigt) oder haben eine eigene Wiederholung (dann zuerst die To-Dos, damit
// die heute fälligen schon wieder offen sind, wenn die Karte sie mitnimmt).
// task.repOrder = { 'JJJJ-MM-TT': Zahl }: Platz, an den die kommende Wiederholung in der Mehrtagesplanung gezogen
// wurde (saveDayOrder). Kommt sie an dem Tag in den Tagesplan, steht sie dort (todayOrder). Vergangene Tage fallen heraus.
function applyRepeats() {
 const today = todayKey();
 // Abschnittssets zuerst: Wiederholtes, das sich einen Abschnitt gemerkt hat, bekommt so heute gleich seinen Platz
 let changed = applyHeadSets();
 [...allTasks(), ...allCards()].forEach(task => {
  if (task.rep === undefined) return;
  if (!validRep(task.rep)) { delete task.rep; changed = true; return; }
  const due = lastRepDayOnOrBefore(task, today);
  if (task.done && due && (task.repDone || '') < due) {
   task.done = false;
   task.doneAt = null;
   changed = true;
  }
  if (Array.isArray(task.repSkip)) {
   const lastTermin = repInterval(task.rep) && intervalCount(task.rep, today) >= 0 ? intervalDay(task.rep, intervalCount(task.rep, today)) : null;
   const keep = task.repSkip.filter(day => DAY_KEY_PATTERN.test(day) && (day > addDaysToKey(today, -REP_LOOKBACK) || day === lastTermin));
   if (keep.length !== task.repSkip.length) { changed = true; if (keep.length) task.repSkip = keep; else delete task.repSkip; }
  }
  // Feld aus früheren Versionen, wird nicht mehr gebraucht
  if (task.repMoved !== undefined) { delete task.repMoved; changed = true; }
  if (task.repExtra !== undefined) {
   const keep = Array.isArray(task.repExtra) ? task.repExtra.filter(day => DAY_KEY_PATTERN.test(day) && day >= today) : [];
   if (keep.length !== (Array.isArray(task.repExtra) ? task.repExtra.length : -1)) { changed = true; if (keep.length) task.repExtra = keep; else delete task.repExtra; }
  }
  // Platz für heute merken, bevor vergangene Tage (und heute) aus repOrder fallen
  const placed = task.repOrder && typeof task.repOrder === 'object' ? task.repOrder[today] : undefined;
  if (task.repOrder !== undefined) {
   const keep = task.repOrder && typeof task.repOrder === 'object'
    ? Object.entries(task.repOrder).filter(([day, n]) => DAY_KEY_PATTERN.test(day) && day > today && Number.isFinite(n)) : [];
   if (keep.length !== Object.keys(task.repOrder || {}).length || !keep.length) {
    changed = true;
    if (keep.length) task.repOrder = Object.fromEntries(keep); else delete task.repOrder;
   }
  }
  if (!task.repAuto) { task.repAuto = addDaysToKey(today, -1); changed = true; }
  // Wartet ein wiederholtes To-Do auf der Karte noch auf ein normales To-Do davor, bleibt es dort ausgegraut und
  // kommt nicht in den Tagesplan. Sobald alles davor erledigt ist, kommt es (noch am selben Tag) dazu.
  // Ebenso vor seinem Freischaltdatum.
  if (!isCard(task) && (repWaitsOnNormal(task) || isLocked(task))) return;
  // Übertragen: Sein letzter fälliger Tag ging vorbei, ohne dass es in den Tagesplan kam. Dann steht es ab heute dort.
  const missed = carryOver() && due && due < today && task.repAuto < due;
  if ((isRepDay(task, today) || (missed && !task.today)) && !task.done && task.repAuto !== today) {
   task.repAuto = today;
   if (isRepSkipped(task, today)) { changed = true; return; }
   // Stand es schon von Hand für einen späteren Tag im Plan, an dem die Wiederholung es nicht bringt, bleibt es
   // dort zusätzlich eingeplant und kommt heute trotzdem
   if (task.today && (task.todayDay || '') > today && !isDueOn(task.rep, task.todayDay)) setDayInList(task, 'repExtra', task.todayDay, true);
   // Wiederkommendes landet im Tagesplan an seinem alten Platz (todayOrder bleibt nach dem Leeren des Tages
   // gespeichert), nicht unten. Was neu dazukam, steht danach weiter unten.
   const place = task.today ? null : task.todayOrder;
   if (isCard(task)) setToday(task.id, true, today);
   else if (!task.today) setToday(task.id, true, today);
   else task.todayDay = today;
   // Von Hand in der Mehrtagesplanung gezogener Platz geht vor, sonst der alte Platz im Tagesplan
   if (Number.isFinite(placed)) placeInDay(task, placed);
   else if (place != null) placeInDay(task, place);
   changed = true;
  }
 });
 if (applyTimed()) changed = true;
 return changed;
}
// Gibt einem eben eingeplanten wiederholten To-Do (oder einer Themenkarte samt den To-Dos, die sie mitgenommen hat)
// den Platz, an den es vorher als kommende Wiederholung gezogen wurde.
function placeInDay(task, order) {
 task.todayOrder = order;
 if (isCard(task)) todosOf(task).forEach(t => { if (t.today && t.todayBy === task.id) t.todayOrder = order; });
}
/* ---------- Getimte To-Dos ----------
   Optionales Feld task.due = 'JJJJ-MM-TT' (fehlt = nicht getimt), geht auch an Themenkarten (card.due).
   Ein getimtes To-Do liegt in seiner Spalte im Abschnitt „Getimt“ (karte.zeit, siehe sortTimed), bis es erledigt ist.
   Sobald sein Tag im Planungszeitraum liegt, steht es von selbst in der Tagesspalte dieses Tages (bei „Nur heute“
   also am Tag selbst). Ist der Tag schon vorbei, ohne dass es eingeplant wurde, kommt es auf heute.
   task.dueAuto = Tag (= due), für den es schon von selbst eingeplant wurde. Wer es danach wieder herausnimmt,
   bekommt es nicht noch einmal. Wiederkehrend und getimt schließen sich aus (das zuletzt Eingestellte gilt). */
const hasDue = task => !!task && DAY_KEY_PATTERN.test(task.due || '') && !inBibliothek(task);
// Getimt und noch offen (nur dann liegt es im Abschnitt „Getimt“)
const isTimed = task => hasDue(task) && !task.done && !isRepeating(task);
// „Fr 18.12.“ (mit Jahr, wenn es nicht dieses Jahr ist); heute/morgen als Wort
function dueText(key) {
 const word = dayLabel(key);
 if (word === 'Heute' || word === 'Morgen') return word;
 return repDateText(key);
}
// Neues Datum setzen (null = nicht mehr getimt). War es für das alte Datum schon von selbst eingeplant,
// kommt es dort wieder heraus; applyTimed plant es dann für das neue Datum ein.
// Neu getimt kommt es erst einmal in den Abschnitt „Getimt“ (frei fällt weg), außer der Aufrufer lässt es auf seiner
// Karte (keepOnCard). Nur das Datum ändern lässt es dort,
// wo es von Hand hingezogen wurde.
function setDue(task, key) {
 const old = hasDue(task) ? task.due : null;
 const next = DAY_KEY_PATTERN.test(key || '') ? key : null;
 if (old === next) return false;
 if (old && task.dueAuto === old && task.today && !task.done) setToday(task.id, false);
 delete task.dueAuto;
 if (!old || !next) delete task.frei;
 if (next) {
  task.due = next;
  delete task.rep; delete task.repDone; delete task.repAuto; delete task.repSkip; delete task.repOrder; delete task.repExtra;
 } else delete task.due;
 return true;
}
function applyTimed() {
 const today = todayKey();
 const last = planWindow().at(-1);
 let changed = false;
 [...allTasks(), ...allCards()].forEach(task => {
  if (task.due === undefined || inBibliothek(task)) return;
  if (!hasDue(task)) { delete task.due; delete task.dueAuto; changed = true; return; }
  if (task.done || task.dueAuto === task.due || task.due > last || isRepeating(task)) return;
  task.dueAuto = task.due;
  changed = true;
  const day = task.due < today ? today : task.due;
  if (isCard(task)) setToday(task.id, true, day);
  else if (!task.today) setToday(task.id, true, day);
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
// Wiederholtes und Getimtes (sobald es für sein Datum eingeplant wurde) wird beim Übertragen auch am Ende des Zeitraums
// nicht geleert: Es wandert weiter, bis es abgehakt, neu getimt oder herausgenommen wird. Wiederholtes trifft dabei
// irgendwann auf seinen nächsten fälligen Tag und steht dann einfach für diesen da. Was damit in den Tagesplan
// mitgekommen ist (todayBy: das davor in der Kette, die To-Dos einer Themenkarte), bleibt ebenso.
const carriesOn = task => !!task && !task.done && (validRep(task.rep) || (hasDue(task) && task.dueAuto === task.due));
const staysCarried = task => carryOver() && !task.done && (carriesOn(task) || carriesOn(getTask(task.todayBy)));
// Ist seit der letzten Prüfung ein Zeitpunkt zum Leeren vorbeigekommen? Dann kommen alle To-Dos aus „Heute“,
// deren Tag vorbei ist. Gibt true zurück, wenn dabei noch offene To-Dos in „Heute“ lagen.
// Danach kommen wiederholte To-Dos, die heute dran sind, wieder (offen) in den Tagesplan (applyRepeats).
// repeatedOnNewDay = true, wenn sich dabei etwas geändert hat (dann neu zeichnen).
// before = Liste dieses Geräts vor einem Abgleich (nur aus applyState), siehe clearIncomingPast.
// Alles hier ändert die App von selbst, deshalb save(true): Abgehaktes von einem anderen Gerät geht vor.
let repeatedOnNewDay = false;
function startNewDayIfNeeded(before = null) {
 const hadOpenToday = clearPastDays();
 if (before) clearIncomingPast(before);
 repeatedOnNewDay = applyRepeats();
 if (repeatedOnNewDay) save(true);
 return hadOpenToday;
}
// Der Abgleich kann To-Dos bringen, die noch im Tagesplan eines vergangenen Tages stehen, weil das andere Gerät den
// Tageswechsel noch nicht erlebt hat. Dieses Gerät hat ihn schon hinter sich (clearCheck) und holt ihn für sie nach.
// Was hier schon vorher so im Tagesplan stand, bleibt unberührt.
function clearIncomingPast(before) {
 const now = Date.now(), today = todayKey(now);
 const moment = carryOver() ? carryClearMoment(now) : lastClearMoment(now);
 const keep = moment ? firstDayKept(moment) : '';
 Object.values(state.tasks).forEach(task => {
  const old = before.tasks[task.id];
  if (!task.today || (old && old.today && old.todayDay === task.todayDay)) return;
  const day = task.todayDay || '';
  if ((day < keep && !staysCarried(task)) || (carryOver() && task.done && day < today)) { task.today = false; task.todayDay = null; }
  else if (carryOver() && day < today) task.todayDay = today;
 });
}
// Erster Tag, der beim Leeren stehen bleibt. Bei „Wochentag 23:59 Uhr“ ist das der Folgetag.
function firstDayKept(moment) {
 if (heuteClear() !== 'weekly') return todayKey(moment);
 const next = new Date(moment);
 next.setHours(12, 0, 0, 0);
 next.setDate(next.getDate() + 1);
 return dayKeyOf(next);
}
function clearPastDays() {
 const now = Date.now();
 if (state.clearCheck === undefined) state.clearCheck = typeof state.day === 'number' ? state.day : now;
 const moment = carryOver() ? carryClearMoment(now) : lastClearMoment(now);
 state.day = dayStart();
 // Abschnitte gehören zu genau einem Tag
 dropPastDayHeads(todayKey(now));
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
   save(true);
   return false;
  }
  state.clearCheck = now;
  return false;
 }
 const keep = firstDayKept(moment);
 // Erst alle sammeln, dann leeren: Ob etwas bleibt, kann von einem anderen To-Do abhängen (todayBy)
 const past = Object.values(state.tasks).filter(task => task.today && (task.todayDay || '') < keep && !staysCarried(task));
 const hadOpenToday = past.some(task => !isCard(task) && !task.done);
 // auch der Planungsschalter am Kopf einer Karte
 past.forEach(task => { task.today = false; task.todayDay = null; });
 // Übertragen: Was danach noch von vergangenen Tagen übrig ist (in diesem Zeitraum), wandert auf heute
 if (carryOver()) {
  const today = todayKey(now);
  Object.values(state.tasks).filter(task => task.today && !task.done && (task.todayDay || '') < today).forEach(task => { task.todayDay = today; });
 }
 state.clearCheck = now;
 save(true);
 return hadOpenToday;
}
