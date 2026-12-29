// Das Android-Widget zeigt dieselben Karten wie der Tagesplan. bruecke() steht in android-widget.js.
test('Android-Widget: Karten, Eingeklapptes und Abschnitte wie im Tagesplan', async () => {
 try {
  const { at } = await bruecke();
  win.eval(`{ Object.values(state.tasks).forEach(t => { t.today = false; t.todayDay = null; delete t.rep; });
   const make = (id, t, cat, titles) => { const c = newCard({ id, t, theme: !!t, cat: state.cats[cat].id }); let last = '';
    titles.forEach(x => { last = insertTodo(x, c, 'at', last).id; }); };
   make('W1', '', 0, ['Schreiben', 'Verschicken', 'Nachfassen']);
   make('W2', 'Steuer', 1, ['Belege', 'Formular']);
   make('W3', '', 1, ['Gießen']);
   make('W4', '', 0, ['Rechnung', 'Termin']);
   const find = t => allTasks().find(x => x.t === t);
   find('Verschicken').needs = [find('Schreiben').id]; find('Nachfassen').needs = [find('Verschicken').id];
   find('Formular').needs = [find('Belege').id];
   ['Schreiben', 'Verschicken', 'Nachfassen', 'Gießen', 'Rechnung', 'Termin'].forEach(t => setToday(find(t).id, true, todayKey()));
   setToday('W2', true, todayKey());
   addDayHead('Abends', todayKey());
   find('Rechnung').important = true;
   foldOpen.add(find('Belege').id);
   save(); render(); }`);
  await sleep(450);
  const view = win.eval('state.view');
  const short = day => at(day).karten.map(k => k.h ? '#' + k.h : k.z.map(z => z.t + (z.f.length ? `(${z.f.map(x => x.t)})` : '')).join('+')).join(' | ');
  expect(short(0) === 'Schreiben(Verschicken,Nachfassen) | Gießen | Rechnung+Termin | Belege(Formular) | #Abends', 'Heute: ' + short(0));
  const rows = at(0).karten.flatMap(k => k.z || []);
  const row = t => rows.find(x => x.t === t);
  expect(row('Belege').u === 'Steuer' && row('Schreiben').u === 'Nachfassen', 'Beschriftung fehlt: ' + JSON.stringify(rows));
  expect(row('Rechnung').v && !row('Termin').v && !rows.some(x => x.w), 'Wichtig oder Wartend falsch');
  expect(row('Schreiben').f[0].w && row('Schreiben').f[0].n.join() === row('Schreiben').i, 'Eingeklapptes wartet nicht');
  expect(/^#[0-9a-f]{6}$/i.test(at(0).karten[0].c), 'Farbe fehlt');
  // Die App selbst bleibt, wie sie war: Ansicht und Aufgeklapptes
  expect(win.eval(`state.view`) === view && win.eval('[...foldOpen].length') === 1, 'Ansicht oder Aufgeklapptes verändert');
  // Die nächsten Tage: genauso zusammengefasst, auch wenn die App bis dahin zu bleibt
  win.eval(`state.heuteCarry = 'carry'; save();`);
  await sleep(450);
  expect(short(1).includes('Schreiben(Verschicken,Nachfassen)') && short(1).includes('Rechnung+Termin'), 'Morgen: ' + short(1));
  // Mehrere Tage nebeneinander: Das Widget zeigt nur heute
  win.eval(`{ setToday(allTasks().find(t => t.t === 'Gießen').id, true, dayKeyOf(planDate(1))); state.planDays = '3'; save(); render(); }`);
  await sleep(450);
  expect(!short(0).includes('Gießen') && short(0).includes('Rechnung+Termin') && short(1).includes('Gießen'), 'Mehrere Tage: ' + short(0) + ' / ' + short(1));
 } finally { await freshApp(); }
});
