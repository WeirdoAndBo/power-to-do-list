// Einstellungs-Overlays: Die gewählte Option ist nicht farbig hinterlegt, sie zeigt sich nur am Kreis hinten
// an der Zeile. Gilt hell und dunkel, für die runden Auswahlzeilen (.srow) und das Menü „Art“ im Overlay.
test('Einstellungs-Overlays: gewählte Option ohne Hinterlegung, nur Kreis hinten', async () => {
 const own = localStorage.getItem('powerliste-theme');
 const bgOf = el => win.getComputedStyle(el).backgroundColor;
 const shadowOf = el => win.getComputedStyle(el).boxShadow;
 try {
  for (const theme of ['light', 'dark']) {
   localStorage.setItem('powerliste-theme', theme);
   await loadApp();
   await zeige(false);
   win.eval("itemOverlay('b', 'rep')");
   await sleep(80);
   const rows = $$('#modal .hset .srow');
   expect(rows.length > 1, 'Keine Auswahlzeilen im Overlay');
   const on = rows.find(r => r.querySelector('input:checked'));
   const off = rows.find(r => !r.querySelector('input:checked'));
   expect(on && off, 'Keine gewählte und keine freie Zeile gefunden');
   expect(bgOf(on) === bgOf(off), `${theme}: gewählte Zeile ist hinterlegt (${bgOf(on)} statt ${bgOf(off)})`);
   expect(shadowOf(on) === shadowOf(off), `${theme}: gewählte Zeile hat einen Schatten`);
   const ring = win.getComputedStyle(on.querySelector('i')).borderTopWidth;
   expect(ring === '7px', `${theme}: Kreis hinten zeigt die Auswahl nicht (${ring})`);
   // Menü „Art“ oben im Overlay: auch dort nur der Kreis hinten
   await click('#modal [data-ov="kindmenu"]');
   const sel = $('#modal .ovkmenu [aria-selected=true]');
   const other = $('#modal .ovkmenu [aria-selected=false]');
   expect(sel && other, 'Menü „Art“ ohne Auswahl');
   expect(bgOf(sel) === bgOf(other), `${theme}: gewählte Art ist hinterlegt`);
   expect(sel.querySelector('.kmark') && win.getComputedStyle(sel.querySelector('.kmark')).borderTopWidth === '5px', `${theme}: gewählte Art ohne Kreis hinten`);
   await click('#modal [data-ov="kindmenu"]');
   await ovCancel();
  }
 } finally {
  if (own === null) localStorage.removeItem('powerliste-theme'); else localStorage.setItem('powerliste-theme', own);
  await freshApp();
 }
});
