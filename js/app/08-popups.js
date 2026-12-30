// Meine Power-Liste, Teil 08: Popups und Hinweise, Zurück-Taste und das Popup „Neues To-Do“.
// Alle Teile teilen sich einen Namensraum; die Reihenfolge steht in index.html (siehe DEVELOPING.md).
/* ---------- Popup & Hinweis ---------- */
// buttonHtml(wert, beschriftung, art): Knopf für Popups. art 'pri' = Hauptknopf, 'ghost' = unauffällig
const buttonHtml = (value, label, kind = '') => `<button type="button" class="btn ${kind}" data-v="${value}">${label}</button>`;

// Liest alle Felder mit name="…" aus dem Popup, dazu unter _pre die Einträge der Vorher-Liste
function readModalValues(modalEl) {
 const values = {
  _pre: [...modalEl.querySelectorAll('.prerow')]
   .map(row => ({ t: row.querySelector('input').value.trim(), l: +row.dataset.l }))
   .filter(entry => entry.t)
 };
 modalEl.querySelectorAll('[name]').forEach(field => {
  if (field.type === 'radio') {
   if (field.checked) values[field.name] = field.value;
  } else if (field.type === 'checkbox') {
   values[field.name] = field.checked;
  } else {
   values[field.name] = field.value.trim();
  }
 });
 return values;
}
/* ---------- Zurück-Taste (Android, auch in der installierten App) ----------
   Ist ein Popup offen, legt die App einen eigenen Eintrag in den Verlauf („popup“).
   Die Zurück-Taste nimmt dann diesen Eintrag weg: Das schließt das Popup (wie „Abbrechen“).
   Wird ein Popup auf anderem Weg geschlossen (Knopf, Escape), nimmt die App ihren Eintrag selbst wieder weg.
   Am Handy fliegt man mit „Zurück“ nicht mehr aus der App. Unter allem liegen zwei eigene
   Einträge: „base“ und darüber „home“. Zurück ohne offenes Popup landet auf „base“, die App legt „home“
   sofort wieder darauf. Zweimal schnell
   hintereinander fragt die App „App verlassen?“. Ja = die App geht wirklich zurück (bzw. schließt sich). */
let closeOpenModal = null;   // schließt das gerade offene Popup (wie Abbrechen)
let backGuard = false;       // liegt gerade ein eigener Eintrag im Verlauf?
let ignoreNextPop = false;   // nächstes popstate kommt von uns selbst (history.back), nichts tun
let leaving = false;         // „App verlassen?“ mit Ja beantwortet: alle eigenen Einträge überspringen
let lastHomeBack = 0;        // wann zuletzt „Zurück“ ohne offenes Popup gedrückt wurde
const EXIT_DOUBLE_MS = 700;  // so schnell hintereinander gilt als Doppeldruck
const layerOpen = () => !$('#modal').hidden;
// Nur am Handy bzw. als installierte App. Am Desktop-Browser bleibt „Zurück“ normal.
const exitGuardWanted = () => matchMedia('(hover:none)').matches || matchMedia('(display-mode: standalone)').matches;
function armExitGuard() {
 if (!exitGuardWanted()) return;
 try {
  const kind = history.state?.powerliste;
  if (kind === 'home') return;
  // Nach einem Neuladen mit offenem Popup: Der Eintrag wird zu „home“
  if (kind === 'popup') { history.replaceState({ powerliste: 'home' }, ''); return; }
  if (kind !== 'base') history.replaceState({ powerliste: 'base' }, '');
  history.pushState({ powerliste: 'home' }, '');
 } catch (e) {}
}
// Erst nach einem Moment prüfen: Oft folgt auf ein geschlossenes Popup sofort das nächste.
function syncBackGuard() {
 setTimeout(() => {
  if (layerOpen() && !backGuard) {
   try { history.pushState({ powerliste: 'popup' }, ''); backGuard = true; } catch (e) {}
  } else if (!layerOpen() && backGuard) {
   backGuard = false;
   ignoreNextPop = true;
   history.back();
  }
 }, 0);
}
addEventListener('popstate', () => {
 const kind = history.state?.powerliste;
 if (leaving) { if (kind === 'base' || kind === 'home') history.back(); return; }
 // Steht man in einem Eingabefeld (Tastatur schon zu), beendet „Zurück“ zuerst nur die Eingabe
 if (!ignoreNextPop && isTyping()) {
  document.activeElement.blur();
  if (backGuard) { backGuard = false; syncBackGuard(); }  // Popup bleibt offen, Eintrag neu anlegen
  else if (kind === 'base') armExitGuard();
  return;
 }
 if (ignoreNextPop) {
  ignoreNextPop = false;
  // Wurde inzwischen schon das nächste Popup geöffnet, braucht es wieder einen Eintrag
  if (kind !== 'popup') { backGuard = false; syncBackGuard(); }
  return;
 }
 if (backGuard) {
  backGuard = false;
  if (!$('#modal').hidden && closeOpenModal) closeOpenModal(null);
  if (kind === 'base') armExitGuard();
  syncBackGuard();
  return;
 }
 if (kind === 'base') { armExitGuard(); backAtHome(); }
});
// „Zurück“ gedrückt, ohne dass ein Popup offen ist
function backAtHome() {
 if (closeFokusOnBack() || hidePlusLines() || hideCardNotiz()) return;
 const now = Date.now();
 if (now - lastHomeBack < EXIT_DOUBLE_MS) { lastHomeBack = 0; askLeave(); return; }
 lastHomeBack = now;
 toast('Zum Verlassen zweimal schnell „Zurück“ drücken.', false, true);
}
async function askLeave() {
 const r = await modal(`<h2>App verlassen?</h2><p>Deine Liste ist gespeichert.</p>`
  + `<div class="btns">${buttonHtml('', 'Nein', 'ghost')}${buttonHtml('yes', 'Ja', 'pri')}</div>`, { ask: true });
 if (r.v !== 'yes') return;
 // Erst den Eintrag des Popups wegnehmen lassen (syncBackGuard), dann über „home“ und „base“ zurück
 setTimeout(() => {
  leaving = true;
  history.back();
  // Ging es nicht weiter zurück (die App war der erste Eintrag), bleibt die App offen:
  // Dann schließt die nächste Zurück-Taste sie, ohne zu fragen.
  setTimeout(() => {
   if (document.visibilityState !== 'visible') return;
   leaving = false;
   try { window.close(); } catch (e) {}
   if (history.state?.powerliste !== 'base') return;
   toast('Noch einmal „Zurück“ drücken zum Schließen.', false, true);
  }, 700);
 }, 150);
}

