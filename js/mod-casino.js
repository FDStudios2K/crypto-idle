/* Casino (kein DOM): fünf Slots, Blackjack und Roulette, nur mit Spielgeld. Oberfläche: ui-casino.js, Bühne: casino3d.js, casino-slots.js, casino-slots-neu.js, casino-tisch.js.
   Jedes Ergebnis steht schon beim Einsatz fest und wird hier ausgerechnet, die Bühne zeigt es nur. Offene Gewinne warten in x.off und kommen auch an, wenn das Spiel mittendrin zugeht.
   Ausgelost wird mit E.zufall (engine.js). Nichts darf von früheren Runden, Einsatz oder Kontostand abhängen.
   Kein Spiel zahlt im Mittel mehr aus, als man einsetzt (Prüfung: tools/casino/pruefung-regeln.js), sonst wäre das Casino ein Geldhahn. Die angezeigten Auszahlungsquoten in RTP stammen aus dieser Prüfung.
   Einsätze wachsen mit: Maß ist base, der Ertrag je Sekunde beim mittleren Kurs oder, sobald das mehr ist, ein fester Teil von allem, was in diesem Durchlauf verdient wurde (s.run).
   Der Ertrag allein reicht nicht: Er sinkt spät durch die Schwierigkeit, während das Vermögen durch Blöcke und Handel weiterwächst (Kasse dann das Millionenfache von d.norm).
   Gewinne zählen nicht als verdient (weder Genesis noch base), sonst könnte man vor dem Neustart die ganze Kasse verspielen und im Schnitt trotzdem Genesis-Coins gewinnen.
   Zustand s.x.casino = { p: Treuepunkte (Einsatz in Sekunden base), l: höchste gefeierte Stufe, gr: Gratisdrehs zusammen, gl: Gratisdrehs je Treuestufe, off: {g, v Gewinn, e Einsatz} | null, ri: Risiko, siehe unten, bj: laufende Blackjack-Runde | null, zahl: letzte Roulettezahlen, plus: Gewinn und Verlust in diesem Durchlauf, st: Statistik, bet: letzter Einsatz je Spiel } */
