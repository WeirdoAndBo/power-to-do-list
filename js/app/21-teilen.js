// Meine Power-Liste, Teil 21: Geteilte Kategorien und Themenkarten in der Liste.
// Alle Teile teilen sich einen Namensraum; die Reihenfolge steht in index.html (siehe DEVELOPING.md).
/* ---------- Geteilte Kategorien und Themenkarten ----------
   kategorie.geteilt bzw. karte.geteilt = Kennung der Freigabe, .mit = ID der Verbindung (state.verbindungen). Der Abgleich steht in
   js/teilen.js, welche Angaben geteilt werden in js/store.js (GRUPPEN).

   Neue IDs: Kommt ein To-Do in etwas Geteiltes hinein oder aus ihm heraus, bekommt es eine neue ID. Für den Abgleich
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
 if (!map.size) return map;
 const neu = id => map.get(id) || id;
 Object.values(state.tasks).forEach(task => {
  if (task.needs) task.needs = task.needs.map(neu);
  if (task.soft) task.soft = task.soft.map(neu);
  ['in', 'todayBy', 'vor'].forEach(field => { if (map.has(task[field])) task[field] = neu(task[field]); });
 });
 (state.inbox || []).forEach(item => { if (map.has(item.ctx)) item.ctx = neu(item.ctx); });
 return map;
}
// Gibt es das To-Do noch, nur unter der neuen ID? („Früheren Stand zurückholen“ böte es sonst als fehlend an)
const hatNeueId = id => ['', ...PowerTeilen.freigaben().map(f => f.teil)].some(teil => state.tasks['t' + PowerStore.fingerprint(id + '|' + teil)]);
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
 // Bei einer Kopie derselben Karte bleibt die geteilt, die es vorher schon war
 const war = card => PowerStore.sharedBefore(card.id) === card.geteilt ? 0 : 1;
 allCards().filter(card => card.geteilt).sort((a, b) => war(a) - war(b)).forEach(card => {
  any = true;
  if (seen.has(card.geteilt)) { delete card.geteilt; delete card.mit; }
  seen.add(card.geteilt);
 });
 if (!any && !Object.keys(state.tasks).some(id => PowerStore.sharedBefore(id))) return;
 const wo = PowerStore.places(state);
 const moved = new Map(), heraus = new Map();
 Object.keys(state.tasks).forEach(id => {
  const before = PowerStore.sharedBefore(id), now = wo['tasks:' + id] || '';
  if (before === undefined || before === now) return;
  moved.set(now, [...(moved.get(now) || []), id]);
  if (before && (wo.at[before] || wo.cards[before])) heraus.set(id, before);
 });
 const vorher = heraus.size ? PowerStore.lastSaved() : null;
 moved.forEach((ids, ort) => neueIds(ids, ort).forEach((next, id) => {
  if (!heraus.has(id)) return;
  if (!herausgezogen) { herausgezogen = { vorher, ids: new Map(), teil: heraus.get(id) }; setTimeout(frageHerausgezogen); }
  herausgezogen.ids.set(id, next);
 }));
 if (moved.size) resetBeforeBaseline();
}
/* „Sicherung laden“, „App komplett leeren“ und „Ganze Liste ersetzen“ lassen Geteiltes unberührt: Es bleibt, wie es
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
 Object.values(data.tasks).forEach(t => { delete t.geteilt; delete t.mit; });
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
 // Eine geteilte Themenkarte, deren Kategorie es in den neuen Daten nicht gibt: in die Sammlung des ersten Bereichs
 Object.values(wo.cards).forEach(id => {
  const card = data.tasks[id], ziel = data.cats.find(b => (b.subs || []).some(k => k.inbox));
  if (data.cats.some(b => b.id === card.cat && (b.subs || []).some(k => k.id === card.area)) || !ziel) return;
  Object.assign(card, { cat: ziel.id, area: ziel.subs.find(k => k.inbox).id });
 });
 const heads = (state.colHeads || []).filter(h => wo['colHeads:' + h.id]);
 if (heads.length) data.colHeads = [...(data.colHeads || []), ...copy(heads)];
 return data;
}
// Für Dateien und die Zwischenablage: ohne die Zugänge zu gemeinsamen Repos
function ohneZugaenge(data) {
 const { verbindungen, ...rest } = data;
 return rest;
}
// Diese Kategorien und Karten gehören ab jetzt nur noch zur eigenen Liste. Bei der anderen Person ändert sich dadurch nichts.
function loeseFreigaben(teile) {
 [...state.cats.flatMap(bereich => bereich.subs || []), ...allCards()].forEach(x => { if (teile.includes(x.geteilt)) { delete x.geteilt; delete x.mit; } });
 undoSnapshot = null;
 save();
 renderInBackground();
}

/* ---------- Herausziehen: Rückfrage ----------
   Verschoben ist es schon. Solange die Frage offen ist, wartet der Abgleich mit dem gemeinsamen Repo (wartet in 14). */
