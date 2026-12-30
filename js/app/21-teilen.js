// Meine Power-Liste, Teil 21: Geteilte Kategorien in der Liste.
// Alle Teile teilen sich einen Namensraum; die Reihenfolge steht in index.html (siehe DEVELOPING.md).
/* ---------- Geteilte Kategorien ----------
   kategorie.geteilt = Kennung der Freigabe, kategorie.mit = ID der Verbindung (state.verbindungen). Der Abgleich steht in
   js/teilen.js, welche Angaben geteilt werden in js/store.js (GRUPPEN).

   Neue IDs: Kommt ein To-Do in eine geteilte Kategorie hinein oder aus ihr heraus, bekommt es eine neue ID. Für den Abgleich
   ist es dann am alten Ort gelöscht und am neuen Ort neu. Mit derselben ID würde das Löschen im gemeinsamen Repo auch das
   To-Do treffen, das jetzt privat ist. Die neue ID folgt aus der alten, damit zwei eigene Geräte dieselbe vergeben. */
// Alte ID → neue ID, solange die App offen ist. Wer sich noch die alte gemerkt hat, findet das To-Do trotzdem (getTask in 04).
const umbenannt = new Map();
function neueIds(ids, ort = '') {
 const map = new Map();
 ids.forEach(id => {
  const task = state.tasks[id];
  if (!task) return;
  let next = 't' + PowerStore.fingerprint(id + '|' + ort);
  while (state.tasks[next]) next = 't' + PowerStore.fingerprint(next);
  map.set(id, next);
  umbenannt.set(id, next);
  delete state.tasks[id];
  task.id = next;
  state.tasks[next] = task;
 });
 if (!map.size) return;
 const neu = id => map.get(id) || id;
 Object.values(state.tasks).forEach(task => {
  if (task.needs) task.needs = task.needs.map(neu);
  if (task.soft) task.soft = task.soft.map(neu);
  ['in', 'todayBy', 'vor'].forEach(field => { if (map.has(task[field])) task[field] = neu(task[field]); });
 });
 (state.inbox || []).forEach(item => { if (map.has(item.ctx)) item.ctx = neu(item.ctx); });
}
// Läuft bei jedem Speichern von Hand (save in 03): vergibt neue IDs, wo sich die Freigabe geändert hat
function ordneGeteiltes() {
 const seen = new Set();
 let any = false;
 state.cats.forEach(bereich => (bereich.subs || []).forEach((k, i) => {
  if (!k.geteilt) return;
  any = true;
  // Die Sammlung lässt sich nicht teilen, und eine Freigabe steht nur einmal in der Liste (Rest ist z. B. eine Kopie)
  if (k.inbox || seen.has(k.geteilt)) { delete k.geteilt; delete k.mit; return; }
  seen.add(k.geteilt);
  // Karten ohne gültige Kategorie zeigt die App in der ersten. Ist die geteilt, gehören sie auch wirklich hinein.
  if (bereich.subs.findIndex(x => !x.inbox) !== i) return;
  [...allCards(), ...(state.colHeads || [])].forEach(card => { if (card.cat === bereich.id && !bereich.subs.some(x => x.id === card.area)) card.area = k.id; });
 }));
 if (!any && !allTasks().some(t => PowerStore.sharedBefore(t.id))) return;
 const wo = PowerStore.places(state);
 const moved = new Map();
 Object.keys(state.tasks).forEach(id => {
  const before = PowerStore.sharedBefore(id), now = wo['tasks:' + id] || '';
  if (before === undefined || before === now) return;
  moved.set(now, [...(moved.get(now) || []), id]);
 });
 moved.forEach((ids, ort) => neueIds(ids, ort));
 if (moved.size) resetBeforeBaseline();
}
/* „Sicherung laden“, „Beispiel wiederherstellen“ und „Ganze Liste ersetzen“ lassen Geteiltes unberührt: Es bleibt, wie es
   gerade ist, und was in den neuen Daten an seiner Stelle steht, fällt weg. Sonst würde eine alte Sicherung auch die Liste
   der anderen Person ersetzen. Gibt die ergänzten Daten zurück. */
function mitGeteiltem(data) {
 const wo = PowerStore.places(state);
 const teile = new Set(Object.values(wo));
 delete data.verbindungen;
 if (state.verbindungen) data.verbindungen = state.verbindungen;
 const alt = PowerStore.places(data);
 Object.keys(data.tasks).forEach(id => { if (teile.has(alt['tasks:' + id]) || wo['tasks:' + id]) delete data.tasks[id]; });
 if (data.colHeads) data.colHeads = data.colHeads.filter(h => !teile.has(alt['colHeads:' + h.id]) && !wo['colHeads:' + h.id]);
 data.cats.forEach(bereich => {
  bereich.subs = (bereich.subs || []).filter(k => !teile.has(k.geteilt));
  bereich.subs.forEach(k => { delete k.geteilt; delete k.mit; });  // Freigabe, die es hier nicht mehr gibt
 });
 const copy = value => JSON.parse(JSON.stringify(value));
 state.cats.forEach(bereich => (bereich.subs || []).forEach((k, i) => {
  if (!k.geteilt || wo.at[k.geteilt] !== bereich.id + '|' + k.id) return;
  let ziel = data.cats.find(b => b.id === bereich.id);
  if (!ziel) {
   ziel = { ...copy(bereich), subs: copy(bereich.subs.filter(x => x.inbox)) };
   data.cats.push(ziel);
  }
  ziel.subs.splice(i, 0, copy(k));
 }));
 Object.keys(state.tasks).forEach(id => { if (wo['tasks:' + id]) data.tasks[id] = copy(state.tasks[id]); });
 const heads = (state.colHeads || []).filter(h => wo['colHeads:' + h.id]);
 if (heads.length) data.colHeads = [...(data.colHeads || []), ...copy(heads)];
 return data;
}
// Für Dateien und die Zwischenablage: ohne die Zugänge zu gemeinsamen Repos
function ohneZugaenge(data) {
 const { verbindungen, ...rest } = data;
 return rest;
}
// Die Kategorien gehören ab jetzt nur noch zur eigenen Liste. Bei der anderen Person ändert sich dadurch nichts.
function loeseFreigaben(teile) {
 state.cats.forEach(bereich => (bereich.subs || []).forEach(k => { if (teile.includes(k.geteilt)) { delete k.geteilt; delete k.mit; } }));
 undoSnapshot = null;
 save();
 renderInBackground();
}
