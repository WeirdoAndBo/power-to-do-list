// Ganze Themenkarte im Tagesplan (Päckchen, dayPackages): Wer eine Themenkarte über den Schalter am Kopf einplant,
// sieht sie im Tagesplan als eine Karte (Kopf mit Thema, darunter ihre To-Dos). Sie lässt sich als Ganzes ziehen und
// über den Play-Knopf am Kopf als Ganzes in den Fokus nehmen. Auch der Fokus kommt nach dem Abhaken an ihr als Ganzes an.
function paeckchenData() {
 const d = fokusData();
 // „Umzug“ steht über den Schalter am Kopf im Tagesplan, zwischen „Texte schreiben“ (1) und „Unterkunft“ (2)
 Object.assign(d.tasks.FT, { today: true, todayOrder: 1.5 });
 ['t1', 't2', 't3'].forEach(id => Object.assign(d.tasks[id], { today: true, todayBy: 'FT', todayOrder: 1.5 }));
 return d;
}
const planIds = () => $$('#daylist > .card').map(c => c.dataset.id);
test('Themenkarte im Tagesplan als Päckchen: eine Karte, als Ganzes ziehen und fokussieren', async () => {
 localStorage.setItem(KEY, JSON.stringify(paeckchenData()));
 await loadApp();
 const pack = () => $('#daylist .card.pack[data-id="FT"]');
 expect(pack(), 'Die eingeplante Themenkarte steht nicht als eine Karte im Tagesplan');
 expect(pack().querySelector('.pkhead')?.textContent.includes('Umzug'), 'Das Päckchen zeigt das Thema nicht im Kopf');
 expect(!$('#daylist > .card[data-id="t1"]') && !$('#daylist > .card[data-id="t2"]'), 'To-Dos der Themenkarte stehen zusätzlich einzeln im Tagesplan');
 const rows = () => [...pack().querySelectorAll('.tlist > .titem')].map(r => r.dataset.id).join();
 expect(rows() === 't1,t2', 'Im Päckchen fehlt Startklares oder Wartendes ist nicht eingeklappt: ' + rows());
 expect(planIds().join() === 'f1,FT,u,s', 'Das Päckchen steht nicht an seinem Platz im Tagesplan: ' + planIds().join());
 // Als Ganzes ziehen: Pfeiltaste am Griff
 const grip = pack().querySelector('.cgrip');
 grip.focus();
 await pressKey(grip, 'ArrowDown');
 await sleep(100);
 expect(planIds().join() === 'f1,u,FT,s', 'Das Päckchen lässt sich nicht als Ganzes verschieben: ' + planIds().join());
 const s = saved().tasks;
 expect(s.t1.todayOrder === s.FT.todayOrder && s.t3.todayOrder === s.FT.todayOrder && s.FT.todayOrder > s.u.todayOrder,
  'Die To-Dos der Themenkarte ziehen nicht mit auf den neuen Platz');
 // Play am Kopf: die ganze Themenkarte im Fokus
 await click(pack().querySelector('.pkhead .fkplay'));
 expect($('#fokus .fkart')?.textContent === 'Themenkarte' && $('#fokus .fktitel')?.textContent === 'Umzug', 'Play am Päckchen nimmt nicht die ganze Themenkarte in den Fokus');
 await click('#fokus [data-fk="close"]');
 // Ausschalten am Kopf (Planungsmodus) nimmt das ganze Päckchen heraus
 win.eval("state.planen = true; render()");
 await sleep(50);
 await click(pack().querySelector('.pkhead .today'));
 expect(!pack() && !saved().tasks.t1.today && !saved().tasks.t2.today, 'Schalter am Kopf des Päckchens nimmt die Karte nicht heraus');
 await freshApp();
});
test('Themenkarte im Tagesplan als Päckchen: Fokus kommt nach dem Abhaken an der ganzen Karte an', async () => {
 localStorage.setItem(KEY, JSON.stringify(paeckchenData()));
 await loadApp();
 await click('#daylist .fkplay[data-id="f1"]');
 const titel = () => $('#fokus .fktitel')?.textContent;
 expect(titel() === 'Texte schreiben', 'Fokus startet nicht mit „Texte schreiben“');
 // Pfeil weiter: als Nächstes kommt das Päckchen als Ganzes
 await click('#fokus [data-fk="weiter"]');
 expect(titel() === 'Umzug' && $('#fokus .fkart'), 'Der Pfeil führt nicht zur ganzen Themenkarte: ' + titel());
 await click('#fokus [data-fk="weiter"]');
 expect(titel() === 'Unterkunft buchen', 'Nach dem Päckchen kommt nicht das nächste To-Do: ' + titel());
 await freshApp();
});
