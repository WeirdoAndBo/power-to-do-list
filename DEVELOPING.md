# Entwickeln an der Power-Liste

Diese Anleitung ist für Menschen, die HTML, CSS und JavaScript können und die App verstehen oder ändern wollen. Für die Bedienung der App siehe [README.md](README.md).

## Auf einen Blick

- Keine Werkzeuge nötig: kein Build, kein npm, keine Bibliotheken. Datei ändern, Browser neu laden, fertig.
- Die ganze Logik steht in **`js/app.js`**, die ganze Gestaltung in **`css/app.css`**. Laden und Speichern stehen in **`js/store.js`**, die Synchronisation zwischen Geräten in **`js/sync.js`** (siehe unten).
- Der Zustand der App ist ein einziges Objekt `state`. Jede Änderung folgt demselben Muster:
  **`state` ändern → `save()` → `render()`**.
- Alle Ansichten sind Funktionen, die HTML als Text bauen (Template-Strings mit `` `...${wert}...` ``). Ihre Namen enden auf `Html`, z. B. `cardHtml()`. Nach jeder Änderung wird die Seite komplett neu gebaut.

## Ordnerstruktur

```
index.html             Grundgerüst: Kopfzeile, Umschalter Übersicht/Startklares/Heute, leere Container
css/app.css            Gestaltung (Farben ganz oben in :root)
js/app.js              Logik, Ansichten, Dialoge, Export/Import
js/store.js            Datenspeicher: die einzige Stelle, die die Liste liest und schreibt (PowerStore)
js/sync.js             Synchronisation über ein privates GitHub-Repo, verschlüsselt (PowerSync)
sw.js                  Service Worker: legt die Dateien für den Offline-Betrieb ab
manifest.webmanifest   Name, Farben und Icons für die Installation als App
icons/                 App-Icons
tests/test.html        Selbsttest: klickt die App automatisch durch (siehe „Testen“)
tests/sync-zwei-geraete.js  Test der Synchronisation mit zwei simulierten Geräten (Node.js + Playwright)
archiv/                ältere Prototypen, nur zum Nachschauen, werden von der App nicht geladen
```

`index.html` enthält fast keinen Inhalt. Die Container `#acc` (Hauptbereich), `#modal` (Popups) und `#toast` (Hinweis unten) werden von `js/app.js` gefüllt. Unten in `.dock` stehen der Knopf „+ Neues To-Do“ (Desktop) und die Schnelleingabe `#qbar` (Handy).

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
| Schalter „Planen“ (Heute-Schalter sichtbar, nur auf diesem Gerät) | `state.planen` (true/false, optional) | |
| Filter der Übersicht, gemerkt auch während „Heute“ (true = Nur Startklares) | `state.machbar` | |
| Aufgeklappter Bereich | `state.openCat`                       |                          |
| Zeitnah / Backlog | `karte.backlog` (die To-Dos haben eine Kopie) |                      |
| Markierungen (1.15.0) | `state.tags` (Liste `{id, name, color}`), am To-Do bzw. an der Themenkarte `task.tags` (IDs) | Anrufen, Fristen |
| Notiz (1.15.0) | `task.note` | |
| Beschreibung (1.15.0) | `bereich.desc`, `kategorie.desc` | |
| Später einsortieren | `state.inbox`                           |                          |

Achtung: `area` heißt auf Englisch zwar „Bereich“, steht hier aber für die **Kategorie**. Deshalb benutzt der Code für Bereich und Kategorie die deutschen Wörter.

## Datenmodell

Alles wird als JSON unter dem Schlüssel `powerliste-b-v1` im `localStorage` des Browsers gespeichert. Die Beispieldaten in `seed()` (Anfang von `js/app.js`) zeigen das Modell am besten.

```js
state = {
  name: 'Meine Power-Liste',        // Titel oben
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
  needs: [ids],                     // Kette/Zusammenführung: To-Dos derselben Karte direkt darüber (Enden der Zweige); andere Karten werden gespiegelt
  ready: 'yes' | 'no',              // optional, 1.8.5: Machbar von Hand (fehlt = automatisch), nur Anzeige
  soft: [],                         // früher „würde nur helfen“, seit Version D immer leer
  done: false, doneAt: null,
  today: false,                     // steht in „Heute“
  todayBy: null,                    // wurde mit diesem To-Do nach „Heute“ mitgenommen
  todayOrder: 3,                    // Reihenfolge in „Heute“
  backlog: false,                   // Kopie von karte.backlog
  cat: null, area: null, goal: false // alte Felder, bei To-Dos auf Karten immer leer
}
```

**Karten und Ketten (Version D):** Eine Karte ist ein Thema mit mehreren To-Dos, das erste oben. Hat ein To-Do das To-Do direkt darüber in `needs`, hängt es daran: senkrechte Linie zwischen den Häkchen, und es ist ausgegraut, bis das darüber erledigt ist („davor“/„danach“). Ohne diese Verbindung ist es **parallel**. Weitere `needs` (auch auf andere Karten) sind „Erst freischalten nach …“ aus dem Stift. Ein To-Do ist **startklar**, wenn keines seiner `needs` mehr offen ist (`openNeeds(task)` ist leer). Erledigte To-Dos verschwinden von der Karte nach „Erledigt“.

`normalizeCards()` läuft bei jedem `save()`: To-Dos ohne Karte (z. B. aus älteren Popups oder alten Daten) bekommen eine (`adoptLoose`, das bisherige Haupt-To-Do wird das letzte der Kette), leere Karten ohne Kopf verschwinden, Plätze werden durchgezählt.

**„Heute“ und der Tageswechsel:** Ein Tag beginnt um 4 Uhr (`dayStart()`). Beim Öffnen und beim Zurückkehren zur App prüft `startNewDayIfNeeded()`, ob ein neuer Tag begonnen hat, und setzt dann bei allen To-Dos `today` zurück, außer der Schalter „Jeden Tag leeren“ in „Heute“ ist aus (`state.dailyReset === false`). Nichts wird gelöscht.

**Neue Felder und die Synchronisation:** Neue Felder an To-Dos, Bereichen, Kategorien oder ganz oben in `state` werden automatisch auf andere Geräte mitgenommen, ohne dass man etwas tun muss. Nur wenn ein Feld pro Gerät bleiben soll (wie `view` oder `openCat`), gehört es in `LOCAL_ONLY` in `js/store.js`. Ist das neue Feld eine Sammlung von Dingen mit eigener `id` (wie `state.inbox`), sollte es in `COLLECTIONS` eingetragen werden, damit gleichzeitige Ergänzungen auf zwei Geräten zusammengeführt werden.

**Datenstruktur ändern:** `FORMAT` in `js/app.js` erhöhen und in `migrate()` ergänzen, wie alte Daten umgebaut werden. Sonst gehen bei bestehenden Nutzer*innen Daten kaputt. Auch `readBackup()` prüft neue Felder, falls sie IDs enthalten.

## Wo steht was in `js/app.js`

Die Datei ist in Abschnitte gegliedert, erkennbar an Kommentaren mit `----------`. Am besten im Editor nach dem Funktionsnamen suchen.

