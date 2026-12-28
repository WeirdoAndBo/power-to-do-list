// Weblinks im Text von To-Dos, Listenpunkten und Kartenthemen lassen sich antippen.
test('Weblinks: Adressen werden erkannt, alles andere bleibt Text', async () => {
 await freshApp();
 const links = text => {
  const box = doc.createElement('div');
  box.innerHTML = win.eval('linkText')(text);
  return [...box.querySelectorAll('a')].map(a => a.getAttribute('href')).join(' ');
 };
 const faelle = [
  ['Regal https://www.ikea.de/regal?a=1&b=2 kaufen', 'https://www.ikea.de/regal?a=1&b=2'],
  ['Lies www.example.org/x.', 'https://www.example.org/x'],
  ['ikea.de/regale, dann bauhaus.de', 'https://ikea.de/regale https://bauhaus.de'],
  ['(https://de.wikipedia.org/wiki/Ast_(Baum))', 'https://de.wikipedia.org/wiki/Ast_(Baum)'],
  ['Mail an bo@example.de', ''],
  ['z.B. Müll rausbringen, usw.', ''],
  ['index.html und 3.50 Euro', ''],
  ['javascript:alert(1)', '']
 ];
 for (const [text, soll] of faelle) expect(links(text) === soll, `„${text}“ ergibt: ${links(text) || 'keinen Link'}`);
 const boese = win.eval('linkText')('https://a.de/"onclick=x <img src=x>');
 expect(!/<img/.test(boese) && !/"onclick/.test(boese), 'Text wird nicht maskiert: ' + boese);
});
test('Weblinks: ein Tipp öffnet, Doppeltipp auf den Link bearbeitet (Übersicht, Tagesplan, Liste)', async () => {
 await freshApp();
 await zeige(false);
 const adresse = 'https://www.example.org/eine/sehr/lange/adresse/mit/vielen/teilen';
 win.eval(`getTask('b').t = 'Liste: ${adresse}'; getTask('b').list = [{ id: 'l1', t: 'Schrank ikea.de', done: false }]; setToday('b', true); save(); render()`);
 const auf = [];
 win.open = url => { auf.push(url); return null; };
 for (const ansicht of ['baum', 'heute']) {
  win.eval(`setView('${ansicht}')`);
  await sleep(100);
  const zeile = () => $('#acc .titem[data-id="b"]:not(.mirror)');
  const offen = () => zeile().querySelector('.tinput:not(.linput)');
  const vorher = win.eval('snapshot()');
  for (const [wo, url, text] of [['.t', adresse, 'Liste: ' + adresse], ['.lt', 'https://ikea.de/', 'Schrank ikea.de']]) {
   const link = () => zeile().querySelector(wo + ' a.weblink');
   expect(link() && link().href === url, `Link fehlt: ${wo}, ${ansicht}`);
   expect(link().textContent.length <= 30, 'Lange Adresse nicht gekürzt: ' + link().textContent);
   auf.length = 0;
   await click(link());
   await sleep(500);
   expect(auf.join() === url && !offen(), `Ein Tipp öffnet nicht genau den Link: ${auf} (${wo}, ${ansicht})`);
   auf.length = 0;
   await dblclick(link());
   expect(offen() && offen().value === text, `Doppeltipp auf den Link bearbeitet nicht: ${wo}, ${ansicht}`);
   await sleep(500);
   expect(!auf.length, 'Doppeltipp öffnet den Link trotzdem');
   await pressKey(offen(), 'Escape');
  }
  expect(win.eval('snapshot()') === vorher, 'Antippen des Links ändert etwas: ' + ansicht);
 }
 await freshApp();
});
test('Weblinks in Notizen: ein Tipp öffnet, Doppeltipp bearbeitet (Fokus und Einstellungen)', async () => {
 await freshApp();
 const auf = [];
 win.eval(`getTask('b').note = 'Siehe ikea.de\\nZeile 2'; setToday('b', true); save(); setView('heute')`);
 win.open = url => { auf.push(url); return null; };
 for (const [wo, oeffnen] of [['#fokus', `startFokus('b')`], ['#modal', `closeFokus(); getTask('b').note = 'Siehe ikea.de\\nZeile 2'; save(); itemOverlay('b')`]]) {
  win.eval(oeffnen);
  await sleep(150);
  const feld = $(wo + ' .notebox textarea'), ansicht = () => $(wo + ' .noteview');
  const zu = el => win.getComputedStyle(el).display === 'none';
  expect(zu(feld) && !zu(ansicht()), 'Notiz mit Link wird nicht mit Link gezeigt: ' + wo);
  auf.length = 0;
  await click(ansicht().box.querySelector('a'));
  await sleep(500);
  expect(auf.join() === 'https://ikea.de/' && zu(feld), `Ein Tipp öffnet nicht: ${auf} (${wo})`);
  await dblclick(ansicht().box.querySelector('a'));
  await sleep(500);
  expect(auf.length === 1 && !zu(feld) && doc.activeElement === feld, 'Doppeltipp bearbeitet die Notiz nicht: ' + wo);
  expect(feld.value.trim() === 'Siehe ikea.de\nZeile 2', 'Notiz steht nicht ganz im Feld: ' + feld.value);
  feld.blur();
  await sleep(400);
  expect(zu(feld), 'Nach dem Schreiben fehlt der Link: ' + wo);
  await click(ansicht());
  expect(doc.activeElement === feld, 'Tipp neben den Link öffnet das Feld nicht: ' + wo);
  await setField(wo + ' .notebox textarea', 'Ohne Adresse');
  feld.blur();
  await sleep(700);
  expect(!zu(feld) && zu(ansicht()), 'Notiz ohne Link ist kein gewöhnliches Feld: ' + wo);
  if (wo === '#fokus') expect(saved().tasks.b.note === 'Ohne Adresse', 'Notiz nicht gespeichert');
 }
 await freshApp();
});
test('Weblinks: nach dem Ziehen öffnet das Loslassen keinen Link', async () => {
 await freshApp();
 await zeige(false);
 win.eval(`getTask('b').t = 'ikea.de'; save(); render(); ignoreClicksUntil = Date.now() + 300`);
 const klick = new win.MouseEvent('click', { bubbles: true, cancelable: true });
 $('#acc .titem[data-id="b"]:not(.mirror) a.weblink').dispatchEvent(klick);
 expect(klick.defaultPrevented, 'Loslassen nach dem Ziehen öffnet den Link');
 await sleep(350);
 await freshApp();
});
test('Weblinks im Fokusmodus: Link öffnet, Kreis und übriger Text haken den Listenpunkt ab', async () => {
 await freshApp();
 win.eval(`getTask('b').t = 'Liste: Möbel'; getTask('b').list = [{ id: 'l1', t: 'Schrank ikea.de', done: false }]; setToday('b', true); save(); setView('heute'); startFokus('b')`);
 await sleep(100);
 const fertig = () => saved().tasks.b.list[0].done;
 const nicht = event => event.preventDefault();
 win.addEventListener('click', nicht, true);
 await click('#fokus .fklpunkt a.weblink');
 win.removeEventListener('click', nicht, true);
 expect(!fertig(), 'Antippen des Links hakt den Punkt ab');
 await click('#fokus .fklpunkt [role=checkbox]');
 expect(fertig(), 'Der Kreis hakt nicht ab');
 await click('#fokus .fklpunkt > span');
 expect(!fertig(), 'Der Text neben dem Link hakt nicht ab');
 await freshApp();
});
