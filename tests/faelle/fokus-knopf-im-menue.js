// Play-Knopf im Overlay (js/app/11-overlay.js): Symbol und das Wort „Fokus“, beides in der Höhe mittig im Knopf.
test('Fokus-Knopf im Overlay: Symbol mit „Fokus“, mittig ausgerichtet', async () => {
 await freshApp();
 win.eval("itemOverlay('b')");
 await sleep(400);
 const knopf = $('#modal .ovfokus');
 expect(knopf?.textContent.trim() === 'Fokus' && knopf.querySelector('svg'), 'Der Knopf zeigt nicht Symbol und „Fokus“');
 expect(knopf.getAttribute('aria-label') === 'Fokus starten', 'Dem Knopf fehlt der Name für Screenreader');
 const mitte = el => { const r = el.getBoundingClientRect(); return r.top + r.height / 2; };
 for (const teil of [knopf.querySelector('svg'), knopf.querySelector('span')])
  expect(Math.abs(mitte(teil) - mitte(knopf)) <= 0.6, `${teil.tagName} sitzt nicht mittig: ${mitte(teil) - mitte(knopf)}px daneben`);
 await freshApp();
});
