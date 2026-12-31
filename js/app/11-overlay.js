// Meine Power-Liste, Teil 11: Das Overlay hinter ⋯ (To-Do, Karte, Bereich, Kategorie), Menü der App, Darstellung, Einstellungen.
// Alle Teile teilen sich einen Namensraum; die Reihenfolge steht in index.html (siehe DEVELOPING.md).
/* ---------- Ein Overlay für alles. Das ⋯ öffnet es direkt (kein Zwischenmenü). ----------
   Grundaufbau, für jedes Ding gleich, nur verschieden „bestückt“ (ovShellHtml):
     1. oben klein in Großbuchstaben die Art: Bereich, Kategorie, Themenkarte, Einzel-To-Do, Liste, Tagesplan.
        Bei To-Dos, Themenkarten und Kategorien ist das ein Auswahlmenü (mit Symbol): Art umstellen (ovKindMenuHtml).
     2. Name (bei Kategorie mit Symbol davor, bei Bereich mit Farbe davor), darunter Notiz bzw. Beschreibung
     3. „In: …“ bzw. „Position“ (Ort mit Auswahlmenüs, Reihenfolge per Ziehen), darunter inAfter (z. B. die
        aufklappbare Positionsliste). 1.16.1 (Bo): Name und Beschreibung stehen direkt unter der Art, der Ort danach.
     4. „Einstellungen“ als Akkordeon. Aktionen ohne Aufklappen (Liste kopieren, Neu erstellen) sind einfache Zeilen.
        Löschen steht immer ganz unten, rot, mit Mülleimer und kurzer Rückfrage im aufgeklappten Punkt.
     5. unten „Abbrechen“ und „Fertig“, oben rechts das X.
   Entwurf: Erst „Fertig“ übernimmt die Änderungen. „Abbrechen“, X und Esc verwerfen sie (state zurück auf den
   Stand vor dem Öffnen). Klick daneben schließt nicht. Ausnahmen, die sofort gelten:
     - Markierungen anlegen und löschen (sie gelten für alle To-Dos, state.tags)
     - Aktionen (Duplizieren, Neu erstellen, Löschen, Liste kopieren). Duplizieren und Neu erstellen übernehmen
       vorher, was im Overlay geändert wurde, und schließen es.
   Freischaltung und Abhängigkeiten ändern state gleich (damit die Kette im Overlay stimmt), werden bei „Abbrechen“
   aber mit verworfen. Art und Ort werden erst bei „Fertig“ umgestellt. */
const ICON_COPY = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>';
// Symbole der Punkte im To-Do-Overlay: Etikett (Markierung), zwei verbundene Kreise (Freischaltung und Abhängigkeit)
const ICON_TAG_SMALL = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 12.4V5a1.5 1.5 0 0 1 1.5-1.5h7.4l8.2 8.2a1.6 1.6 0 0 1 0 2.3l-6.6 6.6a1.6 1.6 0 0 1-2.3 0z"/><circle cx="8.3" cy="8.3" r="1.4"/></svg>';
const ICON_LINK_SMALL = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6.5" cy="17.5" r="3.2"/><circle cx="17.5" cy="6.5" r="3.2"/><path d="M8.8 15.2l6.4-6.4"/></svg>';
const ICON_PLUS_ROW = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';
const OV_KIND_LABELS = { bereich: 'Bereich', kategorie: 'Kategorie', theme: 'Themenkarte', single: 'Einzel-To-Do', list: 'Liste', heute: 'Tagesplan' };
// Markierungen (Tags): state.tags = [{ id, name, color }], am To-Do bzw. an der Themenkarte task.tags = [IDs].
// Knallige Farben, damit sie sich von den gedeckten Bereichsfarben abheben. Rot bleibt „Wichtig!“ vorbehalten.
const TAG_COLORS = ['#ff2d95', '#ff7a00', '#ffc400', '#19c26b', '#00bcd4', '#2f6bff', '#a033ff'];
const allTags = () => Array.isArray(state.tags) ? state.tags : [];
const tagsOf = task => (task && Array.isArray(task.tags) ? task.tags : []).map(id => allTags().find(g => g.id === id)).filter(Boolean);
// Linien am linken Rand (To-Do-Zeile bzw. ganze Themenkarte). Der Name steht im Tooltip und für Screenreader.
function tagLinesHtml(task, cls) {
 const tags = tagsOf(task);
 if (!tags.length || task.done) return '';
 return `<span class="${cls}" role="img" aria-label="Markierung: ${esc(tags.map(g => g.name).join(', '))}" title="${esc(tags.map(g => g.name).join(', '))}">`
  + tags.map(g => `<i style="--tg:${g.color}"></i>`).join('') + '</span>';
}
// Verweise auf gelöschte Markierungen entfernen
function cleanTagRefs() {
 const ids = new Set(allTags().map(g => g.id));
 Object.values(state.tasks).forEach(t => {
  if (!Array.isArray(t.tags)) return;
  const keep = t.tags.filter(id => ids.has(id));
  if (keep.length) t.tags = keep; else delete t.tags;
 });
}

// ---- Bausteine ----
// Alle Punkte sind beim Öffnen zugeklappt. Offen ist nur ein Punkt, den man gezielt gewählt hat
// (z. B. „Markierung setzen …“ im Menü oder Löschen per Wischen). Die aktuelle Einstellung (.accv) steht am Handy
// klein und grau unter dem Titel statt dahinter, damit der Titel nicht hässlich umbricht.
const ovAccHtml = (sec, title, body, { value = '', open = false, cls = '', icon = '' } = {}) =>
 `<section class="acc${cls ? ' ' + cls : ''}" data-sec="${sec}"><button type="button" class="acch" data-ov="acc" aria-expanded="${open}">${icon}<span class="acctw"><span class="acct">${title}</span>`
 + `<small class="accv">${value}</small></span>${ICON_CHEVRON}</button><div class="accb"${open ? '' : ' hidden'}>${body}</div></section>`;
// Klappt einen Punkt auf oder zu, true = jetzt offen
function accKlappen(button) {
 const open = button.getAttribute('aria-expanded') !== 'true';
 button.setAttribute('aria-expanded', open);
 button.nextElementSibling.hidden = !open;
 return open;
}
// Für Overlays ohne ovDialog: Punkte im offenen Overlay klappbar machen. sec = gleich aufklappen, onOpen(Punkt, Inhalt)
function accStart(sec, onOpen) {
 const klappen = head => { if (accKlappen(head) && onOpen) onOpen(head.parentElement.dataset.sec, head.nextElementSibling); };
 document.querySelectorAll('#modal .acch').forEach(head => { head.onclick = () => klappen(head); });
 const first = sec && $(`#modal [data-sec="${sec}"] .acch`);
 if (first) klappen(first);
}
const ovActHtml = (act, title, icon) => `<button type="button" class="acch accact" data-ov="${act}">${icon}<span class="acct">${title}</span></button>`;
// Löschen: ganz unten, rot, Mülleimer. Aufgeklappt die Rückfrage mit den Knöpfen (buttons = [[act, label, cls]])
const ovDeleteHtml = (title, question, buttons, open) => ovAccHtml('del', title,
 `<p class="ovq">${question}</p><div class="ovqbtns"><button type="button" class="btn ghost" data-ov="accclose">Abbrechen</button>`
 + buttons.map(([act, label, cls]) => `<button type="button" class="btn ${cls || ''}" data-ov="${act}">${label}</button>`).join('') + '</div>',
 { cls: 'danger', icon: ICON_TRASH, open });
function ovShellHtml({ kind, kindHtml = '', inHtml = '', inAfter = '', mainHtml = '', accHtml = '', afterAcc = '' }) {
 return `<div class="ov" data-kind="${kind}"><div class="ovkind">${kindHtml || `<span class="ovklbl">${OV_KIND_LABELS[kind]}</span>`}</div>`
  + `<div class="ovmain">${mainHtml}</div>`
  + (inHtml ? `<div class="ovin">${inHtml}</div>` : '') + inAfter
  + `<h3 class="ovsec">Einstellungen</h3><div class="ovacc">${accHtml}</div>${afterAcc}`
  + `<div class="btns ovbtns">${buttonHtml('', 'Abbrechen', 'ghost')}${buttonHtml('ok', 'Fertig', 'pri')}</div></div>`;
}
/* ---- Auswahlmenü der Art, oben im Overlay ----
   options = [[Wert, Name, Symbol, Erklärung (optional)]], label = { icon, name } auf dem Knopf, extra = was unter den
   Arten steht. Das gewählte steht im versteckten Feld name. Ein Tipp daneben klappt es zu (ovRun). */
const ovKindMenuHtml = ({ name, title, options, current, label, extra = '' }) =>
 `<button type="button" class="ovkbtn" data-ov="kindmenu" data-title="${title}" aria-haspopup="true" aria-expanded="false" aria-label="${title}: ${label.name}. Ändern">`
 + `<span class="ovkic">${label.icon}</span><span class="ovkname">${label.name}</span>${ICON_CHEVRON}</button>`
 + `<div class="ovkmenu" hidden><div role="listbox" aria-label="${title}">${options.map(([value, text, icon, sub]) =>
  `<button type="button" role="option" data-ov="kindpick" data-kind="${value}" aria-selected="${value === current}">`
  + `${icon}<span>${text}${sub ? `<small>${sub}</small>` : ''}</span><b class="kmark" aria-hidden="true"></b></button>`).join('')}</div>${extra}</div>`
 + `<input type="hidden" name="${name}" value="${current}">`;
function ovKindMenuOpen(box, open) {
 const menu = box.querySelector('.ovkmenu');
 if (!menu || menu.hidden === !open) return;
 menu.hidden = !open;
 box.querySelector('.ovkbtn').setAttribute('aria-expanded', open);
 if (open) menu.querySelector('[aria-selected=true]')?.focus();
}
function ovKindLabel(box, { icon, name }) {
 const button = box.querySelector('.ovkbtn');
 button.querySelector('.ovkic').innerHTML = icon;
 button.querySelector('.ovkname').textContent = name;
 button.setAttribute('aria-label', `${button.dataset.title}: ${name}. Ändern`);
}
// Gewählte Art merken (gilt mit „Fertig“)
function ovKindSet(button, box) {
 box.querySelector('.ovkind input[type=hidden]').value = button.dataset.kind;
 box.querySelectorAll('.ovkmenu [role=option]').forEach(o => o.setAttribute('aria-selected', o === button));
}
const ovKindMenuHandler = (button, box) => ovKindMenuOpen(box, box.querySelector('.ovkmenu').hidden);

// Öffnet das Overlay. handlers: { [data-ov]: (button, box) => … } für die Knöpfe im Overlay, onChange(event, box).
// Gibt { v, vals } zurück (v = 'ok' bei „Fertig“, sonst eine Aktion oder null/'' = verwerfen).
// sticky = false: Ein Klick neben das Overlay schließt es.
async function ovRun(html, handlers = {}, onChange = null, setup = null, sticky = true) {
 const pending = modal(html, { sticky });
 const box = $('#modal .box');
 const listening = new AbortController();
 const only = { signal: listening.signal };
 box.addEventListener('click', event => {
  if (!event.target.closest('.ovkbtn, .ovkmenu')) ovKindMenuOpen(box, false);
  const button = event.target.closest('[data-ov]');
  if (!button || !box.contains(button)) return;
  const act = button.dataset.ov;
  if (act === 'acc') { accKlappen(button); return; }
  if (act === 'accclose') {
   const head = button.closest('.acc').querySelector('.acch');
   head.setAttribute('aria-expanded', 'false');
   head.nextElementSibling.hidden = true;
   return;
  }
  if (handlers[act]) handlers[act](button, box, event);
 }, only);
 if (onChange) {
  box.addEventListener('change', event => onChange(event, box), only);
  box.addEventListener('input', event => onChange(event, box), only);
 }
 if (setup) setup(box, only);
 const r = await pending;
 listening.abort();
 return r;
}
const ovClose = value => { if (closeOpenModal) closeOpenModal(value); };
// Verwerfen: state zurück. Markierungen (global) bleiben, wie sie jetzt sind.
function ovDiscard(before) {
 const tags = allTags();
 state = JSON.parse(before);
 if (tags.length) state.tags = tags; else delete state.tags;
 cleanTagRefs();
 save();
 render();
}
const ovOption = (value, text, selected, disabled = false) => `<option value="${esc(value)}"${selected ? ' selected' : ''}${disabled ? ' disabled' : ''}>${esc(text)}</option>`;
const ovSelect = (name, label, options, cls = '') => `<select class="ovsel${cls ? ' ' + cls : ''}" name="${name}" aria-label="${label}">${options}</select>`;

/* ---- Position per Ziehen (Kategorie in ihrem Bereich, Bereich in der Liste der Bereiche) ----
   Ein kleines Auswahlmenü „Position 2“ klappt die Liste mit Nummern auf. Die eigene Zeile ist hervorgehoben und
   lässt sich am Griff ziehen (oder mit den Pfeilen eine Stelle hoch/runter). list = [{ id, name }], ownId. */
function ovPosHtml(list, ownId) {
 return list.map((x, i) => x.id === ownId
  ? `<li class="cur" data-id="${esc(x.id)}"><b class="ovpnum">${i + 1}</b><span class="ovpgrip" aria-hidden="true">${ICON_GRIP}</span><span class="ovpname">${esc(x.name)}</span>`
   + `<button type="button" class="mini" data-ov="posup" aria-label="Eine Stelle nach oben">↑</button><button type="button" class="mini" data-ov="posdown" aria-label="Eine Stelle nach unten">↓</button></li>`
  : `<li data-id="${esc(x.id)}"><b class="ovpnum">${i + 1}</b><span class="ovpname">${esc(x.name)}</span></li>`).join('');
}
function ovPosRenumber(box) {
 const items = [...box.querySelectorAll('.ovpos li')];
 items.forEach((li, i) => { li.querySelector('.ovpnum').textContent = i + 1; });
 const cur = items.findIndex(li => li.classList.contains('cur'));
 const button = box.querySelector('.ovposbtn b');
 if (button) button.textContent = cur + 1;
 const field = box.querySelector('[name=pos]');
 if (field) field.value = cur;
 return cur;
}
const ovPosHandlers = {
 pos: (button, box) => {
  const list = box.querySelector('.ovpos');
  list.hidden = !list.hidden;
  button.setAttribute('aria-expanded', !list.hidden);
 },
 posup: (button, box) => { const li = button.closest('li'); if (li.previousElementSibling) li.previousElementSibling.before(li); ovPosRenumber(box); button.focus(); },
 posdown: (button, box) => { const li = button.closest('li'); if (li.nextElementSibling) li.nextElementSibling.after(li); ovPosRenumber(box); button.focus(); }
};
// Ziehen am Griff (Maus und Finger). Die Stelle steht im versteckten Feld „pos“; wird es von außen gesetzt
// (rebuildSeite in 19), rückt die eigene Zeile dorthin.
function ovPosSetup(box, only) {
 box.addEventListener('change', event => {
  if (event.target.name !== 'pos') return;
  const list = box.querySelector('.ovpos'), li = list.querySelector('.cur');
  const to = Number(event.target.value);
  li.remove();
  list.insertBefore(li, list.children[to] || null);
  ovPosRenumber(box);
 }, only);
 box.addEventListener('pointerdown', event => {
  const li = event.target.closest('.ovpos li.cur');
  if (!li || event.target.closest('button')) return;
  event.preventDefault();
  li.setPointerCapture?.(event.pointerId);
  li.classList.add('drag');
  const move = e => {
   const others = [...li.parentElement.children].filter(x => x !== li);
   const below = others.find(x => { const r = x.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; });
   if (below) below.before(li); else li.parentElement.append(li);
   ovPosRenumber(box);
  };
  const up = () => {
   li.classList.remove('drag');
   li.removeEventListener('pointermove', move);
   li.removeEventListener('pointerup', up);
   li.removeEventListener('pointercancel', up);
  };
  li.addEventListener('pointermove', move);
  li.addEventListener('pointerup', up);
  li.addEventListener('pointercancel', up);
 }, only);
}
const ovPosRowHtml = (list, ownId, label) => {
 const index = list.findIndex(x => x.id === ownId);
 return `<span class="ovinl">Position</span><button type="button" class="ovposbtn" data-ov="pos" aria-expanded="false" aria-label="${label}: Position ändern"><b>${index + 1}</b>${ICON_CHEVRON}</button><input type="hidden" name="pos" value="${index}">`;
};

/* ---- Wiederkehren (Wiederholung) im Akkordeon ----
   Wie oft: Nie / Täglich / An bestimmten Wochentagen / Alle x Tage, Wochen, Monate oder Jahre ab einem gewählten ersten
   Termin (auch „jeden 2. oder 3. Tag“, rep.every, steht dort). Wie lange: Dauerhaft / Für X Tage / Bis zu einem Datum.
   Darunter steht, wie viele Tage noch übrig sind (repInfoText).
   Übernommen wird es erst mit „Fertig“; nur eine echte Änderung zählt ab heute (rep.from). Wer nur das Ende ändert,
   behält den Takt. */
