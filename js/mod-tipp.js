/* „Beste Wahl“: welcher Kauf in einem Menü gerade am sinnvollsten ist. Nur Dinge, die man sich jetzt leisten kann. Läuft auch in Node, kein eigener Zustand.
   E.tipp.best(menue, s, d, { free, nur }) -> { k, art, b, c Preis, g Nutzen } oder null. menue: ups, loc, plant, plot, team, research, perks, gear
   Jeder Kauf wird auf einer Kopie des Spielstands ausprobiert: Nutzen = zusätzliche €/s, es gewinnt der Kauf, der sich am schnellsten bezahlt macht. Karten rechnet die Kartenliste in js/app.js selbst */
const Tipp = (() => {
  const { B } = E, last = {}, HALT = 3000; // so lange (ms) gilt eine Rechnung, nach jedem Kauf wird neu gerechnet
  const kopie = (s, eur = Infinity) => ({ ...s, eur, sites: s.sites.map(x => ({ ...x })), cards: [...s.cards], bought: [...s.bought], ups: { ...s.ups }, plants: [...s.plants], plots: s.plots.map(x => x && { ...x }), staff: [...s.staff], train: [...s.train], x: { ...s.x, research: s.x.research && { ...s.x.research, p: Infinity, got: { ...s.x.research.got } } } });

  // Erwartete Einnahmen in €/s beim mittleren Kurs, mit Klicks, Blöcken, goldenen Coins, Störungen und einem Anteil für die Zeit, in der das Spiel zu ist
  function wert(s, d) {
    const tps = 4, an = s.play > 300 ? Math.min(.6, Math.max(.05, s.taps / s.play / tps)) : .5, aus = 1 - an; // so viel der Zeit klickt der Spieler selbst
    const auto = Math.min(1, d.auto * 2) * .6, nach = Math.min(1, d.dur / 2 / (aus * 90)), turbo = an * .93 + aus * Math.max(auto, nach), voll = 100 / Math.max(1, tps * B.combo * d.comboX * (1 + 3 * d.crit) - 5), fieber = 1 + (B.fever - 1) * an * d.feverT / (d.feverT + voll);
    const w = E.RAR.map((r, i) => i ? r.w * d.luck : r.w), block = E.RAR.reduce((a, r, i) => a + r.mult * w[i], 0) / w.reduce((a, b) => a + b, 0), f0 = 25 / d.fix, stoer = f0 / (f0 + 150 * d.faultSlow / d.faultM);
    const ki = d.gross > 0 ? d.kiE * d.norm / d.gross : 0, basis = (d.norm * (1 - d.lent) + ki) * (1 - .075 * stoer);
    const klick = (an * tps + d.auto) * (1 + (B.critMul - 1) * d.crit) * fieber * ((1 + s.genAll * .5) + d.norm * .03) * d.tap;
    return basis * (1 + (d.turbo - 1) * turbo) * fieber * (1 + B.blockSec / B.block * d.block * block * (1 + .5 * turbo)) * (1 + .3 * d.gold) + klick - d.cost + d.botE + .5 * (d.norm * d.off - d.cost * Math.min(1, d.off)) * d.offH / (d.offH + 10);
  }
  const jetzt = s => wert(s, E.derive(s));
  function fuellen(q) { // Restgeld in Karten stecken, stärkste zuerst: was ein neues Gebäude wirklich bringt, zeigt sich erst mit Karten darin
    let d = E.derive(q); while (d.eff < 1 && E.buyCool(q, d.top)) d = E.derive(q);
    for (let i = E.CARDS.length - 1; i >= 0; i--) if (E.cardOpen(q, i)) { const n = E.maxBuy(q, d, i); if (n > 0) { E.buyCard(q, d, i, n); d = E.derive(q); } } return q;
  }

  // Was einen Ertrag nur indirekt bringt, zählt als kleiner Anteil davon
  const neben = (s, e) => { const T = s.tradeSum || s.wallet.some(Boolean) ? 1 : .3; return (e.cap > 1 ? .005 * T : 0) + (e.fee || e.feeM ? .004 * T : 0) + (e.alarm || e.insider ? .002 : 0) + (e.ki ? s.x.ki?.st?.n ? .03 : .005 : 0) + 1e-6; };
  const MENUE = {
    ups(s, d, v, teste) { return E.UPS.filter(u => E.open(s, u)).map(u => ({ k: u.id, art: u.kind, c: E.upCost(s, u), g: teste(q => E.buyUp(q, u)) + v * neben(s, u.eff) })); },
    team(s, d, v, teste) {
      const l = []; E.STAFF.forEach((p, i) => { if (E.staffOpen(s, i) && s.staff[i] < E.STAFF_MAX) l.push({ k: i, art: 'stufe', c: E.staffCost(s, i), g: teste(q => E.hire(q, i)) + v * .002 }); if (s.staff[i] && E.trainOpen(s, i)) l.push({ k: i, art: 'schule', c: E.trainCost(s, i), g: teste(q => E.trainStaff(q, i)) + v * .002 }); }); return l;
    },
    plant(s, d, v, teste) { return E.PLANTS.flatMap((p, i) => E.plantOpen(s, i) && s.plants[i] < E.plantMax(i) ? [{ k: i, art: 'stufe', c: E.plantCost(s, i), g: teste(q => E.buyPlant(q, i)), vor: p.inf }] : []); }, // das Fusionskraftwerk ist das Ziel des Spiels
    loc(s, d, v, teste) {
      const l = [], t = d.top, n = t + 1, c = n < E.SITES.length ? E.siteCost(s, d, n) : Infinity;
      if (c <= s.eur && E.siteOpen(s, n)) { const q = kopie(s, s.eur); if (E.rentSite(q, d, n) && jetzt(fuellen(q)) >= v * .9) l.push({ k: n, art: 'umzug', c, g: v, vor: 1 }); } // Umziehen geht vor, außer es wirft einen zurück (Alpenbunker ohne Geld für starke Karten)
      if (s.sites[t].cool < E.COOL.length && d.eff < 1) l.push({ k: t, art: 'kuehl', c: E.coolCost(s, t), g: teste(q => E.buyCool(q, t)) });
      if (s.sites[t].own == 1) { const k = E.siteBuyCost(s, d, t), g = teste(q => E.buySite(q, d, t)); if (k / g < (c - s.eur + k) / Math.max(v, 1e-9)) l.push({ k: t, art: 'kauf', c: k, g }); } // nur, wenn sich der Kauf vor dem nächsten Umzug bezahlt macht
      return l;
    },
    plot(s, d, v, teste) {
      if (!E.buildOpen(s)) return []; const f = s.plots.findIndex(x => !x), voll = d.used >= d.slots * .98, L = E.SITES.length - 1, ohne = {};
      const eins = (k, b, neu, act) => { const c = E.buildCost(s, b, k), id = E.BUILDS[b].id; let g = teste(act), rest = s.eur - c;
        if (id == 'halle' && voll && rest > 0) { const A = kopie(s, rest), H = kopie(s, Infinity); act(H); H.eur = rest; g = Math.max(g, jetzt(fuellen(H)) - jetzt(fuellen(A))); } // mehr Plätze zählen so viel, wie die Karten darin mit dem Restgeld bringen
        if (id == 'labor' && s.sites[L].own && s.forks >= 3 && !s.plots.some(x => x?.b == b)) g += v * .3; return { k, art: neu ? 'neu' : 'stufe', b, c, g: g + v * 1e-6 }; }; // das Labor schaltet die stärkste Karte frei
      const l = s.plots.flatMap((x, i) => x && x.l < E.BUILD_MAX ? [eins(i, x.b, 0, q => E.upgradeBuild(q, i))] : []); if (f >= 0) E.BUILDS.forEach((_, b) => l.push(eins(f, b, 1, q => E.build(q, f, b)))); return l;
    },
    research(s, d, v) { // bezahlt mit Forschungspunkten. Führt ein Knoten zu einem besseren, zählt der Weg dorthin mit
      const R = E.MODS.find(m => m.id == 'research'), x = s.x.research; if (!R || !R.on(s)) return [];
      return R.NODES.filter(n => R.ready(x, n)).map(n => { const q = kopie(s), c = R.costOf(x, n); R.buy(q, n.id); const g = jetzt(q) - v + v * neben(s, n.eff); let r = g / c;
        for (const m of R.NODES) if (!R.ready(x, m) && R.ready(q.x.research, m)) { const z = kopie(q), cm = R.costOf(z.x.research, m); R.buy(z, m.id); r = Math.max(r, (jetzt(z) - v + v * (neben(s, n.eff) + neben(s, m.eff))) / (c + cm)); }
        return { k: n.id, art: '', c, g: r * c }; });
    },
    perks(s) { const W = { hash: 3, diff: 3, start: 1.5, rabatt: 1, move: 1, finger: .9, luck: .7, keep: .7, cool: .5, night: .2 }; return E.PERKS.filter(p => (s.perks[p.id] || 0) < p.max).map(p => ({ k: p.id, art: '', c: E.perkCost(s, p), g: W[p.id] || .5 })); }, // bezahlt mit Genesis-Coins, Gewichte aus dem Prüfstand (tools/sim-lang.js)
    gear(s, d) { const C = E.MODS.find(m => m.id == 'coups'); return C && C.open(s) ? C.GEAR.filter(g => !['voll', 'zu'].includes(C.gearWhy(s, d, g.id))).map(g => ({ k: g.id, art: '', c: C.gearCost(s, d, g.id), g: 1 })) : []; }, // jede Stufe hilft etwa gleich, also die günstigste zuerst
  };
  const kasse = (m, s) => m == 'perks' ? s.gen : m == 'research' ? s.x.research.p : s.eur;
  const stand = (s, d) => [s.upsN, s.buys, s.genAll, s.gen, s.coin, d.top, s.sites[d.top].own, s.sites[d.top].cool, s.staff, s.train, s.plants, s.plots.map(x => x ? x.b + '.' + x.l : ''), Object.keys(s.x.research?.got || {}).length, Object.values(s.x.coups?.lv || {}), Object.values(s.perks)].join('|');
  function best(m, s, d, { free, nur } = {}) {
    const z = stand(s, d), t = Date.now(); let a = last[m];
    if (!a || a.s !== s || a.z != z || t - a.t > HALT || t < a.t) { const v = jetzt(s), teste = act => { const q = kopie(s); return act(q) ? Math.max(0, jetzt(q) - v) : 0; }; a = last[m] = { s, z, t, l: MENUE[m](s, d, v, teste) }; }
    const geld = kasse(m, s), zu = ['perks', 'research', 'gear', 'plant'].includes(m) ? 0 : geld * .03 + Math.max(0, d.net) * 5; // Zuschlag wie bei den Karten: wer reich ist, soll nicht erst allen Kleinkram abarbeiten. Bei Kraftwerken steht die Zeit bis zur Bezahlung in der Liste, dort zählt nur sie
    let r = null, p = Infinity; for (const c of a.l) { if (!free && c.c > geld || !(c.g > 0) || nur && !nur(c)) continue; const q = c.vor ? -1 : (c.c + zu) / c.g; if (q < p) { p = q; r = c; } } return r;
  }
  return { best, wert, neu() { for (const k in last) delete last[k]; } };
})();
E.tipp = Tipp;
if (typeof window != 'undefined') window.Tipp = Tipp;
