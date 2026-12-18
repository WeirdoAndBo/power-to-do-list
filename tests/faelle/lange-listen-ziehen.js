// 1.26.1: Lange Liste (höher als das Fenster): Beim Ziehen über den Rand der Spalte hinaus (oben auf die Kopfzeile,
// unten auf die Leiste) scrollt die Spalte weiter, bis ganz an den Anfang bzw. das Ende. Vorher hörte das Scrollen
// auf, sobald der Zeiger die Spalte verließ, und der Punkt ließ sich nur bis zum Fensterrand verschieben.
test('1.26.1: Lange Liste: Punkt vom Ende ganz nach oben und vom Anfang ganz nach unten ziehen', async () => {
 await freshApp();
 const d = saved(); d.tasks.g8.t = 'Liste: Lang';
 d.tasks.g8.list = Array.from({ length: 40 }, (_, i) => ({ id: 'n' + i, t: 'Punkt ' + i, done: false }));
 win.localStorage.setItem(KEY, JSON.stringify(d));
 await loadApp();
 const order = () => saved().tasks.g8.list.map(i => i.id);
 const row = id => $(`.titem[data-id="g8"] .litem[data-i="${id}"]`);
 const column = () => win.eval('scrollParentY')(row('n0').parentElement);
 expect(column() && column().scrollHeight > column().clientHeight + 200, 'Liste ist nicht länger als die Spalte');
 // Langsam über den Rand hinaus ziehen, dort warten, bis die Spalte am Ende ist, dann loslassen
 const dragOut = async (el, y) => {
  const col = column();   // nach jedem Ablegen neu gezeichnet
  el.scrollIntoView({ block: 'center' });
  await sleep(50);
  const box = el.querySelector('.lt').getBoundingClientRect();
  const x = box.left + 10, y0 = box.top + box.height / 2;
  pointer(el.querySelector('.lt'), 'pointerdown', x, y0);
  for (let i = 1; i <= 8; i++) { pointer(doc.body, 'pointermove', x, y0 + (y - y0) * i / 8); await sleep(20); }
  const atEnd = () => y < y0 ? col.scrollTop <= 0 : col.scrollTop >= col.scrollHeight - col.clientHeight - 1;
  for (let i = 0; i < 60 && !atEnd(); i++) await sleep(50);
  await sleep(200);
  pointer(doc.body, 'pointerup', x, y);
  await sleep(400);
 };
 await dragOut(row('n39'), 3);
 expect(order()[0] === 'n39', 'Letzter Punkt kommt nicht ganz nach oben: ' + order().slice(0, 4).join(','));
 await dragOut(row('n0'), win.innerHeight - 3);
 expect(order().at(-1) === 'n0', 'Erster Punkt kommt nicht ganz nach unten: ' + order().slice(-4).join(','));
 expect(order().length === 40, 'Punkte verloren');
});
