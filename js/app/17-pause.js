// Meine Power-Liste, Teil 17: Pausenscreen mit Timer. Wird vor Teil 14 (Start) geladen, siehe index.html.
// Alle Teile teilen sich einen Namensraum; die Reihenfolge steht in index.html (siehe DEVELOPING.md).
/* ---------- Pausenscreen ----------
   Eine Seite des Fokusmodus (#fokus, js/app/16-fokus.js) in der Farbe der Pausenbalken. Zwei Wege führen hin:
   - im Fokus „Du bist grade blockiert?“ → „Pause machen“ (fokusPause), danach geht es mit dem To-Do weiter,
     nach Ablauf des Timers von selbst
   - ein Tipp auf einen Pausenbalken im Tagesplan (fokusBalken), danach geht es zurück zum Tagesplan
   Darauf steht ein Timer als analoge Uhr: Man zieht im Uhrzeigersinn eine Fläche auf, in der Mitte stehen die Minuten.
   Über eine volle Stunde hinaus bleibt die Uhr voll, nur die Zahl steigt (bis PAUSE_MAX). Nach dem Loslassen läuft er.
   Gespeichert wird nur die Endzeit, pro Gerät und nicht in state (pauseTimer). Die Restzeit wird immer daraus berechnet,
   deshalb stimmt sie auch, wenn die App im Hintergrund oder zu war. bei = auf welchem Pausenscreen man gerade ist:
   Lädt die App neu, geht er wieder auf. Es gibt immer nur einen Timer. */
const PAUSE_KEY = 'powerliste-pause-timer';
const PAUSE_UHR_KEY = 'powerliste-pause-uhr'; // '0' = Uhr ausgeblendet
const PAUSE_MAX = 180;                   // Minuten, weiter lässt sich nicht aufziehen
const PAUSE_NABE = 36;                   // Radius der Mitte mit der Zahl (Uhr: 240 × 240, Fläche mit Radius 90)
const PAUSE_TIPP_MS = 300;               // so lange wartet ein Tipp auf den Balken auf den zweiten (Text und Farbe)
const PAUSE_VERPASST_MS = 60 * 60000;    // länger vorbei: beim Öffnen der App kein Hinweis mehr
const MINUTE = 60000;

let pauseTimer = null;       // { ende: Zeitstempel, bei: { todo } | { balken } | null }
try {
 const stored = JSON.parse(localStorage.getItem(PAUSE_KEY));
 if (stored && Number.isFinite(stored.ende)) pauseTimer = stored;
} catch (e) {}
let pauseUhrAn = true;       // Uhr auf dem Pausenscreen eingeblendet
try { pauseUhrAn = localStorage.getItem(PAUSE_UHR_KEY) !== '0'; } catch (e) {}
let pauseVorbei = false;     // Timer ist auf dem offenen Pausenscreen abgelaufen
let pauseZug = null;         // Uhr wird gerade aufgezogen: { minuten, … }, siehe pauseUhrZiehen
let pauseTakt = 0;
let pauseTippTimer = 0;
let pauseTon = null;         // AudioContext, darf erst nach einer Berührung entstehen
let pauseWachLock = null;
let pauseWachAnfrage = false;

const pauseOffen = () => !!(fokusPause || fokusBalken);
const pauseRest = () => pauseTimer ? Math.max(0, (pauseTimer.ende - Date.now()) / MINUTE) : 0;
function pauseSpeichern() {
 try {
  if (pauseTimer) localStorage.setItem(PAUSE_KEY, JSON.stringify(pauseTimer));
  else localStorage.removeItem(PAUSE_KEY);
 } catch (e) {}
}

// Tipp auf einen Pausenbalken: kurz warten, ob es ein Doppeltipp wird (pauseDialog)
function pauseBalkenTipp(button, id) {
 clearTimeout(pauseTippTimer);
 if (secondTap(button)) pauseDialog(id);
 else pauseTippTimer = setTimeout(() => { if ($('#modal').hidden && !activeDrag && !fokusOpen()) startPause(id); }, PAUSE_TIPP_MS);
}
function startPause(balkenId) {
 if (!getDayHead(balkenId)) return;
 document.querySelectorAll('.ctxmenu').forEach(menu => menu.remove());
 if (fabOpen) setFabOpen(false, false);
 fokusId = null;
 fokusFertig = false;
 fokusSchritte = [];
 fokusFrageZu();
 fokusBalken = balkenId;
 renderFokus();
 $('#fokus :is(.pzuhr, .fkzurueck)')?.focus({ preventScroll: true });
}

