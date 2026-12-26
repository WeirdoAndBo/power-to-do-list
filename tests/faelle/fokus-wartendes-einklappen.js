// Themenkarte im Fokusmodus: Was noch nicht startklar ist, ist erst eingeklappt und lässt sich am
// Startklaren davor aufklappen (fokusFolgeOffen, nur im Fokus).
test('Fokusmodus: Wartende To-Dos einer Themenkarte sind erst eingeklappt', async () => {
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
 expect(zeilen() === 't1,t2', 'Am Anfang steht nicht nur Startklares da: ' + zeilen());
 expect($$('#fokus [data-fk="folge"]').length === 1 && pfeil('t1').textContent.trim() === '2', 'Es gibt nicht genau einen Pfeil mit der Anzahl 2');
 expect(pfeil('t1').getAttribute('aria-expanded') === 'false' && !$('#fokus .fkzeile.kd'), 'Kettenlinie zeigt ins Leere');
 await click(pfeil('t1'));
 expect(zeilen() === 't1,t3,t4,t2' && pfeil('t1').getAttribute('aria-expanded') === 'true', 'Wartendes klappt nicht auf: ' + zeilen());
 const schnitt = id => +win.getComputedStyle($(`#fokus .fkzeile[data-id="${id}"] .fkztext`)).fontWeight;
 expect(schnitt('t3') === schnitt('t1') - 100, 'Ausgegrautes ist nicht einen Schriftschnitt dünner');
 await click(pfeil('t1'));
 expect(zeilen() === 't1,t2', 'Wartendes klappt nicht wieder ein: ' + zeilen());
 // Eingeklappt abhaken: Das Nächste rückt nach, der Rest bleibt eingeklappt
 await click('#fokus .fkrund[data-id="t1"]');
 await sleep(900);
 expect(zeilen() === 't3,t2', 'Nach dem Abhaken rückt nicht genau das nächste To-Do nach: ' + zeilen());
 // Aufgeklappt abhaken: bleibt aufgeklappt
 await click('#fokus [data-fk="undo"]');
 await click(pfeil('t1'));
 await click('#fokus .fkrund[data-id="t1"]');
 await sleep(900);
 expect(zeilen() === 't3,t4,t2', 'Aufgeklapptes klappt beim Abhaken zu: ' + zeilen());
 // Beim nächsten Start ist es wieder eingeklappt
 await click('#fokus [data-fk="close"]');
 win.eval("startFokus('FT')");
 await sleep(400);
 expect(zeilen() === 't3,t2', 'Neuer Fokus zeigt nicht wieder nur Startklares: ' + zeilen());
 await click('#fokus [data-fk="close"]');
 await freshApp();
});
// Wartendes ganz oben auf der Karte hat nichts Startklares davor und ist trotzdem eingeklappt (am ersten Startklaren)
test('Fokusmodus: Wartendes ganz oben auf der Themenkarte ist auch eingeklappt', async () => {
 const d = fokusData();
 d.tasks.t1.ready = 'no';
 localStorage.setItem(KEY, JSON.stringify(d));
 await loadApp();
 win.eval("startFokus('FT')");
 await sleep(400);
 const zeilen = () => $$('#fokus .fkzeile').map(z => z.dataset.id).join();
 expect(zeilen() === 't2', 'Es steht nicht nur Startklares da: ' + zeilen());
 await click('#fokus [data-fk="folge"][data-id="t2"]');
 expect(zeilen() === 't1,t3,t2', 'Aufgeklappt fehlt etwas oder die Reihenfolge stimmt nicht: ' + zeilen());
 await click('#fokus [data-fk="close"]');
 // Gar nichts startklar: Das erste To-Do steht da
 win.eval("getTask('t2').ready = 'no'; startFokus('FT')");
 await sleep(400);
 expect(zeilen() === 't1', 'Ohne Startklares steht nicht das erste To-Do da: ' + zeilen());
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
