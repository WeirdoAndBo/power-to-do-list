// Fokusmodus: Listen lassen sich über den Pfeil-Chip hinter dem Titel ein- und ausklappen (16-fokus.js, fokusListenZu).
// Gilt nur im Fokus, die Liste in der App bleibt, wie sie ist.
test('Fokusmodus: Listen einklappen', async () => {
 const d = testData();
 const now = Date.now();
 const T = (id, t, x = {}) => ({ id, t, needs: [], soft: [], done: false, doneAt: null, goal: false, cat: null, area: null, prio: 0, created: now, ...x });
 d.tasks = Object.fromEntries([
  { id: 'LK', kind: 'card', t: 'Umzug', needs: [], soft: [], done: false, doneAt: null, goal: false, cat: d.cats[0].id, area: d.cats[0].subs[1]?.id || null, backlog: false, prio: 9, created: now, theme: true },
  T('l1', 'Liste: Einpacken', { in: 'LK', ord: 0, today: true, todayOrder: 1, list: [{ id: 'p1', t: 'Bücher' }, { id: 'p2', t: 'Geschirr', done: true }] }),
  T('l2', 'Kartons holen', { in: 'LK', ord: 1 })
 ].map(t => [t.id, t]));
 d.view = 'heute';
 d.planen = false;
 localStorage.setItem(KEY, JSON.stringify(d));
 await loadApp();
 // To-Do im Fokus
 await click('#daylist .fkplay[data-id="l1"]');
 const chip = () => $('#fokus .fktitel [data-fk="lfold"]');
 expect(chip(), 'Im Fokus fehlt der Pfeil-Chip hinter dem Listentitel');
 expect(chip().textContent.includes('1/2') && chip().getAttribute('aria-expanded') === 'true', 'Chip zeigt nicht 1/2 und offen');
 expect($$('#fokus .fkliste .fklpunkt').length === 2, 'Liste steht im Fokus nicht erst ganz da');
 await click('#fokus .fktitel [data-fk="lfold"]');
 expect(!$('#fokus .fkliste') && chip().getAttribute('aria-expanded') === 'false', 'Liste klappt im Fokus nicht zu');
 expect(!saved().tasks.l1.listClosed, 'Einklappen im Fokus ändert die Liste in der App');
 await click('#fokus .fktitel [data-fk="lfold"]');
 expect($$('#fokus .fkliste .fklpunkt').length === 2, 'Liste klappt im Fokus nicht wieder auf');
 await click('#fokus [data-fk="close"]');
 // Themenkarte im Fokus: Liste in einer Zeile
 win.eval("startFokus('LK')");
 await sleep(50);
 const zchip = () => $('#fokus .fkzeile [data-fk="lfold"][data-id="l1"]');
 expect(zchip() && $('#fokus .fkzeile .fkliste'), 'Liste auf der Themenkarte hat keinen Chip oder steht nicht ganz da');
 await click('#fokus .fkzeile [data-fk="lfold"][data-id="l1"]');
 expect(!$('#fokus .fkzeile .fkliste') && zchip().getAttribute('aria-expanded') === 'false', 'Liste auf der Themenkarte klappt nicht zu');
 await click('#fokus [data-fk="close"]');
});
