// Meine Power-Liste, Teil 09: Ziehen mit Maus oder Finger: Grundgerüst startDrag und alle Stellen, an denen gezogen wird.
// Alle Teile teilen sich einen Namensraum; die Reihenfolge steht in index.html (siehe DEVELOPING.md).
/* ---------- Ziehen mit Maus oder Finger ---------- */
/* Gemeinsames Grundgerüst. Alle Zieh-Stellen laufen über startDrag(), damit sich Ziehen überall gleich anfühlt:
   - Start: erst ab DRAG_START px Bewegung zählt es als Ziehen, sonst bleibt es ein Klick.
     Am Finger vorher kurz halten (HOLD_MS), wer gleich wischt, scrollt normal.
   - Anheben: Entweder hebt sich das Element selbst an und folgt dem Zeiger, die anderen rücken sanft zur Seite
     (mode 'lift': Tagesplan, Listenpunkte, Vorher-Liste), oder ein angehobenes Schwebebild folgt dem Zeiger und
     das Original wird blass (mode 'ghost': Karten, To-Dos, Spalten, Bereiche; dort zeigt eine Linie das Ziel).
   - Rand-Scrollen: Am Rand scrollt es weiter, auch wenn der Zeiger stillhält. Oben/unten die Seite oder der
     Bereich, in dem man zieht (z. B. eine Spalte), je näher am Rand, desto schneller. Links/rechts die Spalten
     (scrollX): Zeigt das Fenster nur eine Spalte (Handy), kommt nach kurzem Hinhalten (DRAG_PAGE_MS) genau die
     nächste, sonst gleitet es stufenlos.
   - Aufräumen und Abbruch: Schwebebild, Linie und Klassen verschwinden. Esc oder ein vom Browser abgebrochenes
     Ziehen (pointercancel) ändern nichts. Das Loslassen nach dem Ziehen zählt nicht als Klick.
   Wohin etwas kommt (Ziel, Einsortieren), entscheidet jede Stelle selbst: move() beim Bewegen, drop() beim Loslassen. */
const DRAG_START = 4;        // so weit (px) bewegen, bis es als Ziehen zählt
const DRAG_EDGE = 44;        // so nah am Rand (px) beginnt das Mitscrollen
const DRAG_PAGE_MS = 450;    // so lange am Rand hinhalten, bis am Handy die nächste Spalte kommt
const HOLD_MS = 320;         // Finger: so lange halten, bis es sich anhebt (auch an Bereichsköpfen)
const HOLD_SLOP = 10;        // Finger: so weit darf er sich beim Halten bewegen, sonst ist es Scrollen
let activeDrag = null;       // das laufende Ziehen (für Esc und isBusy)
let touchDragging = false;   // während des Ziehens mit dem Finger: Seite nicht scrollen lassen
// Wie schnell es am Rand scrollt (px pro Bild), je tiefer im Randbereich, desto schneller
const edgeStep = depth => Math.min(22, 4 + Math.max(0, depth) / 2);
// Schild mit Namen, das dem Zeiger folgt (Schwebebild für To-Dos, Spalten und Bereiche)
function dragTag(text, color, extraClass = '') {
 const tag = document.createElement('div');
 tag.className = 'colghost dragghost ' + extraClass;
 tag.textContent = text;
 tag.style.setProperty('--c', color);
 return tag;
}
// Natürliche Lage eines Elements ohne laufende Gleit-Animation, damit beim Einsortieren nichts hin- und herspringt
function naturalBox(el) {
 const box = el.getBoundingClientRect();
 const transform = getComputedStyle(el).transform;
 const m = new DOMMatrixReadOnly(transform === 'none' ? undefined : transform);
 return { top: box.top - m.m42, bottom: box.bottom - m.m42, height: box.height };
}
// Findet das erste Element in `items`, über dessen Mitte der Zeiger (Höhe y) steht
function itemBelow(items, dragged, y) {
 for (const item of items) {
  if (item === dragged) continue;
  const box = naturalBox(item);
  if (y < box.top + box.height / 2) return item;
 }
 return null;
}
// Seite: oben unter der Kopfzeile, unten über der Leiste mit dem runden Knopf etwas mehr Platz
const PAGE_TOP = 60, PAGE_BOTTOM = 80;
// Nächster Vorfahr (oder el selbst), der senkrecht selbst scrollt (Spalte, Popup, Tagesspalte), sonst null
function scrollParentY(el) {
 for (; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
  const overflow = getComputedStyle(el).overflowY;
  if ((overflow === 'auto' || overflow === 'scroll') && el.scrollHeight > el.clientHeight + 1) return el;
 }
 return null;
}
// Sichtbarer Teil eines scrollenden Bereichs: oben nicht unter der Kopfzeile, unten nicht unter der Leiste
// (ein Popup liegt über beiden)
function shownBoxY(el) {
 const box = el.getBoundingClientRect();
 if (el.closest('#modal')) return { left: box.left, right: box.right, top: box.top, bottom: box.bottom };
 const top = Math.max(box.top, PAGE_TOP), bottom = Math.min(box.bottom, innerHeight - PAGE_BOTTOM);
 return { left: box.left, right: box.right, top, bottom: Math.max(top, bottom) };
}
// Wo ein Element innerhalb seines scrollenden Bereichs sichtbar sein kann: der sichtbare Teil des Bereichs,
// enger, wenn eine Karte dazwischen abschneidet (overflow). null = liegt in keinem scrollenden Bereich.
function clipBoxY(el) {
 const own = scrollParentY(el.parentElement);
 if (!own) return null;
 const shown = shownBoxY(own);
 for (let p = el.parentElement; p && p !== own; p = p.parentElement) {
  if (getComputedStyle(p).overflowY === 'visible') continue;
  const box = p.getBoundingClientRect();
  shown.top = Math.max(shown.top, box.top);
  shown.bottom = Math.max(shown.top, Math.min(shown.bottom, box.bottom));
 }
 return shown;
}
// Oben/unten am Rand: erst der Bereich unter dem Zeiger, der selbst scrollt (Spalte, Popup), dann die Seite.
// Steht der Zeiger über oder unter dem Bereich, in dem das gezogene Element liegt (z. B. oben auf der Kopfzeile,
// unten auf der Leiste), scrollt dieser Bereich weiter, und zwar am schnellsten. So erreicht man in einer langen
// Liste jede Stelle, auch wenn sie viel höher ist als das Fenster.
// Gibt true zurück, wenn sich etwas bewegt hat.
function dragScrollY(x, y, source) {
 let el = scrollParentY(document.elementFromPoint(x, y));
 if (!el && source) {
  const own = scrollParentY(source.parentElement);
  if (own) { const box = own.getBoundingClientRect(); if (x >= box.left && x <= box.right) el = own; }
 }
 if (el) {
  const box = shownBoxY(el);
  const before = el.scrollTop;
  if (y < box.top + DRAG_EDGE) el.scrollTop -= edgeStep(box.top + DRAG_EDGE - y);
  else if (y > box.bottom - DRAG_EDGE) el.scrollTop += edgeStep(y - box.bottom + DRAG_EDGE);
  if (el.scrollTop !== before) return true;
 }
 const before = scrollY;
 if (y < PAGE_TOP) scrollBy(0, -edgeStep(PAGE_TOP - y));
 else if (y > innerHeight - PAGE_BOTTOM) scrollBy(0, edgeStep(y - innerHeight + PAGE_BOTTOM));
 return scrollY !== before;
}
// Eine Spalte weiter (Handy): Kategorie-Spalten über goToColumn, sonst um eine Spaltenbreite
function pageColumns(scroller, side) {
 if (scroller.id === 'cols') {
  const index = currentColumn + side;
  if (index < 0 || index > scroller.children.length - 1) return false;
  goToColumn(index);
  return true;
 }
 const width = scroller.firstElementChild.getBoundingClientRect().width + (parseFloat(getComputedStyle(scroller).columnGap) || 0);
 const left = Math.round(scroller.scrollLeft / width + side) * width;
 if (left < 0 || left > scroller.scrollWidth - scroller.clientWidth + 2) return false;
 scroller.scrollTo({ left, behavior: state.anim ? 'smooth' : 'auto' });
 return true;
}
// Spalten-Bereich, der beim Ziehen seitlich mitscrollt: der aufgeklappte Bereich unter dem Zeiger (sonst der aktuelle)
function colsAt(y) {
 const all = [...document.querySelectorAll('#acc .cat.open .cols')];
 const hit = all.find(el => { const box = el.getBoundingClientRect(); return y >= box.top && y <= box.bottom; });
 const cols = hit || $('#cols');
 return cols && cols.scrollWidth > cols.clientWidth + 4 ? cols : null;
}
/* startDrag(event, options) – event ist das pointerdown (oder etwas mit clientX, clientY, pointerType).
   options:
    source     das gezogene Element
    mode       'lift' (Element hebt sich an und folgt) oder 'ghost' (Schwebebild folgt, Original wird blass)
    ghost      bei 'ghost': das Schwebebild; ghostAt 'grab' = bleibt da, wo man es angefasst hat (Kopie einer Karte),
               sonst ein Schild über dem Zeiger (so bleiben Linie und Hinweis darunter frei)
    others     bei 'lift': () => die Elemente, die beim Einsortieren zur Seite gleiten (d.slide)
    followX    bei 'lift': false = folgt nur senkrecht (Vorher-Liste: waagerecht wählt man dort die Ebene)
    bodyClass  Klasse am body während des Ziehens (für die Gestaltung der Ablageziele)
    scrollX    () => Element, das seitlich mitscrollt (oder null)
    edgeX, pageMs  wie nah am Rand und nach welcher Zeit das beginnt (sonst DRAG_EDGE, DRAG_PAGE_MS)
    move(d)    nach jeder Bewegung und nach jedem Mitscrollen (d.x, d.y = Zeiger; d.ly = Höhe zum Einsortieren
               bei 'lift', am Rand des scrollenden Bereichs festgehalten)
    drop(d)    beim Loslassen, wenn gezogen und nicht abgebrochen wurde
    end(d)     immer zum Schluss (eigenes Aufräumen; d.moved, d.cancelled)
    cancel(d)  bei Abbruch nach dem Ziehen (z. B. Reihenfolge zurücksetzen). Bei 'lift' kehrt das Element
               automatisch an seinen alten Platz zurück. */
