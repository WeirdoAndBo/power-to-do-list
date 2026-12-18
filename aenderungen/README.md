# Notizen für die Änderungsliste

Jeder Pull Request, der etwas an der App ändert, legt hier **eine eigene Datei** an, z. B.
`aenderungen/eingabefelder-hell.md`. Nie in die Liste in `README.md` schreiben und nie die
Versionsnummer ändern: Das macht beim Mergen `.github/workflows/nach-dem-mergen.yml`.

So sieht die Datei aus:

```
stufe: fix
- **Eingabefelder im hellen Modus hell, ab {version}**: Was sich für Nutzer*innen ändert, in ganzen Sätzen.
```

- Erste Zeile `stufe: neu` für eine neue Funktion (1.26.0 → 1.27.0) oder `stufe: fix` für Korrektur
  und Feinschliff (1.26.0 → 1.26.1). Ohne diese Zeile gilt `fix`.
- Danach der Eintrag genau so, wie er in `README.md` stehen soll. `{version}` wird beim Mergen durch
  die neue Version ersetzt (ohne `-d`).
- Beim Mergen kommt der Eintrag oben in die Liste unter „Version D“ in `README.md`, die Datei wird gelöscht.
