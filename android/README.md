# Android-App mit Widget

Eine kleine Android-Hülle um die Web-App. Sie zeigt <https://weirdoandbo.github.io/power-to-do-list/> ohne Browser und bringt zwei Widgets mit: „Heute“ (Tagesplan) und „Neues To-Do“ (rundes „+“). Am Web-Code ändert sie nichts.

- **Neue Versionen der Liste** kommen wie bisher von selbst. Eine neue APK braucht es nur, wenn sich hier in `android/` etwas ändert.
- **Ohne Internet** geht sie wie die installierte Web-App. Nur beim allerersten Start braucht sie einmal Netz.
- **Eigener Speicher:** Die App sieht die Liste aus Chrome nicht. Übernehmen geht über die Synchronisation oder über „Sicherung speichern“ und „Sicherung laden“.
- **Ab Android 11.** Kein Play Store nötig.

## Das Widget „Heute“

Es zeigt den heutigen Tagesplan so, wie die App ihn zeichnet: dieselben Karten in derselben Reihenfolge, Abschnitte und Pausen. Was noch wartet, ist eingeklappt, die Zahl rechts klappt es auf. Unten steht „Heute geschafft“. Ein Tipp auf den Text zeigt das To-Do an seinem Ort in der Übersicht, ein Tipp auf die Kopfzeile öffnet den Tagesplan. Der Schalter „Planen“ im Kopf blendet an jeder Zeile einen Planungsschalter ein, der das To-Do aus dem Tag nimmt (`Planung.java`). Das runde „+“ unten rechts trägt direkt für heute ein, ohne die App zu öffnen (Eingabezeilen wie beim zweiten Widget).

**Abhaken:** Der Kreis vor jedem To-Do hakt ab. Wieder öffnen geht unter „Heute geschafft“. Das Widget schreibt nie selbst in die Liste. Es merkt sich nur den Tipp (`Haken.java`), und die Web-App hakt ab, so wie bei einem Tipp in der App (`bruecke.js`). Läuft sie im Hintergrund noch, geht das sofort, sonst beim nächsten Öffnen. Erst dann kommt es auch auf andere Geräte. Absichtlich startet das Widget keine zweite, unsichtbare Web-App: Zwei gleichzeitig offene Listen haben schon einmal Daten gefährdet.

Woher es die Daten hat: Nach jedem Speichern gibt die App eine kleine Kopie des Tagesplans an das Widget (`assets/bruecke.js`), für heute und die nächsten sechs Tage. Die Kopie liegt nur im geschützten Speicher der App. Das Widget gleicht nicht selbst ab: Was du auf einem anderen Gerät änderst, steht dort erst, wenn du die App auf dem Handy geöffnet hast.

## Das Widget „Neues To-Do“

Der runde „+“-Knopf vom Computer (Größe in `res/values/masse.xml`, `app_icon`, dort steht auch `knopf` für das „+“ im Widget „Heute“ und den Knopf zum Schließen). Er öffnet über dem Startbildschirm eine Eingabezeile je Bereich, eingetragen wird in dessen Sammlung. Das „+“ in der Zeile wählt Art, Wiederholung und Datum, der Schalter „Für heute“ setzt es zusätzlich in den Tagesplan. Die App geht dafür nicht auf. Wie beim Abhaken merkt sich Android den Eintrag nur (`Eintraege.java`), und die Web-App trägt ihn ein, sobald sie läuft, spätestens beim nächsten Öffnen.

## Datenschutz

Keine Google-Dienste, keine Werbung, keine Statistik in der App. Abgeschaltet sind außerdem die Google-Sicherung für diese App, die Adressprüfung (Safe Browsing) und die Nutzungsstatistik der Web-Ansicht. Verbindungen gibt es wie bei der Web-App zu GitHub Pages und, wenn eingerichtet, zur Synchronisation, dazu einmal am Tag und bei „Nach Update suchen“ zu GitHub, um nach einer neuen APK zu sehen.

Nicht in der Hand der App: Google Play Protect kann auf dem Handy beim Installieren anbieten, die APK zum Prüfen an Google zu schicken. Das lässt sich dort ablehnen.

## Einmal einrichten: Signierschlüssel

Android nimmt Updates nur an, wenn sie mit demselben Schlüssel signiert sind. Er liegt nicht im Repository.

1. Schlüssel erzeugen (braucht Java), dabei ein langes Passwort wählen:
   ```
   keytool -genkeypair -keystore powerliste.keystore -storetype PKCS12 -alias powerliste -keyalg RSA -keysize 4096 -validity 20000 -dname "CN=Power-Liste"
   base64 -w0 powerliste.keystore > powerliste.keystore.txt
   ```
   (macOS: `base64 -i powerliste.keystore -o powerliste.keystore.txt`)
