// Meine Power-Liste, Teil 04: Datenlogik: wer gehört zu wem, Karten und Ketten, und wo (Bereich, Kategorie) ein To-Do steht.
// Alle Teile teilen sich einen Namensraum; die Reihenfolge steht in index.html (siehe DEVELOPING.md).
/* ---------- Datenlogik: wer gehört zu wem ----------
   Die To-Dos bilden ein Netz: needs = geht ohne das nicht (sperrt), soft = hilft nur.
   Ein Vorher-To-Do kann zu mehreren To-Dos gehören. „Eltern“ eines To-Dos sind die To-Dos,
   vor denen es erledigt werden soll. */
const getTask = id => state.tasks[id] || state.tasks[umbenannt.get(id)];  // umbenannt: siehe 21
const getBereich = id => state.cats.find(bereich => bereich.id === id);
// In state.tasks liegen auch die Karten (kind: 'card'). allTasks() sind nur die To-Dos.
const isCard = task => !!task && task.kind === 'card';
const allTasks = () => Object.values(state.tasks).filter(t => !isCard(t));
const allCards = () => Object.values(state.tasks).filter(isCard);
/* Bibliothek: eine Kategorie (kategorie.bibliothek) oder Themenkarte (card.bibliothek) mit Infos zum Nachschlagen. Was darin
   liegt, ist kein To-Do: kein Abhak-Kreis, nicht im Tagesplan, keine Ketten, zählt nirgends mit. Nur die Punkte einer Liste
   lassen sich auch hier ab- bzw. anhaken, die Liste selbst nicht. Wiederholung, Datum und
   Verbindungen ruhen nur (isRepeating, hasDue, openNeeds) und gelten wieder, sobald es woanders liegt. Die Sammlung kann
   keine Bibliothek sein, dort landet Neues. */
const isBibKategorie = kategorie => !!(kategorie && kategorie.bibliothek && !kategorie.inbox);
const inBibKategorie = card => isBibKategorie((getBereich(card.cat)?.subs || []).find(k => k.id === card.area));
function inBibliothek(task) {
 const card = cardOf(task);
 return !!card && ((!!card.bibliothek && isTheme(card)) || inBibKategorie(card));
}
/* Sortierung in der Bibliothek (Feld sortierung: 'az' oder 'za', fehlt = von Hand) an einer Bibliotheks-Kategorie (ihre
   Karten), einer Bibliothekskarte (ihre Einträge) oder einer Liste, die in einer Bibliothek liegt (ihre Punkte). Sortiert
   wird nur die Anzeige. Die Reihenfolge von Hand (prio, ord, task.list) bleibt gespeichert und gilt wieder, sobald man
   zurückstellt oder das Ding keine Bibliothek mehr ist. Zwischenüberschriften bleiben stehen, sortiert wird darunter. */
const columnSort = place => {
 const kategorie = place && (getBereich(place.cat)?.subs || []).find(k => k.id === place.area);
 return isBibKategorie(kategorie) && kategorie.sortierung || '';
};
const sortOf = item => item && (isCard(item) ? isTheme(item) : isList(item)) && inBibliothek(item) && item.sortierung || '';
// Deutsch: Ä steht bei A, Groß und Klein zählen nicht, „Band 2“ kommt vor „Band 10“
const NAME_ORDER = new Intl.Collator('de', { numeric: true });
const compareNames = (mode, a, b) => mode === 'za' ? NAME_ORDER.compare(b, a) : NAME_ORDER.compare(a, b);
// Teilt items an den Überschriften und ordnet jeden Abschnitt mit compare(a, b)
function orderSections(items, isHeading, compare) {
 const result = [];
 let section = [];
 const flush = () => { result.push(...section.sort(compare)); section = []; };
 items.forEach(item => { if (isHeading(item)) { flush(); result.push(item); } else section.push(item); });
 flush();
 return result;
}
// rank: was höher steht, kommt vor dem Alphabet (wichtige Karten)
function sortByName(items, mode, nameOf, isHeading = () => false, rank = () => 0) {
 if (!mode) return items;
 const keys = new Map(items.map(item => [item, isHeading(item) ? null : { name: nameOf(item), rank: rank(item) }]));
 return orderSections(items, isHeading, (a, b) => keys.get(b).rank - keys.get(a).rank || compareNames(mode, keys.get(a).name, keys.get(b).name));
}
// Etwas wurde in einer sortierten Anzeige gezogen: Übernommen wird nur, in welchem Abschnitt es jetzt steht. Darin gilt
// weiter die Reihenfolge von Hand (manual = alles in dieser Reihenfolge), Neues kommt ans Ende.
function keepManualOrder(shown, manual, isHeading) {
 const place = item => { const i = manual.indexOf(item); return i < 0 ? manual.length : i; };
 return orderSections(shown, isHeading, (a, b) => place(a) - place(b));
}
// Name, nach dem eine Karte in ihrer Spalte sortiert wird: Kopf, sonst ihr erster Eintrag
const cardSortName = card => shownTitle(hasHead(card) ? card : openTodosOf(card)[0] || todosOf(card)[0] || card) || '';
// Einträge einer Karte in der Reihenfolge der Anzeige
const shownTodosOf = card => sortByName(todosOf(card), sortOf(card), shownTitle);
// Noch offene „geht sonst nicht“-Vorher-To-Dos (IDs). Leer = das To-Do ist machbar.
const isOpen = id => getTask(id) && !getTask(id).done;
const openNeeds = task => inBibliothek(task) ? [] : task.needs.filter(id => isOpen(id) && !inBibliothek(getTask(id)));
// Machbar von Hand (optionales Feld task.ready, im ⋯ eines To-Dos): 'yes' = direkt machbar, auch wenn es
// noch auf etwas wartet; 'no' = noch nicht machbar, auch ohne Abhängigkeit; fehlt = automatisch (nach den Linien und
// dem Freischaltdatum).
// Gilt nur fürs Ausgrauen, „Nur Startklares“ und den Tagesplan. Die Linien (openNeeds) bleiben, wie sie sind.
const isWaiting = task => !task.done && !inBibliothek(task) && (task.ready === 'no' || (task.ready !== 'yes' && (openNeeds(task).length > 0 || isLocked(task))));
/* Freischaltdatum (task.sperreBis, eingestellt unter „Freischaltung und Abhängigkeit“): 'JJJJ-MM-TT' = frei ab Beginn dieses
   Tages (dayShiftHours), 'JJJJ-MM-TTTHH:MM' = frei ab dieser Uhrzeit. Bis dahin wartet das To-Do wie eines, vor dem noch etwas
   offen ist (isWaiting), und lässt sich nicht abhaken (toggleDone). Danach ist es ein normales To-Do. Es hat nichts mit „Getimt“
   (task.due) zu tun: Das plant ein To-Do für einen Tag ein, sperrt es aber nicht. Beides zusammen geht. */
const LOCK_PATTERN = /^(\d{4}-\d{2}-\d{2})(?:T(\d{2}):(\d{2}))?$/;
// Zeitpunkt, ab dem es frei ist (Millisekunden, 0 = kein Freischaltdatum)
function unlockAt(task) {
 const [, day, hours, minutes] = LOCK_PATTERN.exec(task.sperreBis || '') || [];
 return day ? dateOfKey(day).setHours(hours === undefined ? dayShiftHours() : Number(hours), Number(minutes || 0), 0, 0) : 0;
}
const beforeUnlock = task => unlockAt(task) > Date.now();
// Gerade gesperrt? Von Hand startklar gestellt (Auge) hebt die Sperre auf.
const isLocked = task => !task.done && task.ready !== 'yes' && beforeUnlock(task) && !inBibliothek(task);
// „ab Fr 2.1.“, „ab morgen, 14:00 Uhr“
function unlockText(value) {
 const [day, time] = value.split('T');
 return `ab ${dueText(day).replace(/^(Heute|Morgen)$/, word => word.toLowerCase())}${time ? `, ${time} Uhr` : ''}`;
}
// Neues Freischaltdatum (null = keins). Was mit dem Auge von Hand eingestellt war, gilt dann nicht mehr.
function setLock(task, value) {
 if ((beforeUnlock(task) ? task.sperreBis : null) === value) return;
 if (value) task.sperreBis = value; else delete task.sperreBis;
 delete task.ready;
}
// Alle To-Dos, vor denen id kommt (needs und soft)
const parentsOf = id => allTasks().filter(parent => parent.needs.includes(id) || parent.soft.includes(id));

// Alle Ziele, zu denen ein To-Do gehört, auch über mehrere Ebenen
function goalsOf(id) {
 const goals = [];
 const seen = new Set();
 const toVisit = [id];
 while (toVisit.length) {
  const current = toVisit.pop();
  if (seen.has(current) || !getTask(current)) continue;
  seen.add(current);
  if (getTask(current).goal && current !== id) goals.push(getTask(current));
  parentsOf(current).forEach(parent => toVisit.push(parent.id));
 }
 return goals;
}
// Das To-Do selbst plus alle seine Vorher-To-Dos, alle Ebenen (als Set von IDs)
function taskAndAllBefore(id) {
 const seen = new Set();
 const toVisit = [id];
 while (toVisit.length) {
  const current = toVisit.pop();
  if (seen.has(current) || !getTask(current)) continue;
  seen.add(current);
  toVisit.push(...getTask(current).needs, ...getTask(current).soft);
 }
 return seen;
}
// Welche To-Dos als Vorher-To-Do verknüpft werden dürfen, ohne dass ein Kreis entsteht
function canPrecede(parentId) {
 const parent = getTask(parentId);
 return allTasks().filter(t => !t.done && t.id !== parentId && !inBibliothek(t) && !taskAndAllBefore(t.id).has(parentId)
  && !parent.needs.includes(t.id) && !parent.soft.includes(t.id));
}
// Macht task zum Vorher-To-Do von parent. task rutscht dabei in der Sortierung über parent.
function linkBefore(parent, task) {
 parent.needs.push(task.id);
 task.prio = Math.max(task.prio, parent.prio + 1);
}
// Legt ein neues To-Do an und gibt es zurück (speichert noch nicht)
function createTask(title, extra = {}) {
 const task = {
  id: uid(), t: title, needs: [], soft: [], done: false, goal: false, cat: null, prio: 0,
  created: Date.now(), doneAt: null, ...extra
 };
 // Neu in „Heute“ angelegt = für den Standardtag des Planungszeitraums (bei „Morgen“ also für morgen)
 if (task.today && !task.todayDay) task.todayDay = planDefaultDay();
 state.tasks[task.id] = ensureList(task);
 return task;
}
/* Listen. Beginnt der Text eines To-Dos mit „Liste:“, hat es eine einfache Abhak-Liste (task.list,
   Einträge {id, t, done}). Die Einträge sind keine eigenen To-Dos. Nimmt man „Liste:“ wieder weg, ist die Liste
   ausgeblendet, aber nicht gelöscht; mit „Liste:“ ist sie wieder da. */
const LIST_PATTERN = /^\s*liste\s*:\s*/i;
const isList = task => !!task && LIST_PATTERN.test(task.t);
const shownTitle = task => isList(task) ? task.t.replace(LIST_PATTERN, '') || 'Liste' : task.t;
function ensureList(task) {
 if (isList(task) && !Array.isArray(task.list)) task.list = [];
 return task;
}
/* Listenart (task.listMode, im Overlay unter „Listenart“). Fehlt das Feld, ist es eine Abhakliste: Abgehaktes wird
   durchgestrichen und rutscht ans Ende (des Abschnitts). 'pick' = Anhakliste: Die Punkte sind eine Sammlung, aus der man
   welche anhakt (item.done = angehakt). Angehakte stehen fett oben (im Abschnitt); hakt man sie wieder ab, stehen sie
   wieder an ihrem Platz in der Sammlung. Die Reihenfolge in task.list ist immer die der Sammlung, angezeigt wird
   sie mit listShownOrder. task.listTop = 'all' (beide Listenarten): Angehaktes steht gesammelt ganz oben in der Liste
   bzw. Abgehaktes gesammelt ganz unten, statt oben bzw. unten im eigenen Abschnitt (Standard, Feld fehlt).
   Zwischenüberschrift: Punkt, dessen Text mit „---“ beginnt. Ohne Kästchen, zählt nicht mit (Fortschrittsring,
   Kopieren), teilt die Liste in Abschnitte und lässt sich ziehen wie jeder Punkt. */