// Monatlich: am selben Datum oder am selben Wochentag wie der erste Termin („am 2. Sonntag“, „am letzten Sonntag“).
// Einen 5. Wochentag gibt es nicht jeden Monat, dort bleibt nur der letzte.
function monthDayOptions(from, chosen) {
 const { nth, last } = weekdayInMonth(from), date = dateOfKey(from);
 const weekday = date.toLocaleDateString('de-DE', { weekday: 'long' });
 const value = chosen === 'nth' && nth > 4 ? 'last' : chosen === 'last' && !last ? 'nth' : chosen;
 return ovOption('date', `am ${date.getDate()}.`, value === 'date')
  + (nth > 4 ? '' : ovOption('nth', `am ${nth}. ${weekday}`, value === 'nth'))
  + (last ? ovOption('last', `am letzten ${weekday}`, value === 'last') : '');
}
// Ab wann „Für eine Anzahl Tage“ zählt
const repCountHint = (rep, every) => every === 'step' ? 'ab dem ersten Termin gezählt'
 : rep && rep.end === 'count' && rep.from < todayKey() ? `läuft seit ${repDateText(rep.from)}, eine neue Anzahl zählt ab heute` : 'ab heute mitgezählt';
// Erster Termin aus dem Feld. Unvollständig getippte Jahre (0002) zählen nicht.
const firstDayFromVals = vals => DAY_KEY_PATTERN.test(vals.rfrom || '') && vals.rfrom >= '1900' ? vals.rfrom : todayKey();
function repBodyHtml(task) {
 const today = todayKey();
 const rep = validRep(task.rep) ? task.rep : null;
 const interval = rep && repInterval(rep);
 const every = !rep ? 'none' : interval || repEvery(rep) > 1 ? 'step' : isDaily(rep) ? 'daily' : 'weekly';
 const days = every === 'weekly' ? rep.days : [weekdayOfKey(today)];
 const end = rep && ['count', 'date'].includes(rep.end) ? rep.end : 'never';
 const n = rep && Number.isInteger(rep.n) && rep.n > 0 ? rep.n : 30;
 const until = rep && DAY_KEY_PATTERN.test(rep.until || '') ? rep.until : addDaysToKey(today, 30);
 const radio = (name, value, label, sub, checked) => `<label class="srow"><input type="radio" name="${name}" value="${value}"${checked ? ' checked' : ''}>`
  + `<span class="tx">${label}${sub ? `<small>${sub}</small>` : ''}</span><i aria-hidden="true"></i></label>`;
 const weekdays = WEEKDAY_NAMES.map((name, d) => `<label><input type="checkbox" name="wd${d}"${days.includes(d) ? ' checked' : ''}><b>${name}</b></label>`).join('');
 return `<div class="hset repset"><h3 class="shd">Wie oft</h3><div class="sgrp">`
  + radio('every', 'none', 'Nicht wiederholen', '', every === 'none')
  + radio('every', 'daily', 'Täglich', '', every === 'daily')
  + radio('every', 'weekly', 'An bestimmten Tagen jede Woche', '', every === 'weekly')
  + `<div class="wdays" role="group" aria-label="Wochentage">${weekdays}</div>`
  + radio('every', 'step', 'Alle x Tage, Wochen oder Monate', 'Abstand selbst einstellen, auch Jahre', every === 'step')
  + `<div class="repn rstep"><span>Alle</span><input class="field" type="number" name="step" min="1" max="${REP_MAX_STEP}" inputmode="numeric" value="${interval ? rep.step : every === 'step' ? repEvery(rep) : 2}" aria-label="Abstand">`
  + ovSelect('unit', 'Tage, Wochen, Monate oder Jahre', Object.entries(REP_UNITS).map(([unit, name]) => ovOption(unit, name, unit === (interval || (every === 'step' ? 'day' : 'week')))).join('')) + '</div>'
  + `<label class="repn rfrom"><span>Erster Termin</span><input class="field" type="date" name="rfrom" value="${every === 'step' ? rep.from : today}"></label>`
  + `<label class="repn rfrom rmon"${interval === 'month' ? '' : ' hidden'}><span>Immer</span>${ovSelect('mon', 'An welchem Tag im Monat', monthDayOptions(every === 'step' ? rep.from : today, !interval || !repNth(rep) ? 'date' : repNth(rep) < 0 ? 'last' : 'nth'))}</label>`
  + `</div><div class="rhow"${every === 'none' ? ' hidden' : ''}><h3 class="shd">Wie lange</h3><div class="sgrp">`
  + radio('end', 'never', 'Dauerhaft', '', end === 'never')
  + radio('end', 'count', 'Für eine Anzahl Tage', repCountHint(rep, every), end === 'count')
  + `<div class="repn rcount"><input class="field" type="number" name="n" min="1" max="3650" inputmode="numeric" value="${n}" aria-label="Anzahl Tage"><span>Tage</span></div>`
  + radio('end', 'date', 'Bis zu einem Datum', 'einschließlich', end === 'date')
  + `<div class="repn rdate"><input class="field" type="date" name="until" min="${today}" value="${until}" aria-label="Letzter Tag"></div>`
  + `</div><p class="snote repinfo" role="status">${esc(repInfoText(rep))}</p>${headPlaceHtml(task)}</div><p class="snote">${isCard(task) ? 'An jedem fälligen Tag steht die Karte mit allen offenen To-Dos darin von selbst im Tagesplan.'
   : 'Abgehakt gilt nur für den Tag: Am nächsten fälligen Tag ist es wieder offen und steht von selbst im Tagesplan.'}</p></div>`;
}
// Unter „Wie lange“: in welchem Abschnitt es im Tagesplan steht, ein Auswahlfeld pro eingeschaltetem Abschnittsset.
// Gilt mit „Fertig“ für heute und alle folgenden Tage (setHeadPlace).
const headPlaceSets = () => headSets().filter(set => set.on && set.heads.length);
function headPlaceHtml(task) {
 const sets = headPlaceSets();
 if (!sets.length) return '';
 const optionText = line => { const h = setDayHeadText({}, line); return h.pause ? `Nach der Pause${h.t ? ': ' + h.t : ''}` : h.t; };
 return `<h3 class="shd">Abschnitt im Tagesplan</h3>` + sets.map(set => {
  const at = headPlaceIn(task, set);
  return `<label class="hplace">${sets.length > 1 ? `<span>${esc(set.name)}</span>` : ''}`
   + ovSelect('hp_' + esc(set.id), `Abschnitt im Tagesplan, ${esc(set.name)}`, ovOption('', 'Keiner', at === null)
    + set.heads.map((line, i) => ovOption(String(i), optionText(line), i === at)).join('')) + '</label>';
 }).join('') + '<p class="snote">Gilt für heute und alle folgenden Tage.</p>';
}
// Zwei Sets am selben Wochentag: Ein To-Do steht nur in einem davon, das andere Feld springt auf „Keiner“
function headPlaceChanged(box, field) {
 const set = getHeadSet(field.name.slice(3));
 if (!set || field.value === '') return;
 headPlaceSets().filter(s => s !== set && headSetsMeet(s, set)).forEach(s => { box.querySelector(`[name="hp_${CSS.escape(s.id)}"]`).value = ''; });
}
function applyHeadPlace(task, vals) {
 if (!isRepeating(task)) return;
 const changed = headPlaceSets().map(set => [set, vals['hp_' + set.id]])
  .filter(([set, value]) => value !== undefined && value !== String(headPlaceIn(task, set) ?? ''));
 // Erst wegnehmen, dann einsortieren, damit „Keiner“ im einen Set die Wahl im anderen nicht überschreibt
 changed.filter(([, value]) => value === '').forEach(([set]) => setHeadPlace(task, set, null));
 changed.filter(([, value]) => value !== '').forEach(([set, value]) => setHeadPlace(task, set, Number(value)));
}
// Unter „Wie lange“: was die Einstellung bedeutet, bei eigenem Abstand der nächste Termin, bei begrenzten die Resttage
function repInfoText(rep) {
 if (!rep) return '';
 const today = todayKey(), last = repLastDay(rep), parts = [];
 if (last && last < today) return `Beendet seit ${repDateText(last)}.`;
 if (repInterval(rep) || repEvery(rep) > 1) {
  const next = isDueOn(rep, today) ? today : nextDueAfter(rep, today);
  parts.push(next ? `Nächster Termin: ${next === today ? 'heute' : repDateText(next)}.` : 'Bis dahin gibt es keinen Termin mehr.');
 }
 if (last) parts.push(last === today ? 'Heute ist der letzte Tag.' : `Noch ${daysBetweenKeys(today, last) + 1} Tage, letzter Tag: ${repDateText(last)}.`);
 return parts.join(' ');
}
// Kopf und Hinweis des Punkts „Wiederkehren“ auf den Stand der Felder bringen
function showRep(box, task) {
 const vals = readModalValues(box);
 box.querySelector('.rmon').hidden = vals.unit !== 'month';
 box.querySelector('[name=mon]').innerHTML = monthDayOptions(firstDayFromVals(vals), vals.mon);
 box.querySelector('[name=end][value=count] + .tx small').textContent = repCountHint(validRep(task.rep) ? task.rep : null, vals.every);
 const rep = repFor(task, readModalValues(box));
 box.querySelector('.rhow').hidden = !rep;
 box.querySelector('.repinfo').textContent = repInfoText(rep);
 box.querySelector('[data-sec=rep] .accv').textContent = repValueText(rep);
}
// Wiederholung aus den Feldern (null = keine). Ohne Wochentag wäre es nie dran: dann der heutige Tag.
// old = bisherige Wiederholung: Ein schon vergangenes Enddatum bleibt stehen, wenn es niemand ändert.
function repFromVals(vals, old = null) {
 if (!vals.every || vals.every === 'none') return null;
 const today = todayKey();
 if (vals.every === 'step') {
  const from = firstDayFromVals(vals);
  const step = Math.min(Math.max(Math.round(Number(vals.step)) || 1, 1), REP_MAX_STEP);
  const rep = stepRep(Object.hasOwn(REP_UNITS, vals.unit) ? vals.unit : 'week', step, from);
  if (rep.interval === 'month' && (vals.mon === 'nth' || vals.mon === 'last')) rep.nth = vals.mon === 'last' ? -1 : weekdayInMonth(from).nth;
  return withRepEnd(rep, vals, old);
 }
 let days = WEEKDAY_NAMES.map((_, d) => d).filter(d => vals[`wd${d}`]);
 if (vals.every === 'daily') days = [0, 1, 2, 3, 4, 5, 6];
 if (!days.length) days = [weekdayOfKey(today)];
 return withRepEnd({ days, from: today, end: 'never' }, vals, old);
}
function withRepEnd(rep, vals, old) {
 const today = todayKey();
 rep.end = vals.end || 'never';
 const count = Math.round(Number(vals.n));
 if (rep.end === 'count') rep.n = count > 0 ? Math.min(count, 3650) : 1;
 if (rep.end === 'date' && old && old.end === 'date' && vals.until === old.until) rep.until = old.until;
 else if (rep.end === 'date') rep.until = DAY_KEY_PATTERN.test(vals.until || '') && vals.until >= today ? vals.until : today;
 return rep;
}
const repSameDays = (a, b) => a.days.join() === b.days.join() && repEvery(a) === repEvery(b) && repInterval(a) === repInterval(b)
 && (!repInterval(a) || (a.step === b.step && repNth(a) === repNth(b))) && ((!repInterval(a) && repEvery(a) === 1) || a.from === b.from);
const repSame = (a, b) => (!a && !b) || (!!a && !!b && repSameDays(a, b) && (a.end || 'never') === b.end
 && (b.end !== 'count' || a.n === b.n) && (b.end !== 'date' || a.until === b.until));
// Wiederholung, die mit diesen Feldern gilt: ohne Änderung die bisherige. Ändert sich nur das Ende einer laufenden
// Wiederholung, zählt sie weiter ab ihrem ersten Tag, damit z. B. „jeden 2. Tag“ im Takt bleibt. Eine neue Anzahl Tage
// zählt ab heute, bei eigenem Abstand ab dem gewählten ersten Termin.
function repFor(task, vals) {
 const old = validRep(task.rep) ? task.rep : null;
 const next = repFromVals(vals, old);
 if (repSame(old, next)) return old;
 const last = old && repLastDay(old);
 if (old && next && next.end !== 'count' && repSameDays(old, next) && (!last || last >= todayKey())) next.from = old.from;
 return next;
}
function applyRep(task, vals) {
 const old = validRep(task.rep) ? task.rep : null;
 const next = repFor(task, vals);
 if (repSame(old, next)) return;
 // Neu wiederkehrend kommt es erst einmal nach „Regelmäßig“ (frei fällt weg), außer es steht mit anderen auf einer
 // Karte (keepOnCard)
 if (!old || !next) delete task.frei;
 if (!next) { delete task.rep; delete task.repDone; delete task.repAuto; delete task.repSkip; delete task.repOrder; delete task.repExtra; return; }
 task.rep = next;
 delete task.repAuto;   // neu eingestellt: heute darf es (wieder) von selbst in den Tagesplan
}
// „Täglich, noch 12 Tage“
const repValueText = rep => rep ? [repText(rep), repLeftText(rep)].filter(Boolean).join(', ') : 'Nie';

/* ---- Getimt im Akkordeon ----
   Nicht getimt / An einem Tag (Datum). Wird es getimt, ist Wiederkehren aus (und umgekehrt). Gilt mit „Fertig“. */
function dueBodyHtml(task) {
 const today = todayKey();
 const on = hasDue(task);
 const value = on ? task.due : addDaysToKey(today, 1);
 const radio = (value, label, sub, checked) => `<label class="srow"><input type="radio" name="timed" value="${value}"${checked ? ' checked' : ''}>`
  + `<span class="tx">${label}${sub ? `<small>${sub}</small>` : ''}</span><i aria-hidden="true"></i></label>`;
 return `<div class="hset dueset"><div class="sgrp">`
  + radio('none', 'Nicht getimt', '', !on)
  + radio('on', 'An einem bestimmten Tag', !isCard(task) && sharesCard(task) ? 'bleibt auf seiner Karte' : 'liegt bis dahin unter „Getimt“', on)
  + `<div class="repn rdue"><input class="field" type="date" name="due" min="${on && task.due < today ? task.due : today}" value="${value}" aria-label="An welchem Tag"></div>`
  + `</div><p class="snote">${isCard(task) ? 'An dem Tag steht die Karte mit allen offenen To-Dos darin von selbst im Tagesplan.'
   : 'An dem Tag steht es von selbst im Tagesplan, bei Planung über mehrere Tage in der Spalte dieses Tages.'}</p></div>`;
}
const dueFromVals = vals => vals.timed === 'on' && DAY_KEY_PATTERN.test(vals.due || '') ? vals.due : null;
const dueValueText = key => key ? dueText(key) : 'Nein';

/* ---- Markierung setzen ----
   „Wichtig!“ (wie bisher: roter Kreis, steht ganz oben; bei der Themenkarte rote Linie) und eigene Markierungen.
   Eigene Markierungen sind eine schmale Linie am linken Rand: an der To-Do-Zeile, bei einer Themenkarte am ganzen
   Kartenrand (neben einer schon vorhandenen Linie). „+ Markierung“ legt eine neue an (gilt dann für alle To-Dos),
   der Mülleimer daneben löscht sie überall. checked = Set der angehakten IDs ('imp' = Wichtig). */
function markBodyHtml(checked) {
 const chip = (name, label, color, on) => `<label class="tagchip${color ? '' : ' imp'}"${color ? ` style="--tg:${color}"` : ''}>`
  + `<input type="checkbox" name="${name}"${on ? ' checked' : ''}><i aria-hidden="true"></i><span>${label}</span></label>`;
 return `<div class="tags"><div class="tagrow">${chip('important', 'Wichtig!', '', checked.has('imp'))}</div>`
  + allTags().map(g => `<div class="tagrow" data-tag="${g.id}">${chip('tag_' + g.id, esc(g.name), g.color, checked.has(g.id))}`
   + `<button type="button" class="mini tagdel" data-ov="tagdel" data-tag="${g.id}" aria-label="Markierung „${esc(g.name)}“ löschen" title="Löschen">${ICON_TRASH}</button></div>`).join('')
  + `</div><button type="button" class="link tagadd" data-ov="tagnew">+ Markierung</button>`
  + `<div class="tagnew" hidden><input class="field" name="_tagname" placeholder="Name, z. B. Anrufen" autocomplete="off" aria-label="Name der Markierung" data-enter=".tagnew [data-ov=tagok]">`
  + `<div class="tagcols" role="radiogroup" aria-label="Farbe">${TAG_COLORS.map((c, i) => `<label style="--tg:${c}" aria-label="Farbe ${i + 1}"><input type="radio" name="_tagcolor" value="${c}"${i === 0 ? ' checked' : ''}></label>`).join('')}</div>`
  + `<div class="ovqbtns"><button type="button" class="btn ghost" data-ov="tagno">Abbrechen</button><button type="button" class="btn" data-ov="tagok">Anlegen</button></div></div>`
  + `<p class="snote">Eigene Markierungen gelten für alle To-Dos. Sie erscheinen als schmale Linie am linken Rand.</p>`;
}
const markChecked = box => new Set([...box.querySelectorAll('.tags input[type=checkbox]:checked')].map(i => i.name === 'important' ? 'imp' : i.name.slice(4)));
const markValueText = checked => [checked.has('imp') ? 'Wichtig!' : '', ...allTags().filter(g => checked.has(g.id)).map(g => g.name)].filter(Boolean).join(', ') || 'Keine';
function markRefresh(box, checked) {
 const body = box.querySelector('[data-sec=mark] .accb');
 body.innerHTML = markBodyHtml(checked);
 box.querySelector('[data-sec=mark] .accv').textContent = markValueText(checked);
}
const markHandlers = {
 tagnew: (button, box) => { box.querySelector('.tagnew').hidden = false; button.hidden = true; box.querySelector('[name=_tagname]').focus(); },
 tagno: (button, box) => markRefresh(box, markChecked(box)),
 tagok: (button, box) => {
  const name = box.querySelector('[name=_tagname]').value.trim();
  if (!name) { box.querySelector('[name=_tagname]').focus(); return; }
  const color = (box.querySelector('[name=_tagcolor]:checked') || {}).value || TAG_COLORS[0];
  const tag = { id: uid(), name, color };
  state.tags = [...allTags(), tag];
  const checked = markChecked(box);
  checked.add(tag.id);   // neu angelegt = gleich für dieses To-Do gesetzt
  markRefresh(box, checked);
 },
 tagdel: (button, box) => {
  const row = button.closest('.tagrow');
  const tag = allTags().find(g => g.id === button.dataset.tag);
  if (!tag) return;
  row.innerHTML = `<span class="tagask">„${esc(tag.name)}“ überall entfernen?</span><button type="button" class="btn ghost" data-ov="tagkeep">Nein</button>`
   + `<button type="button" class="btn danger" data-ov="tagkill" data-tag="${tag.id}">Entfernen</button>`;
 },
 tagkeep: (button, box) => markRefresh(box, markChecked(box)),
 tagkill: (button, box) => {
  const id = button.dataset.tag;
  const checked = markChecked(box);
  state.tags = allTags().filter(g => g.id !== id);
  if (!state.tags.length) delete state.tags;
  cleanTagRefs();
  checked.delete(id);
  markRefresh(box, checked);
 }
};
function applyMarks(task, vals) {
 if (vals.important) task.important = true; else delete task.important;
 const ids = allTags().filter(g => vals['tag_' + g.id]).map(g => g.id);
 if (ids.length) task.tags = ids; else delete task.tags;
}

