// Meine Power-Liste, Teil 13: Ereignisse: alle Klicks (data-act), Tippen, Tasten, Rechtsklick und Doppelklick.
// Alle Teile teilen sich einen Namensraum; die Reihenfolge steht in index.html (siehe DEVELOPING.md).
/* ---------- Verteilerstelle für Finger, Maus und Tasten ----------
   Jede Berührung (pointerdown: Finger, Maus oder Stift runter) und jeder Tastendruck (keydown) kommt hier an und
   wird an die Stellen unten weitergereicht, in genau dieser Reihenfolge. Jede Stelle prüft zuerst selbst, ob es
   sie betrifft (meist: worauf getippt wurde, in welchem Feld getippt wird), und hört sonst gleich wieder auf.
   - vorher: läuft, bevor das angetippte Element selbst reagiert (Capture-Phase)
   - danach: läuft, nachdem das Element reagiert hat (Bubble-Phase)
   - ganz vorher (nur Tasten): noch vor „vorher“, damit es vor den Enter-Regeln der einzelnen Felder drankommt
   Ruft eine Stelle event.stopImmediatePropagation() auf, werden die folgenden derselben Liste nicht mehr gefragt.
   Neue Geste oder Taste: eine Funktion schreiben und hier in die passende Liste eintragen, statt selbst
   document.addEventListener('pointerdown' | 'keydown', …) aufzurufen. Klicks auf Knöpfe laufen getrennt über
   data-act (weiter unten in dieser Datei). Kurzzeitige Empfänger, die nur während eines Popups oder beim Ziehen
   gelten, melden sich weiter selbst an und wieder ab (modal, startDrag). */
const VERTEILER = {
 pointerdown: {
  vorher: [
   rememberPointerDown,   // 06: Finger bzw. Maustaste ist unten (Eingaben klappen erst nach dem Loslassen zu)
   closeMenuOnOutsideTap, // 06: Tippen außerhalb eines kleinen Menüs schließt es
   holdBereichHead,       // 06: Finger: Bereichskopf lange drücken = anheben (ziehen oder „Bereich bearbeiten“)
   rememberTappedColumn,  // 06: Handy: angetippte Spalte merken (Ziel der Schnelleingabe)
   rememberNoteSelection, // 13: Notiz: Langtipp markiert Text, danach bearbeitet erst der nächste Tipp
   rememberCirclePress,   // 13: Finger: Kreis lange drücken tut nichts (hakt beim Loslassen nicht ab)
  ],
  danach: [
   keepFocusOnFieldButtons, // 06: Knöpfe an Eingabefeldern (Haken, „+“, Menüs) nehmen dem Feld nicht den Fokus
   dragPreRowGrip,          // 09: Popup „Neues To-Do“: Vorher-Zeile am Griff ziehen
   dragBereichWithMouse,    // 09: Maus: Bereichskopf ziehen = Reihenfolge der Bereiche
   startDragAtPointer,      // 09: Ziehen beginnen, wo man anfasst (Maus sofort, Finger nach kurzem Halten)
  ]
 },
 keydown: {
  ganzVorher: [
   noteViewKeys,      // 13: Notiz als Text gezeigt: Enter bearbeitet
   shiftEnterAsTheme, // 07: Umschalt+Enter in einem Eingabefeld = als Themenkarte eintragen
  ],
  vorher: [
   fieldListItemKeys, // 05: Feld „+ Punkt“ einer Liste: Enter fügt hinzu, Escape beendet
   menuKeys,          // 06: Offenes kleines Menü: Escape schließt, Pfeiltasten wählen
   colNewInputKeys,   // 06: Feld am Spaltenende: Enter trägt ein, Escape leert
   dayNewInputKeys,   // 07: Feld unter einer Tagesspalte: Enter trägt ein, Escape leert
   headInputKeys,     // 10: Offenes Feld im leeren Kartenkopf: Enter übernimmt, Escape leert
  ],
  danach: [
   quickInputKeys,   // 06: Schnelleingabe unten: Enter trägt ein, Escape schließt
   fabInputKeys,     // 06: Felder am runden „+“-Knopf: Enter trägt ein, Escape schließt
   dayCardGripKeys,  // 09: Tagesplan: Karte mit Pfeiltasten verschieben
   columnGripKeys,   // 09: Spaltenkopf: Spalte mit Pfeil links/rechts verschieben
   bereichOrderKeys, // 09: Alt+Pfeil hoch/runter auf einem Bereichskopf = Reihenfolge der Bereiche
   titleKeys,        // 13: Tastatur auf Titeln und Kategorie-Knöpfen: Enter bearbeitet, Pfeile wechseln die Kategorie
   shortcutKeys,     // 13: Tastenkürzel (Strg+Z, N, / …)
  ]
 }
};
// Gibt einen Empfänger zurück, der die Stellen der Reihe nach fragt. Ein Fehler in einer Stelle hält die übrigen
// nicht auf (wie bei getrennten Empfängern).
function dispatchTo(handlers) {
 return event => {
  let stopped = false;
  const stopImmediate = event.stopImmediatePropagation;
  event.stopImmediatePropagation = function () { stopped = true; stopImmediate.call(this); };
  for (const handler of handlers) {
   if (stopped) break;
   try { handler(event); } catch (error) { setTimeout(() => { throw error; }); }
  }
 };
}
['pointerdown', 'keydown'].forEach(type => {
 const lists = VERTEILER[type];
 if (lists.ganzVorher) window.addEventListener(type, dispatchTo(lists.ganzVorher), true);
 document.addEventListener(type, dispatchTo(lists.vorher), true);
 document.addEventListener(type, dispatchTo(lists.danach));
});

// Kreis (Abhaken, auch Listenpunkte und Fokusmodus) mit dem Finger lange gedrückt: Loslassen hakt nicht ab. Abhaken ist
// nur der kurze Tipp, den Fokus starten die Play-Knöpfe.
const CIRCLES = '.check, .lcheck, .fkcheck, .fkrund, .fklpunkt';
let circlePress = null;  // { circle, at } seit dem Aufsetzen des Fingers
function rememberCirclePress(event) {
 const circle = event.pointerType !== 'mouse' && event.target.closest && event.target.closest(CIRCLES);
 circlePress = circle ? { circle, at: Date.now() } : null;
}
document.addEventListener('click', event => {
 const press = circlePress;
 circlePress = null;
 if (!press || Date.now() - press.at < LONG_PRESS_MS || event.target.closest?.(CIRCLES) !== press.circle) return;
 event.preventDefault();
 event.stopImmediatePropagation();
}, true);

