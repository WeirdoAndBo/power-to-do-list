# Hinweise für Claude

Ausführlich in [DEVELOPING.md](DEVELOPING.md). Damit Pull Requests nicht ständig Konflikte bekommen, gilt:

- Pull Requests gehen gegen `main`.
- **Versionsnummer nie ändern** (`VERSION` in `sw.js`, `APP_VERSION` in `js/app/01-grundlagen.js`), auch nicht im Titel des Pull Requests. Das erledigt `.github/workflows/nach-dem-mergen.yml` beim Mergen.
- **Nicht in die Änderungsliste in `README.md` schreiben.** Stattdessen eine eigene Datei `aenderungen/<thema>.md` anlegen (Aufbau in `aenderungen/README.md`, `{version}` als Platzhalter, erste Zeile `stufe: neu` oder `stufe: fix`).
- **Neue Tests als eigene Datei in `tests/faelle/`**, nicht ans Ende von `tests/test.html`. Testnamen ohne Versionsnummer.
- **CSS steht in `css/`, eine Datei pro Ort der App** (Tabelle „Welche CSS-Datei enthält was“ in DEVELOPING.md). Neue Regeln in den passenden Abschnitt der passenden Datei stellen, nicht ans Dateiende (dort schreiben sonst alle Pull Requests an dieselbe Stelle).
- **Gleiches an einem Ort:** Was an mehreren Orten vorkommt (Knöpfe, Felder, Planungsschalter …), steht einmal in `css/bausteine.css`, Karten und To-Dos in `css/karten.css`. Ortsdateien enthalten nur, was dort anders ist. Keine Regel doppelt anlegen, sondern die vorhandene ändern.
- Eine neue CSS- oder JS-Datei in `index.html` und in `FILES` in `sw.js` eintragen (gleiche Reihenfolge).
- In CSS-Kommentaren keine Versionsnummern, sondern kurz, wofür die Regel da ist.
- Bekommt ein Pull Request das Label „Konflikt“ oder lehnt GitHub einen Push ab: `git fetch origin main` bzw. den eigenen Branch holen und mergen, nicht force-pushen.
