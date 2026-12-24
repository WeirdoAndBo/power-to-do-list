// „To-Do davor“ im Tagesplan macht aus einem Einzel-To-Do keine Themenkarte: Die beiden stehen als Paar (card.paar) auf
// einer Karte ohne Kopf, verbunden als Kette.
test('To-Do davor im Tagesplan macht keine Themenkarte', async () => {
 localStorage.setItem(KEY, JSON.stringify(fokusData()));
 await loadApp();
 await dblclick('#daylist .titem[data-id="u"] .t');
 await click('.eline.ebefore');
 $('.tinsrow .tinput').value = 'Reisedaten klären';
 await pressKey($('.tinsrow .tinput'), 'Enter');
 await pressKey($('.tinsrow .tinput'), 'Escape');
 let s = saved().tasks;
 const neu = Object.values(s).find(t => t.t === 'Reisedaten klären');
 expect(neu && neu.in === 'FU' && s.u.needs.includes(neu.id) && neu.today, 'Das neue To-Do hängt nicht vor dem anderen im Tagesplan');
 expect(!s.FU.theme, 'Im Tagesplan davor ergänzt macht eine Themenkarte');
 // Auch in der Übersicht und nach dem Neuladen kein Kopf
 await loadApp();
 await zeige(false);
 const karte = () => $('#acc .tc[data-id="FU"]');
 expect(karte() && !karte().querySelector('.chd') && karte().querySelectorAll('.titem').length === 2, 'In der Übersicht stehen die beiden nicht auf einer Karte ohne Kopf');
 // In der Übersicht etwas Drittes dazu: wie immer eine Themenkarte
 await dblclick(titleOf('u'));
 await click('.eline.eparallel');
 $('.tinsrow .tinput').value = 'Koffer packen';
 await pressKey($('.tinsrow .tinput'), 'Enter');
 await pressKey($('.tinsrow .tinput'), 'Escape');
 s = saved().tasks;
 expect(s.FU.theme && !s.FU.paar && karte().querySelector('.chd'), 'Mit einem dritten To-Do aus der Übersicht wird keine Themenkarte daraus');
 await freshApp();
});
