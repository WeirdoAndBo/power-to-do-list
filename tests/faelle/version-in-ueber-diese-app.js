// Über diese App: Unter dem Namen steht die laufende Version, ohne das interne „-d“, sichtbar ohne Scrollen.
test('Über diese App: zeigt die laufende Versionsnummer', async () => {
 try {
  for (const width of ['390px', '1100px']) {
   frame.style.width = width;
   await sleep(200);
   await freshApp();
   await click('[data-act="menu"]');
   await click(':is(.ctxmenu [data-act="about"],#modal [data-v="about"])');
   const line = $('#modal .about-version');
   const running = win.eval('APP_VERSION').replace(/-d$/, '');
   expect(line?.textContent === `Version ${running}`, `${width}: Version fehlt oder stimmt nicht: ${line?.textContent}`);
   const r = line.getBoundingClientRect();
   expect(r.height > 0 && r.top >= 0 && r.bottom <= win.innerHeight, `${width}: Version ist nicht ohne Scrollen zu sehen`);
   await closeModal();
  }
 } finally {
  frame.style.width = '';
  await sleep(200);
 }
});