// Punkt auf der Uhr: Minute im Uhrzeigersinn ab oben, r = Abstand zur Mitte
const pausePunkt = (minute, r) => {
 const a = minute * Math.PI / 30;
 return `${(120 + r * Math.sin(a)).toFixed(2)} ${(120 - r * Math.cos(a)).toFixed(2)}`;
};
function pauseFlaeche(minuten) {
 if (minuten <= 0) return '';
 // Knapp unter 60 fielen Anfang und Ende des Bogens zusammen, dann wäre die Fläche leer
 if (minuten >= 59.95) return 'M120 30A90 90 0 1 1 120 210A90 90 0 1 1 120 30Z';
 return `M120 120L120 30A90 90 0 ${minuten > 30 ? 1 : 0} 1 ${pausePunkt(minuten, 90)}Z`;
}
function pauseUhrHtml() {
 const striche = Array.from({ length: 60 }, (_, i) => `<path${i % 5 ? '' : ' class="gross"'} d="M${pausePunkt(i, 93)}L${pausePunkt(i, i % 5 ? 96 : 99)}"/>`).join('');
 const zahlen = Array.from({ length: 12 }, (_, i) => {
  const [x, y] = pausePunkt(i * 5, 110).split(' ');
  return `<text x="${x}" y="${y}">${i * 5 || 60}</text>`;
 }).join('');
 return `<svg class="pzuhr" viewBox="0 0 240 240" tabindex="0" role="slider" aria-label="Timer in Minuten" aria-valuemin="0" aria-valuemax="${PAUSE_MAX}">`
  + `<circle class="pzblatt" cx="120" cy="120" r="90"/><path class="pzflaeche"/><g class="pzstriche">${striche}</g><g class="pzzahlen">${zahlen}</g>`
  + `<circle class="pzgriff" r="8"/><circle class="pznabe" cx="120" cy="120" r="${PAUSE_NABE}"/><text class="pzminuten" x="120" y="116"></text><text class="pzeinheit" x="120" y="138">Min.</text></svg>`;
}
function pauseHtml(task) {
 return `<div class="fkmitte fkende fkpausenseite"><h2 class="fktitel"></h2><p class="fkthema" aria-live="polite"></p>`
  + (pauseUhrAn ? pauseUhrHtml() + '<div class="pzunten"><p class="pzhinweis">Zieh auf der Uhr auf, wie lange.</p><button type="button" class="pzstopp" data-fk="timerstopp">Timer stoppen</button></div>' : '')
  + (task ? `<button type="button" class="fkzurueck" data-fk="pauseende"><span>Weiter mit „${esc(shownTitle(task))}“</span></button>` : '<button type="button" class="fkzurueck" data-fk="close"><span>Weiter im Tagesplan</span></button>') + '</div>';
}
// Schalter oben in der Mitte: Uhr ein- und ausblenden (pro Gerät gemerkt). Ein laufender Timer läuft auch ausgeblendet weiter.
const pauseUhrSchalterHtml = () => `<button type="button" class="fkknopf pzschalter" data-fk="uhr" role="switch" aria-checked="${pauseUhrAn}" aria-label="Timer anzeigen" title="Timer ${pauseUhrAn ? 'ausblenden' : 'einblenden'}">`
 + `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 1.5M9.5 2.8h5"/>${pauseUhrAn ? '' : '<path d="M4 3.5l16.5 18"/>'}</svg></button>`;
