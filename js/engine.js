/* Spiellogik ohne Oberfläche: Daten, Balancing, Regeln. Läuft auch in Node (tools/sim.js).
   s = Spielstand (reines JSON), d = E.derive(s) = daraus berechnete Werte; nach jeder Änderung neu berechnen. */
const E = (() => {
  // ---------- Erweiterungen ----------
  // E.use({ id, fresh(), load(roh), pre(s,d), derive(s,d), tick(s,d,dt,emit,rnd), market(s,d,rnd,emit) je Kursschritt (2 s), bought(s,d,i,preis) nach Hauskauf, fork(alterTeil, altS, neuS), offline(s,d,sek) }) ; eigener Zustand liegt in s.x[id]
  const MODS = [], use = m => (MODS.push(m), m), hook = (k, ...a) => { for (const m of MODS) if (m[k]) try { m[k](...a); } catch (e) { if (!m.err) console.error('Modul ' + m.id, e); m.err = 1; } };
  // Anknüpfung für mod-trade.js: in Positionen gebundenes Positionslimit je Währung
  const ext = { bound: () => 0 };
  const freshX = () => Object.fromEntries(MODS.map(m => [m.id, m.fresh ? m.fresh() : {}]));
  // ---------- Zufall ----------
  // Alles, wo Glück über ein Ergebnis entscheidet (Kurse, Pakete, Kontakte, Überfälle, Rivale, KI, Wetter, Casino), nimmt E.zufall und nie Math.random: der Sicherheits-Zufall des Geräts (crypto; das System speist ihn aus Hardware-Rauschen).
  // Jede Zahl hat 53 Bit, wird einmal benutzt und dann gelöscht. Reine Optik (Funken, Laufwege, Klänge) bleibt bei Math.random. Prüfwerkzeuge geben einen eigenen rnd mit oder ersetzen E.zufall; ohne crypto gilt Math.random
  const topf = new Uint32Array(512), quelle = globalThis.crypto; let rest = 0;
  const zufall = () => { if (!quelle?.getRandomValues) return Math.random(); if (!rest) { quelle.getRandomValues(topf); rest = topf.length; } const a = topf[--rest], b = topf[--rest]; topf[rest] = topf[rest + 1] = 0; return ((a >>> 5) * 67108864 + (b >>> 6)) / 9007199254740992; };
  // ---------- Zahlen ----------
  const MAX = 999999999999999;              // mehr Geld gibt es nirgends, so bleibt jede Zahl höchstens 15-stellig
  function fmt(n) { // ausgeschrieben mit Tausenderpunkten; unter 100 bis zu 2 Nachkommastellen
    n = +n; if (!(n == n)) return '0'; if (n < 0) { const r = fmt(-n); return r == '0' ? r : '−' + r; } n = Math.min(n, MAX);
    if (n < 100) return String(+n.toFixed(2)).replace('.', ',').replace(/^\d+e.*/, '0');
    return String(Math.floor(n)).replace(/\B(?=(\d{3})+$)/g, '.');
  }
  const watt = w => w > 1e14 ? '∞' : w < 1e3 ? `${Math.round(w)} W` : w < 1e6 ? `${fmt(+(w / 1e3).toFixed(1))} kW` : w < 1e9 ? `${fmt(+(w / 1e6).toFixed(2))} MW` : `${fmt(+(w / 1e9).toFixed(2))} GW`;

  // ---------- BALANCING: alle Stellschrauben an einem Ort ----------
  const B = {
    grow: 1.045, // Preisanstieg je gekaufter Karte
    staffGrow: 1.8, plantGrow: 1.22, buildGrow: 2.4, plotGrow: 1.9, trainMul: 2, coolMul: 1.5, // Preisanstieg je Stufe: Team, Kraftwerke, Gebäude, weiterer Bauplatz, Schulung, Kühlung
    soft: 300e6, softExp: .5, top: 3e9, // ab diesem Preis steigt alles langsamer, über top kostet nichts
    used: .4,            // eine ersetzte alte Karte bringt diesen Anteil ihres Grundpreises
    rentMax: .15,        // Miete höchstens dieser Anteil des Bruttoertrags (kein Schuldenloch nach dem Umzug)
    strom: [.3, .36, .42, .5, .55, .6, .65, .65, .7, .7, .7, .7, .7, .7], // Anteil des Bruttoertrags, den Netzstrom kostet, je Standort: Eigenstrom ist ab dem Dachboden der wichtigste Hebel
    rent: 1 / 7000,      // Miete pro Sekunde als Anteil der Kaution
    buy: 3,              // Kaufpreis eines Gebäudes als Vielfaches der Kaution
    own: .1,             // Bonus, solange das aktuelle Gebäude dir gehört
    back: .9,            // Beim Umzug wird das alte Gebäude verkauft: dieser Anteil des Kaufpreises kommt zurück
    diffBase: 2.8e8, diffExp: 4, diffGen: .15, // Schwierigkeit: bis diffBase * (1 + Genesis)^diffGen geschürft (etwa beim drittletzten Gebäude) bremst nichts, danach (geschürft / Grenze)^diffExp. Handelsgewinne (s.free) zählen nicht mit
    genBase: 2.6e8, genExp: 0.75, genMul: 3.4, genLoss: 0, genBonus: 0.01, genMin: .75, genFirst: 5, // genFirst = erster Neustart ab so viel Genesis, genMin = so viel vom Bisherigen muss ein Neustart mindestens bringen, damit es wenige große Neustarts werden
    // Genesis-Coins beim Neustart
    turbo: 2, turboAdd: .05, turboHold: 2.5, turboDur: 12, // Mine-Button
    clickA: .25, clickT: 3 / 11, // Praktikant: Klicks je Sekunde = clickA * (1 + Stufe), je Schulung + clickT: Stufe 1 = 0,5, Stufe 3 = 1, Stufe 10 mit 3 Schulungen = 5
    hand: .5, handAdd: .05, handHold: 2, handDur: 8, // Eigenklick-Boost: Aufschlag bei voller Leiste, je eigenem Klick, Haltezeit, Abklingzeit
    fever: 2, feverT: 10, combo: 2.5, crit: .05, critMul: 10,
    block: 14, blockSec: 3, tradeCap: 1800, capMin: 1000, capX: 5, fee: .002, off: .6, offH: 8, // fee = Taker-Gebühr am Spotmarkt, Maker und Futures siehe mod-trade.js
    trendMax: 4, trendT: 17,  // Schürfertrag: steigt je Durchgang mit der Netzreife auf höchstens das trendMax-fache, anfangs ln(trendMax)/trendT = 8 % je Spielstunde. Bis Version 67 stiegen damit auch die Kurse
    // Kurse sind ein echter Zufallsweg in echter Uhrzeit, auch während das Spiel zu ist. Wie stark eine Währung an einem Tag üblicherweise schwankt, steht als `tag` in COINS, alles hier ist ein Vielfaches davon.
    // sig = Anteil des ruhigen Zitterns daran (den Rest machen Sprünge, Nachrichten und Ereignisse), all = Anteil des Gesamtmarkts, pull = so viele Schritte zu 2 s dauert die Rückkehr zum langfristigen Kurs (45 Tage), drift = langfristiger Anstieg je Tag mal `up`,
    // hk/hs = Trägheit und Stärke der wechselnden Unruhe (ruhige und wilde Stunden), jump/jumpAll = Chance je Schritt auf einen Sprung einer Währung, des ganzen Markts
    sig: .53, all: .65, pull: 1944e3, drift: .0006, hk: .0004, hs: .0167, qk: .00005, qs: .0026, jump: 1 / 7000, jumpAll: 1 / 30000, avgT: 300, run: 1 / 400, runF: .05, // avgT = Trägheit des gleitenden Mittels (Schritte zu 2 s)
    // run = Chance je Schritt auf eine Strecke in eine Richtung (3 bis 12 Minuten), runF = Stärke gemessen am üblichen Schritt
    // Pump and Dump, [kleine Währungen ab pumpMin Tagesschwankung, Shitcoins]: pump = Chance je Schritt (im Schnitt alle 20 Tage, alle 3 Tage), pumpT = mittlere Dauer in Schritten (von, bis), pumpX = so viel ist beim Absturz schlagartig weg (von, bis). Der Anstieg ist gerade so steil, dass Mitlaufen im Schnitt nichts einbringt: gewinnen kann nur, wer Glück hat oder früh genug aussteigt
    pumpMin: .055, pump: [1 / 864000, 1 / 130000], pumpT: [3600, 14400], pumpX: [[.2, .45], [.3, .85]], pullS: 346e3,
    whale: 2700, shockP: .012, shock: [.3, .6], news: [.03, .08], // whale = Großanleger: im Schnitt so viele Sekunden zwischen zwei Absprachen, shockP = Anteil der Schocknachrichten, shock und news = Mindestbewegung und Zufall dazu in Tagesschwankungen
    stable: .85,         // Ertrag des Stablecoins gemessen am besten offenen Coin bei dessen Normalkurs
    damp: .6,            // steigt ein Kurs über sein Mittel, schürfen alle mit: der Ertrag wächst nur mit dieser Potenz
    spread: .6, // Positionslimit je Währung sinkt mit der Zahl der Währungen
    costMax: .85,        // Strom und Miete höchstens dieser Anteil des Ertrags beim aktuellen Kurs (Karten laufen im Crash auf Sparflamme)
  };

  const soft = x => x > B.soft ? Math.min(B.top * .9, B.soft * (x / B.soft) ** B.softExp) : x, nice = x => +soft(x).toPrecision(x < 1e4 ? 2 : 3); // Deckel und runde Preise

  // ---------- Standorte: alle liegen auf einer großen Karte; frühere sind verkauft. nur = allein diese Karten dürfen dort laufen ----------
  const SITES = [
    { name: 'Studentenzimmer', cost: 0, rent: .02, slots: 18, mult: 1, watt: 185, text: '12 m², dünne Wände, neugierige Vermieterin.' },
    { name: 'WG-Keller', cost: 1900, slots: 36, mult: 1.2, watt: 170, text: 'Neben der Waschmaschine ist noch Platz.' },
    { name: 'Garage', cost: 15e3, slots: 60, mult: 1.4, watt: 220, text: 'So fangen doch alle großen Firmen an.' },
    { name: 'Dachboden-Loft', cost: 85e3, slots: 90, mult: 1.5, watt: 200, text: 'Heiß im Sommer. Und jetzt auch im Winter.' },
    { name: 'Hinterhof-Werkstatt', cost: 420e3, slots: 120, mult: 1.55, watt: 280, text: 'Endlich ein Starkstromanschluss.' },
    { name: 'Älteres Büro', cost: 2.1e6, slots: 180, mult: 1.6, watt: 320, text: 'Teppich von 1987, Faxgerät inklusive.' },
    { name: 'Büroetage', cost: 13e6, slots: 240, mult: 1.65, watt: 320, text: 'Mit Obstkorb, Tischkicker und Skyline.' },
    { name: 'Lagerhalle', cost: 60e6, slots: 360, mult: 1.7, watt: 400, text: 'Ab jetzt kommen die Karten auf Paletten.' },
    { name: 'Kleines Rechenzentrum', cost: 120e6, slots: 480, mult: 1.75, watt: 400, text: 'Endlich ein Raum, der nur für Rechner gebaut wurde.' },
    { name: 'Serverhalle', cost: 210e6, slots: 960, mult: 1.8, watt: 560, text: 'Doppelboden, Kaltgang, Zutritt nur mit Ausweis.' },
    { name: 'Etagen-Rechenzentrum', cost: 320e6, slots: 1200, mult: 1.83, watt: 600, text: 'Vier Stockwerke Server. Der Aufzug fährt nur für Paletten.' },
    { name: 'Großrechenzentrum', cost: 450e6, slots: 1600, mult: 1.86, watt: 650, text: 'Eine riesige Halle mit eigenen Kühltürmen.' },
    { name: 'Rechenzentrum-Campus', cost: 640e6, slots: 2000, mult: 1.9, watt: 700, text: 'Vier Hallen auf eigenem Gelände. Mit Werkverkehr.' },
    { name: 'Alpenbunker', cost: 980e6, slots: 480, mult: 10, watt: 3200, nur: [11, 12, 14], text: 'Tief im Berg ist weniger Platz. Hier laufen nur die stärksten Karten.' },
  ];

  // ---------- Karten: rate = Euro pro Sekunde je Karte bei normalem Kurs. Preis und Leistung gelten für PACK Karten, eine einzelne kostet und bringt ein PACK-tel davon. rgb = animierte Beleuchtung an der Karte ----------
  const DICHT = 2, PACK = 3 * DICHT; // DICHT: so viele Karten und Plätze stehen für eine Karte aus der Tabelle (ab Version 25). Preise, Mengenboni und Schwellen werden unten so umgerechnet, dass Spieltempo und Beträge gleich bleiben
  const HALLE = 360 * DICHT; // Plätze je Stufe der Rechenhalle
  const CARDS = [
    { vram: 8, watt: 185, cost: 25, rate: 0.25, loc: 0, fans: 2 }, // 0
    { vram: 6, watt: 150, cost: 75, rate: 0.5, loc: 0, fans: 2 }, // 1
    { vram: 8, watt: 132, cost: 190, rate: 0.9, loc: 1, fans: 2 }, // 2
    { vram: 16, watt: 300, cost: 420, rate: 1.35, loc: 2, fans: 3 }, // 3
    { vram: 8, watt: 200, cost: 680, rate: 1.65, loc: 3, fans: 2 }, // 4
    { vram: 10, watt: 320, cost: 1100, rate: 1.95, loc: 4, fans: 2 }, // 5
    { vram: 24, watt: 355, cost: 1600, rate: 2.25, loc: 5, rgb: 1, fans: 3 }, // 6
    { vram: 16, watt: 320, cost: 2300, rate: 2.55, loc: 6, rgb: 1, fans: 2 }, // 7
    { vram: 24, watt: 450, cost: 3500, rate: 2.9, loc: 7, rgb: 1, fans: 3 }, // 8
    { vram: 16, watt: 360, cost: 5500, rate: 3.3, loc: 8, rgb: 1, fans: 2 }, // 9
    { vram: 32, watt: 575, cost: 9000, rate: 3.8, loc: 9, fans: 3, rgb: 1 }, // 10
    { vram: 141, watt: 700, cost: 32e3, rate: 5, loc: 11, fans: 0 }, // 11
    { vram: 192, watt: 1000, cost: 45e3, rate: 6.5, loc: 12, fans: 0 }, // 12
    { vram: 0, watt: 3500, cost: 80e3, rate: 8.5, loc: 12, build: 'halle', fans: 2 }, // 13
    { vram: 0, watt: 9000, cost: 250e3, rate: 12, loc: 13, build: 'labor', forks: 3, fans: 0 }, // 14
  ];
  CARDS.forEach((c, i) => { const m = MARKEN.satz.karten[i]; Object.assign(c, m, { marke: [m.brand, m.line].filter(Boolean).join(' '), full: [m.brand, m.line, m.name].filter(Boolean).join(' '), bild: `img/karten/${MARKEN.aktiv}/card-${i}.webp` }); }); // Name, Texte, Farben, Bild und Bauform stehen in js/marken.js
  const MILE = [[25, .25], [75, .25], [150, .25], [300, .25], [600, .25], [1200, .25], [2000, .25], [3500, .25]]; // so viele Karten insgesamt gekauft: zusätzlicher Bonus, siehe Topf in derive
  const COOL = ['Fenster auf', 'Tischventilator', 'Klimaanlage', 'Wasserkühlung', 'Immersionskühlung'];

  // ---------- Kryptowährungen (Kurse sind erfunden) ----------
  // yield = Ertragsfaktor beim Schürfen, tag = übliche Schwankung an einem Tag (Standardabweichung, wie in echt), vol = Wildheit des langen Verlaufs vor dem Spiel, up = langfristiger Anstieg (mal B.drift am Tag): was sich auch in echt lange bewährt hat (Bitcoin, Ethereum, Litecoin), steigt auf Dauer, der Rest kaum. Im Spiel wird das nicht verraten.
  // lev = höchster Hebel, mm = Erhaltungsmargin (Anteil der Positionsgröße), wie an echten Börsen bei großen Währungen lockerer
  // born = Starttag der Währung (bei echten der echte), p0 = Kurs damals im Verhältnis zu heute (erfunden, nur für die Gesamtansicht).
  // spaeter = [Standort, Ertragsfaktor]: ab diesem Standort gilt der höhere Faktor. So gibt es Bitcoin früh, ohne dass er die Währungen danach überflüssig macht
  // fix = Stablecoin: Kurs immer 1, kein Handel, wird sofort zu Geld. Er steht hinten, damit die Plätze in alten Ständen stimmen
  const COINS = [
    { id: 'DOGE', name: 'Dogecoin', sym: 'Ð', color: '#d9a92e', base: .12, tag: 0.062, lev: 75, mm: 0.0065, vol: 1.7, up: 0.15, yield: 1, loc: 0, born: '2013-12-06', p0: 0.003 },
    { id: 'RVN', name: 'Ravencoin', sym: 'R', color: '#5a6bd8', base: .03, tag: 0.072, lev: 25, mm: 0.015, vol: 1.5, up: 0.2, yield: 1.08, loc: 1, born: '2018-01-03', p0: 0.3 },
    { id: 'LTC', name: 'Litecoin', sym: 'Ł', color: '#9fb0c4', base: 85, tag: 0.043, lev: 75, mm: 0.0065, vol: 0.7, up: 1.2, yield: 1.15, loc: 2, born: '2011-10-13', p0: 0.03 },
    { id: 'ETC', name: 'Ethereum Classic', sym: 'ξ', color: '#35b56a', base: 24, tag: 0.048, lev: 50, mm: 0.01, vol: 0.95, up: 0.35, yield: 1.25, loc: 3, born: '2016-07-20', p0: 0.04 },
    { id: 'XMR', name: 'Monero', sym: 'ɱ', color: '#ff7a2f', base: 160, tag: 0.04, lev: 50, mm: 0.01, vol: 0.6, up: 0.5, yield: 1.35, loc: 5, born: '2014-04-18', p0: 0.012 },
    { id: 'ZEC', name: 'Zcash', sym: 'Z', color: '#f2c230', base: 45, tag: 0.064, lev: 25, mm: 0.015, vol: 1.15, up: 0.4, yield: 1.5, loc: 6, born: '2016-10-28', p0: 6 },
    { id: 'ETH', name: 'Ethereum', sym: 'Ξ', color: '#7d8cf0', base: 3100, tag: 0.034, lev: 100, mm: 0.005, vol: 0.45, up: 2, yield: 1.7, loc: 8, born: '2015-07-30', p0: 0.0004 },
    { id: 'BTC', name: 'Bitcoin', sym: '₿', color: '#ff9f1c', base: 92000, tag: 0.026, lev: 125, mm: 0.004, vol: 0.32, up: 2.4, yield: 1.6, spaeter: [12, 2], loc: 7, born: '2009-01-03', p0: 1e-07 },
    { id: 'EURC', name: 'Euro Coin', sym: '€', color: '#2fa58e', base: 1, tag: 0, lev: 1, mm: 0, vol: 0, up: 0, yield: 1, loc: 0, fix: 1 },
    // Shitcoins (shit): nur zum Handeln, nicht zum Schürfen. Echte Namen und Starttage (Wunsch vom 29.12.2026), Kurse etwa vom 29.12.2026, ihr Verlauf ist erfunden. Sie werden oft gepumpt und verlieren danach fast alles, sie kehren in 8 statt 45 Tagen zum üblichen Kurs zurück
    { id: 'SHIB', name: 'Shiba Inu', sym: 'S', color: '#f0603a', base: .0000029, tag: .105, lev: 20, mm: .025, vol: 2.2, up: 0, yield: 0, loc: 0, born: '2020-08-01', p0: .0002, shit: 1 },
    { id: 'BONK', name: 'Bonk', sym: 'B', color: '#f3b23c', base: .0000017, tag: .095, lev: 20, mm: .025, vol: 2, up: 0, yield: 0, loc: 1, born: '2022-12-25', p0: .05, shit: 1 },
    { id: 'PEPE', name: 'Pepe', sym: 'P', color: '#6fbf4a', base: .0000033, tag: .11, lev: 20, mm: .025, vol: 2.2, up: 0, yield: 0, loc: 2, born: '2023-04-17', p0: .01, shit: 1 },
    { id: 'WIF', name: 'dogwifhat', sym: 'W', color: '#c9a07a', base: .1, tag: .12, lev: 20, mm: .025, vol: 2.4, up: 0, yield: 0, loc: 4, born: '2023-11-20', p0: .05, shit: 1 },
    { id: 'FARTCOIN', name: 'Fartcoin', sym: 'F', color: '#a9b45c', base: .062, tag: .13, lev: 20, mm: .025, vol: 2.4, up: 0, yield: 0, loc: 6, born: '2024-10-18', p0: .3, shit: 1 },
  ];
  const NEWS = [ // dir +1/-1, {c} = Name der Währung
    [1, 'Bäckereikette nimmt jetzt {c}'], [1, 'Promi postet nur ein Wort: {c}'], [1, 'Großbank kauft heimlich {c}'], [1, '{c} halbiert die Belohnung'], [1, 'Rentnerclub investiert Kegelkasse in {c}'],
    [-1, 'Börse verliert Passwort zum {c}-Tresor'], [-1, 'Großinvestor verkauft alle {c}'], [-1, '{c}-Gründer im Urlaub, niemand hat Schlüssel'], [-1, 'Behörde prüft {c}'], [-1, 'Update legt {c}-Netz lahm']];
  // Schocknachrichten: selten, der Kurs springt sofort (shock = Größe des Sprungs), ein Stop-Loss greift dann erst hinter der Lücke
  const SHOCK = [[-1, 'Börsenhack: Millionen {c} gestohlen'], [-1, 'Regierung verbietet {c} über Nacht'], [-1, 'Schwerer Fehler im {c}-Netz entdeckt'], [1, 'Staatsfonds steigt groß bei {c} ein'], [1, 'Zahlungsriese führt {c} weltweit ein']];

  // Marktphasen, einmal für den ganzen Markt und einmal je Währung: z = Zielausschlag um den Trend, n = Dauer in Schritten zu 2 s, k = Tempo, v = Unruhe, next = [Phase, Gewicht]
  const MOOD = { ruhig: ['Ruhig', 0], wild: ['Nervös', 0], rallye: ['Rallye', 1], crash: ['Einbruch', -1] };

  // ---------- Kraftwerke: watt je Stufe, 10 Stufen. Preise ohne Preisleiter: die erste Stufe spart sich in etwa 10 bis 20 Minuten herein ----------
  const PLANTS = [
    { id: 'solar', name: 'Solardach', cost: 19e3, watt: 600, loc: 3, text: 'Funktioniert sogar an bewölkten Dienstagen.' },
    { id: 'wind', name: 'Windrad', cost: 110e3, watt: 1000, loc: 5, text: 'Der Nachbar hat Einspruch eingelegt.' },
    { id: 'gas', name: 'Gaskraftwerk', cost: 240e3, watt: 2e3, loc: 7, text: 'Laut, warm, zuverlässig.' },
    { id: 'wasser', name: 'Wasserkraft', cost: 1e6, watt: 5e3, loc: 9, text: 'Der Fluss arbeitet jetzt für dich.' },
    { id: 'atom', name: 'Mini-Atomreaktor', cost: 9.1e6, watt: 2e4, loc: 11, text: 'Klein genug fürs Gewerbegebiet.' },
    { id: 'fusion', name: 'Fusionskraftwerk', cost: 7e9, watt: 1e15, loc: 13, max: 1, inf: true, text: 'Steht mitten im Bunker und liefert unendlich Energie.' },
  ];
  const PLANT_MAX = 10, plantMax = i => PLANTS[i].max || PLANT_MAX; // inf: unendlich Energie, steht im Alpenbunker

  // ---------- Eigene Gebäude auf freien Bauplätzen ----------
  const PLOTS = 8, BUILD_LOC = 6, BUILD_MAX = 5;
  const BUILDS = [
    { id: 'halle', name: 'Rechenhalle', cost: 30e6, eff: 'Je Stufe 720 Kartenplätze samt Kühlung', text: 'Deine eigene Halle, dein eigener Lärm.' },
    { id: 'turm', name: 'Kühlturm', cost: 24e6, eff: 'Je Stufe 20 % mehr Kühlleistung', text: 'Macht die schönsten Wolken der Stadt.' },
    { id: 'labor', name: 'Forschungslabor', cost: 57e6, eff: 'Je Stufe alle Karten +15 %', text: 'Hier wird leise gelacht und laut gerechnet.' },
    { id: 'boerse', name: 'Börsenturm', cost: 46e6, eff: 'Je Stufe +10 % Positionslimit und +4 % Schürferlös', text: 'Ganz oben hängt eine große Glocke.' },
    { id: 'umspann', name: 'Umspannwerk', cost: 40e6, eff: 'Je Stufe 5 % weniger Stromkosten', text: 'Brummt in b-Moll.' },
    { id: 'campus', name: 'Mitarbeiter-Campus', cost: 50e6, eff: 'Je Stufe wirkt dein Team 12 % stärker', text: 'Mit Bällebad. Natürlich mit Bällebad.' },
  ];

  // ---------- Team: Stufe 0 bis 10, Schulung 0 bis 3 (verstärkt die Wirkung um je 50 %) ----------
  // add = Ertrag je Stufe, für alle in einem gemeinsamen Topf (d.teamX). Preis und add sind so abgestimmt, dass sich jeder nach dem Freischalten etwa gleich schnell bezahlt macht: teurer heißt stärker. Nach Änderungen tools/team-fair.js und tools/sim-lang.js laufen lassen
  const STAFF = [
    { id: 'praktikant', img: 0, name: 'Praktikant', eff: 'Klickt den Mine-Button von allein, Ertrag +0,5 %', cost: 3000, add: .005, loc: 1, text: 'Schraubt, fegt, holt Kaffee.' },
    { id: 'technik', img: 1, name: 'Technikerin', eff: 'Ertrag +0,8 %, behebt Störungen schneller', cost: 10e3, add: .008, loc: 2, text: 'Hört am Lüfter, was fehlt.' },
    { id: 'tester', img: 2, name: 'Testerin', eff: 'Ertrag +0,5 %, Blöcke füllen sich 2 % schneller', cost: 45e3, add: .005, loc: 3, text: 'Prüft jede Karte mit dem Tablet.' },
    { id: 'klima', img: 3, name: 'Kältetechniker', eff: 'Ertrag +1,1 %, Kühlleistung +8 %', cost: 130e3, add: .011, loc: 4, text: 'Trägt auch im August Mütze.' },
    { id: 'trader', img: 4, name: 'Traderin', eff: 'Ertrag +1,3 %, Blitzhandel nebenbei, Limit +5 %', cost: 380e3, add: .013, loc: 5, text: 'Schläft mit offenem Orderbuch.' },
    { id: 'elektriker', img: 5, name: 'Elektriker', eff: 'Ertrag +1,4 %, Stromkosten −2 %', cost: 850e3, add: .014, loc: 6, text: 'Findet jede Sicherung im Dunkeln.' },
    { id: 'security', img: 7, name: 'Security', eff: 'Ertrag +1,5 %, fängt Diebe, weniger Störungen, offline +4 %', cost: 1.7e6, add: .015, loc: 7, text: 'Hat den Hausmeister überprüft. Zweimal.' },
    { id: 'managerin', img: 8, name: 'Managerin', eff: 'Ertrag +2,5 %, kauft auf Wunsch Karten selbst ein', cost: 2.7e6, add: .025, loc: 8, text: 'Hat für alles eine Tabelle.' },
    { id: 'ki', img: 6, name: 'KI-Makler', eff: 'Ertrag +0,8 %, verhandelt und erledigt KI-Aufträge allein, je Stufe geschickter', cost: 240e3, add: .008, loc: 4, text: 'Handelt mit Maschinen über Maschinen.' }, // neue Berufe immer hinten anfügen, die Nummer steckt in Spielständen und Figuren. Anzeige nach loc sortiert
  ];
  const OLD_STAFF = [3000, 22e3, 200e3, 1e6, 5.5e6, 30e6, 140e6, 460e6, 240e3]; // Preise bis Version 53, fürs Erstatten beim Laden
  const STAFF_MAX = 10, TRAIN_MAX = 3, TRAIN_AT = [3, 6, 10]; // nötige Stufe für die Schulung

  // ---------- Einmalige Upgrades ----------
  // kind: 'karte' | 'strom' | 'button' | 'boerse' | 'offline' | 'deko' | 'technik'
  const UPS = [];
  const up = (id, kind, name, text, cost, eff, req = {}) => UPS.push({ id, kind, name, text, cost, eff, req });
  // Karten-Upgrades wirken dauerhaft auf alle Karten, auch auf spätere: [Karte, Platz in der Kennung, Name, Text, Preis, nötige Käufe dieser Karte, Faktor, Strom]
  // Stärke und Name gelten seit Version 53 für zwei bis drei frühere Upgrades zusammen (WEG)
  [[0, 0, 'Undervolting', 'Weniger Spannung, mehr Ruhe.', 1300, 10, 1.25, .9], [0, 1, 'Wärmeleitpaste', 'Erbsengroß auftragen.', 16e3, 25, 1.25], [1, 0, 'Mining-BIOS', 'Um drei Uhr nachts geflasht.', 8900, 10, 1.25], [1, 1, 'Übertaktung', 'Alles auf Anschlag.', 45e3, 25, 1.25],
   [2, 0, 'Speicher-Tuning', 'Zwei Regler, ein Wochenende.', 100e3], [4, 0, 'Kupferkühler', 'Glänzt und kühlt.', 900e3], [6, 0, 'Eigene Treiber', 'Ohne Werbung und ohne Garantie.', 11e6],
   [8, 0, 'Dampfkammer', 'Physik zum Anfassen. Lieber nicht anfassen.', 230e6], [10, 0, 'KI-Taktung', 'Taktet sich selbst.', 480e6], [12, 0, 'Verbund-Rechnen', 'Alle ziehen an einem Strang.', 720e6, 15, 1.36]]
    .forEach(([i, k, n, t, f, need = 15, m = 1.24, w]) => up(`c${i}_${k}`, 'karte', n, `${t} Alle Karten +${Math.round((m - 1) * 100)} %${w ? ' und 10 % weniger Strom' : ''}, auch künftige.`, f, { cards: m, w }, { card: i, n: need }));
  const list = (kind, pre, rows) => rows.forEach(([name, text, cost, loc, eff], k) => name && up(pre + k, kind, name, text, cost, eff, { loc }));
  list('technik', 'g', [
    ['Mining-Software 2.0', 'Ohne Werbebanner. Alles +10 %.', 400, 0, { all: 1.1 }], ['Mining-Pool beitreten', 'Zusammen findet man mehr. Alles +15 %.', 9900, 1, { all: 1.15 }],
    [...MARKEN.satz.texte.linux, 48e3, 2, { all: 1.15 }], ['Dual-Mining', 'Zwei Rechenwege gleichzeitig. Alles +15 %.', 210e3, 3, { all: 1.15 }],
    ['Geschäftskonto', 'Der Bankberater duzt dich jetzt. Alles +20 %.', 1e6, 4, { all: 1.2 }], ['Eigener Pool', 'Jetzt zahlen die anderen Gebühren. Alles +20 %.', 5e6, 5, { all: 1.2 }],
    ['Eigene Firmware', 'Drei Entwickler, null Schlaf. Alles +20 %.', 23e6, 6, { all: 1.2 }], [],
    ['Glasfaser-Backbone', 'Null Latenz zum Rest der Welt. Alles +50 %.', 380e6, 8, { all: 1.5 }], [],
    [], ['Eigener Satellit', 'Blinkt nachts freundlich. Alles +80 %.', 640e6, 12, { all: 1.8 }],
    [], [], // leere Zeilen halten die Kennungen der übrigen in alten Spielständen gültig
    ['Bessere Nonce', 'Blöcke füllen sich 25 % schneller.', 16e3, 1, { block: 1.25 }], ['Block-Radar', '3-fache Chance auf seltene Blöcke.', 350e3, 3, { luck: 3 }],
    [], ['Goldsucher', 'Goldene Coins kommen 30 % öfter.', 84e3, 2, { gold: 1.3 }],
    // je Standort am Anfang eine kleine, günstige Verbesserung
    ['Seitenwand abnehmen', 'Kühler, lauter, staubiger. Alles +10 %.', 300, 0, { all: 1.1 }], [],
    ['Staubsauger', 'Klingt wie ein Triebwerk. Alles +15 %.', 5500, 1, { all: 1.15 }], [], [],
    [], [], ['Werkzeugkoffer', 'Der Zehnerschlüssel ist schon weg. Alles +20 %, dein Team wirkt 10 % stärker.', 48e3, 2, { all: 1.2, team: 1.1 }], [],
    [], [], ['Ersatzteillager', 'Drei Schubladen voller Lüfter. Alles +15 %.', 150e3, 3, { all: 1.15 }],
    // mehr KI-Aufträge nebeneinander (mod-ki.js): ki = zusätzliche Aufträge, kiV = Tempo der vermieteten Karten
    ['Zweite Leitung', 'Ein KI-Auftrag mehr gleichzeitig. KI-Aufträge laufen 25 % schneller.', 180e3, 3, { ki: 1, kiV: .25 }], ['KI-Leitstand', 'Noch ein KI-Auftrag mehr gleichzeitig. KI-Aufträge laufen weitere 25 % schneller.', 24e6, 6, { ki: 1, kiV: .25 }]]);
  list('strom', 'e', [
    ['Mehrfachsteckdose', 'Bitte nicht hintereinander. Stromkosten −5 %.', 95, 0, { strom: .95 }], ['Netzteile 80 Plus Gold', 'Weniger Abwärme. Stromkosten −5 %.', 13e3, 1, { strom: .95 }],
    ['Smarter Zähler', 'Lädt, wenn es billig ist. Stromkosten −6 %.', 130e3, 3, { strom: .94 }], ['Netzteile 80 Plus Titan', 'Schwer wie Titan. Stromkosten −12 %.', 20e6, 5, { strom: .88 }],
    [], ['Supraleiter-Kabel', 'Sehr kalt, sehr teuer. Stromkosten −12 %.', 500e6, 11, { strom: .88 }]]);
  list('button', 'b', [
    ['Mechanische Tastatur', 'Mine-Button-Maximum +0,75.', 130, 0, { turbo: .75 }], [], [], ['Glückskatze', 'Kritische Klicks +10 %.', 250e3, 3, { crit: .1 }],
    ['Auto-Klicker', 'Drückt zweimal pro Sekunde für dich.', 110e3, 3, { auto: 2 }], ['Combo-Handschuh', 'Combo-Leiste füllt sich 40 % schneller, Fieber hält 5 Sekunden länger.', 300e3, 3, { comboX: 1.4, feverT: 5 }],
    ['Eiserner Daumen', 'Mine-Button-Maximum +0,5, der Multiplikator hält 10 Sekunden länger.', 900e3, 4, { turbo: .5, dur: 10 }], [], [], [],
    ['Exoskelett-Handschuh', 'Mine-Button-Maximum +1.', 330e6, 8, { turbo: 1 }], [], [],
    ['Handcreme', 'Eigenklick-Boost +0,5.', 25e3, 1, { hand: .5 }], [], ['Klick-Trainer', 'Eigenklick-Boost +1.', 6e6, 5, { hand: 1 }], [], ['Daumen aus Titan', 'Eigenklick-Boost +1.', 660e6, 9, { hand: 1 }]]);
  list('boerse', 'x', [
    ['Kursalarm', 'Meldet sich, wenn ein Kurs plötzlich stark steigt oder fällt.', 6400, 1, { alarm: 1 }], ['Depot-Konto', 'Positionslimit ×1,25.', 28e3, 2, { cap: 1.25 }],
    [], ['Rabattbroker', 'Handelsgebühr nur noch ein Viertel.', 2.5e6, 4, { fee: .25 }],
    [], [], // den Blitzhandel gibt es bei der Traderin
    ['Profi-Depot', 'Positionslimit ×1,5.', 260e6, 7, { cap: 1.5 }], ['Eigene Handelsbank', 'Positionslimit ×1,5, Schürferlös +10 %.', 800e6, 9, { cap: 1.5, sell: 1.1 }],
    [], []]); // leere Zeilen: die früheren Insider-Upgrades x2, x8 und x9. Insider-Infos gibt es jetzt bei den Kontakten (mod-contacts.js), wer die Upgrades hatte, bekommt den Preis zurück (load)
  list('offline', 'o', [
    ['Nachtmodus', 'Offline-Ertrag +30 %, rechnet 4 Stunden länger weiter.', 40e3, 1, { off: .3, offH: 4 }], [],
    ['Handy-App', 'Offline-Ertrag +30 %.', 1.2e6, 4, { off: .3 }], ['Notstromaggregat', 'Offline-Ertrag +40 %, rechnet 12 Stunden länger weiter.', 30e6, 6, { off: .4, offH: 12 }], []]);
  list('deko', 'd', [ // leere Zeilen halten die Kennungen d1 bis d8 in alten Spielständen gültig
    [], [], // d1, d3 und d4 (Gaming-Stuhl, Kaffeemaschine, Büro-Katze) sind auf Wunsch weg, wer sie hatte, bekommt den Preis zurück (OLD_DEKO). Ihre Boni stecken in Tastatur, Werkzeugkoffer und Block-Radar, damit das Spieltempo gleich bleibt
    ['Zimmerpflanze', 'Kühlleistung +5 %.', 8700, 1, { cool: 1.05 }], [], [], ['Neonschild', 'Alles +10 %.', 870e3, 4, { all: 1.1 }],
    ['Sportwagen vor der Tür', 'Schürferlös +5 %.', 11e6, 6, { sell: 1.05 }], ['Goldstatue von dir', 'Alles +10 %.', 250e6, 8, { all: 1.1 }], ['Hubschrauberlandeplatz', 'Alles +20 %.', 410e6, 10, { all: 1.2 }]]);

  { // DICHT Karten kosten zusammen genau so viel und steigen so stark im Preis wie vorher eine
    const g = B.grow; B.grow = g ** (1 / DICHT); for (const c of CARDS) c.cost *= (B.grow - 1) / (g - 1);
    for (const q of SITES) q.slots *= DICHT; for (const m of MILE) m[0] *= DICHT; for (const u of UPS) if (u.req.n) u.req.n *= DICHT; }
  for (const c of CARDS) c.rate /= PACK; for (const p of PLANTS) if (p.watt) p.watt *= PACK;

  // ---------- Dauerhafte Boni, bezahlt mit Genesis-Coins ----------
  const PERKS = [
    { id: 'start', name: 'Startkapital', text: 'Jeder Neustart beginnt mit mehr Geld.', max: 6, cost: 1, info: l => l ? `${fmt(perkCash(l))} € zum Start` : 'Noch kein Startgeld' },
    { id: 'hash', name: 'Protokoll-Upgrade', text: 'Alles schürft je Stufe ×1,15.', max: 20, cost: 2, info: l => `Leistung ×${fmt(+(1.15 ** l).toFixed(2))}` },
    { id: 'diff', name: 'Schwierigkeits-Bremse', text: 'Die Netzwerk-Schwierigkeit setzt je Stufe 1,6-mal später ein.', max: 20, cost: 3, info: l => `Setzt ${fmt(+(1.6 ** l).toFixed(1))}-mal später ein` },
    { id: 'finger', name: 'Flinke Finger', text: 'Mine-Button-Maximum je Stufe +0,2.', max: 10, cost: 2, info: l => `Maximum +${fmt(+(l * .2).toFixed(1))}` },
    { id: 'rabatt', name: 'Mengenrabatt', text: 'Karten kosten je Stufe 5 % weniger.', max: 8, cost: 3, info: l => `Karten −${l * 5} %` },
    { id: 'move', name: 'Maklerfreund', text: 'Standorte kosten je Stufe 8 % weniger.', max: 6, cost: 3, info: l => `Standorte −${l * 8} %` },
    { id: 'cool', name: 'Kühlgenie', text: 'Kühlleistung je Stufe +15 %.', max: 6, cost: 2, info: l => `Kühlung +${l * 15} %` },
    { id: 'luck', name: 'Blockmagnet', text: 'Seltene Blöcke je Stufe 25 % häufiger.', max: 8, cost: 3, info: l => `Glück +${l * 25} %` },
    { id: 'night', name: 'Tiefschlaf', text: 'Rechnet je Stufe 4 Stunden länger weiter.', max: 4, cost: 3, info: l => `+${l * 4} Stunden offline` },
    { id: 'keep', name: 'Treues Team', text: 'Je Stufe behalten Mitarbeiter beim Neustart 1 Stufe.', max: 5, cost: 6, info: l => `Team startet mit Stufe ${l}` },
  ];
  const perkCash = l => 600 * 3.2 ** l;
  const perkCost = (s, p) => Math.ceil(p.cost * 2.3 ** (s.perks[p.id] || 0));
  const RAR = [{ name: 'Block gefunden', mult: 1, w: 80 }, { name: 'Seltener Block', mult: 3, w: 15 }, { name: 'Epischer Block', mult: 10, w: 4 }, { name: 'Legendärer Block', mult: 40, w: 1 }];

  // ---------- Erfolge: je +2 % ----------
  const ACH = [], ach = (id, name, text, ok) => ACH.push({ id, name, text, ok }), sum = a => a.reduce((x, y) => x + y, 0);
  [[100, 'Warmgeklickt'], [1000, 'Klickgewohnheit'], [1e4, 'Hornhaut'], [5e4, 'Fingerakrobat']].forEach(([n, t]) => ach('tap' + n, t, `${fmt(n)} Mal den Mine-Button gedrückt`, s => s.taps >= n));
  // die letzte Zahl ist nur die Kennung
  [[1e3, 'Taschengeld', 1e3], [1e4, 'BAföG war gestern', 1e5], [1e6, 'Erste Million', 1e6], [1e8, 'Eigene Insel', 1e12], [1e9, 'Milliardär', 1e9], [5e9, 'Zentralbank', 1e15], [2e10, 'Geld ist nur eine Zahl', 1e18]].forEach(([n, t, id]) => ach('eur' + id, t, `Insgesamt ${fmt(n)} € verdient`, s => s.life >= n));
  [[10, 'Kleine Sammlung'], [50, 'Kartenhaus'], [200, 'Großkunde'], [500, 'Lager leergekauft'], [1000, 'Lieferstopp']].forEach(([k, t]) => { const n = k * PACK; ach('buy' + k, t, `${fmt(n)} Karten gekauft`, s => s.buys >= n); });
  SITES.forEach((l, i) => i && ach('loc' + i, i == SITES.length - 1 ? 'Ganz unten im Berg' : 'Neu: ' + l.name, `${l.name} bezogen`, s => s.maxLoc >= i));
  [[1, 'Wohneigentum'], [6, 'Immobilienhai'], [14, 'Die Stadt gehört dir', 11]].forEach(([n, t, id = n]) => ach('own' + id, t, `${n} Gebäude gekauft`, s => s.homes >= n));
  [[1, 'Alt gegen neu'], [50, 'Wertstoffhof'], [300, 'Fließbandarbeit']].forEach(([k, t]) => { const n = k == 1 ? 1 : k * PACK; ach('merge' + k, t, n == 1 ? 'Eine alte Karte ersetzt' : `${n} alte Karten ersetzt`, s => s.swaps >= n); });
  ach('star5', 'Aus einem Guss', `${fmt(300 * DICHT)} Karten derselben Sorte gekauft`, s => s.bought.some(n => n >= 300 * DICHT));
  [[10, 'Blockfinder'], [100, 'Blockwart'], [1000, 'Blockbuster']].forEach(([n, t]) => ach('blk' + n, t, `${fmt(n)} Blöcke gefunden`, s => s.blocks >= n));
  ach('leg', 'Legendär', 'Einen legendären Block gefunden', s => s.legs >= 1); ach('leg10', 'Glückspilz', '10 legendäre Blöcke gefunden', s => s.legs >= 10);
  [[1, 'Goldgriff'], [15, 'Goldfinger'], [60, 'König Midas']].forEach(([n, t]) => ach('gold' + n, t, `${n} goldene Coins gefangen`, s => s.golds >= n));
  [[1, 'Fieber'], [50, 'Dauerfieber']].forEach(([n, t]) => ach('fev' + n, t, `${n} Mal die Combo-Leiste gefüllt`, s => s.fevers >= n));
  ach('nv', ...MARKEN.satz.texte.nv, s => s.tops >= 4); ach('5090', ...MARKEN.satz.texte.top, s => s.tops >= 10); ach('quant', 'Schrödingers Miner', 'Den Quanten-Prototyp gekauft', s => s.tops >= 14);
  ach('hot', 'Spiegelei', 'Karten auf unter 75 % gedrosselt', s => s.minEff < .75);
  [[1, 'Erster Trade'], [50, 'Daytrader']].forEach(([n, t]) => ach('trade' + n, t, `${n} Mal mit Gewinn verkauft`, s => s.wins >= n));
  ach('cat', 'Katzenmensch', 'Die Katze 10 Mal gestreichelt', s => s.cat >= 10);
  ach('fix1', 'Schraubenzieher', 'Erste Störung behoben', s => s.fixes >= 1); ach('fix50', 'Wartungsvertrag', '50 Störungen behoben', s => s.fixes >= 50);
  ach('team1', 'Chef sein', 'Ersten Mitarbeiter eingestellt', s => s.staff.some(n => n)); ach('team8', 'Betriebsausflug', 'Alle Berufe eingestellt', s => s.staff.every(n => n));
  ach('plant1', 'Eigener Strom', 'Erstes Kraftwerk gebaut', s => s.plants.some(n => n)); ach('green', 'Autark', 'Allen Strom selbst erzeugt', s => s.autark);
  ach('build1', 'Bauherr', 'Erstes eigenes Gebäude gebaut', s => s.plots.some(Boolean)); ach('build8', 'Stadtplaner', 'Alle Bauplätze bebaut', s => s.plots.every(Boolean));
  ach('fork1', 'Neuanfang', 'Imperium zum ersten Mal verkauft', s => s.forks >= 1); ach('fork5', 'Wiederholungstäter', 'Imperium 5 Mal verkauft', s => s.forks >= 5);

  // ---------- Spielstand ----------
  // p = Kurs relativ zum Startkurs, h = Verlauf (1 Punkt je 2 s, 4 Minuten), g = langfristiger Kurs (logarithmisch), v und q = Unruhe über Stunden und Tage (0 = üblich), f = Strecke in eine Richtung (Schritte), pu, pt, sag = laufender Pump (Bewegung je Schritt, Chance auf den Absturz, schon in den Nachrichten),
  // tr = Schub von außen (Ereignisse), a = gleitendes Mittel, ath = Allzeithoch. Der Markt läuft über Neustarts hinweg weiter. s.mk: v für den Gesamtmarkt, t = Zeit für die Netzreife in s
  const athAb = i => COINS[i].fix ? 1 : COINS[i].shit ? 4 : 1.35; // früheres Hoch, damit nicht jeder kleine Anstieg gleich ein Allzeithoch ist
  const newMarket = () => COINS.map((c, i) => ({ p: 1, g: 0, v: 0, q: 0, f: 0, pu: 0, pt: 0, sag: 0, tr: 0, h: [], a: 1, ath: athAb(i) })), newMk = () => ({ t: 0, v: 0 });
  const fresh = () => ({
    v: 4, eco: 3, orte: 14, eur: 0, coin: 0, auto: true, wallet: COINS.map(() => 0), paid: COINS.map(() => 0), market: newMarket(), mk: newMk(), news: null, newsIn: 60, tip: null, tipIn: 300, alarmed: {},
    sites: SITES.map((_, i) => ({ own: i ? 0 : 1, cool: 0 })), home: 0, homes: 0, // own: 0 nie bezogen, 1 gemietet, 2 gekauft. Genutzt wird immer nur das neueste, frühere sind verkauft (own 1). home: Kaufpreis des aktuellen, homes: je gekaufte Gebäude
    cards: CARDS.map(() => 0), bought: CARDS.map(() => 0), pack: PACK, cardB: 1, ups: {}, plants: PLANTS.map(() => 0), plots: Array(PLOTS).fill(null), // Bauplatz: {b: Index in BUILDS, l: Stufe}
    staff: STAFF.map(() => 0), train: STAFF.map(() => 0), teamV: 1, shitV: 1, autoBuy: false, autoTrade: true,
    ach: {}, gen: 0, genAll: 0, perks: {}, run: 0, free: 0, life: 0, taps: 0, buys: 0, swaps: 0, blocks: 0, legs: 0, golds: 0, fevers: 0, wins: 0, tradeSum: 0,
    forks: 0, cat: 0, tops: -1, minEff: 1, upsN: 0, maxLoc: 0, autark: 0, block: 0, bull: 0, turbo: 0, hold: 0, own: 0, ownH: 0, combo: 0, fever: 0,
    goldIn: 45, fault: 0, faultIn: 120, fixes: 0, play: 0, t: Date.now(), won: 0, seen: {}, x: freshX(),
  });
  // Stände aus der Zeit des Verschmelzens: Eine Karte mit k Sternen leistete das 3,6^k-fache. Sie wird gegen die Karte getauscht, die dem am nächsten kommt (höchstens die beste, die es an diesem Standort gibt), der Rest wird ausgezahlt
  function unstar(o) {
    let eur = +o.eur || 0, top = 0; const own = i => o.sites?.[i]?.own > 0, cards = CARDS.map(() => 0); CARDS.forEach((c, i) => { if (own(c.loc) && !c.build && !c.forks) top = i; });
    CARDS.forEach((c, i) => { const a = o.cards[i]; if (!Array.isArray(a)) return; for (let k = 0; k < 6; k++) { const n = Math.min(1e6, Math.max(0, Math.floor(+a[k] || 0))); if (!n) continue; const L = ALT.rate, p = L[i] * 3.6 ** k; let j = i; while (j < top && L[j + 1] <= p * 1.2) j++; cards[j] += n; if (k && L[j] < p) eur += n * CARDS[j].cost * B.used * Math.min(3, p / L[j] - 1); } });
    return { ...o, cards, eur, swaps: o.swaps ?? o.merges };
  }
  // Stände bis Version 12 hatten bis zu tausendmal höhere Preise und Erträge, Boni wurden miteinander multipliziert. ALT = damalige Preise, Ortsfaktoren, Leistungen und Mengenboni
  const ALT = { site: [0, 1900, 25e3, 370e3, 3.9e6, 82e6, 1.5e9, 14e9, 150e9, 350e9, 450e9, 570e9, 720e9, 900e9, 1.7e12], mult: [1, 1.2, 1.45, 1.75, 2.1, 2.5, 3, 3.6, 4.3, 5.2, 6, 7, 8.4, 10], rate: [.25, .5, .9, 1.45, 2.15, 3.1, 4.6, 7, 11, 16, 22, 60, 130, 270, 550], mile: [[25, 1.25], [75, 1.25], [150, 1.25], [300, 1.18], [600, 1.18], [1000, 1.18], [1600, 1.18], [2400, 1.18]] };
  const neuPreis = i => i < SITES.length ? SITES[i].cost : PLANTS[PLANTS.length - 1].cost, siteScale = i => i ? neuPreis(i) / ALT.site[i] : 1;
  const altOrt = o => { let t = 0; SITES.forEach((_, i) => { if (o.sites?.[i]?.own > 0) t = i; }); return t; };
  // insgesamt verdientes Geld: zwischen den Hauspreisen umgerechnet
  function neuGeld(x) { x = Math.max(0, +x || 0); if (x <= 1000) return x; const a = [[1000, 1000], ...ALT.site.slice(1).map((c, i) => [c, neuPreis(i + 1)])]; for (let i = 1; i < a.length; i++) if (x <= a[i][0] || i == a.length - 1) return a[i - 1][1] * (x / a[i - 1][0]) ** (Math.log(a[i][1] / a[i - 1][1]) / Math.log(a[i][0] / a[i - 1][0])); }
  // Geld und Bestände schrumpfen wie der Preis des nächsten Ziels: Man bleibt genauso nah dran wie vorher
  function revalue(o) {
    // verdientes Geld seit dem Neustart: gleiche Schwierigkeit, davor gleich viele Genesis-Coins wie bisher
    const run = Math.max(1, +o.run || 0), G = 1 + (+o.genAll || 0), P = 1.6 ** (+o.perks?.diff || 0), at = 2.5e11 * G ** .45 * P, x = (run - (+o.free || 0)) / at, D = B.diffBase * G ** B.diffGen * P, z = (x > 1 ? D * x ** (2.5 / B.diffExp) * run / (x * at) : Math.min(D * run / Math.max(1, run - (+o.free || 0)), Math.max(neuGeld(run), run > 6e9 ? B.genBase * (run / 6e10) ** (.4 / B.genExp) : 0))) / run;
    const t = altOrt(o), k = siteScale(t + 1), n = (v, q = k) => typeof v == 'number' && isFinite(v) ? v * q : v, r = { ...o, eur: n(o.eur), run: n(o.run, z), life: neuGeld(o.life), free: n(o.free, z), home: n(o.home, siteScale(t)), tradeSum: n(o.tradeSum) };
    for (const q of ['wallet', 'paid']) if (Array.isArray(o[q])) r[q] = o[q].map(v => n(v)); if (o.free === undefined) delete r.free;
    if (o.x && typeof o.x == 'object') { r.x = JSON.parse(JSON.stringify(o.x)); if (Array.isArray(r.x.immo?.paid)) r.x.immo.paid = r.x.immo.paid.map((v, i) => n(v, siteScale(i))); for (const m of MODS) if (m.revalue && r.x[m.id]) try { m.revalue(r.x[m.id], n); } catch (e) { } } return r;
  }
  // Version 13 bis 17: die Schwierigkeit setzte anders ein. Verdientes seit dem Neustart so umrechnen, dass sie gleich bleibt
  function restretch(o) {
    const G = 1 + (+o.genAll || 0), P = 1.6 ** (+o.perks?.diff || 0), run = +o.run || 0, free = +o.free || 0, x = (run - free) / (4.5e8 * G ** .45 * P), at = B.diffBase * G ** B.diffGen * P, neu = x > 1 ? at * x ** (3 / B.diffExp) : Math.min(run - free, at); return { ...o, run: neu + free, free };
  }
  // Ertrag nach dem Umrechnen: war der Stand stärker ausgebaut, als es jetzt zu den Preisen passt, gleicht cardB das bis zum nächsten Neustart aus
  function rebalance(s, altB) {
    s.cardB = 1; const d = derive(s), t = d.top, w = d.staffPow, st = b => sum(s.plots.map(x => x && BUILDS[x.b].id == b ? x.l : 0)); let G = altB, a = 0, b = 0;
    for (const u of UPS) if (s.ups[u.id]) G *= u.eff.cards || u.eff.all || 1; for (const [q, f] of ALT.mile) if (d.cardN >= q * DICHT) G *= f;
    G *= (1 + .02 * w[0]) * (1 + .03 * w[1]) * (1 + .03 * w[7]) * 1.15 ** st('labor') * (1 + .02 * d.achN); s.cards.forEach((n, i) => { a += n * ALT.rate[i] / PACK; b += n * CARDS[i].rate; });
    if (b) s.cardB = Math.min(8, Math.max(1, a / b * G / d.pool * ALT.mult[t] / SITES[t].mult * Math.sqrt(siteScale(t) * siteScale(t + 1))));
  }
  // Stände bis Version 8: je Karte eigene Upgrades und Boni, ein PACK-tel der Plätze. Aus einer Karte werden PACK kleinere, cardB gleicht aus, was die alten Einzelboni mehr gebracht haben
  function repack(o) {
    const num = v => Math.max(0, Math.floor(+v) || 0), at = (a, i) => num(Array.isArray(a) ? a[i] : 0), rate = [.25, .45, .75, 1.2, 1.9, 3, 4.7, 7.5, 12, 19, 30, 93, 220, 530, 1250], has = k => o.ups && o.ups[k]; let a = 0, b = 0, G = 1, n = 0;
    CARDS.forEach((c, i) => { let m = 1; [1.25, 1.5, 1.5, 2].forEach((f, k) => { if (has(`c${i}_${k}`)) m *= f; }); for (const q of [10, 25, 50, 100, 150, 200, 300, 400]) if (at(o.bought, i) >= q) m *= 2; a += at(o.cards, i) * rate[i] * m; b += at(o.cards, i) * ALT.rate[i]; n += at(o.bought, i) * PACK; });
    for (const u of UPS) if (u.eff.cards && has(u.id)) G *= u.eff.cards; for (const [q, f] of ALT.mile) if (n >= q * DICHT) G *= f;
    return { ...o, pack: PACK, buys: num(o.buys) * PACK, swaps: num(o.swaps) > 1 ? num(o.swaps) * PACK : num(o.swaps), cardB: b ? Math.min(40, Math.max(1, a / (b * G))) : 1, cards: CARDS.map((_, i) => at(o.cards, i) * PACK), bought: CARDS.map((_, i) => at(o.bought, i) * PACK) };
  }
  const OLD_UPS = { x2: 1.9e6, x8: 26e6, x9: 440e6 }, OLD_DEKO = { d1: 300, d3: 51e3, d4: 250e3 };
  // Bis Version 52 gab es diese Upgrades einzeln: [Preis, in welchem Upgrade die Wirkung jetzt steckt]. Wer das andere schon hat, verliert nichts, sonst kommt der Kaufpreis zurück
  const WEG = { c3_0: [76e3, 'c2_0'], c5_0: [800e3, 'c4_0'], c7_0: [13e6, 'c6_0'], c9_0: [180e6, 'c8_0'], c11_0: [450e6, 'c10_0'], c13_0: [500e6, 'c12_0'], c14_0: [540e6, 'c12_0'], g7: [190e6], g9: [450e6, 'g8'], g10: [370e6, 'g11'], g16: [150e6], g19: [240, 'g18'], g21: [1700, 'g20'], g22: [4100, 'g20'], g23: [8700, 'g25'], g24: [12e3, 'g25'], g26: [22e3, 'g25'], g27: [38e3, 'g29'], g28: [53e3, 'g29'], e4: [96e6, 'e3'], b1: [740], b2: [21e3, 'b0'], b7: [3.6e6, 'b6'], b8: [5.2e6, 'b5'], b9: [21e6, 'b3'], b11: [360e6], b12: [880e6, 'b10'], b14: [67e3, 'b13'], b16: [47e6, 'b15'], x4: [3.9e6], x5: [66e6, 'x3'], o1: [110e3, 'o0'], o4: [710e6, 'o3'] };
  const wegGeld = ups => Object.entries(WEG).reduce((a, [k, [c, neu]]) => a + (ups?.[k] && !(neu && ups[neu]) ? c : 0), 0);
  // Bis Version 53 waren die meisten Mitarbeiter viel teurer: die Differenz zum heutigen Preis kommt zurück. Beim Neustart behaltene Stufen waren umsonst
  const teamGeld = s => STAFF.reduce((a, p, i) => { const diff = l => nice(OLD_STAFF[i] * B.staffGrow ** l) - nice(p.cost * B.staffGrow ** l), frei = s.forks ? s.perks.keep || 0 : 0; for (let l = frei; l < s.staff[i]; l++) a += diff(l); for (let t = 0; t < s.train[i]; t++) a += B.trainMul * diff(TRAIN_AT[t]); return a; }, 0);
  // Bis Version 79 war der Alpenbunker Standort 10 mit viermal so vielen Plätzen für alle Karten. Etagen-Rechenzentrum, Großrechenzentrum und Campus (10 bis 12) sind neu, er rückt auf 13. Wer schon dort war, behält ihn: aus schwächeren Karten werden so viele erlaubte, wie hineinpassen
  function umnummern(o) {
    const neu = i => i == 10 ? 13 : i, r = { ...o, orte: 14 }, da = o.sites?.[10]?.own > 0, war = o.maxLoc >= 10;
    if (Array.isArray(o.sites)) { r.sites = o.sites.slice(0, 10); if (da) r.sites.push(...[10, 11, 12].map(() => ({ own: 1, cool: 0 })), o.sites[10]); }
    if (war) r.maxLoc = 13;
    if (o.ach?.loc10) { r.ach = { ...o.ach }; for (const i of [11, 12, 13]) r.ach['loc' + i] = o.ach.loc10; }
    const st = o.x?.album?.st, paid = o.x?.immo?.paid; if (o.x) r.x = { ...o.x };
    if (st?.l10) { const q = { ...st, l13: st.l10 }; for (const i of [10, 11, 12]) if (o.x.album.done?.places) q['l' + i] = 2; else delete q['l' + i]; r.x.album = { ...o.x.album, st: q }; }
    if (Array.isArray(paid)) r.x.immo = { ...o.x.immo, paid: [...paid.slice(0, 10), 0, 0, 0, paid[10] || 0] };
    return r;
  }
  function verdichten(s) { // nur einmal beim Umstellen: alles auf erlaubte Karten zusammenziehen
    const t = topSite(s), nur = SITES[t].nur; if (!nur) return; const d = derive(s), z = CARDS.map(() => 0); let k = Math.min(1, d.slots / Math.max(1, d.used)), frei = d.slots;
    const ziel = i => nur.includes(i) ? i : i > nur[1] ? nur[1] : nur[0]; for (let i = CARDS.length - 1; i >= 0; i--) { const n = Math.min(frei, Math.ceil(s.cards[i] * k)); z[ziel(i)] += n; frei -= n; } s.cards = z;
  }
  // Lädt auch unvollständige Stände: Fehlendes kommt aus fresh(). Andere Fassungen (v) ergeben einen frischen Stand
  function load(o) {
    const f = fresh(); if (!o || typeof o != 'object' || o.v !== f.v) return f;
    const fill = (a, b) => { // b in a übernehmen, soweit der Typ passt
      if (Array.isArray(a)) return a.map((x, i) => b?.[i] === undefined ? x : x === null ? b[i] : typeof x == 'object' ? fill(x, b[i]) : typeof b[i] == typeof x ? b[i] : x);
      const r = { ...a }; for (const k in a) if (b && b[k] !== undefined && b[k] !== null) r[k] = typeof a[k] == 'number' ? (isFinite(b[k]) && b[k] !== '' ? +b[k] : a[k]) : a[k] === null ? b[k] : typeof a[k] == 'object' ? (Object.keys(a[k]).length || Array.isArray(a[k]) ? fill(a[k], b[k]) : { ...b[k] }) : typeof b[k] == typeof a[k] ? b[k] : a[k];
      return r;
    };
    const altOrte = !(o.orte >= 14); if (altOrte) o = umnummern(o);
    if (Array.isArray(o.cards) && o.cards.some(Array.isArray)) o = unstar(o);
    if (!o.pack) o = repack(o); else if (o.pack < PACK) { const k = PACK / o.pack, m = a => Array.isArray(a) ? a.map(x => typeof x == 'number' ? x * k : x) : a; o = { ...o, pack: PACK, cards: m(o.cards), bought: m(o.bought), buys: o.buys * k, swaps: o.swaps > 1 ? o.swaps * k : o.swaps }; } // Stände bis Version 24: halb so viele Plätze
    const alt = !(o.eco >= 2); if (alt) o = revalue(o); else if (o.eco == 2) o = restretch(o);
    const r = fill({ ...f, x: {} }, { ...o, x: undefined }); r.x = Object.fromEntries(MODS.map(m => { let v; try { v = o.x?.[m.id] ? m.load ? m.load(JSON.parse(JSON.stringify(o.x[m.id]))) : o.x[m.id] : null; } catch (e) { } return [m.id, v || f.x[m.id]]; }));
    const nr = (v, lo, hi, z) => typeof v == 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : z, hist = v => Array.isArray(v) ? v.filter(x => typeof x == 'number' && x > 0 && isFinite(x)).slice(-120) : [];
    r.market = COINS.map((_, i) => { const m = o.market?.[i], g = f.market[i]; if (!m || !(nr(m.p, 0, 1e9, 0) > 0) || COINS[i].fix) return g; const p = clampP(m.p); return { p, g: nr(m.g, -4, 6, 0), v: nr(m.v, -2, 2, 0), q: nr(m.q, -.5, .5, 0), f: Math.round(nr(m.f, -400, 400, 0)), pu: nr(m.pu, -.5, .01, 0), pt: m.pt < 0 ? Math.round(nr(m.pt, -100, 0, 0)) : nr(m.pt, 0, .01, 0), sag: m.sag ? 1 : 0, tr: nr(m.tr, -1, 1, 0), h: hist(m.h), a: nr(m.a, PMIN, PMAX, p), ath: Math.max(p, nr(m.ath, PMIN, PMAX, athAb(i))) }; });
    { const m = o.mk || {}; r.mk = { t: nr(m.t, 0, 1e9, 0), v: nr(m.v, -2, 2, 0) }; }
    { const t = o.tip; r.tip = t && COINS[t.c] && !COINS[t.c].fix && [t.a, t.b, t.z, t.to, t.give].every(x => typeof x == 'number' && isFinite(x)) && t.to > 0 ? { c: t.c, dir: t.dir < 0 ? -1 : 1, a: t.a, b: t.b, z: t.z, to: clampP(t.to), say: clampP(t.say), give: nr(t.give, -2, 2, 0), lvl: Math.floor(nr(t.lvl, 0, 3, 0)) } : null; r.tipIn = nr(o.tipIn, 0, 900, 300); }
    // Unsinnige Werte aus beschädigten Ständen begrenzen
    const lim = (x, lo, hi, ganz = true) => { x = Number(x); return isFinite(x) ? Math.min(hi, Math.max(lo, ganz ? Math.floor(x) : x)) : lo; }, BIG = MAX, sign = Math.sign(+r.tradeSum) || 1, ts = lim(Math.abs(r.tradeSum), 0, BIG, false) * sign;
    for (const k in f) if (typeof f[k] == 'number' && k != 'tops') r[k] = lim(r[k], 0, BIG, false); r.v = f.v; r.tradeSum = ts; r.free = Math.min(r.run, o.free === undefined && !r.forks ? Math.max(0, ts) : r.free); r.tops = lim(r.tops, -1, CARDS.length - 1);
    r.coin = lim(r.coin, 0, COINS.length - 1); if (COINS[r.coin].shit) r.coin = 0; r.turbo = Math.min(1, r.turbo); r.own = Math.min(1, r.own); r.ownH = Math.min(10, r.ownH); r.block = Math.min(20, r.block); r.combo = Math.min(99, r.combo); for (const k of ['fever', 'bull', 'hold', 'fault']) r[k] = Math.min(600, r[k]); for (const k of ['goldIn', 'faultIn', 'newsIn']) r[k] = Math.min(300, r[k]);
    r.wallet = r.wallet.map(x => lim(x, 0, 1e24, false)); /* Shitcoins kosten Bruchteile eines Cents, die Stückzahl darf über MAX liegen */ r.paid = r.paid.map(x => lim(x, 0, BIG, false));
    r.sites = r.sites.map((x, i) => ({ own: lim(x.own, i ? 0 : 1, 2), cool: lim(x.cool, 0, 5) })); { // Stände aus der Zeit, als man mehrere Gebäude nutzen konnte: frühere werden verkauft, alle Karten ziehen um und bleiben erhalten
      const t = topSite(r), paid = o.x?.immo?.paid, was = i => lim(paid?.[i], 0, BIG, false) || (SITES[i].cost || 400) * B.buy; r.homes = Math.max(r.homes, r.sites.filter(x => x.own == 2).length); if (r.sites[t].own == 2) r.home = r.home || was(t); else r.home = 0;
      r.sites.forEach((x, i) => { if (i < t) { if (x.own == 2) r.eur = Math.min(BIG, r.eur + was(i) * B.back); x.own = Math.min(1, x.own); x.cool = 0; } }); }
    r.maxLoc = lim(Math.max(r.maxLoc, topSite(r)), 0, SITES.length - 1);
    r.pack = PACK; r.cardB = Math.min(40, Math.max(1, r.cardB));
    r.cards = r.cards.map(x => lim(x, 0, 1e6)); r.bought = r.bought.map(x => lim(x, 0, 1e4)); r.plants = r.plants.map((x, i) => lim(x, 0, plantMax(i))); r.staff = r.staff.map(x => lim(x, 0, STAFF_MAX)); r.train = r.train.map(x => lim(x, 0, TRAIN_MAX));
    r.plots = r.plots.map(x => x && BUILDS[x.b] ? { b: x.b, l: lim(x.l, 1, BUILD_MAX) } : null); if (!r.news || !COINS[r.news.c] || !isFinite(r.news.in)) r.news = null;
    r.perks = Object.fromEntries(PERKS.filter(p => r.perks[p.id]).map(p => [p.id, lim(r.perks[p.id], 0, p.max)])); r.ups = Object.fromEntries(UPS.filter(u => r.ups[u.id]).map(u => [u.id, 1])); r.ach = Object.fromEntries(ACH.filter(a => r.ach[a.id]).map(a => [a.id, 1]));
    // Insider-Upgrades gibt es nicht mehr: Kaufpreis zurück, die Oberfläche sagt einmal Bescheid (back)
    for (const [liste, feld] of [[OLD_UPS, 'back'], [OLD_DEKO, 'backD']]) { const v = Object.entries(liste).reduce((a, [k, c]) => a + (o.ups?.[k] ? c : 0), 0); if (v) { r.eur = Math.min(MAX, r.eur + v); if (r.x.contacts) r.x.contacts[feld] = v; } }
    { const v = wegGeld(o.ups); if (v) { r.eur = Math.min(MAX, r.eur + v); if (r.x.contacts) r.x.contacts.backU = v; } }
    if (!alt && !(o.teamV >= 1)) { const v = Math.max(0, teamGeld(r)); if (v) { r.eur = Math.min(MAX, r.eur + v); if (r.x.contacts) r.x.contacts.backT = v; } } r.teamV = 1;
    if (!(o.shitV >= 1)) for (const [k, b] of [.00042, .068, .0031, .000019, .27].entries()) { const i = 9 + k, q = b / COINS[i].base; r.wallet[i] *= q; for (const a of r.x.trade?.ord || []) if (a.c == i) a.q *= q; } r.shitV = 1; // Version 68 und 69 hatten erfundene Shitcoins mit anderen Kursen: Stückzahl umrechnen, der Wert bleibt gleich
    if (alt) rebalance(r, r.cardB); if (altOrte) verdichten(r); r.eco = 3; for (const m of MODS) m.nach?.(r); return r; // nach: letzte Umstellungen einer Erweiterung am fertigen Stand
  }

  // ---------- Kurse ----------
  const TAG = 43200, PMIN = .0005, PMAX = 400, clampP = p => Math.min(PMAX, Math.max(PMIN, +p || 1));
  const trend = s => B.trendMax ** (1 - Math.exp(-s.mk.t / 3600 / B.trendT));  // Netzreife: Schürfertrag 1 beim Start, flacht ab, höchstens trendMax. Mit den Kursen hat das nichts zu tun
  const avg = (s, i) => s.market[i].a;                                          // "normaler" Kurs: gleitendes Mittel über etwa 10 Minuten
  const band = i => .095 * COINS[i].tag || .001;                                // halbe Breite der Mitte (logarithmisch), sprunghafte Währungen brauchen mehr
  const zones = (s, i) => { const a = avg(s, i), w = band(i); return { lo: a * Math.exp(-w), avg: a, hi: a * Math.exp(w) }; }; // Kursfaktoren wie m.p
  const zone = (s, i) => { const x = Math.log(s.market[i].p / avg(s, i)), w = band(i); return x < -w ? -1 : x > w ? 1 : 0; }; // -1 günstig, 0 normal, 1 teuer
  const tradable = (s, i) => coinOpen(s, i) && !COINS[i].fix;                    // an der Börse, in Nachrichten und beim Bot
  const ertrag = (s, i) => { const c = COINS[i], p = c.spaeter; return p && s.maxLoc >= p[0] ? p[1] : c.yield; }; // Ertragsfaktor beim jetzigen Fortschritt, statt c.yield immer diesen benutzen
  // Ertragsfaktor beim mittleren Kurs, für alle Währungen gleich. Steht eine Währung höher, schürft man entsprechend weniger davon (mehr Schürfer im Netz)
  const baseRate = (s, i) => trend(s) * (COINS[i].fix ? B.stable * Math.max(...COINS.map((c, j) => tradable(s, j) ? ertrag(s, j) : 0)) : ertrag(s, i));
  const mineRate = (s, i) => baseRate(s, i) * (s.market[i].p / s.market[i].a) ** B.damp; // dasselbe beim jetzigen Kurs
  const holds = s => !s.auto && !COINS[s.coin].fix;                              // geschürfte Coins landen im Wallet statt sofort Geld zu werden
  const wild = (v, k) => Math.min(3, Math.max(.45, Math.exp(.55 * v + .45 * k)));
  const unrest = (s, i) => wild(s.market[i].v, s.mk.v) * Math.exp(s.market[i].q);            // jetzige Unruhe, 1 = üblich
  const volName = i => { const v = COINS[i].tag; return (v < .038 ? 'Niedrige' : v < .055 ? 'Mittlere' : v < .09 ? 'Hohe' : 'Extreme') + ' Volatilität'; }; // grobe Einstufung, die echte Schwankung ändert sich ständig
  const schritt = i => B.sig * COINS[i].tag / Math.sqrt(TAG); // übliche Bewegung in einem Schritt zu 2 s
  // Stimmung, wie man sie am Kurs sieht: { id, name, dir }
  function mood(s, i) {
    if (COINS[i].fix) return { id: 'ruhig', name: 'Stabil', dir: 0 };
    const m = s.market[i], b = m.h[Math.max(0, m.h.length - 20)] || m.p, r = Math.log(m.p / b) / (schritt(i) * 4.5);
    const id = r < -1.7 ? 'crash' : r > 1.7 ? 'rallye' : unrest(s, i) > 1.7 ? 'wild' : 'ruhig'; return { id, name: MOOD[id][0], dir: MOOD[id][1] };
  }

  // ---------- Abgeleitete Werte ----------
  const topSite = s => { let t = 0; s.sites.forEach((x, i) => { if (x.own) t = i; }); return t; };
  const inUse = (s, i) => i == topSite(s);                                          // hier stehen die Karten
  const internRate = (l, t) => l ? B.clickA * (1 + l) * (1 + B.clickT * t) : 0; // Klicks je Sekunde
  function derive(s) {
    const d = { all: 1, block: 1, luck: 1, gold: 1, sell: 1, strom: 1, cap: 1, feeM: 1, cool: 1, team: 1, comboX: 1, rabatt: 1, turbo: B.turbo, dur: B.turboDur, hand: B.hand, crit: B.crit, auto: 0, feverT: B.feverT, off: B.off, offH: B.offH, alarm: 0, insider: 0, bot: 0, card: CARDS.map(() => 1), cw: CARDS.map(() => 1),
      plantW: PLANTS.map(() => 1), rentM: 1, faultM: 1, heatM: 1, tap: 1, gen: 1, lent: 0, kiE: 0, ki: 0, kiV: 1, debtE: 0 }; // Faktoren für Erweiterungen: Kraftwerksleistung, Miete, Störungshäufigkeit, Abwärme, Klickwert, Genesis-Gewinn. lent, kiE: an KI-Aufträge vermieteter Anteil und dessen Bezahlung, ki, kiV: zusätzliche Aufträge und Tempo durch Upgrades (mod-ki.js), debtE: laufende Raten für Strafen und Schadenersatz in €/s
    hook('pre', s, d); d.genM = d.gen;
    // Topf: Alle Prozente aus Upgrades, Team, Laboren, Mengenboni und Erfolgen addieren sich, damit Erträge und Preise in realistischen Größen bleiben. Karten-Upgrades gelten für alle Karten gleich: eine neuere Karte ist immer stärker
    let G = 1, A = 1, gw = 1;
    for (const u of UPS) if (s.ups[u.id]) {
      const e = u.eff; if (e.cards) { G += e.cards - 1; if (e.w) gw *= e.w; continue; }
      for (const k in e) if (k == 'fee') d.feeM *= e.fee; else if (k == 'all') A += e.all - 1; else if (['turbo', 'dur', 'hand', 'crit', 'auto', 'feverT', 'off', 'offH', 'alarm', 'insider', 'bot', 'ki', 'kiV'].includes(k)) d[k] += e[k]; else d[k] *= e[k];
    }
    const p = k => s.perks[k] || 0, b = id => sum(s.plots.map(x => x && BUILDS[x.b].id == id ? x.l : 0));
    d.team *= 1 + .12 * b('campus'); const w = i => s.staff[i] * (1 + .5 * s.train[i]) * d.team; // Wirkung eines Berufs in "Stufen"
    d.staffPow = STAFF.map((_, i) => w(i));
    d.auto += internRate(s.staff[0], s.train[0]); A += .15 * b('labor'); d.fix = 1 + .4 * w(1); d.block *= 1 + .02 * w(2); d.teamX = 1 + sum(STAFF.map((p, i) => p.add * w(i))); // teamX: Ertrag durch das Team, ein gemeinsamer Topf, damit jede Stufe bei allen gleich zählt
    d.cool *= (1 + .08 * w(3)) * (1 + .15 * p('cool')) * (1 + .2 * b('turm')); d.cap *= (1 + .05 * w(4)) * (1 + .1 * b('boerse')); d.sell *= 1 + .04 * b('boerse');
    d.strom *= .98 ** w(5) * .95 ** b('umspann'); d.off = Math.min(2.2, d.off + .04 * w(6)); d.faultSlow = 1 + .1 * w(6); d.bot += s.staff[4];
    d.turbo += .2 * p('finger'); d.luck *= 1 + .25 * p('luck'); d.offH += 4 * p('night'); d.rabatt *= 1 - .05 * p('rabatt'); d.move = (d.move || 1) * (1 - .08 * p('move'));
    d.cardN = sum(s.bought); for (const [n, f] of MILE) if (d.cardN >= n) G += f; d.cardG = G; CARDS.forEach((_, i) => { d.card[i] *= s.cardB; d.cw[i] *= gw; });
    d.achN = Object.keys(s.ach).length; d.top = topSite(s); d.owned = s.sites[d.top].own == 2 ? 1 : 0; d.halls = b('halle');
    d.diffAt = B.diffBase * (1 + s.genAll) ** B.diffGen * 1.6 ** p('diff'); d.diff = Math.max(1, (s.run - s.free) / d.diffAt) ** B.diffExp;
    d.pool = A + G - 1 + .02 * d.achN; d.mult = d.all * d.pool * d.teamX * SITES[d.top].mult * (1 + B.own * d.owned) * (1 + B.genBonus * s.genAll) * 1.15 ** p('hash') / d.diff;
    d.slots = SITES[d.top].slots + HALLE * d.halls; d.used = sum(s.cards);
    d.watt = 0; d.raw = 0;
    s.cards.forEach((n, i) => { if (n) { d.watt += n * CARDS[i].watt * d.cw[i]; d.raw += n * CARDS[i].rate * d.card[i]; } }); d.raw *= d.mult;
    d.coolCap = (SITES[d.top].slots * SITES[d.top].watt * .5 * (1 + .28 * s.sites[d.top].cool) + d.halls * HALLE * 900) * d.cool;
    d.eff = d.watt * d.heatM > d.coolCap ? Math.max(.4, Math.sqrt(d.coolCap / (d.watt * d.heatM))) : 1;
    d.sites = d.raw * d.eff * (s.fault > 0 ? .85 : 1);               // Bruttoertrag bei Normalkurs, ohne Boosts
    const y = ertrag(s, s.coin); d.price = mineRate(s, s.coin) / y; d.cps = d.sites * y; d.gross = d.cps * d.price * d.sell; // €/s bei Auto-Verkauf
    d.norm = d.sites * baseRate(s, s.coin) * d.sell;                      // dasselbe beim mittleren Kurs: Maß für Limits und Preise, damit man sie nicht im Crash drücken kann
    d.gen = sum(PLANTS.map((q, i) => q.watt * s.plants[i] * (q.inf ? 1 : d.plantW[i]))); d.grid = Math.max(0, d.watt - d.gen); d.autark = d.watt > 0 ? Math.min(1, d.gen / d.watt) : 0;
    d.rent = d.owned ? 0 : SITES[d.top].rent || SITES[d.top].cost * B.rent; d.rent = Math.min(d.rent, d.sites * B.rentMax) * d.rentM;
    [d.stromCost, d.rent] = running(d, d.grid, d.rent0 = d.rent); d.cost = d.stromCost + d.rent; d.botE = 0; d.net = d.gross - d.cost;         // €/s nach laufenden Kosten, ohne Boosts
    d.fee = B.fee * d.feeM; d.tradeCap = B.capX * Math.max(B.capMin, d.norm * B.tradeCap / Math.max(1, COINS.filter((c, i) => !c.shit && tradable(s, i)).length) ** B.spread) * d.cap; // Positionslimit: höchstens so viel Margin je Währung in Futures (mod-trade.js). capX = Grundlimit mal 5 (Wunsch vom 29.12.2026), Upgrades (d.cap) kommen danach wie immer dazu
    hook('derive', s, d); return d;
  }
  const running = (d, grid, rent) => { const x = d.sites * B.strom[d.top] * d.strom * (d.watt ? grid / d.watt : 0), k = Math.min(1, d.gross * B.costMax / (x + rent || 1)); return [x * k, rent * k]; }; // Strom und Miete in €/s, gedeckelt
  const plantSave = (s, d, i) => { const [a, b] = running(d, Math.max(0, d.watt - d.gen - (PLANTS[i].inf ? Infinity : PLANTS[i].watt * d.plantW[i])), d.rent0); return Math.max(0, d.stromCost + d.rent - a - b); }; // so viel €/s spart die nächste Stufe
  const turboMult = (s, d) => 1 + (d.turbo - 1) * s.turbo;            // aktueller Multiplikator des Mine-Buttons
  const handMult = (s, d) => 1 + d.hand * s.own;                     // Eigenklick-Boost: nur durch eigenes Klicken
  const boost = (s, d) => turboMult(s, d) * handMult(s, d) * (s.fever > 0 ? B.fever : 1) * (s.bull > 0 ? 3 : 1);
  const unit = (s, d, i) => CARDS[i].rate * d.card[i] * d.mult * ertrag(s, s.coin) * d.price * d.sell; // €/s einer Karte
  const tapVal = (s, d) => (1 + s.genAll * .5 + d.gross * .03) * d.tap;

  // Alle laufenden Einnahmen und Ausgaben in €/s, so wie tick sie bucht: cards + boost − lent + ki + bot + riv − power − rent − debt − hold = net.
  // riv = Dividende aus den Anteilen am Rivalen (mod-rivale.js). Boosts gelten für Karten und KI-Aufträge, nicht für Kosten, Dividende und Blitzhandel. hold = geschürfte Coins, die ins Wallet statt aufs Konto gehen. blocks und intern (Praktikant) kommen stoßweise, hier ihr Durchschnitt, nicht in net
  function flow(s, d) {
    const f = boost(s, d), own = d.gross * (1 - d.lent) * f, w = RAR.map((r, i) => i ? r.w * d.luck : r.w), mult = sum(RAR.map((r, i) => r.mult * w[i])) / sum(w);
    const r = { f, cards: d.gross, boost: d.gross * (f - 1), lent: d.gross * d.lent * f, ki: d.kiE * f, bot: d.botE, riv: d.rivE || 0, power: d.stromCost, rent: d.rent, debt: d.debtE, hold: holds(s) ? own : 0 };
    r.net = own + r.ki + r.bot + r.riv - r.power - r.rent - r.debt - r.hold;
    r.blocks = d.used ? d.block / B.block * (s.turbo > .5 ? 1.5 : 1) * Math.max(d.sites * f * B.blockSec, 3) * mult * mineRate(s, s.coin) * d.sell : 0;
    r.intern = d.auto * tapVal(s, d) * (1 + d.crit * (B.critMul - 1)) * (s.fever > 0 ? B.fever : 1); return r;
  }

  // ---------- Geld ----------
  const cash = (s, e) => { s.eur = Math.min(MAX, s.eur + e); if (e > 0) { s.run = Math.min(MAX, s.run + e); s.life = Math.min(MAX, s.life + e); } return e; };
  // Wert v (€ bei Normalkurs, vor Ertragsfaktor) schürfen: bei Auto-Verkauf direkt Geld, sonst Coins ins Wallet
  function mine(s, d, v) {
    const i = s.coin; v *= mineRate(s, i); if (!holds(s)) return cash(s, v * d.sell);
    const x = v * d.sell; s.wallet[i] += x / price(s, i); s.paid[i] += x; s.run = Math.min(MAX, s.run + x); s.life = Math.min(MAX, s.life + x); return v; // auch gehortete Coins zählen sofort als verdient (Schwierigkeit). Der Verkaufsbonus gilt nur für Geschürftes und steckt hier in der Menge
  }
  const price = (s, i) => COINS[i].base * s.market[i].p;              // Kurs in €
  const kurs = p => p.toLocaleString('de-DE', p < .0001 ? { minimumFractionDigits: 10, maximumFractionDigits: 10 } : p < .001 ? { minimumFractionDigits: 8, maximumFractionDigits: 8 } : p < .1 ? { minimumFractionDigits: 6, maximumFractionDigits: 6 } : p < 1 ? { minimumFractionDigits: 5, maximumFractionDigits: 5 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'; // mit so vielen Stellen wie an echten Börsen
  const holdVal = (s, i) => s.wallet[i] * price(s, i);
  const coinOpen = (s, i) => s.maxLoc >= COINS[i].loc;
  const minable = (s, i) => coinOpen(s, i) && !COINS[i].shit, setCoin = (s, i) => minable(s, i) && (s.coin = i, true);
  // Spotmarkt: für e Euro kaufen / Anteil f (0..1) verkaufen. at = Kursfaktor der Ausführung (ohne Angabe der jetzige Kurs), fee = Gebühr. Rückgabe: tatsächlicher Betrag bzw. {e, win}. Begrenzt ist der Kauf nur durch das Guthaben
  const buyRoom = s => Math.max(0, s.eur);
  function buyCoin(s, d, i, e, at = s.market[i].p, fee = d.fee) { e = Math.min(e, buyRoom(s)); if (!(e > 0) || !tradable(s, i)) return 0; s.eur -= e; s.wallet[i] += e * (1 - fee) / (COINS[i].base * at); s.paid[i] += e; return e; }
  function sellCoin(s, d, i, f = 1, at = s.market[i].p, fee = d.fee) {
    const n = s.wallet[i] * f; if (!(n > 0)) return { e: 0, win: 0 }; const e = n * COINS[i].base * at * (1 - fee), basis = s.paid[i] * f, win = e - basis;
    s.wallet[i] -= n; s.paid[i] -= basis; if (f == 1) s.wallet[i] = s.paid[i] = 0; s.eur = Math.min(MAX, s.eur + e); if (win > 0) { s.free = Math.min(MAX, s.free + win); s.run = Math.min(MAX, s.run + win); s.life = Math.min(MAX, s.life + win); s.wins++; } s.tradeSum += win; return { e, win };
  }

  // ---------- Mine-Button ----------
  function tap(s, d, rnd = E.zufall, auto) {
    const crit = rnd() < d.crit; if (!auto) { s.taps++; s.own = Math.min(1, s.own + B.handAdd * (crit ? 2 : 1)); s.ownH = B.handHold; }
    s.turbo = Math.min(auto ? Math.max(s.turbo, Math.min(1, .5 + .05 * s.staff[0] + (s.staff[0] ? 0 : .1))) : 1, s.turbo + B.turboAdd * (crit ? 3 : 1)); s.hold = B.turboHold;
    let fever = false; if (!auto && s.fever <= 0) { s.combo += B.combo * d.comboX * (crit ? 4 : 1); if (s.combo >= 100) { s.combo = 0; s.fever = d.feverT; s.fevers++; fever = true; } }
    return { v: cash(s, tapVal(s, d) * (crit ? B.critMul : 1) * (s.fever > 0 ? B.fever : 1)), crit, fever };
  }

  // ---------- Karten ----------
  const passt = (s, i, t = topSite(s)) => !SITES[t].nur || SITES[t].nur.includes(i); // der Alpenbunker nimmt nur die stärksten Karten
  const cardOpen = (s, i) => { const c = CARDS[i]; return passt(s, i) && s.sites[c.loc].own > 0 && (!c.forks || s.forks >= c.forks) && (!c.build || s.plots.some(x => x && BUILDS[x.b].id == c.build)); };
  const cardVisible = (s, i) => { const c = CARDS[i]; return cardOpen(s, i) || !c.forks || s.forks > 0; }; // der Prototyp bleibt anfangs geheim
  const stufe = (s, i) => Math.max(0, s.bought[i] - (s.x?.coups?.lost?.[i] || 0)); // gestohlene Karten zählen für den Preis nicht, sonst würde jeder Ersatz für immer teurer
  const cardCost = (s, d, i, n = 1) => CARDS[i].cost * d.rabatt * B.grow ** stufe(s, i) * (B.grow ** n - 1) / (B.grow - 1);
  const cardMax = CARDS.map(c => Math.floor(Math.log(B.top / c.cost) / Math.log(B.grow)) + 1); // danach ist die Karte ausverkauft
  const byPow = s => s.cards.map((n, a) => [a, n]).filter(x => x[1]).sort((x, y) => CARDS[x[0]].rate - CARDS[y[0]].rate); // [Karte, Anzahl], schwächste zuerst
  const weaker = (s, i) => byPow(s).filter(([a]) => CARDS[a].rate < CARDS[i].rate);
  const room = (s, d, i) => Math.max(0, Math.min(cardMax[i] - stufe(s, i), Math.max(0, d.slots - d.used) + sum(weaker(s, i).map(x => x[1])))); // freie + ersetzbare Plätze
  function maxBuy(s, d, i, free) { const r = room(s, d, i); if (free) return r; let n = Math.max(0, Math.min(r, Math.floor(Math.log(s.eur * (B.grow - 1) / (CARDS[i].cost * d.rabatt * B.grow ** stufe(s, i)) + 1) / Math.log(B.grow) + 1e-9))); while (n < r && netCost(s, d, i, n + 1) <= s.eur) n++; return n; }
  // Preis abzüglich dessen, was die ersetzten alten Karten bringen
  const netCost = (s, d, i, n = 1) => cardCost(s, d, i, n) - swapPlan(s, d, i, n).e;
  // Was beim Kauf von n Karten weicht: freie Plätze zuerst, dann die schwächsten Karten. Rückgabe { out: [[Karte, Anzahl]], n: Anzahl, e: Erlös in € }
  function swapPlan(s, d, i, n = 1) { let over = Math.min(n, room(s, d, i)) + d.used - d.slots; const r = { out: [], n: 0, e: 0 }; for (const [a, m] of weaker(s, i)) { if (over <= 0) break; const x = Math.min(over, m); over -= x; r.out.push([a, x]); r.n += x; r.e += x * CARDS[a].cost * B.used; } return r; }
  // kauft n Karten; ist alles voll, werden die schwächsten automatisch verkauft und die neuen kommen auf ihren Platz
  function buyCard(s, d, i, n = 1, free) {
    if (!cardOpen(s, i) && !free) return 0; n = Math.min(n, room(s, d, i)); if (n < 1) return 0; const w = swapPlan(s, d, i, n), c = cardCost(s, d, i, n) - w.e; if (!free) { if (s.eur < c) return 0; s.eur -= c; }
    for (const [a, x] of w.out) s.cards[a] -= x; s.swaps += w.n;
    s.cards[i] += n; s.bought[i] += n; s.buys += n; s.tops = Math.max(s.tops, i); return n;
  }
  // Karten eines Standorts für die 3D-Ansicht: beste Karten zuerst in den neuesten Standort. Rückgabe: 15 Zahlen
  function siteCards(s, site) {
    const all = byPow(s).reverse();
    let need = inUse(s, site) ? SITES[site].slots : 0; const r = CARDS.map(() => 0);
    for (const [i, n] of all) { const b = Math.min(need, n); r[i] += b; need -= b; if (!need) break; } return r;
  }

  // ---------- Käufe: alle Funktionen geben true/false zurück; free = Sandbox ----------
  const pay = (s, c, free) => free || s.eur >= c && (s.eur -= c, true);
  const open = (s, u) => !s.ups[u.id] && (u.req.loc == null || s.sites[u.req.loc].own > 0) && (u.req.card == null || s.bought[u.req.card] >= u.req.n);
  const upCost = (s, u) => u.cost;
  function buyUp(s, u, free) { if (s.ups[u.id] || !free && !open(s, u) || !pay(s, upCost(s, u), free)) return false; s.ups[u.id] = 1; s.upsN++; return true; }
  const siteCost = (s, d, i) => SITES[i].cost * d.move, siteBuyCost = (s, d, i) => (SITES[i].cost || 400) * B.buy * d.move, saleValue = s => s.sites[topSite(s)].own == 2 ? s.home * B.back : 0; // so viel bringt das aktuelle Gebäude beim Umzug
  const siteOpen = (s, i) => !s.sites[i].own && s.sites[i - 1]?.own > 0;                     // der Reihe nach
  // Umzug: das alte Gebäude wird automatisch verkauft, alle Karten ziehen mit um
  const umzugVerkauf = (s, i) => s.cards.reduce((r, n, a) => n && !passt(s, a, i) ? { n: r.n + n, e: r.e + n * CARDS[a].cost * B.used } : r, { n: 0, e: 0 }); // Karten, die am neuen Standort nicht erlaubt sind, werden beim Umzug verkauft
  function rentSite(s, d, i, free) { if (!siteOpen(s, i) && !free || s.sites[i].own || !pay(s, siteCost(s, d, i), free)) return false; const t = topSite(s), v = saleValue(s); if (i > t) { s.eur = Math.min(MAX, s.eur + v + umzugVerkauf(s, i).e); s.cards = s.cards.map((n, a) => passt(s, a, i) ? n : 0); s.sites[t].own = 1; s.sites[t].cool = s.home = 0; } s.sites[i].own = 1; s.maxLoc = Math.max(s.maxLoc, i); return true; }
  function buySite(s, d, i, free) { const c = siteBuyCost(s, d, i); if (s.sites[i].own != 1 || !inUse(s, i) || !pay(s, c, free)) return false; s.sites[i].own = 2; s.home = c; s.homes++; return true; }
  const coolCost = (s, i) => nice((SITES[i].cost ? SITES[i].cost * .06 : 60) * B.coolMul ** s.sites[i].cool);
  function buyCool(s, i, free) { const x = s.sites[i]; if (!inUse(s, i) || x.cool >= 5 || !pay(s, coolCost(s, i), free)) return false; x.cool++; return true; }
  const plantOpen = (s, i) => s.sites[PLANTS[i].loc].own > 0 && (!PLANTS[i].forks || s.forks >= PLANTS[i].forks), plantCost = (s, i) => PLANTS[i].inf ? PLANTS[i].cost : nice(PLANTS[i].cost * B.plantGrow ** s.plants[i]);
  function buyPlant(s, i, free) { if (!free && !plantOpen(s, i) || s.plants[i] >= plantMax(i) || !pay(s, plantCost(s, i), free)) return false; s.plants[i]++; return true; }
  const buildOpen = s => s.sites[BUILD_LOC].own > 0;
  const buildCost = (s, b, plot) => nice(BUILDS[b].cost * B.buildGrow ** (s.plots[plot] ? s.plots[plot].l : 0) * B.plotGrow ** s.plots.filter((x, i) => x && i != plot).length);
  function build(s, plot, b, free) { if (!free && !buildOpen(s) || s.plots[plot] || !pay(s, buildCost(s, b, plot), free)) return false; s.plots[plot] = { b, l: 1 }; return true; }
  function upgradeBuild(s, plot, free) { const x = s.plots[plot]; if (!x || x.l >= BUILD_MAX || !pay(s, buildCost(s, x.b, plot), free)) return false; x.l++; return true; }
  function razeBuild(s, plot) { if (!s.plots[plot]) return false; s.plots[plot] = null; const d = derive(s); let over = d.used - d.slots; if (over > 0) for (const [a, m] of byPow(s)) { if (over <= 0) break; const x = Math.min(over, m); s.cards[a] -= x; over -= x; } return true; }
  const staffOpen = (s, i) => s.sites[STAFF[i].loc].own > 0, staffCost = (s, i) => nice(STAFF[i].cost * B.staffGrow ** s.staff[i]);
  function hire(s, i, free) { if (!free && !staffOpen(s, i) || s.staff[i] >= STAFF_MAX || !pay(s, staffCost(s, i), free)) return false; s.staff[i]++; return true; }
  const trainOpen = (s, i) => s.train[i] < TRAIN_MAX && s.staff[i] >= TRAIN_AT[s.train[i]], trainCost = (s, i) => nice(STAFF[i].cost * B.staffGrow ** s.staff[i] * B.trainMul);
  function trainStaff(s, i, free) { if (!trainOpen(s, i) || !pay(s, trainCost(s, i), free)) return false; s.train[i]++; return true; }

  // ---------- Imperium verkaufen (Neustart mit dauerhaftem Bonus) ----------
  const FORK_LOC = 4;
  const genGain = s => s.maxLoc < FORK_LOC || topSite(s) < FORK_LOC ? 0 : Math.max(0, Math.floor(B.genMul * (s.run / B.genBase) ** B.genExp - B.genLoss * s.genAll)); // Abzug: ganz kurze Durchgänge bringen später nichts mehr
  const forkNeed = s => Math.max(B.genFirst, Math.ceil(s.genAll * B.genMin)), forkOk = s => genGain(s) >= forkNeed(s), forkRun = s => B.genBase * ((forkNeed(s) + B.genLoss * s.genAll) / B.genMul) ** (1 / B.genExp) * 1.000001; // forkRun = nötiger Verdienst im Durchlauf; ab so viel Genesis geht der nächste Neustart
  function fork(s) { // gibt den neuen Spielstand zurück oder null
    const g = Math.floor(genGain(s) * derive(s).genM); if (!g || !forkOk(s)) return null; const f = fresh();
    for (const k of ['ach', 'perks', 'life', 'taps', 'buys', 'swaps', 'blocks', 'legs', 'golds', 'fevers', 'wins', 'tradeSum', 'cat', 'tops', 'minEff', 'upsN', 'maxLoc', 'autark', 'play', 'won', 'auto', 'fixes', 'autoBuy', 'autoTrade', 'homes', 'seen']) f[k] = s[k]; f.market = JSON.parse(JSON.stringify(s.market)); // der Markt läuft einfach weiter
    f.gen = s.gen + g; f.genAll = s.genAll + g; f.forks = s.forks + 1; f.eur = s.perks.start ? perkCash(s.perks.start) : 0; f.staff = s.staff.map(n => Math.min(n, s.perks.keep || 0)); for (const m of MODS) f.x[m.id] = m.fork ? m.fork(s.x[m.id], s, f) || f.x[m.id] : f.x[m.id]; return f;
  }
  function buyPerk(s, p, free) { const l = s.perks[p.id] || 0, c = perkCost(s, p); if (l >= p.max || !free && s.gen < c) return false; if (!free) s.gen -= c; s.perks[p.id] = l + 1; if (p.id == 'start') s.eur += perkCash(l + 1); return true; }

  // ---------- Zeit ----------
  function rollBlock(d, rnd) { const w = RAR.map((r, i) => i ? r.w * d.luck : r.w); let x = rnd() * sum(w); for (let i = 0; i < 4; i++) if ((x -= w[i]) < 0) return i; return 0; }
  const gauss = rnd => (rnd() + rnd() + rnd() + rnd() - 2) * 1.732;               // Zufallszahl um 0 mit Streuung 1
  // Unruhe wandert langsam, ruhige und wilde Zeiten wechseln ohne festen Takt. n Schritte auf einmal
  const wander = (v, k, h, n, max, rnd) => { const r = (1 - k) ** n; return Math.max(-max, Math.min(max, v * r + gauss(rnd) * h * (n > 1 ? Math.sqrt((1 - r * r) / (2 * k)) : 1))); };
  // Ein Schritt = 2 Sekunden. n > 1: n Schritte auf einmal, nur für die Zeit, in der das Spiel zu war. Rückgabe und an die Module: { h, l, x } höchster und tiefster Kurs dabei, x = Kurs nach einem Absturz (sonst 0), null bei n = 1
  function market(s, d, rnd, emit, n = 1) {
    const k = s.mk, W = Math.sqrt(n), HL = n > 1 ? { h: [], l: [], x: [] } : null; if (!d.quiet) k.t += 2; k.v = wander(k.v, B.hk, B.hs, n, 1.8, rnd);
    const boom = rnd() < B.jumpAll * n ? (rnd() < .5 ? -1 : 1) * (.06 + .2 * rnd()) : 0; if (boom) k.v = Math.min(1.8, k.v + .8);
    const all = gauss(rnd) * B.all, own = Math.sqrt(1 - B.all ** 2), T = whale(s, d, rnd, emit);
    COINS.forEach((c, i) => {
      if (c.fix) return; const m = s.market[i], p0 = clampP(m.p); m.g += c.up * B.drift * n / TAG; m.v = wander(m.v, B.hk, B.hs, n, 1.8, rnd); m.q = wander(m.q, B.qk, B.qs, n, .5, rnd); m.tr = Math.min(.5, Math.max(-.5, m.tr * .93)); // q: wie lebhaft die Währung über Tage ist. Schübe von außen bleiben im Kurs
      const q = schritt(i) * unrest(s, i) * (m.pt ? c.shit ? 2.5 : 2 : 1) * (n == 1 && rnd() < .03 ? 2.6 : 1); // einzelne große Orders
      if (m.f) { m.f = n > 1 ? 0 : m.f - Math.sign(m.f); if (rnd() < B.run / 2) m.f = 0; } else if (n == 1 && rnd() < B.run) m.f = (rnd() < .5 ? 1 : -1) * Math.round(90 + rnd() * 270);
      const z = q * W * (all + gauss(rnd) * own); let r = z + q * Math.sign(m.f) * B.runF - q * q * n / 2;
      if (rnd() < B.jump * n) { r += (rnd() < .5 ? -1 : 1) * (.04 + .14 * rnd()) * c.tag; m.v = Math.min(1.8, m.v + .7); }
      const pu = pumpen(s, i, n, rnd, d, emit), top = spitze; r += boom * c.tag + pu - (Math.log(p0) - m.g) * Math.min(1, n / (c.shit ? B.pullS : B.pull));
      if (T && T.i == i) r = T.r + r * T.n; else r += m.tr;
      m.p = clampP(p0 * Math.exp(r)); m.a += (m.p - m.a) * (n > 1 ? 1 - (1 - 1 / B.avgT) ** n : 1 / B.avgT);
      if (HL) { const x = Math.log(m.p / p0), v = 2 * q * q * n, e = () => Math.sqrt(x * x - v * Math.log(1 - rnd())); HL.h[i] = clampP(p0 * Math.exp(Math.max((x + e()) / 2, top))); HL.l[i] = clampP(p0 * Math.exp((x - e()) / 2)); HL.x[i] = top ? m.p : 0; } // Hoch und Tief eines Zufallswegs zwischen Anfang und Ende
      m.ath = Math.max(m.ath, m.p, HL ? HL.h[i] : 0); if (n == 1) { m.h.push(+m.p.toPrecision(7)); if (m.h.length > 120) m.h.shift(); }
    });
    if (s.news && --s.news.in <= 0) s.news = null;
    // Nachrichten kommen erst mit der Bewegung, manche verpuffen oder drehen den Kurs in die andere Richtung
    if (n == 1 && (s.newsIn -= 2) <= 0) makeNews(s, {}, emit, rnd);
    if (d.alarm) COINS.forEach((c, i) => { if (!tradable(s, i)) return; const r = s.market[i].p / avg(s, i) - 1, x = r / band(i), a = x < -3.2 ? -1 : x > 3.2 ? 1 : 0; if (a && s.alarmed[i] != a) emit('alarm', { c: i, dir: a, r }); s.alarmed[i] = Math.abs(x) < .8 ? 0 : a || s.alarmed[i] || 0; });
    hook('market', s, d, rnd, emit, n, HL); return HL;
  }
  // Pump and Dump: über Stunden steil nach oben, manchmal bis zum Zehnfachen, dann bricht alles in Sekunden zusammen. Wann, weiß niemand: jeder Schritt hat dieselbe Chance pt darauf. pu = Bewegung je Schritt, pt negativ = Schritte des Absturzes, die noch fehlen
  // Rückgabe: Bewegung in n Schritten. spitze = höchster Stand davor, für die Kerze
  let spitze = 0; const erwartet = ([a, b]) => { const g = x => Math.log(1 - x) * .6; return 1 - (Math.exp(g(a)) + 2 * Math.exp(g((a + b) / 2)) + Math.exp(g(b))) / 4; }; // mittlerer Verlust im ersten Augenblick des Absturzes
  function pumpen(s, i, n, rnd, d, emit) {
    const m = s.market[i], c = COINS[i], k = c.shit ? 1 : 0; spitze = 0; if (s.tip?.lvl && s.tip.c == i) return 0; /* bezahlte Insider-Infos stimmen immer */ if (!m.pt) { if (c.tag < B.pumpMin || !tradable(s, i) || !(rnd() < B.pump[k] * n)) return 0; starte(s, i, rnd); return 0; }
    if (m.pt < 0) { const w = Math.min(n, -m.pt), r = m.pu * w; m.pt += w; if (!m.pt) m.pu = 0; return r; }
    const w = Math.log(1 - rnd()) / Math.log(1 - m.pt); if (w > n) { if (!m.sag && !d.quiet && n == 1 && rnd() < .004) { m.sag = 1; melde(s, i, 1, emit); } return m.pu * n; }
    const [a, b] = B.pumpX[k], L = Math.log(1 - a - (b - a) * rnd()), T = n > 1 ? 0 : Math.round(8 + 40 * rnd()), auf = m.pu * Math.min(n, w); spitze = auf; m.v = 1.8; m.sag = 0; m.pt = -T; m.pu = T ? L * .4 / T : 0; if (!d.quiet) melde(s, i, -1, emit); return auf + L * (T ? .6 : 1);
  }
  function starte(s, i, rnd = E.zufall) { const m = s.market[i], T = B.pumpT[0] + (B.pumpT[1] - B.pumpT[0]) * rnd(); m.pt = 1 / T; m.pu = erwartet(B.pumpX[COINS[i].shit ? 1 : 0]) / T; m.sag = 0; }
  const PUMP = { 1: ['{c} hebt ab. In den Foren reden alle nur noch davon', 'Kleine Währung, große Augen: {c} wird gepumpt'], '-1': ['Die Ersten verkaufen: {c} stürzt ab', 'Der Hype um {c} ist vorbei, alle wollen gleichzeitig raus'] };
  function melde(s, c, dir, emit) { s.news = { c, dir, text: PUMP[dir][s.t % 2 ? 1 : 0].replace('{c}', COINS[c].name), in: 25, hit: 1 }; emit('news', s.news); }
  // Nachricht auslösen. o = { sh: Schock ja/nein, dir: Richtung, n: bestimmte Meldung }. Meldungen und ihre Wirkung: mod-news.js
  function makeNews(s, { sh, dir, n } = {}, emit = () => {}, rnd = E.zufall) {
    s.newsIn = 90 + rnd() * 150; const o = COINS.map((_, i) => i).filter(i => tradable(s, i)), any = o[Math.floor(rnd() * o.length)], old = s.x.news?.last || [];
    if (sh == null) sh = n ? SHOCK.includes(n) : rnd() < B.shockP; if (sh && !n && s.tip && s.tip.c == any) sh = false; // während einer Absprache der Großanleger gibt es dort keinen Schock, sonst wären Insider-Tipps weniger verlässlich
    if (!n) { const l = (sh ? SHOCK : NEWS).filter(n => (!dir || n[0] == dir) && topSite(s) >= (n[2]?.min || 0) && (!n[2]?.c || o.some(i => COINS[i].id == n[2].c))), neu = l.filter(n => !old.includes(n[1])), L = neu.length ? neu : l, W = n => n[2]?.w || 1; let r = rnd() * sum(L.map(W)); n = L.find(n => (r -= W(n)) < 0) || L[0]; }
    const q = n[2] || {}, c = q.c ? COINS.findIndex(x => x.id == q.c) : q.fx?.mine && !sh && tradable(s, s.coin) && rnd() < .35 ? s.coin : any, x = rnd(), k = q.k ?? 1; // was das Schürfen betrifft, trifft öfter die eigene Währung
    for (const i of q.all ? o : [c]) { const m = s.market[i]; if (k) m.p = clampP(m.p * Math.exp(n[0] * k * (sh ? COINS[i].tag * (B.shock[0] + B.shock[1] * rnd()) : COINS[i].tag * (x < .15 ? -.05 : x < .35 ? 0 : B.news[0] + B.news[1] * rnd())))); if (sh || q.v) m.v = Math.min(1.8, m.v + (q.v || .8)); }
    s.news = { c, dir: n[0], text: n[1].replace('{c}', COINS[c].name), in: sh ? 25 : 15, hit: 1, ...(sh && { shock: 1 }), ...(q.all && { all: 1 }) }; hook('news', s, s.news, n); emit('news', s.news); return s.news;
  }

  // Absprachen der Großanleger bewegen eine Währung nach Plan. Von allein laufende (lvl 0) sieht man vorher nicht. Mit lvl 1 bis 3 sind es gekaufte Insider-Infos der Kontakte (makeTip), die stimmen immer. s.tip = { c, dir, a Schritte bis zum Start, b bis zum Ziel, z Nachlauf, to Ziel, say genanntes Ziel, give Rückweg, lvl Stufe }
  function whale(s, d, rnd, emit) { // Rückgabe: { i Währung, r Bewegung in diesem Schritt, n Anteil Zufall }
    let t = s.tip; if (d.quiet) { if (!t?.lvl) s.tip = null; return null; } // eine bezahlte Info wartet, bis man wieder da ist
    s.tipIn -= 2; if (!t) {
      if (s.tipIn > 0) return null; makeTip(s, {}, emit, rnd); s.tipIn = B.whale * (.8 + .4 * rnd()); return null;
    }
    if (t.a > 0) { t.a--; return null; }
    if (t.b > 0) { const r = Math.log(t.to / s.market[t.c].p) / t.b; return { i: t.c, r, n: --t.b ? .6 : 0 }; }
    if (t.z-- > 0) return { i: t.c, r: t.give / 15, n: .6 }; s.tip = null; return null;
  }
  // Startet eine Absprache, auf Wunsch mit fester Währung c, Richtung dir, Stärke A (logarithmisch) und sichtbar ab Stufe lvl 1. Eine unsichtbare, die schon läuft, bricht dafür ab
  function makeTip(s, { c, dir, A, lvl = 0 }, emit = () => {}, rnd = E.zufall) {
    const o = COINS.map((_, i) => i).filter(i => tradable(s, i)); c = c ?? o[Math.floor(rnd() * o.length)]; dir = dir || (rnd() < .55 ? 1 : -1); A = A || (.2 + .3 * rnd()) * COINS[c].tag; const to = clampP(s.market[c].p * Math.exp(dir * A));
    s.tip = { c, dir, a: Math.round(25 + rnd() * 20), b: Math.round(25 + rnd() * 25), z: 15, to, say: to, give: -dir * A * (.4 + .5 * rnd()), lvl }; if (lvl) emit('insider', s.tip); return s.tip;
  }
  // Was der Insider-Tipp verrät, je Stufe genauer: { c, dir, title, text } oder null
  function tipInfo(s) {
    const t = s.tip; if (!t || !t.lvl || !(t.b > 0)) return null; const n = COINS[t.c].name, up = t.dir > 0, m = x => `${Math.floor(x * 2 / 60)}:${String(x * 2 % 60).padStart(2, '0')}`, eur = kurs(COINS[t.c].base * t.say), run = t.a <= 0;
    const text = t.lvl < 2 ? `${run ? 'Es geht los.' : 'Los geht es in etwa einer Minute.'} Wie weit es geht, weiß die Quelle nicht.`
      : t.lvl < 3 ? `${run ? 'Läuft gerade' : 'Start in ' + m(t.a)}, Ziel etwa ${eur}. Danach dreht der Kurs oft.`
      : up ? `${run ? 'Die Großen kaufen gerade' : `Die Großen kaufen in ${m(t.a)}`} und verkaufen in ${m(t.a + t.b)} bei ${eur}. Danach fällt der Kurs.` : `${run ? 'Die Großen verkaufen gerade' : `Die Großen verkaufen in ${m(t.a)}`} und kaufen in ${m(t.a + t.b)} bei ${eur} zurück. Danach steigt der Kurs.`;
    return { c: t.c, dir: t.dir, title: `Insider: ${n} ${up ? 'steigt' : 'fällt'}${run ? '' : ' gleich'}`, text };
  }
  // Kursverlauf aus der Zeit vor dem Spielstart, vom Kurs end[i] aus rückwärts über gut ein Jahr: { t: Alter in s, p: [je Währung Kurse dazu] }.
  // Derselbe Zufallsweg wie im Spiel, in gröberen Schritten. Alle Ansichten im Handel sind Ausschnitte daraus
  const GRID = [[10, 3600], [30, 86400], [300, 7 * 86400], [1800, 30 * 86400], [10800, 385 * 86400]];
  function past(s, end, rnd = E.zufall) {
    const own = Math.sqrt(1 - B.all ** 2), t = [0], M = COINS.map((c, i) => ({ p: [end[i]], l: Math.log(end[i]), v: 0, w: 0 })); let a = 0, kv = 0;
    for (const [dt, to] of GRID) while (a < to) { a += dt; t.push(a); const n = dt / 2, w = Math.sqrt(dt / 86400), all = gauss(rnd) * B.all; kv = wander(kv, B.hk, B.hs, n, 1.8, rnd);
      COINS.forEach((c, i) => { if (c.fix) return; const m = M[i], z = -c.up * B.drift * a / 86400 + s.market[i].g; m.v = wander(m.v, B.hk, B.hs, n, 1.8, rnd); const q = .85 * c.tag * w * wild(m.v, kv); m.l += q * (all + gauss(rnd) * own) + (rnd() < dt / 86400 * 1.5 ? (rnd() - .5) * .7 * c.tag : 0) - (m.l - z) * Math.min(1, dt / 2 / (c.shit ? B.pullS : B.pull));
        if (c.tag >= B.pumpMin) { const X = B.pumpX[c.shit ? 1 : 0]; if (m.w) { m.l -= m.u * Math.min(n, m.w); m.w = Math.max(0, m.w - n); } else if (rnd() < B.pump[c.shit ? 1 : 0] * n) { const T = B.pumpT[0] + (B.pumpT[1] - B.pumpT[0]) * rnd(); m.u = erwartet(X) / T; m.w = -T * Math.log(1 - rnd()); m.l -= Math.log(1 - X[0] - (X[1] - X[0]) * rnd()); } } // rückwärts: erst der Absturz, dann der Anstieg
        m.p.push(clampP(Math.exp(m.l))); }); }
    return { t, p: M.map(m => m.p) };
  }
  // Gesamter Verlauf seit dem echten Starttag: [[Zeitpunkt in ms, Kursfaktor], ...], frei erfunden mit Hochs etwa alle vier Jahre. Je Währung immer gleich, das Ende läuft auf den heutigen Kurs zu
  const PEAKS = [[2011.45, 1.6], [2013.92, 2], [2017.96, 2.1], [2021.6, 1.5], [2025, .6]];
  function history(s, i, now = Date.now()) {
    const c = COINS[i], t0 = Date.parse(c.born), n = 300, end = Math.log(s.market[i].p), r = []; let q = i * 7919 + 17, w = 0; const rnd = () => (q = (q * 48271) % 2147483647) / 2147483647, W = [];
    for (let j = 0; j <= n; j++) { W.push(w); w = w * .97 + (rnd() + rnd() + rnd() - 1.5) * .13 * (.7 + c.vol * .5); }
    const cyc = y => PEAKS.reduce((a, [p, h]) => a + h * (y < p ? Math.exp((y - p) / .4) : Math.exp((p - y) / .3)), 0) * (.55 + .3 * c.vol), year = t => 1970 + t / 31557600e3, c0 = cyc(year(t0)), c1 = cyc(year(now));
    for (let j = 0; j <= n; j++) { const f = j / n, t = t0 + (now - t0) * f; r.push([t, Math.exp(Math.log(c.p0) * (1 - f) ** 1.7 + cyc(year(t)) - c0 * (1 - f) - c1 * f + (W[j] - W[n] * f) * Math.min(1, j / 12) + end * Math.exp(-(1 - f) * 22))]); }
    return r;
  }
  // emit(name, daten): block {r,v} | gold | fault | fixed | news n | insider tipp (Text: tipInfo) | alarm {c,dir} | bot (siehe mod-bot.js) | auto {n,v}
  function tick(s, d, dt, emit = () => {}, rnd = E.zufall) {
    const f = boost(s, d); mine(s, d, d.sites * (1 - d.lent) * f * dt); s.eur = Math.max(0, s.eur - d.cost * dt); // Kosten laufen ohne Boost weiter, Schulden gibt es nicht
    s.play += dt; s.minEff = Math.min(s.minEff, d.eff); if (d.watt > 15e3 && d.autark >= 1) s.autark = 1;
    if (s.hold > 0) s.hold -= dt; else s.turbo = Math.max(0, s.turbo - dt / d.dur); if (s.ownH > 0) s.ownH -= dt; else s.own = Math.max(0, s.own - dt / B.handDur);
    s.combo = Math.max(0, s.combo - dt * 5); s.bull = Math.max(0, s.bull - dt); s.fever = Math.max(0, s.fever - dt);
    if (d.auto) { s._a = Math.min(50, (s._a || 0) + d.auto * dt); let n = 0, v = 0; while (s._a >= 1) { s._a--; n++; v += tap(s, d, rnd, true).v; } if (n) emit('auto', { n, v }); }
    if (d.used) s.block += dt / B.block * d.block * (s.turbo > .5 ? 1.5 : 1);
    let n = 0; while (s.block >= 1 && n++ < 20) { s.block--; const r = rollBlock(d, rnd); s.blocks++; if (r == 3) s.legs++; emit('block', { r, v: mine(s, d, Math.max(d.sites * f * B.blockSec, 3) * RAR[r].mult) }); }
    s._m = (s._m || 0) + dt; let m = 0; while (s._m >= 2 && m++ < 30) { s._m -= 2; market(s, d, rnd, emit); }
    if (s.fault > 0) { s.fault -= dt * d.fix; if (s.fault <= 0) { s.fault = 0; s.fixes++; emit('fixed', 0); } }
    else if (d.used > 2 && (s.faultIn -= dt / d.faultSlow * d.faultM) <= 0) { s.faultIn = 100 + rnd() * 100; s.fault = 25; emit('fault'); }
    if ((s.goldIn -= dt * d.gold) <= 0) { s.goldIn = 80 + rnd() * 80; emit('gold'); }
    hook('tick', s, d, dt, emit, rnd);
    if (s.autoBuy && s.staff[7] && (s._b = (s._b || 0) + dt) > 1) { s._b = 0; for (let i = CARDS.length - 1; i >= 0; i--) if (cardOpen(s, i) && d.slots > d.used && cardCost(s, d, i, PACK) < s.eur * .2) { buyCard(s, d, i, PACK); break; } }
  }
  function repair(s, d) { if (!(s.fault > 0)) return 0; s.fault = 0; s.fixes++; return cash(s, Math.max(d.gross * 20, 15)); }
  function gold(s, d, rnd = E.zufall, force) { // goldener Coin gefangen
    const x = force ?? Math.floor(rnd() * 3); s.golds++;
    if (x == 0) { s.bull = 25; return { x, name: 'Bullrun', text: 'Alles ×3 für 25 Sekunden' }; }
    if (x == 1) { s.fever = Math.max(s.fever, d.feverT * 1.5); s.turbo = 1; s.hold = 10; return { x, name: 'Goldfieber', text: 'Voller Mine-Button und Fieber' }; }
    const v = cash(s, Math.max(d.gross * 120, 60)); return { x, name: 'Airdrop', text: `+${fmt(v)} €`, v };
  }
  // Der Markt läuft rund um die Uhr: holt die verpassten Sekunden lückenlos nach, mit Kerzen, Orders, Stopps, Liquidationen und Finanzierung. Die letzte Stunde genau wie im Spiel in Schritten zu 2 s, davor in 2 Minuten, bei mehr als drei Tagen in 20 Minuten (je ein Vielfaches der Kerzen in mod-trade.js)
  let uhr = 0; const jetzt = () => uhr || Date.now();
  function nachholen(s, d, sec, now = Date.now()) {
    let n = Math.floor(Math.min(sec, 500 * 86400) / 2); const ev = [], emit = (k, x) => { if (k == 'trade') ev.push(x); }, x = s.x.trade || { n: 0 }, q = { ...d, bot: 0, alarm: 0, quiet: 1 }, T = s.tip?.lvl ? s.tip : null, way = T ? T.to / s.market[T.c].p : 1;
    const geh = k => { uhr = now - (n - k) * 2e3; market(s, q, E.zufall, emit, k); n -= k; }; for (const m of s.market) m.tr = 0;
    try { while (n > 1860 && x.n % 60) geh(1); while (n > 130e3 && x.n % 600) geh(60); while (n > 87e3) geh(600); while (n > 1860) geh(60); while (n > 0) geh(1); } finally { uhr = 0; }
    if (T) T.to = T.say = clampP(s.market[T.c].p * way); return ev;
  }
  // Abwesenheit: aus der Uhrzeit berechnet. Gibt {sec, t, capped, e} zurück und schreibt gut.
  function offline(s, now = Date.now()) {
    if (!isFinite(now)) now = Date.now(); s.fault = 0; const sec = Math.max(0, (now - s.t) / 1000) || 0, d = derive(s), t = Math.min(sec, d.offH * 3600); s.t = now; if (sec < 1) return { sec, t, capped: false, e: 0 };
    const G = trend(s), mk = s.market[s.coin], p0 = mk.p, Y = COINS[s.coin].fix ? mineRate(s, s.coin) : ertrag(s, s.coin) * G; mk.p = mk.a; let e = 0; // abwesend zählt für den Ertrag der mittlere Kurs
    const N = 40; for (let i = 0; i < N; i++) { const q = derive(s), g = (q.sites * Y * q.sell * q.off - (q.cost - q.botE) * Math.min(1, q.off)) * t / N; e += g > 0 ? cash(s, g) : 0; } // in Schritten, damit die Schwierigkeit mitwächst
    mk.p = p0; s.mk.t += t; const trades = nachholen(s, d, sec, now); ext.vergiss?.(s);
    hook('offline', s, d, sec); s.fault = 0; s.own = s.turbo = s.combo = s.fever = s.bull = 0; return { sec, t, capped: sec > t, e, trades };
  }
  const newAch = s => ACH.filter(a => !s.ach[a.id] && a.ok(s)).map(a => (s.ach[a.id] = 1, a));

  return { B, MAX, ext, zufall, inUse, cardMax, fmt, watt, clampP, trend, ertrag, avg, zones, zone, mood, mineRate, tradable, holds, volName, tipInfo, makeTip, makeNews, NEWS, SHOCK, SITES, CARDS, MILE, COOL, COINS, PLANTS, PLANT_MAX, plantMax, use, MODS, PLOTS, BUILD_LOC, BUILD_MAX, BUILDS, STAFF, STAFF_MAX, TRAIN_MAX, TRAIN_AT, UPS, PERKS, RAR, ACH, FORK_LOC,
    fresh, load, derive, topSite, turboMult, handMult, internRate, boost, flow, unit, tapVal, cash, mine, price, kurs, jetzt, nachholen, markt: market, schritt, holdVal, past, history, coinOpen, minable, setCoin, starte, buyRoom, buyCoin, sellCoin, tap, passt, umzugVerkauf, cardOpen, cardVisible, cardCost, room, maxBuy, swapPlan, netCost, buyCard, siteCards,
    open, upCost, buyUp, siteCost, siteBuyCost, saleValue, siteOpen, rentSite, buySite, coolCost, buyCool, plantOpen, plantCost, buyPlant, plantSave, buildOpen, buildCost, build, upgradeBuild, razeBuild, staffOpen, staffCost, hire, trainOpen, trainCost, trainStaff,
    genGain, forkNeed, forkOk, forkRun, fork, perkCost, perkCash, buyPerk, tick, repair, gold, offline, newAch };
})();
if (typeof module != 'undefined') module.exports = E;
