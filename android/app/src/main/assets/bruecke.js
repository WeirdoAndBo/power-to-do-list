/* Brücke zwischen der Web-App und der Android-App. Läuft nur in der Android-App (MainActivity lädt sie vor der Seite),
   die Web-App selbst bleibt unverändert. Sie macht sechs Dinge:
   1. Nach jedem Speichern eine kleine Kopie des Tagesplans an das Widget geben (nur auf dem Handy, nichts geht ins Netz).
   2. „Sicherung speichern“: Die Web-Ansicht kann Dateien nicht selbst ablegen, das übernimmt Android.
   3. „App verlassen?“ mit Ja schließt die App.
   4. Im Widget Abgehaktes in die Liste übernehmen. Das macht immer die App selbst (toggleDone), die Brücke schreibt nie
      in den Speicher. So laufen Ketten, Wiederholungen und Synchronisation wie beim Abhaken in der App.
   5. In den Widgets Eingetragenes übernehmen, ebenso über die App selbst (enterEntry).
   6. Den Tagesplan oder ein To-Do an seinem Ort in der Übersicht zeigen, wenn man im Widget darauf tippt.
   Benutzte Namen aus js/: state, heuteViewHtml, foldOpen, toggleDone … tests/faelle/android-widget.js prüft, dass es sie noch gibt. */
