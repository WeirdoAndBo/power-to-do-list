/* ============================================================================
   Datenspeicher der Power-Liste: die EINZIGE Stelle, an der die Liste gelesen und geschrieben wird.

   Die App (js/app/03-speichern.js) ruft nur PowerStore.read() (in load) und PowerStore.write(state) (in save) auf.
   Alles andere hier passiert im Hintergrund:

   1. Speichern im Browser (localStorage, Schlüssel STORAGE_KEY).
   2. Änderungen mitschreiben für die Synchronisation: Bei jedem write() wird die Liste in
      „Einträge“ zerlegt (jedes To-Do, jeder Bereich, jeder Eintrag in „Später einsortieren“,
      die Reihenfolgen und jedes andere Feld der obersten Ebene). Für jeden Eintrag merkt sich
      der Speicher einen Fingerabdruck. Hat er sich geändert, bekommt der Eintrag die aktuelle
      Uhrzeit als Änderungszeit. Ist ein Eintrag verschwunden, gibt es einen Löschvermerk.
      So muss der Rest der App nie selbst an Zeitstempel denken.
      Ausnahme: Was die App von selbst ändert (Tageswechsel, Umstellen alter Daten), schreibt sie mit
      write(state, true). Das zählt nur einen Hauch neuer als der Stand davor und verliert deshalb gegen alles,
      was jemand inzwischen auf einem anderen Gerät von Hand geändert hat (z. B. abgehakt).
   3. Zusammenführen zweier Stände (merge): pro Eintrag gewinnt die neuere Änderung,
      ein Löschvermerk gewinnt gegen ältere Änderungen.
   4. Schutz vor Datenverlust: Ein Löschvermerk entsteht nur, wenn etwas verschwindet, während die App läuft.
      Fehlt etwas schon beim Laden (Liste weg, beschädigt, von einem zweiten Fenster mit altem Stand überschrieben,
      Speicher voll), heißt das nie „gelöscht“. Es kommt beim nächsten Abgleich zurück (siehe reconcile und begin).

   NEUE DATENFELDER werden automatisch mitgenommen: Ein neues Feld an einem To-Do oder Bereich
   gehört einfach zu dessen Eintrag. Ein neues Feld ganz oben in `state` wird ein eigener Eintrag.
   Nur zwei Fälle brauchen eine Zeile hier:
   - Das Feld soll NICHT auf andere Geräte (z. B. welcher Tab gerade offen ist): in LOCAL_ONLY eintragen.
   - Das Feld ist eine Sammlung von Dingen mit eigener `id`, die auf zwei Geräten gleichzeitig
     ergänzt werden kann: in COLLECTIONS eintragen. Sonst gewinnt bei gleichzeitigen Änderungen
     die ganze Sammlung als Block (es geht nichts kaputt, aber eine Seite verliert).
   ============================================================================ */
