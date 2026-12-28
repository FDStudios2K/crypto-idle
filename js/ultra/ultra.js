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
  const zurueck = new SM({ vertexShader: kopie.vertexShader, fragmentShader: '#include <packing>\nvarying vec2 u;uniform sampler2D t;void main(){vec4 c=texture2D(t,u);gl_FragColor=c;gl_FragDepthEXT=min(1.,unpackRGBAToDepth(c));}', uniforms: { t: { value: null } }, depthFunc: T.AlwaysDepth, blending: T.NoBlending });
  // Was sich in drei Prüfungen nacheinander bewegt hat, gilt als bewegt, nach langer Ruhe wieder als stehend. userData.dyn legt es fest.
  function pruefen(sc) {
    const neu = []; let alle = 0, um = 0; sc.traverseVisible(o => {
      if (!o.isMesh || !o.castShadow) return; const d = o.userData; alle++; if (d.dyn || o.isSkinnedMesh) { if (!LG.dyn.has(o)) neu.push([o, 1]); return; }
      const e = o.matrixWorld.elements, k = e[0] * 3 + e[2] * 7 + e[5] * 11 + e[8] * 13 + e[12] * 17 + e[13] * 19 + e[14] * 23 + (o.isInstancedMesh ? o.instanceMatrix.version * .137 : 0); if (d.sk === undefined) { d.sk = k; d.sz = 0; return; }
      if (d.sk != k) { d.sk = k; um++; d.sz = Math.max(0, d.sz) + 1; if (d.sz >= 3 && !LG.dyn.has(o)) neu.push([o, 1]); } else { d.sz = Math.min(0, d.sz) - 1; if (d.sz < -40 && LG.dyn.has(o)) neu.push([o, 0]); } });
    if (um > alle * .4) return false; for (const [o, an] of neu) an ? LG.dyn.add(o) : LG.dyn.delete(o); for (const o of LG.dyn) { let p = o; while (p.parent) p = p.parent; if (p !== sc) LG.dyn.delete(o); } return neu.length > 0;
  }
  function lagen(ren) {
    const sm = ren.shadowMap, alt = sm.render, leer = ren.clear; sm.render = function (lichter, sc, cam) {
      if (!lichter.length || !sm.enabled) return; const sh = lichter[0].shadow; if (LG.n++ % 15 == 0 && pruefen(sc)) sm.needsUpdate = true;
      if (sm.needsUpdate || !sh.map || !LG.fest) {
        sm.needsUpdate = true; for (const o of LG.dyn) o.castShadow = false; alt.call(sm, lichter, sc, cam); for (const o of LG.dyn) o.castShadow = true; const w = sh.map.width, h = sh.map.height;
        if (!LG.fest || LG.fest.width != w) { if (LG.fest) LG.fest.dispose(); LG.fest = new T.WebGLRenderTarget(w, h, { minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false }); }
        const z = ren.getRenderTarget(), ac = ren.autoClear; ren.autoClear = false; kopie.uniforms.t.value = sh.map.texture; quad.material = kopie; ren.setRenderTarget(LG.fest); ren.render(qs, qc); ren.setRenderTarget(z); ren.autoClear = ac; LG.voll = true;
      } else LG.voll = false;
      const L = LG.liste.children; L.length = 0; for (const o of LG.dyn) { let p = o, v = true; while (p) { if (!p.visible) { v = false; break; } p = p.parent; } if (v) L.push(o); }
      if (!L.length && LG.voll) return; sm.needsUpdate = true;
      ren.clear = () => { ren.clear = leer; const ac = ren.autoClear; ren.autoClear = false; zurueck.uniforms.t.value = LG.fest.texture; quad.material = zurueck; ren.render(qs, qc); ren.autoClear = ac; };
      try { alt.call(sm, lichter, LG.liste, cam); } finally { ren.clear = leer; sm.needsUpdate = false; }
    };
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
    if (!ren) lagen(r); ren = r; if (Ultra.fern) Ultra.fern(i.raum > .5 ? 0 : i.d); ren.getDrawingBufferSize(sz); const q = targets(sz.x, sz.y); licht(sc, i); const auto = ren.autoClear;
    for (const s of i.schilder) if (s) { s.userData.v = s.visible; s.visible = false; }
    KB.value = i.raum > .5 ? 1.25 : .3 + 1.1 * (i.nacht || 0); ren.setRenderTarget(q.main); ren.render(sc, cam); KB.value = 1; const info = { calls: ren.info.render.calls, tris: ren.info.render.triangles };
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

  return { O, Z, P, L, DIR, bild, pixel, laden, warte: [], ready: () => Promise.all([...Object.values(env).filter(e => e.then), ...Ultra.warte]).then(() => new Promise(r => setTimeout(r, 50))) };
})();
window.Ultra = Ultra;