/* ---- Freischaltung und Abhängigkeit ----
   Davor (worauf das To-Do wartet), das To-Do selbst und danach (was auf es wartet), untereinander wie die Kette auf
   der Karte. Hinter jedem To-Do ein Schalter mit Auge: weiß = startklar, grau durchgestrichen = ausgegraut.
   Voreingestellt ist er automatisch (nach den Linien). Von Hand umgestellt steht „↺ automatisch“ daneben.
   × löst eine Verbindung. Darunter „+ Erst freischalten nach …“ (Bereich → Kategorie → To-Do).
   Ganz oben das Freischaltdatum (task.sperreBis in 04-daten.js). Seine Felder gelten mit „Fertig“; Augen und Text darunter
   zeigen es schon vorher (lockPreview). Wer darunter etwas umstellt, übernimmt es gleich mit (lockCommit). */
function lockFieldsHtml(task) {
 const on = beforeUnlock(task);
 const [day, time = ''] = on ? task.sperreBis.split('T') : [addDaysToKey(todayKey(), 1)];
 return `<div class="ulock"><label class="ovkopfsw"><span>Erst ab einem Datum freischalten<small>Bis dahin ausgegraut und nicht abhakbar.</small></span>`
  + `<input type="checkbox" role="switch" name="locked"${on ? ' checked' : ''}><i aria-hidden="true"></i></label>`
  + `<div class="ulockat"><label><span>Ab</span><input class="field" type="date" name="ldate" min="${todayKey()}" value="${day}"></label>`
  + `<label><span>Uhrzeit (optional)</span><input class="field" type="time" name="ltime" value="${time}"></label></div></div>`;
}
const lockFromVals = vals => vals.locked && DAY_KEY_PATTERN.test(vals.ldate || '')
 ? vals.ldate + (/^\d{2}:\d{2}/.test(vals.ltime || '') ? 'T' + vals.ltime.slice(0, 5) : '') : null;
const lockCommit = (box, id) => { if (box.querySelector('[name=locked]')) setLock(getTask(id), lockFromVals(readModalValues(box))); };
function lockPreview(box, id) {
 const task = getTask(id);
 const { sperreBis, ready } = task;
 lockCommit(box, id);
 unlockShow(box, task);
 if (sperreBis === undefined) delete task.sperreBis; else task.sperreBis = sperreBis;
 if (ready === undefined) delete task.ready; else task.ready = ready;
}
function eyeSwitchHtml(t) {
 if (t.done) return '<span class="eyedone">erledigt</span>';
 const ready = !isWaiting(t);
 return (t.ready ? `<button type="button" class="eyeauto" data-ov="eyeauto" data-id="${t.id}" title="Wieder automatisch (nach den Linien)">↺ automatisch</button>` : '')
  + `<button type="button" class="eyesw" data-ov="eye" data-id="${t.id}" role="switch" aria-checked="${ready}"`
  + ` aria-label="${esc(shownTitle(t))}: ${ready ? 'startklar' : 'ausgegraut'}" title="${ready ? 'Startklar. Antippen: ausgrauen' : 'Ausgegraut. Antippen: startklar machen'}"><i>${ready ? ICON_EYE : ICON_EYE_OFF}</i></button>`;
}
function unlockBodyHtml(task) {
 const befores = [...new Set(task.needs)].map(getTask).filter(t => t && !isCard(t));
 const afters = allTasks().filter(t => t.needs.includes(task.id));
 const home = cardOf(task);
 const where = t => cardOf(t) !== home ? `<small>${esc(placeName(...placeOf(t).split('|')))}</small>` : '';
 const row = (t, cls, unlink) => `<li class="${cls}${t.done ? ' udone' : isWaiting(t) ? ' uwait' : ''}"><span class="udot" aria-hidden="true"></span>`
  + `<span class="utx">${esc(shownTitle(t))}${where(t)}</span>${unlink ? `<button type="button" class="mini" data-ov="${unlink}" data-id="${t.id}" aria-label="Verbindung zu „${esc(shownTitle(t))}“ lösen" title="Verbindung lösen">×</button>` : ''}${eyeSwitchHtml(t)}</li>`;
 return `<p class="ulbl">Davor</p>${befores.length ? `<ol class="uchain">${befores.map(t => row(t, '', 'unbefore')).join('')}</ol>` : `<p class="snote">${isLocked(task) ? `Kein To-Do. Es wartet nur auf sein Datum (${esc(unlockText(task.sperreBis))}).` : 'Nichts. Es wartet auf nichts.'}</p>`}`
  + `<ol class="uchain uself">${row(task, 'self', '')}</ol>`
  + `<p class="ulbl">Danach</p>${afters.length ? `<ol class="uchain">${afters.map(t => row(t, '', 'unafter')).join('')}</ol>` : '<p class="snote">Nichts wartet darauf.</p>'}`
  + `<button type="button" class="link" data-ov="linknew">+ Erst freischalten nach …</button>`
  + `<div class="ulink" hidden><select class="ovsel" name="_lb" aria-label="Bereich"></select><select class="ovsel" name="_lk" aria-label="Kategorie"></select>`
  + `<select class="ovsel" name="_lo" aria-label="To-Do"></select><div class="ovqbtns"><button type="button" class="btn ghost" data-ov="linkno">Abbrechen</button>`
  + `<button type="button" class="btn" data-ov="linkok">Verknüpfen</button></div></div>`
  + `<p class="snote">Das Auge zeigt, ob ein To-Do startklar ist (weiß) oder ausgegraut (grau). Antippen stellt es von Hand um.</p>`;
}
const unlockValueText = task => {
 const n = openNeeds(task).length;
 return task.ready === 'yes' ? 'von Hand startklar' : task.ready === 'no' ? 'von Hand ausgegraut'
  : [isLocked(task) ? unlockText(task.sperreBis) : '', n ? `wartet auf ${n}` : ''].filter(Boolean).join(', ') || 'startklar';
};
function unlockShow(box, task) {
 const sec = box.querySelector('[data-sec=dep]');
 sec.querySelector('.udeps').innerHTML = unlockBodyHtml(task);
 sec.querySelector('.accv').textContent = unlockValueText(task);
}
function unlockRefresh(box, id) {
 const task = getTask(id);
 if (!task || !box.querySelector('[data-sec=dep]')) return;
 lockCommit(box, id);
 unlockShow(box, task);
 render();
}
// Schalter: zeigt den tatsächlichen Zustand. Stimmt die Wahl mit „automatisch“ überein, fällt task.ready weg.
function toggleReady(t) {
 const makeReady = isWaiting(t);
 t.ready = makeReady ? 'yes' : 'no';
 const auto = openNeeds(t).length > 0 || beforeUnlock(t);   // automatisch ausgegraut?
 if (makeReady === !auto) delete t.ready;
}
function unlockHandlers(id) {
 return {
  eye: (button, box) => { lockCommit(box, id); const t = getTask(button.dataset.id); if (t) toggleReady(t); unlockRefresh(box, id); box.querySelector(`[data-ov=eye][data-id="${CSS.escape(button.dataset.id)}"]`)?.focus(); },
  eyeauto: (button, box) => { lockCommit(box, id); const t = getTask(button.dataset.id); if (t) delete t.ready; unlockRefresh(box, id); },
  unbefore: (button, box) => { unlinkBefore(getTask(id), button.dataset.id); unlockRefresh(box, id); },
  unafter: (button, box) => { const other = getTask(button.dataset.id); if (other) unlinkBefore(other, id); unlockRefresh(box, id); },
  linknew: (button, box) => {
   const task = getTask(id);
   const choices = canPrecede(id);
   const panel = box.querySelector('.ulink');
   if (!choices.length) { panel.innerHTML = '<p class="snote">Gerade passt nichts.</p>'; panel.hidden = false; button.hidden = true; return; }
   const lb = panel.querySelector('[name=_lb]'), lk = panel.querySelector('[name=_lk]'), lo = panel.querySelector('[name=_lo]');
   const [ownB, ownK] = placeOf(task).split('|');
   const bereiche = visibleBereiche().filter(b => choices.some(t => isIn(t, b.id)));
   const fillTasks = () => {
    const bereich = getBereich(lb.value);
    lo.innerHTML = taskOptionsHtml(choices.filter(t => isIn(t, lb.value, bereich && bereich.subs.length ? lk.value : '')));
   };
   const fillKat = preferred => {
    const bereich = getBereich(lb.value);
    const kats = bereich ? bereich.subs.filter(k => choices.some(t => isIn(t, bereich.id, k.id))) : [];
    const chosen = kats.find(k => k.id === preferred) || kats[0];
    lk.innerHTML = kats.map(k => ovOption(k.id, k.name, k === chosen)).join('');
    lk.hidden = !kats.length;
    fillTasks();
   };
   const start = bereiche.find(b => b.id === ownB) || bereiche[0];
   lb.innerHTML = bereiche.map(b => ovOption(b.id, b.name, b === start)).join('');
   fillKat(ownK);
   lb.onchange = () => fillKat('');
   lk.onchange = fillTasks;
   panel.hidden = false;
   button.hidden = true;
  },
  linkno: (button, box) => unlockRefresh(box, id),
  linkok: (button, box) => {
   const other = getTask(box.querySelector('[name=_lo]').value);
   if (other) unlockAfter(getTask(id), other);
   unlockRefresh(box, id);
  }
 };
}

/* Listenart (nur bei Listen sichtbar, siehe .ov[data-kind]): Abhakliste (Standard) oder Anhakliste (task.listMode) */
const LIST_MODES = [
 ['check', 'Abhakliste', 'Abgehaktes wird durchgestrichen und rutscht nach unten.'],
 ['pick', 'Anhakliste', 'Eine Sammlung zum Auswählen: Angehaktes steht fett oben, ohne Haken wieder an seinem Platz.']
];
const listModeName = mode => LIST_MODES.find(m => m[0] === mode)[1];
// Darunter: Wo steht An- bzw. Abgehaktes? (task.listTop) Die Texte passen sich der gewählten Listenart an
// (.lpk = Anhakliste, .lck = Abhakliste; per CSS umgeschaltet).
const LIST_TOPS = [
 ['section', ['Oben im Abschnitt', 'Unter seiner Zwischenüberschrift.'], ['Unten im Abschnitt', 'Am Ende seines Abschnitts.']],
 ['all', ['Gesammelt ganz oben', 'Alles Angehakte zusammen am Anfang der Liste.'], ['Gesammelt ganz unten', 'Alles Abgehakte zusammen am Ende der Liste.']]
];
const bothTexts = (pick, check) => `<span class="lpk">${pick}</span><span class="lck">${check}</span>`;
const listModeBodyHtml = task => `<div class="hset lmodeset"><div class="sgrp">${LIST_MODES.map(([value, label, sub]) =>
 `<label class="srow"><input type="radio" name="lmode" value="${value}"${(isPickList(task) ? 'pick' : 'check') === value ? ' checked' : ''}>`
 + `<span class="tx">${label}<small>${sub}</small></span><i aria-hidden="true"></i></label>`).join('')}</div>`
 + `<div class="ltopset"><h3 class="shd">${bothTexts('Angehaktes steht', 'Abgehaktes steht')}</h3><div class="sgrp">${LIST_TOPS.map(([value, pick, check]) =>
  `<label class="srow"><input type="radio" name="ltop" value="${value}"${(task.listTop === 'all' ? 'all' : 'section') === value ? ' checked' : ''}>`
  + `<span class="tx">${bothTexts(pick[0], check[0])}<small>${bothTexts(pick[1], check[1])}</small></span><i aria-hidden="true"></i></label>`).join('')}</div></div>`
 + `<p class="snote">Zwischenüberschrift: drei Bindestriche vor den Punkt, z. B. „---Klamotten“.</p></div>`;
const ICON_LIST_MODE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 7.5l2 2 3.5-4M12 7.5h8.5M12 16.5h8.5M4 14h4.5v4.5H4z"/></svg>';

/* ---- Kopf der Karte ----
   Schalter in den Einstellungen der Themenkarte (nur aus) und, solange die Karte keinen Kopf hat, in denen ihrer To-Dos
   (nur ein). Beim To-Do erscheint nach dem Einschalten das Feld für den Namen. Gilt mit „Fertig“ (headOn, headOff). */
function headSwitchHtml(card, forTodo) {
 const name = (card.kopfAus && card.kopfAus.t) || '';
 return `<div class="ovkopf${forTodo ? ' vomtodo' : ''}"><label class="ovkopfsw"><span>Kopf der Karte<small>${forTodo ? 'Ein Name über allen To-Dos dieser Karte.' : 'Ausschalten: Die To-Dos bleiben zusammen, der Name wird gemerkt.'}</small></span>`
  + `<input type="checkbox" role="switch" name="khead"${forTodo ? '' : ' checked'}><i aria-hidden="true"></i></label>`
  + (forTodo ? `<input class="field" name="kname" value="${esc(name)}" placeholder="Kartenthema" aria-label="Kartenthema" autocomplete="off" hidden>` : '') + '</div>';
}

/* ---- Bibliothek ----
   Eingestellt wird sie oben bei der Art (inBibliothek in 04-daten.js): bei einer Themenkarte als Schalter unter den Arten,
   bei einer Kategorie als eigene Art. Liegt die Karte in einer Bibliotheks-Kategorie, gilt deren Einstellung
   (inKategorie). Gilt mit „Fertig“. */
const BIB_TEXT = 'Infos zum Nachschlagen, nicht im Tagesplan. Abhaken geht nur in Listen.';
function bibSwitchHtml(on, inKategorie) {
 return `<div class="ovbib"><label class="ovkopfsw">${ICON_BOOKS}<span>Bibliothek<small>${inKategorie ? 'Die ganze Kategorie ist eine Bibliothek.' : BIB_TEXT}</small></span>`
  + `<input type="checkbox" role="switch" name="bib"${on || inKategorie ? ' checked' : ''}${inKategorie ? ' disabled' : ''}><i aria-hidden="true"></i></label></div>`;
}
const kindLabel = (kind, bib) => kind === 'theme' && bib ? { icon: ICON_BOOKS, name: 'Bibliothekskarte' } : { icon: KIND_ICONS[kind], name: KIND_NAMES[kind] };
const KATEGORIE_ARTEN = { todo: { icon: KIND_ICONS.single, name: 'Kategorie: To-Do' }, bib: { icon: ICON_BOOKS, name: 'Kategorie: Bibliothek' } };
// Auswahl der Kategorieart, gleich beim Anlegen (kategorieDialog) und in den Einstellungen (kategorieActions)
const katartMenuHtml = current => ovKindMenuHtml({ name: 'katart', title: 'Art der Kategorie', current, label: KATEGORIE_ARTEN[current],
 options: [['todo', 'To-Do', KIND_ICONS.single, 'Aufgaben zum Abhaken und Planen.'], ['bib', 'Bibliothek', ICON_BOOKS, BIB_TEXT]] });
const katartHandlers = {
 kindmenu: ovKindMenuHandler,
 kindpick: (button, box) => {
  ovKindSet(button, box);
  ovKindLabel(box, KATEGORIE_ARTEN[button.dataset.kind]);
  ovKindMenuOpen(box, false);
  box.querySelector('.ovkbtn').focus();
 }
};