const isPickList = task => !!task && task.listMode === 'pick';
const listGathered = task => !!task && task.listTop === 'all';
const HEADING_PATTERN = /^\s*-{3,}\s*/;
const isListHeading = item => !!item && HEADING_PATTERN.test(item.t || '');
const headingText = item => (item.t || '').replace(HEADING_PATTERN, '');
// Punkte ohne Zwischenüberschriften
const listPoints = task => (task && task.list || []).filter(item => !isListHeading(item));
// Teilt Punkte in Abschnitte: [[Punkte vor der ersten Überschrift], Überschrift, [Punkte], Überschrift, …]
function listSections(items, onSection, onHeading) {
 let section = [];
 items.forEach(item => {
  if (isListHeading(item)) { onSection(section); section = []; onHeading(item); } else section.push(item);
 });
 onSection(section);
}
// Reihenfolge der Anzeige: in jedem Abschnitt Abhakliste offene oben, Anhakliste angehakte oben, sonst wie
// gespeichert bzw. alphabetisch (sortOf)
function listShownOrder(task) {
 const pick = isPickList(task);
 const byName = items => sortByName(items, sortOf(task), item => item.t, isListHeading);
 const list = byName(task.list || []);
 if (listGathered(task)) {
  const checked = byName(list.filter(item => item.done && !isListHeading(item)));
  const rest = list.filter(item => !checked.includes(item));
  return pick ? [...checked, ...rest] : [...rest, ...checked];
 }
 const shown = [];
 listSections(list, section => {
  const top = section.filter(item => pick ? item.done : !item.done);
  shown.push(...top, ...section.filter(item => !top.includes(item)));
 }, heading => shown.push(heading));
 return shown;
}
/* Neue gespeicherte Reihenfolge aus der angezeigten (ids, z. B. nach dem Ziehen). Abhakliste: genau so
   (außer mit Abgehaktem gesammelt ganz unten, siehe unten).
   Anhakliste: Die nicht angehakten Punkte und die Überschriften nehmen die neue Reihenfolge an. Angehakte
   bleiben in dem Abschnitt, in dem sie angezeigt werden, und dort an ihrem alten Platz in der Sammlung
   (hinter demselben nicht angehakten Punkt wie vorher), damit sie beim Abhaken dorthin zurückrutschen.
   Steht An- bzw. Abgehaktes gesammelt ganz oben bzw. unten (listGathered, beide Listenarten), gehört es zu keinem
   Abschnitt: Es bleibt hinter demselben offenen Punkt bzw. derselben Überschrift wie vorher. */
function listOrderFromShown(task, ids) {
 const old = task.list || [];
 const byId = new Map(old.map(item => [item.id, item]));
 const shown = ids.map(id => byId.get(id)).filter(Boolean);
 const all = [...shown, ...old.filter(item => !shown.includes(item))];
 const isPicked = item => item.done && !isListHeading(item);
 if (listGathered(task)) {
  const merged = all.filter(item => !isPicked(item));
  all.filter(isPicked).forEach(item => {
   let at = 0;
   for (let k = old.indexOf(item) - 1; k >= 0; k--) {
    if (!isPicked(old[k]) && merged.includes(old[k])) { at = merged.indexOf(old[k]) + 1; break; }
   }
   while (at < merged.length && isPicked(merged[at])) at++;
   merged.splice(at, 0, item);
  });
  return merged;
 }
 if (!isPickList(task)) return all;
 const result = [];
 listSections(all, section => {
  const merged = section.filter(item => !item.done);
  section.filter(item => item.done).forEach(item => {
   let at = 0;
   for (let k = old.indexOf(item) - 1; k >= 0; k--) {
    const before = old[k];
    if (isListHeading(before)) break;
    if (!before.done && merged.includes(before)) { at = merged.indexOf(before) + 1; break; }
   }
   while (at < merged.length && merged[at].done) at++;
   merged.splice(at, 0, item);
  });
  result.push(...merged);
 }, heading => result.push(heading));
 return result;
}
// Sortierung: höhere prio zuerst, sonst das ältere zuerst
const byPrio = (a, b) => b.prio - a.prio || a.created - b.created;
// Hat eine Karte ein wichtiges offenes To-Do? oder ist die ganze Karte wichtig (card.important)?
const hasImportant = card => !!(card && card.important && !card.done) || openTodosOf(card).some(t => t.important);
const byImportantThenPrio = (a, b) => hasImportant(b) - hasImportant(a) || byPrio(a, b);

/* ---------- Karten und Ketten ----------
   Eine Karte (kind: 'card') liegt wie ein To-Do in state.tasks, damit Speichern, Sicherung und Abgleich sie wie
   jedes andere Ding behandeln. Felder der Karte: id, kind, t (Titel des Kopfs, '' = kein Kopf), cat/area (Ort),
   backlog, prio (Reihenfolge in der Spalte), created, done/doneAt (nur mit Kopf: Kopf abgehakt), needs/soft (leer).
   Ein To-Do auf einer Karte: in = ID der Karte, ord = Platz auf der Karte (0 = ganz oben, das Erste zuerst).
   Kette: Hat ein To-Do das To-Do direkt darüber in needs, hängt es daran (Linie zwischen den Häkchen) und ist
   ausgegraut, bis das darüber erledigt ist. Weitere needs = „Erst freischalten nach …“ (Stift), ohne Linie.
   „Parallel“ = hängt an nichts. */
const byOrd = (a, b) => (a.ord ?? 0) - (b.ord ?? 0) || a.created - b.created;
// Karte eines To-Dos (bei einer Karte: sie selbst). null = gehört (noch) zu keiner Karte.
function cardOf(task) {
 if (!task) return null;
 if (isCard(task)) return task;
 const card = getTask(task.in);
 return isCard(card) ? card : null;
}
const todosOf = card => card ? allTasks().filter(t => t.in === card.id).sort(byOrd) : [];
const openTodosOf = card => todosOf(card).filter(t => !t.done);
const hasHead = card => !!(card && typeof card.t === 'string' && card.t.trim());
// Themenkarte = Karte mit Kopf. Mehrere To-Dos auf einer Karte (Kette oder parallel) machen noch keine: Den Kopf schaltet
// man selbst ein, in den Einstellungen ihrer To-Dos (headOn, nur solange er fehlt), und am Kopf wieder aus (headOff).
const isTheme = card => !!(card && (card.theme || hasHead(card)));
// Karte, deren To-Dos zusammenbleiben: Themenkarte oder Karte ohne Kopf mit mehreren To-Dos (card.mehrere, setzt normalizeCards)
const staysTogether = card => isTheme(card) || !!card.mehrere;
// Lesbarer Name einer Karte: Kopf, sonst das erste offene To-Do
const cardLabel = card => hasHead(card) ? card.t : ((openTodosOf(card)[0] || todosOf(card)[0] || {}).t || 'Karte');
function newCard(extra = {}) {
 const card = { id: uid(), kind: 'card', t: '', needs: [], soft: [], done: false, doneAt: null, goal: false,
  cat: null, area: null, backlog: false, prio: 0, created: Date.now(), ...extra };
 state.tasks[card.id] = card;
 return card;
}
/* Verzweigung und Zusammenführung. Mehrere To-Dos derselben Karte können auf dasselbe To-Do warten (Verzweigung: nach
   „Umzugstermin finden“ gehen „Leuten Bescheid sagen“ und „Auto mieten“ nebeneinander), und ein To-Do kann auf mehrere
   warten, die nicht aufeinander aufbauen (Zusammenführung: „Bewerbung abschicken“ nach „Lebenslauf schreiben“ und
   „Bewerbungsfoto machen“). Beides lässt sich verbinden und ineinander schachteln, jeder Zweig kann eine Kette sein.
   Die Zweige stehen untereinander zwischen dem To-Do davor und dem danach, jeder Zweig am Stück (treeifyCard).
   chainPreds = alle To-Dos derselben Karte, auf die task wartet (stehen darüber), von oben nach unten. */
function chainPreds(task) {
 const card = cardOf(task);
 if (!card || isCard(task)) return [];
 return [...new Set(task.needs)].map(getTask).filter(t => t && t.in === card.id && byOrd(t, task) < 0).sort(byOrd);
}
// Das To-Do direkt darüber, an dem task hängt (bei einer Zusammenführung das Ende des untersten Zweigs)
const chainPrev = task => chainPreds(task).at(-1) || null;
// Alle To-Dos derselben Karte, die auf task warten (stehen darunter), von oben nach unten
function chainNexts(task) {
 const card = cardOf(task);
 if (!card || isCard(task)) return [];
 return todosOf(card).filter(t => byOrd(t, task) > 0 && t.needs.includes(task.id));
}
// Das To-Do am Ende der Kette, in der task steht. Laufen von task aus mehrere Zweige auseinander und nicht wieder
// zusammen, gibt es kein gemeinsames Ende: dann task selbst.
function chainEnd(task) {
 const ends = [];
 const seen = new Set([task]);
 const visit = t => {
  const next = chainNexts(t).filter(n => !n.done);
  if (!next.length) ends.push(t);
  next.forEach(n => { if (!seen.has(n)) { seen.add(n); visit(n); } });
 };
 visit(task);
 return ends.length === 1 ? ends[0] : task;
}
// Alle offenen To-Dos einer Karte, die (über beliebig viele Schritte, nach oben und unten) mit task verbunden sind,
// samt task selbst, von oben nach unten
function chainGroup(task) {
 const card = cardOf(task);
 const open = card ? openTodosOf(card) : [];
 const seen = new Set([task]);
 for (const t of seen) open.forEach(o => { if (o.needs.includes(t.id) || (!t.done && t.needs.includes(o.id))) seen.add(o); });
 return [...seen].sort(byOrd);
}
/* Ordnet Einträge, von denen manche auf andere warten, zu Reihen und Zweigen. Für die Reihenfolge auf der Karte
   (treeifyCard) und zum Zeichnen (rowTree). items = Einträge von oben nach unten, needsOf(item) = worauf er wartet.
   Ergebnis: { item } = ein Eintrag, { ser: […] } = nacheinander (alles in einem Teil wartet auf alles im Teil davor),
   { par: […] } = nebeneinander (unabhängige Teile). Lässt sich ein Stück so nicht ausdrücken (A und B warten auf X, B
   außerdem auf Y), kommt { knot: […] } mit diesen Einträgen zurück, dann muss der Aufrufer die Verbindungen ändern.
   Unabhängige Teile stehen in der Reihenfolge ihres obersten Eintrags, mit byLast in der ihres untersten. */
