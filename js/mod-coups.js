/* Überfälle und Einbruchschutz (kein DOM). Heißt im Code coups, weil es bis Version 93 auch eigene Coups gab und Spielstände den Namen tragen. Oberfläche: ui-coups.js, Diebe im Raum: world.js (diebe).
   Überfall: Ab und zu brechen Diebe am aktuellen Standort die Tür auf (tor), schleichen zu den Racks, packen Karten ein und rennen hinaus. Jeder Dieb hat drei Abschnitte (rein, packt, raus), in denen man ihn mit einem Zugriff (grab) erwischen kann. Die angezeigte Chance ist die echte.
   Kameras melden früher und machen Zugriffe sicherer, die Stahltür hält die Diebe länger auf, die Notrufleitung holt die Polizei, die alle fasst, die noch da sind. Security greift von allein zu und macht eigene Zugriffe schneller und sicherer.
   Wer entkommt, nimmt ein paar Karten mit. Sie liegen dann im Versteck der Bande (lost). Gefasste Diebe verraten es: Nach jedem Überfall kommt der Anteil zurück, den man gefasst hat, bei der Hälfte der Diebe also die Hälfte, bei allen alles. Was im selben Überfall wegkommt, zählt erst beim nächsten mit.
   Zustand s.x.coups = { lv:{cam,tuer,ruf} Stufen, in: s bis zum nächsten Überfall, raid: {tor Sekunden, bis die Tür nachgibt, t, cd, auto, pol, pro Profibande, k gestohlen, n, th:[{z Abschnitt, t Rest, T Dauer, w wartet so lange vor der Tür, i Karte, k Anzahl}]} | null, lost: [Anzahl je Karte im Versteck],
   gut: Einsatz eines Coups aus einem alten Spielstand, wird zurückgezahlt, st, wall }. Überfälle gibt es nur, solange man da ist. */
