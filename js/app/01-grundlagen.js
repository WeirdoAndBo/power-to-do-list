/* ============================================================================
   Meine Power-Liste – App-Logik, Teil 01. Die Logik ist auf die Dateien js/app/01-… bis 18-… verteilt.
   Eine Übersicht für Menschen, die hier etwas ändern wollen, steht in DEVELOPING.md.

   Grundprinzip: Der ganze Zustand liegt im Objekt `state`. Jede Änderung läuft so ab:
     state verändern → save() (speichert im Browser) → render() (baut die Ansicht neu).
   Die Ansichten sind Funktionen, die HTML als Text zurückgeben. Sie enden auf „Html“,
   z. B. todoCardHtml(). Texte von Nutzer*innen immer mit esc(...) einsetzen,
   sonst kann fremdes HTML eingeschleust werden.

   Wörter: Im Code heißen Dinge so wie in der App (Bereich, Kategorie, Ziel, Vorher-To-Do).
   Nur die Felder im GESPEICHERTEN Datenformat haben noch ihre alten, kurzen Namen.
   Die bleiben so, damit gespeicherte Listen und Sicherungsdateien weiter laden:
     state.cats           = die Bereiche (z. B. Arbeit, Privat)
     bereich.subs         = die Kategorien eines Bereichs (z. B. Akquise, Finanzen)
     task.t               = Titel eines To-Dos
     task.cat / task.area = eigener Bereich / eigene Kategorie eines To-Dos (IDs)
     task.needs           = Vorher-To-Dos „geht sonst nicht“ (sperren)
     task.soft            = Vorher-To-Dos „würde nur helfen“ (sperren nicht)
     state.view           = 'baum' (Übersicht, Filter „Alles“), 'jetzt' (Übersicht, Filter „Nur Startklares“), 'heute' (Heute)
     state.machbar        = merkt sich den Filter der Übersicht (true = Nur Startklares), auch während „Heute“
     state.planen         = Schalter „Planen“ an/aus: nur wenn an, stehen hinter To-Dos und Kartenköpfen die Planungsschalter
     state.openCat        = ID des aufgeklappten Bereichs

   Die Teile (Ladereihenfolge siehe index.html):
     01 Grundlagen (Einstellungen, Hilfen, state, Tag)   08 Popups, Hinweise, Zurück-Taste, „Neues To-Do“
     02 Wiederholte To-Dos                               09 Ziehen mit Maus oder Finger
     03 Laden, Speichern, migrate                        10 Abläufe (Abhaken, Löschen, Verschieben, Art)
     04 Daten: wer gehört zu wem, Karten, Ketten, Ort    11 Overlay hinter ⋯, App-Menü, Einstellungen
     05 Ansichten (HTML bauen, render)                   12 Kurzbefehle, Datensicherung
     06 Navigation und Leisten (Handy, Desktop)          13 Ereignisse (Klicks, Tasten, Tippen)
     07 Eintragen und Bearbeiten (Felder, Menü am „+“)   14 Start (nach 16 bis 19 geladen)
     15 Bedienungsanleitung   16 Fokusmodus   17 Pausenscreen   18 Notizpanel   19 Seitenpanel (Test)
   Alle Teile teilen sich einen Namensraum: Was in einem Teil steht, kennen die anderen. Beim Laden läuft nur Code,
   der Dinge anlegt (Funktionen, Werte, Ereignis-Empfänger); losgelegt wird erst in 14-start.js.
   ============================================================================ */
