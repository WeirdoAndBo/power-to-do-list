// Fragen im Fokusmodus: Der Pfeil an der Frage unter der Notiz öffnet die Gründe, warum es gerade nicht klappt.
// Standard ist „davor“ (siehe fokusmodus.js), dazu Zeit (anderer Tag), blockiert (anderes To-Do oder Pause) und zu groß (aufteilen).
async function fokusMitFrage(id, grund, change) {
 const d = fokusData();
 if (change) change(d);
 localStorage.setItem(KEY, JSON.stringify(d));
 await loadApp();
 win.eval(`startFokus('${id}')`);
 await sleep(60);
 await fokusFrage(grund);
}
// Tag im aufgeklappten Kalender wählen (blättert, bis er zu sehen ist) und mit dem Haken bestätigen
async function fokusKalenderTag(day) {
 if (!$('#fokus .fkkalender')) await click('#fokus .fktagwahl');
 if (!$(`#fokus .fktage [data-day="${day}"]`)) await click('#fokus [data-fk="monat"][data-n="1"]');
 await click(`#fokus .fktage [data-day="${day}"]`);
 await click('#fokus [data-fk="zeitok"]');
}
async function fokusFrage(grund) {
 await click('#fokus .fkfrage');
 await click(`#fokus .fkfragen [data-id="${grund}"]`);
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
 expect($('#fokus .fkfrage').textContent.trim().startsWith('Muss dafür etwas vorher passieren? Trag es ein') && $('#fokus .fkfrage svg'), 'Standard ist nicht die bisherige Frage mit Pfeil');
 expect(!$('#fokus').textContent.includes('Klappt nicht'), '„Klappt nicht?“ steht davor');
 await click('#fokus .fkfrage');
 const zeilen = () => $$('#fokus .fkfragen button');
 expect(!$('.ctxmenu') && zeilen().length === 4 && $$('#fokus .fkfrage').length === 1, 'Es klappen nicht alle vier Fragen aus');
 const reihenfolge = zeilen().map(b => b.textContent.trim());
 expect(reihenfolge[0].startsWith('Muss dafür') && zeilen()[0].matches('.fkfrage'), 'Gewählte Frage steht nicht an ihrem Platz: ' + reihenfolge);
 const css = el => win.getComputedStyle(el);
 const frage = css($('#fokus .fkfrage')), zeile = css(zeilen()[1]);
 expect(+frage.fontWeight > +zeile.fontWeight, 'Gewählte Frage ist nicht fetter');
 expect(['fontSize', 'fontFamily', 'color', 'textAlign'].every(k => frage[k] === zeile[k]), 'Liste hat eine andere Schrift als die Frage');
 expect(zeile.backgroundColor === 'rgba(0, 0, 0, 0)' && css($('#fokus .fkfragen')).backgroundColor === 'rgba(0, 0, 0, 0)', 'Liste hat einen eigenen Hintergrund');
 expect(zeilen().every(b => /^[^?]+\?$/.test(b.textContent.trim())), 'In der Liste steht nicht nur die erste Frage in der Liste: ' + zeilen().map(b => b.textContent));
 expect($$('#fokus .fkfragen li').every((li, i) => css(li).borderTopWidth === (i ? '1px' : '0px')), 'Zwischen den Fragen fehlt eine Linie');
 expect(!$('#fokus .fkfeld'), 'Ausgeklappte Liste verdeckt die Aktion der Frage nicht');
 await click('#fokus .fkfrage');
 expect($('#fokus .fkfeld') && !zeilen().length, 'Pfeil klappt die Liste nicht wieder zu');
 await fokusFrage('gross');
 expect(!zeilen().length && $('#fokus .fkfrage').textContent.includes('Ist die Aufgabe zu groß? In welche Teilschritte'), 'Gewählte Frage steht nicht da');
 expect($('#fokus .fkfeld .fkvorne svg'), 'Vorne auf der Linie steht kein „+“');
 await click('#fokus .fkfrage');
 expect(zeilen().map(b => b.textContent.trim()).join() === reihenfolge.join() && zeilen()[3].matches('.fkfrage'), 'Reihenfolge ändert sich mit der gewählten Frage: ' + zeilen().map(b => b.textContent));
 await click('#fokus [data-fk="weiter"]');
 expect($('#fokus .fkfrage').textContent.includes('Muss dafür etwas vorher'), 'Beim nächsten To-Do steht nicht wieder die Standardfrage');
 // Themenkarte: schon aufgeteilt, darum ohne „zu groß“
 win.eval("startFokus('FT')");
 await sleep(60);
 await click('#fokus .fkfrage');
 expect(zeilen().length === 3 && !$('#fokus .fkfragen [data-id="gross"]'), 'Themenkarte bietet „zu groß“ an');
 await freshApp();
});
test('Fokusmodus: „Nicht genug Zeit“ plant auf einen anderen Tag', async () => {
 await fokusMitFrage('f1', 'zeit');
 const day = fokusTag(5);
 expect($('#fokus .fkfeld .fkvorne svg') && !$('#fokus .fkkalender'), 'Kalendersymbol fehlt auf der Linie oder der Kalender ist schon offen');
 await click('#fokus .fktagwahl');
 const symbol = $('#fokus .fktagwahl .fkvorne').getBoundingClientRect(), linie = $('#fokus .fktagwahl').getBoundingClientRect(), kalender = $('#fokus .fkkalender').getBoundingClientRect();
 expect(kalender.left >= symbol.right && Math.abs(kalender.top - symbol.top) <= 12 && kalender.bottom > linie.bottom && kalender.right <= linie.right + 1, 'Kalender steht nicht rechts neben dem Symbol über der Linie');
 expect($$('#fokus .fkkalender .fkandere button').map(b => b.dataset.day).join() === fokusTag(1), 'Morgen steht nicht oben im Kalender');
 expect($$('#fokus .fktage button:not(:disabled)').every(b => b.dataset.day > win.eval('todayKey()')), 'Vergangene Tage lassen sich wählen');
 expect(!$('#fokus [data-fk="zeitok"]'), 'Haken ist schon ohne gewählten Tag da');
 // Der gewählte Tag steht erst auf der Linie, geplant wird mit dem Haken
 await click('#fokus .fkkalender .fkandere button');
 expect($('#fokus .fktagwahl').textContent.startsWith('Morgen,') && !$('#fokus .fkkalender'), 'Gewählter Tag steht nicht auf der Linie');
 const haken = $('#fokus [data-fk="zeitok"]').getBoundingClientRect(), feld = $('#fokus .fkfeld').getBoundingClientRect();
 expect(haken.width && Math.abs(haken.right - feld.right) < 1 && haken.bottom < feld.bottom, 'Haken steht nicht rechts auf der Linie');
 expect(win.eval("getTask('f1').today && !getTask('f1').due") && fokusTitel() === 'Texte schreiben', 'To-Do ist schon vor dem Bestätigen verplant');
 await fokusKalenderTag(day);
 let t = saved().tasks;
 expect(!t.f1.today && t.f1.due === day, 'To-Do steht noch heute oder hat kein Datum');
 expect(t.f1.in === 'FW' && t.f2.needs.includes('f1'), 'Verschobenes To-Do ist aus seiner Kette gefallen');
 expect(fokusTitel() === 'Unterkunft buchen', 'Danach kommt nicht das nächste To-Do: ' + fokusTitel());
 await click('#fokus [data-fk="undo"]');
 t = saved().tasks;
 expect(t.f1.today && !t.f1.due && fokusTitel() === 'Texte schreiben', 'Rückgängig holt das To-Do nicht auf heute zurück');
 // Vorschlag „Morgen“, der Tag liegt im Zeitraum des Tagesplans
 await fokusMitFrage('u', 'zeit', d => { d.planDays = '3'; });
 await fokusKalenderTag(fokusTag(1));
 t = saved().tasks;
 expect(t.u.today && t.u.todayDay === fokusTag(1) && t.u.due === fokusTag(1), '„Morgen“ timt das To-Do nicht oder es fehlt im Tagesplan');
 // Wiederholtes behält seine Wiederholung
 await fokusMitFrage('s', 'zeit', d => {
  const key = win.eval('todayKey()');
  d.tasks.s.rep = { days: [win.eval('weekdayOfKey(todayKey())')], from: key, end: 'never' };
  d.tasks.s.repAuto = key;
 });
 await fokusKalenderTag(fokusTag(1));
 t = saved().tasks;
 expect(t.s.rep && !t.s.due && !t.s.today && t.s.repExtra.includes(fokusTag(1)), 'Wiederholtes To-Do falsch verschoben');
 // Ganze Themenkarte
 await fokusMitFrage('FW', 'zeit');
 await fokusKalenderTag(day);
 t = saved().tasks;
 expect(t.FW.due === day && !t.f1.today && !t.f2.today, 'Themenkarte geht nicht als Ganzes auf den anderen Tag');
 await freshApp();
});
test('Fokusmodus: „Nicht genug Zeit“ bietet spätere Abschnitte von heute an', async () => {
 const abschnitte = d => {
  const day = win.eval('todayKey()');
  d.dayHeads = [{ id: 'h0', t: 'Morgens', day, order: 0 }, { id: 'hp', t: '', pause: true, day, order: 3.5 }, { id: 'h1', t: 'Mittags', day, order: 4 }, { id: 'h2', t: 'Abends', day, order: 6 }];
 };
 await fokusMitFrage('f1', 'zeit', abschnitte);
 await click('#fokus .fktagwahl');
 const zeilen = $$('#fokus .fkkalender .fkandere button').map(b => b.textContent);
 expect(zeilen.length === 3 && zeilen[0] === 'Heute: Mittags' && zeilen[1] === 'Heute: Abends' && zeilen[2].startsWith('Morgen,'), 'Spätere Abschnitte und morgen fehlen: ' + zeilen);
 await click('#fokus [data-fk="abschnitt"][data-id="h2"]');
 expect($('#fokus .fktagwahl').textContent === 'Heute: Abends' && fokusTitel() === 'Texte schreiben', 'Gewählter Abschnitt steht nicht zum Bestätigen auf der Linie');
 await click('#fokus [data-fk="zeitok"]');
 const t = saved().tasks;
 expect(t.f1.today && t.f1.todayOrder > 6 && t.f2.todayOrder >= t.f1.todayOrder && !t.f1.due, 'To-Do steht nicht mit seiner Kette unter dem Abschnitt');
 expect(fokusTitel() === 'Unterkunft buchen', 'Danach kommt nicht das nächste To-Do: ' + fokusTitel());
 await click('#fokus [data-fk="close"]');
 const plan = $$('#daylist .dhead, #daylist .card').map(e => e.dataset.id);
 expect(plan.indexOf('f1') > plan.indexOf('h2') && plan.indexOf('u') < plan.indexOf('h1'), 'Tagesplan zeigt das To-Do nicht unter „Abends“: ' + plan);
 await freshApp();
});
test('Fokusmodus: „Ich bin blockiert“ zeigt die To-Dos von heute und eine Pause', async () => {
 await fokusMitFrage('f1', 'leicht');
 const liste = $$('#fokus .fkkarten li>button');
 expect(win.getComputedStyle(liste[0]).borderRadius === '16px' && win.getComputedStyle(liste[0]).backgroundColor !== 'rgba(0, 0, 0, 0)', 'To-Dos stehen nicht in Kartenform da');
 expect(liste.map(b => b.textContent.trim()).join() === 'Unterkunft buchen,Steuer abschicken,Pause machen', 'Liste zeigt nicht genau die startklaren To-Dos von heute und die Pause: ' + liste.map(b => b.textContent));
 await click('#fokus .fkkarten [data-id="s"]');
 expect(fokusTitel() === 'Steuer abschicken', 'Gewähltes To-Do kommt nicht in den Fokus');
 await click('#fokus [data-fk="undo"]');
 expect(fokusTitel() === 'Texte schreiben', 'Rückgängig führt nicht zurück');
 await click('#fokus .fkkarten [data-id="s"]');
 await click('#fokus [data-fk="done"]');
 await sleep(900);
 expect(fokusTitel() === 'Texte schreiben', 'Danach kommt nicht das blockierte To-Do: ' + fokusTitel());
 await fokusFrage('leicht');
 await click('#fokus [data-fk="pause"]');
 expect(fokusTitel() === 'Pause' && $('#fokus .fkzurueck').textContent === 'Weiter mit „Texte schreiben“', 'Pause wird nicht gezeigt');
 await click('#fokus [data-fk="pauseende"]');
 expect(fokusTitel() === 'Texte schreiben' && !saved().tasks.f1.done, 'Nach der Pause geht es nicht mit dem To-Do weiter');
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