function orderTree(items, needsOf, byLast = false) {
 const before = new Map();
 const allBefore = item => {
  if (!before.has(item)) {
   const set = new Set();
   before.set(item, set);
   needsOf(item).forEach(n => { set.add(n); allBefore(n).forEach(x => set.add(x)); });
  }
  return before.get(item);
 };
 items.forEach(allBefore);
 const linked = (a, b) => before.get(a).has(b) || before.get(b).has(a);
 // Teilt list in Gruppen, die über test zusammenhängen, in der Reihenfolge ihres obersten Eintrags
 const groups = (list, test) => {
  const rest = new Set(list);
  const found = [];
  for (const start of list) {
   if (!rest.delete(start)) continue;
   const group = new Set([start]);
   for (const x of group) rest.forEach(y => { if (test(x, y)) { rest.delete(y); group.add(y); } });
   found.push(list.filter(x => group.has(x)));
  }
  return found;
 };
 let knot = null;
 const build = list => {
  if (list.length === 1) return { item: list[0] };
  const side = groups(list, linked);
  if (side.length > 1) {
   if (byLast) side.sort((a, b) => items.indexOf(a.at(-1)) - items.indexOf(b.at(-1)));
   return { par: side.map(build) };
  }
  const steps = groups(list, (a, b) => !linked(a, b));
  if (steps.length > 1) return { ser: steps.sort((a, b) => before.get(a[0]).has(b[0]) ? 1 : -1).map(build) };
  knot ||= list;
  return { par: list.map(item => ({ item })) };
 };
 const tree = items.length ? build(items) : { par: [] };
 return knot ? { knot } : tree;
}
const renumber = list => list.forEach((t, i) => { t.ord = i; });
const replaceNeed = (task, oldId, newId) => {
 task.needs = [...new Set(task.needs.map(x => x === oldId ? newId : x).filter(Boolean))];
};
// Nimmt ein To-Do aus seiner Kette: A → B → C, B raus = A → C. Wartete B auf mehrere (Zusammenführung),
// wartet C danach auf alle diese. Warten mehrere auf B (Verzweigung), gilt das für jedes.
function unhook(task) {
 const preds = chainPreds(task).map(p => p.id);
 chainNexts(task).forEach(next => { next.needs = [...new Set(next.needs.flatMap(x => x === task.id ? preds : [x]))]; });
 task.needs = task.needs.filter(x => !preds.includes(x));
}
// Setzt ein (schon ausgehängtes) To-Do auf eine Karte. kind:
//   'before' = davor (in die Kette von ref), 'after' = danach (in die Kette nach ref, alles danach wartet dann darauf),
//   'parallel' = direkt unter ref, als Zweig daneben: Es wartet auf dasselbe wie ref (Verzweigung), und was auf ref
//   wartet, wartet auch darauf (Zusammenführung). Wartet ref auf nichts und nichts auf ref, ist es ganz unabhängig.
//   'join' = direkt unter ref, wartet selbst auf nichts, aber was auf ref wartet, wartet auch darauf.
//   'free' = direkt unter ref, ganz unabhängig, ohne jede Verbindung.
//   'spot' = an eine Stelle aus dropSpots (steht dann statt refId).
//   'at' = direkt hinter ref (refId leer = ganz oben): liegt die Stelle mitten in einer Kette, kommt es hinein,
//   zwischen zwei Zweigen wird es ein weiterer Zweig.
function hookTodo(task, card, kind, refId) {
 const spot = kind === 'spot' ? refId : null;
 const ref = !spot && refId ? getTask(refId) : null;
 const list = todosOf(card).filter(t => t !== task);
 let index = 0;
 // Bibliothek: nur die Reihenfolge, keine Ketten
 if (inBibliothek(card)) index = ref ? list.indexOf(ref) + (kind === 'before' ? 0 : 1) : 0;
 else if (spot) {
  index = spot.after ? list.indexOf(getTask(spot.after)) + 1 : Math.max(0, list.indexOf(getTask(spot.before)));
  task.needs.push(...spot.needs);
  spot.nexts.map(getTask).forEach(next => {
   if (spot.art === 'kette') next.needs = next.needs.filter(x => !spot.needs.includes(x));
   next.needs.push(task.id);
  });
 } else if (kind === 'before' && ref) {
  index = list.indexOf(ref);
  // Das neue To-Do übernimmt alles, worauf ref wartete (auch mehrere Zweige), ref wartet dann darauf
  const preds = chainPreds(ref).map(p => p.id);
  task.needs.push(...preds);
  ref.needs = [...ref.needs.filter(x => !preds.includes(x)), task.id];
 } else if (kind === 'after' && ref) {
  index = list.indexOf(ref) + 1;
  chainNexts(ref).forEach(next => replaceNeed(next, ref.id, task.id));
  task.needs.push(ref.id);
 } else if ((kind === 'parallel' || kind === 'join') && ref) {
  index = list.indexOf(ref) + 1;
  if (kind === 'parallel') task.needs.push(...chainPreds(ref).map(p => p.id));
  chainNexts(ref).filter(next => next !== task).forEach(next => next.needs.push(task.id));
 } else if (kind === 'free' && ref) {
  index = list.indexOf(ref) + 1;
 } else {
  index = ref && list.includes(ref) ? list.indexOf(ref) + 1 : 0;
  const below = list[index];
  if (ref && below && below.needs.includes(ref.id)) {
   chainNexts(ref).forEach(next => replaceNeed(next, ref.id, task.id));
   task.needs.push(ref.id);
  } else if (ref) {
   if (below) task.needs.push(...chainPreds(below).filter(p => !p.done).map(p => p.id));
   chainNexts(ref).filter(next => !next.done).forEach(next => next.needs.push(task.id));
  }
 }
 if (index < 0) index = list.length;
 task.needs = [...new Set(task.needs)].filter(x => x !== task.id);
 delete task.free;   // altes Feld „direkt machbar“ (siehe migrateFree)
 task.in = card.id;
 task.goal = false;
 task.cat = null;
 task.area = null;
 task.backlog = !!card.backlog;
 list.splice(index, 0, task);
 renumber(list);
 if (card.done) { card.done = false; card.doneAt = null; }
 // Mitten in einem Zweig ließe sich das Neue nicht zeichnen, ohne andere Zweige strenger zu machen (treeifyCard):
 // dann bleibt es ganz unabhängig
 if (kind === 'join') {
  const open = list.filter(t => !t.done);
  if (orderTree(open, t => open.filter(o => o !== t && t.needs.includes(o.id))).knot) chainNexts(task).forEach(next => { next.needs = next.needs.filter(x => x !== task.id); });
 }
}
// Neues To-Do auf einer Karte anlegen (speichert noch nicht)
function insertTodo(text, card, kind, refId) {
 const task = createTask(text, { in: card.id, ord: 0, backlog: !!card.backlog });
 const ref = refId && getTask(refId);
 // Neues To-Do vor einem To-Do in „Heute“: kommt mit nach „Heute“ (wie beim Planungsschalter)
 if (ref && ref.today && !ref.done && kind === 'before') { task.today = true; task.todayBy = ref.todayBy || ref.id; task.todayDay = ref.todayDay || null; task.todayOrder = nextTodayOrder(); }
 // Karte mit Themenkopf ist für heute: neues To-Do darauf auch
 else if (card.today && !card.done) { task.today = true; task.todayBy = card.id; task.todayDay = card.todayDay || null; task.todayOrder = card.todayOrder; }
 hookTodo(task, card, kind, refId);
 return task;
}
// To-Do an eine andere Stelle (auch auf eine andere Karte) ziehen
function moveTodo(id, cardId, afterId) {
 const task = getTask(id);
 const card = getTask(cardId);
 if (!task || !isCard(card) || afterId === id) return false;
 markLeaving(task);
 unhook(task);
 hookTodo(task, card, 'at', afterId || '');
 return true;
}
/* Wohin ein To-Do beim Ziehen kommen kann, wenn es auf der Karte in der Lücke unter dem offenen To-Do aboveId liegt ('' = über
   dem ersten). Die Karte wird dafür als Baum aus Reihen (Ketten) und Zweigen gelesen (orderTree), so, als wäre das gezogene
   To-Do schon weg. level = Ebene (Einrückung), auf der es dann steht. Jede Stelle: { level, art, needs, nexts, after, before }:
     art 'kette' = in eine Kette, 'zweig' = ein Zweig mehr, 'frei' = für sich
     needs / nexts = worauf es wartet / was darauf wartet (IDs), after / before = direkt hinter / vor diesem To-Do
   Ergebnis:
     here  = Stellen in dieser Lücke (zwischen zwei Gliedern: in die Kette, über dem ersten und unter dem letzten: daneben)
     left  = zum Herausziehen nach links: die Ketten weiter außen, ganz links für sich unter der Kette
     right = eine Ebene weiter rechts: neuer Zweig (oder null). Neben einem To-Do ganz für sich gibt es nichts zu verzweigen,
             dort wird es eine Kette. */
function dropSpots(id, cardId, aboveId) {
 const task = getTask(id);
 const card = getTask(cardId);
 const open = openTodosOf(card).filter(t => t !== task);
 const own = chainPreds(task).map(p => p.id);
 const needs = new Map(open.map(t => {
  const ids = t.needs.flatMap(x => x === id ? own : [x]);
  return [t, open.filter(o => ids.includes(o.id))];
 }));
 const tree = orderTree(open, t => needs.get(t));
 const root = tree.par ? tree : { par: tree.knot ? open.map(item => ({ item })) : [tree] };
 const edge = (node, at) => node.item ? [node.item] : node.par ? node.par.flatMap(n => edge(n, at)) : edge(node.ser.at(at), at);
 const ids = list => list.map(t => t.id);
 // Weg von der Wurzel zu einem To-Do: [{ node, i, level }], i = in welchem Teil von node es steht
 const pathTo = (item, node = root, level = 0) => {
  if (node.item) return node.item === item ? [] : null;
  for (const [i, part] of (node.par || node.ser).entries()) {
   const rest = pathTo(item, part, node.ser && part.par ? level + 1 : level);
   if (rest) return [{ node, i, level }, ...rest];
  }
  return null;
 };
 const at = open.findIndex(t => t.id === aboveId);
 const above = open[at] || null, below = open[at + 1] || null;
 const place = { after: above?.id || '', before: below?.id || '' };
 const beside = (node, level) => ({
  level, art: node === root ? 'frei' : 'zweig', ...place,
  needs: ids(needs.get(edge(node, 0)[0])), nexts: ids(open.filter(t => edge(node, -1).some(e => needs.get(t).includes(e))))
 });
 const chain = ({ node, i, level }) => ({
  level, art: 'kette', needs: ids(edge(node.ser[i], -1)), nexts: node.ser[i + 1] ? ids(edge(node.ser[i + 1], 0)) : [],
  after: lastOf(node.ser[i]).id, before: ''
 });
 const lastOf = node => node.item || lastOf((node.par || node.ser).at(-1));
 const up = above ? pathTo(above) : [], down = below ? pathTo(below) : [];
 // split = der Teil des Baums, in dem die Lücke liegt
 const split = above && below ? up.findIndex((step, k) => step.i !== down[k].i) : -1;
 const here = [];
 if (split >= 0) here.push(up[split].node.ser ? chain(up[split]) : beside(up[split].node, up[split].level));
 up.slice(split + 1).forEach(({ node, i, level }) => { if (node.par && i === node.par.length - 1) here.push({ ...beside(node, level), side: 'after' }); });
 down.slice(split + 1).forEach(({ node, i, level }) => { if (node.par && i === 0) here.push({ ...beside(node, level), side: 'before' }); });
 // Ist das Gezogene selbst ein Zweig aus einem To-Do, bleibt es über und unter den anderen Zweigen ein Zweig, auch wenn nur
 // noch einer da ist (ohne das Gezogene ist das dann keine Verzweigung mehr)
 const siblings = branchSiblings(task);
 if (cardOf(task) === card && siblings.list.length && (above === siblings.list.at(-1) || below === siblings.list[0])) {
  here.push({ level: siblings.level, art: 'zweig', needs: own.filter(x => open.some(t => t.id === x)), nexts: ids(chainNexts(task).filter(t => !t.done)), ...place });
 }
 const left = up.filter(step => step.node.ser).map(chain);
 if (up.length) left.push({ level: -1, art: 'frei', needs: [], nexts: [], after: lastOf(root.par[up[0].i]).id, before: '' });
 // Neuer Zweig: neben dem Glied darunter, wenn die Lücke in einer Kette liegt, sonst neben dem Ende darüber bzw. Anfang darunter
 let right = null;
 const inRow = path => path.at(-1)?.node.ser && path.at(-1);
 const options = [split >= 0 && up[split].node.ser && down.length === split + 1 && [below, down], above ? [above, up] : [below, down]];
 for (const option of options) {
  const step = option && option[0] && inRow(option[1]);
  if (!step) continue;
  right = beside({ item: option[0] }, step.level + 1);
  break;
 }
 if (!right && above && up.length === 1) right = { level: 1, art: 'kette', needs: [above.id], nexts: [], ...place };
 else if (!right && !above && down.length === 1) right = { level: 1, art: 'kette', needs: [], nexts: [below.id], ...place };
 return { here, left, right };
}
// Ist task ein Zweig für sich (nur dieses eine To-Do)? Dann list = die To-Dos der Zweige daneben, von oben nach unten
function branchSiblings(task) {
 const open = openTodosOf(cardOf(task));
 const leaves = node => node.item ? [node.item] : (node.par || node.ser || []).flatMap(leaves);
 const find = (node, level) => {
  for (const part of node.par || node.ser || []) {
   if (part.item === task) return { level, list: node.par && level > 0 ? leaves(node).filter(t => t !== task) : [] };
   const hit = find(part, node.ser && part.par ? level + 1 : level);
   if (hit) return hit;
  }
  return null;
 };
 return find(orderTree(open, t => open.filter(o => t.needs.includes(o.id))), 0) || { level: 0, list: [] };
}
// Ebene (Einrückung), auf der ein To-Do auf seiner Karte steht, und ob es dort Anfang und / oder Ende seiner Kette ist
function chainPlace(task) {
 const open = openTodosOf(cardOf(task));
 const tree = orderTree(open, t => open.filter(o => t.needs.includes(o.id)));
 const find = (node, level) => {
  if (node.item) return node.item === task ? { level, first: true, last: true } : null;
  for (const [i, part] of (node.par || node.ser || []).entries()) {
   const hit = find(part, node.ser && part.par ? level + 1 : level);
   if (hit) return node.ser && part.item ? { level, first: i === 0, last: i === node.ser.length - 1 } : hit;
  }
  return null;
 };
 return find(tree, 0) || { level: 0, first: true, last: true };
}
// To-Do per Ziehen auf eine Karte setzen. kind und ref wie bei hookTodo (ref = ID, bei 'spot' eine Stelle aus dropSpots),
// 'stay' = bleibt, wo es ist.
// Gibt true (umgesetzt), false (geht nicht) oder 'cycle' (würde sich selbst blockieren, state ist dann verändert) zurück.
function placeTodo(id, cardId, kind, ref) {
 const task = getTask(id);
 const card = getTask(cardId);
 const oldCard = cardOf(task);
 if (!task || !isCard(card) || ref === id || (typeof ref === 'string' && ref && !getTask(ref))) return false;
 if (kind === 'stay') return true;
 unhook(task);
 hookTodo(task, card, kind, ref);
 if ([...task.needs, ...task.soft].some(x => x !== task.id && taskAndAllBefore(x).has(task.id))) return 'cycle';
 if (oldCard && oldCard !== card) leftCards.add(oldCard.id);
 // Ein wiederholtes oder getimtes To-Do auf eine normale Karte gezogen: bleibt dort (frei, siehe sortTimed).
 // Auf eine Karte in „Regelmäßig“ oder „Getimt“ gezogen: wird wieder einsortiert.
 // Nur innerhalb seiner Karte verschoben: ändert daran nichts.
 if (card !== oldCard && (isRepeating(task) || hasDue(task))) { if (card.regel || card.zeit) delete task.frei; else task.frei = true; }
 return true;
}
// Steht das To-Do auf einer Themenkarte oder mit anderen offenen To-Dos zusammen auf einer Karte?
function sharesCard(task) {
 const card = cardOf(task);
 return !!card && card !== task && (isTheme(card) || todosOf(card).some(t => t !== task && !t.done));
}
// Ein To-Do wurde gerade wiederkehrend oder getimt gestellt: Auf einer Karte mit anderen bzw. einer Themenkarte bleibt
// es dort (frei), ein einzelnes To-Do kommt in „Regelmäßig“ bzw. „Getimt“.
function keepOnCard(task) {
 if (sharesCard(task) && (isRepeating(task) || hasDue(task))) task.frei = true;
 else delete task.frei;
}
// Karte von Hand in einen Abschnitt gezogen. sec = 'regel' oder 'zeit' (die Abschnitte „Regelmäßig“ und „Getimt“)
// oder '' (Zeitnah, Backlog). Raus aus dem Abschnitt: Karte und ihre wiederholten bzw. getimten To-Dos bekommen frei
// und bleiben, wo sie hingezogen wurden. Wieder hinein: frei fällt weg, sortRegular/sortTimed sortieren sie ein.
// Gibt 'out', 'in' oder null (nichts geändert) zurück.
function placeInSection(card, sec) {
 if (!card) return null;
 // Abgehaktes Wiederholtes, das noch wiederkommt (doneUntilNext), steht sichtbar an seiner Stelle und zählt mit:
 // Wer seine Karte herauszieht, findet sie nach dem Abhaken und am nächsten fälligen Tag dort wieder.
 const list = [card, ...todosOf(card)].filter(t => (!t.done || doneUntilNext(t)) && (isRepeating(t) || hasDue(t)));
 if (!list.length) return null;
 if (sec) {
  // Nur innerhalb seines Abschnitts verschoben, oder es war nie frei
  if (card[sec] || !list.some(t => t.frei)) return null;
  list.forEach(t => { delete t.frei; });
  // Die ganze Karte wurde gezogen: Normale To-Dos darauf kommen mit (sortRegular)
  if (list.some(isRepeating)) card.regel = true;
  return 'in';
 }
 if (!card.regel && !card.zeit) return null;
 list.forEach(t => { t.frei = true; });
 delete card.regel;
 delete card.zeit;
 return 'out';
}
// To-Do unter die Karte ziehen: wird eine eigene Karte an diesem Ort. order = IDs der Karten der Ablagefläche
// von oben nach unten, an der Stelle der neuen Karte steht die ID des To-Dos.
function todoToNewCard(id, { cat, area, bl }, order) {
 const task = getTask(id);
 const oldCard = cardOf(task);
 if (!task) return null;
 markLeaving(task);
 unhook(task);
 const card = newCard({ cat: cat || null, area: area || null, backlog: bl === undefined ? !!(oldCard && oldCard.backlog) : !!bl });
 hookTodo(task, card, 'at', '');
 if (order) setListOrder(order.map(x => x === id ? card.id : x));
 return card;
}
/* Kopf einer Karte aus- und einschalten. Aus: Die To-Dos bleiben zusammen auf der Karte. Name, Notiz und alles, was am Kopf
   eingestellt war (Wiederholung, Datum, Markierungen …), ruht in card.kopfAus und gilt wieder, sobald der Kopf an ist.
   Geplante To-Dos bleiben im Tagesplan, jetzt jedes für sich. */