function startDrag(event, o) {
 const source = o.source;
 const d = {
  x: event.clientX, y: event.clientY, ly: event.clientY, startX: event.clientX, startY: event.clientY,
  touch: event.pointerType && event.pointerType !== 'mouse',
  moved: false, cancelled: false, running: true, paging: false, edgeSide: 0, edgeSince: 0,
  // Linie, die zeigt, wo etwas landet (farbig)
  line: null,
  showLine(left, width, top, chain = false) {
   if (!this.line) {
    this.line = document.createElement('div');
    this.line.className = 'treeline';
    this.line.style.setProperty('--c', o.color || getComputedStyle(source).getPropertyValue('--c'));
   }
   Object.assign(this.line.style, { left: left + 'px', width: width + 'px', top: top - 1 + 'px' });
   this.line.classList.toggle('chain', chain);
   if (!this.line.isConnected) document.body.append(this.line);
  },
  hideLine() { this.line?.remove(); },
  // DOM ändern und die Elemente (bei 'lift' sonst o.others) von ihrer alten Stelle sanft hingleiten lassen
  slide(fn, els = o.others ? o.others() : []) {
   if (!state.anim || !els.length) { fn(); return; }
   els = els.filter(el => el !== source);
   const before = new Map(els.map(el => [el, naturalBox(el).top]));
   fn();
   before.forEach((top, el) => {
    const shift = top - naturalBox(el).top;
    if (Math.abs(shift) > 1) el.animate([{ transform: `translateY(${shift}px)` }, { transform: 'none' }], { duration: 180, easing: 'ease-out' });
   });
  },
  // nach dem Hingleiten beim Loslassen (sonst bricht die Animation ab)
  later(fn) { if (this.settle) setTimeout(fn, this.settle); else fn(); },
  settle: 0
 };
 activeDrag = d;
 const lift = o.mode === 'lift';
 const ghost = o.ghost || null;
 const home = { parent: source.parentNode, next: source.nextSibling };
 const scroller = o.scrollX ? o.scrollX() : null;
 const edgeX = o.edgeX || DRAG_EDGE;
 // Abstand zwischen Zeiger und Element, damit es nicht zum Zeiger springt
 const box0 = source.getBoundingClientRect();
 const grabX = d.x - (box0.left + box0.width / 2), grabY = d.y - (box0.top + box0.height / 2);
 const offX = d.x - box0.left, offY = d.y - box0.top;
 let dx = 0, dy = 0;
 const follow = () => {
  if (lift) {
   const box = source.getBoundingClientRect();
   // Mitte ohne die aktuelle Verschiebung (scale und rotate verschieben die Mitte nicht)
   const cx = box.left + box.width / 2 - dx, cy = box.top + box.height / 2 - dy;
   dx = o.followX === false ? 0 : d.x - grabX - cx;
   dy = d.y - grabY - cy;
   // Liegt es in einem scrollenden Bereich (Spalte), bleibt es an dessen Rand sichtbar, statt abgeschnitten zu
   // werden, während der Bereich weiterscrollt
   const shown = clipBoxY(source);
   if (shown) {
    const half = box.height / 2;
    dy = Math.max(shown.top + half - cy, Math.min(shown.bottom - half - cy, dy));
   }
   source.style.setProperty('--dx', dx + 'px');
   source.style.setProperty('--dy', dy + 'px');
  } else if (ghost && ghost.isConnected) {
   if (o.ghostAt === 'grab') {
    ghost.style.left = d.x - offX + 'px';
    ghost.style.top = d.y - offY + 'px';
   } else {
    ghost.style.left = Math.max(4, Math.min(d.x - 24, innerWidth - ghost.offsetWidth - 4)) + 'px';
    ghost.style.top = d.y - 64 + 'px';
   }
  }
 };
 // d.ly: Höhe zum Einsortieren. Steht der Zeiger über oder unter dem scrollenden Bereich, zählt dessen sichtbarer
 // Rand, also die Stelle, an der das angehobene Element gerade zu sehen ist
 const placeY = () => {
  const shown = lift && clipBoxY(source);
  if (!shown) { d.ly = d.y; return; }
  d.ly = Math.max(shown.top + 1, Math.min(shown.bottom - 1, d.y));
 };
 // Anheben: 'lift' sofort beim Aufnehmen, am Finger (nach dem Halten) auch das Original bei 'ghost'
 if (lift) source.classList.add('dragging', 'dlift');
 else if (d.touch) source.classList.add('held');
 if (d.touch) touchDragging = true;
 if (ghost && o.ghostAt === 'grab') Object.assign(ghost.style, { width: box0.width + 'px', left: box0.left + 'px', top: box0.top + 'px', margin: 0 });
 const begin = () => {
  d.moved = true;
  document.body.classList.add('dragging-now');
  if (o.bodyClass) document.body.classList.add(o.bodyClass);
  if (scroller) scroller.classList.add('dragx');  // während des Ziehens rastet nichts ein
  if (!lift) {
   source.classList.remove('held');
   source.classList.add('src-drag');
   if (ghost) document.body.append(ghost);
  }
 };
 // Rand-Scrollen, läuft jedes Bild, solange gezogen wird
 const scrollEdges = now => {
  let scrolled = dragScrollY(d.x, d.y, source);
  if (scroller) {
   const box = scroller.getBoundingClientRect();
   const side = d.x < box.left + edgeX ? -1 : d.x > box.right - edgeX ? 1 : 0;
   const single = scroller.firstElementChild && scroller.firstElementChild.getBoundingClientRect().width > box.width * 0.8;
   if (side !== d.edgeSide) { d.edgeSide = side; d.edgeSince = now; }
   if (side && single) {
    // Handy: eine Spalte pro Bildschirm → nach kurzem Hinhalten genau eine weiter
    if (now - d.edgeSince > (o.pageMs || DRAG_PAGE_MS) && pageColumns(scroller, side)) {
     d.paging = true;
     setTimeout(() => { d.paging = false; d.edgeSince = performance.now(); if (d.running) o.move?.(d); }, state.anim ? 380 : 30);
    }
   } else if (side) {
    // Desktop: stufenlos, schneller je näher am Rand
    const before = scroller.scrollLeft;
    scroller.scrollLeft += side * edgeStep(side < 0 ? box.left + edgeX - d.x : d.x - box.right + edgeX);
    scrolled = scrolled || scroller.scrollLeft !== before;
   }
  }
  return scrolled;
 };
 const tick = now => {
  if (!d.running) return;
  if (d.moved && !d.paging && scrollEdges(now)) { placeY(); o.move?.(d); }
  if (d.moved) follow();
  requestAnimationFrame(tick);
 };
 requestAnimationFrame(tick);
 const onMove = moveEvent => {
  d.x = moveEvent.clientX;
  d.y = moveEvent.clientY;
  if (!d.moved) {
   if (Math.hypot(d.x - d.startX, d.y - d.startY) < DRAG_START) return;
   begin();
  }
  placeY();
  if (!d.paging) o.move?.(d);
  follow();
 };
 const finish = upEvent => {
  if (!d.running) return;
  d.running = false;
  activeDrag = null;
  removeEventListener('pointermove', onMove);
  removeEventListener('pointerup', finish);
  removeEventListener('pointercancel', finish);
  removeEventListener('keydown', onKey, true);
  if (upEvent.type === 'pointercancel') d.cancelled = true;
  // Aufräumen
  const fromX = dx, fromY = dy;
  ghost?.remove();
  d.hideLine();
  source.classList.remove('dragging', 'dlift', 'held', 'src-drag');
  source.style.removeProperty('--dx');
  source.style.removeProperty('--dy');
  document.body.classList.remove('dragging-now');
  if (o.bodyClass) document.body.classList.remove(o.bodyClass);
  if (scroller) scroller.classList.remove('dragx');
  if (d.touch) touchDragging = false;
  // Loslassen nach dem Ziehen (oder nach dem Halten am Finger) ist kein Klick
  if (d.moved || d.touch) ignoreClicksUntil = Date.now() + 350;
  if (d.moved && d.cancelled) {
   if (lift && home.parent) home.parent.insertBefore(source, home.next && home.next.parentNode === home.parent ? home.next : null);
   o.cancel?.(d);
  } else if (d.moved) {
   // Beim Loslassen gleitet ein angehobenes Element an seinen neuen Platz und senkt sich
   if (lift && state.anim && (fromX || fromY)) {
    source.animate([{ transform: `translate(${fromX}px,${fromY}px) scale(1.03)` }, { transform: 'none' }], { duration: 160, easing: 'ease-out' });
    d.settle = 170;
   }
   o.drop?.(d);
  }
  o.end?.(d);
 };
 const onKey = keyEvent => {
  if (keyEvent.key !== 'Escape') return;
  keyEvent.preventDefault();
  keyEvent.stopPropagation();
  finish({ type: 'pointercancel' });
 };
 addEventListener('pointermove', onMove);
 addEventListener('pointerup', finish);
 addEventListener('pointercancel', finish);
 addEventListener('keydown', onKey, true);
 return d;
}

