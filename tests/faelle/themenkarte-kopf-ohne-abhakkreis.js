// Getimte und wiederkehrende Themenkarten: Solange To-Dos offen sind, steht im Kopf kein Abhak-Kreis, sondern nur klein
// unter dem Namen das Datum bzw. das Wiederholungssymbol. Der Kreis kommt, wenn die Karte leer ist.
async function kopfKarte(cardExtra, erledigt) {
 const d = testData();
 Object.assign(d.tasks.K5, { t: 'Buchhaltung', theme: true }, cardExtra);
 if (erledigt) Object.values(d.tasks).filter(t => t.in === 'K5').forEach(t => Object.assign(t, { done: true, doneAt: Date.now() }));
 localStorage.setItem(KEY, JSON.stringify(d));
 await loadApp();
 await zeige(false);
 return $('.tc[data-id="K5"] .chd');
}
const taeglich = () => ({ days: [0, 1, 2, 3, 4, 5, 6], from: '2000-01-01', end: 'never' });
test('Getimte Themenkarte: Abhak-Kreis als Uhr erst, wenn sie leer ist', async () => {
 try {
  await freshApp();
  const due = win.eval('addDaysToKey(todayKey(), 3)');
  let head = await kopfKarte({ due }, false);
  expect(!head.querySelector('.check'), 'Kreis steht im Kopf, obwohl To-Dos offen sind');
  expect(head.querySelector('.ht .duelbl svg'), 'Datum mit Uhr fehlt unter dem Namen');
  head = await kopfKarte({ due }, true);
  expect(head.querySelector('button.check.due[data-act="check"]'), 'Leere Karte hat keinen Abhak-Kreis als Uhr');
 } finally {
  await freshApp();
 }
});
test('Wiederkehrende Themenkarte: kleines Symbol unter dem Namen, Abhak-Kreis erst, wenn sie leer ist', async () => {
 try {
  await freshApp();
  let head = await kopfKarte({ rep: taeglich() }, false);
  expect(!head.querySelector('.check'), 'Kreis steht im Kopf, obwohl To-Dos offen sind');
  const label = head.querySelector('.ht .replbl');
  expect(label && label.getBoundingClientRect().top >= head.querySelector('.t').getBoundingClientRect().bottom - 2, 'Wiederholungssymbol steht nicht unter dem Namen');
  head = await kopfKarte({ rep: taeglich() }, true);
  expect(head.querySelector('button.check.rep[data-act="check"]'), 'Leere Karte hat keinen Abhak-Kreis mit Pfeilen');
  expect(!head.querySelector('.replbl svg'), 'Kleines Symbol steht zusätzlich zum Kreis');
 } finally {
  await freshApp();
 }
});
test('Wiederkehrende Listen-Themenkarte zeigt den Fortschrittsring wie jede andere', async () => {
 try {
  await freshApp();
  const head = await kopfKarte({ t: 'Liste: Buchhaltung', rep: taeglich() }, false);
  expect(head.querySelector('span.check.ring') && head.querySelector('.replbl'), 'Fortschrittsring oder Wiederholungssymbol fehlt');
 } finally {
  await freshApp();
 }
});