// Weblink im Text (linkText): einmal tippen öffnet ihn, Doppeltipp bearbeitet den Text wie überall. Darum wartet das
// Öffnen kurz auf einen zweiten Tipp (HEAD_TAP_MS). Wo sich der Text nicht bearbeiten lässt (z. B. Listenpunkte im Fokus),
// geht der Link sofort auf. Mit Strg, Umschalt oder ⌘ ebenso. Direkt nach dem Ziehen oder langen Drücken öffnet nichts.
const LINK_EDITABLE = '[data-act=rename], [data-act=lren], [data-act=hren], [data-act=dren], [data-fk=text], .noteview';
let linkTap = null;  // { place, timer } nach dem ersten Tipp auf einen Link
const openLink = url => window.open(url, '_blank', 'noopener,noreferrer');
document.addEventListener('click', event => {
 const link = tappedEl(event).closest?.('a.weblink');
 if (!link) return;
 if (Date.now() < ignoreClicksUntil) { event.preventDefault(); event.stopImmediatePropagation(); return; }
 const place = link.closest(LINK_EDITABLE) || link.getRootNode().host;
 if (!place || event.ctrlKey || event.metaKey || event.shiftKey) { event.stopImmediatePropagation(); return; }
 event.preventDefault();
 const second = linkTap && linkTap.place === place;
 clearTimeout(linkTap?.timer);
 linkTap = null;
 if (second) {
  if (place.matches('.noteview')) { event.stopImmediatePropagation(); editNote(place); }
  return;  // sonst bearbeitet der gewöhnliche Doppeltipp (secondTap)
 }
 const url = link.href;
 linkTap = { place, timer: setTimeout(() => { linkTap = null; lastTap = { key: '', at: 0 }; openLink(url); }, HEAD_TAP_MS) };
 if (place.matches('.noteview')) event.stopImmediatePropagation();
}, true);
// Notiz als Text (noteFieldHtml): Tipp neben einen Link oder Doppeltipp auf ihn öffnet das Textfeld. Der Cursor steht, wo
// getippt wurde. at = Zeichen im Text, ohne at am Ende.
function editNote(view, at) {
 const field = view.parentElement.querySelector('textarea');
 const top = view.scrollTop;
 view.parentElement.classList.remove('shown');
 if (field.matches('.fknotiz')) fitFokusNote();
 field.focus();
 field.setSelectionRange(at ?? field.value.length, at ?? field.value.length);
 if (at !== undefined) field.scrollTop = top;
}
// Welches Zeichen der Notiz unter dem Finger liegt. Unbekannt, wenn Adressen gekürzt dastehen.
function noteCharAt(view, event) {
 const box = view.box;
 if (box.textContent !== view.parentElement.querySelector('textarea').value) return undefined;
 const x = event.clientX, y = event.clientY;
 const pos = document.caretPositionFromPoint?.(x, y, { shadowRoots: [view.shadowRoot] });
 const range = !pos && document.caretRangeFromPoint?.(x, y);
 const [node, offset] = pos ? [pos.offsetNode, pos.offset] : range ? [range.startContainer, range.startOffset] : [];
 if (!node || !box.contains(node)) return undefined;
 const before = document.createRange();
 before.setStart(box, 0);
 before.setEnd(node, offset);
 return before.toString().length;
}
// Langtipp auf die Notiz markiert Text zum Kopieren. Weder das Loslassen noch der Tipp, der die Markierung aufhebt, bearbeitet.
// Eine Auswahl im Shadow DOM verrät Chrome nur dem Shadow Root, Safari über getComposedRanges, Firefox wie sonst auch.
function noteSelected(view) {
 const root = view.shadowRoot;
 const sel = root.getSelection?.() || getSelection();
 const range = !root.getSelection && sel.getComposedRanges?.({ shadowRoots: [root] })[0];
 if (range) return !range.collapsed && root.contains(range.startContainer);
 return !sel.isCollapsed && root.contains(sel.anchorNode);
}
let noteWasSelected = false;
let notePressAt = 0;  // Finger seit wann auf der Notiz, 0 = Maus
function rememberNoteSelection(event) {
 const view = event.target.closest?.('.noteview');
 noteWasSelected = !!view && noteSelected(view);
 notePressAt = view && event.pointerType !== 'mouse' ? Date.now() : 0;
}
document.addEventListener('click', event => {
 const view = event.target.closest?.('.noteview');
 if (!view || tappedEl(event).closest('a') || notizLateTap) return;
 const held = notePressAt && Date.now() - notePressAt >= LONG_PRESS_MS;
 notePressAt = 0;
 if (held || noteWasSelected || noteSelected(view)) return;
 editNote(view, noteCharAt(view, event));
}, true);
// Fertig geschrieben: wieder als Text zeigen. Erst nach einem Moment, damit nichts unter dem Finger wegrutscht.
document.addEventListener('focusout', event => {
 const field = event.target;
 const box = field.matches?.('.notebox > textarea') && field.parentElement;
 if (box) setTimeout(() => { if (document.activeElement !== field) showNoteLinks(box, field.value); }, 300);
});
function showNoteLinks(box, text) {
 box.querySelector('.noteview').setHtml(linkText(text, !!box.closest('.npanel')));
 box.classList.toggle('shown', noteAsText(text, box.querySelector('textarea').className));
}
function noteViewKeys(event) {
 if (event.key !== 'Enter' || !tappedEl(event).matches?.('.noteview')) return;
 event.preventDefault();
 event.stopImmediatePropagation();
 editNote(event.target);
}

