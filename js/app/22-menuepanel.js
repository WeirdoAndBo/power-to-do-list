// Meine Power-Liste, Teil 22: Menü ⋯ der App am Desktop als Seitenpanel.
// Alle Teile teilen sich einen Namensraum; die Reihenfolge steht in index.html (siehe DEVELOPING.md).
/* ---------- Menü als Seitenpanel ----------
   Am Desktop zeigt das Menü ⋯ oben rechts seine Punkte in einem Panel rechts. Ein Punkt ersetzt sie durch seinen Inhalt.
   Oben links führt ein Pfeil eine Ebene zurück, oben rechts schließt × alles. Am Handy bleibt es das kleine Menü mit
   Overlays (openAppMenu in 11).
   Solange menuSeite gesetzt ist, stellt modal (08) jedes Overlay in dieses Panel. Die Dialoge selbst wissen davon nichts.
   Nur wer einen weiteren Dialog öffnet, wartet auf ihn (await) und zeigt sich nach menuZurueck() noch einmal. Kleine Fragen
   ({ ask: true }) bleiben in der Mitte. Gestaltung: css/seitenpanel.css */
let menuSeite = null;  // { letzte: wie das letzte Overlay zuging: 'zurueck' (Pfeil), 'zu' (×, Esc, daneben) oder 'wert' (Knopf) }
const menuZurueck = () => menuSeite?.letzte === 'zurueck';
const menuZu = () => menuSeite?.letzte === 'zu';
const ICON_ZURUECK = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>';
const MENU_SEITEN = {
 anleitung: () => anleitungDialog(), about: () => aboutDialog(), sync: () => PowerSync.openSettings(), backup: () => settingsDialog(),
 theme: () => themeDialog(), kurzbefehle: () => kurzbefehleDialog(), keys: () => shortcutsDialog()
};
async function menuPanel() {
 if (menuSeite) return;
 if (notizPanel()) leaveNotizpanel();  // dort steht jetzt das Menü
 menuSeite = { letzte: '' };
 try {
  for (;;) {
   const offen = modal(menuPanelHtml());
   $('#modal .box').addEventListener('click', event => {
    const button = event.target.closest('.animitem');
    if (button) (button.dataset.act === 'anim' ? toggleAnim : toggleHoverLinien)(button);
   });
   const r = await offen;
   if (!MENU_SEITEN[r.v]) break;
   await MENU_SEITEN[r.v]();
   if (!menuZurueck()) break;
  }
 } finally {
  menuSeite = null;
  menuPlatz();
 }
}
function menuPanelHtml() {
 const seite = (id, label, extra = '') => `<button type="button" class="mpunkt" data-v="${id}">${label}${extra}${ICON_CHEVRON}</button>`;
 const schalter = (act, label, on) => `<button type="button" role="switch" class="mpunkt animitem" data-act="${act}" aria-checked="${!!on}">${label}<i></i></button>`;
 return `<h2>Menü</h2><div class="mpunkte">${seite('anleitung', 'Bedienungsanleitung')}${seite('about', 'Über diese App')}${seite('sync', 'Synchronisation', syncCloudHtml())}`
  + `${seite('backup', 'Datensicherung')}${seite('theme', 'Darstellung')}${seite('kurzbefehle', 'Kurzbefehle')}${isTouch() ? '' : seite('keys', 'Tastenkürzel')}</div>`
  + `<div class="mpunkte">${schalter('anim', 'Sanfte Animationen', state.anim)}${isTouch() ? '' : schalter('hoverlinien', 'Mouseover-Linien', state.hoverLinien)}</div>`;
}
// Aus modal (08): Kopfzeile mit Pfeil und ×, bleibt beim Scrollen stehen
function menuPanelStart(box) {
 const head = document.createElement('div');
 head.className = 'mkopf';
 const punkte = !!box.querySelector('.mpunkte');
 if (!punkte) head.innerHTML = `<button type="button" class="mback" aria-label="Zurück" title="Zurück">${ICON_ZURUECK}</button>`;
 head.append(box.querySelector('.mclose'));
 box.prepend(head);
 // 'zu' = der Dialog tauscht sich selbst aus (Laden fertig), ohne Bewegung
 if (!menuZu()) box.classList.add(!menuSeite.letzte ? 'herein' : menuZurueck() ? 'mrueck' : 'mweiter');
 menuSeite.letzte = 'offen';
 menuPlatz();
}
// Die Liste macht dem Panel Platz. Zwischen zwei Seiten kurz warten, damit sie nicht hin- und herspringt.
let menuPlatzTimer = null;
function menuPlatz() {
 const set = on => {
  if (document.body.classList.contains('rhseite') === on) return;
  document.body.classList.toggle('rhseite', on);
  fitColumns();
  fitDayColumns();
  updateColumnEdges();
 };
 clearTimeout(menuPlatzTimer);
 if (menuSeite && !$('#modal').hidden) set(true);
 else menuPlatzTimer = setTimeout(() => { if ($('#modal').hidden || !menuSeite) set(false); }, menuSeite ? 200 : 0);
}
