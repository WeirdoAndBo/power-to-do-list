// Läuft nach jedem Merge in main (siehe .github/workflows/nach-dem-mergen.yml).
//
// 1. Erhöht die Versionsnummer in sw.js und js/app/01-grundlagen.js, wenn seit der letzten
//    Versionsnummer App-Dateien geändert wurden. Pull Requests selbst ändern die Versionsnummer nie, deshalb
//    stoßen zwei offene Pull Requests dort nicht mehr zusammen.
// 2. Übernimmt die Notizen aus aenderungen/*.md oben in die Liste in README.md, setzt dabei
//    die neue Version für {version} ein und löscht die Notizdateien.
//
// Aufruf: node .github/scripts/nach-dem-mergen.mjs <Datei mit den seit der letzten Version geänderten Dateien>
// Schreibt die neue Version (oder nichts) nach stdout. Ohne Werkzeuge außer Node.
// Mehrfach hintereinander aufgerufen ändert es nichts mehr: Alle Notizen sind dann verbraucht und
// seit der neuen Version hat sich nichts geändert. Deshalb geht auch nichts verloren, wenn mehrere
// Merges kurz hintereinander kommen: Der nächste Lauf nimmt alles mit, was noch offen ist.

import { readFileSync, writeFileSync, readdirSync, unlinkSync, existsSync } from 'node:fs';

const SW = 'sw.js';
const GRUNDLAGEN = 'js/app/01-grundlagen.js';
const README = 'README.md';
const NOTIZEN = 'aenderungen';
const MARKE = '<!-- Neue Einträge setzt .github/scripts/nach-dem-mergen.mjs';

// Dateien, deren Änderung keine neue Version braucht (sie kommen nicht in die App).
const ohneVersion = f =>
  f.endsWith('.md') || f.startsWith('.github/') || f.startsWith('tests/') ||
  f.startsWith('archiv/') || f.startsWith('android/') || f.startsWith(NOTIZEN + '/') || f === '.gitignore' || f === '.nojekyll';

const geaendert = readFileSync(process.argv[2], 'utf8').split('\n').map(s => s.trim()).filter(Boolean);

// Notizen lesen. Erste Zeile darf „stufe: neu“ (neue Funktion, 1.26.0 → 1.27.0) oder
// „stufe: fix“ (Korrektur oder Feinschliff, 1.26.0 → 1.26.1) sein; ohne Angabe gilt „fix“.
const notizen = existsSync(NOTIZEN)
  ? readdirSync(NOTIZEN).filter(f => f.endsWith('.md') && f.toLowerCase() !== 'readme.md').sort()
  : [];
let stufe = 'fix';
const eintraege = [];
for (const datei of notizen) {
  let text = readFileSync(`${NOTIZEN}/${datei}`, 'utf8').replace(/\r\n/g, '\n');
  const kopf = text.match(/^stufe:\s*(neu|fix)\s*\n/i);
  if (kopf) {
    if (kopf[1].toLowerCase() === 'neu') stufe = 'neu';
    text = text.slice(kopf[0].length);
  }
  text = text.trim();
  if (text) eintraege.push(text);
}

const appGeaendert = geaendert.some(f => !ohneVersion(f));
if (!appGeaendert && !eintraege.length) {
  // Nur Doku, Tests oder Workflow: keine neue Version.
  process.exit(0);
}

const sw = readFileSync(SW, 'utf8');
const alt = sw.match(/const VERSION = '(\d+)\.(\d+)\.(\d+)(-[a-z]+)?';/);
if (!alt) throw new Error('VERSION in sw.js nicht gefunden');
let [, major, minor, patch, endung = ''] = alt;
if (stufe === 'neu') { minor = String(+minor + 1); patch = '0'; } else patch = String(+patch + 1);
const ohneEndung = `${major}.${minor}.${patch}`;
const neu = ohneEndung + endung;

writeFileSync(SW, sw.replace(alt[0], `const VERSION = '${neu}';`));
const grundlagen = readFileSync(GRUNDLAGEN, 'utf8');
const altApp = grundlagen.match(/const APP_VERSION = '[^']*';/);
if (!altApp) throw new Error('APP_VERSION in js/app/01-grundlagen.js nicht gefunden');
writeFileSync(GRUNDLAGEN, grundlagen.replace(altApp[0], `const APP_VERSION = '${neu}';`));

if (eintraege.length) {
  const readme = readFileSync(README, 'utf8');
  const i = readme.indexOf(MARKE);
  if (i < 0) throw new Error('Marke für neue Einträge in README.md nicht gefunden');
  const zeilenende = readme.indexOf('\n', i) + 1;
  const block = eintraege.map(e => e.replaceAll('{version}', ohneEndung)).join('\n') + '\n';
  writeFileSync(README, readme.slice(0, zeilenende) + block + readme.slice(zeilenende));
  for (const datei of notizen) unlinkSync(`${NOTIZEN}/${datei}`);
}

process.stdout.write(neu);
