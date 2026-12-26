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
    expect($('#npanel .noteview').textContent.includes('Erst Stichpunkte') && $('#npanel a.weblink'), `Notiz mit Link steht nicht im Panel (${wo})`);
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
 const titel = () => $('#npanel .nptitel');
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
