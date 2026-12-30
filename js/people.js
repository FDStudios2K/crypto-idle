/* Menschen: People.make() = eine Figur, People.crowd() = instanzierte Passanten.
   Modelle und aufgezeichnete Bewegungen: Microsoft Rocketbox (MIT, siehe js/fig/LICENSE.txt), verkleinert mit tools/figuren im Projektordner.
   Eine Figur je Datei (js/fig/<name>.js + img/fig/<name>.webp), geladen erst, wenn sie gebraucht wird; bis dahin bleibt group leer.
   Ablauf je Bild: Bewegung abspielen und überblenden, Oberkörper und Kopf ausrichten, Hände an Gegenstände (Arm-IK), Füße am Boden festhalten (Bein-IK).
   Der Aufrufer bewegt nur group.position und group.rotation.y. Blick nach +z, links = +x. */
const FIG = (() => { // Lager für Figuren und Bewegungen
  const D = {}, wait = {}, bytes = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
  const done = k => { const l = wait[k]; wait[k] = 1; if (Array.isArray(l)) for (const f of l) f(); };
  function need(k, f) { // f läuft, sobald die Datei da ist
    if (D[k]) return f && f(); const l = wait[k]; if (l) { f && l.push && l.push(f); return; } wait[k] = f ? [f] : []; let n = 0;
    const go = () => { const s = document.createElement('script'); s.src = `js/fig/${k}.js`; s.onerror = () => { s.remove(); if (n++ < 6) setTimeout(go, 1500 * n); }; document.head.append(s); }; go();
  }
  return { D, need, put(k, m, s) { D[k] = { m, b: bytes(s) }; done(k); }, anim(m, s) { D.bewegung = { ...m, d: new Int16Array(bytes(s)) }; done('bewegung'); },
    mehr(m, s) { const d = new Int16Array(bytes(s)); for (const k in m) m[k].d = d; D.einbruch = m; done('einbruch'); } }; // zusätzliche Bewegungen mit eigenem Datenblock
})();
window.FIG = FIG;
const People = (() => {
  const T = THREE, PI = Math.PI, clamp = (v, a, b) => v < a ? a : v > b ? b : v, damp = (k, dt) => 1 - Math.exp(-k * dt), smooth = x => (x = clamp(x, 0, 1), x * x * (3 - 2 * x)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), frac = x => x - Math.floor(x), mixn = (a, b, t) => a + (b - a) * t;
  const V = () => new T.Vector3(), QN = () => new T.Quaternion(), v1 = V(), v2 = V(), v3 = V(), v4 = V(), v5 = V(), q1 = QN(), q2 = QN(), q3 = QN(), m1 = new T.Matrix4(), UP = V().set(0, 1, 0), ONE = V().set(1, 1, 1), ZX = V().set(0, 0, 1);

  // ================= Knochen (Reihenfolge wie in den Dateien) =================
  const side = s => ['Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Finger0', 'Finger01', 'Finger2', 'Finger21', 'Thigh', 'Calf', 'Foot', 'Toe0'].map(b => s + ' ' + b), BONES = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', ...side('L'), ...side('R')], NB = BONES.length;
  const PAR = [-1, 0, 1, 2, 3, 4, 4, 6, 7, 8, 9, 10, 9, 12, 1, 14, 15, 16, 4, 18, 19, 20, 21, 22, 21, 24, 1, 26, 27, 28], SP1 = 2, SP2 = 3, HEAD = 5, ARM = [7, 19], LEG = [14, 26]; // ab Arm: Oberarm, Unterarm, Hand, Daumen 2, Finger 2; ab Bein: Oberschenkel, Unterschenkel, Fuß, Zehen
  const MASK = { rechts: BONES.map((_, i) => i >= 18 && i <= 25 || i == HEAD) };

  // ================= Wer sieht wie aus =================
  // Rolle 0 = eigene Figur (drei Stufen je Standort), 1..9 = E.STAFF: Praktikant, Technikerin, Testerin, Kältetechniker, Traderin, Elektriker, Security, Managerin, KI-Makler; 10 = Paketbote, 11 = Dieb mit Sturmhaube, je nach Nummer einer von zweien (js/fig/dieb.js, dieb2.js)
  const WHO = ['ich', 'aushilfe', 'technik', 'test', 'kaelte', 'trade', 'strom', 'wache', 'chefin', 'makler', 'bote', 'dieb'], FEM = [0, 0, 1, 1, 0, 1, 0, 0, 1, 0, 0, 0], WALKERS = ['geh1', 'geh2', 'geh3', 'geh4', 'geh5', 'geh6'], nameOf = (role, loc, seed) => role == 11 && seed % 2 ? 'dieb2' : role ? WHO[role] : 'ich' + (loc >= 10 ? 3 : loc >= 6 ? 2 : 1);
  const LIGHT = new T.Color(1.3, 1.27, 1.24); // etwas heller als die Umgebung, damit sie sich vom Raum abheben
  const models = {};
  function model(k) { // Rohdaten -> Geometrie, Material, Ruhelage
    if (models[k]) return models[k]; const { m, b } = FIG.D[k], n = m.v; let o = 0; const cut = (A, l) => { const a = new A(b, o, l); o += l * A.BYTES_PER_ELEMENT; return a; }, p = cut(Int16Array, n * 3), uv = cut(Uint16Array, n * 2), i0 = cut(Uint16Array, m.i[0]), i1 = cut(Uint16Array, m.i[1]), no = cut(Int8Array, n * 3), ji = cut(Uint8Array, n * 4), wt = cut(Uint8Array, n * 4);
    const P = Float32Array.from(p, v => v / 32767 * m.s), N = Float32Array.from(no, v => v / 127), at = { position: new T.BufferAttribute(P, 3), normal: new T.BufferAttribute(N, 3), uv: new T.BufferAttribute(uv, 2, true), skinIndex: new T.BufferAttribute(new Uint16Array(ji), 4), skinWeight: new T.BufferAttribute(wt, 4, true) };
    const geo = ix => { const g = new T.BufferGeometry(); for (const a in at) g.setAttribute(a, at[a]); g.setIndex(new T.BufferAttribute(ix, 1)); return g; };
    const map = new T.TextureLoader().load(`img/fig/${k}.webp`, () => { M.ready = true; }); map.flipY = false; map.anisotropy = 4;
    const M = models[k] = { t: m.t.map(a => V().set(...a)), W: [], P: [], inv: [], geo: [geo(i0), i1.length ? geo(i1) : null], mat: new T.MeshLambertMaterial({ map, color: LIGHT, alphaTest: .42 }), hip: m.t[0][1], ready: false }; if (!M.geo[1]) M.geo[1] = M.geo[0];
    for (let j = 0; j < NB; j++) { const q = QN().set(...(j ? m.q[j] : m.pq)), a = PAR[j]; if (a < 0) { M.W[j] = q; M.P[j] = M.t[j].clone(); } else { M.W[j] = M.W[a].clone().multiply(q); M.P[j] = M.t[j].clone().applyQuaternion(M.W[a]).add(M.P[a]); } M.inv[j] = new T.Matrix4().compose(M.P[j], M.W[j], ONE).invert(); }
    M.la = LEG.map(j => [M.t[j + 1].length(), M.t[j + 2].length()]); M.toe = LEG.map(j => M.P[j + 3].y); M.k = M.hip / .9; return M;
  }

  // ================= Bewegungen =================
  // c = Aufnahme (m_/f_ davor), r = Tempo, tool = Gegenstand, two = beidhändig, m = nur diese Knochen
  const ACT = { idle: {}, screw: { c: 'arbeit', tool: 'wrench' }, repair: { c: 'arbeit', r: 1.45, tool: 'wrench' }, insert: { two: 'card', tool: 'card' }, dust: { tool: 'can' }, tablet: { two: 'tablet', tool: 'tablet' }, gauge: { c: 'text', tool: 'gauge' }, plan: { two: 'plan', tool: 'plan' }, clip: { c: 'notiz', tool: 'clip' }, phone: { c: 'tel', tool: 'phone' }, radio: { c: 'funk', tool: 'radio' }, type: { c: 'tisch' }, drink: { c: 'trink', tool: 'cup' }, inspect: { c: 'denk' }, sleep: { c: 'gaehn' }, sweep: { tool: 'broom' }, carry: { two: 'box', tool: 'box' }, wave: { c: 'wink' }, cheer: { c: 'jubel' }, clap: { c: 'klatsch' }, stretch: { c: 'streck' }, scratch: { c: 'kratz' },
    // base = Grundhaltung statt Stehen, halt = am Ende der Aufnahme stehen bleiben
    setzen: { c: 'setz', halt: 1 }, sitzen: { base: 'sitz' }, sitzschau: { base: 'sitz', c: 'sitzum' }, sitztel: { base: 'sitz', c: 'tel', tool: 'phone', m: 1 }, aufstehen: { c: 'auf', base: 'sitz', halt: 1 },
    hocken: { c: 'hock', halt: 1 }, hockschraub: { base: 'hockt', tool: 'wrench' }, hochkommen: { c: 'hoch', base: 'hockt', halt: 1 },
    notiz: { c: 'notiz', tool: 'block' }, rede: { c: 'rede' }, umsehen: { c: 'um' }, werk: { c: 'tisch', tool: 'wrench' }, karte: {},
    // Einbruch (Aufnahmen in js/fig/einbruch.js): Tür aufhebeln, mit der Schulter auframmen, an der Tür zerren, Schmiere stehen, Hände hoch, erschrecken
    hebeln: { tool: 'brech' }, rammen: { c: 'ramm', tool: 'brech1', r: 1.25 }, zerren: { c: 'zerr', r: 1.5 }, ducken: { c: 'hock', r: 2.6, halt: 1 }, lauern: { base: 'hockt', c: 'lauer' }, hoch: { c: 'hoch', base: 'hockt', r: 3, halt: 1 }, ergeben: {}, schreck: {} };
  const clipOf = (c, fem) => { const A = FIG.D.bewegung.clips, B = FIG.D.einbruch || {}, a = (fem ? 'f_' : 'm_') + c, b = (fem ? 'm_' : 'f_') + c; return A[a] || B[a] || A[b] || B[b]; }, lenOf = C => (C.k == 'e' || C.k == 'p' ? C.n - 1 : C.n) / C.f;
  // Aufnahme C zur Zeit t mit Gewicht w in die Haltung (Q = Drehungen, P = Becken) mischen
  function sample(C, t, w, Q, P, k, mask) {
    if (w <= .001) return; const d = C.d || FIG.D.bewegung.d, L = lenOf(C), n = C.n, sz = 3 + C.b.length * 3; if (C.k == 'e') t = clamp(t, 0, L); else if (C.k == 'p') { t = (t % (2 * L) + 2 * L) % (2 * L); if (t > L) t = 2 * L - t; } else t = (t % L + L) % L;
    const f = t * C.f, i0 = Math.min(n - 1, Math.floor(f)), i1 = C.k == 'e' || C.k == 'p' ? Math.min(n - 1, i0 + 1) : (i0 + 1) % n, u = f - i0, a = C.o + i0 * sz, b = C.o + i1 * sz, I = 1 / 32767, full = w > .999;
    if (!mask) { const h = k / C.h * 1e-4; v1.set(d[a] + (d[b] - d[a]) * u, d[a + 1] + (d[b + 1] - d[a + 1]) * u, d[a + 2] + (d[b + 2] - d[a + 2]) * u).multiplyScalar(h); full ? P.copy(v1) : P.lerp(v1, w); }
    const put = (j, x, y, z, s) => { const q = Q[j]; if (full) q.set(x, y, z, s).normalize(); else { const g = q.x * x + q.y * y + q.z * z + q.w * s < 0 ? -w : w, e = 1 - w; q.set(q.x * e + x * g, q.y * e + y * g, q.z * e + z * g, q.w * e + s * g).normalize(); } };
    for (let l = 0; l < C.b.length; l++) { const j = C.b[l]; if (mask && !mask[j]) continue; const p = a + 3 + l * 3, q = b + 3 + l * 3, x0 = d[p] * I, y0 = d[p + 1] * I, z0 = d[p + 2] * I, w0 = Math.sqrt(Math.max(0, 1 - x0 * x0 - y0 * y0 - z0 * z0)), x1 = d[q] * I, y1 = d[q + 1] * I, z1 = d[q + 2] * I, w1 = Math.sqrt(Math.max(0, 1 - x1 * x1 - y1 * y1 - z1 * z1)), g = x0 * x1 + y0 * y1 + z0 * z1 + w0 * w1 < 0 ? -u : u, e = 1 - u; put(j, x0 * e + x1 * g, y0 * e + y1 * g, z0 * e + z1 * g, w0 * e + w1 * g); }
    for (const j in C.x) if (!mask || mask[j]) { const x = C.x[j]; put(+j, x[0], x[1], x[2], x[3]); }
  }
  const bone = (R, M, j) => { const a = PAR[j]; if (a < 0) { R.W[j].copy(R.Q[j]); R.P[j].copy(R.hip); } else { R.W[j].multiplyQuaternions(R.W[a], R.Q[j]); R.P[j].copy(M.t[j]).applyQuaternion(R.W[a]).add(R.P[a]); } };
  const fk = (R, M, from = 0, to = NB) => { for (let j = from; j < to; j++) bone(R, M, j); };
  const local = (R, j) => R.Q[j].copy(R.W[PAR[j]]).invert().multiply(R.W[j]); // nach einer Drehung im Raum zurückrechnen
  // Zwei Glieder ab Knochen j so stellen, dass das Ende auf Z liegt; pole = Richtung für das Gelenk. w mischt mit der Haltung davor
  function reach(R, M, j, Z, pole) {
    const S = R.P[j], a = M.t[j + 1].length(), b = M.t[j + 2].length(); v1.subVectors(Z, S); const l = clamp(v1.length(), Math.abs(a - b) + .02, (a + b) * .9985); v1.normalize();
    const bend = PI - Math.acos(clamp((a * a + b * b - l * l) / (2 * a * b), -1, 1)); R.Q[j + 1].set(0, 0, -Math.sin(bend / 2), Math.cos(bend / 2)); bone(R, M, j + 1); bone(R, M, j + 2);
    v2.subVectors(R.P[j + 2], S).normalize(); q1.setFromUnitVectors(v2, v1); R.W[j].premultiply(q1); if (pole) { v2.subVectors(v3.copy(M.t[j + 1]).applyQuaternion(R.W[j]), v4.copy(v1).multiplyScalar(v3.dot(v1))); v4.copy(pole).addScaledVector(v1, -pole.dot(v1)); if (v2.lengthSq() > 1e-7 && v4.lengthSq() > 1e-7) { const g = Math.atan2(v3.crossVectors(v2, v4).dot(v1), v2.dot(v4)); R.W[j].premultiply(q1.setFromAxisAngle(v1, g)); } }
    local(R, j); bone(R, M, j + 1); bone(R, M, j + 2);
  }

  // ================= Gegenstände =================
  // Tasche der Diebe: Rolle quer, oben Reißverschluss und Griffe. Offen (sack1) klafft sie oben auf; sack2 ist der Gurt um die Brust
  const TA = '#2f3b4d', TB = '#1f2733', rolle = () => { const g = new T.LatheGeometry([[0, -.31], [.1, -.305], [.142, -.27], [.15, -.2], [.156, 0], [.15, .2], [.142, .27], [.1, .305], [0, .31]].map(a => new T.Vector2(...a)), 18); return g; };
  const HOLD = {}; for (const a in ACT) if (ACT[a].tool) HOLD[a] = ACT[a].tool;
  const toolMat = new T.MeshLambertMaterial({ vertexColors: true, color: new T.Color(1.1, 1.1, 1.1) }), toolGeo = {};
  // In der Hand: x = Finger, y = aus der Handfläche heraus, z = zum Daumen. Beidhändige: x = rechts/links, y = oben, z = vorn
  const PARTS = {
    wrench: b => { b.box(.013, .008, .16, '#c3cbd4', 0, 0, .05); b.ring(.019, .007, '#c3cbd4', 0, 0, .145, { arc: PI * 1.5, rx: PI / 2, ry: PI * .75 }); },
    brech: b => { b.cyl(.013, .013, .62, '#3a6fb0', 0, 0, .0, { seg: 8 }); b.cyl(.0135, .009, .07, '#c9d2da', .012, .335, 0, { rz: -.4, seg: 6 }); b.ring(.045, .0125, '#3a6fb0', -.045, -.31, 0, { arc: PI * 1.1, rz: PI }); b.box(.02, .05, .03, '#c9d2da', -.092, -.3, 0); },
    brech1: b => { b.cyl(.013, .013, .62, '#3a6fb0', 0, 0, .1, { rx: PI / 2, seg: 8 }); b.ring(.045, .0125, '#3a6fb0', -.045, 0, -.21, { arc: PI * 1.1, rx: PI / 2 }); b.cyl(.009, .0135, .07, '#c9d2da', .012, 0, .44, { rx: PI / 2, seg: 6 }); },
    cup: b => { b.cyl(.037, .03, .09, '#f7f4ee', 0, 0, .01, { rx: PI / 2 }); b.cyl(.032, .032, .004, '#4a2c1c', 0, 0, .0555, { rx: PI / 2 }); b.ring(.022, .005, '#f7f4ee', -.042, 0, .01, { rx: PI / 2 }); },
    phone: b => { b.box(.142, .009, .07, '#1b1e2a', 0, 0, 0); b.box(.128, .002, .062, '#7fd4f0', 0, .0052, 0); },
    radio: b => { b.box(.13, .034, .056, '#16181e', 0, 0, 0); b.cyl(.005, .005, .11, '#16181e', .115, 0, .015, { rz: PI / 2, seg: 6 }); b.box(.03, .003, .03, '#7dffb0', .03, .018, 0); },
    gauge: b => { b.box(.15, .032, .075, '#e8b92e', 0, 0, 0); b.box(.05, .003, .05, '#bff5cc', .035, .0165, 0); b.cyl(.004, .004, .12, '#c23a30', .13, 0, .02, { rz: PI / 2, seg: 6 }); },
    can: b => { b.cyl(.026, .026, .15, '#d0443c', 0, 0, .02, { rx: PI / 2 }); b.cyl(.01, .02, .022, '#eeeeee', 0, 0, .106, { rx: PI / 2 }); b.cyl(.003, .003, .11, '#e8b92e', .06, 0, .112, { rz: PI / 2, seg: 5 }); },
    clip: b => { b.box(.3, .009, .22, '#7a4c2c', 0, 0, 0); b.box(.26, .004, .19, '#ffffff', .008, .007, 0); b.box(.022, .014, .08, '#c5ccd6', -.13, .009, 0); for (let k = 0; k < 5; k++) b.box(.006, .002, .13, '#6b7a94', -.08 + k * .035, .0095, 0); },
    block: b => { b.box(.17, .012, .115, '#f4c430', 0, 0, 0); b.box(.16, .006, .108, '#ffffff', .004, .009, 0); for (let k = 0; k < 7; k++) b.box(.012, .02, .007, '#8a93a0', -.083, .004, -.045 + k * .015); for (let k = 0; k < 5; k++) b.box(.004, .002, .08, '#5b7fc0', -.045 + k * .025, .0125, 0); },
    pen: b => b.cyl(.0045, .003, .14, '#2b4a9a', 0, 0, .0, { rx: PI / 2, seg: 6 }),
    tablet: b => { b.box(.27, .011, .19, '#20242e', 0, 0, 0); b.box(.248, .003, .168, '#8fdcf4', 0, .0068, 0); b.box(.1, .003, .035, '#3f9a55', -.045, .0075, .04); b.box(.06, .003, .1, '#f2f6fa', .07, .0075, 0); },
    card: b => { b.box(.32, .13, .046, '#2a2d34', 0, 0, 0); for (const s of [-1, 1]) { b.cyl(.05, .05, .006, '#0d0e11', s * .078, 0, .025, { rx: PI / 2 }); b.ring(.05, .005, '#d8544a', s * .078, 0, .028); } b.box(.2, .009, .017, '#d8544a', 0, .069, 0); b.box(.2, .012, .008, '#d9a93a', -.02, -.07, 0); },
    plan: b => { b.box(.46, .004, .31, '#4a82cc', 0, 0, 0); for (const [x, z, w, d] of [[-.1, .05, .12, .06], [.09, 0, .13, .1], [-.08, -.08, .16, .03]]) b.box(w, .003, d, '#e8f2ff', x, .003, z); },
    box: b => { b.box(.36, .25, .27, '#cf9f62', 0, 0, 0); b.box(.055, .253, .273, '#ecd6a6', 0, 0, 0); b.box(.11, .07, .004, '#fbf7ee', .1, .03, .137); },
    sack: b => { b.geo(rolle(), TA, 0, 0, 0, { rz: PI / 2 }); for (const x of [-.13, .13]) { b.ring(.156, .011, TB, x, 0, 0, { ry: PI / 2 }); for (const z of [-1, 1]) b.ring(.075, .009, TB, x * .0, .13, z * .06, { arc: PI, rx: z * .5 }); } b.box(.44, .008, .016, '#aeb6c2', 0, .154, 0); for (const x of [-1, 1]) b.cyl(.075, .075, .006, TB, x * .309, 0, 0, { rz: PI / 2 }); },
    sack1: b => { b.geo(rolle(), TA, 0, 0, 0, { rz: PI / 2 }); for (const x of [-.13, .13]) b.ring(.156, .011, TB, x, 0, 0, { ry: PI / 2 }); b.geo(new T.SphereGeometry(1, 18, 6).scale(.25, .022, .098), '#0b0d12', 0, .142, 0); b.geo(new T.TorusGeometry(1, .13, 5, 22).rotateX(PI / 2).scale(.25, .13, .1), '#43526a', 0, .15, 0); for (const z of [-1, 1]) b.ring(.075, .009, TB, 0, .1, z * .135, { arc: PI, rx: z * 1.1 }); },
    sack2: b => b.geo(new T.TorusGeometry(1, .06, 5, 26).scale(.215, .335, .22), TB, 0, 0, 0),
    broom: b => { b.cyl(.0125, .0125, 1.5, '#c08a50', 0, -.29, 0, { seg: 7 }); b.box(.32, .036, .058, '#c23a30', 0, -1.045, 0); b.box(.31, .08, .052, '#e0b84a', 0, -1.1, 0); }
  };
  function toolOf(n) {
    if (toolGeo[n]) return toolGeo[n]; const P = [], N = [], C = [], I = [], E = new T.Euler(), add = (g, c, x, y, z, o = {}) => { m1.compose(v1.set(x, y, z), q1.setFromEuler(E.set(o.rx || 0, o.ry || 0, o.rz || 0)), ONE); g.applyMatrix4(m1); const s = P.length / 3, k = new T.Color(c); P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) C.push(k.r, k.g, k.b); for (const i of g.index.array) I.push(s + i); g.dispose(); };
    PARTS[n]({ box: (w, h, d, c, ...p) => add(new T.BoxGeometry(w, h, d), c, ...p), cyl: (a, b, h, c, x, y, z, o = {}) => add(new T.CylinderGeometry(a, b, h, o.seg || 12), c, x, y, z, o), geo: (g, c, x, y, z, o) => add(g, c, x, y, z, o), ring: (r, t, c, x, y, z, o = {}) => add(new T.TorusGeometry(r, t, 5, 14, o.arc || PI * 2), c, x, y, z, o) });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); return toolGeo[n] = g;
  }
  // Lage in der Hand: [x, y, z, Drehung um x, y, z] zur Hand; links gilt für clip
  const INHAND = { wrench: [.088, .034, 0, 0, 0, 0], brech1: [.088, .034, 0, 0, 0, 0], cup: [.085, .05, 0, 0, 0, 0], phone: [.085, .03, 0, 0, 0, 0], radio: [.085, .04, 0, 0, 0, 0], gauge: [.1, .04, 0, 0, 0, 0], can: [.088, .042, 0, 0, 0, 0], pen: [.105, .04, .02, 0, .5, 0], clip: [.13, .03, 0, 0, 0, 0], block: [.12, .03, 0, 0, 0, 0] };
  // Beidhändig: Mitte und Neigung im Brustraum (Ruhelage, Meter bei 1,75 m), Handgelenk links/rechts, Fingerrichtung, Richtung der Handfläche (links; rechts gespiegelt)
  const TWO = {
    tablet: { p: [.02, 1.12, .37], rx: .62, L: [.165, 1.07, .27], lf: [-.55, .12, .8], ln: [-.25, .93, -.1], R: [-.14, 1.17, .22], rf: [.42, -.3, .85], rn: [.2, -.95, -.25] },
    card: { p: [0, 1.1, .4], rx: 0, L: [.2, 1.09, .3], lf: [-.12, .05, 1], ln: [-1, 0, 0] },
    plan: { p: [0, 1.12, .38], rx: .8, L: [.235, 1.05, .28], lf: [-.2, .25, 1], ln: [-.75, .6, 0] },
    box: { p: [0, 1.06, .41], rx: 0, L: [.215, 1.02, .28], lf: [-.1, .0, 1], ln: [-1, .1, 0] }
  };

  const SACK = [.36, .4, .34]; // Öffnung der Tasche neben dem linken Fuß
  const hebel = t => { const p = t % 1.25; return p < .75 ? smooth(p / .75) * .55 + Math.sin(p * 40) * .02 : p < .9 ? .55 + (p - .75) / .15 * .45 : 1 - smooth((p - .9) / .35); }; // ansetzen, drücken, Ruck, zurück

  // ================= Eine Figur =================
  function dur(role, act) { // Länge einmaliger Bewegungen, damit der Aufrufer passend lange wartet
    const c = ACT[act] && ACT[act].c; if (!c || !FIG.D.bewegung) return 0; const C = clipOf(c, FEM[role]); if (!C) return 0; return C.k == 'e' ? lenOf(C) : 0; }
  function make({ role = 1, seed = 0, lod = 0, loc = 0 } = {}) {
    const group = new T.Group(), fem = FEM[role], name = nameOf(role, loc, seed), SC = role ? (1 + ((seed * 31 + role * 17) % 9 - 4) * .009) * .985 : .985, S = { ph: (seed * .37 + role * .23) % 1, q: (seed * 13.1 + role * 5.7) % 40, act: '', t: 0, tr: [], wk: 0, run: 0, v: 0, om: 0, px: 0, pz: 0, pyaw: 0, ox: 0, oz: 0, first: true, big: 0, tool: '', hy: 0, hp: 0, lw: 0, sq: 0, le: 0, tw: 0, arm: [0, 0], off: false };
    const R = { Q: BONES.map(QN), W: BONES.map(QN), P: BONES.map(V), hip: V(), old: [QN(), QN(), QN()], pole: V(), CQ: QN() }, F = [0, 1].map(i => ({ i, on: false, x: 0, z: 0, yaw: 0, dx: 0, dz: 0, dy: 0, sw: null, a: V(), q: QN(), toe: V(), lx: 0, lz: 0 })); let M = null, mesh = null, prop = null, prop2 = null; const H = [0, 1].map(() => ({ p: V(), q: QN() })), fing = [0, 0];
    const api = { group, get mesh() { return mesh; }, rig: R, state: S, feet: F, scale: SC, update, setLod(l) { l = l ? 1 : 0; if (l != lod) { lod = l; if (mesh) mesh.geometry = M.geo[l]; } }, dispose() { S.off = true; group.parent && group.parent.remove(group); if (mesh) mesh.skeleton.dispose(); } };
    const init = () => {
      if (S.off || mesh || !FIG.D[name] || !FIG.D.bewegung) return; M = model(name); const bs = BONES.map(() => new T.Bone()), sk = new T.Skeleton(bs, M.inv); mesh = new T.SkinnedMesh(M.geo[lod ? 1 : 0], M.mat); mesh.bindMode = 'detached'; mesh.bind(sk, new T.Matrix4()); mesh.frustumCulled = false; mesh.castShadow = true; mesh.scale.setScalar(SC); mesh.visible = false; group.add(mesh);
      sk.update = () => { if (sk.boneTexture) sk.boneTexture.needsUpdate = true; }; // die Matrizen schreibt update() selbst
      prop = new T.Mesh(toolOf('cup'), toolMat); prop2 = new T.Mesh(toolOf('pen'), toolMat); for (const p of [prop, prop2]) { p.castShadow = true; p.visible = false; p.matrixAutoUpdate = false; p.frustumCulled = false; mesh.add(p); }
    };
    FIG.need('bewegung', init); FIG.need(name, init);

    const hand = (i, x, y, z, f, n) => { // Ziel für Hand i im Brustraum; f = Finger, n = Handfläche
      const h = H[i]; h.p.set(x, y * M.k, z); v1.set(...f).normalize(); v2.set(...n); v2.addScaledVector(v1, -v2.dot(v1)).normalize(); v3.crossVectors(v1, v2); h.q.setFromRotationMatrix(m1.makeBasis(v1, v2, v3)); };
    const chest = v => v.sub(M.P[SP2]).applyQuaternion(R.CQ).add(R.P[SP2]);
    const mir = a => [-a[0], a[1], a[2]];

    function update(dt, o = {}) {
      dt = Math.min(dt, .1); if (dt <= 0) return; const act = o.act || 'idle', Y = group.rotation.y, D = ACT[act] || ACT.idle; if (act != S.act) { S.act = act; S.t = 0; S.fresh = 1; } S.t += dt; S.q += dt;
      // ----- tatsächliche Bewegung messen -----
      if (o.tread && o.speed) { S.ox += Math.sin(Y) * o.speed * dt; S.oz += Math.cos(Y) * o.speed * dt; } const X = group.position.x + S.ox, Z = group.position.z + S.oz, jump = S.first || Math.hypot(X - S.px, Z - S.pz) > .7; if (jump) { S.px = X; S.pz = Z; S.pyaw = Y; S.v = o.tread ? o.speed || 0 : 0; }
      const fest = !!(D.base || act == 'setzen' || act == 'hocken' || act == 'ducken'), vr = fest ? 0 : Math.hypot(X - S.px, Z - S.pz) / dt; S.v += (vr - S.v) * damp(14, dt); S.om += (wrap(Y - S.pyaw) / dt - S.om) * damp(12, dt); S.px = X; S.pz = Z; S.pyaw = Y; if (!mesh) return;
      if (!mesh.visible && M.ready) mesh.visible = true; const Q = R.Q, k = M.hip, cat = FIG.D.bewegung.clips, G1 = cat[fem ? 'f_geh' : 'm_geh'], G2 = o.flucht && FIG.D.einbruch ? FIG.D.einbruch.m_sprint : cat[fem ? 'f_renn' : 'm_renn'];
      // ----- Grundhaltung: Stehen, Gehen, Rennen nach Tempo -----
      const wk0 = smooth(S.v / .62); S.wk += (wk0 - S.wk) * (jump ? 1 : damp(wk0 > S.wk ? 14 : 9, dt)); S.run += (smooth((S.v - 1.75) / .65) - S.run) * (jump ? 1 : damp(8, dt)); const wk = S.wk < .01 ? 0 : S.wk, stride = mixn(G1.v * lenOf(G1) / G1.h, G2.v * lenOf(G2) / G2.h, S.run) * k * SC * mixn(.62, 1, clamp(S.v / 1.15, 0, 1));
      if (wk) S.ph = frac(S.ph + vr * dt / stride); else S.start = 1; if (S.start && wk) { S.start = 0; S.ph = S.q % 2 < 1 ? .52 : .02; }
      { const b = D.base && (!D.halt || !S.tr[0] || S.tr[0] != S.cur || S.tr[0].w < 1 || S.fresh) ? D.base : 'steh'; sample(clipOf(b, fem), S.q, 1, Q, R.hip, k); } if (wk) { const w = wk * mixn(.8, 1, clamp(S.v / 1.1, 0, 1)); sample(G1, S.ph * lenOf(G1), w, Q, R.hip, k); if (S.run > .01) sample(G2, S.ph * lenOf(G2), S.run * w, Q, R.hip, k); }
      // ----- Tätigkeiten darüberblenden -----
      const hold = o.hold !== undefined ? o.hold : D.tool || '', walkArm = act == 'walk' && (hold == 'phone' || hold == 'radio'), want = act == 'walk' ? walkArm ? clipOf(hold == 'phone' ? 'tel' : 'funk', fem) : null : D.c ? clipOf(D.c, fem) : null, mask = walkArm || D.m ? MASK.rechts : null; let top = S.tr[0];
      if (S.fresh || !top && want) { S.fresh = 0; if (want && (!top || top.C != want || top.m != mask || want.k == 'e')) S.tr.unshift(top = { C: want, m: mask, t: want.k == 'e' ? 0 : S.q * 1.7 % lenOf(want), w: S.first ? 1 : 0, r: D.r || 1 }); else if (!want) top = null; else top.r = D.r || 1; S.cur = want ? top : null; }
      for (const a of S.tr) { a.t += dt * a.r; const end = a.C.k == 'e' && a != S.cur ? 1 : 0, on = a == S.cur && (D.halt || !(a.C.k == 'e' && a.t > lenOf(a.C) - .28)) ? 1 : 0; a.w = clamp(a.w + (on ? dt / .38 : -dt / (end ? .3 : .34)), 0, 1); }
      while (S.tr.length > 1 && S.tr[S.tr.length - 1].w <= 0 || S.tr.length > 4) S.tr.pop(); if (S.tr.length == 1 && S.tr[0].w <= 0 && S.tr[0] != S.cur) S.tr.length = 0;
      for (let i = S.tr.length - 1; i >= 0; i--) { const a = S.tr[i]; sample(a.C, a.t, smooth(a.w), Q, R.hip, k, a.m); }
      fk(R, M);

      // ----- Fußpunkte der Haltung merken, bevor sich der Körper neigt -----
      const mov = S.wk > .3; for (const f of F) { const j = LEG[f.i]; f.a.copy(R.P[j + 2]); f.q.copy(R.W[j + 2]); f.toe.copy(R.P[j + 3]); const lv = Math.hypot(f.toe.x - f.lx, f.toe.z - f.lz) / dt; f.lx = f.toe.x; f.lz = f.toe.z; const C = S.run > .5 ? G2 : G1, [a, b] = C.c[f.i], e = b < a ? b + 1 : b, p = S.ph < a - .02 ? S.ph + 1 : S.ph; f.c = mov ? p >= a && p < e : f.toe.y < M.toe[f.i] + .03 && lv < .3; }

      // ----- Zusätze, für die es keine Aufnahme gibt -----
      const s = Math.sin, t = o.t === undefined ? S.t : o.t, two = TWO[act == 'walk' ? hold : D.two], tm = S.q; const KA = o.karte; let sq = 0, le = 0, tw = 0, hy = 0, hp = 0, look = 0, push = 0, low = 0, aL = 0, aR = 0, show = hold;
      if (two) { aL = aR = 1; hand(0, ...two.L, two.lf, two.ln); two.R ? hand(1, ...two.R, two.rf, two.rn) : hand(1, ...mir(two.L), mir(two.lf), mir(two.ln)); }
      if (act == 'insert') { const a = smooth((t - .8) / 1), b = smooth((t - 2.2) / .5); push = a * .16; le = .06 + a * .24 * (1 - b); sq = a * .05 * (1 - b); hp = .3; look = .7; aL = aR = 1 - b; if (t > 2.35) show = ''; }
      else if (act == 'tablet') { const up = s(t * .7) > .72; look = .8; hp = up ? 0 : .5; hy = up ? s(t * .5) * .5 : -.05; const tap = Math.max(0, s(t * 5.2)) ** 6; H[1].p.x += s(t * 1.1) * .035; H[1].p.y -= tap * .018; H[1].p.z += s(t * .7) * .02; }
      else if (act == 'plan') { const up = s(t * .8) > .5; look = .85; hp = up ? -.05 : .5; hy = up ? .35 : s(t * 1.1) * .15; }
      else if (act == 'carry') { const d = s(clamp(t / 1.5, 0, 1) * PI) ** .85; sq = d * .34; le = d * .62; low = d * .1; push = d * .2; hp = .35 * d; look = .6; if (t < .7) show = ''; }
      else if (act == 'dust') { aR = 1; hand(1, -.17 + s(t * 1.25) * .13, 1.28 + s(t * .85) * .13, .4, [.12, -.05, 1], [1, .05, 0]); le = .08; tw = s(t * 1.25) * .16; hy = s(t * 1.25) * .22; hp = .1; look = .7; }
      else if (act == 'sweep') { const b = s(t * 2.5); S.br = b; le = .14; tw = b * .24; hp = .55; hy = b * .1; look = .75; }
      else if (act == 'sleep') { const d = smooth((t - 7) / 1.5); hp = .6 + s(t * 1.1) * .06; look = d * .9; hy = .15; }
      else if (act == 'screw' || act == 'repair') { hp = .12; look = .3; }
      else if (act == 'sitzen') { const b = s(t * .23 + S.q * .11), w = o.breit || .18; look = .75; hp = .06 + (s(t * .41) > .8 ? .35 : 0); hy = clamp(b * 1.6, -1, 1) * w; aL = aR = 1; const m = s(t * .37 + 1) > (o.maus || .1) ? 1 : 0; S.mz = (S.mz || 0) + (m - (S.mz || 0)) * damp(5, dt); S.tz = (S.tz || 0) + ((s(t * 1.3) + s(t * .57) > -.5 ? 1 : 0) - (S.tz || 0)) * damp(9, dt); }
      else if (act == 'sitztel') { look = .6; hy = s(t * .4) * .5; hp = .05; aL = 1; }
      else if (act == 'hockschraub') { aL = aR = 1; look = .8; hp = .12; }
      else if (act == 'walk' && (hold == 'cup' || hold == 'block')) { aR = hold == 'cup' ? 1 : 0; aL = 1 - aR; hand(1 - aL, aL ? .17 : -.2, 1.05, .3, [aL ? -.35 : .2, .1, 1], aL ? [0, 1, 0] : [1, 0, 0]); }
      else if (act == 'hebeln') { const h = hebel(t); le = .34 - h * .62; tw = h * .5; sq = .2 - h * .12; hp = .3 + h * .15; look = .8; aL = aR = 1; S.heb = h; }
      else if (act == 'ergeben') { aL = aR = 1; look = 1; hp = .12; hy = s(t * 1.3) * .25; const z = s(t * 9) * .006; for (const i of [0, 1]) { const g = i ? -1 : 1; hand(i, g * .3, 1.7 + z, .1, [g * .12, 1, .05], [0, 0, 1]); } }
      else if (act == 'schreck') { const a = smooth(t / .22) * (1 - smooth((t - 1.6) / .7)); aL = aR = a > .02 ? 1 : 0; le = -.16 * a; sq = .05 * a; hp = 0; for (const i of [0, 1]) { const g = i ? -1 : 1; hand(i, g * .21, 1.36, .34, [g * .1, 1, .25], [0, .1, 1]); } }
      if (o.hoch) { aL = aR = 1; for (const i of [0, 1]) { const g = i ? -1 : 1; hand(i, g * .3, 1.7, .1, [g * .12, 1, .05], [0, 0, 1]); } hp = .25; look = 1; hy = 0; }
      if (o.leise) { sq = .17 * o.leise; le = .42 * o.leise; look = 1; hp = -.05; hy = s(tm * 1.9) * .55; if (!KA) { const c = s(S.ph * PI * 2) * .07 * wk; aL = aR = 1; hand(0, .2, 1.1 + c * .4, .34 + c, [-.25, .35, 1], [-.5, -.8, .1]); hand(1, -.2, 1.1 - c * .4, .34 - c, [.25, .35, 1], [.5, -.8, .1]); } }
      if (KA) { const y = KA.y === undefined ? 1 : KA.y, l = clamp(1.02 - y, 0, .7) * (1 - KA.k) * KA.an; aL = aR = KA.an; sq = l * .42; le = (.09 * (1 - KA.k) + l * .55) * KA.an; hp = .42; hy = 0; look = act == 'walk' ? .25 : .85; const z = KA.sack || 0; if (z) { le += .42 * z; sq += .26 * z; tw = .5 * z; hp = .6; hy = .3 * z; } }
      if (hold == 'broom') { const w = act == 'sweep' ? S.br : 0, B = act == 'sweep'; aL = aR = 1; if (!B) aL = 0; const a = B ? [-.13 - w * .05, 1.24, .3] : [-.27, 1.12, .2], b = B ? [.1 + w * .42, .0, .86] : [-.31, .14, .27]; (S.b0 = S.b0 || V()).set(a[0], a[1] * M.k, a[2]); (S.b1 = S.b1 || V()).set(b[0], b[1], b[2]); }
      if (o.look) { const x = o.look[0] + S.ox - X, z = o.look[2] + S.oz - Z, c = Math.cos(Y), n = s(Y); hy = Math.atan2(x * c - z * n, x * n + z * c); hp = -Math.atan2(o.look[1] - 1.55, Math.hypot(x, z)); look = .85; }
      const e = damp(8, dt); S.sq += (sq - S.sq) * (act == 'carry' ? damp(20, dt) : e); S.le += (le - S.le) * (act == 'carry' ? damp(20, dt) : e); S.tw += (tw - S.tw) * e; S.lw += (look - S.lw) * damp(5, dt); if (look) { S.hy += (clamp(hy, -1, 1) - S.hy) * damp(5, dt); S.hp += (clamp(hp, -.5, .65) - S.hp) * damp(5, dt); }
      const lean = S.le + S.v * .012, kn = S.sq; R.hip.y -= kn; R.hip.z -= S.le * .13; if (Math.abs(lean) > .003 || Math.abs(S.tw) > .003 || kn > .001) { fk(R, M, 0, 2); for (const j of [SP1, SP2]) { bone(R, M, j); R.W[j].premultiply(q1.setFromAxisAngle(v1.set(1, 0, 0), lean * .5)).premultiply(q1.setFromAxisAngle(UP, S.tw * .5)); local(R, j); } fk(R, M, 4); }
      // Kopf: Blickrichtung mischen, beim Drehen geht er voraus
      { v1.copy(ZX).applyQuaternion(q1.copy(M.W[HEAD]).invert()).applyQuaternion(R.W[HEAD]); const y0 = Math.atan2(v1.x, v1.z), p0 = -Math.asin(clamp(v1.y, -1, 1)), dy = (S.hy - y0) * S.lw + clamp(S.om * .09, -.3, .3), dp = (S.hp - p0) * S.lw; if (Math.abs(dy) + Math.abs(dp) > .002) { v2.set(Math.cos(y0), 0, -Math.sin(y0)); R.W[HEAD].premultiply(q1.setFromAxisAngle(v2, dp)).premultiply(q1.setFromAxisAngle(UP, dy)); local(R, HEAD); } }
      // ----- Hände an die Gegenstände -----
      R.CQ.copy(R.W[SP2]).multiply(q1.copy(M.W[SP2]).invert()); const tool = show, bq = q3.copy(R.CQ);
      if (hold == 'broom') { chest(S.b0); v5.copy(S.b1); if (act != 'sweep') { v5.y *= M.k; chest(v5); } (S.bb = S.bb || V()).copy(v5); v4.subVectors(S.b0, v5).normalize(); const u = v4.clone(); S.bu = u; for (const i of [1, 0]) { const h = H[i], sg = i ? 1 : -1, L = i ? 0 : .34; h.g = 1; v3.copy(u).multiplyScalar(sg); v1.set(i ? .75 : -.75, 0, .66); v1.addScaledVector(v3, -v1.dot(v3)).normalize(); v2.crossVectors(v3, v1); h.q.setFromRotationMatrix(m1.makeBasis(v1, v2, v3)); h.p.copy(S.b0).addScaledVector(u, -L).addScaledVector(v1, -.085).addScaledVector(v2, -.034); } }
      else if (hold == 'brech') { // Brecheisen: Spitze im Türspalt, Griff wandert beim Hebeln zum Körper und zur Seite
        const h = S.heb || 0; (S.b1 = S.b1 || V()).set(-.1, 1.12 * M.k, .66); (S.b0 = S.b0 || V()).set(-.12 + h * .62, 1.04 * M.k + h * .1, .24 + .04 * h).sub(S.b1).setLength(.58).add(S.b1); const u = S.bu = v4.subVectors(S.b1, S.b0).normalize().clone(); (S.bb = S.bb || V()).copy(S.b0);
        for (const i of [1, 0]) { const H1 = H[i]; H1.g = 1; v3.copy(u); v1.set(i ? .8 : -.55, i ? .1 : -.5, .5); v1.addScaledVector(v3, -v1.dot(v3)).normalize(); v2.crossVectors(v3, v1); H1.q.setFromRotationMatrix(m1.makeBasis(v1, v2, v3)); H1.p.copy(S.b0).addScaledVector(u, i ? .06 : .26).addScaledVector(v1, -.085).addScaledVector(v2, -.034); } }
      else if (KA) kartePose(KA, dt);
      else if (act == 'sitzen' || act == 'sitztel' || act == 'hockschraub') for (let i = 0; i < 2; i++) { // feste Punkte: Tastatur und Maus, oder der Lüfter vor den Knien
        if (!(i ? aR : aL)) continue; const h = H[i], g = i ? -1 : 1; h.g = act == 'sitzen' ? .35 : .9; if (act == 'hockschraub') { const a = t * 2.6; v1.set(g * .05 - .02, .1 * g, 1).normalize(); v2.set(-g, .25, 0); h.p.set(i ? -.06 + s(a) * .035 : .1, (i ? .66 : .72) + (i ? Math.cos(a) * .035 : 0), .3); }
        else { const T1 = S.tz * (1 - (i ? S.mz : 0)), m = i ? S.mz : 0; v1.set(-g * .22, -.12, 1).normalize(); v2.set(-g * .15, -1, 0); h.p.set(g * (.125 + m * .16) + (i && m ? s(t * 1.9) * .018 * m : s(t * 1.7 + i) * .02 * T1), .805 + Math.max(0, s(t * 13 + i * 2.4)) * .013 * T1, -.2 + (m ? s(t * 1.3) * .014 * m : 0)); h.p.y /= SC; }
        v2.addScaledVector(v1, -v2.dot(v1)).normalize(); v3.crossVectors(v1, v2); h.q.setFromRotationMatrix(m1.makeBasis(v1, v2, v3)); }
      else for (let i = 0; i < 2; i++) if (i ? aR : aL) { const h = H[i]; h.g = act == 'dust' ? 1 : .25; h.p.y -= low; h.p.z += push; chest(h.p); h.q.premultiply(bq); }
      for (let i = 0; i < 2; i++) {
        const w0 = i ? aR : aL; S.arm[i] += (w0 - S.arm[i]) * (S.first ? 1 : damp(9, dt)); const w = smooth(S.arm[i]), h = H[i], j = ARM[i]; if (w < .01) { h.set = 0; continue; } if (w0) { (h.lp = h.lp || V()).copy(h.p).sub(R.P[SP2]); (h.lq = h.lq || QN()).copy(h.q); h.lg = h.g; h.set = 1; } else if (!h.set) continue; else h.p.copy(h.lp).add(R.P[SP2]);
        const sg = i ? -1 : 1; for (let c = 0; c < 3; c++) R.old[c].copy(Q[j + c]); reach(R, M, j, v5.copy(h.p), R.pole.set(sg * .5, -1, -.45)); R.W[j + 2].copy(h.lq); local(R, j + 2); if (w < .999) for (let c = 0; c < 3; c++) Q[j + c].slerp(R.old[c], 1 - w); fk(R, M, j, j + 3);
        const g = h.lg * 1.0; Q[j + 5].slerp(q1.set(0, 0, s(.35 * g + .06), Math.cos(.35 * g + .06)), w); Q[j + 6].slerp(q1.set(0, 0, s(.5 * g + .05), Math.cos(.5 * g + .05)), w); fk(R, M, j + 3, j + 7);
      }
      // ----- Füße: stehen fest, bis die Aufnahme sie hebt; beim Drehen auf der Stelle wird umgesetzt -----
      const cY = Math.cos(Y), sY = Math.sin(Y), wx = a => X + (a.x * cY + a.z * sY) * SC, wz = a => Z + (-a.x * sY + a.z * cY) * SC; let bad = null, be = 1, busy = F.some(f => f.sw);
      for (const f of F) {
        const x = wx(f.toe), z = wz(f.toe); if (jump || fest) { f.on = false; f.dx = f.dz = f.dy = 0; f.sw = null; }
        if (f.sw) { const w = f.sw; w.t += dt; const u = clamp(w.t / w.T, 0, 1), r = 1 - smooth(u); f.dx = w.x * r; f.dz = w.z * r; f.dy = w.y * r; f.up = s(PI * u) * .055; if (u >= 1 || mov && !f.c) { f.sw = null; f.on = false; f.up = 0; } }
        else if (f.c && !fest) { if (!f.on) { f.on = true; f.x = x + f.dx; f.z = z + f.dz; f.yaw = Y + f.dy; } f.dx = f.x - x; f.dz = f.z - z; f.dy = wrap(f.yaw - Y); const er = Math.hypot(f.dx, f.dz); if (mov) { if (er > .16 * SC) { const q = 1 - .16 * SC / er; f.x -= f.dx * q; f.z -= f.dz * q; f.dx = f.x - x; f.dz = f.z - z; } f.dy = clamp(f.dy, -.6, .6); } else { const E = er / .085 + Math.abs(f.dy) / .4; if (E > be) { be = E; bad = f; } } }
        else { f.on = false; const q = 1 - damp(mov ? 11 : 8, dt); f.dx *= q; f.dz *= q; f.dy *= q; }
        if (!f.sw) f.up = (f.up || 0) * (1 - damp(20, dt));
      }
      if (bad && !busy && !mov) bad.sw = { t: 0, T: Math.abs(S.om) > 1.3 ? .26 : .36, x: bad.dx, z: bad.dz, y: bad.dy };
      let drop = 0; for (const f of F) { // Ziel fürs Fußgelenk: um den Ballen drehen und verschieben
        v1.subVectors(f.a, f.toe).applyAxisAngle(UP, f.dy); f.a.copy(f.toe).add(v1); f.a.x += (f.dx * cY - f.dz * sY) / SC; f.a.z += (f.dx * sY + f.dz * cY) / SC; f.a.y += f.up + Math.max(0, M.toe[f.i] - f.toe.y); f.q.premultiply(q1.setFromAxisAngle(UP, f.dy)); const h = R.P[LEG[f.i]], L = (M.la[f.i][0] + M.la[f.i][1]) * .998, d = Math.hypot(f.a.x - h.x, f.a.z - h.z); drop = Math.max(drop, h.y - f.a.y - Math.sqrt(Math.max(.05, L * L - d * d))); }
      if (drop > 0) { for (let j = 0; j < NB; j++) R.P[j].y -= drop; }
      for (const f of F) { const j = LEG[f.i]; v5.copy(f.a); reach(R, M, j, v5, null); R.W[j + 2].copy(f.q); local(R, j + 2); bone(R, M, j + 3); }
      // ----- Ausgabe -----
      const bm = mesh.skeleton.boneMatrices; for (let j = 0; j < NB; j++) { m1.compose(R.P[j], R.W[j], ONE).multiply(M.inv[j]); m1.toArray(bm, j * 16); }
      if (tool != S.tool && (S.big <= .02 || !S.tool)) { S.tool = tool; if (tool) prop.geometry = toolOf(tool); } S.big = clamp(S.big + (tool && tool == S.tool ? dt * 6 : -dt * 7), 0, 1); if (S.first && tool) S.big = 1; prop.visible = S.big > .02; prop2.visible = prop.visible && (S.tool == 'clip' && act == 'clip' || S.tool == 'block' && act == 'notiz');
      if (prop.visible) {
        const n = S.tool, z = Math.max(.01, S.big), T2 = TWO[n]; if (T2 && (S.arm[0] > .05 || S.arm[1] > .05)) { v1.set(T2.p[0], T2.p[1] * M.k - low, T2.p[2] + push); chest(v1); q1.setFromAxisAngle(v2.set(1, 0, 0), T2.rx).premultiply(R.CQ); prop.matrix.compose(v1, q1, v2.setScalar(z)); }
        else if (n == 'brech' && S.bu) { q1.setFromUnitVectors(UP, S.bu); prop.matrix.compose(v1.copy(S.bb).addScaledVector(S.bu, .27), q1, v2.setScalar(z)); }
        else if (n == 'broom' && S.bu) { q1.setFromUnitVectors(UP, S.bu); prop.matrix.compose(v1.copy(S.bb).addScaledVector(S.bu, 1.14), q1, v2.setScalar(z)); } else if (INHAND[n]) inHand(prop, n, n == 'clip' || n == 'block' ? 0 : 1, z); if (prop2.visible) inHand(prop2, 'pen', 1, z);
      }
      if (o.sack || S.sack) tasche(mesh.visible && o.sack); prop.matrixWorldNeedsUpdate = prop2.matrixWorldNeedsUpdate = true; S.first = false;
    }
    function tasche(o) { // auf dem Rücken (boden 0) oder offen neben dem linken Fuß (boden 1), je voller, desto dicker
      if (!S.sack) S.sack = ['sack', 'sack1', 'sack2'].map(n => { const m = new T.Mesh(toolOf(n), toolMat); m.matrixAutoUpdate = false; m.castShadow = n != 'sack2'; m.frustumCulled = false; group.add(m); return m; }); const [zu, auf, gurt] = S.sack; if (!o) { zu.visible = auf.visible = gurt.visible = false; return; }
      const b = smooth(o.boden || 0), f = .55 + .5 * (o.voll || 0); v1.set(-.01, 1.13 * M.k, -.155 - .13 * f); chest(v1); v2.set(SACK[0] + .06, .05 + .12 * f, SACK[2]); v1.lerp(v2, b); v1.y += Math.sin(b * PI) * .1; v1.x += Math.sin(b * PI) * .2; q1.setFromAxisAngle(v2.set(0, 0, 1), .62).premultiply(R.CQ); q2.setFromAxisAngle(v2.set(1, 0, 0), -PI / 2); q1.multiply(q2); q1.slerp(q2.identity(), b);
      v2.set(.86 + .14 * f, .25 + .75 * f, .6 + .4 * f); auf.visible = b > .9; zu.visible = !auf.visible; for (const m of [zu, auf]) { m.matrix.compose(v1, q1, v2); m.matrixWorldNeedsUpdate = true; } gurt.visible = b < .3; if (gurt.visible) { v1.set(-.0, 1.2 * M.k, -.03); chest(v1); q1.setFromAxisAngle(v2.set(0, 0, 1), -.62).premultiply(R.CQ); gurt.matrix.compose(v1, q1, ONE); gurt.matrixWorldNeedsUpdate = true; }
    }
    // Echte Karte in den Händen: k = 0 steckt noch an ihrem Ort (KA.ort, Raumkoordinaten), k = 1 vor der Brust. Erst gerade heraus, dann zum Körper
    const KQ = QN(), KP = V(), KS = V(), KH = V(), KM = new T.Matrix4(), HQ = QN().setFromRotationMatrix(new T.Matrix4().makeBasis(V(-1, 0, 0), V(0, .83, .56), V(0, .56, -.83)));
    function kartePose(KA, dt) {
      KM.compose(group.position, group.quaternion, KS.copy(group.scale).multiplyScalar(SC)).invert().multiply(KA.ort).decompose(KP, KQ, KS); const k = clamp(KA.k, 0, 1), a = smooth(k / .45), b = smooth((k - .3) / .7);
      v1.set(0, 0, 1).applyQuaternion(KQ); KP.addScaledVector(v1, a * (KA.weg || .26)); KH.set(0, 1.09 * M.k, .37); chest(KH); KP.lerp(KH, b); if (KA.sack) { KH.set(...SACK).lerp(KP, 1 - KA.sack); KH.y += Math.sin(KA.sack * PI) * .12; KP.copy(KH); } q1.copy(R.CQ).multiply(HQ); if (KA.dreh) q1.multiply(q2.setFromAxisAngle(v2.set(0, 1, 0), KA.dreh)); KQ.slerp(q1, b);
      KA.obj.matrix.compose(KP, KQ, KS); KA.obj.matrixWorldNeedsUpdate = true;
      for (let i = 0; i < 2; i++) { const h = H[i], g = i ? 1 : -1; h.g = .45; v1.set(-g * .1, 0, -1).normalize(); v2.set(-g, 0, 0); v2.addScaledVector(v1, -v2.dot(v1)).normalize(); v3.crossVectors(v1, v2); h.q.copy(KQ).multiply(q1.setFromRotationMatrix(m1.makeBasis(v1, v2, v3))); h.p.set(g * (KA.b * KS.x + .028), -.02, .1).applyQuaternion(KQ).add(KP); if (KA.an < 1) { h.p.addScaledVector(v3.set(-g, 0, 0), (1 - KA.an) * .1); } }
    }
    const EU = new T.Euler(); function inHand(p, n, i, z) { const a = INHAND[n], j = ARM[i] + 2, sg = i ? 1 : -1; q1.setFromEuler(EU.set(a[3], a[4], a[5])); v1.set(a[0], a[1], a[2] * sg).applyQuaternion(R.W[j]).add(R.P[j]); q1.premultiply(R.W[j]); p.matrix.compose(v1, q1, v2.setScalar(z)); }
    return api;
  }

  // ================= Passanten: ein Mesh je Modell, Gang als gebackene Bilder =================
  const FR = 32, baked = {};
  function bake(name, fem) { // ein Doppelschritt in FR Bildern; je Bild die Knochenmatrizen als Textur
    if (baked[name]) return baked[name]; const M = model(name), C = clipOf('geh', fem), R = { Q: BONES.map(QN), W: BONES.map(QN), P: BONES.map(V), hip: V() }, data = new Float32Array(FR * NB * 12), m = new T.Matrix4();
    for (let f = 0; f < FR; f++) { sample(C, f / FR * lenOf(C), 1, R.Q, R.hip, M.hip); fk(R, M); for (let j = 0; j < NB; j++) { const e = m.compose(R.P[j], R.W[j], ONE).multiply(M.inv[j]).elements; for (let r = 0; r < 3; r++) data.set([e[r], e[4 + r], e[8 + r], e[12 + r]], ((f * NB + j) * 3 + r) * 4); } }
    const tex = new T.DataTexture(data, NB * 3, FR, T.RGBAFormat, T.FloatType); tex.minFilter = tex.magFilter = T.NearestFilter; tex.needsUpdate = true; return baked[name] = { geo: M.geo[1], mat: crowdMat(tex, M.mat.map), stride: C.v * lenOf(C) * M.hip / C.h };
  }
  const crowdMat = (tex, map) => { const m = new T.MeshLambertMaterial({ map, color: new T.Color(1.5, 1.47, 1.44), alphaTest: .42 }); m.onBeforeCompile = s => {
    s.uniforms.uB = { value: tex }; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      uniform sampler2D uB; attribute vec4 skinIndex, skinWeight; attribute float iPh;
      mat4 bone(int j,int f){ vec4 a=texelFetch(uB,ivec2(j*3,f),0), b=texelFetch(uB,ivec2(j*3+1,f),0), c=texelFetch(uB,ivec2(j*3+2,f),0); return mat4(a.x,b.x,c.x,0., a.y,b.y,c.y,0., a.z,b.z,c.z,0., a.w,b.w,c.w,1.); }
      mat4 pose(){ float p=fract(iPh)*${FR}.; int f0=int(p)%${FR}, f1=(f0+1)%${FR}; float k=fract(p); mat4 r=mat4(0.); for(int i=0;i<4;i++){ float w=skinWeight[i]; if(w>.01){ int j=int(skinIndex[i]+.5); r+=(bone(j,f0)*(1.-k)+bone(j,f1)*k)*w; } } return r; }`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n mat4 PM=pose(); objectNormal=mat3(PM)*objectNormal;').replace('#include <begin_vertex>', 'vec3 transformed=(PM*vec4(position,1.)).xyz;'); }; return m; };
  function crowd({ n = 14, paths = [], scene, parent, seed = 7 } = {}) {
    n = Math.min(14, n | 0); let sd = seed; const rnd = () => (sd = (sd * 16807 + 11) % 2147483647) / 2147483647, group = new T.Group(), W = []; const host = parent || scene; if (host) host.add(group);
    const P = (paths || []).map(l => { const p = (l.pts || l).map(q => Array.isArray(q) ? [+q[0], +q[1]] : [q.x, q.z]).filter((q, i, a) => !i || Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) > .05), c = [0]; for (let i = 1; i < p.length; i++) c.push(c[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return { p, c, L: c[c.length - 1] || 0, loop: p.length > 3 && Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < .6 }; }).filter(l => l.L > 6);
    const none = { group, tick() { }, walkers: W, paths: P, dispose() { group.parent && group.parent.remove(group); } }; if (!P.length || !n) return none;
    const at = (l, s) => { s = l.loop ? (s % l.L + l.L) % l.L : clamp(s, 0, l.L); let a = 0, b = l.c.length - 1; while (b - a > 1) { const m = (a + b) >> 1; l.c[m] <= s ? a = m : b = m; } const t = (s - l.c[a]) / (l.c[b] - l.c[a] || 1); return [mixn(l.p[a][0], l.p[b][0], t), mixn(l.p[a][1], l.p[b][1], t)]; }, soft = (l, s) => { let x = 0, z = 0; for (const [d, w] of [[-.9, .15], [-.45, .22], [0, .26], [.45, .22], [.9, .15]]) { const p = at(l, s + d); x += p[0] * w; z += p[1] * w; } return [x, z]; };
    const B = [], tot = P.reduce((a, l) => a + l.L, 0); let off = false;
    for (let i = 0; i < n; i++) { let r = rnd() * tot, l = P[0]; for (const q of P) { if (r < q.L) { l = q; break; } r -= q.L; } const k = i % WALKERS.length; W.push({ k, me: null, i: 0, l, s: rnd() * l.L, d: i % 2 ? 1 : -1, v: 1.1 + rnd() * .3, h: .97 + rnd() * .06, w: .97 + rnd() * .07, ph: rnd(), off: 0, ry: 0, wait: 0, stride: 1.4 }); }
    WALKERS.forEach((name, k) => { const L = W.filter(w => w.k == k); if (!L.length) return; const go = () => { if (off || !FIG.D[name] || !FIG.D.bewegung || B.some(m => m.name == name)) return; const K = bake(name, k % 2), g = K.geo.clone(), me = new T.InstancedMesh(g, K.mat, L.length); me.name = name; g.setAttribute('iPh', new T.InstancedBufferAttribute(new Float32Array(L.length), 1)); me.frustumCulled = false; me.instanceMatrix.setUsage(T.DynamicDrawUsage); group.add(me); B.push(me); L.forEach((w, i) => { w.me = me; w.i = i; w.stride = K.stride; }); }; FIG.need('bewegung', go); FIG.need(name, go); });
    const sh = K.soft(32, [[0, 20, 10, 30, 128], [1, 20, 10, 30, 0]]), pg = new T.PlaneGeometry(.95, .8); pg.rotateX(-PI / 2); const blob = new T.InstancedMesh(pg, new T.MeshBasicMaterial({ map: sh, transparent: true, depthWrite: false }), W.length); blob.frustumCulled = false; blob.renderOrder = 1; group.add(blob);
    const O = new T.Object3D(); let y = .0;
    const tick = (t, dt, o = {}) => { // o.d = Kameraabstand: weit draußen sieht man niemanden
      group.visible = !(o.d > 240) && !o.hide; if (!group.visible) return; if (o.y !== undefined) y = o.y; dt = Math.min(dt || .016, .1);
      W.forEach((w, n) => {
        let v = w.v; for (const q of W) if (q != w && q.l == w.l && q.d == w.d) { let g = (q.s - w.s) * w.d; if (w.l.loop) g = (g % w.l.L + w.l.L) % w.l.L; if (g > 0 && g < 1.6) v = Math.min(v, q.v * .97); }
        if (w.arc) { const a = w.arc, r = .28; a.t += v * dt / r; const k = Math.min(PI, a.t), c = [a.x + a.rx * Math.cos(k) * r + a.fx * Math.sin(k) * r, a.z + a.rz * Math.cos(k) * r + a.fz * Math.sin(k) * r]; w.ry = Math.atan2(a.fx * Math.cos(k) - a.rx * Math.sin(k), a.fz * Math.cos(k) - a.rz * Math.sin(k)); w.x = c[0]; w.z = c[1]; if (a.t >= PI) w.arc = null; }
        else { w.s += v * w.d * dt; if (!w.l.loop && (w.s < .95 && w.d < 0 || w.s > w.l.L - .95 && w.d > 0)) { const c = soft(w.l, w.s), e = soft(w.l, w.s + .3 * w.d), l = Math.hypot(e[0] - c[0], e[1] - c[1]) || 1, fx = (e[0] - c[0]) / l, fz = (e[1] - c[1]) / l; w.arc = { t: 0, x: c[0], z: c[1], fx, fz, rx: -fz, rz: fx }; w.d = -w.d; }
          else { const a = soft(w.l, w.s - .25 * w.d), c = soft(w.l, w.s + .25 * w.d), l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, fx = (c[0] - a[0]) / l, fz = (c[1] - a[1]) / l; w.x = (a[0] + c[0]) / 2 - fz * .28; w.z = (a[1] + c[1]) / 2 + fx * .28; const r = Math.atan2(fx, fz); w.ry = w.set ? w.ry + wrap(r - w.ry) * damp(10, dt) : r; w.set = 1; } }
        const mv = w.ox === undefined ? 0 : Math.hypot(w.x - w.ox, w.z - w.oz); w.ox = w.x; w.oz = w.z; w.ph = frac(w.ph + (mv < 1 ? mv : 0) / (w.stride * w.h)); O.position.set(w.x, y, w.z); O.rotation.set(0, w.ry, 0); O.scale.set(w.h * w.w, w.h, w.h); O.updateMatrix(); if (w.me) { w.me.setMatrixAt(w.i, O.matrix); w.me.geometry.attributes.iPh.setX(w.i, w.ph); } O.position.y = y + .03; O.scale.setScalar(w.me ? 1 : 0); O.updateMatrix(); blob.setMatrixAt(n, O.matrix);
      }); for (const m of B) { m.instanceMatrix.needsUpdate = true; m.geometry.attributes.iPh.needsUpdate = true; } blob.instanceMatrix.needsUpdate = true;
    }; tick(0, .016);
    return { group, tick, walkers: W, paths: P, dispose() { off = true; group.parent && group.parent.remove(group); for (const m of B) { m.geometry.dispose(); m.dispose(); } blob.geometry.dispose(); blob.material.dispose(); blob.dispose(); sh.dispose(); } };
  }
  if (typeof document != 'undefined') { FIG.need('bewegung'); } // die Bewegungen braucht jede Figur
  return { make, crowd, dur, HOLD, ACT, _: { model, models, TWO, INHAND, BONES } };
})();
window.People = People;