let herausgezogen = null;  // { vorher: Liste davor als Text, ids: Map(alte ID → neue), teil }
async function frageHerausgezogen() {
 if (!$('#modal').hidden || activeDrag) { setTimeout(frageHerausgezogen, 200); return; }
 const { vorher, ids, teil } = herausgezogen;
 const items = [...ids.values()].map(getTask).filter(Boolean);
 const todos = items.filter(t => !isCard(t));
 const freigabe = PowerTeilen.freigaben().find(f => f.teil === teil);
 if (!items.length || !freigabe) { herausgezogen = null; return; }
 const what = todos.length === 1 ? `„${esc(shownTitle(todos[0]))}“` : todos.length ? `${todos.length} To-Dos` : 'Die Themenkarte';
 const viele = todos.length > 1, name = esc(freigabe.name), wer = esc(verbindungName(PowerTeilen.verbindung(freigabe.mit)) || 'der anderen Person');
 const r = await modal(`<h2>Aus dem Geteilten nehmen?</h2><p>${what} ${viele ? 'lagen' : 'lag'} ${freigabe.karte ? 'auf' : 'in'} „${name}“, geteilt mit ${wer}.</p>`
  + `<p><b>Nur noch bei mir:</b> Bei ${wer} ${viele ? 'verschwinden sie' : 'verschwindet es'}.</p>`
  + `<p><b>Dort lassen und bei mir kopieren:</b> ${freigabe.karte ? 'Auf' : 'In'} „${name}“ bleibt alles für euch beide. Du hast am neuen Ort zusätzlich eine eigene Kopie nur für dich.</p>`
  + `<div class="btns stacked">${buttonHtml('mir', 'Nur noch bei mir', 'pri')}${buttonHtml('beide', 'Dort lassen und bei mir kopieren')}${buttonHtml('', 'Abbrechen', 'ghost')}</div>`, { ask: true });
 herausgezogen = null;
 if (r.v !== 'mir') {
  const old = JSON.parse(vorher);
  if (r.v === 'beide') { dortLassen(old, ids, teil); undoSnapshot = vorher; }
  else { state = { ...old, view: state.view, openCat: state.openCat }; undoSnapshot = null; }
  umbenannt.clear();  // die alten IDs gibt es wieder
  resetBeforeBaseline();
  save();
  render();
 }
 PowerTeilen.soon();
}
// Die alten To-Dos kommen an ihren Platz zurück, die herausgezogenen bleiben als Kopie
function dortLassen(old, ids, teil) {
 const copy = value => JSON.parse(JSON.stringify(value));
 const back = new Map([...ids].map(([id, next]) => [next, id]));
 ids.forEach((next, id) => {
  const card = old.tasks[old.tasks[id].in];
  if (card && !state.tasks[card.id]) state.tasks[card.id] = copy(card);
  state.tasks[id] = copy(old.tasks[id]);
 });
 const wo = PowerStore.places(state);
 Object.values(state.tasks).forEach(t => {
  // Ketten: die geteilten hängen wieder an den alten To-Dos, die Kopie hängt an nichts Geteiltem
  if (wo['tasks:' + t.id] === teil) {
   const chain = (old.tasks[t.id] ? old.tasks[t.id].needs.filter(x => ids.has(x)) : []);
   t.needs = [...new Set([...t.needs.map(x => back.get(x) || x), ...chain])];
  } else if (back.has(t.id)) t.needs = t.needs.filter(x => wo['tasks:' + x] !== teil);
 });
}