/* Sortierung der Einträge einer Bibliothek (sortOf, columnSort in 04-daten.js). Der Punkt ist nur zu sehen, solange im Overlay
   etwas gewählt ist, das sich sortieren lässt (sortAccShow). Gilt mit „Fertig“. */
const SORTS = [
 ['', 'Von Hand', 'Du ziehst alles selbst an seinen Platz.'],
 ['az', 'A–Z', 'Alphabetisch aufsteigend, Neues sortiert sich ein.'],
 ['za', 'Z–A', 'Alphabetisch absteigend, Neues sortiert sich ein.']
];
const sortName = mode => (SORTS.find(s => s[0] === mode) || SORTS[0])[1];
const ICON_SORT = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4v16M3.5 16.5L7 20l3.5-3.5M14 10l3-6.5L20 10M15 8h4M14.5 14h5l-5 6h5"/></svg>';
const sortAccHtml = item => ovAccHtml('sort', 'Sortierung', `<div class="hset"><div class="sgrp">${SORTS.map(([value, label, sub]) =>
 `<label class="srow"><input type="radio" name="sort" value="${value}"${(item.sortierung || '') === value ? ' checked' : ''}>`
 + `<span class="tx">${label}<small>${sub}</small></span><i aria-hidden="true"></i></label>`).join('')}</div>`
 + `<p class="snote">Deine Reihenfolge von Hand bleibt gemerkt. Zwischenüberschriften bleiben stehen, sortiert wird darunter.</p></div>`,
 { value: sortName(item.sortierung || ''), icon: ICON_SORT });
const sortAccShow = (box, show) => { const sec = box.querySelector('[data-sec=sort]'); if (sec) sec.hidden = !show; };
const sortAccValue = box => { box.querySelector('[data-sec=sort] .accv').textContent = sortName(readModalValues(box).sort); };
const applySort = (item, mode) => { if (mode) item.sortierung = mode; else delete item.sortierung; };

/* ---- Overlay eines To-Dos oder einer Themenkarte ----
   openSec = Akkordeon-Punkt, der gleich offen ist ('mark', 'rep', 'dep', 'del'; vom Rechtsklick-Menü).
   run = wo es läuft: als Popup (ovRun) oder am Desktop im Seitenpanel (runSeite in 19). */
async function itemOverlay(id, openSec = '', run = ovRun) {
 let item = getTask(id);
 if (!item) return;
 // Karte ohne Kopf = Einzel-To-Do darauf
 if (isCard(item) && !isTheme(item)) { const first = todosOf(item)[0]; if (first) itemOverlay(first.id, openSec, run); return; }
 const before = snapshot();
 const asCard = isCard(item);
 const card = cardOf(item);
 // Bibliothek: Wiederkehren, Getimt, Freischaltung und Fokus gibt es dort nicht. Was eingestellt war, ruht.
 const bib = !item.done && inBibliothek(item);
 const bibFest = !!card && inBibKategorie(card);  // gilt für die ganze Kategorie, der Schalter ist gesperrt
 const kindNow = kindOf(item);
 const [ownB, ownK] = placeOf(item).split('|');
 const ownC = !asCard && card && isTheme(card) ? card.id : '';
 const statusNow = item.done ? 'done' : (card || item).backlog ? 'bl' : 'now';
 const openTodos = asCard ? openTodosOf(item) : [];
 // Art: Auswahlmenü mit Symbol
 const kinds = item.geteilt ? ['theme'] : ['single', 'list', 'theme'];  // eine geteilte Karte bleibt eine Karte
 const kindHtml = item.done
  ? `<span class="ovklbl">${KIND_ICONS[kindNow]}${KIND_NAMES[kindNow]}</span>`
  : ovKindMenuHtml({ name: 'kind', title: 'Art', options: kinds.map(k => [k, KIND_NAMES[k], KIND_ICONS[k]]), current: kindNow,
   label: kindLabel(kindNow, item.bibliothek || bibFest), extra: bibSwitchHtml(!!item.bibliothek, bibFest) });
 // Fokusmodus (js/app/16-fokus.js): rechts in der Kopfzeile, bei einer Themenkarte mit ihrem ersten offenen To-Do
 const fokusHtml = item.done || bib || (asCard && !openTodos.length) ? ''
  : `<button type="button" class="ovfokus" data-ov="fokus" aria-label="Fokus starten" title="Fokus starten">${ICON_PLAY}<span>Fokus</span></button>`;
 const inHtml = `<span class="ovinl">In</span>${ovSelect('ob', 'Bereich', '')}${ovSelect('ok', 'Kategorie', '')}`
  + (asCard ? '' : ovSelect('oc', 'Themenkarte', ''))
  + ovSelect('os', 'Zeitnah, Backlog oder Erledigt', '', 'ovstat');
 const headCard = asCard ? (canHideHead(item) ? item : null)
  : card && !item.done && !card.done && !isTheme(card) && (card.kopfAus || todosOf(card).length > 1) ? card : null;
 const text = asCard ? (item.t || '') : shownTitle(item);
 const mainHtml = `<p class="ovhint ovkhint" role="status" hidden></p>`
  + `<label class="lbl" for="o-text">${asCard ? 'Thema' : 'Text'}</label><input class="field ovname" id="o-text" name="text" value="${esc(text)}" autocomplete="off"${asCard ? ' placeholder="Kartenthema"' : ''}>`
  + `<label class="lbl" for="o-note">Notizen</label>` + noteFieldHtml(`<textarea class="field ovnote" id="o-note" name="note" rows="3" placeholder="Details, Links, Gedanken …">${esc(item.note || '')}</textarea>`, 'field ovnote', item.note || '')
  + (headCard ? headSwitchHtml(headCard, !asCard) : '');
 const checked = new Set([...(item.important ? ['imp'] : []), ...tagsOf(item).map(g => g.id)]);
 const rep = validRep(item.rep) ? item.rep : null;
 const accHtml = ovAccHtml('mark', 'Markierung setzen', markBodyHtml(checked), { value: esc(markValueText(checked)), open: openSec === 'mark', icon: ICON_TAG_SMALL })
  + (bib ? '' : ovAccHtml('rep', 'Wiederkehren einstellen', repBodyHtml(item), { value: repValueText(rep), open: openSec === 'rep', icon: ICON_REPEAT_SMALL })
  + ovAccHtml('due', 'Getimt', dueBodyHtml(item), { value: dueValueText(hasDue(item) ? item.due : null), open: openSec === 'due', icon: ICON_CLOCK_SMALL }))
  + (asCard || item.done || bib ? '' : ovAccHtml('dep', 'Freischaltung und Abhängigkeit ändern', `${lockFieldsHtml(item)}<div class="udeps">${unlockBodyHtml(item)}</div>`, { value: unlockValueText(item), open: openSec === 'dep', icon: ICON_LINK_SMALL }))
  + (asCard || item.done ? '' : ovAccHtml('lmode', 'Listenart', listModeBodyHtml(item), { value: listModeName(isPickList(item) ? 'pick' : 'check'), open: openSec === 'lmode', icon: ICON_LIST_MODE }))
  + (item.done ? '' : sortAccHtml(item))
  + (asCard && !item.done ? teilenMitHtml(item) : '')
  + (!asCard && isList(item) ? ovActHtml('lcopy', 'Liste kopieren', ICON_COPY) : '')
  + ovDeleteHtml(asCard ? 'Themenkarte löschen' : 'Löschen',
   asksForTodos(item) ? themeDeleteText(item) : asCard ? 'Die Themenkarte löschen?' : 'Dieses To-Do löschen?',
   asksForTodos(item) ? themeDeleteChoices(item) : [['delall', 'Löschen', 'danger']], openSec === 'del');
 const html = ovShellHtml({ kind: kindNow, kindHtml: kindHtml + fokusHtml, inHtml, mainHtml, accHtml });

 // „In“: Bereich → Kategorie → Themenkarte → Zeitnah/Backlog/Erledigt
 const fillIn = (box, keep = {}) => {
  const ob = box.querySelector('[name=ob]'), ok = box.querySelector('[name=ok]'), oc = box.querySelector('[name=oc]'), os = box.querySelector('[name=os]');
  const b = keep.b ?? ob.value;
  ob.innerHTML = visibleBereiche().map(x => ovOption(x.id, x.name, x.id === b)).join('');
  const bereich = getBereich(ob.value);
  const kats = bereich ? bereich.subs : [];
  const k = kats.find(x => x.id === (keep.k ?? ok.value)) || kats.find(x => !x.inbox) || kats[0];
  ok.innerHTML = kats.map(x => ovOption(x.id, katName(x), x === k)).join('');
  ok.hidden = !kats.length;
  const kat = k || null;
  const themeKind = box.querySelector('[name=kind]')?.value === 'theme';
  if (oc) {
   const cards = allCards().filter(c => !c.done && isTheme(c) && isIn(c, ob.value, kat ? kat.id : '')).sort(byImportantThenPrio);
   const c = keep.c ?? oc.value;
   oc.innerHTML = ovOption('', 'Ohne Themenkarte', !c) + cards.map(x => ovOption(x.id, 'Themenkarte: ' + (shownTitle(x) || 'ohne Thema'), x.id === c)).join('');
   oc.hidden = themeKind;
  }
  const s = keep.s ?? os.value;
  const inbox = !!(kat && kat.inbox);
  const cantFinish = asCard && openTodosOf(item).length > 0;
  os.innerHTML = ovOption('now', inbox ? 'Offen' : 'Zeitnah', s === 'now' || (inbox && s === 'bl'))
   + (inbox ? '' : ovOption('bl', 'Backlog', s === 'bl'))
   + ovOption('done', cantFinish ? 'Erledigt (erst wenn alles darauf erledigt ist)' : 'Erledigt', s === 'done', cantFinish);
  os.hidden = bib;
  // Auf eine Themenkarte: Zeitnah/Backlog gilt für die ganze Karte, also wie die Karte
  const target = oc && !oc.hidden && getTask(oc.value);
  if (target && os.value !== 'done') os.value = target.backlog && !inbox ? 'bl' : 'now';
 };
 const kindHint = (box, k) => {
  const hint = box.querySelector('.ovkhint');
  let textHint = '';
  if (k !== kindNow) {
   if (asCard && k === 'single' && openTodos.length > 1) textHint = `Die Themenkarte wird in ${openTodos.length} einzelne To-Dos zerlegt, jedes auf einer eigenen Karte. Das Thema${hasHead(item) ? ` „${esc(item.t)}“` : ''} und die Verbindungen zwischen ihnen fallen weg.`;
   else if (asCard && k === 'single') textHint = openTodos.length ? 'Das To-Do auf der Karte bleibt als Einzel-To-Do, das Thema fällt weg.' : 'Das Thema wird ein Einzel-To-Do.';
   else if (asCard && k === 'list') textHint = todosOf(item).length ? 'Die To-Dos der Karte werden Punkte der Liste. Verbindungen fallen weg.' : 'Das Thema wird eine Liste.';
   else if (k === 'theme') textHint = isList(item) && (item.list || []).length ? 'Der Text wird das Thema einer Karte, die Punkte werden To-Dos darauf.' : 'Der Text wird das Thema einer Karte, To-Dos kommen darunter.';
   else if (k === 'list') textHint = 'Wird eine Liste mit Punkten zum Abhaken.';
   else textHint = 'Wird ein Einzel-To-Do. Die Punkte der Liste bleiben gespeichert.';
   textHint += ' Gilt mit „Fertig“.';
  }
  hint.innerHTML = textHint;
  hint.hidden = !textHint;
 };
 // Sortieren lassen sich Bibliothekskarten und Listen, die in einer Bibliothek liegen
 const canSort = (kind, bibOn) => kind === 'theme' ? bibOn || bibFest : kind === 'list' && (bibFest || (!asCard && bib));
 const showSort = box => sortAccShow(box, canSort(box.querySelector('[name=kind]')?.value, box.querySelector('[name=bib]')?.checked));
 const handlers = {
  fokus: () => ovClose('fokus'),
  ...markHandlers,
  ...(asCard ? {} : unlockHandlers(item.id)),
  kindmenu: ovKindMenuHandler,
  kindpick: (button, box) => {
   const k = button.dataset.kind;
   const changed = box.querySelector('[name=kind]').value !== k;
   ovKindSet(button, box);
   ovKindLabel(box, kindLabel(k, box.querySelector('[name=bib]').checked));
   box.querySelector('.ov').dataset.kind = k;
   kindHint(box, k);
   showSort(box);
   fillIn(box);
   // Neu auf Themenkarte gestellt: Das Menü bleibt offen, darunter erscheint der Schalter „Bibliothek“
   if (k === 'theme' && changed) return;
   ovKindMenuOpen(box, false);
   box.querySelector('.ovkbtn').focus();
  },
  lcopy: async (button, box) => {
   const t = getTask(item.id);
   if (!t || !isList(t)) return;
   const text = listAsText(t);
   const count = listPoints(t).length;
   if (await copyText(text)) { toast(`Liste kopiert (${count} ${count === 1 ? 'Punkt' : 'Punkte'}).`, false, true); return; }
   // Notlösung: Text markiert zeigen, dann geht „Kopieren“ über das Menü des Handys
   if (!box.querySelector('.copyarea')) {
    button.insertAdjacentHTML('afterend', `<div class="copywrap"><p class="snote">Automatisch ging es hier nicht. Der Text ist markiert: gedrückt halten und „Kopieren“ wählen.</p>`
     + `<textarea class="field copyarea" readonly rows="${Math.min(10, count + 2)}" aria-label="Liste als Text">${esc(text)}</textarea></div>`);
   }
   const area = box.querySelector('.copyarea');
   area.focus({ preventScroll: true });
   area.select();
   area.setSelectionRange(0, text.length);
  },
  delall: () => ovClose('delall'), delkeep: () => ovClose('delkeep'), delboth: () => ovClose('delboth')
 };
 const onChange = (event, box) => {
  const name = event.target.name;
  if (event.type === 'change' && (name === 'ob' || name === 'ok' || name === 'oc')) fillIn(box);
  if (name === 'every' || name === 'end' || /^wd\d$/.test(name) || name === 'n' || name === 'until' || name === 'rfrom' || name === 'step' || name === 'unit' || name === 'mon') {
   const vals = readModalValues(box);
   // Wiederkehrend und getimt schließen sich aus
   if (vals.every && vals.every !== 'none' && vals.timed === 'on') box.querySelector('[name=timed][value=none]').checked = true;
   showRep(box, item);
   box.querySelector('[data-sec=due] .accv').textContent = dueValueText(dueFromVals(readModalValues(box)));
  }
  if (name === 'timed' || name === 'due') {
   if (name === 'due' && event.type === 'change') box.querySelector('[name=timed][value=on]').checked = true;
   const vals = readModalValues(box);
   if (vals.timed === 'on' && vals.every !== 'none') {
    box.querySelector('[name=every][value=none]').checked = true;
    box.querySelector('.rhow').hidden = true;
    box.querySelector('[data-sec=rep] .accv').textContent = repValueText(null);
   }
   box.querySelector('[data-sec=due] .accv').textContent = dueValueText(dueFromVals(readModalValues(box)));
  }
  if (name === 'locked' || name === 'ldate' || name === 'ltime') lockPreview(box, item.id);
  if (event.type === 'change' && name && name.startsWith('hp_')) headPlaceChanged(box, event.target);
  if (name === 'khead' && event.type === 'change') {
   const field = box.querySelector('[name=kname]');
   if (field) { field.hidden = !event.target.checked; if (event.target.checked) field.focus(); }
  }
  if (name === 'bib') { ovKindLabel(box, kindLabel(box.querySelector('[name=kind]').value, event.target.checked)); showSort(box); }
  if (name === 'sort') sortAccValue(box);
  if (name === 'lmode') box.querySelector('[data-sec=lmode] .accv').textContent = listModeName(readModalValues(box).lmode);
  if (event.target.closest('.tags')) box.querySelector('[data-sec=mark] .accv').textContent = markValueText(markChecked(box));
 };
 const r = await run(html, handlers, onChange, box => {
  fillIn(box, { b: ownB, k: ownK, c: ownC, s: statusNow });
  showSort(box);
 });
 if (r.v === 'still') return;  // Seitenpanel ohne Änderung geschlossen
 if (r.v === 'delall' || r.v === 'delkeep') {
  ovDiscard(before);
  deleteWithUndo(item.id, r.v === 'delkeep');
  return;
 }
 if (r.v === 'delboth') { ovDiscard(before); fuerBeideLoeschen(item.geteilt); return; }
 // „Fokus starten“: Änderungen übernehmen wie mit „Fertig“, danach den Fokus öffnen
 const fokusAfter = r.v === 'fokus';
 if (fokusAfter) r.v = 'ok';
 if (r.v !== 'ok' || !getTask(item.id)) { ovDiscard(before); return; }
 const v = r.vals;
 item = getTask(item.id);
 // Text, Notiz, Markierung, Wiederholung
 if (asCard) {
  item.t = v.text;
  item.theme = true;
 } else if (v.text) {
  item.t = isList(item) ? 'Liste: ' + v.text : v.text;
  ensureList(item);
 }
 if (v.note) item.note = v.note; else delete item.note;
 applyMarks(item, v);
 const wasRepeating = isRepeating(item), wasDue = hasDue(item);
 if (!bib) {
  applyRep(item, v);
  setDue(item, dueFromVals(v));
  if (!asCard && v.locked !== undefined) setLock(item, lockFromVals(v));
 }
 // Neu wiederkehrend oder getimt: auf einer Karte mit anderen bleibt es dort, wo es ist
 const rescheduled = !isCard(item) && (wasRepeating !== isRepeating(item) || wasDue !== hasDue(item));
 if (rescheduled) keepOnCard(item);
 // Kopf der Karte, auf der das To-Do steht, wieder einschalten
 const homeCard = !asCard && headCard && getTask(headCard.id);
 if (homeCard && v.khead && v.kind !== 'theme') headOn(homeCard, v.kname);
 // Art (Einzel-To-Do, Liste, Themenkarte)
 if (v.kind && v.kind !== kindNow && !item.done) {
  const result = changeKind(item.id, v.kind);
  if (result) item = result;
 }
 if (isCard(item) && isTheme(item) && !bibFest && !item.done) { if (v.bib) item.bibliothek = true; else delete item.bibliothek; }
 if (!item.done && canSort(kindOf(item), v.bib)) applySort(item, v.sort);
 if (v.lmode && isList(item) && !isCard(item)) {
  if (v.lmode === 'pick') item.listMode = 'pick'; else delete item.listMode;
  if (v.ltop === 'all') item.listTop = 'all'; else delete item.listTop;
 }
 // Ort, Zeitnah/Backlog, Erledigt
 await applyPlace(item, { b: v.ob || '', k: getBereich(v.ob) && getBereich(v.ob).subs.length ? v.ok : '', c: isCard(item) ? '' : v.oc || '', s: v.os || 'now' }, ownC);
 // Zugleich auf eine andere Karte gelegt oder heruntergenommen: Es zählt, wo es jetzt steht
 const placed = getTask(item.id);
 if (rescheduled && placed && !isCard(placed)) keepOnCard(placed);
 if (getTask(item.id)) applyHeadPlace(getTask(item.id), v);
 // Kopf an der Themenkarte selbst ausgeschaltet: zuletzt, damit alles eben Eingestellte mit gemerkt wird
 if (asCard && headCard && !v.khead && isCard(getTask(item.id)) && canHideHead(getTask(item.id))) headOff(getTask(item.id));
 applyRepeats();
 save();
 // Seitenpanel: Tippt man in der Liste schon das Nächste, zeichnet erst dessen Ende neu, sonst wäre das Feld weg
 if (run === ovRun || !document.querySelector('#acc :is(.tinput, .renin)')) render();
 if (fokusAfter) { if (snapshot() !== before) undoSnapshot = before; startFokus(item.id); return; }
 if (snapshot() !== before) { undoSnapshot = before; toast('Gespeichert.', true); }
 if (asCard) teilenMitGewaehlt(getTask(item.id), v.mit);
}
// Ort eines To-Dos bzw. einer Themenkarte nach dem Overlay einstellen (d = { b, k, c, s })
async function applyPlace(item, d, ownC) {
 const id = item.id;
 const wantDone = d.s === 'done';
 const kat = getBereich(d.b) && getBereich(d.b).subs.find(k => k.id === d.k);
 const bl = d.s === 'bl' && !(kat && kat.inbox);
 // Wieder öffnen (z. B. ein Erledigtes zurück nach Zeitnah)
 if (item.done && !wantDone) { item.done = false; item.doneAt = null; delete item.repDone; }
 const home = cardOf(item);
 const zoneTop = () => Math.max(0, ...allCards().filter(c => !c.done && isIn(c, d.b, d.k)).map(c => c.prio || 0)) + 1;
 if (!isCard(item) && d.c && getTask(d.c) && d.c !== (home && home.id)) {
  // Auf eine (andere) Themenkarte, ans Ende
  const target = getTask(d.c);
  const last = todosOf(target).filter(t => t.id !== id).at(-1);
  moveTodo(id, target.id, last ? last.id : '');
 } else if (!isCard(item) && !d.c && ownC && home && home.id === ownC) {
  // Von der Themenkarte herunter: eigene Karte, oben am gewählten Ort
  const fresh = todoToNewCard(id, { cat: d.b, area: d.k, bl }, null);
  if (fresh) fresh.prio = zoneTop();
 } else if (placeOf(getTask(id)) !== d.b + '|' + d.k) {
  await moveToPlace(id, { cat: d.b, area: d.k });
 }
 const t = getTask(id);
 const c = t && (isCard(t) ? t : cardOf(t));
 if (c && !wantDone && !c.done && !!c.backlog !== bl && !(d.c && d.c === c.id && d.c !== ownC)) await moveToPlace(c.id, { bl });
 if (wantDone && getTask(id) && !getTask(id).done && !(isCard(getTask(id)) && openTodosOf(getTask(id)).length)) await toggleDone(id);
}

