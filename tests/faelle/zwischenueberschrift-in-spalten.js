// Zwischenüberschriften in den Spalten der Übersicht: Ein Eintrag mit „---“ wird kein To-Do, sondern eine
// Überschrift zwischen den Karten. Sie lässt sich ziehen, bearbeiten und löschen und zieht mit ihrer Kategorie um.
test('Übersicht: Zwischenüberschrift mit „---“ in einer Spalte', async () => {
 const heads = () => saved().colHeads || [];
 const col = area => $(`#acc .col[data-area="${area}"]`);
 const zone = area => col(area).querySelector('.list.zone');
 const order = area => [...zone(area).querySelectorAll('.card, .colsec')].map(el => el.matches('.colsec') ? el.textContent : el.dataset.id);
 const enter = async (area, text) => {
  const field = col(area).querySelector('.colnewin');
  field.value = text;
  await pressKey(field, 'Enter');
 };
 try {
  // breit genug, dass die Spalten nebeneinander stehen
  frame.style.width = '1200px';
  frame.style.maxWidth = 'none';
  await freshApp();
  await zeige(false);
  const before = todoCount();
  await enter('orga', '---Diese Woche');
  expect(todoCount() === before, 'Aus „---Diese Woche“ wurde ein To-Do');
  expect(heads().length === 1 && heads()[0].t === 'Diese Woche' && heads()[0].area === 'orga', 'Nicht gespeichert: ' + JSON.stringify(heads()));
  expect(order('orga').join() === 'K8,Diese Woche', 'Steht nicht unten in der Spalte: ' + order('orga').join());
  // Neues steht darunter
  await enter('orga', 'Neues darunter');
  const fresh = cardIdOf(todos().find(t => t.t === 'Neues darunter').id);
  expect(order('orga').join() === `K8,Diese Woche,${fresh}`, 'Neues To-Do steht nicht unter der Überschrift: ' + order('orga').join());
  // Auch mit dem Filter „Nur Startklares“ zu sehen
  await zeige(true);
  expect(order('orga').includes('Diese Woche'), 'Fehlt mit „Nur Startklares“');
  await zeige(false);
  // „+“ zwischen den Karten: genau an dieser Stelle
  await click(zone('orga').querySelector('.ins[data-act="insroot"][data-after=""]'));
  $('.insrowroot .tinput').value = '--- Oben';
  await pressKey($('.insrowroot .tinput'), 'Enter');
  if ($('.insrowroot .tinput')) await pressKey($('.insrowroot .tinput'), 'Escape');
  expect(order('orga').join() === `Oben,K8,Diese Woche,${fresh}`, 'Einfügen zwischen Karten: ' + order('orga').join());
  // Schnelleingabe (Handy): in die Spalte, die gerade zu sehen ist
  await type('#qin', '---Schnell');
  win.eval('quickAdd()');
  await sleep(80);
  expect(todoCount() === before + 1 && heads().some(h => h.t === 'Schnell' && h.cat === 'arbeit'), 'Schnelleingabe legt keine Überschrift an');
  await undoLast();

  // Ziehen: in der Spalte über eine Karte, dann in eine andere Spalte
  const colsec = text => $$('#acc .colsec').find(el => el.textContent === text);
  const dropAbove = async (text, cardId) => {
   $('#cols').scrollLeft = 1e4;
   colsec(text).scrollIntoView({ block: 'center' });
   await sleep(60);
   const box = $(`#acc .card[data-id="${cardId}"]`).getBoundingClientRect();
   await dragPath(colsec(text), [[box.x + 30, box.y + 10], [box.x + 30, box.y + 4]]);
  };
  await dropAbove('Diese Woche', 'K8');
  expect(order('orga').join() === `Oben,Diese Woche,K8,${fresh}`, 'Ziehen in der Spalte: ' + order('orga').join());
  await undoLast();
  expect(order('orga').join() === `Oben,K8,Diese Woche,${fresh}`, 'Rückgängig nach dem Ziehen: ' + order('orga').join());
  await dropAbove('Oben', 'K5');
  expect(order('fin').join() === 'Oben,K5' && !order('orga').includes('Oben'), 'Ziehen in eine andere Spalte: ' + order('fin').join() + ' / ' + order('orga').join());

  // Doppelt tippen: bearbeiten, Mülleimer löscht, Rückgängig holt zurück
  await dblclick(colsec('Oben').querySelector('.dht'));
  $('.colsec .tinput').value = 'Bald';
  await pressKey($('.colsec .tinput'), 'Enter');
  expect(order('fin').join() === 'Bald,K5', 'Umbenennen klappt nicht: ' + order('fin').join());
  await dblclick(colsec('Bald').querySelector('.dht'));
  await click('.colsec .editdel');
  expect(order('fin').join() === 'K5', 'Löschen klappt nicht');
  await undoLast();
  expect(order('fin').join() === 'Bald,K5', 'Rückgängig bringt sie nicht zurück');

  // Kategorie duplizieren, in einen anderen Bereich verschieben, löschen: Überschriften gehen mit
  win.eval(`duplicateKategorie('arbeit', 'orga', 'arbeit', 99)`);
  await sleep(60);
  const copy = saved().cats[0].subs.at(-1).id;
  expect(order(copy).length === 3 && order(copy)[1] === 'Diese Woche', 'Kopie der Kategorie: ' + order(copy).join());
  win.eval(`moveKategorieTo('arbeit', 'orga', 'privat', 0)`);
  await sleep(60);
  expect(order('orga').join() === `K8,Diese Woche,${fresh}`, 'Nach dem Verschieben der Kategorie: ' + order('orga').join());
  win.eval(`removeKategorie('privat', 'orga', true)`);
  await sleep(60);
  const sammlung = saved().cats[1].subs.find(k => k.inbox).id;
  expect(heads().some(h => h.cat === 'privat' && h.area === sammlung), 'Überschrift liegt nicht mit in der Sammlung');
  win.eval(`removeBereich('privat', false)`);
  await sleep(60);
  expect(!heads().some(h => h.cat === 'privat'), 'Überschriften eines gelöschten Bereichs bleiben übrig');

  // Sicherung: bleibt erhalten, Unbrauchbares fällt weg
  const kept = win.eval(`(() => { const d = JSON.parse(JSON.stringify(state)); d.colHeads.push({ id: 'a b', t: 'x' });
   return readBackup(JSON.stringify(d)).data.colHeads.length === state.colHeads.length; })()`);
  expect(kept, 'Sicherung mit Zwischenüberschriften wird nicht richtig gelesen');
 } finally {
  frame.style.width = '';
  frame.style.maxWidth = '';
  await freshApp();
 }
});
