// Fokusmodus (js/app/16-fokus.js): Start über den Play-Knopf im Tagesplan und über das Overlay eines To-Dos. Abhaken
// führt ohne Rückfrage erst zum nächsten Glied der Kette, dann zum obersten To-Do des Tagesplans. „davor“ setzt ein
// neues To-Do davor (Einzelheiten in fokus-davor-ohne-themenkarte.js) und nimmt es in den Fokus. Pfeil zum nächsten, Rückgängig, Notiz, Themenkarte, Listen, Abschluss.
function fokusData() {
 const d = testData();
 const now = Date.now();
 const T = (id, t, x = {}) => ({ id, t, needs: [], soft: [], done: false, doneAt: null, goal: false, cat: null, area: null, prio: 0, created: now, ...x });
 const C = (id, t, prio) => ({ id, kind: 'card', t, needs: [], soft: [], done: false, doneAt: null, goal: false, cat: d.cats[0].id, area: d.cats[0].subs[1]?.id || null, backlog: false, prio, created: now, theme: !!t });
 const day = o => ({ today: true, todayOrder: o });
 d.tasks = Object.fromEntries([
  C('FW', 'Website neu', 9), T('f1', 'Texte schreiben', { in: 'FW', ord: 0, ...day(1) }), T('f2', 'Bilder aussuchen', { in: 'FW', ord: 1, needs: ['f1'], ...day(5) }),
  C('FU', '', 8), T('u', 'Unterkunft buchen', { in: 'FU', ord: 0, ...day(2) }),
  C('FS', '', 7), T('s', 'Steuer abschicken', { in: 'FS', ord: 0, ...day(3) }),
  C('FT', 'Umzug', 6), T('t1', 'Kartons holen', { in: 'FT', ord: 0 }),
  T('t2', 'Liste: Einpacken', { in: 'FT', ord: 1, list: [{ id: 'p1', t: 'Bücher' }, { id: 'p2', t: 'Geschirr', done: true }] }),
  T('t3', 'Möbel abbauen', { in: 'FT', ord: 2, needs: ['t1'] })
 ].map(t => [t.id, t]));
 d.view = 'heute';
 d.planen = false;
 return d;
}
test('Fokusmodus: Play, abhaken, davor, Pfeil, Rückgängig, Notiz, Abschluss', async () => {
 localStorage.setItem(KEY, JSON.stringify(fokusData()));
 await loadApp();
 expect(!$('#daylist .today'), 'Ohne Planungsmodus stehen im Tagesplan Planungsschalter');
 expect($$('#daylist .fkplay').length === 3, 'Nicht jedes To-Do im Tagesplan hat einen Play-Knopf');
 await click('#daylist .fkplay[data-id="f1"]');
 const titel = () => $('#fokus .fktitel')?.textContent;
 expect($('#fokus'), 'Fokus geht nicht auf');
 expect(titel() === 'Texte schreiben', 'Fokus startet nicht mit dem gewählten To-Do: ' + titel());
 expect($('#fokus .fkthema')?.textContent === 'Website neu', 'Kartenthema fehlt unter dem Titel');
 expect($('#fokus [data-fk="kette"]')?.getAttribute('aria-expanded') === 'false' && !$('#fokus .fkglieder'), 'Kette ist nicht eingeklappt');
 await click('#fokus [data-fk="kette"]');
 expect($$('#fokus .fkglieder li').length === 2, 'Aufgeklappte Kette zeigt nicht beide Glieder');
 expect($('#fokus [data-fk="undo"]').disabled, 'Rückgängig ist vor der ersten Aktion schon aktiv');
 // Notiz
 await type('#fokus .fknotiz', 'Erst grob');
 await sleep(650);
 expect(saved().tasks.f1.note === 'Erst grob', 'Notiz wird nicht gespeichert');
 // Abhaken: das nächste Glied der Kette kommt als Nächstes, das erledigte steht abgehakt in der Kette
 await click('#fokus [data-fk="done"]');
 await sleep(900);
 expect(saved().tasks.f1.done, 'Abhaken im Fokus hat nicht abgehakt');
 expect(titel() === 'Bilder aussuchen', 'Nach dem Abhaken kommt nicht das nächste Kettenglied: ' + titel());
 expect(!modalOpen(), 'Nach dem Abhaken erscheint eine Rückfrage');
 await click('#fokus [data-fk="kette"]');
 expect($('#fokus .fkglieder li.erledigt')?.textContent === 'Texte schreiben', 'Erledigtes Kettenglied davor ist nicht abgehakt');
 // Rückgängig
 await click('#fokus [data-fk="undo"]');
 expect(!saved().tasks.f1.done && titel() === 'Texte schreiben', 'Rückgängig holt das abgehakte To-Do nicht zurück');
 // Davor
 await click('#fokus [data-fk="done"]');
 await sleep(900);
 await type('#fokus .fkdavorin', 'Fotos sichten');
 await pressKey($('#fokus .fkdavorin'), 'Enter');
 const neu = Object.values(saved().tasks).find(t => t.t === 'Fotos sichten');
 expect(neu && neu.in === 'FW' && saved().tasks.f2.needs.includes(neu.id), '„davor“ setzt das neue To-Do nicht vor das aktuelle');
 expect(neu.today && titel() === 'Fotos sichten', 'Das neue To-Do steht nicht im Tagesplan und im Fokus');
 // Pfeil: springt zum nächsten To-Do, ohne abzuhaken
 await click('#fokus [data-fk="weiter"]');
 expect(titel() !== 'Fotos sichten' && !saved().tasks[neu.id].done, 'Pfeil springt nicht zum nächsten To-Do');
 await click('#fokus [data-fk="undo"]');
 expect(titel() === 'Fotos sichten', 'Rückgängig nach dem Pfeil führt nicht zurück');
 // Abhaken: erst das nächste Glied der Kette (auch wenn oben im Tagesplan etwas anderes steht)
 await click('#fokus [data-fk="done"]');
 await sleep(900);
 expect(titel() === 'Bilder aussuchen', 'Nach dem Abhaken kommt nicht zuerst das nächste Kettenglied: ' + titel());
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
test('Fokusmodus: Themenkarte ganz, Listen ganz, Planungsmodus im Tagesplan', async () => {
 localStorage.setItem(KEY, JSON.stringify(fokusData()));
 await loadApp();
 const planen = () => $$('.mswitch.planen').find(b => b.offsetParent);
 expect(planen(), 'Kein Schalter „Planungsmodus“ im Kopf des Tagesplans');
 await click(planen());
 expect(saved().planen && $('#daylist .today'), 'Planungsmodus zeigt im Tagesplan keine Planungsschalter');
 await click(planen());
 win.eval("startFokus('FT')");
 await sleep(100);
 expect($('#fokus .fktitel')?.textContent === 'Umzug', 'Themenkarte kommt nicht ganz in den Fokus');
 const zeilen = () => $$('#fokus .fkzeilen .fkztext').map(e => e.textContent).join();
 expect(zeilen() === 'Kartons holen,Einpacken', 'Im Fokus stehen am Anfang nicht nur die startklaren To-Dos der Karte: ' + zeilen());
 await click('#fokus [data-fk="folge"][data-id="t1"]');
 expect(zeilen() === 'Kartons holen,Möbel abbauen,Einpacken', 'Aufgeklappt stehen nicht alle offenen To-Dos der Karte: ' + zeilen());
 expect($$('#fokus .fkliste .fklpunkt').length === 2, 'Liste wird im Fokus nicht ganz gezeigt');
 expect($('#fokus .fkzeile.kd').dataset.id === 't1' && $('#fokus .fkzeile.ku').dataset.id === 't3' && $('#fokus .fkzeile.wartet').dataset.id === 't3', 'Kettenlinien fehlen');
 await click('#fokus .fklpunkt');
 expect(saved().tasks.t2.list.find(p => p.id === 'p1').done, 'Listenpunkt im Fokus lässt sich nicht abhaken');
 await click('#fokus .fkrund[data-id="t1"]');
 await sleep(800);
 expect(saved().tasks.t1.done && $('#fokus .fktitel')?.textContent === 'Umzug', 'Abhaken auf der Themenkarte verlässt die Karte zu früh');
 await freshApp();
});