| Was                                    | Funktion(en)                                   |
|----------------------------------------|------------------------------------------------|
| Laden, Speichern, Beispieldaten        | `load`, `save`, `seed`, `migrate` (lesen und schreiben selbst: `PowerStore.read/write` in `js/store.js`) |
| Synchronisation                        | `PowerSync.init(...)` am Ende von `js/app.js`, alles andere in `js/sync.js` |
| Neuer Tag (4 Uhr)                      | `dayStart`, `startNewDayIfNeeded`              |
| Wer gehört zu wem                      | `goalsOf`, `taskAndAllBefore`, `parentsOf`, `openNeeds`, `pathsToGoals` |
| In welchem Bereich/welcher Kategorie   | `bereicheOf`, `kategorieIn`, `isIn`, `placeOf` |
| Wohin Neues ohne genaue Kategorie kommt | `eingangOf(bereich)`: sichtbare Sammlung, sonst erste sichtbare Spalte. Gilt für Schnelleingabe, runden „+“-Knopf, Eingabe im Tagesplan und Ziehen auf eine Bereich-Leiste |
| Eintragen aus einem Eingabefeld | `enterEntry(input, place)` für alle vier Felder (Schnelleingabe `quickAdd`, runder Knopf `fabAdd`, Spaltenende `colNewAdd`, Tagesspalte `dayNewAdd`); Platz in der Spalte `entryPrio`, Frage nach dem Bereich `askBereich` |
| Tab „Heute“                            | `heuteViewHtml`, `setToday`, `saveDayOrder`    |
| Schalter „Machbar“                     | `machbarSwitchHtml`, `setMachbar`; Spalten: `machbarColumnHtml`, `cardHtml`, `backlogRowHtml` |
| Karten ziehen (Reihenfolge, andere Kategorie) | Abschnitt „Ziehen“ Nr. 3 (`dragCard`, `dropItems`), `dropCard` speichert die Reihenfolge über `prio` |
| Ziehen, wo man anfasst (ohne Griffe)   | Abschnitt „Ziehen“ Nr. 6: `dragTargetAt` wählt `dragTodo`/`dragDayCard`/`dragCard`/`dragColumn`; Handy: `HOLD_MS` halten. Griffe (`.cgrip`, `.colgrip`) nur noch für die Tastatur |
| Text direkt bearbeiten, Mülleimer | Gemeinsamer Kern `editInPlace` (Enter/Escape/Tippen daneben, ⋯ und Mülleimer). Benutzt von `startRename` (To-Do), `startItemEdit` (Listenpunkt), `startHeadEdit` (Kartenthema) und `renameInPlace` (Bereich, Kategorie) |
| Bereiche und Kategorien (Akkordeon)    | `bereichBarHtml`, `bereichOpenHtml`, `bereichDialog`, `kategorieDialog` |
| Reihenfolge der Bereiche (offener oben, Ziehen) | `displayedBereiche`, `moveBereich`, `dragBereich` (Abschnitt „Ziehen“ Nr. 4b), langes Drücken über `headPress` |
| Kategorie-Navigation (Knöpfe über den Spalten) | `subtabs` in `bereichOpenHtml`, `goToColumn` (Sprung + Aufleuchten), `markCurrentTab`; am Handy (bis 600 px) stattdessen die runden Pfeile `.qarrow` der Schnelleingabe: kurz = `quickStep`, lang = `openKatMenu` (Menü `.ctxmenu`). Die alten Pfeile `.colarrow` sind am Handy ausgeblendet |
| Bereichskopf am Handy (Name = bearbeiten, „Bereich löschen“) | `.ctm` in `bereichOpenHtml`, `startBereichRename`, `deleteBereich`; Farbe im Overlay `bereichActions` |
| Text nur am Desktop / nur am Handy (z. B. kein „zeitnah“ am Handy) | `wideNarrow()` mit den CSS-Klassen `.wide`/`.narrow` |
| Kategorie-Spalten umsortieren          | `moveKategorie`, Ziehen am Griff (`.colgrip`, Abschnitt „Ziehen“), Pfeiltasten, „Nach links/rechts“ in `kategorieDialog` |
| Ganze Seite neu aufbauen               | `render`                                       |
| Popup und Hinweis unten                | `modal`, `buttonHtml`, `toast`                 |
| Zurück-Taste am Handy: schließt Popup, sonst „App verlassen?“ bei Doppeldruck | `armExitGuard` (Verlaufseinträge „base“/„home“), `syncBackGuard` („popup“), `popstate`-Listener, `backAtHome`, `askLeave` |
| Handy: Schnelleingabe unten            | `#qbar` in `index.html`; `updateQuickBar` (Hinweistext mit Ziel), `quickStep`, `setQuickOpen`, `quickAdd` (Enter, „+“ `.qadd` oder Haken `.qok`), `closeQuickOptions`; beim Tippen weicht das „+“ links dem Haken rechts (`syncQuickTyping`, Klasse `.qtyping`); Toast steht über der Leiste (`--dockh`, `syncDockHeight`). Tastatur: `interactive-widget=resizes-visual` im Viewport-Tag (Seite wird nicht neu angeordnet), `placeDockAboveKeyboard` schiebt Leiste und Popups per `visualViewport` über die Tastatur (`--kb`). Nicht `overlays-content`: dann meldet Android die Tastatur nicht |
| Handy: Popup „Neues To-Do“ für mehrere | `newTasksDialogMobile` (wird von `newTaskDialog` bei `isNarrow()` aufgerufen), Zeilen `.mrow`, Karten `.mcard`, `mAdd` (davor/danach), `mReadCards` |
| Handy: leere Spalte „+ Neue Kategorie“ | `.coladd` am Ende von `bereichOpenHtml` (Desktop: ausgeblendet) |
| Handy: Kartenkopf und Haupt-To-Do in einer Zeile | nur CSS (`.chead`/`.cbody` mit `display:contents`, Reihenfolge per `order`, Abschnitt 1.0.38 in `app.css`); Menü per langem Drücken: `end` im Abschnitt „Ziehen“ Nr. 6 |
| Handy: Bereichskopf mit Pfeil im Kreis, Bearbeiten per langem Drücken | `bereichOpenHtml` (`.cdot` mit `data-act="opencat"`), `bereichBarHtml` (`.cball`); Langdruck: `headPress` neben den Pfeil-Handlern, öffnet `bereichDialog`; CSS-Abschnitt 1.0.40 |
| Abhaken (ohne Popup danach)            | `toggleDone`                                   |
| Version D: Karte zeichnen              | `todoCardHtml`, `todoItemHtml`, `todoRowsHtml`, `visibleTodos`; Spalte: `cardColumnHtml`; Heute: `heuteViewHtml` |
| Version D: Karten-Daten                | `cardOf`, `todosOf`, `chainPrev`/`chainNext`, `hookTodo` (davor/danach/parallel/at), `unhook`, `insertTodo`, `moveTodo`, `todoToNewCard`, `normalizeCards`, `adoptLoose` |
| Version D: Bearbeitungsmodus (Doppeltipp) | `startRename` (mit „+“-Linien `.eline`), `openTodoInsert`; Kopf: `startHeadEdit`, `removeHead`; Menü ⋯: `cardActions` |
| Version D: To-Do ziehen                | `dragTodo` (Abschnitt „Ziehen“ 5b); Karte ziehen am farbigen Rand oben (`.cprog`) über `dragCard` |
| Version D: Kette ein-/ausklappen       | `foldOpen`, `toggleFold`, `toggleFoldSoon`     |
| Version D: „Erst freischalten nach …“  | `connectionsBodyHtml`, `linkExisting`, `unlockAfter` |
| Listen („Liste: …“)                    | `LIST_PATTERN`, `isList`, `shownTitle`, `listHtml`, `startItemEdit`; optionales Feld `task.list = [{ id, t, done }]` (Datenformat bleibt 1) |
| Listen ein-/ausklappen (einmal auf den Titel tippen) | `toggleListFold` (wartet `DOUBLE_TAP_MS`, damit Doppeltipp weiter bearbeitet), Pfeil `.lfold` in `titleHtml`; optionales Feld `task.listClosed` |
| „Heute“: Kopf der Karte klein unter dem To-Do | `headLabelHtml` (`.hlabel`), über `todoRowsHtml(…, withHead)` |
| Listenpunkte ziehen (Reihenfolge)      | `dragListItem` (Abschnitt „Ziehen“ Nr. 2b), `moveListItems`; offene bleiben bei offenen, erledigte bei erledigten |
| Tastatur-Eingabetaste überall „Fertig“ | `setDoneKeys` + `MutationObserver` im Abschnitt „Start“ setzt `enterkeyhint="done"` an jedes Textfeld (ein freies Wort wie „OK“ erlaubt der Browser nicht) |
| Schalter „Jeden Tag leeren“ in Heute   | `dailyResetOn`, `startNewDayIfNeeded`, `data-act="dailyreset"`; optionales Feld `state.dailyReset` (fehlt = an) |
| Kategorie-Spalten enden über der Leiste unten | `fitColumns` setzt `--colmax` (Fensterhöhe minus Oberkante der Spalte minus Leiste, mindestens 300 px); CSS-Abschnitt „version-d“ in `app.css`; `render` merkt sich `scrollTop` jeder Spalte, beim Ziehen scrollt `dragScrollY` (aus `startDrag`) |
| Handy 1.1.2: Name der Liste nur bei zugeklappten Bereichen, sonst Umschalter oben; andere Bereiche ausgeblendet | `body.compact` (gesetzt in `render`), CSS-Abschnitt „Version D 1.1.2“ in `app.css` |
| Handy 1.1.3: Name der Kategorie oben in der Spalte, bleibt beim Scrollen stehen | `.colhead` mit `position: sticky`, CSS-Abschnitt „Version D 1.1.3“ |
| Wolke der Synchronisation im Menü ⋯ (nicht mehr oben) | `openAppMenu` kopiert das Symbol aus dem ausgeblendeten `#syncSlot` (`renderStatus` in `js/sync.js`) |
| Handy 1.1.2: Spalte reicht immer bis an die Leiste unten | `fitColumns` (`DOCK_OVERLAP`), `height: var(--colmax)` |
| Handy 1.1.2: keine Hinweise nach Änderungen | `toast(text, withUndo, important)`: am Handy nur mit `important` |
| Kette auf-/zuklappen (einmal auf das To-Do tippen) | `foldButtonHtml` (`.fcount` hinter dem Text), `toggleFoldSoon` |
| Menü ⋯ beim zweiten Tippen schließen | `openPopMenu` / `popMenuKey`, `pointerdown`-Listener |
| Heute-Schalter am Kopf einer Karte | `todoCardHtml` (`todaySwitchHtml(card)`), Feld `karte.today`; erscheint (noch) nicht in „Heute“ |
| 1.2.0 Desktop wie Handy: Aussehen       | CSS-Abschnitt „Version D 1.2.0“ am Ende von `app.css` (`@media(min-width:601px)` für das Aussehen, `@media(hover:hover)` für Drüberfahren) |
| 1.2.0 Bedienung nach Eingabegerät       | `isTouch()` (kein Drüberfahren = Finger) neben `isNarrow()` (Breite). Gesten fragen `isTouch()`, das Aussehen `isNarrow()` |
| 1.2.0 Mehrere Bereiche offen (Desktop)  | `openBereichIds`, `makePrimaryBereich`, `setOpenMore`, `toggleBereich`; Feld `state.openMore` (LOCAL_ONLY). Der erste offene Bereich (`state.openCat`) hat die Spalten mit `id="cols"` |
| 1.2.0 Ziel der Schnelleingabe am Desktop | `deskTarget`, `currentPlace`, `markQuickTarget` (Klasse `.qtarget`) |
| 1.2.0 Rechtsklick, Doppelklick, Tastenkürzel | Abschnitt „1.2.0, Desktop: Rechtsklick, Doppelklick, Tastenkürzel“: `openContextMenu`, `todoContextMenuHtml`, `cardMenuItemsHtml`, `todoKey`, `SHORTCUTS`, `shortcutsDialog` |
| 1.3.0 Desktop: Aussehen | CSS-Abschnitt „Version D 1.3.0“ ganz am Ende von `app.css` |
| 1.3.0 Randpfeile, Linie für neue Kategorie | `deskStepColumn`, `deskGoColumn`, `showColIns` (`data-act="newsubat"`, `kategorieDialog(bereichId, null, afterId)`), Klassen `.near-l/.near-r` |
| 1.4.0 „+“-Linien beim Drüberfahren | `deskHover`, `rowSpot` (davor/danach/parallel an To-Dos), `gapSpot` (zwischen Karten), `setHot` legt eine schwebende Linie `.rowins` in die Spalte (`data-act="hline"` bzw. `"rowroot"`), `ROW_BAND` = Zwischenraum |
| 1.4.0 Runder „+“-Knopf rechts unten | `#fab` in `index.html`; `setFabOpen`, `fabRowsHtml`, `fabPlaceOf` (Sammlung, sonst erste Spalte), `fabAdd`, `syncFabTyping`; ersetzt am Desktop in der Übersicht die Schnelleingabe (CSS „Version D 1.4.0“) |
| 1.3.0 Feld „+ Neues To-Do“ am Spaltenende | `colNewHtml` (`<label class="colnew">`, `.colnewin`, Haken `.cnok`), `colNewAdd` |
| 1.3.0 Ziel der Schnelleingabe | `deskSyncTarget` (erste sichtbare Spalte des Bereichs oben), ersetzt das Anklicken einer Spalte |
| 1.5.0 Einstellungen von „Heute“ (Liste leeren, Planungszeitraum), Tagesschalter, Abschnitte pro Tag | `heuteSettingsDialog`, `heuteClear`, `planDaysSetting`, `planWindow`, `todayKey`, `shownDayOf`, `lastClearMoment`, `startNewDayIfNeeded`; Schalter: `todaySwitchHtml`, `toggleToday`, `openDayPicker`, `setToday(id, on, day)`; Feld `task.todayDay`; CSS „Version D 1.5.0“ |
| 1.6.1 Tagesplan: Spalten pro Tag, „Morgen“ mit heute, Nicht Erledigtes übertragen | Spalten: `heuteViewHtml` (`.dcol`, `.dcards`, nur wenn `isMultiDay()`), Ziehen zwischen Tagen: `dragDayCard`, `dayColumnAt`, `saveDayOrder` → `moveToDay`; Standardtag: `planDefaultDay`; Übertrag: `state.heuteCarry`, `carryOver`, `carryClearMoment`, `startNewDayIfNeeded`; Erklärung: `heuteSummaryText`; CSS „Version D 1.6.0: Tagesplan in Spalten“ |
| 1.6.3 Tagesplan: Zeitraum im Kopf, Spaltenbreite | Kopf: `heuteRangeText` / `heuteRangeHtml` (`.rlong` Desktop, `.rshort` Handy); Spalten: CSS „1.6.3: Tagesspalten so breit wie die Kategoriespalten“ (`#daylist.daycols`, Handy 100 % mit Einrasten wie `.cols`, ab 700px `minmax(300px,1fr)`) |
| 1.7.7 Tagesplan: Positionszahl pro Kette | `heuteViewHtml`: `chainHead` hängt jedes geplante To-Do unter das oberste geplante Glied seiner Kette am selben Tag (auch wenn es wartet); Abhaken: `passDayPosition` (in `toggleDone`) gibt `todayOrder` an das nächste Glied am selben Tag weiter |
| 1.7.6 Desktop: Abstand oben bei zugeklappten Bereichen | CSS „1.7.6-d“ ganz am Ende von `app.css`: `--edgegap` (= `--rim`, Rand links/rechts) als `padding-top` von `#acc`, nur wenn kein `.cat.open` darin steht und nicht in „Heute“ (`body.vheute`) |
| 1.7.2 Tagesplan: Reihenfolge und Tag per Ziehen | Reihenfolge = `task.todayOrder`, Tag = `task.todayDay` (beide werden synchronisiert). Anzeige: `dayPlanOrder` (frei nach `todayOrder`, To-Dos derselben Themenkarte am selben Tag tauschen nur ihre Plätze in Kartenreihenfolge); Speichern: `saveDayOrder` (Kopplung an die Karte nur innerhalb eines Tages). Ziehen: `dragDayCard` über `startDrag` (seit 1.8.7, Rand-Scrollen und Blättern der Tage nach `DRAG_PAGE_MS` macht das Grundgerüst; `.dragx` schaltet das Einrasten solange aus). `render` behält die seitliche Position der Tagesspalten |
| 1.8.5 Zusammenführung (Bo) | Daten: `treeifyCard` (ersetzt `linearizeCard`, aus `normalizeCards`): jedes offene To-Do wird von höchstens einem To-Do derselben Karte gebraucht (`chainNext`), kann aber auf mehrere warten (`chainPreds`, Enden der Zweige). Reihenfolge = jeder Zweig am Stück direkt über dem To-Do, das auf ihn wartet. Abzweig (zwei warten auf dasselbe): das untere wartet stattdessen auf das obere. `migrateFree` macht aus `task.free` (1.7.7) Zusammenführungen, `free` gibt es nicht mehr. Einfügen: `hookTodo` 'parallel'/'parbefore' an einem To-Do, auf das etwas wartet = weiterer Zweig (das wartende bekommt das neue in `needs`); 'before' übernimmt alle Zweige; `unhook` gibt alle Zweige weiter. Anzeige: `todoRowsHtml` baut Bäume (jede Zeile hängt an der ersten darunter, die auf sie wartet), Zweige einer Zusammenführung eine Stufe eingerückt (`.ind`, `--d`), Schienen `.rl` (`rfull`/`rtee`/`rcorner`, Spalte `--r`), CSS „Version D 1.8.5“. Spiegel sind normale Zweige (nicht mehr künstlich grau). Machbar von Hand: Feld `task.ready` ('yes'/'no'), `isWaiting` (Grau, „Nur Startklares“, Tagesplan), Auswahl in `todoActions`. Tagesplan: `chainHead` über `headAbove`/`topOf` hängt an den Zweig mit der höchsten `todayOrder`; `passDayPosition` gibt die Position erst weiter, wenn nichts anderes mehr offen ist |
| 1.8.2 Nur Ketten oder parallel (Bo) | Daten: `linearizeCard` (aus `normalizeCards`, also bei jedem Speichern, Laden, Import und Abgleich): auf derselben Karte wartet ein offenes To-Do höchstens auf das offene direkt darüber. Doppeltes fällt weg, ein Abzweig wandert samt seiner Kette ans Ende der Kette, an der er hängt, zwei Ketten, auf die ein To-Do wartet, werden eine. `soft` wird geleert. Optionales Feld `task.free` („direkt machbar“): Glied mit Linie, das nicht auf das darüber wartet; `openNeeds` lässt dann die Kettenlinie weg, und wer darunter hängt, wartet über freie Glieder hinweg bis zum nächsten normalen mit. Bei der Zusammenführung zweier Ketten bekommt jedes Glied, das vorher auf nichts davor wartete, `free`. Schalter in `todoActions`. Spiegel mit Linie nach oben sind grau (`grey` in `todoRowsHtml`). Anzeige: `todoRowsHtml` teilt die Zeilen in Ketten; innerhalb einer Kette haben alle Zeilen (auch Spiegel) eine Linie. `mirrorIds(task, aboveId, present)` spiegelt alles Offene, was in der laufenden Kette noch nicht steht (im Tagesplan also auch Glieder derselben Karte). Spiegel im Tagesplan ziehen die ganze Karte (`NO_DRAG`) |
| 1.8.7 Ziehen überall gleich | Grundgerüst `startDrag(event, options)` am Anfang des Abschnitts „Ziehen“: Schwelle `DRAG_START` (4 px), Finger halten `HOLD_MS`/`HOLD_SLOP` (auch Bereichsköpfe), Anheben (`mode: 'lift'` = Element selbst mit `.dlift` und Gleiten der anderen über `d.slide`; `mode: 'ghost'` = Schwebebild `.dragghost`, Original `.src-drag`), Ziellinie `d.showLine`, Rand-Scrollen in einer `requestAnimationFrame`-Schleife (`dragScrollY` oben/unten, `scrollX` seitlich: Handy blättert nach `DRAG_PAGE_MS` eine Spalte über `pageColumns`, Desktop gleitet), Aufräumen, Abbruch mit Esc oder `pointercancel` (`cancel`), danach kein Klick (`ignoreClicksUntil`). Die sieben Stellen (`dragTodo`, `dragCard`, `dragDayCard`, `dragColumn`, `dragBereich`, `dragListItem`, Vorher-Liste im Popup) liefern nur noch `move`/`drop`. `activeDrag` (für `isBusy`) |
| 1.8.8 Ablegen mit Lücke, Filter am Handy im Kopf | Karten (`dragCard`) und To-Dos (`dragTodo`) zwischen die Karten einer Liste: `dropGap` öffnet eine Lücke (`.dropgap`) genau dort, wo es landet; die anderen Karten gleiten über `d.slide(fn, els)` zur Seite, eine allein gezogene Karte macht ihr Platz (`.src-gone`). Gespeichert wird die Reihenfolge, die die Lücke zeigt (`dropOrder`, `sameOrder`). Wichtige Karten bleiben oben (Lücke wird begrenzt). Anfang/Ende einer Spalte: `dropZoneAt` nimmt über Spaltenkopf, „Zeitnah“, Feld „+ Neues To-Do“ und Freiraum die nächste Liste. To-Dos: `cardInZoneAt` (Lage ohne Animation, Rand `DROP_EDGE` zählt als Zwischenraum); über einer Karte bleibt die Lücke blass (`.idle`), damit nichts flackert. Ziel-Linie ohne dunklen Rand. Handy: Filter-Symbol `filterButtonHtml` (`data-act="filter"`, `setFilter`/`setView`) neben „Planung“ (Wort über dem Schalter), Zeile `.mfilter` am Handy ausgeblendet; CSS-Abschnitte „1.8.8“ |
| 1.8.9 Handy: Filtersymbol blendet die Filterzeile ein | `filterButtonHtml` rechts neben „Planen“ (`planenSwitchHtml`, Wort über dem Schalter, ohne Hintergrund). `data-act="filter"` → `toggleFilterRow`: blendet `.mfilter` ein/aus (`body.filterrow`), gemerkt nur auf diesem Gerät (`localStorage` `powerliste-filterzeile`, nicht in `state`, also nicht im Abgleich). Punkt am Symbol (`.filtered`) = „Nur Startklares“ ist an. Listen: im Pfeil-Chip (`.lchip`, `titleHtml`) steht erledigt/alle (`.lcount`) |
| 1.10.0 Wiederholte To-Dos (Bo) | Abschnitt „Wiederholte To-Dos“ nach `dayLabel`: optionales Feld `task.rep = { days: [0–6, 0 = Mo], from, end: 'never'/'count'/'date', n, until }`, dazu `task.repDone` (Tag des letzten Abhakens) und `task.repAuto` (Tag, an dem es zuletzt von selbst in den Tagesplan kam). `applyRepeats` (aus `startNewDayIfNeeded`, das das bisherige Leeren jetzt als `clearPastDays` aufruft) öffnet es am nächsten fälligen Tag wieder und legt es über `setToday` in den Tagesplan. `toggleDone` nimmt ein wiederholtes To-Do nicht aus seiner Kette. Kontur: `ICON_REPEAT_RING` in `checkButtonHtml` (`.check.rep`). Einstellen: ⋯ im Bearbeitungsmodus → „Wiederholen …“ (`repeatDialog`). Nach dem letzten Tag (`repLastDay`) ist es ein normales To-Do (`isRepeating`). CSS „1.10.0“ |
| 1.10.1 Ziehen-Vorschau, Erledigte, Wiederholungen im Mehrtagesplan (Bo) | Ziehen eines To-Dos auf eine Karte: `dropPreview` legt es zur Probe ab (`trialRun` stellt danach alle To-Dos wieder her), zeichnet die Karte mit `todoCardHtml` und zeigt diese Liste (`.dropsim`, das gezogene To-Do als `.dropph`) statt der echten (`.simhide`). Die Einrück-Bewegung (`dropIndent`) gilt jetzt pro Karte. Nur wenn das nicht geht (Kreis, zugeklappte Karte), wie bisher die Linie. Erledigte (`doneRowHtml`): ⋯ (`dmenu`) und Doppeltipp auf den Text (`dren`) öffnen `doneActions` → `todoActions` (ohne „Machbar“, mit „Wieder öffnen“) bzw. `cardActions`. Mehrtagesplanung (`heuteViewHtml`): wiederholte To-Dos an jedem späteren fälligen Tag des Zeitraums als `.rnext` (nur Anzeige). CSS „1.10.1“ |
| 1.12.1 Abgehakte Wiederholung im Mehrtagesplan (Bo) | `repeatCard` zeichnet an späteren fälligen Tagen eine offene Kopie (`fresh`) eines heute abgehakten wiederholten To-Dos; gespeichert bleibt es abgehakt. Themenkarte → Einzel-To-Do auch mit einem offenen To-Do (`changeKind`), Zähler am Pfeil (`.cfold .lcount`) = offene To-Dos |
| 1.12.0 To-Do-Arten, wiederholte Themenkarten (Bo) | Menü am Haken (`openThemeMenu`): `data-act="askind"` (single/list/theme) und Schalter `askrep`; `addAsTheme(kind)` setzt `pendingEntry`, das `createEntry` auswertet (Liste = „Liste: “ davor, mit Wiederholen danach `repeatDialog`). Art ändern: `kindOf`, `changeKind`, `kindDialog` (⋯ „kind“, Rechtsklick `tkind`), `passKindFields` trägt rep/important/today mit. `isRepeating` gilt auch für Karten (`card.rep`); `applyRepeats` legt fällige Karten über `setToday` samt offenen To-Dos in den Plan; `sortRegular`: wiederholte Karte = `regel`, nichts rutscht heraus. Kopf mit offenen To-Dos: `repeatMarkHtml`. Wiederholte Liste: `ICON_REPEAT_LIST` in `checkButtonHtml`. Mehrtagesplan: `.dlater` (spätere Tage gestrichelt), `.rnext` als normale Zeilen mit Schalter (`previewDay` in `todaySwitchHtml`, `data-act="repskip"` → `toggleRepeatSkip`, Feld `task.repSkip`, `.rskip`). CSS „1.12.0“ |
| 1.15.1 Desktop: Bereich ganz hoch, runder „+“-Knopf im Mehrtagesplan (Bo) | Übersicht: `--teaser` ist 0, der offene Bereich (`.cat.open`) reicht bis an den unteren Fensterrand, der nächste beginnt darunter; Scrollen über den Rand links/rechts. Tagesplan mit mehreren Tagen (`.daywrap.multi`): Leiste unten (`.dock`) ausgeblendet, stattdessen `#fab` (CSS „1.15.1“); `fitDayColumns` lässt die Spalten über dem Knopf enden. `render` schließt die Zeilen des Knopfs nur beim Wechsel der Ansicht (`fabView`) oder wenn er nicht zu sehen ist. Klick auf den Knopf aktiviert keine Zeile (`setFabOpen(…, false)`), damit jede ihr „+“ mit der Kartenart zeigt; die Taste N springt weiter in die Zeile |
| 1.15.2 Zugeklappte Themenkarte, To-Dos sitzen mittig (Bo) | Nur CSS „1.15.2“ am Ende von `css/app.css`: Zugeklappte Karte (`.cclosed`) schneidet auch am Desktop an ihren runden Ecken ab (`overflow:clip`, wie am Handy). Karten ohne Innenabstand unten, dafür `.tlist` oben und unten 3px und jede Zeile (`.trow`) mindestens 36px mit 3px oben und unten, am Desktop wie am Handy. Der Pfeil-Chip einer Liste (`.lchip`) steht mit `vertical-align:top` in der Textzeile und macht sie nicht mehr höher. Ziehen: Die unteren 10px einer Karte (`DROP_EDGE`) gehören weiter zum Zwischenraum, die Karten sind nur 3px flacher |
| 1.14.2 Eingabefeld, Tagesspalten scrollen, flachere Zeilen (Bo) | Desktop: `.colnew` (Übersicht und Tagesplan `.daynew`) ohne gestrichelten Rahmen, das Eingabefeld `.colnewin`/`.daynewin` selbst ist umrandet und sieht wie ein Textfeld aus, beim Tippen weiß. Tagesplan: `.dcards>*{flex-shrink:0}`, sonst schrumpften Karten mit `overflow:clip` (z. B. kommende Wiederholungen `.rnext`) in der vollen Spalte, statt dass sie scrollt. Alle To-Dos: `.check` 22px statt 24px, `.trow` flacher (Desktop 40px, Handy 36px). CSS „1.14.2“ |
| 1.14.0 Menü am „+“ der Eingabe (Bo) | Abschnitt „1.14.0 (Bo): Menü am „+“ der Eingabe“ nach `openThemeMenu`. Das „+“ jeder Eingabe ist ein Knopf `.kplus` mit `data-act="kindmenu"` und `data-id` = Schlüssel des Felds (`entryKeyOf`: `q`, `col:<Bereich>\|<Kategorie>`, `day:<Tag>`, `fab:<Bereich>`), gebaut von `kindButtonHtml` (Desktop `.cnplus`, `.fabplus`; Handy `.qadd` in `index.html`). `openKindMenu` → Menü `.thmenu.kindmenu` (`kindMenuHtml`, `placeKindMenu`), Klicks darin (`kindpick`, `kindrep`, `kindmode`, `kindday`) ändern `entryChoice` über `changeKindChoice` und schließen es nicht. `syncKindButtons` (aus `render`) zeigt das Symbol der Art (`.kchosen`, `.krep`). `createEntry(text, extra, asTheme, source)` verbraucht die Wahl des Felds (`takeEntryChoice`) und setzt `rep` (dauerhaft, ab heute) direkt. Das Menü am Haken (`openThemeMenu`) hat kein „Wiederholen“ mehr. CSS „1.14.0“ |
| 1.13.0 Eingabe je Tagesspalte (Bo) | Handy: `shownPlanDay()` = Tag der gerade sichtbaren Tagesspalte, wenn eine Spalte die ganze Breite von `#daylist.daycols` einnimmt, sonst `planDefaultDay()`. `updateQuickBar` (Hinweis, auch beim Blättern über ein `scroll`-Ereignis an `#daylist`) und `quickAdd` (`todayDay` an `createEntry`/`createTask`) nutzen ihn. Desktop: `dayNewHtml(key)` = Feld `.colnew.daynew` mit `.daynewin[data-day]` unter jeder Spalte, `dayNewAdd(input, bereichId)` fragt per Menü (`data-act="dheute"`) nach dem Bereich und legt das To-Do in dessen Sammlung für diesen Tag an. Haken `data-act="dnok"`, langes Drücken wie bei den anderen Feldern. |
| 1.13.1 Tagesplan: Bearbeiten, Wiederholung heute, Spalten scrollen einzeln (Bo) | Doppeltipp/Doppelklick auf ein To-Do im Tagesplan öffnet denselben kleinen Bearbeitungsmodus wie in der Übersicht (`startRename`, nur nicht an kommenden Wiederholungen `.rnext`), auch Umschalt/Strg/Alt + Enter. `openTodoInsert` setzt das Feld im Tagesplan an das To-Do in seiner Tageskarte `.hc`; `planInsertedLikeRef` plant das neue To-Do für denselben Tag und an dieselbe Stelle (davor = Platz der Tageskarte, danach = in derselben Karte, parallel = eigene Karte direkt dahinter, `todayOrder + 0.5`). `createEntry` ruft `applyRepeats` auf, wenn das neue To-Do schon eine Wiederholung hat, damit es heute gleich im Plan steht. Scrollen: `fitDayColumns` setzt `--daymax` (Spaltenhöhe bis über die Leiste unten, „Heute geschafft“ steht seit 1.14.1 ganz unten in der Heute-Spalte (`.dcards`)) und `--swh` (Höhe des Umschalters am Handy); `render` merkt sich `scrollTop` jeder `.dcards` nach Tag. CSS „1.13.1“: Umschalter und Tageskopf `position: sticky`, `.dcol` als Flex-Spalte, nur `.dcards` scrollt |
| 1.11.0 Abschnitt „Regelmäßig“ (Bo) | Feld `karte.regel` (true = Karte steht in „Regelmäßig“, nie im Backlog). `sortRegular` (aus `normalizeCards`, also bei jedem Speichern): Karte nur mit wiederholten To-Dos → `regel`; wiederholte To-Dos auf einer Karte mit offenen normalen kommen je auf eine eigene Regelmäßig-Karte in derselben Spalte (ausgehängt mit `unhook`); normale To-Dos auf einer Regelmäßig-Karte rutschen auf eine eigene Karte in Zeitnah; Wiederholung zu Ende → normale Karte. Anzeige in `cardColumnHtml` zwischen Zeitnah und Backlog (`.zreg`, `.regsec`), nur wenn es dort Karten gibt. CSS „1.11.0“ |
| 1.9.0 Themenkarten einklappen | Pfeil-Chip `.cfold` rechts im Kartenkopf (`todoCardHtml`), `data-act="cfold"` → `toggleCardFold`. Optionales Feld `card.closed` (fehlt = offen, wird abgeglichen). Zugeklappt: Klasse `.cclosed`, keine To-Do-Zeilen, im Chip die Zahl der offenen To-Dos (ab 1.12.0; vorher erledigt/alle). Ein To-Do auf eine zugeklappte Karte ziehen legt es oben auf die Karte |
| 1.7.0/1.7.1 Gespiegelte To-Dos (Abhängigkeit sichtbar) | `mirrorIds` (offene `needs` ohne die eigene Kettenlinie und ohne To-Dos derselben Karte, mit allem, was davor offen ist; Kreise abgefangen); `todoRowsHtml` setzt sie als normale Kettenglieder (`.titem.mirror`, Farbe ihres Bereichs) direkt über das wartende To-Do. Nur Anzeige, nichts gespeichert. Abhaken/Bearbeiten wirken über die ID an beiden Stellen; Ziehen nicht (`NO_DRAG`), keine „+“-Linien (`rowSpot`, `deskHover`), kein Ablegen daneben (`dragTodo`) |
| Neues To-Do / Ziel                     | `addTask`, `askBefore`, `createPreTasks`; Weißer Knopf = `newTaskDialog` (Popup wie eine Karte, Zeilen `.nrow`); „+“ zwischen Karten einer Spalte = `data-act="insroot"` → `startInsertRoot`; Unter-To-Do aus der Karte ziehen = `makeOwnTask`; Backlog-Abschnitt = `backlogSectionHtml` |
| 1.6.0 Overlays einheitlich (Handy und Desktop) | `modal(html)` = Overlay fast über den ganzen Bildschirm mit X; `modal(html, { ask: true })` = kleines Kästchen für Ja/Nein-Fragen. Einstellungen gelten sofort: `liveModal(html, onChange)`. Die Tastatur geht nie von selbst auf. CSS-Abschnitt „Version D 1.6.0 – Overlays einheitlich“ |
| 1.6.0 Bearbeitungsmodus und Aktions-Overlay | Doppeltipp auf einen Namen = an Ort und Stelle bearbeiten: To-Do `startRename`, Kartenkopf `startHeadEdit`, Bereich `startBereichRename`, Kategorie `startKategorieRename` (beide über `renameInPlace`). Daneben ⋯ und Mülleimer. Das ⋯ öffnet `todoActions`, `cardActions`, `kategorieActions`, `bereichActions` (Name/Einstellungen oben, Aktionen, ganz unten rot Löschen) |
| 1.6.4 To-Do-Overlay schlank (Verschieben, Backlog, Abhängigkeiten, Löschen) | `todoActions`; Abhängigkeiten hinzufügen/lösen: `dependencyDialog` (nutzt `connectionsBodyHtml`, `linkExisting`, `unlinkBefore`). `arrangeDialog` hängt nur noch am Rechtsklick-Menü („Alle Verbindungen …“) |
| 1.6.0 Ein Verschieben-Overlay | `moveDialog({ task })` bzw. `moveDialog({ bereich, kategorie, dup })`: Bereich → Kategorie → Zeitnah/Backlog → Position; bei To-Dos zusätzlich davor / danach / parallel (`placeTodo`) |
| 1.8.4 Toter Code entfernt | Nicht mehr erreichbare Funktionen aus Version C (Baum der Übersicht, altes Bearbeiten-Popup, Kartenmenü, Farbmenü, „+“ zwischen To-Dos) und ihre Klick-Fälle sind raus, ebenso rund 200 CSS-Regeln für Klassen, die die App nicht mehr erzeugt. Am Verhalten ändert sich nichts |
| 1.8.3 Hinweis in der leeren Sammlung | `cardColumnHtml` (Zweig `kategorie.inbox`): `.empty` zeigt „Jetzt notieren, später sortieren!“. Der Versuch aus 1.8.1, den Hinweis in leere Listen zu setzen, ist zurückgenommen (dort steht wieder „+ Punkt“) |
| 1.8.0 Darstellung Hell / Dunkel / Automatisch | Menü ⋯ → „Darstellung …“: `themeDialog`, `setTheme`, `applyTheme`, `themeSetting`. Gespeichert pro Gerät unter `powerliste-theme` (nicht in `state`, also nicht synchronisiert); fehlt der Schlüssel = Automatisch. Ein kleines Skript im `<head>` von `index.html` setzt `data-theme` vor dem ersten Zeichnen. Farben: `light-dark()` in `:root`, Kontrast-Feinheiten im CSS-Abschnitt „Version D 1.8.0“ |
| Bearbeiten, Löschen                    | `startRename`, `todoActions`, `deleteTask`, `deleteWithUndo`; Papierkorb-Knöpfe: `data-act="del"`, kleine Variante `deleteMiniHtml` |
| Verschieben, Backlog                   | `moveTo`, `moveDialog` (ein Overlay für To-Do, Karte und Kategorie), Ziehen am Griff (`.mgrip`, Abschnitt „Ziehen“) |
| Einstellungen                          | `settingsDialog`                               |
| Sicherung speichern/laden              | `exportData`, `readBackup`, `importFile`       |
| Was ein Klick auslöst                  | großer `switch` im Abschnitt „Ereignisse“      |

