// Meine Power-Liste, Teil 18: Notizpanel am unteren Bildschirmrand.
// Alle Teile teilen sich einen Namensraum; die Reihenfolge steht in index.html (siehe DEVELOPING.md).
/* ---------- Notizpanel ----------
   Fährt von unten herein, sobald an einem To-Do die „+“-Linien stehen (ein Tipp auf den Text) oder sein Text bearbeitet
   wird (Doppeltipp). Ein Tipp zeigt die Notiz nur an, ohne Tastatur. Beim Bearbeiten steht das Panel direkt über der
   Tastatur, ein Tipp hinein schreibt die Notiz. Ohne Notiz ist es nur eine schmale Zeile „Notiz hinzufügen“.
   Zu welchem To-Do die Notiz gehört, zeigen sein Text oben im Panel und die Liste: Alles andere ist gedämpft (.npwahl).
   Ein Tipp auf den Kopf einer Themenkarte (ein- oder aufgeklappt) zeigt genauso die Notiz der Karte (tapCardHead).
   Rechts neben dem Text steht ⋯: Das Panel fährt hoch und wird zum Overlay mit allen Einstellungen (openNotizMenu).
   Mit dem Finger lässt sich dasselbe Overlay am Panel nach oben aufziehen (startNotizZug).
   Ganz rechts in der Ecke steht ×: Es schließt Panel und Linien (leaveNotizpanel), genau wie noch ein Tipp auf den Text.
   Offen bleibt es, solange die Linien oder das Textfeld da sind oder man in der Notiz schreibt (syncNotizpanel).
   Zum Ausbauen: diese Datei, css/notizpanel.css, ihre Einträge in index.html und sw.js und die Aufrufe von
   openNotizpanel, syncNotizpanel, tapCardHead, hideCardNotiz und „.npanel“ in den anderen Dateien entfernen.
   ⋯ steht dann wieder neben dem Textfeld, wenn startRename und startHeadEdit (07) editInPlace ein menu mitgeben. */
const NOTIZ_CLOSE_MS = 300;  // nach dem Schreiben kurz warten, damit unter dem Finger nichts wegrutscht
let notizId = null;          // To-Do, dessen Notiz das Panel zeigt (null = zu)
let notizCard = null;        // Themenkarte, die nach einem Tipp auf ihren Kopf offen ist (nur am Handy)
let notizCardTimer = null;
let notizStart = null;       // { note, before } beim Hineintippen, für Escape und „Rückgängig“
let notizSaveTimer = null;
let notizSyncTimer = null;
let notizScrollTimers = [];
let notizNeubau = false;     // die Ansicht baut sich gerade neu, das Panel bleibt, wie es ist
let notizBlendeTimer = null;
// Langsamer Doppeltipp: Das Panel ist gerade erst unter den Finger gefahren, gemeint war der Text
let notizLateTap = false;
let notizPads = [];          // Elemente, die unten Platz bekommen haben, damit sich weit genug scrollen lässt

// Ein Tipp auf den Namen im Panel klappt die Notiz auf eine Zeile ein und wieder aus. Gilt für alle Notizen, bis man wieder
// tippt, und bleibt nur auf diesem Gerät gemerkt. Beim Schreiben ist das Feld immer ausgeklappt.
const NOTIZ_KLEIN_KEY = 'powerliste-notiz-klein';
let notizKlein = false;
try { notizKlein = localStorage.getItem(NOTIZ_KLEIN_KEY) === '1'; } catch (e) {}
function toggleNotizKlein() {
 if (notizTyping() || !notizPanel().classList.contains('npmehr')) return;
 notizKlein = !notizKlein;
 try { if (notizKlein) localStorage.setItem(NOTIZ_KLEIN_KEY, '1'); else localStorage.removeItem(NOTIZ_KLEIN_KEY); } catch (e) {}
 document.querySelectorAll('#npanel .npnotiz').forEach(el => { el.scrollTop = 0; });
 fitNotizpanel();
 showNotizItem();
}

