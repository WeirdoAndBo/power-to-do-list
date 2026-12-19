// Meine Power-Liste, Teil 16: Fokusmodus. Wird vor Teil 14 (Start) geladen, siehe index.html.
// Alle Teile teilen sich einen Namensraum; die Reihenfolge steht in index.html (siehe DEVELOPING.md).
/* ---------- Fokusmodus ----------
   Ein ruhiges, einfarbiges Overlay (#fokus) über der ganzen App. Es zeigt genau ein To-Do, sonst nichts zum Entscheiden.
   - Farbe: der Bereich des To-Dos (--c), Ton in Ton. Schrift schwarz oder weiß nach Kontrast (--on, wie bei den Plus-Linien).
   - Mitte: Abhak-Kreis, Titel, darunter klein das Kartenthema (wie im Tagesplan), die Kette (eingeklappt) und die Notiz.
   - Unten: „Muss etwas anderes gemacht werden, damit du das erledigen kannst?“ Was man dort einträgt, kommt in der
     Kette direkt davor (wie „+ To-Do davor“) und steht sofort im Fokus. Das bisherige kommt danach von selbst wieder.
   - Rechts unten der runde „+“-Knopf vom Desktop (#fab): Einfälle in die Sammlung eines Bereichs, ohne den Fokus zu verlassen.
     Vorausgewählt ist der Bereich des To-Dos im Fokus.
   - Oben links „Rückgängig“ (immer sichtbar, nimmt Abhaken und „davor“ zurück), oben rechts × zum Verlassen.
   Abhaken führt ohne Frage zum nächsten machbaren To-Do des Tagesplans (fokusQueue), in dessen Reihenfolge ab der Stelle
   des abgehakten. Hat das Abhaken in einer Kette etwas freigeschaltet, rückt das auf dieselbe Stelle (passDayPosition)
   und kommt als Nächstes. Ist nichts mehr machbar: ein ruhiger Abschluss.
   Starten: „Fokus starten“ im Menü ⋯ eines To-Dos (Overlay und Rechtsklick, auch in der Übersicht) und der Knopf
   „Los“ im Kopf des Tagesplans (startet mit dem ersten machbaren To-Do). Nichts davon wird gespeichert: Nach dem
   Neuladen ist der Fokus zu. */
const ICON_PLAY = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.6v12.8a1 1 0 0 0 1.5.86l10.2-6.4a1 1 0 0 0 0-1.72L9.5 4.74A1 1 0 0 0 8 5.6z"/></svg>';
const ICON_UNDO = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>';
const ICON_FOKUS_CHECK = '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const ICON_ARROW_UP = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';

let fokusId = null;          // To-Do im Fokus (null = Fokus zu)
let fokusFertig = false;     // Abschluss: nichts mehr machbar
let fokusKetteOffen = false; // Kette aufgeklappt (Standard: zu)
let fokusSchritte = [];      // für „Rückgängig“: [{ snap, id }] vor jedem Abhaken bzw. „davor“
let fokusNoteTimer = 0;
let fokusBusy = false;       // während der Abhak-Animation keine zweite Aktion

const fokusOpen = () => !!(fokusId || fokusFertig);
// Machbare To-Dos des Tagesplans (heute und Übriggebliebenes von vorher), in der Reihenfolge des Tagesplans
function fokusQueue() {
 const today = todayKey();
 const list = allTasks().filter(t => t.today && !t.done && !isWaiting(t) && shownDayOf(t) <= today);
 return dayPlanOrder(list.map(t => [t, false])).map(([t]) => t);
}
// Die Kette, in der task steht (nur offene Glieder auf derselben Karte), von oben nach unten
function fokusKette(task) {
 const up = [];
 for (let t = chainPrev(task); t && !up.includes(t) && up.length < 50; t = chainPrev(t)) up.unshift(t);
 const down = [];
 for (let t = chainNext(task); t && !down.includes(t) && down.length < 50; t = chainNext(t)) if (!t.done) down.push(t); else break;
 return [...up, task, ...down];
}

