# Entwickeln an der Power-Liste

Diese Anleitung ist für Menschen, die HTML, CSS und JavaScript können und die App verstehen oder ändern wollen. Für die Bedienung der App siehe [README.md](README.md).

## Auf einen Blick

- Keine Werkzeuge nötig: kein Build, kein npm, keine Bibliotheken. Datei ändern, Browser neu laden, fertig.
- Die Logik steht in **`js/app/`**, aufgeteilt in 21 nummerierte Teile (siehe „Welche Datei enthält was“), die Gestaltung in **`css/`**, aufgeteilt nach Orten der App (siehe „Welche CSS-Datei enthält was“). Laden und Speichern stehen in **`js/store.js`**, die Synchronisation zwischen Geräten in **`js/sync.js`** (siehe unten).
- Der Zustand der App ist ein einziges Objekt `state`. Jede Änderung folgt demselben Muster:
  **`state` ändern → `save()` → `render()`**.
- Alle Ansichten sind Funktionen, die HTML als Text bauen (Template-Strings mit `` `...${wert}...` ``). Ihre Namen enden auf `Html`, z. B. `todoCardHtml()`. Nach jeder Änderung wird die Seite komplett neu gebaut.

## Ordnerstruktur

```
index.html             Grundgerüst: Kopfzeile, Umschalter Übersicht/Startklares/Heute, leere Container
css/                   Gestaltung, 13 Dateien nach Orten der App (Farben in css/grundlagen.css)
js/app/01-… bis 23-…  Logik, Ansichten, Dialoge, Export/Import, Bedienungsanleitung, Fokusmodus
js/store.js            Datenspeicher: die einzige Stelle, die die Liste liest und schreibt (PowerStore)
js/sync.js             Synchronisation über ein privates GitHub-Repo, verschlüsselt (PowerSync)
js/teilen.js           Kategorien und Themenkarten mit einer anderen Person teilen, über ein gemeinsames Repo (PowerTeilen)
sw.js                  Service Worker: legt die Dateien für den Offline-Betrieb ab
manifest.webmanifest   Name, Farben und Icons für die Installation als App
icons/                 App-Icons
tests/test.html        Selbsttest: klickt die App automatisch durch (siehe „Testen“)
tests/faelle/          weitere Tests, eine Datei pro Thema, lädt tests/test.html mit
tests/sync-zwei-geraete.js  Test der Synchronisation mit zwei simulierten Geräten (Node.js + Playwright)
aenderungen/           Notizen offener Pull Requests für die Änderungsliste in README.md
android/               Android-App mit Widget, zeigt die Web-App (siehe android/README.md)
.github/               Ablauf nach dem Mergen: Versionsnummer, Änderungsliste, andere PRs aktualisieren
archiv/                ältere Prototypen, nur zum Nachschauen, werden von der App nicht geladen
```

`index.html` enthält fast keinen Inhalt. Die Container `#acc` (Hauptbereich), `#modal` (Popups) und `#toast` (Hinweis unten) werden von `js/app/` gefüllt. Unten in `.dock` steht die Schnelleingabe `#qbar`, am Desktop gibt es in der Übersicht dafür den runden „+“-Knopf `#fab`.

## Wörter im Code und in der App

Im Code heißen Funktionen und Variablen so wie die Dinge in der App: `bereich`, `kategorie`, `getBereich()`, `kategorieIn()`, `bereicheOf()`.

**Ausnahme: das gespeicherte Datenformat.** Die Felder, die im Browser und in Sicherungsdateien gespeichert werden, haben noch ihre alten, kurzen Namen. Sie bleiben absichtlich so, damit bestehende Listen und Sicherungen weiter laden. Wer sie umbenennen will, braucht eine Umstellung mit `migrate()` (siehe unten).

| In der App      | Gespeichertes Feld                          | Beispiel                 |
|-----------------|---------------------------------------------|--------------------------|
| Bereich         | `state.cats` (Liste), `karte.cat` (ID)      | Arbeit, Privat, Hobby    |
| Kategorie       | `bereich.subs` (Liste), `karte.area` (ID)   | Akquise, Finanzen        |
| Karte (Version D) | Eintrag in `state.tasks` mit `kind: 'card'` |                        |
| Kopf einer Karte | `karte.t` (leer = kein Kopf)               | Newsletter starten       |
| To-Do auf einer Karte | `task.in` (ID der Karte), `task.ord` (Platz, 0 = oben) |       |
| Titel           | `task.t`                                    |                          |
| Kette / „Erst freischalten nach …“ | `needs`                  | sperrt das To-Do         |
| Übersicht, Filter „Alles“ | `state.view = 'baum'`             |                          |
| Übersicht, Filter „Nur Startklares“ | `state.view = 'jetzt'`  |                          |
| Modus „Heute“   | `state.view = 'heute'`                      |                          |
| Schalter „Planen“ (Planungsschalter sichtbar, nur auf diesem Gerät) | `state.planen` (true/false, optional) | |
| Filter der Übersicht, gemerkt auch während „Heute“ (true = Nur Startklares) | `state.machbar` | |
| Aufgeklappter Bereich | `state.openCat`                       |                          |
| Zeitnah / Backlog | `karte.backlog` (die To-Dos haben eine Kopie) |                      |
| Karte mit mehreren To-Dos, mit oder ohne Kopf | `karte.mehrere` (true, optional, setzt `normalizeCards`) | |
| Ausgeschalteter Kopf: Name, Notiz, Wiederholung, Datum … ruhen, bis er wieder an ist (`headOff`, `headOn`) | `karte.kopfAus` (Objekt, optional) | |
| Bibliothek: Kategorie oder Themenkarte zum Nachschlagen, ohne Tagesplan und ohne Abhaken, außer bei Listenpunkten (`inBibliothek`) | `kategorie.bibliothek`, `karte.bibliothek` (true, optional) | |
| Sortierung in der Bibliothek, nur für die Anzeige, die Reihenfolge von Hand bleibt gespeichert (`sortOf`, `columnSort`) | `kategorie.sortierung`, `karte.sortierung`, `task.sortierung` bei Listen ('az' / 'za', fehlt = von Hand) | |
| Markierungen (1.15.0) | `state.tags` (Liste `{id, name, color}`), am To-Do bzw. an der Themenkarte `task.tags` (IDs) | Anrufen, Fristen |
| Notiz (1.15.0) | `task.note` | |
| Beschreibung (1.15.0) | `bereich.desc`, `kategorie.desc` | |
| Später einsortieren | `state.inbox`                           |                          |
| Getimt (1.17.0): Datum, eingeplant für | `task.due` / `card.due` ('JJJJ-MM-TT'), `task.dueAuto` | |
| Wiederkehrendes/Getimtes, das nicht in „Regelmäßig“/„Getimt“ steht: von Hand herausgezogen oder auf einer Karte mit anderen eingestellt | `task.frei` / `card.frei` (true, optional) | |
| Einzelne Tage eines wiederholten To-Dos, von Hand geändert, `task.rep` bleibt (`setRepeatDay`, `moveRepeatDay`): zusätzlich / fällt aus (steht dann auch im Mehrtagesplan nicht da) | `task.repExtra`, `task.repSkip` (Listen von 'JJJJ-MM-TT', optional) | |
| Wiederholung mit eigenem Abstand „Alle x …“ ab dem ersten Termin `rep.from` (`stepRep`, `intervalDay`). Ältere App-Fassungen lesen sie über `rep.days` als wöchentlich und lassen die Felder stehen | `task.rep.interval` ('day' / 'week' / 'month' / 'year') und `task.rep.step` (Zahl), bei 'month' auch `task.rep.nth` (am 2. Sonntag: 2, am letzten: -1), optional | |
| Freischaltdatum: bis dahin ausgegraut und nicht abhakbar (`isLocked`) | `task.sperreBis` ('JJJJ-MM-TT' oder 'JJJJ-MM-TTTHH:MM', optional) | |
| Abschnitt „Getimt“ der Spalte | `karte.zeit` (wie `karte.regel` für „Regelmäßig“) | |
| Abschnitt im Tagesplan (Zwischenüberschrift eines Tages, „---“) | `state.dayHeads` (Liste `{id, t, day, order, set, gone}`, `order` zählt wie `todayOrder`) | Morgens |
| Zwischenüberschrift in einer Spalte der Übersicht („---“) | `state.colHeads` (Liste `{id, t, cat, area, backlog, prio, created}`, `prio` zählt wie bei Karten) | Diese Woche |
| Abschnittsset (⋯ im Tagesplan) | `state.headSets` (Liste `{id, name, heads, on, days}`), am wiederholten To-Do `task.headPlace` / `task.headHand` | Mein Tag |

