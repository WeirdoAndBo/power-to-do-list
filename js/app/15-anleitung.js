// Meine Power-Liste, Teil 15: Bedienungsanleitung (Menü ⋯ → Bedienungsanleitung).
// Alle Teile teilen sich einen Namensraum; die Reihenfolge steht in index.html (siehe DEVELOPING.md).
/* ---------- Bedienungsanleitung ----------
   Ein Overlay mit aufklappbaren Abschnitten (<details>). Zugeklappt ist es eine Übersicht über alles, vom
   Allgemeinen (Idee, Aufbau) zum Besonderen (Ziehen, Menü). Die Beispielbilder sind kleine Nachbauten aus HTML
   und CSS (Klassen anl-… und ad-… in css/app.css), keine Bilddateien: Sie folgen Hell und Dunkel, gehen offline
   und machen die App kaum größer. Eine Animation läuft einmal, wenn ihr Abschnitt aufgeht, und mit
   „Nochmal zeigen“ wieder. Ohne Animationen (Menü ⋯ → Sanfte Animationen aus) steht das Bild still im Endzustand.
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
  + `<div class="ad-bar open">⌄ Arbeit ${adNum(2)}<small>Filter · Planen</small></div>`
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

 // Planen: Heute-Schalter an, To-Do steht im Tagesplan
 planen: () => anlFig('ad-planen',
  `<div class="ad-split"><div class="ad-pane"><div class="ad-cap">Übersicht · Planen an</div>`
  + adCol('Verwaltung', adCard(adRow('Steuer abgeben', '', '<i class="ad-sw"></i>')) + adCard(adRow('Müller anrufen', '', `<i class="ad-sw p1">${AD_TAP}</i>`)))
  + `</div><div class="ad-pane"><div class="ad-cap">Tagesplan</div><div class="ad-dayh">${new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</div>`
  + `<div class="ad-plan"><div class="ad-empty p0">Noch nichts geplant</div>${adCard(adRow('Müller anrufen', '', '<i class="ad-sw on"></i>'), 'ad-pl p2')}</div></div></div>`,
  'Mit „Planen“ hat jedes To-Do einen Heute-Schalter. Einschalten, und es steht im Tagesplan.'),

 // Schnelleingabe am Handy
 eingabe: () => anlFig('ad-eingabe',
  adCol('Verwaltung', adCard(adRow('Steuererklärung abgeben')) + adCard(adRow('Brief an Vermieter'), 'h1'))
  + `<div class="ad-q"><b class="ad-qplus">+</b><span class="ad-qin"><i class="h0">in „Verwaltung“</i><i class="h2">Brief an Vermieter</i></span><b class="ad-qok">✓${AD_TAP}</b></div>`,
  'Handy: Unten tippen, mit dem Haken eintragen. Es landet in der Kategorie, die gerade zu sehen ist.'),

 // Bearbeitungsmodus nach einem Tipp auf den Text
 bearbeiten: () => anlFig('ad-bearb',
  adCol('Verwaltung', adCard(
   `<div class="ad-ins e1"><b>+</b>To-Do davor</div>`
   + `<div class="ad-row e0">${adCk()}<span class="ad-fld">Steuererklärung abgeben${AD_TAP}</span><i class="ad-dots">⋯</i><i class="ad-bin">${AD_BIN}</i></div>`
   + `<div class="ad-ins e1"><b>+</b>To-Do danach</div><div class="ad-ins e1 par"><b>+</b>To-Do parallel</div>`)),
  'Ein Tipp auf den Text: Jetzt kannst du ihn ändern, mit ⋯ einstellen, löschen oder ein To-Do davor, danach oder parallel anlegen.'),

 // Ziehen: Karte anheben und an eine andere Stelle legen
 ziehen: () => anlFig('ad-ziehen',
  adCol('Akquise', adCard(adRow('Newsletter-Ideen sammeln')) + adCard(adRow('Website-Text prüfen'), 'g2') + adCard(`<div class="ad-row">${adCk()}<span>Müller anrufen</span>${AD_TAP}</div>`, 'g3')),
  'Festhalten (am Handy kurz warten), ziehen, loslassen. Die anderen Karten rücken zur Seite.')
};

// Ein Abschnitt: Nummer, Titel, ein Satz als Übersicht, aufgeklappt der Text
let anlCount = 0;
function anlSec(title, teaser, body) {
 anlCount++;
 return `<details class="anl-sec"><summary><span class="anl-n" aria-hidden="true">${anlCount}</span>`
  + `<span class="anl-st"><b>${title}</b><small>${teaser}</small></span></summary><div class="anl-body">${body}</div></details>`;
}
const anlGrp = label => `<div class="anl-grp">${label}</div>`;
const anlDev = what => `<span class="anl-dev">${what}</span>`;

function anleitungHtml() {
 anlCount = 0;
 return `<h2>Bedienungsanleitung</h2>`
 + `<p class="anl-lead">Tippe auf ein Thema, um mehr zu lesen. Oben steht das Prinzip, weiter unten kommen die Einzelheiten.</p>`
 + `<div class="anl-tools"><button type="button" class="anl-all" aria-pressed="false">Alle aufklappen</button></div>`

 + anlGrp('Grundlagen')
 + anlSec('Worum es geht', 'Große Vorhaben in kleine Schritte zerlegen und nur sehen, was gerade machbar ist.', `
  <p>Die Power-Liste ist eine ruhige To-Do-Liste. Sie hilft dir, große Vorhaben in kleine Schritte zu teilen, die Schritte in eine Reihenfolge zu bringen und dann nur das zu sehen, was du <b>jetzt</b> anfangen kannst.</p>
  <ul>
   <li><b>Sortieren:</b> Alles hat seinen Ort, vom großen Lebensbereich bis zum einzelnen To-Do.</li>
   <li><b>Reihenfolge:</b> Was erst später geht, wartet ausgegraut, bis das davor erledigt ist.</li>
   <li><b>Planen:</b> Aus allem suchst du dir aus, was heute (oder an den nächsten Tagen) dran ist.</li>
  </ul>
  <p>Alles bleibt auf deinem Gerät, ohne Konto und ohne Tracking. Die App läuft auch ohne Internet.</p>`)

 + anlSec('Aufbau auf einen Blick', 'Zwei Ansichten oben. Bereiche, Kategorien, Karten und To-Dos ineinander.', `
  <p>Oben wechselst du zwischen zwei Ansichten:</p>
  <ul>
   <li><b>Übersicht:</b> Hier liegt alles, ordentlich einsortiert. Der Ort zum Sammeln und Ordnen.</li>
   <li><b>Tagesplan:</b> Nur das, was du dir für heute (oder die nächsten Tage) vorgenommen hast.</li>
  </ul>
  <p>Die Übersicht ist wie ein Schrank mit Schubladen gebaut, vom Großen zum Kleinen:</p>
  ${ANL_FIGS.aufbau()}
  <ol class="anl-legend">
   <li>${adNum(1)}<span><b>Ansicht:</b> Übersicht oder Tagesplan.</span></li>
   <li>${adNum(2)}<span><b>Bereich:</b> ein großer Teil deines Lebens, zum Beispiel Arbeit oder Privat. Jeder hat eine Farbe.</span></li>
   <li>${adNum(3)}<span><b>Kategorie:</b> eine Spalte innerhalb eines Bereichs, zum Beispiel Verwaltung.</span></li>
   <li>${adNum(4)}<span><b>Karte:</b> ein Thema mit einem oder mehreren To-Dos.</span></li>
   <li>${adNum(5)}<span><b>To-Do:</b> ein einzelner Schritt mit einem Kreis zum Abhaken.</span></li>
   <li>${adNum(6)}<span><b>Menü ⋯:</b> Einstellungen, Sicherung, Darstellung und diese Anleitung.</span></li>
  </ol>
  <p>Neue Einträge legst du unten an: ${anlDev('Handy')}in der Eingabezeile am unteren Rand, ${anlDev('Desktop')}im Feld „+ Neues To-Do“ am Ende jeder Spalte oder mit dem runden „+“ unten rechts.</p>`)

 + anlGrp('Der Aufbau im Einzelnen')
 + anlSec('Bereiche', 'Die großen Leisten in Farbe. Auf- und zuklappen, umbenennen, umsortieren.', `
  <p>Bereiche liegen untereinander wie Schubladen. Ein Tipp auf die Leiste klappt einen Bereich auf, ein Tipp auf seinen Kopf wieder zu. ${anlDev('Handy')}Es ist immer nur ein Bereich offen. ${anlDev('Desktop')}Mehrere können gleichzeitig offen sein.</p>
  ${ANL_FIGS.bereiche()}
  <ul>
   <li><b>Neuer Bereich:</b> „+ Bereich“ unter den Leisten.</li>
   <li><b>Bearbeiten:</b> Den Namen doppelt antippen. Dann kannst du ihn umbenennen, mit ⋯ Farbe, Beschreibung und Position ändern, den Bereich duplizieren oder löschen.</li>
   <li><b>Farbe:</b> Es gibt kräftige, blasse, bunte und pastellige Farben. Blasse Farben sind ruhiger fürs Auge.</li>
   <li><b>Reihenfolge:</b> Eine Leiste festhalten und nach oben oder unten ziehen.</li>
  </ul>`)

 + anlSec('Kategorien und Spalten', 'Spalten in einem Bereich, die Sammlung und die Abschnitte unten in jeder Spalte.', `
  <p>In einem offenen Bereich stehen seine Kategorien als Spalten nebeneinander. ${anlDev('Desktop')}Du siehst mehrere Spalten auf einmal. Am linken und rechten Rand erscheint ein Pfeil, wenn es weitergeht. ${anlDev('Handy')}Eine Spalte füllt den Bildschirm:</p>
  ${ANL_FIGS.wischen()}
  <ul>
   <li><b>Wechseln:</b> Seitlich wischen oder die Pfeile ‹ › neben der Eingabezeile antippen. Einen Pfeil lange drücken zeigt alle Kategorien zur Auswahl.</li>
   <li><b>Sammlung:</b> Die erste Spalte jedes Bereichs. Hier notierst du schnell etwas, ohne zu überlegen, wohin es gehört. Einsortieren kannst du später.</li>
   <li><b>Bearbeiten:</b> Den Spaltenkopf doppelt antippen. Dann Name, Symbol, Beschreibung und Position ändern, duplizieren, eine neue Kategorie anlegen oder löschen.</li>
   <li><b>Reihenfolge:</b> Eine Spalte am Kopf festhalten und zur Seite ziehen.</li>
  </ul>
  <h3>Die Abschnitte unten in jeder Spalte</h3>
  <p>Unter den Karten stehen kleine aufklappbare Abschnitte. So bleibt oben nur, was zeitnah dran ist.</p>
  <ul>
   <li><b>Regelmäßig:</b> To-Dos, die wiederkehren (täglich, jeden 2. oder 3. Tag oder an bestimmten Wochentagen).</li>
   <li><b>Getimt:</b> To-Dos mit einem festen Datum.</li>
   <li><b>Backlog:</b> Was irgendwann mal dran ist, dich aber jetzt nicht ablenken soll.</li>
   <li><b>Erledigt:</b> Alles Abgehakte. Ganz unten darin räumt „Erledigt leeren“ die Spalte auf.</li>
  </ul>`)

 + anlSec('Arten von Einträgen', 'Einzel-To-Do, Liste und Themenkarte.', `
  ${ANL_FIGS.arten()}
  <ul>
   <li><b>Einzel-To-Do:</b> ein Schritt, ein Kreis zum Abhaken. Das Normale.</li>
   <li><b>Liste:</b> ein To-Do mit Punkten zum Abhaken, zum Beispiel eine Einkaufsliste. Der Ring zeigt, wie viel geschafft ist. Der Pfeil neben dem Namen klappt die Punkte auf und zu, „+ Punkt“ fügt einen hinzu. Ein Tipp auf den Ring hakt die ganze Liste ab.</li>
   <li><b>Themenkarte:</b> eine Karte mit Überschrift (dem Thema) und mehreren To-Dos darunter. Sind alle erledigt, bekommt der Kopf selbst einen Kreis, damit hakst du das ganze Thema ab.</li>
  </ul>
  <p>Die Art wählst du beim Anlegen mit dem „+“ in der Eingabe, und später jederzeit oben im Overlay ⋯ des Eintrags.</p>
  <p>Aus einem Einzel-To-Do wird von selbst eine Themenkarte, sobald ein zweites To-Do dazukommt.</p>`)

 + anlSec('Ketten: davor, danach, parallel', 'Was voneinander abhängt, ist mit einer Linie verbunden. Wartendes ist grau.', `
  <p>Auf einer Karte stehen die To-Dos in der Reihenfolge, in der du sie machst: das erste oben. Eine <b>senkrechte Linie</b> zwischen den Kreisen heißt: Das untere kommt erst danach dran. Solange das obere offen ist, ist das untere <b>ausgegraut</b>.</p>
  ${ANL_FIGS.kette()}
  <ul>
   <li><b>Startklar</b> ist ein To-Do, wenn nichts mehr davor offen ist. Es ist kräftig, nicht grau.</li>
   <li><b>Parallel</b> heißt: ohne Linie. Das To-Do hängt von nichts ab und ist sofort startklar.</li>
   <li><b>Zusammenführung:</b> Ein To-Do kann auf mehrere Zweige warten. Beispiel: „Bewerbung abschicken“ wartet auf „Lebenslauf“ und auf „Foto machen“. Die Zweige stehen leicht eingerückt darüber.</li>
   <li><b>Über Karten hinweg:</b> Mit „Erst freischalten nach …“ (im Overlay ⋯) wartet ein To-Do auf eines aus einer anderen Karte. Das steht dann zur Erinnerung direkt darüber, in der Farbe seines Bereichs.</li>
  </ul>
  <p>Anlegen kannst du das mit „+ To-Do davor / danach / parallel“ (siehe „Bearbeiten“) oder durch Ziehen (siehe „Ziehen und Ordnen“).</p>`)

 + anlGrp('Ansichten')
 + anlSec('Alles oder nur Startklares', 'Ein Filter für die Übersicht: alles zeigen oder nur, was du jetzt anfangen kannst.', `
  <p>Der Filter steht ${anlDev('Desktop')}mittig im Kopf des Bereichs. ${anlDev('Handy')}Er versteckt sich hinter dem Trichter-Symbol rechts im Bereichskopf.</p>
  ${ANL_FIGS.filter()}
  <ul>
   <li><b>Alles:</b> Jede Karte mit allen To-Dos, auch den wartenden. Gut zum Planen und Ordnen.</li>
   <li><b>Nur Startklares:</b> Wartende To-Dos sind eingeklappt, damit dich nichts erschlägt. Der Pfeil mit der Zahl zeigt, wie viele noch warten, und klappt sie auf.</li>
  </ul>
  <p>Der Filter gilt für alle Bereiche und bleibt so, auch wenn du zum Tagesplan und zurück wechselst.</p>`)

 + anlSec('Tagesplan', 'Deine Auswahl für heute. Mit „Planen“ füllst du ihn, mit ⋯ stellst du ihn ein.', `
  <p>Der Tagesplan zeigt nur, was du dir vorgenommen hast. Zum Füllen schaltest du in der Übersicht <b>Planen</b> ein (am Desktop heißt der Schalter „Planungsmodus“). Dann hat jedes To-Do und jeder Themenkopf einen Heute-Schalter:</p>
  ${ANL_FIGS.planen()}
  <ul>
   <li><b>Heute-Schalter:</b> an = im Tagesplan, aus = wieder heraus. Im Tagesplan selbst steht der Schalter immer da.</li>
   <li><b>Ganze Themen:</b> Der Schalter am Kopf einer Themenkarte nimmt alle ihre offenen To-Dos mit.</li>
   <li><b>Ketten kommen mit:</b> Planst du ein To-Do, das noch auf etwas wartet, kommt das davor mit.</li>
   <li><b>Reihenfolge:</b> Im Tagesplan eine Karte festhalten und hoch oder runter ziehen.</li>
   <li><b>Direkt eintragen:</b> Die Eingabezeile im Tagesplan („für heute“) legt ein To-Do an, das gleich im Plan steht.</li>
   <li><b>Von selbst:</b> Regelmäßige To-Dos kommen an ihren Tagen von allein, getimte an ihrem Datum.</li>
  </ul>
  <h3>Einstellungen (⋯ im Kopf des Tagesplans)</h3>
  <ul>
   <li><b>Positionsnummerierung:</b> Zahlen 1, 2, 3 … vor den Karten, wenn du sie magst.</li>
   <li><b>Planungszeitraum:</b> nur heute, heute und morgen, mehrere Tage oder eine Woche. Bei mehreren Tagen hat jeder Tag eine eigene Spalte, und du kannst Karten zwischen den Tagen ziehen.</li>
   <li><b>Liste leeren:</b> wann der vergangene Tag aufgeräumt wird, zum Beispiel jeden Morgen um 4 Uhr. Gelöscht wird dabei nichts, die To-Dos bleiben in der Übersicht. Wer möchte, lässt Nicht Erledigtes auf den nächsten Tag wandern.</li>
  </ul>
  <p>Ein Tag beginnt um 4 Uhr morgens. Späte Abende zählen also noch zum Vortag.</p>`)

 + anlGrp('Funktionen')
 + anlSec('Neues eintragen', 'Eingabezeile am Handy, Felder und „+“ am Desktop. Art, Wiederkehrend und Getimt.', `
  <p>${anlDev('Handy')}Unten ist immer die Eingabezeile. Im leeren Feld steht, wohin der Eintrag kommt, zum Beispiel „in „Verwaltung““: in die Kategorie, die gerade zu sehen ist.</p>
  ${ANL_FIGS.eingabe()}
  <ul>
   <li><b>Woanders hin:</b> Die Pfeile ‹ › wechseln die Kategorie. Der kleine Pfeil unter der Zeile klappt mehr auf: Bereich, Kategorie, oben oder unten in der Spalte, Backlog, oder gleich mehrere To-Dos mit davor und danach.</li>
   <li><b>Sind alle Bereiche zu,</b> fragt die App nach dem Eintragen, wohin es soll.</li>
  </ul>
  <p>${anlDev('Desktop')}Am Ende jeder Spalte steht ein Feld „+ Neues To-Do“. Fährst du mit der Maus zwischen zwei Karten, erscheint dort ein „+“. Der runde „+“-Knopf unten rechts öffnet für jeden Bereich eine Zeile, die in seine Sammlung einträgt. Enter legt an, das Feld bleibt für das nächste offen.</p>
  <h3>Das „+“ vorne im Feld</h3>
  <p>Es öffnet die Wahl, <b>was</b> du anlegst: Einzel-To-Do, Liste oder Themenkarte. Darunter zwei Schalter:</p>
  <ul>
   <li><b>Wiederkehrend:</b> täglich, jeden 2. oder 3. Tag oder an bestimmten Wochentagen. Steht dann unter „Regelmäßig“.</li>
   <li><b>Getimt:</b> an einem bestimmten Tag. Steht dann unter „Getimt“ und kommt an dem Tag in den Tagesplan.</li>
  </ul>
  <p>Kurzer Weg zur Themenkarte: den Haken lange drücken (am Desktop auch Umschalt + Enter) und „Als Themenkarte erstellen“ wählen.</p>`)

 + anlSec('Bearbeiten und Einstellungen', 'Ein Tipp auf den Text. Das ⋯ öffnet alle Einstellungen eines Eintrags.', `
  <p>Ein Tipp auf den Text eines To-Dos öffnet den <b>Bearbeitungsmodus</b>:</p>
  ${ANL_FIGS.bearbeiten()}
  <ul>
   <li><b>Text ändern:</b> einfach lostippen. Antippen außerhalb speichert.</li>
   <li><b>+ To-Do davor / danach:</b> fügt ein neues To-Do in die Kette ein, darüber oder darunter.</li>
   <li><b>+ To-Do parallel:</b> ein neues To-Do ohne Verbindung.</li>
   <li><b>Papierkorb:</b> löscht das To-Do.</li>
  </ul>
  <p>Themenköpfe, Listenpunkte, Kategorien und Bereiche bearbeitest du mit einem <b>Doppeltipp</b> auf den Namen.</p>
  <h3>Das Overlay hinter ⋯</h3>
  <p>Jedes ⋯ öffnet dasselbe Overlay: oben die Art des Eintrags, darunter <b>wo</b> er liegt (Bereich, Kategorie, Karte, Zeitnah, Backlog oder Erledigt), der Name und Notizen. Darunter die Einstellungen zum Aufklappen:</p>
  <ul>
   <li><b>Markierung setzen:</b> „Wichtig!“ macht den Kreis rot und holt die Karte nach oben. Eigene Markierungen (Name und Farbe) zeigen sich als farbige Linie am Rand.</li>
   <li><b>Wiederkehren einstellen</b> und <b>Getimt einstellen</b>.</li>
   <li><b>Freischaltung und Abhängigkeit:</b> worauf das To-Do wartet. Mit dem Auge stellst du von Hand ein, ob es startklar ist.</li>
   <li><b>Löschen</b> ganz unten, mit kurzer Rückfrage.</li>
  </ul>
  <p>Erst <b>Fertig</b> übernimmt die Änderungen. <b>Abbrechen</b> oder das X verwerfen sie.</p>
  <p>${anlDev('Desktop')}Ein Rechtsklick auf ein To-Do, eine Karte, einen Bereich oder eine Spalte öffnet ein Menü mit denselben Möglichkeiten.</p>`)

 + anlSec('Ziehen und Ordnen', 'To-Dos, Karten, Spalten und Bereiche mit Finger oder Maus verschieben.', `
  <p>Fast alles lässt sich ziehen. ${anlDev('Handy')}Kurz festhalten, bis es sich anhebt, dann ziehen. ${anlDev('Desktop')}Mit gedrückter Maustaste ziehen.</p>
  ${ANL_FIGS.ziehen()}
  <ul>
   <li><b>Karten:</b> an eine andere Stelle der Spalte, in eine andere Kategorie, ins Backlog oder in einen anderen Bereich.</li>
   <li><b>To-Dos:</b> innerhalb der Karte, auf eine andere Karte oder zwischen die Karten (dann wird es eine eigene Karte).</li>
   <li><b>Kette oder parallel:</b> Beim Ziehen über ein anderes To-Do zeigt eine Linie, was passiert. Etwas nach rechts eingerückt wird es ein Kettenglied (davor oder danach), sonst steht es parallel.</li>
   <li><b>Spalten und Bereiche:</b> am Kopf festhalten und verschieben.</li>
   <li><b>Am Rand</b> scrollt es weiter. ${anlDev('Handy')}Kurz am linken oder rechten Rand halten bringt die nächste Spalte.</li>
  </ul>
  <p>${anlDev('Desktop')}Esc bricht das Ziehen ab, dann bleibt alles, wie es war.</p>`)

 + anlSec('Abhaken, Löschen, Rückgängig', 'Kreis antippen zum Abhaken. Fast alles lässt sich zurücknehmen.', `
  <ul>
   <li><b>Abhaken:</b> Den Kreis vor einem To-Do antippen. Es wandert nach „Erledigt“ unten in der Spalte.</li>
   <li><b>Wieder öffnen:</b> „Erledigt“ aufklappen und den Haken des To-Dos noch einmal antippen.</li>
   <li><b>Löschen:</b> mit dem Papierkorb im Bearbeitungsmodus oder ganz unten im Overlay.</li>
   <li><b>Rückgängig:</b> Nach dem Löschen oder Ändern erscheint unten kurz ein Hinweis mit „Rückgängig“. ${anlDev('Desktop')}Auch mit Strg + Z.</li>
  </ul>`)

 + anlGrp('Rund um die App')
 + anlSec('Das Menü ⋯ oben rechts', 'Synchronisation, Datensicherung, Darstellung, Kurzbefehle und mehr.', `
  <ul>
   <li><b>Bedienungsanleitung:</b> diese Seite.</li>
   <li><b>Über diese App:</b> wie mit deinen Daten umgegangen wird.</li>
   <li><b>Synchronisation:</b> freiwillig. Gleicht deine Liste verschlüsselt zwischen deinen Geräten ab, über ein privates GitHub-Repository. Die Wolke oben zeigt, ob alles abgeglichen ist.</li>
   <li><b>Datensicherung:</b> deine Liste als Datei speichern und wieder laden. Mach das ab und zu, denn ohne Synchronisation liegt die Liste nur in diesem Browser.</li>
   <li><b>Darstellung:</b> Hell, Dunkel oder Automatisch (wie dein Gerät).</li>
   <li><b>Kurzbefehle:</b> Links, die direkt die Eingabe für einen Bereich öffnen. Unter Android auch über langes Drücken auf das App-Symbol.</li>
   <li><b>Sanfte Animationen:</b> Bewegungen an oder aus. Aus ist ruhiger.</li>
   <li>${anlDev('Desktop')}<b>Tastenkürzel:</b> alle Tasten auf einen Blick (auch mit der Taste ?).</li>
  </ul>
  <p>Den Namen der Liste („Meine Power-Liste“) änderst du, indem du ihn antippst, wenn alle Bereiche zugeklappt sind (am Desktop steht er immer links in der dunklen Leiste).</p>`)

 + anlSec('Handy, Tablet und Desktop', 'Die App passt sich an. Was wo anders ist, und wie du sie installierst.', `
  <p>Die App sieht je nach Breite des Bildschirms anders aus und richtet die Bedienung nach Finger oder Maus.</p>
  <ul>
   <li>${anlDev('Handy')}Ein Bereich und eine Spalte auf einmal, wischen zum Wechseln, die Eingabezeile unten. Bearbeiten mit Antippen, Ziehen nach kurzem Festhalten.</li>
   <li>${anlDev('Desktop')}Mehrere Spalten und Bereiche nebeneinander. „+“ erscheint beim Drüberfahren mit der Maus, Rechtsklick öffnet Menüs, Tastenkürzel helfen.</li>
   <li>${anlDev('Tablet')}Sieht aus wie der Desktop und wird bedient wie das Handy.</li>
  </ul>
  <h3>Als App installieren</h3>
  <p>Im Browser „Zum Startbildschirm hinzufügen“ (iPhone: Teilen-Knopf in Safari) oder „App installieren“ wählen. Dann hat die Power-Liste ein eigenes Symbol und läuft auch ohne Internet.</p>`);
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
 // Beim Aufklappen spielen die Bilder dieses Abschnitts einmal ab
 sections.forEach(sec => sec.addEventListener('toggle', () => {
  if (sec.open) sec.querySelectorAll('.anl-demo.anim').forEach(playAnlDemo);
  const allOpen = sections.every(s => s.open);
  all.textContent = allOpen ? 'Alle zuklappen' : 'Alle aufklappen';
  all.setAttribute('aria-pressed', allOpen);
 }));
 box.addEventListener('click', event => {
  const replay = event.target.closest('.anl-replay');
  if (replay) { playAnlDemo(replay.closest('.anl-fig').querySelector('.anl-demo')); return; }
  if (event.target.closest('.anl-all')) {
   const open = !sections.every(s => s.open);
   sections.forEach(s => { s.open = open; });
  }
 });
 await pending;
}
