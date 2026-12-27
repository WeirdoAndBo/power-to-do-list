// Listen in einer Bibliothek: Punkte lassen sich ab- und anhaken, die Liste selbst und normale Einträge nicht.
test('Liste in der Bibliothek: Punkte abhaken und anhaken, sonst keine Kästchen', async () => {
 try {
  await bibApp(d => { d.tasks.K5.bibliothek = true; });
  const id = bibIds()[0];
  win.eval(`{ const c = getTask('K5'); const l = insertTodo('Liste: Packen', c, 'at', '');
   ['Zelt', 'Lampe', 'Seil'].forEach(t => addListItem(l, t)); save(); render(); }`);
  const list = () => todos().find(t => t.t === 'Liste: Packen');
  const row = () => $(`.titem[data-id="${list().id}"]`);
  const punkt = name => list().list.find(p => p.t === name);
  const box = name => row().querySelector(`.lcheck[data-i="${punkt(name).id}"]`);
  expect(row().querySelectorAll('.lcheck').length === 3, 'Listenpunkte haben keine Kästchen');
  expect(row().querySelector('span.ring') && !row().querySelector('button.check'), 'Der Ring fehlt oder hakt die ganze Liste ab');
  expect($(`.titem[data-id="${id}"] .bibdot`) && !$(`.titem[data-id="${id}"] .check`), 'Normaler Eintrag hat ein Kästchen');
  expect($('.tc[data-id="K5"] > .cardspine .books') && !$('.tc[data-id="K5"] > .chd .check'), 'Themenkarte hat ein Kästchen');
  await click(box('Zelt'));
  expect(punkt('Zelt').done && box('Zelt').closest('.litem').classList.contains('ldone'), 'Punkt ist nicht abgehakt');
  expect(row().querySelector('.lcount').textContent === '1/3' && row().querySelectorAll('.rdone').length === 1, 'Fortschritt stimmt nicht');
  win.eval(`toggleDone('${list().id}'); toggleToday('${list().id}')`);
  await sleep(60);
  expect(!list().done && !list().today, 'Liste ließ sich als Ganzes abhaken oder einplanen');
  // Listenart: Anhakliste
  win.eval(`itemOverlay('${list().id}', 'lmode')`);
  await sleep(80);
  await click('#modal [name=lmode][value=pick]');
  await ovOk();
  expect(list().listMode === 'pick' && box('Zelt').closest('.litem').classList.contains('lon'), 'Anhakliste gilt in der Bibliothek nicht');
  await click(box('Zelt'));
  expect(!punkt('Zelt').done, 'Haken ließ sich nicht wieder entfernen');
 } finally {
  await freshApp();
 }
});
