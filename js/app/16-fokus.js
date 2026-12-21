// Meine Power-Liste, Teil 16: Fokusmodus. Wird vor Teil 14 (Start) geladen, siehe index.html.
// Alle Teile teilen sich einen Namensraum; die Reihenfolge steht in index.html (siehe DEVELOPING.md).
/* ---------- Fokusmodus ----------
   Ein ruhiges, einfarbiges Overlay (#fokus) über der ganzen App. Es zeigt genau ein To-Do oder eine ganze Themenkarte.
   - Farbe: der Bereich (--c), Ton in Ton. Schrift schwarz oder weiß nach Kontrast (--on, wie bei den Plus-Linien).
   - To-Do: Abhak-Kreis, Titel, darunter klein das Kartenthema (wie im Tagesplan), bei einer Liste alle Punkte zum
     Abhaken, die Kette (eingeklappt) und die Notiz.
   - Listen stehen erst ganz da. Der Pfeil-Chip hinter dem Titel (mit „erledigt/alle“, wie .lchip in der App) klappt
     die Punkte zu und wieder auf. Das gilt nur im Fokus (fokusListenZu) und ändert nichts an der Liste in der App.
   - Themenkarte: Thema als Titel, darunter alles Startklare der Karte als schlichte Zeilen zum Abhaken (ohne Kartenoptik),
     das noch nicht Startklare eingeklappt. Listen erst ganz, einklappbar wie beim To-Do. Dann die Notiz der Karte.
   - Unten: „Muss erst etwas anderes gemacht werden, damit du das erledigen kannst?“ Bei einem To-Do kommt der Eintrag in der
     Kette direkt davor (wie „+ To-Do davor“) und steht sofort im Fokus. Bei einer Themenkarte kommt er oben auf die Karte.
     Der Pfeil an der Frage öffnet die anderen Gründe, warum es gerade nicht klappt (FOKUS_GRUENDE): keine Zeit (anderer
     Tag), blockiert (erst etwas Leichtes, danach kommt das To-Do zurück) und zu groß (wird zur Themenkarte).
   - Rechts unten der runde „+“-Knopf vom Desktop (#fab): Einfälle in die Sammlung eines Bereichs, ohne den Fokus zu
     verlassen. Vorausgewählt ist der Bereich im Fokus.
   - Oben links „Rückgängig“ (immer sichtbar), oben rechts × zum Verlassen, rechts in der Mitte ein kleiner Pfeil:
     zum nächsten To-Do springen, ohne abzuhaken.
   Reihenfolge nach dem Abhaken (fokusNachAbhaken): zuerst das nächste Glied der eigenen Kette, sobald es startklar ist,
   danach das oberste machbare To-Do des Tagesplans (fokusQueue). Ist nichts mehr machbar: ein ruhiger Abschluss.
   Starten: Play-Knopf rechts an jedem To-Do im Tagesplan und „Fokus starten“ im Menü ⋯ jedes To-Dos und jeder Karte
   (Overlay und Rechtsklick, auch in der Übersicht). Nichts davon wird gespeichert: Nach dem Neuladen ist der Fokus zu. */
const ICON_PLAY = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.6v12.8a1 1 0 0 0 1.5.86l10.2-6.4a1 1 0 0 0 0-1.72L9.5 4.74A1 1 0 0 0 8 5.6z"/></svg>';
const ICON_UNDO = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>';
const ICON_FOKUS_CHECK = '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const ICON_ARROW_UP = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';
const ICON_WEITER = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

