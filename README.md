# Crypto Miner

3D-Idle-Spiel im Browser von FDStudios: vom Studentenzimmer mit einer gebrauchten Grafikkarte bis zum Mining-Imperium im Alpenbunker.

Spielen: https://fdstudios2k.github.io/crypto-idle/ (sobald GitHub Pages für dieses Repo eingeschaltet ist)

- `index.html`, `style.css`: Seite und Aussehen
- `js/`: Spiel (`engine.js` Regeln, `world.js` Karte, `app.js` Oberfläche, `save.js` Spielstand, `mod-*.js` und `ui-*.js` Module)
- `img/`: Bilder und Texturen

## Stand 27.12.2026

- Im Menü steht unten rechts „© FDStudios“.
- Web-App für den Home-Bildschirm: `manifest.webmanifest`, Symbole `icon-*.png`, `sw.js` (Start auch ohne Netz).
- Vollbild: über das Symbol auf dem Home-Bildschirm startet das Spiel ohne Browserleisten. Am iPhone in Safari „Teilen“, dann „Zum Home-Bildschirm“. Auf Android und am PC gibt es zusätzlich den Knopf „Vollbild“.
- iPhone-Vollbild: `html.app` (vom Home-Bildschirm gestartet) füllt die ganze Höhe und hat oben einen deckenden Streifen (`#kopf`), sonst legt iOS dort eine Unschärfe darüber. Die Statusleisten-Einstellung liest iOS nur beim Hinzufügen des Symbols.
- Spielstand: wird alle paar Sekunden im Browser des Geräts gespeichert (`cryptominer.main`). Die Cloud-Speicherung gibt es nur im Claude-Konto; außerhalb steht in den Einstellungen „Nur auf diesem Gerät gespeichert“. Mit „Sichern“ und „Laden“ lässt sich der Stand als Text auf ein anderes Gerät mitnehmen.
- „© FDStudios“ steht in den Einstellungen unten rechts und auf dem Ladebild.
- Nach jeder Änderung am Spiel `python3 sw.py` aufrufen, sonst liefert der Service Worker alte Dateien.