const Coups = (() => {
  // ---------- Zahlen ----------
  const Z = {
    loc: 1, first: 420, gap: [1500, 2700],        // ab diesem Standort; der erste kommt nach so vielen Sekunden dort, danach in diesem Abstand
    n: [[1, 2], [4, 3], [7, 4]],                  // ab Standort: so viele Diebe
    tor: 7, t: [11, 8, 8], late: 4, fast: .04, profi: [5, .35],            // tor: so lange brechen sie an der Tür, vorher läuft keine Uhr; dann rein, packen, raus (s); jeder weitere kommt später; je Standort so viel schneller. profi: ab diesem Standort mit dieser Chance eine Profibande, die vorher die Notrufleitung kappt
    hit: .7, hitMax: .96, zug: 6.5,              // Zugriff: Chance, höchstens, Pause danach (s)
    secu: [.045, .12, .45, 15, 7],                // Security: Wirkung je Stufe (höchstens 1), dadurch mehr Chance, kürzere Pause, eigener Zugriff alle ... bis ... s
    part: .012, voll: .1, bounty: 30,             // jeder Dieb nimmt diesen Anteil der Karten mit, zusammen liegt höchstens dieser Anteil im Versteck (danach trägt jeder nur noch eine Karte weg); Finderlohn je gefasstem Dieb (Sekunden Ertrag)
  };
  // Ausrüstung: add = Wirkung je Stufe, sec = Preis in Sekunden Ertrag, loc = nötiger Standort je Stufe
  const GEAR = [
    { id: 'cam', name: 'Kameras', text: 'Sehen Diebe schon im Treppenhaus.', add: 4, hit: .04, sec: [150, 420, 1100], loc: [1, 3, 6], info: l => `Diebe ${l * 4} s früher bemerkt, Zugriff +${l * 4} %` },
    { id: 'tuer', name: 'Stahltür', text: 'Geht schwer auf. Vor allem von innen.', add: 4, sec: [150, 420, 1100], loc: [1, 3, 6], info: l => `Diebe brauchen ${l * 4} s länger nach draußen` },
    { id: 'ruf', name: 'Notrufleitung', text: 'Direkt auf den Schreibtisch der Wache.', at: [33, 29, 26], sec: [200, 540, 1400], loc: [2, 4, 7], info: l => `Polizei nach ${[33, 29, 26][l - 1]} s da und fasst alle, die noch im Haus sind` },
  ], GB = Object.fromEntries(GEAR.map(g => [g.id, g]));

  // ---------- Hilfen ----------
  const X = s => s.x.coups, num = (v, lo, hi, z = 0) => typeof v == 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : z, base = d => Math.max(d.norm, .5), sum = a => a.reduce((x, y) => x + y, 0);
  const fresh = () => ({ lv: { cam: 0, tuer: 0, ruf: 0 }, in: Z.first, raid: null, lost: E.CARDS.map(() => 0), gut: 0, wall: 0, st: { raid: 0, sauber: 0, dieb: 0, weg: 0, karten: 0, zur: 0, all: 0 } });
  const secu = d => Math.min(1, Z.secu[0] * (d.staffPow?.[6] || 0)), ganz = p => Math.round(p * 100) / 100;
  function gain(s, v, e) { s.eur = Math.min(E.MAX, s.eur + v); const w = v - e; if (w > 0) for (const k of ['free', 'run', 'life']) s[k] = Math.min(E.MAX, s[k] + w); } // wie ein Handelsgewinn: zählt nicht zur Schwierigkeit

  // ---------- Ausrüstung ----------
  const lvl = (s, id) => X(s).lv[id], gearCost = (s, d, id) => { const l = lvl(s, id); return l < 3 ? Math.max(50, GB[id].sec[l] * base(d)) : 0; };
  const gearWhy = (s, d, id) => { const l = lvl(s, id); return l >= 3 ? 'voll' : E.hoechst(s) < GB[id].loc[l] ? 'zu' : s.eur < gearCost(s, d, id) ? 'geld' : ''; };
  function buyGear(s, d, id) { if (!GB[id] || gearWhy(s, d, id)) return false; s.eur -= gearCost(s, d, id); X(s).lv[id]++; return true; }

  // ---------- Überfall ----------
  let warten = () => false, halt = () => false; // die Oberfläche sagt, wann kein Überfall beginnen soll und wann ein laufender stillsteht (ein Fenster liegt darüber)
  const open = s => E.topSite(s) >= Z.loc, hit = (s, d) => ganz(Math.min(Z.hitMax, Z.hit + GB.cam.hit * lvl(s, 'cam') + Z.secu[1] * secu(d))), pause = d => Z.zug * (1 - Z.secu[2] * secu(d)), anzahl = loc => Z.n.reduce((a, [l, n]) => loc >= l ? n : a, 2);
  const beste = s => { let r = -1; s.cards.forEach((n, i) => { if (n > 0 && (r < 0 || E.CARDS[i].rate > E.CARDS[r].rate)) r = i; }); return r; };
  function starte(s, d, emit = () => {}, rnd = E.zufall, pro) {
    const x = X(s), i = beste(s); if (x.raid || i < 0) return null; const n = anzahl(d.top), f = 1 - Z.fast * d.top, k = Math.max(1, Math.min(Math.round(d.used * Z.part), Math.floor((d.used * Z.voll - lostN(s)) / n))), ruf = lvl(s, 'ruf'); pro = pro ?? (d.top >= Z.profi[0] && rnd() < Z.profi[1]);
    x.raid = { tor: Z.tor, t: 0, cd: 0, auto: secu(d) ? 6 : -1, pol: ruf && !pro ? GB.ruf.at[ruf - 1] : -1, pro: +pro, n, k: 0, got: 0, th: Array.from({ length: n }, (_, j) => { const T = [Z.t[0] * f + GB.cam.add * lvl(s, 'cam') + j * Z.late, Z.t[1] * f, Z.t[2] * f + GB.tuer.add * lvl(s, 'tuer')]; return { z: 0, t: T[0], T, i, k, w: j * Z.late }; }) };
    x.st.raid++; emit('coups:raid', { n, pro: +pro }); return x.raid;
  }
  const da = r => r.th.filter(q => q.z < 3).length;
  function fasse(s, r, q) { q.z = 4; r.got++; X(s).st.dieb++; }
  // Zugriff auf Dieb j. Rückgabe { ok } oder null, wenn es gerade nicht geht
  function grab(s, d, j, emit = () => {}, rnd = E.zufall, auto) {
    const r = X(s).raid, q = r?.th[j]; if (!q || q.z > 2 || r.tor > 0 || !auto && r.cd > 0) return null; const ok = rnd() < hit(s, d); if (auto) r.auto = Z.secu[3] - (Z.secu[3] - Z.secu[4]) * secu(d); else r.cd = pause(d);
    if (ok) fasse(s, r, q); emit('coups:grab', { j, ok, auto: !!auto }); if (!da(r)) schluss(s, d, emit); return { ok };
  }
  function stehle(s, r, q) { let k = q.k, got = 0; for (const i of [q.i, ...E.CARDS.map((_, i) => i).sort((a, b) => E.CARDS[b].rate - E.CARDS[a].rate)]) { const n = Math.min(k, s.cards[i]); if (n > 0) { s.cards[i] -= n; X(s).lost[i] += n; k -= n; got += n; } if (!k) break; } q.z = 3; r.k += got; X(s).st.weg++; X(s).st.karten += got; }
  function schluss(s, d, emit, pol) { const x = X(s), r = x.raid; x.raid = null; const v = r.got * Z.bounty * base(d), b = zurueck(s, d, Math.ceil(Math.max(0, lostN(s) - r.k) * r.got / r.n - 1e-9)); if (v) gain(s, v, 0); if (!r.k && r.got) x.st.sauber++; if (b.n && !lostN(s)) x.st.all++; emit('coups:end', { n: r.n, got: r.got, k: r.k, v, pol: !!pol, zur: b.n, sold: b.sold, e: b.e, rest: lostN(s) }); }
  function raidTick(s, d, dt, emit, rnd) {
    const r = X(s).raid; if (r.tor > 0) { if ((r.tor -= dt) > 0) return; dt = -r.tor; r.tor = 0; emit('coups:auf', { n: r.n }); } r.t += dt; r.cd = Math.max(0, r.cd - dt);
    for (const q of r.th) if (q.z < 3 && (q.t -= dt) <= 0) { if (q.z == 2) { stehle(s, r, q); emit('coups:weg', { k: q.k }); } else { q.z++; q.t += q.T[q.z]; } }
    if (!da(r)) return schluss(s, d, emit); if (r.pol > 0 && (r.pol -= dt) <= 0) { for (const q of r.th) if (q.z < 3) fasse(s, r, q); return schluss(s, d, emit, true); }
    if (r.auto > 0 && (r.auto -= dt) <= 0) { const l = r.th.map((q, j) => j).filter(j => r.th[j].z < 3).sort((a, b) => rest(r.th[a]) - rest(r.th[b])); grab(s, d, l[0], emit, rnd, true); } // die Wache nimmt sich den vor, der am weitesten ist
  }
  const rest = q => q.z > 2 ? 0 : q.t + (q.z < 1 ? q.T[1] : 0) + (q.z < 2 ? q.T[2] : 0); // Sekunden, bis er draußen ist

  // ---------- Versteck ----------
  const lostN = s => sum(X(s).lost);
  function zurueck(s, d, left) { // so viele Karten aus dem Versteck: auf freie Plätze, der Rest wird verkauft
    const x = X(s); let frei = Math.max(0, d.slots - sum(s.cards)); const r = { n: 0, sold: 0, e: 0 };
    for (let i = x.lost.length - 1; i >= 0 && left > 0; i--) { const n = Math.min(left, x.lost[i]); if (!n) continue; x.lost[i] -= n; left -= n; const a = E.passt(s, i) ? Math.min(n, frei) : 0, b = n - a; s.cards[i] += a; frei -= a; r.n += n; r.sold += b; r.e += b * E.CARDS[i].cost * E.B.used; } if (r.e) gain(s, r.e, r.e); x.st.zur += r.n; return r;
  }

  function tick(s, d, dt, emit, rnd) {
    const x = X(s); x.wall = Date.now(); if (x.gut) { s.eur = Math.min(E.MAX, s.eur + x.gut); x.gut = 0; }
    if (x.raid) return halt() ? undefined : raidTick(s, d, dt, emit, rnd); if (!open(s) || d.used < 12) return;
    if (x.in > 0) x.in -= dt; else if (!warten() && !s.fault && !s.x.contacts?.case && !s.x.events?.choice) { x.in = Z.gap[0] + (Z.gap[1] - Z.gap[0]) * rnd(); starte(s, d, emit, rnd); }
  }
  function load(o) {
    const f = fresh(), int = (v, lo, hi, z) => Math.floor(num(v, lo, hi, z)); for (const g of GEAR) f.lv[g.id] = int(o.lv?.[g.id], 0, 3); f.in = num(o.in, 0, Z.gap[1], Z.first); f.lost = f.lost.map((_, i) => int(o.lost?.[i], 0, 1e6)); for (const k in f.st) f.st[k] = num(o.st?.[k], 0, E.MAX);
    f.gut = num(o.gut, 0, E.MAX) + (o.play ? num(o.play.c, 0, E.MAX) : 0); // ein laufender Überfall wird beim Laden vergessen, ein laufender Coup aus Version 73 bis 93 erstattet
    return f;
  }

  [['cou1', 'Schönen Gruß an die Wache', 'Einen Überfall ohne Verlust abgewehrt', x => x.st.sauber >= 1], ['cou2', 'Sammelstelle', '25 Diebe gefasst', x => x.st.dieb >= 25], ['cou3', 'Alles wieder da', 'Alle gestohlenen Karten zurückbekommen', x => x.st.all >= 1]].forEach(([id, name, text, ok]) => E.ACH.push({ id, name, text, ok: s => !!X(s) && ok(X(s)) }));

  return E.use({
    voll(s) { for (const g of GEAR) X(s).lv[g.id] = 3; }, leer(s) { for (const g of GEAR) X(s).lv[g.id] = 0; }, // Sandbox
    id: 'coups', Z, GEAR, fresh, load, state: X, lvl, gearCost, gearWhy, buyGear, open, hit, pause, secu, starte, grab, da, rest, lostN, zurueck, tick, get warten() { return warten; }, set warten(f) { warten = f; }, get halt() { return halt; }, set halt(f) { halt = f; },
    revalue(x, n) { if (x.gut) x.gut = n(x.gut); },
    offline(s, d, sec) { const x = X(s); x.raid = null; x.in = Math.max(x.in, 90); }, // wer weg war, wird nicht sofort überfallen
    fork(a) { const f = fresh(); if (a) f.st = { ...a.st }; f.in = Z.gap[0]; return f; },
  });
})();
if (typeof globalThis != 'undefined') globalThis.Coups = Coups;