/* ---- Overlay einer Kategorie ----
   Art: To-Do oder Bibliothek. In: Bereich (Auswahl) · Position (Liste mit Nummern, eigene Zeile ziehen). Symbol (antippen = Auswahl) und Name,
   Beschreibung. Einstellungen: Duplizieren (mit oder ohne To-Dos, direkt dahinter), Neue Kategorie, Löschen
   (Rückfrage: Abbrechen / Löschen inklusive aller To-Dos / Löschen und To-Dos in die Sammlung). Die Sammlung hat
   statt Löschen „Sammlung ausblenden“. run wie bei itemOverlay. */
async function kategorieActions(bereichId, kategorieId, openSec = '', run = ovRun) {
 const bereich = getBereich(bereichId);
 const kategorie = bereich && bereich.subs.find(k => k.id === kategorieId);
 if (!kategorie) return;
 const before = snapshot();
 const posList = bId => {
  const subs = getBereich(bId).subs.filter(k => k.id !== kategorie.id).map(k => ({ id: k.id, name: k.name + (k.hidden ? ' (ausgeblendet)' : '') }));
  const index = bId === bereichId ? bereich.subs.indexOf(kategorie) : subs.length;
  subs.splice(index, 0, { id: kategorie.id, name: kategorie.name });
  return subs;
 };
 const inHtml = `<span class="ovinl">In</span>${ovSelect('ob', 'Bereich', state.cats.map(b => ovOption(b.id, b.name, b.id === bereichId)).join(''), kategorie.inbox ? 'ovlock' : '')}`
  + ovPosRowHtml(posList(bereichId), kategorie.id, kategorie.name);
 const inAfter = `<ol class="ovpos" hidden aria-label="Reihenfolge der Kategorien">${ovPosHtml(posList(bereichId), kategorie.id)}</ol>`
  + (kategorie.inbox ? '<p class="ovhint">Die Sammlung gehört fest zu ihrem Bereich.</p>' : '');
 const isSammlung = kategorie === sammlungOf(bereich);  // lässt sich nicht löschen, nur ausblenden
 const mainHtml = `<label class="lbl" for="k-name">Name</label><div class="ovnamerow" style="--c:${bereich.color}"><button type="button" class="ovsym" data-ov="sym" aria-expanded="false" aria-label="Symbol wählen" title="Symbol wählen">${symbolHtml(iconKey(kategorie))}</button>`
  + `<input class="field ovname" id="k-name" name="name" value="${esc(kategorie.name)}" autocomplete="off"></div>`
  + `<div class="ovsyms" hidden>${iconPickerHtml(kategorie.icon, bereich.color)}</div>`
  + `<label class="lbl" for="k-desc">Beschreibung</label><textarea class="field ovnote" id="k-desc" name="desc" rows="2" placeholder="Worum geht es hier? (kurz)">${esc(kategorie.desc || '')}</textarea>`;
 // Art der Kategorie: To-Do oder Bibliothek. Die Sammlung kann keine Bibliothek sein und hat deshalb kein Menü.
 const kindHtml = kategorie.inbox ? '' : katartMenuHtml(kategorie.bibliothek ? 'bib' : 'todo');
 const count = allTasks().filter(t => isIn(t, bereichId, kategorie.id)).length;
 const accHtml = ovAccHtml('dup', 'Kategorie duplizieren', `<p class="ovq">Die Kopie kommt direkt hinter diese Kategorie.</p><div class="ovqbtns">`
   + `<button type="button" class="btn" data-ov="dupwith">Mit allen To-Dos</button><button type="button" class="btn" data-ov="dupwithout">Ohne To-Dos</button></div>`, { open: openSec === 'dup', icon: ICON_COPY })
  + (kategorie.inbox ? '' : sortAccHtml(kategorie) + teilenMitHtml(kategorie))
  + ovActHtml('new', 'Neue Kategorie erstellen', ICON_PLUS_ROW)
  + (isSammlung ? (sammlungToggleLabel(bereich) ? ovActHtml('sammlung', sammlungToggleLabel(bereich), kategorie.hidden ? ICON_EYE : ICON_EYE_OFF) : '')
   : ovDeleteHtml('Kategorie löschen', `Bist du sicher? Die Kategorie „${esc(kategorie.name)}“ ${kategorie.geteilt ? `teilst du mit ${esc(geteiltMit(kategorie))}` : 'wird komplett gelöscht'}.${count ? ` Darin ${count === 1 ? 'liegt 1 To-Do' : `liegen ${count} To-Dos`}.` : ' Sie ist leer.'}`,
   kategorie.geteilt ? GETEILT_LOESCHEN : count ? [['delall', 'Löschen inklusive aller To-Dos', 'danger'], ['delkeep', 'Löschen und To-Dos in die Sammlung', '']] : [['delall', 'Löschen', 'danger']],
   openSec === 'del'));
 const html = ovShellHtml({ kind: 'kategorie', kindHtml, inHtml, inAfter, mainHtml, accHtml });
 const close = run === ovRun ? ovClose : endSeite;
 const handlers = {
  ...ovPosHandlers,
  ...katartHandlers,
  kindpick: (button, box) => { katartHandlers.kindpick(button, box); sortAccShow(box, button.dataset.kind === 'bib'); },
  sym: (button, box) => { const p = box.querySelector('.ovsyms'); p.hidden = !p.hidden; button.setAttribute('aria-expanded', !p.hidden); },
  delboth: () => close('delboth'),
  dupwith: () => close('dup:1'), dupwithout: () => close('dup:0'),
  new: () => close('new'), delall: () => close('delall'), delkeep: () => close('delkeep'), sammlung: () => close('sammlung')
 };
 const onChange = (event, box) => {
  if (event.target.name === 'sort') sortAccValue(box);
  if (event.target.name === 'mit') box.querySelector('.acc[data-sec=mit] .accv').textContent = event.target.value ? event.target.selectedOptions[0].textContent : '';
  if (event.target.name === 'icon') {
   box.querySelector('.ovsym').innerHTML = symbolHtml(event.target.value);
   box.querySelector('.ovsyms').hidden = true;
   box.querySelector('.ovsym').setAttribute('aria-expanded', 'false');
  }
  if (event.type === 'change' && event.target.name === 'ob') {
   const b = getBereich(event.target.value);
   box.querySelector('.ovpos').innerHTML = ovPosHtml(posList(b.id), kategorie.id);
   box.querySelector('.ovnamerow').style.setProperty('--c', b.color);
   box.querySelector('.icons').style.setProperty('--c', b.color);
   ovPosRenumber(box);
  }
  if (event.target.name === 'name') { const cur = box.querySelector('.ovpos li.cur .ovpname'); if (cur) cur.textContent = event.target.value; }
 };
 const r = await run(html, handlers, onChange, (box, only) => {
  ovPosSetup(box, only);
  sortAccShow(box, isBibKategorie(kategorie));
  if (kategorie.inbox) box.querySelector('[name=ob]').disabled = true;
 });
 if (r.v === 'still') return;  // Seitenpanel ohne Änderung geschlossen
 if (r.v === 'delall' || r.v === 'delkeep') { ovDiscard(before); removeKategorie(bereichId, kategorie.id, r.v === 'delkeep'); return; }
 if (r.v === 'delboth') { ovDiscard(before); fuerBeideLoeschen(kategorie.geteilt); return; }
 if (!r.v || (!['ok', 'new', 'sammlung'].includes(r.v) && !r.v.startsWith('dup:'))) { ovDiscard(before); return; }
 const v = r.vals;
 if (v.name) kategorie.name = v.name;
 setIcon(kategorie, v.icon);
 if (v.desc) kategorie.desc = v.desc; else delete kategorie.desc;
 if (v.katart === 'bib' && !kategorie.inbox) kategorie.bibliothek = true; else delete kategorie.bibliothek;
 const index = Number(v.pos);
 if (isBibKategorie(kategorie)) applySort(kategorie, v.sort);
 const toId = kategorie.inbox ? bereichId : v.ob || bereichId;
 let target = getBereich(toId);
 if (toId !== bereichId) moveKategorieTo(bereichId, kategorie.id, toId, index);
 else if (index !== bereich.subs.indexOf(kategorie)) {
  bereich.subs.splice(bereich.subs.indexOf(kategorie), 1);
  bereich.subs.splice(index, 0, kategorie);
 }
 if (r.v.startsWith('dup:')) {
  duplicateKategorie(target.id, kategorie.id, target.id, target.subs.indexOf(kategorie) + 1, r.v === 'dup:1');
 }
 save();
 if (run === ovRun || !document.querySelector('#acc :is(.tinput, .renin)')) render();
 if (snapshot() !== before) { undoSnapshot = before; toast(r.v.startsWith('dup:') ? 'Kategorie dupliziert.' : 'Gespeichert.', true); }
 if (r.v === 'sammlung') { toggleSammlung(bereichId); undoSnapshot = before; }
 if (r.v === 'new') kategorieDialog(target.id, null, kategorie.id);
 else teilenMitGewaehlt(getBereich(target.id)?.subs.find(k => k.id === kategorie.id), v.mit, target.id);
}
// Kategorie löschen (nach der Rückfrage im Overlay). keep = To-Dos in die Sammlung des Bereichs, sonst mit weg.
function removeKategorie(bereichId, kategorieId, keep) {
 const bereich = getBereich(bereichId);
 const kategorie = bereich && bereich.subs.find(k => k.id === kategorieId);
 if (!kategorie || kategorie === sammlungOf(bereich)) return;  // Die Sammlung lässt sich nur ausblenden
 undoSnapshot = snapshot();
 let sammlung = sammlungOf(bereich);
 if (keep && !sammlung) {
  // Sammlung wurde früher gelöscht: neu anlegen, damit die To-Dos einen Platz haben
  sammlung = newSammlung();
  bereich.subs.unshift(sammlung);
  bereich.sammlung = true;
 }
 const here = t => t.cat === bereichId && t.area === kategorieId;
 Object.values(state.tasks).filter(here).forEach(t => {
  if (!getTask(t.id)) return;
  if (keep) { t.cat = bereichId; t.area = sammlung.id; } else deleteTask(t.id);
 });
 const heads = colHeadsIn(bereichId, kategorieId);
 if (keep) heads.forEach(h => { h.area = sammlung.id; h.backlog = false; }); else dropColHeads(heads.map(h => h.id));
 bereich.subs.splice(bereich.subs.indexOf(kategorie), 1);
 Object.values(state.tasks).forEach(t => { if (t.area === kategorieId) t.area = null; });
 currentColumn = 0;
 save();
 render();
 toast(keep ? `Kategorie gelöscht. Die To-Dos liegen jetzt in der Sammlung.` : 'Kategorie mit allen To-Dos gelöscht.', true, true);
}
// Mülleimer im Bearbeitungsmodus: öffnet das Overlay mit der Rückfrage
const deleteKategorie = (bereichId, kategorieId) => kategorieActions(bereichId, kategorieId, 'del');

/* ---- Overlay eines Bereichs ----
   Position (Liste mit Nummern, eigene Zeile ziehen). Farbe (antippen = Auswahl mit allen Reihen aus COLOR_ROWS) und
   Name, Beschreibung. Einstellungen: Duplizieren (mit oder ohne To-Dos, direkt dahinter), Sammlung ein- oder ausblenden, Neuer Bereich, Löschen
   (Rückfrage: Abbrechen / Löschen inklusive aller To-Dos / Löschen und To-Dos ohne Bereich behalten). run wie bei itemOverlay. */
