/* ============================================================================
   Synchronisation der Power-Liste über ein privates GitHub-Repository.

   So funktioniert es:
   - Die Liste wird auf dem Gerät mit dem eigenen Passwort verschlüsselt (Web Crypto, AES-GCM 256,
     Schlüssel per PBKDF2 aus dem Passwort abgeleitet) und als Datei FILE_PATH ins Repo geschrieben.
     GitHub sieht nur unlesbare Zeichen.
   - Abgleich: Datei holen → entschlüsseln → mit der Liste auf dem Gerät zusammenführen
     (PowerStore.merge: pro To-Do gewinnt die neuere Änderung, Löschvermerke verhindern,
     dass Gelöschtes zurückkommt) → falls sich etwas geändert hat, verschlüsselt zurückschreiben.
     GitHub lehnt das Schreiben ab, wenn ein anderes Gerät die Datei inzwischen geändert hat
     (Prüfsumme „sha“). Dann beginnt der Abgleich einfach von vorn.
   - Wann: beim Öffnen, ein paar Sekunden nach jeder Änderung, wenn das Gerät wieder online ist,
     beim Zurückkehren zur App und alle 90 Sekunden, solange die App sichtbar ist.
   - Schutz: Würden durch einen Abgleich auf einmal sehr viele offene To-Dos verschwinden (PowerStore.bigLoss), egal ob hier
     oder im Repo, hält er an und schreibt nichts, bis jemand im Popup der Synchronisation entschieden hat.
   - Ohne Verbindung (nichts eingerichtet) passiert hier gar nichts. Die App bleibt rein lokal.

   Was auf dem Gerät gespeichert wird (localStorage, Schlüssel CONFIG_KEY): Repo-Name, Token und
   der aus dem Passwort abgeleitete Schlüssel. Das Passwort selbst wird nicht gespeichert.

   Die App (js/app/14-start.js) gibt beim Start über PowerSync.init(...) ein paar Hilfen mit
   (Zustand lesen/setzen, Popup, Hinweis unten). Mehr Verbindung zur App gibt es nicht.
   ============================================================================ */
