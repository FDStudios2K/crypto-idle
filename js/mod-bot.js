/* Trading-Bot (kein DOM), völlig getrennt vom Depot des Spielers: er fasst dessen Coins und Positionen nie an.
   1) Blitzhandel: viele winzige Geschäfte, daraus ein kleines, schwankendes Nebeneinkommen (d.botE = Mittelwert in €/s). An und aus: s.autoTrade.
   2) Sobald die Traderin im Team ist, nur wenn gewünscht: längere Geschäfte mit eigenem Budget, das der Spieler einzahlt, so viel er will. Sie ordert mit Limits etwas besser als der Marktkurs (edge), das macht den Handel im Schnitt lohnend, einzelne Geschäfte verlieren trotzdem.
      Je größer ein Geschäft, desto kleiner sein Hebel (lev): mehr Budget bringt immer mehr, aber jeder weitere Euro weniger. Gewinne füllen zuerst das Budget bis zum eingezahlten Betrag auf, der Rest geht aufs Konto und zählt wie jeder Handelsgewinn nicht zur Schwierigkeit.
   Zustand s.x.bot = { n, got, cash (freies Budget), put (eingezahlt), pos:[{c,dir,m,en,lev}], win, k }. Ereignis 'bot' { c, dir, open:€ } | { c, dir, sell:€, win } nur für die längeren Geschäfte. */
