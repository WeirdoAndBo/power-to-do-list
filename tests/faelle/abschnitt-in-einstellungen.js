// Falsch einsortiertes wiederholtes To-Do: In seinen Einstellungen unter „Wiederkehren einstellen“ steht „Abschnitt im
// Tagesplan“. Die Wahl gilt heute und an allen folgenden Tagen, auch an Tagen, an denen es von Hand platziert wurde.
test('Abschnitt eines wiederholten To-Dos in den Einstellungen ändern', async () => {
 const d = { ...testData(), view: 'heute', planDays: '3', headSets: [{ id: 'tag', name: 'Mein Tag', heads: ['Morgens', 'Mittag', 'Abend'], on: true }] };
 d.tasks.ex.rep = { days: [0, 1, 2, 3, 4, 5, 6], from: '2000-01-01', end: 'never' };
 d.tasks.ex.headPlace = { tag: 0 };
 try {
  localStorage.setItem(KEY, JSON.stringify(d));
  await loadApp();
  const days = $$('#daylist .dcards').map(el => el.dataset.day);
  const sectionOn = key => {
   let head = '';
   for (const el of $$(`#daylist .dcards[data-day="${key}"] > :is(.card, .rnext, .dhead)`)) {
    if (el.classList.contains('dhead')) head = el.textContent.trim();
    else if (el.dataset.id === 'ex') return head;
   }
   return null;
  };
  const sections = () => days.map(sectionOn).join();
  const choose = async value => {
   win.eval(`void itemOverlay('ex', 'rep')`);
   await sleep(60);
   await ovPick('hp_tag', value);
   await ovOk();
  };
  expect(sections() === 'Morgens,Morgens,Morgens', 'Ausgangslage: ' + sections());
  // Übermorgen von Hand woanders hin
  win.eval(`(() => { const list = document.querySelector('#daylist .dcards[data-day="${days[2]}"]'), el = list.querySelector('[data-id="ex"]');
   [...list.querySelectorAll('.dhead')].at(-1).after(el); saveDayOrder(el); render(); })()`);
  await sleep(60);
  expect(sections() === 'Morgens,Morgens,Abend', 'Von Hand verschoben: ' + sections());
  await choose('1');
  expect(sections() === 'Mittag,Mittag,Mittag', 'Wahl gilt nicht an allen Tagen: ' + sections());
  expect(!saved().tasks.ex.headHand && saved().tasks.ex.headPlace.tag === 1, 'Nicht gemerkt: ' + JSON.stringify(saved().tasks.ex));
  await undoLast();
  expect(sections() === 'Morgens,Morgens,Abend', 'Rückgängig klappt nicht: ' + sections());
  // Heute schon abgehakt: Die folgenden Tage lassen sich trotzdem ändern
  win.eval(`toggleDone('ex')`);
  await sleep(700);
  await choose('2');
  expect(sectionOn(days[1]) === 'Abend' && sectionOn(days[2]) === 'Abend', 'Heute abgehakt, Folgetage nicht geändert: ' + sections());
  // „Keiner“ vergisst den Abschnitt
  await choose('');
  expect(!saved().tasks.ex.headPlace, '„Keiner“ vergisst den Abschnitt nicht');
 } finally {
  await freshApp();
 }
});
// Zwei Sets an verschiedenen Wochentagen: Jedes merkt sich seinen eigenen Abschnitt
test('Abschnitt merken: Sets an verschiedenen Wochentagen getrennt', async () => {
 try {
  await freshApp();
  const r = win.eval(`(() => {
   const wd = weekdayOfKey(todayKey());
   state.planDays = '3';
   state.headSets = [{ id: 'a', name: 'A', heads: ['Früh', 'Spät'], on: true, days: [wd] }, { id: 'b', name: 'B', heads: ['Eins', 'Zwei'], on: true, days: [(wd + 1) % 7] }];
   const t = getTask('ex');
   t.rep = { days: [0, 1, 2, 3, 4, 5, 6], from: '2000-01-01', end: 'never' };
   applyRepeats();
   setHeadPlace(t, getHeadSet('b'), 1);
   followHeadPlace(t, todayKey(), setHeadsOn(getHeadSet('a'), todayKey())[0]);
   return JSON.stringify(t.headPlace);
  })()`);
  const place = JSON.parse(r);
  expect(place.a === 0 && place.b === 1, 'Abschnitte nicht getrennt gemerkt: ' + r);
 } finally {
  await freshApp();
 }
});
