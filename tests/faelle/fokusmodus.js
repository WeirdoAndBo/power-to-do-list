// Fokusmodus (js/app/16-fokus.js): Start über „Los“ im Tagesplan und über das Overlay eines To-Dos, Abhaken führt
// ohne Rückfrage zum nächsten machbaren To-Do des Tagesplans, „davor“ kettet ein neues To-Do davor und nimmt es in den
// Fokus, Rückgängig, Notiz, Abschluss und Schließen.
function fokusData() {
 const d = testData();
 const now = Date.now();
 const T = (id, t, x = {}) => ({ id, t, needs: [], soft: [], done: false, doneAt: null, goal: false, cat: null, area: null, prio: 0, created: now, ...x });
 const C = (id, t, prio) => ({ id, kind: 'card', t, needs: [], soft: [], done: false, doneAt: null, goal: false, cat: d.cats[0].id, area: d.cats[0].subs[1]?.id || null, backlog: false, prio, created: now, theme: !!t });
 const day = o => ({ today: true, todayOrder: o });
 d.tasks = Object.fromEntries([
  C('FW', 'Website neu', 9), T('f1', 'Texte schreiben', { in: 'FW', ord: 0, ...day(1) }), T('f2', 'Bilder aussuchen', { in: 'FW', ord: 1, needs: ['f1'], ...day(5) }),
  C('FU', '', 8), T('u', 'Unterkunft buchen', { in: 'FU', ord: 0, ...day(2) }),
  C('FS', '', 7), T('s', 'Steuer abschicken', { in: 'FS', ord: 0, ...day(3) })
 ].map(t => [t.id, t]));
 d.view = 'heute';
 return d;
}
test('Fokusmodus: Los, abhaken, davor, Rückgängig, Notiz, Abschluss', async () => {
 localStorage.setItem(KEY, JSON.stringify(fokusData()));
 await loadApp();
 const los = $$('[data-act="fokuslos"]').find(b => b.offsetParent);
 expect(los, 'Kein Knopf „Los“ im Kopf des Tagesplans');
 await click(los);
 const titel = () => $('#fokus .fktitel')?.textContent;
 expect($('#fokus'), 'Fokus geht nicht auf');
 expect(titel() === 'Texte schreiben', 'Fokus startet nicht mit dem ersten machbaren To-Do: ' + titel());
 expect($('#fokus .fkthema')?.textContent === 'Website neu', 'Kartenthema fehlt unter dem Titel');
 expect($('#fokus [data-fk="kette"]')?.getAttribute('aria-expanded') === 'false' && !$('#fokus .fkglieder'), 'Kette ist nicht eingeklappt');
 await click('#fokus [data-fk="kette"]');
 expect($$('#fokus .fkglieder li').length === 2, 'Aufgeklappte Kette zeigt nicht beide Glieder');
 expect($('#fokus [data-fk="undo"]').disabled, 'Rückgängig ist vor der ersten Aktion schon aktiv');
 // Notiz
 await type('#fokus .fknotiz', 'Erst grob');
 await sleep(650);
 expect(saved().tasks.f1.note === 'Erst grob', 'Notiz wird nicht gespeichert');
 // Abhaken: freigeschaltetes Kettenglied rückt auf die Stelle und kommt als Nächstes
 await click('#fokus [data-fk="done"]');
 await sleep(900);
 expect(saved().tasks.f1.done, 'Abhaken im Fokus hat nicht abgehakt');
 expect(titel() === 'Bilder aussuchen', 'Nach dem Abhaken kommt nicht das freigeschaltete Kettenglied: ' + titel());
 expect(!modalOpen(), 'Nach dem Abhaken erscheint eine Rückfrage');
 // Rückgängig
 await click('#fokus [data-fk="undo"]');
 expect(!saved().tasks.f1.done && titel() === 'Texte schreiben', 'Rückgängig holt das abgehakte To-Do nicht zurück');
 // Davor
 await click('#fokus [data-fk="done"]');
 await sleep(900);
 await type('#fokus .fkdavorin', 'Fotos sichten');
 await pressKey($('#fokus .fkdavorin'), 'Enter');
 const neu = Object.values(saved().tasks).find(t => t.t === 'Fotos sichten');
 expect(neu && saved().tasks.f2.needs.includes(neu.id), '„davor“ hängt das neue To-Do nicht vor das aktuelle in die Kette');
 expect(neu.today && titel() === 'Fotos sichten', 'Das neue To-Do steht nicht im Tagesplan und im Fokus');
 // Bis zum Ende abhaken
 for (let i = 0; i < 6 && $('#fokus [data-fk="done"]'); i++) { await click('#fokus [data-fk="done"]'); await sleep(900); }
 expect($('#fokus .fkende'), 'Kein Abschluss, wenn nichts mehr machbar ist');
 await click('#fokus [data-fk="close"]');
 expect(!$('#fokus') && !doc.body.classList.contains('fokus-on'), 'Fokus lässt sich nicht schließen');
 await freshApp();
});
test('Fokusmodus: „Fokus starten“ im Overlay eines To-Dos und Escape', async () => {
 localStorage.setItem(KEY, JSON.stringify(fokusData()));
 await loadApp();
 win.eval("itemOverlay('s')");
 await sleep(150);
 expect($('#modal .ovfokus'), 'Kein „Fokus starten“ im Overlay');
 await click('#modal .ovfokus');
 await sleep(150);
 expect(!modalOpen() && $('#fokus .fktitel')?.textContent === 'Steuer abschicken', 'Overlay startet den Fokus nicht mit diesem To-Do');
 await pressKey(doc.body, 'Escape');
 expect(!$('#fokus'), 'Escape schließt den Fokus nicht');
 await freshApp();
});
