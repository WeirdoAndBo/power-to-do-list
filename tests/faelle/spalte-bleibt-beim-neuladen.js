// Kategorie-Spalte über jedes Neuladen behalten: von Hand, nach einem Update im Hintergrund und mehrmals hintereinander.
// win.location.reload() statt loadApp(), denn das fängt immer in der ersten Spalte an.
test('Neuladen: Kategorie bleibt am Handy, seitliche Position am Desktop', async () => {
 const MARKS = ['powerliste-update-geladen', 'powerliste-update-versucht'];
 const SHOWN = 'powerliste-update-gemeldet';
 const ownShown = localStorage.getItem(SHOWN);
 // Löst etwas aus, das die App neu lädt, und wartet, bis sie wieder da ist
 const afterLoad = async trigger => {
  const loaded = new Promise(r => { frame.addEventListener('load', r, { once: true }); });
  trigger();
  await loaded;
  win = frame.contentWindow;
  doc = frame.contentDocument;
  await sleep(150);
 };
 const reload = () => afterLoad(() => win.location.reload());
 const shown = () => $$('#cols > .col').findIndex(col => Math.abs(col.getBoundingClientRect().left - $('#cols').getBoundingClientRect().left) < 30);
 try {
  frame.style.width = '390px';
  await freshApp();
  win.eval('goToColumn(1)');
  await sleep(100);
  for (let i = 1; i <= 2; i++) {
   await reload();
   expect(win.eval('currentColumn') === 1 && shown() === 1, `Nach dem ${i}. Neuladen steht Spalte ${shown()} statt 1 da`);
  }

  // Update mit offener Notiz: lädt erst im Hintergrund neu, das Handy lädt beim Öffnen noch einmal
  MARKS.forEach(k => sessionStorage.removeItem(k));
  win.eval(`openNotizpanel('r1')`);
  win.fetch = async () => new win.Response(`const VERSION = '999.0.0-d';`);
  const later = Date.now() + 60000;
  win.Date.now = () => later;
  win.dispatchEvent(new win.Event('focus'));
  await sleep(100);
  expect(win.eval('notizId') === 'r1', 'Das Update lädt trotz offener Notiz sofort neu');
  await afterLoad(() => {
   Object.defineProperty(doc, 'visibilityState', { configurable: true, get: () => 'hidden' });
   doc.dispatchEvent(new win.Event('visibilitychange'));
  });
  await reload();
  expect(shown() === 1, 'Nach einem Update im Hintergrund steht nicht mehr dieselbe Kategorie da');

  // Im Tagesplan neu geladen, dann zurück in die Übersicht
  await click('[data-view="heute"]');
  await reload();
  await click('[data-view="baum"]');
  expect(shown() === 1, 'Nach Neuladen im Tagesplan zeigt die Übersicht eine andere Kategorie');

  // Ein anderer Bereich ist offen als der gemerkte: von vorn
  const data = saved();
  data.openCat = 'privat';
  localStorage.setItem(KEY, JSON.stringify(data));
  await reload();
  expect(saved().openCat === 'privat' && shown() === 0, 'Gemerkte Spalte gilt auch für einen anderen Bereich');

  frame.style.width = '700px';
  await freshApp();
  $('#cols').scrollLeft = 320; // rastet an einer Spalte ein
  await sleep(100);
  const left = $('#cols').scrollLeft;
  expect(left > 0, 'Spalten lassen sich am Desktop nicht seitlich scrollen');
  await reload();
  expect(Math.abs($('#cols').scrollLeft - left) < 3, `Desktop: ${$('#cols').scrollLeft} statt ${left}`);
 } finally {
  MARKS.forEach(k => sessionStorage.removeItem(k));
  if (ownShown === null) localStorage.removeItem(SHOWN); else localStorage.setItem(SHOWN, ownShown);
  frame.style.width = '';
  await freshApp();
 }
});
