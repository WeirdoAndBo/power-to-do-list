// Meine Power-Liste, Teil 14: Start: Daten laden, gegebenenfalls einen neuen Tag beginnen, anzeigen, Synchronisation starten.
// Alle Teile teilen sich einen Namensraum; die Reihenfolge steht in index.html (siehe DEVELOPING.md).
/* ---------- Start: Daten laden, ggf. neuen Tag beginnen, anzeigen ---------- */
// version-d: Die Eingabetaste der Handy-Tastatur heißt überall gleich („Fertig“ bzw. Haken), nie „Senden“ oder
// „Öffnen“. Nur die Eingaben für neue To-Dos haben die normale Eingabetaste: „Fertig“ schließt am Handy die Tastatur,
// dort soll man aber gleich das nächste To-Do tippen können. Ein freies Wort wie „OK“ erlaubt der Browser nicht. Neue Felder bekommen es auch ohne eigenes Attribut.
const TEXT_FIELDS = 'input:not([type]),input[type=text],input[type=search],input[type=email],input[type=url],input[type=number],textarea';
function setDoneKeys(root) {
 if (!root.querySelectorAll) return;
 const mark = field => field.setAttribute('enterkeyhint', field.matches(ENTRY_FIELDS) ? 'enter' : 'done');
 if (root.matches(TEXT_FIELDS)) mark(root);
 root.querySelectorAll(TEXT_FIELDS).forEach(mark);
}
setDoneKeys(document.body);
new MutationObserver(changes => changes.forEach(change => change.addedNodes.forEach(setDoneKeys)))
 .observe(document.body, { childList: true, subtree: true });
applyTheme();
state = load();
resetBeforeBaseline();
const neuLink = takeNeuLink(); // Kurzbefehl ?neu=<Bereich>
const hadOpenToday = startNewDayIfNeeded();
// Merker rund um ein Update (siehe unten): Neuladen läuft, schon versuchte Version, zuletzt gemeldete Version
const UPDATE_FLAG = 'powerliste-update-geladen';
const UPDATE_TRIED = 'powerliste-update-versucht';
const UPDATE_SHOWN = 'powerliste-update-gemeldet';
// Ist Version a höher als b? Verglichen werden die Zahlen („1.10.0-d“ ist höher als „1.9.3-d“).
function isNewerVersion(a, b) {
 const [x, y] = [a, b].map(version => version.split('-')[0].split('.').map(Number));
 for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
 return false;
}
/* Nach jedem Laden wieder die Kategorie zeigen, bei der man war, so wie auch der offene Bereich offen bleibt. Gemerkt wird
   sie im localStorage, sobald die App in den Hintergrund geht oder neu lädt. Nicht nur einmal und nicht nur für das Update:
   Das lädt oft im Hintergrund neu, und das Handy lädt die App danach beim Öffnen gern noch einmal.
   left = seitliche Position am Desktop, dort sind mehrere Spalten zugleich zu sehen. */
const COLUMN_KEY = 'powerliste-spalte';
function rememberColumn() {
 const area = columnsOf(getBereich(state.openCat))[currentColumn]?.id;
 // Im Tagesplan gibt es #cols nicht. Dann gilt, was zuletzt für diesen Bereich gemerkt wurde
 const cols = $('#cols');
 const left = cols ? cols.scrollLeft : readColumn()?.left || 0;
 try { localStorage.setItem(COLUMN_KEY, JSON.stringify({ cat: state.openCat, area, left })); } catch (e) {}
}
function readColumn() {
 try {
  const before = JSON.parse(localStorage.getItem(COLUMN_KEY) || 'null');
  return before && before.cat === state.openCat ? before : null;
 } catch (e) { return null; }
}
const columnBefore = readColumn();
if (columnBefore) currentColumn = Math.max(0, columnsOf(getBereich(state.openCat)).findIndex(k => k.id === columnBefore.area));
render();
if (columnBefore && !isNarrow() && $('#cols')) $('#cols').scrollLeft = columnBefore.left;
addEventListener('pagehide', rememberColumn);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') rememberColumn(); });
armExitGuard();
// Synchronisation (js/sync.js). Ohne Einrichtung passiert dort nichts, die App bleibt rein lokal.
// Mittendrin = Popup oder Menü offen, oder es wird gezogen. In der Liste kann dann etwas stehen, das noch verworfen wird,
// deshalb schickt der Abgleich so lange nichts ab.
// Ein Overlay, das nur auf diesen Abgleich wartet (.wartet, personDialog in 21), hält ihn nicht auf
const isMidway = () => (!$('#modal').hidden && !$('#modal .wartet')) || !!activeDrag || !!document.querySelector('.ctxmenu');
// Beschäftigt = mittendrin, oder in einem Feld steht der Cursor (das Feld für neue To-Dos bleibt nach Enter offen). Abschicken
// geht dabei, aber das Anzeigen von Neuem und das Neuladen nach einem Update warten.
const isBusy = () => isMidway()
 || !!(document.activeElement && document.activeElement.matches('input:not([type=checkbox]),textarea,select,[contenteditable]'));
