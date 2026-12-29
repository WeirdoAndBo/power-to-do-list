// Meine Power-Liste, Teil 07: Eintragen und Bearbeiten: gemeinsamer Kern aller Eingabefelder (enterEntry), Menü am „+“, neue To-Dos auf Karten (openTodoInsert) und Text an Ort und Stelle bearbeiten (editInPlace).
// Alle Teile teilen sich einen Namensraum; die Reihenfolge steht in index.html (siehe DEVELOPING.md).
/* ---------- Gemeinsamer Kern aller Eingabefelder ----------
   Schnelleingabe, runder „+“-Knopf, Feld am Spaltenende und Feld unter einer Tagesspalte tragen alle über enterEntry
   ein. Jedes Feld sagt nur, wohin es geht (place); gleich ist überall:
   - leeres Feld: nichts eintragen, nur den Cursor hineinsetzen
   - Art (Einzel-To-Do, Liste, Themenkarte, Wiederholung) aus dem Menü am „+“ (createEntry)
   - Platz in der Spalte: unten, mit place.top oben (entryPrio)
   - Rückgängig möglich, dann speichern und neu anzeigen
   Fehlt die Kategorie, gilt der Eingangsort des Bereichs (eingangOf). Fragt ein Feld nach dem Bereich, dann über
   askBereich, und das gewählte Feld trägt danach mit diesem Bereich ein (enterWithBereich). */
// place = { cat, area, backlog, top, today, todayDay }. Gibt das neue To-Do, die neue Karte bzw. die neue
// Zwischenüberschrift zurück, null bei leerem Feld.
function enterEntry(input, place, asTheme = false) {
 const text = input.value.trim();
 if (!text) { input.focus({ preventScroll: true }); return null; }
 asTheme = asTheme || choiceKindOf(input) === 'theme';
 const cat = place.cat || '', area = place.area || '', backlog = !!place.backlog;
 undoSnapshot = snapshot();
 // „---Text“ wird kein To-Do, sondern eine Zwischenüberschrift der Spalte
 if (isDayHeadText(text) && !place.today) {
  takeEntryChoice(input);
  const head = addColHead(text, { cat, area, backlog, prio: entryPrio(cat, area, backlog, place.top) });
  input.value = '';
  typingSince = Date.now();
  save();
  render();
  return head;
 }
 const extra = { goal: true, cat: cat || null, area: area || null, backlog, prio: entryPrio(cat, area, backlog, place.top) };
 if (place.today) Object.assign(extra, { today: true, todayDay: place.todayDay, ...(place.top ? { todayOrder: firstTodayOrder(place.todayDay || planDefaultDay()) } : {}) });
 const task = createEntry(text, extra, asTheme, input);
 input.value = '';
 typingSince = Date.now();
 save();
 render();
 return task;
}
// Im Tagesplan: Ein Eintrag, der mit „---“ beginnt, wird kein To-Do, sondern ein Abschnitt (Zwischenüberschrift)
// für diesen Tag, einer mit „Pause:“ ein Pausenbalken (addDayHead). Gibt true zurück, wenn es einer war.
function enterDayHead(input, day, top = false) {
 const text = input.value.trim();
 if (!isDayHeadText(text) && !isPauseText(text)) return false;
 undoSnapshot = snapshot();
 addDayHead(text, day, top ? firstTodayOrder(day) : undefined);
 input.value = '';
 typingSince = Date.now();
 save();
 render();
 return true;
}
// Platz einer neuen Karte in ihrer Spalte: höhere prio steht weiter oben, bei gleicher prio das ältere zuerst.
// Unten = kleinste prio (das Neue ist das jüngste), oben = eins mehr als die größte.
function entryPrio(cat, area, backlog, top = false) {
 const prios = [...allCards().filter(c => !c.done && !!c.backlog === backlog && isIn(c, cat, area)),
  ...colHeadsIn(cat, area).filter(h => !!h.backlog === backlog)].map(c => c.prio);
 return top ? Math.max(0, ...prios) + 1 : Math.min(0, ...prios);
}
// Eine neue Karte in den sichtbaren Teil ihrer Spalte holen (.colkarten bzw. im Tagesplan .dcards)
function showEntry(entry) {
 const id = entry.in || entry.id;
 const el = id && [...document.querySelectorAll(`#acc :is(.card, .titem, .colsec, .dhead)[data-id="${CSS.escape(id)}"], #acc .titem[data-id="${CSS.escape(entry.id)}"]`)].find(e => e.offsetParent);
 const box = el?.closest('.dcards, .colkarten');
 if (!box) return;
 const edge = box.getBoundingClientRect(), r = el.getBoundingClientRect();
 const first = edge.top + 10, last = edge.bottom - 8;
 if (r.top < first) box.scrollTop -= first - r.top;
 else if (r.bottom > last) box.scrollTop += Math.min(r.bottom - last, r.top - first);
}
// Nach dem Eintragen am Spaltenende bzw. unter einer Tagesspalte: Themenkarte → Feld für ihr erstes To-Do, Liste →
// Feld für ihren ersten Punkt, sonst wieder ins selbe Feld (es wurde neu aufgebaut, darum per Selektor suchen)
function refocusAfterEntry(task, selector) {
 showEntry(task);
 if (isCard(task) && task.theme && openTodoInsertIfShown(task)) return;
 if (isList(task) && focusListInput(task.id)) return;
 const again = document.querySelector(selector);
 if (!again) return;
 again.focus({ preventScroll: true });
 again.scrollIntoView({ block: 'nearest' });
 showEntry(task);  // noch einmal: Mit dem Cursor ist das Feld aufgeklappt und verdeckt mehr
}
// „Zu welchem Bereich?“ über dem Haken bzw. „+“ des Felds, rechtsbündig (auch wenn die Tastatur offen ist).
// Die Wahl trägt aus genau diesem Feld ein (enterWithBereich).
let bereichAskSource = null;
function askBereich(input, anchor, asTheme, top = false) {
 const bereiche = state.cats;
 if (bereiche.length < 2) { enterWithBereich(input, bereiche[0] ? bereiche[0].id : '', asTheme, top); return; }
 bereichAskSource = input;
 const items = `<p class="qhq">Zu welchem Bereich?</p>` + bereiche.map(b => `<button role="menuitem" data-act="qheute" data-id="${b.id}"${asTheme ? ' data-theme="1"' : ''}${top ? ' data-top="1"' : ''} style="--c:${b.color}"><i></i>${esc(b.name)}</button>`).join('');
 openPopMenu(anchor, items, 'Bereich wählen');
 const menu = document.querySelector('.ctxmenu');
 if (!menu) return;
 menu.classList.add('qhmenu');
 placeMenuAbove(menu, anchor);
 if (document.activeElement !== input && input.value) input.focus({ preventScroll: true });
}
function enterWithBereich(input, bereichId, asTheme, top) {
 if (!input || !input.isConnected) return;
 if (input.id === 'qin') quickAdd(bereichId, asTheme, top);
 else if (input.matches('.daynewin')) dayNewAdd(input, bereichId, asTheme, top);
}
// Menü über einem Knopf, rechtsbündig mit ihm
function placeMenuAbove(menu, anchor) {
 const r = anchor.getBoundingClientRect();
 menu.style.top = Math.max(8, r.top - menu.offsetHeight - 10) + 'px';
 menu.style.left = Math.max(8, Math.min(r.right - menu.offsetWidth, innerWidth - menu.offsetWidth - 8)) + 'px';
}
/* Haken einer Eingabe lange gedrückt (oder Rechtsklick): Menü „oben oder unten einfügen“. Die Wahl trägt gleich ein und
   gilt nur für diesen Eintrag. Kurz tippen und Enter fügen immer unten ein. Im Tagesplan heißt oben: ganz oben an dem Tag.
   Wichtige Karten bleiben in der Übersicht darüber (byImportantThenPrio). */