/* ---------- Anzeige ---------- */
const HERZ_PFAD = 'M12 20s-7-4.4-7-9.6A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7 2.4C19 15.6 12 20 12 20z';
const ICON_HERZEN = `<svg width="30" height="20" viewBox="0 0 36 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><path d="${HERZ_PFAD}"/><path d="${HERZ_PFAD}" transform="translate(11 0)" fill="currentColor" fill-opacity=".45"/></svg>`;
// Name der anderen Person einer Verbindung
const verbindungName = v => (v && PowerTeilen.personen(v).join(', ')) || '';
const geteiltMit = ding => verbindungName(PowerTeilen.verbindung(ding.mit)) || 'einer anderen Person';
// Marke im Kopf der Spalte oder der Themenkarte. Mit Punkt, wenn der Abgleich angehalten ist und eine Entscheidung braucht.
function herzenHtml(ding) {
 const stopp = !!PowerTeilen.status.stopped[ding.geteilt];
 const label = stopp ? 'Abgleich angehalten' : `Geteilt mit ${esc(geteiltMit(ding))}`;
 return `<button type="button" class="herzen${stopp ? ' stopp' : ''}" data-act="geteilt" data-teil="${esc(ding.geteilt)}" aria-label="${label}" title="${label}">${ICON_HERZEN}</button>`;
}
function teilenFehler(error) {
 if (error.code === 'doppelt') return 'Mit diesem Repo bist du schon verbunden.';
 if (error.code === 'nichtda') return 'Nicht gefunden. Schreib das Repo mit Konto, z. B. „bo/todo-gemeinsam“. Darf der Token darauf zugreifen?';
 if (error.code === 'passwort') return 'Das Passwort passt nicht zum gemeinsamen Repo. Es ist das gemeinsame, nicht das deiner eigenen Synchronisation.';
 return PowerSync.explain(error);
}
function teilStatus(teil) {
 const { stopped, errors, lastRun } = PowerTeilen.status;
 if (stopped[teil]) return `Abgleich angehalten: ${stopped[teil].lost} von ${stopped[teil].of} offenen To-Dos würden verschwinden.`;
 const { mit } = PowerTeilen.freigaben().find(f => f.teil === teil) || {};
 const error = errors[teil] || errors[mit];
 return error ? teilenFehler(error) : lastRun ? 'Abgeglichen.' : 'Noch nicht abgeglichen.';
}
// Nach jedem Abgleich: neu zeichnen, wenn sich an den Marken etwas geändert hat, und ein neues Anhalten einmal melden
let teilenAnzeige = '[]';
const gemeldet = new Set();
function teilenFertig() {
 const { stopped } = PowerTeilen.status;
 gemeldet.forEach(teil => { if (!stopped[teil]) gemeldet.delete(teil); });
 PowerTeilen.freigaben().forEach(({ teil, name }) => {
  if (!stopped[teil] || gemeldet.has(teil)) return;
  gemeldet.add(teil);
  toast(`Abgleich von „${esc(name)}“ angehalten. Tippe auf die Herzen und entscheide.`, false, true);
 });
 const now = JSON.stringify(PowerTeilen.freigaben().map(f => [f.teil, geteiltMit(f), !!stopped[f.teil]]));
 if (now === teilenAnzeige || isBusy()) return;  // beim nächsten Abgleich noch einmal
 teilenAnzeige = now;
 renderInBackground();
}
// Führt etwas mit dem gemeinsamen Repo aus und meldet, ob es geklappt hat
async function teilenTun(fn, done) {
 toast('Gleiche ab …', false, true);
 try {
  await fn();
  const failed = Object.values(PowerTeilen.status.errors)[0];
  if (failed) throw failed;
  toast(done, false, true);
  return true;
 } catch (e) { toast(esc(teilenFehler(e)), false, true); return false; } finally { render(); }
}