let fokusId = null;          // To-Do oder Themenkarte im Fokus (null = Fokus zu)
let fokusFertig = false;     // Abschluss: nichts mehr machbar
let fokusKetteOffen = false; // Kette aufgeklappt (Standard: zu)
let fokusRestOffen = false;  // Themenkarte: noch nicht Startklares aufgeklappt (Standard: zu)
const fokusListenZu = new Set(); // Listen, deren Punkte im Fokus eingeklappt sind (Standard: offen, nur bis der Fokus zugeht)
let fokusSchritte = [];      // für „Rückgängig“: [{ snap, id, grund }] vor jedem Abhaken, Eintragen und Weiterspringen
let fokusGrund = 'davor';    // gewählte Frage unter der Notiz (FOKUS_GRUENDE), bei jedem neuen To-Do wieder die erste
const fokusZurueck = new Map(); // „blockiert“: ID des Leichten → ID des To-Dos, das danach wieder in den Fokus kommt
let fokusGeteilt = null;     // „zu groß“: { id: neue Themenkarte, needs, danach }, siehe fokusTeilen
let fokusNoteTimer = 0;
let fokusBusy = false;       // während der Abhak-Animation keine zweite Aktion

const fokusOpen = () => !!(fokusId || fokusFertig);
// Machbare To-Dos des Tagesplans (heute und Übriggebliebenes von vorher), in der Reihenfolge des Tagesplans.
// Ein Päckchen (ganze Themenkarte im Tagesplan, dayPackages) kommt als Ganzes dran: statt seiner To-Dos die Karte.
function fokusQueue() {
 const today = todayKey();
 const packOf = new Map(dayPackages().flatMap(({ card, todos }) => todos.map(t => [t.id, card])));
 const list = allTasks().filter(t => t.today && !t.done && !isWaiting(t) && shownDayOf(t) <= today);
 const items = [...new Set(list.map(t => packOf.get(t.id) || t))];
 return dayPlanOrder(items.map(t => [t, false])).map(([t]) => t);
}
// Die Kette, in der task steht (auf derselben Karte), von oben nach unten. Erledigte Glieder davor stehen abgehakt
// mit drin, danach kommen nur offene.
function fokusKette(task) {
 const up = [];
 for (let t = chainPrev(task); t && !up.includes(t) && up.length < 50; t = chainPrev(t)) up.unshift(t);
 const down = [];
 for (let t = chainNext(task); t && !t.done && !down.includes(t) && down.length < 50; t = chainNext(t)) down.push(t);
 return [...up, task, ...down];
}
// Themenkarte im Fokus: noch etwas offen?
const fokusIsCard = task => !!task && isCard(task);
const fokusOffen = task => !!task && (fokusIsCard(task) ? openTodosOf(task).length > 0 : !task.done);

