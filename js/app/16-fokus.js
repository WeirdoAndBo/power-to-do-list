// Meine Power-Liste, Teil 16: Fokusmodus. Wird vor Teil 14 (Start) geladen, siehe index.html.
// Alle Teile teilen sich einen Namensraum; die Reihenfolge steht in index.html (siehe DEVELOPING.md).
/* ---------- Fokusmodus ----------
   Ein ruhiges, einfarbiges Overlay (#fokus) über der ganzen App. Es zeigt genau ein To-Do oder eine ganze Themenkarte.
   - Farbe: der Bereich (--c), Ton in Ton. Schrift schwarz oder weiß nach Kontrast (--on, wie bei den Plus-Linien).
   - To-Do: Abhak-Kreis, Titel, darunter klein das Kartenthema (wie im Tagesplan), bei einer Liste alle Punkte zum
     Abhaken, die Kette (eingeklappt) und die Notiz.
   - Listen stehen erst ganz da. Der Pfeil-Chip hinter dem Titel (mit „erledigt/alle“, wie .lchip in der App) klappt
     die Punkte zu und wieder auf. Das gilt nur im Fokus (fokusListenZu) und ändert nichts an der Liste in der App.
   - Themenkarte: Thema als Titel, darunter die startklaren To-Dos der Karte in ihrer Reihenfolge als schlichte Zeilen zum
     Abhaken. Was noch wartet, ist erst eingeklappt, der Pfeil am Startklaren davor klappt es auf und wieder zu
     (fokusFolgeOffen, nur im Fokus), Ketten mit denselben Linien wie auf der Karte. Ziehen sortiert um und in Ketten
     (dragFokusZeile). Listen erst ganz, einklappbar wie beim To-Do. Dann die Notiz der Karte.
   - Unten: „Muss dafür etwas vorher passieren?“ Bei einem To-Do gilt der Eintrag nur für den Moment und kann etwas ganz
     anderes sein (Schreibtisch aufräumen). Er bekommt darum eine eigene Karte ohne Kopf direkt davor (task.vor, siehe
     fokusVorher) und steht sofort im Fokus. Es entsteht keine Themenkarte. Bei einer Themenkarte kommt er oben auf die Karte.
     Der Pfeil an der Frage klappt alle Fragen in fester Reihenfolge aus, warum es gerade nicht klappt (FOKUS_GRUENDE): keine Zeit
     (späterer Abschnitt von heute oder anderer Tag, getimt), blockiert (erst ein anderes To-Do von heute, ein neues oder eine Pause, danach kommt das To-Do zurück)
     und zu groß (wird zur Themenkarte).
   - Rechts unten der runde „+“-Knopf vom Desktop (#fab): Einfälle in die Sammlung eines Bereichs, ohne den Fokus zu
     verlassen. Vorausgewählt ist der Bereich im Fokus.
   - Oben links „Rückgängig“ (immer sichtbar), oben rechts × zum Verlassen, rechts in der Mitte ein kleiner Pfeil:
     zum nächsten To-Do springen, ohne abzuhaken.
   Reihenfolge nach dem Abhaken (fokusNachAbhaken): zuerst der nächste Schritt (fokusKette), sobald er startklar ist,
   danach das oberste machbare To-Do des Tagesplans (fokusQueue). Ist nichts mehr machbar: ein ruhiger Abschluss.
   Der Pausenscreen („blockiert“ → Pause, oder Tipp auf einen Pausenbalken) steht in 17-pause.js.
   Starten: Play-Knopf rechts an jedem heutigen To-Do im Tagesplan und „Fokus starten“ im Menü ⋯ jedes To-Dos und jeder Karte
   (Overlay und Rechtsklick, auch in der Übersicht). Nichts davon wird gespeichert: Nach dem Neuladen ist der Fokus zu. */
const ICON_PLAY = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.6v12.8a1 1 0 0 0 1.5.86l10.2-6.4a1 1 0 0 0 0-1.72L9.5 4.74A1 1 0 0 0 8 5.6z"/></svg>';
const ICON_UNDO = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>';
const ICON_FOKUS_CHECK = '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const ICON_ARROW_UP = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';
const ICON_PAUSE = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>';
const ICON_WEITER = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

let fokusId = null;          // To-Do oder Themenkarte im Fokus (null = Fokus zu)
let fokusFertig = false;     // Abschluss: nichts mehr machbar
let fokusKetteOffen = false; // Kette aufgeklappt (Standard: zu)
const fokusListenZu = new Set(); // Listen, deren Punkte im Fokus eingeklappt sind (Standard: offen, nur bis der Fokus zugeht)
const fokusFolgeOffen = new Set(); // To-Dos einer Themenkarte, deren wartende Nachfolger aufgeklappt sind (Standard: zu, nur bis der Fokus zugeht)
let fokusSchritte = [];      // für „Rückgängig“: [{ snap, id, grund }] vor jedem Abhaken, Eintragen und Weiterspringen
let fokusGrund = 'davor';    // gewählte Frage unter der Notiz (FOKUS_GRUENDE), bei jedem neuen To-Do wieder die erste
let fokusFragenOffen = false; // Liste der anderen Fragen ausgeklappt
let fokusKalender = null;    // „Nicht genug Zeit“: aufgeklappter Kalender, erster Tag des gezeigten Monats (null = zu)
let fokusZeitpunkt = null;   // „Nicht genug Zeit“: gewählt, aber noch nicht bestätigt: { day } oder { head } (id des Abschnitts)
let fokusPause = false;      // „blockiert“: Pause statt des To-Dos (fokusId bleibt, danach geht es damit weiter)
let fokusBalken = null;      // Pausenscreen über einen Pausenbalken im Tagesplan: dessen ID (ohne To-Do, siehe 17-pause.js)
const fokusZurueck = new Map(); // „blockiert“: ID des anderen To-Dos → ID des To-Dos, das danach wieder in den Fokus kommt
let fokusGeteilt = null;     // „zu groß“: { id: neue Themenkarte, needs, danach }, siehe fokusTeilen
let fokusNoteTimer = 0;
let fokusBusy = false;       // während der Abhak-Animation keine zweite Aktion

