/* Räume 6 bis 10: Büroetage, Lagerhalle, Container-Farm Island, Serverhalle, Alpenbunker (mit Fusionskraftwerk).
   Möbel stehen in `items` als [Bauteil, x, z, Drehung, Breite, Tiefe]; daraus entstehen Bild UND Sperrfläche (blocks),
   beides passt also immer zusammen. Breite 0 = nur Zierde, keine Sperrfläche. */
(() => {
  const T = THREE, { box, cyl, ball, torus, shape, at, panel } = K, group = (...m) => K.group(m.flat(9).filter(o => o && o.isObject3D)), PI = Math.PI, H = PI / 2, G = { mat: 'glow' }, F = { mat: 'flat' }, GL = { mat: 'glass' };
  window.ROOMS = window.ROOMS || [];

  // ---------- Werkzeuge ----------
  const rng = s => () => { s = (s * 16807) % 2147483647; return (s & 0xfffffff) / 0x10000000; };
  const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const live = (...m) => { const g = K.bake(group(...m)); g.userData.live = true; return g; };
  const geo = (...m) => K.bake(group(...m)).children[0].geometry; // nur für Teile aus EINEM Material
  const disc = (r, t, c, x, y, z, o = {}) => cyl(r, r, t, c, x, y - t / 2, z, { rx: H, seg: 24, ...o }); // Scheibe mit Blick nach +z, y = Mitte
  const row = (n, x, z, dx, dz, ry = 0) => range(n, i => ({ x: x + dx * i, z: z + dz * i, ry }));
  const D = new T.Object3D();
  // Viele gleiche Kleinteile in einem Draw Call. f(i, t, D, info) setzt Lage und Größe
  function swarm(ticks, n, g, mat, f) {
    const m = new T.InstancedMesh(g, mat, n); m.userData.live = true; m.frustumCulled = false;
    const upd = (t, dt, info) => { for (let i = 0; i < n; i++) { D.position.set(0, 0, 0); D.rotation.set(0, 0, 0); D.scale.set(1, 1, 1); f(i, t, D, info); D.updateMatrix(); m.setMatrixAt(i, D.matrix); } m.instanceMatrix.needsUpdate = true; };
    upd(0, 0, {}); if (ticks) ticks.push(upd); return m;
  }
  // Lüfter: je Kühlstufe einer mehr. list: [x, y, z, ry]
  function fans(ticks, list, r, frame, blade) {
    const s = r * 2.3, hous = geo(...[-1, 1].flatMap(k => [box(s, s * .12, .22, frame, 0, k * s * .44 - s * .06, 0), box(s * .12, s, .22, frame, k * s * .44, -s / 2, 0)]), box(s * .9, s * .9, .04, '#1b2430', 0, -s * .45, -.08));
    const rot = geo(disc(r * .24, .1, frame, 0, 0, .06), ...range(5, i => { const b = box(r * .4, r * .75, .03, blade, 0, 0, .04); b.geometry.translate(0, r * .5, 0); b.position.y = 0; b.rotation.set(0, .35, i * PI * .4, 'ZYX'); return b; }));
    let spin = 0; ticks.push((t, dt, q) => { spin += dt * (4 + (q.cool || 0) * 1.6 + (q.oc ? 8 : 0)); });
    const put = turn => (i, t, d, q) => { const [x, y, z, ry] = list[i]; d.position.set(x, y, z); d.rotation.set(0, ry, 0); if (turn) d.rotateZ(-spin - i); d.scale.setScalar(i <= (q.cool ?? 2) ? 1 : 0); };
    return [swarm(ticks, list.length, hous, K.lit, put(0)), swarm(ticks, list.length, rot, K.lit, put(1))];
  }
  // Lichtflecken, alle zusammen ein Draw Call: [x, y, z, w, h, farbe, stärke, lage] lage 'x' = an der Wand -x, 'z' = an der Wand -z, sonst Boden
  let blob;
  function pools(list) {
    if (!blob) blob = K.soft(128, [[0, 255, 255, 255, 255], [.4, 119, 119, 119, 255], [1, 0, 0, 0, 255]]);
    const P = [], U = [], C = [], c = new T.Color();
    for (const [x, y, z, w, h, col, a, dir] of list) {
      c.set(col).multiplyScalar(a);
      for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const p = (u - .5) * w, q = (v - .5) * h; P.push(...(dir == 'x' ? [x, y + q, z - p] : dir == 'z' ? [x + p, y + q, z] : [x + p, y, z - q])); U.push(u, v); C.push(c.r, c.g, c.b); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ map: blob, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); m.renderOrder = 2; return m;
  }
  // Fläche aus bunten Dreiecken (Schnee, Fels). Liegt in der xy-Ebene mit Blick nach +z, f(x,y) = Beule
  function facet(w, h, nx, ny, cols, f, seed = 5) {
    const r = rng(seed), g0 = new T.PlaneGeometry(w, h, nx, ny), p = g0.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), e = Math.abs(x) > w / 2 - .01 || Math.abs(y) > h / 2 - .01; if (!e) { p.setX(i, x + (r() - .5) * w / nx * .6); p.setY(i, y + (r() - .5) * h / ny * .6); } p.setZ(i, f ? f(x, y, r) : 0); }
    const g = g0.toNonIndexed(), n = g.attributes.position.count, a = new Float32Array(n * 3), c = new T.Color();
    for (let i = 0; i < n; i++) { if (i % 3 == 0) c.set(cols[Math.floor(r() * cols.length)]); a.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new T.BufferAttribute(a, 3)); return new T.Mesh(g, K.flat);
  }
  const ground = (w, d, nx, nz, cols, seed) => { const m = facet(w, d, nx, nz, cols, null, seed); m.rotation.x = -H; return m; };
  const text = (c, s, x, y, size, col, o = {}) => { c.fillStyle = col; c.font = `${o.w || 800} ${size}px ui-rounded, "Arial Rounded MT Bold", Arial, sans-serif`; c.textAlign = o.a || 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y); };
  const sign = (w, h, bg, fg, s, x, y, z, o = {}) => panel(w, h, (c, W, Q) => { if (bg) { c.fillStyle = bg; c.fillRect(0, 0, W, Q); } [].concat(s).forEach((l, i, a) => { let k = Q / a.length * (o.f || .6); text(c, l, 0, -1e4, k, fg); k *= Math.min(1, W * .92 / c.measureText(l).width); text(c, l, W / 2, Q * (i + .54) / a.length, k, fg); }); }, x, y, z, { lit: true, ...o });

  function room(i, o) {
    const blocks = o.items.filter(q => q[4]).map(([, x, z, ry, w, d]) => { const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)); const a = w * c + d * s, b = w * s + d * c, [W, Q] = o.size.map(v => v / 2);
      const x0 = Math.max(-W, x - a / 2), x1 = Math.min(W, x + a / 2), z0 = Math.max(-Q, z - b / 2), z1 = Math.min(Q, z + b / 2); return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 }; });
    const { items, make, ...rest } = o;
    ROOMS[i] = {
      ...rest, blocks,
      build() {
        const g = group(), ticks = [];
        for (const [f, x, z, ry] of items) if (f) g.add(at(f(ticks), x, 0, z, ry));
        const more = make(ticks); more.flat(3).forEach(m => m && g.add(m));
        return { group: K.bake(g), tick: (t, dt, info) => { for (const f of ticks) f(t, Math.min(dt || 0, .1), info || {}); } };
      }
    };
  }

  // ---------- Requisiten (Ursprung am Boden, Vorderseite +z) ----------
  const screen = (w, h, acc, x, y, z, seed = 3, o = {}) => { const r = rng(seed * 7919), n = 7; let v = .3; return at(group(box(w, h, .05, o.frame || '#20262e', 0, 0, 0), box(w * .92, h * .88, .01, o.bg || '#10233a', 0, h * .06, .026, G), range(n, i => { v = Math.min(.72, Math.max(.1, v + (r() - .42) * .3)); return box(w * .07, h * (.08 + r() * .14), .01, r() > .35 ? acc : '#ff5f6d', (i - 3) * w * .115, h * (.08 + v * .85), .033, G); })), x, y, z, o.ry || 0); };
  const mug = (c, x, y, z) => group(cyl(.045, .04, .09, c, x, y, z, { seg: 8 }), torus(.03, .009, c, x + .05, y + .05, z, { seg: 8 }));
  const desk = (o = {}) => () => {
    const w = o.w || 1.6, d = .75, t = o.top || '#e9c48e', l = o.leg || '#f4f4f0', n = o.n || 1;
    return group(box(w, .06, d, t, 0, .7, 0), [-1, 1].map(k => box(.06, .7, d * .85, l, k * (w / 2 - .08), 0, 0)), box(.4, .5, .6, o.acc || '#ff6b4a', w / 2 - .32, .18, 0),
      range(n, i => { const x = (i - (n - 1) / 2) * .66 - .1; return [box(.05, .16, .05, '#3a424c', x, .76, -.18), box(.26, .02, .16, '#3a424c', x, .76, -.18), screen(.6, .38, o.scr || '#46e6a0', x, .88, -.16, i + (o.seed || 2))]; }),
      box(.46, .025, .15, '#fdfdfb', -.1, .76, .14), box(.42, .01, .11, '#aeb8c2', -.1, .785, .14), box(.07, .03, .1, '#fdfdfb', .24, .76, .15), mug(o.acc || '#ff6b4a', -w / 2 + .18, .76, .1), o.extra);
  };
  const chair = c => () => group(range(5, i => at(box(.05, .04, .26, '#3a424c', 0, .02, .12), Math.sin(i * PI * .4) * .12, .05, Math.cos(i * PI * .4) * .12, i * PI * .4)), cyl(.03, .03, .36, '#8b949e', 0, .06, 0, { seg: 6 }), box(.46, .08, .44, c, 0, .4, 0), box(.42, .46, .07, c, 0, .52, -.22, { rx: -.12 }));
  const leafs = (n, len, w, c, y, tilt, seed = 1) => range(n, i => { const b = K.shape([[0, 0], [w, len * .4], [0, len], [-w, len * .4]], .015, c[i % c.length], 0, 0, 0), g = group(b); b.rotation.x = tilt + (i % 3) * .22; g.position.y = y; g.rotation.y = i / n * PI * 2 + seed; return g; });
  const plant = (o = {}) => () => { const s = o.s || 1, g = group(cyl(.24, .17, .36, o.pot || '#ffffff', 0, 0, 0), cyl(.21, .21, .02, '#5b4030', 0, .35, 0), cyl(.025, .035, .5 * s, '#7a5a3c', 0, .34, 0, { seg: 6 }), leafs(o.n || 12, .62 * s, .13 * s, ['#2f9e63', '#46b877', '#27835a'], .42 + .32 * s, .25, 1), leafs(5, .5 * s, .11 * s, ['#5fcf8d'], .6 + .3 * s, .05, 2)); return g; };
  const palm = (pot = '#e0b04b') => () => group(cyl(.3, .22, .45, pot), cyl(.27, .27, .02, '#4c3527', 0, .44, 0), range(5, i => cyl(.05, .065, .28, i % 2 ? '#9b7650' : '#87643f', i * .025, .45 + i * .26, 0, { seg: 7 })), at(group(leafs(9, 1, .13, ['#1f9a68', '#35b982', '#157a53'], 0, .75, 0), leafs(6, .8, .11, ['#56d39b'], 0, .3, .4)), .12, 1.72, 0));
  const sofa = (c, c2, w = 1.9) => () => group(box(w, .24, .8, c, 0, .12, 0, { tex: 'fabric' }), box(w, .5, .22, c, 0, .3, -.32, { tex: 'fabric' }), [-1, 1].map(k => box(.2, .32, .8, c, k * (w / 2 - .1), .26, 0, { tex: 'fabric' })), [-1, 1].map(k => box(w / 2 - .24, .13, .54, c2, k * (w / 4 - .1), .35, .1, { tex: 'fabric' })), [-1, 1].map(k => [-1, 1].map(q => cyl(.03, .02, .12, '#6b4a30', k * (w / 2 - .12), 0, q * .3, { seg: 6 }))), box(.34, .34, .1, '#ffd35c', w / 2 - .4, .5, -.1, { rx: -.3, rz: .2 }));
  const lamp = (c, y, len) => (x, z) => group(cyl(.012, .012, len, '#30363d', x, y + .2, z, { seg: 5 }), cyl(.07, .26, .22, c, x, y, z), ball(.09, '#fff3c4', x, y - .07, z, G));
  const crate = (w, h, d, c, x, y, z, ry = 0) => K.paket(w, h, d, x, y, z, ry, Math.round(w * 50 + h * 90 + Math.abs(x) * 7 + y * 4));
  const pallet = (x = 0, y = 0, z = 0, ry = 0, c = '#d9a45e') => at(group([-.5, 0, .5].map(k => box(.12, .1, .95, '#b98144', k, 0, 0)), range(5, i => box(1.2, .035, .15, c, 0, .1, -.4 + i * .2))), x, y, z, ry);
  const barrel = (c, x, z) => group(cyl(.28, .28, .85, c, x, 0, z), [.22, .55].map(y => torus(.285, .02, '#ffffff', x, y, z, { rx: H, seg: 14 })), cyl(.25, .25, .02, '#39424c', x, .85, z));
  const cone = (x, z) => group(box(.34, .04, .34, '#e8590c', x, 0, z), cyl(.03, .13, .42, '#ff7a1a', x, .04, z, { seg: 10 }), cyl(.075, .1, .11, '#ffffff', x, .19, z, { seg: 10 }));
  const stripes = (n, w, h, d, a, b, x, y, z, ry = 0) => at(group(range(n, i => box(w / n + .001, h, d, i % 2 ? a : b, (i + .5 - n / 2) * w / n, 0, 0))), x, y, z, ry);
  const tube = (c, pts, r = .05, o = G) => group(pts.slice(1).map((p, i) => { const a = new T.Vector3(...pts[i]), b = new T.Vector3(...p), l = a.distanceTo(b), m = cyl(r, r, l, c, 0, 0, 0, { seg: 8, ...o }); m.position.copy(a).lerp(b, .5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.sub(a).normalize()); return m; }), pts.slice(1, -1).map(p => ball(r * 1.12, c, p[0], p[1] - r * 1.12, p[2], o)));
  const walls = (w, d, h, cz, cx, slab, cap, t = .2) => group(box(w + t, h, t, cz, -t / 2, 0, -d / 2 - t / 2), box(t, h, d, cx, -w / 2 - t / 2, 0, 0), box(w + t + .06, .07, t + .06, cap, -t / 2, h, -d / 2 - t / 2), box(t + .06, .07, d + .06, cap, -w / 2 - t / 2, h, 0), box(w + t, .45, d + t, slab, -t / 2, -.46, -t / 2));

  // Stadt vor dem Fenster, tags oder nachts
  const city = night => (c, W, Q) => {
    const r = rng(night ? 77 : 31), g = c.createLinearGradient(0, 0, 0, Q);
    (night ? ['#0b0b2e', '#3a1c6b', '#c2417f', '#ff9a62'] : ['#4fb4ee', '#9fdcf7', '#fff0cf', '#ffd9a0']).forEach((k, i) => g.addColorStop(i / 3, k)); c.fillStyle = g; c.fillRect(0, 0, W, Q);
    if (night) { for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(255,255,255,${.3 + r() * .7})`; c.fillRect(r() * W, r() * Q * .45, 2, 2); } c.fillStyle = '#fff6d8'; c.beginPath(); c.arc(W * .8, Q * .2, Q * .09, 0, 7); c.fill(); }
    else { c.fillStyle = '#fffbe6'; c.beginPath(); c.arc(W * .24, Q * .3, Q * .1, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 6; i++) { const x = r() * W, y = Q * (.1 + r() * .25); for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(x + k * Q * .07, y - (k % 2) * Q * .025, Q * .05, 0, 7); c.fill(); } } }
    (night ? [['#5a2a78', .34], ['#3a1f63', .5], ['#1d1440', .62]] : [['#a8cfe0', .36], ['#7fb2cf', .52], ['#5a93b8', .66]]).forEach(([k, top], l) => {
      for (let x = -10; x < W;) {
        const w = Q * (.1 + r() * .14), h = Q * (1 - top) * (.65 + r() * .75), y = Q - h; c.fillStyle = k; c.fillRect(x, y, w - (l ? 3 : 0), h); if (r() > .6) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + w / 2, y - Q * .09); c.lineTo(x + w - 3, y); c.fill(); }
        const s = Q * .022; for (let yy = y + s; yy < Q; yy += s * 1.9) for (let xx = x + s * .8; xx < x + w - s * 1.6; xx += s * 1.7) if (r() > (night ? .5 : .35)) { c.fillStyle = night ? ['#ffd877', '#ff9ed0', '#8fe8ff', '#fff3c0'][Math.floor(r() * 4)] : 'rgba(255,255,255,.45)'; c.fillRect(xx, yy, s * .85, s); }
        x += w + (r() > .7 ? Q * .04 : 0);
      }
    });
  };

  // ================= 6 Büroetage: Vormittagslicht, Eiche, Koralle, Türkis =================
  const kicker = ticks => {
    const rods = range(6, i => { const b = i % 2; return live(cyl(.014, .014, 1.15, '#dfe6ec', 0, -.575, 0, { rx: H, seg: 6 }), cyl(.03, .03, .14, '#20262e', 0, -.07, (b ? 1 : -1) * .62, { rx: H, seg: 8 }), range(3, k => [box(.05, .15, .06, b ? '#ff5a45' : '#2f7de0', 0, -.12, (k - 1) * .22), ball(.03, '#ffe0c2', 0, .02, (k - 1) * .22)])); });
    rods.forEach((g, i) => { g.position.set(-.5 + i * .2, .9, 0); ticks.push(t => { g.rotation.z = Math.sin(t * (1.3 + i * .37) + i * 2) > .75 ? Math.sin(t * 14) * .9 : 0; }); });
    return group([-1, 1].map(k => [-1, 1].map(q => box(.1, .55, .1, '#30363d', k * .58, 0, q * .3))), box(1.4, .28, .06, '#ff6b4a', 0, .55, .38), box(1.4, .28, .06, '#ff6b4a', 0, .55, -.38), [-1, 1].map(k => box(.06, .28, .76, '#ff6b4a', k * .67, .55, 0)), box(1.3, .08, .72, '#2fa866', 0, .55, 0), box(.015, .006, .7, '#ffffff', 0, .631, 0), torus(.11, .008, '#ffffff', 0, .635, 0, { rx: H }), [-1, 1].map(k => box(.03, .1, .24, '#20262e', k * .64, .66, 0)), ball(.028, '#ffffff', .13, .63, .1), rods);
  };
  const waterCooler = () => group(box(.4, .9, .38, '#ffffff', 0, 0, 0), box(.3, .26, .04, '#c4ced8', 0, .5, .18), box(.05, .05, .07, '#2f7de0', -.07, .68, .21), box(.05, .05, .07, '#ff5a45', .07, .68, .21), cyl(.15, .17, .36, '#66c8f2', 0, .94, 0), cyl(.06, .15, .06, '#66c8f2', 0, .9, 0), cyl(.17, .17, .03, '#3aa6dd', 0, 1.1, 0), cyl(.05, .05, .26, '#fdfdfb', .26, .6, .05, { seg: 8 }));
  const fruit = (x, y, z) => at(group(cyl(.24, .15, .12, '#c98a4b', 0, 0, 0), torus(.24, .022, '#a86d33', 0, .12, 0, { rx: H }), [['#ff4b3e', -.09, .02], ['#ffa62b', .08, .07], ['#7ccf3f', .06, -.09], ['#ff4b3e', -.05, -.1], ['#ffa62b', -.02, .11]].map(([c, a, b]) => ball(.075, c, a, .1, b)), [0, 1, 2].map(i => torus(.13, .028, '#ffdc3d', .02, .22, -.03 + i * .035, { arc: 1.9, seg: 8, rz: .6 }))), x, y, z);
  const highTable = () => group(cyl(.3, .32, .04, '#30363d'), cyl(.035, .035, .9, '#30363d', 0, .04, 0), cyl(.52, .52, .05, '#ff6b4a', 0, .92, 0, { seg: 24 }), fruit(0, .97, -.05), mug('#2bb3a3', .3, .97, .18), mug('#ffd35c', -.3, .97, .2));
  const bean = c => () => group(ball(.42, c, 0, -.06, .05, { s: [1, .62, 1] }), ball(.32, c, 0, .12, -.2, { s: [1.1, .95, .7] }));
  const kitchen = () => group(box(2.6, .85, .6, '#2bb3a3', 0, 0, 0), box(2.7, .06, .66, '#fff8ec', 0, .85, 0), range(4, i => [box(.6, .7, .02, '#38c7b5', -.96 + i * .64, .08, .3), box(.2, .025, .03, '#fff8ec', -.96 + i * .64, .68, .32)]), box(.42, .5, .4, '#30363d', -.8, .91, 0), box(.32, .1, .02, '#ff6b4a', -.8, 1.22, .21, G), mug('#ffffff', -.8, .93, .24), box(.5, .34, .36, '#e8edf0', .1, .91, 0), box(.32, .22, .02, '#20262e', .04, .97, .19), range(4, i => mug(['#ff6b4a', '#ffd35c', '#2f7de0', '#ffffff'][i], .6 + i * .14, .91, .05)));
  const printer = () => group(box(.75, .7, .6, '#eef2f4', 0, 0, 0), box(.75, .16, .6, '#4a5561', 0, .7, 0), box(.5, .02, .3, '#ffffff', 0, .87, .1, { rx: .12 }), box(.18, .1, .02, '#46e6a0', .22, .73, .31, G), box(.55, .03, .24, '#cfd8de', 0, .4, .36), box(.4, .03, .2, '#ffffff', 0, .43, .36));
  const glassWall = () => group(box(3.4, 2.2, .04, '#bff0ee', 0, .06, 0, GL), box(3.4, .06, .08, '#ffffff', 0, 0, 0), box(3.4, .07, .08, '#ffffff', 0, 2.26, 0), range(4, i => box(.06, 2.3, .08, '#ffffff', -1.67 + i * 1.113, 0, 0)), range(3, i => box(.9, .12, .05, '#ff6b4a', -1.1 + i * 1.1, 1.15, 0)));
  const meeting = () => group(box(2.6, .07, 1.1, '#fff8ec', 0, .7, 0), [-.8, .8].map(k => box(.5, .7, .3, '#2bb3a3', k, 0, 0)), [-.85, 0, .85].map((k, i) => [at(chair(['#ffd35c', '#ff6b4a', '#2f7de0'][i])(), k, 0, -.95), at(chair(['#2f7de0', '#ffd35c', '#2bb3a3'][i])(), k, 0, .95, PI)]), [-.7, .3, .9].map((k, i) => box(.3, .015, .22, ['#ffd35c', '#ffffff', '#7fe0c4'][i], k, .77, (i % 2 - .5) * .4, { ry: i * .3 })), mug('#ff6b4a', -.2, .77, .25), mug('#2f7de0', .6, .77, -.3), cyl(.13, .15, .05, '#30363d', 0, .77, 0), ball(.03, '#46e6a0', 0, .8, 0, G));
  const coffee = () => group(cyl(.45, .45, .04, '#e9c48e', 0, .36, 0, { seg: 20 }), range(3, i => cyl(.02, .02, .36, '#30363d', Math.sin(i * 2.1) * .27, 0, Math.cos(i * 2.1) * .27, { seg: 5 })), box(.3, .03, .22, '#2f7de0', .05, .4, 0, { ry: .4 }), mug('#ffffff', -.2, .4, .1));
  const pingpong = ticks => {
    const b = live(ball(.035, '#ffffff', 0, -.035, 0)); ticks.push(t => { const p = (t * .8) % 2, k = p < 1 ? p : 2 - p, u = (p % 1); b.position.set(7.3 + Math.sin(t * .7) * .3, .84 + Math.abs(Math.sin((u * 1.5 + .25) * PI)) * .34, 2 + (k - .5) * 2.4); });
    return group(box(2.7, .06, 1.5, '#2f7de0', 0, .74, 0), box(2.7, .065, .03, '#ffffff', 0, .74, 0), [-1, 1].map(k => [box(.03, .065, 1.5, '#ffffff', k * 1.33, .74, 0), box(2.7, .065, .03, '#ffffff', 0, .74, k * .735), [-1, 1].map(q => box(.07, .74, .07, '#30363d', k * 1.05, 0, q * .55))]), box(.02, .16, 1.65, '#f4f4f0', 0, .8, 0), disc(.09, .02, '#ff5a45', 1, .83, .4, { rx: 0 }), box(.13, .02, .04, '#e9c48e', .88, .82, .4), b);
  };
  room(6, {
    size: [19, 15], bg: '#a8dcec', sky: '#ffffff', ground: '#e8c9a0', hemi: 0.62, sun: { color: '#fff0d2', int: 0.6, pos: [6, 11, 7] }, rackType: 'cabinet',
    racks: [[-4.2, 8], [-2, 8], [.2, 7], [2.4, 7]].flatMap(([z, n]) => row(n, -3.65, z, 1.05, 0)), per: 16,
    items: [
      // Arbeitsplätze an der Korallenwand
      [desk({ n: 2, seed: 4, w: 1.7 }), -8.9, -5, H, 1.7, .8], [desk({ n: 2, seed: 9, w: 1.7, scr: '#ffd35c' }), -8.9, -2.6, H, 1.7, .8], [desk({ n: 2, seed: 17, w: 1.7, acc: '#2bb3a3' }), -8.9, -.2, H, 1.7, .8], [chair('#2bb3a3'), -7.7, -3.8, 2.4, .5, .5], [chair('#ffd35c'), -7.8, -1.4, 1.2, .5, .5],
      [desk({ n: 2, seed: 14, w: 1.8 }), -5.2, -6.8, 0, 1.8, .8], [chair('#ff6b4a'), -3.8, -6.1, -.8, .5, .5], [kitchen, -.6, -7.05, 0, 2.7, .66], [waterCooler, -9.15, 1.8, H, .6, .5],
      // Besprechung hinter Glas
      [glassWall, 4.4, -5.7, H, 3.4, .12], [meeting, 6.9, -5.3, 0, 3.2, 2.5], [plant({ s: 1.2, pot: '#2bb3a3' }), 9, -7, 0, .5, .5],
      // Lounge
      [sofa('#ff7f62', '#ff9a80', 2), -8.85, 4.6, H, 2, .85], [sofa('#2bb3a3', '#4fcabb', 2), -6.3, 6.7, PI, 2, .85], [coffee, -6.6, 4.5, 0, .9, .9], [plant({ s: .9, pot: '#ff6b4a' }), -8.9, 6.7, 0, .5, .5],
      // Spielecke
      [kicker, 4.2, 5, 0, 1.45, 1.3], [highTable, .4, 5.3, 0, 1, 1], [pingpong, 7.3, 2, H, 2.8, 1.5], [bean('#ffd35c'), 8.6, 6.4, -.8, .85, .85], [bean('#2f7de0'), 8.7, 5, -1.4, .7, .8], [printer, 8.9, -1.9, 0, .75, .72],
      [plant({ s: 1.25, pot: '#ffd35c' }), -8.9, -6.9, 0, .5, .5], [plant({ s: 1.35, pot: '#ffffff' }), 2.3, -7, 0, .5, .5], [plant({ s: 1, pot: '#ffd35c' }), -2.8, -7, 0, .5, .5], [plant({ s: 1, pot: '#ff6b4a' }), 6.2, 6.9, 0, .5, .5],
      [() => { const q = rng(8); return group([0, .4, .8].map(y => box(1.9, .04, .34, '#e9c48e', 0, y, 0)), [-.93, 0, .93].map(a => box(.04, .84, .34, '#e9c48e', a, 0, 0)), [.04, .44].map(y => range(20, i => i % 10 < 9 && q() > .15 && box(.06, .2 + q() * .12, .24, ['#ff6b4a', '#2bb3a3', '#ffd35c', '#2f7de0', '#ffffff'][Math.floor(q() * 5)], -.84 + i * .09, y, 0))), at(plant({ s: .6, pot: '#ffffff' })(), -.6, .82, 0).translateY(0), box(.4, .26, .03, '#30363d', .3, .84, 0, { rx: -.15 }), box(.34, .2, .01, '#ffd35c', .3, .87, .018, { rx: -.15 })); }, -2.4, 7, 0, 1.9, .4],
    ],
    stations: [{ x: -8.05, z: -5, ry: -H, act: 'type' }, { x: -8.05, z: -2.6, ry: -H, act: 'type' }, { x: -8.05, z: -.2, ry: -H, act: 'type' }, { x: -5.3, z: -5.95, ry: PI, act: 'type' }, { x: -1.4, z: -6.3, ry: PI, act: 'drink' }, { x: -8.4, z: 1.8, ry: -H, act: 'drink' }, { x: 4.2, z: 6.1, ry: PI, act: 'inspect' }, { x: 1.1, z: 6, ry: -2.4, act: 'drink' }, { x: -4.2, z: 3.45, ry: .6, act: 'phone' }, { x: 2.6, z: 1.3, ry: 2.6, act: 'sweep' }, { x: 8.9, z: -1.1, ry: PI, act: 'carry' }, { x: 7.3, z: .2, ry: 0, act: 'inspect' }],
    cat: { x: -8.75, y: .48, z: 4.1 },
    make(ticks) {
      const W = 19, d = 15, z = -d / 2, x = -W / 2, r = rng(12);
      const clock = live(box(.02, .17, .01, '#20262e', 0, 0, 0)), min = live(box(.014, .24, .01, '#ff6b4a', 0, 0, 0));
      const cl = group(disc(.36, .06, '#20262e', 0, 0, 0), disc(.32, .02, '#ffffff', 0, 0, .035), range(12, i => box(.02, .05, .01, '#20262e', Math.sin(i * PI / 6) * .27, Math.cos(i * PI / 6) * .27 - .025, .045)), clock, min);
      ticks.push(t => { min.rotation.set(0, H, 0); min.rotateZ(-t * .2); clock.rotation.set(0, H, 0); clock.rotateZ(-t * .0167 - 1); });
      clock.position.z = min.position.z = .06;
      const vac = live(cyl(.2, .22, .09, '#ff6b4a', 0, .01, 0, { seg: 20 }), cyl(.1, .1, .02, '#ffffff', 0, .1, 0), box(.05, .02, .05, '#46e6a0', 0, .115, .13, G));
      ticks.push(t => { const a = t * .22; vac.position.set(Math.sin(a) * 3.4 - .4, 0, 1.3 + Math.sin(a * 2) * .15); vac.rotation.y = Math.atan2(Math.cos(a) * 3.4, Math.cos(a * 2) * .3); });
      const plane = live(K.shape([[0, 0], [.09, -.3], [0, -.24], [-.09, -.3]], .012, '#ffffff', 0, 0, 0, { rx: H }), K.shape([[0, 0], [.05, -.28], [0, -.28]], .01, '#dfe9ef', 0, 0, 0, { rx: H, rz: H }));
      ticks.push(t => { const a = t * .5; plane.position.set(-Math.cos(a) * 6.5, 2.9 + Math.sin(a * 1.7) * .3, -Math.sin(a) * 4.2 + .4); plane.rotation.set(0, PI - a, .35); });
      return [
        box(W + .2, 3.2, .1, '#ffffff', -.1, 0, z - .35), box(W + .2, .55, .2, '#fff6e6', -.1, 0, z - .1), box(W + .2, .3, .2, '#fff6e6', -.1, 3, z - .1), box(W, .07, .3, '#e9c48e', 0, .55, z + .02), box(W + .3, .08, .5, '#ffffff', -.1, 3.3, z - .2),
        panel(W, 2.45, city(false), 0, .55, z - .19, { px: 80 }), range(12, i => box(.09, 2.45, .16, '#ffffff', x + .05 + i * (W - .1) / 11, .55, z - .05)), box(W, .06, .1, '#ffffff', 0, 2.2, z - .06),
        box(.2, 3.3, d, '#ff8f73', x - .1, 0, 0), box(.21, 1.1, d, '#fff6e6', x - .1, 0, 0), box(.26, .08, d + .05, '#ffffff', x - .1, 3.3, 0), box(.05, .06, d, '#e9c48e', x + .02, 1.1, 0), box(W + .2, .45, d + .2, '#d79a63', -.1, -.47, -.1),
        range(38, i => range(3, k => box(.485, .02, d / 3 - .015, ['#efc894', '#e8bd85', '#f4d2a3', '#e3b47a'][Math.floor(r() * 4)], x + .25 + i * .5, -.02, z + (k + .5) * d / 3))),
        box(6.2, .02, 3.9, '#2bb3a3', 0, 0, -.5), box(5.9, .022, 3.6, '#3cc9b7', 0, 0, -.5), box(3.6, .02, 3.2, '#ffd9a8', 4.2, .006, 5), box(4.4, .02, 3.8, '#7fd3e8', -6.8, 0, 4.9), range(7, i => box(.12, .024, 3.8, '#ffffff', -8.5 + i * .6, 0, 4.9)), box(4.6, .02, 4, '#ffb8a3', 6.9, 0, -5.3), box(4.2, .02, 5, '#b9e6c9', 7.3, 0, 2.1),
        at(cl, x + .05, 2.5, 1.8, H),
        sign(2.6, .62, null, '#ffffff', 'HASHWERK', x + .02, 2.35, -2.6, { ry: H, alpha: true, f: .8 }),
        panel(1.7, 1, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); text(c, 'Plan 2.0', w * .28, h * .16, h * .16, '#2f7de0'); c.lineWidth = 5; c.strokeStyle = '#ff6b4a'; c.beginPath(); [[.08, .85], [.25, .7], [.4, .76], [.6, .45], [.75, .5], [.93, .16]].forEach(([a, b], i) => c[i ? 'lineTo' : 'moveTo'](w * a, h * b)); c.stroke();['#ffd35c', '#7fe0c4', '#ff9ec2'].forEach((k, i) => { c.fillStyle = k; c.fillRect(w * (.62 + i * .12), h * .7, w * .09, h * .18); }); }, x + .07, 1.35, 4.6, { ry: H, lit: true }), box(.05, 1.1, 1.8, '#30363d', x + .02, 1.3, 4.6),
        fans(ticks, [[x + .14, 2.75, -5.2, H], [x + .14, 2.75, .4, H], [x + .14, 2.75, 3, H], [x + .14, 2.75, 5.9, H], [x + .14, 2.75, 6.8, H], [x + .14, 2.75, -6.4, H]], .24, '#ffffff', '#2bb3a3'),
        [6, 7.8].map(k => lamp('#ffd35c', 2.3, 1)(k, -6)), [-1.3, .1].map(k => lamp('#ff6b4a', 2.3, 1)(k, -6.8)), vac, plane,
        pools([[-4, .04, 1.8, 3, 7, '#ffe2a0', .3], [.6, .04, 2.6, 3, 7, '#ffe2a0', .25], [6.9, .04, -5, 5, 4, '#ffd98a', .22]]),
      ];
    }
  });

  // ================= 7 Lagerhalle: Abendsonne, Petrol-Wellblech, orange Träger =================
  const forklift = ticks => {
    const fork = live([-1, 1].map(k => box(.1, .04, .9, '#8c96a0', k * .2, 0, 1.25)), box(.7, .35, .06, '#5a646e', 0, 0, .8), pallet(0, .04, 1.3), crate(.8, .5, .7, '#d49a5b', 0, .18, 1.3)); fork.position.y = .12;
    let y0; ticks.push(t => { y0 = y0 ?? fork.position.y; fork.position.y = y0 + Math.max(0, Math.sin(t * .5)) * .3; });
    return group(box(.85, .45, 1.3, '#ffb81f', 0, .2, -.1), box(.85, .3, .45, '#30363d', 0, .6, -.55), box(.5, .12, .45, '#30363d', 0, .62, .02), box(.5, .4, .1, '#30363d', 0, .7, -.22), [-1, 1].map(k => [box(.05, .75, .05, '#30363d', k * .38, .62, .42), box(.05, .55, .05, '#30363d', k * .38, .85, -.6), box(.06, 1.35, .08, '#5a646e', k * .24, .1, .7)]), box(.86, .05, 1.1, '#30363d', 0, 1.36, -.1), cyl(.06, .06, .08, '#ff7a1a', .3, 1.4, -.5, G), torus(.13, .02, '#20262e', 0, .92, .34, { rx: -.7 }), [[-.4, .4, .25], [.4, .4, .25], [-.4, -.5, .2], [.4, -.5, .2]].map(([x, z, r]) => [cyl(r, r, .17, '#20262e', x, r - .085, z, { rz: H }), cyl(r * .5, r * .5, .19, '#ffb81f', x, r - .095, z, { rz: H, seg: 8 })]), stripes(6, .86, .14, .02, '#20262e', '#ffb81f', 0, .28, -.76), fork);
  };
  // Palettenregal: je Fach eine Palette mit ordentlich gestapelten Kartons
  const highShelf = seed => () => { const r = rng(seed * 991), fach = (x, y) => { const k = r(), n = Math.floor(r() * 12), P = (w, h, d, a, b, i = 0) => K.paket(w, h, d, x + a, y + .16 + b, 0, 0, n + i);
      return [box(.82, .025, .8, '#c98f4f', x, y + .13, 0), [-.32, 0, .32].map(q => box(.09, .08, .78, '#b98144', x + q, y + .05, 0)), k < .1 ? null : k < .4 ? [P(.38, .3, .72, -.2, 0), P(.38, .3, .72, .2, 0, 1), P(.38, .3, .72, -.2, .305, 2), r() > .4 && P(.38, .3, .72, .2, .305, 3)] : k < .7 ? P(.74, .56, .72, 0, 0) : [P(.78, .32, .74, 0, 0), P(.5, .24, .6, -.1, .325, 1)]]; };
    return group([-1.4, 1.4].map(x => [[-.45, .45].map(z => box(.09, 3.4, .09, '#1f5fa8', x, 0, z)), range(4, i => box(.04, .04, .9, '#1f5fa8', x, .5 + i * .8, 0))]), [.12, 1.2, 2.28].map(y => [[-.45, .45].map(z => box(2.8, .1, .06, '#ff7a1a', 0, y, z)), box(2.8, .03, .85, '#aab4bc', 0, y + .06, 0), [-.9, 0, .9].map(x => fach(x, y + .04))])); };
  const packTable = () => group(box(1.9, .07, .75, '#e0ae74', 0, .74, 0), [-.85, .85].map(x => [-.3, .3].map(z => box(.07, .74, .07, '#1f5fa8', x, 0, z))), box(1.7, .04, .6, '#1f5fa8', 0, .22, 0), crate(.5, .32, .42, '#d49a5b', -.5, .81, 0, .15), crate(.4, .25, .3, '#c4874a', -.4, .26, 0), torus(.09, .035, '#4fb6a8', .15, .9, .1, { seg: 12 }), box(.4, .02, .28, '#ffffff', .55, .81, .08, { ry: .2 }), cyl(.05, .05, .14, '#ff5a45', .3, .81, -.2));
  const jack = () => group([-1, 1].map(k => box(.16, .07, 1.15, '#ff5a45', k * .24, .06, .1)), box(.66, .3, .22, '#ff5a45', 0, .06, -.52), cyl(.025, .025, .9, '#20262e', 0, .3, -.72, { rx: -.3, seg: 6 }), torus(.11, .02, '#20262e', 0, 1.18, -.87, { rx: -.3, seg: 10 }), cyl(.07, .07, .14, '#20262e', 0, 0, -.55, { rz: H }), pallet(0, .03, .15, 0), crate(.55, .45, .5, '#d49a5b', -.2, .17, .1), crate(.45, .35, .6, '#e0ae74', .32, .17, .2));
  const rollDoor = (w, h, open) => group(box(w + .4, .4, .35, '#ff7a1a', 0, h, .1), [-1, 1].map(k => box(.16, h, .22, '#ff7a1a', k * (w / 2 + .1), 0, .06)), box(w, h, .02, '#ffd58a', 0, 0, .012, G), range(Math.round((1 - open) * h / .16), i => box(w, .15, .05, i % 2 ? '#e9eef0' : '#d3dce0', 0, h - .16 * (i + 1), .05)), stripes(10, w, .1, .07, '#20262e', '#ffc72e', 0, h * open - .02, .06), [-1, 1].map(k => stripes(5, .9, .14, .14, '#20262e', '#ffc72e', k * (w / 2 + .1), .45, .16).rotateZ(H)));
  const stack = seed => () => { const r = rng(seed * 577), n = seed * 3, top = r() > .4; return group(pallet(), [0, 1].map(e => [-.29, .29].map((q, i) => K.paket(.56, .36, .86, q, .14 + e * .365, 0, 0, n + i + e * 2))), top && K.paket(.56, .36, .86, -.29, .87, 0, 0, n + 5)); };
  // Wareneingang: Pakete kommen aus Tor 1 (-x), laufen durch den Scanner und verschwinden in der Packstation am Ende
  const belt = ticks => {
    const st = '#7d8892', dk = '#2b3138', bl = '#1f5fa8', X = q => ((q % 1) + 1) % 1;
    const m = [0, 1].map(k => swarm(ticks, 4, geo(k ? K.paket(.46, .3, .42, 0, 0, 0, 0, 1) : K.paket(.56, .38, .46, 0, 0, 0, 0, 0)), K.lit, (i, t, d) => { d.position.set(-3.95 + X((i * 2 + k) / 8 + t * .045) * 6.7, .64, Math.sin(i * 9 + k * 4) * .05); d.rotation.y = Math.sin(i * 5 + k) * .05; }));
    const naht = swarm(ticks, 12, geo(box(.03, .006, .74, '#4a525b')), K.lit, (i, t, d) => { d.position.set(-3.2 + X(i / 12 + t * .045 * 6.7 / 5.4) * 5.4, .636, 0); });
    const ampel = swarm(ticks, 1, geo(box(.05, .02, .74, '#ff4a3a', 0, 0, 0, G)), K.glow, (i, t, d) => { d.position.set(-.6, 1.33, 0); d.scale.z = .75 + .25 * Math.sin(t * 6); });
    return group(
      box(5.5, .05, .76, dk, -.45, .585, 0), [-1, 1].map(k => [box(5.5, .13, .05, st, -.45, .54, k * .42), box(5.5, .03, .03, '#c3ccd3', -.45, .75, k * .44), range(5, i => box(.03, .1, .03, st, -3 + i * 1.25, .66, k * .44))]),
      range(4, i => [[-1, 1].map(k => [box(.07, .54, .07, bl, -2.9 + i * 1.5, 0, k * .36), box(.15, .02, .15, dk, -2.9 + i * 1.5, 0, k * .36)]), box(.05, .05, .7, bl, -2.9 + i * 1.5, .22, 0)]), box(.42, .2, .3, '#ff7a1a', -1.4, .3, 0), box(.14, .22, .1, '#e9eef0', -2.15, .5, .5), ball(.035, '#ff4a3a', -2.18, .62, .53, G), ball(.03, '#46e6a0', -2.11, .55, .53, G),
      // Scanner
      [-1, 1].map(k => box(.26, 1.46, .1, '#e9eef0', -.6, 0, k * .53)), box(.3, .16, 1.16, '#e9eef0', -.6, 1.36, 0), box(.31, .05, 1.17, '#ff7a1a', -.6, 1.44, 0), box(.02, .1, .3, '#5df0b0', -.44, 1.4, 0, G),
      // Packstation mit Streifenvorhang, Klappe und Ablage
      box(1, 1.62, .96, '#e9eef0', 2.7, 0, 0), box(1.03, .09, .99, '#ff7a1a', 2.7, 1.56, 0), box(1.02, .16, .98, bl, 2.7, 0, 0), box(.02, .66, .74, dk, 2.195, .6, 0), range(7, i => box(.02, .5, .095, i % 2 ? '#ffd23c' : '#30363d', 2.18, .76, -.315 + i * .105)),
      box(.62, .4, .02, dk, 2.62, .56, .485), K.paket(.4, .26, .22, 2.62, .6, .44, 0, 1), box(.7, .04, .3, st, 2.62, .54, .56), sign(.62, .17, '#16203a', '#5df0b0', 'PACKSTATION', 2.66, 1.24, .486, { px: 220, f: .5 }), box(.07, .1, .02, '#46e6a0', 3.08, .9, .485, G), cyl(.045, .045, .12, '#46e6a0', 3.05, 1.65, .3, { mat: 'glow', seg: 10 }),
      m, naht, ampel);
  };
  const vending = () => group(box(1, 1.9, .7, '#ff5a45', 0, 0, 0), box(.62, 1.2, .02, '#fff1c9', -.12, .55, .35, G), range(4, y => range(4, i => box(.09, .18, .03, ['#2f7de0', '#4fb6a8', '#ff7a1a', '#ffc72e'][(i + y) % 4], -.34 + i * .145, .62 + y * .28, .365))), box(.16, .3, .02, '#30363d', .36, 1.1, .355), box(.6, .16, .03, '#30363d', -.12, .25, .35));
  const benches = () => group(box(1.6, .07, .7, '#e0ae74', 0, .68, 0), [-1, 1].map(k => [box(.08, .68, .6, '#1f5fa8', k * .6, 0, 0), box(1.6, .06, .3, '#e0ae74', 0, .4, k * .62), [-.6, .6].map(q => box(.06, .4, .24, '#1f5fa8', q, 0, k * .62))]), mug('#ff5a45', -.3, .75, .1), mug('#4fb6a8', .35, .75, -.1), box(.4, .12, .3, '#d8402f', .05, .75, .12, { ry: .3 }));
  room(7, {
    size: [24, 18], bg: '#efb064', sky: '#fff1d6', ground: '#c98f55', hemi: 0.6, sun: { color: '#ffd296', int: 0.66, pos: [8, 10, 5] }, rackType: 'cabinet',
    racks: range(5, i => -5.4 + i * 2).flatMap(z => row(9, -4.2, z, 1.05, 0)), per: 16,
    items: [
      [highShelf(1), -9.6, -8.4, 0, 2.9, 1], [highShelf(2), -6.6, -8.4, 0, 2.9, 1], [highShelf(3), -3.6, -8.4, 0, 2.9, 1], [highShelf(4), -0.6, -8.4, 0, 2.9, 1], [highShelf(5), 2.4, -8.4, 0, 2.9, 1],
      [forklift, 7.4, 1.6, -.55 - H / 2, 1.1, 2.9], [packTable, 11.3, -3.4, -H, 1.9, .8], [packTable, 11.3, -1, -H, 1.9, .8], [desk({ top: '#c9d2d9', leg: '#1f5fa8', acc: '#ff7a1a', n: 2, seed: 21 }), -11.45, -3, H, 1.6, .8],
      [belt, -8.4, 2.6, 0, 6.4, 1], // Förderband aus Tor 1
      [() => group(range(5, i => pallet(0, i * .14, 0, (i % 2) * .06))), -11, 7.9, 0, 1.25, 1.05], [stack(1), -9.2, 7.9, .05, 1.3, 1.1], [stack(2), -7.4, 7.9, -.04, 1.3, 1.1], [stack(3), -5.6, 7.9, .06, 1.3, 1.1],
      [jack, 1.6, 6, H + .2, .8, 1.9], [() => group(barrel('#2f7de0', -.3, 0), barrel('#ff5a45', .32, .05), barrel('#2f7de0', .02, .5)), 11, 7.9, 0, 1.25, 1.1], [stack(4), 9.2, 8, 0, 1.3, 1.1],
      [() => group(pallet(), box(1.05, .9, .85, '#bfe6ea', 0, .14, 0), [.35, .7].map(y => box(1.07, .05, .87, '#ffffff', 0, y, 0)), box(.4, .3, .01, '#ff7a1a', .2, .5, .43)), 5.2, 7.9, 0, 1.25, 1],
      [vending, -11.55, 5.1, H, 1.1, .8], [benches, -9.4, 5.3, 0, 1.7, 1.6],
      [() => cone(0, 0), 5.4, 3.6, 0, .36, .36], [() => cone(0, 0), 9.6, .6, 0, .36, .36], [() => cone(0, 0), 4.8, -7.6, 0, .36, .36], [() => cone(0, 0), 9.2, -7.6, 0, .36, .36],
      [() => group(box(1.1, 1.9, .5, '#4fb6a8', 0, 0, 0), range(3, i => [box(.34, 1.8, .02, '#63cbbd', -.36 + i * .36, .05, .25), box(.03, .16, .03, '#ffffff', -.26 + i * .36, .95, .27), box(.2, .02, .02, '#2f8d81', -.36 + i * .36, 1.6, .262)]), crate(.4, .3, .35, '#d49a5b', .2, 1.9, 0)), -11.7, -5.4, H, 1.1, .5],
    ],
    stations: [{ x: -10.6, z: -3, ry: -H, act: 'type' }, { x: 10.5, z: -3.4, ry: H, act: 'carry' }, { x: 10.5, z: -1, ry: H, act: 'inspect' }, { x: -7, z: -7.2, ry: PI, act: 'inspect' }, { x: .4, z: -7.2, ry: PI, act: 'inspect' }, { x: -6.2, z: 3.6, ry: PI, act: 'carry' }, { x: -10.6, z: 5.1, ry: -H, act: 'drink' }, { x: -3.6, z: 5.6, ry: 1, act: 'sweep' }, { x: 3.4, z: 4.8, ry: -1.2, act: 'phone' }, { x: 7, z: -6.6, ry: PI, act: 'drink' }, { x: 7.6, z: 5, ry: -2.8, act: 'inspect' }],
    cat: { x: -11, y: .72, z: 7.9 },
    make(ticks) {
      const W = 24, d = 18, z = -d / 2, x = -W / 2, h = 5, r = rng(8);
      const hook = live(cyl(.015, .015, 1.1, '#30363d', 0, 0, 0, { seg: 5 }), box(.5, .26, .4, '#ffb81f', 0, 1.05, 0), box(.2, .18, .12, '#ffb81f', 0, -.12, 0), torus(.09, .025, '#30363d', 0, -.2, 0, { arc: 4.4, rz: -1.2, seg: 10 }));
      ticks.push(t => hook.position.set(-8, 3.4, Math.sin(t * .2) * 6));
      const dove = live(ball(.11, '#8fa3b5', 0, 0, 0, { s: [.8, .85, 1.3] }), ball(.065, '#6d8296', 0, .14, .11), cyl(0, .02, .05, '#ffb81f', 0, .18, .19, { rx: H, seg: 5 }), box(.07, .02, .16, '#5d7184', 0, .08, -.19)); dove.position.set(3.4, h + .09, z);
      ticks.push(t => { dove.rotation.y = Math.sin(t * .4) * .9; dove.rotation.x = Math.max(0, Math.sin(t * 5)) * .25 * (Math.sin(t * .4) > 0 ? 1 : 0); });
      const beam = (px, pz, len, ry) => at(group(box(.3, len, .06, '#ff7a1a', 0, 0, -.11), box(.3, len, .06, '#e8640a', 0, 0, .11), box(.06, len, .2, '#d95a06', 0, 0, 0), box(.42, .06, .42, '#30363d')), px, 0, pz, ry);
      return [
        walls(W, d, h, '#1f7f8c', '#24909c', '#a98a6c', '#ff7a1a'), range(Math.round(W / .5), i => box(.2, h, .07, '#2e9ca8', x + .25 + i * .5, 0, z + .02)), range(Math.round(d / .5), i => box(.07, h, .2, '#36acb6', x + .02, 0, z + .25 + i * .5)),
        ground(W, d, 20, 15, ['#d6c2a8', '#cfb99d', '#dbc9b1'], 4), sign(4.8, 1.5, null, '#fff6e2', 'HALLE 7', 0, 0, 0, { alpha: true, f: .9 }).translateY(-.735).translateZ(4.4).rotateX(-H).translateX(-1.2), [[-11.6, z + .18], [-5.1, z + .18], [.9, z + .18], [4.6, z + .18], [9.4, z + .18]].map(([a, b]) => beam(a, b, h, 0)), [.6, 4.3, 8].map(k => beam(x + .2, k, h, H)),
        box(W, .16, .3, '#e8640a', 0, h - .3, z + .2), box(.3, .16, d, '#e8640a', x + .2, h - .3, 0), range(19, i => box(.05, .55, .05, '#ff9a4d', x + 1 + i * 1.22, h - .82, z + .24, { rz: i % 2 ? .9 : -.9 })), box(W, .08, .16, '#e8640a', 0, h - .86, z + .24),
        box(.22, .26, d + .6, '#ffb81f', -8, 4.45, .3), sign(1.1, .24, '#ffb81f', '#20262e', '2,5 t', -7.88, 4.46, 4.6, { ry: H }),
        at(rollDoor(2.6, 2.9, .3), x + .1, 0, 2.5, H), at(rollDoor(2.8, 3, .55), 7, 0, z + .08, 0), sign(.9, .5, '#ffc72e', '#20262e', 'TOR 1', x + .3, 3.42, 2.5, { ry: H }), sign(.9, .5, '#ffc72e', '#20262e', 'TOR 2', 7, 3.5, z + .4),
        // Lkw-Heck hinter Tor 2
        box(2.2, 1.25, .06, '#ffffff', 7, .3, z + .1), box(2.2, .08, .08, '#ff5a45', 7, .28, z + .12), [-.9, .9].map(k => box(.2, .12, .04, '#ff3b30', 7 + k, .45, z + .15, G)), box(.03, 1.2, .08, '#c4ced5', 7, .32, z + .11),
        // Markierungen
        group([[0, 1.05, 7.4, .1], [0, -1.5, 7.4, .1]].map(([a, b, w, q]) => box(w, .012, q, '#ffc72e', a, 0, b)), [-3.65, 3.65].map(k => box(.1, .012, 2.65, '#ffc72e', k, 0, -.22)), range(16, i => box(.09, .011, .55, '#30363d', -3.4 + i * .45, 0, .78, { ry: .6 }))).translateZ(-.9), range(5, i => box(.8, .012, .1, '#ffffff', 2.6 + i * 1.6, 0, 4.2)), [5.3, 8.7].map(k => range(5, i => box(.1, .012, .7, '#ffffff', k, 0, -7.2 + i * 1.2))),
        fans(ticks, [[x + .28, 3.6, -.8, H], [x + .28, 3.6, -2.6, H], [x + .28, 3.6, -4.4, H], [x + .28, 3.6, 6.1, H], [x + .28, 3.6, 7.3, H], [x + .28, 3.6, -6.2, H]], .5, '#ffb81f', '#f2f5f6'),
        hook, dove, pools([[7, .03, -6, 6, 8, '#ffb347', .5], [-9, .03, 3, 8, 5, '#ffb347', .4], [0, .03, 3, 13, 6, '#ffd9a0', .18], [7, 1.4, z + .5, 4, 3, '#ffc56b', .3, 'z']]),
        
      ];
    }
  });

  // ================= 8 Container-Farm Island: Polarnacht, Schnee, Nordlicht =================
  const container = (w, c, c2, label, ink = '#ffffff') => { const n = Math.round(w / .3); return group(box(w, 2.4, 2.3, c, 0, .1, 0), range(n, i => box(w / n * .5, 2.1, .06, c2, (i + .5 - n / 2) * w / n, .25, 1.16)), [0, 2.42].map(y => box(w + .06, .16, 2.38, c2, 0, y + .02, 0)), [-1, 1].map(k => box(.16, 2.5, .16, c2, k * (w / 2 - .05), .05, 1.13)), range(5, i => box(.06, 2, .22, c2, w / 2 + .01, .25, (i - 2) * .42)), box(w + .02, .14, 2.32, '#f5fbff', 0, 2.6, -.03), label && [box(w * .42, .8, .03, c, 0, 1, 1.2), sign(w * .4, .7, null, ink, label, 0, 1.05, 1.225, { alpha: true, f: .8 })]); };
  const drum = (r, w, c) => group(disc(r, .07, '#c98f4f', 0, r, w / 2), disc(r, .07, '#b67d40', 0, r, -w / 2), disc(r * .68, w * .96, c, 0, r, 0), range(4, i => torus(r * .69, .02, '#20262e', 0, r, (i - 1.5) * w * .2)), disc(r * .16, .1, '#5a646e', 0, r, w / 2), range(6, i => box(.03, r * 1.5, .02, '#a86f35', 0, r * .25, w / 2 + .04, { rz: i * PI / 6 }).translateY(0)).slice(0, 3));
  const puffinGeo = () => geo(ball(.13, '#1d2430', 0, .06, 0, { s: [.95, 1.25, .95] }), ball(.105, '#ffffff', 0, .08, .05, { s: [.85, 1.15, .85] }), ball(.095, '#1d2430', 0, .32, 0), ball(.082, '#ffffff', 0, .325, .03, { s: [1.02, .85, .85] }), cyl(.012, .055, .12, '#ff7a1a', 0, .345, .15, { rx: H, seg: 5 }), cyl(.045, .055, .025, '#ffd23c', 0, .392, .105, { rx: H, seg: 5 }), [-1, 1].map(k => [ball(.015, '#1d2430', k * .062, .425, .078), box(.03, .17, .1, '#1d2430', k * .125, .13, -.01, { rz: k * .25 }), box(.07, .025, .1, '#ff7a1a', k * .055, 0, .05)]));
  const geyser = ticks => {
    const puffs = swarm(ticks, 26, new T.IcosahedronGeometry(.3, 1), new T.MeshLambertMaterial({ color: '#f4feff', emissive: '#5d8ea6', transparent: true, opacity: .75, flatShading: true }), (i, t, d, q) => { const p = (i / 26 + t * .16) % 1, burst = .75 + .45 * Math.max(0, Math.sin(t * .6)), a = i * 2.4; d.position.set(Math.sin(a) * p * p * .9 + p * p * .5, .15 + p * 3.3 * burst, Math.cos(a) * p * p * .8 - p * .3); d.scale.setScalar(Math.sin(Math.min(1, p * 1.08) * PI) * (.5 + p * 1.5)); d.rotation.set(a, t * .3 + a, 0); });
    return group(cyl(1.15, 1.35, .14, '#c7d8df', 0, 0, 0, { seg: 11, mat: 'flat' }), cyl(.95, .95, .03, '#e9a95f', 0, .14, 0, { seg: 11 }), cyl(.82, .82, .035, '#2fd6cf', 0, .145, 0, { seg: 20 }), cyl(.45, .45, .04, '#0f97b0', 0, .15, 0, { seg: 14 }), range(12, i => ball(.14 + (i % 3) * .06, ['#8d9fab', '#a9bac4', '#75879a'][i % 3], Math.sin(i * .5236) * 1.18, 0, Math.cos(i * .5236) * 1.18, F)), puffs);
  };
  const cabin = () => group(box(2, 1.5, 1.6, '#d8402f', 0, 0, 0), range(7, i => box(.03, 1.5, .02, '#b83223', -.85 + i * .28, 0, .81)), K.shape([[-1, 0], [1, 0], [0, .8]], 1.6, '#d8402f', 0, 1.5, -.8), [-1, 1].map(k => box(1.5, .14, 1.95, '#f7fcff', k * .56, 1.85, 0, { rz: -k * .675 })), box(.5, 1.05, .05, '#ffffff', -.5, 0, .82), box(.4, .95, .06, '#24526e', -.5, 0, .83), box(.66, .56, .05, '#ffffff', .4, .55, .82), box(.54, .44, .06, '#ffcf66', .4, .61, .83, G), box(.04, .5, .08, '#ffffff', .4, .58, .84), box(.6, .04, .08, '#ffffff', .4, .8, .84), box(.24, .6, .24, '#5a646e', .55, 2, -.3), box(.3, .08, .3, '#f7fcff', .55, 2.6, -.3));
  const snowmobile = () => group(box(.44, .22, 1.3, '#20262e', 0, .08, -.1), box(.5, .26, .8, '#ff5a45', 0, .28, .35), K.shape([[0, 0], [.55, 0], [.1, .3]], .4, '#ff5a45', .2, .5, .72, { ry: H }), box(.34, .16, .75, '#30363d', 0, .3, -.35), box(.4, .2, .03, '#bfe9ff', 0, .62, .4, { rx: -.5 }), cyl(.02, .02, .6, '#30363d', 0, .35, .2, { rz: H, seg: 6 }), [-1, 1].map(k => [box(.11, .04, .9, '#ffb81f', k * .36, .01, .65), cyl(.02, .02, .3, '#5a646e', k * .32, .04, .6, { seg: 5, rz: k * .3 }), box(.1, .06, .03, '#fff6c9', k * .13, .38, .76, G)]));
  const pole = () => group(cyl(.04, .05, 1.5, '#39424c', 0, 0, 0, { seg: 7 }), box(.2, .24, .2, '#ffd166', 0, 1.5, 0, G), box(.26, .05, .26, '#39424c', 0, 1.74, 0), box(.24, .05, .24, '#f7fcff', 0, 1.79, 0), box(.24, .04, .24, '#39424c', 0, 1.47, 0));
  const fir = (s = 1, snow = 1) => group(cyl(.05 * s, .07 * s, .3 * s, '#6b4a30', 0, 0, 0, { seg: 6 }), [0, 1, 2].map(i => [cyl(0, (.5 - i * .12) * s, .55 * s, '#23705a', 0, (.22 + i * .32) * s, 0, { seg: 7, mat: 'flat' }), snow && cyl(0, (.3 - i * .07) * s, .31 * s, '#f1faff', 0, (.48 + i * .32) * s, 0, { seg: 7, mat: 'flat' })]));
  const peak = (r, h, x, z, c, ry = 0, seg = 6) => at(group(cyl(0, r, h, c, 0, -.4, 0, { seg, mat: 'flat' }), cyl(0, r * .47, h * .455, '#eef8ff', 0, -.4 + h * .555, 0, { seg, mat: 'flat', ry: .12 })), x, 0, z, ry);
  const lit8 = [[-5.6, 6.6], [5, -5.6], [-11.4, 1.2], [10.8, 4.2], [4.2, 8.8]]; // Laternen
  const tub = ticks => { // heißer Pott mit Badeente
    const steam = swarm(ticks, 9, new T.IcosahedronGeometry(.2, 1), new T.MeshLambertMaterial({ color: '#f4feff', emissive: '#5d8ea6', transparent: true, opacity: .5, flatShading: true }), (i, t, d) => { const p = (i / 9 + t * .14) % 1; d.position.set(Math.sin(i * 2.4) * .5 + p * .3, .75 + p * 1.5, Math.cos(i * 2.4) * .5); d.scale.setScalar(Math.sin(p * PI) * 1.1); });
    return group(cyl(.88, .8, .75, '#a8683a', 0, 0, 0, { seg: 18 }), [.15, .55].map(y => torus(.87, .03, '#5a646e', 0, y, 0, { rx: H })), torus(.86, .07, '#c48f58', 0, .75, 0, { rx: H }), cyl(.8, .8, .02, '#2fd6cf', 0, .7, 0, { seg: 18 }), ball(.1, '#ffd23c', .25, .7, .2, { s: [1.2, .8, 1] }), ball(.07, '#ffd23c', .33, .82, .2), box(.06, .02, .05, '#ff7a1a', .41, .87, .2), box(.5, .2, .4, '#c48f58', .3, 0, 1.0), steam);
  };
  const radome = ticks => { const b = live(ball(.09, '#ff4d5e', 0, -.09, 0, G)); ticks.push(t => b.scale.setScalar(Math.sin(t * 3) > 0 ? 1 : .35)); b.position.set(0, 2.95, 0); return group(cyl(1.1, 1.2, .7, '#2476b0', 0, 0, 0, { seg: 12 }), cyl(1.18, 1.18, .08, '#f7fcff', 0, .68, 0, { seg: 12 }), ball(1.15, '#e6f3fb', 0, .6, 0, F), box(.5, .55, .06, '#ffcf66', 0, .06, 1.17, G), b); };
  const dryRack = () => group([-1.1, 1.1].map(k => [-1, 1].map(q => box(.06, 1, .06, '#8a5a34', k, 0, q * .22, { rx: -q * .42 }))), [-.18, .18].map(q => box(2.4, .05, .05, '#a8683a', 0, .8, q)), range(9, i => [cyl(.02, .06, .32, i % 2 ? '#c9d6df' : '#9fb4c2', -.96 + i * .24, .46, i % 2 ? .18 : -.18, { seg: 5 }), box(.1, .05, .02, '#9fb4c2', -.96 + i * .24, .42, i % 2 ? .18 : -.18)]));
  room(8, {
    size: [24, 20], bg: '#122c4e', sky: '#a9d2ff', ground: '#4fa08e', hemi: 0.64, sun: { color: '#bcd6ff', int: 0.5, pos: [7, 11, 6] }, rackType: 'cabinet',
    racks: range(6, i => -5.6 + i * 1.9).flatMap(z => row(10, -5, z, 1.05, 0)), per: 16,
    items: [
      [() => container(5.6, '#d9442f', '#b93421', 'ÍSBERG 1'), -3.4, -8.6, 0, 5.7, 2.5], [() => container(3.6, '#ffb62e', '#e0951a', 'STROM', '#4a2a00'), 2.8, -8.6, 0, 3.7, 2.5], [cabin, -9.9, -8, .25, 2, 1.7],
      [geyser, -9, 4.6, 0, 2.7, 2.7], [() => drum(.62, .7, '#ff7a1a'), 7.6, -3.4, .4, 1, 1.2], [() => at(drum(.5, .6, '#2fd6cf'), 0, 0, 0), 8.8, -2.6, H, 1, .9], [() => group(drum(.42, .5, '#ffb81f').rotateX(-H).translateZ(.25).translateY(-.42)), 10.6, 8, 0, .9, .9],
      [snowmobile, 7.4, 5.8, -.9, .9, 1.8], [desk({ top: '#c98f4f', leg: '#5a646e', acc: '#ffb62e', n: 2, w: 1.5, seed: 30 }), -6.6, -2.2, H, 1.5, .8], [tub, -10, -2.6, 0, 1.9, 1.9], [radome, 9.6, -7.6, 0, 2.5, 2.5], [dryRack, 11, .6, H, 2.4, .8],
      ...lit8.map(([a, b]) => [pole, a, b, 0, .3, .3]),
      [() => group(ball(.4, '#7d90a3', 0, -.15, 0, { ...F, s: [1.3, .8, 1] }), ball(.28, '#93a6b6', .4, -.1, .2, F), ball(.3, '#f3fbff', -.05, .16, 0, { ...F, s: [1.2, .5, .9] })), -3.6, 8.2, 0, 1.4, 1],
      [() => group(box(1, .9, .7, '#4f9a86', 0, 0, 0), box(1.06, .1, .76, '#f7fcff', 0, .9, 0), range(5, i => box(.7, .05, .02, '#2f6e5e', 0, .2 + i * .1, .36)), box(.3, .26, .01, '#ffc72e', .28, .58, .36), K.shape([[0, 0], [.05, .1], [.01, .1], [.06, .2], [-.04, .08], [0, .08]], .01, '#20262e', .27, .61, .365)), 6.6, -7.6, 0, 1.1, .8],
      [() => group(range(3, i => [ball(.34 - i * .08, '#ffffff', 0, i * .42 - .02 * i, 0)]), cyl(.0, .035, .2, '#ff7a1a', 0, .92, .22, { rx: H, seg: 6 }), [-1, 1].map(k => ball(.025, '#20262e', k * .07, 1.02, .16)), cyl(.12, .12, .16, '#20262e', 0, 1.18, 0), cyl(.2, .2, .02, '#20262e', 0, 1.17, 0), torus(.19, .045, '#d9442f', 0, .87, 0, { rx: H, seg: 12 }), [-1, 1].map(k => cyl(.012, .012, .45, '#6b4a30', k * .4, .55, 0, { rz: -k * 1, seg: 5 }))), 1.6, 8, .5, .7, .7],
    ],
    stations: [{ x: -5.75, z: -2.2, ry: -H, act: 'type' }, { x: -6.9, z: 4.6, ry: -H, act: 'inspect' }, { x: 6.3, z: -3.6, ry: H, act: 'inspect' }, { x: 2.8, z: -6.8, ry: PI, act: 'inspect' }, { x: 5, z: 2.95, ry: 1, act: 'sweep' }, { x: -1.2, z: 6.4, ry: .3, act: 'phone' }, { x: -8.5, z: -1.4, ry: -2, act: 'drink' }, { x: 9.8, z: .6, ry: H, act: 'inspect' }, { x: 3.6, z: 8, ry: -1.3, act: 'sweep' }, { x: -4.6, z: -6.8, ry: PI, act: 'inspect' }, { x: 5.9, z: .4, ry: -2, act: 'carry' }],
    cat: { x: -6.75, y: .77, z: -2.7 },
    make(ticks) {
      const W = 24, d = 20, z = -d / 2, r = rng(19);
      const rib = (len, h, x, y, zz, seed, ry) => {
        const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'), q = rng(seed);
        for (let i = 0; i < 512; i++) { const v = .45 + .3 * Math.sin(i * .045 + seed) + .25 * q(), e = Math.min(1, i / 70, (511 - i) / 70), l = g.createLinearGradient(0, 128, 0, 0), f = a => Math.max(0, a * v * e).toFixed(3); l.addColorStop(0, 'rgba(60,255,170,0)'); l.addColorStop(.14, `rgba(90,255,180,${f(1.25)})`); l.addColorStop(.45, `rgba(50,220,190,${f(.8)})`); l.addColorStop(.75, `rgba(170,90,255,${f(.55)})`); l.addColorStop(1, 'rgba(255,80,200,0)'); g.fillStyle = l; g.fillRect(i, 0, 1, 128); }
        const m = new T.Mesh(new T.PlaneGeometry(len, h, 40, 1), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); m.position.set(x, y, zz); m.rotation.y = ry; m.userData.live = true; m.frustumCulled = false;
        const p = m.geometry.attributes.position; ticks.push(t => { for (let i = 0; i < p.count; i++) { const a = p.getX(i); p.setZ(i, Math.sin(a * .7 + t * .5 + seed) * .7 + Math.sin(a * 1.7 - t * .35) * .25); } p.needsUpdate = true; m.material.opacity = .8 + .2 * Math.sin(t * .7 + seed); }); return m;
      };
      const rotor = live(ball(.14, '#ffffff', 0, -.14, .05), range(3, i => { const b = K.shape([[-.05, 0], [.09, .3], [.02, 1.7], [-.02, 1.7]], .03, '#ffffff'); b.rotation.z = i * PI * 2 / 3; return b; })); let sp = 0;
      ticks.push((t, dt, q) => { sp += dt * (.7 + (q.cool || 0) * .5); rotor.rotation.z = -sp; }); rotor.position.set(6.2, 5.6, z - .5);
      const spots = [[-3.75, .5, 8.2], [-3.25, .27, 8.4], [7.2, 1.24, -3.45], [10.6, .55, 7.95], [-2.1, 2.8, -8], [-1.55, 2.8, -8.1], [-2.6, 0, 8.6], [-3.1, 0, 9.1]];
      const puf = swarm(ticks, spots.length, puffinGeo(), K.lit, (i, t, e) => { const [a, b, c] = spots[i], hop = Math.max(0, Math.sin(t * 1.1 + i * 2.1) - .8) * 5; e.position.set(a, b + Math.abs(Math.sin(t * 9)) * hop * .14, c); e.rotation.set(0, .75 + Math.sin(t * .5 + i * 1.7) * .7, 0); e.scale.setScalar(1.15); });
      const flakes = range(150, () => [r(), r(), r(), r()]);
      const snow = swarm(ticks, 150, new T.OctahedronGeometry(.032), new T.MeshBasicMaterial({ color: '#ffffff' }), (i, t, e) => { const [a, b, c, s] = flakes[i], y = 6 - ((b * 6 + t * (.35 + s * .4)) % 6); e.position.set((a - .5) * W + Math.sin(t * .6 + s * 9) * .35, y, (c - .5) * d); e.scale.setScalar(.6 + s * .9); });
      const lit = lit8;
      return [
        ground(W + .3, d + .3, 20, 16, ['#e6f3fb', '#dcedf8', '#f0f9fe', '#d3e6f4'], 7), box(W + .3, .9, d + .3, '#8fb4cf', 0, -.92, 0), box(W + .1, .5, d + .1, '#5c7690', 0, -1.4, 0), range(43, i => { const a = i < 24; return ball(.3 + r() * .3, ['#7fa3c0', '#a9cbe0', '#d6ebf7'][i % 3], a ? -11.7 + i : 11.95, -1 - r() * .3, a ? 9.95 : -9.4 + (i - 24), F); }),
        // Hinterland und Berge
        box(W + .3, .5, 3.2, '#cfe3f1', 0, -.52, z - 1.6), peak(3, 5, -9.6, z - 1.8, '#4d6a8c', .3), peak(3.4, 7, -4.6, z - 2.4, '#5b7a9d', .9, 7), peak(2.6, 5.2, .6, z - 2, '#48658a', .1), peak(3.2, 6.4, 4.4, z - 2.6, '#5b7a9d', .5), peak(2.4, 4.4, 9.6, z - 1.7, '#48658a', 1.1, 5), peak(1.7, 2.8, -11.8, -5.2, '#5b7a9d', .4, 5),
        range(8, i => ball(.5 + r() * .5, '#f3fbff', -11.9 + r() * .4, -.35, -3 + i * 1.75, { ...F, s: [.8, .7, 1.4] })),
        at(container(3.4, '#2f8fd0', '#2476b0', ''), -4.6, 2.62, -8.75, 0),
        // Holzdeck mit Kabeln
        range(2, k => [box(4.9, .03, 2.7, '#9a6b3f', .03, -.005, -2.3 + k * 4), range(9, i => box(4.8, .02, .24, i % 2 ? '#c48f58' : '#b88249', .03, .02, -3.48 + i * .295 + k * 4))]),
        tube('#20262e', [[2.6, .05, -2.7], [3.6, .05, -3.2], [6.8, .05, -3.2]], .04, {}), tube('#ff7a1a', [[2.6, .05, -2.5], [4.2, .05, -2.2], [7.1, .06, -2.9]], .035, {}), tube('#20262e', [[2.6, .05, 1.3], [3.6, .05, .8], [3.9, .05, -5.6], [3.9, .05, -7.4]], .04, {}),
        tube('#c9d6df', [[-8.3, .1, 3.4], [-8.3, .1, -5.6], [-7.2, .1, -5.6], [-7.2, .1, -8.2], [-6.1, .1, -8.2]], .08, {}), [[-8.3, 1], [-7.7, -5.6]].map(([a, b]) => [cyl(.03, .03, .25, '#5a646e', a, .12, b, { seg: 6 }), torus(.13, .03, '#ff5a45', a, .38, b, { rx: H, seg: 10 })]),
        cyl(1.15, 1.15, .012, '#8fd9ea', 8.6, .002, 7.9, { seg: 9 }), cyl(.8, .8, .014, '#b5ecf5', 8.5, .003, 7.85, { seg: 7 }),
        [[-11, 8.8, 1.3], [-9.9, 9.2, .8], [-10.9, 7.4, .9], [11.3, -9.3, 1.5], [7.4, -9.3, 1.1], [-11.4, -5.6, 1.2], [11.4, -4.4, 1]].map(([a, b, s]) => at(fir(s), a, 0, b)),
        cyl(.07, .13, 5.6, '#f2f8fb', 6.2, 0, z - .6), box(.22, .22, .5, '#ffffff', 6.2, 5.5, z - .65), rotor,
        fans(ticks, [[-5.5, 1.35, -7.38, 0], [-1.3, 1.35, -7.38, 0], [1.65, 1.35, -7.38, 0], [4.15, 1.35, -7.38, 0], [-5.6, 3.95, -7.53, 0], [-3.7, 3.95, -7.53, 0]], .38, '#f2f5f6', '#8fd9ea'),
        rib(27, 5, -.5, 6, z - 1.2, 3, 0), rib(22, 4, -12.4, 5, -1, 11, H - .15), rib(20, 4, 4, 8.4, z - 3, 23, -.1), puf, snow,
        pools([...lit.map(([a, b]) => [a, .05, b, 3.6, 3.6, '#ff9a3c', .5]), [-9.4, .05, -6.4, 4, 3, '#ff9a3c', .45], [9.6, .05, -5.8, 3.4, 2.6, '#ff9a3c', .35], [0, .05, -5.8, 20, 4, '#2dff9e', .3], [2, .05, 7, 18, 6, '#2dffb0', .22], [-6, .05, 1, 9, 9, '#8a5bff', .2], [8.6, .05, 1.4, 8, 10, '#2dff9e', .18]]),
      ];
    }
  });

  // ================= 9 Serverhalle: weißer Doppelboden, Ultramarin, eisblauer Kaltgang =================
  const crac = () => group(box(1.7, 2, .8, '#f6f8ff', 0, 0, 0), box(1.72, .14, .82, '#4b5bff', 0, 1.88, 0), box(1.72, .1, .82, '#26307a', 0, 0, 0), range(6, i => box(1.4, .035, .02, '#b9c4ea', 0, .25 + i * .09, .41)), box(.3, .18, .02, '#34e6ff', .55, 1.62, .41, G), box(.06, .06, .02, '#ff3fa4', -.65, 1.68, .41, G));
  const scanner = ticks => {
    const hand = live(box(.17, .16, .012, '#34e6ff', 0, -.12, 0, G), range(4, i => box(.032, .13 + (i % 3 ? .04 : 0), .012, '#34e6ff', -.066 + i * .044, .03, 0, G)), box(.032, .13, .012, '#34e6ff', .115, -.09, 0, { ...G, rz: -.7 })), line = live(box(.36, .014, .02, '#ff3fa4', 0, 0, 0, G));
    const tilt = group(box(.46, .54, .06, '#26307a', 0, -.27, -.04), box(.4, .48, .02, '#0b1238', 0, -.24, -.005, G), hand, line); tilt.position.set(0, 1.02, .02); tilt.rotation.x = -.7; hand.position.z = .015; line.position.z = .03;
    let p0; ticks.push(t => { p0 = p0 || line.position.clone(); const s = Math.sin(t * 2) * .2; line.position.set(p0.x, p0.y + s * .77, p0.z - s * .64); });
    return group(cyl(.1, .14, .9, '#f6f8ff'), cyl(.24, .26, .05, '#4b5bff'), tilt);
  };
  const airlock = () => group(cyl(.95, .95, .06, '#4b5bff', 0, 0, 0, { seg: 24 }), cyl(.95, .95, .14, '#f6f8ff', 0, 2.3, 0, { seg: 24 }), torus(.96, .03, '#34e6ff', 0, 2.28, 0, { rx: H, ...G }), torus(.96, .03, '#34e6ff', 0, .08, 0, { rx: H, ...G }), cyl(.9, .9, 2.24, '#bfefff', 0, .06, 0, { seg: 24, ...GL }), [-1, 1].map(k => box(.07, 2.24, .07, '#f6f8ff', k * .64, .06, .64)));
  const tools = () => group([.12, .5].map(y => box(.8, .05, .5, '#4b5bff', 0, y, 0)), [-1, 1].map(k => [-1, 1].map(q => [box(.04, .75, .04, '#dfe5ff', k * .38, .08, q * .23), ball(.05, '#26307a', k * .38, 0, q * .23)])), box(.45, .1, .3, '#ff3fa4', -.1, .55, 0), box(.12, .03, .03, '#26307a', -.1, .67, 0), [0, 1, 2].map(i => torus(.11, .025, ['#34e6ff', '#ffd23c', '#ff3fa4'][i], .2, .19 + i * .05, 0, { rx: H, seg: 12 })), box(.3, .2, .24, '#26307a', -.18, .17, 0));
  const reception = () => group(box(2.4, .9, .5, '#ffffff', 0, 0, .15), box(2.5, .06, .62, '#4b5bff', 0, .9, .15), box(2.2, .05, .02, '#34e6ff', 0, .3, .41, G), box(2.4, .7, .5, '#dfe5ff', 0, 0, -.3), [-.5, .25].map((x, i) => at(screen(.5, .32, '#34e6ff', 0, .72, 0, i + 40), x, .02, -.28, 0)));
  const lounge = () => group(at(sofa('#4b5bff', '#6f7dff', 1.9)(), 0, 0, -.9), at(sofa('#ff3fa4', '#ff6fbd', 1.4)(), -1.6, 0, .25, H), cyl(.42, .42, .05, '#ffffff', 0, .36, .35), cyl(.05, .2, .36, '#26307a', 0, 0, .35), mug('#ffd23c', -.12, .41, .4), mug('#34e6ff', .16, .41, .25));
  const spare9 = () => group(pallet(0, 0, 0, 0), range(2, i => [box(.5, 1.3, .8, '#26307a', -.29 + i * .58, .14, 0), box(.42, 1.16, .02, '#34e6ff', -.29 + i * .58, .2, .405, GL), range(6, k => box(.36, .05, .02, '#4b5bff', -.29 + i * .58, .28 + k * .18, .41))]));
  room(9, {
    size: [26, 20], bg: '#3246c8', sky: '#f3f6ff', ground: '#8f9bff', hemi: .62, sun: { color: '#ffffff', int: .48, pos: [7, 13, 7] }, rackType: 'cabinet',
    racks: range(6, i => -7 + i * 2.1).flatMap(z => row(16, -8.3, z, 1.05, 0)),
    items: [
      [crac, -12.4, -7.4, H, 1.8, .85], [crac, -12.4, -4.8, H, 1.8, .85], [crac, -12.4, -2.2, H, 1.8, .85], [crac, -12.4, .4, H, 1.8, .85],
      [airlock, 10.6, -8.2, 0, 1.95, 1.95], [scanner, 8.7, -7.4, 0, .5, .5], [reception, 9.8, 7.4, 0, 2.5, .95], [tools, -3.4, 5.6, .3, .9, .6], [tools, 8.4, -1.4, H, .9, .6],
      ...[-3.4, 0, 3.4].map((k, i) => [desk({ top: '#ffffff', leg: '#4b5bff', acc: '#ff3fa4', scr: ['#34e6ff', '#ffd23c', '#5cff9d'][i], n: 3, w: 2.2, seed: 50 + i * 7 }), k, -9.4, 0, 2.2, .8]),
      [() => group(range(3, i => [cyl(.17, .17, 1.35, '#ff4d4d', -.42 + i * .42, 0, 0), ball(.17, '#ff4d4d', -.42 + i * .42, 1.18, 0), cyl(.05, .05, .16, '#ffd23c', -.42 + i * .42, 1.5, 0, { seg: 8 })]), box(1.35, .08, .1, '#26307a', 0, .85, .16)), -12.5, 2.4, H, 1.4, .5],
      [() => group(range(4, i => [box(.8, .8, .7, '#f6f8ff', -1.28 + i * .85, 0, 0), box(.6, .1, .02, '#5cff9d', -1.28 + i * .85, .6, .36, G), range(3, k => box(.6, .04, .02, '#b9c4ea', -1.28 + i * .85, .2 + k * .1, .36))]), box(3.45, .05, .75, '#ffd23c', 0, .8, 0)), -12.4, 5.4, H, 3.45, .8],
      [() => group(pallet(0, 0, 0, 0), range(4, i => crate(1, .24, .75, i % 2 ? '#6f7dff' : '#4b5bff', 0, .14 + i * .25, 0, (i % 3) * .05))), -10.4, 8.8, 0, 1.25, 1], [() => group(pallet(0, 0, 0, 0), range(2, i => crate(1, .24, .75, i % 2 ? '#ff3fa4' : '#4b5bff', 0, .14 + i * .25, 0, i * .08))), -8.7, 9, 0, 1.25, 1],
      [spare9, 11.9, -4.4, -H, 1.25, 1], [spare9, 11.9, -2.7, -H, 1.25, 1], [lounge, 3.9, 7.6, 0, 3.8, 2.8],
      [plant({ s: 1, pot: '#4b5bff' }), 12.4, 9.4, 0, .5, .5], [plant({ s: 1.2, pot: '#4b5bff' }), 7, -9.4, 0, .5, .5], [plant({ s: 1.1, pot: '#ff3fa4' }), -5.4, -9.4, 0, .5, .5], [plant({ s: 1, pot: '#ff3fa4' }), 6.6, 8.6, 0, .5, .5],
      [() => group(box(1.02, .03, 1.02, '#1a2258', 0, 0, 0), tube('#34e6ff', [[-.5, .05, -.3], [0, .06, -.1], [.5, .05, -.25]], .035), tube('#ff3fa4', [[-.5, .05, 0], [.1, .06, .1], [.5, .05, .1]], .035), tube('#ffd23c', [[-.5, .05, .3], [.5, .05, .32]], .035), at(box(.96, .06, .96, '#ffffff', 0, 0, 0), .75, .28, 0, 0).rotateZ(1.05)), -2.5, 8.5, 0, 1.6, 1.1],
    ],
    stations: [{ x: -3.4, z: -8.55, ry: PI, act: 'type' }, { x: 0, z: -8.55, ry: PI, act: 'type' }, { x: 3.4, z: -8.55, ry: PI, act: 'type' }, { x: 8.7, z: -6.6, ry: PI, act: 'inspect' }, { x: 9.6, z: 6.5, ry: 0, act: 'type' }, { x: -11.4, z: -4.8, ry: -H, act: 'inspect' }, { x: -11.3, z: 5.4, ry: -H, act: 'inspect' }, { x: 0, z: -1.7, ry: .8, act: 'phone' }, { x: -2.6, z: 7.4, ry: 0, act: 'inspect' }, { x: -4.4, z: 4.75, ry: .8, act: 'carry' }, { x: 7.4, z: 2.4, ry: -1, act: 'sweep' }, { x: 5.2, z: 5.6, ry: -.6, act: 'drink' }],
    cat: { x: -12.4, y: .87, z: 4.6 },
    make(ticks) {
      const W = 26, d = 20, z = -d / 2, x = -W / 2, h = 4.3, o = -.8, r = rng(6);
      const cable = ['#34e6ff', '#ff3fa4', '#ffd23c', '#5cff9d', '#ffffff'];
      const bot = live(box(.5, .3, .6, '#ffffff', 0, .1, 0), box(.52, .08, .62, '#4b5bff', 0, .1, 0), cyl(.05, .07, .5, '#dfe5ff', 0, .4, -.1), box(.34, .22, .2, '#ffffff', 0, .88, -.06), box(.27, .13, .02, '#101a4d', 0, .93, .045, G), [-1, 1].map(k => box(.05, .06, .02, '#34e6ff', k * .07, .965, .055, G)), ball(.035, '#ff3fa4', 0, 1.12, -.06, G));
      ticks.push(t => { const p = (t * .045) % 1, u = p < .5 ? p * 2 : 2 - p * 2; bot.position.set(-5.6 + u * 11.2, 0, 2.5); bot.rotation.y = p < .5 ? H : -H; });
      const tiles = new T.InstancedMesh(new T.PlaneGeometry(.96, .96).rotateX(-H), new T.MeshLambertMaterial(), W * d); let n = 0; tiles.userData.live = true; tiles.receiveShadow = true;
      for (let i = 0; i < W; i++) for (let k = 0; k < d; k++) { D.position.set(x + .5 + i, 0, z + .5 + k); D.rotation.set(0, 0, 0); D.scale.set(1, 1, 1); D.updateMatrix(); tiles.setMatrixAt(n, D.matrix); const cx = D.position.x > -8.8 && D.position.x < 8, zz = Math.floor((D.position.z + 7) / 2.1), cold = cx && (zz == 0 || zz == 2 || zz == 4); tiles.setColorAt(n++, new T.Color(cold ? '#4fb8ff' : cx && zz == 5 ? '#b4ddff' : r() > .85 ? '#dbe2fb' : '#eef2ff')); }
      const gang = [-5.95, -1.75, 2.45], slots = gang.map(q => range(16, i => box(.75, .012, .06, '#d6fbff', -8.3 + i * 1.05, .002, q, G))); // Kaltgänge
      const tray = (zz, y) => [[-.24, .24].map(k => box(20.6, .09, .03, '#c7d0f2', -2.5, y, zz + k)), range(21, i => box(.05, .025, .48, '#c7d0f2', -12.6 + i * 1.02, y, zz)), range(5, i => cyl(.036, .036, 20.5, cable[i], -2.5, y - 10.2, zz - .16 + i * .08, { rz: H, seg: 6 })), range(6, i => box(.05, .3, .05, '#c7d0f2', -8.3 + i * 3.15, y - .28, zz))];
      const map = (c, w, q) => { c.fillStyle = '#0b1238'; c.fillRect(0, 0, w, q); const a = rng(3); c.fillStyle = '#3246c8'; for (const [cx, cy, rx, ry] of [[.17, .35, .1, .2], [.24, .7, .05, .2], [.5, .3, .07, .14], [.52, .62, .07, .2], [.7, .34, .15, .2], [.83, .72, .06, .1]]) for (let i = 0; i < 130; i++) { const u = a() * 6.28, v = Math.sqrt(a()); c.fillRect(Math.round((cx + Math.cos(u) * v * rx) * w / 7) * 7, Math.round((cy + Math.sin(u) * v * ry) * q / 7) * 7, 5, 5); } c.lineWidth = 3;[[.17, .35], [.5, .3], [.72, .35], [.83, .72], [.24, .7]].forEach(([u, v], i, l) => { c.strokeStyle = '#34e6ff'; const [e, f] = l[(i + 1) % 5]; c.beginPath(); c.moveTo(u * w, v * q); c.quadraticCurveTo((u + e) / 2 * w, Math.min(v, f) * q - q * .22, e * w, f * q); c.stroke(); c.fillStyle = '#ff3fa4'; c.beginPath(); c.arc(u * w, v * q, 8, 0, 7); c.fill(); }); text(c, 'NETZ STABIL', w * .1, q * .92, q * .08, '#5cff9d', { a: 'left' }); };
      return [
        // Wände
        box(W + .2, h, .2, '#eef1ff', -.1, 0, z - .1), box(.2, h, d, '#e2e7ff', x - .1, 0, 0), box(W + .3, .12, .3, '#4b5bff', -.1, h, z - .1), box(.3, .12, d + .1, '#4b5bff', x - .1, h, 0), box(W, .5, .03, '#4b5bff', 0, .75, z + .01), box(.03, .5, d, '#4b5bff', x + .01, .75, 0), box(W, .07, .04, '#ff3fa4', 0, 1.27, z + .02), box(.04, .07, d, '#ff3fa4', x + .02, 1.27, 0), box(W, .06, .06, '#8df3ff', 0, h - .12, z + .04, G), box(.06, .06, d, '#8df3ff', x + .04, h - .12, 0, G),
        range(12, i => box(.03, h, .03, '#cbd3f7', x + 1 + i * 2.1, 0, z + .01)), box(5.7, 2.4, .1, '#26307a', 0, 1.55, z + .06), panel(5.5, 2.2, map, 0, 1.65, z + .125, { px: 110 }), sign(1.2, 1.2, null, '#4b5bff', '9', 6.4, 1.9, z + .04, { alpha: true, f: .95 }), sign(3.6, .7, null, '#4b5bff', 'KALTGANG', x + .04, 2.9, 5.4, { ry: H, alpha: true, f: .8 }),
        // Doppelboden mit offener Schnittkante
        tiles, box(W, .03, d, '#aab6ea', 0, -.045, 0), box(W + .2, .2, d + .2, '#26307a', -.1, -1.05, -.1), box(W - .6, .7, d - .6, '#18205c', -.3, -.85, -.3), range(27, i => box(.1, .75, .1, '#dfe5ff', x + .05 + i * (W - .1) / 26, -.85, d / 2 - .06)), range(21, i => box(.1, .75, .1, '#dfe5ff', W / 2 - .06, -.85, z + .1 + i * (d - .2) / 20)),
        range(5, i => [box(W - .1, .06, .06, cable[i], 0, -.8 + i * .1, d / 2 - .22, i < 2 ? G : {}), box(.06, .06, d - .1, cable[(i + 2) % 5], W / 2 - .22, -.8 + i * .1, 0, i < 2 ? G : {})]), box(W, .05, .03, '#34e6ff', 0, -.1, d / 2 + .02, G), box(.03, .05, d, '#34e6ff', W / 2 + .02, -.1, 0, G),
        slots, [4.35, 5.05].map(q => box(16.8, .014, .06, '#1fd0ff', -.4, .002, q, G)),
        [[0, 5.3, 17.6, .1], [8.4, -1.1, .1, 12.9], [0, -7.75, 17.6, .1]].map(([a, b, w, q]) => box(w, .008, q, '#4b5bff', a, 0, b)), [-5.6, 4].map(k => K.shape([[0, 0], [-.35, .2], [-.35, -.2]], .008, '#4b5bff', k, .002, 5.6, { rx: -H })),
        // Kaltgänge: Glastüren links
        gang.map(q => [box(.06, 2.2, 1.15, '#a8f0ff', -8.95, 0, q, GL), [-.58, .58].map(k => box(.09, 2.3, .09, '#4b5bff', -8.95, 0, q + k)), box(.1, .1, 1.25, '#4b5bff', -8.95, 2.25, q)]),
        range(3, i => tray(-7.2 + i * 4.2, 2.55)), tube('#4b5bff', [[-12.7, 2.6, -8.6], [-12.7, 2.6, 1.6]], .11, {}), tube('#34e6ff', [[-12.5, 2.35, -8.6], [-12.5, 2.35, 1.6]], .06),
        fans(ticks, [[-11.94, 1.2, -7.8, H], [-11.94, 1.2, -6.95, H], [-11.94, 1.2, -5.2, H], [-11.94, 1.2, -4.35, H], [-11.94, 1.2, -2.6, H], [-11.94, 1.2, -1.75, H]], .33, '#4b5bff', '#34e6ff'),
        [-6.4, 8.2].map(k => [box(.14, .5, .1, '#ffffff', k, 2.7, z + .06), box(.1, .3, .02, '#ff4d4d', k, 2.8, z + .12, G)]), bot,
        pools([[-.4, .02, -4, 19, 7, '#1f8dff', .5], [-.4, .02, 2.4, 19, 5, '#1f8dff', .4], [10.6, .08, -7.8, 3.6, 3.6, '#28d6ff', .4], [0, 2.6, z + .2, 9, 5, '#5b7bff', .3, 'z'], [-11.4, .02, -3.5, 3.4, 11, '#1f8dff', .3], [3.8, .02, 7.8, 6, 4, '#ff7ac4', .12]]),
      ];
    }
  });

  // ================= 10 Alpenbunker, ENDZIEL: helle Riesenhalle im Fels, Tresortor, Platz für die Fusion =================
  const vault = ry => ticks => {
    const wheel = live(torus(.42, .055, '#ffc72e', 0, 0, .1), range(3, i => box(.07, .84, .06, '#ffc72e', 0, -.42, .1, { rz: i * PI / 3 })), disc(.13, .2, '#e9eef0', 0, 0, .1)); wheel.position.set(0, 1.85, .62); ticks.push(t => { wheel.rotation.set(0, ry, 0); wheel.rotateZ(Math.sin(t * .35) * 2.2); });
    return group(disc(2.05, .3, '#5d6670', 0, 1.85, .05, { seg: 32 }), range(20, i => { const a = i * PI / 10; return box(.61, .2, .04, i % 2 ? '#20262e' : '#ffc72e', Math.sin(a) * 1.9, 1.75 + Math.cos(a) * 1.9, .21, { rz: -a }); }), disc(1.66, .36, '#c5ced4', 0, 1.85, .2, { seg: 32 }), disc(1.38, .1, '#9fabb4', 0, 1.85, .42, { seg: 32 }), disc(1.05, .12, '#d9e0e4', 0, 1.85, .46, { seg: 28 }), range(12, i => { const a = i * PI / 6; return disc(.09, .12, '#6b7680', Math.sin(a) * 1.52, 1.85 + Math.cos(a) * 1.52, .4, { seg: 8 }); }), range(4, i => { const a = i * H + H / 2; return box(.18, .7, .1, '#ff5a45', Math.sin(a) * .78, 1.5 + Math.cos(a) * .78, .5, { rz: -a }); }), [-.7, .7].map(y => box(.4, .34, .36, '#5d6670', -1.75, 1.7 + y, .3)), wheel, box(2.6, .06, .9, '#5d6670', 0, 0, .55), stripes(12, 2.6, .012, .3, '#20262e', '#ffc72e', 0, .055, .8));
  };
  const spring = ticks => {
    const water = swarm(ticks, 26, new T.IcosahedronGeometry(.11, 0), new T.MeshLambertMaterial({ color: '#d9fbff', emissive: '#2a7f96', flatShading: true }), (i, t, d) => { const p = (i / 26 + t * .55) % 1, a = i * 1.7; if (p < .75) { const q = p / .75; d.position.set(Math.sin(a) * .28, 1.95 - q * q * 1.65, -.75 + q * .55); d.scale.set(.9, 1.7, .9); } else { const q = (p - .75) * 4; d.position.set(Math.sin(a) * (.3 + q * .5), .32 + Math.sin(q * PI) * .16, -.15 + Math.cos(a) * q * .45); d.scale.setScalar(1 - q); } });
    const ring = live(torus(.3, .018, '#eafeff', 0, 0, 0, { rx: H, ...G })); ring.position.set(0, .33, -.05); ticks.push(t => { const s = .5 + (t * .7 % 1) * 1.8; ring.scale.set(s, 1, s); });
    return group(cyl(1, 1.12, .3, '#7c6f66', 0, 0, 0, { seg: 10, mat: 'flat' }), cyl(.9, .9, .03, '#37c4d6', 0, .295, 0, { seg: 18 }), cyl(.5, .5, .034, '#7be6ee', 0, .295, -.1, { seg: 14 }), range(11, i => i != 5 && ball(.17 + (i % 3) * .06, ['#9a8a7c', '#84766b', '#ad9c8b'][i % 3], Math.sin(i * .571) * 1.02, .12, Math.cos(i * .571) * 1.02, F)), [-1, 1].map(k => ball(.34, '#84766b', k * .5, 1.7, -.95, F)), ball(.4, '#9a8a7c', 0, 2.02, -1.05, F), box(.62, 1.75, .1, '#5fd4e2', 0, .28, -.72, { rx: -.16 }), [[-.75, .55], [.8, .4]].map(([a, b]) => leafs(6, .3, .05, ['#4fae5b', '#79cc6d'], .36, .4, a).map(l => (l.position.x = a, l.position.z = b, l))), water, ring);
  };
  const consoleDesk = () => group(K.shape([[0, 0], [.75, 0], [.75, .7], [.25, 1], [0, 1]], 2.6, '#e8e2cf', 1.3, 0, -.38, { ry: -H }), group(range(4, i => box(.5, .3, .02, i % 2 ? '#ffb347' : '#59e8a0', -.9 + i * .6, 0, 0, G)), range(12, i => box(.07, .05, .04, ['#ff5a45', '#ffc72e', '#59e8a0'][i % 3], -1.08 + i * .196, -.09, .01, G))).translateY(.8).translateZ(.262).rotateX(-1.03), box(2.5, .12, .02, '#3f7f5b', 0, .5, .38), stripes(14, 2.6, .1, .02, '#20262e', '#ffc72e', 0, .02, .38), cyl(.02, .02, .25, '#30363d', -1.1, 1, -.25, { seg: 5 }), ball(.05, '#ff5a45', -1.1, 1.23, -.25, G));
  const fondue = () => group(cyl(.65, .65, .06, '#b5713c', 0, .62, 0, { seg: 18 }), cyl(.09, .13, .62, '#8a5230', 0, 0, 0), cyl(.68, .68, .015, '#ffffff', 0, .67, 0, { seg: 18 }), cyl(.5, .5, .02, '#d8402f', 0, .672, 0, { seg: 18 }), cyl(.2, .15, .15, '#d8402f', 0, .78, 0), cyl(.18, .18, .01, '#ffd75e', 0, .925, 0), cyl(.05, .06, .07, '#30363d', 0, .69, 0), range(3, i => cyl(.009, .009, .42, '#30363d', Math.sin(i * 2.1) * .2, .86, Math.cos(i * 2.1) * .2, { seg: 4, rz: -Math.sin(i * 2.1) * .7, rx: Math.cos(i * 2.1) * .7 })), range(4, i => box(.08, .07, .08, '#e9b26b', -.38 + (i % 2) * .1, .69, .22 + Math.floor(i / 2) * .1)), [-.95, .95].map(x => group(cyl(.24, .24, .07, '#b5713c', x, .4, .1), range(3, i => cyl(.025, .025, .4, '#8a5230', x + Math.sin(i * 2.1) * .15, 0, .1 + Math.cos(i * 2.1) * .15, { seg: 5 })))));
  const cheese = () => group([-.75, .75].map(x => box(.08, 1.7, .5, '#8a5230', x, 0, 0)), [.1, .62, 1.14, 1.62].map(y => box(1.5, .05, .5, '#b5713c', 0, y, 0)), [.15, .67, 1.19].map((y, k) => range(3, i => [cyl(.2, .2, .15, ['#ffcf4a', '#f2b63a', '#ffe08a'][(i + k) % 3], -.46 + i * .46, y, .02, { seg: 16 }), (i + k) % 2 == 0 && cyl(.2, .2, .14, '#f2b63a', -.46 + i * .46, y + .16, .02, { seg: 16 })])));
  const minecart = () => group([-1, 1].map(k => [-1, 1].map(q => disc(.13, .07, '#30363d', k * .3, .17, q * .33, { seg: 12 }))), box(.95, .5, .6, '#8a5230', 0, .22, 0), [0, .44].map(y => box(1, .07, .64, '#5d6670', 0, .22 + y, 0)), range(3, i => box(.05, .5, .64, '#5d6670', -.4 + i * .4, .22, 0)), range(16, i => cyl(.11, .11, .035, i % 4 ? '#ffc72e' : '#ffe27a', Math.sin(i * 2.4) * .3, .68 + (i % 4) * .04, Math.cos(i * 2.4) * .17, { rx: (i % 3) * .4, rz: (i % 2) * .5, seg: 10 })));
  const cow = () => group(box(.7, .36, .34, '#ffffff', 0, .28, 0), box(.24, .2, .35, '#7a4a30', -.12, .42, 0), box(.2, .16, .35, '#7a4a30', .24, .3, 0), [-1, 1].map(k => [-1, 1].map(q => box(.09, .3, .09, '#ffffff', k * .27, 0, q * .11))), box(.26, .24, .24, '#ffffff', .46, .46, 0), box(.1, .13, .26, '#ffb3a7', .6, .44, 0), [-1, 1].map(q => [cyl(.0, .025, .1, '#e9dfc4', .42, .7, q * .1, { seg: 5 }), box(.06, .06, .14, '#7a4a30', .4, .6, q * .17), ball(.018, '#20262e', .55, .6, q * .122)]), ball(.05, '#ffc72e', .4, .32, 0));

  // ---------- Fusionskraftwerk: Bauplatz (info.fusion 0) und Torus-Reaktor (1), Umschalten ohne Neubau ----------
  const FUS = { x: 9.6, z: -3.6 }, ROWS = range(8, i => -7.4 + i * 2), RX = -14.7, NX = 18, RM = RX + (NX - 1) * .525, RL = NX * 1.05, TRASSE = ROWS.filter((z, i) => i % 2 == 0); // Reaktormitte, Rackreihen, erstes Rack, Racks je Reihe, Mitte und Länge der Reihen, Reihen mit Kabeltrasse
  const TY = 2.05, TR = 1.75; // Höhe und Radius des Plasmarings
  let fusSeen = null; // zuletzt gesehener Zustand: der Aufstart läuft auch, wenn das Kraftwerk von der Karte aus gebaut wurde
  const c01 = v => Math.min(1, Math.max(0, v)), soft = v => (v = c01(v), v * v * (3 - 2 * v)), pop = v => { v = c01(v); return v <= 0 ? .0001 : 1 + 2.2 * (v - 1) ** 3 + 1.2 * (v - 1) ** 2; };
  const calm = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const add = (o = {}) => new T.MeshBasicMaterial({ transparent: true, blending: T.AdditiveBlending, depthWrite: false, ...o });

  function plasma() {
    const u = { t: { value: 0 }, p: { value: 0 } };
    const vert = 'uniform float p,t;varying vec2 q;varying vec3 n,v;void main(){q=uv;float w=sin(uv.x*31.416-t*5.)*sin(uv.y*12.566+t*3.)*.035;vec3 s=position+normal*(w-(1.-p)*R);vec4 m=modelViewMatrix*vec4(s,1.);n=normalMatrix*normal;v=-m.xyz;gl_Position=projectionMatrix*m;}';
    const frag = 'uniform float p,t;varying vec2 q;varying vec3 n,v;void main(){float f=abs(dot(normalize(n),normalize(v)));float a=q.x*6.28318,b=q.y*6.28318;';
    const mk = (r, body, o, sa = 14, sb = 60) => { const m = new T.Mesh(new T.TorusGeometry(TR, r, sa, sb), new T.ShaderMaterial({ uniforms: u, vertexShader: vert.replace('R)', r.toFixed(2) + ')'), fragmentShader: frag + body + '}', ...o })); m.rotation.x = H; m.position.y = TY; return m; };
    const core = mk(.5, 'float w=1.4*sin(b*2.+t*2.3)+.8*sin(a*3.-t*2.);float x=.5+.5*sin(a*6.+b*2.-t*9.+w),y=.5+.5*sin(a*13.-b*3.-t*15.-w);vec3 c=mix(vec3(.48,.12,1.),vec3(.1,.78,1.),x);c=mix(c,vec3(1.,.42,.86),y*(1.-x)*.75);c+=vec3(.95)*pow(x*y,3.)+vec3(.75,.85,.9)*pow(f,5.)*.55;gl_FragColor=vec4(c*(.35+.65*p),1.);', {});
    const halo = mk(.86, 'float g=pow(f,2.4)*p*(.5+.1*sin(t*7.+a*4.));gl_FragColor=vec4(vec3(.4,.5,1.)*g,1.);', { transparent: true, blending: T.AdditiveBlending, depthWrite: false }, 10, 40);
    halo.renderOrder = 3; return { u, core, halo };
  }

  // Energieleitung vom Reaktor über die Trasse zu jeder Reihe
  const lineY = 3.05, busX = 4.6, paths = TRASSE.map(z => [[FUS.x - 1.9, lineY, FUS.z], [busX, lineY, FUS.z], [busX, lineY, z], [RX - .5, lineY, z]]);
  const along = (pts, s, d) => { for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[2] - a[2]); if (s <= l && l) { d.position.set(a[0] + (b[0] - a[0]) * s / l, a[1], a[2] + (b[2] - a[2]) * s / l); d.rotation.y = Math.abs(b[0] - a[0]) > .01 ? 0 : H; return true; } s -= l; } return false; };
  const lenOf = pts => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[2] - pts[i][2]), 0);

  function fusion(ticks) {
    const root = new T.Group(); root.userData.live = true; root.position.set(FUS.x, 0, FUS.z);
    // --- Bauplatz ---
    const site = live(torus(TR + .5, .035, '#ffffff', 0, .135, 0, { rx: H, seg: 40, ...G }), torus(TR - .5, .035, '#ffffff', 0, .135, 0, { rx: H, seg: 32, ...G }), range(12, i => { const a = i * PI / 6; return box(.05, .01, 1.1, '#7fe3ff', Math.sin(a) * TR, .125, Math.cos(a) * TR, { ry: a, ...G }); }),
      range(12, i => { const a = i * PI / 6 + .26; return [cyl(.03, .03, .5, '#b5713c', Math.sin(a) * 2.75, .1, Math.cos(a) * 2.75, { seg: 5 }), cyl(.07, .07, .05, '#8c96a0', Math.sin(a) * 2.75, .14, Math.cos(a) * 2.75, { seg: 6 })]; }),
      cyl(.62, .7, .3, '#aab2bd', 0, .1, 0, { seg: 16 }), range(8, i => cyl(.025, .025, .75, '#b5713c', Math.sin(i * PI / 4) * .45, .3, Math.cos(i * PI / 4) * .45, { seg: 5 })),
      at(group(pallet(), crate(1, .7, .8, '#4b5bff', 0, .14, 0), crate(.6, .4, .6, '#ff8a3c', -.1, .84, 0, .3)), 2.3, .1, -2.1, .4), at(group(pallet(), range(3, i => torus(.42, .1, '#ff9a4a', 0, .26 + i * .2, 0, { rx: H }))), -2.35, .1, 2.2, .5), cone(-2.7, -2.7), cone(2.75, .4), cone(.4, 2.85),
      [[-2.95, 2.95, 2.95, 2.95], [2.95, 2.95, 2.95, -2.95]].map(([a, b, c, d]) => [tube('#ffc72e', [[a, .85, b], [c, .85, d]], .035, {}), tube('#ff5a45', [[a, .6, b], [c, .6, d]], .035, {}), range(4, i => cyl(.035, .05, .92, '#ffffff', a + (c - a) * i / 3, 0, b + (d - b) * i / 3, { seg: 6 }))]));
    const board = panel(2.5, 1.2, (c, w, h) => { c.fillStyle = '#ffc72e'; c.fillRect(0, 0, w, h); c.fillStyle = '#17224d'; c.fillRect(10, 10, w - 20, h - 20); text(c, 'BAUPLATZ', w / 2, h * .25, h * .2, '#ffc72e'); text(c, 'FUSIONSKRAFTWERK', w / 2, h * .53, h * .155, '#ffffff'); text(c, 'Hier geht bald die Sonne auf', w / 2, h * .79, h * .1, '#7fe3ff'); }, 0, 1.05, .05);
    const sig = group(board, live([-.95, .95].map(k => box(.09, 2.2, .07, '#dfe5ff', k, 0, 0)), box(2.6, 1.3, .06, '#ffc72e', 0, 1, 0))); sig.position.set(-.3, .1, -2.35); sig.rotation.y = .35; site.add(sig); root.add(site);

    // --- Reaktor ---
    const re = new T.Group(); root.add(re);
    const base = live(cyl(2.85, 3.05, .3, '#eef1ff', 0, .1, 0, { seg: 40 }), torus(2.86, .05, '#34e6ff', 0, .4, 0, { rx: H, seg: 36, ...G }), cyl(2.45, 2.55, .2, '#26307a', 0, .4, 0, { seg: 36 }), torus(2.3, .035, '#ff5fd0', 0, .62, 0, { rx: H, seg: 40, ...G }),
      range(6, i => { const a = i * PI / 3 + .26; return at(group(box(.55, .5, .4, '#f6f8ff', 0, .4, 0), box(.4, .08, .02, '#5cff9d', 0, .7, .21, G), box(.57, .08, .42, '#4b5bff', 0, .88, 0)), Math.sin(a) * 2.62, 0, Math.cos(a) * 2.62, a); }));
    const cage = live([TY - .82, TY + .82].map(y => torus(2.35, .09, '#4b5bff', 0, y, 0, { rx: H, seg: 36 })), torus(1.15, .1, '#ff9a4a', 0, TY + 1.02, 0, { rx: H, seg: 32 }));
    const column = live(cyl(.44, .5, 3.6, '#dfe5ff', 0, .5, 0, { seg: 20 }), range(9, i => torus(.47, .07, i % 2 ? '#ff9a4a' : '#e67a2c', 0, .8 + i * .34, 0, { rx: H, seg: 12 })), cyl(.72, .5, .3, '#4b5bff', 0, 3.75, 0, { seg: 20 }), cyl(.5, .72, .18, '#f6f8ff', 0, 4.05, 0, { seg: 20 }), range(6, i => { const a = i * PI / 3; return box(.12, .1, .95, '#aab6ea', Math.sin(a) * .85, 3.35, Math.cos(a) * .85, { ry: a, rx: .3 }); }));
    const ring4 = (R, t, w) => range(14, i => { const a = i * PI / 7; return box(R * .47, t, w, '#f6f8ff', Math.cos(a) * R, Math.sin(a) * R - t / 2, 0, { rz: a + H }); });
    const N = 12, coilG = geo(torus(.95, .13, '#ff9a4a', 0, 0, 0, { seg: 18 }), ring4(1.06, .1, .3), box(.34, .5, .5, '#4b5bff', .1, -1.5, 0), box(.36, .26, .5, '#4b5bff', 0, .86, 0));
    let clock = 0, on = null; const S = {}; // S: Fortschritt der einzelnen Bauteile
    const coils = swarm(ticks, N, coilG, K.lit, (i, t, d) => { const a = (i + .5) / N * PI * 2, k = S.coil ? S.coil(i) : 0; d.rotation.y = -a; d.position.set(Math.cos(a) * TR, TY - (1 - c01(k)) * 1.5, Math.sin(a) * TR); d.scale.setScalar(Math.max(.0001, k)); }); coils.castShadow = coils.receiveShadow = true;
    const pl = plasma();
    const ringUp = swarm(ticks, 6, new T.TorusGeometry(.62, .035, 4, 20).rotateX(H), add({ color: '#7fe9ff' }), (i, t, d) => { const p = (i / 6 + t * .35) % 1; d.position.y = .7 + p * 3.4; d.scale.setScalar(Math.max(.0001, (S.col || 0) * Math.sin(p * PI))); });
    const sparks = swarm(ticks, 44, new T.OctahedronGeometry(.045), add({ color: '#d6f4ff' }), (i, t, d) => { const a = -t * (1.6 + (i % 5) * .22) + i * 2.399, b = t * 3.1 + i * 1.3, r = .66 + (i % 3) * .07, R = TR + Math.cos(b) * r; d.position.set(Math.cos(a) * R, TY + Math.sin(b) * r, Math.sin(a) * R); d.rotation.y = -a; d.scale.set(1, 1, 3.4).multiplyScalar(Math.max(.0001, S.ign || 0)); });
    const wave = new T.Mesh(new T.RingGeometry(.82, 1, 56).rotateX(-H), add({ color: '#8fe8ff' })), flash = new T.Mesh(new T.SphereGeometry(1, 20, 14), add({ color: '#cfe9ff' })); wave.position.y = .2; flash.position.y = TY; wave.renderOrder = flash.renderOrder = 4;
    const glow = pools([[0, .16, 0, 15, 15, '#2f6bff', .6], [0, .17, 0, 9, 9, '#a04bff', .45]]); // Lichtschein auf dem Boden
    // Kranz aus Lichtbögen, der über dem Reaktor schwebt
    const crown = swarm(ticks, 3, new T.TorusGeometry(1, .035, 4, 28, 4.4), add({ color: '#ffb0ec' }), (i, t, d) => { d.position.y = 4.5 + i * .16 + Math.sin(t * 1.4 + i) * .05; d.rotation.set(H, 0, t * (i % 2 ? -1.1 : .8) + i * 2); d.scale.setScalar(Math.max(.0001, (S.ign || 0) * (.95 - i * .24))); });
    const lamp = new T.PointLight('#8fb4ff', 0, 13, 1.5); lamp.position.set(0, 3.2, 1.2);
    re.add(base, cage, column, coils, pl.core, pl.halo, ringUp, sparks, wave, flash, glow, crown); root.add(lamp);

    // --- Bedienpult (bleibt immer stehen) ---
    const pult = live(K.shape([[0, 0], [.6, 0], [.6, .75], [.12, 1.02], [0, 1.02]], 1.5, '#f6f8ff', .75, .1, -.3, { ry: -H }), box(1.52, .1, .62, '#4b5bff', 0, .1, 0), box(1.52, .07, .02, '#ffc72e', 0, .72, .31)); pult.position.set(2.55, 0, 2.75); root.add(pult);
    const face = panel(1.36, .46, () => { }, 0, 0, 0), big = panel(6.6, 2.9, () => { }, -4.6, 2.05, -13.69, { px: 100 });
    face.position.set(0, 1.012, .072); face.rotation.x = -1.06; pult.add(face);
    let shown = '';
    const draw = k => { // 0 Bauplatz, 1 fährt hoch, 2 läuft
      if (shown === k) return; shown = k; const col = ['#ffc72e', '#ff7ad9', '#5cff9d'][k];
      let c = face.userData.canvas, g = c.getContext('2d'), w = c.width, h = c.height; g.fillStyle = '#0b1238'; g.fillRect(0, 0, w, h); text(g, ['KEIN REAKTOR', 'ZÜNDUNG', 'STABIL'][k], w * .5, h * .3, h * .3, col); range(9, i => { g.fillStyle = i < [1, 5, 9][k] ? col : '#26307a'; g.fillRect(w * (.07 + i * .098), h * .58, w * .07, h * .26); }); face.userData.tex.needsUpdate = true;
      c = big.userData.canvas; g = c.getContext('2d'); w = c.width; h = c.height; g.fillStyle = '#0b1238'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1b2a6b'; g.lineWidth = 2; for (let i = 1; i < 16; i++) { g.strokeRect(-9, h * i / 7, w + 20, 0); g.strokeRect(w * i / 16, -9, 0, h + 20); }
      g.fillStyle = '#2b3f9c'; g.beginPath(); [[0, 1], [0, .74], [.12, .56], [.2, .64], [.34, .3], [.42, .44], [.5, .36], [.62, .62], [.72, .54], [.86, .78], [1, .7], [1, 1]].forEach(([a, b]) => g.lineTo(a * w * .62, b * h)); g.fill(); g.fillStyle = '#dff4ff'; g.beginPath(); [[.34, .3], [.3, .4], [.335, .38], [.36, .42], [.39, .385]].forEach(([a, b]) => g.lineTo(a * w * .62, b * h)); g.fill();
      for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) { g.fillStyle = k ? '#34e6ff' : '#5b7bff'; g.fillRect(w * (.17 + j * .026), h * (.7 + i * .06), w * .02, h * .035); }
      text(g, 'ALPENBUNKER', w * .31, h * .13, h * .12, '#ffffff'); const X = w * .81, Y = h * .4, R = h * .22; g.lineWidth = h * .07; g.strokeStyle = '#26307a'; g.beginPath(); g.arc(X, Y, R, 0, 7); g.stroke(); g.strokeStyle = col; g.setLineDash(k ? [] : [h * .06, h * .05]); g.beginPath(); g.arc(X, Y, R, -H, -H + [6.2, 3.8, 6.3][k]); g.stroke(); g.setLineDash([]);
      text(g, 'FUSION', X, h * .77, h * .1, '#ffffff'); text(g, ['fehlt noch', 'zündet gerade', 'ENERGIE UNENDLICH'][k], X, h * .9, h * .08, col); big.userData.tex.needsUpdate = true;
    };
    draw(0);

    // --- Leitungen ---
    const wire = (c, dz) => [tube(c, [[FUS.x - 1.6, 3.3, FUS.z + dz], [FUS.x - 2.6, lineY, FUS.z + dz], [busX + dz, lineY, FUS.z + dz]], .06), tube(c, [[busX + dz, lineY, ROWS[0]], [busX + dz, lineY, TRASSE[3]]], .06), TRASSE.map(z => tube(c, [[busX, lineY, z + dz], [RX - .5, lineY, z + dz]], .06))];
    const wm = new T.MeshBasicMaterial({ vertexColors: true }), wires = new T.Mesh(geo(wire('#34d6ff', -.12), wire('#ff62d2', .12)), wm); wires.userData.live = true; wm.color.setScalar(.25);
    const drops = new T.Mesh(geo(TRASSE.map(z => range(NX, i => cyl(.03, .03, .8, '#34d6ff', RX + i * 1.05, 2.22, z, { seg: 6, ...G })))), wm); drops.userData.live = true;
    const M = 64, lens = paths.map(lenOf), pulses = swarm(ticks, M, new T.SphereGeometry(.07, 8, 6), add({ color: '#9fd8e6' }), (i, t, d) => { const k = i % 4, n = M / 4, L = lens[k], s = ((i >> 2) / n * L + t * 4.2) % L, reach = S.line === undefined ? 0 : S.line * L; const ok = s <= reach && along(paths[k], s, d); d.position.z += d.rotation.y ? 0 : (i & 4 ? .12 : -.12); d.scale.set(3.4, 1, 1).multiplyScalar(ok ? 1 : .0001); });

    ticks.unshift((t, dt, q) => { // läuft vor den Schwärmen
      const f = q.fusion ? 1 : 0;
      if (q.fusion !== undefined || on === null) { if (on !== f) { const start = f && (on === 0 || fusSeen === 0) && !calm(); clock = f ? (start ? 0 : 99) : -1; on = f; if (q.fusion !== undefined) fusSeen = f; } }
      if (f && FUS.ignite) { on = fusSeen = 1; clock = calm() ? 99 : 0; FUS.ignite = false; } // von außen: ROOMS[10].fusion.ignite = true spielt den Aufstart (erneut) ab
      if (on) clock += dt;
      const c = clock, ign = soft((c - 4.2) / 1.3), run = on && ign > 0;
      S.coil = i => on ? pop((c - 1.1 - i * .15) / .7) : 0; S.col = on ? soft((c - 3) / 1) : 0; S.ign = on ? ign : 0; S.line = on ? soft((c - 5) / 2.2) : 0;
      const away = on ? 1 - soft(c / .7) : 1; site.visible = away > .01; site.scale.set(away, away, away); re.visible = !!on;
      base.scale.setScalar(pop((c - .4) / .8)); cage.scale.setScalar(pop((c - 2.9) / .7)); column.scale.set(1, pop((c - .8) / 1.1), 1);
      pl.u.t.value = t % 628.318; pl.u.p.value = S.ign * (1 + .03 * Math.sin(t * 9)); pl.core.visible = pl.halo.visible = run;
      const b = c01((c - 4.3) / 1.5); wave.visible = on && b > 0 && b < 1; wave.scale.setScalar(1 + b * 13); wave.material.opacity = (1 - b) * .9; const e = c01((c - 4.1) / .8); flash.visible = on && e > 0 && e < 1; flash.scale.setScalar(.3 + e * 4.5); flash.material.opacity = Math.sin(e * PI) * .7;
      const beat = .92 + .08 * Math.sin(t * 3.1); glow.material.opacity = S.ign * beat; glow.visible = run; lamp.intensity = S.ign * beat * .9 + (flash.visible ? flash.material.opacity * 2 : 0); wm.color.setScalar(.25 + .75 * S.line * beat);
      draw(!on ? 0 : c < 5.6 ? 1 : 2);
    });
    return [root, big, wires, drops, pulses];
  }

  // Druckkugeln mit Deuterium und Tritium
  const fuel = () => group([['#34e6ff', 'D'], ['#ff62d2', 'T']].map(([c, s], i) => group(range(4, k => box(.1, .9, .1, '#4b5bff', Math.sin(k * H + .78) * .75, 0, Math.cos(k * H + .78) * .75)), ball(1, '#f6f8ff', 0, .45, 0), torus(1.01, .06, c, 0, 1.45, 0, { rx: H, seg: 28, ...G }), cyl(.16, .2, .25, '#4b5bff', 0, 2.4, 0), sign(.7, .7, null, '#26307a', s, 0, 1.52, 1.02, { alpha: true, f: .9 })).translateX(-1.25 + i * 2.5)), tube('#aab6ea', [[-1.25, 2.6, 0], [1.25, 2.6, 0]], .07, {}));
  const buggy = () => group(box(1.1, .3, 2, '#4b5bff', 0, .22, 0), box(1.12, .1, 2.02, '#34e6ff', 0, .3, 0, { mat: 'glow' }), box(1, .34, .5, '#ffffff', 0, .5, .72), box(.9, .14, .45, '#ff8a3c', 0, .52, .02), box(.9, .42, .12, '#ff8a3c', 0, .56, -.25), box(1, .1, .85, '#26307a', 0, .52, -.62), crate(.6, .35, .5, '#d49a5b', 0, .62, -.65, .2), torus(.14, .025, '#20262e', -.2, .92, .38, { rx: -.8, seg: 12 }), [-1, 1].map(k => [box(.16, .1, .03, '#fff6c9', k * .32, .62, .98, G), [-1, 1].map(q => cyl(.24, .24, .18, '#20262e', k * .5, .15, q * .62, { rz: H, seg: 14 }))]));
  const battery = () => group(range(4, i => [box(.95, 1.7, .8, '#f6f8ff', -1.5 + i, 0, 0), box(.7, .9, .02, '#26307a', -1.5 + i, .55, .41), range(4, k => box(.5, .13, .02, '#5cff9d', -1.5 + i, .62 + k * .2, .425, G))]), box(4, .14, .84, '#4b5bff', 0, 1.68, 0), box(4, .1, .84, '#26307a', 0, 0, 0));

  room(10, {
    size: [36, 28], bg: '#5b9bdc', sky: '#f4f8ff', ground: '#8ea0dd', hemi: .62, sun: { color: '#fff6ea', int: .46, pos: [8, 14, 8] }, rackType: 'cabinet', fusion: FUS,
    racks: ROWS.flatMap(z => row(NX, RX, z, 1.05, 0)),
    items: [
      [null, FUS.x, FUS.z, 0, 7, 7],
      [ticks => { const g = vault(H)(ticks); g.scale.setScalar(1.35); return group(g); }, -17.9, -1.6, H, 4.9, 2.4],
      // Kommandostand
      [desk({ top: '#ffffff', leg: '#4b5bff', acc: '#ff8a3c', scr: '#34e6ff', n: 3, w: 2.3, seed: 61 }), -7.6, -12.4, .22, 2.3, .8], [desk({ top: '#ffffff', leg: '#4b5bff', acc: '#ff8a3c', scr: '#5cff9d', n: 3, w: 2.3, seed: 68 }), -4.6, -12.8, 0, 2.3, .8], [desk({ top: '#ffffff', leg: '#4b5bff', acc: '#ff8a3c', scr: '#ffd23c', n: 3, w: 2.3, seed: 75 }), -1.6, -12.4, -.22, 2.3, .8], [consoleDesk, -4.6, -10.2, 0, 2.65, .8],
      // Technik an den Wänden
      [crac, -17.4, -12, H, 1.8, .85], [crac, -17.4, -9.4, H, 1.8, .85], [crac, -17.4, -6.8, H, 1.8, .85], [battery, 4.6, -13.2, 0, 4, .9], [fuel, 14.6, -12.2, 0, 4.7, 2.2], [airlock, 9.6, -12.6, 0, 1.95, 1.95],
      // Stollenleben
      [spring, -16.4, 11.8, H, 2.3, 2.3], [cheese, -17.5, 5.2, H, 1.7, .6], [cheese, -17.5, 7.2, H, 1.7, .6], [fondue, -12.6, 10.4, .4, 1.9, 1.3], [() => group(barrel('#ff5a45', 0, 0), barrel('#4b5bff', .1, .62)), -17.4, 9, 0, .7, 1.3],
      [minecart, 6.4, 12.9, 0, 1.05, .8], [buggy, 6.6, 6.4, .6, 1.3, 2.1], [tools, 5.6, 1.6, .3, .9, .6], [tools, -3.6, 9.4, .4, .9, .6], [reception, 14.6, 8.8, -.3, 2.6, 1.2],
      [() => group(pallet(0, 0, 0, 0), range(4, i => crate(1, .24, .75, i % 2 ? '#6f7dff' : '#4b5bff', 0, .14 + i * .25, 0, (i % 3) * .05))), 16.8, 2.6, .1, 1.3, 1.1], [() => group(pallet(0, 0, 0, 0), range(2, i => crate(1, .24, .75, i % 2 ? '#ff8a3c' : '#4b5bff', 0, .14 + i * .25, 0, i * .08))), 16.8, 4.4, 0, 1.25, 1],
      [plant({ s: 1.2, pot: '#4b5bff' }), 1.6, -13.4, 0, .5, .5], [plant({ s: 1.2, pot: '#ff8a3c' }), -10.4, -13.4, 0, .5, .5], [plant({ s: 1, pot: '#ffffff' }), 17.4, 11.6, 0, .5, .5],
    ],
    stations: [{ x: FUS.x + 2.5, z: FUS.z + 4, ry: PI, act: 'type' }, { x: FUS.x - 1.4, z: FUS.z + 3.95, ry: PI, act: 'inspect' }, { x: FUS.x - 4, z: FUS.z + .4, ry: H, act: 'inspect' }, { x: -7.8, z: -11.5, ry: PI, act: 'type' }, { x: -4.6, z: -11.8, ry: PI, act: 'type' }, { x: -4.6, z: -9.35, ry: PI, act: 'type' }, { x: -15.9, z: -1.6, ry: -H, act: 'inspect' }, { x: -12.4, z: 11.8, ry: PI, act: 'drink' }, { x: -16.3, z: 6.2, ry: -H, act: 'carry' }, { x: 2.4, z: 8.6, ry: -.8, act: 'sweep' }, { x: 5, z: 5.2, ry: 1, act: 'phone' }, { x: 13.9, z: -10.2, ry: PI, act: 'inspect' }, { x: -13, z: 7.6, ry: 1, act: 'phone' }],
    cat: { x: -4, y: 1, z: -10.35 },
    make(ticks) {
      const W = 36, d = 28, z = -d / 2, x = -W / 2, h = 5.8, r = rng(44), rock = ['#a89a92', '#978a84', '#b6a89e', '#8b7f7b', '#9f918a'], cable = ['#34e6ff', '#ff8a3c', '#ffd23c'];
      const bump = (u, v, q) => .1 + q() * .8;
      const wz = facet(W + 1.6, h, 24, 5, rock, bump, 9), wx = facet(d + 1.6, h, 19, 5, rock, bump, 21); wz.position.set(-.8, h / 2, z - .9); wx.position.set(x - .9, h / 2, 0); wx.rotation.y = H;
      const gond = live(box(1.3, .8, .8, '#d8402f', 0, -1.35, 0), box(1.33, .38, .83, '#bfe9ff', 0, -1.03, 0), [-.65, -.22, .22, .65].map(k => box(.07, .44, .86, '#ffffff', k, -1.06, 0)), box(1.4, .11, .87, '#ffffff', 0, -.6, 0), box(.07, .6, .07, '#30363d', 0, -.52, 0), box(.4, .1, .11, '#30363d', 0, 0, 0));
      ticks.push(t => { const s = Math.sin(t * .11); gond.position.set(-.5 + s * 13, h + 3 + s * .73, z - 1.9); gond.rotation.z = Math.sin(t * 1.3) * .04; });
      const bot = live(box(.5, .3, .6, '#ffffff', 0, .1, 0), box(.52, .08, .62, '#4b5bff', 0, .1, 0), cyl(.05, .07, .5, '#dfe5ff', 0, .4, -.1), box(.34, .22, .2, '#ffffff', 0, .88, -.06), box(.27, .13, .02, '#101a4d', 0, .93, .045, G), [-1, 1].map(k => box(.05, .06, .02, '#34e6ff', k * .07, .965, .055, G))); bot.scale.setScalar(1.15);
      ticks.push(t => { const p = (t * .03) % 1, u = p < .5 ? p * 2 : 2 - p * 2; bot.position.set(-9.6 + u * 10, 0, 6.3); bot.rotation.y = p < .5 ? H : -H; });
      // Doppelboden: Kaltgänge blau, Ringweg um den Reaktor hellblau
      const tiles = new T.InstancedMesh(new T.PlaneGeometry(.96, .96).rotateX(-H), new T.MeshLambertMaterial(), W * d), tc = new T.Color(); let n = 0; tiles.userData.live = true; tiles.receiveShadow = true;
      for (let i = 0; i < W; i++) for (let k = 0; k < d; k++) { const a = x + .5 + i, b = z + .5 + k, inR = a > RX - 1 && a < RX + RL, gang = Math.floor((b - ROWS[0]) / 2), cold = inR && gang >= 0 && gang < 7 && gang % 2 == 0, warm = inR && b > 6.9 && b < 9, ring = Math.max(Math.abs(a - FUS.x), Math.abs(b - FUS.z)) < 4.6; D.position.set(a, 0, b); D.rotation.set(0, 0, 0); D.scale.set(1, 1, 1); D.updateMatrix(); tiles.setMatrixAt(n, D.matrix); tiles.setColorAt(n++, tc.set(cold ? '#4fb8ff' : warm ? '#b4ddff' : ring ? '#33409a' : r() > .85 ? '#dbe2fb' : '#eef2ff')); }
      const mid = RM, tl = RL + .8, tray = q => [[-.27, .27].map(k => box(tl, .09, .03, '#c7d0f2', mid + .3, 2.6, q + k)), range(20, i => box(.05, .025, .54, '#c7d0f2', RX - .5 + i * 1.03, 2.6, q)), range(3, i => cyl(.036, .036, tl, cable[i], mid + .3, 2.65 - tl / 2, q - .12 + i * .12, { rz: H, seg: 6 })), [0, 5.25, 12.6, 17.85].flatMap(k => [box(.06, .75, .06, '#c7d0f2', RX + k, 2.2, q + .27), box(.08, .06, .5, '#4b5bff', RX + k, 2.94, q)])];
      const rib = (a, b, ry) => at(group(box(.55, h, .3, '#4b5bff', 0, 0, 0), box(.12, h - .5, .04, '#bff4ff', 0, .1, .17, G), box(.9, .3, .5, '#26307a', 0, 0, .05), box(.9, .35, .6, '#26307a', 0, h - .35, .1)), a, 0, b, ry);
      const wall = (len, a, b, ry) => at(group(box(len, 3.3, .3, '#eef1ff', 0, 0, 0), box(len, .5, .03, '#4b5bff', 0, .75, .16), box(len, .07, .04, '#ff8a3c', 0, 1.27, .17), box(len, .1, .4, '#4b5bff', 0, 3.3, 0), box(len, .06, .06, '#8df3ff', 0, 3.2, .19, G), range(Math.floor(len / 2.2), i => box(.03, 3.3, .02, '#cbd3f7', -len / 2 + 1.1 + i * 2.2, 0, .155))), a, 0, b, ry);
      const top = h - .05;
      return [
        // Fels: Wände, Gipfel, Sockel
        wz, wx, box(W + 3.2, h, 2.4, '#8b7f7b', -1.5, 0, z - 2), box(2.4, h, d + .4, '#8b7f7b', x - 2, 0, 0), box(W + 3.4, .3, 3.3, '#f1f8ff', -1.6, top, z - 1.65), box(3.3, .3, d + .2, '#f1f8ff', x - 1.65, top, 0),
        range(22, i => ball(.6 + r() * .6, ['#ffffff', '#6cbf5c', '#dcecf8', '#a89a92'][i % 4], x - 2 + i * 1.75, top - .1, z - 2.2 - r() * .6, { ...F, s: [1.4, .6, 1] })), range(13, i => ball(.6 + r() * .6, ['#ffffff', '#dcecf8', '#6cbf5c'][i % 3], x - 2.2, top - .1, z + 2.5 + i * 2, { ...F, s: [1, .6, 1.4] })),
        peak(4.4, 6.4, x - .8, z - 1.4, '#8f8580', .4, 7).translateY(top), peak(2.8, 4, -11.5, z - 2.2, '#9f948d', .8, 6).translateY(top), peak(2.4, 3.2, 14, z - 2.2, '#8f8580', .2, 6).translateY(top), peak(2.2, 3, x - 2.2, 6.5, '#9f948d', .5, 6).translateY(top),
        [[-14.6, 2], [-8.4, 1.6], [-7.2, 2.2], [-2, 1.7], [4.2, 2.1], [5.6, 1.5], [10.6, 1.8], [17, 2.1]].map(([a, s]) => at(fir(s, a % 2 ? 1 : 0), a, top + .2, z - 1.5)), [[-6, 1.7], [-3, 2.2], [2.6, 1.8], [9.6, 2.1], [12.4, 1.6]].map(([a, s]) => at(fir(s, 1), x - 1.6, top + .2, a)),
        [[.6, z - .9, .4], [12.2, z - 1, -.3], [x - 1, .4, 1]].map(([a, b, q]) => { const g = at(cow(), a, top + .28, b, q); g.scale.setScalar(1.5); return g; }), box(.12, 1.7, .12, '#8a5230', 7.6, top + .2, z - 1.2), box(.95, .13, .13, '#8a5230', 7.6, top + 1.3, z - 1.2),
        tube('#30363d', [[-17, h + 2.1, z - 1.9], [16.6, h + 4, z - 1.9]], .035, {}), [[-16.6, 2.2], [16.2, 4]].map(([a, q]) => [cyl(.12, .18, q, '#5d6670', a, h, z - 1.9), box(.9, .14, .2, '#5d6670', a, h + q - .12, z - 1.9)]), gond,
        box(W + 1.6, .7, d + 1.6, '#8b7f7b', -.5, -1.75, -.5), range(28, i => ball(.75 + r() * .35, rock[i % 5], x + .2 + i * 1.31, -2.05 - r() * .35, d / 2 - .1, F)), range(21, i => ball(.75 + r() * .35, rock[i % 5], W / 2 - .1, -2.05 - r() * .35, z + .2 + i * 1.33, F)),
        // Doppelboden mit offener Schnittkante
        tiles, box(W, .03, d, '#aab6ea', 0, -.05, 0), box(W - .6, .7, d - .6, '#18205c', -.3, -.8, -.3), box(W + .1, .2, d + .1, '#26307a', 0, -1.05, 0), range(25, i => box(.12, .8, .12, '#dfe5ff', x + .06 + i * (W - .12) / 24, -.85, d / 2 - .07)), range(20, i => box(.12, .8, .12, '#dfe5ff', W / 2 - .07, -.85, z + .1 + i * (d - .2) / 19)),
        range(3, i => [box(W - .1, .08, .08, cable[i], 0, -.75 + i * .16, d / 2 - .24, i < 1 ? G : {}), box(.08, .08, d - .1, cable[i], W / 2 - .24, -.75 + i * .16, 0, i < 1 ? G : {})]), box(W, .06, .04, '#34e6ff', 0, -.12, d / 2 + .02, G), box(.04, .06, d, '#34e6ff', W / 2 + .02, -.12, 0, G),
        // Hallenwände vor dem Fels, Stahlrippen, Nische fürs Tresortor
        wall(W, 0, z - .1, 0), wall(9.4, x - .1, -9.3, H), wall(12.6, x - .1, 7.7, H), [-17.7, -10, .6, 7.3, 12, 17.7].map(k => rib(k, z + .15, 0)), [-13.7, -4.9, 1.7, 9.9].map(k => rib(x + .15, k, H)),
        box(7, 3.3, .14, '#26307a', -4.6, 1.85, z + .22), box(.12, 1, 4.6, '#d8402f', x + .3, 4.2, 5.8), sign(4.3, .85, '#d8402f', '#ffffff', 'STOLLEN 10', x + .37, 4.28, 5.8, { ry: H, f: .75 }), sign(3.4, .6, null, '#4b5bff', 'KALTGANG', x + .08, 2.2, -11.4, { ry: H, alpha: true, f: .8 }),
        // Kaltgänge: Bodengitter, Glastüren
        [0, 2, 4, 6].map(k => ROWS[k] + 1.02).map(q => [range(18, i => box(.75, .012, .06, '#d6fbff', RX + i * 1.05, .002, q, G)), box(.06, 2.2, 1.1, '#a8f0ff', RX - .62, 0, q, GL), [-.55, .55].map(k => box(.09, 2.3, .09, '#4b5bff', RX - .62, 0, q + k)), box(.1, .1, 1.2, '#4b5bff', RX - .62, 2.25, q)]), [7.25, 8.05].map(q => box(RL, .012, .06, '#1fd0ff', mid, .002, q, G)),
        TRASSE.map(tray), [-.28, .28].map(k => box(.04, .1, 13.4, '#c7d0f2', busX + k, 2.9, -1.2)), range(17, i => box(.6, .03, .06, '#c7d0f2', busX, 2.9, -7.4 + i * .77)), [-.28, .28].map(k => box(1.6, .1, .04, '#c7d0f2', 5.6, 2.9, FUS.z + k)), range(2, i => box(.06, .03, .6, '#c7d0f2', 5.3 + i * .7, 2.9, FUS.z)), [[busX, -8.2], [busX, 5.4], [6.1, -2.9]].map(([a, b]) => [cyl(.07, .09, 2.9, '#4b5bff', a, 0, b, { seg: 8 }), cyl(.2, .2, .05, '#26307a', a, 0, b)]),
        // Fundament der Fusion mit Warnring
        cyl(3.42, 3.46, .1, '#b9c0d6', FUS.x, 0, FUS.z, { seg: 40 }), range(48, i => { const a = i * PI / 24; return box(.43, .012, .26, i % 2 ? '#20262e' : '#ffc72e', FUS.x + Math.sin(a) * 3.27, .1, FUS.z + Math.cos(a) * 3.27, { ry: a }); }), [-1, 1].map(k => [box(7.2, .01, .08, '#ff8a3c', FUS.x, .001, FUS.z + k * 3.6), box(.08, .01, 7.2, '#ff8a3c', FUS.x + k * 3.6, .001, FUS.z)]),
        // Fahrweg vom Tresortor durch die Halle
        [-1, 1].map(k => stripes(10, 4.6, .012, .22, '#20262e', '#ffc72e', -14.2, .002, -1.6 + k * 2.6)), range(9, i => box(1, .01, .12, '#4b5bff', -10.5 + i * 3, .001, 8.6)), [-4, 8].map(k => K.shape([[0, 0], [-.6, .35], [-.6, -.35]], .008, '#4b5bff', k, .003, 9.2, { rx: -H })), stripes(60, 30, .012, .3, '#20262e', '#ffc72e', 1.5, .002, 13.75), stripes(44, 22, .012, .3, '#20262e', '#ffc72e', 17.75, .002, 2.6, H),
        range(22, i => box(.16, .03, .95, '#8a5230', 2.2 + i * .5, .005, 12.9)), [-.33, .33].map(k => box(11.2, .06, .05, '#aeb8c0', 7.4, .02, 12.9 + k)),
        fans(ticks, [[x + .45, 4.6, -8, H], [x + .45, 4.6, -10.6, H], [3, 4.7, z + .3, 0], [5, 4.7, z + .3, 0], [x + .45, 4.6, -12.6, H], [9.6, 4.7, z + .3, 0]], .62, '#4b5bff', '#8df3ff'), bot, fusion(ticks),
        pools([[mid, .02, -4.4, 21, 6.5, '#1f8dff', .5], [mid, .02, 3.6, 21, 6.5, '#1f8dff', .5], [mid, .02, 7.7, 20, 2.6, '#1f8dff', .35], [-4.6, 3, z + .3, 12, 6, '#5b7bff', .35, 'z'], [-14.6, .02, -1.6, 6, 6, '#ffb35c', .3], [-16, .02, 11.6, 5, 5, '#4fe3f2', .35], [-12.6, .02, 10.6, 5, 4, '#ffb35c', .25], [9.6, .1, -12, 3.6, 3.6, '#28d6ff', .4], [14.6, .02, -11, 6, 4, '#7a7bff', .3]]),
      ];
    }
  });
})();