function startFokus(id) {
 const queue = fokusQueue();
 let task = id ? getTask(id) : queue[0];
 // Themenkarte: mit ihrem ersten offenen To-Do
 if (task && isCard(task)) task = openTodosOf(task)[0] || null;
 if (!task || task.done) {
  toast(id ? 'Dieses To-Do ist schon erledigt.' : 'Im Tagesplan ist gerade nichts machbar.', false, true);
  return;
 }
 closeMenus();
 if (fabOpen) setFabOpen(false, false);
 fokusId = task.id;
 fokusFertig = false;
 fokusKetteOffen = false;
 fokusSchritte = [];
 renderFokus();
 $('#fokus .fkcheck')?.focus({ preventScroll: true });
}
function closeMenus() {
 document.querySelectorAll('.ctxmenu').forEach(menu => menu.remove());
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
// Der „+“-Knopf schlägt im Fokus den Bereich des To-Dos vor (sonst den offenen Bereich)
function fabPreferredCat() {
 const task = fokusId && getTask(fokusId);
 return (task && bereicheOf(task)[0]) || state.openCat || '';
}

function fokusBodyHtml(task) {
 const card = cardOf(task);
 const theme = card && hasHead(card) ? `<p class="fkthema">${esc(card.t)}</p>` : '';
 const kette = fokusKette(task);
 const pos = kette.indexOf(task);
 const ketteHtml = kette.length < 2 ? '' :
  `<div class="fkkette"><button type="button" class="fkketteknopf" data-fk="kette" aria-expanded="${fokusKetteOffen}">`
  + `<span>Kette · Schritt ${pos + 1} von ${kette.length}</span>${ICON_CHEVRON}</button>`
  + (fokusKetteOffen ? `<ol class="fkglieder">${kette.map(t => `<li class="${t === task ? 'jetzt' : isWaiting(t) ? 'wartet' : ''}">${esc(shownTitle(t))}</li>`).join('')}</ol>` : '')
  + '</div>';
 const waiting = isWaiting(task) ? '<p class="fkhinweis">Wartet noch auf etwas davor.</p>' : '';
 return `<div class="fkmitte">`
  + `<button type="button" class="fkcheck" data-fk="done" aria-label="„${esc(shownTitle(task))}“ abhaken">${ICON_FOKUS_CHECK}</button>`
  + `<h2 class="fktitel">${esc(shownTitle(task))}</h2>${theme}${waiting}${ketteHtml}`
  + `<textarea class="fknotiz" data-id="${task.id}" rows="2" placeholder="Notiz …" aria-label="Notiz zu diesem To-Do">${esc(task.note || '')}</textarea>`
  + `</div>`
  + `<form class="fkdavor" data-fk="davorform"><label for="fkdavorin">Muss etwas anderes gemacht werden, damit du das erledigen kannst?</label>`
  + `<div class="fkfeld"><input id="fkdavorin" class="fkdavorin" placeholder="Das kommt davor …" autocomplete="off" enterkeyhint="done">`
  + `<button type="submit" class="fkdavorok" aria-label="Davor einfügen">${ICON_ARROW_UP}</button></div></form>`;
}
function fokusFertigHtml() {
 return `<div class="fkmitte fkende"><div class="fkcheck fertig" aria-hidden="true">${ICON_FOKUS_CHECK}</div>`
  + `<h2 class="fktitel">Geschafft.</h2><p class="fkthema">Im Tagesplan ist gerade nichts mehr machbar.</p>`
  + `<button type="button" class="fkzurueck" data-fk="close">Zurück zum Tagesplan</button></div>`;
}
function renderFokus() {
 let el = $('#fokus');
 const task = fokusId && getTask(fokusId);
 if (fokusId && (!task || task.done)) { fokusId = null; fokusFertig = true; }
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
  // Der „+“-Knopf liegt über dem Fokus (siehe CSS body.fokus-on .fab)
 }
 // Notiz und Davor-Feld nicht beim Tippen neu zeichnen
 const keep = el.querySelector('.fkdavorin')?.value || '';
 const typingNote = document.activeElement && el.contains(document.activeElement) && document.activeElement.matches('.fknotiz, .fkdavorin');
 if (typingNote && task && el.dataset.id === task.id) { el.querySelector('.fkundo').disabled = !fokusSchritte.length; return; }
 const color = task ? colorOf(task) : (el.style.getPropertyValue('--c') || GRAY);
 el.style.setProperty('--c', color);
 el.dataset.id = task ? task.id : '';
 el.innerHTML = `<div class="fkoben">`
  + `<button type="button" class="fkknopf fkundo" data-fk="undo" aria-label="Rückgängig" title="Rückgängig"${fokusSchritte.length ? '' : ' disabled'}>${ICON_UNDO}</button>`
  + `<span class="fkname">Fokus</span>`
  + `<button type="button" class="fkknopf fkzu" data-fk="close" aria-label="Fokus verlassen" title="Fokus verlassen">${ICON_CLOSE}</button></div>`
  + (task ? fokusBodyHtml(task) : fokusFertigHtml());
 const input = el.querySelector('.fkdavorin');
 if (input && keep && el.dataset.id === (task && task.id)) input.value = keep;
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
 else if (act === 'done') fokusAbhaken();
 else if (act === 'kette') { fokusKetteOffen = !fokusKetteOffen; renderFokus(); $('#fokus .fkketteknopf')?.focus({ preventScroll: true }); }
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
async function fokusAbhaken() {
 const task = fokusId && getTask(fokusId);
 if (!task || fokusBusy) return;
 fokusBusy = true;
 try {
  flushFokusNote();
  const snap = snapshot();
  // Stelle im Tagesplan: Danach geht es ab hier weiter (was das Abhaken freischaltet, rückt auf genau diese Stelle)
  const before = fokusQueue();
  const at = Math.max(0, before.indexOf(task));
  const el = $('#fokus');
  if (el && state.anim) {
   el.querySelector('.fkcheck')?.classList.add('an');
   await new Promise(resolve => setTimeout(resolve, 380));
  }
  await toggleDone(task.id);
  if (!getTask(task.id)?.done) return;
  fokusSchritte.push({ snap, id: task.id });
  const queue = fokusQueue();
  const next = queue[Math.min(at, queue.length - 1)] || null;
  fokusId = next ? next.id : null;
  fokusFertig = !next;
  fokusKetteOffen = false;
  if (el && state.anim) el.classList.add('wechsel');
  renderFokus();
  if (el && state.anim) setTimeout(() => el.classList.remove('wechsel'), 400);
  $('#fokus .fkcheck')?.focus({ preventScroll: true });
 } finally { fokusBusy = false; }
}
function fokusSubmit(event) {
 event.preventDefault();
 event.stopPropagation();
 const input = event.target.querySelector('.fkdavorin');
 fokusDavor(input);
}
// „Muss etwas anderes gemacht werden …?“: neues To-Do davor in die Kette, es ersetzt das To-Do im Fokus
function fokusDavor(input) {
 const text = input && input.value.trim();
 const ref = fokusId && getTask(fokusId);
 if (!ref) return;
 if (!text) { input && input.focus({ preventScroll: true }); return; }
 const card = cardOf(ref);
 if (!card) { toast('Davor geht hier nicht.', false, true); return; }
 flushFokusNote();
 const snap = snapshot();
 undoSnapshot = snap;
 const task = insertTodo(text, card, 'before', ref.id);
 planInsertedLikeRef(task, ref, 'before');
 save();
 fokusSchritte.push({ snap, id: ref.id });
 fokusId = task.id;
 input.value = '';
 input.blur();
 render();
 renderFokus();
}
function fokusRueckgaengig() {
 const step = fokusSchritte.pop();
 if (!step) return;
 clearTimeout(fokusNoteTimer);
 state = JSON.parse(step.snap);
 resetBeforeBaseline();
 save();
 fokusId = step.id;
 fokusFertig = false;
 render();
 renderFokus();
}
// Tasten im Fokus: Escape schließt (bzw. erst das offene „+“), Enter im Davor-Feld fügt ein.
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
  fokusDavor(event.target);
 } else if (!event.target.closest || !event.target.closest('#fokus')) {
  // Tastenkürzel (N, / …) nicht in die App darunter schicken
  if (event.key.length === 1 || event.key === 'Enter') event.preventDefault();
 } else {
  // Im Fokus normal tippen, nur nichts an die App darunter weitergeben
 }
 event.stopImmediatePropagation();
}
VERTEILER.keydown.vorher.unshift(fokusKeys);
addEventListener('resize', fitFokusNote);
