/* Eigener Coin: gründen, pflegen oder abziehen. Alles erfunden und mit Spielgeld. Oberfläche in ui-token.js. Läuft auch in Node.
   Zustand s.x.token: c = laufender Coin oder null, wait Sekunden bis zur nächsten Gründung, storm Shitstorm-Sekunden, suit Klage, debt Restschuld,
   rr Rugpulls in diesem Durchgang, grave letzter toter Coin; bleibt über Neustarts: n gegründet, rugs, best größter Marktwert in Ertragsminuten.
   Marktwert = Sekunden Ertrag (hängt an Vertrauen, Bekanntheit, Hype) mal geglätteter Bruttoertrag g; so passt er in jede Phase. */
const Token = (() => {
  // ---------- Balancing ----------
  const Z = {
    loc: 8, forkLoc: 6, forks: 2,
    launch: 300,                               // Gründungskosten in Sekunden Ertrag
    cap: 1650, hypeCap: 1.1,                   // Marktwert in Sekunden Ertrag bei vollem Vertrauen und voller Bekanntheit, Hype-Aufschlag
    fee: .27,                                  // höchster Zusatzertrag durch Gebühren
    own: .9, slice: .05, sliceF: .55, sliceTrust: 5, sliceCd: 300, ownMin: .1, // Anteil am Start, kleiner Verkauf
    fameDown: .004, trustDown: .004, hypeHalf: 100, // Verfall je Minute (Anteil), Halbwertszeit des Hypes in s
    trust0: 40, trustRug: 9, trustOld: 3,      // Startvertrauen, minus je Rugpull in diesem Durchgang / früher
    wise: .82,                                 // Werbung und Vertrauen wirken je Rugpull schwächer
    rugFall: .35, wait: 1800, storm: 1200,     // Beute fällt je Rugpull, Gründungspause, Dauer des Shitstorms
    sell: .9, razzia: 400,                     // Shitstorm: Verkaufspreise; im Schnitt nach so vielen ruhigen Sekunden ist das nächste Weltereignis eine Razzia
    suit: .45, suitSec: .025, suitMin: .1, suitPay: .5, // Klage: Chance, minus je Security-Stufe, Mindestchance, Rückzahlung
  };
  // cost in Sekunden Ertrag, rp Forschungspunkte, own abgegebener Anteil; Wirkung: t Vertrauen, f Bekanntheit, h Hype
  const ACTS = [
    { id: 'ad', name: 'Werbung', text: 'Ein Influencer mit Ringlicht.', cost: 25, cd: 90, t: -1, f: 14, h: 18 },
    { id: 'deal', name: 'Partnerschaft', text: 'Hände schütteln, Logo tauschen.', cost: 50, cd: 240, t: 9, f: 8, h: 8, flop: .2 },
    { id: 'dev', name: 'Entwickler-Update', text: 'Behebt Fehler und erfindet neue.', rp: 4, cost: 40, cd: 150, t: 12, f: 1, h: 5 },
    { id: 'drop', name: 'Airdrop', text: 'Verschenkt 2 % deiner Anteile.', cost: 20, own: .02, cd: 300, t: 5, f: 12, h: 14 },
  ];
  const MILES = [1e3, 1e4, 1e5, 1e6, 4e6];
  const COLORS = ['#ffd23f', '#ff9a5a', '#ff7aa8', '#c58bff', '#7fa2ff', '#6fd3ff', '#7ee07a', '#f3e9da'];
  const SYMS = 8; // Zeichen liegen als SVG in ui-token.js
  const NEWS = [ // [Vertrauen, Bekanntheit, Hype, Kursruck, Text]
    [0, 3, 14, .05, 'Ein Hamster handelt {c}. Mit Gewinn.'], [2, 2, 6, .03, 'Dönerladen nimmt jetzt {c}'], [0, 4, 12, .04, 'Talkshow streitet über {c}'], [3, 1, 4, .02, 'Prüfer findet bei {c} nur Kaffeeflecken'], [0, 2, 16, .06, 'Rapper reimt {c} auf {c}'],
    [-3, 1, -8, -.07, 'Ein Wal hat {c} verkauft und winkt'], [-4, 0, -4, -.04, '{c}-Webseite zeigt eine Stunde lang Katzen'], [-3, 1, -6, -.05, 'Forum fragt: Wer steckt hinter {c}?'], [-2, 0, -8, -.05, '{c}-Fans warten auf den Mond, der Mond wartet zurück']];

  const fresh = () => ({ c: null, wait: 0, storm: 0, suit: null, debt: 0, rr: 0, grave: null, n: 0, rugs: 0, best: 0 });
  const lim = (x, lo, hi, z = lo) => { x = typeof x == 'number' ? x : NaN; return isFinite(x) ? Math.min(hi, Math.max(lo, x)) : z; };
  const cleanName = t => String(t ?? '').normalize('NFC').replace(/[^\p{L}\p{N} .!&'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14).trim();
  const cleanTic = t => String(t ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
  const face = o => ({ name: cleanName(o.name) || 'Namenlos', tic: cleanTic(o.tic).length > 1 ? cleanTic(o.tic) : 'XX', sym: Math.floor(lim(o.sym, 0, SYMS - 1)), col: Math.floor(lim(o.col, 0, COLORS.length - 1)) });
  function load(o) {
    const f = fresh(); if (!o || typeof o != 'object') return f;
    f.wait = lim(o.wait, 0, Z.wait); f.storm = lim(o.storm, 0, Z.storm); f.debt = lim(o.debt, 0, 1e60); f.rr = Math.floor(lim(o.rr, 0, 99)); f.n = Math.floor(lim(o.n, 0, 1e6)); f.rugs = Math.floor(lim(o.rugs, 0, 1e6)); f.best = lim(o.best, 0, 1e4);
    if (o.suit && typeof o.suit == 'object') f.suit = { in: lim(o.suit.in, 0, 600), amt: lim(o.suit.amt, 0, 1e60) };
    if (o.grave && typeof o.grave == 'object') f.grave = { ...face(o.grave), loot: lim(o.grave.loot, 0, 1e60) };
    const c = o.c; if (c && typeof c == 'object') f.c = { ...face(c), t: lim(c.t, 0, 100), f: lim(c.f, 0, 100), h: lim(c.h, 0, 100), own: lim(c.own, 0, Z.own), z: lim(c.z, -.6, .6, 0), g: lim(c.g, 0, 1e60), age: lim(c.age, 0, 1e9), hold: lim(c.hold, 0, 1e8), mile: Math.floor(lim(c.mile, 0, MILES.length)), in: lim(c.in, 0, 400), earn: lim(c.earn, 0, 1e60), m: lim(c.m, 0, 60),
      cd: Object.fromEntries([...ACTS.map(a => a.id), 'sell'].map(k => [k, lim(c.cd?.[k], 0, 600)])), hist: Array.isArray(c.hist) ? c.hist.filter(x => typeof x == 'number' && isFinite(x) && x >= 0).slice(-90) : [],
      log: Array.isArray(c.log) ? c.log.slice(0, 4).filter(l => Array.isArray(l)).map(l => [lim(l[0], -1, 1, 0), String(l[1]).slice(0, 90)]) : [] };
    return f;
  }
  const st = s => s.x.token;
  const open = s => !!st(s).c || s.sites[Z.loc].own > 0 || s.forks >= Z.forks && s.sites[Z.forkLoc].own > 0;
  const refG = (s, d) => Math.max(1, st(s).c?.g || d.norm);
  const launchCost = (s, d) => Math.max(1e3, d.norm * Z.launch);
  const capSec = c => Z.cap * (.12 + .88 * c.f / 100) * (.25 + .75 * c.t / 100) * (1 + Z.hypeCap * c.h / 100) * Math.exp(c.z);
  const cap = (s, d) => st(s).c ? capSec(st(s).c) * refG(s, d) : 0;      // Marktwert in €
  const price = (s, d) => cap(s, d) / 1e9;                                // eine Milliarde Coins
  const feeRate = c => c ? Z.fee * (c.t / 100) ** 1.3 * (.2 + .8 * c.f / 100) : 0;
  const wise = s => Z.wise ** (st(s).rr + Math.min(5, st(s).rugs - st(s).rr) * .3);
  const startTrust = s => Math.max(8, Z.trust0 - Z.trustRug * st(s).rr - Z.trustOld * Math.min(5, Math.max(0, st(s).rugs - st(s).rr)));
  const actCost = (s, d, a) => a.cost * refG(s, d);
  const useRp = (s, a) => !!a.rp && !!s.x.research && s.maxLoc >= 2;
  const suitP = (s, d) => Math.max(Z.suitMin, Z.suit - Z.suitSec * d.staffPow[6]);
  const loot = (s, d) => st(s).c ? cap(s, d) * st(s).c.own * Z.rugFall ** st(s).rr : 0;
  const sliceVal = (s, d) => cap(s, d) * Z.slice * Z.sliceF * Z.rugFall ** st(s).rr;
  const add = (c, k, v) => { c[k] = Math.min(100, Math.max(0, c[k] + (v > 0 ? v * (1 - c[k] / 100) : v))); }; // oben wird es zäh
  const log = (c, dir, t) => { c.log.unshift([dir, t]); c.log.length = Math.min(4, c.log.length); };

  function launch(s, d, o, free) {
    const x = st(s), name = cleanName(o.name), tic = cleanTic(o.tic); if (x.c || !free && (!open(s) || x.wait > 0) || !name || tic.length < 2) return null;
    const cost = launchCost(s, d); if (!free) { if (s.eur < cost) return null; s.eur -= cost; }
    x.n++; x.c = { ...face({ ...o, name, tic }), t: startTrust(s), f: 6, h: 55 * wise(s), own: Z.own, z: 0, g: Math.max(1, d.norm), age: 0, hold: 60, mile: 0, in: 60, earn: 0, m: 0, cd: Object.fromEntries([...ACTS.map(a => a.id), 'sell'].map(k => [k, 0])), hist: [], log: [] };
    x.c.hist.push(price(s, d)); log(x.c, 1, `${name} ist live. Drei Leute klatschen.`); return x.c;
  }
  const can = (s, d, a) => { const c = st(s).c; if (!c || c.cd[a.id] > 0) return 'warten'; if (a.own && c.own - a.own < Z.ownMin) return 'anteil'; if (useRp(s, a)) return s.x.research.p >= a.rp ? '' : 'punkte'; return s.eur >= actCost(s, d, a) ? '' : 'geld'; };
  function act(s, d, id, rnd = Math.random) { // Rückgabe null oder { flop }
    const a = ACTS.find(q => q.id == id), c = st(s).c; if (!a || can(s, d, a)) return null;
    if (useRp(s, a)) s.x.research.p -= a.rp; else s.eur -= actCost(s, d, a);
    c.cd[id] = a.cd; if (a.own) c.own -= a.own; const w = wise(s);
    if (a.flop && rnd() < a.flop) { add(c, 't', -5); add(c, 'h', -6); log(c, -1, 'Der neue Partner ist ein Briefkasten'); return { flop: true }; }
    add(c, 't', a.t > 0 ? a.t * w : a.t); add(c, 'f', a.f * w); add(c, 'h', a.h * w); c.z = Math.min(.5, c.z + .02);
    log(c, 1, { ad: 'Alle reden über ' + c.name, deal: c.name + ' hat jetzt Freunde mit Krawatte', dev: 'Update ist da. Der Knopf ist jetzt runder.', drop: 'Es regnet ' + c.name }[id]); return { flop: false };
  }
  function sellSlice(s, d) { const c = st(s).c; if (!c || c.cd.sell > 0 || c.own - Z.slice < Z.ownMin - 1e-9) return 0; const v = sliceVal(s, d); c.own -= Z.slice; c.cd.sell = Z.sliceCd; add(c, 't', -Z.sliceTrust); c.z = Math.max(-.5, c.z - .04); c.earn += v; log(c, -1, 'Der Gründer hat ein paar Anteile verkauft'); return E.cash(s, v); }
  function rug(s, d, rnd = Math.random) { // alles verkaufen. Rückgabe { e, name, hist }
    const x = st(s), c = x.c; if (!c) return null; const e = E.cash(s, loot(s, d)), hist = [...c.hist];
    x.rr++; x.rugs++; x.wait = Z.wait; x.storm = Z.storm; x.grave = { name: c.name, tic: c.tic, sym: c.sym, col: c.col, loot: e }; x.c = null;
    if (rnd() < suitP(s, d)) { const mild = 1 - Math.min(.5, .025 * d.staffPow[6]), amt = e * Z.suitPay * mild; if (x.suit) { x.debt += x.suit.amt; } x.suit = { in: 60 + rnd() * 180, amt }; }
    return { e, name: c.name, hist, holders: Math.round(c.hold), face: x.grave };
  }

  return E.use({
    id: 'token', Z, ACTS, MILES, COLORS, SYMS, fresh, load, cleanName, cleanTic, open, launchCost, capSec, cap, price, feeRate, startTrust, actCost, useRp, suitP, loot, sliceVal, can, launch, act, sellSlice, rug, state: st,
    revalue(x, n) { x.debt = n(x.debt); if (x.suit) x.suit.amt = n(x.suit.amt); if (x.grave) x.grave.loot = n(x.grave.loot); if (x.c) { x.c.g = n(x.c.g); x.c.earn = n(x.c.earn); x.c.hist = (x.c.hist || []).map(v => n(v)); } },
    pre(s, d) { const x = st(s); if (!x) return; if (x.c) d.sell *= 1 + feeRate(x.c); if (x.storm > 0) d.sell *= Z.sell; },
    derive(s, d) { const x = st(s), r = x?.c ? feeRate(x.c) : 0; d.tokenFee = d.gross * r / (1 + r); if (x?.debt > 0) d.debtE += Math.min(x.debt, d.gross * .4); },
    tick(s, d, dt, emit, rnd) {
      const x = st(s); x.wait = Math.max(0, x.wait - dt); if (x.storm > 0 && (x.storm = Math.max(0, x.storm - dt)) == 0) emit('token:calm', {});
      const ev = s.x.events; if (x.storm > 0 && ev && !ev.cur && !ev.plan && ev.last != 'razzia' && rnd() < dt / Z.razzia && E.EVENTS?.some(e => e.id == 'razzia')) ev.plan = 'razzia'; // mod-events prüft selbst, ob sie möglich ist
      if (x.suit && (x.suit.in -= dt) <= 0) { const a = x.suit.amt, pay = Math.min(s.eur, a); s.eur -= pay; x.debt += a - pay; x.suit = null; emit('token:suit', { amt: a, rest: a - pay }); }
      if (x.debt > 0) { const p = Math.min(x.debt, s.eur, d.gross * .4 * dt); s.eur -= p; x.debt = x.debt - p < 1 ? 0 : x.debt - p; } // Ratenzahlung, kein Entkommen durch leeres Konto
      const c = x.c; if (!c) return; c.age += dt; for (const k in c.cd) c.cd[k] = Math.max(0, c.cd[k] - dt);
      c.g += (Math.max(1, d.norm) - c.g) * Math.min(1, dt / 90); c.earn += (d.tokenFee || 0) * dt;
      c.f *= 1 - Z.fameDown * dt / 60; c.t *= 1 - Z.trustDown * dt / 60; c.h *= .5 ** (dt / Z.hypeHalf);
      c.m += dt; let n = 0;
      while (c.m >= 2 && n++ < 30) {
        c.m -= 2; c.z = Math.max(-.5, Math.min(.5, c.z * .975 + (rnd() + rnd() + rnd() - 1.5) * .05)); const p = price(s, d); c.hist.push(+p.toPrecision(5)); if (c.hist.length > 90) c.hist.shift(); x.best = Math.max(x.best, capSec(c) / 60);
        c.hold += (60 * 10 ** (5 * c.f / 100) * (.3 + .7 * c.t / 100) - c.hold) * .02;
        while (c.mile < MILES.length && c.hold >= MILES[c.mile]) { const m = MILES[c.mile++]; add(c, 'h', 14); add(c, 't', 4); log(c, 1, `${E.fmt(m)} Leute halten ${c.name}`); emit('token:milestone', { n: m, name: c.name }); }
      }
      if (c.m > 60) c.m = 0;
      if ((c.in -= dt) <= 0) { c.in = 90 + rnd() * 120; const good = rnd() < .35 + .4 * c.t / 100 - .06 * x.rr, l = NEWS.filter(q => q[3] > 0 == good), q = l[Math.floor(rnd() * l.length)]; add(c, 't', q[0]); add(c, 'f', q[1]); add(c, 'h', q[2]); c.z = Math.max(-.5, Math.min(.5, c.z + q[3] * 2)); const t = q[4].replaceAll('{c}', c.name); log(c, good ? 1 : -1, t); emit('token:news', { text: t, dir: good ? 1 : -1 }); }
    },
    fork(alt) { const f = fresh(); f.n = alt?.n || 0; f.rugs = alt?.rugs || 0; f.best = alt?.best || 0; return f; },
    offline(s, d, sec) { const x = st(s), t = Math.min(sec, d.offH * 3600); x.wait = Math.max(0, x.wait - sec); x.storm = Math.max(0, x.storm - sec); const c = x.c; if (!c) return; for (const k in c.cd) c.cd[k] = Math.max(0, c.cd[k] - sec); c.h *= .5 ** (sec / Z.hypeHalf); const m = Math.min(120, t / 60); c.f *= (1 - Z.fameDown) ** m; c.t *= (1 - Z.trustDown) ** m; },
  });
})();
if (typeof window != 'undefined') window.Token = Token;
