// Menü ⋯ der App (js/app/22-menuepanel.js): am Desktop ein Panel rechts, am Handy das kleine Menü.
async function menueInBreite(width, fn) {
 const breite = frame.style.width;
 frame.style.maxWidth = 'none';
 frame.style.width = width;
 try { await freshApp(); await fn(); } finally {
  if (modalOpen()) $('#modal .mclose')?.click();
  await sleep(300);
  frame.style.width = breite;
  frame.style.maxWidth = '';
  await freshApp();
 }
}
const menueTitel = () => $('#modal h2')?.textContent;
const menueKnopf = () => $$('[data-act="menu"]').find(b => b.offsetParent);
test('Menü ⋯ am Desktop: Punkte im Seitenpanel, jeder Punkt an derselben Stelle, Pfeil führt zurück', () => menueInBreite('1200px', async () => {
 await click(menueKnopf());
 await sleep(350);
 const box = $('#modal .box').getBoundingClientRect();
 expect(!!$('#modal .mpunkte') && !$('.ctxmenu'), 'Das Menü ist kein Panel');
 expect(box.top === 0 && Math.abs(box.right - doc.documentElement.clientWidth) <= 1, 'Panel steht nicht rechts');
 expect($('.wrap .cat').getBoundingClientRect().right <= box.left, 'Die Liste macht keinen Platz');
 expect(!$('#modal .mback'), 'Bei den Menüpunkten braucht es keinen Pfeil zurück');
 const punkte = $$('#modal .mpunkt[data-v]').map(b => b.dataset.v);
 expect(punkte[0] === 'about' && punkte[1] === 'anleitung', 'Reihenfolge: ' + punkte);
 expect(punkte.length === 6, 'Es sind nicht die sechs Menüpunkte: ' + punkte);
 for (const punkt of punkte) {
  await click(`#modal [data-v="${punkt}"]`);
  await sleep(300);
  const r = $('#modal .box').getBoundingClientRect();
  expect(!$('#modal .mpunkte') && Math.abs(r.left - box.left) <= 1 && Math.abs(r.width - box.width) <= 1, punkt + ': Inhalt steht nicht an derselben Stelle');
  $('#modal .box').scrollTop = 9999;
  const zurueck = $('#modal .mback')?.getBoundingClientRect(), zu = $('#modal .mclose')?.getBoundingClientRect();
  expect(zurueck && zu && zurueck.top >= 0 && zurueck.bottom < 70 && zu.top >= 0 && zu.bottom < 70 && zurueck.left < zu.left, punkt + ': Pfeil oder × ist nicht oben zu sehen');
  expect($('#modal .box').scrollWidth <= $('#modal .box').clientWidth + 1, punkt + ': Inhalt ist zu breit');
  await click('#modal .mback');
  await sleep(50);
  expect(!!$('#modal .mpunkte'), punkt + ': Der Pfeil führt nicht zu den Menüpunkten');
 }
 await click('#modal .mclose');
 await sleep(300);
 expect(!modalOpen() && !doc.body.classList.contains('rhseite'), '× schließt nicht alles');
}));
test('Menü ⋯ am Desktop: Pfeil geht eine Ebene zurück, × schließt auch tiefer alles', () => menueInBreite('1200px', async () => {
 await click(menueKnopf());
 await click('#modal [data-v="backup"]');
 win.eval('KOPIEN.all = async () => [{ id: Date.now(), text: snapshot(), lost: 5 }]');
 await click('#modal [data-sec="frueher"] .acch');
 await sleep(100);
 await click('#modal .rhrow');
 await sleep(200);
 expect(/^Heute/.test(menueTitel()), 'Der gewählte Stand fehlt');
 await click('#modal .mback');
 await sleep(50);
 expect(menueTitel() === 'Datensicherung', 'Pfeil führt nicht zur Datensicherung');
 expect($('#modal [data-sec="frueher"] .acch').getAttribute('aria-expanded') === 'true', 'Der Punkt ist nicht mehr aufgeklappt');
 await click('#modal .mback');
 await sleep(50);
 await click('#modal [data-v="sync"]');
 await click('#modal [data-v="help"]');
 await sleep(50);
 await click('#modal .mback');
 await sleep(50);
 expect(menueTitel() === 'Synchronisation' && $('#modal [data-sec="geraete"] .acch').getAttribute('aria-expanded') === 'true', 'Pfeil führt nicht zur aufgeklappten Synchronisation');
 await click('#modal [data-v="help"]');
 await sleep(50);
 await click('#modal .mclose');
 await sleep(300);
 expect(!modalOpen(), '× in der Hilfe schließt nicht alles');
}));
test('Menü ⋯ am Handy: weiter das kleine Menü und Overlays ohne Pfeil', () => menueInBreite('390px', async () => {
 await click(menueKnopf());
 expect($('.ctxmenu.appmenu') && !modalOpen(), 'Kleines Menü fehlt');
 await click('.ctxmenu [data-act="about"]');
 expect(modalOpen() && !$('#modal .mback') && !doc.body.classList.contains('rhseite'), 'Am Handy steht es im Panel');
}));
