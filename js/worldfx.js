/* Lebendige Welt auf der Karte: Tageslicht, Wetter, Jahreszeit, Ereignisse. Kennt keine Spielregeln, nur WorldFx.set(state).
   Draw Calls: Himmel 1, Lichter 1, Niederschlag 1, Schleier (Wolkenschatten, Nebel) 1, Funken und Strahlen 1, Ereignis höchstens 4. */
const WorldFx = (() => {
  const T = THREE, PI = Math.PI, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, smooth = x => (x = clamp(x), x * x * (3 - 2 * x)), mix = (a, b, t) => a + (b - a) * t, rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
  const hash = n => { const s = Math.sin(n * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); }, C = h => new T.Color(h);
  const still = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const MA = () => window.MapArt || {}, W = () => typeof World != 'undefined' ? World : {};
  const F = ['clouds', 'rain', 'snow', 'wind', 'storm', 'fog'];
  const want = { time: .69, season: 0, clouds: .1, rain: 0, snow: 0, wind: .3, storm: 0, fog: 0 }, cur = { ...want };
  let ready = false, hooked = false, G = null, now = 0, ev = null, wantEv = null, flash = 0, flashT = -1, boltIn = 5, bolt = null, scanned = false, roads = [], seasonSent = '', errs = 0;

  // ================= Licht über den Tag =================
  // Zeit, Sonne, Stärke, Himmel, Boden, Stärke, Hintergrund, Nacht. Mittags = Grundlicht der Karte
  const KEY = [[0, '#a9bcff', .36, '#8093ea', '#4d4c80', .6, '#172150', 1], [.2, '#a9bcff', .36, '#8093ea', '#4d4c80', .6, '#1b2659', 1], [.26, '#ffb58a', .42, '#dcbcd8', '#8a6a7c', .6, '#d99a98', .5], [.33, '#ffe2b4', .56, '#fff4ea', '#b9a184', .63, '#a9daef', 0],
    [.5, '#fff2d6', .56, '#ffffff', '#b9a184', .63, '#8fd3f0', 0], [.67, '#ffeec6', .58, '#fffaf2', '#b9a184', .62, '#93d2ec', 0], [.75, '#ffbf66', .74, '#ffe4c8', '#ad8878', .56, '#f7bb80', .12], [.81, '#ff9470', .52, '#cba8dc', '#7a6084', .58, '#a86f9f', .6], [.88, '#a9bcff', .37, '#8797e6', '#50507f', .6, '#262f6b', .96], [1, '#a9bcff', .36, '#8093ea', '#4d4c80', .6, '#172150', 1]]
    .map(k => k.map((v, i) => typeof v == 'string' ? C(v) : v));
  const L = { sunColor: C('#fff'), sunInt: .5, sunDir: [.5, .74, .44], hemiSky: C('#fff'), hemiGround: C('#fff'), hemiInt: .6, bg: C('#8fd3f0'), night: 0 }, c1 = C('#fff'), GREY = C('#c4cfdf'), SNOWY = C('#eaf2ff'), WHITE = C('#ffffff');
  const tint = (col, i) => { for (const k of ['sunColor', 'hemiSky', 'hemiGround', 'bg']) L[k].lerp(c1.set(col), i); };
  function light() {
    const t = cur.time; let i = 0; while (KEY[i + 1][0] < t) i++; const a = KEY[i], b = KEY[i + 1], k = smooth((t - a[0]) / (b[0] - a[0]));
    L.sunColor.lerpColors(a[1], b[1], k); L.sunInt = mix(a[2], b[2], k); L.hemiSky.lerpColors(a[3], b[3], k); L.hemiGround.lerpColors(a[4], b[4], k); L.hemiInt = mix(a[5], b[5], k); L.bg.lerpColors(a[6], b[6], k); L.night = mix(a[7], b[7], k);
    const day = 1 - L.night, cl = cur.clouds, g = .15 + .85 * day;
    L.sunInt *= 1 - .55 * cl; L.hemiInt *= 1 + .1 * cl - .1 * cur.rain; c1.copy(GREY).multiplyScalar(.45 + .55 * day); L.hemiSky.lerp(c1, cl * .45); L.sunColor.lerp(c1, cl * .5); L.bg.lerp(c1.set('#94abbd').multiplyScalar(g), cl * .6); L.bg.lerp(c1.set('#d5dfe8').multiplyScalar(.3 + .7 * day), cur.fog * .55);
    const w = snowAmt(); L.hemiGround.lerp(SNOWY, w * .25 * day);
    const az = Math.atan2(.44, .5) + (.5 - clamp(t, .24, .8)) * 2.6 * (1 - L.night * .5), el = mix(.4, .74, Math.sin(clamp((t - .16) / .68) * PI)) * (1 - L.night) + .7 * L.night, h = Math.sqrt(1 - el * el * .82); // Schatten wandern, die Nacht hat ein stehendes Mondlicht
    const q = v => Math.round(v * 60) / 60; L.sunDir[0] = q(Math.cos(az) * h); L.sunDir[1] = q(el); L.sunDir[2] = q(Math.sin(az) * h);
    if (ev && ev.def.light) ev.def.light(ev.l, ev);
    if (flash > .003) { L.hemiInt += flash * .32; L.hemiSky.lerp(WHITE, flash * .5); L.bg.lerp(c1.set('#c9d6ff'), flash * .3); }
  }
  const snowAmt = () => { const s = cur.season; return smooth(1 - Math.abs(s - 3) * 1.25); }, autumn = () => smooth(1.15 - Math.abs(cur.season - 2) * 1.25), spring = () => { const s = cur.season > 3.5 ? cur.season - 4 : cur.season; return smooth(1.1 - Math.abs(s) * 1.3); };

  // ================= Shader-Teile =================
  const quad = n => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.instanceCount = n; return g; };
  const attr = (g, k, a, n, dyn) => { const q = new T.InstancedBufferAttribute(a instanceof Float32Array ? a : new Float32Array(a), n); if (dyn) q.setUsage(T.DynamicDrawUsage); g.setAttribute(k, q); return q; };
  const PRE = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, side: T.DoubleSide, forceSinglePass: true }; // vorab multipliziert: Alpha 0 = leuchtend, 1 = deckend
  const mesh = (g, uniforms, vs, fs, order, o = {}) => { const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms, vertexShader: vs, fragmentShader: fs, ...PRE, ...o })); m.frustumCulled = false; m.renderOrder = order; m.visible = false; m.raycast = () => { }; G.add(m); return m; };
  const NOISE = 'float h1(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.54);}float n1(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}\n';
  // Offener Raum: Was zwischen Kamera und Raum schwebt, wird ausgeblendet, draußen bleibt das Wetter. uM = Kasten (min x,z, max x,z), uE = Kamera und Stärke
  const MASK = 'uniform vec4 uM,uE;float inr(vec3 p){if(uE.w<.001)return 0.;vec2 g=uE.xz+(p.xz-uE.xz)*(uE.y/max(uE.y-p.y,.5)),e=max(uM.xy-g,g-uM.zw);return uE.w*(1.-smoothstep(-.1,.5,max(e.x,e.y)));}\n', MU = { uM: { value: new T.Vector4() }, uE: { value: new T.Vector4() } };
  let gfx = { weather: true, particles: true }, sky, drops, veil, glow, fx, flood;

  function build() {
    // Himmel: Sterne und Mond hinter der Insel
    sky = mesh(quad(1), { uN: { value: 0 }, uT: { value: 0 }, uR: { value: new T.Vector2(1, 1) } }, 'void main(){gl_Position=vec4(position.xy,.99999,1.);}',
      NOISE + `uniform float uN,uT;uniform vec2 uR;void main(){vec2 p=gl_FragCoord.xy/uR.y*22.,i=floor(p),f=fract(p)-.5;float r=h1(i),tw=.7+.3*sin(uT*(.4+r)+r*40.);vec2 o=(vec2(h1(i+7.),h1(i+13.))-.5)*.7;
      float s=step(.62,r)*smoothstep(.02+.07*h1(i+3.),0.,length(f-o))*tw;vec2 m=gl_FragCoord.xy/uR.y-vec2(uR.x/uR.y*.8,.72);float d=length(m),md=smoothstep(.036,.034,d)*(1.-.18*smoothstep(.4,.7,n1(m*90.))),h=exp(-d*14.)*.35;
      vec3 c=vec3(.85,.9,1.)*s*(1.-md)+vec3(1.,.95,.8)*md+vec3(.6,.7,1.)*h;gl_FragColor=vec4(c*uN,md*uN);}`, -20);
    // Regen, Schnee, Laub, Blüten, Glühwürmchen in einem Kasten um den Blickpunkt
    { const UL = !!window.Ultra, n = UL ? 16000 : 1200, a = []; /* Ultra: viele feine Tropfen und Flocken statt weniger großer */ for (let i = 0; i < n; i++) a.push(Math.random(), Math.random(), Math.random(), (i + .5) / n); const g = quad(n); attr(g, 'sd', a, 4);
      drops = mesh(g, { uC: { value: new T.Vector3() }, uL: { value: 60 }, uA: { value: new T.Vector4() }, uF: { value: new T.Vector3() }, uW: { value: .3 }, uT: { value: 0 }, uK: { value: new T.Vector3() }, uB: { value: 1 }, ...MU },
        MASK + `attribute vec4 sd;uniform vec3 uC,uF,uK;uniform vec4 uA;uniform float uL,uW,uT;varying vec2 vU;varying vec4 vC;varying float vM;
        void main(){float f=sd.w,k=fract(f*97.),H=.55;vec3 o=sd.xyz;float kind=-1.;vC=vec4(0.);vec3 ax=vec3(0.);float len=0.,w=0.,x=uT*.7+k*50.;vU=position.xy;
          if(f<.78){float q=f/.78;if(q<uA.x){kind=0.;o.y-=uF.x*(1.3+k*.5);o.x-=uF.y*(.9+k*.3);ax=normalize(vec3(-uW*.38,-1.,0.));${UL ? 'len=.006+k*.007;w=.00021;vC=vec4(.8,.87,.95,.17+.12*fract(k*31.));' : 'len=.017+k*.016;w=.0011;vC=vec4(.72,.84,1.,.42);'}}
            else if(1.-q<uA.y){kind=1.;o.y-=uF.x*(.09+k*.07);o.x-=uF.y*.4;${UL ? 'float gr=fract(k*53.);o.xz+=vec2(sin(x)+.5*sin(x*2.3+gr*9.),cos(x*.8)+.5*cos(x*1.9+gr*5.))*(.004+.006*gr);w=gr>.985?.0019:.00034+.00042*gr*gr;vC=vec4(1.,1.,1.,gr>.985?.3:.9);' : 'o.xz+=vec2(sin(x),cos(x*.8))*.012;w=.0016+k*.0017;vC=vec4(1.,1.,1.,.92);'}}}
          else{float q=(f-.78)/${UL ? '.022;if(q>1.)q=2.;else ' : '.22;'}if(q<uA.z){kind=2.;o.y-=uF.x*(.05+k*.04);o.x-=uF.y*.5;o.xz+=vec2(sin(x),cos(x*.7))*.03;w=(uK.x>.5?.0017:.0012)+k*.0007;vec3 c=uK.x>.5?mix(vec3(.9,.42,.13),vec3(.96,.72,.2),k):mix(vec3(1.,.72,.84),vec3(1.,.93,.96),k);vC=vec4(c,.95);}
            else if(${UL ? 'q<=1.&&' : ''}1.-q<uA.w){kind=3.;o+=vec3(sin(x),sin(x*1.3)*.4,cos(x*.9))*.03;H=.06;w=.0032;vC=vec4(1.,.9,.45,.0+.9*max(0.,sin(uT*1.1+k*60.)));}}
          vM=kind;if(kind<0.){gl_Position=vec4(2.,2.,2.,1.);return;}
          vec3 p=fract(o-vec3(uC.x,0.,uC.z)/uL)-vec3(.5,0.,.5);vec2 e=abs(p.xz)*2.;vC.a*=smoothstep(1.,.8,max(e.x,e.y));p=p*vec3(uL,uL*H,uL)+vec3(uC.x,.2,uC.z);vC.a*=1.-inr(p);vec4 m=modelViewMatrix*vec4(p,1.);
          if(kind<.5){vec2 d=(viewMatrix*vec4(ax,0.)).xy;float l=max(length(d),.2);d/=length(d)+1e-4;m.xy+=d*position.y*len*uL*l+vec2(-d.y,d.x)*position.x*w*uL;}
          else{vec2 q=position.xy;if(kind>1.5&&kind<2.5){float a=x*1.6;q=vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a));q.y*=.35+.65*abs(sin(x*1.9));}m.xy+=q*w*uL;}
          gl_Position=projectionMatrix*m;}`,
        `varying vec2 vU;varying vec4 vC;varying float vM;uniform float uB;void main(){float a=vC.a,r=length(vU);if(vM<.5)a*=1.-abs(vU.x);else if(vM<1.5)a*=smoothstep(1.,.45,r);else if(vM<2.5)a*=smoothstep(1.,.86,length(vec2(vU.x,vU.y*1.5)));else{a*=pow(max(0.,1.-r),2.);gl_FragColor=vec4(vC.rgb*a,0.);return;}gl_FragColor=vec4(vC.rgb*uB*a,a);}`, 30); }
    // Schleier: Wolkenschatten und Nebelbänke als weiche, liegende Flecken
    { const n = 34, a = [], b = []; for (let i = 0; i < n; i++) { const f = i >= 11; a.push(Math.random(), Math.random(), f ? rnd(17, 30) : rnd(16, 27), f ? 1 : 0); b.push(hash(i), rnd(.45, .8), rnd(.6, 1.3)); } const g = quad(n); attr(g, 'at', a, 4); attr(g, 'bt', b, 3);
      veil = mesh(g, { uF: { value: 0 }, uC: { value: 0 }, uD: { value: 0 }, uT: { value: 0 }, uK: { value: C('#fff') }, ...MU }, `attribute vec4 at;attribute vec3 bt;uniform float uF,uC,uD;varying vec2 vU;varying vec3 vA;varying vec3 vP;
        void main(){vec2 p=fract(at.xy+vec2(uD*bt.z,uD*.35*bt.z));vec2 e=min(p,1.-p);float ed=smoothstep(0.,.12,min(e.x,e.y));p=p*vec2(230.,214.)-vec2(108.,107.);vU=position.xy;vP=vec3(p.x+position.x*at.z,at.w>.5?4.:5.,p.y+position.y*at.z*bt.y);vA=vec3(at.w,ed*(at.w>.5?uF*.5:uC*(bt.x<uC?1.:.25)*.3),bt.x*30.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p.x+position.x*at.z,at.w>.5?4.:5.,p.y+position.y*at.z*bt.y,1.);if(vA.y<.004)gl_Position=vec4(2.,2.,2.,1.);}`,
        NOISE + MASK + `uniform vec3 uK;uniform float uT;varying vec2 vU;varying vec3 vA;varying vec3 vP;void main(){float n=n1(vU*2.2+vA.z+uT*.03)*.65+n1(vU*5.+vA.z)*.35,r=length(vU),a=smoothstep(1.05,.05,r+(n-.5)*.45)*smoothstep(1.,.55,r)*vA.y*(1.-inr(vP));vec3 c=vA.x>.5?uK:vec3(.07,.09,.2);gl_FragColor=vec4(c*a,a);}`, 8, { depthTest: false }); }
    // Funken, Strahlen, Rauch: jedes Bild neu gefüllt
    { const g = quad(0); fx = { n: 0, max: 460, g }; fx.p = attr(g, 'ap', new Float32Array(fx.max * 4), 4, 1); fx.v = attr(g, 'av', new Float32Array(fx.max * 4), 4, 1); fx.c = attr(g, 'ac', new Float32Array(fx.max * 4), 4, 1);
      fx.m = mesh(g, {}, `attribute vec4 ap,av,ac;varying vec2 vU;varying vec4 vC;varying vec2 vK;void main(){vU=position.xy;vC=ac;float l=length(av.xyz);vK=vec2(av.w,step(.001,l));vec4 m=modelViewMatrix*vec4(ap.xyz,1.);if(l>.001){vec4 e=modelViewMatrix*vec4(ap.xyz+av.xyz,1.);vec2 d=e.xy-m.xy;d=d/(length(d)+1e-4);m=mix(m,e,position.y*.5+.5);m.xy+=vec2(-d.y,d.x)*position.x*ap.w*(.35+.65*(position.y*.5+.5));}else m.xy+=position.xy*ap.w;gl_Position=projectionMatrix*m;}`,
        'varying vec2 vU;varying vec4 vC;varying vec2 vK;void main(){float a;if(vK.y>.5){a=1.-vU.x*vU.x;a*=a*(.5-.5*vU.y)*smoothstep(-1.,-.9,vU.y);}else{a=max(0.,1.-dot(vU,vU));a*=a;}a*=vC.a;gl_FragColor=vec4(vC.rgb*a,a*vK.x);}', 20); }
  }
  // o: w Breite, a Deckkraft, solid 1 = deckend (Rauch), 0 = leuchtend; v Richtung für Strahlen
  const cc = {}; const colOf = c => cc[c] || (cc[c] = C(c));
  function spark(x, y, z, w, col, a, solid = 0, vx = 0, vy = 0, vz = 0) { const i = fx.n; if (i >= fx.max || a < .004) return; fx.n++; const c = colOf(col); fx.p.array.set([x, y, z, w], i * 4); fx.v.array.set([vx, vy, vz, solid], i * 4); fx.c.array.set([c.r, c.g, c.b, a], i * 4); }

  // ================= Karte einmal absuchen: Laternen, Fenster, Straßen, Fluss =================
  let river = [[-122, 74], [-102, 67], [-84, 62], [-66, 70], [-50, 74], [0, 70], [30, 69], [70, 64], [122, 66]];
  const isMap = m => m && m.customProgramCacheKey && /^mapart/.test(String(m.customProgramCacheKey()));
  function scan(map) {
    const LAMP = C('#ffe9a0'), ROAD = [C('#5b5470'), C('#7f8aa8')], is = (a, i, c) => Math.abs(a[i] - 2 * Math.floor(a[i] * .5 + .001) - c.r) < .012 && Math.abs(a[i + 1] - c.g) < .012 && Math.abs(a[i + 2] - c.b) < .012;
    const lamps = [], segs = [], buck = {};
    map.traverse(o => {
      if (!o.isMesh || !isMap(o.material)) return; const g = o.geometry; if (o.isInstancedMesh || !g.attributes.color) return;
      const P = g.attributes.position.array, A = g.attributes.color.array, dep = g.attributes.dep;
      if (dep) { for (let i = 0; i < P.length; i += 3) if (P[i] < 104 && P[i + 2] > 46 && P[i + 2] < 94) { const k = Math.round(P[i] / 9), b = buck[k] || (buck[k] = [0, 0]), w = Math.max(.01, dep.array[i / 3]); b[0] += P[i + 2] * w; b[1] += w; } return; }
      for (let i = 0; i < P.length; i += 9) {
        if (is(A, i, LAMP)) { let n = 0, x = 0, y = 0, z = 0; while (n < 36 && i + n * 3 < P.length && is(A, i + n * 3, LAMP)) { x += P[i + n * 3]; y += P[i + n * 3 + 1]; z += P[i + n * 3 + 2]; n++; } if (n == 36) { lamps.push([x / n, y / n, z / n]); i += n * 3 - 9; } }
        else if (Math.abs(P[i + 1] - .09) < .002 && Math.abs(P[i + 4] - .09) < .002 && Math.abs(P[i + 7] - .09) < .002 && (is(A, i, ROAD[0]) || is(A, i, ROAD[1])) && i + 18 <= P.length && Math.abs(P[i + 10] - .09) < .002) { segs.push([(P[i] + P[i + 3]) / 2, (P[i + 2] + P[i + 5]) / 2, (P[i + 6] + P[i + 15]) / 2, (P[i + 8] + P[i + 17]) / 2]); i += 9; }
      }
    });
    const ks = Object.keys(buck).map(Number).sort((a, b) => a - b).filter(k => buck[k][1] > .5); if (ks.length > 12) { river = ks.map(k => [k * 9, buck[k][0] / buck[k][1]]); const f = river[0], l = river[river.length - 1]; river.unshift([f[0] - 12, f[1]]); river.push([l[0] + 6, l[1]]); }
    // Straßenstücke aneinanderreihen
    const key = (x, z) => Math.round(x * 4) + ',' + Math.round(z * 4), from = new Map(), into = new Set(); segs.forEach(s => { from.set(key(s[0], s[1]), s); into.add(key(s[2], s[3])); }); const seen = new Set(); roads = [];
    for (const s0 of [...segs.filter(s => !into.has(key(s[0], s[1]))), ...segs]) { if (seen.has(s0)) continue; const r = [[s0[0], s0[1], 0]]; let s = s0, l = 0; while (s && !seen.has(s)) { seen.add(s); l += Math.hypot(s[2] - s[0], s[3] - s[1]); r.push([s[2], s[3], l]); s = from.get(key(s[2], s[3])); } if (l > 20) { r.len = l; roads.push(r); } } roads.sort((a, b) => b.len - a.len);
    const list = lamps;
    if (list.length) { const g = quad(list.length); attr(g, 'at', list.flatMap((p, i) => [p[0], p[1], p[2], hash(i)]), 4); if (glow) G.remove(glow);
      glow = mesh(g, { uN: { value: 0 }, uS: { value: 1 } }, 'attribute vec4 at;uniform float uS;varying vec2 vU;varying float vH;void main(){vU=position.xy;vH=at.w;vec4 m=modelViewMatrix*vec4(at.xyz,1.);m.xy+=position.xy*(3.1+at.w)*uS;m.z+=1.6;gl_Position=projectionMatrix*m;}',
        'uniform float uN;varying vec2 vU;varying float vH;void main(){float r=length(vU),a=pow(max(0.,1.-r),2.2)*.75+smoothstep(.16,.05,r)*.6;a*=smoothstep(vH*.35+.15,vH*.35+.45,uN);gl_FragColor=vec4(vec3(1.,.77,.42)*a,0.);}', 6); }
    WorldFx.stats = { lamps: list.length, roads: roads.length, river: river.length };
  }
  const along = (r, s) => { s = clamp(s, 0, r.len - .01); let a = 0, b = r.length - 1; while (b - a > 1) { const m = (a + b) >> 1; r[m][2] <= s ? a = m : b = m; } const p = r[a], q = r[b], f = (s - p[2]) / (q[2] - p[2] || 1); return [mix(p[0], q[0], f), mix(p[1], q[1], f), Math.atan2(q[0] - p[0], q[1] - p[1])]; };
  const route = r => r || (r = [[-30, 31, 0], [60, 31, 90]], r.len = 90, r);
  // Straßen nach Nähe zu einem Punkt, s = nächste Stelle darauf
  const near = (c, min) => { const o = roads.filter(r => r.len >= min).map(r => { let m = 1e9, s = 0; for (const p of r) { const d = Math.hypot(p[0] - c[0], p[1] - c[1]); if (d < m) { m = d; s = p[2]; } } return { r, s, m }; }).sort((a, b) => a.m - b.m); return o.length ? o : [{ r: route(), s: 40, m: 0 }]; };
  const pingpong = (s, l) => { s = ((s % (2 * l)) + 2 * l) % (2 * l); return s < l ? [s, 1] : [2 * l - s, -1]; };

  // ================= Ereignisse =================
  const M4 = new T.Matrix4(), Q = new T.Quaternion(), EU = new T.Euler(), P3 = new T.Vector3(), S3 = new T.Vector3();
  function many(parts, n, cols) { // eine Form, viele Exemplare, ein Draw Call
    const b = K.bake(K.group(...parts)); let g = null; b.traverse(o => { if (o.isMesh && !g) g = o.geometry; }); const m = new T.InstancedMesh(g, K.lit, n); m.frustumCulled = false; m.raycast = () => { }; for (let i = 0; i < n; i++) m.setColorAt(i, colOf(cols[i % cols.length])); for (let i = 0; i < n; i++) put(m, i, 0, -99, 0, 0, .001); G.add(m); return m;
  }
  function put(m, i, x, y, z, ry = 0, s = 1, rx = 0, rz = 0) { M4.compose(P3.set(x, y, z), Q.setFromEuler(EU.set(rx, ry, rz)), S3.set(s, s, s)); m.setMatrixAt(i, M4); m.instanceMatrix.needsUpdate = true; }
  // Einsatzwagen: gleiche Bauweise wie die Autos der Stadt (MapArt._fleet), alle Wagen eines Ereignisses in einem Draw Call. Einmal gebaut bleiben sie für das nächste Mal liegen
  const FLOTTE = {}; function flotte(e, key, typen) { const m = FLOTTE[key] || (FLOTTE[key] = MA()._fleet(typen.map(type => ({ type })))); m.userData.bleibt = 1; m.userData.typen = typen; m.userData.w = typen.map(() => ({ h: 0, st: 0, spin: 0 })); G.add(m); e.meshes.push(m); return m; }
  // Rundkurs auf einer Straße: rechts hin, am Ende im Bogen wenden, zurück. R = Abstand zur Mitte
  const RAND = 4, BOGEN = 5; function runde(r, s, R) {
    const l = Math.max(4, r.len - 2 * RAND), U = 2 * (l + BOGEN); s = ((s % U) + U) % U; const bk = s >= l + BOGEN; if (bk) s -= l + BOGEN; const t = s > l ? (s - l) / BOGEN * PI : 0, g = Math.min(s, l), o = RAND + (bk ? l - g : g), p = along(r, o), q1 = along(r, o - 1.8), q2 = along(r, o + 1.8), h = Math.atan2(q2[0] - q1[0], q2[1] - q1[1]) + (bk ? PI : 0), fx = Math.sin(h), fz = Math.cos(h), a = R * Math.cos(t), b = R * Math.sin(t) * 1.25; return [p[0] - fz * a + fx * b, p[1] + fx * a + fz * b]; }
  const dreh = a => Math.atan2(Math.sin(a), Math.cos(a));
  function fahr(m, i, r, s, R, dt, v) { // Wagen i über Hinter- und Vorderachse auf den Kurs setzen, dazu Lenkung und Radlauf
    const q = MA()._ct(m.userData.typen[i]), wb = q.wb || 1.5, w = m.userData.w[i], f = m.userData.fleet, A = runde(r, s + wb, R), Z = runde(r, s - wb, R), N = runde(r, s + wb + 1.3, R), hd = Math.atan2(A[0] - Z[0], A[1] - Z[1]), k = 1 - Math.exp(-dt * 7), x = (A[0] + Z[0]) / 2, z = (A[1] + Z[1]) / 2;
    if (!w.da) { w.da = 1; w.h = hd; } w.h += dreh(hd - w.h) * k; w.st += (clamp(dreh(Math.atan2(N[0] - A[0], N[1] - A[1]) - w.h) * 1.3, -.6, .6) - w.st) * k; w.spin = (w.spin + v * dt / q.wr) % (2 * PI); f.uA[i].set(x, .115, z, w.h); f.uB[i].set(w.spin, w.st, 0, clamp(w.st * v * .02, -.05, .05)); return [x, z, w.h]; }
  const mid = () => { const S = (MA().SITES || [[0, 0]]).slice(0, 7); return [S.reduce((a, p) => a + p[0], 0) / S.length, S.reduce((a, p) => a + p[1], 0) / S.length]; };
  const FEST = ['#ff5a8a', '#ffd23f', '#6fd3ff', '#8ae66a', '#c58bff', '#ff8a4a'];
  // Weiches Feuerwerk: Glut geht auf und sinkt, kein Blitzen
  function rocket(e, i, n, r) { if (still) return; const T0 = 4.6, q = now / T0 + i * .37, k = Math.floor(q), f = q - k, [mx, mz] = e.mid, x = mx + (hash(k * 7 + i * 3) - .5) * 80 * e.r, z = mz + (hash(k * 5 + i * 11) - .5) * 60 * e.r, h = 20 + hash(k + i * 17) * 9, c = FEST[Math.floor(hash(k * 3 + i) * 6)]; if (f < .25) { const u = f / .25; spark(x, h * u * (2 - u), z, .8, '#fff0c0', .7 * e.e, 0, 0, -3, 0); return; } const u = (f - .25) / .75, R = r * (1 - (1 - u) ** 3), a = smooth(u * 3.2) * (1 - u) ** 1.3 * e.e; for (let j = 0; j < n; j++) { const y = 1 - 2 * (j + .5) / n, w = Math.sqrt(1 - y * y), g = j * 2.4; spark(x + Math.cos(g) * w * R, h + y * R - u * u * 5, z + Math.sin(g) * w * R, 1 + r * .06, j % 4 ? c : '#fff3c8', a); } spark(x, h, z, r * 1.6, c, a * .15); }
  function puffs(e, n, col, size, a, r = 1) { for (let i = 0; i < n; i++) { const q = now * .16 * (1 + hash(i) * .6) + hash(i * 3), k = Math.floor(q), f = q - k, x = e.mid[0] + (hash(k * 13 + i) - .5) * 150 * r * e.r, z = e.mid[1] + (hash(k * 17 + i * 5) - .5) * 120 * r * e.r; spark(x + f * 3, 1 + f * 4, z, size * (.5 + f), col, a * Math.sin(f * PI) * e.e, 1); } }
  // Drohne: runder Rumpf, schlanke Arme, Motoren, Rotoren im Schutzring, Kamera
  const drohne = () => { const lathe = (L, c, x, y, z, seg = 18) => { const m = new T.Mesh(K.paint(new T.LatheGeometry(L.map(p => new T.Vector2(...p)), seg), c), K.lit); m.position.set(x, y, z); return m; }, k = K.ball(.12, '#1d2230', 0, -.42, .42), P = [K.ball(.5, '#f4f7ff', 0, -.34, 0, { s: [.92, .46, 1.35] }), K.ball(.36, '#39435c', 0, -.12, -.08, { s: [.95, .5, 1.25] }), K.cyl(.05, .05, .02, '#6fe9ff', 0, -.3, .545, { rx: PI / 2 }), k];
    for (const e of [-1, 1]) { P.push(K.box(.05, .05, .2, '#37e6ff', e * .2, -.02, .62, { ry: e * .5 }), K.cyl(.025, .025, .9, '#39435c', e * .34, -.95 + .4, -.0, { rx: PI / 2, seg: 8 }), K.cyl(.02, .025, .34, '#39435c', e * .3, -.42, .2, { rz: e * .25, seg: 6 }), K.cyl(.02, .025, .34, '#39435c', e * .3, -.42, -.2, { rz: e * .25, seg: 6 })); }
    for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const x = a * .98, z = b * .98, w = Math.atan2(x, z); P.push(K.cyl(.05, .085, 1.1, '#e7ecf7', x * .52, -.52, z * .52, { rx: PI / 2, ry: 0, seg: 10 })); const arm = P[P.length - 1]; arm.rotation.set(PI / 2, 0, -w, 'YXZ'); arm.rotation.order = 'YXZ'; arm.rotation.set(PI / 2, w, 0); arm.position.y = .03;
      P.push(lathe([[0, -.1], [.1, -.08], [.12, 0], [.11, .13], [.05, .17], [0, .17]], '#2c3448', x, .03, z, 12), K.torus(.56, .035, b > 0 ? '#37e6ff' : '#8f9bb8', x, .2, z, { rx: PI / 2, seg: 28 })); for (let j = 0; j < 3; j++) { const q = j * 2.094 + a, bl = K.box(.09, .012, .48, '#39435c', x + Math.sin(q) * .26, .2, z + Math.cos(q) * .26, { ry: q, rz: 0 }); P.push(bl); } }
    return P; };
  // Stände fürs Stadtfest: Marktstand mit Markise und runder Schirm mit Stehtisch. Ultra nimmt die Marktstände und Festzelte seiner Stadt
  function staende(e) { const U = window.Ultra, n = 7, farbe = i => FEST[i % 6];
    if (U && U.ART && U.ART.marktstand) { const L = ['marktstand', 'festzelt'].map((a, k) => { const m = U.reihe(G, a, n, {}, i => farbe(i + k * 3)); m.userData.bleibt = 1; e.meshes.push(m); return [m]; }); return L; }
    const flach = (f, nu, nv, c) => { const P = [], I = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { P.push(...f(i / nu, j / nv)); if (i < nu && j < nv) { const q = j * (nu + 1) + i; I.push(q, q + 1, q + nu + 2, q, q + nu + 2, q + nu + 1); } } const N = P.length / 3; for (let i = 0, l = I.length; i < l; i += 3) I.push(I[i] + N, I[i + 2] + N, I[i + 1] + N); for (let i = 0; i < N * 3; i++) P.push(P[i]); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return new T.Mesh(K.paint(g, c), K.lit); };
    const holz = '#b9875a', dunkel = '#8a5a38', S1 = { w: [], t: [] }, S2 = { w: [], t: [] };
    S1.w.push(K.box(2.2, .8, .8, holz, 0, 0, .2), K.box(2.36, .07, .98, '#e0bd8c', 0, .8, .2), ...[-.55, 0, .55].map(x => K.box(.04, .72, .02, dunkel, x * 1.3, .04, .61))); for (const x of [-1.1, 1.1]) { S1.w.push(K.cyl(.045, .045, 2.05, dunkel, x, 0, .75, { seg: 8 }), K.cyl(.045, .045, 2.5, dunkel, x, 0, -.75, { seg: 8 })); } S1.w.push(K.cyl(.035, .035, 2.2, dunkel, 0, 1.38, -.75, { rz: PI / 2, seg: 8 }));
    for (let k = 0; k < 8; k++) { const a = -1.28 + k * .32, st = k % 2 ? S1.w : S1.t, c = k % 2 ? '#fff6e6' : '#ffffff'; st.push(flach((u, v) => [a + u * .32, mix(2.62, 2.1, v) - .08 * Math.sin(v * PI), -.85 + 1.95 * v], 1, 6, c), flach((u, v) => [a + u * .32, 2.1 - v * (.14 + .07 * Math.sin(u * PI)), 1.1], 6, 1, c)); }
    [['#d9483b', .085], ['#f2a93b', .08], ['#7fae45', .085]].forEach(([c, q], k) => { const x = -.72 + k * .72; S1.w.push(K.box(.6, .13, .56, dunkel, x, .87, .22, { rx: .12 })); for (let i = 0; i < 12; i++) S1.w.push(K.ball(q, c, x + (i % 4 - 1.5) * .135, .95 - ((i >> 2) - 1) * .02, .22 + ((i >> 2) - 1) * .16)); });
    S2.w.push(K.cyl(.045, .05, 2.75, '#e9dcc0', 0, 0, 0, { seg: 10 }), K.ball(.08, '#e9dcc0', 0, 2.72, 0), K.cyl(.32, .36, .08, '#8f959c', 0, 0, 0, { seg: 18 })); const R = 1.75; for (let k = 0; k < 10; k++) { const a0 = k / 10 * 2 * PI, d = PI / 5, st = k % 2 ? S2.w : S2.t, c = k % 2 ? '#fff6e6' : '#ffffff', sag = u => 1 - Math.sin(u * PI) * .04; st.push(flach((u, v) => { const a = a0 + u * d, q = R * (1 - v) * mix(sag(u), 1, v); return [Math.sin(a) * q, 2.05 + .62 * Math.sin(v * PI / 2) ** .9, Math.cos(a) * q]; }, 4, 6, c).rotateY(0), flach((u, v) => { const a = a0 + (1 - u) * d, q = R * sag(u); return [Math.sin(a) * q, 1.9 + v * .15 - Math.sin(u * PI) * .05 * (1 - v), Math.cos(a) * q]; }, 5, 1, c)); }
    for (const [x, z] of [[.95, .35], [-.85, -.55]]) { S2.w.push(K.cyl(.42, .42, .05, '#e0bd8c', x, 1.02, z, { seg: 20 }), K.cyl(.045, .045, 1.02, dunkel, x, 0, z, { seg: 10 }), K.cyl(.1, .26, .06, '#6d737a', x, 0, z, { seg: 16 })); for (let i = 0; i < 3; i++) S2.w.push(K.cyl(.05, .04, .15, ['#f2c14e', '#fff6e6', '#d9483b'][i], x + Math.sin(i * 2.1) * .22, 1.07, z + Math.cos(i * 2.1) * .22, { seg: 10 })); }
    return [S1, S2].map((q, k) => [q.w, q.t].map((T1, j) => { const m = many(T1, n, j ? [0, 1, 2, 3, 4, 5].map(i => farbe(i + k * 3)) : ['#ffffff']); m.castShadow = m.receiveShadow = true; m.userData.dyn = true; e.meshes.push(m); return m; })); }
  const DEF = {
    flood: { fix: 1, weather: { rain: .8, clouds: .9 }, start(e) { const pos = [], ed = [], P = []; for (let i = 0; i < river.length - 1; i++) for (let k = 0; k < 4; k++) P.push([mix(river[i][0], river[i + 1][0], k / 4), mix(river[i][1], river[i + 1][1], k / 4)]); P.push(river[river.length - 1]); const X = [-1, -.55, .55, 1]; for (let i = 0; i < P.length - 1; i++) for (let c = 0; c < 3; c++) { const v = (j, u) => { pos.push(P[j][0], 0, P[j][1] + u * 17); ed.push(1 - Math.abs(u) > .1 ? 1 : 0); }; v(i, X[c]); v(i + 1, X[c]); v(i, X[c + 1]); v(i + 1, X[c]); v(i + 1, X[c + 1]); v(i, X[c + 1]); }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('ed', new T.Float32BufferAttribute(ed, 1)); e.water = mesh(g, { uT: { value: 0 }, uB: { value: 1 }, uA: { value: 0 } }, 'attribute float ed;varying float vE;varying vec2 vP;void main(){vE=ed;vP=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', NOISE + 'uniform float uT,uB,uA;varying float vE;varying vec2 vP;void main(){float w=n1(vP*.35+vec2(-uT*1.1,uT*.2))+n1(vP*.9-vec2(uT*1.8,0.))*.5,e=smoothstep(.45-uA*.35,.75-uA*.35,vE+(w-.75)*.35);vec3 c=mix(vec3(.42,.5,.44),vec3(.3,.5,.62),w*.6);c=mix(c,vec3(.93,.97,1.),max(step(1.16,w)*.5,smoothstep(.95,.5,e)*step(.05,e)*.55));float a=e*.86*uA;gl_FragColor=vec4(c*uB*a,a);}', 2); e.meshes.push(e.water); },
      frame(e) { const u = e.water.material.uniforms; u.uT.value = still ? now * .3 : now; u.uA.value = e.e; u.uB.value = 1 - .55 * L.night; e.water.visible = true; e.water.position.y = -.45 + .75 * e.e; for (let i = 0; i < 26; i++) { const r = hash(i) * (river.length - 1.01), k = r | 0, f = (now * .5 + hash(i * 7)) % 1; spark(mix(river[k][0], river[k + 1][0], r - k) + f * 5, .5 + Math.sin(f * PI) * .8, mix(river[k][1], river[k + 1][1], r - k) + (hash(i * 5) - .5) * 24, 1.3, '#f2fbff', Math.sin(f * PI) * .5 * e.e, 1); } } },
    quake: { frame(e, dt, v) { const q = e.age % 9, a = still ? 0 : Math.exp(-q * .9) * smooth(q * 5) * e.e; e.shake = a; puffs(e, 34, '#d9c3a0', 6, .5, .9); if (e.map) { const s = v.dist * .0016 * a; e.map.position.y = Math.sin(now * 23) * s + Math.sin(now * 31) * s * .5; } }, light(e) { tint('#d9bd94', .16 * e); }, end(e) { if (e.map) e.map.position.y = 0; } },
    storm: { fix: 1, weather: { rain: .75, clouds: 1, wind: 1, storm: .8 }, light(e) { tint('#6f8496', .14 * e); }, frame(e) { if (still) return; for (let i = 0; i < 26; i++) { const q = now * (.3 + hash(i) * .16) + hash(i * 3), k = Math.floor(q), f = q - k, x = -115 + f * 250, z = -105 + hash(k * 3 + i) * 210; spark(x, 7 + hash(i * 9) * 7 + Math.sin(f * 9 + i) * 1.4, z, .35, '#ffffff', Math.sin(f * PI) * .34 * e.e, .5, -15, 0, Math.cos(f * 9 + i) * 2); } } },
    heat: { weather: { rain: 0, snow: 0, clouds: 0, wind: .1, fog: 0, storm: 0 }, light(e) { tint('#ffb040', .17 * e * (1 - L.night * .6)); L.sunInt += .12 * e * (1 - L.night); }, frame(e) { const [x, z] = e.mid; for (let i = 0; i < 40; i++) { const f = (now * .22 + hash(i)) % 1; spark(x + (hash(i * 3) - .5) * 190 * e.r, .5 + f * 5, z + (hash(i * 7) - .5) * 180 * e.r, 5 + 3 * f, '#ffd98a', Math.sin(f * PI) * .2 * e.e * (1 - L.night * .7)); } } },
    meteor: { fix: 1, start(e) { const [x, z] = e.town; e.hit = [x + 26, z + 58]; }, light(e, v) { const f = v.age - 3.2; if (f > 0 && f < 3) { L.hemiInt += .22 * smooth(f * 3) * (1 - f / 3); tint('#ffb070', .25 * smooth(f * 3) * (1 - f / 3)); } },
      frame(e) { const T0 = 3.2, [x, z] = e.hit, a = e.age; if (a < T0) { const u = a / T0, q = 1 - u, X = x - q * 90, Y = q * 75 + .5, Z = z - q * 40; spark(X, Y, Z, 5, '#ffb060', 1); spark(X, Y, Z, 2.2, '#fff6d8', 1); spark(X, Y, Z, 3.2, '#ff7a3a', .9, 0, -26, 21.5, -11.5); spark(X, Y, Z, 1.6, '#fff0b0', 1, 0, -14, 11.6, -6.2); } else { const f = a - T0; if (f < 2.5) for (let i = 0; i < 40; i++) { const g = i * 2.4, r = (4 + hash(i) * 12) * (1 - Math.exp(-f * 2)); spark(x + Math.cos(g) * r, 1 + hash(i * 3) * 9 * Math.sin(f / 2.5 * PI), z + Math.sin(g) * r, 3, i % 3 ? '#cdb596' : '#ffc070', (1 - f / 2.5) * .8, i % 3 ? 1 : 0); }
          spark(x, 1, z, 7, '#ff8a3a', .55 * e.e * (.85 + .15 * Math.sin(now * 1.7))); for (let i = 0; i < 12; i++) { const s = (now * .14 + i / 12) % 1; spark(x + s * 9, 1 + s * 17, z + Math.sin(i) * s * 3, 1.6 + s * 5, '#8d8494', Math.sin(s * PI) * .5 * e.e, 1); }
          if (!still) for (let i = 0; i < 5; i++) { const q = now * .16 + i * .23, k = Math.floor(q), s = q - k; if (s < .3) spark(-90 + hash(k + i * 9) * 190 + s * 90, 44 - s * 60, -90 + hash(k * 3 + i) * 170, .5, '#fff2c8', Math.sin(s / .3 * PI) * .8 * e.e, 0, -9, 6, 0); } } } },
    hype: { light(e) { tint('#ffd98a', .07 * e); },
      frame(e) { for (let i = 0; i < 5; i++) rocket(e, i, 26, 8 * e.z); } },
    crash: { start(e) { // fallende Kurven: Zickzack mit Pfeilspitze, runde Kanten
        const L = [[-2.1, 4.2], [-1.05, 2.5], [-.3, 3.3], [.95, 1.15]], w = .3, S = [], U = [], n = L.length, dir = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y); return [x / l, y / l]; };
        for (let i = 0; i < n; i++) { const a = i ? dir(L[i - 1], L[i]) : dir(L[0], L[1]), b = i < n - 1 ? dir(L[i], L[i + 1]) : a, k = w / (1 + a[0] * b[0] + a[1] * b[1]), x = -(a[1] + b[1]) * k, y = (a[0] + b[0]) * k; S.push([L[i][0] + x, L[i][1] + y]); U.unshift([L[i][0] - x, L[i][1] - y]); }
        const [dx, dy] = dir(L[n - 2], L[n - 1]), E = L[n - 1], sp = [[E[0] - dy * .85, E[1] + dx * .85], [E[0] + dx * 1.35, E[1] + dy * 1.35], [E[0] + dy * .85, E[1] - dx * .85]], g = new T.ExtrudeGeometry(new T.Shape([...S, ...sp, ...U].map(p => new T.Vector2(...p))), { depth: .3, bevelEnabled: true, bevelSize: .09, bevelThickness: .12, bevelSegments: 3 });
        g.translate(0, 0, -.15); e.a = many([new T.Mesh(K.paint(g, '#e5383b'), K.lit)], 22, ['#ffffff', '#ffc2bd']); e.meshes.push(e.a); }, light(e) { const g = v => { const l = v.r * .3 + v.g * .59 + v.b * .11; v.lerp(c1.setRGB(l, l * .96, l * 1.04), .5 * e); }; g(L.hemiSky); g(L.sunColor); g(L.bg); L.sunInt *= 1 - .3 * e; tint('#8c8492', .12 * e); },
      frame(e) { const [x, z] = e.mid; for (let i = 0; i < 22; i++) { const f = (now * .11 * (1 + hash(i) * .5) + hash(i * 3)) % 1, X = x + (hash(i * 7) - .5) * 130 * e.r, Z = z + (hash(i * 11) - .5) * 100 * e.r; put(e.a, i, X, 27 * (1 - f * f) + 2, Z, PI / 4, Math.max(.001, smooth(f * 5) * smooth((1 - f) * 6) * 1.3 * e.e * e.z)); } puffs(e, 16, '#77707f', 9, .3); } },
    war: { fix: 1, start(e) { e.f = flotte(e, 'laster', Array(9).fill('laster')); e.r0 = near(e.mid, 60)[0]; MA().gasse = 1; }, end() { MA().gasse = 0; }, light(e) { tint('#8a8f8c', .16 * e); L.sunInt *= 1 - .2 * e; },
      frame(e, dt) { const r = e.r0.r; e.f.userData.fleet.uGr.value = Math.max(.001, e.e); for (let i = 0; i < 9; i++) { const [x, z, h] = fahr(e.f, i, r, e.r0.s + 10 + e.age * 4.2 - i * 8, .97, dt, 4.2); if (L.night > .3) for (const u of [-.68, .68]) spark(x + Math.sin(h) * 2.75 + Math.cos(h) * u, 1.15, z + Math.cos(h) * 2.75 - Math.sin(h) * u, 1, '#fff0c0', .5 * L.night * e.e); } const [x, z] = e.mid; [[-46, -34], [48, -40], [52, 36], [-44, 40]].forEach(([a, b], i) => { const w = now * .22 * (i % 2 ? 1 : -1) + i * 1.7, k = .3 + .7 * L.night; a *= e.r; b *= e.r; spark(x + a, 1, z + b, 7, '#dbe8ff', .3 * k * e.e, 0, Math.cos(w) * 17, 46, Math.sin(w) * 17); spark(x + a, 1.2, z + b, 2.4, '#ffffff', .6 * k * e.e); }); } },
    ai: { fix: 1, start(e) { e.a = many(drohne(), 14, ['#ffffff', '#dfe9ff', '#e8e2ff']); e.meshes.push(e.a); const S = MA().SITES || [[0, 0], [22, -8]], P = [...S, ...(MA().PLOTS || [])].filter(p => Math.hypot(p[0] - e.town[0], p[1] - e.town[1]) < 75); e.lines = P.map((p, i) => { let b = P[(i + 1) % P.length], m = 1e9; P.forEach((q, j) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]) * (.7 + hash(i * 9 + j) * .6); if (j != i && d < m) { m = d; b = q; } }); return [p, b]; }); }, light(e) { tint('#7fd8ff', .08 * e); },
      frame(e) { const n = e.lines.length; if (!n) return; e.lines.forEach(([p, q], i) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]), h = 6 + d * .16, c = i % 3 == 1 ? '#b98aff' : '#42e4ff'; for (let j = 0; j < 14; j++) { const f = (j / 14 + now * .09 * (i % 2 ? 1 : -1) + 9e3) % 1, y = 5 + 4 * h * f * (1 - f); spark(mix(p[0], q[0], f), y, mix(p[1], q[1], f), 1.15, c, .8 * Math.sin(f * PI) * e.e); } }); for (let i = 0; i < 14; i++) { const [p, q] = e.lines[i % n], w = now * .16 + i * .7, f = .5 - .5 * Math.cos(w), x = mix(p[0], q[0], f) + Math.sin(now * .6 + i * 2) * 3, z = mix(p[1], q[1], f) + Math.cos(now * .5 + i) * 3, y = 11 + i % 3 * 2.2 + Math.sin(now * 1.4 + i) * .5; put(e.a, i, x, y, z, Math.atan2(q[0] - p[0], q[1] - p[1]) + (Math.sin(w) < 0 ? PI : 0), Math.max(.001, 1.25 * e.e * e.z), .12); spark(x, y - .4, z, 1.8, '#42e4ff', .3 * e.e); } } },
    police: { fix: 1, start(e) { e.f = flotte(e, 'polizei', ['polizei', 'polizei', 'bus', 'polizei', 'polizei', 'bus']); e.r0 = near(e.mid, 40); MA().gasse = 1; }, end() { MA().gasse = 0; }, light(e) { tint('#6f8cff', .05 * e); },
      frame(e, dt) { const n = Math.min(3, e.r0.length), F = e.f.userData.fleet, w = still ? 0 : Math.sin(now * 4.4), b0 = .5 + .45 * w, b1 = still ? .5 : .5 - .45 * w; F.uGr.value = Math.max(.001, e.e); F.uBl.value.set(b0, b1); // sanftes An- und Abschwellen, 0,7 mal pro Sekunde, links und rechts im Wechsel
        for (let i = 0; i < 6; i++) { const q = e.r0[i % n], k = i / n | 0, [x, z, h] = fahr(e.f, i, q.r, q.s - 12 + e.age * 7 - k * (n > 2 ? 10 : 7), .86, dt, 7), bus = i == 2 || i == 5, y = bus ? 2.12 : 1.68, l = .35 + .65 * L.night, v = bus ? .45 : -.62, X = x + Math.sin(h) * v, Z = z + Math.cos(h) * v; for (const [u, b] of [[-.32, b0], [.32, b1]]) spark(X + Math.cos(h) * u, y, Z - Math.sin(h) * u, 2 + 1.6 * l, '#3f7bff', .75 * l * b * e.e); } } },
    blackout: { fix: 1, start(e) { e.dim = new Map(); }, light(e) { const d = e * (.35 + .65 * L.night); L.hemiInt *= 1 - .24 * d; L.sunInt *= 1 - .15 * d; tint('#3a4478', .16 * d); }, frame(e) { // Leuchtreklame und Fenster der Gebäude aus
        if ((e.cnt = (e.cnt || 0) + 1) % 30 == 1 && e.map) e.map.traverse(o => { const m = o.material; if (o.isMesh && m && m.isMeshBasicMaterial && m.vertexColors && m !== K.glow && !e.dim.has(m)) e.dim.set(m, m.color.clone()); }); e.dim.forEach((c, m) => m.color.copy(c).multiplyScalar(1 - .78 * e.e)); for (let i = 0; i < 12; i++) spark(e.mid[0] + (hash(i) - .5) * 80 + Math.sin(now * .4 + i) * 4, 1.3, e.mid[1] + (hash(i * 3) - .5) * 60 + Math.cos(now * .3 + i * 2) * 4, 2.6, '#ffe6a8', .4 * (.3 + .7 * L.night) * e.e); }, end(e) { e.dim.forEach((c, m) => m.color.copy(c)); } },
    party: { fix: 1, start(e) { e.st = staende(e); const S = (MA().SITES || [[0, 0]]).slice(0, 7); e.s = S; }, light(e) { tint('#ffd0a0', .06 * e); },
      frame(e) { const S = e.s, [mx, mz] = e.mid; for (let i = 0; i < 14; i++) { const r = route(roads[i % Math.max(1, Math.min(3, roads.length))]), p = along(r, (i + .6) / 14 * r.len), n = p[2] + PI / 2; for (const m of e.st[i % e.st.length]) put(m, i / e.st.length | 0, p[0] + Math.sin(n) * 4.6, .02, p[1] + Math.cos(n) * 4.6, p[2] - PI / 2, Math.max(.001, e.e)); } // Lichterketten zwischen den Häusern
        for (let i = 0; i < S.length; i++) { const p = S[i], q = S[(i + 1) % S.length]; for (let j = 0; j < 16; j++) { const f = (j + .5) / 16; spark(mix(p[0], q[0], f), 8 - 10 * f * (1 - f), mix(p[1], q[1], f), .95, FEST[(i + j) % 6], (.6 + .25 * Math.sin(now * 1.5 + j)) * e.e); } } for (let i = 0; i < 3; i++) rocket(e, i, 24, 7 * e.z); if (!still) for (let i = 0; i < 70; i++) { const f = (now * .1 * (1 + hash(i) * .5) + hash(i * 3)) % 1; spark(mx + (hash(i * 7) - .5) * 100 * e.r + Math.sin(now + i) * 2, 22 * (1 - f), mz + (hash(i * 5) - .5) * 80 * e.r, .55, FEST[i % 6], smooth(f * 6) * .95 * e.e, 1); } } },
  };
  const STAY = ['flood', 'war', 'police', 'blackout', 'meteor']; // bleiben auch vom Raum aus sichtbar
  function stopEvent() { if (!ev) return; try { ev.def.end && ev.def.end(ev); } catch (e) { } for (const m of ev.meshes) { G.remove(m); if (m.userData.bleibt) continue; m.geometry.dispose(); if (m.material !== K.lit) m.material.dispose(); if (m.dispose) m.dispose(); } ev = null; }
  // Ereignisse spielen dort, wo man hinschaut; weit draußen über der ganzen Stadt
  const spotOf = v => v.dist > 190 ? { mid: mid(), r: 1 } : { mid: [clamp(v.x, -85, 95), clamp(v.z, -90, 85)], r: clamp(v.dist / 170, .4, 1) };
  function events(dt, view) {
    const w = wantEv && DEF[wantEv.kind] ? wantEv : null, id = w && (w.id === undefined ? w.kind : w.id) + '|' + w.kind;
    if (ev && ev.id != id) { ev.k -= dt * 1.1; if (ev.k <= 0) stopEvent(); } else if (ev) ev.k = Math.min(1, ev.k + dt * .7);
    if (!ev && w && w.t < .985) { ev = { id, kind: w.kind, def: DEF[w.kind], meshes: [], age: w.t > .1 ? 20 : 0, k: 0, e: 0, l: 0, vis: 1, town: mid(), ...spotOf(view), map: view.map }; if (ev.def.start) ev.def.start(ev); }
    if (!ev) return; ev.age += dt; const q = spotOf(view), off = Math.hypot(q.mid[0] - ev.mid[0], q.mid[1] - ev.mid[1]) > 45 * ev.r || Math.abs(Math.log(q.r / ev.r)) > .45;
    if (off) { ev.vis -= dt * 2; if (ev.vis <= 0) { ev.vis = 0; Object.assign(ev, q); } } else ev.vis = Math.min(1, ev.vis + dt * 1.6);
    ev.z = clamp(view.dist / 130, 1, 2.4); ev.l = smooth(ev.k); ev.e = ev.l * (ev.def.fix ? 1 : smooth(ev.vis)) * (STAY.includes(ev.kind) ? 1 : view.a); for (const m of ev.meshes) m.visible = ev.e > .01; if (ev.e > .01) ev.def.frame(ev, dt, view);
  }

  // ================= jedes Bild =================
  const V = new T.Vector3(), D = new T.Vector3(), vw = { dist: 60, a: 1, map: null }; let sent = 0, fall = 0, drift = 0;
  function frame(t, dt, view) {
    if (!ready || errs > 5) return; try { run(dt, view || {}); } catch (e) { errs++; console.error('WorldFx', e); }
  }
  function run(dt, view) {
    dt = Math.min(dt || .016, .1); now += dt; const X = W().ctx(), map = X.map; if (!map || !map.children.length) return; if (!G.parent) map.add(G); if (!scanned && map.children.length > 1) { scanned = true; scan(map); }
    const open = clamp(view.open !== undefined ? view.open : (X.view || {}).open || 0), a = 1 - smooth(open * 1.15), kd = 1 - Math.exp(-dt * 1.6), f = ev || wantEv && DEF[wantEv.kind] ? DEF[(ev || wantEv).kind].weather : null, fk = ev ? smooth(ev.k) : 0;
    let q = want.time - cur.time; q -= Math.round(q); cur.time = (cur.time + q * (1 - Math.exp(-dt * 3)) + 1) % 1; q = want.season - cur.season; q -= Math.round(q / 4) * 4; cur.season = (cur.season + q * kd + 4) % 4;
    for (const k of F) { let v = want[k]; if (f && ev && f[k] !== undefined) v = mix(v, f[k], fk); if (!gfx.weather) v = 0; if (k == 'rain' && f && ev && snowAmt() > .6) v = Math.min(v, want.rain); cur[k] += (v - cur[k]) * kd; }
    // Blickpunkt auf dem Boden in Kartenkoordinaten
    const cam = X.cam; cam.getWorldDirection(D); V.copy(cam.position); const l = D.y < -.05 ? V.y / -D.y : 60, cx = V.x + D.x * l - map.position.x, cz = V.z + D.z * l - map.position.z; vw.dist = l; vw.x = cx; vw.z = cz; vw.a = a; vw.map = map;
    // Gewitter: weiches Aufleuchten, frühestens alle 6 Sekunden
    if (!still && cur.storm > .3 && flashT < 0 && (boltIn -= dt) <= 0) { boltIn = 6.5 + rnd(8); flashT = 0; const x = rnd(-90, 100), z = rnd(-100, 60); bolt = [[x, 62, z]]; for (let i = 1; i < 8; i++) bolt.push([x + rnd(-7, 7), 62 * (1 - i / 7), z + rnd(-5, 5)]); }
    if (flashT >= 0) { flashT += dt; flash = smooth(flashT / .16) * Math.exp(-Math.max(0, flashT - .16) * 3.2) * (.5 + .5 * a); if (flashT > 2) { flashT = -1; flash = 0; bolt = null; } }
    fx.n = 0; events(dt, vw); light();
    if (bolt && flash > .01) for (let i = 0; i < 7; i++) { const p = bolt[i], b = bolt[i + 1]; for (const [w, c, o] of [[2.6, '#8fa8ff', .5], [.7, '#ffffff', 1]]) { spark(p[0], p[1], p[2], w, c, flash * o, 0, (b[0] - p[0]) * 1.6, (b[1] - p[1]) * 1.6, (b[2] - p[2]) * 1.6); } }
    W().light && W().light(L); const n = L.night, bl = ev && ev.kind == 'blackout' ? 1 - smooth(ev.k) : 1, lit = clamp((n - .15) * 1.5 + cur.clouds * .15 + cur.rain * .1) * bl;
    if (typeof MA().season == 'function') { const o = { snow: snowAmt(), autumn: autumn(), spring: spring(), night: lit }, k = [o.snow, o.autumn, o.spring, o.night].map(v => v.toFixed(2)).join(); if (k != seasonSent) { seasonSent = k; MA().season(o); } }
    // Himmel
    const sk = sky.material.uniforms; sk.uN.value = clamp((n - .4) * 1.7) * (1 - cur.clouds * .75) * (1 - cur.fog * .8); sky.visible = sk.uN.value > .01; sk.uT.value = still ? 0 : now; if (sky.visible) X.renderer.getDrawingBufferSize(sk.uR.value);
    if (glow) { const u = glow.material.uniforms; u.uN.value = lit; u.uS.value = clamp(l / 90, .8, 1.5) * (1 + cur.fog * .5); glow.visible = lit > .1; }
    const B = X.roomBox, mk = B ? B.k * (1 - B.air) : 0; MU.uE.value.set(cam.position.x - map.position.x, cam.position.y, cam.position.z - map.position.z, mk); if (mk) MU.uM.value.set(B.x - B.w - B.h * .85, B.z - B.d - B.h * .85, B.x + B.w, B.z + B.d);
    // Niederschlag
    const u = drops.material.uniforms; fall = (fall + dt * .55) % 1000; drift = (drift + dt * cur.wind * .3) % 1000; u.uF.value.set(fall, drift, 0); u.uC.value.set(cx, 0, cz); u.uL.value = l * 1.02; u.uW.value = cur.wind; u.uT.value = now % 1000;
    const far = clamp(130 / l, .3, 1), leaf = still || !gfx.particles ? 0 : (autumn() * (.28 + cur.wind * .45) + spring() * .13 * (1 - cur.rain)) * far; u.uA.value.set(cur.rain * (still ? .35 : .9), cur.snow * (still ? .3 : 1), leaf * (1 - cur.snow), gfx.particles && cur.season > .4 && cur.season < 1.8 && !cur.rain ? clamp((n - .5) * 1.2) * .6 : 0); u.uK.value.x = Math.abs(cur.season - 2) < 1.1 ? 1 : 0; u.uB.value = 1 - .35 * n; drops.visible = u.uA.value.x + u.uA.value.y + u.uA.value.z + u.uA.value.w > .01;
    // Schleier
    const v = veil.material.uniforms; v.uD.value = (v.uD.value + dt * (.002 + cur.wind * .012)) % 1000; v.uT.value = now % 1000; v.uF.value = cur.fog; v.uC.value = clamp(cur.clouds * 1.1 - .1) * (1 - n * .7); v.uK.value.setRGB(.9, .94, .98).multiplyScalar(1 - n * .55); veil.visible = v.uF.value + v.uC.value > .02;
    fx.m.visible = fx.n > 0; if (fx.n) { fx.g.instanceCount = fx.n; for (const k of ['p', 'v', 'c']) { fx[k].updateRange.count = fx.n * 4; fx[k].needsUpdate = true; } }
  }
  function init() {
    if (ready) return true; if (!W().hook || !W().ctx || !W().ctx()) return false; // Welt ohne Haken: dann eben ohne Wetter
    G = new T.Group(); G.name = 'worldfx'; build(); ready = true; if (!hooked) { hooked = true; W().hook({ frame }); } return true;
  }
  function set(o = {}) {
    if (!ready) init(); if (isFinite(o.time)) want.time = ((+o.time % 1) + 1) % 1; if (isFinite(o.season)) want.season = ((+o.season % 4) + 4) % 4; if (o.weather) for (const k of F) if (isFinite(o.weather[k])) want[k] = clamp(+o.weather[k]);
    if (o.event !== undefined) wantEv = o.event && o.event.kind ? { id: o.event.id, kind: o.event.kind, t: clamp(+o.event.t || 0) } : null; if (!set.once) { set.once = 1; Object.assign(cur, want); }
  }
  function setGfx(o = {}) { for (const k of ['weather', 'particles']) if (o[k] !== undefined) gfx[k] = !!o[k]; if (!gfx.weather) for (const k of F) cur[k] = 0; }
  return { init, set, setGfx, KINDS: Object.keys(DEF), stats: null, _: { cur, want, get ev() { return ev; }, get L() { return L; }, get fx() { return fx; }, snap() { Object.assign(cur, want); }, frame } };
})();
window.WorldFx = WorldFx;