Achtung: `area` heißt auf Englisch zwar „Bereich“, steht hier aber für die **Kategorie**. Deshalb benutzt der Code für Bereich und Kategorie die deutschen Wörter.

## Datenmodell

Alles wird als JSON unter dem Schlüssel `powerliste-b-v1` im `localStorage` des Browsers gespeichert. Die Beispieldaten in `seed()` (in `js/app/03-speichern.js`) zeigen das Modell am besten.

```js
state = {
  name: 'PWRRR-Liste',        // Titel oben
  tasks: { <id>: To-Do oder Karte, ... }, // alle To-Dos und Karten, nach ID
  cats: [                           // Bereiche, in Anzeigereihenfolge
    { id: 'arbeit', name: 'Arbeit', color: '#5b8def',
      subs: [ { id: 'akq', name: 'Akquise' }, ... ] }   // Kategorien, in Spaltenreihenfolge
  ],
  inbox: [ { id, t: 'Text', ctx: <To-Do-ID oder null> } ], // „Später einsortieren“
  openCat: 'arbeit',                // welcher Bereich aufgeklappt ist (null = keiner)
  view: 'jetzt',                    // 'heute' | 'jetzt' (Übersicht, Machbar an) | 'baum' (Übersicht, Machbar aus)
  machbar: true,                    // Schalter „Machbar“; fehlt er, gilt view === 'jetzt'
  anim: true,                       // sanfte Animationen an/aus
  hoverLinien: false,               // „+“-Linien beim Drüberfahren am Desktop; fehlt es, sind sie aus
  day: <Zeitstempel>,               // Beginn des aktuellen Tages (4 Uhr morgens)
  format: 2                         // Version des Datenformats (2 = Version D, Karten)
}

Karte = {
  id, kind: 'card',
  t: '',                            // Kopf der Karte ('' = kein Kopf)
  cat: 'arbeit', area: 'akq',       // Bereich / Kategorie
  backlog: false,                   // liegt im Backlog (gilt für alle To-Dos der Karte)
  prio: 0, created: <Zeitstempel>,  // Reihenfolge in der Spalte: höhere prio zuerst, dann älteres zuerst
  done: false, doneAt: null,        // nur mit Kopf: Kopf abgehakt (geht erst, wenn keine To-Dos mehr offen sind)
  needs: [], soft: []               // immer leer
}

To-Do = {
  id, t: 'Titel',
  in: <ID der Karte>, ord: 0,       // auf welcher Karte, an welchem Platz (0 = ganz oben, wird zuerst gemacht)
  needs: [ids],                     // Kette/Verzweigung/Zusammenführung: To-Dos derselben Karte darüber, auf die es wartet; andere Karten werden gespiegelt
  ready: 'yes' | 'no',              // optional, 1.8.5: Machbar von Hand (fehlt = automatisch), nur Anzeige
  soft: [],                         // früher „würde nur helfen“, seit Version D immer leer
  done: false, doneAt: null,
  today: false,                     // steht in „Heute“
  todayBy: null,                    // wurde mit diesem To-Do nach „Heute“ mitgenommen
  todayOrder: 3,                    // Reihenfolge in „Heute“
  vor: <ID eines To-Dos>,           // optional, wird nicht mehr neu gesetzt: steht auf einer eigenen Karte und zählt im Fokus bei „Schritt x von y“ vor diesem To-Do mit
  backlog: false,                   // Kopie von karte.backlog
  cat: null, area: null, goal: false // alte Felder, bei To-Dos auf Karten immer leer
}
```

**Karten und Ketten (Version D):** Eine Karte ist ein Thema mit mehreren To-Dos, das erste oben. Hat ein To-Do das To-Do direkt darüber in `needs`, hängt es daran: senkrechte Linie zwischen den Häkchen, und es ist ausgegraut, bis das darüber erledigt ist („davor“/„danach“). Ohne diese Verbindung ist es **parallel**. Mehrere To-Dos können auf dasselbe warten (Verzweigung) und eines auf mehrere (Zusammenführung), die Zweige stehen eingerückt (`treeifyCard`, `rowTree`, beide über `orderTree`). Beim Ziehen bestimmt die Höhe die Stelle und die Bewegung zur Seite die Kette (`todoDropAt`, `dropSpots`): gerade = zwischen zwei Gliedern in die Kette, über dem ersten und unter dem letzten parallel, nach rechts = neuer Zweig, nach links = Kette weiter links oder für sich, auf das erste oder letzte Glied (Andocken) = neuer Anfang oder neues Ende. Angedockt wird auf der ganzen Zeile, die Plätze tauschen erst im Zwischenraum dahinter (`dropSpotAt`). Weitere `needs` (auch auf andere Karten) sind „Erst freischalten nach …“ aus dem Stift. Ein To-Do ist **startklar**, wenn keines seiner `needs` mehr offen ist (`openNeeds(task)` ist leer). Erledigte To-Dos verschwinden von der Karte nach „Erledigt“.