**Wie ein Knopf funktioniert:** Knöpfe haben im HTML `data-act="…"` und meist `data-id="<To-Do-ID>"`. Ein einziger Klick-Listener im Abschnitt „Ereignisse“ liest das aus und ruft die passende Funktion auf. Für einen neuen Knopf: im HTML `data-act="meinknopf"` setzen und im `switch` ein `case 'meinknopf':` ergänzen.

**Wie ein Popup funktioniert:** `modal(html)` gibt ein Promise zurück. Mit `await` wartet man, bis es geschlossen wird, und bekommt `{v, vals}`: `v` ist der `data-v`-Wert des gedrückten Knopfs, `vals` enthält alle Felder mit `name="…"`.

```js
const r = await modal(`<h2>Titel</h2><input class="field" name="text">
  <div class="btns">${buttonHtml('', 'Abbrechen', 'ghost')}${buttonHtml('ok', 'Fertig', 'pri')}</div>`);
if (r.v === 'ok') { /* r.vals.text benutzen */ }
```

**Rückgängig:** Vor einer Änderung `undoSnapshot = snapshot()` setzen, danach `toast('Text', true)` aufrufen. Der Knopf „Rückgängig“ stellt dann den alten Stand her.

**Löschen:** geht überall mit dem Papierkorb (`data-act="del"` → `deleteWithUndo`): auf Karten, in „Erledigt“, in „Heute geschafft“ und „Danach dran“. In der Übersicht ist dafür in den Zeilen kein Platz; dort über Tippen auf den Titel → „Bearbeiten“ → „Löschen“. Vorher-To-Dos, die danach zu nichts mehr gehören, verschwinden mit (`deleteTask`).

