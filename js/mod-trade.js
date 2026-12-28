/* Handel für Fortgeschrittene (kein DOM): Long und Short mit Hebel, Stop-Loss, Gewinnziel, Nachzieh-Stop, Aufträge bei Wunschkurs, Sparplan, Kerzen für die Charts.
   Zustand s.x.trade = { pos, ord, g:{Währung: {sl, tp, tr, ref, top}} (Bestand automatisch verkaufen), plan:{Währung: Anteil des Geldes je Minute}, log, st:{n,won,sum,best}, id, n (Schritte zu 2 s), k:[je Währung {a,b,c}] }.
   Kerzen: flache Listen [hoch, tief, schluss, ...] als Kursfaktor (wie m.p), die letzte ist noch offen. Eröffnung = Schluss der Kerze davor.
   Eine Position belegt das Handelslimit mit ihrer ganzen Größe (Einsatz mal Hebel): Hebel spart Geld, hebt aber nicht das Limit. */
const Trade = (() => {
  const Z = {
    lev: [1, 2, 3, 5, 10], maxPos: 8, maxOrd: 8, fee: .25, // Gebühr einer Position: dieser Anteil der Handelsgebühr auf die ganze Größe, beim Öffnen und beim Schließen
    plans: [0, .01, .02, .05, .1],
    liq: .9,                                     // Zwangsschluss, wenn so viel vom Einsatz weg ist
    tiers: { a: [5, 96], b: [60, 120], c: [600, 72] }, // Kerzenlänge in Schritten zu 2 s, Anzahl: 10 s, 2 min, 20 min
  };
  const N = E.COINS.length, lim = (v, lo, hi, z = 0) => typeof v == 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : z, X = s => s.x.trade;
  const empty = () => ({ a: [], b: [], c: [] }), fresh = () => ({ pos: [], ord: [], g: {}, plan: {}, log: [], st: { n: 0, won: 0, sum: 0, best: 0 }, id: 1, n: 0, k: E.COINS.map(empty) });
  const size = p => p.m * p.lev, bound = (s, i) => { const x = X(s); let r = 0; if (x) for (const p of x.pos) if (p.c == i) r += size(p); return r; };
  const maxLev = s => s.maxLoc >= 3 || s.forks ? 10 : s.maxLoc >= 2 ? 5 : 3, feeOf = d => d.fee * Z.fee;
  const pnl = (s, p) => Math.max(-p.m, size(p) * p.dir * (s.market[p.c].p / p.en - 1));
  const net = (s, d, p) => { const w = pnl(s, p); return Math.max(0, p.m + w - (size(p) + Math.max(0, p.dir * w)) * feeOf(d)); }; // was beim Schließen herauskommt
  const liqAt = p => p.en * (1 - p.dir * Z.liq / p.lev);
  // höchster Einsatz für eine neue Position
  const room = (s, d, c, lev) => Math.max(0, Math.min(s.eur / (1 + lev * feeOf(d)), (d.tradeCap - s.paid[c] - bound(s, c)) / lev));
  // o = { c, dir 1|-1, lev, e Einsatz, sl, tp Anteil vom Einsatz (0 = aus), tr Nachziehen }
  function open(s, d, o) {
    const x = X(s), lev = Math.min(maxLev(s), Z.lev.includes(o.lev) ? o.lev : 1), m = Math.min(+o.e || 0, room(s, d, o.c, lev)); if (!(m >= .01) || !E.tradable(s, o.c) || x.pos.length >= Z.maxPos) return null;
    const en = s.market[o.c].p, fee = m * lev * feeOf(d), dir = o.dir < 0 ? -1 : 1, at = v => en * (1 + dir * v / lev); s.eur = Math.max(0, s.eur - m - fee);
    const p = { id: x.id++, c: o.c, dir, lev, m, en, fee, sl: o.sl > 0 ? at(-Math.min(Z.liq, o.sl)) : 0, tp: o.tp > 0 && (dir > 0 || o.tp < lev) ? at(o.tp) : 0, tr: o.sl > 0 && o.tr ? Math.min(Z.liq, o.sl) / lev : 0, top: en }; x.pos.push(p); return p;
  }
  function close(s, d, id, why = 'hand') { // Rückgabe: { c, dir, lev, e, win, why } oder null
    const x = X(s), k = x.pos.findIndex(p => p.id == id); if (k < 0) return null; const p = x.pos[k], e = net(s, d, p), win = e - p.m - p.fee; x.pos.splice(k, 1);
    s.eur = Math.min(E.MAX, s.eur + e); if (win > 0) { s.free = Math.min(E.MAX, s.free + win); s.run = Math.min(E.MAX, s.run + win); s.life = Math.min(E.MAX, s.life + win); s.wins++; x.st.won++; } s.tradeSum += win; x.st.n++; x.st.sum += win; x.st.best = Math.max(x.st.best, win);
    const r = { c: p.c, dir: p.dir, lev: p.lev, e, win, m: p.m, why }; x.log.unshift({ c: r.c, dir: r.dir, lev: r.lev, win, why }); x.log.length = Math.min(12, x.log.length); return r;
  }
  // Auftrag: o = { c, k 'buy'|'sell'|'long'|'short', at Kursfaktor, f Anteil des Möglichen, lev, sl, tp, tr }
  function order(s, o) { const x = X(s), p = s.market[o.c].p; if (x.ord.length >= Z.maxOrd || !(o.at > 0) || Math.abs(o.at / p - 1) < .001) return null; const r = { id: x.id++, c: o.c, k: o.k, at: o.at, up: o.at > p, f: lim(o.f, .01, 1, 1), lev: o.lev || 1, sl: o.sl || 0, tp: o.tp || 0, tr: !!o.tr }; x.ord.push(r); return r; }
  const cancel = (s, id) => { const x = X(s), n = x.ord.length; x.ord = x.ord.filter(o => o.id != id); return x.ord.length < n; };
  function fire(s, d, o) { // Rückgabe: { e, win } oder null, wenn gerade nichts ging
    if (o.k == 'buy') { const e = E.buyCoin(s, d, o.c, E.buyRoom(s, d, o.c) * o.f); if (e) renew(s, o.c); return e ? { e } : null; }
    if (o.k == 'sell') { const r = E.sellCoin(s, d, o.c, o.f); return r.e ? r : null; }
    const p = open(s, d, { c: o.c, dir: o.k == 'short' ? -1 : 1, lev: o.lev, e: room(s, d, o.c, Math.min(o.lev, maxLev(s))) * o.f, sl: o.sl, tp: o.tp, tr: o.tr }); return p ? { e: p.m } : null;
  }

  // Stopp und Ziel für den normalen Bestand: sl und tp als Anteil des Kurses, gerechnet ab dem letzten Kauf (ref). Löst einmal aus, dann ist es wieder aus
  const stopAt = g => g.sl ? (g.tr ? g.top : g.ref) * (1 - g.sl) : 0, goalAt = g => g.tp ? g.ref * (1 + g.tp) : 0;
  const renew = (s, c) => { const g = X(s).g[c]; if (g) g.ref = g.top = s.market[c].p; };
  function setGuard(s, c, o) { const x = X(s), p = s.market[c].p; if (o && (o.sl > 0 || o.tp > 0)) x.g[c] = { sl: lim(o.sl, 0, .9), tp: lim(o.tp, 0, 9), tr: !!o.tr && o.sl > 0, ref: p, top: p }; else delete x.g[c]; }
  function guards(s, d, emit) {
    const x = X(s); for (const c in x.g) { const g = x.g[c], p = s.market[c].p; if (!(s.wallet[c] > 0)) { g.ref = g.top = p; continue; } g.top = Math.max(g.top, p);
      const why = g.sl && p <= stopAt(g) ? g.tr && stopAt(g) > g.ref ? 'trail' : 'sl' : g.tp && p >= goalAt(g) ? 'tp' : ''; if (!why) continue; const r = E.sellCoin(s, d, +c, 1); delete x.g[c]; emit('trade', { c: +c, dir: 1, lev: 1, e: r.e, win: r.win, why }); }
  }
  // Stopp und Ziel einer offenen Position ändern (Anteile vom Einsatz wie beim Öffnen). false, wenn der Kurs dort schon vorbei ist
  const cut = p => p.tr ? p.tr * p.lev : p.sl ? p.dir * (1 - p.sl / p.en) * p.lev : 0, goal = p => p.tp ? p.dir * (p.tp / p.en - 1) * p.lev : 0;
  function protect(s, id, o) {
    const p = X(s).pos.find(p => p.id == id); if (!p) return false; const q = s.market[p.c].p, D = p.dir, at = v => p.en * (1 + D * v / p.lev), v = Math.min(Z.liq, o.sl || 0), tr = v && o.tr ? v / p.lev : 0, tp = o.tp > 0 && (D > 0 || o.tp < p.lev) ? at(o.tp) : 0;
    let sl = v ? at(-v) : 0; if (tr) { const n = q * (1 - D * tr); if (D * (n - sl) > 0) sl = n; } if (sl && D * (q - sl) <= 0 || tp && D * (q - tp) >= 0) return false; Object.assign(p, { sl, tp, tr, top: q }); return true;
  }

  const setPlan = (s, c, v) => { if (v > 0) X(s).plan[c] = v; else delete X(s).plan[c]; };

  // ---------- Kerzen ----------
  const r4 = v => +v.toPrecision(4);
  function candle(l, p, neu, max) { p = r4(p); const n = l.length; if (!n || neu) { const o = n ? l[n - 1] : p; l.push(Math.max(o, p), Math.min(o, p), p); if (l.length > max * 3) l.splice(0, 3); } else { if (p > l[n - 3]) l[n - 3] = p; if (p < l[n - 2]) l[n - 2] = p; l[n - 1] = p; } }
  function seed(s, i) { const m = s.market[i], k = X(s).k[i]; if (m.l.length > 4) m.l.forEach((p, j) => candle(k.b, p, j % 4 == 0, 120)); if (m.h.length > 5) m.h.forEach((p, j) => candle(k.a, p, j % 5 == 0, 96)); } // Verlauf aus älteren Ständen übernehmen

  // Fehlt einer Kerzenreihe ein Stück (neuer Stand, neue Währung), wird davor ein passender Verlauf erwürfelt. Alle Zeiträume lesen denselben Verlauf, damit sie zusammenpassen
  const full = (l, t) => l[t].length >= Z.tiers[t][1] * 3;
  function fill(s, rnd = Math.random) {
    const x = X(s), todo = x.k.map((l, i) => E.tradable(s, i) && !(full(l, 'a') && full(l, 'b') && full(l, 'c'))); if (!todo.some(Boolean)) return;
    const S10 = 8640 + 120, age = (t, l) => { const n = l.length / 3, len = Z.tiers[t][0]; return n ? (n - 1) * len + (Math.max(0, x.n - 1) % len) + 1 : 0; }; // Alter des ältesten bekannten Kurses in Schritten zu 2 s
    const P = x.k.map((l, i) => { const t = ['a', 'b', 'c'].reduce((b, t) => age(t, l[t]) > age(b, l[b]) ? t : b, 'a'); return { t, old: age(t, l[t]), p: l[t].length ? l[t][2] : s.market[i].p }; }), R = E.past(s, S10, P.map(q => q.p), rnd);
    todo.forEach((on, i) => { if (!on) return; const l = x.k[i], q = P[i], L = l[q.t], r = R[i];
      const at = st => { // Kurs vor st Schritten: bekannte Kerzen, davor der erwürfelte Verlauf
        if (st >= q.old) return r[Math.max(0, S10 - 1 - Math.round((st - q.old) / 5))]; const len = Z.tiers[q.t][0], n = L.length / 3, el = q.old - (n - 1) * len, j = st < el ? n - 1 : n - 2 - Math.floor((st - el) / len); return L[Math.max(0, j) * 3 + 2]; };
      const add = {}; for (const t in Z.tiers) { const [len, max] = Z.tiers[t], n = l[t].length / 3, neu = []; let a = age(t, l[t]) || 1; for (let j = n; j < max; j++) { const c = at(a), o = at(a + len); let hi = Math.max(o, c), lo = Math.min(o, c); for (let k = 5; k < len; k += 5) { const v = at(a + k); hi = Math.max(hi, v); lo = Math.min(lo, v); } neu.push([r4(hi), r4(lo), r4(c)]); a += len; } add[t] = neu.reverse().flat(); }
      for (const t in add) l[t] = [...add[t], ...l[t]]; });
  }

  function step(s, d, rnd, emit) {
    const x = X(s); if (!x.n) for (let i = 0; i < N; i++) seed(s, i); fill(s, rnd);
    for (let i = 0; i < N; i++) if (E.tradable(s, i)) for (const t in Z.tiers) candle(x.k[i][t], s.market[i].p, x.n % Z.tiers[t][0] == 0, Z.tiers[t][1]); x.n++;
    for (const p of [...x.pos]) {
      const q = s.market[p.c].p, D = p.dir; let why = ''; if (p.tr && D * (q - p.top) > 0) { p.top = q; const n = q * (1 - D * p.tr); if (D * (n - p.sl) > 0) p.sl = n; }
      if (pnl(s, p) <= -p.m * Z.liq) why = 'liq'; else if (p.sl && D * (q - p.sl) <= 0) why = p.tr && D * (p.sl - p.en) > 0 ? 'trail' : 'sl'; else if (p.tp && D * (q - p.tp) >= 0) why = 'tp';
      if (why) emit('trade', close(s, d, p.id, why));
    }
    guards(s, d, emit);
    for (const o of [...x.ord]) { const q = s.market[o.c].p; if (o.up ? q < o.at : q > o.at) continue; cancel(s, o.id); const r = fire(s, d, o); emit('trade', { why: 'order', c: o.c, k: o.k, ok: !!r, e: r ? r.e : 0, win: r ? r.win : undefined }); }
    if (x.n % 30 == 0) for (const c in x.plan) E.buyCoin(s, d, +c, s.eur * x.plan[c]);
  }
  E.ext.bound = bound;
  E.use({
    id: 'trade', fresh, market: step,
    load(o) {
      const f = fresh(), P = [.001, 1e3], coin = v => Number.isInteger(v) && v >= 0 && v < N, arr = v => Array.isArray(v) ? v.filter(q => q && typeof q == 'object' && coin(q.c)) : [], lev = v => Z.lev.includes(v) ? v : 1;
      f.pos = arr(o.pos).filter(p => p.en > 0 && p.m > 0).slice(0, Z.maxPos).map(p => ({ id: Math.floor(lim(p.id, 1, 1e12, 1)), c: p.c, dir: p.dir < 0 ? -1 : 1, lev: lev(p.lev), m: lim(p.m, 0, E.MAX), en: lim(p.en, ...P, 1), fee: lim(p.fee, 0, E.MAX), sl: lim(p.sl, 0, 1e3), tp: lim(p.tp, 0, 1e3), tr: lim(p.tr, 0, 1), top: lim(p.top, ...P, p.en) }));
      f.ord = arr(o.ord).filter(q => ['buy', 'sell', 'long', 'short'].includes(q.k) && q.at > 0).slice(0, Z.maxOrd).map(q => ({ id: Math.floor(lim(q.id, 1, 1e12, 1)), c: q.c, k: q.k, at: lim(q.at, ...P, 1), up: !!q.up, f: lim(q.f, .01, 1, 1), lev: lev(q.lev), sl: lim(q.sl, 0, 1), tp: lim(q.tp, 0, 99), tr: !!q.tr }));
      for (const c in o.g || {}) { const g = o.g[c]; if (coin(+c) && g && (g.sl > 0 || g.tp > 0)) { const ref = lim(g.ref, ...P, 1); f.g[c] = { sl: lim(g.sl, 0, .9), tp: lim(g.tp, 0, 9), tr: !!g.tr, ref, top: lim(g.top, ...P, ref) }; } }
      for (const c in o.plan || {}) if (coin(+c) && Z.plans.includes(o.plan[c]) && o.plan[c]) f.plan[c] = o.plan[c];
      f.id = Math.floor(lim(o.id, 1, 1e12, 1)); for (const q of [...f.pos, ...f.ord]) f.id = Math.max(f.id, q.id + 1);
      f.log = arr(o.log).slice(0, 12).map(l => ({ c: l.c, dir: l.dir < 0 ? -1 : 1, lev: lev(l.lev), win: lim(l.win, -E.MAX, E.MAX), why: String(l.why || '').slice(0, 8) })); for (const k in f.st) f.st[k] = lim(o.st?.[k], -E.MAX, E.MAX);
      f.k = f.k.map((_, i) => { const r = empty(); for (const t in r) { const l = o.k?.[i]?.[t]; if (Array.isArray(l) && l.length % 3 == 0 && l.length <= Z.tiers[t][1] * 3 && l.every(v => typeof v == 'number' && v > 0 && v < 1e3)) r[t] = l; } return r; });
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
  // Woche, Monat, Jahr: der letzte Tag kommt aus den echten Kerzen (Ausreißer gedämpft, ein Spieltag schwankt stärker als sonst ein Monat), alles davor ist erfunden. Das Muster hängt an Uhrzeit und Währung, springt also nicht, und folgt grob der Gesamtansicht (E.history)
  const hash = n => { let t = Math.imul(n ^ n >>> 15, 0x2c1b3c6d); t = Math.imul(t ^ t >>> 12, 0x297a2d39); return ((t ^ t >>> 15) >>> 0) / 2147483648 - 1; };
  const wave = (t, i, o) => { const k = Math.floor(t), f = t - k, u = f * f * (3 - 2 * f), a = j => hash((k + j) * 31 + i * 1009 + o * 7919); return a(0) * (1 - u) + a(1) * u; };
  const WAVES = [[20, .13], [8, .1], [3, .08], [1.2, .055], [.4, .06], [.13, .05]]; // Länge in Tagen, Ausschlag
  function long(s, i, dur, n, now = Date.now()) { // Rückgabe wie candles
    const T = now / 1000, D = 86400, m = s.market[i], amp = .5 + E.COINS[i].vol * .5, soft = v => m.a * (v / m.a) ** .2, day = candles(s, i, 'c').map(q => ({ ...q, o: soft(q.o), h: soft(q.h), l: soft(q.l), c: soft(q.c) })), first = day[0], edge = first.ago + first.len, hist = E.history({ market: { [i]: { p: m.a } } }, i, now), step = (hist[1][0] - hist[0][0]) / 1000;
    const raw = ago => { const x = Math.max(0, hist.length - 1 - ago / step), k = Math.min(hist.length - 2, Math.floor(x)), f = x - k; let v = Math.log(hist[k][1]) * (1 - f) + Math.log(hist[k + 1][1]) * f; WAVES.forEach(([l, a], o) => { v += wave((T - ago) / D / l, i, o) * a * amp; }); return v; };
    const gap = Math.log(first.o) - raw(edge), at = ago => { if (ago >= edge) return Math.exp(raw(ago) + gap * Math.exp((edge - ago) / (4 * D))); for (let j = day.length - 1; j >= 0; j--) if (ago < day[j].ago + day[j].len) return ago <= day[j].ago ? day[j].c : day[j].o; return first.o; };
    const len = dur / n, r = []; let end = 0, a = T % len || len, c = m.p; for (let j = 0; j < n; j++) { const o = at(a); let h = Math.max(o, c), l = Math.min(o, c); for (let q = 1; q < 8; q++) { const v = at(end + (a - end) * q / 8); h = Math.max(h, v); l = Math.min(l, v); } if (end < edge) for (const w of day) { const t = w.ago + w.len / 2; if (t >= end && t < a) { h = Math.max(h, w.h); l = Math.min(l, w.l); } } r.push({ o, h, l, c, ago: end, len: a - end }); end = a; a += len; c = o; }
    return r.reverse();
  }
  return { Z, bound, size, maxLev, feeOf, pnl, net, liqAt, room, open, close, order, cancel, setPlan, setGuard, renew, stopAt, goalAt, protect, cut, goal, candles, long };
})();
if (typeof globalThis != 'undefined') globalThis.Trade = Trade;
