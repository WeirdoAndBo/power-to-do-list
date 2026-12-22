// Kopf einer Themenkarte im Planungsmodus: ganz rechts der Planungsschalter, bündig mit den Schaltern der To-Dos
// darunter, links davon der Pfeil zum Einklappen. Ohne Planungsmodus steht der Pfeil allein rechts.
test('Planungsschalter steht im Kopf einer Themenkarte ganz rechts, der Pfeil davor', async () => {
 const box = el => el.getBoundingClientRect();
 try {
  for (const width of ['390px', '1200px']) {
   frame.style.width = width;
   localStorage.setItem(KEY, JSON.stringify({ ...fokusData(), view: 'baum', planen: true }));
   await loadApp();
   await sleep(200);
   const card = () => $('.tc[data-id="FT"]');
   const pfeil = () => card().querySelector('.chd .cfold');
   const schalter = () => card().querySelector('.chd .today');
   const pruefe = wann => expect(box(pfeil()).width > 0 && box(pfeil()).right <= box(schalter()).left,
    `${width}, ${wann}: Der Pfeil steht nicht links vom Planungsschalter`);
   pruefe('offen');
   const unten = card().querySelector('.tlist .trow > .today i');
   expect(Math.abs(box(schalter().querySelector('i')).right - box(unten).right) <= 1, `${width}: Der Schalter im Kopf steht nicht über den Schaltern der To-Dos`);
   await click(pfeil());
   expect(card().classList.contains('cclosed'), `${width}: Der Pfeil klappt die Karte nicht zu`);
   pruefe('zugeklappt');
   win.eval('state.planen = false; render()');
   await sleep(50);
   expect(!schalter() && box(card()).right - box(pfeil()).right < 12, `${width}: Ohne Planungsmodus steht der Pfeil nicht ganz rechts`);
  }
 } finally {
  frame.style.width = '';
  await sleep(200);
  await freshApp();
 }
});
