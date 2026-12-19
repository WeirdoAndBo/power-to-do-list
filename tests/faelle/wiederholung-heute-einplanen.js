// Wiederkehrendes To-Do, das abgehakt auf seinen nächsten Tag wartet, von Hand für heute einplanen: Heute ist es dann
// zusätzlich dran, also wieder offen und im heutigen Tagesplan. Wieder herausnehmen hakt es wieder ab.
// g8 wiederholt sich jede Woche am Wochentag von morgen und wurde vor sechs Tagen abgehakt (heute nicht dran).
function heuteEinplanenData(planDays) {
 const d = testData();
 Object.assign(d, { planDays, view: 'baum', planen: true });
 d.tasks.g8.rep = { days: [win.eval('weekdayOfKey(addDaysToKey(todayKey(), 1))')], from: '2000-01-01', end: 'never' };
 Object.assign(d.tasks.g8, { done: true, doneAt: Date.now() - 6 * 864e5, repDone: win.eval('addDaysToKey(todayKey(), -6)'), today: false, todayDay: null });
 return d;
}
const todayRow = id => $(`#daylist .dcol[data-day="${win.eval('todayKey()')}"] .titem[data-id="${id}"]`)
 || (!$('#daylist .dcol[data-day]') && $(`#daylist .titem[data-id="${id}"]`));
test('Wiederkehrendes To-Do für heute einplanen (Tagesauswahl): wieder offen und heute im Tagesplan', async () => {
 await freshApp();
 localStorage.setItem(KEY, JSON.stringify(heuteEinplanenData('7')));
 await loadApp();
 const today = win.eval('todayKey()');
 const repDone = saved().tasks.g8.repDone;
 await click(`[data-act="today"][data-id="g8"]`);
 await click(`.ctxmenu .dpick[data-day="${today}"]`);
 let s = saved().tasks.g8;
 expect(s.today && s.todayDay === today, 'Nicht für heute eingeplant: ' + s.todayDay);
 expect(!s.done, 'Für heute eingeplant, bleibt aber abgehakt');
 expect(s.rep && s.repDone === repDone && !s.repExtra, 'Die Wiederholung hat sich verändert');
 await click('.wrap>.switch [data-view="heute"]');
 const row = todayRow('g8');
 expect(row && !row.closest('.donebox, .geschafft') && row.querySelector('.check[aria-checked="false"]'), 'Steht heute nicht offen im Tagesplan');
 // Heute abgehakt: wartet auf den nächsten fälligen Tag (morgen)
 await click(row.querySelector('.check'));
 await sleep(450);
 s = saved().tasks.g8;
 expect(s.done && s.repDone === today && s.rep, 'Abhaken nach dem Einplanen für heute klappt nicht: ' + JSON.stringify(s));
 await freshApp();
});
test('Wiederkehrendes To-Do für heute einplanen (nur heute) und wieder herausnehmen: wartet wieder abgehakt', async () => {
 await freshApp();
 localStorage.setItem(KEY, JSON.stringify(heuteEinplanenData('today')));
 await loadApp();
 const before = saved().tasks.g8;
 await click(`[data-act="today"][data-id="g8"]`);
 let s = saved().tasks.g8;
 expect(s.today && !s.done, 'Mit „Nur heute“ für heute eingeplant, bleibt aber abgehakt');
 await click(`[data-act="today"][data-id="g8"]`);
 s = saved().tasks.g8;
 expect(!s.today && s.done && s.repDone === before.repDone, 'Wieder herausgenommen, aber nicht wieder abgehakt: ' + JSON.stringify(s));
 expect(win.eval(`dayKeyOf(new Date(${s.doneAt}))`) === before.repDone, 'Wieder abgehakt, aber mit heutigem Datum');
 await freshApp();
});
test('Wiederkehrendes To-Do, seit dem letzten fälligen Tag offen: herausnehmen hakt es nicht ab', async () => {
 await freshApp();
 const d = heuteEinplanenData('today');
 // Am letzten fälligen Tag (vor sechs Tagen) nicht abgehakt: Es ist seitdem offen
 Object.assign(d.tasks.g8, { done: false, doneAt: null, repDone: win.eval('addDaysToKey(todayKey(), -13)') });
 localStorage.setItem(KEY, JSON.stringify(d));
 await loadApp();
 await click(`[data-act="today"][data-id="g8"]`);
 expect(saved().tasks.g8.today && !saved().tasks.g8.done, 'Offenes wiederholtes To-Do lässt sich nicht für heute einplanen');
 await click(`[data-act="today"][data-id="g8"]`);
 expect(!saved().tasks.g8.today && !saved().tasks.g8.done, 'Herausnehmen hakt ein offenes wiederholtes To-Do ab');
 await freshApp();
});