/* ---------- Einstellungen ---------- */
// Wo und wie die Liste gespeichert wird, steht nur in js/store.js (PowerStore), der Abgleich zwischen Geräten in js/sync.js.
// APP_VERSION = Stand der App (immer gleich wie VERSION in sw.js, setzt der Ablauf nach dem Mergen).
// FORMAT = Version des gespeicherten Datenformats. Nur erhöhen, wenn sich die Datenstruktur
// ändert, und dann in migrate() nachziehen.
const APP_VERSION = '1.73.4-d';
const FORMAT = 2;
// Kennung in Sicherungsdateien
const BACKUP_APP_NAME = 'power-liste';
// Farben, die beim Anlegen eines Bereichs zur Auswahl stehen.
// Bereichsfarben dunkler und ruhiger: als große Fläche blenden sie nicht, weiße Schrift hat mindestens 4,8 : 1.
const COLORS = ['#4b70b9', '#8f6c35', '#7b67a5', '#3f7d6a', '#a45f57', '#367b8a', '#966184', '#69727e',
 // ein paar mehr in derselben Reihe, dazu Grau als unbunte Farbe
 '#5a7f3a', '#b07a2e', '#5b5fae', '#ad5a7a', '#7a7a7a'];
// Blasse Reihe für weniger Farbe und Reiz: dieselben Farben, halb durchsichtig (Hex mit Alpha), damit
// sie im hellen und im dunklen Modus passen (der Hintergrund scheint durch)
const PALE_COLORS = COLORS.map(c => c + '80');
// Bunte Reihe: kräftige, fröhliche Farben (Sonne, Blumen, Himmel, Meer, Wald). Die Namen stehen nur hier im Code,
// nicht in der App. Helle Farben bekommen automatisch dunkle Schrift (--on in css/grundlagen.css), dunkle weiße;
// jede hat mit ihrer Schrift mindestens 4,5 : 1.
const BRIGHT_COLORS = [
 '#ffc914', // Sonnengelb
 '#ff8c1a', // Ringelblumenorange
 '#ff6b5a', // Mohnrot
 '#d91a4a', // Rosenrot
 '#ff4fa3', // Pink
 '#c38be8', // Flieder
 '#8a4fd8', // Veilchenlila
 '#3a5ff0', // Kornblumenblau
 '#4fb3ff', // Himmelblau
 '#14c2b8', // Meertürkis
 '#9ccc3c', // Lindengrün
 '#1f7a4a'  // Tannengrün
];
// Pastellige Reihe: aus der bunten abgeleitet, heller und etwas weniger satt, aber deutlich farbiger als
// die blasse Reihe. Gleiche Reihenfolge wie BRIGHT_COLORS (in oklch: Helligkeit 0,5 × L + 0,44, Buntheit 62 %,
// Farbton gleich). Alle sind hell genug für dunkle Schrift (--on) mit mindestens 6 : 1.
const PASTEL_COLORS = ['#f1d17f', '#f9b07b', '#fd9f91', '#ee8189', '#fe93be', '#d1afe9',
 '#b193e8', '#7d9ff9', '#8fc8f7', '#83d1c9', '#b6d586', '#7aab8b'];
// Erdige Reihe: erst helle Sandtöne (dunkle Schrift), dann Erdtöne (weiße Schrift), jeweils mindestens 4,5 : 1.
// Die Erdtöne sind so hell wie COLORS, damit sie sich auch im dunklen Modus von den Karten abheben.
const EARTH_COLORS = [
 '#ead9b8', // Dünensand
 '#dcc08f', // Strandsand
 '#d3a878', // Wüstensand
 '#dfb9a0', // Rosensand
 '#c9b8a3', // Kiesel
 '#b3aa7c', // Dünengras
 '#a06a34', // Ocker
 '#b05c3c', // Terrakotta
 '#9a5c4e', // Ziegel
 '#866b56', // Lehm
 '#74703f', // Olive
 '#7d7064'  // Schiefer
];
// Alle Reihen der Farbauswahl in ihrer Reihenfolge (colorRowsHtml). hint steht nur in den Einstellungen eines Bereichs,
// aria ist der Anfang der Vorlesenamen („Blasse Farbe 3“).
const COLOR_ROWS = [
 { name: 'Kräftig', cls: '', aria: '', colors: COLORS },
 { name: 'Blass', cls: 'pale', aria: 'Blasse ', hint: 'für weniger Farbe und Reiz', colors: PALE_COLORS },
 { name: 'Bunt', cls: 'bright', aria: 'Bunte ', hint: 'sehr farbenfroh', colors: BRIGHT_COLORS },
 { name: 'Pastell', cls: 'pastel', aria: 'Pastell-', hint: 'farbenfroh, aber sanfter', colors: PASTEL_COLORS },
 { name: 'Sand und Erde', cls: 'earth', aria: 'Erdige ', hint: 'warm und ruhig', colors: EARTH_COLORS }
];
// Hellere Farben aus älteren Ständen werden beim Laden auf diese umgestellt (migrate).
const OLD_COLORS = { '#5b8def': '#4b70b9', '#e0a03a': '#8f6c35', '#9b7fd1': '#7b67a5', '#4fae8c': '#3f7d6a', '#e07a6a': '#a45f57', '#3fa3b5': '#367b8a', '#d27fb0': '#966184', '#8a96a3': '#69727e' };
// Grau für alles ohne Bereich (css/grundlagen.css, im Tagesplan wärmer: css/tagesplan.css)
const GRAY = 'var(--grau)';
// Ein „Tag“ beginnt morgens um 4 Uhr, damit späte Abende noch zum Vortag zählen.
const DAY_STARTS_AT_HOUR = 4;
const ONE_HOUR = 60 * 60 * 1000; // in Millisekunden

