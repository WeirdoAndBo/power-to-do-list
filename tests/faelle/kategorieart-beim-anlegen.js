// Neue Kategorie: Art (To-Do oder Bibliothek) oben wählen, wie in den Einstellungen der Kategorie.
test('Neue Kategorie: Art oben wählbar, voreingestellt „To-Do“', async () => {
 try {
  await bibApp(() => {});
  const bereichId = saved().tasks.K5.cat;
  const neue = name => saved().cats.find(b => b.id === bereichId).subs.find(k => k.name === name);
  const oeffnen = async () => {
   win.eval(`kategorieDialog('${bereichId}')`);
   await sleep(80);
   expect($('#modal .ovkname').textContent === 'Kategorie: To-Do', 'Voreingestellt ist: ' + $('#modal .ovkname').textContent);
  };
  const anlegen = async name => {
   $('#modal [name=name]').value = name;
   await click('#modal [data-v="ok"]');
   await sleep(80);
  };
  await oeffnen();
  await anlegen('Aufgaben neu');
  expect(neue('Aufgaben neu') && !neue('Aufgaben neu').bibliothek, 'Ohne Auswahl entsteht keine To-Do-Kategorie');
  await oeffnen();
  expect($('#modal .icons').getBoundingClientRect().height > 0, 'Symbolauswahl fehlt bei „To-Do“');
  await click('#modal .ovkbtn');
  await click('#modal .ovkmenu [data-kind="bib"]');
  expect($('#modal .ovkmenu').hidden && $('#modal .ovkname').textContent === 'Kategorie: Bibliothek', 'Wahl „Bibliothek“ steht nicht oben');
  expect($('#modal .icons').getBoundingClientRect().height === 0, 'Symbol ist bei „Bibliothek“ noch wählbar');
  await anlegen('Wissen neu');
  expect(neue('Wissen neu').bibliothek === true, 'Kategorie ist keine Bibliothek');
 } finally {
  await freshApp();
 }
});
