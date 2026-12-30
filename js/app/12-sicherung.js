// Meine Power-Liste, Teil 12: Kurzbefehle und Datensicherung (Export, Import).
// Alle Teile teilen sich einen Namensraum; die Reihenfolge steht in index.html (siehe DEVELOPING.md).
/* ---------- Kurzbefehle: Schnelleingabe direkt in die Sammlung eines Bereichs ----------
   Ein Link mit ?neu=<Bereich> öffnet die App gleich mit dem Eingabefeld für die Sammlung dieses Bereichs
   (Handy: Schnelleingabe unten, Desktop: Eingabezeilen am runden „+“). <Bereich> darf die ID, der Name oder die
   Nummer (1 = erster Bereich) sein. ?neu= ohne Bereich öffnet nur das Feld (es fragt dann nach dem Bereich).
   Android zeigt die Links als Kurzbefehle beim langen Drücken auf das App-Symbol. Dafür schreibt syncShortcuts die
   Bereiche in einen Cache, aus dem sw.js die Kurzbefehle ins Manifest einbaut. */
const SHORTCUTS_CACHE = 'kurzbefehle-powerliste'; // gleich wie in sw.js
let shortcutsWritten = '';
function syncShortcuts() {
 if (typeof caches === 'undefined' || PowerStore.isTest) return;
 const json = JSON.stringify(state.cats.map(b => ({ id: b.id, name: b.name })));
 if (json === shortcutsWritten) return;
 shortcutsWritten = json;
 caches.open(SHORTCUTS_CACHE)
  .then(cache => cache.put('./kurzbefehle.json', new Response(json, { headers: { 'Content-Type': 'application/json' } })))
  .catch(() => {});
}
const shortcutUrl = bereich => new URL('./?neu=' + encodeURIComponent(bereich.id), location.href).href;
// Liest ?neu=… und nimmt es aus der Adresse (sonst ginge das Feld bei jedem Neuladen wieder auf). null = kein Link.
function takeNeuLink() {
 try {
  const params = new URLSearchParams(location.search);
  if (!params.has('neu')) return null;
  const value = params.get('neu') || '';
  params.delete('neu');
  const rest = params.toString();
  history.replaceState(history.state, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
  return value;
 } catch (e) { return null; }
}
function bereichFromLink(value) {
 const wanted = value.trim().toLowerCase();
 if (!wanted) return null;
 return state.cats.find(b => b.id === value)
  || state.cats.find(b => b.name.trim().toLowerCase() === wanted)
  || (/^\d+$/.test(wanted) ? state.cats[+wanted - 1] : null)
  || null;
}
function openNeuFromLink(value) {
 const bereich = bereichFromLink(value);
 if (value.trim() && !bereich) toast(`Den Bereich „${esc(value)}“ gibt es nicht. Das neue To-Do fragt nach dem Bereich.`, false, true);
 if (state.view === 'heute') state.view = state.machbar ? 'jetzt' : 'baum';
 if (bereich && isNarrow()) {
  state.openCat = bereich.id;
  // Ist die Sammlung ausgeblendet, wird sie dafür kurz gezeigt
  if (sammlungOf(bereich)?.hidden) peekedColumns.add(sammlungOf(bereich).id);
  const columns = columnsOf(bereich);
  currentColumn = Math.max(0, columns.findIndex(k => k.inbox));
 }
 save();
 render();
 if (!isNarrow()) {
  setFabOpen(true, false);
  (bereich && $(`#fabpanel .fabin[data-cat="${CSS.escape(bereich.id)}"]`) || $('#fabpanel .fabin'))?.focus({ preventScroll: true });
  return;
 }
 if (bereich) goToColumn(currentColumn);
 updateQuickBar();
 $('#qin')?.focus({ preventScroll: true });
 // Spalten werden erst nach dem Zeichnen richtig breit: Position und Fokus kurz danach noch einmal setzen
 setTimeout(() => {
  if (bereich) goToColumn(currentColumn);
  updateQuickBar();
  $('#qin')?.focus({ preventScroll: true });
 }, 150);
}
// Alles, was abkürzt: mit Maus und Tastatur zuerst die Tastenkürzel, dann die Links zur Eingabe je Bereich
function kurzbefehleDialog() {
 const rows = state.cats.map((bereich, i) => `<div class="scrow" style="--c:${bereich.color}"><i></i><span>${esc(bereich.name)}${i < 4 ? '' : ' <small>(nicht im App-Symbol)</small>'}</span>`
  + `<button type="button" class="btn ghost" data-copy="${esc(shortcutUrl(bereich))}">Link kopieren</button></div>`).join('');
 const pending = modal(`<h2>Kurzbefehle</h2>${isTouch() ? '' : tastenHtml()}
  <h3>Direkt zur Eingabe</h3>
  <p>Damit öffnet die App gleich das Eingabefeld für die Sammlung eines Bereichs.</p>
  <p><b>Android:</b> App-Symbol lange drücken, dann einen Bereich antippen. Die ersten vier Bereiche stehen dort. Einen Eintrag kannst du gedrückt halten und auf den Startbildschirm ziehen, dann hat er ein eigenes Symbol. Neue oder umbenannte Bereiche übernimmt Android von selbst, aber mit Verzögerung (bis zu einem Tag, wenn die App zu ist und WLAN da ist).</p>
  <p><b>iPhone:</b> Kurzbefehle am App-Symbol gibt es dort für Web-Apps nicht. Die Links unten öffnen Safari, und Safari hat eine eigene Liste, getrennt von der installierten App (außer mit Synchronisation).</p>
  <div class="sclist">${rows || '<p>Noch keine Bereiche.</p>'}</div>`);
 const modalEl = $('#modal');
 const listening = new AbortController();
 modalEl.addEventListener('click', async event => {
  const button = event.target.closest('[data-copy]');
  if (!button) return;
  event.stopPropagation();
  if (await copyText(button.dataset.copy)) toast('Link kopiert.', false, true);
  else button.insertAdjacentHTML('afterend', `<input class="field" readonly value="${esc(button.dataset.copy)}" aria-label="Link">`);
 }, { capture: true, signal: listening.signal });
 const stop = new MutationObserver(() => { if (modalEl.hidden) { listening.abort(); stop.disconnect(); } });
 stop.observe(modalEl, { attributes: true, attributeFilter: ['hidden'] });
 return pending;
}
// Datensicherung: drei Punkte zum Aufklappen. offen = 'frueher' klappt „Früheren Stand zurückholen“ gleich auf.
async function settingsDialog(offen = '') {
 const links = 'style="justify-content:flex-start;margin-top:10px"';
 const ueberall = PowerSync.status.connected ? ', auch auf deinen anderen Geräten' : '';
 const frueher = rueckholen();
 let r;
 for (;;) {
  const answer = modal(`<h2>Datensicherung</h2><div class="ovacc">`
   + ovAccHtml('frueher', 'Früheren Stand zurückholen', '')
   + ovAccHtml('datei', 'Sicherung als Datei', `<p>Speichere ab und zu eine Sicherung als Datei. Damit holst du deine Liste auch auf ein anderes Gerät.</p>
     <div class="btns" ${links}>${buttonHtml('export', 'Sicherung speichern')}${buttonHtml('import', 'Sicherung laden')}${buttonHtml('copy', 'Daten kopieren', 'ghost')}</div>`)
   + ovAccHtml('leeren', 'App komplett leeren', `<p>Löscht alle deine Bereiche, Kategorien, To-Dos und Notizen${ueberall}. Danach sieht die App aus wie beim ersten Start.${state.verbindungen?.length ? ' Geteilte Kategorien bleiben.' : ''}</p>
     <div class="btns" ${links}>${buttonHtml('reset', 'App leeren …', 'danger')}</div>`, { cls: 'danger' })
   + '</div>');
  const klappen = head => { if (accKlappen(head) && head.closest('[data-sec=frueher]')) frueher.zeigen(head.nextElementSibling); };
  document.querySelectorAll('#modal .acch').forEach(head => { head.onclick = () => klappen(head); });
  if (offen) klappen($(`#modal [data-sec="${offen}"] .acch`));
  r = await answer;
  if (!r.v) return;
  if (['import', 'export', 'copy', 'reset'].includes(r.v)) break;
  if (!(await frueher.oeffnen(r.v))) return;
  offen = 'frueher';
 }
 if (r.v === 'import') {
  save();
  render();
  $('#importFile').click(); // öffnet die Dateiauswahl, weiter geht es in importFile()
  return;
 }
 if (r.v === 'reset') {
  const q = await modal(`<h2>App komplett leeren?</h2>
   <p>Alle deine Bereiche, Kategorien, To-Dos und Notizen werden gelöscht${ueberall}. Gleich danach kannst du es noch rückgängig machen.</p>
   <div class="btns">${buttonHtml('', 'Abbrechen', 'ghost')}${buttonHtml('ok', 'Alles löschen', 'pri danger')}</div>`, { ask: true });
  if (q.v !== 'ok') return;
  undoSnapshot = snapshot();
  state = mitGeteiltem(seed());
  save();
  render();
  toast('Die App ist geleert.', true);
  return;
 }
 save();
 render();
 if (r.v === 'export') exportData();
 if (r.v === 'copy') {
  try {
   await navigator.clipboard.writeText(JSON.stringify(ohneZugaenge(state)));
   toast('Kopiert.', false, true);
  } catch (e) {
   toast('Kopieren ging hier nicht.', false, true);
  }
 }
}

/* ---------- Datensicherung: Export und Import als JSON-Datei ----------
   Aufbau der Datei: {app:'power-liste', format:<Datenformat>, appVersion, exportedAt, data:<kompletter Zustand>} */
// data: welche Liste (sonst die aktuelle), suffix: Zusatz im Dateinamen
function exportData(data = state, suffix = '') {
 const date = new Date();
 const twoDigits = n => String(n).padStart(2, '0');
 const backup = { app: BACKUP_APP_NAME, format: FORMAT, appVersion: APP_VERSION, exportedAt: date.toISOString(), data: ohneZugaenge(data) };
 const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 1)], { type: 'application/json' }));
 const link = document.createElement('a');
 link.href = url;
 link.download = `power-liste-${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}${suffix ? '-' + suffix : ''}.json`;
 document.body.append(link);
 link.click();
 link.remove();
 setTimeout(() => URL.revokeObjectURL(url), 4000);
 toast('Sicherung gespeichert.', false, true);
}
// Regeln für eine Sicherung: IDs nur aus Buchstaben, Ziffern, _ und -; Farben als #rgb … #rrggbbaa
const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const COLOR_PATTERN = /^#[0-9a-fA-F]{3,8}$/;
const isOptionalId = value => value == null || ID_PATTERN.test(value);
const isOptionalIdList = value => value == null || (Array.isArray(value) && value.every(id => ID_PATTERN.test(id)));
function isValidTask(key, task) {
 return task && typeof task === 'object' && ID_PATTERN.test(key) && task.id === key && typeof task.t === 'string'
  && isOptionalIdList(task.needs) && isOptionalIdList(task.soft)
  && isOptionalId(task.cat) && isOptionalId(task.area) && isOptionalId(task.todayBy) && isOptionalId(task.vor)
  && isOptionalId(task.in) && (task.kind == null || task.kind === 'card')
  && (task.list == null || (Array.isArray(task.list) && task.list.every(item => item && typeof item.t === 'string' && typeof item.id === 'string')));
}
function isValidBereich(bereich) {
 const validKategorien = bereich.subs == null
  || (Array.isArray(bereich.subs) && bereich.subs.every(k => k && ID_PATTERN.test(k.id) && typeof k.name === 'string' && (k.icon == null || typeof k.icon === 'string')));
 return ID_PATTERN.test(bereich.id) && typeof bereich.name === 'string' && COLOR_PATTERN.test(bereich.color) && validKategorien;
}
function isValidInbox(inbox) {
 return Array.isArray(inbox) && inbox.every(item => item && ID_PATTERN.test(item.id) && typeof item.t === 'string' && isOptionalId(item.ctx));
}
const isValidColHead = head => !!head && ID_PATTERN.test(head.id) && typeof head.t === 'string' && isOptionalId(head.cat) && isOptionalId(head.area)
 && Number.isFinite(head.prio) && Number.isFinite(head.created);