let placeMenuSource = null;
const placeIcon = up => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${up ? 'M5 4h14M12 20V9M7 13.5L12 8.5l5 5' : 'M5 20h14M12 4v11M7 10.5l5 5 5-5'}"/></svg>`;
function openPlaceMenu(button) {
 const input = entryInputOf(button);
 const item = (top, label) => `<button role="menuitem" data-act="addplace" data-top="${top ? 1 : 0}">${placeIcon(top)}${label}</button>`;
 openPopMenu(button, item(true, 'Oben einfügen') + item(false, 'Unten einfügen'), 'Wo einfügen?', document.activeElement !== input);
 const menu = document.querySelector('.ctxmenu');
 if (!menu) return;
 placeMenuSource = input;
 menu.classList.add('thmenu', 'placemenu');
 const color = button.closest('[style*="--c"]')?.style.getPropertyValue('--c');
 if (color) menu.style.setProperty('--c', color);
 placeMenuAbove(menu, button);
 if (navigator.vibrate) try { navigator.vibrate(10); } catch (e) {}
}
function addAtPlace(top) {
 const input = placeMenuSource;
 placeMenuSource = null;
 if (!input || !input.isConnected) return;
 if (input.id === 'qin') quickAdd(undefined, false, top);
 else if (input.matches('.fabin')) fabAdd(input, false, top);
 else if (input.matches('.daynewin')) dayNewAdd(input, undefined, false, top);
 else colNewAdd(input, false, top);
}
// source = Eingabefeld, aus dem eingetragen wird: Seine Wahl im Menü am „+“ (entryChoice) gilt einmal und ist danach
// verbraucht. asTheme (Umschalt+Enter) geht vor. Eine Themenkarte wird keine Aufgabe, sondern eine leere Karte mit dem
// Text als Kopf; darin öffnet sich danach gleich das Feld für das erste To-Do.
function createEntry(text, extra, asTheme, source) {
 const choice = source ? takeEntryChoice(source) : null;
 const kind = asTheme ? 'theme' : choice && choice.kind || 'single';
 let entry;
 if (kind === 'theme') {
  entry = newCard({ t: text, theme: true, cat: extra.cat || null, area: extra.area || null, backlog: !!extra.backlog, prio: extra.prio || 0 });
  if (extra.today) { entry.today = true; entry.todayDay = extra.todayDay || planDefaultDay(); if (extra.todayOrder !== undefined) entry.todayOrder = extra.todayOrder; }
 } else entry = createTask(kind === 'list' && !isList({ t: text }) ? 'Liste: ' + text : text, extra);
 if (choice && choice.rep) {
  if (choice.rep.interval) entry.rep = intervalRep(choice.rep.interval, choice.rep.from);
  else entry.rep = { days: choice.rep.daily ? [0, 1, 2, 3, 4, 5, 6] : [...choice.rep.days].sort(), from: todayKey(), end: 'never' };
  if (!choice.rep.interval && choice.rep.daily && choice.rep.every > 1) entry.rep.every = choice.rep.every;
 }
 // Wird ein To-Do gleich mit Wiederholung angelegt und ist es heute dran, steht es sofort im Tagesplan
 // (nicht erst am nächsten fälligen Tag). applyRepeats ändert innerhalb eines Tages nur, was noch nicht dran war.
 if (choice && choice.due) setDue(entry, choice.due);
 if (validRep(entry.rep) || hasDue(entry)) applyRepeats();
 return entry;
}
// Feld für das erste To-Do in der neuen Karte, wenn sie gerade zu sehen ist
function openTodoInsertIfShown(card) {
 if (!isCard(card) || !document.querySelector(`#acc .tc[data-id="${CSS.escape(card.id)}"]`)) return false;
 openTodoInsert(card.id, 'at', '');
 return true;
}
const ICON_REPEAT_SMALL = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
 + '<path d="M1.99 10.05A10.2 10.2 0 0 1 21.85 9.36M18.55 6.04L21.85 9.36L23.07 4.84M22.01 13.95A10.2 10.2 0 0 1 2.15 14.64M5.45 17.96L2.15 14.64L0.93 19.16"/></svg>';
/* ---------- Menü am „+“ der Eingabe ----------
   Das „+“ links in einer Eingabe (Schnelleingabe unten am Handy, Feld am Spaltenende und unter den Tagesspalten am
   Desktop, Zeilen des runden „+“-Knopfs) öffnet die Wahl der Art (Einzel-To-Do, Liste, Themenkarte) und darunter
   kompakt „Wiederholen“ mit Täglich, jedem 2. oder 3. Tag, Wochentagen, alle 2 oder 3 Wochen, Monat oder Jahr. Ein Tipp auf eine Art trägt nichts ein:
   Er merkt sich die Wahl für das nächste Eintragen aus diesem Feld (entryChoice), und das Menü bleibt offen, damit
   man noch die Wiederholung einstellen kann. Zu geht es mit einem weiteren Tipp aufs „+“ (oder daneben, Escape).
   Solange eine Wahl gilt, steht statt des „+“ das Symbol der Art. createEntry verbraucht die Wahl. */
