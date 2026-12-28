// Verzweigung am Ende (oder Anfang) eines Zweigs: Linien kreuzen sich nicht (Hilfen aus ketten-verzweigung.js)
test('Zweige in einem Zweig, der in eine Zusammenführung läuft: eine gemeinsame Linie, keine Kreuzung', async () => {
 const arten = ids => ids.map(umzugArt).join('|');
 // l → {x, p}, daneben m, alles vor z: x hängt nur an der inneren Linie, die äußere beginnt am Rand bei p
 await verzweigung([['l'], ['x', 'l'], ['p', 'l'], ['m'], ['z', 'x', 'p', 'm']]);
 expect(umzugOrdnung() === 'l,x,p,m,z' && wartetAuf('z') === 'm,p,x', 'Verbindungen verändert: ' + umzugOrdnung() + ' / ' + wartetAuf('z'));
 expect(arten(['l', 'x', 'p', 'm']) === '1|2 tee1|2 end1 corner0|1 tee0', 'Linien falsch: ' + arten(['l', 'x', 'p', 'm']));
 // Der letzte innere Zweig ist eine Kette: Die innere Linie reicht bis zu ihrem Ende
 await verzweigung([['l'], ['x', 'l'], ['p', 'l'], ['q', 'p'], ['m'], ['z', 'x', 'q', 'm']]);
 expect(arten(['x', 'p', 'q', 'm']) === '2 tee1|2 tee1|2 end1 corner0|1 tee0', 'Linien mit Kette falsch: ' + arten(['x', 'p', 'q', 'm']));
 // Gespiegelt: t → {{a, b} → c, d}
 await verzweigung([['t'], ['a', 't'], ['b', 't'], ['c', 'a', 'b'], ['d', 't']]);
 expect(arten(['a', 'b', 'c', 'd']) === '2 corner1 tee0|2 tee1 full0|1 full0|1 end0', 'Linien am Anfang falsch: ' + arten(['a', 'b', 'c', 'd']));
 await freshApp();
});