`normalizeCards()` läuft bei jedem `save()`: To-Dos ohne Karte (z. B. aus älteren Popups oder alten Daten) bekommen eine (`adoptLoose`, das bisherige Haupt-To-Do wird das letzte der Kette), leere Karten ohne Kopf verschwinden, mehrere To-Dos stehen ohne Kopf zusammen, bis man ihn einschaltet (`dropEmptyHeads`), eine Themenkarte ohne Namen mit nur noch einem To-Do wird wieder ein normales To-Do (`shrinkUnnamedThemes`), Plätze werden durchgezählt.

**„Heute“ und der Tageswechsel:** Ein Tag beginnt um 4 Uhr (`dayStart()`). Beim Öffnen und beim Zurückkehren zur App prüft `startNewDayIfNeeded()`, ob ein neuer Tag begonnen hat, und setzt dann bei allen To-Dos `today` zurück, außer der Schalter „Jeden Tag leeren“ in „Heute“ ist aus (`state.dailyReset === false`). Nichts wird gelöscht.

**Neue Felder und die Synchronisation:** Neue Felder an To-Dos, Bereichen, Kategorien oder ganz oben in `state` werden automatisch auf andere Geräte mitgenommen, ohne dass man etwas tun muss. Nur wenn ein Feld pro Gerät bleiben soll (wie `view` oder `openCat`), gehört es in `LOCAL_ONLY` in `js/store.js`. Ist das neue Feld eine Sammlung von Dingen mit eigener `id` (wie `state.inbox`), sollte es in `COLLECTIONS` eingetragen werden, damit gleichzeitige Ergänzungen auf zwei Geräten zusammengeführt werden.

**Datenstruktur ändern:** `FORMAT` in `js/app/01-grundlagen.js` erhöhen und in `migrate()` ergänzen, wie alte Daten umgebaut werden. Sonst gehen bei bestehenden Nutzer*innen Daten kaputt. Auch `readBackup()` prüft neue Felder, falls sie IDs enthalten.

## Welche Datei enthält was

Die Logik liegt in `js/app/`, in 23 Teilen. `index.html` lädt sie in der Reihenfolge ihrer Nummern, nur 16 bis 23 kommen vor 14 und 15. Alle Teile teilen sich einen Namensraum: Eine Funktion aus `04-daten.js` kann man in `09-ziehen.js` einfach aufrufen. Beim Laden legt jeder Teil nur Funktionen, Werte und Ereignis-Empfänger an. Losgelegt wird erst in `14-start.js`. Deshalb darf ein Teil beim Laden nichts *aufrufen*, was erst in einem späteren Teil steht.

Innerhalb einer Datei markieren Kommentare mit `----------` die Abschnitte. Am schnellsten findet man etwas, indem man im Editor über alle Dateien nach dem Funktionsnamen oder einem sichtbaren Text sucht.

