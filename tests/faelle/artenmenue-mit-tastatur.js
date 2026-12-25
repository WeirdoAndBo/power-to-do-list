// Handy mit offener Tastatur (nachgestellt über visualViewport): Das Menü am „+“ steht ganz im sichtbaren Teil über
// dem „+“, nicht hinter der Tastatur. Das „+“ bleibt frei, damit man es damit wieder schließen kann.
test('Menü am „+“ öffnet sich nicht hinter der Handytastatur', async () => {
 const height = frame.style.height;
 try {
  frame.style.width = '390px';
  for (const [page, keyboard] of [[780, 300], [664, 300], [640, 320]]) {
   frame.style.height = page + 'px';
   await sleep(200);
   await freshApp();
   $('#qin').focus();
   const view = win.visualViewport;
   Object.defineProperty(view, 'height', { configurable: true, get: () => win.innerHeight - keyboard });
   view.dispatchEvent(new win.Event('resize'));
   await sleep(60);
   await click('.qadd');
   const inView = what => {
    const menu = $('.kindmenu')?.getBoundingClientRect();
    expect(menu, `${page}/${keyboard}, ${what}: Menü ist nicht offen`);
    expect(menu.height >= 120 && menu.top >= 0 && menu.bottom <= $('.qadd').getBoundingClientRect().top, `${page}/${keyboard}, ${what}: Menü steht bei ${Math.round(menu.top)} bis ${Math.round(menu.bottom)}, sichtbar bis ${view.height}`);
   };
   inView('geöffnet');
   await click('.kindmenu [data-act="kindrep"]');
   await click('.kindmenu [data-act="kindmode"][data-v="weekly"]');
   inView('mit Wochentagen');
  }
 } finally {
  frame.style.width = '';
  frame.style.height = height;
  await sleep(200);
  await freshApp();
 }
});
