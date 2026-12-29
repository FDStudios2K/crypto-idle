/* Handel für Fortgeschrittene (kein DOM): Long und Short, Stop-Loss und Take-Profit, Limit- und Stop-Orders, Sparplan, Kerzen für die Charts.
   Zustand s.x.trade = { pos, ord, g:{Währung: {sl, tp, tr, on, top, abs}} (Bestand automatisch verkaufen, Kursfaktoren; tr, on, top siehe Trailing-Stop), plan:{Währung: Anteil des Geldes je Minute}, log, st:{n,won,sum,best}, id, n (Schritte zu 2 s), k:[je Währung {a bis f}] }.
   Kerzen: flache Listen [hoch, tief, schluss, ...] als Kursfaktor (wie m.p), die letzte ist noch offen. Eröffnung = Schluss der Kerze davor.
   Long und Short belegen das Handelslimit mit ihrem Einsatz. Einen Hebel gibt es seit Version 66 nicht mehr (Wunsch vom 29.12.2026), alte Hebel-Trades zahlt nach() beim Laden aus.
   Volles Risiko (risk, nur auf Wunsch): Long und Short dürfen über das Limit, offene Einsätze zusammen bis Z.all des Geldes. Bei einer Währung mit laufendem Insider-Tipp gilt weiter das normale Limit.
   Mehr als der Einsatz ist nie weg. */
