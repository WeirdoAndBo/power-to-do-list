// Meine Power-Liste, Teil 06: Navigation und Leisten: Pfeile und Kategorie-Menü am Handy, Schnelleingabe unten, runder „+“-Knopf, Namen umbenennen, Desktop-Bereiche.
// Alle Teile teilen sich einen Namensraum; die Reihenfolge steht in index.html (siehe DEVELOPING.md).
/* ---------- Handy: Pfeile neben den Spalten und Menü mit allen Kategorien ----------
   Kurz tippen auf ‹ oder › = eine Spalte weiter (am Ende geht es vorne wieder los).
   Lange drücken (oder Rechtsklick) = kleines Menü mit allen Kategorien (auch der ausgeblendeten Sammlung)
   und „+ Kategorie“. Die Einträge sind normale Knöpfe mit data-act und laufen durch den Klick-Verteiler unten. */
const LONG_PRESS_MS = 450;
let longPress = null;          // { timer, x, y, button } solange ein Pfeil gedrückt gehalten wird
let swallowArrowClick = false; // Loslassen nach langem Drücken ist kein Klick
function stepColumn(direction, button) {
 const count = columnsOf(visibleBereiche().find(b => b.id === state.openCat)).length;
 if (count < 2) { openKatMenu(button); return; }
 goToColumn((currentColumn + direction + count) % count, true);
}
function closeKatMenu() {
 const menu = document.querySelector('.ctxmenu');
 if (menu) menu.remove();
 popMenuKey = null;
}
// Ein Menü (z. B. ⋯) geht beim erneuten Tippen auf denselben Knopf wieder zu. Das Tippen schließt es schon
// beim Aufsetzen (pointerdown, siehe unten); der Klick danach darf es dann nicht gleich wieder öffnen.
let popMenuKey = null;
let skipMenuKey = null, skipMenuUntil = 0;
const menuKey = el => el && el.dataset ? `${el.dataset.act || ''}:${el.dataset.id || ''}` : '';
// Kleines Menü neben einem Knopf (anchor). html = Inhalt. Links vom Bildschirm-Mittelpunkt öffnet es nach rechts.
// Ist der Knopf ein ⋯ (drei Punkte), geht das Menü von den Punkten aus auf: Die Punkte liegen dann rechts oben
// im Menü, genau an ihrer alten Stelle (passt es unten nicht hin, rechts unten und das Menü geht nach oben auf).
const isDotsButton = el => !!el && el.querySelectorAll(':scope > svg circle').length === 3;
// takeFocus = false: der Cursor bleibt, wo er ist (Menü am „+“ beim Tippen, sonst ginge die Tastatur zu)
function openPopMenu(anchor, html, label, takeFocus = true) {
 const key = menuKey(anchor);
 const wasOpen = !!document.querySelector('.ctxmenu') && popMenuKey === key;
 closeKatMenu();
 if (wasOpen || (skipMenuKey === key && Date.now() < skipMenuUntil)) { skipMenuKey = null; return; }
 popMenuKey = key;
 const menu = document.createElement('div');
 menu.className = 'ctxmenu';
 menu.setAttribute('role', 'menu');
 menu.setAttribute('aria-label', label);
 const bereichEl = anchor.closest('.cat');
 if (bereichEl) menu.style.setProperty('--c', bereichEl.style.getPropertyValue('--c'));
 menu.innerHTML = html;
 document.body.append(menu);
 const r = anchor.getBoundingClientRect();
 if (isDotsButton(anchor)) { placeDotsMenu(menu, anchor, r); return; }
 const width = menu.offsetWidth;
 const left = r.left + r.width / 2 < innerWidth / 2 ? r.right + 6 : r.left - width - 6;
 menu.style.left = Math.max(8, Math.min(left, innerWidth - width - 8)) + 'px';
 const top = Math.max(8, Math.min(r.top, innerHeight - menu.offsetHeight - 8));
 menu.style.top = top + 'px';
 if (takeFocus) menu.querySelector('button')?.focus({ preventScroll: true });
}
function placeDotsMenu(menu, anchor, r) {
 const pad = 6;
 const dots = document.createElement('button');
 dots.type = 'button';
 dots.className = 'ctxdots';
 dots.dataset.act = 'closemenu';
 dots.setAttribute('aria-label', 'Menü schließen');
 dots.innerHTML = anchor.querySelector('svg').outerHTML;
 dots.style.width = r.width + 'px';
 dots.style.height = r.height + 'px';
 menu.classList.add('fromdots');
 menu.style.setProperty('--dh', r.height + 'px');
 menu.prepend(dots);
 const width = Math.max(menu.offsetWidth, r.width + 2 * pad);
 const height = menu.offsetHeight;
 const up = r.top - pad + height > innerHeight - 8 && r.bottom + pad - height >= 8;
 if (up) menu.classList.add('up');
 const left = Math.max(8, Math.min(r.right + pad - width, innerWidth - width - 8));
 const top = up ? r.bottom + pad - menu.offsetHeight : Math.max(8, Math.min(r.top - pad, innerHeight - height - 8));
 menu.style.left = left + 'px';
 menu.style.top = top + 'px';
 // Die Punkte im Menü genau über die Punkte darunter legen (auch wenn das Menü am Rand verschoben wurde)
 dots.style.left = (r.left - left) + 'px';
 dots.style.top = (r.top - top) + 'px';
 menu.querySelector('button:not(.ctxdots)')?.focus({ preventScroll: true });
}
function openKatMenu(anchor) {
 if (state.view === 'heute') { openDayMenu(anchor); return; }
 const bereich = getBereich(anchor.dataset.id);
 if (!bereich) return;
 const columns = columnsOf(bereich);
 const items = bereich.subs.map(k => {
  const i = columns.indexOf(k);
  // Ausgeblendet: antippen zeigt die Spalte, ohne die Einstellung zu ändern
  return i < 0
   ? `<button role="menuitem" class="off" data-act="peekcol" data-id="${bereich.id}" data-s="${k.id}">${katLabelHtml(k)}<small>ausgeblendet</small></button>`
   : `<button role="menuitem" data-act="gocol" data-i="${i}" data-cat="${bereich.id}"${i === currentColumn ? ' aria-current="true"' : ''}>${katLabelHtml(k)}</button>`;
 }).join('') + `<hr><button role="menuitem" class="new" data-act="newsub" data-id="${bereich.id}">+ Kategorie</button>`;
 openPopMenu(anchor, items, `Kategorien von ${bereich.name}`);
 if (navigator.vibrate) try { navigator.vibrate(10); } catch (e) {}
}
// Dasselbe Menü im Tagesplan mit mehreren Tagen: alle Tagesspalten mit Datum
function openDayMenu(anchor) {
 const current = shownDayIndex();
 const items = dayColumns().map((column, i) => {
  const date = dateOfKey(column.dataset.day);
  const label = dayLabel(column.dataset.day);
  const name = label === 'Heute' || label === 'Morgen' ? label : date.toLocaleDateString('de-DE', { weekday: 'long' });
  return `<button role="menuitem" data-act="goday" data-i="${i}"${i === current ? ' aria-current="true"' : ''}>${esc(name)}<small>${date.getDate()}.${date.getMonth() + 1}.</small></button>`;
 }).join('');
 openPopMenu(anchor, items, 'Tage im Tagesplan');
 document.querySelector('.ctxmenu')?.style.setProperty('--c', GRAY);
 if (navigator.vibrate) try { navigator.vibrate(10); } catch (e) {}
}
function closeMenuOnOutsideTap(event) {
 // Tippen außerhalb des Menüs schließt es
 const menu = document.querySelector('.ctxmenu');
 if (menu && !menu.contains(event.target)) {
  const anchor = event.target.closest && event.target.closest('[data-act]');
  if (anchor && menuKey(anchor) === popMenuKey) { skipMenuKey = popMenuKey; skipMenuUntil = Date.now() + 1000; }
  closeKatMenu();
 }
 const arrow = event.target.closest && event.target.closest('.colarrow, .qarrow');
 if (!arrow || event.button > 0 || !arrow.dataset.id) return;
 swallowArrowClick = false;
 clearTimeout(longPress?.timer);
 longPress = {
  x: event.clientX, y: event.clientY, button: arrow,
  timer: setTimeout(() => { swallowArrowClick = true; longPress = null; openKatMenu(arrow); }, LONG_PRESS_MS)
 };
}
document.addEventListener('pointermove', event => {
 if (longPress && Math.hypot(event.clientX - longPress.x, event.clientY - longPress.y) > 10) { clearTimeout(longPress.timer); longPress = null; }
}, true);
['pointerup', 'pointercancel'].forEach(type => document.addEventListener(type, () => {
 if (longPress) { clearTimeout(longPress.timer); longPress = null; }
}, true));
// Handy: Bereichskopf (oder zugeklappte Leiste) lange drücken = Popup „Bereich bearbeiten“
// (Name, Farbe, Löschen). Nicht auf dem Schalter „Nur Startklares“.
let headPress = null;
// Nach dem langen Drücken (Bereichskopf, Karte, To-Do …) markiert das Handy sonst Text. Kurz keine Textauswahl, außer in Feldern.
let noSelectUntil = 0;
let swallowHoldClick = false;  // der Klick, der beim Loslassen nach dem langen Drücken noch kommt
document.addEventListener('selectstart', event => { if (Date.now() < noSelectUntil && !event.target.matches?.('input, textarea')) event.preventDefault(); }, true);
['pointerup', 'touchend'].forEach(type => document.addEventListener(type, () => {
 // Kommt nach dem Loslassen kein Klick (je nach Handy), darf der nächste echte Tipp nicht verschluckt werden
 if (swallowHoldClick) setTimeout(() => { swallowHoldClick = false; }, 350);
 if (Date.now() < noSelectUntil) setTimeout(() => { if (!document.activeElement?.matches?.('input,textarea')) getSelection()?.removeAllRanges(); }, 0);
}, true));
// Nach dem langen Drücken hebt sich der Kopf an. Jetzt ziehen = Reihenfolge der Bereiche ändern
// (dragBereich). Loslassen, ohne zu bewegen = Popup „Bereich bearbeiten“ (am Handy).
// Gilt für jeden Finger, auch auf Tablets; das Popup nur am Handy (am Desktop gibt es den Stift).
function holdBereichHead(event) {
 swallowHoldClick = false;  // neuer Finger = neuer Klick
 clearTimeout(headPress?.timer);
 headPress = null;
 if (event.button > 0 || !event.target.closest || !$('#modal').hidden) return;
 if (event.pointerType === 'mouse' || (!isNarrow() && event.pointerType !== 'touch' && event.pointerType !== 'pen')) return;
 const head = bereichHeadAt(event.target);
 if (!head) return;
 const id = bereichIdOf(head);
 head.classList.add('pressing');
 const startX = event.clientX, startY = event.clientY;
 headPress = {
  x: startX, y: startY, head,
  timer: setTimeout(() => {
   head.classList.remove('pressing');
   headPress = null;
   ignoreClicksUntil = Date.now() + 600;  // Loslassen ist kein Klick (klappt nicht zu)
   try { navigator.vibrate?.(12); } catch (e) {}
   noSelectUntil = Date.now() + 1500;
   swallowHoldClick = true;
   // Lange drücken nur noch zum Umsortieren. „Bereich bearbeiten“ öffnet sich per Doppeltipp auf den Kopf.
   dragBereich(event, head);
  }, HOLD_MS)
 };
}
// Kopf bzw. Leiste eines echten Bereichs unter dem Zeiger (nicht „Ohne Bereich“, nicht auf Schaltern/Stift/Feldern)
function bereichHeadAt(target) {
 if (!target.closest || !target.closest('#acc')) return null;
 const head = target.closest('.cathead, .catbar:not(.new)');
 if (!head || target.closest('.mswitch, .iconbtn, input, textarea')) return null;
 const id = bereichIdOf(head);
 return id && getBereich(id) ? head : null;
}
function bereichIdOf(head) {
 return head.matches('.catbar') ? head.dataset.cat : head.querySelector('[data-act="opencat"]')?.dataset.cat;
}
document.addEventListener('pointermove', event => {
 if (headPress && Math.hypot(event.clientX - headPress.x, event.clientY - headPress.y) > HOLD_SLOP) { clearTimeout(headPress.timer); headPress.head.classList.remove('pressing'); headPress = null; }
}, true);
['pointerup', 'pointercancel'].forEach(type => document.addEventListener(type, () => {
 if (headPress) { clearTimeout(headPress.timer); headPress.head.classList.remove('pressing'); headPress = null; }
}, true));
document.addEventListener('contextmenu', event => {
 if (isNarrow() && event.target.closest && event.target.closest('.cathead, .catbar:not(.new)')) event.preventDefault();
});
// Rechtsklick oder Kontextmenü-Taste auf einem Pfeil: gleiches Menü. Am Handy kein Browser-Menü beim langen Drücken.
document.addEventListener('contextmenu', event => {
 const arrow = event.target.closest && event.target.closest('.colarrow, .qarrow');
 if (!arrow || !arrow.dataset.id) return;
 event.preventDefault();
 if (!document.querySelector('.ctxmenu')) { swallowArrowClick = event.pointerType === 'touch' || !!longPress; openKatMenu(arrow); }
});
// Menü mit Escape schließen, mit Pfeiltasten durch die Einträge gehen
function menuKeys(event) {
 const menu = document.querySelector('.ctxmenu');
 if (!menu) return;
 if (event.key === 'Escape') { event.stopPropagation(); closeKatMenu(); return; }
 if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
  const items = [...menu.querySelectorAll('button')];
  const i = items.indexOf(document.activeElement);
  const step = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : -1;
  items[(i + step + items.length) % items.length]?.focus();
  event.preventDefault();
  event.stopPropagation();
 }
}