// Play-Knopf rechts an einem To-Do im Tagesplan (todoItemHtml)
const fokusPlayHtml = task => `<button class="fkplay" data-act="fokus" data-id="${task.id}" aria-label="Fokus: ${esc(shownTitle(task))}" title="Fokus starten">${ICON_PLAY}</button>`;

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
 fokusRestOffen = false;
 fokusListenZu.clear();
 fokusSchritte = [];
 fokusGrund = 'davor';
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
// Punkte einer Liste zum Abhaken (außer eingeklappt)
function fokusListeHtml(task) {
 if (!isList(task) || fokusListenZu.has(task.id)) return '';
 const pick = isPickList(task);
 const items = listShownOrder(task);
 if (!items.length) return '';
 return `<ul class="fkliste">${items.map(item => isListHeading(item)
  ? `<li class="fklkopf">${esc(headingText(item))}</li>`
  : `<li class="${item.done ? (pick ? 'an' : 'erledigt') : ''}"><button type="button" class="fklpunkt" role="checkbox" aria-checked="${!!item.done}" data-fk="lcheck" data-id="${task.id}" data-i="${item.id}">`
   + `<span class="fkrund klein" aria-hidden="true">${ICON_TICK}</span><span>${esc(item.t)}</span></button></li>`).join('')}</ul>`;
}
// Eine schlichte Zeile auf einer Themenkarte im Fokus (Kreis, Text, bei Listen die Punkte)
function fokusZeileHtml(task) {
 return `<li class="fkzeile${isWaiting(task) ? ' wartet' : ''}"><div class="fkzkopf">`
  + `<button type="button" class="fkrund" data-fk="tdone" data-id="${task.id}" aria-label="„${esc(shownTitle(task))}“ abhaken">${ICON_TICK}</button>`
  + `<span class="fkztext">${esc(shownTitle(task))}</span>${fokusListChipHtml(task)}</div>${fokusListeHtml(task)}</li>`;
}
function fokusKarteHtml(card) {
 const offen = openTodosOf(card);
 const startklar = offen.filter(t => !isWaiting(t));
 const rest = offen.filter(isWaiting);
 const restHtml = !rest.length ? '' :
  `<div class="fkrest"><button type="button" class="fkketteknopf" data-fk="rest" aria-expanded="${fokusRestOffen}">`
  + `<span>Noch nicht startklar · ${rest.length}</span>${ICON_CHEVRON}</button>`
  + (fokusRestOffen ? `<ul class="fkzeilen">${rest.map(fokusZeileHtml).join('')}</ul>` : '') + '</div>';
 return `<div class="fkmitte fkkarte"><p class="fkart">Themenkarte</p><h2 class="fktitel">${esc(card.t)}</h2>`
  + (startklar.length ? `<ul class="fkzeilen">${startklar.map(fokusZeileHtml).join('')}</ul>` : '<p class="fkhinweis">Gerade ist hier nichts startklar.</p>')
  + restHtml
  + `<textarea class="fknotiz" data-id="${card.id}" rows="2" placeholder="Notiz …" aria-label="Notiz zu dieser Themenkarte">${esc(card.note || '')}</textarea>${fokusFrageHtml(card)}</div>`;
}
function fokusToDoHtml(task) {
 const card = cardOf(task);
 const theme = card && hasHead(card) ? `<p class="fkthema">${esc(card.t)}</p>` : '';
 const kette = fokusKette(task);
 const pos = kette.indexOf(task);
 const ketteHtml = kette.length < 2 ? '' :
  `<div class="fkkette"><button type="button" class="fkketteknopf" data-fk="kette" aria-expanded="${fokusKetteOffen}">`
  + `<span>Schritt ${pos + 1} von ${kette.length}</span>${ICON_CHEVRON}</button>`
  + (fokusKetteOffen ? `<ol class="fkglieder">${kette.map(t => `<li class="${t === task ? 'jetzt' : t.done ? 'erledigt' : isWaiting(t) ? 'wartet' : ''}"${t.done ? ' aria-label="Erledigt: ' + esc(shownTitle(t)) + '"' : ''}>${esc(shownTitle(t))}</li>`).join('')}</ol>` : '')
  + '</div>';
 const waiting = isWaiting(task) ? '<p class="fkhinweis">Wartet noch auf etwas davor.</p>' : '';
 return `<div class="fkmitte">`
  + `<button type="button" class="fkcheck" data-fk="done" aria-label="„${esc(shownTitle(task))}“ abhaken">${ICON_FOKUS_CHECK}</button>`
  + `<h2 class="fktitel">${esc(shownTitle(task))}${fokusListChipHtml(task)}</h2>${theme}${waiting}${fokusListeHtml(task)}${ketteHtml}`
  + `<textarea class="fknotiz" data-id="${task.id}" rows="2" placeholder="Notiz …" aria-label="Notiz zu diesem To-Do">${esc(task.note || '')}</textarea>${fokusFrageHtml(task)}</div>`;
}
// Die Fragen unter der Notiz: name = Eintrag im Menü am Pfeil, frage = steht über dem Feld, knopf = Pfeil im Feld
const FOKUS_GRUENDE = {
 davor: { name: 'Es muss etwas vorher erledigt werden', frage: 'Muss erst etwas anderes gemacht werden, damit du das erledigen kannst?', knopf: 'Davor einfügen' },
 zeit: { name: 'Nicht genug Zeit', frage: 'Nicht genug Zeit? An welchem Tag passt es besser?', knopf: 'Auf diesen Tag planen' },
 leicht: { name: 'Ich bin blockiert', frage: 'Gerade blockiert? Welches kleine To-Do fällt dir jetzt leicht?', knopf: 'Zuerst machen' },
 gross: { name: 'Das To-Do ist zu groß', frage: 'Zu groß? In welche kleineren To-Dos lässt es sich aufteilen?', knopf: 'Kleineres To-Do anlegen' }
};
// Eine Themenkarte ist schon aufgeteilt. „Zu groß“ gibt es dort nur, solange man sie gerade erst daraus macht.
const fokusGruendeFuer = task => Object.keys(FOKUS_GRUENDE)
 .filter(key => key !== 'gross' || !fokusIsCard(task) || (fokusGeteilt && fokusGeteilt.id === task.id));