/* ---------- Popup hinter den Herzen ---------- */
const stoppHtml = teil => PowerTeilen.status.stopped[teil]
 ? `<p>Wo die To-Dos noch da sind, bleiben sie, bis du entscheidest. Hat wirklich jemand von euch so viel gelöscht?</p><div class="btns stacked">${buttonHtml('keep:' + teil, 'Alles behalten', 'pri')}${buttonHtml('drop:' + teil, 'Löschen ist gewollt', 'danger')}</div>` : '';
// Entscheidung nach dem Anhalten. true = war so ein Knopf
function stoppGewaehlt(value) {
 const [, mode, teil] = /^(keep|drop):(.+)$/.exec(value || '') || [];
 if (mode) teilenTun(() => PowerTeilen.run({ [teil]: mode }), mode === 'keep' ? 'Alles behalten und abgeglichen.' : 'Gelöscht und abgeglichen.');
 return !!mode;
}
async function geteiltDialog(teil) {
 const freigabe = PowerTeilen.freigaben().find(f => f.teil === teil);
 if (!freigabe) return;
 const { mit } = freigabe;
 const r = await modal(`<h2>Geteilt mit ${esc(geteiltMit(freigabe))}</h2>${PowerTeilen.status.stopped[teil] ? '' : `<p>Was ${freigabe.karte ? 'auf' : 'in'} „${esc(freigabe.name)}“ liegt, seht und bearbeitet ihr beide. Tagesplan und Markierungen bleiben bei dir.</p>`}`
  + `<p role="status">${esc(teilStatus(teil))}</p>${stoppHtml(teil)
   || `<div class="btns">${buttonHtml('person', 'Einstellungen', 'ghost')}${buttonHtml('', 'Schließen', 'pri')}</div>`}`, { ask: true });
 if (!stoppGewaehlt(r.v) && r.v === 'person') personDialog(mit);
}

/* ---------- „Mit anderen teilen“ (Menü ⋯ → Synchronisation) ----------
   Punkt zum Aufklappen neben „Geräte synchronisieren“ (js/sync.js) */