// Kleine SVG-Symbole
const ICON_TICK = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 8.5l3 3 6-7"/></svg>';
const ICON_TRASH = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>';
const ICON_DOTS = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>';
const ICON_EYE = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const ICON_EYE_OFF = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a9.6 9.6 0 0 0 4.4-1.1M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
const ICON_GRIP = '<svg width="12" height="20" viewBox="0 0 12 20" fill="currentColor"><circle cx="3" cy="4" r="1.5"/><circle cx="9" cy="4" r="1.5"/><circle cx="3" cy="10" r="1.5"/><circle cx="9" cy="10" r="1.5"/><circle cx="3" cy="16" r="1.5"/><circle cx="9" cy="16" r="1.5"/></svg>';
const ICON_GRIP_WIDE = '<svg width="14" height="20" viewBox="0 0 14 20" fill="currentColor"><circle cx="4" cy="4" r="1.6"/><circle cx="10" cy="4" r="1.6"/><circle cx="4" cy="10" r="1.6"/><circle cx="10" cy="10" r="1.6"/><circle cx="4" cy="16" r="1.6"/><circle cx="10" cy="16" r="1.6"/></svg>';
const ICON_CHEVRON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg>';
// Bücherstapel: Zeichen der Bibliothek (Kategorie oder Themenkarte zum Nachschlagen)
const ICON_BOOKS = '<svg class="kico books" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="15.5" width="18" height="5" rx="1"/><rect x="5" y="10" width="14.5" height="5.5" rx="1"/><rect x="3.5" y="4.5" width="14" height="5.5" rx="1"/><path d="M7 15.5v5M15.5 10v5.5M7.5 4.5v5.5"/></svg>';
const ICON_CARD_SMALL = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="4.5" width="17" height="15" rx="3"/><path d="M3.5 9.5h17M7.5 13.5h6M7.5 16.5h4"/></svg>';
const ICON_CLOSE = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';

