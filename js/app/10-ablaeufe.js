// Desktop: offenes Textfeld im leeren Kopf. Enter (oder Feld verlassen) macht den Text zum Kartentitel,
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
function headInputKeys(event) {
 const input = event.target;
 if (!input.matches || !input.matches('.hin')) return;
 event.stopPropagation();
 if (event.key === 'Enter') { event.preventDefault(); if (!commitHeadInput(input)) input.blur(); }
 if (event.key === 'Escape') { event.preventDefault(); input.value = ''; input.blur(); }
}
document.addEventListener('focusout', event => {
 if (event.target.matches && event.target.matches('.hin') && event.target.value.trim()) setTimeout(() => commitHeadInput(event.target), 0);
});
// Einträge im Menü ⋯ einer Karte (auch beim Rechtsklick auf die Karte)
// wie das Akkordeon im Overlay der Themenkarte
function cardMenuItemsHtml(card) {
 const item = (act, label) => `<button role="menuitem" data-act="${act}" data-id="${card.id}">${label}</button>`;
 return (card.done ? '' : item('fokus', 'Fokus starten') + '<hr>') + item('tset', 'Einstellungen …') + item('tmark', 'Markierung setzen …') + item('trep', 'Wiederkehren einstellen …') + item('tdue', 'Getimt einstellen …')
  + `<hr><button role="menuitem" class="danger" data-act="carddel" data-id="${card.id}">Karte löschen</button>`;
}
// Kette hinter einem To-Do auf- oder zuklappen (Pfeil mit der Anzahl hinter dem Text)
function toggleFold(id) {
 if (foldOpen.has(id)) foldOpen.delete(id);
 else foldOpen.add(id);
 render();
}
// Abhaken oder wieder öffnen. kein Popup mehr danach. Das To-Do, das in der Kette darunter wartet,
// ist danach von selbst nicht mehr ausgegraut. Erledigte To-Dos verschwinden von der Karte nach „Erledigt“.
// mirrorEl = der gespiegelte To-Do (.mirror), auf dem abgehakt wurde. Er verschwindet mit dem Original.
async function toggleDone(id, mirrorEl = null) {
 const task = getTask(id);
 if (!task) return;
 // Wiederholtes, das für heute schon abgehakt ist, sieht in der Übersicht offen aus (looksOpen). Ein Tipp dort
 // ändert nichts, sagt nur, wann es wieder dran ist. Wieder öffnen geht im Tagesplan („Heute geschafft“).
 if (looksOpen(task)) { toast(`Heute schon erledigt. ${againText(task)}`, false, true); return; }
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
 // Ein wiederholtes To-Do, das noch wiederkommt, bleibt in den Spalten offen stehen (looksOpen) und gilt nur im
 // Tagesplan als erledigt. Dort wandert es wie alles nach „Heute geschafft“.
 const stays = isRepeating(task) && !!nextRepDayAfter(task, todayKey()) && state.view !== 'heute';
 if (els.length && state.anim && !stays) {
  els.forEach(el => {
   el.querySelector('.check')?.setAttribute('aria-checked', 'true');
   el.classList.add('leaving');
  });
  await new Promise(resolve => setTimeout(resolve, 320));
 }
 // Ein ausgegrautes To-Do (davor ist noch etwas offen) abhaken: Nur dieses To-Do fällt heraus,
 // die Kette drumherum bleibt bestehen (A → B → C, B abhaken = A → C, C bleibt gesperrt).
 passDayPosition(task);
 // Ein wiederholtes To-Do bleibt in seiner Kette (am nächsten fälligen Tag ist es wieder offen) und merkt
 // sich den Tag, an dem es abgehakt wurde (applyRepeats)
 if (isRepeating(task)) task.repDone = todayKey();
 else spliceOutOfChain(task);
 task.done = true;
 task.doneAt = Date.now();
 // Wartete ein wiederholtes To-Do nur noch darauf, kommt es jetzt in „Regelmäßig“ (save) und in den Tagesplan
 save();
 if (applyRepeats()) save();
 render();
 if (stays) toast(`Für heute erledigt. ${againText(task)}`, true, true);
}
// „Wieder morgen.“ / „Wieder Mo 21.12.“ (nächster fälliger Tag eines wiederholten To-Dos)
function againText(task) {
 const next = nextRepDayAfter(task, todayKey());
 if (!next) return '';
 const text = dueText(next);
 return `Wieder ${text === 'Morgen' ? 'morgen' : text}.`;
}
// Positionszahl im Tagesplan gehört der ganzen Kette. Wird ein geplantes To-Do abgehakt, übernimmt das
// nächste Glied seiner Kette (am selben Tag geplant, wartet direkt darauf) seinen Platz (todayOrder). So rückt in
// „1 → 2 → 3“ das nachfolgende Glied auf die 1, bevor die nächste Karte aufrückt.
function passDayPosition(task) {
 if (!task.today || task.todayOrder == null) return;
 const day = shownDayOf(task);
 allTasks().forEach(other => {
  // Wartet other noch auf einen anderen Zweig, bekommt es die Position erst von dem, der zuletzt fertig wird
  if (other !== task && other.today && !other.done && other.needs.includes(task.id) && shownDayOf(other) === day
   && !openNeeds(other).some(x => x !== task.id)) {
   other.todayOrder = task.todayOrder;
  }
 });
}
// Nimmt ein noch gesperrtes To-Do aus allen Ketten, bevor es abgehakt wird. Wer es brauchte, braucht danach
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
 // Neues To-Do ohne Zusammenhang (weißer Knopf unten, „Später einsortieren“) = Popup wie eine Karte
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
// task erst freischalten, wenn other erledigt ist. Steht other auf derselben Karte weiter unten,
// rutscht task unter das Ende von others Kette (parallel), damit die Reihenfolge oben → unten stimmt.
function unlockAfter(task, other) {
 if (!task.needs.includes(other.id)) task.needs.push(other.id);
 const card = cardOf(task);
 if (card && other.in === card.id && byOrd(other, task) > 0) {
  // task kommt unter das Ende von others Kette (wartet auf other, treeifyCard hängt es ans Ende)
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
// „Erledigt leeren“ unten im Kasten „Erledigt“ einer Spalte: löscht nach kurzer Frage alles Erledigte dieser
// Spalte (nur dieser Kategorie), mit „Rückgängig“ im Hinweis.
async function clearDone(bereichId, kategorieId) {
 const items = doneItemsIn(bereichId, kategorieId);
 if (!items.length) return;
 const n = items.length;
 const q = await modal(`<h2>Erledigt leeren?</h2><p>${n} erledigte${n === 1 ? 's' : ''} To-Do${pluralS(n)} ${n === 1 ? 'wird' : 'werden'} gelöscht. Gleich danach kannst du es noch rückgängig machen.</p>`
  + `<div class="btns">${buttonHtml('', 'Abbrechen', 'ghost')}${buttonHtml('yes', 'Leeren', 'pri')}</div>`, { ask: true });
 if (q.v !== 'yes') return;
 undoSnapshot = snapshot();
 items.forEach(task => deleteTask(task.id));
 save();
 render();
 toast(`${n} erledigte${n === 1 ? 's' : ''} To-Do${pluralS(n)} gelöscht.`, true);
}
// Löscht ein To-Do (die Kette schließt sich: A → B → C, B weg = A → C) oder eine ganze Karte
// mit allen ihren To-Dos. Verbindungen anderer To-Dos dorthin fallen weg.
function deleteTask(id) {
 const task = getTask(id);
 if (!task) return;
 const ids = new Set(isCard(task) ? [id, ...todosOf(task).map(t => t.id)] : [id]);
 if (!isCard(task)) { markLeaving(task); unhook(task); }
 ids.forEach(x => { delete state.tasks[x]; });
 allTasks().forEach(t => {
  t.needs = t.needs.filter(x => !ids.has(x));
  t.soft = t.soft.filter(x => !ids.has(x));
  if (ids.has(t.todayBy)) t.todayBy = null;
 });
}
// Bereich löschen, nach Sicherheitsfrage. Die To-Dos bleiben und stehen danach unter „Ohne Bereich“.
// Gibt true zurück, wenn gelöscht wurde.
const colorChoicesHtml = (currentColor, list = COLORS) => list.map((color, i) => `<label style="--c:${color}" aria-label="${list === PALE_COLORS ? 'Blasse ' : list === BRIGHT_COLORS ? 'Bunte ' : list === PASTEL_COLORS ? 'Pastell-' : ''}Farbe ${i + 1}">`
 + `<input type="radio" name="color" value="${color}"${currentColor === color ? ' checked' : ''}></label>`).join('');
// Bereich anlegen (ohne id) oder seine Einstellungen (mit id): Name und Farbe.
// Einstellungen gelten sofort (X schließt). Löschen steht im ⋯ des Bereichs (bereichMenuItemsHtml).
async function bereichDialog(id) {
 const bereich = id ? getBereich(id) : null;
 if (id && !bereich) return;
 if (bereich) { await bereichActions(id); return; }  // Einstellungen = Overlay des Bereichs
 const r = await modal(`<h2>Neuer Bereich</h2>
  <label class="lbl" for="b-name">Name</label><input class="field" id="b-name" name="name" placeholder="z. B. Freund*innen" aria-label="Name" autocomplete="off">
  <label class="lbl">Farbe</label><div class="swatches">${colorChoicesHtml(COLORS[state.cats.length % COLORS.length])}</div>
  <p class="ovsub">Blass</p><div class="swatches pale">${colorChoicesHtml('', PALE_COLORS)}</div>
  <p class="ovsub">Bunt</p><div class="swatches bright">${colorChoicesHtml('', BRIGHT_COLORS)}</div>
  <p class="ovsub">Pastell</p><div class="swatches pastel">${colorChoicesHtml('', PASTEL_COLORS)}</div>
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
/* ---------- Art eines To-Dos ----------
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
const KIND_FIELDS = ['rep', 'repDone', 'repAuto', 'repSkip', 'repOrder', 'repExtra', 'headPlace', 'headHand', 'due', 'dueAuto', 'important', 'today', 'todayDay', 'todayOrder', 'tags', 'note'];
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
// Themenkarte → einzelnes To-Do only: Der Kopf fällt weg, only bleibt allein auf der Karte. Alle anderen To-Dos (erledigte)
// kommen je auf eine eigene Karte am selben Ort.
function cardToSingle(card, only) {
 todosOf(card).filter(t => t !== only).forEach(t => {
  unhook(t);
  t.in = newCard({ cat: card.cat, area: card.area, backlog: !!card.backlog, prio: card.prio }).id;
  t.ord = 0;
 });
 // Wiederholung, Wichtig, Tagesplan der Karte gehen auf das To-Do, wenn es selbst keine eigenen hat.
 // Wiederholung und Datum schließen sich aus: Hat das To-Do eins davon, gilt nur das eigene.
 if (validRep(only.rep) || hasDue(only)) ['rep', 'repDone', 'repAuto', 'repSkip', 'repOrder', 'repExtra', 'headPlace', 'headHand', 'due', 'dueAuto'].forEach(key => { delete card[key]; });
 KIND_FIELDS.forEach(key => {
  if (card[key] !== undefined && card[key] !== null && card[key] !== false && (only[key] === undefined || only[key] === null || only[key] === false)) only[key] = card[key];
  delete card[key];
 });
 if (only.today && only.todayBy === card.id) only.todayBy = null;
 card.t = '';
 delete card.theme;
 delete card.closed;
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
 // Mit mehreren offenen To-Dos zerfällt die Karte in Einzel-To-Dos, jedes auf einer eigenen Karte direkt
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
  cardToSingle(task, only);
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
