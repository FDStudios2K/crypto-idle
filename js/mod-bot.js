/* Trading-Bot (kein DOM), völlig getrennt vom Depot des Spielers: er fasst dessen Coins und Positionen nie an.
   1) Blitzhandel: viele winzige Geschäfte, daraus ein kleines, schwankendes Nebeneinkommen (d.botE = Mittelwert in €/s). An und aus: s.autoTrade.
   2) Ab Stufe BIG der Traderin, nur wenn gewünscht: längere Geschäfte mit eigenem Budget, das der Spieler einzahlt. Gewinne gehen sofort aufs Konto, Verluste schmälern das Budget.
   Zustand s.x.bot = { n, got, cash (freies Budget), pos:[{c,dir,m,en}], win, k }. Ereignis 'bot' { c, dir, open:€ } | { c, dir, sell:€, win } nur für die längeren Geschäfte. */
const Bot = (() => {
  const Z = {
    lvl: .015, plus: .04, max: .6,   // Anteil am normalen Ertrag: je wirksamer Stufe der Traderin, je Bot aus Upgrades und Forschung, höchstens
    noise: 3, deals: 3,              // Streuung der Blitzgeschäfte (manche Runde macht Verlust), Geschäfte je Schritt und Stufe
    big: 5, short: 8,                // ab dieser Stufe längere Geschäfte, ab dieser auch Short
    slots: 3, part: 1 / 3, stop: .35, in: 1.1, out: .3, // Zahl offener Geschäfte, Anteil des Budgets je Geschäft, Verlustgrenze, Einstieg und Ausstieg in Bandbreiten um den Schnitt
    lev: 10,                         // Hebel der längeren Geschäfte, mit Maker-Gebühr
    room: 2,                         // Budget höchstens so viel mal das Positionslimit
  };
  const T = E.STAFF.findIndex(x => x.id == 'trader'), N = E.COINS.length, X = s => s.x.bot, lim = (v, lo, hi, z = 0) => typeof v == 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : z;
  const fresh = () => ({ n: 0, got: 0, cash: 0, pos: [], win: 0, k: 0 });
  const share = (s, d) => d.bot ? Math.min(Z.max, Z.lvl * d.staffPow[T] + Z.plus * Math.max(0, d.bot - s.staff[T])) : 0;
  const canBig = s => s.staff[T] >= Z.big, worth = (s, p) => p.m * Math.max(0, 1 + p.dir * Z.lev * (s.market[p.c].p / p.en - 1));
  const budget = s => X(s).cash + X(s).pos.reduce((a, p) => a + p.m, 0), limit = d => d.tradeCap * Z.room, total = s => X(s).cash + X(s).pos.reduce((a, p) => a + worth(s, p), 0);
  function pay(s, d, e) { if (!canBig(s)) return 0; e = Math.min(e, s.eur, limit(d) - budget(s)); if (!(e >= 1)) return 0; s.eur -= e; X(s).cash += e; return e; }
  function shut(s, d, p) { // schließt ein Geschäft: Einsatz zurück ins Budget, Gewinn aufs Konto
    const x = X(s), v = Math.max(0, worth(s, p) - p.m * Z.lev * d.fee * Trade.Z.maker), win = v - p.m; x.pos.splice(x.pos.indexOf(p), 1); x.cash += Math.min(v, p.m); if (win > 0) E.cash(s, win); x.win += win; return { c: p.c, dir: p.dir, sell: v, win };
  }
  function withdraw(s, d) { const x = X(s); for (const p of [...x.pos]) shut(s, d, p); const e = x.cash; x.cash = 0; s.eur = Math.min(E.MAX, s.eur + e); return e; } // alles auflösen und auszahlen
  function step(s, d, rnd, emit) {
    const x = X(s); if (d.quiet) return; /* war man weg, wartet der Bot */ if (d.bot && s.autoTrade && d.botE) { const g = d.botE * 2 * (1 + (rnd() + rnd() + rnd() - 1.5) * Z.noise * .5); x.n += Math.ceil(Z.deals * d.bot * (.5 + rnd())); x.got = Math.min(E.MAX, Math.max(0, x.got + g)); if (g > 0) E.cash(s, g); else s.eur = Math.max(0, s.eur + g); }
    if (!x.pos.length && !(x.cash >= 1) || ++x.k % 5) return; // längere Geschäfte: alle 10 Sekunden schauen
    const dist = i => { const z = E.zones(s, i); return Math.log(s.market[i].p / z.avg) / Math.log(z.hi / z.avg); };
    for (const p of [...x.pos]) if (dist(p.c) * p.dir > Z.out || worth(s, p) < p.m * (1 - Z.stop)) emit('bot', shut(s, d, p));
    if (!canBig(s) || !s.autoTrade || x.pos.length >= Z.slots || x.cash < 1) return;
    let b = -1, best = Z.in; for (let i = 0; i < N; i++) if (E.tradable(s, i) && !E.COINS[i].shit && !x.pos.some(p => p.c == i)) { const q = dist(i), a = s.staff[T] >= Z.short ? Math.abs(q) : -q; if (a > best) { best = a; b = i; } }
    if (b < 0) return; const m = Math.min(x.cash, Math.max(budget(s) * Z.part, 1)), p = { c: b, dir: dist(b) < 0 ? 1 : -1, m, en: s.market[b].p }; x.cash -= m; x.pos.push(p); emit('bot', { c: b, dir: p.dir, open: m });
  }
  E.use({
    id: 'bot', fresh, market: step,
    derive(s, d) { d.botE = s.autoTrade ? d.norm * share(s, d) : 0; d.net += d.botE; },
    revalue(x, n) { for (const k of ['cash', 'got', 'win']) x[k] = n(x[k]); for (const p of x.pos || []) p.m = n(p.m); },
    load(o) { return { n: Math.floor(lim(o.n, 0, 1e15)), got: lim(o.got, 0, E.MAX), cash: lim(o.cash, 0, E.MAX), pos: (Array.isArray(o.pos) ? o.pos : []).filter(p => p && Number.isInteger(p.c) && p.c >= 0 && p.c < N && p.m > 0 && p.en > 0).slice(0, Z.slots).map(p => ({ c: p.c, dir: p.dir < 0 ? -1 : 1, m: lim(p.m, 0, E.MAX), en: lim(p.en, 1e-5, 1e3, 1) })), win: lim(o.win, -E.MAX, E.MAX), k: Math.floor(lim(o.k, 0, 1e12)) }; },
  });
  return { Z, T, share, canBig, worth, budget, limit, total, pay, withdraw };
})();
if (typeof globalThis != 'undefined') globalThis.Bot = Bot;
