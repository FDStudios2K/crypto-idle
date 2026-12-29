/* Geschenkpakete in 3D für die Auspack-Schau (js/ui-loot.js). Reine Optik: Die Schau läuft auch ohne diese Datei oder ohne WebGL weiter, dann mit dem Bild des Pakets.
   Eigener kleiner Renderer mit eigenen Shadern, rechnet deshalb in jeder Grafikstufe gleich (auch in Ultra). Die Karte steht solange still.
   const b = Paket3D.start(host, { tiers: [Stufe, weitere kleine Pakete ...], low }) oder null
   b.hit(1..3) wackeln, b.charge(best, Sekunden) aufladen, b.burst(best) aufplatzen, b.pop() Karte fliegt raus, b.spark(x, y, Seltenheit) Funken an einer Stelle des Bildschirms, b.color(Seltenheit), b.leave() Paket geht, b.stop() */
const Paket3D = (() => {
  const T = window.THREE; if (!T) return null;
  const PI = Math.PI, rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, pick = a => a[Math.floor(Math.random() * a.length)];
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }, vec = h => new T.Vector3(...rgb(h));
  const RAR = ['#ffe3b8', '#5fb4ff', '#c27bff', '#ffae1c'].map(vec); // Lichtfarbe je Seltenheit, Gold etwas dunkler, sonst wird es beim Überstrahlen zitronengelb
  const HELL = 'vec3 hell(vec3 c){float m=max(c.r,max(c.g,c.b));return m>1.?mix(c/m,vec3(1.),clamp((m-1.)*.3,0.,1.)):c;}\n'; // zu helles Licht wird weiß, ohne den Farbton zu kippen
  // Aussehen je Stufe: Papier, Deckel, Schleife, Streifen am Schleifenrand, Muster (Shader), Glanz, Metall, volle Schleife, Konfetti
  const LOOK = [
    { a: '#c4854b', b: '#d79a5e', s: '#e8453c', r: '#ffd9a0', m: 0, g: .12, k: 0, voll: 0, konf: ['#e8453c', '#ffd9a0', '#d79a5e', '#fff6ea'] },
    { a: '#1c6fd0', b: '#2f8df0', s: '#35e6f2', r: '#e9ffff', m: 1, g: .55, k: 0, voll: 0, konf: ['#35e6f2', '#2f8df0', '#e9ffff', '#8fb2ff'] },
    { a: '#6a2fc4', b: '#8a48e6', s: '#ffc23d', r: '#fff0bd', m: 2, g: .5, k: 0, voll: 1, konf: ['#8a48e6', '#ffc23d', '#e2b6ff', '#ff7ad1'] },
    { a: '#f9ae22', b: '#ffc544', s: '#c3183f', r: '#ffd873', m: 3, g: .9, k: .6, voll: 1, konf: ['#ffcb2e', '#fff1b8', '#c3183f', '#ff9d2e'] },
  ];

  // ---------- Formen ----------
  const BH = 1.32, LH = .44, LY = BH - .3, YAW = .66; // Höhe Kiste, Höhe Deckel, Sitz des Deckels, Drehung zur Kamera
  function geo(pos, nor, uv, idx) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g; }
  const grid = (n, m) => { const i = []; for (let a = 0; a < n - 1; a++) for (let b = 0; b < m - 1; b++) { const k = a * m + b; i.push(k, k + 1, k + m, k + 1, k + m + 1, k + m); } return i; };
  const arc = (o, y, r, a, b, n = 6) => Array.from({ length: n + 1 }, (_, i) => { const w = (a + (b - a) * i / n) * PI / 180; return { o: o + Math.cos(w) * r, y: y + Math.sin(w) * r, n: Math.cos(w), m: Math.sin(w) }; });
  // Profil (o = Abstand nach außen, y = Höhe, n/m = Normale) einmal um ein Quadrat mit runden Ecken gezogen
  function sweep(p, h, r) {
    const P = [], N = [], U = [], m = 4 * 7 + 1; p.forEach((q, i) => {
      const rr = Math.max(0, r + q.o), c = h + q.o - rr; for (let k = 0; k < m; k++) { const e = Math.floor(k / 7) % 4, w = (e * 90 + (k % 7) * 15) * PI / 180, C = Math.cos(w), S = Math.sin(w), sx = [1, -1, -1, 1][e], sz = [1, 1, -1, -1][e]; P.push(sx * c + C * rr, q.y, sz * c + S * rr); N.push(C * q.n, q.m, S * q.n); U.push(k / (m - 1), i / (p.length - 1)); }
    }); return geo(P, N, U, grid(p.length, m));
  }
  // Band mit Dicke t entlang eines Wegs in der x-y-Ebene
  function band(path, w, t) {
    const P = [], N = [], U = [], X = [[-1, 0, -.9], [-.93, 1, -.5], [-.6, 1.1, 0], [0, 1.15, 0], [.6, 1.1, 0], [.93, 1, .5], [1, 0, .9]]; path.forEach((q, i) => { for (const [x, h, s] of X) { const c = Math.sqrt(1 - s * s); P.push(q.o + q.n * t * h, q.y + q.m * t * h, x * w); N.push(q.n * c, q.m * c, s); U.push((x + 1) / 2, i / (path.length - 1)); } }); return geo(P, N, U, grid(path.length, X.length));
  }
  // Schlaufe der Schleife: Tropfenform, zum Knoten hin schmal
  function loop(L, H, W) {
    const P = [], N = [], U = [], n = 30, m = 7, f = t => { const a = t * 2 * PI; return [L * (1 - Math.cos(a)) / 2, -H * Math.sin(a) * Math.pow(Math.abs(Math.sin(a / 2)), 1.3)]; };
    for (let i = 0; i < n; i++) { const t = i / (n - 1), [x, y] = f(t), [x1, y1] = f(Math.min(1, t + .01)), [x0, y0] = f(Math.max(0, t - .01)), l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = (y1 - y0) / l, ny = -(x1 - x0) / l, w = W * (.3 + .7 * Math.pow(Math.sin(t * PI), .7)); for (let k = 0; k < m; k++) { const s = k / (m - 1) * 2 - 1, b = s * s * .05; P.push(x - nx * b, y - ny * b, s * w); const c = s * .35; N.push(nx, ny, c); U.push(k / (m - 1), t); } }
    return geo(P, N, U, grid(n, m));
  }
  function tail(L, W) { // loses Ende mit eingeschnittener Spitze
    const P = [], N = [], U = [], n = 16, m = 7; for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const s = k / (m - 1) * 2 - 1, t = i / (n - 1), x = L * t - (i == n - 1 ? (1 - Math.abs(s)) * .13 : 0), y = .05 * (1 - t) + .045 * Math.sin(t * 8) + .035; P.push(x, y, s * W * (.45 + .55 * Math.min(1, t * 2.2))); N.push(-.36 * Math.cos(t * 8) * .8, 1, s * .2); U.push(k / (m - 1), t); } return geo(P, N, U, grid(n, m));
  }
  const D = (a, b, c, d) => ({ o: a, y: b, n: c, m: d });
  let G = null;
  function shapes() {
    if (G) return G; const lh = 1.07, w = .23, t = .022, dp = [D(-lh, 0, -1, 0), D(-lh, LH - .1, -1, 0), ...arc(-lh + .1, LH - .1, .1, 180, 90), ...arc(lh - .1, LH - .1, .1, 90, 0), D(lh, 0, 1, 0)];
    return G = {
      kiste: sweep([D(-1, 0, 0, -1), ...arc(-.07, .07, .07, -90, 0), ...arc(-.035, BH - .035, .035, 0, 180)], 1, .1),
      innen: sweep([D(-.07, BH - .035, -1, 0), D(-.07, .12, -1, 0), D(-.07, .12, 0, 1), D(-1, .12, 0, 1)], 1, .1),
      deckel: sweep([...arc(-.035, .035, .035, -180, 0), ...arc(-.1, LH - .1, .1, 0, 90), D(-lh, LH, 0, 1)], lh, .13),
      unten: sweep([D(-.07, .035, -1, 0), D(-.07, LH - .05, -1, 0), D(-.07, LH - .05, 0, -1), D(-lh, LH - .05, 0, -1)], lh, .13),
      bandD: band(dp, w, t), bandR: band([D(1, .03, 1, 0), D(1, BH - .26, 1, 0)], w, t), bandL: band([D(-1, .03, -1, 0), D(-1, BH - .26, -1, 0)], w, t),
      loop: loop(1.08, .5, .27), loop2: loop(.8, .4, .22), tail: tail(.98, .19), knoten: new T.SphereGeometry(.2, 18, 12),
      spalt: sweep([D(0, 0, 0, 1), D(.75, .1, 0, 1)], 1, .1), strahl: sweep([D(-.12, 0, 1, 0), D(.1, 1, 1, 0), D(.75, 3.6, 1, 0)], 1, .1), flach: new T.PlaneGeometry(1, 1),
    };
  }

  // ---------- Shader (Farben in Bildschirmwerten; roh = Ultra lässt sie in Ruhe) ----------
  const sm = o => new T.ShaderMaterial({ ...o, fragmentShader: '/*roh*/\n' + o.fragmentShader });
  const NOISE = 'float h1(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}\n';
  const VS = 'varying vec3 vN,vP,vO,vM;varying vec2 vU;void main(){vU=uv;vO=position;vM=normal;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}';
  // Eine Studioszene als Formel: weiches Licht oben links, warmer Streifen rechts, dunkler Raum. Glanz ist die Spiegelung davon
  const FS = NOISE + HELL + `varying vec3 vN,vP,vO,vM;varying vec2 vU;uniform vec3 uA,uR,uC,uCam;uniform float uArt,uGl,uMe,uT,uG,uAo;
    vec3 L(vec3 c){return pow(c,vec3(2.2));}
    vec3 raum(vec3 r){vec3 c=mix(vec3(.05,.03,.07),vec3(.30,.24,.38),smoothstep(-.4,1.,r.y));c+=vec3(1.,.97,.92)*3.2*smoothstep(.80,.93,dot(r,normalize(vec3(-.55,.62,.56))));c+=vec3(1.,.82,.62)*1.7*smoothstep(.90,.97,dot(r,normalize(vec3(.93,.2,.3))));c+=vec3(.75,.8,1.)*.9*smoothstep(.55,.95,r.y);return c;}
    void main(){
      vec3 n=normalize(vN),v=normalize(uCam-vP),a=L(uA),e=vec3(0.);if(dot(n,v)<0.)n=-n;float gl=uGl,me=uMe;
      vec3 q=abs(vM);vec2 p=q.y>.6?vO.xz:q.x>q.z?vO.zy:vO.xy;
      if(uArt<.5){float f=ns(p*vec2(90.,6.))*.5+ns(p*vec2(9.,130.))*.35+ns(p*3.)*.4;a*=.80+f*.34;a*=1.-.28*smoothstep(.62,.9,ns(p*60.))*.5;}
      else if(uArt<1.5){vec2 g=p*4.2,i=floor(g),f=fract(g)-.5;float k=h1(i),d=k<.5?abs(f.x-f.y)*.7071:abs(f.x+f.y)*.7071;d=min(d,abs(length(f)-.0));float li=smoothstep(.055,.03,d),pt=smoothstep(.13,.1,length(f))*step(.62,h1(i+7.));float pu=.35+.65*pow(.5+.5*sin(uT*2.4-(p.x+p.y)*3.+k*2.),3.);a*=.92+.16*k;e+=vec3(.10,.85,.95)*(li*.35+pt*.9)*pu*(.8+uG);}
      else if(uArt<2.5){float s=smoothstep(-.06,.06,sin((p.x+p.y)*11.));a=mix(a,a*2.1+vec3(.02,0.,.03),s*.55);gl+=s*.2;vec2 g=fract(p*2.2)-.5;a=mix(a,L(vec3(1.,.80,.35)),smoothstep(.06,.045,length(g))*.9);}
      else if(uArt<3.5){vec2 g=vec2(p.x+p.y,p.x-p.y)*2.6,f=fract(g)-.5;vec2 d=f*pow(abs(f)*2.,vec2(3.));vec3 t=q.y>.6?vec3(d.x+d.y,0.,d.x-d.y):q.x>q.z?vec3(0.,d.x-d.y,d.x+d.y):vec3(d.x+d.y,d.x-d.y,0.);n=normalize(n+t*.8);float st=smoothstep(.13,.09,length(abs(f)-.5));a=mix(a,L(vec3(1.,.93,.66)),st);a*=1.-.3*smoothstep(.40,.5,max(abs(f.x),abs(f.y)))*(1.-st);}
      else if(uArt<4.5){float r=abs(vU.x*2.-1.);a=mix(a,L(uR),smoothstep(.74,.78,r)*smoothstep(.95,.91,r)*.85);a*=.97+.05*sin(vU.y*190.);}
      else{float t=clamp(1.-vO.y*.62,0.,1.);vec3 g=L(uC);vec3 c=mix(L(uA)*.12,g*1.3+vec3(.9,.8,.62)*.8*uG,clamp(uG*(.35+t),0.,1.));gl_FragColor=vec4(pow(hell(c),vec3(1./2.2)),1.);return;}
      vec3 k=normalize(vec3(-.5,.78,.62));float nl=dot(n,k),w=clamp(nl*.78+.22,0.,1.),ao=mix(1.,smoothstep(-.25,.55,vP.y),.55);ao*=1.-uAo*.55*smoothstep(${(LY - .26).toFixed(2)},${LY.toFixed(2)},vO.y);
      vec3 li=mix(vec3(.26,.18,.30),vec3(.62,.56,.66),n.y*.5+.5)*ao+vec3(1.45,1.36,1.24)*w*w*mix(1.,ao,.6)+vec3(.55,.36,.22)*max(0.,dot(n,normalize(vec3(.9,.1,.35))))*.7;
      li+=L(uC)*uG*(.25+.9*max(0.,-n.y*.4+.4))*smoothstep(2.6,.6,distance(vP,vec3(0.,${LY.toFixed(2)},0.)));
      float fr=pow(1.-max(0.,dot(n,v)),4.);vec3 f0=mix(vec3(.045),a,me);vec3 sp=raum(reflect(-v,n))*(f0+(1.-f0)*fr*.6)*gl*mix(1.,ao,.5);
      vec3 c=a*li*(1.-me*.72)+sp*(1.+me*1.1)+e;c+=L(uC)*fr*uG*.5;
      c=c*(1.+c*.12)/(1.+c*.42);gl_FragColor=vec4(pow(max(c,0.),vec3(1./2.2)),1.);}`;
  const ADD = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, side: T.DoubleSide };
  const FV = 'varying vec2 vU;varying vec3 vO;void main(){vU=uv;vO=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
  const BG = NOISE + HELL + `varying vec2 vU;uniform vec2 uS,uP;uniform vec3 uC;uniform float uT,uRay,uGlow,uDark,uW,uWa,uFl;
    void main(){vec2 p=vU*uS-uP;float m=min(uS.x,uS.y),d=length(p),r=d/m,an=atan(p.y,p.x);float o=clamp(length((vU*uS-uP)/uS*vec2(1.,1.15))*1.55,0.,1.);
      vec3 c=mix(vec3(.325,.205,.385),vec3(.105,.070,.118),smoothstep(0.,1.,o));c*=1.-uDark*.62;
      float ra=pow(.5+.5*sin(an*9.+uT*.22),2.2)*.7+pow(.5+.5*sin(an*14.-uT*.31+1.7),3.)*.5;ra*=smoothstep(.06,.34,r)*exp(-r*1.35);
      c+=uC*ra*uRay+uC*uGlow*(exp(-r*r*7.)*.55+exp(-r*2.6)*.22);
      float w=(d-uW)/m;c+=mix(uC,vec3(1.),.35)*uWa*(exp(-w*w*900.)+exp(-w*w*60.)*.25);
      c+=uFl*(mix(uC,vec3(1.,.97,.92),.6)*exp(-r*2.1)+uC*.10);c=hell(c);c+=(h1(gl_FragCoord.xy+fract(uT)*60.)-.5)/110.;gl_FragColor=vec4(c,1.);}`;
  // Teilchen: 0 Papierschnipsel, 1 Funke, 2 Stern, 3 Band, 4 Staub. Alles in Bildschirmpunkten
  const PV = 'attribute vec4 aP,aC,aK;varying vec2 u;varying vec4 c,k;uniform vec2 uS;void main(){u=position.xy*2.;c=aC;k=aK;vec2 q=position.xy*aP.w*vec2(1.,aK.z);q.y*=aK.y;float s=sin(aP.z),o=cos(aP.z);q=mat2(o,s,-s,o)*q+aP.xy;gl_Position=vec4(q.x/uS.x*2.-1.,1.-q.y/uS.y*2.,0.,1.);}';
  const PF = `varying vec2 u;varying vec4 c,k;void main(){float a,z=0.;vec3 q=c.rgb;
    if(k.x<.5){a=smoothstep(1.,.86,max(abs(u.x),abs(u.y)));q*=.72+.42*abs(k.y)+.25*step(.8,k.y);}
    else if(k.x<1.5){float d=length(u);a=exp(-d*d*5.)*(1.-smoothstep(.8,1.,d));q=mix(q,vec3(1.),exp(-d*d*26.));z=1.;}
    else if(k.x<2.5){float d=length(u);a=max(exp(-abs(u.x)*16.)*exp(-abs(u.y)*2.6),exp(-abs(u.y)*16.)*exp(-abs(u.x)*2.6))+exp(-d*d*22.)*.8;a*=1.-smoothstep(.75,1.,d);q=mix(q,vec3(1.),clamp(a*.7,0.,1.));z=1.;}
    else if(k.x<3.5){float y=sin(u.x*4.5+k.w)*.55;a=smoothstep(.34,.26,abs(u.y-y))*smoothstep(1.,.96,abs(u.x));q*=.75+.4*cos(u.x*4.5+k.w);}
    else{float d=length(u);a=pow(max(0.,1.-d),1.6)*.5;}
    a=clamp(a,0.,1.)*c.a;gl_FragColor=vec4(q*a,a*(1.-z));}`;

  // ---------- Paket ----------
  const spring = (o, k, v, ziel, f, d, dt) => { o[v] += ((ziel - o[k]) * f - o[v] * d) * dt; o[k] += o[v] * dt; };
  function paket(t, C) {
    const g = shapes(), q = LOOK[t], U = { uC: C.uC, uT: C.uT, uCam: C.uCam }, G1 = { value: 0 }, AO = { value: 1 }, mats = [];
    const mat = (a, art, gl, me, ao) => { const m = sm({ vertexShader: VS, fragmentShader: FS, side: T.DoubleSide, uniforms: { ...U, uG: G1, uA: { value: vec(a) }, uR: { value: vec(q.r) }, uArt: { value: art }, uGl: { value: gl }, uMe: { value: me }, uAo: ao || { value: 0 } } }); mats.push(m); return m; };
    const pa = mat(q.a, q.m, q.g, q.k, AO), de = mat(q.b, q.m, q.g, q.k), sl = mat(q.s, 4, .75, .12), inn = mat(q.a, 9, 0, 0), M = (ge, m, par) => { const o = new T.Mesh(ge, m); o.frustumCulled = false; if (par) par.add(o); return o; };
    const leucht = (fs, un) => { const m = sm({ ...ADD, vertexShader: FV, fragmentShader: fs, uniforms: { uC: C.uC, uT: C.uT, uK: { value: 0 }, ...un } }); mats.push(m); return m; };
    const root = new T.Group(), fuss = new T.Group(), deckel = new T.Group(), bow = new T.Group(), baender = [new T.Group(), new T.Group()], dband = []; root.add(fuss); fuss.add(deckel); deckel.position.y = LY;
    M(g.kiste, pa, fuss); M(g.innen, inn, fuss); M(g.deckel, de, deckel); M(g.unten, inn, deckel);
    baender.forEach((b, i) => { b.rotation.y = i * PI / 2; M(g.bandR, sl, b); M(g.bandL, sl, b); fuss.add(b); const o = M(g.bandD, sl, deckel); o.rotation.y = i * PI / 2; o.scale.setScalar(1 + i * .003); dband.push(o); });
    // Schleife: quer zur Kamera, bei den großen Paketen doppelt
    bow.position.y = LH + .05; bow.rotation.y = -YAW; deckel.add(bow); const kn = M(g.knoten, sl, bow), lo = []; kn.scale.set(1, .8, 1.1); kn.position.y = .06; const put = (ge, ry, rz) => { const o = new T.Group(), m = M(ge, sl, o); m.rotation.z = rz; o.rotation.y = ry; o.position.y = .06; bow.add(o); lo.push({ o, m, rz }); };
    put(g.loop, .12, .5); put(g.loop, PI - .12, .5); if (q.voll) { put(g.loop2, 1.15, .85); put(g.loop2, PI - 1.15, .85); } for (const a of [-.95, PI + .8]) { const o = M(g.tail, sl, bow); o.rotation.y = a; o.position.y = -.05; }
    const spalt = M(g.spalt, leucht('varying vec2 vU;varying vec3 vO;uniform vec3 uC;uniform float uK,uT;void main(){float a=pow(1.-vU.y,2.4)*uK;gl_FragColor=vec4(mix(uC,vec3(1.),pow(1.-vU.y,8.)*.8)*a,0.);}'), fuss); spalt.position.y = LY; spalt.renderOrder = 3;
    const strahl = M(g.strahl, leucht(NOISE + 'varying vec2 vU;varying vec3 vO;uniform vec3 uC;uniform float uK,uT;void main(){float s=ns(vec2(vU.x*46.,uT*1.1))*.6+ns(vec2(vU.x*17.-uT*.6,4.))*.6;float a=pow(1.-clamp(vO.y/3.6,0.,1.),1.7)*(.25+s*s)*uK;gl_FragColor=vec4(mix(uC,vec3(1.,.97,.9),.35*(1.-vO.y/3.6))*a,0.);}'), fuss); strahl.position.y = BH - .06; strahl.renderOrder = 4; strahl.visible = false;
    const schatten = M(g.flach, leucht('varying vec2 vU;varying vec3 vO;uniform vec3 uC;uniform float uK,uT;uniform float uL;void main(){vec2 p=(vU-.5)*2.;float d=length(p),a=pow(max(0.,1.-d),1.5)*.78*uK;gl_FragColor=vec4(uC*pow(max(0.,1.-d),2.)*uL,a);}', { uL: { value: 0 } }), root); schatten.rotation.x = -PI / 2; schatten.scale.set(4.4, 4.4, 1); schatten.renderOrder = -1;
    // Bewegung: y Höhe, s Stauchung, rx/rz Kippen, dy Drehung, gap Deckelspalt, k Schleife
    const P = { t, root, fuss, deckel, dband, baender, bow, q, x: 0, z: 0, gr: 1, y: 5.4, vy: -3, s: 0, vs: 0, rx: .5, vrx: 0, rz: -.35, vrz: 0, dy: -1.6, vdy: 3, gap: 0, vgap: 0, k: 0, vk: 0, land: 0, los: 0, offen: 0, glut: 0, gl: 0, zit: 0, sx: 0, sy: 0, sc: 1, zsx: 0, zsy: 0, zsc: 1, weg: 0, L: null };
    P.step = (dt, B) => {
      if (P.los > 0) { P.los -= dt; if (P.los > 0) { root.visible = false; return; } } root.visible = P.weg < 1;
      if (P.y > 0 || P.vy > 0) { P.vy -= 21 * dt; P.y += P.vy * dt; if (P.y <= 0) { const v = -P.vy; P.y = 0; P.vs += Math.min(9, v * .85); P.vk += v * .6; if (v > 3 && !P.offen) { P.vgap += v * .12; P.vrz += rnd(-1, 1) * v * .25; } P.vy = v > 2.4 ? v * .24 : 0; if (!P.land || v > 2.6) B.boden(P, v); P.land = 1; } }
      const luft = P.y > .02 && !P.land; if (!luft) { spring(P, 'rx', 'vrx', 0, 190, 8.5, dt); spring(P, 'rz', 'vrz', 0, 190, 8.5, dt); spring(P, 'dy', 'vdy', 0, 90, 9, dt); } else { P.rx *= 1 - 2.2 * dt; P.rz *= 1 - 2.2 * dt; P.dy += (0 - P.dy) * 4 * dt; }
      spring(P, 's', 'vs', P.offen ? 0 : -P.zit * .05, 260, 11, dt); spring(P, 'gap', 'vgap', P.zit * .1, 240, 9, dt); if (P.gap < 0) { P.gap = 0; P.vgap = Math.abs(P.vgap) * .35; } spring(P, 'k', 'vk', 0, 120, 5, dt);
      const e = 1 - Math.exp(-dt * 7); P.sx += (P.zsx - P.sx) * e; P.sy += (P.zsy - P.sy) * e; P.sc += (P.zsc - P.sc) * e; if (P.weg) P.weg = Math.min(1, P.weg + dt * 2.6); P.gl += (P.glut - P.gl) * (1 - Math.exp(-dt * 9));
      const z = P.zit, T0 = C.uT.value * 47 + P.t, wx = z * .05 * Math.sin(T0), wz = z * .06 * Math.sin(T0 * 1.31 + 1), s = clamp(P.s, -.3, .34), kipp = Math.abs(P.rx + wx) + Math.abs(P.rz + wz), sk = P.gr * P.sc * (P.weg ? Math.max(.001, 1 - P.weg * P.weg) : 1);
      root.position.set(P.x + P.sx * B.R.x + P.sy * B.O.x, P.sx * B.R.y + P.sy * B.O.y, P.z + P.sx * B.R.z + P.sy * B.O.z); root.scale.setScalar(sk);
      fuss.position.set(z * .035 * Math.sin(T0 * 1.7), P.y + kipp * .55 + z * .1, z * .03 * Math.cos(T0 * 1.9)); fuss.rotation.set(P.rx + wx, YAW + P.dy, P.rz + wz); fuss.scale.set(1 + s * .5, 1 - s, 1 + s * .5);
      if (P.L) { const l = P.L; l.vy -= 4 * dt; l.x += l.vx * dt; l.y += l.vy * dt; l.z += l.vz * dt; l.a += dt; deckel.position.set(l.x, l.y, l.z); deckel.rotation.set(l.a * l.wx, 0, l.a * l.wz); deckel.visible = l.a < 1.6; } else { deckel.position.set(0, LY + P.gap, 0); deckel.rotation.set(P.vrx * .012 + wx * .6, 0, P.vrz * .012 - wz * .6); }
      lo.forEach((l, i) => { l.m.rotation.z = l.rz + P.k * .16 * (i % 2 ? 1 : .8) + P.rz * (i % 2 ? -.5 : .5); l.o.rotation.x = P.rx * .5; });
      G1.value = clamp(P.gl + P.gap * 4, 0, 1.6); AO.value = P.L ? 0 : clamp(1 - P.gap * 4, 0, 1); spalt.position.y = LY + P.gap * .4; spalt.material.uniforms.uK.value = P.L ? 0 : clamp(P.gap * 5 + P.zit * .45, 0, 1.15); spalt.visible = spalt.material.uniforms.uK.value > .01;
      if (P.offen) { P.offen += dt; const a = P.offen; strahl.visible = true; strahl.material.uniforms.uK.value = Math.min(1, a * 9) * (.55 + .75 * Math.exp(-a * 1.7)) * P.kraft * (1 - P.weg); strahl.scale.set(1, .35 + .65 * Math.min(1, a * 4), 1); }
      const h = 1 / (1 + P.y * .9); schatten.material.uniforms.uK.value = h * (1 - P.weg); schatten.scale.set(3.6 + P.y * .5, 3.6 + P.y * .5, 1); schatten.material.uniforms.uL.value = G1.value * .35 * (1 - P.weg);
    };
    P.auf = kraft => { P.offen = .001; P.kraft = kraft; P.zit = 0; P.glut = 1.05; P.vs += 7; P.L = { x: 0, y: LY + .1, z: 0, vx: rnd(-1.3, 1.3), vy: 15 + kraft * 2, vz: rnd(.6, 2), wx: rnd(3, 6) * pick([-1, 1]), wz: rnd(2, 5) * pick([-1, 1]), a: 0 }; baender.forEach(b => { b.visible = false; }); };
    P.reiss = i => { if (!baender[i].visible) return false; baender[i].visible = dband[i].visible = false; return true; }; // ein Band reißt
    P.frei = () => mats.forEach(m => m.dispose()); return P;
  }

  // ---------- Bühne ----------
  let ren = null, cv = null, ab = 0, B = null;
  function renderer() {
    clearTimeout(ab); if (ren) return ren;
    try { cv = document.createElement('canvas'); cv.className = 'lt-3d'; cv.setAttribute('aria-hidden', 'true'); try { ren = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); } catch (e) { ren = new T.WebGLRenderer({ canvas: cv }); } ren.autoClear = false; ren.setClearColor(0x1d1420, 1); const c = cv; cv.addEventListener('webglcontextlost', e => { e.preventDefault(); if (c == cv) { ren = cv = null; G = null; if (B) B.aus = true; c.remove(); } }); }
    catch (e) { ren = cv = null; } return ren; // klappt es nicht, versucht es das nächste Paket erneut
  }
  const drop = () => { if (!ren) return; const r = ren; ren = null; cv = null; if (G) { Object.values(G).forEach(g => g.dispose()); G = null; } r.dispose(); r.forceContextLoss(); };

  function start(host, o) {
    if (B) B.stop(); if (!renderer()) return null; const low = !!o.low, N = low ? 200 : 460, C = { uC: { value: RAR[0].clone() }, uT: { value: 0 }, uCam: { value: new T.Vector3() } };
    const sc = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, .1, 60), qs = new T.Scene(), qc = new T.Camera(), ps = new T.Scene(), S2 = { value: new T.Vector2(1, 1) }, g = shapes(), full = new T.PlaneGeometry(2, 2);
    const bu = { uS: S2, uP: { value: new T.Vector2() }, uC: C.uC, uT: C.uT, uRay: { value: 0 }, uGlow: { value: 0 }, uDark: { value: 0 }, uW: { value: 0 }, uWa: { value: 0 }, uFl: { value: 0 } };
    const bm = sm({ vertexShader: 'varying vec2 vU;void main(){vU=vec2(uv.x,1.-uv.y);gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: BG, uniforms: bu, depthTest: false, depthWrite: false }), bq = new T.Mesh(full, bm); bq.frustumCulled = false; qs.add(bq);
    const pg = new T.InstancedBufferGeometry(); pg.setAttribute('position', g.flach.attributes.position); pg.setIndex(g.flach.index); const aP = new Float32Array(N * 4), aC = new Float32Array(N * 4), aK = new Float32Array(N * 4), at = [['aP', aP], ['aC', aC], ['aK', aK]].map(([n, a]) => { const b = new T.InstancedBufferAttribute(a, 4); b.setUsage(T.DynamicDrawUsage); pg.setAttribute(n, b); return b; }); pg.instanceCount = 0;
    const pm = sm({ ...ADD, vertexShader: PV, fragmentShader: PF, uniforms: { uS: S2 }, depthTest: false }), pq = new T.Mesh(pg, pm); pq.frustumCulled = false; ps.add(pq);
    const Q = []; let W = 1, H = 1, ppu = 80, cx = 0, cy = 0, raf = 0, last = 0, ruh = 1.3, lad = null, zeit = 1, beben = 0, regen = 0, ray = .1, glow = .16, dark = 0, wave = 0, wa = 0, fl = 0, rar = 0, ende = 0; const ziel = RAR[0].clone(), me = { aus: false };
    me.R = new T.Vector3(1, 0, 0); me.O = new T.Vector3(0, 1, 0);
    const add = p => { if (Q.length < N) Q.push({ x: 0, y: 0, vx: 0, vy: 0, g: 0, dr: 0, r: rnd(7), w: 0, z: 8, asp: 1, l: 1, a: 1, k: 1, sp: rnd(7), ws: 0, c: [1, 1, 1], ...p, l0: p.l || 1 }); };
    const u = () => ppu / 80, V = new T.Vector3(), scr = (x, y, z, P) => { V.set(x, y, z); if (P) { V.multiplyScalar(P.gr * P.sc); V.add(P.root.position); } V.project(cam); return [(V.x + 1) / 2 * W, (1 - V.y) / 2 * H]; }, mund = P => scr(0, BH, 0, P), cl = v => [v.x, v.y, v.z], n = k => Math.round(low ? k * .45 : k);
    const konf = (x, y, m, cols, kraft, breit = 1) => { for (let i = n(m); i--;) { const a = -PI / 2 + rnd(-1, 1) * 1.15 * breit, v = kraft * rnd(.35, 1) * u(), lang = Math.random() < .14; add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 1.15, g: 760 * u(), dr: 1.5, w: rnd(-7, 7), ws: rnd(6, 15), z: (lang ? rnd(26, 40) : rnd(8, 15)) * u(), asp: lang ? .5 : rnd(.45, .8), l: rnd(1.7, 3), k: lang ? 3 : 0, c: rgb(pick(cols)) }); } };
    const funk = (x, y, m, c, v0, o = {}) => { for (let i = n(m); i--;) { const a = rnd(2 * PI), v = v0 * rnd(.25, 1) * u(); add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 120 * u(), dr: 2.6, z: rnd(9, 24) * u(), l: rnd(.4, 1), k: Math.random() < .3 ? 2 : 1, c: cl(c), ...o }); } };
    const alle = o.tiers.slice(0, 5).map((t, i) => { const P = paket(t, C); if (i) { const s = i % 2 ? -1 : 1, r = i > 2 ? 1 : 0; P.gr = .5 - r * .08; P.x = s * (1.75 - r * .55); P.z = -1.1 - r * 1.3; P.los = .12 + i * .1; } sc.add(P.root); return P; }), P0 = alle[0];
    me.boden = (P, v) => { const [x, y] = scr(0, 0, 0, P), k = P.gr; if (P == P0 && v > 5) { beben = Math.max(beben, .5); o.land && o.land(); } for (let i = n(v > 5 ? 16 : 6); i--;) { const s = pick([-1, 1]); add({ x: x + s * rnd(60, 110) * u() * k, y: y + rnd(-14, 16) * u() * k, vx: s * rnd(40, 190) * u() * k, vy: rnd(-46, 4) * u(), dr: 2.6, z: rnd(34, 78) * u() * k, l: rnd(.4, .85), a: .42, k: 4, c: [.84, .74, .88] }); } };
    function size() {
      const w = host.clientWidth || innerWidth, h = host.clientHeight || innerHeight; if (w == W && h == H) return; W = w; H = h; ren.setPixelRatio(low ? 1 : Math.min(2, window.devicePixelRatio || 1, Math.sqrt(4.2e6 / (w * h)))); ren.setSize(w, h, false); S2.value.set(w, h);
      cx = w / 2; cy = h * .43; ppu = Math.min(w * .62, h * (w > h ? .39 : .33), 470) / 3; const d = h / (2 * Math.tan(13 * PI / 180) * ppu); cam.aspect = w / h; cam.position.set(0, .85 + Math.sin(.5) * d, Math.cos(.5) * d); cam.lookAt(0, .85, 0); cam.setViewOffset(w, h, w / 2 - cx, h / 2 - cy, w, h); cam.updateMatrixWorld(); cam.matrixWorld.extractBasis(me.R, me.O, V); C.uCam.value.copy(cam.position);
    }
    function step(dt) {
      const T1 = C.uT.value += dt; if (zeit < 1) zeit = Math.min(1, zeit + dt * 1.5); dt *= zeit;
      // von allein: Da will etwas raus
      if (P0.land && !P0.offen && !lad && (ruh -= dt) < 0) { ruh = rnd(1.5, 2.6); const s = pick([-1, 1]); P0.vrz += s * 2.6; P0.vrx += rnd(-1, 1); P0.vgap += .8; P0.vk += 3; if (Math.random() < .5) P0.vy = 1.7; o.klopf && o.klopf(); for (const P of alle) if (P != P0 && P.land) { P.vy = rnd(1, 2.4); P.vrz += rnd(-2, 2); } }
      if (lad) { lad.t += dt; const k = clamp(lad.t / lad.d, 0, 1), i = Math.min(lad.best, Math.floor(k * (lad.best + 1.15))); if (i != rar) { rar = i; ziel.copy(RAR[i]); const m = mund(P0); funk(m[0], m[1], 12, RAR[i], 330); wave = 20; wa = .5; P0.vs -= 1.4; }
        for (const P of alle) { P.zit = (.25 + k * k * 1.05) * (P == P0 ? 1 : .7); P.glut = k * .8; } dark = k * .8; glow = .3 + k * .5; ray = .14 + k * .25; if (Math.random() < dt * (low ? 26 : 70)) { const a = rnd(2 * PI), r = rnd(170, 330) * u(), m = scr(0, .9, 0, P0), l = rnd(.35, .6); add({ x: m[0] + Math.cos(a) * r, y: m[1] + Math.sin(a) * r, vx: -Math.cos(a) * r / l, vy: -Math.sin(a) * r / l, z: rnd(9, 20) * u(), l, k: 1, c: cl(RAR[i]), ein: 1 }); } }
      for (const P of alle) P.step(dt, me); if (P0.offen && !P0.weg && !ende && Math.random() < dt * (low ? 8 : 22)) { const m = mund(P0); add({ x: m[0] + rnd(-60, 60) * u() * P0.sc, y: m[1], vx: rnd(-26, 26) * u(), vy: -rnd(90, 230) * u(), dr: .8, z: rnd(6, 16) * u(), l: rnd(.6, 1.2), k: pick([1, 1, 2]), c: cl(C.uC.value) }); }
      if (regen > 0) { regen -= dt; if (Math.random() < dt * (low ? 14 : 38)) add({ x: rnd(W), y: -14, vx: rnd(-20, 20), vy: rnd(90, 190) * u(), g: 40, dr: .3, w: rnd(-4, 4), ws: rnd(5, 11), z: rnd(7, 13) * u(), asp: .6, l: 5, k: Math.random() < .35 ? 2 : 0, c: rgb(pick(['#ffcb2e', '#fff1b8', '#ff9d2e'])) }); }
      C.uC.value.lerp(ziel, 1 - Math.exp(-dt * 8)); wave += dt * 1500 * u(); wa *= Math.exp(-dt * 3.6); fl *= Math.exp(-dt * 6.5); beben *= Math.exp(-dt * 7); const e = 1 - Math.exp(-dt * 5); bu.uRay.value += (ray - bu.uRay.value) * e; bu.uGlow.value += (glow - bu.uGlow.value) * e; bu.uDark.value += (dark - bu.uDark.value) * e; bu.uW.value = wave; bu.uWa.value = wa; bu.uFl.value = fl;
      const m = P0.root.position, q = scr(0, .85, 0, P0); bu.uP.value.set(ende ? cx : mix(cx, q[0], .6), ende ? cy : mix(cy, q[1], P0.offen ? .35 : 1)); cam.setViewOffset(W, H, W / 2 - cx + Math.sin(T1 * 71) * beben * 11 * u(), H / 2 - cy + Math.sin(T1 * 83 + 1) * beben * 13 * u(), W, H);
      let j = 0; for (let i = 0; i < Q.length; i++) { const p = Q[i]; if ((p.l -= dt) <= 0 || p.y > H + 60) continue; const d = Math.exp(-p.dr * dt); p.vx *= d; p.vy = p.vy * d + p.g * dt; p.x += p.vx * dt + (p.k == 0 || p.k == 3 ? Math.sin(T1 * 3 + p.sp) * 26 * dt : 0); p.y += p.vy * dt; p.r += p.w * dt; Q[j] = p; const h = p.l / p.l0, a = p.ein ? Math.min(1, (1 - h) * 3) : p.k == 0 || p.k == 3 ? Math.min(1, h * 5) : p.k == 4 ? h * Math.min(1, (1 - h) * 9 + .3) : Math.min(1, h * 1.8), k = j * 4;
        aP[k] = p.x; aP[k + 1] = p.y; aP[k + 2] = p.k == 1 || p.k == 4 ? 0 : p.r; aP[k + 3] = p.z * (p.k == 4 ? 1.5 - h * .5 : p.k == 0 || p.k == 3 ? 1 : .4 + .6 * h); aC[k] = p.c[0]; aC[k + 1] = p.c[1]; aC[k + 2] = p.c[2]; aC[k + 3] = a * p.a; aK[k] = p.k; aK[k + 1] = p.k == 0 ? Math.cos(T1 * p.ws + p.sp) : 1; aK[k + 2] = p.asp; aK[k + 3] = p.sp + T1 * 3; j++; }
      Q.length = j; pg.instanceCount = j; at.forEach(b => { b.needsUpdate = true; });
    }
    function draw() { if (!ren) return; size(); ren.clear(); ren.render(qs, qc); ren.render(sc, cam); ren.render(ps, qc); }
    const loop = t => { if (me.aus || !ren) return; raf = requestAnimationFrame(loop); let dt = Math.min(.05, (t - last) / 1000 || .016); last = t; for (; dt > .017; dt -= .0166) step(.0166); step(Math.max(.001, dt)); draw(); };
    Object.assign(me, {
      step, draw, cv, alle, sc, cam, mund: () => mund(P0),
      color(r) { rar = r; ziel.copy(RAR[r]); },
      hit(k) { if (P0.offen) return; ruh = 1.6; const s = k % 2 ? 1 : -1; for (const P of alle) { const f = P == P0 ? 1 : .75; P.vy = Math.max(P.vy, (2.1 + k * .75) * f); P.vrz += s * (4 + k * 1.6) * f; P.vrx += rnd(-1, 1) * (1.5 + k); P.vdy += s * (2 + k); P.vgap += .9 + k * .55; P.vk += 6; P.glut = k * .16; P.vs -= 2.2; } glow = .2 + k * .1; ray = .1 + k * .05; beben = Math.max(beben, .14 * k);
        const [x, y] = scr(0, LY, 0, P0); funk(x, y, 7 + k * 5, C.uC.value, 330 + k * 60); if (k == 2 && P0.reiss(1)) konf(x, y - 20, 14, [P0.q.s, P0.q.s, P0.q.r], 430, 1.3); },
      charge(best, d) { lad = { t: 0, d, best }; },
      burst(best) { lad = null; rar = best; ziel.copy(RAR[best]); C.uC.value.copy(RAR[best]); dark = best > 1 ? .35 : 0; ray = [.22, .36, .55, .8][best]; glow = [.4, .55, .7, .85][best]; fl = [.45, .6, .8, 1][best]; wa = [.5, .7, .9, 1.1][best]; wave = 30; beben = [.5, .7, 1, 1.35][best]; if (best > 1) zeit = .28;
        alle.forEach((P, i) => { const los = () => { if (me.aus || P.offen) return; const [x, y] = mund(P), k = P == P0 ? 1 : .4; P.auf([.6, .75, .95, 1.15][best] * (i ? .7 : 1)); konf(x, y, (54 + best * 26) * k, [...P.q.konf, ...(best > 1 ? ['#ffffff'] : [])], 900 + best * 130, i ? .7 : 1); funk(x, y, (22 + best * 14) * k, RAR[best], 620 + best * 110); if (i) { wave = 10; wa = .4; P.zsy = 0; } }; i ? setTimeout(los, 90 + i * 110) : los(); }); if (best == 3) regen = 60; },
      // Platz für die Karten: Das Paket rutscht nach unten (px = Abstand in Bildschirmpunkten), die kleinen gehen ganz
      platz(px, sc1) { P0.zsy = -px / ppu; P0.zsc = sc1; alle.forEach((P, i) => { if (i) setTimeout(() => { P.weg = P.weg || .01; }, 700 + i * 60); }); const y0 = P0.sy, s0 = P0.sc; P0.sy = P0.zsy; P0.sc = sc1; const p = P0.root.position.clone(); P0.root.position.set(P0.x + P0.sy * me.O.x, P0.sy * me.O.y, P0.z + P0.sy * me.O.z); const m = mund(P0); P0.root.position.copy(p); P0.sy = y0; P0.sc = s0; return m; },
      pop() { P0.vs += 3.2; const [x, y] = mund(P0); funk(x, y, 5, C.uC.value, 260); },
      spark(x, y, r) { funk(x, y, 12 + r * 14, RAR[r], 420 + r * 90); if (r > 1) { konf(x, y, 12 + r * 10, r == 3 ? LOOK[3].konf : LOOK[2].konf, 620, 2.6); wave = 10; wa = .3 + r * .15; beben = .25 * r; ray = Math.max(ray, .3 + r * .15); } },
      leave() { P0.weg = P0.weg || .01; ende = 1; dark = 0; },
      stop() { me.aus = true; cancelAnimationFrame(raf); removeEventListener('resize', size); if (B == me) B = null; alle.forEach(P => P.frei()); bm.dispose(); pm.dispose(); pg.dispose(); full.dispose(); if (cv) cv.remove(); clearTimeout(ab); ab = setTimeout(() => { if (!B) drop(); }, 45000); },
    });
    B = me; host.prepend(cv); size(); step(.001);
    try { draw(); } catch (e) { me.stop(); drop(); return null; } raf = requestAnimationFrame(t => { last = t; loop(t); }); return me;
  }
  return { start, LOOK };
})();
window.Paket3D = Paket3D;
