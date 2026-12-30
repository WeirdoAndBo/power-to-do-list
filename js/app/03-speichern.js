// Meine Power-Liste, Teil 03: Laden, Speichern, Beispieldaten und das Umstellen alter Daten (migrate).
// Alle Teile teilen sich einen Namensraum; die Reihenfolge steht in index.html (siehe DEVELOPING.md).
/* ---------- Laden, Speichern, Beispieldaten ----------
   seed() liefert die Beispieldaten beim ersten Start (und für „Beispiel wiederherstellen“).
   Gleichzeitig ist es die beste Beschreibung des Datenmodells, siehe DEVELOPING.md. */
function seed() {
 const now = Date.now();
 // Ein To-Do: id, t (Titel), needs/soft (IDs der Vorher-To-Dos), done/doneAt, goal (ist ein Ziel),
 // cat/area (eigener Bereich/eigene Kategorie, sonst geerbt), prio (höher = weiter oben), created,
 // optional: today, todayBy (wer es nach „Heute“ mitgenommen hat), todayOrder (Reihenfolge in Heute), backlog
 const task = (id, title, extra = {}) => ({
  id, t: title, needs: [], soft: [], done: false, goal: false, cat: null, prio: 0, created: now, doneAt: null, ...extra
 });
 // Startzustand: nur je eine Beispielkarte in der ersten Kategorie jedes Bereichs.
 const list = [
  task('bsp1', 'Beispiel To-Do', { goal: true, cat: 'arbeit', area: 'verw' }),
  task('bsp2', 'Beispiel To-Do', { goal: true, cat: 'privat', area: 'hobso' })
 ];
 const tasks = {};
 list.forEach(t => { tasks[t.id] = t; });
 // Animationen aus, wenn das Gerät „Bewegung reduzieren“ eingestellt hat
 let anim = true;
 try { anim = !matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
 return {
  name: 'Meine Power-Liste',
  tasks,
  cats: [ // Bereiche, jeweils mit ihren Kategorien (subs)
   { id: 'arbeit', name: 'Arbeit', color: '#4b70b9',
     sammlung: true, subs: [newSammlung(), { id: 'verw', name: 'Verwaltung' }, { id: 'akq', name: 'Akquise & Marketing' }, { id: 'daily', name: 'Daily business' }] },
   { id: 'privat', name: 'Privat', color: '#8f6c35',
     sammlung: true, subs: [newSammlung(), { id: 'hobso', name: 'Hobby & Sozial' }, { id: 'alltag', name: 'Alltag & Lebensorga' }, { id: 'proj', name: 'Projekte' }] }
  ],
  openCat: 'arbeit',
  view: 'jetzt',
  machbar: true,
  inbox: [],
  anim,
  day: dayStart(),
  format: FORMAT
 };
}
/* „Sammlung“ = voreingestellte Kategorie in jedem Bereich zum schnellen Notieren, ohne Zeitnah und
   Backlog (kategorie.inbox). Hier landet, was woanders eingetragen wird (eingangOf). Deshalb lässt sie sich
   umbenennen und im Menü des Bereichs ein- und ausblenden (kategorie.hidden, setSammlungShown), aber nicht löschen.
   bereich.sammlung merkt sich, dass sie schon einmal angelegt wurde: Wer sie früher gelöscht hat, bekommt sie nicht
   ungefragt zurück, sondern über „Sammlung einblenden“. */
const newSammlung = () => ({ id: uid(), name: 'Sammlung', icon: 'inbox', inbox: true });
function addSammlung(bereich) {
 if (bereich.sammlung) return;
 bereich.subs.unshift(newSammlung());
 bereich.sammlung = true;
}
// Bringt gespeicherte oder importierte Daten auf das aktuelle Format.
// Daten ohne Formatnummer stammen aus dem Prototyp (= Format 1).
function migrate(data) {
 data.inbox = data.inbox || [];
 data.cats.forEach(bereich => { bereich.subs = bereich.subs || []; addSammlung(bereich); });
 // alte, helle Bereichsfarben auf die ruhigeren umstellen
 data.cats.forEach(bereich => { const c = String(bereich.color || '').toLowerCase(); if (OLD_COLORS[c]) bereich.color = OLD_COLORS[c]; });
 if (data.openCat === undefined) data.openCat = data.cats[0] ? data.cats[0].id : null;
 // Alte Daten ohne machbar: view 'jetzt' heißt, der Filter „Nur Startklares“ ist an.
 if (typeof data.machbar !== 'boolean') data.machbar = data.view === 'jetzt';
 Object.values(data.tasks).forEach(task => {
  task.needs = task.needs || [];
  task.soft = task.soft || [];
 });
 // Format 2: Karten. Alte Haupt-To-Dos mit Unter-To-Dos werden zu Karten ohne Kopf (adoptLoose).
 // Die Hilfsfunktionen arbeiten mit `state`, deshalb kurz auf die neuen Daten umstellen.
 const current = state;
 state = data;
 try { normalizeCards(); } finally { state = current; }
 data.format = FORMAT;
 return data;
}
// Liest die Liste aus dem Speicher (js/store.js). Gibt es keine (oder ist sie kaputt): Beispieldaten.
function load() {
 try {
  const data = PowerStore.read();
  if (data && data.tasks && data.cats) {
   const older = (data.format || 1) < FORMAT;
   const migrated = migrate(data);
   // Umgestellte Daten gleich so speichern (Karten), damit sie nicht bei jedem Start neu umgebaut werden
   if (older) PowerStore.write(migrated, true);
   return migrated;
  }
 } catch (e) {}
 const fresh = migrate(seed());
 PowerStore.begin(fresh); // eine unlesbare Liste aufheben, und nichts davon gilt als gelöscht
 return fresh;
}
// Regel „Wird ein To-Do geplant, kommt alles mit, was davor erledigt werden muss“ gilt auch, wenn
// das Davor erst nachträglich dazukommt (davor eingefügt, hingezogen, verknüpft, auf einem anderen Gerät ergänzt).
// Dafür merkt sich die App bei jedem Speichern, was vor jedem geplanten To-Do steht (beforeBaseline). Was seitdem
// neu davor steht und noch nicht geplant ist, wird an denselben Tag mitgeplant. Was schon vorher davor stand und
// bewusst nicht geplant ist, bleibt so.
let beforeBaseline = new Map();
function plannedBeforeSets() {
 const sets = new Map();
 allTasks().forEach(task => { if (task.today && !task.done) sets.set(task.id, taskAndAllBefore(task.id)); });
 return sets;
}
const resetBeforeBaseline = () => { beforeBaseline = plannedBeforeSets(); };
function planNewBefore() {
 beforeBaseline.forEach((oldSet, id) => {
  const task = getTask(id);
  if (!task || isCard(task) || !task.today || task.done) return;
  // Mitgenommenes hängt am selben, der es mitgenommen hat (so geht es beim Ausschalten mit raus)
  const by = task.todayBy && getTask(task.todayBy) && !isCard(getTask(task.todayBy)) ? task.todayBy : task.id;
  taskAndAllBefore(id).forEach(otherId => {
   if (oldSet.has(otherId)) return;
   const other = getTask(otherId);
   if (!other || isCard(other) || other.done || other.today) return;
   Object.assign(other, { today: true, todayBy: by, todayDay: task.todayDay || null, todayOrder: nextTodayOrder(), backlog: false });
   if (cardOf(other)) cardOf(other).backlog = false;
  });
 });
 resetBeforeBaseline();
}
// Speichert die Liste (js/store.js). Der Speicher merkt sich dabei auch, was sich geändert hat,
// damit die Synchronisation es auf andere Geräte bringen kann.
// auto = true: Die App hat es von selbst geändert (Tageswechsel, nach einem Abgleich). Dann gewinnt beim Abgleich,
// was auf einem anderen Gerät von Hand geändert wurde.
function save(auto = false) {
 normalizeCards();
 planNewBefore();
 if (!auto) ordneGeteiltes();
 PowerStore.write(state, auto);
 syncShortcuts();
}
// Momentaufnahme des Zustands als Text, für „Rückgängig“
const snapshot = () => JSON.stringify(state);
