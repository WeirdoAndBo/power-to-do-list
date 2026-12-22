// „Du bist grade blockiert?“: Feld für ein neues To-Do zwischen der Liste von heute und der Pause.
test('Fokusmodus: „blockiert“ nimmt ein neues To-Do auf, danach kommt das blockierte zurück', async () => {
 for (const id of ['f1', 'FW']) {
  await fokusMitFrage(id, 'leicht');
  const titel = fokusTitel();
  const zeilen = $$('#fokus .fkkarten>li');
  expect(zeilen.at(-2).querySelector('.fkneu .fkneuplus svg') && zeilen.at(-1).querySelector('.fkpause'), 'Feld mit „+“ steht nicht zwischen dem letzten To-Do und der Pause');
  expect(win.getComputedStyle($('#fokus .fkneu')).borderTopStyle === 'dashed', 'Feld ist nicht gestrichelt');
  await fokusEintrag('   ');
  expect(fokusTitel() === titel, 'Leerer Eintrag ändert etwas');
  await fokusEintrag('Müll rausbringen');
  const neu = nachText('Müll rausbringen');
  expect(neu && neu.today && fokusTitel() === 'Müll rausbringen', 'Neues To-Do steht nicht für heute im Fokus: ' + fokusTitel());
  const ort = win.eval(`(c => [c.cat, c.area, eingangOf(getBereich(c.cat))])(cardOf(getTask('${neu.id}')))`);
  expect(ort[0] === saved().tasks.FW.cat && ort[1] === ort[2], 'Neues To-Do liegt nicht in der Sammlung des Bereichs: ' + ort);
  expect(Object.values(saved().tasks).every(t => !t.today || t.id === neu.id || (t.todayOrder ?? 1e12) < (neu.todayOrder ?? 1e12)), 'Neues To-Do steht nicht unten im Tagesplan');
  await click('#fokus [data-fk="undo"]');
  expect(!nachText('Müll rausbringen') && fokusTitel() === titel && $('#fokus .fkneu'), 'Rückgängig nimmt das neue To-Do nicht zurück');
  await fokusEintrag('Müll rausbringen');
  await click('#fokus [data-fk="done"]');
  await sleep(900);
  expect(nachText('Müll rausbringen').done && fokusTitel() === titel, 'Danach kommt nicht das Blockierte zurück: ' + fokusTitel());
 }
 await freshApp();
});