let writeErrorShown = false;
PowerStore.onWriteError = () => {
 if (writeErrorShown) return;
 writeErrorShown = true;
 toast('Speichern ging nicht, der Speicher des Browsers ist wohl voll. Bitte im Menü unter „Datensicherung“ eine Sicherung speichern.', false, true);
};
PowerSync.init({
 format: FORMAT,
 getState: () => state,
 // Liste von einem anderen Gerät übernehmen
 applyState(next) {
  const before = state;
  try {
   state = migrate(next);
   resetBeforeBaseline(); // Was das andere Gerät geplant hat, gilt so (nur eigene Änderungen danach planen mit)
   startNewDayIfNeeded(before);
   save(true);
  } catch (e) { state = before; throw e; } // nicht übernehmbar: alles bleibt, wie es war (siehe apply in js/sync.js)
  fokusSchritte = [];  // genauso im Fokusmodus
  undoSnapshot = null; // „Rückgängig“ würde sonst die Änderungen vom anderen Gerät zurückdrehen
  if ($('#undo')) $('#toast').hidden = true;
  renderInBackground();
 },
 isBusy, isMidway, modal, buttonHtml, esc, exportData, accHtml: ovAccHtml, accStart, teilenHtml, teilenWahl, zurueck: menuZurueck, geschlossen: menuZu,
 toast: message => toast(message, false, true) // Hinweise der Synchronisation kommen auch am Handy
});
PowerTeilen.init({
 getState: () => state,
 applyState: next => PowerSync.applyState(next),
 isBusy, isMidway, uid,
 neueIds(ids) { neueIds(ids, 'frei'); save(true); renderInBackground(); },
 aendern(fn) { fn(state); undoSnapshot = null; save(); renderInBackground(); },
 loesen: loeseFreigaben, fremdGeloescht,
 wartet: () => !!herausgezogen,
 fertig: teilenFertig
});
syncShortcuts();
if (neuLink !== null) openNeuFromLink(neuLink);
pauseFortsetzen();
if (hadOpenToday) toast('Guten Morgen. Der Tagesplan ist wieder leer – Offenes steht weiter in der Übersicht.', false, true);
// Beim Zurückkehren zur App (z. B. am nächsten Morgen) prüfen, ob ein neuer Tag begonnen hat
document.addEventListener('visibilitychange', () => {
 if (document.visibilityState !== 'visible') return;
 if (startNewDayIfNeeded()) {
  renderInBackground();
  toast('Neuer Tag. Der Tagesplan ist wieder leer.', false, true);
 } else if (repeatedOnNewDay) renderInBackground();
});
// Freischaltdatum (task.sperreBis) erreicht, während die App offen ist: neu zeichnen, damit das To-Do nicht mehr grau ist.
// Geprüft wird alle halbe Minute und beim Zurückkehren, weil lange Timer im Hintergrund nicht verlässlich sind.
let unlockChecked = Date.now();
function checkUnlocks() {
 if (isBusy()) return; // später noch einmal, sonst wäre das Feld weg, in das gerade getippt wird
 const since = unlockChecked;
 unlockChecked = Date.now();
 if (!allTasks().some(t => !t.done && unlockAt(t) > since && unlockAt(t) <= unlockChecked)) return;
 if (applyRepeats()) save(true);
 renderInBackground();
}
setInterval(checkUnlocks, 30000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkUnlocks(); });
// Offline-Betrieb und Updates: Der Service Worker legt alle Dateien der App lokal ab. Er greift nur über http(s), nicht bei file://.
// Updates: Wenn die App wieder in den Vordergrund kommt oder ein neuer Service Worker übernimmt, liest sie die
// VERSION aus sw.js auf dem Server. Nur wenn die höher ist als die laufende APP_VERSION, lädt sich die App neu, und das
// höchstens einmal pro Version. ETag oder Datum der Dateien taugen dafür nicht: GitHub Pages liefert
// für dieselbe Datei je nach Server verschiedene Werte.
// Die Liste bleibt beim Neuladen erhalten, denn sie liegt im localStorage und ist schon gespeichert (save() nach jeder
// Änderung). Ist gerade ein Popup offen (oder wird gezogen), wartet das Neuladen, bis die App das nächste Mal im
// Hintergrund ist, damit nichts Halbgetipptes verloren geht.
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
 const hadController = !!navigator.serviceWorker.controller;
 let pendingVersion = null;
 let reloading = false;
 let lastCheck = 0;
 const reloadFor = version => {
  if (reloading) return;
  try {
   if (sessionStorage.getItem(UPDATE_TRIED) === version) return; // schon versucht, der Server lieferte noch alte Dateien
   sessionStorage.setItem(UPDATE_TRIED, version);
   sessionStorage.setItem(UPDATE_FLAG, '1');
  } catch (e) { return; } // ohne Merker lieber nicht neu laden, sonst könnte es sich wiederholen
  reloading = true;
  // Ein gerade bearbeitetes Textfeld zuerst verlassen: Das speichert den Text (blur → save).
  try { document.activeElement?.blur?.(); } catch (e) {}
  location.reload();
 };
 const checkVersion = () => {
  lastCheck = Date.now();
  return fetch('sw.js', { cache: 'no-store' })
   .then(response => response.ok ? response.text() : '')
   .then(text => {
    const version = text.match(/const VERSION = '([^']+)'/)?.[1];
    if (!version || !isNewerVersion(version, APP_VERSION)) return;
    if (isBusy() || plusLines().length || notizId) pendingVersion = version;
    else reloadFor(version);
   })
   .catch(() => {}); // kein Netz: nichts tun
 };
 nachVersionSehen = checkVersion;  // Herunterziehen (23)
 const checkOnReturn = () => {
  if (!reloading && Date.now() - lastCheck >= 20000) checkVersion();
 };
 navigator.serviceWorker.addEventListener('controllerchange', () => {
  if (hadController) checkVersion(); // sonst allererste Installation: nichts neu zu laden
 });
 navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(registration => {
  document.addEventListener('visibilitychange', () => {
   if (document.visibilityState === 'visible') registration.update().catch(() => {});
  });
 }).catch(() => {});
 document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') checkOnReturn();
  else if (pendingVersion) reloadFor(pendingVersion);
 });
 window.addEventListener('focus', checkOnReturn);
 window.addEventListener('pageshow', event => { if (event.persisted) checkOnReturn(); });
 // Hinweis nach dem Neuladen: je Version nur einmal auf diesem Gerät
 try {
  if (sessionStorage.getItem(UPDATE_FLAG)) {
   sessionStorage.removeItem(UPDATE_FLAG);
   if (isNewerVersion(APP_VERSION, localStorage.getItem(UPDATE_SHOWN) || '0')) {
    localStorage.setItem(UPDATE_SHOWN, APP_VERSION);
    if (!hadOpenToday) toast(`Neue Version ${APP_VERSION} geladen. Deine Liste ist unverändert.`, false, true);
   }
  }
 } catch (e) {}
 // Den Browser bitten, die gespeicherte Liste nicht bei Platzmangel von selbst zu löschen.
 navigator.storage?.persist?.().catch(() => {});
}
