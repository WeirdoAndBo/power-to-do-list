// Ziehen auf Themenkarten: Die Höhe bestimmt die Stelle, links und rechts die Kette (Hilfen aus ketten-andocken.js)
// seite = Bewegung zur Seite in px, zurueck = danach wieder an den Anfang
const seitwaerts = async (id, ref, teil, seite, art = 'mouse', zurueck = false) => {
 const b = andockZeile(ref).getBoundingClientRect();
 const text = andockZeile(id).querySelector('.ttext');
 const x = text.getBoundingClientRect().x + 5;
 const y = teil === 0 ? b.top + 2 : teil === 1 ? b.bottom - 2 : b.top + b.height * teil;
 let label = '';
 await dragPath(text, [[x, y], [x + seite, y], ...(zurueck ? [[x, y]] : [])], art, () => { label = $('.tlist.dropsim .dropph')?.dataset.ziel; });
 return label;
};
const KETTE = [['a'], ['b', 'a'], ['c', 'b']];
const GABEL = [['t'], ['a', 't'], ['a2', 'a'], ['b', 't'], ['z', 'a2', 'b']];
const SEITE_FAELLE = [
 // [Name, Karte, gezogen, auf welche Zeile, Höhe, zur Seite, erwartet: Reihenfolge mit needs, Hinweis]
 ['rechts am eigenen Platz: neuer Zweig', KETTE, 'b', 'a', 1, 26, 'a b:a c:a', 'zweig'],
 ['links am eigenen Platz: für sich unter der Kette', KETTE, 'b', 'a', 1, -26, 'a c:a b', 'parallel'],
 ['gerade am eigenen Platz: bleibt', KETTE, 'b', 'a', 1, 0, 'a b:a c:b', 'danach'],
 ['letztes Glied nach links: für sich', KETTE, 'c', 'b', 1, -26, 'a b:a c', 'parallel'],
 ['Zweig zurück nach links: in die Kette', [['a'], ['x', 'a'], ['b', 'a']], 'x', 'a', 1, -26, 'a x:a b:x', 'danach'],
 ['letzter Zweig nach links: Ende der Kette links', [['a'], ['b', 'a'], ['x', 'a']], 'x', 'b', 1, -26, 'a b:a x:b', 'danach'],
 ['Zweig ganz nach links: für sich', [['a'], ['b', 'a'], ['x', 'a']], 'x', 'b', 1, -48, 'a b:a x', 'parallel'],
 ['zwischen zwei Glieder, rechts', [...KETTE, ['x']], 'x', 'a', 1, 26, 'a x:a b:a c:b,x', 'zweig'],
 ['unter das letzte, gerade', [...KETTE, ['y'], ['x']], 'x', 'c', 1, 0, 'a b:a c:b x y', 'parallel'],
 ['unter das letzte, rechts', [...KETTE, ['y'], ['x']], 'x', 'c', 1, 26, 'a b:a c:b x:b y', 'zweig'],
 ['über das erste, gerade', [...KETTE, ['x']], 'x', 'a', 0, 0, 'x a b:a c:b', 'parallel'],
 ['auf das letzte (obere Hälfte): neues Ende', [...KETTE, ['x']], 'x', 'c', 0.35, 0, 'a b:a c:b x:c', 'danach'],
 ['auf das erste (untere Hälfte): neuer Anfang', [...KETTE, ['x']], 'x', 'a', 0.65, 0, 'x a:x b:a c:b', 'davor'],
 ['Gabel: vor die Zweige, gerade', [...GABEL, ['x']], 'x', 't', 1, 0, 't x:t a:x a2:a b:x z:a2,b', 'danach'],
 ['Gabel: vor die Zweige, rechts', [...GABEL, ['x']], 'x', 't', 1, 26, 't x:t a:t a2:a b:t z:a2,b,x', 'zweig'],
 ['Gabel: in die Kette rechts', [...GABEL, ['x']], 'x', 'a', 1, 26, 't a:t x:a a2:x b:t z:a2,b', 'danach'],
 ['Gabel: zwischen die Zweige', [...GABEL, ['x']], 'x', 'a2', 1, 0, 't a:t a2:a x:t b:t z:a2,b,x', 'zweig'],
 ['Gabel: hinter die Zweige, gerade', [...GABEL, ['x']], 'x', 'b', 1, 0, 't a:t a2:a b:t x:a2,b z:x', 'danach'],
 ['Gabel: hinter die Zweige, rechts', [...GABEL, ['x']], 'x', 'b', 1, 26, 't a:t a2:a b:t x:t z:a2,b,x', 'zweig'],
 ['Gabel: Glied eines Zweigs nach links in die Hauptkette', GABEL, 'a2', 'a', 1, -26, 't a:t b:t a2:a,b z:a2', 'danach'],
 ['über das erste, rechts: Zweig daneben', [['u'], ['a', 'u'], ['p', 'a']], 'a', 'u', 0, 26, 'a u p:a,u', 'zweig'],
 ['einer von zwei Zweigen gerade unter den anderen', [['t'], ['a', 't'], ['b', 't']], 'a', 'b', 1, 0, 't b:t a:t', 'zweig'],
 ['einer von zwei Zweigen vor einem Ende, unter eine Kette', [['u'], ['t'], ['a', 't'], ['p', 'u', 'a']], 'u', 'a', 1, 0, 't a:t u p:a,u', 'zweig'],
 ['neben einem ganz für sich, rechts: Kette', [['a'], ['x']], 'x', 'a', 1, 26, 'a x:a', 'danach']
];
test('Ziehen: gerade bleibt auf der Ebene, rechts neuer Zweig, links heraus', async () => {
 const fehler = [];
 for (const [name, karte, id, ref, teil, seite, soll, hinweis] of SEITE_FAELLE) {
  await andockKarte(karte);
  const label = await seitwaerts(id, ref, teil, seite);
  const ist = andockOrdnung().split(',').map(t => t + (andockBraucht(t) && ':' + andockBraucht(t))).join(' ');
  if (ist !== soll || label !== hinweis) fehler.push(`${name}: ${ist} („${label}“)`);
 }
 expect(!fehler.length, fehler.join(' · '));
});
test('Ziehen: eigener Zweig aus zwei To-Dos, der auf nichts davor wartet', async () => {
 // u → a → p, x frei. Ziel: p wartet auf u und auf x → a
 await andockKarte([['u'], ['a', 'u'], ['p', 'a'], ['l'], ['e', 'p', 'l'], ['x']]);
 // a langsam über u ziehen (dabei steht es kurz auf u), dann nach rechts
 const text = andockZeile('a').querySelector('.ttext');
 const x = text.getBoundingClientRect().x + 5;
 const u = andockZeile('u').getBoundingClientRect();
 const weg = [0.8, 0.6, 0.4, 0.2].map(teil => [x, u.top + u.height * teil]);
 await dragPath(text, [...weg, [x + 26, u.top + u.height * 0.2]]);
 expect(!andockBraucht('a') && !andockBraucht('u') && andockBraucht('p') === 'a,u', 'a ist kein Zweig neben u: ' + [andockBraucht('a'), andockBraucht('p')].join(' / '));
 await andocken('x', 'a', 0.35);
 expect(andockBraucht('a') === 'x' && !andockBraucht('x') && !andockZeile('x').matches('.wait'), 'x steht nicht startklar vor a');
 await andocken('u', 'a', 1);
 expect(andockOrdnung() === 'x,a,u,p,l,e' && andockBraucht('p') === 'a,u' && !andockBraucht('u'), 'u lässt sich nicht unter den Zweig ziehen: ' + andockOrdnung());
});
test('Ziehen: neuer Zweig mit dem Finger, zurück nach links, Rückgängig', async () => {
 await andockKarte([...KETTE, ['x']]);
 await seitwaerts('b', 'a', 1, 26, 'touch');
 expect(andockBraucht('b') === 'a' && andockBraucht('c') === 'a', 'Mit dem Finger wird es kein Zweig');
 expect(toastText().includes('neuer Zweig'), 'Meldung falsch: ' + toastText());
 await click('#undo');
 expect(andockBraucht('c') === 'b', 'Rückgängig nimmt den Zweig nicht zurück');
 await seitwaerts('x', 'a', 1, 40, 'mouse', true);
 expect(andockBraucht('x') === 'a' && andockBraucht('b') === 'x', 'Zurück nach links ist es nicht wieder in der Kette');
});
test('Ziehen: langsam auf den Nachbarn, der Streifen zum Andocken ist breit genug', async () => {
 // Zwei Zweige nebeneinander: einen gerade auf den anderen ziehen macht daraus eine Kette
 for (const [id, richtung, ziel, ordnung] of [['a', 1, 'davor', 't,a,b,p'], ['b', -1, 'danach', 't,a,b,p']]) {
  await andockKarte([['t'], ['a', 't'], ['b', 't'], ['p', 'a', 'b']]);
  const text = andockZeile(id).querySelector('.ttext');
  const box = text.getBoundingClientRect();
  const reihe = () => [...$('.tlist.dropsim')?.querySelectorAll('.titem') || []].map(el => el.dataset.id).join();
  pointer(text, 'pointerdown', box.x + 5, box.y + 5);
  let breite = 0, y = box.y + 5;
  for (let i = 0; i < 60; i++) {
   y += richtung;
   pointer(doc.body, 'pointermove', box.x + 5, y);
   const jetzt = $('.dropsim .dropph')?.dataset.ziel;
   if (jetzt === ziel && reihe() === ordnung && !$('.dropsim .rails')) { if (++breite === 15) break; }
   else if (breite) break;
  }
  pointer(doc.body, 'pointerup', box.x + 5, y);
  await sleep(400);
  expect(breite >= 15, `${id}: Andocken gilt nur auf ${breite} px`);
  expect(andockOrdnung() === ordnung && andockBraucht('b') === 'a' && andockBraucht('a') === 't' && andockBraucht('p') === 'b', `${id}: keine Kette: ` + andockOrdnung() + ' / ' + andockBraucht('b'));
 }
});
test('Ziehen: Vorschau zeigt nur To-Do und Linien, keine Bezeichnung', async () => {
 await andockKarte([...KETTE, ['x']]);
 const text = andockZeile('x').querySelector('.ttext');
 const a = andockZeile('a').getBoundingClientRect();
 let zeile = '';
 await dragPath(text, [[text.getBoundingClientRect().x + 5, a.bottom - 2]], 'touch', () => { zeile = $('.dropsim .dropph').textContent.trim(); });
 expect(zeile === 'To-Do x', 'In der Vorschau steht mehr als das To-Do: ' + zeile);
});
test('Ziehen: ein To-Do verlässt seine Karte zur Seite erst nach einem deutlichen Stück', async () => {
 await andockKarte(KETTE);
 const card = $('.tc[data-id="AN"]').getBoundingClientRect();
 const text = andockZeile('b').querySelector('.ttext');
 const y = andockZeile('b').getBoundingClientRect().top + 8;
 let nah = false, weit = true;
 await dragPath(text, [[card.right + 40, y]], 'mouse', async () => {
  nah = !!$('.tc[data-id="AN"] .dropsim');
  pointer(doc.body, 'pointermove', card.right + 80, y);
  await sleep(30);
  weit = !!$('.tc[data-id="AN"] .dropsim');
  pointer(doc.body, 'pointermove', card.right + 40, y);
  await sleep(30);
 });
 expect(nah, 'Knapp neben der Karte gehört das To-Do schon nicht mehr dazu');
 expect(!weit, 'Weit neben der Karte hängt das To-Do noch an ihr');
 await freshApp();
});
