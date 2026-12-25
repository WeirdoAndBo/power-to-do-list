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
// Am Handy lässt sich die Sammlung nicht mehr ausblenden. Wer sie dort ausgeblendet hatte, sieht sie wieder.
if (isNarrow()) {
 let shown = false;
 state.cats.forEach(b => (b.subs || []).forEach(k => { if (k.inbox && k.hidden) { k.hidden = false; shown = true; } }));
 if (shown) save();
}
const hadOpenToday = startNewDayIfNeeded();
render();
armExitGuard();
// Synchronisation (js/sync.js). Ohne Einrichtung passiert dort nichts, die App bleibt rein lokal.
// Gerade beschäftigt = Popup oder Menü offen, es wird gezogen oder getippt. Dann warten der Abgleich mit dem Anzeigen
// und das Neuladen nach einem Update.
const isBusy = () => !$('#modal').hidden || !!activeDrag || !!document.querySelector('.ctxmenu')
 || !!(document.activeElement && document.activeElement.matches('input:not([type=checkbox]),textarea,select,[contenteditable]'));
PowerSync.init({
 format: FORMAT,
 getState: () => state,
 // Liste von einem anderen Gerät übernehmen
 applyState(next) {
  state = migrate(next);
  resetBeforeBaseline(); // Was das andere Gerät geplant hat, gilt so (nur eigene Änderungen danach planen mit)
  undoSnapshot = null; // „Rückgängig“ würde sonst die Änderungen vom anderen Gerät zurückdrehen
  if ($('#undo')) $('#toast').hidden = true;
  startNewDayIfNeeded();
  save();
  renderInBackground();
 },
 isBusy, modal, buttonHtml, esc, exportData,
 toast: message => toast(message, false, true) // Hinweise der Synchronisation kommen auch am Handy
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
// Offline-Betrieb und Updates: Der Service Worker legt alle Dateien der App lokal ab. Er greift nur über http(s), nicht bei file://.
// Updates: Beim Start und jedes Mal, wenn die App wieder in den Vordergrund kommt, fragt sie nach einer neuen Fassung.
// Ist eine da, lädt sich die App einmal neu. Die Liste bleibt dabei erhalten, denn sie liegt im localStorage
// und ist schon gespeichert (save() nach jeder Änderung). Ist gerade ein Popup offen (oder wird gezogen), wartet das Neuladen,
// bis die App das nächste Mal im Hintergrund ist, damit nichts Halbgetipptes verloren geht.
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
 const UPDATE_FLAG = 'powerliste-update-geladen';
 const hadController = !!navigator.serviceWorker.controller;
 let reloadPending = false;
 let reloading = false;
 const reloadNow = () => {
  if (reloading) return;
  reloading = true;
  // Ein gerade bearbeitetes Textfeld zuerst verlassen: Das speichert den Text (blur → save).
  try { document.activeElement?.blur?.(); } catch (e) {}
  try { sessionStorage.setItem(UPDATE_FLAG, '1'); } catch (e) {}
  location.reload();
 };
 navigator.serviceWorker.addEventListener('controllerchange', () => {
  if (!hadController) return; // allererste Installation: nichts neu zu laden
  if (isBusy()) reloadPending = true;
  else reloadNow();
 });
 document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && reloadPending) reloadNow();
 });
 // Zweiter Weg, unabhängig von der Versionsnummer: Eine installierte App am Handy bleibt oft im Hintergrund
 // „wach“ und lädt beim Öffnen nichts neu. Deshalb fragt sie beim Zurückkommen nur kurz (HEAD, ohne Inhalt) nach dem
 // Stand ihrer Dateien auf dem Server (ETag bzw. Datum). Hat sich eine Datei geändert, lädt sie sich einmal neu,
 // auch wenn jemand vergessen hat, VERSION zu erhöhen.
 const APP_FILES = ['./', ...[...document.querySelectorAll('link[rel=stylesheet][href], script[src]')].map(el => el.getAttribute('href') || el.getAttribute('src'))];
 const readFingerprint = () => Promise.all(APP_FILES.map(file =>
  fetch(file, { method: 'HEAD', cache: 'no-store' })
   .then(response => response.ok ? (response.headers.get('etag') || response.headers.get('last-modified') || '') : null)
   .catch(() => null)
 )).then(parts => parts.includes(null) ? null : parts.join('|'));
 let fingerprint = null;
 let lastCheck = 0;
 readFingerprint().then(value => { fingerprint = value; });
 const checkFiles = () => {
  if (reloading || Date.now() - lastCheck < 20000) return;
  lastCheck = Date.now();
  readFingerprint().then(value => {
   if (!value) return; // kein Netz: nichts tun
   if (!fingerprint) { fingerprint = value; return; }
   if (value === fingerprint) return;
   if (isBusy()) reloadPending = true;
   else reloadNow();
  });
 };
 navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(registration => {
  document.addEventListener('visibilitychange', () => {
   if (document.visibilityState === 'visible') registration.update().catch(() => {});
  });
 }).catch(() => {});
 document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') checkFiles();
 });
 window.addEventListener('focus', checkFiles);
 window.addEventListener('pageshow', event => { if (event.persisted) checkFiles(); });
 try {
  if (sessionStorage.getItem(UPDATE_FLAG)) {
   sessionStorage.removeItem(UPDATE_FLAG);
   if (!hadOpenToday) toast(`Neue Version ${APP_VERSION} geladen. Deine Liste ist unverändert.`, false, true);
  }
 } catch (e) {}
 // Den Browser bitten, die gespeicherte Liste nicht bei Platzmangel von selbst zu löschen.
 navigator.storage?.persist?.().catch(() => {});
}
