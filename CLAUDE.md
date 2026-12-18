# Hinweise für Claude

Ausführlich in [DEVELOPING.md](DEVELOPING.md). Damit Pull Requests nicht ständig Konflikte bekommen, gilt:

- Pull Requests gehen gegen `version-d`.
- **Versionsnummer nie ändern** (`VERSION` in `sw.js`, `APP_VERSION` in `js/app/01-grundlagen.js`), auch nicht im Titel des Pull Requests. Das erledigt `.github/workflows/nach-dem-mergen.yml` beim Mergen.
- **Nicht in die Änderungsliste in `README.md` schreiben.** Stattdessen eine eigene Datei `aenderungen/<thema>.md` anlegen (Aufbau in `aenderungen/README.md`, `{version}` als Platzhalter, erste Zeile `stufe: neu` oder `stufe: fix`).
- **Neue Tests als eigene Datei in `tests/faelle/`**, nicht ans Ende von `tests/test.html`. Testnamen ohne Versionsnummer.
- Neue CSS-Regeln zu ihrem Thema in `css/app.css` stellen, nicht ans Dateiende (dort schreiben sonst alle Pull Requests an dieselbe Stelle).
- Bekommt ein Pull Request das Label „Konflikt“ oder lehnt GitHub einen Push ab: `git fetch origin version-d` bzw. den eigenen Branch holen und mergen, nicht force-pushen.
