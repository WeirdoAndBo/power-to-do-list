// Am Handy markiert langes Drücken keinen Text, in Eingabefeldern (auch beim Bearbeiten) geht es weiter.
test('Handy: Text lässt sich nur in Feldern und Popups markieren', async () => {
 const frame = document.getElementById('app');
 const breite = frame.style.width;
 await freshApp();
 frame.style.width = '390px';
 await sleep(150);
 await zeige(false);
 const auswahl = el => win.getComputedStyle(el).userSelect;
 const text = () => $('#acc .titem[data-id="b"]:not(.mirror) .t');
 expect(auswahl(text()) === 'none' && auswahl(doc.body) === 'none', 'Text auf der Seite lässt sich markieren');
 await dblclick(text());
 expect(auswahl($('#acc .titem[data-id="b"] .tinput')) === 'text', 'Beim Bearbeiten lässt sich Text nicht markieren');
 expect(auswahl($('#modal')) === 'text', 'Text in Popups lässt sich nicht markieren');
 frame.style.width = breite;
 await freshApp();
});
test('Handy: Text eines To-Dos wird beim Antippen nicht hinterlegt', async () => {
 await freshApp();
 // :hover lässt sich hier nicht auslösen, darum an den Regeln prüfen: Tönung am Text nur für Geräte mit Maus
 const offen = [];
 const suche = (rules, maus) => [...rules].forEach(rule => {
  if (rule.selectorText && /\.t\[data-act="?rename"?\]:hover/.test(rule.selectorText) && !maus) offen.push(rule.cssText);
  if (rule.cssRules) suche(rule.cssRules, maus || /hover:\s*hover/.test(rule.conditionText || ''));
 });
 [...doc.styleSheets].forEach(sheet => suche(sheet.cssRules, false));
 expect(!offen.length, 'Tönung beim Drüberfahren gilt auch am Handy: ' + offen);
});
