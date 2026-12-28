/* Baukasten für Low-Poly-Teile. Alle Farben stecken in den Vertexfarben, damit bake() einen Raum
   zu wenigen Meshes verschmilzt. Einheit: 1 = 1 Meter, Y ist oben. */
const K = (() => {
  const T = THREE;
  const lit = new T.MeshLambertMaterial({ vertexColors: true });          // normales Material
  const flat = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }); // kantig (Felsen, Schnee)
  const glow = new T.MeshBasicMaterial({ vertexColors: true });           // leuchtet selbst (Lampen, LEDs, Bildschirme)
  const glass = new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .32, depthWrite: false });
  const paint = (g, color) => {
    const c = new T.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new T.BufferAttribute(a, 3)); return g;
  };
  // o: {mat:'lit'|'flat'|'glow'|'glass', rx, ry, rz, tex: Flächenart, siehe KINDS}. x,z = Mitte, y = UNTERKANTE des Teils
  const put = (g, color, x, y, z, o = {}) => {
    const m = new T.Mesh(paint(g, color), { lit, flat, glow, glass }[o.mat || 'lit']);
    m.position.set(x, y, z); m.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0); if (o.tex) m.userData.tex = o.tex; return m;
  };
  const box = (w, h, d, color, x = 0, y = 0, z = 0, o) => put(new T.BoxGeometry(w, h, d), color, x, y + h / 2, z, o);
  const cyl = (r1, r2, h, color, x = 0, y = 0, z = 0, o = {}) => put(new T.CylinderGeometry(r1, r2, h, o.seg || 14), color, x, y + h / 2, z, o); // r1 oben, r2 unten
  const ball = (r, color, x = 0, y = 0, z = 0, o = {}) => { const m = put(o.mat == 'flat' ? new T.IcosahedronGeometry(r, 1) : new T.SphereGeometry(r, 14, 10), color, x, y + r, z, o); if (o.s) m.scale.set(...o.s); return m; };
  const torus = (r, t, color, x = 0, y = 0, z = 0, o = {}) => put(new T.TorusGeometry(r, t, 8, o.seg || 20, o.arc || Math.PI * 2), color, x, y, z, o); // y = Mitte
  // Fläche aus Punkten [[x,y],...], um d nach +z extrudiert
  const shape = (pts, d, color, x = 0, y = 0, z = 0, o) => put(new T.ExtrudeGeometry(new T.Shape(pts.map(p => new T.Vector2(...p))), { depth: d, bevelEnabled: false }), color, x, y, z, o);
  const group = (...m) => { const g = new T.Group(); m.flat().forEach(x => x && g.add(x)); return g; };
  const at = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; return o; };
  // Weicher runder Verlauf als Textur, von innen (0) nach außen (1): [Stelle, r, g, b, a] mit r, g, b, a von 0 bis 255. Absichtlich ohne <canvas>: Safari verrauscht Canvas-Inhalte (Schutz vor Wiedererkennung), das gab bunte Pixel in Lichtflecken
  const soft = (n, stops) => {
    const d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const r = Math.min(1, Math.hypot(x + .5 - n / 2, y + .5 - n / 2) / (n / 2)); let i = 1; while (i < stops.length - 1 && stops[i][0] < r) i++; const a = stops[i - 1], b = stops[i], t = Math.max(0, Math.min(1, (r - a[0]) / (b[0] - a[0] || 1)));
      for (let k = 0; k < 4; k++) d[(y * n + x) * 4 + k] = Math.round(a[k + 1] + (b[k + 1] - a[k + 1]) * t); }
    const t = new T.DataTexture(d, n, n); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
  };
  // Textur aus einer 2D-Zeichenfunktion, für Poster, Schilder, Bildschirme. Ergebnis ist eine Ebene mit Blick nach +z.
  const panel = (w, h, draw, x = 0, y = 0, z = 0, o = {}) => {
    const c = document.createElement('canvas'), s = o.px || 128; c.width = Math.round(w * s); c.height = Math.round(h * s);
    draw(c.getContext('2d'), c.width, c.height); const t = new T.CanvasTexture(c); t.anisotropy = 4;
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new (o.lit ? T.MeshLambertMaterial : T.MeshBasicMaterial)({ map: t, transparent: !!o.alpha }));
    m.position.set(x, y + h / 2, z); m.rotation.set(o.rx || 0, o.ry || 0, 0); m.userData.canvas = c; m.userData.tex = t; return m;
  };

  // ---------- Welttexturen ohne UVs ----------
  // Jede Flächenart: Kacheln je Meter, Stärke. `mat` = (Art, Längsachse | 4 = Fensterraster, u, v) je Ecke; fehlt das Attribut, ist die Art 0.
  const KINDS = { // [Gruppe, Nummer, Kacheln je Meter, Stärke, Maserung folgt der Längsachse]
    floor_wood: ['innen', 1, .65, .9, 1], floor_parquet: ['innen', 2, .75, .9, 1], carpet: ['innen', 3, .8, .9], concrete: ['innen', 4, .4, .9], tiles: ['innen', 5, .5, .8], raised_floor: ['innen', 6, .8, .9], wall_plaster: ['innen', 7, .4, .8],
    wall_brick: ['innen', 8, .75, .9], wall_panel: ['innen', 9, .5, .9], metal_sheet: ['innen', 10, .5, .85], rock_wall: ['innen', 11, .22, .9], cardboard_wood: ['innen', 12, .9, .85, 1], fabric: ['innen', 13, 1.2, .8], snow_ground: ['innen', 14, .3, .9],
    roof_tiles: ['fassaden', 15, .4, .9], facade_old: ['fassaden', 16, .5, 1], facade_70s: ['fassaden', 17, .5, 1], facade_glass: ['fassaden', 18, .5, 1], facade_plaster: ['fassaden', 19, .5, 1],
    moebel: ['innen', 20, .8, .9, 1], paket_a: ['innen', 21, 1, 1], paket_b: ['innen', 22, 1, 1], paket_oben: ['innen', 23, 1, 1] }, NK = 24; // paket_*: je Seite einer Kiste ein ganzes Bild, siehe paket()
  const SKIP = ['rock_wall', 'cardboard_wood']; // nicht freigegeben: Felswand und Kisten bleiben klassisch
  const NAMES = Object.keys(KINDS), WALLS = ['wall_plaster', 'wall_brick', 'metal_sheet'], par = new Float32Array(NK * 2); // je Art: Kacheln, Stärke
  NAMES.forEach(k => par.set([KINDS[k][2], KINDS[k][3]], KINDS[k][1] * 2));
  // innen: für Räume. fassaden: Dächer und Fassaden; die glatten Wände darin nur, wenn auch 'innen' freigegeben ist
  const GR = { innen: { list: NAMES.filter(n => KINDS[n][0] == 'innen' && !SKIP.includes(n)) }, fassaden: { list: [...NAMES.filter(n => KINDS[n][0] == 'fassaden'), ...WALLS] } };
  for (const g of Object.values(GR)) Object.assign(g, { on: false, want: false, mats: new Set(), u: { value: null }, lay: { value: new Float32Array(NK) } });
  // Räume und Stadt haben getrennte Wandbilder und Maßstäbe: die Stadt nutzt img/neu/stadt-*.webp (Comic-Look)
  GR.innen.pars = Array.from({ length: NK }, (_, i) => new T.Vector2(par[i * 2], par[i * 2 + 1])); GR.fassaden.pars = GR.innen.pars.map(v => v.clone()); GR.fassaden.pars[KINDS.wall_brick[1]].x = .5; GR.fassaden.file = n => WALLS.includes(n) ? 'stadt-' + n : n;
  const geos = new Set(), TIMG = {}, KDIR = 'img/neu/';
  const kimg = n => TIMG[n] || (TIMG[n] = new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { delete TIMG[n]; ok(null); }; i.src = KDIR + n + '.webp'; }));
  // Räume: Flächen mit Bildtextur verlieren die grelle Farbe und behalten Ton und Helligkeit
  const NATUR = 'if(kF.y<3.5&&kU.x>.01)diffuseColor.rgb*=kU.x/64.;vec3 dc=diffuseColor.rgb;float dl=dot(dc,vec3(.3,.59,.11)),ds=max(dc.r,max(dc.g,dc.b))-min(dc.r,min(dc.g,dc.b));diffuseColor.rgb=mix(dc,dl*vec3(1.03,1.,.95),smoothstep(.06,.5,ds)*.45)*mix(vec3(1.),kt*2.,kF.w);';
  const inject = (s, g, o) => {
    s.uniforms.kT = g.u; s.uniforms.kP = { value: g.pars }; s.uniforms.kL = g.lay;
    s.vertexShader = `attribute vec4 mat;uniform vec2 kP[${NK}];uniform float kL[${NK}];flat varying vec4 kF;varying vec3 kW;varying vec3 kN;varying vec2 kU;\n` + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 mm=${o.kind ? `vec4(${KINDS[o.kind][1]}.,3.,0.,0.)` : 'mat'}; if(mm.x>98.5){mm.x=0.;gl_Position=vec4(0.,0.,-9.,1.);} int ki=int(mm.x+.5); kF=vec4(mm.x,mm.y,kP[ki].x,kL[ki]<0.?0.:kP[ki].y); if(kL[ki]<0.)kF.x=0.; else kF.x=mm.x<.5?0.:kL[ki]+1.; kU=mm.zw*.5; kW=position; kN=normal;
      #ifdef USE_INSTANCING
      ${o.kind ? 'kW=(instanceMatrix*vec4(position,1.)).xyz;kN=mat3(instanceMatrix)*normal;' : ''}
      #endif
      }`);
    s.fragmentShader = 'uniform mediump sampler2DArray kT;flat varying vec4 kF;varying vec3 kW;varying vec3 kN;varying vec2 kU;\n' + s.fragmentShader.replace('#include <normal_fragment_begin>', `
      { vec3 kx=dFdx(kW),ky=dFdy(kW);vec2 ux=dFdx(kU),uy=dFdy(kU); if(kF.x>.5){ vec3 n=abs(kN);vec2 q,a,b;bool r;
        if(kF.y>3.5){q=vec2(kU.x,-kU.y);a=vec2(ux.x,-ux.y);b=vec2(uy.x,-uy.y);}
        else{ if(n.y>.62){q=kW.xz;a=kx.xz;b=ky.xz;r=abs(kF.y-2.)<.5;}else if(n.x>n.z){q=vec2(-kW.z,-kW.y);a=vec2(-kx.z,-kx.y);b=vec2(-ky.z,-ky.y);r=abs(kF.y-1.)<.5;}else{q=vec2(kW.x,-kW.y);a=vec2(kx.x,-kx.y);b=vec2(ky.x,-ky.y);r=abs(kF.y-1.)<.5;}
          if(r){q=q.yx;a=a.yx;b=b.yx;} q*=kF.z;a*=kF.z;b*=kF.z; }
        vec3 kt=textureGrad(kT,vec3(q,kF.x-1.),a,b).rgb; ${o.code || NATUR} } }
      #include <normal_fragment_begin>`);
  };
  // Material an eine Gruppe binden. Ausgeschaltet bleibt es genau das bisherige Material samt Shader.
  const skin = (m, group, o = {}) => {
    const g = GR[group], own = Object.prototype.hasOwnProperty, f0 = own.call(m, 'onBeforeCompile') ? m.onBeforeCompile : null, k0 = own.call(m, 'customProgramCacheKey') ? m.customProgramCacheKey : null, e = { m, set() {
      if (g.on) { m.onBeforeCompile = (s, r) => { f0 && f0(s, r); inject(s, g, o); }; m.customProgramCacheKey = () => (k0 ? k0() : 'kit') + '|' + group + (o.kind || '') + (o.key || ''); }
      else { if (f0) m.onBeforeCompile = f0; else delete m.onBeforeCompile; if (k0) m.customProgramCacheKey = k0; else delete m.customProgramCacheKey; } m.needsUpdate = true; } };
    g.mats.add(e); m.addEventListener('dispose', () => g.mats.delete(e)); if (g.on) e.set(); return m;
  };
  const flip = (g, on) => { if (g.on == on) return; g.on = on; if (on) for (const r of geos) { const G = r.deref(); if (!G) geos.delete(r); else if (G.userData.mat && !G.attributes.mat) { G.setAttribute('mat', G.userData.mat); } } g.mats.forEach(e => e.set()); };
  // K.tex('innen'|'fassaden', an): lädt die Bilder beim ersten Mal und schaltet um. Fehlt alles, bleibt der bisherige Look.
  const tex = (group, on = true) => {
    const g = GR[group]; if (!g) return Promise.resolve(false); g.want = on; if (group == 'innen') art(); if (!on) { flip(g, false); if (group == 'innen') again(); return Promise.resolve(false); }
    const list = g.list.filter(n => KINDS[n][0] == group || GR[KINDS[n][0]].want), key = list.join(); if (group == 'innen') again();
    if (g.key == key && g.u.value) { flip(g, true); return Promise.resolve(true); }
    return Promise.all(list.map(n => kimg(g.file ? g.file(n) : n))).then(L => {
      if (!g.want || g.key == key && g.on) return g.on; const S = 512, ok = list.map((n, i) => [n, L[i]]).filter(q => q[1]); if (!ok.length) return false;
      const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true }), O = new Uint8Array(S * S * 4 * ok.length), lay = new Float32Array(NK).fill(-1);
      ok.forEach(([n, im], l) => { x.drawImage(im, 0, 0, S, S); const a = x.getImageData(0, 0, S, S).data, m = [0, 0, 0], N = S * S; for (let i = 0; i < N * 4; i += 4) for (let k = 0; k < 3; k++) m[k] += a[i + k] / N; for (let i = 0, o = l * N * 4; i < N * 4; i += 4) { for (let k = 0; k < 3; k++) O[o + i + k] = Math.min(255, a[i + k] / m[k] * 127.5); O[o + i + 3] = 255; } lay[KINDS[n][1]] = l; });
      const t = new T.DataArrayTexture(O, S, S, ok.length); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
      if (g.u.value) g.u.value.dispose(); g.u.value = t; g.lay.value = lay; g.key = key; if (g.on) g.on = false; flip(g, true); return true;
    });
  };
  // Poster: Motive aus einem 4x4-Bogen, direkt in die Bildtextur eines Raums gezeichnet. addArt merkt sich Fläche und bisherige Zeichnung zum Zurückschalten
  const arts = new Set(); let sheet = null;
  const paintArt = (cv, l) => { const im = GR.innen.want && sheet && sheet.im, c = cv.getContext('2d'); for (const q of l || cv.arts) { c.save(); c.translate(q.x, q.y); c.beginPath(); c.rect(-2, -2, q.w + 4, q.h + 4); c.clip();
    if (im) { const S = im.width / 4, e = S * .03, k = Math.min((S - 2 * e) / q.w, (S - 2 * e) / q.h), w = q.w * k, h = q.h * k; c.drawImage(im, (q.n % 4 + .5) * S - w / 2, (Math.floor(q.n / 4) + .5) * S - h / 2, w, h, -2, -2, q.w + 4, q.h + 4); } else q.draw(c, q.w, q.h); c.restore(); } cv.artMap.needsUpdate = true; };
  const repaint = () => { for (const r of arts) { const cv = r.deref(); if (cv) paintArt(cv); else arts.delete(r); } };
  const art = () => { if (!GR.innen.want || sheet && sheet.im) return repaint(); if (!sheet) { sheet = {}; kimg('posters').then(im => { if (im) { sheet.im = im; repaint(); } else sheet = null; }); } };
  const addArt = (cv, map, q) => { if (!cv.arts) { cv.arts = []; cv.artMap = map; if (window.WeakRef) arts.add(new WeakRef(cv)); } cv.arts.push(q); if (GR.innen.want && sheet && sheet.im) paintArt(cv, [q]); };
  const again = () => { const f = GR.fassaden; if (f.want) tex('fassaden'); };
  skin(lit, 'innen'); skin(flat, 'innen');

  // Flächenarten nach Lage, Größe und Farbe zuordnen. map: { size: [w, d], floor, wall, rug, wood, crate, metal, cloth, rock: Flächenart }. Schon gesetzte Teile bleiben.
  const bb = new T.Box3(), CO = new T.Color(), HS = {};
  function assign(root, map) {
    root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), m4 = new T.Matrix4(), [W, D] = map.size || [1e9, 1e9];
    root.traverse(o => {
      if (!o.isMesh || o.userData.tex !== undefined || o.material !== lit && o.material !== flat || !o.geometry.attributes.color) return; const g = o.geometry; g.boundingBox || g.computeBoundingBox(); bb.copy(g.boundingBox).applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld));
      const x = bb.max.x - bb.min.x, y = bb.max.y - bb.min.y, z = bb.max.z - bb.min.z, lo = Math.min(x, z), hi = Math.max(x, z), top = bb.max.y, big = Math.max(hi, y), sm = Math.min(lo, y), p = g.parameters || {}, c = g.attributes.color; let k;
      CO.setRGB(c.getX(0), c.getY(0), c.getZ(0)).getHSL(HS); const brown = HS.h > .04 && HS.h < .13 && HS.s > .22 && HS.l > .25 && HS.l < .86;
      const live = root.userData.part, lack = HS.s > .7 && HS.l < .78, hart = map.hart && map.hart.has(CO.getHex()); // lack: kräftig lackiertes Metall und Markierungen bleiben glatt
      if (!live && map.floor && top < .006 && top > -.07 && y < .16 && y > .015 && lo > .1 && x * z > .04 && bb.min.x > -W / 2 - .2 && bb.max.x < W / 2 + .2) k = map.floor;
      else if (!live && map.wall && (bb.max.x < -W / 2 + .07 && z * y > .3 || bb.max.z < -D / 2 + .07 && x * y > .3) && y > .25 && bb.min.y > -.6 && (bb.min.y < .5 || Math.min(x, z) > .08 && bb.min.y < 4.5)) k = map.wall;
      else if (!live && map.rock && o.material === flat && big > 1.2) k = map.rock;
      else if (!live && map.rug && top < .07 && top > .004 && y < .07 && lo > .7) k = map.rug;
      else if (!live && map.floor && y < .03 && top < .05 && x * z < 20) k = brown && lo > .3 && !lack ? map.floor : undefined; // Muster und Linien auf dem Boden sind kein Holz
      else if (map.cloth && !hart && (p.widthSegments == 12 || p.widthSegments == 3 && big > .45 && sm > .07 && HS.s > .1)) k = map.cloth;
            else if (map.wood && brown && !lack && !hart && HS.l < .8 && y != 0 && big > .55 && sm < .3 && !(sm < .013 && lo < .2)) k = map.floor && y < .015 && x * z > 20 ? map.floor : map.wood; // große Bodenfläche aus einem Stück ist kein Holzteil
      else if (map.metal && !hart && o.material !== flat && HS.l < .9 && HS.s < .3 && big > 2.2 && lo > .25 && y > .25 && p.widthSegments !== 3) k = map.metal;
      if (k) o.userData.tex = k;
    });
  }
  // Versandkarton: mit Bildtextur Etikett, Aufdruck und Klebeband aus den Bildern, ohne Bilder ein schlichter Streifen
  const PAPPE = ['#d8a566', '#cf9a5c', '#dcae74', '#c99257'];
  const paket = (w, h, d, x = 0, y = 0, z = 0, ry = 0, n = 0) => { const b = box(w, h, d, PAPPE[n % 4]), t = box(.06, h * 1.004, d * 1.006, '#ecd6a6'), l = box(w * .36, h * .3, .006, '#fbf7ee', -w * .2, h * .3, d / 2 + .001); b.userData.tex = n % 3 == 1 ? 'paket_b' : 'paket_a'; b.userData.cells = [2, 2, 2]; t.userData.tex = l.userData.tex = 'weg'; return at(group(b, t, l), x, y, z, ry); };
  const theme = m => { cur = m; }; let cur = null; // solange gesetzt, ordnet bake() die Teile selbst zu
  function kindsOf(o, g, m) { // Bytes je Ecke eines Teils
    const K1 = o.userData.tex == 'weg' ? [0, 99] : KINDS[o.userData.tex], n = g.attributes.position.count, a = new Uint8Array(n * 4); if (!K1) return a; const cell = o.userData.cells, uv = o.geometry.attributes.uv && g.attributes.uv; let L = 3;
    if (K1[4]) { o.geometry.boundingBox || o.geometry.computeBoundingBox(); bb.copy(o.geometry.boundingBox).applyMatrix4(m); const s = [bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z]; L = s.indexOf(Math.max(...s)); }
    const co = g.attributes.color, lum = i => co.getX(i) * .3 + co.getY(i) * .59 + co.getZ(i) * .11; let eben = 0; if (!cell && o.material === flat && /floor|concrete|carpet|tiles/.test(o.userData.tex)) { for (let i = 0; i < n; i++) eben += lum(i) / n; } // Boden aus bunten Dreiecken: mit Bildtextur eine ruhige Fläche
    for (let i = 0; i < n; i++) { if (cell && uv) { const top = K1[1] == 21 || K1[1] == 22 ? 23 : 0, N = g.userData.n0, ax = Math.abs(N[i * 3]) > .5 ? 0 : Math.abs(N[i * 3 + 1]) > .5 ? 1 : 2; if (ax != 1 || top) a.set([ax == 1 ? top : K1[1], 4, Math.round(uv.getX(i) * cell[ax ? 0 : 2]), Math.round(uv.getY(i) * cell[1])], i * 4); } else a.set([K1[1], L, eben ? Math.max(1, Math.min(255, eben / lum(i) * 128)) : 0, 0], i * 4); }
    return a;
  }
  // Verschmilzt alle Teile mit den vier Baukasten-Materialien. Teile mit userData.live (und deren Kinder) bleiben beweglich.
  function bake(root) {
    if (cur) assign(root, cur); root.updateMatrixWorld(true); const out = new T.Group(), inv = root.matrixWorld.clone().invert(), bins = new Map(), keep = [];
    (function walk(o) {
      if (o !== root && o.userData.live) return keep.push(o);
      if (o.isMesh && [lit, flat, glow, glass].includes(o.material)) { if (!bins.has(o.material)) bins.set(o.material, []); bins.get(o.material).push(o); }
      else if (o.isMesh || o.isLight || o.isPoints || o.isSprite) return keep.push(o);
      [...o.children].forEach(walk);
    })(root);
    for (const o of keep) { const m = inv.clone().multiply(o.matrixWorld); out.add(o); m.decompose(o.position, o.quaternion, o.scale); }
    for (const [mat, list] of bins) {
      const mats = (mat === lit || mat === flat) && list.some(o => KINDS[o.userData.tex] || o.userData.tex == 'weg');
      const gs = list.map(o => { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), m = inv.clone().multiply(o.matrixWorld); if (mats) { g.userData = { n0: g.attributes.normal.array.slice() }; o.kb = kindsOf(o, g, m); } return g.applyMatrix4(m); });
      const n = gs.reduce((a, g) => a + g.attributes.position.count, 0), G = new T.BufferGeometry();
      for (const k of ['position', 'normal', 'color']) { const a = new Float32Array(n * 3); let i = 0; for (const g of gs) { a.set(g.attributes[k].array, i); i += g.attributes[k].array.length; } G.setAttribute(k, new T.BufferAttribute(a, 3)); }
      if (mats) { const a = new Uint8Array(n * 4); let i = 0; for (const o of list) { a.set(o.kb, i); i += o.kb.length; delete o.kb; } G.userData.mat = new T.BufferAttribute(a, 4); if (GR.innen.on || GR.fassaden.on) G.setAttribute('mat', G.userData.mat); if (window.WeakRef) geos.add(new WeakRef(G)); else G.setAttribute('mat', G.userData.mat); }
      const m = new T.Mesh(G, mat); m.castShadow = mat !== glow && mat !== glass; m.receiveShadow = mat !== glow; out.add(m); list.forEach(o => o.geometry.dispose());
    }
    return out;
  }
  return { firma: 'FD MINING', lit, flat, glow, glass, paint, box, cyl, ball, torus, shape, group, at, panel, soft, paket, bake, KINDS, tex, skin, assign, theme, addArt, texOn: g => GR[g].on };
})();
