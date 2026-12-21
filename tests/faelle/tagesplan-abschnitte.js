// Abschnitte im Tagesplan: Ein Eintrag mit „---“ wird eine Zwischenüberschrift des Tages (kein To-Do), zählt nicht
// bei den Positionszahlen mit, lässt sich bearbeiten und löschen. Abschnittssets aus den Einstellungen des
// Tagesplans lassen sich pro Tag an- und ausschalten. Vergangene Tage verlieren ihre Abschnitte.
test('Tagesplan: Abschnitte mit „---“ und Abschnittssets', async () => {
 const heads = () => $$('#daylist .dhead .dht').map(el => el.textContent);
 try {
  // Nur heute, mit Positionszahlen
  localStorage.setItem(KEY, JSON.stringify({ ...testData(), view: 'heute', heuteNumbers: true }));
  await loadApp();
  win.eval(`getTask('c').todayOrder = 1; getTask('k1').todayOrder = 2; save(); render();`);
  await sleep(60);
  const before = todoCount();
  // „---Vormittag“ in der Schnelleingabe: Abschnitt, kein To-Do, keine Frage nach dem Bereich
  await type('#qin', '---Vormittag');
  win.eval('quickAdd()');
  await sleep(80);
  expect(todoCount() === before, 'Aus „---Vormittag“ wurde ein To-Do');
  expect(!$('.ctxmenu'), 'Für einen Abschnitt wird nach dem Bereich gefragt');
  expect((saved().dayHeads || []).length === 1 && saved().dayHeads[0].t === 'Vormittag', 'Abschnitt nicht gespeichert: ' + JSON.stringify(saved().dayHeads));
  expect(heads().join() === 'Vormittag', 'Abschnitt steht nicht im Tagesplan: ' + heads().join());
  // Steht nach den geplanten Karten; Positionszahlen zählen ihn nicht mit
  const order = () => $$('#daylist > .card, #daylist > .dhead').map(el => el.classList.contains('dhead') ? 'H' : 'K');
  expect(order().at(-1) === 'H', 'Neuer Abschnitt steht nicht am Ende: ' + order().join(''));
  const nums = $$('#daylist .hnum').map(el => el.textContent);
  expect(nums.join() === nums.map((_, i) => i + 1).join(), 'Positionszahlen zählen den Abschnitt mit: ' + nums.join());
  // Nach oben schieben (Pfeiltaste am Griff): Er steht vor den Karten
  const grip = () => $('#daylist .dhead .cgrip');
  for (let i = 0; i < 5; i++) await pressKey(grip(), 'ArrowUp');
  expect(order()[0] === 'H', 'Abschnitt lässt sich nicht nach oben schieben: ' + order().join(''));
  // Neues To-Do landet unten, also unter dem Abschnitt
  await type('#qin', 'Neues unter Vormittag');
  win.eval(`quickAdd('arbeit')`);
  await sleep(80);
  expect(order()[0] === 'H' && order().at(-1) === 'K', 'Neues To-Do steht nicht unter dem Abschnitt: ' + order().join(''));
  // Doppelt tippen: bearbeiten
  await dblclick('#daylist .dhead .dht');
  const field = $('#daylist .dhead .tinput');
  expect(field, 'Doppeltipp öffnet kein Bearbeitungsfeld');
  field.value = 'Früh';
  await pressKey(field, 'Enter');
  expect(saved().dayHeads[0].t === 'Früh', 'Umbenennen klappt nicht: ' + JSON.stringify(saved().dayHeads));
  // Mülleimer steht erst im Bearbeitungsmodus: weg, Rückgängig: wieder da
  expect(!$('#daylist .dhead .del'), 'Mülleimer ist schon ohne Bearbeiten zu sehen');
  await dblclick('#daylist .dhead .dht');
  await click('#daylist .dhead .editdel');
  expect(!(saved().dayHeads || []).length && !heads().length, 'Abschnitt lässt sich nicht löschen');
  await undoLast();
  expect(heads().join() === 'Früh', 'Rückgängig bringt den Abschnitt nicht zurück: ' + heads().join());

  // Abschnittssets bei drei Planungstagen
  localStorage.setItem(KEY, JSON.stringify({ ...testData(), view: 'heute', planDays: '3' }));
  await loadApp();
  const cols = () => $$('#daylist .dcards').map(el => el.dataset.day);
  const colHeads = key => $$(`#daylist .dcards[data-day="${key}"] .dhead .dht`).map(el => el.textContent);
  const colOrder = key => $$(`#daylist .dcards[data-day="${key}"] > :is(.card, .rnext, .dhead)`).map(el => el.classList.contains('dhead') ? el.textContent.trim() : el.dataset.id);
  await click('.daymenu');
  await ovSec('sets');
  await ovAct('hsnew');
  const setOf = i => win.eval('state.headSets')[i];
  expect(setOf(0) && setOf(0).on, 'Erstes neues Set ist nicht gleich an');
  const setId = setOf(0).id;
  const area = $(`#modal .hsheads[data-set="${setId}"]`);
  area.value = 'Morgens\n---Mittag\n\nAbend';
  area.dispatchEvent(new win.Event('change', { bubbles: true }));
  await sleep(30);
  expect(setOf(0).heads.join() === 'Morgens,Mittag,Abend', 'Abschnitte des Sets: ' + setOf(0).heads.join());
  expect($$(`#modal input[name="hsday"][data-set="${setId}"]`).length === 7, 'Nicht alle sieben Wochentage zur Auswahl');
  await ovOk();
  // An allen drei Tagen, ganz oben
  cols().forEach(key => {
   expect(colHeads(key).join() === 'Morgens,Mittag,Abend', `Abschnitte am ${key}: ` + colHeads(key).join());
   expect(colOrder(key).slice(0, 3).join() === 'Morgens,Mittag,Abend', `Abschnitte stehen am ${key} nicht oben: ` + colOrder(key).join());
  });
  // Wochentag von morgen aus: dort weg, an den anderen Tagen bleibt es
  const tomorrow = cols()[1];
  const wdTomorrow = win.eval(`weekdayOfKey('${tomorrow}')`);
  await click('.daymenu');
  await ovSec('sets');
  await ovCheck(`hsday"][value="${wdTomorrow}`, false);
  await ovOk();
  expect(!colHeads(tomorrow).length && colHeads(cols()[0]).length === 3, 'Wochentag ausschalten wirkt nicht: ' + cols().map(k => colHeads(k).length).join());
  // Zweites Set: Beim Einschalten kommt die Nachfrage, „Nein“ nimmt es zurück
  await click('.daymenu');
  await ovSec('sets');
  await ovAct('hsnew');
  expect(setOf(1) && !setOf(1).on, 'Zweites Set ist gleich an');
  const set2 = setOf(1).id;
  const on2 = $(`#modal input[name="hson"][data-set="${set2}"]`);
  on2.checked = true;
  on2.dispatchEvent(new win.Event('change', { bubbles: true }));
  await sleep(30);
  expect($('#modal .hswarn'), 'Keine Nachfrage beim Kombinieren zweier Sets');
  await ovAct('hsundo');
  expect(!setOf(1).on && !$('#modal .hswarn'), '„Nein“ nimmt das Einschalten nicht zurück');
  await ovOk();
  expect(colHeads(cols()[0]).join() === 'Morgens,Mittag,Abend', 'Nach „Nein“ stehen andere Abschnitte da: ' + colHeads(cols()[0]).join());
  // Wochentag von morgen wieder an
  await click('.daymenu');
  await ovSec('sets');
  await ovCheck(`hsday"][data-set="${setId}"][value="${wdTomorrow}`, true);
  await ovOk();
  expect(colHeads(tomorrow).length === 3, 'Wochentag wieder an bringt die Abschnitte nicht');

  // Wiederholtes To-Do in „Mittag“ ziehen: an den anderen Tagen steht es auch unter „Mittag“
  win.eval(`getTask('ex').rep = { days: [0, 1, 2, 3, 4, 5, 6], from: '2000-01-01', end: 'never' }; applyRepeats(); save(); render();`);
  await sleep(60);
  const today = cols()[0];
  const exEl = () => $(`#daylist .dcards[data-day="${today}"] .card[data-id="ex"]`);
  expect(exEl(), 'Wiederholtes To-Do steht heute nicht im Plan');
  win.eval(`(() => { const el = document.querySelector('#daylist .dcards[data-day="${today}"] .card[data-id="ex"]');
   const mittag = [...el.parentElement.querySelectorAll('.dhead')].find(h => h.textContent.includes('Mittag'));
   mittag.after(el); saveDayOrder(el); render(); })()`);
  await sleep(60);
  const after = (key, id) => { const o = colOrder(key); return o[o.indexOf('Mittag') + 1] === id; };
  expect(after(today, 'ex'), 'Heute steht es nicht unter Mittag: ' + colOrder(today).join());
  cols().slice(1).forEach(key => expect(after(key, 'ex'), `Am ${key} steht es nicht unter Mittag: ` + colOrder(key).join()));
  // Von Hand an einem anderen Tag woanders hin: bleibt dort
  const third = cols()[2];
  win.eval(`(() => { const el = document.querySelector('#daylist .dcards[data-day="${third}"] .rnext[data-id="ex"]');
   const abend = [...el.parentElement.querySelectorAll('.dhead')].find(h => h.textContent.includes('Abend'));
   abend.after(el); saveDayOrder(el); render(); })()`);
  await sleep(60);
  const o3 = colOrder(third);
  expect(o3[o3.indexOf('Abend') + 1] === 'ex', 'Von Hand verschoben bleibt es nicht unter Abend: ' + o3.join());
  expect(after(today, 'ex'), 'Heute rutscht es mit: ' + colOrder(today).join());
  expect(after(cols()[1], 'ex'), 'Morgen rutscht es mit: ' + colOrder(cols()[1]).join());
  // Heute noch einmal in „Morgens“: morgen folgt, der von Hand platzierte Tag bleibt unter Abend
  win.eval(`(() => { const el = document.querySelector('#daylist .dcards[data-day="${today}"] .card[data-id="ex"]');
   const morgens = [...el.parentElement.querySelectorAll('.dhead')].find(h => h.textContent.includes('Morgens'));
   morgens.after(el); saveDayOrder(el); render(); })()`);
  await sleep(60);
  const under = (key, head) => { const o = colOrder(key); return o[o.indexOf(head) + 1] === 'ex'; };
  expect(under(today, 'Morgens') && under(cols()[1], 'Morgens'), 'Heute und morgen nicht unter Morgens: ' + colOrder(cols()[1]).join());
  expect(under(third, 'Abend'), 'Von Hand platzierter Tag folgt trotzdem: ' + colOrder(third).join());

  // Vergangene Tage verlieren ihre Abschnitte
  win.eval(`state.dayHeads = [{ id: 'alt', t: 'Gestern', day: '2000-01-01', order: 1 }, { id: 'neu', t: 'Heute', day: todayKey(), order: 1 }]; clearPastDays(); save(); render();`);
  await sleep(60);
  expect(saved().dayHeads.map(h => h.id).join() === 'neu', 'Abschnitt eines vergangenen Tages bleibt: ' + JSON.stringify(saved().dayHeads));
 } finally {
  await freshApp();
 }
});
