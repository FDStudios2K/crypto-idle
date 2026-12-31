/* Pakete: Paketbote (gratis) und kaufbare Pakete in 4 Stufen, alles nur mit Spielgeld.
   Zustand s.x.loot = { box: [{ t: Stufe, v: Wert in €, p: 1 gekauft }], heat: [4 Preisaufschläge], pity, opened, count: [4], nextIn, here: Sekunden, die der Bote noch wartet, ht: Stufe des Boten }
   E.LOOT = { TIERS, RAR, MAX, price, buy, take, open, openAll, chance, call } */
(() => {
  // ---------- Zahlen ----------
  const Z = {
    max: 50, pity: 20,                // Lagergröße; nach so vielen Paketen ohne Episches kommt sicher eins
    wait: [240, 540], stay: 60,       // Paketbote: Abstand und Verweildauer in Sekunden
    courier: [90, 9, 1, 0],           // welche Stufe der Bote bringt (Gewichte)
    ev: .9,                           // Ziel: so viel vom Grundpreis steckt im Schnitt drin
    heat: .12, cool: 45,              // je Kauf +12 % Preis, alle 45 s verschwindet ein Aufschlag
    mult: [.6, 1.4, 3.2, 9],          // Wert eines Fachs je Seltenheit
    kinds: { karte: 46, geld: 24, coins: 17, boost: 8, punkte: 5 },
    boostMax: 90, points: [1, 2, 4, 10],
  };
  const TIERS = [ // sec: Preis in Sekunden Ertrag, w: Chancen je Fach (gewöhnlich, selten, episch, legendär) in %, curio: Chance auf eine Kuriosität
    { name: 'Karton', sec: 60, min: 150, slots: 3, w: [77, 20, 2.7, .3], curio: .06, text: 'Klappert vielversprechend.' },
    { name: 'Technikpaket', sec: 240, min: 500, slots: 4, w: [66, 28, 5.2, .8], curio: .12, text: 'Bitte nicht werfen. Wurde geworfen.' },
    { name: 'Händlerkiste', sec: 900, min: 1600, slots: 4, w: [47, 38, 12.5, 2.5], curio: .25, text: 'Vom Großhändler deines Vertrauens.' },
    { name: 'Tresorkiste', sec: 3000, min: 5000, slots: 5, w: [32, 43, 20, 5], curio: .5, text: 'Schwer, golden, garantiert nicht leer.' },
  ];
  const RAR = ['Gewöhnlich', 'Selten', 'Episch', 'Legendär'], sum = a => a.reduce((x, y) => x + y, 0);
  for (const t of TIERS) t.norm = Z.ev / sum(t.w.map((w, i) => w / 100 * Z.mult[i])); // Wert eines Fachs = Paketwert / Fächer * norm * mult

  const pick = (w, rnd) => { let x = rnd() * sum(w); for (let i = 0; i < w.length; i++) if ((x -= w[i]) < 0) return i; return 0; };
  const base = (d, t) => Math.max(TIERS[t].min, d.norm * TIERS[t].sec);
  const price = (s, d, t) => base(d, t) * (1 + Z.heat * s.x.loot.heat[t]);
  const room = s => Z.max - s.x.loot.box.length;
  function buy(s, d, t, free) { const l = s.x.loot, c = price(s, d, t); if (room(s) < 1 || !free && s.eur < c) return false; if (!free) s.eur -= c; l.box.push({ t, v: base(d, t), p: 1 }); l.heat[t]++; return true; }
  // Gratispaket annehmen. Rückgabe: { t } oder { e } (Lager voll: Geldwert) oder null
  function take(s, d) { const l = s.x.loot; if (!(l.here > 0)) return null; l.here = 0; const t = l.ht; if (room(s) < 1) return { t, e: E.cash(s, base(d, t) * Z.ev * .5) }; l.box.push({ t, v: base(d, t) }); return { t }; }
  function call(s, rnd = E.zufall) { const l = s.x.loot; l.here = Z.stay; l.ht = pick(Z.courier, rnd); l.nextIn = Z.wait[0] + rnd() * (Z.wait[1] - Z.wait[0]); }

  // Karte im Wert von höchstens b €: gezählt wird der heutige Ladenpreis
  function card(s, d, b, r, rnd) {
    const free = d.slots - d.used; if (free < 1) return null; let top = 0; E.CARDS.forEach((_, i) => { if (E.cardOpen(s, i)) top = i; });
    const c = []; for (let i = Math.max(0, top - 3); i <= Math.min(E.CARDS.length - 1, top + (r > 1 ? 1 : 0)); i++) { if (!E.cardOpen(s, i) && (i <= top || E.CARDS[i].build || E.CARDS[i].forks)) continue; const v = E.cardCost(s, d, i); if (v <= b) c.push({ i, v }); }
    if (!c.length) return null; const pow = x => E.CARDS[x.i].rate * d.card[x.i]; c.sort((x, y) => pow(y) - pow(x)); // die stärksten zuerst, etwas gemischt
    const x = c[Math.min(c.length - 1, Math.floor(rnd() * Math.min(3, c.length)))], n = Math.max(1, Math.min(free, 60, Math.floor(b / x.v)));
    s.cards[x.i] += n; d.used += n; s.tops = Math.max(s.tops, x.i); return { k: 'karte', i: x.i, n, v: n * x.v, up: x.i > top };
  }
  // Öffnet ein Paket. Rückgabe: { t, items: [{ k, r, v, ... }], best, value }
  function open(s, d, idx = 0, rnd = E.zufall) {
    const l = s.x.loot, B = l.box.splice(idx, 1)[0]; if (!B) return null; const T = TIERS[B.t], V = Math.min(B.v, base(d, B.t) * 1.25), items = []; // Wert bleibt der vom Kauftag: Horten lohnt nicht
    const pay = e => { E.cash(s, e); if (B.p) { s.run -= e; s.life -= e; } return e; }; // zurückgekauftes Geld zählt nicht als verdient, sonst wären Pakete eine Genesis-Pumpe
    let rs = Array.from({ length: T.slots }, () => pick(T.w, rnd)).sort((a, b) => a - b), top = rs[rs.length - 1]; if (top < 2 && l.pity >= Z.pity) { rs[rs.length - 1] = top = 2; } l.pity = top > 1 ? 0 : l.pity + 1;
    for (const r of rs) {
      let b = V / T.slots * T.norm * Z.mult[r], k = Object.keys(Z.kinds)[pick(Object.values(Z.kinds), rnd)], it = null; if (r == 3 && rnd() < .75) k = 'karte';
      if (k == 'karte' && (it = card(s, d, b, r, rnd))) { const rest = b - it.v; if (rest > 0) it.e = pay(rest); it.v = b; }
      if (k == 'boost' && d.gross > 0) { // Dauer so, dass der Boost ungefähr so viel wert ist wie das Fach
        const f = E.turboMult(s, d), bull = rnd() < .5, per = d.gross * (bull ? 2 * Math.max(1.5, f * (s.fever > 0 ? 2 : 1)) : Math.max(1.5, f) * (s.bull > 0 ? 3 : 1)), t = Math.min(Z.boostMax, Math.floor(b / per));
        if (t >= 6) { if (bull) s.bull = Math.min(300, s.bull + t); else s.fever = Math.min(300, s.fever + t); it = { k: bull ? 'bull' : 'fieber', t, v: b }; const rest = b - t * per; if (rest > 0) it.e = pay(rest); }
      }
      if (k == 'punkte' && E.ALBUM && E.ALBUM.research(s, Z.points[r])) it = { k: 'punkte', n: Z.points[r], v: b, e: pay(b * .6) };
      if (k == 'coins') { const o = E.COINS.map((_, i) => i).filter(i => E.tradable(s, i)), c = o[Math.floor(rnd() * o.length)], n = b / E.price(s, c); s.wallet[c] += n; s.paid[c] += b; it = { k: 'coins', c, n, v: b }; }
      if (!it) it = { k: 'geld', v: pay(b) }; it.r = r; items.push(it);
    }
    const A = E.ALBUM; if (A && rnd() < T.curio) { const o = A.CURIOS.filter(c => c.loot && !s.x.album.st[c.id]); if (o.length) { const c = o[Math.floor(rnd() * o.length)]; A.give(s, c.id); items.push({ k: 'kurio', id: c.id, name: c.name, text: c.text, r: 2, v: 0 }); } }
    l.opened++; l.count[B.t]++; return { t: B.t, items, best: Math.max(...items.map(x => x.r)), value: sum(items.map(x => x.v)) };
  }
  const openAll = (s, d, rnd) => { const r = []; while (s.x.loot.box.length) r.push(open(s, E.derive(s), 0, rnd)); return r; };
  // Chance in %, dass mindestens ein Fach diese Seltenheit oder besser hat
  const chance = (t, r) => 100 * (1 - (1 - sum(TIERS[t].w.slice(r)) / 100) ** TIERS[t].slots);

  const fresh = () => ({ box: [], heat: [0, 0, 0, 0], pity: 0, opened: 0, count: [0, 0, 0, 0], nextIn: 240, here: 0, ht: 0 });
  E.use({
    voll(s, d) { TIERS.forEach((_, t) => { for (let k = s.x.loot.box.filter(b => b.t == t).length; k < 3 && room(s); k++) s.x.loot.box.push({ t, v: base(d, t) }); }); }, // Sandbox: von jedem Paket drei
    id: 'loot', fresh,
    load(o) {
      const f = fresh(), num = (v, m) => { v = +v; return isFinite(v) ? Math.min(m, Math.max(0, v)) : 0; };
      if (Array.isArray(o.box)) f.box = o.box.filter(b => b && TIERS[b.t] && b.v > 0 && isFinite(b.v)).slice(0, Z.max).map(b => ({ t: b.t, v: +b.v, ...(b.p ? { p: 1 } : {}) }));
      f.heat = f.heat.map((_, i) => num(o.heat && o.heat[i], 60)); f.count = f.count.map((_, i) => Math.floor(num(o.count && o.count[i], 1e9))); for (const [k, m] of [['pity', Z.pity], ['opened', 1e9], ['nextIn', Z.wait[1]], ['here', Z.stay], ['ht', 3]]) f[k] = num(o[k], m); f.pity = Math.floor(f.pity); f.ht = Math.floor(f.ht); return f;
    },
    tick(s, d, dt, emit, rnd) {
      const l = s.x.loot; for (let i = 0; i < 4; i++) l.heat[i] = Math.max(0, l.heat[i] - dt / Z.cool);
      if (l.here > 0) { if ((l.here -= dt) <= 0) { l.here = 0; emit('loot:gone', {}); } return; }
      if (s.buys < 3) return; if ((l.nextIn -= dt) <= 0) { call(s, rnd); emit('loot:courier', { t: l.ht }); }
    },
    offline(s, d, sec) { const l = s.x.loot; l.here = 0; for (let i = 0; i < 4; i++) l.heat[i] = Math.max(0, l.heat[i] - sec / Z.cool); },
    // Nach dem Neustart behalten Pakete nur ihren Startwert, sonst könnte man Vermögen hinüberretten
    fork: (o, a, b) => ({ ...fresh(), box: o.box.map(x => ({ ...x, v: TIERS[x.t].min })), pity: o.pity, opened: o.opened, count: o.count }),
  });
  E.LOOT = { Z, TIERS, RAR, MAX: Z.max, price, base, room, buy, take, open, openAll, chance, call };
})();
