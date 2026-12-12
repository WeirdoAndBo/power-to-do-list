# Meine Power-Liste

Eine ruhige To-do-App für neurodivergente Menschen. Große Ziele werden in kleine „Vorher-To-dos“ zerlegt, und die App zeigt nur, was gerade wirklich machbar ist.

- Läuft komplett im Browser, auf Handy, Tablet und Desktop (iOS/macOS, Windows, Android).
- Installierbar als App (PWA) und voll offline nutzbar.
- Kein Konto, kein Tracking, keine externen Abhängigkeiten. Alle Daten bleiben im Browser des Geräts (localStorage).
- Freiwillig (ab 1.0.58-d): Abgleich zwischen deinen Geräten über ein privates GitHub-Repository, Ende-zu-Ende-verschlüsselt. Siehe [Synchronisation](#synchronisation-zwischen-geräten).

Dies ist **Version D** (siehe unten) auf Basis von **Version C** (Experiment, baut auf Version B 1.0.6 auf): Bereiche liegen übereinander wie ein Akkordeon, Kategorien sind Spalten zum Wischen, und jede Kategorie trennt „Zeitnah“ und „Backlog“. Neu in Version C: „Machbar“ ist kein eigener Tab mehr, sondern ein Schalter im Kopf jedes Bereichs der Übersicht. Es gibt nur noch die Tabs Übersicht und Heute.

## Version D: Karten mit To-Do-Ketten (ab 1.1.0)

Version D baut die Karten um. Was weiter unten zu Haupt-To-Do, Unter-To-Dos, „hilft nur“ und dem Popup nach dem Abhaken steht, gilt seitdem nicht mehr.

- **Ein Tipp auf den Text bearbeitet, ab 1.15.2 (zum Ausprobieren)**: Einmal auf den Text eines To-Dos tippen (oder klicken) öffnet sofort den Bearbeitungsmodus, kein Doppeltipp mehr. Ketten und Listen klappen nur noch über den kleinen Pfeil hinter dem Text auf und zu. Listenpunkte, Themenköpfe, Bereiche und Kategorien bleiben beim Doppeltipp.
- **Davor kommt mit, auch nachträglich, ab 1.15.1**: Ist ein To-Do schon geplant und kommt später etwas davor dazu (davor eingefügt, hingezogen oder über „Erst freischalten nach …“ verknüpft), wird es automatisch an denselben Tag mitgeplant. Schaltet man das geplante To-Do aus, geht es wieder mit raus. Was schon vorher davor stand und von Hand ausgeplant wurde, bleibt draußen.
- **Ein Overlay für alles, ab 1.15.0**: Das ⋯ (im Bearbeitungsmodus eines To-Dos, am Kopf einer Themenkarte, an Bereich und Kategorie, im Tagesplan, an Erledigtem) öffnet direkt ein Overlay, kein Zwischenmenü mehr. Jedes Overlay ist gleich aufgebaut: oben klein in Großbuchstaben die Art (Bereich, Kategorie, Themenkarte, Einzel-To-Do, Liste, Tagesplan), bei To-Dos als Auswahlmenü mit Symbol zum Umstellen. Darunter der Ort, der Name, Notizen bzw. Beschreibung, dann „Einstellungen“ als Akkordeon. Unten „Abbrechen“ und „Fertig“, oben rechts das X. Erst „Fertig“ übernimmt, „Abbrechen“ und X verwerfen. Sofort gelten nur neue oder gelöschte Markierungen und Aktionen wie Duplizieren, Neu erstellen und Löschen.
  - **To-Do und Themenkarte**: „In: Bereich · Kategorie · Themenkarte · Zeitnah/Backlog/Erledigt“ (ersetzt „Verschieben …“ und „Ins Backlog“; „Erledigt“ zurück auf Zeitnah öffnet wieder). „Ohne Themenkarte“ holt ein To-Do als eigene Karte herunter. Akkordeon: „Markierung setzen“ (Wichtig! und eigene Markierungen), „Wiederkehren einstellen“, „Freischaltung und Abhängigkeit ändern“ (nur To-Dos), bei Listen „Liste kopieren“, ganz unten rot „Löschen“ mit kurzer Rückfrage. Eine Themenkarte mit mehreren offenen To-Dos lässt sich jetzt auch in Einzel-To-Dos zerlegen (jedes auf eigener Karte, das Overlay sagt es vorher).
  - **Markierungen**: „+ Markierung“ legt eine eigene an (Name, knallige Farbe). Sie gilt danach für alle To-Dos, der Mülleimer daneben löscht sie überall. Am To-Do ist sie eine schmale Linie links an der Zeile, an einer Themenkarte am ganzen Kartenrand (neben einer roten Wichtig-Linie).
  - **Freischaltung**: Davor, das To-Do selbst und danach untereinander wie die Kette. Der Augen-Schalter hinter jedem To-Do zeigt startklar (weiß) oder ausgegraut (grau, durchgestrichen) und stellt es von Hand um, „↺ automatisch“ setzt zurück. × löst eine Verbindung, „+ Erst freischalten nach …“ legt eine an.
  - **Kategorie**: „In: Bereich“ und „Position“ (Liste mit Nummern, die eigene Zeile ziehen oder mit ↑ ↓ verschieben), Symbol (antippen = Auswahl, viele neue Symbole für Alltag und Hobbys) und Name, Beschreibung. Akkordeon: Duplizieren (mit oder ohne To-Dos), Neue Kategorie, Löschen (Abbrechen / inklusive aller To-Dos / To-Dos in die Sammlung).
  - **Bereich**: Position, Farbe (antippen = Auswahl: kräftige Reihe mit neuen Farben und Grau, blasse Reihe für weniger Reiz) und Name, Beschreibung. Akkordeon: Duplizieren (mit oder ohne To-Dos), Neuer Bereich, Löschen (Abbrechen / inklusive aller To-Dos / To-Dos ohne Bereich behalten).
  - **Tagesplan**: Positionsnummerierung, Planungszeitraum (darunter das Häkchen „Nicht Erledigtes auf den nächsten Tag übertragen“, jetzt bei jedem Zeitraum), Liste leeren (mit Hinweis, solange Übertragen an ist).
  - **Rechtsklick** (Desktop): Die Menüs folgen dem Akkordeon (Einstellungen …, Markierung setzen …, Wiederkehren einstellen …, Freischaltung …, Duplizieren …, Löschen …) und öffnen das Overlay mit diesem Punkt.
- **Ab 1.10.1**: Zieht man ein To-Do auf eine Karte, zeigt die Karte schon beim Ziehen, wie sie danach aussähe: Das To-Do steht blass an seiner künftigen Stelle, mit genau den Verbindungslinien, mit denen es an die Kette andocken würde (davor, danach, als Zweig oder parallel ohne Linie). Erledigte To-Dos (Erledigt, Heute geschafft) haben ein ⋯ vor dem Mülleimer (oder Text doppelt antippen) für ihre Einstellungen, dort auch „Wieder öffnen“.
- **Ziehen fühlt sich überall gleich an, ab 1.8.7**: To-Dos, Karten, Tagesplan, Spalten, Bereiche, Listenpunkte und die Vorher-Liste im Popup. Es zählt überall ab derselben kleinen Bewegung als Ziehen, das Gezogene hebt sich leicht an (etwas größer, leicht schräg, Schatten) und folgt Finger oder Maus. Am Rand scrollt es weiter, auch wenn du stillhältst; am Handy kommt nach kurzem Hinhalten am linken oder rechten Rand die nächste Spalte. Am Finger hebt sich alles nach demselben kurzen Halten an, auch Bereichsköpfe. Mit Esc brichst du das Ziehen ab, dann ändert sich nichts.
- **Zusammenführung, ab 1.8.5**: Ein To-Do kann auf mehrere To-Dos warten, die nicht aufeinander aufbauen. Beispiel: „Bewerbung abschicken“ wartet auf „Lebenslauf schreiben“ (davor „Zeugnisse anfordern“) und auf „Bewerbungsfoto machen“. Das wartende To-Do steht ganz unten links, die Zweige darüber sind leicht eingerückt. Von seinem Kreis geht eine Linie senkrecht nach oben, vom letzten To-Do jedes Zweigs eine kurze Linie nach links an diese Linie. Jeder Zweig kann eine eigene Kette sein (eigene senkrechte Linie, parallel dazu) oder selbst wieder eine Zusammenführung. So legst du es an: „+ To-Do parallel“ (oder parallel daneben ziehen) an einem To-Do, auf das schon etwas wartet, macht einen weiteren Zweig: das wartende To-Do wartet dann auch auf das neue. Am letzten To-Do einer Kette ist „parallel“ wie bisher ganz unabhängig. Spiegel von anderen Karten sind ebenfalls Zweige. Was bisher „direkt machbar“ in einer Kette stand (auch die Karten, die 1.8.2 aus „wartet auf zwei“ zu einer Kette gemacht hat), wird beim Öffnen zu einer Zusammenführung, nichts wird strenger.
- **Linien ohne Lücken, ab 1.8.5**: Am Handy hatten Ketten an wartenden To-Dos kleine Lücken in der Linie. Jetzt sind alle Linien durchgehend, am Handy und am Desktop, hell und dunkel.
- **Machbar von Hand, ab 1.8.5**: Im ⋯ eines To-Dos unter „Machbar“: „Automatisch“ (nach den Linien), „Direkt machbar“ (auch wenn davor noch etwas offen ist) oder „Noch nicht machbar“ (grau, auch ohne Abhängigkeit). Das gilt nur für die Anzeige: grau oder nicht, „Nur Startklares“ und den Tagesplan. Abhaken geht immer.
- **Tagesplan mit Zusammenführung, ab 1.8.5**: Ein wartendes To-Do hängt im Tagesplan unter dem Zweig, der am spätesten dran ist (höchste Position). Es rückt erst auf, wenn alle Zweige erledigt sind, und zwar auf die Stelle des zuletzt erledigten.
- **Nur noch Ketten oder parallel (seit 1.8.5 mit Zusammenführung), ab 1.8.2**: Auf einer Karte hängt jedes To-Do höchstens am To-Do direkt darüber (Kette 1 → 2 → 3) oder an nichts (parallel). Wartet es außerdem auf ein To-Do einer anderen Karte, steht dieses gespiegelt in der Kette, samt allem, was davor noch offen ist, und die Linie läuft durchgehend: über, zwischen und unter den Spiegeln. Im Tagesplan wird auch ein Glied derselben Karte gespiegelt, wenn es dort nicht geplant ist. Bestehende Listen werden beim Öffnen umgestellt: Wartete ein To-Do auf zwei parallele To-Dos, werden sie eine Kette; was vorher parallel war, ist darin „direkt machbar“ (Linie, aber weiß und startklar), das To-Do darunter wartet weiter auf alle. So wird nichts strenger und nichts geht verloren. „Direkt machbar“ lässt sich im Menü ⋯ eines Kettenglieds (nicht des obersten) an- und ausschalten. Ein Spiegel in der Kette ist grau, solange darüber etwas offen ist, lässt sich aber abhaken; auf seiner eigenen Karte bleibt er weiß. Wartete ein paralleles To-Do auf eines weiter oben, kommt es samt seiner Kette ans Ende von dessen Kette. Reste von „hilft nur“ fallen weg. „Erst freischalten nach …“ auf ein To-Do derselben Karte setzt das To-Do gleich in dessen Kette.
- **Positionszahlen pro Kette im Tagesplan, ab 1.7.7**: Verkettete To-Dos sind im Tagesplan eine Karte mit einer Positionszahl, auch wenn das oberste geplante Glied noch wartet. Hakst du das vordere Glied ab, rückt das nächste Glied auf dieselbe Zahl nach, bevor die nächste Karte aufrückt. Bei mehreren Tagesspalten zählt jeder Tag für sich.
- **Desktop: Abstand oben bei zugeklappten Bereichen, ab 1.7.6**: Sind in der Übersicht alle Bereiche zugeklappt, hat die oberste Leiste zur dunklen Kopfzeile genauso viel Abstand wie links und rechts zum Fensterrand. Ist ein Bereich offen, schließt sein Kopf wie bisher direkt unter der Kopfzeile an.
- **Listen-Ring, wichtige Karten, Ziehen im Tagesplan, ab 1.7.5**:
  - Listen haben statt des Abhak-Kreises einen Fortschrittsring: eine gestrichelte Kreislinie mit einem Strich pro Punkt, abgehakte Striche gefüllt, innen leicht durchsichtig ein Listensymbol. Antippen hakt die ganze Liste ab. Ab 25 Punkten ein durchgehender Ring.
  - Hinter dem Titel ein kleiner Pfeil-Chip, der die Punkte auf- und zuklappt. Das Schild „Liste 1/4“ ist weg, „Liste kopieren“ steht im ⋯-Overlay des To-Dos und im Rechtsklick-Menü.
  - Themenkarte mit Kopf „Liste: …“: im Kopf derselbe Ring, ein Strich pro To-Do der Karte.
  - Ganze Themenkarten lassen sich als „Wichtig“ markieren (⋯ im Kartenkopf oder Rechtsklick): rote Linie an der linken Außenkante, Karte steht ganz oben in der Spalte.
  - Tagesplan: Beim Ziehen hebt sich die Karte an und folgt Finger oder Maus, die anderen Karten rücken sanft zur Seite.
- **Fehler behoben, ab 1.7.4**: Wer ein To-Do als „Wichtig“ markierte oder umbenannte, änderte dabei unbemerkt auch To-Dos, deren Overlay vorher schon einmal offen war. Sie tauchten dann mit demselben Text in anderen Bereichen auf. Jetzt ändert jedes Overlay nur sein eigenes To-Do.
- **Handy ohne Linie unter dem Kartenkopf, ab 1.7.3**: Wie am Desktop steht zwischen dem Kopf einer Themenkarte und ihren To-Dos keine Linie mehr.
- **Feinschliff, ab 1.7.2**:
  - Text der To-Dos einen Schnitt schmaler.
  - Themenkarte direkt anlegen: den Haken einer Eingabe lange drücken (Desktop: auch Rechtsklick oder Umschalt+Enter) → „Als Themenkarte erstellen“. Der Text wird der Kartenkopf, darunter öffnet sich gleich das Feld für das erste To-Do.
  - „Wichtig“ im To-Do-Overlay: roter Abhak-Kreis, die Karte steht ganz oben in ihrer Spalte.
  - Tagesplan: Einstellung „Reihenfolge“ zeigt Positionszahlen 1, 2, 3 … vor den Karten.
  - „+ Punkt“ in Listen ist mehrzeilig, lange Punkte brechen beim Tippen um.
  - Liste in einer Kette: nur noch ein Pfeil, er klappt Punkte und Kette zusammen auf und zu.
  - Bearbeitungsmodus eines To-Dos: „+ davor / danach / parallel“ als gestrichelte Linien statt Kästen.
  - Desktop: Ein geöffneter Bereich steht direkt unter der Kopfzeile; ein Klick auf den Namen einer Liste oder Kette klappt sie auf und zu; zugeklappte Bereiche in voller Farbe.
  - Handy: Kopf des offenen Bereichs (und des Tagesplans) eckig über die ganze Breite; zugeklappte Bereiche bleiben rund.
- **Tagesplan: Zeitraum im Kopf und Spaltenbreite, ab 1.6.3**: Bei mehreren Tagen steht im Kopf des Tagesplans der Zeitraum, am Desktop „Sonntag, 6. bis Dienstag, 8. Dezember“, am Handy kurz „So 6. – Di 8.12.“. Die Tagesspalten sind mindestens so breit wie die Kategoriespalten (300px) und füllen bei mehr Platz die ganze Fensterbreite. Am Handy ist jede Tagesspalte so breit wie eine Kategoriespalte und rastet beim Wischen genauso ein.
- **To-Do-Overlay schlanker, ab 1.6.2**: Das ⋯ im Bearbeitungsmodus eines To-Dos zeigt nur noch Text, „Verschieben …“ (mit davor / danach / parallel), „Ins Backlog“ (bei Karten ohne Themenkopf; sonst im ⋯ der Karte), „Abhängigkeiten …“ und ganz unten „Löschen“. „Abhängigkeiten …“ zeigt „Erst freischalten nach …“ mit × zum Lösen und „+“ zum Hinzufügen. Neue To-Dos davor / danach / parallel legt man über die „+“-Linien an, „Heute“ über den Tagesschalter am To-Do (Schalter „Planen“ oder im Tagesplan).
- **To-Do-Overlay schlanker, ab 1.6.4**: Das ⋯ im Bearbeitungsmodus eines To-Dos zeigt nur noch Text, „Verschieben …“ (mit davor / danach / parallel), „Ins Backlog“ (bei Karten ohne Themenkopf; sonst im ⋯ der Karte), „Abhängigkeiten …“ und ganz unten „Löschen“. „Abhängigkeiten …“ zeigt „Erst freischalten nach …“ mit × zum Lösen und „+“ zum Hinzufügen. Neue To-Dos davor / danach / parallel legt man über die „+“-Linien an, „Heute“ über den Tagesschalter am To-Do (Schalter „Planen“ oder im Tagesplan).
- **Tagesplan: Zeitraum im Kopf und Spaltenbreite, ab 1.6.3**: Bei mehreren Tagen steht im Kopf des Tagesplans der Zeitraum, am Desktop „Sonntag, 6. bis Dienstag, 8. Dezember“, am Handy kurz „So 6. – Di 8.12.“. Die Tagesspalten sind mindestens so breit wie die Kategoriespalten (300px) und füllen bei mehr Platz die ganze Fensterbreite. Am Handy ist jede Tagesspalte so breit wie eine Kategoriespalte und rastet beim Wischen genauso ein.
- **Tagesplan, ab 1.6.1**:
  - Der Tab „Heute“ heißt „Tagesplan“.
  - Planungszeitraum „Morgen“: heute bleibt planbar (Tagesschalter Heute und Morgen), neu Eingeplantes landet standardmäßig auf morgen.
  - Bei Mehrtagesplanung steht der Tagesplan in Spalten, eine pro Tag des Zeitraums, auch leere Tage („Nichts geplant“). Am Handy wischt man zwischen den Tagen, am Desktop stehen sie nebeneinander. Karten lassen sich in einen anderen Tag ziehen (Tastatur: Pfeil links/rechts am Griff).
  - Neue Einstellung „Nicht Erledigtes“ (nur bei Mehrtagesplanung): „Entfernen“ leert den vergangenen Tag zum Leerungszeitpunkt. „Auf den nächsten Tag übertragen“ schiebt Offenes zum Tageswechsel auf heute; „Liste leeren“ greift dann erst am Ende des Zeitraums (Diese Woche: Montag früh, Arbeitswoche: Samstag früh, rollende Zeiträume: nie, Einmal pro Woche und Nie wie gewählt). Ein Kasten „So wirkt es“ erklärt die gewählte Kombination.
- **Desktop ruhiger, ab 1.4.0**:
  - Die gestrichelten „+“-Linien verschieben nichts mehr. Sie liegen im Zwischenraum, mit einer kleinen Pille „+ davor“, „+ danach“ oder „+ parallel“ mittig darauf. Sie erscheinen nur, wenn die Maus im Zwischenraum ist, nicht auf dem To-Do selbst. „davor“ und „danach“ beginnen am Text, „parallel“ (unter dem letzten To-Do einer Kette, wenn die Maus links beim Abhak-Kreis ist) beginnt am Abhak-Kreis. Zwischen Karten: „+ Neues To-Do“.
  - Gleicher Abstand (ab 1.4.2: 10 px) zwischen Karten, zwischen letzter Karte und Feld „+ Neues To-Do“ und zwischen Platzhaltertext und Feld. Ein Klick auch auf das „+“ im Feld setzt den Cursor; beim Tippen steht rechts ein Haken (wie Enter).
  - Kein Einrasten an den Bereichen mehr. Links und rechts ein fingerbreiter Rand, über dem das Mausrad die Seite scrollt.
  - Statt der Eingabezeile unten: ein runder dunkler „+“-Knopf rechts unten. Er öffnet für jeden Bereich eine Eingabezeile „Neues To-Do <Bereich>“, die in dessen Sammlung einträgt; das „+“ wird zum „×“ zum Schließen. In „Heute“ bleibt die eigene Eingabezeile.
- **Desktop nach Bos Wünschen, ab 1.3.0** (teils durch 1.4.0 ersetzt):
  - Übersicht: Bereiche über die ganze Fensterbreite mit schmalem Rand, oben bündig an der dunklen Leiste. Mausrad bzw. Touchpad rastet am nächsten oder vorigen Bereich ein (offen oder zu). Ein offener Bereich füllt die Höhe bis unten, vom nächsten schaut ein schmaler Streifen hervor. Kann eine Spalte unter der Maus noch scrollen, scrollt erst sie.
  - Keine Kategorie-Knöpfe mehr über den Spalten. Kommt die Maus an den linken oder rechten Rand, erscheinen dort (nur wenn es weitergeht) eine leichte Abdunklung und ein Pfeil: Klick = eine Spalte weiter, lange drücken oder Rechtsklick = Menü mit allen Kategorien.
  - „Alles / Nur Startklares“ flach und mittig im Bereichskopf, der Schalter heißt am Desktop „Planungsmodus“ (am Handy weiter „Planen“).
  - Neue To-Dos: Am Ende jeder Spalte das Feld „+ Neues To-Do“ (Enter legt unten eine Karte an, das Feld bleibt offen). Beim Drüberfahren erscheint immer nur eine gestrichelte Linie, und der Abstand rückt dort etwas auseinander: obere Hälfte eines To-Dos „+ Neues To-Do davor“, untere Hälfte „+ Neues To-Do danach“ und „+ parallel“, zwischen zwei Karten „+ Neues To-Do“. Spalten muss man nicht mehr anklicken.
  - Neue Kategorie: gestrichelte Platzhalter-Spalte am Ende, oder zwischen zwei Spalten die senkrechte gestrichelte Linie mit „+“.
  - Schnelleingabe unten: Beim Tippen weicht das „+“ links einem Haken rechts (wie am Handy). Ziel ist die erste sichtbare Spalte des Bereichs, der oben steht; beim Tippen hat sie einen hellen Rand.
  - „Heute“: Kopf und Eingabezeile sind so breit wie die To-Dos.
- **Desktop wie Handy, ab 1.2.0** (teils durch 1.3.0 ersetzt): Am Desktop sieht die App aus wie am Handy und funktioniert gleich, nur die Bedienung passt zu Maus und Tastatur. Oben die dunkle Leiste (Name der Liste, Übersicht | Heute, ⋯), Bereichskopf in der Bereichsfarbe mit „Planen“, darunter links die Kategorie-Knöpfe und rechts der Filter Alles / Nur Startklares, Spalten ganz in der Bereichsfarbe, „Heute“ mit grauem Kopf. Kein Stift mehr.
  - Mehrere Bereiche können gleichzeitig offen sein. Ein Klick auf den Kopf (Pfeil oder Fläche) klappt sofort nur diesen Bereich zu, Doppelklick auf den Namen = „Bereich bearbeiten“.
  - Beim Drüberfahren über ein To-Do erscheinen „+ To-Do davor“ (darüber), „+ To-Do danach“ und „+ To-Do parallel“ (darunter), wie im Bearbeitungsmodus am Handy. ⋯ einer Karte erscheint beim Drüberfahren.
  - Rechtsklick öffnet dieselben Menüs wie ⋯: auf einem To-Do (Bearbeiten, + davor/danach/parallel, Heute, Verschieben, Abhängigkeit, Verbindungen, Löschen), auf einer Karte, einem Bereichs- oder Spaltenkopf.
  - Ketten und Listen klappen mit der Maus nur über ihren Pfeil auf und zu, dafür sofort. Doppelklick auf den Text bearbeitet.
  - Statt „+ Neues To-Do“ unten die Schnelleingabe wie am Handy. Ziel ist die zuletzt angeklickte Spalte (heller Rand).
  - Tastenkürzel (nur wenn kein Textfeld aktiv ist): N neues To-Do, P Planen, S Filter, 1/2 Übersicht/Heute, auf einem To-Do ↑↓ wählen, Leertaste abhaken, Enter/F2 bearbeiten, Umschalt+Enter davor, Strg+Enter danach, Alt+Enter parallel, T Heute, →/← auf- und zuklappen, Alt+↑↓ verschieben, Entf löschen, Strg+Z rückgängig. Übersicht mit ? oder Menü ⋯ → Tastenkürzel. In der App selbst stehen keine Kürzel-Hinweise.
  - Die Bedienung richtet sich nach dem Gerät, das Aussehen nach der Breite: Ein Tablet mit Finger sieht aus wie der Desktop und wird bedient wie das Handy.
- **Drei Modi oben, ab 1.1.4**: Übersicht, Startklares und Heute. „Startklares“ ist wieder ein eigener Modus (vorher der Schalter „Nur Startklares“ im Bereichskopf).
- **Schalter „Planen“, ab 1.1.4**: steht im Bereichskopf (dort, wo vorher „Nur Startklares“ war) und oben in „Heute“. Ist er an, steht hinter jedem To-Do und jedem Kartenkopf ein Heute-Schalter, ohne das Wort „Heute“. Ist er aus, gibt es keine Heute-Schalter. Er gilt überall gleich und bleibt nur auf diesem Gerät gemerkt.
- **Ab 1.1.12**: Themenkarten statt Kartenmenü. Kommt zu einem einzelnen To-Do ein zweites dazu (Kette oder parallel), wird die Karte eine Themenkarte mit Kopf und bleibt es, auch mit nur noch einem To-Do. Ein leerer Kopf zeigt grau „Kartenthema“ mit Cursor; ein Tipp darauf benennt ihn. Im Bearbeitungsmodus des Kopfes (Doppeltipp): ⋯ = Karte verschieben, Mülleimer = ganze Karte löschen. Einzelne To-Dos: ⋯ im Bearbeitungsmodus mit Verschieben und Ins Backlog. Handy: Doppeltipp auf einen zugeklappten Bereich öffnet „Bereich bearbeiten“, ein Tipp klappt auf; ein Tipp auf den Pfeil klappt sofort auf oder zu.
- **Ab 1.1.11**: Erledigte To-Dos (Erledigt, Heute geschafft) stehen wie offene auf Karten, durchgestrichen und grau, mit dem Thema klein darunter. Bereichsfarben ruhiger und dunkler, weiße Schrift darauf gut lesbar; alte helle Farben werden beim Laden umgestellt.
- **Ab 1.1.9**: Der Schalter am Themenkopf nimmt alle offenen To-Dos der Karte nach „Heute“ (aus: wieder raus). In „Heute“ stehen die To-Dos einer Karte zusammen, in der Reihenfolge der Karte. Ändert man die Reihenfolge in „Heute“, ändert sie sich auch auf der Karte und umgekehrt. Fortschrittslinie im Farbton zwischen Spalte und Kartenkopf.
- **Ab 1.1.8 (Aufbau Variante A)**: Oben wechselt man nur zwischen Übersicht und Heute (am Handy dunkle Leiste ganz oben). „Startklares“ ist ein Filter der Übersicht unter dem Bereichskopf: Alles / Nur Startklares. Die Übersicht merkt sich den Filter.
- **Ab 1.1.7**: To-Do-Text etwas schmaler. In „Heute“ stehen die Heute-Schalter immer da; oben rechts ein kleines ⋯ mit „Morgens leeren“ (an/aus). Kategorien und Themenköpfe bearbeitet man per Doppeltipp (kein Stift, kein „Umbenennen“ im Kartenmenü). Im Bearbeitungsmodus eines To-Dos öffnen drei Punkte ein Menü: Verschieben (Bereich, Kategorie, Position „nach …“), Abhängigkeit hinzufügen, Alle Verbindungen. Fortschrittslinie nur bei Karten mit Themenkopf, zwischen Kopf und To-Dos. Handy: Kategoriespalten ganz in der Bereichsfarbe.
- **Handy, ab 1.1.6**: Bereichskopf in der Bereichsfarbe (Pfeil und Name weiß), Modi flacher, Spaltenkopf etwas höher, Themenkopf der Karte etwas niedriger. Im Kartenmenü heißt es „Themenkopf“. In „Heute“ steht oben ein grauer Kopf mit Tag und Datum und „Planen“, darunter die Modi. Doppeltipp auf den Bereichskopf öffnet „Bereich bearbeiten“, Doppeltipp auf den Kopf einer Kategorie „Kategorie bearbeiten“ (lange drücken nur noch zum Umsortieren der Bereiche). Ein einzelner Tipp auf den Bereichskopf klappt nach kurzer Wartezeit zu.
- **Handy, oberer Teil ab 1.1.5**: Ist ein Bereich offen, steht sein Kopf ganz oben, darunter die drei Modi, darunter die Spalten. Ein Tipp auf den Kopf (Name, Pfeil oder Hintergrund) klappt den Bereich zu. Name der Liste und Menü ⋯ stehen nur oben, solange alle Bereiche zu sind (und in „Heute“).
- **Eine Karte = ein Thema mit mehreren To-Dos**, kein festes Haupt-To-Do mehr. Jede Zeile: Abhak-Kästchen, Text, mit „Planen“ der Heute-Schalter. Das erste To-Do steht oben, das letzte unten.
- **Ketten**: To-Dos, die voneinander abhängen, verbindet eine senkrechte Linie zwischen den Kästchen. Das oberste offene To-Do einer Kette ist kräftig, die folgenden sind ausgegraut. Hakt man es ab, verschwindet es nach „Erledigt“ und das nächste ist nicht mehr ausgegraut. Parallele To-Dos haben keine Linie.
- **Doppeltipp auf ein To-Do** öffnet den kleinen Bearbeitungsmodus: Text ändern, Stift (Verschieben und „Erst freischalten nach …“), Mülleimer. Darüber „+ To-Do davor“, darunter „+ To-Do danach“ und über die ganze Breite „+ To-Do parallel“ (am Ende einer Kette darunter und unabhängig, mitten in einer Kette ein weiterer Zweig, ab 1.8.5). Ein Tipp auf eine „+“-Linie speichert den Text und öffnet sofort das Feld für das neue To-Do. Enter legt an und öffnet gleich das nächste Feld.
- **Menü ⋯ oben rechts auf jeder Karte**: Kopf hinzufügen (Titel für das Thema, ohne Kästchen), Kopf umbenennen oder entfernen, Verschieben …, Karte löschen. Sind alle To-Dos einer Karte mit Kopf abgehakt, bekommt der Kopf ein Kästchen; damit ist die ganze Karte erledigt. Kommt ein neues To-Do dazu, ist das Kästchen wieder weg.
- **Fortschritt** läuft im dicken farbigen Rand oben auf der Karte. Am Rand fasst man auch die ganze Karte an und zieht sie an eine andere Stelle, in eine andere Kategorie oder einen anderen Bereich.
- **Ziehen**: Jedes To-Do lässt sich ziehen, in der Karte, auf eine andere Karte oder unter die Karten einer Spalte (dann wird es eine eigene Karte). Über einem anderen To-Do hinhalten macht es **parallel** (ohne Linie; liegt das Ziel in einer Kette, kommt es über deren Anfang bzw. unter deren Ende). Eine kleine Bewegung nach rechts (einrücken) macht es zum **Kettenglied**. Obere Hälfte des Ziels = davor, untere Hälfte = danach. Die Linie mit „parallel“ bzw. „Kette · davor/danach“ zeigt vorher, was passiert; zurück nach links = wieder parallel (ab 1.4.1, am Handy und am Desktop gleich). Zieht man eins aus der Mitte einer Kette, schließt sie sich.
- **Nur Startklares**: Karten bleiben Karten. Ausgegraute To-Dos sind eingeklappt; der Pfeil mit der Anzahl rechts neben dem Heute-Schalter klappt sie auf. Der Kopf steht immer da. In der Übersicht ist alles offen.
- **Heute**: Was startklar ist, steht als Karte da. Was in derselben Kette danach wartet (und auch für heute ist), hängt eingeklappt darunter, mit demselben Pfeil. „Danach dran“ gibt es nicht mehr. Heute bei einem späteren To-Do nimmt die davor weiter mit.
- **Abhängigkeiten gespiegelt, ab 1.7.0** (1.7.1: ohne eigenes Aussehen): Hängt ein To-Do über „Erst freischalten nach …“ an einem To-Do einer anderen Karte, steht dieses direkt darüber wie ein ganz normales Kettenglied (der Kreis in der Farbe seines Bereichs). Ist es selbst noch ausgegraut, stehen auch alle offenen To-Dos davor dabei, das Erste zuerst. Es ist keine Kopie: Abhaken und Bearbeiten gehen an der einen oder der anderen Stelle und gelten überall. Ziehen geht nur am Original.
- **Keine Popups nach dem Abhaken** mehr („Cool, geschafft!“, „Alles dafür erledigt!“).
- **Desktop**: „+“ zwischen To-Dos und zwischen Karten beim Drüberfahren. Am Handy entstehen neue Karten über die Schnelleingabe unten.
- **Bestehende Daten** werden beim ersten Start umgestellt: Jedes bisherige Haupt-To-Do wird mit seinen Unter-To-Dos eine Karte ohne Kopf; die Unter-To-Dos stehen oben, das Haupt-To-Do als letztes. „Hilft nur“ entfällt.

## So funktioniert die App

- **Übersicht**: Baum mit dem Ziel oben und aufklappbaren Unter-To-dos. Der Ort, um in Ruhe alles systematisch zu erfassen.
- **Schalter „Nur startklare To-Dos anzeigen“** (früher „Machbar“, im Kopf des aufgeklappten Bereichs; der Pfeil zum Zuklappen steht ganz rechts): An = pro Kategorie nur die To-dos, die gerade nicht blockiert sind, als Karten (ab 1.0.47: ein To-Do mit noch offenen Unter-To-Dos, auch „hilft nur“, gilt nicht als startklar und ist in der Übersicht ausgegraut); darunter der Backlog und das Erledigte. Aus = wieder der ganze Baum. Der Schalter gilt für alle Bereiche und bleibt so, auch nach einem Wechsel zu „Heute“.
- **Karten**: sehen mit Schalter an und aus gleich aus (Kopf mit Heute und ⋯ für Verschieben/Details; darunter Häkchen, Titel und Mülleimer). Mit Schalter aus hat die Ziel-Karte im Kopf einen Pfeil mit der Anzahl der Vorher-To-Dos: Er klappt alle Ebenen auf einmal auf oder zu.
- **Ketten**: Hat ein To-Do genau ein Vorher-To-Do, steht dieses direkt darunter (nicht eingerückt), mit einem Strich zwischen den Häkchen verbunden (gestrichelt bei „hilft nur“). Nur das letzte Glied der Kette, mit dem man anfängt, ist kräftig, die anderen leicht ausgegraut. Hat ein To-Do mehrere Vorher-To-Dos, laufen die parallel: eingerückt mit senkrechter Linie, ohne Strich. Das „+“ zwischen zwei Kettengliedern fügt mitten in die Kette ein. Am Ende einer Kette steht ein „+“ „Was muss parallel vorher passieren?“: Damit bekommt ein To-Do eine zweite Kette. Mehrere Ketten unter einem To-Do sind eingerückt, von der senkrechten Linie führt ein kleiner Strich zu jeder Kette.
- **Hinter jedem To-Do** stehen nur der Heute-Schalter und der Mülleimer. Löscht man ein Unter-To-Do mitten aus einer Kette, bleibt der Rest: seine Vorher-To-Dos rücken an seine Stelle. Löscht man eine ganze Karte, gehen ihre Unter-To-Dos mit (Rückgängig holt alles zurück).
- **Sammlung**: Jeder Bereich hat vorne eine Spalte „Sammlung“ (Symbol Ablage) zum schnellen Notieren, ohne Zeitnah und Backlog. Einsortieren = Karte in eine andere Spalte ziehen. Mit dem Auge im Kategorie-Knopf lässt sie sich aus- und wieder einblenden. Sie lässt sich umbenennen und löschen (dann kommt sie nicht wieder).
- **Zeitnah und Backlog**: Jede Spalte hat zwei Abschnitte mit gleichen Karten. Der Backlog ist anfangs eingeklappt und geht mit einem Klick auf die Überschrift auf. Karten zieht man zwischen beiden hin und her, auch auf die zugeklappte Überschrift.
- **Unter-To-Do herausziehen**: Ein Unter-To-Do aus der Karte in die Spalte ziehen, dann wird es ein eigenes To-Do mit eigener Karte.
- **Neues To-Do in einer Spalte**: Zwischen zwei Karten (oder ganz oben) erscheint beim Drüberfahren ein „+“. So legt man direkt in Zeitnah oder Backlog an. Bei einer leeren Liste (Zeitnah, Sammlung) steht die „+“-Linie unter dem Hinweis immer da. Den Knopf „+ Neues To-Do“ unten in der Spalte gibt es nicht mehr.
- **Weißer Knopf „Neues To-Do“** (unten): öffnet ein Popup, das wie eine Karte aufgebaut ist. Oben Bereich, Kategorie und „Erst mal ins Backlog“, darunter Titel und Unter-To-Dos. Enter: nächstes Unter-To-Do. Tab: kommt davor (eine Ebene tiefer). Umschalt+Tab: zurück. Enter in einer leeren Zeile: anlegen.
- **Neues To-Do an einer Stelle**: Mit der Maus zwischen zwei To-Dos fahren, dann erscheint ein „+“, daneben klein die Frage aus dem Eingabefeld („Was gehört dazu?“, „Was muss vorher passieren?“ oder „Neues To-Do“). Klick, Text eintippen, Enter. Gleich danach öffnet sich das nächste Feld, Escape schließt es. Der eingerückte Streifen direkt unter einem To-Do legt etwas an, das davor kommt (eine Ebene tiefer). Am Handy (ohne Drüberfahren) ist pro Stelle nur ein „+“ zu sehen: unten in jeder Spalte (nicht im Backlog) und unten in jeder Karte. Eine Zeile in einer Karte antippen (nicht den Text), dann erscheint darunter eine Linie mit bis zu drei „+“: davor, parallel, danach. Das gewählte „+“ öffnet das Eingabefeld mit der passenden Frage.
- **Listen**: Beginnt der Text eines To-Dos mit „Liste:“ (zum Beispiel „Liste: Baumarkt“), bekommt es eine einfache Abhak-Liste. Das geht beim Anlegen und auch später, indem man „Liste:“ vorne an den Text setzt. Die Punkte sind keine eigenen To-Dos. Feld „+ Punkt“: Enter fügt hinzu und bleibt im Feld. Punkt doppelt antippen (ab 1.0.47) = Text ändern (leer = löschen). Der Stand steht im Schild über dem Titel, zum Beispiel „Liste 1/4“ (ab 1.0.48). Nimmt man „Liste:“ wieder weg, wird die Liste nur ausgeblendet. Im Popup „Neues To-Do“ werden bei einem Titel „Liste: …“ die Zeilen zu Listenpunkten. Ab 1.0.45: Das Listensymbol „Liste“ vor dem Titel antippen kopiert die ganze Liste als Text (Überschrift, darunter „- Punkt“, erledigte mit „✓“). Ab 1.0.46 klappt das auch am Handy zuverlässiger (größere Tippfläche, zweiter Kopierweg); geht es gar nicht, zeigt ein Popup den Text markiert zum Selbst-Kopieren.
- **Text bearbeiten**: Text doppelt antippen (ab 1.0.47; einmal antippen tut nichts, so lässt sich die Karte auch am Text ziehen), ändern, Enter. Die Handytastatur zeigt beim Anlegen „Senden“, beim Bearbeiten „Fertig“. Escape bricht ab. Ganz rechts im Feld steht der Mülleimer (ab 1.0.48; am Handy gibt es keinen Mülleimer mehr in der Zeile), daneben ein 🔗: Es öffnet die Verbindungen („Kommt erst nach …“, „Gehört auch zu …“) und holt vorhandene To-Dos dazu: Schritt für Schritt Bereich, Kategorie, To-Do wählen. Verbindungen und Details: im Menü ⋯.
- **Ziehen**: Es gibt keine Griffe. Man zieht ein Element dort, wo man es anfasst (Maus: drücken und ziehen; Handy: kurz halten, dann ziehen). Jede Karte lässt sich so ziehen: an eine andere Stelle in derselben Kategorie (eine farbige Linie zeigt, wo sie landet), in eine andere Spalte, auf einen Knopf der Kategorie-Navigation, ins Backlog oder auf einen anderen Bereich.
- **Heute**: nur die To-dos, die du für heute markiert hast. Die Reihenfolge lässt sich per Griff ziehen (oder Pfeiltasten). Jeden Morgen ab 4 Uhr wird „Heute“ geleert; Offenes geht nicht verloren.
- **Wiederholte To-Dos** (ab 1.10.0): Text doppelt antippen, dann ⋯ → „Wiederholen …“. Wie oft: täglich oder an bestimmten Wochentagen jede Woche. Wie lange: dauerhaft, für eine Anzahl Tage (ab heute mitgezählt) oder bis zu einem Datum (einschließlich). Statt der Kreislinie hat das Häkchen zwei halbrunde Pfeile. An jedem fälligen Tag steht das To-Do von selbst im Tagesplan. Abgehakt gilt nur für den Tag: am nächsten fälligen Tag ist es wieder offen. Nach dem letzten Tag ist es ein normales To-Do. Ab 1.10.1 steht es bei Mehrtagesplanung auch an allen kommenden fälligen Tagen des Zeitraums, als blasse, gestrichelte Karte (Doppeltipp = Einstellungen).
- **To-Do-Arten** (ab 1.12.0): Haken der Eingabe lange drücken (Desktop: Rechtsklick) zeigt „Eintragen als“ Einzel-To-Do, Liste oder Themenkarte; ein Tipp trägt gleich so ein (ab 1.14.0 ohne „Wiederholen“, das steht jetzt im Menü am „+“). Umstellen geht im ⋯ des Bearbeitungsmodus („Art: … “) oder per Rechtsklick („Art ändern …“): Einzel ↔ Liste, To-Do/Liste → Themenkarte (Punkte werden To-Dos), Themenkarte → Liste (To-Dos werden Punkte), Themenkarte → Einzel, wenn höchstens ein offenes To-Do darauf steht (es bleibt als Einzel-To-Do, der Kopf fällt weg). Wiederholte Listen haben die zwei Pfeile mit dem Listensymbol innen.
- **Wiederholte Themenkarten** (ab 1.12.0): Auch Themenkarten können sich wiederholen (⋯ am Kopf → „Wiederholen …“). Am fälligen Tag steht die Karte mit allen offenen To-Dos im Tagesplan. Die To-Dos darauf sind normale To-Dos oder haben eine eigene Wiederholung. Die Karte steht als Ganzes in „Regelmäßig“.
- **Menü am „+“ der Eingabe** (ab 1.14.0): Ein Tipp auf das „+“ links in der Eingabe (Handy: unten, Desktop: im Feld „Neues To-Do“ am Ende jeder Spalte und unter den Tagesspalten, dort als dezenter gestrichelter Knopf) öffnet die Wahl Einzel-To-Do, Liste oder Themenkarte und darunter „Wiederkehrend“ (bis 1.16.1 „Wiederholen“) mit Täglich oder Wochentagen. Ein Tipp auf eine Art trägt noch nichts ein, das Menü bleibt offen; zu geht es mit einem weiteren Tipp aufs „+“ (oder daneben). Statt des „+“ steht dann das Symbol der Art (mit kleinen Pfeilen, wenn es sich wiederholt). Beim Tippen ins Feld steht wie immer der Haken rechts. Die Wahl gilt für den nächsten Eintrag aus diesem Feld, danach ist wieder das „+“ da. Wie lange es sich wiederholt (dauerhaft, Anzahl Tage, Datum) stellt man danach wie gewohnt unter ⋯ → „Wiederholen …“ ein.
- **Mehrtagesplanung** (ab 1.12.0): Alles, was für einen späteren Tag geplant ist, hat einen gestrichelten Rand, auch kommende Wiederholungen. Diese haben einen Tagesschalter: aus = an dem Tag auslassen, an = doch einplanen.
- **Eingabe je Tag** (ab 1.13.0): Bei Mehrtagesplanung trägt die Eingabezeile unten am Handy in den Tag ein, dessen Spalte gerade zu sehen ist (der Hinweis im Feld nennt ihn, z. B. „für morgen“). Am Desktop steht unter jeder Tagesspalte ein eigenes Feld „+ Neues To-Do“ für genau diesen Tag, wie in den Spalten der Übersicht. Beide fragen nach dem Bereich, das To-Do landet in dessen Sammlung.
- **Regelmäßig** (ab 1.11.0): Wiederholte To-Dos stehen in jeder Spalte in einem eigenen Abschnitt „Regelmäßig“ über dem Backlog. Man kann sie überall anlegen, einfügen oder hinziehen, sie rutschen von selbst dorthin (jedes auf eine eigene Karte). Eine Karte, auf der nur wiederholte To-Dos stehen (z. B. eine Morgenroutine), bleibt dort zusammen. Ein normales To-Do, das auf so eine Karte kommt, rutscht nach oben zu den anderen. Endet die Wiederholung, kommt die Karte zurück zu den normalen.
- **Getimt** (ab 1.17.0): To-Dos (und Themenkarten) mit einem bestimmten Datum. Einstellen geht im Menü am „+“ der Eingabe (unter „Wiederkehrend“: „Getimt“ mit Datumswahl), im Overlay unter „Getimt“ und per Rechtsklick → „Getimt einstellen …“. Bis zu ihrem Tag liegen sie in jeder Spalte im Abschnitt „Getimt“ (das nächste Datum oben, das Datum klein unter dem Titel). Sobald ihr Tag im Planungszeitraum liegt, stehen sie von selbst in der Tagesspalte dieses Tages (bei „Nur heute“ am Tag selbst; ist der Tag schon vorbei, auf heute). Nimmt man sie dort heraus, kommen sie nicht wieder. Statt des Kreises haben sie eine kleine Uhr zum Abhaken. Erledigt wandern sie nach „Erledigt“. Wiederkehrend und getimt zugleich geht nicht: Was man zuletzt einstellt, gilt.
- **Abschnitte einer Spalte** (ab 1.17.0): Unter Zeitnah stehen „Regelmäßig“, „Getimt“, „Backlog“ und „Erledigt“, alle einklappbar. Zugeklappt liegen die Überschriften dicht untereinander. „Erledigt“ sieht aus wie die anderen, nur ausgegraut.
- **Bereich bearbeiten** (Stift im Bereichskopf): Name und Farbe ändern, Löschen. **Kategorie bearbeiten** (Stift im Spaltenkopf): Name und Symbol (dezente Linien-Symbole in der Farbe des Bereichs) ändern, „Verschieben …“ (Bereich und Position wählen, die To-Dos kommen mit), „Duplizieren …“ (Kopie mit allen offenen To-Dos, Ort wie beim Verschieben wählen), Löschen. Löschen fragt immer erst nach („Löschen“ oder „Abbrechen“); die To-Dos bleiben dabei erhalten.
- **Kategorie-Navigation**: Über den Spalten eines Bereichs stehen alle Kategorien als kleine Knöpfe. Ein Klick springt zur Spalte, sie leuchtet kurz auf.
- **Fokusmodus**: ist ab 1.0.35 vorerst überall entfernt. Er soll später gezielt an passenden Stellen neu eingebaut werden. Gespeicherte Daten (auch „Später einsortieren“) bleiben erhalten.
- **Handy: Schnelleingabe unten** (ab 1.0.35): Statt des Knopfs steht unten eine Eingabezeile „Neues To-Do“. Enter oder das „+“ links im Feld legt das To-Do unten in der Spalte an, die gerade zu sehen ist (der helle Hinweistext sagt kurz, wohin: „in „Finanzen““), und man kann gleich das nächste tippen. Tastatur und ausgefahrene Optionen liegen als Ebene über der Seite, nichts verrutscht. Links und rechts runde orange Pfeile: eine Kategorie weiter, ausgegraut am Anfang/Ende, lange drücken = Menü mit allen Kategorien. Der kleine Pfeil darunter fährt den Block nach oben aus: Bereich, Kategorie, oben/unten und Backlog selbst wählen, dazu „Mehrere mit davor/danach …“ für das große Popup. Die Pfeile neben den Spalten und die „+“-Linien zwischen den Karten gibt es am Handy nicht mehr; „+“-Linien stehen nur noch in den Karten.
- **Handy: Popup „Neues To-Do“**: Enter legt ein weiteres To-Do an (eigene Karte). Unter der Zeile, in der man tippt, stehen „+ davor“ (muss vorher passieren, eine Ebene tiefer) und „+ danach“ (das neue kommt an diese Stelle, die Zeile rutscht darunter). Enter in einer leeren Zeile legt alles an.
- **Handy: Karten** (ab 1.0.38): Kein eigener Kartenkopf mehr. Häkchen, Titel, Heute-Schalter, Pfeil mit Anzahl und Mülleimer stehen in einer Zeile. Das Menü (Backlog / Verschieben nach …) öffnet sich mit langem Drücken auf die Karte und Loslassen, ohne zu ziehen. Halten und Ziehen verschiebt die Karte wie bisher.
- **Handy: Sammlung** (ab 1.0.41): immer zu sehen, das Auge zum Ausblenden ist wieder weg. War sie am Handy ausgeblendet, erscheint sie beim nächsten Start wieder.
- **Handy: Kartenzeile** (ab 1.0.48): In der Zeile stehen nur Häkchen, Titel und Heute-Schalter. Löschen geht im Bearbeitungsfeld (Doppeltipp auf den Text). Pfeil und Anzahl der Unter-To-Dos sitzen mittig auf der Trennlinie unter dem Titel.
- **Handy: „+ Neue Kategorie“** (ab 1.0.49): Die leere Spalte am Ende zeigt das Plus oben statt mittig, mit gleichem Abstand nach links, oben und rechts. So bleibt es auch bei langen Spalten im Blick.
- **Handy, ab 1.0.50**: Das Bearbeitungsfeld (Titel und Listenpunkte, Doppeltipp) ist so viele Zeilen hoch wie der Text und wächst beim Tippen mit; Enter speichert weiterhin. Eine Karte mit Unter-To-Dos zeigt zugeklappt keine „+“-Linie, aufgeklappt steht sie unter dem letzten Unter-To-Do. Listen haben mehr Abstand zwischen Titel und erstem Punkt. Der farbige Streifen links an den Karten ist weg; Linien gibt es nur noch als Kette zwischen Unter-To-Dos, die voneinander abhängen. Die Schnelleingabe unten steht auf einer gemeinsamen, deckenden Fläche (auch ausgefahren eine Einheit), die Pfeile zum Wechseln der Kategorie sind keine Kreise mehr, sondern nur Pfeile in der Farbe des offenen Bereichs.
- **Nur Startklares, ab 1.0.51**: Überall, wo der Schalter wirkt (Zeitnah, Backlog und Sammlung), stehen nur To-Dos, vor denen nichts mehr offen ist. Hat ein Haupt-To-Do noch ein offenes Unter-To-Do (auch „hilft nur“), steht statt der Karte das Unter-To-Do da, auf jeder Ebene das, mit dem man anfangen kann. Ein Hinweis „Erst noch: …“ erscheint dort nicht mehr. Ohne den Schalter bleibt alles wie gewohnt.
- **Handy: Karten klappen nach oben auf, ab 1.0.55**: In der Übersicht mit „Alles anzeigen“ steht das Haupt-To-Do unten in der Karte. Zugeklappt sitzt der Fortschritt mit dem Pfeil am oberen Kartenrand; antippen klappt die Unter-To-Dos nach oben auf, das Haupt-To-Do bleibt dabei an seiner Stelle. Ganz oben steht, womit man anfängt; Ketten laufen von oben nach unten Richtung Haupt-To-Do. Die „+“-Linie steht oben in der Karte, „+ davor“ an einem Unter-To-Do erscheint darüber, „+ danach“ darunter. Ziehen in der Karte folgt derselben Richtung. „Nur Startklares“ und der Desktop bleiben, wie sie waren.
- **Ziehen und Ordnen, ab 1.0.54**: Langes Drücken auf eine Karte hebt sie nur noch an, dann ziehen. Das Menü, das sich beim Halten öffnete, ist weg (es kam dem Ziehen in die Quere). Verschieben und Abhängigkeiten: Text doppelt antippen, dann den Stift neben dem Feld (er ersetzt 🔗). Das Popup „Ordnen“ zeigt oben „Wohin“ (Bereich und Kategorie als Knöpfe, darunter Zeitnah/Backlog; nur bei eigenen Karten, nicht bei Unter-To-Dos) und darunter „Kommt erst nach …“ und „Gehört auch zu …“. Jede Wahl gilt sofort, „Fertig“ schließt, „Rückgängig“ nimmt alles auf einmal zurück. Das Bearbeitungsfeld hat statt des dicken Rahmens einen dünnen, dezenten Rahmen, einen leicht getönten Hintergrund und einen Cursor in der Farbe des Bereichs. Am Desktop öffnet ⋯ weiterhin das bisherige Menü.
- **Handy: Schnelleingabe ohne offenen Bereich, ab 1.0.54**: Ist kein Bereich aufgeklappt, fragt das „+“ (oder Enter) wie in „Heute“, zu welchem Bereich das To-Do gehört. Es landet in der Sammlung dieses Bereichs, ein kurzer Hinweis sagt wo. In „Heute“ ist das „+“ jetzt ebenfalls neutral (Anthrazit).
- **Handy: „Heute“ über dem Schalter, ab 1.0.52**: Ist der Text einer Karte länger als eine Zeile (Titel, ggf. mit „Gehört zu: …“), steht das Wort „Heute“ klein über dem Schalter statt rechts daneben. Der Text bekommt so mehr Breite. Gilt in der Übersicht (mit und ohne „Nur Startklares“) und in „Heute“. Einzeilige Karten bleiben wie bisher. Am Desktop sitzt der Schalter ohnehin im Kartenkopf, dort ändert sich nichts.
- **Handy: Bereichskopf** (ab 1.0.40, Pfeil ab 1.0.42): Links ein Pfeil in der Farbe des Bereichs, antippen klappt den Bereich zu oder auf. Daneben Name und „Nur Startklares“. Kopf (oder zugeklappte Leiste) lange drücken und loslassen öffnet das Popup „Bereich bearbeiten“: Name, Farbe, „Bereich löschen“ (fragt nach).
- **Reihenfolge der Bereiche** (ab 1.0.53): Der aufgeklappte Bereich steht immer oben. Sind alle zu, stehen sie in der gespeicherten Reihenfolge (anfangs so, wie man sie angelegt hat). Umsortieren: am Handy Kopf oder Leiste lange drücken, bis er sich anhebt, dann ziehen (loslassen ohne Bewegung = Popup wie bisher); mit der Maus einfach ziehen; mit der Tastatur Alt + Pfeil hoch/runter. Eine farbige Linie zeigt, wo er landet; Rückgängig geht. Ist kein Bereich offen, ist das „+“ der Schnelleingabe neutral anthrazit statt in Bereichsfarbe.
- **Handy, ab 1.0.43**: Das „+“ zum Eintragen steht links im Feld (1.0.43 kurz rechts, ab 1.0.44 wieder links). In „Heute“ gibt es keine Pfeile; das „+“ fragt, zu welchem Bereich das To-Do gehört, es landet dann für heute in dessen Sammlung. Karte lange drücken öffnet das Menü schon, während der Finger noch liegt (auch in „Heute“); wer zieht, verschiebt wie bisher. Häkchen mittig zum Titel. „+ Bereich“ eckig wie die Bereichsköpfe.
- **Menü ⋯** (ab 1.0.43): „Über diese App“ (kein Konto, kein Tracking, Datensicherung, offline), „Datensicherung …“ (speichern, laden, kopieren, Beispiel) und der Schalter „Sanfte Animationen“. Der Hinweis unter den Bereichen ist weg.
- **Rückgängig** (ab 1.0.39): Nach dem Anlegen erscheint kein Hinweis mehr, nur nach Löschen und Änderungen.
- **Handy: neue Kategorie**: Nach der letzten Spalte steht eine leere Spalte mit „+ Neue Kategorie“.
- **Handy: Zurück-Taste**: beendet in einem Eingabefeld zuerst die Eingabe (Tastatur zu = Feld verlassen), schließt dann ein offenes Popup bzw. klappt die Schnelleingabe ein. Sonst bleibt die App offen; zweimal schnell Zurück fragt „App verlassen?“ (Ja/Nein).
- **Vorher-To-dos**: „geht sonst nicht“ sperrt das To-do, „würde nur helfen“ sperrt nichts. Ein Schritt kann zu mehreren Zielen gehören.

## Nutzung

### Lokal öffnen
- **Schnell ansehen**: `index.html` doppelklicken. Die App läuft, speichert aber nur in diesem Browser, und Installation/Offline-Cache sind so nicht aktiv (Browser erlauben das nur über http/https).
- **Mit Offline und Installation**: im Projektordner einen kleinen lokalen Server starten, zum Beispiel
  ```
  python3 -m http.server 8000
  ```
  und dann <http://localhost:8000> öffnen.

### Installieren
Sobald die App über https erreichbar ist (siehe Hosting):
- **Android (Chrome)**: Menü → „App installieren“ bzw. „Zum Startbildschirm hinzufügen“.
- **iPhone/iPad (Safari)**: Teilen → „Zum Home-Bildschirm“.
- **Windows/macOS (Chrome oder Edge)**: Installations-Symbol in der Adressleiste. Unter macOS geht in Safari auch „Ablage → Zum Dock hinzufügen“.

Nach dem ersten Öffnen funktioniert die App ohne Internet.

### Kurzbefehle: gleich etwas notieren (ab 1.8.6)
Ein Link mit `?neu=<Bereich>` (z. B. `…/?neu=privat`) öffnet die App direkt mit dem Eingabefeld für die Sammlung dieses Bereichs. `<Bereich>` darf die ID, der Name oder die Nummer des Bereichs sein. Die Links stehen im Menü ⋯ → Kurzbefehle.
- **Android (installierte App):** App-Symbol lange drücken, Bereich antippen. Dort stehen deine ersten vier Bereiche, so wie du sie angelegt hast. Einen Eintrag kann man gedrückt halten und auf den Startbildschirm ziehen. Neue oder umbenannte Bereiche übernimmt Android mit Verzögerung (es prüft höchstens einmal am Tag und aktualisiert, wenn die App zu ist und WLAN da ist).
- **iPhone/iPad:** Kurzbefehle am App-Symbol gibt es für Web-Apps nicht. Die Links öffnen Safari, und Safari hat eine eigene Liste, getrennt von der installierten App (außer mit Synchronisation).

### Datensicherung und Gerätewechsel
Die Daten liegen nur auf dem jeweiligen Gerät und in dem jeweiligen Browser. Über **Einstellungen (···) → „Sicherung speichern“** lädst du eine Datei `power-liste-JJJJ-MM-TT.json` herunter. Mit **„Sicherung laden“** holst du sie zurück, auch auf einem anderen Gerät. Das Laden ersetzt die aktuelle Liste und lässt sich direkt danach rückgängig machen.

Wichtig für iPhone/iPad: Safari kann lokale Daten nach längerer Nichtnutzung löschen. Regelmäßig sichern.

Ist die Synchronisation eingerichtet, gilt eine geladene Sicherung als neue Liste und kommt so auch auf die anderen Geräte.

### Synchronisation zwischen Geräten
Ab 1.0.58-d kann die App deine Liste zwischen Handy, Laptop usw. abgleichen. Das ist freiwillig. Ohne Einrichtung bleibt alles wie bisher nur auf dem Gerät.

**Wie es funktioniert:** Die Liste wird auf dem Gerät mit deinem Passwort verschlüsselt und als eine Datei `power-liste.json` in ein privates GitHub-Repository gelegt. GitHub (und damit Microsoft) sieht nur Zeichensalat. Die Geräte holen sich die Datei, entschlüsseln sie und führen sie mit ihrer eigenen Liste zusammen. Jeder Stand bleibt im Verlauf des Repos, alte Stände lassen sich also zurückholen.

**Einmal einrichten (ca. 15 Minuten):**
1. **Privates Repository anlegen:** auf <https://github.com/new> einen Namen eingeben, z. B. `todo-daten`, **Private** wählen, sonst nichts ankreuzen, „Create repository“.
2. **Schlüssel (Token) anlegen:** auf <https://github.com/settings/personal-access-tokens/new> (Profilbild → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token).
   - Token name: z. B. `Power-Liste`
   - Expiration: z. B. 1 Jahr. Am besten gleich eine Erinnerung in den Kalender legen.
   - Repository access: **Only select repositories** → `todo-daten`
   - Permissions → Repository permissions → **Contents: Read and write**. Sonst nichts.
   - „Generate token“, dann den Schlüssel (beginnt mit `github_pat_`) kopieren. Er wird nur einmal angezeigt. Am besten in einem Passwortmanager ablegen.
3. **Passwort für die Verschlüsselung ausdenken**, lang, und sicher aufschreiben. **Niemand kann es wiederherstellen.** Vergisst du es, sind die Daten im Repo nicht mehr lesbar. Die Listen auf deinen Geräten bleiben aber erhalten.
4. **Erstes Gerät:** in der App Menü ⋯ → „Synchronisation …“, Repo-Name, Schlüssel und Passwort eintragen, „Verbinden“, Passwort noch einmal eingeben. Deine Liste liegt jetzt verschlüsselt im Repo.
5. **Jedes weitere Gerät:** dasselbe eintragen. Die App fragt, was mit der Liste auf diesem Gerät passieren soll: **„Übernehmen“** (das Gerät zeigt danach die Liste aus dem Repo; die bisherige Liste des Geräts wird aufgehoben und lässt sich unter Synchronisation als Datei speichern) oder **„Beides behalten“** (die To-Dos des Geräts kommen dazu).

**Im Alltag:** Abgeglichen wird beim Öffnen, ein paar Sekunden nach jeder Änderung, wenn das Gerät wieder Internet hat, und alle 90 Sekunden, solange die App offen ist. Oben neben dem Menü zeigt eine Wolke den Stand: grüner Punkt = abgeglichen, blauer Punkt = läuft gerade, grauer Punkt = offline (es wird später abgeglichen), rot = gestört. Antippen öffnet die Einstellungen mit einer Erklärung.

**Gut zu wissen:**
- Ändern zwei Geräte dasselbe To-Do, gewinnt die neuere Änderung. Andere To-Dos gehen dabei nicht verloren. Gelöschtes bleibt gelöscht. Das gilt auch für Bereiche: Werden auf zwei Geräten gleichzeitig verschiedene Kategorien desselben Bereichs geändert, gewinnt der Bereich mit der neueren Änderung.
- „Neuer“ richtet sich nach der Uhr der Geräte. Die sollte also ungefähr stimmen (ist bei Handys und Laptops automatisch so).
- Welcher Tab offen ist, welcher Bereich aufgeklappt ist und „Sanfte Animationen“ bleiben pro Gerät.
- **Schlüssel abgelaufen:** Die Wolke wird rot und die App sagt Bescheid. Auf GitHub einen neuen Schlüssel anlegen (Schritt 2) und unter Synchronisation bei „Neuer Schlüssel“ eintragen. Das Passwort bleibt gleich.
- **Trennen:** Unter Synchronisation → „Trennen“ löscht Schlüssel und abgeleitetes Passwort vom Gerät. Die Liste bleibt auf dem Gerät und im Repo.
- **Passwort ändern:** auf allen Geräten trennen, im Repo die Datei `power-liste.json` löschen, dann mit dem neuen Passwort neu verbinden (erstes Gerät wie Schritt 4, die anderen mit „Übernehmen“).
- Gespeichert werden auf dem Gerät: Repo-Name, Schlüssel und ein aus dem Passwort abgeleiteter Schlüssel, nicht das Passwort selbst. Wer dein entsperrtes Gerät in der Hand hat, könnte sie auslesen. Der Schlüssel darf aber nur dieses eine Repo lesen und schreiben, und du kannst ihn auf GitHub jederzeit löschen.
- Das Repo muss **privat** sein. Ein öffentliches Repo lehnt die App ab.
- Synchronisation braucht https (z. B. GitHub Pages) oder `localhost`. Beim Doppelklick auf `index.html` geht sie nicht.

## Datenformat
Gespeichert wird ein JSON-Objekt unter dem Schlüssel `powerliste-b-v1` im localStorage. Es trägt eine Formatnummer `format` (aktuell **1**). Eine Sicherungsdatei sieht so aus:

```json
{
  "app": "power-liste",
  "format": 1,
  "appVersion": "1.0.0",
  "exportedAt": "2026-11-25T16:00:00.000Z",
  "data": { "name": "...", "tasks": { }, "cats": [ ], "inbox": [ ], "format": 1 }
}
```

Ändert sich die Datenstruktur, wird `FORMAT` in `js/app/01-grundlagen.js` erhöht und `migrate()` bringt ältere Daten auf den neuen Stand. Sicherungen aus einer neueren App-Version werden abgelehnt statt falsch gelesen.

## Ordnerstruktur
Wer am Code arbeiten will: Aufbau, Datenmodell und Arbeitsweise stehen in [DEVELOPING.md](DEVELOPING.md).


```
index.html             Einstieg der App
css/app.css            Gestaltung
js/app/                Logik, Ansichten, Export/Import (14 Teile, siehe DEVELOPING.md)
js/store.js            Laden und Speichern der Liste, merkt sich Änderungen für die Synchronisation
js/sync.js             Synchronisation: Verschlüsselung, GitHub, Einstellungen, Statusanzeige
sw.js                  Service Worker für den Offline-Betrieb
manifest.webmanifest   App-Name, Farben, Icons für die Installation
icons/                 App-Icons (SVG und PNG, auch für iOS und Android)
tests/test.html        Selbsttest (im Browser öffnen, siehe DEVELOPING.md)
tests/sync-zwei-geraete.js  Test der Synchronisation mit zwei Geräten (braucht Node.js und Playwright)
archiv/version-a.html  Prototyp Version A (Kategorien als Spalten), nur zum Nachschauen
archiv/v3-voll.html    ältere, umfangreichere Fassung (Routinen, Fokus-Bereiche, Eingangskorb)
.nojekyll              sorgt dafür, dass GitHub Pages die Dateien unverändert ausliefert
```

## Neue Version veröffentlichen
Bei jeder Änderung an den App-Dateien die Versionsnummer in `sw.js` (`VERSION`) und in `js/app/01-grundlagen.js` (`APP_VERSION`) erhöhen. Sonst behalten installierte Apps die alte Fassung im Offline-Cache. Neue Dateien zusätzlich in die Liste `FILES` in `sw.js` eintragen.

## Hosting
Die App wird über **GitHub Pages** veröffentlicht unter:

**<https://weirdoandbo.github.io/power-to-do-list/>**

Veröffentlicht wird direkt aus dem Branch `main`, Ordner `/` (Hauptverzeichnis). Es gibt keinen Build-Schritt und keinen Workflow: Was auf `main` liegt, ist ein bis zwei Minuten später online. Die leere Datei `.nojekyll` sagt GitHub, dass die Dateien unverändert ausgeliefert werden sollen.

Alle Pfade in der App sind relativ (`manifest.webmanifest`, Icons, `sw.js`, `start_url` und `scope` = `./`). Deshalb läuft sie auch unter dem Unterpfad `/power-to-do-list/` mit Offline-Start und Installation.

### Einmalig einrichten
1. Das Repository muss **öffentlich** sein (GitHub Pages ist sonst nur mit bezahltem Tarif möglich): **Settings → General**, ganz unten bei „Danger Zone“ → **Change visibility** → **Change to public** und bestätigen.
2. **Settings → Pages** (links im Menü unter „Code and automation“).
3. Bei **Build and deployment** → **Source**: **Deploy from a branch** wählen.
4. Bei **Branch**: `main` und Ordner `/ (root)` wählen, dann **Save**.
5. Ein bis zwei Minuten warten. Oben auf der Seite erscheint „Your site is live at https://weirdoandbo.github.io/power-to-do-list/“. Den Fortschritt sieht man auch im Reiter **Actions** („pages build and deployment“).

### Testen
- Die Adresse im Browser öffnen. Die App sollte mit Beispieldaten erscheinen.
- Offline: Seite einmal laden, dann Flugmodus an und neu laden. Die App muss weiter erscheinen.
- Installation: Am Handy bzw. in Chrome/Edge wie unter „Installieren“ beschrieben.

### Nach Änderungen
Jede Änderung, die auf `main` landet, wird automatisch neu veröffentlicht. Damit installierte Apps die neue Fassung auch bekommen, **immer `VERSION` in `sw.js` erhöhen** (und `APP_VERSION` in `js/app/01-grundlagen.js` gleich setzen). Ohne neue Versionsnummer liefert der Service Worker weiter die alte Fassung aus dem Offline-Cache. Nach dem Hochladen braucht eine installierte App meist ein- bis zweimal Schließen und Öffnen, bis die neue Version angezeigt wird.

### Gut zu wissen
- GitHub Pages hat **keine Vorschau-Adressen pro Pull Request**. Änderungen sieht man online erst nach dem Mergen in `main`. Vorher lokal testen (siehe „Lokal öffnen“).
- Alle Pages-Projekte unter `weirdoandbo.github.io` teilen sich denselben Browser-Speicher. Die App nutzt eigene Namen (`powerliste-b-v1` im localStorage, Caches `powerliste-…`), damit nichts kollidiert.
- Die Daten bleiben auch online nur im Browser des Geräts. Auf GitHub landet nichts davon.

## Backlog
- **Alarme an Uhrzeiten** (Idee von Bo): Ein To-do kann an eine Uhrzeit gekoppelt werden. Es gibt zwei Alarme: einen einstellbaren Ankündigungsalarm (z. B. 10, 15 oder 30 Minuten vorher, als ruhige Info, damit man rechtzeitig aufhören kann) und einen Alarm „Jetzt XY machen“. Einsatz z. B. für Pausen, Essen und Termine.
  - Offen: Wie funktionieren Alarme offline und ohne Tracking? Lokale Benachrichtigungen der PWA brauchen die Erlaubnis des Geräts, und Browser wecken eine geschlossene Web-App nicht zuverlässig. Eventuell braucht es später eine native Hülle oder einen Kalender-Export (.ics).
  - Offen: Wie klingt bzw. fühlt sich ein Alarm reizarm an (Ton wählbar, nur Vibration, nur Anzeige)? Gibt es Schlummern? Was passiert, wenn man gerade im Fokusmodus ist?
- **Angefangenes bleibt „aktiv“** (Idee von Bo): Ein angefangenes, noch nicht fertiges To-do bleibt sichtbar als aktiv markiert, damit man nach einer Unterbrechung (Alarm, Pause, Termin) gezielt dort weitermacht und nicht versehentlich bei einem anderen landet.
  - Offen: Wann gilt etwas als aktiv: beim Öffnen des Fokusmodus, über einen eigenen Knopf „Ich bin dran“ oder automatisch bei einer Unterbrechung durch einen Alarm?
  - Offen: Darf nur eines aktiv sein oder höchstens zwei bis drei (gegen Zerfasern)? Wo wird es angezeigt: als Leiste ganz oben „Weitermachen mit …“, als erste Karte in „Heute“ oder beim nächsten Öffnen der App?
  - Offen: Wie verhält es sich zu „Heute“ und zum Zurücksetzen um 4 Uhr? Bleibt ein aktives To-do über Nacht aktiv? Wann wird die Markierung still wieder entfernt, wenn man nicht zurückkehrt?
- **Mehrere Tage planen** (Idee von Bo, 05.12.2026): Mit dem Schalter „Planen“ (ab 1.1.4) wird bisher nur für heute eingeplant. Später sollen auch mehrere Tage im Voraus geplant werden können. Offen: Wie wählt man den Tag (Schalter pro Tag, Tagesleiste oben, Ziehen auf einen Tag)? Was passiert mit Ungeschafftem am Abend? Wie bleibt das reizarm?
- **Deadlines** (Idee von Bo): Ein To-do bekommt optional ein Datum. Offen: Wie zeigt man das ohne Druck (z. B. „noch 3 Tage“ statt Rot)? Wandern To-dos mit naher Deadline automatisch nach „Heute“ oder nur als sanfter Vorschlag? Erben Vorher-To-dos die Deadline?
- **„Zwingend heute“-Markierung** (Idee von Bo): eine stärkere Stufe als „Heute“, die oben steht und beim morgendlichen Leeren nicht verschwindet, bis sie erledigt ist. Offen: Wie viele sind sinnvoll (Begrenzung gegen Überforderung)?
- **Routinen** (Idee von Bo, noch nicht umgesetzt): Routine-To-dos sind eine eigene Art. Man legt sie in der jeweiligen Kategorie an und stellt ein, wie oft sie vorkommen.
  - a) Feste Tagesroutinen (Frühstück, Mittagessen, Abendessen) erscheinen automatisch einmal täglich in „Heute“.
  - b) Lose Routinen (Pflanzen düngen) zeigen in „Machbar“ nur an, wann sie zuletzt erledigt wurden.
  - Die Kategorie-Spalte bekommt dafür einen abgetrennten Bereich für Routinen, getrennt von den einmaligen To-dos.
  - In „Heute“ kann man optional eine Routine hinzufügen.
  - Offene Fragen: Liegt der Routinen-Bereich oben oder unten, und ist er eingeklappt? Woran unterscheidet die App Typ a und b: an einem Schalter „automatisch in Heute“ oder an der Häufigkeit? Was passiert, wenn eine feste Routine ausfällt? Sie sollte still verschwinden, ohne Schuldgefühl. Wie werden Häufigkeiten wie „2× pro Woche“ ohne festen Tag angezeigt? Können Routinen Voraussetzungen haben (Waschmittel kaufen → Wäsche waschen)? Zählen sie für den Fortschritt eines Ziels?