// Unter „Wiederkehrend“ steht „Getimt“ mit einem Datum (choice.due, 'JJJJ-MM-TT'); beides zugleich geht nicht.
let entryChoice = null;   // { key, kind: null | 'single' | 'list' | 'theme', rep: null | { daily: bool, every: 1 | 2 | 3, days: [0–6], interval: null | '2w' | '3w' | 'month' | 'year', from: erster Termin dazu }, due: null | 'JJJJ-MM-TT' }
// daily = nicht an Wochentagen, sondern alle every Tage (1 = täglich)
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
const ICON_CLOCK_SMALL = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.5"/><path d="M12 7v5l3.2 2.1"/></svg>';
const ICON_REPEAT_TINY = ICON_REPEAT_SMALL.replace(/width="18" height="18"/, 'width="11" height="11"').replace('stroke-width="2"', 'stroke-width="3"');
function kindButtonInner(key) {
 const choice = choiceFor(key);
 if (!choice) return ICON_PLUS_SMALL;
 if (!choice.kind) return choice.due ? ICON_CLOCK_SMALL : ICON_REPEAT_SMALL;
 return KIND_ICONS[choice.kind] + (choice.rep ? `<i class="krep">${ICON_REPEAT_TINY}</i>` : choice.due ? `<i class="krep">${ICON_CLOCK_TINY}</i>` : '');
}
function kindButtonLabel(key) {
 const choice = choiceFor(key);
 if (!choice) return 'Art des neuen Eintrags wählen';
 return `Neuer Eintrag: ${choice.kind ? KIND_NAMES[choice.kind] : 'To-Do'}${choice.rep ? ', ' + kindRepText(choice.rep) : ''}${choice.due ? ', getimt auf ' + dueText(choice.due) : ''} (ändern)`;
}
const kindRepText = rep => rep.interval ? repDaysText(intervalRep(rep.interval, rep.from)) : rep.daily ? (rep.every > 1 ? `jeden ${rep.every}. Tag` : 'täglich') : 'jede Woche ' + [...rep.days].sort().map(d => WEEKDAY_NAMES[d]).join(', ');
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
  + `<hr><button role="menuitemcheckbox" class="repitem" data-act="kindrep" aria-checked="${!!rep}">${ICON_REPEAT_SMALL}Wiederkehrend<i></i></button>`
  + (rep ? `<div class="krepset"><div class="kmode" role="group" aria-label="Wie oft">`
    + pressed(!rep.interval && rep.daily && !(rep.every > 1), 'data-act="kindmode" data-v="daily"', 'Täglich')
    + pressed(!rep.interval && rep.daily && rep.every === 2, 'data-act="kindmode" data-v="every2" aria-label="Jeden zweiten Tag"', '2. Tag')
    + pressed(!rep.interval && rep.daily && rep.every === 3, 'data-act="kindmode" data-v="every3" aria-label="Jeden dritten Tag"', '3. Tag')
    + pressed(!rep.interval && !rep.daily, 'data-act="kindmode" data-v="weekly" aria-label="An Wochentagen"', 'Woche') + `</div>`
    + `<div class="kmode" role="group" aria-label="Seltener">`
    + pressed(rep.interval === '2w', 'data-act="kindmode" data-v="2w" aria-label="Alle zwei Wochen"', '2 Wo.')
    + pressed(rep.interval === '3w', 'data-act="kindmode" data-v="3w" aria-label="Alle drei Wochen"', '3 Wo.')
    + pressed(rep.interval === 'month', 'data-act="kindmode" data-v="month" aria-label="Monatlich"', 'Monat')
    + pressed(rep.interval === 'year', 'data-act="kindmode" data-v="year" aria-label="Jährlich"', 'Jahr') + `</div>`
    + (rep.interval ? `<label class="kfrom">Erster Termin<input class="field kdate" type="date" value="${rep.from}"></label>` : '')
    + (rep.interval || rep.daily ? '' : `<div class="kdays" role="group" aria-label="Wochentage">`
      + WEEKDAY_NAMES.map((name, d) => pressed(rep.days.includes(d), `data-act="kindday" data-d="${d}"`, name)).join('') + `</div>`)
    + `</div>` : '')
  + `<button role="menuitemcheckbox" class="repitem dueitem" data-act="kinddue" aria-checked="${!!choice.due}">${ICON_CLOCK_SMALL}Getimt<i></i></button>`
  + (choice.due ? `<div class="krepset"><input class="field kdate" type="date" min="${todayKey()}" value="${choice.due}" aria-label="An welchem Tag"></div>` : '');
}
// Über dem „+“, linksbündig, und immer ganz im sichtbaren Teil: Eine offene Handytastatur verdeckt den unteren Teil
// der Seite (visualViewport), dahinter wäre das Menü nicht zu sehen. Beim Tippen steht der Text über dem „+“, darum
// zuerst über das ganze Feld. Reicht der Platz dort nicht: unter das „+“, sonst direkt darüber (dann verdeckt es den
// Text) und notfalls niedriger, dann scrollt es. Bleibt beim Wachsen (Wiederholen) unten stehen.
function placeKindMenu(menu, anchor) {
 if (!anchor) return;
 menu.style.maxHeight = '';
 const r = anchor.getBoundingClientRect();
 const fieldTop = Math.min(r.top, anchor.parentElement.getBoundingClientRect().top);
 const height = menu.offsetHeight, width = menu.offsetWidth;
 const view = window.visualViewport;
 const first = (view ? view.offsetTop : 0) + 8;
 const last = (view ? view.offsetTop + view.height : innerHeight) - 8;
 let top = fieldTop - height - 8;
 if (top < first && r.bottom + 8 + height <= last) top = r.bottom + 8;
 else if (top < first) {
  menu.style.maxHeight = Math.max(120, r.top - 8 - first) + 'px';
  top = Math.max(first, r.top - 8 - menu.offsetHeight);
 }
 menu.style.top = top + 'px';
 menu.style.left = Math.max(8, Math.min(r.left - 6, innerWidth - width - 8)) + 'px';
}
// Das Feld ist auf- oder zugeklappt oder mit der Tastatur verrutscht: offenes Menü mitnehmen
function followKindMenu() {
 const menu = document.querySelector('.kindmenu');
 if (menu) placeKindMenu(menu, kindAnchorOf(menu.dataset.key));
}
function openKindMenu(button) {
 const key = button.dataset.id;
 const typing = !!document.activeElement?.matches(ENTRY_FIELDS);
 openPopMenu(button, kindMenuHtml(key), 'Art des neuen Eintrags', !typing);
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
 const choice = { key, kind: old ? old.kind : null, rep: old && old.rep ? { daily: old.rep.daily, every: old.rep.every || 1, days: [...old.rep.days], interval: old.rep.interval || null, from: old.rep.from || todayKey() } : null, due: old ? old.due || null : null };
 const act = button.dataset.act;
 if (act === 'kindpick') choice.kind = choice.kind === button.dataset.kind ? null : button.dataset.kind;
 else if (act === 'kindrep') { choice.rep = choice.rep ? null : { daily: true, every: 1, days: [weekdayOfKey(todayKey())], interval: null, from: todayKey() }; if (choice.rep) choice.due = null; }
 else if (act === 'kinddue') { choice.due = choice.due ? null : addDaysToKey(todayKey(), 1); if (choice.due) choice.rep = null; }
 else if (act === 'kindmode' && choice.rep) {
  choice.rep.interval = isRepInterval(button.dataset.v) ? button.dataset.v : null;
  choice.rep.daily = button.dataset.v !== 'weekly';
  choice.rep.every = button.dataset.v === 'every2' ? 2 : button.dataset.v === 'every3' ? 3 : 1;
 }
 else if (act === 'kindday' && choice.rep) {
  const d = +button.dataset.d;
  const days = choice.rep.days;
  // Mindestens ein Wochentag bleibt an (sonst wäre es nie dran)
  if (days.includes(d)) { if (days.length > 1) days.splice(days.indexOf(d), 1); } else days.push(d);
 }
 entryChoice = choice.kind || choice.rep || choice.due ? choice : (old ? null : entryChoice);
 const focused = document.activeElement && menu.contains(document.activeElement)
  ? `[data-act="${act}"]${button.dataset.kind ? `[data-kind="${button.dataset.kind}"]` : ''}${button.dataset.v ? `[data-v="${button.dataset.v}"]` : ''}${button.dataset.d ? `[data-d="${button.dataset.d}"]` : ''}` : null;
 menu.innerHTML = kindMenuHtml(key);
 placeKindMenu(menu, kindAnchorOf(key));
 if (focused) menu.querySelector(focused)?.focus({ preventScroll: true });
 syncKindButtons();
}
// Datum von „Getimt“ und erster Termin einer Wiederholung im Menü am „+“: nur merken, das Menü bleibt, wie es ist (sonst ginge die Datumswahl zu)
document.addEventListener('change', event => {
 const field = event.target;
 if (!field.matches || !field.matches('.kindmenu .kdate')) return;
 const choice = choiceFor(field.closest('.kindmenu').dataset.key);
 if (!choice || !DAY_KEY_PATTERN.test(field.value)) return;
 if (choice.rep) { if (field.value >= '1900') choice.rep.from = field.value; }
 else choice.due = field.value < todayKey() ? todayKey() : field.value;
 syncKindButtons();
});
// Umschalt+Enter in einem der Felder = gleich als Themenkarte eintragen (am window, damit es vor den Enter-Regeln
// der einzelnen Felder drankommt)
function shiftEnterAsTheme(event) {
 const input = event.target;
 if (event.key !== 'Enter' || !event.shiftKey || !input.matches || !input.matches('#qin, .fabin, .colnewin, .daynewin')) return;
 event.preventDefault();
 event.stopImmediatePropagation();
 if (!input.value.trim()) return;
 if (input.id === 'qin') quickAdd(undefined, true);
 else if (input.matches('.fabin')) fabAdd(input, true);
 else if (input.matches('.daynewin')) dayNewAdd(input, undefined, true);
 else colNewAdd(input, true);
}
// Feld am Spaltenende: Beim Aufklappen auch die Zeile mit „+“ und Haken in den sichtbaren Teil der Spalte holen
document.addEventListener('focusin', event => {
 if (event.target.matches?.('.colnewin, .daynewin')) event.target.parentElement.scrollIntoView({ block: 'nearest' });
});
function colNewAdd(input, asTheme = false, top = false) {
 const { cat, area } = input.dataset;
 const task = enterEntry(input, { cat, area, top }, asTheme);
 if (!task) return;
 refocusAfterEntry(task, `#acc .colnewin[data-cat="${CSS.escape(cat)}"][data-area="${CSS.escape(area)}"]`);
}

