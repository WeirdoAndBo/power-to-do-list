// Die Abschnitte „Regelmäßig“ und „Getimt“ einer Spalte stehen nur da, wenn es in der Spalte etwas dafür gibt.
// Von Hand herausgezogenes Wiederholtes oder Getimtes hält den Abschnitt offen, damit man es zurückziehen kann.
// Am Handy und am Desktop.
test('Abschnitte Regelmäßig und Getimt nur, wenn es in der Spalte etwas dafür gibt', async () => {
 const col = area => $(`.col[data-area="${area}"]`);
 const secs = area => [...col(area).querySelectorAll('.zsecs > details')]
  .map(d => d.classList.contains('regsec') ? 'R' : d.classList.contains('zeitsec') ? 'G' : d.classList.contains('zdone') ? 'E' : d.dataset.bl === '1' ? 'B' : '?').join('');
 try {
  for (const width of ['390px', '1100px']) {
   frame.style.width = width;
   await sleep(200);
   await freshApp();
   await zeige(false);
   // Ohne Wiederholtes und Getimtes: nur Backlog und Erledigt
   expect(secs('akq') === 'BE', `${width}: Leere Abschnitte stehen da: ${secs('akq')}`);
   // Ein wiederholtes To-Do: „Regelmäßig“ erscheint, nur in seiner Spalte
   win.eval(`getTask('ex').rep = { days: [0, 1, 2, 3, 4, 5, 6], from: '2000-01-01', end: 'never' }; save(); render();`);
   await sleep(60);
   expect(secs('akq') === 'RBE', `${width}: Mit Wiederholtem: ${secs('akq')}`);
   expect(secs('fin') === 'BE', `${width}: Andere Spalte zeigt „Regelmäßig“ ohne Wiederholtes: ${secs('fin')}`);
   // Herausgezogen (frei) bleibt der Abschnitt, leer, damit man es zurückziehen kann
   win.eval(`placeInSection(cardOf(getTask('ex')), ''); save(); render();`);
   await sleep(60);
   expect(saved().tasks.ex.frei, `${width}: ex ist nicht von Hand herausgezogen`);
   expect(secs('akq') === 'RBE', `${width}: „Regelmäßig“ verschwindet nach dem Herausziehen: ${secs('akq')}`);
   expect(col('akq').querySelector('.regsec .empty') && col('akq').querySelector('.regsec [data-sec="regel"]'), `${width}: Leerer Abschnitt ohne Ablagefläche`);
   // Wiederholung aus: Abschnitt weg
   win.eval(`delete getTask('ex').rep; save(); render();`);
   await sleep(60);
   expect(secs('akq') === 'BE', `${width}: „Regelmäßig“ bleibt ohne Wiederholtes: ${secs('akq')}`);
   // Getimt genauso
   win.eval(`setDue(getTask('ex'), addDaysToKey(todayKey(), 5)); save(); render();`);
   await sleep(60);
   expect(secs('akq') === 'GBE', `${width}: Mit Getimtem: ${secs('akq')}`);
   win.eval(`placeInSection(cardOf(getTask('ex')), ''); save(); render();`);
   await sleep(60);
   expect(saved().tasks.ex.frei && secs('akq') === 'GBE', `${width}: „Getimt“ verschwindet nach dem Herausziehen: ${secs('akq')}`);
   // Erledigt: Abschnitt weg
   win.eval(`toggleDone('ex'); save(); render();`);
   await sleep(60);
   expect(secs('akq') === 'BE', `${width}: „Getimt“ bleibt nach dem Abhaken: ${secs('akq')}`);
  }
 } finally {
  frame.style.width = '';
  await sleep(200);
  await freshApp();
 }
});
