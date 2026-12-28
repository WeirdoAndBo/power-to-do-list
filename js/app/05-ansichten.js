// Meine Power-Liste, Teil 05: Ansichten: alles, was HTML baut (Karten, Spalten, Tagesplan), und render().
// Alle Teile teilen sich einen Namensraum; die Reihenfolge steht in index.html (siehe DEVELOPING.md).
/* ---------- Bausteine für Auswahlfelder ---------- */
// <option>-Liste von To-Dos, Ziele mit ◆ davor
function taskOptionsHtml(tasks, selectedId) {
 return tasks.map(task => `<option value="${task.id}"${task.id === selectedId ? ' selected' : ''}>`
  + `${task.goal ? '◆ ' : ''}${esc(task.t)}</option>`).join('');
}
// <option>-Liste der Kategorien eines Bereichs
function kategorieOptionsHtml(bereichId, selectedId) {
 const bereich = getBereich(bereichId);
 if (!bereich) return '';
 return bereich.subs.map(k => `<option value="${k.id}"${k.id === selectedId ? ' selected' : ''}>${esc(katName(k))}</option>`).join('');
}
// Auswahl „Wohin“: erst Bereich, dann Kategorie (nur die des gewählten Bereichs;
// ohne Kategorien wird die zweite Auswahl ausgeblendet). Das Ergebnis steht im
// versteckten Feld name="place" als „bereichId|kategorieId“.
function placePickerHtml(selected) {
 const [bereichId, kategorieId] = selected.split('|');
 const bereich = getBereich(bereichId);
 const bereichOptions = state.cats.map(b => `<option value="${b.id}"${b.id === bereichId ? ' selected' : ''}>${esc(b.name)}</option>`).join('')
  + `<option value=""${!bereich ? ' selected' : ''}>Ohne Bereich</option>`;
 const showKategorie = bereich && bereich.subs.length;
 return `<div class="pick"><input type="hidden" name="place" value="${esc(selected)}">`
  + `<label class="lbl">Bereich</label><select class="field" data-pick="cat">${bereichOptions}</select>
 <div class="pkat"${showKategorie ? '' : ' hidden'}><label class="lbl">Kategorie</label>`
  + `<select class="field" data-pick="kat">${kategorieOptionsHtml(bereichId, kategorieId)}</select></div></div>`;
}

/* ---------- Ansichten ----------
   Jede Funktion hier gibt ein Stück HTML als Text zurück. Die Variable `color` ist
   die Farbe des Bereichs; sie landet als CSS-Variable --c im HTML. */

// Kontur eines wiederholten To-Dos: zwei halbkreisförmige Pfeile im Uhrzeigersinn, fast geschlossen (kleine Lücken links und rechts)
const ICON_REPEAT_RING = '<svg class="repsvg" viewBox="0 0 24 24" aria-hidden="true"><circle class="rfill" cx="12" cy="12" r="8"/>'
 + '<path class="rarrows" d="M1.99 10.05A10.2 10.2 0 0 1 21.85 9.36M18.55 6.04L21.85 9.36L23.07 4.84M22.01 13.95A10.2 10.2 0 0 1 2.15 14.64M5.45 17.96L2.15 14.64L0.93 19.16"/></svg>';
// Runder Abhak-Knopf
// Ein wichtiges To-Do (task.important) hat einen signalroten Kreis (.imp)
// In der Bibliothek (inBibliothek) steht statt des Knopfs nur ein Punkt, bei Listen der Fortschrittsring als reine Anzeige
const bibDotHtml = color => `<span class="bibdot" style="--c:${color}" aria-hidden="true"></span>`;
const bibMarkHtml = (task, color) => isList(task) ? listRingHtml(task, color, listPoints(task).length, listPoints(task).filter(item => item.done).length, false) : bibDotHtml(color);
function checkButtonHtml(task, color) {
 // Offene Listen haben statt des Kreises einen Fortschrittsring (listRingHtml)
 // Wiederholte Listen: Kontur wie beim wiederholten To-Do (zwei Pfeile), innen das Listensymbol
 const repList = isList(task) && !isCard(task) && isRepeating(task);
 if (isList(task) && !isCard(task) && !task.done && !repList) return listRingHtml(task, color, listPoints(task).length, listPoints(task).filter(item => item.done).length);
 const imp = task.important && !task.done;
 // Wiederholte To-Dos: Statt der Kreislinie zwei halbrunde Pfeile (Symbol für Wiederholung)
 const rep = isRepeating(task);
 // Getimte To-Dos: Kreis mit Uhrzeigern (abgehakt verschwinden die Zeiger, das Häkchen erscheint)
 const timed = !rep && hasDue(task);
 return `<button class="check${imp ? ' imp' : ''}${rep ? ' rep' : ''}${timed ? ' due' : ''}" role="checkbox" aria-checked="${!!task.done}"`
  + ` aria-label="${task.done ? 'Wieder öffnen' : 'Abhaken'}: ${imp ? 'Wichtig: ' : ''}${rep ? `Wiederholt (${repText(task.rep)}): ` : ''}${timed ? `Getimt (${dueText(task.due)}): ` : ''}${esc(task.t)}"`
  + ` data-act="check" data-id="${task.id}" style="--c:${color}">${rep ? ICON_REPEAT_RING : ''}${repList ? ICON_REPEAT_LIST : ''}${timed ? ICON_CLOCK_HANDS : ''}${ICON_TICK}</button>`;
}
// Zeiger der Uhr im Abhak-Knopf eines getimten To-Dos (der Kreis ist die normale Kreislinie)
const ICON_CLOCK_HANDS = '<svg class="duesvg" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6.8V12l3.4 2.2"/></svg>';
// Datum klein unter dem Titel eines getimten To-Dos (nicht im Tagesplan, dort steht es schon in seiner Tagesspalte)
const dueLabelHtml = task => isTimed(task) && state.view !== 'heute'
 ? `<small class="duelbl${task.due <= todayKey() ? ' duenow' : ''}">${ICON_CLOCK_TINY}${esc(dueText(task.due))}</small>` : '';
// Vor dem Freischaltdatum steht klein darunter, ab wann es frei ist, auch im Tagesplan
const ICON_LOCK_TINY = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="10.5" width="16" height="11" rx="2.5"/><path d="M7.5 10.5V7a4.5 4.5 0 0 1 9 0v3.5"/></svg>';
const lockLabelHtml = task => isLocked(task) ? `<small class="duelbl locklbl">${ICON_LOCK_TINY}${esc(unlockText(task.sperreBis))}</small>` : '';
const ICON_CLOCK_TINY = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M12 7v5l3 2"/></svg>';
const ICON_REPEAT_LIST = `<svg class="replsvg" viewBox="0 0 24 24" aria-hidden="true"><g class="ricon">${'<path d="M9.6 8.5h6M9.6 12h6M9.6 15.5h6M7 8.5h.01M7 12h.01M7 15.5h.01"/>'}</g></svg>`;
// Wiederholte Themenkarte: kleine Pfeile und die Tage unter dem Namen (wie das Datum bei getimten). Ist nichts mehr
// offen, steht der Abhak-Knopf mit den Pfeilen vorn im Kopf, unter dem Namen dann nur die Tage (withIcon = false).
const repeatLabelHtml = (card, withIcon) => `<small class="duelbl replbl" role="img" aria-label="Wiederholt sich: ${esc(repText(card.rep))}" title="${esc(repText(card.rep, true))}">${withIcon ? ICON_REPEAT_TINY : ''}${esc(repDaysText(card.rep))}</small>`;
/* Fortschrittsring einer Liste (Progress Ring). Eine gestrichelte Kreislinie mit so vielen Strichen, wie die
   Liste Punkte hat; abgehakte Punkte sind farbig gefüllt, im Uhrzeigersinn ab oben. In der Mitte steht leicht
   durchsichtig ein Listensymbol. Ab RING_MAX_DASHES Punkten wären die Striche zu kurz: dann ein durchgehender Ring,
   der sich füllt. Antippen hakt die ganze Liste ab wie bisher der Kreis (data-act="check").
   Auch der Kopf einer Themenkarte „Liste: …“ zeigt ihn (Striche = To-Dos der Karte); solange dort noch etwas offen
   ist, ist er nur Anzeige (asButton = false). Wichtig = roter Ring wie beim Kreis. */
