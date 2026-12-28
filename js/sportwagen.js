/* Sportwagen (Deko-Kauf d6): Karosserie aus Querschnitten entlang der Länge (Front +x), Lack mit Glanz und Spiegelung.
   Sportwagen() gibt eine fertige Gruppe zurück, Räder stehen auf y = 0, Länge 4,5 m. */
const Sportwagen = (() => {
  const T = THREE, PI = Math.PI, H = PI / 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), gl = (x, a, b) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const ga = (x, m, s) => Math.exp(-(((x - m) / s) ** 2));
  const kurve = pts => x => { if (x <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const p = k => pts[clamp(k, 0, pts.length - 1)], [a, b, c, d] = [p(i - 2), p(i - 1), p(i), p(i + 1)], h = c[0] - b[0], t = (x - b[0]) / h, m = (c[1] - a[1]) / (c[0] - a[0] || 1) * h, n = (d[1] - b[1]) / (d[0] - b[0] || 1) * h; return (2 * t ** 3 - 3 * t * t + 1) * b[1] + (t ** 3 - 2 * t * t + t) * m + (3 * t * t - 2 * t ** 3) * c[1] + (t ** 3 - t * t) * n; } return pts[pts.length - 1][1]; };
  const VX = 1.33, HX = -1.3, RAD = .345, BOG = .405; // Achsen, Radradius, Radbogen
  const breit = kurve([[-2.24, .8], [-2.05, .9], [-1.3, .985], [-.5, .94], [.3, .915], [1.2, .95], [1.75, .9], [2.1, .74], [2.26, .5]]);
  const gurt = kurve([[-2.24, .8], [-1.9, .86], [-1.3, .885], [-.6, .82], [.2, .775], [.95, .775], [1.35, .765], [1.8, .655], [2.1, .53], [2.26, .44]]); // Höhe der Schulterlinie
  const haube = kurve([[-2.24, .82], [-1.9, .9], [-1.2, .92], [-.4, .86], [.6, .8], [1.1, .725], [1.6, .635], [2.0, .53], [2.26, .43]]); // Höhe in der Mitte
  const unten = kurve([[-2.24, .4], [-2.05, .27], [-1.7, .19], [0, .165], [1.8, .17], [2.1, .2], [2.26, .26]]);
  const dach = kurve([[-1.75, .885], [-1.3, .99], [-.75, 1.125], [-.25, 1.165], [.1, 1.14], [.5, .98], [.98, .765]]), dbreit = kurve([[-1.75, .5], [-1.2, .62], [-.4, .7], [.2, .73], [.7, .74], [.98, .72]]);
  const LACK = '#b3141c', SCHW = '#14161a', GLAS = '#1b2530', NAHT = '#3b0609';

  // Fläche aus einem Raster: weiche Normalen, Farbe je Feld
  function raster(P, nu, nv, farbe, out, um) {
    const N = P.map(() => new T.Vector3()), a = new T.Vector3(), b = new T.Vector3(), F = [];
    for (let i = 0; i < nu - 1; i++) for (let j = 0; j < nv - 1; j++) { const p = i * nv + j, q = p + nv, c = farbe(i, j); for (const t of [[p, q, p + 1], [p + 1, q, q + 1]]) { if (um) t.reverse(); a.subVectors(P[t[1]], P[t[0]]); b.subVectors(P[t[2]], P[t[0]]); a.cross(b); if (a.lengthSq() < 1e-14) continue; t.forEach(k => N[k].add(a)); if (c) F.push([t, c]); } }
    N.forEach(n => n.normalize()); const C = new T.Color(); for (const [t, c] of F) { C.set(c); for (const k of t) { out.p.push(P[k].x, P[k].y, P[k].z); out.n.push(N[k].x, N[k].y, N[k].z); out.c.push(C.r, C.g, C.b); } }
  }
  function karosserie() {
    const o = { p: [], n: [], c: [] }, X = []; const naht = [-.66, .5, .93]; for (let i = 0; i <= 84; i++) X.push(-2.24 + 4.5 * i / 84); for (const n of naht) X.push(n - .006, n + .006); X.push(HX - BOG, HX + BOG, VX - BOG, VX + BOG); X.sort((a, b) => a - b);
    const V = 26; for (const s of [-1, 1]) {
      const P = []; for (const x of X) {
        const w = breit(x), g = gurt(x), h = haube(x), rv = Math.abs(x - VX), rh = Math.abs(x - HX), bogen = Math.min(rv, rh) < BOG ? RAD + Math.sqrt(BOG * BOG - Math.min(rv, rh) ** 2) : 0, u = Math.max(unten(x), bogen), kot = .035 * ga(x, VX, .42) + .05 * ga(x, HX, .5), zug = .075 * ga(x, -.42, .34);
        for (let j = 0; j <= V; j++) { const t = j / V; let y, z; if (t <= .55) { const k = t / .55; y = u + (g - u) * k; const m = (y - .17) / Math.max(.05, g - .17); z = w * (1 - .1 * (1 - gl(m, 0, .45)) - .055 * gl(m, .72, 1)) + kot * .5 * gl(m, .3, .8) - zug * ga(m, .52, .24) - .012 * ga(m, .3, .08) * gl(x, -.9, -.6) * (1 - gl(x, .7, .95)); } else { const k = (t - .55) / .45, r = k * H; z = (w * .945 + kot * .4) * Math.cos(r) ** .82; y = g + (h - g) * gl(k, .15, .9) + (.045 + kot * 1.1) * Math.sin(k * PI) ** 1.2 * (1 - k * .55); } if (j == V) z = 0; P.push(new T.Vector3(x, y, z * s)); }
      }
      raster(P, X.length, V + 1, (i, j) => { const x = (X[i] + X[i + 1]) / 2, q = P[i * (V + 1) + j], y = (q.y + P[(i + 1) * (V + 1) + j + 1].y) / 2, t = j / V, eng = X[i + 1] - X[i] < .02;
        if (eng && x > -.8 && x < .6 && t > .06 && t < .56) return NAHT; if (eng && x > .8 && x < 1 && t > .62) return NAHT; if (y < .235 && x > -1 && x < 1) return SCHW; if (x < -.42 && x > -.82 && t > .22 && t < .42) return SCHW; if (x > 2.0 && y < .34 && t < .55) return SCHW; if (x < -2.1 && y < .5) return SCHW; return LACK; }, o, s < 0);
    }
    // Bug und Heck schließen
    for (const [x, e] of [[2.26, 1], [-2.24, -1]]) { const w = breit(x) * .945, g = gurt(x), h = haube(x), u = unten(x), P = [], n = 12; for (let i = 0; i <= n; i++) { const z = -w + 2 * w * i / n, k = 1 - (z / w) ** 2; for (let j = 0; j <= 6; j++) P.push(new T.Vector3(x + e * .035 * k * Math.sin(j / 6 * PI), u + (g + (h - g) * k + .012 * k - u) * j / 6, z)); } raster(P, n + 1, 7, (i, j) => e > 0 ? (j < 3 ? SCHW : LACK) : j < 2 || j == 4 ? SCHW : LACK, o, e < 0); }
    // Kabine
    { const X2 = []; for (let i = 0; i <= 36; i++) X2.push(-1.75 + 2.73 * i / 36); const n = 20, P = []; for (const x of X2) { const b = dbreit(x), d = dach(x), g = Math.min(haube(x), gurt(x)) - .03; for (let j = 0; j <= n; j++) { const t = j / n * 2 - 1, k = Math.abs(t), s = Math.sign(t); let y, z; if (k > .58) { const m = (1 - k) / .42; y = g + (d - .045 - g) * m; z = b + .1 - (.1 + .15 * clamp((d - .8) / .36, 0, 1)) * m; } else { const m = k / .58; y = d - .045 * m ** 2.6; z = (b - .15 * clamp((d - .8) / .36, 0, 1)) * Math.sin(m * H) ** .9; } P.push(new T.Vector3(x, y, z * s)); } }
      raster(P, X2.length, n + 1, (i, j) => { const x = (X2[i] + X2[i + 1]) / 2, k = Math.abs((j + .5) / n * 2 - 1); if (k > .58) { const m = (1 - k) / .42; if (x < -1.02 || x > .86) return LACK; if (m > .86 || m < .1) return SCHW; return Math.abs(x + .52) < .05 ? SCHW : GLAS; } if (x > .16) return k > .5 ? SCHW : GLAS; if (x > -.62) return SCHW; if (k > .44) return LACK; return x < -1.45 ? LACK : Math.round((x + 2) * 13.2) % 2 ? SCHW : GLAS; }, o, true); }
    const g = new T.BufferGeometry(); for (const [k, a] of [['position', o.p], ['normal', o.n], ['color', o.c]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(a), 3)); return g;
  }
  let lack = null; const material = () => { if (lack) return lack; lack = new T.MeshPhongMaterial({ vertexColors: true, specular: 0x6a6a6a, shininess: 70, side: T.DoubleSide }); lack.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <output_fragment>', `{ vec3 vN=normalize(normal), vV=normalize(vViewPosition), rf=reflect(-vV,vN); rf=(vec4(rf,0.)*viewMatrix).xyz; float fr=.05+.6*pow(1.-clamp(dot(vN,vV),0.,1.),3.6), hell=smoothstep(-.05,.35,rf.y); vec3 him=mix(vec3(.16,.15,.14),mix(vec3(.86,.9,.95),vec3(.42,.6,.85),smoothstep(.2,.95,rf.y)),hell); float dk=1.-smoothstep(.02,.16,max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b))); outgoingLight+=him*(fr+dk*.07)*clamp(length(reflectedLight.indirectDiffuse+reflectedLight.directDiffuse)*4.+.12,0.,1.); }
    #include <output_fragment>`); }; lack.customProgramCacheKey = () => 'sportwagen'; return lack; };

  function rad() { // Rad, Achse entlang z, Außenseite +z
    const g = [], { cyl, torus } = K, put = (geo, c) => { const m = new T.Mesh(K.paint(geo, c), K.lit); g.push(m); return m; }, R = RAD, b = .25;
    put(new T.LatheGeometry([[.235, -b / 2], [.31, -b / 2], [.338, -b / 2 + .02], [R, -b / 2 + .05], [R, b / 2 - .05], [.338, b / 2 - .02], [.31, b / 2], [.262, b / 2], [.255, b / 2 - .012]].map(p => new T.Vector2(...p)), 32).rotateX(H), '#1b1c1f');
    put(new T.LatheGeometry([[.258, b / 2 - .004], [.246, b / 2 - .002], [.238, b / 2 - .03], [.228, b / 2 - .16], [.0, b / 2 - .17]].map(p => new T.Vector2(...p)), 32).rotateX(H), '#4a4e54');
    put(new T.CylinderGeometry(.185, .185, .02, 28).rotateX(H).translate(0, 0, b / 2 - .1), '#9a9fa4'); put(new T.BoxGeometry(.07, .15, .05).translate(.155, 0, b / 2 - .095), '#d8a91f');
    for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2, s = new T.Shape([[-.022, .03], [.022, .03], [.014, .246], [-.014, .246]].map(p => new T.Vector2(...p))), e = new T.ExtrudeGeometry(s, { depth: .02, bevelEnabled: false }); e.rotateX(-.07); e.translate(0, 0, b / 2 - .03); e.rotateZ(a + (i % 2 ? .1 : -.1)); put(e, '#c9cdd1'); }
    put(new T.CylinderGeometry(.034, .042, .03, 16).rotateX(H).translate(0, 0, b / 2 - .012), '#d8dbde'); put(new T.TorusGeometry(.25, .008, 6, 32).translate(0, 0, b / 2 - .004), '#d8dbde'); return K.group(g);
  }
  const bau = () => {
    const { box, ball, cyl, torus, shape, at, group } = K, M = Moebel, G = { mat: 'glow' }, teile = [], kar = new T.Mesh(karosserie(), material()); kar.castShadow = true; kar.receiveShadow = true;
    const beide = f => [-1, 1].forEach(k => teile.push(f(k)));
    for (const x of [VX, HX]) beide(k => at(rad(), x, RAD, k * (breit(x) - .125), k > 0 ? 0 : PI));
    teile.push(box(4, .05, 1.5, '#101114', 0, .15, 0)); for (const x of [VX, HX]) teile.push(box(.82, x > 0 ? .34 : .52, 1.36, '#0c0d0f', x, .2, 0));
    // Scheinwerfer liegen als Bänder auf der Karosserie: von oben auf das Blech projiziert
    kar.updateMatrixWorld(true); const strahl = new T.Raycaster(), band = (pts, br, c, ab, o) => { const L = pts.map(([x, z]) => { strahl.set(new T.Vector3(x, 3, z), new T.Vector3(0, -1, 0)); const t = strahl.intersectObject(kar)[0]; return t ? [t.point, t.face.normal.clone().setY(Math.abs(t.face.normal.y))] : null; }).filter(Boolean), P = [], N = [], q = new T.Vector3(), d = new T.Vector3(); L.forEach(([p, n], i) => { d.subVectors(L[Math.min(L.length - 1, i + 1)][0], L[Math.max(0, i - 1)][0]).normalize(); q.crossVectors(n, d).normalize().multiplyScalar(br * Math.sin(PI * (.12 + .76 * i / (L.length - 1))) / 2); P.push([p.clone().addScaledVector(n, ab).add(q), p.clone().addScaledVector(n, ab).sub(q), n]); });
      const v = []; for (let i = 1; i < P.length; i++) { const [a, b, n] = P[i - 1], [e, f] = P[i]; for (const t of [[a, b, e], [b, f, e], [a, e, b], [b, e, f]]) for (const w of t) { v.push(w.x, w.y, w.z); N.push(n.x, n.y, n.z); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(v), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(N), 3)); return new T.Mesh(K.paint(g, c), o ? K.glow : K.lit); };
    const spur = (k, a, b, c, e, n = 9) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return [a + (b - a) * t, k * (c + (e - c) * t ** 1.4)]; });
    beide(k => band(spur(k, 1.62, 2.12, .79, .56), .13, '#15171b', .006)); beide(k => band(spur(k, 1.72, 2.09, .765, .575), .022, '#f2f8ff', .012, 1)); beide(k => band(spur(k, 1.8, 2.07, .715, .55), .02, '#f2f8ff', .012, 1)); beide(k => band(spur(k, 1.28, 1.6, .42, .4), .07, '#15171b', .006));
    beide(k => box(.03, .035, .16, '#eaf4ff', 2.2, .3, k * .4, { ry: k * .5, ...G })); teile.push(box(.05, .1, .7, '#0d0e10', 2.262, .3, 0), M.rund(.34, .02, 1.24, '#14161a', 2.08, .17, 0, .01), cyl(.03, .03, .006, '#e0b030', 2.2, .478, 0, { seg: 16, rz: -.55 }));
    // Heck: durchgehendes Lichtband, Diffusor, vier Endrohre, Spoiler, Kennzeichen
    teile.push(box(.02, .035, 1.36, '#ff2a20', -2.275, .69, 0, G), box(.03, .11, .46, '#e9e9e4', -2.272, .5, 0)); for (const z of [-.3, -.15, 0, .15, .3]) teile.push(box(.3, .13, .016, '#1d2024', -2.13, .19, z)); beide(k => group(...[0, 1].map(i => group(cyl(.05, .05, .1, '#b9bec3', -2.26, .3, k * (.5 + i * .12), { rz: H, seg: 16 }), cyl(.04, .04, .104, '#0b0c0d', -2.26, .3, k * (.5 + i * .12), { rz: H, seg: 16 })))));
    teile.push(M.rund(.22, .022, 1.5, '#14161a', -2.1, .985, 0, .012, { rz: -.09 })); beide(k => box(.1, .13, .025, '#14161a', -2.07, .865, k * .52, { rz: -.2 }));
    beide(k => group(M.rund(.11, .09, .17, LACK, .6, .86, k * .955, .035, { ry: k * .12 }), box(.035, .02, .2, '#14161a', .63, .85, k * .82), box(.006, .062, .13, '#9fb4c4', .546, .874, k * .955, { ry: k * .12 }), M.rund(.15, .02, .02, '#14161a', -.38, .7, k * .93, .008)));
    const rest = K.bake(group(...teile)); const g = new T.Group(); g.add(kar, rest); return g;
  };
  bau.lack = o => { o.traverse(m => { if (m.isMesh && m.material == K.lit) m.material = material(); }); return o; }; // Glanzlack auch für andere Teile (Farbe je Ecke)
  return bau;
})();