function togglePauseUhr() {
 pauseUhrAn = !pauseUhrAn;
 try { if (pauseUhrAn) localStorage.removeItem(PAUSE_UHR_KEY); else localStorage.setItem(PAUSE_UHR_KEY, '0'); } catch (e) {}
 renderFokus();
 $('#fokus .pzschalter')?.focus({ preventScroll: true });
}
// Uhr auf den aktuellen Stand bringen, ohne den Pausenscreen neu zu bauen (jede Sekunde und beim Ziehen)
function pauseZeichnen() {
 if (!$('#fokus .fkpausenseite')) return;
 const set = (el, text) => { if (el.textContent !== text) el.textContent = text; };
 // Über einen Pausenbalken steht nur sein Text da, sonst (auch bei leerem Balken) „Pause“
 set($('#fokus .fktitel'), (fokusBalken && getDayHead(fokusBalken)?.t) || 'Pause');
 set($('#fokus .fkthema'), pauseVorbei ? 'Die Zeit ist um.' : '');
 const uhr = $('#fokus .pzuhr');
 if (!uhr) return;
 const rest = pauseZug ? pauseZug.minuten : pauseRest();
 const minuten = Math.ceil(rest);
 set(uhr.querySelector('.pzminuten'), String(minuten));
 uhr.querySelector('.pzflaeche').setAttribute('d', pauseFlaeche(rest));
 const [x, y] = pausePunkt(Math.min(rest, 60), 90).split(' ');
 const griff = uhr.querySelector('.pzgriff');
 griff.setAttribute('cx', x);
 griff.setAttribute('cy', y);
 uhr.setAttribute('aria-valuenow', minuten);
 uhr.setAttribute('aria-valuetext', `${minuten} ${minuten === 1 ? 'Minute' : 'Minuten'}`);
 $('#fokus .pzunten').classList.toggle('laeuft', !!pauseTimer);
}
// Nach jedem Zeichnen des Fokus und wenn er zugeht: Uhr füllen, Ort merken, Bildschirm wach halten oder loslassen
function pauseNachZeichnen() {
 pauseZeichnen();
 if (pauseTimer) {
  const bei = fokusPause ? { todo: fokusId } : fokusBalken ? { balken: fokusBalken } : null;
  if (JSON.stringify(bei) !== JSON.stringify(pauseTimer.bei || null)) { pauseTimer.bei = bei; pauseSpeichern(); }
 }
 pauseWachhalten();
}

/* Aufziehen: minuten zählt den Weg des Fingers mit, auch über 60 hinaus und unter 0 zurück. Neu angesetzt gilt die Stelle
   unter dem Finger. Wer nah am Rand der Fläche anfasst, zieht dort weiter (auch in der zweiten Stunde). Läuft der Timer
   schon, ändert ein bloßer Tipp nichts. */
function pauseUhrZiehen(event) {
 const uhr = event.target.closest && event.target.closest('.pzuhr');
 if (!uhr || event.button > 0 || pauseZug) return;
 const box = uhr.getBoundingClientRect();
 const minuteAn = e => {
  const x = (e.clientX - box.left) / box.width * 240 - 120, y = (e.clientY - box.top) / box.height * 240 - 120;
  // In der Mitte und in den Ecken neben der Uhr ist die Richtung nicht gemeint
  return Math.hypot(x, y) < PAUSE_NABE / 2 ? null : { minute: (Math.atan2(x, -y) * 30 / Math.PI + 60) % 60, r: Math.hypot(x, y) };
 };
 const weg = (von, nach) => ((nach - von + 90) % 60) - 30;   // kürzester Weg, -30 bis 30
 const start = minuteAn(event);
 if (!start || start.r > 120 || (start.r < PAUSE_NABE)) return;
 event.preventDefault();
 pauseTonBereit();
 uhr.focus({ preventScroll: true });
 const rest = pauseRest();
 const amRand = Math.abs(weg(rest % 60, start.minute)) <= 3;
 let roh = amRand ? rest + weg(rest % 60, start.minute) : start.minute;
 let letzte = start.minute;
 let bewegt = !pauseTimer;
 const zeigen = () => {
  if (!bewegt) return;
  pauseVorbei = false;
  pauseZug.minuten = Math.min(PAUSE_MAX, Math.max(0, Math.round(roh)));
  pauseZeichnen();
 };
 pauseZug = { minuten: rest };
 zeigen();
 const onMove = e => {
  if (e.pointerId !== event.pointerId) return;
  const jetzt = minuteAn(e);
  if (!jetzt) return;
  roh += weg(letzte, jetzt.minute);
  letzte = jetzt.minute;
  if (Math.hypot(e.clientX - event.clientX, e.clientY - event.clientY) > 6) bewegt = true;
  zeigen();
 };
 const ende = e => {
  if (e.pointerId !== event.pointerId) return;
  removeEventListener('pointermove', onMove);
  removeEventListener('pointerup', ende);
  removeEventListener('pointercancel', ende);
  const { minuten } = pauseZug;
  pauseZug = null;
  if (e.type === 'pointerup' && bewegt) { pauseTonBereit(); pauseStellen(minuten); }
  else pauseZeichnen();
 };
 addEventListener('pointermove', onMove);
 addEventListener('pointerup', ende);
 addEventListener('pointercancel', ende);
}
// Tastatur: Pfeile ±1, Bild auf/ab ±5, Pos1 = aus
function pauseUhrTaste(event) {
 const schritt = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 5, PageDown: -5, Home: -PAUSE_MAX }[event.key];
 if (!schritt) return;
 event.preventDefault();
 pauseTonBereit();
 pauseStellen(Math.min(PAUSE_MAX, Math.max(0, Math.ceil(pauseRest()) + schritt)));
}
// Timer ab jetzt auf minuten stellen (0 = aus)
function pauseStellen(minuten) {
 pauseVorbei = false;
 pauseTimer = minuten > 0 ? { ende: Date.now() + minuten * MINUTE, bei: null } : null;
 pauseSpeichern();
 pauseTicken();
 pauseNachZeichnen();
}
function pauseTicken() {
 clearInterval(pauseTakt);
 pauseTakt = pauseTimer ? setInterval(pauseTick, 1000) : 0;
}
function pauseTick() {
 if (!pauseTimer) return;
 // Beim Aufziehen läuft der alte Timer nicht mehr ab
 if (pauseZug) return;
 if (Date.now() < pauseTimer.ende) { pauseZeichnen(); return; }
 const spaet = Date.now() - pauseTimer.ende;
 pauseTimer = null;
 pauseSpeichern();
 pauseTicken();
 pauseVorbei = !!fokusBalken;
 // Pause aus dem Fokus: von selbst zurück zum To-Do. Wer gerade woanders tippt (Feld am „+“), bleibt dort.
 if (fokusPause) {
  const aktiv = document.activeElement;
  fokusZeige(getTask(fokusId));
  if (aktiv && aktiv !== document.body && aktiv.isConnected) aktiv.focus({ preventScroll: true });
 } else pauseNachZeichnen();
 if (spaet > PAUSE_VERPASST_MS) return;
 // Lag die App im Hintergrund, kommt der Ton nicht erst Minuten später
 if (spaet < MINUTE) pauseSignal();
 if (!pauseVorbei) toast('Deine Pause ist vorbei.', false, true);
}

