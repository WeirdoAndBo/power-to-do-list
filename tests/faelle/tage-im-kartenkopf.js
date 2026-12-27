// Kopf einer wiederkehrenden Themenkarte: Neben dem Wiederholungssymbol steht, an welchen Tagen sie dran ist.
test('Wiederkehrende Themenkarte zeigt ihre Tage neben dem Symbol', async () => {
 const faelle = [
  [{ days: [0, 1, 2, 3, 4, 5, 6] }, 'täglich'],
  [{ days: [0] }, 'montags'],
  [{ days: [6] }, 'sonntags'],
  [{ days: [5, 1, 3] }, 'Di • Do • Sa'],
  [{ days: [0, 1, 2, 3, 4, 5, 6], every: 2 }, 'jeden 2. Tag'],
 ];
 try {
  await freshApp();
  for (const [rep, text] of faelle) {
   const d = testData();
   Object.assign(d.tasks.K5, { t: 'Buchhaltung', theme: true, rep: { ...rep, from: '2000-01-01', end: 'never' } });
   localStorage.setItem(KEY, JSON.stringify(d));
   await loadApp();
   await zeige(false);
   const label = $('.tc[data-id="K5"] .chd .replbl');
   expect(label && label.querySelector('svg'), `Wiederholungssymbol fehlt (${text})`);
   expect(label.textContent === text, `Im Kopf steht „${label.textContent}“ statt „${text}“`);
  }
 } finally {
  await freshApp();
 }
});
test('Wiederkehrende Themenkarte zeigt ihre Tage auch, wenn nichts mehr offen ist', async () => {
 try {
  await freshApp();
  const d = testData();
  Object.assign(d.tasks.K5, { t: 'Buchhaltung', theme: true, rep: { days: [1, 3], from: '2000-01-01', end: 'never' } });
  Object.values(d.tasks).filter(t => t.in === 'K5').forEach(t => Object.assign(t, { done: true, doneAt: Date.now() }));
  localStorage.setItem(KEY, JSON.stringify(d));
  await loadApp();
  await zeige(false);
  const head = $('.tc[data-id="K5"] .chd');
  expect(head.querySelector('.check.rep'), 'Abhak-Kreis mit Pfeilen fehlt');
  const label = head.querySelector('.replbl');
  expect(label && label.textContent === 'Di • Do', 'Tage fehlen unter dem Namen');
 } finally {
  await freshApp();
 }
});