2. Auf GitHub unter **Settings → Secrets and variables → Actions → New repository secret** zwei Secrets anlegen: `ANDROID_KEYSTORE` mit dem Inhalt von `powerliste.keystore.txt` und `ANDROID_KEYSTORE_PASSWORT` mit dem Passwort.
3. Datei und Passwort zusätzlich sicher aufheben, z. B. im Passwortmanager. Ohne sie gibt es keine Updates mehr, nur noch eine Neuinstallation.
4. **Actions → Android-App → Run workflow**. Nach ein paar Minuten steht die APK unter **Releases**.

Danach baut jeder Merge, der `android/` ändert, von selbst ein neues Release.

## Installieren (du und Freunde)

1. Auf dem Handy <https://github.com/WeirdoAndBo/power-to-do-list/releases/latest/download/power-liste.apk> öffnen und die Datei antippen.
2. Android fragt einmal, ob der Browser Apps installieren darf: erlauben.
3. Widget: lange auf den Startbildschirm drücken → Widgets → Power-Liste → „Heute“ oder „Neues To-Do“.

Gibt es eine neue APK, sagt die App beim Öffnen Bescheid (sie schaut höchstens einmal am Tag auf GitHub nach). Jederzeit selbst nachsehen: im Menü ⋯ oben rechts „Nach Update suchen“ wählen (steht auch am App-Icon, wenn man lange darauf drückt, sofern der Startbildschirm solche Einträge zeigt). Updates installiert man genauso darüber, die Liste bleibt erhalten. Nicht vorher deinstallieren, das löscht sie auf diesem Gerät.

**Apps ohne Registrierung bei Google:** Google führt ab 2027 schrittweise weltweit ein, dass Android nur noch Apps registrierter Entwickler*innen ohne Umweg installiert. Diese App ist nicht registriert. Sobald das Handy sie deshalb ablehnt, gibt es drei Wege:

- Auf jedem Handy einmal umstellen: Einstellungen → System → Entwickleroptionen → „Allow apps from unverified developers“ (deutscher Name kann abweichen), 24 Stunden warten, dauerhaft erlauben. Dabei erfährt Google nichts über dich als Entwickler*in. ([Google-Hilfe](https://support.google.com/android/answer/17588095))
- Kostenloses Google-Konto für kleine Verteilung, ohne Ausweis, bis 50 Geräte. Dafür kennt Google das Konto und die App. ([Google](https://developer.android.com/blog/posts/android-developer-verification-2027))
- Mit Kabel und `adb install power-liste.apk` vom Computer.

## Selbst bauen und ändern

Den Ordner `android/` in Android Studio öffnen, oder mit installiertem Android SDK `./gradlew assembleDebug`. Die Testfassung heißt intern anders und liegt neben der echten App.

| Datei | Inhalt |
| --- | --- |
| `app/src/main/assets/bruecke.js` | liest den Tagesplan aus der Web-App, Sicherungsdatei, „App verlassen“ |
| `…/MainActivity.java` | Fenster mit der Web-App: Zurück-Taste, Links, Dateien, Leistenfarben |
| `…/HeuteWidget.java`, `HeuteZeilen.java` | Widget „Heute“ und wie seine Zeilen aussehen |
| `…/Karten.java` | was im Widget „Heute“ in welcher Zeile steht |
| `…/PlusWidget.java`, `EintragenActivity.java`, `Eintraege.java` | Widget „Neues To-Do“, seine Eingabezeilen und was die App noch übernehmen muss |
| `…/NeueVersion.java` | Hinweis auf eine neue APK |
| `…/Stand.java` | gespeicherte Kopie des Tagesplans |
| `…/Haken.java`, `TippActivity.java` | im Widget Abgehaktes, das die App noch übernehmen muss |
| `app/src/androidTest/…/AppTest.java` | Prüfung im Emulator, läuft bei jedem Pull Request |

### App-Icon ändern

Das Icon der Android-App steckt in der APK, die Web-App hat eigene Dateien in `icons/`. Beides ändern:

1. Neues Bild quadratisch als PNG mit **512 × 512 Pixeln**. Der Hintergrund füllt das ganze Bild, das Motiv bleibt in den mittleren 80 %, denn Android schneidet die Ecken ab.
2. Android: `app/src/main/res/drawable-nodpi/icon_bild.png` ersetzen (gleicher Name). Zeigt sich am Rand eine andere Farbe, `symbolgrund` in `app/src/main/res/values/farben.xml` an den Hintergrund anpassen.
3. Web-App: in `icons/` dasselbe Bild als `icon-maskable-512.png`. Dazu mit runden Ecken `icon-512.png` und `icon-192.png` (192 × 192), ohne runde Ecken `apple-touch-icon.png` (180 × 180) und als Vektor `icon.svg` (Symbol im Browser-Tab).

Auf GitHub geht das ohne Programm: den Ordner öffnen, **Add file → Upload files**, das Bild mit demselben Namen hineinziehen und unten „Create a new branch … and start a pull request“ wählen.

Braucht die Brücke eine Funktion, die in `js/` umbenannt wurde, schlägt `tests/faelle/android-widget.js` fehl. Die Paketkennung `io.github.weirdoandbo.powerliste` nie ändern, sonst ist es für Android eine andere App mit leerer Liste.