| Datei | Inhalt | Wichtige Funktionen |
|---|---|---|
| `01-grundlagen.js` | Einstellungen (Version, Farben, Symbole), kleine Hilfen, `state`, wann ein Tag beginnt | `$`, `esc`, `uid`, `dayStart`, `planWindow`, `planDefaultDay`, `shownDayOf` |
| `02-wiederholung.js` | Wiederholte und getimte To-Dos, neuer Tag, Leeren des Tagesplans | `isDueOn`, `repText`, `setRepeatDay`, `moveRepeatDay`, `applyRepeats`, `isTimed`, `setDue`, `applyTimed`, `startNewDayIfNeeded`, `clearPastDays` |
| `03-speichern.js` | Beispieldaten, alte Daten umstellen, Laden und Speichern | `seed`, `migrate`, `load`, `save` |
| `04-daten.js` | Wer gehört zu wem, Karten und Ketten, Planungsschalter, Ort (Bereich und Kategorie) | `openNeeds`, `taskAndAllBefore`, `cardOf`, `chainPreds`, `chainNexts`, `orderTree`, `hookTodo`, `unhook`, `placeTodo`, `normalizeCards`, `treeifyCard`, `setToday`, `kategorieIn`, `isIn`, `columnsOf`, `eingangOf` |
| `05-ansichten.js` | Alles, was HTML baut: To-Do-Zeile, Karte, Spiegel, Spalte, Tagesplan (eine eingeplante Themenkarte steht dort als ein Päckchen ohne Kopf, `dayPackages`; einzeln geplante To-Dos derselben Karte stehen am selben Tag ebenfalls auf einer Karte, `bundles`), Bereich, dazu `render()` | `todoItemHtml`, `todoRowsHtml`, `todoCardHtml`, `mirrorIds`, `cardColumnHtml`, `heuteViewHtml`, `dayPackages`, `packageCardHtml`, `bereichOpenHtml`, `render` |
| `06-navigation.js` | Pfeile und Kategorie-Menü am Handy, Schnelleingabe unten, runder „+“-Knopf, Desktop-Bereiche mit „+“ beim Drüberfahren | `goToColumn`, `openPopMenu`, `openKatMenu`, `quickAdd`, `setFabOpen`, `fabAdd`, `deskHover` |
| `07-eingabe.js` | Eintragen und Bearbeiten: gemeinsamer Kern aller Eingabefelder, Menü am „+“, neue To-Dos auf einer Karte, Text an Ort und Stelle bearbeiten | `enterEntry`, `entryPrio`, `askBereich`, `createEntry`, `openKindMenu`, `colNewAdd`, `dayNewAdd`, `openTodoInsert`, `editInPlace`, `startRename`, `startHeadEdit`, `renameInPlace` |
| `08-popups.js` | Popup und Hinweis, Rückgängig, Zurück-Taste, Popup „Neues To-Do“ | `modal`, `toast`, `undoLast`, `newTaskDialog`, `newTasksDialogMobile` |
| `09-ziehen.js` | Ziehen mit Maus oder Finger: Grundgerüst und alle Stellen, an denen gezogen wird | `startDrag`, `dragTodo`, `dragCard`, `dragDayCard`, `dragListItem`, `dragColumn`, `dragBereich`, `dragTargetAt`, `dropGap` |
| `10-ablaeufe.js` | Abhaken, Ketten auf- und zuklappen, neues To-Do mit Vorher-To-Dos, Löschen, Art eines To-Dos | `toggleDone`, `toggleFold`, `addTask`, `unlockAfter`, `askDelete`, `confirmDelete`, `deleteWithUndo`, `changeKind` |
| `11-overlay.js` | Das Overlay hinter ⋯ (To-Do, Karte, Bereich, Kategorie), Verschieben, Menü der App, Darstellung | `itemOverlay`, `bereichActions`, `kategorieActions`, `moveToPlace`, `dropCard`, `openAppMenu`, `applyTheme` |
| `12-sicherung.js` | Kurzbefehle des App-Symbols, Einstellungen, Export und Import | `syncShortcuts`, `settingsDialog`, `exportData`, `readBackup`, `importFile` |
| `13-ereignisse.js` | Verteilerstelle für Finger und Tasten, alle Klicks auf Knöpfe (`data-act`), Doppeltippen, Rechtsklick, Tastenkürzel | `VERTEILER`, der Klick-Empfänger mit dem großen `switch`, `toggleToday`, `toggleBereich`, `openContextMenu`, `todoKey` |
| `14-start.js` | Start: Daten laden, neuen Tag prüfen, anzeigen, Updates erkennen, Synchronisation starten | `PowerSync.init(...)` |
| `15-anleitung.js` | Bedienungsanleitung im Menü ⋯: oben „Zum Kennenlernen“ (Aufbau, Elemente und ihr Zweck), darunter Fragen nach Themen mit getrennten Antworten für Handy und Desktop (`anlFor`) und ein Suchfeld; Text in aufklappbaren Abschnitten und die animierten Beispielbilder (HTML/CSS-Nachbauten, Klassen `anl-…`/`ad-…` in `css/anleitung.css`). Wird nach dem Start geladen, legt aber nur Funktionen an. Wer die Bedienung ändert, passt hier den Text an. | `anleitungDialog`, `anleitungHtml`, `ANL_FIGS`, `filterAnleitung` |
| `16-fokus.js` | Fokusmodus: einfarbiges Overlay `#fokus` in der Bereichsfarbe mit einem To-Do oder einer ganzen Themenkarte (erst nur die startklaren To-Dos, Wartendes klappt der Pfeil daneben auf: `fokusFolgeOffen`, mit Kettenlinien, durch Ziehen sortierbar: `dragFokusZeile`, Listen erst ganz und per Pfeil-Chip nur im Fokus einklappbar: `fokusListenZu`). Abhaken führt ohne Rückfrage erst zum nächsten Kettenglied, dann zum obersten machbaren To-Do des Tagesplans (`fokusQueue`), der Pfeil rechts springt weiter, „Muss dafür etwas vorher passieren?“ setzt ein To-Do davor in die Kette auf derselben Karte, wie „+ To-Do davor“ im Tagesplan (`fokusVoranstellen`; „Schritt x von y“ zählt es mit: `fokusKette`), am Pfeil daneben stehen die anderen Fragen (`FOKUS_GRUENDE`: anderer Tag, erst ein anderes To-Do oder Pause, aufteilen), Rückgängig nimmt alles zurück. Start: Play-Knopf `.fkplay` rechts an jedem To-Do im Tagesplan, nur am heutigen Tag (mit Planungsmodus an steht der Planungsschalter davor), „Fokus starten“ im Overlay ⋯ und im Rechtsklick-Menü von To-Dos und Karten. Wird **vor** `14-start.js` geladen, weil schon der erste `render()` danach fragt. | `startFokus`, `renderFokus`, `fokusQueue`, `fokusAbhaken`, `fokusNachAbhaken`, `fokusWeiter`, `fokusDavor`, `fokusVoranstellen`, `fokusVerschieben`, `fokusInAbschnitt`, `fokusLeichtes`, `fokusTeilen`, `closeFokus` |
| `17-pause.js` | Pausenscreen als Seite des Fokusmodus (über „blockiert“ → Pause oder einen Tipp auf einen Pausenbalken) mit dem Timer als analoger Uhr zum Aufziehen. Gespeichert ist nur die Endzeit, pro Gerät (`powerliste-pause-timer`), die Restzeit wird daraus berechnet. Ton, Vibrieren und wacher Bildschirm, soweit das Gerät es kann. Wird wie `16-fokus.js` vor `14-start.js` geladen. | `startPause`, `pauseHtml`, `pauseUhrZiehen`, `pauseStellen`, `pauseTick`, `pauseFortsetzen` |
| `18-notizpanel.js` | Notizpanel am unteren Bildschirmrand: kommt mit den „+“-Linien (ein Tipp, nur ansehen) und beim Bearbeiten des Textes (Doppeltipp, über der Tastatur), ebenso für Themenkarten bei einem Tipp auf ihren Kopf (`tapCardHead`, nur am Handy). Scrollt das To-Do darüber. Rechts oben steht ⋯, daraus fährt das Overlay mit den Einstellungen nach oben (`openNotizMenu`), mit dem Finger lässt es sich am Panel hochziehen (`startNotizZug`), daneben in der Ecke × zum Schließen (`leaveNotizpanel`). Wird wie `16-fokus.js` vor `14-start.js` geladen. | `openNotizpanel`, `openNotizMenu`, `leaveNotizpanel`, `syncNotizpanel`, `scrollNotizItem`, `finishNotiz` |
| `19-seitenpanel.js` | **Test, nur am Desktop:** Statt des Notizpanels unten kommt bei einem Doppelklick auf ein To-Do oder den Kopf einer Themenkarte rechts ein Seitenpanel über die volle Höhe mit Notiz und allen Einstellungen (dasselbe `#npanel`, Inhalt aus `itemOverlay`), ebenso beim Kopf einer Kategorie (`kategorieActions`) oder eines Bereichs (`bereichActions`) mit ihren Einstellungen. Jedes Verlassen speichert, nur „Abbrechen“ und Escape verwerfen. Wie man es wieder ausbaut, steht oben in der Datei. | `runSeite`, `openSeite`, `closeSeite`, `rebuildSeite` |
| `20-rueckholen.js` | Früheren Stand zurückholen (Menü ⋯ → Datensicherung): Tage aus dem Repo (`PowerSync.history`) und Kopien auf dem Gerät, Fehlendes finden und einsetzen | `rueckholen`, `fehlendes`, `holeZurueck`, `KOPIEN` |
| `21-teilen.js` | Geteilte Kategorien und Themenkarten in der Liste: neue IDs beim Hinein- und Herausziehen, Schutz beim Laden von Sicherungen (Abgleich in `js/teilen.js`), Herzen, „Mit anderen teilen“, „Teilen mit“ | `ordneGeteiltes`, `neueIds`, `mitGeteiltem`, `ohneZugaenge` |
| `22-menuepanel.js` | Menü ⋯ der App am Desktop als Seitenpanel: solange `menuSeite` gesetzt ist, stellt `modal` (08) jedes Overlay dorthin, mit Pfeil zurück und ×. Wer darin einen weiteren Dialog öffnet, wartet auf ihn und zeigt sich nach `menuZurueck()` noch einmal. Am Handy und in der Android-App: `openAppMenu` (11) | `menuPanel`, `menuPanelStart`, `menuZurueck`, `menuZu` |
| `23-nachladen.js` | Ganz oben herunterziehen (Finger) oder weiter nach oben scrollen (Trackpad, Mausrad) gleicht sofort ab und sieht nach einer neuen Version | `nachladen`, `nachladenErlaubt` |