function teilenHtml() {
 const rows = (state.verbindungen || []).map(v => {
  const mine = PowerTeilen.freigaben().filter(f => f.mit === v.id);
  const offers = PowerTeilen.angebote(v.id).length;
  const small = [mine.length ? 'Geteilt: ' + mine.map(f => f.name).join(', ') : 'Noch nichts geteilt', offers && `${offers} neu für dich`].filter(Boolean).join(' · ');
  const stopp = mine.some(f => PowerTeilen.status.stopped[f.teil]);
  return `<button type="button" class="rhrow" data-v="teilen:${esc(v.id)}"><span><b>${esc(verbindungName(v) || 'Noch niemand dazugekommen')}</b><small>${esc(small)}</small>${stopp ? '<small class="rhwarn">Abgleich angehalten</small>' : ''}</span>${ICON_CHEVRON}</button>`;
 }).join('');
 const stopp = Object.keys(PowerTeilen.status.stopped).length, names = (state.verbindungen || []).map(verbindungName).filter(Boolean);
 return ovAccHtml('teilen', 'Mit anderen teilen', `<p>Teile einzelne Kategorien oder Themenkarten mit einer anderen Person. Der Rest deiner Liste bleibt privat.</p>`
  + `<div class="rhlist">${rows}</div><div class="btns linksbtn">${buttonHtml('teilen:', 'Person verbinden')}</div>`,
  { value: stopp ? 'Angehalten' : esc(names.join(', ')) });
}
// Gibt den geöffneten Dialog zurück (zum Warten), false = war kein Knopf von hier
function teilenWahl(value) {
 if (!(value || '').startsWith('teilen:')) return false;
 const id = value.slice(7);
 return id ? personDialog(id) : verbindenDialog();
}
async function personDialog(id) {
 if (!PowerTeilen.verbindung(id)) return;
 const laden = modal(`<h2>${esc(verbindungName(PowerTeilen.verbindung(id)) || 'Person')}</h2><p class="wartet" role="status">Sehe nach, was es Neues gibt …</p>`);
 const zu = closeOpenModal;
 if (await Promise.race([laden, PowerTeilen.run().then(() => null, () => null)])) return;  // schon geschlossen
 zu(null);
 const v = PowerTeilen.verbindung(id);
 if (!v) return;
 const name = verbindungName(v);
 const wer = name || 'die andere Person';
 const mine = PowerTeilen.freigaben().filter(f => f.mit === id);
 const offers = PowerTeilen.angebote(id);
 const error = PowerTeilen.status.errors[id];
 const r = await modal(`<h2>${esc(name || 'Noch niemand dazugekommen')}</h2>`
  + (name ? '' : '<p>Sobald sich die andere Person mit demselben Repo und Passwort verbunden hat, steht hier ihr Name.</p>')
  + (error ? `<p class="syncerr" role="alert">${esc(teilenFehler(error))}</p>` : '')
  + (offers.length ? `<h3>Neu für dich</h3><div class="rhlist">${offers.map(o => `<button type="button" class="rhrow" data-v="nimm:${esc(o.teil)}"><span><b>${esc(o.name)}</b><small>${o.karte ? 'Themenkarte ' : 'Kategorie '}${o.von ? `von ${esc(o.von)} ` : ''}· antippen zum Aufnehmen</small></span>${ICON_CHEVRON}</button>`).join('')}</div>` : '')
  + `<h3>Geteilt</h3>${mine.length ? mine.map(f => `<p><b>${esc(f.name)}</b> ${f.karte ? '(Themenkarte) ' : ''}in ${esc((f.bereich || getBereich(f.karte.cat) || { name: 'Ohne Bereich' }).name)}<br>${esc(teilStatus(f.teil))}</p>${stoppHtml(f.teil).replace(' pri"', '"')}`).join('')
   : '<p>Noch keine. Doppeltippe auf den Kopf einer Kategorie oder Themenkarte und wähle dort „Teilen mit“.</p>'}`
  + `<h3>Einstellungen</h3><label class="lbl" for="tl-ich">Dein Name (sieht die andere Person)</label><input class="field" id="tl-ich" name="ich" value="${esc(v.ichName)}" autocomplete="off">`
  + '<label class="lbl" for="tl-token">Neuer Token (nur nötig, wenn der alte abgelaufen ist)</label><input class="field" id="tl-token" name="token" type="password" placeholder="github_pat_…" autocomplete="off">'
  + `<p class="synchint">Gemeinsames Repo: ${esc(v.repo)}</p>`
  + `<div class="btns">${buttonHtml('weg', 'Verbindung trennen', 'ghost danger')}${buttonHtml('ok', 'Fertig', 'pri')}</div>`);
 const ich = (r.vals.ich || '').trim(), token = (r.vals.token || '').trim();
 const now = PowerTeilen.verbindung(id);  // kann inzwischen durch einen Abgleich ersetzt sein
 if (now && ((ich && ich !== now.ichName) || token)) {
  if (ich && ich !== now.ichName) Object.assign(now, { ichName: ich, ichSeit: Date.now() });
  if (token) now.token = token;
  save();
  await teilenTun(() => PowerTeilen.run(), 'Gespeichert.');
 }
 if (stoppGewaehlt(r.v)) return;
 if ((r.v || '').startsWith('nimm:')) { await aufnehmenDialog(id, r.v.slice(5)); return menuZurueck() ? personDialog(id) : undefined; }
 if (r.v !== 'weg') return;
 const q = await modal(`<h2>Verbindung trennen?</h2><p>Alles Geteilte bleibt bei euch beiden stehen. Es wird nur nicht mehr abgeglichen: Was du änderst, kommt bei ${esc(name || 'der anderen Person')} nicht mehr an und umgekehrt.</p>`
  + `<div class="btns">${buttonHtml('', 'Abbrechen', 'ghost')}${buttonHtml('weg', 'Trennen', 'pri danger')}</div>`, { ask: true });
 if (q.v !== 'weg') return;
 PowerTeilen.trennen(id);
 toast('Verbindung getrennt. Deine To-Dos sind alle noch da.', false, true);
}
async function aufnehmenDialog(id, teil) {
 const offer = PowerTeilen.angebote(id).find(o => o.teil === teil);
 if (!offer) return;
 if (offer.karte) return karteAufnehmenDialog(id, offer);
 const r = await modal(`<h2>„${esc(offer.name)}“ aufnehmen</h2><p>In welchen deiner Bereiche soll die Kategorie? Verschieben kannst du sie jederzeit, das ändert nur deine Ansicht.</p>`
  + `<div class="rhlist">${state.cats.map(b => `<button type="button" class="rhrow" data-v="${esc(b.id)}"><span><b>${esc(b.name)}</b></span>${ICON_CHEVRON}</button>`).join('')}</div>`);
 if (!r.v || !await teilenTun(() => PowerTeilen.beitreten(id, teil, r.v), `„${esc(offer.name)}“ ist jetzt auch in deiner Liste.`)) return;
 // Gleich dorthin springen
 zeigeSpalte(r.v, getBereich(r.v)?.subs.find(k => k.geteilt === teil)?.id);
}
function zeigeSpalte(bereichId, kategorieId) {
 const bereich = getBereich(bereichId);
 const column = bereich ? columnsOf(bereich).findIndex(k => k.id === kategorieId) : -1;
 if (column < 0) return;
 state.openCat = bereich.id;
 if (state.view === 'heute') state.view = state.machbar ? 'jetzt' : 'baum';
 currentColumn = column;
 save();
 render();
 goToColumn(column);
}
// Eine geteilte Themenkarte braucht eine Kategorie. Geteilte stehen nicht zur Wahl, dort sähe es nach doppelt geteilt aus.
async function karteAufnehmenDialog(id, { teil, name }) {
 const platz = b => (b.subs || []).filter(k => !k.geteilt).map(k => `<button type="button" class="rhrow" data-v="${esc(b.id)}|${esc(k.id)}"><span><b>${esc(katName(k))}</b></span>${ICON_CHEVRON}</button>`).join('');
 const r = await modal(`<h2>„${esc(name)}“ aufnehmen</h2><p>In welche deiner Kategorien soll die Themenkarte? Verschieben kannst du sie jederzeit, das ändert nur deine Ansicht.</p>`
  + state.cats.map(b => `<h3>${esc(b.name)}</h3><div class="rhlist">${platz(b)}</div>`).join(''));
 if (!r.v) return;
 const [cat, area] = r.v.split('|');
 const prio = Math.max(0, ...allCards().filter(c => isIn(c, cat, area)).map(c => c.prio || 0)) + 1;  // ganz oben
 if (!await teilenTun(() => PowerTeilen.karteAufnehmen(id, teil, { cat, area, prio }), `„${esc(name)}“ ist jetzt auch in deiner Liste.`)) return;
 zeigeSpalte(cat, area);
}
async function verbindenDialog(vals = {}, error = '') {
 const field = (name, label, type, more = '') => `<label class="lbl" for="tv-${name}">${label}</label><input class="field" id="tv-${name}" name="${name}" type="${type}" value="${esc(vals[name] || '')}" autocomplete="off" autocapitalize="off" spellcheck="false"${more}>`;
 const r = await modal(`<h2>Person verbinden</h2><p>Ihr teilt über ein gemeinsames privates Repo. Beide tragen dasselbe Repo und dasselbe Passwort ein, aber jede Person ihren eigenen Token.</p>`
  + (error ? `<p class="syncerr" role="alert">${esc(error)}</p>` : '')
  + field('name', 'Dein Name (sieht die andere Person)', 'text')
  + field('repo', 'Gemeinsames Repo', 'text', ' placeholder="konto/name, z. B. bo/todo-gemeinsam"')
  + field('token', 'Dein Token für dieses Repo', 'password', ' placeholder="github_pat_…"')
  + field('pass', 'Gemeinsames Passwort', 'password')
  + '<p class="synchint">Nicht das Passwort deiner eigenen Synchronisation. Niemand kann es wiederherstellen.</p>'
  + `<div class="btns">${buttonHtml('help', 'So richtet ihr das ein', 'ghost')}${buttonHtml('ok', 'Verbinden', 'pri')}</div>`);
 vals = { name: (r.vals.name || '').trim(), repo: (r.vals.repo || '').trim(), token: (r.vals.token || '').trim(), pass: r.vals.pass || '' };
 if (r.v === 'help') { await verbindenHilfe(); return menuZu() ? undefined : verbindenDialog(vals); }
 if (r.v !== 'ok') return;
 if (Object.values(vals).some(value => !value)) return verbindenDialog(vals, 'Bitte alle vier Felder ausfüllen.');
 if (vals.pass.length < 8) return verbindenDialog(vals, 'Bitte ein Passwort mit mindestens 8 Zeichen nehmen. Lieber länger.');
 toast('Verbinde mit GitHub …', false, true);
 let v;
 try {
  v = await PowerTeilen.verbinden(vals, async () => {
   const q = await modal('<h2>Passwort wiederholen</h2><p>Du bist die erste Person in diesem Repo. Bitte gib das gemeinsame Passwort noch einmal ein.</p>'
    + `<input class="field" type="password" name="pass2" aria-label="Passwort wiederholen" autocomplete="new-password"><div class="btns">${buttonHtml('ok', 'Verbinden', 'pri')}</div>`);
   if (q.v !== 'ok') return false;
   if (q.vals.pass2 !== vals.pass) throw Object.assign(new Error('Die beiden Passwörter sind nicht gleich.'), { code: 'wiederholen' });
   return true;
  });
 } catch (e) { return verbindenDialog(vals, e.code === 'wiederholen' ? e.message : teilenFehler(e)); }
 if (v) return personDialog(v.id);
}
const verbindenHilfe = () => modal(`<h2>So richtet ihr das ein</h2><p>Einmalig. Die ersten drei Schritte macht nur eine Person.</p><ol class="synchelp">
  <li><b>Gemeinsames Repo anlegen:</b> auf <a href="https://github.com/new" target="_blank" rel="noopener">github.com/new</a>, z. B. <code>todo-gemeinsam</code>, Sichtbarkeit <b>Private</b>. Nicht das Repo deiner eigenen Synchronisation nehmen.</li>
  <li><b>Zwei Tokens anlegen</b> (Zugangsschlüssel für die App), einen für jede Person: auf <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">GitHub → Fine-grained token</a>. „Only select repositories“ und nur dieses Repo wählen, dann bei „Repository permissions“ nur <b>Contents: Read and write</b>.</li>
  <li><b>Gemeinsames Passwort ausdenken</b> und mit dem zweiten Token der anderen Person geben, am besten persönlich.</li>
  <li><b>Beide</b> tragen hier Name, Repo, ihren Token und das Passwort ein. Auf deine anderen Geräte kommt das über deine eigene Synchronisation.</li>
  <li><b>Kategorie oder Themenkarte teilen:</b> Doppeltipp auf ihren Kopf, dann „Teilen mit“. Die andere Person findet sie unter Synchronisation → dein Name → „Neu für dich“.</li>
 </ol><div class="btns">${buttonHtml('ok', 'Zurück', 'pri')}</div>`);

