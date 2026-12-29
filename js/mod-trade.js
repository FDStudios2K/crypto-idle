/* Börse (kein DOM): Spotmarkt, Futures mit Hebel, Orders, Stop-Loss, Take-Profit, Trailing-Stop, Sparplan, Orderbuch und Kerzen für die Charts. Regeln und Begriffe wie an echten Kryptobörsen (Wunsch vom 29.12.2026).
   Zustand s.x.trade = { v 2, pos, ord, g:{Währung: {sl, tp, tr, on, top}} (Spotbestand automatisch verkaufen, Kursfaktoren), plan:{Währung: {e €, iv h|d|w, t nächster Kauf in ms}}, risk, log, st:{n,won,sum,best}, id, fz (letzte Finanzierung), n (Schritte zu 2 s), k:[je Währung {a bis f}] }.
   Position: { id, c, dir 1|-1, lev Hebel, m Margin in €, en Einstiegspreis, fee gezahlte Gebühr, f gezahlte Finanzierung (negativ = erhalten), sl, tp, tr, on, top }. Größe = m * lev. Margin immer isoliert: mehr als sie ist nie weg.
   Order: { id, c, k buy|sell|long|short, typ limit|stop, at Kurs, e gebundene € (Kauf, Margin) oder q Coins (Verkauf), lev, sl, tp, tr, on }.
   Kerzen: flache Listen [hoch, tief, schluss, ...] als Kursfaktor (wie m.p), die letzte ist noch offen. Eröffnung = Schluss der Kerze davor.
   Läuft auch, während das Spiel zu ist (E.nachholen): dann mit n Schritten auf einmal und HL = höchster und tiefster Kurs dabei. */