/* ---------- Handy: Schnelleingabe unten ----------
   Statt des Knopfs „+ Neues To-Do“ steht unten eine Eingabezeile. Was man dort tippt, landet mit Enter in
   der Spalte, die gerade zu sehen ist (deren Name steht klein darüber), unten an der Liste. Das Feld bleibt
   offen, man kann gleich das nächste tippen.
   Links und rechts davon runde Pfeile: eine Kategorie weiter (ausgegraut am Anfang/Ende), lange drücken =
   Menü mit allen Kategorien. Im Tagesplan mit mehreren Tagen genauso, nur mit Tagen. Nur am Handy (bis 600 px). */
// Fragt das „+“ nach dem Bereich? In „Heute“ und wenn kein Bereich aufgeklappt ist.
const quickAsksBereich = () => state.view === 'heute' || state.openCat === null;
// Tag, für den die Schnelleingabe im Tagesplan einträgt. Bei Mehrtagesplanung, wenn immer nur eine
// Tagesspalte zu sehen ist (Handy), der Tag dieser Spalte, wie in der Übersicht die sichtbare Kategorie. Sonst
// der Standardtag (planDefaultDay).
function shownPlanDay() {
 const column = dayColumns()[shownDayIndex()];
 return column && column.dataset.day || planDefaultDay();
}
const dayColumns = () => [...document.querySelectorAll('#daylist.daycols > .dcol')];
// Nummer der sichtbaren Tagesspalte, -1 = keine Tagesspalten oder mehrere zugleich zu sehen (Desktop).
// Solange ein Sprung (goToDay) noch scrollt, gilt schon sein Ziel, damit mehrmals schnell Tippen weiterzählt.
let dayJump = null;  // { index, until }
function shownDayIndex() {
 const cols = $('#daylist.daycols');
 const columns = dayColumns();
 const first = columns[0];
 if (!first || first.offsetWidth < cols.clientWidth * 0.9) return -1;
 const index = dayJump && Date.now() < dayJump.until ? dayJump.index
  : Math.round(cols.scrollLeft / Math.max(1, columns[1] ? columns[1].offsetLeft - first.offsetLeft : first.offsetWidth));
 return Math.max(0, Math.min(index, columns.length - 1));
}
// Zur Tagesspalte Nr. index springen
function goToDay(index) {
 const columns = dayColumns();
 const column = columns[index];
 if (!column) return;
 dayJump = { index, until: Date.now() + 800 };
 $('#daylist').scrollTo({ left: column.offsetLeft - columns[0].offsetLeft, behavior: state.anim ? 'smooth' : 'auto' });
 updateQuickBar();
}
// Beim Blättern durch die Tage den Hinweis im Feld („für morgen“) mitziehen
let dayScrollTimer = 0;
document.addEventListener('scroll', event => {
 if (event.target.id !== 'daylist') return;
 clearTimeout(dayScrollTimer);
 dayScrollTimer = setTimeout(() => { dayJump = null; updateQuickBar(); }, 60);
}, true);
// Name der Ziel-Spalte über der Zeile, Pfeile aus/an
function updateQuickBar() {
 const bar = $('#qbar');
 if (!bar) return;
 const heute = state.view === 'heute';
 const [bereichId, kategorieId] = currentPlace().split('|');
 const bereich = getBereich(bereichId);
 // Wohin es geht, steht im Hinweistext des Felds (kein Schild mehr darüber)
 const kategorie = bereich && bereich.subs.find(k => k.id === kategorieId);
 const where = kategorie ? kategorie.name : placeName(bereichId, kategorieId);
 // kurz halten, das Feld ist schmal. Für Vorlesehilfen steht es ausführlich im aria-label.
 const asks = quickAsksBereich();
 const hint = heute ? `für ${dayLabel(shownPlanDay()).replace(/^(Heute|Morgen)$/, w => w.toLowerCase())}` : asks ? 'Neues To-Do' : `in „${where}“`;
 const input = $('#qin');
 input.placeholder = hint;
 input.setAttribute('aria-label', heute ? `Neues To-Do im Tagesplan für ${dayLabel(shownPlanDay())}` : asks ? 'Neues To-Do (fragt nach dem Bereich)' : `Neues To-Do in ${where}`);
 // Ist kein Bereich aufgeklappt, bleibt das Plus neutral (Anthrazit).
 // in „Heute“ ebenso.
 const neutral = asks;
 bar.style.setProperty('--c', neutral ? 'var(--neutral)' : bereich ? bereich.color : GRAY);
 bar.classList.toggle('qneutral', neutral);
 const open = visibleBereiche().find(b => b.id === state.openCat);
 const count = heute ? dayColumns().length : open ? columnsOf(open).length : 0;
 const current = heute ? shownDayIndex() : currentColumn;
 // Im Tagesplan mit nur einem Tag keine Pfeile, das Feld nimmt ihren Platz ein
 bar.classList.toggle('qheute', heute && count < 2);
 // In der Übersicht mit allen Bereichen zu ebenfalls ohne Pfeile (Feld so breit wie in „Heute“)
 bar.classList.toggle('qwide', !heute && !open);
 bar.querySelectorAll('.qarrow').forEach(arrow => {
  const d = +arrow.dataset.d;
  // Nicht disabled: lange drücken (Menü mit allen Kategorien bzw. Tagen) soll auch am Ende gehen
  const off = !count || (d < 0 ? current <= 0 : current >= count - 1);
  arrow.classList.toggle('off', off);
  arrow.setAttribute('aria-disabled', off);
  arrow.dataset.id = heute ? (count > 1 ? 'tage' : '') : open && open.id ? open.id : '';
  arrow.setAttribute('aria-label', heute ? `${d < 0 ? 'Vorheriger' : 'Nächster'} Tag (lange drücken: alle Tage)`
   : `${d < 0 ? 'Vorherige' : 'Nächste'} Kategorie (lange drücken: alle Kategorien)`);
 });
 syncDockHeight();
}
// Höhe der Leiste unten als CSS-Variable: --dockh so, wie sie gerade ist (der Hinweis (Toast) steht immer knapp
// darüber), --dockzu mit zugeklapptem Feld (danach richten sich die Spalten: Das Feld klappt über sie, sie bleiben)
function syncDockHeight() {
 const dock = document.querySelector('.dock');
 if (!dock) return;
 document.documentElement.style.setProperty('--dockh', dock.offsetHeight + 'px');
 document.documentElement.style.setProperty('--dockzu', closedDockHeight(dock) + 'px');
}
// Zugeklappt ist das Feld so hoch wie die Textzeile darin
function closedDockHeight(dock) {
 const field = dock.querySelector('.qfield.fopen');
 return dock.offsetHeight - (field ? field.offsetHeight - $('#qin').offsetHeight : 0);
}
// Höhe des Fensters für die Spalten. Manche Browser verkleinern mit der Tastatur das ganze Fenster: Solange man in der
// Leiste unten tippt, gilt dann die Höhe von vorher weiter.
let columnWindow = { w: 0, h: 0 };
function columnWindowHeight() {
 const shrunk = innerWidth === columnWindow.w && innerHeight < columnWindow.h;
 if (!(shrunk && isNarrow() && document.activeElement?.id === 'qin')) columnWindow = { w: innerWidth, h: innerHeight };
 return columnWindow.h;
}
addEventListener('resize', () => { syncDockHeight(); fitColumns(); fitDayColumns(); });
/* Eine Spalte endet genau über der Leiste unten (Handy) bzw. über dem Knopf „+ Neues To-Do“, gemessen von
   ihrer Oberkante auf der Seite (nicht im Fenster). So sieht man das Ende der Spalte, ohne die Seite zu schieben.
   Steht der Bereich weit unten, ist die Spalte mindestens 300 px hoch; dann schiebt man die Seite ein Stück. */