const notizPanel = () => $('#npanel');
const notizField = () => $('#npanel textarea');
const notizTyping = () => !!notizId && document.activeElement === notizField();
// Am Desktop zeigt das Panel auch Kategorien und Bereiche (19). notizId ist dann „kat|Bereich|Kategorie“ bzw. „ber|Bereich“
// statt der ID eines To-Dos.
const katKey = (bereichId, kategorieId) => `kat|${bereichId}|${kategorieId}`;
function notizKat(id) {
 const [kind, bereichId, kategorieId] = (id || '').split('|');
 const bereich = kind === 'kat' && getBereich(bereichId);
 const kategorie = bereich && bereich.subs.find(k => k.id === kategorieId);
 return kategorie ? { bereich, kategorie } : null;
}
const berKey = id => `ber|${id}`;
function notizBereich(id) {
 const [kind, bereichId] = (id || '').split('|');
 return kind === 'ber' && getBereich(bereichId) || null;
}
// Wozu das Panel gehört: To-Do, Themenkarte, Kategorie oder Bereich
const notizZiel = id => getTask(id) || notizKat(id)?.kategorie || notizBereich(id);
// Das To-Do (oder der Kopf der Themenkarte, der Kategorie oder des Bereichs) im Hauptbereich, zu dem das Panel gerade gehört
const notizItem = () => {
 const kat = notizKat(notizId);
 if (kat) return document.querySelector(`#acc .cat.open[data-cat="${CSS.escape(kat.bereich.id)}"] .col[data-area="${CSS.escape(kat.kategorie.id)}"] > .colhead`);
 const bereich = notizBereich(notizId);
 if (bereich) {
  const at = `[data-cat="${CSS.escape(bereich.id)}"]`;
  return document.querySelector(`#acc .cat.open${at} > .cathead, #acc .catbar${at}`);
 }
 const head = document.querySelector(`#acc .tc[data-id="${CSS.escape(notizId || '')}"] > .chd`);
 if (head) return head;
 const sel = `#acc .titem[data-id="${CSS.escape(notizId || '')}"]`;
 return document.querySelector(`${sel}.editing`) || document.querySelector('#acc .eline.ebefore + .titem')
  || plusOpen && document.querySelector(sel + (plusOpen.mirror ? '.mirror' : ':not(.mirror)')) || document.querySelector(sel);
};
function buildNotizpanel() {
 const panel = document.createElement('section');
 panel.id = 'npanel';
 panel.className = 'npanel';
 panel.inert = true;
 document.body.append(panel);
 panel.addEventListener('mousedown', event => {
  notizLateTap = Date.now() - plusTapAt < DOUBLE_TAP_MS;
  if (notizLateTap || event.target.closest('.npok, .nptitel, .npmenu, .npclose')) event.preventDefault();
 });
 panel.addEventListener('click', event => {
  if (notizLateTap) {
   notizLateTap = false;
   if (notizCard) { startHeadEdit(notizCard); return; }
   const title = notizItem()?.querySelector('.t[data-act="rename"]');
   if (title) startRename(title);
  } else if (event.target.closest('.npmenu')) openNotizMenu();
  else if (event.target.closest('.npclose')) leaveNotizpanel();
  else if (event.target.closest('.nptitel')) toggleNotizKlein();
  else if (event.target.closest('.npok')) notizField().blur();
 });
 panel.addEventListener('touchstart', startNotizZug, { passive: true });
 panel.addEventListener('focusin', event => {
  if (!event.target.matches('.npnotiz')) return;
  const task = getTask(notizId);
  notizStart = task && { note: task.note || '', before: snapshot() };
  fitNotizpanel();
  showNotizItem();
 });
 panel.addEventListener('input', () => {
  fitNotizpanel();
  clearTimeout(notizSaveTimer);
  notizSaveTimer = setTimeout(saveNotiz, 500);
 });
 panel.addEventListener('focusout', event => {
  if (event.target.matches('.npnotiz')) { finishNotiz(); fitNotizpanel(); }
  syncNotizpanel(NOTIZ_CLOSE_MS);
 });
 panel.addEventListener('keydown', event => {
  if (!event.target.matches('.npnotiz')) return;
  event.stopPropagation();
  if (event.key !== 'Escape') return;
  event.preventDefault();
  if (notizStart) event.target.value = notizStart.note;
  event.target.blur();
 });
 return panel;
}
function openNotizpanel(id, color) {
 const task = notizZiel(id);
 if (!task) return;
 clearTimeout(notizSyncTimer);
 const panel = notizPanel() || buildNotizpanel();
 const same = notizId === id;
 if (notizCard !== id) notizCard = null;
 if (!same) blendNotiz();
 // Dasselbe To-Do: Panel stehen lassen, markNotizItem gleicht Text und Notiz an
 if (!same) {
  saveSeite();  // 19
  finishNotiz();
  notizId = id;
  const note = task.note || '';
  panel.style.setProperty('--c', color || GRAY);
  panel.innerHTML = `<button type="button" class="nptitel"><span></span>${ICON_CHEVRON}</button><button type="button" class="npmenu" title="Einstellungen" aria-label="Einstellungen" aria-haspopup="dialog">${ICON_DOTS}</button>`
   + `<button type="button" class="npclose" title="Schließen" aria-label="Schließen">${ICON_CLOSE}</button>`
   + noteFieldHtml(`<textarea class="npnotiz" rows="1" placeholder="Notiz hinzufügen" aria-label="Notiz">${esc(note)}</textarea>`, 'npnotiz', note, true)
   + `<button type="button" class="npok" aria-label="Notiz fertig">${NOTIZ_OK_ICON}</button>`;
 }
 if (seiteWanted()) openSeite(); else panel.classList.remove('npseitig');  // 19
 panel.inert = false;
 panel.classList.add('on');
 document.body.classList.add('npopen');
 markNotizItem();
 fitNotizpanel();
 if (!notizNeubau) showNotizItem();
}
// Beim Öffnen und Schließen blendet die Liste weich ab und auf (css/notizpanel.css)
function blendNotiz() {
 document.body.classList.add('npblende');
 clearTimeout(notizBlendeTimer);
 notizBlendeTimer = setTimeout(() => document.body.classList.remove('npblende'), 300);
}
/* Die Ansicht wurde neu gebaut (render), z. B. nach einem Abgleich: Noch im selben Bild das To-Do wieder markieren und den
   Platz unten wiederherstellen, bevor render() die Scroll-Position setzt. Sonst flackert die Liste oder springt. */
