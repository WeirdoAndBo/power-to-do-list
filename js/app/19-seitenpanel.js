// Meine Power-Liste, Teil 19: Seitenpanel am Desktop (Test).
// Alle Teile teilen sich einen Namensraum; die Reihenfolge steht in index.html (siehe DEVELOPING.md).
/* ---------- Seitenpanel (Test) ----------
   Nur am Desktop: Statt des Notizpanels unten fährt nach einem Doppelklick auf den Text eines To-Dos rechts ein Panel über
   die volle Höhe herein, mit Notiz und allen Einstellungen auf einen Blick. Gleichzeitig lässt sich der Text auf der Karte
   bearbeiten (startRename in 07). Ein einfacher Klick zeigt nur die „+“-Linien (showPlusLines in 07). Am Handy bleibt das
   Notizpanel unten.
   Genauso beim Kopf einer Themenkarte (startHeadEdit in 07) und einer Kategorie: Der Doppelklick bearbeitet an Ort und
   Stelle das Thema bzw. Name und Symbol (startKategorieRename in 07) und öffnet rechts die Einstellungen (kategorieActions
   in 11). Ein einfacher Klick auf diese Köpfe öffnet nichts, ein offenes Panel schließt er. Beim Bereich ebenso Name und Farbe
   (startBereichRename in 07) und seine Einstellungen (bereichActions in 11), ob er offen oder zugeklappt ist.
   Es ist dasselbe Element #npanel (18) mit der Klasse .npseitig. Wann es auf- und zugeht, entscheidet weiter Teil 18. Der
   Inhalt ist das Overlay hinter ⋯ (itemOverlay in 11), nur läuft es hier in runSeite statt in einem Popup. Die Liste
   daneben bleibt bedienbar und macht dem Panel Platz (css/seitenpanel.css).
   Entwurf wie im Overlay, aber jedes Verlassen speichert (×, „Fertig“, ein anderes To-Do, Klick
   daneben). Nur „Abbrechen“ und Escape verwerfen. Weil sich die Liste nebenbei ändern kann, wird das Panel vor dem
   Speichern aus dem aktuellen Stand neu gebaut und bekommt nur die selbst geänderten Felder zurück (rebuildSeite).
   Zum Ausbauen: diese Datei, css/seitenpanel.css, ihre Einträge in index.html und sw.js,
   tests/faelle/seitenpanel-desktop.js und alles mit „seite“ in 07 (startBereichRename, startKategorieRename, startRename, startHeadEdit, showPlusLines), 11 (itemOverlay, kategorieActions, bereichActions), 13 (Escape), 15 (ANL_SET_DESK),
   18 (auch „kat“ und „ber“) und
   tests/test.html (SEITE_KEY) entfernen. „Früheren Stand zurückholen“ (20) nutzt aus css/seitenpanel.css --seite, .rhseite
   und #modal.seitlich, die müssten bleiben. Dann ist überall wieder das Notizpanel unten. */
