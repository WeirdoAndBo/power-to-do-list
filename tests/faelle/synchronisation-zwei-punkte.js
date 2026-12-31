// Menü ⋯ → Synchronisation: zwei Punkte zum Aufklappen (openSettings in js/sync.js, teilenHtml in js/app/21-teilen.js).
test('Synchronisation: „Geräte synchronisieren“ und „Mit anderen teilen“ sind zwei Punkte zum Aufklappen', async () => {
 await freshApp();
 win.eval('void PowerSync.openSettings()');
 const heads = () => $$('#modal .acch');
 expect(heads().map(h => h.querySelector('.acct').textContent).join() === 'Geräte synchronisieren,Mit anderen teilen', 'Die zwei Punkte fehlen');
 expect(heads().every(h => h.getAttribute('aria-expanded') === 'false') && !$('#modal .mfoot'), 'Am Anfang ist nicht alles zugeklappt');
 await click(heads()[0]);
 expect($('#modal [name=repo]').offsetParent && !$('#modal [data-v="teilen:"]').offsetParent, 'Geräte: falscher Inhalt');
 await click(heads()[1]);
 expect($('#modal [data-v="teilen:"]').offsetParent, 'Teilen: Knopf fehlt');
 await click('#modal [data-v="ok"]');
 await sleep(50);
 expect($('#modal .syncerr')?.offsetParent && $('#modal [name=repo]').offsetParent, 'Nach einem Fehler ist der Punkt nicht aufgeklappt');
 await closeModal();
});
