// Fragen im Fokusmodus: Der Pfeil an der Frage unter der Notiz öffnet die Gründe, warum es gerade nicht klappt.
// Standard ist „davor“ (siehe fokusmodus.js), dazu Zeit (anderer Tag), blockiert (etwas Leichtes) und zu groß (aufteilen).
async function fokusMitFrage(id, grund, change) {
 const d = fokusData();
 if (change) change(d);
 localStorage.setItem(KEY, JSON.stringify(d));
 await loadApp();
 win.eval(`startFokus('${id}')`);
 await sleep(60);
 await fokusFrage(grund);
}
async function fokusFrage(grund) {
 await click('#fokus .fkfrage');
 await click(`.ctxmenu [data-act="fkgrund"][data-id="${grund}"]`);
}
const fokusTitel = () => $('#fokus .fktitel')?.textContent;
const fokusTag = n => win.eval(`addDaysToKey(todayKey(), ${n})`);
const nachText = t => Object.values(saved().tasks).find(x => x.t === t);
async function fokusEintrag(text) {
 await type('#fokus .fkdavorin', text);
 await pressKey($('#fokus .fkdavorin'), 'Enter');
}
test('Fokusmodus: Pfeil an der Frage öffnet die anderen Fragen', async () => {
 localStorage.setItem(KEY, JSON.stringify(fokusData()));
 await loadApp();
 win.eval("startFokus('f1')");
 await sleep(60);
 expect($('#fokus .fkfrage').textContent.trim().startsWith('Muss erst etwas anderes') && $('#fokus .fkfrage svg'), 'Standard ist nicht die bisherige Frage mit Pfeil');
 expect(!$('#fokus').textContent.includes('Klappt nicht'), '„Klappt nicht?“ steht davor');
 await click('#fokus .fkfrage');
 const menu = $('.ctxmenu');
 expect(menu && menu.querySelectorAll('button').length === 4, 'Menü zeigt nicht alle vier Fragen');
 expect(menu.querySelector('[aria-current=true]').dataset.id === 'davor', 'Aktuelle Frage ist nicht markiert');
 const r = menu.getBoundingClientRect();
 expect(r.left >= 0 && r.right <= win.innerWidth && r.top >= 0 && r.bottom <= win.innerHeight, 'Menü ragt aus dem Bild');
 await click('.ctxmenu [data-id="gross"]');
 expect(!$('.ctxmenu') && $('#fokus .fkfrage').textContent.includes('Zu groß?'), 'Gewählte Frage steht nicht da');
 await click('#fokus [data-fk="weiter"]');
 expect($('#fokus .fkfrage').textContent.includes('Muss erst'), 'Beim nächsten To-Do steht nicht wieder die Standardfrage');
 // Themenkarte: schon aufgeteilt, darum ohne „zu groß“
 win.eval("startFokus('FT')");
 await sleep(60);
 await click('#fokus .fkfrage');
 expect($$('.ctxmenu button').length === 3 && !$('.ctxmenu [data-id="gross"]'), 'Themenkarte bietet „zu groß“ an');
 await freshApp();
});
test('Fokusmodus: „Nicht genug Zeit“ plant auf einen anderen Tag', async () => {
 await fokusMitFrage('f1', 'zeit');
 const day = fokusTag(5);
 await setField('#fokus .fkdavorin', day);
 await click('#fokus .fkdavorok');
 let t = saved().tasks;
 expect(!t.f1.today && t.f1.due === day, 'To-Do steht noch heute oder hat kein Datum');
 expect(t.f1.in === 'FW' && t.f2.needs.includes('f1'), 'Verschobenes To-Do ist aus seiner Kette gefallen');
 expect(fokusTitel() === 'Unterkunft buchen', 'Danach kommt nicht das nächste To-Do: ' + fokusTitel());
 await click('#fokus [data-fk="undo"]');
 t = saved().tasks;
 expect(t.f1.today && !t.f1.due && fokusTitel() === 'Texte schreiben', 'Rückgängig holt das To-Do nicht auf heute zurück');
 // Vorschlag „Morgen“, der Tag liegt im Zeitraum des Tagesplans
 await fokusMitFrage('u', 'zeit', d => { d.planDays = '3'; });
 await click('#fokus .fkchip[data-fk="tag"]');
 t = saved().tasks;
 expect(t.u.today && t.u.todayDay === fokusTag(1) && !t.u.due, '„Morgen“ plant nicht im Tagesplan um');
 // Wiederholtes behält seine Wiederholung
 await fokusMitFrage('s', 'zeit', d => {
  const key = win.eval('todayKey()');
  d.tasks.s.rep = { days: [win.eval('weekdayOfKey(todayKey())')], from: key, end: 'never' };
  d.tasks.s.repAuto = key;
 });
 await click('#fokus .fkchip[data-fk="tag"]');
 t = saved().tasks;
 expect(t.s.rep && !t.s.due && !t.s.today && t.s.repExtra.includes(fokusTag(1)), 'Wiederholtes To-Do falsch verschoben');
 // Ganze Themenkarte
 await fokusMitFrage('FW', 'zeit');
 await setField('#fokus .fkdavorin', day);
 await click('#fokus .fkdavorok');
 t = saved().tasks;
 expect(t.FW.due === day && !t.f1.today && !t.f2.today, 'Themenkarte geht nicht als Ganzes auf den anderen Tag');
 await freshApp();
});
test('Fokusmodus: „Ich bin blockiert“ bringt erst etwas Leichtes und dann zurück', async () => {
 await fokusMitFrage('f1', 'leicht');
 expect([...$$('#fokus .fkchip')].map(b => b.textContent).join() === 'Unterkunft buchen,Steuer abschicken', 'Vorschläge aus dem Tagesplan fehlen');
 await fokusEintrag('Tee kochen');
 const neu = nachText('Tee kochen');
 expect(neu && neu.today && fokusTitel() === 'Tee kochen', 'Leichtes To-Do steht nicht im Fokus');
 expect(!saved().tasks.f1.needs.includes(neu.id) && neu.in !== 'FW', 'Leichtes To-Do hängt in der Kette');
 expect(saved().tasks[neu.in].cat === saved().tasks.FW.cat, 'Leichtes To-Do liegt in einem anderen Bereich');
 await click('#fokus [data-fk="done"]');
 await sleep(900);
 expect(fokusTitel() === 'Texte schreiben', 'Danach kommt nicht das blockierte To-Do: ' + fokusTitel());
 await fokusFrage('leicht');
 await click('#fokus .fkchip[data-id="s"]');
 expect(fokusTitel() === 'Steuer abschicken', 'Vorschlag kommt nicht in den Fokus');
 await click('#fokus [data-fk="undo"]');
 expect(fokusTitel() === 'Texte schreiben', 'Rückgängig führt nicht zurück');
 await freshApp();
});
test('Fokusmodus: „Zu groß“ macht eine Themenkarte mit kleineren To-Dos', async () => {
 await fokusMitFrage('f1', 'gross');
 await fokusEintrag('Startseite');
 expect(fokusTitel() === 'Texte schreiben' && $('#fokus .fkkarte'), 'Aus dem To-Do wird keine Themenkarte im Fokus');
 expect(doc.activeElement.matches('.fkdavorin') && !doc.activeElement.value, 'Feld ist nicht bereit für das nächste kleine To-Do');
 await fokusEintrag('Über mich');
 const karte = Object.values(saved().tasks).find(t => t.kind === 'card' && t.t === 'Texte schreiben');
 const teile = Object.values(saved().tasks).filter(t => t.in === karte.id).sort((a, b) => a.ord - b.ord);
 expect(teile.map(t => t.t).join() === 'Startseite,Über mich', 'Kleinere To-Dos fehlen: ' + teile.map(t => t.t));
 expect(teile.every(t => t.today && !t.needs.length), 'Kleinere To-Dos sind nicht für heute geplant oder nicht startklar');
 expect(teile.every(t => saved().tasks.f2.needs.includes(t.id)), 'Was danach kommt, wartet nicht auf die kleineren To-Dos');
 await click('#fokus [data-fk="undo"]');
 await click('#fokus [data-fk="undo"]');
 expect(saved().tasks.f1 && !nachText('Startseite') && fokusTitel() === 'Texte schreiben' && !$('#fokus .fkkarte'), 'Rückgängig stellt das große To-Do nicht wieder her');
 // Punkte einer Liste werden mit zu To-Dos
 await fokusMitFrage('t2', 'gross');
 await fokusEintrag('Kleidung');
 const pack = Object.values(saved().tasks).find(t => t.kind === 'card' && t.t === 'Einpacken');
 expect(Object.values(saved().tasks).filter(t => t.in === pack.id && !t.done).map(t => t.t).sort().join() === 'Bücher,Kleidung', 'Offene Listenpunkte fehlen auf der Themenkarte');
 await freshApp();
});