const HEAD_FIELDS = ['t', 'closed', 'bibliothek', 'sortierung', 'frei', 'note', 'important', 'tags', 'rep', 'repDone', 'repAuto', 'repSkip', 'repOrder', 'repExtra', 'headPlace', 'headHand', 'due', 'dueAuto'];
function headOff(card) {
 if (!isTheme(card) || card.geteilt) return;
 const todos = todosOf(card);
 // Stand die Karte als Ganzes in „Regelmäßig“ oder „Getimt“, verlässt sie den Abschnitt. Eigene Wiederholungen und
 // Daten ihrer To-Dos sollen sie dabei nicht auseinanderreißen (frei).
 if (isRepeating(card) || hasDue(card)) {
  if (todos.length > 1) todos.filter(t => isRepeating(t) || hasDue(t)).forEach(t => { t.frei = true; });
  delete card.regel;
  delete card.zeit;
 }
 const kept = {};
 HEAD_FIELDS.forEach(key => {
  if (card[key]) kept[key] = card[key];
  delete card[key];
 });
 if (card.today) kept.today = true;
 ['today', 'todayDay', 'todayOrder', 'todayBy'].forEach(key => { delete card[key]; });
 todos.forEach(t => { if (t.todayBy === card.id) t.todayBy = null; });
 card.t = '';
 delete card.theme;
 if (Object.keys(kept).length) card.kopfAus = kept; else delete card.kopfAus;
 if (todos.length > 1) card.mehrere = true;
}
// name leer = der Name, den sie vorher hatte. Ganz ohne Namen bleibt der Kopf aus (dropEmptyHeads).
function headOn(card, name = '') {
 if (isTheme(card)) return;
 const { today, ...kept } = card.kopfAus || {};
 Object.assign(card, kept);
 card.t = name || kept.t || '';
 card.theme = true;
 delete card.kopfAus;
 // War die ganze Karte geplant und steht noch alles Offene am selben Tag: wieder als Ganzes
 const open = openTodosOf(card);
 if (!today || !open.length || !open.every(t => t.today && shownDayOf(t) === shownDayOf(open[0]))) return;
 const order = Math.min(...open.map(t => t.todayOrder ?? 1e12));
 Object.assign(card, { today: true, todayDay: open[0].todayDay || null, todayOrder: order, todayBy: null });
 open.forEach(t => { t.todayBy = card.id; t.todayOrder = order; });
}
// Einen Kopf ohne Namen gibt es auf einer Karte mit mehreren To-Dos nicht. Ausnahme: Die ganze Karte wiederholt sich oder
// hat ein Datum, das soll nicht unbemerkt aufhören.
function dropEmptyHeads() {
 allCards().forEach(card => {
  if (!card.theme || card.geteilt || card.bibliothek || hasHead(card) || card.done || isRepeating(card) || hasDue(card) || todosOf(card).length < 2) return;
  headOff(card);
 });
}
/* Eine Themenkarte ohne Namen, auf der nur noch ein To-Do steht, wird wieder ein normales To-Do. Erledigte To-Dos liegen
   weiter auf der Karte (Fortschritt), Abhaken allein löst sie deshalb nicht auf. Wurde aber gerade ein To-Do gelöscht
   oder heruntergezogen (leftCards, gilt bis zum nächsten Speichern), zählt nur, was noch zu sehen ist.
   Was an der Karte eingestellt war (Wiederholung, Datum, Markierungen …), geht auf das To-Do über. */
const leftCards = new Set();
const markLeaving = task => { const card = cardOf(task); if (card && !task.done) leftCards.add(card.id); };
function shrinkUnnamedThemes() {
 allCards().forEach(card => {
  if (!card.theme || card.geteilt || card.bibliothek || hasHead(card) || card.done) return;
  const todos = todosOf(card);
  const visible = todos.filter(t => !t.done || doneUntilNext(t));
  const only = todos.length === 1 ? todos[0] : leftCards.has(card.id) && visible.length === 1 ? visible[0] : null;
  // Heute schon abgehakt, und die Karte selbst kommt wieder: erst auflösen, wenn das To-Do wieder offen ist
  if (!only || (only.done && (isRepeating(card) || hasDue(card)))) return;
  // Einzeln aus dem Tagesplan genommen: bleibt draußen
  if (!only.today) ['today', 'todayDay', 'todayOrder'].forEach(key => { delete card[key]; });
  if (card.frei) { only.frei = true; delete card.frei; }
  cardToSingle(card, only);
 });
}
// Bringt Karten und To-Dos in Ordnung. Läuft bei jedem Speichern und beim Laden alter Daten:
// To-Dos ohne Karte bekommen eine (adoptLoose), leere Karten ohne Kopf verschwinden, Plätze werden durchgezählt.
function normalizeCards() {
 adoptLoose();
 migrateFree();
 shrinkUnnamedThemes();
 leftCards.clear();
 dropEmptyHeads();
 sortRegular();
 sortTimed();
 // Nochmal: Wiederholtes und Getimtes ist eben vielleicht auf eigene Karten gerutscht
 shrinkUnnamedThemes();
 allCards().forEach(card => {
  const todos = todosOf(card);
  if (!todos.length && !hasHead(card) && !card.geteilt) { delete state.tasks[card.id]; return; }
  if (hasHead(card) || card.geteilt) card.theme = true;
  if (!isTheme(card)) { delete card.bibliothek; delete card.sortierung; }
  if (todos.length > 1) card.mehrere = true; else delete card.mehrere;
  delete card.paar;   // aus älteren Ständen: zwei To-Dos ohne Kopf
  if (card.done && todos.some(t => !t.done)) { card.done = false; card.doneAt = null; }
  card.needs = [];
  card.soft = [];
  renumber(todos);
  // In der Bibliothek gilt nur die eigene Reihenfolge, und nichts davon steht im Tagesplan
  if (inBibliothek(card)) [card, ...todos].forEach(t => { if (t.today) Object.assign(t, { today: false, todayDay: null, todayBy: null }); });
  else treeifyCard(card);
  todos.forEach(t => { t.backlog = !!card.backlog; });
 });
 // „Würde nur helfen“ gibt es nicht. Reste aus alten Daten weg.
 allTasks().forEach(t => { if (t.soft && t.soft.length) t.soft = []; });
}
/* Abschnitt „Regelmäßig“ (über dem Backlog). Karten, auf denen nur wiederholte To-Dos stehen, haben
   karte.regel = true und stehen dort (nie im Backlog). Ein wiederholtes To-Do, das auf seiner Karte bleiben soll, ist
   frei: Das gilt für alles, was auf einer Karte mit anderen wiederkehrend gestellt (keepOnCard) oder von Hand dorthin
   gezogen wurde (placeTodo). Ohne frei kommt es beim Speichern auf eine eigene Karte in derselben Spalte.
   Kommt umgekehrt ein normales To-Do auf eine Regelmäßig-Karte (davor, danach oder parallel), bleibt sie mit allem, was
   darauf liegt, an ihrer Stelle in „Regelmäßig“, auch solange das wiederholte To-Do auf das normale wartet.
   Endet die Wiederholung (isRepeating), wird die Karte wieder eine normale.
   Ausnahme: Steht die Karte nicht in „Regelmäßig“ und wartet darauf ein wiederholtes To-Do noch auf ein normales To-Do davor (repWaitsOnNormal), bleibt es an seiner
   Stelle auf der Karte (ausgegraut, nicht im Tagesplan) und zählt wie ein normales To-Do. Erst wenn alles davor
   erledigt ist, kommt es in den Tagesplan (applyRepeats). Auf einer Karte mit anderen bleibt es auch dann stehen
   (frei), ein einzelnes rutscht nach „Regelmäßig“. */
function repWaitsOnNormal(task) {
 if (!isRepeating(task)) return false;
 const seen = new Set();
 const toVisit = [...openNeeds(task)];
 while (toVisit.length) {
  const id = toVisit.pop();
  if (seen.has(id) || !isOpen(id)) continue;
  seen.add(id);
  const before = getTask(id);
  if (!isRepeating(before)) return true;
  toVisit.push(...openNeeds(before));   // über andere wiederholte To-Dos hinweg
 }
 return false;
}
// Nimmt die To-Dos aus list von card herunter: jedes kommt auf eine eigene Karte in derselben Spalte
function splitOffCard(card, list, extra) {
 list.forEach(t => { unhook(t); });
 list.forEach(t => { t.in = newCard({ cat: card.cat, area: card.area, prio: card.prio, ...extra }).id; t.ord = 0; });
}
function sortRegular() {
 allCards().forEach(card => {
  const todos = todosOf(card);
  // Von einer geteilten Karte rutscht nichts herunter. Sonst fehlte es der anderen Person.
  if (card.geteilt && !card.regel && !card.zeit && todos.some(t => !t.done && !isRepeating(t) && !isTimed(t))) todos.forEach(t => { if (isRepeating(t) || isTimed(t)) t.frei = true; });
  // Eine wiederholte Themenkarte steht als Ganzes in „Regelmäßig“, mit allem, was darauf liegt
  // (normale und wiederholte To-Dos). Nichts rutscht heraus.
  if (isRepeating(card) && !card.frei) { card.regel = true; card.backlog = false; return; }
  // Steht die Karte schon dort, bleibt sie, solange etwas Wiederholtes darauf liegt
  if (card.regel && todos.some(t => isRepeating(t) && !t.frei)) { card.backlog = false; return; }
  todos.forEach(t => { if (!t.frei && repWaitsOnNormal(t) && sharesCard(t)) t.frei = true; });
  const reps = todos.filter(t => isRepeating(t) && !repWaitsOnNormal(t) && !t.frei);
  const others = todos.filter(t => !reps.includes(t) && (!t.done || isRepeating(t)));
  if (!reps.length) { if (card.regel) delete card.regel; return; }
  if (!others.length) { card.regel = true; card.backlog = false; return; }
  splitOffCard(card, reps, { regel: true, backlog: false });
 });
}
/* Abschnitt „Getimt“ (zwischen Regelmäßig und Backlog), genauso wie „Regelmäßig“: Karten, auf denen nur offene
   getimte To-Dos stehen (isTimed), haben karte.zeit = true und stehen dort (nie im Backlog). Steht ein getimtes To-Do
   ohne frei auf einer Karte mit anderen offenen To-Dos, kommt es auf eine eigene Karte in derselben Spalte; ein normales To-Do
   auf einer Getimt-Karte rutscht auf eine eigene Karte in Zeitnah (außer auf einer Themenkarte). Eine getimte Themenkarte (card.due) steht als
   Ganzes dort. Erledigt oder ohne Datum wird die Karte wieder eine normale. Läuft nach sortRegular.
   Auf einer Karte mit anderen eingestellt (task.frei, siehe keepOnCard) oder von Hand woanders hingezogen
   (placeInSection und placeTodo), bleibt ein wiederholtes oder getimtes
   To-Do bzw. eine solche Karte an dieser Stelle (Zeitnah, Backlog oder eine andere Karte) und zählt dort wie ein
   normales. In den Tagesplan kommt es trotzdem an seinem Tag. Zurück in den Abschnitt gezogen, fällt frei weg. */