// modal(html): zeigt ein Popup und wartet, bis es geschlossen wird. Ergebnis: {v, vals}
//   v = data-v des gedrückten Knopfs (null bei Escape/Klick daneben)
//   vals = Werte aller Felder mit name="…" im Popup, _pre = Einträge der Vorher-Liste
// Benutzung: const r = await modal(`<h2>…</h2> … ${buttonHtml('ok', 'Fertig', 'pri')}`); if (r.v === 'ok') …
// Zwei Arten, auf Handy und Desktop gleich:
//   Overlay (Standard): fast ganzer Bildschirm, kleiner Rand rundum, X rechts oben. Einstellungen gelten sofort,
//     das X schließt. Nur beim Neu anlegen bzw. Verschieben gibt es zusätzlich einen Hauptknopf (X = verwerfen).
//     Der Hauptknopf steht mit seinen Nachbarn fest am unteren Rand (pinModalButtons).
//   Frage ({ ask: true }): kleines Kästchen in der Mitte für Ja/Nein-Fragen wie „Löschen?“, ohne X.
// Die Tastatur geht nie von selbst auf: Der Cursor kommt erst, wenn man ins Feld tippt (Handy und Desktop).
// sticky = true: Klick daneben schließt nicht (Overlay mit Entwurf, sonst wäre alles weg).
// seitlich = true: am Desktop rechts über die volle Höhe wie das Seitenpanel (css/seitenpanel.css), am Handy ein normales Overlay.
// data-enter="selektor" an einem Feld: Enter drückt diesen Knopf statt des Hauptknopfs.
function modal(html, { ask = false, sticky = false, seitlich = false } = {}) {
 return new Promise(resolve => {
  const modalEl = $('#modal');
  const previousFocus = document.activeElement;
  const imMenu = !ask && menuSeite && !isNarrow();  // Menü ⋯ am Desktop (22)
  if (imMenu) seitlich = true;
  $('#toast').hidden = true;
  modalEl.classList.toggle('ask', ask);
  modalEl.classList.toggle('seitlich', seitlich);
  modalEl.innerHTML = `<div class="box${ask ? ' askbox' : ''}" role="${ask ? 'alertdialog' : 'dialog'}" aria-modal="true" tabindex="-1">`
   + `${ask ? '' : `<button type="button" class="mclose" aria-label="Schließen" title="Schließen">${ICON_CLOSE}</button>`}${html}</div>`;
  if (!ask) pinModalButtons(modalEl.querySelector('.box'));
  modalEl.hidden = false;
  if (imMenu) menuPanelStart(modalEl.querySelector('.box'));
  modalEl.querySelector('.box').scrollTop = 0;
  // Fokus aufs Popup selbst (nicht in ein Feld). Bei einer Frage auf den Hauptknopf, damit Enter antwortet, ohne Hauptknopf auf „Abbrechen“.
  if (ask && !isTouch()) (modalEl.querySelector('.btn.pri') || modalEl.querySelector('.btn[data-v=""]') || modalEl.querySelector('button'))?.focus();
  else modalEl.querySelector('.box').focus({ preventScroll: true });

  const close = (value, zurueck = false) => {
   if (closeOpenModal === close) closeOpenModal = null;
   const vals = readModalValues(modalEl);
   modalEl.hidden = true;
   modalEl.innerHTML = '';
   modalEl.onclick = null;
   document.removeEventListener('keydown', onKeyDown);
   previousFocus?.focus?.();
   if (menuSeite) { menuSeite.letzte = zurueck ? 'zurueck' : value === null ? 'zu' : 'wert'; menuPlatz(); }
   resolve({ v: value, vals });
   syncBackGuard();
  };
  closeOpenModal = close;
  syncBackGuard();
  // Escape schließt. Enter im Titel oder in einer Vorher-Zeile fügt eine neue Vorher-Zeile an,
  // sonst drückt Enter den Hauptknopf.
  const onKeyDown = event => {
   if (event.key === 'Escape') close(null);
   if (event.key !== 'Enter' || !event.target.matches('input.field')) return;
   event.preventDefault();
   if (event.target.dataset.enter) { modalEl.querySelector(event.target.dataset.enter)?.click(); return; }
   const preList = modalEl.querySelector('.prelist');
   if (preList && event.target.name === 'text') { addPreRow(preList, null, 0); return; }
   if (preList && event.target.matches('.pre') && event.target.value.trim()) {
    const row = event.target.closest('.prerow');
    addPreRow(preList, row, +row.dataset.l);
    return;
   }
   const mainButton = modalEl.querySelector('.btn.pri');
   if (mainButton) close(mainButton.dataset.v);
   else event.target.blur();  // Einstellungen gelten sofort, Enter schließt nur die Tastatur
  };
  document.addEventListener('keydown', onKeyDown);
  modalEl.onclick = event => {
   // Loslassen nach langem Drücken (Popup ging unter dem Finger auf) ist kein Klick ins Popup
   if (swallowHoldClick) { swallowHoldClick = false; return; }
   const rowButton = event.target.closest('[data-row]');
   if (rowButton) { preRowAction(rowButton); return; }
   if (event.target.closest('.mclose')) { close(null); return; }
   if (event.target.closest('.mback')) { close(null, true); return; }
   const button = event.target.closest('[data-v]');
   if (button) close(button.dataset.v);
   else if (event.target === modalEl && !sticky) close(null);
  };
 });
}
// Fußleiste: Die Zeile mit dem Hauptknopf („Anlegen“, „Fertig“ …) und allem daneben („Abbrechen“, „Löschen“) bleibt in
// jedem Overlay unten stehen, nur der Inhalt (.mbody) scrollt darunter. Gestaltung: .mfoot in css/popups.css.
// Overlays ohne Hauptknopf (Einstellungen, die sofort gelten) haben keine Fußleiste.
function pinModalButtons(box) {
 const foot = box.querySelector('.btns:has(>.btn.pri)');
 if (!foot) return;
 foot.classList.add('mfoot');
 const body = document.createElement('div');
 body.className = 'mbody';
 body.append(...box.childNodes);
 box.append(body, foot);
 // Ein Feld, in das man tippt, rutscht nicht hinter die Leiste (sie kann zweizeilig werden)
 new ResizeObserver(() => { box.style.scrollPaddingBottom = foot.offsetHeight + 16 + 'px'; }).observe(foot);
}
// Rückgängig: state auf den Stand vor der letzten Änderung (undoSnapshot) zurücksetzen.
// Der Knopf „Rückgängig“ erscheint nur noch, wenn etwas gelöscht oder geändert wurde,
// nicht beim Anlegen. undoSnapshot wird trotzdem auch beim Anlegen gesetzt.
function undoLast() {
 if (!undoSnapshot) return;
 state = JSON.parse(undoSnapshot);
 resetBeforeBaseline();
 save();
 render();
 $('#toast').hidden = true;
}
// toast: kurzer Hinweis unten, verschwindet nach 7 Sekunden.
// withUndo = true zeigt „Rückgängig“ (undoLast).
// Am Handy erscheinen keine Hinweise nach Änderungen (sie stören mehr, als sie helfen). Nur was
// man wirklich wissen muss (important = true: Fehler, Kopieren, Zurück-Taste, neuer Tag, Synchronisation) kommt noch.
function toast(message, withUndo, important) {
 if (!important && isNarrow()) return;
 const toastEl = $('#toast');
 clearTimeout(toastTimer);
 toastEl.innerHTML = `<span>${message}</span>${withUndo ? '<button id="undo">Rückgängig</button>' : ''}`;
 toastEl.hidden = false;
 if (withUndo) {
  $('#undo').onclick = undoLast;
 }
 toastTimer = setTimeout(() => toastEl.hidden = true, 7000);
}