// 'aus' in diesem Schlüssel = am Desktop das Notizpanel unten (für die Tests, die es dort prüfen)
const SEITE_KEY = 'powerliste-seitenpanel';
let seite = null;            // { id, form, close, handlers, base, key } solange das Seitenpanel offen ist
let seiteFest = null;        // Was gerade offen ist und worin schon geklickt oder getippt wurde: bleibt offen, bis man es verlässt
let seitePressed = false;    // Maustaste im Panel unten: nicht neu bauen, sonst geht der Klick verloren
function seiteWanted() {
 if (isNarrow()) return false;
 try { return localStorage.getItem(SEITE_KEY) !== 'aus'; } catch (e) { return true; }
}
// Ersatz für ovRun (11): zeigt das Overlay im Panel. Ergebnis wie dort, v = 'still' heißt: nichts übernehmen, nichts verwerfen
function runSeite(html, handlers, onChange, setup) {
 return new Promise(resolve => {
  const panel = notizPanel();
  panel.querySelector('.npseite')?.remove();
  const form = document.createElement('form');  // eigenes Formular, damit sich Auswahlfelder nicht mit einem Popup vermischen
  form.className = 'box npseite';
  form.noValidate = true;
  form.tabIndex = -1;  // ein Klick neben die Felder zählt als Klick ins Panel (seiteFest)
  form.innerHTML = html;
  panel.append(form);
  pinModalButtons(form);
  seite = { id: notizId, form, handlers, close: v => { seite = null; resolve({ v, vals: readModalValues(form) }); } };
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('focusin', () => { if (seite) seiteFest = seite.id; });
  form.addEventListener('click', onSeiteClick);
  form.addEventListener('keydown', onSeiteKey);
  ['change', 'input'].forEach(type => form.addEventListener(type, event => onChange(event, form)));
  setup(form);
  keepNoteHeight(form, notizZiel(notizId).id);
  seite.base = seiteValues(form);
 });
}
// ---- Höhe des Notizfelds ----
// Von Hand aufgezogen (Ecke unten rechts) bleibt das Feld so hoch, für jedes To-Do, jede Themenkarte, jede Kategorie
// und jeden Bereich einzeln. Gespeichert nur auf diesem Gerät: { id: '240px' }
const SEITE_NOTIZ_KEY = 'powerliste-notizhoehen';
function noteHeights() {
 try { return JSON.parse(localStorage.getItem(SEITE_NOTIZ_KEY)) || {}; } catch (e) { return {}; }
}
function saveNoteHeight(id, height) {
 const exists = key => getTask(key) || state.cats.some(b => b.id === key || b.subs.some(k => k.id === key));
 const kept = Object.entries(noteHeights()).filter(([key]) => exists(key));  // Gelöschtes vergessen
 try { localStorage.setItem(SEITE_NOTIZ_KEY, JSON.stringify({ ...Object.fromEntries(kept), [id]: height })); } catch (e) {}
}
function keepNoteHeight(form, id) {
 const field = form.querySelector('textarea.ovnote');
 if (!field) return;
 const view = field.parentElement.querySelector('.noteview');  // dieselbe Notiz mit antippbaren Links
 const apply = height => { if (view) Object.assign(view.style, { height, maxHeight: 'none' }); };
 let height = noteHeights()[id] || '';
 if (height) { field.style.height = height; apply(height); }
 // Der Browser schreibt die Höhe beim Aufziehen in style.height
 new ResizeObserver(() => {
  if (!field.isConnected || field.style.height === height) return;
  height = field.style.height;
  apply(height);
  saveNoteHeight(id, height);
 }).observe(field);
}
function onSeiteClick(event) {
 const form = event.currentTarget;
 if (!event.target.closest('.ovkbtn, .ovkmenu')) ovKindMenuOpen(form, false);
 const end = event.target.closest('[data-v]');
 if (end) { endSeite(end.dataset.v); return; }
 const button = event.target.closest('[data-ov]');
 if (!button) return;
 const act = button.dataset.ov;
 if (act === 'acc' || act === 'accclose') {
  const head = act === 'acc' ? button : button.closest('.acc').querySelector('.acch');
  const open = act === 'acc' && head.getAttribute('aria-expanded') !== 'true';
  head.setAttribute('aria-expanded', open);
  head.nextElementSibling.hidden = !open;
 } else if (act === 'delall' || act === 'delkeep') endSeite(act);
 else if (act === 'fokus') endSeite('fokus');
 else if (seite?.handlers[act]) {
  // Freischaltung und Markierungen ändern die Liste sofort: hier auch gleich speichern
  const before = snapshot();
  seite.handlers[act](button, form, event);
  if (snapshot() === before) return;
  undoSnapshot = before;
  save();
  toast('Gespeichert.', true);
 }
}
function onSeiteKey(event) {
 if (event.key === 'Escape') {
  event.preventDefault();
  event.stopPropagation();
  endSeite('');
  return;
 }
 if (event.key !== 'Enter' || !event.target.matches('input.field')) return;
 event.preventDefault();
 if (event.target.dataset.enter) event.currentTarget.querySelector(event.target.dataset.enter)?.click();
 else endSeite('ok');
}
// Panel mit einem Knopf darin verlassen: '' = verwerfen, sonst wie im Overlay ('ok', 'delall', 'delkeep', 'fokus', 'dup:1' …)
function endSeite(value) {
 if (value) { rebuildSeite(); seite?.close(value); } else seite?.close('still');
 leaveNotizpanel();
}

