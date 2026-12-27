// Seitenpanel am Desktop (Test, js/app/19-seitenpanel.js): Ein Klick auf den Text zeigt rechts über die volle Höhe Notiz und
// alle Einstellungen. Am Handy bleibt das Notizpanel unten. Die übrigen Tests laufen mit ausgeschaltetem Seitenpanel.
const seiteFeld = name => $(`#npanel.on .npseite [name="${name}"]`);
const seiteOffen = () => !!$('#npanel.on.npseitig .npseite');
async function seiteStellen(name, value) {
 const field = seiteFeld(name);
 if (!field) throw new Error('Feld fehlt im Seitenpanel: ' + name);
 if (field.type === 'checkbox') field.checked = value; else field.value = value;
 field.dispatchEvent(new win.Event('input', { bubbles: true }));
 field.dispatchEvent(new win.Event('change', { bubbles: true }));
 await sleep(30);
}
async function mitSeite(width, run) {
 const breite = frame.style.width;
 localStorage.removeItem(SEITE_KEY);
 frame.style.maxWidth = 'none';
 frame.style.width = width;
 try {
  await freshApp();
  await zeige(false);
  await run();
 } finally {
  localStorage.setItem(SEITE_KEY, 'aus');
  frame.style.width = breite;
  frame.style.maxWidth = '';
  await freshApp();
 }
}
test('Seitenpanel: Klick zeigt rechts über die volle Höhe Notiz und Einstellungen, die Liste bleibt daneben', async () => {
 for (const width of ['1400px', '1000px', '640px']) await mitSeite(width, async () => {
  win.eval(`getTask('K5').t = 'Buchhaltung'; getTask('b').note = 'Meine Notiz'; save(); render()`);
  const vorher = win.eval('snapshot()');
  for (const [was, ziel] of [['To-Do', () => titleOf('b')], ['Themenkarte', () => $('#acc .tc[data-id="K5"] .chd .t')]]) {
   const wo = `${was}, ${width}`;
   await plusLinien(ziel());
   await sleep(250);
   expect(seiteOffen() && !modalOpen(), `Seitenpanel fehlt (${wo})`);
   const p = $('#npanel').getBoundingClientRect(), W = win.innerWidth;
   expect(p.top === 0 && Math.abs(p.bottom - win.innerHeight) <= 1 && Math.abs(p.right - doc.documentElement.clientWidth) <= 1, `Nicht rechts über die volle Höhe (${wo})`);
   expect(p.width >= 320 && (W < 1100 || p.width >= W / 4 && p.width <= W / 3), `Breite passt nicht: ${p.width} von ${W} (${wo})`);
   expect(seiteFeld('text') && seiteFeld('note') && $$('#npanel .npseite .acc').length >= 4 && seiteFeld('ob'), `Nicht alles auf einen Blick (${wo})`);
   const item = ziel().getBoundingClientRect();
   expect(item.left >= 0 && item.right <= p.left, `Das Angeklickte liegt unter dem Panel (${wo})`);
   const x = $('#npanel .npclose').getBoundingClientRect();
   expect(x.width >= 40 && p.right - x.right <= 16 && x.top <= 16, `× steht nicht oben in der Ecke (${wo})`);
   await click('#npanel .npclose');
   expect(!$('#npanel.on') && !$('.eline') && !doc.body.classList.contains('npseitig'), `Nach × ist noch etwas offen (${wo})`);
  }
  expect(win.eval('snapshot()') === vorher, `Ansehen ändert etwas (${width})`);
 });
});
test('Seitenpanel: am Handy bleibt das Notizpanel unten', async () => {
 await mitSeite('390px', async () => {
  await plusLinien(titleOf('b'));
  expect($('#npanel.on') && !$('#npanel.npseitig') && !$('.npseite') && $('#npanel .npmenu').offsetParent, 'Am Handy kommt nicht das Notizpanel unten');
 });
});
test('Seitenpanel: Verlassen und Springen speichern, „Abbrechen“ und Escape verwerfen', async () => {
 await mitSeite('1200px', async () => {
  await plusLinien(titleOf('b'));
  await seiteStellen('text', 'Neuer Text');
  await seiteStellen('note', 'Neue Notiz');
  const oben = () => seiteFeld('text').getBoundingClientRect().top;
  const ruhig = oben();
  seiteFeld('note').focus();
  expect(oben() === ruhig, 'Beim Schreiben verrutscht der Inhalt');
  await plusLinien(titleOf('ex'));
  expect(saved().tasks.b.t === 'Neuer Text' && saved().tasks.b.note === 'Neue Notiz', 'Springen speichert nicht');
  expect(seiteOffen() && win.eval('seite.id') === 'ex' && $$('.npseite').length === 1, 'Springen zeigt nicht das andere To-Do');
  await seiteStellen('important', true);
  await plusLinien(titleOf('ex'));
  expect(!seiteOffen() && saved().tasks.ex.important === true, 'Noch ein Klick auf den Text schließt nicht oder speichert nicht');
  await undoLast();
  expect(!saved().tasks.ex.important, 'Rückgängig geht nicht');
  await plusLinien(titleOf('b'));
  await seiteStellen('note', 'Mit Kreuz');
  await click('#npanel .npclose');
  expect(saved().tasks.b.note === 'Mit Kreuz', '× speichert nicht');
  for (const wie of ['Abbrechen', 'Escape']) {
   await plusLinien(titleOf('b'));
   await seiteStellen('note', 'Weg damit');
   if (wie === 'Escape') await pressKey(seiteFeld('note'), 'Escape');
   else await click('#npanel .mfoot [data-v=""]');
   expect(!seiteOffen() && saved().tasks.b.note === 'Mit Kreuz', `${wie} verwirft nicht`);
  }
  await plusLinien(titleOf('b'));
  await seiteStellen('text', 'Mit Fertig');
  await click('#npanel .mfoot [data-v="ok"]');
  await sleep(60);
  expect(!seiteOffen() && saved().tasks.b.t === 'Mit Fertig', '„Fertig“ speichert nicht');
 });
});
test('Seitenpanel: Änderungen in der Liste daneben gehen nicht verloren', async () => {
 await mitSeite('1200px', async () => {
  await plusLinien(titleOf('b'));
  await seiteStellen('note', 'Getippt');
  win.eval(`getTask('ex').t = 'Vom anderen Gerät'; getTask('b').important = true; save(); renderInBackground()`);
  await sleep(60);
  expect(seiteFeld('note').value === 'Getippt' && seiteFeld('important').checked, 'Panel gleicht sich nicht an oder vergisst Getipptes');
  await click('#npanel .npclose');
  const t = saved().tasks;
  expect(t.b.note === 'Getippt' && t.b.important && t.ex.t === 'Vom anderen Gerät', 'Speichern überschreibt Änderungen von außen');
  // Abhaken bei offenem Panel mit Getipptem
  await plusLinien(titleOf('ex'));
  await seiteStellen('note', 'Noch schnell');
  await click('.titem[data-id="ex"] .check');
  await sleep(500);
  expect(saved().tasks.ex.done && saved().tasks.ex.note === 'Noch schnell', 'Abhaken und Notiz vertragen sich nicht');
 });
});
test('Seitenpanel: „To-Do danach“ behält sein Eingabefeld, Art und Ort lassen sich umstellen', async () => {
 await mitSeite('1200px', async () => {
  await plusLinien(titleOf('b'));
  await seiteStellen('note', 'Vorher getippt');
  await click('.eline.eafter');
  await sleep(100);
  const feld = $('#acc .tinput');
  expect(feld && saved().tasks.b.note === 'Vorher getippt', 'Eingabefeld ist weg oder Notiz fehlt');
  feld.value = 'Das Nächste';
  await pressKey(feld, 'Enter');
  if ($('#acc .tinput')) await pressKey($('#acc .tinput'), 'Escape');
  expect(todos().some(t => t.t === 'Das Nächste'), 'Neues To-Do fehlt');
  await sleep(500);
  await plusLinien(titleOf('ex'));
  await click('#npanel [data-ov="kindmenu"]');
  await click('#npanel [data-ov="kindpick"][data-kind="list"]');
  await seiteStellen('ob', 'privat');
  const kat = seiteFeld('ok').value;
  await click('#npanel .npclose');
  await sleep(60);
  expect(/^Liste/.test(saved().tasks.ex.t) && where('ex').cat === 'privat' && where('ex').area === kat, 'Art oder Ort nicht übernommen');
 });
});
test('Seitenpanel: Löschen, Fokus und Rechtsklick-Menü', async () => {
 await mitSeite('1200px', async () => {
  titleOf('b').dispatchEvent(new win.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 200, clientY: 300 }));
  await sleep(60);
  expect($('.ctxmenu [data-act="tset"]') && !seiteOffen(), 'Rechtsklick öffnet nicht das Menü');
  await click('.ctxmenu [data-act="tset"]');
  expect(modalOpen(), 'Einstellungen im Menü öffnen nicht das Overlay');
  await ovCancel();
  await plusLinien(titleOf('ex'));
  await click('#npanel .danger .acch');
  await click('#npanel [data-ov="delall"]');
  await sleep(400);
  expect(!saved().tasks.ex && !seiteOffen(), 'Löschen geht nicht');
  await undoLast();
  expect(saved().tasks.ex, 'Löschen lässt sich nicht zurücknehmen');
  await plusLinien(titleOf('ex'));
  await click('#npanel [data-ov="fokus"]');
  await sleep(200);
  expect(win.eval('fokusOpen()') && !seiteOffen(), 'Fokus startet nicht');
 });
});
test('Seitenpanel: Text in der Liste ändern, dann direkt ins Panel klicken lässt es offen', async () => {
 await mitSeite('1200px', async () => {
  await dblclick(titleOf('b'));
  await sleep(500);
  $('#acc .tinput').value = 'In der Liste geändert';
  const knopf = $('#npanel [data-sec=due] .acch');
  knopf.focus();
  knopf.click();
  await sleep(700);
  expect(seiteOffen() && seiteFeld('text').value === 'In der Liste geändert', 'Panel ist zu oder zeigt den alten Text');
  expect($('#npanel [data-sec=due] .acch').getAttribute('aria-expanded') === 'true', 'Aufgeklapptes ist wieder zu');
 });
});