/* ---------- Vorher-Liste im Popup „Neues To-Do“ ----------
   Jede Zeile ist ein Vorher-To-Do. Einrückung (data-l = Ebene) heißt: kommt vor dem Eintrag darüber. */
const prePlaceholder = level => level ? 'Und davor?' : 'z. B. Einkaufen';
function preRowHtml(level) {
 return `<div class="prerow" data-l="${level}" style="--l:${level}">`
  + `<span class="grip" aria-hidden="true" title="Ziehen: hoch/runter = Reihenfolge, links/rechts = Ebene">${ICON_GRIP_WIDE}</span>`
  + `<input class="field pre" placeholder="${prePlaceholder(level)}" autocomplete="off" aria-label="Vorher-To-Do">`
  + `<button type="button" class="mini" data-row="ind" title="Kommt davor (einrücken)" aria-label="Kommt vor dem Eintrag darüber">↳</button>`
  + `<button type="button" class="mini" data-row="up" aria-label="Nach oben">↑</button>`
  + `<button type="button" class="mini" data-row="rm" aria-label="Entfernen">×</button></div>`;
}
// Der Teil im Popup mit Frage, Vorher-Liste und Hinweis. Bei einem Ziel: „Was gehört dazu?“
// (ein Ziel ist erreicht, wenn alle To-Dos erledigt sind). Bei einem To-Do: „Muss etwas anderes vorher passieren?“
function preListHtml() {
 return `<label class="lbl only-goal">Was gehört dazu? Welche To-Dos braucht es, damit das Ziel erreicht ist?</label>`
  + `<label class="lbl only-sub">Muss etwas anderes vorher passieren?</label><div class="prelist"></div>`
  + `<button type="button" class="link preadd" data-row="add"><span class="only-goal">+ To-Do</span><span class="only-sub">+ Vorher-To-Do</span></button>`
  + `<p class="prehint"><span class="only-goal">Das Ziel ist erreicht, wenn alles davon erledigt ist. </span>`
  + `Darf leer bleiben. Ziehen am Griff oder ↳: ein Eintrag muss vor dem darüber passieren.</p>`;
}
// Sorgt dafür, dass jede Zeile höchstens eine Ebene tiefer ist als die darüber
function fixLevels(list) {
 let previous = -1;
 list.querySelectorAll('.prerow').forEach(row => {
  const level = Math.min(+row.dataset.l, previous + 1);
  row.dataset.l = level;
  row.style.setProperty('--l', level);
  row.querySelector('input').placeholder = prePlaceholder(level);
  previous = level;
 });
}
// Neue Zeile einfügen (nach der Zeile `after`, sonst am Ende)
function addPreRow(list, after, level) {
 const temp = document.createElement('div');
 temp.innerHTML = preRowHtml(level);
 const row = temp.firstElementChild;
 if (after) after.after(row);
 else list.append(row);
 fixLevels(list);
 row.querySelector('input').focus();
}
// Knöpfe an den Zeilen: add = neue Zeile, rm = entfernen, up = nach oben, ind = einrücken
function preRowAction(button) {
 const list = $('#modal .prelist');
 const row = button.closest('.prerow');
 const action = button.dataset.row;
 if (action === 'add') { addPreRow(list, null, 0); return; }
 if (action === 'rm') {
  const neighbour = row.nextElementSibling || row.previousElementSibling;
  row.remove();
  fixLevels(list);
  (neighbour?.querySelector('input') || $('#modal .preadd'))?.focus();
  return;
 }
 if (action === 'up') {
  const previous = row.previousElementSibling;
  if (previous) { previous.before(row); fixLevels(list); }
  row.querySelector('input').focus();
  return;
 }
 if (action === 'ind') {
  const previous = row.previousElementSibling;
  const maxLevel = previous ? +previous.dataset.l + 1 : 0;
  const level = +row.dataset.l;
  row.dataset.l = level < maxLevel ? level + 1 : 0;
  fixLevels(list);
  row.querySelector('input').focus();
 }
}
// Legt die im Popup eingetippten Vorher-To-Dos an. Eingerückte Zeilen kommen vor die Zeile darüber.
function createPreTasks(root, entries, today) {
 const stack = [root];
 entries.forEach(({ t: title, l: level }) => {
  const depth = Math.min(level, stack.length - 1);
  const task = createTask(title, { today, backlog: !!root.backlog });
  linkBefore(stack[depth], task);
  stack.length = depth + 1;
  stack.push(task);
 });
}

