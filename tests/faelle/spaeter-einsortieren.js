// Einträge aus „Später einsortieren“ (state.inbox, gibt es in älteren Listen und Sicherungen)
test('Später einsortieren: ohne Bezug als eigenes To-Do, mit Bezug vor das To-Do, zu dem es gehört', async () => {
 await freshApp();
 win.eval(`state.inbox = [{ id: 'i1', t: 'Lose Idee', ctx: null }, { id: 'i2', t: 'Erst nachfragen', ctx: 'g8' }]; save(); render()`);
 await click('[data-act="inbox"]');
 await click('#modal [data-v="sort:i1"]');
 expect($('#modal [name=text]') && $('#modal [name=text]').value === 'Lose Idee', 'Text steht nicht im Popup „Neues To-Do“');
 await click('#modal .btn.pri');
 expect(todos().some(t => t.t === 'Lose Idee') && saved().inbox.map(i => i.id).join() === 'i2', 'Eintrag ohne Bezug ist nicht einsortiert');
 await click('#modal [data-v="sort:i2"]');
 expect($('#modal [name=text]').value === 'Erst nachfragen' && $('#modal [name=parent]').value === 'g8', '„Kommt vor“ ist nicht vorbelegt');
 await click('#modal .btn.pri');
 const neu = todos().find(t => t.t === 'Erst nachfragen');
 expect(neu && saved().tasks.g8.needs.includes(neu.id) && !saved().inbox.length, 'Eintrag kommt nicht vor das To-Do, zu dem er gehört');
});