const Bot = (() => {
  const Z = {
    lvl: .15, plus: .25, max: 6,   // Anteil am normalen Ertrag: je wirksamer Stufe der Traderin, je Bot aus Upgrades und Forschung, höchstens
    noise: 3, deals: 3,              // Streuung der Blitzgeschäfte (manche Runde macht Verlust), Geschäfte je Schritt und Stufe
    big: 1, short: 5,                // ab dieser Stufe längere Geschäfte, ab dieser auch Short
    slots: 3, part: 1 / 3, stop: .35, in: 1.1, out: .3, // Zahl offener Geschäfte, Anteil des Budgets je Geschäft, Verlustgrenze, Einstieg und Ausstieg in Bandbreiten um den Schnitt
    lev: 10,                         // Hebel der längeren Geschäfte, mit Maker-Gebühr
    voll: .8,                        // bei so viel Positionslimits Budget je wirksamer Stufe der Traderin ist der Hebel halbiert
    edge: .15,                       // so viel besser als der Marktkurs handelt sie, in Tagesschwankungen der Währung. Nur wenn sie ein Geschäft selbst zu Ende bringt (plan), nicht beim Auszahlen, sonst könnte man durch schnelles Ein- und Auszahlen Geld drucken
  };
  const T = E.STAFF.findIndex(x => x.id == 'trader'), N = E.COINS.length, X = s => s.x.bot, lim = (v, lo, hi, z = 0) => typeof v == 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : z;
  const fresh = () => ({ n: 0, got: 0, cash: 0, put: 0, pos: [], win: 0, k: 0 });
  const share = (s, d) => d.bot ? Math.min(Z.max, Z.lvl * d.staffPow[T] + Z.plus * Math.max(0, d.bot - s.staff[T])) : 0;
  const canBig = s => s.staff[T] >= Z.big, worth = (s, p) => p.m * Math.max(0, 1 + p.dir * p.lev * (s.market[p.c].p / p.en - 1));
  const budget = s => X(s).cash + X(s).pos.reduce((a, p) => a + p.m, 0), voll = d => d.tradeCap * Z.voll * Math.max(1, d.staffPow[T]), levOf = (d, m) => Z.lev / (1 + m / (voll(d) * Z.part)), total = s => X(s).cash + X(s).pos.reduce((a, p) => a + worth(s, p), 0);
  function pay(s, d, e) { if (!canBig(s)) return 0; e = Math.min(e, s.eur); if (!(e >= 1)) return 0; const x = X(s); x.put = budget(s) + e; s.eur -= e; x.cash += e; return e; }
  function shut(s, d, p, plan = false, min = 0) { // schließt ein Geschäft: füllt das Budget bis zum eingezahlten Betrag auf, der Rest geht aufs Konto
    const x = X(s), v = Math.max(min, worth(s, p) + p.m * p.lev * ((plan ? Z.edge * E.COINS[p.c].tag : 0) - d.fee * Trade.Z.maker)), win = v - p.m; x.pos.splice(x.pos.indexOf(p), 1); const back = Math.min(v, Math.max(0, x.put - budget(s))); x.cash += back; s.eur = Math.min(E.MAX, s.eur + v - back);
    if (win > 0) { E.cash(s, win); s.eur -= win; s.free = Math.min(s.run, s.free + win); } x.win += win; return { c: p.c, dir: p.dir, sell: v, win };
  }
  function withdraw(s, d) { const x = X(s); for (const p of [...x.pos]) shut(s, d, p); const e = x.cash; x.cash = x.put = 0; s.eur = Math.min(E.MAX, s.eur + e); return e; } // alles auflösen und auszahlen
  function step(s, d, rnd, emit) {
    const x = X(s); if (d.quiet) { for (const p of [...x.pos]) shut(s, d, p, false, p.m * (1 - Z.stop)); return; } /* ist man weg, schließt der Bot alles und wartet */ if (d.bot && s.autoTrade && d.botE) { const g = d.botE * 2 * (1 + (rnd() + rnd() + rnd() - 1.5) * Z.noise * .5); x.n += Math.ceil(Z.deals * d.bot * (.5 + rnd())); x.got = Math.min(E.MAX, Math.max(0, x.got + g)); if (g > 0) E.cash(s, g); else s.eur = Math.max(0, s.eur + g); }
    if (!x.pos.length && !(x.cash >= 1) || ++x.k % 5) return; // längere Geschäfte: alle 10 Sekunden schauen
    const dist = i => { const z = E.zones(s, i); return Math.log(s.market[i].p / z.avg) / Math.log(z.hi / z.avg); };
    for (const p of [...x.pos]) if (dist(p.c) * p.dir > Z.out || worth(s, p) < p.m * (1 - Z.stop)) emit('bot', shut(s, d, p, true));
    if (!canBig(s) || !s.autoTrade || x.pos.length >= Z.slots || x.cash < 1) return;
    let b = -1, best = Z.in; for (let i = 0; i < N; i++) if (E.tradable(s, i) && !E.COINS[i].shit && !x.pos.some(p => p.c == i)) { const q = dist(i), a = s.staff[T] >= Z.short ? Math.abs(q) : -q; if (a > best) { best = a; b = i; } }
    if (b < 0) return; const m = Math.min(x.cash, Math.max(budget(s) * Z.part, 1)), p = { c: b, dir: dist(b) < 0 ? 1 : -1, m, en: s.market[b].p, lev: levOf(d, m) }; x.cash -= m; x.pos.push(p); emit('bot', { c: b, dir: p.dir, open: m });
  }
  E.use({
    id: 'bot', fresh, market: step,
    derive(s, d) { d.botE = s.autoTrade ? d.norm * share(s, d) : 0; d.net += d.botE; },
    revalue(x, n) { for (const k of ['cash', 'put', 'got', 'win']) x[k] = n(x[k] || 0); for (const p of x.pos || []) p.m = n(p.m); },
    load(o) { const r = { n: Math.floor(lim(o.n, 0, 1e15)), got: lim(o.got, 0, E.MAX), cash: lim(o.cash, 0, E.MAX), put: 0, pos: (Array.isArray(o.pos) ? o.pos : []).filter(p => p && Number.isInteger(p.c) && p.c >= 0 && p.c < N && p.m > 0 && p.en > 0).slice(0, Z.slots).map(p => ({ c: p.c, dir: p.dir < 0 ? -1 : 1, m: lim(p.m, 0, E.MAX), en: lim(p.en, 1e-5, 1e3, 1), lev: lim(p.lev, 0, Z.lev, Z.lev) })), win: lim(o.win, -E.MAX, E.MAX), k: Math.floor(lim(o.k, 0, 1e12)) }; r.put = lim(o.put, 0, E.MAX, r.cash + r.pos.reduce((a, p) => a + p.m, 0)); return r; },
  });
  return { Z, T, share, canBig, worth, budget, voll, total, pay, withdraw };
})();
if (typeof globalThis != 'undefined') globalThis.Bot = Bot;
