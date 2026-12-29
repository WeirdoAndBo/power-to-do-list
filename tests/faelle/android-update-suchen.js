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
test('Android-App: „Über diese App“ nennt ihre Version', async () => {
 try {
  await bruecke();
  win.powerVersion = '1.0.99';
  win.eval('aboutDialog()');
  const lines = [...win.document.querySelectorAll('#modal .about-version')].map(e => e.textContent);
  expect(lines.length === 2 && lines[0].startsWith('Version ') && lines[1] === 'Android-App 1.0.99', lines.join(' | '));
 } finally { await freshApp(); }
});
