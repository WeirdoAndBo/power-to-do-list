// Abgleich: Eine auf Gerät A gelöschte Liste, die auf Gerät B danach noch geändert wurde (Punkt abgehakt), kam
// früher ohne ihre Karte zurück und stand dann unter „Ohne Bereich“. Jetzt bleibt sie gelöscht.
test('Abgleich: gelöschte Liste kommt nicht unter „Ohne Bereich“ zurück', async () => {
 await freshApp();
 const S = win.PowerStore;
 const now = Date.now();
 const card = { id: 'k1', kind: 'card', t: '', needs: [], soft: [], cat: 'arbeit', area: 'sam' };
 const list = { id: 'l1', t: 'Liste: Einkauf', in: 'k1', ord: 0, needs: [], soft: [], list: [{ id: 'p', t: 'Milch', done: false }] };
 const rec = (t, v) => ({ t: now + t, v });
 // Gerät A: Liste gelöscht (die leere Karte verschwindet mit)
 const a = { recs: {}, tomb: { 'tasks:l1': now + 200, 'tasks:k1': now + 200 } };
 // Gerät B: kennt das Löschen noch nicht und hakt danach einen Punkt ab
 const b = { recs: { 'tasks:k1': rec(100, card), 'tasks:l1': rec(300, { ...list, list: [{ id: 'p', t: 'Milch', done: true }] }) }, tomb: {} };
 const m = S.merge(a, b);
 expect(!m.recs['tasks:l1'] && m.tomb['tasks:l1'] >= now + 300, 'Gelöschte Liste ist zurückgekommen');
 expect(!m.recs['tasks:k1'], 'Gelöschte Karte ist zurückgekommen');
 expect(S.sameDoc(m, S.merge(b, a)), 'Ergebnis hängt von der Reihenfolge ab');
 // Nächster Abgleich mit dem alten Stand von B: bleibt gelöscht
 expect(!S.merge(m, b).recs['tasks:l1'], 'Beim nächsten Abgleich wieder da');
 // Rückgängig auf A (Liste und Karte wieder da, neuer als das Löschen): beides bleibt
 const undo = { recs: { 'tasks:k1': rec(400, card), 'tasks:l1': rec(400, list) }, tomb: {} };
 const u = S.merge(m, undo);
 expect(u.recs['tasks:l1'] && u.recs['tasks:k1'], 'Wiederhergestellte Liste fehlt');
 // Liste gelöscht, Karte aber noch da (z. B. Themenkarte mit weiteren To-Dos): spätere Änderung gewinnt wie bisher
 const c = S.merge({ recs: { 'tasks:k1': rec(100, card) }, tomb: { 'tasks:l1': now + 200 } }, { recs: { 'tasks:k1': rec(100, card), 'tasks:l1': rec(300, list) }, tomb: {} });
 expect(c.recs['tasks:l1'], 'Später geänderte Liste auf bestehender Karte ist verschwunden');
});