const DOCK_OVERLAP = 22; // = Rundung der Leiste unten (.qbar, border-radius in css/eingabe.css)
function fitColumns() {
 const col = document.querySelector('#cols > .col');
 if (!col) return;
 const dock = document.querySelector('.dock');
 const dockHeight = dock ? closedDockHeight(dock) : 96;
 const top = col.getBoundingClientRect().top + window.scrollY;
 // Handy: Die Spalte reicht ohne Lücke bis an die Leiste unten, sogar etwas unter ihre runden Ecken
 const room = columnWindowHeight() - dockHeight - top + (isNarrow() ? DOCK_OVERLAP : -10);
 document.documentElement.style.setProperty('--colmax', Math.max(300, Math.round(room)) + 'px');
}
/* Tagesplan mit mehreren Tagen. Die beiden Leisten oben (Umschalter und Tageskopf) bleiben stehen
   (CSS), jede Tagesspalte ist höchstens so hoch, dass sie über der Leiste unten endet, und scrollt in sich
   (.dcards), „Heute geschafft“ steht ganz unten in der Heute-Spalte. Ihr Kopf mit dem Datum und das Feld „+ Neues To-Do“ darunter bleiben dabei stehen. So schiebt eine
   lange Spalte die kürzeren nicht aus dem Bild. --daymax = Höhe einer Spalte, --swh = Höhe des Umschalters
   am Handy (dort steht der Tageskopf direkt darunter). */