/* ---------- Hilfen ---------- */
// $ = ein Element per CSS-Selektor finden
const $ = selector => document.querySelector(selector);
// esc = Text sicher in HTML einsetzen (macht aus < ein &lt; usw.)
const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = text => String(text ?? '').replace(/[&<>"']/g, ch => HTML_ESCAPES[ch]);
// linkText = wie esc, dazu werden Weblinks im Text antippbar (öffnen in einem neuen Tab). Erkannt werden https://…,
// http://…, www.… und Adressen ohne Anfang mit einer üblichen Endung (ikea.de/regale). E-Mail-Adressen nicht.
// Satzzeichen am Ende gehören nicht dazu. Gezeigt wird die Adresse kurz, gespeichert und bearbeitet immer ganz.
const LINK_PATTERN = /(?<![\p{L}\p{N}@._\/-])(?:https?:\/\/[^\s<>"„“”«»]+|www\.[^\s<>"„“”«»]+|(?:[\p{L}\p{N}-]+\.)+(?:de|com|org|net|at|ch|eu|info|io)(?![\p{L}\p{N}@_-]|\.[\p{L}\p{N}])(?::\d+)?(?:[\/?#][^\s<>"„“”«»]*)?)/giu;
const LINK_SHOWN_CHARS = 30;
// Satzzeichen am Ende abtrennen; eine schließende Klammer nur, wenn sie in der Adresse nicht geöffnet wurde
function trimLink(link) {
 for (;;) {
  const last = link.at(-1);
  const open = { ')': '(', ']': '[' }[last];
  if (open ? link.split(open).length >= link.split(last).length : !/[.,;:!?'’‘*…]/.test(last)) return link;
  link = link.slice(0, -1);
 }
}
function shortLink(link) {
 const text = link.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, '');
 const chars = [...text];
 return chars.length > LINK_SHOWN_CHARS ? chars.slice(0, LINK_SHOWN_CHARS - 1).join('') + '…' : text;
}
// whole = Adresse ganz zeigen, auch über mehrere Zeilen (Notizpanel).
function linkText(text, whole = false) {
 text = String(text ?? '');
 let html = '', end = 0;
 for (const match of text.matchAll(LINK_PATTERN)) {
  const link = trimLink(match[0]);
  const url = /^https?:\/\//i.test(link) ? link : 'https://' + link;
  if (!URL.canParse(url)) continue;
  html += esc(text.slice(end, match.index))
   + `<a class="weblink" href="${esc(url)}" target="_blank" rel="noopener noreferrer" draggable="false" title="${esc(url)}">${esc(whole ? link : shortLink(link))}</a>`;
  end = match.index + link.length;
 }
 return html + esc(text.slice(end));
}
const hasLink = text => linkText(text) !== esc(text);
// Notizfeld, in dem sich Weblinks antippen lassen und dessen Text sich am Finger per Langtipp markieren und kopieren lässt. field = HTML des Textfelds (textarea), cls = seine Klassen. In einem
// Textfeld kann kein Link stehen, und ein Langtipp darin öffnet gleich die Tastatur. Darum zeigt .noteview den Text,
// solange man nicht schreibt (Klasse .shown): mit Links immer, ohne Links am Handy in Notizpanel und Fokus (noteAsText).
// In den Einstellungen (.ovnote) bleibt das Textfeld. Bedienung in 13-ereignisse.js (editNote, showNoteLinks).
const noteAsText = (text, cls) => hasLink(text) || !!text.trim() && !/\bovnote\b/.test(cls) && (isNarrow() || isTouch());
const noteFieldHtml = (field, cls, text, wholeLinks = false) => `<div class="notebox${noteAsText(text, cls) ? ' shown' : ''}">${field}`
 + `<note-text class="${cls} noteview" tabindex="0" role="group" aria-label="Notiz, Enter bearbeitet">${linkText(text, wholeLinks)}</note-text></div>`;
// <note-text> zeigt seinen Inhalt in einem abgetrennten Bereich (Shadow DOM). „Alles auswählen“ endet in Chrome an dessen
// Grenze und meint so nur die Notiz. Sonst wäre es die ganze Seite, und der Griff stünde ganz oben am Bildschirm.
// Regeln aus css/ gelten darin nicht, nur was sich vererbt, darum steht das Aussehen der Links noch einmal hier (wie .weblink).
const NOTE_TEXT_CSS = `a{color:inherit;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px;overflow-wrap:anywhere;cursor:pointer;-webkit-tap-highlight-color:transparent}
 a:focus-visible{outline:3px solid color-mix(in srgb,var(--c,#5b8def) 70%,transparent);outline-offset:2px;border-radius:12px}
 @media(hover:hover) and (pointer:fine){a:hover{text-decoration-thickness:2px}}`;
customElements.define('note-text', class extends HTMLElement {
 connectedCallback() {
  if (!this.shadowRoot) this.setHtml(this.innerHTML);
 }
 setHtml(html) {
  const root = this.shadowRoot || this.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>${NOTE_TEXT_CSS}</style><span>${html}</span>`;
  this.replaceChildren();
 }
 get box() { return this.shadowRoot.querySelector('span'); }  // Text und Links
});
// Worauf wirklich getippt wurde, auch innerhalb von <note-text> (event.target ist dort nur das Element selbst)
const tappedEl = event => event.composedPath()[0] || event.target;
// uid = neue zufällige ID, z. B. „k3j9x0a“
const uid = () => Math.random().toString(36).slice(2, 9);
// pluralS(3) = 's', pluralS(1) = '' – für „1 Vorher-To-Do“ / „3 Vorher-To-Dos“
const pluralS = count => count > 1 ? 's' : '';

/* ---------- Zustand ---------- */
// Wird gespeichert:
let state;                      // die ganze Liste (siehe seed() und DEVELOPING.md)
// Gilt nur für diese Sitzung (wird NICHT gespeichert):
let undoSnapshot = null;        // Kopie von state als Text, für „Rückgängig“
let toastTimer;                 // Timer des Hinweises unten
let currentColumn = 0;          // Nummer der sichtbaren Kategorie-Spalte
let deskTarget = null;          // Desktop: zuletzt angeklickte Spalte in einem anderen offenen Bereich { cat, area }
let columnJumpUntil = 0;        // bis wann gerade per Kategorie-Navigation gescrollt wird
let lastRenderedBereich;        // welcher Bereich beim letzten render() offen war
let ignoreClicksUntil = 0;      // Zeitpunkt, bis zu dem Klicks ignoriert werden (direkt nach dem Ziehen)
const openBacklogs = new Set(); // aufgeklappte Backlog-Abschnitte (sonst zu)
const openChains = new Set();   // aufgeklappte Ziel-Ketten auf Karten

/* ---------- Tag ---------- */
// Mitternacht des Tages, in dem der Zeitpunkt liegt
function midnightOf(timestamp) {
 const date = new Date(timestamp);
 date.setHours(0, 0, 0, 0);
 return date.getTime();
}
// Beginn des aktuellen Tages (heute 4 Uhr, oder gestern 4 Uhr, wenn es noch vor 4 Uhr ist)
function dayStart() {
 const shift = DAY_STARTS_AT_HOUR * ONE_HOUR;
 return midnightOf(Date.now() - shift) + shift;
}
/* Einstellungen für „Heute“ (⋯ im Kopf von „Heute“ → heuteSettingsDialog)
   state.heuteClear  = wann „Heute“ geleert wird: 'morning' (jeden Morgen um 4 Uhr, Standard), 'midnight' (0 Uhr),
                       'weekly' (am Wochentag state.heuteClearDay um 23:59 Uhr; 0 = Sonntag … 6 = Samstag), 'never'.
   state.planDays    = Planungszeitraum: 'today' (Standard), 'tomorrow', '3', '7' (Tage ab heute), 'week' (Mo–So),
                       'workweek' (Mo–Fr; am Wochenende die nächste).
   task.todayDay     = Tag, für den das To-Do geplant ist ('JJJJ-MM-TT'). Fehlt er (ältere Daten), zählt es als heute.
   Geleert werden nur To-Dos, deren Tag vorbei ist. Was für später geplant ist (z. B. „Morgen“), bleibt stehen.
   „Heute“ heißt in der App „Tagesplan“ (im Code bleibt es bei heute/today).
   state.planDays 'tomorrow' umfasst heute UND morgen; neu Eingeplantes landet standardmäßig auf morgen (planDefaultDay).
   state.heuteCarry  = was bei Mehrtagesplanung mit Nicht-Erledigtem vergangener Tage passiert:
                       'remove' (Standard): zum Leerungszeitpunkt fliegt der vergangene Tag heraus (wie bisher).
                       'carry': es wandert zum Tageswechsel auf den nächsten Tag (todayDay = heute). „Liste leeren“
                       gilt dann nur am Ende des Gesamtzeitraums (carryClearMoment), sonst höbe es den Übertrag auf.
                       Wiederholtes und Getimtes wandert auch danach weiter (staysCarried). */
const heuteClear = () => ['morning', 'midnight', 'weekly', 'never'].includes(state.heuteClear) ? state.heuteClear
 : (state.dailyReset === false ? 'never' : 'morning');
const planDaysSetting = () => ['today', 'tomorrow', '3', '7', 'week', 'workweek'].includes(state.planDays) ? state.planDays : 'today';
// Mehrtagesplanung = jeder Planungszeitraum außer „Nur heute“ (auch am Sonntag in „Diese Woche“)
const isMultiDay = () => planDaysSetting() !== 'today';
// Übertragen geht bei jedem Planungszeitraum, auch bei „Nur heute“ (Häkchen unter dem Zeitraum)
const carryOver = () => state.heuteCarry === 'carry';
// Hinweis unter „Liste leeren“, solange Übertragen an ist
const CARRY_CLEAR_NOTE = 'Übertragen ist an: Nicht Erledigtes wandert jeden Tag weiter und wird dabei nicht geleert. „Liste leeren“ räumt Erledigtes weg und leert den Rest erst am Ende des Zeitraums (bei „Diese Woche“ und „Arbeitswoche“) bzw. am gewählten Wochentag. Getimtes und Wiederkehrendes bleibt auch dann stehen.';
// Ab wann ein Kalendertag als „heute“ gilt: um 0 Uhr, wenn um Mitternacht geleert wird, sonst um 4 Uhr
const dayShiftHours = () => heuteClear() === 'midnight' ? 0 : DAY_STARTS_AT_HOUR;
const dayKeyOf = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
// Datum (Mitternacht) des laufenden Tages, plus offset Tage
function planDate(offset = 0, now = Date.now()) {
 const date = new Date(now - dayShiftHours() * ONE_HOUR);
 date.setHours(12, 0, 0, 0);
 date.setDate(date.getDate() + offset);
 return date;
}
const todayKey = (now = Date.now()) => dayKeyOf(planDate(0, now));
const dateOfKey = key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12); };
// Die Tage des Planungszeitraums (Liste von Schlüsseln), ab heute
function planWindow(mode = planDaysSetting()) {
 const today = planDate(0);
 const weekday = (today.getDay() + 6) % 7;  // 0 = Montag … 6 = Sonntag
 const range = (from, count) => Array.from({ length: count }, (_, i) => dayKeyOf(planDate(from + i)));
 switch (mode) {
  case 'tomorrow': return range(0, 2);  // heute bleibt planbar
  case '3': return range(0, 3);
  case '7': return range(0, 7);
  case 'week': return range(0, 7 - weekday);
  case 'workweek': return weekday >= 5 ? range(7 - weekday, 5) : range(0, 5 - weekday);
  default: return range(0, 1);
 }
}
// Tag, auf den ein To-Do ohne Tageswahl kommt: bei „Morgen“ morgen, sonst der erste Tag des Zeitraums
function planDefaultDay() {
 const keys = planWindow();
 return planDaysSetting() === 'tomorrow' ? keys[1] : keys[0];
}
// Für welchen Tag ein To-Do in „Heute“ steht. Vergangene (nicht geleerte) Tage zählen als heute.
function shownDayOf(task) {
 const key = task.todayDay || '';
 const today = todayKey();
 return key > today ? key : today;
}
// „Heute“, „Morgen“ oder „Mo 7.12.“
function dayLabel(key, short = false) {
 const today = todayKey();
 if (key === today) return 'Heute';
 if (key === dayKeyOf(planDate(1))) return 'Morgen';
 const date = dateOfKey(key);
 const weekday = date.toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '');
 return short ? weekday : `${weekday} ${date.getDate()}.${date.getMonth() + 1}.`;
}
