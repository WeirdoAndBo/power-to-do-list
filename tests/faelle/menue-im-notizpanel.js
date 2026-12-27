// Das Menü ⋯ von To-Dos, Listen und Themenkarten steht im Notizpanel und öffnet das Overlay von dort nach oben.
// Der Bearbeitungsmodus (Doppeltipp) hat nur noch Textfeld und Mülleimer.
test('Menü ⋯ im Notizpanel: rechts auf Höhe des Namens neben ×, öffnet die Einstellungen (To-Do, Liste, Themenkarte)', async () => {
 const breite = frame.style.width;
 await freshApp();
 try {
  for (const width of ['390px', '1200px']) {
   frame.style.width = width;
   frame.style.maxWidth = 'none';
   await sleep(150);
   await zeige(false);
   win.eval(`getTask('K5').t = 'Buchhaltung'; getTask('ex').t = '1. Milch 2. Brot'; ensureList(getTask('ex')); save(); render()`);
   for (const [was, ziel] of [['To-Do', () => titleOf('b')], ['Liste', () => titleOf('ex')], ['Themenkarte', () => $('#acc .tc[data-id="K5"] .chd .t')]]) {
    const wo = `${was}, ${width}`;
    const vorher = win.eval('snapshot()');
    await plusLinien(ziel());
    const name = $('#npanel .nptitel'), knopf = $('#npanel.on .npmenu');
    expect(knopf, `⋯ fehlt im Panel (${wo})`);
    const n = name.getBoundingClientRect(), k = knopf.getBoundingClientRect(), x = $('#npanel .npclose').getBoundingClientRect();
    expect(k.left >= n.right && x.left >= k.right && x.left - k.right <= 16 && Math.abs((k.top + k.bottom) / 2 - (n.top + n.bottom) / 2) <= 4, `⋯ steht nicht zwischen Name und × auf einer Höhe (${wo})`);
    const text = name.textContent;
    await click(knopf);
    expect(modalOpen() && $('#modal [name=text]').value === text, `Einstellungen gehören nicht zu „${text}“ (${wo})`);
    expect($('#modal .box.npauf') && !$('#npanel.on') && !$('.eline'), `Overlay fährt nicht hoch oder das Panel bleibt offen (${wo})`);
    await ovCancel();
    await sleep(450);
    expect(!modalOpen() && !$('#npanel.on') && !$('.eline'), `Nach dem Schließen ist noch etwas offen (${wo})`);
    expect(win.eval('snapshot()') === vorher, `Öffnen und Abbrechen ändert etwas (${wo})`);
   }
  }
 } finally {
  frame.style.width = breite;
  frame.style.maxWidth = '';
  await freshApp();
 }
});
test('Bearbeitungsmodus nur mit Textfeld und Mülleimer, ⋯ im Panel sichert vorher Text und Notiz', async () => {
 await freshApp();
 await zeige(false);
 win.eval(`getTask('K5').t = 'Buchhaltung'; save(); render()`);
 const kopf = () => $('#acc .tc[data-id="K5"] .chd');
 await dblclick(kopf().querySelector('.t'));
 expect(kopf().querySelector('.tinput') && kopf().querySelector('.editdel') && !kopf().querySelector('.editdots'), 'Kartenkopf: nicht genau Textfeld und Mülleimer');
 await pressKey(kopf().querySelector('.tinput'), 'Escape');
 await dblclick(titleOf('b'));
 const item = $('.titem[data-id="b"]');
 expect(item.querySelector('.tinput') && item.querySelector('.editdel') && !item.querySelector('.editdots'), 'To-Do: nicht genau Textfeld und Mülleimer');
 item.querySelector('.tinput').value = 'Neuer Text';
 await click('#npanel .npmenu');
 expect(saved().tasks.b.t === 'Neuer Text' && $('#modal [name=text]').value === 'Neuer Text', 'Getippter Text geht beim Öffnen verloren');
 await ovCancel();
 expect(saved().tasks.b.t === 'Neuer Text', '„Abbrechen“ verwirft den vorher geänderten Text');
 await sleep(500);
 await plusLinien(titleOf('b'));
 const feld = $('#npanel textarea');
 feld.focus();
 feld.value = 'Neue Notiz';
 await click('#npanel .npmenu');
 expect(saved().tasks.b.note === 'Neue Notiz' && $('#modal [name=note]').value === 'Neue Notiz', 'Getippte Notiz geht beim Öffnen verloren');
 await ovCancel();
 await freshApp();
});