const fokusOpen = () => !!(fokusId || fokusFertig || fokusBalken);
// Machbare To-Dos des Tagesplans (heute und Übriggebliebenes von vorher), in der Reihenfolge des Tagesplans.
// Ein Päckchen (ganze Themenkarte im Tagesplan, dayPackages) kommt als Ganzes dran: statt seiner To-Dos die Karte.
function fokusQueue() {
 const today = todayKey();
 const packOf = new Map(dayPackages().flatMap(({ card, todos }) => todos.map(t => [t.id, card])));
 const list = allTasks().filter(t => t.today && !t.done && !isWaiting(t) && shownDayOf(t) <= today);
 const items = [...new Set(list.map(t => packOf.get(t.id) || t))];
 return dayPlanOrder(items.map(t => [t, false])).map(([t]) => t);
}
// Was nur für den Moment vor task gesetzt wurde (Feld vor = ID von task), samt dem, was wiederum davor kam. Erledigtes
// zählt nur am selben Tag noch als Schritt. seen schützt vor Kreisen (nur nach einem Abgleich denkbar).
function fokusVorher(task, seen = new Set([task])) {
 return allTasks().filter(t => t.vor === task.id && (!t.done || t.doneAt >= dayStart())).sort((a, b) => a.created - b.created)
  .flatMap(t => seen.has(t) ? [] : [...fokusVorher(t, seen.add(t)), t]);
}
// Alle Schritte rund um task, von oben nach unten: die Kette auf seiner Karte, dazu vor jedem Glied das, was im Fokus
// davor gesetzt wurde. Erledigte Glieder davor stehen abgehakt mit drin, danach kommen nur offene. Gehen nach einem
// Glied davor mehrere Zweige ab, zählen auch die Zweige neben task (offen und erledigt).
function fokusKette(task) {
 // Steht task selbst nur für den Moment vor einem anderen To-Do, zählt dessen Kette
 let ziel = task;
 const weg = new Set([task]);
 for (let t = getTask(task.vor); t && !weg.has(t); t = getTask(t.vor)) { weg.add(t); if (!t.done) ziel = t; }
 const up = new Set();
 for (let t = chainPrev(ziel); t && !up.has(t); t = chainPrev(t)) up.add(t);
 const down = new Set([ziel]);
 for (const t of down) chainNexts(t).forEach(n => { if (!n.done) down.add(n); });
 const alle = new Set([...up, ...down]);
 for (const t of alle) if (!down.has(t)) chainNexts(t).forEach(n => alle.add(n));
 const kette = [...alle].sort(byOrd).flatMap(t => [...fokusVorher(t), t]);
 return kette.includes(task) ? kette : [task];
}
// Themenkarte im Fokus: noch etwas offen?
const fokusIsCard = task => !!task && isCard(task);
const fokusOffen = task => !!task && (fokusIsCard(task) ? openTodosOf(task).length > 0 : !task.done);

// Play-Knopf rechts an einem To-Do oder Päckchen im Tagesplan (wo er steht, entscheidet fokusPlayFor)
const fokusPlayHtml = task => `<button class="fkplay" data-act="fokus" data-id="${task.id}" aria-label="Fokus: ${esc(shownTitle(task))}" title="Fokus starten">${ICON_PLAY}</button>`;

// Zurück zur Standardfrage, Liste zu, keine Pause
function fokusFrageZu(grund = 'davor') {
 fokusGrund = grund;
 fokusFragenOffen = false;
 fokusKalender = null;
 fokusZeitpunkt = null;
 fokusPause = false;
 fokusBalken = null;
 pauseVorbei = false;
}
function startFokus(id) {
 let task = getTask(id);
 // Karte ohne Thema (Einzel-To-Do): ihr To-Do
 if (fokusIsCard(task) && !isTheme(task)) task = openTodosOf(task)[0] || null;
 if (!fokusOffen(task)) {
  toast('Hier ist nichts mehr offen.', false, true);
  return;
 }
 document.querySelectorAll('.ctxmenu').forEach(menu => menu.remove());
 if (fabOpen) setFabOpen(false, false);
 fokusId = task.id;
 fokusFertig = false;
 fokusKetteOffen = false;
 fokusListenZu.clear();
 fokusFolgeOffen.clear();
 fokusSchritte = [];
 fokusFrageZu();
 fokusZurueck.clear();
 fokusGeteilt = null;
 renderFokus();
 $('#fokus .fkcheck, #fokus .fkzeile .fkrund')?.focus({ preventScroll: true });
}
function closeFokus() {
 flushFokusNote();
 fokusId = null;
 fokusFertig = false;
 fokusSchritte = [];
 fokusFrageZu();
 if (fabOpen) setFabOpen(false, false);
 renderFokus();
 render();
}
// „Zurück“ am Handy schließt zuerst den Fokus (backAtHome)
function closeFokusOnBack() {
 if (!fokusOpen()) return false;
 closeFokus();
 return true;
}
// Der „+“-Knopf schlägt im Fokus den Bereich vor, aus dem das To-Do bzw. die Karte stammt (sonst den offenen Bereich)
function fabPreferredCat() {
 const task = fokusId && getTask(fokusId);
 return (task && bereicheOf(task)[0]) || state.openCat || '';
}