/* ---------- Ereignisse ---------- */
// Im Popup: Art „Neues Ziel“/„Unter-To-Do“ gewechselt → anderer Platzhalter im Titelfeld.
// Bereich gewählt → passende Kategorien anzeigen. Ergebnis landet im Feld name="place".
document.addEventListener('change', event => {
 const field = event.target;
 if (field.matches && field.matches('#modal [name=what]')) {
  const titleField = $('#modal [name=text]');
  if (titleField) titleField.placeholder = field.value === 'goal' ? 'Was willst du erreichen? z. B. Neue Kund*innen gewinnen' : 'Was ist zu tun?';
  return;
 }
 if (!field.matches || !field.matches('[data-pick]')) return;
 const picker = field.closest('.pick');
 const bereichSelect = picker.querySelector('[data-pick=cat]');
 const kategorieSelect = picker.querySelector('[data-pick=kat]');
 if (field === bereichSelect) {
  kategorieSelect.innerHTML = kategorieOptionsHtml(bereichSelect.value, '');
  picker.querySelector('.pkat').hidden = !kategorieSelect.options.length;
 }
 picker.querySelector('[name=place]').value = bereichSelect.value + '|' + (kategorieSelect.options.length ? kategorieSelect.value : '');
});
// Auf-/Zuklappen merken: Ziel-Ketten auf Karten und Backlog-Kästen
document.addEventListener('toggle', event => {
 const details = event.target;
 if (!details.matches) return;
 if (details.matches('details.chain')) {
  if (details.open) openChains.add(details.dataset.id);
  else openChains.delete(details.dataset.id);
 }
 if (details.matches('details.blsec')) {
  if (details.open) openBacklogs.add(details.dataset.k);
  else openBacklogs.delete(details.dataset.k);
 }
 // Die Spalte ist jetzt länger oder kürzer
 if (details.closest('.cat .col')) { pinColumnFields(); clearFabFromFields(); }
}, true);
// Planungsschalter geklickt
// Mehrere Tage im Planungszeitraum: erst die Tagesschalter aufklappen. day = gewählter Tag aus diesem Menü.
// Wiederholtes To-Do an einem einzelnen Tag nach heute ein- oder ausschalten (Tagesauswahl). Alle anderen Tage und die
// Wiederholung selbst bleiben, wie sie sind.
function toggleRepeatDay(task, day) {
 undoSnapshot = snapshot();
 const on = !isRepeatOn(task, day);
 setRepeatDay(task, day, on);
 save();
 render(true);  // Tagesauswahl bleibt offen
 toast(on ? `${dayLabel(day)} eingeplant. Die Wiederholung bleibt, wie sie ist.` : `${dayLabel(day)} ausgelassen. Danach geht es weiter wie eingestellt.`, true, !on);  // beim Ausschalten auch am Handy, dort steht es sonst nirgends mehr
}
function toggleToday(id, button, day) {
 const task = getTask(id);
 if (!task || inBibliothek(task)) return;
 if (day === undefined && planWindow().length > 1 && button && button.isConnected) { openDayPicker(button, id); return; }
 if (day !== undefined && day > todayKey() && isRepeating(task)) { toggleRepeatDay(task, day); return; }
 const keepPicker = day !== undefined && isRepeating(task);
 const wasInBacklog = !!(cardOf(task) || task).backlog;
 const on = day === undefined ? !task.today : !(task.today && shownDayOf(task) === day);
 // Abgehakt und wartet auf den nächsten Tag: für heute eingeplant ist es heute zusätzlich dran (wieder offen),
 // wieder herausgenommen wartet es wieder abgehakt
 const forToday = (on ? day || planDefaultDay() : shownDayOf(task)) <= todayKey();
 if (forToday && (on ? canReopenRepeatToday(task) : wasReopenedToday(task))) setRepeatOpenToday(task, on);
 if (on && forToday && isRepeating(task)) keepLaterDay(task);
 const count = setToday(id, on, day);
 if (count > 0 && task.today) {
  toast(`Mit ${count} To-Do${pluralS(count)} davor im Tagesplan.` + (wasInBacklog ? ` Aus dem Backlog${wideNarrow(' nach Zeitnah', '')} geholt.` : ''));
 } else if (wasInBacklog && task.today) {
  toast(`Im Tagesplan und aus dem Backlog${wideNarrow(' nach Zeitnah', '')} geholt.`);
 }
 save();
 // Im Tab „Heute“ gleitet die Karte erst sanft hinaus
 if (state.view === 'heute' && !task.today) {
  const cardEl = button?.closest('.card');
  if (cardEl && state.anim) {
   cardEl.classList.add('leaving');
   setTimeout(() => render(keepPicker), 280);
   return;
  }
 }
 render(keepPicker);
}
// Tagesschalter. Der Schalter faltet sich nach links zu einem Schalter pro Tag des Planungszeitraums auf.
// Antippen eines Tages plant das To-Do dort ein (oder nimmt es, wenn es dort schon steht, wieder heraus) und faltet
// alles wieder zu dem einen Schalter zusammen. Tippen daneben schließt, ohne etwas zu ändern.
// Ein wiederholtes To-Do kann an mehreren Tagen stehen. Dort ist jeder Tag ein eigener Schalter, und die Auswahl bleibt
// offen (.dkeep, syncDayPicker), damit man es an einem Tag aus- und an einem anderen einschalten kann.
// ownDay = Tag der kommenden Wiederholung, an deren Schalter getippt wurde.
const dayPicked = (task, key) => isRepeating(task) ? isRepeatOn(task, key) : !!task.today && shownDayOf(task) === key;
const dayPickLabel = (key, on, many) => `${dayLabel(key)}${on ? ` (${many ? 'an' : 'ausgewählt'}, nochmal tippen = herausnehmen)` : ''}`;
function syncDayPicker(id) {
 const task = getTask(id);
 document.querySelectorAll('.ctxmenu .dkeep').forEach(pick => {
  if (!task || pick.dataset.id !== id) return;
  const on = dayPicked(task, pick.dataset.day);
  pick.setAttribute('aria-checked', on);
  pick.setAttribute('aria-label', dayPickLabel(pick.dataset.day, on, true));
 });
}
function openDayPicker(button, id, ownDay = '') {
 const task = getTask(id);
 if (!task) return;
 const many = isRepeating(task);
 const html = planWindow().map(key => {
  const date = dateOfKey(key);
  const on = dayPicked(task, key);
  return `<button role="${many ? 'menuitemcheckbox' : 'menuitemradio'}" class="dpick${many ? ' dkeep' : ''}" data-act="todayday" data-id="${id}" data-day="${key}" aria-checked="${on}"`
   + ` aria-label="${esc(dayPickLabel(key, on, many))}">`
   + `<b>${esc(dayLabel(key, true))}</b><small>${date.getDate()}.${date.getMonth() + 1}.</small><i></i></button>`;
 }).join('');
 openPopMenu(button, html, `${task.t}: Tag wählen`);
 const menu = document.querySelector('.ctxmenu');
 if (!menu) return;
 menu.classList.add('daypick');
 const color = button.closest('[style*="--c"]')?.style.getPropertyValue('--c');
 if (color) menu.style.setProperty('--c', color);
 // Rechts bündig mit dem Schalter, auf seiner Höhe; wächst nach links aus ihm heraus
 const r = button.getBoundingClientRect();
 menu.style.left = Math.max(8, Math.min(r.right + 6 - menu.offsetWidth, innerWidth - menu.offsetWidth - 8)) + 'px';
 menu.style.top = Math.max(8, Math.min(r.top + r.height / 2 - menu.offsetHeight / 2, innerHeight - menu.offsetHeight - 8)) + 'px';
 menu.style.transformOrigin = `${r.left + r.width / 2 - parseFloat(menu.style.left)}px 50%`;
 ((ownDay && menu.querySelector(`[data-day="${ownDay}"]`)) || menu.querySelector('[aria-checked=true]') || menu.querySelector('button'))?.focus({ preventScroll: true });
}
// Ansicht wechseln: 'baum' (Übersicht, Alles), 'jetzt' (Übersicht, Nur Startklares), 'heute' (Tagesplan).
// „Nur Startklares“ zeigt immer nur die startklaren To-Dos, alle aufgeklappten Ketten gehen zu.
function setView(view) {
 state.view = view;
 if (view === 'jetzt') foldOpen.clear();
 save();
 render();
}
// Filter der Übersicht (Zeile unter dem Bereichskopf, Taste S). Gemerkt in state.machbar.
function setFilter(view) {
 state.machbar = view === 'jetzt';
 setView(view);
}
// Schalter „Planen“ an/aus 
function setPlanen(on) {
 state.planen = on;
 save();
 render();
 document.querySelector('.mswitch.planen')?.focus();
}
/* Desktop: Mehrere Bereiche können gleichzeitig offen sein. state.openCat ist der „erste“ offene Bereich
   (zuletzt geöffnet; seine Spalten haben id="cols"), state.openMore die übrigen offenen (nur auf diesem Gerät,
   LOCAL_ONLY in store.js). Am Handy zählt nur state.openCat, dort ist immer höchstens ein Bereich offen. */
