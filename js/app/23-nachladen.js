// Meine Power-Liste, Teil 23: Nach unten ziehen lädt Neues.
// Alle Teile teilen sich einen Namensraum; die Reihenfolge steht in index.html (siehe DEVELOPING.md).
/* ---------- Nachladen ----------
   Ist die Liste ganz oben, holt Herunterziehen (Finger) oder Weiterscrollen nach oben (Trackpad, Mausrad) sofort Neues:
   von den eigenen Geräten, von geteilten Kategorien und eine neue Version der App. Das Neuladen des Browsers ist dafür
   aus (overscroll-behavior in css/grundlagen.css), in der installierten App gibt es das ohnehin oft nicht.
   Gestaltung: „Nachladen“ in css/seitenrahmen.css. */
const NACHLADEN_AB = 70;     // so weit muss die Anzeige herunterkommen (px)
let nachladenLaeuft = false;
let nachVersionSehen = async () => {};  // setzt 14, sobald der Service Worker da ist

function nachladenAnzeige() {
 let el = $('#nachladen');
 if (!el) {
  document.body.insertAdjacentHTML('beforeend', '<div id="nachladen" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.5-5.8"/><path d="M20 3v4.5h-4.5"/></svg></div>');
  el = $('#nachladen');
 }
 return el;
}
// px = wie weit gezogen, 0 = weg
function zeigeNachladen(px) {
 const el = nachladenAnzeige();
 el.classList.toggle('an', px > 0);
 el.classList.toggle('bereit', px >= NACHLADEN_AB);
 el.style.setProperty('--zug', Math.min(px, NACHLADEN_AB + 14) + 'px');
}
async function nachladen() {
 if (nachladenLaeuft) return;
 nachladenLaeuft = true;
 document.activeElement?.blur?.();  // sonst wartet das Anzeigen, bis das Feld zu ist
 zeigeNachladen(NACHLADEN_AB);
 nachladenAnzeige().classList.add('laeuft');
 const start = Date.now();
 let fehler = '';
 try {
  if (PowerSync.status.connected) {
   const r = await PowerSync.run('manual');
   if (!r.ok && r.error) fehler = PowerSync.explain(r.error);
  }
  if (state.verbindungen?.length) {
   const r = await PowerTeilen.run();
   const erster = Object.values(r.errors)[0];
   if (erster && !fehler) fehler = erster.code === 'schwund' ? 'Eine geteilte Kategorie ist angehalten. Tippe auf die Herzen und entscheide.' : teilenFehler(erster);
  }
  await nachVersionSehen();
 } finally {
  await new Promise(resolve => setTimeout(resolve, Math.max(0, 600 - (Date.now() - start))));  // kurz sichtbar, auch wenn es schnell geht
  nachladenAnzeige().classList.remove('laeuft');
  zeigeNachladen(0);
  nachladenLaeuft = false;
 }
 toast(fehler ? esc(fehler) : 'Alles aktuell.', false, true);
}
// Steht alles, was unter dem Finger scrollt, ganz oben, und ist gerade nichts anderes im Gange?
function nachladenErlaubt(target) {
 if (nachladenLaeuft || isMidway() || !target?.closest || target.closest('#fokus, .npanel, #modal, input, textarea, [contenteditable]')) return false;
 if (document.activeElement?.matches('input:not([type=checkbox]),textarea,[contenteditable]') && (document.activeElement.value || document.activeElement.textContent)) return false;
 for (let el = target; el; el = el.parentElement) if (el.scrollTop > 0) return false;
 return window.scrollY <= 0;
}

/* ---- Finger ---- */
let zug = null;  // { x, y, aktiv, px }
document.addEventListener('touchstart', event => {
 const t = event.touches[0];
 zug = event.touches.length === 1 && nachladenErlaubt(event.target) ? { x: t.clientX, y: t.clientY, aktiv: false, px: 0 } : null;
}, { passive: true });
document.addEventListener('touchmove', event => {
 if (!zug) return;
 const t = event.touches[0], dx = Math.abs(t.clientX - zug.x), dy = t.clientY - zug.y;
 // Seitlich wischen, nach oben scrollen und Karten ziehen haben Vorrang
 if (touchDragging || event.touches.length > 1 || (!zug.aktiv && (dy < -6 || dx > 10 && dx > dy))) { zug = null; zeigeNachladen(0); return; }
 if (!zug.aktiv && dy < 14) return;
 zug.aktiv = true;
 zug.px = Math.max(0, (dy - 14) * .5);
 zeigeNachladen(zug.px);
}, { passive: true });
document.addEventListener('touchend', () => {
 const px = zug?.aktiv ? zug.px : 0;
 if (zug?.aktiv) zeigeNachladen(0);
 zug = null;
 if (px >= NACHLADEN_AB) nachladen();
});
document.addEventListener('touchcancel', () => { if (zug?.aktiv) zeigeNachladen(0); zug = null; });

/* ---- Trackpad und Mausrad ----
   Es zählt nur, was schon ganz oben beginnt. Wer von weiter unten nach oben scrollt, lädt nicht versehentlich nach. */
let rad = null;  // { erlaubt, px, timer }
document.addEventListener('wheel', event => {
 if (event.ctrlKey) return;  // Zoomen
 if (!rad) rad = { erlaubt: event.deltaY < 0 && Math.abs(event.deltaY) > Math.abs(event.deltaX) && nachladenErlaubt(event.target), px: 0 };
 clearTimeout(rad.timer);
 rad.timer = setTimeout(() => { if (rad.erlaubt) zeigeNachladen(0); rad = null; }, 200);
 if (!rad.erlaubt) return;
 rad.px = Math.max(0, rad.px - event.deltaY * (event.deltaMode ? 20 : 1) * .25);
 zeigeNachladen(rad.px);
 if (rad.px >= NACHLADEN_AB) { rad.erlaubt = false; nachladen(); }
}, { passive: true });
