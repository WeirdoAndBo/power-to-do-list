// Themenkarte im Fokusmodus: alle To-Dos mit Kettenlinien, Ziehen sortiert um (dazwischen = parallel, auf ein To-Do = Kette, nach rechts = neuer Zweig)
test('Fokusmodus: To-Dos einer Themenkarte durch Ziehen in Ketten sortieren', async () => {
 const d = fokusData();
 d.tasks.t3.needs = [];
 localStorage.setItem(KEY, JSON.stringify(d));
 await loadApp();
 win.eval("startFokus('FT')");
 await sleep(400);
 const zeile = id => $(`#fokus .fkzeilen:not(.fkweg) .fkzeile[data-id="${id}"]`);
 const mitte = (id, teil = 0.5) => { const b = zeile(id).getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height * teil]; };
 expect(!$('#fokus .fkzeile.ku'), 'Unabhängige To-Dos haben eine Kettenlinie');
 // „Möbel abbauen“ unter „Kartons holen“ und ein Stück nach rechts: Beide stehen für sich, also eine Kette
 const [x, y] = mitte('t1', 0.8);
 let vorschau = false;
 await dragPath(zeile('t3').querySelector('.fkztext'), [[x, y], [x + 15, y], [x + 40, y]], 'mouse', () => { vorschau = vorschau || !!$('#fokus .fkprobe'); });
 await sleep(200);
 let t = saved().tasks;
 expect(t.t3.needs.includes('t1') && t.t3.ord === 1, 'Ziehen nach rechts hängt das To-Do nicht in die Kette: ' + JSON.stringify([t.t3.needs, t.t3.ord]));
 expect(vorschau && !$('#fokus .fkprobe') && !$('#fokus .fkweg'), 'Vorschau fehlt beim Ziehen oder bleibt danach stehen');
 expect(zeile('t1').matches('.kd') && zeile('t3').matches('.ku.wartet'), 'Kettenlinie fehlt im Fokus');
 // Rückgängig
 await click('#fokus [data-fk="undo"]');
 t = saved().tasks;
 expect(!t.t3.needs.length && t.t3.ord === 2, 'Rückgängig löst die Kette nicht wieder');
 // Mit dem Finger (erst halten), ohne Einrücken: nur eine andere Reihenfolge
 const oben = zeile('t1').getBoundingClientRect().top + 3;
 const text = zeile('t3').querySelector('.fkztext');
 const gerade = text.getBoundingClientRect().left + 5;   // dort fasst dragPath an
 await dragPath(text, [[gerade, oben + 2], [gerade, oben]], 'touch');
 await sleep(200);
 t = saved().tasks;
 expect(t.t3.ord === 0 && !t.t3.needs.length && !t.t1.needs.length, 'Ziehen ohne Einrücken sortiert nicht parallel um: ' + JSON.stringify(['t1', 't2', 't3'].map(i => [i, t[i].ord, t[i].needs])));
 await freshApp();
});