**Wie Finger, Maus und Tasten ankommen:** Jede Berührung (`pointerdown`) und jeder Tastendruck (`keydown`) läuft über die Verteilerstelle `VERTEILER` am Anfang von `13-ereignisse.js`. Dort steht als Liste, welche Stellen in welcher Reihenfolge gefragt werden („vorher“ = bevor das angetippte Element reagiert, „danach“ = nachher). Jede Stelle prüft selbst, ob es sie betrifft. Für eine neue Geste oder Taste schreibt man eine Funktion und trägt sie dort ein, statt selbst `document.addEventListener('pointerdown' | 'keydown', …)` aufzurufen.

**Welche Geste was tut (überall gleich):** Einmal tippen benutzt nur sichtbare Knöpfe, Felder und Menüpunkte; auf dem Text eines To-Dos zeigt es die „+“-Linien davor, danach und parallel (`tapTodoText`) und am Handy unten die Notiz mit dem Menü ⋯ und × zum Schließen (`openNotizpanel`), auf dem Kopf einer Themenkarte am Handy deren Notiz mit ⋯ und × (`tapCardHead`), auf anderem Text passiert nichts. Doppeltipp bearbeitet (`secondTap`, am Bereichskopf `headTap`), am Desktop kommt bei To-Dos, Themenkarten, Kategorien und Bereichen dazu das Seitenpanel. Lange drücken hebt zum Ziehen an, auf Knöpfen zeigt es mehr Möglichkeiten (Pfeile: alle Spalten, Haken einer Eingabe: oben oder unten einfügen), auf dem Kreis tut es nichts, auf dem Text einer Notiz markiert es ihn zum Kopieren (`noteAsText`, `rememberNoteSelection`). Wischen blättert nur. Maus: Klick = Tippen, Doppelklick = Doppeltipp, Rechtsklick = Menü.

**Wie ein Knopf funktioniert:** Knöpfe haben im HTML `data-act="…"` und meist `data-id="<To-Do-ID>"`. Ein einziger Klick-Listener im Abschnitt „Ereignisse“ liest das aus und ruft die passende Funktion auf. Für einen neuen Knopf: im HTML `data-act="meinknopf"` setzen und im `switch` ein `case 'meinknopf':` ergänzen.

**Wie ein Popup funktioniert:** `modal(html)` gibt ein Promise zurück. Mit `await` wartet man, bis es geschlossen wird, und bekommt `{v, vals}`: `v` ist der `data-v`-Wert des gedrückten Knopfs, `vals` enthält alle Felder mit `name="…"`.

```js
const r = await modal(`<h2>Titel</h2><input class="field" name="text">
  <div class="btns">${buttonHtml('', 'Abbrechen', 'ghost')}${buttonHtml('ok', 'Fertig', 'pri')}</div>`);
if (r.v === 'ok') { /* r.vals.text benutzen */ }
```

**Rückgängig:** Vor einer Änderung `undoSnapshot = snapshot()` setzen, danach `toast('Text', true)` aufrufen. Der Knopf „Rückgängig“ stellt dann den alten Stand her.

**Löschen:** Der Papierkorb und die Taste Entf fragen immer erst mit einem kleinen Popup nach: `askDelete(id)` für To-Dos, Listen und Themenkarten, `confirmDelete(titel, text)` für alles andere (Listenpunkte, Abschnitte). Eine Themenkarte mit To-Dos fragt, ob sie mitgelöscht werden oder bleiben (`deleteThemeKeepTodos`), auch in den Einstellungen und im Rechtsklick-Menü. Bereiche und Kategorien fragen in ihren Einstellungen (`deleteBereich`, `deleteKategorie`). `deleteWithUndo` löscht ohne Frage, für „Löschen“ im Menü und in den Einstellungen. Ein neuer Papierkorb ruft nie direkt `deleteWithUndo` auf.

**Sicherheit:** Texte, die Nutzer*innen eingeben, immer mit `esc(...)` ins HTML einsetzen, nie direkt. Wo Weblinks im Text antippbar sein sollen (To-Dos, Listenpunkte, Kartenthema, Notizen über `noteFieldHtml`), stattdessen `linkText(...)`: maskiert genauso und macht Adressen zu Links.

## Was ändere ich wo?

- **Farben, Schrift, Schatten:** `css/grundlagen.css`, Variablen in `:root`. `light-dark(hell, dunkel)` setzt die Farbe für hellen und dunklen Modus. Welcher Modus gilt, wählt man im Menü ⋯ → Darstellung (Automatisch = wie das Gerät).
- **Farbauswahl für Bereiche:** `COLORS` in `js/app/01-grundlagen.js`.
- **Farbe der App beim Installieren:** `theme_color` und `background_color` in `manifest.webmanifest` sowie `theme-color` in `index.html`.
- **Texte in der App:** stehen direkt im HTML-Text der jeweiligen Funktion in `js/app/`. Am einfachsten im Editor nach dem sichtbaren Text suchen, z. B. „Cool, geschafft!“.
- **Beispieldaten:** `seed()` in `js/app/03-speichern.js`. Wirkt nur bei neuem Browser oder über Menü ⋯ → Datensicherung → „App komplett leeren“.
- **Wann ein Tag beginnt (4 Uhr):** `DAY_STARTS_AT_HOUR` in `js/app/01-grundlagen.js`.


## Welche CSS-Datei enthält was

Die Gestaltung ist auf mehrere Dateien in `css/` verteilt, ohne Build-Schritt: `index.html` lädt jede mit einem eigenen `<link>`, `sw.js` legt sie für den Offline-Betrieb ab. Die Reihenfolge ist in beiden gleich und zählt, weil bei gleich starken Regeln die spätere gewinnt.

