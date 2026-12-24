// Themenkarte im Fokusmodus: Was noch nicht startklar ist, lässt sich am Startklaren davor einklappen (fokusFolgeZu).
// Am Anfang steht alles da, und das Einklappen gilt nur im Fokus.
test('Fokusmodus: Wartende To-Dos einer Themenkarte einklappen', async () => {
 const d = fokusData();
 // t1 → t3 → t4, dazu unabhängig t2
 Object.assign(d.tasks.t3, { ord: 1 });
 Object.assign(d.tasks.t2, { ord: 3 });
 d.tasks.t4 = { ...d.tasks.t3, id: 't4', t: 'Möbel tragen', ord: 2, needs: ['t3'] };
 localStorage.setItem(KEY, JSON.stringify(d));
 await loadApp();
 win.eval("startFokus('FT')");
 await sleep(400);
 const zeilen = () => $$('#fokus .fkzeile').map(z => z.dataset.id).join();
 const pfeil = id => $(`#fokus [data-fk="folge"][data-id="${id}"]`);
 expect(zeilen() === 't1,t3,t4,t2', 'Am Anfang steht nicht alles da: ' + zeilen());
 expect($$('#fokus [data-fk="folge"]').length === 1 && pfeil('t1').textContent.trim() === '2', 'Es gibt nicht genau einen Pfeil mit der Anzahl 2');
 await click(pfeil('t1'));
 expect(zeilen() === 't1,t2' && pfeil('t1').getAttribute('aria-expanded') === 'false', 'Wartendes klappt nicht ein: ' + zeilen());
 expect(!$('#fokus .fkzeile.kd'), 'Kettenlinie zeigt ins Leere');
 await click(pfeil('t1'));
 expect(zeilen() === 't1,t3,t4,t2', 'Wartendes klappt nicht wieder auf: ' + zeilen());
 // Eingeklappt abhaken: Das Nächste rückt nach
 await click(pfeil('t1'));
 await click('#fokus .fkrund[data-id="t1"]');
 await sleep(900);
 expect(zeilen().startsWith('t3'), 'Nach dem Abhaken fehlt das nächste To-Do: ' + zeilen());
 // Beim nächsten Start ist wieder alles offen
 await click(pfeil('t3'));
 await click('#fokus [data-fk="close"]');
 win.eval("startFokus('FT')");
 await sleep(400);
 expect(zeilen() === 't3,t4,t2', 'Neuer Fokus zeigt nicht wieder alles: ' + zeilen());
 await click('#fokus [data-fk="close"]');
 await freshApp();
});
// Ein To-Do, das beim Ziehen unter einem eingeklappten landet, bleibt sichtbar
test('Fokusmodus: Ziehen in eine eingeklappte Kette klappt sie auf', async () => {
 const d = fokusData();
 Object.assign(d.tasks.t2, { ord: 2 });
 Object.assign(d.tasks.t3, { ord: 1 });
 localStorage.setItem(KEY, JSON.stringify(d));
 await loadApp();
 win.eval("startFokus('FT')");
 await sleep(400);
 await click('#fokus [data-fk="folge"][data-id="t1"]');
 const zeile = id => $(`#fokus .fkzeilen:not(.fkweg) .fkzeile[data-id="${id}"]`);
 expect(!zeile('t3'), 'Ausgangslage: Wartendes ist nicht eingeklappt');
 const b = zeile('t1').getBoundingClientRect();
 const x = b.left + b.width / 2, y = b.top + b.height * 0.8;
 await dragPath(zeile('t2').querySelector('.fkztext'), [[x, y], [x + 15, y], [x + 40, y]], 'mouse');
 await sleep(200);
 expect(saved().tasks.t2.needs.includes('t1'), 'Ziehen hängt das To-Do nicht in die Kette');
 expect(zeile('t2') && zeile('t3'), 'Das gezogene To-Do ist nach dem Loslassen nicht zu sehen');
 await click('#fokus [data-fk="close"]');
 await freshApp();
});
