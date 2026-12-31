// Darstellung und Kurzbefehle fassen zusammen, was zusammengehört (themeDialog in 11, kurzbefehleDialog in 12).
test('Darstellung: Sanfte Animationen umschalten, gilt sofort, das Popup bleibt offen', async () => {
 await freshApp();
 win.eval('void themeDialog()');
 const schalter = () => $('#modal [name="anim"]');
 const vorher = !!saved().anim;
 expect(schalter()?.checked === vorher, 'Schalter fehlt oder zeigt den falschen Stand');
 await click(schalter());
 expect(saved().anim === !vorher && doc.body.classList.contains('noanim') === vorher, 'Animationen lassen sich nicht umschalten');
 await click(schalter());
 expect(modalOpen() && saved().anim === vorher && doc.body.classList.contains('noanim') === !vorher, 'Zurückschalten geht nicht, oder das Popup ist zu');
 await closeModal();
});
test('Kurzbefehle: Tastenkürzel und Links zur Eingabe auf einer Seite', async () => {
 await freshApp();
 win.eval('void kurzbefehleDialog()');
 expect($$('#modal .keys dt').length > 10 && $$('#modal [data-copy]').length === saved().cats.length, 'Tastenkürzel oder Links fehlen');
 await closeModal();
});
