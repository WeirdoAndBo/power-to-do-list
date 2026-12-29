// „Nach Update suchen“ gibt es nur in der Android-App: bruecke.js setzt es ins Menü ⋯. bruecke() steht in android-widget.js.
test('Android-App: „Nach Update suchen“ im Menü ⋯', async () => {
 try {
  const { messages } = await bruecke();
  win.eval("openAppMenu(document.querySelector('header button, button'))");
  const hits = () => [...win.document.querySelectorAll('.appmenu button')].filter(b => b.textContent === 'Nach Update suchen');
  expect(hits().length === 1, 'Einträge: ' + hits().length);
  hits()[0].click();
  await sleep(50);
  expect(messages.filter(m => m.art === 'update').length === 1, 'Android nicht gefragt');
  expect(!win.document.querySelector('.appmenu'), 'Menü noch offen');
 } finally { await freshApp(); }
});
