// Frage und Feld im Fokusmodus: mittig unter der Notiz, nur eine Linie in der Farbe der Frage, ohne Umrandung
// und Fläche; der Pfeil zum Einfügen kommt, sobald der Cursor auf der Linie steht, und bleibt mit Text stehen. Der Pfeil zum nächsten To-Do steht am Handy unten in der Mitte
test('Fokusmodus: Feld unter der Frage ist nur eine Linie', async () => {
 localStorage.setItem(KEY, JSON.stringify(fokusData()));
 await loadApp();
 await click('#daylist .fkplay[data-id="f1"]');
 const css = sel => win.getComputedStyle($(sel));
 const feld = css('#fokus .fkfeld');
 expect(feld.boxShadow === 'none' && feld.borderTopWidth === '0px' && feld.borderLeftWidth === '0px', 'Feld hat noch eine Umrandung');
 expect(feld.backgroundColor === 'rgba(0, 0, 0, 0)', 'Feld hat noch eine Fläche: ' + feld.backgroundColor);
 expect(feld.borderBottomWidth === '1px' && feld.borderBottomColor === css('#fokus .fkfrage').color, 'Linie fehlt oder hat die falsche Farbe');
 expect(css('#fokus .fkdavorin').backgroundImage === 'none', 'Auf der leeren Linie steht noch ein Cursor');
 expect(+css('#fokus .fkfrage').fontWeight <= 400, 'Frage ist noch fett');
 expect($('#fokus .fkketteknopf').textContent.trim() === 'Schritt 1 von 2', 'Am Kettenknopf steht nicht nur der Schritt: ' + $('#fokus .fkketteknopf').textContent);
 expect(css('#fokus .fkdavorok').visibility === 'hidden', 'Pfeil ist schon ohne Cursor im leeren Feld zu sehen');
 $('#fokus .fkdavorin').focus();
 expect(css('#fokus .fkdavorok').visibility === 'visible', 'Pfeil fehlt, obwohl der Cursor auf der Linie steht');
 $('#fokus .fkdavorin').blur();
 expect(css('#fokus .fkdavorok').visibility === 'hidden', 'Pfeil bleibt ohne Cursor im leeren Feld stehen');
 await type('#fokus .fkdavorin', 'Fotos sichten');
 $('#fokus .fkdavorin').blur();
 expect(css('#fokus .fkdavorok').visibility === 'visible', 'Pfeil fehlt, obwohl Text im Feld steht');
 expect(css('#fokus .fkdavorok').backgroundColor === css('#fokus .fkcheck').borderTopColor, 'Pfeil hat nicht die Farbe des Abhakkreises');
 expect($('#fokus .fkfeld').getBoundingClientRect().bottom - $('#fokus .fkdavorok').getBoundingClientRect().bottom >= 6, 'Pfeil steht zu nah an der Linie');
});
test('Fokusmodus: Frage mittig unter der Notiz, Pfeil am Handy unten in der Mitte', async () => {
 const box = sel => $(sel).getBoundingClientRect();
 const mitte = r => r.left + r.width / 2;
 try {
  for (const breite of [390, 1100]) {
   frame.style.width = breite + 'px';
   localStorage.setItem(KEY, JSON.stringify(fokusData()));
   await loadApp();
   await click('#daylist .fkplay[data-id="f1"]');
   await sleep(300);
   const notiz = box('#fokus .fknotiz'), frage = box('#fokus .fkfrage'), linie = box('#fokus .fkfeld'), pfeil = box('#fokus .fkweiter');
   expect(frage.top >= notiz.bottom && linie.top >= frage.bottom, `Breite ${breite}: Frage und Linie stehen nicht unter der Notiz`);
   expect(Math.abs(mitte(frage) - mitte(notiz)) < 1 && Math.abs(mitte(linie) - mitte(notiz)) < 1, `Breite ${breite}: Frage und Linie stehen nicht mittig`);
   if (breite === 390) {
    expect(Math.abs(mitte(pfeil) - win.innerWidth / 2) < 1 && pfeil.top >= linie.bottom, 'Pfeil steht am Handy nicht unten in der Mitte');
   } else {
    expect(pfeil.left > notiz.right, 'Pfeil steht am Desktop nicht rechts');
   }
  }
 } finally {
  frame.style.width = '';
  await sleep(200);
  await freshApp();
 }
});
