// Meine Power-Liste, Teil 15: Bedienungsanleitung (Menü ⋯ → Bedienungsanleitung).
// Alle Teile teilen sich einen Namensraum; die Reihenfolge steht in index.html (siehe DEVELOPING.md).
/* ---------- Bedienungsanleitung ----------
   Ein Overlay mit aufklappbaren Abschnitten (<details>) in zwei Teilen:
   1. „Zum Kennenlernen“: Aufbau mit nummeriertem Bild, dann jedes Element mit seinem Zweck (was es ist, wozu).
   2. Fragen, wie man etwas tut („Wie ändere ich die Farbe eines Bereichs?“), nach Themen gruppiert. Jede Antwort
      geht Schritt für Schritt und nennt alle Wege. Unterscheiden sich Handy und Desktop, gibt es zwei getrennte
      Mini-Antworten (anlFor), damit man nur die für sein Gerät lesen muss.
   Das Suchfeld oben blendet alles aus, was das Gesuchte nicht enthält. Die Beispielbilder sind kleine Nachbauten aus HTML
   und CSS (Klassen anl-… und ad-… in css/anleitung.css), keine Bilddateien: Sie folgen Hell und Dunkel, gehen offline
   und machen die App kaum größer. Eine Animation läuft einmal, wenn ihr Abschnitt aufgeht, und mit
   „Nochmal zeigen“ wieder. Ohne Animationen (Menü ⋯ → Darstellung → Sanfte Animationen aus) steht das Bild still im Endzustand.
   Wer etwas an der App ändert, das hier beschrieben ist, passt den Text hier mit an. */

// Bausteine der Beispielbilder
const adCk = (cls = '', inner = '') => `<i class="ad-ck ${cls}">${inner}</i>`;
const adRow = (text, cls = '', extra = '') => `<div class="ad-row ${cls}">${adCk()}<span>${text}</span>${extra}</div>`;
const adCard = (inner, cls = '') => `<div class="ad-card ${cls}">${inner}</div>`;
const adCol = (name, inner, cls = '') => `<div class="ad-col ${cls}"><div class="ad-colh">${name}</div>${inner}</div>`;
const AD_TAP = '<i class="ad-tap"></i>';
const AD_BIN = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>';
const adNum = n => `<b class="ad-num">${n}</b>`;

// Ein Beispielbild mit Unterschrift. anim = spielt eine Animation ab (dann mit „Nochmal zeigen“).
function anlFig(cls, html, caption, anim = true) {
 return `<figure class="anl-fig"><div class="anl-demo ${cls}${anim ? ' anim' : ''}" aria-hidden="true">${html}</div>`
  + `<figcaption><span>${caption}</span>${anim ? '<button type="button" class="anl-replay">↻ Nochmal zeigen</button>' : ''}</figcaption></figure>`;
}

const ANL_FIGS = {
 // Aufbau: Kopfzeile, offener Bereich mit Spalten, zugeklappter Bereich
 aufbau: () => anlFig('ad-aufbau',
  `<div class="ad-top"><span class="on">Übersicht</span><span>Tagesplan</span>${adNum(1)}<i>⋯ ${adNum(6)}</i></div>`
  + `<div class="ad-bar open">⌄ Arbeit ${adNum(2)}<small>Filter ${adNum(7)} · Planen ${adNum(8)}</small></div>`
  + `<div class="ad-cols">`
  + adCol('Sammlung', `<div class="ad-hint">Notieren …</div>`, 'pale ad-narrow')
  + adCol(`Verwaltung ${adNum(3)}`, adCard(adRow('Steuer')) + adCard(`<div class="ad-head">Bewerbung ${adNum(4)}</div>` + adRow('Lebenslauf') + adRow('Anschreiben', 'ad-chain ad-wait')))
  + adCol('Akquise', adCard(adRow(`Anruf ${adNum(5)}`)), 'cut')
  + `</div><div class="ad-bar" style="--c:#8f6c35">› Privat</div>`,
  'So sieht die Übersicht aus. Die Zahlen gehören zur Liste darunter.', false),

 // Bereiche als Leisten untereinander
 bereiche: () => anlFig('ad-bereiche',
  `<div class="ad-bar">› Arbeit</div><div class="ad-bar" style="--c:#8f6c35">› Privat</div><div class="ad-bar" style="--c:#4f8a5b">› Hobby</div><div class="ad-newbar">+ Bereich</div>`,
  'Alle Bereiche zugeklappt: Jeder ist eine Leiste in seiner Farbe.', false),

 // Spalten wischen am Handy, unten wechselt das Ziel der Eingabe mit
 wischen: () => anlFig('ad-wischen',
  `<div class="ad-phone"><div class="ad-bar open">⌄ Arbeit</div><div class="ad-view"><div class="ad-strip">`
  + adCol('Sammlung', `<div class="ad-hint">Jetzt notieren, später sortieren!</div>`, 'pale')
  + adCol('Verwaltung', adCard(adRow('Steuer abgeben')) + adCard(adRow('Büromaterial kaufen')))
  + adCol('Akquise', adCard(adRow('Müller anrufen')))
  + `</div></div><div class="ad-q"><b>‹</b><span class="ad-qin light"><i class="w1">in „Sammlung“</i><i class="w2">in „Verwaltung“</i><i class="w3">in „Akquise“</i></span><b>›</b></div></div>`,
  'Handy: Eine Kategorie füllt den Bildschirm. Wischen oder die Pfeile unten bringen dich zur nächsten.'),

 // Die drei Arten von Einträgen
 arten: () => anlFig('ad-arten',
  adCol('Verwaltung',
   adCard(adRow('Steuererklärung abgeben'))
   + adCard(`<div class="ad-row"><i class="ad-ring"></i><span>Büromaterial</span><em class="ad-pill">1/3 ⌄</em></div>`
    + `<div class="ad-li"><i class="ad-box"></i>Kugelschreiber</div><div class="ad-li"><i class="ad-box"></i>Ordner</div><div class="ad-li done"><i class="ad-box on"></i>Druckerpapier</div>`)
   + adCard(`<div class="ad-head">Umzug</div>` + adRow('Kartons besorgen') + adRow('Sachen packen', 'ad-chain ad-wait') + adRow('Nachsendeauftrag stellen'))),
  'Von oben: ein Einzel-To-Do, eine Liste mit Punkten, eine Themenkarte mit Kopf.', false),

 // Verzweigte Kette mit zwei Zusammenführungen, gezeichnet wie auf der echten Karte: Zweige eingerückt über dem
 // To-Do, das auf sie wartet, Linien von den Zweigen zu dessen Kreis (SVG, Maße passend zu .ad-row = 25 px hoch)
 zusammen: () => {
  const rows = [
   [2, 'Stellenanzeige lesen'], [2, 'Firma recherchieren'], [1, 'Anschreiben formulieren', 1],
   [1, 'Foto machen lassen'], [1, 'Foto drucken', 1], [0, 'Bewerbung abschicken', 1]
  ];
  const x = d => 14.5 + d * 18, y = i => 12.5 + i * 25;
  // Schiene von den Zweigen (Zeilen from…, Ende rows) hinunter zum Kreis des wartenden To-Dos (Zeile to)
  const rail = (d, ends, to) => `<path d="M${x(d + 1) - 7} ${y(ends[0])}H${x(d) + 6}Q${x(d)} ${y(ends[0])} ${x(d)} ${y(ends[0]) + 6}V${y(to) - 7}"/>`
   + ends.slice(1).map(i => `<path d="M${x(d)} ${y(i)}H${x(d + 1) - 7}"/>`).join('');
  const lines = rail(1, [0, 1], 2) + rail(0, [2, 4], 5) + `<path d="M${x(1)} ${y(3) + 7}V${y(4) - 7}"/>`;
  return anlFig('ad-zusammen', adCol('Verwaltung', adCard(`<div class="ad-head">Bewerbung</div><div class="ad-tree">`
   + `<svg class="ad-lines">${lines}</svg>`
   + rows.map(([d, text, wait]) => `<div class="ad-row${wait ? ' ad-wait' : ''}" style="--d:${d}">${adCk()}<span>${text}</span></div>`).join('')
   + `</div>`)),
   'Eine Zusammenführung: „Bewerbung abschicken“ wartet auf zwei Zweige, das Anschreiben und die Kette mit dem Foto. Das Anschreiben wartet selbst wieder auf zwei To-Dos. Kräftig ist, was du jetzt anfangen kannst.', false);
 },

 // Verzweigung: ein To-Do schaltet drei frei (Linien wie bei zusammen)
 verzweigung: () => {
  const zweige = ['Leuten Bescheid sagen', 'Absperrung beantragen', 'Auto mieten'];
  const lines = zweige.map((_, i) => i < 2 ? `<path d="M14.5 ${37.5 + i * 25}H25.5"/>` : '<path d="M14.5 19.5V81.5Q14.5 87.5 20.5 87.5H25.5"/>').join('');
  return anlFig('ad-zusammen', adCol('Verwaltung', adCard(`<div class="ad-head">Umzug</div><div class="ad-tree"><svg class="ad-lines">${lines}</svg>`
   + `<div class="ad-row" style="--d:0">${adCk()}<span>Umzugstermin finden</span></div>`
   + zweige.map(text => `<div class="ad-row ad-wait" style="--d:1">${adCk()}<span>${text}</span></div>`).join('') + '</div>')),
   'Eine Verzweigung: Ist der Umzugstermin gefunden, sind die drei anderen zugleich startklar.', false);
 },

 // Kette: das oberste abhaken, das nächste wird startklar
 kette: () => anlFig('ad-kette',
  adCol('Verwaltung',
   adCard(`<div class="ad-head">Bewerbung schreiben</div>`
    + `<div class="ad-row k1">${adCk('', AD_TAP)}<span>Lebenslauf aktualisieren</span></div>`
    + adRow('Anschreiben formulieren', 'ad-chain k2')
    + adRow('Bewerbung abschicken', 'ad-chain ad-wait'))
   + `<div class="ad-sum">Erledigt · <span class="ad-cnt"><i class="n0">0</i><i class="n1">1</i></span> ›</div>`),
  'Abhaken: Das erledigte To-Do wandert nach „Erledigt“, das nächste in der Kette ist nicht mehr grau.'),

 // Filter Alles / Nur Startklares
 filter: () => anlFig('ad-filter',
  `<div class="ad-seg"><span class="s1">Alles</span><span class="s2">Nur Startklares${AD_TAP}</span></div>`
  + adCol('Verwaltung',
   adCard(adRow('Steuererklärung abgeben'))
   + adCard(`<div class="ad-head">Umzug</div>` + adRow('Kartons besorgen', 'f1', '<em class="ad-chip">› 2</em>') + adRow('Sachen packen', 'ad-chain ad-wait f2') + adRow('Transporter mieten', 'ad-chain ad-wait f2'))),
  '„Nur Startklares“ klappt alles weg, was noch warten muss. Der kleine Pfeil mit der Zahl holt es zurück.'),

 // Planen: Planungsschalter an, To-Do steht im Tagesplan
 planen: () => anlFig('ad-planen',
  `<div class="ad-split"><div class="ad-pane"><div class="ad-cap">Übersicht · Planen an</div>`
  + adCol('Verwaltung', adCard(adRow('Steuer abgeben', '', '<i class="ad-sw"></i>')) + adCard(adRow('Müller anrufen', '', `<i class="ad-sw p1">${AD_TAP}</i>`)))
  + `</div><div class="ad-pane"><div class="ad-cap">Tagesplan</div><div class="ad-dayh">${new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</div>`
  + `<div class="ad-plan"><div class="ad-empty p0">Noch nichts geplant</div>${adCard(adRow('Müller anrufen', '', '<i class="ad-sw on"></i>'), 'ad-pl p2')}</div></div></div>`,
  'Mit „Planen“ hat jedes To-Do einen Planungsschalter. Einschalten, und es steht im Tagesplan.'),

 // Schnelleingabe am Handy
 eingabe: () => anlFig('ad-eingabe',
  adCol('Verwaltung', adCard(adRow('Steuererklärung abgeben')) + adCard(adRow('Brief an Vermieter'), 'h1'))
  + `<div class="ad-q"><b class="ad-qplus">+</b><span class="ad-qin"><i class="h0">in „Verwaltung“</i><i class="h2">Brief an Vermieter</i></span><b class="ad-qok">✓${AD_TAP}</b></div>`,
  'Handy: Unten tippen, mit dem Haken eintragen. Es landet in der Kategorie, die gerade zu sehen ist.'),

 // „+“-Linien nach einem Tipp auf den Text
 pluslinien: () => anlFig('ad-bearb',
  adCol('Verwaltung', adCard(
   `<div class="ad-ins e1"><b>+</b>To-Do davor</div>`
   + `<div class="ad-row">${adCk()}<span>Steuererklärung abgeben${AD_TAP}</span></div>`
   + `<div class="ad-ins e1"><b>+</b>To-Do danach</div><div class="ad-ins e1 par"><b>+</b>To-Do parallel</div>`)),
  'Einmal auf den Text tippen: Die Linien erscheinen. Eine antippen und das neue To-Do eintragen.'),

 // Bearbeitungsmodus nach einem Doppeltipp auf den Text
 bearbeiten: () => anlFig('ad-bearb',
  adCol('Verwaltung', adCard(
   `<div class="ad-row e0">${adCk()}<span class="ad-fld">Steuererklärung abgeben${AD_TAP}</span><i class="ad-bin">${AD_BIN}</i></div>`)),
  'Doppelt auf den Text tippen: Jetzt kannst du ihn ändern oder löschen.'),

 // Ziehen: Karte anheben und an eine andere Stelle legen
 ziehen: () => anlFig('ad-ziehen',
  adCol('Akquise', adCard(adRow('Newsletter-Ideen sammeln')) + adCard(adRow('Website-Text prüfen'), 'g2') + adCard(`<div class="ad-row">${adCk()}<span>Müller anrufen</span>${AD_TAP}</div>`, 'g3')),
  'Festhalten (am Handy kurz warten), ziehen, loslassen. Die anderen Karten rücken zur Seite.')
};