**Sicherheit:** Texte, die Nutzer*innen eingeben, immer mit `esc(...)` ins HTML einsetzen, nie direkt.

## Was ändere ich wo?

- **Farben, Schrift, Schatten:** `css/app.css`, Variablen in `:root` ganz oben. `light-dark(hell, dunkel)` setzt die Farbe für hellen und dunklen Modus. Welcher Modus gilt, wählt man im Menü ⋯ → Darstellung (Automatisch = wie das Gerät).
- **Farbauswahl für Bereiche:** `COLORS` am Anfang von `js/app.js`.
- **Farbe der App beim Installieren:** `theme_color` und `background_color` in `manifest.webmanifest` sowie `theme-color` in `index.html`.
- **Texte in der App:** stehen direkt im HTML-Text der jeweiligen Funktion in `js/app.js`. Am einfachsten im Editor nach dem sichtbaren Text suchen, z. B. „Cool, geschafft!“.
- **Beispieldaten:** `seed()` in `js/app.js`. Wirkt nur bei neuem Browser oder über Einstellungen → „Beispiel wiederherstellen“.
- **Wann ein Tag beginnt (4 Uhr):** `DAY_STARTS_AT_HOUR` am Anfang von `js/app.js`.

**CSS:** `css/app.css` ist nach Teilen der App geordnet (Kopf, Bereiche, Listen, Karte, Heute-Schalter, Übersicht, Heute, Fokusmodus, Popup …). Jede Klasse ist an einer Stelle beschrieben. Wenn eine Änderung trotzdem nicht wirkt, hilft im Browser Rechtsklick → „Untersuchen“: Dort sieht man, welche Regel gewinnt und in welcher Zeile sie steht.