// Desktop: Feld unter einer Tagesspalte. Enter = neues To-Do für diesen Tag, unten in der Spalte (oben: Haken lange drücken). Wie die
// Schnelleingabe im Tagesplan fragt es (bei mehr als einem Bereich) zuerst nach dem Bereich und legt das To-Do in
// dessen Sammlung (ohne Sammlung: erste Kategorie).
function dayNewAdd(input, bereichId, asTheme = false, top = false) {
 if (!input.value.trim()) { input.focus({ preventScroll: true }); return; }
 const headDay = input.dataset.day;
 if (enterDayHead(input, headDay, top)) { refocusAfterEntry({}, `#daylist .daynewin[data-day="${CSS.escape(headDay)}"]`); return; }
 asTheme = asTheme || choiceKindOf(input) === 'theme';
 const bereiche = state.cats;
 if (bereichId === undefined && bereiche.length > 1) { askBereich(input, input.parentElement.querySelector('.cnok'), asTheme, top); return; }
 closeKatMenu();
 const bereich = getBereich(bereichId) || (bereiche.length === 1 ? bereiche[0] : null);
 const day = input.dataset.day;
 const task = enterEntry(input, { cat: bereich ? bereich.id : '', area: eingangOf(bereich), today: true, todayDay: day, top }, asTheme);
 if (!task) return;
 refocusAfterEntry(task, `#daylist .daynewin[data-day="${CSS.escape(day)}"]`);
}
function dayNewInputKeys(event) {
 const input = event.target;
 if (!input.matches || !input.matches('.daynewin')) return;
 event.stopPropagation();
 if (event.key === 'Escape') { input.value = ''; input.blur(); return; }
 if (event.key !== 'Enter') return;
 event.preventDefault();
 dayNewAdd(input);
}
// Bearbeitungsfeld für Titel und Listenpunkte. Ein Textfeld (textarea), das so viele Zeilen hoch ist wie
// der Text (wächst beim Tippen mit). Zeilenumbrüche gibt es nicht: Enter speichert, eingefügte Umbrüche werden Leerzeichen.
function editField(value, label) {
 const field = document.createElement('textarea');
 field.className = 'tinput tarea';
 field.rows = 1;
 field.value = value;
 field.setAttribute('aria-label', label);
 field.setAttribute('autocomplete', 'off');
 field.setAttribute('enterkeyhint', 'done');
 // Das Feld ist immer genau so hoch wie der Text. Ändert sich seine Breite (z. B. weil im Bearbeitungsmodus
 // der Planungsschalter verschwindet), wird neu gemessen (sonst bleibt es oft eine Zeile zu hoch).
 let measuredWidth = 0;
 if (window.ResizeObserver) new ResizeObserver(() => {
  if (!field.isConnected || field.clientWidth === measuredWidth) return;
  measuredWidth = field.clientWidth;
  fitEditField(field);
 }).observe(field);
 field.addEventListener('input', () => growWithoutBreaks(field));
 return field;
}
function fitEditField(field) {
 field.style.height = 'auto';
 field.style.height = field.scrollHeight + 'px';
}
// Nach jeder Eingabe: Zeilenumbrüche werden Leerzeichen, die Höhe folgt dem Text
function growWithoutBreaks(field) {
 if (/[\r\n]/.test(field.value)) {
  const at = field.selectionStart;
  field.value = field.value.replace(/\r?\n/g, ' ');
  field.setSelectionRange(at, at);
 }
 fitEditField(field);
}
/* ---------- Text an Ort und Stelle bearbeiten (gemeinsamer Kern) ----------
   editInPlace gilt für To-Do-Text, Listenpunkt, Kartenthema sowie Bereichs- und Kategorienamen. Überall gleich:
   - Enter oder woanders hintippen speichert, Escape bricht ab
   - gespeichert wird nur, was sich geändert hat (mit Rückgängig), danach wird neu angezeigt
   - neben dem Feld optional ⋯ (speichert erst, dann öffnet es das Menü) und Mülleimer (fragt nach und löscht, ohne zu speichern;
     nach „Abbrechen“ geht das Bearbeiten mit dem Getippten weiter)
   - Tippen ins Feld löst nichts dahinter aus (kein Auf-/Zuklappen, kein Ziehen)
   Was „leer“ bedeutet, sagt jede Stelle selbst (empty): 'keep' = alter Text bleibt, 'allow' = leer speichern
   (Listenpunkt: weg, Kartenthema: kein Kopf mehr).
   o = { value, label, save(text), empty, after(text), name, placeholder, selectAll, editClass,
         pick, menu: { run, title, label, cls }, trash: { run, title } }   (trash.run gibt false zurück, wenn doch nicht gelöscht wurde)
   pick = Auswahlknopf links vom Feld (Symbol einer Kategorie, Farbe eines Bereichs): { value, title, button(wert), menu(wert),
          cls, preview(wert) }. button und menu geben das HTML von Knopf und Auswahl, preview zeigt die Wahl schon vor dem Speichern.
   name = true: einzeiliges Namensfeld (.renin), sonst das mitwachsende Textfeld (editField).
   Gibt { field, commit() } zurück: commit speichert ohne neu anzuzeigen und beendet die Bearbeitung (für eigene Knöpfe). */