// ---- Geänderte Felder ----
// Werte aller Felder, ohne die Hilfsfelder (_…)
const seiteValues = form => Object.fromEntries(Object.entries(readModalValues(form)).filter(([name]) => name[0] !== '_'));
function seiteChanges() {
 const now = seiteValues(seite.form);
 return Object.entries(now).filter(([name, value]) => name in seite.base && seite.base[name] !== value);
}
function setSeiteField(form, name, value) {
 const fields = [...form.querySelectorAll(`[name="${CSS.escape(name)}"]`)];
 const field = fields.find(f => f.type === 'radio' && f.value === value) || fields.find(f => f.type !== 'radio');
 if (!field) return null;
 if (field.type === 'radio') field.checked = true;
 else if (field.type === 'checkbox') field.checked = value;
 else if (!field.matches('select') || [...field.options].some(o => o.value === value && !o.disabled)) field.value = value;
 return field;
}
// Felder der Art stellt das Menü oben um (To-Do bzw. Kategorie)
const isKind = name => name === 'kind' || name === 'katart';
// Neu aus dem aktuellen Stand der Liste. Eigene Änderungen, Aufgeklapptes, Scroll-Position und Cursor bleiben.
function rebuildSeite() {
 if (!seite) return;
 const { id, form: old } = seite;
 if (!notizZiel(id)) { seite.close('still'); return; }
 const changes = seiteChanges();
 const open = [...old.querySelectorAll('.acc:has(>.acch[aria-expanded=true])')].map(el => el.dataset.sec);
 const top = old.scrollTop;
 const active = old.contains(document.activeElement) ? document.activeElement : null;
 const cursor = active?.matches('textarea, input[type=text], input:not([type])') ? [active.selectionStart, active.selectionEnd] : null;
 seite.close('still');
 showSeite(id);
 if (!seite) return;
 const { form, handlers } = seite;
 // Zuerst mit den Folgen jeder Änderung (z. B. andere Kategorien nach neuem Bereich), dann noch einmal nur die Werte
 changes.forEach(([name, value]) => {
  if (isKind(name)) { const pick = form.querySelector(`[data-ov=kindpick][data-kind="${value}"]`); if (pick) handlers.kindpick(pick, form); return; }
  setSeiteField(form, name, value)?.dispatchEvent(new Event('change', { bubbles: true }));
 });
 changes.forEach(([name, value]) => {
  const field = !isKind(name) && setSeiteField(form, name, value);
  if (name === 'note' && field) showNoteLinks(field.parentElement, value);
 });
 ovKindMenuOpen(form, false);
 open.forEach(sec => {
  const head = form.querySelector(`.acc[data-sec="${sec}"] > .acch`);
  if (!head) return;
  head.setAttribute('aria-expanded', 'true');
  head.nextElementSibling.hidden = false;
 });
 form.scrollTop = top;
 const again = active?.name && form.querySelector(`[name="${CSS.escape(active.name)}"]`);
 if (!again) {
  if (active) form.focus({ preventScroll: true });
  return;
 }
 if (again.matches('.notebox > textarea')) again.parentElement.classList.remove('shown');
 again.focus({ preventScroll: true });
 if (cursor) again.setSelectionRange(...cursor);
}

