/* Ultra: Pflanzen als echte 3D-Körper. Stamm und Äste sind Rohre, das Laub besteht aus vielen Zweigbüscheln (img/ultra/pflanzen.webp, aus echten Baummodellen gerechnet).
   Jede Art gibt es in mehreren Wuchsformen, alle Exemplare einer Form und Gegend sind ein Draw Call. Aus der Ferne reicht eine Form mit weniger, größeren Büscheln. */
(() => {
  if (!window.Ultra) return; const T = THREE, U = Ultra, PI = Math.PI, ECHT = U.O.stil == 'echt', V = (x, y, z) => new T.Vector3(x, y, z), mix = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const zufall = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };

  // ---------- Formen bauen: position, normal, uv, color, aW (Wind, Zufall, Laub 0/1, Verschattung) ----------
  class Bau {
    constructor(seed) { this.R = zufall(seed); this.p = []; this.n = []; this.u = []; this.c = []; this.w = []; this.i = []; }
    r(a, b) { return a + this.R() * (b - a); }
    ecke(p, n, u, v, c, w) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u, v); this.c.push(c.r, c.g, c.b); this.w.push(...w); return this.p.length / 3 - 1; }
    // Kachel im Bogen (8 x 8), b Kacheln breit; r1, r2: rechts und hoch als halbe Kanten
    karte(m, r1, r2, [sp, ze, b = 1], norm, col, w, dreh = 0) { const e = .012, x0 = (sp + e * 2) / 8, x1 = (sp + b - e * 2) / 8, y1 = 1 - (ze + e) / 8, y0 = 1 - (ze + 1 - e) / 8, q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, c]) => { const k = m.clone().addScaledVector(r1, a).addScaledVector(r2, c), n = typeof norm == 'function' ? norm(k) : norm, ww = typeof w == 'function' ? w(k) : w, s = dreh ? -a : a; return this.ecke(k, n, s < 0 ? x0 : x1, c < 0 ? y0 : y1, typeof col == 'function' ? col(k) : col, ww); }); this.i.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
    rohr(P, rad, seg, kachel, hell = .5, wind = 0) { const F = V(0, 0, 1), N = V(), B = V(), D = V(), col = new T.Color(hell, hell, hell), v0 = 1 - kachel[1] / 8, u0 = kachel[0] / 8, e = .004; let alt = null; P.forEach((p, k) => { D.copy(P[Math.min(k + 1, P.length - 1)]).sub(P[Math.max(0, k - 1)]).normalize(); N.crossVectors(Math.abs(D.z) > .9 ? V(1, 0, 0) : F, D).normalize(); B.crossVectors(D, N); const ring = []; for (let j = 0; j <= seg; j++) { const a = j / seg * 2 * PI, n = N.clone().multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a)), s = j / seg * 2, su = s > 1 ? 2 - s : s; ring.push(this.ecke(p.clone().addScaledVector(n, rad[k]), n, u0 + e + su * (.125 - 2 * e), v0 - e - (k % 2) * (.125 - 2 * e), col, [wind * k / P.length, .5, 0, mix(.72, 1, clamp(p.y * 6))])); } if (alt) for (let j = 0; j < seg; j++) this.i.push(alt[j], alt[j + 1], ring[j], ring[j], alt[j + 1], ring[j + 1]); alt = ring; }); }
    kugel(m, r, col) { const g = new T.IcosahedronGeometry(r, 1), P = g.attributes.position, c = new T.Color(col).multiplyScalar(.5), b = this.p.length / 3; for (let i = 0; i < P.count; i++) { const n = V().fromBufferAttribute(P, i); this.ecke(n.clone().add(m), n.normalize(), 7.5 / 8, .5 / 8, c, [.7, .5, -1, 1]); this.i.push(b + i); } }
    fertig() { const g = new T.BufferGeometry(), f = (a, n) => new T.Float32BufferAttribute(a, n); g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('uv', f(this.u, 2)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('aW', f(this.w, 4)); g.setIndex(this.i); return g; }
  }
  const fib = (n, i, R) => { const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996 + (R || 0); return V(Math.cos(a) * r, y, Math.sin(a) * r); }, C = h => new T.Color(h);

  // Laubbaum mit Höhe 1. o: krone [x, z, Mitte y], rad [breit, hoch], ballen, karten je Ballen, gross (Büschel), kachel [Spalte, Zeile, Anzahl], farbe [Schatten, Licht], stamm Radius, gabel Höhe
  function laub(seed, o, fern) {
    const b = new Bau(seed), [cy, rx, ry] = o.krone, mitte = V(b.r(-.03, .03), cy, b.r(-.03, .03)), L = [], n = o.ballen, c1 = C(o.farbe[0]), c2 = C(o.farbe[1]);
    for (let i = 0; i < n; i++) { const d = fib(n, i, seed); if (d.y < -.55) d.y = -.55; const k = b.r(.5, .72); L.push({ m: mitte.clone().add(V(d.x * rx * k, d.y * ry * k, d.z * rx * k)), r: rx * b.r(.42, .56) }); }
    // Stamm und Hauptäste laufen in die Ballen
    const gab = o.gabel, fuss = V(0, -.02, 0), knie = V(b.r(-.012, .012), gab, b.r(-.012, .012)), st = o.stamm; b.rohr(fern ? [fuss, knie] : [fuss, V(0, .025, 0), V(knie.x * .4, gab * .5, knie.z * .5), knie], fern ? [st, st * .7] : [st * 1.5, st * 1.08, st * .86, st * .74], fern ? 4 : 8, [0, 7]);
    if (!fern) for (const q of L.filter((_, i) => i % 2 == 0)) { const z = q.m, h = knie.clone().lerp(z, .5); h.y += .03; h.x *= .75; h.z *= .75; b.rohr([knie.clone().addScaledVector(V(0, -1, 0), .02), h, z.clone().lerp(h, .1)], [st * .52, st * .3, st * .1], 5, [0, 7], .5, .3); }
    const kar = fern ? Math.round(o.karten * .6) : Math.round(o.karten * 1.5), gr = o.gross * (fern ? 1.15 : .84), cl = new T.Color();
    const setze = (p, d, s, innen) => { const zu = V(p.x - mitte.x, (p.y - mitte.y) * rx / ry, p.z - mitte.z), tief = clamp(zu.length() / (rx * 1.02)), nn = zu.clone().normalize().multiplyScalar(.8).addScaledVector(d, .3).add(V(b.r(-.1, .1), .16, b.r(-.1, .1))).normalize(), hoch = clamp((p.y - mitte.y + ry) / (2 * ry)); const bl = d.clone().add(V(b.r(-.45, .45), b.r(-.2, .5), b.r(-.45, .45))).normalize(), re = V(0, 1, 0).cross(bl).normalize(), up = bl.clone().cross(re), a = b.r(-.7, .7), r1 = re.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)).multiplyScalar(s * .5), r2 = up.clone().multiplyScalar(Math.cos(a)).addScaledVector(re, -Math.sin(a)).multiplyScalar(s * .5);
      cl.copy(c1).lerp(c2, clamp(.1 + tief * .45 + hoch * .4 + b.r(-.1, .1))); const [sp, ze, an] = o.kachel, k = b.R() * an | 0; b.karte(p, r1, r2, [sp + k % 8, ze + (k >> 3)], nn, cl, [.35 + tief * .65, b.R(), 1, (innen ? .42 : mix(.45, 1, tief * tief)) * mix(.68, 1, hoch)], b.R() < .5); };
    L.forEach((q, j) => { for (let i = 0; i < kar; i++) { const d = fib(kar, i, seed + j * 1.7), aus = q.m.clone().sub(mitte).normalize(); if (d.dot(aus) < -.45) d.addScaledVector(aus, 1.1).normalize(); setze(q.m.clone().add(V(d.x * q.r, d.y * q.r * .8, d.z * q.r).multiplyScalar(b.r(.62, .95))), d, gr * b.r(.82, 1.2)); } });
    for (let i = 0; i < (fern ? 4 : 12); i++) { const d = fib(12, i, seed); setze(mitte.clone().add(V(d.x * rx * .45, d.y * ry * .5, d.z * rx * .45)), d, gr * 1.35, true); }
    if (o.frucht && !fern) for (let i = 0; i < 26; i++) { const d = fib(26, i, seed + 3); if (d.y < -.5) continue; b.kugel(mitte.clone().add(V(d.x * rx * 1.02, d.y * ry * .98, d.z * rx * 1.02)), .016, o.frucht); }
    return b.fertig();
  }
  // Nadelbaum: Äste in Quirlen, jeder Ast eine geknickte Fläche mit einer zweiten quer dazu
  function tanne(seed, o, fern) {
    const b = new Bau(seed), c1 = C(o.farbe[0]), c2 = C(o.farbe[1]), cl = new T.Color(); b.rohr(fern ? [V(0, -.02, 0), V(0, .93, 0)] : [V(0, -.02, 0), V(0, .3, 0), V(0, .62, 0), V(0, .96, 0)], fern ? [.018, .003] : [.02, .015, .009, .002], fern ? 4 : 7, [1, 7]);
    const Q = fern ? 9 : 19; let w = seed; for (let q = 0; q < Q; q++) { const t = q / (Q - 1), y = mix(o.unten, .955, t ** .92), r = o.breit * (1 - t) ** .82 + .035, n = Math.round(fern ? mix(5, 3, t) : mix(7, 4, t)), neig = mix(-.42, .75, t ** 1.3);
      for (let i = 0; i < n; i++) { w += 2 * PI / n + b.r(-.16, .16); const l = r * b.r(.84, 1.14), nei = neig + b.r(-.1, .1), aus = V(Math.cos(w), 0, Math.sin(w)), quer = V(-Math.sin(w), 0, Math.cos(w)), p0 = V(0, y, 0), p1 = aus.clone().multiplyScalar(l * .55).add(V(0, y + Math.sin(nei + .16) * l * .55, 0)), p2 = aus.clone().multiplyScalar(l * Math.cos(nei * .8)).add(V(0, y + Math.sin(nei - .12) * l, 0)), br = l * (fern ? .46 : .33), ka = b.R() * 8 | 0, sp = (ka % 4) * 2, ze = 4 + (ka >> 2);
        const zeile = (p, k, br, qu) => [-1, 1].map(s => { const pos = p.clone().addScaledVector(qu, s * br), nn = aus.clone().multiplyScalar(.55).add(V(0, .75, 0)).addScaledVector(quer, s * .25).normalize(); cl.copy(c1).lerp(c2, clamp(k * .8 + b.r(-.1, .15))); return b.ecke(pos, nn, (sp + .03 + k * 1.94) / 8, 1 - (ze + .5 - s * .485) / 8, cl, [.2 + k * .8, b.R(), 1, mix(.34, 1, k) * mix(.75, 1, t)]); }), streif = (qu, br, stufen) => { let a = null; for (const [p, k, f] of stufen) { const z = zeile(p, k, br * f, qu); if (a) b.i.push(a[0], z[0], z[1], a[0], z[1], a[1]); a = z; } };
        streif(quer, br, fern ? [[p0, 0, 1], [p2, 1, 1]] : [[p0, 0, 1], [p1, .5, 1], [p2, 1, 1]]); if (!fern) streif(quer.clone().multiplyScalar(.35).add(V(0, .94, 0)), br * .62, [[p0, 0, 1], [p2, 1, 1]]); } }
    return b.fertig();
  }
  function palme(seed, o, fern) {
    const b = new Bau(seed), nei = b.r(.08, .2), P = [], r = [], n = fern ? 3 : 8; for (let i = 0; i <= n; i++) { const t = i / n; P.push(V(nei * t * t, t * .8 - .02, nei * .4 * t)); r.push(mix(.034, .02, t) + (i ? 0 : .016)); } b.rohr(P, r, fern ? 5 : 9, [2, 7], .52);
    const k = P[n].clone(), c1 = C(o.farbe[0]), c2 = C(o.farbe[1]), cl = new T.Color(), W = fern ? 10 : 22; for (let i = 0; i < W; i++) { const t = i / W, w = i * 2.39996, L = b.r(.36, .46), start = mix(1.25, -.35, t ** .8), aus = V(Math.cos(w), 0, Math.sin(w)), quer = V(-Math.sin(w), 0, Math.cos(w)), S = fern ? 2 : 5; let p = k.clone(), a = start, alt = null; const sp = (i % 2) * 2, bei = b.R();
      for (let j = 0; j <= S; j++) { const q = j / S, h = L * .235, zei = [-1, 1].map(s => { const nn = V(0, 1, 0).addScaledVector(aus, .35).addScaledVector(quer, s * .3).normalize(); cl.copy(c1).lerp(c2, clamp(1 - t * .8 + q * .1)); return b.ecke(p.clone().addScaledVector(quer, s * h).add(V(0, -h * .32 * Math.abs(s), 0)), nn, (sp + .03 + q * 1.94) / 8, 1 - (6 + .5 - s * .49) / 8, cl, [q * 1.3, bei, 1, mix(.5, 1, q) * mix(1, .7, t)]); }); if (alt) b.i.push(alt[0], zei[0], zei[1], alt[0], zei[1], alt[1]); alt = zei; p = p.clone().addScaledVector(aus, Math.cos(a) * L / S).add(V(0, Math.sin(a) * L / S, 0)); a -= 1.65 / S; } }
    if (!fern) for (let i = 0; i < 6; i++) b.kugel(k.clone().add(V(Math.cos(i * 1.05) * .035, -.03, Math.sin(i * 1.05) * .035)), .02, '#6d5230'); return b.fertig();
  }
  // Büsche, Hecken, Blumen, Gras: Büschel auf einer Halbkugel, einem Quader oder am Boden
  function busch(seed, o, fern) {
    const b = new Bau(seed), n = fern ? 9 : o.karten, c1 = C(o.farbe[0]), c2 = C(o.farbe[1]), cl = new T.Color(), [sp, ze, an] = o.kachel, [bx, by, bz] = o.mass; for (let i = 0; i < n; i++) { let p, d; if (o.kasten) { const s = b.R(); d = s < .36 ? V(0, 1, 0) : s < .6 ? V(0, .1, 1) : s < .84 ? V(0, .1, -1) : V(b.R() < .5 ? 1 : -1, .1, 0); p = V(d.x ? d.x * bx : b.r(-bx, bx), d.y > .5 ? by : b.r(.1, .92) * by, d.z ? d.z * bz : b.r(-bz, bz)); } else { d = fib(n * 1.5 | 0, i, seed); d.y = Math.abs(d.y) * .9 + .06; d.normalize(); const k = b.r(.45, .8); p = V(d.x * bx * k, d.y * by * k + by * .1, d.z * bz * k); }
      const s = o.gross * b.r(.85, 1.2) * (fern ? 1.6 : 1), bl = d.clone().add(V(b.r(-.4, .4), b.r(-.1, .4), b.r(-.4, .4))).normalize(), re = V(.01, 1, .02).cross(bl).normalize(), up = bl.clone().cross(re), h = clamp(p.y / by); cl.copy(c1).lerp(c2, clamp(h * .8 + b.r(-.15, .3))); const k = b.R() * an | 0; b.karte(p, re.multiplyScalar(s * .5), up.multiplyScalar(s * .5), [sp + k, ze], d.clone().add(V(0, .35, 0)).normalize(), cl, [.3 + h * .5, b.R(), 1, mix(.5, 1, h)], b.R() < .5); } return b.fertig();
  }
  function beet(seed, o, fern) { // einzelne kleine Pflanzen, je zwei gekreuzte Flächen
    const b = new Bau(seed), n = fern ? 4 : o.zahl; for (let i = 0; i < n; i++) { const w = i * 2.39996, r = Math.sqrt((i + .4) / n) * o.weit, p = V(Math.cos(w) * r, 0, Math.sin(w) * r), k = o.kachel[i % o.kachel.length], s = o.gross * b.r(.8, 1.2) * (fern ? 1.6 : 1), a0 = b.r(0, 3), cl = new T.Color(o.farbe[0]).lerp(C(o.farbe[1]), b.R()), ob = o.oben && C(o.oben[0]).lerp(C(o.oben[1]), b.R()); for (const a of [0, PI / 2]) { const re = V(Math.cos(a + a0), 0, Math.sin(a + a0)); b.karte(p.clone().add(V(0, s * .43, 0)), re.multiplyScalar(s * .5), V(0, s * .5, 0).add(V(b.r(-.1, .1) * s, 0, b.r(-.1, .1) * s)), [k, 6], V(0, 1, 0), o.oben ? (p => p.y > s * .3 ? ob : cl) : cl, q => [q.y > s * .3 ? o.wind : 0, .9 + b.R() * .1, o.laub || 0, q.y > s * .3 ? 1 : .62], 0); } } return b.fertig();
  }

  // ---------- Arten. Nummern wie im Spiel (mapart.js, spr): 0-3 Laub, 4-6 Nadel und dunkel, 7 Pappel, 8 Busch, 9 Hecke, 10 Blumen, 11 Schilf, 12 Obst, 13 Blüte, 16 Palme ----------
  const TS = [0, 0, 16], IN = [0, 2, 8], AR = {
    0: { f: laub, n: 2, herbst: 1, krone: [.6, .4, .33], ballen: 12, karten: 10, gross: .3, kachel: IN, farbe: ['#48672a', '#78963f'], stamm: .03, gabel: .3 },
    1: { f: laub, n: 3, herbst: 1, krone: [.63, .36, .34], ballen: 13, karten: 10, gross: .31, kachel: TS, farbe: ['#3f682b', '#739a45'], stamm: .03, gabel: .32 },
    2: { f: laub, n: 2, herbst: 1, krone: [.64, .32, .34], ballen: 12, karten: 10, gross: .29, kachel: TS, farbe: ['#56752c', '#93a64a'], stamm: .026, gabel: .34 },
    3: { f: laub, n: 2, herbst: 1, krone: [.6, .43, .33], ballen: 14, karten: 10, gross: .32, kachel: TS, farbe: ['#33602a', '#6c9c46'], stamm: .034, gabel: .27 },
    4: { f: tanne, n: 2, herbst: 0, breit: .31, unten: .1, farbe: ['#23422a', '#4d7a48'] },
    5: { f: tanne, n: 2, herbst: 0, breit: .235, unten: .07, farbe: ['#264a2c', '#56854b'] },
    6: { f: tanne, n: 2, herbst: 0, breit: .36, unten: .14, farbe: ['#1f3d2b', '#47714a'] },
    7: { f: laub, n: 2, herbst: 1, krone: [.56, .15, .42], ballen: 13, karten: 9, gross: .2, kachel: TS, farbe: ['#41702a', '#86ae48'], stamm: .02, gabel: .16 },
    8: { f: busch, n: 3, herbst: .6, mass: [.5, .8, .5], karten: 30, gross: .5, kachel: [0, 3, 4], farbe: ['#3f6426', '#86ab48'] },
    9: { f: busch, n: 1, herbst: 0, kasten: 1, mass: [.55, .56, .18], karten: 58, gross: .34, kachel: [4, 3, 4], farbe: ['#33592a', '#6d9a45'], fest: 1 },
    10: { f: beet, n: 2, herbst: 0, zahl: 10, weit: .42, gross: .34, kachel: [4, 5, 6], farbe: ['#c4c4c4', '#e6e6e6'], wind: .3 },
    11: { f: beet, n: 1, herbst: 0, zahl: 9, weit: .3, gross: .62, kachel: [7], farbe: ['#6a7a3a', '#928f50'], laub: 1, wind: .9 },
    17: { f: beet, n: 3, herbst: 0, zahl: 13, weit: .85, gross: 1.05, kachel: [7], farbe: ['#c0a058', '#d6b76c'], oben: ['#efd28a', '#ffeab0'], laub: 1, wind: .9 },
    19: { f: beet, n: 2, herbst: 0, zahl: 8, weit: .5, gross: 1, kachel: [7], farbe: ['#8d9c70', '#a3b080'], oben: ['#b094ee', '#d2bcff'], laub: 1, wind: .5 },
    12: { f: laub, n: 2, herbst: 1, krone: [.6, .42, .34], ballen: 11, karten: 10, gross: .31, kachel: IN, farbe: ['#48702a', '#86ab42'], stamm: .032, gabel: .28, frucht: '#d0301f' },
    13: { f: laub, n: 2, herbst: .8, krone: [.62, .43, .33], ballen: 12, karten: 11, gross: .3, kachel: TS, farbe: ['#dd8fa8', '#ffd3df'], stamm: .032, gabel: .3 },
    16: { f: palme, n: 3, herbst: 0, farbe: ['#4a6b2c', '#93ab4c'] } };
  const FORM = {}, form = (c, v, fern) => { const k = c + '-' + v + (fern ? 'f' : ''); return FORM[k] || (FORM[k] = AR[c].f(c * 37 + v * 11 + 5, AR[c], fern)); };

  // ---------- Material ----------
  const bild = { value: null }, zeit = {}; U.warte.push(new Promise(ok => { const i = new Image(); i.onload = () => { // Mip-Stufen je Kachel, damit Nachbarn nicht einbluten
    const lv = []; let N = i.width, src = i; for (let l = 0; l < 7; l++) { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; const q = N / 8, w = src.width / 8; for (let k = 0; k < 64; k++) g.drawImage(src, k % 8 * w, (k >> 3) * w, w, w, k % 8 * q, (k >> 3) * q, q, q); lv.push(c); src = c; N /= 2; } const t = new T.Texture(lv[0]); t.mipmaps = lv; t.generateMipmaps = false; t.premultiplyAlpha = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 8; t.needsUpdate = true; bild.value = t; ok(); }; i.onerror = ok; i.src = U.DIR + 'pflanzen.webp'; }));
  const WIND = `vec3 weg(vec3 p){ float ph=instanceMatrix[3].x*.31+instanceMatrix[3].z*.23; p.xz+=uSway*aW.x*(vec2(sin(uT*1.15+ph),cos(uT*.93+ph*1.3))*.011*p.y+vec2(sin(uT*2.7+aW.y*40.+ph),sin(uT*2.3+aW.y*33.))*.0045); if(aW.z>.5&&aW.y<uSnow*iS.z*.42||aW.z<-.5&&uSnow>.3)p=vec3(0.,.3,0.); return p; }\n`;
  function stoffe(u) {
    if (U.pflanzM) return U.pflanzM; const un = { tP: bild, uT: u.U, ...u.SE }, KO = 'attribute vec4 aW,iS;uniform float uT,uSway,uSnow;\n', m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, alphaToCoverage: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.ZeroFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }); m.shadowSide = T.DoubleSide; m.customProgramCacheKey = () => 'pflanze3d';
    m.onBeforeCompile = s => { Object.assign(s.uniforms, un, U.un);
      s.vertexShader = KO + 'varying vec2 vQ;varying vec4 vA,vS;varying vec3 vN3,vP3,vLi;\n' + U.LICHTKEGEL + WIND + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=weg(position);vQ=uv;vA=aW;vS=iS;vN3=normalize(mat3(instanceMatrix)*normal);vP3=(instanceMatrix*vec4(transformed,1.)).xyz;vLi=kegel(vP3,vN3);');
      s.fragmentShader = `uniform sampler2D tP;uniform float uSnow,uAutumn,uSpring,uT;varying vec2 vQ;varying vec4 vA,vS;varying vec3 vN3,vP3,vLi;
        float hh(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.54);}float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
        float cl(vec2 p){p=p*.026+vec2(uT*.014,uT*.007);return smoothstep(.56,.68,nn(p)*.75+nn(p*2.7)*.25);}\n` + s.fragmentShader.replace('#include <color_fragment>', `
        vec4 t=vA.z<-.5?vec4(1.):texture2D(tP,vQ);t.rgb/=max(t.a,.02);float lod=max(0.,.5*log2(max(dot(dFdx(vQ),dFdx(vQ)),dot(dFdy(vQ),dFdy(vQ)))*4194304.)),a=t.a*(1.+min(lod,5.)*.2);a=clamp((a-.42)/max(fwidth(a),.03)+.5,0.,1.);if(a<.06)discard;
        vec3 k=vColor;float lum=dot(t.rgb,vec3(.3,.59,.11)),sd=vS.x;
        if(vA.z>.5){ t.rgb=mix(t.rgb,vec3(lum),.65); float au=smoothstep(.08+sd*.4,.45+sd*.45,uAutumn)*vS.z;vec3 h=sd<.34?vec3(.84,.62,.14):sd<.62?vec3(.74,.40,.13):sd<.8?vec3(.56,.24,.13):vec3(.66,.52,.18);k=mix(k,h*(.62+.6*vA.y),au);k=mix(k,k*vec3(1.1,1.12,.88),uSpring*.8*vS.z);k=mix(k,vec3(.46,.41,.37)*(.7+.6*vA.y),min(1.,uSnow*vS.z*1.1)*.9); ${ECHT ? '' : 't.rgb=mix(t.rgb,vec3(.5+(lum-.46)*.35),.75);k*=1.42;'} }
        diffuseColor=vec4(t.rgb*2.*k*vS.w*mix(1.,vA.w,.85),a);
        float sn=max(vS.y,smoothstep(sd*.5,sd*.5+.35,uSnow));if(sn>.01){float f=smoothstep(-.05,.5,normalize(vN3).y*.75+(lum-.42)*.9+(nn(vP3.xz*2.3+vP3.y*2.)-.5)*.5)*sn*(vA.z>.5?.9:.5);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.885,.95)*(.62+.38*vA.w)*(.75+.5*lum),f);}
        diffuseColor.rgb*=mix(vec3(1.),vec3(.74,.78,.9),cl(vP3.xz));`)
        .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal),geometryNormal=normal;').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vLi*2.6;'); };
    const d = new T.ShaderMaterial({ roh: 1, uniforms: un, side: T.DoubleSide, vertexShader: KO + 'varying vec2 vQ;varying float vL;' + WIND.replace(/p\.xz\+=uSway.*?; if/, 'if').replace('float ph=instanceMatrix[3].x*.31+instanceMatrix[3].z*.23;', '') + 'void main(){vQ=uv;vL=aW.z;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(weg(position),1.);}', fragmentShader: '#include <packing>\nuniform sampler2D tP;varying vec2 vQ;varying float vL;void main(){if(vL>-.5&&texture2D(tP,vQ).a<.4)discard;gl_FragColor=packDepthToRGBA(gl_FragCoord.z);}' });
    return U.pflanzM = { m, d };
  }

  // ---------- Alle Pflanzen der Karte ----------
  const teil = (g, iS, kug) => { const q = new T.BufferGeometry(); for (const a in g.attributes) q.setAttribute(a, g.attributes[a]); q.setIndex(g.index); q.setAttribute('iS', iS); q.boundingSphere = kug; return q; };
  U.wald = (root, { FA, FB, key, rk, n, U: zt, SE }) => {
    const { m, d } = stoffe({ U: zt, SE }), G = new Map(), alle = [], nachOrt = {}, M = new T.Matrix4(), Q = new T.Quaternion(), S = V(), P = V(), auf = V(0, 1, 0), grp = new T.Group(); root.add(grp); let fernAn = null;
    for (let i = 0; i < n; i++) { const c = FB[i * 4], a = AR[c]; if (!a) continue; const x = FA[i * 4], z = FA[i * 4 + 2], aus = Math.abs(x) > 122 || Math.abs(z) > 120, zg = aus ? 240 : 84, v = aus ? 0 : hash(x, z * 3) * a.n | 0, k = [c, v, aus ? 'a' : 'i', Math.floor((x + 42) / zg), Math.floor((z + 42) / zg)].join(); let q = G.get(k); if (!q) G.set(k, q = { c, v, aus, L: [] }); q.L.push(i); }
    const matrix = (i, s) => { const c = FB[i * 4], x = FA[i * 4], z = FA[i * 4 + 2], a = AR[c], h = hash(z, x + 7); Q.setFromAxisAngle(auf, a.fest ? FB[i * 4 + 3] * PI / 2 : h * 6.283); S.set(s * (.93 + h * .16), s * (.94 + hash(x + 3, z) * .16), s * (.93 + h * .16)); return M.compose(P.set(x, FA[i * 4 + 1], z), Q, S); };
    for (const q of G.values()) { q.L.sort((a, b) => rk[a] - rk[b]); const N = q.L.length, iS = new Float32Array(N * 4), bb = new T.Box3(); q.L.forEach((i, j) => { const x = FA[i * 4], z = FA[i * 4 + 2], s = FA[i * 4 + 3], sn = FB[i * 4 + 2]; iS.set([FB[i * 4 + 1], sn, AR[q.c].herbst * (sn > .5 ? .6 : 1), .9 + hash(x, z) * .2], j * 4); bb.expandByPoint(P.set(x - s * .6, FA[i * 4 + 1] - .2, z - s * .6)); bb.expandByPoint(P.set(x + s * .6, FA[i * 4 + 1] + s * 1.1, z + s * .6)); });
      const kug = bb.getBoundingSphere(new T.Sphere()), at = new T.InstancedBufferAttribute(iS, 4); q.fern = teil(form(q.c, q.v, true), at, kug); q.nah = q.aus ? q.fern : teil(form(q.c, q.v), at, kug); const o = q.o = new T.InstancedMesh(q.nah, m, N); o.customDepthMaterial = d; o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; o.raycast = () => { }; o.userData.pflanze = 1;
      q.L.forEach((i, j) => { const s = FA[i * 4 + 3], k = key[i]; o.setMatrixAt(j, matrix(i, k ? .0001 : s)); if (k) (nachOrt[k] = nachOrt[k] || []).push([o, j, i, s]); }); grp.add(o); alle.push(q); }
    const alt = U.deckung; U.deckung = (k, s) => { alt && alt(k, s); for (const [o, j, i, g] of nachOrt[k] || []) { o.setMatrixAt(j, matrix(i, Math.max(.0001, g * s))); o.instanceMatrix.needsUpdate = true; } U.neu = true; };
    U.dichte = d => { for (const q of alle) { let c = 0; while (c < q.L.length && rk[q.L[c]] <= d) c++; q.o.count = c; } U.neu = true; };
    U.fern = weit => { const f = weit > 78; if (f === fernAn) return; fernAn = f; for (const q of alle) q.o.geometry = f ? q.fern : q.nah; U.neu = true; };
    U.waldInfo = () => ({ netze: alle.length, pflanzen: alle.reduce((a, q) => a + q.L.length, 0), nah: alle.reduce((a, q) => a + q.L.length * q.nah.index.count / 3, 0), fern: alle.reduce((a, q) => a + q.L.length * q.fern.index.count / 3, 0) });
  };
  U.baeume = () => { const c = document.createElement('canvas'); c.width = c.height = 64; return Promise.resolve(c); }; // die alten Baumbilder braucht Ultra nicht mehr
})();
