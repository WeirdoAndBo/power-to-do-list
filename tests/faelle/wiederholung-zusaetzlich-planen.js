// Wiederkehrendes To-Do zusätzlich an einem anderen Tag planen (task.repExtra): Wer ein wiederholtes To-Do über die
// Tagesauswahl an einem Tag einplant, an dem die Wiederholung es nicht bringt, bekommt es dort zusätzlich. Die
// Wiederholung bleibt, das heutige Exemplar im Tagesplan auch.
// g8 wiederholt sich jede Woche am heutigen Wochentag, die nächsten sechs Tage sind also keine fälligen Tage.
function zusaetzlichData() {
 const d = testData();
 Object.assign(d, { planDays: '7', view: 'heute', planen: true });
 d.tasks.g8.rep = { days: [win.eval('weekdayOfKey(todayKey())')], from: '2000-01-01', end: 'never' };
 return d;
}
const repPreview = (id, day) => $(`#daylist .dcol[data-day="${day}"] .rnext[data-id="${id}"]`);
test('Wiederkehrendes To-Do zusätzlich an einem anderen Tag planen: erscheint dort, Wiederholung bleibt', async () => {
 await freshApp();
 localStorage.setItem(KEY, JSON.stringify(zusaetzlichData()));
 await loadApp();
 const today = win.eval('todayKey()');
 const extra = win.eval('addDaysToKey(todayKey(), 2)');
 expect(saved().tasks.g8.today && saved().tasks.g8.todayDay === today, 'Ausgangslage: g8 steht nicht heute im Tagesplan');
 expect(!repPreview('g8', extra), 'Ausgangslage: g8 steht schon am Tag ohne Wiederholung');
 // Planungsschalter → Tagesauswahl → Tag ohne Wiederholung
 await click(`#daylist .card [data-act="today"][data-id="g8"]`);
 await click(`.ctxmenu .dpick[data-day="${extra}"]`);
 const s = saved().tasks.g8;
 expect((s.repExtra || []).includes(extra), 'Der zusätzliche Tag wird nicht gemerkt: ' + JSON.stringify(s.repExtra));
 expect(s.today && s.todayDay === today, 'Das heutige Exemplar ist aus dem Tagesplan verschwunden: ' + s.todayDay);
 expect(s.rep && s.rep.days.length === 1, 'Die Wiederholung hat sich verändert');
 expect(repPreview('g8', extra), 'Am zusätzlich geplanten Tag steht das To-Do nicht im Mehrtagesplan');
 expect(repPreview('g8', extra).querySelector('[data-act="repskip"][aria-checked="true"]'), 'Zusätzlicher Tag ohne eingeschalteten Schalter');
 // Die Tagesauswahl bleibt offen und zeigt beide Tage angehakt
 const checked = $$('.ctxmenu .dpick[aria-checked="true"]').map(b => b.dataset.day).sort().join();
 expect(checked === [today, extra].sort().join(), 'Tagesauswahl zeigt nicht heute und den zusätzlichen Tag: ' + checked);
 // Nochmal tippen nimmt den zusätzlichen Tag wieder heraus, heute bleibt
 await click(`.ctxmenu .dpick[data-day="${extra}"]`);
 expect(!saved().tasks.g8.repExtra && saved().tasks.g8.today, 'Zusätzlicher Tag lässt sich nicht wieder herausnehmen');
 expect(!repPreview('g8', extra), 'Herausgenommener Tag steht noch im Mehrtagesplan');
 // Auch der Schalter an der kommenden Wiederholung nimmt ihn heraus
 win.eval(`closeKatMenu(); setRepeatDay(getTask('g8'), ${JSON.stringify(extra)}, true); save(); render();`);
 await sleep(50);
 await click(repPreview('g8', extra).querySelector('[data-act="repskip"]'));
 await click(`.ctxmenu .dpick[data-day="${extra}"]`);
 expect(!saved().tasks.g8.repExtra && !saved().tasks.g8.repSkip, 'Schalter am zusätzlichen Tag nimmt ihn nicht heraus');
 await freshApp();
});
test('Wiederkehrendes To-Do: zusätzlich geplanter Tag kommt, erledigtes öffnet sich wieder', async () => {
 const d = zusaetzlichData();
 // Heute ist der zusätzlich geplante Tag (zum Beispiel gestern dafür eingeplant), g8 ist von einem früheren Tag abgehakt
 const today = win.eval('todayKey()');
 d.tasks.g8.rep = { days: [win.eval('weekdayOfKey(addDaysToKey(todayKey(), 1))')], from: '2000-01-01', end: 'never' };
 Object.assign(d.tasks.g8, { done: true, doneAt: Date.now() - 864e5, repDone: win.eval('addDaysToKey(todayKey(), -1)'), today: false, todayDay: null,
  repExtra: [win.eval('addDaysToKey(todayKey(), -3)'), today] });
 localStorage.setItem(KEY, JSON.stringify(d));
 await loadApp();
 const s = saved().tasks.g8;
 expect(!s.done, 'Am zusätzlich geplanten Tag ist das To-Do nicht wieder offen');
 expect(s.today && s.todayDay === today, 'Am zusätzlich geplanten Tag kommt das To-Do nicht in den Tagesplan');
 expect(JSON.stringify(s.repExtra) === JSON.stringify([today]), 'Vergangene zusätzliche Tage fallen nicht heraus: ' + JSON.stringify(s.repExtra));
 // Heute abgehakt: Wieder dran am nächsten fälligen Tag (morgen)
 await click('#daylist .card .titem[data-id="g8"] .check');
 await sleep(450);
 expect(saved().tasks.g8.done && saved().tasks.g8.rep, 'Abhaken am zusätzlichen Tag beendet die Wiederholung');
 expect(repPreview('g8', win.eval('addDaysToKey(todayKey(), 1)')), 'Am nächsten fälligen Tag steht die Wiederholung nicht mehr da');
 await freshApp();
});
test('Wiederkehrendes To-Do: von Hand für später geplant, heute fällig → kommt heute und bleibt später geplant', async () => {
 const d = zusaetzlichData();
 const later = win.eval('addDaysToKey(todayKey(), 3)');
 // Gestern von Hand auf einen Tag ohne Wiederholung gelegt (eine Karte im Plan), heute ist es fällig
 Object.assign(d.tasks.g8, { today: true, todayDay: later, todayOrder: 5, repAuto: win.eval('addDaysToKey(todayKey(), -7)') });
 localStorage.setItem(KEY, JSON.stringify(d));
 await loadApp();
 const s = saved().tasks.g8;
 expect(s.today && s.todayDay === win.eval('todayKey()'), 'Heute fällig, kommt aber nicht heute in den Tagesplan: ' + s.todayDay);
 expect((s.repExtra || []).includes(later), 'Der von Hand geplante spätere Tag geht verloren: ' + JSON.stringify(s.repExtra));
 expect(repPreview('g8', later), 'Am von Hand geplanten Tag steht das To-Do nicht mehr im Mehrtagesplan');
 await freshApp();
});
