// Notizpanel mit dem Finger nach oben ziehen öffnet dieselben Einstellungen wie ⋯.
async function notizZug(el, wege, pause = 0) {
 const r = el.getBoundingClientRect();
 const x = r.left + 30, y = r.top + r.height / 2;
 const send = (type, dy) => {
  const touch = new win.Touch({ identifier: 1, target: el, clientX: x, clientY: y - dy });
  const list = type === 'touchend' ? [] : [touch];
  el.dispatchEvent(new win.TouchEvent(type, { bubbles: true, cancelable: true, composed: true, touches: list, targetTouches: list, changedTouches: [touch] }));
 };
 send('touchstart', 0);
 for (const dy of wege) { await sleep(30); send('touchmove', dy); }
 await sleep(pause);
 send('touchend', wege.at(-1));
}
test('Notizpanel hochziehen öffnet die Einstellungen, ein kleines Stück ändert nichts (To-Do, Liste, Themenkarte)', async () => {
 const breite = frame.style.width;
 await freshApp();
 try {
  frame.style.width = '390px';
  await sleep(150);
  await zeige(false);
  win.eval(`getTask('K5').t = 'Buchhaltung'; getTask('ex').t = '1. Milch 2. Brot'; ensureList(getTask('ex')); save(); render()`);
  for (const [was, ziel] of [['To-Do', () => titleOf('b')], ['Liste', () => titleOf('ex')], ['Themenkarte', () => $('#acc .tc[data-id="K5"] .chd .t')]]) {
   const vorher = win.eval('snapshot()');
   await plusLinien(ziel());
   const name = $('#npanel .nptitel').textContent, linien = $$('.eline').length;
   // Kleines Stück, angehalten, losgelassen: zurück zum Panel
   await notizZug($('#npanel .nptitel'), [10, 30, 40], 150);
   await sleep(450);
   expect(!modalOpen() && $('#npanel.on') && $('#npanel .nptitel').textContent === name && $$('.eline').length === linien, `Nach kurzem Ziehen steht das Panel nicht wieder da (${was})`);
   // Weit gezogen, aber mit Schwung wieder nach unten
   await notizZug($('#npanel .nptitel'), [50, 200, 120]);
   await sleep(450);
   expect(!modalOpen() && $('#npanel.on'), `Zurückschieben schließt die Einstellungen nicht (${was})`);
   // Weit gezogen: Das Overlay folgt dem Finger und bleibt offen
   const oben = $('#npanel').getBoundingClientRect().top;
   const zug = notizZug($('#npanel .nptitel'), [20, 100, 150], 200);
   await sleep(200);
   expect(Math.abs(oben - 150 - $('#modal .box').getBoundingClientRect().top) <= 2, `Overlay folgt dem Finger nicht (${was})`);
   await zug;
   await sleep(450);
   const box = $('#modal .box');
   expect(modalOpen() && $('#modal [name=text]').value === name && !$('#npanel.on'), `Einstellungen sind nicht offen (${was})`);
   expect(box.getBoundingClientRect().top <= 12 && !box.style.transform && !box.matches('.npzug, .nplos') && !$('#modal').style.getPropertyValue('--zug'), `Overlay fährt nicht ganz auf (${was})`);
   await ovCancel();
   await sleep(450);
   expect(win.eval('snapshot()') === vorher, `Ziehen und Abbrechen ändert etwas (${was})`);
  }
 } finally {
  frame.style.width = breite;
  await freshApp();
 }
});
test('Notizpanel hochziehen: lange Notiz scrollt und klappt wie bisher, Getipptes wird gesichert', async () => {
 const breite = frame.style.width;
 await freshApp();
 try {
  frame.style.width = '390px';
  await sleep(150);
  await zeige(false);
  win.eval(`getTask('b').note = Array.from({ length: 40 }, (_, i) => 'Zeile ' + (i + 1)).join('\\n'); save(); render()`);
  await plusLinien(titleOf('b'));
  await sleep(300);
  await notizZug($('#npanel .noteview'), [50, 150, 250]);
  await sleep(400);
  expect(!modalOpen() && $('#npanel.on'), 'Wischen in einer langen Notiz öffnet die Einstellungen, statt zu scrollen');
  await click('#npanel .nptitel');
  expect($('#npanel.npklein'), 'Tipp auf den Namen klappt die Notiz nicht ein');
  await notizZug($('#npanel .noteview'), [50, 150, 250]);
  await sleep(400);
  expect(modalOpen(), 'Eingeklappte Notiz lässt sich nicht hochziehen');
  await ovCancel();
  await sleep(500);
  await plusLinien(titleOf('b'));
  await click('#npanel .nptitel');
  expect(!$('#npanel.npklein'), 'Tipp auf den Namen klappt die Notiz nicht wieder aus');
  await notizZug($('#npanel .nptitel'), [50, 150, 250]);
  await sleep(400);
  expect(modalOpen(), 'Am Namen lässt sich eine lange Notiz nicht hochziehen');
  await ovCancel();
  await sleep(500);
  await plusLinien(titleOf('ex'));
  const feld = $('#npanel textarea');
  feld.focus();
  feld.value = 'Neue Notiz';
  await notizZug(feld, [50, 150, 250]);
  await sleep(400);
  expect(saved().tasks.ex.note === 'Neue Notiz' && modalOpen() && $('#modal [name=note]').value === 'Neue Notiz', 'Getippte Notiz geht beim Hochziehen verloren');
  await ovCancel();
 } finally {
  frame.style.width = breite;
  win.localStorage.removeItem('powerliste-notiz-klein');
  await freshApp();
 }
});