const Trade = (() => {
  const Z = {
    maxPos: 10, maxOrd: 12,
    fee: .25, maker: .1, spotMaker: .5,            // Gebühren als Anteil von d.fee (Spot-Taker 0,20 %): Futures-Taker 0,05 %, Futures-Maker 0,02 % der Positionsgröße, Spot-Maker 0,10 %
    all: .5,                                       // erhöhtes Limit: Margin aller Positionen zusammen bis zu diesem Anteil des Geldes
    gross: 10, shit: .4,                           // Positionsgröße höchstens so viel mal das Limit (großer Hebel nur bei kleiner Margin, wie an echten Börsen), Limit der Shitcoins gemessen am normalen
    spread: .0025, tief: .01,                      // halber Abstand zwischen Kauf- und Verkaufskurs und Kursrutsch einer Order in Höhe von 10 Limits, beides in Tagesschwankungen, bei Shitcoins viermal so viel
    fund: [.0001, .05, .0075, .02],                // Finanzierung alle 8 Stunden: Grundsatz, Anteil der 24-Stunden-Bewegung, Grenze, Grenze der Shitcoins
    levs: [1, 2, 3, 5, 10, 20, 25, 50, 75, 100, 125],
    iv: { h: 3600e3, d: 864e5, w: 7 * 864e5 },     // Abstände des Sparplans
    tiers: { a: [5, 96], b: [60, 120], c: [600, 73], d: [7200, 43], e: [28800, 46], f: [345600, 47] }, // Kerzenlänge in Schritten zu 2 s, Anzahl: 10 s, 2 min, 20 min, 4 Std., 16 Std., 8 Tage. Jede ist ein Vielfaches der davor, damit Hochs und Tiefs genau gleich sind
  };
  const N = E.COINS.length, H8 = 288e5, lim = (v, lo, hi, z = 0) => typeof v == 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : z, X = s => s.x.trade, C = c => E.COINS[c], P = (s, c) => s.market[c].p;
  const empty = () => ({ a: [], b: [], c: [], d: [], e: [], f: [] }), fresh = () => ({ v: 2, pos: [], ord: [], g: {}, plan: {}, risk: false, log: [], st: { n: 0, won: 0, sum: 0, best: 0 }, id: 1, fz: 0, n: 0, k: E.COINS.map(empty) });

  // ---------- Kurse, Orderbuch, Gebühren ----------
  const cap = (d, c) => d.tradeCap * (C(c).shit ? Z.shit : 1);                    // Positionslimit: höchste Margin je Währung
  const dicke = c => C(c).tag * (C(c).shit ? 4 : 1), half = c => Z.spread * dicke(c);
  const slip = (d, c, e) => half(c) + Z.tief * dicke(c) * Math.sqrt(Math.max(0, e) / (Z.gross * cap(d, c))); // so viel schlechter als der Mittelkurs wird eine Market-Order über e Euro ausgeführt
  const fill1 = (s, d, c, dir, e) => P(s, c) * (1 + dir * slip(d, c, e));
  const feeOf = (d, maker) => d.fee * (maker ? Z.maker : Z.fee), spotFee = (d, maker) => d.fee * (maker ? Z.spotMaker : 1);
  // Orderbuch, passend zu slip: [[Kurs, € auf dieser Stufe, € bis hierher]] je Seite, beste zuerst
  function book(s, d, c, n = 6) {
    const p = P(s, c), step = 1.5 * Z.tief * dicke(c) * .22, side = u => { let sum = 0; return Array.from({ length: n }, (_, j) => { const r = wuerfel(c, u, j, X(s).n)(), x = (j + 1) * step, all = Z.gross * cap(d, c) * (x / (1.5 * Z.tief * dicke(c))) ** 2, e = Math.max(all - sum, 1) * (.55 + .9 * r); sum += e; return [p * (1 + u * (half(c) + j * step)), e, sum]; }); }; return { ask: side(1), bid: side(-1), spread: 2 * half(c) };
  }
  // letzte 24 Stunden: { r Veränderung, hi, lo Kursfaktoren, vol Umsatz in € (erfunden, wächst mit der Bewegung) }
  const UMSATZ = { DOGE: 1.6e9, RVN: 21e6, LTC: 480e6, ETC: 140e6, XMR: 95e6, ZEC: 230e6, ETH: 17e9, BTC: 31e9, SHIB: 28e6, BONK: 14e6, PEPE: 105e6, WIF: 35e6, FARTCOIN: 25e6 };
  function tag(s, c) {
    if (!full(X(s).k[c], 'c')) fill(s); const l = X(s).k[c].c, n = l.length / 3, p = P(s, c), a = l[Math.max(0, n - 73) * 3 + 2] || p; let hi = p, lo = p; for (let j = Math.max(1, n - 72); j < n; j++) { hi = Math.max(hi, l[j * 3]); lo = Math.min(lo, l[j * 3 + 1]); }
    return { r: p / a - 1, hi, lo, vol: (UMSATZ[C(c).id] || 9e6) * (.35 + .4 * Math.log(hi / lo) / C(c).tag) };
  }
  // Finanzierungsrate je 8 Stunden: positiv = Long zahlt an Short. Wer mit der Masse läuft, zahlt
  const fundRate = (s, c) => lim(Z.fund[0] + Z.fund[1] * tag(s, c).r * .1, -Z.fund[C(c).shit ? 3 : 2], Z.fund[C(c).shit ? 3 : 2]);
  const fundIn = () => H8 - E.jetzt() % H8;                                       // ms bis zur nächsten Finanzierung (0, 8 und 16 Uhr UTC)

  // ---------- Futures ----------
  const size = p => p.m * p.lev, levs = c => Z.levs.filter(l => l <= C(c).lev), bound = (s, i) => { const x = X(s); let r = 0; if (x) for (const p of x.pos) if (p.c == i) r += p.m; return r; };
  const pnlAt = (p, q) => p.dir * size(p) * (q / p.en - 1), pnl = (s, p) => Math.max(-p.m + p.f, pnlAt(p, P(s, p.c)));                 // unrealisierter Gewinn oder Verlust
  const exitAt = (s, d, p) => fill1(s, d, p.c, -p.dir, size(p)), wert = (d, p, q, maker) => Math.max(0, p.m - p.f + pnlAt(p, q) - size(p) * q / p.en * feeOf(d, maker));
  const net = (s, d, p) => wert(d, p, exitAt(s, d, p));                             // was beim Schließen zum jetzigen Kurs herauskommt
  // Liquidationspreis: hier deckt die restliche Margin nur noch die Erhaltungsmargin. 0 = nie
  const liqAt = p => { const n = size(p), k = C(p.c).mm, q = p.dir > 0 ? (n - p.m + p.f) / (n * (1 - k)) : (n + p.m - p.f) / (n * (1 + k)); return Math.max(0, p.en * q); };
  const tipped = (s, c) => !!(s.tip && s.tip.lvl && s.tip.c == c);
  // höchste Margin für eine neue Position mit Hebel lev, geld = verfügbares Geld
  function room(s, d, c, lev = 1, risk = X(s).risk, geld = s.eur) {
    const have = geld / (1 + lev * feeOf(d)) * (1 - 1e-9), used = X(s).pos.reduce((a, p) => a + p.m, 0), own = X(s).pos.reduce((a, p) => a + (p.c == c ? size(p) : 0), 0); let L = cap(d, c); if (risk && !tipped(s, c)) L = Math.max(L, (geld + used) * Z.all - used + bound(s, c));
    return Math.max(0, Math.min(have, L - bound(s, c), (L * Z.gross - own) / lev));
  }
  // o = { c, dir 1|-1, e Margin, lev, sl, tp Kursfaktoren (0 = aus), tr Abstand des Trailing-Stops, on Aktivierungspreis, at Ausführungskurs (sonst Market), maker }. Gleiche Währung, Richtung und Hebel: die Position wird größer, der Einstiegspreis gemittelt
  function open(s, d, o) {
    const x = X(s), lev = lim(Math.round(+o.lev || 1), 1, C(o.c).lev, 1), dir = o.dir < 0 ? -1 : 1, m = Math.min(+o.e || 0, room(s, d, o.c, lev, o.risk)), alt = x.pos.find(p => p.c == o.c && p.dir == dir && p.lev == lev); if (!(m >= .01) || !E.tradable(s, o.c) || !alt && x.pos.length >= Z.maxPos) return null;
    const en = o.at || fill1(s, d, o.c, dir, m * lev), fee = m * lev * feeOf(d, o.maker); s.eur = Math.max(0, s.eur - m - fee); let p = alt;
    if (p) { const a = size(p), b = m * lev; p.en = (a + b) / (a / p.en + b / en); p.m += m; p.fee += fee; } else x.pos.push(p = { id: x.id++, c: o.c, dir, lev, m, en, fee, f: 0, sl: 0, tp: 0, tr: 0, on: 0, top: 0 });
    if (o.sl > 0) p.sl = o.sl; if (o.tp > 0) p.tp = o.tp; if (o.tr > 0) { p.tr = lim(o.tr, ...TR); p.on = o.on > 0 ? o.on : 0; p.top = 0; zieh(s, p, P(s, p.c)); } const w = wrong(dir, P(s, p.c), p.sl, p.tp); if (w == 'sl') p.sl = 0; if (w == 'tp') p.tp = 0;
    offen(s, d, { id: p.id, c: o.c, dir, lev, m, size: m * lev }); return { ...p, neu: m };
  }
  const offen = (s, d, o) => E.ext.melder?.(s, d, o);                 // die Finanzaufsicht erfährt jede Eröffnung (mod-contacts.js)
  // Schließt den Anteil f der Position. at = Ausführungskurs, maker = Limit-Gebühr. Rückgabe: { id, c, dir, lev, m, e, win, why, gap, rest } oder null. gap = so viel schlechter als der Stopp war der Kurs
  function close(s, d, id, why = 'hand', gap = 0, f = 1, at = 0, maker = false) {
    const x = X(s), k = x.pos.findIndex(p => p.id == id); if (k < 0) return null; const p = x.pos[k]; f = lim(f, .01, 1, 1); if (f > .995) f = 1; const t = { ...p, m: p.m * f, fee: p.fee * f, f: p.f * f }, out = at || exitAt(s, d, t), e = why == 'liq' ? 0 : wert(d, t, out, maker), win = e - t.m - t.fee;
    if (f == 1) x.pos.splice(k, 1); else { p.m -= t.m; p.fee -= t.fee; p.f -= t.f; }
    s.eur = Math.min(E.MAX, s.eur + e); if (win > 0) { s.free = Math.min(E.MAX, s.free + win); s.run = Math.min(E.MAX, s.run + win); s.life = Math.min(E.MAX, s.life + win); s.wins++; x.st.won++; } s.tradeSum += win; x.st.n++; x.st.sum += win; x.st.best = Math.max(x.st.best, win);
    const r = { id: x.id++, c: p.c, dir: p.dir, lev: p.lev, m: t.m, e, win, why, gap, en: p.en, out: why == 'liq' ? liqAt(p) : out, rest: f < 1 }; x.log.unshift({ id: r.id, pid: p.id, c: r.c, dir: r.dir, lev: r.lev, m: r.m, win, why, t: E.jetzt() }); x.log.length = Math.min(20, x.log.length); return r;
  }

  // ---------- Orders ----------
  const kauft = k => k == 'buy' || k == 'long', gebunden = (s, c) => X(s).ord.reduce((a, o) => a + (o.k != 'sell' && (c == null || o.c == c) ? o.e : 0), 0), frei = (s, c) => Math.max(0, s.wallet[c] - X(s).ord.reduce((a, o) => a + (o.k == 'sell' && o.c == c ? o.q : 0), 0)); // € in offenen Orders, verfügbare Coins
  const kind = o => o.typ == 'stop' ? 'Stop-Market' : 'Limit';
  // Was passiert mit einer Order zu diesem Kurs? 'sofort' = Limit-Order, die der Markt schon erfüllt, 'falsch' = Stop, der sofort auslösen würde, '' = sie wartet
  const seite = (s, o) => { const u = o.at > P(s, o.c); return o.typ == 'stop' ? (kauft(o.k) ? u : !u) ? '' : 'falsch' : (kauft(o.k) ? u : !u) ? 'sofort' : ''; };
  // o = { c, k, typ, at, e € (Kauf: Betrag, Long und Short: Margin) oder q Coins, lev, sl, tp, tr, on }. Rückgabe: Order, { sofort: Ergebnis } oder null
  function order(s, d, o) {
    const x = X(s), w = seite(s, o); if (!(o.at > 0) || w == 'falsch' || !E.tradable(s, o.c)) return null; if (w == 'sofort') { const r = fire(s, d, o, 0, false); return r ? { sofort: r } : null; } if (x.ord.length >= Z.maxOrd) return null;
    const lev = lim(Math.round(+o.lev || 1), 1, C(o.c).lev, 1), r = { id: x.id++, c: o.c, k: o.k, typ: o.typ == 'stop' ? 'stop' : 'limit', at: o.at, e: 0, q: 0, lev, sl: o.sl || 0, tp: o.tp || 0, tr: o.tr || 0, on: o.on || 0 };
    if (o.k == 'sell') { r.q = Math.min(o.q, frei(s, o.c)); if (!(r.q > 0)) return null; } else { const fut = o.k != 'buy', m = Math.min(o.e, fut ? room(s, d, o.c, lev) : s.eur); r.e = fut ? m * (1 + lev * feeOf(d)) : m; if (!(m >= .01) || r.e > s.eur * (1 + 1e-9)) return null; s.eur = Math.max(0, s.eur - r.e); }
    x.ord.push(r); return r;
  }
  const weg = (s, id) => { const x = X(s), o = x.ord.find(o => o.id == id); x.ord = x.ord.filter(o => o.id != id); if (o?.e) s.eur = Math.min(E.MAX, s.eur + o.e); return o; };
  const cancel = (s, id) => !!weg(s, id);
  // Führt eine Order aus, at 0 = zum Marktkurs. Rückgabe: { e, win } oder null, wenn gerade nichts ging
  function fire(s, d, o, at, maker) {
    if (o.k == 'buy') { const e = E.buyCoin(s, d, o.c, o.e, at || fill1(s, d, o.c, 1, o.e), spotFee(d, maker)); if (e) renew(s, o.c); return e ? { e } : null; }
    if (o.k == 'sell') { const q = Math.min(o.q, s.wallet[o.c]); if (!(q > 0)) return null; const v = q * E.price(s, o.c), r = E.sellCoin(s, d, o.c, q >= s.wallet[o.c] * .9999 ? 1 : q / s.wallet[o.c], at || fill1(s, d, o.c, -1, v), spotFee(d, maker)); return r.e ? r : null; }
    const p = open(s, d, { ...o, dir: o.k == 'short' ? -1 : 1, at, maker }); return p ? { e: p.neu, p } : null;
  }

  // ---------- Stop-Loss, Take-Profit, Trailing-Stop ----------
  // Stehen immer als fester Kurs (Kursfaktor, 0 = aus). Prüft beide gegen den Kurs q. Rückgabe: '' oder 'sl' | 'tp' (falsche Seite vom Kurs) | 'ko' (Stop-Loss hinter dem Liquidationspreis ko)
  const wrong = (dir, q, sl, tp, ko = 0) => sl > 0 && dir * (q - sl) <= 0 ? 'sl' : tp > 0 && dir * (tp - q) <= 0 ? 'tp' : sl > 0 && ko > 0 && dir * (sl - ko) <= 0 ? 'ko' : '';
  const stopAt = g => g.sl || 0, goalAt = g => g.tp || 0;
  // Trailing-Stop: tr = Callback-Rate (Abstand zum besten Kurs als Anteil), on = Aktivierungspreis (0 = sofort), top = bester Kurs, seit er läuft (0 = wartet noch). Der Stop zieht nur in eine Richtung nach. g = Spotbestand (dir 1) oder Position
  const TR = [.001, .5], trailAt = g => g.tr && g.top ? g.top * (1 - (g.dir || 1) * g.tr) : 0;
  function zieh(s, g, q) { const D = g.dir || 1; if (!g.tr) return; if (g.top) { if (D * (q - g.top) > 0) g.top = q; } else if (!g.on || D * (q - g.on) >= 0) g.top = q; }
  function follow(s, c, g) { if (g.tr && !(s.wallet[c] > 0)) g.top = 0; else zieh(s, g, P(s, c)); }
  const trail = (o, a) => { const tr = o?.tr > 0 ? lim(o.tr, ...TR) : 0, on = tr ? lim(o.on, 0, 1e4) : 0; return tr ? { tr, on, top: a && a.tr == tr && a.on == on ? a.top : 0 } : { tr: 0, on: 0, top: 0 }; }; // neuer Abstand oder Start: der beste Kurs zählt ab jetzt
  // Spotbestand: löst einmal aus, dann ist es wieder aus
  function setGuard(s, c, o) { const x = X(s), sl = lim(o?.sl, 0, 1e4), tp = lim(o?.tp, 0, 1e4), w = wrong(1, P(s, c), sl, tp); if (w) return w; const t = trail(o, x.g[c]); if (!sl && !tp && !t.tr) { delete x.g[c]; return ''; } follow(s, c, x.g[c] = { sl, tp, ...t }); return ''; }
  const renew = (s, c) => { const g = X(s).g[c], p = P(s, c); if (!g) return; if (g.sl >= p) g.sl = 0; if (g.tp && g.tp <= p) g.tp = 0; if (trailAt(g) >= p) g.top = 0; follow(s, c, g); if (!g.sl && !g.tp && !g.tr) delete X(s).g[c]; }; // beim Kauf schon überholte Kurse fallen weg
  // Position ändern, Rückgabe wie wrong
  function protect(s, id, o) { const p = X(s).pos.find(p => p.id == id); if (!p) return 'weg'; const sl = lim(o.sl, 0, 1e4), tp = lim(o.tp, 0, 1e4), w = wrong(p.dir, P(s, p.c), sl, tp, liqAt(p)); if (!w) { Object.assign(p, { sl, tp, ...trail(o, p) }); zieh(s, p, P(s, p.c)); } return w; }
  // Was löst bei g zwischen lo und hi aus? { why, at Schwelle } oder null. Trifft beides zu, gilt das Schlechtere
  function loest(g, lo, hi, ko = 0) {
    const D = g.dir || 1, bad = D > 0 ? lo : hi, good = D > 0 ? hi : lo, tl = trailAt(g), st = tl && (!g.sl || D * (tl - g.sl) > 0) ? tl : g.sl; if (st && D * (bad - st) <= 0 && !(ko && D * (st - ko) <= 0)) return { why: st == tl ? 'trail' : 'sl', at: st };
    if (ko && D * (bad - ko) <= 0) return { why: 'liq', at: ko }; if (g.tp && D * (good - g.tp) >= 0) return { why: 'tp', at: g.tp }; return null;
  }

  // Sparplan: v = { e €, iv } oder null
  const setPlan = (s, c, v) => { if (v && v.e >= 1 && Z.iv[v.iv]) X(s).plan[c] = { e: Math.min(E.MAX, v.e), iv: v.iv, t: E.jetzt() + Z.iv[v.iv] }; else delete X(s).plan[c]; };

  // ---------- Kerzen ----------
  const r4 = v => +v.toPrecision(6);
  function candle(l, p, neu, max) { p = r4(p); const n = l.length; if (!n || neu) { const o = n ? l[n - 1] : p; l.push(Math.max(o, p), Math.min(o, p), p); if (l.length > max * 3) l.splice(0, 3); } else { if (p > l[n - 3]) l[n - 3] = p; if (p < l[n - 2]) l[n - 2] = p; l[n - 1] = p; } }
  // Alle Zeiträume sind Ausschnitte desselben Verlaufs. Fehlt einer Reihe ein Stück (neuer Stand, neue Währung), wird davor ein einziger Verlauf erwürfelt und auf alle Reihen verteilt. Danach wachsen sie mit jedem Schritt gemeinsam weiter
  const full = (l, t) => l[t].length >= Z.tiers[t][1] * 3, open1 = (x, t) => (x.n - 1) % Z.tiers[t][0] + 1; // Alter der offenen Kerze in Schritten
  const age = (x, l, t) => l[t].length ? (l[t].length / 3 - 1) * Z.tiers[t][0] + open1(x, t) : 0;
  function parts(x, l, t) { const n = l[t].length / 3, len = Z.tiers[t][0], el = open1(x, t), r = []; for (let j = n - 1; j >= 0; j--) { const a = j == n - 1 ? 0 : el + (n - 2 - j) * len; r.push([a, j == n - 1 ? el : a + len, l[t][j * 3], l[t][j * 3 + 1], l[t][j * 3 + 2]]); } return r; } // [jüngeres, älteres Ende, hoch, tief, schluss], jüngste zuerst
  function fill(s, rnd = Math.random) {
    const x = X(s), T = Object.keys(Z.tiers), todo = x.k.map((l, i) => E.tradable(s, i) && !T.every(t => full(l, t))); if (!todo.some(Boolean)) return;
    const P = x.k.map((l, i) => { const t = T.reduce((b, t) => age(x, l, t) > age(x, l, b) ? t : b, 'a'); return { t, old: age(x, l, t), p: l[t].length ? l[t][2] : s.market[i].p }; }), R = E.past(s, P.map(q => q.p), rnd);
    todo.forEach((on, i) => {
      if (!on) return; const l = x.k[i], q = P[i], seg = parts(x, l, q.t), r = R.p[i]; for (let j = 1; j < r.length; j++) seg.push([q.old + R.t[j - 1] / 2, q.old + R.t[j] / 2, Math.max(r[j], r[j - 1]), Math.min(r[j], r[j - 1]), r[j - 1]]);
      const add = {}; for (const t of T) {
        const [len, max] = Z.tiers[t], neu = []; let a = age(x, l, t), k = 0; for (let n = l[t].length / 3; n < max; n++) {
          const b = a || !open1(x, t) ? a + len : open1(x, t); while (k < seg.length - 1 && (seg[k][0] + seg[k][1]) / 2 < a) k++; const c = seg[k][4]; let h = c, lo = c; for (; k < seg.length - 1 && (seg[k][0] + seg[k][1]) / 2 < b; k++) { h = Math.max(h, seg[k][2]); lo = Math.min(lo, seg[k][3]); }
          const o = seg[k][4]; neu.push([r4(Math.max(h, o)), r4(Math.min(lo, o)), r4(c)]); a = b; }
        add[t] = neu.reverse().flat(); }
      for (const t of T) l[t] = [...add[t], ...l[t]]; });
  }

  function step(s, d, rnd, emit, n = 1, HL = null) {
    const x = X(s); if (n == 1) fill(s, rnd);
    for (let i = 0; i < N; i++) if (E.tradable(s, i)) for (const t in Z.tiers) {
      const l = x.k[i][t], len = Z.tiers[t][0], neu = x.n % len == 0; if (len < n) { l.length = 0; continue; } // feiner als der Zeitschritt: entsteht danach neu
      if (n == 1 && neu && l.length >= Z.tiers[t][1] * 3) merke(s, i, t, x.n / len - l.length / 3, l); candle(l, P(s, i), neu, Z.tiers[t][1]); if (HL && l.length) { const j = l.length; l[j - 3] = Math.max(l[j - 3], r4(HL.h[i])); l[j - 2] = Math.min(l[j - 2], r4(HL.l[i])); }
    } x.n += n;
    if (n == 1) for (let i = 0; i < N; i++) if (!C(i).fix && buch(s)[i].alt.s) merke(s, i, 's', x.n - 1, [P(s, i), P(s, i), P(s, i)]);
    // Ausführung eines Stopps zur Schwelle at: im Spiel zum jetzigen Kurs, auch wenn er schon dahinter liegt, beim Nachholen zur Schwelle, außer der Kurs ist abgestürzt
    const lo = c => HL ? HL.l[c] : P(s, c), hi = c => HL ? HL.h[c] : P(s, c), stopp = (c, D, at, e) => (HL ? HL.x[c] && D * (HL.x[c] - at) < 0 ? HL.x[c] : at : D * (P(s, c) - at) < 0 ? P(s, c) : at) * (1 - D * slip(d, c, e));
    for (const p of [...x.pos]) {
      if (!HL) zieh(s, p, P(s, p.c)); let l = loest(p, lo(p.c), hi(p.c), liqAt(p)); if (HL && !l) { zieh(s, p, p.dir > 0 ? hi(p.c) : lo(p.c)); l = loest(p, P(s, p.c), P(s, p.c), 0); } if (!l) continue;
      const out = l.why == 'liq' ? 0 : l.why == 'tp' ? l.at : stopp(p.c, p.dir, l.at, size(p)); emit('trade', close(s, d, p.id, l.why, l.why == 'sl' || l.why == 'trail' ? Math.max(0, p.dir * (1 - out / l.at)) : 0, 1, out, l.why == 'tp'));
    }
    for (const c in x.g) {
      const g = x.g[c]; if (!HL) follow(s, +c, g); if (!(s.wallet[c] > 0)) continue; let l = loest(g, lo(c), hi(c)); if (HL && !l) { zieh(s, g, hi(c)); l = loest(g, P(s, c), P(s, c)); } if (!l) continue;
      const v = E.holdVal(s, +c), out = l.why == 'tp' ? l.at : stopp(+c, 1, l.at, v), r = E.sellCoin(s, d, +c, 1, out, spotFee(d, l.why == 'tp')); delete x.g[c]; emit('trade', { c: +c, dir: 1, spot: 1, e: r.e, win: r.win, why: l.why, gap: l.why == 'tp' ? 0 : Math.max(0, 1 - out / l.at) });
    }
    for (const o of [...x.ord]) {
      const up = kauft(o.k) == (o.typ == 'stop'); if (up ? hi(o.c) < o.at : lo(o.c) > o.at) continue; weg(s, o.id); const D = kauft(o.k) ? 1 : -1, stop = o.typ == 'stop', lev = o.lev, e = o.k == 'long' || o.k == 'short' ? o.e / (1 + lev * feeOf(d)) : o.e;
      const at = stop ? stopp(o.c, -D, o.at, o.k == 'sell' ? o.q * E.price(s, o.c) : e * lev) : o.at, r = fire(s, d, { ...o, e }, at, !stop); emit('trade', { why: 'order', typ: kind(o), c: o.c, k: o.k, lev, ok: !!r, e: r ? r.e : 0, win: r ? r.win : undefined });
    }
    const now = E.jetzt(), slot = Math.floor(now / H8); if (!x.fz) x.fz = slot; else if (slot > x.fz) { const z = Math.min(slot - x.fz, 3); x.fz = slot; for (const p of x.pos) { const v = z * p.dir * fundRate(s, p.c) * size(p) * P(s, p.c) / p.en; p.f += v; if (Math.abs(v) >= .01) emit('trade', { why: 'fund', c: p.c, dir: p.dir, lev: p.lev, e: -v }); } }
    for (const c in x.plan) { const q = x.plan[c]; if (now < q.t) continue; q.t += Z.iv[q.iv]; if (q.t < now) q.t = now + Z.iv[q.iv]; const e = s.eur >= q.e ? E.buyCoin(s, d, +c, q.e, fill1(s, d, +c, 1, q.e), spotFee(d)) : 0; if (e) renew(s, +c); emit('trade', { why: 'plan', c: +c, ok: !!e, e }); }
  }
  E.ext.bound = bound; E.ext.vergiss = s => vergiss(s);
  E.use({
    id: 'trade', fresh, market: step,
    revalue(x, n) { for (const p of x.pos || []) { p.m = n(p.m); p.fee = n(p.fee); p.f = n(p.f); } for (const l of x.log || []) l.win = n(l.win); if (x.st) { x.st.sum = n(x.st.sum); x.st.best = n(x.st.best); } },
    fork: a => ({ ...fresh(), k: a.k, n: a.n, fz: a.fz }),                        // der Markt läuft weiter, Positionen und Orders sind verkauft
    // Stände bis Version 67: Damals stiegen die Kurse mit dem Spielfortschritt auf ein Vielfaches. Jede Währung wird auf ihren normalen Kurs zurückgesetzt, die Menge entsprechend umgerechnet: der Wert bleibt gleich, auch bei offenen Trades. Alte Orders hatten kein Geld gebunden und fallen weg
    nach(s) {
      const x = X(s), k = s.x.contacts; if (!x || !x.alt) return; let e = 0; const sell = E.derive(s).sell, F = s.market.map(m => m.p), teil = (o, c, ...q) => { for (const j of q) if (o[j]) o[j] /= F[c]; };
      for (const p of x.alt.hebel) { const m = lim(p.m, 0, E.MAX), w = Math.max(0, m * Math.min(10, p.lev) * (p.dir < 0 ? -1 : 1) * (F[p.c] / p.en - 1) - lim(p.hold, 0, E.MAX)); e += m + lim(p.fee, 0, E.MAX) + w; for (const j of ['free', 'run', 'life', 'tradeSum']) s[j] = Math.min(E.MAX, s[j] + w); }
      s.eur = Math.min(E.MAX, s.eur + e); for (const p of x.pos) teil(p, p.c, 'en', 'sl', 'tp'); for (const c in x.g) teil(x.g[c], c, 'sl', 'tp', 'on', 'top'); for (const p of s.x.bot?.pos || []) teil(p, p.c, 'en'); if (s.tip) teil(s.tip, s.tip.c, 'to', 'say');
      s.market = s.market.map((m, i) => { if (C(i).fix) return m; s.wallet[i] *= F[i] * sell; const g = (((i * 7919 + 13) % 21) - 10) * .012 * C(i).tag * 8, p = Math.exp(g); s.wallet[i] /= p; for (const o of [...x.pos, ...(s.x.bot?.pos || [])]) if (o.c == i) for (const j of ['en', 'sl', 'tp']) if (o[j]) o[j] *= p; if (x.g[i]) for (const j of ['sl', 'tp', 'on', 'top']) if (x.g[i][j]) x.g[i][j] *= p; if (s.tip?.c == i) { s.tip.to *= p; s.tip.say *= p; } return { p, g: 0, v: 0, q: 0, f: 0, pu: 0, pt: 0, sag: 0, tr: 0, h: [], a: p, ath: p }; });
      if (k) k.boerse = 1 + (x.alt.ord ? 2 : 0) + (x.alt.plan ? 4 : 0); delete x.alt;
    },
    load(o) {
      const f = fresh(), K = [1e-5, 1e3], coin = v => Number.isInteger(v) && v >= 0 && v < N && !C(v).fix, arr = v => Array.isArray(v) ? v.filter(q => q && typeof q == 'object' && coin(q.c)) : [], id = v => Math.floor(lim(v, 1, 1e12, 1)), kurs = v => lim(v, 0, 1e4), alt = o.v !== 2, hebel = p => alt && p.lev > 1;
      const zug = q => q.tr > 0 ? { tr: lim(q.tr, ...TR), on: kurs(q.on), top: kurs(q.top) } : { tr: 0, on: 0, top: 0 };
      f.pos = arr(o.pos).filter(p => !hebel(p) && p.en > 0 && p.m > 0).slice(0, Z.maxPos).map(p => ({ id: id(p.id), c: p.c, dir: p.dir < 0 ? -1 : 1, lev: alt ? 1 : Math.round(lim(p.lev, 1, C(p.c).lev, 1)), m: lim(p.m, 0, E.MAX), en: lim(p.en, ...K, 1), fee: lim(p.fee, 0, E.MAX), f: lim(p.f, -E.MAX, E.MAX), sl: kurs(p.sl), tp: kurs(p.tp), ...(alt ? zug({}) : zug(p)) }));
      if (!alt) f.ord = arr(o.ord).filter(q => ['buy', 'sell', 'long', 'short'].includes(q.k) && q.at > 0 && (q.k == 'sell' ? q.q > 0 : q.e > 0)).slice(0, Z.maxOrd).map(q => ({ id: id(q.id), c: q.c, k: q.k, typ: q.typ == 'stop' ? 'stop' : 'limit', at: lim(q.at, ...K, 1), e: lim(q.e, 0, E.MAX), q: lim(q.q, 0, 1e24), lev: Math.round(lim(q.lev, 1, C(q.c).lev, 1)), sl: kurs(q.sl), tp: kurs(q.tp), tr: q.tr > 0 ? lim(q.tr, ...TR) : 0, on: kurs(q.on) }));
      f.risk = o.risk === true; for (const c in o.g || {}) { const g = o.g[c]; if (coin(+c) && g && (!alt || g.abs) && (g.sl > 0 || g.tp > 0 || g.tr > 0)) f.g[c] = { sl: kurs(g.sl), tp: kurs(g.tp), ...zug(g) }; }
      if (!alt) for (const c in o.plan || {}) { const q = o.plan[c]; if (coin(+c) && q && q.e >= 1 && Z.iv[q.iv]) f.plan[c] = { e: lim(q.e, 1, E.MAX), iv: q.iv, t: lim(q.t, 0, 1e14) }; }
      f.id = id(o.id); f.log = arr(o.log).slice(0, 20).map(l => ({ id: id(l.id), pid: id(l.pid), c: l.c, dir: l.dir < 0 ? -1 : 1, lev: Math.round(lim(l.lev, 1, 125, 1)), m: lim(l.m, 0, E.MAX), win: lim(l.win, -E.MAX, E.MAX), why: String(l.why || '').slice(0, 8), t: lim(l.t, 0, 1e14) })); for (const q of [...f.pos, ...f.ord, ...f.log]) f.id = Math.max(f.id, q.id + 1); for (const k in f.st) f.st[k] = lim(o.st?.[k], -E.MAX, E.MAX);
      if (alt) { f.alt = { hebel: arr(o.pos).filter(p => hebel(p) && p.en > 0 && p.m > 0).slice(0, 8), ord: arr(o.ord).length, plan: Object.values(o.plan || {}).filter(v => v > 0).length }; return f; } // alte Kerzen passen nicht mehr, der Verlauf entsteht neu
      f.fz = Math.floor(lim(o.fz, 0, 1e9)); f.k = f.k.map((_, i) => { const r = empty(); for (const t in r) { const l = o.k?.[i]?.[t]; if (Array.isArray(l) && l.length % 3 == 0 && l.length <= Z.tiers[t][1] * 3 && l.every(v => typeof v == 'number' && v > 0 && v < 1e3)) r[t] = l; } return r; });
      f.n = Math.floor(lim(o.n, 0, 1e12)); return f;
    },
  });
  // Kerzen für die Anzeige: tier, wie viele zusammenfassen. Rückgabe: [{ o, h, l, c, ago (Ende, Sekunden), len }]
  function candles(s, i, t, group = 1, count = 999) {
    if (!full(X(s).k[i], t)) fill(s); const l = X(s).k[i][t], n = l.length / 3, len = Z.tiers[t][0] * 2, el = (((X(s).n - 1) % Z.tiers[t][0]) + 1) * 2, r = []; // el = Alter der offenen Kerze
    const shift = Math.floor((X(s).n - 1) / Z.tiers[t][0]) + 1 - n; // feste Einteilung, damit die Gruppen nicht springen
    for (let j = 0; j < n; j++) { const h = l[j * 3], lo = l[j * 3 + 1], c = l[j * 3 + 2], ago = j == n - 1 ? 0 : (n - 2 - j) * len + el, g = r[r.length - 1]; if (g && Math.floor((j + shift) / group) == g.k) { g.h = Math.max(g.h, h); g.l = Math.min(g.l, lo); g.c = c; g.ago = ago; g.j++; } else r.push({ o: j ? l[j * 3 - 1] : c, h, l: lo, c, ago, k: Math.floor((j + shift) / group), j: 1 }); }
    for (const g of r) g.len = g.ago ? g.j * len : (g.j - 1) * len + el; return r.slice(-count);
  }
  // Gesamter Verlauf: die Jahreskerzen, davor E.history bis zum Starttag. Kerzen wie bei candles, die alten aus je n Stützpunkten
  function all(s, i, now = Date.now()) {
    const y = candles(s, i, 'f'), edge = y[0].ago + y[0].len, v = E.history({ market: { [i]: { p: y[0].o } } }, i, now - edge * 1e3), r = []; for (let j = 0; j + 1 < v.length; j += 3) { const q = v.slice(j, j + 4), p = q.map(e => e[1]), e = q[q.length - 1]; r.push({ o: p[0], h: Math.max(...p), l: Math.min(...p), c: e[1], ago: (now - e[0]) / 1e3, len: (e[0] - q[0][0]) / 1e3 }); } return [...r, ...y];
  }

  // ---------- Verlauf zum Blättern ----------
  // reihe() liefert jeden Abschnitt vom echten Starttag der Währung bis jetzt in jeder Auflösung. Zeiten sind Schritte zu 2 s (x.n = jetzt, davor auch negativ).
  // Gespeichert ist je Reihe nur ihr jüngstes Stück. Davor gilt die nächstgröbere Kerze, in kleinere zerlegt: gleiche Eröffnung, gleiches Hoch, Tief und gleicher Schluss, dazwischen erwürfelt, aber an derselben Stelle immer gleich.
  // Was während des Spielens aus einer Reihe herausfällt, bleibt bis zum Schließen im Speicher (alt), damit eben Gesehenes genau bleibt. Nichts davon kommt in den Spielstand
  const LV = ['s', ...Object.keys(Z.tiers)], LEN = { s: 1 }, KEEP = 7200, books = new WeakMap(); for (const t in Z.tiers) LEN[t] = Z.tiers[t][0];
  function buch(s) { let b = books.get(X(s)); if (!b) books.set(X(s), b = E.COINS.map(() => ({ alt: {}, neu: new Map(), fest: new Map(), ur: null }))); return b; }
  function merke(s, i, t, k, l) { const a = buch(s)[i].alt; let q = a[t]; if (!q || q.k + q.v.length / 3 != k) q = a[t] = { k, v: [] }; q.v.push(l[0], l[1], l[2]); if (q.v.length > KEEP * 3.3) { q.v.splice(0, KEEP * .3 * 3); q.k += KEEP * .3; } }
  function fein(s, i) { const a = buch(s)[i].alt, h = s.market[i].h; return a.s || (a.s = { k: X(s).n - h.length, v: h.flatMap(p => [p, p, p]) }); } // 2-Sekunden-Schritte
  const erste = (s, i, t) => Math.floor((X(s).n - 1) / LEN[t]) + 1 - X(s).k[i][t].length / 3; // Nummer der ältesten gespeicherten Kerze
  const abhier = (s, i, t) => { if (t == 's') return fein(s, i).k; const k = erste(s, i, t), q = buch(s)[i].alt[t]; return q && q.k + q.v.length / 3 == k ? q.k : k; };
  function echt(s, i, t, k) { const q = buch(s)[i].alt[t], k0 = t == 's' ? Infinity : erste(s, i, t), v = k < k0 ? q.v : X(s).k[i][t], j = (k < k0 ? k - q.k : k - k0) * 3; return { h: v[j], l: v[j + 1], c: v[j + 2] }; }
  function wuerfel(...q) { let z = q.reduce((a, v) => Math.imul(a ^ v, 0x9E3779B1) ^ (a >>> 15), 0x2545F491); return () => { z = z + 0x6D2B79F5 | 0; let t = Math.imul(z ^ z >>> 15, 1 | z); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  // Zerlegt eine Kerze in m kleinere, die bei `end` aufhören. top, low: muss das Hoch, das Tief darin vorkommen?
  function teile(q, m, end, top, low, rnd) {
    const a = Math.log(q.o), e = Math.log(end), hi = Math.max(Math.log(q.h), a, e), lo = Math.min(Math.log(q.l), a, e), w = [0]; for (let j = 0; j < m; j++) w.push(w[j] + rnd() + rnd() + rnd() - 1.5);
    const b = w.map((v, j) => v - w[m] * j / m), S = Math.max(...b) - Math.min(...b), f = S > 0 ? (hi - lo - .6 * Math.abs(e - a)) / S : 0, wick = (hi - lo) / Math.sqrt(m) * .3;
    const y = b.map((v, j) => { let p = a + (e - a) * j / m + v * f; if (p > hi) p = 2 * hi - p; if (p < lo) p = 2 * lo - p; return Math.min(hi, Math.max(lo, p)); }), r = [];
    for (let j = 0; j < m; j++) r.push({ o: y[j], c: y[j + 1], h: Math.min(hi, Math.max(y[j], y[j + 1]) + rnd() * wick), l: Math.max(lo, Math.min(y[j], y[j + 1]) - rnd() * wick) });
    if (top) r.reduce((x, k) => k.h > x.h ? k : x).h = hi; if (low) r.reduce((x, k) => k.l < x.l ? k : x).l = lo; return r.map(k => ({ o: Math.exp(k.o), h: Math.exp(k.h), l: Math.exp(k.l), c: Math.exp(k.c) }));
  }
  function urzeit(s, i, k) { // vor der ältesten Reihe: derselbe Verlauf wie in all(), auf Kerzen zu 8 Tagen verteilt
    const B = buch(s)[i], k0 = abhier(s, i, 'f'), len = LEN.f; if (!B.ur || B.ur.k != k0) { const t = Date.now() - (X(s).n - k0 * len) * 2e3; B.ur = { k: k0, v: E.history({ market: { [i]: { p: kerze(s, i, 'f', k0).o } } }, i, t).map(([ms, p]) => [(ms - t) / 2e3 / len, Math.log(p)]) }; }
    const v = B.ur.v, amp = .05 * (.3 + .7 * E.COINS[i].vol), at = n => { const d = n - k0; let j = v.findIndex(q => q[0] >= d); if (j < 0) j = v.length - 1; if (!j) return v[0][1]; const [a, p] = v[j - 1], [b, q] = v[j]; return p + (q - p) * Math.min(1, (d - a) / (b - a)) + (wuerfel(i, 99, n)() * 2 - 1) * amp * Math.min(1, -d / 3); };
    const o = at(k), c = at(k + 1), rnd = wuerfel(i, 98, k); return { o: Math.exp(o), c: Math.exp(c), h: Math.exp(Math.max(o, c) + rnd() * amp), l: Math.exp(Math.min(o, c) - rnd() * amp) };
  }
  function kerze(s, i, t, k) {
    const k0 = abhier(s, i, t), n = X(s).n; if (k >= k0 && k * LEN[t] < n) { const q = echt(s, i, t, k), o = k > k0 ? echt(s, i, t, k - 1).c : q.c; return { o, h: Math.max(o, q.h), l: Math.min(o, q.l), c: q.c }; }
    const up = LV[LV.indexOf(t) + 1]; if (!up) return urzeit(s, i, k);
    const g = LEN[up] / LEN[t], P = Math.floor(k / g), m = Math.min(g, k0 - P * g), M = buch(s)[i].neu, id = `${t}${P}:${m}`; let r = M.get(id);
    if (!r) { // reicht das Gespeicherte in diese Kerze hinein, endet das Erwürfelte genau dort
      const q = kerze(s, i, up, P); let end = q.c, top = true, low = true; for (let j = k0; j < (P + 1) * g && j * LEN[t] < n; j++) { const e = echt(s, i, t, j); if (j == k0) end = e.c; if (e.h >= q.h * .999) top = false; if (e.l <= q.l * 1.001) low = false; }
      r = teile(q, m, end, top, low, wuerfel(i, LV.indexOf(t), P)); if (M.size > 5000) M.clear(); M.set(id, r);
    } return r[k - P * g];
  }
  // Kerzen der Reihe t, je `group` zusammengefasst, die den Abschnitt von..bis berühren: [{ o, h, l, c, a, b }], a und b = Anfang und Ende in Schritten
  function reihe(s, i, t, group, von, bis) {
    const x = X(s), len = LEN[t], G = len * group, r = []; if (!Object.keys(Z.tiers).every(t => full(x.k[i], t))) fill(s);
    for (let j = Math.floor(von / G); j * G < Math.min(x.n, bis); j++) { let q = null; for (let k = j * group; k < (j + 1) * group && k * len < x.n; k++) { const e = kerze(s, i, t, k); if (q) { q.h = Math.max(q.h, e.h); q.l = Math.min(q.l, e.l); q.c = e.c; } else q = { ...e, a: j * G, b: Math.min(x.n, (j + 1) * G) }; } r.push(q); } return r;
  }
  // Eine Kerze aus den Stücken k0 bis k1 (ohne k1) der Reihe t, null wenn dort noch nichts war. Abgeschlossene merkt sich `fest`
  function buendel(s, i, t, k0, k1) {
    const x = X(s), len = LEN[t], zu = k1 * len <= x.n, M = buch(s)[i].fest, id = `${t}${k0}:${k1}`; let q = zu ? M.get(id) : null; if (q) return q; if (!Object.keys(Z.tiers).every(t => full(x.k[i], t))) fill(s);
    for (let k = k0; k < k1 && k * len < x.n; k++) { const e = kerze(s, i, t, k); if (q) { q.h = Math.max(q.h, e.h); q.l = Math.min(q.l, e.l); q.c = e.c; } else q = { ...e }; }
    if (zu) { if (M.size > 5000) M.clear(); M.set(id, q); } return q;
  }
  const vergiss = s => books.delete(X(s)); // nach dem Nachholen einer Abwesenheit gilt nur noch, was gespeichert ist
  return { Z, TR, LEN, reihe, buendel, vergiss, tipped, bound, cap, slip, half, fill1, feeOf, spotFee, book, tag, fundRate, fundIn, size, levs, pnl, pnlAt, exitAt, net, liqAt, room, open, close, order, seite, kind, kauft, gebunden, frei, fire, cancel, setPlan, setGuard, renew, stopAt, goalAt, trailAt, protect, wrong, candles, all };
})();
if (typeof globalThis != 'undefined') globalThis.Trade = Trade;