function sortTimed() {
 allCards().forEach(card => {
  if (card.regel) { if (card.zeit) delete card.zeit; return; }
  if (isTimed(card) && !card.frei) { card.zeit = true; card.backlog = false; return; }
  const todos = todosOf(card);
  const timed = todos.filter(t => isTimed(t) && !t.frei);
  const others = todos.filter(t => !timed.includes(t) && !t.done);
  if (!timed.length) { if (card.zeit) delete card.zeit; return; }
  if (!others.length) { card.zeit = true; card.backlog = false; return; }
  if (card.zeit) { if (!staysTogether(card)) splitOffCard(card, others.filter(t => !t.frei), { backlog: false }); }
  else splitOffCard(card, timed, { zeit: true, backlog: false });
 });
}
/* „Direkt machbar“ (task.free, aus älteren Ständen) wird zur Zusammenführung. Ein freies Glied F wartete nicht
   auf das To-Do darüber, wer darunter hing, wartete aber auf beide. Jetzt: F wartet auf nichts, das nächste normale
   Glied darunter wartet direkt auf F und auf alles, was es über F hinweg brauchte. Belege → Login (direkt machbar)
   → abschicken wird: abschicken wartet auf Belege und auf Login (zwei Zweige). Weil ältere Stände Karten, auf denen
   ein To-Do auf zwei unabhängige To-Dos wartete, genau so in eine Kette gelegt hat, kommen diese damit zurück.
   Läuft bei jedem Speichern, also auch für Daten von Geräten mit älterer Version. */
function migrateFree() {
 if (!allTasks().some(t => t.free)) return;
 const extra = new Map();
 allTasks().forEach(t => {
  if (t.free || t.done) return;
  const add = [];
  const seen = new Set([t.id]);
  for (let p = chainPrev(t); p && p.free && !seen.has(p.id); p = chainPrev(p)) {
   seen.add(p.id);
   const above = chainPrev(p);
   if (above && !above.done && !t.needs.includes(above.id) && !add.includes(above.id)) add.push(above.id);
  }
  if (add.length) extra.set(t, add);
 });
 allTasks().filter(t => t.free).forEach(t => {
  const prev = chainPrev(t);
  if (prev) t.needs = t.needs.filter(x => x !== prev.id);
  delete t.free;
 });
 extra.forEach((add, t) => { t.needs.push(...add); });
}
/* Auf einer Karte gibt es Ketten (1 → 2 → 3), Paralleles, Verzweigungen (mehrere warten auf dasselbe) und
   Zusammenführungen (eines wartet auf mehrere). Abhängigkeiten von anderen Karten bleiben in needs und werden beim
   Zeichnen gespiegelt (mirrorIds). Läuft bei jedem Speichern und beim Laden (normalizeCards), bringt also auch alte Daten
   und Daten von anderen Geräten in diese Form. Nur offene To-Dos zählen:
   - Wartet ein To-Do auf eines weiter unten auf derselben Karte (nur nach Abgleich alter Geräte denkbar): fällt weg.
   - Wartet ein To-Do auf X und auf etwas, das ohnehin schon auf X wartet: X fällt weg (doppelt).
   - Überkreuzt (A und B warten auf X, B außerdem auf Y): lässt sich nicht als Zweige zeichnen. Das untere der beiden
     wartet stattdessen auf das obere (das selbst auf X wartet). Strenger, aber keine Abhängigkeit geht verloren.
   - Reihenfolge: jeder Zweig am Stück, die Zweige zwischen dem, worauf sie warten, und dem, was auf sie wartet. Zweige
     und Unabhängiges bleiben in der Reihenfolge ihres jeweils obersten To-Dos. */
function treeifyCard(card) {
 for (;;) {
  const list = todosOf(card);
  const open = list.filter(t => !t.done);
  const pos = new Map(open.map((t, i) => [t.id, i]));
  const own = t => [...new Set(t.needs)].filter(x => pos.has(x));
  let changed = false;
  open.forEach(t => {
   const down = own(t).filter(x => pos.get(x) >= pos.get(t.id));
   if (down.length) { t.needs = t.needs.filter(x => !down.includes(x)); changed = true; }
  });
  if (changed) continue;
  const ancestors = t => {
   const seen = new Set();
   const visit = x => own(getTask(x)).forEach(y => { if (!seen.has(y)) { seen.add(y); visit(y); } });
   visit(t.id);
   return seen;
  };
  open.forEach(t => {
   const need = own(t);
   if (need.length < 2) return;
   const extra = need.filter(x => need.some(y => y !== x && ancestors(getTask(y)).has(x)));
   if (extra.length) { t.needs = t.needs.filter(x => !extra.includes(x)); changed = true; }
  });
  if (changed) continue;
  const tree = orderTree(open, t => own(t).map(getTask));
  if (tree.knot) {
   const [x, first, second] = crossing(tree.knot, own);
   second.needs = [...new Set(second.needs.map(y => y === x ? first.id : y))];
   continue;
  }
  const order = [];
  const emit = node => { if (node.item) order.push(node.item); else (node.ser || node.par).forEach(emit); };
  emit(tree);
  if (order.every((t, i) => t === open[i])) return;
  let k = 0;
  renumber(list.map(t => t.done ? t : order[k++]));
  return;
 }
}
// Die Stelle, an der sich Verbindungen überkreuzen (knot aus orderTree): [ID von X, oberes, unteres To-Do, das auf X
// wartet]. Zuerst dort, wo die beiden auf Verschiedenes warten.
function crossing(knot, needsOf) {
 const forks = knot.flatMap(x => {
  const next = knot.filter(t => needsOf(t).includes(x.id));
  return next.slice(1).map(t => [x.id, next[0], t]);
 });
 const key = t => needsOf(t).slice().sort().join();
 return forks.find(([, a, b]) => key(a) !== key(b)) || forks[0];
}
// To-Dos ohne Karte (alte Daten mit Haupt-To-Do und Unter-To-Dos, oder frisch über ein älteres Popup angelegt):
// Jedes oberste To-Do bekommt eine Karte ohne Kopf. Seine Unter-To-Dos stehen darüber, in der Reihenfolge, in der
// man sie erledigt; das bisherige Haupt-To-Do ist das letzte. „Hilft nur“ entfällt.
function adoptLoose() {
 const loose = allTasks().filter(t => !cardOf(t));
 if (!loose.length) return;
 loose.forEach(t => { delete t.in; });
 const looseIds = new Set(loose.map(t => t.id));
 const beforeOf = t => [...t.needs, ...t.soft].filter(x => looseIds.has(x));
 const hasLooseParent = id => loose.some(p => p.needs.includes(id) || p.soft.includes(id));
 const seen = new Set();
 const roots = [...loose.filter(t => !hasLooseParent(t.id)).sort(byPrio), ...loose];  // danach: Reste aus Kreisen
 roots.forEach(root => {
  if (seen.has(root.id)) return;
  const order = [];
  const visit = t => {
   if (!t || seen.has(t.id)) return;
   seen.add(t.id);
   beforeOf(t).forEach(x => visit(getTask(x)));
   order.push(t);
  };
  visit(root);
  // Hängt das oberste vor einem To-Do, das schon auf einer Karte steht: auf diese Karte, direkt davor
  const cardedParent = allTasks().find(p => cardOf(p) && (p.needs.includes(root.id) || p.soft.includes(root.id)));
  let card;
  let list;
  if (cardedParent) {
   card = cardOf(cardedParent);
   list = todosOf(card);
   list.splice(list.indexOf(cardedParent), 0, ...order);
  } else {
   const bereichId = bereicheOf(root)[0] || null;
   card = newCard({
    cat: bereichId, area: bereichId ? kategorieIn(root, bereichId) || null : null,
    backlog: !!root.backlog, prio: root.prio || 0, created: root.created || Date.now()
   });
   list = order;
  }
  order.forEach(t => {
   t.in = card.id;
   t.goal = false;
   t.cat = null;
   t.area = null;
   t.soft = [];
  });
  renumber(list);
 });
}

// „Heute“ an/aus. Beim Anschalten kommen alle offenen Vorher-To-Dos (alle Ebenen) mit;
// sie merken sich in todayBy, wer sie mitgenommen hat. Beim Ausschalten gehen nur die
// mit raus, die mitgenommen wurden – selbst markierte bleiben. Gibt die Anzahl der
// mitgenommenen bzw. mit entfernten Vorher-To-Dos zurück.
// Auch Plätze kommender Wiederholungen (repOrder) zählen mit, damit Neues unter ihnen landet
// Abschnitte des Tagesplans (dayHeads) zählen auch mit: Neues landet unter dem letzten Abschnitt
const nextTodayOrder = () => Math.max(0, ...allTasks().map(t => t.todayOrder || 0),
 ...Object.values(state.tasks).flatMap(t => Object.values(t.repOrder || {}).filter(Number.isFinite)),
 ...(state.dayHeads || []).map(h => h.order).filter(Number.isFinite)) + 1;
// Platz ganz oben an einem Tag: vor allem Geplanten, den Abschnitten und den kommenden Wiederholungen dieses Tages
function firstTodayOrder(day) {
 const orders = [...allTasks(), ...allCards()].flatMap(t => [t.today && !t.done && shownDayOf(t) === day ? t.todayOrder : null, (t.repOrder || {})[day]])
  .concat(dayHeadsOn(day).map(h => h.order)).filter(Number.isFinite);
 return orders.length ? Math.floor(Math.min(...orders)) - 1 : nextTodayOrder();
}
// day = Tag im Planungszeitraum ('JJJJ-MM-TT'), Standard ist der erste Tag des Zeitraums. Ist das To-Do schon
// geplant, wechselt es (mit allem, was es mitgenommen hat) auf den neuen Tag.
function setToday(id, on, day = planDefaultDay()) {
 const task = getTask(id);
 let count = 0;
 if (on && !task.today) task.todayOrder = nextTodayOrder();
 task.today = on;
 task.todayDay = on ? day : null;
 task.todayBy = null;
 if (on) task.backlog = false;
 // Backlog gilt für die ganze Karte. Ein To-Do für heute holt seine Karte aus dem Backlog.
 if (on && cardOf(task)) cardOf(task).backlog = false;
 // Schalter am Themenkopf = alle offenen To-Dos der Karte nach „Heute“ (und beim Ausschalten wieder raus,
 // sofern sie über den Kopf mitgekommen sind). Neue To-Dos auf so einer Karte kommen gleich mit (insertTodo).
 if (isCard(task)) {
  if (on) task.backlog = false;
  todosOf(task).filter(t => !t.done).forEach(other => {
   if (on && !other.today) {
    other.today = true;
    other.todayBy = id;
    other.todayDay = day;
    other.todayOrder = task.todayOrder;
    count++;
   } else if (on && other.todayBy === id) {
    other.todayDay = day;
   } else if (!on && other.today && other.todayBy === id) {
    other.today = false;
    other.todayBy = null;
    other.todayDay = null;
    count++;
   }
  });
  return count;
 }
 taskAndAllBefore(id).forEach(otherId => {
  if (otherId === id) return;
  const other = getTask(otherId);
  if (other.done) return;
  if (on && !other.today) {
   other.today = true;
   other.todayBy = id;
   other.todayDay = day;
   other.todayOrder = nextTodayOrder();
   other.backlog = false;
   count++;
  } else if (on && other.todayBy === id) {
   other.todayDay = day;
  } else if (!on && other.today && other.todayBy === id) {
   other.today = false;
   other.todayBy = null;
   other.todayDay = null;
   count++;
  }
 });
 return count;
}

/* ---------- Zwischenüberschriften in den Spalten der Übersicht ----------
   state.colHeads = [{ id, t, cat, area, backlog, prio, created }]: Entstehen, wenn man in einer Spalte einen Eintrag
   mit „---“ beginnt. Sie stehen zwischen den Karten einer Liste (Zeitnah, Backlog, Sammlung), prio und created zählen
   wie bei Karten. Sie sind keine To-Dos: nicht abhakbar, nicht einplanbar, ohne Einfluss auf Zähler. */
