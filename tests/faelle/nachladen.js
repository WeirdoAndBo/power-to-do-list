// Nach unten ziehen lädt Neues (js/app/23-nachladen.js).
const ziehFinger = (el, wege) => {
 const r = el.getBoundingClientRect(), x = r.left + 20, y = r.top + 10;
 const send = (type, dx, dy) => {
  const t = new win.Touch({ identifier: 1, target: el, clientX: x + dx, clientY: y + dy });
  el.dispatchEvent(new win.TouchEvent(type, { bubbles: true, cancelable: true, touches: type === 'touchend' ? [] : [t], changedTouches: [t] }));
 };
 send('touchstart', 0, 0);
 wege.forEach(([dx, dy]) => send('touchmove', dx, dy));
 send('touchend', ...wege.at(-1));
};
test('Nachladen: herunterziehen lädt, zu kurz, seitlich oder von weiter unten nicht', async () => {
 await freshApp();
 frame.style.width = '390px';
 await sleep(200);
 try {
  win.eval('window.geladen = 0; nachladen = async () => { window.geladen++; }');
  const el = $('.wrap');
  ziehFinger(el, [[0, 20], [0, 60]]);
  expect(win.geladen === 0, 'Lädt schon bei kurzem Ziehen');
  ziehFinger(el, [[30, 5], [200, 200]]);
  expect(win.geladen === 0, 'Lädt beim seitlichen Wischen');
  ziehFinger(el, [[0, 20], [0, 220]]);
  expect(win.geladen === 1, 'Herunterziehen lädt nicht');
  expect(!$('#nachladen').classList.contains('an'), 'Die Anzeige bleibt stehen');
  const rolle = doc.createElement('div');
  rolle.style.cssText = 'height:50px;overflow:auto';
  rolle.innerHTML = '<p style="height:400px"></p>';
  el.prepend(rolle);
  rolle.scrollTop = 30;
  ziehFinger(rolle.firstChild, [[0, 20], [0, 220]]);
  expect(win.geladen === 1, 'Lädt, obwohl die Liste nicht ganz oben ist');
 } finally {
  frame.style.width = '';
  await freshApp();
 }
});
test('Nachladen: mit Trackpad oder Mausrad ganz oben weiter nach oben scrollen', async () => {
 await freshApp();
 try {
  win.eval('window.geladen = 0; nachladen = async () => { window.geladen++; }');
  const rad = deltaY => $('.wrap').dispatchEvent(new win.WheelEvent('wheel', { bubbles: true, deltaY }));
  rad(40); rad(-400);
  expect(win.geladen === 0, 'Zählt auch, was mit Scrollen nach unten begann');
  await sleep(300);
  rad(-120); rad(-120); rad(-120); rad(-120);
  expect(win.geladen === 1, 'Weiterscrollen lädt nicht genau einmal: ' + win.geladen);
  await sleep(300);
 } finally { await freshApp(); }
});
test('Nachladen: ohne Synchronisation kommt eine Antwort, die Anzeige verschwindet', async () => {
 await freshApp();
 const vorher = JSON.stringify(saved());
 await win.eval('nachladen()');
 expect(/Alles aktuell/.test(toastText()) && !$('#nachladen').matches('.an, .laeuft'), 'Keine Antwort oder Anzeige noch da');
 expect(JSON.stringify(saved()) === vorher, 'Nachladen hat die Liste geändert');
});
