// Der Play-Knopf für den Fokusmodus steht im Mehrtagesplan nur am heutigen Tag: an einzelnen To-Dos und an Päckchen
// (ganze Themenkarte). Übriggebliebenes von gestern zählt als heute, kommende Wiederholungen haben keinen.
test('Play-Knopf im Tagesplan nur am heutigen Tag', async () => {
 await freshApp();
 const tag = n => win.eval(`addDaysToKey(todayKey(), ${n})`);
 const d = testData();
 const now = Date.now();
 const T = (id, t, x = {}) => ({ id, t, needs: [], soft: [], done: false, doneAt: null, goal: false, cat: null, area: null, prio: 0, created: now, ...x });
 const C = (id, t, x = {}) => T(id, t, { kind: 'card', cat: d.cats[0].id, backlog: false, theme: !!t, ...x });
 const plan = (n, o) => ({ today: true, todayDay: tag(n), todayOrder: o });
 const wochentag = win.eval('weekdayOfKey(addDaysToKey(todayKey(), 2))');
 d.tasks = Object.fromEntries([
  C('K1', ''), T('gestern', 'Von gestern', { in: 'K1', ord: 0, ...plan(-1, 1) }),
  C('K2', ''), T('heute', 'Heute dran', { in: 'K2', ord: 0, ...plan(0, 2) }),
  C('K3', ''), T('morgen', 'Morgen dran', { in: 'K3', ord: 0, ...plan(1, 3) }),
  C('PH', 'Paket heute', plan(0, 4)), T('ph', 'Teil heute', { in: 'PH', ord: 0, ...plan(0, 4) }),
  C('PM', 'Paket morgen', plan(1, 5)), T('pm', 'Teil morgen', { in: 'PM', ord: 0, ...plan(1, 5) }),
  C('K4', ''), T('rep', 'Kommt wieder', { in: 'K4', ord: 0, rep: { days: [wochentag], from: '2000-01-01', end: 'never' } })
 ].map(t => [t.id, t]));
 Object.assign(d, { planDays: '7', view: 'heute', planen: false });
 localStorage.setItem(KEY, JSON.stringify(d));
 await loadApp();
 const spalte = n => `#daylist .dcol[data-day="${tag(n)}"]`;
 const plays = sel => $$(sel + ' .fkplay').map(b => b.dataset.id).sort().join();
 expect($(spalte(1) + ' .titem[data-id="morgen"]') && $(spalte(1) + ' .pkhead[data-id="PM"]') && $(spalte(2) + ' .rnext[data-id="rep"]'),
  'Ausgangslage: Geplantes, Päckchen oder Wiederholung fehlt an den späteren Tagen');
 expect(plays(spalte(0)) === ['PH', 'gestern', 'heute', 'ph'].sort().join(), 'Heute haben nicht alle To-Dos und Päckchen einen Play-Knopf: ' + plays(spalte(0)));
 expect($$('#daylist .fkplay').every(b => b.closest('.dcol').dataset.day === tag(0)), 'An einem späteren Tag steht ein Play-Knopf: ' + plays('#daylist'));
 // Auf heute umgeplant bekommt es den Knopf, zurück auf morgen verliert es ihn
 win.eval(`moveToDay(getTask('morgen'), ${JSON.stringify(tag(0))}); save(); render();`);
 expect($(spalte(0) + ' .fkplay[data-id="morgen"]'), 'Auf heute verschoben fehlt der Play-Knopf');
 win.eval(`moveToDay(getTask('morgen'), ${JSON.stringify(tag(1))}); save(); render();`);
 expect(!$('#daylist .fkplay[data-id="morgen"]'), 'Auf morgen verschoben bleibt der Play-Knopf stehen');
 await freshApp();
});
