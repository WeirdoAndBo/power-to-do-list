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
test('Weblinks: Antippen öffnet nur den Link, daneben bearbeitet der Doppeltipp (Übersicht, Tagesplan, Liste)', async () => {
 await freshApp();
 await zeige(false);
 const adresse = 'https://www.example.org/eine/sehr/lange/adresse/mit/vielen/teilen';
 win.eval(`getTask('b').t = 'Liste: ${adresse}'; getTask('b').list = [{ id: 'l1', t: 'Schrank ikea.de', done: false }]; setToday('b', true); save(); render()`);
 // Nicht wirklich öffnen: hier ankommende Klicks merken und anhalten
 let auf = [];
 const merken = event => { const a = event.target.closest('a.weblink'); if (a) { if (!event.defaultPrevented) auf.push(a.href); event.preventDefault(); } };
 win.addEventListener('click', merken, true);
 for (const ansicht of ['baum', 'heute']) {
  win.eval(`setView('${ansicht}')`);
  await sleep(100);
  const zeile = () => $('#acc .titem[data-id="b"]:not(.mirror)');
  const vorher = win.eval('snapshot()');
  auf = [];
  const link = zeile().querySelector('.t a.weblink');
  expect(link && link.href === adresse && link.target === '_blank', 'Link im To-Do fehlt: ' + ansicht);
  expect(link.textContent.length <= 30 && link.textContent.startsWith('example.org/'), 'Lange Adresse nicht gekürzt: ' + link.textContent);
  await dblclick(link);
  await dblclick(zeile().querySelector('.lt a.weblink'));
  expect(auf.includes(adresse) && auf.includes('https://ikea.de/'), 'Links gehen nicht auf: ' + auf);
  expect(!$('.tinput:not(.linput)') && win.eval('snapshot()') === vorher, 'Antippen des Links bearbeitet oder ändert etwas: ' + ansicht);
  await sleep(500);
  await dblclick(zeile().querySelector('.ttext'));
  const feld = zeile().querySelector('.tinput:not(.linput)');
  expect(feld && feld.value === 'Liste: ' + adresse, 'Beim Bearbeiten steht nicht die ganze Adresse da: ' + feld?.value);
  await pressKey(feld, 'Escape');
 }
 win.removeEventListener('click', merken, true);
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
