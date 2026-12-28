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

- Börse neu aufgebaut: Linienchart mit teuer/günstig-Zonen (5 Minuten bis 1 Tag), Handelslimits mal 20. Regeln in `js/mod-trade.js`: Long und Short mit Hebel bis 10×, Stopp, Gewinnziel, nachziehender Stopp und Aufträge bei Wunschkurs. K.O.-Schwellen stehen im Formular, an jeder Position und im Chart. Fehlt Verlauf bis zu einem Tag, wird er erwürfelt (`fill` und `E.past`). Die ganze Positionsgröße zählt zum Handelslimit.
- Umzug: das alte Gebäude wird automatisch verkauft (90 % des Kaufpreises, gemietete werden gekündigt), alle Karten ziehen mit um. Verkaufte Gebäude stehen still auf der Karte.
- Kein Verschmelzen mehr: sind alle Plätze belegt, verkauft der Kauf einer stärkeren Karte die schwächste und baut die neue ein (`swapPlan`, `netCost`). Alte Stände mit Sternen wandelt `unstar` um.
- Netzwerk-Schwierigkeit greift erst ab etwa der Container-Farm Island, Handelsgewinne zählen dafür nicht. Preise und Erträge sind darauf abgestimmt.
- Netzstrom kostet je nach Standort 30 bis 70 % des Ertrags (`B.strom`), Kraftwerke sparen das ein und zeigen Ersparnis und Laufzeit bis zur Bezahlung (`plantSave`).
- Währungen in `COINS` (`js/engine.js`): `vol` spreizt die Schwankung (Dogecoin viel, Bitcoin wenig), `up` den Anteil am steigenden Grundtrend (Bitcoin und Ethereum stark, Spaßwährungen kaum). Der Schürfertrag hängt nicht an `up`.
- Markt (`market`): echter Zufallsweg mit wechselnder Unruhe, Sprüngen und schwacher Rückkehr zum Grundtrend. Aus dem Verlauf lässt sich nichts ablesen, Nachrichten kommen erst mit der Bewegung und verpuffen manchmal.
- Insider-Infos (`whale`, `makeTip`, `tipInfo`) kauft man bei den Kontakten, in drei Stufen, sie stimmen immer. Absprachen laufen auch von allein, die sieht man nur nicht. Die früheren Insider-Upgrades werden beim Laden erstattet (`OLD_UPS`).
- Kontakte (`js/mod-contacts.js`, `js/ui-contacts.js`, Reiter unter Team): acht erfundene Personen für Rabatte, billigen Strom, Kredit, Insider-Infos und Kursabsprachen, einmalig oder als Vertrag gegen Schweigegeld. Jeder Deal zeigt vorher Preis, Wirkung, Risiko und Strafe. Verdacht (0 bis 100) steigt durch Deals und auffälliges Handeln (hoher Hebel mit fast allem Geld, sehr viele schnelle Geschäfte, riesige Gewinne, Rugpull) und sinkt mit der Zeit.
- Fälle (`CASES`): Kripo, Finanzaufsicht und Netzbetreiber fragen in Dialogen mit mehreren Antworten nach. Ohne Antwort gilt nach 90 Sekunden die erste, sichere. Neue Fälle brauchen nur einen Eintrag dort und einen Anlass (`notice` oder `due`). Prüfung: `tools/pruefung-kontakte.js` im Projektordner.
- Stablecoin „Euro Coin“ (`fix`): ab Spielbeginn schürfbar, Kurs fest 1 €, bringt 85 % des besten offenen Coins bei Normalkurs (`B.stable`), nicht handelbar.
- Sparplan im Handel: legt jede Minute einen Anteil des Geldes in einer Währung an.
- `sw.py` zählt die Versionskennung im Ladebild hoch, sobald sich etwas geändert hat.
- Handel öffnet sich groß (`body.gross`) und verdeckt die Kopfleiste. Darüber erscheinen nur Störung, Paketbote, Weltereignisse und Nachrichten zu eigenen Währungen.
- Trading-Bot in `js/mod-bot.js`, getrennt vom eigenen Depot: Blitzhandel als kleines Nebeneinkommen. Ab Stufe 5 der Traderin auf Wunsch längere Trades mit eigenem Budget, das man einzahlt und wieder auszahlen lassen kann.
- Upgrade „RGB-Beleuchtung“ samt Lichtsäulen im Raum entfernt. Die leere erste Zeile der Deko-Liste hält alte Spielstände gültig.
- Praktikant klickt selbst: 0,5 (Stufe 1) bis 5 Klicks je Sekunde (Stufe 10, voll geschult). Eigene Klicks geben einen eigenen Boost, Upgrades dafür unter „Upgrades“.
- Sechsmal so viele Kartenplätze wie am Anfang, dafür kostet und bringt jede Karte nur ein Sechstel (`PACK` = 3 × `DICHT` in `js/engine.js`). `DICHT` verdoppelt seit Version 25 Plätze, Schwellen und Mengenboni und halbiert die Preise, das Spieltempo bleibt gleich. `load` rechnet Stände mit kleinerem `pack` um, `repack` die ganz alten; `cardB` gleicht die alten Einzelboni aus.
- Rack-Reihen stehen je Raum in `racks` (`js/rooms-a.js`, `js/rooms-b.js`): 6, 12, 11, 18, 24, 36, 30, 45, 60, 96 und 144 Racks. Gänge vor den Racks mindestens 1 m frei lassen, sonst kommen die Leute nicht hin. Von weitem zeichnet `fotoCard(i, 2)` Karten mit drei Flächen aus den kleinen Feldern unten in `front.webp`. Der Alpenbunker zeigt 2.880 seiner 3.840 Plätze, die besten Karten zuerst.
- Karten-Upgrades und Mengenboni (`MILE`) gelten für alle Karten gemeinsam. Eine neuere Karte ist dadurch immer stärker als eine ältere.
- Realistischere Beträge (Version 13): Startpreise wie bisher, spätere Preise und Erträge sind bis etwa 900-mal kleiner (RTX 4090 ab 3.500 €, Alpenbunker 900 Mio. €). Alle Prozente aus Upgrades, Team, Laboren, Mengenboni und Erfolgen addieren sich in einem Topf (`d.pool`). Ältere Stände rechnet `revalue`/`rebalance` in `js/engine.js` einmal um (Kennung `eco`), Module über `revalue(roh, n)`.
- `rgb` an einer Karte (RX 7900 XTX bis RTX 5090): animierte Beleuchtung an der Karte im Rack und auf dem Bild im Kartenmenü (Maske `led-<Nummer>.webp` neben dem Kartenbild, `led: 1` in `js/marken.js`).
- Vorderseiten der Karten im Rack kommen aus den Kartenbildern (`img/karten/<Satz>/front.webp`, Felder je Karte in `form.foto` in `js/marken.js`, Aufbau in `fotoCard` in `js/world.js`). Die Lüfter sind eigene Scheiben und drehen sich. Ohne `foto` (neutraler Satz) baut `cardGeo` die Karte aus Flächen.
- Weiche Lichtflecken und Schatten mit `K.soft` (`js/kit.js`) erzeugen, nicht mit `<canvas>`: auf dem iPhone waren die Lichtflecken aus dem Canvas voller bunter Pixel.
- `rack` an einer Karte (H200, B200, Antminer, Quanten-Prototyp): kein RGB am Gerät, dafür leuchtet das ganze Rack (`rackLight` in `js/world.js`). Räume mit mehr als sechs Racks zeichnen entfernte Karten vereinfacht (`lod` in `js/world.js`).
- Update beim Start: `UPDATE` in `index.html` sieht beim Öffnen nach einer neuen Fassung, lädt sie hinter dem Ladebild und startet neu. Ohne oder mit sehr langsamem Netz geht es nach höchstens 2,5 Sekunden mit der gespeicherten Fassung los. `sw.js` lädt nur geänderte Dateien.
- Chart als Linie oder Kerzen umschaltbar (Linie ist Standard, Wahl bleibt gespeichert).
- Stop-Loss und automatischer Verkauf sind freiwillig und werden als Wunschkurs in Euro eingetippt, leer heißt aus: für den Bestand (`setGuard`, löst einmal aus), für Long und Short (`slAt`, `tpAt`) und für offene Positionen (`protect`). Alte Prozentwerte rechnet das Laden in Kurse um.
- Alle Zeiträume von 1m bis AT sind Ausschnitte desselben Verlaufs: jede Kerzenreihe (`tiers` in `js/mod-trade.js`) ist ein Vielfaches der feineren und wächst mit jedem Schritt mit. Was vor dem Spielstart lag, erwürfelt `E.past` einmal für gut ein Jahr; „AT“ (`Trade.all`) hängt davor `E.history` ab dem echten Starttag (`born`). Prozentuale Achse, damit gleiche Bewegungen gleich groß aussehen.
- Livekurs mit Punkt am rechten Rand, grün oder rot nach dem letzten Schritt. Volatilität nur als niedrig, mittel, hoch (`volName`). Grundtrend (`u`) und Lebhaftigkeit (`q`) jeder Währung wandern zufällig.
- Marken austauschbar: Namen, Texte, Farben, Schriftzüge und Bauformen der Karten stehen in `js/marken.js`, Bilder in `img/karten/echt` und `img/karten/neutral`. Umschalten mit `const aktiv = 'neutral'` und danach `python3 sw.py`. Spielstände bleiben gültig. Für eine öffentliche Fassung zusätzlich den Satz `echt` und den Ordner `img/karten/echt` löschen. Auf den Karten stehen nur Schriftzüge, keine Originallogos.
- Figuren (`js/people.js`): Modelle und aufgezeichnete Bewegungen aus Microsoft Rocketbox (MIT, Lizenz in `js/fig/LICENSE.txt`), verkleinert in `js/fig/` und `img/fig/`. Jede Datei wird erst geladen, wenn die Figur gebraucht wird. `People.dur(rolle, geste)` nennt die Länge einer Geste.
- Arbeit der Figuren: `JOB` in `js/world.js` legt je Beruf fest, was jemand wie oft tut. Ein Plan ist eine Liste von Schritten `{ s: Platz, a: Bewegung, d: Dauer }`. Die Arbeitsplätze (Trading-Tisch, Prüfstand, Büro, Kameras, Werkbank, Kühlgerät, Schaltschrank) stehen in `js/arbeit.js`, suchen sich in jedem Raum selbst eine freie Stelle und erscheinen erst, wenn der passende Beruf eingestellt ist. Beim Kartentausch wird die echte Karte aus dem Rack genommen (gleiche Geometrie wie im Fach).
- Mehr Risiko beim Handel (Version 15): Kurse laufen streckenweise in eine Richtung (`B.run`), die Zonen sind nur noch grobe Hinweise. Hebel-Trades kosten Haltekosten (Hebel² / `Trade.Z.hold` je Minute), beim K.O. (75 % Verlust) ist der ganze Einsatz weg, nie mehr. Schocknachrichten (`SHOCK`) reißen Kurslücken, aber nie bei einer Währung mit laufender Absprache (`s.tip`). „Volles Risiko“ (`s.x.trade.risk`) erlaubt Einsätze bis zur Hälfte des Geldes über dem Handelslimit.
- Langes Spiel (Version 22): etwa 70 bis 90 Stunden aktives Spiel bis zum Fusionskraftwerk (8 Mrd. €), Alpenbunker nach etwa 20 Stunden, 15 bis 20 Neustarts. Stellschrauben in `B` (`diffBase`, `diffExp`, `diffGen`, `genExp`, `genLoss`) und die Kosten der letzten Standorte. Stände aus Version 13 bis 21 rechnet `restretch` um (`eco: 3`): Geld, Ertrag und Schwierigkeit bleiben gleich.
- Sandbox: Unter „Szenarien und Neustart“ springt man direkt in jedes Gebäude (Stände aus einem Testlauf), unter „Geld und Zeit“ bis zu einer Woche vor, unter „Ereignisse“ löst man Schocknachrichten aus.
- Realistische Stadt und Texturen: Bilder in `img/tex` (Landschaft, Straßen, Bäume) und `img/neu` (Räume, Fassaden, Dächer, Autos), eigene Bilder aus Leonardo. Bei den Fassaden sagt der Alphakanal, was die Fläche ist: 255 Wand (nimmt die Hausfarbe an), 190 Rahmen, 128 Glas (spiegelt am Tag, leuchtet nachts). Klassen je Ecke stehen in `CLS`, natürliche Farben der Standorte in `ECHT`, Boden und Fels an Bauwerken in `PLATZ` (alles `js/mapart.js`). `MapArt.poolMat` liefert das Material für die gemeinsamen Meshes in `buildPool` (`js/world.js`).
- Grafikstufen (Mehr, Einstellungen, Grafik): Niedrig, Mittel, Hoch setzen auch die Texturen: `klassisch` (schlichte Flächen ohne Bilder), `einfach` (Bilder, sparsam berechnet, `uFein` = 0 in `js/mapart.js`), `leonardo` (volle Güte). `GFX` in `js/app.js` und `PRESETS` in `js/world.js` gehören zusammen. Automatisch schaltet ab Stufe 3 (`STEPS`) auf `einfach`. Auf Niedrig nutzen Karten und Figuren ihre einfacheren Modelle.
