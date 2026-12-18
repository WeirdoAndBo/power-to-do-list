// Desktop: Das Feld „Neues To-Do“ unter den Tagesspalten (.colnew.daynew) hat dieselbe Form wie das Feld am
// Ende der Spalten in der Übersicht (.colnew), auch beim Drüberfahren: gestrichelter Rahmen, „+“ im Feld.
// Nur die Farbe ist eine andere. Im hellen und im dunklen Modus.
test('Feld „Neues To-Do“ im Tagesplan wie in der Übersicht, auch beim Drüberfahren', async () => {
 const own = localStorage.getItem('powerliste-theme');
 frame.style.width = '1100px';
 await sleep(200);
 const form = el => { const c = win.getComputedStyle(el); return [c.paddingLeft, c.paddingRight, c.borderTopStyle, c.borderTopWidth, c.borderTopLeftRadius, c.minHeight, c.gap].join(' '); };
 try {
  for (const theme of ['light', 'dark']) {
   localStorage.setItem('powerliste-theme', theme);
   localStorage.setItem(KEY, JSON.stringify({ ...testData(), view: 'baum', planDays: '3' }));
   await loadApp();
   const col = $('.colnew:not(.daynew)');
   expect(col, `Modus ${theme}: kein Feld „Neues To-Do“ in der Übersicht`);
   const soll = form(col);
   await click('.wrap>.switch [data-view="heute"]');
   const day = $('.colnew.daynew');
   expect(day, `Modus ${theme}: kein Feld „Neues To-Do“ unter den Tagesspalten`);
   expect(form(day) === soll, `Modus ${theme}: Feld im Tagesplan „${form(day)}“ statt wie in der Übersicht „${soll}“`);
  }
  // Drüberfahren lässt sich im Test nicht auslösen. Darum: Keine Regel für das Feld im Tagesplan beim
  // Drüberfahren oder Antippen darf die Form ändern (Rahmenart, Rahmenbreite, Innenabstand, Höhe). Die Form kommt
  // für beide Felder aus denselben Regeln.
  const forms = ['border-style', 'border-top-style', 'border-width', 'border-top-width', 'padding-left', 'padding-right', 'min-height'];
  const bad = [];
  const walk = rules => [...rules].forEach(r => {
   if (r.cssRules && !r.selectorText) return walk(r.cssRules);
   if (!r.selectorText) return;
   const parts = r.selectorText.split(',').map(s => s.trim()).filter(s => /\.daynew:(hover|focus-within)$/.test(s) || /\.daynew:hover\b/.test(s) && !/\s/.test(s));
   if (parts.length && forms.some(p => r.style.getPropertyValue(p))) bad.push(parts.join(', '));
  });
  [...doc.styleSheets].forEach(s => walk(s.cssRules));
  expect(!bad.length, `Diese Regeln ändern die Form des Felds im Tagesplan beim Drüberfahren: ${bad.join(' | ')}`);
 } finally {
  if (own === null) localStorage.removeItem('powerliste-theme'); else localStorage.setItem('powerliste-theme', own);
  frame.style.width = '';
  await sleep(200);
  await freshApp();
 }
});
