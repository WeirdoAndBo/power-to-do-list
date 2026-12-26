// Themenkarte im Fokusmodus: To-Dos in normaler statt halbfetter Schrift, nur das Thema ist fett (css/fokus.css, .fkztext)
test('Fokusmodus: To-Dos einer Themenkarte sind nicht fett', async () => {
 localStorage.setItem(KEY, JSON.stringify(fokusData()));
 await loadApp();
 win.eval("startFokus('FT')");
 await sleep(100);
 await click('#fokus [data-fk="folge"][data-id="t1"]');
 const schnitt = sel => win.getComputedStyle($(sel)).fontWeight;
 expect(schnitt('#fokus .fkzeile[data-id="t1"] .fktext') === '400', 'Startklares To-Do ist zu fett');
 expect(schnitt('#fokus .fkzeile[data-id="t3"] .fktext') === '400', 'Ausgegrautes hat einen anderen Schriftschnitt als Startklares');
 const deckkraft = +win.getComputedStyle($('#fokus .fkzeile[data-id="t3"] .fkztext')).opacity;
 expect(deckkraft >= 0.6 && deckkraft < 0.7, 'Ausgegrautes ist zu blass oder zu kräftig: ' + deckkraft);
 await click('#fokus [data-fk="close"]');
 await freshApp();
});