function openBereichIds() {
 const ids = state.openCat === null ? [] : [state.openCat];
 if (!isNarrow()) (state.openMore || []).forEach(id => { if (!ids.includes(id)) ids.push(id); });
 const visible = visibleBereiche().map(b => b.id);
 return ids.filter(id => visible.includes(id));
}
function setOpenMore(list) {
 const more = [...new Set(list)].filter(id => id !== state.openCat && id !== null && id !== undefined);
 if (more.length) state.openMore = more;
 else delete state.openMore;
}
// Macht einen offenen Bereich zum ersten (z. B. Klick auf einen Kategorie-Knopf in einem anderen offenen Bereich)
function makePrimaryBereich(bereichId) {
 if (state.openCat === bereichId) return false;
 const more = (state.openMore || []).filter(id => id !== bereichId);
 if (state.openCat !== null) more.unshift(state.openCat);
 state.openCat = bereichId;
 setOpenMore(more);
 return true;
}
// Bereich auf-/zuklappen
function toggleBereich(bereichId) {
 if (!isNarrow()) {
  // Desktop: Aufklappen schließt keinen anderen Bereich, Zuklappen nur diesen einen
  deskTarget = null;
  $('#acc').style.minHeight = '';
  if (openBereichIds().includes(bereichId)) {
   const more = (state.openMore || []).filter(id => id !== bereichId && id !== state.openCat);
   if (state.openCat === bereichId) { state.openCat = more.length ? more.shift() : null; currentColumn = 0; }
   setOpenMore(more);
  } else {
   makePrimaryBereich(bereichId);
   currentColumn = 0;
  }
  save();
  render();
  // Der geöffnete Bereich rastet oben an der Kopfleiste ein
  if (state.openCat === bereichId) deskScrollBereichToTop(bereichId);
  else deskShowBereicheAfterClose(bereichId);
  return;
 }
 state.openCat = state.openCat === bereichId ? null : bereichId;
 currentColumn = 0;
 save();
 render();
 if (state.openCat !== null) document.querySelector('.cat.open')?.scrollIntoView({ block: 'nearest', behavior: state.anim ? 'smooth' : 'auto' });
}
// Desktop: Der Kopf des eben geöffneten Bereichs steht wie am Handy direkt unter der App-Kopfzeile (8px Abstand).
// Er rutscht so nicht unter die feste Kopfzeile. Reicht die Seite nach unten nicht, kommt unten Platz dazu.
function deskScrollBereichToTop(bereichId) {
 const el = document.querySelector(`#acc .cat.open[data-cat="${CSS.escape(bereichId)}"]`);
 if (!el) return;
 const bar = document.querySelector('.wrap>.switch');
 const barBottom = bar && getComputedStyle(bar).position === 'fixed' ? bar.getBoundingClientRect().bottom : 0;
 const y = Math.max(0, el.getBoundingClientRect().top + scrollY - barBottom - 8);
 const acc = $('#acc');
 acc.style.minHeight = '';
 const missing = y + innerHeight - document.documentElement.scrollHeight;
 if (missing > 0) acc.style.minHeight = (acc.offsetHeight + missing) + 'px';
 scrollTo({ top: y, behavior: state.anim ? 'smooth' : 'auto' });
}
// Desktop: Nach dem Zuklappen sind möglichst alle Bereiche zu sehen. Der leere Platz unten, der den Bereich beim
// Aufklappen oben gehalten hat, fällt weg, dadurch rücken die Leisten von oben wieder ins Bild. Ist kein Bereich
// mehr offen, geht es ganz nach oben, außer die eben zugeklappte Leiste wäre dann nicht zu sehen (sehr viele Bereiche).
function deskShowBereicheAfterClose(bereichId) {
 $('#acc').style.minHeight = '';
 const bar = document.querySelector(`#acc>.catbar[data-cat="${CSS.escape(bereichId)}"]`);
 if (!openBereichIds().length && bar && bar.getBoundingClientRect().bottom + scrollY <= innerHeight) scrollTo({ top: 0, behavior: 'instant' });
 rememberScrollAnchor();
}
// Tipp auf den Kopf des offenen Bereichs. Einmal = zuklappen (nach kurzer Wartezeit), zweimal = bearbeiten.
let headTapTimer = null;
// Gilt auch für die Leiste eines zugeklappten Bereichs: einmal = aufklappen, zweimal = bearbeiten.
// Ein Tipp direkt auf den Pfeil klappt sofort (arrowTap), ohne auf einen zweiten Tipp zu warten.
let headTapKey = '';
function headTap(bereichId) {
 const key = String(bereichId);
 if (headTapTimer && headTapKey === key) {
  clearTimeout(headTapTimer);
  headTapTimer = null;
  if (getBereich(bereichId)) startBereichRename(bereichId, true);
  else toggleBereich(bereichId);
  return;
 }
 clearTimeout(headTapTimer);
 headTapKey = key;
 const wasOpen = openBereichIds().includes(bereichId);
 headTapTimer = setTimeout(() => {
  headTapTimer = null;
  if (openBereichIds().includes(bereichId) === wasOpen) { toggleBereich(bereichId); }
 }, HEAD_TAP_MS);
}
function arrowTap(bereichId) {
 clearTimeout(headTapTimer);
 headTapTimer = null;
 toggleBereich(bereichId);
}
const HEAD_TAP_MS = 320;
// Gesten, überall gleich: Doppeltipp (Doppelklick) auf einen Text = bearbeiten. Einmal tippen wirkt nur auf sichtbare
// Knöpfe, Felder und Menüpunkte, auf dem Text eines To-Dos zeigt es die „+“-Linien (tapTodoText) und die Notiz, auf dem Kopf einer Themenkarte am Handy deren Notiz (tapCardHead). Lange drücken = anheben und ziehen, auf Pfeil-Knöpfen die Übersicht aller Spalten.
// secondTap: true beim zweiten Antippen desselben Textes (To-Do, Listenpunkt, Kopf …) kurz hintereinander.
const DOUBLE_TAP_MS = 450;
let lastTap = { key: '', at: 0 };
function secondTap(el) {
 const key = `${el.dataset.act}:${el.dataset.id}:${el.dataset.i || ''}`;
 const now = Date.now();
 const again = lastTap.key === key && now - lastTap.at < DOUBLE_TAP_MS;
 lastTap = again ? { key: '', at: 0 } : { key, at: now };
 return again;
}
// Alle Klicks laufen hier zusammen. Jeder Knopf im HTML trägt data-act="…" (und meist data-id),
// hier steht, was dann passiert. Neuer Knopf = data-act im HTML setzen + hier ein neues case.
document.addEventListener('click', event => {
 if (!$('#modal').hidden || Date.now() < ignoreClicksUntil) return;
 if (event.target.closest('details.chain')) return;
 const viewButton = event.target.closest('[data-view]');
 if (viewButton) {
  // Oben Übersicht / Heute. „Übersicht“ öffnet sich mit dem zuletzt gewählten Filter (state.machbar).
  // Der Filter unter dem Bereichskopf schaltet zwischen Alles ('baum') und Nur Startklares ('jetzt').
  const wanted = viewButton.dataset.view;
  if (viewButton.closest('.mfilter')) setFilter(wanted === 'jetzt' ? 'jetzt' : 'baum');
  else setView(wanted === 'heute' ? 'heute' : (state.machbar ? 'jetzt' : 'baum'));
  return;
 }
 const button = event.target.closest('[data-act]');
 // Ein Tipp irgendwo auf den Kopf des offenen Bereichs (Name, Pfeil, Hintergrund) klappt ihn zu.
 // Ausnahme: Knöpfe im Kopf (Planen, Stift). Handy: Doppeltipp = „Bereich bearbeiten“; deshalb klappt
 // ein einzelner Tipp erst nach kurzer Wartezeit zu (headTap).
 // Mit der Maus (breites Fenster) klappt ein Klick sofort, nur auf dem Namen wartet er wie mit dem Finger, denn
 // Doppelklick auf den Namen = umbenennen.
 const openHead = state.openCat !== null && event.target.closest('.cat.open > .cathead');
 if (openHead && !event.target.closest('.mswitch, .iconbtn:not(.cdot), input')) {
  const headId = bereichIdOf(openHead) ?? state.openCat;
  if (isNarrow() || isTouch()) { if (event.target.closest('.cdot')) arrowTap(headId); else headTap(headId); return; }
  if (event.target.closest('.cname')) { headTap(headId); return; }
  if (!button) { toggleBereich(headId); return; }
 }
 // Leiste eines zugeklappten Bereichs, deren Name gerade bearbeitet wird: Klicks (auch die Leertaste im Feld, die
 // den Knopf drumherum auslösen würde) klappen nichts auf
 if (event.target.closest('#acc .catbar')?.querySelector('.renin')) return;
 // Handy: Leiste eines zugeklappten Bereichs. Pfeil = sofort aufklappen, sonst wie beim offenen Kopf.
 const bar = (isNarrow() || isTouch()) && event.target.closest('#acc .catbar:not(.new)');
 if (bar) {
  if (event.target.closest('.cball, .catbar > svg')) arrowTap(bar.dataset.cat);
  else headTap(bar.dataset.cat);
  return;
 }
 // Maus: Klick auf die Leiste klappt sofort auf, nur ein Klick auf den Namen wartet kurz, denn Doppelklick auf
 // den Namen = „Bereich bearbeiten“ (wie Doppeltipp am Handy). Ins Eingabefeld klicken tut nichts.
 const deskBar = event.target.closest('#acc .catbar:not(.new)');
 if (deskBar && event.target.closest('.catbar > b')) { headTap(deskBar.dataset.cat); return; }
 // Kopf einer Kategorie-Spalte: Doppeltipp = umbenennen an Ort und Stelle, am Desktop kommt dazu das Seitenpanel
 const colHead = event.target.closest('.cat .col > .colhead');
 if (colHead && !button) {
  const h2 = colHead.querySelector('h2');
  const section = colHead.closest('.cat');
  if (h2 && section && !h2.querySelector('.renin') && getBereich(section.dataset.cat)?.subs.length) {
   if (secondTap(h2)) startKategorieRename(section.dataset.cat, colHead.closest('.col').dataset.area, true);
  }
  return;
 }
 if (!button) {
  // Kartenkopf neben dem Text wirkt wie ein Tipp auf den Text
  const headText = cardHeadText(event.target);
  if (headText) tapCardHead(headText);
  return;
 }
 const id = button.dataset.id;
 if (button.closest('.ctxmenu') && !button.matches('.animitem, .dkeep') && !button.closest('.kindmenu')) closeKatMenu();  // Schalter im Menü ⋯ und Tage eines wiederholten To-Dos: Menü bleibt offen
 // Haken einer Eingabe losgelassen, nachdem langes Drücken sein Menü geöffnet hat
 if (swallowArrowClick && button.matches(OK_BUTTONS)) { swallowArrowClick = false; return; }
 switch (button.dataset.act) {
  case 'check': toggleDone(id, button.closest('.mirror')); break;
  case 'closemenu': break;  // ⋯ im offenen Menü schließt es (schon oben erledigt)
  case 'today': toggleToday(id, button); break;
  case 'repskip': openDayPicker(button, id, button.dataset.day); break;
  case 'del': if (button.matches('[role=menuitem]')) deleteWithUndo(id); else askDelete(id); break;
  case 'cleardone': clearDone(button.dataset.cat, button.dataset.area); break;
  case 'rename':
   // Einmal tippen zeigt nur die „+“-Linien, Doppeltipp (Doppelklick) öffnet den Bearbeitungsmodus.
   // Listen und Ketten klappen nur über den Pfeil daneben (.lfold bzw. .fcount) auf und zu.
   tapTodoText(button.matches('.t') ? button : button.querySelector('.t'));
   break;
  case 'lcopy': copyList(id); break;
  // Erledigte To-Dos (Kasten „Erledigt“, „Heute geschafft“): ⋯ oder Doppeltipp auf den Text = Einstellungen
  case 'dmenu': itemOverlay(id); break;
  case 'dren': if (secondTap(button)) itemOverlay(id); break;
  case 'lfold': event.stopPropagation(); toggleListFold(id); break;
  case 'lcheck': toggleListItem(id, button.dataset.i); break;
  case 'ldel': deleteListItem(id, button.dataset.i); break;
  case 'lren': if (secondTap(button)) startItemEdit(button); break;
  case 'dhren': if (secondTap(button)) startHeadingEdit(button); break;
  case 'dpren': pauseBalkenTipp(button, id); break;
  case 'insroot': startInsertRoot(button); break;
  case 'inbox': sortInbox(); break;
  case 'menu': openAppMenu(button); break;
  case 'anleitung': closeKatMenu(); anleitungDialog(); break;
  case 'about': closeKatMenu(); aboutDialog(); break;
  case 'kurzbefehle': closeKatMenu(); kurzbefehleDialog(); break;
  case 'theme': closeKatMenu(); themeDialog(); break;
  case 'geteilt': geteiltDialog(button.dataset.teil); break;
  case 'sync': closeKatMenu(); PowerSync.openSettings(); break;
  case 'backup': closeKatMenu(); settingsDialog(); break;
  case 'anim': toggleAnim(button); break;
  case 'hoverlinien': toggleHoverLinien(button); break;
  case 'qheute': { const source = bereichAskSource || $('#qin'); bereichAskSource = null; enterWithBereich(source, button.dataset.id, button.dataset.theme === '1', button.dataset.top === '1'); break; }
  case 'kindmenu': openKindMenu(button); break;
  case 'kindpick': case 'kindrep': case 'kinddue': case 'kindmode': case 'kindunit': case 'kindstep': case 'kindday': changeKindChoice(button); break;
  case 'planen': setPlanen(!state.planen); break;
  case 'cfold': toggleCardFold(id); break;
  case 'filter': toggleFilterRow(); break;
  case 'daymenu': heuteSettingsDialog(); break;
  case 'fokus': startFokus(id); break;
  case 'gocol': {
   // Desktop: Menü am Randpfeil (lange drücken) springt in der Spalte des eigenen Bereichs
   if (!isNarrow() && button.dataset.cat) { closeKatMenu(); deskGoColumn(button.dataset.cat, +button.dataset.i); break; }
   // Desktop: Knopf in einem weiteren offenen Bereich macht diesen zum ersten
   const section = button.closest('#acc .cat.open[data-cat]');
   deskTarget = null;
   if (section && !section.querySelector('#cols') && makePrimaryBereich(section.dataset.cat)) { currentColumn = +button.dataset.i; save(); render(); }
   goToColumn(+button.dataset.i, true);
   break;
  }
  case 'goday': goToDay(+button.dataset.i); break;
  case 'colstep':
   if (swallowArrowClick) { swallowArrowClick = false; break; }
   if (!isNarrow()) deskStepColumn(button, +button.dataset.d);
   else stepColumn(+button.dataset.d, button);
   break;
  case 'newsubat': kategorieDialog(id, null, button.dataset.after); break;
  case 'qstep':
   if (swallowArrowClick) { swallowArrowClick = false; break; }
   quickStep(+button.dataset.d);
   break;
  case 'addplace': addAtPlace(button.dataset.top === '1'); break;
  case 'qadd': quickAdd(); break;
  // Keine Zeile ist gleich aktiv, so zeigt jede ihr „+“ mit der Auswahl der Kartenart
  // Im Fokusmodus steht der Cursor gleich im Feld des Bereichs, aus dem das To-Do im Fokus stammt
  case 'fab': setFabOpen(!fabOpen, fokusOpen()); break;
  case 'cnok': colNewAdd(button.parentElement.querySelector('.colnewin')); break;
  case 'dnok': dayNewAdd(button.parentElement.querySelector('.daynewin')); break;
  case 'fabok': fabAdd(button.parentElement.querySelector('.fabin')); break;
  case 'bren': startBereichRename(id); break;
  case 'bdel': deleteBereich(id); break;
  case 'eye': closeKatMenu(); toggleSammlung(id); break;
  case 'peekcol': closeKatMenu(); peekColumn(id, button.dataset.s); break;
  case 'newcat': bereichDialog(); break;
  case 'editcat': bereichActions(id); break;
  case 'bdup': bereichActions(id, 'dup'); break;
  case 'opencat': toggleBereich(button.dataset.cat); break;
  case 'newsub': kategorieDialog(id); break;
  case 'editsub': kategorieActions(id, button.dataset.s); break;
  case 'kren': startKategorieRename(id, button.dataset.s); break;
  case 'kdup': kategorieActions(id, button.dataset.s, 'dup'); break;
  case 'kdel': kategorieActions(id, button.dataset.s, 'del'); break;
  case 'fold': event.stopPropagation(); if (isList(getTask(id))) toggleListAndChain(id); else toggleFold(id); break;
  case 'tins': openTodoInsert(button.dataset.card, 'at', button.dataset.after); break;
  // „+ To-Do davor / danach / parallel“ beim Drüberfahren (Desktop) und im Rechtsklick-Menü
  case 'rowroot': { const root = button.rootButton; setHot(null); if (root) root.click(); break; }
  case 'hline': case 'tbefore': case 'tafter': case 'tpar': {
   const kind = button.dataset.k || { tbefore: 'before', tafter: 'after', tpar: 'parallel' }[button.dataset.act];
   const card = cardOf(getTask(id));
   if (card) openTodoInsert(card.id, kind, id);
   break;
  }
  case 'tedit': {
   const title = document.querySelector(`#acc .titem[data-id="${CSS.escape(id)}"] .t[data-act="rename"]`);
   if (title) startRename(title);
   break;
  }
  case 'ttoday': toggleToday(id, document.querySelector(`#acc .titem[data-id="${CSS.escape(id)}"] .today`)); break;
  case 'todayday': toggleToday(id, document.querySelector(`#acc [data-act="today"][data-id="${CSS.escape(id)}"]`), button.dataset.day); syncDayPicker(id); break;
  case 'keys': closeKatMenu(); shortcutsDialog(); break;
  // Kopf einer Themenkarte: leer = gleich eingeben, sonst zeigt ein Tipp am Handy ihre Notiz und Doppeltipp bearbeitet
  case 'hren': if (button.classList.contains('tph')) startHeadEdit(id); else tapCardHead(button); break;
  case 'carddel': if (asksForTodos(getTask(id))) askDelete(id); else deleteWithUndo(id); break;
  case 'headoff': closeKatMenu(); switchHeadOff(id); break;
  case 'tset': itemOverlay(id); break;
  case 'tmark': itemOverlay(id, 'mark'); break;
  case 'trep': itemOverlay(id, 'rep'); break;
  case 'tdue': itemOverlay(id, 'due'); break;
  case 'tdep': itemOverlay(id, 'dep'); break;
 }
});
// Tastatur: Enter/Leertaste auf Titeln bearbeitet, Pfeiltasten wechseln die Kategorie
function titleKeys(event) {
 if (!$('#modal').hidden) return;
 if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('.t[data-act="hren"]')) {
  event.preventDefault();
  startHeadEdit(event.target.dataset.id);
  return;
 }
 // Leertaste hakt ab (siehe Tastenkürzel unten), Enter und F2 bearbeiten
 if ((event.key === 'Enter' || event.key === 'F2') && !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey
  && event.target.matches('.t[data-act="rename"]')) {
  event.preventDefault();
  startRename(event.target);
  return;
 }
 if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('.eye[data-act="eye"]')) {
  event.preventDefault();
  event.stopPropagation();
  toggleSammlung(event.target.dataset.id);
  return;
 }
 if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('.lt[data-act="lren"]')) {
  event.preventDefault();
  startItemEdit(event.target);
  return;
 }
 if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('.dht[data-act="dhren"]')) {
  event.preventDefault();
  startHeadingEdit(event.target);
  return;
 }
 if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('.dpt[data-act="dpren"]')) {
  event.preventDefault();
  // Enter öffnet den Pausenscreen, die Leertaste Text und Farbe
  if (event.key === 'Enter') startPause(event.target.dataset.id); else pauseDialog(event.target.dataset.id);
  return;
 }
 if (event.target.matches('.tab[data-i]') && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) {
  const count = columnsOf(visibleBereiche().find(b => b.id === state.openCat)).length;
  goToColumn((currentColumn + (event.key === 'ArrowRight' ? 1 : count - 1)) % count);
  document.querySelector(`.tab[data-i="${currentColumn}"]`)?.focus();
 }
}
/* ---------- Desktop: Rechtsklick, Tastenkürzel ----------
   Mit der Maus gibt es dieselben Menüs wie ⋯ bzw. langes Drücken am Handy, nur zusätzlich per Rechtsklick.
   Keine Funktion gibt es nur per Rechtsklick oder nur per Taste. Mit Finger (isTouch) bleibt alles wie am Handy. */
