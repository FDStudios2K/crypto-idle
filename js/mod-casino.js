/* Casino (kein DOM): zwei Slots, Blackjack und Roulette, nur mit Spielgeld. Oberfläche: ui-casino.js, Bühne: casino3d.js, casino-slots.js, casino-tisch.js.
   Jedes Ergebnis steht schon beim Einsatz fest und wird hier ausgerechnet, die Bühne zeigt es nur. Offene Gewinne warten in x.off und kommen auch an, wenn das Spiel mittendrin zugeht.
   Kein Spiel zahlt im Mittel mehr aus, als man einsetzt (Prüfung: tools/casino/pruefung-regeln.js), sonst wäre das Casino ein Geldhahn. Die angezeigten Auszahlungsquoten in RTP stammen aus dieser Prüfung.
   Einsätze hängen an d.norm (Ertrag je Sekunde beim mittleren Kurs) und passen so in jede Spielphase.
   Zustand s.x.casino = { p: Treuepunkte (Einsatz in Sekunden Ertrag), l: höchste gefeierte Stufe, gr: Gratisdrehs, off: {g, v Gewinn, e Einsatz} | null, bj: laufende Blackjack-Runde | null, zahl: letzte Roulettezahlen, plus: Gewinn und Verlust in diesem Durchlauf, hoch: höchster Stand davon, st: Statistik, bet: letzter Einsatz je Spiel } */