function editInPlace(el, o) {
 let field;
 if (o.name) {
  field = document.createElement('input');
  field.className = 'renin';
  field.value = o.value;
  field.setAttribute('aria-label', o.label);
  field.setAttribute('autocomplete', 'off');
  field.setAttribute('enterkeyhint', 'done');
 } else field = editField(o.value, o.label);
 if (o.placeholder) field.placeholder = o.placeholder;
 el.textContent = '';
 el.append(field);
 let finished = false;
 let picked = o.pick?.value;    // gewähltes Symbol oder Farbe, gilt wie der Text erst beim Speichern
 const store = () => {
  const text = field.value.trim() || (o.empty === 'allow' ? '' : o.value);
  if (text === o.value && picked === o.pick?.value) return null;
  undoSnapshot = snapshot();
  o.save(text, picked);
  save();
  return text;
 };
 const commit = () => {
  if (finished) return null;
  finished = true;
  closePickMenu();
  return store();
 };
 const finish = keep => {
  if (finished) return;
  finished = true;
  closePickMenu();
  const text = keep ? store() : null;
  render();
  if (text !== null && o.after) o.after(text);
 };
 // Knöpfe neben dem Feld: Fokus bleibt im Feld (sonst würde es schon beim Antippen schließen)
 const button = (cls, icon, title, label, onClick) => {
  const b = document.createElement('button');
  b.type = 'button'; b.className = cls; b.innerHTML = icon; b.title = title; b.setAttribute('aria-label', label || title);
  b.addEventListener('mousedown', event => event.preventDefault());
  b.addEventListener('pointerdown', event => event.stopPropagation());
  b.addEventListener('click', event => { event.stopPropagation(); onClick(); });
  el.append(b);
  return b;
 };
 if (o.pick) {
  const p = o.pick;
  const b = button('mini editsym', p.button(picked), p.title, '', () => togglePickMenu(b, p.menu(picked), p.cls, next => {
   picked = next;
   b.innerHTML = p.button(picked);
   p.preview?.(picked);
  }));
  b.setAttribute('aria-haspopup', 'true');
  el.prepend(b);
 }
 if (o.menu) {
  const m = o.menu;
  button(m.cls || 'mini linkbtn editpen editdots', ICON_DOTS, m.title || 'Alle Aktionen', m.label, () => { commit(); render(); m.run(); })
   .setAttribute('aria-haspopup', 'menu');
 }
 if (o.trash) button('mini del editdel', ICON_TRASH, o.trash.title || 'Löschen', o.trash.label, async () => {
  if (finished) return;  // Rückfrage ist schon offen
  finished = true;
  if (await o.trash.run() !== false || !field.isConnected) return;
  finished = false;
  field.focus();
 });
 el.classList.add(o.editClass || 'editing');
 if (!o.name) fitEditField(field);
 field.focus();
 if (o.selectAll) field.select();
 else field.setSelectionRange(field.value.length, field.value.length);
 field.addEventListener('keydown', event => {
  event.stopPropagation();
  if (event.key === 'Enter') { event.preventDefault(); finish(true); }
  if (event.key === 'Escape') { event.preventDefault(); finish(false); }
 });
 field.addEventListener('blur', () => finish(true));
 ['click', 'pointerdown', 'dblclick'].forEach(type => field.addEventListener(type, event => event.stopPropagation()));
 return { field, commit };
}
// Auswahl am Knopf links neben dem Namen (Kategorie: Symbol, Bereich: Farbe). Das Textfeld behält dabei den Cursor, sonst wäre
// das Bearbeiten beendet. Deshalb wird hier von Hand gewählt, statt den Klick an das Auswahlfeld zu geben.
let pickMenu = null;       // { el, stop } solange die Auswahl offen ist
function closePickMenu() {
 pickMenu?.stop.abort();
 pickMenu?.el.remove();
 pickMenu = null;
}
function togglePickMenu(button, html, cls, onPick) {
 if (pickMenu) { closePickMenu(); return; }
 const el = document.createElement('div');
 el.className = 'symmenu' + (cls ? ' ' + cls : '');
 el.innerHTML = html;
 el.addEventListener('mousedown', event => event.preventDefault());
 el.addEventListener('pointerdown', event => event.stopPropagation());
 el.addEventListener('click', event => {
  event.preventDefault();
  event.stopPropagation();
  const choice = event.target.closest('label');
  if (!choice) return;
  onPick(choice.querySelector('input').value);
  closePickMenu();
 });
 document.body.append(el);
 // Unter dem Knopf und ganz im sichtbaren Teil. Reicht der Platz über der Handytastatur nicht, wird sie niedriger und scrollt.
 const view = window.visualViewport, at = button.getBoundingClientRect(), top = at.bottom + 6;
 const last = (view ? view.offsetTop + view.height : innerHeight) - 8;
 if (top + el.offsetHeight > last) el.style.maxHeight = Math.max(120, last - top) + 'px';
 el.style.left = Math.max(8, Math.min(at.left, document.documentElement.clientWidth - el.offsetWidth - 8)) + 'px';
 el.style.top = Math.max(8, Math.min(top, last - el.offsetHeight)) + 'px';
 // Das Gewählte gleich zeigen, auch wenn es weiter unten steht
 const chosen = el.querySelector('input:checked')?.closest('label');
 if (chosen) el.scrollTop = chosen.offsetTop - (el.clientHeight - chosen.offsetHeight) / 2;
 pickMenu = { el, stop: new AbortController() };
 // Scrollt die Liste darunter, stünde die Auswahl nicht mehr am Knopf
 document.addEventListener('scroll', event => { if (!el.contains(event.target)) closePickMenu(); }, { capture: true, signal: pickMenu.stop.signal });
}
function startItemEdit(el) {
 const task = getTask(el.dataset.id);
 const item = listItem(task, el.dataset.i);
 if (!item || el.querySelector('.tinput')) return;
 editInPlace(el, {
  value: item.t, label: 'Punkt bearbeiten', empty: 'allow',
  save: text => { if (text) item.t = text; else task.list = task.list.filter(x => x !== item); }
 });
}
// Pausenbalken: Doppeltipp öffnet ein kleines Popup mit dem Text und den Farben der Bereiche. Die Farbe gilt für alle
// Pausenbalken, auch für alle, die noch kommen (state.pauseColor).
async function pauseDialog(id) {
 const head = getDayHead(id);
 if (!head) return;
 const color = pauseColor();
 const r = await modal(`<h2>Pausenbalken</h2>`
  + `<input class="field" name="t" value="${esc(head.t)}" placeholder="Text (darf leer bleiben)" aria-label="Text des Pausenbalkens" autocomplete="off">`
  + colorRowsHtml(color, { first: '<label class="lbl">Farbe <small>für alle Pausenbalken</small></label>' })
  + `<div class="btns">${buttonHtml('del', 'Löschen', 'ghost danger')}${buttonHtml('', 'Abbrechen', 'ghost')}${buttonHtml('ok', 'Fertig', 'pri')}</div>`);
 if (r.v !== 'ok' && r.v !== 'del') return;
 undoSnapshot = snapshot();
 if (r.v === 'del') deleteDayHead(head.id);
 else {
  head.t = (r.vals.t || '').trim();
  if (r.vals.color && r.vals.color !== PAUSE_COLOR) state.pauseColor = r.vals.color; else if (r.vals.color) delete state.pauseColor;
 }
 save();
 render();
 if (r.v === 'del') toast('Pausenbalken gelöscht.', true);
}
// Abschnitt im Tagesplan oder Zwischenüberschrift einer Spalte (Übersicht): dieselbe Bearbeitung für beide
const getHead = id => getDayHead(id) || getColHead(id);
const deleteHead = id => getColHead(id) ? dropColHeads([id]) : deleteDayHead(id);
// Löschen (Mülleimer beim Bearbeiten), nach Rückfrage. Gibt true zurück, wenn gelöscht wurde
async function removeHead(head) {
 const kind = getColHead(head.id) ? 'Zwischenüberschrift' : 'Abschnitt';
 if (!await confirmDelete(`${kind} löschen?`, `„${esc(head.t || 'Abschnitt')}“ wird gelöscht. Die To-Dos darunter bleiben.`)) return false;
 undoSnapshot = snapshot();
 deleteHead(head.id);
 save();
 render();
 toast(`${kind} „${esc(head.t || 'Abschnitt')}“ gelöscht.`, true);
 return true;
}
// Bearbeiten (leer oder Mülleimer = löschen)
function startHeadingEdit(el) {
 const head = getHead(el.dataset.id);
 if (!head || el.querySelector('.tinput')) return;
 editInPlace(el, {
  value: head.t, label: 'Abschnitt bearbeiten', empty: 'allow',
  save: text => { if (text) head.t = text.replace(HEADING_PATTERN, ''); else deleteHead(head.id); },
  trash: { run: () => removeHead(head), label: 'Abschnitt löschen' }
 });
}
/* ---------- Namen an Ort und Stelle umbenennen (Bereich, Kategorie) ----------
   Doppeltipp (Desktop: Doppelklick) auf einen Namen heißt überall: hier umbenennen (editInPlace, leer = alter Name). */
