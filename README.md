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

## Stand 28.12.2026

- Börse neu aufgebaut: Linienchart mit teuer/günstig-Zonen (5 Minuten bis 1 Tag), Handelslimits mal 20. Regeln in `js/mod-trade.js`: Long und Short mit Hebel bis 10×, Stopp, Gewinnziel, nachziehender Stopp, Aufträge bei Wunschkurs, Sparplan. Die ganze Positionsgröße zählt zum Handelslimit.
- Immobilien in `js/mod-immo.js`: Hauspreise schwanken langsam und nach Nachrichten. Alte Gebäude kann man kündigen, vermieten oder verkaufen (`s.sites[i].v`).
- Handel öffnet sich groß (`body.gross`) und verdeckt die Kopfleiste. Darüber erscheinen nur Störung, Paketbote, Weltereignisse und Nachrichten zu eigenen Währungen.
- Trading-Bot in `js/mod-bot.js`, getrennt vom eigenen Depot: Blitzhandel als kleines Nebeneinkommen. Ab Stufe 5 der Traderin auf Wunsch längere Trades mit eigenem Budget, das man einzahlt und wieder auszahlen lassen kann.
- Upgrade „RGB-Beleuchtung“ samt Lichtsäulen im Raum entfernt. Die leere erste Zeile der Deko-Liste hält alte Spielstände gültig.
- Umzug: alle Karten werden verschmolzen und ziehen ins neue Gebäude. Verschmelzen zeigt vorher, was herauskommt.
- Praktikant klickt selbst: 0,5 (Stufe 1) bis 5 Klicks je Sekunde (Stufe 10, voll geschult). Eigene Klicks geben einen eigenen Boost, Upgrades dafür unter „Upgrades“.