window.PowerStore = (() => {
 // Unter diesem Schlüssel liegt die Liste im localStorage. Nie ändern, sonst sind die Daten „weg“.
 const STORAGE_KEY = 'powerliste-b-v1';
 // Hier liegen die Änderungszeiten und Löschvermerke (keine To-Do-Inhalte, nur Fingerabdrücke).
 const META_KEY = 'powerliste-sync-stand';
 // Hier hebt die App eine Liste auf, die sie nicht lesen konnte, bevor sie neu anfängt
 const BROKEN_KEY = 'powerliste-unlesbar';
 // Felder, die auf jedem Gerät eigen bleiben (Ansicht, Animationen, Mouseover-Linien, Tageswechsel, Datenformat)
 const LOCAL_ONLY = ['view', 'openCat', 'openMore', 'machbar', 'planen', 'anim', 'hoverLinien', 'day', 'clearCheck', 'format'];
 // Sammlungen, die Eintrag für Eintrag abgeglichen werden.
 // 'map'  = Objekt { id: Ding }            (state.tasks)
 // 'list' = Liste [ {id, …}, … ] mit Reihenfolge (state.cats, state.inbox)
 const COLLECTIONS = { tasks: 'map', cats: 'list', inbox: 'list', tags: 'list', dayHeads: 'list', headSets: 'list', colHeads: 'list' };  // tags = Markierungen, dayHeads/headSets = Abschnitte im Tagesplan, colHeads = Zwischenüberschriften in Spalten
 // Löschvermerke werden nach so vielen Tagen vergessen. Ein Gerät, das länger offline war,
 // könnte danach Gelöschtes zurückbringen.
 const KEEP_TOMBSTONES_DAYS = 400;

 // Im Selbsttest (tests/test.html lädt die App in einem Rahmen) wird nichts mitgeschrieben,
 // damit die Testdaten nie in die Synchronisation geraten.
 const isTest = (() => {
  try { return window.top !== window || /[?&]test=/.test(location.search); } catch (e) { return true; }
 })();

 let meta = null;          // { hash: {key: Fingerabdruck}, stamp: {key: Zeit}, tomb: {key: Zeit} }
 let metaLoaded = false;   // schon aus dem Speicher geholt? Danach zählt nur noch `meta` in diesem Fenster
 const listeners = [];     // wer über Änderungen Bescheid wissen will (die Synchronisation)
 let onWriteError = null;  // Hinweis der App, wenn das Speichern scheitert
 let onShrink = null;      // hebt die alte Liste auf, bevor viele To-Dos auf einmal verschwinden (js/app/20-rueckholen.js)
 let knownTodos = null;    // IDs der To-Dos beim letzten Lesen oder Schreiben
 const SHRINK_FROM = 5;    // ab so vielen verschwundenen To-Dos wird eine Kopie aufgehoben

 /* ---------- Hilfen ---------- */
 // Fingerabdruck eines Textes (cyrb53, schnell, kein Kryptozweck)
 function fingerprint(text) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
   const ch = text.charCodeAt(i);
   h1 = Math.imul(h1 ^ ch, 2654435761);
   h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
 }
 const isListWithIds = list => Array.isArray(list)
  && list.every(item => item && typeof item.id === 'string')
  && new Set(list.map(item => item.id)).size === list.length;

 /* ---------- Zerlegen und Zusammensetzen ----------
   Schlüssel der Einträge:
     tasks:<id>  cats:<id>  inbox:<id>   ein Ding einer Sammlung
     order:cats  order:inbox             Reihenfolge einer Liste (IDs)
     field:<name>                        jedes andere Feld der obersten Ebene (z. B. field:name)  */
 function split(state) {
  const entries = {};
  for (const [field, value] of Object.entries(state || {})) {
   if (LOCAL_ONLY.includes(field) || value === undefined) continue;
   const kind = COLLECTIONS[field];
   if (kind === 'map' && value && typeof value === 'object' && !Array.isArray(value)) {
    for (const [id, item] of Object.entries(value)) entries[`${field}:${id}`] = item;
   } else if (kind === 'list' && isListWithIds(value)) {
    value.forEach(item => { entries[`${field}:${item.id}`] = item; });
    entries[`order:${field}`] = value.map(item => item.id);
   } else {
    entries[`field:${field}`] = value;
   }
  }
  return entries;
 }
 // Baut aus Einträgen wieder eine Liste. Gerätebezogene Felder kommen aus `local`.
 function join(entries, local = {}) {
  const state = {};
  for (const [field, kind] of Object.entries(COLLECTIONS)) {
   if (kind === 'map') state[field] = {};
  }
  const lists = {};
  for (const [key, value] of Object.entries(entries)) {
   const cut = key.indexOf(':');
   const type = key.slice(0, cut), rest = key.slice(cut + 1);
   if (type === 'field') state[rest] = value;
   else if (type === 'order') continue;
   else if (COLLECTIONS[type] === 'map') state[type][rest] = value;
   else if (COLLECTIONS[type] === 'list') (lists[type] = lists[type] || {})[rest] = value;
  }
  for (const [field, kind] of Object.entries(COLLECTIONS)) {
   if (kind !== 'list') continue;
   const byId = lists[field];
   // Nur Bereiche und „Später einsortieren“ gibt es immer. Die anderen Listen entfernt die App, wenn sie leer sind. Kämen sie
   // hier leer zurück, gälte das jedes Mal als Änderung, und zwei Geräte würden endlos hochladen.
   if (!byId) { if (!(field in state) && (field === 'cats' || field === 'inbox')) state[field] = []; continue; }
   const order = Array.isArray(entries[`order:${field}`]) ? entries[`order:${field}`] : [];
   const sorted = order.filter(id => byId[id]).map(id => byId[id]);
   // Dinge, die in der Reihenfolge fehlen (auf einem anderen Gerät neu dazugekommen), hinten anhängen
   Object.keys(byId).sort().forEach(id => { if (!order.includes(id)) sorted.push(byId[id]); });
   state[field] = sorted;
  }
  LOCAL_ONLY.forEach(field => { if (local[field] !== undefined) state[field] = local[field]; });
  return state;
 }

 /* ---------- Änderungen mitschreiben ---------- */
 function loadMeta() {
  // Nur einmal lesen: Ein zweites Fenster schreibt denselben Schlüssel, sein Stand passt nicht zur Liste in diesem hier
  if (metaLoaded) return meta;
  metaLoaded = true;
  try { meta = JSON.parse(localStorage.getItem(META_KEY)); } catch (e) { meta = null; }
  if (!meta || !meta.hash) meta = null;
  return meta;
 }
 function saveMeta() {
  try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (e) {}
 }
 // Beim Laden: Passt die gespeicherte Liste nicht zum gemerkten Stand, ist sie älter oder unvollständig. Was fehlt, wird
 // vergessen statt als gelöscht vermerkt, und was anders ist, verliert gegen die anderen Geräte (Zeit -1).
 function reconcile(state) {
  if (!loadMeta()) return;
  const entries = split(state);
  let changed = false;
  for (const key of Object.keys(meta.hash)) {
   if (key in entries) continue;
   delete meta.hash[key];
   delete meta.stamp[key];
   changed = true;
  }
  for (const [key, value] of Object.entries(entries)) {
   const print = fingerprint(JSON.stringify(value));
   // Unbekanntes ohne Löschvermerk ist neu und bekommt in track die aktuelle Zeit
   if (meta.hash[key] === print || !(key in meta.hash || key in meta.tomb)) continue;
   meta.hash[key] = print;
   meta.stamp[key] = -1;
   changed = true;
  }
  if (changed) saveMeta();
 }
 // Die App fängt mit den Beispieldaten an, weil es keine (lesbare) Liste gibt. Sie zählen weniger als alles andere (Zeit -1),
 // und der alte gemerkte Stand gilt nicht mehr. Sonst sähe es so aus, als wäre die ganze Liste gelöscht worden.
 function begin(state) {
  if (isTest) return;
  try {
   const text = localStorage.getItem(STORAGE_KEY);
   if (text) localStorage.setItem(BROKEN_KEY, text);
  } catch (e) {}
  metaLoaded = true;
  meta = null;
  track(state, Date.now(), false, -1);
 }
 // Vergleicht den Zustand mit dem letzten bekannten Stand und vergibt Änderungszeiten.
 // auto = true: Die App hat es von selbst geändert. Ein bekannter Eintrag wird dann nur um 1 ms neuer statt „jetzt“.
 // Sonst würde ein Gerät, das tagelang zu war, beim Tageswechsel seinen alten Stand als neueste Änderung ausgeben.
 // Neue und verschwundene Einträge bekommen immer die aktuelle Zeit (sehr alte Löschvermerke fallen in merge weg).
 // Gibt true zurück, wenn sich etwas für die Synchronisation Relevantes geändert hat.
 function track(state, now = Date.now(), auto = false, firstStamp = 0) {
  const entries = split(state);
  if (!loadMeta()) {
   // Allererster Lauf: alles Bestehende gilt als „alt“ (Zeit 0). Wichtig fürs erste Verbinden.
   meta = { hash: {}, stamp: {}, tomb: {} };
   for (const [key, value] of Object.entries(entries)) { meta.hash[key] = fingerprint(JSON.stringify(value)); meta.stamp[key] = firstStamp; }
   saveMeta();
   return false;
  }
  let changed = false;
  for (const [key, value] of Object.entries(entries)) {
   const print = fingerprint(JSON.stringify(value));
   if (meta.hash[key] === print) continue;
   const known = key in meta.hash;
   meta.hash[key] = print;
   // Immer später als die letzte bekannte Änderung, auch wenn die Uhr des Geräts zurückgestellt wurde
   meta.stamp[key] = Math.max(auto && known ? 0 : now, (meta.stamp[key] || 0) + 1, (meta.tomb[key] || 0) + 1);
   delete meta.tomb[key];
   changed = true;
  }
  for (const key of Object.keys(meta.hash)) {
   if (key in entries) continue;
   meta.tomb[key] = Math.max(now, (meta.stamp[key] || 0) + 1);
   delete meta.hash[key];
   delete meta.stamp[key];
   changed = true;
  }
  if (changed) saveMeta();
  return changed;
 }

 /* ---------- Stände für die Synchronisation ----------
   Ein „Stand“ ist { recs: { key: { t: Änderungszeit, v: Wert } }, tomb: { key: Löschzeit } }. */
 function docFrom(state) {
  track(state);
  const entries = split(state);
  const doc = { recs: {}, tomb: { ...meta.tomb } };
  for (const [key, value] of Object.entries(entries)) doc.recs[key] = { t: meta.stamp[key] || 0, v: value };
  return doc;
 }
 // Führt zwei Stände zusammen. Pro Eintrag gewinnt die neuere Änderung; ein Löschvermerk
 // gewinnt, wenn er mindestens so neu ist wie die letzte Änderung. Bei gleicher Zeit entscheidet
 // der Inhalt, damit alle Geräte zum selben Ergebnis kommen.
 function merge(a, b, now = Date.now()) {
  const out = { recs: {}, tomb: {} };
  const keys = new Set([...Object.keys(a.recs), ...Object.keys(b.recs), ...Object.keys(a.tomb), ...Object.keys(b.tomb)]);
  const oldest = now - KEEP_TOMBSTONES_DAYS * 864e5;
  for (const key of keys) {
   const ra = a.recs[key], rb = b.recs[key];
   let rec = ra || rb;
   if (ra && rb && ra.t !== rb.t) rec = ra.t > rb.t ? ra : rb;
   else if (ra && rb) rec = JSON.stringify(ra.v) >= JSON.stringify(rb.v) ? ra : rb;
   const hasTomb = key in a.tomb || key in b.tomb;
   const tomb = Math.max(a.tomb[key] || 0, b.tomb[key] || 0);
   if (rec && !(hasTomb && tomb >= rec.t)) out.recs[key] = rec;
   else if (tomb > oldest) out.tomb[key] = tomb;
  }
  keepDeletedWithCard(a, b, out);
  return out;
 }
 /* Gelöschtes To-Do, dessen Karte auch gelöscht ist, bleibt gelöscht. Sonst gewinnt eine spätere Änderung auf einem
    anderen Gerät (Punkt abgehakt, Tageswechsel, Uhr geht etwas vor) gegen das Löschen und holt das To-Do zurück, aber
    ohne seine Karte. Dann wüsste niemand mehr, wo es stand, und es landete unter „Ohne Bereich“.
    Gilt nur, wenn das To-Do selbst einen Löschvermerk hat und seine Karte (task.in) gelöscht ist. Wurde es dagegen
    wiederhergestellt (Rückgängig), ist auch die Karte wieder da und beides bleibt. */
 function keepDeletedWithCard(a, b, out) {
  for (const [key, rec] of Object.entries(out.recs)) {
   if (!key.startsWith('tasks:') || !(key in a.tomb || key in b.tomb)) continue;
   const cardKey = rec.v && typeof rec.v.in === 'string' && rec.v.in ? 'tasks:' + rec.v.in : '';
   if (!cardKey || cardKey in out.recs || !(cardKey in a.tomb || cardKey in b.tomb)) continue;
   delete out.recs[key];
   // Mindestens so neu wie die letzte Änderung, damit es auch beim nächsten Abgleich gelöscht bleibt
   out.tomb[key] = Math.max(a.tomb[key] || 0, b.tomb[key] || 0, rec.t);
  }
 }
 // Sind zwei Stände inhaltlich gleich? (Reihenfolge der Schlüssel egal)
 function sameDoc(a, b) {
  const canon = doc => JSON.stringify([
   Object.keys(doc.recs).sort().map(k => [k, doc.recs[k].t, doc.recs[k].v]),
   Object.keys(doc.tomb).sort().map(k => [k, doc.tomb[k]])
  ]);
  return canon(a) === canon(b);
 }
 // Führt zwei Stände zusammen, ohne dass etwas verschwindet: Was auf einer Seite noch da ist, bleibt, auch wenn die
 // andere es gelöscht hat. Ist beides da, gilt `main`. Die Zeiten sind neuer als alle Löschvermerke, damit es überall so bleibt.
 function keepAll(main, other) {
  const out = { recs: {}, tomb: {} };
  for (const key of new Set([...Object.keys(main.recs), ...Object.keys(other.recs), ...Object.keys(main.tomb), ...Object.keys(other.tomb)])) {
   const rec = main.recs[key] || other.recs[key];
   const tomb = Math.max(main.tomb[key] || 0, other.tomb[key] || 0);
   if (!rec) { out.tomb[key] = tomb; continue; }
   const rival = main.recs[key] && other.recs[key];
   const beaten = tomb && tomb >= rec.t || rival && rival.t >= rec.t && JSON.stringify(rival.v) !== JSON.stringify(rec.v);
   out.recs[key] = beaten ? { t: Math.max(tomb, rival ? rival.t : 0, rec.t) + 1, v: rec.v } : rec;
  }
  return out;
 }
 const openTasks = doc => Object.keys(doc.recs).filter(key => {
  const task = key.startsWith('tasks:') && doc.recs[key].v;
  return task && task.kind !== 'card' && !task.done;
 });
 // Würden auf dem Weg von `before` nach `after` auffällig viele offene To-Dos verschwinden (mindestens 5 und die Hälfte)?
 // Gibt { lost, of } zurück oder null.
 function bigLoss(before, after) {
  const open = openTasks(before);
  const lost = open.filter(key => !(key in after.recs)).length;
  return lost >= 5 && lost * 2 >= open.length ? { lost, of: open.length } : null;
 }
 // Merkt sich den Stand vor adopt. Der Rückgabewert stellt ihn wieder her, falls die App die Liste nicht übernehmen konnte.
 function mark() {
  const before = JSON.stringify(meta);
  return () => { meta = JSON.parse(before); saveMeta(); };
 }
 // Übernimmt einen Stand als neuen Ausgangspunkt (nach einem Abgleich) und gibt die Liste zurück.
 function adopt(doc, local) {
  const entries = {};
  for (const [key, rec] of Object.entries(doc.recs)) entries[key] = rec.v;
  const state = join(entries, local);
  meta = { hash: {}, stamp: {}, tomb: { ...doc.tomb } };
  for (const [key, value] of Object.entries(split(state))) {
   meta.hash[key] = fingerprint(JSON.stringify(value));
   meta.stamp[key] = doc.recs[key] ? doc.recs[key].t : 0;
  }
  saveMeta();
  return state;
 }

 /* ---------- Lesen und Schreiben ---------- */
 const todoIds = state => Object.keys(state.tasks || {}).filter(id => state.tasks[id] && state.tasks[id].kind !== 'card');
 // Liest die gespeicherte Liste (als Objekt) oder null
 function read() {
  try {
   const text = localStorage.getItem(STORAGE_KEY);
   const state = text ? JSON.parse(text) : null;
   if (state && state.tasks && state.cats && !isTest) reconcile(state);
   if (state && state.tasks) knownTodos = todoIds(state);
   return state;
  } catch (e) { return null; }
 }
 // Speichert die Liste. Geht das nicht (z. B. voller Speicher), sagt die App Bescheid.
 // auto = true: von der App selbst geändert, nicht von Hand (siehe track).
 function write(state, auto = false) {
  // Verschwinden gerade viele To-Dos (egal ob gelöscht, durch eine Sicherung ersetzt oder vom Abgleich), die alte Liste aufheben
  const ids = todoIds(state);
  if (knownTodos && onShrink && !isTest) {
   const now = new Set(ids);
   const lost = knownTodos.filter(id => !now.has(id)).length;
   if (lost >= SHRINK_FROM) try { onShrink(localStorage.getItem(STORAGE_KEY), lost); } catch (e) {}
  }
  knownTodos = ids;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { if (onWriteError) onWriteError(); }
  if (isTest) return;
  if (track(state, Date.now(), auto)) listeners.forEach(fn => { try { fn(); } catch (e) {} });
 }
 const onChange = fn => listeners.push(fn);

 return { isTest, read, write, begin, onChange, docFrom, merge, keepAll, openTasks, bigLoss, sameDoc, mark, adopt, split, join,
  set onWriteError(fn) { onWriteError = fn; }, set onShrink(fn) { onShrink = fn; } };
})();
