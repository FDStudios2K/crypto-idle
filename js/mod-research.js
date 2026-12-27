/* Forschungsbaum: Upgrades gelten bis zum Neustart. Regeln und Zahlen; Oberfläche in ui-research.js. Läuft auch in Node.
   Zustand s.x.research: p Punkte, sp ausgegeben, got {id:1}, re schon umgelernt, b letzter Blockstand, n je erforscht (bleibt) */
const Research = (() => {
  // ---------- Balancing ----------
  const Z = {
    loc: 2,                                  // ab Garage
    time: 2, perSite: .03,                   // Punkte je Minute, je Standort mehr
    block: .06, rare: [0, .4, 2, 10],      // Punkte je Block, Zuschlag nach Seltenheit
    lab: .03, tester: .012, testerMax: 1.4,  // je Laborstufe / je Wirkungsstufe der Testerin
    grow: 1.165,                             // jeder erforschte Knoten macht die übrigen teurer
    tier: [4, 6, 6, 9, 12, 12, 16, 20, 30], cross: [12, 20], // Grundkosten nach Tiefe
    off: .5,                                 // Anteil der Zeitpunkte bei Abwesenheit
    wind: 8.5e-5,                            // Rückenwind für den geschürften Kurs, entspricht ca. +8 %
  };
  const BRANCH = [{ id: 'e', name: 'Effizienz', color: '#6fd3ff' }, { id: 't', name: 'Trading', color: '#7ee07a' }, { id: 'l', name: 'Leistung', color: '#ff9a5a' }];
  // eff: Schlüssel wie in d; add = addieren, sonst multiplizieren. req: alle nötig, any: einer reicht
  const ADD = { turbo: 1, dur: 1, crit: 1, auto: 1, feverT: 1, off: 1, offH: 1, bot: 1, insider: 1, alarm: 1 };
  const T = [
    ['e', [
      ['Stromfresser finden', 'Es war der Minikühlschrank.', 'Stromkosten −8 %', { strom: .92 }],
      ['Lüfterkurve', 'Endlich mit Lineal gezeichnet.', 'Kühlleistung +15 %', { cool: 1.15 }],
      ['Mietminderung', 'Der Schimmel hat jetzt einen Namen.', 'Miete −20 %', { rentM: .8 }],
      ['Abwärme nutzen', 'Die Nachbarn duschen gratis.', 'Abwärme −10 %, alles +5 %', { heatM: .9, all: 1.05 }],
      ['Frühwarnsystem', 'Piept, bevor es raucht.', 'Störungen −30 %, Strom −8 %', { faultM: .7, strom: .92 }],
      ['Kraftwerkspflege', 'Einmal feucht durchwischen.', 'Kraftwerke +25 % Leistung', { plant: 1.25 }],
      ['Kreislaufkühlung', 'Das Wasser kennt den Weg.', 'Kühlleistung +25 %, Strom −10 %', { cool: 1.25, strom: .9 }],
      ['Schlaflose Server', 'Zählen Schafe in Hexadezimal.', 'Offline +20 % und 3 Stunden länger, alles +8 %', { off: .2, offH: 3, all: 1.08 }],
      ['Perpetuum mobile', 'Physiklehrer hassen diesen Trick.', 'Alles ×1,55, Strom und Miete halbiert', { all: 1.55, strom: .5, rentM: .5 }]]],
    ['t', [
      ['Zweitdepot', 'Das erste war schon voll.', 'Handelslimit +15 %', { cap: 1.15 }],
      ['Gebührenfuchs', 'Hat das Kleingedruckte gelesen.', 'Handelsgebühr −20 %', { feeM: .8 }],
      ['Verhandlungskurs', 'Lektion eins: Pokerface.', 'Verkaufspreise +4 %', { sell: 1.04 }],
      ['Kursorakel', 'Liest Kerzen, auch im Kaffee.', 'Bot handelt 1 Währung mehr, Limit +15 %', { bot: 1, cap: 1.15 }],
      ['Frühe Vögel', 'Zwitschern Kurse ab fünf Uhr.', 'Nachrichten früher sehen, Verkauf +4 %', { insider: 1, sell: 1.04 }],
      ['Nachtbot', 'Trägt eine winzige Schlafmütze.', 'Bot handelt 2 Währungen mehr, Gebühr −25 %', { bot: 2, feeM: .75 }],
      ['Rückenwind', 'Ein sehr großer Ventilator.', 'Kurs deiner geschürften Währung steigt um ca. 8 %', { wind: 1 }],
      ['Treueprogramm', 'Jeder zehnte Coin ist ein Coin.', 'Verkauf +6 %, Handelslimit +30 %', { sell: 1.06, cap: 1.3 }],
      ['Marktmacher', 'Der Kurs ruft dich jetzt zurück.', 'Verkauf ×1,45, Limit +60 %, Gebühr halbiert', { sell: 1.45, cap: 1.6, feeM: .5 }]]],
    ['l', [
      ['Feintuning', 'Links drehen, dann doch rechts.', 'Alles +4 %', { all: 1.04 }],
      ['Daumenschule', 'Mit Diplom und Pflaster.', 'Mine-Button-Maximum +0,1, Klicks +15 %', { turbo: .1, tap: 1.15 }],
      ['Blockwitterung', 'Riecht leicht nach Lötzinn.', 'Blöcke füllen sich 10 % schneller', { block: 1.1 }],
      ['Speichertakt', 'Schneller, als er sich merken kann.', 'Alles +4 %', { all: 1.04 }],
      ['Schmelzkunde', 'Bei 1200 Grad wird es persönlich.', 'Karten mit Sternen bis +10 %', { star: .1 }],
      ['Glückssträhne', 'Nicht waschen, solange sie hält.', 'Seltene Blöcke +30 %, kritische Klicks +2 %', { luck: 1.3, crit: .02 }],
      ['Combotraining', 'Aufwärmen nicht vergessen.', 'Combo +15 %, Fieber +1 s', { comboX: 1.15, feverT: 1 }],
      ['Überstunden', 'Die Karten haben zugestimmt.', 'Alles +5 %', { all: 1.05 }],
      ['Singularität', 'Sie sagt, sie meldet sich.', 'Alles ×1,25, Blöcke +15 %, Maximum +0,1', { all: 1.25, block: 1.15, turbo: .1 }]]],
  ];
  const LINK = [[], [0], [0], [1, 2], [3], [3], [4, 5], [6], [7]]; // Tiefe -> Vorgänger (bei zweien reicht einer)
  const NODES = [];
  T.forEach(([b, rows], bi) => rows.forEach(([name, text, info, eff], k) => NODES.push({ id: b + k, b: bi, k, name, text, info, eff, base: Z.tier[k], any: LINK[k].map(q => b + q), req: [], end: k == 8 })));
  [['x0', 0, 'e3', 't3', 'Strombörse', 'Kauft Strom, wenn er schläft.', 'Stromkosten −10 %, Verkauf +3 %', { strom: .9, sell: 1.03 }], ['x1', 1, 't3', 'l3', 'Hochfrequenzhandel', 'Schneller als dein schlechtes Gewissen.', 'Alles +5 %, Bot handelt 1 Währung mehr', { all: 1.05, bot: 1 }],
   ['x2', 0, 'e6', 't6', 'Steuersparmodell', 'Dein Berater lacht nervös.', 'Miete −20 %, Karten 6 % billiger', { rentM: .8, rabatt: .94 }], ['x3', 1, 't6', 'l6', 'Hypemaschine', 'Läuft mit heißer Luft.', 'Goldene Coins und Glück +20 %, alles +4 %', { gold: 1.2, luck: 1.2, all: 1.04 }]]
    .forEach(([id, side, a, b, name, text, info, eff], i) => NODES.push({ id, b: -1, side, row: i >> 1, name, text, info, eff, base: Z.cross[i >> 1], any: [], req: [a, b] }));
  const by = Object.fromEntries(NODES.map(n => [n.id, n]));

  const fresh = () => ({ p: 0, sp: 0, got: {}, re: 0, b: -1, n: 0 });
  const num = (x, hi = 1e7) => (x = Number(x), isFinite(x) ? Math.min(hi, Math.max(0, x)) : 0);
  function load(o) {
    const f = fresh(); if (!o || typeof o != 'object') return f; f.p = num(o.p); f.sp = num(o.sp); f.re = o.re ? 1 : 0; f.n = Math.floor(num(o.n)); f.b = isFinite(o.b) && o.b !== null ? Math.max(-1, +o.b) : -1;
    for (let more = true; more;) { more = false; for (const n of NODES) if (o.got?.[n.id] && !f.got[n.id] && ready(f, n)) { f.got[n.id] = 1; more = true; } } // nur gültige Bäume übernehmen
    return f;
  }
  const count = x => Object.keys(x.got).length;
  const rival = (x, n) => n.end ? NODES.find(m => m.end && m != n && x.got[m.id]) : null;   // schon gewählter anderer Endknoten
  const ready = (x, n) => !x.got[n.id] && !rival(x, n) && n.req.every(q => x.got[q]) && (!n.any.length || n.any.some(q => x.got[q]));
  const costOf = (x, n) => Math.round(n.base * Z.grow ** count(x));
  const on = s => s.maxLoc >= Z.loc;
  function rate(s, d) { // Punkte pro Sekunde aus Zeit; mul gilt auch für Blöcke
    const labs = s.plots.reduce((a, q) => a + (q && E.BUILDS[q.b].id == 'labor' ? q.l : 0), 0);
    const mul = (1 + Z.lab * Math.min(15, labs)) * Math.min(Z.testerMax, 1 + Z.tester * d.staffPow[2]) * (1 + Z.perSite * Math.max(0, d.top - Z.loc));
    return { mul, sec: Z.time / 60 * mul };
  }
  const state = s => s.x.research;
  const add = (s, v) => { if (on(s) && v > 0) state(s).p = Math.min(1e7, state(s).p + v); };
  function buy(s, id, free) { const x = state(s), n = by[id]; if (!n || !free && !on(s) || !ready(x, n)) return null; const c = costOf(x, n); if (!free) { if (x.p < c) return null; x.p -= c; x.sp += c; } x.got[id] = 1; x.n++; return n; }
  function relearn(s, free) { const x = state(s); if (!free && x.re || !count(x)) return false; x.p += x.sp; x.sp = 0; x.got = {}; if (!free) x.re = 1; return true; }
  // Zuschlag für seltene Blöcke; ui-research ruft das beim Ereignis 'block' auf. Rückgabe: Punkte
  function block(s, d, r) { const v = (Z.rare[r] || 0) * rate(s, d).mul; add(s, v); return v; }

  return E.use({
    id: 'research', Z, BRANCH, NODES, by, fresh, load, count, rival, ready, costOf, on, rate, add, buy, relearn, block,
    pre(s, d) {
      const x = state(s); if (!x) return;
      for (const n of NODES) if (x.got[n.id]) for (const k in n.eff) {
        const v = n.eff[k];
        if (k == 'plant') d.plantW = d.plantW.map(w => w * v); else if (k == 'wind') d.wind = 1;
        else if (k == 'star') s.cards.forEach((c, i) => { let a = 0, b = 0; c.forEach((m, q) => { const w = m * E.B.star ** q; a += w; if (q) b += w; }); if (a) d.card[i] *= 1 + v * b / a; });
        else if (ADD[k]) d[k] = (d[k] || 0) + v; else d[k] = (d[k] ?? 1) * v;
      }
    },
    derive(s, d) { d.research = on(s) ? rate(s, d) : { mul: 1, sec: 0 }; },
    tick(s, d, dt) {
      const x = state(s), r = d.research; if (!r) return;
      if (d.wind) s.market[s.coin].tr += Z.wind * dt * .5; // tr zählt je 2 s
      const nb = x.b < 0 ? 0 : Math.max(0, s.blocks - x.b); x.b = s.blocks; if (on(s)) add(s, r.sec * dt + nb * Z.block * r.mul);
    },
    fork(alt) { const f = fresh(); f.n = alt?.n || 0; return f; },
    offline(s, d, sec) { if (d.research) add(s, d.research.sec * Z.off * Math.min(sec, d.offH * 3600)); state(s).b = s.blocks; },
  });
})();
if (typeof window != 'undefined') window.Research = Research;
