// Handy: Links in der Eingabe steht immer das „+“. Der Haken rechts kommt erst, wenn das Feld selbst aktiv ist oder
// Text darin steht, nicht schon, weil ein Pfeil daneben angetippt wurde (er hat danach den Fokus).
test('Pfeile neben der Eingabezeile zeigen nicht den Haken statt des Plus', async () => {
 const visible = sel => $(sel).offsetParent !== null;
 const plus = () => visible('.qadd') && !visible('.qok');
 frame.style.width = '390px';
 await sleep(200);
 try {
  for (const view of ['baum', 'heute']) {
   localStorage.setItem(KEY, JSON.stringify({ ...testData(), view, planDays: '7' }));
   await loadApp();
   const next = $('.qnext'), field = $('#qin');
   expect(plus(), `${view}: Am Anfang steht nicht das „+“`);
   next.focus();
   await click(next);
   expect(doc.activeElement === next && plus(), `${view}: Nach dem Tippen auf den Pfeil steht der Haken da`);
   field.focus();
   await sleep(60);
   expect(!plus() && visible('.qok'), `${view}: Im aktiven Feld fehlt der Haken`);
   // Text bleibt stehen, während man die Spalte wechselt: Der Haken bleibt, damit man eintragen kann
   await setField('#qin', 'Halb getippt');
   next.focus();
   await sleep(60);
   expect(visible('.qok'), `${view}: Mit Text im Feld ist der Haken weg`);
   await setField('#qin', '');
   await sleep(60);
   expect(plus(), `${view}: Ohne Text kommt das „+“ nicht zurück`);
  }
 } finally {
  frame.style.width = '';
  await sleep(200);
  await freshApp();
 }
});