// Bausteine des Textes
let anlCount = 0;
// Abschnitt zum Kennenlernen: Nummer, Titel, ein Satz als Übersicht, aufgeklappt der Text
function anlSec(title, teaser, body) {
 anlCount++;
 return `<details class="anl-sec"><summary><span class="anl-n" aria-hidden="true">${anlCount}</span>`
  + `<span class="anl-st"><b>${title}</b><small>${teaser}</small></span></summary><div class="anl-body">${body}</div></details>`;
}
// Eine Frage: aufgeklappt die Antwort
const anlQ = (question, body) => `<details class="anl-sec anl-q"><summary><span class="anl-n" aria-hidden="true">?</span>`
 + `<span class="anl-st"><b>${question}</b></span></summary><div class="anl-body">${body}</div></details>`;
// Eine Gruppe: Überschrift und ihre Abschnitte, damit die Suche leere Gruppen ausblenden kann
const anlGrp = (label, ...items) => `<section class="anl-group"><div class="anl-grp">${label}</div>${items.join('')}</section>`;
const anlDev = what => `<span class="anl-dev">${what}</span>`;
// Schritte in Reihenfolge, und ein Weg mit Überschrift, wenn es mehrere gibt
const anlSteps = (...steps) => `<ol class="anl-steps">${steps.map(s => `<li>${s}</li>`).join('')}</ol>`;
const anlWay = (title, ...steps) => `<p class="anl-way">${title}</p>` + anlSteps(...steps);
// Getrennte Mini-Antworten für Handy und Desktop (nebeneinander, wenn Platz ist)
const anlFor = (handy, desktop) => `<div class="anl-ans"><div class="anl-for">${anlDev('Handy')}${handy}</div>`
 + `<div class="anl-for">${anlDev('Desktop')}${desktop}</div></div>`;
// Wiederkehrende Wege: Einstellungen eines To-Dos öffnen
const ANL_SET_HANDY = 'Einmal auf den Text des To-Dos tippen, dann unten rechts auf ⋯ oder das Panel nach oben ziehen.';
const ANL_SET_DESK = 'Doppelklick auf den Text des To-Dos, die Einstellungen kommen rechts herein. Oder: Rechtsklick auf das To-Do.';