## Speichern und Synchronisation

**Speichern (`js/store.js`, `PowerStore`):** `save()` in `js/app.js` ruft nur `PowerStore.write(state)` auf, `load()` nur `PowerStore.read()`. Sonst fasst niemand den `localStorage` mit der Liste an. Bei jedem Schreiben zerlegt der Speicher die Liste in Einträge (jedes To-Do, jeder Bereich mit seinen Kategorien, jeder Eintrag in `inbox`, die Reihenfolge der Bereiche, jedes andere Feld der obersten Ebene) und vergleicht Fingerabdrücke. Geänderte Einträge bekommen die aktuelle Zeit, verschwundene einen Löschvermerk (Schlüssel `powerliste-sync-stand`). Deshalb muss der Rest der App nie an Zeitstempel denken: einfach wie immer `state` ändern → `save()` → `render()`. Auch `state = …` (Rückgängig, Sicherung laden, Beispiel wiederherstellen) funktioniert, weil nur der Unterschied zählt.

**Synchronisation (`js/sync.js`, `PowerSync`):** Ist sie eingerichtet (Menü ⋯ → Synchronisation), holt sie die Datei `power-liste.json` aus dem privaten Repo, entschlüsselt sie (AES-GCM 256, Schlüssel per PBKDF2-SHA256 mit 600.000 Durchläufen aus dem Passwort, Salz steht in der Datei), führt sie mit `PowerStore.merge` zusammen (pro Eintrag gewinnt die neuere Änderung, Löschvermerke gewinnen gegen ältere Änderungen) und schreibt sie verschlüsselt zurück, wenn sich etwas geändert hat. Schreiben zwei Geräte gleichzeitig, lehnt GitHub das zweite ab (`sha` passt nicht) und der Abgleich beginnt von vorn. Ist gerade ein Popup offen, wird gezogen oder getippt, wartet der Abgleich mit dem Anzeigen (`isBusy`). Ohne Einrichtung macht `js/sync.js` keinen einzigen Netzwerkaufruf.

