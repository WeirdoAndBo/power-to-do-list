// Notizpanel unten: ein Tipp auf den Text zeigt die Notiz (ohne Cursor, also ohne Tastatur), beim Bearbeiten steht es
// als Notizfeld bereit. Ohne Notiz nur eine schmale Zeile. Es geht mit den „+“-Linien auf und zu.
const panelOffen = () => !!$('#npanel.on') && win.getComputedStyle($('#npanel')).visibility === 'visible';
test('Notizpanel: ein Tipp zeigt die Notiz ohne Cursor, noch ein Tipp oder daneben schließt (Übersicht und Tagesplan)', async () => {
 const breite = frame.style.width;
 await freshApp();
 try {
  for (const width of ['390px', '1200px']) {
   frame.style.width = width;
   frame.style.maxWidth = 'none';
   await sleep(150);
   await zeige(false);
   win.eval(`getTask('b').note = 'Erst Stichpunkte\\nSiehe ikea.de'; save(); render()`);
   for (const ansicht of ['Übersicht', 'Tagesplan']) {
    if (ansicht === 'Tagesplan') {
     win.eval(`setToday('b', true); save(); setView('heute')`);
     await sleep(100);
    }
    const wo = `${ansicht}, ${width}`;
    const text = () => $('#acc .titem[data-id="b"]:not(.mirror) .t');
    expect(!panelOffen(), `Panel ist schon vor dem Tipp offen (${wo})`);
    await plusLinien(text());
    expect(panelOffen() && $$('.eline').length === 3, `Panel und Linien erscheinen nicht zusammen (${wo})`);
    expect($('#npanel .noteview').box.textContent.includes('Erst Stichpunkte') && $('#npanel .noteview').box.querySelector('a.weblink'), `Notiz mit Link steht nicht im Panel (${wo})`);
    expect(!$('#npanel').contains(doc.activeElement), `Der Cursor steht nach einem Tipp in der Notiz (${wo})`);
    win.eval('renderInBackground()');
    await sleep(50);
    expect(panelOffen(), `Panel verschwindet beim Neuaufbau (${wo})`);
    await plusLinien(text());
    expect(!panelOffen() && !$('.eline'), `Noch ein Tipp schließt das Panel nicht (${wo})`);
    await plusLinien(text());
    await plusLinien($('header') || doc.body);
    expect(!panelOffen(), `Tipp daneben schließt das Panel nicht (${wo})`);
   }
   win.eval(`setView('baum')`);
  }
 } finally {
  frame.style.width = breite;
  frame.style.maxWidth = '';
  await freshApp();
 }
});
test('Notizpanel: ohne Notiz eine schmale Zeile, Schreiben speichert, Rückgängig und Escape', async () => {
 await freshApp();
 await zeige(false);
 await plusLinien(titleOf('b'));
 const feld = () => $('#npanel textarea');
 expect(panelOffen() && feld().placeholder === 'Notiz hinzufügen' && $('#npanel').offsetHeight <= 90, 'Keine schmale Zeile: ' + $('#npanel').offsetHeight);
 const schmal = $('#npanel').offsetHeight;
 feld().focus();
 await click(feld());
 await sleep(400);
 expect(panelOffen() && $('.eline'), 'Tippen ins Panel schließt es');
 feld().value = 'Eins\nZwei\nDrei';
 feld().dispatchEvent(new Event('input', { bubbles: true }));
 expect($('#npanel').offsetHeight > schmal, 'Das Feld wächst nicht mit');
 await click('#npanel .npok');
 expect(saved().tasks.b.note === 'Eins\nZwei\nDrei', 'Notiz nicht gespeichert: ' + saved().tasks.b.note);
 expect(doc.activeElement !== feld(), 'Haken beendet das Schreiben nicht');
 win.eval('undoLast()');
 expect(!saved().tasks.b.note, 'Rückgängig nimmt die Notiz nicht zurück');
 await sleep(50);
 feld().focus();
 feld().value = 'Verworfen';
 feld().dispatchEvent(new Event('input', { bubbles: true }));
 await pressKey(feld(), 'Escape');
 expect(!saved().tasks.b.note, 'Escape verwirft die Notiz nicht');
 await freshApp();
});
test('Notizpanel beim Bearbeiten: Wechsel vom Text in die Notiz speichert beides', async () => {
 await freshApp();
 await zeige(false);
 await dblclick(titleOf('b'));
 const text = $('.titem[data-id="b"] .tinput');
 expect(panelOffen() && doc.activeElement === text, 'Beim Bearbeiten fehlt das Panel oder der Cursor steht nicht im Text');
 text.value = 'Text neu';
 $('#npanel textarea').focus();
 await sleep(400);
 expect(saved().tasks.b.t === 'Text neu' && !$('.titem.editing'), 'Text nicht gespeichert');
 expect(panelOffen() && doc.activeElement === $('#npanel textarea'), 'Panel schließt beim Wechsel in die Notiz');
 $('#npanel textarea').value = 'Notiz neu';
 $('#npanel textarea').blur();
 expect(saved().tasks.b.note === 'Notiz neu', 'Notiz nicht gespeichert');
 await sleep(400);
 expect(!panelOffen(), 'Panel bleibt nach dem Schreiben offen');
 await dblclick(titleOf('b'));
 await pressKey($('.titem[data-id="b"] .tinput'), 'Escape');
 await sleep(50);
 expect(!panelOffen(), 'Panel bleibt nach dem Bearbeiten offen');
 await freshApp();
});
test('Notizpanel verdeckt das angetippte To-Do nicht', async () => {
 const breite = frame.style.width;
 await freshApp();
 frame.style.width = '390px';
 await sleep(150);
 try {
  await zeige(false);
  win.eval(`for (let i = 0; i < 25; i++) createTask('Füllung ' + i, { goal: true, cat: 'arbeit', area: 'akq' }); save(); render()`);
  const letztes = $$('#cols > .col .titem').filter(x => x.closest('.col').dataset.area === 'akq' && x.offsetParent).at(-1);
  const id = letztes.dataset.id;
  letztes.scrollIntoView({ block: 'end' });
  await plusLinien(letztes.querySelector('.t'));
  await sleep(1000);
  const unten = $(`#acc .titem[data-id="${id}"]`).getBoundingClientRect().bottom;
  expect(unten <= $('#npanel').getBoundingClientRect().top, `To-Do (${unten}) liegt unter dem Panel (${$('#npanel').getBoundingClientRect().top})`);
 } finally {
  frame.style.width = breite;
  await freshApp();
 }
});
test('Notizpanel zeigt, wozu die Notiz gehört: Text des To-Dos oben, alles andere gedämpft', async () => {
 await freshApp();
 await zeige(false);
 const deckkraft = el => +win.getComputedStyle(el).opacity;
 const zeile = id => $(`#acc .titem[data-id="${id}"]:not(.mirror)`);
 const lang = 'Sehr langer Text, der nicht in eine Zeile passt, '.repeat(6).trim();
 win.eval(`getTask('b').t = ${JSON.stringify(lang)}; save(); render()`);
 const vorher = deckkraft(zeile('ex'));
 await plusLinien(titleOf('b'));
 const titel = () => $('#npanel .nptitel span');
 expect(titel().textContent === lang && titel().offsetHeight <= 24 && titel().scrollWidth > titel().clientWidth, 'Text steht nicht abgeschnitten in einer Zeile');
 const pruefe = wann => {
  expect(deckkraft(zeile('b')) === 1 && deckkraft(zeile('b').closest('.card')) === 1, `Gewähltes To-Do ist gedämpft (${wann})`);
  expect(deckkraft(zeile('ex')) < 0.7, `To-Do auf derselben Karte ist nicht gedämpft (${wann})`);
  expect(deckkraft($('#acc .card[data-id="K5"]')) < 0.7, `Andere Karte ist nicht gedämpft (${wann})`);
 };
 pruefe('nach dem Tipp');
 win.eval('renderInBackground()');
 await sleep(50);
 pruefe('nach dem Neuaufbau');
 await plusLinien(titleOf('b'));
 expect(deckkraft(zeile('ex')) === vorher && !$('.npwahl'), 'Nach dem Schließen bleibt etwas gedämpft');
 // Text ändern und in die Notiz wechseln: oben steht der neue Text
 await dblclick(titleOf('b'));
 $('.titem[data-id="b"] .tinput').value = 'Neuer Text';
 $('#npanel textarea').focus();
 await sleep(400);
 expect(titel().textContent === 'Neuer Text', 'Oben steht noch der alte Text');
 pruefe('beim Schreiben der Notiz');
 await freshApp();
});
test('Notizpanel: Tipp auf den Kopf einer Themenkarte zeigt ihre Notiz, auf- und eingeklappt', async () => {
 await freshApp();
 await zeige(false);
 win.eval(`getTask('K5').t = 'Buchhaltung'; getTask('K5').note = 'Belege im blauen Ordner'; save(); render()`);
 const karte = () => $('#acc .tc[data-id="K5"]');
 const text = () => karte().querySelector('.chd .t');
 for (const zu of [false, true]) {
  const wo = zu ? 'eingeklappt' : 'aufgeklappt';
  win.eval(`getTask('K5').closed = ${zu}; save(); render()`);
  expect(karte().classList.contains('cclosed') === zu, `Karte ist nicht ${wo}`);
  const vorher = win.eval('snapshot()');
  await plusLinien(text());
  expect(panelOffen() && $('#npanel .nptitel').textContent === 'Buchhaltung' && $('#npanel textarea').value === 'Belege im blauen Ordner', `Notiz der Karte fehlt (${wo})`);
  expect(!$('.eline') && !$('#npanel').contains(doc.activeElement), `Tipp zeigt Linien oder setzt den Cursor (${wo})`);
  expect(karte().querySelector('.chd').matches('.npwahl') && +win.getComputedStyle(karte()).opacity === 1 && +win.getComputedStyle(karte().querySelector('.chd')).opacity === 1, `Kopf ist gedämpft (${wo})`);
  win.eval('renderInBackground()');
  await sleep(50);
  expect(panelOffen(), `Panel verschwindet beim Neuaufbau (${wo})`);
  await plusLinien(text());
  expect(!panelOffen(), `Noch ein Tipp schließt nicht (${wo})`);
  // Neben dem Text, dann daneben tippen
  await plusLinien(karte().querySelector('.chd'));
  expect(panelOffen(), `Tipp neben den Text öffnet nicht (${wo})`);
  await click($('header') || doc.body);
  await sleep(450);
  expect(!panelOffen(), `Tipp woanders schließt nicht (${wo})`);
  expect(win.eval('snapshot()') === vorher, `Tippen ändert etwas (${wo})`);
 }
 // Wechsel zwischen Kopf und To-Do
 await plusLinien(text());
 await plusLinien(titleOf('b'));
 expect(panelOffen() && $('#npanel').getAttribute('aria-label').includes('Text überlegen') && $$('.eline').length === 3, 'Wechsel vom Kopf zum To-Do geht nicht');
 await plusLinien(text());
 expect(panelOffen() && $('#npanel .nptitel').textContent === 'Buchhaltung' && !$('.eline'), 'Wechsel vom To-Do zum Kopf geht nicht');
 await pressKey(text(), 'Escape');
 await sleep(50);
 expect(!panelOffen(), 'Escape schließt nicht');
 // Doppeltipp bearbeitet, das Panel ist dabei
 await sleep(500);
 await dblclick(text());
 expect(karte().querySelector('.chd.editing .tinput') && panelOffen(), 'Doppeltipp öffnet Bearbeiten und Panel nicht');
 $('#npanel textarea').focus();
 $('#npanel textarea').value = 'Neue Notiz';
 $('#npanel textarea').blur();
 expect(saved().tasks.K5.note === 'Neue Notiz', 'Notiz der Karte nicht gespeichert');
 await sleep(400);
 expect(!panelOffen(), 'Panel bleibt nach dem Schreiben offen');
 // Der Pfeil im Kopf klappt nur
 await click(karte().querySelector('.cfold'));
 await sleep(450);
 expect(!panelOffen(), 'Der Pfeil öffnet das Panel');
 await freshApp();
});
test('Notizpanel: lange Notiz zeigt höchstens 13 Zeilen und scrollt mit sichtbarem Balken', async () => {
 const breite = frame.style.width;
 try {
  frame.style.width = '390px';
  await freshApp();
  await zeige(false);
  const hoehe = () => $('#npanel').offsetHeight;
  const oeffne = async note => {
   win.eval(`getTask('b').note = ${JSON.stringify(note)}; save(); render()`);
   await plusLinien(titleOf('b'));
  };
  await oeffne('Eine Zeile');
  const kurz = hoehe();
  await plusLinien(titleOf('b'));
  const zeilen = Array.from({ length: 40 }, (_, i) => 'Zeile ' + i).join('\n');
  for (const [art, note] of [['Text', zeilen], ['mit Link', zeilen + '\nikea.de'], ['beim Schreiben', zeilen]]) {
   await oeffne(note);
   const schreiben = art === 'beim Schreiben';
   if (schreiben) await click('#npanel .noteview');
   const feld = $('#npanel ' + (schreiben ? 'textarea' : '.noteview'));
   expect(hoehe() < win.innerHeight / 2 && hoehe() > kurz * 2 && feld.clientHeight <= 332 && (win.innerHeight < 800 || feld.clientHeight === 332), `Panel ist ${hoehe()} von ${win.innerHeight} hoch (${art})`);
   expect(feld.scrollHeight > feld.clientHeight && win.getComputedStyle(feld).scrollbarWidth !== 'none', `Feld scrollt nicht mit Balken (${art})`);
   if (schreiben) {
    feld.scrollTop = 300;
    feld.dispatchEvent(new Event('input', { bubbles: true }));
    expect(feld.scrollTop === 300, 'Beim Tippen springt die Notiz: ' + feld.scrollTop);
    feld.blur();
   }
   await plusLinien(titleOf('b'));
  }
 } finally {
  frame.style.width = breite;
  await freshApp();
 }
});
test('Notizpanel zeigt Weblinks ganz, auf der Karte bleiben sie gekürzt', async () => {
 await freshApp();
 await zeige(false);
 const link = 'https://www.beispiel.de/ein/ziemlich/langer/pfad/zu/einer/seite?mit=noch&mehr=dahinter';
 win.eval(`getTask('b').t = 'Lesen ${link}'; getTask('b').note = 'Siehe ${link}'; save(); render()`);
 expect(titleOf('b').querySelector('a').textContent.endsWith('…'), 'Link auf der Karte ist nicht mehr gekürzt');
 await plusLinien(titleOf('b').closest('.ttext'));
 const a = () => $('#npanel .noteview').box.querySelector('a');
 const ganz = () => a().textContent === link && a().href === link && $('#npanel .noteview').scrollWidth <= $('#npanel .noteview').clientWidth;
 expect(ganz(), 'Link steht nicht ganz im Panel: ' + a()?.textContent);
 // Nach dem Schreiben genauso
 $('#npanel textarea').parentElement.classList.remove('shown');
 $('#npanel textarea').focus();
 $('#npanel textarea').blur();
 await sleep(350);
 expect(ganz(), 'Link ist nach dem Schreiben gekürzt');
 await freshApp();
});
test('Notizpanel: Tipp auf den Namen klappt die Notiz auf eine Zeile ein und wieder aus', async () => {
 const alt = localStorage.getItem('powerliste-notiz-klein');
 localStorage.removeItem('powerliste-notiz-klein');
 try {
  await freshApp();
  await zeige(false);
  const name = () => $('#npanel .nptitel');
  const pfeil = () => win.getComputedStyle(name().querySelector('svg')).display !== 'none';
  const hoehe = () => $('#npanel').offsetHeight;
  await plusLinien(titleOf('b'));
  const schmal = hoehe();
  expect(!pfeil(), 'Pfeil auch ohne Notiz');
  await plusLinien(titleOf('b'));
  for (const note of ['Eins\nZwei\nDrei\nVier', 'Eins\nZwei\nDrei\nikea.de']) {
   win.eval(`getTask('b').note = ${JSON.stringify(note)}; save(); render()`);
   await plusLinien(titleOf('b'));
   const gross = hoehe();
   expect(pfeil() && gross > schmal + 40, 'Lange Notiz ist nicht ausgeklappt');
   await sleep(100);
   await click(name());
   expect(panelOffen() && hoehe() === schmal && $('.eline') && name().getAttribute('aria-expanded') === 'false', `Tipp auf den Namen klappt nicht auf eine Zeile ein: ${hoehe()} statt ${schmal}`);
   // Bleibt für das nächste To-Do so
   await plusLinien(titleOf('b'));
   await plusLinien(titleOf('b'));
   expect(hoehe() === schmal, 'Eingeklappt bleibt nicht gemerkt');
   // Schreiben klappt auf, danach wieder zu
   if (!note.includes('ikea')) {
    $('#npanel textarea').focus();
    expect(hoehe() === gross, 'Beim Schreiben ist das Feld nicht ausgeklappt');
    $('#npanel textarea').blur();
    expect(hoehe() === schmal, 'Nach dem Schreiben ist es nicht wieder eingeklappt');
   }
   await sleep(500);
   await click(name());
   expect(hoehe() === gross, `Noch ein Tipp klappt nicht wieder aus: ${hoehe()} statt ${gross}, ${$('#npanel').className} (${note.slice(-7)})`);
   await plusLinien(titleOf('b'));
  }
 } finally {
  if (alt === null) localStorage.removeItem('powerliste-notiz-klein'); else localStorage.setItem('powerliste-notiz-klein', alt);
  await freshApp();
 }
});
test('Notizpanel zeigt Notizen bis 13 Zeilen ganz, erst ab der 14. scrollt es', async () => {
 const breite = frame.style.width;
 const hoch = frame.style.height;
 try {
  frame.style.width = '390px';
  frame.style.height = '900px';
  await freshApp();
  await zeige(false);
  for (const ende of ['Ende', 'ikea.de']) {
   for (const n of [2, 3, 9, 13, 14]) {
    const note = [...Array.from({ length: n - 1 }, (_, i) => 'Zeile ' + (i + 1)), ende].join('\n');
    win.eval(`getTask('b').note = ${JSON.stringify(note)}; save(); render()`);
    await plusLinien(titleOf('b'));
    const feld = $('#npanel .noteview');
    const zeilen = Math.min(n, 13);
    expect(feld.clientHeight === zeilen * 24 + 20, `${n} Zeilen (${ende}): Feld ist ${feld.clientHeight}px hoch`);
    expect((feld.scrollHeight > feld.clientHeight) === (n > 13), `${n} Zeilen (${ende}): scrollt falsch, ${feld.scrollHeight} in ${feld.clientHeight}`);
    await plusLinien(titleOf('b'));
   }
  }
 } finally {
  frame.style.width = breite;
  frame.style.height = hoch;
  await freshApp();
 }
});
test('Notizpanel: Neuaufbau im Hintergrund flackert nicht und verschiebt nichts', async () => {
 const breite = frame.style.width;
 try {
  frame.style.width = '390px';
  await freshApp();
  await zeige(false);
  win.eval(`state.anim = true; for (let i = 0; i < 25; i++) createTask('Füllung ' + i, { goal: true, cat: 'arbeit', area: 'akq' });
   getTask('K5').t = 'Buchhaltung'; getTask('K5').note = getTask('b').note = Array(30).fill('Zeile').join('\\n'); save(); render()`);
  const letztes = $$('#cols > .col .titem').filter(x => x.closest('.col').dataset.area === 'akq').at(-1).dataset.id;
  const ziele = { 'To-Do': '#acc .titem[data-id="b"]:not(.mirror) .t', 'letztes To-Do': `#acc .titem[data-id="${letztes}"] .t`, 'Kartenkopf': '#acc .tc[data-id="K5"] > .chd .t' };
  for (const [name, sel] of Object.entries(ziele)) {
   $(sel).scrollIntoView({ block: 'end' });
   await plusLinien(sel);
   await sleep(1000);
   const feld = $('#npanel textarea');
   feld.scrollTop = 60;
   const zeile = () => $(sel).closest('.titem, .chd');
   const stand = () => [Math.round(zeile().getBoundingClientRect().top), win.getComputedStyle(zeile()).opacity, win.getComputedStyle(zeile().closest('.card')).opacity, $('#npanel textarea').scrollTop].join(' ');
   const vorher = stand();
   win.eval('renderInBackground()');
   for (const ms of [0, 0, 30, 50, 100, 400]) {
    expect(stand() === vorher, `${name}: Bild ändert sich beim Neuaufbau: ${vorher} → ${stand()}`);
    await sleep(ms);
   }
   expect($('#npanel textarea') === feld, `${name}: Das Panel wird neu gebaut`);
   await pressKey($(sel), 'Escape');
   await sleep(500);
  }
 } finally {
  frame.style.width = breite;
  await freshApp();
 }
});