const getColHead = id => (state.colHeads || []).find(h => h.id === id);
// Zwischenüberschriften eines Orts, wie isIn für Karten: Gibt es die Kategorie nicht (mehr), zählt die erste des Bereichs
const colHeadsIn = (bereichId, kategorieId = '') => (state.colHeads || []).filter(h => {
 const bereich = getBereich(h.cat);
 if (!bereichId || !bereich) return !bereichId && !bereich;
 const subs = bereich.subs || [];
 const area = subs.some(k => k.id === h.area) ? h.area : (subs.find(k => !k.inbox) || subs[0] || { id: '' }).id;
 return h.cat === bereichId && (!kategorieId || area === kategorieId);
});
function addColHead(text, { cat, area, backlog = false, prio = 0 }) {
 if (!Array.isArray(state.colHeads)) state.colHeads = [];
 const head = { id: uid(), t: text.replace(HEADING_PATTERN, '').trim(), cat: cat || null, area: area || null, backlog: !!backlog, prio, created: Date.now() };
 state.colHeads.push(head);
 return head;
}
function dropColHeads(ids) {
 state.colHeads = (state.colHeads || []).filter(h => !ids.includes(h.id));
 if (!state.colHeads.length) delete state.colHeads;
}
// Reihenfolge einer Liste speichern: ids = Karten und Zwischenüberschriften von oben nach unten (höhere prio = weiter oben)
// In einer alphabetisch sortierten Spalte bleibt die Reihenfolge von Hand erhalten (keepManualOrder).
function setListOrder(ids) {
 const entries = ids.map(id => getTask(id) || getColHead(id)).filter(Boolean);
 if (entries.length && columnSort(entries[0])) ids = keepManualOrder(entries, [...entries].sort(byImportantThenPrio), x => !getTask(x.id)).map(x => x.id);
 ids.forEach((id, i) => { const entry = getTask(id) || getColHead(id); if (entry) entry.prio = ids.length - i; });
}

/* ---------- Abschnitte im Tagesplan ----------
   state.dayHeads = [{ id, t, day: 'JJJJ-MM-TT', order, set, gone }]: Zwischenüberschriften, die einen Tag des
   Tagesplans in Abschnitte teilen. Entstehen, wenn man im Tagesplan einen Eintrag mit „---“ beginnt, oder aus einem
   Abschnittsset. order zählt wie todayOrder (sie stehen zwischen den Karten und lassen sich wie sie ziehen).
   set = ID des Abschnittssets, aus dem sie kommen (fehlt bei von Hand eingetragenen). Löscht man einen Abschnitt aus
   einem Set, bleibt er unsichtbar stehen (gone), damit das Set ihn an diesem Tag nicht wiederbringt. Vergangene Tage
   verlieren ihre Abschnitte (clearPastDays).
   state.headSets = [{ id, name, heads: ['Morgens', …], on, days: [0–6] }]: Abschnittssets (⋯ im Tagesplan →
   Abschnittssets). Ist ein Set an (on), stehen seine Abschnitte an jedem Tag des Planungszeitraums, dessen Wochentag
   in days steht (0 = Montag … 6 = Sonntag, wie bei Wiederholungen), ganz oben im Tag (applyHeadSets).
   Wiederholte To-Dos merken sich, in welchem Abschnitt eines Sets sie stehen (task.headPlace = { Set-ID: Nummer des
   Abschnitts }): Zieht man sie heute in einen Abschnitt, stehen sie an den kommenden Tagen mit diesem Set auch dort
   (followHeadPlace), ebenso beim ersten Einsortieren an einem kommenden Tag (dann für die Tage danach). Ist es schon
   einsortiert, gilt Ziehen an einem kommenden Tag nur für diesen Tag (task.headHand = [Tage]), und der Tag folgt
   danach nicht mehr dem gemerkten Abschnitt. Jederzeit für alle Tage ändern: in den Einstellungen des To-Dos unter
   „Wiederkehren einstellen“ (setHeadPlace). Sets an verschiedenen Wochentagen merkt es sich getrennt. */
const ALL_WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];
const shownDayHeads = () => (state.dayHeads || []).filter(h => !h.gone);
const dayHeadsOn = key => shownDayHeads().filter(h => h.day === key);
const getDayHead = id => (state.dayHeads || []).find(h => h.id === id);
const headSets = () => state.headSets || [];
const getHeadSet = id => headSets().find(set => set.id === id);
const isDayHeadText = text => HEADING_PATTERN.test(text || '');
const headSetDays = set => Array.isArray(set.days) ? set.days : ALL_WEEKDAYS;
const headSetWants = (set, day) => !!set.on && set.heads.length > 0 && headSetDays(set).includes(weekdayOfKey(day));
/* Pausenbalken: ein Abschnitt mit pause: true. Entsteht aus einem Eintrag „Pause: Text“ (auch als Zeile eines Sets);
   der Text darf fehlen, dann bleibt der Balken leer. Alle Pausenbalken haben dieselbe Farbe (state.pauseColor, eine
   der Bereichsfarben, Standard ein ruhiges Blau), einstellbar per Doppeltipp auf einen Balken (pauseDialog). */
const PAUSE_PATTERN = /^\s*pause\s*:\s*/i;
const isPauseText = text => PAUSE_PATTERN.test(text || '');
const PAUSE_COLOR = '#4b70b9';
const pauseColor = () => state.pauseColor || PAUSE_COLOR;
// Text und Art eines Abschnitts aus einer Eingabe oder Zeile eines Sets („---“ davor darf sein)
function setDayHeadText(head, text) {
 const line = String(text || '').replace(HEADING_PATTERN, '');
 if (isPauseText(line)) { head.pause = true; head.t = line.replace(PAUSE_PATTERN, '').trim(); }
 else { delete head.pause; head.t = line.trim(); }
 return head;
}
function addDayHead(text, day, order = nextTodayOrder(), set = null) {
 if (!Array.isArray(state.dayHeads)) state.dayHeads = [];
 const head = setDayHeadText({ id: uid(), t: '', day, order, ...(set ? { set } : {}) }, text);
 state.dayHeads.push(head);
 return head;
}
function dropDayHeads(keep) {
 state.dayHeads = (state.dayHeads || []).filter(keep);
 if (!state.dayHeads.length) delete state.dayHeads;
}
// Löschen: von Hand eingetragene sind weg, Abschnitte eines Sets bleiben unsichtbar stehen (siehe oben)
function deleteDayHead(id) {
 const head = getDayHead(id);
 if (head && head.set) head.gone = true;
 else dropDayHeads(h => h.id !== id);
}
// Abschnitte eines Sets an einem Tag, von oben nach unten (auch gelöschte, damit die Nummern stimmen)
const setHeadsOn = (set, day) => (state.dayHeads || []).filter(h => h.set === set.id && h.day === day).sort((a, b) => a.order - b.order);
// Ein Set an einem Tag einsetzen: alle seine Abschnitte ganz oben, in ihrer Reihenfolge. Wiederholte To-Dos, die
// sich einen Abschnitt dieses Sets gemerkt haben, kommen gleich darunter.
function placeHeadSet(set, day) {
 const first = firstTodayOrder(day) - set.heads.length + 1;
 const heads = set.heads.map((text, i) => addDayHead(text, day, first + i, set.id));
 [...allTasks(), ...allCards()].forEach(task => {
  const at = task.headPlace && task.headPlace[set.id];
  if (Number.isInteger(at) && heads[at] && !(task.headHand || []).includes(day)) putInSection(task, day, heads[at]);
 });
}
// Wiederholtes To-Do an einem Tag direkt unter einen Abschnitt stellen: geplant (heute) über todayOrder, an einem
// späteren Tag über seinen Platz für diesen Tag (repOrder, siehe saveDayOrder)
function putInSection(task, day, head) {
 if (!isRepeating(task)) return;
 const order = head.order + 0.5;
 if (task.today && !task.done && shownDayOf(task) === day) placeInDay(task, order);
 else if (day >= todayKey() && isRepDay(task, day) && !isRepSkipped(task, day)) task.repOrder = { ...task.repOrder, [day]: order };
}
// Sets an allen Tagen des Planungszeitraums einsetzen bzw. wegnehmen (Set aus, Wochentag aus). Läuft mit
// applyRepeats (Start, neuer Tag, Einstellungen) und nach jeder Änderung an einem Set. true = etwas geändert.
function applyHeadSets() {
 let changed = false;
 const days = [...new Set([todayKey(), ...planWindow()])];
 headSets().forEach(set => days.forEach(day => {
  const has = setHeadsOn(set, day).length > 0;
  const want = headSetWants(set, day);
  if (want && !has) { placeHeadSet(set, day); changed = true; }
  else if (!want && has) { dropDayHeads(h => !(h.set === set.id && h.day === day)); changed = true; }
 }));
 return changed;
}
// Nach dem Ändern der Abschnitte eines Sets: an den Tagen, an denen es steht, nachziehen (gleicher Platz, neuer Text;
// weggefallene verschwinden, neue kommen unter den letzten).
function refreshHeadSet(set) {
 const days = [...new Set((state.dayHeads || []).filter(h => h.set === set.id).map(h => h.day))];
 days.forEach(day => {
  const placed = setHeadsOn(set, day);
  placed.forEach((h, i) => { if (i < set.heads.length) setDayHeadText(h, set.heads[i]); else dropDayHeads(x => x !== h); });
  const last = placed.length ? placed[Math.min(placed.length, set.heads.length) - 1] : null;
  set.heads.slice(placed.length).forEach((text, i) => addDayHead(text, day, last ? last.order + (i + 1) / (set.heads.length + 1) : nextTodayOrder() + i, set.id));
 });
}
// Sets, die an einem Wochentag zusammen an sind (für den Hinweis beim Kombinieren)
const headSetsOnWeekday = weekday => headSets().filter(set => set.on && set.heads.length && headSetDays(set).includes(weekday));
// Set löschen, mit seinen Abschnitten an allen Tagen
function deleteHeadSet(id) {
 dropDayHeads(h => h.set !== id);
 Object.values(state.tasks).forEach(task => {
  if (task.headPlace && id in task.headPlace) { delete task.headPlace[id]; if (!Object.keys(task.headPlace).length) delete task.headPlace; }
 });
 state.headSets = headSets().filter(s => s.id !== id);
 if (!state.headSets.length) delete state.headSets;
}
// Ein wiederholtes To-Do wurde an einem Tag gezogen. Es merkt sich den Abschnitt eines Sets direkt darüber (oder
// keinen), und an den folgenden Tagen mit diesem Set rückt es in denselben Abschnitt, außer an Tagen, an denen es von
// Hand woanders hingezogen wurde. Das gilt heute immer und an einem kommenden Tag, solange es noch in keinem Abschnitt
// einsortiert ist. Ist es schon einsortiert, gilt das Ziehen an einem kommenden Tag nur dort (der Tag ist dann von Hand
// platziert).
function followHeadPlace(task, day, headAbove) {
 if (!isRepeating(task)) return;
 const today = todayKey();
 const daySets = headSets().filter(s => setHeadsOn(s, day).length);
 const first = day > today && !daySets.some(s => task.headPlace && s.id in task.headPlace);
 const hand = (task.headHand || []).filter(key => key >= today && key !== day);
 if (day > today && !first) hand.push(day);
 if (hand.length) task.headHand = hand.sort(); else delete task.headHand;
 if (day > today && !first) return;
 forgetHeadPlace(task, daySets);
 const set = headAbove && headAbove.set && getHeadSet(headAbove.set);
 if (!set) return;
 const index = setHeadsOn(set, day).indexOf(headAbove);
 if (index < 0) return;
 forgetHeadPlace(task, headSets().filter(s => headSetsMeet(s, set)));
 task.headPlace = { ...task.headPlace, [set.id]: index };
 [...new Set([todayKey(), ...planWindow()])].filter(key => key > day).forEach(key => {
  const head = setHeadsOn(set, key)[index];
  if (head && !head.gone && !hand.includes(key)) putInSection(task, key, head);
 });
}
// Gelten zwei Sets an mindestens einem gemeinsamen Wochentag? Dann steht ein To-Do nur in einem von beiden.
const headSetsMeet = (a, b) => headSetDays(a).some(d => headSetDays(b).includes(d));
// Gemerkte Abschnitte dieser Sets vergessen
function forgetHeadPlace(task, sets) {
 if (!task.headPlace) return;
 sets.forEach(set => delete task.headPlace[set.id]);
 if (!Object.keys(task.headPlace).length) delete task.headPlace;
}
// Gemerkter Abschnitt eines Sets (Nummer) oder null
function headPlaceIn(task, set) {
 const at = task.headPlace && task.headPlace[set.id];
 return Number.isInteger(at) && at < set.heads.length ? at : null;
}
// Abschnitt eines wiederholten To-Dos in den Einstellungen gewählt (index = Nummer im Set, null = keiner): gilt heute
// und an allen folgenden Tagen mit diesem Set, auch an Tagen, an denen es von Hand platziert wurde. Ohne Abschnitt
// steht es wieder unten im Tag.
function setHeadPlace(task, set, index) {
 if (!isRepeating(task)) return;
 const days = [...new Set([todayKey(), ...planWindow()])].filter(day => setHeadsOn(set, day).length);
 const hand = (task.headHand || []).filter(day => !days.includes(day));
 if (hand.length) task.headHand = hand; else delete task.headHand;
 forgetHeadPlace(task, index === null ? [set] : headSets().filter(s => headSetsMeet(s, set)));
 if (index !== null) task.headPlace = { ...task.headPlace, [set.id]: index };
 days.forEach(day => {
  const head = index === null ? null : setHeadsOn(set, day)[index];
  if (head && !head.gone) putInSection(task, day, head);
  else if (index !== null) return;
  else if (task.today && !task.done && shownDayOf(task) === day) placeInDay(task, nextTodayOrder());
  else if (task.repOrder) { delete task.repOrder[day]; if (!Object.keys(task.repOrder).length) delete task.repOrder; }
 });
}
// Vergangene Tage: ihre Abschnitte verschwinden
function dropPastDayHeads(today = todayKey()) {
 if (state.dayHeads) dropDayHeads(h => h.day >= today);
}

