// Eine einzelne Wiederholung auf einen anderen Tag legen: über die Tagesauswahl oder durch Ziehen. Die Wiederholung
// (task.rep) bleibt dabei unverändert, die nächste kommt wieder wie eingestellt.
// g8 wiederholt sich jede Woche am Wochentag in `offset` Tagen und ist heute nicht eingeplant.
const verschiebeTag = n => win.eval(`addDaysToKey(todayKey(), ${n})`);
async function verschiebeApp(offset, change = () => {}) {
 await freshApp();
 const d = testData();
 Object.assign(d, { planDays: '7', view: 'heute', planen: true });
 d.tasks.g8.rep = { days: [win.eval(`weekdayOfKey(addDaysToKey(todayKey(), ${offset}))`)], from: '2000-01-01', end: 'never' };
 Object.assign(d.tasks.g8, { today: false, todayDay: null, done: true, doneAt: Date.now() - 2 * 864e5, repDone: verschiebeTag(-2) });
 change(d.tasks.g8, d);
 localStorage.setItem(KEY, JSON.stringify(d));
 await loadApp();
 $('#daylist').scrollLeft = 0;
 return JSON.stringify(saved().tasks.g8.rep);
}
const kommt = (day, id = 'g8') => $(`#daylist .dcol[data-day="${day}"] .rnext[data-id="${id}"]`);
const g8 = () => saved().tasks.g8;
async function zieheAufTag(el, day) {
 const box = $(`#daylist .dcol[data-day="${day}"]`).getBoundingClientRect();
 await dragPath(el.querySelector('.ttext'), [[box.left + 40, box.top + 60], [box.left + 45, box.top + 64]]);
}
test('Wiederholung verschieben: morgen aus- und übermorgen einschalten, Auswahl bleibt offen', async () => {
 const rep = await verschiebeApp(1);
 const morgen = verschiebeTag(1), uebermorgen = verschiebeTag(2);
 await click(kommt(morgen).querySelector('[data-act="repskip"]'));
 const an = () => $$('.ctxmenu .dpick[aria-checked="true"]').map(b => b.dataset.day).join();
 expect(an() === morgen, 'Tagesauswahl zeigt den fälligen Tag nicht als eingeschaltet: ' + an());
 await click(`.ctxmenu .dpick[data-day="${morgen}"]`);
 expect($('.ctxmenu') && an() === '', 'Tagesauswahl ist zu oder zeigt morgen noch an: ' + an());
 await click(`.ctxmenu .dpick[data-day="${uebermorgen}"]`);
 expect(an() === uebermorgen, 'Übermorgen ist nicht eingeschaltet: ' + an());
 expect(kommt(morgen).classList.contains('rskip'), 'Ausgeschalteter Tag steht nicht blass da');
 expect(kommt(uebermorgen) && !kommt(uebermorgen).classList.contains('rskip'), 'Übermorgen steht es nicht im Tagesplan');
 expect(JSON.stringify(g8().rep) === rep, 'Die Wiederholung hat sich verändert');
 expect(win.eval(`nextRepDayAfter(getTask('g8'), ${JSON.stringify(uebermorgen)})`) === verschiebeTag(8), 'Danach geht es nicht wie eingestellt weiter');
 await freshApp();
});
test('Wiederholung verschieben: kommende Karte auf einen anderen Tag ziehen, Rückgängig, zurückziehen', async () => {
 const rep = await verschiebeApp(1);
 const morgen = verschiebeTag(1), heute = verschiebeTag(0);
 $('#daylist').scrollLeft += $(`#daylist .dcol[data-day="${morgen}"]`).getBoundingClientRect().left - 20;
 await sleep(60);
 if ($(`#daylist .dcol[data-day="${verschiebeTag(2)}"]`).getBoundingClientRect().left < win.innerWidth - 60) await zieheAufTag(kommt(morgen), verschiebeTag(2));
 else { // schmal: nur eine Spalte zu sehen, dann mit der Pfeiltaste am Griff
  kommt(morgen).querySelector('.cgrip').dispatchEvent(new win.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
  await sleep(60);
 }
 expect(kommt(verschiebeTag(2)), 'Gezogene Wiederholung steht nicht am neuen Tag');
 expect(!kommt(morgen), 'Am alten Tag steht sie immer noch');
 expect(JSON.stringify(g8().rep) === rep && !g8().today, 'Die Wiederholung hat sich verändert oder es steht heute im Plan');
 win.eval('undoLast()'); await sleep(60);
 expect(kommt(morgen) && !kommt(verschiebeTag(2)) && !g8().repSkip && !g8().repExtra, 'Rückgängig stellt den alten Tag nicht her');
 // Auf heute vorziehen: wieder offen und wirklich im Tagesplan
 win.eval(`moveRepeatDay(getTask('g8'), ${JSON.stringify(morgen)}, todayKey()); save(); render();`); await sleep(60);
 expect(g8().today && g8().todayDay === heute && !g8().done, 'Auf heute vorgezogen steht es nicht offen im Tagesplan');
 expect(!kommt(morgen), 'Vorgezogen steht es morgen noch einmal da');
 await click('#daylist .card .titem[data-id="g8"] .check'); await sleep(450);
 expect(g8().done && win.eval(`nextRepDayAfter(getTask('g8'), todayKey())`) === verschiebeTag(8), 'Nach dem Abhaken kommt nicht die nächste Wiederholung wie eingestellt');
 await freshApp();
});
test('Wiederholung verschieben: Karte von heute auf morgen und weiter ziehen, sie steht nur am neuen Tag', async () => {
 // täglich und heute eingeplant: von morgen weiter auf übermorgen gezogen fällt morgen aus
 const rep = await verschiebeApp(0, t => { t.rep.days = [0, 1, 2, 3, 4, 5, 6]; Object.assign(t, { done: false, doneAt: null }); });
 const [morgen, uebermorgen] = [verschiebeTag(1), verschiebeTag(2)];
 expect(g8().today, 'Ausgangslage: heute nicht eingeplant');
 const schiebe = async day => { win.eval(`moveToDay(getTask('g8'), ${JSON.stringify(day)}); save(); render();`); await sleep(60); };
 await schiebe(morgen);
 expect($$(`#daylist .dcol[data-day="${morgen}"] [data-id="g8"].hc`).length === 1, 'Morgen steht es nicht genau einmal');
 await schiebe(uebermorgen);
 expect(!$(`#daylist .dcol[data-day="${morgen}"] .hc[data-id="g8"]`), 'Morgen steht nach dem Weiterziehen wieder eine Wiederholung');
 expect($$(`#daylist .dcol[data-day="${uebermorgen}"] [data-id="g8"].hc`).length === 1, 'Übermorgen steht es nicht genau einmal');
 expect(kommt(verschiebeTag(3)) && JSON.stringify(g8().rep) === rep, 'Die Tage danach haben sich verändert');
 await freshApp();
});
test('Wiederholung verschieben: am ausgelassenen Tag bleibt es abgehakt, am neuen Tag kommt es', async () => {
 // Gestern fällig gewesen, vorher auf vor drei Tagen vorgezogen und dort erledigt: heute nicht wieder offen
 await verschiebeApp(-1, t => Object.assign(t, { repSkip: [verschiebeTag(-1)], repMoved: [verschiebeTag(-1)], repDone: verschiebeTag(-3) }));
 expect(g8().done && !g8().today, 'Nach einem ausgelassenen Tag ist es wieder offen');
 expect((g8().repSkip || []).length === 1, 'Der ausgelassene Tag wird zu früh vergessen');
 // Heute fällig, auf morgen verschoben
 await verschiebeApp(0, t => Object.assign(t, { repSkip: [verschiebeTag(0)], repMoved: [verschiebeTag(0)], repExtra: [verschiebeTag(1)] }));
 expect(g8().done && !g8().today && kommt(verschiebeTag(1)), 'Verschoben kommt es trotzdem heute');
 // Gestern fällig, auf heute verschoben
 await verschiebeApp(-1, t => Object.assign(t, { repSkip: [verschiebeTag(-1)], repMoved: [verschiebeTag(-1)], repExtra: [verschiebeTag(0)] }));
 expect(!g8().done && g8().today && g8().todayDay === verschiebeTag(0), 'Am neuen Tag kommt es nicht in den Tagesplan');
 await freshApp();
});
test('Wiederholung verschieben: die letzte Wiederholung auf einen Tag danach', async () => {
 await verschiebeApp(1, t => Object.assign(t.rep, { end: 'date', until: verschiebeTag(1) }));
 win.eval(`moveRepeatDay(getTask('g8'), ${JSON.stringify(verschiebeTag(1))}, ${JSON.stringify(verschiebeTag(3))}); save(); render();`); await sleep(60);
 expect(kommt(verschiebeTag(3)) && !kommt(verschiebeTag(1)), 'Nach dem Ende der Wiederholung verschoben ist es verschwunden');
 await freshApp();
});