function fitDayColumns() {
 const root = document.documentElement.style;
 const bar = document.querySelector('.wrap>.switch');
 root.setProperty('--swh', (bar && isNarrow() ? bar.offsetHeight : 0) + 'px');
 const list = $('#daylist.daycols');
 if (!list) return;
 const dock = document.querySelector('.dock');
 const dockHeight = dock && getComputedStyle(dock).display !== 'none' ? closedDockHeight(dock) : 0;
 // Am Desktop steht statt der Leiste nur der runde „+“-Knopf rechts unten. Die Spalten reichen wie in der
 // Übersicht bis knapp an den unteren Rand (der Knopf liegt darüber) und lassen keinen leeren Streifen frei.
 const top = list.getBoundingClientRect().top + window.scrollY;
 const pad = 16;  // Innenabstand von #daylist unten (Schatten der Spalten)
 const room = columnWindowHeight() - dockHeight - top - pad + (isNarrow() ? DOCK_OVERLAP : 0);
 const height = Math.max(240, Math.round(room));
 root.setProperty('--daymax', height + 'px');
 // Nur die letzte Spalte lässt unten Platz für den runden Knopf, damit ihr Feld „Neues To-Do“ nicht darunter liegt
 const fab = $('#fab');
 const fabTop = fab && getComputedStyle(fab).display !== 'none' ? fab.getBoundingClientRect().top + window.scrollY : 0;
 root.setProperty('--dayfab', (fabTop ? Math.max(8, Math.round(top + height - fabTop + 8)) : 8) + 'px');
}
// Tastatur. Der Viewport-Tag (interactive-widget=resizes-visual) sorgt dafür, dass die Tastatur
// die Seite nicht neu anordnet (Spalten bleiben, wie sie sind), aber der sichtbare Teil (visualViewport) kleiner
// wird. Daraus berechnet die App, wie viel die Tastatur verdeckt, und schiebt die Leiste unten (und Popups)
// genau darüber. --kb = verdeckte Höhe. (Nicht overlays-content verwenden: Dann meldet Android die Tastatur gar
// nicht, und sie liegt über dem Feld.)
let lastCovered = 0;  // wie viel die Tastatur zuletzt verdeckt hat
let typingSince = 0;  // wann zuletzt ein Textfeld den Fokus bekommen hat oder etwas eingetragen wurde
document.addEventListener('focusin', () => { if (isTyping()) typingSince = Date.now(); }, true);
const isTyping = () => !!document.activeElement && document.activeElement.matches('input:not([type=checkbox]):not([type=radio]),textarea,[contenteditable]');
/* Beim Tippen in der Leiste unten (und in den Zeilen am „+“ im Fokusmodus) bleibt der Hintergrund stehen. Der Browser
   schiebt sonst die ganze Seite nach oben, wenn die Tastatur das Feld verdeckt, bevor es darüber gerutscht ist. Dagegen
   hilft zweierlei: Die Leiste rutscht gleich beim Antippen so hoch wie die Tastatur beim letzten Mal war
   (keyboardHeight), und schiebt der Browser trotzdem, wird es zurückgenommen (holdBackground).
   Selbst scrollen geht weiter: Spalten immer, die Seite, sobald ein Finger oder das Mausrad sie bewegt. */
const KEYBOARD_KEY = 'powerliste-tastatur';
let keyboardHeight = { w: 0, h: 0 };  // Höhe der Tastatur beim letzten Mal, gilt nur für dieselbe Fensterbreite
if (!PowerStore.isTest) try { keyboardHeight = JSON.parse(localStorage.getItem(KEYBOARD_KEY)) || keyboardHeight; } catch (e) {}
let keyboardExpectedUntil = 0;  // so lange gilt die gemerkte Höhe, bis das Handy die Tastatur meldet
let heldPage = null;            // { y, tries }: wo die Seite beim Antippen stand (y null = selbst gescrollt)
let lastPress = { at: 0, y: 0, touch: false };
let fingerOnScreen = false;
const isBottomEntry = el => !!el?.matches && (el.id === 'qin' || (el.matches('.fabin') && fokusOpen()));
document.addEventListener('focusin', event => {
 if (!isBottomEntry(event.target)) { heldPage = null; return; }
 const pressed = Date.now() - lastPress.at < 1000;
 heldPage = { y: pressed ? lastPress.y : scrollY, tries: 0 };
 if (event.target.id !== 'qin') return;
 if (pressed && lastPress.touch && isNarrow() && keyboardHeight.w === innerWidth) {
  keyboardExpectedUntil = Date.now() + 650;
  // Erst nach dem Tippen selbst, sonst trifft der Klick nicht mehr das Feld
  setTimeout(placeDockAboveKeyboard, 0);
 }
 setTimeout(rememberKeyboardHeight, 900);
});
document.addEventListener('focusout', () => { heldPage = null; keyboardExpectedUntil = 0; });
function rememberKeyboardHeight() {
 const view = window.visualViewport;
 if (!view || view.scale > 1.01 || document.activeElement?.id !== 'qin') return;
 const height = Math.round(innerHeight - view.height);
 if (height <= 80 || (height === keyboardHeight.h && innerWidth === keyboardHeight.w)) return;
 keyboardHeight = { w: innerWidth, h: height };
 if (!PowerStore.isTest) try { localStorage.setItem(KEYBOARD_KEY, JSON.stringify(keyboardHeight)); } catch (e) {}
}
function holdBackground() {
 const view = window.visualViewport;
 // Mit zwei Fingern vergrößert: Dann soll sich der Ausschnitt verschieben lassen
 if (!heldPage || !view || fingerOnScreen || view.scale > 1.01 || heldPage.tries > 20) return;
 const pageMoved = heldPage.y !== null && Math.abs(scrollY - heldPage.y) >= 1;
 if (!pageMoved && view.offsetTop < 1) return;
 heldPage.tries++;
 if (pageMoved) scrollTo({ top: heldPage.y, behavior: 'instant' });
 // scrollTo bewegt nur die Seite, nicht den sichtbaren Ausschnitt. Den holt ein fester Punkt am oberen Rand zurück.
 if (view.offsetTop >= 1) $('#vtop').scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'instant' });
}
window.addEventListener('scroll', holdBackground, { passive: true });
window.addEventListener('touchstart', () => { fingerOnScreen = true; if (heldPage) heldPage.tries = 0; }, { passive: true, capture: true });
['touchend', 'touchcancel'].forEach(type => window.addEventListener(type, event => {
 fingerOnScreen = event.touches.length > 0;
 placeDockAboveKeyboard();
}, { passive: true, capture: true }));
['touchmove', 'wheel'].forEach(type => window.addEventListener(type, () => { if (heldPage) heldPage.y = null; }, { passive: true, capture: true }));
function placeDockAboveKeyboard() {
 const view = window.visualViewport;
 const dock = document.querySelector('.dock');
 if (!view || !dock) return;
 holdBackground();
 const covered = Math.max(0, Math.round(innerHeight - view.height - view.offsetTop));
 // Nur wenn das eigene Feld (oder die Optionen) aktiv ist, rutscht die Leiste über die Tastatur.
 // Tippt man woanders (Titel, Popup …), bleibt sie unten und ist ausgeblendet.
 // Geht die Tastatur zu (am Handy meist mit der Zurück-Taste), endet auch die Eingabe:
 // Das Feld verliert den Fokus (Text bearbeiten speichert dabei wie beim Wegtippen).
 // Nicht, wenn das Feld eben erst den Fokus bekommen hat. Sonst schloss sich die gerade geöffnete Bearbeitung
 // gleich wieder, wenn die Tastatur vom vorigen Feld noch am Zugehen war (kurzes Aufflackern).
 // Auch nicht gleich nach dem Eintragen: Schließt die Eingabetaste die Tastatur, bleibt das Feld für das nächste offen.
 if (lastCovered > 80 && covered < 20 && isTyping() && Date.now() - typingSince > 1200) document.activeElement.blur();
 lastCovered = covered;
 const lift = covered < 80 && Date.now() < keyboardExpectedUntil ? keyboardHeight.h : covered;
 const own = lift && dock.contains(document.activeElement);
 dock.style.transform = own ? `translateY(${-lift}px)` : '';
 dock.classList.toggle('kbhide', !!covered && !own);
 document.documentElement.style.setProperty('--kb', covered + 'px');
 // Fokusmodus: Frage und Linie stehen in der Mitte, die mit der Tastatur schrumpft. Beim Tippen sichtbar halten
 if (covered && document.activeElement?.matches('#fokus .fkdavorin')) document.activeElement.scrollIntoView({ block: 'nearest' });
 followKindMenu();
}
window.visualViewport?.addEventListener('resize', placeDockAboveKeyboard);
window.visualViewport?.addEventListener('scroll', placeDockAboveKeyboard);
// Manche Handys melden die Tastatur erst etwas später: nach dem Antippen eines Felds noch ein paar Mal nachsehen
['focusin', 'focusout'].forEach(type => document.addEventListener(type, () => {
 [50, 200, 400, 700].forEach(ms => setTimeout(placeDockAboveKeyboard, ms));
}));
// Knöpfe an Eingabefeldern (Haken, „+“, ihre Menüs): Tippen darauf nimmt dem Feld nicht den Fokus,
// die Tastatur bleibt offen. Läuft über die Verteilerstelle in 13-ereignisse.js.
function keepFocusOnFieldButtons(event) {
 if (event.target.closest && event.target.closest('.qadd, .qok, .qhmenu, .thmenu, .fabok, .cnok, .cnplus, .fabplus, .kindmenu')) event.preventDefault();
 // Freie Fläche im aufgeklappten Feld (neben „+“ und Haken) genauso
 else if (event.target.matches?.('.qfield, .fabfield')) event.preventDefault();
}
/* Eingaben für neue To-Dos sind aufgeklappt (.fopen: Text oben, darunter „+“ und Haken), solange der Cursor darin
   steht, und klappen zu, sobald man woanders hintippt, auch mit halb getipptem Text. Zugeklappt wird erst nach dem
   Loslassen: Sonst rutscht beim Drücken weg, was unter dem Feld steht, und der Klick geht daneben. */
