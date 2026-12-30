/* Räume 7, 8, 11 und 12: Büroetage, Lagerhalle, Serverhalle, Alpenbunker (mit Fusionskraftwerk). Hallenbad und Bohrinsel stehen in rooms-c.js, der U-Bahnhof in rooms-d.js.
   Möbel stehen in `items` als [Bauteil, x, z, Drehung, Breite, Tiefe]; daraus entstehen Bild UND Sperrfläche (blocks),
   beides passt also immer zusammen. Breite 0 = nur Zierde, keine Sperrfläche. */
(() => {
  const MB = Moebel, T = THREE, { box, cyl, ball, torus, shape, at, panel } = K, group = (...m) => K.group(m.flat(9).filter(o => o && o.isObject3D)), PI = Math.PI, H = PI / 2, G = { mat: 'glow' }, F = { mat: 'flat' }, GL = { mat: 'glass' };
  window.ROOMS = window.ROOMS || [];

  // ---------- Werkzeuge ----------
  const rng = s => () => { s = (s * 16807) % 2147483647; return (s & 0xfffffff) / 0x10000000; };
  const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const live = (...m) => { const g = K.bake(group(...m)); g.userData.live = true; return g; };
  const geo = (...m) => K.bake(group(...m)).children[0].geometry; // nur für Teile aus EINEM Material
  const disc = (r, t, c, x, y, z, o = {}) => cyl(r, r, t, c, x, y - t / 2, z, { rx: H, seg: 24, ...o }); // Scheibe mit Blick nach +z, y = Mitte
  const KABEL = ['#2f3a5c', '#6b7ba6', '#20283f', '#8d9bc0', '#44527a']; // Kabel über den Racks: bewusst ruhig, kein Regenbogen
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
    let spin = 0; ticks.push((t, dt, q) => { spin = q.fan || 0; });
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
  const text = (c, s, x, y, size, col, o = {}) => { c.fillStyle = col; c.font = `${o.w || 800} ${size}px ui-rounded, "Arial Rounded MT Bold", Arial, sans-serif`; c.textAlign = o.a || 'center'; c.textBaseline = 'middle'; const b = o.max && c.measureText(s).width; if (b > o.max) { c.font = c.font.replace(/[\d.]+px/, size * o.max / b + 'px'); } c.fillText(s, x, y); }; // o.max: größte Breite, längerer Text wird kleiner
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
  // Möbel kommen aus js/moebel.js
  const desk = MB.tisch;
  const chair = MB.stuhl;
  const leafs = (n, len, w, c, y, tilt, seed = 1) => range(n, i => { const b = K.shape([[0, 0], [w, len * .4], [0, len], [-w, len * .4]], .015, c[i % c.length], 0, 0, 0), g = group(b); b.rotation.x = tilt + (i % 3) * .22; g.position.y = y; g.rotation.y = i / n * PI * 2 + seed; return g; });
  const plant = MB.pflanze;
  const palm = (pot = '#e0b04b') => () => group(cyl(.3, .22, .45, pot), cyl(.27, .27, .02, '#4c3527', 0, .44, 0), range(5, i => cyl(.05, .065, .28, i % 2 ? '#9b7650' : '#87643f', i * .025, .45 + i * .26, 0, { seg: 7 })), at(group(leafs(9, 1, .13, ['#1f9a68', '#35b982', '#157a53'], 0, .75, 0), leafs(6, .8, .11, ['#56d39b'], 0, .3, .4)), .12, 1.72, 0));
  const sofa = (c, w = 1.9, o = {}) => MB.sofa(c, { w, ...o });
  const lamp = MB.leuchte;
  const crate = (w, h, d, c, x, y, z, ry = 0) => K.paket(w, h, d, x, y, z, ry, Math.round(w * 50 + h * 90 + Math.abs(x) * 7 + y * 4));
  const pallet = (x = 0, y = 0, z = 0, ry = 0, c = '#d9a45e') => at(group([-.5, 0, .5].map(k => box(.12, .1, .95, '#b98144', k, 0, 0)), range(5, i => box(1.2, .035, .15, c, 0, .1, -.4 + i * .2))), x, y, z, ry);
  const barrel = (c, x, z) => at(MB.fass(c), x, 0, z);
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
  const waterCooler = MB.wasser, highTable = MB.stehtisch, bean = MB.sack, kitchen = MB.kueche(), printer = MB.drucker, meeting = MB.konferenz(), coffee = MB.couchtisch, kicker = MB.kicker, pingpong = MB.tennis;
  const glassWall = () => group(box(3.4, 2.2, .04, '#bff0ee', 0, .06, 0, GL), box(3.4, .06, .08, '#ffffff', 0, 0, 0), box(3.4, .07, .08, '#ffffff', 0, 2.26, 0), range(4, i => box(.06, 2.3, .08, '#ffffff', -1.67 + i * 1.113, 0, 0)), range(3, i => box(1.05, .16, .045, '#f3f6f4', -1.113 + i * 1.113, 1.12, 0, GL)));
  room(7, {
    size: [19, 15], bg: '#a8dcec', sky: '#ffffff', ground: '#e8c9a0', hemi: 0.62, sun: { color: '#fff0d2', int: 0.6, pos: [6, 11, 7] }, rackType: 'cabinet',
    racks: [[-4.2, 8], [-2, 8], [.2, 7], [2.4, 7]].flatMap(([z, n]) => row(n, -3.65, z, 1.05, 0)), per: 16,
    items: [
      // Arbeitsplätze an der Korallenwand
      [desk({ n: 2, seed: 4, w: 1.7 }), -8.9, -5, H, 1.7, .8], [desk({ n: 2, seed: 9, w: 1.7, scr: '#e0b357' }), -8.9, -2.6, H, 1.7, .8], [desk({ n: 2, seed: 17, w: 1.7, acc: '#b9795c' }), -8.9, -.2, H, 1.7, .8], [chair('#3f7275'), -7.7, -3.8, 2.4, .5, .5], [chair('#b98f3e'), -7.8, -1.4, 1.2, .5, .5],
      [desk({ n: 2, seed: 14, w: 1.8 }), -5.2, -6.8, 0, 1.8, .8], [chair('#a8583f'), -3.8, -6.1, -.8, .5, .5], [kitchen, -.6, -7.05, 0, 2.7, .66], [waterCooler, -9.15, 1.8, H, .6, .5],
      // Besprechung hinter Glas
      [glassWall, 4.4, -5.7, H, 3.4, .12], [meeting, 6.9, -5.3, 0, 3.2, 2.5], [plant({ s: 1.2, pot: '#3f7275' }), 9, -7, 0, .5, .5],
      // Lounge
      [sofa('#b0634c', 2, { seite: -1 }), -8.85, 4.6, H, 2, .85], [sofa('#3f7275', 2), -6.3, 6.7, PI, 2, .85], [coffee, -6.6, 4.5, 0, .9, .9], [plant({ s: .9, pot: '#b9795c' }), -8.9, 6.7, 0, .5, .5],
      // Spielecke
      [kicker, 4.2, 5, 0, 1.45, 1.3], [highTable, .4, 5.3, 0, 1, 1], [pingpong, 7.3, 2, H, 2.8, 1.5], [bean('#b98f3e'), 8.6, 6.4, -.8, .85, .85], [bean('#4a6f94'), 8.7, 5, -1.4, .7, .8], [printer, 8.9, -1.9, 0, .75, .72],
      [plant({ s: 1.25, pot: '#d8cdb8' }), -8.9, -6.9, 0, .5, .5], [plant({ s: 1.35, pot: '#ebe7df' }), 2.3, -7, 0, .5, .5], [plant({ s: 1, pot: '#d8cdb8' }), -2.8, -7, 0, .5, .5], [plant({ s: 1, pot: '#b9795c' }), 6.2, 6.9, 0, .5, .5],
      [MB.regal(8), -2.4, 7, 0, 1.9, .4],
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
        box(6.2, .02, 3.9, '#4d7477', 0, 0, -.5), box(5.9, .022, 3.6, '#5d8588', 0, 0, -.5), box(3.6, .02, 3.2, '#c8b391', 4.2, .006, 5), box(4.4, .02, 3.8, '#6f9196', -6.8, 0, 4.9), range(7, i => box(.12, .024, 3.8, '#d9d6cb', -8.5 + i * .6, 0, 4.9)), box(4.6, .02, 4, '#c4a693', 6.9, 0, -5.3), box(4.2, .02, 5, '#93ab97', 7.3, 0, 2.1),
        at(cl, x + .05, 2.5, 1.8, H),
        panel(1.7, 1, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); text(c, 'Wachstum', w * .31, h * .16, h * .16, '#2f7de0'); c.lineWidth = 5; c.strokeStyle = '#ff6b4a'; c.beginPath(); [[.08, .85], [.25, .7], [.4, .76], [.6, .45], [.75, .5], [.93, .16]].forEach(([a, b], i) => c[i ? 'lineTo' : 'moveTo'](w * a, h * b)); c.stroke();['#ffd35c', '#7fe0c4', '#ff9ec2'].forEach((k, i) => { c.fillStyle = k; c.fillRect(w * (.62 + i * .12), h * .7, w * .09, h * .18); }); }, x + .07, 1.35, 4.6, { ry: H, lit: true }), box(.05, 1.1, 1.8, '#30363d', x + .02, 1.3, 4.6),
        fans(ticks, [[x + .14, 2.75, -5.2, H], [x + .14, 2.75, .4, H], [x + .14, 2.75, 3, H], [x + .14, 2.75, 5.9, H], [x + .14, 2.75, 6.8, H], [x + .14, 2.75, -6.4, H]], .24, '#ffffff', '#2bb3a3'),
        [6, 7.8].map(k => lamp('#c29a45', 2.3, 1)(k, -6)), [-1.3, .1].map(k => lamp('#a8583f', 2.3, 1)(k, -6.8)), vac, plane,
        pools([[-4, .04, 1.8, 3, 7, '#ffe2a0', .3], [.6, .04, 2.6, 3, 7, '#ffe2a0', .25], [6.9, .04, -5, 5, 4, '#ffd98a', .22]]),
      ];
    }
  });

  // ================= 7 Lagerhalle: Abendsonne, Petrol-Wellblech, orange Träger =================
  const forklift = ticks => {
    const fork = live([-1, 1].map(k => box(.1, .04, .9, '#8c96a0', k * .2, 0, 1.25)), box(.7, .35, .06, '#5a646e', 0, 0, .8), pallet(0, .04, 1.3), crate(.8, .5, .7, '#d49a5b', 0, .18, 1.3)); fork.position.y = .12;
    let y0; ticks.push(t => { y0 = y0 ?? fork.position.y; fork.position.y = y0 + Math.max(0, Math.sin(t * .5)) * .3; });
    return group(MB.stapler(), fork);
  };
  // Palettenregal: je Fach eine Palette mit ordentlich gestapelten Kartons
  const highShelf = seed => () => { const r = rng(seed * 991), fach = (x, y) => { const k = r(), n = Math.floor(r() * 12), P = (w, h, d, a, b, i = 0) => K.paket(w, h, d, x + a, y + .16 + b, 0, 0, n + i);
      return [box(.82, .025, .8, '#c98f4f', x, y + .13, 0), [-.32, 0, .32].map(q => box(.09, .08, .78, '#b98144', x + q, y + .05, 0)), k < .1 ? null : k < .4 ? [P(.38, .3, .72, -.2, 0), P(.38, .3, .72, .2, 0, 1), P(.38, .3, .72, -.2, .305, 2), r() > .4 && P(.38, .3, .72, .2, .305, 3)] : k < .7 ? P(.74, .56, .72, 0, 0) : [P(.78, .32, .74, 0, 0), P(.5, .24, .6, -.1, .325, 1)]]; };
    return group([-1.4, 1.4].map(x => [[-.45, .45].map(z => box(.09, 3.4, .09, '#1f5fa8', x, 0, z)), range(4, i => box(.04, .04, .9, '#1f5fa8', x, .5 + i * .8, 0))]), [.12, 1.2, 2.28].map(y => [[-.45, .45].map(z => box(2.8, .1, .06, '#ff7a1a', 0, y, z)), box(2.8, .03, .85, '#aab4bc', 0, y + .06, 0), [-.9, 0, .9].map(x => fach(x, y + .04))])); };
  const packTable = MB.packtisch;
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
      box(.62, .4, .02, dk, 2.62, .56, .485), K.paket(.4, .26, .22, 2.62, .6, .44, 0, 1), box(.7, .04, .3, st, 2.62, .54, .56), sign(.62, .17, '#16203a', '#5df0b0', 'VERPACKUNG', 2.66, 1.24, .486, { px: 220, f: .5 }), box(.07, .1, .02, '#46e6a0', 3.08, .9, .485, G), cyl(.045, .045, .12, '#46e6a0', 3.05, 1.65, .3, { mat: 'glow', seg: 10 }),
      m, naht, ampel);
  };
  const vending = MB.automat;
  const benches = MB.bankgruppe;
  room(8, {
    size: [24, 18], bg: '#efb064', sky: '#fff1d6', ground: '#c98f55', hemi: 0.6, sun: { color: '#ffd296', int: 0.66, pos: [8, 10, 5] }, rackType: 'cabinet',
    racks: range(5, i => -5.4 + i * 2).flatMap(z => row(9, -4.2, z, 1.05, 0)), per: 16,
    items: [
      [highShelf(1), -9.6, -8.4, 0, 2.9, 1], [highShelf(2), -6.6, -8.4, 0, 2.9, 1], [highShelf(3), -3.6, -8.4, 0, 2.9, 1], [highShelf(4), -0.6, -8.4, 0, 2.9, 1], [highShelf(5), 2.4, -8.4, 0, 2.9, 1],
      [forklift, 7.4, 1.6, -.55 - H / 2, 1.1, 2.9], [packTable, 11.3, -3.4, -H, 1.9, .8], [packTable, 11.3, -1, -H, 1.9, .8], [desk({ leg: '#3f5f78', acc: '#b9795c', n: 2, seed: 21 }), -11.45, -3, H, 1.6, .8],
      [belt, -8.4, 2.6, 0, 6.4, 1], // Förderband aus Tor 1
      [() => group(range(5, i => pallet(0, i * .14, 0, (i % 2) * .06))), -11, 7.9, 0, 1.25, 1.05], [stack(1), -9.2, 7.9, .05, 1.3, 1.1], [stack(2), -7.4, 7.9, -.04, 1.3, 1.1], [stack(3), -5.6, 7.9, .06, 1.3, 1.1],
      [jack, 1.6, 6, H + .2, .8, 1.9], [() => group(barrel('#2f7de0', -.3, 0), barrel('#ff5a45', .32, .05), barrel('#2f7de0', .02, .5)), 11, 7.9, 0, 1.25, 1.1], [stack(4), 9.2, 8, 0, 1.3, 1.1],
      [() => group(pallet(), box(1.05, .9, .85, '#bfe6ea', 0, .14, 0), [.35, .7].map(y => box(1.07, .05, .87, '#ffffff', 0, y, 0)), box(.4, .3, .01, '#ff7a1a', .2, .5, .43)), 5.2, 7.9, 0, 1.25, 1],
      [vending, -11.55, 5.1, H, 1.1, .8], [benches, -9.4, 5.3, 0, 1.7, 1.6],
      [() => cone(0, 0), 5.4, 3.6, 0, .36, .36], [() => cone(0, 0), 9.6, .6, 0, .36, .36], [() => cone(0, 0), 4.8, -7.6, 0, .36, .36], [() => cone(0, 0), 9.2, -7.6, 0, .36, .36],
      [MB.spinde, -11.7, -5.4, H, 1.1, .5],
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
        ground(W, d, 20, 15, ['#d6c2a8', '#cfb99d', '#dbc9b1'], 4), sign(4.8, 1.5, null, '#fff6e2', ['FAHRWEG', 'FREIHALTEN'], 0, 0, 0, { alpha: true, f: .9 }).translateY(-.735).translateZ(4.4).rotateX(-H).translateX(-1.2), [[-11.6, z + .18], [-5.1, z + .18], [.9, z + .18], [4.6, z + .18], [9.4, z + .18]].map(([a, b]) => beam(a, b, h, 0)), [.6, 4.3, 8].map(k => beam(x + .2, k, h, H)),
        box(W, .16, .3, '#e8640a', 0, h - .3, z + .2), box(.3, .16, d, '#e8640a', x + .2, h - .3, 0), range(19, i => box(.05, .55, .05, '#ff9a4d', x + 1 + i * 1.22, h - .82, z + .24, { rz: i % 2 ? .9 : -.9 })), box(W, .08, .16, '#e8640a', 0, h - .86, z + .24),
        box(.22, .26, d + .6, '#ffb81f', -8, 4.45, .3), sign(1.1, .24, '#ffb81f', '#20262e', 'Traglast 2,5 t', -7.88, 4.46, 4.6, { ry: H }),
        at(rollDoor(2.6, 2.9, .3), x + .1, 0, 2.5, H), at(rollDoor(2.8, 3, .55), 7, 0, z + .08, 0), sign(.9, .5, '#ffc72e', '#20262e', ['TOR 1', 'Wareneingang'], x + .3, 3.42, 2.5, { ry: H }), sign(.9, .5, '#ffc72e', '#20262e', ['TOR 2', 'Versand'], 7, 3.5, z + .4),
        // Lkw-Heck hinter Tor 2
        box(2.2, 1.25, .06, '#ffffff', 7, .3, z + .1), box(2.2, .08, .08, '#ff5a45', 7, .28, z + .12), [-.9, .9].map(k => box(.2, .12, .04, '#ff3b30', 7 + k, .45, z + .15, G)), box(.03, 1.2, .08, '#c4ced5', 7, .32, z + .11),
        // Markierungen
        group([[0, 1.05, 7.4, .1], [0, -1.5, 7.4, .1]].map(([a, b, w, q]) => box(w, .012, q, '#ffc72e', a, 0, b)), [-3.65, 3.65].map(k => box(.1, .012, 2.65, '#ffc72e', k, 0, -.22)), range(16, i => box(.09, .011, .55, '#30363d', -3.4 + i * .45, 0, .78, { ry: .6 }))).translateZ(-.9), range(5, i => box(.8, .012, .1, '#ffffff', 2.6 + i * 1.6, 0, 4.2)), [5.3, 8.7].map(k => range(5, i => box(.1, .012, .7, '#ffffff', k, 0, -7.2 + i * 1.2))),
        fans(ticks, [[x + .28, 3.6, -.8, H], [x + .28, 3.6, -2.6, H], [x + .28, 3.6, -4.4, H], [x + .28, 3.6, 6.1, H], [x + .28, 3.6, 7.3, H], [x + .28, 3.6, -6.2, H]], .5, '#ffb81f', '#f2f5f6'),
        hook, dove, pools([[7, .03, -6, 6, 8, '#ffb347', .5], [-9, .03, 3, 8, 5, '#ffb347', .4], [0, .03, 3, 13, 6, '#ffd9a0', .18], [7, 1.4, z + .5, 4, 3, '#ffc56b', .3, 'z']]),
        
      ];
    }
  });

  // ================= 9 Serverhalle: weißer Doppelboden, Ultramarin, eisblauer Kaltgang =================
  const crac = MB.klima();
  const scanner = ticks => {
    const hand = live(box(.17, .16, .012, '#34e6ff', 0, -.12, 0, G), range(4, i => box(.032, .13 + (i % 3 ? .04 : 0), .012, '#34e6ff', -.066 + i * .044, .03, 0, G)), box(.032, .13, .012, '#34e6ff', .115, -.09, 0, { ...G, rz: -.7 })), line = live(box(.36, .014, .02, '#ff3fa4', 0, 0, 0, G));
    const tilt = group(box(.46, .54, .06, '#26307a', 0, -.27, -.04), box(.4, .48, .02, '#0b1238', 0, -.24, -.005, G), hand, line); tilt.position.set(0, 1.02, .02); tilt.rotation.x = -.7; hand.position.z = .015; line.position.z = .03;
    let p0; ticks.push(t => { p0 = p0 || line.position.clone(); const s = Math.sin(t * 2) * .2; line.position.set(p0.x, p0.y + s * .77, p0.z - s * .64); });
    return group(cyl(.1, .14, .9, '#f6f8ff'), cyl(.24, .26, .05, '#4b5bff'), tilt);
  };
  const airlock = () => group(cyl(.95, .95, .06, '#4b5bff', 0, 0, 0, { seg: 24 }), cyl(.95, .95, .14, '#f6f8ff', 0, 2.3, 0, { seg: 24 }), torus(.96, .03, '#34e6ff', 0, 2.28, 0, { rx: H, ...G }), torus(.96, .03, '#34e6ff', 0, .08, 0, { rx: H, ...G }), cyl(.9, .9, 2.24, '#bfefff', 0, .06, 0, { seg: 24, ...GL }), [-1, 1].map(k => box(.07, 2.24, .07, '#f6f8ff', k * .64, .06, .64)));
  const tools = MB.wagen;
  const reception = MB.tresen();
  const lounge = () => group(at(sofa('#4a5a9c', 1.9, { kissen: '#aeb6c4' })(), 0, 0, -.9), at(sofa('#7d8797', 1.4, { kissen: '#4a5a9c' })(), -1.6, 0, .25, H), at(MB.couchtisch(), 0, 0, .35));
  const spare9 = () => group(pallet(0, 0, 0, 0), range(2, i => [box(.5, 1.3, .8, '#26307a', -.29 + i * .58, .14, 0), box(.42, 1.16, .02, '#34e6ff', -.29 + i * .58, .2, .405, GL), range(6, k => box(.36, .05, .02, '#4b5bff', -.29 + i * .58, .28 + k * .18, .41))]));
  room(11, {
    size: [26, 20], bg: '#3246c8', sky: '#f3f6ff', ground: '#8f9bff', hemi: .62, sun: { color: '#ffffff', int: .48, pos: [7, 13, 7] }, rackType: 'cabinet',
    racks: range(6, i => -7 + i * 2.1).flatMap(z => row(16, -8.3, z, 1.05, 0)),
    items: [
      [crac, -12.4, -7.4, H, 1.8, .85], [crac, -12.4, -4.8, H, 1.8, .85], [crac, -12.4, -2.2, H, 1.8, .85], [crac, -12.4, .4, H, 1.8, .85],
      [airlock, 10.6, -8.2, 0, 1.95, 1.95], [scanner, 8.7, -7.4, 0, .5, .5], [reception, 9.8, 7.4, 0, 2.5, .95], [tools, -3.4, 5.6, .3, .9, .6], [tools, 8.4, -1.4, H, .9, .6],
      ...[-3.4, 0, 3.4].map((k, i) => [desk({ top: '#f1f2f4', leg: '#3a4152', acc: '#5566ad', scr: ['#34e6ff', '#ffd23c', '#5cff9d'][i], n: 3, w: 2.2, seed: 50 + i * 7 }), k, -9.4, 0, 2.2, .8]),
      [() => group(range(3, i => [cyl(.17, .17, 1.35, '#ff4d4d', -.42 + i * .42, 0, 0), ball(.17, '#ff4d4d', -.42 + i * .42, 1.18, 0), cyl(.05, .05, .16, '#ffd23c', -.42 + i * .42, 1.5, 0, { seg: 8 })]), box(1.35, .08, .1, '#26307a', 0, .85, .16)), -12.5, 2.4, H, 1.4, .5],
      [() => group(range(4, i => [MB.rund(.82, .78, .68, '#e9ebee', -1.28 + i * .853, .04, 0, .02, { tex: 'glatt' }), box(.74, .3, .012, '#f4f5f6', -1.28 + i * .853, .1, .342, { tex: 'glatt' }), box(.74, .3, .012, '#f4f5f6', -1.28 + i * .853, .43, .342, { tex: 'glatt' }), [.34, .67].map(y => box(.22, .014, .02, '#8d959c', -1.28 + i * .853, y, .352, { tex: 'glatt' }))]), box(3.38, .05, .6, '#2d3238', 0, 0, 0), MB.platte(3.45, .75, .035, MB.EICHE, 0, .82, 0, .02, { tex: 'moebel' }), MB.laptop(-.9, .855, .02, .2), MB.buch(.22, .3, .02, '#4a5a9c', .25, .855, .05, .3), MB.tasse('#ebe7df', .6, .855, .12), K.at(MB.pflanze({ s: .55 })(), 1.35, .855, -.1)), -12.4, 5.4, H, 3.45, .8],
      [() => group(pallet(0, 0, 0, 0), range(4, i => crate(1, .24, .75, i % 2 ? '#6f7dff' : '#4b5bff', 0, .14 + i * .25, 0, (i % 3) * .05))), -10.4, 8.8, 0, 1.25, 1], [() => group(pallet(0, 0, 0, 0), range(2, i => crate(1, .24, .75, i % 2 ? '#ff3fa4' : '#4b5bff', 0, .14 + i * .25, 0, i * .08))), -8.7, 9, 0, 1.25, 1],
      [spare9, 11.9, -4.4, -H, 1.25, 1], [spare9, 11.9, -2.7, -H, 1.25, 1], [lounge, 3.9, 7.6, 0, 3.8, 2.8],
      [plant({ s: 1, pot: '#4b5fae' }), 12.4, 9.4, 0, .5, .5], [plant({ s: 1.2, pot: '#4b5fae' }), 7, -9.4, 0, .5, .5], [plant({ s: 1.1, pot: '#ebe7df' }), -5.4, -9.4, 0, .5, .5], [plant({ s: 1, pot: '#ebe7df' }), 6.6, 8.6, 0, .5, .5],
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
      const tray = (zz, y) => [[-.24, .24].map(k => box(20.6, .09, .03, '#c7d0f2', -2.5, y, zz + k)), range(21, i => box(.05, .025, .48, '#c7d0f2', -12.6 + i * 1.02, y, zz)), range(5, i => cyl(.036, .036, 20.5, KABEL[i], -2.5, y - 10.2, zz - .16 + i * .08, { rz: H, seg: 6 })), range(6, i => box(.05, .3, .05, '#c7d0f2', -8.3 + i * 3.15, y - .28, zz))];
      const map = (c, w, q) => { c.fillStyle = '#0b1238'; c.fillRect(0, 0, w, q); const a = rng(3); c.fillStyle = '#3246c8'; for (const [cx, cy, rx, ry] of [[.17, .35, .1, .2], [.24, .7, .05, .2], [.5, .3, .07, .14], [.52, .62, .07, .2], [.7, .34, .15, .2], [.83, .72, .06, .1]]) for (let i = 0; i < 130; i++) { const u = a() * 6.28, v = Math.sqrt(a()); c.fillRect(Math.round((cx + Math.cos(u) * v * rx) * w / 7) * 7, Math.round((cy + Math.sin(u) * v * ry) * q / 7) * 7, 5, 5); } c.lineWidth = 3;[[.17, .35], [.5, .3], [.72, .35], [.83, .72], [.24, .7]].forEach(([u, v], i, l) => { c.strokeStyle = '#34e6ff'; const [e, f] = l[(i + 1) % 5]; c.beginPath(); c.moveTo(u * w, v * q); c.quadraticCurveTo((u + e) / 2 * w, Math.min(v, f) * q - q * .22, e * w, f * q); c.stroke(); c.fillStyle = '#ff3fa4'; c.beginPath(); c.arc(u * w, v * q, 8, 0, 7); c.fill(); }); text(c, 'Alle Standorte online', w * .06, q * .91, q * .1, '#5cff9d', { a: 'left' }); };
      return [
        // Wände
        box(W + .2, h, .2, '#eef1ff', -.1, 0, z - .1), box(.2, h, d, '#e2e7ff', x - .1, 0, 0), box(W + .3, .12, .3, '#4b5bff', -.1, h, z - .1), box(.3, .12, d + .1, '#4b5bff', x - .1, h, 0), box(W, .5, .03, '#4b5bff', 0, .75, z + .01), box(.03, .5, d, '#4b5bff', x + .01, .75, 0), box(W, .07, .04, '#ff3fa4', 0, 1.27, z + .02), box(.04, .07, d, '#ff3fa4', x + .02, 1.27, 0), box(W, .06, .06, '#8df3ff', 0, h - .12, z + .04, G), box(.06, .06, d, '#8df3ff', x + .04, h - .12, 0, G),
        range(12, i => box(.03, h, .03, '#cbd3f7', x + 1 + i * 2.1, 0, z + .01)), box(5.7, 2.4, .1, '#26307a', 0, 1.55, z + .06), panel(5.5, 2.2, map, 0, 1.65, z + .125, { px: 110 }), sign(3.6, .7, null, '#4b5bff', 'LEITSTAND', 5.95, 2.3, z + .04, { alpha: true, f: .8 }), sign(3.6, .7, null, '#4b5bff', 'KÜHLUNG', x + .04, 2.9, 5.4, { ry: H, alpha: true, f: .8 }),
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

  // ================= 12 Alpenbunker, ENDZIEL: Hochsicherheits-Rechenzentrum im Berg =================
  // Streng spiegelbildlich um x = 0: Reaktor in der Mitte, links und rechts je ein Rackblock, dahinter Leitstand zwischen zwei verglasten Technikräumen
  const B12 = { wand: '#eceff1', fuge: '#c9cfd3', dunkel: '#3b454e', stahl: '#aeb7be', kuehl: '#6d9ab3', anzeige: '#9fd3ea' }, GLATT = { tex: 'glatt' };
  // Zugang zum Bunker: schlichte Stahltür mit Handrad, passend zum versteckten Eingang draußen (SH[12] in js/mapart.js)
  const stahltuer = () => group(box(1.8, 2.6, .16, B12.dunkel, 0, 0, .06, GLATT), box(1.4, 2.34, .1, '#9aa5ac', 0, .04, .12, GLATT), [.22, 1.32].map(y => box(1.14, .86, .03, '#8b979f', 0, y, .18, GLATT)), torus(.17, .022, '#e3e7ea', 0, 1.24, .27), range(3, i => { const m = box(.32, .03, .03, '#e3e7ea', 0, -.015, 0); m.position.set(0, 1.24, .25); m.rotation.z = i * PI / 3; return m; }), [.4, 1.2, 2].map(y => cyl(.045, .045, .24, B12.dunkel, -.72, y, .19)), box(.34, .07, .06, '#dff1fa', 0, 2.68, .1, G), box(1.8, .02, .5, '#59646d', 0, 0, .4, GLATT));
  // Glaswand mit schmalem Rahmen, Länge entlang x
  const glasfront = (w, h = 2.7) => { const n = Math.max(1, Math.round(w / 1.6)); return group(box(w, h - .1, .03, '#d3e8f0', 0, .05, 0, GL), box(w, .07, .08, B12.dunkel, 0, 0, 0, GLATT), box(w, .08, .09, B12.dunkel, 0, h - .08, 0, GLATT), range(n + 1, i => box(.05, h, .08, B12.dunkel, -w / 2 + i * w / n, 0, 0, GLATT))); };
  // Portal am Ende eines Kaltgangs, die Schiebetür steht offen vor dem Rack
  const portal = q => group([-.56, .56].map(k => box(.07, 2.36, .08, B12.dunkel, 0, 0, q + k, GLATT)), box(.09, .16, 1.2, B12.dunkel, 0, 2.3, q, GLATT), box(.03, 2.2, .9, '#d3e8f0', 0, .06, q - 1.0, GL), box(.04, .05, .92, B12.stahl, 0, 2.24, q - 1.0, GLATT));
  const schleuse = () => group(cyl(.95, .95, .05, B12.dunkel, 0, 0, 0, { seg: 28 }), cyl(.97, .97, .2, '#f1f3f4', 0, 2.3, 0, { seg: 28 }), torus(.965, .012, '#dff1fa', 0, 2.29, 0, { rx: H, ...G }), cyl(.9, .9, 2.24, '#d3e8f0', 0, .05, 0, { seg: 28, ...GL }), [-1, 1].map(k => [-1, 1].map(q => box(.06, 2.26, .06, B12.stahl, k * .64, .05, q * .64, GLATT))), box(.12, .22, .04, '#1d252c', -.86, 1.15, .86, GLATT));
  const tank = () => group(cyl(.8, .8, 1.7, '#e3e7e9', 0, .5, 0, { seg: 24 }), ball(.8, '#e3e7e9', 0, 1.88, 0, { s: [1, .4, 1] }), ball(.8, '#d3d8db', 0, .18, 0, { s: [1, .4, 1] }), [.72, 1.9].map(y => torus(.81, .02, B12.stahl, 0, y, 0, { rx: H, seg: 28 })), range(4, i => cyl(.04, .04, .6, B12.dunkel, Math.sin(i * H + .78) * .62, 0, Math.cos(i * H + .78) * .62, { seg: 8 })), cyl(.1, .1, .28, B12.stahl, 0, 2.48, 0), box(.3, .22, .02, '#1d252c', 0, 1.25, .81, GLATT), box(.24, .03, .01, B12.anzeige, 0, 1.36, .822, G));
  const pumpe = () => group(box(1.5, .1, .9, B12.dunkel, 0, 0, 0, GLATT), [-.38, .38].map(k => [disc(.24, .6, B12.kuehl, k, .42, 0), disc(.12, .84, B12.stahl, k, .42, 0), cyl(.07, .07, .8, B12.stahl, k, .6, -.1)]), box(.36, .7, .24, '#e3e7e9', 0, .1, -.3, GLATT));
  const sitzecke = () => group(at(sofa('#8b969e', 1.9, { kissen: '#c9d1d6' })(), 0, 0, -.9), at(sofa('#8b969e', 1.4, { kissen: '#c9d1d6' })(), -1.6, 0, .25, H), at(MB.couchtisch(), 0, 0, .35));
  const batterien = () => group(range(4, i => [MB.rund(.97, 1.9, .8, '#e9ebee', -1.5 + i, .06, 0, .025, GLATT), box(.74, 1.1, .012, '#2f3942', -1.5 + i, .56, .4, GLATT), range(6, k => [box(.6, .11, .006, '#414d58', -1.5 + i, .62 + k * .17, .407, GLATT), box(.05, .02, .004, '#86d6a8', -1.72 + i, .665 + k * .17, .412, G)]), box(.02, .16, .03, '#7d868e', -1.08 + i, 1, .41, GLATT), range(4, k => box(.5, .012, .006, '#a3abb4', -1.5 + i, .22 + k * .05, .402, GLATT))]), box(3.96, .06, .74, '#2d3238', 0, 0, 0));

  // ---------- Fusionskraftwerk: Bauplatz (info.fusion 0) und Torus-Reaktor (1), Umschalten ohne Neubau ----------
  const FUS = { x: 0, z: -.4 }, ROWS = range(8, i => -7.4 + i * 2), NX = 9, RI = 5.7, RA = RI + (NX - 1) * 1.05, RM = (RI + RA) / 2, RL = NX * 1.05, SEITEN = [-1, 1], TRASSE = ROWS.filter((z, i) => i % 2 == 0); // Reaktormitte, Rackreihen, Racks je Reihe und Block, innerstes und äußerstes Rack (rechts, links gespiegelt), Mitte und Länge eines Blocks, Reihen mit Kabeltrasse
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
  const lineY = 3.05, busX = 4.55, paths = SEITEN.flatMap(s => TRASSE.map(z => [[s * 1.9, lineY, FUS.z], [s * busX, lineY, FUS.z], [s * busX, lineY, z], [s * (RA + .5), lineY, z]]));
  const along = (pts, s, d) => { for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[2] - a[2]); if (s <= l && l) { d.position.set(a[0] + (b[0] - a[0]) * s / l, a[1], a[2] + (b[2] - a[2]) * s / l); d.rotation.y = Math.abs(b[0] - a[0]) > .01 ? 0 : H; return true; } s -= l; } return false; };
  const lenOf = pts => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[2] - pts[i][2]), 0);

  function fusion(ticks) {
    const root = new T.Group(); root.userData.live = true; root.position.set(FUS.x, 0, FUS.z);
    // --- Bauplatz ---
    const site = live(cyl(2.9, 2.95, .06, '#d5dadd', 0, .1, 0, { seg: 48 }), [TR + .5, TR - .5].map(q => torus(q, .012, '#8d989f', 0, .162, 0, { rx: H, seg: 48 })), range(12, i => { const a = i * PI / 6; return [box(.42, .03, .42, '#aab4ba', Math.sin(a) * TR, .16, Math.cos(a) * TR, { ry: a, ...GLATT }), [-.13, .13].map(k => cyl(.03, .03, .02, '#6f7b83', Math.sin(a) * (TR + k), .19, Math.cos(a) * (TR + k), { seg: 6 }))]; }),
      cyl(.62, .68, .26, '#c3cacf', 0, .16, 0, { seg: 28 }), cyl(.5, .5, .03, '#8d989f', 0, .42, 0, { seg: 28 }), range(8, i => cyl(.03, .03, .03, '#6f7b83', Math.sin(i * PI / 4) * .4, .45, Math.cos(i * PI / 4) * .4, { seg: 6 })),
      // Absperrung: Pfosten mit Gurt
      range(8, i => { const a = i * PI / 4 + PI / 8, q = a + PI / 4, R = 3.12, u = [Math.sin(a) * R, .92, Math.cos(a) * R], v = [Math.sin(q) * R, .92, Math.cos(q) * R]; return [cyl(.025, .025, .9, '#59646d', u[0], .1, u[2], { seg: 8 }), cyl(.13, .15, .03, '#59646d', u[0], .1, u[2], { seg: 14 }), cyl(.04, .04, .1, '#59646d', u[0], .92, u[2], { seg: 8 }), i != 7 && box(R * .765, .05, .012, '#7f98a8', (u[0] + v[0]) / 2, .95, (u[2] + v[2]) / 2, { ry: a + PI / 8, ...GLATT })]; }));
    const board = panel(2.3, 1, (c, w, h) => { c.fillStyle = '#f4f6f7'; c.fillRect(0, 0, w, h); c.fillStyle = B12.kuehl; c.fillRect(0, 0, w * .02, h); text(c, 'Fusionskraftwerk', w * .08, h * .34, h * .22, '#2b343b', { a: 'left', max: w * .84 }); text(c, 'Fundament vorbereitet', w * .08, h * .66, h * .14, '#5d6a73', { a: 'left', w: 600, max: w * .84 }); }, 0, 1.15, .035);
    const sig = group(board, live([-.95, .95].map(k => box(.05, 2.1, .05, '#59646d', k, 0, -.03, GLATT)), box(2.36, 1.06, .04, '#59646d', 0, 1.12, 0, GLATT))); sig.position.set(0, .1, -2.5); site.add(sig); root.add(site);

    // --- Reaktor ---
    const re = new T.Group(); root.add(re);
    const base = live(cyl(2.85, 3.05, .3, '#e3e7e9', 0, .1, 0, { seg: 40 }), torus(2.86, .05, '#bfe4f2', 0, .4, 0, { rx: H, seg: 36, ...G }), cyl(2.45, 2.55, .2, '#3b454e', 0, .4, 0, { seg: 36 }), torus(2.3, .035, '#bfe4f2', 0, .62, 0, { rx: H, seg: 40, ...G }),
      range(6, i => { const a = i * PI / 3 + .26; return at(group(box(.55, .5, .4, '#f1f3f4', 0, .4, 0), box(.4, .08, .02, '#86d6a8', 0, .7, .21, G), box(.57, .08, .42, '#66747f', 0, .88, 0)), Math.sin(a) * 2.62, 0, Math.cos(a) * 2.62, a); }));
    const cage = live([TY - .82, TY + .82].map(y => torus(2.35, .09, '#66747f', 0, y, 0, { rx: H, seg: 36 })), torus(1.15, .1, '#c98a5c', 0, TY + 1.02, 0, { rx: H, seg: 32, ...GLATT }));
    const column = live(cyl(.44, .5, 3.6, '#d5dadd', 0, .5, 0, { seg: 20 }), range(9, i => torus(.47, .07, i % 2 ? '#c98a5c' : '#b87748', 0, .8 + i * .34, 0, { rx: H, seg: 12, ...GLATT })), cyl(.72, .5, .3, '#66747f', 0, 3.75, 0, { seg: 20 }), cyl(.5, .72, .18, '#f1f3f4', 0, 4.05, 0, { seg: 20 }), range(6, i => { const a = i * PI / 3; return box(.12, .1, .95, '#aeb7be', Math.sin(a) * .85, 3.35, Math.cos(a) * .85, { ry: a, rx: .3 }); }));
    const ring4 = (R, t, w) => range(14, i => { const a = i * PI / 7; return box(R * .47, t, w, '#f1f3f4', Math.cos(a) * R, Math.sin(a) * R - t / 2, 0, { rz: a + H }); });
    const N = 12, coilG = geo(torus(.95, .13, '#c98a5c', 0, 0, 0, { seg: 18, ...GLATT }), ring4(1.06, .1, .3), box(.34, .5, .5, '#66747f', .1, -1.5, 0), box(.36, .26, .5, '#66747f', 0, .86, 0));
    let clock = 0, on = null; const S = {}; // S: Fortschritt der einzelnen Bauteile
    const coils = swarm(ticks, N, coilG, K.lit, (i, t, d) => { const a = (i + .5) / N * PI * 2, k = S.coil ? S.coil(i) : 0; d.rotation.y = -a; d.position.set(Math.cos(a) * TR, TY - (1 - c01(k)) * 1.5, Math.sin(a) * TR); d.scale.setScalar(Math.max(.0001, k)); }); coils.castShadow = coils.receiveShadow = true;
    const pl = plasma();
    const ringUp = swarm(ticks, 6, new T.TorusGeometry(.62, .035, 4, 20).rotateX(H), add({ color: '#7fe9ff' }), (i, t, d) => { const p = (i / 6 + t * .35) % 1; d.position.y = .7 + p * 3.4; d.scale.setScalar(Math.max(.0001, (S.col || 0) * Math.sin(p * PI))); });
    const sparks = swarm(ticks, 44, new T.OctahedronGeometry(.045), add({ color: '#d6f4ff' }), (i, t, d) => { const a = -t * (1.6 + (i % 5) * .22) + i * 2.399, b = t * 3.1 + i * 1.3, r = .66 + (i % 3) * .07, R = TR + Math.cos(b) * r; d.position.set(Math.cos(a) * R, TY + Math.sin(b) * r, Math.sin(a) * R); d.rotation.y = -a; d.scale.set(1, 1, 3.4).multiplyScalar(Math.max(.0001, S.ign || 0)); });
    const wave = new T.Mesh(new T.RingGeometry(.82, 1, 56).rotateX(-H), add({ color: '#8fe8ff' })), flash = new T.Mesh(new T.SphereGeometry(1, 20, 14), add({ color: '#cfe9ff' })); wave.position.y = .2; flash.position.y = TY; wave.renderOrder = flash.renderOrder = 4;
    const glow = pools([[0, .16, 0, 15, 15, '#7fb6d6', .2], [0, .17, 0, 9, 9, '#b49ad0', .16]]); // Lichtschein auf dem Boden
    const lamp = new T.PointLight('#8fb4ff', 0, 13, 1.5); lamp.position.set(0, 3.2, 1.2);
    re.add(base, cage, column, coils, pl.core, pl.halo, ringUp, sparks, wave, flash, glow); root.add(lamp);

    // --- Bedienpult (bleibt immer stehen) ---
    const pult = live(K.shape([[0, 0], [.6, 0], [.6, .75], [.12, 1.02], [0, 1.02]], 1.5, '#e9ecee', .75, .1, -.3, { ry: -H }), box(1.52, .1, .62, '#3b454e', 0, .1, 0), box(1.52, .03, .02, '#6d9ab3', 0, .72, .31)); pult.position.set(2.55, 0, 2.75); root.add(pult);
    const face = panel(1.36, .46, () => { }, 0, 0, 0), big = panel(8, 2.5, () => { }, 0, 1.75, -13.62, { px: 100 }); big.userData.anzeige = true; // bleibt in js/ultra/raum-b.js stehen
    face.position.set(0, 1.012, .072); face.rotation.x = -1.06; pult.add(face);
    let shown = '';
    const draw = k => { // 0 Bauplatz, 1 fährt hoch, 2 läuft
      if (shown === k) return; shown = k; const col = ['#c3ccd2', '#9fd3ea', '#86d6a8'][k], BG = '#121a21', LI = '#26333e';
      let c = face.userData.canvas, g = c.getContext('2d'), w = c.width, h = c.height; g.fillStyle = BG; g.fillRect(0, 0, w, h); text(g, ['NICHT GEBAUT', 'REAKTOR STARTET', 'REAKTOR LÄUFT'][k], w * .5, h * .3, h * .28, col, { max: w * .88 }); range(9, i => { g.fillStyle = i < [0, 5, 9][k] ? col : LI; g.fillRect(w * (.07 + i * .098), h * .62, w * .07, h * .18); }); face.userData.tex.needsUpdate = true;
      // Große Anzeige: Rackblöcke links und rechts, Reaktor in der Mitte, wie die Halle von oben
      c = big.userData.canvas; g = c.getContext('2d'); w = c.width; h = c.height; g.fillStyle = BG; g.fillRect(0, 0, w, h);
      for (const s of SEITEN) { const X = w * (.5 + s * .335), L = w * .26; text(g, s < 0 ? 'Kühlung' : 'Stromnetz', X, h * .12, h * .085, '#dbe4e9', { w: 600 }); for (let i = 0; i < 8; i++) for (let j = 0; j < 9; j++) { g.fillStyle = (i * 7 + j * 5) % 11 ? '#4f7488' : '#7fb0c6'; g.fillRect(X - L / 2 + j * L / 9, h * (.23 + i * .058), L / 9 - 5, h * .04); }
        g.strokeStyle = LI; g.lineWidth = 2; g.strokeRect(X - L / 2 - 8, h * .2, L + 11, h * .49); g.beginPath(); for (let i = 0; i <= 30; i++) g.lineTo(X - L / 2 + i * L / 30, h * (.84 + .035 * Math.sin(i * .55 + s) + .02 * Math.sin(i * 1.7))); g.strokeStyle = '#9fd3ea'; g.lineWidth = 4; g.stroke(); }
      const X = w * .5, Y = h * .42, R = h * .21; g.lineWidth = h * .05; g.strokeStyle = LI; g.beginPath(); g.arc(X, Y, R, 0, 7); g.stroke(); g.strokeStyle = col; if (k) { g.beginPath(); g.arc(X, Y, R, -H, -H + [0, 3.8, 6.3][k]); g.stroke(); }
      text(g, 'Fusionskraftwerk', X, h * .78, h * .085, '#dbe4e9', { w: 600, max: w * .3 }); text(g, ['noch nicht gebaut', 'startet gerade', 'in Betrieb'][k], X, h * .9, h * .07, col, { w: 600, max: w * .3 }); big.userData.tex.needsUpdate = true;
    };
    draw(0);

    // --- Leitungen ---
    const wire = (c, dz) => SEITEN.map(s => [tube(c, [[s * 1.6, 3.3, FUS.z + dz], [s * 2.6, lineY, FUS.z + dz], [s * busX + dz, lineY, FUS.z + dz]], .05), tube(c, [[s * busX + dz, lineY, ROWS[0]], [s * busX + dz, lineY, TRASSE[3]]], .05), TRASSE.map(z => tube(c, [[s * busX, lineY, z + dz], [s * (RA + .5), lineY, z + dz]], .05))]);
    const wm = new T.MeshBasicMaterial({ vertexColors: true }), wires = new T.Mesh(geo(wire('#8fc6de', -.12), wire('#dfe9ee', .12)), wm); wires.userData.live = true; wm.color.setScalar(.25);
    const drops = new T.Mesh(geo(SEITEN.map(s => TRASSE.map(z => range(NX, i => cyl(.02, .02, .8, '#8fc6de', s * (RI + i * 1.05), 2.22, z, { seg: 6, ...G }))))), wm); drops.userData.live = true;
    const M = 64, lens = paths.map(lenOf), pulses = swarm(ticks, M, new T.SphereGeometry(.035, 8, 6), add({ color: '#9fd8e6' }), (i, t, d) => { const k = i % 8, n = M / 8, L = lens[k], s = ((i >> 3) / n * L + t * 4.2) % L, reach = S.line === undefined ? 0 : S.line * L; const ok = s <= reach && along(paths[k], s, d); d.position.z += d.rotation.y ? 0 : (i & 8 ? .12 : -.12); d.scale.set(3.4, 1, 1).multiplyScalar(ok ? 1 : .0001); });

    ticks.unshift((t, dt, q) => { // läuft vor den Schwärmen
      const f = q.fusion ? 1 : 0;
      if (q.fusion !== undefined || on === null) { if (on !== f) { const start = f && (on === 0 || fusSeen === 0) && !calm(); clock = f ? (start ? 0 : 99) : -1; on = f; if (q.fusion !== undefined) fusSeen = f; } }
      if (f && FUS.ignite) { on = fusSeen = 1; clock = calm() ? 99 : 0; FUS.ignite = false; } // von außen: ROOMS[12].fusion.ignite = true spielt den Aufstart (erneut) ab
      if (on) clock += dt;
      const c = clock, ign = soft((c - 4.2) / 1.3), run = on && ign > 0;
      S.coil = i => on ? pop((c - 1.1 - i * .15) / .7) : 0; S.col = on ? soft((c - 3) / 1) : 0; S.ign = on ? ign : 0; S.line = on ? soft((c - 5) / 2.2) : 0;
      const away = on ? 1 - soft(c / .7) : 1; site.visible = away > .01; site.scale.set(away, away, away); re.visible = !!on;
      base.scale.setScalar(pop((c - .4) / .8)); cage.scale.setScalar(pop((c - 2.9) / .7)); column.scale.set(1, pop((c - .8) / 1.1), 1);
      pl.u.t.value = t % 628.318; pl.u.p.value = S.ign * (1 + .03 * Math.sin(t * 9)); pl.core.visible = pl.halo.visible = run;
      const b = c01((c - 4.3) / 1.5); wave.visible = on && b > 0 && b < 1; wave.scale.setScalar(1 + b * 13); wave.material.opacity = (1 - b) * .9; const e = c01((c - 4.1) / .8); flash.visible = on && e > 0 && e < 1; flash.scale.setScalar(.3 + e * 4.5); flash.material.opacity = Math.sin(e * PI) * .7;
      const beat = .92 + .08 * Math.sin(t * 3.1); glow.material.opacity = S.ign * beat; glow.visible = run; lamp.intensity = S.ign * beat * .45 + (flash.visible ? flash.material.opacity * 2 : 0); wm.color.setScalar(.25 + .75 * S.line * beat);
      draw(!on ? 0 : c < 5.6 ? 1 : 2);
    });
    root.userData.teile = { site, re, base, cage, column, coils, pl, ringUp, sparks, wave, glow, lamp, pult, face }; // für js/ultra/fusion.js
    return [root, big, wires, drops, pulses];
  }

  const platz12 = seed => desk({ top: '#eef0f1', leg: B12.dunkel, acc: '#8b9ca7', scr: B12.anzeige, n: 3, w: 2.3, seed });
  room(12, {
    size: [36, 28], bg: '#c3ccd3', sky: '#f8fafc', ground: '#b4bcc3', hemi: .66, sun: { color: '#fffaf2', int: .46, pos: [8, 14, 8] }, rackType: 'cabinet', fusion: FUS,
    racks: ROWS.flatMap(z => [...row(NX, -RA, z, 1.05, 0), ...row(NX, RI, z, 1.05, 0)]),
    items: [
      [null, FUS.x, FUS.z, 0, 7, 7],
      // Leitstand: sechs gleiche Arbeitsplätze vor der großen Anzeige
      ...[-3.2, 0, 3.2].flatMap((k, i) => [[platz12(61 + i * 7), k, -12.2, 0, 2.3, .8], [platz12(64 + i * 7), k, -9.7, 0, 2.3, .8]]),
      // Technikräume hinter Glas: links Batterien, rechts Kältetechnik
      ...[-1, 1].flatMap(s => [[() => glasfront(9), s * 13.3, -10.2, 0, 9, .16], [() => glasfront(3.6), s * 8.8, -12.05, H, 3.6, .16]]),
      [batterien, -15.4, -13.1, 0, 4, .9], [batterien, -11.2, -13.1, 0, 4, .9], [tank, 10.6, -12.6, 0, 1.7, 1.7], [tank, 12.6, -12.6, 0, 1.7, 1.7], [tank, 14.6, -12.6, 0, 1.7, 1.7], [pumpe, 16.7, -12.4, H, 1.5, .9],
      // Klimaschränke an der linken Wand, mittig zu den Rackreihen
      ...[-6.4, -2.4, 1.6, 5.6].map(k => [MB.klima(B12.kuehl), -17.4, k, H, 1.8, .85]),
      // Eingang mit Personenschleuse und Empfang
      [stahltuer, -17.9, 10.6, H, 2, 1.4], [schleuse, -13.6, 10.6, H, 1.95, 1.95], [() => glasfront(1.5), -13.6, 8.85, H, 1.5, .16], [() => glasfront(2.3), -13.6, 12.75, H, 2.3, .16], [reception, -10.6, 10.6, -H, 2.6, 1.2],
      [sitzecke, 13.4, 11, 0, 3.8, 2.8],
      ...[[-7.6, -13.2], [7.6, -13.2], [-10.6, 13.2], [10.6, 13.2]].map(([a, b]) => [plant({ s: 1.1, pot: '#f1f3f4' }), a, b, 0, .5, .5]),
    ],
    stations: [{ x: FUS.x + 2.5, z: FUS.z + 4, ry: PI, act: 'type' }, { x: FUS.x - 1.4, z: FUS.z + 3.95, ry: PI, act: 'inspect' }, { x: FUS.x - 4, z: FUS.z + .4, ry: H, act: 'inspect' }, { x: -3.2, z: -11.3, ry: PI, act: 'type' }, { x: 0, z: -11.3, ry: PI, act: 'type' }, { x: 3.2, z: -11.3, ry: PI, act: 'type' }, { x: 0, z: -8.8, ry: PI, act: 'type' }, { x: -13, z: -9.5, ry: PI, act: 'inspect' }, { x: 13, z: -9.5, ry: PI, act: 'inspect' }, { x: -16.4, z: 1.6, ry: -H, act: 'inspect' }, { x: -9.6, z: 10.6, ry: -H, act: 'type' }, { x: 11.2, z: 9.4, ry: .8, act: 'drink' }, { x: 5, z: 9.6, ry: -.6, act: 'phone' }, { x: -4.4, z: 9.4, ry: .8, act: 'carry' }],
    cat: { x: 4, y: .77, z: -9.75 },
    make(ticks) {
      const W = 36, d = 28, z = -d / 2, x = -W / 2, h = 5.4, hw = 4.4, rock = ['#8f9093', '#97989b', '#8a8b8f', '#939497'], ST = B12.stahl, DU = B12.dunkel;
      const bump = (u, v, q) => .1 + q() * .45, wz = facet(W + 1.6, h, 24, 5, rock, bump, 9), wx = facet(d + 1.6, h, 19, 5, rock, bump, 21); wz.position.set(-.8, h / 2, z - .75); wx.position.set(x - .75, h / 2, 0); wx.rotation.y = H;
      const kz = facet(W + 3.4, 2.6, 26, 3, rock, (u, v, q) => q() * .35, 5), kx = facet(2.6, d + .6, 3, 20, rock, (u, v, q) => q() * .35, 7); kz.rotation.x = kx.rotation.x = -H; kz.position.set(-1.6, h, z - 1.9); kx.position.set(x - 1.9, h, .1);
      // Doppelboden: Kaltgänge etwas dunkler, heller Umgang, dunklere Zone um den Reaktor
      const tc = new T.Color(), feld = [[], []]; for (let i = 0; i < W; i++) for (let k = 0; k < d; k++) { const a = x + .5 + i, b = z + .5 + k, gang = Math.floor((b - ROWS[0]) / 2), kalt = Math.abs(a) > 5 && Math.abs(a) < 15 && gang >= 0 && gang < 7 && gang % 2 == 0, um = Math.abs(a) < 4 && Math.abs(b - FUS.z) < 4.2; feld[+kalt].push([a, b, kalt ? '#d3e0e7' : um ? '#ced5d9' : (i + k) % 2 ? '#e6eaec' : '#e9edef']); }
      const tiles = feld.map((L, q) => { const g = q ? .97 : .8, m = new T.InstancedMesh(new T.PlaneGeometry(g, g).rotateX(-H), new T.MeshLambertMaterial(), L.length); m.userData.live = m.userData.boden = true; m.receiveShadow = true; L.forEach(([a, b, c], i) => { D.position.set(a, 0, b); D.rotation.set(0, 0, 0); D.scale.setScalar(.975 / g); D.updateMatrix(); m.setMatrixAt(i, D.matrix); m.setColorAt(i, tc.set(c)); }); return m; }); // bis .8 m Kantenlänge gibt js/mapart.js kein Lochmuster, es bleibt also den Kaltgängen vorbehalten
      const tl = RL + .8, tray = q => SEITEN.map(s => [[-.27, .27].map(k => box(tl, .09, .03, ST, s * (RM - .1), 2.6, q + k)), range(10, i => box(.04, .025, .54, ST, s * (RI - .5 + i * 1.09), 2.6, q)), range(3, i => cyl(.034, .034, tl, ['#59646d', '#7f98a8', '#3f4a53'][i], s * (RM - .1), 2.65 - tl / 2, q - .12 + i * .12, { rz: H, seg: 6 })), [0, 4.2, 8.4].map(k => [box(.05, .75, .05, ST, s * (RI + k), 2.2, q + .27), box(.07, .05, .5, DU, s * (RI + k), 2.94, q)])]);
      const rib = (a, b, ry) => at(group(box(.42, h - .3, .26, DU, 0, 0, 0), box(.6, .28, .4, '#59646d', 0, 0, .05)), a, 0, b, ry);
      const wall = (len, a, b, ry) => at(group(box(len, hw, .3, B12.wand, 0, 0, 0), box(len, .3, .02, DU, 0, 0, .16), box(len, .16, .4, DU, 0, hw, 0), box(len, .035, .03, '#e8f5fb', 0, hw - .12, .17, G), box(len, .02, .02, B12.fuge, 0, 2.3, .152), range(Math.floor(len / 2.4), i => box(.025, hw - .3, .02, B12.fuge, -len / 2 + (len % 2.4) / 2 + 1.2 + i * 2.4, .3, .152))), a, 0, b, ry);
      return [
        // Fels: nur ein schmaler Streifen über den Paneelen
        wz, wx, box(W + 3.2, h, 2.4, '#85868a', -1.5, 0, z - 1.95), box(2.4, h, d + .4, '#85868a', x - 1.95, 0, 0), kz, kx, box(W + 1.2, .8, d + 1.2, '#7c7e82', -.4, -1.9, -.4),
        // Doppelboden mit offener Schnittkante
        ...tiles, box(W, .03, d, '#b9c1c7', 0, -.05, 0), box(W - .6, .7, d - .6, '#2a3239', -.3, -.8, -.3), box(W + .1, .2, d + .1, '#59646d', 0, -1.05, 0), range(25, i => box(.08, .8, .08, '#c9cfd3', x + .06 + i * (W - .12) / 24, -.85, d / 2 - .07)), range(20, i => box(.08, .8, .08, '#c9cfd3', W / 2 - .07, -.85, z + .1 + i * (d - .2) / 19)),
        range(3, i => [box(W - .1, .07, .07, ['#7f98a8', '#59646d', '#aeb7be'][i], 0, -.75 + i * .16, d / 2 - .24), box(.07, .07, d - .1, ['#7f98a8', '#59646d', '#aeb7be'][i], W / 2 - .24, -.75 + i * .16, 0)]),
        // Glatte Hallenwände mit schmalen Stützen
        wall(W, 0, z - .1, 0), wall(d, x - .1, 0, H), [-17.7, -8.8, 8.8, 17.7].map(k => rib(k, z + .1, 0)), [-8.4, 7.6].map(k => rib(x + .1, k, H)),
        box(8.3, 2.8, .14, '#1d252c', 0, 1.6, z + .22, GLATT), box(8.3, .04, .16, B12.kuehl, 0, 1.56, z + .22, GLATT),
        SEITEN.map(s => sign(2.2, .34, null, '#5d6a73', s < 0 ? 'Notstrom' : 'Kälteanlage', s * 13.3, 3.1, z + .07, { alpha: true, f: .8 })),
        // Kaltgänge: Portale an beiden Enden jedes Blocks
        [0, 2, 4, 6].map(k => ROWS[k] + 1).map(q => SEITEN.map(s => [s * (RI - .62), s * (RA + .62)].map(a => portal(q).translateX(a)))),
        TRASSE.map(tray), SEITEN.map(s => [[-.28, .28].map(k => box(.04, .1, 15.4, ST, s * busX + k, 2.9, -.4)), range(19, i => box(.6, .03, .05, ST, s * busX, 2.9, -7.9 + i * .83)), [-.28, .28].map(k => box(1.9, .1, .04, ST, s * 3.35, 2.9, FUS.z + k)), range(2, i => box(.05, .03, .6, ST, s * (2.9 + i * .7), 2.9, FUS.z)), [-8.3, 7.5].map(b => [cyl(.06, .06, 2.9, DU, s * busX, 0, b, { seg: 10 }), cyl(.17, .17, .04, DU, s * busX, 0, b, { seg: 16 })])]),
        // Fundament der Fusion: ein ruhiger Ring als Grenze
        cyl(3.42, 3.46, .1, '#c3cacf', FUS.x, 0, FUS.z, { seg: 56 }), range(72, i => { const a = i * PI / 36; return box(.292, .01, .1, '#d9b23c', FUS.x + Math.sin(a) * 3.3, .098, FUS.z + Math.cos(a) * 3.3, { ry: a }); }),
        // Laufweg vom Eingang durch die Halle
        [7.75, 8.85].map(q => box(29.2, .01, .07, '#9fb2bd', 1, .001, q)),
        fans(ticks, [-7.4, -4.4, -1.4, 1.6, 4.6, 7].map(k => [x + .3, 3.2, k, H]).sort((a, b) => Math.abs(a[2]) - Math.abs(b[2])), .4, '#59646d', '#c9d1d6'), fusion(ticks),
        pools(SEITEN.flatMap(s => [[s * RM, .02, -.4, 13, 17, '#cfe6f2', .12], [s * 13.3, .02, -12, 9, 4, '#cfe6f2', .16]]).concat([[0, 3, z + .3, 12, 5, '#cfe6f2', .16, 'z'], [0, .02, -10.8, 11, 6, '#fff3de', .14], [-14, .02, 10.6, 8, 6, '#fff3de', .16], [13.4, .02, 11, 6, 5, '#fff3de', .16]])),
      ].flat(9);
    }
  });
  window.RaumB = { MB, box, cyl, ball, torus, shape, at, panel, group, PI, H, G, F, GL, rng, range, live, geo, disc, KABEL, row, swarm, fans, pools, facet, ground, text, sign, room, screen, mug, desk, chair, plant, sofa, lamp, crate, pallet, barrel, cone, stripes, tube, walls, city }; // Werkzeuge für rooms-c.js und rooms-d.js
})();