// Ein leiser, warmer Ton (zwei Töne nacheinander) und ein kurzes Vibrieren, wo das Gerät es kann
function pauseTonBereit() {
 try {
  const Ton = window.AudioContext || window.webkitAudioContext;
  if (!pauseTon && Ton) pauseTon = new Ton();
  if (pauseTon && pauseTon.state !== 'running') pauseTon.resume().catch(() => {});
 } catch (e) {}
}
function pauseSignal() {
 try { navigator.vibrate?.([180, 120, 180]); } catch (e) {}
 if (!pauseTon) return;
 try {
  [[523.25, 0], [659.25, 0.45]].forEach(([hertz, nach]) => {
   const start = pauseTon.currentTime + nach;
   const ton = pauseTon.createOscillator();
   const laut = pauseTon.createGain();
   ton.frequency.value = hertz;
   laut.gain.setValueAtTime(0.0001, start);
   laut.gain.exponentialRampToValueAtTime(0.16, start + 0.04);
   laut.gain.exponentialRampToValueAtTime(0.0001, start + 1.6);
   ton.connect(laut).connect(pauseTon.destination);
   ton.start(start);
   ton.stop(start + 1.7);
  });
 } catch (e) {}
}
// Solange der Timer auf dem offenen Pausenscreen läuft, bleibt der Bildschirm an (sonst käme am Ende kein Ton)
async function pauseWachhalten() {
 const soll = () => !!pauseTimer && pauseOffen() && document.visibilityState === 'visible';
 if (!soll()) {
  pauseWachLock?.release().catch(() => {});
  pauseWachLock = null;
  return;
 }
 if (pauseWachLock || pauseWachAnfrage || !navigator.wakeLock) return;
 pauseWachAnfrage = true;
 try {
  const lock = await navigator.wakeLock.request('screen');
  lock.addEventListener('release', () => { if (pauseWachLock === lock) pauseWachLock = null; });
  pauseWachLock = lock;
 } catch (e) { /* z. B. Stromsparmodus */ }
 pauseWachAnfrage = false;
 if (!soll()) pauseWachhalten();
}

// Beim Start der App (js/app/14-start.js): Läuft noch ein Timer, geht der Pausenscreen wieder auf, auf dem man war
function pauseFortsetzen() {
 if (!pauseTimer) return;
 const { bei, ende } = pauseTimer;
 if (bei && Date.now() - ende < PAUSE_VERPASST_MS) {
  if (bei.balken) startPause(bei.balken);
  else if (fokusOffen(getTask(bei.todo))) {
   fokusId = bei.todo;
   fokusFrageZu();
   fokusPause = true;
   renderFokus();
  }
 }
 pauseTicken();
 pauseTick();
}
document.addEventListener('visibilitychange', () => {
 if (document.visibilityState !== 'visible') return;
 pauseTick();
 pauseWachhalten();
});
