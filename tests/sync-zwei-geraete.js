// Zwei-Geräte-Test der Synchronisation (js/store.js, js/sync.js) mit nachgebautem GitHub.
// Braucht keine echten Zugangsdaten und keinen Server, aber Node.js und Playwright:
//   npm i -g playwright && npx playwright install chromium   (einmalig)
//   node tests/sync-zwei-geraete.js .                         (im Projektordner)
//   node tests/sync-zwei-geraete.js . 16                      (nur ein Teil: 1 = Nr. 1 bis 15, sonst 16 bis 23)
// Zwei getrennte Browser spielen „Handy“ und „Laptop“. GitHub wird im Test nachgebaut (ghHandler),
// die App wird unter https://app.test direkt aus dem Projektordner ausgeliefert.
// Für den Alltag reicht tests/test.html. Diesen Test lohnt es sich laufen zu lassen, wenn sich am Abgleich etwas ändert.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const ROOT = path.resolve(process.argv[2] || '.');
const ORIGIN = 'https://app.test';
const TOKEN = 'github_pat_TEST';
const OWNER = 'bo', REPO = 'todo-daten';
// Für geteilte Kategorien (Teil 22): eine zweite Person und weitere Repos, jede Datei einzeln: { 'bo/gemeinsam/teilen.json': { sha, content } }
const TOKEN_KIM = 'github_pat_KIM';
const GEMEINSAM = 'bo/gemeinsam';
const dateien = {};
const zugang = { [TOKEN]: ['bo', [GEMEINSAM]], [TOKEN_KIM]: ['kim', ['kim/todo-kim', GEMEINSAM]] };
// Beantwortet Anfragen an diese Repos. Gibt false zurück, wenn die Anfrage zum einen Repo von oben gehört.
function weitereRepos(req, url, json) {
 const token = (req.headers()['authorization'] || '').slice(7);
 if (!zugang[token] || !gh.tokenValid) return false;
 const [login, repos] = zugang[token];
 if (url.pathname === '/user' && token === TOKEN_KIM) return json(200, { login }), true;
 const [, repo, rest] = url.pathname.match(/^\/repos\/([^/]+\/[^/]+)(.*)$/) || [];
 if (!repo || repo === `${OWNER}/${REPO}`) return false;
 if (!repos.includes(repo)) return json(404, { message: 'Not Found' }), true;
 if (!rest) return json(200, { private: true, permissions: { push: true } }), true;
 const name = repo + rest.replace('/contents', ''), datei = dateien[name];
 if (req.method() === 'GET') return datei ? json(200, { sha: datei.sha, encoding: 'base64', content: datei.content }) : json(404, { message: 'Not Found' }), true;
 const body = JSON.parse(req.postData());
 if (datei ? body.sha !== datei.sha : body.sha) return json(409, { message: 'sha mismatch' }), true;
 gh.puts++;
 dateien[name] = { content: body.content, sha: crypto.createHash('sha1').update(body.content).digest('hex') };
 return json(200, { content: { sha: dateien[name].sha } }), true;
}

// ---- nachgebautes GitHub ----
const gh = { offline: false, file: null, calls: [], failNextPut: 0, tokenValid: true, private: true, puts: 0, verlauf: [], jetzt: null };
// verlauf = frühere Stände (neueste zuerst): { sha, when, content }. jetzt = Zeitpunkt der nächsten Commits, null = echte Zeit
function ghHandler(route) {
 const req = route.request();
 const url = new URL(req.url());
 const method = req.method();
 if (gh.offline) return route.abort('internetdisconnected');
 gh.calls.push(method + ' ' + url.pathname);
 const json = (status, body) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
 if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
 if (weitereRepos(req, url, json)) return;
 if (req.headers()['authorization'] !== 'Bearer ' + TOKEN || !gh.tokenValid) return json(401, { message: 'Bad credentials' });
 const p = url.pathname;
 if (p === '/user') return json(200, { login: OWNER });
 if (p === `/repos/${OWNER}/${REPO}`) return json(200, { private: gh.private, permissions: { push: true } });
 if (p === `/repos/${OWNER}/${REPO}/commits`) {
  const q = url.searchParams, zeit = name => q.get(name) ? Date.parse(q.get(name)) : null;
  const treffer = gh.verlauf.filter(c => (zeit('until') === null || +c.when <= zeit('until')) && (zeit('since') === null || +c.when >= zeit('since')));
  return json(200, treffer.slice(0, +q.get('per_page') || 30).map(c => ({ sha: c.sha, commit: { committer: { date: c.when.toISOString() } } })));
 }
 if (p === `/repos/${OWNER}/${REPO}/contents/power-liste.json`) {
  if (method === 'GET') {
   const ref = url.searchParams.get('ref');
   if (ref) {
    const alt = gh.verlauf.find(c => c.sha === ref);
    return alt ? json(200, { sha: alt.sha, encoding: 'base64', content: alt.content }) : json(404, { message: 'Not Found' });
   }
   if (!gh.file) return json(404, { message: 'Not Found' });
   return json(200, { sha: gh.file.sha, encoding: 'base64', content: gh.file.content.replace(/(.{60})/g, '$1\n') });
  }
  if (method === 'PUT') {
   const body = JSON.parse(req.postData());
   if (gh.failNextPut > 0) { gh.failNextPut--; return json(409, { message: 'is at abc but expected def' }); }
   if (gh.file && body.sha !== gh.file.sha) return json(409, { message: 'sha mismatch' });
   if (!gh.file && body.sha) return json(422, { message: 'sha wasn\'t supplied' });
   gh.puts++;
   gh.file = { content: body.content, sha: crypto.createHash('sha1').update(body.content).digest('hex') };
   gh.verlauf.unshift({ sha: crypto.createHash('sha1').update('commit' + gh.puts + body.content).digest('hex'), when: gh.jetzt || new Date(), content: body.content });
   return json(gh.file ? 200 : 201, { content: { sha: gh.file.sha } });
  }
 }
 return json(404, { message: 'Not Found' });
}
const fileText = () => Buffer.from(gh.file.content, 'base64').toString('utf8');

// ---- App ausliefern ----
function appHandler(route) {
 const url = new URL(route.request().url());
 let rel = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
 const full = path.join(ROOT, rel);
 if (!full.startsWith(ROOT) || !fs.existsSync(full)) return route.fulfill({ status: 404, body: 'nope' });
 const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }[path.extname(full)] || 'application/octet-stream';
 route.fulfill({ status: 200, contentType: type, body: fs.readFileSync(full) });
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
let failures = 0;
function check(cond, text) { console.log((cond ? '  ✓ ' : '  ✗ ') + text); if (!cond) failures++; }

async function device(browser, name) {
 const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 420, height: 860 } });
 await context.route('https://api.github.com/**', ghHandler);
 await context.route(ORIGIN + '/**', appHandler);
 const page = await context.newPage();
 page.on('pageerror', e => { console.log(`  [${name}] Seitenfehler: ${e.message}`); failures++; });
 page.on('console', m => { if (m.type() === 'error') console.log(`  [${name}] Konsole: ${m.text()}`); });
 await page.goto(ORIGIN + '/index.html');
 await sleep(300);
 return { context, page, name };
}
const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('powerliste-b-v1')));
const titles = async page => Object.values((await saved(page)).tasks).filter(t => t.kind !== 'card').map(t => t.t).sort();
async function addTask(page, text) {
 await page.fill('#qin', text);
 await page.press('#qin', 'Enter');
 await sleep(150);
 const m = await page.evaluate(() => document.getElementById('modal').hidden ? '' : document.getElementById('modal').innerText);
 if (m) console.log('  (Popup nach Eingabe: ' + m.slice(0, 200).replace(/\n/g, ' | ') + ')');
 await page.evaluate(() => document.activeElement && document.activeElement.blur());
}
async function openSync(page) {
 await page.click('[data-act="menu"] >> visible=true');
 await page.click(':is(.ctxmenu [data-act="sync"],#modal [data-v="sync"])');
 await sleep(100);
 await page.evaluate(() => document.querySelectorAll('#modal .acch[aria-expanded=false]').forEach(head => head.click()));
}
async function connect(page, { pass = 'ein langes Passwort', repeat = pass, choice, repo = REPO, token = TOKEN } = {}) {
 await openSync(page);
 await page.fill('#modal [name=repo]', repo);
 await page.fill('#modal [name=token]', token);
 await page.fill('#modal [name=pass]', pass);
 await page.click('#modal [data-v="ok"]');
 for (let i = 0; i < 60; i++) {
  await sleep(200);
  if (await page.$('#modal [name=pass2]')) { await page.fill('#modal [name=pass2]', repeat); await page.click('#modal [data-v="ok"]'); }
  if (choice && await page.$(`#modal [data-v="${choice}"]`)) { await page.click(`#modal [data-v="${choice}"]`); choice = null; }
  const st = await page.evaluate(() => PowerSync.status);
  const modalText = await page.evaluate(() => document.getElementById('modal').hidden ? '' : document.getElementById('modal').innerText);
  if (/passt nicht|nicht gleich|öffentlich|abgelaufen/.test(modalText)) return { error: modalText };
  if (st.connected && st.lastSync && !modalText) return { ok: true };
 }
 return { error: 'Zeitüberschreitung' };
}
async function syncNow(page) { return page.evaluate(() => PowerSync.run('manual')); }