/* ---------- Ort: in welchem Bereich und welcher Kategorie ein To-Do steht ----------
   Ein eigener Bereich (task.cat) gewinnt. Ohne eigenen erbt das To-Do Bereich und Kategorie
   von seinen Zielen. Orte werden als Text „bereichId|kategorieId“ weitergereicht,
   z. B. „arbeit|akq“. Leer („|“) = „Ohne Bereich“. */

// In welchem Bereich (oder welchen Bereichen) ein To-Do angezeigt wird (Liste von IDs)
function bereicheOf(task) {
 // Karten haben ihren Ort, To-Dos stehen dort, wo ihre Karte steht
 if (isCard(task)) return task.cat && getBereich(task.cat) ? [task.cat] : [];
 if (cardOf(task)) return bereicheOf(cardOf(task));
 if (task.cat && getBereich(task.cat)) return [task.cat];
 const found = new Set();
 goalsOf(task.id).forEach(goal => {
  if (goal.cat && getBereich(goal.cat)) found.add(goal.cat);
 });
 return [...found];
}
// In welcher Kategorie eines Bereichs ein To-Do angezeigt wird:
// die eigene, sonst die vom Ziel geerbte, sonst die erste des Bereichs
function kategorieIn(task, bereichId, seen = new Set()) {
 const bereich = getBereich(bereichId);
 if (!bereich || !bereich.subs.length) return '';
 const firstKategorie = (bereich.subs.find(k => !k.inbox) || bereich.subs[0]).id;
 if (!isCard(task) && cardOf(task)) return kategorieIn(cardOf(task), bereichId, seen);
 if (isCard(task)) return task.cat === bereichId && bereich.subs.some(k => k.id === task.area) ? task.area : firstKategorie;
 if (seen.has(task.id)) return firstKategorie;
 seen.add(task.id);
 if (task.cat === bereichId && bereich.subs.some(k => k.id === task.area)) return task.area;
 if (task.cat !== bereichId) {
  for (const parent of parentsOf(task.id)) {
   if (bereicheOf(parent).includes(bereichId)) return kategorieIn(parent, bereichId, seen);
  }
 }
 return firstKategorie;
}
// Gehört ein To-Do in diesen Bereich (und, falls angegeben, diese Kategorie)?
// bereichId '' = „Ohne Bereich“
function isIn(task, bereichId, kategorieId = '') {
 if (!bereichId) return !bereicheOf(task).length;
 return bereicheOf(task).includes(bereichId) && (!kategorieId || kategorieIn(task, bereichId) === kategorieId);
}
// Die Sammlung eines Bereichs (undefined, wenn sie früher einmal gelöscht wurde)
const sammlungOf = bereich => bereich && (bereich.subs || []).find(k => k.inbox);
// Ausgeblendete Kategorien, die man über das Menü am Pfeil gerade trotzdem ansieht (IDs). Nur auf diesem Gerät und nur,
// bis der Bereich zugeklappt wird oder man in den Tagesplan wechselt (endPeeks).
const peekedColumns = new Set();
// Die sichtbaren Spalten eines Bereichs: seine Kategorien ohne die ausgeblendeten (ist nur Ausgeblendetes da, dann
// dieses), oder eine einzige Spalte, wenn er keine hat
function columnsOf(bereich) {
 const subs = bereich && bereich.subs ? bereich.subs : [];
 const shown = subs.filter(k => !k.hidden || peekedColumns.has(k.id));
 if (shown.length) return shown;
 if (subs.length) return [...subs];
 return [{ id: '', name: bereich ? bereich.name : '' }];
}
// Eingangsort eines Bereichs. Die eine Regel für alles, was ohne genaue Kategorie in einen Bereich kommt
// (Schnelleingabe mit Bereichswahl, runder „+“-Knopf, Eingabe im Tagesplan, Karte oder To-Do auf eine Bereich-Leiste
// ziehen): die Sammlung, auch wenn sie ausgeblendet ist, sonst die erste sichtbare Spalte. Gibt die Kategorie-ID zurück
// ('' = Bereich ohne Kategorien).
function eingangOf(bereich) {
 if (!bereich) return '';
 return (sammlungOf(bereich) || columnsOf(bereich)[0]).id || '';
}
// Alle Bereiche, dazu „Ohne Bereich“, falls es To-Dos oder Zwischenüberschriften ohne Bereich gibt
function visibleBereiche() {
 const list = state.cats.map(bereich => ({ ...bereich }));
 if (allTasks().some(task => !bereicheOf(task).length) || colHeadsIn('').length) {
  list.push({ id: '', name: 'Ohne Bereich', color: GRAY, subs: [] });
 }
 return list;
}
// Reihenfolge auf dem Bildschirm. Der aufgeklappte Bereich steht immer oben, die übrigen in der
// gespeicherten Reihenfolge (state.cats, anfangs so, wie man sie angelegt hat; per Ziehen änderbar).
// Die gespeicherte Reihenfolge selbst ändert sich beim Aufklappen nicht.
function displayedBereiche() {
 const list = visibleBereiche();
 // Desktop: mehrere Bereiche können offen sein, alle bleiben in der gespeicherten Reihenfolge stehen
 if (!isNarrow()) return list;
 const open = list.find(b => b.id === state.openCat);
 return open ? [open, ...list.filter(b => b !== open)] : list;
}
// Bereich `id` in der gespeicherten Reihenfolge vor den Bereich `beforeId` setzen, so wie er auf dem
// Bildschirm vor ihm abgelegt wurde (null = ans Ende). Liegt der aufgeklappte Bereich oben und wird davor
// abgelegt, kommt der gezogene ganz nach vorne. Gibt true zurück, wenn sich etwas geändert hat.
function moveBereich(id, beforeId) {
 const bereich = getBereich(id);
 if (!bereich || beforeId === id) return false;
 const before = state.cats.map(b => b.id);
 const others = state.cats.filter(b => b.id !== id);
 // Desktop : Offene Bereiche rücken nicht nach oben, also gilt die gespeicherte Reihenfolge ohne Ausnahme
 const openId = isNarrow() ? state.openCat : null;
 let at;
 if (beforeId && beforeId === openId && openId !== id) at = 0;
 else if (beforeId && others.some(b => b.id === beforeId)) at = others.findIndex(b => b.id === beforeId);
 else {
  // Ans Ende der Leisten: hinter den letzten Bereich, der unten als Leiste steht
  const lastBar = others.filter(b => b.id !== openId).at(-1);
  at = lastBar ? others.indexOf(lastBar) + 1 : others.length;
 }
 others.splice(at, 0, bereich);
 if (others.every((b, i) => b.id === before[i])) return false;
 undoSnapshot = snapshot();
 state.cats = others;
 save();
 render();
 toast(openId === id && others.length > 1
  ? `„${esc(bereich.name)}“ verschoben. Solange er offen ist, steht er oben.`
  : `„${esc(bereich.name)}“ verschoben.`, true);
 return true;
}
// Ort eines To-Dos als Text „bereichId|kategorieId“
function placeOf(task) {
 const bereichId = bereicheOf(task)[0] || '';
 return bereichId + '|' + (bereichId ? kategorieIn(task, bereichId) : '');
}
// Lesbarer Name eines Orts, z. B. „Arbeit · Akquise“
// Kategorien können ein Symbol vor dem Namen haben (kategorie.icon, optional).
// Dezente Linien-Symbole (SVG, 24er-Raster), sie nehmen die Farbe des Bereichs an.
const KATEGORIE_ICONS = {
 briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>',
 mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
 phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
 money: '<circle cx="12" cy="12" r="9"/><path d="M15 9a3.5 3.5 0 1 0 0 6M8 11h5M8 13h5"/>',
 chart: '<path d="M4 4v16h16"/><path d="M8 16v-4M12 16V8M16 16v-6"/>',
 pen: '<path d="M14 4l6 6L9 21H3v-6z"/><path d="M12 6l6 6"/>',
 calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
 checklist: '<path d="M10 6h10M10 12h10M10 18h10"/><path d="M3.5 6l1.5 1.5L7.5 5M3.5 12l1.5 1.5 2.5-2.5M3.5 18l1.5 1.5 2.5-2.5"/>',
 megaphone: '<path d="M3 10v4l12 5V5z"/><path d="M15 9a3 3 0 0 1 0 6M6 15l1 5h3l-1-4"/>',
 bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/>',
 wrench: '<path d="M15 4a5 5 0 0 0-4.6 6.9L4 17.3V20h2.7l6.4-6.4A5 5 0 0 0 20 9l-3 1-2-2 1-3z"/>',
 laptop: '<rect x="5" y="5" width="14" height="10" rx="1.5"/><path d="M3 19h18"/>',
 receipt: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h7M9 16h7"/>',
 box: '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>',
 home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10M10 20v-6h4v6"/>',
 sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16v4M17 18h4"/>',
 cart: '<path d="M3 4h2l2.5 11h11L21 8H6.5"/><circle cx="9" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/>',
 pot: '<path d="M4 10h16v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M2 10h20M9 4v3M12 3v4M15 4v3"/>',
 leaf: '<path d="M5 19c0-9 5-14 15-14 0 10-5 15-14 15"/><path d="M5 19l8-8"/>',
 heart: '<path d="M12 20s-8-4.6-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.4 12 20 12 20z"/>',
 activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
 pill: '<rect x="2.5" y="8.5" width="19" height="7" rx="3.5" transform="rotate(-45 12 12)"/><path d="M9.5 9.5l5 5"/>',
 people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
 gift: '<rect x="3" y="8" width="18" height="5" rx="1"/><path d="M5 13v8h14v-8M12 8v13M12 8S10 3 7.5 4.5 9 8 12 8zM12 8s2-5 4.5-3.5S15 8 12 8z"/>',
 pin: '<path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
 book: '<path d="M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0 0 4h13v-2"/>',
 palette: '<path d="M12 3a9 9 0 1 0 0 18c1 0 1.5-.7 1.5-1.5 0-1.2-1-1.5-1-2.5s.7-1.5 1.5-1.5H17a4 4 0 0 0 4-4c0-4.7-4-8.5-9-8.5z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>',
 music: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
 camera: '<path d="M3 8h4l2-3h6l2 3h4v12H3z"/><circle cx="12" cy="13.5" r="3.5"/>',
 star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
 inbox: '<path d="M3 13l3-8h12l3 8v6H3z"/><path d="M3 13h5l1.5 2.5h5L16 13h5"/>',
 // mehr Symbole für Lebens-, Hobby- und Alltagsbereiche
 broom: '<path d="M19 3l-7.5 7.5"/><path d="M11.5 10.5l2 2c-.5 3-2.5 6-5.5 8.5L3 15.5c2.5-3 5.5-5 8.5-5z"/><path d="M6.5 18l2-2M9 20l1.5-1.5"/>',
 paw: '<circle cx="7" cy="10" r="1.8"/><circle cx="10.5" cy="6.5" r="1.8"/><circle cx="14.5" cy="6.5" r="1.8"/><circle cx="18" cy="10" r="1.8"/><path d="M12.5 11.5c-3 0-5.5 3.5-5.5 6 0 1.5 1 2.5 2.5 2.5 1.2 0 2-.6 3-.6s1.8.6 3 .6c1.5 0 2.5-1 2.5-2.5 0-2.5-2.5-6-5.5-6z"/>',
 dumbbell: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
 ball: '<circle cx="12" cy="12" r="9"/><path d="M12 7l4 3-1.5 4.5h-5L8 10z"/><path d="M12 3v4M16 10l4.5-1.5M14.5 14.5l2.5 4M9.5 14.5l-2.5 4M8 10L3.5 8.5"/>',
 bike: '<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l4-7h5l3 7M10 9l3 7h-7M14 6h3"/>',
 car: '<path d="M4 16V12l2-5h12l2 5v4"/><path d="M3 16h18v2H3zM4 12h16"/><circle cx="7.5" cy="18.5" r="1.5"/><circle cx="16.5" cy="18.5" r="1.5"/>',
 plane: '<path d="M10.5 21l1.5-6 6 2 1-2-6.5-4V5a1.5 1.5 0 0 0-3 0v6L3 15l1 2 6-2-1.5 6z"/>',
 sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
 umbrella: '<path d="M3 12a9 9 0 0 1 18 0z"/><path d="M12 12v6.5a2 2 0 0 0 4 0M12 3V2"/>',
 gamepad: '<path d="M7 8h10a5 5 0 0 1 5 5v1.5a3 3 0 0 1-5.4 1.8L15 14H9l-1.6 2.3A3 3 0 0 1 2 14.5V13a5 5 0 0 1 5-5z"/><path d="M7 11v3M5.5 12.5h3"/><circle cx="16" cy="11.5" r=".6"/><circle cx="18" cy="13.5" r=".6"/>',
 film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 8h4M3 12h4M3 16h4M17 8h4M17 12h4M17 16h4"/>',
 coffee: '<path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 10h1.5a2.5 2.5 0 0 1 0 5H17M8 3v3M12 3v3"/>',
 bed: '<path d="M3 19V6M3 14h18v5M21 14v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="11" r="2"/>',
 shirt: '<path d="M8 3l-5 3 2 4 3-1v12h8V9l3 1 2-4-5-3a4 4 0 0 1-8 0z"/>',
 baby: '<circle cx="12" cy="12" r="9"/><circle cx="9" cy="11" r=".6"/><circle cx="15" cy="11" r=".6"/><path d="M9.5 15a3.5 3.5 0 0 0 5 0M12 3c1 1.5.5 3-1 3"/>',
 school: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2.5 9 2.5 12 0v-5M22 9v6"/>',
 piggy: '<path d="M5 11a7 6 0 0 1 12-3l3-1v4l1 1v3l-2 .5-1.5 2.5V20h-3v-1.5h-4V20h-3v-2.5A6 6 0 0 1 5 11z"/><path d="M10 7.5h3"/><circle cx="15.5" cy="11" r=".6"/>',
 trash: '<path d="M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3"/>',
 flower: '<path d="M8.7 7.9A3.7 3.7 0 1 1 15.3 7.9A3.7 3.7 0 1 1 17.3 14.1A3.7 3.7 0 1 1 12 18A3.7 3.7 0 1 1 6.7 14.1A3.7 3.7 0 1 1 8.7 7.9z"/><circle cx="12" cy="12.4" r="2.2"/>',
 tree: '<path d="M12 3l6 8h-3l4 5H5l4-5H6z"/><path d="M12 16v5"/>',
 mountain: '<path d="M2 20l7-12 4 6 3-4 6 10z"/><path d="M7.5 10.5l1.5 1.5 1.5-1.5"/>',
 tooth: '<path d="M7 3c-2.5 0-4 2-4 4.5 0 3 2 4 2.5 7S6.5 21 8 21s1.5-5 4-5 2.5 5 4 5 2-3.5 2.5-6.5S21 10.5 21 7.5 19.5 3 17 3c-2 0-3 1-5 1S9 3 7 3z"/>',
 globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z"/>',
 eye: '<path d="M2 12c2.5-4.5 6-6.5 10-6.5s7.5 2 10 6.5c-2.5 4.5-6 6.5-10 6.5S4.5 16.5 2 12z"/><circle cx="12" cy="12" r="3"/>',
 glasses: '<circle cx="6.5" cy="14.5" r="4"/><circle cx="17.5" cy="14.5" r="4"/><path d="M10.5 13.8a2 2 0 0 1 3 0M2.5 14L5 6.5h2M21.5 14L19 6.5h-2"/>',
 wand: '<path d="M3.5 20.5L14 10"/><path d="M16 2.5l1.3 4.2L21.5 8l-4.2 1.3L16 13.5l-1.3-4.2L10.5 8l4.2-1.3z"/><path d="M6 4v4M4 6h4"/>',
 unicorn: '<path d="M13.5 6.5L20.5 2 17 8.5"/><path d="M10 4l1 3C6.5 8 4 12 4 21h9c-.5-2.5 0-4 1-5.5l3 1.5c1.2.6 2.5.2 3.2-1l.8-1.5L17 8.5 13.5 6.5 10 4z"/><circle cx="14" cy="11" r=".6"/>',
 relax: '<circle cx="12" cy="5" r="2.5"/><path d="M4 15.5l3-1.5 1.5-3.5h7L17 14l3 1.5"/><path d="M9 11v5l-4.5 2a1.3 1.3 0 0 0 .5 2.5h14a1.3 1.3 0 0 0 .5-2.5L15 16v-5"/>',
 kiss: '<path d="M2.5 11.5C5.5 9 7.5 6 9.5 6c1 0 1.7.4 2.5 1.2C12.8 6.4 13.5 6 14.5 6c2 0 4 3 7 5.5-2.5 4-5.5 6.5-9.5 6.5s-7-2.5-9.5-6.5z"/><path d="M2.5 11.5c3.5 0 5.5-.8 7-.8 1 0 1.5.6 2.5.6s1.5-.6 2.5-.6c1.5 0 3.5.8 7 .8"/>',
 video: '<rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M10 9v6l5-3z"/>',
 openbook: '<path d="M12 7c-2-1.7-5-2.5-9-2.5v13c4 0 7 .8 9 2.5 2-1.7 5-2.5 9-2.5v-13c-4 0-7 .8-9 2.5zM12 7v13"/>',
 couch: '<path d="M4.5 10V8A2.5 2.5 0 0 1 7 5.5h10A2.5 2.5 0 0 1 19.5 8v2M12 5.5V14"/><path d="M6 14v-2a2 2 0 1 0-4 0v6h20v-6a2 2 0 1 0-4 0v2zM5 18v2M19 18v2"/>',
 code: '<path d="M7.5 7l-5 5 5 5M16.5 7l5 5-5 5M14 4.5l-4 15"/>',
 hammer: '<path d="M12.5 8.5L3.5 17.5a2.1 2.1 0 0 0 3 3l9-9"/><path d="M8.5 4.5c3-1.5 6-1.5 8.5 1L20 8.5l1.5-.5v3.5L18 15l-2.5-3.5-3-3C11.5 6.5 10.5 5.3 8.5 4.5z"/>',
 witchbroom: '<g transform="rotate(45 12 12)"><path d="M12-2v8.5M9.5 6.5h5v3h-5z"/><path d="M9.5 9.5C6.5 12 6 15.5 7 20.5l2.5-1.7L12 21.5l2.5-2.7 2.5 1.7c1-5 .5-8.5-2.5-11"/></g>',
 pushbroom: '<path d="M20 2.5l-8 10"/><rect x="3" y="12.5" width="16" height="3.5" rx="1"/><path d="M5 16v5M8.5 16v5M12 16v5M15.5 16v5"/>',
 sewing: '<path d="M3 21L14.5 9.5"/><ellipse cx="17" cy="7" rx="2" ry="3.6" transform="rotate(45 17 7)"/><path d="M17 7c5 3 5.5 7 3 8.5s-5-.5-6.5 1.5 0 4 2 4"/>',
 candle: '<path d="M12 1.8c1.8 2 2.7 3 2.7 4.3a2.7 2.7 0 0 1-5.4 0c0-1.3.9-2.3 2.7-4.3z"/><path d="M12 8.8v2.7M8.5 21v-8A1.5 1.5 0 0 1 10 11.5h4a1.5 1.5 0 0 1 1.5 1.5v8M5 21h14"/>',
 cake: '<path d="M4 20.5V13a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v7.5M2.5 20.5h19"/><path d="M4 15c1.3 1.6 2.7 1.6 4 0 1.3 1.6 2.7 1.6 4 0 1.3 1.6 2.7 1.6 4 0 1.3 1.6 2.7 1.6 4 0"/><path d="M7.5 11V7.5M12 11V7.5M16.5 11V7.5M7.5 4v.3M12 4v.3M16.5 4v.3"/>',
 givinghand: '<path d="M2 14.5h2.5c1.5-1.3 3-2 4.5-2h4.5a1.75 1.75 0 0 1 0 3.5H10"/><path d="M15 15l4-3.2a1.7 1.7 0 0 1 2.2 2.6l-5.7 5.1c-.8.7-1.6 1-2.6 1H2"/><rect x="9" y="3" width="6.5" height="6" rx="1"/>',
 brain: '<path d="M12 5.5a3 3 0 0 0-5.7-.9A3.3 3.3 0 0 0 3.8 9a3.6 3.6 0 0 0 0 6 3.3 3.3 0 0 0 3 4.5 2.8 2.8 0 0 0 5.2-1zM12 5.5a3 3 0 0 1 5.7-.9A3.3 3.3 0 0 1 20.2 9a3.6 3.6 0 0 1 0 6 3.3 3.3 0 0 1-3 4.5 2.8 2.8 0 0 1-5.2-1"/><path d="M7 9.5c1.5 0 2.2.8 2.2 2.2M7.5 15.5c.3-1 1-1.5 2-1.5M17 9.5c-1.5 0-2.2.8-2.2 2.2M16.5 15.5c-.3-1-1-1.5-2-1.5"/>',
 raccoon: '<path d="M3.5 9V5.5a2.2 2.2 0 0 1 3.5-1.8L8.7 5a11 11 0 0 1 6.6 0L17 3.7a2.2 2.2 0 0 1 3.5 1.8V9c1 1.5 1.7 3.3 1.7 5-2 .4-3 1.3-4.2 2.7C16.3 18.8 14.3 20.5 12 20.5s-4.3-1.7-6-3.8C4.8 15.3 3.8 14.4 1.8 14c0-1.7.7-3.5 1.7-5z"/><path d="M9 11.2L5.5 13M15 11.2l3.5 1.8" stroke-width="3.6"/><path d="M12 5v3.5"/><path d="M11.7 17h.6" stroke-width="2.2"/>',
 leaftree: '<path d="M8 16a4 4 0 0 1-3.5-6A4 4 0 0 1 7.5 5a5 5 0 0 1 9 0 4 4 0 0 1 3 5A4 4 0 0 1 16 16z"/><path d="M12 21.5V10.5M12 14l3-2.5"/>',
 carrot: '<path d="M14.5 9.5c-2.5-2.5-6-1.5-7.5 1.5L3 21l10-4c3-1.5 4-5 1.5-7.5z"/><path d="M14.5 9.5c-1-2.5-.5-5 1-7 1.5 1.3 2 2.7 1.7 4.3 1.6-.3 3 .2 4.3 1.7-2 1.5-4.5 2-7 1z"/><path d="M7.5 11.5l2 2M10.5 18l-2-2"/>',
 sprout: '<path d="M12 21v-9"/><path d="M12 12c0-4-2.5-6.5-8.5-6.5C3.5 10 6.5 12 12 12zM12 14c0-4 2.5-6 8.5-6 0 4-3 6-8.5 6z"/><path d="M5 21h14"/>'
};
// Früher gewählte Emojis zeigen das passende Linien-Symbol (gespeichert bleibt, was da ist)
const EMOJI_ICONS = { '💼': 'briefcase', '📞': 'phone', '💰': 'money', '📊': 'chart', '📝': 'pen', '📅': 'calendar', '📣': 'megaphone',
 '💡': 'bulb', '🛠️': 'wrench', '💻': 'laptop', '🏠': 'home', '🧹': 'broom', '🛒': 'cart', '🍳': 'pot', '🌱': 'leaf', '🐾': 'paw',
 '❤️': 'heart', '🏃': 'activity', '🧘': 'heart', '💊': 'pill', '👨‍👩‍👧': 'people', '🎉': 'gift', '✈️': 'plane', '🚗': 'car', '📚': 'book',
 '🎨': 'palette', '🎵': 'music', '📷': 'camera', '⚽': 'ball', '🧾': 'receipt', '📦': 'box', '📥': 'inbox' };