function rebuildNotizItem() {
 if (!notizId) return;
 const item = notizZiel(notizId) && notizItem();
 if (item) {
  item.classList.add('npwahl');
  const box = notizScroller(item);
  const lost = notizPads.find(pad => !pad.isConnected);
  if (box && lost) { box.style.paddingBottom = lost.style.paddingBottom; notizPads.push(box); }
 }
 notizPads = notizPads.filter(pad => pad.isConnected);
 syncNotizpanel();
}
// Das Element, in dem das To-Do scrollt (null = nur die Seite)
function notizScroller(item) {
 for (let box = item.parentElement; box && box !== document.body; box = box.parentElement) {
  if (/auto|scroll/.test(getComputedStyle(box).overflowY)) return box;
 }
 return null;
}
// Linien nach dem Neubau wieder einsetzen, ohne die Liste zu verschieben (man kann inzwischen woanders hingescrollt haben)
function keepNotizScroll(show) {
 notizNeubau = true;
 try { show(); } finally { notizNeubau = false; }
}
// × im Panel: Getipptes sichern (Text oder Notiz), dann Linien und Panel schließen
function leaveNotizpanel() {
 document.activeElement?.blur();
 hidePlusLines();
 closeNotizpanel();
}
/* ⋯ im Panel: genauso schließen, dann nimmt das Overlay den Platz des Panels ein und fährt von dort
   nach oben (.npauf in css/notizpanel.css). Nach dem Schließen ist auch das Panel zu. */