/* ---------- Popup „Neues To-Do“ wie eine Karte ----------
   Oben Bereich, Kategorie und „Erst mal ins Backlog“. Darunter eine Karte: Titel und Unter-To-Dos.
   Enter = nächstes Unter-To-Do (Enter in einer leeren Zeile legt alles an), Tab = kommt davor (eine Ebene
   tiefer), Umschalt+Tab = eine Ebene zurück, Rücktaste in leerer Zeile = Zeile weg.
   „+“ zwischen den Zeilen wie auf der Karte. Die Zeilen sind .prerow, readModalValues liest sie als _pre. */
function newRowHtml(level) {
 return `<div class="prerow nrow" data-l="${level}" style="--l:${level}"><span class="ncheck" aria-hidden="true"></span>`
  + `<input class="field pre" placeholder="Unter-To-Do" autocomplete="off" aria-label="Unter-To-Do">`
  + `<button type="button" class="mini del" data-nrow="rm" aria-label="Zeile entfernen">${ICON_TRASH}</button></div>`;
}
// Ebenen in Ordnung bringen und die „+“-Streifen neu setzen
function refreshNewRows(list) {
 list.querySelectorAll('.nins').forEach(x => x.remove());
 const rows = [...list.querySelectorAll('.nrow')];
 let previous = -1;
 rows.forEach(row => {
  const level = Math.max(0, Math.min(+row.dataset.l, previous + 1));
  row.dataset.l = level;
  row.style.setProperty('--l', level);
  previous = level;
 });
 const strip = level => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'ins nins';
  b.dataset.nlevel = level;
  b.style.setProperty('--l', level);
  b.setAttribute('aria-label', 'Hier ein Unter-To-Do einfügen');
  b.innerHTML = insertLabelHtml('Unter-To-Do');
  return b;
 };
 list.prepend(strip(0));
 rows.forEach((row, i) => {
  const level = +row.dataset.l;
  row.after(strip(level + 1));             // direkt darunter: kommt davor (eine Ebene tiefer)
  let j = i;
  while (j + 1 < rows.length && +rows[j + 1].dataset.l > level) j++;
  let anchor = rows[j];
  while (anchor.nextElementSibling && anchor.nextElementSibling.classList.contains('nins')) anchor = anchor.nextElementSibling;
  anchor.after(strip(level));               // nach allem, was dazugehört: gleiche Ebene
 });
}
function addNewRow(list, where, level) {
 const temp = document.createElement('div');
 temp.innerHTML = newRowHtml(level);
 const row = temp.firstElementChild;
 if (where && where.classList.contains('nins')) where.replaceWith(row);
 else if (where) where.after(row);
 else list.append(row);
 refreshNewRows(list);
 row.querySelector('input').focus();
 return row;
}
/* ---------- Handy: Popup „Neues To-Do“ für mehrere To-Dos ----------
   Enter legt kein Unter-To-Do an, sondern ein weiteres To-Do (eigene Karte). Unter der Zeile, in der man
   gerade tippt, steht eine Leiste „+ davor / + danach“:
   davor  = neue Zeile eine Ebene tiefer direkt darunter (muss vorher passieren),
   danach = neue Zeile an die Stelle dieser Zeile, die Zeile selbst rutscht eine Ebene tiefer
            (das neue To-Do braucht dann dieses). Bei der obersten Zeile wird das neue zum Titel der Karte.
   Enter in einer leeren Zeile = fertig (Anlegen). Rücktaste in einer leeren Zeile = Zeile weg.
   Gilt am Handy (bis 600 px). Am Desktop bleibt das Popup wie bisher (newTaskDialog). */
