// Die Sammlung lässt sich nicht löschen, nur im Menü des Bereichs ausblenden. Ausgeblendet nimmt sie weiter Neues auf
// und ist über das Menü am Pfeil (lange drücken) erreichbar.
async function mitSammlung(width) {
 frame.style.width = width;
 const d = testData();
 d.view = 'baum';
 d.cats[0].subs.push({ id: 'sam', name: 'Sammlung', icon: 'inbox', inbox: true });
 localStorage.setItem(KEY, JSON.stringify(d));
 await loadApp();
}
const samSpalte = () => $('#cols > .col[data-area="sam"]');
const samDaten = () => saved().cats[0].subs.find(k => k.id === 'sam');
async function samAufraeumen() {
 frame.style.width = '';
 await sleep(200);
 await freshApp();
}
// Lange auf den Pfeil drücken und den Eintrag der Sammlung im Menü liefern
async function samImPfeilmenue() {
 const arrow = $('.cat.open .colarrow.next');
 pointer(arrow, 'pointerdown', 5, 5, 'touch');
 await sleep(550);
 pointer(arrow, 'pointerup', 5, 5, 'touch');
 arrow.click();
 await sleep(60);
 const item = [...doc.querySelectorAll('.ctxmenu button')].find(b => b.textContent.includes('Sammlung'));
 expect(item, 'Sammlung fehlt im Menü am Pfeil');
 return item;
}
test('Sammlung lässt sich nicht löschen, andere Kategorien schon', async () => {
 try {
  await mitSammlung('1100px');
  const head = await katEdit('sam');
  expect(!head.querySelector('.editdel'), 'Mülleimer an der Sammlung');
  await click(head.querySelector('.editdots'));
  expect(!$('#modal [data-sec="del"]') && $('#modal [data-ov="sammlung"]'), 'Overlay der Sammlung: Löschen statt Ausblenden');
  await ovCancel();
  win.eval(`removeKategorie('arbeit', 'sam', false)`);
  expect(samDaten(), 'Sammlung wurde gelöscht');
  expect((await katEdit('orga')).querySelector('.editdel'), 'Mülleimer fehlt an einer anderen Kategorie');
 } finally { await samAufraeumen(); }
});
test('Handy: Sammlung im Menü des Bereichs ausblenden, über den Pfeil ansehen, wieder einblenden', async () => {
 try {
  await mitSammlung('390px');
  await bereichActions('arbeit');
  expect($('#modal [data-ov="sammlung"]').textContent.trim() === 'Sammlung ausblenden', 'Beschriftung falsch');
  await ovAct('sammlung');
  expect(samDaten().hidden && !samSpalte(), 'Sammlung ist nicht ausgeblendet');
  await loadApp();
  expect(samDaten().hidden && !samSpalte(), 'Sammlung ist nach dem Neustart wieder da');
  expect(win.eval(`eingangOf(getBereich('arbeit'))`) === 'sam', 'Neues landet nicht mehr in der Sammlung');
  // Ansehen: Spalte ist da und aktuell, die Einstellung bleibt
  await click(await samImPfeilmenue());
  expect(samSpalte() && samDaten().hidden, 'Sammlung ist über den Pfeil nicht erreichbar oder dauerhaft eingeblendet');
  expect(win.eval('currentPlace()') === 'arbeit|sam', 'Die Sammlung ist nicht die aktuelle Spalte');
  // Tagesplan und zurück: wieder ausgeblendet
  win.eval(`setView('heute')`);
  win.eval(`setView('baum')`);
  await sleep(60);
  expect(!samSpalte(), 'Sammlung bleibt nach dem Wechsel stehen');
  await bereichActions('arbeit');
  expect($('#modal [data-ov="sammlung"]').textContent.trim() === 'Sammlung einblenden', 'Beschriftung falsch');
  await ovAct('sammlung');
  expect(!samDaten().hidden && samSpalte(), 'Sammlung kommt nicht wieder');
 } finally { await samAufraeumen(); }
});
test('Desktop: Neues über den „+“-Knopf landet in der ausgeblendeten Sammlung', async () => {
 try {
  await mitSammlung('1100px');
  win.eval(`setSammlungShown('arbeit', false)`);
  await click('#fab .fabbtn');
  const input = $('#fabpanel .fabin[data-cat="arbeit"]');
  input.value = 'Kommt von woanders';
  await pressKey(input, 'Enter');
  const neu = todos().find(t => t.t === 'Kommt von woanders');
  expect(neu && where(neu).area === 'sam' && !samSpalte(), 'To-Do liegt nicht in der ausgeblendeten Sammlung');
  // Spalten umsortieren lässt die ausgeblendete Sammlung an ihrem Platz
  win.eval(`moveKategorie('arbeit', 'akq', 1)`);
  expect(saved().cats[0].subs.map(k => k.id).join() === 'fin,akq,orga,sam', 'Reihenfolge falsch: ' + saved().cats[0].subs.map(k => k.id));
 } finally { await samAufraeumen(); }
});
test('Früher gelöschte Sammlung kommt über „Sammlung einblenden“ zurück', async () => {
 try {
  frame.style.width = '1100px';
  await freshApp();
  expect(!saved().cats[0].subs.some(k => k.inbox), 'Testliste hat schon eine Sammlung');
  win.eval(`toggleSammlung('arbeit')`);
  expect(saved().cats[0].subs[0].inbox && !saved().cats[0].subs[0].hidden, 'Sammlung wurde nicht neu angelegt');
 } finally { await samAufraeumen(); }
});
