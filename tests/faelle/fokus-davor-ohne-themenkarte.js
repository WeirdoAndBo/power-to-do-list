// „Muss dafür etwas vorher passieren?“ im Fokus: Das Eingetragene kommt davor in die Kette auf derselben Karte, genau wie
// „+ To-Do davor“ im Tagesplan. Die Karte bekommt davon keinen Kopf. „Schritt x von y“ zählt beide mit.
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
// To-Dos einer Karte von oben nach unten, mit dem, worauf sie warten: „Text<Text davor“
const fokusKartenKette = cardId => {
 const tasks = saved().tasks;
 return Object.values(tasks).filter(t => t.in === cardId).sort((a, b) => a.ord - b.ord)
  .map(t => t.t + (t.needs.length ? '<' + t.needs.map(id => tasks[id].t).join('+') : '')).join();
};
// Tagesplan: je Karte die To-Dos, die darauf zu sehen sind (Wartendes ist eingeklappt)
const fokusPlanKarten = () => $$('#daylist > .card').map(el => [...el.querySelectorAll('.titem')].map(item => item.dataset.id).join('+'));
test('Fokus davor: Neues To-Do steht auf derselben Karte in der Kette', async () => {
 await fokusAn('s');
 const karten = () => Object.values(saved().tasks).filter(t => t.kind === 'card').length;
 const vorher = karten();
 await fokusEintrag('Schreibtisch aufräumen');
 expect(karten() === vorher, 'Es ist eine eigene Karte entstanden');
 expect(fokusKartenKette('FS') === 'Schreibtisch aufräumen,Steuer abschicken<Schreibtisch aufräumen', 'Kette auf der Karte stimmt nicht: ' + fokusKartenKette('FS'));
 expect(!saved().tasks.FS.theme && !saved().tasks.FS.t, 'Die Karte hat einen Kopf bekommen');
 expect(fokusTitel() === 'Schreibtisch aufräumen' && fokusSchritt() === 'Schritt 1 von 2' && !$('#fokus .fkthema'), 'Neues To-Do steht nicht als Schritt 1 von 2 im Fokus: ' + fokusSchritt());
 // Noch etwas davor
 await fokusEintrag('Müllbeutel holen');
 expect(fokusTitel() === 'Müllbeutel holen' && fokusSchritt() === 'Schritt 1 von 3', 'Drei Schritte zählen falsch: ' + fokusSchritt());
 await click('#fokus [data-fk="kette"]');
 expect($$('#fokus .fkglieder li').map(li => li.textContent).join() === 'Müllbeutel holen,Schreibtisch aufräumen,Steuer abschicken', 'Schritte stehen in falscher Reihenfolge');
 // Im Tagesplan eine Karte an der bisherigen Stelle, oben das Startklare
 const plan = fokusPlanKarten();
 expect(plan.length === 3 && plan[2].split('+')[0] === nachText('Müllbeutel holen').id, 'Im Tagesplan steht es nicht auf der Karte an deren Platz: ' + plan);
 await fokusHaken();
 expect(fokusTitel() === 'Schreibtisch aufräumen' && fokusSchritt() === 'Schritt 2 von 3', 'Nach Schritt 1 kommt nicht Schritt 2: ' + fokusTitel() + ', ' + fokusSchritt());
 await fokusHaken();
 expect(fokusTitel() === 'Steuer abschicken' && fokusSchritt() === 'Schritt 3 von 3', 'Zum Schluss kommt nicht das eigentliche To-Do: ' + fokusTitel() + ', ' + fokusSchritt());
 // Danach fällt noch etwas ein: kommt nach dem Erledigten, direkt vor das To-Do
 await fokusEintrag('Brille suchen');
 expect(fokusSchritt() === 'Schritt 3 von 4', 'Später Eingetragenes zählt falsch: ' + fokusSchritt());
 await click('#fokus [data-fk="undo"]');
 expect(fokusTitel() === 'Steuer abschicken' && !nachText('Brille suchen') && fokusSchritt() === 'Schritt 3 von 3', 'Rückgängig nimmt das To-Do davor nicht zurück');
 await freshApp();
});
test('Fokus davor: Ergebnis ist dasselbe wie „+ To-Do davor“ im Tagesplan', async () => {
 const stand = () => {
  const neu = nachText('Reisedaten klären');
  const u = saved().tasks.u;
  return JSON.stringify([fokusKartenKette('FU'), neu.today, neu.todayBy, neu.todayDay, neu.todayOrder, u.today, u.todayOrder, fokusPlanKarten().map(x => x.replaceAll(neu.id, 'neu'))]);
 };
 localStorage.setItem(KEY, JSON.stringify(fokusData()));
 await loadApp();
 await plusLinien('#daylist .titem[data-id="u"] .t');
 await click('.eline.ebefore');
 $('.tinsrow .tinput').value = 'Reisedaten klären';
 await pressKey($('.tinsrow .tinput'), 'Enter');
 await pressKey($('.tinsrow .tinput'), 'Escape');
 await loadApp();
 const tagesplan = stand();
 await fokusAn('u');
 await fokusEintrag('Reisedaten klären');
 await loadApp();
 expect(stand() === tagesplan, `Fokus ${stand()} statt Tagesplan ${tagesplan}`);
 await freshApp();
});
test('Fokus davor: To-Do auf einer Themenkarte, auch mitten in der Kette', async () => {
 await fokusAn('f1');
 await fokusEintrag('Kaffee kochen');
 expect(fokusKartenKette('FW') === 'Kaffee kochen,Texte schreiben<Kaffee kochen,Bilder aussuchen<Texte schreiben', 'Kette der Themenkarte stimmt nicht: ' + fokusKartenKette('FW'));
 expect(fokusSchritt() === 'Schritt 1 von 3' && $('#fokus .fkthema')?.textContent === 'Website neu', 'Kette oder Thema fehlt im Fokus: ' + fokusSchritt());
 await fokusHaken();
 expect(fokusTitel() === 'Texte schreiben' && fokusSchritt() === 'Schritt 2 von 3', 'Danach kommt nicht das eigentliche To-Do: ' + fokusTitel() + ', ' + fokusSchritt());
 await fokusHaken();
 await fokusEintrag('Kamera laden');
 expect(fokusKartenKette('FW').endsWith('Kamera laden<Texte schreiben,Bilder aussuchen<Kamera laden'), 'Mitten in der Kette falsch eingefügt: ' + fokusKartenKette('FW'));
 // Themenkarte als Päckchen im Tagesplan: kommt mit ins Päckchen
 await fokusAn('t1', d => ['FT', 't1', 't2', 't3'].forEach(id => Object.assign(d.tasks[id], { today: true, todayOrder: 4, ...(id === 'FT' ? {} : { todayBy: 'FT' }) })));
 await fokusEintrag('Kaffee kochen');
 const neu = nachText('Kaffee kochen');
 expect(neu.in === 'FT' && neu.today && neu.todayBy === 'FT' && $(`#daylist > .pack[data-id="FT"] .titem[data-id="${neu.id}"]`), 'Steht nicht im Päckchen der Themenkarte');
 await freshApp();
});
test('Fokus davor: To-Do, das nicht im Tagesplan steht', async () => {
 await fokusAn('t1');
 await fokusEintrag('Kaffee kochen');
 const neu = nachText('Kaffee kochen');
 expect(neu.in === 'FT' && !neu.today && saved().tasks.t1.needs.includes(neu.id), 'Hängt nicht davor oder ist ungefragt eingeplant');
 await freshApp();
});
// Bestehende Einträge mit dem Feld vor stehen auf einer eigenen Karte und zählen weiter als Schritt davor
test('Fokus davor: Bestehendes auf eigener Karte zählt weiter als Schritt', async () => {
 await fokusAn('u', d => { d.tasks.s.vor = 'u'; });
 expect(fokusSchritt() === 'Schritt 2 von 2', 'Zählt nicht als Schritt davor: ' + fokusSchritt());
 await fokusAn('u', d => Object.assign(d.tasks.s, { vor: 'u', done: true, doneAt: Date.now() - 2 * 864e5 }));
 expect(!fokusSchritt(), 'Erledigtes von früher zählt noch als Schritt: ' + fokusSchritt());
 await freshApp();
});
