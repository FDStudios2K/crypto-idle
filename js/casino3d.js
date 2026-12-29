/* Gemeinsame 3D-Bühne der Casinospiele: eigener kleiner Renderer über der angehaltenen Karte, Licht, Teilchen, Münzregen, Texte, Zeitleiste. Spiele: casino-slots.js, casino-tisch.js, Oberfläche: ui-casino.js.
   Eigene Shader mit Farben in Bildschirmwerten (roh = Ultra lässt sie in Ruhe), sieht deshalb in jeder Grafikstufe gleich aus. Bilder in img/casino (tools/casino/bilder.py).
   const S = Casino3D.start(host, { low }) oder null; S.sc Szene, S.cam Kamera, S.jeden(fn(dt)) je Bild, S.tw(Sekunden, fn(0..1), Kurve) und S.wait(Sekunden) als Versprechen, S.stop() */
const Casino3D = (() => {
  const T = window.THREE; if (!T) return null;
  const PI = Math.PI, rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, pick = a => a[Math.floor(Math.random() * a.length)];
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }, vec = h => new T.Vector3(...rgb(h));
  const EASE = { lin: k => k, out: k => 1 - (1 - k) ** 3, in: k => k ** 3, io: k => k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2, back: k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2, elast: k => k <= 0 ? 0 : k >= 1 ? 1 : 2 ** (-9 * k) * Math.sin((k * 9 - .75) * 2 * PI / 3) + 1, boing: k => { const n = 7.5625, d = 2.75; return k < 1 / d ? n * k * k : k < 2 / d ? n * (k -= 1.5 / d) * k + .75 : k < 2.5 / d ? n * (k -= 2.25 / d) * k + .9375 : n * (k -= 2.625 / d) * k + .984375; } };
  const HELL = 'vec3 hell(vec3 c){float m=max(c.r,max(c.g,c.b));return m>1.?mix(c/m,vec3(1.),clamp((m-1.)*.3,0.,1.)):c;}\n', NOISE = 'float h1(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}\n';
  // Raum als Formel: dunkles Pflaume, große warme Lampe oben links, Streifen rechts. Glanz ist die Spiegelung davon
  const RAUM = 'vec3 raum(vec3 r){vec3 c=mix(vec3(.05,.03,.07),vec3(.32,.25,.38),smoothstep(-.4,1.,r.y));c+=vec3(1.,.92,.78)*3.*smoothstep(.76,.93,dot(r,normalize(vec3(-.5,.62,.6))));c+=vec3(1.,.78,.5)*1.6*smoothstep(.88,.97,dot(r,normalize(vec3(.9,.25,.35))));c+=vec3(.8,.6,1.)*.8*smoothstep(.9,.99,dot(r,normalize(vec3(.35,-.3,.88))));c+=vec3(.8,.75,1.)*.8*smoothstep(.55,.95,r.y);return c;}\n';
  const ADD = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }; // Farbe schon mit Deckkraft malgenommen, a = 0 heißt Licht
  const sm = o => new T.ShaderMaterial({ ...o, fragmentShader: '/*roh*/\n' + o.fragmentShader });

  // ---------- Stoff: Metall, Lack, Filz, Holz, Papier ----------
  const MV = `varying vec3 vN,vP,vO,vC;varying vec2 vU;
    void main(){vU=uv;vO=position;vec4 p=vec4(position,1.);vec3 n=normal;vC=vec3(1.);
    #ifdef USE_INSTANCING
      p=instanceMatrix*p;n=mat3(instanceMatrix)*n;
    #endif
    #ifdef USE_INSTANCING_COLOR
      vC=instanceColor;
    #endif
    vec4 w=modelMatrix*p;vP=w.xyz;vN=mat3(modelMatrix)*n;gl_Position=projectionMatrix*viewMatrix*w;}`;
  const MF = NOISE + HELL + RAUM + `varying vec3 vN,vP,vO,vC;varying vec2 vU;uniform vec3 uA,uE,uCam,uAmb;uniform float uMe,uGl,uK,uArt,uR0;
    #ifdef KARTE
      uniform sampler2D uMap;uniform vec4 uTr;
    #endif
    #ifdef DOPPEL
      uniform sampler2D uMap2;
    #endif
    vec3 L(vec3 c){return pow(c,vec3(2.2));}
    void main(){vec3 n=normalize(vN),v=normalize(uCam-vP),a=L(uA*vC);float al=1.,gl=uGl,me=uMe;if(dot(n,v)<0.)n=-n;
      #ifdef KARTE
        vec4 t=texture2D(uMap,vU*uTr.xy+uTr.zw);
        #ifdef DOPPEL
          if(vO.z<0.)t=texture2D(uMap2,vec2(1.-vU.x,vU.y));
        #endif
        a*=L(t.rgb);al=t.a;if(al<.5)discard;
      #endif
      if(uArt>.5&&uArt<1.5){float f=ns(vP.xz*70.)*.5+ns(vP.xz*vec2(190.,160.))*.5;a*=.80+.36*f;a*=.9+.2*ns(vP.xz*1.3);n=normalize(n+vec3(ns(vP.xz*90.)-.5,0.,ns(vP.zx*90.)-.5)*.25);}
      else if(uArt>1.5&&uArt<2.5){float g=ns(vec2(vU.x*70.,vU.y*3.))*.55+ns(vec2(vU.x*16.,vU.y*1.4)+3.)*.6;a*=.55+.62*g;}
      else if(uArt>2.5){float r=length(vO.xz)/uR0,w=fract(atan(vO.z,vO.x)*1.27324+.5);float s=step(.30,w)*step(w,.70);a=mix(a,vec3(.86,.80,.72),s*step(.74,r));a=mix(a,L(vec3(1.,.78,.32)),smoothstep(.03,.015,abs(r-.70)));a*=1.-.25*smoothstep(.02,.01,abs(r-.5));}
      vec3 k=normalize(vec3(-.45,.8,.6));float nl=dot(n,k),w=clamp(nl*.75+.25,0.,1.);
      vec3 li=uAmb*mix(vec3(.55,.42,.6),vec3(1.05,.95,1.1),n.y*.5+.5)+vec3(1.45,1.32,1.12)*w*w+vec3(.6,.36,.22)*max(0.,dot(n,normalize(vec3(.9,.1,.35))))*.6;
      float fr=pow(1.-max(0.,dot(n,v)),4.);vec3 f0=mix(vec3(.045),a,me),sp=raum(reflect(-v,n))*(f0+(1.-f0)*fr*.6)*gl;
      vec3 c=a*li*(1.-me*.7)*uK+sp*(1.+me*1.15)*uK+uE*vC;c=c*(1.+c*.12)/(1.+c*.42);gl_FragColor=vec4(hell(pow(max(c,0.),vec3(1./2.2))),1.);}`;
  const kam = { value: new T.Vector3() }, amb = { value: new T.Vector3(.5, .45, .52) };
  // o: me Metall, gl Glanz, e Leuchtfarbe, art 1 Filz 2 Holz 3 Jeton mit Radius r, map Textur (map2 Rückseite), tr [Skala x, y, Versatz x, y]
  const stoff = (farbe, o = {}) => sm({ vertexShader: MV, fragmentShader: MF, defines: o.map ? o.map2 ? { KARTE: 1, DOPPEL: 1 } : { KARTE: 1 } : {}, side: o.side ?? T.FrontSide, uniforms: { uA: { value: vec(farbe) }, uE: { value: o.e ? vec(o.e) : new T.Vector3() }, uMe: { value: o.me || 0 }, uGl: { value: o.gl ?? .4 }, uK: { value: o.k ?? 1 }, uArt: { value: o.art || 0 }, uCam: kam, uAmb: amb, uMap: { value: o.map || null }, uMap2: { value: o.map2 || null }, uR0: { value: o.r || 1 }, uTr: { value: new T.Vector4(...(o.tr || [1, 1, 0, 0])) } } });

  // ---------- Formen ----------
  function geo(pos, nor, uv, idx) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g; }
  // Profil p = [[Abstand nach außen, Höhe z, Normale außen, Normale z]] einmal um ein Rechteck mit runden Ecken (halbe Maße w, h, Radius r) in der x-y-Ebene
  function rahmen(p, w, h, r, seg = 8) {
    const P = [], N = [], U = [], I = [], m = 4 * (seg + 1) + 1; let len = 0; p.forEach(([o, z, no, nz], i) => { for (let k = 0; k < m; k++) { const kk = k % (m - 1), e = Math.floor(kk / (seg + 1)), a = (e * 90 + (kk % (seg + 1)) * 90 / seg) * PI / 180, C = Math.cos(a), S = Math.sin(a), rr = Math.max(.001, r + o), cx = (w - r) * [1, -1, -1, 1][e], cy = (h - r) * [1, 1, -1, -1][e]; P.push(cx + C * rr, cy + S * rr, z); N.push(C * no, S * no, nz); U.push(k / (m - 1), i / (p.length - 1)); } });
    for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < m - 1; k++) { const a = i * m + k; I.push(a, a + m, a + 1, a + 1, a + m, a + m + 1); } return geo(P, N, U, I);
  }
  const bogen = (o, z, r, a, b, n = 6) => Array.from({ length: n + 1 }, (_, i) => { const w = (a + (b - a) * i / n) * PI / 180; return [o + Math.cos(w) * r, z + Math.sin(w) * r, Math.cos(w), Math.sin(w)]; });
  // Drehkörper: Punkte [Radius, Höhe] von unten nach oben, dann zeigt die Außenseite nach außen
  const drehe = (pts, n = 48) => new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), n);
  function platte(w, h, d, r, seg = 5) { // Quader mit runden Ecken, liegt in x-y, Vorderseite +z, Bildkoordinaten 0 bis 1 auf beiden Seiten
    const s = new T.Shape(), a = w / 2, b = h / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -PI / 2, 0); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, PI / 2); s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, PI / 2, PI); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, PI, PI * 1.5);
    const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: seg }), p = g.attributes.position, u = g.attributes.uv; g.translate(0, 0, -d / 2); for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5); return g;
  }
  // Münze mit Rand und Rillen
  function muenze(n = 28) { return drehe([[0, -.05], [.34, -.05], [.36, -.075], [.46, -.075], [.5, -.045], [.5, .045], [.46, .075], [.36, .075], [.34, .05], [0, .05]], n); }

  // ---------- Bilder und Texte ----------
  const Bild = {}; // bleibt zwischen zwei Spielen geladen
  const lade = name => Bild[name] || (Bild[name] = new Promise((ok, no) => new T.TextureLoader().load(`img/casino/${name}.webp`, t => { t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; ok(t); }, undefined, e => { delete Bild[name]; no(e); })));
  const zeichne = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.anisotropy = 4; t.premultiplyAlpha = true; return t; };
  const TX = new Map();
  function text(s, o = {}) { // Schrift mit Rand, als Textur; o: f Farbe oben, g Farbe unten, r Randfarbe
    const k = s + JSON.stringify(o); let t = TX.get(k); if (t) return t; const px = 96, c = document.createElement('canvas'), x = c.getContext('2d'), font = `400 ${px}px "Lilita One", Rubik, system-ui, sans-serif`; x.font = font; const w = Math.ceil(x.measureText(s).width) + 36, h = 128; c.width = w; c.height = h; x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 20; x.strokeStyle = o.r || '#3a1206'; x.strokeText(s, w / 2, h / 2 + 7); x.lineWidth = 14; x.strokeText(s, w / 2, h / 2 + 3); x.fillStyle = o.g || '#ffd23f'; x.fillText(s, w / 2, h / 2 + 3);
    if (o.f) { x.save(); x.beginPath(); x.rect(0, 0, w, h * .5); x.clip(); x.fillStyle = o.f; x.fillText(s, w / 2, h / 2 + 3); x.restore(); } t = new T.CanvasTexture(c); t.premultiplyAlpha = true; t.anisotropy = 4; t.asp = w / h; TX.set(k, t); if (TX.size > 160) { const [a, b] = TX.entries().next().value; b.dispose(); TX.delete(a); } return t;
  }
  const TXM = () => sm({ ...ADD, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 vU;uniform sampler2D uMap;uniform float uO;void main(){gl_FragColor=texture2D(uMap,vU)*uO;}', uniforms: { uMap: { value: null }, uO: { value: 1 } }, depthTest: false });
  const flach = new T.PlaneGeometry(1, 1);

  // Hintergrund: Bild füllend, bewegt sich leicht mit der Kamera, Nebel und Staub im Licht, uFrei färbt auf Freispiele um
  const BGF = NOISE + HELL + `varying vec2 vU;uniform sampler2D uB;uniform vec4 uTr;uniform vec2 uV,uS;uniform vec3 uC;uniform float uT,uFrei,uDark,uFl,uRay;
    void main(){vec2 u=(vU-.5)*uTr.xy+uTr.zw+uV;vec3 c=texture2D(uB,u).rgb;float l=dot(c,vec3(.3,.59,.11));vec2 q=vU-vec2(.5,.52);q.x*=uS.x/uS.y;float d=length(q);
      float fl=.93+.07*ns(vec2(uT*2.3,floor(vU.x*5.)))+.04*sin(uT*1.7+vU.x*9.);c*=mix(1.,fl,smoothstep(.35,.9,l));
      float ne=ns(vU*vec2(3.,2.)+vec2(uT*.05,uT*.02))*ns(vU*vec2(7.,5.)-vec2(uT*.09,0.));c+=vec3(.35,.24,.42)*ne*.22*(1.-vU.y);
      vec3 f=mix(vec3(l),c,1.15)*mix(vec3(1.),uC*1.5,.55)+uC*l*l*.55;c=mix(c,f,uFrei);
      float an=atan(q.y,q.x),ra=pow(.5+.5*sin(an*9.+uT*.25),2.)*.7+pow(.5+.5*sin(an*14.-uT*.34+1.7),3.)*.5;c+=uC*ra*uRay*exp(-d*1.1);
      c*=1.-smoothstep(.35,1.25,d)*.55;c*=1.-uDark;c+=uFl*mix(uC,vec3(1.),.5)*exp(-d*1.4);c=hell(c);c+=(h1(gl_FragCoord.xy+fract(uT)*60.)-.5)/120.;gl_FragColor=vec4(c,1.);}`;
  // Teilchen in Bildschirmpunkten: 0 Schnipsel, 1 Funke, 2 Stern, 3 Splitter, 4 Rauch, 5 Ring
  const PV = 'attribute vec4 aP,aC,aK;varying vec2 u;varying vec4 c,k;uniform vec2 uS;void main(){u=position.xy*2.;c=aC;k=aK;vec2 q=position.xy*aP.w*vec2(1.,aK.z);q.y*=aK.y;float s=sin(aP.z),o=cos(aP.z);q=mat2(o,s,-s,o)*q+aP.xy;gl_Position=vec4(q.x/uS.x*2.-1.,1.-q.y/uS.y*2.,0.,1.);}';
  const PF = `varying vec2 u;varying vec4 c,k;void main(){float a,z=0.;vec3 q=c.rgb;
    if(k.x<.5){a=smoothstep(1.,.86,max(abs(u.x),abs(u.y)));q*=.72+.42*abs(k.y)+.25*step(.8,k.y);}
    else if(k.x<1.5){float d=length(u);a=exp(-d*d*5.)*(1.-smoothstep(.8,1.,d));q=mix(q,vec3(1.),exp(-d*d*26.));z=1.;}
    else if(k.x<2.5){float d=length(u);a=max(exp(-abs(u.x)*16.)*exp(-abs(u.y)*2.6),exp(-abs(u.y)*16.)*exp(-abs(u.x)*2.6))+exp(-d*d*22.)*.8;a*=1.-smoothstep(.75,1.,d);q=mix(q,vec3(1.),clamp(a*.7,0.,1.));z=1.;}
    else if(k.x<3.5){float t=u.y*.5+.5;a=smoothstep(.04,-.04,abs(u.x)-t*.8)*step(u.y,.95);q*=.7+.7*step(u.x,0.)*t+.35*abs(k.y);}
    else if(k.x<4.5){float d=length(u);a=pow(max(0.,1.-d),1.6)*.5;}
    else{float d=length(u);a=exp(-pow((d-.82)*13.,2.))+.25*exp(-pow((d-.75)*5.,2.));a*=1.-smoothstep(.92,1.,d);z=1.;}
    a=clamp(a,0.,1.)*c.a;gl_FragColor=vec4(q*a,a*(1.-z));}`;

  // ---------- Renderer ----------
  let ren = null, cv = null, ab = 0, B = null;
  function renderer() {
    clearTimeout(ab); if (ren) return ren;
    try { cv = document.createElement('canvas'); cv.className = 'ca-3d'; cv.setAttribute('aria-hidden', 'true'); try { ren = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); } catch (e) { ren = new T.WebGLRenderer({ canvas: cv }); } ren.autoClear = false; ren.setClearColor(0x1d1420, 1); const c = cv; cv.addEventListener('webglcontextlost', e => { e.preventDefault(); if (c == cv) { ren = cv = null; if (B) { B.aus = true; const f = B.o.verloren; B = null; f && f(); } c.remove(); } }); }
    catch (e) { ren = cv = null; } return ren;
  }
  const drop = () => { if (!ren) return; const r = ren; ren = null; cv = null; for (const t of TX.values()) t.dispose(); TX.clear(); r.dispose(); r.forceContextLoss(); };

  function start(host, o = {}) {
    if (B) B.stop(); if (!renderer()) return null; const low = !!o.low, N = low ? 260 : 700, NM = low ? 60 : 150, S2 = { value: new T.Vector2(1, 1) }, uT = { value: 0 };
    const sc = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, .1, 200), qs = new T.Scene(), qc = new T.Camera(), ps = new T.Scene(), ms = new T.Scene(), mc = new T.PerspectiveCamera(30, 1, .1, 100), full = new T.PlaneGeometry(2, 2);
    const bu = { uB: { value: null }, uTr: { value: new T.Vector4(1, 1, .5, .5) }, uV: { value: new T.Vector2() }, uS: S2, uC: { value: vec('#ffb03a') }, uT, uFrei: { value: 0 }, uDark: { value: 0 }, uFl: { value: 0 }, uRay: { value: 0 } };
    const bm = sm({ vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: BGF, uniforms: bu, depthTest: false, depthWrite: false }), bq = new T.Mesh(full, bm); bq.frustumCulled = false; bq.visible = false; qs.add(bq);
    const pg = new T.InstancedBufferGeometry(); pg.setAttribute('position', flach.attributes.position); pg.setIndex(flach.index); const aP = new Float32Array(N * 4), aC = new Float32Array(N * 4), aK = new Float32Array(N * 4), at = [['aP', aP], ['aC', aC], ['aK', aK]].map(([n, a]) => { const b = new T.InstancedBufferAttribute(a, 4); b.setUsage(T.DynamicDrawUsage); pg.setAttribute(n, b); return b; }); pg.instanceCount = 0;
    const pm = sm({ ...ADD, side: T.DoubleSide, vertexShader: PV, fragmentShader: PF, uniforms: { uS: S2 }, depthTest: false }), pq = new T.Mesh(pg, pm); pq.frustumCulled = false; ps.add(pq);
    const mg = muenze(low ? 18 : 28), mm = stoff('#ffbe2e', { me: .85, gl: 1.1 }), mi = new T.InstancedMesh(mg, mm, NM), M4 = new T.Object3D(); mi.count = 0; mi.frustumCulled = false; ms.add(mi); mc.position.z = 10;
    const Q = [], MU = [], FN = [], TW = []; let W = 1, H = 1, raf = 0, last = 0, beben = 0, regen = 0, rate = 0;
    const me = { aus: false, low, o, sc, cam, T, tempo: 1, bg: bu, uT, zoom: 1, vx: 0, vy: 0 };
    me.jeden = f => { FN.push(f); return () => { const i = FN.indexOf(f); if (i >= 0) FN.splice(i, 1); }; };
    me.tw = (d, f, e = 'out', fest) => new Promise(ok => { const E = EASE[e] || EASE.out; if (d <= 0) { f(1); return ok(); } TW.push({ t: 0, d, f, E, ok, fest }); });
    me.wait = (d, fest) => new Promise(ok => TW.push({ t: 0, d: Math.max(.001, d), ok, fest }));
    const add = p => { if (Q.length < N) Q.push({ x: 0, y: 0, vx: 0, vy: 0, g: 0, dr: 0, r: rnd(7), w: 0, z: 8, asp: 1, l: 1, a: 1, k: 1, sp: rnd(7), ws: 0, c: [1, 1, 1], ...p, l0: p.l || 1 }); }, n = k => Math.round(low ? k * .45 : k); me.add = add;
    me.u = () => Math.min(W, H * 1.1) / 420; const V = new T.Vector3(), u = me.u;
    me.scr = (x, y, z) => { V.set(x, y, z).project(cam); return [(V.x + 1) / 2 * W, (1 - V.y) / 2 * H]; }; me.scrV = v => me.scr(v.x, v.y, v.z);
    const F = c => typeof c == 'string' ? rgb(c) : c; me.F = F;
    me.funk = (x, y, m, c, v0 = 300, q = {}) => { for (let i = n(m); i--;) { const a = rnd(2 * PI), v = v0 * rnd(.2, 1) * u(); add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 160 * u(), dr: 2.6, z: rnd(7, 20) * u(), l: rnd(.35, .95), k: Math.random() < .3 ? 2 : 1, c: F(Array.isArray(c) && typeof c[0] == 'string' ? pick(c) : c), ...q }); } };
    me.split = (x, y, m, cols, v0 = 420) => { for (let i = n(m); i--;) { const a = rnd(2 * PI), v = v0 * rnd(.3, 1) * u(); add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120 * u(), g: 900 * u(), dr: 1.2, w: rnd(-14, 14), ws: rnd(4, 12), z: rnd(7, 19) * u(), asp: rnd(.7, 1.3), l: rnd(.45, .9), k: 3, c: F(pick(cols)) }); } };
    me.konf = (x, y, m, cols, kraft = 800, breit = 1) => { for (let i = n(m); i--;) { const a = -PI / 2 + rnd(-1, 1) * 1.15 * breit, v = kraft * rnd(.35, 1) * u(); add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 1.15, g: 760 * u(), dr: 1.5, w: rnd(-7, 7), ws: rnd(6, 15), z: rnd(7, 14) * u(), asp: rnd(.45, .8), l: rnd(1.7, 3), k: 0, c: F(pick(cols)) }); } };
    me.rauch = (x, y, m, c = [.8, .7, .82], q = {}) => { for (let i = n(m); i--;) add({ x: x + rnd(-20, 20) * u(), y: y + rnd(-10, 10) * u(), vx: rnd(-90, 90) * u(), vy: rnd(-60, 10) * u(), dr: 2, z: rnd(40, 90) * u(), l: rnd(.5, 1.1), a: .5, k: 4, c: F(c), ...q }); };
    me.ring = (x, y, c, z = 260, l = .5) => add({ x, y, z: z * u(), l, k: 5, c: F(c), wachs: 1 });
    me.beben = k => { beben = Math.max(beben, k); }; me.blitz = k => { bu.uFl.value = Math.max(bu.uFl.value, k); };
    // Münzen als echte Körper vor der Szene: Regen (Sekunden, je Sekunde) oder Fontäne aus einem Punkt
    const mz = (x, y, vx, vy, z = 0, gr = 1) => { if (MU.length < NM) MU.push({ x, y, z, vx, vy, vz: rnd(-.6, 1.4), a: rnd(7), b: rnd(7), wa: rnd(-8, 8), wb: rnd(4, 12) * pick([-1, 1]), s: rnd(.36, .62) * gr, hop: 0 }); }, hw = () => 5.36 * .5 * W / H, wu = (x, y) => [(x / W * 2 - 1) * hw(), (1 - y / H * 2) * 2.68];
    me.regen = (sek, r) => { regen = Math.max(regen, sek); rate = r; }; me.regenAus = () => { regen = 0; };
    me.fontaene = (x, y, m, kraft = 1) => { const [a, b] = wu(x, y), g = Math.min(1, W / 700 + .35); for (let i = n(m); i--;) mz(a + rnd(-.2, .2), b, rnd(-1, 1) * 3.4 * kraft * g, rnd(4.2, 7.6) * kraft, 0, g); };
    // Bild in den Hintergrund legen, füllend; aus = Bildmaße
    me.hinter = t => { bu.uB.value = t; me.bgT = t; bq.visible = !!t; W = 0; size(); };
    function size() {
      const w = host.clientWidth || innerWidth, h = host.clientHeight || innerHeight; if (w == W && h == H) return; W = w; H = h; me.W = w; me.H = h; ren.setPixelRatio(low ? Math.min(1.5, window.devicePixelRatio || 1) : Math.min(2, window.devicePixelRatio || 1, Math.sqrt(4.6e6 / (w * h)))); ren.setSize(w, h, false); S2.value.set(w, h); cam.aspect = mc.aspect = w / h; cam.updateProjectionMatrix(); mc.updateProjectionMatrix();
      if (me.bgT) { const i = me.bgT.image, a = i.width / i.height, b = w / h, z = .94; bu.uTr.value.set(a > b ? b / a * z : z, a > b ? z : a / b * z, .5, .5); } me.layout && me.layout(w, h);
    }
    function step(dt0) {
      uT.value += dt0; const dt = dt0 * me.tempo;
      for (let i = 0; i < TW.length;) { const q = TW[i]; q.t += q.fest ? dt0 : dt; const k = Math.min(1, q.t / q.d); if (q.f) q.f(q.E(k), k); if (k >= 1) { TW.splice(i, 1); q.ok(); } else i++; }
      for (const f of FN.slice()) f(dt, dt0);
      beben *= Math.exp(-dt0 * 6); bu.uFl.value *= Math.exp(-dt0 * 5); const bx = Math.sin(uT.value * 71) * beben, by = Math.sin(uT.value * 83 + 1) * beben; cam.setViewOffset(W, H, bx * 12 * u(), by * 14 * u(), W, H);
      if (regen > 0) { regen -= dt0; if (Math.random() < dt0 * rate) mz(rnd(-1, 1) * hw(), 3.4, rnd(-.5, .5), rnd(-1, 0), rnd(-3, 1), Math.min(1, W / 700 + .4)); }
      let j = 0; for (const p of MU) { p.vy -= 9.5 * dt0; p.x += p.vx * dt0; p.y += p.vy * dt0; p.z += p.vz * dt0 * .3; p.a += p.wa * dt0; p.b += p.wb * dt0; if (p.y < -3.6) continue; M4.position.set(p.x, p.y, p.z); M4.rotation.set(p.a, 0, p.b * .4 + p.a); M4.scale.setScalar(p.s); M4.updateMatrix(); mi.setMatrixAt(j, M4.matrix); MU[j++] = p; } MU.length = j; mi.count = j; mi.instanceMatrix.needsUpdate = true;
      j = 0; for (let i = 0; i < Q.length; i++) { const p = Q[i]; if ((p.l -= dt0) <= 0 || p.y > H + 60) continue; const d = Math.exp(-p.dr * dt0); p.vx *= d; p.vy = p.vy * d + p.g * dt0; p.x += p.vx * dt0 + (p.k == 0 ? Math.sin(uT.value * 3 + p.sp) * 26 * dt0 : 0); p.y += p.vy * dt0; p.r += p.w * dt0; Q[j] = p; const h = p.l / p.l0, a = p.ein ? Math.min(1, (1 - h) * 3) : p.k == 0 || p.k == 3 ? Math.min(1, h * 5) : p.k == 4 ? h * Math.min(1, (1 - h) * 9 + .3) : p.k == 5 ? h * h : Math.min(1, h * 1.8), k = j * 4;
        aP[k] = p.x; aP[k + 1] = p.y; aP[k + 2] = p.k == 1 || p.k > 3 ? 0 : p.r; aP[k + 3] = p.z * (p.wachs ? .15 + .85 * (1 - h * h) : p.k == 4 ? 1.5 - h * .5 : p.k == 0 || p.k == 3 ? 1 : .4 + .6 * h); aC[k] = p.c[0]; aC[k + 1] = p.c[1]; aC[k + 2] = p.c[2]; aC[k + 3] = a * p.a; aK[k] = p.k; aK[k + 1] = p.k == 0 || p.k == 3 ? Math.cos(uT.value * p.ws + p.sp) : 1; aK[k + 2] = p.asp; aK[k + 3] = p.sp; j++; }
      Q.length = j; pg.instanceCount = j; at.forEach(b => { b.needsUpdate = true; });
    }
    function draw() { if (!ren) return; size(); cam.updateMatrixWorld(); ren.clear(); if (bq.visible) ren.render(qs, qc); kam.value.setFromMatrixPosition(cam.matrixWorld); ren.render(sc, cam); if (pg.instanceCount) ren.render(ps, qc); if (mi.count) { ren.clearDepth(); kam.value.copy(mc.position); ren.render(ms, mc); } }
    const loop = t => { if (me.aus || !ren) return; raf = requestAnimationFrame(loop); let dt = Math.min(.07, (t - last) / 1000 || .016); last = t; for (; dt > .024; dt -= .0166) step(.0166); step(Math.max(.001, dt)); draw(); };
    me.stop = () => { if (me.weg) return; me.weg = me.aus = true; cancelAnimationFrame(raf); if (B == me) B = null; TW.length = FN.length = 0; sc.traverse(q => { if (q.geometry && q.geometry != flach && !q.geometry.bleibt) q.geometry.dispose(); if (q.material) [].concat(q.material).forEach(m => m.dispose()); }); [bm, pm, mm, pg, mg, full].forEach(q => q.dispose()); if (cv) cv.remove(); clearTimeout(ab); ab = setTimeout(() => { if (!B) drop(); }, 60000); };
    me.step = step; me.draw = draw; B = me; host.prepend(cv); size(); me.los = () => { step(.001); draw(); last = performance.now(); raf = requestAnimationFrame(loop); }; return me;
  }
  return { T, PI, rnd, clamp, mix, pick, rgb, vec, EASE, HELL, NOISE, RAUM, ADD, sm, stoff, geo, rahmen, bogen, drehe, platte, muenze, lade, zeichne, text, TXM, flach, amb, kam, start, get B() { return B; } };
})();
window.Casino3D = Casino3D;
