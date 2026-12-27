// Der Samsung-Browser soll die Farben der App nicht zusätzlich abdunkeln. Andere Browser behalten ihr color-scheme.
test('Samsung-Browser: Abdunkeln nur dort und nur bei Hell oder Dunkel verboten', async () => {
 await freshApp();
 const root = doc.documentElement;
 const theme = root.dataset.theme, samsung = root.dataset.samsung;
 const scheme = () => win.getComputedStyle(root).colorScheme.split(' ').sort().join(' ');
 expect($('meta[name="color-scheme"]')?.content === 'light dark', 'Die App meldet ihr helles und dunkles Design nicht');
 expect((samsung !== undefined) === /SamsungBrowser/i.test(win.navigator.userAgent), 'Samsung-Browser falsch erkannt');
 try {
  for (const mode of ['light', 'dark']) {
   root.dataset.theme = mode;
   delete root.dataset.samsung;
   expect(scheme() === mode, `Andere Browser, ${mode}: color-scheme ist ${scheme()}`);
   root.dataset.samsung = '';
   expect(scheme() === [mode, 'only'].sort().join(' '), `Samsung-Browser, ${mode}: color-scheme ist ${scheme()}`);
  }
  delete root.dataset.theme;
  expect(scheme() === 'dark light', `Samsung-Browser, Automatisch: color-scheme ist ${scheme()}`);
 } finally {
  if (theme === undefined) delete root.dataset.theme; else root.dataset.theme = theme;
  if (samsung === undefined) delete root.dataset.samsung; else root.dataset.samsung = samsung;
 }
});