function openNotizMenu() {
 const id = notizId;
 leaveNotizpanel();
 itemOverlay(id);
 $('#modal .box')?.classList.add('npauf');
}
/* Panel mit dem Finger nach oben ziehen: Das Overlay hinter ⋯ hängt am Finger. Weit genug oder mit Schwung losgelassen fährt
   es ganz auf, sonst zurück, und das Panel steht wieder da wie vorher. Eine lange, ausgeklappte Notiz scrollt weiter
   in sich, dort zieht man an der Zeile mit dem Namen. */
const ZUG_START = 8;         // ab hier (px) ist es ein Ziehen und kein Tipp
const ZUG_WEIT = 90;         // so weit (px) gezogen bleiben die Einstellungen offen
const ZUG_SCHWUNG = .4;      // so schnell (px/ms) losgelassen zählt allein die Richtung
const ZUG_MS = 250;          // Ausfahren bzw. Zurückfahren nach dem Loslassen, wie in css/notizpanel.css
function startNotizZug(event) {
 if (event.touches.length > 1 || !notizId || seite || !$('#modal').hidden) return;
 const view = event.target.closest('.noteview');
 const text = event.target.closest('.npnotiz');
 if (text && text.scrollHeight > text.clientHeight + 1 && getComputedStyle(text).overflowY !== 'hidden') return;
 const target = event.composedPath()[0];
 const { clientX: startX, clientY: startY } = event.touches[0];
 const listening = new AbortController();
 let zug = null, lastY = startY, lastAt = event.timeStamp, speed = 0;
 const move = moveEvent => {
  if (moveEvent.touches.length > 1) { end(false); return; }
  const { clientX: x, clientY: y } = moveEvent.touches[0];
  if (!zug) {
   const up = startY - y;
   if (view && noteSelected(view)) { listening.abort(); return; }  // Langtipp: Die Markierung wird größer gezogen
   if (Math.hypot(x - startX, up) < ZUG_START) return;
   if (up <= Math.abs(x - startX) || !$('#modal').hidden || !notizId) { listening.abort(); return; }
   zug = beginNotizZug();
  }
  if (moveEvent.cancelable) moveEvent.preventDefault();
  const ms = moveEvent.timeStamp - lastAt;
  if (ms > 0) speed = (lastY - y) / ms;
  lastY = y;
  lastAt = moveEvent.timeStamp;
  zug.to(startY - y);
 };
 const end = open => {
  listening.abort();
  if (zug) zug.end(open);
 };
 const release = endEvent => {
  if (zug && endEvent.cancelable) endEvent.preventDefault();  // sonst klickt es im Overlay, das jetzt unter dem Finger liegt
  if (endEvent.timeStamp - lastAt > 100) speed = 0;           // vor dem Loslassen angehalten
  end(Math.abs(speed) > ZUG_SCHWUNG ? speed > 0 : startY - lastY >= ZUG_WEIT);
 };
 // Am berührten Element selbst: Baut sich die Notiz beim Sichern neu, kämen die Ereignisse sonst nicht mehr am Panel an
 const opt = { signal: listening.signal, passive: false };
 target.addEventListener('touchmove', move, opt);
 target.addEventListener('touchend', release, opt);
 target.addEventListener('touchcancel', () => end(false), opt);
}
// Overlay auf Höhe des Panels öffnen. to(px) = so weit hochgezogen, end(true) = auffahren, end(false) = zurück zum Panel
function beginNotizZug() {
 const id = notizId, card = notizCard, lines = plusOpen;
 const color = notizPanel().style.getPropertyValue('--c');
 const from = notizPanel().getBoundingClientRect().top;
 openNotizMenu();
 const modalEl = $('#modal');
 const box = modalEl.querySelector('.box');
 box.classList.replace('npauf', 'npzug');
 const way = Math.max(1, from - box.getBoundingClientRect().top);
 const to = px => {
  const part = Math.min(1, Math.max(0, px / way));
  box.style.transform = `translateY(${way * (1 - part)}px)`;
  modalEl.style.setProperty('--zug', part);
 };
 const end = open => {
  if (!box.isConnected) { modalEl.style.removeProperty('--zug'); return; }  // inzwischen mit „Zurück“ geschlossen
  box.classList.add('nplos');
  to(open ? way : 0);
  setTimeout(async () => {
   modalEl.style.removeProperty('--zug');
   if (!box.isConnected) return;
   if (open) { box.classList.remove('npzug', 'nplos'); box.style.transform = ''; return; }
   ovClose(null);
   await new Promise(done => setTimeout(done));  // erst räumt das Overlay auf (ovDiscard)
   reopenNotiz(id, card, lines, color);
  }, state.anim ? ZUG_MS : 0);
 };
 return { to, end };
}
// Panel und Linien ohne Hereinfahren wieder so hinstellen wie vor dem Ziehen
function reopenNotiz(id, card, lines, color) {
 if (notizId || !getTask(id) || !$('#modal').hidden) return;
 const panel = notizPanel();
 panel.style.transition = 'none';
 if (isCard(getTask(id))) { notizCard = card || id; openNotizpanel(id, color); }
 else { plusOpen = lines || { id, mirror: false, view: state.view }; restorePlusLines(); }
 panel.getBoundingClientRect();
 panel.style.transition = '';
}
/* Kopf einer Themenkarte: ein Tipp (auch neben den Text) zeigt ihre Notiz, noch einer schließt sie, Doppeltipp bearbeitet.
   Am Desktop kommt das Seitenpanel (19) erst mit dem Doppelklick, ein Klick schließt es nur (releaseSeite).
   Knöpfe im Kopf (Kreis, Pfeil, Planungsschalter) und ein leerer Kopf gehören nicht dazu. */