function renameInPlace(el, value, label, commit, { onMenu, onDelete, pick } = {}) {
 if (!el || el.querySelector('.renin')) return;
 editInPlace(el, {
  value, label, name: true, selectAll: true, empty: 'keep', editClass: 'renaming', save: commit, pick,
  menu: onMenu && { run: onMenu, cls: 'mini linkbtn editdots' },
  trash: onDelete && { run: onDelete }
 });
}
// Name und Farbe eines Bereichs: im offenen Kopf (sichtbarer Name) oder in der Leiste des zugeklappten Bereichs.
// Am Handy dazu ⋯ und Mülleimer, am Desktop das Seitenpanel (withPanel wie bei startKategorieRename).
function startBereichRename(id, withPanel = false) {
 const again = () => startBereichRename(id, withPanel);
 if (finishBeforeRename(again, withPanel)) return;
 const bereich = getBereich(id);
 if (!bereich || !id) return;
 const visible = el => el && el.offsetParent !== null;
 const sel = CSS.escape(id);
 const el = [...document.querySelectorAll(`#acc .cat.open[data-cat="${sel}"] > .cathead .cname, #acc .cat.open[data-cat="${sel}"] > .cathead .ct .bname`)].find(visible)
  || document.querySelector(`#acc .catbar[data-cat="${sel}"] b`);
 const row = el?.closest('.cat, .catbar');
 const desk = seiteWanted();
 renameInPlace(el, bereich.name, 'Name des Bereichs', (text, color) => { bereich.name = text; bereich.color = color; },
  { pick: { value: bereich.color, title: 'Farbe wählen', cls: 'colmenu', button: () => iconSvg('palette'), menu: color => colorRowsHtml(color),
    preview: color => row.style.setProperty('--c', color) },
   onMenu: desk ? undefined : () => bereichActions(id), onDelete: desk ? undefined : () => deleteBereich(id) });
 if (desk && withPanel) openNotizpanel(berKey(id), bereich.color);
}
// Vor dem Umbenennen: Wird gerade etwas anderes bearbeitet, das zuerst abschließen, und ein offenes Seitenpanel speichern bzw.
// schließen. Beides baut die Ansicht neu, das neue Feld käme sonst gleich wieder weg. true = again läuft gleich danach
function finishBeforeRename(again, withPanel) {
 const active = document.activeElement;
 if (active?.matches('#acc :is(.renin, .tinput)')) active.blur();
 if (withPanel) return saveSeiteFirst(again);
 if (!seite) return false;
 leaveNotizpanel();
 setTimeout(again);
 return true;
}
// Kategorie: Symbol und Name, am Handy dazu ⋯ und Mülleimer. Am Desktop steht alles andere im Seitenpanel (19), das beim
// Doppelklick mit aufgeht (withPanel). „Umbenennen“ im Rechtsklick-Menü bearbeitet nur an Ort und Stelle.
function startKategorieRename(bereichId, kategorieId, withPanel = false) {
 const again = () => startKategorieRename(bereichId, kategorieId, withPanel);
 if (finishBeforeRename(again, withPanel)) return;
 const bereich = getBereich(bereichId);
 const kategorie = bereich && bereich.subs.find(k => k.id === kategorieId);
 if (!kategorie) return;
 const head = document.querySelector(`#acc .cat.open[data-cat="${CSS.escape(bereichId)}"] .col[data-area="${CSS.escape(kategorieId)}"] > .colhead h2`);
 const desk = seiteWanted();
 renameInPlace(head, kategorie.name, 'Name der Kategorie', (text, icon) => { kategorie.name = text; if (icon !== iconKey(kategorie)) setIcon(kategorie, icon); },
  { pick: { value: iconKey(kategorie), title: 'Symbol wählen', button: symbolHtml, menu: icon => iconPickerHtml(icon, bereich.color) },
   onMenu: desk ? undefined : () => kategorieActions(bereichId, kategorieId),
   onDelete: desk || kategorie === sammlungOf(bereich) ? undefined : () => deleteKategorie(bereichId, kategorieId) });
 if (desk && withPanel) openNotizpanel(katKey(bereichId, kategorieId), bereich.color);
}
// Text eines To-Dos direkt an Ort und Stelle bearbeiten (editInPlace), daneben der Mülleimer. Das Menü ⋯ steht unten im
// Notizpanel; nur wo es keins gibt (Vorschau kommender Wiederholungen), steht ⋯ neben dem Feld.
// Die „+“-Linien gehören nicht dazu, die zeigt ein einfacher Tipp (tapTodoText).
function startRename(titleEl) {
 const task = getTask(titleEl.dataset.id);
 if (!task || titleEl.querySelector('.tinput')) return;
 if (saveSeiteFirst(() => {
  const mirror = titleEl.closest('.titem.mirror') ? '.mirror' : ':not(.mirror)';
  const again = titleEl.isConnected ? titleEl : document.querySelector(`#acc .titem${mirror}[data-id="${CSS.escape(task.id)}"] .t[data-act="rename"]`);
  if (again) startRename(again);
 })) return;
 hidePlusLines();
 const item = titleEl.closest('.titem');
 const withPanel = item && cardOf(task) && !item.closest('.rnext');
 let becameList = false;
 editInPlace(titleEl, {
  value: task.t, label: 'Text bearbeiten', empty: 'keep',
  save: text => { becameList = !isList(task) && LIST_PATTERN.test(text); task.t = text; ensureList(task); },
  after: () => {
   toast(becameList ? 'Jetzt eine Liste. Punkte unten eintippen.' : 'Gespeichert.', true);
   if (becameList) focusListInput(task.id);
  },
  menu: !withPanel && { run: () => itemOverlay(task.id), title: 'Verschieben, Abhängigkeit', label: 'Menü: Verschieben, Abhängigkeit' },
  trash: { run: () => askDelete(task.id), label: `${task.t} löschen` }
 });
 // auch im Tagesplan (nicht an kommenden Wiederholungen, die nur Vorschau sind)
 if (withPanel) {
  item.classList.add('editing');
  openNotizpanel(task.id, item.style.getPropertyValue('--c'));
 }
}
/* ---------- „+“-Linien an einem To-Do ----------
   Einmal auf den Text tippen zeigt nur die Linien „+ To-Do davor“ (darüber), „+ To-Do danach“ und „+ To-Do parallel“
   (darunter), zweimal tippen bearbeitet den Text (startRename). Mit ihnen kommt unten das Notizpanel (18-notizpanel.js). Die Linien warten kurz, ob ein zweiter Tipp kommt.
   Weg gehen sie nur mit noch einem Tipp auf den Text, einem Tipp woanders hin, Escape oder „Zurück“, nie von allein:
   Wird die Ansicht neu gebaut (z. B. nach einem Abgleich), setzt render() sie wieder ein (restorePlusLines). */
