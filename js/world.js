/* Welt: eine große Karte mit stufenlosem Zoom bis in den Raum; Renderer, Kamera, Bedienung, Racks, Karten, Figuren, Katze, Effekte.
   Kennt keine Spielregeln, nur World.set(state). Aufbau: view = Kamera/Eingabe, map = Karte/Schilder/Überblendung, danach der Raum. */
const World = (() => {
  const T = THREE, PI = Math.PI, rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, pick = a => a[Math.random() * a.length | 0], damp = (k, dt) => 1 - Math.exp(-k * dt);
  const mix = (a, b, t) => new T.Color(a).lerp(new T.Color(b), t);
  const still = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const fails = {}; // Fehler in einem Teil dürfen die Schleife nicht anhalten
  const safe = (name, fn) => { if (fails[name] > 4) return; try { return fn(); } catch (e) { fails[name] = (fails[name] || 0) + 1; console.error('World/' + name, e); } };

  // ================= Zwei Lichtstimmungen =================
  // Die Lichter der Szene gehören der Karte (Tageszeit, Wetter). Innerhalb des offenen Raums rechnet der Shader stattdessen mit dem Raumlicht,
  // unabhängig vom Material. rB = Raumkasten (Mitte x,z, halbe Breite, halbe Tiefe), rK = Raumlicht 0..1, Lichtschein nach außen, Schattenstärke Karte/Raum.
  const RL = { rB: { x: 0, y: 0, z: 1, w: 1 }, rK: { x: 0, y: 0, z: 1, w: 1 }, rSky: { x: 1, y: 1, z: 1 }, rGr: { x: 1, y: 1, z: 1 }, rSun: { x: 1, y: 1, z: 1 }, rGlow: { x: 1, y: .6, z: .3 } };
  (() => {
    const C = T.ShaderChunk, sub = (a, b) => { const q = C.lights_fragment_begin.replace(a, b); if (q == C.lights_fragment_begin) console.error('Raumlicht: Stelle fehlt', a); C.lights_fragment_begin = q; };
    C.lights_pars_begin = 'uniform vec4 rB,rK;uniform vec3 rSky,rGr,rSun,rGlow;\n' + C.lights_pars_begin;
    sub('IncidentLight directLight;', `IncidentLight directLight; float rIn=0.,rOut=0.;
      if(rK.x>.001){ vec3 rP=(vec4(-vViewPosition-viewMatrix[3].xyz,0.)*viewMatrix).xyz; vec2 rQ=abs(rP.xz-rB.xy)-rB.zw,rF=rP.xz-rB.xy-rB.zw; float rD=length(max(rQ,0.));
        rIn=rK.x*(1.-smoothstep(0.,.25,rD)); rOut=rK.y*exp(-rD*.42)*smoothstep(-2.5,1.5,max(rF.x,rF.y))*clamp(1.25-rP.y*.22,0.,1.)*(1.-rIn); }`);
    sub('getDirectionalLightInfo( directionalLight, geometry, directLight );', 'getDirectionalLightInfo( directionalLight, geometry, directLight ); directLight.color=mix(directLight.color,rSun,rIn);');
    sub(/directLight\.color \*= (\( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap[^;]*);/, 'directLight.color *= mix(1.,$1,mix(rK.z,rK.w,rIn));');
    sub('irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometry.normal );', 'irradiance += mix( getHemisphereLightIrradiance( hemisphereLights[ i ], geometry.normal ), mix( rGr, rSky, .5*dot( geometry.normal, hemisphereLights[ i ].direction )+.5 ), rIn )+rGlow*rOut;');
    for (const k of ['lambert', 'phong', 'standard', 'toon', 'physical']) if (T.ShaderLib[k]) for (const u in RL) T.ShaderLib[k].uniforms[u] = { value: RL[u] }; // einfache Objekte: werden beim Klonen geteilt
  })();
  const setRL = (k, c, f = 1) => { const o = RL[k]; f *= PI; o.x = c.r * f; o.y = c.g * f; o.z = c.b * f; };

  // ================= Geometrie-Sammler: viele Teile, ein Mesh =================
  const M4 = new T.Matrix4(), Q = new T.Quaternion(), EU = new T.Euler(), V1 = new T.Vector3(), V2 = new T.Vector3(), V3 = new T.Vector3();
  function thin(g) { // gleiche Form mit weniger Dreiecken
    const p = g.parameters, h = (n, m) => Math.max(m, Math.round((n || 0) * .45)); let n = null; if (!p) return g;
    if (g.type == 'SphereGeometry') n = new T.SphereGeometry(p.radius, h(p.widthSegments, 6), h(p.heightSegments, 4), p.phiStart, p.phiLength, p.thetaStart, p.thetaLength);
    else if (g.type == 'TorusGeometry') n = new T.TorusGeometry(p.radius, p.tube, 3, h(p.tubularSegments, 6), p.arc);
    else if (g.type == 'CapsuleGeometry') n = new T.CapsuleGeometry(p.radius, p.length === undefined ? p.height : p.length, 2, 6);
    else if (g.type == 'CylinderGeometry') n = new T.CylinderGeometry(p.radiusTop, p.radiusBottom, p.height, h(p.radialSegments, 5), 1, p.openEnded, p.thetaStart, p.thetaLength);
    else if (g.type == 'LatheGeometry') n = new T.LatheGeometry(p.points, 9);
    if (!n) return g; g.dispose(); return n;
  }
  class Builder {
    constructor() { this.p = []; this.n = []; this.c = []; this.f = []; this.b = []; }
    // o: rx ry rz, s (Zahl oder [x,y,z]), fx [cx,cy,art,w], uv (Funktion, Stelle in front.webp statt Farbe, für art 4 und 5), along (Farbverlauf entlang x für RGB), bone
    add(g, color, x = 0, y = 0, z = 0, o = {}) {
      if (this.thin) g = thin(g);
      if (g.index) g = g.toNonIndexed();
      const s = o.s || 1; EU.set(o.rx || 0, o.ry || 0, o.rz || 0);
      M4.compose(V1.set(x, y, z), Q.setFromEuler(EU), Array.isArray(s) ? V2.set(...s) : V2.set(s, s, s)); g.applyMatrix4(M4);
      const c = new T.Color(color), P = g.attributes.position.array, N = g.attributes.normal.array, fx = o.fx || [0, 0, 0, 0];
      for (let i = 0; i < P.length; i += 3) {
        this.p.push(P[i], P[i + 1], P[i + 2]); this.n.push(N[i], N[i + 1], N[i + 2]); if (o.uv) this.c.push(...o.uv(P[i], P[i + 1]), 0); else this.c.push(c.r, c.g, c.b);
        this.f.push(fx[0], fx[1], fx[2], fx[2] == 3 ? P[i] * 1.3 + P[i + 1] * .8 : fx[3]); this.b.push(o.bone || 0);
      }
      g.dispose(); return this;
    }
    box(w, h, d, c, x, y, z, o) { return this.add(new T.BoxGeometry(w, h, d), c, x, y, z, o); }
    cyl(a, b, h, c, x, y, z, o = {}) { return this.add(new T.CylinderGeometry(a, b, h, o.seg || 12), c, x, y, z, o); }
    ball(r, c, x, y, z, o = {}) { return this.add(new T.SphereGeometry(r, o.seg || 14, o.seg ? Math.ceil(o.seg * .7) : 10), c, x, y, z, o); }
    cap(r, l, c, x, y, z, o = {}) { return this.add(new T.CapsuleGeometry(r, l, 4, o.seg || 10), c, x, y, z, o); }
    geo(bones) {
      const g = new T.BufferGeometry(), A = (k, a, n) => g.setAttribute(k, new T.BufferAttribute(new Float32Array(a), n));
      A('position', this.p, 3); A('normal', this.n, 3); A('color', this.c, 3);
      if (bones) {
        const si = new Uint16Array(this.b.length * 4), sw = new Float32Array(this.b.length * 4);
        this.b.forEach((b, i) => { si[i * 4] = b; sw[i * 4] = 1; });
        g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4));
      } else A('fx', this.f, 4);
      return g;
    }
  }

  // ================= Material für Karten und Racks (Lüfter und LEDs laufen im Shader) =================
  const U = { uT: { value: 0 }, uFan: { value: 0 }, uHeat: { value: 0 }, uFlash: { value: 0 }, uOn: { value: 1 }, uWave: { value: new T.Vector4() }, uWaveC: { value: new T.Vector3(1, 1, 1) }, uKarte: { value: (() => { const t = new T.DataTexture(new Uint8Array([46, 48, 53, 255]), 1, 1); t.needsUpdate = true; return t; })() } };
  // Vorderseiten der Karten (form.foto in js/marken.js), kommen aus den echten Kartenbildern
  if (E.CARDS.some(c => c.form && c.form.foto)) { const t = new T.TextureLoader().load(`img/karten/${MARKEN.aktiv}/front.webp`, () => { U.uKarte.value = t; }); t.flipY = false; t.anisotropy = 8; }
  const rigMat = new T.MeshPhongMaterial({ vertexColors: true, specular: 0x555a66, shininess: 38 });
  rigMat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 fx; varying vec4 vFx; varying vec2 vKa; varying vec3 vKt; uniform float uFan; uniform vec4 uWave;
      vec2 turn(vec2 p, float a){ float c=cos(a), s=sin(a); return vec2(c*p.x-s*p.y, s*p.x+c*p.y); }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      float ph=0.;
      #ifdef USE_INSTANCING
        ph=instanceMatrix[3].x*3.1+instanceMatrix[3].y*5.3+instanceMatrix[3].z*2.3;
      #endif
      bool blade = fx.z>.5 && fx.z<1.5 || fx.z>4.5 && fx.z<5.5; vKa=color.rg; vKt=vec3(1.);
      #ifdef USE_INSTANCING_COLOR
        vKt=instanceColor;
      #endif
      float fa=uFan+ph;
      if(blade){ if(fx.w>.5) objectNormal.xz=turn(objectNormal.xz,fa); else objectNormal.xy=turn(objectNormal.xy,-fa); }
      vFx=vec4(fx.z,fx.w,ph,0.);`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      if(blade){ if(fx.w>.5) transformed.xz=turn(transformed.xz-fx.xy,fa)+fx.xy; else transformed.xy=turn(transformed.xy-fx.xy,-fa)+fx.xy; }`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 wq=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        wq=instanceMatrix*wq;
      #endif
      wq=modelMatrix*wq; vFx.w=length(wq.xz-uWave.xy)+wq.y*.35; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vFx; varying vec2 vKa; varying vec3 vKt; uniform sampler2D uKarte; uniform float uT,uHeat,uFlash,uOn; uniform vec4 uWave; uniform vec3 uWaveC;
      vec3 hue(float h){ return clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); }`)
      .replace('#include <emissivemap_fragment>', `
      vec2 kax=dFdx(vKa),kay=dFdy(vKa);
      if(vFx.x>3.5){ vec4 kt=textureGrad(uKarte,vKa,kax,kay); vec3 k=kt.rgb*vKt; if(vFx.x>5.5){ k*=kt.a; totalEmissiveRadiance+=hue(vKa.x*9.+uT*.22+vFx.z*.05)*(1.-kt.a)*uOn; } diffuseColor.rgb=k*.38; totalEmissiveRadiance+=k*(.2+.42*uOn); }
      else if(vFx.x>2.5){ vec3 h=hue(vFx.y+uT*.22+vFx.z*.05); h=mix(h,vec3(1.),.12+uFlash*.35); diffuseColor.rgb=h*.12; totalEmissiveRadiance+=h*uOn; }
      else if(vFx.x>1.5){ float b=.82+.12*sin(uT*2.6+vFx.z*2.); totalEmissiveRadiance+=vColor*(b+uFlash*.7)*uOn; diffuseColor.rgb*=.35; }
      if(uWave.w>.01){ float wd=(vFx.w-uWave.z)*(vFx.w<uWave.z?.55:1.6),wv=exp(-wd*wd)*uWave.w; totalEmissiveRadiance+=uWaveC*wv*(vFx.x>1.5?1.1:.13); }
      totalEmissiveRadiance+=vec3(.55,.09,.0)*uHeat*(.6+.4*sin(uT*5.+vFx.z*3.));`);
  };
  const LED = [0, 0, 2, 0], RGB = [0, 0, 3, 0];

  // ================= Grafikkarten =================
  // Kartenmaß: Breite .6, Höhe .27, Front bei +z
  function addFan(B, cx, cy, z, r, o) {
    const n = o.n || 9, col = o.blade, seg = o.seg || 20, pos = [];
    for (let i = 0; i < n; i++) { // geschwungene Blätter, leicht angestellt
      const P = (k, e) => { const rr = r * (.26 + .68 * k), a = i / n * 2 * PI + k * .55 + (e ? .62 - .12 * k : 0) * (o.wide || 1); return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, z + (e ? -.008 : .012) * (r / .1)]; };
      for (const [a, b] of [[0, .5], [.5, 1]]) { const p = P(a, 0), q = P(b, 0), s = P(b, 1), t = P(a, 1); pos.push(...p, ...q, ...s, ...p, ...s, ...t); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.computeVertexNormals();
    B.add(g, col, 0, 0, 0, { fx: [cx, cy, 1, 0] });
    B.cyl(r * .27, r * .3, .018, mix(col, '#000', .35), cx, cy, z + .008, { rx: PI / 2, seg: 12 });
    B.add(new T.CircleGeometry(r * .17, 10), o.hub, cx, cy, z + .019, { fx: o.hubFx });
    if (o.ring) B.add(new T.RingGeometry(r * .97, r * (o.rw || 1.1), seg + 4), o.ring, cx, cy, (o.rz || z) + .002, { fx: o.ringFx });
  }
  // Bauform je Karte aus js/marken.js. r: Lüfterradius, x: Lüfterpositionen, art: Haube, fr: Rahmenfarbe, n: Lüfterblätter, t und t2: Schrift auf der Karte
  const STYLE = E.CARDS.map(c => c.form || {});
  // Schrift aus kleinen Flächen (3 × 5 Punkte je Zeichen, waagerechte Punkte zusammengefasst)
  const FONT = { A: '75755', R: '65655', D: '65556', E: '74647', O: '75557', N: '65555', T: '72222', X: '55255', I: '72227', M: '57755', ' ': '00000', 0: '75557', 2: '71747', 3: '71717', 4: '55711', 5: '74717', 6: '74757', 8: '75757', 9: '75717', H: '55755', B: '65656', U: '55557', J: '11157', W: '55775', K: '55655', G: '74757', L: '44447', 1: '26227' };
  function letter(B, text, x, y, z, px, col, o = {}) { // x = Mitte, flat = liegt auf der Oberkante
    let q = x - (text.length * 4 - 1) * px / 2; for (const ch of text) { [...(FONT[ch] || '00000')].forEach((v, r) => { for (let k = 0; k < 3; k++) { let n = 0; while (k + n < 3 && +v >> (2 - k - n) & 1) n++; if (n) { const u = (2 - r) * px; B.add(new T.PlaneGeometry(px * n, px), col, q + (k + n / 2) * px, o.flat ? y : y + u, o.flat ? z - u : z, o.flat ? { rx: -PI / 2 } : o); k += n; } } }); q += 4 * px; }
  }
  const NC15 = E.CARDS.length;
  const ACC = E.CARDS.map(c => c.leucht || c.acc); // kräftigere Leuchtfarbe, damit die Marken auch von weitem trennbar sind
  // Karte mit Vorderseite aus dem Bild: flacher Körper, darauf das Foto, die Lüfter als eigene Scheiben, die sich drehen, darüber das RGB
  function fotoCard(i, lod) {
    const C = E.CARDS[i], S = STYLE[i], B = new Builder(), W = S.w || .6, f0 = S.foto[0], H = f0 ? clamp(W * f0[2] / f0[3] * 232 / 512, .245, .28) : S.h || .27, D = S.d || .1, zf = D / 2, w = W / 2, h = H / 2, seg = [28, 16, 9][lod], acc = ACC[i], glow = C.rgb ? RGB : LED;
    const c0 = i % 2 * 512, r0 = (i >> 1) * 232, X = u => (u / 512 - .5) * W, Y = v => (.5 - v / 232) * H, uv = (x, y) => [(c0 + clamp((x / W + .5) * 512, 2, 510)) / 1488, (r0 + clamp((.5 - y / H) * 232, 2, 230)) / 1798];
    const fanQuad = ([u, v, a, b], z, n, k = 1) => { const x = X(u), y = Y(v), r = (a / 512 * W + b / 232 * H) / 2 * k; B.add(new T.CircleGeometry(r, n), '#fff', x, y, z, { fx: [x, y, 5, 0], uv: (p, q) => [(1140 + i % 2 * 232 + (p - x) / r * 111) / 1488, (r0 + 116 - (q - y) / r * 111) / 1798] }); return [x, y, r]; };
    if (lod == 2) { // von weitem reichen wenige Flächen: Vorderseite aus dem kleinen Feld (RGB steckt in der Durchsichtigkeit), Oberseite, Leuchtstreifen
      const a = i % 7 * 192, b = 1624 + (i / 7 | 0) * 87, t = C.fans ? D : .05; B.add(new T.PlaneGeometry(W, H), '#fff', 0, 0, t / 2, { fx: [0, 0, 6, 0], uv: (x, y) => [(a + clamp((x / W + .5) * 192, 1.5, 190.5)) / 1488, (b + clamp((.5 - y / H) * 87, 1.5, 85.5)) / 1798] });
      B.add(new T.PlaneGeometry(W, t), mix(C.body, '#fff', .1), 0, h, 0, { rx: -PI / 2 }); if (C.fans) B.add(new T.PlaneGeometry(W * .62, .02), acc, -W * .08, h + .004, 0, { rx: -PI / 2, fx: glow });
      for (const f of S.foto) fanQuad(f, t / 2 + .002, 8, .97); return B.geo(); // auch von weitem drehen alle Lüfter
    }
    const side = S.fr && S.art != 'band' && S.art != 'silber' ? mix(S.fr, '#000', .5) : mix(C.body, '#fff', .06), c = lod == 2 ? 0 : C.fans ? Math.min(S.cut || .02, .035) : .008;
    const sh = new T.Shape(); if (c) { sh.moveTo(-w + c, -h); sh.lineTo(w - c, -h); sh.quadraticCurveTo(w, -h, w, -h + c); sh.lineTo(w, h - c); sh.quadraticCurveTo(w, h, w - c, h); sh.lineTo(-w + c, h); sh.quadraticCurveTo(-w, h, -w, h - c); sh.lineTo(-w, -h + c); sh.quadraticCurveTo(-w, -h, -w + c, -h); }
    const dick = C.fans ? D : .03, z = C.fans ? zf : .012; if (c) B.add(new T.ExtrudeGeometry(sh, { depth: dick, bevelEnabled: false, curveSegments: lod ? 2 : 5 }), side, 0, 0, z - dick); else B.box(W, H, dick, side, 0, 0, z - dick / 2);
    B.add(c ? new T.ShapeGeometry(sh, lod ? 2 : 5) : new T.PlaneGeometry(W, H), '#fff', 0, 0, z + .0015, { fx: [0, 0, 4, 0], uv });
    for (const f of S.foto) { // Lüfter aus dem Bild, darunter ist das Foto dunkel
      const [x, y, r] = fanQuad(f, z + .003, seg);
      if (C.rgb) B.add(new T.RingGeometry(r * .955, r * 1.055, seg + 4), acc, x, y, z + .005, { fx: glow });
    }
    if (C.rgb) for (const p of lod < 2 && S.licht || []) for (let k = 2; k < p.length; k += 2) { const [a, b, q, d] = [X(p[k - 2]), Y(p[k - 1]), X(p[k]), Y(p[k + 1])]; B.add(new T.PlaneGeometry(Math.hypot(q - a, d - b) + .003, .0065), acc, (a + q) / 2, (b + d) / 2, z + .005, { rz: Math.atan2(d - b, q - a), fx: glow }); }
    if (C.fans) {
      if (lod < 2) { B.box(W * .32, .025, .008, '#e3b94e', -W * .18, -h - .008, -zf + .006); B.box(.014, H * 1.12, D * 1.02, '#b4bac1', -w - .008, .008, 0); }
      if (!lod) { B.box(.03, .02, D * .9, '#b4bac1', -w + .004, H * .57, 0); letter(B, S.t, S.art == 'silber' || S.art == 'schwarz' ? -.03 : -w * .45, h + .002, D * .29, .0062, '#f2f4f6', { flat: 1 }); for (let k = 0; k < 3; k++) B.cyl(.006, .006, .06, ['#f2c230', '#22242a', '#f2c230'][k], W * .33 - .018 + k * .018, h + .045, -D * .2 - .012, { rx: -.5, seg: 5 }); }
      if (lod < 2) B.box(.07, .026, .034, '#0e0f12', W * .33, h + .01, -D * .2);
      B.box(W * .62, .01, D * .1, acc, -W * .08, h + .004, -D * .1, { fx: glow });
    }
    return B.geo();
  }
  function cardGeo(i, lod) {
    const C = E.CARDS[i], S = STYLE[i] || {}, B = new Builder(), W = S.w || .6, H = S.h || .27, D = S.d || .1, hi = !lod, seg = hi ? 24 : 14;
    const body = mix(C.body, '#ffffff', .12), dark = mix(C.body, '#000000', .55), acc = ACC[i], glow = C.rgb ? RGB : LED, zf = D / 2;
    if (i == 13) { // ASIC-Miner: langer Alukasten, vorn zwei Lüfter mit Drahtgitter, Netzteil obendrauf
      const w = .4, h = .19, d = .2, z = d / 2, y = -.045, m = '#c3c8cd'; B.box(w, h, d, m, 0, y, 0); for (const s of [-1, 1]) { B.box(.012, h * .97, d * .9, '#a4abb2', s * (w / 2 + .003), y, -.01); if (hi) for (const u of [-1, 1]) B.box(.018, .008, d * .9, '#8a929a', s * (w / 2 + .002), y + u * .05, -.01); }
      for (const s of [-1, 1]) {
        const x = s * .098; B.box(.19, .186, .03, '#17191d', x, y, z + .012); B.add(new T.CircleGeometry(.084, seg), '#08090b', x, y, z + .0285);
        addFan(B, x, y, z + .036, .08, { n: 7, seg, wide: 1.2, blade: '#3a3f47', hub: '#22252b' });
        for (const r of hi ? [.026, .046, .066, .084] : [.05, .084]) B.add(new T.RingGeometry(r - .0022, r + .0022, seg), '#dfe4e8', x, y, z + .06); for (const a of [PI / 4, -PI / 4]) B.box(.2, .004, .003, '#dfe4e8', x, y, z + .058, { rz: a });
        if (hi) for (const u of [-1, 1]) for (const v of [-1, 1]) B.cyl(.007, .007, .01, '#eef2f5', x + u * .074, y + v * .074, z + .03, { rx: PI / 2, seg: 6 });
        B.add(new T.RingGeometry(.0865, .0925, seg), acc, x, y, z + .0295, { fx: glow });
      }
      B.box(.3, .07, .17, '#aab1b8', .02, y + h / 2 + .037, -.01); B.box(.285, .056, .004, '#d5dade', .02, y + h / 2 + .037, z - .023); B.box(.036, .03, .006, '#1b1e22', -.03, y + h / 2 + .036, z - .021);
      for (let k = 0; k < 4; k++) B.box(.008, .008, .006, k % 2 ? '#ff5a4a' : '#5dff7a', .02 + (k >> 1) * .018, y + h / 2 + .028 + (k % 2) * .016, z - .02, { fx: LED });
      if (hi) { letter(B, S.t, .02, y + h / 2 + .0735, .01, .0065, '#23262b', { flat: 1 }); for (let k = 0; k < 3; k++) B.cyl(.004, .004, .07, ['#f2c230', '#d8453b', '#22242a'][k], .1 + k * .011, y + h / 2 + .02, z - .008, { seg: 5 }); }
      return B.geo();
    }
    if (i == 14) { // Quanten-Prototyp: goldener Kryostat hängt wie ein Leuchter im dunklen Rahmen
      const g1 = '#ffd36a', g2 = '#d99a2e', g3 = '#fff0b8', n = hi ? 20 : 12; B.box(.6, .02, .2, '#1a1630', 0, -.14, 0); B.box(.6, .022, .2, '#262046', 0, .15, 0); B.box(.58, .28, .01, '#141027', 0, .005, -.095); for (const s of [-1, 1]) { B.box(.02, .3, .2, '#262046', s * .292, .005, 0); B.box(.012, .27, .012, acc, s * .29, .005, .1, { fx: glow }); }
      [[.13, .105, .16], [.062, .088, .14], [-.004, .07, .12], [-.064, .05, .1]].forEach(([y, r], k) => { B.cyl(r, r, .014, k % 2 ? g2 : g1, 0, y, .005, { seg: n }); B.cyl(r * 1.04, r * 1.04, .005, g3, 0, y + .004, .005, { seg: n }); if (k < 3) for (let q = 0; q < (hi ? 8 : 5); q++) { const a = q / (hi ? 8 : 5) * PI * 2 + k * .3; B.cyl(.0055, .0055, .062, q % 2 ? g3 : '#e08b4a', Math.cos(a) * r * .74, y - .034, .005 + Math.sin(a) * r * .74, { seg: 5 }); } });
      B.cyl(.026, .034, .05, g1, 0, -.094, .005, { seg: n }); B.ball(.021, acc, 0, -.125, .005, { fx: glow, seg: 8 }); B.cyl(.02, .02, .2, acc, 0, .03, .005, { seg: 8, fx: glow });
      for (const s of [-1, 1]) for (let k = 0; k < (hi ? 4 : 2); k++) { const x = s * (.15 + k * .036); B.cyl(.009, .009, .24, k % 2 ? g2 : g1, x, .01, -.05, { seg: 6 }); B.box(.02, .02, .02, acc, x, -.06 + k * .045, -.03, { fx: glow }); } B.box(.42, .014, .03, acc, 0, .166, .06, { fx: glow });
      return B.geo();
    }
    // Platine, PCIe-Kontakte, Slotblende mit Anschlüssen (die Rechenmodule H200 und B200 haben keine)
    if (C.fans) {
      B.box(W, H * .96, .012, '#16191c', 0, 0, -zf + .006);
      B.box(W * .32, .025, .008, '#e3b94e', -W * .18, -H / 2 - .008, -zf + .006);
      B.box(.014, H * 1.16, D * 1.02, '#b4bac1', -W / 2 - .008, .012, 0);
      if (hi) { B.box(.03, .02, D * .9, '#b4bac1', -W / 2 + .004, H * .58, 0); for (let k = 0; k < 3; k++) B.box(.006, .05, D * .35, '#1a1c20', -W / 2 - .015, -.07 + k * .07, 0); }
    }
    if (C.fans) {
      const w = W / 2, h = H / 2, F = zf + .001, fr = S.fr, X = S.x, fins = '#23262b', G = { fx: glow };
      const plate = (pts, holes, depth, front, col, bev = hi) => { // Fläche mit runden Löchern, Vorderkante bei front
        const sh = new T.Shape(); pts.forEach((p, k) => k ? sh.lineTo(...p) : sh.moveTo(...p)); for (const [x, r] of holes) { const q = new T.Path(); q.absarc(x, 0, r, 0, PI * 2, true); sh.holes.push(q); }
        B.add(new T.ExtrudeGeometry(sh, { depth, curveSegments: seg / 2, bevelEnabled: bev, bevelSize: .005, bevelThickness: .006, bevelSegments: 1, bevelOffset: -.005 }), col, 0, 0, front - depth - (bev ? .006 : 0));
      };
      const round = (x0, x1, y0, y1, c) => { const p = []; for (const [x, y, a] of [[x1 - c, y0 + c, -PI / 2], [x1 - c, y1 - c, 0], [x0 + c, y1 - c, PI / 2], [x0 + c, y0 + c, PI]]) for (let k = 0; k <= (hi ? 3 : 1); k++) { const t = a + k / (hi ? 3 : 1) * PI / 2; p.push([x + Math.cos(t) * c, y + Math.sin(t) * c]); } return p; };
      const line = (pts, t, col, z = F, o = {}) => { for (let k = 1; k < pts.length; k++) { const [a, b] = pts[k - 1], [c, d] = pts[k]; B.box(Math.hypot(c - a, d - b) + t * .5, t, .01, col, (a + c) / 2, (b + d) / 2, z, { ...o, rz: Math.atan2(d - b, c - a) }); } };
      const ribs = (x0, x1, col, n, y0 = -h * .92, y1 = h * .92, z = zf - .012) => { for (let k = 0; k < n; k++) B.box((x1 - x0) / n * .45, y1 - y0, .012, col, x0 + (k + .5) * (x1 - x0) / n, (y0 + y1) / 2, z); };
      // Kühlkörper hinter der Haube, bei den AMD-Karten mit Kupferrohren
      B.box(W * .96, H * .86, D * .55, '#2b2e33', 0, 0, -zf + .012 + D * .275);
      if (hi && !fr) for (const s of [-1, 1]) B.cyl(.008, .008, .15, '#c9824f', s * .1, h - .004, -zf * .2, { rz: PI / 2, seg: 6 });
      const holes = X.map(x => [x, S.r]), all = round(-w, w, -h, h, S.cut);
      if (S.art == 'platte') { // Founders Edition 30/40: Platte links, Lüfter rechts, dazwischen Rippen und das X
        plate(all, holes, D * .5, zf - .012, fins); ribs(-.05, .12, '#3b3f46', hi ? 12 : 6);
        const L = [[-w + .012, -h + .012], [-.07, -h + .012], [.018, 0], [-.07, h - .012], [-w + .012, h - .012]]; plate(L, [], .012, zf + .004, body);
        line([[-w + .02, h - .005], [-.062, h - .005], [.03, .006], [.045, .006], [.1, h - .005], [w - .02, h - .005]], .011, fr); line([[-w + .02, -h + .005], [-.062, -h + .005], [.03, -.006], [.045, -.006], [.1, -h + .005], [w - .02, -h + .005]], .011, fr); for (const s of [-1, 1]) line([[s * (w - .005), -h + .02], [s * (w - .005), h - .02]], .011, fr);
        if (hi) letter(B, S.t, -.175, 0, zf + .012, .0058, '#d5d8dc'); B.box(W * .9, .012, D * .7, mix(fr, '#000', .35), 0, -h - .002, -.005); if (C.rgb) for (const s of [-1, 1]) line([[-.05, s * (h - .022)], [.022, s * .016]], .0055, acc, zf + .008, G);
      } else if (S.art == 'doppel') { // Founders Edition 50: zwei große Lüfter, glatte Mitte mit X und Lichtlinien
        plate(all, holes, D * .5, zf - .008, body); for (const s of [-1, 1]) {
          line([[s * (w - .02), h - .005], [s * .06, h - .005], [s * .008, .004]], .009, fr); line([[s * (w - .02), -h + .005], [s * .06, -h + .005], [s * .008, -.004]], .009, fr); line([[s * (w - .005), -h + .02], [s * (w - .005), h - .02]], .009, fr);
          line([[s * .07, h - .03], [s * .024, .012], [s * .024, -.012], [s * .07, -h + .03]], .006, acc, zf + .006, G);
        }
        if (hi) { letter(B, S.t2, 0, -h + .028, zf + .001, .004, '#d5d8dc'); letter(B, S.t, -w * .5, h + .009, D * .27, .0056, '#e8eaed', { flat: 1 }); for (const s of [-1, 1]) ribs(s * w * .62 - .1, s * w * .62 + .1, '#1b1d21', 9, -h * .8, h * .8, -zf * .2); }
      } else if (S.art == 'schleife') { // 3060 Ti: schwarze Rippen, silberner Rahmen als offene Schleife
        plate(all, holes, D * .5, zf - .008, '#1d1f23'); ribs(-.03, .05, '#34383e', hi ? 6 : 3); const o = w - .006, u = h - .006;
        line([[-.045, u], [-o + .03, u], [-o, u - .03], [-o, -u + .03], [-o + .03, -u], [-.04, -u], [.045, u], [o - .03, u], [o, u - .03], [o, -u + .03], [o - .03, -u], [.05, -u]], .012, fr);
      } else {
        const c = S.cut, top = S.art == 'silber' ? fr : body; // AMD und Partnerkarten: Kunststoffhaube
        plate(S.art == 'kante' ? [[-w, -h + .012], [-w * .3, -h], [0, -h + .014], [w * .3, -h], [w - c, -h], [w, -h + c], [w - .012, 0], [w, h - c], [w - c, h], [w * .3, h], [0, h - .014], [-w * .3, h], [-w, h - .012]] : S.art == 'schwarz' ? [[-w, -h], [w - c, -h], [w, -h + c * 1.4], [w, h - c * 1.4], [w - c, h], [-w, h]] : all, holes, D * .42, zf, S.art == 'silber' ? '#17181b' : body);
        if (S.art == 'kante') for (const s of [-1, 1]) { line([[-w + .01, s * h * .66], [-w * .6, s * h * .86], [-w * .12, s * h * .84], [0, s * h * .62], [w * .12, s * h * .84], [w * .8, s * h * .8]], .0065, acc, F + .003); if (X.length < 3) line([[0, -.02 * s], [0, -.05 * s]], .03, mix(body, '#fff', .1)); }
        if (S.art == 'band') for (const s of [-1, 1]) { B.box(W * .97, .022, .008, fr, 0, s * h * .74, F); B.box(W * .55, .006, .01, acc, -W * .2 * s, s * h * .9, F + .002); }
        if (S.art == 'glatt') for (const x of [-w + .02, 0, w - .02]) for (const s of [-1, 1]) B.box(.034, .012, .008, mix(body, '#fff', .16), x, s * h * .6, F, { rz: s * .5 });
        if (S.art == 'silber') { // 6800 XT: silberne Mitte zwischen schwarzen Leisten
          const R = S.r * 1.03, m = hi ? 6 : 3, arc = (x, side) => Array.from({ length: m + 1 }, (_, k) => { const a = (k / m * 2 - 1) * 1.02; return [x + side * Math.cos(a) * R, Math.sin(a) * R]; });
          for (const [l, q] of [[[[-w + .006, -.074], [-w + .006, .074]], arc(X[0], -1)], [arc(X[0], 1), arc(X[1], -1)], [arc(X[1], 1), arc(X[2], -1)], [arc(X[2], 1), [[w - .006, -.074], [w - .006, .074]]]]) plate([...q, ...l.reverse()], [], .008, F + .006, fr, false);
          for (const q of [-1, 1]) B.box(W * .98, .008, .008, acc, 0, h + .002, q * D * .44); if (hi) for (const x of X) B.add(new T.RingGeometry(S.r * .99, S.r * 1.07, seg), fr, x, 0, F + .003);
        }
        if (S.art == 'schwarz') { // 7900 XTX: silberne Winkel zwischen den Lüftern, drei rote Rippen oben
          for (const x of [-.1, .1]) for (const s of [-1, 1]) line([[x - .035, s * (h - .016)], [x - .014, s * (h - .034)], [x + .014, s * (h - .034)], [x + .035, s * (h - .016)]], .008, '#aeb4bc', F + .003);
          for (let k = 0; k < 3; k++) B.box(.011, .02, D * .85, '#ff2036', w * .42 + k * .018, h + .002, 0);
        }
        if (hi) letter(B, S.t, S.art == 'silber' || S.art == 'schwarz' ? -.03 : -w * .45, h + .009, D * .29, .0062, '#f2f4f6', { flat: 1 });
      }
      for (const x of X) { // Lüfter: dunkle Blätter und Metallnabe wie beim Original, die besseren Karten mit animiertem Lichtring
        B.add(new T.CircleGeometry(S.r, seg), '#0b0c0f', x, 0, zf - D * .4);
        addFan(B, x, 0, zf - D * .16, S.r * .97, { n: hi ? S.n : 7, wide: S.n < 9 ? 1.35 : 1.05, seg, blade: S.art == 'silber' ? '#6b727b' : '#565c65', hub: '#8b9097', ring: C.rgb ? acc : mix(body, '#fff', .22), ringFx: C.rgb ? glow : 0, rz: F + .003, rw: C.rgb ? 1.1 : 1.05 });
      }
      if (C.rgb) { B.box(W * .8, .014, .014, acc, 0, -H / 2 - .002, zf - .01, G); for (const q of [-1, 1]) B.box(.012, H * .66, .012, acc, q * (w + .004), 0, zf * .6, G); } // Lichtkanten der besseren Karten
      // Leuchtstreifen oben (die Kamera schaut von oben darauf), Stromstecker
      B.box(W * .62, .012, D * .12, acc, -W * .08, H / 2 + .006, -D * .06, G);
      B.box(.07, .026, .034, '#0e0f12', W * .33, H / 2 + .01, -D * .2);
      if (hi) for (let k = 0; k < 3; k++) B.cyl(.006, .006, .06, ['#f2c230', '#22242a', '#f2c230'][k], W * .33 - .018 + k * .018, H / 2 + .045, -D * .2 - .012, { rx: -.5, seg: 5 });
      B.box(W * .9, H * .86, .006, dark, 0, 0, -zf - .002);
    } else { // H200 und B200: Rechenmodul mit Spulenreihen. H200 unter goldener Platte, B200 mit zwei offenen Chips und acht Speichern
      const z = -.012, f = z + D * .16, gold = i == 11, G = { fx: glow }; B.box(W, H, D * .3, '#20262a', 0, 0, z); B.box(W * 1.004, .008, D * .31, '#6f7a3a', 0, -H / 2, z);
      for (const s of [-1, 1]) {
        for (let k = 0; k < (hi ? 6 : 4); k++) { const y = (k - (hi ? 2.5 : 1.5)) * H * (hi ? .145 : .21); B.box(.034, H * (hi ? .115 : .16), .026, '#8d8a80', s * W * .36, y, f + .013); if (hi) { B.box(.022, .02, .01, '#14171a', s * W * .295, y, f + .005); B.box(.014, .014, .012, '#b9a37a', s * W * .425, y, f + .006); } }
        B.box(.02, .07, .03, '#14171d', s * W * .465, -H * .24, f + .015); for (const u of [-1, 1]) B.add(new T.RingGeometry(.006, .013, 10), '#c98a5e', s * W * .25, u * H * .43, f + .002);
      }
      const p = W * .46, q = H * .86; B.box(p, q, .03, gold ? '#b8a57e' : '#c9cdd1', 0, 0, f + .015); if (hi) for (const s of [-1, 1]) for (const u of [-1, 1]) B.cyl(.007, .007, .006, '#5d5a52', s * p * .45, u * q * .44, f + .032, { rx: PI / 2, seg: 6 });
      if (gold) B.box(p * .84, q * .78, .014, '#d8c698', 0, .006, f + .036);
      else { B.box(p * .86, q * .8, .004, '#17464a', 0, .006, f + .031); for (const s of [-1, 1]) { B.box(p * .22, q * .56, .012, '#b9c9dc', s * p * .118, .006, f + .038); for (let k = 0; k < 4; k++) B.box(p * .11, q * .15, .01, '#7f8fa3', s * p * .31, .006 + (k - 1.5) * q * .18, f + .037); } }
      if (hi) letter(B, S.t, 0, -q * .435, f + .0315, .0044, '#2a2d30');
      const t = .008; for (const s of [-1, 1]) { B.box(p + .02, t, t, acc, 0, s * (q / 2 + .008), f + .01, G); B.box(t, q + .02, t, acc, s * (p / 2 + .008), 0, f + .01, G); } B.box(W * .8, .014, .03, acc, 0, H / 2 + .008, 0, G);
    }
    return B.geo();
  }
  function farCard(i) { // ganz schlichte Karte für weite Blicke in große Hallen (rund 60 Dreiecke)
    const C = E.CARDS[i], S = STYLE[i] || {}, B = new Builder(), W = S.w || .6, H = S.h || .27, z = .05, glow = C.rgb ? RGB : LED, metal = i == 13 ? '#b9c1c9' : i == 14 ? '#262046' : S.fr ? mix(C.body, S.fr, .3) : mix(C.body, '#ffffff', .07);
    B.box(W, H, .1, metal, 0, 0, 0); for (const x of C.fans || i == 13 ? S.x || [-.134, .134] : []) { B.add(new T.CircleGeometry((S.r || .11) * 1.2, 9), ACC[i], x, 0, z + .004, { fx: glow }); B.add(new T.CircleGeometry((S.r || .11) * .94, 9), '#15171c', x, 0, z + .007); for (let k = 0; k < 5; k++) B.add(new T.CircleGeometry((S.r || .11) * .86, 1, k * PI * .4, .62), '#59616c', x, 0, z + .009, { fx: [x, 0, 1, 0] }); }
    if (!C.fans && i != 13) { B.box(W * .8, H * .55, .01, i == 14 ? '#ffd36a' : i == 11 ? '#f0d58d' : '#23324a', 0, 0, z); B.box(W * .5, .03, .012, ACC[i], 0, 0, z + .008, { fx: glow }); }
    B.box(W * .8, .016, .04, ACC[i], 0, H / 2 + .008, .02, { fx: glow }); return B.geo();
  }
  // Leerer Platz: dunkle Halterung mit angedeuteten Lüftern und schwachem Lämpchen
  function blankGeo(open) {
    const B = new Builder(), a = open ? '#8b94a6' : '#566274', b = open ? '#5a6375' : '#28303d'; if (!open) B.box(.56, .22, .008, b, 0, 0, -.03);
    for (const s of [-1, 1]) { B.box(.56, .014, .03, a, 0, s * .117, -.015); B.box(.014, .24, .03, a, s * .28, 0, -.015); if (!open) B.add(new T.RingGeometry(.072, .086, 12), a, s * .125, 0, -.024); }
    if (open) { B.box(.2, .02, .03, '#22262e', -.1, -.1, 0); B.box(.012, .2, .012, b, 0, 0, -.02); }
    B.box(.075, .016, .012, open ? '#2f8f78' : '#2a8a86', .215, -.092, .004, { fx: LED }); B.box(.3, .01, .01, '#1f5f6a', -.05, .117, .003, { fx: LED }); return B.geo();
  }
  // lod: 0 volle Karte, 1 einfacher (Schränke, nah), 2 fern
  const cardCache = {}, getCard = (i, lod) => cardCache[i + '_' + lod] || (cardCache[i + '_' + lod] = (STYLE[i] || {}).foto ? fotoCard(i, lod) : lod == 2 ? farCard(i) : cardGeo(i, lod));

  // ================= Racks =================
  const RACK = { frame: { w: 1.3, h: 1.25, d: .6, n: 6 }, shelf: { w: 1.7, h: 1.9, d: .6, n: 10 }, cabinet: { w: 1, h: 2.2, d: .9, n: 20 } };
  const SLOTS = { frame: [], shelf: [], cabinet: [] };
  for (let r = 2; r >= 0; r--) for (const s of [-1, 1]) SLOTS.frame.push([s * .305, .37 + r * .335, .13, -.26, .98]);
  for (let r = 4; r >= 0; r--) for (const s of [-1, 1]) SLOTS.shelf.push([s * .4, .27 + r * .355, .13, -.24, 1.17]);
  for (let r = 9; r >= 0; r--) for (const s of [-1, 1]) SLOTS.cabinet.push([s * .222, .215 + r * .198, .36, -.14, .7]);
  const LOOK = [['#d79a5b', '#8a5a34', '#ffb347'], ['#c4c9d1', '#e0564a', '#ffcf5a'], ['#e2572e', '#3a3f48', '#ffb52e'], ['#f3efe6', '#c98a4e', '#ffd27a'], ['#f2b62c', '#2c2f36', '#ff8a3a'], ['#d8c9a6', '#8a5c38', '#ffc05a'],
    ['#eef1f5', '#4a90e2', '#5ab4ff'], ['#31486b', '#f08a2c', '#ffa63a'], ['#e9edf0', '#4f8fae', '#9fd3ea'], ['#3a434b', '#6d9ab3', '#9fd3ea'], ['#2f343c', '#7f8b96', '#9fd3ea'], ['#e4e8eb', '#3f4a55', '#9fd3ea'], ['#343a42', '#5f9fc0', '#9fd3ea'], ['#d9dde1', '#6d9ab3', '#9fd3ea']];
  if (window.Ultra) [['#a9acb0', '#3b3e43'], ['#8f9297', '#33363b'], ['#2d3036', '#8b8f95'], ['#3a3d43', '#a27c52'], ['#4a4e52', '#25272b'], ['#2f3237', '#8a8d92'], ['#dfe2e5', '#2c2f34'], ['#2a2d32', '#50555c'], ['#d5dade', '#3a3f46'], ['#343a41', '#50575e'], ['#3a4047', '#6b7076'], ['#d8dadd', '#2c2f34'], ['#2f363d', '#5a6067'], ['#d8dadd', '#2c2f34']].forEach((q, i) => LOOK[i].splice(0, 2, ...q)); // Ultra: Racks in Alu und dunklem Stahl
  // Racks leuchten nicht selbst (Wunsch von Frank), RGB kommt nur von Karten mit rgb in E.CARDS
  function rackGeo(type, loc, per) {
    const [a, b, led] = LOOK[loc] || LOOK[0], R = RACK[type], { w, h, d } = R, B = new Builder(), sl = SLOTS[type];
    const topFan = (x, z, r, y) => { // liegender Lüfter: Blätter drehen in der xz-Ebene
      B.add(new T.CircleGeometry(r, 18), '#0c0e12', x, y, z, { rx: -PI / 2 }); B.add(new T.RingGeometry(r * .94, r * 1.08, 20), b, x, y + .003, z, { rx: -PI / 2 });
      const n = 7, pos = []; for (let i = 0; i < n; i++) { const P = (k, e) => { const q = -(i / n * 2 * PI + k * .5 + (e ? .55 : 0)), rr = r * (.2 + .7 * k); return [x + Math.cos(q) * rr, y + .008 + (e ? .001 : .012), z + Math.sin(q) * rr]; }; const p = P(0, 0), q = P(1, 0), s = P(1, 1), t = P(0, 1); pos.push(...p, ...q, ...s, ...p, ...s, ...t); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.computeVertexNormals(); B.add(g, '#8b95a5', 0, 0, 0, { fx: [x, z, 1, 1] });
      B.cyl(r * .22, r * .22, .02, a, x, y + .012, z, { seg: 10 });
    };
    if (type == 'cabinet') {
      const dk = mix(a, '#000', .72), in1 = '#15181e';
      for (const s of [-1, 1]) { B.box(.045, h - .06, d, a, s * (w / 2 - .0225), h / 2, 0); B.box(.05, h - .1, .03, b, s * (w / 2 - .025), h / 2, d / 2); }
      B.box(w, .06, d, a, 0, h - .03, 0); B.box(w, .1, d, dk, 0, .05, 0); B.box(w * .98, h - .1, .03, in1, 0, h / 2, -d / 2 + .02); B.box(w - .1, h - .1, .02, in1, 0, h / 2, .16);
      for (let r = 0; r < 11; r++) B.box(w - .09, .012, .16, '#59606c', 0, .108 + r * .198, .36); B.box(.016, h - .16, .1, '#2a2f38', 0, h / 2, .34);
      if (per <= 16) { // die beiden unteren Fächer: Notstrom statt leerer Böden
        for (const y of [.12, .318]) { B.box(w - .1, .184, .04, dk, 0, y + .092, .4); for (let i = 0; i < 6; i++) B.box(.05, .09, .012, '#0c0e13', -.33 + i * .075, y + .092, .422); B.box(.17, .07, .012, led, .26, y + .1, .422, { fx: LED }); B.box(.09, .02, .03, '#8d97a5', .26, y + .035, .43); }
      }
      topFan(-.23, -.05, .17, h + .004); topFan(.23, -.05, .17, h + .004); B.box(w * .9, .05, .1, b, 0, h + .02, -d / 2 + .08);
    } else {
      const sh = type == 'shelf', p = sh ? .05 : .042, rows = sh ? 5 : 3, step = sh ? .355 : .335, y0 = sh ? .1 : .205;
      for (const x of [-1, 1]) {
        for (const z of [-1, 1]) { B.box(p, h, p, a, x * (w / 2 - p / 2), h / 2, z * (d / 2 - p / 2)); B.box(p * 1.3, .03, p * 1.3, b, x * (w / 2 - p / 2), .015, z * (d / 2 - p / 2)); }
        B.box(p * .8, p, d, a, x * (w / 2 - p / 2), h - p / 2, 0); B.box(p * .8, p, d, a, x * (w / 2 - p / 2), y0 - .04, 0);
      }
      B.box(w, p, p, a, 0, h - p / 2, -d / 2 + p / 2); B.box(w - .06, p * .8, p * .8, a, 0, h - p / 2, d / 2 - p / 2);
      for (let r = 0; r < rows; r++) { const y = y0 + r * step; B.box(w - .05, .022, .05, b, 0, y, .17); B.box(w - .05, .022, .05, b, 0, y, .05); B.box(w - .05, .024, .024, a, 0, y + .2, -d / 2 + p / 2); }
      // Grundplatte mit Mainboard, Netzteil und bunten Riserkabeln
      B.box(w - .06, .025, d - .06, mix(b, '#000', .2), 0, .075, 0); const m = -d / 2 + .16;
      if (!sh) {
        B.box(.42, .012, .28, '#1f7a4a', -.18, .1, .1); B.box(.12, .06, .12, '#c8ced6', -.24, .13, .1); topFan(-.24, .1, .055, .165); for (let k = 0; k < 3; k++) B.box(.014, .05, .16, ['#ff5a5a', '#ffd23f', '#4ac3ff'][k], -.1 + k * .03, .13, .1);
        B.box(.03, .012, .02, led, 0, .11, .2, { fx: LED });
      }
      B.box(.26, .12, .2, '#23262d', w * .28, .148, sh ? -.12 : .06); topFan(w * .28, sh ? -.12 : .06, .075, .21);
      const cols = ['#ff6b5e', '#4ab8ff', '#ffd23f', '#6fe07a', '#ff8ad1'];
      for (let r = 0; r < rows; r++) for (const s of [-1, 1]) {
        const x = s * w * .24, y = y0 + r * step + .16, c = new T.QuadraticBezierCurve3(new T.Vector3(x, y, .02), new T.Vector3(x + s * .05, y + .06, m - .1), new T.Vector3(x * .6, Math.max(.12, y - .32), m - .02));
        B.add(new T.TubeGeometry(c, 6, .012, 4), cols[(r * 2 + (s > 0)) % 5]);
      }
    }
    return B.geo();
  }

  // ================= Figuren: Körper, Gang und Haltungen stehen in people.js, die Katze nutzt skinned() =================
  const figMat = new T.MeshLambertMaterial({ vertexColors: true }), PEOPLE = () => window.People;
  function skinned(geo, defs, mat) {
    const bones = defs.map(d => { const b = new T.Bone(); b.position.set(d[2], d[3], d[4]); return b; }); defs.forEach((d, i) => d[1] >= 0 && bones[d[1]].add(bones[i]));
    const m = new T.SkinnedMesh(geo, mat); m.add(bones[0]); m.updateMatrixWorld(true); m.bind(new T.Skeleton(bones)); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = false; return m;
  }
  const freeSkin = m => { m.parent && m.parent.remove(m); m.skeleton.dispose(); };

  // ================= Grafikstufen =================
  const PRESETS = { niedrig: { textures: 'klassisch', res: 1, shadows: 'aus', plants: 'wenig', fps: 30, weather: true, crowd: false, sway: false, particles: false }, mittel: { textures: 'einfach', res: 1.5, shadows: 'einfach', plants: 'mittel', fps: 60, weather: true, crowd: true, sway: false, particles: true }, hoch: { textures: 'leonardo', res: 2, shadows: 'schoen', plants: 'viel', fps: 60, weather: true, crowd: true, sway: false, particles: true } };
  const STEPS = [{ res: 2, shadows: 'schoen', plants: 'viel' }, { res: 1.6, shadows: 'schoen', plants: 'viel' }, { res: 1.6, shadows: 'einfach', plants: 'viel' }, { res: 1.3, shadows: 'einfach', plants: 'mittel' }, { res: 1, shadows: 'einfach', plants: 'mittel' }, { res: 1, shadows: 'einfach', plants: 'wenig' }, { res: .75, shadows: 'einfach', plants: 'wenig' }];
  let gfxWant = { preset: 'auto', textures: 'klassisch', ...PRESETS.hoch }, gfx = { ...gfxWant }, gfxSet = false, AU = { l: 0, t: 0, n: 0, bad: 0, good: 0, wait: 20, cap: 0, hist: [], calm: 4 };

  // ================= Zustand =================
  // Koordinaten: Der aktive Raum liegt immer im Ursprung der Szene (root). Die Karte (mapG) ist um -org verschoben, org = Kartenpunkt des Raums.
  // Kamerazustand cur steht in KARTENkoordinaten, daher springt beim Wechsel des aktiven Raums nichts.
  let cv, ren, scene, cam, hemi, sun, root, mapG, cb = {}, W = null, st = {}, ready = false, paused = false, raf = 0, last = 0, dpr = 1, frame = 0, now = 0;
  let fps = 60, calls = 0, tris = 0, cw = 1, ch = 1, shake = 0, zoomPulse = 0, flash = 0, fanSpeed = 0, heat = 0, pend = [], ambT = 0, open = 0, openT = 0, fxk = 1;
  const ART = () => window.MapArt || {}, BART = () => window.BuildArt || {}, org = { x: 0, z: 0 };
  const NS = E.SITES.length, FUS = E.PLANTS.findIndex(p => p.inf), FUSLOC = FUS < 0 ? -1 : E.PLANTS[FUS].loc; // Fusion steht im Raum, nicht auf der Karte
  const seesSite = i => !!((st.sites || [])[i] || st.reveal || (i ? (st.sites || [])[i - 1] : 1)), seesPlant = i => !!((st.plants || [])[i] || st.reveal || (st.sites || [])[E.PLANTS[i].loc] && !(E.PLANTS[i].forks > (st.forks || 0))), seesPlot = i => !!((st.plots || [])[i] || st.reveal || st.buildOpen); // was der Spieler schon kennen darf
  const SITES = (ART().SITES || [[0, 0], [22, -8], [-24, 10], [6, -32], [-32, -22], [36, 20], [46, -30], [-60, 30], [85.5, 22], [84, -50], [7, -71], [1, 107], [-62, -81], [24, -94]]).slice(0, NS);
  const PLANTS = ART().PLANTS || [[-46, -10], [-88, -30], [-84, 34], [0, 70], [70, 84]];
  const PLOTS = ART().PLOTS || [[-28, 52], [-10, 46], [22, 48], [44, 52], [-54, 58], [58, 4], [62, -12], [-60, 2]];
  const RIVAL = [ART().RIVAL || [-52, -25]], seesRival = () => !!(st.rival && st.rival.l || st.reveal); // Firmensitz des Rivalen
  const plantsOut = () => PLANTS.filter((p, i) => p && i != FUS && i < E.PLANTS.length), fusOf = i => i == FUSLOC && ((window.ROOMS || [])[i] || {}).fusion || null;
  const OVER = { 4: 1.4, 5: 0 }; // Räume, die nach vorn (+z) über ihre Grundfläche ragen
  const sizeOf = i => ((window.ROOMS || [])[i] || {}).size || [[9, 8], [10, 9], [12, 10], [13, 11], [15, 12], [17, 13], [19, 15], [24, 18], [24, 20], [26, 20], [36, 28]][i] || [12, 10];
  const wallOf = i => { const [w, d] = sizeOf(i); return clamp(((window.ROOMS || [])[i] || {}).wallH || clamp(Math.min(w, d) * .45, 2, 3.2), 2, 5); };
  const isOpen = () => open > .55 && W && W.ready;

  // ================= Kamera =================
  const FOV = 28, TANF = Math.tan(FOV * PI / 360), YAW = PI / 4, YR = 38 * PI / 180, PMIN = 30 * PI / 180, PMAX = 70 * PI / 180, EDGE = 112;
  const cur = { yaw: YAW, po: 0, d: 40, x: 0, z: 0 }, vel = { x: 0, z: 0 }, ins = { l: 0, r: 0, t: 0, b: 0 }, insW = { l: 0, r: 0, t: 0, b: 0 };
  let fly = null, zoomer = null, free = 0; // Kamerafahrt, laufender Zoom auf einen Punkt, Zeit ohne Bewegung
  const R = new T.Vector3(), UP = new T.Vector3(), DIR = new T.Vector3(), TG = new T.Vector3();
  const smooth = x => (x = clamp(x, 0, 1), x * x * (3 - 2 * x));
  const pitOf = v => clamp(PI / 4 + smooth((Math.log(v.d) - 3.9) / 2.1) * (ch > cw ? .33 : .2) + v.po, PMIN, PMAX); // weit draußen etwas steiler, wie auf einer Karte
  function axes(yaw, p) { R.set(Math.cos(yaw), 0, -Math.sin(yaw)); DIR.set(Math.sin(yaw) * Math.cos(p), Math.sin(p), Math.cos(yaw) * Math.cos(p)); UP.set(-Math.sin(yaw) * Math.sin(p), Math.cos(p), -Math.cos(yaw) * Math.sin(p)); }
  const effW = () => Math.max(80, cw - insW.l - insW.r), effH = () => Math.max(80, ch - insW.t - insW.b);
  // Bodenpunkt unter einem Bildpunkt, relativ zum Blickpunkt
  function rel(v, px, py) {
    const p = pitOf(v), k = TANF / (ch / 2), a = (px - cw / 2 - (ins.l - ins.r) / 2) * k, b = -(py - ch / 2 - (ins.t - ins.b) / 2) * k, sy = Math.sin(v.yaw), cy = Math.cos(v.yaw), sp = Math.sin(p), cp = Math.cos(p);
    const dx = -sy * cp + a * cy - b * sy * sp, dy = -sp + b * cp, dz = -cy * cp - a * sy - b * cy * sp, t = v.d * sp / Math.max(-dy, .2);
    return [sy * cp * v.d + dx * t, cy * cp * v.d + dz * t];
  }
  const ground = (px, py) => { const r = rel(cur, px, py); return [cur.x + r[0], cur.z + r[1]]; };
  // Kleinster Abstand, bei dem alle Punkte in den freien Bildteil passen
  function fitPts(pts, yaw, po, pad = 1) {
    const kv = TANF * effH() / ch * .94, kh = TANF * effW() / ch * .97, v = { d: 40, po }; let D = 40;
    for (let n = 0; n < 4; n++) {
      axes(yaw, pitOf(v)); const r = []; for (const [ax, k] of [[R, kh], [UP, kv]]) { let hi = -1e9, lo = 1e9; for (const p of pts) { const a = p.dot(ax), z = p.dot(DIR) * k; hi = Math.max(hi, a + z); lo = Math.min(lo, a - z); } r.push((hi - lo) / 2 / k, (hi + lo) / 2); }
      TG.copy(R).multiplyScalar(r[1]).addScaledVector(UP, r[3]); D = Math.max(r[0], r[2]) * pad; v.d = Math.max(4, D + TG.y / DIR.y);
    }
    return { x: TG.x - DIR.x * TG.y / DIR.y, z: TG.z - DIR.z * TG.y / DIR.y, d: v.d, yaw, po };
  }
  const boxPts = (w, d, top, b1 = 0) => { const a = w / 2 + .1, b = d / 2 + .1; return [[-a, 0, b + b1], [a, 0, b + b1], [a, 0, -b], [-a, 0, -b], [-a, top, -b], [a, top, -b], [-a, top, b]].map(p => new T.Vector3(...p)); };
  const fitCache = {}; let fitKey = '';
  function siteView(i) { // Rahmung eines Standorts bei Grunddrehung
    const k = [cw, ch, insW.l, insW.r, insW.t, insW.b].join(); if (k != fitKey) { for (const q in fitCache) delete fitCache[q]; fitKey = k; }
    if (!fitCache[i]) { const [w, d] = sizeOf(i), f = fitPts(boxPts(w, d, wallOf(i), OVER[i]), YAW, 0); f.x += SITES[i][0]; f.z += SITES[i][1]; fitCache[i] = f; } return fitCache[i];
  }
  // Startblick im Raum: deutlich näher als der ganze Raum, auf die Racks gerichtet. Der Rest ist durch Wischen erreichbar.
  function homeView(i) {
    const f = siteView(i), k = 'h' + i; if (fitCache[k]) return fitCache[k]; const rk = ((window.ROOMS || [])[i] || {}).racks || [], n = rk.length || 1, d = Math.max(9, f.d * (cw > ch ? .74 : i >= 9 ? .54 : .6)), o = 1 / Math.tan(pitOf({ d, po: 0 }));
    let x = 0, z = 0; for (const q of rk) { x += q.x / n; z += q.z / n; } x += SITES[i][0] - Math.sin(YAW) * o; z += SITES[i][1] - Math.cos(YAW) * o; const b = roomBounds(i, d); return fitCache[k] = { x: clamp(x, b[0], b[1]), z: clamp(z, b[2], b[3]), d, yaw: YAW, po: 0 };
  }
  // Erlaubte Blickmitten im Raum: je näher, desto weiter in die Ecken, immer mit etwas Rand dahinter
  function roomBounds(i, d) { const v = siteView(i), [w, e] = sizeOf(i), q = d / v.d, k = clamp(1.16 - .68 * q, .22, 1) / 2, c = clamp((q - .5) * 2, 0, 1), mx = SITES[i][0] + (v.x - SITES[i][0]) * c, mz = SITES[i][1] + (v.z - SITES[i][1]) * c; return [mx - w * k, mx + w * k, mz - e * k, mz + (e + (OVER[i] || 0)) * k, d * .1]; }
  const atHome = i => { const h = homeView(i); return Math.abs(cur.d / h.d - 1) < .05 && Math.hypot(cur.x - h.x, cur.z - h.z) < h.d * .05; };
  function spotView(x, z, r, h) { const f = fitPts([[-r, 0, -r], [r, 0, -r], [-r, 0, r], [r, 0, r], [0, h, 0]].map(p => new T.Vector3(...p)), YAW, 0, 1.35); f.x += x; f.z += z; return f; }
  function mapView() { const k = 'map'; siteView(0); if (!fitCache[k]) fitCache[k] = fitPts([...SITES, ...plantsOut(), ...PLOTS].flatMap(p => [[-7, 0, 0], [7, 0, 0], [0, 0, 7], [0, 13, -4]].map(q => new T.Vector3(p[0] + q[0], q[1], p[1] + q[2]))), YAW, 0, 1.03); return fitCache[k]; }
  const dMax = () => mapView().d * 1.01, dMin = () => { const i = locked(); return i >= 0 ? Math.min(siteView(i).d * .27, 10.5) : 15; };
  const locked = () => W && W.ready && open > .75 && cur.d < siteView(W.loc).d * 1.25 ? W.loc : -1;
  function bounds() { const i = locked(); if (i >= 0) return roomBounds(i, cur.d); const m = mapView(), q = clamp((cur.d - 80) / (m.d - 80), 0, 1) ** .8, h = EDGE + (9 - EDGE) * q; return [m.x * q - h, m.x * q + h, m.z * q - h, m.z * q + h, 5 + cur.d * .025]; } // je weiter draußen, desto weniger Spielraum: die Karte bleibt immer im Bild
  const rubber = (v, a, b, s) => v < a ? a - s * (1 - 1 / ((a - v) * .6 / s + 1)) : v > b ? b + s * (1 - 1 / ((v - b) * .6 / s + 1)) : v;
  function place(x, z, soft) { const b = bounds(); cur.x = soft ? rubber(x, b[0], b[1], b[4]) : x; cur.z = soft ? rubber(z, b[2], b[3], b[4]) : z; }
  // Fahrt nach van Wijk: weite Wege zoomen in der Mitte heraus
  function flyTo(v, o = {}) {
    stopMotion(); const kf = 2 * TANF * Math.min(1, effW() / ch), rho = 1.25, r2 = rho * rho, w0 = cur.d * kf, w1 = v.d * kf, dx = v.x - cur.x, dz = v.z - cur.z, D2 = dx * dx + dz * dz, D = Math.sqrt(D2); let S, f;
    if (D < .05) { S = Math.abs(Math.log(w1 / w0)) / rho; f = s => [s / (S || 1), w0 * Math.exp((w1 < w0 ? -1 : 1) * rho * s)]; }
    else { const b0 = (w1 * w1 - w0 * w0 + r2 * r2 * D2) / (2 * w0 * r2 * D), b1 = (w1 * w1 - w0 * w0 - r2 * r2 * D2) / (2 * w1 * r2 * D), r0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0), r1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1); S = (r1 - r0) / rho; f = s => [w0 / (r2 * D) * (Math.cosh(r0) * Math.tanh(rho * s + r0) - Math.sinh(r0)), w0 * Math.cosh(r0) / Math.cosh(rho * s + r0)]; }
    fly = { f, S, t: 0, T: still ? .01 : o.T || clamp(.45 + S * .42, .5, 1.9), a: { ...cur }, v, kf, site: o.site === undefined ? -1 : o.site, home: !!o.home };
    if (o.now) { Object.assign(cur, v); fly = null; }
  }
  const stopMotion = () => { fly = zoomer = null; vel.x = vel.z = 0; };
  function zoomAt(px, py, d) { const g = ground(px, py); zoomer = { px, py, g, d: clamp(d, dMin(), dMax()), v: zoomer ? zoomer.v : 0 }; vel.x = vel.z = 0; }
  function view(dt) {
    for (const k in ins) ins[k] += (insW[k] - ins[k]) * damp(10, dt);
    free += dt;
    if (fly) {
      const F = fly; F.t += dt; const q = clamp(F.t / F.T, 0, 1), e = q < .5 ? 2 * q * q : 1 - (2 - 2 * q) ** 2 / 2, [u, w] = q < 1 ? F.f(e * F.S) : [1, F.v.d * F.kf], g = smooth(q);
      cur.x = F.a.x + (F.v.x - F.a.x) * u; cur.z = F.a.z + (F.v.z - F.a.z) * u; cur.d = w / F.kf; cur.yaw = F.a.yaw + (F.v.yaw - F.a.yaw) * g; cur.po = F.a.po + (F.v.po - F.a.po) * g; if (q >= 1) { Object.assign(cur, F.v); fly = null; }
    } else if (!gest) {
      if (zoomer) { const Z = zoomer, l = Math.log(Z.d / cur.d); Z.v += (l * 9 - Z.v) * damp(26, dt); if (Math.abs(l) < .003 && Math.abs(Z.v) < .03) zoomer = null; cur.d *= Math.exp(Z.v * dt); const r = rel(cur, Z.px, Z.py); place(Z.g[0] - r[0], Z.g[1] - r[1]); }
      else { const a = dMin(), b = dMax(); if (cur.d < a || cur.d > b) cur.d *= Math.exp(Math.log(clamp(cur.d, a, b) / cur.d) * damp(9, dt)); }
      if (vel.x || vel.z) { cur.x += vel.x * dt; cur.z += vel.z * dt; const f = Math.exp(-3.6 * dt); vel.x *= f; vel.z *= f; if (Math.hypot(vel.x, vel.z) < cur.d * .004) vel.x = vel.z = 0; else free = 0; }
      const b = bounds(), k = damp(zoomer ? 5 : 9, dt), tx = clamp(cur.x, b[0], b[1]), tz = clamp(cur.z, b[2], b[3]); if (tx != cur.x) { cur.x += (tx - cur.x) * k; vel.x *= Math.exp(-14 * dt); } if (tz != cur.z) { cur.z += (tz - cur.z) * k; vel.z *= Math.exp(-14 * dt); }
    }
    look(dt);
  }
  function look(dt) {
    axes(cur.yaw, pitOf(cur)); let z = 1; TG.set(cur.x - org.x, 0, cur.z - org.z);
    zoomPulse = Math.max(0, zoomPulse - dt / 1.3); if (zoomPulse && !still && isOpen() && atHome(W.loc)) { const e = Math.sin(zoomPulse * PI); z = 1 - .28 * e * e; TG.lerp(V1.set(W.mid.x, 0, W.mid.z), .4 * e * e); }
    cam.position.copy(TG).addScaledVector(DIR, cur.d * z);
    if (shake > .001) { const s = shake * cur.d * .004; cam.position.x += rnd(-s, s); cam.position.y += rnd(-s, s); shake *= Math.exp(-9 * dt); }
    cam.up.set(0, 1, 0); cam.lookAt(TG); if (shake > .001) cam.rotateZ(rnd(-.002, .002) * shake);
    const n = Math.max(.4, cur.d * .2), f = cur.d * 1.7 + 260, ox = -(ins.l - ins.r) / 2, oy = -(ins.t - ins.b) / 2, k = [n.toFixed(2), ox.toFixed(1), oy.toFixed(1), cw, ch].join(); if (k != cam.userData.k) { cam.userData.k = k; cam.near = n; cam.far = f; cam.aspect = cw / ch; if (Math.abs(ox) + Math.abs(oy) > .1) cam.setViewOffset(cw, ch, ox, oy, cw, ch); else cam.clearViewOffset(); cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
  }
  function resize(force) {
    const r = cv.getBoundingClientRect(), w = Math.max(1, Math.round(cv.clientWidth || r.width)), h = Math.max(1, Math.round(cv.clientHeight || r.height)); if (!force && w == cw && h == ch) return;
    const was = cw > 1 && !fly ? isOpen() ? siteView(W.loc).d : mapView().d : 0; cw = w; ch = h; ren.setPixelRatio(dpr); ren.setSize(w, h, false);
    if (was) cur.d *= (isOpen() ? siteView(W.loc).d : mapView().d) / was; // Drehen des Handys: gleicher Bildausschnitt
  }

  // ================= Eingabe =================
  // Ein Finger hält den Bodenpunkt unter sich fest, zwei Finger halten den Punkt zwischen sich fest. Alles wird direkt gerechnet, ohne Nachziehen.
  const ptr = new Map(); let gest = null, tapped = { t: 0, x: 0, y: 0, any: 0 };
  function input() {
    cv.style.touchAction = 'none'; cv.style.userSelect = cv.style.webkitUserSelect = 'none'; cv.style.webkitTapHighlightColor = 'transparent';
    const kill = e => e.preventDefault(); cv.addEventListener('contextmenu', kill); for (const n of ['gesturestart', 'gesturechange']) cv.addEventListener(n, kill, { passive: false });
    cv.addEventListener('touchstart', kill, { passive: false }); cv.addEventListener('touchmove', kill, { passive: false }); // verhindert Doppeltipp-Zoom, Lupe und Zurückwischen auf iOS
    let rc = null; const loc = e => { rc = rc || cv.getBoundingClientRect(); return [e.clientX - rc.left, e.clientY - rc.top]; };
    const two = () => { const [a, b] = [...ptr.values()]; return { d: Math.max(12, Math.hypot(a.x - b.x, a.y - b.y)), a: Math.atan2(b.y - a.y, b.x - a.x), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
    const grab = () => { // Geste (neu) beginnen: Bodenpunkt merken
      const l = [...ptr.values()]; if (!l.length || !l.some(p => p.moved)) { gest = null; return; } fly = zoomer = null; vel.x = vel.z = 0;
      if (l.length > 1) { for (const p of l) p.moved = true; const m = two(); gest = { n: 2, g: ground(m.x, m.y), m, d: cur.d, yaw: cur.yaw, tw: 0 }; } else { const p = l[0], f = p.fresh; p.fresh = 0; gest = { n: 1, rot: p.rot, g: ground(f ? p.sx : p.x, f ? p.sy : p.y), s: [], x: p.x, y: p.y }; } // der Punkt unter dem Finger bleibt vom ersten Bildpunkt an unter dem Finger
    };
    const move = () => {
      free = 0; if (!gest || gest.n != Math.min(2, ptr.size)) grab(); if (!gest) return; const G = gest;
      if (G.n == 2) {
        const m = two(), a = dMin(), b = dMax(); let d = G.d * G.m.d / m.d; d = d < a ? a * (d / a) ** .25 : d > b ? b * (d / b) ** .25 : d; cur.d = d;
        let t = m.a - G.m.a; t = Math.atan2(Math.sin(t), Math.cos(t)); if (!G.on && Math.abs(t) > .24) { G.on = 1; G.tw = t; } if (G.on) cur.yaw = rubber(G.yaw + t - G.tw, YAW - YR, YAW + YR, .12); // Drehen erst nach deutlicher Drehbewegung
        const r = rel(cur, m.x, m.y); place(G.g[0] - r[0], G.g[1] - r[1], true); G.last = m;
      } else {
        const p = ptr.values().next().value;
        if (G.rot) { const c = ground(cw / 2, ch / 2); cur.yaw = clamp(cur.yaw - (p.x - G.x) * .005, YAW - YR, YAW + YR); cur.po = clamp(cur.po + (p.y - G.y) * .004, -.26, .36); G.x = p.x; G.y = p.y; const r = rel(cur, cw / 2, ch / 2); place(c[0] - r[0], c[1] - r[1], true); return; }
        const r = rel(cur, p.x, p.y); place(G.g[0] - r[0], G.g[1] - r[1], true); const t = performance.now(); G.s.push([t, cur.x, cur.z]); while (G.s.length > 2 && t - G.s[0][0] > 90) G.s.shift();
      }
    };
    cv.addEventListener('pointerdown', e => {
      if (e.pointerType == 'mouse' && e.button == 1) e.preventDefault(); rc = cv.getBoundingClientRect();
      try { cv.setPointerCapture(e.pointerId); } catch (_) { }
      const [x, y] = loc(e), fast = Math.hypot(vel.x, vel.z) > cur.d * .12; ptr.set(e.pointerId, { x, y, sx: x, sy: y, t: performance.now(), moved: false, rot: e.button == 2 || e.shiftKey, btn: e.button, stop: fast });
      vel.x = vel.z = 0; if (fly && fly.site < 0) fly = null; if (gest) grab(); // Finger auflegen hält die Karte an
    });
    cv.addEventListener('pointermove', e => {
      const p = ptr.get(e.pointerId); if (!p) return;[p.x, p.y] = loc(e); if (!p.moved && Math.hypot(p.x - p.sx, p.y - p.sy) >= (e.pointerType == 'mouse' ? 5 : 8)) { p.moved = p.fresh = true; gest = null; if (ptr.size == 1 && performance.now() - p.t > 420) p.rot = true; } if (p.moved) safe('ziehen', move);
    });
    const up = (e, cancel) => {
      const p = ptr.get(e.pointerId); if (!p) return; ptr.delete(e.pointerId); const G = gest, t = performance.now();
      if (G) {
        if (ptr.size) grab(); else {
          gest = null; free = 0;
          if (G.n == 1 && !G.rot && G.s.length > 1 && !cancel) { const a = G.s[0], b = G.s[G.s.length - 1], q = (b[0] - a[0]) / 1000; if (t - b[0] < 60 && q > .008) { vel.x = (b[1] - a[1]) / q; vel.z = (b[2] - a[2]) / q; const s = Math.hypot(vel.x, vel.z), m = cur.d * 2.6; if (s > m) { vel.x *= m / s; vel.z *= m / s; } if (s < cur.d * .06) vel.x = vel.z = 0; } }
          if (G.n == 2 && G.last) { const a = dMin(), b = dMax(); if (cur.d < a || cur.d > b) zoomAt(G.last.x, G.last.y, cur.d); }
        }
      }
      if (cancel || p.moved || p.btn || p.stop || t - p.t >= 350) return; safe('tippen', () => hit(p.sx, p.sy, e.clientX, e.clientY));
    };
    cv.addEventListener('pointerup', e => up(e)); cv.addEventListener('pointercancel', e => up(e, true)); cv.addEventListener('lostpointercapture', e => up(e, true));
    window.addEventListener('blur', () => { ptr.clear(); gest = null; });
    cv.addEventListener('wheel', e => {
      e.preventDefault(); if (gest) return; rc = cv.getBoundingClientRect(); const [x, y] = loc(e), d = e.deltaMode ? e.deltaY * 16 : e.deltaY, was = zoomer ? zoomer.d : cur.d; fly = null; free = 0;
      zoomAt(x, y, was * Math.exp(clamp(d, -240, 240) * (e.ctrlKey ? .008 : .0016)));
    }, { passive: false });
  }
  const scr = v => { const r = cv.getBoundingClientRect(); V3.copy(v).project(cam); return [r.left + (V3.x + 1) / 2 * r.width, r.top + (1 - V3.y) / 2 * r.height]; };
  const ray = new T.Raycaster(), BX = new T.Box3(), HP = new T.Vector3();
  function aim(x, y) { const r = cv.getBoundingClientRect(); ray.setFromCamera({ x: (x - r.left) / r.width * 2 - 1, y: 1 - (y - r.top) / r.height * 2 }, cam); return ray.ray; }
  function rackAt(x, y) { // getroffenes Rack oder null
    const r = aim(x, y); let best = null, bd = 1e9;
    for (const k of W.racks) { const s = Math.abs(Math.sin(k.ry)) > .5, a = (s ? W.R.d : W.R.w) / 2 + .05, b = (s ? W.R.w : W.R.d) / 2 + .05; BX.min.set(k.x - a, 0, k.z - b); BX.max.set(k.x + a, W.R.h + .1, k.z + b); if (r.intersectBox(BX, HP)) { const d = HP.distanceTo(r.origin); if (d < bd) { bd = d; best = k; } } }
    return best;
  }
  function roomHit(x, y) {
    if (W.cat) { const c = W.cat, p = scr(V1.set(c.x, c.y + .14, c.z)), q = scr(V2.set(c.x, c.y + .14, c.z).addScaledVector(R, .32)); if (Math.hypot(p[0] - x, p[1] - y) < Math.max(20, Math.hypot(q[0] - p[0], q[1] - p[1]))) { catWake(); return cb.onCat && cb.onCat(x, y); } }
    if (diebHit(x, y)) return;
    if (W.fault) { const k = rackAt(x, y), p = scr(V1.set(W.fault.x, W.R.h + .62, W.fault.z)); if (k == W.fault || Math.hypot(p[0] - x, p[1] - y) < 42) return cb.onFault && cb.onFault(x, y); }
    cb.onTap && cb.onTap(x, y);
  }
  function fusHit(r, x, y) { // Fusionskraftwerk oder seine freie Fläche, sofern kein Schrank davor steht
    const f = W.fus, on = fusLvl(); BX.min.set(f.x - 3.3, 0, f.z - 3.3); BX.max.set(f.x + 3.3, on ? 3.6 : .1, f.z + 3.3); if (!r.intersectBox(BX, HP)) return false; const e = HP.distanceTo(r.origin), k = rackAt(x, y); return !k || e < Math.hypot(k.x - r.origin.x, W.R.h / 2 - r.origin.y, k.z - r.origin.z);
  }
  function hit(px, py, x, y) { // px,py im Bild; x,y im Fenster
    if (!ready) return; const t = performance.now(), quick = t - tapped.any < 700, inside = isOpen(), r = aim(x, y); tapped.any = t;
    if (hookHit(px, py, r, quick, inside)) return; // Paketbote und antippbare Punkte
    if (inside && W.fus && !quick && !W.fault && fusHit(r, x, y)) { tapped.any = 0; return cb.onPlant && cb.onPlant(FUS); }
    if (inside && cur.d < siteView(W.loc).d * 1.05) return roomHit(x, y); // im Raum führt kein Fehltipp hinaus
    if (inside) { const [w, d] = W.size; BX.min.set(-w / 2 - .4, -.1, -d / 2 - .4); BX.max.set(w / 2 + .4, 2.4, d / 2 + .4 + (OVER[W.loc] || 0)); if (quick || r.intersectBox(BX, HP)) return roomHit(x, y); }
    let best = null, bd = 1e9; const call = k => { bump(k); const f = { s: 'onSite', p: 'onPlant', b: 'onPlot', r: 'onRival' }[k[0]]; cb[f] && cb[f](+k.slice(1)); };
    for (const s of signs) if (s.a > .5 && s.box && px > s.box[0] - 4 && px < s.box[2] + 4 && py > s.box[1] - 4 && py < s.box[3] + 4 && s.pr < bd) { bd = s.pr; best = s.key; } if (best) return call(best);
    for (const k in items) { const o = items[k]; if (inside && k == 's' + W.loc || o.cover) continue; const m = Math.max(0, cur.d * .012 - 1); BX.min.set(o.x - o.w - m - org.x, -.2, o.z - o.d - m - org.z); BX.max.set(o.x + o.w + m - org.x, o.h, o.z + o.d + m - org.z); if (r.intersectBox(BX, HP)) { const d = HP.distanceTo(r.origin); if (d < bd) { bd = d; best = k; } } }
    if (best) return call(best); if (inside) return roomHit(x, y);
    if (t - tapped.t < 330 && Math.hypot(tapped.x - px, tapped.y - py) < 44) { tapped.t = 0; free = 0; return zoomAt(px, py, cur.d * .45); } tapped.t = t; tapped.x = px; tapped.y = py;
  }

  // ================= Effekte =================
  const NP = 360, NK = 170; let pts, conf, warn, spill;
  const P = { i: 0, a: [] }, KF = { i: 0, a: [] };
  const SOFT = 0, STAR = 1, HEART = 2, ZZZ = 3, ARROW = 4, RING = 5, WAVE = 6, PUFF = 7;
  function atlas() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = g.strokeStyle = '#fff';
    const cell = (i, f) => { g.save(); g.translate((i % 4) * 64 + 32, (i >> 2) * 64 + 32); f(); g.restore(); };
    cell(0, () => { const r = g.createRadialGradient(0, 0, 0, 0, 0, 30); r.addColorStop(0, '#fff'); r.addColorStop(.3, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(-32, -32, 64, 64); });
    cell(1, () => { g.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 7 : 29, a = i * PI / 4; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); });
    cell(2, () => { g.beginPath(); g.moveTo(0, 24); g.bezierCurveTo(-42, -6, -20, -34, 0, -12); g.bezierCurveTo(20, -34, 42, -6, 0, 24); g.fill(); });
    cell(3, () => { g.font = '900 50px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Z', 0, 3); });
    cell(4, () => { g.beginPath(); for (const p of [[0, -26], [22, -2], [9, -2], [9, 24], [-9, 24], [-9, -2], [-22, -2]]) g.lineTo(...p); g.fill(); });
    cell(5, () => { g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 26, 0, 7); g.stroke(); });
    cell(6, () => { g.lineWidth = 5; g.lineCap = 'round'; for (const x of [-14, 0, 14]) { g.beginPath(); for (let y = -24; y <= 24; y += 2) g.lineTo(x + Math.sin(y * .2) * 4, y); g.stroke(); } });
    cell(7, () => { for (const [x, y, r] of [[-9, 5, 14], [9, 6, 13], [0, -6, 15]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } });
    return new T.CanvasTexture(c);
  }
  function buildFx() {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(NP * 3), 3)); g.setAttribute('col', new T.BufferAttribute(new Float32Array(NP * 4), 4)); g.setAttribute('inf', new T.BufferAttribute(new Float32Array(NP * 3), 3));
    pts = new T.Points(g, new T.ShaderMaterial({
      uniforms: { m: { value: atlas() }, h: { value: 600 } }, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendEquation: T.AddEquation,
      vertexShader: 'attribute vec4 col; attribute vec3 inf; varying vec4 c; varying vec2 k; uniform float h; void main(){ c=col; k=inf.yz; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=min(inf.x*h/-p.z,240.); }',
      fragmentShader: 'uniform sampler2D m; varying vec4 c; varying vec2 k; void main(){ vec2 u=(vec2(mod(k.x+.01,4.),floor((k.x+.01)/4.))); u=(floor(u)+clamp(gl_PointCoord,.02,.98))/vec2(4.,2.); float a=texture2D(m,vec2(u.x,1.-u.y)).a*c.a; gl_FragColor=vec4(c.rgb*a,a*k.y); }',
    })); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts); for (let i = 0; i < NP; i++) P.a.push({ l: 0 });
    // Lichtring für seltene Blöcke, liegt flach am Boden
    const hc = K.soft(128, [[0, 255, 255, 255, 0], [.62, 255, 255, 255, 26], [.86, 255, 255, 255, 255], [1, 255, 255, 255, 0]]);
    const pg = new T.PlaneGeometry(2, 2); pg.rotateX(-PI / 2); for (let i = 0; i < 3; i++) { const m = new T.Mesh(pg, new T.MeshBasicMaterial({ map: i ? HALO[0].m.material.map : hc, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, side: T.DoubleSide })); m.visible = false; m.renderOrder = 4; m.frustumCulled = false; scene.add(m); HALO.push({ m, t: 1, T: 1, r: 1 }); }
    conf = new T.InstancedMesh(new T.PlaneGeometry(1, .6), new T.MeshBasicMaterial({ side: T.DoubleSide }), NK); conf.frustumCulled = false; conf.count = 0; const q = ['#ff4d6d', '#ffd23f', '#3ddc97', '#4ab8ff', '#b46bff', '#ff8c42'].map(c => new T.Color(c)); for (let i = 0; i < NK; i++) { KF.a.push({ l: 0 }); conf.setColorAt(i, q[i % 6]); } scene.add(conf);
    // Warnschild
    const w = document.createElement('canvas'); w.width = w.height = 128; const x = w.getContext('2d'); x.lineJoin = 'round'; x.beginPath(); x.moveTo(64, 16); x.lineTo(116, 108); x.lineTo(12, 108); x.closePath(); x.lineWidth = 20; x.strokeStyle = '#fff'; x.stroke(); x.lineWidth = 10; x.strokeStyle = x.fillStyle = '#ff3b30'; x.stroke(); x.fill(); x.fillStyle = '#fff'; x.fillRect(57, 44, 14, 34); x.beginPath(); x.arc(64, 93, 8, 0, 7); x.fill();
    warn = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(w), depthTest: false, transparent: true })); warn.renderOrder = 9; warn.visible = false; scene.add(warn);
    spill = new T.MeshBasicMaterial({ map: K.soft(64, Array.from({ length: 9 }, (_, i) => [i / 8, 255, 255, 255, 255 * (1 - i / 8) ** 2])), transparent: true, depthWrite: false, blending: T.AdditiveBlending });
  }
  const PC = new T.Color(), big = () => clamp(cur.d / 13, 1, 2.4) * fxk; // in großen Hallen werden Effekte größer, damit man sie sieht
  // solid 0 = additiv leuchtend, 1 = deckend
  function part(x, y, z, o) { if (!gfx.particles && Math.random() < .6) return; const p = P.a[P.i = (P.i + 1) % NP]; p.x = x; p.y = y; p.z = z; p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0; p.g = o.g || 0; p.l = p.L = o.l || 1; p.s = o.s || .2; p.gr = o.gr || 0; p.k = o.k || 0; p.d = o.solid || 0; p.o = o.a === undefined ? 1 : o.a; PC.set(o.c || '#fff'); p.r = PC.r; p.gg = PC.g; p.b = PC.b; }
  const HALO = []; let haloI = 0;
  function halo(x, y, z, r, c, l = 1) { const h = HALO[haloI = (haloI + 1) % HALO.length]; h.m.position.set(x, y, z); h.m.material.color.set(c); h.r = r; h.t = 0; h.T = l; h.a = isOpen() ? .42 : .7; }
  // LED-Welle: läuft vom Rack aus durch alle Karten und Schränke
  const wave = (x, z, c, s = 1) => { WV.x = x; WV.z = z; WV.r = 0; WV.s = s; PC.set(c); U.uWaveC.value.set(PC.r, PC.g, PC.b); };
  const WV = { x: 0, z: 0, r: 0, s: 0 };
  const OB = new T.Object3D(), ZERO = new T.Matrix4().makeScale(0, 0, 0);
  function fxTick(dt) {
    const A = pts.geometry.attributes, a = A.position.array, c = A.col.array, n = A.inf.array;
    P.a.forEach((p, i) => {
      if (p.l <= 0) { if (n[i * 3]) n[i * 3] = c[i * 4 + 3] = 0; return; } p.l -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const f = clamp(p.l / p.L, 0, 1);
      a[i * 3] = p.x; a[i * 3 + 1] = p.y; a[i * 3 + 2] = p.z; c[i * 4] = p.r; c[i * 4 + 1] = p.gg; c[i * 4 + 2] = p.b; c[i * 4 + 3] = p.o * Math.min(1, f * 2) * Math.min(1, (1 - f) * 8 + .3); n[i * 3] = Math.max(0, p.s * (1 + p.gr * (1 - f))); n[i * 3 + 1] = p.k; n[i * 3 + 2] = p.d;
    }); A.position.needsUpdate = A.col.needsUpdate = A.inf.needsUpdate = true; pts.material.uniforms.h.value = ch * dpr / (2 * Math.tan(FOV * PI / 360));
    for (const h of HALO) { if (h.t >= 1) { h.m.visible = false; continue; } h.t = Math.min(1, h.t + dt / h.T); const e = 1 - (1 - h.t) ** 2.4; h.m.visible = true; h.m.scale.setScalar(Math.max(.01, h.r * (.15 + .85 * e))); h.m.material.opacity = (1 - h.t) ** 1.3 * h.a; }
    if (WV.s > .01) { WV.r += dt * (7 + WV.r * .9); WV.s *= Math.exp(-1.5 * dt); } else WV.s = 0; U.uWave.value.set(WV.x, WV.z, WV.r, WV.s);
    let q = false; KF.a.forEach((p, i) => {
      if (p.l <= 0) return conf.setMatrixAt(i, ZERO); q = true; p.l -= dt; p.vy = Math.max(p.vy - 7 * dt, -1.5); p.vx *= 1 - 1.4 * dt; p.vz *= 1 - 1.4 * dt; p.x += (p.vx + Math.sin(p.l * 4 + i) * .35) * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < .03) { p.y = .03; p.vy = p.vx = p.vz = 0; }
      OB.position.set(p.x, p.y, p.z); OB.rotation.set(p.y < .04 ? PI / 2 : p.l * 7 + i, p.l * 5 + i * 2, 0); OB.scale.setScalar(p.s * Math.min(1, p.l * 2)); OB.updateMatrix(); conf.setMatrixAt(i, OB.matrix);
    }); conf.count = q ? NK : 0; conf.visible = q; if (q) conf.instanceMatrix.needsUpdate = true;
  }

  // ================= Karte: Gelände, Hüllen, Kraftwerke, Bauplätze =================
  const MAPL = { bg: new T.Color('#8fd0e6'), sky: new T.Color('#ffffff'), gr: new T.Color('#b9a184'), hemi: .63, sun: new T.Color('#fff2d6'), int: .56, night: 0 }, SUN0 = new T.Vector3(.5, .74, .44).normalize(), SUNM = SUN0.clone(), SUND = SUN0.clone(); // SUN0 im Raum, SUNM auf der Karte
  const items = {}, builds = []; let land = null, pools = {}, dirtyPool = {}, sunKey = '', lamps = [];
  const fallback = (w, h, d, c) => { const g = K.bake(K.group(K.box(w, h, d, c), K.box(w + .5, .3, d + .5, '#5a3a4a', 0, h, 0))); return { group: g, h: h + .3, tick() { } }; };
  // Feste Teile vieler Bauten liegen gemeinsam in wenigen Meshes. Ein Bau kann daraus ausgeblendet werden (cut) und wird dann einzeln gezeichnet.
  const kind = m => !m || !m.vertexColors || m.map || Array.isArray(m) ? null : m.isMeshBasicMaterial ? 'glow' : (m.userData.o === undefined ? m.opacity : m.userData.o) < .95 ? 'glass' : m.flatShading ? 'flat' : 'lit';
  function statics(g) { const r = []; (function walk(o) { if (o.userData.live) return; if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o.geometry.attributes.color && kind(o.material)) r.push(o); o.children.forEach(walk); })(g); return r; }
  const PALE = new T.Color('#c9ccd6');
  function buildPool(name) {
    const P = pools[name] = pools[name] || { m: {}, key: '' }, by = {}, inv = new T.Matrix4(); mapG.updateMatrixWorld(true); inv.copy(mapG.matrixWorld).invert();
    for (const k in items) { const o = items[k]; if (o.pool != name) continue; o.g.scale.set(1, 1, 1); o.g.updateMatrixWorld(true); if (!o.st) o.st = statics(o.g); const pale = name == 's' && !o.cover && !(st.sites || [])[o.i] ? .5 : 0; for (const m of o.st) { m.updateWorldMatrix(true, false); const q = kind(m.material); (by[q] = by[q] || []).push([k, m, pale]); } }
    for (const q in P.m) { mapG.remove(P.m[q]); P.m[q].geometry.dispose(); } P.m = {}; P.key = '';
    for (const q in by) {
      const L = by[q].map(([k, m, p]) => ({ k, p, w: new T.Matrix4().multiplyMatrices(inv, m.matrixWorld), g: m.geometry.index ? m.geometry.toNonIndexed() : m.geometry })), n = L.reduce((a, l) => a + l.g.attributes.position.count, 0), G = new T.BufferGeometry(), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), runs = [], nm = new T.Matrix3(); let i = 0;
      for (const l of L) {
        const A = l.g.attributes, c = A.position.count, s = i; nm.getNormalMatrix(l.w);
        for (let j = 0; j < c; j++, i++) { V1.fromBufferAttribute(A.position, j).applyMatrix4(l.w).toArray(pos, i * 3); V1.fromBufferAttribute(A.normal, j).applyMatrix3(nm).normalize().toArray(nor, i * 3); let r = A.color.getX(j), g = A.color.getY(j), b = A.color.getZ(j); if (l.p) { const y = r * .3 + g * .6 + b * .1; r += ((y + PALE.r) / 2 - r) * l.p * 1.5; g += ((y + PALE.g) / 2 - g) * l.p * 1.5; b += ((y + PALE.b) / 2 - b) * l.p * 1.5; } col[i * 3] = r; col[i * 3 + 1] = g; col[i * 3 + 2] = b; }
        const t = runs[runs.length - 1]; if (t && t.k == l.k) t.n += c; else runs.push({ k: l.k, s, n: c });
      }
      G.setAttribute('position', new T.BufferAttribute(pos, 3)); G.setAttribute('normal', new T.BufferAttribute(nor, 3)); G.setAttribute('color', new T.BufferAttribute(col, 3));
      const m = P.m[q] = new T.Mesh(G, [K[q]]); m.frustumCulled = false; m.castShadow = q != 'glow' && q != 'glass'; m.receiveShadow = q != 'glow'; m.userData.runs = runs; mapG.add(m);
    }
    dirtyPool[name] = false; shadeDirty = true;
  }
  const FR = new T.Frustum(), SPH = new T.Sphere();
  function cull() { // je Bau: sichtbar im Bild? einzeln gezeichnet?
    FR.setFromProjectionMatrix(RM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const on = {};
    for (const k in items) { const o = items[k]; SPH.center.set(o.x - org.x, o.h / 2, o.z - org.z); SPH.radius = Math.hypot(o.w, o.d, o.h / 2) + 4; o.see = FR.intersectsSphere(SPH); on[k] = o.see && !o.cut; o.g.visible = o.see && !o.hide; }
    for (const p in pools) { const P = pools[p], key = Object.keys(on).filter(k => on[k] && items[k].pool == p).join(); if (key == P.key) continue; P.key = key; for (const q in P.m) { const G = P.m[q].geometry; G.clearGroups(); let c = null, any = false; for (const r of P.m[q].userData.runs) { if (!on[r.k]) { c = null; continue; } any = true; if (c && c.start + c.count == r.s) c.count += r.n; else { G.addGroup(r.s, r.n, 0); c = G.groups[G.groups.length - 1]; } } P.m[q].visible = any; } }
  }
  function setCut(o, on) { if (window.Ultra) on = true; /* Ultra: jedes Haus behält seine eigenen Oberflächen */ if (!!o.cut == on) return; o.cut = on; if (!o.st) o.st = statics(o.g); for (const m of o.st) m.layers.set(on ? 0 : 31); shadeDirty = true; } // Ebene 31 zeichnet niemand
  function item(key, pool, i, x, z, w, d, art, ry = 0) {
    const old = items[key]; if (old) { mapG.remove(old.g); trash(old.g); } const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; g.add(art.group); mapG.add(g);
    const o = items[key] = { key, pool, i, x, z, w, d, g, h: art.h || 3, tick: art.tick, label: art.label, mats: art.group.userData.mats, cut: true }; for (const m of o.mats || []) { m.userData.o = m.opacity; m.transparent = true; } g.traverse(m => { if (m.isLight) m.visible = false; }); setCut(o, false); dirtyPool[pool] = true; return o;
  }
  const art = (name, args, w, h, d, c) => { let r = null; const f = BART()[name]; if (f) try { r = f(...args); if (!r || !r.group) r = null; } catch (e) { console.error('BuildArt.' + name, e); } return r || fallback(w, h, d, c); };
  function buildMap() {
    try { land = ART().build && ART().build(); if (land && !land.group) land = null; } catch (e) { console.error('MapArt.build', e); land = null; }
    if (!land) { const g = new T.Group(); g.add(K.box(240, 1, 240, '#7cc653', 0, -1.05, 0), K.box(242, .04, 14, '#3fb4e0', 0, -.06, 70, { ry: .035 })); land = { group: K.bake(g), tick() { }, blocked: [] }; }
    if (land.bg) MAPL.bg.set(land.bg); mapG.add(land.group);
    if (Array.isArray(land.walks) && land.walks.length && PEOPLE()) crowdG = safe('passanten', () => PEOPLE().crowd({ n: 8, paths: land.walks, parent: mapG })) || null;
  }
  function shellOf(i) { let s = null; const [w, d] = sizeOf(i); try { s = ART().shell && ART().shell(i); if (!s || !s.group) s = null; } catch (e) { console.error('MapArt.shell ' + i, e); } if (!s) { s = fallback(w + .6, 4 + i * .4, d + .6, ['#e08a5a', '#6fae8a', '#e8b04a', '#c96a7a'][i % 4]); const M = new Map(); s.group.traverse(o => { if (o.isMesh) { if (!M.has(o.material)) M.set(o.material, o.material.clone()); o.material = M.get(o.material); } }); s.group.userData.mats = [...M.values()]; } return s; }
  function coverOf(k, i, w, d) { // gewöhnliche Landschaft, solange niemand wissen soll, was hier einmal steht
    let c = null; try { c = ART().cover && ART().cover(k, i); if (!c || !c.group) c = null; } catch (e) { console.error('MapArt.cover', e); } if (c) return c;
    let sd = i * 97 + k.length * 31 + 5; const q = () => (sd = (sd * 16807 + 7) % 2147483647) / 2147483647, g = new T.Group(), bare = k == 'site' && i == 13; g.add(K.box(w * 2 + 1, .08, d * 2 + 1, bare ? '#a9a49c' : '#7cc653', 0, -.06, 0)); // Ersatz, falls die Karte noch keine Abdeckung liefert
    for (let n = 0; n < w * d / 9; n++) { const x = (q() * 2 - 1) * (w - .8), z = (q() * 2 - 1) * (d - .8), h = .8 + q() * 1.1; if (bare) g.add(K.ball(.8 + q() * 1.6, '#97928b', x, -.5, z, { mat: 'flat' })); else { g.add(K.cyl(.09, .13, h, '#7a5334', x, 0, z, { seg: 5 }), K.ball(.6 + q() * .5, ['#4f9a3e', '#5fae48', '#6bb552'][n % 3], x, h * .75, z, { mat: 'flat' })); } } return { group: K.bake(g), h: 3 };
  }
  // Ein Platz auf der Karte: k = 's' Standort, 'p' Kraftwerk, 'b' Bauplatz
  const KINDS = { s: 'site', p: 'plant', b: 'plot', r: 'rival' }, sees = (k, i) => k == 's' ? seesSite(i) : k == 'p' ? seesPlant(i) : k == 'r' ? seesRival() : seesPlot(i), rivalLvl = () => { const r = st.rival || {}; return (r.l || 1) * 10 + (r.mine ? 1 : 0) + (r.dark ? 2 : 0); }; let crowdG = null, reveals = [];
  function putItem(k, i) {
    const [x, z] = { s: SITES, p: PLANTS, b: PLOTS, r: RIVAL }[k][i], key = k + i, see = sees(k, i); let w = 7, d = 7, lvl = 0, id = '', a; if (k == 's') { [w, d] = sizeOf(i).map(v => v / 2 + .3); }
    if (k == 'r') { w = d = 5.5; lvl = rivalLvl(); } else if (k == 'p') lvl = (st.plants || [])[i] | 0; else if (k == 'b') { const b = (st.plots || [])[i]; lvl = b ? b.l : 0; id = b ? b.id !== undefined ? b.id : (E.BUILDS[b.b] || {}).id : ''; }
    if (!see) a = coverOf(KINDS[k], i, w, d); else a = k == 's' ? shellOf(i) : k == 'r' ? art('rival', [lvl / 10 | 0, lvl % 10 & 1, lvl % 10 & 2], 9, 6, 9, '#a83426') : !lvl ? art('site', [], 10, .5, 10, '#d9b98a') : k == 'p' ? art('plant', [i, lvl], 9, 4 + lvl * .5, 9, '#d8dde6') : art('building', [id, lvl], 11, 4 + lvl * 2, 11, '#a9c8e8');
    const n = item(key, k, i, x, z, w, d, a); n.lvl = lvl; n.id = id; n.cover = !see; if (key == 's' + cutI) cutI = -1; signsDirty = true; return n;
  }
  function syncMap() { // Standorte, Kraftwerke, Bauplätze
    const S = (st.sites || []).join(); if (S != syncMap.s) { syncMap.s = S; dirtyPool.s = true; signsDirty = true; } const fresh = [];
    for (const [k, L] of [['s', SITES], ['p', PLANTS], ['b', PLOTS], ['r', RIVAL]]) L.forEach((c, i) => {
      if (!c || k == 'p' && (i == FUS || !E.PLANTS[i])) return; const key = k + i, o = items[key], see = sees(k, i); if (!o) return putItem(k, i); if (reveals.some(r => r.key == key)) { if (!see) reveals = reveals.filter(r => r.key != key); return; }
      if (o.cover && see) return fresh.push({ key, k, i, t: 0 }); if (!o.cover && !see) return putItem(k, i); if (!see || k == 's') return; const l = k == 'r' ? rivalLvl() : k == 'p' ? (st.plants || [])[i] | 0 : ((st.plots || [])[i] || {}).l | 0, b = k == 'b' && (st.plots || [])[i], id = b ? b.id !== undefined ? b.id : (E.BUILDS[b.b] || {}).id : ''; if (o.lvl != l || o.id != id) putItem(k, i);
    });
    if (st.reveal || fresh.length > 11) fresh.forEach(r => putItem(r.k, r.i)); else reveals.push(...fresh);
    const dk = (st.deco || []).join() + '@' + st.site; if (dk != syncMap.d) { syncMap.d = dk; safe('deko', outdoor); if (W && W.ready) safe('deko', () => { indoor(); grid();  }); }
  }
  // Aufdecken: Die Landschaft schrumpft weg, der neue Ort wächst mit kleiner Feier. Wartet, bis der Spieler die Karte sieht.
  const hush = key => { const r = reveals.find(q => q.key == key); if (!r) return; if (r.old) { mapG.remove(r.old); trash(r.old); const o = items[key]; o.g.scale.set(1, 1, 1); o.anim = false; if (key != 's' + cutI) setCut(o, false); } reveals = reveals.filter(q => q != r); if (items[key].cover) putItem(r.k, r.i); };
  function revealTick(dt) {
    let wait = 0; for (const r of [...reveals]) {
      if (!r.old) {
        if (open > .35 || !begun || wait++ && !(reveals[0].t > .25)) continue; const o = items[r.key], old = o.g; o.st && o.st.forEach(m => m.layers.set(0)); if (!still) { const keep = new T.Group(); keep.position.copy(old.position); old.position.set(0, 0, 0); mapG.remove(old); keep.add(old); old.visible = true; old.traverse(m => { m.visible = !m.isLight; }); delete items[r.key]; const n = putItem(r.k, r.i); r.old = keep; mapG.add(keep); setCut(n, true); n.anim = true; n.g.scale.set(1, .01, 1); dust(n.x, n.z, n.w, 12, .8 * clamp(cur.d / 22, 1, 12) ** .6); } else { putItem(r.k, r.i); reveals.splice(reveals.indexOf(r), 1); continue; }
      }
      r.t += dt; const o = items[r.key], a = 1 - smooth(r.t / .55), y = back(clamp((r.t - .4) / .7, 0, 1)); r.old.scale.set(.3 + .7 * a, Math.max(.01, a), .3 + .7 * a); r.old.visible = a > .01; o.g.scale.set(.9 + .1 * y, Math.max(.01, y), .9 + .1 * y); shadeDirty = shadeDirty || frame % 3 == 0;
      if (r.t > .85 && !r.done) { r.done = 1; const s = clamp(cur.d / 22, 1, 12); bump(r.key); for (let n = 0; n < 16; n++) part(o.x - org.x + rnd(-o.w, o.w), rnd(1, o.h), o.z - org.z + rnd(-o.d, o.d), { k: STAR, c: n % 2 ? '#ffd23f' : '#fff', s: .35 * s, l: rnd(.6, 1.3), vy: rnd(.5, 2.5) }); }
      if (r.t > 1.15) { mapG.remove(r.old); trash(r.old); reveals.splice(reveals.indexOf(r), 1); o.g.scale.set(1, 1, 1); o.anim = false; o.b = 0; if (r.key != 's' + cutI) setCut(o, false); shadeDirty = true; }
    }
  }
  // Freie Fläche auf der Karte? blocked: Liste [x,z,w,d] oder {x,z,w,d} oder Funktion (x,z,r)
  function clear(x, z, r) {
    if (Math.abs(x) > 108 || Math.abs(z) > 108) return false; for (const k in items) { const o = items[k]; if (Math.abs(x - o.x) < r + o.w + 1.5 && Math.abs(z - o.z) < r + o.d + 1.5 + (o.pool == 's' && OVER[o.i] || 0)) return false; }
    const b = land && land.blocked; if (typeof b == 'function') return !b(x, z, r); return !(b || []).some(q => { const [a, c, w, d] = Array.isArray(q) ? q : [q.x, q.z, q.w, q.d]; return Math.abs(x - a) < r + (w || 0) / 2 && Math.abs(z - c) < r + (d || w || 0) / 2; });
  }
  function lawn(x, z) { // ebenes, grünes Gelände ohne Straße und Baum (Strahlen von oben)
    const L = land.group.children.filter(o => o.isMesh && !o.userData.live && o.geometry.attributes.color); land.group.updateMatrixWorld(true); const rc = new T.Raycaster(); for (const [a, b] of [[0, 0], [-4, -4], [4, -4], [-4, 4], [4, 4], [0, 4], [4, 0]]) { rc.set(V1.set(x + a - org.x, 60, z + b - org.z), V2.set(0, -1, 0)); const h = rc.intersectObjects(L, false)[0]; if (!h || h.point.y > .5 || h.point.y < -.6) return false; const c = h.object.geometry.attributes.color, k = h.face.a; if (c.getY(k) < c.getX(k) * 1.08 || c.getY(k) < c.getZ(k) * 1.2) return false; } return true;
  }
  const outs = []; const IN = ['d2'];
  function outdoor() { // große Deko neben dem Gebäude
    for (const o of outs.splice(0)) { mapG.remove(o.g); trash(o.g); } const s = st.site | 0, [w, d] = sizeOf(s), [X, Z] = SITES[s], f = d / 2 + (OVER[s] || 0) + 1.15, at = {};
    for (const id of st.deco || []) {
      if (IN.includes(id) || !BART().deco) continue; const q = BART().deco(id); if (!q || !q.group) continue; const g = new T.Group(); g.add(q.group); BX.setFromObject(q.group); let sx = BX.max.x - BX.min.x, sz = BX.max.z - BX.min.z, p = at[id];
      if (id == 'd6') { if (sx > sz) { g.rotation.y = PI / 2; [sx, sz] = [sz, sx]; } g.scale.setScalar(.85); p = [w / 2 + .5 + sx * .425, Math.max(-d / 2 + sz * .42, -.5)]; } // Sportwagen parkt längs neben dem Haus
      else if (id == 'd7') { g.scale.setScalar(.8); g.rotation.y = .5; p = [-w / 2 - .3, f + .1]; } else if (id == 'd5') p = [w / 2 + .5 + sx / 2, -d / 2 - .6 - sz / 2];
      else if (id == 'd8') { p = null; for (let r = 9; r < 40 && !p; r += 2) for (let a = 0; a < 24 && !p; a++) { const x = Math.cos(a / 24 * PI * 2 + .6) * (r + w / 2 - 3), z = Math.sin(a / 24 * PI * 2 + .6) * (r + d / 2 - 3); if (clear(X + x, Z + z, 4.3) && lawn(X + x, Z + z)) p = [x, z]; } }
      if (!p) { trash(q.group); continue; } g.position.set(X + p[0], 0, Z + p[1]); g.traverse(m => { if (m.isLight) m.visible = false; }); mapG.add(g); outs.push({ g, tick: q.tick, id });
    }
    shadeDirty = true;
  }
  function indoor() { // kleine Deko an freien Wandplätzen im Raum
    for (const o of W.deco || []) { root.remove(o.g); trash(o.g); } W.deco = []; W.more = []; if (W.loc != (st.site | 0) || !BART().deco) return; const [w, d] = W.size, rk = W.racks.map(r => { const s = Math.abs(Math.sin(r.ry)) > .5; return { x: r.x, z: r.z, w: (s ? W.R.d + 2 : W.R.w + .4), d: (s ? W.R.w + .4 : W.R.d + 2) }; });
    for (const id of st.deco || []) {
      if (!IN.includes(id)) continue; const q = BART().deco(id); if (!q || !q.group) continue; BX.setFromObject(q.group); const a = clamp(BX.max.x - BX.min.x, .3, 2) / 2, b = clamp(BX.max.z - BX.min.z, .3, 2) / 2, bl = [...(W.def.blocks || []), ...rk, ...tuerFrei(), ...W.more, ...W.plaetze.map(p => WORK().rechteck(p.p, -p.A.w / 2, p.A.w / 2, -p.A.v, p.A.t)), ...(W.fus ? [{ ...W.fus, w: 7, d: 7 }] : [])], c = W.cat, S = W.def.stations || [];
      const ok = (x, z) => !bl.some(o => Math.abs(x - o.x) < a + o.w / 2 + .04 && Math.abs(z - o.z) < b + o.d / 2 + .04) && !S.some(s => Math.abs(x - s.x) < a + .4 && Math.abs(z - s.z) < b + .4) && !(c && Math.abs(x - c.x) < a + .4 && Math.abs(z - c.z) < b + .4);
      let p = null, bs = 1e9; for (let x = -w / 2 + a + .12; x <= w / 2 - a - .12; x += .2) for (let z = -d / 2 + b + .12; z <= d / 2 - b - .12; z += .2) { const e = Math.min(x - a + w / 2, z - b + d / 2, (w / 2 - x - a) * 1.5 + 2, (d / 2 - z - b) * 1.5 + 2); if (e < bs && ok(x, z)) { bs = e; p = [x, z]; } }
      if (!p) { trash(q.group); continue; } const g = new T.Group(); g.add(q.group); g.position.set(p[0], 0, p[1]); g.traverse(m => { if (m.isLight) m.visible = false; }); root.add(g); W.more.push({ x: p[0], z: p[1], w: a * 2, d: b * 2 }); W.deco.push({ g, tick: q.tick });
    }
  }

  // ----- Schilder: alle in einem Draw Call, Größe in Bildpunkten -----
  const CW = 512, CH = 128, ROWS = 8, LH = 46; let signM = null, signs = [], signsDirty = true, signT = 0, atl;
  const INK = { own: ['#2b1f30', '#fff6ea', '#ffd23f'], next: ['#ffd23f', '#2a1a10', '#7a4a00'], lock: ['#efeaf2', '#5a4b60', '#8b7c92'], bad: ['#e23b35', '#ffffff', '#ffe27a'], plant: ['#1f4a5c', '#eafcff', '#7fe6ff'], plot: ['#4a3a24', '#fff3dc', '#ffc56b'], rival: ['#8c2418', '#fff1ea', '#ffc9a8'] };
  function glyph(g, k, x, y, s, c) { // Symbole als Pfade, Mitte x,y, Größe s
    g.save(); g.translate(x, y); g.scale(s / 24, s / 24); g.fillStyle = g.strokeStyle = c; g.lineWidth = 2.6; g.lineJoin = g.lineCap = 'round'; const P = (a, z = 1) => { g.beginPath(); a.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); z && g.closePath(); };
    if (k == 'lock') { g.beginPath(); g.arc(0, -3, 5, PI, 0); g.lineTo(5, 0); g.moveTo(-5, -3); g.lineTo(-5, 0); g.stroke(); g.beginPath(); g.rect(-8, -1, 16, 11); g.fill(); }
    else if (k == 'house') { P([[0, -10], [11, 0], [7, 0], [7, 10], [-7, 10], [-7, 0], [-11, 0]]); g.fill(); }
    else if (k == 'star') { g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 4.6 : 11, a = i * PI / 5 - PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); }
    else if (k == 'bolt') { P([[3, -11], [-7, 2], [-1, 2], [-3, 11], [7, -3], [1, -3]]); g.fill(); }
    else if (k == 'plus') { g.lineWidth = 5; P([[0, -8], [0, 8]], 0); g.stroke(); P([[-8, 0], [8, 0]], 0); g.stroke(); }
    else if (k == 'tag') { P([[-10, 0], [-1, -9], [9, -9], [9, 1], [0, 10]]); g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(5, -5, 2, 0, 7); g.fill(); }
    else if (k == 'warn') { P([[0, -9], [10, 8], [-10, 8]]); g.stroke(); g.fill(); g.fillStyle = '#e23b35'; g.fillRect(-1.5, -4, 3, 7); g.fillRect(-1.5, 4.4, 3, 3); }
    g.restore();
  }
  const PINS = [['house', 'own'], ['star', 'own'], ['tag', 'next'], ['lock', 'lock'], ['bolt', 'plant'], ['plus', 'plot'], ['warn', 'bad'], ['house', 'plot'], ['warn', 'rival']];
  const pill = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  function buildSigns() {
    atl = document.createElement('canvas'); atl.width = CW * 4; atl.height = CH * ROWS; const tex = new T.CanvasTexture(atl); tex.generateMipmaps = false; tex.minFilter = T.LinearFilter; const n = 32, g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const [k, s] of [['at', 3], ['uvr', 4], ['px', 4], ['mv', 1]]) g.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(n * s), s));
    signM = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { m: { value: tex }, v: { value: new T.Vector2() } }, transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
      vertexShader: 'attribute vec3 at; attribute vec4 uvr; attribute vec4 px; attribute float mv; uniform vec2 v; varying vec2 u; varying float a; void main(){ u=uvr.xy+position.xy*uvr.zw; a=px.w; vec4 p=projectionMatrix*modelViewMatrix*vec4(at,1.); p.xy+=vec2((position.x-.5)*px.x+mv, position.y*px.y+px.z)*2./v*p.w; gl_Position=p; }',
      fragmentShader: (window.Ultra ? '/*roh*/' : '') + 'uniform sampler2D m; varying vec2 u; varying float a; void main(){ vec4 c=texture2D(m,u); gl_FragColor=vec4(c.rgb*c.a,c.a)*a; }' }));
    signM.frustumCulled = false; signM.renderOrder = 8; mapG.add(signM); if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => signsDirty = true);
  }
  const euro = v => Math.round(v).toLocaleString('de-DE') + ' €'; // immer ausgeschrieben
  const price = (k, i, base) => { const p = st.price && st.price[k]; return p && p[i] !== undefined ? p[i] : base; };
  function drawSigns() {
    signsDirty = false; const g = atl.getContext('2d'), old = {}; for (const s of signs) old[s.key] = s; signs = []; g.clearRect(0, 0, atl.width, atl.height); const own = st.sites || [], shown = (k, i) => sees(k, i) && items[k + i] && !items[k + i].cover, top = own.reduce((a, o, i) => o ? i : a, 0);
    const add = (key, x, z, y, name, sub, k, ico, pin, pr) => { const s = Object.assign(old[key] || { a: 0, full: 0, f: 0 }, { key, x, z, y, name, sub, k, ico, pin, pr }); signs.push(s); };
    SITES.forEach(([x, z], i) => { if (!shown('s', i)) return; const o = own[i] | 0, bad = st.fault && st.faultSite == i && o, q = items['s' + i], l = q && q.label || [0, 0, 0], y = Math.max(l[1], q ? q.h : 4) + .6; const c = (st.cool || [])[i]; add('s' + i, x + l[0], z + l[2], y, E.SITES[i].name, bad ? 'Störung!' : o ? (o == 3 ? 'Verkauft' : o == 2 ? 'Eigentum' : 'Gemietet') + (c > 0 ? ' · Kühlung ' + c : '') : euro(price('sites', i, E.SITES[i].cost)), bad ? 'bad' : o ? 'own' : 'next', bad ? 'warn' : o == 2 ? 'star' : o ? 'house' : 'tag', bad ? 6 : o == 2 ? 1 : o ? 0 : 2, bad ? 0 : i == st.site ? .9 : o ? 2 + (top - i) * .1 : i == top + 1 ? 1 : 5 + i * .1); });
    PLANTS.forEach((c, i) => { if (!c || i == FUS || !E.PLANTS[i] || !shown('p', i)) return; const [x, z] = c, l = (st.plants || [])[i] | 0, E1 = E.PLANTS[i], q = items['p' + i]; add('p' + i, x, z, (q ? q.h : 3) + .8, E1.name, l ? 'Stufe ' + l : euro(price('plants', i, E1.cost)), l ? 'plant' : 'next', l ? 'bolt' : 'tag', l ? 4 : 2, l ? 4 : 3.5); });
    PLOTS.forEach(([x, z], i) => { if (!shown('b', i)) return; const b = (st.plots || [])[i], q = items['b' + i], B = b && (E.BUILDS.find(u => u.id == b.id) || E.BUILDS[b.b]); add('b' + i, x, z, (q ? q.h : 2) + .8, B ? B.name : 'Bauplatz', b ? 'Stufe ' + b.l : 'Frei zum Bauen', 'plot', b ? 'house' : 'plus', b ? 7 : 5, b ? 4.5 : 4.8); });
    if (shown('r', 0) && st.rival) { const [x, z] = RIVAL[0], q = items.r0; add('r0', x, z, q.h + .8, st.rival.name, st.rival.mine ? 'Gehört dir' : st.rival.dark ? 'Kein Strom' : 'Konkurrenz', st.rival.mine ? 'own' : 'rival', st.rival.mine ? 'star' : 'house', st.rival.mine ? 1 : 8, 3); }
    const F = '"Lilita One",Rubik,system-ui,-apple-system,sans-serif', F2 = 'Rubik,system-ui,-apple-system,sans-serif';
    signs.forEach((s, n) => {
      const X = n % 4 * CW, Y = (n >> 2) * CH, c = INK[s.k], q = CH / LH; g.save(); g.translate(X, Y); g.scale(q, q); let fs = 16; g.font = `${fs}px ${F}`; const max = CW / q - 50; let w = g.measureText(s.name).width; if (w > max) { fs *= max / w; w = max; } g.font = `600 13px ${F2}`; w = Math.max(w, Math.min(max, g.measureText(s.sub).width)); const W1 = w + 46, H1 = 38;
      g.fillStyle = 'rgba(20,8,24,.28)'; pill(g, 1, 3, W1, H1, 13); g.fill(); g.fillStyle = c[0]; g.beginPath(); g.moveTo(W1 / 2 - 6, H1); g.lineTo(W1 / 2 + 6, H1); g.lineTo(W1 / 2 + 1, H1 + 7); g.fill(); pill(g, 1, 1, W1, H1, 13); g.fill(); g.lineWidth = 1.5; g.strokeStyle = s.k == 'lock' ? 'rgba(90,75,96,.35)' : 'rgba(255,255,255,.35)'; pill(g, 1.8, 1.8, W1 - 1.6, H1 - 1.6, 12.2); g.stroke();
      glyph(g, s.ico, 20, 20, 21, c[2]); g.textBaseline = 'middle'; g.fillStyle = c[1]; g.font = `${fs}px ${F}`; g.fillText(s.name, 36, 13, max); g.fillStyle = s.k == 'next' ? c[1] : c[2]; g.font = `600 13px ${F2}`; g.fillText(s.sub, 36, 29, max); g.restore(); s.w = W1 + 2; s.uv = [X / atl.width, 1 - (Y + CH) / atl.height, (W1 + 2) * q / atl.width, CH / atl.height];
    });
    PINS.forEach(([ic, k], i) => { const c = INK[k], X = (i % 4) * 128, Y = CH * 7; g.save(); g.translate(X + (i >> 2) * CW + 64, Y + 58); g.fillStyle = 'rgba(20,8,24,.28)'; g.beginPath(); g.arc(0, 5, 52, 0, 7); g.fill(); g.fillStyle = c[0]; g.beginPath(); g.moveTo(-14, 44); g.lineTo(14, 44); g.lineTo(2, 68); g.fill(); g.beginPath(); g.arc(0, 0, 50, 0, 7); g.fill(); g.lineWidth = 5; g.strokeStyle = k == 'lock' ? 'rgba(90,75,96,.35)' : 'rgba(255,255,255,.45)'; g.beginPath(); g.arc(0, 0, 47, 0, 7); g.stroke(); glyph(g, ic, 0, 0, 58, c[2]); g.restore(); });
    signM.material.uniforms.m.value.needsUpdate = true; signT = 0;
  }
  const bump = k => { const s = signs.find(q => q.key == k); if (s && !still) s.b = 1; const o = items[k]; if (o && !still) o.b = 1; };
  function signTick(dt) {
    if (signsDirty) drawSigns(); const show = 1 - smooth(open * 2.2), G = signM.geometry; signM.visible = show > .01; if (!signM.visible) return; signM.material.uniforms.v.value.set(cw, ch);
    for (const s of signs) { V3.set(s.x - org.x, s.y, s.z - org.z).project(cam); s.px = (V3.x + 1) / 2 * cw; s.py = (1 - V3.y) / 2 * ch; }
    const EL = ins.l + 5, ER = cw - ins.r - 5, ET = ins.t + 5, EB = ch - ins.b - 5, slide = (s, w, h) => { const c = clamp(s.px, EL + w / 2, Math.max(EL + w / 2, ER - w / 2)) - s.px, y = Math.max(0, ET + h - s.py); return [c, y]; }; // nie am Bildrand abgeschnitten
    if ((signT -= dt) <= 0) { // Überlappungen lösen: wichtige zuerst groß, sonst als Knopf, sonst weg
      signT = .12; const put = [], L = [...signs].sort((a, b) => a.pr - b.pr), hitB = b => put.some(p => b[0] < p[2] && b[2] > p[0] && b[1] < p[3] && b[3] > p[1]);
      const box = (s, w, h) => { const [a, b] = slide(s, w, h); return [s.px + a - w / 2 - 4, s.py + b - h - 5, s.px + a + w / 2 + 4, s.py + b + 3]; }; for (const s of L) { if (s.px < EL - 12 || s.px > ER + 12 || s.py < ET - 8 || s.py > EB + 2) { s.on = 0; continue; } const keep = s.full ? 0 : 5; let b = box(s, s.w + keep, LH + keep); if ((s.pr < 5 || cur.d < 150) && !hitB(b)) { s.full = 1; s.on = 1; s.up = 0; if (s.ly > 30) { s.ly = 0; s.sw = 0; } put.push(b); continue; } if (s.k == 'next' && s.pr <= 1) { let u = 0; while (u < 130 && hitB(b)) { u += 3; b[1] -= 3; b[3] -= 3; } if (u < 130 && b[1] >= ET) { if (!s.on || s.a < .05 || !s.full) s.ly = u; s.full = 1; s.on = 1; s.up = u; put.push(b); continue; } } s.up = 0; s.full = 0; b = box(s, 34, 38); if (hitB(b) && s.key != 's' + st.site) s.on = 0; else { s.on = 1; put.push(b); } }
    }
    // Das Schild des nächsten Standorts weicht in jedem Bild aus, nicht erst beim nächsten Ordnen
    for (const s of signs) { if (s.k != 'next' || s.pr > 1 || !s.on || !s.full) continue; const bx = (q, m) => { const [a, y] = slide(q, q.w, LH); return [q.px + a - q.w / 2 - m, q.py + y - LH - m, q.px + a + q.w / 2 + m, q.py + y]; }, b = bx(s, 2), O = signs.filter(q => q != s && q.on && q.full).map(q => bx(q, 2)); let u = 0; while (u < 130 && O.some(p => b[0] < p[2] && b[2] > p[0] && b[1] - u < p[3] && b[3] - u > p[1])) u += 2; if (u && b[1] - u < ET) { s.full = 0; signT = 0; } else if (u < 130 && u > (s.ly || 0)) s.ly = u; }
    const A = G.attributes; let n = 0; for (const s of [...signs].sort((a, b) => b.pr - a.pr)) {
      s.a += ((s.on ? 1 : 0) - s.a) * damp(12, dt); s.b = Math.max(0, (s.b || 0) - dt * 3); s.box = null; if (s.f != s.full) { s.sw = 0; s.f = s.full; } s.sw = Math.min(1, (s.sw === undefined ? 1 : s.sw) + dt * 7); if (s.a < .02) continue; const pop = .75 + .25 * smooth(s.sw) + Math.sin(s.b * PI) * .14, dy = s.k == 'bad' && !still ? Math.abs(Math.sin(now * 4)) * 6 : s.k == 'next' && !still ? Math.sin(now * 2.4) * 1.5 + 1.5 + (s.ly = (s.ly || 0) + ((s.up || 0) - (s.ly || 0)) * damp(12, dt)) : 0;
      const w = (s.full ? s.w : 40) * pop, h = (s.full ? LH : 40) * pop, ed = slide(s, w, h + dy); s.mv = s.mv === undefined || !s.wasOn ? ed[0] : s.mv + (ed[0] - s.mv) * damp(20, dt); s.wasOn = s.a > .05; const dz = dy - ed[1], u = s.full ? s.uv : [(s.pin % 4 * 128 + (s.pin >> 2) * CW) / atl.width, 0, 128 / atl.width, CH / atl.height]; A.at.setXYZ(n, s.x, s.y, s.z); A.uvr.setXYZW(n, ...u); A.px.setXYZW(n, w, h, dz, s.a * show); A.mv.setX(n, s.mv); n++; s.box = [s.px + s.mv - w / 2, s.py - h - dz, s.px + s.mv + w / 2, s.py - dz];
    } G.instanceCount = n; for (const k of ['at', 'uvr', 'px', 'mv']) A[k].needsUpdate = true;
  }

  // ----- Räume laden und öffnen -----
  const COZY = new T.Color('#ffcf94'), GLOWC = new T.Color('#ff9a4a'), LC = new T.Color(), AIR = {}; let job = null, viewKey = '', cutI = -1, shadeDirty = true; const roomCache = new Map();
  const edgeDist = i => { const [w, d] = sizeOf(i), [x, z] = SITES[i]; return Math.hypot(Math.max(0, Math.abs(cur.x - x) - w / 2), Math.max(0, Math.abs(cur.z - z) - d / 2)); };
  function moveOrg(i) { const [x, z] = SITES[i], dx = x - org.x, dz = z - org.z; org.x = x; org.z = z; mapG.position.set(-x, 0, -z); for (const L of [P.a, KF.a]) for (const p of L) if (p.l > 0) { p.x -= dx; p.z -= dz; } sunKey = ''; mapG.updateMatrixWorld(true); }
  const live = i => { const o = (st.sites || [])[i]; return o && o != 3; }; // verkaufte Gebäude (3) bleiben als stille Hülle stehen: kein Raum, keine Bewegung
  function rooms(dt) {
    let i = -1; if (fly && fly.site >= 0) i = fly.site; else { let b = 1e9; SITES.forEach((_, k) => { if (!live(k)) return; const e = edgeDist(k); if (e < b) { b = e; i = k; } }); if (i >= 0 && (b > cur.d * .1 + 2 || cur.d > siteView(i).d * 2.7)) i = -1; }
    openT = 0; const same = W && W.ready && W.loc == i; if (same) { const f = siteView(i).d, e = edgeDist(i); openT = e < cur.d * .07 + 1 ? smooth((f * 1.8 - cur.d) / (f * .5)) : 0; }
    open += (openT - open) * damp(openT > open ? 6 : 9, dt); if (Math.abs(openT - open) < .004) open = openT;
    if (i >= 0 && !same && !(job && job.loc == i) && open < .04 && (fly || free > .1 || cur.d < siteView(i).d * 1.9)) { open = 0; job = { loc: i, g: enter(i) }; }
    if (job && safe('raum', () => job.g.next().done) !== false) { job = null; }
    const v = same && (openT > .3 || viewKey == 'site' + i && openT > .1) ? 'site' + i : 'map'; if (v != viewKey) { viewKey = v; const m = v == 'map'; safe('ansicht', () => cb.onView && cb.onView(m ? 'map' : 'site', m ? -1 : i)); }
    // Hülle des offenen Standorts blendet aus
    const c = W && open > .004 ? W.loc : -1; if (c != cutI) { if (cutI >= 0) { const o = items['s' + cutI]; if (o && !o.anim) setCut(o, false); if (o) { o.hide = false; for (const m of o.mats || []) m.opacity = m.userData.o; } } cutI = c; if (c >= 0) setCut(items['s' + c], true); shadeDirty = true; }
    if (c >= 0) { const o = items['s' + c], a = 1 - smooth(open * 1.15); o.hide = a < .01; for (const m of o.mats || []) { m.opacity = m.userData.o * a; m.depthWrite = m.userData.o > .95 && a > .35; } }
    root.visible = !!W && (open > .004 || !!job || W.warm > 0); if (W && W.warm > 0) W.warm--;
    // Licht zwischen Karte und Raum überblenden
    scene.background.copy(MAPL.bg); hemi.color.copy(MAPL.sky); hemi.groundColor.copy(MAPL.gr); hemi.intensity = MAPL.hemi; sun.color.copy(MAPL.sun); sun.intensity = MAPL.int; SUND.copy(SUNM);
    const k = W && W.L ? smooth(open) : 0, n = MAPL.night; RL.rK.x = k; RL.rK.z = .84; RL.rK.w = .84 - .24 * n; if (k) { // draußen bleibt alles, wie es ist; der Raum hat seine eigenen Lampen
      const L = W.L, air = AIR[W.loc] || 0, [w, d] = W.size, o = OVER[W.loc] || 0, day = clamp(MAPL.int / .56, .4, 1.15); RL.rB.y = o / 2; RL.rB.z = w / 2 + .12; RL.rB.w = d / 2 + o / 2 + .12;
      setRL('rSky', LC.copy(L.sky).lerp(MAPL.sky, .14 + air * .4 * n).lerp(COZY, n * .3 * (1 - air)), L.hemi * (1 - n * (.22 + air * .12))); setRL('rGr', LC.copy(L.gr).lerp(MAPL.gr, .12), L.hemi * (1 - n * (.2 + air * .1)));
      setRL('rSun', LC.copy(L.sun).lerp(MAPL.sun, (1 - n) * .3 + air * .5 * n).lerp(COZY, n * .5 * (1 - air)), L.int * (.72 + .28 * day) * (1 - n * (.22 + air * .12))); setRL('rGlow', GLOWC, (.62 - air * .3) * k); RL.rK.y = smooth(n * 1.3);
    }
    if (k && W.alarm > .01) { const p = W.alarm * (.5 + .5 * Math.sin(now * 7)); for (const [n, a] of [['rSky', .3], ['rGr', .3], ['rSun', .12]]) { const o = RL[n], g = (o.x + o.y + o.z) * .5 * (1 - .3 * W.alarm), q = a * p; o.x = o.x * (1 - .3 * W.alarm) * (1 - q) + g * q; o.y = o.y * (1 - .3 * W.alarm) * (1 - q) + g * .16 * q; o.z = o.z * (1 - .3 * W.alarm) * (1 - q) + g * .1 * q; } }
    lamps.forEach((l, m) => { if (m == 2 && k && W.alarm > .01) { const b = BANDE && BANDE.r.pol > 0 && BANDE.r.pol < 5, p = .5 + .5 * Math.sin(now * (b ? 11 : 7)); l.color.set(b ? '#3f7bff' : '#ff2a1a'); l.intensity = (b ? 1.6 : .9) * k * W.alarm * p; l.distance = 8; l.decay = 1.4; l.position.set(W.tx, 2.2, W.tz + (b ? 1.6 : -.6)); return; } const q = W && W.lamps && W.lamps[m]; if (!q || !k) { l.intensity = 0; return; } l.color.copy(q.color); l.intensity = q.intensity * k * (1 + .3 * n); l.distance = q.distance; l.decay = q.decay; l.position.setFromMatrixPosition(q.matrixWorld); });
  }
  function shade() { // ein Schattenlicht folgt dem Blick; weit draußen reicht ein fast stehendes Bild
    const inR = W && W.ready && open > .3, r0 = Math.max(9, cur.d * (window.Ultra ? .85 : .42)), rad = inR ? Math.max(Math.hypot(...W.size) / 2 + 5, r0 > 24 && window.Ultra ? 42 : r0 > 14 ? 24 : 14) : [14, 24, 42, 75, 165].find(v => v > r0) || 165, q = rad > 160 ? 1e6 : rad / 3, x = inR ? org.x : rad > 160 ? 0 : Math.round(cur.x / q) * q, z = inR ? org.z : rad > 160 ? 0 : Math.round(cur.z / q) * q, k = [x, z, rad, org.x, org.z, SUND.x.toFixed(2), SUND.y.toFixed(2), SUND.z.toFixed(2)].join();
    if (k != sunKey) { sunKey = k; sun.target.position.set(x - org.x, 0, z - org.z); sun.position.copy(sun.target.position).addScaledVector(SUND, rad * 1.6 + 30); const c = sun.shadow.camera; c.left = c.bottom = -rad; c.right = c.top = rad; c.near = 1; c.far = rad * 3.2 + 60; c.updateProjectionMatrix(); sun.shadow.normalBias = .02 + rad * .0022; sun.shadow.bias = -.0004 - rad * 5e-6; sun.shadow.radius = rad > 100 ? 1.2 : 2; sun.target.updateMatrixWorld(); shadeDirty = true; }
    if (gfx.shadows == 'aus') return; if (shadeDirty || frame % (window.Ultra ? 90 : (inR ? 6 : rad > 100 ? 40 : 10) * (gfx.shadows == 'schoen' ? 1 : 3)) == 0) { ren.shadowMap.needsUpdate = true; shadeDirty = false; }
  }

  // ----- Feiern auf der Karte -----
  function dust(x, z, r, n, s) { for (let i = 0; i < n; i++) { const a = rnd(PI * 2); part(x - org.x + Math.cos(a) * r, .3, z - org.z + Math.sin(a) * r, { k: PUFF, c: pick(['#e9dcc4', '#d8c7a8', '#fff6e6']), s: s * rnd(.7, 1.3), gr: 1.4, l: rnd(.7, 1.4), vx: Math.cos(a) * r * .45, vz: Math.sin(a) * r * .45, vy: rnd(.3, 1.2), a: .7, solid: 1 }); } }
  function confetti(x, y, z, s, n = NK) { if (still) return; if (!gfx.particles) n *= .3; for (let i = 0; i < n; i++) { const p = KF.a[KF.i = (KF.i + 1) % NK], a = rnd(PI * 2), v = rnd(1, 5) * s ** .5; p.x = x - org.x; p.y = y; p.z = z - org.z; p.vx = Math.cos(a) * v; p.vz = Math.sin(a) * v; p.vy = rnd(3, 8) * s ** .5; p.s = rnd(.09, .15) * s; p.l = rnd(2, 3.8); } }
  function celebrate(what, i) {
    if (what == 'plant' && i == FUS) { fuWait = 8; return; }
    const key = { site: 's', plant: 'p', plot: 'b', own: 's', rival: 'r' }[what] + i; if (!ready || !items[key]) return; hush(key); const o = items[key]; if (o.cover) return; const s = clamp(cur.d / 22, 1, 12); if (what == 'own' || still) { bump(key); confetti(o.x, o.h, o.z, s, 110); for (let n = 0; n < 24; n++) part(o.x - org.x + rnd(-o.w, o.w), rnd(1, o.h), o.z - org.z + rnd(-o.d, o.d), { k: STAR, c: n % 2 ? '#ffd23f' : '#fff', s: .4 * s, l: rnd(.6, 1.4), vy: rnd(.5, 2.5) }); return; }
    const old = builds.find(b => b.key == key); if (old) { mapG.remove(old.g); trash(old.g); builds.splice(builds.indexOf(old), 1); } const sc = art('scaffold', [o.w * 2, o.d * 2], .1, .1, .1, '#ffd23f'), g = new T.Group(); g.add(sc.group); g.position.set(o.x, 0, o.z); mapG.add(g); builds.push({ key, g, tick: sc.tick, t: 0, T: 2.6, s, h: sc.h || 5 }); dust(o.x, o.z, o.w, 14, .8 * s ** .6);
  }
  const back = q => { q -= 1; return 1 + 2.7 * q * q * q + 1.7 * q * q; };
  function buildTick(dt) {
    for (const k in items) { const o = items[k]; if (o.b > 0 && !o.anim && !o.cover) { o.b = Math.max(0, o.b - dt * 3.2); setCut(o, true); const e = Math.sin(o.b * PI * 2) * o.b * .09; o.g.scale.set(1 - e * .6, 1 + e, 1 - e * .6); if (!o.b && !(k == 's' + cutI)) setCut(o, false); } }
    for (const b of [...builds]) {
      b.t += dt; const o = items[b.key], q = clamp(b.t / b.T, 0, 1), y = back(clamp((q - .22) / .58, 0, 1)), a = Math.min(back(clamp(q / .16, 0, 1)), 1 - smooth((q - .84) / .14)); o.anim = true; if (!o.cut) setCut(o, true); o.g.scale.set(.96 + .04 * y, Math.max(.01, y), .96 + .04 * y); b.g.scale.set(1, Math.max(.01, a), 1); b.g.visible = a > .01; safe('bau', () => b.tick && b.tick(now, dt));
      if (q < .85 && Math.random() < dt * 14) dust(o.x + rnd(-o.w, o.w) * .7, o.z + rnd(-o.d, o.d) * .7, 1, 2, .6 * b.s ** .6); if (q > .8 && !b.done) { b.done = 1; confetti(o.x, o.h, o.z, b.s); dust(o.x, o.z, o.w, 18, .9 * b.s ** .6); shake = still ? 0 : .5; }
      shadeDirty = shadeDirty || frame % 3 == 0; if (q >= 1) { mapG.remove(b.g); trash(b.g); builds.splice(builds.indexOf(b), 1); o.g.scale.set(1, 1, 1); o.anim = false; if (b.key != 's' + cutI) setCut(o, false); shadeDirty = true; }
    }
  }
  function mapTick(dt) {
    const far = open < .97, sl = window.Ultra ? 1 : frame % 2, dt2 = far || window.Ultra ? dt : dt * 2; if (land.tick && (far || sl)) safe('karte', () => land.tick(now, dt2)); // aus dem Raum gesehen reicht der Karte jedes zweite Bild if (far || sl) for (const k in items) { const o = items[k]; if (o.tick && o.see && !o.hide && !(k[0] == 's' && (st.sites || [])[k.slice(1)] == 3)) safe('bau' + k, () => o.tick(now, dt2)); } if (far || sl) for (const o of outs) o.tick && safe('deko', () => o.tick(now, dt2));
    for (const p in dirtyPool) if (dirtyPool[p]) safe('sammeln', () => buildPool(p)); safe('aufdecken', () => revealTick(dt)); buildTick(dt); if (crowdG && gfx.crowd) safe('passanten', () => crowdG.tick(now, dt, { d: cur.d, hide: !far, y: land.walkY === undefined ? .06 : land.walkY })); safe('sicht', cull); safe('schilder', () => signTick(dt));
  }

  // ================= Raum =================
  function spare(i) { // schlichter Ersatzraum
    const type = i < 2 ? 'frame' : i < 6 ? 'shelf' : 'cabinet', n = [1, 2, 2, 3, 4, 6, 4, 6, 8, 16, 20, 26, 32, 8][i] || 1, [w, d] = sizeOf(i);
    const rows = Math.ceil(n / (type == 'cabinet' ? 8 : 3)), per = Math.ceil(n / rows), gap = RACK[type].w + (type == 'cabinet' ? .05 : .3), racks = [];
    for (let k = 0; k < n; k++) racks.push({ x: (k % per - (per - 1) / 2) * gap, z: (Math.floor(k / per) - (rows - 1) / 2) * 2.7 - .4, ry: 0 });
    const S = []; for (let k = 0; k < 6; k++) S.push({ x: (k / 5 - .5) * (w - 1.6), z: d / 2 - .6, ry: PI + .4, act: ['type', 'inspect', 'drink', 'phone', 'sweep', 'carry'][k] });
    return {
      size: [w, d], bg: '#8fc7d8', sky: '#ffffff', ground: '#c9a27a', hemi: .75, sun: { color: '#fff1d0', int: .75, pos: [5, 9, 4] }, racks, rackType: type, blocks: [{ x: -w / 2 + .4, z: d / 2 - 1.6, w: .7, d: 1.2 }], stations: S, cat: { x: -w / 2 + .4, y: .5, z: d / 2 - 1.6 },
      build() { const g = new T.Group(); g.add(K.box(w, .2, d, '#d9a873', 0, -.2, 0), K.box(.15, 2.8, d, '#f2dcc0', -w / 2 - .075, -.2, 0), K.box(w + .15, 2.8, .15, '#f6e4cc', -.075, -.2, -d / 2 - .075), K.box(.7, .5, 1.2, '#4f8fbf', -w / 2 + .4, 0, d / 2 - 1.6)); return { group: K.bake(g), tick() { } }; },
    };
  }
  const OWN = new Set([K.lit, K.flat, K.glow, K.glass]);
  function trash(o) { o.traverse(m => { m.geometry && m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); if (m.isLight && m.dispose) m.dispose(); for (const q of [].concat(m.material || [])) if (!OWN.has(q) && !q.userData.bleibt) { for (const k of ['map', 'alphaMap', 'emissiveMap']) q[k] && q[k].dispose(); q.dispose(); } }); }
  function leave() {
    if (!W) return; for (const f of W.figs) { lass(f); f.P.dispose(); } for (const p of W.plaetze) WORK().weg(p); W.catM && freeSkin(W.catM); for (const m of W.meshes) if (m) { root.remove(m); m.dispose(); } W.rackM && W.rackM.geometry.dispose();
    if (W.fu && W.fu.g) { root.remove(W.fu.g); trash(W.fu.g); } if (W.glow) { root.remove(W.glow); W.glow.geometry.dispose(); W.glow.dispose(); } for (const o of W.deco || []) { root.remove(o.g); trash(o.g); } if (W.tuer) { root.remove(W.tuer.group); trash(W.tuer.group); } root.remove(W.group);
    for (const p of P.a) p.l = 0; warn.visible = false; pend = []; W = null;
  }
  const coolOf = i => Array.isArray(st.cool) ? st.cool[i] | 0 : st.cool | 0;
  function roomOf(loc) { // Räume bleiben zwischengespeichert, die drei zuletzt besuchten sind sofort wieder da
    let q = roomCache.get(loc); if (q) { roomCache.delete(loc); roomCache.set(loc, q); return q; } let def = (window.ROOMS || [])[loc], built = null; if (window.Ultra) def = Ultra.raum(loc, def);
    if (def) try { built = def.build(); if (!built || !built.group) throw Error('kein group'); if (!def.racks || !def.racks.length) throw Error('keine Racks'); } catch (e) { console.error('Raum ' + loc, e); built = null; }
    if (!built) { def = spare(loc); built = def.build(); }
    built.group.updateMatrixWorld(true); q = { def, group: built.group, tick: built.tick, lamps: [], ghost: [], x1: 0 };
    // Punktlichter wechseln auf drei feste Lampen, sonst müssten alle Materialien der Karte neu übersetzt werden
    built.group.traverse(m => { if (m.isPointLight) { m.visible = false; q.lamps.push(m); } if (m.userData.live && m.material && m.material.transparent && m.material.side == T.DoubleSide && m.material.blending == T.AdditiveBlending) q.ghost.push(m); });
    roomCache.set(loc, q); if (roomCache.size > 3) { const k = roomCache.keys().next().value, o = roomCache.get(k); roomCache.delete(k); trash(o.group); } return q;
  }
  // Raum in Häppchen laden: je Bild ein Schritt, unsichtbar unter der noch geschlossenen Hülle
  const blankCache = {};
  function* enter(loc) {
    leave(); yield; fails.raumtick = fails.figuren = fails.katze = 0; const built = roomOf(loc), def = built.def; yield;
    const type = RACK[def.rackType] ? def.rackType : 'frame', lod = type == 'cabinet' || def.racks.length > 6 || gfxWant.preset == 'niedrig' ? 1 : 0, [w, d] = def.size;
    W = { loc, def, group: built.group, tick: built.tick, lamps: built.lamps, ghost: built.ghost, size: def.size, type, lod, R: RACK[type], plaetze: [], meshes: [], figs: [], cards: [], deco: [], more: [], fault: null, keys: new Set(), per: def.per || RACK[type].n, fus: fusOf(loc), swap: rnd(30, 55), ready: false, warm: 9 };
    moveOrg(loc); root.add(W.group);
    // Überbelichtung abfangen: Boden soll nicht ausbrennen, sonst gehen die Farben verloren
    const S = def.sun || { color: '#fff', int: .7 }, L = W.L = { bg: new T.Color(def.bg || '#8fc7d8'), sky: new T.Color(def.sky || '#fff'), gr: new T.Color(def.ground || '#a98'), hemi: def.hemi === undefined ? .7 : def.hemi, sun: new T.Color(S.color), int: S.int }, bright = c => c.r * .3 + c.g * .6 + c.b * .1, sum = bright(L.sky) * L.hemi + bright(L.sun) * L.int * SUN0.y, over = sum > 1.04 ? 1.04 / sum : 1; L.hemi *= over; L.int *= over;
    // Racks, vorderste zuerst bestücken
    W.racks = def.racks.map(r => ({ x: r.x, z: r.z, ry: r.ry || 0, s: 0, v: 0, lv: 1 })).sort((p, q) => (q.x + q.z * 1.3) - (p.x + p.z * 1.3)); W.mid = new T.Vector3(); for (const r of W.racks) W.mid.add(V1.set(r.x, W.R.h * .5, r.z)); W.mid.divideScalar(W.racks.length); yield;
    const N = W.racks.length; W.rackM = new T.InstancedMesh(rackGeo(type, loc, W.per), rigMat, N); W.rackM.castShadow = W.rackM.receiveShadow = true; W.rackM.frustumCulled = false; W.meshes.push(W.rackM); root.add(W.rackM); for (let i = 0; i < N; i++) W.rackM.setColorAt(i, PC.set('#fff'));
    const gp = new T.PlaneGeometry(1, 1); gp.rotateX(-PI / 2); W.glow = new T.InstancedMesh(gp, spill, N); W.glow.frustumCulled = false; W.glow.renderOrder = 1; W.racks.forEach((r, i) => { OB.position.set(r.x + Math.sin(r.ry) * (W.R.d / 2 + .3), .025 + i * .0006, r.z + Math.cos(r.ry) * (W.R.d / 2 + .3)); OB.rotation.set(0, r.ry, 0); OB.scale.set(W.R.w * 1.75, 1, 1.9); OB.updateMatrix(); W.glow.setMatrixAt(i, OB.matrix); W.glow.setColorAt(i, PC.set('#000')); }); root.add(W.glow);
    W.ct = E.CARDS.map(() => [null, null, null]); W.blank = new T.InstancedMesh(blankCache[type] || (blankCache[type] = blankGeo(type != 'cabinet')), rigMat, N * W.R.n); W.blank.frustumCulled = false; W.blank.receiveShadow = false; W.blank.count = 0; W.meshes.push(W.blank); root.add(W.blank); W.slots = []; for (let i = 0; i < N; i++) SLOTS[type].slice(0, W.per).forEach(s => { OB.position.set(s[0], s[1], s[2]); OB.rotation.set(s[3], 0, 0); OB.scale.setScalar(s[4]); OB.updateMatrix(); W.slots.push({ r: i, m: OB.matrix.clone(), t: -1, i: 0, im: null, pop: 1, wait: 0 }); });
    W.dirty = W.racks.map(() => true); W.first = true; yield;
    safe('tuer', tuerBau); safe('katze', () => def.cat && cat(def.cat)); grid(); yield; safe('arbeit', moebel); yield; safe('deko', indoor); grid(); yield; syncRoom(2); yield; while (W.more1) { safe('team', () => crew(2)); yield; } W.ready = true; W.warm = 4; tellSite();
  }
  // Eingangstür (js/tuer.js) an der offenen Vorderseite, dort, wo dahinter Platz ist und möglichst nah an der üblichen Stelle
  const tuerFrei = () => W.tuer ? [{ x: W.tx, z: W.size[1] / 2 - .75, w: 1.5, d: 1.5 }] : [];
  const VORNE = { 4: [[-5.8, 2.1], [-1.65, 1.9], [-.5, .5], [.3, .7], [2.8, .4], [4.5, 1.9], [6.85, .7]] }; // was draußen vor der offenen Seite steht: Mitte, Breite
  function tuerBau() {
    if (!window.Tuer) return; const [w, d] = W.size, rk = W.racks.map(r => { const s = Math.abs(Math.sin(r.ry)) > .5; return { x: r.x, z: r.z, w: (s ? W.R.d : W.R.w) + .5, d: (s ? W.R.w : W.R.d) + .5 }; }), bl = [...(W.def.blocks || []), ...rk, ...(W.def.stations || []).map(q => ({ x: q.x, z: q.z, w: .3, d: .3 })), ...(W.fus ? [{ ...W.fus, w: 7, d: 7 }] : []), ...(VORNE[W.loc] || []).map(([x, w]) => ({ x, z: d / 2 - .5, w, d: 1 }))]; let best = 1e9, F = null;
    if (w > 30) { // sehr große Räume: der Weg zu den Racks zählt, F = Entfernung jeder Zelle vom nächsten Rack
      grid(); const { nx, nz, g } = W.G, q = []; F = new Float32Array(nx * nz).fill(1e3); for (const s of W.spots) if (s.rack) { F[s.c] = 0; q.push(s.c); } for (let i = 0; i < q.length; i++) { const c = q[i], x = c % nx; for (const e of [x && c - 1, x < nx - 1 && c + 1, c - nx, c + nx]) if (e !== false && e >= 0 && e < nx * nz && !g[e] && F[e] > 999) { F[e] = F[c] + CELL; q.push(e); } }
    }
    for (let x = -w / 2 + 1.3; x <= w / 2 - 1.3; x += .1) { let q = F ? Math.abs(x - w * .22) * .02 + F[cellOf(x, d / 2 - .7)] * .4 : Math.abs(x - w * .22) * .12; for (const b of bl) { const a = Math.min(x + .8, b.x + b.w / 2) - Math.max(x - .8, b.x - b.w / 2), c = Math.min(d / 2, b.z + b.d / 2) - Math.max(d / 2 - 1.7, b.z - b.d / 2); if (a > 0 && c > 0) q += 3 + a * c * 9; } if (q < best) { best = q; W.tx = x; } }
    W.tz = d / 2 + .02; W.tuer = Tuer.build(W.loc, st.schutz); W.tuer.group.position.set(W.tx, 0, W.tz); root.add(W.tuer.group); W.alarm = 0; if (W.loc) setTimeout(() => { FIG.need('einbruch'); for (const n of ['dieb', 'dieb2']) { FIG.need(n); new Image().src = `img/fig/${n}.webp`; } }, 9000); // Diebe schon einmal laden, damit sie beim Überfall sofort da sind
  }
  // Zustand auf den geladenen Raum anwenden
  function syncRoom(few) {
    let c = st.site == W.loc ? st.cards : null; if (!c && cb.cardsOf) c = cb.cardsOf(W.loc); const ck = c ? c.join() : W.cardsKey || ''; if (ck != W.cardsKey) { W.cardsKey = ck; W.cards = c && c.some(n => n > 0) ? c : []; layout(c || []); W.first = !c; }
    if (W.tuer && st.schutz && W.tuer.set(st.schutz)) shadeDirty = true;
    const sk = (st.staff || []).join(); if (sk != W.staffKey || !W.figs.length) { W.staffKey = sk; if (W.ready && besetzt() != W.moebelKey) safe('arbeit', () => { for (const f of W.figs) frei(f); moebel(); indoor(); grid(); for (const f of W.figs) { f.key = null; } W.keys.clear(); for (const f of W.figs) { f.plan = []; next(f); } }); safe('team', () => crew(few)); }
    const bad = !!st.fault && (st.faultSite === undefined || st.faultSite == W.loc);
    if (bad != !!W.fault) { if (bad) { const c = W.racks.filter(r => r.spot && r.n), a = c.length ? c : W.racks.filter(r => r.spot); W.fault = pick(a.length ? a : W.racks); if (isOpen()) shake = still ? 0 : .7; } else { const r = W.fault; W.fault = null; if (!still) r.v += 1.6; for (let i = 0; i < 16; i++) part(...rackPt(r), { k: STAR, c: i % 2 ? '#7dff9a' : '#fff', s: .22 * big(), l: rnd(.4, .9), vy: rnd(.4, 1.8), vx: rnd(-.8, .8) }); } }
  }

  // ----- Karten auf die Plätze verteilen, beste zuerst -----
  function layout(cards) {
    const list = []; for (let t = NC15 - 1; t >= 0; t--) for (let k = 0; k < (cards[t] || 0) && list.length < W.slots.length; k++) list.push(t);
    const cnt = Array(NC15).fill(0); list.forEach(t => cnt[t]++);
    let fresh = 0; W.slots.forEach((s, i) => { const t = i < list.length ? list[i] : -1; if (t != s.t) { s.t = t; if (t >= 0) { s.pop = W.first || still ? 1 : 0; s.wait = W.first ? 0 : Math.min(fresh++ * .035, .7); } } });
    W.cnt = cnt; W.first = false; W.re = true; safe('pruefstand', pruefling);
    W.racks.forEach((r, i) => { const h = {}; let n = 0; for (const s of W.slots) if (s.r == i && s.t >= 0) { h[s.t] = (h[s.t] || 0) + 1; n++; } const b = Object.keys(h).sort((x, y) => h[y] - h[x] || y - x)[0]; r.n = n; r.best = b === undefined ? -1 : +b; W.dirty[i] = true; });
  }
  // Detailstufe je Schrank (0 außer Sicht, 1 nah, 2 fern) und Plätze der Instanzen danach vergeben
  function cardMesh(t, lv) {
    let m = W.ct[t][lv]; if (m) return m; m = W.ct[t][lv] = new T.InstancedMesh(getCard(t, W.lod ? lv : 0), rigMat, Math.min(W.slots.length, W.lod && lv == 1 ? NEAR * W.R.n : 1e9)); m.frustumCulled = false; m.castShadow = !W.lod; m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(m.count * 3).fill(1), 3); m.count = 0; W.meshes.push(m); root.add(m); return m;
  }
  const NEAR = 9;
  function levels() {
    if (W.lod) {
      FR.setFromProjectionMatrix(RM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const px = ch / (2 * TANF) * .42, L = []; for (const r of W.racks) { SPH.center.set(r.x, 1.1, r.z); SPH.radius = 1.7; r.l2 = FR.intersectsSphere(SPH) ? 2 : 0; if (r.l2) { r.px = px / cam.position.distanceTo(SPH.center); if (r.px > (r.lv == 1 ? 27 : 31)) L.push(r); } }
      L.sort((a, b) => b.px - a.px); for (const r of L.slice(0, NEAR)) r.l2 = 1; for (const r of W.racks) if (r.l2 != r.lv) { r.lv = r.l2; W.re = true; }
    }
    if (!W.re) return; W.re = false; W.blank.count = 0; for (const l of W.ct) for (const m of l) if (m) m.count = 0;
    for (const s of W.slots) { const lv = W.racks[s.r].lv, m = s.im = !lv ? null : s.t < 0 ? W.blank : cardMesh(s.t, lv); if (m) s.i = m.count++; else s.pop = 1; }
    W.blank.visible = W.blank.count > 0; for (const l of W.ct) for (const m of l) if (m) m.visible = m.count > 0; W.dirty.fill(true);
  }
  const RM = new T.Matrix4(), SM = new T.Matrix4(), TM = new T.Matrix4(), WHITE = new T.Color('#fff');
  // Alle Lüfter im Raum drehen gleich schnell. Mehr als ein Drittel Blattabstand je Bild sieht aus wie Stocken oder Rückwärtslaufen, deshalb auch bei Turbo nicht schneller und bei wenig Bildern langsamer
  const LUFT = 7; let luft = LUFT, dreh = 0;
  function rackTick(dt) {
    const oc = st.oc || st.frenzy; fanSpeed += ((W.cards.length ? 1 : 0) - fanSpeed) * damp(2, dt); U.uFan.value = (U.uFan.value + fanSpeed * luft * Math.min(dt, .034)) % (PI * 2000); U.uT.value = now % 1000;
    heat += (clamp((1 - (st.eff === undefined ? 1 : st.eff)) * 1.5, 0, .8) - heat) * damp(2, dt); U.uHeat.value = heat; flash *= Math.exp(-7 * dt); U.uFlash.value = clamp(flash + (oc ? .25 : 0), 0, 1.2);
    if (W.re || frame % 5 == 0) levels(); const touched = new Set();
    W.racks.forEach((r, i) => {
      if (Math.abs(r.s) > .0005 || Math.abs(r.v) > .005) { const h = Math.min(dt, .03); r.v += (-r.s * 420 - r.v * 15) * h; r.s = clamp(r.s + r.v * h, -.22, .22); W.dirty[i] = true; } else if (r.s) { r.s = r.v = 0; W.dirty[i] = true; }
      if (W.dirty[i]) { OB.position.set(r.x, 0, r.z); OB.rotation.set(0, r.ry, 0); OB.scale.set(1 - r.s * .45, 1 + r.s, 1 - r.s * .45); OB.updateMatrix(); W.rackM.setMatrixAt(i, OB.matrix); W.rackM.instanceMatrix.needsUpdate = true; r.m = (r.m || new T.Matrix4()).copy(OB.matrix); }
      const c = r.best < 0 ? null : E.CARDS[r.best]; if (c) { PC.set(ACC[r.best]); if (c.rgb) PC.setHSL((now * .22 + r.x * .1) % 1, .75, .62); PC.multiplyScalar((.06 + .12 * r.n / W.per) * (1 + U.uFlash.value * .9) * (r == W.fault ? .2 : 1)); if (heat > .05) PC.lerp(V_HOT, heat * .4); } else PC.set('#000'); W.glow.setColorAt(i, PC);
    }); W.glow.instanceColor.needsUpdate = true;
    for (const s of W.slots) {
      if (!s.im) continue; const anim = s.t >= 0 && s.pop < 1; if (anim) { if (s.wait > 0) s.wait -= dt; else { s.pop = Math.min(1, s.pop + dt * 2.6); if (s.pop == 1 || !s.did) { s.did = s.pop < 1; if (s.did) { const r = W.racks[s.r]; r.v += .5; TM.multiplyMatrices(r.m, s.m); V1.setFromMatrixPosition(TM); for (let k = 0; k < 4; k++) part(V1.x + Math.sin(r.ry) * .1, V1.y, V1.z + Math.cos(r.ry) * .1, { k: STAR, s: .16 * big(), l: rnd(.3, .6), c: ACC[s.t], vx: rnd(-1, 1), vy: rnd(.2, 1.4), vz: rnd(-1, 1), g: 2 }); } } } }
      if (!anim && !W.dirty[s.r]) continue; if (s.weg) { s.im.setMatrixAt(s.i, NIX); touched.add(s.im); continue; }
      TM.multiplyMatrices(W.racks[s.r].m, s.m); if (anim) { const p = s.pop, e = p <= 0 ? 0 : 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2; RM.makeScale(e, e, e); SM.makeTranslation(0, 0, (1 - p) * .7); TM.multiply(SM).multiply(RM); } s.im.setMatrixAt(s.i, TM); touched.add(s.im);
    } touched.forEach(m => m.instanceMatrix.needsUpdate = true); W.dirty.fill(false);
    // Störung: Rack flackert dunkel
    if (W.fault || W.tint) { const f = W.fault ? W.racks.indexOf(W.fault) : -1, k = Math.random() < .3 ? .75 : .32; PC.setRGB(k * 1.1, k * .8, k * .8); W.rackM.setColorAt(W.tint = f, f < 0 ? WHITE : PC); W.tint = f >= 0 ? 1 : 0; W.racks.forEach((r, i) => W.rackM.setColorAt(i, i == f ? PC : WHITE)); W.rackM.instanceColor.needsUpdate = true; for (const l of W.ct) for (const m of l) if (m) { m.instanceColor.array.fill(1); m.instanceColor.needsUpdate = true; } if (f >= 0) for (const s of W.slots) if (s.r == f && s.im && s.t >= 0) s.im.setColorAt(s.i, PC); }
    // Umgebungseffekte
    ambT += dt * (gfx.particles ? 1 : .3); while (ambT > .3) { ambT -= .3; ambient(); }
  }
  const NIX = new T.Matrix4().makeScale(0, 0, 0), V_HOT = new T.Color('#ff3a10');
  const rackPt = (r, y = rnd(.3, 1) * W.R.h, f = 0) => { const a = rnd(-.42, .42) * W.R.w, q = W.R.d / 2 + f; return [r.x + Math.cos(r.ry) * a + Math.sin(r.ry) * q, y, r.z - Math.sin(r.ry) * a + Math.cos(r.ry) * q]; };
  function ambient() {
    const full = W.racks.filter(r => r.n); if (!full.length) return; const k = big(), r = pick(full), p = rackPt(r);
    if (heat > .04 && Math.random() < .35 + heat) { const q = rackPt(r, W.R.h, -.3); part(...q, { k: Math.random() < .5 ? WAVE : SOFT, c: heat > .25 ? '#ff7a4a' : '#ffb27a', s: .35 * k, gr: 1, l: rnd(1, 1.8), vy: rnd(.35, .7), a: .22 + heat * .35 }); if (heat > .2 && Math.random() < .5) part(...q, { k: PUFF, c: '#6d6a70', s: .3 * k, gr: 1.6, l: 2, vy: .6, vx: .1, a: .35, solid: 1 }); }
    if (st.oc && Math.random() < .6) part(...p, { k: STAR, c: '#8fe3ff', s: .15 * k, l: .35, vy: rnd(.4, 1.4), vx: rnd(-.6, .6), vz: rnd(-.2, .8) });
    if (st.frenzy) { part(...p, { k: STAR, c: '#ffe066', s: .2 * k, l: .6, vy: rnd(.6, 1.6) }); }
    if (st.bull && Math.random() < .25) part(p[0], .3, p[2], { k: ARROW, c: '#3dff8f', s: .22 * k, l: 1.5, vy: 1.1, a: .8 });
    const q = E.CARDS[r.best]; if (q && q.rgb && Math.random() < .45) { PC.setHSL(Math.random(), 1, .65); part(...p, { k: STAR, c: '#' + PC.getHexString(), s: rnd(.12, .24) * k, l: rnd(.4, .8), vy: .25 }); }
    if (st.cps > 0 && Math.random() < .07) { part(...rackPt(r, W.R.h * rnd(.5, .95), .04), { k: STAR, c: ACC[r.best], s: .13 * k, l: .4, vy: .5 }); }
    if (W.fault) { const z = rackPt(W.fault, W.R.h * rnd(.4, .95), .03); part(z[0], W.R.h, z[2], { k: PUFF, c: '#4c4a52', s: .32 * k, gr: 1.8, l: 1.8, vy: .7, a: .5, solid: 1 }); if (Math.random() < .5) sparks(...z, 5); }
  }
  const sparks = (x, y, z, n) => { for (let i = 0; i < n; i++) part(x, y, z, { k: SOFT, c: i % 2 ? '#fff2a0' : '#ffb02e', s: .09 * big(), l: rnd(.25, .55), vx: rnd(-1.6, 1.6), vy: rnd(.4, 2.4), vz: rnd(-1.6, 1.6), g: 7 }); };

  // ================= Wegfindung =================
  const CELL = .2;
  function grid() {
    const [w, d] = W.size, nx = Math.ceil(w / CELL), nz = Math.ceil(d / CELL), g = new Uint8Array(nx * nz), G = W.G = { nx, nz, g, ox: -w / 2, oz: -d / 2 }, pad = .19;
    const bl = [...(W.def.blocks || []), ...(W.more || []), ...W.plaetze.flatMap(p => WORK().sperre(p.p)), ...(W.fus ? [{ ...W.fus, w: 6, d: 6 }] : []), ...W.racks.map(r => { const s = Math.abs(Math.sin(r.ry)) > .5; return { x: r.x, z: r.z, w: s ? W.R.d : W.R.w, d: s ? W.R.w : W.R.d }; })];
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = G.ox + (i + .5) * CELL, z = G.oz + (j + .5) * CELL; if (Math.abs(x) > w / 2 - .2 || Math.abs(z) > d / 2 - .2 || bl.some(b => Math.abs(x - b.x) < b.w / 2 + pad && Math.abs(z - b.z) < b.d / 2 + pad)) g[j * nx + i] = 1; }
    // größtes zusammenhängendes Gebiet; Inseln gelten als gesperrt
    const lab = new Int32Array(nx * nz); let best = 0, bn = 0, L = 0; for (let s = 0; s < g.length; s++) if (!g[s] && !lab[s]) { L++; let n = 0; const q = [s]; lab[s] = L; while (q.length) { const c = q.pop(); n++; const x = c % nx; for (const e of [x && c - 1, x < nx - 1 && c + 1, c - nx, c + nx]) if (e !== false && e >= 0 && e < g.length && !g[e] && !lab[e]) { lab[e] = L; q.push(e); } } if (n > bn) { bn = n; best = L; } }
    for (let s = 0; s < g.length; s++) if (lab[s] != best) g[s] = 1;
    // Arbeitsplätze vor den Racks und Stationen, je mit nächster freier Zelle
    const near = (x, z) => { let b = -1, bd = 1e9; for (let s = 0; s < g.length; s++) if (!g[s]) { const q = cen(s), e = (q[0] - x) ** 2 + (q[1] - z) ** 2; if (e < bd) { bd = e; b = s; } } return [b, Math.sqrt(bd)]; };
    W.spots = []; W.racks.forEach((r, i) => { const o = W.type == 'cabinet' ? 0 : W.R.w * .4, sn = Math.sin(r.ry), cs = Math.cos(r.ry), [c, e] = near(r.x + sn * (W.R.d / 2 + .42) - o * Math.abs(cs), r.z + cs * (W.R.d / 2 + .42) - o * Math.abs(sn)); // seitlich versetzt, damit die Figur die Karten nicht verdeckt
      if (c >= 0 && e < .6) { const q = cen(c); W.spots.push({ key: 'r' + i, c, x: q[0], z: q[1], ry: Math.atan2(r.x - q[0], r.z - q[1]), rack: r }); r.spot = W.spots[W.spots.length - 1]; } });
    (W.def.stations || []).forEach((s, i) => { const [c, e] = near(s.x, s.z); if (c < 0) return; const q = cen(c), ok = e < .45; if (!ok && e > .7) return; W.spots.push({ key: 's' + i, c, x: ok ? s.x : q[0], z: ok ? s.z : q[1], ry: s.ry || 0, act: s.act || 'inspect' }); });
    for (const p of W.plaetze) { // Zugang seitlich neben dem Stuhl, sonst direkt davor
      const A = p.A, z = A.sitz ? -.4 : -.46, q = WORK().welt(p.p, 0, z); let b = -1, be = 1e9; for (const x of A.sitz ? [-.68, .68, -.9, .9] : [0]) { const [c, e] = near(...WORK().welt(p.p, x, z)); if (c >= 0 && e < be - .02) { b = c; be = e; } }
      p.ok = b >= 0 && be < .34; if (!p.spot) p.spot = { key: 'p' + p.art, platz: p, act: p.art, frei: true }; Object.assign(p.spot, { c: b, x: q[0], z: q[1], ry: p.p.ry });
    }
    { const c = snap(W.tx === undefined ? w * .22 : W.tx, d / 2 - (W.tuer ? .5 : .3)); W.door = { key: 'door', c, x: cen(c)[0], z: cen(c)[1], ry: PI / 4, act: 'wave' }; } // hier kommt und geht die Belegschaft
    if (!W.spots.length) { const [c] = near(0, 0); if (c >= 0) W.spots.push({ key: 'x', c, x: cen(c)[0], z: cen(c)[1], ry: PI / 4, act: 'inspect' }); }
  }
  const cen = s => [W.G.ox + (s % W.G.nx + .5) * CELL, W.G.oz + (Math.floor(s / W.G.nx) + .5) * CELL];
  const cellOf = (x, z) => clamp(Math.floor((z - W.G.oz) / CELL), 0, W.G.nz - 1) * W.G.nx + clamp(Math.floor((x - W.G.ox) / CELL), 0, W.G.nx - 1);
  function snap(x, z) { const s = cellOf(x, z), { g, nx } = W.G; if (!g[s]) return s; let b = -1, bd = 1e9; for (let i = 0; i < g.length; i++) if (!g[i]) { const e = (i % nx - s % nx) ** 2 + ((i / nx | 0) - (s / nx | 0)) ** 2; if (e < bd) { bd = e; b = i; } } return b; }
  function seen(x0, z0, x1, z1) { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(l / (CELL * .4)); for (let i = 0; i <= n; i++) if (W.G.g[cellOf(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n)]) return false; return true; }
  function route(x, z, goal) { // A* mit Binärheap, danach Wegpunkte glätten
    const { g, nx, nz } = W.G, s = snap(x, z); if (s < 0 || goal < 0) return []; const D = new Float32Array(g.length).fill(1e9), from = new Int32Array(g.length).fill(-1), done = new Uint8Array(g.length), heap = [], F = new Float32Array(g.length), gx = goal % nx, gz = goal / nx | 0;
    const h = c => { const a = Math.abs(c % nx - gx), b = Math.abs((c / nx | 0) - gz); return Math.max(a, b) + .414 * Math.min(a, b); };
    const push = c => { let i = heap.push(c) - 1; while (i) { const p = (i - 1) >> 1; if (F[heap[p]] <= F[heap[i]]) break;[heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const r = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let i = 0; for (; ;) { let a = 2 * i + 1; if (a >= heap.length) break; if (a + 1 < heap.length && F[heap[a + 1]] < F[heap[a]]) a++; if (F[heap[i]] <= F[heap[a]]) break;[heap[a], heap[i]] = [heap[i], heap[a]]; i = a; } } return r; };
    D[s] = 0; F[s] = h(s); push(s);
    while (heap.length) { const c = pop(); if (c == goal) break; if (done[c]) continue; done[c] = 1; const cx = c % nx, cz = c / nx | 0; for (let dz = -1; dz < 2; dz++) for (let dx = -1; dx < 2; dx++) { if (!dx && !dz) continue; const x2 = cx + dx, z2 = cz + dz; if (x2 < 0 || z2 < 0 || x2 >= nx || z2 >= nz) continue; const e = z2 * nx + x2; if (g[e] || done[e] || dx && dz && (g[cz * nx + x2] || g[z2 * nx + cx])) continue; const q = D[c] + (dx && dz ? 1.414 : 1); if (q < D[e] - 1e-4) { D[e] = q; from[e] = c; F[e] = q + h(e); push(e); } } }
    if (D[goal] > 1e8) return []; const raw = []; for (let c = goal; c >= 0; c = from[c]) raw.unshift(cen(c)); const out = []; let a = [x, z], i = 0; if (W.G.g[cellOf(x, z)]) { out.push(raw[0]); a = raw[0]; }
    while (i < raw.length - 1) { let j = raw.length - 1; while (j > i + 1 && !seen(a[0], a[1], raw[j][0], raw[j][1])) j--; out.push(raw[j]); a = raw[j]; i = j; } return out;
  }

  // ================= Figuren: Verhalten =================
  // Jede Figur hat einen Plan aus Schritten: { s: Platz (leer = hier bleiben), a: Bewegung, d: Dauer, bild: je Bild, an/ab: Anfang/Ende, hand: Gegenstand beim Gehen }
  const WORK = () => window.Arbeit, platz = art => W.plaetze.find(p => p.art == art && p.ok), fest = f => !!(f.sitzt || f.karte || f.hockt || f.dieb);
  const besetzt = () => WORK().FOLGE.filter(a => { const r = WORK().ART[a].role; return r ? (st.staff || [])[r - 1] | 0 : W.loc > 0; }).join();
  const lagen = {}; // je Standort: einmal gefundene Plätze bleiben, wo sie sind
  function moebel() { // Arbeitsplätze der eingestellten Leute aufstellen, solange Platz ist
    for (const p of W.plaetze) WORK().weg(p); W.plaetze = []; W.moebelKey = besetzt(); const L = lagen[W.loc] = lagen[W.loc] || {}, rk = W.racks.map(r => { const s = Math.abs(Math.sin(r.ry)) > .5; return { x: r.x, z: r.z, w: s ? W.R.d : W.R.w, d: s ? W.R.w : W.R.d }; });
    const vorn = W.racks.map(r => { const s = Math.abs(Math.sin(r.ry)) > .5, q = W.R.d / 2 + .5; return { x: r.x + Math.sin(r.ry) * q, z: r.z + Math.cos(r.ry) * q, w: s ? 1 : W.R.w, d: s ? W.R.w : 1 }; }), bl = [...(W.def.blocks || []), ...rk, ...tuerFrei(), ...(W.fus ? [{ ...W.fus, w: 7, d: 7 }] : []), ...(W.cat && W.cat.y < .3 ? [{ x: W.cat.x, z: W.cat.z, w: .6, d: .6 }] : [])];
    grid(); const da = () => W.spots.filter(s => s.rack).length, n0 = da();
    for (const art of W.moebelKey.split(',').filter(Boolean)) {
      if (W.plaetze.length >= [0, 2, 3, 5, 7][W.loc]) break; // kleine Räume nicht zustellen
      const A = WORK().ART[art], o = { art, A, p: null, roll: 0, still: 0 }, C = L[art] ? [L[art]] : WORK().suche(art, W.size, bl, vorn, W.plaetze.map(p => p.p), W.mid); if (!C.length) { L[art] = null; continue; }
      let gut = null; for (const p of C.slice(0, 7)) { o.p = p; o.spot = null; W.plaetze.push(o); grid(); if (o.ok && da() >= n0 && W.plaetze.every(q => q.ok)) { gut = p; break; } W.plaetze.pop(); }
      if (!gut) { grid(); continue; } L[art] = gut;
      Object.assign(o, WORK().build(art), { A, art }); o.group.position.set(gut.x, 0, gut.z); o.group.rotation.y = gut.ry; root.add(o.group); o.group.updateMatrixWorld(true);
    }
    pruefling();
  }
  function pruefling() { // auf dem Prüfstand läuft die beste Karte aus dem Raum
    const p = W.plaetze.find(p => p.halter); if (!p) return; const t = W.slots.reduce((a, s) => Math.max(a, s.t), -1); if (p.karte === t) return; p.karte = t; for (const m of [...p.halter.children]) { p.halter.remove(m); m.dispose(); }
    if (t >= 0) { const m = new T.InstancedMesh(getCard(t, W.lod ? 1 : 0), rigMat, 1); m.setMatrixAt(0, new T.Matrix4()); m.instanceColor = new T.InstancedBufferAttribute(new Float32Array([1, 1, 1]), 3); m.frustumCulled = false; p.halter.add(m); }
  }
  function platzTick(dt) { // Stühle rollen mit, Lüfter laufen, stehen aber still, solange jemand daran schraubt
    WORK().tick(dt); for (const p of W.plaetze) {
      if (p.stuhl) p.stuhl.position.z = -.87 + .7 * smooth(p.roll); if (p.rotoren) { p.v = (p.v || 0) + ((p.still ? 0 : luft) - (p.v || 0)) * damp(1.6, dt); for (const r of p.rotoren) r.rotation.z += p.v * dt; } if (p.tasse && p.tasse.visible && (p.kaffee -= dt) < 0) p.tasse.visible = false;
    }
  }

  // ----- Echte Karten aus dem Rack nehmen -----
  const ausGeo = {}, stillGeo = t => ausGeo[t] || (ausGeo[t] = (() => { const g = getCard(t, 0).clone(), a = g.attributes.fx.array; for (let i = 2; i < a.length; i += 4) a[i] = a[i] > 3.5 ? 4 : 0; return g; })()); // dieselbe Karte, stromlos: Lüfter stehen, Licht aus, Foto der Vorderseite bleibt
  function kartenplatz(f) { // eine gesteckte Karte in bequemer Höhe samt Standplatz davor
    const S = W.slots.filter(s => s.t >= 0 && !s.weg && s.im && s.pop == 1 && W.racks[s.r].spot && W.racks[s.r] != W.fault && !W.keys.has('r' + s.r) && s.m.elements[13] > .65 && s.m.elements[13] < 1.5); if (!S.length) return null;
    for (let n = 0; n < 6; n++) { const s = pick(S), r = W.racks[s.r], x = s.m.elements[12], q = W.R.d / 2 + .46, sn = Math.sin(r.ry), cs = Math.cos(r.ry), X = r.x + cs * x + sn * q, Z = r.z - sn * x + cs * q, c = snap(X, Z), p = cen(c); if (Math.hypot(p[0] - X, p[1] - Z) < .24) return { slot: s, spot: { key: 'r' + s.r, c, x: X, z: Z, ry: r.ry + PI, rack: r, frei: true } }; } return null;
  }
  function lass(f) { const k = f.karte; if (!k) return; k.obj.parent && k.obj.parent.remove(k.obj); k.obj.dispose(); k.s.weg = false; if (W && W.racks[k.s.r]) W.dirty[k.s.r] = true; f.karte = null; f.halt && W.keys.delete(f.halt); f.halt = null; }
  const amRack = k => k.ort.multiplyMatrices(W.racks[k.s.r].m, k.s.m);
  function greife(f, s) { // Karte s in die Hände von f, der Platz im Rack ist danach leer
    const S = STYLE[s.t] || {}, obj = new T.InstancedMesh(stillGeo(s.t), rigMat, 1); obj.setMatrixAt(0, new T.Matrix4()); obj.instanceColor = new T.InstancedBufferAttribute(new Float32Array([1, 1, 1]), 3); obj.frustumCulled = false; obj.castShadow = true; obj.matrixAutoUpdate = false; f.P.mesh.add(obj); s.weg = true; W.dirty[s.r] = true; return f.karte = { s, t: s.t, obj, ort: new T.Matrix4(), k: 0, an: 0, b: (S.w || .6) / 2, y: s.m.elements[13] };
  }
  function raus(f, s) { // Karte greifen, lösen, herausziehen
    if (!f.karte) { if (!f.P.mesh || s.t < 0 || s.weg) { f.plan = []; f.dur = 0; return; } greife(f, s); f.halt = 'r' + s.r; W.keys.add(f.halt); }
    const k = f.karte, t = f.t; amRack(k); k.weg = .28; k.an = smooth(t / .7); k.k = smooth((t - 1.3) / 1.5); if (t > .8 && t < 1.3) { k.ort.multiply(SM.makeTranslation(Math.sin(t * 34) * .004, 0, 0)); }
  }
  function rein(f) { const k = f.karte; if (!k) return; amRack(k); k.y = k.s.m.elements[13]; k.weg = .28; k.k = 1 - smooth((f.t - .2) / 1.7); k.an = 1 - smooth((f.t - 2.1) / .5); if (f.t > 2 && k.s.weg) { k.s.weg = false; k.obj.visible = false; const r = W.racks[k.s.r]; W.dirty[k.s.r] = true; if (!still) r.v += .5; } }
  function pruefen(f) { const k = f.karte; if (!k) return; k.k = 1; k.an = 1; k.dreh = Math.sin(clamp(f.t / f.dur, 0, 1) * PI * 2) * .75; }
  const BM = new T.Matrix4(), BX1 = new T.Vector3(-1, 0, 0), BY1 = new T.Vector3(0, 0, 1), BZ1 = new T.Vector3(0, 1, 0);
  function bankOrt(k, p) { const e = V2.setFromMatrixScale(k.s.m).x; BM.makeBasis(BX1, BY1, BZ1).scale(V1.set(e, e, e)).setPosition(p.ort[0], p.ort[1] + .05 * e, p.ort[2]); k.ort.multiplyMatrices(p.group.matrix, BM); k.y = p.ort[1]; k.weg = .1; k.dreh = 0; }
  const legen = p => f => { const k = f.karte; if (!k) return; bankOrt(k, p); k.k = 1 - smooth(f.t / 1.1); k.an = 1 - smooth((f.t - 1.15) / .4); };
  const liegt = p => f => { const k = f.karte; if (k) { bankOrt(k, p); k.k = k.an = 0; } };
  const nehmen = p => f => { const k = f.karte; if (!k) return; bankOrt(k, p); k.an = smooth(f.t / .5); k.k = smooth((f.t - .55) / 1); };
  function tausch(f, bank) { // Karte ausbauen, prüfen oder an der Werkbank richten, wieder einbauen
    const q = kartenplatz(f); if (!q) return null; const s = q.spot, L = [{ s, a: 'karte', d: 3, bild: f => raus(f, q.slot) }];
    if (bank) L.push({ s: bank.spot, a: 'karte', d: 1.7, bild: legen(bank) }, { a: 'werk', d: rnd(9, 15), bild: liegt(bank) }, { a: 'karte', d: 1.7, bild: nehmen(bank) }); else L.push({ a: 'karte', d: rnd(3.5, 5), bild: pruefen });
    L.push({ s, a: 'karte', d: 2.8, bild: rein, ab: lass }); if (Math.random() < .5) L.push({ a: 'screw', d: rnd(3, 5) }); return L;
  }

  // ----- Bausteine der Pläne -----
  const freie = () => W.spots.filter(s => !W.keys.has(s.key)), rackspot = f => pick(freie().filter(s => s.rack && s != f.spot && s.rack.n)) || pick(freie().filter(s => s.rack));
  const station = (f, ...a) => pick(freie().filter(s => !s.rack && s != f.spot && a.includes(s.act)));
  function sitzen(f, p, lang, tel) { // hinsetzen, heranrollen, arbeiten, umsehen, vielleicht telefonieren, aufstehen
    if (!p || W.keys.has(p.spot.key) && f.key != p.spot.key) return null; const roll = z => f => { p.roll = clamp(p.roll + (z ? 1 : -1) * dtF / .95, 0, 1); }, L = [{ s: p.spot, a: 'setzen', an: f => { f.sitzt = p; } }]; let t = lang;
    while (t > 0) { const d = Math.min(t, rnd(11, 20)); L.push({ a: 'sitzen', d, bild: roll(1) }); t -= d; if (t > 4) L.push(tel && Math.random() < .4 ? { a: 'sitztel', d: rnd(7, 12), bild: roll(1) } : { a: 'sitzschau', bild: roll(1) }); }
    L.push({ a: 'sitzen', d: 1, bild: roll(0) }, { a: 'aufstehen', ab: f => { f.sitzt = null; p.roll = 0; } }); return L;
  }
  function neben(f, o) { // freier Stehplatz neben jemandem, mit Blick zu ihm oder ihr
    for (const w of [1.75, -1.75, 2.2, -2.2, 1.3, -1.3]) for (const r of [.95, 1.2]) { const x = o.x + Math.sin(o.ry + w) * r, z = o.z + Math.cos(o.ry + w) * r, c = snap(x, z), p = cen(c); if (Math.hypot(p[0] - x, p[1] - z) > .16 || W.figs.some(q => q != f && q != o && Math.hypot(q.x - x, q.z - z) < .6)) continue; return { key: 'n' + f.type + '_' + f.seed, c, x: p[0], z: p[1], ry: Math.atan2(o.x - p[0], o.z - p[1]) }; } return null;
  }
  const bei = (f, wer, a, d, hand) => { const o = pick(W.figs.filter(q => q != f && !q.dieb && q.act != 'walk' && !q.out && !(q.karte && q.karte.an) && (!wer || wer(q)))), s = o && neben(f, o); return s && { s, a, d, hand, bei: o }; };
  function helfen(f) { // Praktikant geht jemandem zur Hand
    const o = pick(W.figs.filter(q => q != f && !q.dieb && q.type && q.act != 'walk' && !q.out)); if (!o) return null; const s = neben(f, o); if (!s) return null;
    if (o.sitzt && o.sitzt.tasse && !o.sitzt.tasse.visible && Math.random() < .6) { const k = station(f, 'drink'); return [...(k ? [{ s: k, a: 'idle', d: 2.5 }] : []), { s, a: 'idle', d: 1.1, hand: 'cup', bei: o, ab: () => { if (o.sitzt) { o.sitzt.tasse.visible = true; o.sitzt.kaffee = 90; } } }, { a: 'rede', d: rnd(4, 6), bei: o }]; }
    if (['screw', 'werk', 'hockschraub', 'repair'].includes(o.act)) return [{ s, a: 'screw', d: rnd(5, 8), bei: o }, { a: 'notiz', d: rnd(4, 7), hand: 'block', bei: o }]; return [{ s, a: 'rede', d: rnd(3, 5), hand: 'block', bei: o }, { a: 'notiz', d: rnd(6, 10), bei: o }];
  }
  const runde = f => { let b = null, bd = 0; for (let i = 0; i < 9; i++) { const c = Math.random() * W.G.g.length | 0; if (W.G.g[c]) continue; const p = cen(c), d = Math.hypot(p[0] - f.x, p[1] - f.z) - (W.plaetze.some(q => Math.hypot(q.p.x - p[0], q.p.z - p[1]) < 1.3) ? 9 : 0); if (d > bd) { bd = d; b = { key: 'w' + f.type + '_' + f.seed, c, x: p[0], z: p[1], ry: Math.atan2(W.mid.x - p[0], W.mid.z - p[1]) }; } } return b; };
  const kaffee = f => { const s = station(f, 'drink'); return s && [{ s, a: 'drink', d: rnd(7, 11) }]; };
  const amR = (f, a, d, hand) => { const s = rackspot(f); return s && [{ s, a, d, hand }]; };
  const DIEB = 11, JOB = [ // je Figur: [Gewicht, Tätigkeit]
    f => [[5, () => tausch(f)], [3, () => sitzen(f, platz('ich'), rnd(24, 40))], [2, () => amR(f, 'tablet', rnd(5, 8), 'tablet')], [1, () => amR(f, 'screw', rnd(5, 8))], [.7, () => kaffee(f)]],
    f => [[4, () => amR(f, 'notiz', rnd(6, 10), 'block')], [5, () => helfen(f)], [1.5, () => { const s = station(f, 'inspect', 'type'); return s && [{ s, a: 'notiz', d: rnd(5, 8), hand: 'block' }]; }], [.6, () => kaffee(f)]],
    f => [[7, () => tausch(f, platz('bank'))], [1.5, () => amR(f, 'screw', rnd(6, 9))], [.6, () => kaffee(f)]],
    f => [[6, () => sitzen(f, platz('test'), rnd(28, 48))], [2, () => amR(f, 'tablet', rnd(6, 9), 'tablet')], [1.5, () => tausch(f)], [.5, () => kaffee(f)]],
    f => { const p = platz('kuehl'), zu = z => () => { if (p) p.still = z; }; return [[5, () => p && !W.keys.has(p.spot.key) && (Math.random() < .6 ? [{ s: p.spot, a: 'hocken', an: f => { f.hockt = 1; zu(1)(); } }, { a: 'hockschraub', d: rnd(9, 15) }, { a: 'hochkommen', ab: f => { f.hockt = 0; zu(0)(); } }, { a: 'gauge', d: rnd(3, 5) }] : [{ s: p.spot, a: 'screw', d: rnd(8, 13), an: zu(1), ab: zu(0) }, { a: 'gauge', d: rnd(3, 5) }])], [3, () => amR(f, 'dust', rnd(5, 8))], [2.5, () => amR(f, 'gauge', rnd(5, 8))], [.6, () => kaffee(f)]]; },
    f => [[8, () => sitzen(f, platz('trade'), rnd(40, 70), 1)], [1.2, () => { const s = runde(f); return s && [{ s, a: 'phone', d: rnd(8, 13), hand: 'phone' }]; }], [.6, () => kaffee(f)]],
    f => { const p = platz('strom'); return [[5, () => p && !W.keys.has(p.spot.key) && [{ s: p.spot, a: 'gauge', d: rnd(5, 8) }, { a: 'screw', d: rnd(6, 10) }, { a: 'gauge', d: rnd(3, 5) }]], [3, () => amR(f, 'gauge', rnd(5, 8))], [1, () => amR(f, 'plan', rnd(6, 9), 'plan')], [.6, () => kaffee(f)]]; },
    f => [[4, () => sitzen(f, platz('wache'), rnd(25, 45))], [5, () => { const s = runde(f); return s && [{ s, a: 'umsehen' }, ...(Math.random() < .4 ? [{ a: 'radio', d: rnd(5, 8) }] : [])]; }], [.4, () => kaffee(f)]],
    f => [[5, () => sitzen(f, platz('chefin'), rnd(28, 45), 1)], [2.5, () => { const x = bei(f, q => q.type, 'rede', rnd(5, 8), 'clip'); return x && [x, { a: 'clip', d: rnd(4, 7), bei: x.bei }]; }], [2, () => amR(f, 'clip', rnd(5, 8), 'clip')], [.8, () => { const s = runde(f); return s && [{ s, a: 'phone', d: rnd(7, 11), hand: 'phone' }]; }], [.5, () => kaffee(f)]],
    f => [[7, () => sitzen(f, platz('makler'), rnd(35, 60), 1)], [2.5, () => { const s = runde(f); return s && [{ s, a: 'phone', d: rnd(9, 15), hand: 'phone' }]; }], [1.5, () => amR(f, 'tablet', rnd(5, 8), 'tablet')], [1.2, () => kaffee(f)]] // KI-Makler: verhandelt am Telefon, schaut nach, wie weit die Karten sind
  ];
  function neuerPlan(f) { if (W.alarm > .3) { const p = gaffen(f); if (p) return p; } const L = (JOB[f.type] || JOB[0])(f).map(x => [Math.random() ** (1 / x[0]), x[1]]).sort((a, b) => b[0] - a[0]); for (const [, k] of L) { const p = k(); if (p && p.length) return p; } const s = runde(f); return s ? [{ s, a: 'umsehen' }] : [{ a: 'idle', d: 4 }]; }
  function crew(few) { // sichtbare Besetzung
    if (!W.cast || !few || W.castKey != W.staffKey) { W.castKey = W.staffKey; casting(); } const out = [0, ...W.cast]; let room = few || 99; W.more1 = false; const have = W.figs.filter(f => !f.dieb).map(f => f.type);
    for (const t of new Set([...out, ...have])) { let a = out.filter(x => x == t).length, b = have.filter(x => x == t).length; while (b < a) { const da = W.figs.filter(f => !f.dieb).length; if (!room-- || da > W.cast.length) { W.more1 = da <= W.cast.length; return; } spawn(t, b++); } while (b > a) { const i = W.figs.map(f => f.type).lastIndexOf(t), f = W.figs[i]; if (f.out) break; drop(f); b--; } }
  }
  const drop = f => { lass(f); if (f.sitzt) f.sitzt.roll = 0; f.key && W.keys.delete(f.key); f.P.dispose(); W.figs.splice(W.figs.indexOf(f), 1); };
  // Wer ist gerade hier? Nur so viele, wie gemütlich hineinpassen, die anderen arbeiten an anderen Standorten.
  const CROWD = [3, 3, 4, 5, 6, 6, 7, 8, 8, 9, 9], crewPool = () => { const n = (st.staff || []).slice(0, E.STAFF.length).map(x => x | 0), p = []; for (let k = 0; k < 4; k++) { const l = []; n.forEach((x, i) => x > k && l.push(i + 1)); for (let i = l.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[l[i], l[j]] = [l[j], l[i]]; } p.push(...l); } return p; };
  function casting() {
    const pool = crewPool(), max = (CROWD[W.loc] || 16) - 1, old = W.cast || [], was = W.was, out = [], take = t => { const i = pool.indexOf(t); if (i >= 0 && out.length < max) { pool.splice(i, 1); out.push(t); } };
    if (was) for (const t of new Set(pool)) if (!was.has(t)) take(t); W.was = new Set([...pool, ...out]); old.forEach(take); while (pool.length && out.length < max) take(pool[0]); W.cast = out;
  }
  function relief() { // Schichtwechsel: jemand geht, jemand anderes kommt
    W.swap = rnd(35, 70); if (W.fault || W.figs.some(f => f.out)) return; const free = crewPool(); for (const t of W.cast) free.splice(free.indexOf(t), 1); const a = free.filter(t => !W.cast.includes(t)), t = pick(a.length ? a : free), f = pick(W.figs.filter(f => f.type && f.act != 'repair' && f.type != t && !fest(f))); if (!t || !f) return;
    W.cast.splice(W.cast.indexOf(f.type), 1, t); f.out = 1; frei(f); go(f, W.door, 'wave');
  }
  const farFig = was => ch / (2 * TANF * cur.d) < (was ? 50 : 44); // Bildpunkte je Meter
  function spawn(type, seed) {
    const free = W.spots.filter(s => !W.keys.has(s.key)), s = W.t0 && W.door || (type == 0 && free.find(q => q.rack)) || pick(free.length ? free : W.spots); if (!s || !PEOPLE()) return; const few = farFig(), Q = PEOPLE().make({ role: type, seed, lod: few ? 1 : 0, loc: W.loc, still });
    const f = { type, seed, few, P: Q, mesh: Q.group, x: s.x, z: s.z, ry: s.ry, v: 0, w: 0, path: [], act: null, t: 0, dur: 0, sp: rnd(.93, 1.1), pop: W.t0 ? 0 : 1, stuck: 0, ghost: 0 };
    root.add(Q.group); W.figs.push(f); f.plan = []; if (W.t0 && W.tuer) { f.x = W.tx; f.z = W.tz + 1.5; f.ry = PI; f.plan = [{ s: W.door, a: 'umsehen', d: .5 }]; next(f); f.path = [[W.tx, W.tz + .5], [W.tx, W.door.z]]; f.quer = 1; return; } if (W.t0) next(f); else { // beim Betreten sind alle schon bei der Arbeit
      f.spot = s; f.plan = neuerPlan(f); const e = f.plan[0]; if (e.s) { if (e.s != s) { f.x = e.s.x; f.z = e.s.z; } f.spot = e.s; f.ry = e.s.ry; f.key = e.s.key; W.keys.add(f.key); }
      f.plan.shift(); if (e.a == 'setzen') { f.sitzt = e.s.platz; f.sitzt.roll = 1; const q = f.plan.shift(); q.d = rnd(5, q.d); tu(f, q); } else tu(f, e); for (let i = 0; i < 8; i++) show(f, .05); }
    if (W.t0) for (let i = 0; i < 8; i++) part(f.x, .9, f.z, { k: STAR, c: '#fff3b0', s: .2 * big(), l: .7, vx: rnd(-1.4, 1.4), vy: rnd(0, 2), vz: rnd(-1.4, 1.4), g: 2 });
  }
  function go(f, s, act, run) { f.key && f.key != f.halt && W.keys.delete(f.key); f.key = s.key; W.keys.add(s.key); f.spot = s; f.todo = act; f.run = run; f.path = route(f.x, f.z, s.c); f.path.push([s.x, s.z]); f.act = 'walk'; f.stuck = f.ghost = 0; }
  function tu(f, e) { f.step = e; f.todo = e.a; if (e.s) go(f, e.s, e.a); else start(f); }
  function frei(f) { // alles weglegen, aufstehen, Plan vergessen
    lass(f); if (f.sitzt) { f.sitzt.roll = 0; f.sitzt = null; } if (f.type == 4) for (const p of W.plaetze) p.still = 0; f.hockt = 0; f.plan = []; f.step = null; }
  function next(f) { const e = f.step; f.step = null; if (e && e.ab) e.ab(f); if (!f.plan || !f.plan.length) f.plan = neuerPlan(f); tu(f, f.plan.shift()); }
  function start(f) { const e = f.step; f.act = f.out && !f.quer ? 'wave' : f.todo || 'screw'; f.t = 0; if (f.dieb) { f.dur = 1e9; return; } f.dur = e && e.a == f.act && e.d || PEOPLE().dur(f.type, f.act) || rnd(4.5, 8); if (f.act == 'repair') f.dur = 1e9; if (f.act == 'cheer') f.dur = 2; if (f.out) f.dur = f.quer ? .05 : Math.min(f.dur, 3); if (e && e.an) e.an(f); }
  let dtF = 0;
  function figLod() { // außer Sicht gar nicht, die nächsten sechs fein, alle weiteren einfach
    FR.setFromProjectionMatrix(RM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const L = []; for (const f of W.figs) { SPH.center.set(f.x, .9, f.z); SPH.radius = 1.5; f.mesh.visible = FR.intersectsSphere(SPH); f.far = cam.position.distanceTo(SPH.center); if (f.mesh.visible) L.push(f); }
    L.sort((a, b) => a.far - b.far).forEach((f, i) => { const l = i > ({ niedrig: 1, mittel: 3 }[gfxWant.preset] || 5) || farFig(f.few); if (l != f.few) { f.few = l; f.P.setLod(l); } });
  }
  function figTick(dt) {
    dtF = dt; safe('plaetze', () => platzTick(dt)); safe('diebe', () => diebTick(dt)); safe('tuer', () => tuerTick(dt));
    if (frame % 6 == 0) figLod();
    if (W.fault && !W.figs.some(f => f.todo == 'repair' || f.act == 'repair') && W.fault.spot) { // nächste Figur, Technikerin bevorzugt
      const s = W.fault.spot; let b = null, bd = 1e9; for (const f of W.figs) { if (fest(f)) continue; const d = Math.hypot(f.x - s.x, f.z - s.z) * (f.type == 2 ? .4 : 1); if (d < bd) { bd = d; b = f; } } if (!b) { const f = W.figs.find(f => f.sitzt && f.act != 'aufstehen'); if (f) steh(f); } else { for (const f of W.figs) if (f != b && f.spot == s && !fest(f)) next(f); b.bang = 1; frei(b); part(b.x, 2, b.z, { k: STAR, c: '#ff5a3c', s: .4, l: .6 }); go(b, s, 'repair', true); W.keys.add(s.key); }
    }
    if (W.figs.length > 1 && !BANDE && (W.swap -= dt) < 0) relief();
    for (const f of [...W.figs]) {
      f.t += dt; if (!W.fault && (f.act == 'repair' || f.act == 'walk' && f.todo == 'repair')) { f.todo = 'cheer'; start(f); }
      if (f.quer && !f.dieb && !f.out && f.z < W.tz - .4) f.quer = 0; if (f.act == 'walk') { if (!f.path.length) start(f); else walk(f, dt); }
      else {
        const l = Math.hypot(f.spot.x - f.x, f.spot.z - f.z), m = Math.min(l, .07 * dt); if (l > .001) { f.x += (f.spot.x - f.x) / l * m; f.z += (f.spot.z - f.z) / l * m; } f.v = 0; // den letzten Zentimeter unmerklich
        const e = f.step, dreh = turn(f, f.out ? cur.yaw : e && e.bei && !e.bei.sitzt ? Math.atan2(e.bei.x - f.x, e.bei.z - f.z) : f.spot.ry, dt); if ((f.act == 'setzen' || f.act == 'karte' && !(f.karte && f.karte.k < 1 && f.t > .1) || f.act == 'hocken') && Math.abs(dreh) > .16 && f.t < .3) f.t = 0; // erst ausrichten, dann anfangen
        if (e && e.bild) e.bild(f); if (e && e.bei && !e.bei.dieb && (e.bei.act == 'walk' || e.bei.out)) f.dur = Math.min(f.dur, f.t + .8);
        if (f.t > f.dur) { if (f.out && !f.quer && W.tuer) { f.quer = 1; f.path = [[W.tx, W.tz - .5], [W.tx, W.tz + 1.9]]; f.spot = { x: W.tx, z: W.tz + 1.9, ry: 0 }; f.todo = 'idle'; f.act = 'walk'; } else if (f.out) { f.die = 1; if (f.pop <= .02) { drop(f); W.more1 = true; continue; } } else next(f); }
      }
      show(f, dt); if (f.mesh.visible) figFx(f);
    }
  }
  const steh = f => { if (f.sitzt && f.act != 'aufstehen' && f.plan.length > 2) { f.plan = f.plan.slice(-2); f.dur = 0; } }; // vom Platz aufstehen lassen
  const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
  function turn(f, a, dt, k = 5) { const e = wrapA(a - f.ry), w = clamp(e * k, -3.1, 3.1); f.w += (w - f.w) * damp(12, dt); f.ry += Math.abs(e) < .004 ? 0 : f.w * dt; return e; }
  function walk(f, dt) { // vorwärts in Blickrichtung, weich anlaufen und bremsen, Ecken ausrunden, anderen ausweichen
    const P = f.path; let p = P[0], dx = p[0] - f.x, dz = p[1] - f.z, l = Math.hypot(dx, dz), rem = l; for (let i = 1; i < P.length; i++) rem += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    if (P.length > 1 && (l < (f.quer ? .12 + f.v * .1 : .12) || l < .7 && seen(f.x, f.z, P[1][0], P[1][1]))) { P.shift(); return walk(f, dt); }
    if (P.length > 1 && l < .7) { const n = P[1], m = Math.hypot(n[0] - p[0], n[1] - p[1]) || 1, c = Math.min(.7 - l, m), X = p[0] + (n[0] - p[0]) / m * c, Z = p[1] + (n[1] - p[1]) / m * c; if (seen(f.x, f.z, X, Z)) { dx = X - f.x; dz = Z - f.z; } } // Blick um die Ecke
    let a = Math.atan2(dx, dz), slow = 1; const s = Math.sin(f.ry), c = Math.cos(f.ry); f.ghost -= dt;
    if (f.ghost < 0 && rem > .5) for (const o of W.figs) if (o != f && !(f.quer && o.dieb && f.z > W.tz - 1.8)) { // in der Tür drängeln sich die Diebe aneinander vorbei
      const ax = o.x - f.x, az = o.z - f.z, ah = ax * s + az * c, sd = ax * c - az * s; if (ah < -.05 || ah > 1.25 || Math.abs(sd) > .55) continue; const q = (sd >= -.06 ? -1 : 1) * (1 - Math.abs(sd) / .62) * (1.25 - ah) * .95, b = a + q; // rechts vorbei, außer der andere steht schon weit rechts
      if (!W.G.g[cellOf(f.x + Math.sin(b) * .45, f.z + Math.cos(b) * .45)]) a = b; else slow = Math.min(slow, .4); if (ah < .55 && Math.abs(sd) < .3) slow = Math.min(slow, o.act == 'walk' && W.figs.indexOf(o) < W.figs.indexOf(f) ? 0 : .5);
    }
    const e = turn(f, a, dt, f.run ? 8 : 5), top = f.tempo || (f.run ? 2.7 : clamp(1.26 * f.sp * (f.karte ? .88 : 1), 1.02, 1.4)), v = Math.min(top * slow * clamp(1.35 - Math.abs(e) * 1.2, 0, 1), Math.sqrt(2 * (f.run ? 3 : 1.3) * Math.max(0, rem - .02)) + .06), up = f.run ? 5 : 2.2; f.v += clamp(v - f.v, -up * 1.7 * dt, up * dt);
    let nx = f.x + Math.sin(f.ry) * f.v * dt, nz = f.z + Math.cos(f.ry) * f.v * dt; if (!f.quer && W.G.g[cellOf(nx, nz)] && !W.G.g[cellOf(f.x, f.z)] && !(P.length == 1 && f.spot && f.spot.frei)) { const q = f.v * dt * .7; if (!W.G.g[cellOf(nx, f.z)]) nz = f.z; else if (!W.G.g[cellOf(f.x, nz)]) nx = f.x; else { nx = f.x + dx / (Math.hypot(dx, dz) || 1) * q; nz = f.z + dz / (Math.hypot(dx, dz) || 1) * q; } }
    f.stuck = Math.hypot(nx - f.x, nz - f.z) < .15 * dt && Math.abs(e) < .5 ? f.stuck + dt : Math.max(0, f.stuck - dt); f.x = nx; f.z = nz; if (f.stuck > 1.2) { f.stuck = 0; f.ghost = 1.6; }
    if (P.length == 1 && (l < .05 || l < .16 && Math.abs(e) > 1)) P.shift();
  }
  const inHand = f => f.haul ? 'box' : f.dieb ? f.brech ? 'brech1' : '' : f.karte ? '' : f.todo == 'repair' ? 'wrench' : f.step && f.step.hand || (f.type == 7 ? 'radio' : f.type == 1 ? 'block' : '');
  function show(f, dt, ox = 0, oz = 0) {
    if (f.die) f.pop = Math.max(.01, f.pop - dt * 3); else if (f.pop < 1) f.pop = Math.min(1, f.pop + dt * 2.2); const e = f.pop - 1, g = f.P.group; { const q = f.sitzt ? .7 * smooth(f.sitzt.roll) : 0; g.position.set(f.x + Math.sin(f.ry) * q, 0, f.z + Math.cos(f.ry) * q); } g.rotation.y = f.ry; g.scale.setScalar(Math.max(.01, 1 + 2.7 * e ** 3 + 1.7 * e * e));
    f.P.update(dt, { act: f.act, t: f.act == 'walk' ? undefined : f.t, hold: f.karte ? f.act == 'werk' ? undefined : '' : f.act == 'walk' ? inHand(f) : f.act == 'idle' && f.step ? f.step.hand : undefined, karte: f.karte, leise: f.leise, flucht: f.flucht, hoch: f.hoch, sack: f.dieb && f.sack, breit: f.sitzt ? f.sitzt.A.breit : 0, maus: f.sitzt ? f.sitzt.A.maus : 0, look: f.act == 'wave' ? [cam.position.x + ox, cam.position.y * .4 + 1, cam.position.z + oz] : null });
  }
  function figFx(f) { // Funken, Staub und Glitzer zur Arbeit
    const t = f.t, s = Math.sin, A = f.act, rk = f.spot && f.spot.rack, near = (y, z) => { const r = rk, q = r ? W.R.d / 2 + z : .5; return r ? [f.x * .5 + (r.x + s(r.ry) * q) * .5 + s(r.ry) * .12, y, f.z * .5 + (r.z + Math.cos(r.ry) * q) * .5 + Math.cos(r.ry) * .12] : [f.x + s(f.ry) * .55, y, f.z + Math.cos(f.ry) * .55]; }, beat = q => { const k = Math.floor(f.t / q); if (k != f.k) { f.k = k; return k > 0; } };
    if (A == 'walk') { if (f.run && beat(.3)) part(f.x, .05, f.z, { k: PUFF, c: '#fff', s: .14, gr: 1, l: .4, a: .4, solid: 1, vy: .2 }); }
    else if (A == 'screw' || A == 'repair') { if (beat(A == 'repair' ? .35 : 1.7)) sparks(...near(1, .05), A == 'repair' ? 8 : 4); }
    else if (A == 'werk' || A == 'hockschraub') { if (beat(2.3)) sparks(f.x + s(f.ry) * .42, A == 'werk' ? .98 : .7, f.z + Math.cos(f.ry) * .42, 3); }
    else if (A == 'dust') { if (s(t * 3) > -.2 && beat(.14)) part(...near(1.2 + s(t * .9) * .1, .12), { k: PUFF, c: '#f5efe2', s: .13, gr: 2.2, l: .7, vx: rnd(-.5, .5), vy: rnd(.1, .6), vz: rnd(-.3, .5), a: .5, solid: 1 }); }
    else if (A == 'gauge') { if (beat(1.2)) part(...near(1.2, .1), { k: RING, c: '#7fe8ff', s: .12, gr: 2.5, l: .6, a: .9 }); }
    else if (A == 'drink') { if (beat(.6)) part(f.x + s(f.ry) * .32, 1.3, f.z + Math.cos(f.ry) * .32, { k: SOFT, c: '#fff', s: .1, gr: 1.5, l: 1, vy: .3, a: .3, solid: .6 }); }
    else if (A == 'sweep') { if (beat(.6)) part(f.x + s(f.ry) * .8 + rnd(-.25, .25), .06, f.z + Math.cos(f.ry) * .8 + rnd(-.25, .25), { k: PUFF, c: '#f0e6d2', s: .14, gr: 1.5, l: .7, vy: .25, a: .45, solid: 1 }); }
    else if (A == 'sleep') { if (beat(1.1)) part(f.x, 1.85, f.z, { k: ZZZ, c: '#bfe2ff', s: .2, gr: .9, l: 1.8, vy: .4, vx: .18, solid: .8 }); }
  }

  // ================= Diebe =================
  // Ein Überfall aus js/mod-coups.js als richtiger Einbruch. BANDE = { r: { tor: Sekunden, bis die Tür nachgibt, th: [{ z: 0 schleicht herein, 1 packt ein, 2 haut ab, 3 weg, 4 gefasst, t: Rest, T: Dauer je Abschnitt, w: so lange steht er Schmiere }], pol }, onTap(Nummer, x, y), ton(Name) }.
  // Hier wird nur gezeigt, was dort passiert: Einer hebelt die Tür auf, die anderen stehen Schmiere, dann schleichen sie zu den Racks vorn, stopfen Karte um Karte in ihre Taschen und rennen hinaus. f.ph = was der Dieb gerade tut
  let BANDE = null, wacheT = 0, sicht = null; const HEB = 1.25; // Takt des Brecheisens wie in js/people.js
  function diebe(r, onTap, loc, ton) { if (!r) { if (BANDE) BANDE = null; return; } if (BANDE && BANDE.r == r) return; BANDE = { r, th: r.th, onTap, loc, ton }; FIG.need('einbruch'); }
  const bande = () => BANDE && W.tuer && (BANDE.loc == null || BANDE.loc == W.loc) ? BANDE : null, klang = n => { if (BANDE && BANDE.ton && open > .5) BANDE.ton(n); }; // nur in dem Raum, der gerade überfallen wird
  // Der Blick geht zuerst an die Tür, danach auf den Weg zwischen Tür und Racks und am Ende zurück. Wer selbst schiebt oder zoomt, behält seinen Blick
  function blick(ph, pts) {
    if (gest && sicht) sicht.frei = 1; if (gest || fly || zoomer || open < .95 || locked() != W.loc) return; if (!sicht) sicht = { r: BANDE.r, a: { ...cur }, ph: -1, v: { ...cur } }; const S = sicht; if (S.frei || S.ph == ph) return;
    if (S.ph >= 0 && (Math.hypot(cur.x - S.v.x, cur.z - S.v.z) > 1 || Math.abs(cur.d / S.v.d - 1) > .05)) { S.frei = 1; return; }
    const v = pts ? fitPts(pts.map(p => new T.Vector3(...p)), YAW, 0) : S.a; if (pts) { v.x += org.x; v.z += org.z; v.d = clamp(v.d, dMin(), Math.max(S.a.d, 12)); } S.ph = ph; S.v = { ...v }; flyTo(S.v, { site: W.loc, T: 1.1 });
  }
  const kiste = (x0, x1, z0, z1) => [x0, x1].flatMap(x => [z0, z1].flatMap(z => [[x, 0, z], [x, 2.3, z]]));
  const RINGE = []; function ring(i) { // roter Kreis am Boden: diesen Dieb kann man antippen
    if (RINGE[i]) return RINGE[i]; const g = new T.PlaneGeometry(1, 1); g.rotateX(-PI / 2); const m = new T.Mesh(g, new T.MeshBasicMaterial({ map: ring.t || (ring.t = K.soft(128, [[0, 255, 60, 50, 40], [.7, 255, 60, 50, 60], [.8, 255, 70, 55, 255], [.93, 255, 70, 55, 255], [1, 255, 60, 50, 0]])), transparent: true, depthWrite: false })); m.visible = false; m.renderOrder = 3; scene.add(m); return RINGE[i] = m;
  }
  const platzVorTuer = j => j ? [W.tx + [-1.25, 1.75, -2.2][j - 1], W.tz + [.85, 1, 1.5][j - 1] + (OVER[W.loc] ? .5 : 0)] : [W.tx + .34, W.tz + .8], drin = () => [W.tx, W.tz - .55], draussen = () => [W.tx, W.tz + .6], fern = j => [W.tx + 2.4 + j * .5, W.tz + 7.5];
  const laenge = p => { let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l; };
  function geh(f, path, ry, todo, tempo, o = {}) { const e = path[path.length - 1]; f.path = path.map(p => [...p]); f.spot = { x: e[0], z: e[1], ry }; f.todo = todo; f.act = 'walk'; f.tempo = tempo; f.stuck = f.ghost = 0; f.quer = 1; f.leise = o.leise || 0; f.flucht = !!o.flucht; }
  const tue = (f, a) => { f.act = f.todo = a; f.t = 0; f.dur = 1e9; f.path = []; f.leise = 0; f.flucht = false; f.spot = { x: f.x, z: f.z, ry: f.ry }; };
  function beute(j) { // Rack für Dieb j: möglichst nah an der Tür, jeder ein anderes
    const L = []; W.racks.forEach((r, i) => {
      if (!r.spot || !r.n || r == W.fault) return; const S = W.slots.filter(s => s.r == i && s.t >= 0 && !s.weg && s.m.elements[13] > .35 && s.m.elements[13] < 1.7); if (!S.length) return;
      const m = S.reduce((a, s) => Math.abs(s.m.elements[13] - 1.05) + Math.abs(s.m.elements[12]) * .3 < Math.abs(a.m.elements[13] - 1.05) + Math.abs(a.m.elements[12]) * .3 ? s : a), x = m.m.elements[12], q = W.R.d / 2 + .5, sn = Math.sin(r.ry), cs = Math.cos(r.ry), X = r.x + cs * x + sn * q, Z = r.z - sn * x + cs * q, c = snap(X, Z), p = cen(c); if (Math.hypot(p[0] - X, p[1] - Z) > .3) return;
      const voll = W.figs.some(f => f.dieb && f.q && Math.hypot(f.q.x - X, f.q.z - Z) < 1.1); L.push({ r: i, c, x: X, z: Z, ry: r.ry + PI, l: Math.hypot(X - W.tx, Z - W.tz) + (voll ? 50 : 0) }); }); if (!L.length) return null;
    const N = L.sort((a, b) => a.l - b.l).slice(0, 12); for (const q of N) { const w = route(...drin(), q.c); q.l = (q.l > 49 ? 50 : 0) + (w.length ? laenge([drin(), ...w]) : 40); } // echter Weg, denn um lange Reihen muss man herumlaufen
    return N.sort((a, b) => a.l - b.l)[Math.min(N.length - 1, j ? 0 : 1)]; // der Erste geht ein Rack weiter
  }
  function naechste(f, weit) { // nächste Karte im selben Rack, bequem erreichbar
    if (!f.q) return null; const r = W.racks[f.q.r], sn = Math.sin(r.ry), cs = Math.cos(r.ry), x0 = (f.x - r.x) * cs - (f.z - r.z) * sn; let b = null, bd = 1e9; for (const s of W.slots) { if (s.r != f.q.r || s.t < 0 || s.weg) continue; const e = s.m.elements, d = Math.abs(e[12] - x0) * 1.4 + Math.abs(e[13] - 1.05) * .9; if ((weit || e[13] > .3 && e[13] < 1.75) && Math.abs(e[12] - x0) < .65 && d < bd) { bd = d; b = s; } } return b;
  }
  const zurueckstecken = f => { for (const s of f.beute || []) { s.weg = false; if (s.t >= 0 && !still) s.pop = 0; W.dirty[s.r] = true; } f.beute = []; };
  function karteWeg(f, rein) { const k = f.karte; if (!k) return; k.obj.parent && k.obj.parent.remove(k.obj); k.obj.dispose(); f.karte = null; f.beute.push(k.s); if (rein) f.sack.voll = Math.min(1, f.sack.voll + .22); }
  function packen(f, dt, q) { // Karte packen, daran rütteln, bis sie nachgibt, herausreißen, in die Tasche stopfen. Er nimmt genau so viele, wie nachher fehlen
    f.sack.boden = Math.min(1, f.sack.boden + dt * 3); f.pt += dt; const t = f.pt, k = f.karte; if (!k) {
      if (t < .28 || f.fertig || !f.P.mesh) return; const s = f.beute.length < q.k && naechste(f); if (!s) { f.fertig = 1; return; }
      const zeit = q.t + (q.z ? 0 : q.T[1]) - .5; f.pt = 0; greife(f, s); f.karte.zeit = q.z > 1 ? .15 : clamp(zeit / (q.k - f.beute.length) - 1.5, .15, 9); return; // die Zeit reicht für alle, darum wird bei wenigen länger gerüttelt
    }
    const h = k.zeit, u = t - h, p = t % .8; amRack(k); k.weg = .3; k.an = smooth(t / .24); if (u > 0) { k.k = smooth(u / .42); k.sack = smooth((u - .44) / .42); } else if (t > .3) { const z = p < .3 ? smooth(p / .3) : 1 - smooth((p - .3) / .12); k.k = z * .1; k.ort.multiply(SM.makeTranslation(Math.sin(t * 60) * .007 * z, 0, 0)); if (p > .3 && f.ru != Math.floor(t / .8)) { f.ru = Math.floor(t / .8); if (!still) W.racks[k.s.r].v += .4; } }
    if (u > .04 && !k.los) { k.los = 1; klang('co_reissen'); if (!still) W.racks[k.s.r].v += .8; for (let i = 0; i < 4; i++) part(f.x + Math.sin(f.ry) * .5, k.y, f.z + Math.cos(f.ry) * .5, { k: STAR, c: '#9fe4ff', s: .1 * big(), l: .3, vx: rnd(-1, 1), vy: rnd(.2, 1), vz: rnd(-1, 1), g: 3 }); }
    if (u > .5 && !k.mehr) { // in großen Hallen verschwindet bei jedem Griff gleich ein ganzer Stapel
      k.mehr = 1; const zeit = q.t + (q.z ? 0 : q.T[1]) + (q.z > 1 ? 0 : q.T[2] * .2), griffe = Math.max(1, Math.floor(zeit / 1.35)), n = Math.ceil((q.k - f.beute.length - 1) / griffe) - (q.k > 6 ? 0 : 1); for (let i = 0; i < Math.min(n, 9); i++) { const s = naechste(f, 1); if (!s) break; s.weg = true; W.dirty[s.r] = true; f.beute.push(s); }
    }
    if (u > .9) { karteWeg(f, 1); f.pt = 0; klang('co_stopfen'); }
  }
  function diebSpawn(j, el) { // el: Sekunden, seit die Tür offen ist (kleiner als 0: noch zu)
    const q = BANDE.th[j], p = el < q.w ? platzVorTuer(j) : drin(), Q = PEOPLE().make({ role: DIEB, seed: j, lod: 0, loc: W.loc, still }), f = { type: DIEB, dieb: j + 1, zug: 0, seed: j, few: false, P: Q, mesh: Q.group, x: p[0], z: p[1], ry: PI, v: 0, w: 0, path: [], act: 'idle', t: 0, dur: 1e9, sp: 1, pop: el < 0 ? .05 : 1, stuck: 0, ghost: 0, plan: [], sack: { boden: 0, voll: 0 }, beute: [], eile: rnd(.95, 1.1), pt: 0, ph: 'warten', tempo: 2, quer: 1 };
    root.add(Q.group); W.figs.push(f); f.spot = { x: f.x, z: f.z, ry: PI };
    if (el < 0) { const a = fern(j); f.x = a[0] - 1; f.z = a[1] - 2.6 + j * .7; f.brech = !j; f.ph = 'an'; geh(f, [[f.x, f.z], p], j ? 0 : PI, j ? 'ducken' : 'hebeln', 2.9, { leise: .7 }); }
    else if (el >= q.w) { f.q = beute(j); if (f.q && q.z) { f.x = f.q.x; f.z = f.q.z; f.ry = f.q.ry; tue(f, 'karte'); f.ph = 'pack'; f.sack = { boden: 1, voll: q.z == 1 ? 1 - q.t / q.T[1] : 1 }; } else if (f.q) { const w = route(...drin(), f.q.c), k = clamp((el - q.w) / (q.T[0] - q.w), 0, .8), i = Math.min(w.length - 1, Math.floor(k * w.length)); if (w[i]) { f.x = w[i][0]; f.z = w[i][1]; } schleich(f, q); } }
    else tue(f, 'ducken'); if (f.q) W.keys.add('r' + f.q.r); return f;
  }
  const frei2 = (x, z) => W.G.g[cellOf(x, z)] ? [W.tx, W.tz - 1] : [x, z];
  function schleich(f, q, los) { // durch die Tür und geduckt zum Rack, so schnell, dass es zeitlich passt
    f.ph = 'rein'; f.brech = 0; f.q = f.q || beute(f.dieb - 1); const vorn = f.z > W.tz - .3 ? [[f.x, f.z], draussen(), drin()] : [[f.x, f.z]], z = f.q || { x: W.tx, z: W.tz - 1.6, c: snap(W.tx, W.tz - 1.6), ry: PI }, w = [...vorn, ...route(...vorn[vorn.length - 1], z.c), [z.x, z.z]], l = laenge(w), v = clamp(l / Math.max(.8, q.t - 1), 1.3, 3.5);
    if (!los && !q.z && q.t - l / 1.45 > 4.2 && vorn.length > 1) { f.eilt = l / 1.45 + 1.6; f.ph = 'innen'; const a = f.dieb % 2 ? .45 : -.45; geh(f, [...vorn, frei2(W.tx + a, W.tz - 1.25)], PI, 'ducken', 1.4, { leise: 1 }); if (f.q) W.keys.add('r' + f.q.r); return; } if (f.q) W.keys.add('r' + f.q.r); geh(f, w, z.ry, 'karte', v, { leise: v > 3 ? .35 : v > 2.2 ? .6 : 1 });
  }
  const wegRaus = f => f.z > W.tz ? [[f.x, f.z], fern(f.dieb - 1)] : [[f.x, f.z], ...route(f.x, f.z, W.door.c), drin(), draussen(), fern(f.dieb - 1)];
  function aufbruch(el0) { // die Tür springt auf
    const U = W.tuer; U.kaputt = true; if (el0 > .6) { U.soll = U.stahl ? 0 : 1; U.auf = U.soll; W.alarm = 1; return; } U.hart = true; U.auf = Math.max(U.auf, .12); U.v = 7; U.soll = 1; U.zuT = .9; shake = still ? 0 : .55; shadeDirty = true; klang(U.stahl ? 'co_stahlauf' : 'co_tuerauf');
    for (let i = 0; i < 16; i++) part(W.tx + rnd(.25, .5), rnd(.8, 1.3), W.tz - .1, { k: SOFT, c: U.stahl ? (i % 2 ? '#fff2a0' : '#ffb02e') : pick(['#c79a63', '#8a5f38', '#e6c391']), s: rnd(.05, .11) * big(), l: rnd(.4, .9), vx: rnd(-1.6, .6), vy: rnd(.3, 2.4), vz: rnd(-3.2, -.6), g: 7, solid: 1 }); for (let i = 0; i < 6; i++) part(W.tx + rnd(-.4, .4), .1, W.tz + rnd(-.4, .4), { k: PUFF, c: '#d8d0c4', s: .3 * big(), gr: 1.6, l: .8, a: .5, solid: 1, vy: .4 }); aufruhr();
  }
  function gaffen(f) { // während des Überfalls arbeitet niemand: hinschauen, einer ruft an
    const L = W.figs.filter(q => q.dieb && q.zug < 3 && q.z < W.tz); if (!L.length || f.type == 7) return null; const o = L.sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))[0], ruft = BANDE && BANDE.r.pol > 0 && !W.figs.some(q => q != f && q.ruft); f.ruft = ruft; return [{ a: ruft ? 'phone' : Math.random() < .3 ? 'schreck' : 'idle', d: ruft ? 7 : rnd(1.6, 3), bei: o, ab: f => { f.ruft = 0; } }];
  }
  function aufruhr() { // alle fahren herum und schauen zur Tür
    const o = { x: W.tx, z: W.tz, ry: 0, dieb: 1 }; for (const f of W.figs) { if (f.dieb || f.out || f.type == 7) continue; const e = [{ a: 'schreck', d: 2.5, bei: o }]; if (f.sitzt) { if (f.act != 'aufstehen') { steh(f); f.plan.push(...e); } } else if (!f.hockt && !(f.karte && f.karte.an)) { frei(f); f.path = []; f.spot = { x: f.x, z: f.z, ry: f.ry, c: cellOf(f.x, f.z) }; f.plan = [{ a: 'idle', d: rnd(0, .5) }, ...e]; next(f); } }
  }
  function tuerTick(dt) {
    const U = W.tuer; if (!U) return; const B = bande(), r = B && B.r, L = W.figs.filter(f => f.dieb), an = r && !(r.tor > 0) && r.th.some(q => q.z < 3) ? 1 : 0; W.alarm += clamp(an - W.alarm, -dt * .8, dt * 4); U.alarm = W.alarm; if (W.alarm < .01 && !an) W.alarm = 0;
    const durch = W.figs.some(f => f.quer && Math.hypot(f.x - W.tx, f.z - W.tz) < 1.3 && f.act == 'walk' && (!f.dieb || U.kaputt && f.ph != 'an')); if (U.zuT > 0) U.zuT -= dt; if (!L.length && !r) U.kaputt = false;
    const soll = durch || U.zuT > 0 || U.kaputt && !U.stahl && L.length ? 1 : 0; if (soll != U.soll) { U.soll = soll; if (soll) U.hart = L.length > 0; } U.tick(now, dt); if (Math.abs(U.v) > .05) shadeDirty = true;
  }
  function diebTick(dt) {
    const B = bande(), r = B && B.r, th = B ? B.th : []; for (const m of RINGE) m.visible = false; if (sicht && (sicht.loc = sicht.loc === undefined ? W.loc : sicht.loc) != W.loc) sicht = null; if (!B && !W.figs.some(f => f.dieb)) { if (sicht) { blick(2); if (sicht.ph == 2 || sicht.frei) sicht = null; } return; }
    const zu = !!r && r.tor > 0, el = j => zu ? -r.tor : th[j].z ? 1e3 : th[j].T[0] - th[j].t; if (B && PEOPLE()) { if (!zu && !W.tuer.kaputt) aufbruch(Math.min(...th.map((q, j) => el(j)))); th.forEach((q, j) => { if (q.z < 3 && !W.figs.some(f => f.dieb == j + 1) && (!zu || r.tor < (B.t0 = B.t0 || r.tor) - j * .35)) diebSpawn(j, el(j)); }); }
    if (B && zu && r.tor > 1.5) blick(0, kiste(W.tx - 1.9, W.tx + 2.1, W.tz - .8, W.tz + 1.5)); else if (B && !zu && el(0) > 1.1 && W.figs.some(f => f.dieb && f.q)) { const Q = W.figs.filter(f => f.dieb && f.q).map(f => f.q); blick(1, kiste(Math.min(W.tx - 1.6, ...Q.map(q => q.x - 1)), Math.max(W.tx + 1.6, ...Q.map(q => q.x + 1)), Math.min(...Q.map(q => q.z - .8)), W.tz + 1.4)); }
    for (const f of W.figs.filter(f => f.dieb)) {
      const j = f.dieb - 1, q = th[j], z = q ? q.z : f.zug == 4 ? 4 : 3, war = f.zug; f.zug = z; const geht = f.act == 'walk';
      if (z == 4) {
        if (war != 4) { // gefasst: Tasche fällt, Karten springen zurück, Hände hoch
          karteWeg(f); zurueckstecken(f); f.sack.boden = 1; f.brech = 0; tue(f, 'ergeben'); f.ph = 'gef'; f.gef = 0; for (let i = 0; i < 10; i++) part(f.x, 1.2, f.z, { k: STAR, c: i % 2 ? '#ffd23f' : '#fff', s: rnd(.15, .3) * big(), l: rnd(.4, .8), vx: rnd(-1.6, 1.6), vy: rnd(.4, 2.2), vz: rnd(-1.6, 1.6), g: 3 });
          const g = W.figs.filter(g => !g.dieb && !g.out && !fest(g) && (g.type == 7 || g.type == 0) && Math.hypot(g.x - f.x, g.z - f.z) < 12).sort((a, b) => b.type - a.type)[0], s = g && f.z < W.tz - .3 && neben(g, f); if (g && s) { frei(g); g.plan = [{ a: 'rede', d: 3, bei: f }]; go(g, s, 'rede', true); g.step = null; }
        } f.gef += dt; if (f.ph == 'gef' && f.gef > 2.6) { f.ph = 'ab'; f.sack = null; geh(f, f.z > W.tz - .2 ? [[f.x, f.z], fern(j)] : [[f.x, f.z], ...route(f.x, f.z, W.door.c), drin(), draussen(), [W.tx + .5, W.tz + 3]], 0, 'ergeben', 1.35); f.hoch = 1; } // Hände oben, durch die Tür hinaus
        if (f.ph == 'ab' && (f.z > W.tz + 2.2 || f.gef > 16)) f.die = 1;
      } else if (z == 3) { if (f.ph != 'raus' && f.ph != 'flucht') { karteWeg(f); f.ph = 'flucht'; geh(f, wegRaus(f), 0, 'idle', 4.6, { flucht: 1 }); } f.ph = 'raus'; f.tempo = 4.6; f.aus = (f.aus || 0) + dt; if (f.z > W.tz + 4.5 || f.aus > 5) f.die = 1; }
      else if (zu) { // noch draußen
        if (f.ph == 'an' && !geht) f.ph = 'warten'; if (!j) { if (f.act == 'hebeln' && r.tor < .85) { f.act = f.todo = 'rammen'; f.t = 0; } else if (f.act == 'hebeln') { const n = Math.floor((f.t - .75) / HEB); if (n >= 0 && n != f.n) { f.n = n; W.tuer.ruck(1); klang('co_hebel'); shadeDirty = true; sparks(W.tx + .42, 1.12, W.tz + .12, 6); for (let i = 0; i < 4; i++) part(W.tx + .4, rnd(.9, 1.3), W.tz + .12, { k: SOFT, c: pick(['#c79a63', '#e6c391']), s: .06 * big(), l: rnd(.3, .6), vx: rnd(-.8, .8), vy: rnd(.3, 1.6), vz: rnd(.2, 1.6), g: 7, solid: 1 }); } } }
        else if (f.act == 'ducken' && f.t > 1.5) { f.act = f.todo = 'lauern'; f.t = 0; }
      } else if (f.ph == 'an' || f.ph == 'warten') { // die Tür ist offen: einer nach dem anderen hinein
        if (f.act == 'ducken' && f.t > 1.5) { f.act = f.todo = 'lauern'; f.t = 0; } if (f.vor === undefined) { f.q = f.q || beute(j); f.vor = f.q ? clamp((laenge([drin(), ...route(...drin(), f.q.c)]) + 2.5) / 2.4 + 1.6 - q.T[0] + q.w, 0, 9) : 0; } const e = el(j); if (e > Math.max(.3, q.w - f.vor + (j ? -.4 : .3)) || z) { if (f.act == 'lauern' || f.act == 'ducken' && f.t > .8) { f.act = f.todo = 'hoch'; f.t = 0; } else if (f.act != 'hoch' || f.t > .55) schleich(f, q); }
      } else if (f.ph == 'rein') { if (z && geht) f.tempo = Math.max(f.tempo, 2.9); if (!geht) { f.ph = 'pack'; f.pt = -.15; } } else if (f.ph == 'innen' && !geht) { // drinnen kurz hinhocken und umsehen
        if (f.act == 'ducken' && f.t > 1.1) { f.act = f.todo = 'lauern'; f.t = 0; } if (z || q.t < f.eilt) { if (f.act != 'hoch') { f.act = f.todo = 'hoch'; f.t = 0; } else if (f.t > .55) schleich(f, q, 1); } }
      if (z < 3 && f.ph == 'pack') {
        const w = f.weg || (f.weg = wegRaus(f)), l = laenge(w) - 4.5, zerr = W.tuer.stahl ? Math.min(q.T[2] * .55, 3.6 * W.tuer.stahl) : 0; const rest = q.t + (z < 1 ? q.T[1] : 0) + (z < 2 ? q.T[2] : 0), muss = rest < l / 3.7 + zerr + 1.1; if (f.pt < 0 || !f.zuT && (f.karte && f.pt > f.karte.zeit || !muss && (z < 2 || !f.fertig))) packen(f, dt, q); // so lange einpacken, bis es höchste Zeit ist
        else if (!f.zuT) { f.zuT = .01; karteWeg(f, 1); tue(f, 'karte'); f.spot.ry = f.q ? f.q.ry : f.ry; klang('co_zip'); } else if ((f.zuT += dt) > .45) { f.ph = 'flucht'; f.zerr = zerr; const v = clamp(l / Math.max(.8, rest - zerr - .2), 2.9, 5), out = zerr && f.z < W.tz, vorn = out && W.figs.filter(o => o != f && o.dieb && o.zerr && o.zug < 3).length; geh(f, out ? vorn ? [...w.slice(0, -3), [W.tx + (vorn % 2 ? -.75 : .8), W.tz - .95 - vorn * .25]] : w.slice(0, -2) : w, vorn ? (vorn % 2 ? .6 : -.6) : 0, out ? vorn ? 'umsehen' : 'zerren' : 'idle', v, { flucht: 1 }); }
        if (f.zuT) f.sack.boden = Math.max(0, f.sack.boden - dt * 2.6);
      } else if (z < 3 && f.ph == 'flucht' && !geht && f.zerr && f.act != 'idle') { // die Stahltür ist hinter ihnen zugefallen
        const n = Math.floor(f.t / .67); if (n != f.n && f.act == 'zerren') { f.n = n; W.tuer.ruck(.5); klang('co_zerren'); } if (q.t < 1.5) { f.ph = 'raus'; geh(f, [[f.x, f.z], ...(Math.abs(f.x - W.tx) > .3 ? [drin()] : []), draussen(), fern(j)], 0, 'idle', 4.4, { flucht: 1 }); W.tuer.v = 5; }
      }
      if (geht && f.act == 'walk' && !f.leise && !f.hoch && Math.floor(now / .3) != f.sch) { f.sch = Math.floor(now / .3); part(f.x, .05, f.z, { k: PUFF, c: '#fff', s: .16, gr: 1, l: .4, a: .4, solid: 1, vy: .2 }); }
      if (f.die && f.pop <= .02) { karteWeg(f); zurueckstecken(f); if (f.q) W.keys.delete('r' + f.q.r); drop(f); continue; }
      if (z < 3 && !zu && !f.die) { const m = ring(j), k = .95 + (still ? 0 : Math.sin(now * 6 + f.dieb) * .07); m.visible = true; m.position.set(f.x, .025, f.z); m.scale.setScalar(k * Math.min(1.7, big() ** .5)); }
    }
    if (B && !zu && (wacheT -= dt) < 0) { // Security läuft zum nächsten Dieb
      wacheT = 1.2; const g = W.figs.find(f => f.type == 7 && !f.out), L = W.figs.filter(f => f.dieb && f.zug < 3 && f.z < W.tz - .3); if (g && L.length) { if (g.sitzt) steh(g); else if (!fest(g)) { const o = L.sort((a, b) => Math.hypot(a.x - g.x, a.z - g.z) - Math.hypot(b.x - g.x, b.z - g.z))[0], s = Math.hypot(o.x - g.x, o.z - g.z) > 1.4 && neben(g, o); if (s) { g.plan = []; g.step = null; go(g, s, 'radio', true); } } }
    }
  }
  function diebHit(x, y) { // angetippter Dieb
    const B = bande(); if (!B || !B.onTap) return false; let b = null, bd = 1e9; for (const f of W.figs) if (f.dieb && f.zug < 3) { const p = scr(V1.set(f.x, 1.75, f.z)), a = [p[0], p[1]], q = scr(V2.set(f.x, 0, f.z)), t = clamp((y - a[1]) / Math.max(1, q[1] - a[1]), 0, 1), d = Math.hypot(a[0] + (q[0] - a[0]) * t - x, a[1] + (q[1] - a[1]) * t - y); if (d < Math.max(30, (q[1] - a[1]) * .4) && d < bd) { bd = d; b = f; } }
    if (!b) return false; safe('dieb', () => B.onTap(b.dieb - 1, x, y)); return true;
  }

  // ================= Katze =================
  // Modell aus js/katze.js (liegt, Schwanz um den Körper), Augen, Nase und Schnurrhaare kommen hier dazu
  function catGeo() {
    const D = window.KATZE, raw = k => Uint8Array.from(atob(D[k]), c => c.charCodeAt(0)), P = new Int16Array(raw('p').buffer), C = raw('c'), BW = raw('b'), I = new Uint16Array(raw('i').buffer), n = D.n, [, hy, hz] = D.kopf, [s1, s2, s3] = D.schwanz, N = [0, .112, .125];
    const defs = [['body', -1, 0, 0, 0], ['head', 0, ...N], ['tail1', 0, ...s1], ['tail2', 2, ...s2.map((v, i) => v - s1[i])], ['tail3', 3, ...s3.map((v, i) => v - s2[i])], ['open', 1, 0, hy - N[1], hz - N[2]], ['shut', 1, 0, hy - N[1], hz - N[2]]], B = new Builder(), A = (bone, sh, args, x, y, z, e = {}) => B[sh](...args, x, y + hy, z + hz, { ...e, bone });
    A(1, 'ball', [.0095, '#e8808a'], 0, -.0065, .0735, { s: [1.15, .72, .7], seg: 10 }); A(1, 'box', [.0022, .011, .002, '#b06a5c'], 0, -.0165, .0745);
    for (const s of [-1, 1]) {
      const o = { s: [1, 1.02, .62], ry: s * .4, seg: 14 }; A(5, 'ball', [.0165, '#3a2412'], s * .0275, .009, .0468, o); A(5, 'ball', [.015, '#93cf58'], s * .0278, .009, .0489, o); A(5, 'ball', [.0098, '#10130f'], s * .0283, .009, .0529, { ...o, s: [.7, 1.15, .62] }); A(5, 'ball', [.0032, '#ffffff'], s * .0285 + .0035, .0142, .0585);
      A(6, 'add', [new T.TorusGeometry(.0135, .0026, 5, 12, PI), '#4a230c'], s * .029, .0105, .0555, { rz: PI, ry: s * .4 });
      for (const k of [-1, 0, 1]) A(1, 'box', [.062, .0011, .0011, '#fffdf6'], s * .056, -.019 + k * .005, .056, { rz: s * k * .16, ry: s * .45 });
    }
    const e = B.geo(true), m = e.attributes.position.count, t = n + m, pos = new Float32Array(t * 3), nor = new Float32Array(t * 3), col = new Float32Array(t * 3), si = new Uint16Array(t * 4), sw = new Float32Array(t * 4), ix = new Uint16Array(I.length + m), g = new T.BufferGeometry();
    for (let i = 0; i < n * 3; i++) { pos[i] = P[i] / 20000; col[i] = C[i] / 255; }
    const h = new T.BufferGeometry(); h.setAttribute('position', new T.BufferAttribute(pos.slice(0, n * 3), 3)); h.setIndex(new T.BufferAttribute(I, 1)); h.computeVertexNormals(); nor.set(h.attributes.normal.array); h.dispose();
    const PAAR = [[0, 1], [0, 2], [2, 3], [3, 4]]; for (let i = 0; i < n; i++) { const [a, b] = PAAR[BW[i * 2]], w = BW[i * 2 + 1] / 255; si[i * 4] = a; si[i * 4 + 1] = b; sw[i * 4] = 1 - w; sw[i * 4 + 1] = w; }
    pos.set(e.attributes.position.array, n * 3); nor.set(e.attributes.normal.array, n * 3); col.set(e.attributes.color.array, n * 3); si.set(e.attributes.skinIndex.array, n * 4); sw.set(e.attributes.skinWeight.array, n * 4); ix.set(I); for (let i = 0; i < m; i++) ix[I.length + i] = n + i; e.dispose();
    for (const [k, a, c] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['skinIndex', si, 4], ['skinWeight', sw, 4]]) g.setAttribute(k, new T.BufferAttribute(a, c)); g.setIndex(new T.BufferAttribute(ix, 1)); return { g, defs, y: N[1] };
  }
  function cat(q) {
    if (!window.KATZE) return; const K0 = cat.m || (cat.m = catGeo());
    const m = W.catM = skinned(K0.g, K0.defs, figMat); m.position.set(q.x, q.y, q.z); m.rotation.y = q.ry === undefined ? PI / 4 + .25 : q.ry; m.scale.setScalar(1.02); root.add(m); W.cat = { x: q.x, y: q.y, z: q.z, up: 0, c: 0 };
  }
  function catWake() { const c = W.cat; c.up = 3.2; for (let i = 0; i < 6; i++) part(c.x + rnd(-.15, .15), c.y + .35, c.z + rnd(-.15, .15), { k: HEART, c: pick(['#ff5a8a', '#ff86a8', '#ff3d6e']), s: rnd(.14, .26) * big(), l: rnd(.9, 1.6), vy: rnd(.45, .9), vx: rnd(-.3, .3), vz: rnd(-.2, .2), solid: 1 }); }
  function catTick(dt) {
    const c = W.cat; if (!c) return; const b = W.catM.skeleton.bones, s = Math.sin; c.up -= dt; c.c += ((c.up > 0 ? 1 : 0) - c.c) * damp(8, dt); const e = c.c, br = s(now * 1.7) * .025; b[0].scale.set(1 + br * .6, 1 + br, 1);
    // Schläft mit dem Kopf auf den Pfoten; beim Antippen hebt sie ihn und schaut her
    b[1].position.y = cat.m.y - .036 + e * .062; b[1].rotation.set(.16 - e * .2, s(now * 2) * .22 * e, .1 * (1 - e) + s(now * 5) * .05 * e); b[5].scale.setScalar(e > .5 ? 1 : .001); b[6].scale.setScalar(e > .5 ? .001 : 1);
    const v = .9 + e * 3; c.p = (c.p || 0) + dt * v; b[3].rotation.y = (.5 + .5 * s(c.p)) * .12; b[4].rotation.set(-(.5 + .5 * s(c.p - 1)) * (.1 + e * .35), (.5 + .5 * s(c.p - .8)) * .35, 0);
    if (e < .2 && Math.floor(now / 2.4) != c.z0) { c.z0 = Math.floor(now / 2.4); part(c.x + .1, c.y + .32, c.z + .1, { k: ZZZ, c: '#ffffff', s: .15 * big() ** .6, gr: .8, l: 1.9, vy: .28, vx: .12, a: .85, solid: .8 }); }
  }

  // ================= Haken für Erweiterungen =================
  const hooks = [], picks = new Map(), PX = { x: 0, y: 0, on: false };
  function px2(x, y, z) { V3.set(x - org.x, y, z - org.z).project(cam); PX.x = (V3.x + 1) / 2 * cw; PX.y = (1 - V3.y) / 2 * ch; PX.on = V3.z < 1 && PX.x >= 0 && PX.y >= 0 && PX.x <= cw && PX.y <= ch; return PX; } // Kartenpunkt -> Bildpunkt
  const viewNow = () => ({ mode: viewKey && viewKey != 'map' ? 'site' : 'map', site: viewKey && viewKey != 'map' ? +viewKey.slice(4) : -1, dist: cur.d, open, x: cur.x, z: cur.z });
  const roomNow = () => ({ def: W.def, group: W.group, root, size: W.size });
  const tellSite = () => hooks.forEach((h, i) => h.site && safe('standort' + i, () => h.site(W.loc, roomNow())));
  function hook(h) { if (!h) return () => { }; hooks.push(h); if (h.site && W && W.ready) safe('standort', () => h.site(W.loc, roomNow())); return () => { const i = hooks.indexOf(h); if (i >= 0) hooks[i] = {}; }; }
  const ctx = () => ({ roomBox: W && W.L ? { x: org.x, z: org.z + (OVER[W.loc] || 0) / 2, w: W.size[0] / 2, d: (W.size[1] + (OVER[W.loc] || 0)) / 2, h: wallOf(W.loc), k: smooth(open), air: AIR[W.loc] || 0 } : null, scene, map: mapG, room: root, sun, hemi, cam, renderer: ren, view: viewNow() });
  function light(o = {}) { for (const [k, q] of [['sunColor', 'sun'], ['hemiSky', 'sky'], ['hemiGround', 'gr'], ['bg', 'bg']]) if (o[k] !== undefined) MAPL[q].set(o[k]); if (o.sunInt !== undefined) MAPL.int = o.sunInt; if (o.hemiInt !== undefined) MAPL.hemi = o.hemiInt; if (o.night !== undefined) MAPL.night = clamp(o.night, 0, 1); if (o.sunDir) { SUNM.set(...o.sunDir).normalize(); if (SUNM.y < .25) { SUNM.y = .25; SUNM.normalize(); } } }
  function toScreen(p) { if (!ready) return { x: 0, y: 0, visible: false }; const r = cv.getBoundingClientRect(), q = px2(...p); return { x: r.left + q.x, y: r.top + q.y, visible: q.on }; }
  function pickable(o) { if (o && o.id !== undefined) picks.set(o.id, o); } const unpick = id => picks.delete(id);
  function hookHit(px, py, r, quick, inside) {
    for (const v of visitors) if (v.mark && v.onTap && (Math.hypot(px - v.mx, py - v.my) < 32 || !quick && boxHit(r, v.x, v.z, 1.5, 2.2))) { if (!still) v.b = 1; safe('besuchtipp', () => v.onTap(v.site)); return true; }
    if (quick && inside) return false; let b = null, bd = 1e9; for (const p of picks.values()) { const q = px2(...p.pos); if (!q.on) continue; const x = q.x, y = q.y, e = Math.hypot(px - x, py - y), m = Math.max(inside ? 20 : 26, (p.r || 1) * ch / (2 * TANF * cur.d)); if (e < m && e < bd) { bd = e; b = p; } } if (!b) return false; safe('punkt', () => b.onTap && b.onTap(b.id)); return true;
  }
  const boxHit = (r, x, z, a, h) => { BX.min.set(x - a - org.x, 0, z - a - org.z); BX.max.set(x + a - org.x, h, z + a - org.z); return !!r.intersectBox(BX, HP); };

  // ================= Fusionskraftwerk im Raum =================
  let fuWait = 0; const fusRaw = () => FUS < 0 ? 0 : st.fusion !== undefined ? +st.fusion : (st.plants || [])[FUS] | 0, fusLvl = () => fuWait > 0 || W && W.fu && W.fu.t < 1.7 ? 0 : fusRaw();
  function fusTick(dt) { // Bau: Gerüst, Staub, Lichtblitz; der Raum zeigt danach den laufenden Reaktor
    if (fuWait > 0) { fuWait -= dt; if (open > .9 && !fly) { fuWait = 0; const sc = art('scaffold', [6.6, 6.6], .1, .1, .1, '#ffd23f'), g = new T.Group(); g.add(sc.group); g.position.set(W.fus.x, 0, W.fus.z); root.add(g); if (W.fu) { root.remove(W.fu.g); trash(W.fu.g); } W.fu = { g, tick: sc.tick, t: 0 }; } return; }
    const F = W.fu; if (!F) return; const was = F.t; F.t += dt; const a = Math.min(back(clamp(F.t / .4, 0, 1)), 1 - smooth((F.t - 1.8) / .5)); F.g.scale.set(1, Math.max(.01, a), 1); F.g.visible = a > .01; F.tick && F.tick(now, dt); const x = SITES[W.loc][0] + W.fus.x, z = SITES[W.loc][1] + W.fus.z;
    if (F.t < 1.9 && Math.random() < dt * 16) dust(x + rnd(-3, 3), z + rnd(-3, 3), 1, 2, .8);
    if (was < 6 && F.t >= 6) { // jetzt zündet der Reaktor (Aufstart im Raum dauert gut 4 s)
      confetti(x, 3, z, 2); dust(x, z, 3.4, 18, 1.2); flash = 1.2; if (!still) shake = .8; for (let i = 0; i < 3; i++) part(W.fus.x, 1.6, W.fus.z, { k: RING, c: ['#7ff3ff', '#ffffff', '#c79bff'][i], s: 2, gr: 5 + i * 2, l: .7 + i * .25 }); for (let i = 0; i < 40; i++) part(W.fus.x + rnd(-2, 2), rnd(.5, 3), W.fus.z + rnd(-2, 2), { k: STAR, c: i % 2 ? '#7ff3ff' : '#fff', s: rnd(.3, .8), l: rnd(.6, 1.5), vx: rnd(-2, 2), vy: rnd(.5, 4), vz: rnd(-2, 2), g: 2 }); }
    if (F.t > 6.2) { root.remove(F.g); trash(F.g); W.fu = null; }
  }

  // ================= Besuch: Lieferwagen und Paketbote =================
  const visitors = [], VG = {}, VMAT = K.lit;
  // Lieferwagen wie die Autos der Stadt (js/mapart.js), mit Farbe und Beklebung des Paketdiensts. Abgefahrene Wagen warten hier auf den nächsten Besuch
  const HOF = [], van = () => { const m = HOF.pop() || MapArt._fleet([{ type: 'bote' }]); m.userData.fleet.uB[0].set(0, 0, 0, 0); return m; };
  const boxGeo = () => { const B = new Builder(); B.box(.62, .46, .5, '#d8a566', 0, .23, 0); B.box(.1, .468, .508, '#ff4d6d', 0, .234, 0); B.box(.628, .468, .1, '#ff4d6d', 0, .234, 0); for (const s of [-1, 1]) B.add(new T.TorusGeometry(.09, .028, 6, 12), '#ff4d6d', s * .09, .52, 0, { ry: .3 * s, rz: s * .5 }); return B.geo(); };
  function markTex(k) {
    if (VG[k]) return VG[k]; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.translate(64, 64); g.lineJoin = 'round';
    if (k == 'pfeil') { g.beginPath(); g.moveTo(0, -60); g.lineTo(22, -36); g.lineTo(-22, -36); g.closePath(); g.fillStyle = '#ffd23f'; g.strokeStyle = '#3a1f10'; g.lineWidth = 5; g.stroke(); g.fill(); }
    else { g.fillStyle = 'rgba(20,8,24,.3)'; g.beginPath(); g.arc(0, 5, 44, 0, 7); g.fill(); g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(0, 0, 44, 0, 7); g.fill(); g.lineWidth = 5; g.strokeStyle = '#fff6ea'; g.beginPath(); g.arc(0, 0, 41, 0, 7); g.stroke(); g.fillStyle = '#b0713a'; g.fillRect(-24, -12, 48, 34); g.fillStyle = '#d8a566'; g.fillRect(-27, -22, 54, 14); g.fillStyle = '#ff4d6d'; g.fillRect(-5, -22, 10, 44); g.beginPath(); g.ellipse(-10, -27, 10, 6, .5, 0, 7); g.ellipse(10, -27, 10, 6, -.5, 0, 7); g.fill(); }
    return VG[k] = new T.CanvasTexture(c);
  }
  const sprite = k => { const s = new T.Sprite(new T.SpriteMaterial({ map: markTex(k), transparent: true, depthTest: false, depthWrite: false })); s.renderOrder = 10; s.frustumCulled = false; scene.add(s); return s; };
  function lane(i) { // Haltepunkt an einer offenen Seite, Anfahrt auf der längsten freien Geraden
    const [w, d] = sizeOf(i), [X, Z] = SITES[i]; let best = null, bs = -1; const bl = land && Array.isArray(land.blocked) ? land.blocked : [];
    const hitAt = (x, z) => { for (const k in items) { const o = items[k]; if (Math.abs(x - o.x) < o.w + 1.1 && Math.abs(z - o.z) < o.d + 1.1) return true; } return bl.some(q => { const [a, c, u, v] = Array.isArray(q) ? q : [q.x, q.z, q.w, q.d]; return Math.abs(x - a) < 1.1 + (u || 0) / 2 && Math.abs(z - c) < 1.1 + (v || u || 0) / 2; }); };
    for (const S of [{ x: X + w * .12, z: Z + d / 2 + 2.7 + (OVER[i] || 0), nx: 0, nz: -1, b: 3 }, { x: X + w / 2 + 2.7, z: Z + d * .15, nx: -1, nz: 0, b: 0 }]) for (const s of [1, -1]) { const dx = S.nz ? s : 0, dz = S.nx ? s : 0, len = e => { let l = 0; while (l < 20 && !hitAt(S.x + dx * e * (l + 2), S.z + dz * e * (l + 2))) l += 1; return l; }, a = len(-1), b = len(1), q = Math.min(a, 14) + Math.min(b, 14) + S.b + (s > 0 ? .5 : 0); if (q > bs) { bs = q; best = { x: S.x, z: S.z, nx: S.nx, nz: S.nz, dx, dz, a: Math.max(3, a), b: Math.max(3, b) }; } } return best;
  }
  function visitor(o = {}) {
    if (!ready || !SITES[o.site]) return { leave() { } }; const L = lane(o.site), g = van(), v = { ...o, L, van: g, t: 0, k: 'in', x: L.x, z: L.z, mark: true, mx: -99, my: -99, a: 0, b: 0, bub: sprite('paket'), arr: sprite('pfeil') };
    g.rotation.y = Math.atan2(L.dx, L.dz); g.scale.setScalar(.01); mapG.add(g); visitors.push(v); return { leave() { v.bye = true; } };
  }
  function bote(v) {
    const L = v.L, q = -(L.dx + L.dz), at = (a, n) => [L.x + L.dx * a + L.nx * n, L.z + L.dz * a + L.nz * n], p = at(q * .6, 1.05), Q = PEOPLE().make({ role: 10, seed: 1, lod: farFig() ? 1 : 0, still }), f = v.f = { type: 10, seed: 1, P: Q, x: p[0], z: p[1], v: 0, w: 0, ry: Math.atan2(L.nx, L.nz), path: [at(q * 2.2, 1.1), at(q * 2.55, .1)], haul: 1, act: 'walk', t: 0, pop: .05 };
    v.home = [at(q * 2.2, 1.1), p]; v.put = at(q * 3.25, .1); mapG.add(Q.group);
  }
  function endVisit(v) { mapG.remove(v.van); HOF.push(v.van); if (v.f) v.f.P.dispose(); if (v.box) mapG.remove(v.box); for (const s of [v.bub, v.arr]) { scene.remove(s); s.material.dispose(); } visitors.splice(visitors.indexOf(v), 1); }
  function visitTick(dt) {
    for (const v of [...visitors]) {
      const L = v.L, f = v.f; v.t += dt; let off = 0, sc = 1;
      if (v.k == 'in') { const q = clamp(v.t / 2.4, 0, 1); off = -L.a * (1 - q) ** 2.2; sc = Math.min(1, v.t / .35); if (q >= 1) { v.k = 'stop'; v.t = 0; } }
      else if (v.k == 'stop') { if (v.bye || !PEOPLE()) { v.k = 'out'; v.t = 0; } else if (v.t > .25) { bote(v); v.k = 'walk'; v.t = 0; } }
      else if (v.k == 'walk' || v.k == 'back') {
        const p = f.path[0]; if (p) { const dx = p[0] - f.x, dz = p[1] - f.z, l = Math.hypot(dx, dz) || 1e-6, e = turn(f, Math.atan2(dx, dz), dt), top = Math.min(1.25 * clamp(1.3 - Math.abs(e), 0, 1), Math.sqrt(2.4 * l) + .06); f.v += clamp(top - f.v, -4 * dt, 2.4 * dt); const s = Math.min(l, f.v * dt); f.x += Math.sin(f.ry) * s; f.z += Math.cos(f.ry) * s; if (l < .07 || f.path.length > 1 && l < .3 || l < .2 && Math.abs(e) > .9) f.path.shift(); }
        else if (v.k == 'walk') { f.haul = 0; const b = v.box = new T.Mesh(VG.box || (VG.box = boxGeo()), VMAT); b.castShadow = true; b.position.set(v.put[0], 0, v.put[1]); mapG.add(b); v.bt = 0; f.act = 'wave'; f.t = 0; v.k = 'wait'; v.t = 0; if (!v.told) { v.told = 1; safe('ankunft', () => v.onArrive && v.onArrive(v.site)); } }
        else { f.die = 1; if (f.pop <= .05) { f.P.dispose(); v.f = null; v.k = 'out'; v.t = 0; } }
      } else if (v.k == 'wait') {
        turn(f, cur.yaw, dt); f.v = 0; if (f.act == 'wave' ? f.t > 2.6 : f.t > 3.2) { f.act = f.act == 'wave' ? 'inspect' : 'wave'; f.t = 0; }
        if (v.bye) { v.k = 'back'; f.act = 'walk'; f.path = [...v.home]; for (let i = 0; i < 10; i++) part(v.put[0] - org.x, .4, v.put[1] - org.z, { k: STAR, c: i % 2 ? '#ffd23f' : '#fff', s: .35, l: rnd(.4, .8), vx: rnd(-1.5, 1.5), vy: rnd(.5, 2.5), vz: rnd(-1.5, 1.5), g: 3 }); if (v.box) { mapG.remove(v.box); v.box = null; } v.mark = false; }
      } else if (v.k == 'out') { v.mark = false; off = L.b * Math.min(1, v.t / 2.2) ** 2; sc = 1 - smooth((v.t - 1.9) / .3); if (v.t > 2.2) { endVisit(v); continue; } }
      v.van.position.set(L.x + L.dx * off, .07, L.z + L.dz * off); { const F = v.van.userData.fleet, d = v.off === undefined ? 0 : off - v.off; v.off = off; F.uB[0].x = (F.uB[0].x + d / .33) % (2 * PI); F.uB[0].z = v.k == 'in' ? .03 * smooth((v.t - 1.2) / .5) * smooth((2.4 - v.t) / .5) : 0; F.uBr.value[0] = v.k == 'out' || v.k == 'in' && v.t < 1 ? 0 : v.k == 'in' ? .8 : .25; } v.van.scale.setScalar(Math.max(.01, sc)); if (f && v.f) { f.t += dt; f.P.setLod(farFig()); show(f, dt, org.x, org.z); }
      if (v.box) { v.bt += dt; const e = Math.min(1, v.bt * 3), h = still ? 0 : Math.max(0, Math.sin(now * 2.2)) ** 6 * .12; v.box.scale.set(e * (1 - h * .5), e * (1 + h), e * (1 - h * .5)); v.x = v.put[0]; v.z = v.put[1]; } else { v.x = v.van.position.x; v.z = v.van.position.z; }
      // Marke über dem Paket; liegt es außerhalb, wandert sie mit Pfeil an den freien Bildrand
      v.a += ((v.mark ? 1 : 0) - v.a) * damp(9, dt); v.b = Math.max(0, v.b - dt * 3); const up = Math.min(2.3, 1.1 + cur.d * .01), p = px2(v.x, v.box ? up : 2.2, v.z), m = 30, tx = p.x, ty = p.y - 26, x = clamp(tx, ins.l + m, cw - ins.r - m), y = clamp(ty, ins.t + m + 8, ch - ins.b - m - 8), far = Math.hypot(tx - x, ty - y), away = far > 6; v.mx = x; v.my = y; v.away = away;
      const z = cur.d * .5, u = 2 * TANF * z / ch, size = 46 * (1 + (away && !still ? Math.sin(now * 5) * .06 : 0) + Math.sin(v.b * PI) * .25) * Math.max(.01, v.a); const put = (s, k) => { V1.set(x / cw * 2 - 1, 1 - y / ch * 2, .5).unproject(cam).sub(cam.position); s.position.copy(cam.position).addScaledVector(V1, z / -V1.dot(DIR)); s.scale.setScalar(u * k); s.visible = v.a > .03; };
      put(v.bub, size * 1.4); put(v.arr, size * 1.75); v.arr.material.rotation = away ? Math.atan2(-(tx - x), -(ty - y)) : PI;
    }
  }

  // ================= Schleife =================
  // Framecap: gezeichnet wird bei jedem n-ten Bild des Monitors, das läuft gleichmäßig (165 Hz und 60 ergeben 55). Passt das schlecht (75 oder 144 Hz), entscheidet die Uhr.
  // Am PC reichen ohne Eingabe 30 Bilder. Eingaben und Kamerafahrten schalten sofort wieder hoch.
  const RUHE = 30; let hz = 60, hzM = 60, tv = 0, takte = [], zahl = 0, due = 0, rege = 0, ruhig = false; const teil = (h, z) => { const q = h / z, n = q < 1.12 ? 1 : Math.ceil(q - .12); return n > 1 && h / n < z * .82 ? 0 : n; }; // 0 = nach der Uhr
  const regt = () => { rege = performance.now(); }; for (const e of ['pointerdown', 'pointermove', 'wheel', 'keydown', 'focus']) addEventListener(e, regt, { capture: true, passive: true });
  const leerlauf = () => !!(gfx.spar !== false && window.PCQ && PCQ.matches && performance.now() - rege > (document.hasFocus() ? 8000 : 2000) && !fly && !zoomer && !gest && !ptr.size && !vel.x && !vel.z && !job && !reveals.length && !builds.length && !conf.visible);
  function dran(t) { const d = t - tv; tv = t; if (d > 0 && d < 100) { takte.push(d); if (takte.length > 40) { hz = 1000 / takte.sort((a, b) => a - b)[20]; hzM = Math.max(hzM, hz); takte = []; } } ruhig = leerlauf(); const z = ruhig ? Math.min(RUHE, gfx.fps) : gfx.fps, n = teil(hz, z); zahl++; if (n ? zahl < n : t < due - 500 / hz && due < t + 500) return false; zahl = 0; due = clamp(due, t - 1000 / z, t + 500 / hz) + 1000 / z; return true; }
  function step(t) {
    raf = requestAnimationFrame(step); let ms = t - last; if (!(ms > 0) || !dran(t)) return;
    last = t; let dt = ms / 1000; if (dt < 1) fps += (1 / dt - fps) * .06; dt = Math.min(dt, .05); now += dt; draw(dt); if (ruhig) AU.calm = Math.max(AU.calm, 1); else safe('auto', () => autoGfx(ms));
  }
  function draw(dt) {
    frame++; safe('groesse', () => resize()); safe('kamera', () => view(dt)); if (!land) return; safe('raeume', () => rooms(dt)); safe('kamera', () => look(0));
    if (W && W.ready && (open > .004 || W.warm > 0)) {
      if (W.more1) safe('team', () => crew(2));
      luft = Math.min(LUFT, fps * .23); dreh = (dreh + luft * Math.min(dt, .034)) % (PI * 2000);
      if (W.tick) safe('raumtick', () => W.tick(now, dt, { fan: dreh, oc: !!st.oc, eff: st.eff === undefined ? 1 : st.eff, cool: coolOf(W.loc), fusion: fusLvl() })); for (const m of W.ghost) m.material.opacity *= open * open;
      safe('kauf', pending); safe('racks', () => rackTick(dt)); safe('figuren', () => figTick(dt)); safe('katze', () => catTick(dt)); if (W.fus) safe('fusion', () => fusTick(dt)); for (const o of W.deco) o.tick && safe('deko', () => o.tick(now, dt)); W.t0 = 1;
      if (W.fault) { const b = big(), k = 1 + (still ? 0 : Math.sin(now * 7) * .08); warn.visible = open > .5; warn.position.set(W.fault.x, W.R.h + .45 + .17 * b + (still ? 0 : Math.abs(Math.sin(now * 3.5)) * .1), W.fault.z); warn.scale.setScalar(.6 * b * k); } else warn.visible = false;
    } else warn.visible = false;
    safe('besuch', () => visitTick(dt)); safe('effekte', () => fxTick(dt)); mapTick(dt); const V = hooks.length ? viewNow() : 0; hooks.forEach((h, i) => h.frame && safe('haken' + i, () => h.frame(now, dt, V))); safe('schatten', shade);
    if (window.Ultra) { safe('zeichnen', () => { const q = Ultra.bild(ren, scene, cam, { sun, hemi, lamps, RL, raum: W && W.ready ? open : 0, d: cur.d, nacht: MAPL.night, schilder: [signM, warn] }); calls = q.calls; tris = q.tris; }); return; }
    safe('zeichnen', () => ren.render(scene, cam)); calls = ren.info.render.calls; tris = ren.info.render.triangles;
  }
  function pending() { // gekaufte Karten aufploppen lassen, sobald set() sie kennt
    for (const p of pend) { p.t += .016; const m = W.cnt && W.cnt[p.i]; if (m > p.c || p.t > .4) { p.done = 1; if (!m) continue; const sl = W.slots.filter(s => s.t == p.i).slice(-Math.min(p.n, 24)); sl.forEach((s, k) => { if (still) return; if (s.pop >= 1) { s.pop = 0; s.wait = k * .035; } s.did = false; }); zap(p.i, sl); } } pend = pend.filter(p => !p.done);
  }
  function zap(i, sl) { flash = Math.min(1, flash + .5); const seen = new Set(sl.map(s => s.r)); seen.forEach(r => { const k = W.racks[r]; if (!still) k.v += 1.3; const p = rackPt(k, W.R.h * .6, .15); part(...p, { k: RING, c: ACC[i], s: .4 * big(), gr: 4, l: .5 }); }); if (i >= 10) { shake = still ? 0 : .8; const k = W.racks[sl[0].r]; for (let n = 0; n < 30; n++) { PC.setHSL(n / 30, 1, .6); part(...rackPt(k), { k: STAR, c: '#' + PC.getHexString(), s: rnd(.18, .4) * big(), l: rnd(.5, 1.1), vx: rnd(-2, 2), vy: rnd(.5, 3), vz: rnd(-2, 2), g: 3 }); } } }

  // ================= Öffentlich =================
  function init(canvas, o = {}) {
    cv = canvas; cb = o; ren = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap; ren.shadowMap.autoUpdate = false;
    scene = new T.Scene(); scene.background = MAPL.bg.clone(); cam = new T.PerspectiveCamera(FOV, 1, 1, 900); hemi = new T.HemisphereLight('#fff', '#a98', .7); sun = new T.DirectionalLight('#fff', .7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); scene.add(hemi, sun, sun.target);
    lamps = [0, 1, 2].map(() => { const l = new T.PointLight('#fff', 0, 8, 1.6); scene.add(l); return l; }); root = new T.Group(); mapG = new T.Group(); scene.add(mapG, root);
    buildFx(); input(); cv.addEventListener('webglcontextlost', e => e.preventDefault()); if (window.ResizeObserver) new ResizeObserver(() => ready && !paused && resize()).observe(cv);
    buildSigns(); buildMap(); applyGfx(gfxWant.preset == 'auto' ? stepGfx(AU.l) : { ...gfxWant }); resize(true); Object.assign(cur, mapView()); ready = true; last = performance.now(); raf = requestAnimationFrame(step);
  }
  let begun = false;
  function set(s) {
    if (!ready) return; st = { ...st, ...s }; if (st.site === undefined) st.site = st.loc | 0; if (!st.sites) st.sites = SITES.map((_, i) => i == st.site ? 1 : 0); if (st.fault && st.faultSite === undefined) st.faultSite = st.site;
    const k = [st.rival && Object.values(st.rival), st.sites, st.fault && st.faultSite, st.cool, st.buildOpen, st.reveal, st.forks, st.site, st.price && JSON.stringify(st.price)].join('|'); if (k != set.k) { set.k = k; signsDirty = true; } syncMap();
    if (!begun) { begun = true; Object.assign(cur, homeView(st.site)); safe('raum', () => { for (const _ of enter(st.site)); }); open = 1; } // Start direkt im Raum
    else if (W && W.ready) safe('zustand', () => syncRoom(2));
  }
  function focusSite(i) { if (!ready || !SITES[i]) return; const own = live(i); if (own) hush('s' + i); const o = items['s' + i]; flyTo(own ? homeView(i) : spotView(o.x, o.z, Math.max(o.w, o.d) + 1, o.h + 3), { site: own ? i : -1, home: !!own }); }
  const showMap = () => { if (ready) flyTo(mapView()); };
  const spot = k => { const o = items[k]; if (ready && o) flyTo(spotView(o.x, o.z, 8, o.h + 3)); }, focusPlant = i => { if (i != FUS) return spot('p' + i); if (!ready || FUS < 0) return; const F = fusOf(FUSLOC); if (!F || !(st.sites || [])[FUSLOC]) return focusSite(FUSLOC); const [x, z] = SITES[FUSLOC]; flyTo(spotView(x + F.x, z + F.z, 4.6, 4), { site: FUSLOC }); }, focusPlot = i => spot('b' + i), focusRival = () => spot('r0');
  const resetView = () => { if (!ready) return; const i = W && open > .3 ? W.loc : -1; if (i >= 0) flyTo(homeView(i), { site: i }); else flyTo({ ...cur, yaw: YAW, po: 0 }, { T: .5 }); };
  const zoomBy = f => { if (ready) { fly = null; zoomAt(cw / 2 + (ins.l - ins.r) / 2, ch / 2 + (ins.t - ins.b) / 2, (zoomer ? zoomer.d : cur.d) / f); } }; // für Plus- und Minusknöpfe
  const rotateBy = a => { if (!ready) return; fly = zoomer = null; vel.x = vel.z = 0; const y = clamp(cur.yaw + a, YAW - YR, YAW + YR), c = ground(cw / 2, ch / 2); cur.yaw = y; const r = rel(cur, cw / 2, ch / 2); place(c[0] - r[0], c[1] - r[1], true); free = 0; }; // Drehen per Taste
  const panBy = (x, y) => { if (!ready || gest) return; fly = zoomer = null; vel.x = vel.z = 0; const a = ground(cw / 2, ch / 2), b = ground(cw / 2 + x, ch / 2 + y); place(cur.x + b[0] - a[0], cur.z + b[1] - a[1], true); free = 0; }; // Schieben per Taste, in Bildpunkten
  function setInsets(o = {}) {
    const n = { l: o.left || 0, r: o.right || 0, t: o.top || 0, b: o.bottom || 0 }; if (['l', 'r', 't', 'b'].every(k => n[k] == insW[k])) return; const i = ready && W && isOpen() ? W.loc : -1, F = fly, f0 = ready ? (i >= 0 ? siteView(i) : mapView()).d : 1, home = ready && !gest && (i >= 0 ? atHome(i) : Math.abs(cur.d / f0 - 1) < .04); Object.assign(insW, n); if (!ready) return;
    if (frame < 3) { Object.assign(ins, n); if (home) Object.assign(cur, i >= 0 ? homeView(i) : mapView()); return; } if (F) { if (F.site >= 0 && F.home) flyTo(homeView(F.site), { site: F.site, T: Math.max(.35, F.T - F.t), home: 1 }); return; }
    if (home) return flyTo(i >= 0 ? homeView(i) : mapView(), { site: i, T: .35, home: i >= 0 }); // Startblick bleibt Startblick
    if (i >= 0) { const q = cur.d / f0, m = siteView(i).d * Math.max(1, Math.min(q, 1.2)); if (cur.d > m) { if (gest) { cur.d = m; gest = null; } else flyTo({ ...cur, d: m }, { site: i, T: .35 }); } } // sonst fiele man beim Schließen des Blatts aus dem Raum
  }
  function outsideFx(n, col, ring) { // Klicken auf der Karte: Das Gebäude federt, ein paar Funken steigen auf
    const o = items['s' + (st.site | 0)]; if (!o || !o.see) return; fxk = clamp(cur.d / 45, .8, 6); const x = o.x - org.x, z = o.z - org.z; for (let i = 0; i < n; i++) part(x + rnd(-o.w, o.w) * .8, o.h * rnd(.6, 1), z + rnd(-o.d, o.d) * .8, { k: STAR, c: i % 3 ? col || '#ffe9a8' : '#fff', s: rnd(.13, .26) * big(), l: rnd(.4, .9), vy: rnd(.6, 2) }); if (ring) halo(x, .3, z, Math.max(o.w, o.d) * (1.5 + ring * .35) + cur.d * .02 * ring, col, .8 + ring * .25); fxk = 1; if (!(o.b > .3)) bump('s' + (st.site | 0));
  }
  function tap(x, y, crit, combo = 0) {
    if (!isOpen()) return outsideFx(crit ? 7 : 2, crit ? '#ffe45c' : 0); let r = null; const on = typeof x == 'number'; if (on) { r = rackAt(x, y); if (!r) { let bd = 1e9; for (const k of W.racks) { const p = scr(V1.set(k.x, W.R.h * .5, k.z)), d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; r = k; } } } } r = r || pick(W.racks); combo = clamp(combo || 0, 0, 1);
    if (!still) for (const k of W.racks) { const d = Math.hypot(k.x - r.x, k.z - r.z); k.v -= (k == r ? 2.6 : 1.1 / (1 + d * .7)) * (crit ? 1.7 : 1); } flash = Math.min(1.1, flash + (crit ? .9 : .3 + combo * .15));
    const b = big(); wave(r.x, r.z, crit ? '#ffe45c' : ACC[r.best] || '#ffe9a8', crit ? 1 : .4 + combo * .3);
    const p = rackPt(r, W.R.h * .75, .1); part(...p, { k: RING, c: st.coinColor || '#ffd23f', s: .3 * b, gr: crit ? 6 : 3, l: crit ? .55 : .35, a: .9 }); for (let i = 0; i < (crit ? 14 : 3); i++) part(...p, { k: STAR, c: crit ? '#ffe45c' : '#fff6c8', s: rnd(.1, crit ? .36 : .2) * b, l: rnd(.25, .6), vx: rnd(-1.8, 1.8), vy: rnd(0, 2.6), vz: rnd(-1.8, 1.8), g: 3 }); if (crit && !still) shake = .9;
  }
  function block(q = 0) {
    q = clamp(q | 0, 0, 3); const col = ['#ffd23f', '#5ab4ff', '#c77dff', '#ff9d2e'][q]; if (!isOpen()) return outsideFx([4, 7, 10, 14][q], col, q); const b = big(), [w, d] = W.size, mid = W.mid; wave(mid.x, mid.z, col, .8 + q * .25); if (q) for (let i = 0; i < Math.min(q, 2); i++) halo(mid.x, .06, mid.z, Math.max(w, d) * (.45 + q * .12 + i * .22), col, .9 + q * .2 + i * .3);
    for (const r of W.racks) { if (!still) r.v += 1.2 + q * .5; for (let i = 0; i < Math.min(6, (4 + q * 10) / W.racks.length + .5); i++) part(...rackPt(r), { k: STAR, c: i % 3 ? col : '#fff', s: rnd(.1, .2 + q * .03) * b, l: rnd(.4, .9), vx: rnd(-.9, .9), vy: rnd(.6, 2.2), vz: rnd(-.9, .9), g: 2.5 }); }
    flash = Math.min(1.2, .4 + q * .25); if (!still && q > 1) shake = q * .3; if (q > 1) for (const f of W.figs) if (f.act != 'walk' && f.act != 'repair' && !fest(f)) { f.plan = f.plan || []; if (f.step) f.plan.unshift(f.step); f.step = null; f.todo = 'cheer'; start(f); } if (q > 1) focus();
  }
  function party() { if (still || !ready) return; if (!isOpen()) return confetti(cur.x, cur.d * .08, cur.z, clamp(cur.d / 22, 1, 14)); const [w, d] = W.size, k = big(); for (const p of KF.a) { p.x = rnd(-w / 2, w / 2) * .8; p.z = rnd(-d / 2, d / 2) * .8; p.y = rnd(1.5, 4) * k ** .5; p.vx = rnd(-1.5, 1.5); p.vz = rnd(-1.5, 1.5); p.vy = rnd(1, 5); p.s = rnd(.08, .14) * k; p.l = rnd(2.6, 4.6); } for (const f of W.figs) if (f.act != 'repair' && f.act != 'walk' && !f.dieb) { f.todo = 'cheer'; start(f); f.dur = 3; } }
  const focus = () => { if (!zoomPulse && isOpen()) zoomPulse = 1; };
  function pause(p) { if (p == paused || !ready) return; paused = p; cancelAnimationFrame(raf); ptr.clear(); gest = null; if (!p) { last = performance.now(); raf = requestAnimationFrame(step); } }
  // Grafik: feste Werte oder 'auto'. Auto misst die Bildrate und geht Stufe für Stufe; ein Schritt zurück nach oben wird nach jedem Fehlschlag seltener versucht (kein Pendeln).
  function applyGfx(g) {
    const old = gfx; gfx = g; const px = Math.max(.5, Math.min(g.res, window.devicePixelRatio || 1, 2)); if (g.res < 1) dpr = g.res; else dpr = px;
    if (sun) { const cast = g.shadows != 'aus', size = g.shadows == 'schoen' ? 2048 : 1024; if (sun.castShadow != cast) sun.castShadow = cast; if (sun.shadow.mapSize.x != size) { sun.shadow.mapSize.set(size, size); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } if (cast) shadeDirty = true; }
    if (crowdG && crowdG.group) crowdG.group.visible = g.crowd; if (ready) resize(true);
    if (!old || ['plants', 'sway', 'textures', 'crowd', 'weather', 'particles'].some(k => old[k] !== g[k]) || applyGfx.first !== 0) { applyGfx.first = 0; for (const M of [ART(), window.WorldFx]) if (M && M.setGfx) safe('grafik', () => M.setGfx({ ...g })); }
  }
  const low = (k, a, b) => { const o = { shadows: ['aus', 'einfach', 'schoen'], plants: ['wenig', 'mittel', 'viel'] }[k]; return o[Math.min(o.indexOf(a), o.indexOf(b))] || b; }; // die Vorgabe der Oberfläche ist die Obergrenze
  const stepGfx = l => ({ ...gfxWant, shadows: low('shadows', gfxWant.shadows, STEPS[l].shadows), plants: low('plants', gfxWant.plants, STEPS[l].plants), ...(l >= 3 && gfxWant.textures == 'leonardo' ? { textures: 'einfach' } : {}), ...(l >= 5 && gfxWant.crowd ? { crowd: false } : {}), res: Math.min(gfxWant.res, STEPS[l].res) });
  const effect = l => { const s = stepGfx(l); return [Math.min(s.res, window.devicePixelRatio || 1), s.shadows, s.plants, s.textures, l >= 5].join(); }; // Stufen ohne sichtbaren Unterschied überspringen
  function setGfx(o = {}) {
    const p = o.preset || gfxWant.preset; gfxWant = { ...PRESETS.hoch, ...(PRESETS[p] || PRESETS.hoch), ...clean(o), preset: p }; gfxSet = true;
    AU = { l: p == 'auto' ? AU.l : 0, t: 0, n: 0, bad: 0, good: 0, wait: 20, cap: 0, hist: [], calm: 2 }; applyGfx(p == 'auto' ? stepGfx(AU.l) : { ...gfxWant });
  }
  const clean = o => { const r = {}; for (const k in o) if (o[k] !== undefined && o[k] !== null) r[k] = o[k]; return r; };
  function autoGfx(ms) { // ms: echte Bilddauer
    if (gfxWant.preset != 'auto') return; if (ms > 250 || job || fly && fly.T > 1.5) { AU.calm = Math.max(AU.calm, .6); return; } const dt = ms / 1000; if ((AU.calm -= dt) > 0) return;
    AU.t += dt; AU.n++; if (AU.t < 2) return; const f = AU.n / AU.t; AU.t = AU.n = 0; const goal = Math.min(gfxWant.fps, AU.cap || 999, hzM > 66 ? hzM / (teil(hzM, gfxWant.fps) || 1) : 999);
    if (f < goal * .78) { AU.good = 0; if (++AU.bad < 2) return; AU.bad = 0; if (AU.l == STEPS.length - 1) return; AU.hist.push(f); const H = AU.hist, h = H.length;
      if (AU.up) { AU.wait = Math.min(600, AU.wait * 2.5); AU.up = 0; } // der Versuch nach oben war zu viel
      if (h > 2 && f > 27.5 && f < 31.5 && Math.abs(H[h - 3] - f) < 1.5 || h > 4 && f > 24 && f < H[0] * 1.1) { AU.cap = f; AU.l = AU.from || 0; AU.hist = []; applyGfx(stepGfx(AU.l)); AU.calm = 1.5; return; } // weniger Grafik hilft nicht: Das Gerät selbst begrenzt (Stromsparmodus)
      if (h == 1) AU.from = AU.l; const was = effect(AU.l); if (AU.l < STEPS.length - 1) { do AU.l++; while (AU.l < STEPS.length - 1 && effect(AU.l) == was); AU.calm = 1.2; applyGfx(stepGfx(AU.l)); }
    } else { AU.bad = 0; if (f > goal * .92) AU.good += 2; else AU.good = 0; if (AU.good > 10) AU.up = 0; if (AU.good > 6) AU.hist = []; if (AU.l > 0 && AU.good >= AU.wait) { AU.good = 0; const was = effect(AU.l); do AU.l--; while (AU.l > 0 && effect(AU.l) == was); AU.up = 1; AU.calm = 1.2; applyGfx(stepGfx(AU.l)); } }
  }
  const quality = q => { if (!gfxSet) { setGfx({ preset: q == 'low' ? 'niedrig' : 'auto' }); gfxSet = false; } }; // ältere Oberfläche
  // Ersatzbild einer Karte: eigene kleine Szene, in eine Textur gezeichnet und ausgelesen
  const icons = {}; let ico;
  function cardIcon(i, w = 160, h = 110) {
    const key = [i, w, h].join(); if (icons[key]) return icons[key]; if (!ready || !E.CARDS[i]) return '';
    return safe('icon', () => {
      if (!ico) { ico = new T.Scene(); const l = new T.DirectionalLight('#fff', .95); l.position.set(-1, 2, 3); ico.add(new T.HemisphereLight('#fff', '#8a90a0', .85), l); }
      const g = getCard(i, 0), m = new T.Mesh(g, rigMat); m.rotation.set(.32, -.48, 0); ico.add(m); m.updateMatrixWorld(); BX.setFromObject(m, true); const s = BX.getSize(V1), c = BX.getCenter(V2), as = w / h, k = Math.max(s.y / 2, s.x / 2 / as) * 1.06, o = new T.OrthographicCamera(-k * as, k * as, k, -k, .1, 10); o.position.set(c.x, c.y, 5);
      const rk = { ...RL.rK }; RL.rK.x = RL.rK.y = 0; const q = 2, rt = new T.WebGLRenderTarget(w * q, h * q, { samples: 4, ...(window.Ultra ? { type: T.HalfFloatType } : {}) }), keep = [U.uHeat.value, U.uFlash.value, U.uT.value]; U.uHeat.value = U.uFlash.value = 0; U.uT.value = 1; const col = ren.getClearColor(new T.Color()), al = ren.getClearAlpha(), sh = ren.shadowMap.needsUpdate; ren.shadowMap.needsUpdate = false;
      ren.setRenderTarget(rt); ren.setClearColor(0, 0); ren.clear(); ren.render(ico, o); const buf = window.Ultra ? Ultra.pixel(ren, rt) : new Uint8Array(w * h * q * q * 4); if (!window.Ultra) ren.readRenderTargetPixels(rt, 0, 0, w * q, h * q, buf); ren.setRenderTarget(null); ren.setClearColor(col, al); ren.shadowMap.needsUpdate = sh;[U.uHeat.value, U.uFlash.value, U.uT.value] = keep; ico.remove(m); rt.dispose(); Object.assign(RL.rK, rk);
      const a = document.createElement('canvas'); a.width = w * q; a.height = h * q; const x = a.getContext('2d'), im = x.createImageData(a.width, a.height), row = a.width * 4; for (let y = 0; y < a.height; y++) im.data.set(buf.subarray((a.height - 1 - y) * row, (a.height - y) * row), y * row); x.putImageData(im, 0, 0); return icons[key] = a.toDataURL();
    }) || '';
  }
  return {
    init, set, tap, block, party, pause, quality, setGfx, gfx: () => ({ ...gfxWant, now: { ...gfx }, stufe: AU.l }), resetView, focus, cardIcon, focusSite, showMap, focusPlant, focusPlot, focusRival, celebrate, setInsets, zoomBy, rotateBy, panBy, hook, ctx, light, toScreen, pickable, unpick, visitor, diebe,
    bought: (i, n = 1) => { if (W && W.ready) pend.push({ i, n, t: 0, c: W.cnt ? W.cnt[i] : 0 }); },
    info: () => ({ fps: Math.round(fps), calls, tris, dpr, ziel: gfx.fps, hz: Math.round(hz), ruhig, stufe: gfxWant.preset == 'auto' ? AU.l : -1, open: +open.toFixed(2), site: W ? W.loc : -1, dist: Math.round(cur.d) }),
    _: { get W() { return W; }, get ren() { return ren; }, get cam() { return cam; }, get org() { return org; }, get fly() { return fly; }, get gest() { return gest; }, get signs() { return signs; }, get reveals() { return reveals; }, get job() { return job; }, items, cur, vel, ground, siteView, homeView, roomBounds, ins, light: MAPL, RL, autoGfx, get AU() { return AU; }, mapView, visitors, cardGeo, getCard, rackGeo, get crowd() { return crowdG; }, fusHitOn: () => fusLvl(), draw: dt => { now += dt; draw(dt); }, dran, spare }, // nur für Tests
  };
})();
window.World = World;