| Datei | Inhalt |
|---|---|
| `grundlagen.css` | Farben und Schrift (`:root`, hell und dunkel), Grundregeln für die ganze Seite, Hilfsklassen |
| `bausteine.css` | Alles, was an mehreren Orten gleich aussieht: Knöpfe, Eingabefelder, runder Abhak-Knopf, Fortschrittsring, Planungsschalter an To-Dos und Karten, Hauptschalter „Planungsmodus“ (Bereichskopf und Tagesplan), Symbole der Kategorien, kleines Menü |
| `karten.css` | Karten und To-Dos, wie sie in Übersicht und Tagesplan gleich aussehen: Grundform, Themenkarte, To-Do-Zeile, Ketten, Listen, gespiegelte, wiederholte und getimte To-Dos, Markierungen, „+“-Linien, Bearbeitungsmodus, Erledigtes |
| `seitenrahmen.css` | Kopfzeile, Umschalter Übersicht / Tagesplan, Menü der App mit Synchronisation, Pfeil beim Nachladen, Hinweis unten („Rückgängig“) |
| `eingabe.css` | Neue To-Dos eingeben: Schnelleingabe unten (Handy), runder „+“-Knopf (Desktop), Menü am „+“, Feld „Neues To-Do“ am Ende einer Spalte |
| `uebersicht.css` | Übersicht: Bereiche, Kopf eines offenen Bereichs, Filter, Kategorie-Navigation, Kategorie-Spalten, Abschnitte, Umbenennen |
| `tagesplan.css` | Tagesplan: Rahmen, Kopf, Tagesspalten und was an Karten nur dort anders ist |
| `fokus.css` | Fokusmodus |
| `notizpanel.css` | Notizpanel am unteren Bildschirmrand (`js/app/18-notizpanel.js`) |
| `popups.css` | Popups und Overlays: Grundform, Overlay hinter ⋯, Auswahlzeilen, „Neues To-Do“, Markierungen, Freischaltung, weitere Popups |
| `seitenpanel.css` | Seitenpanel am Desktop, Test (`js/app/19-seitenpanel.js`), Overlays als Seitenpanel und das Menü ⋯ darin (`js/app/22-menuepanel.js`) |
| `ziehen.css` | Ziehen mit Maus oder Finger (spät geladen, damit Gezogenes über allem liegt) |
| `anleitung.css` | Bedienungsanleitung mit den animierten Beispielbildern |

Jede Datei ist innen in Abschnitte gegliedert (`/* ---------- Titel ---------- */`), jeder Abschnitt sagt in einem kurzen Kommentar, wofür er da ist.

**Regeln:**

- **Gleiches steht an einem Ort.** Ein Element, das an mehreren Stellen vorkommt (z. B. der Planungsschalter in Übersicht und Tagesplan), steht mit allen seinen Varianten in `bausteine.css` oder, wenn es zu Karten gehört, in `karten.css`. Die Ortsdateien enthalten nur, was an diesem Ort anders ist.
- Neue Regeln zum passenden Abschnitt stellen, nicht ans Ende einer Datei.
- Eine neue CSS-Datei in `index.html` **und** in `FILES` in `sw.js` eintragen, an derselben Stelle der Reihenfolge.

Wenn eine Änderung trotzdem nicht wirkt, hilft im Browser Rechtsklick → „Untersuchen“: Dort sieht man, welche Regel gewinnt und in welcher Datei und Zeile sie steht.

## Speichern und Synchronisation

**Speichern (`js/store.js`, `PowerStore`):** `save()` in `js/app/03-speichern.js` ruft nur `PowerStore.write(state)` auf, `load()` nur `PowerStore.read()`. Sonst fasst niemand den `localStorage` mit der Liste an. Bei jedem Schreiben zerlegt der Speicher die Liste in Einträge (jedes To-Do, jeder Bereich mit seinen Kategorien, jeder Eintrag in `inbox`, die Reihenfolge der Bereiche, jedes andere Feld der obersten Ebene) und vergleicht Fingerabdrücke. Geänderte Einträge bekommen die aktuelle Zeit, verschwundene einen Löschvermerk (Schlüssel `powerliste-sync-stand`). Deshalb muss der Rest der App nie an Zeitstempel denken: einfach wie immer `state` ändern → `save()` → `render()`. Auch `state = …` (Rückgängig, Sicherung laden, Beispiel wiederherstellen) funktioniert, weil nur der Unterschied zählt. Einzige Ausnahme: Was die App von selbst ändert (Tageswechsel, wiederholte To-Dos beim Öffnen, Umstellen alter Daten), speichert sie mit `save(true)`. Solche Änderungen zählen nur 1 ms neuer als der Stand davor. Sonst würde ein Gerät, das tagelang zu war, beim Öffnen seinen alten Stand als neueste Änderung ausgeben und auf dem Handy Abgehaktes wieder öffnen.

**Synchronisation (`js/sync.js`, `PowerSync`):** Ist sie eingerichtet (Menü ⋯ → Synchronisation), holt sie die Datei `power-liste.json` aus dem privaten Repo, entschlüsselt sie (AES-GCM 256, Schlüssel per PBKDF2-SHA256 mit 600.000 Durchläufen aus dem Passwort, Salz steht in der Datei), führt sie mit `PowerStore.merge` zusammen (pro Eintrag gewinnt die neuere Änderung, Löschvermerke gewinnen gegen ältere Änderungen) und schreibt sie verschlüsselt zurück, wenn sich etwas geändert hat. Schreiben zwei Geräte gleichzeitig, lehnt GitHub das zweite ab (`sha` passt nicht) und der Abgleich beginnt von vorn. Ist gerade ein Popup offen, wird gezogen oder getippt, wartet der Abgleich mit dem Anzeigen (`isBusy`). Ohne Einrichtung macht `js/sync.js` keinen einzigen Netzwerkaufruf.

**Schutz vor Datenverlust:** Liste und gemerkter Stand (`powerliste-sync-stand`) liegen getrennt im `localStorage` und können auseinanderlaufen (Liste weg oder kaputt, zweites Fenster mit altem Stand, Speicher voll). Deshalb gilt:
- Ein Löschvermerk entsteht nur, wenn etwas verschwindet, während die App läuft (`track`), nie beim Laden. `PowerStore.read()` gleicht beides ab (`reconcile`): Fehlendes wird vergessen, Abweichendes verliert gegen die anderen Geräte. Fängt `load()` mit den Beispieldaten an, sagt es das mit `PowerStore.begin()`; eine unlesbare Liste liegt danach unter `powerliste-unlesbar`.
- Scheitert `applyState`, wird auch der gemerkte Stand zurückgesetzt (`PowerStore.mark`).
- Würden mindestens fünf und dabei wenigstens die Hälfte der offenen To-Dos verschwinden (`PowerStore.bigLoss`), hier oder im Repo, hält der Abgleich an (Fehler `schwund`) und schreibt nichts, bis im Popup „Alles behalten“ (`keepAll`) oder „Löschen ist gewollt“ gewählt ist.
- Wer in Tests den `localStorage` direkt ändert, stellt genau so ein Auseinanderlaufen nach. Normale Änderungen laufen über `state` und `save()`.

