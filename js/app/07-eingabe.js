// Meine Power-Liste, Teil 07: Eintragen und Bearbeiten: gemeinsamer Kern aller Eingabefelder (enterEntry), Menü am „+“, neue To-Dos auf Karten (openTodoInsert) und Text an Ort und Stelle bearbeiten (editInPlace).
// Alle Teile teilen sich einen Namensraum; die Reihenfolge steht in index.html (siehe DEVELOPING.md).
/* ---------- Themenkarte direkt anlegen ----------
   Langes Drücken (oder Rechtsklick) auf den Haken einer Eingabe (Schnelleingabe unten, Desktop-„+“, „+ Neues To-Do“
   am Spaltenende) zeigt „Als Themenkarte erstellen“. Der getippte Text wird dann nicht zum To-Do, sondern zum Kopf
   einer neuen, leeren Themenkarte; darin öffnet sich gleich das Feld für das erste To-Do.
   Am Desktop geht dasselbe mit Umschalt+Enter im Feld. */
/* Das Menü am Haken zeigt alle drei Arten (Einzel-To-Do, Liste, Themenkarte) und darunter den Schalter
   „Wiederholen“. pendingEntry merkt sich die Wahl für den Text, der gerade eingetragen wird (auch über die Frage nach
   dem Bereich hinweg). Liste = „Liste: “ vor dem Text. Mit „Wiederholen“ öffnet sich danach gleich „Wiederholen …“. */
/* ---------- Gemeinsamer Kern aller Eingabefelder ----------
   Schnelleingabe, runder „+“-Knopf, Feld am Spaltenende und Feld unter einer Tagesspalte tragen alle über enterEntry
   ein. Jedes Feld sagt nur, wohin es geht (place); gleich ist überall:
   - leeres Feld: nichts eintragen, nur den Cursor hineinsetzen
   - Art (Einzel-To-Do, Liste, Themenkarte, Wiederholung) aus dem Menü am „+“ bzw. am Haken (createEntry)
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
  pendingEntry = null;
  takeEntryChoice(input);
  const head = addColHead(text, { cat, area, backlog, prio: entryPrio(cat, area, backlog, place.top) });
  input.value = '';
  typingSince = Date.now();
  save();
  render();
  return head;
 }
 const extra = { goal: true, cat: cat || null, area: area || null, backlog, prio: entryPrio(cat, area, backlog, place.top) };
 if (place.today) Object.assign(extra, { today: true, todayDay: place.todayDay });
 const task = createEntry(text, extra, asTheme, input);
 input.value = '';
 typingSince = Date.now();
 save();
 render();
 return task;
}
// Im Tagesplan: Ein Eintrag, der mit „---“ beginnt, wird kein To-Do, sondern ein Abschnitt (Zwischenüberschrift)
// für diesen Tag, einer mit „Pause:“ ein Pausenbalken (addDayHead). Gibt true zurück, wenn es einer war.
function enterDayHead(input, day) {
 const text = input.value.trim();
 if (!isDayHeadText(text) && !isPauseText(text)) return false;
 undoSnapshot = snapshot();
 addDayHead(text, day);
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
// source = Eingabefeld, aus dem eingetragen wird: Seine Wahl im Menü am „+“ (entryChoice) gilt, solange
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
 if (choice && choice.rep) {
  entry.rep = { days: choice.rep.daily ? [0, 1, 2, 3, 4, 5, 6] : [...choice.rep.days].sort(), from: todayKey(), end: 'never' };
  if (choice.rep.daily && choice.rep.every > 1) entry.rep.every = choice.rep.every;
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
const SUBMIT_TICKS = '.qok, .fabok, .cnok';
const tickInputOf = tick => tick.matches('.qok') ? $('#qin') : tick.parentElement.querySelector('.fabin, .colnewin, .daynewin');
let themeSource = null;   // Feld, aus dem „Als Themenkarte erstellen“ eintragen soll
let tickPress = null;     // { timer, x, y } solange ein Haken gedrückt gehalten wird
function openThemeMenu(tick) {
 const input = tickInputOf(tick);
 if (!input) return;
 if (!input.value.trim()) { toast('Erst das Thema eintippen, dann den Haken lange drücken.'); input.focus({ preventScroll: true }); return; }
 themeSource = input;
 // ohne „Wiederholen“ (ein Tipp auf eine Art trägt sofort ein). Wiederholen geht im Menü am „+“.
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
 + '<path d="M1.99 10.05A10.2 10.2 0 0 1 21.85 9.36M18.55 6.04L21.85 9.36L23.07 4.84M22.01 13.95A10.2 10.2 0 0 1 2.15 14.64M5.45 17.96L2.15 14.64L0.93 19.16"/></svg>';
/* ---------- Menü am „+“ der Eingabe ----------
   Das „+“ links in einer Eingabe (Schnelleingabe unten am Handy, Feld am Spaltenende und unter den Tagesspalten am
   Desktop, Zeilen des runden „+“-Knopfs) öffnet die Wahl der Art (Einzel-To-Do, Liste, Themenkarte) und darunter
   kompakt „Wiederholen“ mit Täglich, jedem 2. oder 3. Tag oder Wochentagen. Anders als am Haken trägt ein Tipp auf eine Art nichts ein:
   Er merkt sich die Wahl für das nächste Eintragen aus diesem Feld (entryChoice), und das Menü bleibt offen, damit
   man noch die Wiederholung einstellen kann. Zu geht es mit einem weiteren Tipp aufs „+“ (oder daneben, Escape).
   Solange eine Wahl gilt, steht statt des „+“ das Symbol der Art. createEntry verbraucht die Wahl. */
