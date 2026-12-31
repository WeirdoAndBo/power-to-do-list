// Früheren Stand zurückholen (js/app/20-rueckholen.js): was fehlt, und wie es wieder eingesetzt wird. Den Weg über das Repo
// und die Kopien auf dem Gerät prüft tests/sync-zwei-geraete.js (Nr. 21).
const rhKopie = value => JSON.parse(JSON.stringify(value));
test('Zurückholen: gelöschter Bereich kommt mit seinem To-Do wieder, der Rest bleibt', async () => {
 await freshApp();
 const old = rhKopie(saved());
 const todo = Object.values(old.tasks).find(t => t.kind !== 'card' && !t.done && old.tasks[t.in]?.cat);
 const karte = old.tasks[todo.in];
 // Heute: To-Do, Karte und Bereich sind weg
 win.eval(`deleteTask(${JSON.stringify(todo.id)}); state.cats = state.cats.filter(b => b.id !== ${JSON.stringify(karte.cat)}); save(); render();`);
 const fehlt = win.fehlendes(old);
 expect(fehlt.some(x => x.id === todo.id), 'Das gelöschte To-Do wird nicht angeboten');
 const andere = Object.keys(saved().tasks).filter(id => id !== todo.id && id !== todo.in);
 win.holeZurueck(old, [todo.id]);
 const jetzt = saved();
 expect(jetzt.tasks[todo.id]?.t === todo.t, 'To-Do ist nicht zurück');
 const bereich = jetzt.cats.find(b => b.id === karte.cat);
 expect(bereich && bereich.subs.some(k => k.id === karte.area), 'Bereich oder Kategorie fehlt');
 expect(jetzt.tasks[jetzt.tasks[todo.id].in]?.area === karte.area, 'To-Do steht nicht an seinem alten Platz');
 expect(andere.every(id => jetzt.tasks[id]), 'Beim Zurückholen ist etwas anderes verschwunden');
 expect(!jetzt.tasks[todo.id].today, 'To-Do steht im Tagesplan von damals');
});
test('Zurückholen: ohne Synchronisation erklärt das Popup, was es gibt', async () => {
 await freshApp();
 win.settingsDialog();
 await sleep(50);
 await click('#modal [data-sec="frueher"] .acch');
 await sleep(150);
 expect(/nur mit Synchronisation/.test($('#modal').innerText), 'Hinweis auf die Synchronisation fehlt');
});
test('Zurückholen: alle aufgehobenen Kopien sind erreichbar', async () => {
 await freshApp();
 win.eval('KOPIEN.all = async () => Array.from({ length: 10 }, (_, i) => ({ id: Date.now() - i * 1000, text: snapshot(), lost: 5 }))');
 const fertig = win.settingsDialog('frueher');
 await sleep(100);
 expect($$('#modal .rhrow').length === 10, 'Nicht alle Kopien: ' + $$('#modal .rhrow').length);
 $('#modal .mclose').click();
 await fertig;
 await sleep(200);  // der Eintrag für die Zurück-Taste verschwindet erst kurz danach
});
