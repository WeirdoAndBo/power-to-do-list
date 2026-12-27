// Einstellungen von Kategorie und Bereich: „… duplizieren“ hat wie die Zeilen darunter ein Symbol davor.
test('„Duplizieren“ hat ein Symbol bei Kategorie und Bereich', async () => {
 await freshApp();
 const bereich = saved().cats.find(b => b.subs.length);
 for (const call of [`kategorieActions('${bereich.id}', '${bereich.subs[0].id}')`, `bereichActions('${bereich.id}')`]) {
  win.eval(call);
  await sleep(80);
  expect($('#modal [data-sec=dup] .acch').firstElementChild.matches('svg'), 'Symbol fehlt: ' + call);
  await ovCancel();
 }
});