const PLUS_TAP_MS = 320;
let plusTimer = null;
let plusTapAt = 0;           // wann zuletzt einmal auf den Text eines To-Dos getippt wurde
let plusOpen = null;         // { id, mirror, view }: an welchem To-Do die Linien stehen
const plusLines = () => document.querySelectorAll('#acc .eline');
// true = es waren Linien zu sehen
function hidePlusLines() {
 clearTimeout(plusTimer);
 plusOpen = null;
 const lines = plusLines();
 lines.forEach(line => line.remove());
 syncNotizpanel();
 return lines.length > 0;
}
function tapTodoText(titleEl) {
 clearTimeout(plusTimer);
 if (secondTap(titleEl)) { startRename(titleEl); return; }
 if (linkTap) return;  // Tipp auf einen Weblink im Text öffnet nur ihn (13)
 plusTapAt = Date.now();
 const id = titleEl.dataset.id;
 plusTimer = setTimeout(() => {
  if (!$('#modal').hidden || activeDrag || fokusOpen() || document.querySelector('#acc .titem.editing')) return;
  // Wurde inzwischen neu angezeigt, steht der Text in einem neuen Element
  const title = titleEl.isConnected ? titleEl : document.querySelector(`#acc .titem[data-id="${CSS.escape(id)}"] .t[data-act="rename"]`);
  const item = title && title.closest('.titem');
  if (!item) { hidePlusLines(); return; }
  const wasOpen = !!item.previousElementSibling?.matches('.eline');
  hidePlusLines();
  if (!wasOpen) showPlusLines(item, title);
 }, PLUS_TAP_MS);
}
// Nach dem Neubau der Ansicht (render): Linien wieder an dasselbe To-Do
function restorePlusLines() {
 rebuildNotizItem();
 if (!plusOpen) return;
 const { id, mirror, view } = plusOpen;
 plusOpen = null;
 const item = view === state.view && document.querySelector(`#acc .titem${mirror ? '.mirror' : ':not(.mirror)'}[data-id="${CSS.escape(id)}"]`);
 const title = item && item.querySelector('.t[data-act="rename"]');
 if (title) keepNotizScroll(() => showPlusLines(item, title));
}
function showPlusLines(item, titleEl) {
 const task = getTask(item.dataset.id);
 const card = task && cardOf(task);
 // nicht an kommenden Wiederholungen, die nur Vorschau sind
 if (!card || item.closest('.rnext')) return;
 // Knöpfe bündig ausrichten: davor und danach mit dem Text, parallel mit dem Kreis. Gemessen, weil Text und Kreis je
 // nach Einrückung und Ort (Tagesplan) woanders stehen.
 const edge = item.parentElement.getBoundingClientRect().left;
 const text = document.createRange();  // die Schrift selbst, ohne den Innenabstand des Titels
 text.selectNodeContents(titleEl);
 const textX = text.getBoundingClientRect().left - edge;
 const circle = item.querySelector('.check, .bibdot');
 const circleX = circle ? circle.getBoundingClientRect().left - edge : textX;
 plusOpen = { id: task.id, mirror: item.classList.contains('mirror'), view: state.view };
 const line = (kind, label) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'eline e' + kind;
  b.style.setProperty('--c', item.style.getPropertyValue('--c'));
  b.style.setProperty('--x', `${kind === 'parallel' ? circleX : textX}px`);
  b.innerHTML = `<em><span aria-hidden="true">+</span>${label}</em>`;
  b.addEventListener('pointerdown', event => event.stopPropagation());
  b.addEventListener('click', event => {
   event.stopPropagation();
   // Langsamer Doppeltipp: Die Linie ist gerade erst unter den Finger gerutscht, gemeint war der Text
   if (Date.now() - plusTapAt < DOUBLE_TAP_MS) { startRename(titleEl); return; }
   openTodoInsert(card.id, kind, task.id);
  });
  return b;
 };
 if (inBibliothek(task)) { item.before(line('before', 'Eintrag darüber')); item.after(line('after', 'Eintrag darunter')); }
 else { item.before(line('before', 'To-Do davor')); item.after(line('after', 'To-Do danach'), line('parallel', 'To-Do parallel')); }
 // Am Desktop nur die Linien, das Seitenpanel kommt erst mit dem Doppelklick (19)
 if (seiteWanted()) { if (notizId) closeNotizpanel(); return; }
 openNotizpanel(task.id, item.style.getPropertyValue('--c'));
}
// Tipp woanders hin: Linien weg. Erst nach kurzer Wartezeit, damit beim Doppeltippen nichts unter dem Finger wegrutscht.
document.addEventListener('click', event => {
 if (event.target.closest?.('[data-act="rename"], .eline, .npanel')) return;
 clearTimeout(plusTimer);
 plusOpen = null;
 if (plusLines().length) plusTimer = setTimeout(hidePlusLines, PLUS_TAP_MS);
}, true);
// Kopf einer Karte bearbeiten (oder neu anlegen) mit editInPlace. Leer = kein Kopf.
// Daneben der Mülleimer (ganze Karte löschen), das Menü ⋯ der Karte (auch „Kopf der Karte“ ausschalten) steht unten im Notizpanel.
function startHeadEdit(cardId) {
 if (saveSeiteFirst(() => startHeadEdit(cardId))) return;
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
 editInPlace(head, {
  value: card.t || '', label: 'Kartenthema', placeholder: 'Kartenthema', empty: 'allow',
  save: text => { card.t = text; card.theme = true; },
  trash: { run: () => askDelete(cardId), title: 'Ganze Karte löschen' }
 });
 hideCardNotiz();
 openNotizpanel(cardId, cardEl.style.getPropertyValue('--c'));
}
// Meine Power-Liste, Teil 10: Abläufe: Abhaken, Löschen, Verschieben, Art eines To-Dos.
// Alle Teile teilen sich einen Namensraum; die Reihenfolge steht in index.html (siehe DEVELOPING.md).
/* ---------- Abläufe (Dialoge) ---------- */
// Eingabefeld, das an Ort und Stelle aufgeht: Enter oder Verlassen = finish(true), Escape = finish(false)
function finishOnKeys(input, finish) {
 input.addEventListener('keydown', event => {
  event.stopPropagation();
  if (event.key === 'Enter') { event.preventDefault(); finish(true); }
  if (event.key === 'Escape') { event.preventDefault(); finish(false); }
 });
 input.addEventListener('blur', () => finish(true));
 input.addEventListener('click', event => event.stopPropagation());
}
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
  const task = isDayHeadText(text) ? addColHead(text, { cat, area, backlog: bl === '1' })
   : createTask(text, { goal: true, cat: cat || null, area: area || null, backlog: bl === '1', today: state.view === 'heute' && bl !== '1' });
  order.splice(afterId ? order.indexOf(afterId) + 1 : 0, 0, task.id);
  setListOrder(order);
  save();
  render();
  if (isList(task) && focusListInput(task.id)) return;
  const cardId = (getTask(task.id) || {}).in || task.id;
  document.querySelector(`.ins[data-act="insroot"][data-cat="${cat}"][data-area="${area}"][data-bl="${bl}"][data-after="${cardId}"]`)?.click();
 };
 finishOnKeys(input, finish);
}
// Eingabefeld für ein neues To-Do auf der Karte cardId. kind/refId wie bei hookTodo.
// Enter legt an und öffnet gleich das nächste Feld (davor: wieder davor, sonst hinter dem neuen).
// Beim Anlegen von Parallelem gibt es manchmal etwas zu entscheiden, das nur der Mensch weiß. Dann steht unter dem Feld
// ein Schalter: Wartet das neue To-Do wie ref auf das davor? Oder, wenn ref selbst auf nichts wartet: Wartet das, was nach
// ref kommt, auch auf das neue? on = Voreinstellung, an/aus = kind für hookTodo. null = nichts zu entscheiden.
function parallelChoice(ref) {
 if (!ref || ref.done || inBibliothek(ref)) return null;
 const names = list => `„${shownTitle(list[0])}“${list.length > 1 ? ` und ${list.length - 1} ${list.length > 2 ? 'weitere' : 'weiteres'}` : ''}`;
 const before = chainPreds(ref).filter(t => !t.done);
 if (before.length) return { text: `Erst nach ${names(before)}`, on: true, an: 'parallel', aus: 'join' };
 const after = chainNexts(ref).filter(t => !t.done);
 if (after.length) return { text: `${names(after)} ${after.length > 1 ? 'warten' : 'wartet'} auch darauf`, on: false, an: 'parallel', aus: 'free' };
 return null;
}
// more (nur Paralleles, ab dem zweiten Feld): { on = Stellung des Schalters, after = ID des zuletzt angelegten To-Dos }
function openTodoInsert(cardId, kind, refId, more = {}) {
 hidePlusLines();
 const card = getTask(cardId);
 if (!isCard(card)) { render(); return; }
 // Mit „Nur Startklares“ die Karte ganz aufklappen, sonst wäre das neue To-Do gleich wieder eingeklappt
 todosOf(card).forEach(t => foldOpen.add(t.id));
 render();
 // Im Tagesplan gibt es die Themenkarte nicht als Ganzes. Das Feld kommt dort an das To-Do, an dem man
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
 const label = inBibliothek(card) ? 'Neuer Eintrag' : { before: 'To-Do davor', after: 'To-Do danach', parallel: 'To-Do parallel' }[kind] || 'Neues To-Do';
 box.innerHTML = `<input class="tinput" placeholder="${label}" aria-label="${label}" autocomplete="off" enterkeyhint="done">`;
 const choice = kind === 'parallel' ? parallelChoice(getTask(refId)) : null;
 let on = more.on ?? !!choice?.on;
 if (choice) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'inswahl';
  button.setAttribute('role', 'switch');
  button.setAttribute('aria-checked', on);
  button.innerHTML = `<i aria-hidden="true"></i><span>${esc(choice.text)}</span>`;
  // Das Feld behält Cursor und Tastatur (sein blur würde eintragen)
  ['pointerdown', 'mousedown'].forEach(type => button.addEventListener(type, event => { event.preventDefault(); event.stopPropagation(); }));
  button.addEventListener('click', event => { event.stopPropagation(); on = !on; button.setAttribute('aria-checked', on); input.focus(); });
  box.append(button);
 }
 if (kind === 'before' && itemOf(refId)) itemOf(refId).before(box);
 else if (itemOf(refId)) (itemOf(more.after) || itemOf(refId)).after(box);
 // Ohne Bezug (leere Karte, Feld fürs erste To-Do) oben; ist der Bezug gerade nicht zu sehen (z. B. die „+“-Linie
 // unten in der Karte zeigt auf ein erledigtes oder eingeklapptes To-Do), unten in der Karte
 else if (refId && kind === 'at') cardEl.querySelector('.tlist')?.append(box);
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
  const target = getTask(cardId);
  const task = insertTodo(text, target, choice ? (on ? choice.an : choice.aus) : kind, refId);
  // Mehrere nacheinander: in der Reihenfolge, in der sie eingetragen wurden
  if (choice && getTask(more.after)) {
   const list = todosOf(target).filter(t => t !== task);
   list.splice(list.indexOf(getTask(more.after)) + 1, 0, task);
   renumber(list);
  }
  if (inHeute) planInsertedLikeRef(task, getTask(refId), kind, getTask(cardEl.dataset.id));
  save();
  if (isList(task)) { render(); focusListInput(task.id); return; }
  // Das nächste Feld „davor“ kommt vor das eben angelegte To-Do (vorher landete es dahinter)
  if (kind === 'before') openTodoInsert(cardId, 'before', task.id);
  else if (choice) openTodoInsert(cardId, kind, refId, { on, after: task.id });
  else openTodoInsert(cardId, kind === 'at' ? 'at' : kind, task.id);
 };
 finishOnKeys(input, finish);
}
// Neues To-Do über die „+“-Linien im Tagesplan kommt an denselben Tag wie das To-Do, an dem es
// angelegt wurde, und an dieselbe Stelle: davor = übernimmt den Platz der Tageskarte (das bisherige hängt jetzt
// darunter), danach und parallel = steht in derselben Tageskarte (dayCardTask).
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
  task.todayOrder = ref.todayOrder ?? nextTodayOrder();
 }
}