// 1) Vorher-Liste im Popup: senkrecht = Reihenfolge, waagerecht = Ebene (kommt davor)
function dragPreRowGrip(event) {
 const grip = event.target.closest('#modal .grip');
 if (!grip) return;
 event.preventDefault();
 const row = grip.closest('.prerow');
 const list = row.parentElement;
 const startLevel = +row.dataset.l;
 startDrag(event, {
  source: row,
  mode: 'lift',
  followX: false,
  others: () => [...list.querySelectorAll('.prerow')],
  move(d) {
   const target = itemBelow(list.querySelectorAll('.prerow'), row, d.ly);
   if (target) { if (target.previousElementSibling !== row) d.slide(() => target.before(row)); }
   else if (list.lastElementChild !== row) d.slide(() => list.append(row));
   // 26 px nach rechts = eine Ebene tiefer
   row.dataset.l = Math.max(0, startLevel + Math.round((d.x - d.startX) / 26));
   fixLevels(list);
  },
  cancel() { row.dataset.l = startLevel; },
  end: () => fixLevels(list)
 });
}

// 2) Tab „Heute“: Karten per Griff ziehen oder mit Pfeiltasten verschieben
// Merkt sich die Reihenfolge der Karten in „Heute“
// Kommende Wiederholungen (.rnext) merken sich ihren Platz pro Tag in task.repOrder = { 'JJJJ-MM-TT': Zahl },
// in derselben Zählung wie todayOrder. Kommt der Tag, übernimmt applyRepeats den Platz als todayOrder.
// moved = die gezogene Karte: Ist sie wiederholt, rückt sie an den anderen Tagen in denselben Abschnitt (followHeadPlace).
// Wandert etwas Wiederholtes auf einen anderen Tag, gilt das nur für dieses eine Mal: Die Wiederholung und die anderen
// Tage bleiben, auch der gemerkte Abschnitt (followHeadPlace). Dann mit Hinweis und „Rückgängig“.
function saveDayOrder(moved = null) {
 const list = $('#daylist');
 if (!list) return;
 const movedTask = moved && !moved.classList.contains('dhead') && getTask(moved.dataset.id);
 const from = movedTask && (moved.classList.contains('rnext') ? moved.dataset.day : shownDayOf(movedTask));
 const to = movedTask && (moved.closest('.dcards')?.dataset.day || from);
 const repMove = movedTask && from !== to && isRepeating(movedTask);
 if (repMove) {
  undoSnapshot = snapshot();
  const wasThere = to > todayKey() ? isRepeatOn(movedTask, to) : hasRepeatToday(movedTask);
  if (moved.classList.contains('rnext')) { moveRepeatDay(movedTask, from, to); moved.dataset.day = to; }
  const inText = day => esc(dayLabel(day).replace('Heute', 'heute').replace('Morgen', 'morgen'));
  const name = `„${esc(shownTitle(movedTask) || cardLabel(movedTask))}“`;
  toast(wasThere ? `${esc(dayLabel(from))} ausgelassen. ${esc(dayLabel(to))} steht ${name} schon.`
   : `${name} von ${inText(from)} auf ${inText(to)} verschoben. Die Wiederholung bleibt, wie sie ist.`, true);
 }
 // Liegt eine Karte jetzt in einer anderen Tagesspalte, wandert sie auf diesen Tag
 list.querySelectorAll('.dcards .card').forEach(cardEl => {
  const task = getTask(cardEl.dataset.id);
  const day = cardEl.closest('.dcards').dataset.day;
  if (task && task.today && shownDayOf(task) !== day) moveToDay(task, day);
 });
 [...list.querySelectorAll(DAY_CARDS)].forEach((cardEl, i) => {
  // Abschnitt: neuer Platz, bei Mehrtagesplanung auch der Tag der Spalte, in der er jetzt liegt
  if (cardEl.classList.contains('dhead')) {
   const head = getDayHead(cardEl.dataset.id);
   if (head) { head.order = i + 1; head.day = cardEl.closest('.dcards')?.dataset.day || head.day; }
   return;
  }
  const task = getTask(cardEl.dataset.id);
  if (!task) return;
  // Eine kommende Wiederholung, die auf heute gezogen wurde, steht jetzt wirklich im Tagesplan
  if (cardEl.classList.contains('rnext') && cardEl.dataset.day === todayKey()) placeInDay(task, i + 1);
  else if (cardEl.classList.contains('rnext')) task.repOrder = { ...task.repOrder, [cardEl.dataset.day]: i + 1 };
  else {
   task.todayOrder = i + 1;
   // Die ganze Karte zieht mit: ihre To-Dos dieses Tages bekommen denselben Platz
   const mates = !isCard(task) ? dayMatesOf(task) : task.today ? openTodosOf(task).filter(t => t.today && shownDayOf(t) === shownDayOf(task)) : [];
   mates.forEach(t => { t.todayOrder = i + 1; });
  }
 });
 if (repMove) {
  // Nur dieser Tag: von Hand platziert, damit ein Abschnittsset es dort nicht umsortiert
  if (to > todayKey()) setDayInList(movedTask, 'headHand', to, true);
 } else if (movedTask) {
  let above = moved.previousElementSibling;
  while (above && !above.matches('.dhead, .dsec')) above = above.previousElementSibling;
  if (above && !above.classList.contains('dhead')) above = null;
  const day = moved.dataset.day || moved.closest('.dcards')?.dataset.day || shownDayOf(movedTask);
  followHeadPlace(movedTask, day, above && getDayHead(above.dataset.id));
 }
 save();
}
// Verschiebt ein To-Do im Tagesplan auf einen anderen Tag, mit allem, was es mitgenommen hat (todayBy)
// und was am selben Tag in seiner Kette wartet oder auf seiner Karte steht. Wiederholtes fällt am alten Tag aus,
// wenn er noch kommt (sonst stünde dort gleich wieder die kommende Wiederholung).
function moveToDay(task, day) {
 const from = shownDayOf(task);
 const cardId = isCard(task) ? task.id : task.in;
 const move = item => {
  item.todayDay = day;
  if (!isRepeating(item)) return;
  setDayInList(item, 'repSkip', day, false);
  setDayInList(item, 'repMoved', day, false);
  if (from > todayKey()) setRepeatDay(item, from, false, true);
 };
 move(task);
 allTasks().forEach(other => {
  if (other === task || !other.today || other.done || shownDayOf(other) !== from) return;
  if (other.todayBy === task.id || other.in === cardId || [...taskAndAllBefore(other.id)].includes(task.id)) move(other);
 });
}
// Tagesspalte unter dem Zeiger (nur bei Mehrtagesplanung), sonst null
function dayColumnAt(x) {
 return [...document.querySelectorAll('#daylist .dcards')].find(el => {
  const box = el.closest('.dcol').getBoundingClientRect();
  return x >= box.left && x <= box.right;
 }) || null;
}
// Ziehen im Tagesplan. Hoch/runter = Reihenfolge im Tag, seitwärts = anderer Tag (bei Mehrtagesplanung).
// Die Karte hebt sich beim Aufnehmen an und folgt dem Zeiger, die anderen Karten rücken sanft zur Seite.
// Anheben, Folgen und Rand-Scrollen (auch das Blättern der Tage am Handy) macht startDrag.
// Kommende Wiederholungen (.rnext) lassen sich genauso ziehen, nur nicht in Spalten außerhalb des Planungszeitraums:
// Dort stünden sie nicht (repeatsOn).
// Abschnitte (.dhead) werden genauso gezogen wie Karten, auch auf einen anderen Tag.
const DAY_CARDS = '.card, .rnext, .dhead';
const repeatFitsDay = day => day === todayKey() || planWindow().includes(day);
function dragDayCard(event, grip) {
 const cardEl = grip.closest(DAY_CARDS);
 const preview = cardEl.classList.contains('rnext');
 let list = cardEl.parentElement;
 const cols = $('#daylist.daycols');
 startDrag(event, {
  source: cardEl,
  mode: 'lift',
  others: () => [...document.querySelectorAll('#daylist :is(.card, .rnext, .dhead)')],
  scrollX: () => cols,
  move(d) {
   if (cols) {
    const column = dayColumnAt(d.x);
    if (column && column !== list && (!preview || repeatFitsDay(column.dataset.day))) { list = column; d.slide(() => list.prepend(cardEl)); }
   }
   const target = itemBelow(list.querySelectorAll(DAY_CARDS), cardEl, d.ly);
   if (target) {
    if (target.previousElementSibling !== cardEl) d.slide(() => target.before(cardEl));
   } else if (![...list.querySelectorAll(DAY_CARDS)].pop()?.isSameNode(cardEl)) {
    const empty = list.querySelector('.dempty');
    d.slide(() => { if (empty) empty.before(cardEl); else list.append(cardEl); });
   }
  },
  drop(d) {
   saveDayOrder(cardEl);
   d.later(render);
  },
  cancel: () => render()
 });
}
function dayCardGripKeys(event) {
 const grip = event.target.closest && event.target.closest('#daylist .cgrip');
 if (!grip || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
 event.preventDefault();
 const cardEl = grip.closest(DAY_CARDS);
 if (event.key === 'ArrowUp' && cardEl.previousElementSibling) cardEl.previousElementSibling.before(cardEl);
 if (event.key === 'ArrowDown' && cardEl.nextElementSibling?.matches(DAY_CARDS)) cardEl.nextElementSibling.after(cardEl);
 // Pfeil links/rechts = in die Tagesspalte davor/danach
 const column = cardEl.closest('.dcol');
 const next = column && (event.key === 'ArrowLeft' ? column.previousElementSibling : event.key === 'ArrowRight' ? column.nextElementSibling : null);
 if (next && (!cardEl.classList.contains('rnext') || repeatFitsDay(next.dataset.day))) next.querySelector('.dcards').prepend(cardEl);
 const day = cardEl.closest('.dcards')?.dataset.day;
 saveDayOrder(cardEl);
 render();
 (document.querySelector(`.dcards[data-day="${day}"] .cgrip[data-id="${cardEl.dataset.id}"]`) || document.querySelector(`.cgrip[data-id="${cardEl.dataset.id}"]`))?.focus();
}

// 2b) Punkte einer Liste ziehen: hoch/runter = Reihenfolge. Zwischenüberschriften lassen sich genauso ziehen.
/* Punkt einer Liste ziehen: innerhalb der Liste (Reihenfolge) oder in eine andere sichtbare Liste (eines nicht
   erledigten To-Dos). Abhakliste: Offene Punkte (und Überschriften) bleiben bei den offenen, erledigte bei den
   erledigten. Anhakliste: frei; was angehakt ist, bleibt beim Ablegen oben in seinem Abschnitt (listOrderFromShown). */
// Die sichtbare Liste unter dem Zeiger (etwas Spielraum oben und unten), sonst null
function listDropAt(x, y, row) {
 const pad = 10;
 const lists = [...document.querySelectorAll('#acc .llist[data-list]')].filter(el => {
  if (el.offsetParent === null) return false;
  const task = getTask(el.dataset.list);
  if (!task || task.done) return false;
  const box = el.getBoundingClientRect();
  return x >= box.left - pad && x <= box.right + pad && y >= box.top - pad && y <= box.bottom + pad;
 });
 return lists.find(el => el === row.parentElement) || lists[0] || null;
}
function dragListItem(event, row) {
 const task = getTask(row.closest('.llist')?.dataset.list);
 if (!task) return;
 const done = row.classList.contains('ldone');
 const sameKind = list => [...list.querySelectorAll(':scope > .litem')].filter(el => list.dataset.mode === 'pick' || el.classList.contains('ldone') === done);
 startDrag(event, {
  source: row,
  mode: 'lift',
  scrollX: () => colsAt(event.clientY),
  others: () => [...document.querySelectorAll('#acc .llist > .litem')],
  move(d) {
   const list = listDropAt(d.x, d.y, row) || row.parentElement;
   const items = sameKind(list);
   const target = itemBelow(items, row, d.ly);
   if (target) {
    if (target.previousElementSibling !== row) d.slide(() => target.before(row));
   } else if (items.filter(el => el !== row).length) {
    const last = items[items.length - 1];
    if (last !== row) d.slide(() => last.after(row));
   } else if (list !== row.parentElement) {
    // Leere Liste (bzw. keine Punkte dieser Art): offene ganz oben, erledigte vor dem Eingabefeld
    const anchor = done ? list.querySelector(':scope > .linput') : list.querySelector(':scope > .litem');
    d.slide(() => list.insertBefore(row, anchor));
   }
  },
  drop(d) {
   const list = row.parentElement;
   const rows = [...list.querySelectorAll(':scope > .litem')];
   const target = getTask(list.dataset.list);
   if (target && target !== task) {
    const order = rows.filter(el => el !== row).map(el => el.dataset.i);
    d.later(() => moveListItemTo(task, row.dataset.i, target, order, rows.indexOf(row)));
   } else d.later(() => moveListItems(task, rows.map(el => el.dataset.i)));
  },
  cancel: () => render()
 });
}
// Neue Reihenfolge von task.list nach dem Ziehen. Alphabetisch sortiert zählt nur, in welchem Abschnitt der Punkt steht.
function listOrderDropped(task, ids) {
 const next = listOrderFromShown(task, ids);
 return sortOf(task) ? keepManualOrder(next, task.list, isListHeading) : next;
}
// Gezogen, aber die alphabetische Sortierung bestimmt den Platz: sagen, wie man wieder von Hand sortiert
function sortHint(mode) {
 if (mode) toast(`Hier ist ${sortName(mode)} sortiert. Zum Verschieben in den Einstellungen „${sortName('')}“ wählen.`, false, true);
}
// Übernimmt die neue angezeigte Reihenfolge (Liste von Punkt-IDs) in task.list
function moveListItems(task, order) {
 const next = listOrderDropped(task, order);
 if (next.every((item, i) => item === task.list[i])) { render(); sortHint(sortOf(task)); return; }
 undoSnapshot = snapshot();
 task.list = next;
 save();
 render();
}
// Punkt itemId aus der Liste von task in die Liste von target. order = Reihenfolge der Punkte, die dort schon
// angezeigt werden, at = Platz des neuen Punkts darin.
function moveListItemTo(task, itemId, target, order, at) {
 const item = (task.list || []).find(x => x.id === itemId);
 if (!item) { render(); return; }
 undoSnapshot = snapshot();
 task.list = task.list.filter(x => x !== item);
 const old = target.list || [];
 // Gleiche Punkt-ID gibt es dort schon (z. B. kopierte Liste): neue ID, damit nichts verwechselt wird
 const moved = old.some(x => x.id === item.id) ? { ...item, id: uid() } : item;
 // Zwischen Abhak- und Anhakliste heißt der Haken etwas anderes (erledigt bzw. angehakt): dort erst einmal ohne
 if (isPickList(task) !== isPickList(target)) moved.done = false;
 const ids = order.filter(id => old.some(x => x.id === id));
 ids.splice(Math.max(0, Math.min(at, ids.length)), 0, moved.id);
 target.list = [...old, moved];
 target.list = listOrderDropped(target, ids);
 save();
 render();
 toast(`Verschoben nach „${shownTitle(target)}“.`, true);
}

// 3) Karte ziehen (Übersicht, Filter „Alles“ oder „Nur Startklares“).
//    Ablageziele (data-drop im HTML): Listen einer Spalte (Zeitnah, Backlog, Sammlung), Knöpfe der
//    Kategorie-Navigation, Bereich-Leisten. In den Listen öffnet sich eine Lücke an der Stelle, an der die Karte landet.
//    Zwischenüberschriften (.colsec) werden genauso gezogen und zählen in der Reihenfolge mit.
const LIST_ITEMS = '.card, .colsec';
// Karten und Zwischenüberschriften, die direkt in dieser Ablagefläche liegen (ohne skip)
const dropItems = (zone, skip) => [...zone.querySelectorAll(LIST_ITEMS)]
 .filter(el => el !== skip && el.closest('[data-drop]') === zone);
// Ablagefläche unter dem Zeiger. Steht er in einer Spalte, aber auf keiner Liste (Spaltenkopf, „Zeitnah“,
// Feld „+ Neues To-Do“, Freiraum unten), zählt die nächstgelegene Liste dieser Spalte: So kommt man leicht an
// den Anfang und das Ende einer Spalte.
function dropZoneAt(under, y) {
 const zone = under?.closest('[data-drop]');
 if (zone || !under) return zone || null;
 const col = under.closest('#acc .cat.open .col:not(.coladd)');
 if (!col) return null;
 const distance = el => { const box = el.getBoundingClientRect(); return y < box.top ? box.top - y : y > box.bottom ? y - box.bottom : 0; };
 const lists = [...col.querySelectorAll('[data-drop][data-bl]')].filter(gapList);
 return lists.sort((a, b) => distance(a) - distance(b))[0] || null;
}
// Die Liste einer Ablagefläche, in der sich eine Lücke öffnen kann (zugeklapptes Backlog, Knöpfe, Leisten: keine)
function gapList(zone) {
 if (!zone || zone.dataset.bl === undefined) return null;
 if (zone.matches('.list')) return zone;
 return zone.matches('details[open]') ? zone.querySelector(':scope > .list') : null;
}
/* Lücke beim Ziehen von Karten und To-Dos zwischen die Karten einer Liste. Die Karten rücken sanft
   auseinander, die Lücke steht genau da, wo das Gezogene beim Loslassen landet (auch vor der ersten und hinter der
   letzten Karte). Die gezogene Karte (hide) macht beim Aufnehmen der Lücke Platz, damit nichts springt.
   Steht der Zeiger über einer Karte (To-Do hineinziehen), bleibt die Lücke blass stehen (idle): Würde sie sich
   schließen, rutschte die Karte unter dem Zeiger weg, und die Lücke ginge auf und zu.
   Wichtige Karten stehen immer oben (byImportantThenPrio): Die Lücke geht deshalb für eine nicht wichtige Karte
   nie über eine wichtige und für eine wichtige nie unter eine nicht wichtige.
   In einer alphabetisch sortierten Spalte steht die Lücke dort, wo name einsortiert wird (im Abschnitt unter dem Zeiger).
   d = startDrag-Objekt, height = Höhe der Lücke, important = das Gezogene ist wichtig, name = sein Name (null =
   Zwischenüberschrift, wird nicht einsortiert). */
function sortedGapBefore(items, beforeEl, mode, name, important) {
 const isHead = el => el.matches('.colsec');
 const at = beforeEl ? items.indexOf(beforeEl) : items.length;
 const start = items.slice(0, at).findLastIndex(isHead) + 1;
 const next = items.findIndex((el, i) => i >= at && isHead(el));
 const section = items.slice(start, next < 0 ? items.length : next);
 return section.find(el => {
  const card = getTask(el.dataset.id);
  return hasImportant(card) === important ? compareNames(mode, name, cardSortName(card)) < 0 : important;
 }) || items[next] || null;
}
function dropGap(d, { height, important, hide = null, name = null }) {
 const el = document.createElement('div');
 el.className = 'dropgap';
 el.style.height = height + 'px';
 const cardsAround = () => [...document.querySelectorAll('#acc .cat.open .col :is(.card, .colsec)')];
 const isImportant = cardEl => hasImportant(getTask(cardEl.dataset.id));
 let started = false;
 const gap = {
  zone: null,   // Ablagefläche, in der die Lücke gerade steht
  hidden: hide, // die Karte, die der Lücke Platz gemacht hat
  // Beim ersten Mal: Die Lücke nimmt den Platz der gezogenen Karte ein
  start() {
   if (started || !hide) return;
   started = true;
   hide.before(el);
   hide.classList.add('src-gone');
   gap.zone = hide.closest('[data-drop]');
  },
  // Zeiger über einer Karte: Lücke bleibt, wo sie ist, nur blass
  idle() {
   gap.start();
   el.classList.add('idle');
  },
  // Lücke in zone an die Stelle für die Zeigerhöhe y setzen (keine Liste: Lücke schließen). Gibt true zurück,
  // wenn sie jetzt in einer Liste steht.
  place(zone, y) {
   gap.start();
   el.classList.remove('idle');
   const list = gapList(zone);
   if (!list) {
    if (el.isConnected) d.slide(() => el.remove(), cardsAround());
    gap.zone = null;
    return false;
   }
   const items = dropItems(zone, hide);
   let beforeEl = itemBelow(items, null, y);
   const firstPlain = items.find(c => !isImportant(c)) || null;
   if (!important && beforeEl && isImportant(beforeEl)) beforeEl = firstPlain;
   if (important && firstPlain && (!beforeEl || items.indexOf(beforeEl) > items.indexOf(firstPlain))) beforeEl = firstPlain;
   if (zone.dataset.sort && name !== null) beforeEl = sortedGapBefore(items, beforeEl, zone.dataset.sort, name, important);
   const last = items.at(-1);
   const there = beforeEl ? el.nextElementSibling === beforeEl : last ? last.nextElementSibling === el : el.parentNode === list;
   if (!there || gap.zone !== zone) {
    d.slide(() => {
     if (beforeEl) beforeEl.before(el);
     else if (last) last.after(el);
     else list.prepend(el);
    }, cardsAround());
   }
   gap.zone = zone;
   return true;
  },
  // IDs der Karten der Liste von oben nach unten, an der Stelle der Lücke steht id
  order(id) {
   return [...gap.zone.querySelectorAll(LIST_ITEMS + ', .dropgap')]
    .filter(x => x === el || (x !== hide && x.closest('[data-drop]') === gap.zone))
    .map(x => x === el ? id : x.dataset.id);
  },
  // Aufräumen (nach dem Loslassen oder Abbruch)
  remove() {
   el.remove();
   hide?.classList.remove('src-gone');
  }
 };
 return gap;
}
// Reihenfolge der Ablagefläche zone mit id an der Stelle der Lücke, bei zugeklapptem Backlog ans Ende.
// skip = Karte, die nicht mehr dort steht (die gezogene)
function dropOrder(gap, zone, id, skip) {
 if (gap.zone === zone) return gap.order(id);
 return [...dropItems(zone, skip).map(el => el.dataset.id), id];
}
// Landet die Karte cardId (in order unter id) genau dort, wo sie schon steht? Dann ändert sich nichts.
const sameOrder = (zone, order, id, cardId) =>
 order.map(x => x === id ? cardId : x).join() === dropItems(zone, null).map(el => el.dataset.id).join();
// To-Do ziehen: Karte einer Liste unter dem Zeiger, nach ihrer Lage ohne Gleit-Animation (sonst würde die Lücke
// flackern). Der Rand oben und unten (DROP_EDGE) gehört schon zum Zwischenraum, so trifft man ihn leichter.
// Er ist schmal, damit auf Karten ohne Kopf noch Platz für „parallel“ über dem ersten und unter dem letzten To-Do bleibt.
const DROP_EDGE = 4;
function cardInZoneAt(zone, y, skip) {
 if (!gapList(zone)) return null;
 return dropItems(zone, skip).find(el => {
  if (!el.matches('.card')) return false;   // in eine Zwischenüberschrift lässt sich nichts hineinziehen
  const box = naturalBox(el);
  return y >= box.top + DROP_EDGE && y <= box.bottom - DROP_EDGE;
 }) || null;
}
function dragCard(event, grip) {
 const id = grip.dataset.id;
 const source = grip.closest(LIST_ITEMS);
 const card = getTask(id);
 const head = getColHead(id);   // gezogen wird eine Zwischenüberschrift
 // Schwebebild: eine Kopie der Karte (ohne aufgeklappte Unterlisten)
 const ghost = source.cloneNode(true);
 ghost.classList.add('dragghost');
 ghost.querySelectorAll(':scope > ul').forEach(el => el.remove());
 let over = null;          // Ablageziel ohne Lücke (Knopf, Leiste, zugeklapptes Backlog) unter dem Zeiger
 let zone = null;          // Ablagefläche unter dem Zeiger
 let gap = null;
 const setOver = el => {
  if (el === over) return;
  over?.classList.remove('over');
  over = el;
  over?.classList.add('over');
 };
 startDrag(event, {
  source,
  mode: 'ghost',
  ghost,
  ghostAt: 'grab',
  bodyClass: 'dnd',
  scrollX: () => colsAt(event.clientY),
  move(d) {
   gap ||= dropGap(d, { height: source.offsetHeight, important: !!card && hasImportant(card), hide: source, name: card ? cardSortName(card) : null });
   zone = dropZoneAt(document.elementFromPoint(d.x, d.y), d.y);
   // Regelmäßig und Getimt sortieren sich selbst, dort hat eine Zwischenüberschrift keinen Platz
   if (head && zone?.dataset.sec) zone = null;
   setOver(gap.place(zone, d.y) ? null : zone);
  },
  end() {
   setOver(null);
   gap?.remove();
  },
  drop() {
   if (!zone) return;
   const drop = zone.dataset;
   if (head) {
    const order = drop.bl !== undefined ? dropOrder(gap, zone, id, source) : null;
    if (order && sameOrder(zone, order, id, id)) return;
    dropColHead(id, { cat: drop.cat, area: drop.drop === 'cat' ? eingangOf(getBereich(drop.cat)) : drop.area, bl: drop.bl === '1' }, order);
   } else if (drop.drop === 'cat') {
    // Auf eine Bereich-Leiste: an den Eingangsort des Bereichs (eingangOf)
    moveToPlace(id, { cat: drop.cat, area: eingangOf(getBereich(drop.cat)) });
   } else if (drop.bl !== undefined) {
    // In Zeitnah, Backlog oder Sammlung einer Spalte: an die Stelle der Lücke
    const order = dropOrder(gap, zone, id, source);
    if (sameOrder(zone, order, id, id)) sortHint(drop.sort);
    else dropCard(id, { cat: drop.cat, area: drop.area, bl: drop.bl === '1', sec: drop.sec || '' }, order);
   } else {
    moveToPlace(id, { cat: drop.cat, area: drop.area });
   }
  }
 });
}

// 4) Kategorie-Spalten am Griff im Spaltenkopf ziehen. Eine farbige Kante zeigt, wo die Spalte landet.
//    Erreicht der Zeiger den Rand der Spalten, wird automatisch seitlich gescrollt.
function dragColumn(event, grip) {
 const source = grip.closest('.col');
 const cols = source.parentElement;
 const columns = [...cols.children].filter(c => !c.classList.contains('coladd'));
 const from = columns.indexOf(source);
 const kategorieId = grip.dataset.s;
 const bereichId = grip.dataset.cat;
 let to = from;              // Zielstelle
 const clearMarks = () => columns.forEach(c => c.classList.remove('dropl', 'dropr'));
 startDrag(event, {
  source,
  mode: 'ghost',
  ghost: dragTag(source.querySelector('h2').textContent, getComputedStyle(source).getPropertyValue('--c')),
  bodyClass: 'coldrag',
  scrollX: () => cols,
  // Zielstelle aus der Zeigerposition bestimmen und die Kante anzeigen
  move(d) {
   clearMarks();
   let before = columns.findIndex(c => {
    const box = c.getBoundingClientRect();
    return d.x < box.left + box.width / 2;
   });
   if (before < 0) before = columns.length;   // hinter die letzte Spalte
   to = before > from ? before - 1 : before;
   if (to === from) return;
   if (before < columns.length) columns[before].classList.add('dropl');
   else columns[columns.length - 1].classList.add('dropr');
  },
  end: clearMarks,
  drop: () => moveKategorie(bereichId, kategorieId, to)
 });
}
// Tastatur: Griff im Spaltenkopf fokussieren, Pfeil links/rechts verschiebt die Spalte
function columnGripKeys(event) {
 const grip = event.target.closest && event.target.closest('.colgrip');
 if (!grip || !$('#modal').hidden || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
 event.preventDefault();
 const { cat: bereichId, s: kategorieId } = grip.dataset;
 const bereich = getBereich(bereichId);
 if (!bereich) return;
 const index = columnsOf(bereich).findIndex(k => k.id === kategorieId);
 moveKategorie(bereichId, kategorieId, index + (event.key === 'ArrowRight' ? 1 : -1));
 document.querySelector(`.colgrip[data-cat="${bereichId}"][data-s="${kategorieId}"]`)?.focus({ preventScroll: true });
}

// 4b) Bereiche untereinander umsortieren. Maus: Kopf bzw. Leiste drücken und ziehen.
//     Finger: lange drücken, dann ziehen (siehe headPress oben). Eine farbige Linie zeigt die Zielstelle.
//     Tastatur: Kopf bzw. Leiste fokussieren, Alt + Pfeil hoch/runter.
//     Die Reihenfolge steckt in state.cats (gespeichert und in der Sicherung).
function bereichRows() {
 return [...$('#acc').children].filter(el => el.matches('.cat.open, .catbar:not(.new)')
  && getBereich(el.matches('.catbar') ? el.dataset.cat : bereichIdOf(el.querySelector('.cathead'))));
}
const rowBereichId = row => row.matches('.catbar') ? row.dataset.cat : bereichIdOf(row.querySelector('.cathead'));
function dragBereich(event, head) {
 const id = bereichIdOf(head);
 const bereich = getBereich(id);
 const source = head.matches('.catbar') ? head : head.closest('.cat');
 if (!bereich || !source) return;
 const rows = bereichRows();
 let beforeRow = null;   // Zeile, vor der der Bereich landet (null = ans Ende)
 startDrag(event, {
  source,
  mode: 'ghost',
  ghost: dragTag(bereich.name, bereich.color, 'catghost'),
  color: bereich.color,
  bodyClass: 'catdrag',
  move(d) {
   beforeRow = itemBelow(rows, source, d.y);
   const others = rows.filter(r => r !== source);
   if (!others.length) return;
   const y = beforeRow ? beforeRow.getBoundingClientRect().top - 4 : others.at(-1).getBoundingClientRect().bottom + 4;
   const box = $('#acc').getBoundingClientRect();
   d.showLine(box.left + 8, box.width - 16, y);
  },
  drop: () => moveBereich(id, beforeRow ? rowBereichId(beforeRow) : null)
 });
}
function dragBereichWithMouse(event) {
 if (event.pointerType !== 'mouse' || event.button > 0 || !$('#modal').hidden) return;
 const head = bereichHeadAt(event.target);
 if (!head) return;
 event.preventDefault();   // keine Textauswahl; der Klick (auf-/zuklappen) kommt trotzdem an
 dragBereich(event, head);
}
function bereichOrderKeys(event) {
 if (!event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') || !$('#modal').hidden) return;
 const head = event.target.closest && bereichHeadAt(event.target.closest('.catbar, .cathead [data-act="opencat"]') || document.body);
 if (!head) return;
 event.preventDefault();
 const id = bereichIdOf(head);
 const ids = bereichRows().map(rowBereichId);
 const i = ids.indexOf(id);
 if (i < 0) return;
 if (event.key === 'ArrowUp' && i > 0) moveBereich(id, ids[i - 1]);
 if (event.key === 'ArrowDown' && i < ids.length - 1) moveBereich(id, ids[i + 2] ?? null);
 document.querySelector(`#acc .catbar[data-cat="${id}"], #acc .cathead [data-act="opencat"][data-cat="${id}"]`)?.focus({ preventScroll: true });
}


// 5b) Ein To-Do ziehen. Auf eine Karte (dieselbe oder eine andere): an die markierte Stelle; liegt sie
//     mitten in einer Kette, kommt es in die Kette. Unter/zwischen die Karten einer Spalte, auf einen Kategorie-Knopf
//     oder eine Bereich-Leiste: wird eine eigene Karte (steht es allein auf einer Karte ohne Kopf, zieht die Karte um).
// Einsortieren beim Ziehen. Die Höhe bestimmt die Stelle, links und rechts die Kette (dropSpots):
//   gerade = es bleibt auf seiner Ebene: zwischen zwei Gliedern in die Kette, über dem ersten und unter dem letzten daneben
//   nach rechts = in die Kette weiter rechts, gibt es dort keine: neuer Zweig
//   nach links = in die Kette weiter links, gibt es dort keine: für sich unter der Kette
//   auf ein To-Do gezogen (Andocken) = in dessen Kette, auf dem ersten Glied als neuer Anfang, auf dem letzten als neues Ende
const GAP_EDGE = 10;       // so nah am Rand einer Zeile (höchstens ein Viertel ihrer Höhe) gilt es als „dazwischen“
const LEVEL_STEP = 22;     // so weit (px) zur Seite bewegen = eine Ebene weiter
const LEVEL_BACK = 10;     // so weit zurück, bis die Ebene davor wieder gilt
const LEVEL_SETTLE = 300;  // auf einer anderen Karte zählt Seitwärts erst nach dieser Zeit (ms), vorher kommt man ja gerade an
const CHAIN_INDENT = 26;   // so weit rückt die Ziel-Linie für Kette und Zweig ein
// Wie viele Ebenen nach rechts (plus) oder links (minus) gezogen wurde. home = { x, level }: Start auf der eigenen Karte.
// Auf einer anderen Karte zählt es ab der Stelle, an der man dort am weitesten links war, und nur nach rechts.
function dropLevel(prev, cardId, x, home) {
 const now = performance.now();
 const next = prev && prev.cardId === cardId ? { ...prev } : { cardId, anchor: home ? home.x : x, level: home ? home.level : 0, steps: 0, since: now };
 if (!home) {
  if (now - next.since < LEVEL_SETTLE) { next.anchor = x; next.steps = 0; }
  next.anchor = Math.min(next.anchor, x);
 }
 const moved = x - next.anchor;
 while (moved >= (next.steps + 1) * LEVEL_STEP || (next.steps < 0 && moved > next.steps * LEVEL_STEP + LEVEL_BACK)) next.steps++;
 while (moved <= (next.steps - 1) * LEVEL_STEP || (next.steps > 0 && moved < next.steps * LEVEL_STEP - LEVEL_BACK)) next.steps--;
 return next;
}
/* Vorschau beim Ziehen eines To-Dos auf eine Karte. Statt nur einer Linie mit Haken zeigt die Karte
   schon beim Ziehen, wie sie nach dem Loslassen aussähe: Das To-Do steht als blasse Zeile (.dropph) genau an seiner
   künftigen Stelle, mit genau den Verbindungslinien, die es dort bekäme (Kette davor/danach, Zweig einer
   Verzweigung oder Zusammenführung, unabhängig ohne Linie). Dafür wird das Ablegen zur Probe ausgeführt (placeTodo + normalizeCards
   wie beim echten Loslassen), die Karte gezeichnet und der Zustand danach wiederhergestellt (trialRun). */
// Führt fn aus und stellt danach alle To-Dos und Karten genau so wieder her, wie sie vorher waren
// (dieselben Objekte, dieselbe Reihenfolge). Gibt zurück, was fn zurückgibt.
function trialRun(fn) {
 const saved = Object.entries(state.tasks).map(([id, task]) => [id, task, JSON.stringify(task)]);
 try {
  return fn();
 } finally {
  Object.keys(state.tasks).forEach(id => { delete state.tasks[id]; });
  saved.forEach(([id, task, json]) => {
   Object.keys(task).forEach(key => { delete task[key]; });
   Object.assign(task, JSON.parse(json));
   state.tasks[id] = task;
  });
 }
}
// Was beim Loslassen passiert, nur als Merkmal an der Vorschau-Zeile (data-ziel, für die Tests). Zu sehen sind die Linien.
const dropArt = t => t.art === 'kette' ? (t.side === 'before' ? 'davor' : 'danach') : t.art || 'parallel';
// Die To-Do-Liste (.tlist) der Karte t.cardId, so wie sie nach dem Ablegen von id an t aussähe, mit der Zeile des
// To-Dos als Vorschau. null = geht nicht (würde sich selbst blockieren o. Ä.).
function dropPreview(id, t, color, collapse) {
 return trialRun(() => {
  if (placeTodo(id, t.cardId, t.kind, t.ref) !== true) return null;
  normalizeCards();
  const card = getTask(t.cardId);
  const task = getTask(id);
  if (!isCard(card) || !task || task.in !== card.id) return null;
  // „Nur Startklares“: Landet das To-Do unter einem eingeklappten Anker, ist dieser in der Vorschau aufgeklappt
  const { followers } = visibleTodos(todosOf(card).filter(x => !x.done), collapse);
  const anchor = [...followers].find(([, after]) => after.includes(task))?.[0];
  const unfold = anchor && !foldOpen.has(anchor);
  if (unfold) foldOpen.add(anchor);
  let html;
  try { html = todoCardHtml(card, color, { collapse }); } finally { if (unfold) foldOpen.delete(anchor); }
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  const list = tpl.content.querySelector('.tlist');
  const row = list && list.querySelector(`.titem:not(.mirror)[data-id="${CSS.escape(id)}"]`);
  if (!row) return null;
  row.classList.add('dropph');
  row.dataset.ziel = dropArt(t);
  list.classList.add('dropsim');
  list.setAttribute('aria-hidden', 'true');
  return list;
 });
}
// Wohin das gezogene To-Do id auf einer Karte käme: items = ihre Zeilen (ohne das Gezogene), phBox = Lage der Vorschau-Zeile
// (falls schon eine da ist), move = Bewegung zur Seite (dropLevel), target = bisheriges Ziel, y = Höhe des Zeigers.
// Ergebnis: { cardId, kind, ref } für placeTodo, dazu refId, side und art für Meldung und Linie, key = erkennt dasselbe Ziel
// wieder, spot = die Stelle in der Höhe: { el = ID der Zeile, side, dock = auf der Zeile, above = To-Do über der Lücke,
// over / under = dasselbe für die Lücke über bzw. unter der Zeile }
function todoDropAt(id, cardId, items, phBox, move, target, y) {
 const result = (kind, ref, refId, side, art, spot) =>
  ({ cardId, kind, ref, refId, side, art, spot, key: [cardId, kind, refId, side, art, JSON.stringify(ref)].join('|') });
 if (!items.length) return result('at', '', '', 'after', '', null);
 // Zeiger auf der Vorschau-Zeile selbst: Stelle bleibt, nur die Bewegung zur Seite kann daran noch etwas ändern
 const stays = phBox && target && target.cardId === cardId && target.spot && y >= phBox.top && y <= phBox.bottom;
 const spot = stays ? target.spot : dropSpotAt(id, items, phBox, y);
 // Bibliothek: nur die Reihenfolge, keine Ketten
 if (inBibliothek(getTask(cardId))) return result(spot.side, spot.el, spot.el, spot.side, '', spot);
 const { level, steps } = move;
 const wanted = level + steps;
 if (spot.dock) {
  const at = chainPlace(getTask(spot.el));
  if (steps > 0 ? wanted <= at.level : steps < 0 ? wanted >= at.level : true) {
   const side = at.first === at.last ? spot.side : at.first ? 'before' : 'after';
   // Die Stelle gilt so, wie die Vorschau sie zeigt: Rückt man danach zur Seite, geht es dort weiter
   return result(side, spot.el, spot.el, side, 'kette', { ...spot, side, above: side === 'before' ? spot.over : spot.under });
  }
 }
 // An seinem alten Platz, nicht zur Seite bewegt: bleibt, wie es ist
 const task = getTask(id);
 if (!steps && task.in === cardId) {
  const open = openTodosOf(getTask(cardId));
  if ((open[open.indexOf(task) - 1]?.id || '') === spot.above) {
   const linked = [...chainPreds(task), ...chainNexts(task)].some(t => !t.done);
   return result('stay', '', spot.above || spot.el, spot.above ? 'after' : 'before', linked ? 'kette' : '', spot);
  }
 }
 const { here, left, right } = dropSpots(id, cardId, spot.above);
 const nearest = list => list.reduce((best, s) => {
  const gain = Math.abs(best.level - wanted) - Math.abs(s.level - wanted);
  return gain > 0 || (!gain && s.side === spot.side && best.side !== spot.side) ? s : best;
 });
 let found = nearest(here);
 if (steps > 0 && right && wanted > Math.max(...here.map(s => s.level))) found = right;
 // Nach links: die Kette weiter links, auch wenn sie erst hinter dieser Lücke weitergeht. „Für sich“ steht ganz links davon
 else if (steps < 0 && left.length) found = nearest([...here.filter(s => s.art !== 'frei'), ...left]);
 return result('spot', found, found.after || found.before, found.after ? 'after' : 'before', found.art === 'frei' ? '' : found.art, spot);
}
// Die Stelle in der Höhe y: das To-Do unter dem Finger (sonst das nächste). Obere Hälfte = davor, untere = danach.
// Steht die Vorschau-Zeile (phBox) direkt darüber oder darunter, kommt man von dort: Dann beginnt das Andocken gleich am Rand
// (NEAR_EDGE) und gilt auf der ganzen Zeile. Erst im Zwischenraum dahinter tauschen die beiden die Plätze.
const NEAR_EDGE = 4;
function dropSpotAt(id, items, phBox, y) {
 const boxes = items.map(el => [el, el.getBoundingClientRect()]);
 const [el, box] = boxes.find(([, b]) => y >= b.top && y <= b.bottom)
  || boxes.reduce((best, cur) => Math.abs(y - (cur[1].top + cur[1].height / 2)) < Math.abs(y - (best[1].top + best[1].height / 2)) ? cur : best);
 const fromAbove = !!phBox && Math.abs(phBox.bottom - box.top) < 4, fromBelow = !!phBox && Math.abs(phBox.top - box.bottom) < 4;
 const edge = Math.min(GAP_EDGE, box.height / 4);
 const top = box.top + (fromAbove ? NEAR_EDGE : edge), bottom = box.bottom - (fromBelow ? NEAR_EDGE : edge);
 const side = y < (fromAbove ? bottom : fromBelow ? top : box.top + box.height / 2) ? 'before' : 'after';
 const shown = new Set(items.map(x => x.dataset.id));
 const aboveOf = row => {
  const above = getTask(row?.dataset.id);
  // Hängt an der oberen Zeile etwas Eingeklapptes, kommt es darunter, nicht mitten hinein
  if (above && chainNexts(above).some(t => !t.done && t.id !== id && !shown.has(t.id))) return chainGroup(above).filter(t => t.id !== id).at(-1).id;
  return above?.id || '';
 };
 const over = aboveOf(items[items.indexOf(el) - 1]), under = aboveOf(el);
 return { el: el.dataset.id, side, dock: y > top && y < bottom, above: side === 'after' ? under : over, over, under };
}
// Ein To-Do verlässt seine Karte zur Seite erst nach CARD_HOLD px: Seitwärts wählt man ja die Kette. Bis dahin zählt der
// Zeiger wie am Rand der Karte. Aus demselben Grund blättert es am Bildschirmrand später um als bei Karten.
const CARD_HOLD = 60;
const TODO_EDGE = 18;
const TODO_PAGE_MS = 800;
function heldInCard(cardEl, x, y) {
 const box = cardEl?.isConnected && cardEl.getBoundingClientRect();
 if (!box || y < box.top || y > box.bottom || x < box.left - CARD_HOLD || x > box.right + CARD_HOLD) return x;
 return Math.max(box.left + 2, Math.min(box.right - 2, x));
}
function dragTodo(event, item) {
 const id = item.dataset.id;
 const task = getTask(id);
 const srcCard = cardOf(task);
 if (!task || !srcCard) return;
 const color = item.style.getPropertyValue('--c');
 // Steht es allein auf einer Karte ohne Kopf, zieht die ganze Karte um: Sie macht der Lücke Platz
 const alone = todosOf(srcCard).length === 1 && !isTheme(srcCard);
 const srcCardEl = item.closest('.card');
 let target = null;
 let over = null;
 const setOver = el => {
  if (el === over) return;
  over?.classList.remove('over');
  over = el;
  over?.classList.add('over');
 };
 const home = { x: event.clientX, level: chainPlace(task).level };
 let level = null;    // Bewegung zur Seite auf der Karte unter dem Zeiger (dropLevel)
 let lastCard = srcCardEl;
 let gap = null;      // Lücke zwischen den Karten (dropGap)
 // Vorschau auf einer Karte: { cardEl, key, list } (list = Vorschau-Liste, die echte ist ausgeblendet)
 let preview = null;
 const clearPreview = () => {
  if (!preview) return;
  preview.list.remove();
  preview.cardEl.querySelector('.tlist.simhide')?.classList.remove('simhide');
  preview = null;
 };
 // Zeigt die Vorschau für target auf cardEl. false = keine Vorschau möglich (dann die Linie zeigen).
 const showPreview = (cardEl, t) => {
  if (preview && preview.cardEl === cardEl && preview.key === t.key) return true;
  const real = cardEl.querySelector('.tlist:not(.dropsim)');
  if (!real || cardEl.classList.contains('cclosed')) return false;
  const list = dropPreview(id, t, cardEl.style.getPropertyValue('--c') || color, state.view === 'jetzt');
  if (!list) return false;
  if (preview && preview.cardEl === cardEl && preview.list.innerHTML === list.innerHTML) { preview.key = t.key; return true; }
  clearPreview();
  real.classList.add('simhide');
  real.after(list);
  preview = { cardEl, key: t.key, list };
  return true;
 };
 startDrag(event, {
  source: item,
  mode: 'ghost',
  ghost: dragTag(shownTitle(task), color),
  color,
  bodyClass: 'treedrag',
  scrollX: () => colsAt(event.clientY),
  edgeX: TODO_EDGE,
  pageMs: TODO_PAGE_MS,
  move(d) {
   const { y } = d;
   const x = heldInCard(lastCard, d.x, y);
   gap ||= dropGap(d, {
    height: alone ? srcCardEl.offsetHeight : Math.max(48, item.offsetHeight + 14),
    important: alone ? hasImportant(srcCard) : !!task.important,
    hide: alone ? srcCardEl : null,
    name: alone ? cardSortName(srcCard) : shownTitle(task)
   });
   const under = document.elementFromPoint(x, y);
   const zone = dropZoneAt(under, y);
   // In einer Liste zählt die Lage der Karten ohne Gleit-Animation, und ihr Rand gehört schon zum Zwischenraum
   const cardEl = zone ? cardInZoneAt(zone, y, gap.hidden) : under && under.closest('#acc .tc:not(.hc)');
   if (cardEl) {
    gap.idle();
    setOver(null);
    document.body.classList.remove('dnd');
    lastCard = cardEl;
    const cardId = cardEl.dataset.id;
    // Steht schon eine Vorschau auf dieser Karte, zählen deren Zeilen (die echte Liste ist ausgeblendet)
    const list = preview && preview.cardEl === cardEl ? preview.list : cardEl.querySelector('.tlist');
    const items = list ? [...list.querySelectorAll('.titem:not(.mirror):not(.dropph)')].filter(el => el !== item) : [];  // nicht neben einen Spiegel
    level = dropLevel(level, cardId, d.x, cardId === srcCard.id ? home : null);
    const placeholder = preview && preview.cardEl === cardEl ? preview.list.querySelector('.dropph') : null;
    const phBox = placeholder && placeholder.getBoundingClientRect();
    target = todoDropAt(id, cardId, items, phBox, level, target, y);
    // Vorschau = die Karte so, wie sie nach dem Loslassen aussähe, mit dem To-Do als blasser Zeile
    // samt seinen Verbindungslinien (dropPreview). Nur wenn das nicht geht (würde sich selbst blockieren,
    // zugeklappte Karte), die farbige Linie.
    if (showPreview(cardEl, target)) d.hideLine();
    else {
     clearPreview();
     const cardBox = cardEl.getBoundingClientRect();
     const ref = target.refId && cardEl.querySelector(`.tlist .titem:not(.mirror)[data-id="${CSS.escape(target.refId)}"]`);
     if (!ref) {
      const listBox = (cardEl.querySelector('.tlist') || cardEl).getBoundingClientRect();
      d.showLine(cardBox.left + 10, cardBox.width - 20, listBox.top);
     } else {
      const { side, art } = target;
      const refBox = ref.getBoundingClientRect();
      // in einem eingerückten Zweig beginnt die Linie auf dessen Höhe
      const depth = +(ref.style.getPropertyValue('--d') || 0);
      const left = cardBox.left + 10 + depth * 22 + (art ? CHAIN_INDENT : 0);
      const lineY = side === 'before' ? refBox.top : refBox.bottom;
      d.showLine(left, cardBox.right - 10 - left, lineY, !!art);
     }
    }
   } else {
    // Zwischen die Karten (Lücke), auf einen Kategorie-Knopf oder eine Bereich-Leiste
    level = null;
    lastCard = null;
    clearPreview();
    d.hideLine();
    document.body.classList.toggle('dnd', !!zone);
    setOver(gap.place(zone, y) ? null : zone);
    target = zone ? { zone } : null;
   }
  },
  end() {
   document.body.classList.remove('dnd');
   setOver(null);
   gap?.remove();
   clearPreview();
  },
  drop() {
   if (!target) return;
   const before = snapshot();
   if (target.cardId) {
    if (target.cardId === srcCard.id && sortOf(srcCard)) { sortHint(sortOf(srcCard)); return; }
    const placed = placeTodo(id, target.cardId, target.kind, target.ref);
    if (placed === 'cycle') { state = JSON.parse(before); toast('Geht nicht: Das würde sich selbst blockieren.'); return; }
    if (!placed || snapshot() === before) return;
    undoSnapshot = before;
    save();
    render();
    const ref = getTask(target.refId);
    toast(target.art === 'zweig' ? 'Als neuer Zweig einsortiert.'
     : target.art === 'kette' && ref ? `In der Kette ${target.side === 'before' ? 'vor' : 'nach'} „${esc(shownTitle(ref))}“.`
     : target.cardId === srcCard.id ? 'Parallel einsortiert.' : `„${esc(task.t)}“ steht jetzt parallel auf einer anderen Karte.`, true);
    return;
   }
   const drop = target.zone.dataset;
   const area = drop.drop === 'cat' ? eingangOf(getBereich(drop.cat)) : drop.area;
   const bl = drop.bl === undefined ? undefined : drop.bl === '1';
   // Reihenfolge genau so, wie die Lücke es gezeigt hat (die Karte des To-Dos bleibt mitgezählt, wenn sie bleibt)
   const order = drop.bl !== undefined ? dropOrder(gap, target.zone, id, gap.hidden) : null;
   if (alone) {
    // Die Karte selbst zieht um (gleiche Karte, nur anderer Platz)
    if (!order) moveToPlace(srcCard.id, { cat: drop.cat, area });
    else if (sameOrder(target.zone, order, id, srcCard.id)) sortHint(drop.sort);
    else dropCard(srcCard.id, { cat: drop.cat, area, bl, sec: drop.sec || '' }, order.map(x => x === id ? srcCard.id : x));
    return;
   }
   const card = todoToNewCard(id, { cat: drop.cat, area, bl }, order);
   // Wiederholt oder getimt: in Zeitnah oder Backlog gezogen bleibt es dort, in seinen Abschnitt gezogen wird es einsortiert
   if (card && order && (isRepeating(task) || hasDue(task))) { if (drop.sec) delete task.frei; else task.frei = true; }
   undoSnapshot = before;
   save();
   render();
   toast(`„${esc(task.t)}“ ist jetzt eine eigene Karte.`, true);
  }
 });
}

// 6) Gezogen wird, wo man anfasst, ohne Griffe.
//    Maus: drücken und bewegen. Finger: kurz halten (HOLD_MS), dann ziehen; wer gleich wischt, scrollt normal.
//    Knöpfe, Schalter, Häkchen und Eingabefelder starten kein Ziehen, Weblinks im Text schon. Doppeltipp auf den Text bearbeitet ihn.
// .titem.mirror = gespiegeltes To-Do, wird nicht gezogen (das Original schon).
// Im Tagesplan zieht man am Spiegel die ganze Karte (dort wird nie ein einzelnes To-Do gezogen).
const NO_DRAG = 'button, input, select, textarea, summary, a:not(.weblink), label, .colnew, details.chain, .tinput, .eline, .tc:not(.hc) .titem.mirror';
document.addEventListener('touchmove', event => { if (touchDragging) event.preventDefault(); }, { passive: false });
// Was würde hier gezogen? Gibt [Funktion, Element] zurück oder null.
function dragTargetAt(target) {
 if (!target.closest || target.closest(NO_DRAG)) return null;
 // To-Do auf einer Themenkarte im Fokusmodus (js/app/16-fokus.js)
 const fokusZeile = target.closest('#fokus .fkzeile');
 if (fokusZeile) return [dragFokusZeile, fokusZeile];
 if (!target.closest('#acc')) return null;
 // Punkt einer Abhak-Liste (vor dem To-Do prüfen, sonst würde das ganze To-Do gezogen)
 const listRow = target.closest('.llist .litem');
 if (listRow) return [dragListItem, listRow];
 // To-Do auf einer Karte (nicht in „Heute“, dort wird die ganze Karte gezogen)
 const todoItem = target.closest('.tc:not(.hc) .titem');
 if (todoItem && !todoItem.classList.contains('editing')) return [dragTodo, todoItem];
 const dayCard = target.closest('#daylist .card, #daylist .rnext, #daylist .dhead');
 if (dayCard) return [dragDayCard, dayCard];
 const card = target.closest(LIST_ITEMS);
 if (card) return [dragCard, card];
 const head = target.closest('.colhead');
 if (head && head.querySelector('.colgrip')) return [dragColumn, head.querySelector('.colgrip')];
 return null;
}
function startDragAtPointer(event) {
 if (event.button > 0 || !$('#modal').hidden) return;
 // Wird gerade ein Text bearbeitet: nicht ziehen. Auch nicht gleich speichern und schließen, damit man mit
 // offener Bearbeitung scrollen kann. Erst ein Tipp woanders hin (der Browser nimmt dem Feld dann den Fokus)
 // oder die Zurück-Taste beendet die Bearbeitung.
 if (document.activeElement && document.activeElement.classList.contains('tinput') && !document.activeElement.classList.contains('linput') && event.target !== document.activeElement) {
  return;
 }
 const found = dragTargetAt(event.target);
 if (!found) return;
 const [dragHere, element] = found;
 if (event.pointerType === 'mouse') {
  event.preventDefault();   // keine Textauswahl beim Ziehen; der Klick kommt trotzdem an
  dragHere(event, element);
  return;
 }
 // Finger oder Stift: erst nach kurzem Halten (anheben, aufräumen und „kein Klick danach“ macht startDrag)
 const startX = event.clientX;
 const startY = event.clientY;
 const stop = () => {
  clearTimeout(timer);
  removeEventListener('pointermove', onMove);
  removeEventListener('pointerup', stop);
  removeEventListener('pointercancel', stop);
 };
 const onMove = moveEvent => {
  if (Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) > HOLD_SLOP) stop();
 };
 const timer = setTimeout(() => {
  stop();
  try { navigator.vibrate?.(12); } catch (e) {}
  // Langes Drücken macht nur noch eins: anheben und ziehen. Verschieben und Abhängigkeiten: Doppeltipp
  // auf den Text → ⋯ (itemOverlay).
  noSelectUntil = Date.now() + 1500;
  dragHere(event, element);
 }, HOLD_MS);
 addEventListener('pointermove', onMove);
 addEventListener('pointerup', stop);
 addEventListener('pointercancel', stop);
}
// Langes Drücken soll auf dem Handy kein Kontextmenü öffnen
document.addEventListener('contextmenu', event => { if (touchDragging) event.preventDefault(); });
