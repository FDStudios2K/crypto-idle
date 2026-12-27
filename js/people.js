/* Menschen: People.make() = eine Figur mit Skelett und echtem Gang, People.crowd() = instanzierte Passanten.
   Füße: Jeder Fuß steht an einem festen Bodenpunkt, bis er abhebt (Fuß-IK). Darum gleitet nichts, auch nicht beim Anlaufen, Anhalten und Drehen.
   Der Aufrufer bewegt nur group.position und group.rotation.y, der Rest ergibt sich aus der tatsächlichen Bewegung. Blick nach +z, links = +x. */
const People = (() => {
  const T = THREE, PI = Math.PI, clamp = (v, a, b) => v < a ? a : v > b ? b : v, damp = (k, dt) => 1 - Math.exp(-k * dt), smooth = x => (x = clamp(x, 0, 1), x * x * (3 - 2 * x)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), frac = x => x - Math.floor(x), mixn = (a, b, t) => a + (b - a) * t;

  // ================= Skelett (Ruhelage, Maße in Metern bei 1,72 m Körpergröße) =================
  const HIP = .875, KNEE = .462, ANK = .078, L1 = HIP - KNEE, L2 = KNEE - ANK, LEG = L1 + L2, HX = .088, SHX = .166, SHY = 1.355, A1 = .272, A2 = .238, CHY = 1.17, HEEL = -.062, BALL = .122;
  const DEF = [['pelvis', '', 0, .93, 0], ['spine', 'pelvis', 0, 1.03, 0], ['chest', 'spine', 0, CHY, 0], ['neck', 'chest', 0, 1.425, -.008], ['head', 'neck', 0, 1.495, .004], ['eyes', 'head', 0, 1.6, .085]];
  for (const [s, q] of [['L', 1], ['R', -1]]) DEF.push(['arm' + s, 'chest', q * SHX, SHY, -.005], ['fore' + s, 'arm' + s, q * SHX, SHY - A1, -.005], ['hand' + s, 'fore' + s, q * SHX, SHY - A1 - A2, -.005], ['leg' + s, 'pelvis', q * HX, HIP, 0], ['shin' + s, 'leg' + s, q * HX, KNEE, 0], ['foot' + s, 'shin' + s, q * HX, ANK, 0], ['toe' + s, 'foot' + s, q * HX, .02, BALL]);
  const HY = SHY - A1 - A2, INHAND = ['wrench', 'cup', 'phone', 'can', 'gauge', 'radio', 'pen'], ONCHEST = { tablet: [0, 1.09, .33], card: [0, 1.07, .36], broom: [-.1, 1.2, .27], plan: [0, 1.1, .35], box: [0, 1.06, .36], clip: [.03, 1.09, .32] };
  for (const t of INHAND) DEF.push([t, 'handR', -SHX + .012, HY - .085, .022]);
  for (const t in ONCHEST) DEF.push([t, 'chest', ...ONCHEST[t]]);
  const BI = {}, POS = {}; DEF.forEach((d, i) => { BI[d[0]] = i; POS[d[0]] = d.slice(2); });
  const TOOLS = [...INHAND, ...Object.keys(ONCHEST)];

  // ================= Körperbau =================
  const M4 = new T.Matrix4(), QQ = new T.Quaternion(), EE = new T.Euler(), VA = new T.Vector3(), VB = new T.Vector3();
  class Body { // sammelt Teile in eine indizierte Geometrie; Farbe als Name aus der Palette ('top', 'top*.8') oder als Hexwert
    constructor(pal, lo) { this.pal = pal; this.lo = lo; this.P = []; this.N = []; this.C = []; this.S = []; this.I = []; this.J = []; this.W = []; this.n = 0; }
    col(c) { const [k, f] = String(c).split('*'), slot = ['', 'top', 'leg', 'skin', 'hair'].indexOf(k), v = new T.Color(this.pal[k] || k); if (f) v.multiplyScalar(+f); return { v, slot: Math.max(0, slot), f: +f || 1 }; }
    vert(x, y, z, nx, ny, nz, c, b0, b1 = 0, w1 = 0) { this.P.push(x, y, z); this.N.push(nx, ny, nz); this.C.push(c.v.r, c.v.g, c.v.b); this.S.push(c.slot, c.f); this.J.push(b0, b1, 0, 0); this.W.push(1 - w1, w1, 0, 0); return this.n++; }
    // Schlauch aus Ringen {x,y,z,a,b,c,w:[bone,bone2,w2],e}: a = halbe Breite, b = halbe Tiefe, e = Form (2 = Ellipse, größer = kantiger)
    loft(rings, seg, o = {}) {
      if (this.lo) seg = Math.max(5, Math.round(seg * .58)); const ax = o.axis || 'y', R = rings.length, pos = [], idx = [], st = this.n;
      for (const r of rings) for (let i = 0; i < seg; i++) { const t = i / seg * 2 * PI, e = 2 / (r.e || o.e || 2), ct = Math.cos(t), sn = Math.sin(t), u = Math.sign(ct) * Math.abs(ct) ** e * r.a, v = Math.sign(sn) * Math.abs(sn) ** e * (v => v)(sn < 0 && r.b2 ? r.b2 : r.b); if (ax == 'y') pos.push([(r.x || 0) + u, r.y, (r.z || 0) + v]); else pos.push([(r.x || 0) + u, r.y + v, r.z]); }
      const f = ax == 'y' ? 1 : -1, up = Math.sign((ax == 'y' ? rings[R - 1].y - rings[0].y : rings[R - 1].z - rings[0].z)) * f; const tri = (a, b, c) => up > 0 ? idx.push(a, c, b) : idx.push(a, b, c);
      for (let k = 0; k < R - 1; k++) { if (rings[k].cut) continue; for (let i = 0; i < seg; i++) { const j = (i + 1) % seg, a = k * seg + i, b = k * seg + j, c = a + seg, d = b + seg; tri(a, b, c); tri(b, d, c); } }
      for (const k of [0, R - 1]) if (Math.min(rings[k].a, rings[k].b) < .012) { const o0 = k * seg; for (let i = 1; i < seg - 1; i++) k ? tri(o0, o0 + i, o0 + i + 1) : tri(o0, o0 + i + 1, o0 + i); }
      const nor = pos.map(() => new T.Vector3()); for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]]; VA.set(pos[b][0] - pos[a][0], pos[b][1] - pos[a][1], pos[b][2] - pos[a][2]); VB.set(pos[c][0] - pos[a][0], pos[c][1] - pos[a][1], pos[c][2] - pos[a][2]); VA.cross(VB); nor[a].add(VA); nor[b].add(VA); nor[c].add(VA); }
      let k = 0; for (const r of rings) { const c = this.col(r.c || o.c), w = r.w || o.w; for (let i = 0; i < seg; i++, k++) { const n = nor[k].normalize(); this.vert(...pos[k], n.x, n.y, n.z, c, BI[w[0]], w[1] ? BI[w[1]] : 0, w[1] ? w[2] : 0); } }
      for (const i of idx) this.I.push(st + i); return this;
    }
    // starre Grundform an einem Knochen, Maße absolut in Ruhelage (oder mit rel an den Knochen gehängt)
    add(g, c, bone, x, y, z, o = {}) {
      if (!g.index) { const n = g.attributes.position.count; g.setIndex([...Array(n).keys()]); } const q = this.col(c), s = o.s || [1, 1, 1], B = o.rel ? POS[bone] : [0, 0, 0]; EE.set(o.rx || 0, o.ry || 0, o.rz || 0); M4.compose(VA.set(x + B[0], y + B[1], z + B[2]), QQ.setFromEuler(EE), VB.set(...s)); g.applyMatrix4(M4);
      const st = this.n, P = g.attributes.position, N = g.attributes.normal, w = o.w; for (let i = 0; i < P.count; i++) this.vert(P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i), q, BI[bone], w ? BI[w[0]] : 0, w ? w[1] : 0); const I = g.index.array; for (let i = 0; i < I.length; i++) this.I.push(st + I[i]); g.dispose(); return this;
    }
    box(w, h, d, c, b, x, y, z, o) { return this.add(new T.BoxGeometry(w, h, d), c, b, x, y, z, o); }
    cyl(a, b2, h, c, b, x, y, z, o = {}) { return this.add(new T.CylinderGeometry(a, b2, h, o.seg || (this.lo ? 6 : 12)), c, b, x, y, z, o); }
    ball(r, c, b, x, y, z, o = {}) { const n = this.lo ? 6 : o.seg || 10; return this.add(new T.SphereGeometry(r, n, Math.ceil(n * .7)), c, b, x, y, z, o); }
    ring(r, t, c, b, x, y, z, o = {}) { return this.add(new T.TorusGeometry(r, t, this.lo ? 3 : 5, this.lo ? 8 : 14, o.arc || PI * 2), c, b, x, y, z, o); }
    geo() { const g = new T.BufferGeometry(), F = (k, a, n) => g.setAttribute(k, new T.BufferAttribute(new Float32Array(a), n)); F('position', this.P, 3); F('normal', this.N, 3); F('color', this.C, 3); F('slot', this.S, 2); F('skinWeight', this.W, 4); g.setAttribute('skinIndex', new T.BufferAttribute(new Uint16Array(this.J), 4)); g.setIndex(this.I); return g; }
  }
  // Kopfform: Höhe -> halbe Breite, halbe Tiefe, Mitte in z
  const HEAD = [[1.462, .022, .024, .062], [1.468, .038, .04, .05], [1.486, .055, .064, .032], [1.515, .068, .083, .016], [1.55, .076, .091, .009], [1.59, .08, .094, .006], [1.63, .0805, .095, .002], [1.665, .075, .089, -.002], [1.695, .06, .072, -.005], [1.714, .037, .045, -.006], [1.722, .008, .01, -.006]];
  const headAt = y => { let i = 0; while (i < HEAD.length - 2 && HEAD[i + 1][0] < y) i++; const a = HEAD[i], b = HEAD[i + 1], t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1); return [1, 2, 3].map(k => mixn(a[k], b[k], t)); };
  // Haar: Schale über dem Schädel, line(a) = untere Kante je Richtung (a = 0 vorn, PI hinten), thick(a, v) = Dicke
  function hairShell(B, line, thick, c = 'hair', bone = 'head') {
    const seg = B.lo ? 10 : 22, V = B.lo ? 4 : 8, st = B.n, pos = [], idx = [];
    for (let k = 0; k <= V; k++) for (let i = 0; i < seg; i++) { const a = i / seg * 2 * PI, v = k / V, y0 = line(Math.abs(wrap(a))), y = y0 + (1.718 - y0) * Math.sin(v * PI / 2) ** 1.1, h = headAt(Math.max(y, 1.51)), t = k == 0 ? -.004 : thick(Math.abs(wrap(a)), v, a); pos.push([Math.sin(a) * (h[0] + t), y + (v > .5 ? t * (v - .5) * 1.7 : 0), h[2] + Math.cos(a) * (h[1] + t)]); }
    const top = pos.length; pos.push([0, 1.722 + thick(0, 1, 0), -.006]); for (let k = 0; k < V; k++) for (let i = 0; i < seg; i++) { const j = (i + 1) % seg, a = k * seg + i, b = k * seg + j; idx.push(a, b, a + seg, b, b + seg, a + seg); } for (let i = 0; i < seg; i++) idx.push(V * seg + i, V * seg + (i + 1) % seg, top);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos.flat()), 3)); g.setIndex(idx); g.computeVertexNormals(); B.add(g, c, bone, 0, 0, 0); void st;
  }
  const curve = (...p) => a => { const x = a / PI * (p.length - 1), i = Math.min(p.length - 2, Math.floor(x)); return mixn(p[i], p[i + 1], smooth(x - i)); }; // Stützwerte von vorn nach hinten

  const SKIN = ['#f3c3a0', '#e0a47c', '#b9784f', '#82513a', '#f8d5bb', '#a5663f'], HAIR = ['#4a2c1c', '#1f1a1e', '#b9813e', '#7a3420', '#d9b56c', '#3a2620', '#8c8886'];
  // Rolle 0 = eigene Figur, 1..8 = E.STAFF: Praktikant, Technikerin, Testerin, Kältetechniker, Traderin, Elektriker, Security, Managerin; 9 = Paketbote; 10/11 = Passant/Passantin
  const FEM = [0, 0, 1, 1, 0, 1, 0, 0, 1, 0, 0, 1], TOP = ['#f0713a', '#efe6d4', '#f2c14e', '#f6f8fb', '#2f6fc4', '#6c3f96', '#3d68a4', '#23262e', '#c2334a', '#e8a222', '#ffffff', '#ffffff'], LEGC = ['#3a5488', '#46618f', '#3b434f', '#4a6484', '#2a62ae', '#3a2a50', '#33415c', '#1b1d24', '#2c2430', '#5a3c26', '#ffffff', '#ffffff'], SHOE = ['#f2f2f0', '#c94a40', '#4a3524', '#eceff3', '#23262d', '#2a1c2c', '#8a5c30', '#111216', '#241018', '#3a281c', '#3a3536', '#4a3c3c'];
  const hairFor = (skin, n) => ['#b9784f', '#82513a', '#a5663f'].includes(skin) ? ['#1f1a1e', '#3a2620', '#2a1f1c'][n % 3] : HAIR[n % 7];
  function build(role, seed, lo, style) {
    const fem = FEM[role], suit = role == 0 && style == 2, shirt = role == 0 && style == 1, pal = { top: suit ? '#29344f' : shirt ? '#e9eff8' : TOP[role], leg: suit ? '#29344f' : shirt ? '#3b475f' : LEGC[role], skin: role ? role > 9 ? '#ffffff' : SKIN[(seed * 5 + role * 2 + 1) % 6] : '#f3c3a0', hair: role ? role > 9 ? '#ffffff' : hairFor(SKIN[(seed * 5 + role * 2 + 1) % 6], seed * 3 + role * 4) : '#6b3b20', shoe: suit ? '#17120f' : SHOE[role] };
    const B = new Body(pal, lo), wd = 1 + ((seed * 37 + role * 13) % 7 - 3) * (role ? .02 : 0), sh = (fem ? .92 : 1.03) * wd, wa = (fem ? .9 : 1.02) * wd, hp = (fem ? 1.04 : .96) * wd, coat = role == 3, over = role == 4, jacket = suit || role == 5 || role == 8 || role == 9 || coat;
    // ----- Beine und Schuhe -----
    for (const [s, q] of [['L', 1], ['R', -1]]) {
      const x = q * HX, l = 'leg' + s, k = 'shin' + s, f = 'foot' + s, t = 'toe' + s, slim = fem ? .93 : 1, cuff = role == 4 || role == 2 || role == 6 ? 1.12 : 1;
      B.loft([[.955, .03, .03, .0], [.94, .062, .066, .003], [.9, .08 * hp, .101, .0], [.84, .0815 * hp, .099, .0], [.76, .078 * hp, .086, .002], [.66, .07, .075, .003], [.56, .062, .066, .003], [.505, .0575, .061, .004, .25], [.462, .056, .06, .006, .5], [.42, .0555, .059, .001, .75], [.36, .0565, .062, -.006, 1], [.27, .0535, .058, -.006, 1], [.17, .0485 * cuff, .051 * cuff, -.002, 1], [.1, .0475 * cuff, .051 * cuff, .002, 1], [.082, .046 * cuff, .05 * cuff, .002, 1], [.084, .03, .034, .002, 1]].map(([y, a, b, z, w]) => ({ x, y, z, a: a * slim, b: b * slim, w: w === undefined ? [l] : [l, k, w] })), 12, { c: 'leg' });
      const sole = role == 0 && !suit || role == 1 || role == 3 ? '#ffffff' : 'shoe*.6'; // Schuh: Ringe von der Ferse zur Spitze, vorn am Zehenknochen
      B.loft([[-.085, .02, .012, .035], [-.08, .032, .03, .044], [-.05, .038, .044, .052], [-.01, .039, .049, .056], [.03, .039, .042, .05], [.075, .044, .033, .04], [.115, .047, .0275, .0345, .5], [.15, .045, .0245, .032, 1], [.182, .033, .02, .029, 1], [.198, .012, .01, .024, 1]].map(([z, a, b, y, w]) => ({ x: x + q * .004, y, z, a: a * slim, b, w: w ? [f, t, w] : [f] })), 10, { axis: 'z', c: 'shoe', e: 2.4 });
      B.loft([[-.09, .02, .008], [-.082, .034, .012], [-.02, .041, .012], [.06, .046, .012], [.115, .05, .012, .5], [.16, .046, .012, 1], [.194, .028, .011, 1], [.204, .01, .007, 1]].map(([z, a, b, w]) => ({ x: x + q * .004, y: .013, z, a: a * slim, b, w: w ? [f, t, w] : [f] })), 8, { axis: 'z', c: sole, e: 4 });
      if (!lo && sole == '#ffffff') B.box(.05, .008, .05, '#dfe3e8', f, x, .087, .05, { rx: .5 });
    }
    // ----- Becken und Rumpf -----
    B.loft([[.79, .05, .055, 0], [.8, .09 * hp, .075, -.004], [.835, .145 * hp, .096, -.006], [.89, .163 * hp, .111, -.006], [.95, .152 * hp, .108, -.003], [1.03, .136 * wa, .098, 0]].map(([y, a, b, z], i) => ({ y, z, a, b, w: i > 4 ? ['pelvis', 'spine', .5] : ['pelvis'] })), 18, { c: over ? 'top' : 'leg', e: 2.3 });
    const bu = fem ? .014 : 0, hem = coat ? .6 : jacket ? .845 : over ? .97 : .9, loose = jacket ? 1.07 : role == 0 && !shirt ? 1.09 : role == 1 ? 1.05 : 1.02, tc = role == 2 ? '#f2c14e' : 'top';
    const tw = y => y < .97 ? ['pelvis', 'spine', smooth((y - .88) / .16) * .5] : y < 1.1 ? ['pelvis', 'spine', .5 + smooth((y - .97) / .13) * .5] : ['spine', 'chest', smooth((y - 1.08) / .14)], tor = [];
    if (coat) for (const [y, a, b] of [[.6, .178, .138], [.7, .176, .134], [.8, .172, .128]]) tor.push({ y, z: -.004, a: a * hp, b, w: ['pelvis'] });
    tor.push(...[[coat ? .88 : hem, .162 * hp, .118, -.004], [coat ? .9 : hem + .015, .164 * hp, .12, -.004], [.96, .152 * (hp + wa) / 2, .111, -.002], [1.03, .14 * wa, .103, 0], [1.1, .144 * (wa + sh) / 2, .108, .002], [1.18, .158 * sh, .117 + bu, .004 + bu * .6], [1.26, .17 * sh, .121 + bu * .8, .002 + bu * .5], [1.31, .174 * sh, .113, -.002], [1.35, .17 * sh, .1, -.006], [1.385, .152 * sh, .084, -.01], [1.412, .118 * sh, .07, -.012], [1.432, .08, .06, -.012], [1.446, .058, .054, -.01]].filter(r => r[0] >= hem).map(([y, a, b, z]) => ({ y, z, a: a * (y < 1.38 ? loose : 1), b: b * (y < 1.38 ? loose : 1), w: tw(y) })));
    B.loft(tor, 20, { c: tc, e: 2.35 }); if (hem > .85 && !over) B.loft([{ y: hem - .002, a: .1, b: .07, w: tw(hem) }, { y: hem, a: .162 * hp * loose, b: .118 * loose, z: -.004, w: tw(hem) }], 20, { c: tc + '*.7', e: 2.35 });
    // ----- Hals und Kopf -----
    B.loft([[1.4, .05, .052, -.012, 0], [1.44, .046 - bu * .3, .05 - bu * .3, -.008, .1], [1.48, .044 - bu * .3, .05 - bu * .3, .002, .9], [1.53, .045, .052, .0, 1]].map(([y, a, b, z, w]) => ({ y, z, a, b, w: w < .5 ? ['chest', 'neck', w * 5] : ['neck', 'head', (w - .4) * 1.2 > .7 ? 1 : .5] })), 10, { c: 'skin*.93' });
    B.loft(HEAD.map(([y, a, b, z]) => ({ y, z, a: a * (y < 1.53 ? fem ? .93 : 1.05 : 1), b, w: ['head'] })), 18, { c: 'skin', e: 2.15 });
    if (!lo) {
      B.loft([[.09, .005, .008, 1.607], [.099, .0085, .012, 1.592], [.109, .0125, .012, 1.574], [.113, .008, .008, 1.571], [.114, .001, .001, 1.571]].map(([z, a, b, y]) => ({ y, z, a, b, w: ['head'] })), 8, { axis: 'z', c: 'skin*.95' }); // Nase
      for (const s of [-1, 1]) { B.ball(.02, 'skin*.92', 'head', s * .08, 1.585, -.006, { s: [.4, 1.25, .85], ry: s * .35, seg: 8 }); B.box(.03, .0065, .008, role > 9 ? 'hair*.7' : 'hair*.75', 'head', s * .034, 1.633, .092, { rz: -s * .1, ry: s * .3 }); }
      B.box(.036, .006, .006, fem ? '#b8484a' : '#94504a', 'head', 0, 1.527, .0945); B.box(.026, .005, .006, fem ? '#c85c5c' : 'skin*.82', 'head', 0, 1.5205, .093);
    }
    for (const s of [-1, 1]) { B.ball(.0135, '#fbf7f2', 'eyes', s * .033, 1.602, .0825, { s: [1.05, .82, .6], ry: s * .28, seg: 8 }); B.ball(.0078, ['#3b2a20', '#35506a', '#3f5a3a'][(seed + role) % 3], 'eyes', s * .0325, 1.602, .0885, { s: [1, 1.1, .6], seg: 6 }); }
    // ----- Arme und Hände -----
    const bare = role == 1 || role == 2 || role == 10 && 1, glove = role == 4 ? '#e8b92e' : 'skin', sl = jacket ? 1.1 : role == 0 && !shirt ? 1.14 : 1, thin = (fem ? .9 : 1.02) * (.5 + wd / 2);
    for (const [s, q] of [['L', 1], ['R', -1]]) {
      const x = q * SHX, a = 'arm' + s, f = 'fore' + s, h = 'hand' + s, z = -.005, U = [[1.41, .006, .007], [1.406, .022, .026], [1.392, .039, .044], [1.365, .051, .056], [1.325, .054, .059], [1.25, .0485, .0525]], E1 = [[1.165, .0445, .0475], [1.12, .043, .046, .25], [1.083, .0425, .046, .5], [1.05, .0425, .0455, .75], [1.0, .042, .0445, 1]], F = [[.93, .0375, .0395, 1], [.865, .0335, .035, 1], [.842, .033, .035, 1]];
      const mk = (L, c, k) => L.map(([y, u, v, w]) => ({ x, y, z, a: u * k * thin, b: v * k * thin, c, w: w === undefined ? [a] : [a, f, w] })), inner = { x, y: .846, z, a: .02, b: .02, c: 'skin', w: [f] };
      if (bare) { const last = U[U.length - 1]; B.loft(mk(U, role == 10 ? 'top' : tc, 1.06), 12); B.loft([...mk([[last[0] + .01, last[1] * 1.05, last[2] * 1.05], [last[0], .03, .03]], role == 10 ? 'top*.8' : tc + '*.8', 1)], 12); B.loft(mk([[1.27, .042, .046], ...E1, ...F], 'skin', .92), 12); }
      else { B.loft([...mk([...U, ...E1, ...F], tc, sl), { ...inner, c: tc + '*.7' }], 12); if (suit || role == 5 || role == 8) B.loft([[.852, .036, .038], [.83, .034, .036]].map(([y, u, v]) => ({ x, y, z, a: u, b: v, w: [f] })), 10, { c: '#ffffff' }); }
      if (role == 4) B.loft([[.88, .042, .046], [.85, .043, .047], [.825, .032, .036]].map(([y, u, v]) => ({ x, y, z, a: u, b: v, w: [f] })), 10, { c: glove });
      // Hand: Handfläche nach innen, Finger locker gebeugt
      B.loft([[.885, .022, .029, 0, [f]], [.862, .02, .028, 0, [f, h, .5]], [.84, .021, .034, .003, [h]], [.805, .022, .042, .006, [h]], [.782, .0215, .041, .009, [h]], [.755, .019, .037, .016, [h], -.005], [.728, .0165, .033, .026, [h], -.014], [.712, .012, .024, .033, [h], -.021], [.708, .004, .008, .034, [h], -.022]].map(([y, u, v, dz, w, dx = 0]) => ({ x: x + q * dx, y, z: z + dz, a: u * (fem ? .9 : 1), b: v * (fem ? .9 : 1), w })).map(r => ({ ...r, y: r.y - .02 })), 10, { c: glove, e: 2.6 });
      if (!lo) B.loft([[.83, .009, .01, .03, -.004], [.81, .0125, .0125, .046, -.008], [.785, .0115, .0115, .056, -.013], [.768, .009, .009, .059, -.016], [.764, .002, .002, .059, -.016]].map(([y, u, v, dz, dx]) => ({ x: x + q * dx, y: y - .02, z: z + dz, a: u, b: v, w: [h] })), 7, { c: glove });
    }
    dress(B, role, { suit, shirt, fem, sh, wa, hp, lo, seed, loose }); hairdo(B, role, { suit, shirt, fem, seed, lo }); if (role < 10) tools(B, role); return B.geo();
  }
  // Auflagen auf dem Rumpf folgen der Brust; front(y) = Vorderkante des Oberteils
  function dress(B, role, o) {
    const { suit, shirt, lo, hp, sh, wa } = o, front = (y, k = o.loose) => { const T1 = [[.85, .12], [.96, .111], [1.03, .103], [1.1, .11], [1.18, .121 + (o.fem ? .022 : 0)], [1.26, .123 + (o.fem ? .018 : 0)], [1.31, .111], [1.35, .094], [1.385, .076], [1.412, .058]]; let i = 0; while (i < T1.length - 2 && T1[i + 1][0] < y) i++; const a = T1[i], b = T1[i + 1]; return mixn(a[1], b[1], clamp((y - a[0]) / (b[0] - a[0]), 0, 1)) * k; }, wide = y => { const T1 = [[.85, .163 * hp], [.96, .152 * hp], [1.03, .14 * wa], [1.1, .146 * wa], [1.18, .158 * sh], [1.26, .17 * sh], [1.35, .17 * sh], [1.385, .152 * sh], [1.412, .118 * sh]]; let i = 0; while (i < T1.length - 2 && T1[i + 1][0] < y) i++; const a = T1[i], b = T1[i + 1]; return mixn(a[1], b[1], clamp((y - a[0]) / (b[0] - a[0]), 0, 1)) * o.loose; }, bn = y => y > 1.15 ? 'chest' : y > 1 ? 'spine' : 'pelvis';
    const strip = (x0, x1, y0, y1, w, c, up = .003) => { const n = lo ? 4 : Math.max(2, Math.ceil(Math.abs(y1 - y0) / .035)), m = w > .12 ? 5 : w > .03 ? 3 : 2, st = B.n, q = B.col(c), dir = y0 < y1 ? 1 : -1; for (let i = 0; i <= n; i++) { const t = i / n, x = mixn(x0, x1, t), y = mixn(y0, y1, t), wt = y < 1.1 ? ['pelvis', 'spine', smooth((y - .9) / .2)] : ['spine', 'chest', smooth((y - 1.08) / .14)]; for (let j = 0; j < m; j++) { const u = x + (j / (m - 1) - .5) * w, z = front(y) * Math.max(.1, 1 - Math.min(1, Math.abs(u) / wide(y)) ** 2.35) ** (1 / 2.35) + up; B.vert(u, y, z, u * 4, .05, 1, q, BI[wt[0]], BI[wt[1]], wt[2]); } } for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const a = st + i * m + j, e = a + 1, f = a + m, g = f + 1; dir > 0 ? B.I.push(a, e, f, e, g, f) : B.I.push(a, f, e, e, f, g); } };
    const band = (y, h, c, k = 1.03, w = null) => { const T2 = y > 1.15 ? [.165 * sh, .121] : y > .99 ? [.143 * wa, .106] : [.16 * hp, .117]; B.loft([{ y: y - h / 2, a: T2[0] * k, b: T2[1] * k }, { y: y + h / 2, a: T2[0] * k, b: T2[1] * k }].map(r => ({ ...r, z: 0, w: w || [bn(y)] })), 18, { c, e: 2.35 }); };
    const collar = (c, r = .068, y = 1.432, h = .035) => B.loft([{ y: y - .01, a: r * 1.12, b: r * 1.08, z: -.006, w: ['chest'] }, { y: y + h, a: r * .98, b: r * .92, z: -.01, w: ['chest'] }, { y: y + h - .004, a: r * .85, b: r * .8, z: -.01, w: ['chest'] }], 14, { c });
    const lapel = (c, y0 = 1.13) => { for (const s of [-1, 1]) { strip(s * .008, s * .055, y0, 1.41, .045, c, .006); } };
    if (role == 0 && !suit && !shirt) { // Kapuzenpullover
      B.loft([[1.385, .1, .06, -.03], [1.41, .108, .085, -.035], [1.445, .092, .078, -.04], [1.47, .075, .06, -.045], [1.455, .066, .05, -.03]].map(([y, a, b, z]) => ({ y, a, b: b * .75, b2: b * 1.15, z, w: ['chest'] })), 16, { c: 'top*.86' }); B.ball(.075, 'top*.86', 'chest', 0, 1.37, -.105, { s: [1.15, .9, .55] }); band(.915, .04, 'top*.8', 1.06, ['pelvis']); for (const s of [-1, 1]) strip(s * .03, s * .034, 1.3, 1.41, .008, '#fff6ea', .012); strip(0, 0, .955, 1.045, .17, 'top*.86', .009);
    }
    if (shirt || suit) { collar('#ffffff'); const t = suit ? '#c8973c' : '#c4453c'; if (suit) strip(0, 0, 1.12, 1.42, .075, '#ffffff', .003); strip(0, 0, shirt ? .97 : 1.12, 1.4, .035, t, .009); B.ball(.014, t, 'chest', 0, 1.418, front(1.4) + .012, { s: [1.2, 1, .8] }); band(.94, .032, '#1e1814', 1.0, ['pelvis']); if (suit) { lapel('#35436a', 1.11); collar('top', .078, 1.42, .03); } }
    if (role == 1) { const a = '#3f9a55'; strip(0, 0, .72, .93, .23, a, .012); strip(0, 0, .93, 1.12, .22, a, .008); strip(0, 0, 1.12, 1.33, .15, a, .008); for (const s of [-1, 1]) strip(s * .065, s * .075, 1.31, 1.41, .022, a, .006); strip(0, 0, .93, 1.02, .13, a + '*.8', .014); band(1.0, .022, a, 1.035); }
    if (role == 2 || role == 6) { const v = role == 2 ? '#f0702a' : '#f08a24'; B.loft([[.92, .164 * hp, .12], [.96, .156 * hp, .117], [1.03, .148 * wa, .11], [1.1, .152 * wa, .114], [1.18, .165 * sh, .124 + (o.fem ? .018 : 0)], [1.26, .176 * sh, .127 + (o.fem ? .014 : 0)], [1.31, .174 * sh, .118], [1.355, .163 * sh, .103], [1.39, .14 * sh, .086], [1.415, .108, .073]].map(([y, a, b]) => ({ y, a: a * 1.025, b: b * 1.03, z: .001, w: y < 1.1 ? ['pelvis', 'spine', smooth((y - .9) / .2)] : ['spine', 'chest', smooth((y - 1.08) / .14)] })), 18, { c: v, e: 2.35 }); for (const y of [1.0, 1.12]) band(y, .032, '#f4f0c0', y > 1.1 ? 1.07 : 1.075, ['spine', 'chest', y > 1.1 ? .3 : 0]); for (const s of [-1, 1]) strip(s * .085, s * .085, 1.14, 1.36, .028, '#f4f0c0', .016); strip(0, 0, .93, 1.36, .012, '#5a4a40', .01); if (role == 2) { band(.93, .035, '#5a3c26', 1.09, ['pelvis']); for (const s of [-1, 1]) B.box(.05, .09, .06, '#6b482e', 'pelvis', s * .185, .895, .02); B.cyl(.01, .01, .08, '#d8453a', 'pelvis', -.19, .96, .03, { seg: 5 }); } }
    if (role == 3) { strip(0, 0, .98, 1.41, .07, '#7fbccd', .003); lapel('#e4e9ef', 1.1); collar('top', .075, 1.42, .03); strip(0, 0, .62, 1.08, .007, '#c4ccd6', .006); for (const s of [-1, 1]) strip(s * .095, s * .095, .82, .9, .075, '#e2e8ee', .008); strip(-.085, -.085, 1.22, 1.29, .05, '#e2e8ee', .006); B.box(.034, .05, .006, '#e0607c', 'chest', .08, 1.22, front(1.22) + .002); }
    if (role == 4) { const d = '#1d4f94'; for (const s of [-1, 1]) strip(s * .08, s * .07, 1.12, 1.4, .032, d, .007); strip(0, 0, 1.03, 1.21, .2, d, .007); strip(0, 0, 1.13, 1.17, .07, '#ffffff', .011); collar('#dfe6ee', .066); band(1.0, .03, '#e8b92e', 1.05); }
    if (role == 5 || role == 8) { strip(0, 0, 1.08, 1.4, .085, '#fbf6f0', .003); lapel(role == 5 ? '#80519f' : '#a62840', 1.06); collar('top', .074, 1.42, .025); B.ball(.009, '#e8c35a', 'spine', 0, 1.05, front(1.05) + .006); if (!lo) B.ring(.05, .003, '#e8c35a', 'chest', 0, 1.415, .02, { rx: 1.9 }); }
    if (role == 6) B.box(.05, .035, .008, '#ffffff', 'chest', -.085, 1.24, front(1.24) + .012);
    if (role == 7) { collar('top', .07); band(.94, .04, '#0c0d10', 1.06, ['pelvis']); B.box(.045, .034, .012, '#c9a24a', 'pelvis', 0, .94, .13); B.box(.04, .07, .035, '#0c0d10', 'pelvis', .165, .93, .05); B.cyl(.021, .021, .008, '#e0b84a', 'chest', .08, 1.27, front(1.27) + .001, { rx: PI / 2 - .1, seg: 6 }); B.box(.06, .018, .006, '#dfe4ea', 'chest', -.08, 1.275, front(1.275)); strip(0, 0, 1.0, 1.42, .03, '#101116', .006); for (const s of [-1, 1]) B.box(.06, .012, .07, '#3a404c', 'chest', s * .125, 1.412, -.012, { rz: -s * .42 }); }
    if (role == 9) { collar('#5a3c26', .072); strip(0, 0, .87, 1.4, .014, '#5a3c26', .006); strip(.13, -.09, .95, 1.4, .034, '#4a2f1c', .01); B.box(.09, .17, .2, '#7a5030', 'pelvis', .2, .87, -.02); B.box(.095, .07, .204, '#5f3d24', 'pelvis', .202, .925, -.02); strip(-.085, -.085, 1.24, 1.275, .07, '#fff2d0', .008); band(.875, .03, 'top*.75', 1.09, ['pelvis']); }
    if (role > 9) { band(.915, .034, 'top*.8', 1.06, ['pelvis']); if (role == 11) collar('top*.85', .062, 1.425, .02); }
  }
  function hairdo(B, role, o) {
    const { suit, shirt, fem, seed, lo } = o, cap = (c, brim, y = 1.632, r = 1) => { // Schirmmütze
      B.loft([[y, .09, .104], [y + .012, .0915, .1055], [y + .05, .088, .1], [y + .08, .07, .08], [y + .096, .04, .045], [y + .101, .006, .007]].map(([Y, a, b]) => ({ y: Y, a: a * r, b: b * r, z: -.004, w: ['head'] })), 18, { c }); B.loft([[.07, .07, .006, y + .012], [.12, .07, .005, y + .006], [.155, .05, .004, y - .002], [.168, .02, .003, y - .006]].map(([z, a, b, Y]) => ({ y: Y, z, a, b, w: ['head'] })), 12, { axis: 'z', c: brim, e: 2.6 }); };
    const under = d => hairShell(B, curve(1.655, 1.62, 1.6, d, d), () => .008); // kurzes Haar unter Mützen
    const glasses = c => { for (const s of [-1, 1]) { B.ring(.02, .0028, c, 'head', s * .033, 1.6, .1, { ry: s * .2 }); if (!lo) B.box(.003, .004, .1, c, 'head', s * .078, 1.606, .045, { ry: s * -.1 }); } B.box(.016, .004, .004, c, 'head', 0, 1.606, .104); };
    const beard = (y, t) => { const g = [[1.462, .024, .026, .062], [1.47, .043, .046, .049], [1.487, .061, .07, .031], [1.515, .072, .087, .015], [y, .074, .083, .008]]; B.loft(g.map(([Y, a, b, z]) => ({ y: Y - .002, z, a: a + t, b: b + t, b2: .02, w: ['head'] })), 16, { c: 'hair*.9' }); };
    const pony = (y, len) => { B.loft([[y + .02, .02, .02, -.1], [y, .03, .03, -.12], [y - .06, .034, .032, -.138], [y - len * .6, .028, .026, -.135], [y - len, .006, .006, -.12]].map(([Y, a, b, z]) => ({ y: Y, z, a, b, w: ['head'] })), 9, { c: 'hair' }); };
    const long = (y, t) => { hairShell(B, curve(1.665, 1.66, 1.6, y + .06, y), (a, v) => (a > 1.1 ? t : .012) * (v < .4 ? 1 : 1 - (v - .4) * .5) + .004); for (const s of [-1, 1]) B.loft([[1.66, .012, .03, .03], [1.62, .02, .036, .02], [1.55, .02, .036, .01], [1.49, .017, .03, .012], [y + .02, .005, .012, .016]].map(([Y, a, b, z]) => ({ x: s * (Y > 1.64 ? .078 : .088), y: Y, z, a, b, w: ['head'] })), 8, { c: 'hair' }); };
    const tuft = (n, r) => { if (!lo) for (let i = 0; i < n; i++) { const a = (i / n - .5) * 2.6, k = i % 2; B.add(new T.ConeGeometry(r, .06, 5), 'hair', 'head', Math.sin(a) * .045, 1.722 + k * .008, .045 + Math.cos(a) * .03 - k * .04, { rx: 1.0 - k * .5, rz: -a * .6 }); } };
    if (role == 0) { hairShell(B, curve(1.66, 1.64, 1.58, 1.53, 1.515), (a, v, w) => .015 + .008 * Math.sin(w * 7) * v + (a < 1 ? .012 * v : 0)); if (!suit) tuft(7, .02); if (shirt || suit) glasses(suit ? '#b88a3a' : '#2a3142'); else { B.ring(.098, .009, '#2e3440', 'head', 0, 1.615, -.005, { arc: PI }); for (const s of [-1, 1]) { B.cyl(.033, .033, .026, '#2e3440', 'head', s * .097, 1.59, -.004, { rz: PI / 2 }); B.cyl(.024, .024, .03, '#2ec4b6', 'head', s * .1, 1.59, -.004, { rz: PI / 2 }); } } }
    else if (role == 1) { cap('#d0443c', '#a8342e'); under(1.545); if (seed % 2 == 0) beard(1.52, .001); }
    else if (role == 2) { hairShell(B, curve(1.665, 1.645, 1.59, 1.53, 1.51), () => .012); pony(1.66, .24); B.ring(.024, .008, '#f0702a', 'head', 0, 1.655, -.108); if (seed % 2) glasses('#3a4a5c'); }
    else if (role == 3) { hairShell(B, curve(1.665, 1.65, 1.59, 1.53, 1.515), () => .013); B.ball(.042, 'hair', 'head', 0, 1.72, -.065); glasses('#2a3142'); }
    else if (role == 4) { cap('#2f6fc4', '#1d4f94'); under(1.55); beard(1.53, .003); }
    else if (role == 5) long(1.4, .026);
    else if (role == 6) { const c = '#f0bc1e'; B.loft([[1.638, .118, .135], [1.644, .12, .138], [1.65, .1, .114], [1.69, .094, .107], [1.725, .074, .084], [1.742, .04, .046], [1.746, .005, .006]].map(([y, a, b]) => ({ y, a, b, z: 0, w: ['head'] })), 18, { c }); B.box(.03, .014, .17, c + '*1.1', 'head', 0, 1.745, -.002, { s: [1, 1, .8] }); B.box(.045, .03, .006, '#ffffff', 'head', 0, 1.68, .109, { rx: -.2 }); under(1.55); beard(1.535, .006); }
    else if (role == 7) { B.loft([[1.63, .088, .103], [1.665, .09, .105], [1.69, .108, .122], [1.7, .106, .12], [1.715, .05, .06], [1.717, .004, .004]].map(([y, a, b]) => ({ y, a, b, z: 0, c: y < 1.68 ? '#0e0f13' : 'top', w: ['head'] })), 18); B.loft([[.07, .066, .006, 1.638], [.12, .064, .005, 1.628], [.148, .04, .004, 1.62]].map(([z, a, b, y]) => ({ y, z, a, b, w: ['head'] })), 12, { axis: 'z', c: '#08090b' }); B.cyl(.016, .016, .006, '#e0b84a', 'head', 0, 1.672, .108, { rx: PI / 2 - .1, seg: 6 }); under(1.56); }
    else if (role == 8) { hairShell(B, curve(1.67, 1.655, 1.59, 1.53, 1.515), (a, v) => .012 + (a < 1.4 ? .008 * v : 0)); B.ball(.048, 'hair', 'head', 0, 1.65, -.118, { s: [1.1, 1, .85] }); if (!lo) for (const s of [-1, 1]) B.ball(.007, '#e8c35a', 'head', s * .084, 1.558, .002); }
    else if (role == 9) { cap('#5a3c26', '#46301f'); B.box(.04, .026, .006, '#e8a222', 'head', 0, 1.675, .097, { rx: -.25 }); under(1.55); beard(1.52, 0); }
    else if (role == 10) hairShell(B, curve(1.665, 1.645, 1.585, 1.535, 1.52), (a, v) => .013 + (a < 1 ? .01 * v : 0)); else long(1.42, .024);
  }
  function tools(B, role) { // Handwerkszeug, jeweils an seinem Knochen; in der Hand zeigt +z nach oben, sobald der Unterarm waagerecht ist
    const R = (b, sh, args, x, y, z, o) => B[sh](...args, b, x, y, z, { rel: 1, ...o });
    R('wrench', 'box', [.014, .16, .008, '#c3cbd4'], 0, -.05, 0); R('wrench', 'ring', [.018, .007, '#c3cbd4'], 0, -.145, 0, { arc: PI * 1.5, rz: PI * .75, ry: PI / 2 });
    const cup = role ? '#f7f4ee' : '#e0506c'; R('cup', 'cyl', [.036, .03, .085, cup], 0, 0, .01, { rx: PI / 2 }); R('cup', 'cyl', [.031, .031, .004, '#4a2c1c'], 0, 0, .0525, { rx: PI / 2 }); R('cup', 'ring', [.02, .005, cup], 0, .04, .01, { ry: PI / 2 });
    R('phone', 'box', [.008, .14, .068, '#1b1e2a'], -.004, .0, .0); R('phone', 'box', [.002, .125, .06, '#7fd4f0'], .001, .0, .0);
    R('can', 'cyl', [.024, .024, .13, '#d0443c'], 0, 0, .02, { rx: PI / 2 }); R('can', 'cyl', [.01, .018, .02, '#eee'], 0, 0, .095, { rx: PI / 2 }); R('can', 'cyl', [.003, .003, .1, '#e8b92e'], 0, -.055, .1, { seg: 4 });
    R('gauge', 'box', [.06, .028, .12, '#e8b92e'], 0, 0, .015); R('gauge', 'box', [.045, .004, .045, '#bff5cc'], 0, .016, .035); R('gauge', 'cyl', [.004, .004, .1, '#c23a30'], 0, -.05, .06, { seg: 5 });
    R('radio', 'box', [.034, .13, .05, '#16181e'], 0, 0, 0); R('radio', 'cyl', [.005, .005, .1, '#16181e'], 0, -.11, -.015, { seg: 5 }); R('radio', 'box', [.004, .03, .03, '#7dffb0'], .019, -.02, 0);
    R('pen', 'cyl', [.004, .003, .12, '#2b4a9a'], 0, .02, .03, { rx: .9, seg: 5 });
    R('tablet', 'box', [.25, .01, .175, '#20242e'], 0, 0, 0, { rx: .6 }); R('tablet', 'box', [.23, .003, .155, '#8fdcf4'], 0, .006, .001, { rx: .6 }); R('tablet', 'box', [.09, .003, .03, '#3f9a55'], -.04, .03, -.03, { rx: .6 });
    R('card', 'box', [.32, .125, .045, '#2a2d34'], 0, 0, 0); for (const s of [-1, 1]) { R('card', 'cyl', [.048, .048, .006, '#0d0e11'], s * .078, 0, .024, { rx: PI / 2 }); R('card', 'ring', [.048, .005, '#d8544a'], s * .078, 0, .027); } R('card', 'box', [.008, .15, .05, '#d5dae0'], -.163, .008, 0); R('card', 'box', [.2, .008, .016, '#d8544a'], 0, .066, 0);
    R('broom', 'cyl', [.0115, .0115, 1.12, '#c08a50'], 0, -.4, 0, { seg: 6 }); R('broom', 'box', [.3, .035, .055, '#c23a30'], 0, -.965, 0); R('broom', 'box', [.29, .075, .05, '#e0b84a'], 0, -1.015, 0);
    R('plan', 'box', [.42, .004, .29, '#4a82cc'], 0, 0, 0, { rx: .75 }); for (const [x, y, w, d] of [[-.1, .05, .1, .05], [.08, 0, .12, .09], [-.08, -.06, .14, .03]]) R('plan', 'box', [w, .003, d, '#e8f2ff'], x, y * Math.sin(.75) + .003, -y * Math.cos(.75), { rx: .75 });
    R('clip', 'box', [.21, .009, .29, '#7a4c2c'], 0, 0, 0, { rx: .75 }); R('clip', 'box', [.19, .004, .25, '#ffffff'], 0, .007, .005, { rx: .75 }); R('clip', 'box', [.07, .014, .025, '#c5ccd6'], 0, .094, -.09, { rx: .75 }); for (let k = 0; k < 4; k++) R('clip', 'box', [.13, .002, .007, '#6b7a94'], 0, .055 - k * .028, -.045 + k * .032, { rx: .75 });
    R('box', 'box', [.36, .25, .27, '#cf9f62'], 0, 0, 0); R('box', 'box', [.055, .253, .273, '#ecd6a6'], 0, 0, 0); R('box', 'box', [.11, .07, .004, '#fbf7ee'], .1, .03, .137);
  }
  const cache = {}, styleOf = loc => loc >= 10 ? 2 : loc >= 6 ? 1 : 0;
  function geoOf(role, seed, lod, style = 0) { const s = role ? seed % 3 : 0, k = [role, s, lod ? 1 : 0, role ? 0 : style].join('_'); return cache[k] || (cache[k] = build(role, s, lod ? 1 : 0, role ? 0 : style)); }

  // ================= Rechenhilfen für die Gelenke =================
  const Y1 = new T.Vector3(0, 1, 0), XA = new T.Vector3(), YA = new T.Vector3(), ZA = new T.Vector3(), D1 = new T.Vector3(), PO = new T.Vector3(), JO = new T.Vector3(), Q1 = new T.Quaternion(), Q2 = new T.Quaternion(), Q3 = new T.Quaternion(), QP = new T.Quaternion(), QX = new T.Quaternion(), BM = new T.Matrix4(), XX = new T.Vector3(1, 0, 0), TV = new T.Vector3(), TW = new T.Vector3(), E1 = new T.Euler();
  // Zweigelenk: von S nach Z mit Längen a, b; pole = Richtung, in die das Gelenk zeigt; bend = Beugerichtung in lokalem z (Arm +1, Knie -1). Ergebnis Q1 (oberes Glied) und Beugewinkel
  function twoBone(S, Z, a, b, pole, bend) {
    D1.subVectors(Z, S); let l = D1.length(); if (l < 1e-5) { D1.set(0, -1, 0); l = 1e-5; } else D1.divideScalar(l); l = clamp(l, Math.abs(a - b) + .02, (a + b) * .9995); PO.copy(pole).addScaledVector(D1, -pole.dot(D1)); if (PO.lengthSq() < 1e-6) PO.set(0, 0, -bend); PO.normalize();
    const c = clamp((a * a + l * l - b * b) / (2 * a * l), -1, 1), s = Math.sqrt(1 - c * c), flex = PI - Math.acos(clamp((a * a + b * b - l * l) / (2 * a * b), -1, 1)); JO.copy(D1).multiplyScalar(c).addScaledVector(PO, s); // Richtung oberes Glied
    YA.copy(JO).negate(); ZA.copy(PO).multiplyScalar(-bend); ZA.addScaledVector(YA, -ZA.dot(YA)).normalize(); XA.crossVectors(YA, ZA); Q1.setFromRotationMatrix(BM.makeBasis(XA, YA, ZA)); return flex;
  }

  // ================= Haltungen =================
  // L/R = Handgelenk im Brustraum [Gewicht, x, y, z], tl/tr = Drehung der Hand, wl/wr = Handgelenk beugen; sq = in die Knie, le = vorbeugen, tw = Oberkörper drehen, hr/hy = Kopf nicken/drehen
  const TWOHAND = { tablet: [[1, .125, -.13, .225], [1, -.125, -.13, .225]], card: [[1, .165, -.1, .26], [1, -.165, -.1, .26]], box: [[1, .185, -.13, .24], [1, -.185, -.13, .24]], clip: [[1, .11, -.17, .22], [0, 0, 0, 0]], plan: [[1, .2, -.13, .235], [1, -.2, -.13, .235]] };
  const HOLD = { screw: 'wrench', repair: 'wrench', insert: 'card', dust: 'can', tablet: 'tablet', gauge: 'gauge', plan: 'plan', drink: 'cup', phone: 'phone', radio: 'radio', clip: 'clip', sweep: 'broom', carry: 'box' };
  function stance(A, t, q, still, hold) { // t = Zeit in der Haltung, q = durchlaufende Zeit
    const s = Math.sin, p = { sq: 0, le: .02, tw: 0, hr: .02, hy: s(q * .37) * .22 * (s(q * .21) > 0 ? 1 : .2), hz: 0, hop: 0, push: 0, L: [0, .2, -.4, .1], R: [0, -.2, -.4, .1], wl: 0, wr: 0, tr: 0, tl: 0, sway: 1, br: 0 };
    const two = n => { const [a, b] = TWOHAND[n]; p.L = [...a]; p.R = [...b]; };
    if (A == 'walk') { if (TWOHAND[hold]) two(hold); else if (hold == 'phone') { p.R = [1, -.135, .295, .1]; p.wr = .1; } else if (hold == 'radio') p.R = [.55, -.17, -.1, .2]; else if (hold == 'broom') p.R = [1, -.2, -.02, .2]; p.hy = 0; if (hold == 'clip') p.R = [0, -.2, -.4, .1]; }
    else if (A == 'screw' || A == 'repair') { const f = A == 'repair', k = s(t * (f ? 9 : 4.2)), w = s(t * .8); p.sq = f ? .1 : .05; p.le = f ? .34 : .24; p.R = [1, -.07 + w * .03, -.03 + (f ? .02 * s(t * 5) : 0), .35]; p.tr = -.1 + k * .55; p.L = [1, .17, .05, .36]; p.hr = .16; p.hy = -.08 - w * .05; p.tw = .06 + k * .02; p.sway = .4; }
    else if (A == 'insert') { const a = smooth((t - .9) / .9), o = smooth((t - 2.15) / .5); two('card'); p.push = a * .13; for (const h of [p.L, p.R]) { h[3] += a * .13; h[0] = 1 - o * .85; } p.le = .08 + a * .2 * (1 - o * .6); p.hr = .2; p.sway = .4; p.tool = t > 2.25 ? '' : 'card'; }
    else if (A == 'dust') { p.R = [1, -.1 + s(t * 1.3) * .11, .06 + s(t * .9) * .1, .36]; p.L = [1, .25, -.19, -.01]; p.wl = .4; p.le = .13; p.tw = s(t * 1.3) * .1; p.hr = .12; p.hy = s(t * 1.3) * .1; p.out = 1; }
    else if (A == 'radio') { const u = s(t * .7) > -.15; p.R = u ? [1, -.075, .235, .21] : [1, -.15, -.02, .24]; p.L = [1, .23, -.2, .0]; p.wl = .4; p.out = 1; p.hy = s(t * .8) * .55; p.tw = s(t * .8) * .12; p.hr = .02; }
    else if (A == 'tablet') { two('tablet'); const tap = Math.max(0, s(t * 5.2)) ** 4, up = s(t * .9) > .55; p.R = [1, -.05 + s(t * 1.1) * .03, -.04 - tap * .02, .235]; p.wr = .2; p.hr = up ? 0 : .36; p.hy = up ? s(t * .6) * .4 : 0; }
    else if (A == 'plan') { two('plan'); const up = s(t * .9) > .4; p.hr = up ? -.05 : .36; p.hy = up ? .25 + s(t * .8) * .2 : s(t * 1.2) * .1; if (up) { p.R = [1, -.2, .16, .38]; p.wr = -.1; } }
    else if (A == 'clip') { two('clip'); const up = s(t * .8) > .55; p.R = [1, -.03 + (up ? 0 : s(t * 9) * .012 + s(t * 1.7) * .02), -.02 - (up ? .03 : 0), .225]; p.hr = up ? 0 : .34; p.hy = up ? s(t * .6) * .35 : .05; p.pen = 1; }
    else if (A == 'gauge') { p.R = [1, -.09, .03 + s(t * 1.1) * .03, .31]; p.L = [1, .16, .1, .35]; p.le = .1; p.hr = .22 - (s(t * .8) > .5 ? .2 : 0); p.tw = s(t * .5) * .08; }
    else if (A == 'type') { const k = f => Math.max(0, s(t * f)) * .012; p.L = [1, .1 + s(t * 2.3) * .012, -.15 + k(15), .31]; p.R = [1, -.1 + s(t * 1.9) * .014, -.15 + k(17), .31]; p.wl = p.wr = -.12; p.le = .2; p.hr = .1 + s(t * .7) * .05; p.hy = s(t * .45) * .12; p.sway = .5; }
    else if (A == 'drink') { const u = smooth((s(t * .95) - .25) * 2.2); p.R = [1, mixn(-.13, -.055, u), mixn(-.06, .23, u), mixn(.25, .2, u)]; p.hr = .02 - u * .16; p.wr = u * .15; p.L = [0, .2, -.4, .1]; }
    else if (A == 'phone') { p.R = [1, -.135, .295, .1]; p.wr = .1; const g = smooth(s(t * .7) * 2); p.L = [g * .95, .2 + s(t * 2.3) * .05, -.1 + s(t * 3.1) * .05, .26]; p.tl = .5; p.hy = s(t * .8) * .25; p.hz = -.06; p.tw = s(t * .5) * .14; p.hr = s(t * 2.1) * .04; }
    else if (A == 'sweep') { const b = s(t * 2.6); p.br = b; p.R = [1, -.1 - b * .03, .03, .22]; p.L = [1, 0, 0, 0]; p.le = .16; p.tw = b * .2; p.hr = .22; p.hy = -b * .12; p.sway = .3; }
    else if (A == 'carry') { const k = clamp(t / 1.5, 0, 1), d = Math.sin(k * PI) ** .9; two('box'); p.sq = d * .3; p.le = .05 + d * .5; p.hr = .1; p.sway = 0; if (t < .72) { p.L[2] -= d * .1; p.R[2] -= d * .1; p.tool = ''; } }
    else if (A == 'sleep') { p.L = [1, -.05, -.03, .15]; p.R = [1, .06, .0, .17]; p.hr = .5 + s(t * 1.1) * .05; p.le = .1 + s(t * 1.1) * .012; p.hy = .15; p.hz = .1; p.eye = 0; }
    else if (A == 'wave') { p.R = [1, -.4 + s(t * 7.5) * .065, .55, .1]; p.out = 1; p.tr = -1.3; p.wrz = s(t * 7.5 - .5) * .25; p.hr = -.06; p.hy = 0; p.hz = .05; p.L[1] = .2; }
    else if (A == 'cheer') { const j = Math.abs(s(t * 6.2)); p.L = [1, .34, .66 - j * .04, .05]; p.R = [1, -.34, .66 - j * .04, .05]; p.out = .4; p.hop = still ? 0 : Math.max(0, j - .25) * .15; p.sq = j < .25 ? (.25 - j) * .3 : 0; p.hr = -.15; p.hy = 0; p.sway = 0; }
    else if (A == 'inspect') { const n = Math.floor(t / 3.2) % 3; if (n == 0) { p.R = [1, -.02, .215, .2]; p.wr = .25; p.L = [1, -.06, -.04, .17]; p.hr = .08; } else if (n == 1) { p.L = [1, .25, -.19, -.01]; p.R = [1, -.25, -.19, -.01]; p.wl = p.wr = .4; p.out = 1; p.hr = .05; } else { p.le = .16; p.hr = .12; p.R = [.7, -.2, -.1, .22]; } p.hy = s(t * .8) * .35; }
    return p;
  }

  // ================= Eine Figur =================
  const mat = new T.MeshLambertMaterial({ vertexColors: true, color: new T.Color(1.14, 1.12, 1.12) }); // etwas heller, damit sie sich vom Raum abheben
  const stepLen = v => .6 * Math.max(.12, v) ** .55; // Schrittlänge bei 1,72 m Größe, daraus folgt die Schrittfrequenz
  const HEAVY = { box: 1, card: 1 };
  function make({ role = 1, seed = 0, lod = 0, loc = 0, still = false } = {}) {
    const style = styleOf(loc), bones = DEF.map(d => { const b = new T.Bone(); b.name = d[0]; return b; }), b = {}; DEF.forEach((d, i) => { const p = d[1] ? POS[d[1]] : [0, 0, 0]; bones[i].position.set(d[2] - p[0], d[3] - p[1], d[4] - p[2]); b[d[0]] = bones[i]; if (d[1]) bones[BI[d[1]]].add(bones[i]); });
    const mesh = new T.SkinnedMesh(geoOf(role, seed, lod, style), mat), group = new T.Group(); mesh.add(bones[0]); mesh.updateMatrixWorld(true); mesh.bind(new T.Skeleton(bones)); mesh.frustumCulled = false; mesh.castShadow = true; group.add(mesh);
    const SC = (role == 0 ? .985 : (FEM[role] ? .945 : 1) * (1 + ((seed * 31 + role * 17) % 9 - 4) * .011)); mesh.scale.setScalar(SC); for (const t of TOOLS) b[t].scale.setScalar(.0001);
    const F = [1, -1].map(q => ({ q, x: 0, z: 0, yaw: 0, pitch: 0, lift: 0, sw: null, u: 0, pen: 0, a: new T.Vector3() })), S = { ph: (seed * 1.7 + role * 2.3) % 7, act: '', t: 0, q: (seed * 13.1 + role * 5.7) % 40, phi: 0, walk: false, wk: 0, v: 0, ac: 0, run: 0, px: 0, pz: 0, pyaw: 0, om: 0, ox: 0, oz: 0, first: true, y: HIP, sway: 0, C: null, blink: 2, tool: '', tl: 0, big: {} };
    const home = (f, X, Z, yaw, w) => { const c = Math.cos(yaw), s = Math.sin(yaw), x = f.q * w * SC; return [X + c * x, Z - s * x]; };
    function plant(X, Z, yaw) { for (const f of F) { [f.x, f.z] = home(f, X, Z, yaw, .1); f.yaw = yaw + f.q * .13; f.sw = null; f.pitch = f.lift = 0; } }
    function feet(dt, X, Z, yaw, v, run) {
      const st = stepLen(v / SC) * SC, D = mixn(.62, .4, run), fw = [Math.sin(yaw), Math.cos(yaw)], am = clamp(st / SC / .66, .2, 1.15);
      if (S.walk) {
        S.phi += v * dt / (2 * st); for (let i = 0; i < 2; i++) {
          const f = F[i], p = frac(S.phi + i * .5); let pt;
          if (!f.sw && p >= D && p > f.p) f.sw = { p0: p, x: f.x, z: f.z, yaw: f.yaw, pit: f.pitch, l: f.lift };
          if (f.sw) {
            const w = f.sw, land = p < f.p - .3, u = land ? 1 : clamp((p - w.p0) / Math.max(.02, 1 - w.p0), 0, 1), k = (land ? 0 : (1 - p) * 2 * st) + D * 2 * st * mixn(.46, .3, run), h = home(f, X + fw[0] * k, Z + fw[1] * k, yaw, mixn(.052, .035, run)), e = smooth(u ** .88) * .6 + u * .4, turn = S.om * (1 - u) * .2;
            f.x = mixn(w.x, h[0], e); f.z = mixn(w.z, h[1], e); f.yaw = w.yaw + wrap(yaw + turn + f.q * .09 - w.yaw) * smooth(u); const hi = Math.sin(PI * Math.min(1, u * 1.05)); f.lift = Math.max(0, w.l * (1 - u * 3)) + hi * mixn(.035, .13, run) * am; pt = w.pit * (1 - smooth(u / .62)) * (1) - (run ? run * .5 * hi : 0) + .33 * am * (1 - run * .8) * smooth((u - .45) / .5); f.u = u; f.pen = Math.min(u * 2, 1 - u) * .55; f.pitch = pt; if (land) { f.sw = null; f.u = 0; f.pen = 0; f.lift = 0; }
          } else { const h = D * mixn(.54, .35, run); pt = p < .1 ? .33 * am * (1 - run * .8) * (1 - smooth(p / .1)) : p > h ? -.92 * am * ((p - h) / (D - h)) ** 1.5 : 0; f.pitch += (pt - f.pitch) * damp(45, dt); f.lift *= 1 - damp(20, dt); f.pen = 0; }
          f.p = p;
        }
      } else { // Stehen: Fuß umsetzen, sobald er nicht mehr unter dem Körper steht
        let busy = false; for (const f of F) if (f.sw) {
          const w = f.sw; if (w.t === undefined) { w.x = f.x; w.z = f.z; w.yaw = f.yaw; w.pit = f.pitch; w.l = f.lift; w.t = 0; w.T = .3; } w.t += dt; const u = clamp(w.t / w.T, 0, 1), y2 = yaw + clamp(S.om * .12, -.5, .5), h = home(f, X, Z, y2, .1), e = smooth(u);
          f.x = mixn(w.x, h[0], e); f.z = mixn(w.z, h[1], e); f.yaw = w.yaw + wrap(y2 + f.q * .13 - w.yaw) * e; const hi = Math.sin(PI * u); f.lift = w.l * (1 - e) + hi * .045; f.pitch = w.pit * (1 - e) - hi * .22; f.pen = Math.min(u, 1 - u) * .4; f.u = u; busy = true; if (u >= 1) { f.sw = null; f.pitch = f.lift = f.pen = f.u = 0; }
        } else { f.pitch *= 1 - damp(14, dt); f.lift *= 1 - damp(20, dt); f.pen = 0; }
        if (!busy) { let best = null, be = 1; for (const f of F) { const h = home(f, X, Z, yaw, .1), e = Math.hypot(h[0] - f.x, h[1] - f.z) / .085 + Math.abs(wrap(yaw + f.q * .13 - f.yaw)) / .42; if (e > be) { be = e; best = f; } } if (best) best.sw = { t: 0, T: Math.abs(S.om) > 1.2 ? .24 : .33, x: best.x, z: best.z, yaw: best.yaw, pit: best.pitch, l: best.lift }; }
      }
    }
    function update(dt, o = {}) {
      dt = Math.min(dt, .1); if (dt <= 0) return; const act = o.act || 'idle', R = group.rotation.y, moved = Math.hypot(group.position.x - S.gx, group.position.z - S.gz); if (moved < 1e-6 && o.speed > .05 && o.tread) { S.ox += Math.sin(R) * o.speed * dt; S.oz += Math.cos(R) * o.speed * dt; } S.gx = group.position.x; S.gz = group.position.z;
      const X = group.position.x + S.ox, Z = group.position.z + S.oz; if (S.first || Math.hypot(X - S.px, Z - S.pz) > .7) { S.first = false; S.px = X; S.pz = Z; S.pyaw = R; S.v = o.speed && o.tread ? o.speed : 0; S.walk = false; plant(X, Z, R); }
      const vr = Math.hypot(X - S.px, Z - S.pz) / dt, was = S.v; S.v += (vr - S.v) * damp(16, dt); S.ac += ((S.v - was) / dt - S.ac) * damp(7, dt); S.om += (wrap(R - S.pyaw) / dt - S.om) * damp(14, dt); S.px = X; S.pz = Z; S.pyaw = R;
      if (!S.walk && S.v > .16) { S.walk = true; const c = Math.cos(R), s = Math.sin(R), beh = f => (f.x - X) * s + (f.z - Z) * c, i = F[0].sw ? 0 : F[1].sw ? 1 : beh(F[0]) < beh(F[1]) - .02 ? 0 : beh(F[1]) < beh(F[0]) - .02 ? 1 : S.q % 2 < 1 ? 0 : 1; S.phi = .78 - i * .5; for (let k = 0; k < 2; k++) { const f = F[k]; f.p = frac(S.phi + k * .5); f.sw = k == i ? { p0: .78, x: f.x, z: f.z, yaw: f.yaw, pit: f.pitch, l: f.lift } : null; } }
      else if (S.walk && S.v < .1) S.walk = false;
      S.run += (smooth((S.v - 1.75) / .7) - S.run) * damp(8, dt); S.wk += ((S.walk ? clamp(S.v / .7, 0, 1) : 0) - S.wk) * damp(9, dt); feet(dt, X, Z, R, vr, S.run);
      if (act != S.act) { S.act = act; S.t = 0; } S.t += dt; S.q += dt; const t = o.t === undefined ? S.t : o.t, hold = o.hold !== undefined ? o.hold : HOLD[act] || '', p = stance(act, t + (act == 'insert' || act == 'carry' || act == 'cheer' ? 0 : S.ph * .13), S.q, still, hold), tool = p.tool !== undefined ? p.tool : hold;
      const C = S.C = S.C || JSON.parse(JSON.stringify(p)), k1 = damp(9, dt); for (const i of ['sq', 'le', 'tw', 'hr', 'hy', 'hz', 'push', 'wl', 'wr', 'tr', 'tl', 'sway', 'br']) C[i] += (p[i] - C[i]) * (i == 'br' || i == 'tr' ? damp(22, dt) : k1); C.hop += (p.hop - C.hop) * damp(30, dt); C.wrz = (C.wrz || 0) + ((p.wrz || 0) - (C.wrz || 0)) * k1; C.out = (C.out || 0) + ((p.out || 0) - (C.out || 0)) * k1;
      for (const a of ['L', 'R']) { const c = C[a], q = p[a]; if (q[0] > 0 && c[0] < .05) { c[1] = q[1]; c[2] = q[2]; c[3] = q[3]; } c[0] += (q[0] - c[0]) * damp(7, dt); if (q[0] > 0) for (let i = 1; i < 4; i++) c[i] += (q[i] - c[i]) * damp(12, dt); }
      // ----- Becken -----
      const wk = S.wk, run = S.run, am = clamp(stepLen(S.v / SC) / .66, .2, 1.2) * wk, c1 = Math.cos(2 * PI * S.phi), c2 = Math.cos(2 * PI * (S.phi - .31)), c4 = Math.cos(4 * PI * (S.phi - .31)), idle = (1 - wk) * C.sway, br = Math.sin(S.q * 1.7), shift = Math.tanh(Math.sin(S.q * .43) * 3) * idle;
      const swy = c2 * .02 * am * (1 - run * .6) + shift * .03; let mx = 0, mz = 0; const cR = Math.cos(R), sR = Math.sin(R), loc2 = (x, z) => { const a = (x - X) / SC, c = (z - Z) / SC; return [a * cR - c * sR, a * sR + c * cR]; };
      const pYaw = -c1 * .085 * am, pRoll = c2 * .035 * am + shift * .035, lean = C.le + S.v * .022 * wk + clamp(S.ac * .035, -.09, .12) + run * .13; QP.setFromEuler(E1.set(lean * .3, pYaw, pRoll, 'YXZ'));
      const fz = -C.sq * .32 + (C.le - .02) * -.1; let y = HIP - .006 -   .03 * am * (1 - run) + .011 * c4 * am * (1 - run) - run * (.05 + .035 * c4) - C.sq - Math.abs(shift) * .004 + br * .0012;
      for (const f of F) { const [lx, lz] = loc2(f.x, f.z), fy = f.yaw - R, pv = f.pitch > 0 ? HEEL : BALL, cp = Math.cos(f.pitch), sp = Math.sin(f.pitch), py = f.pitch > 0 ? 0 : .02, dz = pv - pv * cp - (ANK - py) * sp, dy = py + (ANK - py) * cp - pv * sp; f.fy = fy; f.a.set(lx + Math.sin(fy) * dz, dy + f.lift / SC + C.hop, lz + Math.cos(fy) * dz); f.hx = swy + f.q * HX * Math.cos(pYaw); f.hz = fz - f.q * HX * Math.sin(pYaw); const dh = Math.hypot(f.a.x - f.hx, f.a.z - f.hz), top = f.a.y + Math.sqrt(Math.max(.02, (LEG * .997) ** 2 - dh * dh)) + f.pen - f.q * HX * pRoll; if (top < y + C.hop) y = top - C.hop; mx += lx / 2; mz += lz / 2; }
      S.y += (y - S.y) * (S.y > y ? 1 : damp(26, dt)); const yy = S.y + C.hop; b.pelvis.position.set(swy, yy + (.93 - HIP), fz); b.pelvis.quaternion.copy(QP);
      // Hüftgelenke genau dort, wo das gedrehte Becken sie hat
      for (const f of F) {
        const s = f.q > 0 ? 'L' : 'R'; TV.set(f.q * HX, HIP - .93, 0).applyQuaternion(QP).add(b.pelvis.position); const ky = f.fy * .75 + pYaw * .25; TW.set(Math.sin(ky) + f.q * .05, .0, Math.cos(ky)); const flex = twoBone(TV, f.a, L1, L2, TW, -1); // Q1 = Oberschenkel im Körperraum
        b['leg' + s].quaternion.copy(QX.copy(QP).invert().multiply(Q1)); b['shin' + s].quaternion.setFromAxisAngle(XX, flex); Q2.setFromAxisAngle(XX, flex); Q1.multiply(Q2).invert(); Q3.setFromEuler(E1.set(-f.pitch, f.fy, 0, 'YXZ')); b['foot' + s].quaternion.copy(Q1.multiply(Q3)); b['toe' + s].quaternion.setFromAxisAngle(XX, f.pitch < 0 ? f.pitch * (f.sw ? Math.max(0, 1 - f.u * 3) : 1) : 0); f.flex = flex;
      }
      // ----- Oberkörper -----
      const cy = c1 * .075 * am * (1 - .3 * run) + C.tw; b.spine.rotation.set(lean * .4, (cy - pYaw) * .5, -pRoll * .7); b.chest.rotation.set(lean * .3 + br * .006, (cy - pYaw) * .5, -pRoll * .5); const bs = 1 + br * .006 * (1 - wk * .5); b.chest.scale.set(1, 1, bs);
      let hy = C.hy, hr = C.hr; if (o.look) { const [lx, lz] = loc2(o.look[0] + S.ox, o.look[2] + S.oz), a = Math.atan2(lx, lz); hy = clamp(a, -1.1, 1.1); hr = clamp(-Math.atan2(o.look[1] - 1.55, Math.hypot(lx, lz)), -.4, .5) * .8; } S.lk = (S.lk || 0) + (hy - (S.lk || 0)) * damp(6, dt); hy = S.lk + clamp(S.om * .1, -.35, .35) * 1; // Kopf geht beim Drehen voraus
      const hw = hy - cy, hp = hr - lean * .85; b.neck.rotation.set(hp * .4, hw * .35, 0); b.head.rotation.set(hp * .6 + Math.cos(4 * PI * S.phi) * .008 * am, hw * .65, C.hz - pRoll * .2);
      // ----- Arme: pendeln oder greifen -----
      for (const [s, q] of [['L', 1], ['R', -1]]) {
        const sw = q * Math.cos(2 * PI * S.phi - .25), a = sw * (.31 + run * .4) * am, el = .17 + (.1 - sw * .11) * am + run * 1.15 + br * .01, w = smooth(C[s][0]); // sw > 0: Arm hinten
        Q2.setFromEuler(E1.set(a - lean * .7 - .02 * am, 0, q * (.085 + .02 * run) - q * shift * q * .02, 'XYZ')); Q3.setFromAxisAngle(XX, -el); const up = b['arm' + s], fo = b['fore' + s], ha = b['hand' + s]; let tx = C[s][1], ty = C[s][2], tz = C[s][3], out = C.out;
        if (w > .01) { TV.set(q * SHX, SHY - CHY, -.005); TW.set(tx, ty, tz); if (hold == 'broom' && s == 'L' && act == 'sweep') TW.copy(S.grip || TW.set(.05, -.2, .3)); const sho = clamp((ty - .2) * .35, 0, .1); TV.y += sho * 0; PO.set(0, 0, 0); XA.set(q * (.55 + out * 1.6), -1 + Math.max(0, ty - .15) * .4, -.35 - out * .4); const fx = twoBone(TV, TW, A1, A2, XA.clone(), 1); Q2.slerp(Q1, w); QX.setFromAxisAngle(XX, -fx); Q3.slerp(QX, w); }
        up.quaternion.copy(Q2); fo.quaternion.copy(Q3); const wr = s == 'L' ? C.wl : C.wr, tn = s == 'L' ? C.tl : C.tr; ha.rotation.set((-.08 - wr) * 1, tn * w, s == 'R' ? C.wrz || 0 : 0, 'YXZ');
      }
      // ----- Werkzeug -----
      if (hold == 'broom' || S.tool == 'broom') { const bo = b.broom, r = C.R; bo.position.set(r[1] + .02, r[2] + .02, r[3] + .07); if (act == 'sweep') TV.set(r[1] + .22 + C.br * .34, -(CHY - .07) + C.sq, .82); else TV.set(r[1] - .02, -.9, r[3] + .25); TV.sub(bo.position); const l = TV.length(); TV.divideScalar(l); bo.quaternion.setFromUnitVectors(TW.set(0, -1, 0), TV); bo.position.addScaledVector(TV, act == 'sweep' ? l - 1.06 : -.1); (S.grip = S.grip || new T.Vector3()).set(r[1] + .02, r[2] + .02, r[3] + .07).addScaledVector(TV, .36); S.grip.x += .03; S.grip.z -= .06; }
      b.card.position.z = POS.card[2] + C.push; for (const n of TOOLS) { const on = n == tool || n == 'pen' && p.pen ? 1 : 0, c = S.big[n] || 0; if (c != on) { const z = S.big[n] = Math.abs(on - c) < .02 ? on : c + (on - c) * damp(16, dt); b[n].scale.setScalar(Math.max(.0001, z)); } } S.tool = tool;
      S.blink -= dt; if (S.blink < -.13) S.blink = 1.8 + Math.random() * 3.5; b.eyes.scale.y = p.eye === 0 || S.blink < 0 ? .1 : act == 'cheer' ? .6 : 1;
    }
    return { group, mesh, bones: b, state: S, feet: F, scale: SC, update, setLod(l) { l = l ? 1 : 0; if (l != lod) { lod = l; mesh.geometry = geoOf(role, seed, l, style); } }, dispose() { group.parent && group.parent.remove(group); mesh.skeleton.dispose(); } };
  }

  // ================= Passanten: ein Mesh je Bauart, Gang als gebackene Bilder =================
  const FR = 32, WV = 1.28; let baked = null;
  function bake() { // eine Figur auf dem Laufband, ein Doppelschritt in FR Bildern; je Bild die Knochenmatrizen als Textur
    if (baked) return baked; const nb = DEF.length, data = new Float32Array(FR * nb * 3 * 4), f = make({ role: 10, seed: 0, lod: 1 }), m = new T.Matrix4(), st = stepLen(WV / f.scale) * f.scale, dt = 2 * st / WV / (FR * 4); for (let i = 0; i < FR * 4 * 4; i++) f.update(dt, { speed: WV, act: 'walk', hold: '', tread: 1 }); f.state.blink = 9;
    let g = 0; while (frac(f.state.phi) > .02 && g++ < 400) f.update(dt, { speed: WV, act: 'walk', hold: '', tread: 1 });
    f.bones.eyes.scale.y = 1; for (let k = 0; k < FR; k++) { f.group.updateMatrixWorld(true); f.mesh.skeleton.bones.forEach((b, j) => { m.multiplyMatrices(b.matrixWorld, f.mesh.skeleton.boneInverses[j]); const e = m.elements; for (let r = 0; r < 3; r++) data.set([e[r], e[4 + r], e[8 + r], e[12 + r]], (k * nb * 3 + j * 3 + r) * 4); }); for (let i = 0; i < 4; i++) f.update(dt, { speed: WV, act: 'walk', hold: '', tread: 1 }); }
    const tex = new T.DataTexture(data, nb * 3, FR, T.RGBAFormat, T.FloatType); tex.minFilter = tex.magFilter = T.NearestFilter; tex.needsUpdate = true; f.dispose(); return baked = { tex, stride: 2 * st };
  }
  const crowdMat = tex => { const m = new T.MeshLambertMaterial({ vertexColors: true, color: mat.color }); m.onBeforeCompile = s => {
    s.uniforms.uB = { value: tex }; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      uniform sampler2D uB; attribute vec4 skinIndex, skinWeight; attribute vec2 slot; attribute float iPh; attribute vec3 iTop, iLeg, iSkin, iHair;
      mat4 bone(int j,int f){ vec4 a=texelFetch(uB,ivec2(j*3,f),0), b=texelFetch(uB,ivec2(j*3+1,f),0), c=texelFetch(uB,ivec2(j*3+2,f),0); return mat4(a.x,b.x,c.x,0., a.y,b.y,c.y,0., a.z,b.z,c.z,0., a.w,b.w,c.w,1.); }
      mat4 pose(){ float p=fract(iPh)*${FR}.; int f0=int(p)%${FR}, f1=(f0+1)%${FR}; float k=fract(p); mat4 r=mat4(0.); for(int i=0;i<2;i++){ float w=skinWeight[i]; if(w>0.){ int j=int(skinIndex[i]+.5); r+=(bone(j,f0)*(1.-k)+bone(j,f1)*k)*w; } } return r; }`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n mat4 PM=pose(); objectNormal=mat3(PM)*objectNormal;').replace('#include <begin_vertex>', 'vec3 transformed=(PM*vec4(position,1.)).xyz;')
      .replace('#include <color_vertex>', 'vColor=slot.x<.5?color:slot.x<1.5?iTop*slot.y:slot.x<2.5?iLeg*slot.y:slot.x<3.5?iSkin*slot.y:iHair*slot.y;'); }; return m; };
  const TOPS = ['#c8553d', '#3f7d9c', '#e0b04a', '#5b8c5a', '#8a5a86', '#d8dce0', '#3a4660', '#c77a94', '#4c9a8f', '#e08a4c'], LEGS = ['#33415c', '#2b2b33', '#5a6478', '#6b5744', '#455a4a', '#8a8478'];
  function crowd({ n = 14, paths = [], scene, parent, seed = 7 } = {}) {
    n = Math.min(14, n | 0); let sd = seed; const rnd = () => (sd = (sd * 16807 + 11) % 2147483647) / 2147483647, group = new T.Group(), W = []; const host = parent || scene; if (host) host.add(group);
    const P = (paths || []).map(l => { const p = (l.pts || l).map(q => Array.isArray(q) ? [+q[0], +q[1]] : [q.x, q.z]).filter((q, i, a) => !i || Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) > .05), c = [0]; for (let i = 1; i < p.length; i++) c.push(c[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return { p, c, L: c[c.length - 1] || 0, loop: p.length > 3 && Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < .6 }; }).filter(l => l.L > 6);
    const none = { group, tick() { }, walkers: W, paths: P, dispose() { group.parent && group.parent.remove(group); } }; if (!P.length || !n) return none;
    const at = (l, s) => { s = l.loop ? (s % l.L + l.L) % l.L : clamp(s, 0, l.L); let a = 0, b = l.c.length - 1; while (b - a > 1) { const m = (a + b) >> 1; l.c[m] <= s ? a = m : b = m; } const t = (s - l.c[a]) / (l.c[b] - l.c[a] || 1); return [mixn(l.p[a][0], l.p[b][0], t), mixn(l.p[a][1], l.p[b][1], t)]; }, soft = (l, s) => { let x = 0, z = 0; for (const [d, w] of [[-.9, .15], [-.45, .22], [0, .26], [.45, .22], [.9, .15]]) { const p = at(l, s + d); x += p[0] * w; z += p[1] * w; } return [x, z]; };
    const K = bake(), M = crowdMat(K.tex), B = [], tot = P.reduce((a, l) => a + l.L, 0), A = (k, s) => new T.InstancedBufferAttribute(new Float32Array(k * s), s);
    for (const [role, m] of [[10, Math.ceil(n / 2)], [11, Math.floor(n / 2)]]) { if (!m) continue; const src = geoOf(role, 0, 1), g = src.clone(), me = new T.InstancedMesh(g, M, m); for (const k of ['iTop', 'iLeg', 'iSkin', 'iHair']) g.setAttribute(k, A(m, 3)); g.setAttribute('iPh', A(m, 1)); me.frustumCulled = false; me.instanceMatrix.setUsage(T.DynamicDrawUsage); group.add(me); const c = new T.Color(), set = (k, i, h) => { c.set(h); g.attributes[k].setXYZ(i, c.r, c.g, c.b); };
      for (let i = 0; i < m; i++) { set('iTop', i, TOPS[rnd() * TOPS.length | 0]); set('iLeg', i, LEGS[rnd() * LEGS.length | 0]); const sk = SKIN[rnd() * SKIN.length | 0]; set('iSkin', i, sk); set('iHair', i, hairFor(sk, rnd() * 21 | 0)); let r = rnd() * tot, l = P[0]; for (const q of P) { if (r < q.L) { l = q; break; } r -= q.L; } W.push({ me, i, l, s: rnd() * l.L, d: W.length % 2 ? 1 : -1, v: 1.1 + rnd() * .3, h: (role == 11 ? .94 : 1) * (.96 + rnd() * .08), w: .94 + rnd() * .14, ph: rnd(), off: 0, ry: 0, wait: 0 }); } B.push(me); }
    const sh = new T.CanvasTexture((() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 1, 16, 16, 16); r.addColorStop(0, 'rgba(20,10,30,.5)'); r.addColorStop(1, 'rgba(20,10,30,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); return c; })()), pg = new T.PlaneGeometry(.95, .8); pg.rotateX(-PI / 2); const blob = new T.InstancedMesh(pg, new T.MeshBasicMaterial({ map: sh, transparent: true, depthWrite: false }), W.length); blob.frustumCulled = false; blob.renderOrder = 1; group.add(blob);
    const O = new T.Object3D(); let y = .0;
    const tick = (t, dt, o = {}) => { // o.d = Kameraabstand: weit draußen sieht man niemanden
      group.visible = !(o.d > 240) && !o.hide; if (!group.visible) return; if (o.y !== undefined) y = o.y; dt = Math.min(dt || .016, .1);
      W.forEach((w, n) => {
        let v = w.v; for (const q of W) if (q != w && q.l == w.l && q.d == w.d) { let g = (q.s - w.s) * w.d; if (w.l.loop) g = (g % w.l.L + w.l.L) % w.l.L; if (g > 0 && g < 1.6) v = Math.min(v, q.v * .97); }
        if (w.arc) { const a = w.arc, r = .28; a.t += v * dt / r; const k = Math.min(PI, a.t), c = [a.x + a.rx * Math.cos(k) * r + a.fx * Math.sin(k) * r, a.z + a.rz * Math.cos(k) * r + a.fz * Math.sin(k) * r]; w.ry = Math.atan2(a.fx * Math.cos(k) - a.rx * Math.sin(k), a.fz * Math.cos(k) - a.rz * Math.sin(k)); w.x = c[0]; w.z = c[1]; if (a.t >= PI) w.arc = null; }
        else { w.s += v * w.d * dt; if (!w.l.loop && (w.s < .95 && w.d < 0 || w.s > w.l.L - .95 && w.d > 0)) { const c = soft(w.l, w.s), e = soft(w.l, w.s + .3 * w.d), l = Math.hypot(e[0] - c[0], e[1] - c[1]) || 1, fx = (e[0] - c[0]) / l, fz = (e[1] - c[1]) / l; w.arc = { t: 0, x: c[0], z: c[1], fx, fz, rx: -fz, rz: fx }; w.d = -w.d; }
          else { const a = soft(w.l, w.s - .25 * w.d), c = soft(w.l, w.s + .25 * w.d), l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, fx = (c[0] - a[0]) / l, fz = (c[1] - a[1]) / l; w.x = (a[0] + c[0]) / 2 - fz * .28; w.z = (a[1] + c[1]) / 2 + fx * .28; const r = Math.atan2(fx, fz); w.ry = w.set ? w.ry + wrap(r - w.ry) * damp(10, dt) : r; w.set = 1; } }
        const mv = w.ox === undefined ? 0 : Math.hypot(w.x - w.ox, w.z - w.oz); w.ox = w.x; w.oz = w.z; w.ph = frac(w.ph + (mv < 1 ? mv : 0) / (K.stride * w.h)); O.position.set(w.x, y, w.z); O.rotation.set(0, w.ry, 0); O.scale.set(w.h * w.w, w.h, w.h); O.updateMatrix(); w.me.setMatrixAt(w.i, O.matrix); w.me.geometry.attributes.iPh.setX(w.i, w.ph); O.position.y = y + .03; O.scale.set(1, 1, 1); O.updateMatrix(); blob.setMatrixAt(n, O.matrix);
      }); for (const m of B) { m.instanceMatrix.needsUpdate = true; m.geometry.attributes.iPh.needsUpdate = true; } blob.instanceMatrix.needsUpdate = true;
    }; tick(0, .016);
    return { group, tick, walkers: W, paths: P, stride: K.stride, dispose() { group.parent && group.parent.remove(group); for (const m of B) { m.geometry.dispose(); m.dispose(); } M.dispose(); blob.geometry.dispose(); blob.material.dispose(); blob.dispose(); sh.dispose(); } };
  }
  return { make, crowd, geoOf, HOLD, TOOLS, stepLen, _: { DEF, BI, POS, bake } };
})();
window.People = People;