// Text eines To-Dos oder Thema der Karte im Fokus. Doppeltipp bearbeitet ihn wie überall in der App (editInPlace),
// Rückgängig im Fokus nimmt die Änderung zurück.
const fokusTextHtml = task => `<span class="fktext" data-fk="text" data-id="${task.id}" title="Doppelt tippen: Text bearbeiten">${linkText(isCard(task) ? task.t : shownTitle(task))}</span>`;
function startFokusTextEdit(el) {
 const task = getTask(el.dataset.id);
 if (!task || fokusBusy || el.querySelector('.tinput')) return;
 flushFokusNote();
 editInPlace(el, {
  value: task.t, label: isCard(task) ? 'Kartenthema bearbeiten' : 'Text bearbeiten', empty: 'keep',
  save: text => {
   fokusSchritte.push({ snap: undoSnapshot, id: fokusId, grund: fokusGrund });
   task.t = text;
   if (!isCard(task)) ensureList(task);
  }
 });
}
// Pfeil-Chip hinter dem Titel einer Liste: zeigt „erledigt/alle“ und klappt die Punkte im Fokus auf und zu
function fokusListChipHtml(task) {
 if (!isList(task)) return '';
 const points = listPoints(task);
 if (!points.length) return '';
 const zu = fokusListenZu.has(task.id);
 return ` <button type="button" class="fklchip${zu ? '' : ' offen'}" data-fk="lfold" data-id="${task.id}" aria-expanded="${!zu}"`
  + ` aria-label="${esc(shownTitle(task))}: Punkte ${zu ? 'aufklappen' : 'zuklappen'}" title="${zu ? 'Punkte zeigen' : 'Punkte zuklappen'}">`
  + `<small>${points.filter(item => item.done).length}/${points.length}</small>${ICON_CHEVRON}</button>`;
}
// Ein Punkt zum Abhaken. Die ganze Zeile ist der Knopf. Steht ein Weblink darin, ist nur der Kreis der Knopf (ein Link
// in einem Knopf lässt sich nicht überall öffnen), ein Tipp auf den übrigen Text hakt trotzdem ab.
function fokusPunktHtml(task, item) {
 const act = `data-fk="lcheck" data-id="${task.id}" data-i="${item.id}"`;
 const box = `type="button" role="checkbox" aria-checked="${!!item.done}"`;
 return hasLink(item.t)
  ? `<div class="fklpunkt" ${act}><button ${box} class="fkrund klein" aria-label="${esc(item.t)}">${ICON_TICK}</button><span>${linkText(item.t)}</span></div>`
  : `<button ${box} class="fklpunkt" ${act}><span class="fkrund klein" aria-hidden="true">${ICON_TICK}</span><span>${esc(item.t)}</span></button>`;
}
// Punkte einer Liste zum Abhaken (außer eingeklappt)
function fokusListeHtml(task) {
 if (!isList(task) || fokusListenZu.has(task.id)) return '';
 const pick = isPickList(task);
 const items = listShownOrder(task);
 if (!items.length) return '';
 return `<ul class="fkliste">${items.map(item => isListHeading(item)
  ? `<li class="fklkopf">${linkText(headingText(item))}</li>`
  : `<li class="${item.done ? (pick ? 'an' : 'erledigt') : ''}">${fokusPunktHtml(task, item)}</li>`).join('')}</ul>`;
}
// Eine schlichte Zeile auf einer Themenkarte im Fokus (Kreis, Text, bei Listen die Punkte). row = ihr Platz im Baum
// (rowTree): .ku / .kd = Linie nach oben / unten, .neu = hier beginnt etwas Unabhängiges, .fkrl = Linien der Zweige.
// folgen = wie viele wartende To-Dos an ihm hängen (Pfeil zum Einklappen)
function fokusZeileHtml(row, folgen) {
 const { task, depth, rails } = row;
 const wartet = isWaiting(task);
 const cls = `${wartet ? ' wartet' : ''}${row.up ? ' ku' : ''}${row.down ? ' kd' : ''}${row.start ? ' neu' : ''}`;
 return `<li class="fkzeile${cls}" data-id="${task.id}" style="--d:${depth}">${rails.map(([col, kind]) => `<i class="fkrl ${kind}" style="--r:${col}${depth - col > 1 ? `;--w:${depth - col}` : ''}" aria-hidden="true"></i>`).join('')}<div class="fkzkopf">`
  + `<button type="button" class="fkrund" data-fk="tdone" data-id="${task.id}" aria-label="„${esc(shownTitle(task))}“ abhaken">${ICON_TICK}</button>`
  + `<span class="fkztext">${fokusTextHtml(task)}${wartet && !row.waits ? ` <small>${isLocked(task) ? esc(unlockText(task.sperreBis)) : 'wartet noch'}</small>` : ''}</span>${folgen ? fokusFolgeHtml(task, folgen) : ''}${fokusListChipHtml(task)}</div>${fokusListeHtml(task)}</li>`;
}
// Kleiner Pfeil mit Anzahl hinter dem Text, wie .fcount auf den Karten: klappt die wartenden To-Dos dahinter auf und zu
function fokusFolgeHtml(task, n) {
 const zu = !fokusFolgeOffen.has(task.id);
 const label = zu ? `${n} folgende${n > 1 ? '' : 's'} To-Do${pluralS(n)} zeigen` : 'Folgende To-Dos einklappen';
 return `<button type="button" class="fkfolge${zu ? '' : ' offen'}" data-fk="folge" data-id="${task.id}" aria-expanded="${!zu}" aria-label="${label}" title="${label}">${ICON_CHEVRON}<small>${n}</small></button>`;
}
// Offene To-Dos einer Themenkarte im Fokus: { shown, followers }, siehe visibleTodos. Anders als dort hängt auch
// Wartendes ganz oben an einem startklaren To-Do (dem ersten), damit eingeklappt wirklich nur Startklares dasteht.
// Ist gar nichts startklar, steht das erste To-Do da.
function fokusSichtbar(card) {
 const todos = openTodosOf(card);
 const erstes = todos.find(t => !isWaiting(t));
 const { followers } = visibleTodos(erstes ? [erstes, ...todos.filter(t => t !== erstes)] : todos, true);
 const zu = new Set([...followers].flatMap(([id, folgen]) => fokusFolgeOffen.has(id) ? [] : folgen));
 return { shown: todos.filter(t => !zu.has(t)), followers };
}
// Klappt auf, worunter das To-Do id eingeklappt ist. Gibt zurück, was aufgeklappt wurde (oder undefined).
function fokusFolgeAuf(card, id) {
 const anker = [...fokusSichtbar(card).followers].find(([, folgen]) => folgen.some(t => t.id === id))?.[0];
 if (!anker || fokusFolgeOffen.has(anker)) return undefined;
 fokusFolgeOffen.add(anker);
 return anker;
}
function fokusZeilenHtml(card) {
 const { shown, followers } = fokusSichtbar(card);
 const rows = rowTree(shown.map(task => ({ task, key: '' })));
 return `<ul class="fkzeilen">${rows.map(row => fokusZeileHtml(row, followers.get(row.task.id)?.length)).join('')}</ul>`;
}
const fokusNotizHtml = (item, label) => noteFieldHtml(`<textarea class="fknotiz" data-id="${item.id}" rows="2" placeholder="Notiz …" aria-label="${label}">${esc(item.note || '')}</textarea>`, 'fknotiz', item.note || '');
function fokusKarteHtml(card) {
 return `<div class="fkmitte fkkarte"><p class="fkart">Themenkarte</p><h2 class="fktitel">${fokusTextHtml(card)}</h2>${fokusZeilenHtml(card)}`
  + `${fokusNotizHtml(card, 'Notiz zu dieser Themenkarte')}${fokusFrageHtml(card)}</div>`;
}
/* Zeile einer Themenkarte im Fokus ziehen, wie auf der Karte in der Übersicht (dragTodo): dazwischen = parallel,
   auf ein To-Do = in die Kette, ein Stück nach rechts = neuer Zweig. Schon beim Ziehen steht die Karte so da, wie sie nach dem Loslassen aussähe. */
