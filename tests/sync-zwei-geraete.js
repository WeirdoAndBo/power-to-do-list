// Zwei-Geräte-Test der Synchronisation (js/store.js, js/sync.js) mit nachgebautem GitHub.
// Braucht keine echten Zugangsdaten und keinen Server, aber Node.js und Playwright:
//   npm i -g playwright && npx playwright install chromium   (einmalig)
//   node tests/sync-zwei-geraete.js .                         (im Projektordner)
//   node tests/sync-zwei-geraete.js . 16                      (nur ein Teil: 1 = Nr. 1 bis 15, sonst 16 bis 20)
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
 await page.click('.ctxmenu [data-act="sync"]');
 await sleep(100);
}
async function connect(page, { pass = 'ein langes Passwort', repeat = pass, choice } = {}) {
 await openSync(page);
 await page.fill('#modal [name=repo]', REPO);
 await page.fill('#modal [name=token]', TOKEN);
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
   await page.click('.ctxmenu [data-act="backup"]');
   await page.click('#modal [data-v="frueher"]');
   await page.waitForFunction(() => { const s = document.querySelector('#rhstatus'); return !s || !s.textContent; });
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
  // Offline: verständlicher Hinweis, nichts geht kaputt
  gh.offline = true;
  await X.page.click('[data-act="menu"] >> visible=true'); await X.page.click('.ctxmenu [data-act="backup"]'); await X.page.click('#modal [data-v="frueher"]'); await sleep(500);
  check(/nicht erreichbar|Offline/.test(await X.page.innerText('#rhstatus')), 'offline: Hinweis statt Tage');
  gh.offline = false;
  await X.context.close(); await Y.context.close();
 }

 await browser.close();
 console.log(failures ? `\n${failures} Prüfung(en) fehlgeschlagen` : '\nAlles bestanden');
 process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
