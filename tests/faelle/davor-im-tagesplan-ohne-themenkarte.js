// „To-Do davor“ im Tagesplan macht aus einem Einzel-To-Do keine Themenkarte: Die beiden stehen als Paar (card.paar) auf
// einer Karte ohne Kopf, verbunden als Kette.
test('To-Do davor im Tagesplan macht keine Themenkarte', async () => {
 localStorage.setItem(KEY, JSON.stringify(fokusData()));
 await loadApp();
 await plusLinien('#daylist .titem[data-id="u"] .t');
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
 await plusLinien(titleOf('u'));
 await click('.eline.eparallel');
 $('.tinsrow .tinput').value = 'Koffer packen';
 await pressKey($('.tinsrow .tinput'), 'Enter');
 await pressKey($('.tinsrow .tinput'), 'Escape');
 s = saved().tasks;
 expect(s.FU.theme && !s.FU.paar && karte().querySelector('.chd'), 'Mit einem dritten To-Do aus der Übersicht wird keine Themenkarte daraus');
 await freshApp();
});
test('Drittes To-Do davor im Tagesplan macht eine Themenkarte', async () => {
 localStorage.setItem(KEY, JSON.stringify(fokusData()));
 await loadApp();
 await plusLinien('#daylist .titem[data-id="u"] .t');
 await click('.eline.ebefore');
 for (const text of ['Reisedaten klären', 'Kalender suchen']) {
  $('.tinsrow .tinput').value = text;
  await pressKey($('.tinsrow .tinput'), 'Enter');
 }
 await pressKey($('.tinsrow .tinput'), 'Escape');
 const s = saved().tasks;
 expect(Object.values(s).filter(t => t.in === 'FU').length === 3, 'Es stehen nicht drei To-Dos auf der Karte');
 expect(s.FU.theme && !s.FU.paar, 'Mit drei To-Dos wird keine Themenkarte daraus');
 await freshApp();
});
// Ziehen nimmt nur das gezogene To-Do mit: eigene Karte, die Abhängigkeit löst sich
test('Paar ohne Kopf: Ziehen in der Übersicht nimmt nur das gezogene To-Do mit', async () => {
 const d = fokusData();
 d.tasks.FU.paar = true;
 d.tasks.u.ord = 1;
 d.tasks.u.needs = ['v'];
 d.tasks.v = { ...d.tasks.u, id: 'v', t: 'Reisedaten klären', ord: 0, needs: [] };
 localStorage.setItem(KEY, JSON.stringify(d));
 await loadApp();
 await zeige(false);
 expect(!$('#acc .tc[data-id="FU"] .chd'), 'Ausgangslage: Das Paar hat einen Kopf');
 // In den Zwischenraum über der Karte darunter
 const ziel = $('#acc .tc[data-id="FS"]');
 ziel.scrollIntoView({ block: 'center' });
 const b = ziel.getBoundingClientRect();
 await dragPath($('#acc .titem[data-id="v"] .ttext'), [[b.left + 60, b.bottom + 2], [b.left + 60, b.bottom + 3]], 'mouse');
 await sleep(250);
 const s = saved().tasks;
 expect(s.v.in !== 'FU' && s.u.in === 'FU', 'Es zog nicht nur das gezogene To-Do um: ' + s.v.in + ' / ' + s.u.in);
 expect(!s.u.needs.length && !s.FU.theme && !s.FU.paar && !s[s.v.in].theme, 'Abhängigkeit oder Paar ist nach dem Trennen noch da');
 await freshApp();
});