function dragFokusZeile(event, item) {
 const id = item.dataset.id;
 const task = getTask(id);
 const card = getTask(fokusId);
 const liste = item.closest('.fkzeilen');
 if (!task || !fokusIsCard(card) || fokusBusy) return;
 let target = null, indent = null, vorschau = null, key = '';
 const weg = () => { vorschau?.remove(); vorschau = null; liste.classList.remove('fkweg'); };
 // Ablegen zur Probe, zeichnen, zurück (trialRun). null = geht nicht
 const probe = t => trialRun(() => {
  if (placeTodo(id, card.id, t.refId, t.side, t.chain) !== true) return null;
  normalizeCards();
  if (getTask(id)?.in !== card.id) return null;
  const tpl = document.createElement('template');
  // Landet es unter einem eingeklappten To-Do, ist dieses in der Vorschau aufgeklappt
  const auf = fokusFolgeAuf(getTask(card.id), id);
  tpl.innerHTML = fokusZeilenHtml(getTask(card.id));
  if (auf) fokusFolgeOffen.delete(auf);
  const zeile = tpl.content.querySelector(`.fkzeile[data-id="${CSS.escape(id)}"]`);
  zeile.classList.add('fkprobe');
  zeile.querySelector('.fkzkopf').insertAdjacentHTML('beforeend', `<em>${esc(dropLabel(t, getTask(id)))}</em>`);
  return tpl.content.firstElementChild;
 });
 startDrag(event, {
  source: item,
  mode: 'ghost',
  ghost: dragTag(shownTitle(task), colorOf(card)),
  move({ x, y }) {
   const items = [...(vorschau || liste).querySelectorAll('.fkzeile')].filter(el => el.dataset.id !== id);
   if (!items.length) return;
   indent = dropIndent(indent, card.id, x);
   target = todoDropAt(id, card.id, items, vorschau?.querySelector('.fkprobe').getBoundingClientRect(), indent, target, y);
   const jetzt = [target.refId, target.side, target.chain].join('|');
   if (jetzt === key) return;
   key = jetzt;
   const neu = probe(target);
   weg();
   if (!neu) { target = null; return; }
   vorschau = neu;
   liste.classList.add('fkweg');
   liste.after(vorschau);
  },
  end: weg,
  drop() {
   if (!target) return;
   const before = snapshot();
   if (placeTodo(id, card.id, target.refId, target.side, target.chain) !== true) { state = JSON.parse(before); return; }
   normalizeCards();
   if (snapshot() === before) return;
   undoSnapshot = before;
   fokusSchritte.push({ snap: before, id: card.id, grund: fokusGrund });
   fokusFolgeAuf(getTask(card.id), id);
   if (document.activeElement?.closest('#fokus')) document.activeElement.blur();
   save();
   render();
  }
 });
}
function fokusToDoHtml(task) {
 const card = cardOf(task);
 const theme = card && hasHead(card) ? `<p class="fkthema">${linkText(card.t)}</p>` : '';
 const kette = fokusKette(task);
 const pos = kette.indexOf(task);
 const ketteHtml = kette.length < 2 ? '' :
  `<div class="fkkette"><button type="button" class="fkketteknopf" data-fk="kette" aria-expanded="${fokusKetteOffen}">`
  + `<span>Schritt ${pos + 1} von ${kette.length}</span>${ICON_CHEVRON}</button>`
  + (fokusKetteOffen ? `<ol class="fkglieder">${kette.map(t => `<li class="${t === task ? 'jetzt' : t.done ? 'erledigt' : isWaiting(t) ? 'wartet' : ''}"${t.done ? ' aria-label="Erledigt: ' + esc(shownTitle(t)) + '"' : ''}>${linkText(shownTitle(t))}</li>`).join('')}</ol>` : '')
  + '</div>';
 const waiting = isLocked(task) ? `<p class="fkhinweis">Noch nicht frei, erst ${esc(unlockText(task.sperreBis))}.</p>` : isWaiting(task) ? '<p class="fkhinweis">Wartet noch auf etwas davor.</p>' : '';
 return `<div class="fkmitte">`
  + `<button type="button" class="fkcheck" data-fk="done" aria-label="„${esc(shownTitle(task))}“ abhaken">${ICON_FOKUS_CHECK}</button>`
  + `<h2 class="fktitel">${fokusTextHtml(task)}${fokusListChipHtml(task)}</h2>${theme}${waiting}${fokusListeHtml(task)}${ketteHtml}`
  + `${fokusNotizHtml(task, 'Notiz zu diesem To-Do')}${fokusFrageHtml(task)}</div>`;
}
// Die Fragen unter der Notiz: frage = steht in der ausgeklappten Liste, dann = Satz dahinter, sobald die
// Frage gewählt und die Liste zu ist, knopf = Pfeil im Feld
const FOKUS_GRUENDE = {
 davor: { frage: 'Muss dafür etwas vorher passieren?', dann: 'Trag es ein.', knopf: 'Davor einfügen' },
 zeit: { frage: 'Ist grade nicht genug Zeit?', dann: 'Plane dein To-Do für einen anderen Zeitpunkt.' },
 leicht: { frage: 'Du bist grade blockiert?', dann: 'Welches andere To-Do fällt dir jetzt leichter?' },
 gross: { frage: 'Ist die Aufgabe zu groß?', dann: 'In welche Teilschritte kannst du sie zerlegen?', knopf: 'Teilschritt anlegen' }
};
// Eine Themenkarte ist schon aufgeteilt. „Zu groß“ gibt es dort nur, solange man sie gerade erst daraus macht.
const fokusGruendeFuer = task => Object.keys(FOKUS_GRUENDE)
 .filter(key => key !== 'gross' || !fokusIsCard(task) || (fokusGeteilt && fokusGeteilt.id === task.id));
