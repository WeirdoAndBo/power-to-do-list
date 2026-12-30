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
 await click('#modal [data-v="frueher"]');
 await sleep(150);
 expect(/nur mit Synchronisation/.test($('#modal').innerText), 'Hinweis auf die Synchronisation fehlt');
});
test('Zurückholen: am Desktop rechts wie das Seitenpanel, ein Klick daneben schließt, am Handy ein Overlay', async () => {
 const breite = frame.style.width;
 frame.style.maxWidth = 'none';
 try {
  for (const width of ['1200px', '390px']) {
   frame.style.width = width;
   await freshApp();
   const vorher = win.eval('snapshot()');
   const fertig = win.rueckholDialog();
   await sleep(450);
   const box = $('#modal .box').getBoundingClientRect(), W = doc.documentElement.clientWidth;
   if (width === '1200px') {
    expect(box.top === 0 && Math.abs(box.bottom - win.innerHeight) <= 1 && Math.abs(box.right - W) <= 1 && box.width <= W / 3, 'Steht nicht rechts über die volle Höhe');
    expect($('.wrap .cat').getBoundingClientRect().right <= box.left, 'Die Liste macht keinen Platz');
    $('#modal').click();
   } else {
    expect(box.width > W - 40, 'Am Handy nicht über die ganze Breite');
    $('#modal .mclose').click();
   }
   await fertig;
   await sleep(200);  // der Eintrag für die Zurück-Taste verschwindet erst kurz danach
   expect(!modalOpen() && !doc.body.classList.contains('rhseite'), 'Nach dem Schließen ist noch etwas offen');
   expect(win.eval('snapshot()') === vorher, 'Ansehen ändert etwas');
  }
 } finally {
  frame.style.width = breite;
  frame.style.maxWidth = '';
  await freshApp();
 }
});
test('Zurückholen: alle aufgehobenen Kopien sind erreichbar', async () => {
 await freshApp();
 win.eval('KOPIEN.all = async () => Array.from({ length: 10 }, (_, i) => ({ id: Date.now() - i * 1000, text: snapshot(), lost: 5 }))');
 const fertig = win.rueckholDialog();
 await sleep(100);
 expect($$('#modal .rhrow').length === 10, 'Nicht alle Kopien: ' + $$('#modal .rhrow').length);
 $('#modal .mclose').click();
 await fertig;
 await sleep(200);  // der Eintrag für die Zurück-Taste verschwindet erst kurz danach
});