**Kurzbefehle (1.8.6):** `save()` ruft außerdem `syncShortcuts()` auf. Das legt die Bereiche (ID und Name) als `./kurzbefehle.json` in den Cache `kurzbefehle-powerliste`, aber nur, wenn sie sich geändert haben. `sw.js` baut daraus beim Ausliefern von `manifest.webmanifest` die `shortcuts` (die ersten vier Bereiche, je ein Link `./?neu=<ID>`). Ohne Service Worker gilt der feste Kurzbefehl „Neues To-Do“ aus der Datei. Beim Start liest `takeNeuLink()` den Parameter, nimmt ihn aus der Adresse, und `openNeuFromLink()` öffnet die Schnelleingabe (Handy) bzw. die Zeile am runden „+“ (Desktop) für die Sammlung des Bereichs.

Im Selbsttest (App im Rahmen von `tests/test.html`) schreibt der Speicher nichts mit und die Synchronisation ist aus, auch wenn sie im selben Browser eingerichtet ist.

Gespeichert auf dem Gerät (`localStorage`): `powerliste-sync` (Repo, Token, abgeleiteter Schlüssel, Salz, letzter Abgleich), `powerliste-sync-stand` (Änderungszeiten), ggf. `powerliste-vor-sync` (Liste von vor dem ersten „Übernehmen“).