// ---- Öffnen und Schließen (aufgerufen aus Teil 18) ----
// Woran man merkt, dass sich an dem Gezeigten etwas geändert hat
function seiteKey(id) {
 const kat = notizKat(id);
 if (kat) return JSON.stringify([state.cats, allTasks().filter(t => isIn(t, kat.bereich.id, kat.kategorie.id)).length]);
 const bereich = notizBereich(id);
 if (bereich) return JSON.stringify([state.cats, allTasks().filter(t => isIn(t, bereich.id)).length]);
 const task = getTask(id), card = cardOf(task);
 return JSON.stringify([task, card, state.cats, state.tags, allCards().filter(isTheme).map(c => [c.id, c.t, c.done]),
  task.needs.map(getTask), allTasks().filter(t => t.needs.includes(id)), state.headSets]);
}
function showSeite(id) {
 const kat = notizKat(id);
 const bereich = notizBereich(id);
 if (bereich) notizPanel().style.setProperty('--c', bereich.color);  // vielleicht gerade geändert
 if (kat) kategorieActions(kat.bereich.id, kat.kategorie.id, '', runSeite); else if (bereich) bereichActions(bereich.id, '', runSeite); else itemOverlay(id, '', runSeite);
 if (seite) seite.key = seiteKey(id);
}
function openSeite() {
 if (seite) { refreshSeite(); return; }
 const panel = notizPanel();
 const opening = !document.body.classList.contains('npseitig');
 if (!panel.classList.contains('npseitig')) {
  // Erst ohne Bewegung nach rechts außen stellen, sonst käme es beim ersten Mal schräg von unten
  panel.style.transition = 'none';
  panel.classList.add('npseitig');
  panel.getBoundingClientRect();
  panel.style.transition = '';
 }
 const place = () => notizItem()?.getBoundingClientRect().top;
 const before = place();
 document.body.classList.add('npseitig');
 showSeite(notizId);
 if (opening) settleSeite(before, place);
 // Steht das To-Do seitlich nicht ganz im Bild (die Liste ist jetzt schmaler), dorthin scrollen
 const box = notizItem()?.closest('.col, .dcol');
 const row = box?.parentElement;
 if (!row) return;
 const b = box.getBoundingClientRect(), r = row.getBoundingClientRect();
 if (b.right > r.right) row.scrollLeft += Math.min(b.right - r.right, b.left - r.left);
 else if (b.left < r.left) row.scrollLeft -= r.left - b.left;
}
// Die Liste ist schmaler oder breiter geworden: Höhen anpassen und das To-Do unter der Maus an seinem Platz lassen
function settleSeite(before, place) {
 fitColumns();
 fitDayColumns();
 updateColumnEdges();
 const now = place();
 const item = notizItem();
 if (before === undefined || now === undefined) return;
 // Der Kopf einer Kategorie steht in seiner Spalte fest, ihn und einen Bereich verschiebt nur die Seite
 (!item.matches('.colhead, .cathead, .catbar') && notizScroller(item) || document.scrollingElement).scrollTop += now - before;
}
// Nach jedem Neubau der Ansicht: nur neu bauen, wenn sich etwas an diesem To-Do geändert hat
function refreshSeite() {
 if (!seite || seitePressed || !notizZiel(seite.id) || seite.key === seiteKey(seite.id)) return;
 rebuildSeite();
}
// Geändertes übernehmen wie mit „Fertig“, sonst nichts tun
function saveSeite() {
 if (!seite) return;
 if (seiteChanges().length) rebuildSeite();
 seite?.close(seiteChanges().length ? 'ok' : 'still');
}
// Vor dem Bearbeiten an Ort und Stelle: Geändertes im offenen Panel zuerst speichern. Das baut die Ansicht neu, das Textfeld
// käme sonst gleich wieder weg. true = then läuft gleich danach
function saveSeiteFirst(then) {
 if (!seite || !seiteChanges().length) return false;
 saveSeite();
 setTimeout(then);
 return true;
}
function closeSeite() {
 saveSeite();
 if (!document.body.classList.contains('npseitig')) return;
 const place = () => notizItem()?.getBoundingClientRect().top;
 const before = place();
 document.body.classList.remove('npseitig');
 settleSeite(before, place);
}
// Sichern, ohne zu schließen
function keepSeite() {
 if (!seite || !seiteChanges().length) return;
 saveSeite();
 setTimeout(() => { if (notizId && !seite && notizZiel(notizId) && document.body.classList.contains('npseitig')) showSeite(notizId); });
}
// Nicht mehr festhalten: Es schließt, wenn nicht noch der Text auf der Karte bearbeitet wird. true = es war festgehalten
function releaseSeite(wait = 0) {
 const held = !!seiteFest;
 seiteFest = null;
 if (held) syncNotizpanel(wait);
 return held;
}
// Klick daneben. Wartet wie die Linien, ob es ein Doppelklick auf ein anderes To-Do wird, dann wechselt nur der Inhalt.
document.addEventListener('click', event => { if (!event.target.closest?.('.npanel')) releaseSeite(PLUS_TAP_MS + 60); }, true);
document.addEventListener('pointerdown', event => {
 seitePressed = !!event.target.closest?.('.npseite');
 if (seitePressed && seite) seiteFest = seite.id;
 // Rechtsklick in die Liste: Geändertes sichern, bevor das Menü aufgeht
 if (event.button === 2 && !event.target.closest?.('.npanel')) keepSeite();
}, true);
['pointerup', 'pointercancel'].forEach(type => document.addEventListener(type, () => {
 if (!seitePressed) return;
 setTimeout(() => { seitePressed = false; refreshSeite(); }, 50);  // erst nach dem Klick
}, true));
// App im Hintergrund: Geändertes gleich sichern
document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') keepSeite(); });
// Fenster wird so schmal wie ein Handy oder wieder breit: schließen, beim nächsten Tipp passt die Form
matchMedia('(max-width:600px)').addEventListener('change', () => { if (notizId) leaveNotizpanel(); });