const ohneUmbruch = text => esc(text).replace(/To-Dos?/g, '<b>$&</b>');
// Zu: die gewählte Frage mit ihrem zweiten Satz. Ausgeklappt: alle Fragen immer in derselben Reihenfolge, die gewählte
// steht etwas fetter an ihrem Platz und klappt die Liste wieder zu.
function fokusFrageHtml(task) {
 const { frage, dann } = FOKUS_GRUENDE[fokusGrund];
 const gewaehlt = `<button type="button" class="fkfrage" data-fk="frage" aria-expanded="${fokusFragenOffen}" title="Andere Frage wählen">`
  + `<span id="fkfragetext">${ohneUmbruch(fokusFragenOffen ? frage : `${frage} ${dann}`)}</span> ${ICON_CHEVRON}</button>`;
 const liste = () => `<ul class="fkfragen">${fokusGruendeFuer(task).map(key => `<li>${key === fokusGrund ? gewaehlt
  : `<button type="button" data-fk="grund" data-id="${key}">${ohneUmbruch(FOKUS_GRUENDE[key].frage)}</button>`}</li>`).join('')}</ul>`;
 return `<form class="fkdavor">${fokusFragenOffen ? liste() : gewaehlt}`
  // Ausgeklappt verdeckt die Liste die Aktion der gewählten Frage
  + (fokusFragenOffen ? '' : fokusGrund === 'leicht' ? fokusLeichtesHtml(task) : fokusGrund === 'zeit' ? fokusTageHtml(task) : fokusFeldHtml()) + '</form>';
}
// Die Linie mit dem Textfeld, beim Aufteilen mit „+“ vorne
function fokusFeldHtml() {
 return `<div class="fkfeld">${fokusGrund === 'gross' ? `<span class="fkvorne" aria-hidden="true">${ICON_PLUS_ROW}</span>` : ''}`
  + `<input class="fkdavorin" aria-labelledby="fkfragetext" placeholder=" " autocomplete="off" enterkeyhint="done">`
  + `<button type="submit" class="fkdavorok" aria-label="${FOKUS_GRUENDE[fokusGrund].knopf}">${ICON_ARROW_UP}</button></div>`;
}
function toggleFokusFragen() {
 fokusFragenOffen = !fokusFragenOffen;
 if (document.activeElement?.closest('#fokus')) document.activeElement.blur();
 renderFokus();
 $('#fokus .fkfrage')?.focus({ preventScroll: true });
 $('#fokus .fkfragen')?.scrollIntoView({ block: 'nearest' });
}
function waehleFokusGrund(key) {
 if (!FOKUS_GRUENDE[key] || !fokusId) return;
 flushFokusNote();
 fokusFrageZu(key);
 renderFokus();
 // Am Handy nicht gleich die Tastatur öffnen
 $(isTouch() || key === 'zeit' || key === 'leicht' ? '#fokus .fkfrage' : '#fokus .fkdavorin')?.focus({ preventScroll: true });
 $('#fokus .fkdavor')?.scrollIntoView({ block: 'nearest' });
}
const fokusTagText = key => { const d = dateOfKey(key); return `${WEEKDAY_NAMES[weekdayOfKey(key)]} ${d.getDate()}.${d.getMonth() + 1}.`; };
// Abschnitte des Tagesplans, die heute nach dem To-Do kommen (ohne Pausenbalken). Steht es nicht im Plan von heute:
// alle. To-Dos eines Päckchens lassen sich nicht einzeln verschieben, dort gibt es keine.
function fokusSpaeter(task) {
 const today = todayKey();
 if (dayPackages().some(pack => pack.todos.includes(task))) return [];
 const from = task.today && shownDayOf(task) === today ? dayPlace(task) : -Infinity;
 return dayHeadsOn(today).filter(h => !h.pause && h.t && h.order > from).sort((a, b) => a.order - b.order);
}
// Gewählter Zeitpunkt, wie er auf der Linie steht (leer = keiner oder es gibt ihn nicht mehr)
function fokusZeitpunktText() {
 if (!fokusZeitpunkt) return '';
 const { day, head } = fokusZeitpunkt;
 if (head) return getDayHead(head) ? `Heute: ${getDayHead(head).t}` : '';
 if (day <= todayKey()) return '';
 return (day === addDaysToKey(todayKey(), 1) ? 'Morgen, ' : '') + fokusTagText(day);
}
// Zeitpunkt im Kalender gewählt: Kalender zu, Zeitpunkt auf die Linie. Geplant wird erst mit dem Haken.
function waehleFokusZeitpunkt(wahl) {
 fokusZeitpunkt = wahl;
 fokusKalender = null;
 renderFokus();
 $('#fokus [data-fk="zeitok"]')?.focus({ preventScroll: true });
 $('#fokus .fkdavor')?.scrollIntoView({ block: 'nearest' });
}
function fokusZeitpunktPlanen() {
 if (!fokusZeitpunktText()) return;
 if (fokusZeitpunkt.head) fokusInAbschnitt(getDayHead(fokusZeitpunkt.head));
 else fokusVerschieben(fokusZeitpunkt.day);
}
// „Nicht genug Zeit“: Die Linie mit dem Kalender vorne klappt die Auswahl auf: spätere Abschnitte von heute, morgen
// und ein Monatskalender. Der gewählte Zeitpunkt steht dann auf der Linie, erst der Haken rechts plant um.
function fokusTageHtml(task) {
 const wahl = fokusZeitpunktText();
 const linie = `<div class="fkfeld"><button type="button" class="fktagwahl" data-fk="kalender" aria-expanded="${!!fokusKalender}"><span class="fkvorne" aria-hidden="true">${iconSvg('calendar')}</span>${esc(wahl || 'Tag auswählen')}</button>`
  + (wahl ? `<button type="button" class="fkdavorok" data-fk="zeitok" aria-label="${esc(wahl)} bestätigen">${ICON_CHECK_SMALL}</button>` : '') + '</div>';
 if (!fokusKalender) return linie;
 const today = todayKey();
 const morgen = addDaysToKey(today, 1);
 const last = fokusLetzterTag(task);
 const geht = key => key > today && (!last || key <= last);
 const zeilen = fokusSpaeter(task).map(h => `<li><button type="button" data-fk="abschnitt" data-id="${h.id}">Heute: ${esc(h.t)}</button></li>`).join('')
  + (geht(morgen) ? `<li><button type="button" data-fk="tag" data-day="${morgen}">Morgen, ${fokusTagText(morgen)}</button></li>` : '');
 const monat = dateOfKey(fokusKalender);
 const tage = new Date(monat.getFullYear(), monat.getMonth() + 1, 0).getDate();
 const felder = Array.from({ length: tage }, (_, i) => {
  const key = addDaysToKey(fokusKalender, i);
  return `<button type="button" data-fk="tag" data-day="${key}"${i ? '' : ` style="grid-column:${weekdayOfKey(key) + 1}"`}${key === today ? ' class="heute"' : key === fokusZeitpunkt?.day ? ' class="gewaehlt" aria-current="date"' : ''}`
   + ` aria-label="${dateOfKey(key).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}"${geht(key) ? '' : ' disabled'}>${i + 1}</button>`;
 }).join('');
 return `${linie}<div class="fkkalender">${zeilen ? `<ul class="fkandere">${zeilen}</ul>` : ''}`
  + `<div class="fkmonat"><button type="button" class="fkknopf zurueck" data-fk="monat" data-n="-1" aria-label="Voriger Monat"${fokusKalender <= today ? ' disabled' : ''}>${ICON_WEITER}</button>`
  + `<span aria-live="polite">${monat.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}</span>`
  + `<button type="button" class="fkknopf" data-fk="monat" data-n="1" aria-label="Nächster Monat"${last && last < addDaysToKey(fokusKalender, tage) ? ' disabled' : ''}>${ICON_WEITER}</button></div>`
  + `<div class="fktage">${WEEKDAY_NAMES.map(name => `<span aria-hidden="true">${name}</span>`).join('')}${felder}</div></div>`;
}
// Kalender auf- und zuklappen bzw. blättern (n = Monate). Er beginnt mit dem Monat von morgen.
function fokusKalenderZeigen(n) {
 const start = dateOfKey(n ? fokusKalender : addDaysToKey(todayKey(), 1));
 fokusKalender = !n && fokusKalender ? null : dayKeyOf(new Date(start.getFullYear(), start.getMonth() + n, 1, 12));
 renderFokus();
 $(n ? `#fokus [data-fk="monat"][data-n="${n}"]` : '#fokus .fktagwahl')?.focus({ preventScroll: true });
 $('#fokus .fkkalender')?.scrollIntoView({ block: 'nearest' });
}
// „Ich bin blockiert“: alle anderen startklaren To-Dos von heute in der Reihenfolge des Tagesplans als
// kleine Karten, leicht in der Farbe ihres Bereichs, darunter ein Feld für eines, das noch nicht in der Liste steht
// (fokusLeichtesNeu), und eine Pause.
function fokusLeichtesHtml(task) {
 const today = todayKey();
 const list = dayPlanOrder(allTasks().filter(t => t !== task && t.in !== task.id && t.today && !t.done && !isWaiting(t) && shownDayOf(t) <= today).map(t => [t, false]));
 return `<ul class="fkkarten">${list.map(([t]) => `<li><button type="button" data-fk="leicht" data-id="${t.id}" style="--kc:${colorOf(t)}">${esc(shownTitle(t))}</button></li>`).join('')}`
  + `<li><label class="fkneu"><span class="fkneuplus" aria-hidden="true">${ICON_PLUS_ROW}</span>`
  + `<input class="fkdavorin" aria-label="Neues To-Do für heute" placeholder="Neues To-Do" autocomplete="off" enterkeyhint="done">`
  + `<button type="submit" class="fkdavorok" aria-label="Eintragen und damit anfangen">${ICON_ARROW_UP}</button></label></li>`
  + `<li><button type="button" class="fkpause" data-fk="pause" style="--kc:${pauseColor()}">${ICON_PAUSE}Pause machen</button></li></ul>`;
}
function fokusFertigHtml() {
 return `<div class="fkmitte fkende"><div class="fkcheck fertig" aria-hidden="true">${ICON_FOKUS_CHECK}</div>`
  + `<h2 class="fktitel">Geschafft.</h2><p class="fkthema">${fokusQueue().length ? 'Der Rest kommt heute später dran.' : 'Im Tagesplan ist gerade nichts mehr machbar.'}</p>`
  + `<button type="button" class="fkzurueck" data-fk="close">Zurück zum Tagesplan</button></div>`;
}
function renderFokus() {
 let el = $('#fokus');
 let task = fokusId && getTask(fokusId);
 // Themenkarte ohne Namen, die inzwischen wieder ein normales To-Do ist (shrinkUnnamedThemes): weiter mit diesem
 if (fokusIsCard(task) && !isTheme(task) && openTodosOf(task).length) { task = openTodosOf(task)[0]; fokusId = task.id; }
 // Von außen erledigt (anderes Gerät, Rückgängig im Tagesplan …): weiter mit dem Obersten im Tagesplan
 if (fokusId && !fokusOffen(task)) {
  task = fokusQueue()[0] || null;
  fokusId = task ? task.id : null;
  fokusFertig = !task;
  fokusFrageZu();
 }
 const open = fokusOpen();
 document.body.classList.toggle('fokus-on', open);
 if (!open) { if (el) el.remove(); pauseNachZeichnen(); return; }
 if (!el) {
  el = document.createElement('div');
  el.id = 'fokus';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'Fokusmodus');
  document.body.append(el);
  el.addEventListener('click', fokusClick);
  el.addEventListener('submit', fokusSubmit);
  el.addEventListener('input', fokusInput);
  el.addEventListener('pointerdown', pauseUhrZiehen);
 }
 // Nicht neu zeichnen, solange die Uhr im Pausenscreen aufgezogen wird
 if (pauseZug && pauseOffen() && el.querySelector('.pzuhr')) return;
 // Nicht neu zeichnen, solange man in der Notiz oder im Feld unter der Frage tippt (Tastatur bleibt offen)
 const typing = document.activeElement && el.contains(document.activeElement) && document.activeElement.matches('.fknotiz, .fkdavorin');
 if (typing && task && el.dataset.id === task.id) { el.querySelector('.fkundo').disabled = !fokusSchritte.length; return; }
 const pause = fokusBalken || (task && fokusPause);
 const color = pause ? pauseColor() : task ? colorOf(task) : (el.style.getPropertyValue('--c') || GRAY);
 el.style.setProperty('--c', color);
 el.dataset.id = task ? task.id : '';
 const weiter = task && fokusWeiterZiel(task);
 el.innerHTML = `<div class="fkoben">`
  + `<button type="button" class="fkknopf fkundo" data-fk="undo" aria-label="Rückgängig" title="Rückgängig"${fokusSchritte.length ? '' : ' disabled'}>${ICON_UNDO}</button>`
  + (pause ? pauseUhrSchalterHtml() : '<span class="fkname">Fokus</span>')
  + `<button type="button" class="fkknopf fkzu" data-fk="close" aria-label="Fokus verlassen" title="Fokus verlassen">${ICON_CLOSE}</button></div>`
  + (pause ? pauseHtml(task) : !task ? fokusFertigHtml() : fokusIsCard(task) ? fokusKarteHtml(task) : fokusToDoHtml(task))
  + (task && !fokusPause ? `<button type="button" class="fkknopf fkweiter" data-fk="weiter" aria-label="Zum nächsten To-Do springen" title="Nächstes To-Do"${weiter ? '' : ' disabled'}>${ICON_WEITER}</button>` : '');
 fitFokusNote();
 pauseNachZeichnen();
}
function fitFokusNote() {
 const note = $('#fokus .fknotiz');
 if (!note) return;
 note.style.height = 'auto';
 note.style.height = Math.min(note.scrollHeight + 2, Math.round(innerHeight * 0.3)) + 'px';
}
function fokusClick(event) {
 event.stopPropagation();
 const button = event.target.closest('[data-fk]');
 if (!button || button.tagName === 'FORM') return;
 const act = button.dataset.fk;
 if (act === 'text') { if (secondTap(button)) startFokusTextEdit(button); }
 else if (act === 'close') closeFokus();
 else if (act === 'undo') fokusRueckgaengig();
 else if (act === 'done') fokusAbhaken(fokusId);
 else if (act === 'tdone') fokusAbhaken(button.dataset.id);
 else if (act === 'weiter') fokusWeiter();
 else if (act === 'frage') toggleFokusFragen();
 else if (act === 'grund') waehleFokusGrund(button.dataset.id);
 else if (act === 'kalender') fokusKalenderZeigen(0);
 else if (act === 'monat') fokusKalenderZeigen(+button.dataset.n);
 else if (act === 'tag') waehleFokusZeitpunkt({ day: button.dataset.day });
 else if (act === 'abschnitt') waehleFokusZeitpunkt({ head: button.dataset.id });
 else if (act === 'zeitok') fokusZeitpunktPlanen();
 else if (act === 'leicht') fokusLeichtes(getTask(button.dataset.id));
 else if (act === 'pause') fokusPauseStart();
 else if (act === 'timerstopp') { pauseStellen(0); $('#fokus .pzuhr')?.focus({ preventScroll: true }); }
 else if (act === 'uhr') togglePauseUhr();
 else if (act === 'pauseende') fokusZeige(getTask(fokusId));
 else if (act === 'lcheck') { fokusSchritte.push({ snap: snapshot(), id: fokusId }); toggleListItem(button.dataset.id, button.dataset.i); }
 else if (act === 'lfold' || act === 'folge') {
  const id = button.dataset.id;
  const umgeklappt = act === 'lfold' ? fokusListenZu : fokusFolgeOffen;
  if (!umgeklappt.delete(id)) umgeklappt.add(id);
  renderFokus();
  $(`#fokus [data-fk="${act}"][data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
 }
 else if (act === 'kette') {
  fokusKetteOffen = !fokusKetteOffen;
  renderFokus();
  $(`#fokus [data-fk="${act}"]`)?.focus({ preventScroll: true });
 }
}
function fokusInput(event) {
 if (event.target.classList.contains('fknotiz')) {
  fitFokusNote();
  clearTimeout(fokusNoteTimer);
  fokusNoteTimer = setTimeout(flushFokusNote, 500);
 }
}
// Notiz speichern (ohne neu zu zeichnen, die Tastatur bleibt offen)
function flushFokusNote() {
 clearTimeout(fokusNoteTimer);
 const note = $('#fokus .fknotiz');
 const task = note && getTask(note.dataset.id);
 if (!task) return;
 const text = note.value.trim();
 if ((task.note || '') === text) return;
 if (text) task.note = text; else delete task.note;
 save();
}
// Was nach dem Abhaken kommt: nach etwas Leichtem wieder das blockierte To-Do, sonst erst der nächste Schritt (sobald startklar), dann das
// oberste machbare To-Do des Tagesplans. next = der Schritt, der vor dem Abhaken als nächster offen war (fokusKette).
function fokusNachAbhaken(task, next) {
 const blockiert = getTask(fokusZurueck.get(task.id));
 if (fokusOffen(blockiert)) return blockiert;
 if (next && !next.done && !isWaiting(next)) return next;
 return fokusQueue()[0] || null;
}
// Ziel des Pfeils „nächstes To-Do“: das To-Do nach dem aktuellen im Tagesplan, am Ende wieder das oberste.
// Bei einer Themenkarte (oder einem To-Do außerhalb des Tagesplans) das oberste, das nicht im Fokus steht.
function fokusWeiterZiel(task) {
 const all = fokusQueue();
 // Das eigene Päckchen (To-Do im Fokus gehört zu einer Themenkarte im Tagesplan) zählt nicht als „nächstes“
 const pack = !fokusIsCard(task) && all.find(t => isCard(t) && t.id === task.in);
 const others = all.filter(t => t !== task && t !== pack && !(fokusIsCard(task) && t.in === task.id));
 if (!others.length) return null;
 const at = all.indexOf(pack || task);
 return (at >= 0 && all.slice(at + 1).find(t => others.includes(t))) || others[0];
}
function fokusWeiter() {
 const task = fokusId && getTask(fokusId);
 const next = task && fokusWeiterZiel(task);
 if (!next) return;
 flushFokusNote();
 fokusSchritte.push({ snap: null, id: task.id });
 fokusZeige(next);
}
function fokusZeige(task) {
 fokusId = task ? task.id : null;
 fokusFertig = !task;
 fokusKetteOffen = false;
 fokusFrageZu();
 const el = $('#fokus');
 if (el && state.anim) el.classList.add('wechsel');
 renderFokus();
 if (el && state.anim) setTimeout(() => el.classList.remove('wechsel'), 400);
 $('#fokus .fkcheck, #fokus .fkzeile .fkrund')?.focus({ preventScroll: true });
}
// Abhaken im Fokus: das To-Do im Fokus (großer Kreis) oder eine Zeile einer Themenkarte
async function fokusAbhaken(id) {
 const task = getTask(id);
 const shown = fokusId && getTask(fokusId);
 if (!task || task.done || !shown || fokusBusy) return;
 if (isLocked(task)) { toast(lockedToastText(task), false, true); return; }
 fokusBusy = true;
 try {
  flushFokusNote();
  const snap = snapshot();
  const kette = fokusKette(task);
  const next = kette.slice(kette.indexOf(task) + 1).find(t => !t.done);
  // Aufgeklapptes bleibt nach dem Abhaken aufgeklappt, auch wenn es dann am Nächsten hängt
  if (fokusIsCard(shown) && fokusFolgeOffen.has(id)) fokusSichtbar(shown).followers.get(id)?.forEach(t => fokusFolgeOffen.add(t.id));
  const el = $('#fokus');
  if (el && state.anim) {
   const ring = task === shown ? el.querySelector('.fkcheck') : el.querySelector(`.fkrund[data-id="${CSS.escape(id)}"]`);
   ring?.classList.add('an');
   ring?.closest('.fkzeile')?.classList.add('geht');
   await new Promise(resolve => setTimeout(resolve, task === shown ? 380 : 300));
  }
  await toggleDone(task.id);
  if (!getTask(task.id)?.done) return;
  fokusSchritte.push({ snap, id: shown.id });
  // Themenkarte: bleibt im Fokus, bis nichts mehr offen ist
  if (fokusIsCard(shown) && fokusOffen(shown)) { renderFokus(); return; }
  fokusZeige(fokusIsCard(shown) ? fokusQueue()[0] || null : fokusNachAbhaken(task, next));
 } finally { fokusBusy = false; }
}
function fokusSubmit(event) {
 event.preventDefault();
 event.stopPropagation();
 fokusEintragen(event.target.querySelector('.fkdavorin'));
}
// Feld unter der Frage: was mit dem Eintrag passiert, hängt von der gewählten Frage ab
function fokusEintragen(input) {
 const text = input && input.value.trim();
 const ref = fokusId && getTask(fokusId);
 if (!ref || !input) return;
 if (!text) { input.focus({ preventScroll: true }); return; }
 if (fokusGrund === 'gross') fokusTeilen(text);
 else if (fokusGrund === 'leicht') fokusLeichtesNeu(input);
 else fokusDavor(input);
}
// Vor jeder Änderung über die Fragen: Stand für „Rückgängig“ merken
function fokusMerken(ref) {
 flushFokusNote();
 undoSnapshot = snapshot();
 fokusSchritte.push({ snap: undoSnapshot, id: ref.id, grund: fokusGrund });
}
// Letzter Tag, auf den es sich verschieben lässt: das Ende einer begrenzten Wiederholung (null = beliebig)
const fokusLetzterTag = task => isRepeating(task) ? repLastDay(task.rep) : null;
// „Nicht genug Zeit“: weg von heute, auf den gewählten Tag getimt (setDue). An dem Tag kommt es von selbst in den
// Tagesplan; liegt er schon im Zeitraum des Tagesplans, steht es gleich dort. Wiederholtes behält seine Wiederholung und ist
// an dem Tag zusätzlich dran.
function fokusVerschieben(day) {
 const ref = fokusId && getTask(fokusId);
 const last = ref && fokusLetzterTag(ref);
 if (!ref || !DAY_KEY_PATTERN.test(day) || day <= todayKey() || (last && day > last)) return;
 fokusMerken(ref);
 // Einzeln eingeplante To-Dos einer Themenkarte gehen mit
 if (fokusIsCard(ref)) openTodosOf(ref).forEach(t => { if (t.today) t.todayBy = ref.id; });
 if (isRepeating(ref)) {
  setToday(ref.id, false);
  if (!isDueOn(ref.rep, day)) setRepeatExtra(ref, day, true);
 } else {
  setToday(ref.id, false);
  const frei = ref.frei;
  setDue(ref, day);
  delete ref.dueAuto;
  // Auf einer Themenkarte oder neben anderen offenen To-Dos bleibt es an seinem Platz, und die Karte an ihrem
  if (frei || sharesCard(ref)) ref.frei = true;
  applyTimed();
 }
 save();
 render();
 fokusZeige(fokusNachAbhaken(ref, null));
 toast(`„${esc(shownTitle(ref))}“ ist auf ${esc(dayLabel(day).replace('Morgen', 'morgen'))} geplant.`, false, true);
}
// „Nicht genug Zeit“, aber heute noch: direkt unter einen späteren Abschnitt von heute
function fokusInAbschnitt(head) {
 const ref = fokusId && getTask(fokusId);
 if (!ref || !head) return;
 const today = todayKey();
 fokusMerken(ref);
 if (!ref.today || shownDayOf(ref) !== today) setToday(ref.id, true, today);
 const order = head.order + 0.5;
 placeInDay(ref, order);
 if (!fokusIsCard(ref)) {
  // Die To-Dos derselben Karte bleiben heute zusammen und rücken mit, ebenso was in der Kette danach kommt
  dayMatesOf(ref).forEach(t => { t.todayOrder = order; });
  const heute = allTasks().filter(t => t.today && !t.done && shownDayOf(t) === today);
  heute.forEach(t => { if (t !== ref && (t.todayOrder ?? 0) < order && taskAndAllBefore(t.id).has(ref.id)) t.todayOrder = order; });
 }
 save();
 render();
 const next = fokusNachAbhaken(ref, null);
 fokusZeige(next === ref ? fokusQueue().find(t => t !== ref) || null : next);
 toast(`„${esc(shownTitle(ref))}“ steht jetzt unter „${esc(head.t)}“.`, false, true);
}
// „Ich bin blockiert“: erst ein anderes To-Do von heute. Nach dem Abhaken steht das blockierte wieder da.
function fokusLeichtes(task) {
 const ref = fokusId && getTask(fokusId);
 if (!ref || !task || task.done) return;
 fokusMerken(ref);
 fokusZurueck.set(task.id, ref.id);
 fokusZeige(task);
}
// „Ich bin blockiert“: ein To-Do, das noch nirgends steht. Es kommt ohne Rückfrage in die Sammlung des Bereichs im Fokus und
// unten in den Tagesplan von heute und ist gleich dran, wie eines aus der Liste (fokusLeichtes).
function fokusLeichtesNeu(input) {
 const ref = fokusId && getTask(fokusId);
 if (!ref) return;
 const bereich = bereicheOf(ref).map(getBereich).find(Boolean) || null;
 fokusMerken(ref);
 const task = enterEntry(input, { cat: bereich ? bereich.id : '', area: eingangOf(bereich), today: true, todayDay: todayKey() });
 if (!task) return;
 input.blur();
 fokusZurueck.set(task.id, ref.id);
 fokusZeige(task);
}
// „Ich bin blockiert“: Pausenscreen (17-pause.js), „Weiter“ führt zurück zum To-Do
function fokusPauseStart() {
 const ref = fokusId && getTask(fokusId);
 if (!ref) return;
 fokusMerken(ref);
 fokusFrageZu();
 fokusPause = true;
 renderFokus();
 $('#fokus :is(.pzuhr, .fkzurueck)')?.focus({ preventScroll: true });
}
// „Zu groß“: Der erste Eintrag macht aus dem To-Do eine Themenkarte, jeder weitere kommt unten dazu. Was auf das große
// To-Do gewartet hat, wartet danach auf alle kleinen, und die kleinen warten auf das, worauf das große gewartet hat.
function fokusTeilen(text) {
 const ref = fokusId && getTask(fokusId);
 if (!ref) return;
 fokusMerken(ref);
 let card = ref;
 let neue = [];
 if (!fokusIsCard(ref)) {
  const needs = openNeeds(ref);
  const danach = allTasks().filter(t => !t.done && t.needs.includes(ref.id)).map(t => t.id);
  card = changeKind(ref.id, 'theme');
  fokusGeteilt = { id: card.id, needs, danach };
  neue = openTodosOf(card);   // Punkte einer Liste sind jetzt To-Dos
 }
 const neu = insertTodo(text, card, 'at', todosOf(card).at(-1)?.id);
 neue.push(neu);
 neue.forEach(t => {
  t.needs = [...new Set([...t.needs, ...fokusGeteilt.needs.filter(isOpen)])];
  fokusGeteilt.danach.map(getTask).forEach(after => { if (after && !after.done) after.needs.push(t.id); });
 });
 fokusId = card.id;
 // Wartet das Große selbst noch, warten auch die Kleinen: Das gerade Eingetragene bleibt trotzdem zu sehen
 fokusFolgeAuf(card, neu.id);
 fokusFragenOffen = false;
 save();
 document.activeElement?.blur();
 render();
 // Gleich das nächste kleine To-Do eintragen
 const input = $('#fokus .fkdavorin');
 input?.focus({ preventScroll: true });
 input?.scrollIntoView({ block: 'nearest' });
}
// Neues To-Do nur für den Moment vor ref: eigene Karte ohne Kopf direkt über der Karte von ref, im Tagesplan direkt
// davor. ref bleibt, wie und wo es ist, und wartet nicht darauf (kein needs, keine Linie). Nur der Fokus kennt über
// task.vor die Reihenfolge.
function fokusVoranstellen(text, ref, card) {
 const eigene = newCard({ cat: card.cat, area: card.area, backlog: !!card.backlog, prio: (card.prio || 0) + 0.5 });
 const task = createTask(text, { in: eigene.id, ord: 0, backlog: !!card.backlog, vor: ref.id });
 if (!ref.today) return task;
 // Steht ref im Tagesplan mit anderen auf einer Karte, kommt das Neue vor die ganze Karte
 const platz = Number.isFinite(ref.todayOrder) ? dayPlace(ref) : nextTodayOrder();
 const day = shownDayOf(ref);
 const davor = [...Object.values(state.tasks).filter(t => t.today && !t.done && shownDayOf(t) === day).map(t => t.todayOrder), ...dayHeadsOn(day).map(h => h.order)]
  .filter(order => Number.isFinite(order) && order < platz);
 Object.assign(task, { today: true, todayBy: null, todayDay: ref.todayDay || null, todayOrder: (Math.max(platz - 1, ...davor) + platz) / 2 });
 return task;
}
// „Muss dafür etwas vorher passieren?“ Bei einem To-Do: neues To-Do auf einer eigenen Karte davor (fokusVoranstellen),
// es ersetzt das To-Do im Fokus. Bei einer Themenkarte: neues To-Do oben auf die Karte, die Karte bleibt im Fokus.
function fokusDavor(input) {
 const text = input.value.trim();
 const ref = getTask(fokusId);
 const card = fokusIsCard(ref) ? ref : cardOf(ref);
 if (!card) { toast('Davor geht hier nicht.', false, true); return; }
 fokusMerken(ref);
 if (fokusIsCard(ref)) {
  insertTodo(text, card, 'at', '');
 } else {
  fokusId = fokusVoranstellen(text, ref, card).id;
  fokusKetteOffen = false;
 }
 save();
 input.value = '';
 input.blur();
 render();
 renderFokus();
}
function fokusRueckgaengig() {
 const step = fokusSchritte.pop();
 if (!step) return;
 clearTimeout(fokusNoteTimer);
 if (step.snap) {
  state = JSON.parse(step.snap);
  resetBeforeBaseline();
  save();
 }
 fokusId = step.id;
 fokusFrageZu(step.grund);
 fokusFertig = false;
 render();
 renderFokus();
}
// Tasten im Fokus: Escape schließt (bzw. erst das offene „+“), Enter im Feld unter der Frage trägt ein.
// Alle anderen Tastenkürzel der App schlafen, solange der Fokus offen ist. Die Felder am „+“ bleiben, wie sie sind.
function fokusKeys(event) {
 if (!fokusOpen() || !$('#modal').hidden) return;
 if (document.querySelector('.ctxmenu')) return;
 // Text wird gerade bearbeitet: Enter und Escape gehören dem Feld (editInPlace)
 if (event.target.closest && event.target.closest('#fokus .fktext')) return;
 if (event.key !== 'Escape' && event.target.closest && event.target.closest('#fab')) return;
 if (event.key === 'Escape') {
  event.preventDefault();
  if (fabOpen) { setFabOpen(false); $('#fokus .fkcheck')?.focus({ preventScroll: true }); }
  else if (event.target.closest && event.target.closest('#fokus input, #fokus textarea')) event.target.blur();
  else closeFokus();
 } else if (event.key === 'Enter' && event.target.classList && event.target.classList.contains('fkdavorin')) {
  event.preventDefault();
  fokusEintragen(event.target);
 } else if (event.target.matches && event.target.matches('.pzuhr')) {
  pauseUhrTaste(event);
 } else if (!event.target.closest || !event.target.closest('#fokus')) {
  // Tastenkürzel (N, / …) nicht in die App darunter schicken
  if (event.key.length === 1 || event.key === 'Enter') event.preventDefault();
 }
 event.stopImmediatePropagation();
}
VERTEILER.keydown.vorher.unshift(fokusKeys);
addEventListener('resize', fitFokusNote);
