// Federt der Browser am Anfang oder Ende einer Spalte nach, bewegt sich alles, was im scrollenden Element liegt. Darum
// stehen Spaltenkopf und festes Eingabefeld außerhalb davon, in der Übersicht wie im Tagesplan, am Handy und am Desktop.
test('Nachfedern am Spaltenende bewegt nur die Karten', async () => {
 const width = frame.style.width;
 const data = { ...testData(), view: 'baum' };
 for (let i = 0; i < 20; i++) {
  data.tasks['LK' + i] = { ...data.tasks.K8, id: 'LK' + i, area: 'fin', created: Date.now() + i };
  data.tasks['LT' + i] = { ...data.tasks.g8, id: 'LT' + i, t: 'Lang ' + i, in: 'LK' + i };
 }
 try {
  for (const px of [390, 1000]) {
   frame.style.width = px + 'px';
   frame.style.maxWidth = 'none';
   localStorage.setItem(KEY, JSON.stringify(data));
   await loadApp();
   await sleep(60);
   const scroller = el => win.eval('scrollParentY')(el);
   const col = $('.col[data-area="fin"]');
   const cards = scroller(col.querySelector('.card'));
   expect(cards && cards.matches('.colkarten'), `${px}px: Karten scrollen nicht in .colkarten`);
   expect(win.getComputedStyle(cards).overscrollBehaviorY === 'contain', `${px}px: Nachfedern der Karten ist aus oder geht auf die Seite über`);
   expect(!scroller(col.querySelector('.colhead')), `${px}px: Spaltenkopf liegt im scrollenden Teil`);
   if (px === 1000) expect(!scroller(col.querySelector('.colfuss .colnew')), 'Festes Eingabefeld liegt im scrollenden Teil');
   const top = col.querySelector('.colhead').getBoundingClientRect().bottom;
   expect(Math.abs(cards.getBoundingClientRect().top - top) < 1, `${px}px: Lücke zwischen Spaltenkopf und Karten`);
   // Nach dem Neuaufbau steht die Spalte noch an derselben Stelle
   cards.scrollTop = 150;
   win.eval('render()');
   expect(col !== $('.col[data-area="fin"]') && $('.col[data-area="fin"] .colkarten').scrollTop === 150, `${px}px: Spalte springt beim Neuaufbau`);
  }
 } finally {
  frame.style.width = width;
  frame.style.maxWidth = '';
  await freshApp();
 }
});