(async () => {
 const browser = await chromium.launch();

 const nur = process.argv[3];
 const dran = teil => !nur || nur === String(teil);

 if (dran(1)) {
 console.log('1. Ohne Einrichtung: keine Zugriffe auf GitHub');
 const A = await device(browser, 'A');
 await addTask(A.page, 'Nur lokal');
 await sleep(4800);
 check(gh.calls.length === 0, 'kein einziger Aufruf an api.github.com');
 check(!(await A.page.$('#syncSlot button')), 'kein Sync-Symbol oben');
 check((await titles(A.page)).includes('Nur lokal'), 'To-Do lokal gespeichert');

 console.log('2. Erstes Gerät verbinden (Passwort wiederholen falsch, dann richtig)');
 let r = await connect(A.page, { repeat: 'anders' });
 check(r.error && /nicht gleich/.test(r.error), 'falsche Wiederholung wird gemeldet');
 await A.page.click('#modal .mclose'); // schließen (1.5.0: X statt Abbrechen)
 check(!(await A.page.evaluate(() => PowerSync.status.connected)), 'nach Fehler nicht verbunden');
 r = await connect(A.page);
 check(r.ok, 'verbunden');
 check(!!gh.file, 'Datei liegt im Repo');
 const text = fileText();
 check(!text.includes('Nur lokal') && !text.includes('Beispiel'), 'Datei enthält keinen Klartext der To-Dos');
 check(JSON.parse(text).app === 'power-liste-sync', 'Datei hat den erwarteten Rahmen');
 check(await A.page.$('#syncSlot .syncbtn.sync-ok') !== null, 'Sync-Symbol zeigt „abgeglichen“');
 const cfgA = await A.page.evaluate(() => localStorage.getItem('powerliste-sync'));
 check(!cfgA.includes('ein langes Passwort'), 'Passwort selbst wird nicht gespeichert');

 console.log('3. Änderung auf A wird automatisch hochgeladen');
 const putsBefore = gh.puts;
 await addTask(A.page, 'Von Gerät A');
 await sleep(5500);
 check(gh.puts === putsBefore + 1, 'nach der Änderung genau ein Upload');

 console.log('4. Zweites Gerät mit eigener Liste: falsches Passwort, dann „Übernehmen“');
 const B = await device(browser, 'B');
 await addTask(B.page, 'Altes von B');
 r = await connect(B.page, { pass: 'falsches Passwort!' });
 check(r.error && /passt nicht/.test(r.error), 'falsches Passwort wird erkannt');
 await B.page.click('#modal .mclose');
 r = await connect(B.page, { choice: 'take' });
 check(r.ok, 'B verbunden');
 check(JSON.stringify(await titles(B.page)) === JSON.stringify(await titles(A.page)), 'B zeigt genau die Liste von A');
 check(await B.page.evaluate(() => !!localStorage.getItem('powerliste-vor-sync')), 'alte Liste von B ist aufgehoben');
 check((await B.page.innerText('#acc')).includes('Von Gerät A') || (await titles(B.page)).includes('Von Gerät A'), 'B hat das To-Do von A');

 console.log('5. Gleichzeitige Änderungen an verschiedenen To-Dos, plus Löschen');
 // A: Titel von "Von Gerät A" ändern; B: neues To-Do, und "Nur lokal" löschen
 const idOf = async (page, t) => Object.values((await saved(page)).tasks).find(x => x.t === t).id;
 const idA = await idOf(A.page, 'Von Gerät A');
 const idDel = await idOf(B.page, 'Nur lokal');
 await A.page.evaluate(([id]) => { const d = state; d.tasks[id].t = 'Von A geändert'; save(); render(); }, [idA]);
 await A.page.reload(); await sleep(300);
 await addTask(B.page, 'Neu auf B');
 await B.page.evaluate(([id]) => { const d = state; delete d.tasks[id]; save(); render(); }, [idDel]);
 await B.page.reload(); await sleep(300);
 await syncNow(A.page); await syncNow(B.page); await syncNow(A.page);
 const tA = await titles(A.page), tB = await titles(B.page);
 check(JSON.stringify(tA) === JSON.stringify(tB), 'beide Geräte gleich: ' + tA.join(', '));
 check(tA.includes('Von A geändert') && tA.includes('Neu auf B'), 'beide Änderungen sind da');
 check(!tA.includes('Nur lokal'), 'Gelöschtes bleibt gelöscht');
 // A hatte "Nur lokal" noch – nochmal abgleichen darf es nicht zurückbringen
 await syncNow(B.page); await syncNow(A.page);
 check(!(await titles(B.page)).includes('Nur lokal'), 'Gelöschtes kommt auch nach weiterem Abgleich nicht zurück');

 console.log('6. Dasselbe To-Do auf beiden Geräten geändert: neuere Änderung gewinnt');
 const idSame = await idOf(A.page, 'Neu auf B');
 await A.page.evaluate(([id]) => { const d = state; d.tasks[id].t = 'Älter (A)'; save(); render(); }, [idSame]);
 await A.page.reload(); await sleep(300);
 await A.page.evaluate(() => PowerStore.docFrom(JSON.parse(localStorage.getItem('powerliste-b-v1')))); // Änderungszeit setzen
 await sleep(50);
 await B.page.evaluate(([id]) => { const d = state; d.tasks[id].t = 'Neuer (B)'; save(); render(); }, [idSame]);
 await B.page.reload(); await sleep(300);
 await syncNow(B.page); await syncNow(A.page); await syncNow(B.page);
 check((await titles(A.page)).includes('Neuer (B)') && !(await titles(A.page)).includes('Älter (A)'), 'neuere Änderung hat gewonnen');

 console.log('7. Neue Datenfelder werden mitgenommen');
 await A.page.evaluate(([id]) => { const d = state; d.tasks[id].neuesFeld = { x: 1 }; d.zukunft = ['a']; d.view = 'heute'; save(); render(); }, [idSame]);
 await A.page.reload(); await sleep(300);
 await syncNow(A.page); await syncNow(B.page);
 const putsAfter7 = gh.puts;
 const sB = await saved(B.page);
 check(sB.tasks[idSame].neuesFeld && sB.tasks[idSame].neuesFeld.x === 1, 'neues Feld am To-Do ist auf B');
 check(Array.isArray(sB.zukunft) && sB.zukunft[0] === 'a', 'neues Feld oben in der Liste ist auf B');
 check(sB.view !== 'heute', 'Ansicht (Tab) bleibt pro Gerät');
 await A.page.evaluate(() => { const d = state; d.view = 'baum'; save(); render(); });
 await A.page.reload(); await sleep(300);
 check(gh.puts === putsAfter7, 'nur Ansicht geändert: kein Upload');

 console.log('8. Bereiche: Reihenfolge und Umbenennen');
 await A.page.evaluate(() => { const d = state; d.cats.reverse(); d.cats[0].name = 'Zuerst'; save(); render(); });
 await A.page.reload(); await sleep(300);
 await syncNow(A.page); await syncNow(B.page);
 check(JSON.stringify((await saved(B.page)).cats.map(c => c.name)) === JSON.stringify((await saved(A.page)).cats.map(c => c.name)), 'Bereiche auf B in gleicher Reihenfolge und mit neuem Namen');

 console.log('9. Konflikt beim Schreiben: Abgleich beginnt von vorn');
 await addTask(A.page, 'Trotz Konflikt');
 gh.failNextPut = 1;
 r = await syncNow(A.page);
 check(r.ok, 'Abgleich hat nach Konflikt geklappt');
 await syncNow(B.page);
 check((await titles(B.page)).includes('Trotz Konflikt'), 'To-Do ist auf B angekommen');

 console.log('10. Abgelaufener Schlüssel und offline');
 gh.tokenValid = false;
 r = await syncNow(A.page);
 check(!r.ok && r.code === 'token', 'abgelaufener Schlüssel wird erkannt');
 check(await A.page.$('#syncSlot .sync-fehler') !== null, 'Symbol zeigt Störung');
 check(/abgelaufen/.test(await A.page.innerText('#toast')), 'Hinweis unten erklärt es');
 gh.tokenValid = true;
 await A.context.setOffline(true); gh.offline = true;
 await addTask(A.page, 'Offline notiert');
 r = await syncNow(A.page);
 check(!r.ok, 'offline kein Abgleich');
 check(await A.page.$('#syncSlot .sync-offline, #syncSlot .sync-fehler') !== null, 'Symbol zeigt offline/gestört');
 check((await titles(A.page)).includes('Offline notiert'), 'lokal trotzdem gespeichert');
 await A.context.setOffline(false); gh.offline = false;
 await sleep(1500);
 await syncNow(A.page); await syncNow(B.page);
 check((await titles(B.page)).includes('Offline notiert'), 'nach Rückkehr ins Netz auf B');

 console.log('11. Sicherung laden ersetzt die Liste auf allen Geräten');
 const backup = JSON.stringify({ app: 'power-liste', format: 1, data: { name: 'Aus Datei', tasks: { x1: { id: 'x1', t: 'Aus der Sicherung', needs: [], soft: [], done: false, goal: true, cat: null, prio: 0, created: 1, doneAt: null } }, cats: [{ id: 'arbeit', name: 'Arbeit', color: '#5b8def', subs: [] }], inbox: [] } });
 await A.page.evaluate(text => {
  const input = document.getElementById('importFile');
  const dt = new DataTransfer(); dt.items.add(new File([text], 's.json', { type: 'application/json' }));
  input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true }));
 }, backup);
 await sleep(200);
 await A.page.click('#modal [data-v="ok"]');
 await sleep(200);
 // So viel auf einmal löschen: Beide Geräte halten an und fragen (siehe 20)
 for (const dev of [A, B]) {
  r = await syncNow(dev.page);
  check(!r.ok && r.code === 'schwund', dev.name + ' fragt nach, bevor die alte Liste verschwindet');
  await openSync(dev.page);
  await dev.page.click('#modal [data-v="drop"]'); await sleep(800);
 }
 check(JSON.stringify(await titles(B.page)) === JSON.stringify(['Aus der Sicherung']), 'B zeigt nur noch die geladene Sicherung');

 console.log('12. Offenes Menü am „+“ bleibt beim Abgleich stehen');
 await addTask(B.page, 'Während das Menü offen ist');
 await syncNow(B.page);
 await A.page.click('#qbar .qadd');
 const abgleich = syncNow(A.page);
 await sleep(1500);
 check(await A.page.$('.kindmenu') !== null, 'Menü ist nach dem Abgleich noch offen');
 if (await A.page.$('.kindmenu')) await A.page.click('#qbar .qadd');
 check(await A.page.$('.kindmenu') === null, 'Tipp aufs „+“ schließt es');
 await abgleich;
 check((await titles(A.page)).includes('Während das Menü offen ist'), 'danach kommt die Änderung an');
 await A.page.evaluate(() => { const t = Object.values(state.tasks).find(x => x.t === 'Während das Menü offen ist'); delete state.tasks[t.id]; save(); render(); });
 await syncNow(A.page); await syncNow(B.page);

 console.log('13. Laptop war mehrere Tage zu: Abgehaktes vom Handy bleibt abgehakt');
 // A = Handy, B = Laptop. Die Uhr beider Geräte wird gestellt, „zu“ heißt: Die Seite ist weg, der Speicher bleibt.
 const start = new Date(); start.setHours(10, 0, 0, 0);
 const at = (days, hours = 0) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + days, 10 + hours);
 const open = async (dev, time) => { await dev.page.clock.setFixedTime(time); await dev.page.goto(ORIGIN + '/index.html'); await sleep(300); };
 const close = dev => dev.page.goto('about:blank');
 const byTitle = async (page, t) => Object.values((await saved(page)).tasks).find(x => x.t === t);
 const tick = (page, title) => page.evaluate(async t => { await toggleDone(Object.values(state.tasks).find(x => x.t === t).id); }, title);
 const plan = (page, title) => page.evaluate(t => { setToday(Object.values(state.tasks).find(x => x.t === t).id, true); save(); render(); }, title);
 const key = date => A.page.evaluate(t => dayKeyOf(new Date(t)), date.getTime());
 await open(A, at(0)); await open(B, at(0));
 for (const t of ['Einmal', 'Täglich', 'Später']) await addTask(A.page, t);
 await plan(A.page, 'Einmal');
 await A.page.evaluate(() => {
  Object.values(state.tasks).find(x => x.t === 'Täglich').rep = { days: [0, 1, 2, 3, 4, 5, 6], from: todayKey(), end: 'never' };
  applyRepeats(); save(); render();
 });
 await syncNow(A.page); await syncNow(B.page);
 check((await byTitle(B.page, 'Einmal')).today && (await byTitle(B.page, 'Täglich')).today, 'beide Geräte haben den Tagesplan von Tag 1');
 await close(B);
 await open(A, at(3));
 await tick(A.page, 'Einmal'); await tick(A.page, 'Täglich');
 await syncNow(A.page);
 await open(B, at(3, 2));
 await syncNow(B.page); await syncNow(A.page);
 for (const [dev, name] of [[B, 'Laptop'], [A, 'Handy']]) {
  check((await byTitle(dev.page, 'Einmal')).done, `${name}: einmaliges To-Do ist abgehakt`);
  const daily = await byTitle(dev.page, 'Täglich');
  check(daily.done && daily.repDone === await key(at(3)), `${name}: Wiederholtes ist für heute abgehakt`);
 }
 // Das Handy hat den Tageswechsel selbst noch nicht erlebt: Sein alter Tagesplan darf am Laptop nicht wieder auftauchen
 await close(B);
 await open(A, at(5));
 await plan(A.page, 'Später'); await tick(A.page, 'Später'); await tick(A.page, 'Täglich');
 await syncNow(A.page);
 await open(B, at(6));
 await syncNow(B.page);
 const later = await byTitle(B.page, 'Später');
 check(later.done && !later.today, 'Gestern Abgehaktes ist abgehakt und steht nicht mehr im Tagesplan');
 const dailyNext = await byTitle(B.page, 'Täglich');
 check(!dailyNext.done && dailyNext.today && dailyNext.todayDay === await key(at(6)), 'Wiederholtes von gestern ist heute wieder offen im Tagesplan');
 await open(A, at(6, 1));
 await syncNow(A.page); await syncNow(B.page);
 check(JSON.stringify(Object.entries((await saved(A.page)).tasks).sort()) === JSON.stringify(Object.entries((await saved(B.page)).tasks).sort()), 'danach sind beide Geräte gleich');
 await syncNow(A.page); await syncNow(B.page); // zur Ruhe kommen lassen
 const putsQuiet = gh.puts;
 await syncNow(A.page); await syncNow(B.page); await syncNow(A.page);
 check(gh.puts === putsQuiet, 'kein Hin und Her: ohne Änderung kein weiterer Upload');
 // Eine Änderung von Hand am Laptop gewinnt weiter gegen Älteres vom Handy
 await B.page.clock.setFixedTime(at(6, 2));
 await tick(B.page, 'Einmal');
 await syncNow(B.page); await syncNow(A.page);
 check(!(await byTitle(A.page, 'Einmal')).done, 'am Laptop wieder geöffnet: gilt auch am Handy');
 await A.page.evaluate(() => { for (const t of Object.values(state.tasks)) if (['Einmal', 'Täglich', 'Später'].includes(t.t)) delete state.tasks[t.id]; save(); render(); });
 await syncNow(A.page); await syncNow(B.page);

 console.log('14. Trennen');
 await openSync(B.page);
 await B.page.click('#modal [data-v="off"]'); await sleep(100);
 await B.page.click('#modal [data-v="off"]'); await sleep(100);
 check(!(await B.page.evaluate(() => PowerSync.status.connected)), 'B getrennt');
 check(!(await B.page.evaluate(() => localStorage.getItem('powerliste-sync'))), 'Token und Schlüssel auf B gelöscht');
 check((await titles(B.page)).length === 1, 'Liste bleibt auf B');

 console.log('15. Öffentliches Repo wird abgelehnt');
 const C = await device(browser, 'C');
 gh.private = false;
 r = await connect(C.page, { choice: 'take' });
 check(r.error && /öffentlich/.test(r.error), 'öffentliches Repo abgelehnt');
 gh.private = true;

 }

 // ---- Schutz vor Datenverlust ----
 const KEY = 'powerliste-b-v1';
 const ALLE = ['Eins', 'Zwei', 'Drei', 'Vier', 'Fünf', 'Sechs'];
 const hatAlle = async page => { const t = await titles(page); return ALLE.every(x => t.includes(x)); };
 const reopen = async page => { await page.goto(ORIGIN + '/index.html'); await sleep(400); };
 // Zwei frische Geräte mit derselben Liste. vorher(B) läuft, bevor B sich verbindet
 async function paar(vorher) {
  gh.file = null;
  const X = await device(browser, 'X');
  for (const t of ALLE) await addTask(X.page, t);
  let r = await connect(X.page);
  if (!r.ok) throw new Error(r.error);
  const Y = await device(browser, 'Y');
  if (vorher) await vorher(Y);
  r = await connect(Y.page, { choice: 'take' });
  if (!r.ok) throw new Error(r.error);
  return [X, Y];
 }
 const beideGleichen = async (X, Y) => { await syncNow(Y.page); await syncNow(X.page); await syncNow(Y.page); };
 const pruefeAlle = async (X, Y, text) => {
  check(await hatAlle(X.page), text + ': anderes Gerät hat noch alles');
  check(await hatAlle(Y.page), text + ': betroffenes Gerät hat wieder alles');
 };

 if (dran(16)) console.log('16. Liste auf einem Gerät weg oder kaputt: nichts wird gelöscht');
 if (dran(16)) for (const [text, kaputt] of [
  ['Liste fehlt', k => localStorage.removeItem(k)],
  ['kein gültiges JSON', k => localStorage.setItem(k, localStorage.getItem(k).slice(0, 200))],
  ['Laden scheitert', k => { const d = JSON.parse(localStorage.getItem(k)); d.cats.push(null); localStorage.setItem(k, JSON.stringify(d)); }]
 ]) {
  const [X, Y] = await paar();
  await Y.page.evaluate(kaputt, KEY);
  await reopen(Y.page);
  await beideGleichen(X, Y);
  await pruefeAlle(X, Y, text);
  if (text !== 'Liste fehlt') check(await Y.page.evaluate(() => !!localStorage.getItem('powerliste-unlesbar')), text + ': unlesbare Liste ist aufgehoben');
  await X.context.close(); await Y.context.close();
 }

 if (dran(17)) {
  console.log('17. App zweimal im selben Browser offen, das zweite Fenster hat einen alten Stand');
  let zweites;
  const [X, Y] = await paar(async dev => { zweites = await dev.context.newPage(); await reopen(zweites); });
  await zweites.evaluate(() => { state.view = 'heute'; save(); render(); });
  await zweites.close();
  await reopen(Y.page);
  await beideGleichen(X, Y);
  await pruefeAlle(X, Y, 'Fenster von vor dem Verbinden');
  // Dasselbe mit einem Fenster, dem nur das Neueste fehlt. Gelöschtes darf dabei nicht zurückkommen
  zweites = await Y.context.newPage(); await reopen(zweites);
  await addTask(X.page, 'Ganz neu');
  await X.page.evaluate(() => { delete state.tasks[Object.values(state.tasks).find(t => t.t === 'Sechs').id]; save(); render(); });
  await syncNow(X.page); await syncNow(Y.page);
  await zweites.evaluate(() => { state.view = 'heute'; save(); });
  await zweites.close();
  await reopen(Y.page);
  await beideGleichen(X, Y);
  for (const dev of [X, Y]) {
   const t = await titles(dev.page);
   check(t.includes('Ganz neu') && !t.includes('Sechs'), dev.name + ': Neues ist da, Gelöschtes bleibt gelöscht');
  }
  await X.context.close(); await Y.context.close();
 }

 if (dran(18)) {
  console.log('18. Speicher voll: Hinweis, und nichts geht verloren');
  const [X, Y] = await paar();
  await Y.page.evaluate(k => {
   const set = Storage.prototype.setItem;
   Storage.prototype.setItem = function (key, value) { if (key === k) throw new DOMException('voll', 'QuotaExceededError'); return set.call(this, key, value); };
  }, KEY);
  await addTask(X.page, 'Während voll');
  await syncNow(X.page); await syncNow(Y.page);
  check(/Speichern ging nicht/.test(await Y.page.innerText('#toast')), 'Hinweis erscheint');
  await reopen(Y.page);
  await beideGleichen(X, Y);
  await pruefeAlle(X, Y, 'Speicher voll');
  check((await titles(X.page)).includes('Während voll'), 'auch das Neueste ist noch da');
  await X.context.close(); await Y.context.close();
 }

 if (dran(19)) {
  console.log('19. Übernehmen scheitert in der App: nichts gilt als gelöscht');
  const [X, Y] = await paar();
  await addTask(X.page, 'Macht Ärger');
  await syncNow(X.page);
  await Y.page.evaluate(() => { window.echt = normalizeCards; normalizeCards = () => { if (Object.values(state.tasks).some(t => t.t === 'Macht Ärger')) throw new Error('kaputt'); return echt(); }; });
  check(!(await syncNow(Y.page)).ok, 'Abgleich meldet den Fehler');
  await Y.page.evaluate(() => { normalizeCards = echt; });
  await beideGleichen(X, Y);
  await pruefeAlle(X, Y, 'nach dem Fehler');
  check((await titles(X.page)).includes('Macht Ärger') && (await titles(Y.page)).includes('Macht Ärger'), 'das neue To-Do ist auf beiden da');
  await X.context.close(); await Y.context.close();
 }

 if (dran(20)) {
  console.log('20. Großer Schwund: Abgleich hält an und fragt');
  const [X, Y] = await paar();
  const leeren = page => page.evaluate(() => { for (const id of Object.keys(state.tasks)) delete state.tasks[id]; save(); render(); });
  await leeren(Y.page);
  let puts = gh.puts;
  let r = await syncNow(Y.page);
  check(!r.ok && r.code === 'schwund' && gh.puts === puts, 'angehalten, nichts ins Repo geschrieben');
  check(/angehalten/.test(await Y.page.innerText('#toast')), 'Hinweis erscheint');
  await openSync(Y.page);
  await Y.page.click('#modal [data-v="keep"]'); await sleep(800);
  await beideGleichen(X, Y);
  await pruefeAlle(X, Y, '„Alles behalten“');
  // Gewolltes Löschen kommt durch, das andere Gerät fragt vor dem Übernehmen selbst noch einmal
  await leeren(Y.page);
  await syncNow(Y.page);
  await openSync(Y.page);
  await Y.page.click('#modal [data-v="drop"]'); await sleep(800);
  check(!(await titles(Y.page)).length, '„Löschen ist gewollt“ löscht');
  r = await syncNow(X.page);
  check(!r.ok && r.code === 'schwund' && await hatAlle(X.page), 'ein Gerät mit voller Liste übernimmt ein leeres Repo nicht ungefragt');
  await openSync(X.page);
  await X.page.click('#modal [data-v="keep"]'); await sleep(800);
  await beideGleichen(X, Y);
  await pruefeAlle(X, Y, 'volle Liste rettet leeres Repo');
  puts = gh.puts;
  await beideGleichen(X, Y);
  check(gh.puts === puts, 'danach Ruhe: kein weiterer Upload');
  await X.context.close(); await Y.context.close();
 }

 if (dran(21)) {
  console.log('21. Früheren Stand zurückholen');
  gh.verlauf = [];
  const tag = (zurueck, stunde) => { const d = new Date(); d.setDate(d.getDate() - zurueck); d.setHours(stunde, 0, 0, 0); return d; };
  const oeffnen = async page => {
   await page.click('[data-act="menu"] >> visible=true');
   await page.click(':is(.ctxmenu [data-act="backup"],#modal [data-v="backup"])');
   await page.click('#modal [data-sec="frueher"] .acch');
   await page.waitForFunction(() => { const s = document.querySelector('#rhstatus'); return s && !s.textContent; });
   await sleep(500);
  };
  gh.jetzt = tag(5, 12);
  const [X, Y] = await paar();
  // Vor drei Tagen: ein neues To-Do, danach verschwindet fast alles (gewollt, damit es im Repo ankommt)
  gh.jetzt = tag(3, 9);
  await addTask(X.page, 'Später dazu'); await syncNow(X.page); await syncNow(Y.page);
  gh.jetzt = tag(3, 20);
  await X.page.evaluate(alle => { const weg = Object.values(state.tasks).filter(t => alle.includes(t.t)); weg.forEach(t => deleteTask(t.id)); save(); render(); }, ALLE);
  await syncNow(X.page);
  if (await X.page.evaluate(() => PowerSync.status.state) === 'fehler') await X.page.evaluate(() => PowerSync.run('drop'));
  await sleep(300);
  await Y.page.evaluate(() => PowerSync.run('drop')); await sleep(300);
  check(!(await titles(X.page)).includes(ALLE[0]) && !(await titles(Y.page)).includes(ALLE[0]), 'Ausgangslage: auf beiden Geräten gelöscht');
  gh.jetzt = null;
  await addTask(X.page, 'Von heute'); await syncNow(X.page);

  let puts = gh.puts;
  await oeffnen(X.page);
  let zeilen = await X.page.$$eval('#rhtage .rhrow', els => els.map(e => e.innerText));
  check(zeilen.length === 3 && /^Heute/.test(zeilen[0]), 'je Tag mit Änderung eine Zeile, Tage ohne Änderung fehlen: ' + zeilen.length);
  check(/viele To-Dos verschwunden/.test(zeilen[2]) && !/viele/.test(zeilen[0] + zeilen[1]), 'der Tag vor dem Verlust ist markiert');
  const kopien = await X.page.$$eval('.rhrow[data-v^="k"]', els => els.map(e => e.innerText));
  check(kopien.length === 1 && kopien[0].includes(String(ALLE.length)), 'Kopie vor der großen Löschung liegt auf dem Gerät');
  // Anderer Zeitpunkt am Tag des Verlusts: morgens war noch alles da
  await X.page.click('#rhtage .rhrow:nth-child(2)'); await sleep(400);
  await X.page.click('#modal [data-v="zeiten"]'); await sleep(400);
  const zeiten = await X.page.$$eval('#modal .rhrow', els => els.map(e => e.innerText));
  check(zeiten.length >= 2 && /^20:00/.test(zeiten[0]) && /^09:00/.test(zeiten.at(-1)), 'Uhrzeiten des Tages, neueste oben: ' + zeiten.length);
  await X.page.click('#modal .rhrow:last-child'); await sleep(500);
  const fehlt = await X.page.$$eval('#rhoffen .rhrow', els => els.length);
  check(fehlt === ALLE.length, 'genau das Verschwundene wird angeboten: ' + fehlt);
  check(await X.page.$eval('#modal [data-v="holen"]', b => b.disabled), 'ohne Auswahl ist der Knopf aus');
  check(gh.puts === puts, 'bis hierher nichts ins Repo geschrieben');
  // Nur eines zurückholen
  await X.page.click('#rhoffen .rhrow:first-child');
  const einer = await X.page.$eval('#rhoffen .rhrow:first-child span', e => e.firstChild.textContent);
  await X.page.click('#modal [data-v="holen"]'); await sleep(300);
  let t = await titles(X.page);
  check(t.includes(einer) && ALLE.filter(x => t.includes(x)).length === 1 && t.includes('Von heute') && t.includes('Später dazu'), 'nur das Gewählte ist zurück, der Rest unverändert');
  await syncNow(X.page); await syncNow(Y.page);
  check((await titles(Y.page)).includes(einer), 'kommt auch auf das andere Gerät');
  // Alles aus der Kopie auf dem Gerät
  await oeffnen(X.page);
  await X.page.click('.rhrow[data-v^="k"]'); await sleep(400);
  await X.page.click('#rhalle');
  await X.page.click('#modal [data-v="holen"]'); await sleep(300);
  await beideGleichen(X, Y);
  await pruefeAlle(X, Y, 'aus der Kopie');
  puts = gh.puts; await beideGleichen(X, Y);
  check(gh.puts === puts, 'danach Ruhe: kein weiterer Upload');
  // Ganze Liste ersetzen und rückgängig machen
  const vorher = await titles(X.page);
  await oeffnen(X.page);
  await X.page.click('#rhtage .rhrow:last-child'); await sleep(400);
  await X.page.click('.rhfold:last-of-type > summary');
  await X.page.click('#modal [data-v="ganz"]'); await sleep(200);
  await X.page.click('#modal [data-v="ok"]'); await sleep(300);
  t = await titles(X.page);
  check(await hatAlle(X.page) && !t.includes('Von heute') && !t.includes('Später dazu'), 'ganze Liste ist wie vor fünf Tagen');
  await X.page.click('#undo'); await sleep(300);
  check(JSON.stringify(await titles(X.page)) === JSON.stringify(vorher), '„Rückgängig“ bringt die Liste von eben zurück');
  // Eigene Geräte: Ein getipptes To-Do geht ab, auch wenn das Eingabefeld offen bleibt
  await X.page.focus('#qin'); await X.page.keyboard.type('Feld bleibt offen'); await X.page.keyboard.press('Enter');
  puts = gh.puts;
  for (let i = 0; i < 20 && gh.puts === puts; i++) await sleep(500);
  check(gh.puts > puts && await X.page.evaluate(() => isBusy()), 'eigene Geräte: Neues geht ab, auch wenn das Eingabefeld offen bleibt');
  await X.page.evaluate(() => document.activeElement.blur());
  // Offline: verständlicher Hinweis, nichts geht kaputt
  gh.offline = true;
  await X.page.click('[data-act="menu"] >> visible=true'); await X.page.click(':is(.ctxmenu [data-act="backup"],#modal [data-v="backup"])'); await X.page.click('#modal [data-sec="frueher"] .acch'); await sleep(500);
  check(/nicht erreichbar|Offline/.test(await X.page.innerText('#rhstatus')), 'offline: Hinweis statt Tage');
  gh.offline = false;
  await X.context.close(); await Y.context.close();
 }

 if (dran(22)) {
  console.log('22. Geteilte Kategorie: zwei Personen mit je zwei Geräten');
  gh.file = null; gh.verlauf = [];
  const A1 = await device(browser, 'A1'), A2 = await device(browser, 'A2'), B1 = await device(browser, 'B1'), B2 = await device(browser, 'B2');
  const alle = [A1, A2, B1, B2];
  // Karte mit To-Dos in eine Kategorie legen; ids vorgeben, damit der Test sie wiederfindet
  const lege = (d, ort, ids, extra = {}) => d.page.evaluate(([ort, ids, extra]) => {
   const [cat, area] = ort;
   const neu = (titel, more) => { const id = titel.replace(/ /g, '-'); state.tasks[id] = { id, t: titel, needs: [], soft: [], done: false, doneAt: null, goal: false, cat: null, prio: 0, created: 1, ...more, ...(more.today ? { todayDay: todayKey() } : {}) }; };
   neu('k-' + ids[0], { kind: 'card', t: '', cat, area });
   ids.forEach(id => neu(id, { in: 'k-' + ids[0].replace(/ /g, '-'), ...extra }));
   save(); render();
  }, [ort, ids, extra]);
  // Ein To-Do nach seinem Titel ändern
  const aendere = (d, titel, fn) => d.page.evaluate(([titel, fn]) => {
   const task = Object.values(state.tasks).find(t => t.t === titel && t.kind !== 'card');
   new Function('task', 'state', fn)(task, state); save(); render();
  }, [titel, fn]);
  const hole = async (d, titel) => Object.values((await saved(d.page)).tasks).find(t => t.t === titel && t.kind !== 'card');
  const eigen = d => d.page.evaluate(() => PowerSync.run('manual'));
  const teilen = (d, modes) => d.page.evaluate(async modes => {
   const r = await PowerTeilen.run(modes || {});
   return { ok: r.ok, errors: Object.values(r.errors).map(e => e.code || String(e)), stopped: PowerTeilen.status.stopped };
  }, modes);
  const runde = async (n = 3) => { for (let i = 0; i < n; i++) for (const d of alle) { await eigen(d); await teilen(d); } };
  const gemeinsamText = async () => {  // entschlüsselt alles im gemeinsamen Repo
   const texte = Object.entries(dateien).filter(([name]) => name.startsWith(GEMEINSAM)).map(([, f]) => Buffer.from(f.content, 'base64').toString());
   return A1.page.evaluate(async texte => (await Promise.all(texte.map(async t => JSON.stringify(await PowerSync.kern.unseal(t, state.verbindungen[0].key))))).join('\n'), texte);
  };
  const kategorieVon = async d => (await saved(d.page)).cats.flatMap(b => b.subs.map(k => ({ ...k, bereich: b.id }))).find(k => k.geteilt);
  const geteilteTitel = async d => { const k = await kategorieVon(d), s = await saved(d.page); return k ? Object.values(s.tasks).filter(t => t.kind !== 'card' && s.tasks[t.in] && s.tasks[t.in].area === k.id && s.tasks[t.in].cat === k.bereich).map(t => t.t).sort().join(',') : '-'; };

  const kim = { repo: 'todo-kim', token: TOKEN_KIM, pass: 'Passwort von Kim' };
  await lege(A1, ['arbeit', 'akq'], ['Milch', 'Brot'], { today: true, tags: ['geheim-a'] });
  await lege(A1, ['arbeit', 'daily'], ['Nur Bo']);
  await lege(B1, ['privat', 'alltag'], ['Nur Kim']);
  check((await connect(A1.page)).ok && (await connect(A2.page, { choice: 'take' })).ok, 'Bo: beide Geräte verbunden');
  check((await connect(B1.page, kim)).ok && (await connect(B2.page, { ...kim, choice: 'take' })).ok, 'Kim: beide Geräte verbunden');
  const vorher = Object.keys(dateien).length;
  await A1.page.evaluate(() => PowerTeilen.run());
  check(Object.keys(dateien).length === vorher, 'ohne Verbindung geht nichts an ein gemeinsames Repo');

  const v1 = await A1.page.evaluate(([repo, token]) => PowerTeilen.verbinden({ repo, token, pass: 'zusammen sicher', name: 'Bo' }).then(v => v.id), [GEMEINSAM, TOKEN]);
  const falsch = await B1.page.evaluate(([repo, token]) => PowerTeilen.verbinden({ repo, token, pass: 'falsch geraten', name: 'Kim' }).then(() => 'ok', e => e.code), [GEMEINSAM, TOKEN_KIM]);
  check(falsch === 'passwort' && !(await saved(B1.page)).verbindungen, 'falsches gemeinsames Passwort wird erkannt, nichts gespeichert');
  const alteId = (await hole(A1, 'Milch')).id;
  const teil = await A1.page.evaluate(v => PowerTeilen.teilen('arbeit', 'akq', v), v1);
  check((await hole(A1, 'Milch')).id !== alteId, 'To-Dos bekommen beim Teilen neue IDs');
  const v2 = await B1.page.evaluate(([repo, token]) => PowerTeilen.verbinden({ repo, token, pass: 'zusammen sicher', name: 'Kim' }).then(v => v.id), [GEMEINSAM, TOKEN_KIM]);
  await teilen(B1);
  const angebote = await B1.page.evaluate(v => PowerTeilen.angebote(v), v2);
  check(angebote.length === 1 && angebote[0].name === 'Akquise & Marketing' && angebote[0].von === 'Bo', 'Kim sieht die geteilte Kategorie als Angebot');
  await B1.page.evaluate(([v, t]) => PowerTeilen.beitreten(v, t, 'privat'), [v2, teil]);
  await runde();
  for (const d of alle) check(await geteilteTitel(d) === 'Brot,Milch', d.name + ' zeigt den Inhalt der geteilten Kategorie');
  check(!(await titles(B2.page)).includes('Nur Bo') && !(await titles(A2.page)).includes('Nur Kim'), 'Ungeteiltes bleibt bei jeder Person');
  check(!(await hole(B1, 'Milch')).today && (await hole(A2, 'Milch')).today, 'Tagesplan bleibt privat');
  let text = await gemeinsamText();
  check(/Milch/.test(text) && !/geheim-a|Nur Bo|Nur Kim|"today"|"token"/.test(text), 'im gemeinsamen Repo steht nichts Privates');
  check(!Object.values(dateien).some(f => /Milch/.test(Buffer.from(f.content, 'base64').toString())), 'dort ist alles verschlüsselt');
  let puts = gh.puts;
  await runde(1);
  check(gh.puts === puts, 'danach Ruhe: kein weiterer Upload');

  // Gleichzeitig am selben To-Do, ohne dazwischen abzugleichen
  await aendere(A1, 'Brot', "task.list = [{ id: 'p1', t: 'Eins' }, { id: 'p2', t: 'Zwei' }]");
  await runde();
  await aendere(A1, 'Brot', "task.done = true; task.doneAt = Date.now(); task.list[0].done = true");
  await aendere(B2, 'Brot', "task.t = 'Brot vom Markt'; task.list[1].done = true");
  await aendere(B1, 'Milch', 'task.today = true');
  await runde();
  for (const d of alle) {
   const t = await hole(d, 'Brot vom Markt');
   check(t && t.done && t.list.every(p => p.done), d.name + ': Abhaken, neuer Titel und beide Listenpunkte sind da');
  }
  // Karte gelöscht, während die andere Person etwas darauf legt
  await lege(A1, [(await kategorieVon(A1)).bereich, (await kategorieVon(A1)).id], ['Altes']);
  await runde();
  await aendere(B1, 'Altes', "state.tasks.dazu = { ...task, id: 'dazu', t: 'Neu dazu' }");
  await aendere(A1, 'Altes', 'delete state.tasks[task.in]; delete state.tasks[task.id]');
  await runde();
  for (const d of alle) check(await geteilteTitel(d) === 'Brot vom Markt,Milch,Neu dazu', d.name + ': Neues auf einer gelöschten Karte geht nicht verloren');

  // Herausziehen: bei der eigenen Person bleibt es, auf allen Geräten
  await aendere(A1, 'Neu dazu', "state.tasks[task.in].cat = 'arbeit'; state.tasks[task.in].area = 'daily'");
  await A1.page.click('#modal [data-v="mir"]');
  await runde();
  check((await titles(A1.page)).includes('Neu dazu') && (await titles(A2.page)).includes('Neu dazu'), 'Herausgezogenes bleibt auf beiden eigenen Geräten');
  check(!(await titles(B1.page)).includes('Neu dazu') && !(await titles(B2.page)).includes('Neu dazu'), 'bei der anderen Person ist es weg');

  // Kategorie bei sich woandershin schieben, umbenennen
  await B2.page.evaluate(() => { const von = state.cats.find(b => b.subs.some(k => k.geteilt)), k = von.subs.find(k => k.geteilt); moveKategorieTo(von.id, k.id, 'arbeit', 1); k.name = 'Einkauf'; save(); });
  await runde();
  check((await kategorieVon(B1)).bereich === 'arbeit' && await geteilteTitel(B1) === 'Brot vom Markt,Milch' && (await kategorieVon(A1)).name === 'Einkauf', 'eigener Ort bleibt privat, der Name gilt für beide');

  // Sicherung laden, App leeren, kopieren, duplizieren
  const datei = await A1.page.evaluate(() => JSON.stringify(ohneZugaenge(state)));
  check(!datei.includes(TOKEN) && !datei.includes('verbindungen'), 'Sicherungen enthalten keinen Zugang zum gemeinsamen Repo');
  const alles = Array.from({ length: 8 }, (_, i) => 'Viel ' + i);
  await lege(A1, [(await kategorieVon(A1)).bereich, (await kategorieVon(A1)).id], alles);
  await runde();
  const inhalt = await geteilteTitel(B1);
  await A1.page.evaluate(() => { state = migrate(mitGeteiltem(seed())); save(); render(); });
  check(await geteilteTitel(A1) === inhalt && (await saved(A1.page)).verbindungen.length === 1, '„App komplett leeren“ lässt Geteiltes stehen');
  await A1.page.evaluate(d => { state = migrate(mitGeteiltem(JSON.parse(d))); save(); render(); }, datei);
  check(await geteilteTitel(A1) === inhalt, 'eine alte Sicherung laden auch');
  await A1.page.evaluate(() => { const b = state.cats.find(b => b.subs.some(k => k.geteilt)), k = b.subs.find(k => k.geteilt); duplicateKategorie(b.id, k.id, b.id, 0); });
  check((await saved(A1.page)).cats.flatMap(b => b.subs).filter(k => k.geteilt).length === 1, 'eine Kopie der Kategorie ist nicht geteilt');
  await runde();
  check(await geteilteTitel(B1) === inhalt && await geteilteTitel(A2) === inhalt, 'bei allen unverändert');

  // Notbremse je Kategorie
  const leeren = d => d.page.evaluate(() => { const k = state.cats.flatMap(b => b.subs).find(k => k.geteilt); Object.values(state.tasks).filter(c => c.kind === 'card' && c.area === k.id).forEach(c => { Object.values(state.tasks).forEach(t => { if (t.in === c.id) delete state.tasks[t.id]; }); delete state.tasks[c.id]; }); save(); render(); });
  await leeren(B1);
  let r = await teilen(B1);
  check(!r.ok && r.errors.includes('schwund') && r.stopped[teil].lost >= 8, 'viele To-Dos auf einmal gelöscht: Abgleich hält an');
  await teilen(A1);
  check(await geteilteTitel(A1) === inhalt, 'bei der anderen Person ist noch alles da');
  r = await teilen(B1, { [teil]: 'keep' });
  check(r.ok && await geteilteTitel(B1) === inhalt, '„Behalten“ holt alles zurück');
  await runde();
  for (const d of alle) check(await geteilteTitel(d) === inhalt, d.name + ' hat wieder alles');

  // Rückgängig: „Milch“ gelöscht und zurückgeholt
  await A1.page.evaluate(() => { undoSnapshot = snapshot(); const t = Object.values(state.tasks).find(t => t.t === 'Milch' && state.cats.some(b => b.subs.some(k => k.geteilt && k.id === state.tasks[t.in].area))); delete state.tasks[t.id]; save(); render(); });
  await A1.page.evaluate(() => { undoLast(); });
  await runde();
  check(await geteilteTitel(B2) === inhalt, '„Rückgängig“ kommt bei der anderen Person an');

  // Kategorie nur bei sich entfernen, wieder beitreten
  await B1.page.evaluate(() => { state.cats.forEach(b => { const k = b.subs.find(k => k.geteilt); if (!k) return; Object.values(state.tasks).forEach(t => { const c = t.kind === 'card' ? t : state.tasks[t.in]; if (c && c.area === k.id) t.weg = true; }); b.subs.splice(b.subs.indexOf(k), 1); }); Object.values(state.tasks).forEach(t => { if (t.weg) delete state.tasks[t.id]; }); save(); render(); });
  await teilen(B1); await teilen(A1);
  check(await geteilteTitel(A1) === inhalt, 'Kategorie nur bei Kim entfernt: bei Bo bleibt alles');
  await B1.page.evaluate(([v, t]) => PowerTeilen.beitreten(v, t, 'privat'), [v2, teil]);
  check(await geteilteTitel(B1) === inhalt, 'wieder beigetreten: alles ist wieder da');

  // Offline und danach
  gh.offline = true;
  await aendere(A2, 'Milch', "task.note = 'offline geschrieben'");
  r = await teilen(A2);
  check(!r.ok, 'offline: Fehler statt Datenverlust');
  gh.offline = false;
  await runde();

  // Beenden: beide behalten alles, danach getrennt
  await A1.page.evaluate(t => PowerTeilen.beenden(t), teil);
  await runde();
  for (const d of alle) check(!(await kategorieVon(d)) && (await titles(d.page)).includes('Brot vom Markt') && (await titles(d.page)).includes('Viel 7'), d.name + ': Freigabe beendet, To-Dos sind noch da');
  puts = gh.puts;
  await runde(1);
  check(gh.puts === puts, 'am Ende Ruhe: kein weiterer Upload');
  for (const d of alle) await d.context.close();
 }

 if (dran(23)) {
  console.log('23. Geteilte Kategorie: alles über die Oberfläche');
  gh.file = null; gh.verlauf = [];
  Object.keys(dateien).forEach(name => { delete dateien[name]; });
  const A = await device(browser, 'A'), B = await device(browser, 'B');
  await B.page.setViewportSize({ width: 1280, height: 860 });
  // BILDER=ordner legt Bildschirmfotos ab
  const bild = async (d, name) => { if (process.env.BILDER) { await sleep(350); await d.page.screenshot({ path: path.join(process.env.BILDER, name + '.png') }); } };
  const knopf = async (d, v) => { await d.page.waitForSelector(`#modal [data-v^="${v}"]`, { timeout: 8000 }); await sleep(100); await d.page.click(`#modal [data-v^="${v}"]`); };
  const text = d => d.page.innerText('#modal');
  const alle = async d => (await saved(d.page)).cats.flatMap(b => b.subs);
  A.page.setDefaultTimeout(8000); B.page.setDefaultTimeout(8000);
  const geteilt = async d => (await alle(d)).find(k => k.geteilt);
  const lauf = async (...geraete) => { for (const d of geraete) await d.page.evaluate(() => PowerTeilen.run()); };
  const bearbeite = async (d, name) => {  // öffnet die Einstellungen einer Kategorie
   await d.page.evaluate(name => { const b = state.cats.find(b => b.subs.some(k => k.name === name)); kategorieActions(b.id, b.subs.find(k => k.name === name).id); }, name);
   await sleep(200);
  };
  await A.page.evaluate(() => { const k = state.cats[0].subs[2]; k.name = 'Einkauf'; ['Milch', 'Brot', 'Käse'].forEach(t => createTask(t, { cat: state.cats[0].id, area: k.id })); save(); state.openCat = state.cats[0].id; render(); });
  const verbinde = async (d, name, token, pass = 'zusammen sicher', erste = false) => {
   await openSync(d.page);
   await knopf(d, 'teilen:');
   await d.page.waitForSelector('#modal [name=pass]');
   for (const [feld, wert] of Object.entries({ name, repo: GEMEINSAM, token, pass })) await d.page.fill(`#modal [name=${feld}]`, wert);
   await bild(d, 'verbinden-' + name);
   await d.page.click('#modal [data-v="ok"]');
   if (erste) { await d.page.waitForSelector('#modal [name=pass2]'); await d.page.fill('#modal [name=pass2]', pass); await d.page.click('#modal [data-v="ok"]'); }
  };
  await openSync(A.page); await bild(A, 'synchronisation'); await A.page.click('#modal .mclose');
  await verbinde(A, 'Bo', TOKEN, undefined, true);
  await A.page.waitForSelector('#tl-ich');
  check(/Noch niemand dazugekommen/.test(await text(A)), 'Bo ist verbunden, es ist noch niemand dazugekommen');
  await A.page.click('#modal [data-v="ok"]'); await sleep(100);
  await verbinde(B, 'Kim', TOKEN_KIM, 'das ist falsch');
  await B.page.waitForSelector('#modal .syncerr');
  check(/passt nicht/.test(await text(B)) && await B.page.inputValue('#modal [name=repo]') === GEMEINSAM, 'falsches Passwort: Hinweis, Eingaben bleiben stehen');
  await B.page.fill('#modal [name=pass]', 'zusammen sicher'); await B.page.click('#modal [data-v="ok"]');
  await B.page.waitForSelector('#tl-ich');
  check(/^Bo/.test((await text(B)).trim()), 'Kim sieht, dass Bo dabei ist');
  await B.page.click('#modal [data-v="ok"]');
  await lauf(A);

  await bearbeite(A, 'Einkauf');
  const wahl = await A.page.$$eval('#k-mit option', els => els.map(e => e.textContent));
  check(wahl.includes('Kim'), '„Teilen mit“ bietet Kim an: ' + wahl.join(', '));
  check(!(await A.page.isVisible('#k-mit')), 'der Reiter „Teilen mit“ ist zugeklappt');
  await bild(A, 'teilen-zu');
  await A.page.click('#modal .acc[data-sec=mit] .acch');
  await A.page.selectOption('#k-mit', { label: 'Kim' });
  await bild(A, 'teilen-mit');
  await A.page.click('#modal [data-v="ok"]');
  await A.page.waitForSelector('#modal.ask'); await bild(A, 'teilen-frage');
  await A.page.click('#modal [data-v="ok"]');
  await A.page.waitForSelector('.herzen'); await sleep(800);
  if (process.env.BILDER) { await A.page.evaluate(() => goToColumn(2)); await sleep(700); }
  await bild(A, 'herzen-handy');
  await openSync(B.page); await knopf(B, 'teilen:'); await knopf(B, 'nimm:');
  check(/aufnehmen/.test(await text(B)), 'Kim nimmt das Angebot an');
  await B.page.click('#modal .rhrow:last-child');
  await B.page.waitForSelector('.herzen'); await sleep(800);
  check((await titles(B.page)).filter(t => ['Milch', 'Brot', 'Käse'].includes(t)).length === 3, 'Kim sieht die To-Dos');
  await bild(B, 'herzen-desktop');
  await B.page.click('.herzen');
  check(/Geteilt mit Bo/.test(await text(B)), 'Antippen der Herzen zeigt, mit wem geteilt ist');
  await bild(B, 'herzen-popup');
  await B.page.click('#modal [data-v=""]');

  // Kim tippt, das Feld für neue To-Dos bleibt nach Enter offen: Es geht trotzdem ab. Bo tippt auch gerade: Es kommt danach an
  const feld = async (d, titel) => {
   await d.page.evaluate(() => { const b = state.cats.find(b => b.subs.some(k => k.geteilt)); state.openCat = b.id; render(); goToColumn(b.subs.filter(k => !k.inbox).findIndex(k => k.geteilt)); });
   await sleep(500);
   await (await d.page.evaluate(() => isNarrow()) ? d.page.locator('#qin') : d.page.locator('.col:has(.herzen) .colnewin').first()).focus();
   await d.page.keyboard.type(titel);
  };
  await feld(A, 'Halb getippt'); await feld(B, 'Von Kim'); await B.page.keyboard.press('Enter');
  const vorher = gh.puts;
  for (let i = 0; i < 20 && gh.puts === vorher; i++) await sleep(500);
  check(gh.puts > vorher && await B.page.evaluate(() => isBusy()), 'Neues geht ab, auch wenn das Eingabefeld offen bleibt');
  await A.page.evaluate(() => PowerTeilen.run({}, true));
  check(!(await titles(A.page)).includes('Von Kim') && await A.page.evaluate(() => document.activeElement.value) === 'Halb getippt', 'beim Tippen ändert sich die Liste nicht');
  await A.page.evaluate(() => { document.activeElement.value = ''; document.activeElement.blur(); });
  for (let i = 0; i < 12 && !(await titles(A.page)).includes('Von Kim'); i++) await sleep(500);
  check((await titles(A.page)).includes('Von Kim'), 'danach kommt es von selbst an');
  await B.page.keyboard.type('Noch eins'); await B.page.keyboard.press('Enter');
  await B.page.evaluate(() => nachladen()); await A.page.evaluate(() => nachladen());
  check((await titles(A.page)).includes('Noch eins'), 'Herunterziehen holt es sofort');

  // Herausziehen: drei Antworten
  const raus = (d, titel) => d.page.evaluate(async titel => {
   const t = Object.values(state.tasks).find(t => t.t === titel && t.kind !== 'card'), b = state.cats[0];
   await moveToPlace(t.id, { cat: b.id, area: b.subs[1].id }); save(); render();
  }, titel);
  const wo = (d, titel) => d.page.evaluate(titel => { const w = PowerStore.places(state); return Object.values(state.tasks).filter(t => t.t === titel && t.kind !== 'card').map(t => w['tasks:' + t.id] ? 'geteilt' : 'privat').sort().join('+'); }, titel);
  await raus(A, 'Milch'); await A.page.waitForSelector('#modal.ask');
  await bild(A, 'herausziehen');
  await A.page.click('#modal [data-v=""]'); await sleep(200);
  check(await wo(A, 'Milch') === 'geteilt', '„Abbrechen“ legt es zurück');
  await raus(A, 'Milch'); await knopf(A, 'beide'); await sleep(200);
  check(await wo(A, 'Milch') === 'geteilt+privat', '„Dort lassen und bei mir kopieren“');
  await raus(A, 'Brot'); await knopf(A, 'mir'); await sleep(200);
  check(await wo(A, 'Brot') === 'privat', '„Nur noch bei mir“');
  await lauf(A, B);
  check((await titles(B.page)).join() === (await titles(B.page)).filter(t => t !== 'Brot').join() && await wo(B, 'Milch') === 'geteilt' && await wo(B, 'Käse') === 'geteilt', 'bei Kim fehlt nur Brot');
  await A.page.evaluate(() => { undoSnapshot = null; });
  // Früheren Stand zurückholen: Umbenanntes gilt nicht als verschwunden
  check(await A.page.evaluate(() => { const old = JSON.parse(JSON.stringify(state)), t = Object.values(old.tasks).find(t => t.t === 'Käse'); const id = 'alt1'; const neu = 't' + PowerStore.fingerprint(id + '|'); state.tasks[neu] = { ...t, id: neu }; old.tasks[id] = { ...t, id }; const fehlt = fehlendes(old).length; delete state.tasks[neu]; return fehlt; }) === 0, 'To-Dos mit neuer ID gelten nicht als gelöscht');

  // Fremde Kennungen mit HTML kommen nicht in die Liste
  const boese = await A.page.evaluate(async ([repo, token]) => {
   const v = state.verbindungen[0], teil = PowerTeilen.freigaben()[0].teil, K = PowerSync.kern;
   const cfg = { ...v, repo, token, file: `geteilt-${teil}.json` }, datei = await K.getFile(cfg), doc = await K.unseal(datei.text, v.key);
   const id = 'x"><img src=x onerror=alert(1)>';
   doc.recs['tasks:' + id] = { t: Date.now(), v: { id, t: 'Böse', in: 'k', needs: [], soft: [] } };
   await K.putFile(cfg, await K.seal(doc, cfg), datei.sha);
   await PowerTeilen.run();
   return Object.values(state.tasks).some(t => t.t === 'Böse');
  }, [GEMEINSAM, TOKEN]);
  check(!boese, 'Einträge mit ungültiger Kennung werden nicht übernommen');

  // Name ändern
  await openSync(A.page); await knopf(A, 'teilen:'); await A.page.waitForSelector('#tl-ich');
  await bild(A, 'person');
  await A.page.fill('#tl-ich', 'Bo B.'); await A.page.click('#modal [data-v="ok"]'); await sleep(600);
  await lauf(B);
  check(await B.page.evaluate(() => PowerTeilen.personen(state.verbindungen[0])[0]) === 'Bo B.', 'neuer Name kommt bei Kim an');

  // Notbremse über die Herzen
  await A.page.evaluate(() => { const b = state.cats.find(b => b.subs.some(k => k.geteilt)), k = b.subs.find(k => k.geteilt); for (let i = 0; i < 8; i++) createTask('Viel ' + i, { cat: b.id, area: k.id }); save(); render(); });
  await lauf(A, B);
  await B.page.evaluate(() => { const w = PowerStore.places(state); Object.keys(state.tasks).forEach(id => { if (w['tasks:' + id]) delete state.tasks[id]; }); save(); render(); });
  await lauf(B); await B.page.waitForSelector('.herzen.stopp');
  await B.page.click('.herzen'); await bild(B, 'notbremse');
  await knopf(B, 'keep:'); await sleep(900);
  check(await wo(B, 'Viel 7') === 'geteilt' && !(await B.page.$('.herzen.stopp')), 'Notbremse: „Alles behalten“ über die Herzen');

  // Löschen: nur bei mir, wieder aufnehmen, für beide
  await bearbeite(B, 'Einkauf'); await B.page.click('#modal .acc[data-sec=del] .acch'); await sleep(200); await bild(B, 'loeschen');
  await B.page.click('#modal [data-ov=delall]'); await sleep(300);
  await lauf(B, A);
  check(!(await geteilt(B)) && await wo(A, 'Viel 7') === 'geteilt', '„Nur bei mir löschen“ lässt bei Bo alles stehen');
  await openSync(B.page); await knopf(B, 'teilen:'); await knopf(B, 'nimm:'); await sleep(200); await B.page.click('#modal .rhrow:last-child'); await sleep(900);
  check(await wo(B, 'Viel 7') === 'geteilt', 'Kim kann sie wieder aufnehmen');
  gh.offline = true;
  await bearbeite(A, 'Einkauf'); await A.page.click('#modal .acc[data-sec=del] .acch'); await A.page.click('#modal [data-ov=delboth]'); await sleep(700);
  check(!!(await geteilt(A)), 'offline: „Für beide löschen“ löscht nichts');
  gh.offline = false;
  await lauf(A);
  await bearbeite(A, 'Einkauf'); await A.page.click('#modal .acc[data-sec=del] .acch'); await A.page.click('#modal [data-ov=delboth]'); await sleep(900);
  check(!(await alle(A)).some(k => k.name === 'Einkauf'), '„Für beide löschen“: bei Bo weg');
  await lauf(B); await B.page.waitForSelector('#modal.ask'); await bild(B, 'fremd-geloescht');
  check((await titles(B.page)).includes('Viel 7'), 'bei Kim erst nach einer Rückfrage');
  await B.page.click('#modal [data-v="weg"]'); await sleep(300);
  check(!(await alle(B)).some(k => k.name === 'Einkauf'), 'nach dem Ja auch bei Kim weg');
  // Verbindung trennen
  await openSync(A.page); await knopf(A, 'teilen:'); await A.page.waitForSelector('#tl-ich'); await knopf(A, 'weg'); await A.page.waitForSelector('#modal.ask'); await knopf(A, 'weg'); await sleep(200);
  check(!(await saved(A.page)).verbindungen, 'Verbindung getrennt, Token und Passwort sind aus der Liste');
  await A.context.close(); await B.context.close();
 }

 if (dran(24)) {
  console.log('24. Geteilte Themenkarte: Bo mit zwei Geräten, Kim mit einem');
  gh.file = null; gh.verlauf = [];
  Object.keys(dateien).forEach(name => { delete dateien[name]; });
  const A1 = await device(browser, 'A1'), A2 = await device(browser, 'A2'), B = await device(browser, 'B');
  const alle = [A1, A2, B];
  await B.page.setViewportSize({ width: 1280, height: 860 });
  alle.forEach(d => d.page.setDefaultTimeout(8000));
  const bild = async (d, name) => { if (process.env.BILDER) { await sleep(350); await d.page.screenshot({ path: path.join(process.env.BILDER, name + '.png') }); } };
  const knopf = async (d, v) => { await d.page.waitForSelector(`#modal [data-v^="${v}"]`); await sleep(100); await d.page.click(`#modal [data-v^="${v}"]`); };
  const text = d => d.page.innerText('#modal');
  const runde = async (n = 2) => { for (let i = 0; i < n; i++) for (const d of alle) await d.page.evaluate(async () => { await PowerSync.run('manual'); await PowerTeilen.run(); }); };
  const mach = (d, fn, arg) => d.page.evaluate(([fn, arg]) => { new Function('arg', 'karte', 'todo', fn)(arg, allCards().find(c => c.geteilt), t => allTasks().find(x => x.t === t)); save(); render(); }, [fn, arg]);
  // Die geteilte Karte, wie sie auf einem Gerät steht: Titel, To-Dos, Ort
  const karte = d => d.page.evaluate(() => { const c = allCards().filter(c => c.geteilt); return c.length === 1 ? { t: c[0].t, todos: todosOf(c[0]).map(t => t.t).join(','), offen: openTodosOf(c[0]).length, ort: c[0].cat + '|' + c[0].area, bl: !!c[0].backlog, done: !!c[0].done, prio: c[0].prio } : c.length; });
  const einstellungen = async (d, titel) => { await d.page.evaluate(titel => { itemOverlay(allCards().find(c => c.t === titel).id); }, titel); await sleep(250); };
  const ruhig = async warum => { await runde(1); const puts = gh.puts; await runde(2); check(gh.puts === puts, warum + ': danach Ruhe, kein weiterer Upload'); };

  await A1.page.evaluate(() => {
   const c = newCard({ t: 'Sommerfest', theme: true, cat: 'privat', area: 'proj' });
   ['Ort suchen', 'Einladen', 'Kuchen'].forEach((t, i) => createTask(t, { in: c.id, ord: i }));
   todosOf(c)[1].needs = [todosOf(c)[0].id];
   Object.assign(todosOf(c)[2], { today: true, todayDay: todayKey(), tags: ['geheim-a'] });
   createTask('Nur Bo', { cat: 'privat', area: 'proj' }); save(); render();
  });
  await B.page.evaluate(() => { createTask('Nur Kim', { cat: 'arbeit', area: 'verw' }); save(); });
  check((await connect(A1.page)).ok && (await connect(A2.page, { choice: 'take' })).ok && (await connect(B.page, { repo: 'todo-kim', token: TOKEN_KIM, pass: 'Passwort von Kim' })).ok, 'alle verbunden');
  await A1.page.evaluate(([repo, token]) => PowerTeilen.verbinden({ repo, token, pass: 'zusammen sicher', name: 'Bo' }), [GEMEINSAM, TOKEN]);
  await B.page.evaluate(([repo, token]) => PowerTeilen.verbinden({ repo, token, pass: 'zusammen sicher', name: 'Kim' }), [GEMEINSAM, TOKEN_KIM]);
  await runde(1);

  // Teilen und aufnehmen über die Oberfläche
  await einstellungen(A1, 'Sommerfest');
  await A1.page.click('#modal .acc[data-sec=mit] .acch');
  await A1.page.selectOption('#k-mit', { label: 'Kim' }); await bild(A1, 'karte-teilen');
  await A1.page.click('#modal [data-v="ok"]');
  await A1.page.waitForSelector('#modal.ask'); await bild(A1, 'karte-frage');
  await A1.page.click('#modal [data-v="ok"]'); await sleep(1200);
  check((await karte(A1)).todos === 'Ort suchen,Einladen,Kuchen', 'Bo hat die Karte geteilt');
  await openSync(B.page); await knopf(B, 'teilen:'); await B.page.waitForSelector('#modal [data-v^="nimm:"]');
  check(/Sommerfest\s+Themenkarte von Bo/.test(await text(B)), 'Kim sieht sie als Themenkarte');
  await knopf(B, 'nimm:'); await sleep(300); await bild(B, 'karte-aufnehmen');
  await B.page.click('#modal [data-v="arbeit|akq"]'); await B.page.waitForSelector('.chd .herzen'); await sleep(900);
  await bild(B, 'karte-herzen-desktop');
  let k = await karte(B);
  check(k.todos === 'Ort suchen,Einladen,Kuchen' && k.ort === 'arbeit|akq', 'Kim legt sie in eine eigene Kategorie');
  await runde();
  check((await karte(A2)).todos === k.todos && (await karte(A2)).ort === 'privat|proj', 'bei Bo steht sie auf beiden Geräten, wo sie war');
  check(await B.page.evaluate(() => { const [a, b] = todosOf(allCards().find(c => c.geteilt)); return b.needs.join() === a.id; }), 'die Kette ist mitgekommen');
  check(!(await titles(B.page)).includes('Nur Bo') && !(await titles(A2.page)).includes('Nur Kim'), 'Ungeteiltes bleibt bei jeder Person');
  const gemeinsam = await A1.page.evaluate(async texte => (await Promise.all(texte.map(async t => JSON.stringify(await PowerSync.kern.unseal(t, state.verbindungen[0].key))))).join('\n'),
   Object.entries(dateien).filter(([name]) => name.startsWith(GEMEINSAM)).map(([, f]) => Buffer.from(f.content, 'base64').toString()));
  check(/Kuchen/.test(gemeinsam) && !/geheim-a|Nur Bo|Nur Kim|"today":true|"token"|"proj"|"akq"|"mit"/.test(gemeinsam), 'im gemeinsamen Repo steht nichts Privates');
  await ruhig('Teilen');

  // Beide zugleich, eigener Platz, Backlog nur bei einer Person
  await mach(A2, "todo('Kuchen').done = true; todo('Kuchen').doneAt = Date.now(); createTask('Musik', { in: karte.id, ord: 9 })");
  await mach(B, "todo('Kuchen').t = 'Apfelkuchen'; createTask('Getränke', { in: karte.id, ord: 9 }); Object.assign(karte, { cat: 'privat', area: 'alltag', backlog: true, prio: 77 })");
  await runde();
  for (const d of alle) {
   k = await karte(d);
   check(['Apfelkuchen', 'Musik', 'Getränke'].every(t => k.todos.includes(t)) && k.offen === 4, d.name + ': alle Änderungen sind da');
   check(d === B ? k.ort === 'privat|alltag' && k.bl && k.prio === 77 : k.ort === 'privat|proj' && !k.bl, d.name + ': Ort, Reihenfolge und Backlog sind privat');
  }
  await ruhig('Backlog bei nur einer Person');
  // In Sammlung bzw. Bibliothek, wo andere Regeln gelten, und mit einem wiederkehrenden To-Do
  await mach(A1, "todo('Musik').rep = { days: [0, 1, 2, 3, 4, 5, 6], every: 'day', end: 'never' }");
  await mach(B, "Object.assign(state.cats[0].subs.find(k => k.id === 'daily'), { bibliothek: true }); Object.assign(karte, { cat: 'arbeit', area: 'daily', backlog: false })");
  await runde();
  for (const d of alle) check((await karte(d)).todos.split(',').length === 5, d.name + ': nichts rutscht von der Karte');
  await ruhig('Wiederkehrendes und Bibliothek');
  await mach(A1, "delete todo('Musik').rep"); await mach(B, "Object.assign(karte, { cat: 'arbeit', area: 'akq' })"); await runde();

  // Löschen, neu dazu, herausziehen
  await mach(B, "deleteTask(todo('Getränke').id)"); await runde();
  check(!(await titles(A1.page)).includes('Getränke') && !(await titles(A2.page)).includes('Getränke'), 'ein gelöschtes To-Do verschwindet bei beiden');
  await A1.page.evaluate(async () => { const t = allTasks().find(t => t.t === 'Musik'); await moveToPlace(t.id, { cat: 'arbeit', area: 'verw' }); });
  await A1.page.waitForSelector('#modal.ask');
  check(/lag auf „Sommerfest“/.test(await text(A1)), 'Herausziehen fragt nach');
  await knopf(A1, 'mir'); await sleep(200); await runde();
  check((await titles(A2.page)).includes('Musik') && !(await titles(B.page)).includes('Musik'), '„Nur noch bei mir“: bei Bo auf beiden Geräten, bei Kim weg');
  await mach(A1, "todo('Nur Bo').in = karte.id; todo('Nur Bo').ord = 9; todo('Nur Bo').t = 'Zelt'"); await runde();
  check((await karte(B)).todos.includes('Zelt'), 'was dazukommt, ist geteilt');

  // Einstellungen: bleibt Themenkarte, Kopf bleibt an
  await einstellungen(A1, 'Sommerfest');
  check(await A1.page.$$eval('#modal .ovkmenu [role=option]', x => x.length) === 1 && !(await A1.page.$('#modal [name=khead]')), 'die Art lässt sich nicht ändern, solange sie geteilt ist');
  await A1.page.click('#modal .acc[data-sec=del] .acch'); await sleep(200); await bild(A1, 'karte-loeschen');
  check(/Nur bei mir löschen/.test(await text(A1)) && /Für beide löschen/.test(await text(A1)), 'Löschen fragt, für wen');
  await A1.page.click('#modal .mclose'); await sleep(200);

  // Karte in eine geteilte Kategorie legen: Sie bleibt eine eigene Freigabe
  await A1.page.evaluate(() => PowerTeilen.teilen('arbeit', 'verw', state.verbindungen[0].id));
  await A1.page.evaluate(() => { const c = allCards().find(c => c.geteilt); c.cat = 'arbeit'; c.area = 'verw'; const x = newCard({ t: 'Drin', theme: true, cat: 'arbeit', area: 'verw' }); createTask('Drin 1', { in: x.id }); save(); render(); });
  await runde();
  check((await karte(B)).todos === (await karte(A1)).todos && (await karte(B)).ort === 'arbeit|akq', 'in einer geteilten Kategorie bleibt sie für Kim, wo sie war');
  await einstellungen(A1, 'Drin'); await A1.page.click('#modal .acc[data-sec=mit] .acch');
  check(/damit schon mit Kim geteilt/.test(await text(A1)), 'eine Karte in einer geteilten Kategorie ist schon geteilt');
  await A1.page.click('#modal .mclose'); await sleep(200);
  await mach(A1, "Object.assign(karte, { cat: 'privat', area: 'proj' })"); await runde();
  await ruhig('Karte in geteilter Kategorie');

  // Kopie, Leeren und alte Sicherung
  const inhalt = (await karte(B)).todos;
  const datei = await A1.page.evaluate(() => JSON.stringify(ohneZugaenge(state)));
  await A1.page.evaluate(() => duplicateKategorie('privat', 'proj', 'privat', 1));
  check((await karte(A1)).todos === inhalt, 'eine Kopie der Karte ist nicht geteilt');
  await A1.page.evaluate(() => { state = migrate(mitGeteiltem(seed())); save(); render(); });
  check((await karte(A1)).todos === inhalt, '„App komplett leeren“ lässt sie stehen');
  await A1.page.evaluate(d => { state = migrate(mitGeteiltem(JSON.parse(d))); save(); render(); }, datei);
  await runde();
  for (const d of alle) check((await karte(d)).todos === inhalt, d.name + ': nach dem Laden einer Sicherung unverändert');

  // Nur bei sich löschen, wieder aufnehmen
  await einstellungen(B, 'Sommerfest'); await B.page.click('#modal .acc[data-sec=del] .acch'); await sleep(200); await B.page.click('#modal [data-ov=delall]'); await sleep(300);
  await runde();
  check(await karte(B) === 0 && (await karte(A1)).todos === inhalt && (await karte(A2)).todos === inhalt, '„Nur bei mir löschen“ lässt bei Bo alles stehen');
  await B.page.evaluate(() => { const id = state.verbindungen[0].id; return PowerTeilen.karteAufnehmen(id, PowerTeilen.angebote(id).find(o => o.karte).teil, { cat: 'privat', area: 'hobso', prio: 1 }); });
  await runde();
  check((await karte(B)).todos === inhalt, 'Kim kann sie wieder aufnehmen');
  // Alles abgehakt: erledigt bei beiden
  await mach(A1, "todosOf(karte).forEach(t => { t.done = true; t.doneAt = Date.now(); }); karte.done = true; karte.doneAt = Date.now()"); await runde();
  check((await karte(B)).done && (await karte(A2)).done, 'erledigt gilt für beide');
  await mach(B, "karte.done = false; karte.doneAt = null; todo('Zelt').done = false; todo('Zelt').doneAt = null"); await runde();
  check(!(await karte(A1)).done && (await karte(A1)).offen === 1, 'wieder öffnen auch');

  // Notbremse
  await mach(A1, "for (let i = 0; i < 8; i++) createTask('Viel ' + i, { in: karte.id, ord: 20 + i })"); await runde();
  await mach(B, "openTodosOf(karte).forEach(t => { delete state.tasks[t.id]; })");
  await B.page.evaluate(() => PowerTeilen.run());
  check(await B.page.evaluate(() => Object.keys(PowerTeilen.status.stopped).length) === 1 && (await karte(A1)).offen === 9, 'viele To-Dos auf einmal gelöscht: Abgleich hält an');
  await B.page.evaluate(() => PowerTeilen.run({ [Object.keys(PowerTeilen.status.stopped)[0]]: 'keep' })); await runde();
  check((await karte(B)).offen === 9, '„Alles behalten“ holt alles zurück');

  // Beenden, für beide löschen
  await B.page.evaluate(() => { const c = allCards().find(c => c.geteilt); return PowerTeilen.beenden(c.geteilt); }); await runde();
  for (const d of alle) check(await karte(d) === 0 && (await titles(d.page)).includes('Viel 7'), d.name + ': nicht mehr geteilt, alles ist noch da');
  await ruhig('Beenden');
  await A1.page.evaluate(() => PowerTeilen.teilenKarte(allCards().find(c => c.t === 'Sommerfest').id, state.verbindungen[0].id)); await runde(2);
  check(await A2.page.evaluate(() => PowerSync.status.state) !== 'fehler' && (await karte(A2)).offen === 9, 'neue IDs beim Teilen gelten auf dem anderen Gerät nicht als Schwund');
  await mach(A1, "for (let i = 0; i < 12; i++) createTask('Eigenes ' + i, { cat: 'privat', area: 'proj' })");  // sonst hielte gleich die eigene Notbremse von A2 an
  await B.page.evaluate(() => { const id = state.verbindungen[0].id; return PowerTeilen.karteAufnehmen(id, PowerTeilen.angebote(id).find(o => o.karte).teil, { cat: 'arbeit', area: 'akq', prio: 1 }); }); await runde();
  check((await karte(B)).offen === 9 && (await titles(B.page)).filter(t => t === 'Viel 7').length === 2, 'noch einmal geteilt: die alte eigene Karte bleibt daneben');
  await A1.page.evaluate(() => { askDelete(allCards().find(c => c.geteilt).id); }); await knopf(A1, 'delboth'); await sleep(1200);
  check(await karte(A1) === 0 && !(await titles(A1.page)).includes('Viel 7'), '„Für beide löschen“: bei Bo weg');
  await B.page.evaluate(() => { PowerTeilen.run(); }); await B.page.waitForSelector('#modal.ask');
  check(/geteilte Themenkarte/.test(await text(B)) && (await titles(B.page)).filter(t => t === 'Viel 7').length === 2, 'bei Kim erst nach einer Rückfrage');
  await knopf(B, 'weg'); await sleep(300); await runde();
  check((await titles(B.page)).filter(t => t === 'Viel 7').length === 1 && !(await titles(A2.page)).includes('Viel 7'), 'nach dem Ja auch bei Kim weg');
  await ruhig('am Ende');
  for (const d of alle) await d.context.close();
 }

 await browser.close();
 console.log(failures ? `\n${failures} Prüfung(en) fehlgeschlagen` : '\nAlles bestanden');
 process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
