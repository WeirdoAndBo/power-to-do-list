/* ============================================================================
   Kategorien und Themenkarten mit einer anderen Person teilen, über ein gemeinsames privates GitHub-Repository.

   So funktioniert es:
   - Eine „Verbindung“ gehört zu einer anderen Person: gemeinsames Repo, eigener Token, gemeinsames Passwort. Sie steht in der
     Liste (state.verbindungen) und kommt deshalb über die eigene Synchronisation auf die anderen eigenen Geräte.
   - Eine geteilte Kategorie trägt `geteilt` (Kennung der Freigabe) und `mit` (ID der Verbindung). Sie bleibt ein normaler Teil
     der eigenen Liste und liegt damit auch weiter im eigenen Repo. Zusätzlich wird sie mit dem gemeinsamen Repo abgeglichen.
     Eine geteilte Themenkarte trägt dieselben zwei Felder.
   - Im gemeinsamen Repo liegen, verschlüsselt wie in js/sync.js:
       teilen.json            Namen der Personen und welche Freigaben es gibt
       geteilt-<Kennung>.json eine Datei je geteilter Kategorie oder Themenkarte
   - Zusammengeführt wird mit PowerStore.merge, je To-Do nach Inhalt, Erledigt und Platz getrennt. Privates (Tagesplan,
     Markierungen, eigener Bereich) nimmt PowerStore.sharedDoc vorher heraus.
   - Schutz: Verschwänden in einer Kategorie viele offene To-Dos auf einmal, hält nur ihr Abgleich an (PowerStore.bigLoss).
     Verschwindet die ganze Kategorie aus der eigenen Liste, wird bei der anderen Person nichts gelöscht.

   Der Abgleich läuft unabhängig von js/sync.js, zu denselben Gelegenheiten. Ohne Verbindung passiert hier nichts.
   ============================================================================ */