**Geteilte Kategorien (`js/teilen.js`, `PowerTeilen`; Popups und Rückfragen in `js/app/21-teilen.js`):** Eine Verbindung (`state.verbindungen`: gemeinsames Repo, eigener Token, Schlüssel) gehört zu einer anderen Person. Eine geteilte Kategorie trägt `geteilt` (Kennung der Freigabe) und `mit` (ID der Verbindung). Sie bleibt ein normaler Teil der eigenen Liste, liegt also weiter im eigenen Repo, und wird zusätzlich mit `geteilt-<Kennung>.json` im gemeinsamen Repo abgeglichen. `teilen.json` dort enthält die Namen der Personen und die Freigaben. Wichtig:
- **Mehrere Zeiten je To-Do:** In einer Freigabe hat jeder Eintrag Änderungszeiten je Gruppe (`GRUPPEN` in `js/store.js`): Inhalt, Erledigt, Platz, Privates, dazu jeder Punkt einer Liste. So bleibt beides, wenn eine Person abhakt und die andere den Titel ändert. Die Gruppe `p` (Tagesplan, Markierungen, eigener Ort …) verlässt nie das eigene Repo. **Ein neues Feld gilt als Inhalt und wird geteilt.** Soll es privat sein, gehört es in `GRUPPEN.p`.
- **Geteilte Themenkarten** tragen `geteilt` und `mit` an der Karte selbst. Die Freigabe besteht aus der Karte und ihren To-Dos (`places(state).cards`). Liegt die Karte in einer geteilten Kategorie, gilt trotzdem ihre eigene Freigabe. Ort, Reihenfolge und Backlog folgen aus der eigenen Liste und gehen nicht ins gemeinsame Repo (`KARTE_PRIVAT`), sonst schrieben sich zwei Listen mit verschiedenen Regeln am Ort (Sammlung, Bibliothek) endlos um. Solange sie geteilt ist, bleibt sie eine Themenkarte mit Kopf, und nichts rutscht von selbst herunter (`sortRegular`).
- **Neue IDs an der Grenze:** Kommt ein To-Do in eine Freigabe hinein oder heraus, vergibt `ordneGeteiltes` (in `save()`) eine neue ID. Sonst träfe der Löschvermerk am alten Ort auch das To-Do am neuen. Wer eine ID über ein `save()` hinweg behält, holt das To-Do mit `getTask`.
- **Was nie zur anderen Person geht:** Verschwindet eine geteilte Kategorie als Ganzes (gelöscht, Sicherung geladen), entstehen im gemeinsamen Repo keine Löschvermerke. „Sicherung laden“ und „App komplett leeren“ lassen Geteiltes stehen (`mitGeteiltem`). `PowerStore.bigLoss` hält den Abgleich je Freigabe an.
- **Herausziehen** ist schon passiert, wenn die Rückfrage kommt (`frageHerausgezogen`). Bis zur Antwort geht nichts ins gemeinsame Repo. „Für beide löschen“ löscht bei der anderen Person erst nach ihrem Ja (`fremdGeloescht`).
- **Zugänge** stehen nur in der Liste und im eigenen, verschlüsselten Repo. Sicherungen und „Daten kopieren“ lassen sie weg (`ohneZugaenge`).
- **Ältere Fassungen der App** kennen mehrere Zeiten nicht. Sobald eine Liste Geteiltes enthält, schreibt `seal` deshalb Format 3 (mit einer geteilten Themenkarte 4), und sie halten an, bis sie neu geladen sind.

**Frühere Stände (`js/app/20-rueckholen.js`):** Jeder Abgleich, der etwas ändert, ist ein Commit im Daten-Repo. `PowerSync.history` liest daraus nur, ein Tag ist der letzte Commit dieses Tages. Zusätzlich vergleicht `PowerStore.write` bei jedem Speichern die IDs der To-Dos mit dem vorigen Stand. Fehlen fünf oder mehr, kommt die alte Liste in die IndexedDB `powerliste-kopien` (die letzten zehn), nicht in den kleinen `localStorage`. Zurückgeholtes ist eine normale Änderung von Hand und geht so auch auf die anderen Geräte. Die Tage stehen aufgeklappt in „Datensicherung“ (`settingsDialog`) und laden erst beim Aufklappen, der gewählte Stand ist eine eigene Seite. Am Desktop bleibt die Liste neben dem Panel sichtbar, bedienen lässt sie sich erst wieder nach dem Schließen, damit sie sich beim Auswählen nicht ändert.

**Kurzbefehle:** `save()` ruft außerdem `syncShortcuts()` auf. Das legt die Bereiche (ID und Name) als `./kurzbefehle.json` in den Cache `kurzbefehle-powerliste`, aber nur, wenn sie sich geändert haben. `sw.js` baut daraus beim Ausliefern von `manifest.webmanifest` die `shortcuts` (die ersten vier Bereiche, je ein Link `./?neu=<ID>`). Ohne Service Worker gilt der feste Kurzbefehl „Neues To-Do“ aus der Datei. Beim Start liest `takeNeuLink()` den Parameter, nimmt ihn aus der Adresse, und `openNeuFromLink()` öffnet die Schnelleingabe (Handy) bzw. die Zeile am runden „+“ (Desktop) für die Sammlung des Bereichs.

Im Selbsttest (App im Rahmen von `tests/test.html`) schreibt der Speicher nichts mit und die Synchronisation ist aus, auch wenn sie im selben Browser eingerichtet ist.

Gespeichert auf dem Gerät (`localStorage`): `powerliste-pause-timer` (Endzeit des Timers im Pausenscreen), `powerliste-pause-uhr` (Uhr dort ausgeblendet), `powerliste-notiz-klein` (Notizpanel eingeklappt), `powerliste-notizhoehen` (von Hand aufgezogene Höhe des Notizfelds im Seitenpanel, je To-Do, Themenkarte, Kategorie oder Bereich), `powerliste-spalte` (zuletzt sichtbare Kategorie-Spalte), `powerliste-sync` (Repo, Token, abgeleiteter Schlüssel, Salz, letzter Abgleich), `powerliste-sync-stand` (Änderungszeiten), ggf. `powerliste-vor-sync` (Liste von vor dem ersten „Übernehmen“).

## Lokal starten

```
python3 -m http.server 8000
```

im Projektordner ausführen und <http://localhost:8000> öffnen. Nur `index.html` doppelklicken geht auch, dann laufen aber Service Worker und Installation nicht.

Tipp: Beim Entwickeln in den Entwicklertools des Browsers unter „Anwendung“ bzw. „Application“ → „Service Workers“ den Haken „Update on reload“ setzen. Sonst zeigt der Browser womöglich noch die alte Fassung aus dem Offline-Cache.

