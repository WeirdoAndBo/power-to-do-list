// Ein Tipp auf den Text eines To-Dos zeigt nur die „+“-Linien (davor, danach, parallel). Doppeltipp öffnet den
// Bearbeitungsmodus mit Textfeld, ⋯ und Mülleimer, ohne die Linien. Übersicht und Tagesplan, Handy und Desktop.
test('Ein Tipp zeigt nur die „+“-Linien, Doppeltipp nur das Bearbeiten', async () => {
 const breite = frame.style.width;
 await freshApp();
 try {
  for (const width of ['390px', '1200px']) {
   frame.style.width = width;
   frame.style.maxWidth = 'none';
   await sleep(150);
   await zeige(false);
   for (const ansicht of ['Übersicht', 'Tagesplan']) {
    if (ansicht === 'Tagesplan') {
     win.eval(`setToday('b', true); save(); setView('heute')`);
     await sleep(100);
    }
    const wo = `${ansicht}, ${width}`;
    const item = () => $('#acc .titem[data-id="b"]:not(.mirror)');
    const text = () => item().querySelector('.t');
    const vorher = win.eval('snapshot()');
    await plusLinien(text());
    expect($$('.eline').length === 3 && item().previousElementSibling.matches('.ebefore') && item().nextElementSibling.matches('.eafter'), `Die drei Linien stehen nicht um das To-Do (${wo})`);
    expect(!$('.tinput:not(.linput)') && !$('.editdots, .editdel') && !modalOpen(), `Ein Tipp zeigt mehr als die Linien (${wo})`);
    // Tipp auf ein anderes To-Do: Linien ziehen um
    const anderes = $$('#acc .titem:not(.mirror)').find(x => x.dataset.id !== 'b');
    if (anderes) {
     const id = anderes.dataset.id;
     await plusLinien(anderes.querySelector('.t'));
     expect($$('.eline').length === 3 && $('.ebefore').nextElementSibling.dataset.id === id, `Linien ziehen nicht zum anderen To-Do um (${wo})`);
     await plusLinien(text());
    }
    // Doppeltipp bei offenen Linien: nur noch der Bearbeitungsmodus
    await sleep(100);
    await dblclick(text());
    expect(!$('.eline'), `Beim Bearbeiten stehen noch „+“-Linien da (${wo})`);
    expect(item().querySelector('.tinput') && !item().querySelector('.editdots') && item().querySelector('.editdel'), `Nicht genau Textfeld und Mülleimer (${wo})`);
    await sleep(450);
    expect(!$('.eline') && item().querySelector('.tinput'), `Nach dem Doppeltipp kommen doch noch Linien (${wo})`);
    await pressKey(item().querySelector('.tinput'), 'Escape');
    expect(win.eval('snapshot()') === vorher, `Tippen allein ändert etwas (${wo})`);
   }
  }
 } finally {
  frame.style.width = breite;
  frame.style.maxWidth = '';
  await freshApp();
 }
});
test('„+“-Linien gehen weg: noch ein Tipp, Tipp daneben, Escape', async () => {
 await freshApp();
 await zeige(false);
 const text = () => titleOf('b');
 await plusLinien(text());
 await plusLinien(text());
 expect(!$('.eline'), 'Zweiter langsamer Tipp auf den Text schließt die Linien nicht');
 await plusLinien(text());
 expect($('.eline'), 'Linien gehen danach nicht wieder auf');
 await plusLinien($('header') || doc.body);
 expect(!$('.eline'), 'Tipp daneben schließt die Linien nicht');
 await plusLinien(text());
 await pressKey(text(), 'Escape');
 expect(!$('.eline'), 'Escape schließt die Linien nicht');
 await freshApp();
});
test('„+“-Linien bleiben stehen, wenn sich die Ansicht von allein neu baut', async () => {
 await freshApp();
 await zeige(false);
 for (const ansicht of ['Übersicht', 'Tagesplan']) {
  if (ansicht === 'Tagesplan') {
   win.eval(`setToday('b', true); save(); setView('heute')`);
   await sleep(100);
  }
  await plusLinien($('#acc .titem[data-id="b"]:not(.mirror) .t'));
  win.eval('renderInBackground()');
  expect($$('.eline').length === 3 && $('.ebefore').nextElementSibling.dataset.id === 'b', `Linien verschwinden beim Neuaufbau (${ansicht})`);
  // Sie funktionieren danach noch, und das Feld bleibt allein stehen
  await click('.eline.ebefore');
  expect($('.tinsrow .tinput') && !$('.eline'), `Linie öffnet nach dem Neuaufbau kein Feld (${ansicht})`);
  await pressKey($('.tinsrow .tinput'), 'Escape');
  expect(!$('.eline'), `Linien kommen nach dem Eingabefeld wieder (${ansicht})`);
 }
 // Nach einem Tipp daneben kommen sie auch beim Neuaufbau nicht zurück
 await plusLinien($('#acc .titem[data-id="b"]:not(.mirror) .t'));
 await click($('header') || doc.body);
 win.eval('renderInBackground()');
 expect(!$('.eline'), 'Linien kommen nach einem Tipp daneben wieder');
 await freshApp();
});
test('„+“-Knöpfe bündig: davor und danach mit dem Text, parallel mit dem Kreis', async () => {
 const breite = frame.style.width;
 await freshApp();
 try {
  for (const width of ['390px', '1200px']) {
   frame.style.width = width;
   frame.style.maxWidth = 'none';
   await sleep(150);
   await zeige(false);
   for (const ansicht of ['Übersicht', 'Tagesplan']) {
    if (ansicht === 'Tagesplan') {
     win.eval(`setToday('b', true); save(); setView('heute')`);
     await sleep(100);
    }
    // b und das nächste To-Do derselben Ansicht, in der Übersicht auch ein eingerücktes, falls es eines gibt
    const ids = new Set(['b', $('#acc .titem[style*="--d"]:not(.mirror)')?.dataset.id].filter(Boolean));
    for (const id of ids) {
     const item = $(`#acc .titem[data-id="${id}"]:not(.mirror)`);
     await plusLinien(item.querySelector('.t'));
     const x = el => el.getBoundingClientRect().left;
     const schrift = doc.createRange();
     schrift.selectNodeContents(item.querySelector('.t'));
     const textX = x(schrift);
     const soll = { before: textX, after: textX, parallel: x(item.querySelector('.check')) };
     for (const [art, wert] of Object.entries(soll)) {
      const ist = x($(`.eline.e${art} em`));
      expect(Math.abs(ist - wert) < 1, `${art} steht bei ${ist} statt ${wert} (${id}, ${ansicht}, ${width})`);
     }
    }
   }
  }
 } finally {
  frame.style.width = breite;
  frame.style.maxWidth = '';
  await freshApp();
 }
});
test('Tipp auf einen Weblink im Text öffnet nur den Link, daneben kommen die „+“-Linien', async () => {
 await freshApp();
 await zeige(false);
 win.eval(`getTask('b').t = 'Regal ansehen ikea.de'; save(); render()`);
 const auf = [];
 win.open = url => { auf.push(url); return null; };
 await plusLinien($('.titem[data-id="b"]:not(.mirror) a.weblink'));
 expect(auf.length === 1 && !$('.eline'), 'Tipp auf den Link öffnet ihn nicht oder zeigt auch die Linien');
 await sleep(100);
 await plusLinien(titleOf('b'));
 expect(auf.length === 1 && $$('.eline').length === 3, 'Tipp neben den Link zeigt die Linien nicht');
 await freshApp();
});
test('Langsamer Doppeltipp, der auf einer eben erschienenen Linie landet, bearbeitet', async () => {
 await freshApp();
 await zeige(false);
 titleOf('b').click();
 while (!$('.eline')) await sleep(5);
 $('.eline.ebefore').click();
 await sleep(30);
 expect(!$('.tinsrow') && $('.titem[data-id="b"] .tinput'), 'Statt zu bearbeiten wird ein To-Do davor angelegt');
 await pressKey($('.titem[data-id="b"] .tinput'), 'Escape');
 await freshApp();
});