async function bereichActions(id, openSec = '', run = ovRun) {
 const bereich = getBereich(id);
 if (!bereich || !id) return;
 const before = snapshot();
 const list = state.cats.map(b => ({ id: b.id, name: b.name }));
 const inHtml = ovPosRowHtml(list, bereich.id, bereich.name);
 const inAfter = `<ol class="ovpos" hidden aria-label="Reihenfolge der Bereiche">${ovPosHtml(list, bereich.id)}</ol>`;
 const mainHtml = `<label class="lbl" for="b-name">Name</label><div class="ovnamerow"><button type="button" class="ovcol" data-ov="col" style="--c:${bereich.color}" aria-expanded="false" aria-label="Farbe wählen" title="Farbe wählen"></button>`
  + `<input class="field ovname" id="b-name" name="name" value="${esc(bereich.name)}" autocomplete="off"></div>`
  + `<div class="ovcols" hidden>${COLOR_ROWS.some(row => row.colors.includes(bereich.color)) ? '' : `<input type="radio" name="color" value="${esc(bereich.color)}" checked hidden>`}${colorRowsHtml(bereich.color, { hints: true })}</div>`
  + `<label class="lbl" for="b-desc">Beschreibung</label><textarea class="field ovnote" id="b-desc" name="desc" rows="2" placeholder="Worum geht es hier? (kurz)">${esc(bereich.desc || '')}</textarea>`;
 const count = allTasks().filter(t => isIn(t, id)).length;
 const accHtml = ovAccHtml('dup', 'Bereich duplizieren', `<p class="ovq">Die Kopie kommt direkt hinter diesen Bereich, mit allen Kategorien.</p><div class="ovqbtns">`
   + `<button type="button" class="btn" data-ov="dupwith">Mit allen To-Dos</button><button type="button" class="btn" data-ov="dupwithout">Ohne To-Dos</button></div>`, { open: openSec === 'dup', icon: ICON_COPY })
  + (sammlungToggleLabel(bereich) ? ovActHtml('sammlung', sammlungToggleLabel(bereich), isSammlungShown(bereich) ? ICON_EYE_OFF : ICON_EYE) : '')
  + ovActHtml('new', 'Neuen Bereich erstellen', ICON_PLUS_ROW)
  + ovDeleteHtml('Bereich löschen', `Bist du sicher? Der Bereich „${esc(bereich.name)}“ wird mit allen ${bereich.subs.length} Kategorien komplett gelöscht.${count ? ` Darin ${count === 1 ? 'liegt 1 To-Do' : `liegen ${count} To-Dos`}.` : ''}`,
   count ? [['delall', 'Löschen inklusive aller To-Dos', 'danger'], ['delkeep', 'Löschen und To-Dos ohne Bereich behalten', '']] : [['delall', 'Löschen', 'danger']],
   openSec === 'del');
 const html = ovShellHtml({ kind: 'bereich', inHtml, inAfter, mainHtml, accHtml });
 const close = run === ovRun ? ovClose : endSeite;
 const handlers = {
  ...ovPosHandlers,
  col: (button, box) => { const p = box.querySelector('.ovcols'); p.hidden = !p.hidden; button.setAttribute('aria-expanded', !p.hidden); },
  dupwith: () => close('dup:1'), dupwithout: () => close('dup:0'),
  new: () => close('new'), delall: () => close('delall'), delkeep: () => close('delkeep'), sammlung: () => close('sammlung')
 };
 const onChange = (event, box) => {
  if (event.target.name === 'color') {
   box.querySelector('.ovcol').style.setProperty('--c', event.target.value);
   box.querySelector('.ovcols').hidden = true;
   box.querySelector('.ovcol').setAttribute('aria-expanded', 'false');
  }
  if (event.target.name === 'name') { const cur = box.querySelector('.ovpos li.cur .ovpname'); if (cur) cur.textContent = event.target.value; }
 };
 const r = await run(html, handlers, onChange, (box, only) => {
  ovPosSetup(box, only);
 });
 if (r.v === 'still') return;  // Seitenpanel ohne Änderung geschlossen
 if (r.v === 'delall' || r.v === 'delkeep') { ovDiscard(before); removeBereich(id, r.v === 'delkeep'); return; }
 if (!r.v || (!['ok', 'new', 'sammlung'].includes(r.v) && !r.v.startsWith('dup:'))) { ovDiscard(before); return; }
 const v = r.vals;
 if (v.name) bereich.name = v.name;
 if (v.color) bereich.color = v.color;
 if (v.desc) bereich.desc = v.desc; else delete bereich.desc;
 const index = Number(v.pos);
 if (index !== state.cats.indexOf(bereich)) {
  state.cats.splice(state.cats.indexOf(bereich), 1);
  state.cats.splice(index, 0, bereich);
 }
 if (r.v.startsWith('dup:')) duplicateBereich(id, r.v === 'dup:1');
 save();
 if (run === ovRun || !document.querySelector('#acc :is(.tinput, .renin)')) render();
 if (snapshot() !== before) { undoSnapshot = before; toast(r.v.startsWith('dup:') ? 'Bereich dupliziert.' : 'Gespeichert.', true); }
 if (r.v === 'sammlung') { toggleSammlung(id); undoSnapshot = before; }
 if (r.v === 'new') bereichDialog();
}
// Bereich löschen (nach der Rückfrage im Overlay). keep = To-Dos bleiben und stehen unter „Ohne Bereich“.
function removeBereich(id, keep) {
 const bereich = getBereich(id);
 if (!bereich) return;
 undoSnapshot = snapshot();
 Object.values(state.tasks).filter(t => t.cat === id).forEach(t => {
  if (!getTask(t.id)) return;
  if (keep) { t.cat = null; t.area = null; } else deleteTask(t.id);
 });
 // Unter „Ohne Bereich“ liegt alles in einer Liste, dort würden die Zwischenüberschriften nichts mehr gliedern
 dropColHeads(colHeadsIn(id).map(h => h.id));
 state.cats = state.cats.filter(b => b !== bereich);
 if (state.openCat === id) state.openCat = state.cats[0] ? state.cats[0].id : null;
 save();
 render();
 toast(keep ? 'Bereich gelöscht. Die To-Dos stehen jetzt unter „Ohne Bereich“.' : 'Bereich mit allen To-Dos gelöscht.', true, true);
 return true;
}
const deleteBereich = id => bereichActions(id, 'del');
// Bereich duplizieren: „Name (Kopie)“ direkt dahinter, mit allen Kategorien (withTodos: auch mit den offenen To-Dos)
function duplicateBereich(id, withTodos) {
 const from = getBereich(id);
 if (!from) return;
 const copy = { id: uid(), name: `${from.name} (Kopie)`, color: from.color, subs: [], ...(from.desc ? { desc: from.desc } : {}), ...(from.sammlung ? { sammlung: true } : {}) };
 state.cats.splice(state.cats.indexOf(from) + 1, 0, copy);
 from.subs.forEach(k => {
  const sub = { ...JSON.parse(JSON.stringify(k)), id: uid() };
  delete sub.geteilt;  // die Kopie gehört nur dir
  delete sub.mit;
  copy.subs.push(sub);
  if (withTodos) copyCardsInto(id, k.id, copy.id, sub.id);
 });
}

/* ---- Tagesplan: Abschnittssets ----
   Jedes Set (state.headSets) mit Namen, Schalter „An“, seinen Abschnitten (eine Zeile pro Abschnitt) und, wenn es an
   ist, den Wochentagen, an denen es gilt (alle sind vorgewählt). Wird ein Set an einem Wochentag mit einem anderen
   kombiniert, fragt ein Hinweis im Set nach (headSetWarn), „Nein“ nimmt die Änderung zurück. */
const WEEKDAY_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];  // wie weekdayOfKey: 0 = Montag
const headSetsText = () => {
 const on = headSets().filter(set => set.on).length;
 return headSets().length ? `${headSets().length} ${headSets().length === 1 ? 'Set' : 'Sets'}${on ? `, ${on} an` : ''}` : 'Noch keine';
};
// Wochentage, an denen set mit anderen eingeschalteten Sets zusammen gilt: [[Wochentag, [andere Sets]], …]
const headSetClashes = set => set.on && set.heads.length
 ? headSetDays(set).map(d => [d, headSetsOnWeekday(d).filter(other => other !== set)]).filter(([, others]) => others.length) : [];
function headSetsHtml(warn = null) {
 const block = set => {
  const days = headSetDays(set);
  const clash = warn && warn.id === set.id ? headSetClashes(set) : [];
  const others = [...new Set(clash.flatMap(([, list]) => list))];
  return `<div class="hsblk${set.on ? ' hson' : ''}" data-set="${set.id}">`
   + `<div class="hstop"><input class="field hsname" name="hsname" data-set="${set.id}" value="${esc(set.name)}" placeholder="Name des Sets" aria-label="Name des Sets" autocomplete="off">`
   + `<label class="opt hsonopt"><input type="checkbox" name="hson" data-set="${set.id}"${set.on ? ' checked' : ''}><span>An</span></label></div>`
   + `<textarea class="field hsheads" name="hsheads" data-set="${set.id}" rows="${Math.max(3, set.heads.length)}" placeholder="Morgens&#10;Mittag&#10;Abend" aria-label="Abschnitte von ${esc(set.name)}, einer pro Zeile">${esc(set.heads.join('\n'))}</textarea>`
   + (set.on ? `<p class="hsdlbl">An diesen Wochentagen</p><div class="wdays" role="group" aria-label="${esc(set.name)} an diesen Wochentagen">`
    + ALL_WEEKDAYS.map(d => `<label><input type="checkbox" name="hsday" data-set="${set.id}" value="${d}"${days.includes(d) ? ' checked' : ''}><b>${WEEKDAY_SHORT[d]}</b></label>`).join('') + '</div>' : '')
   + (others.length ? `<div class="hswarn" role="alert"><p>Am ${clash.map(([d]) => WEEKDAY_SHORT[d]).join(', ')} ist auch ${others.map(o => `„${esc(o.name)}“`).join(' und ')} an. Willst du die Sets an diesen Tagen wirklich kombinieren? Dann stehen die Abschnitte beider Sets untereinander.</p>`
    + `<div class="ovqbtns"><button type="button" class="btn ghost" data-ov="hsundo">Nein</button><button type="button" class="btn pri" data-ov="hskeep">Ja, kombinieren</button></div></div>` : '')
   + `<button type="button" class="btn ghost hsdel" data-ov="hsdel" data-set="${set.id}">Set löschen</button></div>`;
 };
 return `<div class="hset">${headSets().map(block).join('')}`
  + `<button type="button" class="btn ghost hsnew" data-ov="hsnew">+ Neues Abschnittsset</button>`
  + `<p class="snote">Teilt deine Tage in Abschnitte, z. B. Morgens, Mittag, Abend. Sie stehen oben im Tag, die To-Dos ziehst du hinein. Wiederholte To-Dos stehen dann auch an den anderen Tagen mit diesem Set im selben Abschnitt. Einzelne Abschnitte gehen auch direkt im Tagesplan: einen Eintrag mit „---“ beginnen, z. B. „---Nachmittag“. Eine Zeile oder ein Eintrag mit „Pause:“ wird ein Pausenbalken, z. B. „Pause: Mittagessen“.</p></div>`;
}
// Text aus dem Feld „Abschnitte“: eine Zeile pro Abschnitt, „---“ davor darf man weglassen
const headLines = text => text.split('\n').map(line => line.replace(HEADING_PATTERN, '').trim()).filter(Boolean);

/* ---- Tagesplan: Einstellungen als Akkordeon ----
   Positionsnummerierung, Planungszeitraum (darunter: Nicht Erledigtes auf den nächsten Tag übertragen, für jeden
   Zeitraum), Liste leeren, Abschnittssets. Die Auswahl gilt zur Vorschau gleich (der Tagesplan dahinter zeigt es), „Abbrechen“ nimmt
   alles zurück, „Fertig“ behält es. */
async function heuteSettingsDialog(openSec = '') {
 const before = snapshot();
 const radio = (name, value, label, sub, checked) => `<label class="srow"><input type="radio" name="${name}" value="${value}"${checked ? ' checked' : ''}>`
  + `<span class="tx">${label}${sub ? `<small>${sub}</small>` : ''}</span><i aria-hidden="true"></i></label>`;
 const clearDay = Number.isInteger(state.heuteClearDay) ? state.heuteClearDay : 0;
 const weekdays = [1, 2, 3, 4, 5, 6, 0].map(d => `<label><input type="radio" name="clearday" value="${d}"${d === clearDay ? ' checked' : ''}>`
  + `<b>${['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][d]}</b></label>`).join('');
 const numText = () => state.heuteNumbers === true ? 'Mit Zahlen' : 'Ohne Zahlen';
 const planText = () => (PLAN_DAY_CHOICES.find(([v]) => v === planDaysSetting()) || [, ''])[1] + (carryOver() ? ', mit Übertrag' : '');
 const clearText = () => (HEUTE_CLEAR_CHOICES.find(([v]) => v === heuteClear()) || [, ''])[1];
 const accHtml = ovAccHtml('num', 'Positionsnummerierung', `<div class="hset"><div class="sgrp">`
   + radio('numbers', 'off', 'Ohne Zahlen', '', state.heuteNumbers !== true)
   + radio('numbers', 'on', 'Mit Positionszahlen', '1, 2, 3 … vor den To-Dos, in der Reihenfolge des Tagesplans', state.heuteNumbers === true) + '</div></div>',
   { value: numText(), open: openSec === 'num' })
  + ovAccHtml('plan', 'Planungszeitraum', `<div class="hset"><div class="sgrp">`
   + PLAN_DAY_CHOICES.map(([value, label]) => radio('plan', value, label, planRangeText(value), planDaysSetting() === value)).join('')
   + `</div><label class="opt carryopt"><input type="checkbox" name="carry"${state.heuteCarry === 'carry' ? ' checked' : ''}>`
   + `<span>Nicht Erledigtes auf den nächsten Tag übertragen<small>Bis es erledigt ist. Sonst fliegt es beim Leeren heraus.</small></span></label></div>`,
   { value: esc(planText()), open: openSec === 'plan' })
  + ovAccHtml('clear', 'Liste leeren', `<div class="hset"><div class="sgrp">`
   + HEUTE_CLEAR_CHOICES.map(([value, label, sub]) => radio('clear', value, label, sub, heuteClear() === value)
    + (value === 'weekly' ? `<div class="wdays" role="radiogroup" aria-label="Wochentag">${weekdays}</div>` : '')).join('')
   + `</div><p class="snote hcarrynote" role="note"${carryOver() ? '' : ' hidden'}>${CARRY_CLEAR_NOTE}</p></div>`,
   { value: esc(clearText()), open: openSec === 'clear' })
  + ovAccHtml('sets', 'Abschnittssets', headSetsHtml(), { value: esc(headSetsText()), open: openSec === 'sets' });
 const afterAcc = `<p class="snote hsum ovsum" role="status"><b>So wirkt es:</b> <span>${esc(heuteSummaryText())}</span></p>`
  + `<p class="snote">Geleert wird nur, was für einen vergangenen Tag geplant war.</p>`;
 const html = ovShellHtml({ kind: 'heute', accHtml, afterAcc });
 // Hinweis beim Kombinieren: { id, set: Stand vor der Änderung }
 let warn = null;
 const refreshSets = box => {
  box.querySelector('[data-sec=sets] .accb').innerHTML = headSetsHtml(warn);
  box.querySelector('[data-sec=sets] .accv').textContent = headSetsText();
 };
 const onChange = (event, box) => {
  if (event.type !== 'change') return;
  const input = event.target;
  // Abschnittssets: Name, Abschnitte, an welchen Tagen
  const set = input.dataset.set && getHeadSet(input.dataset.set);
  if (set) {
   const was = JSON.stringify(set);
   const clashBefore = headSetClashes(set).length;
   if (input.name === 'hsname') set.name = input.value.trim() || 'Abschnittsset';
   else if (input.name === 'hsheads') { set.heads = headLines(input.value); refreshHeadSet(set); }
   else if (input.name === 'hson') set.on = input.checked;
   else if (input.name === 'hsday') {
    const day = +input.value;
    set.days = ALL_WEEKDAYS.filter(d => d === day ? input.checked : headSetDays(set).includes(d));
   }
   applyHeadSets();
   render();
   // Neu mit einem anderen Set kombiniert: nachfragen
   if (headSetClashes(set).length > clashBefore) warn = { id: set.id, set: JSON.parse(was) };
   else if (warn && warn.id === set.id && !headSetClashes(set).length) warn = null;
   if (input.name === 'hson' || input.name === 'hsday' || warn) refreshSets(box);
   return;
  }
  if (input.name === 'carry') { if (input.checked) state.heuteCarry = 'carry'; else delete state.heuteCarry; }
  else if (input.name === 'numbers') { if (input.value === 'on') state.heuteNumbers = true; else delete state.heuteNumbers; }
  else if (input.name === 'clear') { state.heuteClear = input.value; delete state.dailyReset; }
  else if (input.name === 'clearday') {
   state.heuteClearDay = +input.value;
   state.heuteClear = 'weekly';
   box.querySelector('input[name=clear][value=weekly]').checked = true;
  } else if (input.name === 'plan') state.planDays = input.value;
  else return;
  // Ein Wechsel der Einstellung zählt nicht als verpasstes Leeren
  state.clearCheck = Date.now();
  // Getimtes, dessen Tag jetzt im Zeitraum liegt, kommt gleich in seine Tagesspalte (applyTimed)
  if (input.name === 'plan') applyRepeats();
  render();
  box.querySelector('[data-sec=num] .accv').textContent = numText();
  box.querySelector('[data-sec=plan] .accv').textContent = planText();
  box.querySelector('[data-sec=clear] .accv').textContent = clearText();
  box.querySelector('.hcarrynote').hidden = !carryOver();
  box.querySelector('.hsum span').textContent = heuteSummaryText();
 };
 const handlers = {
  hsnew: (button, box) => {
   // Das erste Set ist gleich an (alle Wochentage), weitere erst, wenn man sie einschaltet
   const set = { id: uid(), name: 'Mein Tag', heads: ['Morgens', 'Mittag', 'Abend'], on: !headSets().some(s => s.on), days: ALL_WEEKDAYS.slice() };
   state.headSets = [...headSets(), set];
   applyHeadSets();
   render();
   refreshSets(box);
   const name = box.querySelector(`.hsname[data-set="${set.id}"]`);
   if (name) { name.focus(); name.select(); }
  },
  hsdel: (button, box) => {
   const set = getHeadSet(button.dataset.set);
   if (!set) return;
   deleteHeadSet(set.id);
   if (warn && warn.id === set.id) warn = null;
   refreshSets(box);
   render();
  },
  hskeep: (button, box) => { warn = null; refreshSets(box); },
  hsundo: (button, box) => {
   if (!warn) return;
   const set = getHeadSet(warn.id);
   if (set) { Object.keys(set).forEach(k => delete set[k]); Object.assign(set, warn.set); }
   warn = null;
   applyHeadSets();
   render();
   refreshSets(box);
  }
 };
 const r = await ovRun(html, handlers, onChange);
 if (r.v !== 'ok') { ovDiscard(before); return; }
 state.clearCheck = Date.now();
 save();
 render();
 if (snapshot() !== before) undoSnapshot = before;
}

