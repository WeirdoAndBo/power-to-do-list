// Pausenscreen (js/app/17-pause.js): Tipp auf einen Pausenbalken, Uhr aufziehen, über die Stunde hinaus, Ablauf, Neuladen.
const PAUSE_TIMER = 'powerliste-pause-timer';
async function mitPausenbalken() {
 localStorage.removeItem(PAUSE_TIMER);
 localStorage.setItem(KEY, JSON.stringify({ ...fokusData(), pauseColor: undefined }));
 await loadApp();
 await type('#qin', 'Pause: Mittagessen');
 win.eval('quickAdd()');
 await sleep(80);
}
async function balkenTippen() { await click('#daylist .dpt'); await sleep(350); }
const uhrMinuten = () => +$('#fokus .pzminuten').textContent;
const uhrFlaeche = () => $('#fokus .pzflaeche').getAttribute('d');
// Finger über die Uhr: Minuten im Uhrzeigersinn, die Zwischenschritte sind klein genug für eine Richtung
async function uhrZiehen(von, bis, loslassen = true) {
 const uhr = $('#fokus .pzuhr'), box = uhr.getBoundingClientRect();
 const punkt = m => [box.left + box.width / 2 + box.width * .32 * Math.sin(m * Math.PI / 30), box.top + box.height / 2 - box.height * .32 * Math.cos(m * Math.PI / 30)];
 pointer(uhr, 'pointerdown', ...punkt(von), 'touch');
 const schritte = Math.max(1, Math.ceil(Math.abs(bis - von) / 5));
 for (let i = 1; i <= schritte; i++) pointer(uhr, 'pointermove', ...punkt(von + (bis - von) * i / schritte), 'touch');
 if (loslassen) pointer(uhr, 'pointerup', ...punkt(bis), 'touch');
 await sleep(40);
}
test('Pausenscreen: Tipp auf den Pausenbalken, Doppeltipp bearbeitet', async () => {
 try {
  await mitPausenbalken();
  await balkenTippen();
  expect($('#fokus .fktitel')?.textContent === 'Mittagessen' && !$('#fokus .fkmitte').textContent.includes('Pause'), 'Auf dem Pausenscreen steht nicht nur der Text des Balkens');
  win.eval('pauseStellen(5); pauseTimer.ende = Date.now() - 10; pauseTick()');
  expect($('#fokus .fktitel').textContent === 'Mittagessen' && $('#fokus .fkthema').textContent === 'Die Zeit ist um.', 'Ende wird beim Balken nicht angezeigt');
  expect($('#fokus .pzuhr') && uhrMinuten() === 0 && !uhrFlaeche(), 'Uhr ist am Anfang nicht leer');
  expect($('#fokus .fkzurueck').textContent === 'Weiter im Tagesplan', 'Knopf unten heißt anders');
  await click('#fokus .fkzurueck');
  expect(!$('#fokus') && $('#daylist .dpt'), 'Zurück führt nicht zum Tagesplan');
  await sleep(500);
  await dblclick('#daylist .dpt');
  expect(modalOpen() && !$('#fokus'), 'Doppeltipp öffnet nicht Text und Farbe');
  await click('#modal [data-v=""]');
  await sleep(350);
  expect(!$('#fokus'), 'Nach dem Doppeltipp geht trotzdem der Pausenscreen auf');
 } finally { localStorage.removeItem(PAUSE_TIMER); await freshApp(); }
});
test('Pausenscreen: Uhr aufziehen wie ein Time Timer', async () => {
 try {
  await mitPausenbalken();
  await balkenTippen();
  await uhrZiehen(0, 20, false);
  expect(uhrMinuten() === 20 && uhrFlaeche(), 'Fläche folgt dem Finger nicht: ' + uhrMinuten());
  expect(!localStorage.getItem(PAUSE_TIMER), 'Timer läuft schon vor dem Loslassen');
  const box = $('#fokus .pzuhr').getBoundingClientRect();
  pointer($('#fokus .pzuhr'), 'pointerup', box.right, box.bottom, 'touch');
  await sleep(40);
  const rest = () => (JSON.parse(localStorage.getItem(PAUSE_TIMER)).ende - Date.now()) / 60000;
  expect(Math.abs(rest() - 20) < .1, 'Endzeit stimmt nicht: ' + rest());
  // Ein bloßer Tipp ändert den laufenden Timer nicht
  await uhrZiehen(40, 40);
  expect(uhrMinuten() === 20, 'Tipp verstellt den laufenden Timer');
  // Am Rand der Fläche weiterziehen, über die volle Stunde: nur die Zahl steigt
  await uhrZiehen(20, 60);
  const voll = uhrFlaeche();
  expect(uhrMinuten() === 60 && (voll.match(/A/g) || []).length === 2, 'Bei 60 Minuten ist die Uhr nicht voll: ' + voll);
  await uhrZiehen(60, 75);
  expect(uhrMinuten() === 75 && uhrFlaeche() === voll, `Über die Stunde: ${uhrMinuten()} Minuten, Fläche ${uhrFlaeche()}`);
  await uhrZiehen(75, 45);
  expect(uhrMinuten() === 45 && uhrFlaeche() !== voll, 'Zurückziehen unter die Stunde klappt nicht: ' + uhrMinuten());
  await uhrZiehen(45, 400);
  expect(uhrMinuten() === 180, 'Obergrenze fehlt: ' + uhrMinuten());
  await click('#fokus .pzstopp');
  expect(uhrMinuten() === 0 && !localStorage.getItem(PAUSE_TIMER), 'Stoppen klappt nicht');
  await uhrZiehen(0, -10);
  expect(uhrMinuten() === 0 && !localStorage.getItem(PAUSE_TIMER), 'Von oben nach links ziehen startet einen Timer');
  await pressKey($('#fokus .pzuhr'), 'PageUp');
  await pressKey($('#fokus .pzuhr'), 'ArrowUp');
  expect(uhrMinuten() === 6, 'Tastatur stellt die Uhr nicht: ' + uhrMinuten());
 } finally { localStorage.removeItem(PAUSE_TIMER); await freshApp(); }
});
test('Pausenscreen: Timer läuft nach dem Neuladen weiter und ab', async () => {
 try {
  await mitPausenbalken();
  win.eval("startFokus('f1')");
  await fokusFrage('leicht');
  await click('#fokus .fkpause');
  expect($('#fokus .fktitel').textContent === 'Pause' && $('#fokus .fkzurueck').textContent === 'Weiter mit „Texte schreiben“', 'Pause bei „blockiert“ nennt das To-Do nicht');
  await uhrZiehen(0, 30);
  await loadApp();
  expect($('#fokus .pzuhr') && uhrMinuten() === 30 && $('#fokus .fkzurueck').textContent === 'Weiter mit „Texte schreiben“', 'Pausenscreen kommt nach dem Neuladen nicht zurück');
  win.eval('pauseTimer.ende = Date.now() - 10; pauseTick()');
  expect($('#fokus .fktitel').textContent === 'Texte schreiben' && !$('#fokus .fkpausenseite') && !localStorage.getItem(PAUSE_TIMER), 'Nach dem Ablauf geht es nicht von selbst zum To-Do zurück');
  expect(toastText().includes('Pause ist vorbei'), 'Hinweis beim Zurückspringen fehlt');
  // Ohne Timer oder früher: über den Knopf
  await fokusFrage('leicht');
  await click('#fokus .fkpause');
  await click('#fokus .fkzurueck');
  expect($('#fokus .fktitel').textContent === 'Texte schreiben', 'Weiter führt nicht zum To-Do');
  // Pausenscreen verlassen: Der Timer läuft weiter, am Ende kommt ein Hinweis
  await click('#fokus .fkzu');
  await balkenTippen();
  expect($('#fokus .fktitel').textContent === 'Mittagessen' && !$('#fokus .fkthema').textContent, '„Die Zeit ist um“ steht noch da');
  await uhrZiehen(0, 10);
  await click('#fokus .fkzu');
  await loadApp();
  expect(!$('#fokus'), 'Verlassener Pausenscreen geht nach dem Neuladen auf');
  await balkenTippen();
  expect(uhrMinuten() === 10, 'Timer läuft nach dem Verlassen nicht weiter');
  await click('#fokus .fkzu');
  win.eval('pauseTimer.ende = Date.now() - 10; pauseTick()');
  expect(toastText().includes('Pause ist vorbei') && !$('#fokus'), 'Hinweis am Ende fehlt');
 } finally { localStorage.removeItem(PAUSE_TIMER); await freshApp(); }
});
test('Pausenscreen: Timer ein- und ausblenden', async () => {
 try {
  await mitPausenbalken();
  await balkenTippen();
  await uhrZiehen(0, 15);
  const schalter = () => $('#fokus .pzschalter');
  expect(schalter().getAttribute('aria-checked') === 'true', 'Uhr ist am Anfang nicht eingeblendet');
  await click(schalter());
  expect(!$('#fokus .pzuhr') && !$('#fokus .pzstopp') && $('#fokus .fkzurueck'), 'Uhr lässt sich nicht ausblenden');
  expect(localStorage.getItem(PAUSE_TIMER), 'Ausblenden stoppt den Timer');
  await loadApp();
  expect($('#fokus .fkpausenseite') && !$('#fokus .pzuhr'), 'Ausgeblendet wird nicht gemerkt');
  win.eval('pauseTimer.ende = Date.now() - 10; pauseTick()');
  expect($('#fokus .fkthema').textContent === 'Die Zeit ist um.', 'Ende wird ohne Uhr nicht angezeigt');
  await click(schalter());
  expect($('#fokus .pzuhr') && uhrMinuten() === 0, 'Uhr lässt sich nicht wieder einblenden');
 } finally { localStorage.removeItem(PAUSE_TIMER); localStorage.removeItem('powerliste-pause-uhr'); await freshApp(); }
});