function anleitungHtml() {
 anlCount = 0;
 return `<h2>Bedienungsanleitung</h2>`
 + `<p class="anl-lead">Oben lernst du die App kennen. Darunter findest du Antworten auf Fragen, die beim Benutzen aufkommen, nach Themen sortiert.</p>`
 + `<div class="anl-tools"><input type="search" class="field anl-search" placeholder="Suchen, z. B. Farbe" aria-label="In der Anleitung suchen" autocomplete="off">`
 + `<button type="button" class="anl-all" aria-pressed="false">Alle aufklappen</button></div>`
 + `<p class="anl-none" hidden>Dazu steht hier nichts. Versuch ein anderes Wort.</p>`

 // ---------- Teil 1: Kennenlernen ----------
 + anlGrp('Zum Kennenlernen',
 anlSec('Worum es geht', 'Große Vorhaben in kleine Schritte zerlegen und nur sehen, was gerade machbar ist.', `
  <p>Die Power-Liste ist eine ruhige To-Do-Liste. Sie hilft dir, große Vorhaben in kleine Schritte zu teilen, die Schritte in eine Reihenfolge zu bringen und dann nur das zu sehen, was du <b>jetzt</b> anfangen kannst.</p>
  <ul>
   <li><b>Sortieren:</b> Alles hat seinen Ort, vom großen Lebensbereich bis zum einzelnen To-Do.</li>
   <li><b>Reihenfolge:</b> Was erst später geht, wartet ausgegraut, bis das davor erledigt ist.</li>
   <li><b>Planen:</b> Aus allem suchst du dir aus, was heute (oder an den nächsten Tagen) dran ist.</li>
  </ul>
  <p>Alles bleibt auf deinem Gerät, ohne Konto und ohne Tracking. Die App läuft auch ohne Internet.</p>`),

 anlSec('Aufbau auf einen Blick', 'Was du auf dem Bildschirm siehst und wozu jedes Teil da ist.', `
  <p>Die Übersicht ist wie ein Schrank mit Schubladen gebaut, vom Großen zum Kleinen:</p>
  ${ANL_FIGS.aufbau()}
  <ol class="anl-legend">
   <li>${adNum(1)}<span><b>Ansicht:</b> oben wechselst du zwischen der <b>Übersicht</b> (alles, ordentlich einsortiert, zum Sammeln und Ordnen) und dem <b>Tagesplan</b> (nur das, was du dir vorgenommen hast).</span></li>
   <li>${adNum(2)}<span><b>Bereich:</b> ein großer Teil deines Lebens, zum Beispiel Arbeit oder Privat. So hast du immer nur einen Teil vor Augen. Jeder Bereich hat eine Farbe.</span></li>
   <li>${adNum(3)}<span><b>Kategorie:</b> eine Spalte im Bereich, zum Beispiel Verwaltung. Sie sortiert die Themen eines Bereichs.</span></li>
   <li>${adNum(4)}<span><b>Karte:</b> ein Thema mit einem oder mehreren To-Dos. Sie hält zusammen, was zusammengehört.</span></li>
   <li>${adNum(5)}<span><b>To-Do:</b> ein einzelner Schritt mit einem Kreis zum Abhaken.</span></li>
   <li>${adNum(6)}<span><b>Menü ⋯:</b> Synchronisation, Datensicherung, Darstellung und diese Anleitung.</span></li>
   <li>${adNum(7)}<span><b>Filter:</b> „Alles“ oder „Nur Startklares“. Blendet aus, was noch warten muss, damit dich nichts erschlägt.</span></li>
   <li>${adNum(8)}<span><b>Planen:</b> zeigt an jedem To-Do einen Planungsschalter. Damit holst du To-Dos in den Tagesplan. Am Desktop heißt er „Planungsmodus“.</span></li>
  </ol>
  <p>Neues trägst du so ein: ${anlDev('Handy')}in der Eingabezeile am unteren Rand. ${anlDev('Desktop')}im Feld „+ Neues To-Do“ am Ende jeder Spalte oder mit dem runden „+“ unten rechts.</p>`),

 anlSec('Bereiche und Kategorien', 'Die farbigen Leisten und die Spalten darin. Dazu die Sammlung und die Abschnitte unten in jeder Spalte.', `
  <p><b>Bereiche</b> liegen untereinander wie Schubladen. Zugeklappt ist jeder eine Leiste in seiner Farbe. Aufgeklappt zeigt er seine Kategorien. ${anlDev('Handy')}Es ist immer nur ein Bereich offen. ${anlDev('Desktop')}Mehrere können gleichzeitig offen sein.</p>
  ${ANL_FIGS.bereiche()}
  <p><b>Kategorien</b> sind die Spalten in einem Bereich. ${anlDev('Handy')}Eine Spalte füllt den Bildschirm, zur nächsten wischst du. ${anlDev('Desktop')}Mehrere Spalten stehen nebeneinander.</p>
  <p>Die erste Spalte jedes Bereichs ist die <b>Sammlung</b>. Hier notierst du schnell etwas, ohne zu überlegen, wohin es gehört. Einsortieren kannst du später. Auch was du woanders einträgst, zum Beispiel im Tagesplan, landet hier. Darum lässt sie sich nicht löschen, nur ausblenden.</p>
  <p><b>Zwischenüberschriften:</b> Beginne einen Eintrag in einer Spalte mit drei Bindestrichen, zum Beispiel „---Diese Woche“. Er wird kein To-Do, sondern eine Überschrift zwischen den Karten. Du ziehst sie wie eine Karte. Doppelt antippen öffnet das Bearbeiten, dort ist auch der Mülleimer.</p>
  <h3>Die Abschnitte unten in jeder Spalte</h3>
  <p>Unter den Karten stehen kleine aufklappbare Abschnitte. So bleibt oben nur, was zeitnah dran ist.</p>
  <ul>
   <li><b>Regelmäßig:</b> To-Dos, die wiederkehren. Sie kommen an ihren Tagen von selbst in den Tagesplan.</li>
   <li><b>Getimt:</b> To-Dos mit einem festen Datum. Sie kommen an dem Tag von selbst in den Tagesplan.</li>
   <li><b>Backlog:</b> Was irgendwann mal dran ist, dich aber jetzt nicht ablenken soll.</li>
   <li><b>Erledigt:</b> Alles Abgehakte dieser Spalte.</li>
  </ul>`),

 anlSec('Karten: Einzel-To-Do, Liste, Themenkarte', 'Drei Arten von Einträgen, je nachdem, wie groß die Sache ist.', `
  ${ANL_FIGS.arten()}
  <ul>
   <li><b>Einzel-To-Do:</b> ein Schritt, ein Kreis zum Abhaken. Das Normale.</li>
   <li><b>Liste:</b> ein To-Do mit Punkten zum Abhaken, zum Beispiel eine Einkaufsliste. Der Ring zeigt, wie viel geschafft ist.</li>
   <li><b>Themenkarte:</b> eine Karte mit Überschrift (dem Thema) und mehreren To-Dos darunter. Für alles, was aus mehreren Schritten besteht. Sind alle erledigt, hakst du am Kopf das ganze Thema ab.</li>
  </ul>`),

 anlSec('Ketten: davor, danach, parallel', 'Was voneinander abhängt, ist mit einer Linie verbunden. Was warten muss, ist grau.', `
  <p>Auf einer Karte stehen die To-Dos in der Reihenfolge, in der du sie machst: das erste oben. Eine <b>Linie</b> zwischen den Kreisen heißt: Das untere kommt erst danach dran. Solange das obere offen ist, ist das untere <b>ausgegraut</b>.</p>
  ${ANL_FIGS.kette()}
  <ul>
   <li><b>Startklar</b> ist ein To-Do, wenn nichts mehr davor offen ist. Es ist kräftig, nicht grau. Genau das kannst du jetzt anfangen.</li>
   <li><b>Parallel</b> heißt: nebeneinander, die Reihenfolge ist egal. Ein To-Do, das du parallel zu einem anderen anlegst, wartet auf dasselbe wie dieses. Ist das andere startklar, ist es das neue auch. Ist es grau, ist auch das neue grau.</li>
   <li><b>Verzweigung:</b> Ein To-Do kann mehrere andere auf einmal freischalten. Sie stehen eingerückt darunter und hängen an einer gemeinsamen Linie. Ist das obere erledigt, sind alle zugleich startklar.</li>
   <li><b>Zusammenführung:</b> Ein To-Do kann auf mehrere Zweige warten. Die Zweige stehen eingerückt darüber, Linien führen von jedem Zweig zu dem To-Do, das auf sie wartet. Ein Zweig kann selbst eine Kette sein oder wieder eine Zusammenführung.</li>
   <li><b>Über Karten hinweg:</b> Ein To-Do kann auch auf eines aus einer anderen Karte warten. Das steht dann zur Erinnerung direkt darüber, in der Farbe seines Bereichs.</li>
  </ul>
  ${ANL_FIGS.zusammen()}`),

 anlSec('Tagesplan und Planungsschalter', 'Deine Auswahl für heute oder die nächsten Tage.', `
  <p>Der <b>Tagesplan</b> zeigt nur, was du dir vorgenommen hast. Alles andere bleibt in der Übersicht und lenkt nicht ab.</p>
  <p>Gefüllt wird er mit dem <b>Planungsschalter</b>. Er steht hinter jedem To-Do und jedem Themenkopf, sobald du im Bereichskopf <b>Planen</b> einschaltest (am Desktop „Planungsmodus“). An heißt: im Tagesplan. Aus heißt: wieder heraus.</p>
  ${ANL_FIGS.planen()}
  <ul>
   <li><b>Ketten kommen mit:</b> Planst du ein To-Do, das noch auf etwas wartet, kommt das davor mit.</li>
   <li><b>Von selbst:</b> Regelmäßige To-Dos kommen an ihren Tagen von allein, getimte an ihrem Datum.</li>
   <li><b>Ein Tag beginnt um 4 Uhr morgens.</b> Späte Abende zählen also noch zum Vortag.</li>
  </ul>`),

 anlSec('Alles oder nur Startklares', 'Ein Filter für die Übersicht: alles zeigen oder nur, was du jetzt anfangen kannst.', `
  ${ANL_FIGS.filter()}
  <ul>
   <li><b>Alles:</b> Jede Karte mit allen To-Dos, auch den wartenden. Gut zum Planen und Ordnen.</li>
   <li><b>Nur Startklares:</b> Wartende To-Dos sind eingeklappt. Der kleine Pfeil mit der Zahl zeigt, wie viele noch warten, und klappt sie auf.</li>
  </ul>
  <p>Der Filter gilt für alle Bereiche und bleibt so, auch wenn du zum Tagesplan und zurück wechselst.</p>`),

 anlSec('Handy, Tablet und Desktop', 'Die App passt sich an. Was wo anders ist.', `
  <p>Die App sieht je nach Breite des Bildschirms anders aus und richtet die Bedienung nach Finger oder Maus. In den Antworten unten steht deshalb oft eine Antwort fürs Handy und eine für den Desktop.</p>
  <ul>
   <li>${anlDev('Handy')}Ein Bereich und eine Spalte auf einmal, wischen zum Wechseln, die Eingabezeile unten. Ziehen nach kurzem Festhalten.</li>
   <li>${anlDev('Desktop')}Mehrere Spalten und Bereiche nebeneinander. Rechtsklick öffnet Menüs, Tastenkürzel helfen.</li>
   <li>${anlDev('Tablet')}Sieht aus wie der Desktop und wird bedient wie das Handy.</li>
  </ul>`),

 anlSec('Tippen, doppelt tippen, festhalten', 'Drei Gesten, die überall dasselbe tun.', `
  <ul>
   <li><b>Einmal tippen</b> benutzt, was du als Knopf siehst: Kreis, Schalter, Pfeil, Menüpunkt, die Leiste eines Bereichs oder ein leeres Feld. Auf dem Text eines To-Dos zeigt es die Linien „+ To-Do davor“, „danach“ und „parallel“, am Handy dazu unten die Notiz mit dem Menü ⋯ für alle Einstellungen. Du kannst sie auch einfach nach oben aufziehen. Auf dem Kopf einer Themenkarte zeigt es am Handy die Notiz. Am Desktop kommen Notiz und Einstellungen erst mit dem Doppelklick. Das ×, noch ein Tipp auf den Text oder ein Tipp daneben blendet alles wieder aus. Auf anderen Texten passiert nichts.</li>
   <li><b>Doppelt tippen</b> heißt bearbeiten: To-Do, Listenpunkt, Kartenthema, Name eines Bereichs oder einer Kategorie, Abschnitt und Pausenbalken. Im Fokusmodus geht das bei To-Dos und beim Thema auch. Bei Erledigtem öffnen sich die Einstellungen. Am Desktop kommen bei To-Dos, Themenkarten und Kategorien rechts gleich alle Einstellungen dazu.</li>
   <li><b>Festhalten</b> hebt etwas an, dann kannst du es ziehen. Auf den Pfeilen ‹ › zeigt es alle Spalten zur Auswahl, auf dem Haken ✓ einer Eingabe, ob das To-Do oben oder unten eingefügt wird. Auf dem Kreis passiert dabei nichts.</li>
  </ul>
  <p>Mit der Maus ist es genauso: Klick, Doppelklick, und zum Ziehen gleich mit gedrückter Taste bewegen. Der Rechtsklick öffnet zusätzlich ein Menü.</p>`))

 // ---------- Teil 2: Fragen ----------
 + anlGrp('Fragen: To-Dos anlegen und bearbeiten',
 anlQ('Wie lege ich ein neues To-Do an?', anlFor(
  anlWay('In der Eingabezeile unten',
   'Den Bereich aufklappen und zur Kategorie wischen, in die es soll.',
   'Unten in die Eingabezeile tippen. Im leeren Feld steht, wohin es kommt, zum Beispiel „in „Verwaltung““.',
   'Text eintippen und auf den Haken ✓ tippen. Es kommt nach unten.',
   'Soll es nach oben: den Haken lange drücken und „Oben einfügen“ wählen.')
  + ANL_FIGS.eingabe()
  + anlWay('An eine andere Stelle',
   'Mit den Pfeilen ‹ › neben der Eingabezeile die Kategorie wechseln, dann eintippen.',
   'Oder erst eintragen und die Karte danach verschieben, auch ins Backlog.')
  + '<p>Sind alle Bereiche zu, fragt die App nach dem Eintragen, wohin es soll.</p>',
  anlWay('Am Ende einer Spalte',
   'Auf „+ Neues To-Do“ unter den Karten klicken.',
   'Text eintippen, Enter. Es kommt nach unten, und das Feld bleibt für das nächste offen.',
   'Soll es nach oben: den Haken ✓ lange gedrückt halten (oder Rechtsklick) und „Oben einfügen“ wählen.')
  + '<p>In langen Spalten steht das Feld immer fest am unteren Rand.</p>'
  + anlWay('Zwischen zwei Karten',
   'Einmalig im Menü ⋯ oben rechts → Darstellung „Mouseover-Linien“ einschalten.',
   'Mit der Maus zwischen die Karten fahren. Dort erscheint ein „+“.',
   'Klicken, Text eintippen, Enter.')
  + anlWay('Mit dem runden „+“ unten rechts',
   'Klicken (oder Taste N). Für jeden Bereich erscheint eine Zeile.',
   'In die Zeile des Bereichs schreiben, Enter. Es landet in seiner Sammlung.'))),

 anlQ('Wie ändere ich den Text eines To-Dos?', anlFor(
  anlSteps('Doppelt auf den Text tippen. Er wird zum Textfeld.', 'Ändern.', 'Irgendwo daneben tippen. Das speichert.'),
  anlSteps('Doppelt auf den Text klicken (oder Rechtsklick → Bearbeiten).', 'Ändern.', 'Enter oder daneben klicken. Das speichert.'))
  + ANL_FIGS.bearbeiten()),

 anlQ('Wie füge ich einen Weblink ein?', '<p>Einfach die Adresse in den Text schreiben oder einfügen. Das geht in To-Dos, in den Punkten einer Liste, im Kartenthema und in Notizen. Einmal antippen öffnet die Seite. Lange Adressen stehen gekürzt da, gespeichert sind sie ganz.</p><p>Zum Bearbeiten doppelt auf den Link oder den Text tippen, dann siehst du wieder die ganze Adresse.</p>'),

 anlQ('Wie öffne ich die Einstellungen eines To-Dos?', anlFor(anlSteps(ANL_SET_HANDY), anlSteps(ANL_SET_DESK))
  + `<p>In den Einstellungen findest du: oben die Art (Einzel-To-Do, Liste, Themenkarte), darunter <b>wo</b> es liegt (Bereich, Kategorie, Karte, Zeitnah, Backlog oder Erledigt), den Namen und Notizen. Darunter zum Aufklappen: Markierung, Wiederkehren, Getimt, Freischaltung und bei Listen die Listenart. Ganz unten: Löschen.</p>
  <p>Erst <b>Fertig</b> übernimmt die Änderungen. <b>Abbrechen</b> oder das X verwerfen sie.</p>`),

 anlQ('Wie schreibe ich eine Notiz zu einem To-Do?', anlFor(
  anlWay('Schnell', 'Einmal auf den Text des To-Dos oder auf den Kopf einer Themenkarte tippen. Unten erscheint die Notiz oder „Notiz hinzufügen“.', 'Hineintippen, schreiben, Haken.') + anlSteps(ANL_SET_HANDY, 'Ins Feld „Notizen“ schreiben.', 'Fertig.'),
  anlSteps(ANL_SET_DESK + ' Im Menü: Einstellungen …', 'Ins Feld „Notizen“ schreiben.', 'Fertig.')
  + '<p>Ist das Feld zu klein, zieh es im Seitenpanel rechts an der Ecke unten größer. Diese Größe bleibt für dieses eine To-Do gemerkt.</p>')),
 anlQ('Wie kopiere ich Text aus einer Notiz?', anlFor(
  anlSteps('Einmal auf den Text des To-Dos oder den Kopf der Themenkarte tippen, damit unten die Notiz erscheint.', 'Lange auf den Text der Notiz drücken. Er wird markiert, ohne dass die Tastatur aufgeht.', 'Die Markierung bei Bedarf größer ziehen und „Kopieren“ wählen.'),
  anlSteps(ANL_SET_DESK + ' Im Menü: Einstellungen …', 'Den Text im Feld „Notizen“ mit der Maus markieren.', 'Strg+C drücken (Mac: ⌘+C).'))),

 anlQ('Wie hake ich ein To-Do ab, und wie hole ich es zurück?', anlFor(
  anlWay('Abhaken', 'Den Kreis vor dem To-Do antippen. Es wandert nach „Erledigt“ unten in der Spalte.')
  + anlWay('Zurückholen', 'Unten in der Spalte „Erledigt“ aufklappen.', 'Den Haken des To-Dos noch einmal antippen.'),
  anlWay('Abhaken', 'Den Kreis anklicken. Oder: das To-Do mit der Tab-Taste ansteuern und die Leertaste drücken.')
  + anlWay('Zurückholen', 'Unten in der Spalte „Erledigt“ aufklappen.', 'Den Haken des To-Dos noch einmal anklicken.'))),

 anlQ('Wie lösche ich ein To-Do?', anlFor(
  anlWay('Schnell', 'Doppelt auf den Text tippen.', 'Auf den Papierkorb daneben tippen, dann „Löschen“.')
  + anlWay('Über die Einstellungen', ANL_SET_HANDY, 'Ganz unten „Löschen“, dann bestätigen.'),
  anlWay('Schnell', 'Rechtsklick auf das To-Do → Löschen. Oder: To-Do ansteuern, Entf drücken und bestätigen.')
  + anlWay('Im Bearbeitungsmodus', 'Doppelt auf den Text klicken.', 'Auf den Papierkorb daneben klicken, dann „Löschen“.'))
  + '<p>Aus Versehen gelöscht? Siehe „Wie mache ich etwas rückgängig?“.</p>'),

 anlQ('Wie mache ich etwas rückgängig?', anlFor(
  anlSteps('Nach dem Löschen oder Ändern erscheint unten kurz ein Hinweis.', 'Darin auf „Rückgängig“ tippen.'),
  anlSteps('Auf „Rückgängig“ im Hinweis unten klicken. Oder: Strg + Z (Mac: ⌘ + Z).'))),

 anlQ('Wie markiere ich ein To-Do als wichtig?', anlFor(
  anlSteps(ANL_SET_HANDY, '„Markierung setzen“ aufklappen.', '„Wichtig!“ wählen, dann Fertig.'),
  anlSteps('Rechtsklick auf das To-Do → Markierung setzen …', '„Wichtig!“ wählen, dann Fertig.'))
  + '<p>„Wichtig!“ macht den Kreis rot und holt die Karte nach oben. Dort legst du auch eigene Markierungen mit Name und Farbe an. Sie zeigen sich als farbige Linie am Rand.</p>'),

 anlQ('Wie lasse ich ein To-Do regelmäßig wiederkommen?', anlFor(
  anlWay('Beim Anlegen', 'Auf das „+“ vorne in der Eingabezeile tippen.', '„Wiederkehrend“ einschalten und die Tage wählen (täglich, bestimmte Wochentage oder „Alle x“ mit einem eigenen Abstand in Tagen, Wochen, Monaten oder Jahren).', 'Text eintippen, Haken.')
  + anlWay('Später', ANL_SET_HANDY, '„Wiederkehren einstellen“ aufklappen, Tage wählen, Fertig. Bei Monaten geht auch „am 2. Sonntag“ statt eines festen Datums. Unter „Wie lange“ kannst du ein Datum einstellen, an dem es aufhört. Dort steht auch, wie viele Tage noch übrig sind.'),
  anlWay('Beim Anlegen', 'Auf das „+“ vorne im Eingabefeld klicken.', '„Wiederkehrend“ einschalten und die Tage wählen.', 'Text eintippen, Enter.')
  + anlWay('Später', 'Rechtsklick auf das To-Do → Wiederkehren einstellen …', 'Tage wählen, Fertig. Bei Monaten geht auch „am 2. Sonntag“ statt eines festen Datums. Unter „Wie lange“ kannst du ein Datum einstellen, an dem es aufhört. Dort steht auch, wie viele Tage noch übrig sind.'))
  + '<p>Es steht dann unten in der Spalte unter „Regelmäßig“ und kommt an seinen Tagen von selbst in den Tagesplan. Auf einer Karte mit anderen To-Dos bleibt es dort stehen. Willst du es im Abschnitt haben, zieh es dorthin. Ergänzt du bei einem To-Do in „Regelmäßig“ etwas davor, danach oder parallel, bleibt es an seinem Platz, und das Neue steht mit auf seiner Karte.</p>'),

 anlQ('Wie gebe ich einem To-Do ein Datum?', anlFor(
  anlWay('Beim Anlegen', 'Auf das „+“ vorne in der Eingabezeile tippen.', '„Getimt“ einschalten und den Tag wählen.', 'Text eintippen, Haken.')
  + anlWay('Später', ANL_SET_HANDY, '„Getimt“ aufklappen, Tag wählen, Fertig.'),
  anlWay('Beim Anlegen', 'Auf das „+“ vorne im Eingabefeld klicken.', '„Getimt“ einschalten und den Tag wählen.', 'Text eintippen, Enter.')
  + anlWay('Später', 'Rechtsklick auf das To-Do → Getimt einstellen …', 'Tag wählen, Fertig.'))
  + '<p>Es steht dann unten in der Spalte unter „Getimt“ und kommt an dem Tag von selbst in den Tagesplan. Auf einer Karte mit anderen To-Dos bleibt es dort stehen. Willst du es im Abschnitt haben, zieh es dorthin.</p>'))

 + anlGrp('Fragen: Verschieben und Einsortieren',
 anlQ('Wie verschiebe ich ein To-Do oder eine Karte?', anlFor(
  anlSteps('Das To-Do oder die Karte festhalten, bis es sich anhebt.', 'Ziehen. Die anderen Karten rücken zur Seite.', 'Loslassen.')
  + '<p>In eine andere Spalte: beim Ziehen kurz am linken oder rechten Rand halten, dann kommt die nächste Spalte.</p>',
  anlSteps('Mit gedrückter Maustaste ziehen.', 'Loslassen.')
  + '<p>Esc bricht das Ziehen ab, dann bleibt alles, wie es war. Auf einer Karte geht es auch mit Alt + ↑ ↓.</p>')
  + ANL_FIGS.ziehen()
  + `<p>Wohin du ziehen kannst: an eine andere Stelle der Spalte, auf eine andere Karte, zwischen die Karten (dann wird es eine eigene Karte), in eine andere Kategorie, ins Backlog oder in einen anderen Bereich.</p>`),

 anlQ('Wie bringe ich etwas in eine andere Kategorie oder einen anderen Bereich?', anlFor(
  anlWay('Ziehen', 'Festhalten, bis es sich anhebt.', 'Zum Rand ziehen und kurz halten, bis die richtige Spalte kommt.', 'Loslassen.')
  + anlWay('Über die Einstellungen', ANL_SET_HANDY, 'Oben bei „wo“ Bereich und Kategorie wählen.', 'Fertig.'),
  anlWay('Ziehen', 'Mit gedrückter Maustaste in die andere Spalte oder auf die Leiste eines anderen Bereichs ziehen.')
  + anlWay('Über die Einstellungen', 'Rechtsklick auf das To-Do → Einstellungen …', 'Oben bei „wo“ Bereich und Kategorie wählen.', 'Fertig.'))),

 anlQ('Wie sortiere ich ein, was in der Sammlung liegt?', anlFor(
  anlSteps('In der Sammlung die Karte festhalten.', 'Zum rechten Rand ziehen und halten, bis die richtige Kategorie kommt.', 'Loslassen.')
  + '<p>Oder über die Einstellungen (Text antippen, unten ⋯) bei „wo“ die Kategorie wählen.</p>',
  anlSteps('Die Karte aus der Sammlung in die richtige Spalte ziehen.')
  + '<p>Oder Rechtsklick → Einstellungen … und bei „wo“ die Kategorie wählen.</p>')),

 anlQ('Wie lege ich etwas ins Backlog, und wie hole ich es zurück?', anlFor(
  anlWay('Ins Backlog', 'Die Karte auf „Backlog“ unten in der Spalte ziehen.', 'Oder: Einstellungen (Text antippen, unten ⋯), bei „wo“ Backlog wählen, Fertig.')
  + anlWay('Zurück', '„Backlog“ unten in der Spalte aufklappen.', 'Die Karte nach oben zu den anderen ziehen, oder in den Einstellungen „Zeitnah“ wählen.'),
  anlWay('Ins Backlog', 'Die Karte auf „Backlog“ unten in der Spalte ziehen.', 'Oder: Rechtsklick → Einstellungen …, bei „wo“ Backlog wählen, Fertig.')
  + anlWay('Zurück', '„Backlog“ aufklappen.', 'Die Karte nach oben ziehen, oder in den Einstellungen „Zeitnah“ wählen.'))
  + '<p>Planst du ein To-Do aus dem Backlog für heute ein, holt die App es von selbst heraus.</p>'))

 + anlGrp('Fragen: Listen und Themenkarten',
 anlQ('Wie lege ich eine Liste an, zum Beispiel zum Einkaufen?', anlFor(
  anlSteps('Auf das „+“ vorne in der Eingabezeile tippen und „Liste“ wählen.', 'Namen eintippen, Haken.', 'Unter der Liste die Punkte eintippen, nach jedem Punkt Enter.'),
  anlSteps('Auf das „+“ vorne im Eingabefeld klicken und „Liste“ wählen.', 'Namen eintippen, Enter.', 'Unter der Liste die Punkte eintippen, nach jedem Punkt Enter.'))
  + '<p>Kurzer Weg: „Liste:“ vor den Text schreiben, zum Beispiel „Liste: Einkauf“. Auch ein bestehendes To-Do wird so zur Liste.</p>'),

 anlQ('Wie bearbeite ich die Punkte einer Liste?', `<ul>
   <li><b>Aufklappen:</b> der kleine Pfeil neben dem Namen der Liste klappt die Punkte auf und zu.</li>
   <li><b>Neuer Punkt:</b> „+ Punkt“ unter den Punkten.</li>
   <li><b>Text ändern:</b> den Punkt doppelt antippen (Desktop: doppelt klicken).</li>
   <li><b>Abhaken:</b> das Kästchen vor dem Punkt. Ein Tipp auf den Ring vor dem Namen hakt die ganze Liste ab.</li>
   <li><b>Zwischenüberschrift:</b> drei Bindestriche vor den Punkt schreiben, zum Beispiel „---Klamotten“. Sie hat kein Kästchen und lässt sich ziehen wie jeder Punkt.</li>
  </ul>`),

 anlQ('Was ist eine Anhakliste?', `<p>Eine Liste zum Auswählen, zum Beispiel eine Packliste, die du jedes Mal wieder brauchst. Die Punkte sind deine Sammlung. Was du anhakst, steht fett oben (in seinem Abschnitt) und wird nicht durchgestrichen. Nimmst du den Haken wieder weg, rutscht der Punkt an seinen alten Platz zurück.</p>`
  + anlFor(anlSteps(ANL_SET_HANDY, '„Listenart“ aufklappen und „Anhakliste“ wählen.', '„Fertig“.'), anlSteps(ANL_SET_DESK, '„Listenart“ aufklappen und „Anhakliste“ wählen.', '„Fertig“.'))
  + '<p>Darunter wählst du, wo Angehaktes steht: oben in seinem Abschnitt (unter seiner Zwischenüberschrift) oder gesammelt ganz oben in der Liste.</p>'
  + '<p>Die normale Liste heißt „Abhakliste“: Abgehaktes wird durchgestrichen und rutscht nach unten, wahlweise ans Ende seines Abschnitts oder gesammelt ans Ende der ganzen Liste.</p>'),

 anlQ('Wie lege ich eine Themenkarte an?', anlFor(
  anlWay('Gleich als Themenkarte', 'Auf das „+“ vorne in der Eingabezeile tippen und „Themenkarte“ wählen.', 'Das Thema eintippen, Haken. Dann die To-Dos darunter eintragen.')
  + anlWay('Aus einem To-Do', 'Ein zweites To-Do davor, danach oder parallel dazulegen. Die beiden stehen dann auf einer Karte ohne Kopf.', 'In den Einstellungen eines der To-Dos „Kopf der Karte“ einschalten und einen Namen eintragen, Fertig.')
  + '<p>Ist die Karte noch leer, unten in der Karte auf die „+“-Linie tippen.</p>',
  anlWay('Gleich als Themenkarte', 'Auf das „+“ vorne im Eingabefeld klicken und „Themenkarte“ wählen.', 'Das Thema eintippen, Enter.')
  + anlWay('Kurzer Weg', 'Text eintippen und Umschalt + Enter drücken.')
  + anlWay('Aus einem To-Do', 'Ein zweites To-Do davor, danach oder parallel dazulegen. Die beiden stehen dann auf einer Karte ohne Kopf.', 'In den Einstellungen eines der To-Dos „Kopf der Karte“ einschalten und einen Namen eintragen, Fertig.')
  + '<p>Ist die Karte noch leer, unten in der Karte auf die „+“-Linie klicken.</p>')),

 anlQ('Wie gebe ich einer Karte eine Überschrift oder ändere sie?', anlFor(
  anlWay('Neu', 'Die Einstellungen eines beliebigen To-Dos der Karte öffnen (antippen, dann unten ⋯).', '„Kopf der Karte“ einschalten und den Namen eintragen, Fertig.')
  + anlWay('Ändern', 'Die Überschrift doppelt antippen, ändern, daneben tippen.'),
  anlWay('Neu', 'Rechtsklick auf ein beliebiges To-Do der Karte → Einstellungen …', '„Kopf der Karte“ einschalten und den Namen eintragen, Fertig.')
  + anlWay('Ändern', 'Die Überschrift doppelt anklicken, ändern, Enter.'))),

 anlQ('Wie schalte ich die Überschrift einer Karte aus?', anlFor(
  anlSteps('Einmal auf die Überschrift tippen, dann unten rechts auf ⋯.', '„Kopf der Karte“ ausschalten, Fertig.'),
  anlSteps('Rechtsklick auf die Überschrift → Kopf ausschalten.'))
  + '<p>Die To-Dos bleiben zusammen auf der Karte. Name, Notiz, Wiederholung, Datum und Markierung der Karte ruhen, bis du den Kopf in den Einstellungen eines ihrer To-Dos wieder einschaltest. Ohne Kopf steht im Tagesplan klein das unterste To-Do der Kette, damit du siehst, wozu ein To-Do gehört.</p>'),

 anlQ('Wie ändere ich die Art eines Eintrags?', anlFor(
  anlSteps(ANL_SET_HANDY, 'Oben die Art wählen: Einzel-To-Do, Liste oder Themenkarte.', 'Fertig.'),
  anlSteps('Rechtsklick auf das To-Do → Einstellungen …', 'Oben die Art wählen.', 'Fertig.'))),

 anlQ('Wie hake ich ein ganzes Thema ab?', '<p>Sind alle To-Dos einer Themenkarte erledigt, bekommt ihr Kopf selbst einen Kreis. Antippen, und das ganze Thema ist erledigt.</p>'),

 anlQ('Wie lösche ich eine ganze Karte?', anlFor(
  anlSteps('Den Kopf der Karte doppelt antippen.', 'Auf den Papierkorb daneben tippen.', 'Wählen: mit allen To-Dos löschen oder die To-Dos behalten.'),
  anlSteps('Rechtsklick auf die Karte → Karte löschen …', 'Wählen: mit allen To-Dos löschen oder die To-Dos behalten.'))))

 + anlGrp('Fragen: Ketten und Reihenfolge',
 anlQ('Wie lege ich fest, dass ein To-Do erst nach einem anderen dran ist?', anlFor(
  anlWay('Neues To-Do davor oder danach', 'Einmal auf den Text eines To-Dos tippen.', 'Darüber „+ To-Do davor“ oder darunter „+ To-Do danach“ antippen.', 'Text eintippen, Haken.')
  + anlWay('Ein bestehendes To-Do anhängen', 'Festhalten, bis es sich anhebt.', 'Auf das andere To-Do ziehen: von oben kommt es davor, von unten danach. Die Karte zeigt schon die Linie. Erst im Zwischenraum dahinter tauschen sie die Plätze.', 'Loslassen.'),
  anlWay('Neues To-Do davor oder danach', 'Rechtsklick auf das To-Do → „+ To-Do davor“ oder „+ To-Do danach“.', 'Oder: einmal auf den Text klicken und die Zeilen darüber und darunter nutzen. Mit der Tastatur: Umschalt + Enter (davor), Strg + Enter (danach).')
  + anlWay('Ein bestehendes To-Do anhängen', 'Auf das andere To-Do ziehen: von oben kommt es davor, von unten danach. Die Karte zeigt schon die Linie. Erst im Zwischenraum dahinter tauschen sie die Plätze.', 'Loslassen.'))
  + '<p>Beim Ziehen auf einer Karte bestimmt die Höhe die Stelle, links und rechts die Kette:</p><ul>'
  + '<li><b>Gerade:</b> Zwischen zwei Gliedern kommt es genau dort in die Kette, über dem ersten und unter dem letzten steht es parallel.</li>'
  + '<li><b>Nach rechts:</b> Es wird ein neuer Zweig oder kommt in die Kette weiter rechts.</li>'
  + '<li><b>Nach links:</b> Es kommt in die Kette weiter links. Gibt es dort keine, steht es für sich unter der Kette.</li>'
  + '<li><b>Auf das letzte Glied:</b> Es wird das neue Ende. Auf das erste gezogen wird es der neue Anfang.</li></ul>'
  + ANL_FIGS.pluslinien()),

 anlQ('Wie lasse ich ein To-Do auf mehrere andere warten (Zusammenführung)?',
  `<p>Beispiel: „Bewerbung abschicken“ soll erst gehen, wenn das Anschreiben fertig ist <b>und</b> das Foto gedruckt ist.</p>`
  + anlFor(
  anlSteps('Das erste davon (Anschreiben) steht schon direkt über „Bewerbung abschicken“, mit Linie.', 'Einmal auf den Text von „Anschreiben“ tippen.', '„+ To-Do parallel“ antippen und „Foto drucken“ eintippen. Unter dem Feld den Schalter „Bewerbung abschicken“ wartet auch darauf einschalten.'),
  anlSteps('Das erste davon (Anschreiben) steht schon direkt über „Bewerbung abschicken“, mit Linie.', 'Rechtsklick auf „Anschreiben“ → „+ To-Do parallel“ (oder Alt + Enter).', '„Foto drucken“ eintippen. Unter dem Feld den Schalter „Bewerbung abschicken“ wartet auch darauf einschalten.'))
  + '<p>Jeder Zweig kann wieder eine Kette werden: einfach im Zweig „+ To-Do davor“ nutzen. Was worauf wartet, siehst und änderst du auch in den Einstellungen unter „Freischaltung und Abhängigkeit“.</p>'
  + ANL_FIGS.zusammen()),

 anlQ('Wie schaltet ein To-Do mehrere andere frei (Verzweigung)?',
  `<p>Beispiel: Erst wenn „Umzugstermin finden“ erledigt ist, kannst du Leuten Bescheid sagen, die Absperrung beantragen und ein Auto mieten, alles nebeneinander.</p>`
  + anlFor(
  anlSteps('Einmal auf den Text von „Umzugstermin finden“ tippen, „+ To-Do danach“ antippen und „Leuten Bescheid sagen“ eintippen.', 'Einmal auf den Text von „Leuten Bescheid sagen“ tippen und „+ To-Do parallel“ antippen.', 'Die anderen eintippen, nach jedem Haken geht das nächste Feld auf.'),
  anlSteps('Rechtsklick auf „Umzugstermin finden“ → „+ To-Do danach“ und „Leuten Bescheid sagen“ eintippen.', 'Rechtsklick auf „Leuten Bescheid sagen“ → „+ To-Do parallel“ (oder Alt + Enter).', 'Die anderen eintippen, nach jedem Enter geht das nächste Feld auf.'))
  + '<p>Beim Eintippen steht unter dem Feld ein Schalter „Erst nach …“. Er ist an. Soll das neue To-Do sofort startklar sein, schalte ihn aus.</p>'
  + '<p>Mit einem bestehenden To-Do geht es durch Ziehen: unter „Umzugstermin finden“ ziehen und dabei ein Stück nach rechts rücken. Die Karte zeigt schon beim Ziehen die Linien. Kommt nach den Zweigen noch etwas, wartet es auch auf den neuen.</p>'
  + ANL_FIGS.verzweigung()),

 anlQ('Wie löse ich ein To-Do aus einer Kette?', anlFor(
  anlWay('Ziehen', 'Festhalten und nach links ziehen, bis die Vorschau unter der Kette steht und keine Linie mehr hat. Dann steht es für sich unter der Kette und hängt an nichts mehr.')
  + anlWay('Über die Einstellungen', ANL_SET_HANDY, '„Freischaltung und Abhängigkeit“ aufklappen und die Verbindung entfernen.', 'Fertig.'),
  anlWay('Ziehen', 'Nach links ziehen, bis die Vorschau unter der Kette steht und keine Linie mehr hat. Dann steht es für sich unter der Kette und hängt an nichts mehr.')
  + anlWay('Über die Einstellungen', 'Rechtsklick → Freischaltung und Abhängigkeit …', 'Die Verbindung entfernen, Fertig.'))),

 anlQ('Wie lasse ich ein To-Do auf eines aus einer anderen Karte warten?', anlFor(
  anlSteps(ANL_SET_HANDY, '„Freischaltung und Abhängigkeit“ aufklappen.', '„Erst freischalten nach …“ wählen und das To-Do aussuchen.', 'Fertig.'),
  anlSteps('Rechtsklick → Freischaltung und Abhängigkeit …', '„Erst freischalten nach …“ wählen und das To-Do aussuchen.', 'Fertig.'))
  + '<p>Das andere To-Do steht dann zur Erinnerung direkt darüber, in der Farbe seines Bereichs.</p>'),

 anlQ('Wie mache ich ein wartendes To-Do trotzdem startklar?', anlFor(
  anlSteps(ANL_SET_HANDY, '„Freischaltung und Abhängigkeit“ aufklappen.', 'Mit dem Auge einstellen, dass es startklar ist. Fertig.'),
  anlSteps('Rechtsklick → Freischaltung und Abhängigkeit …', 'Mit dem Auge einstellen, dass es startklar ist. Fertig.'))),

 anlQ('Wie stelle ich ein, dass ein To-Do erst ab einem Datum geht?', anlFor(
  anlSteps(ANL_SET_HANDY, '„Freischaltung und Abhängigkeit“ aufklappen.', '„Erst ab einem Datum freischalten“ einschalten, Tag und wenn nötig Uhrzeit wählen.', 'Fertig.'),
  anlSteps('Rechtsklick → Freischaltung und Abhängigkeit …', '„Erst ab einem Datum freischalten“ einschalten, Tag und wenn nötig Uhrzeit wählen.', 'Fertig.'))
  + '<p>Bis dahin ist es grau, lässt sich nicht abhaken und fehlt unter „Nur Startklares“. Was in der Kette danach kommt, wartet mit. „Getimt“ ist etwas anderes: Damit legst du fest, wann du dich darum kümmerst.</p>'),

 anlQ('Wie klappe ich eine Kette oder Liste auf und zu?', anlFor(
  anlSteps('Den kleinen grauen Pfeil direkt hinter dem Text antippen.'),
  anlSteps('Den kleinen Pfeil hinter dem Text anklicken. Oder mit der Tastatur: → auf, ← zu.'))))

 + anlGrp('Fragen: Bereiche',
 anlQ('Wie lege ich einen neuen Bereich an?', anlFor(
  anlSteps('Den offenen Bereich zuklappen (Tipp auf den Pfeil links im Kopf).', 'Unter den Leisten auf „+ Bereich“ tippen.', 'Namen und Farbe wählen.'),
  anlSteps('Unter den Leisten auf „+ Bereich“ klicken. Oder: Rechtsklick auf eine Leiste → Neuen Bereich erstellen …', 'Namen und Farbe wählen.'))),

 anlQ('Wie klappe ich einen Bereich auf und zu?', anlFor(
  anlSteps('Auf die Leiste tippen: Sie klappt auf.', 'Zum Zuklappen auf den Kopf oder den Pfeil links tippen.')
  + '<p>Es ist immer nur ein Bereich offen. Öffnest du einen anderen, schließt der erste.</p>',
  anlSteps('Auf die Leiste klicken: Sie klappt auf.', 'Zum Zuklappen auf den Kopf oder den Pfeil links klicken.')
  + '<p>Mehrere Bereiche können gleichzeitig offen sein.</p>')),

 anlQ('Wie benenne ich einen Bereich um?', anlFor(
  anlSteps('Den Namen im Kopf (oder auf der Leiste) doppelt antippen.', 'Neuen Namen eintippen.', 'Daneben tippen. Das speichert.'),
  anlSteps('Doppelt auf den Namen klicken, dazu kommen rechts die Einstellungen herein. Oder: Rechtsklick auf den Kopf → Umbenennen.', 'Neuen Namen eintippen, Enter.'))),

 anlQ('Wie ändere ich die Farbe eines Bereichs?', anlFor(
  anlSteps('Den Namen des Bereichs doppelt antippen.', 'Auf die Farbpalette links neben dem Namen tippen.', 'Eine Farbe wählen, dann daneben tippen. Das speichert.'),
  anlSteps('Doppelt auf den Namen klicken. Oder: Rechtsklick auf den Kopf oder die Leiste → Umbenennen.', 'Auf die Farbpalette links neben dem Namen klicken.', 'Eine Farbe wählen, dann Enter.'))
  + '<p>Es gibt kräftige, blasse, bunte und pastellige Farben, dazu Sand- und Erdtöne. Blasse Farben sind ruhiger fürs Auge.</p>'),

 anlQ('Wie gebe ich einem Bereich eine Beschreibung?', anlFor(
  anlSteps('Den Namen doppelt antippen, dann ⋯.', 'Ins Feld „Beschreibung“ schreiben, Fertig.'),
  anlSteps('Doppelt auf den Namen klicken, die Einstellungen kommen rechts herein.', 'Ins Feld „Beschreibung“ schreiben, Fertig.'))),

 anlQ('Wie ändere ich die Reihenfolge der Bereiche?', anlFor(
  anlWay('Ziehen', 'Eine Leiste festhalten, bis sie sich anhebt.', 'Nach oben oder unten ziehen, loslassen.')
  + anlWay('Über die Einstellungen', 'Namen doppelt antippen, dann ⋯.', 'Oben die Position wählen, Fertig.'),
  anlWay('Ziehen', 'Eine Leiste mit gedrückter Maustaste nach oben oder unten ziehen.')
  + anlWay('Über die Einstellungen', 'Doppelt auf den Namen klicken.', 'Rechts oben die Position wählen, Fertig.'))),

 anlQ('Wie kopiere oder lösche ich einen Bereich?', anlFor(
  anlWay('Kopieren', 'Namen doppelt antippen, dann ⋯.', '„Bereich duplizieren“ aufklappen und wählen: mit allen To-Dos oder ohne.')
  + anlWay('Löschen', 'Namen doppelt antippen, dann den Papierkorb. Oder in den Einstellungen ganz unten „Bereich löschen“.', 'Wählen: mit allen To-Dos löschen oder die To-Dos ohne Bereich behalten.'),
  anlWay('Kopieren', 'Rechtsklick auf den Kopf → Bereich duplizieren …', 'Wählen: mit allen To-Dos oder ohne.')
  + anlWay('Löschen', 'Rechtsklick auf den Kopf → Bereich löschen …', 'Wählen: mit allen To-Dos löschen oder die To-Dos ohne Bereich behalten.'))))

 + anlGrp('Fragen: Kategorien',
 anlQ('Wie wechsle ich zwischen den Kategorien?', anlFor(
  anlSteps('Seitlich wischen.', 'Oder die Pfeile ‹ › neben der Eingabezeile antippen.', 'Einen Pfeil lange drücken zeigt alle Kategorien zur Auswahl.')
  + ANL_FIGS.wischen(),
  anlSteps('Die Spalten stehen nebeneinander. Gibt es mehr, als hineinpassen, erscheint am linken oder rechten Rand ein Pfeil.', 'Pfeil anklicken, oder seitlich scrollen.', 'Den Pfeil lange gedrückt halten zeigt alle Kategorien zur Auswahl.'))),

 anlQ('Wie lege ich eine neue Kategorie an?', anlFor(
  anlWay('Hinter der letzten Spalte', 'Ganz nach rechts wischen.', 'Auf „+ Neue Kategorie“ tippen, Namen und Symbol wählen.')
  + anlWay('Über die Pfeile', 'Einen Pfeil ‹ › neben der Eingabezeile lange drücken.', 'Unten „+ Kategorie“ wählen.'),
  anlSteps('Rechtsklick auf einen Spaltenkopf → Neue Kategorie erstellen …', 'Namen und Symbol wählen. Die neue Spalte kommt direkt dahinter.'))),

 anlQ('Wie benenne ich eine Kategorie um?', anlFor(
  anlSteps('Den Spaltenkopf doppelt antippen.', 'Neuen Namen eintippen, links davon das Symbol wählen, daneben tippen.'),
  anlSteps('Doppelt auf den Spaltenkopf klicken. Oder: Rechtsklick → Umbenennen.', 'Neuen Namen eintippen, links davon das Symbol wählen, Enter.'))),

 anlQ('Wie ändere ich Symbol oder Beschreibung einer Kategorie?', anlFor(
  anlSteps('Den Spaltenkopf doppelt antippen.', 'Für das Symbol auf den Knopf links neben dem Namen tippen.', 'Für die Beschreibung auf ⋯ tippen, sie steht unter dem Namen.'),
  anlSteps('Doppelt auf den Spaltenkopf klicken, die Einstellungen kommen rechts herein.', 'Für das Symbol auf den Knopf links neben dem Namen klicken. Die Beschreibung steht darunter.', 'Fertig.'))),

 anlQ('Wie ändere ich die Reihenfolge der Kategorien oder verschiebe eine in einen anderen Bereich?', anlFor(
  anlWay('Ziehen', 'Eine Spalte am Kopf festhalten.', 'Zur Seite ziehen, loslassen.')
  + anlWay('Über die Einstellungen', 'Spaltenkopf doppelt antippen, dann ⋯.', 'Oben Bereich und Position wählen, Fertig.'),
  anlWay('Ziehen', 'Den Spaltenkopf (am Griff links) mit gedrückter Maustaste zur Seite ziehen.')
  + anlWay('Über die Einstellungen', 'Doppelt auf den Spaltenkopf klicken.', 'Rechts Bereich und Position wählen, Fertig.'))
  + '<p>Die Sammlung gehört fest zu ihrem Bereich.</p>'),

 anlQ('Wie kopiere oder lösche ich eine Kategorie?', anlFor(
  anlSteps('Spaltenkopf doppelt antippen.', 'Zum Löschen den Papierkorb antippen. Zum Kopieren ⋯ und dann „Kategorie duplizieren“.'),
  anlSteps('Doppelt auf den Spaltenkopf klicken oder Rechtsklick darauf.', '„Kategorie duplizieren“ oder „Kategorie löschen“ wählen.'))),

 anlQ('Wie blende ich die Sammlung aus oder wieder ein?', anlFor(
  anlSteps('Den Namen des Bereichs doppelt antippen, dann ⋯.', '„Sammlung ausblenden“ oder „Sammlung einblenden“ antippen.'),
  anlSteps('Rechtsklick auf den Bereichskopf.', '„Sammlung ausblenden“ oder „Sammlung einblenden“ wählen.'))
  + `<p>Ausgeblendet sammelt sie weiter alles, was du woanders einträgst. Zum Nachsehen einen Pfeil ‹ › lange drücken und die Sammlung wählen. ${anlDev('Desktop')}Die Pfeile gibt es dort nur, wenn nicht alle Spalten nebeneinander passen. Sonst blendest du die Sammlung kurz ein.</p>`),

 anlQ('Wie sammle ich Infos zum Nachschlagen?', `<p>Mit der <b>Bibliothek</b>. Du schaltest sie für eine ganze Kategorie oder für eine einzelne Themenkarte ein. Was darin liegt, hat kein Kästchen und kommt nicht in den Tagesplan. Nur Listen behalten ihre Kästchen: Ihre Punkte kannst du weiter abhaken oder anhaken. Du erkennst sie am Buchrücken links mit dem kleinen Bücherstapel.</p>` + anlFor(
  anlWay('Kategorie', 'Spaltenkopf doppelt antippen, dann ⋯.', 'Ganz oben auf „Kategorie: To-Do“ und „Bibliothek“ wählen, Fertig.')
  + anlWay('Themenkarte', 'Den Kopf der Karte antippen, dann unten ⋯.', 'Ganz oben auf „Themenkarte“, darunter „Bibliothek“ einschalten, Fertig.'),
  anlWay('Kategorie', 'Doppelt auf den Spaltenkopf klicken.', 'Rechts ganz oben auf „Kategorie: To-Do“ und „Bibliothek“ wählen, Fertig.')
  + anlWay('Themenkarte', 'Den Kopf der Karte doppelt anklicken.', 'Rechts ganz oben auf „Themenkarte“, darunter „Bibliothek“ einschalten, Fertig.'))
  + '<p>Bei einer neuen Kategorie wählst du die Art gleich beim Anlegen, an derselben Stelle. Zurückgestellt werden daraus wieder To-Dos. Die Sammlung kann keine Bibliothek sein.</p>'),

 anlQ('Wie sortiere ich eine Bibliothek alphabetisch?', anlFor(
  anlWay('Kategorie', 'Spaltenkopf doppelt antippen, dann ⋯.', 'Unter „Sortierung“ „A–Z“ oder „Z–A“ wählen, Fertig.')
  + anlWay('Themenkarte oder Liste', 'Den Kopf der Karte oder den Text der Liste antippen, dann unten ⋯.', 'Unter „Sortierung“ „A–Z“ oder „Z–A“ wählen, Fertig.'),
  anlWay('Kategorie', 'Rechtsklick auf den Spaltenkopf → Einstellungen …', 'Unter „Sortierung“ „A–Z“ oder „Z–A“ wählen, Fertig.')
  + anlWay('Themenkarte oder Liste', 'Den Kopf der Karte oder den Text der Liste doppelt anklicken.', 'Rechts unter „Sortierung“ „A–Z“ oder „Z–A“ wählen, Fertig.'))
  + '<p>Neues sortiert sich von selbst ein. Zwischenüberschriften bleiben stehen, sortiert wird darunter. Wichtige Karten stehen weiter ganz oben. Mit „Von Hand“ gilt wieder deine eigene Reihenfolge.</p>'),

 anlQ('Wie räume ich Erledigtes weg?', anlSteps('Unten in der Spalte „Erledigt“ aufklappen.', 'Ganz unten darin „Erledigt leeren“ wählen und bestätigen.')
  + '<p>Das löscht alles Erledigte dieser einen Spalte. Andere Spalten bleiben, wie sie sind.</p>'))

 + anlGrp('Fragen: Tagesplan',
 anlQ('Wie übertrage ich To-Dos in die Tagesplanung?', anlFor(
  anlSteps('In der Übersicht den Bereich öffnen.', 'Im Bereichskopf den Schalter „Planen“ einschalten.', 'Hinter jedem To-Do erscheint ein Planungsschalter. Antippen, und es steht im Tagesplan.', 'Oben auf „Tagesplan“ tippen, um ihn zu sehen.'),
  anlSteps('Rechts im Bereichskopf den Schalter „Planungsmodus“ einschalten (oder Taste P).', 'Hinter jedem To-Do erscheint ein Planungsschalter. Anklicken, und es steht im Tagesplan.', 'Oben auf „Tagesplan“ klicken, um ihn zu sehen.')
  + '<p>Ohne Planungsmodus: Rechtsklick auf das To-Do → Für heute. Oder To-Do ansteuern und T drücken.</p>')
  + ANL_FIGS.planen()
  + `<ul>
   <li><b>Ganze Themen:</b> Der Planungsschalter am Kopf einer Themenkarte nimmt alle ihre offenen To-Dos mit. Steht nichts Offenes darauf, erscheint sie nicht im Tagesplan. Im Tagesplan stehen die startklaren zusammen auf einer Karte, was noch wartet, klappt der kleine Pfeil auf. Der Play-Knopf rechts nimmt die ganze Karte in den Fokus.</li>
   <li><b>Einzelne To-Dos einer Karte:</b> Was in der Übersicht zusammen auf einer Karte steht, steht am selben Tag auch im Tagesplan zusammen, egal wie viele To-Dos davon du geplant hast.</li>
   <li><b>Ketten kommen mit:</b> Planst du ein To-Do, das noch auf etwas wartet, kommt das davor mit.</li>
  </ul>`),

 anlQ('Wie nehme ich etwas wieder aus dem Tagesplan?', anlFor(
  anlSteps('Den Planungsschalter des To-Dos ausschalten. Im Tagesplan selbst steht er immer da, auch ohne „Planen“.'),
  anlSteps('Den Planungsschalter ausschalten. Oder: Rechtsklick → Aus dem Tagesplan nehmen.'))
  + '<p>Gelöscht wird dabei nichts. Das To-Do bleibt in der Übersicht.</p>'),

 anlQ('Wie trage ich etwas direkt für heute ein?', anlFor(
  anlSteps('Oben auf „Tagesplan“ tippen.', 'Unten in die Eingabezeile („für heute“) schreiben, Haken.', 'Die App fragt, zu welchem Bereich es gehört.'),
  anlSteps('Oben auf „Tagesplan“ klicken.', 'Ins Eingabefeld im Tagesplan schreiben, Enter.', 'Die App fragt, zu welchem Bereich es gehört.'))),

 anlQ('Wie ändere ich die Reihenfolge im Tagesplan?', anlFor(
  anlSteps('Eine Karte festhalten, bis sie sich anhebt.', 'Hoch oder runter ziehen, loslassen.'),
  anlSteps('Eine Karte mit gedrückter Maustaste hoch oder runter ziehen.'))
  + '<p>Wer Zahlen mag: ⋯ im Kopf des Tagesplans → Positionsnummerierung.</p>'),

 anlQ('Wie plane ich für morgen oder mehrere Tage?', anlFor(
  anlSteps('Im Tagesplan auf ⋯ im Kopf tippen.', '„Planungszeitraum“ wählen: heute und morgen, mehrere Tage oder eine Woche.', 'Jetzt klappt der Planungsschalter beim Antippen zu einem Schalter pro Tag auf. Den Tag antippen.', 'Im Tagesplan wechselst du den Tag durch Wischen oder mit den Pfeilen ‹ › neben der Eingabezeile. Einen Pfeil lange drücken zeigt alle Tage zur Auswahl.'),
  anlSteps('Im Tagesplan auf ⋯ im Kopf klicken.', '„Planungszeitraum“ wählen.', 'Jetzt klappt der Planungsschalter beim Anklicken zu einem Schalter pro Tag auf. Den Tag anklicken.'))
  + '<p>Jeder Tag hat dann eine eigene Spalte im Tagesplan. Karten kannst du zwischen den Tagen ziehen. An jedem Tag kannst du die Reihenfolge ändern, auch mit den blassen Karten kommender Wiederholungen.</p>'
  + '<p><b>Wiederkehrendes einmal verschieben:</b> Zieh die Karte auf einen anderen Tag. Oder tippe bei eingeschaltetem Planungsmodus auf ihren Tagesschalter, schalte den einen Tag aus und einen anderen an. Das gilt nur für dieses eine Mal, danach kommt sie wieder wie eingestellt. An einem ausgeschalteten Tag steht sie nicht mehr im Tagesplan. Gleich danach holst du sie mit „Rückgängig“ zurück, später über den Planungsschalter des To-Dos, solange es offen ist.</p>'),

 anlQ('Wie teile ich einen Tag in Abschnitte, zum Beispiel Morgens, Mittag, Abend?', `<ul>
   <li><b>Einzeln:</b> im Tagesplan einen Eintrag mit drei Bindestrichen beginnen, zum Beispiel „---Nachmittag“. Er wird kein To-Do, sondern eine Zwischenüberschrift für diesen Tag. Ziehen geht wie bei den Karten, doppelt antippen öffnet das Bearbeiten: Dort änderst du den Text oder löschst sie mit dem Mülleimer.</li>
   <li><b>Als Set:</b> im Tagesplan ⋯ im Kopf → „Abschnittssets“. Dort legst du Sets an, eine Zeile pro Abschnitt, schaltest sie an oder aus und wählst die Wochentage, an denen sie gelten. Die Abschnitte stehen dann oben in jedem dieser Tage, die To-Dos ziehst du hinein. Schaltest du für einen Wochentag ein zweites Set an, fragt die App, ob du die beiden kombinieren willst.</li>
   <li><b>Wiederholte To-Dos:</b> Ziehst du zum Beispiel „Mittagessen“ unter „Mittag“, steht es an den folgenden Tagen mit demselben Set auch dort. Das gilt heute und auch an einem kommenden Tag, wenn es dort zum ersten Mal einsortiert wird. Ist es schon einsortiert, gilt Verschieben an einem kommenden Tag nur für diesen Tag.</li>
   <li><b>Falsch einsortiert?</b> In den Einstellungen des To-Dos „Wiederkehren einstellen“ aufklappen und unter „Abschnitt im Tagesplan“ den richtigen wählen. Das gilt für heute und alle folgenden Tage, auch wenn du es an einzelnen Tagen verschoben hattest.</li>
   <li><b>Pausenbalken:</b> einen Eintrag mit „Pause:“ beginnen, zum Beispiel „Pause: Mittagessen“ (ohne Text bleibt er leer). Das geht auch als Zeile in einem Set. Einmal antippen öffnet die Pause mit einem Timer: Zieh auf der Uhr die Zeit auf, nach dem Loslassen läuft er. Das Uhrsymbol oben blendet den Timer aus und wieder ein. Doppelt antippen ändert Text und Farbe; die Farbe gilt für alle Pausenbalken.</li>
  </ul><p>Abschnitte gehören zu ihrem Tag. Ist der Tag vorbei, verschwinden sie, die Sets bleiben.</p>`),

 anlQ('Was passiert mit dem, was ich nicht geschafft habe?', '<p>Das stellst du ein: im Tagesplan ⋯ im Kopf → „Liste leeren“. Dort wählst du, wann der vergangene Tag aufgeräumt wird (zum Beispiel jeden Morgen um 4 Uhr) und ob nicht Erledigtes auf den nächsten Tag wandert. Gelöscht wird dabei nichts, die To-Dos bleiben in der Übersicht.</p>'))

 + anlGrp('Fragen: Ansicht und Darstellung',
 anlQ('Wie sehe ich nur, was ich jetzt anfangen kann?', anlFor(
  anlSteps('Im Bereichskopf rechts auf das Trichter-Symbol tippen.', '„Nur Startklares“ wählen.'),
  anlSteps('Mittig im Bereichskopf „Nur Startklares“ anklicken (oder Taste S).'))
  + '<p>Zurück mit „Alles“. Der kleine Pfeil mit der Zahl an einem To-Do klappt auf, was dahinter noch wartet.</p>'),

 anlQ('Wie stelle ich hell oder dunkel ein?', anlSteps('Menü ⋯ oben rechts → Darstellung.', 'Hell, Dunkel oder Automatisch (wie dein Gerät) wählen.')),

 anlQ('Wie schalte ich die Bewegungen aus?', anlSteps('Menü ⋯ oben rechts → Darstellung → „Sanfte Animationen“ ausschalten.') + '<p>Aus ist ruhiger. Die Bilder in dieser Anleitung stehen dann still.</p>'),

 anlQ('Was sind Mouseover-Linien?', `<p>${anlDev('Desktop')}Gestrichelte Linien mit „+“, die erscheinen, wenn du mit der Maus zwischen To-Dos, Karten oder Spalten fährst. Ein Klick darauf fügt dort etwas ein. Am Anfang sind sie aus, das ist ruhiger.</p>`
  + anlSteps('Menü ⋯ oben rechts → Darstellung → „Mouseover-Linien“ einschalten.')
  + '<p>Auch ohne sie: Ein Klick auf den Text eines To-Dos zeigt „+ To-Do davor“, „danach“ und „parallel“.</p>'),

 anlQ('Wie ändere ich den Namen der ganzen Liste?', anlFor(
  anlSteps('Alle Bereiche zuklappen.', 'Oben auf den Namen („Meine Power-Liste“) tippen und ändern.'),
  anlSteps('Links in der dunklen Leiste auf den Namen klicken und ändern, Enter.'))))

 + anlGrp('Fragen: Daten, Geräte und App',
 anlQ('Wie sichere ich meine Liste?', anlSteps('Menü ⋯ oben rechts → Datensicherung.', '„Sicherung als Datei“ aufklappen und „Sicherung speichern“ wählen: Die Liste wird als Datei gespeichert.', 'Zum Wiederherstellen (auch auf einem anderen Gerät) dort „Sicherung laden“ und die Datei wählen.')
  + '<p>Mach das ab und zu, denn ohne Synchronisation liegt die Liste nur in diesem Browser.</p>'),

 anlQ('Wie hole ich etwas Gelöschtes zurück?', anlSteps('Menü ⋯ oben rechts → Datensicherung → „Früheren Stand zurückholen“.', 'Einen Tag antippen, an dem noch alles da war.', 'Ankreuzen, was zurück soll, und „Zurückholen“ tippen. Alles andere in deiner Liste bleibt, wie es ist.')
  + '<p>Die Tage kommen aus deinem Repo, also nur mit Synchronisation. Ohne sie hebt die App auf dem Gerät eine Kopie auf, bevor fünf oder mehr To-Dos auf einmal verschwinden.</p>'),

 anlQ('Wie nutze ich die Liste auf mehreren Geräten?', anlSteps('Menü ⋯ oben rechts → Synchronisation → „Geräte synchronisieren“.', 'Der Anleitung dort folgen. Die Liste wird verschlüsselt über ein privates GitHub-Repository abgeglichen.', 'Auf dem zweiten Gerät genauso einrichten.')
  + '<p>Neues kommt von selbst, meist in ein bis zwei Minuten. Schneller geht es, wenn du ganz oben die Liste nach unten ziehst (am Computer: ganz oben weiter nach oben scrollen). Die Wolke oben zeigt, ob alles abgeglichen ist. Die Synchronisation ist freiwillig.</p>'),

 anlQ('Wie teile ich eine Kategorie oder Themenkarte mit einer anderen Person?', anlSteps('Menü ⋯ oben rechts → Synchronisation → „Mit anderen teilen“ → „Person verbinden“. „So richtet ihr das ein“ erklärt, was ihr dafür braucht.', 'Doppeltipp auf den Kopf der Kategorie oder Themenkarte, unter „Einstellungen“ den Reiter „Teilen mit“ öffnen, die Person wählen und „Fertig“.', 'Die andere Person findet sie unter Synchronisation → „Mit anderen teilen“ → dein Name → „Neu für dich“ und wählt, wohin sie bei ihr kommt.')
  + '<p>Zwei Herzen im Kopf zeigen, was geteilt ist. Ein Tipp darauf zeigt, mit wem. Was du hineinziehst, ist automatisch geteilt. Ziehst du etwas heraus, fragt die App, ob es dort bleiben soll. Tagesplan und Markierungen bleiben immer bei dir.</p>'
  + '<p>Eine geteilte Themenkarte legt jede Person hin, wo sie will, auch ins Backlog. Eine Karte in einer geteilten Kategorie ist schon mit geteilt und lässt sich nicht noch einmal einzeln teilen.</p>'),

 anlQ('Wie installiere ich die Power-Liste als App?', anlFor(
  anlSteps('iPhone: in Safari auf den Teilen-Knopf tippen → „Zum Home-Bildschirm“.', 'Android: im Browser-Menü „App installieren“ oder „Zum Startbildschirm hinzufügen“.'),
  anlSteps('In Chrome oder Edge auf das Installieren-Symbol rechts in der Adresszeile klicken (oder im Browser-Menü „App installieren“).'))
  + '<p>Dann hat die Power-Liste ein eigenes Symbol und läuft auch ohne Internet.</p>'),

 anlQ('Wie trage ich mit einem Tipp direkt in einen Bereich ein?', anlFor(
  anlSteps('Android: das App-Symbol lange drücken und einen Bereich antippen. Die Eingabe für seine Sammlung öffnet sich gleich.', 'iPhone: Menü ⋯ oben rechts → Kurzbefehle. Dort den Link eines Bereichs kopieren. Er öffnet die Eingabe in Safari.'),
  anlSteps('Menü ⋯ oben rechts → Kurzbefehle.', 'Den Link eines Bereichs kopieren und als Lesezeichen ablegen. Er öffnet gleich die Eingabe für seine Sammlung.'))),

 anlQ('Welche Tastenkürzel gibt es?', `<p>${anlDev('Desktop')}Menü ⋯ oben rechts → Kurzbefehle, oder einfach die Taste ? drücken. Dort stehen alle auf einen Blick.</p>`),

 anlQ('Was passiert mit meinen Daten?', '<p>Alles bleibt auf deinem Gerät, ohne Konto und ohne Tracking. Mehr dazu im Menü ⋯ oben rechts → Über diese App.</p>'));
}

