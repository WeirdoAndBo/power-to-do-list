// Meine Power-Liste, Teil 20: Früheren Stand zurückholen (Menü ⋯ → Datensicherung).
// Alle Teile teilen sich einen Namensraum; die Reihenfolge steht in index.html (siehe DEVELOPING.md).
/* ---------- Früheren Stand zurückholen ----------
   Zwei Quellen:
   - Das Daten-Repo der Synchronisation. Jeder Abgleich mit einer Änderung ist dort ein früherer Stand (PowerSync.history).
     Gezeigt wird je Tag der letzte, weitere Uhrzeiten auf Wunsch.
   - Kopien auf diesem Gerät (KOPIEN). Eine entsteht, bevor fünf oder mehr To-Dos auf einmal verschwinden (PowerStore.write).
   Zurückholen heißt normalerweise: nur Fehlendes ergänzen (fehlendes, holeZurueck). Was heute in der Liste steht, bleibt
   unberührt. Die ganze Liste zu ersetzen geht auch, ist aber zugeklappt und fragt nach. Beides ist eine normale Änderung
   von Hand und lässt sich rückgängig machen. */

/* ---------- Kopien auf dem Gerät (IndexedDB, damit der kleine localStorage frei bleibt) ---------- */
const KOPIEN = (() => {
 const KEEP = 10;
 const open = () => new Promise((resolve, reject) => {
  const request = indexedDB.open('powerliste-kopien', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('kopien', { keyPath: 'id' });
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
 });
 // Führt fn mit dem Speicher aus und wartet, bis alles geschrieben ist. Gibt das Ergebnis der Anfrage zurück.
 async function use(mode, fn) {
  const db = await open();
  try {
   return await new Promise((resolve, reject) => {
    const tx = db.transaction('kopien', mode);
    const request = fn(tx.objectStore('kopien'));
    tx.oncomplete = () => resolve(request && request.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
   });
  } finally { db.close(); }
 }
 const all = async () => (await use('readonly', store => store.getAll())).sort((a, b) => b.id - a.id);
 async function add(text, lost) {
  if (!text) return;
  await use('readwrite', store => store.put({ id: Date.now(), text, lost }));
  const old = (await all()).slice(KEEP);
  if (old.length) await use('readwrite', store => { old.forEach(copy => store.delete(copy.id)); });
 }
 return { all, add };
})();
PowerStore.onShrink = (text, lost) => { KOPIEN.add(text, lost).catch(() => {}); };

/* ---------- Was fehlt heute? ---------- */
const echteTodos = data => Object.values(data.tasks).filter(t => t && t.kind !== 'card');
// Alles, was in `old` steht und heute nicht mehr: To-Dos, Themenkarten ohne To-Dos und „Später einsortieren“.
// Ergebnis: [{ id, t, done, ort }], ort = lesbarer Platz
function fehlendes(old) {
 const cards = new Set(echteTodos(old).map(t => t.in));
 const gone = Object.values(old.tasks).filter(t => t && !state.tasks[t.id] && !hatNeueId(t.id) && (t.kind !== 'card' || (hasHead(t) && !cards.has(t.id))));
 const ort = task => {
  const card = task.kind === 'card' ? task : old.tasks[task.in];
  const bereich = card && old.cats.find(b => b.id === card.cat);
  const kategorie = bereich && bereich.subs.find(k => k.id === card.area);
  return [bereich ? bereich.name : 'Ohne Bereich', kategorie && kategorie.name, task.kind !== 'card' && card && card.t].filter(Boolean).join(' · ');
 };
 const inbox = (old.inbox || []).filter(item => !state.inbox.some(x => x.id === item.id));
 return [...gone.map(t => ({ id: t.id, t: t.t, done: !!t.done, ort: ort(t) })), ...inbox.map(item => ({ id: item.id, t: item.t, done: false, ort: 'Später einsortieren' }))];
}
// Setzt die gewählten IDs aus `old` wieder in die Liste ein. Fehlen inzwischen Karte, Kategorie oder Bereich, kommen sie mit.
function holeZurueck(old, ids) {
 const chosen = new Set(ids);
 const copy = value => JSON.parse(JSON.stringify(value));
 const platz = (bereichId, kategorieId) => {
  const oldBereich = old.cats.find(b => b.id === bereichId);
  if (!oldBereich) return;
  let bereich = getBereich(bereichId);
  if (!bereich) {
   bereich = { ...copy(oldBereich), subs: copy(oldBereich.subs.filter(k => k.inbox)) };
   state.cats.push(bereich);
  }
  const oldKategorie = oldBereich.subs.find(k => k.id === kategorieId);
  if (oldKategorie && !bereich.subs.some(k => k.id === kategorieId)) {
   const kategorie = copy(oldKategorie);
   delete kategorie.geteilt;  // zurückgeholt gehört sie nur dir
   delete kategorie.mit;
   bereich.subs.push(kategorie);
  }
 };
 // Nicht wieder in den Tagesplan von damals
 const add = task => {
  state.tasks[task.id] = { ...copy(task), today: false, todayBy: null, todayDay: null };
  delete state.tasks[task.id].vor;
 };
 undoSnapshot = snapshot();
 Object.values(old.tasks).filter(task => chosen.has(task.id) && !state.tasks[task.id]).forEach(task => {
  add(task);
  const oldCard = task.kind === 'card' ? task : old.tasks[task.in];
  if (oldCard && !state.tasks[oldCard.id]) add(oldCard);
  const card = oldCard && state.tasks[oldCard.id];
  if (card) platz(card.cat, card.area);
 });
 // Ketten nur zu To-Dos, die es gibt
 chosen.forEach(id => { const task = state.tasks[id]; if (task) task.needs = (task.needs || []).filter(x => state.tasks[x]); });
 (old.inbox || []).filter(item => chosen.has(item.id) && !state.inbox.some(x => x.id === item.id))
  .forEach(item => state.inbox.push({ ...copy(item), ctx: item.ctx && state.tasks[item.ctx] ? item.ctx : null }));
 save();
 render();
}

/* ---------- Popups ---------- */
const RH_PFEIL = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
const rhUhr = when => when.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
const rhMitternacht = when => new Date(when.getFullYear(), when.getMonth(), when.getDate());
function rhTag(when) {
 const days = Math.round((rhMitternacht(new Date()) - rhMitternacht(when)) / 864e5);
 return days === 0 ? 'Heute' : days === 1 ? 'Gestern' : when.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
}
const rhZeile = (value, title, sub) => `<button type="button" class="rhrow" data-v="${esc(value)}"><span><b>${title}</b><small>${sub}</small></span>${RH_PFEIL}</button>`;
const rhOffen = data => { const n = echteTodos(data).filter(t => !t.done).length; return `${n} offene${n === 1 ? 's' : ''} To-Do${n === 1 ? '' : 's'}`; };
// Verständlicher Fehlertext, auch für Stände von vor einem Passwortwechsel
const rhFehler = error => error.code === 'passwort' ? 'Dieser Stand ist mit einem früheren Passwort verschlüsselt.' : PowerSync.explain(error);

/* Am Desktop steht alles rechts wie das Seitenpanel (19), die Liste rückt zur Seite. body.rhseite gilt, bis man fertig ist,
   damit sie beim Weiterklicken nicht hin- und herspringt. */
async function rueckholDialog() {
 if (menuSeite) return rueckholen();  // im Panel des Menüs (22), das kümmert sich selbst um den Platz
 const platz = on => {
  document.body.classList.toggle('rhseite', on);
  fitColumns();
  fitDayColumns();
  updateColumnEdges();
 };
 platz(true);
 try { await rueckholen(); } finally { platz(false); }
}
async function rueckholen() {
 const DAYS = 7;
 const connected = PowerSync.status.connected;
 const days = [];              // geladene Tage: { sha, when }
 const lists = new Map();      // schon gelesene Stände: Schlüssel → Liste
 const fertig = new Set();      // Schlüssel der fertig gelesenen Stände
 const times = new Map();      // weitere Uhrzeiten eines Tages: sha → { sha, when }
 let more = connected;         // gibt es noch ältere Tage?
 let copies = [];
 try { copies = await KOPIEN.all(); } catch (e) {}

 // Liest einen Stand (nur einmal) und bringt ihn auf das heutige Datenformat
 const read = key => {
  if (!lists.has(key)) {
   lists.set(key, (async () => {
    const data = key.startsWith('k') ? JSON.parse(copies.find(c => 'k' + c.id === key).text) : await PowerSync.history.read(key);
    fertig.add(key);
    return migrate(data);
   })());
   lists.get(key).catch(() => lists.delete(key));
  }
  return lists.get(key);
 };

 const kopie = c => {
  const when = new Date(c.id);
  return rhZeile('k' + c.id, `${rhTag(when)}, ${rhUhr(when)} Uhr`, `Kurz bevor ${c.lost} To-Dos verschwanden. Nur auf diesem Gerät.`);
 };
 let erstes = true;
 for (;;) {
  const answer = modal(`<h2>Früheren Stand zurückholen</h2>
   <p>Tipp auf einen Tag, an dem noch alles da war. Danach suchst du aus, was zurückkommt.</p>
   <details class="rhfold"><summary>So funktioniert es</summary><ol class="synchelp">
    <li><b>Tag wählen.</b> Die App zeigt dir, was damals da war und heute fehlt. Dabei ändert sich noch nichts.</li>
    <li><b>Ankreuzen</b>, was zurück soll.</li>
    <li><b>„Zurückholen“ tippen.</b> Es kommt an seinen alten Platz. Alles andere in deiner Liste bleibt, wie es ist.</li>
   </ol></details>
   ${copies.length ? `<h3>Vor größeren Löschungen</h3><div class="rhlist">${copies.slice(0, 3).map(kopie).join('')}</div>
    ${copies.length > 3 ? `<details class="rhfold"><summary>Ältere Kopien (${copies.length - 3})</summary><div class="rhlist">${copies.slice(3).map(kopie).join('')}</div></details>` : ''}` : ''}
   ${connected ? `<h3>Nach Tagen</h3><div class="rhlist" id="rhtage"></div><p id="rhstatus" role="status"></p>
    <button type="button" class="btn ghost" id="rhmehr" hidden>Ältere Tage zeigen</button>`
   : `<p>${copies.length ? 'Weitere Tage gibt es' : 'Frühere Tage gibt es'} nur mit Synchronisation. Ohne sie hebt die App hier eine Kopie auf, bevor fünf oder mehr To-Dos auf einmal verschwinden.</p>`}`, { seitlich: true });
  if (erstes && !menuSeite) $('#modal .box').classList.add('herein');
  erstes = false;
  if (connected) listDays($('#modal .box'));
  const r = await answer;
  if (!r.v) return;
  if (!(await openStand(r.v))) return;
 }

 // Füllt die Liste der Tage: erst die Tage selbst, dann nach und nach die Anzahl der To-Dos
 function listDays(box) {
  const list = box.querySelector('#rhtage'), status = box.querySelector('#rhstatus'), button = box.querySelector('#rhmehr');
  const row = (day, i) => {
   list.insertAdjacentHTML('beforeend', rhZeile(day.sha, rhTag(day.when), `Stand von ${rhUhr(day.when)} Uhr`));
   return list.children[i];
  };
  const count = async (day, i) => {
   const small = list.children[i].querySelector('small');
   try {
    const data = await read(day.sha);
    small.textContent = `${rhOffen(data)}, Stand von ${rhUhr(day.when)} Uhr`;
    // Sind bis zum nächsten Stand viele verschwunden, ist dieser hier wahrscheinlich der gesuchte
    const next = i ? await read(days[i - 1].sha).catch(() => null) : state;
    const open = echteTodos(data).filter(t => !t.done);
    const lost = next ? open.filter(t => !next.tasks[t.id]).length : 0;
    if (lost >= 5 && lost * 2 >= open.length) small.insertAdjacentHTML('afterend', '<small class="rhwarn">Danach sind viele To-Dos verschwunden</small>');
   } catch (e) { small.textContent = rhFehler(e); }
  };
  const load = async () => {
   button.hidden = true;
   status.textContent = 'Suche frühere Tage …';
   const from = days.length;
   try {
    while (more && days.length < from + DAYS && box.isConnected) {
     const until = days.length ? new Date(rhMitternacht(days.at(-1).when) - 1000) : new Date(Date.now() + 864e5);
     const day = await PowerSync.history.lastBefore(until);
     if (!day) { more = false; break; }
     days.push(day);
     if (box.isConnected) row(day, days.length - 1);
    }
    status.textContent = days.length ? '' : 'Im Repo gibt es noch keinen früheren Stand.';
   } catch (e) { status.textContent = rhFehler(e); }
   button.hidden = !more;
   for (let i = from; i < days.length && box.isConnected; i++) await count(days[i], i);
  };
  button.onclick = load;
  days.forEach(row);
  if (days.length) { button.hidden = !more; (async () => { for (let i = 0; i < days.length && box.isConnected; i++) await count(days[i], i); })(); }
  else load();
 }

 // Zeigt einen Stand und holt zurück, was gewählt wird. true = wieder zur Übersicht der Tage
 async function openStand(key) {
  let data, when;
  for (;;) {
   when = key.startsWith('k') ? new Date(+key.slice(1)) : (days.find(d => d.sha === key) || times.get(key)).when;
   try {
    // Noch nicht gelesen: solange einen Hinweis im selben Kasten zeigen. Wer ihn schließt, ist fertig
    if (!fertig.has(key)) {
     const laden = modal(`<h2>${rhTag(when)}, ${rhUhr(when)}</h2><p role="status">Lade den Stand …</p>`, { seitlich: true });
     const zu = closeOpenModal;
     const stand = read(key);
     const erst = await Promise.race([laden, stand.then(() => null, () => null)]);
     if (erst) return menuZurueck();
     zu(null);
     await stand;
    }
    data = await read(key);
   } catch (e) { toast(esc(rhFehler(e)), false, true); return true; }
   const gone = fehlendes(data);
   const open = gone.filter(x => !x.done), done = gone.filter(x => x.done);
   const rows = items => items.map(x => `<label class="rhrow"><input type="checkbox" value="${esc(x.id)}"><span>${esc(x.t) || 'Ohne Namen'}<small>${esc(x.ort)}</small></span></label>`).join('');
   const answer = modal(`<h2>${rhTag(when)}, ${rhUhr(when)}</h2>
    <p>Damals: ${rhOffen(data)}. Heute: ${rhOffen(state)}.</p>
    ${key.startsWith('k') ? '' : `<div class="btns" style="justify-content:flex-start;margin-top:8px">${buttonHtml('zeiten', 'Andere Uhrzeit an diesem Tag')}</div>`}
    ${open.length ? `<div class="rhall"><h3>Gelöschtes zurückholen (${open.length})</h3><button type="button" class="btn ghost" id="rhalle">Alle</button></div><div class="rhlist" id="rhoffen">${rows(open)}</div>`
    : '<h3>Es fehlt nichts</h3><p>Alle offenen To-Dos von damals stehen noch in deiner Liste.</p>'}
    ${done.length ? `<details class="rhfold"><summary>Erledigte, die heute fehlen (${done.length})</summary><div class="rhlist">${rows(done)}</div></details>` : ''}
    <details class="rhfold"><summary>Stattdessen die ganze Liste ersetzen</summary>
     <p>Deine Liste sieht danach genau aus wie damals${connected ? ', auch auf deinen anderen Geräten' : ''}. Was seitdem dazugekommen ist, fehlt dann.</p>
     <div class="btns" style="justify-content:flex-start">${buttonHtml('ganz', 'Ganze Liste ersetzen', 'ghost danger')}</div></details>
    <div class="btns">${menuSeite ? '' : buttonHtml('zurueck', 'Zurück', 'ghost')}${buttonHtml('holen', 'Zurückholen', 'pri')}</div>`, { seitlich: true });
   const box = $('#modal .box');
   const chosen = () => [...box.querySelectorAll('.rhrow input:checked')].map(input => input.value);
   const main = box.querySelector('[data-v="holen"]'), all = box.querySelector('#rhalle');
   const openInputs = [...box.querySelectorAll('#rhoffen input')];
   const update = () => {
    const n = chosen().length;
    main.disabled = !n;
    main.textContent = n ? `${n} zurückholen` : 'Zurückholen';
    if (all) all.textContent = openInputs.every(input => input.checked) ? 'Keins' : 'Alle';
   };
   let picked = [];
   box.addEventListener('change', () => { picked = chosen(); update(); });
   if (all) all.onclick = () => {
    const on = !openInputs.every(input => input.checked);
    openInputs.forEach(input => { input.checked = on; });
    picked = chosen();
    update();
   };
   update();
   const r = await answer;
   if (r.v === 'zurueck') return true;
   if (r.v === 'zeiten') {
    const other = await chooseTime(when);
    if (other) key = other;
    else if (menuZu()) return false;
    continue;
   }
   if (r.v === 'holen' && picked.length) {
    holeZurueck(data, picked);
    toast(`${picked.length} To-Do${pluralS(picked.length)} zurückgeholt.`, true, true);
   }
   if (r.v === 'ganz') {
    const q = await modal(`<h2>Ganze Liste ersetzen?</h2><p>Deine Liste wird durch den Stand vom ${when.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}, ${rhUhr(when)} Uhr ersetzt. Gleich danach kannst du es noch rückgängig machen.</p>
     <div class="btns">${buttonHtml('', 'Abbrechen', 'ghost')}${buttonHtml('ok', 'Ersetzen', 'pri danger')}</div>`, { ask: true });
    if (q.v !== 'ok') continue;
    // Was nur dieses Gerät betrifft (Ansicht, offener Bereich, Tageswechsel …), bleibt
    const next = PowerStore.join(PowerStore.split(data), state);
    if (!next.cats.some(b => b.id === next.openCat)) next.openCat = next.cats[0] ? next.cats[0].id : null;
    listeErsetzen(next);
    toast('Früherer Stand ist wieder da.', true, true);
   }
   return !r.v && menuZurueck();
  }
 }

 // Alle Stände eines Tages zur Auswahl. Gibt den Schlüssel des gewählten zurück oder null
 async function chooseTime(when) {
  const start = rhMitternacht(when);
  let list;
  try { list = await PowerSync.history.between(start, new Date(+start + 864e5 - 1000)); } catch (e) { toast(esc(rhFehler(e)), false, true); return null; }
  list.forEach(stand => times.set(stand.sha, stand));
  const r = await modal(`<h2>${rhTag(when)}</h2><p>Jede Zeile ist ein Stand nach einer Änderung, der neueste oben.</p>
   <div class="rhlist">${list.map(stand => rhZeile(stand.sha, `${rhUhr(stand.when)} Uhr`, 'Ansehen')).join('')}</div>`, { seitlich: true });
  return r.v || null;
 }
}
