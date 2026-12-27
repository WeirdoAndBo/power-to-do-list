// Jeder Mülleimer fragt vor dem Löschen nach. „Abbrechen“ ändert nichts, eine Themenkarte mit To-Dos fragt, was mit
// ihnen passiert. Der Menüpunkt „Löschen“ im Rechtsklick-Menü fragt nicht.
const frageOffen = () => modalOpen() && !!$('#modal.ask .askbox');
const abbrechen = () => click('#modal [data-v=""]');
async function kopfMuell(id) {
 await dblclick(`.tc[data-id="${id}"] .chd .t`);
 await click(`.tc[data-id="${id}"] .chd .editdel`);
}
async function mitK5(change = () => {}) {
 const d = testData();
 d.tasks.K5.t = 'Buchhaltung';
 change(d.tasks);
 localStorage.setItem(KEY, JSON.stringify(d));
 await loadApp();
 await zeige(false);
}
test('Mülleimer am To-Do: „Abbrechen“ löscht nichts und lässt Getipptes stehen', async () => {
 await freshApp();
 await dblclick(titleOf('g8'));
 $('.titem[data-id="g8"] .tinput').value = 'Mails sortieren';
 await click('.titem[data-id="g8"] .editdel');
 expect(frageOffen() && $('#modal').textContent.includes('To-Do löschen?') && saved().tasks.g8, 'Keine Rückfrage vor dem Löschen');
 expect($$('#modal .btn').map(b => b.textContent).join() === 'Abbrechen,Löschen', 'Knöpfe sind nicht „Abbrechen“ und „Löschen“');
 await abbrechen();
 const field = $('.titem[data-id="g8"] .tinput');
 expect(field && field.value === 'Mails sortieren' && doc.activeElement === field, 'Nach „Abbrechen“ geht das Bearbeiten nicht weiter');
 await pressKey(field, 'Enter');
 expect(saved().tasks.g8.t === 'Mails sortieren', 'Text wurde nach „Abbrechen“ nicht mehr gespeichert');
 await freshApp();
});
test('Mülleimer an Listenpunkt und Erledigtem fragt nach', async () => {
 const d = testData();
 Object.assign(d.tasks.g8, { t: 'Liste: Einkauf', list: [{ id: 'p1', t: 'Milch', done: false }, { id: 'p2', t: 'Brot', done: false }] });
 d.view = 'heute';
 Object.assign(d.tasks.k1, { done: true, doneAt: Date.now() });
 localStorage.setItem(KEY, JSON.stringify(d));
 await loadApp();
 await click('#acc .drow [data-act="del"][data-id="k1"]');
 expect(frageOffen(), 'Erledigtes: keine Rückfrage');
 await abbrechen();
 expect(saved().tasks.k1, 'Erledigtes trotz „Abbrechen“ gelöscht');
 await zeige(false);
 await click('.titem[data-id="g8"] .ldel[data-i="p1"]');
 expect(frageOffen() && $('#modal').textContent.includes('Milch'), 'Listenpunkt: keine Rückfrage');
 await abbrechen();
 expect(saved().tasks.g8.list.length === 2, 'Listenpunkt trotz „Abbrechen“ gelöscht');
 await trash('.titem[data-id="g8"] .ldel[data-i="p1"]');
 expect(saved().tasks.g8.list.map(p => p.id).join() === 'p2', 'Listenpunkt wurde nicht gelöscht');
 await freshApp();
});
test('Themenkarte löschen: To-Dos behalten, Ketten bleiben zusammen', async () => {
 await mitK5(tasks => { tasks.x1 = { ...tasks.r1, id: 'x1', t: 'Belege sortieren', ord: 2 }; });
 await kopfMuell('K5');
 expect(frageOffen() && $('#modal').textContent.includes('liegen 3 To-Dos') && $('#modal [data-v="delall"]') && $('#modal [data-v="delkeep"]'), 'Frage nach den To-Dos fehlt');
 expect(!doc.activeElement.matches('[data-v="delall"], [data-v="delkeep"]'), 'Enter würde ohne Wahl löschen');
 await abbrechen();
 expect(saved().tasks.K5 && $('.tc[data-id="K5"] .chd .tinput'), '„Abbrechen“ hat etwas verändert');
 await click('.tc[data-id="K5"] .chd .editdel');
 await click('#modal [data-v="delkeep"]');
 const s = saved().tasks;
 expect(!s.K5 && s.r1 && s.g5 && s.x1, 'Karte noch da oder To-Dos weg');
 expect(s.r1.in === s.g5.in && s.g5.needs.join() === 'r1' && s.x1.in !== s.r1.in, 'Kette zerrissen oder Einzelnes nicht herausgelöst');
 expect(['r1', 'x1'].every(id => where(id).cat === 'arbeit' && where(id).area === 'fin' && !where(id).theme), 'To-Dos liegen nicht am selben Ort ohne Kopf');
 await undoLast();
 expect(saved().tasks.K5 && saved().tasks.x1.in === 'K5', 'Rückgängig holt die Karte nicht zurück');
 await freshApp();
});
test('Themenkarte löschen: mit allen To-Dos, leere fragt nur kurz', async () => {
 await mitK5(tasks => { tasks.LEER = { ...tasks.K5, id: 'LEER', t: 'Leeres Thema' }; });
 await kopfMuell('LEER');
 expect(frageOffen() && $('#modal [data-v="del"]') && !$('#modal [data-v="delkeep"]'), 'Leere Themenkarte fragt nach To-Dos');
 await click('#modal [data-v="del"]');
 expect(!saved().tasks.LEER, 'Leere Themenkarte wurde nicht gelöscht');
 await kopfMuell('K5');
 await click('#modal [data-v="delall"]');
 expect(!saved().tasks.K5 && !saved().tasks.r1 && !saved().tasks.g5, 'Themenkarte oder To-Dos sind noch da');
 await freshApp();
});
test('Themenkarte in den Einstellungen löschen: To-Dos behalten geht auch dort', async () => {
 await mitK5();
 win.eval("itemOverlay('K5', 'del')");
 await sleep(60);
 await ovAct('delkeep');
 expect(!saved().tasks.K5 && saved().tasks.r1 && saved().tasks.g5, 'Karte noch da oder To-Dos weg');
 await freshApp();
});
test('Rechtsklick-Menü: To-Do ohne Popup, Themenkarte fragt nach ihren To-Dos', async () => {
 await mitK5();
 const menu = (html, id) => { win.eval(`openContextMenu(${html}, 'Menü', document.querySelector('#acc .tc[data-id="${id}"]'))`); };
 menu("cardMenuItemsHtml(getTask('K5'))", 'K5');
 await click('.ctxmenu [data-act="carddel"]');
 expect(frageOffen() && $('#modal [data-v="delkeep"]'), 'Themenkarte fragt im Menü nicht nach den To-Dos');
 await abbrechen();
 menu("todoContextMenuHtml(getTask('g8'))", 'K8');
 await click('.ctxmenu [data-act="del"]');
 expect(!modalOpen() && !saved().tasks.g8, 'Menüpunkt „Löschen“ fragt nach oder löscht nicht');
 await freshApp();
});