(() => {
 const android = window.PowerAndroid;
 if (!android) return;
 const send = message => android.postMessage(JSON.stringify(message));
 const DAYS = 7;       // so viele Tage im Voraus, damit das Widget auch stimmt, wenn die App länger zu war
 const MAX_CARDS = 50; // je Tag
 const MAX_DONE = 20;

 // Bliebe ein heute geplantes To-Do auch am Tag um `time` noch stehen? (Übertragen oder noch nicht geleert)
 function staysUntil(task, time) {
  if (staysCarried(task)) return true;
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
 /* ---------- Karten wie im Tagesplan ----------
    Ein Tag = { karten, fertig }. karten = von oben nach unten entweder eine Karte { c: Farbe, z: Zeilen } (k: ihre ID,
    wenn eine ganze Themenkarte eingeplant ist, dann gilt der Planungsschalter für alle) oder ein
    Abschnitt { h: Text } oder ein Pausenbalken { p: Text, c: Farbe }. fertig = heute Erledigtes. */
 const hex = color => /^#[0-9a-f]{6}/i.test(color) ? String(color).slice(0, 7) : ''; // leer = grau
 function row(task, o = {}) {
  return {
   i: task.id,
   t: String(shownTitle(task)).slice(0, 200),
   u: o.label || '',              // klein darunter: Ziel der Kette, Themenkarte, Freischaltdatum
   c: hex(colorOf(task)),
   a: isRepeating(task) ? 'wdh' : isList(task) ? 'liste' : hasDue(task) ? 'zeit' : '', // Form des Kreises
   v: !!task.important,
   r: isRepeating(task),
   s: isLocked(task),             // vor dem Freischaltdatum lässt es sich nicht abhaken
   w: isWaiting(task),            // ausgegraut
   n: openNeeds(task),            // darauf wartet es noch
   f: o.followers || []           // eingeklappt darunter
  };
 }
 const headBlock = h => h.pause ? { p: h.t || '', c: hex(pauseColor()) } : { h: h.t || 'Abschnitt' };

 // Heute: genau das, was die App selbst als Tagesplan zeichnet (heuteViewHtml), nur gelesen statt angezeigt
 function readPlan(today) {
  const box = document.createElement('template');
  box.innerHTML = heuteViewHtml();
  const list = box.content.querySelector(`.dcol[data-day="${today}"] .dcards`) || box.content.querySelector('#daylist');
  return [...list.children].filter(el => el.dataset.id).map(el => {
   const id = el.dataset.id;
   const head = getDayHead(id);
   const rows = head ? [] : [...el.querySelectorAll('.titem[data-id]')].filter(item => getTask(item.dataset.id));
   return { id, head, pack: el.classList.contains('pack'), day: head ? head.day : shownDayOf(getTask(id)), rows };
  }).filter(block => block.day === today);
 }
 function cardsToday() {
  const today = todayKey();
  const view = state.view;
  const wasOpen = [...foldOpen];
  let closed, open;
  state.view = 'heute';
  try {
   foldOpen.clear();
   closed = readPlan(today);
   allTasks().forEach(t => foldOpen.add(t.id));
   open = readPlan(today);
  } finally {
   foldOpen.clear();
   wasOpen.forEach(id => foldOpen.add(id));
   state.view = view;
  }
  const all = new Map(open.map(block => [block.id, block.rows]));
  return closed.map(block => {
   if (block.head) return headBlock(block.head);
   const label = item => [...item.querySelector('.ttext').children].filter(el => el.tagName !== 'H3').map(el => el.textContent.trim()).join(' · ');
   const rows = new Map();
   const folds = [];
   block.rows.forEach(item => {
    const task = getTask(item.dataset.id);
    if (rows.has(task.id)) return;
    rows.set(task.id, row(task, { label: label(item) }));
    if (item.querySelector('.fcount')) folds.push(rows.get(task.id));
   });
   // Was erst aufgeklappt dasteht, hängt am nächsten aufklappbaren To-Do darüber (sonst am ersten)
   const seen = new Set(rows.keys());
   let anchor = folds[0];
   (all.get(block.id) || []).forEach(item => {
    const id = item.dataset.id;
    if (folds.includes(rows.get(id))) anchor = rows.get(id);
    if (seen.has(id) || !anchor) return;
    seen.add(id);
    anchor.f.push(row(getTask(id), { label: label(item) }));
   });
   return { c: hex(colorOf(getTask(block.id))), z: [...rows.values()], ...(block.pack ? { k: block.id } : {}) };
  }).filter(block => !block.z || block.z.length);
 }
 // Die nächsten Tage, falls die App bis dahin zu bleibt: To-Dos derselben Karte zusammen, Wartendes eingeklappt
 function cardsOn(day, offset) {
  const heads = shownDayHeads().filter(h => h.day === day).map(dayHeadEntry);
  const plan = dayPlanOrder([...tasksOn(day, offset), ...heads].map(x => [x, false])).map(([x]) => x);
  const cards = new Map();
  const blocks = [];
  plan.forEach(x => {
   if (x.head) { blocks.push(headBlock(x.head)); return; }
   if (!cards.has(x.in)) { cards.set(x.in, []); blocks.push(cards.get(x.in)); }
   cards.get(x.in).push(x);
  });
  return blocks.map(block => {
   if (!Array.isArray(block)) return block;
   const { followers } = visibleTodos(block, true);
   return { c: hex(colorOf(block[0])), z: [...followers].map(([id, after]) => row(getTask(id), { followers: after.map(t => row(t)) })) };
  });
 }
 const doneToday = () => allTasks().filter(t => t.today && t.done && t.doneAt >= dayStart())
  .sort((a, b) => b.doneAt - a.doneAt).slice(0, MAX_DONE).map(t => row(t));
 function snapshotForWidget() {
  const days = {};
  for (let i = 0; i < DAYS; i++) {
   const day = dayKeyOf(planDate(i));
   days[day] = { karten: (i ? cardsOn(day, i) : cardsToday()).slice(0, MAX_CARDS), fertig: i ? [] : doneToday() };
  }
  return {
   art: 'tagesplan', wechsel: dayShiftHours(), tage: days,
   // Für das Plus-Widget: eine Eingabezeile je Bereich, wie beim runden „+“ am Computer
   bereiche: state.cats.map(c => ({ i: c.id, n: c.name, c: hex(c.color) }))
  };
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
   if (!looksOpen(task)) { toggleDone(id); return; }
   // Wiederholtes lässt sich nur im Tagesplan wieder öffnen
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
 /* In den Widgets Eingetragenes: { nr, cat, text, wahl, heute, zeit }. Trägt genauso ein wie die Zeilen am runden „+“ (fabAdd), also in
    die Sammlung des Bereichs, mit derselben Wahl von Art, Wiederholung und Datum (entryChoice). heute = vom „+“ am
    Widget „Heute“: steht außerdem im Tagesplan, wie bei der Eingabe dort (quickAdd). */
 const entered = new Set(); // Android schickt die Liste mehrmals. Eingetragen wird jedes nur einmal.
 function applyEntry({ nr, cat, text, wahl, heute }) {
  if (entered.has(nr)) return;
  entered.add(nr);
  const bereich = state.cats.find(c => c.id === cat) || state.cats[0];
  const area = eingangOf(bereich);
  const input = document.createElement('input');
  input.className = 'fabin';
  Object.assign(input.dataset, { cat: bereich.id, area });
  input.value = text;
  if (heute && enterDayHead(input, todayKey())) return;
  const mine = entryChoice; // Was man gerade in der App gewählt hat, bleibt gewählt
  entryChoice = wahl ? { ...wahl, key: entryKeyOf(input) } : null;
  try { enterEntry(input, { cat: bereich.id, area, ...(heute ? { today: true, todayDay: todayKey() } : {}) }); } finally { entryChoice = mine; syncKindButtons(); }
 }
 // Im Widget „Heute“ mit dem Planungsschalter aus dem Tag Genommenes: { id, tag, zeit }, id = To-Do oder Themenkarte
 let removals = [];
 function applyRemoval({ id, tag }) {
  const task = getTask(id);
  const today = todayKey();
  if (!task || task.done || !task.today || shownDayOf(task) !== today) return;
  if (tag < today && isRepeating(task)) return; // galt nur für den Tag damals
  toggleToday(id, null, today);
 }
 let entries = [];
 async function applyAll() {
  if (applying) return;
  applying = true;
  try {
   while (taps.length || entries.length || removals.length) {
    // Erst holen, was andere Geräte geändert haben. Sonst ginge deren neuerer Stand desselben To-Dos verloren.
    if (PowerSync.status.connected && navigator.onLine) await Promise.race([PowerSync.run(), pause(8000)]);
    while (isBusy()) await pause(500);
    startNewDayIfNeeded();
    const entry = entries.shift();
    if (entry) {
     applyEntry(entry);
     update(); // erst der neue Stand, dann die Bestätigung: So verschwindet es im Widget nicht kurz
     send({ art: 'eingetragen', nr: entry.nr });
     continue;
    }
    const removal = removals.shift();
    if (removal) {
     applyRemoval(removal);
     update();
     send({ art: 'herausgenommen', id: removal.id, zeit: removal.zeit });
     continue;
    }
    const tap = taps.shift();
    if (!tap) break;
    await applyTap(tap);
    update();
    send({ art: 'uebernommen', id: tap.id, zeit: tap.zeit });
   }
  } catch (e) { console.error('Widget übernehmen:', e); } finally { applying = false; }
 }
 window.powerHaken = list => { taps = [...list]; applyAll(); };
 window.powerPlanung = list => { removals = [...list]; applyAll(); };
 window.powerEintraege = list => { entries = list.filter(entry => !entered.has(entry.nr)); applyAll(); };

 /* ---------- Vom Widget an eine Stelle in der App springen ---------- */
 function showTodo(task) {
  const [cat, area] = placeOf(task).split('|');
  const bereich = visibleBereiche().find(b => b.id === cat);
  // Der Filter „Nur Startklares“ blendet Wartendes aus
  if (state.machbar && isWaiting(task)) state.machbar = false;
  state.view = state.machbar ? 'jetzt' : 'baum';
  if (isNarrow()) state.openCat = cat;
  else makePrimaryBereich(cat);
  if (bereich.subs.find(k => k.id === area)?.hidden) peekedColumns.add(area); // ausgeblendete Spalte kurz zeigen
  // Wartet es eingeklappt unter einem anderen, dessen Kette aufklappen
  if (isWaiting(task) && cardOf(task)) todosOf(cardOf(task)).forEach(t => foldOpen.add(t.id));
  currentColumn = Math.max(0, columnsOf(bereich).findIndex(k => k.id === area));
  save();
  render();
  const shown = () => [...document.querySelectorAll(`#acc .titem:not(.mirror)[data-id="${CSS.escape(task.id)}"]`)].find(e => e.offsetParent);
  const go = () => {
   goToColumn(currentColumn);
   const cols = $('#cols');
   const column = cols?.children[currentColumn];
   if (column) cols.scrollTo({ left: column.offsetLeft - cols.offsetLeft, behavior: 'instant' });
   const el = shown();
   showEntry(task);
   el?.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
   return el;
  };
  go();
  // Spalten werden erst nach dem Zeichnen richtig breit (wie in openNeuFromLink)
  setTimeout(() => {
   go()?.animate([{ background: 'color-mix(in srgb,var(--c) 28%,transparent)', borderRadius: '12px' }, { background: 'transparent', borderRadius: '12px' }], { duration: 1600, easing: 'ease-out' });
  }, 150);
 }
 // id = To-Do, leer = Tagesplan. Ein offenes Popup oder der Fokusmodus bleiben, wie sie sind.
 window.powerZeigen = id => {
  if (!$('#modal').hidden || fokusOpen()) return;
  document.activeElement?.blur?.();
  const task = id && getTask(id);
  if (task && !isCard(task)) { showTodo(task); return; }
  state.view = 'heute';
  save();
  render();
  document.querySelector('.dcol.dnow')?.scrollIntoView({ block: 'nearest', inline: 'start', behavior: 'instant' });
 };

 // Farbe von Status- und Navigationsleiste wie der Hintergrund der App (applyTheme setzt sie im meta-Tag)
 const sendColor = () => send({ art: 'farbe', farbe: document.querySelector('meta[name=theme-color]')?.content || '' });

 function start() {
  const write = PowerStore.write;
  PowerStore.write = (...args) => { write(...args); updateSoon(); };
  document.addEventListener('visibilitychange', update);
  const meta = document.querySelector('meta[name=theme-color]');
  if (meta) new MutationObserver(sendColor).observe(meta, { attributes: true });
  sendColor();
  // „Nach Update suchen“ im Menü ⋯: sieht nach einer neuen APK (NeueVersion.java)
  const openMenu = window.openAppMenu;
  if (openMenu) window.openAppMenu = (...args) => {
   openMenu(...args);
   const about = document.querySelector('.ctxmenu.appmenu [data-act=about]');
   if (!about) return;
   about.insertAdjacentHTML('afterend', '<button role="menuitem">Nach Update suchen</button>');
   about.nextElementSibling.addEventListener('click', () => { closeKatMenu(); send({ art: 'update' }); });
  };
  // „Über diese App“ nennt auch die Version der Android-App
  const openAbout = window.aboutDialog;
  if (openAbout) window.aboutDialog = (...args) => {
   openAbout(...args);
   document.querySelector('#modal .about-version')
    ?.insertAdjacentHTML('afterend', `<span class="about-version">Android-App ${window.powerVersion}</span>`);
  };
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