window.PowerTeilen = (() => {
 const K = PowerSync.kern;
 const INDEX_FILE = 'teilen.json';
 const CACHE_KEY = 'powerliste-teilen';  // zuletzt gelesene Namen und Freigaben je Verbindung, nur auf diesem Gerät
 const AFTER_CHANGE_MS = 4000;
 const EVERY_MS = 30000;  // öfter als bei den eigenen Geräten: Zwei Personen schreiben oft gleichzeitig
 const EMPTY = () => ({ recs: {}, tomb: {} });

 let hooks = null;     // siehe init()
 let running = null;
 let again = false;
 let timer = null;
 let lastRun = 0;
 let cache = (() => { try { return JSON.parse(localStorage.getItem(CACHE_KEY)) || {}; } catch (e) { return {}; } })();
 const errors = {};    // ID der Verbindung oder Kennung der Freigabe → Fehler
 const stopped = {};   // Kennung → { lost, of }: angehalten, bis jemand entscheidet

 const verbindungen = () => (hooks && hooks.getState().verbindungen) || [];
 const verbindung = id => verbindungen().find(v => v.id === id);
 // Alles Geteilte der eigenen Liste: Kategorien [{ teil, mit, name, bereich, kategorie }] und Themenkarten [{ teil, mit, name, karte }]
 function freigaben() {
  const seen = new Set(), state = hooks.getState();
  const karten = Object.entries(PowerStore.places(state).cards).map(([teil, id]) => state.tasks[id])
   .map(karte => ({ teil: karte.geteilt, mit: karte.mit, name: karte.t || 'Themenkarte', karte }));
  return state.cats.flatMap(bereich => (bereich.subs || []).filter(k => k.geteilt && !seen.has(k.geteilt) && seen.add(k.geteilt))
   .map(kategorie => ({ teil: kategorie.geteilt, mit: kategorie.mit, name: kategorie.name, bereich, kategorie }))).concat(karten);
 }
 const active = () => !!hooks && !PowerStore.isTest && verbindungen().length > 0;
 const indexOf = v => (cache[v.id] = cache[v.id] || EMPTY());
 function saveCache() { try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch (e) {} }
 const cfgOf = (v, file) => ({ repo: v.repo, token: v.token, salt: v.salt, key: v.key, iterations: v.iterations, file });

 // Holt und entschlüsselt eine Datei: { doc, sha } oder { doc: null }
 async function load(cfg) {
  const file = await K.getFile(cfg);
  if (!file) return { doc: null };
  if (K.readFrame(file.text).kdf.salt !== cfg.salt) throw K.codeError('passwort');
  return { doc: sauber(await K.unseal(file.text, cfg.key)), sha: file.sha };
 }
 // Die Datei schreibt auch eine andere Person. Kennungen setzt die App ungeprüft in die Ansicht ein, deshalb zählt nur, was
 // wie eine Kennung aussieht. Texte (Titel, Namen, Notizen) sichert die App beim Anzeigen mit esc(…).
 const isId = id => typeof id === 'string' && /^[\w-]{1,80}$/.test(id);
 function sauber(doc) {
  const ok = Object.entries(doc.recs).filter(([key, rec]) => {
   const cut = key.indexOf(':'), id = key.slice(cut + 1), v = rec && rec.v;
   if (!isId(id) || !v || typeof v !== 'object') return false;
   if (key.startsWith('tasks:')) return v.id === id && (v.kind === 'card' || isId(v.in)) && [v.needs, v.soft].every(list => Array.isArray(list) && list.every(isId))
    && (!Array.isArray(v.list) || v.list.every(point => point && (point.id === undefined || isId(point.id))));
   return key.startsWith('colHeads:') ? v.id === id : typeof (key.startsWith('weg:') ? v.von : v.name) === 'string';
  });
  return { recs: Object.fromEntries(ok), tomb: doc.tomb };
 }
 const store = async (cfg, doc, sha) => K.putFile(cfg, await K.seal(doc, cfg), sha);
 // War jemand schneller, noch einmal von vorn (wie in js/sync.js)
 async function retry(fn) {
  for (let attempt = 0; ; attempt++) {
   try { return await fn(); } catch (e) { if (e.code !== 'konflikt' || attempt >= 3) throw e; }
  }
 }
 const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
 const waitUntilFree = async () => { for (let i = 0; i < 600 && hooks.isBusy(); i++) await sleep(500); };

 /* ---------- Namen und Freigaben (teilen.json) ----------
   Einträge person:<ID> = { name } und teil:<Kennung> = { name, von }, bei einer Themenkarte mit art: 'karte'. Ein Löschvermerk bei teil: heißt: Freigabe beendet.
   Steht dazu weg:<Kennung> = { von } da, hat diese Person „Für beide löschen“ gewählt. */
 const readIndex = v => retry(async () => {
  const { doc } = await load(cfgOf(v, INDEX_FILE));
  cache[v.id] = doc ? PowerStore.merge(indexOf(v), doc) : indexOf(v);
  saveCache();
 });
 const writeIndex = v => retry(async () => {
  const cfg = cfgOf(v, INDEX_FILE);
  const { doc, sha } = await load(cfg);
  const mine = EMPTY();
  mine.recs['person:' + v.ich] = { t: v.ichSeit || 0, v: { name: v.ichName } };
  const all = PowerStore.merge(indexOf(v), doc || EMPTY());
  for (const { teil, mit, name, karte } of freigaben()) {
   if (mit !== v.id || ('teil:' + teil) in all.tomb) continue;
   const known = all.recs['teil:' + teil];
   if (!known || known.v.name !== name) mine.recs['teil:' + teil] = { t: Date.now(), v: { name, von: known ? known.v.von : v.ich, ...(karte ? { art: 'karte' } : {}) } };
  }
  const merged = PowerStore.merge(all, mine);
  if (!doc || !PowerStore.sameDoc(merged, doc)) await store(cfg, merged, sha);
  cache[v.id] = merged;
  saveCache();
 });

 /* ---------- Eine Freigabe abgleichen ----------
   mode: undefined = zusammenführen, 'keep' = nach dem Anhalten alles behalten, 'drop' = das Löschen ist gewollt */
 const syncTeil = (v, teil, mode, background) => retry(async () => {
  const cfg = cfgOf(v, `geteilt-${teil}.json`);
  const { doc: remote, sha } = await load(cfg);
  if (!isShared(teil)) return;
  if (remote) await freeIds(remote, teil);
  const local = PowerStore.sharedDoc(hooks.getState(), teil);
  let merged = local;
  if (remote && mode === 'keep') {
   const fuller = PowerStore.openTasks(local).length > PowerStore.openTasks(remote).length;
   merged = fuller ? PowerStore.keepAll(local, remote) : PowerStore.keepAll(remote, local);
  } else if (remote) merged = PowerStore.merge(local, remote);
  delete stopped[teil];
  if (remote && mode !== 'drop') {
   const loss = PowerStore.bigLoss(remote, merged) || PowerStore.bigLoss(local, merged);
   if (loss) { stopped[teil] = loss; throw K.codeError('schwund'); }
  }
  if (!remote || !PowerStore.sameDoc(merged, remote)) await store(cfg, merged, sha);
  await apply(merged, teil, background);
 });
 const isShared = teil => freigaben().some(f => f.teil === teil);
 // Trägt etwas Privates zufällig dieselbe ID wie etwas Geteiltes, bekommt das Private eine neue. Sonst würde es überschrieben.
 async function freeIds(doc, teil) {
  const find = () => {
   const state = hooks.getState(), wo = PowerStore.places(state);
   return Object.keys(doc.recs).filter(key => key.startsWith('tasks:') && wo[key] !== teil).map(key => key.slice(6)).filter(id => state.tasks[id]);
  };
  if (!find().length) return;
  await waitUntilFree();
  hooks.neueIds(find());
 }
 // background: Wird gerade getippt, wartet nur das Anzeigen auf den nächsten Abgleich (whenFree). Abgeschickt ist schon alles.
 async function apply(merged, teil, background) {
  if (background && hooks.isBusy()) {
   const now = isShared(teil) && PowerStore.sharedDoc(hooks.getState(), teil);
   if (now && !PowerStore.sameDoc(PowerStore.merge(now, merged), now)) whenFree();
   return;
  }
  await waitUntilFree();
  if (!isShared(teil)) return;
  await freeIds(merged, teil);
  const current = hooks.getState();
  const localNow = PowerStore.sharedDoc(current, teil);
  // Was sich hier während des Abgleichs geändert hat, bleibt
  const final = PowerStore.merge(localNow, merged);
  if (!PowerStore.sameDoc(final, merged)) again = true;
  if (PowerStore.sameDoc(final, localNow)) return;
  const undo = PowerStore.mark();
  try { hooks.applyState(PowerStore.adoptShared(final, current, teil)); } catch (e) { undo(); throw e; }
  PowerSync.soon();  // auch im eigenen Repo ablegen
 }

 let freeTimer = null;
 function whenFree() {
  clearInterval(freeTimer);
  freeTimer = setInterval(() => { if (!hooks.isBusy()) { clearInterval(freeTimer); run({}, true); } }, 1000);
 }

 /* ---------- Ablauf ---------- */
 async function syncAll(modes, background) {
  for (const v of [...verbindungen()]) {
   try {
    await readIndex(v);
    // Von jemandem beendet: Die Kategorie oder Karte bleibt hier, gehört aber wieder nur zur eigenen Liste
    const ended = freigaben().filter(f => f.mit === v.id && ('teil:' + f.teil) in indexOf(v).tomb);
    if (ended.length) { await waitUntilFree(); ended.forEach(({ teil }) => {
     const weg = indexOf(v).recs['weg:' + teil];
     if (weg && weg.v.von !== v.ich) hooks.fremdGeloescht(teil, nameIn(v, weg.v.von)); else hooks.loesen([teil]);
    }); }
    for (const { teil, mit } of freigaben()) {
     if (mit !== v.id) continue;
     // Eine Freigabe, die nicht geht, hält die anderen nicht auf
     try { await syncTeil(v, teil, modes[teil], background); delete errors[teil]; } catch (e) { errors[teil] = e; if (e.code !== 'schwund') throw e; }
    }
    await writeIndex(v);
    delete errors[v.id];
   } catch (e) { errors[v.id] = e; }
  }
 }
 // Gleicht alles ab. modes = { Kennung: 'keep' | 'drop' }. background = von selbst gestartet. Ergebnis: { ok, errors }
 async function run(modes = {}, background = false) {
  if (!active()) return { ok: false, errors: {} };
  // Eine Rückfrage zum Herausziehen ist noch offen: erst danach geht etwas zur anderen Person
  if (hooks.wartet()) { schedule(1500); return { ok: false, errors: {} }; }
  if (running) {
   again = true;
   if (!Object.keys(modes).length) return running;
   await running;
   return run(modes);
  }
  clearTimeout(timer);
  timer = null;
  running = (async () => {
   try { await syncAll(modes, background); } finally {
    running = null;
    lastRun = Date.now();
    hooks.fertig();
    if (again) { again = false; schedule(1500); }
   }
   return { ok: !Object.keys(errors).length, errors: { ...errors } };
  })();
  return running;
 }
 function schedule(ms) {
  if (!active()) return;
  clearTimeout(timer);
  timer = setTimeout(() => { if (hooks.isMidway()) schedule(3000); else run({}, true); }, ms);
 }

 /* ---------- Verbinden, teilen, beitreten, beenden ---------- */
 // Legt eine Verbindung an oder tritt einer bei. Der Erste legt teilen.json an, beim Zweiten muss das Passwort dazu passen.
 async function verbinden({ repo, token, pass, name }, wiederholen = async () => true) {
  if (!window.crypto || !crypto.subtle) throw K.codeError('keincrypto');
  token = token.trim();
  repo = await K.resolveRepo(repo, token);
  if (verbindungen().some(v => v.repo.toLowerCase() === repo.toLowerCase())) throw K.codeError('doppelt');
  const info = await K.gh({ token }, `/repos/${repo}`);
  if (!info.private) throw K.codeError('oeffentlich');
  if (info.permissions && info.permissions.push === false) throw K.codeError('rechte');
  const file = await K.getFile({ repo, token, file: INDEX_FILE });
  const frame = file && K.readFrame(file.text);
  if (!file && !await wiederholen()) return null;  // Erste Person: Passwort zur Sicherheit noch einmal
  const salt = frame ? frame.kdf.salt : K.toB64(crypto.getRandomValues(new Uint8Array(16)));
  const iterations = frame ? +frame.kdf.iterations || K.ITERATIONS : K.ITERATIONS;
  const key = K.toB64(await K.deriveKey(pass, K.fromB64(salt), iterations));
  if (file) await K.unseal(file.text, key);  // falsches Passwort → Fehler, bevor etwas gespeichert ist
  const v = { id: hooks.uid(), repo, token, salt, key, iterations, ich: hooks.uid(), ichName: name, ichSeit: Date.now() };
  await writeIndex(v);
  hooks.aendern(state => { state.verbindungen = [...(state.verbindungen || []), v]; });
  return v;
 }
 // Eine eigene Kategorie teilen
 async function teilen(bereichId, kategorieId, verbindungId) {
  // Zuerst die eigenen Geräte abgleichen, damit beim Umstellen nichts Älteres dazwischenkommt
  if (PowerSync.status.connected) await PowerSync.run('manual');
  const kategorie = hooks.getState().cats.find(b => b.id === bereichId)?.subs.find(k => k.id === kategorieId);
  if (!kategorie || kategorie.inbox || kategorie.geteilt || !verbindung(verbindungId)) throw K.codeError('nichtda');
  return freigeben(kategorie, verbindungId);
 }
 // Eine einzelne Themenkarte teilen
 async function teilenKarte(id, verbindungId) {
  if (PowerSync.status.connected) await PowerSync.run('manual');
  const state = hooks.getState(), karte = state.tasks[id];
  // In einer geteilten Kategorie ist sie das schon
  if (!karte || karte.kind !== 'card' || PowerStore.places(state)['tasks:' + id] || !verbindung(verbindungId)) throw K.codeError('nichtda');
  return freigeben(karte, verbindungId);
 }
 async function freigeben(ding, verbindungId) {
  const teil = hooks.uid();
  hooks.aendern(() => { Object.assign(ding, { geteilt: teil, mit: verbindungId }); });
  await run();
  return teil;
 }
 // Freigaben der anderen Person, die hier noch nicht in der Liste stehen: [{ teil, name, von, karte: true bei einer Themenkarte }]
 function angebote(verbindungId) {
  const v = verbindung(verbindungId);
  if (!v) return [];
  return Object.entries(indexOf(v).recs).filter(([key]) => key.startsWith('teil:') && !isShared(key.slice(5)))
   .map(([key, rec]) => ({ teil: key.slice(5), name: rec.v.name, von: nameIn(v, rec.v.von), karte: rec.v.art === 'karte' }));
 }
 // Eine Freigabe in einen eigenen Bereich aufnehmen
 async function beitreten(verbindungId, teil, bereichId) {
  const v = verbindung(verbindungId);
  const { doc } = await load(cfgOf(v, `geteilt-${teil}.json`));
  const both = doc && doc.recs['geteilt:' + teil];
  if (!both) throw K.codeError('nichtda');
  await waitUntilFree();
  if (isShared(teil)) return;
  hooks.aendern(state => {
   const bereich = state.cats.find(b => b.id === bereichId);
   bereich.subs.push({ ...both.v, id: hooks.uid(), geteilt: teil, mit: verbindungId });
  });
  await run();
 }
 // Eine geteilte Themenkarte an einen eigenen Platz legen: ort = { cat, area, prio }
 async function karteAufnehmen(verbindungId, teil, ort) {
  const v = verbindung(verbindungId);
  const { doc } = await load(cfgOf(v, `geteilt-${teil}.json`));
  const rec = doc && Object.values(doc.recs).find(rec => rec.v.kind === 'card');
  if (!rec) throw K.codeError('nichtda');
  await waitUntilFree();
  if (isShared(teil)) return;
  await freeIds(doc, teil);
  hooks.aendern(state => { state.tasks[rec.v.id] = { ...rec.v, today: false, backlog: false, ...ort, geteilt: teil, mit: verbindungId }; });
  await run();
 }
 // Beendet eine Freigabe für beide. Jede Person behält, was gerade darin steht. loeschen = true: Die andere
 // Person wird außerdem gefragt, ob sie bei ihr auch gelöscht werden soll.
 async function beenden(teil, loeschen = false) {
  const freigabe = freigaben().find(f => f.teil === teil);
  const v = freigabe && verbindung(freigabe.mit);
  if (!v) return;
  await run();  // vorher noch einmal alles austauschen
  const old = indexOf(v), rec = old.recs['teil:' + teil];
  const doc = { recs: { ...old.recs }, tomb: { ...old.tomb } };
  doc.tomb['teil:' + teil] = Math.max(Date.now(), rec ? rec.t : 0);
  delete doc.recs['teil:' + teil];
  if (loeschen) doc.recs['weg:' + teil] = { t: Date.now(), v: { von: v.ich } };
  cache[v.id] = doc;
  try { await writeIndex(v); } catch (e) { cache[v.id] = old; saveCache(); throw e; }  // z. B. offline: alles bleibt geteilt
  hooks.loesen([teil]);
 }
 // Diese Verbindung aus der eigenen Liste nehmen. Alles bleibt hier, für die andere Person ändert sich nichts.
 function trennen(id) {
  hooks.loesen(freigaben().filter(f => f.mit === id).map(f => f.teil));
  hooks.aendern(state => {
   state.verbindungen = state.verbindungen.filter(v => v.id !== id);
   if (!state.verbindungen.length) delete state.verbindungen;
  });
  delete cache[id];
  delete errors[id];
  saveCache();
 }
 const nameIn = (v, person) => (indexOf(v).recs['person:' + person] || { v: {} }).v.name || '';
 // Personen einer Verbindung außer mir: ['Kim']
 const personen = v => Object.entries(indexOf(v).recs).filter(([key]) => key.startsWith('person:') && key !== 'person:' + v.ich).map(([, rec]) => rec.v.name);

 /* ---------- Start ----------
   hooks: { getState, applyState(neueListe), isBusy, isMidway, uid, neueIds(ids), aendern(fn), loesen(Kennungen), fremdGeloescht(Kennung, Name), wartet(), fertig() },
   siehe js/app/21-teilen.js */
 function init(appHooks) {
  hooks = appHooks;
  PowerStore.onChange(() => schedule(AFTER_CHANGE_MS));
  schedule(900);
 }
 addEventListener('online', () => { if (active()) run({}, true); });
 document.addEventListener('visibilitychange', () => {
  if (!active()) return;
  if (document.visibilityState === 'visible' && Date.now() - lastRun > 15000) schedule(0);
  if (document.visibilityState === 'hidden' && timer) run({}, true);
 });
 setInterval(() => { if (active() && document.visibilityState === 'visible' && Date.now() - lastRun > EVERY_MS - 2000) schedule(0); }, EVERY_MS);

 return { init, run, soon: () => schedule(1500), verbinden, teilen, teilenKarte, angebote, beitreten, karteAufnehmen, beenden, trennen, personen, verbindung, freigaben,
  get status() { return { errors: { ...errors }, stopped: { ...stopped }, lastRun }; } };
})();
