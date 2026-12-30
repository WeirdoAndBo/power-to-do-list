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
 expect(menueTitel() === 'Menü' && !$('.ctxmenu'), 'Das Menü ist kein Panel');
 expect(box.top === 0 && Math.abs(box.right - doc.documentElement.clientWidth) <= 1, 'Panel steht nicht rechts');
 expect($('.wrap .cat').getBoundingClientRect().right <= box.left, 'Die Liste macht keinen Platz');
 expect(!$('#modal .mback'), 'Bei den Menüpunkten braucht es keinen Pfeil zurück');
 const punkte = $$('#modal .mpunkt[data-v]').map(b => b.dataset.v);
 expect(punkte.length >= 6, 'Es fehlen Menüpunkte: ' + punkte);
 for (const punkt of punkte) {
  await click(`#modal [data-v="${punkt}"]`);
  await sleep(300);
  const r = $('#modal .box').getBoundingClientRect();
  expect(menueTitel() !== 'Menü' && Math.abs(r.left - box.left) <= 1 && Math.abs(r.width - box.width) <= 1, punkt + ': Inhalt steht nicht an derselben Stelle');
  $('#modal .box').scrollTop = 9999;
  const zurueck = $('#modal .mback')?.getBoundingClientRect(), zu = $('#modal .mclose')?.getBoundingClientRect();
  expect(zurueck && zu && zurueck.top >= 0 && zurueck.bottom < 70 && zu.top >= 0 && zu.bottom < 70 && zurueck.left < zu.left, punkt + ': Pfeil oder × ist nicht oben zu sehen');
  expect($('#modal .box').scrollWidth <= $('#modal .box').clientWidth + 1, punkt + ': Inhalt ist zu breit');
  await click('#modal .mback');
  await sleep(50);
  expect(menueTitel() === 'Menü', punkt + ': Der Pfeil führt nicht zu den Menüpunkten');
 }
 await click('#modal .mclose');
 await sleep(300);
 expect(!modalOpen() && !doc.body.classList.contains('rhseite'), '× schließt nicht alles');
}));
test('Menü ⋯ am Desktop: Pfeil geht eine Ebene zurück, × schließt auch tiefer alles', () => menueInBreite('1200px', async () => {
 await click(menueKnopf());
 await click('#modal [data-v="backup"]');
 await click('#modal [data-v="frueher"]');
 await sleep(200);
 expect(/Früheren Stand/.test(menueTitel()), 'Früheren Stand zurückholen fehlt');
 await click('#modal .mback');
 await sleep(50);
 expect(menueTitel() === 'Datensicherung', 'Pfeil führt nicht zur Datensicherung');
 await click('#modal .mback');
 await sleep(50);
 await click('#modal [data-v="sync"]');
 await click('#modal [data-v="help"]');
 await sleep(50);
 await click('#modal .mback');
 await sleep(50);
 expect(menueTitel() === 'Synchronisation', 'Pfeil führt nicht zur Synchronisation');
 await click('#modal [data-v="help"]');
 await sleep(50);
 await click('#modal .mclose');
 await sleep(300);
 expect(!modalOpen(), '× in der Hilfe schließt nicht alles');
}));
test('Menü ⋯ am Desktop: Schalter wirken, ohne das Panel zu schließen', () => menueInBreite('1200px', async () => {
 await click(menueKnopf());
 const vorher = !!saved().anim;
 await click('#modal [data-act="anim"]');
 expect(saved().anim === !vorher && $('#modal [data-act="anim"]')?.getAttribute('aria-checked') === String(!vorher), 'Animationen lassen sich nicht umschalten');
 await click('#modal [data-act="anim"]');
 expect(modalOpen(), 'Das Panel ist zugegangen');
}));
test('Menü ⋯ am Handy: weiter das kleine Menü und Overlays ohne Pfeil', () => menueInBreite('390px', async () => {
 await click(menueKnopf());
 expect($('.ctxmenu.appmenu') && !modalOpen(), 'Kleines Menü fehlt');
 await click('.ctxmenu [data-act="about"]');
 expect(modalOpen() && !$('#modal .mback') && !doc.body.classList.contains('rhseite'), 'Am Handy steht es im Panel');
}));
