# Weitere Tests

Neue Tests kommen hier als eigene Datei hinein, eine pro Pull Request oder Thema, z. B.
`tests/faelle/eingabefelder-hell.js`. So schreiben zwei Pull Requests nicht gleichzeitig ans Ende
von `tests/test.html` und bekommen keinen Konflikt.

Eine Datei enthält nur `test(…)`-Blöcke und kann alle Hilfen aus `tests/test.html` benutzen
(`freshApp`, `click`, `saved`, `expect` …):

```js
test('Eingabefelder im hellen Modus hell', async () => {
 await freshApp();
 // …
});
```

`tests/test.html` lädt alle `.js`-Dateien dieses Ordners alphabetisch nach den eigenen Tests. Das
klappt mit dem lokalen Server aus DEVELOPING.md (`python3 -m http.server`), weil er die Ordneransicht
liefert. Testnamen ohne Versionsnummer, die steht erst nach dem Mergen fest.