- Fokus-Bereiche pro Tag/Woche und „zuletzt etwas getan vor X Tagen“.
- Hinweis auf lange liegende To-dos („Was blockiert dich?“).
- Status-Farben (bereit / in Arbeit / liegt lange).
- ~~Daten exportieren und importieren (Datei).~~ Erledigt: Einstellungen → „Sicherung speichern“ / „Sicherung laden“.
- **Alle Geräte und Systeme** (Wunsch von Bo): Die App soll auf Handy, Tablet und Desktop laufen, unter iOS/macOS, Windows und Android. Das ist mit einer Web-App/PWA gegeben: ein Code für alle, installierbar auf dem Homescreen bzw. als Desktop-App, funktioniert offline.
  - Geräteabgleich: Daten liegen pro Gerät lokal. Für mehrere Geräte zuerst Export/Import per Datei; später optional ein Sync ohne Konto-Tracking (z. B. verschlüsselt über eigene Cloud-Datei oder direkt zwischen Geräten).
  - Einschränkungen auf iOS: Benachrichtigungen (wichtig für Alarme) gehen erst ab iOS 16.4 und nur, wenn die App auf dem Homescreen installiert ist; Safari kann lokale Daten nach längerer Nichtnutzung löschen, daher ist Export als Sicherung wichtig.