// Menü ⋯ eines Bereichs (rechts oben im Kopf; am Desktop auch per Rechtsklick). Löschen immer ganz unten.
function bereichMenuItemsHtml(bereich, withToggle = false) {
 const open = openBereichIds().includes(bereich.id);
 // wie das Akkordeon im Overlay des Bereichs
 return `<button role="menuitem" data-act="editcat" data-id="${bereich.id}">Einstellungen …</button>`
  + `<button role="menuitem" data-act="bren" data-id="${bereich.id}">Umbenennen</button>`
  + (withToggle ? `<button role="menuitem" data-act="opencat" data-cat="${bereich.id}">${open ? 'Zuklappen' : 'Aufklappen'}</button>` : '')
  + (sammlungToggleLabel(bereich) ? `<button role="menuitem" data-act="eye" data-id="${bereich.id}">${sammlungToggleLabel(bereich)}</button>` : '')
  + `<hr><button role="menuitem" data-act="bdup" data-id="${bereich.id}">Bereich duplizieren …</button>`
  + `<button role="menuitem" data-act="newcat">Neuen Bereich erstellen …</button>`
  + `<hr><button role="menuitem" class="danger" data-act="bdel" data-id="${bereich.id}">Bereich löschen …</button>`;
}
// Kategorie in einen (anderen) Bereich und an eine Stelle verschieben. Ihre To-Dos kommen mit.
function moveKategorieTo(fromBereichId, kategorieId, toBereichId, index) {
 const from = getBereich(fromBereichId);
 const to = getBereich(toBereichId);
 const kategorie = from.subs.find(k => k.id === kategorieId);
 undoSnapshot = snapshot();
 const heads = colHeadsIn(fromBereichId, kategorieId);
 from.subs.splice(from.subs.indexOf(kategorie), 1);
 if (to !== from) {
  // Gibt es die Kennung im Ziel-Bereich schon, bekommt die Kategorie eine neue
  const oldId = kategorie.id;
  if (to.subs.some(k => k.id === oldId)) kategorie.id = uid();
  Object.values(state.tasks).forEach(t => {
   if (t.cat === fromBereichId && t.area === oldId) { t.cat = toBereichId; t.area = kategorie.id; }
  });
  heads.forEach(h => { h.cat = toBereichId; h.area = kategorie.id; });
 }
 to.subs.splice(Math.min(index, to.subs.length), 0, kategorie);
 state.openCat = toBereichId;
 currentColumn = Math.max(0, columnsOf(to).indexOf(kategorie));
 save();
 render();
 goToColumn(currentColumn);
 toast(`„${esc(kategorie.name)}“ verschoben${to !== from ? ` nach ${esc(to.name)}` : ''}.`, true);
}
// Kategorie duplizieren: neue Kategorie „Name (Kopie)“, mit Kopien aller offenen To-Dos darin (withTodos, Standard)
// (mit ihren Unter-To-Dos, Ketten und Listen; ohne „Heute“).
function duplicateKategorie(fromBereichId, kategorieId, toBereichId, index, withTodos = true) {
 const from = getBereich(fromBereichId);
 const to = getBereich(toBereichId);
 const kategorie = from.subs.find(k => k.id === kategorieId);
 undoSnapshot = snapshot();
 const copy = { id: uid(), name: `${kategorie.name} (Kopie)`, ...(kategorie.icon ? { icon: kategorie.icon } : {}), ...(kategorie.desc ? { desc: kategorie.desc } : {}), ...(kategorie.bibliothek ? { bibliothek: true } : {}), ...(kategorie.sortierung ? { sortierung: kategorie.sortierung } : {}) };
 if (withTodos) copyCardsInto(fromBereichId, kategorieId, toBereichId, copy.id);
 to.subs.splice(Math.min(index, to.subs.length), 0, copy);
 state.openCat = toBereichId;
 currentColumn = Math.max(0, columnsOf(to).indexOf(copy));
 save();
 render();
 goToColumn(currentColumn);
}
// Karten einer Kategorie mit ihren offenen To-Dos kopieren (Kopf, Ketten, Listen, Markierungen; ohne „Heute“)
function copyCardsInto(fromBereichId, kategorieId, toBereichId, toKategorieId) {
 const cards = allCards().filter(c => !c.done && isIn(c, fromBereichId, kategorieId));
 const originals = cards.flatMap(c => openTodosOf(c));
 const newIds = new Map([...cards, ...originals].map(t => [t.id, uid()]));
 [...cards, ...originals].forEach(t => {
  const c = JSON.parse(JSON.stringify(t));
  c.id = newIds.get(t.id);
  c.needs = t.needs.filter(x => newIds.has(x)).map(x => newIds.get(x));
  c.soft = [];
  delete c.today; delete c.todayOrder; delete c.todayBy; delete c.todayDay; delete c.repOrder; delete c.repExtra; delete c.repSkip;
  c.created = Date.now();
  if (Array.isArray(c.list)) c.list = c.list.map(item => ({ ...item, id: uid() }));
  if (isCard(t)) { c.cat = toBereichId; c.area = toKategorieId; delete c.geteilt; delete c.mit; }  // die Kopie gehört nur dir
  else c.in = newIds.get(t.in);
  state.tasks[c.id] = c;
 });
 // Zwischenüberschriften mitkopieren. Die Reihenfolge danach ausdrücklich setzen: Die Kopien sind alle gleich alt.
 const heads = colHeadsIn(fromBereichId, kategorieId);
 if (!heads.length) return;
 const order = [...cards, ...heads].sort(byPrio);
 heads.forEach(h => newIds.set(h.id, addColHead(h.t, { cat: toBereichId, area: toKategorieId, backlog: h.backlog }).id));
 setListOrder(order.map(x => newIds.get(x.id)));
}
/* ---- Sammlung ein- und ausblenden ----
   Ausgeblendet bleibt sie der Eingangsort des Bereichs (eingangOf) und ist über das Menü am Pfeil erreichbar
   (peekColumn). Eingestellt wird es im Menü des Bereichs (Overlay und Rechtsklick) oder an der Sammlung selbst. */
// Verändert die sichtbaren Spalten und bleibt dabei auf der Spalte, die gerade zu sehen ist
function keepCurrentColumn(change) {
 const here = columnsOf(getBereich(state.openCat))[currentColumn];
 change();
 currentColumn = Math.max(0, columnsOf(getBereich(state.openCat)).indexOf(here));
}
function setSammlungShown(bereichId, shown) {
 const bereich = getBereich(bereichId);
 if (!bereich) return;
 undoSnapshot = snapshot();
 keepCurrentColumn(() => {
  let sammlung = sammlungOf(bereich);
  if (!sammlung) {
   // wurde früher gelöscht: neu anlegen
   sammlung = newSammlung();
   bereich.subs.unshift(sammlung);
   bereich.sammlung = true;
  }
  peekedColumns.delete(sammlung.id);
  if (shown) delete sammlung.hidden; else sammlung.hidden = true;
 });
 save();
 render();
 const name = esc(sammlungOf(bereich).name);
 if (state.openCat === bereichId && state.view !== 'heute') goToColumn(shown ? columnsOf(bereich).indexOf(sammlungOf(bereich)) : currentColumn);
 toast(shown ? `„${name}“ ist eingeblendet.` : `„${name}“ ist ausgeblendet. Neues landet weiter darin.`, true, true);
}
const isSammlungShown = bereich => !!sammlungOf(bereich) && !sammlungOf(bereich).hidden;
const toggleSammlung = bereichId => setSammlungShown(bereichId, !isSammlungShown(getBereich(bereichId)));
// Beschriftung des Schalters im Menü. '' = nichts umzuschalten, weil die Sammlung die einzige Kategorie ist
function sammlungToggleLabel(bereich) {
 const sammlung = sammlungOf(bereich);
 if (isSammlungShown(bereich) && bereich.subs.length < 2) return '';
 return `${sammlung ? esc(sammlung.name) : 'Sammlung'} ${isSammlungShown(bereich) ? 'ausblenden' : 'einblenden'}`;
}
// Menü am Pfeil: eine ausgeblendete Kategorie ansehen, ohne sie einzublenden
function peekColumn(bereichId, kategorieId) {
 const bereich = getBereich(bereichId);
 if (!bereich) return;
 keepCurrentColumn(() => peekedColumns.add(kategorieId));
 render();
 const index = columnsOf(bereich).findIndex(k => k.id === kategorieId);
 if (isNarrow()) goToColumn(index, true); else deskGoColumn(bereichId, index);
}
// Angesehene, eigentlich ausgeblendete Spalten verschwinden wieder, sobald ihr Bereich nicht mehr zu sehen ist
function endPeeks() {
 const visible = state.view === 'heute' ? [] : openBereichIds().flatMap(id => (getBereich(id)?.subs || []).map(k => k.id));
 const gone = [...peekedColumns].filter(id => !visible.includes(id));
 if (gone.length) keepCurrentColumn(() => gone.forEach(id => peekedColumns.delete(id)));
}
function setIcon(kategorie, icon) {
 if (icon) kategorie.icon = icon;
 else delete kategorie.icon;
 return kategorie;
}
// Kategorie anlegen (ohne kategorieId) oder ihre Einstellungen (mit kategorieId): Art, Name und Symbol.
// Einstellungen gelten sofort (X schließt). Verschieben, Duplizieren und Löschen stehen im ⋯ der Kategorie.
// afterId (Desktop): neue Kategorie direkt hinter dieser Kategorie einfügen (Plus zwischen den Spalten)
async function kategorieDialog(bereichId, kategorieId, afterId) {
 const bereich = getBereich(bereichId);
 if (!bereich) return;
 const kategorie = kategorieId ? bereich.subs.find(k => k.id === kategorieId) : null;
 if (kategorieId && !kategorie) return;
 if (kategorie) { await kategorieActions(bereichId, kategorieId); return; }  // Overlay der Kategorie
 const firstHint = !bereich.subs.length && allTasks().some(t => isIn(t, bereichId))
  ? `<p class="prehint">Was schon in ${esc(bereich.name)} liegt, kommt erst mal in diese erste Kategorie.</p>`
  : '';
 const r = await ovRun(`<div class="ov" data-kind="kategorie"><div class="ovkind">${katartMenuHtml('todo')}</div>
  <h2>Neue Kategorie</h2><p>in ${esc(bereich.name)}</p>
  <label class="lbl" for="k-name">Name</label><input class="field" id="k-name" name="name" placeholder="z. B. Akquise" autocomplete="off" aria-label="Name">
  <div class="ovsyms"><label class="lbl">Symbol</label>${iconPickerHtml('', bereich.color)}</div>
  ${firstHint}
  <div class="btns">${buttonHtml('ok', 'Anlegen', 'pri')}</div></div>`, katartHandlers, null, null, false);
 if (r.v !== 'ok' || !r.vals.name) return;
 undoSnapshot = snapshot();
 const neu = setIcon({ id: uid(), name: r.vals.name }, r.vals.icon);
 if (r.vals.katart === 'bib') neu.bibliothek = true;
 const after = afterId ? bereich.subs.findIndex(k => k.id === afterId) : -1;
 if (after >= 0) bereich.subs.splice(after + 1, 0, neu);
 else bereich.subs.push(neu);
 currentColumn = Math.max(0, columnsOf(bereich).indexOf(neu));
 if (isNarrow()) state.openCat = bereichId;
 else makePrimaryBereich(bereichId);
 save();
 render();
 goToColumn(currentColumn);
}
// Menü ⋯ einer Kategorie (rechts im Spaltenkopf; am Desktop auch per Rechtsklick). Löschen immer ganz unten.
function kategorieMenuItemsHtml(bereich, kategorie, withNew = false) {
 const item = (act, label, cls = '') => `<button role="menuitem"${cls ? ` class="${cls}"` : ''} data-act="${act}" data-id="${bereich.id}" data-s="${kategorie.id}">${label}</button>`;
 // wie das Akkordeon im Overlay der Kategorie
 return item('editsub', 'Einstellungen …') + item('kren', 'Umbenennen')
  + '<hr>' + item('kdup', 'Kategorie duplizieren …')
  + (withNew ? `<button role="menuitem" data-act="newsubat" data-id="${bereich.id}" data-after="${kategorie.id}">Neue Kategorie erstellen …</button>` : '')
  + (kategorie !== sammlungOf(bereich) ? '<hr>' + item('kdel', 'Kategorie löschen …', 'danger')
   : sammlungToggleLabel(bereich) ? '<hr>' + item('eye', sammlungToggleLabel(bereich)) : '');
}
// Setzt eine Kategorie an Stelle `to` (0 = ganz links). Die Reihenfolge der Spalten ist einfach die
// Reihenfolge in bereich.subs und wird damit gespeichert und in der Sicherung mitgenommen.
// `to` zählt nur die sichtbaren Spalten; ausgeblendete Kategorien bleiben an ihrem Platz.
function moveKategorie(bereichId, kategorieId, to) {
 const bereich = getBereich(bereichId);
 if (!bereich) return;
 const visible = columnsOf(bereich);
 const from = visible.findIndex(k => k.id === kategorieId);
 to = Math.max(0, Math.min(to, visible.length - 1));
 if (from < 0 || from === to) return;
 undoSnapshot = snapshot();
 const [kategorie] = visible.splice(from, 1);
 visible.splice(to, 0, kategorie);
 let next = 0;
 const isVisible = new Set(visible);
 bereich.subs = bereich.subs.map(k => isVisible.has(k) ? visible[next++] : k);
 state.openCat = bereichId;
 currentColumn = to;
 save();
 render();
 // Die verschobene Spalte sichtbar halten
 const cols = $('#cols');
 const column = cols && cols.children[to];
 if (column) {
  const left = column.offsetLeft - cols.offsetLeft;
  if (left < cols.scrollLeft || left + column.offsetWidth > cols.scrollLeft + cols.clientWidth + 2) goToColumn(to);
 }
 if (from !== to) toast(`„${esc(kategorie.name)}“ verschoben.`, true);
}
/* Zeitnah ⇄ Backlog und Verschieben in einen anderen Bereich / eine andere Kategorie.
   cat/area = neuer Ort (undefined = Ort nicht ändern), bl = true ins Backlog, false nach Zeitnah
   (undefined = nicht ändern). Geht ein To-Do ins Backlog, fragt die App einmal, ob die ganze Kette mitkommt. */
