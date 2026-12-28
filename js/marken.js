/* Alles Markenbezogene an einer Stelle: Namen, Texte, Farben, Schriftzüge und Bauformen der Karten. Bilder: img/karten/<Satz>/card-<Nummer>.webp
   Umschalten: unten bei "aktiv" 'echt' oder 'neutral' eintragen, danach python3 sw.py. Preise und Leistung stehen in js/engine.js und bleiben gleich, Spielstände auch.
   Für eine öffentliche Fassung zusätzlich den Satz "echt" hier und den Ordner img/karten/echt löschen, sonst liegen Namen und Bilder weiter öffentlich auf der Seite.
   Die Reihenfolge der Karten muss in allen Sätzen dieselbe sein wie in CARDS (js/engine.js). form: siehe STYLE in js/world.js.
   led: Maske led-<Nummer>.webp neben dem Kartenbild, darüber läuft im Shop das animierte RGB.
   foto: Vorderseite im Rack kommt aus front.webp (Felder 512 × 232, zwei je Zeile, rechts daneben je Karte ein Lüfter 232 × 232). Eintrag je Lüfter: Mitte und Radien im Feld. licht: RGB-Linien im Feld.
   Ohne foto baut js/world.js die Vorderseite aus Flächen. */
const MARKEN = (() => {
  const aktiv = 'echt';
  const saetze = {
    echt: { karten: [
      { name: 'RX 580', brand: 'AMD', line: 'Radeon', farbe: '#ff8a80', text: 'Gebraucht gekauft, riecht nach Keller.', body: '#2b2c31', acc: '#e8352e', form: { art: 'kante', r: .108, x: [-.135, .135], w: .58, cut: .04, n: 9, t: 'RADEON', foto: [[153,114,100,110],[383,115,97,108]] } },
      { name: 'RX 5600 XT', brand: 'AMD', line: 'Radeon', farbe: '#ff8a80', text: 'Leise, solide, leicht staubig.', body: '#45474e', acc: '#ff5a3c', form: { art: 'band', r: .108, x: [-.14, .14], cut: .016, n: 9, fr: '#a9adb4', t: 'RADEON', foto: [[144,115,96,112],[378,115,92,107]] } },
      { name: 'RX 6600', brand: 'AMD', line: 'Radeon', farbe: '#ff8a80', text: 'Die sparsamste der Familie.', body: '#2f3137', acc: '#ff2f45', form: { art: 'glatt', r: .106, x: [-.122, .122], w: .52, cut: .012, n: 9, t: 'RADEON', foto: [[145,114,105,115],[397,113,102,112]] } },
      { name: 'RX 6800 XT', brand: 'AMD', line: 'Radeon', farbe: '#ff8a80', text: 'Drei Lüfter, null Reue.', body: '#1b1c20', acc: '#ff3b30', form: { art: 'silber', r: .087, x: [-.193, 0, .193], w: .61, cut: .012, n: 9, fr: '#c3c7cc', t: 'RADEON', foto: [[98,122,79,86],[267,122,78,85],[430,124,76,84]] } },
      { name: 'RTX 3060 Ti', brand: 'NVIDIA', line: 'GeForce', farbe: '#9be04a', text: 'Deine erste grüne Karte.', body: '#8d949c', acc: '#76b900', leucht: '#58c800', form: { art: 'schleife', r: .097, x: [-.143, .143], w: .58, cut: .04, n: 9, fr: '#c6cad0', t: 'RTX 3060 TI', foto: [[126,114,91,106],[397,115,89,105]] } },
      { name: 'RTX 3080', brand: 'NVIDIA', line: 'GeForce', farbe: '#9be04a', text: '2020 unbezahlbar, heute auch.', body: '#4c5058', acc: '#8fdc00', leucht: '#5ad600', form: { art: 'platte', r: .098, x: [.17], cut: .035, n: 9, fr: '#a39c93', t: 'RTX 3080', foto: [[405,117,78,100]] } },
      { name: 'RX 7900 XTX', led: 1, brand: 'AMD', line: 'Radeon', farbe: '#ff8a80', text: 'Das rote Flaggschiff.', body: '#1f2024', acc: '#ff1f3d', form: { art: 'schwarz', r: .092, x: [-.2, 0, .2], w: .63, cut: .05, n: 9, h: .285, d: .12, t: 'RADEON', foto: [[94,130,76,87],[258,129,76,87],[426,128,77,87]] } },
      { name: 'RTX 4080', led: 1, brand: 'NVIDIA', line: 'GeForce', farbe: '#9be04a', text: 'Passt nicht mehr in jedes Regal.', body: '#474b52', acc: '#8fe000', leucht: '#4fdc0a', form: { art: 'platte', r: .114, x: [.165], w: .62, cut: .035, n: 7, fr: '#9d958b', h: .285, d: .14, t: 'RTX 4080', foto: [[402,117,94,108]], licht: [[172,22,228,116,172,208],[318,30,272,116,322,200]] } },
      { name: 'RTX 4090', led: 1, brand: 'NVIDIA', line: 'GeForce', farbe: '#9be04a', text: 'So groß wie ein Schuhkarton.', body: '#42454c', acc: '#a4f000', leucht: '#46ea14', form: { art: 'platte', r: .118, x: [.165], w: .63, cut: .035, n: 7, fr: '#b0a698', h: .295, d: .155, t: 'RTX 4090', foto: [[406,117,95,109]], licht: [[172,22,228,116,172,208],[318,30,272,116,322,200]] } },
      { name: 'RTX 5080', led: 1, brand: 'NVIDIA', line: 'GeForce', farbe: '#9be04a', text: 'Schlank, schnell, sündhaft teuer.', body: '#34363b', acc: '#b6ff2e', leucht: '#2ef53c', form: { art: 'doppel', r: .114, x: [-.175, .175], w: .61, cut: .035, n: 7, fr: '#8f8a86', h: .275, d: .1, t: 'RTX 5080', t2: '5080', foto: [[98,117,96,108],[412,117,98,108]], licht: [[190,40,236,117,190,196],[316,38,270,117,318,196]] } },
      { name: 'RTX 5090', led: 1, brand: 'NVIDIA', line: 'GeForce', farbe: '#9be04a', text: 'Der Endgegner unter den Grafikkarten.', body: '#2f3136', acc: '#c8ff3a', leucht: '#6dff3a', form: { art: 'doppel', r: .12, x: [-.182, .182], w: .635, cut: .035, n: 7, fr: '#a7a09a', h: .29, d: .115, t: 'RTX 5090', t2: '5090', foto: [[98,117,97,108],[409,117,98,108]], licht: [[190,40,236,117,190,196],[316,38,270,117,318,196]] } },
      { name: 'H200', brand: 'NVIDIA', line: 'Tensor Core', farbe: '#9be04a', text: 'Kommt mit eigenem Sicherheitsdienst.', body: '#b79a5b', acc: '#ffe08a', form: { t: 'H200', foto: [] } },
      { name: 'B200', brand: 'NVIDIA', line: 'Tensor Core', farbe: '#9be04a', text: 'Rechnet schneller, als du klicken kannst.', body: '#d9dde2', acc: '#7ff3ff', form: { t: 'B200', foto: [] } },
      { name: 'Antminer S21', brand: 'Bitmain', farbe: '#ffb45c', text: 'Kann nur eins. Das aber brutal.', body: '#aeb6bd', acc: '#ff9d2e', form: { t: 'ANTMINER', r: .083, x: [-.088, .088] } },
      { name: 'Quanten-Prototyp', brand: '', text: 'Schürft gleichzeitig und gar nicht.', body: '#10131f', acc: '#c58bff' },
    ], texte: { linux: ['Linux statt Windows', 'Keine Updates mehr um vier Uhr. Alles +15 %.'], nv: ['Grün statt Rot', 'Erste NVIDIA-Karte gekauft'], top: ['Der Endgegner', 'Erste RTX 5090 gekauft'] } },
    neutral: { karten: [
      { name: 'Glut 1', brand: 'Rubinor', farbe: '#ff8a80', text: 'Gebraucht gekauft, riecht nach Keller.', body: '#2b2c31', acc: '#e8352e', form: { art: 'kante', r: .105, x: [-.135, .135], w: .59, cut: .04, n: 9, t: 'RUBINOR' } },
      { name: 'Glut 2', brand: 'Rubinor', farbe: '#ff8a80', text: 'Leise, solide, leicht staubig.', body: '#45474e', acc: '#ff5a3c', form: { art: 'band', r: .105, x: [-.135, .135], w: .59, cut: .016, n: 9, fr: '#a9adb4', t: 'RUBINOR' } },
      { name: 'Glut 3', brand: 'Rubinor', farbe: '#ff8a80', text: 'Die sparsamste der Familie.', body: '#2f3137', acc: '#ff2f45', form: { art: 'glatt', r: .105, x: [-.135, .135], w: .59, cut: .016, n: 9, t: 'RUBINOR' } },
      { name: 'Glut 4 Pro', brand: 'Rubinor', farbe: '#ff8a80', text: 'Drei Lüfter, null Reue.', body: '#1b1c20', acc: '#ff3b30', form: { art: 'band', r: .09, x: [-.198, 0, .198], w: .63, cut: .016, n: 9, h: .28, d: .12, fr: '#a9adb4', t: 'RUBINOR' } },
      { name: 'Blitz 1', brand: 'Jadewerk', farbe: '#9be04a', text: 'Deine erste grüne Karte.', body: '#8d949c', acc: '#76b900', leucht: '#58c800', form: { art: 'glatt', r: .105, x: [-.135, .135], w: .59, cut: .016, n: 9, t: 'JADEWERK' } },
      { name: 'Blitz 2', brand: 'Jadewerk', farbe: '#9be04a', text: 'Erst unbezahlbar, heute auch.', body: '#4c5058', acc: '#8fdc00', leucht: '#5ad600', form: { art: 'kante', r: .105, x: [-.135, .135], w: .59, cut: .04, n: 9, t: 'JADEWERK' } },
      { name: 'Glut 5 Max', brand: 'Rubinor', farbe: '#ff8a80', text: 'Das rote Flaggschiff.', body: '#1f2024', acc: '#ff1f3d', form: { art: 'kante', r: .09, x: [-.198, 0, .198], w: .63, cut: .04, n: 9, h: .28, d: .12, t: 'RUBINOR' } },
      { name: 'Blitz 3', brand: 'Jadewerk', farbe: '#9be04a', text: 'Passt nicht mehr in jedes Regal.', body: '#474b52', acc: '#8fe000', leucht: '#4fdc0a', form: { art: 'band', r: .105, x: [-.135, .135], w: .59, cut: .016, n: 9, fr: '#a9adb4', t: 'JADEWERK' } },
      { name: 'Blitz 4 Max', brand: 'Jadewerk', farbe: '#9be04a', text: 'So groß wie ein Schuhkarton.', body: '#42454c', acc: '#a4f000', leucht: '#46ea14', form: { art: 'kante', r: .09, x: [-.198, 0, .198], w: .63, cut: .04, n: 9, h: .28, d: .12, t: 'JADEWERK' } },
      { name: 'Blitz 5', brand: 'Jadewerk', farbe: '#9be04a', text: 'Schlank, schnell, sündhaft teuer.', body: '#34363b', acc: '#b6ff2e', leucht: '#2ef53c', form: { art: 'glatt', r: .105, x: [-.135, .135], w: .59, cut: .016, n: 9, t: 'JADEWERK' } },
      { name: 'Blitz 6 Ultra', brand: 'Jadewerk', farbe: '#9be04a', text: 'Der Endgegner unter den Grafikkarten.', body: '#2f3136', acc: '#c8ff3a', leucht: '#6dff3a', form: { art: 'band', r: .09, x: [-.198, 0, .198], w: .63, cut: .016, n: 9, h: .28, d: .12, fr: '#a9adb4', t: 'JADEWERK' } },
      { name: 'Kern 1', brand: 'Jadewerk', farbe: '#9be04a', text: 'Kommt mit eigenem Sicherheitsdienst.', body: '#b79a5b', acc: '#ffe08a', form: { t: 'KERN 1' } },
      { name: 'Kern 2', brand: 'Jadewerk', farbe: '#9be04a', text: 'Rechnet schneller, als du klicken kannst.', body: '#d9dde2', acc: '#7ff3ff', form: { t: 'KERN 2' } },
      { name: 'ASIC-Miner', brand: 'Goldader', farbe: '#ffb45c', text: 'Kann nur eins. Das aber brutal.', body: '#aeb6bd', acc: '#ff9d2e', form: { t: 'GOLDADER', r: .083, x: [-.088, .088] } },
      { name: 'Quanten-Prototyp', brand: '', text: 'Schürft gleichzeitig und gar nicht.', body: '#10131f', acc: '#c58bff' },
    ], texte: { linux: ['Schlankes Betriebssystem', 'Keine Updates mehr um vier Uhr. Alles +15 %.'], nv: ['Grün statt Rot', 'Erste Karte von Jadewerk gekauft'], top: ['Der Endgegner', 'Erste Blitz 6 Ultra gekauft'] } },
  };
  return { aktiv, satz: saetze[aktiv] };
})();
