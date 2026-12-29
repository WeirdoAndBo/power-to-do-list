/* Brücke zwischen der Web-App und der Android-App. Läuft nur in der Android-App (MainActivity lädt sie vor der Seite),
   die Web-App selbst bleibt unverändert. Sie macht vier Dinge:
   1. Nach jedem Speichern eine kleine Kopie des Tagesplans an das Widget geben (nur auf dem Handy, nichts geht ins Netz).
   2. „Sicherung speichern“: Die Web-Ansicht kann Dateien nicht selbst ablegen, das übernimmt Android.
   3. „App verlassen?“ mit Ja schließt die App.
   4. Im Widget Abgehaktes in die Liste übernehmen. Das macht immer die App selbst (toggleDone), die Brücke schreibt nie
      in den Speicher. So laufen Ketten, Wiederholungen und Synchronisation wie beim Abhaken in der App.
   Benutzte Namen aus js/: state, allTasks, dayPlanOrder, shownDayOf … tests/faelle/android-widget.js prüft, dass es sie noch gibt. */
(() => {
 const android = window.PowerAndroid;
 if (!android) return;
 const send = message => android.postMessage(JSON.stringify(message));
 const DAYS = 7;       // so viele Tage im Voraus, damit das Widget auch stimmt, wenn die App länger zu war
 const MAX_ITEMS = 50; // je Tag
 const MAX_DONE = 10;  // Erledigtes unter den offenen

 // Bliebe ein heute geplantes To-Do auch am Tag um `time` noch stehen? (Übertragen oder noch nicht geleert)
 function staysUntil(task, time) {
  const moment = carryOver() ? carryClearMoment(time) : lastClearMoment(time);
  return !moment || moment <= Date.now() || (task.todayDay || '') >= firstDayKept(moment);
 }
 function tasksOn(day, offset) {
  const today = todayKey();
  const open = allTasks().filter(t => t.today && !t.done);
  if (day === today) return open.filter(t => shownDayOf(t) === today);
  const time = planDate(offset).getTime();
  const picked = new Set(open.filter(t => shownDayOf(t) === day || (shownDayOf(t) < day && staysUntil(t, time))));
  // Kommende Wiederholungen, auch die To-Dos ganzer Themenkarten
  const due = t => isRepeating(t) && isRepeatOn(t, day);
  allTasks().filter(due).forEach(t => picked.add(t));
  allCards().filter(due).forEach(card => openTodosOf(card).forEach(t => picked.add(t)));
  return [...picked];
 }
 // Heute schon Erledigtes, damit man es im Widget auch wieder öffnen kann
 const doneToday = () => allTasks().filter(t => t.today && t.done && t.doneAt >= dayStart())
  .sort((a, b) => b.doneAt - a.doneAt).slice(0, MAX_DONE);
 function item(task, today) {
  const color = String(colorOf(task));
  return {
   i: task.id,
   d: today && task.done,
   r: isRepeating(task),
   s: isLocked(task), // vor dem Freischaltdatum lässt es sich nicht abhaken
   t: String(shownTitle(task)).slice(0, 200),
   c: /^#[0-9a-f]{6}/i.test(color) ? color.slice(0, 7) : '', // leer = grau
   w: isWaiting(task)
  };
 }
 function snapshotForWidget() {
  const days = {};
  for (let i = 0; i < DAYS; i++) {
   const day = dayKeyOf(planDate(i));
   days[day] = dayPlanOrder(tasksOn(day, i).map(t => [t, false])).slice(0, MAX_ITEMS).map(([t]) => item(t, i === 0));
   if (i === 0) days[day].push(...doneToday().map(t => item(t, true)));
  }
  return { art: 'tagesplan', wechsel: dayShiftHours(), tage: days };
 }

 let timer = null;
 let last = '';
 function update() {
  clearTimeout(timer);
  timer = null;
  try {
   const message = snapshotForWidget();
   const text = JSON.stringify(message);
   if (text === last) return;
   last = text;
   send(message);
  } catch (e) { console.error('Widget:', e); }
 }
 const updateSoon = () => { clearTimeout(timer); timer = setTimeout(update, 300); };

 /* ---------- Im Widget abhaken ----------
    Android schickt immer die ganze Liste dessen, was noch nicht übernommen ist: [{ id, fertig, tag, zeit }], tag = Tag, an
    dem getippt wurde. Erst danach meldet die Brücke zurück, was erledigt ist. Geht dazwischen etwas schief, kommt die
    Liste beim nächsten Öffnen noch einmal. */
 const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
 let taps = [];
 let applying = false;
 async function applyTap({ id, fertig, tag, zeit }) {
  const task = getTask(id);
  const today = todayKey();
  if (!task || isCard(task) || !!task.done === fertig) return;
  if (!fertig) {
   if (tag !== today) return;
   // Nur im Tagesplan lässt sich Wiederholtes wieder öffnen (looksOpen)
   const view = state.view;
   state.view = 'heute';
   try { toggleDone(id); } finally { state.view = view; }
   save();
   render();
   return;
  }
  // An einem früheren Tag abgehakt und heute schon wieder dran: Das heutige bleibt offen
  if (tag < today && isRepeating(task) && (lastRepDayOnOrBefore(task, today) || '') > tag) return;
  await toggleDone(id);
  if (tag >= today || !task.done) return;
  task.doneAt = zeit;
  if (task.repDone) task.repDone = tag;
  if (carryOver()) Object.assign(task, { today: false, todayDay: null });
  save();
  render();
 }
 async function applyTaps() {
  if (applying) return;
  applying = true;
  try {
   while (taps.length) {
    // Erst holen, was andere Geräte geändert haben. Sonst ginge deren neuerer Stand desselben To-Dos verloren.
    if (PowerSync.status.connected && navigator.onLine) await Promise.race([PowerSync.run(), pause(8000)]);
    while (isBusy()) await pause(500);
    startNewDayIfNeeded();
    const tap = taps.shift();
    if (!tap) break;
    await applyTap(tap);
    update();
    send({ art: 'uebernommen', id: tap.id, zeit: tap.zeit });
   }
  } catch (e) { console.error('Abhaken im Widget:', e); } finally { applying = false; }
 }
 window.powerHaken = list => { taps = list; applyTaps(); };

 // Farbe von Status- und Navigationsleiste wie der Hintergrund der App (applyTheme setzt sie im meta-Tag)
 const sendColor = () => send({ art: 'farbe', farbe: document.querySelector('meta[name=theme-color]')?.content || '' });

 function start() {
  const write = PowerStore.write;
  PowerStore.write = (...args) => { write(...args); updateSoon(); };
  document.addEventListener('visibilitychange', update);
  const meta = document.querySelector('meta[name=theme-color]');
  if (meta) new MutationObserver(sendColor).observe(meta, { attributes: true });
  sendColor();
  update();
  send({ art: 'bereit' });
 }
 if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
 else start();

 document.addEventListener('click', async event => {
  const link = event.target.closest?.('a[download][href^="blob:"]');
  if (!link) return;
  event.preventDefault();
  const name = link.download;
  const text = await (await fetch(link.href)).text();
  send({ art: 'datei', name, text });
 }, true);

 // „base“ ist der unterste Verlaufseintrag der App (js/app/08-popups.js). Von dort geht es nur noch hinaus.
 const back = history.back.bind(history);
 history.back = () => { if (history.state?.powerliste === 'base') send({ art: 'verlassen' }); else back(); };
 // Ohne eigene Verlaufseinträge (Geräte mit Maus) schließt die App das Fenster stattdessen so
 window.close = () => send({ art: 'verlassen' });
})();