function cardHeadText(target) {
 const head = target.closest?.('#acc .tc > .chd:not(.editing)');
 if (!head || target.closest('button, input')) return null;
 return head.querySelector('.t[data-act="hren"]:not(.tph)');
}
function tapCardHead(titleEl) {
 clearTimeout(notizCardTimer);
 const id = titleEl.dataset.id;
 if (secondTap(titleEl)) { startHeadEdit(id); return; }
 if (linkTap || seiteWanted()) return;  // Tipp auf einen Weblink im Text öffnet nur ihn (13)
 plusTapAt = Date.now();
 notizCardTimer = setTimeout(() => {
  if (!$('#modal').hidden || activeDrag || fokusOpen() || document.querySelector('#acc .editing')) return;
  if (notizCard === id) { hideCardNotiz(); return; }
  const card = document.querySelector(`#acc .tc[data-id="${CSS.escape(id)}"]`);
  if (!card) return;
  notizCard = id;
  openNotizpanel(id, card.style.getPropertyValue('--c'));
 }, PLUS_TAP_MS);
}
// true = die Notiz einer Themenkarte war offen
function hideCardNotiz() {
 clearTimeout(notizCardTimer);
 if (!notizCard) return false;
 notizCard = null;
 syncNotizpanel();
 return true;
}
// Tipp woanders hin. Etwas später als ein Tipp auf ein anderes To-Do wirkt, dann wechselt das Panel nur den Inhalt.
document.addEventListener('click', event => {
 if (event.target.closest?.('.npanel') || cardHeadText(event.target)) return;
 clearTimeout(notizCardTimer);
 if (!notizCard) return;
 notizCard = null;
 syncNotizpanel(PLUS_TAP_MS + 60);
}, true);
// Text des To-Dos oben im Panel und die Markierung in der Liste, auch nach einem Neubau der Ansicht oder geändertem Text
function markNotizItem() {
 const task = notizZiel(notizId);
 const kat = notizKat(notizId);
 const bereich = notizBereich(notizId);
 const title = bereich ? bereich.name : kat ? katName(task) : shownTitle(task) || (isCard(task) ? cardLabel(task) : '');
 notizPanel().setAttribute('aria-label', bereich ? `Bereich „${title}“` : kat ? `Kategorie „${title}“` : `Notiz zu „${title}“`);
 $('#npanel .nptitel span').textContent = title;
 document.querySelectorAll('#acc .npwahl').forEach(el => el.classList.remove('npwahl'));
 notizItem()?.classList.add('npwahl');
 refreshSeite();  // 19
 // Notiz inzwischen geändert (Rückgängig, anderes Gerät)
 const field = notizField();
 if (notizTyping() || field.value.trim() === (task.note || '')) return;
 field.value = task.note || '';
 showNoteLinks(field.parentElement, field.value);
 fitNotizpanel();
}
const NOTIZ_AUTO_HOEHE = CSS.supports('field-sizing', 'content');
const NOTIZ_OK_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
// Feld so hoch wie sein Text (Obergrenze in css/notizpanel.css). Das macht der Browser selbst (field-sizing), nur ältere
// brauchen die gemessene Höhe. --nph = Höhe des Panels, der Hinweis (Toast) steht darüber.
function fitNotizpanel() {
 const field = notizField();
 if (!field) return;
 const panel = notizPanel();
 const top = field.scrollTop;
 if (!NOTIZ_AUTO_HOEHE) {
  panel.classList.remove('npklein');  // eingeklappt ließe sich die Höhe des Textes nicht messen
  field.style.height = 'auto';
  if (field.scrollHeight) field.style.height = field.scrollHeight + 'px';
 }
 field.scrollTop = top;  // sonst springt eine lange Notiz beim Tippen nach oben
 // Mehr als eine Zeile (44px): Der Name bekommt einen Pfeil und klappt die Notiz ein und aus
 const text = field.parentElement.classList.contains('shown') ? $('#npanel .noteview') : field;
 panel.classList.toggle('npmehr', text.scrollHeight > 50);
 panel.classList.toggle('npklein', notizKlein);
 $('#npanel .nptitel').setAttribute('aria-expanded', !notizKlein);
 document.documentElement.style.setProperty('--nph', notizPanel().offsetHeight + 'px');
}
// Notiz speichern, ohne neu zu zeichnen (die Tastatur bleibt offen)
function saveNotiz() {
 clearTimeout(notizSaveTimer);
 const task = notizStart && getTask(notizId);
 if (!task) return;
 const text = notizField().value.trim();
 if ((task.note || '') === text) return;
 if (text) task.note = text; else delete task.note;
 save();
}
// Fertig geschrieben: speichern, ein Schritt für „Rückgängig“
function finishNotiz() {
 saveNotiz();
 const start = notizStart;
 notizStart = null;
 const task = start && getTask(notizId);
 if (!task || (task.note || '') === start.note) return;
 undoSnapshot = start.before;
 toast('Notiz gespeichert.', true);
}
// Schließen, wenn nichts mehr offen ist, wozu das Panel gehört. Immer verzögert: Beim Wechsel vom Textfeld in die Notiz
// baut sich die Ansicht neu, bevor die Notiz den Cursor hat.
function syncNotizpanel(wait = 0) {
 if (!notizId) return;
 clearTimeout(notizSyncTimer);
 notizSyncTimer = setTimeout(() => {
  if (!notizId) return;
  const lines = plusOpen && plusOpen.id === notizId;
  const sel = `[data-id="${CSS.escape(notizId)}"]`;
  const editing = notizKat(notizId) || notizBereich(notizId) ? notizItem()?.querySelector('.renaming') : document.querySelector(`#acc .titem.editing${sel}, #acc .tc${sel} > .chd.editing`);
  const card = notizCard === notizId && document.querySelector(`#acc .tc${sel} > .chd`);
  if (!notizZiel(notizId) || !(lines || editing || card || notizTyping() || seiteFest === notizId)) closeNotizpanel();
  else markNotizItem();
 }, wait);
}
function closeNotizpanel() {
 closeSeite();  // 19
 seiteFest = null;
 blendNotiz();
 finishNotiz();
 notizId = null;
 notizCard = null;
 notizScrollTimers.forEach(clearTimeout);
 clearNotizPads();
 const panel = notizPanel();
 panel.inert = true;
 panel.classList.remove('on');
 document.body.classList.remove('npopen');
 document.querySelectorAll('#acc .npwahl').forEach(el => el.classList.remove('npwahl'));
}
/* Das To-Do mit seinen Linien über das Panel scrollen. Erst wenn kein zweiter Tipp mehr kommen kann, sonst rutscht der
   Text unter dem Finger weg, und noch einmal, wenn die Tastatur da ist (manche Handys melden sie spät). */