const Casino = (() => {
  const Z = {
    loc: 2,                                              // ab diesem Standort
    sec: { gold: [.2, 100], bull: [.2, 100], buch: [.2, 100], falke: [.2, 100], mond: [.2, 100], bj: [.5, 1200], ro: [.1, 300] },  // kleinster und größter Einsatz in Sekunden base (bj: Hauptwette, ro: ein Jeton)
    teil: 20000,                                         // base ist mindestens s.run durch diese Zahl: größter Sloteinsatz 0,5 % von allem Verdienten, Blackjack und Roulettetisch 6 %, mit Treuestufe bis zum Doppelten
    neben: .25,                                          // Nebenwetten beim Blackjack: höchstens dieser Anteil des Limits
    tisch: 1200,                                         // Roulette: höchster Einsatz am ganzen Tisch in Sekunden
    platz: 3, teilen: 4, bj: 1.5,                            // Blackjack: Plätze in einer Runde, so oft lässt sich je Platz teilen, Gewinn bei Blackjack mal Einsatz
    risiko: 5,                                           // so oft hintereinander lässt sich ein Gewinn verdoppeln
    max: 2500,                                           // höchster Gewinn einer Slotrunde, mal Einsatz
    pkt: 20, pktTisch: 240,                              // so viele Treuepunkte bringt ein Einsatz höchstens (beim Kauf von Freispielen je Dreh gerechnet)
    vip: [0, 300, 1500, 6000, 20000, 60000], lim: [1, 1.2, 1.4, 1.6, 1.8, 2], gratis: [0, 5, 10, 15, 20, 30], gsec: [0, 5, 10, 20, 40, 80], // Treuestufen: Punkte, Faktor auf die Limits, geschenkte Drehs und ihr Einsatz in Sekunden. Der Einsatz hängt fest an der Stufe, die sie geschenkt hat, wählbar ist er nur bei bezahlten Drehs
  };
  const VIP = ['Gast', 'Bronze', 'Silber', 'Gold', 'Platin', 'Diamant'];
  const RTP = { gold: .96, bull: .96, buch: .96, falke: .96, mond: .96, bj: .998, ro: .986, zahl: .973, pp: .939, tp: .954 }; // ro: einfache Chancen, zahl: alles andere am Roulettetisch
  const base = (s, d) => Math.max(d.norm, .5, s.run / Z.teil), X = s => s.x.casino, num = (v, lo, hi, z = 0) => typeof v == 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : z;
  const sum = a => a.reduce((x, y) => x + y, 0), cents = v => Math.round(v * 100) / 100;
  const ziehe = (w, rnd) => { let r = rnd() * sum(w), i = 0; while (i < w.length - 1 && (r -= w[i]) >= 0) i++; return i; }; // Nummer nach Gewicht

  // ---------- Einsätze ----------
  const level = p => Z.vip.filter(v => p >= v).length - 1, stufe = s => level(X(s).p);
  // Runde Beträge 1, 2, 5, 10 … zwischen kleinstem und größtem Einsatz
  function bets(s, d, g) {
    const [a, b] = Z.sec[g], B = base(s, d), hi = Math.max(.5, a * B * 5, b * B * Z.lim[stufe(s)]), lo = Math.max(.1, hi / 1e7, Math.min(a * B, X(s).bet[g] || a * B)), r = []; // ein gemerkter kleiner Einsatz bleibt wählbar
    for (let e = Math.floor(Math.log10(lo)); e < 16; e++) for (const m of [1, 2, 5]) { const v = m * 10 ** e; if (v >= lo * .99 && v <= hi * 1.01) r.push(+v.toPrecision(3)); }
    return r.length ? r : [+lo.toPrecision(1)];
  }
  const bet = (s, d, g) => { const l = bets(s, d, g), w = X(s).bet[g]; return w > 0 ? l.filter(v => v <= w * 1.001).pop() ?? l[0] : l[Math.floor(l.length * .45)]; }; // gemerkt wird der Betrag, damit sich der Einsatz nie von allein ändert
  const setBet = (s, d, g, n) => { const l = bets(s, d, g), i = l.indexOf(bet(s, d, g)); X(s).bet[g] = l[Math.min(l.length - 1, Math.max(0, i + n))]; };

  // ---------- Geld ----------
  function setze(s, d, e, pkt = Z.pktTisch) { const x = X(s); s.eur -= e; x.p = Math.min(1e12, x.p + Math.min(pkt, e / base(s, d))); x.st.n++; x.st.set = Math.min(E.MAX, x.st.set + e); }
  function zahle(s, v, e, g) {
    const x = X(s); s.eur = Math.min(E.MAX, s.eur + v); x.plus += v - e; if (g == 'ri') { x.st.win = Math.max(0, Math.min(E.MAX, x.st.win + v - e)); return v; } // Risiko ändert nur den Gewinn der Runde
    x.st.win = Math.min(E.MAX, x.st.win + v); if (e > 0 && v / e > x.st.top) x.st.top = v / e; if (v > e && v > x.st.best) x.st.best = v; return v;
  }
  function kasse(s) { const x = X(s), o = x.off; if (!o) return null; x.off = null; zahle(s, o.v, o.e, o.g); return o; } // offenen Gewinn auszahlen

  // ================= Slot „Goldader“: 5 Walzen, 3 Reihen, 20 Linien =================
  // Nummern wie auf dem Bilderbogen: 0 Wild, 1 Dynamit (Freispiele), 2 Goldmünze, 3 Bergmann, 4 Lore, 5 Grafikkarte, 6 Laterne, 7 Krone, 8 Rubin, 9 Smaragd, 10 Saphir, 11 Amethyst
  const G = {
    lines: [[1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2], [1, 0, 0, 0, 1], [1, 2, 2, 2, 1], [0, 0, 1, 2, 2], [2, 2, 1, 0, 0], [1, 2, 1, 0, 1], [1, 0, 1, 2, 1], [0, 1, 1, 1, 0], [2, 1, 1, 1, 2], [0, 1, 0, 1, 0], [2, 1, 2, 1, 2], [1, 1, 0, 1, 1], [1, 1, 2, 1, 1], [0, 0, 2, 0, 0], [2, 2, 0, 2, 2], [0, 2, 2, 2, 0]],
    pay: { 0: [3, 12, 60], 7: [2, 8, 40], 3: [1.5, 6, 25], 4: [1.2, 5, 18], 5: [1, 4, 14], 6: [1, 3, 10], 8: [.7, 2, 6], 9: [.6, 1.6, 5], 10: [.4, 1.3, 4], 11: [.4, 1.2, 4] }, // 3, 4, 5 gleiche, mal Einsatz
    //       W   D   M   Berg Lore GPU Lat Kro Rub Sma Sap Ame
    w: [[0, 4.6, 16.6, 5, 6, 8, 9, 4, 13, 14, 15, 16], [10, 4.6, 16.6, 5, 6, 8, 9, 4, 13, 14, 15, 16], [11, 4.6, 16.6, 5, 6, 8, 9, 4, 13, 14, 15, 16], [11, 4.6, 16.6, 5, 6, 8, 9, 4, 13, 14, 15, 16], [10, 4.6, 16.6, 5, 6, 8, 9, 4, 13, 14, 15, 16]],
    fw: [0, 0, 9, 2.409, 6, 8, 9, 4, 13, 14, 15, 16],        // Freispiele: viele Münzen, der Bergmann sammelt sie ein
    frei: { 3: 10, 4: 12, 5: 15 }, mult: [1, 2, 3, 5],     // Freispiele je Dynamit; jeder vierte Bergmann bringt zehn weitere Drehs und den nächsten Faktor
    val: [[.5, 30], [1, 34], [2, 20], [3, 9], [5, 5], [10, 1.6], [25, .3]], // Werte der Münzen, mal Einsatz, mit Gewicht
    jack: { mini: 10, minor: 25, major: 100, grand: 1000 }, jw: { mini: 5, minor: 2, major: .35 }, // Jackpots in der Tresorrunde, Grand nur bei vollem Feld
    halt: 6, hp: .065,                                      // ab so vielen Münzen Tresorrunde; Chance je leerem Feld und Dreh
    kauf: 44,                                               // Freispiele kaufen, mal Einsatz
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
  function gold(rnd = E.zufall, force) {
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
    sc: { 3: 1, 4: 10, 5: 100 }, frei: 10, plus: 5,       // Bullen: Gewinn mal Einsatz; Freispiele; ab zwei Bullen in den Freispielen fünf dazu
    //  Bul Rak Aut Uhr Cha Ste Bli Kle Mon Fla Kug Kug
    w: [4.1, 9, 7, 11, 12, 15, 17, 19, 21, 23, 1.97, .12], fw: [2.4, 9, 7, 11, 12, 15, 17, 19, 21, 23, 7, .6],
    ku: [[2, 40], [3, 26], [4, 14], [5, 12], [6, 7], [8, 5], [10, 4], [12, 2], [15, 1.4]], kg: [[25, 60], [50, 26], [100, 10], [250, 3], [500, 1]],
    kauf: 39,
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
  function bull(rnd = E.zufall, force) {
    let st = null; if (force == 'frei') { const w = B.w.slice(); w[0] = 40; do st = Array.from({ length: 5 }, () => { const c = []; for (let r = 0; r < 3; r++) { let v = ziehe(w, rnd); while (v == 0 && c.includes(0) || v > 9) v = ziehe(w, rnd); c.push(v); } return c; }); while (st.flat().filter(v => v == 0).length != 3 || bullWege(st).length); }
    const q = bullDreh(B.w, rnd, st), o = { g: 'bull', ...q }; if (q.sc > 2) { o.scw = B.sc[Math.min(5, q.sc)]; o.w += o.scw; const r = o.frei = { n: B.frei, w: 0, d: [] }; let left = B.frei, ges = 0; while (left-- > 0 && r.d.length < 80) { const k = bullDreh(B.fw, rnd, null, ges); if (k.r && k.x) ges += k.x; k.ges = ges; if (k.sc > 1) { k.plus = B.plus; left += B.plus; } r.d.push(k); r.w += k.w; } o.w += r.w; }
    return deckel(o);
  }
  const deckel = o => { o.w = Math.round(o.w * 1e4) / 1e4; if (o.w > Z.max) { o.w = Z.max; o.voll = 1; } return o; };

  // ================= Drei weitere Slots =================
  // Feld mit Gewichten je Walze; einzeln = Symbole, die auf einer Walze zusammen höchstens einmal liegen dürfen
  const feldW = (w, rnd, einzeln = [], stapel = .3) => Array.from({ length: 5 }, (_, c) => { const g = Array.isArray(w[0]) ? w[c] : w, col = []; for (let r = 0; r < 3; r++) { let v = r && !einzeln.includes(col[r - 1]) && rnd() < stapel ? col[r - 1] : ziehe(g, rnd); while (einzeln.includes(v) && col.some(q => einzeln.includes(q))) v = ziehe(g, rnd); col.push(v); } return col; });
  // Gewinnlinien mit Joker 0: von links, zwei bis fünf gleiche; sp Freispielsymbol, das auf Linien nichts zählt; oben = Symbol, für das Joker allein zählen
  function linienW(f, L, pay, sp, oben) {
    const r = []; L.forEach((l, i) => {
      let s = 0, n = 0, wn = 0; for (let c = 0; c < 5; c++) { const v = f[c][l[c]]; if (v == sp) break; if (v && s && v != s) break; if (v) s = v; else if (!s) wn++; n++; }
      const a = s ? pay[s]?.[n - 2] || 0 : 0, b = pay[oben][wn - 2] || 0; if (a || b) r.push(a >= b ? { i, s, n, w: a } : { i, s: oben, n: wn, w: b });
    }); return r;
  }
  const wS = l => sum(l.map(q => q.w)), wieviele = (f, s) => f.flat().filter(v => v == s).length;

  // ----- „Buch der Krypta“: 10 Linien, das Buch ist Joker und Freispielsymbol zugleich, in den Freispielen wächst ein ausgelostes Symbol über ganze Walzen -----
  // 0 Buch, 1 Forscherin, 2 Goldmaske, 3 Schakal, 4 Skarabäus, 5 A, 6 K, 7 Q, 8 J, 9 Zehn, 10 offenes Buch, 11 Fackel (beide nur auf der Bühne)
  const BU = {
    lines: G.lines.slice(0, 10),
    pay: { 1: [1, 10, 100, 500], 2: [.5, 4, 40, 200], 3: [.5, 3, 10, 75], 4: [.5, 3, 10, 75], 5: [0, .5, 4, 15], 6: [0, .5, 4, 15], 7: [0, .5, 2.5, 10], 8: [0, .5, 2.5, 10], 9: [0, .5, 2.5, 10] }, // 2, 3, 4, 5 gleiche, mal Einsatz
    //  Buch For Mas Sch Ska  A   K   Q   J   10
    w: [[3.8, 3.65, 4.7, 7.8, 7.8, 14, 14, 14.6, 14.6, 14.45], [3.8, 3.65, 4.7, 7.8, 7.8, 14, 14, 14.6, 14.6, 14.45], [3.8, 3.65, 4.7, 7.8, 7.8, 14, 14, 14.6, 14.6, 14.45], [3.8, 3.65, 4.7, 7.8, 7.8, 14, 14, 14.6, 14.6, 14.45], [3.8, 3.65, 4.7, 7.8, 7.8, 14, 14, 14.6, 14.6, 14.45]],
    fw: [3.8, 5.55, 7.4, 11, 11, 12, 12, 12, 12, 12],
    sc: { 3: 2, 4: 20, 5: 200 }, frei: 10, kauf: 53,
  };
  /* Rückgabe { g, f, m, l, sc Bücher, scw Gewinn der Bücher, w, frei: { n, s: Sondersymbol, w, d: [{ f, l, sc, scw, wa: [Walzen, auf denen es wächst], ww: Gewinn daraus, plus, w }] } } */
  function buch(rnd = E.zufall, force) {
    let f; do f = feldW(BU.w, rnd, [0]); while (force == 'frei' && wieviele(f, 0) != 3);
    const l = linienW(f, BU.lines, BU.pay, -1, 1), sc = wieviele(f, 0), scw = BU.sc[sc] || 0, o = { g: 'buch', f, l, sc, scw, w: wS(l) + scw };
    if (sc > 2) { const r = o.frei = { n: BU.frei, s: 1 + Math.floor(rnd() * 9), w: 0, d: [] }; let left = BU.frei; while (left-- > 0 && r.d.length < 100) r.d.push(buchFrei(r, rnd)), left += r.d[r.d.length - 1].plus || 0; o.w += r.w; } return deckel(o);
  }
  function buchFrei(r, rnd) {
    const f = feldW(BU.fw, rnd, [0]), l = linienW(f, BU.lines, BU.pay, -1, 1), sc = wieviele(f, 0), scw = BU.sc[sc] || 0, q = { f, l, sc, scw, w: wS(l) + scw }, wa = [0, 1, 2, 3, 4].filter(c => f[c].includes(r.s)), p = wa.length > 1 ? BU.pay[r.s][wa.length - 2] : 0;
    if (p) { q.wa = wa; q.ww = p * BU.lines.length; q.w += q.ww; } if (sc > 2) q.plus = BU.frei; r.w += q.w; return q;
  }

  // ----- „Falkenauge“: 10 Linien, der Falke ist Joker und breitet sich über die ganze Walze aus; in den Freispielen wertet er die Tafeln auf -----
  // 0 Falke, 1 Tempeltor (Freispiele), 2 Auge, 3 Kobra, 4 Ankh, 5 Lotus, 6 Krummstab, 7 A, 8 K, 9 Q, 10 J, 11 Zehn
  const FA = {
    lines: G.lines.slice(0, 10),
    pay: { 2: [.5, 5, 20, 60], 3: [.4, 4, 14, 40], 4: [.3, 3, 10, 30], 5: [.2, 2, 8, 20], 6: [.2, 1.5, 6, 15], 7: [0, .7, 2.2, 8], 8: [0, .7, 2.2, 8], 9: [0, .5, 1.6, 6], 10: [0, .5, 1.6, 6], 11: [0, .5, 1.6, 6] },
    //        Fal Tor Aug Kob Ank Lot Kru  A   K   Q   J  10
    w: [[0, 3.7, 4.5, 5.5, 6.5, 7.5, 8.5, 12, 12, 13, 13, 13], [3.31, 3.7, 4.5, 5.5, 6.5, 7.5, 8.5, 12, 12, 13, 13, 13], [3.31, 3.7, 4.5, 5.5, 6.5, 7.5, 8.5, 12, 12, 13, 13, 13], [3.31, 3.7, 4.5, 5.5, 6.5, 7.5, 8.5, 12, 12, 13, 13, 13], [0, 3.7, 4.5, 5.5, 6.5, 7.5, 8.5, 12, 12, 13, 13, 13]],
    ff: 4, // Gewicht des Falken in den Freispielen
    leiter: [6, 5, 4, 3, 2], // Tafeln von unten nach oben, jeder Falke in den Freispielen macht die unterste zur nächsthöheren
    sc: { 3: 2, 4: 20, 5: 100 }, frei: 12, plus: [0, 1, 3, 5], kauf: 78,
  };
  const FAF = FA.w.map((g, c) => g.map((v, i) => i == 0 && c > 0 && c < 4 ? FA.ff : v));
  // Ein Dreh: st Stufe der Leiter vorher. Rückgabe { f gezogenes Feld, vo Walzen mit Falke, l, sc, scw, w }
  function falkeDreh(w, rnd, st = 0) {
    const f = feldW(w, rnd, [0, 1]).map(c => c.map(v => { const i = FA.leiter.indexOf(v); return i >= 0 && i < st ? FA.leiter[st] : v; })), vo = [1, 2, 3].filter(c => f[c].includes(0)), g = f.map((c, i) => vo.includes(i) ? [0, 0, 0] : c), l = linienW(g, FA.lines, FA.pay, 1, 2), sc = wieviele(f, 1), scw = FA.sc[sc] || 0; return { f, vo, l, sc, scw, w: wS(l) + scw };
  }
  function falke(rnd = E.zufall, force) {
    let q; do q = falkeDreh(FA.w, rnd); while (force == 'frei' && q.sc != 3 || force == 'falke' && q.vo.length < 2); const o = { g: 'falke', ...q };
    if (q.sc > 2) { const r = o.frei = { n: FA.frei, w: 0, d: [] }; let left = FA.frei, st = 0; while (left-- > 0 && r.d.length < 100) { const k = falkeDreh(FAF, rnd, st), n = k.vo.length; k.st = st; st = Math.min(4, st + n); k.nach = st; k.plus = FA.plus[n] + (k.sc > 2 ? FA.frei : 0); left += k.plus; r.d.push(k); r.w += k.w; } o.w += r.w; } return deckel(o);
  }

  // ----- „Mondfahrt“: 20 Linien, die Rakete ist Joker, fliegt bei jedem kostenlosen Weiterdreh eine Walze nach links und trägt dabei einen wachsenden Faktor -----
  // 0 Rakete, 1 Mond (Freiflüge), 2 Astronautenhund, 3 Alien, 4 UFO, 5 Satellit, 6 Mondmünze, 7 Ringplanet, 8 Erde, 9 Mars, 10 Eisplanet, 11 Gasplanet
  const MO = {
    lines: G.lines,
    pay: { 2: [0, 1.5, 6, 30], 3: [0, 1, 4, 18], 4: [0, .8, 3, 12], 5: [0, .6, 2, 8], 6: [0, .5, 1.6, 6], 7: [0, .3, .9, 3], 8: [0, .3, .8, 2.5], 9: [0, .25, .7, 2.2], 10: [0, .2, .6, 2], 11: [0, .2, .6, 2] },
    //        Rak Mon Hun Ali UFO Sat Mün Rin Erd Mar Eis Gas
    w: [[0, 3.9, 5, 6, 7, 8, 9, 12, 13, 15, 16, 16], [1.127, 3.9, 5, 6, 7, 8, 9, 12, 13, 15, 16, 16], [1.127, 3.9, 5, 6, 7, 8, 9, 12, 13, 15, 16, 16], [1.127, 3.9, 5, 6, 7, 8, 9, 12, 13, 15, 16, 16], [1.127, 3.9, 5, 6, 7, 8, 9, 12, 13, 15, 16, 16]],
    fr: 5.65, nr: .83,             // Gewicht der Rakete in den Freiflügen und in den Weiterdrehs
    sc: { 3: 2, 4: 10, 5: 50 }, frei: 8, plus: 3, // so viele Freiflüge dazu je neuer Höhe
    hoch: 3, stufen: 4,          // je drei Raketen eine Höhe weiter, neue Raketen starten dort mit einem Faktor mehr
    kauf: 70,
  };
  const moW = (rak, mond = 1) => MO.w.map((g, c) => g.map((v, i) => i == 0 ? c ? rak : 0 : i == 1 ? v * mond : v)), MOW = [moW(MO.w[1][0]), moW(MO.fr), moW(MO.nr, 0)];
  // Ein Dreh samt Weiterdrehs: s: [{ f, rk: [[Walze, Reihe, Faktor, neu]], x Faktor zusammen, l, r ohne Faktor, w }]
  function mondDreh(w, rnd, start = 1, f0) {
    const q = { s: [], w: 0, n: 0 }; let rk = [], f = f0 || feldW(w, rnd, [0, 1]), g = 0; q.sc = wieviele(f, 1); q.scw = MO.sc[q.sc] || 0; q.w = q.scw;
    while (g++ < 40) { for (let c = 1; c < 5; c++) for (let r = 0; r < 3; r++) if (f[c][r] == 0 && !rk.some(p => p[0] == c && p[1] == r)) { rk.push([c, r, start, 1]); q.n++; }
      const x = sum(rk.map(p => p[2])) || 1, l = linienW(f, MO.lines, MO.pay, 1, 2), e = wS(l); q.s.push({ f, rk: rk.map(p => p.slice()), x, l, r: e, w: e * x }); q.w += e * x;
      rk = rk.map(p => [p[0] - 1, p[1], p[2] + 1, 0]).filter(p => p[0] >= 0); if (!rk.length) break; f = feldW(MOW[2], rnd, [0, 1]); for (const p of rk) f[p[0]][p[1]] = 0; }
    q.f = q.s[0].f; return q;
  }
  function mond(rnd = E.zufall, force) {
    let f; do f = feldW(MOW[0], rnd, [0, 1]); while (force == 'frei' && wieviele(f, 1) != 3 || force == 'rakete' && !f[4].includes(0)); const q = mondDreh(MOW[0], rnd, 1, f), o = { g: 'mond', ...q };
    if (q.sc > 2) { const r = o.frei = { n: MO.frei, w: 0, d: [] }; let left = MO.frei, rak = 0; while (left-- > 0 && r.d.length < 100) { const h = Math.min(MO.stufen, Math.floor(rak / MO.hoch)), k = mondDreh(MOW[1], rnd, 1 + h); rak += k.n; const neu = Math.min(MO.stufen, Math.floor(rak / MO.hoch)); k.h = h; k.nach = neu; k.rak = rak; k.plus = (neu - h) * MO.plus + (k.sc > 2 ? MO.frei : 0); left += k.plus; r.d.push(k); r.w += k.w; } o.w += r.w; } return deckel(o);
  }

  const SLOT = { gold, bull, buch, falke, mond }, KAUF = { gold: G.kauf, bull: B.kauf, buch: BU.kauf, falke: FA.kauf, mond: MO.kauf }, SLOTS = Object.keys(SLOT);
  // Nächster geschenkter Dreh: { l Treuestufe, e Einsatz, n so viele davon } oder null; die niedrigste Stufe kommt zuerst dran
  const geschenk = (s, d) => { const a = X(s).gl, l = a.findIndex(n => n > 0); return l < 0 ? null : { l, n: a[l], e: +(Z.gsec[l] * base(s, d)).toPrecision(2) }; };
  // Drehen: kauf = Freispiele kaufen, gratis = geschenkter Dreh. Rückgabe Runde mit e (Einsatz) oder null
  function spin(s, d, g, o = {}, rnd = E.zufall) {
    const x = X(s); if (!SLOT[g]) return null; kasse(s); x.ri = null; const frei = o.gratis && geschenk(s, d), e = frei ? frei.e : bet(s, d, g), k = frei ? 0 : e * (o.kauf ? KAUF[g] : 1); if (s.eur < k) return null;
    if (frei) { x.gl[frei.l]--; x.gr--; } else setze(s, d, k, Z.pkt * (o.kauf ? KAUF[g] : 1)); const ab = { gross: 30, riesig: 160 }[o.force]; let r = SLOT[g](rnd, o.kauf ? 'frei' : o.force), n = 0; if (ab) while (n++ < 3e5 && (r.w < ab || r.frei || r.halt)) { const q = SLOT[g](rnd); if (q.w > r.w && !q.frei && !q.halt) r = q; } r.e = e; r.k = k; x.off = { g, v: r.w * e, e: k }; if (RISIKO.includes(g) && r.w > 0) x.ri = { v: r.w * e, n: Z.risiko }; const S = x.st; if (r.frei) S.frei++; if (r.halt) S.tresor++; if (r.halt?.grand) S.grand++; if (r.w > S.mal) S.mal = r.w; return r;
  }

  // Risiko: den letzten Gewinn auf Rot oder Schwarz setzen, genau eins zu eins, ohne Treuepunkte. x.ri = { v Betrag, n so oft geht es noch } | null. Rückgabe { k Karte 0 bis 51, gut, v Gewinn }
  const RISIKO = ['buch', 'falke'];
  function risiko(s, d, farbe, rnd = E.zufall) { const x = X(s), q = x.ri; kasse(s); if (!q || s.eur < q.v) return null; s.eur -= q.v; const k = Math.floor(rnd() * 52), gut = (farbe == 'rot') == rot(k), v = gut ? q.v * 2 : 0; x.off = { g: 'ri', v, e: q.v }; x.ri = gut && q.n > 1 ? { v, n: q.n - 1 } : null; return { k, gut, v }; }

  // ================= Blackjack =================
  // 6 Decks, jede Runde frisch gemischt. Der Dealer zieht bis 16 und steht auf jeder 17. Blackjack zahlt 3:2 (Z.bj), Versicherung 2:1. Bis zu drei Plätze (Z.platz), je Platz bis zu viermal teilen (Z.teilen), auch Asse, danach wird jede Hand ganz normal gespielt und darf verdoppelt werden
  // Runde y = { p: Plätze [{ i 0 bis 2, e, pp, tp, s: {pp, tp} Treffer, sw deren Auszahlung }], h: Hände [{ c Karten, e Einsatz, p Platz in y.p, sp geteilt, dp verdoppelt, zu, r Ergebnis, w Auszahlung }], a Hand am Zug, d Dealer, ins Versicherung, set Einsatz zusammen, win Auszahlung, ph 'vers' | 'spiel' | 'ende' }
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
  // Runde beginnen: w = [{ i, e Hauptwette, pp Perfect Pairs, tp 21+3 }, …] von links nach rechts. Rückgabe Runde oder null
  const summe = w => sum(w.map(q => q.e + (q.pp || 0) + (q.tp || 0))), hauptw = y => sum(y.p.map(q => q.e)), grund = (y, h = y.h[y.a]) => h ? y.p[h.p].e : 0;
  function deal(s, d, w, rnd = E.zufall, fest) {
    const x = X(s), k = summe(w); if (x.bj && x.bj.ph != 'ende' || !w.length || w.length > Z.platz || w.some(q => !(q.e > 0)) || s.eur < k) return null; kasse(s); setze(s, d, k); const y = x.bj = { p: w.map(q => ({ i: q.i, e: q.e, pp: q.pp || 0, tp: q.tp || 0 })), u: [], d: [], h: [], a: 0, ins: 0, ph: 'spiel', set: k, win: 0 }, z = () => fest?.length ? (y.u.push(fest[0]), fest.shift()) : zieh(y, rnd);
    const a = w.map(z), up = z(), b = w.map(z); y.d = [up, z()]; y.p.forEach((q, i) => { q.s = { pp: q.pp ? paar(a[i], b[i]) : '', tp: q.tp ? drei(a[i], b[i], up) : '' }; q.sw = (q.s.pp ? q.pp * (PP[q.s.pp] + 1) : 0) + (q.s.tp ? q.tp * (TP[q.s.tp] + 1) : 0); y.h.push({ c: [a[i], b[i]], e: q.e, p: i }); });
    if (rang(up) == 0) y.ph = 'vers'; else schau(s, y); return y;
  }
  function schau(s, y) { y.ph = 'spiel'; if (isBJ(y.d)) return ende(s, y); for (const h of y.h) if (isBJ(h.c)) h.zu = 1; dran(s, y); } // Dealer sieht nach, ein Blackjack ist sofort fertig
  function dran(s, y, rnd = E.zufall) { // nächste offene Hand, sonst zieht der Dealer, aber nur, wenn er noch jemanden schlagen kann
    while (y.a < y.h.length && y.h[y.a].zu) y.a++; if (y.a < y.h.length) return; if (y.h.some(q => zahl(q.c).t < 22 && !(isBJ(q.c) && !q.sp))) while (zahl(y.d).t < 17) y.d.push(zieh(y, rnd)); ende(s, y);
  }
  function versichern(s, d, ja) { const y = X(s).bj; if (y?.ph != 'vers') return null; const v = hauptw(y) / 2; if (ja) { if (s.eur < v) return null; setze(s, d, v); y.ins = v; y.set += v; } schau(s, y); return y; }
  // Was geht gerade? Liste aus 'karte', 'halten', 'doppelt', 'teilen'
  function kann(s) { const y = X(s).bj, h = y?.h[y.a]; if (y?.ph != 'spiel' || !h) return []; const r = ['karte', 'halten']; if (h.c.length == 2) { r.push('doppelt'); if (punkte(h.c[0]) == punkte(h.c[1]) && y.h.filter(q => q.p == h.p).length <= Z.teilen) r.push('teilen'); } return r; }
  function zug(s, d, was, rnd = E.zufall) {
    const y = X(s).bj; if (!kann(s).includes(was)) return null; const h = y.h[y.a], e = grund(y);
    if (was == 'doppelt' || was == 'teilen') { if (s.eur < e) return null; setze(s, d, e); y.set += e; }
    if (was == 'karte') { h.c.push(zieh(y, rnd)); if (zahl(h.c).t >= 21) h.zu = 1; } else if (was == 'halten') h.zu = 1; else if (was == 'doppelt') { h.e += e; h.dp = 1; h.c.push(zieh(y, rnd)); h.zu = 1; }
    else { const b = { c: [h.c.pop()], e, p: h.p, sp: 1 }; h.sp = 1; h.c.push(zieh(y, rnd)); b.c.push(zieh(y, rnd)); y.h.splice(y.a + 1, 0, b); for (const q of [h, b]) if (zahl(q.c).t == 21) q.zu = 1; }
    dran(s, y, rnd); return y;
  }
  function ende(s, y) { // abrechnen; das Geld liegt in x.off, bis die Karten auf dem Tisch liegen
    const D = zahl(y.d).t, db = isBJ(y.d); y.ph = 'ende'; let v = sum(y.p.map(q => q.sw)) + (y.ins && db ? y.ins * 3 : 0);
    for (const h of y.h) { const t = zahl(h.c).t, bj = isBJ(h.c) && !h.sp; h.r = t > 21 ? 'zuviel' : db ? bj ? 'gleich' : 'weg' : bj ? 'bj' : D > 21 || t > D ? 'gut' : t == D ? 'gleich' : 'weg'; h.w = { bj: h.e * (1 + Z.bj), gut: h.e * 2, gleich: h.e }[h.r] || 0; v += h.w; if (h.r == 'bj') X(s).st.bj++; }
    y.win = cents(v); X(s).off = { g: 'bj', v: y.win, e: y.set };
  }

  // ================= Roulette (europäisch, eine Null) =================
  const RAD = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26], ROT = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
  const AUSSEN = { rot: n => ROT.has(n), schwarz: n => n > 0 && !ROT.has(n), gerade: n => n > 0 && n % 2 == 0, ungerade: n => n % 2 == 1, tief: n => n > 0 && n < 19, hoch: n => n > 18, d1: n => n > 0 && n < 13, d2: n => n > 12 && n < 25, d3: n => n > 24, k1: n => n % 3 == 1, k2: n => n % 3 == 2, k3: n => n > 0 && n % 3 == 0 };
  // Feld als Text: 'rot', 'd2' … oder Zahlen 'n17', 'n17,20', 'n16,17,19,20' …. Rückgabe die Zahlen darin
  const felder = {}; const feld = k => felder[k] || (felder[k] = AUSSEN[k] ? Array.from({ length: 37 }, (_, n) => n).filter(AUSSEN[k]) : /^n\d+(,\d+)*$/.test(k) ? k.slice(1).split(',').map(Number).filter(n => n < 37) : []);
  const quote = k => { const n = feld(k).length; return n ? 36 / n - 1 : 0; }, grenze = (s, d, k) => { const m = Z.tisch * base(s, d) * Z.lim[stufe(s)]; return AUSSEN[k] ? m : m * Math.min(1, 6 / (quote(k) + 1)); }; // auf einzelne Zahlen darf man weniger setzen, wie an echten Tischen
  // Drehen mit den Einsätzen w = { Feld: Betrag }. Bei der Null kommt auf einfache Chancen (1 zu 1) der halbe Einsatz zurück (La Partage). Rückgabe { n Zahl, v Auszahlung, e Einsatz, l: [gewonnene Felder], h: [Felder mit halbem Einsatz zurück] }
  function dreh(s, d, w, rnd = E.zufall, fest) {
    const l = Object.entries(w).filter(([k, v]) => v > 0 && feld(k).length), e = sum(l.map(q => q[1])); if (!l.length || s.eur < e || e > Z.tisch * base(s, d) * Z.lim[stufe(s)] * 1.001) return null; const x = X(s); kasse(s); setze(s, d, e);
    const n = fest ?? Math.floor(rnd() * 37), g = l.filter(([k]) => feld(k).includes(n)), hb = n ? [] : l.filter(([k]) => quote(k) == 1 && AUSSEN[k]), v = sum(g.map(([k, q]) => q * (quote(k) + 1))) + sum(hb.map(q => q[1])) / 2; x.off = { g: 'ro', v: cents(v), e }; x.zahl = [n, ...x.zahl].slice(0, 20); if (g.some(([k]) => feld(k).length == 1)) x.st.plein++; return { n, v: cents(v), e, l: g.map(q => q[0]), h: hb.map(q => q[0]) };
  }

  // ---------- Spielstand ----------
  const fresh = () => ({ p: 0, l: 0, gr: 0, gl: VIP.map(() => 0), off: null, ri: null, bj: null, zahl: [], plus: 0, bet: {}, neu: 0, st: { n: 0, set: 0, win: 0, top: 0, best: 0, mal: 0, frei: 0, tresor: 0, grand: 0, bj: 0, plein: 0 } });
  function load(o) {
    const f = fresh(), big = v => num(v, 0, E.MAX); f.p = num(o.p, 0, 1e12); f.l = Math.floor(num(o.l, 0, VIP.length - 1)); if (Array.isArray(o.gl)) f.gl = f.gl.map((_, i) => i ? Math.floor(num(o.gl[i], 0, 100)) : 0); else f.gl[Math.max(1, f.l)] = Math.floor(num(o.gr, 0, 500)); f.gr = sum(f.gl); f.neu = num(o.neu, 0, 1); f.plus = num(o.plus, -E.MAX, E.MAX); for (const k in f.st) f.st[k] = big(o.st?.[k]);
    for (const k in Z.sec) if (o.bet?.[k] > 0) f.bet[k] = big(o.bet[k]); if (Array.isArray(o.zahl)) f.zahl = o.zahl.filter(n => n >= 0 && n < 37).slice(0, 20); if (o.off && o.off.v >= 0) f.off = { g: String(o.off.g), v: big(o.off.v), e: big(o.off.e) }; if (o.ri && o.ri.v > 0) f.ri = { v: big(o.ri.v), n: Math.floor(num(o.ri.n, 1, Z.risiko, 1)) };
    const y = o.bj, K = a => Array.isArray(a) && a.length && a.every(k => Number.isInteger(k) && k >= 0 && k < 312); if (y && (y.ph == 'spiel' || y.ph == 'vers') && K(y.d) && K(y.u) && Array.isArray(y.h) && y.h.length && y.h.every(h => K(h.c)) && y.h[y.a]) { if (!y.p && y.e > 0) { y.p = [{ i: 1, e: y.e, pp: y.pp || 0, tp: y.tp || 0, s: y.s || {}, sw: y.sw || 0 }]; y.h.forEach(h => { h.p = 0; }); } if (Array.isArray(y.p) && y.p.length && y.p.length <= Z.platz && y.p.every(q => q && q.e > 0 && q.s && q.i >= 0 && q.i < Z.platz) && y.h.every(h => y.p[h.p] && h.e > 0)) f.bj = y; } return f;
  }
  const isOpen = s => s.maxLoc >= Z.loc;
  // Neue Treuestufe: Geschenk abholen. Rückgabe Stufe oder 0
  function aufstieg(s) { const x = X(s), l = stufe(s); if (l <= x.l) return 0; while (x.l < l) { x.l++; x.gl[x.l] += Z.gratis[x.l]; x.gr += Z.gratis[x.l]; } return l; }

  // Nur zwei Erfolge, jeder bringt für immer 2 % Ertrag und verschiebt so das Spieltempo
  [['cas1', 'Glückspilz', 'Eine Slotrunde mit mindestens dem 100-Fachen gewonnen', x => x.st.mal >= 100], ['cas3', 'Alles auf eine Zahl', 'Beim Roulette eine einzelne Zahl getroffen', x => x.st.plein >= 1]].forEach(([id, name, text, ok]) => E.ACH.push({ id, name, text, ok: s => !!X(s) && ok(X(s)) }));

  return E.use({
    voll(s) { const x = X(s); x.p = Math.max(x.p, Z.vip.at(-1)); aufstieg(s); }, // Sandbox: höchste Treuestufe samt Gratisdrehs
    id: 'casino', Z, VIP, RTP, G, B, BU, FA, MO, SLOTS, linienW, SLOT, KAUF, PP, TP, PPN, TPN, RAD, ROT, fresh, load, isOpen, bets, bet, setBet, base, level, stufe, kasse, spin, risiko, RISIKO, gold, bull, buch, falke, mond, deal, summe, hauptw, grund, versichern, kann, zug, zahl, isBJ, farbe, rang, punkte, rot, paar, drei, dreh, feld, quote, grenze, aufstieg, geschenk, state: X,
    revalue(x, n) { x.plus = n(x.plus); for (const k in x.bet) x.bet[k] = n(x.bet[k]); if (x.off) for (const k of ['v', 'e']) x.off[k] = n(x.off[k]); x.ri = null; x.bj = null; },
    fork(a) { const f = fresh(); if (a) { Object.assign(f, { p: a.p, l: a.l, gr: a.gr, gl: a.gl.slice(), st: { ...a.st }, zahl: a.zahl.slice(), neu: a.neu }); } return f; }, // Treuestufe bleibt, das Geld nicht
  });
})();
if (typeof globalThis != 'undefined') globalThis.Casino = Casino;