/* ---------- „Teilen mit“ in den Einstellungen einer Kategorie oder Themenkarte ---------- */
const GETEILT_LOESCHEN = [['delall', 'Nur bei mir löschen', ''], ['delkeep', 'Nur bei mir löschen, To-Dos in meine Sammlung', ''], ['delboth', 'Für beide löschen', 'danger']];
// ding = Kategorie oder Themenkarte
function teilenMitHtml(ding) {
 const icon = ICON_HERZEN.replace('width="30" height="20"', 'width="24" height="16"');
 const drin = isCard(ding) && !ding.geteilt && getBereich(ding.cat)?.subs.find(k => k.id === ding.area && k.geteilt);
 if (drin) return ovAccHtml('mit', 'Teilen mit', `<p class="ovq">Die Karte liegt in „${esc(drin.name)}“ und ist damit schon mit ${esc(geteiltMit(drin))} geteilt.</p>`, { value: esc(geteiltMit(drin)), icon });
 const people = (state.verbindungen || []).filter(v => !ding.geteilt || v.id === ding.mit);
 const select = `<select class="field" id="k-mit" name="mit" aria-label="Teilen mit">${ovOption('', ding.geteilt ? 'Nicht mehr teilen' : 'Niemandem', !ding.geteilt)}`
  + people.map(v => ovOption(v.id, verbindungName(v) || `Noch niemand dazugekommen (${v.repo})`, !!ding.geteilt)).join('')
  + (ding.geteilt ? '' : ovOption('neu', 'Neue Person verbinden …', false)) + '</select>';
 return ovAccHtml('mit', 'Teilen mit', select, { value: ding.geteilt ? esc(geteiltMit(ding)) : '', icon });
}
// Nach „Fertig“: Teilen und Beenden erst nach einer Rückfrage. bereichId nur bei einer Kategorie.
async function teilenMitGewaehlt(ding, mit, bereichId) {
 if (mit === undefined || !ding || mit === (ding.geteilt ? ding.mit : '')) return;
 const karte = isCard(ding);
 if (mit === 'neu') { verbindenDialog(); return; }
 const name = esc(karte ? shownTitle(ding) || 'Themenkarte' : ding.name);
 if (!mit) {
  const q = await modal(`<h2>„${name}“ nicht mehr teilen?</h2><p>Ihr behaltet beide, was jetzt ${karte ? 'darauf' : 'darin'} steht. Danach ändert jede Person nur noch ihre eigene Liste.</p>`
   + `<div class="btns">${buttonHtml('', 'Abbrechen', 'ghost')}${buttonHtml('ok', 'Nicht mehr teilen', 'pri')}</div>`, { ask: true });
  if (q.v === 'ok') teilenTun(() => PowerTeilen.beenden(ding.geteilt), `„${name}“ gehört jetzt wieder nur dir.`);
  return;
 }
 const wer = verbindungName(PowerTeilen.verbindung(mit)) || 'der anderen Person';
 const q = await modal(`<h2>„${name}“ mit ${esc(wer)} teilen?</h2><p>Ihr seht und bearbeitet dann beide alles ${karte ? 'auf dieser Karte' : 'in dieser Kategorie'}, auch Erledigtes und Notizen. Tagesplan und Markierungen bleiben bei dir.</p>`
  + `<div class="btns">${buttonHtml('', 'Abbrechen', 'ghost')}${buttonHtml('ok', 'Teilen', 'pri')}</div>`, { ask: true });
 if (q.v === 'ok') teilenTun(() => karte ? PowerTeilen.teilenKarte(ding.id, mit) : PowerTeilen.teilen(bereichId, ding.id, mit), `„${name}“ ist geteilt. Die andere Person kann sie jetzt aufnehmen.`);
}

