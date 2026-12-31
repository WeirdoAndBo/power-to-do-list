// Schutz vor Datenverlust: die Rechenregeln dazu in js/store.js. Den ganzen Ablauf mit zwei Geräten prüft
// tests/sync-zwei-geraete.js (Nr. 16 bis 20).
const verlustDoc = (n, t = 10) => ({ recs: Object.fromEntries(Array.from({ length: n }, (_, i) => ['tasks:v' + i, { t, v: { id: 'v' + i, t: 'To-Do ' + i, done: false } }])), tomb: {} });
test('Schutz: großer Schwund wird erkannt, normales Aufräumen nicht', async () => {
 await freshApp();
 const S = win.PowerStore;
 expect(S.bigLoss(verlustDoc(10), verlustDoc(2))?.lost === 8, '8 von 10 weg wird nicht erkannt');
 expect(!S.bigLoss(verlustDoc(10), verlustDoc(6)), '4 von 10 gilt schon als großer Schwund');
 expect(!S.bigLoss(verlustDoc(4), verlustDoc(0)), 'Sehr kleine Liste wird angehalten');
 const erledigt = verlustDoc(10);
 Object.values(erledigt.recs).forEach(rec => { rec.v.done = true; });
 expect(!S.bigLoss(erledigt, verlustDoc(0)), 'Aufräumen von Erledigtem wird angehalten');
});
test('Schutz: „Alles behalten“ gewinnt gegen Löschvermerke', async () => {
 await freshApp();
 const S = win.PowerStore;
 const leer = { recs: {}, tomb: Object.fromEntries(Object.keys(verlustDoc(6).recs).map(key => [key, 999])) };
 const alles = S.keepAll(verlustDoc(6), leer);
 expect(Object.keys(alles.recs).length === 6 && !Object.keys(alles.tomb).length, 'Es fehlt etwas');
 expect(Object.keys(S.merge(alles, leer, 1000).recs).length === 6, 'Der nächste Abgleich löscht es wieder');
});
test('Schutz: „App komplett leeren“ sagt, was es löscht, und fragt vorher nach', async () => {
 await freshApp();
 const before = JSON.stringify(saved().tasks);
 win.settingsDialog();
 await sleep(50);
 expect(/alle deine Bereiche/.test($('#modal [data-sec="leeren"]').textContent), 'Es steht nicht da, was gelöscht wird');
 await click('#modal [data-v="reset"]');
 expect($('#modal [data-v="ok"]'), 'Es kommt keine Rückfrage');
 await click('#modal [data-v=""]');
 expect(JSON.stringify(saved().tasks) === before, 'Liste wurde trotz Abbrechen ersetzt');
});