const isNarrow = () => matchMedia('(max-width:600px)').matches;
// Bedienung nach Eingabegerät, Aussehen nach Breite. isTouch = Gerät ohne Maus (kein Drüberfahren).
const isTouch = () => matchMedia('(hover:none)').matches;
const M_PLACEHOLDER = { top: 'Was ist zu tun?', before: 'Was muss vorher passieren?', after: 'Was kommt danach?' };
function mRowHtml(level, kind = level ? 'before' : 'top') {
 return `<div class="mrow" data-l="${level}" style="--l:${level}"><span class="ncheck" aria-hidden="true"></span>`
  + `<input class="field mrin" placeholder="${M_PLACEHOLDER[kind]}" autocomplete="off" enterkeyhint="done" aria-label="${level ? 'Unter-To-Do' : 'To-Do'}">`
  + `<button type="button" class="mini del" data-mrow="rm" aria-label="Zeile entfernen">${ICON_TRASH}</button></div>`;
}
const mCardHtml = () => `<div class="ncard mcard">${mRowHtml(0)}</div>`;
// Rows einer Karte: die oberste (Ebene 0) ist der Titel, darunter die Unter-To-Dos mit Ebenen
const mRows = card => [...card.querySelectorAll('.mrow')];
function mSetLevel(row, level) {
 row.dataset.l = level;
 row.style.setProperty('--l', level);
 row.querySelector('input').setAttribute('aria-label', level ? 'Unter-To-Do' : 'To-Do');
}
// Die Zeile und alles, was zu ihr gehört (die tieferen Zeilen direkt darunter)
function mSubtree(row) {
 const rows = mRows(row.closest('.mcard'));
 const i = rows.indexOf(row);
 const level = +row.dataset.l;
 let j = i;
 while (j + 1 < rows.length && +rows[j + 1].dataset.l > level) j++;
 return rows.slice(i, j + 1);
}
// Leiste „+ davor / + danach“ unter die Zeile setzen, in der man gerade ist
function mShowBar(row) {
 const box = row.closest('.mcards');
 box.querySelectorAll('.mbar').forEach(x => x.remove());
 box.querySelectorAll('.mrow.cur').forEach(x => x.classList.remove('cur'));
 row.classList.add('cur');
 const bar = document.createElement('div');
 bar.className = 'mbar nbar';
 bar.style.marginLeft = `calc(30px + ${+row.dataset.l} * 22px)`;
 bar.innerHTML = '<button type="button" data-madd="before"><span aria-hidden="true">+</span>davor</button>'
  + '<button type="button" data-madd="after"><span aria-hidden="true">+</span>danach</button>';
 row.after(bar);
}
function mFocus(row) {
 const input = row.querySelector('input');
 input.focus();
 mShowBar(row);
}
function mAdd(row, where) {
 const temp = document.createElement('div');
 const level = +row.dataset.l;
 if (where === 'before') {
  temp.innerHTML = mRowHtml(level + 1, 'before');
  row.after(temp.firstElementChild);
  mFocus(row.nextElementSibling.classList.contains('mbar') ? row.nextElementSibling.nextElementSibling : row.nextElementSibling);
  return;
 }
 // danach: neue Zeile an diese Stelle, die Zeile mit allem darunter eine Ebene tiefer
 const subtree = mSubtree(row);
 temp.innerHTML = mRowHtml(level, level ? 'after' : 'top');
 const fresh = temp.firstElementChild;
 if (!level) fresh.querySelector('input').placeholder = M_PLACEHOLDER.after;
 row.before(fresh);
 subtree.forEach(r => mSetLevel(r, +r.dataset.l + 1));
 mFocus(fresh);
}
// Neue Karte (weiteres To-Do) nach der Karte von row
function mAddCard(afterCard) {
 const temp = document.createElement('div');
 temp.innerHTML = mCardHtml();
 const card = temp.firstElementChild;
 afterCard.after(card);
 mFocus(card.querySelector('.mrow'));
 card.scrollIntoView({ block: 'nearest' });
}
function mRemove(row) {
 const card = row.closest('.mcard');
 const rows = mRows(card);
 const i = rows.indexOf(row);
 const cards = [...card.parentElement.querySelectorAll('.mcard')];
 let target;
 if (rows.length === 1) {
  if (cards.length === 1) { row.querySelector('input').value = ''; mFocus(row); return; }
  const k = cards.indexOf(card);
  const neighbour = cards[k - 1] || cards[k + 1];
  card.remove();
  target = mRows(neighbour).at(-1);
 } else {
  // Was darunter hing, rückt eine Ebene hoch (nichts geht verloren)
  mSubtree(row).slice(1).forEach(r => mSetLevel(r, Math.max(0, +r.dataset.l - 1)));
  row.remove();
  const rest = mRows(card);
  if (+rest[0].dataset.l !== 0) mSetLevel(rest[0], 0);
  target = rest[Math.max(0, i - 1)];
 }
 card.parentElement?.querySelectorAll('.mbar').forEach(x => x.remove());
 mFocus(target);
}
// Liest alle Karten: [{ t, pre: [{ t, l }] }]. Leere Zeilen fallen weg, die Ebenen bleiben stimmig.
function mReadCards(box) {
 return [...box.querySelectorAll('.mcard')].map(card => {
  let entries = mRows(card).map(row => ({ t: row.querySelector('input').value.trim(), l: +row.dataset.l })).filter(e => e.t);
  if (!entries.length) return null;
  const top = entries[0];
  const base = top.l;
  entries = entries.slice(1).map(e => ({ t: e.t, l: Math.max(0, e.l - base - 1) }));
  return { t: top.t, pre: entries };
 }).filter(Boolean);
}
async function newTasksDialogMobile(text = '', place = currentPlace()) {
 const bereich = getBereich(place.split('|')[0]);
 let result = [];
 const pending = modal(`<h2>Neues To-Do</h2>
  ${placePickerHtml(place)}
  <label class="opt"><input type="checkbox" name="bl"> Erst mal ins Backlog</label>
  <div class="mcards" style="--c:${bereich ? bereich.color : GRAY}">${mCardHtml()}</div>
  <p class="prehint">Enter: nächstes To-Do · „+ davor“ / „+ danach“ unter der Zeile: was vorher oder danach passiert · Enter in leerer Zeile: fertig</p>
  <div class="btns">${buttonHtml('ok', 'Anlegen', 'pri')}</div>`);
 const modalEl = $('#modal');
 const box = modalEl.querySelector('.mcards');
 const first = box.querySelector('.mrow');
 first.querySelector('input').value = text;
 // Am Handy keine Tastatur von selbst (siehe modal)
 if (isTouch()) mShowBar(first); else mFocus(first);
 const listening = new AbortController();
 const once = { signal: listening.signal };
 modalEl.querySelector('[data-pick=cat]').addEventListener('change', event => {
  const chosen = getBereich(event.target.value);
  box.style.setProperty('--c', chosen ? chosen.color : GRAY);
 });
 // Vor dem Schließen die Karten lesen (danach ist das Popup leer)
 modalEl.addEventListener('click', event => {
  if (event.target.closest('.btn.pri')) result = mReadCards(box);
  const add = event.target.closest('[data-madd]');
  if (add) { event.stopPropagation(); mAdd(box.querySelector('.mrow.cur') || mRows(box).at(-1), add.dataset.madd); return; }
  const remove = event.target.closest('[data-mrow="rm"]');
  if (remove) { event.stopPropagation(); mRemove(remove.closest('.mrow')); }
 }, { capture: true, signal: listening.signal });
 // Tippen auf „+ davor/danach“ soll die Tastatur nicht erst zu- und dann wieder aufklappen
 modalEl.addEventListener('pointerdown', event => { if (event.target.closest('[data-madd]')) event.preventDefault(); }, once);
 modalEl.addEventListener('focusin', event => {
  const row = event.target.closest && event.target.closest('.mrow');
  if (row && !row.classList.contains('cur')) mShowBar(row);
 }, once);
 modalEl.addEventListener('keydown', event => {
  const input = event.target;
  const row = input.closest && input.closest('.mrow');
  if (!row) return;
  if (event.key === 'Enter') {
   event.preventDefault();
   event.stopPropagation();
   if (!input.value.trim()) { modalEl.querySelector('.btn.pri').click(); return; }
   mAddCard(row.closest('.mcard'));
  } else if (event.key === 'Backspace' && !input.value) {
   event.preventDefault();
   mRemove(row);
  }
 }, once);
 const r = await pending;
 listening.abort();
 if (r.v !== 'ok' || !result.length) return false;
 undoSnapshot = snapshot();
 const today = state.view === 'heute';
 const [cat, area] = r.vals.place.split('|');
 const now = Date.now();
 result.forEach((entry, i) => {
  // created + i: die To-Dos stehen in der Spalte in der Reihenfolge, in der sie getippt wurden
  const created = createTask(entry.t, { goal: true, cat: cat || null, area: area || null, today, backlog: !!r.vals.bl && !today, created: now + i });
  if (isList(created)) entry.pre.forEach(e => addListItem(created, e.t));
  else createPreTasks(created, entry.pre, today);
 });
 save();
 render();
 return true;
}
async function newTaskDialog(text = '', place = currentPlace()) {
 if (isNarrow()) return newTasksDialogMobile(text, place);
 const bereich = getBereich(place.split('|')[0]);
 const pending = modal(`<h2>Neues To-Do</h2>
  ${placePickerHtml(place)}
  <label class="opt"><input type="checkbox" name="bl"> Erst mal ins Backlog</label>
  <div class="ncard" style="--c:${bereich ? bereich.color : GRAY}">
   <div class="nhead"><span class="ncheck" aria-hidden="true"></span><input class="field ntitle" name="text" value="${esc(text)}" placeholder="Was ist zu tun?" autocomplete="off" enterkeyhint="done" aria-label="Titel"></div>
   <div class="nlist"></div>
  </div>
  <p class="prehint">Enter: nächstes Unter-To-Do · Tab: kommt davor (eine Ebene tiefer) · Umschalt+Tab: zurück · Enter in leerer Zeile: fertig</p>
  <div class="btns">${buttonHtml('ok', 'Anlegen', 'pri')}</div>`);
 const modalEl = $('#modal');
 const list = modalEl.querySelector('.nlist');
 refreshNewRows(list);
 // Die Zuhörer gelten nur für dieses Popup (sonst sammeln sie sich bei jedem Öffnen an)
 const listening = new AbortController();
 const once = { signal: listening.signal };
 // Farbe der Karte folgt dem gewählten Bereich
 modalEl.querySelector('[data-pick=cat]').addEventListener('change', event => {
  const chosen = getBereich(event.target.value);
  modalEl.querySelector('.ncard').style.setProperty('--c', chosen ? chosen.color : GRAY);
 });
 modalEl.addEventListener('click', event => {
  const strip = event.target.closest('.nins');
  if (strip) { event.stopPropagation(); addNewRow(list, strip, +strip.dataset.nlevel); return; }
  const remove = event.target.closest('[data-nrow="rm"]');
  if (remove) {
   event.stopPropagation();
   const row = remove.closest('.nrow');
   row.remove();
   refreshNewRows(list);
  }
 }, { capture: true, signal: listening.signal });
 modalEl.addEventListener('keydown', event => {
  const input = event.target;
  if (input.name === 'text' && event.key === 'Enter') {
   event.preventDefault();
   event.stopPropagation();
   const first = list.querySelector('.nrow input');
   if (first) first.focus();
   else addNewRow(list, list.querySelector('.nins'), 0);
   return;
  }
  const row = input.closest && input.closest('.nrow');
  if (!row) return;
  const level = +row.dataset.l;
  if (event.key === 'Enter') {
   event.preventDefault();
   event.stopPropagation();
   if (!input.value.trim()) { modalEl.querySelector('.btn.pri').click(); return; }
   // Neue Zeile auf gleicher Ebene, hinter allem, was zu dieser Zeile gehört
   const rows = [...list.querySelectorAll('.nrow')];
   let j = rows.indexOf(row);
   while (j + 1 < rows.length && +rows[j + 1].dataset.l > level) j++;
   addNewRow(list, rows[j], level);
  } else if (event.key === 'Tab') {
   event.preventDefault();
   event.stopPropagation();
   row.dataset.l = event.shiftKey ? Math.max(0, level - 1) : level + 1;
   refreshNewRows(list);
   input.focus();
  } else if (event.key === 'Backspace' && !input.value) {
   event.preventDefault();
   const rows = [...list.querySelectorAll('.nrow')];
   const previous = rows[rows.indexOf(row) - 1];
   row.remove();
   refreshNewRows(list);
   (previous ? previous.querySelector('input') : modalEl.querySelector('.ntitle')).focus();
  }
 }, once);
 const r = await pending;
 listening.abort();
 if (r.v !== 'ok' || !r.vals.text) return false;
 undoSnapshot = snapshot();
 // Im Tab „Heute“ angelegte To-Dos kommen gleich nach „Heute“
 const today = state.view === 'heute';
 const [cat, area] = r.vals.place.split('|');
 const created = createTask(r.vals.text, { goal: true, cat: cat || null, area: area || null, today, backlog: !!r.vals.bl && !today });
 // Titel „Liste: …“: die Zeilen werden Punkte der Liste statt Unter-To-Dos
 if (isList(created)) r.vals._pre.forEach(entry => addListItem(created, entry.t));
 else createPreTasks(created, r.vals._pre, today);
 save();
 render();
 return true;
}