const ENTRY_FIELDS = '#qin, .fabin, .colnewin, .daynewin';
let pointerIsDown = false;
function syncOpenFields() {
 document.querySelectorAll(ENTRY_FIELDS).forEach(input => {
  const on = document.activeElement === input;
  if (on || !pointerIsDown) input.parentElement.classList.toggle('fopen', on);
 });
 syncDockHeight();
 followKindMenu();
}
document.addEventListener('focusin', syncOpenFields);
document.addEventListener('focusout', () => setTimeout(syncOpenFields, 0));
function rememberPointerDown(event) {
 pointerIsDown = true;
 lastPress = { at: Date.now(), y: scrollY, touch: event.pointerType === 'touch' };
}
['pointerup', 'pointercancel'].forEach(type => window.addEventListener(type, () => {
 pointerIsDown = false;
 setTimeout(syncOpenFields, 0);
}, true));
// Nicht jede Fläche nimmt dem Feld beim Antippen von selbst den Cursor (z. B. der Rand der Leiste unten)
window.addEventListener('click', event => {
 const input = document.activeElement;
 if (!input?.matches(ENTRY_FIELDS) || event.target.closest?.('.ctxmenu') || input.parentElement.contains(event.target)) return;
 input.blur();
}, true);
// Solange das Feld aktiv ist oder Text darin steht (.qtyping), steht rechts der Haken.
// Der Haken macht dasselbe wie die Fertig-Taste der Tastatur. Leeres Feld und Fokus weg: nur das „+“.
// Der Fokus auf einem Pfeil daneben zählt nicht.
function syncQuickTyping() {
 const bar = $('#qbar');
 const input = $('#qin');
 if (!bar || !input) return;
 bar.classList.toggle('qtyping', document.activeElement === input || !!input.value);
 markQuickTarget();
}
// Der sichtbare der beiden Knöpfe (für das Menü „Zu welchem Bereich?“)
const quickButton = () => $('#qbar').classList.contains('qtyping') ? $('.qok') : $('.qadd');
['focusin', 'focusout', 'input'].forEach(type => document.addEventListener(type, () => setTimeout(syncQuickTyping, 0)));
function quickStep(direction) {
 if (state.view === 'heute') { goToDay(shownDayIndex() + direction); return; }
 const open = visibleBereiche().find(b => b.id === state.openCat);
 const count = open ? columnsOf(open).length : 0;
 const to = currentColumn + direction;
 if (to < 0 || to >= count) return;
 goToColumn(to, true);
 updateQuickBar();
}
// In „Heute“ fragt das „+“ (oder Enter), zu welchem Bereich das To-Do gehört.
// Es landet in der Sammlung dieses Bereichs und steht für heute. Bei nur einem Bereich ohne Frage.
// Genauso, wenn in der Übersicht kein Bereich aufgeklappt ist (dann nicht für heute).
function quickAdd(bereichId, asTheme = false) {
 const input = $('#qin');
 if (!input.value.trim()) { input.focus({ preventScroll: true }); return; }
 asTheme = asTheme || choiceKindOf(input) === 'theme';
 const heuteMode = state.view === 'heute';
 if (heuteMode && enterDayHead(input, shownPlanDay())) { input.focus({ preventScroll: true }); return; }
 const asks = quickAsksBereich();
 if (asks && bereichId === undefined) { askBereich(input, quickButton(), asTheme); return; }
 closeKatMenu();
 let [cat, area] = currentPlace().split('|');
 if (asks) {
  const bereich = getBereich(bereichId);
  cat = bereich ? bereich.id : '';
  area = eingangOf(bereich);
 }
 const place = {
  cat, area,
  today: heuteMode,
  todayDay: heuteMode ? shownPlanDay() : undefined
 };
 const task = enterEntry(input, place, asTheme);
 if (!task) return;
 // Kein Bereich offen: kurz sagen, wo es gelandet ist (man sieht es sonst nicht)
 if (asks && !heuteMode) toast(`„${esc(task.t)}“ liegt in ${placeName(cat, area)}.`);
 if (isCard(task) && task.theme) {
  if (openTodoInsertIfShown(task)) return;
  if (!asks || heuteMode) toast(`Themenkarte „${esc(task.t)}“ liegt in ${placeName(cat, area)}.`);
 }
 // Liste zu sehen: weiter im Feld für ihren ersten Punkt, wie bei der Themenkarte. Sonst bleibt die Eingabe offen.
 if (isList(task) && focusListInput(task.id)) return;
 input.focus({ preventScroll: true });
}
function quickInputKeys(event) {
 if (event.target.id !== 'qin') return;
 if (event.key === 'Enter') { event.preventDefault(); quickAdd(); }
 if (event.key === 'Escape') { event.preventDefault(); event.target.blur(); }
}
/* ---------- Desktop: runder „+“-Knopf rechts unten ----------
   Ersetzt in der Übersicht die Schnelleingabe unten, auch im Tagesplan mit mehreren Tagen (nur heute: Leiste). Ein Klick öffnet für jeden Bereich eine
   Eingabezeile (wie die Schnelleingabe am Handy: dunkle Pille, links „+“ in der Bereichsfarbe, beim Tippen rechts
   ein Haken = Enter). Was man dort einträgt, landet in der Sammlung des Bereichs (auch wenn sie
   ausgeblendet ist; ohne Sammlung: erste Spalte).
   Das „+“ des Knopfs dreht sich dabei zum „×“, das schließt die Zeilen wieder (ebenso Escape). */