const Casino = (() => {
  const Z = {
    loc: 2,                                              // ab diesem Standort
    sec: { gold: [.2, 20], bull: [.2, 20], bj: [.5, 240], ro: [.1, 60] },  // kleinster und größter Einsatz in Sekunden Ertrag (bj: Hauptwette, ro: ein Jeton)
    neben: .25,                                          // Nebenwetten beim Blackjack: höchstens dieser Anteil des Limits
    tisch: 240,                                          // Roulette: höchster Einsatz am ganzen Tisch in Sekunden
    max: 2500,                                           // höchster Gewinn einer Slotrunde, mal Einsatz
    vip: [0, 300, 1500, 6000, 20000, 60000], lim: [1, 1.2, 1.4, 1.6, 1.8, 2], gratis: [0, 5, 10, 15, 20, 30], gsec: 5, // Treuestufen: Punkte, Faktor auf die Limits, geschenkte Drehs und ihr Einsatz in Sekunden
  };
  const VIP = ['Gast', 'Bronze', 'Silber', 'Gold', 'Platin', 'Diamant'];
  const RTP = { gold: .959, bull: .967, bj: .995, ro: .973, pp: .948, tp: .959 };
  const base = d => Math.max(d.norm, .5), X = s => s.x.casino, num = (v, lo, hi, z = 0) => typeof v == 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : z;
  const sum = a => a.reduce((x, y) => x + y, 0), cents = v => Math.round(v * 100) / 100;
  const ziehe = (w, rnd) => { let r = rnd() * sum(w), i = 0; while (i < w.length - 1 && (r -= w[i]) >= 0) i++; return i; }; // Nummer nach Gewicht

  // ---------- Zufall ----------
  // Alle Ergebnisse kommen aus dem Sicherheits-Zufall des Geräts (crypto, vom System aus echtem Hardware-Rauschen gespeist), nicht aus Math.random. Jede Zahl hat 53 Bit, wird einmal benutzt und dann gelöscht.
  // Nichts im Casino darf von früheren Runden, Einsatz oder Kontostand abhängen. Tests geben einen eigenen rnd mit; ohne crypto (nur in Prüfwerkzeugen) gilt Math.random
  const topf = new Uint32Array(512), quelle = globalThis.crypto; let rest = 0;
  const zufall = () => { if (!quelle?.getRandomValues) return Math.random(); if (!rest) { quelle.getRandomValues(topf); rest = topf.length; } const a = topf[--rest], b = topf[--rest]; topf[rest] = topf[rest + 1] = 0; return ((a >>> 5) * 67108864 + (b >>> 6)) / 9007199254740992; };

  // ---------- Einsätze ----------
  const level = p => Z.vip.filter(v => p >= v).length - 1, stufe = s => level(X(s).p);
  // Runde Beträge 1, 2, 5, 10 … zwischen kleinstem und größtem Einsatz
  function bets(s, d, g) {
    const [a, b] = Z.sec[g], lo = Math.max(.1, a * base(d)), hi = Math.max(lo * 5, b * base(d) * Z.lim[stufe(s)]), r = [];
    for (let e = Math.floor(Math.log10(lo)); e < 16 && r.length < 24; e++) for (const m of [1, 2, 5]) { const v = m * 10 ** e; if (v >= lo * .99 && v <= hi * 1.01) r.push(+v.toPrecision(3)); }
    return r.length ? r : [+lo.toPrecision(1)];
  }
  const bet = (s, d, g) => { const l = bets(s, d, g), w = X(s).bet[g]; return w > 0 ? l.filter(v => v <= w * 1.001).pop() ?? l[0] : l[Math.floor(l.length * .45)]; }; // gemerkt wird der Betrag, damit sich der Einsatz nie von allein ändert
  const setBet = (s, d, g, n) => { const l = bets(s, d, g), i = l.indexOf(bet(s, d, g)); X(s).bet[g] = l[Math.min(l.length - 1, Math.max(0, i + n))]; };

  // ---------- Geld ----------
  function setze(s, d, e) { const x = X(s); s.eur -= e; x.p = Math.min(1e12, x.p + e / base(d)); x.st.n++; x.st.set = Math.min(E.MAX, x.st.set + e); }
  // Nur was über den bisherigen Höchststand hinausgeht, zählt als verdient. Sonst ließen sich mit Hin- und Herspielen Genesis-Coins erspielen
  function zahle(s, v, e, g) {
    const x = X(s); s.eur = Math.min(E.MAX, s.eur + v); x.plus += v - e; const w = x.plus - x.hoch; if (w > 0) { x.hoch = x.plus; for (const k of ['free', 'run', 'life']) s[k] = Math.min(E.MAX, s[k] + w); }
    x.st.win = Math.min(E.MAX, x.st.win + v); if (e > 0 && v / e > x.st.top) x.st.top = v / e; if (v - e > x.st.best) x.st.best = v - e; return v;
  }
  function kasse(s) { const x = X(s), o = x.off; if (!o) return null; x.off = null; zahle(s, o.v, o.e, o.g); return o; } // offenen Gewinn auszahlen

  // ================= Slot „Goldader“: 5 Walzen, 3 Reihen, 20 Linien =================
  // Nummern wie auf dem Bilderbogen: 0 Wild, 1 Dynamit (Freispiele), 2 Goldmünze, 3 Bergmann, 4 Lore, 5 Grafikkarte, 6 Laterne, 7 Krone, 8 Rubin, 9 Smaragd, 10 Saphir, 11 Amethyst
  const G = {
    lines: [[1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2], [1, 0, 0, 0, 1], [1, 2, 2, 2, 1], [0, 0, 1, 2, 2], [2, 2, 1, 0, 0], [1, 2, 1, 0, 1], [1, 0, 1, 2, 1], [0, 1, 1, 1, 0], [2, 1, 1, 1, 2], [0, 1, 0, 1, 0], [2, 1, 2, 1, 2], [1, 1, 0, 1, 1], [1, 1, 2, 1, 1], [0, 0, 2, 0, 0], [2, 2, 0, 2, 2], [0, 2, 2, 2, 0]],
    pay: { 0: [3, 12, 60], 7: [2, 8, 40], 3: [1.5, 6, 25], 4: [1.2, 5, 18], 5: [1, 4, 14], 6: [1, 3, 10], 8: [.7, 2, 6], 9: [.6, 1.6, 5], 10: [.4, 1.3, 4], 11: [.4, 1.2, 4] }, // 3, 4, 5 gleiche, mal Einsatz
    //       W   D   M   Berg Lore GPU Lat Kro Rub Sma Sap Ame
    w: [[0, 4.6, 16.6, 5, 6, 8, 9, 4, 13, 14, 15, 16], [10, 4.6, 16.6, 5, 6, 8, 9, 4, 13, 14, 15, 16], [11, 4.6, 16.6, 5, 6, 8, 9, 4, 13, 14, 15, 16], [11, 4.6, 16.6, 5, 6, 8, 9, 4, 13, 14, 15, 16], [10, 4.6, 16.6, 5, 6, 8, 9, 4, 13, 14, 15, 16]],
    fw: [0, 0, 9, 2.4, 6, 8, 9, 4, 13, 14, 15, 16],        // Freispiele: viele Münzen, der Bergmann sammelt sie ein
    frei: { 3: 10, 4: 12, 5: 15 }, mult: [1, 2, 3, 5],     // Freispiele je Dynamit; jeder vierte Bergmann bringt zehn weitere Drehs und den nächsten Faktor
    val: [[.5, 30], [1, 34], [2, 20], [3, 9], [5, 5], [10, 1.6], [25, .3]], // Werte der Münzen, mal Einsatz, mit Gewicht
    jack: { mini: 10, minor: 25, major: 100, grand: 1000 }, jw: { mini: 5, minor: 2, major: .35 }, // Jackpots in der Tresorrunde, Grand nur bei vollem Feld
    halt: 6, hp: .065,                                      // ab so vielen Münzen Tresorrunde; Chance je leerem Feld und Dreh
    kauf: 43,                                               // Freispiele kaufen, mal Einsatz
  };
  const wert = rnd => G.val[ziehe(G.val.map(v => v[1]), rnd)][0];
  function goldFeld(w, rnd) { // Feld als 5 Spalten zu 3 Symbolen, höchstens ein Dynamit je Walze
    return Array.from({ length: 5 }, (_, c) => { const g = w.length == 5 ? w[c] : w, col = []; for (let r = 0; r < 3; r++) { let v = r && col[r - 1] > 2 && rnd() < .35 ? col[r - 1] : ziehe(g, rnd); while (v == 1 && col.includes(1)) v = ziehe(g, rnd); col.push(v); } return col; });
  }
  function goldLinien(f) {
    const r = []; G.lines.forEach((l, i) => {
      let s = 0, n = 0; for (let c = 0; c < 5; c++) { const v = f[c][l[c]]; if (v == 1 || v == 2) break; if (v && s && v != s) break; if (v) s = v; n++; }
      let wn = 0; while (wn < 5 && f[wn][l[wn]] == 0) wn++; const a = n > 2 ? G.pay[s][n - 3] : 0, b = wn > 2 ? G.pay[0][wn - 3] : 0; if (a || b) r.push(a >= b ? { i, s, n, w: a } : { i, s: 0, n: wn, w: b });
    }); return r;
  }
  const goldWerte = (f, rnd) => f.map(c => c.map(v => v == 2 ? wert(rnd) : 0));
  /* Ganze Runde. force: 'frei', 'halt' erzwingen (Kauf, Sandbox). Rückgabe { g, w Gewinn mal Einsatz, f Feld, m Münzwerte, l Linien, frei, halt }
     frei = { n, w, d: [{ f, m, l, sam: gesammelt, x: Faktor, w, plus: neue Drehs }] }, halt = { start: [[Spalte, Reihe, Wert]], d: [[[Spalte, Reihe, Wert, Jackpot]] je Dreh], grand, w } */
  function gold(rnd = zufall, force) {
    let f = goldFeld(G.w, rnd), t = 0;
    if (force == 'frei') while (sum(f.map(c => c.includes(1) ? 1 : 0)) < 3) f = goldFeld(G.w, rnd); else if (force == 'halt') while (f.flat().filter(v => v == 2).length < G.halt && t++ < 1e5) f = goldFeld(G.w.map(w => w.map((v, i) => i == 2 ? v * 5 : v)), rnd);
    const m = goldWerte(f, rnd), l = goldLinien(f), o = { g: 'gold', f, m, l, w: sum(l.map(q => q.w)) }, sc = f.flat().filter(v => v == 1).length, mz = f.flat().filter(v => v == 2).length;
    if (mz >= G.halt) { o.halt = goldHalt(f, m, rnd); o.w += o.halt.w; } if (sc > 2) { o.frei = goldFrei(G.frei[Math.min(5, sc)], rnd); o.frei.sc = sc; o.w += o.frei.w; }
    return deckel(o);
  }
  function goldFrei(n, rnd) {
    const r = { n, w: 0, d: [] }; let left = n, berg = 0;
    while (left-- > 0 && r.d.length < 120) { const f = goldFeld(G.fw, rnd), m = goldWerte(f, rnd), l = goldLinien(f), k = f.flat().filter(v => v == 3).length, x = G.mult[Math.min(3, Math.floor(berg / 4))], sam = k ? sum(m.flat()) * k * x : 0, q = { f, m, l, sam, x, k, w: sum(l.map(q => q.w)) + sam };
      const alt = Math.min(3, Math.floor(berg / 4)); berg += k; const neu = Math.min(3, Math.floor(berg / 4)); if (neu > alt) { q.plus = 10 * (neu - alt); left += q.plus; } q.berg = berg; r.d.push(q); r.w += q.w; }
    return r;
  }
  function goldHalt(f, m, rnd) {
    const v = f.map((c, i) => c.map((q, j) => q == 2 ? m[i][j] : 0)), r = { start: [], d: [], w: 0 }; v.forEach((c, i) => c.forEach((q, j) => q && r.start.push([i, j, q]))); let left = 3, voll = r.start.length; const pot = Object.keys(G.jw), pw = [100, ...pot.map(k => G.jw[k])];
    while (left > 0 && voll < 15) { const neu = []; v.forEach((c, i) => c.forEach((q, j) => { if (!q && rnd() < G.hp) { const p = ziehe(pw, rnd), k = p ? pot[p - 1] : 0, w = k ? G.jack[k] : wert(rnd); c[j] = w; neu.push(k ? [i, j, w, k] : [i, j, w]); } })); voll += neu.length; left = neu.length ? 3 : left - 1; r.d.push(neu); }
    r.w = sum(v.flat()); if (voll == 15) { r.grand = 1; r.w += G.jack.grand; } return r;
  }

  // ================= Slot „Bullrun“: 5 Walzen, 3 Reihen, 243 Gewinnwege, Gewinner platzen und neue rutschen nach =================
  // 0 Bulle (Freispiele), 1 Rakete, 2 Sportwagen, 3 Uhr, 4 Champagner, 5 Stern, 6 Blitz, 7 Klee, 8 Mond, 9 Flamme, 10 kleine Kugel, 11 große Kugel (Faktor)
  const B = {
    pay: { 2: [1, 4, 15], 1: [.8, 2.5, 10], 3: [.6, 2, 7], 4: [.5, 1.5, 5], 5: [.3, .8, 2.5], 6: [.25, .7, 2], 7: [.2, .5, 1.5], 8: [.15, .4, 1.2], 9: [.1, .3, 1] }, // 3, 4, 5 Walzen von links, je Gewinnweg, mal Einsatz
    sc: { 3: 2, 4: 10, 5: 100 }, frei: 10, plus: 5,       // Bullen: Gewinn mal Einsatz; Freispiele; ab zwei Bullen in den Freispielen fünf dazu
    //  Bul Rak Aut Uhr Cha Ste Bli Kle Mon Fla Kug Kug
    w: [4.1, 9, 7, 11, 12, 15, 17, 19, 21, 23, 2, .12], fw: [2.4, 9, 7, 11, 12, 15, 17, 19, 21, 23, 7, .6],
    ku: [[2, 40], [3, 26], [4, 14], [5, 12], [6, 7], [8, 5], [10, 4], [12, 2], [15, 1.4]], kg: [[25, 60], [50, 26], [100, 10], [250, 3], [500, 1]],
    kauf: 40,
  };
  const kugel = (v, rnd) => { const l = v == 11 ? B.kg : B.ku; return l[ziehe(l.map(q => q[1]), rnd)][0]; };
  // Gewinne eines Felds: jedes Symbol, das von links auf mindestens drei Walzen nebeneinander liegt; Wege = Anzahlen miteinander malgenommen
  function bullWege(f) {
    const r = []; for (let s = 1; s < 10; s++) { let n = 0, wege = 1; const z = []; while (n < 5) { const t = f[n].map((v, j) => v == s ? j : -1).filter(j => j >= 0); if (!t.length) break; wege *= t.length; t.forEach(j => z.push([n, j])); n++; } if (n > 2) r.push({ s, n, wege, w: B.pay[s][n - 3] * wege, z }); } return r;
  }
  // Ein Dreh samt aller Nachrutscher: { f Startfeld, m Faktoren, s: [{ l: [{ s Symbol, n Walzen, wege, w, z: [[Spalte, Reihe]] }], neu: [je Spalte die nachfallenden Symbole von oben], nm: [Faktoren dazu] }], x Summe der Faktoren, r Gewinn ohne Faktor, w Gewinn, sc Bullen }
  function bullDreh(w, rnd, start, gesamt) {
    const symb = col => { let v = ziehe(w, rnd); while (v == 0 && col.includes(0)) v = ziehe(w, rnd); return v; }, neuS = () => { const c = []; for (let r = 0; r < 3; r++) c.push(symb(c)); return c; };
    const f = start || Array.from({ length: 5 }, neuS), m = f.map(c => c.map(v => v > 9 ? kugel(v, rnd) : 0)), q = { f: f.map(c => c.slice()), m: m.map(c => c.slice()), s: [], r: 0 }; let guard = 0;
    while (guard++ < 40) {
      const l = bullWege(f); if (!l.length) break;
      const weg = f.map(() => new Set()), neu = [], nm = []; l.forEach(g => g.z.forEach(([i, j]) => weg[i].add(j))); f.forEach((c, i) => { const keep = c.map((v, j) => [v, m[i][j]]).filter((_, j) => !weg[i].has(j)), a = [], am = []; while (keep.length + a.length < 3) { const v = symb([...keep.map(q => q[0]), ...a]); a.push(v); am.push(v > 9 ? kugel(v, rnd) : 0); } f[i] = [...a, ...keep.map(q => q[0])]; m[i] = [...am, ...keep.map(q => q[1])]; neu.push(a); nm.push(am); });
      q.s.push({ l, neu, nm }); q.r += sum(l.map(q => q.w));
    }
    q.x = sum(m.flat()); q.sc = f.flat().filter(v => v == 0).length; q.w = q.r * (q.x && q.r ? gesamt == null ? q.x : gesamt + q.x : 1); return q;
  }
  function bull(rnd = zufall, force) {
    let st = null; if (force == 'frei') { const w = B.w.slice(); w[0] = 40; do st = Array.from({ length: 5 }, () => { const c = []; for (let r = 0; r < 3; r++) { let v = ziehe(w, rnd); while (v == 0 && c.includes(0) || v > 9) v = ziehe(w, rnd); c.push(v); } return c; }); while (st.flat().filter(v => v == 0).length != 3 || bullWege(st).length); }
    const q = bullDreh(B.w, rnd, st), o = { g: 'bull', ...q }; if (q.sc > 2) { o.scw = B.sc[Math.min(5, q.sc)]; o.w += o.scw; const r = o.frei = { n: B.frei, w: 0, d: [] }; let left = B.frei, ges = 0; while (left-- > 0 && r.d.length < 80) { const k = bullDreh(B.fw, rnd, null, ges); if (k.r && k.x) ges += k.x; k.ges = ges; if (k.sc > 1) { k.plus = B.plus; left += B.plus; } r.d.push(k); r.w += k.w; } o.w += r.w; }
    return deckel(o);
  }
  const deckel = o => { o.w = Math.round(o.w * 1e4) / 1e4; if (o.w > Z.max) { o.w = Z.max; o.voll = 1; } return o; };
  const SLOT = { gold, bull }, KAUF = { gold: G.kauf, bull: B.kauf };
  // Drehen: kauf = Freispiele kaufen, gratis = geschenkter Dreh. Rückgabe Runde mit e (Einsatz) oder null
  function spin(s, d, g, o = {}, rnd = zufall) {
    const x = X(s); if (!SLOT[g]) return null; kasse(s); const frei = o.gratis && x.gr > 0, e = frei ? +(Z.gsec * base(d)).toPrecision(2) : bet(s, d, g), k = frei ? 0 : e * (o.kauf ? KAUF[g] : 1); if (s.eur < k) return null;
    if (frei) x.gr--; else setze(s, d, k); const ab = { gross: 30, riesig: 160 }[o.force]; let r = SLOT[g](rnd, o.kauf ? 'frei' : o.force), n = 0; if (ab) while (n++ < 3e5 && (r.w < ab || r.frei || r.halt)) { const q = SLOT[g](rnd); if (q.w > r.w && !q.frei && !q.halt) r = q; } r.e = e; r.k = k; x.off = { g, v: r.w * e, e: k }; const S = x.st; if (r.frei) S.frei++; if (r.halt) S.tresor++; if (r.halt?.grand) S.grand++; if (r.w > S.mal) S.mal = r.w; return r;
  }

  // ================= Blackjack =================
  // 6 Decks, jede Runde frisch gemischt. Der Dealer zieht bis 16 und steht auf jeder 17. Blackjack zahlt 3:2, Versicherung 2:1. Verdoppeln mit zwei Karten, auch nach dem Teilen, bis zu vier Hände, Asse bekommen je eine Karte
  // Karte k = 0 bis 311, k % 52: Farbe (0 Pik, 1 Herz, 2 Karo, 3 Kreuz) mal 13 plus Wert (0 Ass bis 12 König)
  const farbe = k => Math.floor(k % 52 / 13), rang = k => k % 13, punkte = k => rang(k) == 0 ? 11 : Math.min(10, rang(k) + 1), rot = k => farbe(k) == 1 || farbe(k) == 2;
  const zahl = c => { let t = 0, a = 0; for (const k of c) { t += punkte(k); if (rang(k) == 0) a++; } while (t > 21 && a) { t -= 10; a--; } return { t, soft: a > 0 }; }, isBJ = c => c.length == 2 && zahl(c).t == 21;
  const PP = { gemischt: 6, farbig: 12, perfekt: 25 }, TP = { flush: 5, strasse: 10, drilling: 30, strflush: 40, suited: 100 };
  const PPN = { gemischt: 'Gemischtes Paar', farbig: 'Farbiges Paar', perfekt: 'Perfektes Paar' }, TPN = { flush: 'Flush', strasse: 'Straße', drilling: 'Drilling', strflush: 'Straight Flush', suited: 'Drilling in einer Farbe' };
  const paar = (a, b) => rang(a) != rang(b) ? '' : farbe(a) == farbe(b) ? 'perfekt' : rot(a) == rot(b) ? 'farbig' : 'gemischt';
  function drei(a, b, c) { // 21+3: die eigenen zwei Karten und die offene des Dealers
    const r = [a, b, c].map(rang).sort((x, y) => x - y), fl = farbe(a) == farbe(b) && farbe(b) == farbe(c), dr = r[0] == r[2], st = r[0] + 1 == r[1] && r[1] + 1 == r[2] || r[0] == 0 && r[1] == 11 && r[2] == 12; return dr && fl ? 'suited' : st && fl ? 'strflush' : dr ? 'drilling' : st ? 'strasse' : fl ? 'flush' : '';
  }
  const zieh = (y, rnd) => { let k; do k = Math.floor(rnd() * 312); while (y.u.includes(k)); y.u.push(k); return k; };
  // Runde beginnen: e Hauptwette, pp Perfect Pairs, tp 21+3. Rückgabe Runde oder null
  function deal(s, d, e, pp = 0, tp = 0, rnd = zufall, fest) {
    const x = X(s), k = e + pp + tp; if (x.bj && x.bj.ph != 'ende' || !(e > 0) || s.eur < k) return null; kasse(s); setze(s, d, k); const y = x.bj = { e, pp, tp, u: [], d: [], h: [], a: 0, ins: 0, ph: 'spiel', set: k, win: 0 }, z = () => fest?.length ? (y.u.push(fest[0]), fest.shift()) : zieh(y, rnd);
    const a = z(), up = z(), b = z(), hole = z(); y.h = [{ c: [a, b], e }]; y.d = [up, hole]; y.s = { pp: pp ? paar(a, b) : '', tp: tp ? drei(a, b, up) : '' }; y.sw = (y.s.pp ? pp * (PP[y.s.pp] + 1) : 0) + (y.s.tp ? tp * (TP[y.s.tp] + 1) : 0);
    if (rang(up) == 0) y.ph = 'vers'; else schau(s, y); return y;
  }
  function schau(s, y) { if (isBJ(y.d) || isBJ(y.h[0].c)) ende(s, y); else y.ph = 'spiel'; } // Dealer sieht nach
  function versichern(s, d, ja) { const y = X(s).bj; if (y?.ph != 'vers') return null; const v = y.e / 2; if (ja) { if (s.eur < v) return null; setze(s, d, v); y.ins = v; y.set += v; } schau(s, y); return y; }
  // Was geht gerade? Liste aus 'karte', 'halten', 'doppelt', 'teilen'
  function kann(s) { const y = X(s).bj, h = y?.h[y.a]; if (y?.ph != 'spiel' || !h) return []; const r = ['karte', 'halten'], zwei = h.c.length == 2; if (zwei && !h.as) r.push('doppelt'); if (zwei && y.h.length < 4 && !h.as && punkte(h.c[0]) == punkte(h.c[1])) r.push('teilen'); return r; }
  function zug(s, d, was, rnd = zufall) {
    const y = X(s).bj; if (!kann(s).includes(was)) return null; const h = y.h[y.a];
    if (was == 'doppelt' || was == 'teilen') { if (s.eur < y.e) return null; setze(s, d, y.e); y.set += y.e; }
    if (was == 'karte') { h.c.push(zieh(y, rnd)); if (zahl(h.c).t >= 21) h.zu = 1; } else if (was == 'halten') h.zu = 1; else if (was == 'doppelt') { h.e += y.e; h.dp = 1; h.c.push(zieh(y, rnd)); h.zu = 1; }
    else { const as = rang(h.c[0]) == 0, b = { c: [h.c.pop()], e: y.e, sp: 1 }; h.sp = 1; h.c.push(zieh(y, rnd)); b.c.push(zieh(y, rnd)); y.h.splice(y.a + 1, 0, b); for (const q of [h, b]) { if (as) q.as = q.zu = 1; if (zahl(q.c).t == 21) q.zu = 1; } }
    while (y.a < y.h.length && y.h[y.a].zu) y.a++; if (y.a >= y.h.length) { if (y.h.some(q => zahl(q.c).t < 22)) while (zahl(y.d).t < 17) y.d.push(zieh(y, rnd)); ende(s, y); } return y;
  }
  function ende(s, y) { // abrechnen; das Geld liegt in x.off, bis die Karten auf dem Tisch liegen
    const D = zahl(y.d).t, db = isBJ(y.d); y.ph = 'ende'; let v = y.sw + (y.ins && db ? y.ins * 3 : 0);
    for (const h of y.h) { const t = zahl(h.c).t, bj = isBJ(h.c) && !h.sp; h.r = t > 21 ? 'zuviel' : db ? bj ? 'gleich' : 'weg' : bj ? 'bj' : D > 21 || t > D ? 'gut' : t == D ? 'gleich' : 'weg'; h.w = { bj: h.e * 2.5, gut: h.e * 2, gleich: h.e }[h.r] || 0; v += h.w; if (h.r == 'bj') X(s).st.bj++; }
    y.win = cents(v); X(s).off = { g: 'bj', v: y.win, e: y.set };
  }

  // ================= Roulette (europäisch, eine Null) =================
  const RAD = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26], ROT = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
  const AUSSEN = { rot: n => ROT.has(n), schwarz: n => n > 0 && !ROT.has(n), gerade: n => n > 0 && n % 2 == 0, ungerade: n => n % 2 == 1, tief: n => n > 0 && n < 19, hoch: n => n > 18, d1: n => n > 0 && n < 13, d2: n => n > 12 && n < 25, d3: n => n > 24, k1: n => n % 3 == 1, k2: n => n % 3 == 2, k3: n => n > 0 && n % 3 == 0 };
  // Feld als Text: 'rot', 'd2' … oder Zahlen 'n17', 'n17,20', 'n16,17,19,20' …. Rückgabe die Zahlen darin
  const felder = {}; const feld = k => felder[k] || (felder[k] = AUSSEN[k] ? Array.from({ length: 37 }, (_, n) => n).filter(AUSSEN[k]) : /^n\d+(,\d+)*$/.test(k) ? k.slice(1).split(',').map(Number).filter(n => n < 37) : []);
  const quote = k => { const n = feld(k).length; return n ? 36 / n - 1 : 0; }, grenze = (s, d, k) => { const m = Z.tisch * base(d) * Z.lim[stufe(s)]; return AUSSEN[k] ? m : m * Math.min(1, 6 / (quote(k) + 1)); }; // auf einzelne Zahlen darf man weniger setzen, wie an echten Tischen
  // Drehen mit den Einsätzen w = { Feld: Betrag }. Rückgabe { n Zahl, v Auszahlung, e Einsatz, l: [gewonnene Felder] }
  function dreh(s, d, w, rnd = zufall, fest) {
    const l = Object.entries(w).filter(([k, v]) => v > 0 && feld(k).length), e = sum(l.map(q => q[1])); if (!l.length || s.eur < e || e > Z.tisch * base(d) * Z.lim[stufe(s)] * 1.001) return null; const x = X(s); kasse(s); setze(s, d, e);
    const n = fest ?? Math.floor(rnd() * 37), g = l.filter(([k]) => feld(k).includes(n)), v = sum(g.map(([k, q]) => q * (quote(k) + 1))); x.off = { g: 'ro', v: cents(v), e }; x.zahl = [n, ...x.zahl].slice(0, 20); if (g.some(([k]) => feld(k).length == 1)) x.st.plein++; return { n, v: cents(v), e, l: g.map(q => q[0]) };
  }

  // ---------- Spielstand ----------
  const fresh = () => ({ p: 0, l: 0, gr: 0, off: null, bj: null, zahl: [], plus: 0, hoch: 0, bet: {}, neu: 0, st: { n: 0, set: 0, win: 0, top: 0, best: 0, mal: 0, frei: 0, tresor: 0, grand: 0, bj: 0, plein: 0 } });
  function load(o) {
    const f = fresh(), big = v => num(v, 0, E.MAX); f.p = num(o.p, 0, 1e12); f.l = Math.floor(num(o.l, 0, VIP.length - 1)); f.gr = Math.floor(num(o.gr, 0, 500)); f.neu = num(o.neu, 0, 1); f.plus = num(o.plus, -E.MAX, E.MAX); f.hoch = num(o.hoch, 0, E.MAX); for (const k in f.st) f.st[k] = big(o.st?.[k]);
    for (const k in Z.sec) if (o.bet?.[k] > 0) f.bet[k] = big(o.bet[k]); if (Array.isArray(o.zahl)) f.zahl = o.zahl.filter(n => n >= 0 && n < 37).slice(0, 20); if (o.off && o.off.v >= 0) f.off = { g: String(o.off.g), v: big(o.off.v), e: big(o.off.e) };
    const y = o.bj, K = a => Array.isArray(a) && a.length && a.every(k => Number.isInteger(k) && k >= 0 && k < 312); if (y && (y.ph == 'spiel' || y.ph == 'vers') && K(y.d) && K(y.u) && Array.isArray(y.h) && y.h.length && y.h.every(h => K(h.c)) && y.h[y.a]) f.bj = y; return f;
  }
  const isOpen = s => s.maxLoc >= Z.loc;
  // Neue Treuestufe: Geschenk abholen. Rückgabe Stufe oder 0
  function aufstieg(s) { const x = X(s), l = stufe(s); if (l <= x.l) return 0; while (x.l < l) x.gr += Z.gratis[++x.l]; return l; }

  // Nur zwei Erfolge, jeder bringt für immer 2 % Ertrag und verschiebt so das Spieltempo
  [['cas1', 'Glückspilz', 'Eine Slotrunde mit mindestens dem 100-Fachen gewonnen', x => x.st.mal >= 100], ['cas3', 'Alles auf eine Zahl', 'Beim Roulette eine einzelne Zahl getroffen', x => x.st.plein >= 1]].forEach(([id, name, text, ok]) => E.ACH.push({ id, name, text, ok: s => !!X(s) && ok(X(s)) }));

  return E.use({
    id: 'casino', zufall, Z, VIP, RTP, G, B, SLOT, KAUF, PP, TP, PPN, TPN, RAD, ROT, fresh, load, isOpen, bets, bet, setBet, base, level, stufe, kasse, spin, gold, bull, deal, versichern, kann, zug, zahl, isBJ, farbe, rang, punkte, rot, paar, drei, dreh, feld, quote, grenze, aufstieg, state: X,
    revalue(x, n) { for (const k of ['plus', 'hoch']) x[k] = n(x[k]); for (const k in x.bet) x.bet[k] = n(x.bet[k]); if (x.off) for (const k of ['v', 'e']) x.off[k] = n(x.off[k]); x.bj = null; },
    fork(a) { const f = fresh(); if (a) { Object.assign(f, { p: a.p, l: a.l, gr: a.gr, st: { ...a.st }, zahl: a.zahl.slice(), neu: a.neu }); } return f; }, // Treuestufe bleibt, das Geld nicht
  });
})();
if (typeof globalThis != 'undefined') globalThis.Casino = Casino;