## Lokal starten

```
python3 -m http.server 8000
```

im Projektordner ausführen und <http://localhost:8000> öffnen. Nur `index.html` doppelklicken geht auch, dann laufen aber Service Worker und Installation nicht.

Tipp: Beim Entwickeln in den Entwicklertools des Browsers unter „Anwendung“ bzw. „Application“ → „Service Workers“ den Haken „Update on reload“ setzen. Sonst zeigt der Browser womöglich noch die alte Fassung aus dem Offline-Cache.

Die eigenen Daten im Browser zurücksetzen: Entwicklertools → „Anwendung“ → „Local Storage“ → Eintrag `powerliste-b-v1` löschen, oder in der App Einstellungen → „Beispiel wiederherstellen“.

## Testen

**Selbsttest (automatisch):** Die App lokal starten (siehe oben) und <http://localhost:8000/tests/test.html> öffnen, dann „Test starten“. Die Seite klickt die App in einem Rahmen durch: anlegen (auch mit „+“ in einer Spalte), abhaken, Rückgängig, Heute-Schalter, Reihenfolge in Heute, Spalten umsortieren, Backlog, Modi Übersicht/Startklares/Heute, Schalter „Planen“, Löschen (in Startklares, in Heute, Fokusmodus und Übersicht), Fokusmodus, Sicherung speichern und laden (auch alte und kaputte Dateien). Grün = in Ordnung, rot = mit Grund, was nicht geklappt hat. Die eigene Liste wird vorher gesichert und danach wiederhergestellt. Den Tab während des Tests nicht schließen.