let fabOpen = false;
let fabView = null;  // Ansicht beim letzten Zeichnen (render schließt die Zeilen beim Wechsel der Ansicht)
const ICON_PLUS_SMALL = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';
const ICON_CHECK_SMALL = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
// Wohin der Knopf einträgt: die Sammlung des Bereichs, sonst seine erste sichtbare Spalte

function fabRowsHtml() {
 return state.cats.map(bereich => {
  const kategorie = bereich.subs.find(k => k.id === eingangOf(bereich));
  return `<div class="fabfield" style="--c:${bereich.color}">${kindButtonHtml('fabplus', 'fab:' + bereich.id)}`
   + `<input class="fabin" data-cat="${bereich.id}" data-area="${kategorie ? kategorie.id : ''}" placeholder="Neues To-Do ${esc(bereich.name)}"`
   + ` aria-label="Neues To-Do in ${esc(bereich.name)}${kategorie && kategorie.name && kategorie.name !== bereich.name ? ' · ' + esc(kategorie.name) : ''}" autocomplete="off" enterkeyhint="enter">`
   + `<button type="button" class="fabok" data-act="fabok" aria-label="In ${esc(bereich.name)} eintragen">${ICON_CHECK_SMALL}</button></div>`;
 }).join('');
}
function setFabOpen(on, focus = true) {
 const fab = $('#fab');
 if (!fab) return;
 fabOpen = on;
 fab.classList.toggle('open', on);
 const button = fab.querySelector('.fabbtn');
 button.setAttribute('aria-expanded', on);
 button.setAttribute('aria-label', on ? 'Eingaben schließen' : 'Neues To-Do in eine Sammlung');
 button.title = on ? 'Schließen' : 'Neues To-Do';
 const panel = $('#fabpanel');
 if (on) {
  panel.innerHTML = fabRowsHtml();
  syncKindButtons();
  panel.inert = false;
  if (focus) (panel.querySelector(`.fabin[data-cat="${CSS.escape(fabPreferredCat())}"]`) || panel.querySelector('.fabin'))?.focus({ preventScroll: true });
 } else {
  if (panel.contains(document.activeElement)) button.focus({ preventScroll: true });
  panel.inert = true;
 }
 syncFabTyping();
}
// Beim Tippen (oder mit Text im Feld) steht rechts der Haken
function syncFabTyping() {
 document.querySelectorAll('.fabfield').forEach(field => {
  const input = field.querySelector('.fabin');
  field.classList.toggle('typing', field.contains(document.activeElement) || !!input.value);
 });
}
['focusin', 'focusout', 'input'].forEach(type => document.addEventListener(type, () => setTimeout(syncFabTyping, 0)));
function fabAdd(input, asTheme = false) {
 if (!input) return;
 const { cat, area } = input.dataset;
 const task = enterEntry(input, { cat, area }, asTheme);
 if (!task) return;
 const theme = isCard(task) && task.theme;
 // Im Fokusmodus auch am Handy: kurze Bestätigung, dass der Einfall gespeichert ist
 toast(`${theme ? 'Themenkarte ' : ''}„${esc(task.t)}“ liegt in ${placeName(cat, area)}.`, true, fokusOpen());
 if (theme ? openTodoInsertIfShown(task) : isList(task) && !fokusOpen() && focusListInput(task.id)) { syncFabTyping(); return; }
 input.focus({ preventScroll: true });
 syncFabTyping();
}
function fabInputKeys(event) {
 const input = event.target;
 if (!input.matches || !input.matches('.fabin')) return;
 event.stopPropagation();
 if (event.key === 'Enter') { event.preventDefault(); fabAdd(input); }
 if (event.key === 'Escape') { event.preventDefault(); setFabOpen(false); }
}
// Beim Wischen durch die Spalten den passenden Knopf in der Kategorie-Navigation markieren
// (14 = Abstand zwischen Spalten in px, siehe .cat .cols in css/uebersicht.css)
document.addEventListener('scroll', event => {
 const cols = event.target;
 if (!cols || cols.id !== 'cols') return;
 updateColumnEdges();
 // Desktop: mehrere Spalten sind zugleich zu sehen; aktuell ist die zuletzt angeklickte, nicht die ganz links
 if (!isNarrow()) return;
 if (Date.now() < columnJumpUntil) return;
 const columnWidth = cols.firstElementChild?.offsetWidth || 1;
 const index = Math.round(cols.scrollLeft / (columnWidth + 14));
 if (index !== currentColumn) {
  currentColumn = index;
  markCurrentTab(index);
 }
}, { capture: true, passive: true });
// Handy: Die zuletzt angetippte Spalte gilt als aktuelle Kategorie (Ziel der Schnelleingabe unten, Vorbelegung
// bei „Neues To-Do“). Am Desktop nicht nötig: Dort schreibt die Schnelleingabe in die erste sichtbare Spalte des
// Bereichs, der oben steht (deskSyncTarget).
function rememberTappedColumn(event) {
 if (!isNarrow()) return;
 const column = event.target.closest && event.target.closest('#acc .cat.open .cols > .col:not(.coladd)');
 if (!column || column.parentElement.id !== 'cols') return;
 currentColumn = [...column.parentElement.children].indexOf(column);
 deskTarget = null;
}
// Desktop: Die Spalte, in die die Schnelleingabe unten schreibt, hat einen hellen Rand (.qtarget)
function markQuickTarget() {
 document.querySelectorAll('#acc .col.qtarget').forEach(col => col.classList.remove('qtarget'));
 // Der Rand erscheint nur, solange man unten tippt
 if (isNarrow() || state.view === 'heute' || quickAsksBereich() || !$('#qbar')?.classList.contains('qtyping')) return;
 const [cat, area] = currentPlace().split('|');
 const section = [...document.querySelectorAll('#acc .cat.open[data-cat]')].find(el => el.dataset.cat === cat);
 const col = section && [...section.querySelectorAll('.cols > .col')].find(el => el.dataset.area === area);
 if (col) col.classList.add('qtarget');
}

/* ---------- Desktop: Bereiche über die volle Breite, Randpfeile, Eingabe per Drüberfahren ----------
   - Randpfeile: nur wenn es seitlich weitergeht, und erst wenn die Maus in die Nähe des Rands kommt (.near-l/.near-r).
     Klick = eine Spalte weiter, lange drücken oder Rechtsklick = Menü mit allen Kategorien (openKatMenu).
   - Zwischen zwei Spalten erscheint beim Drüberfahren eine senkrechte gestrichelte Linie mit „+“ (neue Kategorie).
   - Waagerechte „+“-Linien liegen als eine schwebende Linie (.rowins, je Spalte eine) über dem Zwischenraum,
     nichts rückt mehr auseinander. Sie erscheinen nur, wenn die Maus im Zwischenraum ist (oberer bzw. unterer Rand
     eines To-Dos, ROW_BAND), nicht auf dem To-Do selbst. Immer nur eine Stelle auf einmal (hot):
       über dem ersten To-Do einer Kette „+ davor“, zwischen zwei Gliedern und unter einer Kette „+ danach“
       (beginnt links am Text), unter dem letzten To-Do einer Kette links beim Abhak-Kreis „+ parallel“
       (beginnt links am Abhak-Kreis); zwischen zwei Karten „+ Neues To-Do“ (neue Karte an dieser Stelle). */