const Trade = (() => {
  const Z = {
    maxPos: 8, maxOrd: 8, fee: .25, // Gebühr einer Position: dieser Anteil der Handelsgebühr auf den Einsatz, beim Öffnen und beim Schließen
    all: .5,
    plans: [0, .01, .02, .05, .1],
    liq: .75,                                     // K.O., wenn so viel vom Einsatz weg ist: dann ist der ganze Einsatz verloren
    tiers: { a: [5, 96], b: [60, 120], c: [600, 73], d: [7200, 43], e: [28800, 46], f: [345600, 47] }, // Kerzenlänge in Schritten zu 2 s, Anzahl: 10 s, 2 min, 20 min, 4 Std., 16 Std., 8 Tage. Jede ist ein Vielfaches der davor, damit Hochs und Tiefs genau gleich sind
  };
  const N = E.COINS.length, lim = (v, lo, hi, z = 0) => typeof v == 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : z, X = s => s.x.trade;
  const empty = () => ({ a: [], b: [], c: [], d: [], e: [], f: [] }), fresh = () => ({ pos: [], ord: [], g: {}, plan: {}, risk: false, log: [], st: { n: 0, won: 0, sum: 0, best: 0 }, id: 1, n: 0, k: E.COINS.map(empty) });
  const bound = (s, i) => { const x = X(s); let r = 0; if (x) for (const p of x.pos) if (p.c == i) r += p.m; return r; };
  const feeOf = d => d.fee * Z.fee;
  const pnl = (s, p) => Math.max(-p.m, p.m * p.dir * (s.market[p.c].p / p.en - 1));
  const net = (s, d, p) => { const w = pnl(s, p); return Math.max(0, p.m + w - (p.m + Math.max(0, p.dir * w)) * feeOf(d)); }; // was beim Schließen herauskommt
  const liqAt = p => p.en * (1 - p.dir * Z.liq);
  // höchster Einsatz für eine neue Position
  const tipped = (s, c) => !!(s.tip && s.tip.lvl && s.tip.c == c);
  function room(s, d, c, risk = X(s).risk) {
    const have = s.eur / (1 + feeOf(d)), norm = Math.min(have, d.tradeCap - s.paid[c] - bound(s, c)); if (!risk || tipped(s, c)) return Math.max(0, norm);
    const used = X(s).pos.reduce((a, p) => a + p.m, 0); return Math.max(0, norm, Math.min(have, (s.eur + used) * Z.all - used));
  }
  // o = { c, dir 1|-1, e Einsatz, slAt, tpAt feste Kurse als Kursfaktor (0 = aus) oder sl, tp als Anteil vom Einsatz, tr Nachziehen }
  function open(s, d, o) {
    const x = X(s), m = Math.min(+o.e || 0, room(s, d, o.c, o.risk)); if (!(m >= .01) || !E.tradable(s, o.c) || x.pos.length >= Z.maxPos) return null;
    const en = s.market[o.c].p, fee = m * feeOf(d), dir = o.dir < 0 ? -1 : 1, at = v => en * (1 + dir * v); s.eur = Math.max(0, s.eur - m - fee);
    const p = { id: x.id++, c: o.c, dir, m, en, fee, sl: o.slAt > 0 ? o.slAt : o.sl > 0 ? at(-Math.min(Z.liq, o.sl)) : 0, tp: o.tpAt > 0 ? o.tpAt : o.tp > 0 && (dir > 0 || o.tp < 1) ? at(o.tp) : 0, tr: o.sl > 0 && o.tr ? Math.min(Z.liq, o.sl) : 0, top: en }; x.pos.push(p); return p;
  }
  function close(s, d, id, why = 'hand', gap = 0) { // Rückgabe: { c, dir, e, win, why, gap } oder null. gap = so viel schlechter als der Stopp war der Kurs
    const x = X(s), k = x.pos.findIndex(p => p.id == id); if (k < 0) return null; const p = x.pos[k], e = why == 'liq' ? 0 : net(s, d, p), win = e - p.m - p.fee; x.pos.splice(k, 1);
    s.eur = Math.min(E.MAX, s.eur + e); if (win > 0) { s.free = Math.min(E.MAX, s.free + win); s.run = Math.min(E.MAX, s.run + win); s.life = Math.min(E.MAX, s.life + win); s.wins++; x.st.won++; } s.tradeSum += win; x.st.n++; x.st.sum += win; x.st.best = Math.max(x.st.best, win);
    const r = { c: p.c, dir: p.dir, e, win, m: p.m, why, gap }; x.log.unshift({ c: r.c, dir: r.dir, win, why }); x.log.length = Math.min(12, x.log.length); return r;
  }
  // Order: o = { c, k 'buy'|'sell'|'long'|'short', at Kursfaktor, f Anteil des Möglichen, sl, tp, tr }
  function order(s, o) { const x = X(s), p = s.market[o.c].p; if (x.ord.length >= Z.maxOrd || !(o.at > 0) || Math.abs(o.at / p - 1) < .001) return null; const r = { id: x.id++, c: o.c, k: o.k, at: o.at, up: o.at > p, f: lim(o.f, .01, 1, 1), sl: o.sl || 0, tp: o.tp || 0, slAt: o.slAt || 0, tpAt: o.tpAt || 0, tr: !!o.tr, risk: x.risk && o.k != 'buy' && o.k != 'sell' }; x.ord.push(r); return r; }
  const kind = o => (o.k == 'buy' || o.k == 'long') == !!o.up ? 'Stop' : 'Limit'; // wie an der Börse: günstiger kaufen oder teurer verkaufen als jetzt = Limit, sonst Stop
  const cancel = (s, id) => { const x = X(s), n = x.ord.length; x.ord = x.ord.filter(o => o.id != id); return x.ord.length < n; };
  function fire(s, d, o) { // Rückgabe: { e, win } oder null, wenn gerade nichts ging
    if (o.k == 'buy') { const e = E.buyCoin(s, d, o.c, E.buyRoom(s, d, o.c) * o.f); if (e) renew(s, o.c); return e ? { e } : null; }
    if (o.k == 'sell') { const r = E.sellCoin(s, d, o.c, o.f); return r.e ? r : null; }
    const p = open(s, d, { c: o.c, dir: o.k == 'short' ? -1 : 1, e: room(s, d, o.c, !!o.risk) * o.f, risk: !!o.risk, sl: o.sl, tp: o.tp, slAt: o.slAt, tpAt: o.tpAt, tr: o.tr }); return p ? { e: p.m } : null;
  }

  // Stop-Loss und Take-Profit stehen immer als fester Kurs (Kursfaktor, 0 = aus)
  // Prüft beide gegen den Kurs q. Rückgabe: '' oder 'sl' | 'tp' (falsche Seite vom Kurs) | 'ko' (Stop-Loss hinter der K.O.-Schwelle ko)
  const wrong = (dir, q, sl, tp, ko = 0) => sl > 0 && dir * (q - sl) <= 0 ? 'sl' : tp > 0 && dir * (tp - q) <= 0 ? 'tp' : sl > 0 && ko > 0 && dir * (sl - ko) <= 0 ? 'ko' : '';
  // Normaler Bestand: löst einmal aus, dann ist es wieder aus
  const stopAt = g => g.sl || 0, goalAt = g => g.tp || 0;
  // Trailing-Stop für den Bestand: tr = Abstand unter dem Höchststand als Anteil, on = erst ab diesem Kurs (0 = sofort), top = Höchststand, seit er läuft (0 = wartet noch). Die Schwelle steigt mit, sinkt aber nie
  const TR = [.001, .5], trailAt = g => g.tr && g.top ? g.top * (1 - g.tr) : 0;
  function follow(s, c, g) { const p = s.market[c].p; if (!g.tr) return; if (!(s.wallet[c] > 0)) g.top = 0; else if (g.top) g.top = Math.max(g.top, p); else if (!g.on || p >= g.on) g.top = p; }
  function setGuard(s, c, o) { const x = X(s), sl = lim(o?.sl, 0, 1e4), tp = lim(o?.tp, 0, 1e4), w = wrong(1, s.market[c].p, sl, tp); if (w) return w;
    const tr = o?.tr > 0 ? lim(o.tr, ...TR) : 0, on = tr ? lim(o.on, 0, 1e4) : 0, a = x.g[c]; if (!sl && !tp && !tr) { delete x.g[c]; return ''; }
    const g = x.g[c] = { sl, tp, abs: 1 }; if (tr) { Object.assign(g, { tr, on, top: a && a.tr == tr && a.on == on ? a.top : 0 }); follow(s, c, g); } return ''; } // neuer Abstand oder Start: Höchststand zählt ab jetzt
  const renew = (s, c) => { const g = X(s).g[c], p = s.market[c].p; if (!g) return; if (g.sl >= p) g.sl = 0; if (g.tp && g.tp <= p) g.tp = 0; if (trailAt(g) >= p) g.top = 0; follow(s, c, g); if (!g.sl && !g.tp && !g.tr) delete X(s).g[c]; }; // beim Kauf schon überholte Kurse fallen weg
  function guards(s, d, emit) {
    const x = X(s); for (const c in x.g) { const g = x.g[c], p = s.market[c].p; follow(s, c, g); if (!(s.wallet[c] > 0)) continue;
      const tl = trailAt(g), st = Math.max(g.sl, tl), why = st && p <= st ? tl > g.sl ? 'trail' : 'sl' : g.tp && p >= g.tp ? 'tp' : ''; if (!why) continue; const gap = why == 'tp' ? 0 : Math.max(0, 1 - p / st), r = E.sellCoin(s, d, +c, 1); delete x.g[c]; emit('trade', { c: +c, dir: 1, e: r.e, win: r.win, why, gap }); }
  }
  // Stop-Loss und Take-Profit einer offenen Position ändern, Rückgabe wie wrong
  function protect(s, id, sl, tp) { const p = X(s).pos.find(p => p.id == id); if (!p) return 'weg'; const w = wrong(p.dir, s.market[p.c].p, sl, tp, liqAt(p)); if (!w) Object.assign(p, { sl: sl || 0, tp: tp || 0, tr: 0 }); return w; }

  const setPlan = (s, c, v) => { if (v > 0) X(s).plan[c] = v; else delete X(s).plan[c]; };

  // ---------- Kerzen ----------
  const r4 = v => +v.toPrecision(4);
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

  function step(s, d, rnd, emit) {
    const x = X(s); fill(s, rnd);
    for (let i = 0; i < N; i++) if (E.tradable(s, i)) for (const t in Z.tiers) { const l = x.k[i][t], neu = x.n % Z.tiers[t][0] == 0; if (neu && l.length >= Z.tiers[t][1] * 3) merke(s, i, t, x.n / Z.tiers[t][0] - l.length / 3, l); candle(l, s.market[i].p, neu, Z.tiers[t][1]); } x.n++;
    for (let i = 0; i < N; i++) if (!E.COINS[i].fix && buch(s)[i].alt.s) merke(s, i, 's', x.n - 1, [s.market[i].p, s.market[i].p, s.market[i].p]);
    for (const p of [...x.pos]) {
      const q = s.market[p.c].p, D = p.dir; let why = ''; if (p.tr && D * (q - p.top) > 0) { p.top = q; const n = q * (1 - D * p.tr); if (D * (n - p.sl) > 0) p.sl = n; }
      if (pnl(s, p) <= -p.m * Z.liq) why = 'liq'; else if (p.sl && D * (q - p.sl) <= 0) why = p.tr && D * (p.sl - p.en) > 0 ? 'trail' : 'sl'; else if (p.tp && D * (q - p.tp) >= 0) why = 'tp';
      if (why) emit('trade', close(s, d, p.id, why, why == 'sl' || why == 'trail' ? Math.max(0, D * (1 - q / p.sl)) : 0));
    }
    guards(s, d, emit);
    for (const o of [...x.ord]) { const q = s.market[o.c].p; if (o.up ? q < o.at : q > o.at) continue; cancel(s, o.id); const r = fire(s, d, o); emit('trade', { why: 'order', typ: kind(o), c: o.c, k: o.k, ok: !!r, e: r ? r.e : 0, win: r ? r.win : undefined }); }
    if (x.n % 30 == 0) for (const c in x.plan) E.buyCoin(s, d, +c, s.eur * x.plan[c]);
  }
  E.ext.bound = bound;
  E.use({
    id: 'trade', fresh, market: step,
    revalue(x, n) { for (const p of x.pos || []) { p.m = n(p.m); p.fee = n(p.fee); } for (const l of x.log || []) l.win = n(l.win); if (x.st) { x.st.sum = n(x.st.sum); x.st.best = n(x.st.best); } },
    // Hebel-Trades aus Ständen bis Version 65: Einsatz und Gebühr zurück, Gewinn beim jetzigen Kurs obendrauf, Verluste sind erlassen. Hebel-Orders hatten kein Geld gebunden und fallen weg
    nach(s) {
      const x = X(s), k = s.x.contacts; if (!x) return; let e = 0; for (const p of x.alt || []) {
        const m = lim(p.m, 0, E.MAX), w = Math.max(0, m * Math.min(10, p.lev) * (p.dir < 0 ? -1 : 1) * (s.market[p.c].p / p.en - 1) - lim(p.hold, 0, E.MAX)); e += m + lim(p.fee, 0, E.MAX) + w;
        for (const j of ['free', 'run', 'life', 'tradeSum']) s[j] = Math.min(E.MAX, s[j] + w); }
      s.eur = Math.min(E.MAX, s.eur + e); if (k) { if (e) k.backH = e; if (x.altO) k.backO = 1; } delete x.alt; delete x.altO;
    },
    load(o) {
      const f = fresh(), P = [.001, 1e3], coin = v => Number.isInteger(v) && v >= 0 && v < N, arr = v => Array.isArray(v) ? v.filter(q => q && typeof q == 'object' && coin(q.c)) : [], hebel = q => q.lev > 1 && q.k != 'buy' && q.k != 'sell'; // Kauf- und Verkaufsorders trugen den eingestellten Hebel nur mit
      f.alt = arr(o.pos).filter(p => hebel(p) && p.en > 0 && p.m > 0).slice(0, Z.maxPos); f.altO = arr(o.ord).filter(hebel).length;
      f.pos = arr(o.pos).filter(p => !hebel(p) && p.en > 0 && p.m > 0).slice(0, Z.maxPos).map(p => ({ id: Math.floor(lim(p.id, 1, 1e12, 1)), c: p.c, dir: p.dir < 0 ? -1 : 1, m: lim(p.m, 0, E.MAX), en: lim(p.en, ...P, 1), fee: lim(p.fee, 0, E.MAX), sl: lim(p.sl, 0, 1e3), tp: lim(p.tp, 0, 1e3), tr: lim(p.tr, 0, 1), top: lim(p.top, ...P, p.en) }));
      f.ord = arr(o.ord).filter(q => !hebel(q) && ['buy', 'sell', 'long', 'short'].includes(q.k) && q.at > 0).slice(0, Z.maxOrd).map(q => ({ id: Math.floor(lim(q.id, 1, 1e12, 1)), c: q.c, k: q.k, at: lim(q.at, ...P, 1), up: !!q.up, f: lim(q.f, .01, 1, 1), sl: lim(q.sl, 0, 1), tp: lim(q.tp, 0, 99), slAt: lim(q.slAt, 0, 1e4), tpAt: lim(q.tpAt, 0, 1e4), tr: !!q.tr, risk: q.risk === true })); f.risk = o.risk === true;
      for (const c in o.g || {}) { const g = o.g[c]; if (coin(+c) && g && (g.sl > 0 || g.tp > 0 || g.abs && g.tr > 0)) { const ref = lim(g.ref, ...P, 1), top = g.tr ? lim(g.top, ...P, ref) : ref; f.g[c] = g.abs ? { sl: lim(g.sl, 0, 1e4), tp: lim(g.tp, 0, 1e4), abs: 1 } : { sl: g.sl > 0 ? top * (1 - lim(g.sl, 0, .9)) : 0, tp: g.tp > 0 ? ref * (1 + lim(g.tp, 0, 9)) : 0, abs: 1 }; /* früher Anteile vom Kaufkurs */ if (g.abs && g.tr > 0) Object.assign(f.g[c], { tr: lim(g.tr, ...TR), on: lim(g.on, 0, 1e4), top: lim(g.top, 0, 1e3) }); } }
      for (const c in o.plan || {}) if (coin(+c) && Z.plans.includes(o.plan[c]) && o.plan[c]) f.plan[c] = o.plan[c];
      f.id = Math.floor(lim(o.id, 1, 1e12, 1)); for (const q of [...f.pos, ...f.ord]) f.id = Math.max(f.id, q.id + 1);
      f.log = arr(o.log).slice(0, 12).map(l => ({ c: l.c, dir: l.dir < 0 ? -1 : 1, win: lim(l.win, -E.MAX, E.MAX), why: String(l.why || '').slice(0, 8) })); for (const k in f.st) f.st[k] = lim(o.st?.[k], -E.MAX, E.MAX);
      f.k = f.k.map((_, i) => { const r = empty(); for (const t in r) { const l = o.k?.[i]?.[t]; if (Array.isArray(l) && l.length % 3 == 0 && l.length <= Z.tiers[t][1] * 3 && l.every(v => typeof v == 'number' && v > 0 && v < 1e3)) r[t] = l; } return r; });
      f.n = Math.floor(lim(o.n, 0, 1e12)); f.k.forEach((l, i) => { if (!o.k?.[i]?.d) for (const t of ['a', 'b', 'c']) { const n = f.n ? Math.floor((f.n - 1) / Z.tiers[t][0]) + 1 : 0; l[t] = n ? l[t].slice(-n * 3) : []; } }); return f; // Stände bis Version 11: nur wirklich gespielte Kerzen behalten, den Rest neu aus einem Guss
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
  return { Z, LEN, reihe, buendel, tipped, bound, feeOf, pnl, net, liqAt, room, open, close, order, kind, cancel, setPlan, setGuard, renew, stopAt, goalAt, trailAt, protect, wrong, candles, all };
})();
if (typeof globalThis != 'undefined') globalThis.Trade = Trade;
