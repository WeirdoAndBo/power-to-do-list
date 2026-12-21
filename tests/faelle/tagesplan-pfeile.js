// Handy: Bei Mehrtagesplanung stehen im Tagesplan dieselben Pfeile neben der Eingabezeile wie in der Übersicht.
// Tippen = ein Tag weiter, lange drücken = Menü mit allen Tagen. Mit nur einem Tag gibt es keine Pfeile.
test('Pfeile neben der Eingabezeile wechseln im Tagesplan den Tag', async () => {
 const visible = el => el.offsetParent !== null;
 const open = async planDays => {
  localStorage.setItem(KEY, JSON.stringify({ ...testData(), view: 'heute', planDays }));
  await loadApp();
 };
 const press = async (el, ms) => {
  const r = el.getBoundingClientRect();
  const o = { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch', button: 0, clientX: r.left + 10, clientY: r.top + 10 };
  el.dispatchEvent(new win.PointerEvent('pointerdown', o));
  await sleep(ms);
  el.dispatchEvent(new win.PointerEvent('pointerup', o));
  el.click();
  await sleep(60);
 };
 frame.style.width = '390px';
 await sleep(200);
 try {
  await open('today');
  expect(!$$('.qarrow').some(visible), 'Mit nur einem Tag stehen Pfeile neben dem Feld');

  await open('7');
  const prev = $('.qprev'), next = $('.qnext'), list = $('#daylist'), days = $$('.dcol');
  const shown = () => days.findIndex(c => Math.abs(c.getBoundingClientRect().left - list.getBoundingClientRect().left) < 3);
  expect(visible(prev) && visible(next), 'Pfeile fehlen bei mehreren Tagen');
  expect(prev.classList.contains('off') && !next.classList.contains('off'), 'Am ersten Tag ist nicht genau der linke Pfeil ausgegraut');
  expect(/Tag/.test(next.getAttribute('aria-label')), 'Pfeil heißt für Vorlesehilfen nicht „Tag“');

  // Zweimal schnell tippen = zwei Tage weiter, auch wenn die Spalten noch scrollen
  next.click();
  next.click();
  expect(days[2].classList.contains('jump'), 'Zweimal schnell tippen führt nicht zum dritten Tag');
  await sleep(1000);
  expect(shown() === 2, `Nach zwei Tipps steht Spalte ${shown()} statt 2 da`);
  await click(prev);
  await sleep(1000);
  expect(shown() === 1 && /morgen/.test($('#qin').placeholder), 'Pfeil zurück zeigt nicht „morgen“: ' + $('#qin').placeholder);

  // Lange drücken: alle Tage, der sichtbare ist markiert, das Loslassen blättert nicht
  await press(next, 600);
  const items = $$('.ctxmenu [data-act="goday"]');
  expect(items.length === days.length, `Menü zeigt ${items.length} statt ${days.length} Tage`);
  expect(items[1].getAttribute('aria-current') === 'true', 'Sichtbarer Tag ist im Menü nicht markiert');
  expect(shown() === 1, 'Loslassen nach dem langen Drücken blättert weiter');
  await click(items.at(-1));
  await sleep(1200);
  expect(!$('.ctxmenu') && shown() === days.length - 1, 'Menü springt nicht zum letzten Tag');
  expect(next.classList.contains('off') && !prev.classList.contains('off'), 'Am letzten Tag ist nicht genau der rechte Pfeil ausgegraut');

  // Zurück in der Übersicht wechseln die Pfeile wieder die Kategorie
  await click('.wrap>.switch [data-view="baum"]');
  expect(/Kategorie/.test(next.getAttribute('aria-label')), 'Pfeil in der Übersicht heißt nicht mehr „Kategorie“');
 } finally {
  frame.style.width = '';
  await sleep(200);
  await freshApp();
 }
});
