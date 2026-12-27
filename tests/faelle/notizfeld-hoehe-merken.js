// Von Hand aufgezogenes Notizfeld im Seitenpanel: Die Höhe bleibt gemerkt, für jedes To-Do, jede Themenkarte und jede
// Kategorie einzeln. mitSeite, seiteFeld und seiteAuf stehen in seitenpanel-desktop.js, katKopf in seitenpanel-kategorien.js.
const HOEHEN_KEY = 'powerliste-notizhoehen';
const aufziehen = async (name, height) => { seiteFeld(name).style.height = height; await sleep(80); };  // so macht es der Browser beim Ziehen
test('Seitenpanel: aufgezogene Höhe des Notizfelds bleibt gemerkt, nur für dieses Feld', async () => {
 const eigene = localStorage.getItem(HOEHEN_KEY);
 localStorage.removeItem(HOEHEN_KEY);
 try {
  await mitSeite('1200px', async () => {
   win.eval(`getTask('K5').t = 'Buchhaltung'; getTask('r1').note = 'Siehe https://example.com'; save(); render()`);
   const vorher = win.eval('snapshot()');
   const kopf = () => $('#acc .tc[data-id="K5"] .chd .t');
   await seiteAuf(titleOf('b'));
   expect(seiteFeld('note').style.height === '', 'Ohne Aufziehen soll nichts gemerkt sein');
   await aufziehen('note', '310px');
   await seiteAuf(kopf());
   expect(seiteFeld('note').style.height === '', 'Die Höhe des To-Dos gilt auch für die Themenkarte');
   await aufziehen('note', '210px');
   await seiteAuf(katKopf('akq'));
   expect(seiteFeld('desc').style.height === '', 'Die Höhe gilt auch für die Kategorie');
   await aufziehen('desc', '160px');
   // Notiz mit Links: der Text mit Links ist so hoch wie das Textfeld
   await seiteAuf(titleOf('r1'));
   await click(seiteFeld('note').parentElement.querySelector('.noteview'));
   await aufziehen('note', '400px');
   await click('#npanel .npclose');
   expect(win.eval('snapshot()') === vorher, 'Aufziehen ändert die Liste');
   await loadApp();
   await seiteAuf(titleOf('b'));
   expect(seiteFeld('note').style.height === '310px', 'Höhe des To-Dos nach dem Neuladen weg');
   win.eval('rebuildSeite()');
   expect(seiteFeld('note').style.height === '310px', 'Höhe nach dem Neubau des Panels weg');
   await seiteAuf(kopf());
   expect(seiteFeld('note').style.height === '210px', 'Höhe der Themenkarte weg');
   await seiteAuf(katKopf('akq'));
   expect(seiteFeld('desc').style.height === '160px', 'Höhe der Kategorie weg');
   await seiteAuf(titleOf('r1'));
   const view = seiteFeld('note').parentElement.querySelector('.noteview').getBoundingClientRect();
   expect(Math.abs(view.height - 400) <= 1, 'Notiz mit Links hat eine andere Höhe: ' + view.height);
   // Gelöschtes wird vergessen
   win.eval(`deleteWithUndo('b')`);
   await seiteAuf(titleOf('r1'));
   await click(seiteFeld('note').parentElement.querySelector('.noteview'));
   await aufziehen('note', '390px');
   const gemerkt = JSON.parse(localStorage.getItem(HOEHEN_KEY));
   expect(!('b' in gemerkt) && gemerkt.r1 === '390px' && gemerkt.K5 === '210px' && gemerkt.akq === '160px', 'Falsch gemerkt: ' + JSON.stringify(gemerkt));
  });
 } finally {
  if (eigene === null) localStorage.removeItem(HOEHEN_KEY); else localStorage.setItem(HOEHEN_KEY, eigene);
 }
});