// Kleines Menü an der Stelle des Mauszeigers (at = {x, y}) oder unter dem Element anchor (Kontextmenü-Taste)
function openContextMenu(html, label, anchor, at) {
 closeKatMenu();
 const menu = document.createElement('div');
 menu.className = 'ctxmenu';
 menu.setAttribute('role', 'menu');
 menu.setAttribute('aria-label', label);
 const colored = anchor.closest('[style*="--c"]');
 if (colored) menu.style.setProperty('--c', colored.style.getPropertyValue('--c'));
 menu.innerHTML = html;
 document.body.append(menu);
 const r = anchor.getBoundingClientRect();
 const x = at ? at.x : r.left + 12;
 const y = at ? at.y : r.bottom + 4;
 menu.style.left = Math.max(8, Math.min(x, innerWidth - menu.offsetWidth - 8)) + 'px';
 menu.style.top = Math.max(8, Math.min(y, innerHeight - menu.offsetHeight - 8)) + 'px';
 menu.querySelector('button')?.focus({ preventScroll: true });
}
// Menü eines To-Dos: Bearbeiten, „+ To-Do davor / danach / parallel“ (nicht in „Heute“), Heute,
// Verschieben, Abhängigkeiten und Löschen
// Unter dem Bearbeiten die Punkte wie im Akkordeon des Overlays (öffnen es mit dem Punkt aufgeklappt)
function todoContextMenuHtml(task, inHeute) {
 const item = (act, label) => `<button role="menuitem" data-act="${act}" data-id="${task.id}">${label}</button>`;
 if (!task.done && inBibliothek(task)) return item('tedit', 'Bearbeiten') + item('tbefore', '+ Eintrag darüber') + item('tafter', '+ Eintrag darunter')
  + '<hr>' + item('tset', 'Einstellungen …') + item('tmark', 'Markierung setzen …') + (isList(task) ? item('lcopy', 'Liste kopieren') : '')
  + `<hr><button role="menuitem" class="danger" data-act="del" data-id="${task.id}">Löschen</button>`;
 return (task.done ? '' : item('fokus', 'Fokus starten') + '<hr>') + item('tedit', 'Bearbeiten')
  + (inHeute || !cardOf(task) ? '' : item('tbefore', '+ To-Do davor') + item('tafter', '+ To-Do danach') + item('tpar', '+ To-Do parallel'))
  + (task.done ? '' : '<hr>' + item('ttoday', task.today ? 'Aus dem Tagesplan nehmen' : 'Für heute'))
  + '<hr>' + item('tset', 'Einstellungen …') + item('tmark', 'Markierung setzen …') + item('trep', 'Wiederkehren einstellen …') + item('tdue', 'Getimt einstellen …')
  + (task.done ? '' : item('tdep', 'Freischaltung und Abhängigkeit …'))
  + (isList(task) ? item('lcopy', 'Liste kopieren') : '')
  + `<hr><button role="menuitem" class="danger" data-act="del" data-id="${task.id}">Löschen</button>`;
}
const bereichContextMenuHtml = bereich => bereichMenuItemsHtml(bereich, true);
const kategorieContextMenuHtml = (bereich, kategorie) => kategorieMenuItemsHtml(bereich, kategorie, true);
document.addEventListener('contextmenu', event => {
 if (isTouch() || event.defaultPrevented || !$('#modal').hidden) return;
 const target = event.target;
 if (!target.closest || target.closest('input, textarea, select, .ctxmenu, .tinput')) return;
 // Kontextmenü-Taste der Tastatur: kein Mauszeiger, das Menü kommt unter das Element
 const at = event.clientX || event.clientY ? { x: event.clientX, y: event.clientY } : null;
 const item = target.closest('#acc .titem:not(.editing)');
 if (item) {
  const task = getTask(item.dataset.id);
  if (!task) return;
  event.preventDefault();
  openContextMenu(todoContextMenuHtml(task, !!item.closest('.hc')), 'To-Do', item.querySelector('.t') || item, at);
  return;
 }
 const cardEl = target.closest('#acc .card.tc:not(.hc)');
 if (cardEl && isCard(getTask(cardEl.dataset.id))) {
  event.preventDefault();
  openContextMenu(cardMenuItemsHtml(getTask(cardEl.dataset.id)), 'Karte', cardEl, at);
  return;
 }
 const colHead = target.closest('#acc .cat .col > .colhead');
 if (colHead) {
  const section = colHead.closest('.cat');
  const bereich = getBereich(section.dataset.cat);
  const kategorie = bereich && bereich.subs.find(k => k.id === colHead.closest('.col').dataset.area);
  if (!kategorie) return;
  event.preventDefault();
  openContextMenu(kategorieContextMenuHtml(bereich, kategorie), 'Kategorie', colHead, at);
  return;
 }
 const head = target.closest('#acc .cat.open > .cathead, #acc .catbar:not(.new)');
 if (head) {
  const bereich = getBereich(bereichIdOf(head));
  if (!bereich || !bereich.id) return;
  event.preventDefault();
  openContextMenu(bereichContextMenuHtml(bereich), 'Bereich', head, at);
 }
});
// Tastenkürzel. Einzelne Buchstaben wirken nur, wenn gerade kein Textfeld aktiv ist.
const SHORTCUTS = [
 ['N', 'Neues To-Do (öffnet die Eingabe: Desktop-Übersicht rechts unten, sonst unten)'],
 ['P', '„Planungsmodus“ an oder aus'],
 ['S', 'Filter „Alles“ / „Nur Startklares“'],
 ['1 / 2', 'Übersicht / Tagesplan'],
 ['↑ ↓', 'Zum To-Do darüber / darunter'],
 ['Leertaste', 'Abhaken'],
 ['Enter oder F2', 'Bearbeiten'],
 ['Umschalt + Enter', '+ To-Do davor'],
 ['Strg + Enter', '+ To-Do danach'],
 ['Alt + Enter', '+ To-Do parallel'],
 ['T', 'Für heute an oder aus'],
 ['→ ←', 'Kette oder Liste auf- und zuklappen'],
 ['Alt + ↑ ↓', 'To-Do auf der Karte nach oben / unten'],
 ['Entf', 'Löschen (mit Rückfrage)'],
 ['Strg + Z', 'Rückgängig'],
 ['Kontextmenü-Taste', 'Menü des To-Dos (wie Rechtsklick)'],
 ['Esc', 'Menü, Popup oder Eingabe schließen'],
 ['?', 'Diese Übersicht']
];
async function shortcutsDialog() {
 await modal(`<h2>Tastenkürzel</h2><dl class="keys">${SHORTCUTS.map(([keys, what]) => `<dt>${keys}</dt><dd>${what}</dd>`).join('')}</dl>
`);
}
// Fokus nach dem Neuaufbau wieder auf das To-Do (oder, wenn es weg ist, auf das daneben) setzen
function focusTodoTitle(...ids) {
 setTimeout(() => {
  for (const id of ids) {
   const title = id && document.querySelector(`#acc .titem[data-id="${CSS.escape(id)}"] .t[data-act="rename"]`);
   if (title) { title.focus({ preventScroll: false }); return; }
  }
 }, 0);
}
// Tasten auf einem To-Do (sein Titel hat den Fokus). true = Taste wurde benutzt.
function todoKey(event, title) {
 const item = title.closest('.titem');
 const id = item.dataset.id;
 const task = getTask(id);
 if (!task) return false;
 const key = event.key;
 const all = [...document.querySelectorAll('#acc .titem .t[data-act="rename"]')];
 const index = all.indexOf(title);
 const neighbour = () => (all[index + 1] || all[index - 1])?.closest('.titem')?.dataset.id;
 const card = cardOf(task);
 const inHeute = !!item.closest('.hc');
 if ((key === 'ArrowDown' || key === 'ArrowUp') && event.altKey) {
  if (!card || inHeute) return false;
  if (sortOf(card)) { sortHint(sortOf(card)); return true; }
  const open = todosOf(card).filter(t => !t.done);
  const i = open.indexOf(task);
  const afterId = key === 'ArrowUp' ? (i >= 2 ? open[i - 2].id : '') : open[i + 1]?.id;
  if ((key === 'ArrowUp' && i <= 0) || (key === 'ArrowDown' && afterId === undefined)) return true;
  undoSnapshot = snapshot();
  moveTodo(id, card.id, afterId);
  save();
  render();
  toast('Verschoben.', true);
  focusTodoTitle(id);
  return true;
 }
 if (event.altKey || event.ctrlKey || event.metaKey) {
  if (key !== 'Enter') return false;
 }
 if (key === 'ArrowDown' || key === 'ArrowUp') {
  all[index + (key === 'ArrowDown' ? 1 : -1)]?.focus();
  return true;
 }
 if (key === ' ') {
  const next = neighbour();
  toggleDone(id);
  focusTodoTitle(id, next);
  return true;
 }
 if (key === 'Enter' && (event.shiftKey || event.ctrlKey || event.metaKey || event.altKey)) {
  if (!card || item.closest('.rnext')) return true;
  openTodoInsert(card.id, event.shiftKey ? 'before' : event.altKey ? 'parallel' : 'after', id);
  return true;
 }
 if (key === 't' || key === 'T') {
  const next = neighbour();
  toggleToday(id, item.querySelector('.today'));
  focusTodoTitle(id, next);
  return true;
 }
 if (key === 'Delete') {
  const next = neighbour();
  askDelete(id).then(gone => focusTodoTitle(gone ? next : id));
  return true;
 }
 if (key === 'ArrowRight' || key === 'ArrowLeft') {
  const wantOpen = key === 'ArrowRight';
  const fold = item.querySelector(':scope > .trow .fcount');
  if (fold && fold.classList.contains('fopen') !== wantOpen) toggleFold(id);
  else if (isList(task) && !task.listClosed !== wantOpen) {
   task.listClosed = !wantOpen;
   if (!task.listClosed) delete task.listClosed;
   save();
   render();
  } else return true;
  focusTodoTitle(id);
  return true;
 }
 return false;
}
function shortcutKeys(event) {
 if (!$('#modal').hidden || event.defaultPrevented || document.querySelector('.ctxmenu')) return;
 const target = event.target;
 if (target.matches && target.matches('input, textarea, select, [contenteditable="true"]')) return;
 if (event.key === 'Enter' && tappedEl(event).closest?.('a.weblink')) return;  // öffnet den Link
 const mod = event.ctrlKey || event.metaKey;
 if (mod && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'z') {
  if (undoSnapshot) { event.preventDefault(); undoLast(); }
  return;
 }
 const title = target.closest && target.closest('#acc .titem .t[data-act="rename"]');
 if (title && todoKey(event, title)) { event.preventDefault(); event.stopPropagation(); return; }
 if (mod || event.altKey) return;
 const pressView = view => document.querySelector(`.wrap>.switch [data-view="${view}"]`)?.click();
 switch (event.key) {
  case 'Escape': if ([hidePlusLines(), hideCardNotiz(), releaseSeite()].some(Boolean)) event.preventDefault(); break;
  case 'n': case 'N': {
   // Desktop-Übersicht: öffnet die Eingaben des runden „+“-Knopfs
   if ($('#fab') && getComputedStyle($('#fab')).display !== 'none') { event.preventDefault(); setFabOpen(true); break; }
   const input = $('#qin');
   if (!input || !input.offsetParent) return;
   event.preventDefault();
   input.focus();
   break;
  }
  case 'p': case 'P': event.preventDefault(); setPlanen(!state.planen); break;
  case '1': event.preventDefault(); pressView('baum'); break;
  case '2': event.preventDefault(); pressView('heute'); break;
  case 's': case 'S':
   if (state.view === 'heute') return;
   event.preventDefault();
   setFilter(state.view === 'jetzt' ? 'baum' : 'jetzt');
   break;
  case '?': event.preventDefault(); shortcutsDialog(); break;
 }
}
// Name der Liste oben
$('#name').addEventListener('change', event => {
 state.name = event.target.value.trim() || 'Meine Liste';
 save();
 render();
});
$('#name').addEventListener('keydown', event => { if (event.key === 'Enter') event.target.blur(); });
