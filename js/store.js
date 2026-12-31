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

   GETEILTE KATEGORIEN (js/teilen.js): Was in einer Kategorie mit `geteilt` (Kennung der Freigabe) liegt, gleicht die App
   zusätzlich mit einem gemeinsamen Repo ab. Dafür gilt nur dort:
   - Ein To-Do hat mehrere Änderungszeiten, eine je Gruppe (GRUPPEN), statt einer für alles. Hakt eine Person ab, während
     die andere die Notiz ändert, bleibt beides. Punkte einer Liste zählen einzeln.
   - Die Gruppe „p“ (Tagesplan, Markierungen …) ist privat. Sie steht nur im eigenen Repo, nie im gemeinsamen (toShared).
   - Name und Symbol der Kategorie sind ein eigener Eintrag `geteilt:<Kennung>`.
   Eine einzelne Themenkarte lässt sich genauso teilen: Dann trägt die Karte selbst `geteilt`, und die Freigabe besteht aus ihr
   und den To-Dos darauf. Wo die Karte in der eigenen Liste liegt, ist privat (KARTE_PRIVAT). Liegt sie in einer geteilten
   Kategorie, gilt trotzdem ihre eigene Freigabe.
   Ein neues Feld an einem To-Do gilt als Inhalt, wird also geteilt. Soll es privat sein: in GRUPPEN.p eintragen.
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
 const COLLECTIONS = { tasks: 'map', cats: 'list', inbox: 'list', tags: 'list', dayHeads: 'list', headSets: 'list', colHeads: 'list', verbindungen: 'list' };  // tags = Markierungen, dayHeads/headSets = Abschnitte im Tagesplan, colHeads = Zwischenüberschriften in Spalten, verbindungen = Personen, mit denen geteilt wird (js/teilen.js)
 // Felder geteilter To-Dos und Karten nach Gruppen. Was hier fehlt, gehört zum Inhalt (Gruppe i).
 const GRUPPEN = {
  e: ['done', 'doneAt', 'repDone'],                                                         // erledigt
  o: ['in', 'ord', 'needs', 'soft', 'backlog', 'prio', 'regel', 'zeit', 'frei', 'mehrere'],  // Platz
  p: ['cat', 'area', 'geteilt', 'mit', 'today', 'todayBy', 'todayDay', 'todayOrder', 'vor', 'tags', 'headPlace', 'headHand', 'repOrder', 'repSkip',
   'repExtra', 'repAuto', 'dueAuto', 'sortierung', 'closed', 'listClosed', 'kopfAus']        // privat
 };
 const GRUPPE_VON = Object.fromEntries(Object.entries(GRUPPEN).flatMap(([name, fields]) => fields.map(field => [field, name])));
 // Angaben einer geteilten Kategorie, die beide sehen. Der Rest (Bereich, Sortierung, ausgeblendet) bleibt privat.
 const KATEGORIE_GETEILT = ['name', 'icon', 'desc', 'bibliothek'];
 // Bei einer geteilten Themenkarte folgt das aus ihrem Ort in der eigenen Liste und geht deshalb nicht ins gemeinsame Repo:
 // an der Karte selbst (Reihenfolge, Zeitnah/Backlog, „Regelmäßig“, „Getimt“) und an ihren To-Dos (wie die Karte im Backlog)
 const KARTE_PRIVAT = { card: ['prio', 'ord', 'backlog', 'regel', 'zeit'], todo: ['backlog'] };
 // Löschvermerke werden nach so vielen Tagen vergessen. Ein Gerät, das länger offline war,
 // könnte danach Gelöschtes zurückbringen.
 const KEEP_TOMBSTONES_DAYS = 400;

 // Im Selbsttest (tests/test.html lädt die App in einem Rahmen) wird nichts mitgeschrieben,
 // damit die Testdaten nie in die Synchronisation geraten.
 const isTest = (() => {
  try { return window.top !== window || /[?&]test=/.test(location.search); } catch (e) { return true; }
 })();

 let meta = null;          // { hash: {key: Fingerabdruck}, stamp: {key: Zeit}, tomb: {key: Zeit} }
 // Nur für Geteiltes außerdem: g = {key: {Gruppe: Zeit}}, gh = {key: {Gruppe: Fingerabdruck}}, wo = {key: Kennung der Freigabe,
 // auch für Gelöschtes}, ts = {key: Löschzeit im gemeinsamen Repo, falls sie von tomb abweicht}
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
     field:<name>                        jedes andere Feld der obersten Ebene (z. B. field:name)
     geteilt:<Kennung>                   Name, Symbol … einer geteilten Kategorie (steht dann nicht in cats:<id>)  */
 function split(state) {
  const entries = {};
  const wo = places(state);
  for (const [field, value] of Object.entries(state || {})) {
   if (LOCAL_ONLY.includes(field) || value === undefined) continue;
   const kind = COLLECTIONS[field];
   if (kind === 'map' && value && typeof value === 'object' && !Array.isArray(value)) {
    for (const [id, item] of Object.entries(value)) entries[`${field}:${id}`] = placeless(item, wo[`${field}:${id}`], wo);
   } else if (field === 'cats' && isListWithIds(value)) {
    value.forEach(bereich => { entries['cats:' + bereich.id] = splitBereich(bereich, wo, entries); });
    entries['order:cats'] = value.map(bereich => bereich.id);
   } else if (kind === 'list' && isListWithIds(value)) {
    value.forEach(item => { entries[`${field}:${item.id}`] = placeless(item, wo[`${field}:${item.id}`], wo); });
    entries[`order:${field}`] = value.map(item => item.id);
   } else {
    entries[`field:${field}`] = value;
   }
  }
  return entries;
 }
 // Was in einer geteilten Kategorie liegt, merkt sich statt Bereich und Kategorie die Freigabe (join setzt den Ort wieder ein). So ist
 // es egal, wohin jemand die Kategorie in der eigenen Liste schiebt, und ein To-Do gehört auch dann noch dazu, wenn seine
 // Karte auf einem anderen Gerät gelöscht wurde.
 const SHARED_PLACE = '@geteilt';
 const placeless = (item, teil, wo) => !teil ? item : sorted(wo.cards[teil] ? item : { ...item, cat: SHARED_PLACE, area: teil });
 // Karte für ein geteiltes To-Do, dessen Karte fehlt. Die ID folgt aus dem To-Do, damit alle Geräte dieselbe anlegen.
 const cardFor = (todo, cat, area) => sorted({ id: 'karte-' + todo.id, kind: 'card', t: '', needs: [], soft: [], done: false, doneAt: null,
  goal: false, cat, area, backlog: !!todo.backlog, prio: todo.prio || 0, created: todo.created || 0 });
 // Nimmt bei geteilten Kategorien heraus, was beide sehen (eigener Eintrag). Ohne Geteiltes bleibt der Bereich, wie er ist.
 function splitBereich(bereich, wo, entries) {
  if (!(bereich.subs || []).some(k => isOwn(k, bereich, wo))) return bereich;
  return { ...bereich, subs: bereich.subs.map(k => {
   if (!isOwn(k, bereich, wo)) return k;
   const mine = {}, both = {};
   Object.keys(k).sort().forEach(field => { (KATEGORIE_GETEILT.includes(field) ? both : mine)[field] = k[field]; });
   entries['geteilt:' + k.geteilt] = both;
   return mine;
  }) };
 }
 // Steht diese Freigabe wirklich hier? (Dieselbe Kennung zweimal in der Liste zählt nur beim ersten Mal.)
 const isOwn = (kategorie, bereich, wo) => !!kategorie.geteilt && wo['geteilt:' + kategorie.geteilt] === kategorie.geteilt
  && wo.at[kategorie.geteilt] === placeKey(bereich.id, kategorie.id);
 const placeKey = (bereichId, kategorieId) => bereichId + '|' + kategorieId;
 // Was gehört zu welcher Freigabe? { Schlüssel des Eintrags: Kennung }, dazu (nicht aufzählbar) at = { Kennung: Ort } der
 // geteilten Kategorien und cards = { Kennung: ID } der geteilten Themenkarten
 function places(state) {
  const wo = {}, at = {}, areas = {}, cards = {};
  Object.defineProperty(wo, 'at', { value: at });
  Object.defineProperty(wo, 'cards', { value: cards });
  for (const bereich of (state && Array.isArray(state.cats) ? state.cats : [])) {
   for (const k of (bereich && bereich.subs) || []) {
    if (!k.geteilt || at[k.geteilt]) continue;
    at[k.geteilt] = placeKey(bereich.id, k.id);
    areas[at[k.geteilt]] = k.geteilt;
    wo['geteilt:' + k.geteilt] = k.geteilt;
   }
  }
  const tasks = (state && state.tasks) || {};
  // Dieselbe Kennung an zwei Karten: Es zählt überall dieselbe, die mit der kleineren ID
  for (const [id, task] of Object.entries(tasks)) {
   if (task && task.kind === 'card' && task.geteilt && !at[task.geteilt] && !(cards[task.geteilt] <= id)) cards[task.geteilt] = id;
  }
  if (!Object.keys(at).length && !Object.keys(cards).length) return wo;
  for (const [id, task] of Object.entries(tasks)) {
   const card = task && (task.kind === 'card' ? task : tasks[task.in]);
   const teil = card && (card.geteilt && cards[card.geteilt] === card.id ? card.geteilt : areas[placeKey(card.cat, card.area)]);
   if (teil) wo['tasks:' + id] = teil;
  }
  for (const head of Array.isArray(state.colHeads) ? state.colHeads : []) {
   const teil = areas[placeKey(head.cat, head.area)];
   if (teil) wo['colHeads:' + head.id] = teil;
  }
  return wo;
 }
 // Gleicher Inhalt, immer gleiche Reihenfolge der Felder. Sonst sähe Gleiches auf zwei Geräten verschieden aus.
 function sorted(value) {
  if (Array.isArray(value)) return value.map(sorted);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.keys(value).sort().filter(key => value[key] !== undefined).map(key => [key, sorted(value[key])]));
 }

 /* ---------- Gruppen geteilter Einträge ---------- */
 // Zerlegt einen Eintrag in seine Gruppen: { i, e, o, p, l: [IDs der Punkte], 'l:<id>': Punkt }
 function parts(key, value) {
  if (!key.startsWith('tasks:')) {
   const { cat, area, ...rest } = value;
   return key.startsWith('colHeads:') ? { i: rest, p: { cat, area } } : { i: value };
  }
  const out = { i: {}, e: {}, o: {}, p: {} };
  for (const [field, part] of Object.entries(value)) {
   if (field === 'list' && isListWithIds(part)) {
    out.l = part.map(item => item.id);
    part.forEach(item => { out['l:' + item.id] = item; });
   } else out[GRUPPE_VON[field] || 'i'][field] = part;
  }
  return out;
 }
 function fromParts(split) {
  const value = { ...split.i, ...split.e, ...split.o, ...split.p };
  if (split.l) value.list = split.l.map(id => split['l:' + id]).filter(Boolean);
  return sorted(value);
 }
 const print = value => value === undefined ? '' : fingerprint(JSON.stringify(sorted(value)));
 // Merkt sich die Gruppen eines geteilten Eintrags. stampFor(Gruppe, alte Zeit) gibt die neue Zeit für Geändertes.
 function trackParts(key, value, stampFor) {
  const now = parts(key, value);
  const old = meta.gh[key] || {}, g = { ...meta.g[key] }, gh = {};
  for (const name of new Set([...Object.keys(now), ...Object.keys(old)])) {
   gh[name] = print(now[name]);
   if (gh[name] !== old[name]) g[name] = stampFor(name, g[name]);
  }
  meta.g[key] = g;
  meta.gh[key] = gh;
 }
 // Baut aus zwei Fassungen eines geteilten Eintrags eine: In jeder Gruppe gewinnt die neuere
 function mergeParts(key, a, b, oldest) {
  const pa = parts(key, a.v), pb = parts(key, b.v);
  // Ohne eigene Zeit: Ein Eintrag ganz ohne Gruppen gilt mit seiner einen Zeit für alles, sonst ist die Gruppe dort unbekannt
  const time = (rec, name) => rec.g ? (name in rec.g ? rec.g[name] : -Infinity) : rec.t;
  const out = {}, g = {};
  for (const name of new Set([...Object.keys(pa), ...Object.keys(pb), ...Object.keys(a.g || {}), ...Object.keys(b.g || {})])) {
   const ta = time(a, name), tb = time(b, name);
   const first = ta !== tb ? ta > tb : JSON.stringify(sorted(pa[name]) ?? null) >= JSON.stringify(sorted(pb[name]) ?? null);
   const part = (first ? pa : pb)[name];
   const t = Math.max(ta, tb);
   if (part !== undefined) out[name] = part;
   else if (name.startsWith('l:') && t < oldest) continue;  // Löschvermerk eines Punktes, lange her
   if (t > -Infinity) g[name] = t;
  }
  if (out.l || Object.keys(out).some(name => name.startsWith('l:'))) {
   // Punkte, die in der gewählten Reihenfolge fehlen (von der anderen Person ergänzt), hinten anhängen
   const order = [...(out.l || []), ...(pa.l || []), ...(pb.l || [])];
   out.l = [...new Set(order)].filter(id => out['l:' + id]);
  }
  return { t: Math.max(a.t, b.t), v: fromParts(out), g };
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
   else if (type === 'geteilt') continue;  // kommt unten zu seiner Kategorie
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
  state.cats = state.cats.map(bereich => (bereich.subs || []).some(k => entries['geteilt:' + k.geteilt])
   ? { ...bereich, subs: bereich.subs.map(k => k.geteilt ? { ...k, ...entries['geteilt:' + k.geteilt] } : k) } : bereich);
  state.cats.forEach(bereich => (bereich.subs || []).forEach(k => { if (k.geteilt && typeof k.name !== 'string') k.name = 'Geteilte Kategorie'; }));
  const { at } = places(state);
  // Gibt es die Freigabe in der Liste nicht mehr, steht die Karte unter „Ohne Bereich“
  const placed = item => {
   if (!item || item.cat !== SHARED_PLACE) return item;
   const [cat, area] = at[item.area] ? at[item.area].split('|') : [null, null];
   return { ...item, cat, area };
  };
  for (const [id, item] of Object.entries(state.tasks)) {
   if (!item || item.cat !== SHARED_PLACE) continue;
   const task = placed(item);
   if (task.kind !== 'card') {
    if (!state.tasks[task.in] && task.cat) {
     const card = cardFor(task, task.cat, task.area);
     task.in = card.id;
     state.tasks[card.id] = state.tasks[card.id] || card;
    }
    task.cat = task.area = null;
   }
   state.tasks[id] = task;
  }
  if (Array.isArray(state.colHeads)) state.colHeads = state.colHeads.map(placed);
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
  if (meta) ['g', 'gh', 'wo', 'ts'].forEach(name => { meta[name] = meta[name] || {}; });
  return meta;
 }
 function saveMeta() {
  try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (e) {}
 }
 const emptyMeta = () => ({ hash: {}, stamp: {}, tomb: {}, g: {}, gh: {}, wo: {}, ts: {} });
 const forgetParts = key => { ['g', 'gh', 'wo', 'ts'].forEach(name => { delete meta[name][key]; }); };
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
   forgetParts(key);
   changed = true;
  }
  for (const [key, value] of Object.entries(entries)) {
   const print = fingerprint(JSON.stringify(value));
   // Unbekanntes ohne Löschvermerk ist neu und bekommt in track die aktuelle Zeit
   if (meta.hash[key] === print || !(key in meta.hash || key in meta.tomb)) continue;
   meta.hash[key] = print;
   meta.stamp[key] = -1;
   if (meta.g[key]) trackParts(key, value, () => -1);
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
  const wo = places(state);
  if (!loadMeta()) {
   // Allererster Lauf: alles Bestehende gilt als „alt“ (Zeit 0). Wichtig fürs erste Verbinden.
   meta = emptyMeta();
   for (const [key, value] of Object.entries(entries)) { meta.hash[key] = fingerprint(JSON.stringify(value)); meta.stamp[key] = firstStamp; }
   trackShared(entries, wo, now, auto);
   saveMeta();
   return false;
  }
  // Eine ganze Freigabe ist verschwunden (verlassen, Kategorie gelöscht, Sicherung geladen): Das gilt nur für die eigene Liste.
  // Für die andere Person ist damit nichts gelöscht.
  const here = new Set(Object.values(wo));
  for (const teil of new Set(Object.values(meta.wo))) {
   if (here.has(teil)) continue;
   Object.keys(meta.wo).forEach(key => { if (meta.wo[key] === teil) forgetParts(key); });
  }
  let changed = trackShared(entries, wo, now, auto);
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
   delete meta.g[key];
   delete meta.gh[key];
   changed = true;
  }
  if (changed) saveMeta();
  return changed;
 }
 // Der Teil von track für geteilte Kategorien: Änderungszeiten je Gruppe. Läuft vor dem Rest, solange hash den alten Stand hat.
 function trackShared(entries, wo, now, auto) {
  let changed = false;
  // Neu dazugekommene Freigaben (gerade geteilt, beigetreten, mit „Rückgängig“ zurückgeholt): Alles darin gilt im gemeinsamen
  // Repo erst einmal als alt (-1). Liegt dort schon etwas, gewinnt das.
  const fresh = new Set(Object.values(wo).filter(teil => !Object.keys(meta.g).some(key => meta.wo[key] === teil)));
  for (const [key, teil] of Object.entries(wo)) {
   const before = JSON.stringify([meta.g[key], meta.gh[key], meta.wo[key]]);
   const known = key in meta.hash && !!meta.g[key];
   const gone = Math.max(meta.tomb[key] || 0, meta.ts[key] || 0);
   trackParts(key, entries[key], (name, old = 0) => name !== 'p' && fresh.has(teil) ? -1
    : Math.max(auto && known ? 0 : now, old + 1, gone + 1));
   meta.wo[key] = teil;
   if (key in entries) delete meta.ts[key];
   if (JSON.stringify([meta.g[key], meta.gh[key], meta.wo[key]]) !== before) changed = true;
  }
  // Liegt nicht mehr in einer Freigabe, ist aber noch da: wieder ein gewöhnlicher Eintrag mit einer Zeit
  for (const key of Object.keys(meta.g)) if (!wo[key] && key in entries) { forgetParts(key); changed = true; }
  return changed;
 }

 /* ---------- Stände für die Synchronisation ----------
   Ein „Stand“ ist { recs: { key: { t: Änderungszeit, v: Wert } }, tomb: { key: Löschzeit } }. */
 function docFrom(state) {
  track(state);
  const entries = split(state);
  const doc = { recs: {}, tomb: { ...meta.tomb } };
  for (const [key, value] of Object.entries(entries)) doc.recs[key] = meta.g[key] ? { t: meta.stamp[key] || 0, v: value, g: meta.g[key] } : { t: meta.stamp[key] || 0, v: value };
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
   if (ra && rb && (ra.g || rb.g)) rec = mergeParts(key, ra, rb, oldest);
   else if (ra && rb && ra.t !== rb.t) rec = ra.t > rb.t ? ra : rb;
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
   Object.keys(doc.recs).sort().map(k => [k, doc.recs[k].t, doc.recs[k].v, doc.recs[k].g ? sorted(doc.recs[k].g) : 0]),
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
 // Beim Teilen und Beenden bekommen To-Dos eine neue ID (neueIds in js/app/21-teilen.js). Die sind nicht verschwunden.
 function bigLoss(before, after) {
  const open = openTasks(before);
  const orte = ['', ...new Set(Object.entries(after.recs).map(([key, rec]) => key.startsWith('geteilt:') ? key.slice(8) : rec.v && rec.v.kind === 'card' && rec.v.geteilt).filter(Boolean))];
  const renamed = key => orte.some(ort => ('tasks:t' + fingerprint(key.slice(6) + '|' + ort)) in after.recs);
  const lost = open.filter(key => !(key in after.recs) && !renamed(key)).length;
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
  const old = loadMeta() || emptyMeta();
  meta = { ...emptyMeta(), tomb: { ...doc.tomb } };
  const parted = split(state);
  for (const [key, value] of Object.entries(parted)) {
   meta.hash[key] = fingerprint(JSON.stringify(value));
   // Ohne Eintrag: eine Karte, die join gerade angelegt hat
   meta.stamp[key] = doc.recs[key] ? doc.recs[key].t : (meta.tomb[key] || -1) + 1;
   delete meta.tomb[key];
  }
  const wo = places(state);
  const teile = new Set(Object.values(wo));
  for (const [key, teil] of Object.entries(wo)) adoptParts(key, parted[key], teil, doc.recs[key]);
  // Gelöschtes aus einer Freigabe, die es noch gibt: weiter merken, wohin es gehörte. Sonst erführe es das gemeinsame Repo nie.
  for (const key of Object.keys(meta.tomb)) {
   if (!teile.has(old.wo[key])) continue;
   meta.wo[key] = old.wo[key];
   if (key in old.ts) meta.ts[key] = old.ts[key];
  }
  saveMeta();
  return state;
 }
 // Merkt sich Gruppen und Zeiten eines geteilten Eintrags, wie sie im übernommenen Stand stehen
 function adoptParts(key, value, teil, rec) {
  const now = parts(key, value);
  meta.gh[key] = Object.fromEntries(Object.keys(now).map(name => [name, print(now[name])]));
  const t = rec ? rec.t : meta.stamp[key];
  meta.g[key] = rec && rec.g ? { ...rec.g } : Object.fromEntries(Object.keys(now).map(name => [name, t]));
  meta.wo[key] = teil;
 }

 /* ---------- Stände einer Freigabe (für js/teilen.js) ----------
   Ein Stand wie oben, aber nur mit dem, was zu einer Freigabe gehört, und ohne alles Private. */
 // Nur diese Freigabe, ohne Gruppe p. Ketten zu To-Dos außerhalb und der Ort in der eigenen Liste bleiben zu Hause.
 function sharedDoc(state, teil) {
  track(state);
  const entries = split(state), wo = places(state);
  const doc = { recs: {}, tomb: {} };
  for (const [key, value] of Object.entries(entries)) {
   if (wo[key] !== teil) continue;
   const { p, ...split } = parts(key, value);
   const { p: mine, ...g } = meta.g[key];
   if (split.o) split.o = { ...split.o };
   if (split.o && Array.isArray(split.o.needs)) split.o.needs = split.o.needs.filter(id => wo['tasks:' + id] === teil);
   if (split.o && wo.cards[teil]) KARTE_PRIVAT[value.kind === 'card' ? 'card' : 'todo'].forEach(field => { delete split.o[field]; });
   doc.recs[key] = { t: Math.max(...Object.values(g)), v: fromParts(split), g };
  }
  for (const [key, time] of Object.entries(meta.tomb)) if (meta.wo[key] === teil) doc.tomb[key] = meta.ts[key] || time;
  return doc;
 }
 // Übernimmt den Stand einer Freigabe in die Liste und gibt die neue Liste zurück. Alles andere bleibt unverändert.
 function adoptShared(doc, state, teil) {
  track(state);
  const next = JSON.parse(JSON.stringify(state));
  const wo = places(state);
  const root = wo.cards[teil];  // geteilte Themenkarte, sonst eine Kategorie
  const [cat, area] = root ? [] : wo.at[teil].split('|');
  const kategorie = !root && next.cats.find(b => b.id === cat).subs.find(k => k.id === area);
  const both = doc.recs['geteilt:' + teil];
  if (both && kategorie) {
   KATEGORIE_GETEILT.forEach(field => { delete kategorie[field]; });
   Object.assign(kategorie, both.v);
  }
  const heads = new Map((next.colHeads || []).map(head => [head.id, head]));
  const keys = new Set(Object.keys(doc.recs));
  // Fehlt einem To-Do seine Karte (eine Person löscht sie, die andere legt etwas darauf), bekommt es eine eigene. Die
  // Kennung folgt aus dem To-Do, damit alle Geräte dieselbe Karte anlegen.
  const lost = {};
  for (const key of keys) {
   const v = doc.recs[key].v;
   if (!root && key.startsWith('tasks:') && v.kind !== 'card' && !keys.has('tasks:' + v.in)) lost[v.id] = 'karte-' + v.id;
  }
  for (const key of keys) {
   const id = key.slice(key.indexOf(':') + 1);
   const { geteilt, mit, ...v } = doc.recs[key].v;
   if (key.startsWith('tasks:')) {
    if (root && v.kind === 'card' && id !== root) continue;  // eine Freigabe hat nur eine Karte
    const own = wo[key] === teil ? state.tasks[id] : null;
    const task = { ...v, ...(own ? parts(key, own).p : { today: false }) };
    if (root) {
     KARTE_PRIVAT[v.kind === 'card' ? 'card' : 'todo'].forEach(field => { if (own && own[field] !== undefined) task[field] = own[field]; else delete task[field]; });
     if (v.kind !== 'card') Object.assign(task, { in: root, backlog: !!state.tasks[root].backlog });
    }
    if (v.kind === 'card') Object.assign(task, root ? {} : { cat, area }); else if (!own) Object.assign(task, { cat: null, area: null });
    // Eigene Ketten zu To-Dos außerhalb der Freigabe bleiben
    if (own) task.needs = [...(v.needs || []), ...own.needs.filter(x => wo['tasks:' + x] !== teil && state.tasks[x])];
    if (lost[id]) {
     task.in = lost[id];
     if (!keys.has('tasks:' + task.in)) next.tasks[task.in] = cardFor(v, cat, area);
    }
    next.tasks[id] = sorted(task);
   } else if (key.startsWith('colHeads:')) heads.set(id, { ...v, cat, area });
  }
  for (const key of Object.keys(wo)) {
   if (wo[key] !== teil || keys.has(key)) continue;
   const id = key.slice(key.indexOf(':') + 1);
   if (id === root) continue;
   if (key.startsWith('tasks:')) delete next.tasks[id]; else if (key.startsWith('colHeads:')) heads.delete(id);
  }
  if (heads.size) next.colHeads = [...heads.values()]; else delete next.colHeads;

  // Gemerkten Stand nachziehen, damit track nichts davon für eine eigene Änderung hält
  const entries = split(next), nextWo = places(next);
  for (const [key, rec] of Object.entries(doc.recs)) {
   if (nextWo[key] !== teil) continue;
   const mine = meta.g[key] && meta.g[key].p;
   const now = parts(key, entries[key]);
   meta.gh[key] = Object.fromEntries(Object.keys(now).map(name => [name, print(now[name])]));
   meta.g[key] = { ...(rec.g || Object.fromEntries(Object.keys(now).map(name => [name, rec.t]))), ...(now.p ? { p: mine === undefined ? rec.t : mine } : {}) };
   const hash = fingerprint(JSON.stringify(entries[key]));
   // Im eigenen Repo muss es neuer sein als ein eigener Löschvermerk (z. B. nach dem Verlassen und Wiederbeitreten)
   meta.stamp[key] = Math.max(rec.t, meta.stamp[key] || 0, (meta.tomb[key] || -1) + 1, 0);
   meta.hash[key] = hash;
   meta.wo[key] = teil;
   delete meta.tomb[key];
   delete meta.ts[key];
  }
  for (const [key, time] of Object.entries(doc.tomb)) {
   const own = Math.max(time, meta.tomb[key] || 0, meta.stamp[key] || 0);  // auch jünger als das, was nur privat geändert war
   delete meta.hash[key];
   delete meta.stamp[key];
   forgetParts(key);
   meta.tomb[key] = own;
   meta.wo[key] = teil;
   if (own !== time) meta.ts[key] = time;
  }
  saveMeta();
  return next;
 }

 // In welcher Freigabe stand das To-Do (oder die Karte) beim letzten Speichern? '' = in keiner, undefined = es ist neu
 const sharedBefore = id => loadMeta() && ('tasks:' + id) in meta.hash ? meta.wo['tasks:' + id] || '' : undefined;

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
 // Die Liste, wie sie zuletzt gespeichert wurde (Text). Für „Abbrechen“ nach dem Herausziehen aus Geteiltem.
 const lastSaved = () => localStorage.getItem(STORAGE_KEY);
 const onChange = fn => listeners.push(fn);

 return { isTest, read, write, lastSaved, begin, onChange, docFrom, merge, keepAll, openTasks, bigLoss, sameDoc, mark, adopt, split, join, places, sharedDoc, adoptShared, sharedBefore, fingerprint,
  set onWriteError(fn) { onWriteError = fn; }, set onShrink(fn) { onShrink = fn; } };
})();
