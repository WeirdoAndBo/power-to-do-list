// Desktop: Der erste Bereich hat aufgeklappt denselben Abstand zur Kopfleiste (8px) wie jeder andere Bereich,
// den das Aufklappen unter die Kopfleiste schiebt. Vorher klebte nur der erste direkt daran.
test('Desktop: Erster Bereich offen mit gleichem Abstand zur Kopfleiste wie die anderen', async () => {
 const own = localStorage.getItem('powerliste-theme');
 frame.style.width = '1100px';
 try {
  for (const theme of ['light', 'dark']) {
   localStorage.setItem('powerliste-theme', theme);
   await freshApp();
   const gap = () => {
    const open = [...doc.querySelectorAll('#acc>.cat.open')].find(e => e.getBoundingClientRect().bottom > 60);
    return Math.round(open.getBoundingClientRect().top - $('.wrap>header').getBoundingClientRect().bottom);
   };
   expect($('#acc>.cat.open') === $('#acc>[data-cat]'), `${theme}: Der erste Bereich ist am Anfang nicht offen`);
   const first = gap();
   expect(first === 8, `${theme}: Erster Bereich hat ${first}px Abstand zur Kopfleiste statt 8px`);
   // Ein anderer Bereich: Aufklappen schiebt ihn unter die Kopfleiste
   await click('#acc>.catbar:not(.new) .cball');
   await sleep(900);
   const other = gap();
   expect(other === first, `${theme}: Anderer Bereich hat ${other}px Abstand, der erste ${first}px`);
  }
 } finally {
  if (own === null) localStorage.removeItem('powerliste-theme'); else localStorage.setItem('powerliste-theme', own);
  frame.style.width = '';
  await sleep(200);
  await freshApp();
 }
});
