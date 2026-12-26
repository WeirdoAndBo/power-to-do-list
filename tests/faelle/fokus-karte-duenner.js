// Themenkarte im Fokusmodus: To-Dos in normaler statt halbfetter Schrift, nur das Thema ist fett (css/fokus.css, .fkztext)
test('Fokusmodus: To-Dos einer Themenkarte sind nicht fett', async () => {
 localStorage.setItem(KEY, JSON.stringify(fokusData()));
 await loadApp();
 win.eval("startFokus('FT')");
 await sleep(100);
 await click('#fokus [data-fk="folge"][data-id="t1"]');
 const schnitt = sel => win.getComputedStyle($(sel)).fontWeight;
 expect(schnitt('#fokus .fkzeile[data-id="t1"] .fktext') === '400', 'Startklares To-Do ist zu fett');
 expect(schnitt('#fokus .fkzeile[data-id="t3"] .fktext') === '300', 'Ausgegrautes ist nicht dünner als Startklares');
 await click('#fokus [data-fk="close"]');
 await freshApp();
});