// Unter „Wiederkehrend“ steht „Getimt“ mit einem Datum (choice.due, 'JJJJ-MM-TT'); beides zugleich geht nicht.
let entryChoice = null;   // { key, kind: null | 'single' | 'list' | 'theme', rep: null | { daily: bool, every: 1 | 2 | 3, days: [0–6] }, due: null | 'JJJJ-MM-TT' }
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
const kindRepText = rep => rep.daily ? (rep.every > 1 ? `jeden ${rep.every}. Tag` : 'täglich') : 'jede Woche ' + [...rep.days].sort().map(d => WEEKDAY_NAMES[d]).join(', ');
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
    + pressed(rep.daily && !(rep.every > 1), 'data-act="kindmode" data-v="daily"', 'Täglich')
    + pressed(rep.daily && rep.every === 2, 'data-act="kindmode" data-v="every2" aria-label="Jeden zweiten Tag"', '2. Tag')
    + pressed(rep.daily && rep.every === 3, 'data-act="kindmode" data-v="every3" aria-label="Jeden dritten Tag"', '3. Tag')
    + pressed(!rep.daily, 'data-act="kindmode" data-v="weekly" aria-label="An Wochentagen"', 'Woche') + `</div>`
    + (rep.daily ? '' : `<div class="kdays" role="group" aria-label="Wochentage">`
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
 const choice = { key, kind: old ? old.kind : null, rep: old && old.rep ? { daily: old.rep.daily, every: old.rep.every || 1, days: [...old.rep.days] } : null, due: old ? old.due || null : null };
 const act = button.dataset.act;
 if (act === 'kindpick') choice.kind = choice.kind === button.dataset.kind ? null : button.dataset.kind;
 else if (act === 'kindrep') { choice.rep = choice.rep ? null : { daily: true, every: 1, days: [weekdayOfKey(todayKey())] }; if (choice.rep) choice.due = null; }
 else if (act === 'kinddue') { choice.due = choice.due ? null : addDaysToKey(todayKey(), 1); if (choice.due) choice.rep = null; }
 else if (act === 'kindmode' && choice.rep) {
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
// Datum von „Getimt“ im Menü am „+“: nur merken, das Menü bleibt, wie es ist (sonst ginge die Datumswahl zu)
document.addEventListener('change', event => {
 const field = event.target;
 if (!field.matches || !field.matches('.kindmenu .kdate')) return;
 const choice = choiceFor(field.closest('.kindmenu').dataset.key);
 if (!choice || !DAY_KEY_PATTERN.test(field.value)) return;
 choice.due = field.value < todayKey() ? todayKey() : field.value;
 syncKindButtons();
});
// Der Klick, der beim Loslassen nach dem langen Drücken auf den Haken noch kommt, trägt nichts ein
let tickHeld = null;
document.addEventListener('click', event => {
 if (!tickHeld) return;
 const held = tickHeld;
 tickHeld = null;
 if (held.contains(event.target)) { event.stopPropagation(); event.preventDefault(); }
}, true);
function holdSubmitTick(event) {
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
}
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
function shiftEnterAsTheme(event) {
 const input = event.target;
 if (event.key !== 'Enter' || !event.shiftKey || !input.matches || !input.matches('#qin, .fabin, .colnewin, .daynewin')) return;
 event.preventDefault();
 event.stopImmediatePropagation();
 if (!input.value.trim()) return;
 themeSource = input;
 addAsTheme();
}
// Feld am Spaltenende: Beim Aufklappen auch die Zeile mit „+“ und Haken in den sichtbaren Teil der Spalte holen
document.addEventListener('focusin', event => {
 if (event.target.matches?.('.colnewin, .daynewin')) event.target.parentElement.scrollIntoView({ block: 'nearest' });
});
function colNewAdd(input, asTheme = false) {
 const { cat, area } = input.dataset;
 const task = enterEntry(input, { cat, area }, asTheme);
 if (!task) return;
 refocusAfterEntry(task, `#acc .colnewin[data-cat="${CSS.escape(cat)}"][data-area="${CSS.escape(area)}"]`);
}

// Desktop: Feld unter einer Tagesspalte. Enter = neues To-Do für diesen Tag, unten in der Spalte. Wie die
// Schnelleingabe im Tagesplan fragt es (bei mehr als einem Bereich) zuerst nach dem Bereich und legt das To-Do in
// dessen Sammlung (ohne Sammlung: erste Kategorie).
function dayNewAdd(input, bereichId, asTheme = false) {
 if (!input.value.trim()) { input.focus({ preventScroll: true }); return; }
 const headDay = input.dataset.day;
 if (enterDayHead(input, headDay)) { refocusAfterEntry({}, `#daylist .daynewin[data-day="${CSS.escape(headDay)}"]`); return; }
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
function dayNewInputKeys(event) {
 const input = event.target;
 if (!input.matches || !input.matches('.daynewin')) return;
 event.stopPropagation();
 if (event.key === 'Escape') { input.value = ''; input.blur(); return; }
 if (event.key !== 'Enter') return;
 event.preventDefault();
 dayNewAdd(input);
}
// Punkt direkt bearbeiten: Enter speichert, Escape bricht ab, leer = löschen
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
/* ---------- Text an Ort und Stelle bearbeiten (gemeinsamer Kern) ----------
   editInPlace gilt für To-Do-Text, Listenpunkt, Kartenthema sowie Bereichs- und Kategorienamen. Überall gleich:
   - Enter oder woanders hintippen speichert, Escape bricht ab
   - gespeichert wird nur, was sich geändert hat (mit Rückgängig), danach wird neu angezeigt
   - neben dem Feld optional ⋯ (speichert erst, dann öffnet es das Menü) und Mülleimer (löscht, ohne zu speichern)
   - Tippen ins Feld löst nichts dahinter aus (kein Auf-/Zuklappen, kein Ziehen)
   Was „leer“ bedeutet, sagt jede Stelle selbst (empty): 'keep' = alter Text bleibt, 'allow' = leer speichern
   (Listenpunkt: weg, Kartenthema: kein Kopf mehr).
   o = { value, label, save(text), empty, after(text), name, placeholder, selectAll, editClass,
         menu: { run, title, label, cls }, trash: { run, title } }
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
 const store = () => {
  const text = field.value.trim();
  if (text === o.value || (!text && o.empty !== 'allow')) return null;
  undoSnapshot = snapshot();
  o.save(text);
  save();
  return text;
 };
 const commit = () => {
  if (finished) return null;
  finished = true;
  return store();
 };
 const finish = keep => {
  if (finished) return;
  finished = true;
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
 if (o.menu) {
  const m = o.menu;
  button(m.cls || 'mini linkbtn editpen editdots', ICON_DOTS, m.title || 'Alle Aktionen', m.label, () => { commit(); render(); m.run(); })
   .setAttribute('aria-haspopup', 'menu');
 }
 if (o.trash) button('mini del editdel', ICON_TRASH, o.trash.title || 'Löschen', o.trash.label, () => { finished = true; o.trash.run(); });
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
  + `<label class="lbl">Farbe <small>für alle Pausenbalken</small></label><div class="swatches">${colorChoicesHtml(color, COLORS)}</div>`
  + `<p class="ovsub">Blass</p><div class="swatches pale">${colorChoicesHtml(color, PALE_COLORS)}</div>`
  + `<p class="ovsub">Bunt</p><div class="swatches bright">${colorChoicesHtml(color, BRIGHT_COLORS)}</div>`
  + `<p class="ovsub">Pastell</p><div class="swatches pastel">${colorChoicesHtml(color, PASTEL_COLORS)}</div>`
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
// Löschen (Mülleimer beim Bearbeiten)
function removeHead(head) {
 const kind = getColHead(head.id) ? 'Zwischenüberschrift' : 'Abschnitt';
 undoSnapshot = snapshot();
 deleteHead(head.id);
 save();
 render();
 toast(`${kind} „${esc(head.t || 'Abschnitt')}“ gelöscht.`, true);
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
function renameInPlace(el, value, label, commit, { onMenu, onDelete } = {}) {
 if (!el || el.querySelector('.renin')) return;
 editInPlace(el, {
  value, label, name: true, selectAll: true, empty: 'keep', editClass: 'renaming', save: commit,
  menu: onMenu && { run: onMenu, cls: 'mini linkbtn editdots' },
  trash: onDelete && { run: onDelete }
 });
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
  { onMenu: () => kategorieActions(bereichId, kategorieId),
   onDelete: kategorie === sammlungOf(bereich) ? undefined : () => deleteKategorie(bereichId, kategorieId) });
}
// Text eines To-Dos direkt an Ort und Stelle bearbeiten (editInPlace). Daneben ⋯ (Overlay todoActions) und Mülleimer.
// Die „+“-Linien gehören nicht dazu, die zeigt ein einfacher Tipp (tapTodoText).
function startRename(titleEl) {
 const task = getTask(titleEl.dataset.id);
 if (!task || titleEl.querySelector('.tinput')) return;
 hidePlusLines();
 let becameList = false;
 editInPlace(titleEl, {
  value: task.t, label: 'Text bearbeiten', empty: 'keep',
  save: text => { becameList = !isList(task) && LIST_PATTERN.test(text); task.t = text; ensureList(task); },
  after: () => {
   toast(becameList ? 'Jetzt eine Liste. Punkte unten eintippen.' : 'Gespeichert.', true);
   if (becameList) focusListInput(task.id);
  },
  menu: { run: () => todoActions(task.id), title: 'Verschieben, Abhängigkeit', label: 'Menü: Verschieben, Abhängigkeit' },
  trash: { run: () => deleteWithUndo(task.id), label: `${task.t} löschen` }
 });
 const item = titleEl.closest('.titem');
 // auch im Tagesplan (nicht an kommenden Wiederholungen, die nur Vorschau sind)
 if (item && cardOf(task) && !item.closest('.rnext')) {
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
 syncNotizpanel();
 if (!plusOpen) return;
 const { id, mirror, view } = plusOpen;
 plusOpen = null;
 const item = view === state.view && document.querySelector(`#acc .titem${mirror ? '.mirror' : ':not(.mirror)'}[data-id="${CSS.escape(id)}"]`);
 const title = item && item.querySelector('.t[data-act="rename"]');
 if (title) showPlusLines(item, title);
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
 const circleX = item.querySelector('.check').getBoundingClientRect().left - edge;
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
 item.before(line('before', 'To-Do davor'));
 item.after(line('after', 'To-Do danach'), line('parallel', 'To-Do parallel'));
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
// Daneben ⋯ (Overlay der Karte) und Mülleimer (ganze Karte löschen).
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
 editInPlace(head, {
  value: card.t || '', label: 'Kartenthema', placeholder: 'Kartenthema', empty: 'allow',
  save: text => { card.t = text; card.theme = true; },
  menu: { run: () => cardActions(cardId), title: 'Menü der Karte' },
  trash: { run: () => deleteWithUndo(cardId), title: 'Ganze Karte löschen' }
 });
}
// Meine Power-Liste, Teil 10: Abläufe: Abhaken, Löschen, Verschieben, Art eines To-Dos.
// Alle Teile teilen sich einen Namensraum; die Reihenfolge steht in index.html (siehe DEVELOPING.md).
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
 input.addEventListener('keydown', event => {
  event.stopPropagation();
  if (event.key === 'Enter') { event.preventDefault(); finish(true); }
  if (event.key === 'Escape') { event.preventDefault(); finish(false); }
 });
 input.addEventListener('blur', () => finish(true));
 input.addEventListener('click', event => event.stopPropagation());
}
// Eingabefeld für ein neues To-Do auf der Karte cardId. kind/refId wie bei hookTodo.
// Enter legt an und öffnet gleich das nächste Feld (davor: wieder davor, sonst hinter dem neuen).
function openTodoInsert(cardId, kind, refId) {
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
 const label = { before: 'To-Do davor', after: 'To-Do danach', parallel: 'To-Do parallel' }[kind] || 'Neues To-Do';
 box.innerHTML = `<input class="tinput" placeholder="${label}" aria-label="${label}" autocomplete="off" enterkeyhint="done">`;
 const ref = getTask(refId);
 if (kind === 'before' && itemOf(refId)) itemOf(refId).before(box);
 else if (itemOf(refId)) itemOf(refId).after(box);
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
  const task = insertTodo(text, target, kind, refId);
  // Im Tagesplan vor ein Einzel-To-Do gesetzt: Die beiden bleiben ein Paar ohne Kopf (normalizeCards)
  if (inHeute && kind === 'before' && !isTheme(target) && todosOf(target).length === 2) target.paar = true;
  if (inHeute) planInsertedLikeRef(task, getTask(refId), kind, getTask(cardEl.dataset.id));
  save();
  if (isList(task)) { render(); focusListInput(task.id); return; }
  // Das nächste Feld „davor“ kommt vor das eben angelegte To-Do (vorher landete es dahinter)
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
// Neues To-Do über die „+“-Linien im Tagesplan kommt an denselben Tag wie das To-Do, an dem es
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
