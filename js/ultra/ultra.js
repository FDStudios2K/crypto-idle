/* Grafikstufe „Ultra“, nur für den PC. Wird vor kit.js geladen und nur dann, wenn Ultra gewählt ist (siehe index.html), das Handy lädt nichts davon.
   1. Alle Materialien des Spiels rechnen physikalisch (Rauheit, Umgebungslicht). Die alten Farben sind für Bildschirmwerte gemacht und werden im Shader ins lineare Licht umgerechnet.
   2. Schatten mit weichem Rand, der mit dem Abstand breiter wird.
   3. Nachbearbeitung: Schatten in Ecken (AO), Leuchten (Bloom), Filmkurve. */
const Ultra = (() => {
  const T = THREE, C = T.ShaderChunk, L = window.UltraLib, DIR = 'img/ultra/';
  const O = { stil: localStorage.getItem('cm-ultra') == 'comic' ? 'comic' : 'echt', ao: 1, bloom: .5, licht: 1, ...(window.ULTRA_OPT || {}) }; // stil: 'echt' (Räume und Stadt realistisch) oder 'comic' (Stadt im feinen Comic-Look)
  const swap = (k, a, b) => { const q = C[k].replace(a, b); if (q == C[k]) console.error('Ultra: Stelle fehlt', k, a); C[k] = q; };
  const LIN = v => `pow(max(${v},vec3(0.)),vec3(2.2))`;

  // ---------- Materialien ----------
  const Std = T.MeshStandardMaterial, SM = T.ShaderMaterial;
  const alt = (rough, metal) => class extends Std {
    constructor(p = {}) { const { specular, shininess, ...q } = p; super({ roughness: rough, metalness: metal, ...q }); this.defines.ALT = 1; }
  };
  T.MeshLambertMaterial = alt(.82, 0); T.MeshPhongMaterial = alt(.42, .12);
  swap('lights_physical_fragment', /^/, `
    #ifdef ALT
      diffuseColor.rgb=${LIN('diffuseColor.rgb')}; totalEmissiveRadiance=${LIN('totalEmissiveRadiance')}*1.6;
    #endif\n`);
  for (const k of ['basic', 'sprite']) T.ShaderLib[k].fragmentShader = 'uniform float uKB;\n' + T.ShaderLib[k].fragmentShader.replace('#include <output_fragment>', `if(uKB>=0.)outgoingLight=${LIN('outgoingLight')}*uKB;\n#include <output_fragment>`);
  T.ShaderMaterial = class extends SM { constructor(p = {}) { // /*roh*/ im Shader: zeichnet nach der Nachbearbeitung, bleibt in Bildschirmwerten. Vorab mit Alpha malgenommene Farben (Regen, Schnee, Rauch) erst teilen, sonst werden zarte Ränder dunkel
    if (p.fragmentShader && !p.roh && !p.fragmentShader.includes('/*roh*/')) { const pre = p.premultipliedAlpha || p.blending == T.CustomBlending && p.blendSrc == T.OneFactor; p = { ...p, fragmentShader: p.fragmentShader.replace(/\}\s*$/, pre ? `float uA0=gl_FragColor.a;gl_FragColor.rgb=uA0>.001?${LIN('gl_FragColor.rgb/uA0')}*uA0:${LIN('gl_FragColor.rgb')};}` : `gl_FragColor.rgb=${LIN('gl_FragColor.rgb')};}`) }; } const { roh, ...q } = p; super(q); } };

  // ---------- Schatten: erst nach Verdeckern suchen, dann je nach Abstand weich filtern. shadowRadius = Breite je Tiefeneinheit ----------
  swap('shadowmap_pars_fragment', '#if defined( SHADOWMAP_TYPE_PCF )', `#if defined( SHADOWMAP_TYPE_PCF )
      vec2 ts=vec2(1.)/shadowMapSize; float an=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853, bs=0., bn=0., mx=min(shadowRadius*.12,.03);
      for(int i=0;i<12;i++){ float r=sqrt((float(i)+.5)/12.),a=float(i)*2.3999632+an; float d=unpackRGBAToDepth(texture2D(shadowMap,shadowCoord.xy+vec2(cos(a),sin(a))*r*max(mx,ts.x*2.))); if(d<shadowCoord.z){bs+=d;bn+=1.;} }
      if(bn>.5){ float pe=clamp((shadowCoord.z-bs/bn)*shadowRadius,ts.x*1.1,mx), s=0.;
        for(int i=0;i<20;i++){ float r=sqrt((float(i)+.5)/20.),a=float(i)*2.3999632+an; s+=texture2DCompare(shadowMap,shadowCoord.xy+vec2(cos(a),sin(a))*r*pe,shadowCoord.z); }
        shadow=s/20.; }
    #elif 0`);

  // ---------- Schattenbild in zwei Lagen: Stehendes wird nur bei Änderungen gezeichnet, Bewegtes (Autos, Zug, Tiere, Leute) kommt in jedem Bild frisch dazu ----------
  const LG = { fest: null, dyn: new Set(), liste: { visible: true, layers: new T.Layers(), children: [] }, n: 0 };
  const kopie = new SM({ vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;uniform sampler2D t;void main(){gl_FragColor=texture2D(t,u);}', uniforms: { t: { value: null } }, depthTest: false, depthWrite: false, blending: T.NoBlending });
  const zurueck = new SM({ vertexShader: 'varying vec2 u;void main(){u=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: '#include <packing>\nvarying vec2 u;uniform sampler2D t;void main(){vec4 c=texture2D(t,u);gl_FragColor=c;gl_FragDepthEXT=min(1.,unpackRGBAToDepth(c));}', uniforms: { t: { value: null } }, depthFunc: T.AlwaysDepth, blending: T.NoBlending });
  // Was sich in drei Prüfungen nacheinander bewegt hat, gilt als bewegt, nach langer Ruhe wieder als stehend. userData.dyn legt es fest.
  function pruefen(sc) {
    const neu = []; let alle = 0, um = 0; sc.traverseVisible(o => {
      if (!o.isMesh || !o.castShadow) return; const d = o.userData; alle++; if (d.dyn || o.isSkinnedMesh) { if (!LG.dyn.has(o)) neu.push([o, 1]); return; }
      const e = o.matrixWorld.elements, k = e[0] * 3 + e[2] * 7 + e[5] * 11 + e[8] * 13 + e[12] * 17 + e[13] * 19 + e[14] * 23 + (o.isInstancedMesh ? o.instanceMatrix.version * .137 : 0); if (d.sk === undefined) { d.sk = k; d.sz = 0; return; }
      if (d.sk != k) { d.sk = k; um++; d.sz = Math.max(0, d.sz) + 1; if (d.sz >= 3 && !LG.dyn.has(o)) neu.push([o, 1]); } else { d.sz = Math.min(0, d.sz) - 1; if (d.sz < -40 && LG.dyn.has(o)) neu.push([o, 0]); } });
    if (um > alle * .4) return false; for (const [o, an] of neu) an ? LG.dyn.add(o) : LG.dyn.delete(o); for (const o of LG.dyn) { let p = o; while (p.parent) p = p.parent; if (p !== sc) LG.dyn.delete(o); } return neu.length > 0;
  }

  // ---------- Nur zeichnen, was im Bild liegt. Sammelnetze (Bäume, Laternen, Häuserteile, Möbel) werden je Exemplar geprüft, der Rest bleibt weg. Aus einem Raum heraus fällt so fast die ganze Stadt aus der Rechnung, das Bild bleibt gleich. ----------
  // Jedes Netz hat zwei verkürzte Fassungen seiner Listen: 0 für die Kamera, 1 für das Schattenlicht. Sie werden nur neu gefüllt, wenn sich der Blick oder das Netz ändert, und nur während des Zeichnens eingesetzt.
  const SB = { an: true, lauf: false, L: [], n: 0, r: new WeakMap(), f: new T.Frustum(), key: ['', ''], g: [], E: [[], []] }, m0 = new T.Matrix4(), m1 = new T.Matrix4(), v0 = new T.Vector3(), v8 = new T.Vector3(), v9 = new T.Vector3(), RND = 1.12;
  const eigenKugel = new WeakMap(); function huell(g) { // Kugel um ein einzelnes Exemplar (geometry.boundingSphere gilt bei Pflanzen für das ganze Feld)
    const p = g.attributes.position; let k = eigenKugel.get(p); if (k) return k; const b = new T.Box3().setFromBufferAttribute(p), c = b.getCenter(new T.Vector3()); let q = 0; for (let i = 0; i < p.count; i++) q = Math.max(q, v0.fromBufferAttribute(p, i).distanceToSquared(c)); eigenKugel.set(p, k = [c.x, c.y, c.z, Math.sqrt(q) * RND + .02]); return k; }
  const dehnung = e => Math.sqrt(Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6], e[8] * e[8] + e[9] * e[9] + e[10] * e[10]));
  function netze(sc) { const L = []; sc.traverse(o => { if (o.isInstancedMesh && !o.userData.dyn && !o.isSkinnedMesh && o.geometry.attributes.position) L.push(o); }); return L; }
  const listen = g => { const r = []; for (const k in g.attributes) if (g.attributes[k].isInstancedBufferAttribute) r.push(k); return r; };
  function kugelnVon(o, q) { // Mittelpunkt und Radius je Exemplar, in den Koordinaten des Netzes
    const n = o.instanceMatrix.count, a = o.instanceMatrix.array, [x, y, z, r] = huell(o.geometry); if (!q.k || q.k.length != n * 4) q.k = new Float32Array(n * 4); const K = q.k;
    for (let i = 0, j = 0; i < n; i++, j += 16) { K[i * 4] = a[j] * x + a[j + 4] * y + a[j + 8] * z + a[j + 12]; K[i * 4 + 1] = a[j + 1] * x + a[j + 5] * y + a[j + 9] * z + a[j + 13]; K[i * 4 + 2] = a[j + 2] * x + a[j + 6] * y + a[j + 10] * z + a[j + 14];
      K[i * 4 + 3] = r * Math.sqrt(Math.max(a[j] * a[j] + a[j + 1] * a[j + 1] + a[j + 2] * a[j + 2], a[j + 4] * a[j + 4] + a[j + 5] * a[j + 5] + a[j + 6] * a[j + 6], a[j + 8] * a[j + 8] + a[j + 9] * a[j + 9] + a[j + 10] * a[j + 10])); } }
  const kurz = a => { const q = new T.InstancedBufferAttribute(new a.array.constructor(a.array.length), a.itemSize, a.normalized); q.setUsage(T.DynamicDrawUsage); return q; };
  const ziehe = (a, b, I, n) => { const s = a.itemSize, A = a.array, B = b.array; for (let i = 0; i < n; i++) { const p = I[i] * s, t = i * s; for (let e = 0; e < s; e++) B[t + e] = A[p + e]; } b.updateRange.offset = 0; b.updateRange.count = n * s; b.needsUpdate = true; };
  let IX = new Uint32Array(1024);
  function sieben(o, w, neu) { // w: 0 Kamera, 1 Licht
    let q = SB.r.get(o); if (!q) SB.r.set(o, q = { v: -1, still: 0, F: [{}, {}] }); const g = o.geometry, im = o.instanceMatrix, F = q.F[w];
    if (q.v != im.version || q.p != g.attributes.position) { const erst = q.v < 0; q.still = erst || q.p != g.attributes.position ? q.still : Math.min(40, q.still + 4); q.v = im.version; q.p = g.attributes.position; q.F[0].ok = q.F[1].ok = q.da = false; } else if (q.still > 0 && w == 0) q.still--;
    F.weg = false; F.n = -1; if (q.still >= 24) return F.ok = false, F; if (!q.da) { kugelnVon(o, q); q.da = true; } // ab 24 bewegt es sich ständig: ganz zeichnen
    let st = o.count + '|' + g.id; const LI = listen(g); if (o.instanceColor) st += '|' + o.instanceColor.version; for (const k of LI) st += '|' + g.attributes[k].version;
    if (!neu && F.ok && F.st === st) { F.n = F.m; F.weg = F.m == 0; return F; }
    const P = SB.pl, K = q.k, n = Math.min(o.count, K.length / 4), e = o.matrixWorld.elements, dn = dehnung(e); if (IX.length < n) IX = new Uint32Array(n * 2); let m = 0;
    for (let i = 0; i < n; i++) { const a = K[i * 4], b = K[i * 4 + 1], c = K[i * 4 + 2], r = K[i * 4 + 3] * dn, x = e[0] * a + e[4] * b + e[8] * c + e[12], y = e[1] * a + e[5] * b + e[9] * c + e[13], z = e[2] * a + e[6] * b + e[10] * c + e[14]; let d = true; for (let p = 0; p < 24; p += 4) if (P[p] * x + P[p + 1] * y + P[p + 2] * z + P[p + 3] < -r) { d = false; break; } if (d) IX[m++] = i; }
    F.ok = true; F.st = st; if (m == n) { F.m = F.n = -1; return F; } F.m = F.n = m; F.weg = m == 0; if (!m) return F;
    if (!F.im || F.im.array.length != im.array.length) F.im = kurz(im); ziehe(im, F.im, IX, m); if (o.instanceColor) { if (!F.ic || F.ic.array.length != o.instanceColor.array.length) F.ic = kurz(o.instanceColor); ziehe(o.instanceColor, F.ic, IX, m); }
    let G = (F.G || (F.G = new Map())).get(g); if (!G) { G = new T.BufferGeometry(); for (const k in g.attributes) if (!LI.includes(k)) G.setAttribute(k, g.attributes[k]); G.index = g.index; G.groups = g.groups; G.boundingSphere = g.boundingSphere; F.A = F.A || {}; for (const k of LI) { const a = F.A[k]; G.setAttribute(k, a && a.array.length == g.attributes[k].array.length ? a : F.A[k] = kurz(g.attributes[k])); } F.G.set(g, G); }
    for (const k of LI) ziehe(g.attributes[k], G.attributes[k], IX, m); F.g = G; return F;
  }
  const ebenen = pv => { SB.f.setFromProjectionMatrix(pv); return SB.f.planes.flatMap(p => [p.normal.x, p.normal.y, p.normal.z, p.constant]); };
  function setzeEin(w, pv) { // Fassung w prüfen und einsetzen
    heraus(); const k = Array.from(pv.elements, v => v.toFixed(5)).join(), neu = k != SB.key[w], Z = SB.E[w]; SB.key[w] = k; SB.pl = ebenen(pv); Z.length = 0;
    for (const o of SB.L) { if (LG.dyn.has(o) || o.layers.mask == 0) continue; const F = sieben(o, w, neu); if (F.n >= 0) Z.push([o, F]); } tausche(w);
  }
  function tausche(w) { for (const [o, F] of SB.E[w]) { if (F.weg) { SB.g.push([o, 0, o.layers.mask]); o.layers.mask = 0; continue; } SB.g.push([o, 1, o.count, o.instanceMatrix, o.instanceColor, o.geometry]); o.count = F.n; o.instanceMatrix = F.im; if (o.instanceColor) o.instanceColor = F.ic; o.geometry = F.g; } }
  function heraus() { for (const [o, art, a, b, c, d] of SB.g) if (art) { o.count = a; o.instanceMatrix = b; o.instanceColor = c; o.geometry = d; } else o.layers.mask = a; SB.g.length = 0; }

  // Kugeln (Welt) um alles, was ein bewegtes Ding zeichnet, null = unbekannt
  function dynKugeln(o) {
    const e = o.matrixWorld.elements, R = []; if (o.userData.fleet) { for (const p of o.userData.fleet.uA) R.push([e[0] * p.x + e[8] * p.z + e[12], e[13] + .9, e[2] * p.x + e[10] * p.z + e[14], 4]); return R; }
    if (o.isSkinnedMesh) return [[e[12], e[13] + 1, e[14], 1.7]]; if (!o.isMesh || !o.geometry.attributes.position) return null; const [x, y, z, r] = huell(o.geometry);
    if (!o.isInstancedMesh) return [[e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14], r * dehnung(e)]]; if (o.count > 64) return null;
    for (let i = 0; i < o.count; i++) { m0.fromArray(o.instanceMatrix.array, i * 16).premultiply(o.matrixWorld); const a = m0.elements; R.push([a[0] * x + a[4] * y + a[8] * z + a[12], a[1] * x + a[5] * y + a[9] * z + a[13], a[2] * x + a[6] * y + a[10] * z + a[14], r * dehnung(a)]); } return R;
  }
  const drin = (P, x, y, z, r) => { for (let p = 0; p < 24; p += 4) if (P[p] * x + P[p + 1] * y + P[p + 2] * z + P[p + 3] < -r) return false; return true; };
  const flicken = new T.Mesh(new T.BufferGeometry(), null), FS = new T.Scene(); flicken.frustumCulled = false; FS.add(flicken); flicken.geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(6 * 3 * 256), 3).setUsage(T.DynamicDrawUsage));

  function lagen(ren) {
    const sm = ren.shadowMap, alt = sm.render, leer = ren.clear; let vor = null; sm.render = function (lichter, sc, cam) { try { schatten(lichter, sc, cam); } finally { if (SB.lauf) { heraus(); tausche(0); } } }; // zurück auf die Fassung der Kamera
    function schatten(lichter, sc, cam) {
      if (!lichter.length || !sm.enabled) return; const sh = lichter[0].shadow; if (LG.n++ % 15 == 0 && pruefen(sc)) sm.needsUpdate = true;
      if (sm.needsUpdate || !sh.map || !LG.fest) {
        sm.needsUpdate = true; for (const o of LG.dyn) o.castShadow = false; if (SB.lauf) { sh.updateMatrices(lichter[0]); setzeEin(1, m1.multiplyMatrices(sh.camera.projectionMatrix, sh.camera.matrixWorldInverse)); } alt.call(sm, lichter, sc, cam); heraus(); vor = []; for (const o of LG.dyn) o.castShadow = true; const w = sh.map.width, h = sh.map.height;
        if (!LG.fest || LG.fest.width != w) { if (LG.fest) LG.fest.dispose(); LG.fest = new T.WebGLRenderTarget(w, h, { minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false }); }
        const z = ren.getRenderTarget(), ac = ren.autoClear; ren.autoClear = false; kopie.uniforms.t.value = sh.map.texture; quad.material = kopie; ren.setRenderTarget(LG.fest); ren.render(qs, qc); ren.setRenderTarget(z); ren.autoClear = ac; LG.voll = true;
      } else LG.voll = false;
      // Bewegte Dinge, deren Schatten im Bild liegen kann. Aufgefrischt werden nur die Stellen, an denen sie eben standen und jetzt stehen
      sh.updateMatrices(lichter[0]); const S = m1.multiplyMatrices(sh.camera.projectionMatrix, sh.camera.matrixWorldInverse).elements, tx = 2 / sh.map.width, R = [], L = LG.liste.children, sd = v8.setFromMatrixPosition(lichter[0].matrixWorld).sub(v9.setFromMatrixPosition(lichter[0].target.matrixWorld)).normalize(), P = SB.vp && ebenen(SB.vp); let alles = !SB.an; L.length = 0;
      for (const o of LG.dyn) { let p = o, v = true; while (p) { if (!p.visible) { v = false; break; } p = p.parent; } if (!v) continue; const K = SB.an ? dynKugeln(o) : null; if (!K) { alles = true; L.push(o); continue; }
        if (P && !K.some(([x, y, z, r]) => { const h = Math.max(0, y + 3) / Math.max(.15, sd.y); for (let i = 0; i < 4; i++) { const t = h * (i + .5) / 4; if (drin(P, x - sd.x * t, y - sd.y * t, z - sd.z * t, r + h / 8 + .3)) return true; } return false; })) continue;
        L.push(o); for (const [x, y, z, r] of K) { const u = S[0] * x + S[4] * y + S[8] * z + S[12], w = S[1] * x + S[5] * y + S[9] * z + S[13], q = r * Math.hypot(S[0], S[4], S[8]) + tx * 3; if (Math.abs(u) < 1 + q && Math.abs(w) < 1 + q) R.push([u, w, q]); } }
      const Q = vor; vor = alles ? null : R; if (Q && !Q.length && !L.length) { sm.needsUpdate = false; return; } sm.needsUpdate = true; // Q: wo zuletzt Bewegtes stand, null = überall
      ren.clear = () => { ren.clear = leer; const ac = ren.autoClear; ren.autoClear = false; zurueck.uniforms.t.value = LG.fest.texture; if (Q && Q.length <= 256) { const p = flicken.geometry.attributes.position; Q.forEach(([x, y, q], i) => { const a = x - q, b = x + q, c = y - q, d = y + q; p.array.set([a, c, 0, b, c, 0, b, d, 0, a, c, 0, b, d, 0, a, d, 0], i * 18); }); p.needsUpdate = true; flicken.geometry.setDrawRange(0, Q.length * 6); flicken.material = zurueck; if (Q.length) ren.render(FS, qc); } else { quad.material = zurueck; ren.render(qs, qc); } ren.autoClear = ac; };
      try { alt.call(sm, lichter, LG.liste, cam); } finally { ren.clear = leer; sm.needsUpdate = false; }
    }
  }

  // ---------- Umgebungslicht ----------
  const env = {}; let ren = null, now = null;
  const loadEnv = n => env[n] || (env[n] = new Promise((ok, no) => new L.RGBELoader().load(DIR + n + '.hdr', t => { const g = new T.PMREMGenerator(ren), r = g.fromEquirectangular(t); t.dispose(); g.dispose(); ok(r.texture); }, undefined, no)));

  // ---------- Nachbearbeitung ----------
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); qs.add(quad); quad.frustumCulled = false;
  const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', pass = (fs, un = {}) => new SM({ vertexShader: VS, fragmentShader: 'varying vec2 u;\n' + fs, uniforms: Object.fromEntries(Object.entries(un).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false });
  const P = {
    ao: pass(`uniform sampler2D tD;uniform mat4 iP;uniform vec2 px;uniform float R,near,far,pk;
      vec3 vp(vec2 q){float d=texture2D(tD,q).r;vec4 p=iP*vec4(q*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}
      void main(){ float d0=texture2D(tD,u).r; if(d0>.99999){gl_FragColor=vec4(1.,0.,0.,1.);return;} vec3 p=vp(u),a=vp(u+vec2(px.x,0.))-p,b=p-vp(u-vec2(px.x,0.)),c=vp(u+vec2(0.,px.y))-p,e=p-vp(u-vec2(0.,px.y));
        vec3 dx=abs(a.z)<abs(b.z)?a:b,dy=abs(c.z)<abs(e.z)?c:e,n=normalize(cross(dx,dy)); float an=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853,o=0.,rs=R*pk/-p.z;
        for(int i=0;i<18;i++){ float t=(float(i)+.5)/18.,r=t*t*.92+.08*t,w=float(i)*2.3999632+an; vec2 q=u+vec2(cos(w),sin(w))*r*rs*vec2(px.y>0.?px.x/px.y:1.,1.); vec3 v=vp(q)-p; float vv=dot(v,v),vn=dot(v,n)-.012*-p.z*.02-R*.02; o+=max(0.,1.-vv/(R*R))*max(0.,vn/sqrt(vv+1e-5)); }
        gl_FragColor=vec4(clamp(1.-o/18.*3.1,0.,1.),-p.z/far,0.,1.); }`, { tD: null, iP: new T.Matrix4(), px: new T.Vector2(), R: .5, near: .1, far: 100, pk: 1 }),
    blur: pass(`uniform sampler2D t;uniform vec2 d;void main(){vec2 c=texture2D(t,u).rg;float s=c.r,w=1.;for(int i=-3;i<=3;i++){if(i==0)continue;vec2 q=texture2D(t,u+d*float(i)).rg;float k=exp(-float(i*i)*.12)*max(0.,1.-abs(q.g-c.g)/(c.g*.012+1e-5));s+=q.r*k;w+=k;}gl_FragColor=vec4(s/w,c.g,0.,1.);}`, { t: null, d: new T.Vector2() }),
    down: pass(`uniform sampler2D t;uniform vec2 px;uniform float th;void main(){vec3 s=vec3(0.);float w=0.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec3 c=texture2D(t,u+vec2(float(i),float(j))*px).rgb;c=c.r+c.g+c.b<1e5?min(c,vec3(24.)):vec3(0.);float k=(i==0?2.:1.)*(j==0?2.:1.);if(th>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(th,th*2.2,l);k/=1.+l*.25;}s+=c*k;w+=k;}gl_FragColor=vec4(s/w,1.);}`, { t: null, px: new T.Vector2(), th: 0 }),
    up: pass(`uniform sampler2D t,b;uniform vec2 px;uniform float k;void main(){vec3 s=vec3(0.);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)s+=texture2D(t,u+vec2(float(i),float(j))*px).rgb*(i==0?2.:1.)*(j==0?2.:1.);gl_FragColor=vec4(texture2D(b,u).rgb+s/16.*k,1.);}`, { t: null, b: null, px: new T.Vector2(), k: 1 }),
    end: pass(`uniform sampler2D t,tA,tB;uniform float ex,kA,kB,sat,con;uniform vec2 px;
      vec3 film(vec3 x){const mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=A*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081);return clamp(B*x,0.,1.);}
      void main(){ vec3 c=texture2D(t,u).rgb; c=c.r+c.g+c.b<1e5?max(c,vec3(0.)):vec3(.2); float a=mix(1.,texture2D(tA,u).r,kA); c*=mix(pow(vec3(a),vec3(1.05,1.18,1.25)),vec3(1.),smoothstep(1.2,3.,max(c.r,max(c.g,c.b)))); c+=texture2D(tB,u).rgb*kB; c*=ex;
        float l=dot(c,vec3(.2126,.7152,.0722)); c=max(mix(vec3(l),c,sat),vec3(0.)); c=film(c); c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c)); c=mix(c,c*c*(3.-2.*c),con);
        vec2 q=u-.5; c*=1.-dot(q,q)*.22; c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.; gl_FragColor=vec4(c,1.); }`, { t: null, tA: null, tB: null, ex: 1, kA: 1, kB: .5, sat: O.stil == 'echt' ? 1 : 1.06, con: .18, px: new T.Vector2() }),
  };
  const rt = (w, h, o = {}) => new T.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, ...o });
  let R = null; const sz = new T.Vector2();
  function targets(w, h) {
    if (R && R.w == w && R.h == h) return R; if (R) [R.main, R.a, R.b, ...R.d, ...R.u].forEach(q => q.dispose());
    R = { w, h, main: rt(w, h, { depthBuffer: true, samples: 4 }), a: rt(w / 2, h / 2), b: rt(w / 2, h / 2), d: [], u: [] }; R.main.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType);
    for (let i = 1; i < 7; i++) { R.d.push(rt(w >> i, h >> i)); R.u.push(rt(w >> i, h >> i)); } return R;
  }
  const run = (m, to, o) => { for (const k in o) { const v = m.uniforms[k]; if (v.value && v.value.isVector2 && Array.isArray(o[k])) v.value.set(...o[k]); else v.value = o[k]; } quad.material = m; ren.setRenderTarget(to); ren.render(qs, qc); };

  // ---------- Bild zeichnen ----------
  // i: { sun, hemi, lamps, RL, raum 0..1, d = Abstand der Kamera, schilder }
  const lin = (c, k) => { c.r = Math.pow(Math.max(0, c.r), 2.2) * k; c.g = Math.pow(Math.max(0, c.g), 2.2) * k; c.b = Math.pow(Math.max(0, c.b), 2.2) * k; }, PI = Math.PI;
  const linV = (o, k) => { for (const a of ['x', 'y', 'z']) o[a] = Math.pow(Math.max(0, o[a] / PI), 2.2) * PI * k; };
  const Z = { sonne: 5.2, himmel: .62, umgebung: .5, raumSonne: 5.4, raumHimmel: .95, lampe: 2.6, bild: 1.6, ex: .92, exKarte: O.stil == 'echt' ? 1.42 : .86 };
  function licht(sc, i) {
    const { sun, hemi, lamps, RL } = i, sI = sun.intensity, hI = hemi.intensity; lin(sun.color, 1); sun.intensity = Math.pow(sI, 1.4) * Z.sonne * O.licht; lin(hemi.color, 1); lin(hemi.groundColor, 1); hemi.intensity = Math.pow(hI, 1.4) * Z.himmel * O.licht;
    if (RL.rK.x) { linV(RL.rSun, Z.raumSonne); linV(RL.rSky, Z.raumHimmel); linV(RL.rGr, Z.raumHimmel); linV(RL.rGlow, .5); } /* nur wenn die Werte in diesem Bild neu gesetzt wurden */ for (const l of lamps) if (l.intensity) { lin(l.color, 1); l.intensity *= Z.lampe; }
    if (sc.background && sc.background.isColor) lin(sc.background, 1);
    const c = sun.shadow.camera, rad = c.right; sun.shadow.radius = (c.far - c.near) * .045 / (2 * rad); // Sonne etwas größer als echt, das gibt weiche Ränder
    if (sun.shadow.mapSize.x < 4096) { sun.shadow.mapSize.set(4096, 4096); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } ren.shadowMap.needsUpdate = true; }
    if (Ultra.neu) { Ultra.neu = false; ren.shadowMap.needsUpdate = true; }
    if (!env.p) { env.p = 1; loadEnv('park').then(t => { now = t; ren.shadowMap.needsUpdate = true; }); } sc.environment = now; KE.value = Z.umgebung * Math.min(1, .25 + hI * 1.2);
  }
  // KE: Umgebungslicht, KB: Leuchtflächen (am Tag gedämpft), für alle Materialien gemeinsam
  const KE = { value: .5 }; swap('envmap_physical_pars_fragment', /envMapIntensity(?=;)|\* envMapIntensity/g, m => m[0] == '*' ? '* envMapIntensity * uKE' : m); C.envmap_common_pars_fragment = 'uniform float uKE;\n' + C.envmap_common_pars_fragment;
  const KB = { value: 1.25 }; for (const k of ['standard', 'physical']) T.ShaderLib[k].uniforms.uKE = KE; for (const k of ['basic', 'sprite']) T.ShaderLib[k].uniforms.uKB = KB; const cl = T.UniformsUtils.clone;
  T.UniformsUtils.clone = s => { const r = cl(s); if (s.uKE) r.uKE = KE; if (s.uKB) r.uKB = KB; return r; };
  function bild(r, sc, cam, i) {
    if (!ren) lagen(r); ren = r; if (Ultra.fern) Ultra.fern(i.raum > .5 ? 0 : i.d); ren.getDrawingBufferSize(sz); const q = targets(sz.x, sz.y), neu = Ultra.neu; licht(sc, i); const auto = ren.autoClear;
    for (const s of i.schilder) if (s) { s.userData.v = s.visible; s.visible = false; }
    KB.value = i.raum > .5 ? 1.25 : .3 + 1.1 * (i.nacht || 0); ren.setRenderTarget(q.main); if (SB.an) { if (SB.n++ % 30 == 0 || neu) SB.L = netze(sc); sc.updateMatrixWorld(); cam.updateMatrixWorld(); sc.matrixWorldAutoUpdate = false; SB.vp = (SB.vp || new T.Matrix4()).multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); setzeEin(0, SB.vp); SB.lauf = true; } try { ren.render(sc, cam); } finally { SB.lauf = false; heraus(); sc.matrixWorldAutoUpdate = true; } KB.value = 1; const info = { calls: ren.info.render.calls, tris: ren.info.render.triangles };
    const w2 = q.a.width, h2 = q.a.height;
    if (O.ao) { run(P.ao, q.a, { tD: q.main.depthTexture, iP: cam.projectionMatrixInverse, px: [1 / w2, 1 / h2], R: i.raum > .5 ? .55 : Math.max(1.2, Math.min(9, i.d * .03)), far: cam.far, pk: .5 * cam.projectionMatrix.elements[5] }); for (let k = 0; k < 2; k++) { run(P.blur, q.b, { t: q.a.texture, d: [1 / w2, 0] }); run(P.blur, q.a, { t: q.b.texture, d: [0, 1 / h2] }); } }
    let s = q.main.texture, W = sz.x, H = sz.y; q.d.forEach((d, k) => { run(P.down, d, { t: s, px: [1 / W, 1 / H], th: k ? 0 : 1.05 }); s = d.texture; W = d.width; H = d.height; });
    let b = q.d[5].texture; for (let k = 4; k >= 0; k--) { run(P.up, q.u[k], { t: b, b: q.d[k].texture, px: [1 / q.d[k + 1].width, 1 / q.d[k + 1].height], k: .9 }); b = q.u[k].texture; }
    run(P.end, null, { t: q.main.texture, tA: q.a.texture, tB: b, ex: Z.ex + (Z.exKarte - Z.ex) * (1 - i.raum), kA: O.ao, kB: O.bloom * .22 });
    ren.autoClear = false; const bg = sc.background, en = sc.environment; sc.background = null; const kids = i.schilder.filter(s => s && s.userData.v); if (kids.length) { KB.value = -1; for (const s of kids) { s.visible = true; OS.children = [s]; const p = s.parent; ren.render(OS, cam); s.parent = p; } KB.value = 1; } OS.children = []; sc.background = bg; sc.environment = en; ren.autoClear = auto;
    return info;
  }
  // Kartenbilder fürs Menü (cardIcon in js/world.js): lineares Licht auslesen und in Bildschirmwerte umrechnen
  function pixel(r, t) {
    const n = t.width * t.height * 4, h = new Uint16Array(n), b = new Uint8Array(n), f = T.DataUtils.fromHalfFloat; r.readRenderTargetPixels(t, 0, 0, t.width, t.height, h);
    for (let i = 0; i < n; i += 4) { const a = Math.min(1, f(h[i + 3])); b[i + 3] = a * 255; if (a > 0) for (let k = 0; k < 3; k++) b[i + k] = Math.min(255, 255 * Math.pow(Math.max(0, f(h[i + k]) * Z.bild / a), 1 / 2.2)); } return b;
  }
  // Fortschritt beim Start in Prozent. Neue Aufträge können während des Ladens dazukommen
  async function laden(sag) {
    let n = 0, fertig = 0; const gesehen = new Set(); while (true) { const neu = [...Object.values(env).filter(e => e.then), ...Ultra.warte].filter(p => !gesehen.has(p)); if (!neu.length && n) break;
      for (const p of neu) { gesehen.add(p); n++; const zu = () => { fertig++; sag(Math.round(fertig / n * 100)); }; p.then(zu, zu); } await Promise.allSettled(neu); await new Promise(r => setTimeout(r, 60)); }
  }
  const OS = new T.Scene(); OS.matrixAutoUpdate = false; OS.matrixWorldAutoUpdate = false;

  return { O, Z, P, L, DIR, SB, LG, bild, pixel, laden, warte: [], ready: () => Promise.all([...Object.values(env).filter(e => e.then), ...Ultra.warte]).then(() => new Promise(r => setTimeout(r, 50))) };
})();
window.Ultra = Ultra;