let hot = null;   // { col, key, … }: die Stelle, an der gerade eine „+“-Linie zu sehen ist
let lastHoverY = 0;  // letzte Höhe der Maus (für die Richtung im Zwischenraum)
const ROW_BAND = 12; // so weit (px) vom oberen/unteren Rand eines To-Dos gilt die Maus als „im Zwischenraum“
// Zeigt die schwebende Linie an der Stelle spot (oder keine, spot = null)
function setHot(spot) {
 if (!spot && !hot) return;
 if (spot && hot && hot.key === spot.key && hot.col === spot.col) return;
 document.querySelectorAll('.rowins').forEach(el => { el.hidden = true; });
 hot = spot || null;
 if (!spot) return;
 const col = spot.col;
 let line = col.querySelector(':scope > .rowins');
 if (!line) {
  line = document.createElement('button');
  line.type = 'button';
  line.className = 'rowins';
  line.tabIndex = -1;
  line.innerHTML = '<i><span aria-hidden="true">+</span><b></b></i>';
  col.append(line);
 }
 const box = col.getBoundingClientRect();
 line.hidden = false;
 line.classList.toggle('onbg', spot.kind === 'root');
 line.dataset.act = spot.kind === 'root' ? 'rowroot' : 'hline';
 line.dataset.k = spot.kind;
 line.dataset.id = spot.id || '';
 line.rootButton = spot.ins || null;
 line.querySelector('b').textContent = spot.kind === 'root' ? '' : spot.label;
 line.setAttribute('aria-label', spot.aria);
 line.style.left = (spot.x0 - box.left - col.clientLeft + col.scrollLeft) + 'px';
 line.style.width = Math.max(40, spot.x1 - spot.x0) + 'px';
 line.style.top = (spot.y - box.top - col.clientTop + col.scrollTop) + 'px';
}
// Linie an einem To-Do auf einer Karte: davor / danach / parallel (null = Maus ist auf dem To-Do selbst)
function rowSpot(col, card, event) {
 const items = [...card.querySelectorAll('.titem')].filter(el => !el.classList.contains('tdone') && !el.classList.contains('src-drag') && !el.classList.contains('mirror'));
 const y = event.clientY;
 // Richtung der Maus. Liegen „danach“ des oberen und „davor“ des unteren To-Dos beide in Reichweite,
 // gewinnt nach unten „danach“ (oberes To-Do) und nach oben „davor“ (unteres To-Do).
 const down = y >= lastHoverY;
 let best = null;
 items.forEach((item, i) => {
  const r = item.getBoundingClientRect();
  const top = Math.abs(y - r.top) + (down ? 0.5 : 0), bottom = Math.abs(y - r.bottom) + (down ? 0 : 0.5);
  if (y < r.top + ROW_BAND && y > r.top - ROW_BAND && (!best || top < best.d)) best = { d: top, i, edge: 'top' };
  if (y > r.bottom - ROW_BAND && y < r.bottom + ROW_BAND && (!best || bottom < best.d)) best = { d: bottom, i, edge: 'bottom' };
 });
 if (!best) return null;
 // Zwischen zwei To-Dos, die nicht verkettet sind, liegen „danach“ (oberes) und „davor“ (unteres) an derselben
 // Stelle. Es bleibt die Linie des To-Dos, von dem die Maus in den Zwischenraum kommt: von oben „danach“, von unten „davor“.
 if (hot && hot.col === col && hot.edge) {
  const j = items.findIndex(el => el.dataset.id === hot.id);
  if (j >= 0) {
   const rj = items[j].getBoundingClientRect();
   const stay = hot.edge === 'bottom' ? Math.abs(y - rj.bottom) < ROW_BAND && y > rj.bottom - ROW_BAND
    : Math.abs(y - rj.top) < ROW_BAND && y < rj.top + ROW_BAND;
   if (stay) best = { d: 0, i: j, edge: hot.edge };
  }
 }
 let i = best.i, edge = best.edge;
 // Zwischen zwei Gliedern einer Kette ist „davor“ des unteren dasselbe wie „danach“ des oberen: immer „danach“
 if (edge === 'top' && i > 0 && items[i].classList.contains('lku') && items[i - 1].classList.contains('lkd')) { i -= 1; edge = 'bottom'; }
 const item = items[i];
 const r = item.getBoundingClientRect();
 const row = item.querySelector(':scope > .trow');
 const text = item.querySelector('.ttext');
 const check = row && row.firstElementChild;
 if (!row || !text || !check) return null;
 const textLeft = text.getBoundingClientRect().left;
 let kind = edge === 'top' ? 'before' : 'after';
 // Unter dem letzten To-Do einer Kette: links (beim Abhak-Kreis) = parallel
 if (edge === 'bottom' && !item.classList.contains('lkd') && event.clientX < textLeft - 4) kind = 'parallel';
 const neighbour = edge === 'top' ? items[i - 1] : items[i + 1];
 const cardBox = card.getBoundingClientRect();
 let lineY;
 if (edge === 'top') lineY = neighbour ? (neighbour.getBoundingClientRect().bottom + r.top) / 2 : r.top;
 else lineY = neighbour ? (r.bottom + neighbour.getBoundingClientRect().top) / 2 : Math.min(r.bottom + 2, cardBox.bottom - 2);
 const label = { before: 'davor', after: 'danach', parallel: 'parallel' }[kind];
 const title = item.querySelector('h3 .t')?.textContent || '';
 return { col, key: `${item.dataset.id}|${kind}`, kind, id: item.dataset.id, label, aria: `Neues To-Do ${label}: ${title}`,
  edge, x0: kind === 'parallel' ? check.getBoundingClientRect().left : textLeft, x1: row.getBoundingClientRect().right - 8, y: lineY };
}
// Linie zwischen zwei Karten einer Spalte: „+ Neues To-Do“ (die nach der letzten Karte nicht, dort steht das Feld)
function gapSpot(col, target, event) {
 const zone = target.closest('.list');
 if (!zone || target.closest('.card')) return null;
 const roots = [...zone.querySelectorAll(':scope > .insroot')].filter(el => el.nextElementSibling);
 let best = null, dist = 14;
 roots.forEach(el => {
  const d = Math.abs(event.clientY - el.getBoundingClientRect().top);
  if (d < dist) { dist = d; best = el; }
 });
 if (!best) return null;
 const ins = best.querySelector('.ins');
 const z = zone.getBoundingClientRect();
 return { col, key: `root|${ins.dataset.after}|${ins.dataset.bl}`, kind: 'root', ins, label: 'Neues To-Do', aria: ins.getAttribute('aria-label') || 'Neues To-Do',
  x0: z.left + 6, x1: z.right - 6, y: best.getBoundingClientRect().top };
}
function deskSyncTarget(force) {
 if (isNarrow() || state.view === 'heute') return;
 const sections = [...document.querySelectorAll('#acc .cat.open[data-cat]')];
 if (!sections.length) return;
 const top = document.querySelector('.wrap>header')?.getBoundingClientRect().bottom || 52;
 let best = null, bestShown = -Infinity;
 sections.forEach(section => {
  const r = section.getBoundingClientRect();
  const shown = Math.min(r.bottom, innerHeight) - Math.max(r.top, top);
  if (shown > bestShown) { bestShown = shown; best = section; }
 });
 const cols = best.querySelector('.cols');
 const columns = cols ? [...cols.children].filter(c => !c.classList.contains('coladd')) : [];
 if (!columns.length) return;
 const left = cols.getBoundingClientRect().left;
 const first = columns.find(c => c.getBoundingClientRect().right > left + 60) || columns[0];
 const next = { cat: best.dataset.cat, area: first.dataset.area };
 if (!force && deskTarget && deskTarget.cat === next.cat && deskTarget.area === next.area) return;
 deskTarget = next;
 if (!force) { updateQuickBar(); markQuickTarget(); }
}
let deskScrollFrame = 0;
document.addEventListener('scroll', event => {
 if (isNarrow()) return;
 if (event.target.matches && event.target.matches('.cols')) { updateColumnEdges(); hideColIns(); }
 cancelAnimationFrame(deskScrollFrame);
 deskScrollFrame = requestAnimationFrame(() => deskSyncTarget());
}, { capture: true, passive: true });
// Randpfeil: zur nächsten (bzw. vorigen) Spalte, die noch nicht ganz links steht
function deskStepColumn(button, direction) {
 const cols = button.closest('.colwrap')?.querySelector('.cols');
 if (!cols) return;
 const base = cols.getBoundingClientRect().left - cols.scrollLeft;
 const lefts = [...cols.children].map(c => c.getBoundingClientRect().left - base);
 const x = cols.scrollLeft;
 let to = direction > 0 ? lefts.find(l => l > x + 8) : [...lefts].reverse().find(l => l < x - 8);
 if (to === undefined) to = direction > 0 ? cols.scrollWidth : 0;
 cols.scrollTo({ left: to, behavior: state.anim ? 'smooth' : 'auto' });
}
// Menü am Randpfeil: zu Spalte Nr. index im Bereich bereichId springen
function deskGoColumn(bereichId, index) {
 const section = document.querySelector(`#acc .cat.open[data-cat="${CSS.escape(bereichId)}"]`);
 const cols = section && section.querySelector('.cols');
 const column = cols && cols.children[index];
 if (!column) return;
 cols.scrollTo({ left: column.getBoundingClientRect().left - cols.getBoundingClientRect().left + cols.scrollLeft, behavior: state.anim ? 'smooth' : 'auto' });
 if (cols.id === 'cols') currentColumn = index;
}
const EDGE_NEAR = 110;  // ab diesem Abstand zum Rand (px) erscheinen Abdunklung und Pfeil
function hideColIns() { document.querySelectorAll('.colins').forEach(el => { el.hidden = true; }); }
// Senkrechte Linie mit „+“ zwischen zwei Spalten (eine pro offenem Bereich, wird bei Bedarf angelegt)
function showColIns(wrap, left, right, bereichId, afterId) {
 let line = wrap.querySelector(':scope > .colins');
 if (!line) {
  line = document.createElement('button');
  line.type = 'button';
  line.className = 'colins';
  line.dataset.act = 'newsubat';
  line.innerHTML = '<span aria-hidden="true">+</span>';
  wrap.append(line);
 }
 const box = wrap.getBoundingClientRect();
 const cols = wrap.querySelector('.cols').getBoundingClientRect();
 line.hidden = false;
 line.dataset.id = bereichId;
 line.dataset.after = afterId;
 line.setAttribute('aria-label', 'Neue Kategorie hier einfügen');
 line.title = 'Neue Kategorie hier einfügen';
 line.style.left = ((left + right) / 2 - box.left) + 'px';
 line.style.top = (cols.top - box.top) + 'px';
 line.style.height = cols.height + 'px';
}
document.addEventListener('pointermove', event => {
 if (event.pointerType !== 'mouse' || isNarrow()) return;
 const target = event.target;
 if (!target.closest) return;
 // Randpfeile
 const wrap = target.closest('#acc .cat.open .colwrap');
 document.querySelectorAll('.colwrap.near-l, .colwrap.near-r').forEach(w => { if (w !== wrap) w.classList.remove('near-l', 'near-r'); });
 if (wrap) {
  const r = wrap.getBoundingClientRect();
  wrap.classList.toggle('near-l', event.clientX - r.left < EDGE_NEAR);
  wrap.classList.toggle('near-r', r.right - event.clientX < EDGE_NEAR);
 }
 // Linie für eine neue Kategorie zwischen zwei Spalten
 if (!target.closest('.colins')) {
  let shown = false;
  const cols = wrap && !event.buttons && !target.closest('.colarrow') && !['dnd', 'treedrag', 'coldrag', 'catdrag'].some(c => document.body.classList.contains(c)) && wrap.querySelector('.cols');
  if (cols) {
   const columns = [...cols.children];
   for (let i = 0; i < columns.length - 1 && !shown; i++) {
    if (columns[i + 1].classList.contains('coladd')) break;
    const a = columns[i].getBoundingClientRect(), b = columns[i + 1].getBoundingClientRect();
    if (event.clientX >= a.right - 4 && event.clientX <= b.left + 4 && event.clientY >= a.top && event.clientY <= Math.max(a.bottom, b.bottom)) {
     showColIns(wrap, a.right, b.left, wrap.closest('.cat').dataset.cat, columns[i].dataset.area);
     shown = true;
    }
   }
  }
  if (!shown) hideColIns();
 }
 deskHover(event);
}, { passive: true });
document.documentElement.addEventListener('pointerleave', () => { setHot(null); hideColIns(); document.querySelectorAll('.colwrap.near-l, .colwrap.near-r').forEach(w => w.classList.remove('near-l', 'near-r')); });
function deskHover(event) {
 const target = event.target;
 if (state.view === 'heute' || !$('#modal').hidden || document.querySelector('.ctxmenu')
  || ['dnd', 'treedrag', 'coldrag', 'catdrag'].some(c => document.body.classList.contains(c))) { setHot(null); return; }
 // Mit gedrückter Taste (Ziehen, Markieren) bleibt alles, wie es ist
 if (event.buttons) return;
 if (target.closest('.rowins')) return;
 // Über gespiegelten To-Dos keine „+“-Linien
 if (target.closest('.titem.mirror')) { setHot(null); return; }
 const col = target.closest('#acc .cat.open .col:not(.coladd)');
 if (!col || col.querySelector('.insrow, .tinsrow, .titem.editing, .chd.editing, .t.editing, .lt.editing, .dht.editing')) { setHot(null); return; }
 const card = target.closest('.tc:not(.hc)');
 setHot(card ? rowSpot(col, card, event) : gapSpot(col, target, event));
 lastHoverY = event.clientY;
}
// Kein Einrasten an den Bereichen mehr. Die Seite scrollt ganz normal; links und rechts bleibt ein
// fingerbreiter Rand frei, über dem das Mausrad immer die Seite (und nicht eine Spalte) bewegt.
// Feld „+ Neues To-Do“ am Ende einer Spalte: Enter = neue Karte ganz unten, Escape = leeren
function colNewInputKeys(event) {
 const input = event.target;
 if (!input.matches || !input.matches('.colnewin')) return;
 event.stopPropagation();
 if (event.key === 'Escape') { input.value = ''; input.blur(); return; }
 if (event.key !== 'Enter') return;
 event.preventDefault();
 colNewAdd(input);
}