window.PowerSync = (() => {
 const CONFIG_KEY = 'powerliste-sync';
 // Die Liste dieses Geräts von vor dem ersten Verbinden (falls sie durch die Liste aus dem Repo ersetzt wurde)
 const BACKUP_KEY = 'powerliste-vor-sync';
 const API = 'https://api.github.com';
 // Name der Datei im Repo
 const FILE_PATH = 'power-liste.json';
 const FILE_APP = 'power-liste-sync';
 // Durchläufe für die Ableitung des Schlüssels aus dem Passwort (Empfehlung von OWASP für PBKDF2-SHA256).
 // Steht auch in der Datei, damit man den Wert später erhöhen kann, ohne alte Dateien unlesbar zu machen.
 const ITERATIONS = 600000;
 const SYNC_AFTER_CHANGE_MS = 4000;
 const SYNC_EVERY_MS = 90000;
 // Neue Tokens: https://github.com/settings/personal-access-tokens/new
 const TOKEN_URL = 'https://github.com/settings/personal-access-tokens/new';
 const NEW_REPO_URL = 'https://github.com/new';

 let hooks = null;          // Hilfen aus der App (js/app/14-start.js), siehe init()
 let config = readConfig(); // { repo: 'name/repo', token, salt, key, lastSync }
 let status = { state: 'aus', text: '' };
 let running = null;        // läuft gerade ein Abgleich? (Promise)
 let again = false;         // während des Abgleichs kam eine Änderung dazu
 let timer = null;          // geplanter Abgleich
 let lastRun = 0;
 let shownError = '';       // zuletzt unten gemeldeter Fehler, damit er nicht bei jedem Versuch wiederkommt
 let loss = null;           // angehalten, weil zu viel verschwinden würde: { lost, of }
 // Für Tests austauschbar
 let fetchFn = (...args) => fetch(...args);
 let apiBase = API;

 /* ---------- Einstellungen auf diesem Gerät ---------- */
 function readConfig() {
  try { return JSON.parse(localStorage.getItem(CONFIG_KEY)) || null; } catch (e) { return null; }
 }
 function saveConfig() {
  try {
   if (config) localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
   else localStorage.removeItem(CONFIG_KEY);
  } catch (e) {}
 }
 const connected = () => !!(config && config.repo && config.token && config.key && config.salt) && !PowerStore.isTest;

 /* ---------- Base64 und Text ---------- */
 function toB64(bytes) {
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
 }
 const fromB64 = text => Uint8Array.from(atob(String(text).replace(/\s/g, '')), ch => ch.charCodeAt(0));
 const utf8 = text => new TextEncoder().encode(text);
 const fromUtf8 = bytes => new TextDecoder().decode(bytes);

 /* ---------- Verschlüsselung ---------- */
 async function deriveKey(password, salt, iterations = ITERATIONS) {
  const base = await crypto.subtle.importKey('raw', utf8(password), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, base,
   { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  return new Uint8Array(await crypto.subtle.exportKey('raw', key));
 }
 const aesKey = raw => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
 // Listen mit geteilten Kategorien (Schlüssel „geteilt:…“) haben mehrere Änderungszeiten je To-Do. Eine App, die das noch nicht
 // kennt, würde sie durcheinanderbringen. Sie hält wegen der höheren Nummer an, bis sie neu geladen ist. Einzeln geteilte
 // Themenkarten kamen später dazu und haben deshalb noch eine höhere.
 const FORMAT_GETEILT = 3, FORMAT_KARTE = 4;
 const formatOf = doc => Object.values(doc.recs).some(rec => rec.v && rec.v.kind === 'card' && rec.v.geteilt) ? FORMAT_KARTE
  : Object.keys(doc.recs).some(key => key.startsWith('geteilt:')) ? FORMAT_GETEILT : hooks ? hooks.format : 1;
 // Stand → Text der Datei im Repo
 async function seal(doc, cfg) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const payload = { format: formatOf(doc), writtenAt: new Date().toISOString(), recs: doc.recs, tomb: doc.tomb };
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aesKey(fromB64(cfg.key)), utf8(JSON.stringify(payload)));
  return JSON.stringify({
   app: FILE_APP, v: 1,
   hinweis: 'Verschlüsselte Daten der Power-Liste. Ohne das Passwort nicht lesbar.',
   kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: cfg.iterations || ITERATIONS, salt: cfg.salt },
   iv: toB64(iv), data: toB64(new Uint8Array(data))
  }, null, 1);
 }
 // Liest den Rahmen der Datei (unverschlüsselt: Salz, Durchläufe)
 function readFrame(text) {
  let file;
  try { file = JSON.parse(text); } catch (e) { file = null; }
  if (!file || file.app !== FILE_APP || !file.kdf || !file.iv || !file.data) throw codeError('fremd');
  if (file.v > 1) throw codeError('neuer');
  return file;
 }
 // Text der Datei → Inhalt. Falsches Passwort → Fehler 'passwort'
 async function unseal(text, rawKeyB64) {
  const file = readFrame(text);
  let plain;
  try {
   plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(file.iv) }, await aesKey(fromB64(rawKeyB64)), fromB64(file.data));
  } catch (e) { throw codeError('passwort'); }
  const payload = JSON.parse(fromUtf8(new Uint8Array(plain)));
  if (hooks && payload.format > Math.max(hooks.format, FORMAT_KARTE)) throw codeError('neuer');
  return { recs: payload.recs || {}, tomb: payload.tomb || {} };
 }

 /* ---------- GitHub ---------- */
 function codeError(code, status) {
  const error = new Error(code);
  error.code = code;
  error.status = status;
  return error;
 }
 async function gh(cfg, path, method = 'GET', body) {
  let response;
  try {
   response = await fetchFn(apiBase + path, {
    method, cache: 'no-store',
    headers: {
     Authorization: 'Bearer ' + cfg.token,
     Accept: 'application/vnd.github+json',
     'X-GitHub-Api-Version': '2022-11-28',
     ...(body ? { 'Content-Type': 'application/json' } : {})
    },
    body: body ? JSON.stringify(body) : undefined
   });
  } catch (e) {
   throw codeError(navigator.onLine === false ? 'offline' : 'netz');
  }
  if (response.ok) return response.json();
  let message = '';
  try { message = (await response.json()).message || ''; } catch (e) {}
  const s = response.status;
  if (s === 401) throw codeError('token', s);
  if ((s === 403 || s === 429) && (response.headers.get('x-ratelimit-remaining') === '0' || /rate limit/i.test(message))) throw codeError('limit', s);
  if (s === 403) throw codeError('rechte', s);
  if (s === 404) throw codeError('nichtda', s);
  if (s === 409 || (s === 422 && /sha/i.test(message))) throw codeError('konflikt', s);
  const error = codeError('github', s);
  error.message = message;
  throw error;
 }
 const contentsPath = cfg => `/repos/${cfg.repo}/contents/${cfg.file || FILE_PATH}`;  // file = andere Datei (js/teilen.js)
 // Holt die Datei aus dem Repo: { text, sha } oder null, wenn es sie noch nicht gibt. ref = früherer Stand (Commit)
 async function getFile(cfg, ref = '') {
  let info;
  try { info = await gh(cfg, contentsPath(cfg) + (ref ? '?ref=' + encodeURIComponent(ref) : '')); } catch (e) {
   if (e.code === 'nichtda') return null;
   throw e;
  }
  let content = info.encoding === 'base64' ? info.content : '';
  // Dateien über 1 MB liefert GitHub hier ohne Inhalt; dann über die Blob-Schnittstelle holen
  if (!content && info.sha) content = (await gh(cfg, `/repos/${cfg.repo}/git/blobs/${info.sha}`)).content;
  return { text: fromUtf8(fromB64(content || '')), sha: info.sha };
 }
 async function putFile(cfg, text, sha) {
  const body = { message: 'Power-Liste abgleichen', content: toB64(utf8(text)) };
  if (sha) body.sha = sha;
  await gh(cfg, contentsPath(cfg), 'PUT', body);
 }

 /* ---------- Abgleich ----------
   mode: undefined = normal zusammenführen
         'take'    = Liste aus dem Repo übernehmen (erstes Verbinden eines weiteren Geräts)
         'join'    = zusammenführen, bei Gleichstand gewinnt das Repo (erstes Verbinden, „Beides behalten“)
         'keep'    = nach dem Anhalten: alles behalten, was hier oder im Repo noch da ist
         'drop'    = nach dem Anhalten: das Löschen ist gewollt */
 async function syncOnce(mode) {
  const cfg = config;
  const remote = await getFile(cfg);
  const remoteDoc = remote ? await unseal(remote.text, cfg.key) : null;
  if (remote) {
   // Das Salz steht in der Datei. Hat jemand die Datei mit einem anderen Passwort neu angelegt, passt der Schlüssel nicht mehr.
   const frame = readFrame(remote.text);
   if (frame.kdf.salt !== cfg.salt) throw codeError('passwort');
  }
  const local = PowerStore.docFrom(hooks.getState());
  let merged;
  if (!remoteDoc) merged = local;
  else if (mode === 'take') merged = remoteDoc;
  else if (mode === 'join') merged = PowerStore.keepAll(remoteDoc, older(local));
  else if (mode === 'keep') {
   const fuller = PowerStore.openTasks(local).length > PowerStore.openTasks(remoteDoc).length;
   merged = fuller ? PowerStore.keepAll(local, remoteDoc) : PowerStore.keepAll(remoteDoc, local);
  } else merged = PowerStore.merge(local, remoteDoc);
  loss = null;
  if (remoteDoc && mode !== 'take' && mode !== 'drop') {
   loss = PowerStore.bigLoss(remoteDoc, merged) || PowerStore.bigLoss(local, merged);
   if (loss) throw codeError('schwund');
  }
  if (!remoteDoc || !PowerStore.sameDoc(merged, remoteDoc)) await putFile(cfg, await seal(merged, cfg), remote && remote.sha);
  await apply(merged, mode);
 }
 // Alle Einträge so alt wie möglich machen (verlieren bei Gleichstand gegen das Repo), Löschvermerke weglassen
 function older(doc) {
  const recs = {};
  for (const [key, rec] of Object.entries(doc.recs)) recs[key] = { t: -1, v: rec.v };
  return { recs, tomb: {} };
 }
 const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
 // Den zusammengeführten Stand in der App anzeigen. Während jemand tippt, ein Popup offen hat
 // oder zieht, wird gewartet, damit nichts unter den Fingern verschwindet.
 // Ein Abgleich im Hintergrund (ohne mode) wartet nicht, sondern läuft noch einmal, sobald niemand mehr tippt. Sonst ginge
 // bis dahin auch nichts Neues ab.
 async function apply(merged, mode) {
  const replace = mode === 'take';
  if (!mode && hooks.isBusy()) {
   const now = PowerStore.docFrom(hooks.getState());
   if (!PowerStore.sameDoc(PowerStore.merge(now, merged), now)) { whenFree(); return; }
  } else for (let i = 0; i < 600 && hooks.isBusy(); i++) await sleep(500);
  const current = hooks.getState();
  // Änderungen, die während des Abgleichs auf diesem Gerät passiert sind, bleiben erhalten
  const localNow = PowerStore.docFrom(current);
  const finalDoc = replace ? merged : PowerStore.merge(localNow, merged);
  if (!replace && !PowerStore.sameDoc(finalDoc, merged)) again = true;
  const undoAdopt = PowerStore.mark();
  const next = PowerStore.adopt(finalDoc, current);
  // Scheitert das Übernehmen, muss auch der gemerkte Stand zurück. Sonst gälte alles Neue beim nächsten Mal als gelöscht.
  try { if (!sameEntries(next, current)) hooks.applyState(next); } catch (e) { undoAdopt(); throw e; }
 }
 let freeTimer = null;
 function whenFree() {
  clearInterval(freeTimer);
  freeTimer = setInterval(() => { if (!hooks.isBusy()) { clearInterval(freeTimer); run(); } }, 1000);
 }
 function sameEntries(a, b) {
  const canon = state => {
   const entries = PowerStore.split(state);
   return JSON.stringify(Object.keys(entries).sort().map(key => [key, entries[key]]));
  };
  return canon(a) === canon(b);
 }

 // Startet einen Abgleich (oder hängt sich an einen laufenden an). Gibt { ok, error } zurück.
 async function run(mode) {
  if (!connected() || !hooks) return { ok: false };
  if (running) { again = true; return running; }
  clearTimeout(timer);
  timer = null;
  if (!mode && hooks.isMidway()) { schedule(3000); return { ok: false }; }
  setStatus('laeuft');
  running = (async () => {
   try {
    for (let attempt = 0; ; attempt++) {
     try { await syncOnce(mode); break; } catch (e) {
      if (e.code === 'konflikt' && attempt < 3) continue; // ein anderes Gerät war schneller: von vorn
      throw e;
     }
    }
    if (!config) return { ok: false }; // während des Abgleichs getrennt
    config.lastSync = Date.now();
    saveConfig();
    setStatus('ok');
    return { ok: true };
   } catch (e) {
    setStatus(e.code === 'offline' ? 'offline' : 'fehler', explain(e));
    return { ok: false, error: e, code: e.code };
   } finally {
    running = null;
    lastRun = Date.now();
    if (again) { again = false; schedule(1500); }
   }
  })();
  return running;
 }
 function schedule(ms) {
  if (!connected()) return;
  clearTimeout(timer);
  timer = setTimeout(() => run(), ms);
 }

 /* ---------- Frühere Stände ----------
   Jeder Abgleich, der etwas geändert hat, ist ein Commit im Repo. Hier wird nur gelesen. Die Anzeige und das Zurückholen
   stehen in js/app/20-rueckholen.js. Ein Stand ist { sha, when }. */
 async function commits(query) {
  const list = await gh(config, `/repos/${config.repo}/commits?path=${FILE_PATH}&${query}`);
  return list.map(c => ({ sha: c.sha, when: new Date(c.commit.committer.date) }));
 }
 const history = {
  // Der letzte Stand bis zu diesem Zeitpunkt oder null
  async lastBefore(date) { return (await commits(`until=${date.toISOString()}&per_page=1`))[0] || null; },
  // Die Stände in einem Zeitraum, neueste zuerst (höchstens 100)
  between: (from, to) => commits(`since=${from.toISOString()}&until=${to.toISOString()}&per_page=100`),
  // Die Liste, wie sie in diesem Stand war
  async read(sha) {
   const file = await getFile(config, sha);
   if (!file) throw codeError('nichtda');
   const doc = await unseal(file.text, config.key);
   return PowerStore.join(Object.fromEntries(Object.entries(doc.recs).map(([key, rec]) => [key, rec.v])));
  }
 };

 /* ---------- Fehlertexte und Statusanzeige ---------- */
 function explain(error) {
  switch (error.code) {
   case 'offline': return 'Offline. Sobald wieder Internet da ist, wird abgeglichen.';
   case 'netz': return 'GitHub ist gerade nicht erreichbar. Es wird später noch mal versucht.';
   case 'token': return 'Der Schlüssel (Token) ist abgelaufen oder falsch. Leg auf GitHub einen neuen an und trag ihn hier ein.';
   case 'rechte': return 'Der Schlüssel darf nicht in dieses Repo schreiben. Er braucht „Contents: Read and write“ für genau dieses Repo.';
   case 'nichtda': return 'Repo nicht gefunden. Stimmt der Name, und darf der Schlüssel auf dieses Repo zugreifen?';
   case 'limit': return 'GitHub bremst gerade zu viele Zugriffe. In einer Stunde geht es wieder.';
   case 'passwort': return 'Das Passwort passt nicht zu den Daten im Repo.';
   case 'neuer': return 'Die Daten im Repo stammen aus einer neueren Version der App. Bitte die App neu laden.';
   case 'fremd': return `Im Repo liegt eine Datei „${FILE_PATH}“, die nicht von dieser App stammt.`;
   case 'schwund': return `Abgleich angehalten: ${loss ? `${loss.lost} von ${loss.of}` : 'Viele'} offenen To-Dos würden verschwinden. Öffne im Menü ⋯ „Synchronisation“ und entscheide.`;
   case 'oeffentlich': return 'Dieses Repo ist öffentlich. Bitte nur ein privates Repo verwenden.';
   case 'keincrypto': return 'Verschlüsseln geht nur, wenn die App über https geöffnet ist.';
   default: return 'Der Abgleich hat nicht geklappt' + (error.message && error.message !== error.code ? `: ${error.message}` : '.');
  }
 }
 const STATUS_LABEL = {
  ok: 'Abgeglichen', laeuft: 'Wird abgeglichen …', offline: 'Offline, wird später abgeglichen', fehler: 'Abgleich gestört'
 };
 const ICON_CLOUD = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.4 9.2 4.4 4.4 0 0 0 7 18z"/></svg>';
 function setStatus(state, text = '') {
  status = { state, text };
  renderStatus();
  // Ein neuer Fehler wird einmal kurz unten gemeldet, danach nur noch im Symbol oben
  if (state === 'fehler' && shownError !== text && hooks) hooks.toast(hooks.esc(text));
  if (state === 'fehler') shownError = text;
  else if (state === 'ok') shownError = '';
 }
 function renderStatus() {
  const slot = document.getElementById('syncSlot');
  if (!slot) return;
  if (!connected()) { slot.innerHTML = ''; return; }
  const label = STATUS_LABEL[status.state] || 'Synchronisation';
  slot.innerHTML = `<button class="iconbtn syncbtn sync-${status.state}" data-act="sync" aria-label="Synchronisation: ${label}" title="${label}">${ICON_CLOUD}<i aria-hidden="true"></i></button>`;
 }
 function lastSyncText() {
  if (!config || !config.lastSync) return 'Noch nicht abgeglichen.';
  const when = new Date(config.lastSync);
  const today = new Date().toDateString() === when.toDateString();
  const time = when.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  return `Zuletzt abgeglichen: ${today ? 'heute' : when.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}, ${time} Uhr.`;
 }

 /* ---------- Einrichten ---------- */
 // „todo-daten“, „bo/todo-daten“ oder „https://github.com/bo/todo-daten“ → „bo/todo-daten“
 async function resolveRepo(input, token) {
  let name = String(input || '').trim().replace(/^https?:\/\/(www\.)?github\.com\//i, '').replace(/\.git$/i, '').replace(/^\/+|\/+$/g, '');
  if (!/^[\w.-]+(\/[\w.-]+)?$/.test(name)) throw codeError('nichtda');
  if (!name.includes('/')) name = (await gh({ token }, '/user')).login + '/' + name;
  return name;
 }
 async function connect(vals) {
  if (!window.crypto || !crypto.subtle) throw codeError('keincrypto');
  hooks.toast('Verbinde mit GitHub …');
  const token = vals.token.trim();
  const repo = await resolveRepo(vals.repo, token);
  const info = await gh({ token }, `/repos/${repo}`);
  if (!info.private) throw codeError('oeffentlich');
  if (info.permissions && info.permissions.push === false) throw codeError('rechte');
  const remote = await getFile({ token, repo });

  if (!remote) {
   // Erstes Gerät: Passwort zur Sicherheit wiederholen, dann die Liste hochladen
   const repeat = await hooks.modal(`<h2>Passwort wiederholen</h2>
    <p>Im Repo liegt noch keine Liste. Deine Liste von diesem Gerät kommt jetzt verschlüsselt hinein.</p>
    <p>Bitte das Passwort noch einmal eingeben. <b>Niemand kann es wiederherstellen</b>, schreib es dir also gut auf.</p>
    <input class="field" type="password" name="pass2" aria-label="Passwort wiederholen" autocomplete="new-password">
    <div class="btns">${hooks.buttonHtml('ok', 'Verbinden', 'pri')}</div>`);
   if (repeat.v !== 'ok') return false;
   if (repeat.vals.pass2 !== vals.pass) { const e = codeError('wiederholen'); e.message = 'Die beiden Passwörter sind nicht gleich.'; throw e; }
   hooks.toast('Verschlüssele …');
   const salt = crypto.getRandomValues(new Uint8Array(16));
   config = { repo, token, salt: toB64(salt), key: toB64(await deriveKey(vals.pass, salt)), lastSync: 0 };
   saveConfig();
   const result = await run('first');
   if (!result.ok) return result;
   hooks.toast('Verbunden. Deine Liste liegt jetzt verschlüsselt im Repo.');
   return true;
  }

  // Weiteres Gerät: Passwort an der Datei prüfen
  hooks.toast('Prüfe das Passwort …');
  const frame = readFrame(remote.text);
  const iterations = +frame.kdf.iterations || ITERATIONS;
  const key = toB64(await deriveKey(vals.pass, fromB64(frame.kdf.salt), iterations));
  const remoteDoc = await unseal(remote.text, key);
  const remoteState = PowerStore.join(Object.fromEntries(Object.entries(remoteDoc.recs).map(([k, r]) => [k, r.v])));
  const openCount = Object.values(remoteState.tasks || {}).filter(task => task && !task.done).length;
  const choice = await hooks.modal(`<h2>Im Repo liegt schon eine Liste</h2>
   <p>Darin: ${openCount} offene To-Do${openCount === 1 ? '' : 's'}. Was soll mit der Liste auf diesem Gerät passieren?</p>
   <p><b>Übernehmen</b> (für ein neues Gerät): Dieses Gerät zeigt danach genau die Liste aus dem Repo. Die bisherige Liste dieses Geräts wird aufgehoben und lässt sich unter Synchronisation als Datei speichern.</p>
   <p><b>Beides behalten:</b> Die To-Dos von hier kommen zur Liste im Repo dazu.</p>
   <div class="btns">${hooks.buttonHtml('join', 'Beides behalten')}${hooks.buttonHtml('take', 'Übernehmen', 'pri')}</div>`);
  if (choice.v !== 'take' && choice.v !== 'join') return false;
  if (choice.v === 'take') {
   try { localStorage.setItem(BACKUP_KEY, JSON.stringify(hooks.getState())); } catch (e) {}
  }
  config = { repo, token, salt: frame.kdf.salt, iterations, key, lastSync: 0 };
  saveConfig();
  const result = await run(choice.v);
  if (!result.ok) return result;
  hooks.toast(choice.v === 'take' ? 'Verbunden. Die Liste aus dem Repo ist jetzt hier.' : 'Verbunden. Beide Listen sind zusammengeführt.');
  return true;
 }
 function disconnect() {
  config = null;
  loss = null;
  saveConfig();
  clearTimeout(timer);
  status = { state: 'aus', text: '' };
  renderStatus();
 }

 /* ---------- Popups ---------- */
 const field = (name, label, value = '', type = 'text', extra = '') => `<label class="lbl" for="sy-${name}">${label}</label>`
  + `<input class="field" id="sy-${name}" name="${name}" type="${type}" value="${hooks.esc(value)}" autocomplete="off" autocapitalize="off" spellcheck="false"${extra}>`;

 // Zwei Punkte zum Aufklappen: die eigenen Geräte und „Mit anderen teilen“. offen = welcher gleich offen ist
 function syncModal(body, value, offen) {
  const answer = hooks.modal(`<h2>Synchronisation</h2><div class="ovacc">${hooks.accHtml('geraete', 'Geräte synchronisieren', body, { value })}${hooks.teilenHtml()}</div>`);
  hooks.accStart(offen);
  return answer;
 }

 async function openSettings(prefill = null, errorText = '', offen = prefill || errorText ? 'geraete' : '') {
  if (connected()) return connectedDialog(errorText, offen);
  prefill = prefill || {};
  const r = await syncModal(`<p>Gleicht deine Liste zwischen deinen Geräten ab, über ein privates GitHub-Repository. Die Liste wird vorher auf diesem Gerät mit deinem Passwort verschlüsselt. GitHub sieht nur Zeichensalat.</p>
   ${errorText ? `<p class="syncerr" role="alert">${hooks.esc(errorText)}</p>` : ''}
   ${field('repo', 'Name des Repositorys', prefill.repo, 'text', ' placeholder="z. B. todo-daten"')}
   ${field('token', 'Schlüssel (Token) von GitHub', prefill.token, 'password', ' placeholder="github_pat_…"')}
   ${field('pass', 'Passwort für die Verschlüsselung', prefill.pass, 'password')}
   <p class="synchint">Auf jedem Gerät dasselbe Passwort. Niemand kann es wiederherstellen, schreib es dir gut auf.</p>
   <div class="btns">${hooks.buttonHtml('help', 'So richtest du das ein', 'ghost')}${hooks.buttonHtml('ok', 'Verbinden', 'pri')}</div>`, 'Nicht eingerichtet', offen);
  const teilen = hooks.teilenWahl(r.v);
  if (teilen) { await teilen; return hooks.zurueck() ? openSettings(null, '', 'teilen') : undefined; }
  if (r.v === 'help') { await helpDialog(); return hooks.geschlossen() ? undefined : openSettings(r.vals); }
  if (r.v !== 'ok') return;
  const vals = { repo: r.vals.repo || '', token: r.vals.token || '', pass: r.vals.pass || '' };
  if (!vals.repo || !vals.token || !vals.pass) return openSettings(vals, 'Bitte alle drei Felder ausfüllen.');
  if (vals.pass.length < 8) return openSettings(vals, 'Bitte ein Passwort mit mindestens 8 Zeichen nehmen. Lieber länger.');
  let result;
  try { result = await connect(vals); } catch (e) { result = { ok: false, error: e }; }
  if (result === false) return; // abgebrochen
  if (result && result.error) {
   // Hat nicht geklappt: Verbindung nicht behalten und das Popup mit dem Grund wieder zeigen
   if (connected() && !config.lastSync) disconnect();
   return openSettings(vals, result.error.code === 'wiederholen' ? result.error.message : explain(result.error));
  }
 }

 async function connectedDialog(errorText, offen) {
  const statusText = loss ? `Abgleich angehalten: ${loss.lost} von ${loss.of} offenen To-Dos würden verschwinden, hier oder im Repo.` : status.state === 'fehler' || status.state === 'offline' ? status.text : (status.state === 'laeuft' ? 'Wird gerade abgeglichen …' : lastSyncText());
  const hasBackup = (() => { try { return !!localStorage.getItem(BACKUP_KEY); } catch (e) { return false; } })();
  const problem = loss || status.state === 'fehler' || status.state === 'offline';
  const r = await syncModal(`<p>Verbunden mit dem Repo <b>${hooks.esc(config.repo)}</b>.</p>
   <p class="${status.state === 'fehler' ? 'syncerr' : ''}" role="status">${hooks.esc(errorText || statusText)}</p>
   ${loss ? `<p>Der Abgleich hat noch nichts gelöscht. So etwas passiert, wenn eine Liste leer oder beschädigt war, oder wenn du selbst viel gelöscht hast.</p>
   <div class="btns" style="justify-content:flex-start;margin-top:8px">${hooks.buttonHtml('keep', 'Alles behalten', 'pri')}${hooks.buttonHtml('drop', 'Löschen ist gewollt', 'ghost danger')}</div>` : ''}
   ${field('token', 'Neuer Schlüssel (nur nötig, wenn der alte abgelaufen ist)', '', 'password', ' placeholder="github_pat_…"')}
   ${hasBackup ? `<p class="synchint">Die Liste, die vor dem Verbinden auf diesem Gerät war, ist noch aufgehoben.</p>
   <div class="btns" style="justify-content:flex-start;margin-top:8px">${hooks.buttonHtml('oldbackup', 'Alte Liste als Datei speichern')}</div>` : ''}
   <div class="btns">${hooks.buttonHtml('off', 'Trennen', 'ghost danger')}${hooks.buttonHtml('now', 'Jetzt abgleichen', loss ? '' : 'pri')}</div>`,
   loss ? 'Angehalten' : problem ? 'Problem' : 'Verbunden', offen || (problem ? 'geraete' : ''));
  const teilen = hooks.teilenWahl(r.v);
  if (teilen) { await teilen; return hooks.zurueck() ? openSettings(null, '', 'teilen') : undefined; }
  if (r.v === 'keep' || r.v === 'drop') {
   hooks.toast('Gleiche ab …');
   if (running) await running; // sonst hängt sich die Entscheidung an einen Abgleich, der sie nicht kennt
   const result = await run(r.v);
   hooks.toast(result.ok ? (r.v === 'keep' ? 'Alles behalten und abgeglichen.' : 'Gelöscht und abgeglichen.') : hooks.esc(explain(result.error || {})));
   return;
  }
  // Ein neu eingetragener Schlüssel gilt auch, wenn das Overlay mit dem X schließt
  if (r.vals.token && (r.v === null || r.v === 'ok' || r.v === 'now')) {
   config.token = r.vals.token.trim();
   saveConfig();
   const result = await run();
   hooks.toast(result.ok ? 'Neuer Schlüssel gespeichert. Abgleich hat geklappt.' : hooks.esc(explain(result.error || {})));
   return;
  }
  if (r.v === 'now') {
   hooks.toast('Gleiche ab …');
   const result = await run('manual');
   hooks.toast(result.ok ? 'Abgeglichen.' : hooks.esc(explain(result.error || {})));
  }
  if (r.v === 'oldbackup') {
   try {
    hooks.exportData(JSON.parse(localStorage.getItem(BACKUP_KEY)), 'vor-sync');
    localStorage.removeItem(BACKUP_KEY);
   } catch (e) { hooks.toast('Das ging leider nicht.'); }
  }
  if (r.v === 'off') {
   const q = await hooks.modal(`<h2>Synchronisation trennen?</h2>
    <p>Dieses Gerät gleicht dann nicht mehr ab. Deine Liste bleibt hier, und die Liste im Repo bleibt auch.</p>
    <p>Token und Schlüssel werden von diesem Gerät gelöscht. Zum erneuten Verbinden brauchst du beides wieder.</p>
    <div class="btns">${hooks.buttonHtml('', 'Abbrechen', 'ghost')}${hooks.buttonHtml('off', 'Trennen', 'pri danger')}</div>`, { ask: true });
   if (q.v === 'off') { disconnect(); hooks.toast('Synchronisation auf diesem Gerät getrennt.'); }
  }
 }

 async function helpDialog() {
  await hooks.modal(`<h2>So richtest du das ein</h2>
   <p>Einmalig, etwa 15 Minuten. Du brauchst ein GitHub-Konto.</p>
   <ol class="synchelp">
    <li><b>Privates Repository anlegen:</b> auf <a href="${NEW_REPO_URL}" target="_blank" rel="noopener">github.com/new</a>, Name z. B. <code>todo-daten</code>, Sichtbarkeit <b>Private</b>. Sonst nichts ankreuzen.</li>
    <li><b>Schlüssel (Token) anlegen:</b> auf <a href="${TOKEN_URL}" target="_blank" rel="noopener">GitHub → Fine-grained token</a>.
     Bei „Repository access“ <b>Only select repositories</b> und nur <code>todo-daten</code> wählen.
     Bei „Permissions“ → „Repository permissions“ nur <b>Contents: Read and write</b>.
     Ablauf z. B. 1 Jahr (Erinnerung in den Kalender). Den Schlüssel kopieren, er wird nur einmal gezeigt.</li>
    <li><b>Passwort ausdenken:</b> lang, und an einem sicheren Ort aufschreiben. Es verschlüsselt deine Liste. Vergessen heißt: Die Daten im Repo sind nicht mehr lesbar (die auf deinen Geräten bleiben).</li>
    <li><b>Auf jedem Gerät</b> hier Repo-Name, Schlüssel und Passwort eintragen und „Verbinden“ drücken. Beim zweiten Gerät „Übernehmen“ wählen.</li>
   </ol>
   <div class="btns">${hooks.buttonHtml('ok', 'Zurück', 'pri')}</div>`);
 }

 /* ---------- Start ---------- */
 // hooks: { getState, applyState(neueListe), isBusy, isMidway, modal, buttonHtml, esc, toast, exportData(liste, zusatz), format,
 //          accHtml, accStart = Punkte zum Aufklappen (js/app/11-overlay.js), teilenHtml(), teilenWahl(Knopf) = Punkt „Mit anderen teilen“ (js/app/21-teilen.js),
 //          zurueck(), geschlossen() = wie ging das letzte Overlay im Menü zu (js/app/22-menuepanel.js) }
 function init(appHooks) {
  hooks = appHooks;
  renderStatus();
  PowerStore.onChange(() => schedule(SYNC_AFTER_CHANGE_MS));
  if (!connected()) return;
  setStatus(navigator.onLine === false ? 'offline' : 'ok', navigator.onLine === false ? explain({ code: 'offline' }) : '');
  schedule(600);
 }
 addEventListener('online', () => { if (connected()) run(); });
 addEventListener('offline', () => { if (connected()) setStatus('offline', explain({ code: 'offline' })); });
 document.addEventListener('visibilitychange', () => {
  if (!connected()) return;
  if (document.visibilityState === 'visible' && Date.now() - lastRun > 15000) run();
  // App geht in den Hintergrund und eine Änderung wartet noch: gleich abgleichen
  if (document.visibilityState === 'hidden' && timer) run('manual');
 });
 setInterval(() => {
  if (connected() && document.visibilityState === 'visible' && Date.now() - lastRun > SYNC_EVERY_MS - 2000) run();
 }, SYNC_EVERY_MS);

 return {
  init, openSettings, run, soon: () => schedule(1500), history, explain,
  applyState: next => hooks.applyState(next),
  // Bausteine für den Abgleich geteilter Kategorien (js/teilen.js)
  kern: { getFile, putFile, seal, unseal, readFrame, deriveKey, toB64, fromB64, codeError, resolveRepo, gh: (...args) => gh(...args), ITERATIONS },
  get status() { return { ...status, connected: connected(), lastSync: config && config.lastSync } },
  // Nur für Tests
  _test: { deriveKey, seal, unseal, setFetch(fn, base) { fetchFn = fn; if (base) apiBase = base; }, FILE_PATH }
 };
})();
