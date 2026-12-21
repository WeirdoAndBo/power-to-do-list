// Handy, heller Modus: Die Leiste unten mit der Schnelleingabe hat im Tagesplan denselben Hintergrund wie in der
// Übersicht, obwohl die Grautöne im Tagesplan sonst wärmer sind.
test('Eingabeleiste am Handy: im Tagesplan gleicher Hintergrund wie in der Übersicht', async () => {
 const own = localStorage.getItem('powerliste-theme');
 const bar = () => win.getComputedStyle($('.qbar')).backgroundColor;
 try {
  frame.style.width = '390px';
  await sleep(200);
  localStorage.setItem('powerliste-theme', 'light');
  await freshApp();
  const overview = bar();
  await click('.wrap>.switch [data-view="heute"]');
  await sleep(300);
  expect(doc.body.classList.contains('vheute'), 'Tagesplan ist nicht offen');
  expect(bar() === overview, `Leiste im Tagesplan ${bar()}, in der Übersicht ${overview}`);
 } finally {
  if (own === null) localStorage.removeItem('powerliste-theme'); else localStorage.setItem('powerliste-theme', own);
  frame.style.width = '';
  await sleep(200);
  await freshApp();
 }
});
