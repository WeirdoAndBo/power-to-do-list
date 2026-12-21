// Feld unter der Frage im Fokusmodus: nur eine Linie mit Cursor, ohne Umrandung und Fläche; der Pfeil kommt erst mit Text
test('Fokusmodus: Feld unter der Frage ist nur eine Linie mit Cursor', async () => {
 localStorage.setItem(KEY, JSON.stringify(fokusData()));
 await loadApp();
 await click('#daylist .fkplay[data-id="f1"]');
 const css = sel => win.getComputedStyle($(sel));
 const feld = css('#fokus .fkfeld');
 expect(feld.boxShadow === 'none' && feld.borderTopWidth === '0px' && feld.borderLeftWidth === '0px', 'Feld hat noch eine Umrandung');
 expect(feld.backgroundColor === 'rgba(0, 0, 0, 0)', 'Feld hat noch eine Fläche: ' + feld.backgroundColor);
 expect(feld.borderBottomWidth === '2px' && feld.borderBottomColor === css('#fokus').color, 'Linie fehlt oder hat die falsche Farbe');
 expect(css('#fokus .fkdavorin').backgroundImage !== 'none', 'Cursor auf der Linie fehlt');
 expect(+css('#fokus .fkdavor label').fontWeight <= 500, 'Frage ist noch fett');
 expect(css('#fokus .fkdavorok').visibility === 'hidden', 'Pfeil ist schon im leeren Feld zu sehen');
 await type('#fokus .fkdavorin', 'Fotos sichten');
 expect(css('#fokus .fkdavorok').visibility === 'visible', 'Pfeil fehlt, obwohl Text im Feld steht');
 expect(css('#fokus .fkdavorin').backgroundImage === 'none', 'Cursor steht noch da, obwohl Text im Feld steht');
});