// Suche: blendet Abschnitte aus, die das Gesuchte nicht enthalten (Groß- und Kleinschreibung egal),
// klappt bei wenigen Treffern die passenden auf und blendet leere Gruppen aus.
function filterAnleitung(box, query) {
 const words = query.toLowerCase().split(/\s+/).filter(Boolean);
 const sections = [...box.querySelectorAll('.anl-sec')];
 const hits = sections.filter(sec => {
  const text = sec.textContent.toLowerCase();
  const hit = words.every(w => text.includes(w));
  sec.hidden = !hit;
  return hit;
 });
 box.querySelectorAll('.anl-group').forEach(g => { g.hidden = ![...g.querySelectorAll('.anl-sec')].some(s => !s.hidden); });
 box.querySelector('.anl-none').hidden = hits.length > 0;
 if (words.length && hits.length <= 3) hits.forEach(sec => { sec.open = true; });
}

// Animationen eines Beispielbilds von vorn abspielen
function playAnlDemo(demo) {
 demo.classList.remove('play');
 void demo.offsetWidth;  // neu berechnen, sonst startet die Animation nicht neu
 demo.classList.add('play');
}
async function anleitungDialog() {
 const pending = modal(anleitungHtml());
 const box = $('#modal .box');
 const all = box.querySelector('.anl-all');
 const sections = [...box.querySelectorAll('.anl-sec')];
 const search = box.querySelector('.anl-search');
 search.addEventListener('input', () => filterAnleitung(box, search.value));
 // Beim Aufklappen spielen die Bilder dieses Abschnitts einmal ab
 sections.forEach(sec => sec.addEventListener('toggle', () => {
  if (sec.open) sec.querySelectorAll('.anl-demo.anim').forEach(playAnlDemo);
  const allOpen = sections.filter(s => !s.hidden).every(s => s.open);
  all.textContent = allOpen ? 'Alle zuklappen' : 'Alle aufklappen';
  all.setAttribute('aria-pressed', allOpen);
 }));
 box.addEventListener('click', event => {
  const replay = event.target.closest('.anl-replay');
  if (replay) { playAnlDemo(replay.closest('.anl-fig').querySelector('.anl-demo')); return; }
  if (event.target.closest('.anl-all')) {
   const shown = sections.filter(s => !s.hidden);
   const open = !shown.every(s => s.open);
   shown.forEach(s => { s.open = open; });
  }
 });
 await pending;
}
