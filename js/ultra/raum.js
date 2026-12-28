/* Räume in der Grafikstufe Ultra: echte Möbelmodelle (img/ultra/moebel) und Flächen mit Farbe, Relief und Rauheit (img/ultra/tex).
   Racks, Laufwege, Arbeitsplätze und Maße kommen weiter aus js/rooms-*.js, hier steht nur die Einrichtung. Einheit: 1 = 1 Meter. */
(() => {
  const T = THREE, U = Ultra, PI = Math.PI, loader = new U.L.GLTFLoader(), glb = {}, tex = {}, Mat = T.MeshStandardMaterial; loader.setMeshoptDecoder(U.L.MeshoptDecoder);
  const spaeter = p => { U.warte.push(p.catch(e => console.error('Ultra-Modell', e))); return p; };
  const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // ---------- Bausteine ----------
  // Möbelmodell. o: { ry, rx, rz, s, farbe (färbt um), glatt, live }. Lädt im Hintergrund und erscheint, sobald es da ist
  const modell = (name, x = 0, y = 0, z = 0, o = {}) => {
    const g = new T.Group(); g.position.set(x, y, z); g.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'); g.scale.setScalar(o.s || 1);
    spaeter((glb[name] || (glb[name] = loader.loadAsync(`${U.DIR}moebel/${name}.glb`))).then(q => {
      const m = q.scene.clone(true); m.traverse(k => { if (!k.isMesh) return; k.castShadow = k.receiveShadow = true; for (const a of ['map', 'normalMap', 'roughnessMap']) if (k.material[a]) k.material[a].anisotropy = 8;
        if (o.farbe || o.rau) { k.material = k.material.clone(); if (o.farbe) { const c = new T.Color(o.farbe); k.material.color.setRGB(c.r ** 2.2, c.g ** 2.2, c.b ** 2.2); if (o.ohneBild) k.material.map = null; } if (o.rau) k.material.roughness = o.rau; } }); g.add(m); U.neu = true;
    })); return g;
  };
  const bild = (n, rgb) => { const k = n + rgb; if (tex[k]) return tex[k]; const t = new T.TextureLoader().load(`${U.DIR}tex/${n}.webp`, () => { U.neu = true; }); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (rgb) t.encoding = T.sRGBEncoding; return tex[k] = t; };
  // Fläche mit Bildern: n = Name in img/ultra/tex (n_c Farbe, n_n Relief, n_r Rauheit), ton = Einfärbung, relief = Stärke
  const flaechen = {};
  const flaeche = (n, o = {}) => { const k = n + JSON.stringify(o); if (flaechen[k]) return flaechen[k]; const c = new T.Color(o.ton || '#ffffff'), m = new Mat({ map: bild(n + '_c', 1), normalMap: bild(n + '_n'), roughnessMap: bild(n + '_r'), roughness: o.rau || 1, metalness: 0 }); m.color.setRGB(c.r ** 2.2, c.g ** 2.2, c.b ** 2.2); m.normalScale.setScalar(o.relief || 1); m.userData.bleibt = 1; return flaechen[k] = m; };
  const einfarbig = {}, farbe = (hex, rau = .6, metall = 0, o = {}) => { const k = hex + rau + metall + JSON.stringify(o); if (einfarbig[k]) return einfarbig[k]; const c = new T.Color(hex), m = new Mat({ roughness: rau, metalness: metall, ...o }); m.color.setRGB(c.r ** 2.2, c.g ** 2.2, c.b ** 2.2); m.userData.bleibt = 1; return einfarbig[k] = m; };
  const leucht = (hex, k = 1) => { const c = new T.Color(hex); const m = new Mat({ color: 0, roughness: 1 }); m.emissive.setRGB(c.r ** 2.2 * k, c.g ** 2.2 * k, c.b ** 2.2 * k); return m; };
  const setz = (m, x, y, z, o = {}) => { m.position.set(x, y, z); m.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0); m.castShadow = o.schatten !== false; m.receiveShadow = true; return m; };
  // Quader mit Texturmaß in Metern (kachel = Kantenlänge eines Bildes), y = Unterkante, dreh = Bild um 90 Grad drehen
  const quader = (w, h, d, mat, x = 0, y = 0, z = 0, o = {}) => {
    const g = new T.BoxGeometry(w, h, d), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, k = 1 / (o.kachel || 1);
    for (let i = 0; i < p.count; i++) { const X = p.getX(i) + x, Y = p.getY(i) + y, Z = p.getZ(i) + z, a = Math.abs(n.getX(i)) > .5 ? [Z, Y] : Math.abs(n.getY(i)) > .5 ? [X, Z] : [X, Y]; u.setXY(i, ...(o.dreh ? [a[1] * k, a[0] * k] : [a[0] * k, a[1] * k])); }
    return setz(new T.Mesh(g, mat), x, y + h / 2, z, o);
  };
  // Quader mit runden Kanten
  const rund = (w, h, d, r, mat, x = 0, y = 0, z = 0, o = {}) => { const s = new T.Shape(), a = w / 2 - r, b = h / 2 - r, e = Math.min(r, d / 2 - .001); s.absarc(a, b, r - e * .0, 0, PI / 2); s.absarc(-a, b, r, PI / 2, PI); s.absarc(-a, -b, r, PI, PI * 1.5); s.absarc(a, -b, r, PI * 1.5, PI * 2); const v = Math.min(r * .6, d * .25), g = new T.ExtrudeGeometry(s, { depth: d - 2 * v, bevelEnabled: true, bevelThickness: v, bevelSize: v, bevelOffset: -v, bevelSegments: 3, curveSegments: 5 }); g.translate(0, 0, -d / 2 + v); return setz(new T.Mesh(g, mat), x, y + h / 2, z, o); };
  const rohr = (pts, r, mat, seg = 8) => setz(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), pts.length * 8, r, seg), mat), 0, 0, 0);
  const walze = (a, b, h, mat, x, y, z, o = {}) => setz(new T.Mesh(new T.CylinderGeometry(a, b, h, o.seg || 28), mat), x, y + h / 2, z, o);
  const gruppe = (...m) => { const g = new T.Group(); m.flat(9).forEach(k => k && g.add(k)); return g; }, an = (g, x, y, z, ry = 0) => { g.position.set(x, y, z); g.rotation.y = ry; return g; };
  // Wand entlang x mit Löchern [{x, y, w, h}], Vorderseite nach +z
  const wand = (len, h, mat, loecher = [], o = {}) => { const g = new T.Group(), t = o.dick || .16; let xs = [-len / 2, len / 2]; loecher.forEach(q => xs.push(q.x - q.w / 2, q.x + q.w / 2)); xs = xs.sort((a, b) => a - b); for (let i = 1; i < xs.length; i++) { const a = xs[i - 1], b = xs[i], q = loecher.find(q => (a + b) / 2 > q.x - q.w / 2 && (a + b) / 2 < q.x + q.w / 2); if (b - a < .001) continue; for (const [y0, y1] of q ? [[0, q.y], [q.y + q.h, h]] : [[0, h]]) g.add(quader(b - a, y1 - y0, t, mat, (a + b) / 2, y0, -t / 2, { kachel: o.kachel })); } return g; };
  // Vorhang mit Falten
  const vorhang = (w, h, mat, x, y, z, falten = 7, tief = .05) => { const n = falten * 10, g = new T.PlaneGeometry(w, h, n, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / w + .5, v = .5 - p.getY(i) / h; p.setZ(i, Math.sin(u * falten * 2 * PI + Math.sin(v * 3) * .4) * tief * (.55 + .45 * v) + Math.sin(u * 17 + v * 2) * .008); } g.computeVertexNormals(); return setz(new T.Mesh(g, mat), x, y + h / 2, z); };
  // Bildschirm: male(ctx, w, h) zeichnet den Inhalt
  const schirm = (w, h, male, o = {}) => { const c = document.createElement('canvas'); c.width = Math.round(w * 1400); c.height = Math.round(h * 1400); male(c.getContext('2d'), c.width, c.height); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; const m = new Mat({ color: 0, roughness: .18, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: o.hell || 1.15 }); return new T.Mesh(new T.PlaneGeometry(w, h), m); };
  const monitor = (w, h, male) => { const s = farbe('#17181b', .45), m = schirm(w, h, male); m.position.set(0, .13 + h / 2, .0165); return gruppe(rund(w + .012, h + .014, .03, .006, s, 0, .123, 0), m, quader(.05, .16, .03, farbe('#8d9096', .35, .9), 0, .01, -.035), rund(.24, .16, .012, .02, farbe('#8d9096', .35, .9), 0, 0, 0).rotateX(0), quader(.24, .008, .17, farbe('#8d9096', .35, .9), 0, 0, -.02)); };
  const tastatur = () => { const g = gruppe(rund(.44, .13, .018, .01, farbe('#1b1c20', .55), 0, 0, 0)); g.children[0].rotation.x = -PI / 2; g.children[0].position.set(0, .01, 0); const k = new T.InstancedMesh(new T.BoxGeometry(.0165, .008, .0165), farbe('#2a2c31', .6), 70), M = new T.Matrix4(); let n = 0; for (let r = 0; r < 5; r++) for (let i = 0; i < 14; i++) { M.makeTranslation(-.202 + i * .0198 * 1.55, .023, -.046 + r * .0225); k.setMatrixAt(n++, M); } k.castShadow = true; g.add(k); return g; };
  const buecher = (len, seed, hoch = .24, tief = .17) => { const R = rng(seed), g = new T.Group(), F = ['#7a2f2a', '#2e4a5e', '#c9b58c', '#3f5a43', '#1f2530', '#b8743a', '#8a8f93', '#e4ddcc', '#5b3a52', '#27433f']; let x = -len / 2; while (x < len / 2 - .02) { const b = .014 + R() * .03, h = hoch * (.7 + R() * .3), t = tief * (.8 + R() * .2), kip = R() < .07 ? .16 : 0; if (R() < .06) { x += .05; continue; } const c = F[R() * F.length | 0]; g.add(quader(b - .0015, h, t, farbe(c, .55 + R() * .25), x + b / 2, 0, tief / 2 - t / 2, { rz: kip })); if (R() < .5) g.add(quader(b * .7, h * .12, .001, farbe('#d8c48f', .4, .5), x + b / 2, h * .72, tief / 2 + .0008, { rz: kip })); x += b + kip * h; } return g; };
  const becher = (hex, x, y, z) => { const m = farbe(hex, .25), pts = [[0, 0], [.036, 0], [.04, .006], [.041, .09], [.038, .092], [.036, .088], [.035, .01], [0, .008]].map(p => new T.Vector2(...p)); return gruppe(setz(new T.Mesh(new T.LatheGeometry(pts, 28), m), x, y, z), setz(new T.Mesh(new T.TorusGeometry(.026, .006, 8, 18), m), x + .048, y + .046, z), walze(.034, .034, .002, farbe('#2a1509', .15), x, y + .074, z)); };

  // Kurven für Bildschirme
  const kurse = (seed, akz = '#2fd08a') => (c, w, h) => { const R = rng(seed); c.fillStyle = '#0d1118'; c.fillRect(0, 0, w, h); c.fillStyle = '#151b26'; c.fillRect(0, 0, w, h * .08); c.fillRect(w * .8, h * .08, w * .2, h); c.strokeStyle = '#1d2533'; c.lineWidth = 1.5; for (let i = 1; i < 9; i++) { c.beginPath(); c.moveTo(0, h * (.08 + i * .1)); c.lineTo(w * .8, h * (.08 + i * .1)); c.stroke(); } let v = .55; const n = 46, b = w * .78 / n; for (let i = 0; i < n; i++) { const o = v; v = Math.max(.2, Math.min(.88, v + (R() - .47) * .09)); const up = v > o, x = 8 + i * b, y = q => h * (.95 - q * .72); c.fillStyle = c.strokeStyle = up ? akz : '#e0506a'; c.lineWidth = Math.max(1, b * .12); c.beginPath(); c.moveTo(x + b * .4, y(Math.max(o, v) + R() * .04)); c.lineTo(x + b * .4, y(Math.min(o, v) - R() * .04)); c.stroke(); c.fillRect(x, y(Math.max(o, v)), b * .78, Math.max(2, Math.abs(o - v) * h * .72)); c.globalAlpha = .35; c.fillRect(x, h * (1 - R() * .1), b * .78, h * .1); c.globalAlpha = 1; } for (let i = 0; i < 15; i++) { c.fillStyle = i < 7 ? '#e0506a' : akz; c.globalAlpha = .9; c.fillRect(w * .815, h * (.12 + i * .056), w * (.04 + R() * .05), h * .018); c.fillStyle = '#8794a8'; c.fillRect(w * .93, h * (.12 + i * .056), w * .05, h * .018); } c.globalAlpha = 1; c.fillStyle = '#cfd8e6'; c.fillRect(w * .015, h * .03, w * .12, h * .022); c.fillStyle = '#f2b53c'; c.fillRect(w * .15, h * .03, w * .05, h * .022); };
  const konsole = (c, w, h) => { const R = rng(5); c.fillStyle = '#0b0d10'; c.fillRect(0, 0, w, h); for (let y = h * .04; y < h * .96; y += h * .042) { let x = w * .03 + (R() < .35 ? w * .05 : 0); while (x < w * (.35 + R() * .5)) { const b = w * (.015 + R() * .07); c.fillStyle = ['#57c08a', '#c9d1d9', '#c9d1d9', '#79a8e8', '#d8a657'][R() * 5 | 0]; c.globalAlpha = .85; c.fillRect(x, y, b, h * .015); x += b + w * .012; } } c.globalAlpha = 1; };
  const abend = (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); [['#3d4a78', 0], ['#8a6a93', .35], ['#e08a6a', .62], ['#ffc98a', .8]].forEach(q => g.addColorStop(q[1], q[0])); c.fillStyle = g; c.fillRect(0, 0, w, h); const R = rng(9); for (const [y, k, n] of [[.7, '#6d5a78', 16], [.82, '#3b3450', 11]]) { let x = -20; while (x < w + 20) { const b = w / n * (.6 + R() * .9), t = h * (y - R() * .16); c.fillStyle = k; c.fillRect(x, t, b, h); c.fillStyle = '#ffdc9a'; for (let i = 0; i < 9; i++) if (R() < .5) c.fillRect(x + b * (.15 + R() * .7), t + (h - t) * R() * .8 + 6, w * .006, h * .014); x += b * .97; } } };
  // Lichterkette: Kabel und warme Birnchen
  const kette = (pts, n) => { const g = gruppe(rohr(pts, .004, farbe('#2a2a26', .7), 5)), cu = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), L = new T.InstancedMesh(new T.SphereGeometry(.017, 10, 8), leucht('#ffc878', 7), n), M = new T.Matrix4(); for (let i = 0; i < n; i++) { const p = cu.getPointAt((i + .5) / n); M.makeTranslation(p.x, p.y - .025, p.z); L.setMatrixAt(i, M); } g.add(L); return g; };

  // ---------- 0 Studentenzimmer ----------
  const R0 = {
    // Licht: spätes Tageslicht statt Orange
    licht: { sky: '#e9e4e2', ground: '#8f8078', hemi: .56, sun: { color: '#ffe2bd', int: .66 } },
    bau(def, alt) {
      const W = 9, D = 8, H = 2.75, g = new T.Group(), add = (...m) => m.flat(9).forEach(k => k && g.add(k)), putz = flaeche('putz', { ton: '#d9cfc4', relief: .8 }), akzent = flaeche('putz', { ton: '#7f9490', relief: .8 }), diele = flaeche('dielen', {}), weiss = farbe('#efece6', .45), holz = flaeche('eiche', {}), dunkel = farbe('#24252a', .5);
      add(quader(W, .14, D, diele, 0, -.14, 0, { kachel: 2 }), quader(W + .32, .3, D + .32, farbe('#6f6a65', .9), -.08, -.44, -.08));
      const loch = [{ x: -.65, y: 1.0, w: 1.9, h: 1.35 }];
      add(an(wand(W + .16, H, putz, loch.map(q => ({ ...q, x: q.x + .08 })), { kachel: 2 }), -.08, 0, -D / 2), an(wand(D, H, akzent, [], { kachel: 2 }), -W / 2, 0, 0, PI / 2));
      add(quader(W + .16, .05, .2, weiss, -.08, H, -D / 2 - .08), quader(.2, .05, D + .16, weiss, -W / 2 - .08, H, -.04), quader(W, .09, .018, weiss, 0, 0, -D / 2 + .009), quader(.018, .09, D, weiss, -W / 2 + .009, 0, 0));
      // Fenster: Rahmen, Sprosse, Fensterbank, Himmel, Vorhänge
      const f = loch[0], zf = -D / 2 - .06, him = schirm(f.w, f.h, abend, { hell: 2.1 }); him.position.set(f.x, f.y + f.h / 2, zf - .06);
      add(him, [-1, 1].map(s => quader(.06, f.h, .07, weiss, f.x + s * (f.w / 2 - .03), f.y, zf)), [0, f.h - .06].map(y => quader(f.w, .06, .07, weiss, f.x, f.y + y, zf)), quader(.05, f.h, .06, weiss, f.x, f.y, zf), quader(f.w + .16, .035, .26, weiss, f.x, f.y - .035, -D / 2 + .02));
      const stoff = farbe('#c9b9a4', .95, 0, { side: T.DoubleSide }); add([-1, 1].map(s => vorhang(.52, 1.95, stoff, f.x + s * 1.12, .55, -D / 2 + .12, 6)), setz(new T.Mesh(new T.CylinderGeometry(.013, .013, 2.9, 12), dunkel), f.x, 2.52, -D / 2 + .12, { rz: PI / 2 }), modell('vase', f.x - .55, f.y, -D / 2 + .06, { s: .9 }));
      // Schreibtisch
      const zt = -3.64, yt = .76; add(modell('schreibtisch', -.65, 0, zt), an(monitor(.62, .35, kurse(3)), -.95, yt, zt - .1, .16), an(monitor(.62, .35, konsole), -.3, yt, zt - .1, -.16), an(tastatur(), -.68, yt, zt + .14), setz(new T.Mesh(new T.SphereGeometry(.036, 20, 14), farbe('#1b1c20', .5)), -.36, yt + .004, zt + .15), becher('#d9d4c8', -1.24, yt, zt + .12), modell('tischlampe', .02, yt, zt - .06, { s: .72, ry: -.7 }), modell('stuhl', .25, 0, -2.86, { s: 1.12, ry: 2.6 }));
      g.children.filter(k => k.geometry && k.geometry.type == 'SphereGeometry').forEach(k => k.scale.set(.85, .55, 1.35));
      // Kleiderstange, Nachttisch mit Vase, Bücherregale
      add(modell('kleider', -3.86, 0, -3.72), modell('nachttisch', 1.95, 0, -3.72), modell('topf', 1.95, .61, -3.72, { s: .8 }), [2.96, 3.63].map((x, i) => [modell('regal', x, 0, -3.82), [.115, .395, .675].map((y, k) => an(buecher(.52 - (i + k) % 2 * .2, 11 + i * 7 + k, .2, .19), x - (i + k) % 2 * .08, y, -3.83))]), modell('kiste', 2.96, 1.07, -3.82, { s: .85 }), modell('uhr', 1.95, 1.75, -D / 2 + .005, {}));
      add(modell('stehlampe', 1.12, 0, -3.6, { s: 1.12 }));
      // Kleidung an der Stange: flacher Schnitt mit leichten Falten, je Stück ein Bügel
      [['#2f3b4a', .62, .24], ['#8c9a94', .58, .22], ['#c9b48f', .6, .23], ['#6d3f3a', .56, .22], ['#d8d5ce', .64, .23], ['#3d4a3c', .85, .21], ['#23252b', .6, .24]].forEach(([c, h, b], i) => {
        const q = new T.Shape([[-b * .3, 0], [-b * .72, -.035], [-b * 1.05, -.3], [-b * .8, -.33], [-b * .66, -.17], [-b * .7, -h], [b * .7, -h], [b * .66, -.17], [b * .8, -.33], [b * 1.05, -.3], [b * .72, -.035], [b * .3, 0], [0, -.03]].map(p => new T.Vector2(...p))), k = new T.ExtrudeGeometry(q, { depth: .02, bevelEnabled: true, bevelSize: .008, bevelThickness: .011, bevelSegments: 3, steps: 1 }), x = -3.86 + .0 + i * .074 - .03;
        add(setz(new T.Mesh(k, farbe(c, .95)), x, 1.42, -3.72, { ry: PI / 2 + (i % 3 - 1) * .07 }), setz(new T.Mesh(new T.TorusGeometry(.022, .003, 6, 14, 4.4), dunkel), x + .01, 1.445, -3.72, { ry: PI / 2 })); });
      // Pflanzen
      add(modell('monstera', 4.12, 0, -3.05, { s: 1.15 }), modell('gummibaum', 4.12, 0, -.7, { s: 1.05, ry: 1 }), modell('topfpflanze', -4.28, .72, -2.92, { s: 1 }), modell('topfpflanze', 3.72, 1.07, -3.8, { s: 1.15, ry: 2 }));
      // Bilder
      add(modell('bild-geysir', 3.0, 1.95, -D / 2 + .01), modell('bild-berg', 3.62, 1.95, -D / 2 + .01), modell('bild-stadt', -4.48, 1.75, 1.1, { ry: PI / 2, s: 1.25 }), modell('bild-welt', -4.48, 1.85, -.35, { ry: PI / 2, s: 1.05 }), modell('bild-farn', -4.48, 1.75, 2.35, { ry: PI / 2, s: 1.1 }));
      // Kommode mit Kaffeeecke
      add(modell('kommode', -4.25, 0, -2.45, { ry: PI / 2 }), becher('#3c5a56', -4.18, .72, -2.2), becher('#d9d4c8', -4.3, .72, -2.12), modell('wuerfel', -4.3, .72, -2.68, { ry: PI / 2, s: .75 }));
      // Bett
      add(modell('bett', -3.92, 0, .72, { s: 1.12 }), modell('kissen-gelb', -3.75, .56, -.1, { rx: -1.05, ry: .2 }), modell('kissen-muster', -4.05, .52, .18, { rx: -1.25, ry: -.35, s: .9 }));
      // Teppiche, Sitzecke, Fernseher
      add(modell('teppich', .35, .003, .75, { s: 1.12 }), modell('teppich-rund', 3.0, .002, 2.75, { s: 1.02 }), modell('sitzsack', 2.25, 0, 3.2, { s: .86, ry: 1.1, farbe: '#4a6670', ohneBild: 1 }), modell('sitzsack', 3.65, 0, 3.1, { s: .92, ry: -.6, farbe: '#b8663f', ohneBild: 1 }));
      const tv = monitor(.98, .55, abend); tv.scale.setScalar(.92); add(modell('truhe', 2.9, 0, 1.7, { s: 1.12 }), an(tv, 2.9, .45, 1.66, .05));
      // Matte mit Hanteln, Kisten, Kartons
      add(modell('matte', 3.38, .002, .55, { farbe: '#4d5a68', ohneBild: 1 }), modell('hantel', 2.85, .02, .5, { ry: .5 }), modell('hantel', 3.05, .02, .72, { ry: 1.2 }), modell('kiste', 3.95, 0, -1.2, { ry: .3, s: 1.1 }), modell('kissen-blau', 3.95, .2, -1.2, { rx: -1.3, ry: .4 }));
      add([[.62, .3, .42, -2.0, 0, 3.25, .1, 0], [.5, .26, .38, -2.02, .3, 3.24, -.14, 1], [.36, .2, .3, -1.98, .56, 3.27, .3, 2], [.66, .4, .5, -3.65, 0, 3.1, .08, 3], [.45, .3, .36, -3.68, .4, 3.08, -.2, 1]].map(([w, h, d, x, y, z, ry, n]) => { const k = K.paket(w, h, d, x, y, z, ry, n); return K.bake(gruppe(k)); }));
      // Kabel und Steckdosenleiste an den Racks
      const kab = farbe('#1d1d20', .5); add(rund(.42, .05, .06, .012, weiss, -.5, 0, -.6), rohr([[-.7, .03, -.6], [-1.3, .012, -1.05], [-1.45, .012, -2.4], [-1.4, .1, -3.95]], .009, kab), rohr([[-.4, .04, -.6], [.0, .012, -.85], [.2, .06, -.4], [.35, .3, -.15]], .008, kab), rohr([[-.55, .04, -.6], [-.9, .012, -.9], [-1.4, .05, -1.0], [-1.55, .3, -1.5]], .008, kab));
      add(kette([[-4.44, 2.5, 3.9], [-4.44, 2.28, 2.6], [-4.44, 2.45, 1.4], [-4.44, 2.25, .2], [-4.44, 2.45, -1.1], [-4.44, 2.28, -2.4], [-4.42, 2.5, -3.94], [-3.2, 2.32, -3.94], [-2.1, 2.52, -3.94]], 44));
      const lampe = (c, i, d, x, y, z) => { const l = new T.PointLight(c, i, d, 1.8); l.position.set(x, y, z); return l; }; add(lampe('#ffc68a', 1.1, 5, 1.12, 1.5, -3.3), lampe('#ffb876', .7, 4, -4.0, 2.2, .6), lampe('#8fc0ff', .55, 3, -.6, 1.1, -3.2));
      return g;
    },
  };
  const NEU = { 0: R0 }, fertig = {};
  // Einstieg für js/world.js: liefert statt des Raums die Ultra-Fassung (Lüfter, Staub und Bewegung kommen aus dem Original)
  U.raum = (i, def) => {
    const q = NEU[i]; if (!q || !def || U.O.raeume === false) return def; if (fertig[i]) return fertig[i];
    return fertig[i] = { ...def, ...q.licht, build() { const alt = def.build(), g = q.bau(def, alt); [...alt.group.children].forEach(c => { if (c.isInstancedMesh || c.isPoints) g.add(c); else c.traverse(m => m.geometry && m.geometry.dispose()); }); return { group: g, tick: alt.tick }; } };
  };
})();