Die eigenen Daten im Browser zurücksetzen: Entwicklertools → „Anwendung“ → „Local Storage“ → Eintrag `powerliste-b-v1` löschen, oder in der App Menü ⋯ → Datensicherung → „App komplett leeren“.

## Testen

**Selbsttest (automatisch):** Die App lokal starten (siehe oben) und <http://localhost:8000/tests/test.html> öffnen, dann „Test starten“. Die Seite klickt die App in einem Rahmen durch: anlegen (auch mit „+“ in einer Spalte), abhaken, Rückgängig, Planungsschalter, Reihenfolge in Heute, Spalten umsortieren, Backlog, Modi Übersicht/Startklares/Heute, Schalter „Planen“, Löschen (in Startklares, in Heute, Fokusmodus und Übersicht), Fokusmodus, Sicherung speichern und laden (auch alte und kaputte Dateien). Grün = in Ordnung, rot = mit Grund, was nicht geklappt hat. Die eigene Liste wird vorher gesichert und danach wiederhergestellt. Den Tab während des Tests nicht schließen.

Einen neuen Test ergänzen: in einer eigenen Datei in `tests/faelle/` einen Block `test('Name', async () => { … })` schreiben (siehe `tests/faelle/README.md`); `tests/test.html` lädt sie mit. Mit `click('css-selektor')` klicken, mit `saved()` den gespeicherten Zustand lesen, mit `expect(bedingung, 'Fehlertext')` prüfen.

**Synchronisation mit zwei Geräten (optional, braucht Node.js und Playwright):** `node tests/sync-zwei-geraete.js .` im Projektordner. Spielt zwei getrennte Browser mit einem nachgebauten GitHub durch: Verbinden, falsches Passwort, Übernehmen, gleichzeitige Änderungen, Löschen, neue Felder, Konflikt beim Schreiben, abgelaufener Schlüssel, offline, Sicherung laden, ein Gerät tagelang zu, Trennen, öffentliches Repo, geteilte Kategorie mit zwei Personen (Teil 22 und 23), geteilte Themenkarte (Teil 24, mit `BILDER=ordner` auch Bildschirmfotos). Echte Zugangsdaten braucht er nicht.

**Von Hand** (was der Selbsttest nicht kann):

1. Beide Tabs ansehen: Übersicht (Schalter „Machbar“ an und aus) und Heute. Sieht alles aus wie vorher?
2. In „Heute“ eine Karte am Griff ziehen und die Reihenfolge ändern.
3. Mit Schalter „Machbar“ an eine Karte am Griff ins Backlog, auf einen Knopf der Kategorie-Navigation und auf einen anderen Bereich ziehen.
4. In der Übersicht Äste auf- und zuklappen. Ein Unter-To-Do am Griff hoch/runter ziehen (Reihenfolge) und nach rechts/links (Ebene). Die farbige Linie zeigt, wo es landet.
5. Eine Kategorie-Spalte am Griff im Spaltenkopf ziehen (am Rand scrollt es seitlich mit). Nach dem Neuladen bleibt die Reihenfolge.
6. Fenster schmal ziehen (Handy-Breite): nichts ragt seitlich heraus, Kategorien lassen sich wischen.
7. Offline: Seite laden, dann in den Entwicklertools unter „Netzwerk“ auf „Offline“ stellen und neu laden. Die App muss erscheinen.
8. Entwicklertools → „Konsole“: Es dürfen keine roten Fehler stehen.

## Kommentare

Kommentare im Code beschreiben, wie es **jetzt** ist und warum. Versionsnummern („1.4.1:“) und Geschichte („vorher war es …“) gehören nicht hinein, die stehen in den Commits und Pull Requests auf GitHub. Wer etwas ändert, passt den Kommentar daneben an, statt einen neuen dazuzuschreiben.

## Versionsnummer und Änderungsliste: macht das Mergen

Installierte Apps holen sich neue Dateien erst, wenn sich der Service Worker ändert. Deshalb bekommt jede Änderung an App-Dateien eine neue `VERSION` in `sw.js` (und dieselbe `APP_VERSION` in `js/app/01-grundlagen.js`).

**Das macht niemand mehr von Hand.** Nach jedem Merge in `main` erhöht `.github/workflows/nach-dem-mergen.yml` die Version in beiden Dateien, trägt die Notiz des Pull Requests oben in die Liste in `README.md` ein und hängt die neue Version an den Titel des Pull Requests. So ändern offene Pull Requests weder die Versionszeilen noch denselben Anfang der Liste und stoßen dort nicht mehr zusammen.

In einem Pull Request also:

1. `VERSION`, `APP_VERSION` und die Liste in `README.md` **nicht** anfassen, auch nicht im Titel des Pull Requests.
2. Stattdessen eine eigene Datei in `aenderungen/` anlegen (Aufbau siehe `aenderungen/README.md`): erste Zeile `stufe: neu` (neue Funktion) oder `stufe: fix` (Korrektur, Feinschliff), danach der Eintrag mit `{version}` als Platzhalter.
3. Neue Tests als eigene Datei in `tests/faelle/` statt ans Ende von `tests/test.html` (siehe `tests/faelle/README.md`).
4. Neue Dateien unter `js/app/` weiterhin in die Liste `FILES` in `sw.js` eintragen.

Reine Änderungen an Kommentaren, Dokumentation oder Tests bekommen keine neue Version.

**Nach dem Mergen** bringt derselbe Ablauf alle anderen offenen Pull Requests auf `main` automatisch auf den neuen Stand (Knopf „Update branch“). Klappt das nicht ohne Konflikt, bekommt der Pull Request das Label **Konflikt**; dann den Konflikt im Branch lösen (`git fetch origin main && git merge origin/main`). Wer gerade an so einem Branch arbeitet, holt vor dem nächsten Push die neuen Commits (`git pull`).

Pull Requests am besten einzeln nacheinander mergen und kurz warten, bis der Lauf „Nach dem Mergen“ unter „Actions“ fertig ist (etwa eine halbe Minute).

## Arbeitsweise mit GitHub

- `main` ist der Stand, der gilt. Änderungen nie direkt auf `main`, sondern auf einem eigenen Branch.
- Branch anlegen → ändern → Pull Request öffnen → ansehen und prüfen → mergen.
- Kleine Änderungen gehen auch im Browser: Im Repository auf GitHub die Taste `.` drücken öffnet einen Editor (github.dev), in dem man Dateien ändern und als neuen Branch speichern kann.
- Vorschau einer Änderung vor dem Mergen: Sobald die App bei Netlify oder Cloudflare Pages hängt (siehe README, „Hosting“), bekommt jeder Pull Request automatisch einen eigenen Vorschau-Link. Bis dahin: Branch lokal starten wie oben beschrieben.