/* ---------- Löschen ---------- */
async function fuerBeideLoeschen(teil) {
 const freigabe = PowerTeilen.freigaben().find(f => f.teil === teil);
 if (!freigabe) return;
 // Klappt das nicht (z. B. offline), bleibt alles geteilt und nichts wird gelöscht
 if (!await teilenTun(() => PowerTeilen.beenden(teil, true), 'Beendet.')) return;
 entferne(freigabe);
}
// Eine Kategorie oder Karte, deren Freigabe gerade beendet wurde, aus der eigenen Liste löschen. Die Karte hat dabei eine neue ID bekommen.
function entferne({ bereich, kategorie, karte }) {
 if (kategorie) removeKategorie(bereich.id, kategorie.id, false);
 else if (getTask(karte.id)) deleteWithUndo(getTask(karte.id).id);
}
// Die andere Person hat „Für beide löschen“ gewählt. Hier wird nur nach einem Ja gelöscht.
async function fremdGeloescht(teil, name) {
 const freigabe = PowerTeilen.freigaben().find(f => f.teil === teil);
 if (!freigabe) return;
 loeseFreigaben([teil]);
 while (!$('#modal').hidden || activeDrag) await new Promise(resolve => setTimeout(resolve, 300));
 const r = await modal(`<h2>„${esc(freigabe.name)}“ auch bei dir löschen?</h2><p>${esc(name || 'Die andere Person')} hat die geteilte ${freigabe.karte ? 'Themenkarte' : 'Kategorie'} für euch beide gelöscht. Behältst du sie, gehört sie ab jetzt nur dir.</p>`
  + `<div class="btns stacked">${buttonHtml('', 'Bei mir behalten', 'pri')}${buttonHtml('weg', 'Auch bei mir löschen', 'danger')}</div>`, { ask: true });
 if (r.v === 'weg') entferne(freigabe);
}
