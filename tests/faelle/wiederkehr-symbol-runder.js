test('Wiederkehr-Symbol: Pfeile fast zum Kreis geschlossen, mit kleiner Lücke', async () => {
 await freshApp();
 await zeige(false);
 await todoActionsOf('g8');
 await ovSec('rep');
 const every = $('#modal input[name=every][value=daily]');
 every.checked = true;
 every.dispatchEvent(new Event('change', { bubbles: true }));
 await sleep(60);
 await ovOk();
 const path = $('.titem[data-id="g8"] .check.rep .rarrows');
 expect(path, 'Pfeile am Abhak-Kreis fehlen');
 // Pfad: Anfang und Spitze des oberen Bogens, dann der Anfang des unteren
 const arcs = [...path.getAttribute('d').matchAll(/M([\d.]+) ([\d.]+)A[\d.]+ [\d.]+ 0 0 1 ([\d.]+) ([\d.]+)/g)].map(m => m.slice(1).map(Number));
 expect(arcs.length === 2, 'Symbol besteht nicht aus zwei Bögen');
 const gap = (from, to) => Math.hypot(to[0] - from[2], to[1] - from[3]) - 2;   // ohne die runden Enden (Strichstärke 2)
 [gap(arcs[0], arcs[1]), gap(arcs[1], arcs[0])].forEach(g => expect(g > 1 && g < 3.5, `Lücke zwischen den Pfeilen ist ${g.toFixed(1)} statt klein (1 bis 3,5)`));
});
