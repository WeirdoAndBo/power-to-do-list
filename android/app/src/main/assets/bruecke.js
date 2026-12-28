/* Brücke zwischen der Web-App und der Android-App. Läuft nur in der Android-App (MainActivity lädt sie vor der Seite),
   die Web-App selbst bleibt unverändert. Sie macht drei Dinge:
   1. Nach jedem Speichern eine kleine Kopie des Tagesplans an das Widget geben (nur auf dem Handy, nichts geht ins Netz).
   2. „Sicherung speichern“: Die Web-Ansicht kann Dateien nicht selbst ablegen, das übernimmt Android.
   3. „App verlassen?“ mit Ja schließt die App.
   Benutzte Namen aus js/: state, allTasks, dayPlanOrder, shownDayOf … tests/faelle/android-widget.js prüft, dass es sie noch gibt. */
(() => {
 const android = window.PowerAndroid;
 if (!android) return;
 const send = message => android.postMessage(JSON.stringify(message));
 const DAYS = 7;       // so viele Tage im Voraus, damit das Widget auch stimmt, wenn die App länger zu war
 const MAX_ITEMS = 50; // je Tag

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
 function item(task) {
  const color = String(colorOf(task));
  return {
   t: String(shownTitle(task)).slice(0, 200),
   c: /^#[0-9a-f]{6}/i.test(color) ? color.slice(0, 7) : '', // leer = grau
   w: isWaiting(task)
  };
 }
 function snapshotForWidget() {
  const days = {};
  for (let i = 0; i < DAYS; i++) {
   const day = dayKeyOf(planDate(i));
   days[day] = dayPlanOrder(tasksOn(day, i).map(t => [t, false])).slice(0, MAX_ITEMS).map(([t]) => item(t));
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