function showNotizItem() {
 notizScrollTimers.forEach(clearTimeout);
 const first = Math.max(0, plusTapAt + DOUBLE_TAP_MS - Date.now());
 notizScrollTimers = [first, first + 300, first + 700].map(ms => setTimeout(scrollNotizItem, ms));
}
function clearNotizPads() {
 notizPads.forEach(el => { el.style.paddingBottom = ''; });
 notizPads = [];
}
function scrollNotizItem() {
 if (notizId) fitNotizpanel();  // Schrift oder Breite können sich nach dem Öffnen noch geändert haben
 const item = notizId && !activeDrag && notizItem();
 if (!item || notizKat(notizId) || notizBereich(notizId)) return;  // der Kopf einer Spalte oder eines Bereichs ist schon zu sehen
 let last = item;
 while (last.nextElementSibling?.matches('.eline')) last = last.nextElementSibling;
 const first = item.previousElementSibling?.matches('.eline') ? item.previousElementSibling : item;
 // offsetHeight statt der Oberkante im Fenster, weil das Panel noch hereinfahren kann
 const kb = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--kb')) || 0;
 const limit = innerHeight - kb - (seite ? 0 : notizPanel().offsetHeight) - 8;
 const hidden = () => Math.ceil(last.getBoundingClientRect().bottom - limit);
 const page = document.scrollingElement;
 for (let box = item.parentElement; box; box = box.parentElement) {
  if (hidden() <= 0) return;
  const isPage = box === document.body;
  if (!isPage && !/auto|scroll/.test(getComputedStyle(box).overflowY)) continue;
  const scroller = isPage ? page : box;
  // Nicht weiter, als dass die Zeile oben noch ganz zu sehen ist
  const top = isPage ? 110 : box.getBoundingClientRect().top + 44;
  const by = Math.min(hidden(), Math.floor(first.getBoundingClientRect().top - top));
  if (by <= 0) continue;
  const missing = by - (scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop);
  if (missing > 0 && (isPage || scroller.scrollHeight > scroller.clientHeight)) {
   box.style.paddingBottom = (parseFloat(getComputedStyle(box).paddingBottom) || 0) + Math.ceil(missing) + 'px';
   if (!notizPads.includes(box)) notizPads.push(box);
  }
  scroller.scrollTop += by;
  if (isPage) return;
 }
}
window.visualViewport?.addEventListener('resize', () => { if (notizId) showNotizItem(); });
// Nicht jede Fläche nimmt dem Feld beim Antippen von selbst den Cursor
document.addEventListener('click', event => {
 if (notizTyping() && !event.target.closest?.('.npanel')) notizField().blur();
}, true);
// App in den Hintergrund: Getipptes gleich sichern
document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') saveNotiz(); });