async function moveToPlace(id, { cat, area, bl }) {
 const task = getTask(id);
 if (!task) return;
 // Ein To-Do auf einer Karte an einen anderen Ort = es wird dort eine eigene Karte (steht es allein
 // auf einer Karte ohne Kopf, zieht einfach die Karte um). Zeitnah/Backlog gilt immer für die ganze Karte.
 if (!isCard(task) && cardOf(task)) {
  const card = cardOf(task);
  const alone = todosOf(card).length === 1 && !isTheme(card);
  if (cat !== undefined && !alone && placeOf(task) !== (cat || '') + '|' + (area || '')) {
   const before = snapshot();
   todoToNewCard(id, { cat, area, bl }, null);
   undoSnapshot = before;
   save();
   render();
   toast(`„${esc(task.t)}“ liegt jetzt in ${placeName(cat, area)}.`, true);
   return true;
  }
  return moveToPlace(card.id, { cat, area, bl });
 }
 const before = snapshot();
 const messages = [];
 if (cat !== undefined) {
  const newPlace = (cat || '') + '|' + (area || '');
  if (placeOf(task) !== newPlace) {
   task.cat = cat || null;
   task.area = area || null;
   messages.push('liegt jetzt in ' + placeName(cat, area));
  }
 }
 if (bl !== undefined && bl !== !!task.backlog) {
  if (bl) {
   const ids = await askWhatGoesToBacklog(task);
   if (!ids) { state = JSON.parse(before); render(); return null; } // abgebrochen: alles zurück
   ids.forEach(otherId => {
    const other = getTask(otherId);
    other.backlog = true;
    if (other.today) { other.today = false; other.todayBy = null; }
    if (isCard(other)) todosOf(other).forEach(t => { t.today = false; t.todayBy = null; });
   });
   messages.push(ids.length > 1 ? `ist mit ${ids.length - 1} weiteren im Backlog` : 'ist im Backlog');
  } else {
   // Zurück nach Zeitnah: die Vorher-To-Dos im Backlog kommen mit
   const ids = [id, ...[...taskAndAllBefore(id)].filter(x => x !== id && getTask(x).backlog && !getTask(x).done)];
   ids.forEach(x => { getTask(x).backlog = false; });
   messages.push(ids.length > 1 ? `ist mit ${ids.length - 1} Vorher-To-Do${ids.length > 2 ? 's' : ''} zurück ${BACK_FROM_BACKLOG}` : `ist zurück ${BACK_FROM_BACKLOG}`);
  }
 }
 if (!messages.length) return false;
 undoSnapshot = before;
 save();
 render();
 toast(`„${esc(isCard(task) ? cardLabel(task) : task.t)}“ ${messages.join(' und ')}.`, true);
 return true;
}
// Karte wurde abgelegt: an den neuen Ort (moveToPlace) und, falls order angegeben ist, in diese Reihenfolge.
// order = IDs der Karten in der Ablagefläche von oben nach unten (mit der gezogenen). Die Reihenfolge wird
// über prio gespeichert (höher = weiter oben), so wie überall sonst sortiert wird.
// place.sec = Abschnitt der Liste ('regel', 'zeit' oder '' für Zeitnah/Backlog; fehlt = nicht aus einer Liste):
// aus „Regelmäßig“ bzw. „Getimt“ herausgezogen bleibt die Karte, wo sie hingezogen wurde (placeInSection).
async function dropCard(id, place, order) {
 const before = snapshot();
 const card = getTask(id);
 const section = place.sec === undefined ? null : placeInSection(card, place.sec);
 // Liegt es schon hier (auch geerbt vom Ziel), bleibt der Ort, wie er ist – nur Zeitnah/Backlog und Reihenfolge zählen
 if (isIn(card, place.cat, place.area)) place = { bl: place.bl };
 const moved = await moveToPlace(id, place);
 if (moved === null) { state = JSON.parse(before); render(); return; }
 if (order) setListOrder(order);
 if (snapshot() === before) return;
 undoSnapshot = before;
 save();
 render();
 if (section === 'out') toast('Bleibt jetzt an dieser Stelle. Zurück in den Abschnitt geht per Ziehen.', true);
 else if (section === 'in') toast('Wieder einsortiert.', true);
 else if (!moved) toast('Reihenfolge geändert.', true);
}
// Zwischenüberschrift einer Spalte wurde abgelegt: neuer Ort { cat, area, bl } und Reihenfolge wie bei dropCard
function dropColHead(id, { cat, area, bl }, order) {
 const head = getColHead(id);
 if (!head) return;
 const before = snapshot();
 head.cat = cat || null;
 head.area = area || null;
 head.backlog = !!bl;
 if (order) setListOrder(order);
 else head.prio = entryPrio(cat, area, !!bl);
 if (snapshot() === before) return;
 undoSnapshot = before;
 save();
 render();
 toast(order ? 'Reihenfolge geändert.' : `Verschoben nach ${placeName(cat, area)}.`, true);
}
// Fragt, was mit ins Backlog kommt. Gibt die IDs zurück, oder null bei „Abbrechen“.
async function askWhatGoesToBacklog(task) {
 const id = task.id;
 const goal = task.goal ? null : goalsOf(id).find(g => !g.done && !g.backlog);
 const openBefore = [...taskAndAllBefore(id)].filter(x => x !== id && !getTask(x).done && !getTask(x).backlog);
 if (!goal && !openBefore.length) return [id];
 const wholeGoal = goal ? [...taskAndAllBefore(goal.id)].filter(x => !getTask(x).done) : [];
 const n = openBefore.length;
 const question = goal
  ? ` gehört zum Ziel „${esc(goal.t)}“.`
  : ` hat ${n} offene${n > 1 ? '' : 's'} Vorher-To-Do${pluralS(n)}.`;
 const q = await modal(`<h2>Kommt die ganze Kette mit ins Backlog?</h2><p>„${esc(task.t)}“${question}</p>
     <div class="btns">${buttonHtml('', 'Abbrechen', 'ghost')}${buttonHtml('one', 'Nur dieses To-Do')}${goal ? buttonHtml('goal', 'Das ganze Ziel', 'pri') : buttonHtml('chain', 'Ja, alles', 'pri')}</div>`, { ask: true });
 if (!q.v) return null;
 if (q.v === 'goal') return wholeGoal;
 if (q.v === 'chain') return [id, ...openBefore];
 return [id];
}
// Einstellungen (Knopf ··· oben rechts)
// Die drei Punkte neben dem Namen der Liste öffnen ein kleines Menü.
// Die Wolke der Synchronisation (Zustand: Punkt grün/blau/grau/rot) steht
// hier hinter „Synchronisation“. js/sync.js legt sie weiter unsichtbar in #syncSlot ab; hier wird sie kopiert.
function syncCloudHtml() {
 const cloud = $('#syncSlot .syncbtn');
 return cloud ? `<span class="syncmark ${[...cloud.classList].filter(c => c.startsWith('sync-')).join(' ')}" title="${esc(cloud.title)}">${cloud.innerHTML}</span>` : '';
}
function openAppMenu(anchor) {
 if (document.querySelector('.ctxmenu.appmenu')) { closeKatMenu(); return; }
 // Am Desktop als Seitenpanel (22). In der Android-App immer dieses Menü, bruecke.js setzt dort „Nach Update suchen“ hinein.
 if (!isNarrow() && !window.PowerAndroid) { closeKatMenu(); menuPanel(); return; }
 const cloud = $('#syncSlot .syncbtn');
 const cloudHtml = syncCloudHtml();
 openPopMenu(anchor, `<button role="menuitem" data-act="about">Über diese App</button>`
  + `<button role="menuitem" data-act="anleitung">Bedienungsanleitung</button>`
  + `<button role="menuitem" class="syncitem" data-act="sync"${cloud ? ` aria-label="${esc(cloud.getAttribute('aria-label'))}"` : ''}>Synchronisation …${cloudHtml}</button>`
  + `<button role="menuitem" data-act="backup">Datensicherung …</button>`
  + `<button role="menuitem" data-act="theme">Darstellung …</button>`
  + `<button role="menuitem" data-act="kurzbefehle">Kurzbefehle …</button>`, 'Menü');
 document.querySelector('.ctxmenu')?.classList.add('appmenu');
}
// Darstellung Hell / Dunkel / Automatisch (folgt dem System). Pro Gerät gespeichert, nicht synchronisiert:
// Jedes Gerät hat eigenes Licht und eigene Systemeinstellung. Eigener Schlüssel statt state, damit das Inline-Skript
// im <head> von index.html das Design vor dem ersten Zeichnen setzen kann. Die Farben selbst: light-dark() in css/grundlagen.css.
const THEME_KEY = 'powerliste-theme';
const THEME_CHOICES = [
 ['auto', 'Automatisch', 'Wie am Gerät eingestellt, wechselt mit'],
 ['light', 'Hell', ''],
 ['dark', 'Dunkel', '']
];
const darkQuery = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
function themeSetting() {
 try { const t = localStorage.getItem(THEME_KEY); return t === 'light' || t === 'dark' ? t : 'auto'; } catch (e) { return 'auto'; }
}
function applyTheme() {
 const theme = themeSetting();
 if (theme === 'auto') delete document.documentElement.dataset.theme;
 else document.documentElement.dataset.theme = theme;
 // Statusleiste am Handy / Fensterleiste der installierten App in der Hintergrundfarbe
 const dark = theme === 'dark' || (theme === 'auto' && !!darkQuery?.matches);
 document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#141618' : '#f4f5f7');
}
function setTheme(theme) {
 try { if (theme === 'auto') localStorage.removeItem(THEME_KEY); else localStorage.setItem(THEME_KEY, theme); } catch (e) { /* privater Modus */ }
 applyTheme();
}
darkQuery?.addEventListener?.('change', applyTheme);
// „+“-Linien beim Drüberfahren gibt es nur mit Maus und ab Desktopbreite (deskHover, 06-navigation.js)
async function themeDialog() {
 const current = themeSetting();
 const schalter = (name, label, sub, on) => `<label class="srow"><input type="checkbox" role="switch" name="${name}"${on ? ' checked' : ''}>`
  + `<span class="tx">${label}<small>${sub}</small></span><i class="schalter" aria-hidden="true"></i></label>`;
 const pending = modal(`<h2>Darstellung</h2><div class="hset"><h3 class="shd">Farben</h3><div class="sgrp" role="radiogroup" aria-label="Farben">`
  + THEME_CHOICES.map(([value, label, sub]) => `<label class="srow"><input type="radio" name="theme" value="${value}"${current === value ? ' checked' : ''}>`
   + `<span class="tx">${label}${sub ? `<small>${sub}</small>` : ''}</span><i aria-hidden="true"></i></label>`).join('')
  + `</div><h3 class="shd">Bewegung</h3><div class="sgrp">${schalter('anim', 'Sanfte Animationen', 'Ausgeschaltet ist es ruhiger', state.anim)}`
  + (isTouch() || isNarrow() ? '' : schalter('hoverlinien', 'Mouseover-Linien', 'Zeigen beim Drüberfahren, wo du etwas einfügen kannst', state.hoverLinien))
  + `</div><p class="snote">Gilt sofort, nur auf diesem Gerät.</p></div>`);
 $('#modal .box').addEventListener('change', ({ target }) => {
  if (target.name === 'theme') setTheme(target.value);
  if (target.name === 'anim') {
   state.anim = target.checked;
   save();
   document.body.classList.toggle('noanim', !state.anim);
  }
  if (target.name === 'hoverlinien') { state.hoverLinien = target.checked; save(); }
 });
 await pending;
}
// Einstellungen von „Heute“ (⋯ im Kopf von „Heute“). Am Handy Vollbild mit X wie alle Popups.
// Jede Auswahl gilt sofort.
const HEUTE_CLEAR_CHOICES = [
 ['morning', `Jeden Morgen um ${DAY_STARTS_AT_HOUR} Uhr`, 'Späte Abende zählen noch zum Vortag'],
 ['midnight', 'Jeden Tag um 0 Uhr', ''],
 ['weekly', 'Einmal pro Woche', 'am gewählten Tag um 23:59 Uhr'],
 ['never', 'Nie', 'Du nimmst To-Dos selbst heraus']
];
const PLAN_DAY_CHOICES = [
 ['today', 'Nur heute'], ['tomorrow', 'Heute und morgen'], ['3', '3 Tage ab heute'], ['7', '7 Tage ab heute'],
 ['week', 'Diese Woche (Mo–So)'], ['workweek', 'Arbeitswoche (Mo–Fr)']
];
// „Sa 5. – Mo 7.12.“ usw. unter jeder Wahl des Planungszeitraums
function planRangeText(mode) {
 const keys = planWindow(mode);
 const text = key => { const d = dateOfKey(key); return `${d.toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '')} ${d.getDate()}.${d.getMonth() + 1}.`; };
 const range = keys.length > 1 ? `${text(keys[0])} – ${text(keys[keys.length - 1])}` : text(keys[0]);
 if (mode === 'workweek' && keys[0] !== todayKey()) return `nächste: ${range}`;
 if (mode === 'week' && keys.length < 7) return `noch ${range}`;
 if (mode === 'tomorrow') return `${text(keys[1])} · Heute ${text(keys[0])} lässt sich weiter planen`;
 return range;
}
// Ein Satz unter den Einstellungen, was die gewählte Kombination bewirkt
function heuteSummaryText() {
 const clear = heuteClear();
 const time = clear === 'midnight' ? '0 Uhr' : `${DAY_STARTS_AT_HOUR} Uhr`;
 const weekday = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'][Number.isInteger(state.heuteClearDay) ? state.heuteClearDay : 0];
 const plan = planDaysSetting();
 if (!isMultiDay() && !carryOver()) {
  return {
   morning: `Jeden Morgen um ${time} wird der Tagesplan geleert.`,
   midnight: 'Jeden Tag um 0 Uhr wird der Tagesplan geleert.',
   weekly: `Am ${weekday} um 23:59 Uhr wird der Tagesplan geleert. Bis dahin bleibt Nicht Erledigtes stehen.`,
   never: 'Der Tagesplan wird nie automatisch geleert. Du nimmst To-Dos selbst heraus.'
  }[clear];
 }
 if (!carryOver()) {
  return {
   morning: `Jeden Morgen um ${time} wird der vergangene Tag geleert. Was für die nächsten Tage geplant ist, bleibt.`,
   midnight: 'Jeden Tag um 0 Uhr wird der vergangene Tag geleert. Was für die nächsten Tage geplant ist, bleibt.',
   weekly: `Vergangene Tage werden erst am ${weekday} um 23:59 Uhr geleert. Bis dahin rutscht Nicht Erledigtes in „Heute“.`,
   never: 'Es wird nie geleert. Nicht Erledigtes vergangener Tage rutscht in „Heute“.'
  }[clear];
 }
 const carry = `Nicht Erledigtes wandert jeden Tag um ${time} auf den nächsten Tag.`;
 if (clear === 'weekly') return `${carry} Am ${weekday} um 23:59 Uhr wird alles Übrige geleert.`;
 if (clear === 'never') return `${carry} Geleert wird nie automatisch.`;
 if (plan === 'week') return `${carry} Geleert wird erst am Ende des Zeitraums: Montag um ${time}, nach dem Sonntag.`;
 if (plan === 'workweek') return `${carry} Geleert wird erst am Ende des Zeitraums: Samstag um ${time}, nach dem Freitag.`;
 if (plan === 'today') return `${carry} Erledigtes fliegt dabei heraus. Nicht Erledigtes bleibt, bis du es erledigst oder herausnimmst.`;
 return `${carry} Der Zeitraum rollt jeden Tag mit und hat kein Ende, darum wird nichts automatisch geleert. Es bleibt, bis du es erledigst oder herausnimmst.`;
}
/* Über diese App (Menü ⋯). Für kurze Aufmerksamkeit gebaut: zwei Gruppen mit Überschrift, je Punkt ein Symbol,
   eine fette Kernaussage und eine kurze Zeile. Kein Fließtext. Die Kurzbeschreibung oben steht genauso
   in index.html (description, og:/twitter-Tags) und im manifest.webmanifest. Unter dem Namen steht die laufende Version
   (APP_VERSION, ohne das interne „-d“). */
const ABOUT_ICONS = {
 jetzt:   '<path d="M8 5.5v13l10.5-6.5z"/>',
 schritte:'<path d="M4 19h5v-5h5V9h6"/>',
 kette:   '<circle cx="12" cy="5.5" r="2.5"/><circle cx="12" cy="18.5" r="2.5"/><path d="M12 8v8"/>',
 ruhe:    '<path d="M5 12h12M13 7l5 5-5 5"/>',
 sammeln: '<path d="M4 13l2.5-7h11L20 13v5H4z"/><path d="M4 13h4.5l1 2h5l1-2H20"/>',
 tage:    '<rect x="4" y="5.5" width="16" height="14" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
 fokus:   '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/>',
 geraet:  '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
 offline: '<path d="M3 9.5a13 13 0 0 1 18 0M6.5 13a8 8 0 0 1 11 0M10 16.5a3 3 0 0 1 4 0"/><circle cx="12" cy="19.5" r=".6" fill="currentColor"/>',
 sichern: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>',
 sync:    '<path d="M19 9a7 7 0 0 0-12.5-2.5L5 8M5 4v4h4M5 15a7 7 0 0 0 12.5 2.5L19 16M19 20v-4h-4"/>'
};
function aboutItem(icon, title, line) {
 return `<li><span class="about-ico" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ABOUT_ICONS[icon]}</svg></span>`
  + `<span class="about-tx"><b>${title}</b><span>${line}</span></span></li>`;
}
function aboutDialog() {
 return modal(`<h2>Über diese App</h2>
  <p class="about-lead"><b>PWRRR To Do Liste</b><span class="about-version">Version ${APP_VERSION.replace(/-d$/, '')}</span><span>Sieh sofort, welche To-dos du jetzt anfangen kannst und welche noch warten.</span></p>
  <h3 class="about-grp">So hilft dir die App</h3>
  <ul class="about-list">`
  + aboutItem('jetzt', 'Sofort anfangen', 'Du siehst nur, was jetzt machbar ist.')
  + aboutItem('schritte', 'Kleine Schritte', 'Große Aufgaben werden greifbar.')
  + aboutItem('kette', 'Kopf frei', 'Was noch wartet, steht sicher in der Kette.')
  + aboutItem('ruhe', 'Weniger Überforderung', 'Du siehst nur den nächsten Schritt.')
  + aboutItem('sammeln', 'Sammeln ohne Druck', 'Ideen gehen nicht verloren.')
  + aboutItem('tage', 'Struktur für deine Tage', 'Mehrere Tage planen hilft gegen Zeitblindheit.')
  + aboutItem('fokus', 'Fokus setzen', 'Im Tagesplan steht nur, was du dir heute vornimmst.')
  + `</ul>
  <h3 class="about-grp">Deine Daten</h3>
  <ul class="about-list">`
  + aboutItem('geraet', 'Bleibt auf diesem Gerät', 'Kein Konto, kein Tracking, keine Werbung.')
  + aboutItem('offline', 'Läuft offline', 'Einmal geöffnet, geht es ohne Internet.')
  + aboutItem('sichern', 'Ab und zu sichern', 'Über Menü ⋯ → Datensicherung, falls Browserdaten verloren gehen.')
  + aboutItem('sync', 'Synchronisation, freiwillig', 'Mit deinem Passwort verschlüsselt, in deinem privaten GitHub-Repository.')
  + `</ul>`);
}
