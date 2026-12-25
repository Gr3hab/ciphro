# _dev: Werkzeuge, Tests, Redaktion

Dieser Ordner wird von GitHub Pages **nicht** veröffentlicht (Ordner mit `_` am Anfang ignoriert Jekyll). Hier liegen die Prüfseite mit Lösungen und alles, was nur für die Pflege gebraucht wird. Die Fakten selbst (`fakten.js` im Hauptordner) sind dagegen öffentlich, weil das Spiel sie braucht.

| Pfad | Inhalt |
| --- | --- |
| `tools/pruefen.html` | Prüfseite: Fehler, Vorrat, kommende Rätsel mit Lösungen. Im Browser öffnen (Doppelklick) oder `npm run pruefen` |
| `tools/bericht.js` | Faktenbericht als Text (`npm run bericht`), auch in jedem GitHub-Lauf |
| `tools/server.js` | Kleiner Webserver wie GitHub Pages (`npm run serve`) |
| `tools/sprachseiten.js` | Erzeugt `de/`, `en/`, `fr/`, `it/` (das Spiel je Sprache) aus `index.html` |
| `tools/seiten.js` | Erzeugt Archiv, Fakten nach Themen, Übersetzer, Bücherseite und `sitemap.xml` aus `fakten.js` (Texte: `tools/seiten-texte.js`, Übersetzer-Skript: `tools/uebersetzer.js`). Läuft jeden Tag von selbst (`.github/workflows/archiv.yml`) |
| `tools/indexnow.js` | Meldet geänderte Adressen an IndexNow (Bing & Co.), genutzt von den Abläufen `indexnow.yml` und `archiv.yml` |
| `tools/frozen.json` | Zuordnung von #1–#16 zum Zeitpunkt der Veröffentlichung |
| `tests/` | Automatische Tests (siehe unten) |
| `tests/veroeffentlicht-1-16.json` | Abzug der Rätsel #1–#16 vom Relaunch; geprüft werden seit 28.10.2026 nur noch #1–#8, Umlaute dort als AE, OE, UE, SS (ab #9 neuer Fahrplan ohne Umlaute) |
| `redaktion/` | Anleitung für neue Fakten, Quellenprüfung, geparkte Fakten, deren Satz nicht in die A–Z-Regeln passt (`geparkt-umlaute.js`) |
| `zaehler/` | Anonymer Zähler: Cloudflare Worker, Datenbank-Tabelle, Anleitung zum Einrichten und Ansehen der Zahlen |
| `nachweise/` | Bildschirmfotos vorher und nachher |

## Tests

```
cd _dev
npm ci
npx playwright install chromium
npm test
```

- `tests/daten.test.js`: Fakten (IDs, Themen, Satzregeln, Quellen, Kodierung), veröffentlichte Rätsel unverändert (Abzug #1–#8 und Vergleich mit `main` für alle Tage, die irgendwo auf der Welt schon live sind), nur A–Z an allen Tagen, ab #9 Sätze ohne Umlaute, ab #19 in allen Sprachen nur A–Z und höchstens 8 Wörter, geparkte Fakten, Französisch und Italienisch vollständig, gleiche Fakten in allen vier Sprachen ab #9, kein Thema doppelt pro Tag, Verschlüsselung, Zeitzonen und Sommerzeit, Vorrat und Wiederholung.
- `tests/seiten.test.js`: erzeugte Seiten aktuell, keine Lösung eines Tages, der irgendwo noch läuft, Titel, Beschreibung, canonical, Sprachfassungen, Brotkrümel, alle Links führen wohin, Codes wie im Spiel, Lösung zugeklappt, jeder Fakt genau einmal im richtigen Thema, Sitemap, Übersetzer im Browser (Lesarten, Spiegel, Verschiebung, Umlaute, Kopieren), kleine Handys bis 214 Pixel.
- `tests/symmetrie.js`: Messwerkzeug (kein eigener Test), prüft in `layout.test.js` und `seiten.test.js`, ob Spiel, Fenster und alle Seiten spiegelgleich sind.
- `tests/zaehler.test.js`: anonymer Zähler ohne Cloudflare (nachgebildete Datenbank, SQL in SQLite): nur gültige Meldungen von ciphro.eu, nur Summen, Statistik nur mit Schlüssel.
- `tests/spiel.test.js`: im echten Browser (Chromium): Kurz-Einstieg und Erstbesuch über einen geteilten Link, Linkvorschau, Regelzeile, Links mit Nummer, Stufe und Sprache, Zeitzonen, Farben für Hilfe, alte Spielstände, Uhr und Pause, zwei Tabs, Teilen, Statistik und Serie, Tageswechsel, Vorrat erschöpft, Tastatur, Barrierefreiheit (axe), offline, Zähler nur mit Zustimmung (Frage im Ergebnis, nur auf ciphro.eu, Global Privacy Control).
- `tests/layout.test.js`: 320 bis 1280 px, Hoch- und Querformat, alle vier Sprachen: nichts ragt hinaus, nichts überlappt, Tasten und Zahlen darauf groß genug, Regelzeile nicht abgeschnitten, längste Wörter passen in eine Zeile.

Einzelne Teile: `npm run test:daten`, `npm run test:spiel`. Die Uhrzeit in den Browsertests ist fest (24. Oktober 2026, Wien), die Tests sind deshalb jeden Tag gleich.