const RING_MAX_DASHES = 24;
const ICON_LIST_SMALL = '<path d="M9.6 8.5h6M9.6 12h6M9.6 15.5h6M7 8.5h.01M7 12h.01M7 15.5h.01"/>';
function ringArc(from, to, r = 10) {
 const point = deg => { const a = (deg - 90) * Math.PI / 180; return `${(12 + r * Math.cos(a)).toFixed(2)} ${(12 + r * Math.sin(a)).toFixed(2)}`; };
 if (to - from >= 359.9) return `M12 ${12 - r}a${r} ${r} 0 1 1 0 ${2 * r}a${r} ${r} 0 1 1 0 ${-2 * r}`;
 return `M${point(from)}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${point(to)}`;
}
function listRingSvg(total, done) {
 let track = '', fill = '';
 if (!total) track = `<path class="rtrack" d="${ringArc(0, 360)}"/>`;
 else if (total > RING_MAX_DASHES) {
  track = `<path class="rtrack" d="${ringArc(0, 360)}"/>`;
  if (done) fill = `<path class="rdone" d="${ringArc(0, 360 * done / total)}"/>`;
 } else {
  const step = 360 / total;
  const gap = total === 1 ? 0 : Math.min(18, step * 0.32);
  for (let i = 0; i < total; i++) {
   const d = ringArc(i * step + gap / 2, (i + 1) * step - gap / 2);
   if (i < done) fill += `<path class="rdone" d="${d}"/>`; else track += `<path class="rtrack" d="${d}"/>`;
  }
 }
 return `<svg class="ringsvg" viewBox="0 0 24 24" aria-hidden="true">${track}${fill}<g class="ricon">${ICON_LIST_SMALL}</g></svg>`;
}
function listRingHtml(task, color, total, done, asButton = true) {
 const imp = task.important && !task.done;
 const tag = asButton ? 'button' : 'span';
 const state = total ? `${done} von ${total} erledigt` : 'noch leer';
 const attrs = asButton
  ? ` role="checkbox" aria-checked="false" aria-label="Ganze Liste abhaken: ${imp ? 'Wichtig: ' : ''}${esc(shownTitle(task))} (${state})" data-act="check" data-id="${task.id}" title="Liste: ${state}"`
  : ` role="img" aria-label="Liste: ${state}" title="Liste: ${state}"`;
 return `<${tag} class="check ring${imp ? ' imp' : ''}"${attrs} style="--c:${color}">${listRingSvg(total, done)}${asButton ? ICON_TICK : ''}</${tag}>`;
}
// Schalter „Heute“ auf Karten und (klein, mini = true) in der Übersicht.
// Nur zu sehen, wenn der Schalter „Planen“ an ist (state.planen), und ohne das Wort „Heute“.
// Umfasst der Planungszeitraum mehrere Tage, steht am eingeschalteten Schalter klein der Tag („Mo“).
// Antippen klappt dann die Tagesschalter auf (openDayPicker).
// previewDay = { key, id, on } solange eine kommende Wiederholung im Mehrtagesplan gezeichnet wird. Ihre
// Schalter zeigen dann diesen Tag und klappen die Tagesauswahl auf (data-act="repskip", openDayPicker).
let previewDay = null;
function todaySwitchHtml(task) {
 if (previewDay) {
  if (!state.planen) return '';
  if (task.id !== previewDay.id) return '';  // To-Dos einer wiederholten Themenkarte: Schalter nur am Kopf
  const { key, on } = previewDay;
  return `<button class="today hasday" role="switch" aria-checked="${on}" data-act="repskip" data-id="${previewDay.id}" data-day="${key}"`
   + ` aria-label="${esc(task.t)}: ${on ? `kommt ${dayLabel(key)} von selbst` : `${dayLabel(key)} ausgelassen`}" title="Tag wählen – die Wiederholung bleibt">`
   + `<span>${esc(dayLabel(key, true))}</span><i></i></button>`;
 }
 // Nur mit „Planungsmodus“ an, in der Übersicht und im Tagesplan gleich (Hauptschalter im Kopf)
 if (!state.planen) return '';
 // Ein wiederholtes To-Do, das nur zusätzlich an einem späteren Tag eingeplant ist (task.repExtra), zeigt diesen Tag
 const extra = task.today ? '' : repExtraOf(task).find(key => key > todayKey() && !isRepSkipped(task, key) && planWindow().includes(key)) || '';
 const planned = !!task.today || !!extra;
 const day = task.today ? shownDayOf(task) : extra;
 const showDay = planned && (planWindow().length > 1 || day !== todayKey());
 const what = planned ? dayLabel(day) : '';
 return `<button class="today${showDay ? ' hasday' : ''}" role="switch" aria-checked="${planned}"`
  + ` data-act="today" data-id="${task.id}" aria-label="${esc(task.t)}: ${planned ? `geplant für ${what}` : 'planen'}"`
  + ` title="${planWindow().length > 1 ? 'Tag wählen' : 'Für heute'} – mit allen Vorher-To-Dos">`
  + `${showDay ? `<span>${esc(dayLabel(day, true))}</span>` : ''}<i></i></button>`;
}
// Titel eines To-Dos. Doppeltipp = direkt hier bearbeiten (Enter speichert, Escape bricht ab),
// siehe startRename. Einmal antippen tut nichts, so lässt sich die Karte auch am Text anfassen und ziehen.
function titleHtml(task, noFold = false) {
 // Den Stand einer Liste zeigt der Fortschrittsring (listRingHtml), „Liste kopieren“ steht im Overlay ⋯ und im Rechtsklick-Menü. Hinter dem Titel steht ein kleiner Pfeil-Chip
 // (Dropdown-Chip), der die Punkte sofort auf- und zuklappt.
 // Im Chip steht vor dem Pfeil, wie viele Punkte erledigt sind (1/4)
 const listItems = listPoints(task);
 const count = `<small class="lcount">${listItems.filter(item => item.done).length}/${listItems.length}</small>`;
 const chip = isList(task) && !noFold
  ? ` <button type="button" class="lfold lchip${task.listClosed ? '' : ' lopen'}" data-act="lfold" data-id="${task.id}" aria-expanded="${!task.listClosed}"`
   + ` aria-label="${esc(shownTitle(task))}: Punkte ${task.listClosed ? 'aufklappen' : 'zuklappen'}" title="${task.listClosed ? 'Punkte zeigen' : 'Punkte zuklappen'}">${listItems.length ? count : ''}${ICON_CHEVRON}</button>`
  : '';
 return `<span class="t" data-act="rename" data-id="${task.id}" tabindex="0" role="button" title="Doppelt tippen: Text bearbeiten" aria-label="${esc(task.t)} – Text bearbeiten (doppelt tippen)">${linkText(shownTitle(task))}</span>${chip}`;
}
// Themenkarte ein- oder ausklappen (Pfeil rechts im Kopf)
function toggleCardFold(id) {
 const card = getTask(id);
 if (!isCard(card)) return;
 if (card.closed) delete card.closed; else card.closed = true;
 save();
 render();
 document.querySelector(`.cfold[data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
}
// Liste ein- oder ausklappen (Pfeil-Chip hinter dem Titel)
function toggleListFold(id) {
 const task = getTask(id);
 if (!task || !isList(task)) return;
 if (listHasChainFold(id)) { toggleListAndChain(id); return; }
 task.listClosed = !task.listClosed;
 if (!task.listClosed) delete task.listClosed;
 save();
 render();
}
// Eine Liste, an der in „Nur Startklares“ eingeklappte To-Dos hängen, hatte zwei Pfeile (Liste und Kette).
// Jetzt steht nur noch der Pfeil der Kette (mit Anzahl) da; er klappt Listenpunkte und Kette zusammen auf und zu.
// Offen = Punkte oder Kette sichtbar; Zuklappen schließt beides, Aufklappen öffnet beides.
const listHasChainFold = id => !!document.querySelector(`.titem[data-id="${CSS.escape(id)}"]>.trow .fcount`);
const listChainOpen = task => foldOpen.has(task.id) || !task.listClosed;
function toggleListAndChain(id) {
 const task = getTask(id);
 if (!task) return;
 if (listChainOpen(task)) { foldOpen.delete(id); task.listClosed = true; }
 else { foldOpen.add(id); delete task.listClosed; }
 save();
 render();
}
// Liste unter einem Listen-To-Do, Punkte in der Reihenfolge von listShownOrder: Abhakliste = offene oben, erledigte
// blass und durchgestrichen darunter; Anhakliste (isPickList) = angehakte fett oben, die übrige Sammlung darunter.
// Zwischenüberschriften („---Klamotten“) ohne Kästchen, in Großbuchstaben und in der Farbe des Bereichs.
// Ganz unten ein Feld für den nächsten Punkt (Enter = hinzufügen und gleich weiter). Punkt doppelt antippen = Text
// bearbeiten (leer = löschen). Einmal auf den Titel einer Liste tippen klappt die Punkte ein oder aus
// (toggleListFold). Optionales Feld task.listClosed (fehlt = offen); es wird wie alle Felder auf andere Geräte mitgenommen.
function listHtml(task, color) {
 if (!isList(task) || task.listClosed) return '';
 const pick = isPickList(task);
 // An- bzw. Abgehaktes gesammelt: feine Linie unter dem letzten angehakten bzw. über dem ersten abgehakten Punkt
 const shownItems = listShownOrder(task);
 const checked = listGathered(task) ? shownItems.filter(item => item.done && !isListHeading(item)) : [];
 const sepAfter = pick ? (checked.length < shownItems.length ? checked.at(-1) : null) : null;
 const sepBefore = !pick && checked.length < shownItems.length ? checked[0] : null;
 const del = item => `<button class="mini del ldel" data-act="ldel" data-id="${task.id}" data-i="${item.id}" aria-label="${esc(item.t)} aus der Liste löschen" title="Löschen">${ICON_TRASH}</button></div>`;
 const itemsHtml = shownItems.map(item => isListHeading(item)
  ? `<div class="litem lhead" data-i="${item.id}">`
   + `<span class="lt" data-act="lren" data-id="${task.id}" data-i="${item.id}" tabindex="0" role="button" title="Doppelt tippen: Text bearbeiten" aria-label="Zwischenüberschrift ${esc(headingText(item))} – Text bearbeiten (doppelt tippen)">${linkText(headingText(item))}</span>` + del(item)
  : `<div class="litem${item.done ? (pick ? ' lon' : ' ldone') : ''}${item === sepAfter ? ' lsep' : ''}${item === sepBefore ? ' lsepb' : ''}" data-i="${item.id}">`
   + `<button class="lcheck" role="checkbox" aria-checked="${!!item.done}" data-act="lcheck" data-id="${task.id}" data-i="${item.id}" aria-label="${esc(item.t)} ${item.done ? (pick ? 'nicht mehr anhaken' : 'wieder öffnen') : (pick ? 'anhaken' : 'abhaken')}">${ICON_TICK}</button>`
   + `<span class="lt" data-act="lren" data-id="${task.id}" data-i="${item.id}" tabindex="0" role="button" title="Doppelt tippen: Text bearbeiten" aria-label="${esc(item.t)} – Text bearbeiten (doppelt tippen)">${linkText(item.t)}</span>` + del(item)).join('');
 const add = task.done ? '' : `<textarea class="tinput linput" rows="1" data-id="${task.id}" placeholder="+ Punkt" enterkeyhint="done" aria-label="Neuer Punkt in ${esc(shownTitle(task))}. Mit --- davor wird er eine Zwischenüberschrift" autocomplete="off"></textarea>`;
 return `<div class="llist" data-act="none" data-list="${task.id}"${pick ? ' data-mode="pick"' : ''} style="--c:${color}">${itemsHtml}${add}</div>`;
}
// Liste als Text, z. B. „Baumarkt“ und darunter „- Schrauben“, in derselben Reihenfolge wie auf der Karte.
// Erledigte (Abhakliste) bzw. angehakte (Anhakliste) Punkte mit „✓“. Zwischenüberschriften in Großbuchstaben
// mit einer Leerzeile davor.
function listAsText(task) {
 const lines = [shownTitle(task)];
 listShownOrder(task).forEach(item => {
  if (isListHeading(item)) lines.push('', headingText(item).toUpperCase());
  else lines.push((item.done ? '✓ ' : '- ') + item.t);
 });
 return lines.join('\n');
}
// In die Zwischenablage. Am Handy robuster. Erst navigator.clipboard (gibt es nur bei https), sonst ein
// unsichtbares Textfeld mit execCommand (so wie es auch iPhones annehmen). Klappt beides nicht, zeigt
// copyList den Text in einem Popup zum Selbst-Kopieren.
function copyViaTextarea(text) {
 const previous = document.activeElement;
 const area = document.createElement('textarea');
 area.value = text;
 area.setAttribute('readonly', '');                    // keine Tastatur am Handy
 area.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px;border:0;padding:0';
 document.body.append(area);
 let ok = false;
 try {
  area.focus({ preventScroll: true });
  area.select();
  area.setSelectionRange(0, text.length);              // iPhone markiert sonst nichts
  ok = document.execCommand('copy');
 } catch (e) {}
 area.remove();
 getSelection()?.removeAllRanges();
 previous?.focus?.({ preventScroll: true });
 return ok;
}
async function copyText(text) {
 // writeText muss direkt im Tippen aufgerufen werden (vor jedem await), sonst lehnt das iPhone ab
 if (navigator.clipboard?.writeText) {
  try {
   await navigator.clipboard.writeText(text);
   return true;
  } catch (e) {}
 }
 return copyViaTextarea(text);
}
async function copyList(taskId) {
 const task = getTask(taskId);
 if (!isList(task)) return;
 const count = listPoints(task).length;
 const text = listAsText(task);
 if (await copyText(text)) {
  toast(`Liste kopiert (${count} ${count === 1 ? 'Punkt' : 'Punkte'}).`, false, true);
  return;
 }
 // Notlösung: Text markiert zeigen, dann geht „Kopieren“ über das Menü des Handys
 const shown = modal(`<h2>Liste kopieren</h2>
  <p>Automatisch ging es hier nicht. Der Text ist markiert: gedrückt halten und „Kopieren“ wählen.</p>
  <textarea class="field copyarea" readonly rows="${Math.min(10, count + 2)}" aria-label="Liste als Text">${esc(text)}</textarea>`);
 const area = $('#modal .copyarea');
 if (area) { area.focus({ preventScroll: true }); area.select(); area.setSelectionRange(0, text.length); }
 await shown;
}
const listItem = (task, itemId) => (task && task.list || []).find(item => item.id === itemId);
function focusListInput(taskId) {
 const input = document.querySelector(`.linput[data-id="${taskId}"]`);
 if (input) input.focus();
 return !!input && document.activeElement === input;
}
function addListItem(task, text) {
 ensureList(task);
 task.list.push({ id: uid(), t: text, done: false });
}
function toggleListItem(taskId, itemId) {
 const item = listItem(getTask(taskId), itemId);
 if (!item || isListHeading(item)) return;
 undoSnapshot = snapshot();
 item.done = !item.done;
 save();
 render();
}
async function deleteListItem(taskId, itemId) {
 const item = listItem(getTask(taskId), itemId);
 if (!item || !await confirmDelete('Punkt löschen?', `„${esc(item.t)}“ wird aus der Liste gelöscht.`)) return;
 const task = getTask(taskId);
 undoSnapshot = snapshot();
 task.list = task.list.filter(item => item.id !== itemId);
 save();
 render();
 toast('Punkt gelöscht.', true);
}
// Feld „+ Punkt“ ist ein mehrzeiliges Textfeld (textarea), das mit dem Text wächst. So bleibt ein langer
// Punkt beim Tippen ganz lesbar. Zeilenumbrüche gibt es nicht (Enter fügt hinzu, eingefügte Umbrüche = Leerzeichen).
document.addEventListener('input', event => {
 const field = event.target;
 if (field.matches && field.matches('textarea.linput')) growWithoutBreaks(field);
});
// Feld „+ Punkt“: Enter fügt hinzu und bleibt im Feld, Escape oder Enter im leeren Feld beendet
function fieldListItemKeys(event) {
 const input = event.target;
 if (!input.classList || !input.classList.contains('linput')) return;
 event.stopPropagation();
 if (event.key === 'Escape') { input.value = ''; fitEditField(input); input.blur(); return; }
 if (event.key !== 'Enter') return;
 event.preventDefault();
 const text = input.value.trim();
 const task = getTask(input.dataset.id);
 if (!text || !task) { input.blur(); return; }
 input.value = '';
 undoSnapshot = snapshot();
 addListItem(task, text);
 save();
 render();
 focusListInput(task.id);
}
document.addEventListener('focusout', event => {
 const input = event.target;
 if (!input.classList || !input.classList.contains('linput')) return;
 const text = input.value.trim();
 const task = getTask(input.dataset.id);
 if (!text || !task) return;
 input.value = '';
 undoSnapshot = snapshot();
 addListItem(task, text);
 save();
 setTimeout(render);
});
// Backlog-Abschnitt einer Spalte, wie „Zeitnah“ aufgebaut (gleiche Karten), aber einklappbar.
// Karten lassen sich zwischen Zeitnah und Backlog hin und her ziehen (auch auf die zugeklappte Überschrift).
function backlogSectionHtml(bereich, kategorie, count, inner) {
 const key = bereich.id + '|' + kategorie.id;
 return `<details class="blsec zsec zone" data-drop="zone" data-cat="${bereich.id}" data-area="${kategorie.id}" data-bl="1" data-k="${esc(key)}"${openBacklogs.has(key) ? ' open' : ''}>`
  + `<summary class="zlabel">Backlog · ${count}</summary>${inner}</details>`;
}
/* Abschnitte „Regelmäßig“ und „Getimt“ unter Zeitnah, über dem Backlog: genauso einklappbar wie der Backlog
   (zugeklappt stehen die drei Überschriften dicht untereinander). Auf- und zugeklappt merkt sich openBacklogs
   (Schlüssel mit Vorsilbe, z. B. „regel:arbeit|akq“). Ziehen auf die Überschrift legt eine Karte nach Zeitnah.
   data-sec an der Liste: Hineinziehen sortiert eine von Hand herausgezogene Karte wieder ein (placeInSection). */
function zoneSectionHtml(bereich, kategorie, which, label, cls, cards, emptyText, collapse) {
 const key = `${which}:${bereich.id}|${kategorie.id}`;
 const inner = cards.length ? cards.map(c => todoCardHtml(c, bereich.color, { collapse })).join('')
  : `<div class="empty" style="--c:${bereich.color}">${emptyText}</div>`;
 return `<details class="blsec zsec ${cls}" data-k="${esc(key)}"${openBacklogs.has(key) ? ' open' : ''}>`
  + `<summary class="zlabel">${label} · ${cards.length}</summary>`
  + `<div class="list zone" data-drop="zone" data-cat="${bereich.id}" data-area="${kategorie.id}" data-bl="0" data-sec="${which}">${inner}</div></details>`;
}
// Unsichtbarer Streifen zwischen den Karten einer Spalte: neues To-Do ganz oben (eigene Karte) an dieser Stelle.
// Die Frage aus dem Eingabefeld steht beim Drüberfahren klein neben dem „+“ (insertLabelHtml).
const ROOT_QUESTION = 'Neues To-Do';
// Am Handy gibt es das Wort „zeitnah“ nicht. Was nicht im Backlog liegt, ist einfach dran.
// wideNarrow(a, b) zeigt a am Desktop und b am Handy (CSS-Klassen .wide/.narrow, Grenze 600px).
const wideNarrow = (wide, narrow) => `<span class="wide">${wide}</span>` + (narrow ? `<span class="narrow">${narrow}</span>` : '');
const BACK_FROM_BACKLOG = wideNarrow('in Zeitnah', 'aus dem Backlog');
const insertLabelHtml = question => `<span aria-hidden="true">+</span><em aria-hidden="true">${esc(question)}</em>`;
function insertRootHtml(bereich, kategorie, afterId, backlog = false) {
 return `<div class="insroot"><button class="ins" data-act="insroot" data-cat="${bereich.id}" data-area="${kategorie.id}" data-bl="${backlog ? 1 : 0}" data-after="${afterId || ''}"`
  + ` style="--c:${bereich.color}" aria-label="Hier ein neues To-Do in ${esc(kategorie.name || bereich.name)} anlegen">${insertLabelHtml(ROOT_QUESTION)}</button></div>`;
}
// Kleiner Papierkorb-Knopf für Listenzeilen (Erledigt, Heute geschafft, Danach dran)
function deleteMiniHtml(task) {
 return `<button class="mini del" data-act="del" data-id="${task.id}" aria-label="${esc(task.t)} löschen">${ICON_TRASH}</button>`;
}
// Aufklappbarer Kasten „Erledigt · N“
// Erledigte To-Dos stehen wie in „Heute“ auf eigenen Karten (das Häkchen ist so sichtbar), mit dem
// Thema ihrer Karte klein darunter; der Text ist durchgestrichen und grau.
// ⋯ vor dem Mülleimer öffnet die Einstellungen (itemOverlay), auch Doppeltipp auf den Text
function doneRowHtml(task, color) {
 const card = cardOf(task);
 const name = !card || card === task ? '' : hasHead(card) ? card.t : state.view === 'heute' ? belongsTo(task, card) : '';
 const label = name ? `<small class="hlabel">${linkText(name)}</small>` : '';
 const menu = `<button class="mini dmenu" data-act="dmenu" data-id="${task.id}" aria-haspopup="dialog" aria-label="${esc(task.t)}: Einstellungen" title="Einstellungen">${ICON_DOTS}</button>`;
 return `<div class="drow dcard" style="--c:${color}">${checkButtonHtml(task, color)}<div class="dtext"><span class="dt" data-act="dren" data-id="${task.id}">${linkText(shownTitle(task))}</span>${label}</div>`
  + `${menu}${deleteMiniHtml(task)}</div>`;
}
// In den Spalten (asSection) sieht „Erledigt“ aus wie Regelmäßig, Getimt und Backlog, nur ausgegraut,
// und steht auch leer da. Auf- und zugeklappt merkt sich openBacklogs („done:…“).
// place = { cat, area }: ganz unten im aufgeklappten Kasten steht dann klein „Erledigt leeren“ (clearDone).
function doneBoxHtml(tasks, color, sectionKey = '', place = null) {
 if (!tasks.length && !sectionKey) return '';
 const clear = place && tasks.length ? `<button class="dclear" data-act="cleardone" data-cat="${place.cat}" data-area="${place.area}">Erledigt leeren</button>` : '';
 const rows = tasks.map(task => doneRowHtml(task, color)).join('') + clear;
 if (sectionKey) return `<details class="done blsec zsec zdone" data-k="${esc(sectionKey)}"${openBacklogs.has(sectionKey) ? ' open' : ''}>`
  + `<summary class="zlabel">Erledigt · ${tasks.length}</summary>${rows || `<div class="empty" style="--c:${color}">Noch nichts erledigt.</div>`}</details>`;
 return `<details class="done"><summary>Erledigt · ${tasks.length}</summary>${rows}</details>`;
}
/* ---------- Karte mit To-Dos ----------
   Oben ein dicker farbiger Rand, in dem der Fortschritt läuft. Darunter optional der Kopf (Titel ohne Kästchen;
   ein Kästchen erst, wenn keine offenen To-Dos mehr auf der Karte stehen). Dann die offenen To-Dos, das erste
   oben. Hängt ein To-Do am To-Do darüber, verbindet sie eine senkrechte Linie zwischen den Häkchen, und es ist
   ausgegraut, bis das darüber erledigt ist. ⋯ oben rechts: Kopf, Verschieben, Karte löschen.
   „Nur Startklares“ (collapse): ausgegraute To-Dos sind eingeklappt; der Pfeil neben dem Planungsschalter des
   To-Dos davor klappt sie auf (foldOpen, gilt nur für diese Sitzung). */
const foldOpen = new Set();
// Zeile eines To-Dos. o.up/o.down = Linie nach oben/unten, o.fold = Pfeil zum Aufklappen
// o.depth = Einrückung (Zweig), o.rails = Linien weiter links, die durch die Zeile laufen, [Spalte, Art] (siehe rowTree)
// Wiederholtes, das für heute abgehakt ist, aber wiederkommt (doneUntilNext): In der Übersicht (Spalten) sieht es
// offen aus, wie ein ganz normales regelmäßiges To-Do. Abgehakt sieht man es nur im Tagesplan („Heute geschafft“).
// Gezeichnet wird eine offene Kopie, gespeichert bleibt das echte To-Do abgehakt. Erst am letzten fälligen Tag
// abgehakt, ist es überall abgehakt und steht in „Erledigt“.
const looksOpen = task => state.view !== 'heute' && doneUntilNext(task);
const asShown = task => looksOpen(task) ? { ...task, done: false, doneAt: null } : task;
function todoItemHtml(task, color, o = {}) {
 task = asShown(task);
 const rails = o.rails || [];
 const bib = !task.done && inBibliothek(task);
 // Ein einzelner Eintrag auf seiner Karte braucht keinen Punkt davor, eine Liste behält ihren Ring
 const solo = bib && !isList(task) && !isTheme(cardOf(task)) && openTodosOf(cardOf(task)).length === 1;
 const cls = `${isWaiting(task) ? ' wait' : ''}${task.done ? ' tdone' : ''}${o.up ? ' lku' : ''}${o.down ? ' lkd' : ''}${o.mirror ? ' mirror' : ''}${o.depth ? ' ind' : ''}${rails.length ? ' rails' : ''}`;
 const railHtml = rails.map(([col, kind]) => `<i class="rl r${kind}" style="--r:${col}${(o.depth || 0) - col > 1 ? `;--w:${o.depth - col}` : ''}" aria-hidden="true"></i>`).join('');
 const railsOn = rails.filter(([, kind]) => kind !== 'end' && kind !== 'knot');
 // In einer Liste unter dem To-Do laufen die Linien senkrecht weiter
 const list = railsOn.length ? listHtml(task, color).replace(/^<div class="llist"([^>]*)>/, m => m + railsOn.map(([col]) => `<i class="rl rfull" style="--r:${col}" aria-hidden="true"></i>`).join('')) : listHtml(task, color);
 return `<div class="titem${cls}" data-id="${task.id}" style="--c:${color}${o.depth ? `;--d:${o.depth}` : ''}">${tagLinesHtml(task, 'tagl')}<div class="trow">${railHtml}${o.num || ''}${solo ? '' : bib ? bibMarkHtml(task, color) : checkButtonHtml(task, color)}`
  + `<div class="ttext" data-act="rename" data-id="${task.id}"><h3>${titleHtml(task, !!o.fold)}${o.fold || ''}</h3>${dueLabelHtml(task)}${lockLabelHtml(task)}${o.headLabel || ''}</div>`
  + `${task.done || o.pack || bib ? '' : todaySwitchHtml(task)}${o.pack ? '' : fokusPlayFor(task, o)}</div>${list}</div>`;
}
// Play-Knopf für den Fokusmodus rechts an offenen To-Dos und Päckchen im Tagesplan, nur am heutigen Tag. An späteren
// Tagen steht keiner, weder an Geplantem noch an kommenden Wiederholungen (previewDay).
function fokusPlayFor(task, o = {}) {
 return state.view === 'heute' && !task.done && !previewDay && !o.mirror && shownDayOf(task) === todayKey() ? fokusPlayHtml(task) : '';
}
/* ---------- Gespiegelte To-Dos (Abhängigkeiten sichtbar machen) ----------
   Hängt ein To-Do über „Erst freischalten nach …“ an einem anderen To-Do X (auf einer anderen Karte), steht X direkt
   über ihm wie ein ganz normales Kettenglied, mit Linie. Ist X selbst noch ausgegraut (in seiner Kette oder mit
   eigener Abhängigkeit), stehen auch alle noch offenen To-Dos davor dabei, das Erste zuerst.
   kein eigenes Aussehen, keine Einrückung. Der Spiegel ist ein normales .titem mit der Klasse .mirror.
   Er ist keine Kopie: dieselbe ID, Abhaken, Planungsschalter und Bearbeiten (Doppeltipp) wirken auf dasselbe To-Do,
   also an beiden Stellen. Gespeichert wird nichts, der Spiegel entsteht beim Zeichnen aus needs: Datenformat,
   Sicherung und Synchronisation bleiben gleich, Löschen (deleteTask nimmt X aus allen needs) lässt ihn verschwinden.
   Nicht gespiegelt werden die eigene Kettenlinie (aboveId) und To-Dos derselben Karte (die stehen schon da).
   Ziehen geht nur am Original (NO_DRAG), „+“-Linien beim Drüberfahren gibt es am Spiegel nicht (rowSpot). */
// present = IDs, die in dieser Kette schon dastehen (werden nicht noch einmal gespiegelt). Gespiegelt wird jedes
// offene Vorher-To-Do, das hier nicht schon steht, auch von derselben Karte (im Tagesplan fehlt z. B. ein Glied,
// das nicht für heute geplant ist). Ohne present: alles außer der eigenen Karte.
function mirrorIds(task, aboveId, present = null) {
 if (!task || task.done || isCard(task)) return [];
 const ids = [];
 const home = cardOf(task);
 const seen = new Set([task.id]);
 const here = id => present ? present.has(id) : !!home && cardOf(getTask(id)) === home;
 // Tiefensuche über offene needs: erst alles davor, dann das To-Do selbst. seen schützt vor Kreisen
 // (die eigentlich nicht entstehen können, nach einem Abgleich zweier Geräte aber denkbar sind).
 const visit = id => {
  if (seen.has(id) || here(id)) return;
  seen.add(id);
  const other = getTask(id);
  if (!other || other.done || isCard(other)) return;
  openNeeds(other).forEach(visit);
  ids.push(id);
 };
 openNeeds(task).filter(x => x !== aboveId).forEach(visit);
 return ids;
}
// Desktop: Die „+“-Linien davor/danach/parallel schweben über dem Zwischenraum (rowSpot, .rowins).
// Direkt hinter dem Text steht klein und grau ein Pfeil mit der Anzahl der eingeklappten Glieder. Er klappt die Kette auf und zu (toggleFold), wie bei einer Liste.
const foldButtonHtml = (task, count) => {
 const open = isList(task) ? listChainOpen(task) : foldOpen.has(task.id);
 return ` <span class="fcount${open ? ' fopen' : ''}" data-act="fold" data-id="${task.id}" role="button" tabindex="0" aria-expanded="${open}"`
  + ` aria-label="${open ? 'Folgende To-Dos einklappen' : `${count} folgende${count > 1 ? '' : 's'} To-Do${pluralS(count)} zeigen`}"`
  + ` title="${open ? 'Einklappen' : 'Was danach kommt'}">${ICON_CHEVRON}<small>${count}</small></span>`;
};
// Welche To-Dos stehen sichtbar auf der Karte? Jedes To-Do, das nicht wartet, ist ein „Anker“; wartende hängen
// am Anker darüber und sind mit collapse eingeklappt, solange der Anker nicht aufgeklappt ist (foldOpen).
// Steht ganz oben eines vor seinem Freischaltdatum, hängt es am ersten startklaren darunter.
function visibleTodos(todos, collapse) {
 const followers = new Map();
 const shown = [];
 let anchor = null;
 const firstReady = todos.find(t => !isWaiting(t));
 const above = [];
 todos.forEach(task => {
  const waits = isWaiting(task);
  if (waits && !anchor && firstReady && (above.length || isLocked(task))) {
   above.push(task);
   if (!collapse || foldOpen.has(firstReady.id)) shown.push(task);
   return;
  }
  if (!waits || !anchor) {
   anchor = task;
   followers.set(task.id, above.splice(0));
   shown.push(task);
   return;
  }
  followers.get(anchor.id).push(task);
  if (!collapse || foldOpen.has(anchor.id)) shown.push(task);
 });
 return { shown, followers };
}
/* Ordnet Zeilen [{ task, key }] zu Ketten und Zweigen (key = nur Zeilen mit gleichem key hängen zusammen) und gibt sie in
   der Reihenfolge von oben nach unten zurück. Für die Karten und den Fokusmodus (js/app/16-fokus.js). Jede Zeile bekommt:
   up / down = Linie vom Kreis nach oben / unten, depth = Einrückung, waits = hier steht etwas, worauf sie wartet,
   start = hier beginnt etwas Unabhängiges, rails = Linien links davon, [Spalte, Art]:
   'full' = senkrecht durch, 'tee' = durch, mit kurzer Linie zum eigenen Kreis, 'corner' = oberster Zweig, über dem nichts
   steht (vom Kreis nach links und nach unten), 'end' = unterster Zweig, unter dem nichts steht (von oben zum Kreis),
   'knot' = Punkt auf der Linie zwischen zwei Gruppen von Zweigen: Erst alles darüber, dann alles darunter. */
function rowTree(rows) {
 const needs = new Map(rows.map((row, j) => {
  const open = openNeeds(row.task);
  return [row, rows.slice(0, j).filter(r => r.key === row.key && open.includes(r.task.id))];
 }));
 rows.forEach(row => Object.assign(row, { up: false, down: false, start: false, rails: [], waits: needs.get(row).length > 0 }));
 let tree;
 while ((tree = orderTree(rows, row => needs.get(row), true)).knot) {
  // Überkreuzte Verbindungen gibt es nur mit Spiegeln oder im Tagesplan, wo Zeilen fehlen können
  const { knot } = tree;
  const after = (row, m) => needs.get(row).some(r => r === m || after(r, m));
  // Ein Spiegel, auf den nur ein Zweig wartet, steht in diesem Zweig: unter dem, worauf der Zweig sonst wartet
  let moved = false;
  for (const m of knot.filter(row => row.mirror && !needs.get(row).length)) {
   const next = knot.find(r => needs.get(r).includes(m));
   const others = next ? needs.get(next).filter(r => r !== m && !r.mirror && !after(r, m)) : [];
   if (!others.length) continue;
   needs.set(m, others);
   moved = true;
   break;
  }
  if (moved) continue;
  // Sonst zeigt nur das oberste, das auf dieselbe Zeile wartet, die Linie dorthin
  const x = knot.find(r => knot.filter(t => needs.get(t).includes(r)).length > 1);
  knot.filter(t => needs.get(t).includes(x)).slice(1).forEach(t => needs.set(t, needs.get(t).filter(r => r !== x)));
 }
 // Erste (at 0) bzw. letzte (at -1) Zeilen eines Teils: dort docken die Linien von oben bzw. nach unten an. Beginnt oder endet
 // ein Zweig selbst mit mehreren Zweigen, haben die schon eine gemeinsame Linie. Dann dockt nur deren Rand an, sonst
 // würden sich die Linien kreuzen.
 const rim = (node, at) => node.item || rim((node.par || node.ser).at(at), at);
 const edge = (node, at) => node.item ? [node.item] : node.par ? node.par.flatMap(n => edge(n, at)) : [rim(node, at)];
 const order = [];
 // fromAbove / toBelow = über dem ersten bzw. unter dem letzten Teil dieses Zweigs geht es weiter außen weiter
 const place = (node, depth, fromAbove = false, toBelow = false) => {
  if (node.item) { node.item.depth = depth; order.push(node.item); return; }
  if (node.par) { node.par.forEach(n => place(n, depth, fromAbove, toBelow)); return; }
  node.ser.forEach((part, i) => {
   const above = node.ser[i - 1], below = node.ser[i + 1];
   if (part.item) { place(part, depth); part.item.up = !!above; part.item.down = !!below; return; }
   const from = order.length;
   const joinsAbove = !!above || fromAbove, joinsBelow = !!below || toBelow;
   place(part, depth + 1, joinsAbove, joinsBelow);
   const block = order.slice(from);
   const ends = new Set([...joinsAbove ? edge(part, 0) : [], ...joinsBelow ? edge(part, -1) : []]);
   const first = joinsAbove ? 0 : block.findIndex(row => ends.has(row));
   const last = joinsBelow ? block.length - 1 : block.findLastIndex(row => ends.has(row));
   block.slice(first, last + 1).forEach((row, k) => row.rails.push([depth, !ends.has(row) ? 'full'
    : !above && k === 0 ? 'corner' : !below && k === last - first ? 'end' : 'tee']));
   if (above && above.par) block[0].rails.push([depth, 'knot']);
  });
 };
 (tree.par || [tree]).forEach(part => {
  const from = order.length;
  place(part, 0);
  order[from].start = true;
 });
 return order;
}
// Mehrere To-Dos untereinander, mit Linien zwischen verbundenen Nachbarn
// withHead (nur „Heute“): unter dem To-Do klein der Kopf seiner Karte. 'each' = unter jedem, 'first' = beim nächsten To-Do
// derselben Karte nicht noch einmal
// firstNum (Tagesplan): Positionszahl vor der ersten Zeile
// pack (Tagesplan): die ganze Themenkarte, deren To-Dos das sind. Ihr Name steht dann klein unter jedem To-Do, Schalter und
// Play-Knopf gibt es nur einmal für die ganze Karte (packSideHtml)
function todoRowsHtml(shown, followers, color, collapse, between = null, withHead = false, firstNum = '', pack = null) {
 /* Vor jedes To-Do kommen seine gespiegelten Vorher-To-Dos (mirrorIds), als normale Zeilen.
    Hängt an einer Zeile genau eine andere, ist das eine Kette (senkrechte Linie zwischen den Häkchen, gleiche
    Einrückung). Zweige sind leicht eingerückt und hängen an einer senkrechten Linie, die vom Häkchen des To-Dos davor
    kommt (Verzweigung) bzw. zum Häkchen des To-Dos danach führt (Zusammenführung), siehe rowTree.
    Gespiegelt wird pro Gruppe (auf der Karte: was zusammenhängt; im Tagesplan: die ganze Karte), nichts doppelt. */
 const groups = new Map();
 const rows = [];
 shown.forEach((task, i) => {
  const key = withHead ? 'plan' : chainGroup(task)[0].id;
  if (!groups.has(key)) groups.set(key, new Set());
  const present = groups.get(key);
  mirrorIds(task, null, present).forEach(id => { rows.push({ task: getTask(id), mirror: true, key }); present.add(id); });
  rows.push({ task, i, key });
  present.add(task.id);
 });
 const order = rowTree(rows);
 return order.map((row, j) => {
  const { task } = row;
  const prev = order[j - 1] && order[j - 1].task;
  const count = !row.mirror && collapse && followers.has(task.id) ? followers.get(task.id).length : 0;
  // „+“ zwischen den To-Dos (Desktop): vor jedem eigenen To-Do samt seinen Spiegeln, nicht mitten hinein
  const lastOwn = order.slice(0, j).reverse().find(r => !r.mirror);
  const gap = between && !(prev && order[j - 1].mirror) ? between(lastOwn && lastOwn.task) : '';
  return gap + todoItemHtml(task, row.mirror ? colorOf(task) : color, {
   up: row.up,
   down: row.down,
   depth: row.depth,
   rails: row.rails,
   mirror: row.mirror,
   fold: count ? foldButtonHtml(task, count) : '',
   num: j === 0 ? firstNum : '',
   pack,
   headLabel: pack ? packLabelHtml(task, pack) : withHead ? headLabelHtml(task, withHead === 'each' ? null : prev) : ''
  });
 }).join('') + (between && shown.length ? between(order.filter(r => !r.mirror).at(-1).task) : '');
}
// Wozu ein To-Do im Tagesplan gehört: Kopf seiner Karte, ohne Kopf das unterste To-Do seiner Kette ('' = es ist selbst das unterste)
function belongsTo(task, card) {
 if (hasHead(card)) return shownTitle(card);
 const end = chainEnd(task);
 return end === task ? '' : shownTitle(end);
}
// „Heute“ zeigt das ganz klein unter dem To-Do, in der Farbe des Bereichs
function headLabelHtml(task, above) {
 const card = cardOf(task);
 const name = card && !(above && cardOf(above) === card) ? belongsTo(task, card) : '';
 return name ? `<small class="hlabel">${linkText(name)}</small>` : '';
}
// Name der Karte unter jedem To-Do einer ganzen Themenkarte im Tagesplan. Doppelt tippen öffnet die Einstellungen der Karte.
function packLabelHtml(task, pack) {
 if (cardOf(task) !== pack) return headLabelHtml(task, null);
 const name = belongsTo(task, pack);
 return name ? `<small class="hlabel" data-act="dren" data-id="${pack.id}" title="Doppelt tippen: Einstellungen der Karte">${linkText(name)}</small>` : '';
}
// Rechts an einer ganzen Themenkarte im Tagesplan, in der Mitte ihrer Höhe: Planungsschalter und Play-Knopf für die ganze Karte
function packSideHtml(card) {
 const inner = todaySwitchHtml(card) + fokusPlayFor(card);
 return inner ? `<div class="pkside">${inner}</div>` : '';
}
function todoCardHtml(card, color, { collapse = false } = {}) {
 card = asShown(card);
 const all = shownTodosOf(card);
 const open = all.filter(t => !t.done || looksOpen(t));
 const doneCount = all.length - open.length;
 const pct = all.length ? Math.round(doneCount / all.length * 100) : (card.done ? 100 : 0);
 const theme = isTheme(card);
 const bib = !card.done && inBibliothek(card);
 // Themenkarte „Liste: …“: vorn im Kopf der Fortschrittsring (ein Strich pro To-Do der Karte) statt Kästchen.
 // Abhaken lässt er sich erst, wenn nichts mehr offen ist (wie das Kästchen sonst).
 const listHead = theme && isList(card) && !card.done;
 // Sonst steht vorn nur dann ein Abhak-Knopf, wenn nichts mehr offen ist, auch bei wiederholten und getimten Karten.
 // Solange noch etwas offen ist, zeigen die das klein unter dem Namen (repeatLabelHtml, dueLabelHtml).
 // In der Bibliothek steht dort immer der Bücherstapel. Liegt die Bibliothekskarte in einer To-Do-Spalte, hat sie selbst
 // den Buchrücken und der Bücherstapel steht darin (bibOwn). In einer Bibliotheksspalte hat ihn schon die Spalte.
 const bibOwn = bib && !inBibKategorie(card);
 const headCheck = bibOwn ? '' : bib ? ICON_BOOKS : listHead && (open.length || !isRepeating(card)) ? listRingHtml(card, color, all.length, doneCount, !open.length)
  : !open.length ? checkButtonHtml(card, color) : '';
 const headLabel = isRepeating(card) ? repeatLabelHtml(card, !headCheck.includes('repsvg')) : dueLabelHtml(card);
 // Kein Kartenmenü mehr. Leerer Kopf: grauer Platzhalter „Kartenthema“ mit Cursor, ein Tipp benennt ihn.
 const title = hasHead(card)
  ? `<span class="t" data-act="hren" data-id="${card.id}" tabindex="0" role="button" title="Doppelt tippen: Kopf bearbeiten">${linkText(shownTitle(card))}</span>`
  : `<span class="t tph" data-act="hren" data-id="${card.id}" tabindex="0" role="button" aria-label="Kartenthema eingeben">Kartenthema</span>`
  // Desktop: Ein leerer Kopf ist gleich ein offenes Textfeld (ein Klick, tippen, Enter = Kartentitel)
  + `<input class="hin" data-id="${card.id}" placeholder="Kartenthema" autocomplete="off" enterkeyhint="done" aria-label="Kartenthema eingeben">`;
 // Themenkarten lassen sich mit dem Pfeil rechts im Kopf einklappen. Im Planungsmodus steht der Planungsschalter
 // ganz rechts, wie bei den To-Dos darunter, und der Pfeil davor (card.closed, fehlt = offen;
 // wird wie alle Felder auf andere Geräte mitgenommen). Zugeklappt zeigt der Chip erledigt/alle vor dem Pfeil.
 const closed = theme && !!card.closed;
 const fold = theme
  ? `<button type="button" class="lchip cfold${closed ? '' : ' lopen'}" data-act="cfold" data-id="${card.id}" aria-expanded="${!closed}"`
   + ` aria-label="Karte ${esc(shownTitle(card) || 'ohne Thema')} ${closed ? 'aufklappen' : 'zuklappen'}" title="${closed ? 'Karte aufklappen' : 'Karte zuklappen'}">`
   // Neben dem Pfeil steht nur, wie viele To-Dos noch offen sind (nichts, wenn alles erledigt ist)
   + `${closed && open.length ? `<small class="lcount" aria-label="${open.length} ${bib ? 'Einträge' : 'offen'}">${open.length}</small>` : ''}${ICON_CHEVRON}</button>`
  : '';
 const head = theme
  ? `<div class="chd">${headCheck}<h3 class="ht">${title}${headLabel}</h3>${fold}${card.done || bib ? '' : todaySwitchHtml(card)}</div>`
  : '';
 // Abgehakte wiederholte To-Dos, die noch wiederkommen, bleiben (offen gezeichnet) auf der Karte stehen (looksOpen)
 const { shown, followers } = closed ? { shown: [], followers: new Map() } : visibleTodos(all.filter(t => !t.done || doneUntilNext(t)), collapse);
 // Desktop: „+“ zwischen den To-Dos beim Drüberfahren (am Handy ausgeblendet)
 const between = above => `<button class="ins tins" data-act="tins" data-card="${card.id}" data-after="${above ? above.id : ''}" style="--c:${color}"`
  + ` aria-label="Hier ein To-Do einfügen">${insertLabelHtml('To-Do')}</button>`;
 const rows = todoRowsHtml(shown, followers, color, collapse, between);
 // Leere Themenkarte: eine „+“-Linie für das nächste To-Do, am Handy und am Desktop. Leer heißt: kein To-Do, das
 // in der Karte zu sehen wäre (noch keins angelegt oder alle abgehakt und unter „Erledigt“). Kommt ein erledigtes
 // To-Do zurück, ist die Linie wieder weg.
 // Karten mit To-Dos bekommen neue To-Dos über einen Tipp auf den Text („+ davor/danach/parallel“).
 const addLine = theme && !closed && !card.done && !all.some(t => !t.done || doneUntilNext(t))
  // Aussehen wie die schwebende „+“-Linie am Desktop (.rowins): gestrichelt, „+“ im Kreis, Farbe wie der Kartenkopf
  ? `<button type="button" class="tadd" data-act="tins" data-card="${card.id}" data-after="" style="--c:${color}"`
   + ` aria-label="Neues To-Do in ${esc(shownTitle(card) || 'dieser Karte')}"><i><span aria-hidden="true">+</span></i></button>`
  : '';
 return `<article class="card tc${theme ? ' hashead' : ''}${bib ? ' bib' : ''}${bibOwn ? ' bibown' : ''}${theme && !hasHead(card) ? ' nohead' : ''}${closed ? ' cclosed' : ''}${card.important && !card.done ? ' cimp' : ''}" data-id="${card.id}" style="--c:${color}">${theme ? tagLinesHtml(card, 'ctagl') : ''}${bibOwn ? `<span class="cardspine">${ICON_BOOKS}</span>` : ''}`
  // Fortschrittslinie nur bei Karten mit Themenkopf, zwischen Kopf und To-Dos
  + (bib ? head : theme ? `${head}<div class="cprog" aria-hidden="true"><i style="width:${pct}%"></i></div>` : '') + `<div class="tlist">${rows}</div>${addLine}</article>`;
}
// Was im Kasten „Erledigt“ einer Spalte steht: erledigte To-Dos ihrer Karten und erledigte Karten, neueste zuerst.
// Wiederholtes, das noch einmal wiederkommt, steht in der Übersicht offen an seiner Stelle (looksOpen) und fehlt hier,
// damit es auch „Erledigt leeren“ nicht löscht.
function doneItemsIn(bereichId, kategorieId) {
 const here = card => isIn(card, bereichId, kategorieId);
 return [
  ...allTasks().filter(t => t.done && !doneUntilNext(t) && cardOf(t) && here(cardOf(t))),
  ...allCards().filter(c => here(c) && c.done && !doneUntilNext(c))
 ].sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
}
// „Nur Startklares“: Karten, auf denen alles wartet und etwas davon auf sein Freischaltdatum, stehen nur unter „Alles“
const lockedAway = card => openTodosOf(card).some(isLocked) && openTodosOf(card).every(isWaiting) && !todosOf(card).some(doneUntilNext);
// Eine Kategorie-Spalte (gleich für Übersicht und „Nur Startklares“): Zeitnah, Backlog und Erledigt.
// Die Sammlung hat kein Zeitnah und Backlog.
function cardColumnHtml(bereich, kategorie) {
 const collapse = state.view === 'jetzt';
 const here = card => isIn(card, bereich.id, kategorie.id);
 // Karten mit einem wichtigen offenen To-Do stehen ganz oben (in Zeitnah, Backlog und Sammlung)
 // Dazu Karten, die nur noch abgehakte wiederholte To-Dos tragen (bzw. selbst abgehakt sind), die wiederkommen
 const shownCards = allCards().filter(c => here(c) && (!c.done || doneUntilNext(c))
  && (isTheme(c) || openTodosOf(c).length || todosOf(c).some(doneUntilNext)) && !(collapse && lockedAway(c))).sort(byImportantThenPrio);
 const doneItems = doneItemsIn(bereich.id, kategorie.id);
 const heads = colHeadsIn(bereich.id, kategorie.id);
 // Karten und Zwischenüberschriften einer Liste, in gemeinsamer Reihenfolge
 const withHeads = (cards, bl) => [...cards, ...heads.filter(h => !!h.backlog === bl)].sort(byImportantThenPrio);
 const cardsHtml = (items, bl) => insertRootHtml(bereich, kategorie, '', bl)
  + items.map(c => (isCard(c) ? todoCardHtml(c, bereich.color, { collapse }) : colHeadHtml(c, bereich.color)) + insertRootHtml(bereich, kategorie, c.id, bl)).join('');
 if (kategorie.inbox) {
  const dropTarget = `data-drop="zone" data-cat="${bereich.id}" data-area="${kategorie.id}" data-bl="0"`;
  const items = [...shownCards, ...heads].sort(byImportantThenPrio);
  const empty = items.length ? '' : `<div class="empty" style="--c:${bereich.color}">Jetzt notieren, später sortieren!</div>`;
  return `<div class="list zone sammlung" ${dropTarget}>${cardsHtml(items, false)}${empty}</div>${colNewHtml(bereich, kategorie)}${doneBoxHtml(doneItems, bereich.color, '', { cat: bereich.id, area: kategorie.id })}`;
 }
 // Bibliothek: eine einzige Liste zum Nachschlagen, ohne Zeitnah, Regelmäßig, Getimt und Backlog. „Erledigt“ steht nur
 // da, wenn von früher noch etwas darin liegt.
 if (isBibKategorie(kategorie)) {
  const sort = columnSort({ cat: bereich.id, area: kategorie.id });
  const items = sortByName([...shownCards, ...heads].sort(byImportantThenPrio), sort, cardSortName, x => !isCard(x), hasImportant);
  const empty = items.length ? '' : `<div class="empty" style="--c:${bereich.color}">Platz für alles, was du nachschlagen willst.</div>`;
  return `<div class="list zone bibliste" data-drop="zone"${sort ? ` data-sort="${sort}"` : ''} data-cat="${bereich.id}" data-area="${kategorie.id}" data-bl="0">${cardsHtml(items, false)}${empty}</div>`
   + `${colNewHtml(bereich, kategorie)}${doneBoxHtml(doneItems, bereich.color, '', { cat: bereich.id, area: kategorie.id })}`;
 }
 const regular = shownCards.filter(c => c.regel);
 // Getimt: das nächste Datum zuerst
 const dueOf = c => isTimed(c) ? c.due : todosOf(c).filter(isTimed).map(t => t.due).sort()[0] || '9999';
 const timed = shownCards.filter(c => c.zeit && !c.regel).sort((a, b) => dueOf(a).localeCompare(dueOf(b)) || byImportantThenPrio(a, b));
 const soon = shownCards.filter(c => !c.backlog && !c.regel && !c.zeit);
 const backlog = shownCards.filter(c => c.backlog && !c.regel && !c.zeit);
 const dropTarget = `data-drop="zone" data-cat="${bereich.id}" data-area="${kategorie.id}"`;
 const emptyText = backlog.length || regular.length || timed.length ? `Gerade nichts ${wideNarrow('zeitnah', 'dran')}.` : `Noch nichts drin in ${esc(kategorie.name || bereich.name)}.`;
 const soonItems = withHeads(soon, false), backlogItems = withHeads(backlog, true);
 const soonHtml = soonItems.length ? cardsHtml(soonItems, false)
  : insertRootHtml(bereich, kategorie, '') + `<div class="empty" style="--c:${bereich.color}">${emptyText}</div>`;
 const backlogHtml = `<div class="list">${backlogItems.length ? cardsHtml(backlogItems, true)
  : insertRootHtml(bereich, kategorie, '', true) + `<div class="empty" style="--c:${bereich.color}">Leer. Zieh To-Dos hierher, die gerade nicht dran sind.</div>`}</div>`;
 // Unter Zeitnah: Regelmäßig, Getimt, Backlog, Erledigt (siehe sortRegular, sortTimed).
 // Regelmäßig und Getimt stehen nur da, wenn es in der Spalte etwas dafür gibt: Karten im Abschnitt oder
 // Wiederholtes bzw. Getimtes, das von Hand herausgezogen wurde (frei). So kann man es wieder zurückziehen.
 const pulledOut = test => allCards().some(c => here(c) && [c, ...todosOf(c)].some(t => t.frei && (!t.done || doneUntilNext(t)) && test(t)));
 const showRegular = regular.length || pulledOut(isRepeating);
 const showTimed = timed.length || pulledOut(t => hasDue(t) && !isRepeating(t));
 const sections = (showRegular ? zoneSectionHtml(bereich, kategorie, 'regel', 'Regelmäßig', 'regsec', regular, 'Nichts Wiederkehrendes.', collapse) : '')
  + (showTimed ? zoneSectionHtml(bereich, kategorie, 'zeit', 'Getimt', 'zeitsec', timed, 'Nichts mit Datum.', collapse) : '')
  + backlogSectionHtml(bereich, kategorie, backlog.length, backlogHtml)
  + doneBoxHtml(doneItems, bereich.color, `done:${bereich.id}|${kategorie.id}`, { cat: bereich.id, area: kategorie.id });
 return `<p class="zlabel zsoon">Zeitnah</p><div class="list zone" ${dropTarget} data-bl="0">${soonHtml}</div>${colNewHtml(bereich, kategorie)}
 <div class="zsecs">${sections}</div>`;
}
// Zwischenüberschrift in einer Spalte (state.colHeads), sieht aus wie ein Abschnitt im Tagesplan. Ziehen wie eine
// Karte, doppelt tippen = Text bearbeiten, dort auch der Mülleimer.
function colHeadHtml(head, color) {
 const text = head.t || 'Abschnitt';
 return `<div class="colsec" data-id="${head.id}" style="--c:${color}"><span class="dht${head.t ? '' : ' dhempty'}" data-act="dhren" data-id="${head.id}" tabindex="0" role="button" title="Doppelt tippen: bearbeiten oder löschen"`
  + ` aria-label="Zwischenüberschrift ${esc(text)} – bearbeiten oder löschen (doppelt tippen)">${esc(text)}</span></div>`;
}
// Desktop: Am Ende jeder Spalte ein Eingabefeld „+ Neues To-Do“. Enter legt eine neue Karte unten in der
// Spalte an (Zeitnah bzw. Sammlung), das Feld bleibt für das nächste offen. Am Handy ausgeblendet (CSS).
// Ist die Spalte länger als der Bildschirm, steht das Feld fest an ihrem unteren Rand (pinColumnFields).
// Kein <label>: Das gäbe einen Klick neben das Textfeld an seinen ersten Knopf weiter, das „+“. Den Cursor setzt dort
// focusFieldOnClick (06). Beim Tippen steht
// der Text oben, darunter das „+“ und rechts ein Haken (macht dasselbe wie Enter), wie bei der Schnelleingabe.
// Haken einer Eingabe: tippen = unten einfügen, lange drücken = wählen (openPlaceMenu)
const OK_LABEL = 'aria-label="Eintragen (lange drücken: oben oder unten einfügen)" title="Eintragen · lange drücken: oben oder unten"';
function colNewHtml(bereich, kategorie) {
 return `<div class="colnew" style="--c:${bereich.color}">${kindButtonHtml('cnplus', `col:${bereich.id}|${kategorie.id}`)}`
  + `<input class="colnewin" data-cat="${bereich.id}" data-area="${kategorie.id}" placeholder="${isBibKategorie(kategorie) ? 'Neuer Eintrag' : 'Neues To-Do'}" autocomplete="off" enterkeyhint="enter"`
  + ` aria-label="${isBibKategorie(kategorie) ? 'Neuer Eintrag' : 'Neues To-Do'} in ${esc(kategorie.name || bereich.name)}">`
  + `<button type="button" class="cnok" data-act="cnok" ${OK_LABEL}>${ICON_CHECK_SMALL}</button></div>`;
}
// Was auf derselben Karte steht und für denselben Tag geplant ist, gehört im Tagesplan zusammen
const dayMateKey = task => task.in + '|' + shownDayOf(task);
const dayMatesOf = task => task.in ? allTasks().filter(t => t.today && !t.done && dayMateKey(t) === dayMateKey(task)) : [task];
// Platz eines geplanten To-Dos im Tagesplan: der oberste Platz (todayOrder) seiner Karte an diesem Tag
const dayPlace = task => Math.min(...[task, ...dayMatesOf(task)].map(t => t.todayOrder ?? 1e12));
// Reihenfolge der Karten im Tagesplan. entries = [[To-Do, wartet], …] (auch Abschnitte, siehe dayHeadEntry). Sortiert nach
// ihrem Platz (dayPlace). To-Dos derselben Karte haben am selben Tag denselben, sie stehen in der Reihenfolge der Karte.
function dayPlanOrder(entries) {
 const place = new Map(entries.map(([t]) => [t, t.in ? dayPlace(t) : t.todayOrder ?? 1e12]));
 return entries.slice().sort(([a], [b]) => place.get(a) - place.get(b)
  || !!b.head - !!a.head
  || (a.in && a.in === b.in ? byOrd(a, b) : byPrio(a, b)) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
// Tab „Heute“: To-Dos, mit denen man anfangen kann, als Karten (ziehbar). Was in derselben Kette danach wartet
// (und auch in „Heute“ steht), hängt eingeklappt darunter; der Pfeil neben dem Planungsschalter klappt es auf.
// To-Dos, die auf derselben Karte stehen und für denselben Tag geplant sind, stehen auch hier zusammen auf einer Karte,
// egal wie viele der Karte geplant sind und ob sie einen Kopf hat (bundles).
function heuteViewHtml() {
 // Päckchen: Eine ganze Themenkarte, die über den Schalter am Kopf eingeplant ist, steht als eine Karte im Tagesplan
 // (ihre To-Dos dieses Tages, ohne Kopf). Sie wird als Ganzes gezogen und fokussiert.
 const packs = new Map(dayPackages().map(pack => [pack.card.id, pack]));
 const inPack = new Set([...packs.values()].flatMap(pack => pack.todos.map(t => t.id)));
 const today = allTasks().filter(t => t.today && !t.done && !inPack.has(t.id));
 const multi = isMultiDay();
 // Eine Kette ist im Tagesplan eine Karte mit einer Positionszahl. Jedes To-Do hängt unter dem obersten
 // To-Do seiner Kette, das (am selben Tag) im Tagesplan steht, auch wenn dieses selbst noch wartet (hwait).
 const inPlan = new Set(today.map(t => t.id));
 // Wartet ein To-Do auf mehrere Zweige (Zusammenführung), hängt es unter dem Zweig, der im Plan am
 // spätesten dran ist (höchste Position). Es kommt erst dran, wenn alle Zweige erledigt sind, und rückt nie auf die
 // Position eines Zweigs vor, solange ein anderer noch offen ist (siehe passDayPosition).
 const tops = new Map();
 const topOf = (task, day, seen) => {
  // oberstes To-Do im Plan (am Tag day) auf dem Weg von task nach oben, task selbst eingeschlossen
  const key = task.id + '|' + day;
  if (tops.has(key)) return tops.get(key);
  if (seen.has(task.id)) return null;
  seen.add(task.id);
  const above = headAbove(task, day, seen);
  const top = above || (inPlan.has(task.id) && (!multi || shownDayOf(task) === day) ? task : null);
  seen.delete(task.id);
  tops.set(key, top);
  return top;
 };
 const headAbove = (task, day, seen) => openNeeds(task).map(getTask).filter(Boolean)
  .map(prev => topOf(prev, day, seen)).filter(Boolean)
  .reduce((best, top) => !best || (top.todayOrder ?? -1) > (best.todayOrder ?? -1) ? top : best, null);
 const chainHead = task => task.ready === 'yes' ? null : headAbove(task, shownDayOf(task), new Set([task.id]));
 const mates = new Map();
 today.forEach(t => mates.set(dayMateKey(t), [...(mates.get(dayMateKey(t)) || []), t]));
 const matesOf = t => mates.get(dayMateKey(t));
 // Hängt ein To-Do an der Kette einer anderen Karte, bleibt es trotzdem bei den geplanten To-Dos seiner eigenen
 const heads = new Map(today.map(t => {
  const head = chainHead(t);
  return [t.id, head && head.in !== t.in && matesOf(t).length > 1 ? null : head];
 }));
 let entries = today.filter(t => !heads.get(t.id));
 const followers = new Map(entries.map(t => [t.id, []]));
 today.forEach(t => { const head = heads.get(t.id); if (head) followers.get(head.id).push(t); });
 // Stünde eine Karte an einem Tag in mehreren Teilen da, wird daraus eine. Ihr erstes To-Do steht für die ganze (Ziehen,
 // Platz). Was auf ein To-Do davor wartet, ist eingeklappt wie sonst auch, auch von anderen Karten.
 const bundles = new Map();
 const partsOf = t => entries.filter(e => dayMateKey(e) === dayMateKey(t));
 entries.filter(t => partsOf(t).length > 1).forEach(t => {
  const own = matesOf(t).slice().sort(byOrd);
  if (bundles.has(own[0].id)) return;
  const after = visibleTodos(own, true).followers;
  partsOf(t).forEach(part => {
   const anchor = [...after.keys()].find(id => id === part.id || after.get(id).includes(part));
   after.get(anchor).push(...followers.get(part.id).filter(f => f.in !== part.in));
  });
  bundles.set(own[0].id, { own, after });
 });
 entries = [...entries.filter(t => partsOf(t).length < 2), ...[...bundles.values()].map(b => b.own[0])];
 const entryWaits = t => bundles.has(t.id) ? bundles.get(t.id).own.every(isWaiting) : isWaiting(t);
 const packWaits = card => !packs.get(card.id).todos.some(t => !isWaiting(t));
 const free = [...entries.filter(t => !entryWaits(t)), ...[...packs.values()].map(p => p.card).filter(c => !packWaits(c))];
 const orphans = [...entries.filter(entryWaits), ...[...packs.values()].map(p => p.card).filter(packWaits)];
 const doneToday = allTasks().filter(t => t.today && t.done && t.doneAt >= dayStart()).sort((a, b) => b.doneAt - a.doneAt);
 const date = new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
 // Einstellung „Reihenfolge“ (state.heuteNumbers): Positionszahl vor jeder Karte, je Tag ab 1
 const numbers = state.heuteNumbers === true;
 const dayCard = (task, waiting, n) => {
  if (task.head) return dayHeadHtml(task.head);
  if (packs.has(task.id)) return packageCardHtml(packs.get(task.id), waiting, numbers && n ? n : 0, multi && shownDayOf(task) > todayKey());
  const color = colorOf(task);
  const bundle = bundles.get(task.id);
  const fol = bundle ? bundle.after : new Map([[task.id, followers.get(task.id).sort(byOrd)]]);
  const shown = [...fol].flatMap(([id, after]) => [getTask(id), ...(foldOpen.has(id) ? after : [])]);
  const num = numbers && n ? `<span class="hnum" aria-label="Position ${n}">${n}</span>` : '';
  // Mehrtagesplanung: alles, was für einen späteren Tag geplant ist, hat einen gestrichelten Rand (.dlater)
  const later = multi && shownDayOf(task) > todayKey();
  return `<article class="card tc hc${waiting ? ' hwait' : ''}${num ? ' hasnum' : ''}${later ? ' dlater' : ''}" data-id="${task.id}" style="--c:${color}">`
   + `<button class="cgrip" data-act="grip" data-id="${task.id}" aria-label="${esc(task.t)} verschieben (Pfeiltasten hoch/runter)">${ICON_GRIP}</button>`
   + `<div class="tlist">${todoRowsHtml(shown, fol, color, true, null, bundle ? 'each' : 'first', num)}</div></article>`;
 };
 const emptyText = orphans.length ? 'Gerade ist nichts frei.' : `Noch nichts für heute.<br>Schalte ${wideNarrow('den „Planungsmodus“', '„Planen“')} an und dann bei einem To-Do den Schalter.`;
 // Innerhalb eines Tages gilt die eigene Reihenfolge des Tagesplans (todayOrder), auch für Wartende (hwait).
 // So bleibt eine Karte genau dort, wo man sie hingezogen hat.
 // Abschnitte (dayHeads) stehen als eigene Einträge zwischen den Karten, an ihrem Platz in derselben Zählung.
 const headEntries = shownDayHeads().filter(h => h.day >= todayKey()).map(dayHeadEntry);
 const cards = dayPlanOrder([...free.map(t => [t, false]), ...orphans.map(t => [t, true]), ...headEntries.map(h => [h, false])]);
 // Positionszahlen zählen nur Karten, keine Abschnitte
 const numbered = (list, html) => { let n = 0; return list.map(item => html(item, item[0] && item[0].head ? 0 : ++n)).join(''); };
 // Bei Mehrtagesplanung eine Spalte pro Tag des Zeitraums (auch leere Tage), dazu Tage außerhalb des
 // Zeitraums, für die noch etwas geplant ist (z. B. nach dem Umstellen des Zeitraums). Karten lassen sich
 // zwischen den Spalten ziehen (dragDayCard → saveDayOrder setzt den Tag).
 const days = [...new Set([...(multi ? planWindow() : []), ...cards.map(([t]) => shownDayOf(t))])].sort();
 const sectioned = !multi && (days.length > 1 || (days.length === 1 && days[0] !== todayKey()));
 const sectionTitle = key => {
  const date = dateOfKey(key);
  const label = dayLabel(key);
  const weekday = date.toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '');
  return label === 'Heute' || label === 'Morgen' ? `${label} · ${weekday} ${date.getDate()}.${date.getMonth() + 1}.` : label;
 };
 // Wiederholte To-Dos stehen bei Mehrtagesplanung an jedem späteren Tag des Zeitraums, an dem sie dran
 // sind (laut Wiederholung oder zusätzlich von Hand eingeplant, isRepDay). In den Plan kommen sie erst an dem Tag selbst (applyRepeats). Wer es für diesen Tag schon von Hand
 // eingeplant hat, sieht nur die echte Karte.
 // Sie sehen aus wie die anderen Karten späterer Tage (gestrichelt, .dlater), mit Tagesschalter. Ihn
 // ausschalten = an diesem Tag nicht von selbst einplanen (task.repSkip), die Karte bleibt blass stehen (.rskip; weggezogen, task.repMoved: steht nicht mehr da),
 // einschalten = doch. Wiederholte Themenkarten stehen dort mit allen To-Dos, die an dem Tag mitkämen (repeatRows),
 // ohne solche To-Dos gar nicht.
 const repeating = multi ? [...allTasks(), ...allCards()].filter(isRepeating) : [];
 const dueCards = key => repeating.filter(t => isCard(t) && isRepDay(t, key) && !isRepMoved(t, key));
 // Offen an dem Tag: noch nicht erledigt oder wiederholt und bis dahin wieder dran (wie in applyRepeats)
 const openOn = (t, key) => !t.done || (isRepeating(t) && (t.repDone || '') < (lastRepDayOnOrBefore(t, key) || ''));
 const repeatRows = (task, key) => isCard(task) ? todosOf(task).filter(t => openOn(t, key)) : [task];
 const repeatsOn = key => {
  if (key <= todayKey() || !planWindow().includes(key)) return [];
  const cardsDue = new Set(dueCards(key));
  return repeating.filter(t => isRepDay(t, key) && !isRepMoved(t, key) && !(t.today && !t.done && shownDayOf(t) === key) && !repWaitsOnNormal(t)
   && !(isLocked(t) && t.sperreBis.slice(0, 10) > key) && !(!isCard(t) && cardsDue.has(cardOf(t))) && repeatRows(t, key).length);
 };
 const repeatCard = (task, key, n) => {
  const color = colorOf(task);
  const num = numbers && n ? `<span class="hnum" aria-label="Position ${n}">${n}</span>` : '';
  const skipped = isRepSkipped(task, key);
  // Heute abgehakt gilt nur für heute. An einem späteren fälligen Tag steht die Wiederholung offen da
  // (gezeichnet wird eine offene Kopie, gespeichert bleibt das echte To-Do abgehakt).
  const rows = repeatRows(task, key).map(t => t.done ? { ...t, done: false, doneAt: null } : t);
  previewDay = { key, id: task.id, on: !skipped };
  let html;
  try {
   if (!isCard(task)) html = `<div class="tlist">${todoItemHtml(rows[0], color, { headLabel: headLabelHtml(task, null), num })}</div>`;
   else {
    // Ganze Themenkarte: sieht aus wie eine geplante (packageCardHtml)
    const { shown, followers } = visibleTodos(rows, true);
    html = `<div class="tlist">${todoRowsHtml(shown, followers, color, true, null, false, num, task)}</div>${packSideHtml(task)}`;
   }
  } finally { previewDay = null; }
  // Griff wie bei den anderen Karten: Kommende Wiederholungen lassen sich innerhalb ihres Tages umsortieren
  // (task.repOrder, siehe saveDayOrder) und auf einen anderen Tag ziehen (moveRepeatDay).
  return `<article class="tc hc rnext dlater${isCard(task) ? ' pack' : ''}${skipped ? ' rskip' : ''}${num ? ' hasnum' : ''}" data-id="${task.id}" data-day="${key}" style="--c:${color}" aria-label="Wiederholt sich: ${esc(shownTitle(task) || cardLabel(task))}">`
   + `<button class="cgrip" data-act="grip" data-id="${task.id}" aria-label="${esc(shownTitle(task) || cardLabel(task))} verschieben (Pfeiltasten hoch/runter)">${ICON_GRIP}</button>`
   + `${html}</article>`;
 };
 // Bei mehreren Tagen steht „Heute geschafft“ ganz unten in der Heute-Spalte (scrollt mit ihr), damit
 // die Spalten so hoch wie möglich sein können. Mit nur einem Tag unter der Liste.
 const doneHtml = doneToday.length
  ? `<details class="done"><summary>Heute geschafft · ${doneToday.length}</summary>`
   + doneToday.map(t => doneRowHtml(t, colorOf(t))).join('')
   + '</details>'
  : '';
 const columnHtml = key => {
  const date = dateOfKey(key);
  const inDay = cards.filter(([t]) => shownDayOf(t) === key);
  const repeats = repeatsOn(key);
  const count = inDay.filter(([t]) => !t.head).length + repeats.length;
  // Kommende Wiederholungen stehen dort, wo man sie hingezogen hat (task.repOrder[Tag], dieselbe Zählung wie
  // todayOrder), sonst unten. Die Reihenfolge der geplanten Karten untereinander bleibt dabei unverändert.
  const repPos = t => (t.repOrder && t.repOrder[key]) ?? 1e12;
  const waitingRepeats = repeats.map((t, i) => [t, i]).sort(([a, i], [b, j]) => repPos(a) - repPos(b) || i - j).map(([t]) => t);
  const items = [];
  inDay.forEach(entry => {
   while (waitingRepeats.length && repPos(waitingRepeats[0]) < (entry[0].todayOrder ?? 1e12)) items.push(waitingRepeats.shift());
   items.push(entry);
  });
  items.push(...waitingRepeats);
  const label = dayLabel(key);
  const long = date.toLocaleDateString('de-DE', { weekday: 'long' });
  const title = label === 'Heute' || label === 'Morgen' ? label : long;
  const outside = !planWindow().includes(key);
  return `<section class="dcol${key === todayKey() ? ' dnow' : ''}${outside ? ' dout' : ''}" data-day="${key}" aria-label="${esc(title)}, ${date.getDate()}.${date.getMonth() + 1}.">`
   + `<h3 class="dchd"><b>${esc(title)}</b><small>${date.getDate()}.${date.getMonth() + 1}.</small>`
   + `<span class="dcount" aria-label="${count} geplant">${count || ''}</span></h3>`
   + `<div class="dcards" data-day="${key}">${numbered(items.map(item => Array.isArray(item) ? item : [null, item]), ([t, rest], n) => t ? dayCard(t, rest, n) : repeatCard(rest, key, n))}`
   + `<p class="dempty">${outside ? 'Liegt außerhalb des Zeitraums' : 'Nichts geplant'}</p>${key === todayKey() ? doneHtml : ''}</div>${dayNewHtml(key, title)}</section>`;
 };
 const freeHtml = multi ? days.map(columnHtml).join('')
  : !cards.length ? `<div class="empty">${emptyText}</div>`
  : !sectioned ? numbered(cards, ([t, waiting], n) => dayCard(t, waiting, n))
  : days.map(key => `<p class="dsec">${esc(sectionTitle(key))}</p>`
   + numbered(cards.filter(([t]) => shownDayOf(t) === key), ([t, waiting], n) => dayCard(t, waiting, n))).join('');
 // Statt des Schalters „Jeden Tag leeren“ ein kleines ⋯ (ohne Kreis) mit dem Punkt „Morgens leeren“
 // Das ⋯ öffnet die Einstellungen von „Heute“ (heuteSettingsDialog)
 // Davor der Hauptschalter „Planungsmodus“ wie im Bereichskopf der Übersicht: Nur wenn er an ist, stehen die
 // Planungsschalter an den To-Dos (sonst ist dort Platz für den Play-Knopf des Fokusmodus)
 const dayMenu = planenSwitchHtml(GRAY) + `<button class="daymenu" data-act="daymenu" aria-haspopup="dialog" aria-label="Tagesplan: Einstellungen" title="Einstellungen">${ICON_DOTS}</button>`;
 // Handy: Oben ein grauer Kopf wie der Bereichskopf mit Tag und Datum und „Planen“, darunter die Modi.
 // Am Desktop steht die Zeile .dayhead; am Handy steht dort nur noch „Jeden Tag leeren“.
 // Bei Mehrtagesplanung steht im Kopf der Zeitraum (heuteRangeHtml), sonst das heutige Datum
 const headText = multi ? heuteRangeHtml() : date;
 const dayview = `<div class="dayview" style="--c:${GRAY}"><div class="cathead dayhd"><span class="cname">${headText}</span>${dayMenu}</div></div>`;
 return `${dayview}<section class="col daywrap${multi ? ' multi' : ''}" style="--c:${GRAY}"><div class="dayhead"><p>${headText}</p>${dayMenu}</div>
 <div class="list${multi ? ' daycols' : ''}" id="daylist">${freeHtml}</div>
 ${multi ? '' : doneHtml}</section>`;
}
// Ein Abschnitt (state.dayHeads) als Eintrag für dayPlanOrder: sieht für Sortieren und Tage aus wie ein geplantes To-Do
const dayHeadEntry = h => ({ id: h.id, t: h.t, head: h, today: true, todayDay: h.day, todayOrder: h.order });
// Abschnitt im Tagesplan: Zwischenüberschrift ohne Kästchen, in Großbuchstaben (wie in Listen). Ziehen wie eine Karte,
// doppelt tippen = Text bearbeiten, dort auch der Mülleimer zum Löschen (leer = auch löschen).
function dayHeadHtml(head) {
 // Pausenbalken: zwei Linien in der Pausenfarbe, dazwischen eine blassere Fläche mit dem Text in der Mitte (leer = ohne Text)
 if (head.pause) {
  const label = head.t ? `Pause ${head.t}` : 'Pause';
  return `<div class="dhead dpause" data-id="${head.id}" data-day="${head.day}" style="--pause:${pauseColor()}">`
   + `<button class="cgrip" data-act="grip" data-id="${head.id}" aria-label="${esc(label)} verschieben (Pfeiltasten hoch/runter)">${ICON_GRIP}</button>`
   + `<span class="dpt" data-act="dpren" data-id="${head.id}" tabindex="0" role="button" title="Tippen: Pause mit Timer. Doppelt tippen: Text und Farbe" aria-label="${esc(label)} – Pause mit Timer öffnen (doppelt tippen oder Leertaste: Text und Farbe)">${esc(head.t)}</span></div>`;
 }
 const text = head.t || 'Abschnitt';
 return `<div class="dhead" data-id="${head.id}" data-day="${head.day}">`
  + `<button class="cgrip" data-act="grip" data-id="${head.id}" aria-label="Abschnitt ${esc(text)} verschieben (Pfeiltasten hoch/runter)">${ICON_GRIP}</button>`
  + `<span class="dht${head.t ? '' : ' dhempty'}" data-act="dhren" data-id="${head.id}" tabindex="0" role="button" title="Doppelt tippen: bearbeiten oder löschen" aria-label="Abschnitt ${esc(text)} – bearbeiten oder löschen (doppelt tippen)">${esc(text)}</span></div>`;
}
// Päckchen im Tagesplan: offene Themenkarten, die selbst eingeplant sind (Schalter am Kopf, oder sie wiederholen sich),
// mit allen ihren offenen To-Dos, die am selben Tag im Tagesplan stehen. Ohne solche To-Dos gibt es kein Päckchen:
// Eine leere Themenkarte steht nicht im Tagesplan. Sie bleibt aber eingeplant, neue To-Dos darauf kommen gleich dazu (insertTodo).
function dayPackages() {
 return allCards().filter(card => card.today && !card.done && isTheme(card)).map(card => {
  const day = shownDayOf(card);
  const todos = openTodosOf(card).filter(t => t.today && shownDayOf(t) === day);
  return { card, todos };
 }).filter(pack => pack.todos.length);
}
// Das Päckchen einer Themenkarte im Tagesplan: ihre startklaren To-Dos auf einer Karte, ohne Kopf. Unter jedem steht klein
// der Name der Karte. Was noch wartet, hängt eingeklappt unter dem Startklaren davor (Pfeil daneben klappt es auf).
// Rechts Planungsschalter und Play-Knopf für die ganze Karte. Gezogen wird das Päckchen nur als Ganzes.
function packageCardHtml({ card, todos }, waiting, n, later) {
 const color = colorOf(card);
 const num = n ? `<span class="hnum" aria-label="Position ${n}">${n}</span>` : '';
 const { shown, followers } = visibleTodos(todos, true);
 const title = shownTitle(card) || cardLabel(card);
 return `<article class="card tc hc pack${waiting ? ' hwait' : ''}${num ? ' hasnum' : ''}${later ? ' dlater' : ''}" data-id="${card.id}" style="--c:${color}" aria-label="Themenkarte ${esc(title)}">`
  + `<button class="cgrip" data-act="grip" data-id="${card.id}" aria-label="${esc(title)} verschieben (Pfeiltasten hoch/runter)">${ICON_GRIP}</button>`
  + `<div class="tlist">${todoRowsHtml(shown, followers, color, true, null, false, num, card)}</div>${packSideHtml(card)}</article>`;
}
// Desktop: Unter jeder Tagesspalte ein eigenes Eingabefeld, wie „+ Neues To-Do“ in den Spalten der
// Übersicht (colNewHtml). Was man dort einträgt, steht für genau diesen Tag im Tagesplan (dayNewAdd). Am Handy
// ausgeblendet (CSS), dort schreibt die Schnelleingabe unten in den Tag, der gerade zu sehen ist (shownPlanDay).
function dayNewHtml(key, title) {
 return `<div class="colnew daynew" style="--c:${GRAY}">${kindButtonHtml('cnplus', 'day:' + key)}`
  + `<input class="daynewin" data-day="${key}" placeholder="Neues To-Do" autocomplete="off" enterkeyhint="enter"`
  + ` aria-label="Neues To-Do im Tagesplan für ${esc(title)}">`
  + `<button type="button" class="cnok" data-act="dnok" ${OK_LABEL}>${ICON_CHECK_SMALL}</button></div>`;
}
// Zeitraum des Tagesplans für den Kopf, vom ersten bis zum letzten Tag des Planungszeitraums.
// Lang (breite Fenster): „Samstag, 6. bis Montag, 8. Dezember“. Kurz (Handy, passt in den Kopf): „Sa 6. – Mo 8.12.“.
// Beide stehen im HTML, CSS zeigt je nach Breite eine davon (.rlong / .rshort).
function heuteRangeText() {
 const keys = planWindow();
 const from = dateOfKey(keys[0]);
 const to = dateOfKey(keys[keys.length - 1]);
 const weekday = (date, style) => date.toLocaleDateString('de-DE', { weekday: style }).replace('.', '');
 const month = date => date.toLocaleDateString('de-DE', { month: 'long' });
 if (keys.length === 1) {
  return { long: `${weekday(from, 'long')}, ${from.getDate()}. ${month(from)}`, short: `${weekday(from, 'short')} ${from.getDate()}.${from.getMonth() + 1}.` };
 }
 const sameMonth = from.getMonth() === to.getMonth() && from.getFullYear() === to.getFullYear();
 const long = `${weekday(from, 'long')}, ${from.getDate()}.${sameMonth ? '' : ` ${month(from)}`} bis ${weekday(to, 'long')}, ${to.getDate()}. ${month(to)}`;
 const short = `${weekday(from, 'short')} ${from.getDate()}.${sameMonth ? '' : `${from.getMonth() + 1}.`} – ${weekday(to, 'short')} ${to.getDate()}.${to.getMonth() + 1}.`;
 return { long, short };
}
function heuteRangeHtml() {
 const { long, short } = heuteRangeText();
 return `<span class="rlong">${esc(long)}</span><span class="rshort" aria-hidden="true">${esc(short)}</span>`;
}
// „3 zeitnah · 2 im Backlog“ für die Leiste eines Bereichs
function bereichCountsText(bereich) {
 const open = allTasks().filter(t => !t.done && isIn(t, bereich.id) && !inBibliothek(t));
 const soon = open.filter(t => !t.backlog).length;
 const inBacklog = open.length - soon;
 // &nbsp; = geschütztes Leerzeichen: „2 im Backlog“ bricht auf dem Handy nicht mitten durch
 return `${soon}&nbsp;zeitnah${inBacklog ? ` · ${inBacklog}&nbsp;im&nbsp;Backlog` : ''}`;
}
// Bereich zugeklappt: eine Leiste
function bereichBarHtml(bereich) {
 return `<button class="catbar" data-act="opencat" data-cat="${bereich.id}" data-drop="cat" style="--c:${bereich.color}" aria-expanded="false">`
  + `<span class="cball" aria-hidden="true">${ICON_CHEVRON}</span><b>${esc(bereich.name)}</b><small>${bereichCountsText(bereich)}</small>${ICON_CHEVRON}</button>`;
}
// Schalter „Planen“ im Kopf eines aufgeklappten Bereichs (und oben in „Heute“). An = hinter allen To-Dos und Kartenköpfen
// stehen die Planungsschalter. Aus = keine Planungsschalter. Gilt überall gleich, gemerkt nur auf diesem Gerät.
function planenSwitchHtml(color) {
 const on = !!state.planen;
 return `<button class="mswitch planen" role="switch" aria-checked="${on}" data-act="planen" style="--c:${color}"`
  + ` title="${on ? 'Fertig mit Planen: Schalter ausblenden' : 'Schalter einblenden, um To-Dos für heute einzuplanen'}"><span>${wideNarrow('Planungsmodus', 'Planen')}</span><i></i></button>`;
}
// Handy: Filtersymbol im Bereichskopf rechts neben „Planen“. Es blendet die Zeile „Alles / Nur Startklares“
// unter dem Kopf ein und aus (gemerkt nur auf diesem Gerät, FILTER_ROW_KEY). Ist „Nur Startklares“ an, während die
// Zeile zu ist, zeigt ein Punkt am Symbol, dass gefiltert wird.
const FILTER_ROW_KEY = 'powerliste-filterzeile';
let filterRow = false;
try { filterRow = localStorage.getItem(FILTER_ROW_KEY) === '1'; } catch (e) {}
function toggleFilterRow() {
 filterRow = !filterRow;
 try { localStorage.setItem(FILTER_ROW_KEY, filterRow ? '1' : '0'); } catch (e) {}
 render();
 document.querySelector('.mfbtn')?.focus();
}
const ICON_FILTER = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16l-6.2 7.4V18l-3.6 2v-7.6z"/></svg>';
function filterButtonHtml() {
 const filtered = state.view === 'jetzt';
 return `<button class="iconbtn mfbtn${filtered ? ' filtered' : ''}" data-act="filter" aria-pressed="${filterRow}" aria-label="Filter ${filterRow ? 'ausblenden' : 'einblenden'}"`
  + ` title="${filtered ? 'Gefiltert: nur Startklares. ' : ''}Tippen: Filter ${filterRow ? 'ausblenden' : 'einblenden'}">${ICON_FILTER}</button>`;
}
// Handy: die drei Modi unter dem Bereichskopf (und unter dem Tageskopf in „Heute“)
// Oben wechselt man zwischen Übersicht und Heute. „Startklares“ ist ein Filter der
// Übersicht unter dem Bereichskopf: Alles / Nur Startklares.
function modesHtml() {
 return `<div class="mfilter" role="group" aria-label="Filter">`
  + [['baum', 'Alles'], ['jetzt', 'Nur Startklares']]
   .map(([v, label]) => `<button data-view="${v}" aria-pressed="${state.view === v}">${label}</button>`).join('') + `</div>`;
}
// Bereich aufgeklappt: Kopf, Kategorie-Navigation (kleine Knöpfe) und die Spalten nebeneinander
function bereichOpenHtml(bereich, primary = true) {
 const name = esc(bereich.name);
 // Handy: Der farbige Kreis links trägt den Pfeil und klappt den Bereich zu.
 // Daneben Name und „Planen“. Doppeltipp auf den Namen = Bearbeitungsmodus (Textfeld, ⋯, Mülleimer).
 const mobileTitle = !bereich.id ? ''
  : `<div class="ctm"><button class="cdot" data-act="opencat" data-cat="${bereich.id}" aria-expanded="true" aria-label="Bereich ${name} zuklappen" title="Zuklappen"><i>${ICON_CHEVRON}</i></button>`
   + `<span class="cname" title="Doppelt tippen: umbenennen">${name}</span></div>`;
 const head = `<div class="cathead"><button class="ct${bereich.id ? '' : ' keep'}" data-act="opencat" data-cat="${bereich.id}" aria-expanded="true" title="Zuklappen">`
  + `<i></i>${name} <small>${bereichCountsText(bereich)}</small></button>${mobileTitle}${planenSwitchHtml(bereich.color)}${filterButtonHtml()}`
  // Pfeil zum Auf- und Zuklappen ganz rechts außen
  + `<button class="iconbtn cattog" data-act="opencat" data-cat="${bereich.id}" aria-expanded="true" aria-label="Bereich ${name} zuklappen" title="Zuklappen">${ICON_CHEVRON}</button></div>`;
 const tabs = bereich.id
  ? `<nav class="subtabs" aria-label="Kategorien von ${name}">`
   + bereich.subs.map(k => {
    const i = columnsOf(bereich).indexOf(k);
    const eye = k.inbox
     ? `<span class="eye" data-act="eye" data-id="${bereich.id}" data-s="${k.id}" role="button" tabindex="0" aria-label="${esc(k.name)} ${k.hidden ? 'einblenden' : 'ausblenden'}" title="${k.hidden ? 'Einblenden' : 'Ausblenden'}">${k.hidden ? ICON_EYE_OFF : ICON_EYE}</span>`
     : '';
    if (k.hidden) return `<button class="tab off" data-act="eye" data-id="${bereich.id}" data-s="${k.id}" style="--c:${bereich.color}" aria-label="${esc(k.name)} einblenden">${katLabelHtml(k)}${eye}</button>`;
    return `<button class="tab" data-act="gocol" data-i="${i}" data-drop="zone" data-cat="${bereich.id}" data-area="${k.id}"`
     + ` style="--c:${bereich.color}" aria-current="${currentPlace() === bereich.id + '|' + k.id}">${katLabelHtml(k)}${eye}</button>`;
   }).join('')
   + `<button class="tab new" data-act="newsub" data-id="${bereich.id}">+ Kategorie</button></nav>`
  : '';
 // Handy: statt der Kategorie-Knöpfe dezente Pfeile links und rechts neben den Spalten.
 // Kurz tippen = eine Spalte weiter, lange drücken = Menü mit allen Kategorien (siehe openKatMenu).
 const arrow = (dir, label) => bereich.id
  ? `<button class="colarrow ${dir > 0 ? 'next' : 'prev'}" data-act="colstep" data-d="${dir}" data-id="${bereich.id}" aria-haspopup="menu"`
   + ` aria-label="${label} (lange drücken: alle Kategorien)" title="${label} · lange drücken: alle Kategorien">${ICON_CHEVRON}</button>`
  : '';
 const columns = columnsOf(bereich).map(kategorie => {
  // Griff zum Umsortieren der Spalten, nur wenn es mehr als eine Spalte gibt
  const columnGrip = columnsOf(bereich).length > 1
   ? `<button class="colgrip" data-cat="${bereich.id}" data-s="${kategorie.id}" aria-label="Kategorie ${esc(kategorie.name)} verschieben, mit Pfeil links oder rechts">${ICON_GRIP}</button>`
   : '';
  const columnHead = bereich.subs.length
   ? `<div class="colhead">${isBibKategorie(kategorie) ? `<span class="colspine">${ICON_BOOKS}</span>` : ''}${columnGrip}<h2 data-id="${kategorie.id}" style="--c:${bereich.color}">${katLabelHtml(kategorie)}</h2></div>`
   : '';
  const content = cardColumnHtml(bereich, kategorie);
  return `<section class="col${kategorie.inbox ? ' colsammlung' : ''}${isBibKategorie(kategorie) ? ' colbib' : ''}" data-area="${kategorie.id}" aria-label="${esc(kategorie.name)}">${columnHead}<div class="colkarten">${content}</div></section>`;
 }).join('')
  // Handy : nach der letzten Spalte eine leere Spalte mit „+“ für eine neue Kategorie
  + (bereich.id ? `<section class="col coladd" aria-label="Neue Kategorie"><button class="addcol" data-act="newsub" data-id="${bereich.id}">`
   + `<span aria-hidden="true">+</span>Neue Kategorie</button></section>` : '');
 // Handy: Bei offenem Bereich steht der Bereichskopf ganz oben, darunter die drei Modi, darunter die Spalten.
 // Der Umschalter oben und das Menü ⋯ sind dann ausgeblendet (CSS body.compact), hier steht eine Kopie der Modi.
 return `<section class="cat open" data-cat="${bereich.id}" style="--c:${bereich.color}" aria-label="${name}">
 ${head}
 ${modesHtml()}
 ${tabs}
 <div class="colwrap${bereich.id ? '' : ' noarrows'}">${arrow(-1, 'Vorherige Kategorie')}<div class="cols"${primary ? ' id="cols"' : ''}>${columns}</div>${arrow(1, 'Nächste Kategorie')}</div></section>`;
}

/* ---------- Seite aufbauen ---------- */
// Wie weit die Karten jeder Spalte gescrollt sind (.colkarten; der Platzhalter „Neue Kategorie“ hat keine)
const columnTops = cols => cols ? [...cols.children].map(col => col.querySelector('.colkarten')?.scrollTop || 0) : [];
function setColumnTops(cols, tops) {
 [...cols.children].forEach((col, i) => { if (tops[i]) col.querySelector('.colkarten')?.scrollTo(0, tops[i]); });
}
/* Desktop: Die Übersicht bleibt stehen, wo man sie hingescrollt hat. Gemerkt wird der oberste sichtbare Bereich
   (offen oder zugeklappt) und wie weit sein Rand unter dem oberen Fensterrand steht. Neu aufbauen (render),
   der Wechsel Heute → Übersicht und Neuladen (auch das automatische nach einem Update) stellen genau das wieder her.
   Ohne das setzt der Browser die Seite zurück, sobald sie kurz kürzer ist (z. B. in „Heute“), und der offene Bereich
   rutscht nach unten, die zugeklappten darüber kommen ins Bild. Scrollt man selbst, wird einfach neu gemerkt.
   Am Handy steht der offene Bereich immer ganz oben, dort braucht es das nicht. */
const SCROLL_KEY = 'powerliste-scroll';
let scrollAnchor = (() => {
 try { return PowerStore.isTest ? null : JSON.parse(sessionStorage.getItem(SCROLL_KEY) || 'null'); } catch (e) { return null; }
})();
// Oberer Rand der Übersicht im Fenster: unter der festen Kopfzeile
function overviewTopEdge() {
 const bar = document.querySelector('.wrap>.switch');
 return bar && getComputedStyle(bar).position === 'fixed' ? bar.getBoundingClientRect().bottom : 0;
}
// Misst den obersten sichtbaren Bereich der Übersicht (null in „Heute“, am Handy oder ohne Bereiche)
function measureScrollAnchor() {
 if (isNarrow() || state.view === 'heute') return null;
 const edge = overviewTopEdge();
 const el = [...document.querySelectorAll('#acc>[data-cat]')].find(e => e.getBoundingClientRect().bottom > edge + 1);
 return el ? { cat: el.dataset.cat, top: Math.round(el.getBoundingClientRect().top) } : null;
}
function rememberScrollAnchor() {
 const anchor = measureScrollAnchor();
 if (!anchor) return;
 scrollAnchor = anchor;
 if (!PowerStore.isTest) try { sessionStorage.setItem(SCROLL_KEY, JSON.stringify(anchor)); } catch (e) {}
}
// Schiebt die Seite so, dass der gemerkte Bereich wieder an derselben Stelle steht. Reicht die Seite
// nach unten nicht, kommt unten Platz dazu (wie beim Aufklappen, deskScrollBereichToTop). Sind alle Bereiche zu,
// kommt keiner dazu: Passen die Leisten ins Fenster, soll die Seite nicht scrollen.
function restoreScrollAnchor() {
 if (!scrollAnchor || isNarrow() || state.view === 'heute') return;
 const el = document.querySelector(`#acc>[data-cat="${CSS.escape(scrollAnchor.cat)}"]`);
 if (!el) return;
 const y = Math.max(0, Math.round(el.getBoundingClientRect().top + scrollY - scrollAnchor.top));
 if (Math.abs(y - scrollY) < 1) return;
 const acc = $('#acc');
 const missing = y + innerHeight - document.documentElement.scrollHeight;
 if (missing > 0 && openBereichIds().length) acc.style.minHeight = (acc.offsetHeight + missing) + 'px';
 scrollTo({ top: y, behavior: 'instant' });
}
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
let scrollAnchorFrame = 0;
addEventListener('scroll', () => {
 if (scrollAnchorFrame) return;
 scrollAnchorFrame = requestAnimationFrame(() => { scrollAnchorFrame = 0; rememberScrollAnchor(); });
}, { passive: true });
// Baut die ganze Seite aus state neu auf. Nach jeder Änderung an state aufrufen (nach save()).
// keepMenu = ein offenes Menü bleibt offen: Menü am „+“ (renderInBackground), Tagesauswahl (toggleRepeatDay)
function render(keepMenu = false) {
 endPeeks();
 if (!keepMenu) closeKatMenu();
 // Fokusmodus (js/app/16-fokus.js) liegt über allem und zeichnet sich bei jeder Änderung mit neu
 if (fokusOpen()) renderFokus();
 document.body.classList.toggle('noanim', !state.anim);
 document.body.classList.toggle('vheute', state.view === 'heute');
 // Der runde „+“-Knopf steht auch im Tagesplan mit mehreren Tagen. Seine Zeilen schließen nur beim
 // Wechsel zwischen Übersicht und Tagesplan, und wenn der Knopf gerade nicht zu sehen ist (Tagesplan nur heute)
 // Im Fokusmodus bleibt er offen (dort gibt es ihn in jeder Ansicht)
 if (fabOpen && !fokusOpen() && (state.view !== fabView || (state.view === 'heute' && !isMultiDay()))) setFabOpen(false, false);
 fabView = state.view;
 hot = null;
 // Handy: Der Name der Liste steht nur oben, solange alle Bereiche zugeklappt sind. Sonst rückt der
 // Umschalter Übersicht/Heute an seine Stelle (CSS body.compact). Gilt auch in „Heute“, damit nichts springt.
 document.body.classList.toggle('compact', state.openCat !== null && visibleBereiche().some(b => b.id === state.openCat));
 // Handy: Bereich offen (nicht in „Heute“) = Bereichskopf ganz oben, Modi darunter, kein Menü ⋯ (CSS body.areaopen)
 // In „Heute“ genauso (oben der Tageskopf statt des Bereichskopfs)
 document.body.classList.toggle('areaopen', state.view === 'heute' || (document.body.classList.contains('compact') && state.view !== 'heute'));
 const nameField = $('#name');
 if (document.activeElement !== nameField) nameField.value = state.name;
 document.title = state.name || 'Meine Liste';
 // oben nur Übersicht / Heute; „Übersicht“ ist gedrückt bei Alles und bei Nur Startklares
 document.querySelectorAll('.wrap>.switch [data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === (state.view === 'heute' ? 'heute' : 'baum')));
 document.body.classList.toggle('planen', !!state.planen);
 document.body.classList.toggle('filterrow', filterRow);
 $('#inboxSlot').innerHTML = state.inbox.length
  ? `<button class="inbox" data-act="inbox">Später einsortieren · <b>${state.inbox.length}</b></button>`
  : '';
 if (state.view === 'heute') {
  // Tagesspalten bleiben seitlich, wo sie waren (z. B. nach dem Ziehen auf den dritten Tag am Handy)
  const dayScroll = $('#daylist.daycols')?.scrollLeft || 0;
  // Jede Tagesspalte scrollt in sich. Senkrechte Position jeder Spalte (nach Tag) merken
  const dayTops = new Map([...document.querySelectorAll('#daylist.daycols .dcards')].map(el => [el.dataset.day, el.scrollTop]));
  $('#acc').innerHTML = heuteViewHtml();
  restorePlusLines();
  const dayCols = $('#daylist.daycols');
  if (dayCols && dayScroll) dayCols.scrollLeft = dayScroll;
  fitDayColumns();
  document.querySelectorAll('#daylist.daycols .dcards').forEach(el => { if (dayTops.get(el.dataset.day)) el.scrollTop = dayTops.get(el.dataset.day); });
  lastRenderedBereich = undefined;
  updateQuickBar();
  return;
 }
 // Übersicht (Modus Übersicht oder Startklares): Bereiche untereinander, einer davon aufgeklappt
 if (state.openCat !== null && !visibleBereiche().some(b => b.id === state.openCat)) {
  const first = visibleBereiche()[0];
  state.openCat = first ? first.id : null;
 }
 // aufgeklappter Bereich oben, die übrigen in der gespeicherten Reihenfolge
 const bereiche = displayedBereiche();
 const openBereich = bereiche.find(b => b.id === state.openCat);
 currentColumn = Math.max(0, Math.min(currentColumn, columnsOf(openBereich).length - 1));
 const scrollBefore = $('#cols')?.scrollLeft || 0;
 // Die Karten einer Spalte scrollen in sich (Höhe = Bildschirm): senkrechte Position jeder Spalte merken
 const columnScrollBefore = columnTops($('#cols'));
 // Desktop: weitere offene Bereiche behalten ihre Scroll-Positionen ebenfalls
 const otherScroll = new Map([...document.querySelectorAll('#acc .cat.open[data-cat]')].map(section => {
  const sectionCols = section.querySelector('.cols');
  return [section.dataset.cat, { left: sectionCols ? sectionCols.scrollLeft : 0, tops: columnTops(sectionCols) }];
 }));
 // Wo die Übersicht gerade steht (frisch gemessen; kommt man aus „Heute“, gilt das zuletzt Gemerkte)
 const anchorNow = measureScrollAnchor();
 if (anchorNow) scrollAnchor = anchorNow;
 const openIds = openBereichIds();
 // Desktop, alle Bereiche zu: Platz, der einen offenen oben gehalten hat, wird nicht mehr gebraucht
 if (!openIds.length) $('#acc').style.minHeight = '';
 $('#acc').innerHTML = bereiche.map(b => b === openBereich ? bereichOpenHtml(b, true)
  : openIds.includes(b.id) ? bereichOpenHtml(b, false) : bereichBarHtml(b)).join('')
  + `<button class="catbar new" data-act="newcat">+ Bereich</button>`;
 restorePlusLines();
 document.querySelectorAll('#acc .cat.open[data-cat] .cols:not(#cols)').forEach(sectionCols => {
  const before = otherScroll.get(sectionCols.closest('.cat').dataset.cat);
  if (!before) return;
  sectionCols.scrollLeft = before.left;
  setColumnTops(sectionCols, before.tops);
 });
 // Seitliche Position der Spalten wiederherstellen (gleicher Bereich) oder zur aktuellen Spalte springen
 const cols = $('#cols');
 if (cols) {
  fitColumns();
  if (lastRenderedBereich === state.openCat) {
   cols.scrollLeft = scrollBefore;
   setColumnTops(cols, columnScrollBefore);
  } else if (otherScroll.has(state.openCat)) {
   // Desktop: war schon offen (als weiterer Bereich), also bleibt alles, wie es war
   const before = otherScroll.get(state.openCat);
   cols.scrollLeft = before.left;
   setColumnTops(cols, before.tops);
  } else if (currentColumn) {
   const column = cols.children[currentColumn];
   if (column) cols.scrollLeft = column.offsetLeft - cols.offsetLeft;
  }
 }
 lastRenderedBereich = state.openCat;
 restoreScrollAnchor();
 pinColumnFields();
 updateColumnEdges();
 markTouchStrips();
 deskSyncTarget(true);
 updateQuickBar();
 markQuickTarget();
 syncKindButtons();
}
// Neu zeichnen, ohne dass jemand etwas angetippt hat (Abgleich mit einem anderen Gerät, neuer Tag): Das Menü am „+“
// einer Eingabe bleibt dabei offen. Es geht nur zu, wenn es sein „+“ nicht mehr gibt.
function renderInBackground() {
 const menu = document.querySelector('.kindmenu');
 render(!!menu);
 if (!menu) return;
 const anchor = kindAnchorOf(menu.dataset.key);
 if (anchor) placeKindMenu(menu, anchor);
 else closeKatMenu();
}
/* Handy (ohne Maus, kein Drüberfahren): Statt aller „+“-Linien ist pro Spalten-Liste nur die unterste
   zu sehen (Klasse .tvis). */
function markTouchStrips() {
 // Im Backlog bleibt das „+“ versteckt (wie am Desktop)
 document.querySelectorAll('#acc [data-drop="zone"]:not([data-bl="1"])').forEach(zone => {
  const strips = [...zone.querySelectorAll('.insroot')].filter(x => x.closest('[data-drop="zone"]') === zone);
  if (strips.length) strips.at(-1).classList.add('tvis');
 });
}
// Blendet die Kanten der Spalten aus, wenn man seitlich weiterwischen kann (CSS-Klassen ovf, ovf-l, ovf-r)
function updateColumnEdges() {
 // Desktop: in jedem offenen Bereich (dort stehen die Randpfeile nur, wenn es in der Richtung weitergeht)
 const all = isNarrow() ? [$('#cols')] : [...document.querySelectorAll('#acc .cat.open .cols')];
 all.forEach(cols => {
  if (!cols) return;
  const bereichEl = cols.closest('.cat');
  const overflows = cols.scrollWidth > cols.clientWidth + 4;
  bereichEl.classList.toggle('ovf', overflows);
  bereichEl.classList.toggle('ovf-r', overflows && cols.scrollLeft < cols.scrollWidth - cols.clientWidth - 4);
  bereichEl.classList.toggle('ovf-l', overflows && cols.scrollLeft > 4);
 });
 clearFabFromFields();
}
// Markiert den Knopf der sichtbaren Kategorie-Spalte in der Kategorie-Navigation als aktuell
function markCurrentTab() {
 // über den Ort (Bereich und Kategorie), damit es auch mit mehreren offenen Bereichen stimmt
 const [cat, area] = currentPlace().split('|');
 document.querySelectorAll('.tab[data-i]').forEach(b => b.setAttribute('aria-current', b.dataset.cat === cat && b.dataset.area === area));
 updateQuickBar();
 markQuickTarget();
}
// Zu Kategorie-Spalte Nr. index wischen/scrollen. Mit highlight leuchtet die Spalte kurz auf
// (Klick in der Kategorie-Navigation), damit man sieht, wo man gelandet ist.
function goToColumn(index, highlight = false) {
 currentColumn = index;
 const cols = $('#cols');
 const column = cols && cols.children[index];
 if (column) {
  // Während des Scrollens die Markierung nicht vom Scroll-Ereignis umsetzen lassen
  // (die letzte Spalte kann oft nicht ganz nach links rutschen)
  columnJumpUntil = Date.now() + 800;
  cols.scrollTo({ left: column.offsetLeft - cols.offsetLeft, behavior: state.anim ? 'smooth' : 'auto' });
  // Aufleuchten nur am Desktop, wo mehrere Spalten zugleich zu sehen sind. Am Handy ist die Spalte die einzige.
  if (highlight && !isNarrow()) {
   column.classList.remove('jump');
   void column.offsetWidth; // Animation neu starten, auch bei zweitem Klick
   column.classList.add('jump');
   setTimeout(() => column.classList.remove('jump'), 1100);
  }
 }
 markCurrentTab();
}
addEventListener('resize', updateColumnEdges);
