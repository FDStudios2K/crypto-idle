/* Kraftwerke, eigene Gebäude, Bauplatz, Baugerüst und Deko für die große Karte.
   Alles liefert { group, h, tick(t,dt) }, Mitte im Ursprung, Boden y=0. Sichtseiten sind +x, +z und oben.
   Bewegliches läuft über live(): eine InstancedMesh je Sorte, damit jedes Bauwerk unter 6 Draw Calls bleibt. */
window.BuildArt = (() => {
  const T = THREE, { box, cyl, shape, at } = K, group = (...m) => K.group(m.flat(9)), PI = Math.PI, TAU = PI * 2, G = { mat: 'glow' };
  const rnd = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
  const many = (n, f) => Array.from({ length: Math.max(0, n) }, (_, i) => f(i));
  const clamp = (l, m) => Math.max(1, Math.min(m, Math.round(l) || 1));
  const O = new T.Object3D(), UP = new T.Vector3(0, 1, 0);
  const WARM = '#ffe08a', WOOD = '#a8693c', GOLD = '#ffc53a', STEEL = '#8b97a8', DARK = '#3a3346', CREAM = '#fff1dc', GRASS = '#86c45a';

  // ---------- Grundformen ----------
  const mesh = (g, c, x, y, z, mat = 'lit') => { const m = new T.Mesh(K.paint(g, c), K[mat]); m.position.set(x, y, z); return m; };
  // Kantiger Klumpen (Wolke, Fels, Baumkrone); y = Mitte
  // Kleine Kugeln und dünne Ringe mit weniger Ecken als im Baukasten
  const ball = (r, c, x = 0, y = 0, z = 0, o = {}) => { const k = r < .16 ? [6, 4] : r < .5 ? [9, 6] : [16, 10], m = mesh(new T.SphereGeometry(r, ...k), c, x, y + r, z, o.mat); if (o.s) m.scale.set(...o.s); return m; };
  const torus = (r, t, c, x = 0, y = 0, z = 0, o = {}) => { const m = mesh(new T.TorusGeometry(r, t, t < .13 ? 5 : 7, o.seg || (r < .8 ? 12 : 24)), c, x, y, z, o.mat); m.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0); return m; };
  const lump = (r, c, x, y, z, s, mat) => { const g = new T.IcosahedronGeometry(r, 1); g.computeVertexNormals(); const m = mesh(g, c, x, y, z, mat); if (s) m.scale.set(...s); return m; };
  const beam = (p, q, r, c, seg = 5, mat) => {
    const a = new T.Vector3(...p), d = new T.Vector3(...q).sub(a), l = d.length(), m = mesh(new T.CylinderGeometry(r, r, l, seg), c, 0, 0, 0, mat);
    m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(UP, d.normalize()); return m;
  };
  const pipe = (pts, r, c, mat) => pts.slice(1).flatMap((q, i) => [beam(pts[i], q, r, c, 8, mat), i ? ball(r * 1.15, c, pts[i][0], pts[i][1] - r * 1.15, pts[i][2], { mat: mat || 'lit' }) : null]);
  // Halbkugel, y = Unterkante
  const dome = (r, c, x, y, z, mat, sy = 1) => { const m = mesh(new T.SphereGeometry(r, 18, 8, 0, TAU, 0, PI / 2), c, x, y, z, mat); m.scale.y = sy; return m; };
  const hyR = u => .62 + .38 * ((u - .7) / .7) ** 2;
  // Kühlturm mit farbigen Ringen
  const hyper = (r, h, x, y, z, base, band, top = '#dfe9ee') => {
    let g = new T.CylinderGeometry(1, 1, h, 22, 10, true); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const f = r * hyR(p.getY(i) / h + .5); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); }
    g.computeVertexNormals(); g = g.toNonIndexed();
    const m = mesh(g, base, x, y + h / 2, z), q = g.attributes.position, c = g.attributes.color, B = new T.Color(band);
    for (let i = 0; i < q.count; i += 3) { const u = (q.getY(i) + q.getY(i + 1) + q.getY(i + 2)) / 3 / h + .5, k = Math.floor(u * 10); if (k == 8 || k == 6) for (let j = 0; j < 3; j++) c.setXYZ(i + j, B.r, B.g, B.b); }
    const R = r * hyR(1);
    return [m, torus(R, h * .018 + .06, top, x, y + h, z, { rx: PI / 2 }), cyl(R, R, .02, '#6d8794', x, y + h - .12, z, { seg: 20 }), cyl(r * 1.06, r * 1.1, .3, '#c9c3bd', x, y, z, { seg: 20 })];
  };
  const tree = (x, z, s = 1, k = 0) => k ? [cyl(.1 * s, .13 * s, .6 * s, WOOD, x, 0, z, { seg: 6 }), ...many(3, i => cyl(.02, (.85 - i * .2) * s, .95 * s, ['#3c8a5a', '#469a62', '#55ab6c'][i], x, (.45 + i * .6) * s, z, { seg: 8 }))]
    : [cyl(.1 * s, .14 * s, .9 * s, WOOD, x, 0, z, { seg: 6 }), lump(.75 * s, '#5bab4e', x, 1.45 * s, z), lump(.5 * s, '#74c25a', x + .35 * s, 1.85 * s, z + .2 * s)];
  const bush = (x, z, s = 1, c = '#5fb052') => lump(.45 * s, c, x, .25 * s, z, [1.2, .9, 1.2]);
  // Fensterraster: Seite 'z' (Blick nach +z) oder 'x'. u0 = Mitte des Rasters entlang der Wand, f = Wandebene
  const wins = (side, u0, y0, f, nx, ny, dx, dy, w, h, seed = 1, c = '#4c86a8', p = .45) => many(nx * ny, i => {
    const u = u0 + (i % nx - (nx - 1) / 2) * dx, y = y0 + Math.floor(i / nx) * dy, on = rnd(i * 3.1 + seed * 17) < p, o = on ? G : {}, col = on ? WARM : c;
    return side == 'z' ? box(w, h, .08, col, u, y, f, o) : box(.08, h, w, col, f, y, u, o);
  });
  const pad = (w, d, top, edge) => [box(w, .16, d, edge, 0, -.16, 0), box(w - .5, .05, d - .5, '#' + new T.Color(top).multiplyScalar(.84).getHexString(), 0, 0, 0)];
  const fence = (w, d, c, gap = 0) => { // niedriger Zaun, vorne (+z) Lücke in der Mitte
    const r = [], X = w / 2, Z = d / 2, rail = (l, x, z, a) => r.push(box(a ? .07 : l, .08, a ? l : .07, c, x, .72, z), box(a ? .07 : l, .08, a ? l : .07, c, x, .36, z));
    rail(w, 0, -Z); rail(d, -X, 0, 1); rail(d, X, 0, 1); const l = (w - gap) / 2; rail(l, -X + l / 2, Z); rail(l, X - l / 2, Z);
    const n = Math.round(w / 2), m = Math.round(d / 2);
    for (let i = 0; i <= n; i++) { const x = -X + w * i / n; r.push(box(.12, .9, .12, c, x, 0, -Z)); if (Math.abs(x) >= gap / 2 - .01) r.push(box(.12, .9, .12, c, x, 0, Z)); }
    for (let i = 1; i < m; i++) { const z = -Z + d * i / m; r.push(box(.12, .9, .12, c, -X, 0, z), box(.12, .9, .12, c, X, 0, z)); }
    return r;
  };
  const lamp = (x, z, h = 2.6) => [cyl(.05, .07, h, DARK, x, 0, z, { seg: 6 }), ball(.2, '#fff0b0', x, h - .05, z, G)];
  const bolt = (s, x, y, z, ry = 0, c = '#ffe23d') => { const m = shape([[.1, 1], [-.42, -.12], [-.05, -.12], [-.16, -1], [.42, .2], [.04, .2], [.3, 1]], .12, c, x, y, z, { mat: 'glow', ry }); m.scale.set(s, s, 1); return m; };

  // ---------- Bauwerk: statisches wird verschmolzen, live() bleibt beweglich ----------
  const make = () => {
    const root = new T.Group(), body = new T.Group(), run = []; body.position.y = .16; root.add(body);
    const add = (...m) => { m.flat(9).forEach(x => x && body.add(x)); };
    // Ein Teilesatz (nur EIN Material) n-fach; fn(o, i, t, daten) stellt Lage und Größe ein
    const live = (parts, items, fn, col) => {
      if (!items.length) return;
      const src = K.bake(group(parts)).children[0], im = new T.InstancedMesh(src.geometry, src.material, items.length);
      src.geometry.boundingSphere = new T.Sphere(new T.Vector3(0, 6, 0), 26); im.userData.live = true; im.castShadow = src.castShadow;
      if (col) items.forEach((it, i) => im.setColorAt(i, new T.Color(col(it, i))));
      const step = t => { for (let i = 0; i < items.length; i++) { O.position.set(0, 0, 0); O.rotation.set(0, 0, 0); O.scale.set(1, 1, 1); fn(O, i, t, items[i]); O.updateMatrix(); im.setMatrixAt(i, O.matrix); } im.instanceMatrix.needsUpdate = true; };
      step(0); run.push(step); body.add(im); return im;
    };
    // Wölkchen aus [x,y,z,größe,steighöhe]
    const smoke = (src, per = 6, c = '#ffffff', speed = .13) => live([lump(1, c, 0, 0, 0)], src.flatMap((s, k) => many(per, i => [s, i / per, k + i * 7])), (o, i, t, [s, ph, seed]) => {
      const p = (t * speed * (.9 + .2 * rnd(s[0] + s[2])) + ph) % 1, w = Math.sin(t * .7 + seed) * .12, r = s[3] * (.35 + p * .8) * (.75 + rnd(seed + 5) * .5) * Math.min(1, p * 7) * Math.min(1, (1 - p) * 3.2);
      const j = s[3] * p * .75; o.position.set(s[0] + (p * p * .35 + w * p) * s[4] + (rnd(seed) - .5) * 2 * j, s[1] + p * s[4], s[2] - p * p * .2 * s[4] + (rnd(seed + 3) - .5) * 2 * j); o.rotation.set(seed, seed * 2 + p, 0); o.scale.setScalar(Math.max(.001, r));
    });
    const done = h => {
      const g = K.bake(root); let H = h;
      if (!H) { const b = new T.Box3(), q = new T.Box3(); g.children.forEach(m => { if (!m.userData.live) b.union(q.setFromObject(m)); }); H = b.max.y; }
      return { group: g, h: H, tick(t) { for (let i = 0; i < run.length; i++) run[i](t); } };
    };
    return { add, live, smoke, done };
  };

  // ================= KRAFTWERKE =================
  function solar(L) {
    const b = make(), rich = L >= 8; b.add(pad(18, 18, rich ? '#d8cfa6' : '#a9cf78', '#c7a86a'));
    // Häuschen mit Solardach, wächst zum Betriebsgebäude
    const hx = 6.6, hz = 5.6, hh = 2 + (L >= 4 ? 1.6 : 0);
    b.add(box(3.4, hh, 3.6, '#fff0d8', hx, 0, hz), box(3.5, .3, 3.7, '#e8743c', hx, 0, hz), box(.8, 1.5, .1, '#2f8f8a', hx - .8, 0, hz + 1.8), wins('z', hx + .7, .8, hz + 1.82, 1, 1, 1, 1, 1, .7, 2, '#4c86a8', 1), wins('x', hz, .8, hx + 1.72, 2, L >= 4 ? 2 : 1, 1.5, 1.6, .8, .7, 4, '#4c86a8', .6));
    const roof = (c, w, d, y, x, z, a) => [K.box(w, .16, d, '#e9eef2', x, y, z, { rx: a }), K.box(w - .2, .16, d - .2, c, x, y + .05, z, { rx: a }), many(3, i => K.box(.05, .16, d - .2, '#9cc4ea', x - w / 2 + w * (i + 1) / 4, y + .07, z, { rx: a }))];
    b.add(box(3.4, .8, 1.5, '#fff0d8', hx, hh, hz - .95), roof('#2a4fa8', 4, 4.4, hh + .55, hx, hz, .3));
    // Modultische, die langsam der Sonne folgen
    const spots = many(10, i => [i % 2 ? 1.1 : -5.6, -6.9 + Math.floor(i / 2) * 3.35]), cell = L >= 9 ? '#2b1f66' : L >= 5 ? '#20408f' : '#2f62c4', frame = rich ? GOLD : '#eef3f7';
    b.add(spots.map(([x, z], i) => i < L ? [cyl(.13, .18, 1.1, STEEL, x - 1.7, 0, z, { seg: 6 }), cyl(.13, .18, 1.1, STEEL, x + 1.7, 0, z, { seg: 6 }), box(5.6, .03, 2, rich ? '#c9bd8c' : '#93bb62', x, .05, z)]
      : [box(5.4, .05, .1, '#f6e6a8', x, .05, z - .9), box(5.4, .05, .1, '#f6e6a8', x, .05, z + .9), box(.1, .05, 1.8, '#f6e6a8', x - 2.7, .05, z), box(.1, .05, 1.8, '#f6e6a8', x + 2.7, .05, z)]));
    const sun = t => .52 + Math.sin(t * .25) * .16;
    b.live([box(6, .1, 2.6, frame, 0, -.05, 0), box(5.8, .1, 2.4, cell, 0, 0, 0), many(5, i => box(.05, .1, 2.4, '#9cc4ea', -2.9 + 5.8 * (i + 1) / 6, .015, 0)), box(5.8, .1, .05, '#9cc4ea', 0, .015, 0)],
      spots.slice(0, L), (o, i, t, s) => { o.position.set(s[0], 1.25, s[1]); o.rotation.x = sun(t); });
    // Lichtreflex, der über die Module läuft
    b.live([box(.34, .02, 2.3, '#d8f2ff', 0, 0, 0, G)], spots.slice(0, L), (o, i, t, s) => { const p = (t * .22 + i * .13) % 1, a = sun(t), u = p < .5 ? p * 2 : 0; o.position.set(s[0] - 2.7 + u * 5.4, 1.25 + .09 * Math.cos(a), s[1] + .09 * Math.sin(a)); o.rotation.x = a; o.scale.x = u ? Math.sin(u * PI) + .01 : .001; });
    // Speicher, Wechselrichter, Sonnenturm
    b.add(many(L >= 3 ? Math.min(4, Math.floor((L - 1) / 2)) : 0, i => [box(2.6, 1.5, 1.1, i % 2 ? '#2fa59a' : '#ff8a3d', 6.6, 0, 2.6 - i * 1.55), many(4, k => box(.3, .14, .06, k <= L % 5 ? '#8dff8a' : '#2f5a4a', 5.8 + k * .5, 1.1, 3.18 - i * 1.55, G)), bolt(.32, 7.92, .7, 2.65 - i * 1.55, PI / 2)]));
    if (L >= 6) { const H = 5 + (L - 6) * 1.5, tx = 6.7, tz = -6.6; b.add(cyl(.5, 1, H, CREAM, tx, 0, tz), cyl(.76, .82, .6, '#ff8a3d', tx, H * .42, tz), cyl(.62, .7, .6, '#ff8a3d', tx, H * .72, tz), cyl(.9, .5, .5, GOLD, tx, H, tz), ball(.85, '#fff2a0', tx, H + .4, tz, G), L >= 10 ? [torus(1.6, .09, '#ffd84a', tx, H + 1.25, tz, { mat: 'glow', rx: 1.2 }), torus(2, .07, '#ffb03a', tx, H + 1.25, tz, { mat: 'glow', rx: 1.9, ry: .5 }), many(8, i => K.box(.16, .9, .16, '#ffe88a', tx + Math.cos(i * TAU / 8) * 1.5, H + .8 + 0, tz + .1 + Math.sin(i * TAU / 8) * 1.5, G))] : null); }
    b.add(bush(8.2, 8.1), bush(4.2, 8), tree(-8, 8, .7), L >= 2 ? [bush(-6.4, 8.2, .8), lamp(3.9, 7.9)] : null);
    return b.done();
  }

  function wind(L) {
    const b = make(); b.add(pad(18, 18, '#8fcf66', '#6da04c'), lump(4.6, '#7fc25a', -3, -1.5, -3, [1.3, .55, 1.2]), lump(3, '#9bd873', 5, -1.1, -5.5, [1.3, .55, 1]));
    const P = [[0, -.5], [-6, 4], [6, -5.5], [-6.4, -5], [5.6, 4.6], [0, -7], [-.6, 6.6], [-7.4, -.4]], n = Math.min(L, 8), H = 7 + L * .42;
    const T1 = P.slice(0, n).map(([x, z], i) => { const big = i == 0 ? 1 + (L >= 9 ? (L - 8) * .28 : 0) : .82 + rnd(i) * .16; return { x, z, h: H * big, s: big * (1 + L * .02), v: 1.5 / big + rnd(i) * .4 }; });
    const A = PI / 4, stripe = L >= 5 ? '#ff5a4a' : '#ffffff';
    b.add(P.map(([x, z], i) => i < n ? null : [cyl(.95, .95, .05, '#a58f68', x, .03, z), torus(.95, .07, '#ffd23f', x, .08, z, { rx: PI / 2 }), many(4, k => box(.1, .5, .1, '#ff7a3a', x + Math.cos(k * PI / 2) * .5, .05, z + Math.sin(k * PI / 2) * .5))]));
    b.add(T1.map((w, i) => [cyl(1, 1.15, .3, '#d9d2c4', w.x, 0, w.z), cyl(.17 * w.s, .36 * w.s, w.h, i == 0 && L >= 10 ? GOLD : '#fbf7ef', w.x, .2, w.z, { seg: 12 }), cyl(.25 * w.s, .28 * w.s, .6, stripe, w.x, w.h * .55, w.z, { seg: 12 }), cyl(.21 * w.s, .24 * w.s, .6, stripe, w.x, w.h * .75, w.z, { seg: 12 }),
      box(.62 * w.s, .6 * w.s, 1.5 * w.s, i == 0 && L >= 9 ? '#ffb03a' : '#eef2f4', w.x, w.h, w.z, { ry: A }), box(.3, .7, .06, '#4c86a8', w.x + .2, .3, w.z + .37 * w.s)]));
    const blade = i => { const m = shape([[-.1, .2], [-.28, .9], [-.1, 3.4], [.04, 3.4], [.16, .8], [.1, .2]], .07, '#ffffff', 0, 0, 0, { rz: i * TAU / 3 }); return m; }, tip = i => { const a = i * TAU / 3 + PI / 2 + .01; return K.box(.2, .5, .09, '#ff5a4a', Math.cos(a) * 3.05, Math.sin(a) * 3.05 - .25, .035, { rz: a - PI / 2 }); };
    b.live([many(3, blade), many(3, tip), ball(.32, '#ff8a3d', 0, -.32, 0, { s: [1, 1, 1.3] })], T1, (o, i, t, w) => { const d = .86 * w.s; o.position.set(w.x + d * .707, w.h + .3 * w.s, w.z + d * .707); o.rotation.set(0, A, -t * w.v - i * 1.3, 'YXZ'); o.scale.setScalar(w.s); });
    b.live([ball(.13, '#ff4038', 0, 0, 0, G)], T1, (o, i, t, w) => { o.position.set(w.x, w.h + .62 * w.s, w.z); o.scale.setScalar(Math.sin(t * 2.4 + i) > .2 ? 1.3 : .35); });
    // Schafe, Hütte, Blumen, Umspannkasten
    const sheep = (x, z, r) => { const g = group(lump(.42, '#fffaf0', 0, .6, 0, [1.35, 1, 1]), ball(.2, '#4a3a48', .58, .5, 0), [[-.3, .2], [.3, .2], [-.3, -.2], [.3, -.2]].map(q => box(.1, .35, .1, '#4a3a48', q[0], 0, q[1]))); return at(g, x, .05, z, r); };
    b.add(many(Math.min(6, 1 + Math.floor(L / 2)), i => sheep([2.6, 3.8, -3.4, 8, 2.2, -2.8][i], [5.4, 7, 7.3, .6, 1.8, 3][i], i * 1.3)));
    b.add(many(18, i => { const x = rnd(i) * 16 - 8, z = rnd(i + 50) * 16 - 8; return z > -2 ? box(.16, .22, .16, ['#ffd23f', '#ff7a9a', '#ffffff'][i % 3], x, .05, z) : null; }), bush(8, 8), tree(8, -8.1, 1, 1));
    if (L >= 3) b.add(box(2.4, 1.7, 1.8, '#c9503c', 7, 0, 1.8), K.box(2.7, .15, 1.3, '#4b3c55', 7, 1.95, 2.35, { rx: .6 }), K.box(2.7, .15, 1.3, '#4b3c55', 7, 1.95, 1.25, { rx: -.6 }), box(.6, 1.1, .08, CREAM, 6.6, 0, 2.72), box(.6, .5, .08, WARM, 7.5, .7, 2.72, G));
    if (L >= 6) b.add(many(L - 5, i => [box(1, 1.2, .9, '#4a8fd0', 3.4 + i * 1.15, 0, 8.1), box(.7, .12, .06, '#8dff8a', 3.4 + i * 1.15, .85, 8.58, G)]));
    return b.done(T1[0].h + 3.6 * T1[0].s);
  }

  function gas(L) {
    const b = make(); b.add(pad(18, 18, '#b9b2b6', '#6a5d70'), many(6, i => box(1.2, .03, .25, '#ffd23f', -6 + i * 2.4, .05, 8.2)));
    const w = 5.5 + L * .55, hh = 3 + L * .16, hx = -8 + w / 2, hz = 1.2, X = hx + w / 2, Z = hz + 2.7; // Turbinenhalle
    b.add(box(w, hh, 5.4, '#f08a3c', hx, 0, hz), box(w + .1, .6, 5.5, '#4b3c55', hx, 0, hz), box(w + .3, .3, 5.7, CREAM, hx, hh, hz), box(w + .06, .35, 5.46, CREAM, hx, hh * .62, hz), box(2, 2, .1, '#4b3c55', hx - w / 2 + 1.6, 0, Z), many(4, i => box(1.8, .1, .06, '#ffd23f', hx - w / 2 + 1.6, .3 + i * .45, Z + .06)),
      wins('z', hx + 1.2, 1, Z + .02, Math.floor((w - 3.2) / 1.1), 1, 1.1, 1, .7, .8, 5, '#4c86a8', .8), wins('x', hz, 1, X + .02, 4, 1, 1.2, 1, .8, .8, 6, '#4c86a8', .8));
    const fans = many(1 + Math.floor(L / 2), i => [hx - w / 2 + 1.3 + i * 1.75, hh + .55, hz + .8]).filter(f => f[0] < X - .7);
    b.add(fans.map(f => [cyl(.75, .8, .45, STEEL, f[0], hh + .2, f[2]), cyl(.66, .66, .02, DARK, f[0], hh + .65, f[2])]));
    b.live([box(1.2, .06, .22, '#fff1dc', 0, 0, 0), box(.22, .06, 1.2, '#fff1dc', 0, 0, 0), cyl(.16, .16, .14, '#ff5a4a')], fans, (o, i, t, f) => { o.position.set(f[0], hh + .69, f[2]); o.rotation.y = t * 7 + i; });
    // Schornsteine in Rot-Weiß
    const nS = Math.min(6, 1 + Math.floor(L / 2)), sH = i => 6 + L * .55 - (i % 2) * 1.1, st = many(6, i => [-7 + i * 2.75, -5.6]);
    b.add(st.map(([x, z], i) => i >= nS ? [cyl(.9, .9, .06, '#8f8692', x, .04, z), torus(.7, .06, '#ffd23f', x, .12, z, { rx: PI / 2 })] : [box(2, 1.3, 2, '#5f5568', x, 0, z), many(6, k => { const H = sH(i) / 6, r = q => .78 - q * .055; return cyl(r(k + 1), r(k), H, k % 2 ? '#fff5ea' : '#e8493c', x, 1.2 + k * H, z); }), torus(.47, .1, DARK, x, 1.2 + sH(i), z, { rx: PI / 2 }), cyl(.42, .42, .03, '#ffb45a', x, 1.18 + sH(i), z, G)]));
    b.smoke(st.slice(0, nS).map(([x, z], i) => [x, 1.4 + sH(i), z, .95 + L * .03, 6]), 6, '#f3ecf2', .16);
    // Kugeltanks und Rohre
    const nT = L >= 9 ? 4 : L >= 7 ? 3 : L >= 4 ? 2 : 1, tk = [[5.8, 5.4], [5.8, 1.5], [1.4, 6.6], [-2.4, 6.6]];
    b.add(tk.slice(0, nT).map(([x, z], i) => { const r = i < 2 ? 1.6 : 1.15; return [many(6, k => cyl(.09, .09, 1.6, STEEL, x + Math.cos(k * TAU / 6) * r * .8, 0, z + Math.sin(k * TAU / 6) * r * .8, { seg: 5 })), ball(r, i % 2 ? '#ffe6c9' : '#ffffff', x, .8, z), torus(r + .02, .09, '#2fa59a', x, .8 + r, z, { rx: PI / 2 }), cyl(.25, .25, .25, '#ff5a4a', x, .75 + 2 * r, z)]; }));
    b.add(pipe([[X, 1.6, 2.6], [4.1, 1.6, 2.6], [4.1, 1.6, 5.2], [5, 1.6, 5.2]], .17, '#ffd23f'), L >= 3 ? pipe([[X, 2.2, .2], [7.9, 2.2, .2], [7.9, 2.2, -5.4], [-6.3 + (nS - 1) * 2.75, 2.2, -5.4]], .2, '#2fa59a') : null, L >= 6 ? pipe([[X, 2.7, -.4], [4.3, 2.7, -.4], [4.3, 2.7, -3.4], [-7, 2.7, -3.4], [-7, 1, -4.6]], .2, '#ff5a4a') : null);
    // Fackel mit Flamme
    if (L >= 2) { const fx = -7.4, fz = 6.4, fh = 4 + L * .3; b.add(many(4, k => beam([fx + (k % 2 ? .4 : -.4), 0, fz + (k > 1 ? .4 : -.4)], [fx, fh, fz], .05, STEEL)), cyl(.22, .16, .5, DARK, fx, fh - .1, fz)); b.live([lump(.5, '#ff8a2a', 0, .55, 0, [.8, 1.5, .8], 'glow'), lump(.3, '#fff0a0', 0, .4, .12, [.8, 1.3, .8], 'glow')], [0, 1, 2], (o, i, t) => { const q = Math.sin(t * 9 + i * 2) * .18; o.position.set(fx + q * .3 + i * .1 - .1, fh + .3 + i * .32, fz); o.rotation.y = i * 2 + t; o.scale.set(1 - i * .25, (1 + q) * (1 - i * .15), 1 - i * .25); }); }
    if (L >= 10) b.add(bolt(1.5, hx + .8, hh + 2, Z - .4), box(4, .14, .14, GOLD, hx + .8, hh + .3, Z - .4));
    return b.done();
  }

  function hydro(L) { // Fluss läuft entlang x, Staumauer quer dazu. Unterwasser liegt bei +x
    const b = make(), H = 2 + L * .42, W = 8.2, big = L >= 4, stone = big ? '#e2d9cc' : '#b98a5a', cap = big ? '#ff8a3d' : '#7a4c2c';
    b.add(box(2.2, H + 2, W * 2, stone, -.4, -2, 0), box(2.7, .3, W * 2 + .4, cap, -.4, H, 0), box(1, 1.6, W * 2, big ? '#c9beae' : '#99683f', 1, -1, 0));
    b.add([-1, 1].map(s => [box(7.6, H + 2, .9, stone, -5.2, -2, s * (W - .1)), box(7.8, .25, 1.2, cap, -5.2, H, s * (W - .1))]), box(.9, H + 2, W * 2, stone, -8.8, -2, 0), box(7, .1, W * 2 - 1.4, '#3fb0dc', -5, H - .55, 0), many(9, i => box(1 + rnd(i), .03, .12, '#bdeeff', -7.6 + rnd(i + 9) * 5.2, H - .44, rnd(i + 20) * 13 - 6.5)));
    // Wehrtore mit Wasserfällen
    const n = Math.min(5, 1 + Math.floor(L / 2)), gz = many(5, i => (i - 2) * 2.75), on = [2, 1, 3, 0, 4].slice(0, n), fw = 1.7;
    b.add(gz.map((z, i) => { const o = on.includes(i); return [box(.5, H * .9, .35, cap, .85, .1, z - 1.05), box(.5, H * .9, .35, cap, .85, .1, z + 1.05), o ? [K.box(.28, H - .1, fw, '#4fc0ea', 1.02, -.15, z, { rz: .1 }), box(2.72, .12, fw, '#3fb0dc', -.4, H + .2, z), box(.3, .14, fw, '#e8fbff', .95, H + .2, z), box(1.4, .1, fw + .5, '#e8fbff', 2.1, -.15, z)] : box(.2, H * .75, fw, big ? '#4b6f8f' : '#8a5a34', .8, .1, z)]; }));
    b.live([lump(.26, '#ffffff', 0, 0, 0, [.6, 1.5, .8])], on.flatMap(i => many(9, k => [gz[i], k])), (o, i, t, [z, k]) => { const p = (t * .75 + rnd(k * 3 + z)) % 1, x = rnd(k + z * 5) - .5; if (p < .7) { const q = p / .7; o.position.set(1.05 + .35 * q, H - q * q * H, z + x * fw * .85); o.scale.setScalar(.75); } else { const q = (p - .7) / .3; o.position.set(1.5 + q * 1.5, .05 + Math.sin(q * PI) * .5, z + x * fw * (1 + q * .6)); o.scale.setScalar(1.1 * (1 - q * .8)); } });
    // Krafthaus am hinteren Ufer, Wasserrad bzw. Turbinen
    const pz = -10.4, pw = 5 + L * .5, ph = 2.4 + L * .22, wall = big ? '#fff0d8' : '#c9925c';
    b.add(box(pw + 1, 1.6, 5, '#9c8f86', 1.6, -1.55, pz), box(pw, ph, 3.6, wall, 1.6, 0, pz), box(pw + .1, .5, 3.7, big ? '#2f8f8a' : '#7a4c2c', 1.6, 0, pz), K.box(pw + .5, .18, 2.5, '#2f7fa8', 1.6, ph + .5, pz + 1, { rx: .5 }), K.box(pw + .5, .18, 2.5, '#2f7fa8', 1.6, ph + .5, pz - 1, { rx: -.5 }), shape([[-1.8, 0], [1.8, 0], [0, 1]], .1, wall, 1.55 + pw / 2, ph, pz, { ry: PI / 2 }), shape([[-1.8, 0], [1.8, 0], [0, 1]], .1, wall, 1.65 - pw / 2, ph, pz, { ry: PI / 2 }),
      wins('z', 1.6, .9, pz + 1.82, Math.floor(pw / 1.3), 1 + (L >= 7), 1.3, 1.3, .7, .8, 3, '#4c86a8', .7), box(.1, 1.5, 1, '#7a4c2c', 1.62 + pw / 2, 0, pz), bolt(.4, 1.72 + pw / 2, 2.4, pz + .1, PI / 2));
    const spoke = many(8, i => K.box(.16, 2.9, .5, '#8a5a34', 0, -1.45, 0, { rz: i * PI / 8 })), pad8 = many(16, i => { const a = i * TAU / 16; return K.box(.5, .1, 1, '#a8693c', Math.cos(a) * 1.5, Math.sin(a) * 1.5 - .05, 0, { rz: a }); });
    const wh = many(L >= 8 ? 3 : L >= 3 ? 2 : 1, i => [3 + i * 3.6, 1.4, -6.9]), gold = L >= 8;
    b.live([spoke, pad8, torus(1.45, .1, gold ? GOLD : WOOD, 0, 0, .42), torus(1.45, .1, gold ? GOLD : WOOD, 0, 0, -.42), cyl(.25, .25, 1.4, '#ff8a3d', 0, -.7, 0, { rx: PI / 2 })], wh, (o, i, t, w) => { o.position.set(w[0], w[1], w[2]); o.rotation.z = -t * 1.1 - i; });
    b.add(wh.map(w => box(.3, 2.6, .25, '#7a4c2c', w[0], -1.2, w[2] - .75)), wh.map(w => box(.3, 2.6, .25, '#7a4c2c', w[0], -1.2, w[2] + .75)));
    // Generatoren auf der Mauerkrone, Wachtürme, Ufer
    b.add(many(L >= 2 ? Math.min(5, Math.floor(L / 2)) : 0, i => [cyl(.6, .7, .9, '#ff8a3d', -.4, H + .3, gz[i] + 1.37), cyl(.3, .6, .3, CREAM, -.4, H + 1.2, gz[i] + 1.37), cyl(.12, .12, .3, '#8dff8a', -.4, H + 1.5, gz[i] + 1.37, G)]));
    if (L >= 5) b.add([-1, 1].map(s => [cyl(1.2, 1.3, H + 2.4, CREAM, -.4, 0, s * W), cyl(.05, 1.6, 1.4, '#2f7fa8', -.4, H + 2.4, s * W), many(5, k => box(.35, .6, .35, WARM, -.4 + Math.cos(k * .7 - .6) * 1.1, H + 1.1, s * W + Math.sin(k * .7 - .6) * 1.1, G))]));
    if (L >= 10) b.add(many(7, i => { const a = PI * (i + .5) / 7; return beam([-.4, H + 2 + Math.sin(PI * i / 7) * 3.2, -W + 2 * W * i / 7], [-.4, H + 2 + Math.sin(PI * (i + 1) / 7) * 3.2, -W + 2 * W * (i + 1) / 7], .2, GOLD, 6); }), bolt(1.3, .2, H + 4.6, 0, PI / 2));
    b.add(box(6, 1.6, 3.4, '#8fc562', 1.6, -1.55, 10.2), tree(3.4, 10.6, .9), tree(-.4, 11, 1.1, 1), lamp(1.4, 9.1), bush(4, 9.4), lump(.6, '#b9b0a8', 3.8, 0, 8.4), lump(.45, '#cfc7be', 4.4, 0, -4.6), many(3, i => box(1, .7, 1, '#e8a03c', .2 + i * .1, i * .7, 11.1)));
    return b.done();
  }

  function atom(L) {
    const b = make(); b.add(pad(18, 18, '#c9d6c4', '#5f7a6a'), box(17.5, .03, 2, '#8b8f9c', 0, .05, 7.4), many(7, i => box(1.1, .03, .16, '#fff6d8', -7.2 + i * 2.4, .08, 7.4)));
    // Kühltürme
    const tw = [[-5, -5, 3, 5.4 + L * .55]]; if (L >= 4) tw.push([2.2, -5.4, 2.7, 4.6 + L * .5]); if (L >= 8) tw.push([-5.7, 2, 2.3, 4 + L * .38]);
    [[2.2, -5.4, 2.7], [-5.7, 2, 2.3]].slice(tw.length - 1).forEach(q => b.add(torus(q[2], .1, '#ffd23f', q[0], .06, q[1], { rx: PI / 2 }), cyl(q[2] * .9, q[2] * .9, .05, '#b3c2ae', q[0], .02, q[1])));
    b.add(tw.map(q => hyper(q[2], q[3], q[0], 0, q[1], '#fbf4e8', '#3fbf8f')));
    b.smoke(tw.map(q => [q[0], q[3] - .3, q[1], q[2] * .62, 6 + L * .25]), 8, '#ffffff', .1);
    // Reaktorkuppeln
    const dm = [[2.4, 1.6, 2 + L * .07, 1.6 + L * .12]]; if (L >= 6) dm.push([6.6, -1.4, 1.7, 1.8]); if (L >= 9) dm.push([-1.6, 4.4, 1.35, 1.2]);
    b.add(dm.map(([x, z, r, h], i) => [cyl(r, r + .1, h, '#ffffff', x, 0, z, { seg: 20 }), cyl(r + .06, r + .06, .4, '#ffd23f', x, h - .5, z, { seg: 20 }), many(9, k => K.box(.3, .41, .06, DARK, x + Math.cos(k * TAU / 9) * (r + .06), h - .5, z + Math.sin(k * TAU / 9) * (r + .06), { ry: PI / 2 - k * TAU / 9 })), dome(r, i ? '#d7f2e4' : '#f2f7f4', x, h, z, 'lit', .9), torus(r * .72, .06, '#7dffb8', x, h + r * .62, z, { mat: 'glow', rx: PI / 2 }), cyl(.12, .2, .7, STEEL, x, h + r * .85, z), many(5, k => { const a = k * .55 - .3; return box(.3, .5, .3, '#7dffb8', x + Math.cos(a) * (r - .08), .5, z + Math.sin(a) * (r - .08), G); })]));
    // Maschinenhaus und Leitungen
    const mw = 3.6 + L * .3; b.add(box(2.6, 2.2 + L * .1, mw, '#3f9f86', 7.2, 0, 7.4 - 1.6 - mw / 2 + (L >= 6 ? .4 : 0)), box(2.8, .25, mw + .2, CREAM, 7.2, 2.2 + L * .1, 5.8 - mw / 2 + (L >= 6 ? .4 : 0)), wins('x', 5.8 - mw / 2, .9, 8.52, Math.floor(mw / 1.2), 1, 1.1, 1, .7, .8, 8, '#4c86a8', .8), wins('z', 7.2, .9, 5.84 + (L >= 6 ? .4 : 0), 2, 1, 1.1, 1, .7, .8, 9, '#4c86a8', .8));
    b.add(pipe([[-3, .8, -3], [-.6, .8, -1], [.6, .8, .6]], .28, '#ff8a3d'), pipe([[3.6, 1.2, 2], [5.4, 1.2, 3], [6.2, 1.2, 3]], .22, '#4aa8e0'), L >= 4 ? pipe([[2.2, .8, -3], [2.2, .8, -.2]], .28, '#ff8a3d') : null);
    // Abklingbecken mit Leuchten, Brennstäbe tauchen auf und ab
    if (L >= 2) { const px = -1.2 - (L >= 9 ? 2.6 : 0), pz = 5.1, n = Math.min(8, L); b.add(box(3.6, .5, 1.9, '#eef2ee', px, 0, pz), box(3.2, .06, 1.5, '#35f0c0', px, .48, pz, G)); b.live([cyl(.13, .13, 1, '#c8fff0', 0, -.5, 0, { mat: 'glow', seg: 8 }), cyl(.17, .17, .16, '#ffd23f', 0, .45, 0, { mat: 'glow', seg: 8 })], many(n, i => [px - 1.2 + (i % 4) * .8, pz - .35 + Math.floor(i / 4) * .7]), (o, i, t, q) => { o.position.set(q[0], .55 + Math.sin(t * 1.3 + i * 1.7) * .35, q[1]); }); }
    b.add(fence(17.4, 17.4, '#8b97a8', 4), lamp(3, 8.2), lamp(-3, 8.2), L >= 3 ? [tree(-8, 5.6, .8), tree(-7.8, 7.4 - 1.2, .6)] : null, L >= 5 ? [box(1.6, 2.2, 1.6, '#ff8a3d', 5, 0, 5.4 + .4), wins('z', 5, 1.2, 6.62, 1, 1, 1, 1, 1.1, .6, 2, WARM, 1)] : null);
    if (L >= 7) b.add(many(L - 6, i => [cyl(.5, .5, 1.3, '#ffd23f', -7.7 + i * 1.25 + (L >= 8 ? 0 : 0), 0, 5.9), cyl(.52, .52, .2, DARK, -7.7 + i * 1.25, .5, 5.9)]));
    if (L >= 10) b.add(many(3, i => torus(3.1, .09, ['#7dffb8', '#ffe23d', '#6fd3ff'][i], 2.4, 5.6, 1.6, { mat: 'glow', rx: PI / 2 + Math.cos(i * TAU / 3) * .7, ry: Math.sin(i * TAU / 3) * .7, seg: 32 })));
    return b.done();
  }

  function fusion(L) {
    const b = make(), R = 3.7 + L * .22, y0 = 2.6, n = 6 + L, r = 1.1 + L * .03;
    b.add(pad(18, 18, '#4a3f78', '#2a2148'), cyl(R + 2.2, R + 2.5, .5, '#6b5bb0', 0, 0, 0, { seg: 32 }), torus(R + 2.2, .08, '#ff6fd8', 0, .5, 0, { mat: 'glow', rx: PI / 2, seg: 40 }), cyl(R + 1.6, R + 1.6, .06, '#e9e4ff', 0, .5, 0, { seg: 32 }), cyl(R - .9, R - .9, .08, '#5a4a9a', 0, .5, 0, { seg: 28 }));
    // Magnetspulen um den Plasmaring; hinten hoch, vorne als offene Bügel
    b.add(many(n, i => { const a = i * TAU / n + .2, c = i % 2 ? '#ffffff' : '#ff8a3d', m = torus(r + .32, .24, c, Math.cos(a) * R, y0, Math.sin(a) * R, { ry: -a, seg: 11 }); return [m, box(.7, y0 - r - .5, .7, '#8d7fd0', Math.cos(a) * R, .5, Math.sin(a) * R, { ry: -a })]; }));
    // Mittelsäule
    const cH = 3.6 + L * .62; b.add(cyl(.75, .95, cH, '#e9e4ff', 0, .5, 0, { seg: 16 }), many(Math.ceil(cH / 1.1), i => torus(.9, .11, i % 2 ? '#6ff0ff' : '#ff6fd8', 0, 1.1 + i * 1.05, 0, { mat: 'glow', rx: PI / 2, seg: 16 })), cyl(.3, .75, .6, '#ff8a3d', 0, .5 + cH, 0), ball(.4 + L * .04, '#d8fbff', 0, 1 + cH, 0, G));
    // Plasma: Farbverlauf entlang des Rings, dreht sich und pulsiert
    const pg = new T.TorusGeometry(R, r * .62, 10, 56), pm = mesh(pg, '#ffffff', 0, 0, 0, 'glow'), q = pg.attributes.position, c = pg.attributes.color, C = new T.Color(), A = new T.Color('#ff4fd0'), B = new T.Color('#7df6ff');
    for (let i = 0; i < q.count; i++) { const a = Math.atan2(q.getY(i), q.getX(i)); C.copy(A).lerp(B, .5 + .5 * Math.sin(a * 5)); c.setXYZ(i, C.r, C.g, C.b); }
    pm.rotation.x = PI / 2; b.live([pm], [0], (o, i, t) => { o.position.y = y0; o.rotation.y = t * 1.4; o.scale.set(1, 1 + Math.sin(t * 6) * .09, 1); });
    // Funken und schwebende Ringe um die Säule
    const sp = many(8 + L * 3, i => i);
    b.live([ball(.15, '#ffffff', 0, -.15, 0, G)], sp, (o, i, t) => { const a = t * (1.6 + rnd(i) * 1.4) + i * 2.4, k = i % 3; if (k) { const f = a * 3 + i; o.position.set(Math.cos(a) * (R + Math.cos(f) * r), y0 + Math.sin(f) * r, Math.sin(a) * (R + Math.cos(f) * r)); o.scale.setScalar(.8 + Math.sin(t * 9 + i) * .4); } else { const p = (t * .35 + rnd(i)) % 1; o.position.set(Math.cos(a) * 1.3, .8 + p * (cH + 1), Math.sin(a) * 1.3); o.scale.setScalar(1.4 * Math.sin(p * PI) + .01); } });
    if (L >= 5) { const k = L >= 8 ? 2 : 1; b.live([torus(1.9, .15, GOLD, 0, 0, 0, { rx: PI / 2, seg: 28 }), many(4, i => box(.4, .4, .4, '#ffffff', Math.cos(i * PI / 2) * 1.9, -.2, Math.sin(i * PI / 2) * 1.9))], many(k + (L >= 10), i => i), (o, i, t) => { o.position.y = cH + .3 - i * 1.25 + Math.sin(t * 1.2 + i) * .2; o.rotation.set(Math.sin(t * .8 + i * 2) * .3, t * (i % 2 ? -.9 : .9), 0); o.scale.setScalar(1 + (i == 2 ? .25 : 0)); }); }
    // Kondensatoren in den Ecken, Leitungen, Steuerhaus vorne rechts
    const cn = [[-7.4, -7.4], [7.4, -7.4], [-7.4, 7.4]];
    b.add(cn.slice(0, Math.min(3, Math.ceil(L / 2))).map(([x, z]) => [box(2.4, .4, 2.4, '#8d7fd0', x, 0, z), many(4, k => { const X = x + (k % 2 ? .6 : -.6), Z = z + (k > 1 ? .6 : -.6), H = 1.4 + L * .16; return [cyl(.42, .42, H, '#e9e4ff', X, .4, Z), cyl(.2, .3, .25, '#6ff0ff', X, .4 + H, Z, G), cyl(.44, .44, .16, '#ff6fd8', X, .4 + H * .6, Z, G)]; }), beam([x * .92, .35, z * .92], [x * .62, .35, z * .62], .2, '#ff8a3d', 6)]));
    b.add(box(2.6, 1.7, 2.2, '#ffffff', 7.2, 0, 7.3), box(2.8, .2, 2.4, '#ff8a3d', 7.2, 1.7, 7.3), L >= 4 ? [box(1.8, 1.2, 1.5, '#ffffff', 7, 1.9, 7.1), box(2, .2, 1.7, '#ff6fd8', 7, 3.1, 7.1), box(1.3, .5, .08, '#6ff0ff', 7, 2.3, 7.87, G)] : null, box(2, .7, .08, '#6ff0ff', 7.2, .75, 8.42, G), box(.08, .7, 1.5, '#6ff0ff', 8.52, .75, 7.3, G));
    if (L >= 6) b.add(many(L - 5, i => { const a = -PI * .5 - .75 + i * .4; return [cyl(.2, .35, 5 + i * .5, '#8d7fd0', Math.cos(a) * 7.9, 0, Math.sin(a) * 7.9, { seg: 6 }), ball(.45, '#ff6fd8', Math.cos(a) * 7.9, 5 + i * .5, Math.sin(a) * 7.9, G)]; }));
    if (L >= 10) b.add(cyl(.16, .5, 7, '#b8f8ff', 0, cH + 1.4, 0, G));
    return b.done();
  }

  // ================= EIGENE GEBÄUDE =================
  const BLD = {
    halle(L) { // Rechenhalle: Sägezahndach, jede Stufe ein Schiff mehr
      const b = make(), n = L + 1, w = 2.1, X0 = -6.4, hh = 3.2 + (L >= 3 ? .9 : 0) + (L >= 5 ? .8 : 0), D = 9.2, z0 = -1.6, F = z0 + D / 2;
      b.add(pad(14, 14, '#c9c2cf', '#5b4d6b'), many(5, i => box(.18, .03, 2.6, '#fff6d8', -5.4 + i * 2.1, .05, 5.2)));
      b.add(many(6, i => { const x = X0 + w * (i + .5); if (i >= n) return [box(w - .3, .04, .12, '#ffd23f', x, .05, F), box(w - .3, .04, .12, '#ffd23f', x, .05, z0 - D / 2), box(.12, .04, D, '#ffd23f', x + w / 2 - .1, .05, z0)];
        const c = ['#2fa59a', '#37b5a8'][i % 2]; return [box(w, hh, D, c, x, 0, z0), shape([[-w / 2, 0], [w / 2, 0], [w / 2, 1.3]], D, '#f4ede2', x, hh, z0 - D / 2), box(.08, 1, D - .5, '#ffe6a0', x + w / 2 + .01, hh + .12, z0, G), box(w - .5, hh - 1, .08, '#241c38', x, .55, F + .01),
          many(4, k => [box(w - .8, .1, .06, ['#4dffb0', '#6fd3ff', '#ff6fd8', '#ffd23f'][(k + i) % 4], x, .85 + k * (hh - 1.4) / 4, F + .06, G), box(w - .9, .22, .06, '#4a3f66', x, 1.02 + k * (hh - 1.4) / 4, F + .05)])]; }));
      const X = X0 + w * n; b.add(box(X - X0 + .1, .4, D + .1, '#3a3346', (X0 + X) / 2, 0, z0), box(.1, 2, 1.8, '#ff8a3d', X + .03, 0, 0), wins('x', z0 - 1.6, 1.6, X + .02, 3, 1, 1.4, 1, .9, .9, 3, '#4c86a8', .7), box(X - X0 + .3, .3, .4, '#ff8a3d', (X0 + X) / 2, hh - .25, F));
      // Kühltürmchen mit Lüftern
      const fz = many(1 + L, i => [X0 + 1.1 + i * 2.1, 4.7 - .2]); b.add(fz.map(f => [box(1.5, 1.2, 1.3, '#f4ede2', f[0], 0, f[1]), cyl(.58, .58, .06, DARK, f[0], 1.18, f[1])]));
      b.live([many(3, i => K.box(1, .05, .2, '#6fd3ff', 0, 0, 0, { ry: i * PI / 3 })), cyl(.12, .12, .1, '#ff8a3d')], fz, (o, i, t, f) => { o.position.set(f[0], 1.27, f[1]); o.rotation.y = t * 9 + i; });
      const chip = L >= 2 ? [box(1.6, 1.6, .2, '#ffd23f', 0, 0, 0), box(.9, .9, .22, DARK, 0, .35, .02), many(4, i => [box(.14, .3, .16, CREAM, -.6 + i * .4, 1.6, 0), box(.14, .3, .16, CREAM, -.6 + i * .4, -.3, 0)])] : null; if (chip) b.add(at(group(chip.flat(3)), X0 + 1.6, hh + 1.6, F - .3), box(.14, 1.5, .14, DARK, X0 + 1.6, hh, F - .35));
      if (L >= 4) b.add(many(L - 2, i => [box(2.2, 1.5, 1.2, ['#ff6b4a', '#4a8fd0', '#ffc53a'][i], 5.2, i * 1.5 * (i < 2 ? 1 : 0), (i == 2 ? 3.6 : 5.2) - 0)]));
      b.live([box(.14, .14, .14, '#ffffff', 0, 0, 0, G)], many(n * 3, i => i), (o, i, t) => { const p = (t * .5 + rnd(i)) % 1; o.position.set(X0 + w * (i % n + .5) + (p - .5) * 1.2, .9 + (i % 4) * (hh - 1.4) / 4, F + .12); });
      b.add(lamp(6.4, 6.3), bush(-6.3, 6.4, .8), bush(6.2, -6.2)); return b.done();
    },
    turm(L) { // Kühlturm
      const b = make(), H = 5 + L * 1.7, R = 2.6 + L * .3; b.add(pad(14, 14, '#a8d8dc', '#3f7f96'), cyl(R + 1, R + 1.2, .5, '#eef6f6', -1.6, 0, -1.6, { seg: 24 }), cyl(R + .8, R + .8, .05, '#45b9e6', -1.6, .48, -1.6, { seg: 24 }), many(12, i => { const a = i * TAU / 12; return box(.22, 1, .22, '#eef6f6', -1.6 + Math.cos(a) * R * .98, .4, -1.6 + Math.sin(a) * R * .98); }));
      b.add(hyper(R, H, -1.6, 1.1, -1.6, '#ffffff', '#3fb4e0', '#ff8a3d'));
      const s = [[-1.6, H + .9, -1.6, R * .7, 6 + L * .5]], mini = [[4.6, -4.4], [4.8, 0], [-4.7, 4.9], [0, 5.2]].slice(0, L - 1);
      b.add(mini.map(([x, z]) => hyper(1.35, 3 + L * .25, x, 0, z, '#d6f1f6', '#ff8a3d', '#ffffff'))); mini.forEach(([x, z]) => s.push([x, 2.8 + L * .25, z, .7, 3.4])); b.smoke(s, 7, '#ffffff', .11);
      // Schneeflocke als Leuchtzeichen
      const fl = [], a = PI / 4, fr = 1 + L * .12; for (let i = 0; i < 3; i++) fl.push(K.box(.18, fr * 2, .12, '#c8f6ff', 0, -fr, 0, { mat: 'glow', rz: i * PI / 3 })); for (let i = 0; i < 6; i++) { const q = i * PI / 3; fl.push(K.box(.55, .14, .12, '#c8f6ff', -Math.sin(q) * fr * .7, Math.cos(q) * fr * .7 - .07, 0, { mat: 'glow', rz: q })); }
      const d = R * .78; b.add(at(group(fl), -1.6 + d * .707 + .25, 1.1 + H * .45, -1.6 + d * .707 + .25, a));
      b.add(box(2.4, 1.6, 1.8, '#3fb4e0', 4.9, 0, 4.8), box(2.6, .2, 2, CREAM, 4.9, 1.6, 4.8), box(.7, 1.1, .08, '#ff8a3d', 4.4, 0, 5.72), box(.7, .5, .08, WARM, 5.4, .7, 5.72, G), pipe([[4.2, 1, 4], [2.6, 1, 2.6], [.8, 1, .8]], .25, '#2f7fd0'), pipe([[5.2, .6, 3.8], [3, .6, 1.8], [1.4, .6, .2]], .25, '#ff6b4a'));
      b.live([many(3, i => K.box(1, .06, .22, '#ffffff', 0, 0, 0, { ry: i * PI / 3 }))], [0, 1], (o, i, t) => { o.position.set(4.3 + i * 1.15, 1.9, 4.8); o.scale.setScalar(.9); o.rotation.y = t * 8 + i; });
      b.add(bush(6.3, 6.3, .7), bush(-6.2, 6.3, .8), tree(-6, -6, .8, 1)); return b.done(H + 1.4);
    },
    labor(L) { // Forschungslabor
      const b = make(); b.add(pad(14, 14, '#d9e8d2', '#7a68b8'), box(2, .03, 5, '#f4ede2', 1, .05, 4.6));
      const f = Math.min(3, 1 + Math.floor(L / 2)), tier = i => 3.9 - i * .75, FH = 2.3;
      b.add(many(f, i => [cyl(tier(i), tier(i), FH, '#ffffff', -1.4, i * FH, -1.4, { seg: 24 }), cyl(tier(i) + .05, tier(i) + .05, .9, '#7b5cd6', -1.4, i * FH + .8, -1.4, { seg: 24 }), many(8, k => { const a = -.55 + k * .38, r = tier(i) + .03; return K.box(.75, .7, .08, (k + i) % 3 ? '#9af0ff' : WARM, -1.4 + Math.cos(a) * r, i * FH + .9, -1.4 + Math.sin(a) * r, { mat: 'glow', ry: PI / 2 - a }); }), cyl(tier(i) + .18, tier(i) + .18, .2, '#ff8a3d', -1.4, (i + 1) * FH - .1, -1.4, { seg: 24 })]), box(1.2, 1.7, .5, '#7b5cd6', 1.05, 0, 1.75, { ry: PI / 5 }));
      const top = f * FH, cr = tier(f - 1) - .35; // Glaskuppel mit leuchtendem Kern
      b.add(dome(cr, '#bff4ff', -1.4, top, -1.4, 'glass'), torus(cr, .1, '#ffffff', -1.4, top + .1, -1.4, { rx: PI / 2 }), cyl(.35, .5, .7, '#7b5cd6', -1.4, top, -1.4), ball(.5 + L * .07, '#8dff9a', -1.4, top + .7, -1.4, G));
      // Riesenkolben, blubbert
      const kx = 4.4, kz = 3.9, s = .8 + L * .09; b.add(cyl(1.3, 1.4, .4, '#7b5cd6', kx, 0, kz), cyl(.36 * s, 1.35 * s, 1.9 * s, '#7dffa0', kx, .4, kz, G), cyl(.34 * s, .36 * s, .9 * s, '#ffffff', kx, .4 + 1.9 * s, kz), torus(.4 * s, .1, '#ff8a3d', kx, .4 + 2.8 * s, kz, { rx: PI / 2 }));
      b.live([lump(.26, '#b8ffc8', 0, 0, 0, null, 'glow')], many(6 + L * 2, i => i), (o, i, t) => { const p = (t * .4 + rnd(i)) % 1; o.position.set(kx + Math.sin(i * 2 + t) * .3 * (1 + p), .4 + 2.8 * s + p * 2.6, kz + Math.cos(i * 3 + t) * .3 * (1 + p)); o.scale.setScalar(.3 + Math.sin(p * PI) * (.5 + rnd(i))); });
      if (L >= 2) b.add(box(3.2, 2, 3, '#ffffff', 4.4, 0, -4.4), box(3.4, .25, 3.2, '#7b5cd6', 4.4, 2, -4.4), wins('z', 4.4, .7, -2.87, 3, 1, 1, 1, .7, .8, 1, '#9af0ff', .6), wins('x', -4.4, .7, 6.02, 2, 1, 1.2, 1, .8, .8, 2, '#9af0ff', .6));
      if (L >= 3) b.add(box(3, 2, 2.6, '#ffffff', -4.6, 0, 4.4), box(3.2, .25, 2.8, '#ff8a3d', -4.6, 2, 4.4), wins('z', -4.6, .7, 5.72, 3, 1, .95, 1, .65, .8, 5, '#9af0ff', .6), wins('x', 4.4, .7, -3.08, 2, 1, 1.1, 1, .7, .8, 7, '#9af0ff', .6));
      // Antennenschüsseln drehen sich
      const ds = [[4.4, 2.25, -4.4, 1], [-4.6, 2.25, 4.4, .8]].slice(0, L >= 3 ? 2 : L - 1); if (L >= 4) { b.add(cyl(.5, .7, 4.4, STEEL, 5.3, 0, 0), cyl(.8, .8, .3, '#ff8a3d', 5.3, 4.4, 0)); ds.push([5.3, 4.7, 0, 1.4]); }
      b.live([cyl(.12, .2, .9, STEEL), K.cyl(1.05, .25, .5, '#ffffff', 0, .85, .25, { rx: PI / 3 }), beam([0, 1.1, .2], [0, 1.65, 1.05], .05, '#ff8a3d'), ball(.14, '#ff5a4a', 0, 1.55, 1.05)], ds, (o, i, t, d) => { o.position.set(d[0], d[1], d[2]); o.rotation.y = .8 + Math.sin(t * .4 + i * 2) * 1.1; o.scale.setScalar(d[3]); });
      if (L >= 5) b.add(many(3, i => torus(2.6, .08, ['#ff6fd8', '#6ff0ff', '#ffd23f'][i], -1.4, top + 1.6, -1.4, { mat: 'glow', rx: PI / 2 + Math.cos(i * TAU / 3) * .8, ry: Math.sin(i * TAU / 3) * .8, seg: 32 })));
      b.add(tree(-6, -5.8, .9), bush(6.2, 6.3), bush(-6.2, 6.3, .8), lamp(2.5, 6.4)); return b.done(top + (L >= 5 ? 4.2 : cr + .4));
    },
    boerse(L) { // Börsenturm mit Glocke
      const b = make(); b.add(pad(14, 14, '#eadcc4', '#8a5f3c'), many(3, i => box(11.4 - i * .6, .25, 11.4 - i * .6, i % 2 ? '#fff4e0' : '#f0e0c4', -.3, i * .25, -.3)));
      const y = .75; b.add(box(8.2, 3.2, 8.2, '#e6cfa4', -.7, y, -.7), many(5, i => [cyl(.3, .36, 3, '#fffaf0', -4.3 + i * 1.9, y, 4.2, { seg: 10 }), cyl(.3, .36, 3, '#fffaf0', 4.2, y, -4.3 + i * 1.9, { seg: 10 })]), box(10, .6, 10, '#fff4e0', -.3, y + 3, -.3), box(10.2, .16, 10.2, '#d99a2a', -.3, y + 3.6, -.3), shape([[-4, 0], [4, 0], [0, 1.5]], .5, '#fff4e0', -.5, y + 3.75, 4.1), shape([[-4, 0], [4, 0], [0, 1.5]], .5, '#fff4e0', 4.1, y + 3.75, -.5, { ry: PI / 2 }), cyl(.55, .55, .12, GOLD, -.5, y + 4.2, 4.66, { rx: PI / 2 }), box(1.8, 2.3, .1, '#8a3c4a', -.6, y, 3.45), wins('z', -.6, y + .8, 3.42, 4, 1, 1.9, 1, .8, 1.4, 1, WARM, 1), wins('x', -.6, y + .8, 3.42, 4, 1, 1.9, 1, .8, 1.4, 1, WARM, 1));
      // Glasturm wächst in Absätzen
      let Y = y + 3.7; const seg = L; for (let i = 0; i < seg; i++) { const w = 6.4 - i * .72, h = 3.1, c = i % 2 ? '#2f7f9a' : '#276a8a'; b.add(box(w, h, w, c, -.8, Y, -.8), [[-1, 1], [1, 1], [1, -1]].map(q => box(.3, h, .3, GOLD, -.8 + q[0] * w / 2, Y, -.8 + q[1] * w / 2)), wins('z', -.8, Y + .3, -.8 + w / 2, 4, 2, w / 4.6, 1.35, w / 6.4, 1, i + 2, '#8fdcf0', .4), wins('x', -.8, Y + .3, -.8 + w / 2, 4, 2, w / 4.6, 1.35, w / 6.4, 1, i + 7, '#8fdcf0', .4), box(w + .3, .25, w + .3, '#fff4e0', -.8, Y + h, -.8)); Y += h + .25; }
      // Glockenstuhl
      const bw = 2.5, bs = .95 + L * .06; b.add([[-1, 1], [1, 1], [1, -1], [-1, -1]].map(q => cyl(.16, .18, 2.9, '#fffaf0', -.8 + q[0] * bw / 2, Y, -.8 + q[1] * bw / 2, { seg: 8 })), box(3.1, .3, 3.1, GOLD, -.8, Y + 2.9, -.8), cyl(.05, 2, 1.7, L >= 4 ? GOLD : '#c9503c', -.8, Y + 3.2, -.8, { seg: 4, ry: PI / 4 }), ball(.24, GOLD, -.8, Y + 4.8, -.8));
      b.live([cyl(.42, .62, .7, '#ffb928', 0, -1.3, 0), cyl(.62, .9, .4, '#ffc53a', 0, -1.7, 0), dome(.42, '#ffd860', 0, -.6, 0), ball(.2, '#8a5f3c', 0, -2, 0), cyl(.1, .1, .5, '#8a5f3c', 0, -.4, 0)], [0], (o, i, t) => { const w = (t % 9), a = w < 4.5 ? Math.sin(w * 5) * .5 * (1 - w / 4.5) : 0; o.position.set(-.8, Y + 2.85, -.8); o.rotation.set(-a * .7, 0, a * .7); o.scale.setScalar(bs); });
      // Laufband: Kurse in Grün und Rot wandern um das Gebäude
      const hb = y + 3.05, E0 = 4.74, n = 26; b.add(box(10.06, .44, .06, '#241c38', -.3, hb, 4.7), box(.06, .44, 10.06, '#241c38', 4.7, hb, -.3));
      b.live([box(.5, .24, .06, '#ffffff', 0, -.12, 0, G)], many(n, i => i), (o, i, t) => { const p = ((i / n + t * .025) % 1) * 20; if (p < 10) o.position.set(-5.3 + p, hb + .22, E0 + .02); else { o.position.set(E0 + .02, hb + .22, 4.7 - (p - 10)); o.rotation.y = PI / 2; } o.scale.x = .5 + rnd(i) * .6; }, (_, i) => rnd(i + 4) > .35 ? '#6dff8a' : '#ff5f5f');
      // Kerzenchart als Skulptur auf dem Vorplatz
      b.add(many(2 + L, i => { const u = rnd(i + 2) > .3 || i == L + 1, h = .5 + i * .22; return [box(.07, h + .7, .07, CREAM, -5.7 + i * .75, .1, 6), box(.4, h, .34, u ? '#4fe07a' : '#ff5a5a', -5.7 + i * .75, .35 + i * .08, 6, G)]; }), tree(6, 6, .7), bush(6.2, 3.9 + .6, .7), L >= 3 ? [lamp(6.2, 2.4), lamp(3.4, 6.2)] : null);
      return b.done(Y + 5.4);
    },
    umspann(L) { // Umspannwerk
      const b = make(); b.add(pad(14, 14, '#c2b8a8', '#4f5a78'), fence(13.4, 13.4, '#ffb03a', 3));
      const P = [[-3.9, 2.8], [.2, 2.8], [4.2, 2.8], [-3.9, -1.2], [.2, -1.2]], n = Math.min(5, L);
      const ins = (x, y, z, h) => [many(4, k => cyl(.17, .24, h / 5, '#b8563c', x, y + k * h / 4.4, z, { seg: 6 })), ball(.13, '#fff1a8', x, y + h * .92, z, G)];
      b.add(P.map(([x, z], i) => i >= n ? [box(2.6, .04, .12, '#ffd23f', x, .05, z + 1.1), box(2.6, .04, .12, '#ffd23f', x, .05, z - 1.1), box(.12, .04, 2.2, '#ffd23f', x - 1.3, .05, z), box(.12, .04, 2.2, '#ffd23f', x + 1.3, .05, z)]
        : [box(3, .25, 2.4, '#8f8692', x, 0, z), box(2.2, 1.7, 1.5, i % 2 ? '#2fa59a' : '#3f8fd0', x, .25, z), many(6, k => box(.16, 1.3, .3, i % 2 ? '#268a80' : '#3478b0', x - .9 + k * .36, .4, z + .85)), many(3, k => box(.3, 1.3, .16, '#cfe0ee', x + 1.2, .4, z - .5 + k * .45)), cyl(.35, .35, 1.8, '#ffb03a', x - .2, 2.2, z - .35, { rz: 0, seg: 10 }), many(3, k => ins(x - .7 + k * .7, 1.95, z + .35, 1)), bolt(.36, x + .1, 1.1, z + 1.03)]));
      // Gittermasten
      const mh = 6 + L * .9, ms = [[-5, -5], [0, -5], [5, -5], [5.2, -.8]].slice(0, L >= 4 ? 4 : L >= 2 ? 3 : 2), tips = [];
      ms.forEach(([x, z], j) => { const H = mh - (j == 3 ? 2 : 0), c = '#e4e8f0', w = .75; const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; b.add(q.map(k => beam([x + k[0] * w, 0, z + k[1] * w], [x + k[0] * .12, H, z + k[1] * .12], .07, c)), many(4, l => q.map((k, i) => { const f = v => w + (.12 - w) * v, a = l / 4.5, e = (l + 1) / 4.5, m = q[(i + 1) % 4]; return beam([x + k[0] * f(a), H * a, z + k[1] * f(a)], [x + m[0] * f(e), H * e, z + m[1] * f(e)], .045, c, 3); })));
        [.72, .92].forEach((v, k) => { const a = 1.7 - k * .5; b.add(box(.14, .14, a * 2, '#ff6b4a', x, H * v, z), [-1, 1].map(s => ins(x, H * v - .55, z + s * a, .5))); if (j < 3) tips.push([j, x, H * v - .55, z + a], [j, x, H * v - .55, z - a]); }); });
      const sag = (p, q) => { const r = []; let a = p; for (let k = 1; k <= 5; k++) { const u = k / 5, e = [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u - Math.sin(u * PI) * .6, p[2] + (q[2] - p[2]) * u]; r.push(beam(a, e, .045, DARK, 3)); a = e; } return r; };
      for (let i = 0; i + 4 < tips.length; i++) b.add(sag(tips[i].slice(1), tips[i + 4].slice(1)));
      b.add(P.slice(0, n).map(([x, z], i) => sag([x, 2.9, z + .35], [ms[i % 3 % ms.length][0], mh * .72 - .5, -3.3])));
      // Funken springen, bei Stufe 5 dazu eine Teslaspule
      const src = P.slice(0, n).map(([x, z]) => [x, 2.95, z + .35, .7]), tx = 4.4, tz = 5.3 - .3;
      if (L >= 3) { const H = L >= 5 ? 5.2 : 3; b.add(cyl(.8, .95, .5, DARK, tx, 0, tz), cyl(.3, .45, H, '#ff8a3d', tx, .5, tz), many(L >= 5 ? 9 : 5, i => torus(.43, .06, '#ffd8a0', tx, .9 + i * .5, tz, { rx: PI / 2 })), torus(L >= 5 ? 1 : .7, .3, '#dfe6f2', tx, H + .7, tz, { rx: PI / 2 }), ball(.4, '#c8f6ff', tx, H + .55, tz, G)); for (let k = 0; k < L; k++) src.push([tx, H + .8, tz, 1.6 + L * .1]); }
      const zig = [[0, 0], [.35, .18], [.55, -.12], [.85, .2], [1, 0]]; b.live(zig.slice(1).map((p, i) => beam([zig[i][0], zig[i][1], 0], [p[0], p[1], 0], .045, '#aef4ff', 4, 'glow')), src, (o, i, t, s) => { const k = Math.floor(t * 11 + i * 3.7), on = rnd(k * 1.7 + i) > (s[3] > 1 ? .3 : .55); o.position.set(s[0], s[1], s[2]); o.rotation.set(rnd(k) * 6, rnd(k + 5) * 6, rnd(k + 9) * 1.6 - .3); o.scale.setScalar(on ? s[3] * (.7 + rnd(k + i) * .8) : .001); });
      b.add(box(2.4, 1.6, 1.6, CREAM, -4.9, 0, 5.3), box(2.6, .2, 1.8, '#ff6b4a', -4.9, 1.6, 5.3), box(.6, 1.1, .08, '#4f5a78', -5.4, 0, 6.12), box(.7, .5, .08, WARM, -4.4, .7, 6.12, G)); return b.done(mh + .2);
    },
    campus(L) { // Campus: gestapelte bunte Boxen, Rutsche, Bällebad
      const b = make(), C = ['#ff7a5a', '#ffc53a', '#3fb4a8', '#7b8cf0', '#ff8fb0'], FH = 2.5; b.add(pad(14, 14, '#9bd873', '#d98a4a'), box(2, .04, 14 - .6, '#f4e2c0', .4, .04, 0), box(13.4, .04, 1.6, '#f4e2c0', 0, .045, 2.6));
      // Stockwerke, jedes leicht versetzt
      const B = [[-2.6, -3, 7.2, 5.4], [-1.8, -3.3, 6.6, 4.8], [-3, -2.9, 6, 4.8], [-2, -3.3, 5.4, 4.2], [-2.8, -3, 4.4, 3.8]];
      B.slice(0, L).forEach(([x, z, w, d], i) => b.add(box(w, FH, d, C[i], x, i * FH, z), box(w + .24, .22, d + .24, '#fffaf0', x, (i + 1) * FH - .11, z), wins('z', x, i * FH + .55, z + d / 2 + .01, Math.floor(w / 1.35), 1, 1.3, 1, .9, 1.25, i + 1, '#bfeaf5', .55), wins('x', z, i * FH + .55, x + w / 2 + .01, Math.floor(d / 1.35), 1, 1.3, 1, .9, 1.25, i + 5, '#bfeaf5', .55)));
      const [tx, tz, tw, td] = B[L - 1], top = L * FH; // Dachterrasse
      b.add(box(tw - .4, .08, td - .4, '#c98a52', tx, top + .1, tz), cyl(.05, .05, 1.7, CREAM, tx - .8, top + .1, tz), cyl(.05, 1.25, .5, '#ff5a4a', tx - .8, top + 1.6, tz, { seg: 8 }), cyl(.45, .4, .5, CREAM, tx - .8, top + .1, tz, { seg: 8 }), at(group(tree(0, 0, .55)), tx + tw / 2 - .8, top + .1, tz - td / 2 + .8), many(4, i => ball(.1, WARM, tx - tw / 2 + .3 + i * (tw - .6) / 3, top + 1.2 - Math.sin(i / 3 * PI) * .2, tz + td / 2 - .2, G)), [-1, 1].map(s => cyl(.04, .04, 1.2, DARK, tx + s * (tw / 2 - .3), top + .1, tz + td / 2 - .2, { seg: 5 })), box(1.3, 2, .1, '#fffaf0', -2.6, 0, -.28));
      // Bällebad vorne, Bälle hüpfen
      const px = -3.9, pz = 5, pr = 1.5 + L * .08; b.add(cyl(pr + .3, pr + .35, .75, '#ff8fb0', px, 0, pz, { seg: 20 }), cyl(pr + .05, pr + .05, .05, '#ffe6ee', px, .72, pz, { seg: 20 }), torus(pr + .17, .16, '#ffffff', px, .75, pz, { rx: PI / 2, seg: 24 }));
      b.live([lump(.24, '#ffffff', 0, 0, 0)], many(26 + L * 6, i => { const a = i * 2.4, r = Math.sqrt((i + .5) / (26 + L * 6)) * (pr - .1); return [px + Math.cos(a) * r, pz + Math.sin(a) * r]; }), (o, i, t, q) => { const j = i % 5 == 0 ? Math.abs(Math.sin(t * 2.6 + i)) * 1.1 : 0; o.position.set(q[0], .85 + rnd(i) * .12 + j, q[1]); }, (_, i) => ['#ff4f4f', '#ffd23f', '#3fc0f0', '#6fe07a', '#c07af0'][i % 5]);
      // Wendelrutsche ab Stufe 2
      if (L >= 2) { const H = Math.min(L, 5) * FH - .5, sx = 3.6, sz = -2.8, n = 10 * Math.min(L - .5, 3.5) | 0; let a = null; b.add(cyl(.16, .16, H + .6, CREAM, sx, 0, sz)); for (let i = 0; i <= n; i++) { const u = i / n, w = u * TAU * (n / 11), p = [sx + Math.cos(w + 2.6) * 1.15, H * (1 - u) + .4, sz + Math.sin(w + 2.6) * 1.15]; if (a) b.add(beam(a, p, .42, i % 2 ? '#ffd23f' : '#ff9a3a', 8)); a = p; } b.add(cyl(.05, .9, .8, '#ff5a4a', sx, H + .6, sz, { seg: 10 })); }
      if (L >= 3) b.add(box(2, .1, 1.1, '#2f8f6a', 3.4, .75, 5.2), box(.05, .25, 1.1, '#ffffff', 3.4, .85, 5.2), [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(q => box(.1, .75, .1, DARK, 3.4 + q[0] * .85, 0, 5.2 + q[1] * .4)));
      if (L >= 4) b.add(at(group(box(2.2, 1.3, 1.3, '#3fb4e0', 0, .3, 0), box(2.3, .4, 1.4, '#ffffff', 0, 1.5, 0), box(1.3, .6, .06, WARM, 0, .85, .66, G), K.box(1.5, .06, .7, '#ff5a4a', 0, 1.45, .95, { rx: .4 }), [-.7, .7].map(x => cyl(.28, .28, 1.4, DARK, x, -.42, 0, { rx: PI / 2 }))), 5.4, .05, .9 - .2));
      // Fahne mit Herz auf dem Dach
      const fy = top + .1; b.add(cyl(.05, .06, 3, CREAM, tx + .8, fy, tz - .6)); b.live([box(.34, .8, .05, '#ff5a7a', 0, 0, 0)], [0, 1, 2, 3], (o, i, t) => { o.position.set(tx + 1.02 + i * .33, fy + 2.1 + Math.sin(t * 5 - i * .9) * .05 * i, tz - .6 + Math.sin(t * 5 - i * .9) * .09 * i); o.rotation.y = Math.cos(t * 5 - i * .9) * .3; }, (_, i) => i % 2 ? '#ffffff' : '#ffd0dc');
      b.add(tree(5.9, 6, .9), tree(-6.1, 2.2 - .9, .8), tree(6, -6, 1), bush(-6.2, 6.3, .8), bush(1.9, 6.2, .7), lamp(1.8, 3.7)); return b.done(top + 3.2);
    }
  };

  // ================= DER RIVALE =================
  // Firmensitz von Raffke (mod-rivale.js): l = Ausbau 1 bis 3, mine = gehört gerade dir, dark = Strom abgedreht. Ohne Schild, man erkennt ihn am roten Tor und am goldenen Sparschwein
  function rival(l, mine, dark) {
    const b = make(), w = 10.6, C = mine ? '#3fd6b0' : '#ff4a30', D2 = mine ? '#1f6f66' : '#a83426', LI = dark ? {} : G, glow = (c, off = '#3a3040') => dark ? off : c, wand = mine ? '#efe6d6' : '#6a5a6c', glas = '#2f2638';
    const fen = (side, u0, y0, f, nx, ny, dx, dy, a, h, s) => dark ? many(nx * ny, i => { const u = u0 + (i % nx - (nx - 1) / 2) * dx, y = y0 + Math.floor(i / nx) * dy; return side == 'z' ? box(a, h, .08, glas, u, y, f) : box(.08, h, a, glas, f, y, u); }) : wins(side, u0, y0, f, nx, ny, dx, dy, a, h, s, '#4a3c58', .55);
    const pig = (x, y, z, s) => { const q = K.group([lump(1, GOLD, 0, 1.25, 0, [1.25, 1, 1]), cyl(.42, .42, .4, '#ffd860', 1.15, 1.02, 0, { rz: -PI / 2, seg: 10 }), many(4, i => cyl(.2, .22, .6, '#e0a21e', i & 1 ? .55 : -.6, 0, i & 2 ? .45 : -.45, { seg: 7 })), box(.5, .06, .12, DARK, -.1, 2.2, 0), [-.32, .32].map(k => cyl(.02, .24, .4, '#ffd860', .55, 1.95, k * 1.3, { seg: 4 })), [-.16, .16].map(k => ball(.07, '#8a5f1c', 1.52, 1.18, k)), [-.42, .42].map(k => ball(.09, DARK, 1.02, 1.5, k)), torus(.18, .05, '#e0a21e', -1.3, 1.4, 0, { ry: PI / 2 })].flat(9)); q.position.set(x, y, z); q.scale.setScalar(s); q.rotation.y = -PI / 4; return q; };
    b.add(pad(w, w, '#7d7684', '#4a3f52'));
    // Halle mit rotem Tor
    b.add(box(9.4, 3, 5.2, wand, 0, 0, -2.1), box(9.7, .3, 5.5, C, 0, 3, -2.1), box(9.1, .08, 4.9, mine ? '#cfd8c8' : '#57495c', 0, 3.27, -2.1), l < 3 ? box(1.5, .3, 1.1, '#8fc4d8', .9, 3.3, -.9) : null, box(9.42, .5, 5.22, D2, 0, .02, -2.1), box(2.6, 2.3, .12, C, 2.6, 0, .52), many(4, i => box(2.6, .06, .16, D2, 2.6, .4 + i * .5, .54)), box(3, .16, .5, D2, 2.6, 2.4, .7), box(1, 1.9, .1, '#2a2030', -.6, 0, .52), fen('z', -3, 1.2, .52, 3, 1, 1.15, 1, .8, 1.1, 3), fen('x', -2.1, 1.2, 4.72, 4, 1, 1.15, 1, .8, 1.1, 5));
    b.add(box(9.42, .12, .1, glow(C, D2), 0, 2.72, .53, LI), box(.1, .12, 5.22, glow(C, D2), 4.73, 2.72, -2.1, LI));
    b.add([-1, 1].map(k => [box(1.3, .9, 1.2, '#cfc6d2', 2.4 + k, 3.3, -3.4), cyl(.45, .45, .06, DARK, 2.4 + k, 4.19, -3.4)])); if (!dark) b.live(many(3, i => K.box(.8, .05, .16, '#e8e2ee', 0, 0, 0, { ry: i * PI / 3 })), [0, 1], (o, i, t) => { o.position.set(1.4 + i * 2, 4.26, -3.4); o.rotation.y = t * 9 + i; });
    // Turm wächst mit
    let H = 3.3; if (l > 1) { const n = l > 2 ? 7 : 4, tw = 4.2, X = -2.4, Z = -2.4; H = 3.3 + n * 1.45; b.add(box(tw, n * 1.45, tw, '#3a2f46', X, 3.3, Z), many(n, i => [box(tw + .14, .12, tw + .14, glow(C, D2), X, 3.3 + i * 1.45, Z, LI)]), fen('z', X, 3.72, Z + tw / 2 + .02, 4, n, .95, 1.45, .68, .8, 2), fen('x', Z, 3.72, X + tw / 2 + .02, 4, n, .95, 1.45, .68, .8, 7), box(tw + .5, .35, tw + .5, mine ? '#fff4e0' : GOLD, X, H, Z), [[-1, 1], [1, 1], [1, -1]].map(q => box(.22, n * 1.45, .22, mine ? '#fff4e0' : GOLD, X + q[0] * tw / 2, 3.3, Z + q[1] * tw / 2))); b.add(pig(X, H + .35, Z, l > 2 ? 1.25 : 1)); H += 3.2; }
    else { b.add(cyl(1.15, 1.3, .5, '#cfc6d2', -3.2, 0, 3.5, { seg: 14 }), pig(-3.2, .5, 3.5, .8)); }
    if (l > 2) b.add(box(3.4, 2.4, 3.4, wand, 2.7, 3.3, -1.6), box(3.6, .25, 3.6, C, 2.7, 5.7, -1.6), box(3, .06, 3, mine ? '#cfd8c8' : '#57495c', 2.7, 5.93, -1.6), cyl(.05, .07, 2.2, STEEL, 3.6, 5.9, -2.5, { seg: 6 }), cyl(.7, .15, .3, '#cfc6d2', 2, 6.3, -1.2, { rz: -.7, seg: 12 }), cyl(.06, .06, .5, STEEL, 2, 5.9, -1.2, { seg: 6 }), fen('z', 2.7, 4.1, .12, 3, 1, 1, 1, .7, .9, 4), fen('x', -1.6, 4.1, 4.42, 3, 1, 1, 1, .7, .9, 8));
    // Vorplatz: Absperrkordel, Limousine, Pflanzen
    b.add([-.2, -1].map(x => [cyl(.05, .05, .8, GOLD, x + .1 - (x < -.5 ? .6 : 0) + .5, .02, 1.7, { seg: 6 })]), box(1.9, .03, 3.6, mine ? '#2f9a86' : '#c23a2c', -.6, .06, 2.4), at(group(box(3.6, .5, 1.4, '#241c30', 0, .3, 0), box(2, .45, 1.2, '#3a2f48', -.2, .8, 0), box(1.9, .3, 1.24, '#8fc4d8', -.2, .86, 0), many(4, i => cyl(.29, .29, .2, '#17121c', i & 1 ? 1.15 : -1.15, .3, i & 2 ? .8 : -.6, { rx: PI / 2, seg: 10 })), box(.06, .16, 1, glow('#fff0b0', '#8a8090'), 1.82, .5, 0, LI)), 2.7, .02, 3.6, -.1), bush(4.7, 1.4, .7, '#4f9a4a'), bush(-4.7, 1.2, .7, '#4f9a4a'), l > 1 ? lamp(-4.6, 4.6).slice(0, dark ? 1 : 2) : null);
    return b.done(H + .3);
  }

  // ================= BAUPLATZ, GERÜST =================
  function site() {
    const b = make(); b.add(pad(14, 14, '#cf9f68', '#a8774a'), many(7, i => box(1 + rnd(i) * 2, .02, .5 + rnd(i + 3), '#bd8a55', rnd(i + 5) * 10 - 5, .05, rnd(i + 7) * 10 - 5)));
    const S = 6.6, fl = []; for (let i = 0; i < 7; i++) { const p = -5.7 + i * 1.9; fl.push([p, -S, 0], [-S, p, 1], [S, p, 1]); if (i < 2 || i > 4) fl.push([p, S, 0]); }
    b.add(fl.map(([x, z, r]) => at(group(box(1.7, .3, .08, '#ff7a3a', 0, .65, 0), many(3, k => box(.28, .3, .1, '#fff6ea', -.6 + k * .6, .65, 0)), box(1.7, .1, .06, '#fff6ea', 0, .3, 0), box(.1, 1, .1, DARK, -.8, 0, 0), box(.1, 1, .1, DARK, .8, 0, 0)), x, .02, z, r * PI / 2)));
    // Vermessung, Erdhaufen, Material
    b.add([[-3.6, -3.6], [3.6, -3.6], [3.6, 3.6], [-3.6, 3.6]].map(q => [box(.12, .9, .12, CREAM, q[0], 0, q[1]), box(.14, .2, .14, '#ff5a4a', q[0], .75, q[1])]), box(7.2, .04, .05, '#ffe23d', 0, .62, -3.6), box(7.2, .04, .05, '#ffe23d', 0, .62, 3.6), box(.05, .04, 7.2, '#ffe23d', 3.6, .62, 0), box(.05, .04, 7.2, '#ffe23d', -3.6, .62, 0),
      lump(1.4, '#a8703f', -4.8, .2, -4.8, [1.2, .8, 1]), lump(.9, '#b98050', -3.4, .1, -5.2), many(6, i => box(2.4, .16, .28, i % 2 ? WOOD : '#c98a52', 4.8, .05 + Math.floor(i / 3) * .18, -5.3 + (i % 3) * .34)), many(5, i => box(.9, .32, .45, '#d9583c', -5.2 + (i % 2) * .1, .05 + Math.floor(i / 2) * .33, 3.4 + (i % 2) * .5)), [[4.9, 4.9], [5.4, 4]].map(q => [box(.55, .06, .55, DARK, q[0], .05, q[1]), cyl(.04, .22, .75, '#ff7a3a', q[0], .1, q[1]), cyl(.12, .16, .16, '#ffffff', q[0], .4, q[1])]));
    const sg = K.panel(4.4, 2.3, (c, w, h) => { c.fillStyle = '#fff6ea'; c.fillRect(0, 0, w, h); c.fillStyle = '#ff7a3a'; c.fillRect(0, 0, w, h * .1); c.fillRect(0, h * .9, w, h * .1); c.textAlign = 'center'; c.fillStyle = '#3a2a40'; c.font = `bold ${h * .27}px "Lilita One", system-ui, sans-serif`; c.fillText('ZU VERKAUFEN', w / 2, h * .43, w * .88); c.fillStyle = '#e8493c'; c.font = `bold ${h * .2}px "Lilita One", system-ui, sans-serif`; c.fillText('Freies Grundstück', w / 2, h * .73, w * .88); }, 0, 1.3, .08, { lit: 1 });
    b.add(at(group(box(4.6, 2.5, .1, WOOD, 0, 1.2, 0), sg, box(.2, 3.9, .2, WOOD, -1.7, 0, -.1), box(.2, 3.9, .2, WOOD, 1.7, 0, -.1)), 0, 0, 0, PI / 4));
    // Hüpfender Pfeil lädt zum Antippen ein
    b.live([shape([[0, 0], [.75, .85], [.28, .85], [.28, 1.6], [-.28, 1.6], [-.28, .85], [-.75, .85]], .3, '#ffd23f', 0, 0, -.15, G)], [0], (o, i, t) => { o.position.y = 5.1 + Math.abs(Math.sin(t * 2.6)) * .6; o.rotation.y = PI / 4 + Math.sin(t * 1.3) * .5; });
    return b.done(7.5);
  }

  function scaffold(w = 14, d = 14, h = 7) {
    const b = make(), X = w / 2, Z = d / 2, nx = Math.max(2, Math.round(w / 2.8)), nz = Math.max(2, Math.round(d / 2.8)), fl = Math.max(2, Math.round(h / 2.3)), fh = h / fl, c = '#e6ecf2', pole = (x, z) => b.add(cyl(.06, .06, h + .8, c, x, 0, z, { seg: 5 }));
    const side = (n, f, len, ry) => { for (let i = 0; i <= n; i++) { const u = -len / 2 + len * i / n; pole(...f(u, 0)); pole(...f(u, .9)); } for (let k = 1; k <= fl; k++) { const [x, z] = f(0, .45), [ox, oz] = f(0, .9); b.add(box(len, .1, .85, k % 2 ? '#d99a55' : '#c98a48', x, k * fh, z, { ry }), box(len, .08, .08, '#ff7a3a', ox, k * fh + .75, oz, { ry })); const i = k % n, u0 = -len / 2 + len * i / n, u1 = u0 + len / n, p = f(u0, .9), q = f(u1, .9); b.add(beam([p[0], (k - 1) * fh, p[1]], [q[0], k * fh, q[1]], .045, '#ffd23f')); } };
    side(nx, (u, o) => [u, Z + o - .9], w, 0); side(nz, (u, o) => [X + o - .9, u], d, PI / 2); side(nx, (u, o) => [u, -Z - o + .9], w, 0); side(nz, (u, o) => [-X - o + .9, u], d, PI / 2);
    b.add(box(w * .45, h * .5, .06, '#3fb4e0', -w * .1, h * .3, Z + .02), box(.06, h * .4, d * .4, '#ffc53a', X + .02, h * .25, -d * .1), many(6, i => box(.9, .4, .5, '#d9583c', -X * .2 + (i % 3) * .95, Math.floor(i / 3) * .42, 0)));
    // Turmdrehkran hinten links
    const cx = -X * .55, cz = -Z * .55, H = h + 6, y = '#ffc22e', q = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; b.add(box(2, .5, 2, '#8f8692', cx, 0, cz), q.map(k => box(.12, H, .12, y, cx + k[0] * .42, .4, cz + k[1] * .42)), many(Math.floor(H / 1.1), l => q.map((k, i) => { const m = q[(i + 1) % 4]; return beam([cx + k[0] * .42, .5 + l * 1.1, cz + k[1] * .42], [cx + m[0] * .42, 1.6 + l * 1.1, cz + m[1] * .42], .04, y, 4); })));
    const J = Math.max(6, w * .75), jib = [box(J + 3, .1, .1, y, J / 2 - 1.5, 0, .3), box(J + 3, .1, .1, y, J / 2 - 1.5, 0, -.3), box(J, .1, .1, y, J / 2, .7, 0), many(Math.floor(J), i => [beam([i, 0, .3], [i + .5, .7, 0], .035, y, 4), beam([i + .5, .7, 0], [i + 1, 0, -.3], .035, y, 4)]), box(1.1, 1.1, 1, '#ff7a3a', .2, -.7, .8), box(.9, .5, 1.04, '#bfeaf5', .35, -.35, .8), box(1.3, 1, .9, '#8f8692', -2.6, -.6, 0), beam([0, 1.8, 0], [J * .8, .75, 0], .04, DARK, 4), beam([0, 1.8, 0], [-2.8, .1, 0], .04, DARK, 4), box(.2, 1.8, .2, y, 0, 0, 0), box(.5, .16, .7, DARK, J * .72, -.14, 0), cyl(.03, .03, 4, DARK, J * .72, -4, 0, { seg: 4 }), box(1.8, .3, .5, '#d9583c', J * .72, -4.3, 0)];
    b.live(jib.flat(9), [0], (o, i, t) => { o.position.set(cx, H + .5, cz); o.rotation.y = -.7 + Math.sin(t * .5) * .9; });
    b.live([box(.3, .3, .3, '#fff0a0', 0, 0, 0, G)], many(6, i => i), (o, i, t) => { const k = Math.floor(t * 1.5 + i * .37), p = (t * 1.5 + i * .37) % 1; o.position.set(X * (rnd(k) * 1.6 - .8), h * rnd(k + 3) + .5 + p * .5 - p * p * 1.5, Z + p * .8); o.scale.setScalar(.5 * (1 - p) + .01); });
    return b.done(H + 2.4);
  }

  // ================= DEKO =================
  const DECO = {
    d2(b) { // Zimmerpflanze, gebaut wie die Pflanzen in den Räumen (plant in rooms-b.js)
      const blatt = (n, len, w, c, y, tilt, seed) => many(n, i => { const m = K.shape([[0, 0], [w, len * .4], [0, len], [-w, len * .4]], .015, c[i % c.length], 0, 0, 0), g = group(m); m.rotation.x = tilt + (i % 3) * .22; g.position.y = y; g.rotation.y = i / n * TAU + seed; return g; });
      b.add(K.cyl(.26, .19, .4, '#f2efe8', 0, -.16, 0), K.cyl(.23, .23, .02, '#5b4030', 0, .23, 0), K.cyl(.03, .04, .65, '#7a5a3c', 0, .22, 0, { seg: 6 }), blatt(14, .8, .16, ['#2f9e63', '#46b877', '#27835a'], .72, .25, 1), blatt(6, .64, .14, ['#5fcf8d'], .95, .05, 2));
    },
    d5(b) { // Neonschild: dunkle Tafel mit Leuchtröhren, Münze und Blitz
      const M = Moebel, d = '#23262c', r = (p, c, w = .022) => p.slice(1).map((q, i) => [M.stab(p[i], q, w, c, G), M.stab(p[i], q, w * .5, '#ffffff', G)]);
      b.add(M.rund(1.6, .1, .6, '#6d6a66', 0, 0, 0, .03), [-.66, .66].map(x => M.stab([x, .08, -.06], [x, 2.1, -.06], .04, d, { seg: 12 })), M.rund(1.9, 1.3, .1, d, 0, .8, 0, .05), M.rund(1.8, 1.2, .02, '#15171c', 0, .85, .05, .04),
        r([[-.84, .91, .085], [.84, .91, .085], [.84, 1.99, .085], [-.84, 1.99, .085], [-.84, .91, .085]], '#ff5fc4'), r(many(29, i => [-.38 + Math.cos(i / 28 * TAU) * .36, 1.45 + Math.sin(i / 28 * TAU) * .36, .085]), '#ffc94a'), r([[-.46, 1.24, .085], [-.46, 1.66, .085]], '#ffc94a'), r([[-.46, 1.65, .085], [-.3, 1.65, .085], [-.23, 1.56, .085], [-.3, 1.46, .085], [-.2, 1.35, .085], [-.3, 1.25, .085], [-.46, 1.25, .085]], '#ffc94a'), r([[-.46, 1.46, .085], [-.3, 1.46, .085]], '#ffc94a'),
        r([[.5, 1.84, .085], [.26, 1.42, .085], [.46, 1.42, .085], [.36, 1.06, .085], [.68, 1.54, .085], [.46, 1.54, .085], [.5, 1.84, .085]], '#5fe3ff'));
    },
    d6(b) { // Sportwagen (js/sportwagen.js) auf einem gepflasterten Stellplatz, Länge entlang x
      b.add(box(5.5, .05, 2.8, '#8d8a84'), many(11, i => many(5, k => box(.485, .02, .535, ['#b9b5ac', '#b1ada3', '#c1bdb4'][(i * 5 + k * 3) % 3], -2.5 + i * .5, .045, -1.1 + k * .55))), [-1, 1].map(k => box(5.6, .1, .1, '#cfcbc2', 0, 0, k * 1.42)), [-1, 1].map(k => box(.1, .1, 2.94, '#cfcbc2', k * 2.8, 0, 0)));
      const w = Sportwagen(); w.position.y = .065; b.add(w);
    },
    d7(b) { // Goldstatue von dir: Kapuzenpulli, erhobene Grafikkarte, Sockel aus Stein
      const M = Moebel, g = '#d79a1e', g2 = '#c08312', w = (r, x, y, z, s = [1, 1, 1]) => { const m = mesh(new T.SphereGeometry(r, 24, 18), g, x, y, z); m.scale.set(...s); return m; };
      b.add(M.rund(1.9, .16, 1.9, '#8f8a82', 0, 0, 0, .03), M.rund(1.6, .1, 1.6, '#cfcac0', 0, .16, 0, .03), M.rund(1.36, .72, 1.36, '#e2ded5', 0, .26, 0, .02), M.rund(1.56, .12, 1.56, '#cfcac0', 0, .98, 0, .03), [0, PI / 2].map(a => at(group(M.rund(.8, .32, .03, g2, 0, .46, .685, .01)), 0, 0, 0, a)));
      const beine = [-1, 1].map(k => [M.stab([k * .15, .1, 0], [k * .12, .92, 0], .1, g, { r2: .135, seg: 18 }), M.rund(.17, .13, .4, g2, k * .16, 0, .06, .06)]);
      const rumpf = M.dreh([[0, .8], [.27, .8], [.285, .84], [.27, .9], [.285, 1.1], [.315, 1.35], [.31, 1.5], [.24, 1.6], [.13, 1.65], [0, 1.66]], g, 0, 0, 0, { seg: 28 }); rumpf.scale.z = .68;
      const kopf = [M.stab([0, 1.6, 0], [0, 1.74, .01], .075, g, { seg: 14 }), w(.155, 0, 1.87, .02, [.9, 1.12, 1]), w(.165, 0, 1.93, -.025, [.98, .95, 1.02]), w(.03, 0, 1.85, .175, [.8, 1.2, 1])], kap = torus(.15, .065, g2, 0, 1.63, -.05, { rx: PI / 2 - .3, seg: 24 });
      const arm = (a, e, h) => [w(.105, ...a), M.stab(a, e, .092, g, { r2: .078, seg: 16 }), w(.08, ...e), M.stab(e, h, .078, g, { r2: .055, seg: 16 }), w(.07, ...h)];
      const karte = at(group(M.rund(.66, .27, .08, g2, 0, 0, 0, .025), [-.2, 0, .2].map(x => [torus(.085, .012, g, x, .135, .045, { seg: 22 }), many(7, i => K.box(.016, .07, .012, g, x + Math.sin(i / 7 * TAU) * .045, .1 + Math.cos(i / 7 * TAU) * .045, .042, { rz: -i / 7 * TAU }))]), K.box(.012, .34, .12, g, -.34, -.04, 0)), .5, 2.3, .16, 0); karte.rotation.z = .12;
      const fig = group(beine, rumpf, kopf, kap, arm([.3, 1.47, 0], [.47, 1.8, .06], [.48, 2.28, .13]), arm([-.3, 1.47, 0], [-.46, 1.16, .02], [-.27, .98, .2]), M.rund(.3, .13, .04, g2, 0, 1.0, .185, .02), karte); fig.scale.setScalar(1.12);
      b.add(at(Sportwagen.lack(fig), 0, 1.1, 0, PI / 4));
    },
    d8(b) { // Hubschrauberlandeplatz: Beton, weißes H, geparkter Hubschrauber (Rotor steht)
      const M = Moebel, rot = '#a8242a', d = '#1f2227', w = '#e8e8e4', GL = '#1b2833', seg = 26, X = [[-1.15, .2, 1.32, .2], [-.9, .42, 1.25, .4], [-.4, .64, 1.17, .6], [.2, .72, 1.13, .68], [.8, .69, 1.08, .64], [1.25, .57, 1, .5], [1.6, .38, .91, .32], [1.82, .16, .85, .13], [1.86, 0, .84, 0]];
      b.add(cyl(3.95, 4, .3, '#9a978f', 0, 0, 0, { seg: 48 }), cyl(3.8, 3.8, .02, '#6f7276', 0, .3, 0, { seg: 48 }), mesh(new T.RingGeometry(3.2, 3.4, 56).rotateX(-PI / 2), '#e8b93a', 0, .327, 0), at(group(K.box(.42, .012, 2.6, w, -.9, .32, 0), K.box(.42, .012, 2.6, w, .9, .32, 0), K.box(1.4, .012, .42, w, 0, .32, 0)), 0, 0, 0, PI / 4), many(12, i => { const q = i * TAU / 12, x = Math.cos(q) * 3.62, z = Math.sin(q) * 3.62; return [cyl(.09, .11, .05, d, x, .32, z, { seg: 12 }), ball(.055, i % 2 ? '#8dffa6' : '#ffe9a8', x, .34, z, G)]; }));
      // Rumpf aus Querschnitten: feiner nachgerechnet, Scheiben vorn oben dunkel
      const q = (x, k) => { let i = 1; while (i < X.length - 1 && X[i][0] < x) i++; const p = n => X[Math.max(0, Math.min(X.length - 1, n))][k], t = (x - X[i - 1][0]) / (X[i][0] - X[i - 1][0]), a = p(i - 2), b2 = p(i - 1), c = p(i), e = p(i + 1); return Math.max(0, .5 * (2 * b2 + (c - a) * t + (2 * a - 5 * b2 + 4 * c - e) * t * t + (3 * b2 - a - 3 * c + e) * t * t * t)); };
      const n = 40, P = [], pos = [], col = [], C = new T.Color(); for (let i = 0; i <= n; i++) { const x = -1.15 + 3.01 * Math.sin(i / n * PI / 2) ** 1; for (let k = 0; k <= seg; k++) { const a = k / seg * TAU; P.push([x, q(x, 2) + Math.cos(a) * q(x, 3), Math.sin(a) * q(x, 1)]); } }
      for (let i = 0; i < n; i++) for (let k = 0; k < seg; k++) { const a = i * (seg + 1) + k, e = a + seg + 1, x = (P[a][0] + P[e][0]) / 2, h = Math.cos((k + .5) / seg * TAU), tuer = x > -.05 && x < .55 && h > .08 && h < .72, front = x > .72 && h > -.3 && h < 1.1 && !(Math.abs(h) > .985 && x < 1.1); C.set(tuer || front ? GL : h < -.35 ? w : rot); for (const v of [a, a + 1, e, a + 1, e + 1, e]) { pos.push(...P[v]); col.push(C.r, C.g, C.b); } }
      const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); { const no = [], A = new T.Vector3(); for (let i = 0; i < pos.length; i += 3) { const x = pos[i], y = pos[i + 1], z = pos[i + 2], rz = q(x, 1) || .01, ry = q(x, 3) || .01, s = (q(Math.min(1.86, x + .02), 1) - q(Math.max(-1.15, x - .02), 1)) / .04; A.set(0, (y - q(x, 2)) / (ry * ry), z / (rz * rz)).normalize(); A.x = -s; if (x > 1.855) A.set(1, 0, 0); A.normalize(); no.push(A.x, A.y, A.z); } ge.setAttribute('normal', new T.Float32BufferAttribute(no, 3)); } ge.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      const rumpf = new T.Mesh(ge, K.lit), heck = [M.stab([-.95, 1.36, 0], [-3.5, 1.62, 0], .2, rot, { r2: .085, seg: 18 }), shape([[-.28, 0], [.12, 0], [-.2, .78], [-.46, .78]], .05, rot, -3.42, 1.6, -.025), shape([[-.2, 0], [.1, 0], [-.18, -.42], [-.36, -.42]], .05, rot, -3.4, 1.62, -.025), M.rund(.3, .035, 1.2, w, -2.75, 1.55, 0, .012), M.stab([-3.5, 1.7, 0], [-3.5, 1.7, .17], .035, d), K.box(.07, 1.05, .018, d, -3.5, 1.175, .15, { rz: 0 }), M.rund(1.25, .3, .62, rot, -.2, 1.68, 0, .12), M.stab([-.85, 1.86, .16], [-1.12, 1.9, .16], .07, '#8d9399', { seg: 12 }), M.stab([-.85, 1.86, -.16], [-1.12, 1.9, -.16], .07, '#8d9399', { seg: 12 })];
      const oben = [M.stab([-.1, 1.95, 0], [-.1, 2.34, 0], .05, '#8d9399', { seg: 12 }), cyl(.15, .17, .12, d, -.1, 2.26, 0, { seg: 18 }), at(group(K.box(5.6, .025, .2, d, 0, 0, 0), K.box(.3, .028, .204, '#e8b93a', 2.55, 0, 0), K.box(.3, .028, .204, '#e8b93a', -2.55, 0, 0)), -.1, 2.32, 0, .5)];
      const kufen = [-1, 1].map(s => [M.stab([-1.05, .12, s * .72], [1.2, .12, s * .72], .04, d), M.stab([1.2, .12, s * .72], [1.45, .26, s * .72], .04, d), M.stab([-.55, .12, s * .72], [-.5, .68, s * .38], .032, d), M.stab([.75, .12, s * .72], [.7, .62, s * .38], .032, d)]);
      b.add(at(group(Sportwagen.lack(group(rumpf, heck)), oben, kufen, ball(.05, '#ff3a30', -3.75, 2.38, 0, G)), .5, .32, -.3, -PI / 4 + .25));
    }
  };
  const Q = new T.Quaternion(), AX = new T.Vector3(1, 0, 0);

  const PL = [solar, wind, gas, hydro, atom, fusion], W = window.Ultra && Ultra.werk; // Ultra baut die gleichen Stufen neu (js/ultra/werke.js)
  return {
    plant: (i, lvl) => W && W.plant(i, lvl) || PL[i](clamp(lvl, 10)),
    building: (id, lvl) => W && W.building(id, lvl) || (BLD[id] || BLD.halle)(clamp(lvl, 5)),
    site: W ? W.site : site, scaffold: W ? W.scaffold : scaffold,
    rival: (l, mine, dark) => rival(clamp(l, 3), mine, dark),
    deco: id => { const b = make(); (DECO[id] || DECO.d2)(b); return b.done({ d2: 2 }[id]); }
  };
})();