// Prüft eine Sicherung. Gibt {data, when} zurück oder einen Fehlertext.
// Nimmt auch rohe Daten aus „Daten kopieren“ an (ohne die Hülle {app, format, data}).
function readBackup(text) {
 let parsed;
 try { parsed = JSON.parse(text); } catch (e) { return 'Die Datei ist keine gültige Sicherung.'; }
 const wrapped = parsed && parsed.app === BACKUP_APP_NAME && parsed.data;
 const format = wrapped ? +parsed.format || 1 : +(parsed && parsed.format) || 1;
 if (format > FORMAT) return 'Die Sicherung stammt aus einer neueren Version der App. Bitte erst die App aktualisieren.';
 const data = wrapped ? parsed.data : parsed;
 if (!data || typeof data !== 'object' || !data.tasks || typeof data.tasks !== 'object'
  || Array.isArray(data.tasks) || !Array.isArray(data.cats)) return 'In der Datei stehen keine To-Dos.';
 const damaged = 'Die Datei ist beschädigt.';
 for (const [key, task] of Object.entries(data.tasks)) {
  if (!isValidTask(key, task)) return damaged;
 }
 for (const bereich of data.cats) {
  if (!bereich || !isValidBereich(bereich)) return damaged;
 }
 if (data.inbox != null && !isValidInbox(data.inbox)) return damaged;
 // Unbrauchbare Zwischenüberschriften einfach weglassen
 if (data.colHeads !== undefined) data.colHeads = Array.isArray(data.colHeads) ? data.colHeads.filter(isValidColHead) : [];
 if (!isOptionalId(data.openCat) || !['heute', 'jetzt', 'baum', undefined].includes(data.view)) return damaged;
 // weitere offene Bereiche am Desktop (nur auf diesem Gerät); Unbrauchbares einfach weglassen
 if (data.openMore !== undefined && !(Array.isArray(data.openMore) && data.openMore.every(isOptionalId))) delete data.openMore;
 return { data: migrate(data), when: wrapped && parsed.exportedAt };
}
async function importFile(file) {
 let text;
 try { text = await file.text(); } catch (e) { toast('Die Datei ließ sich nicht lesen.', false, true); return; }
 const result = readBackup(text);
 if (typeof result === 'string') { toast(result, false, true); return; }
 const openCount = Object.values(result.data.tasks).filter(t => !t.done).length;
 const date = result.when ? new Date(result.when) : null;
 const dateText = date && !isNaN(date) ? ` · vom ${date.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })}` : '';
 const q = await modal(`<h2>Sicherung laden?</h2><p>${esc(file.name)}${dateText}</p>`
  + `<p>Darin: ${openCount} offene To-Do${openCount === 1 ? '' : 's'}. Deine jetzige Liste wird dadurch ersetzt. Gleich danach kannst du es noch rückgängig machen.</p>
  <div class="btns">${buttonHtml('', 'Abbrechen', 'ghost')}${buttonHtml('ok', 'Laden', 'pri')}</div>`, { ask: true });
 if (q.v !== 'ok') return;
 listeErsetzen(result.data);
 toast('Sicherung geladen.', true);
}
// Ersetzt die ganze Liste (Sicherung laden, früherer Stand). Gilt als Änderung von Hand, also auch auf den anderen Geräten.
function listeErsetzen(data) {
 undoSnapshot = snapshot();
 state = mitGeteiltem(data);
 openChains.clear();
 openBacklogs.clear();
 currentColumn = 0;
 save(); // zuerst als Änderung von Hand speichern, damit die Sicherung auf allen Geräten gilt
 startNewDayIfNeeded();
 save();
 render();
}
$('#importFile').addEventListener('change', event => {
 const file = event.target.files && event.target.files[0];
 event.target.value = '';
 if (file) importFile(file);
});