const iconKey = kategorie => kategorie && kategorie.icon ? (KATEGORIE_ICONS[kategorie.icon] ? kategorie.icon : EMOJI_ICONS[kategorie.icon] || '') : '';
const iconSvg = key => `<svg class="kico" viewBox="0 0 24 24" aria-hidden="true">${KATEGORIE_ICONS[key]}</svg>`;
const katName = kategorie => kategorie.name;
// Name mit Symbol davor, für Reiter und Spaltenkopf (HTML)
const katLabelHtml = kategorie => (iconKey(kategorie) ? iconSvg(iconKey(kategorie)) : '') + esc(kategorie.name);
// Symbol auf einem Knopf, der die Auswahl öffnet („–“ = noch keins)
const symbolHtml = icon => icon && KATEGORIE_ICONS[icon] ? iconSvg(icon) : '<span class="nosym">–</span>';
function iconPickerHtml(selected = '', color = '') {
 const key = iconKey({ icon: selected });
 return `<div class="icons" role="radiogroup" aria-label="Symbol"${color ? ` style="--c:${color}"` : ''}>`
  + `<label class="noicon" title="Kein Symbol"><input type="radio" name="icon" value=""${key ? '' : ' checked'}>–</label>`
  + Object.keys(KATEGORIE_ICONS).map(k => `<label title="${k}"><input type="radio" name="icon" value="${k}"${k === key ? ' checked' : ''}>${iconSvg(k)}</label>`).join('')
  + '</div>';
}
function placeName(bereichId, kategorieId) {
 const bereich = getBereich(bereichId);
 if (!bereich) return 'Ohne Bereich';
 const kategorie = bereich.subs.find(k => k.id === kategorieId);
 return bereich.name + (kategorie ? ' · ' + katName(kategorie) : '');
}
// Der gerade sichtbare Ort, als Vorbelegung für „Neues To-Do“
function currentPlace() {
 // Desktop: zuletzt angeklickte Spalte eines anderen offenen Bereichs (deskTarget)
 if (deskTarget && !isNarrow() && openBereichIds().includes(deskTarget.cat)
  && columnsOf(getBereich(deskTarget.cat)).some(k => k.id && k.id === deskTarget.area)) return deskTarget.cat + '|' + deskTarget.area;
 const bereichId = state.openCat ?? (state.cats[0] ? state.cats[0].id : '');
 const bereich = getBereich(bereichId);
 const kategorie = bereich && bereich.subs.length
  ? columnsOf(bereich)[Math.min(currentColumn, columnsOf(bereich).length - 1)]
  : null;
 return (bereichId || '') + '|' + (kategorie && kategorie.id ? kategorie.id : '');
}
// Farbe eines To-Dos = Farbe seines Bereichs (grau ohne Bereich)
function colorOf(task) {
 const bereich = getBereich(bereicheOf(task)[0]);
 return bereich ? bereich.color : GRAY;
}