Einen neuen Test ergänzen: in `tests/test.html` einen Block `test('Name', async () => { … })` hinzufügen. Mit `click('css-selektor')` klicken, mit `saved()` den gespeicherten Zustand lesen, mit `expect(bedingung, 'Fehlertext')` prüfen.

**Synchronisation mit zwei Geräten (optional, braucht Node.js und Playwright):** `node tests/sync-zwei-geraete.js .` im Projektordner. Spielt zwei getrennte Browser mit einem nachgebauten GitHub durch: Verbinden, falsches Passwort, Übernehmen, gleichzeitige Änderungen, Löschen, neue Felder, Konflikt beim Schreiben, abgelaufener Schlüssel, offline, Sicherung laden, Trennen, öffentliches Repo. Echte Zugangsdaten braucht er nicht.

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

## Nach jeder Änderung: Versionsnummer erhöhen

Installierte Apps holen sich neue Dateien erst, wenn sich der Service Worker ändert. Deshalb bei jeder Änderung an App-Dateien:

1. `VERSION` in `sw.js` erhöhen (z. B. `1.0.0` → `1.0.1`).
2. `APP_VERSION` in `js/app.js` auf denselben Wert setzen (steht in den Einstellungen der App).
3. Neue Dateien zusätzlich in die Liste `FILES` in `sw.js` eintragen.

Reine Änderungen an Kommentaren oder an Dokumentation brauchen keine neue Version.

## Arbeitsweise mit GitHub

- `main` ist der Stand, der gilt. Änderungen nie direkt auf `main`, sondern auf einem eigenen Branch.
- Branch anlegen → ändern → Pull Request öffnen → ansehen und prüfen → mergen.
- Kleine Änderungen gehen auch im Browser: Im Repository auf GitHub die Taste `.` drücken öffnet einen Editor (github.dev), in dem man Dateien ändern und als neuen Branch speichern kann.
- Vorschau einer Änderung vor dem Mergen: Sobald die App bei Netlify oder Cloudflare Pages hängt (siehe README, „Hosting“), bekommt jeder Pull Request automatisch einen eigenen Vorschau-Link. Bis dahin: Branch lokal starten wie oben beschrieben.
