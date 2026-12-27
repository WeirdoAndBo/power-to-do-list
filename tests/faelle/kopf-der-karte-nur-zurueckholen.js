// „Kopf der Karte“ steht in den Einstellungen eines To-Dos nur, solange die Karte keinen Kopf hat: zum Zurückholen.
// Ausgeschaltet wird er in den Einstellungen der Karte selbst. Karte K5 (Arbeit, Finanzen): r1 → g5
const karteMitKopf = () => win.eval(`Object.assign(getTask('K5'), { t: 'Buchhaltung', note: 'Belege' }); save(); render()`);
const kopfTitel = () => $('#acc .tc[data-id="K5"] > .chd .t');
test('„Kopf der Karte“ fehlt beim To-Do, wenn die Karte einen Kopf hat, Speichern lässt den Kopf in Ruhe', async () => {
 await freshApp();
 await zeige(false);
 karteMitKopf();
 for (const id of ['r1', 'g5']) {
  await todoActionsOf(id);
  expect(!$('#modal [name=khead]') && !$('#modal [name=kname]'), 'Der Schalter steht trotz Kopf da: ' + id);
  await setField('#modal [name=note]', 'Notiz ' + id);
  await ovOk();
  const t = saved().tasks;
  expect(t[id].note === 'Notiz ' + id && t.K5.t === 'Buchhaltung' && t.K5.note === 'Belege' && kopfTitel(), 'Speichern am To-Do ändert den Kopf: ' + id);
 }
 await freshApp();
});
test('Seitenpanel: Kopf an der Karte ausschalten, am To-Do zurückholen, danach ist der Schalter dort weg', async () => {
 await mitSeite('1200px', async () => {
  karteMitKopf();
  await seiteAuf(titleOf('r1'));
  expect(seiteOffen() && !seiteFeld('khead'), 'Der Schalter steht trotz Kopf im Panel des To-Dos');
  $('#npanel .npseite').focus();  // beendet das Bearbeiten auf der Karte wie ein Mausklick
  await plusLinien(kopfTitel());
  await seiteStellen('khead', false);
  await click('#npanel .npclose');
  expect(!kopfTitel() && saved().tasks.K5.kopfAus.t === 'Buchhaltung', 'Ausschalten an der Karte geht nicht');
  await seiteAuf(titleOf('g5'));
  await seiteStellen('khead', true);
  expect(seiteFeld('kname').value === 'Buchhaltung', 'Der alte Name steht nicht im Feld');
  await click('#npanel .npclose');
  expect(kopfTitel()?.textContent === 'Buchhaltung' && saved().tasks.K5.note === 'Belege', 'Der Kopf kommt nicht zurück');
  await seiteAuf(titleOf('g5'));
  expect(seiteOffen() && !seiteFeld('khead'), 'Der Schalter bleibt nach dem Zurückholen stehen');
 });
});
