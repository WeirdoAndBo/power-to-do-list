// „Muss dafür etwas vorher passieren?“ im Fokus: Das Eingetragene gilt nur für den Moment. Es bekommt eine eigene Karte
// ohne Kopf direkt davor, das To-Do im Fokus bleibt unverändert. „Schritt x von y“ zählt beide mit.
const fokusSchritt = () => $('#fokus .fkketteknopf span')?.textContent;
const fokusHaken = async () => { await click('#fokus [data-fk="done"]'); await sleep(900); };
// „davor“ ist die Standardfrage und steht nach dem Start schon da
async function fokusAn(id, change) {
 const d = fokusData();
 if (change) change(d);
 localStorage.setItem(KEY, JSON.stringify(d));
 await loadApp();
 win.eval(`startFokus('${id}')`);
 await sleep(60);
}
const planReihe = () => $$('#daylist > .card').map(el => el.dataset.id);
test('Fokus davor: Einzel-To-Do bleibt eine normale Karte, keine Themenkarte', async () => {
 await fokusAn('s', d => { d.tasks.s.created -= 1000; });
 const vorher = saved().tasks;
 await fokusEintrag('Schreibtisch aufräumen');
 let neu = nachText('Schreibtisch aufräumen');
 const karte = saved().tasks[neu.in];
 expect(neu.in !== 'FS' && !karte.theme && !karte.t, 'Das neue To-Do steht nicht auf einer eigenen Karte ohne Kopf');
 expect(karte.cat === vorher.FS.cat && karte.area === vorher.FS.area, 'Eigene Karte liegt nicht am selben Ort');
 expect(!saved().tasks.FS.theme && JSON.stringify(saved().tasks.s) === JSON.stringify(vorher.s), 'Das To-Do im Fokus hat sich verändert');
 expect(fokusTitel() === 'Schreibtisch aufräumen' && fokusSchritt() === 'Schritt 1 von 2' && !$('#fokus .fkthema'), 'Neues To-Do steht nicht als Schritt 1 von 2 im Fokus: ' + fokusSchritt());
 // Noch etwas davor
 await fokusEintrag('Müllbeutel holen');
 expect(fokusTitel() === 'Müllbeutel holen' && fokusSchritt() === 'Schritt 1 von 3', 'Drei Schritte zählen falsch: ' + fokusSchritt());
 await click('#fokus [data-fk="kette"]');
 expect($$('#fokus .fkglieder li').map(li => li.textContent).join() === 'Müllbeutel holen,Schreibtisch aufräumen,Steuer abschicken', 'Schritte stehen in falscher Reihenfolge');
 const reihe = planReihe();
 expect(reihe.join() === ['f1', 'u', nachText('Müllbeutel holen').id, neu.id, 's'].join(), 'Im Tagesplan stehen die To-Dos nicht direkt davor: ' + reihe);
 await fokusHaken();
 expect(fokusTitel() === 'Schreibtisch aufräumen' && fokusSchritt() === 'Schritt 2 von 3', 'Nach Schritt 1 kommt nicht Schritt 2: ' + fokusTitel() + ', ' + fokusSchritt());
 await fokusHaken();
 expect(fokusTitel() === 'Steuer abschicken' && fokusSchritt() === 'Schritt 3 von 3', 'Zum Schluss kommt nicht das eigentliche To-Do: ' + fokusTitel() + ', ' + fokusSchritt());
 // Danach fällt noch etwas ein: kommt nach dem Erledigten, direkt vor das To-Do
 await fokusEintrag('Brille suchen');
 expect(fokusSchritt() === 'Schritt 3 von 4', 'Später Eingetragenes zählt falsch: ' + fokusSchritt());
 await click('#fokus [data-fk="undo"]');
 expect(fokusTitel() === 'Steuer abschicken' && !nachText('Brille suchen') && fokusSchritt() === 'Schritt 3 von 3', 'Rückgängig nimmt das To-Do davor nicht zurück');
 // Am nächsten Tag zählt das Erledigte nicht mehr
 const d = saved();
 Object.values(d.tasks).forEach(t => { if (t.vor) t.doneAt -= 2 * 864e5; });
 localStorage.setItem(KEY, JSON.stringify(d));
 await loadApp();
 win.eval("startFokus('s')");
 await sleep(60);
 expect(!fokusSchritt(), 'Erledigtes von früher zählt noch als Schritt: ' + fokusSchritt());
 await freshApp();
});
test('Fokus davor: To-Do auf einer Themenkarte, die Karte bleibt unverändert', async () => {
 await fokusAn('f1');
 await fokusEintrag('Kaffee kochen');
 const neu = nachText('Kaffee kochen');
 expect(neu.in !== 'FW' && Object.values(saved().tasks).filter(t => t.in === 'FW').length === 2, 'Das neue To-Do liegt auf der Themenkarte');
 expect(fokusSchritt() === 'Schritt 1 von 3', 'Kette der Themenkarte zählt nicht mit: ' + fokusSchritt());
 await fokusHaken();
 expect(fokusTitel() === 'Texte schreiben' && fokusSchritt() === 'Schritt 2 von 3', 'Danach kommt nicht das eigentliche To-Do: ' + fokusTitel() + ', ' + fokusSchritt());
 await fokusHaken();
 expect(fokusTitel() === 'Bilder aussuchen' && fokusSchritt() === 'Schritt 3 von 3', 'Danach geht es nicht in der Kette weiter: ' + fokusTitel() + ', ' + fokusSchritt());
 // Themenkarte als Päckchen im Tagesplan: vor das ganze Päckchen
 await fokusAn('t1', d => ['FT', 't1', 't2', 't3'].forEach(id => Object.assign(d.tasks[id], { today: true, todayOrder: 4, ...(id === 'FT' ? {} : { todayBy: 'FT' }) })));
 await fokusEintrag('Kaffee kochen');
 const reihe = planReihe();
 expect(reihe[reihe.indexOf('FT') - 1] === nachText('Kaffee kochen').id, 'Steht nicht direkt vor dem Päckchen: ' + reihe);
 await freshApp();
});