const fokusChipHtml = (attr, text, small = '') => `<button type="button" class="fkchip" ${attr}><span>${esc(text)}</span>${small ? `<small>${esc(small)}</small>` : ''}</button>`;
function fokusFrageHtml(task) {
 const grund = FOKUS_GRUENDE[fokusGrund];
 const chips = fokusGrund === 'zeit' ? fokusTageHtml(task) : fokusGrund === 'leicht' ? fokusLeichtesHtml(task) : '';
 const last = fokusLetzterTag(task);
 const tag = addDaysToKey(todayKey(), 2);
 const feld = fokusGrund === 'zeit'
  ? `type="date" min="${addDaysToKey(todayKey(), 1)}"${last ? ` max="${last}"` : ''} value="${last && tag > last ? last : tag}"`
  : 'placeholder=" " autocomplete="off" enterkeyhint="done"';
 return `<form class="fkdavor"><button type="button" class="fkfrage" data-fk="frage" data-act="fkfrage" aria-haspopup="menu" title="Andere Frage wählen">`
  + `<span id="fkfragetext">${grund.frage.replace(/To-Dos?/g, '<b>$&</b>')}</span> ${ICON_CHEVRON}</button>${chips}`
  + `<div class="fkfeld"><input class="fkdavorin" aria-labelledby="fkfragetext" ${feld}>`
  + `<button type="submit" class="fkdavorok" aria-label="${grund.knopf}">${ICON_ARROW_UP}</button></div></form>`;
}
// Menü am Pfeil neben der Frage, mittig darunter (oder darüber, wenn unten kein Platz ist)
function openFokusFragen(anchor) {
 const task = getTask(fokusId);
 if (!task) return;
 openPopMenu(anchor, fokusGruendeFuer(task).map(key => `<button role="menuitem" data-act="fkgrund" data-id="${key}"${key === fokusGrund ? ' aria-current="true"' : ''}>${FOKUS_GRUENDE[key].name}</button>`).join(''), 'Warum klappt es gerade nicht?');
 const menu = document.querySelector('.ctxmenu');
 if (!menu) return;
 menu.style.setProperty('--c', colorOf(task));
 const r = anchor.getBoundingClientRect();
 const below = r.bottom + 6;
 menu.style.top = Math.max(8, below + menu.offsetHeight <= innerHeight - 8 ? below : r.top - menu.offsetHeight - 6) + 'px';
 menu.style.left = Math.max(8, Math.min(r.left + r.width / 2 - menu.offsetWidth / 2, innerWidth - menu.offsetWidth - 8)) + 'px';
 menu.style.transformOrigin = 'center';
}
function waehleFokusGrund(key) {
 if (!FOKUS_GRUENDE[key] || !fokusId) return;
 flushFokusNote();
 if (document.activeElement?.closest('#fokus')) document.activeElement.blur();
 fokusGrund = key;
 renderFokus();
 // Am Handy nicht gleich die Tastatur öffnen, sie würde die Vorschläge verdecken
 $(isTouch() || key === 'zeit' ? '#fokus .fkfrage' : '#fokus .fkdavorin')?.focus({ preventScroll: true });
 $('#fokus .fkfeld')?.scrollIntoView({ block: 'nearest' });
}
// Schnelle Vorschläge für „Nicht genug Zeit“: morgen und der nächste Montag
function fokusTageHtml(task) {
 const today = todayKey();
 const last = fokusLetzterTag(task);
 const morgen = addDaysToKey(today, 1);
 const montag = addDaysToKey(today, 7 - weekdayOfKey(today));
 const kurz = key => { const d = dateOfKey(key); return `${WEEKDAY_NAMES[weekdayOfKey(key)]} ${d.getDate()}.${d.getMonth() + 1}.`; };
 const html = [[morgen, 'Morgen'], [montag, 'Nächste Woche']]
  .filter(([key], i) => (!last || key <= last) && !(i && key === morgen))
  .map(([key, name]) => fokusChipHtml(`data-fk="tag" data-day="${key}"`, name, kurz(key))).join('');
 return html && `<div class="fkchips">${html}</div>`;
}
// Vorschläge für „Ich bin blockiert“: die nächsten machbaren To-Dos des Tagesplans
function fokusLeichtesHtml(task) {
 const list = fokusQueue().filter(t => t !== task && !isCard(t) && t.in !== task.id).slice(0, 3);
 return list.length ? `<div class="fkchips">${list.map(t => fokusChipHtml(`data-fk="leicht" data-id="${t.id}"`, shownTitle(t))).join('')}</div>` : '';
}
function fokusFertigHtml() {
 return `<div class="fkmitte fkende"><div class="fkcheck fertig" aria-hidden="true">${ICON_FOKUS_CHECK}</div>`
  + `<h2 class="fktitel">Geschafft.</h2><p class="fkthema">Im Tagesplan ist gerade nichts mehr machbar.</p>`
  + `<button type="button" class="fkzurueck" data-fk="close">Zurück zum Tagesplan</button></div>`;
}
function renderFokus() {
 let el = $('#fokus');
 let task = fokusId && getTask(fokusId);
 // Von außen erledigt (anderes Gerät, Rückgängig im Tagesplan …): weiter mit dem Obersten im Tagesplan
 if (fokusId && !fokusOffen(task)) {
  task = fokusQueue()[0] || null;
  fokusId = task ? task.id : null;
  fokusFertig = !task;
  fokusGrund = 'davor';
 }
 const open = fokusOpen();
 document.body.classList.toggle('fokus-on', open);
 if (!open) { if (el) el.remove(); return; }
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
 }
 // Nicht neu zeichnen, solange man in der Notiz oder im Feld unter der Frage tippt (Tastatur bleibt offen)
 const typing = document.activeElement && el.contains(document.activeElement) && document.activeElement.matches('.fknotiz, .fkdavorin');
 if (typing && task && el.dataset.id === task.id) { el.querySelector('.fkundo').disabled = !fokusSchritte.length; return; }
 const color = task ? colorOf(task) : (el.style.getPropertyValue('--c') || GRAY);
 el.style.setProperty('--c', color);
 el.dataset.id = task ? task.id : '';
 const weiter = task && fokusWeiterZiel(task);
 el.innerHTML = `<div class="fkoben">`
  + `<button type="button" class="fkknopf fkundo" data-fk="undo" aria-label="Rückgängig" title="Rückgängig"${fokusSchritte.length ? '' : ' disabled'}>${ICON_UNDO}</button>`
  + `<span class="fkname">Fokus</span>`
  + `<button type="button" class="fkknopf fkzu" data-fk="close" aria-label="Fokus verlassen" title="Fokus verlassen">${ICON_CLOSE}</button></div>`
  + (!task ? fokusFertigHtml() : fokusIsCard(task) ? fokusKarteHtml(task) : fokusToDoHtml(task))
  + (task ? `<button type="button" class="fkknopf fkweiter" data-fk="weiter" aria-label="Zum nächsten To-Do springen" title="Nächstes To-Do"${weiter ? '' : ' disabled'}>${ICON_WEITER}</button>` : '');
 fitFokusNote();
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
 if (act === 'close') closeFokus();
 else if (act === 'undo') fokusRueckgaengig();
 else if (act === 'done') fokusAbhaken(fokusId);
 else if (act === 'tdone') fokusAbhaken(button.dataset.id);
 else if (act === 'weiter') fokusWeiter();
 else if (act === 'frage') openFokusFragen(button);
 else if (act === 'tag') fokusVerschieben(button.dataset.day);
 else if (act === 'leicht') fokusLeichtes(getTask(button.dataset.id));
 else if (act === 'lcheck') { fokusSchritte.push({ snap: snapshot(), id: fokusId }); toggleListItem(button.dataset.id, button.dataset.i); }
 else if (act === 'lfold') {
  const id = button.dataset.id;
  if (!fokusListenZu.delete(id)) fokusListenZu.add(id);
  renderFokus();
  $(`#fokus [data-fk="lfold"][data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
 }
 else if (act === 'kette' || act === 'rest') {
  if (act === 'kette') fokusKetteOffen = !fokusKetteOffen; else fokusRestOffen = !fokusRestOffen;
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
// Was nach dem Abhaken kommt: nach etwas Leichtem wieder das blockierte To-Do, sonst erst das nächste Glied der eigenen Kette (sobald startklar), dann das
// oberste machbare To-Do des Tagesplans. next = das Kettenglied, das vor dem Abhaken darunter hing.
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
 fokusRestOffen = false;
 fokusGrund = 'davor';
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
 fokusBusy = true;
 try {
  flushFokusNote();
  const snap = snapshot();
  const next = chainNext(task);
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
 if (fokusGrund === 'zeit') fokusVerschieben(text);
 else if (fokusGrund === 'leicht') fokusLeichtes(null, text);
 else if (fokusGrund === 'gross') fokusTeilen(text);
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
// „Nicht genug Zeit“: weg von heute, auf den gewählten Tag. Liegt er im Zeitraum des Tagesplans, steht es gleich dort,
// sonst bekommt es das Datum (Getimt) und kommt an dem Tag von selbst. Wiederholtes behält seine Wiederholung und ist
// an dem Tag zusätzlich dran.
function fokusVerschieben(day) {
 const ref = fokusId && getTask(fokusId);
 const last = ref && fokusLetzterTag(ref);
 if (!ref || !DAY_KEY_PATTERN.test(day) || day <= todayKey() || (last && day > last)) {
  toast('Bitte einen Tag ab morgen wählen.', false, true);
  return;
 }
 fokusMerken(ref);
 // Einzeln eingeplante To-Dos einer Themenkarte gehen mit
 if (fokusIsCard(ref)) openTodosOf(ref).forEach(t => { if (t.today) t.todayBy = ref.id; });
 if (isRepeating(ref)) {
  setToday(ref.id, false);
  if (!isDueOn(ref.rep, day)) setRepeatExtra(ref, day, true);
 } else if (planWindow().includes(day)) {
  if (hasDue(ref)) { ref.due = day; ref.dueAuto = day; }
  setToday(ref.id, true, day);
 } else {
  setToday(ref.id, false);
  const frei = ref.frei;
  setDue(ref, day);
  // Neben anderen offenen To-Dos bleibt es an seinem Platz in der Karte (sortTimed nähme es sonst aus der Kette)
  if (frei || (!fokusIsCard(ref) && openTodosOf(cardOf(ref)).length > 1)) ref.frei = true;
 }
 save();
 render();
 fokusZeige(fokusNachAbhaken(ref, null));
 toast(`„${esc(shownTitle(ref))}“ ist auf ${esc(dayLabel(day).replace('Morgen', 'morgen'))} geplant.`, false, true);
}
// „Ich bin blockiert“: erst etwas Leichtes (ein neues To-Do im selben Bereich oder eines aus dem Tagesplan). Es kommt
// ohne Kette in den Fokus, nach dem Abhaken steht das blockierte To-Do wieder da.
function fokusLeichtes(task, text = '') {
 const ref = fokusId && getTask(fokusId);
 if (!ref || (!task && !text)) return;
 fokusMerken(ref);
 if (!task) {
  const card = cardOf(ref) || ref;
  task = createTask(text, { goal: true, cat: card.cat || null, area: card.area || null, prio: entryPrio(card.cat || '', card.area || '', false),
   today: true, todayDay: todayKey(), todayOrder: ref.today ? (ref.todayOrder ?? 0) - 0.5 : nextTodayOrder() });
  save();
  render();
 }
 fokusZurueck.set(task.id, ref.id);
 fokusZeige(task);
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
 neue.push(insertTodo(text, card, 'at', todosOf(card).at(-1)?.id));
 neue.forEach(t => {
  t.needs = [...new Set([...t.needs, ...fokusGeteilt.needs.filter(isOpen)])];
  fokusGeteilt.danach.map(getTask).forEach(after => { if (after && !after.done) after.needs.push(t.id); });
 });
 fokusId = card.id;
 fokusRestOffen = fokusGeteilt.needs.some(isOpen);
 save();
 document.activeElement?.blur();
 render();
 // Gleich das nächste kleine To-Do eintragen
 const input = $('#fokus .fkdavorin');
 input?.focus({ preventScroll: true });
 input?.scrollIntoView({ block: 'nearest' });
}
// „Muss etwas anderes gemacht werden …?“ Bei einem To-Do: neues To-Do davor in die Kette, es ersetzt das To-Do im
// Fokus. Bei einer Themenkarte: neues To-Do oben auf die Karte, die Karte bleibt im Fokus.
function fokusDavor(input) {
 const text = input.value.trim();
 const ref = getTask(fokusId);
 const card = fokusIsCard(ref) ? ref : cardOf(ref);
 if (!card) { toast('Davor geht hier nicht.', false, true); return; }
 fokusMerken(ref);
 if (fokusIsCard(ref)) {
  insertTodo(text, card, 'at', '');
 } else {
  const task = insertTodo(text, card, 'before', ref.id);
  planInsertedLikeRef(task, ref, 'before');
  fokusId = task.id;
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
 fokusGrund = step.grund || 'davor';
 fokusFertig = false;
 render();
 renderFokus();
}
// Tasten im Fokus: Escape schließt (bzw. erst das offene „+“), Enter im Feld unter der Frage trägt ein.
// Alle anderen Tastenkürzel der App schlafen, solange der Fokus offen ist. Die Felder am „+“ bleiben, wie sie sind.
function fokusKeys(event) {
 if (!fokusOpen() || !$('#modal').hidden) return;
 if (document.querySelector('.ctxmenu')) return;
 if (event.key !== 'Escape' && event.target.closest && event.target.closest('#fab')) return;
 if (event.key === 'Escape') {
  event.preventDefault();
  if (fabOpen) { setFabOpen(false); $('#fokus .fkcheck')?.focus({ preventScroll: true }); }
  else if (event.target.closest && event.target.closest('#fokus input, #fokus textarea')) event.target.blur();
  else closeFokus();
 } else if (event.key === 'Enter' && event.target.classList && event.target.classList.contains('fkdavorin')) {
  event.preventDefault();
  fokusEintragen(event.target);
 } else if (!event.target.closest || !event.target.closest('#fokus')) {
  // Tastenkürzel (N, / …) nicht in die App darunter schicken
  if (event.key.length === 1 || event.key === 'Enter') event.preventDefault();
 }
 event.stopImmediatePropagation();
}
VERTEILER.keydown.vorher.unshift(fokusKeys);
addEventListener('resize', fitFokusNote);
