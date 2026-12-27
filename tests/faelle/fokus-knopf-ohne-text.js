// „Fokus starten“ im Overlay (js/app/11-overlay.js) ist nur der runde Play-Knopf ohne Text, so groß wie im Tagesplan.
test('Fokus starten im Overlay: nur das Symbol, wie im Tagesplan', async () => {
 await freshApp();
 win.eval("setToday('b', true); save(); setView('heute')");
 await sleep(150);
 const plan = $('#daylist .fkplay[data-id="b"]').getBoundingClientRect();
 win.eval("itemOverlay('b')");
 await sleep(400);
 const knopf = $('#modal .ovfokus');
 expect(knopf && !knopf.textContent.trim() && knopf.querySelector('svg'), 'Der Knopf zeigt nicht nur das Symbol');
 expect(knopf.getAttribute('aria-label') === 'Fokus starten', 'Dem Knopf fehlt der Name für Screenreader');
 expect(Math.round(plan.width) === knopf.offsetWidth && Math.round(plan.height) === knopf.offsetHeight, `Andere Größe als im Tagesplan: ${knopf.offsetWidth}×${knopf.offsetHeight}`);
 await freshApp();
});
