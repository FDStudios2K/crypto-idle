/* Ultra: Baukasten für alles, was draußen steht. Form baut glatte Körper mit runden Kanten und Oberflächen (Holz, Stein, Metall, Stoff, Glas),
   U.D('name', { farbe }) ist ein Platzhalter, der sich wie jedes andere Teil in eine Gruppe hängen lässt. U.sammle holt die Platzhalter heraus,
   U.baue zeichnet alle gleichen Dinge der Karte in einem Durchgang. Gezeichnet wird in js/ultra/aussen.js. */
(() => {
  if (!window.Ultra) return; const T = THREE, U = Ultra, PI = Math.PI, ECHT = U.O.stil == 'echt', V = (x, y, z) => new T.Vector3(x, y, z);
  // Stoff: [Bild im Stapel von stadt.js oder -1, Wiederholungen je Meter, Rauheit, Metall, Leuchten bei Nacht]
  const ST = { lack: [-1, 1, .38, .05, 0], matt: [-1, 1, .85, 0, 0], metall: [-1, 1, .42, .75, 0], chrom: [-1, 1, .16, .95, 0], glas: [30, 1, .07, 0, 0], licht: [-1, 1, .4, 0, 1], fenster: [30, 1, .1, 0, 1], holz: [18, .55, .8, 0, 0], bretter: [19, .42, .8, 0, 0], stein: [12, .4, .9, 0, 0], mauer: [20, .42, .92, 0, 0], putz: [9, .3, .9, 0, 0], ziegel: [8, .5, .9, 0, 0],
    dach: [10, .36, .85, 0, 0], schiefer: [11, .4, .8, 0, 0], beton: [12, .22, .9, 0, 0], blech: [13, .4, .5, .25, 0], kies: [14, .3, .95, 0, 0], fels: [5, .12, .95, 0, 0], erde: [3, .3, .95, 0, 0], stroh: [31, 1, .95, 0, 0], tuch: [32, 1, .9, 0, 0], schnee: [33, 1, .9, 0, 0], gummi: [-1, 1, .9, 0, 0], netz: [34, 1, .8, 0, 0], wasser: [35, 1, .08, 0, 0], fall: [36, 1, .2, 0, 0], led: [37, 1, .5, 0, 0], gras: [0, .2, .95, 0, 0] };
  const X1 = V(1, 0, 0), M0 = new T.Matrix4(), Q0 = new T.Quaternion(), E0 = new T.Euler();
  class Form {
    constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.d = []; this.i = []; this.lage = new T.Matrix4(); }
    get nr() { return this.p.length / 3; }
    // Teile in verschobener Lage bauen: f.in({ x, y, z, ry, rx, rz, s }, () => ...)
    in(o, fn) { const alt = this.lage; this.lage = alt.clone().multiply(this.mat(o)); fn(this); this.lage = alt; return this; }
    mat(o) { return new T.Matrix4().compose(V(o.x || 0, o.y || 0, o.z || 0), new T.Quaternion().setFromEuler(E0.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), Array.isArray(o.s) ? V(...o.s) : V(o.s || 1, o.s || 1, o.s || 1)); }
    // Rohes Netz übernehmen. farbe: '#rrggbb', '*' (jedes Exemplar eigene Farbe) oder '*#rrggbb' (eigene Farbe mal diese)
    roh(P, N, Uv, I, stoff, farbe, o = {}) {
      const [la, sk, ra, me, li] = ST[stoff], z = 1.01 + (this.nr * .618034 % 1) * .98, fest = this.tint && farbe[0] == '*', tint = farbe[0] == '*' && !fest, c = new T.Color(farbe[0] == '*' ? farbe.slice(1) || '#ffffff' : farbe), m = this.lage.clone().multiply(this.mat(o)), nm = new T.Matrix3().getNormalMatrix(m), b = this.nr, v = V(), sp = m.determinant() < 0; if (fest) c.multiply(new T.Color(this.tint));
      for (let i = 0; i < P.length; i += 3) { v.set(P[i], P[i + 1], P[i + 2]).applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.set(N[i], N[i + 1], N[i + 2]).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); const k = o.farbe ? o.farbe(P[i], P[i + 1], P[i + 2], c) : c; this.c.push(k.r, k.g, k.b); this.d.push(la + (tint || k === U.TINT ? 100 : 0), o.rau ?? ra, o.metall ?? me, o.licht ?? (stoff == 'fenster' ? z : li)); }
      for (let i = 0; i < Uv.length; i += 2) this.u.push(Uv[i] * sk * (o.kachel || 1), Uv[i + 1] * sk * (o.kachel || 1)); for (let i = 0; i < I.length; i += 3) sp ? this.i.push(b + I[i], b + I[i + 2], b + I[i + 1]) : this.i.push(b + I[i], b + I[i + 1], b + I[i + 2]); return this;
    }
    geo(g, ku, kv, stoff, farbe, o) { const a = g.attributes, uv = Array.from(a.uv.array); for (let i = 0; i < uv.length; i += 2) { uv[i] *= ku; uv[i + 1] *= kv; } const I = g.index ? Array.from(g.index.array) : Array.from({ length: a.position.count }, (_, i) => i); return this.roh(Array.from(a.position.array), Array.from(a.normal.array), uv, I, stoff, farbe, o); }
    // Quader mit runden Kanten, y = Unterkante. r = Kantenradius
    kasten(w, h, d, stoff, farbe, x = 0, y = 0, z = 0, o = {}) {
      const H = [w / 2, h / 2, d / 2], r = Math.min(o.r ?? .02, Math.min(w, h, d) * .3), P = [], N = [], Uv = [], I = [], id = (e, a) => e * 3 + a, lang = a => { const [p, q] = [0, 1, 2].filter(i => i != a); return o.hoch && a != 1 ? [1, p == 1 ? q : p] : H[p] >= H[q] ? [p, q] : [q, p]; };
      const S = [0, 1, 2, 3, 4, 5, 6, 7].map(e => [e & 1 ? 1 : -1, e & 2 ? 1 : -1, e & 4 ? 1 : -1]); S.forEach(s => { for (let a = 0; a < 3; a++) { const v = [0, 1, 2].map(k => s[k] * (H[k] - (k == a ? 0 : r))), n = [0, 0, 0], [p, q] = lang(a); n[a] = s[a]; P.push(...v); N.push(...n); Uv.push(v[p] + x + a * .37, v[q] + y + z); } });
      const tri = (a, b, c) => { const A = V(...P.slice(a * 3, a * 3 + 3)), B = V(...P.slice(b * 3, b * 3 + 3)), C = V(...P.slice(c * 3, c * 3 + 3)), n = B.sub(A).cross(C.sub(A)), m = V(N[a * 3] + N[b * 3] + N[c * 3], N[a * 3 + 1] + N[b * 3 + 1] + N[c * 3 + 1], N[a * 3 + 2] + N[b * 3 + 2] + N[c * 3 + 2]); n.dot(m) < 0 ? I.push(a, c, b) : I.push(a, b, c); };
      for (let a = 0; a < 3; a++) { const p = 1 << (a + 1) % 3, q = 1 << (a + 2) % 3; for (const e of [0, 1 << a]) { tri(id(e, a), id(e | p, a), id(e | p | q, a)); tri(id(e, a), id(e | p | q, a), id(e | q, a)); } const b = (a + 1) % 3, c = (a + 2) % 3; for (const e of [0, p, q, p | q]) { const f = e | 1 << a; tri(id(e, b), id(f, b), id(f, c)); tri(id(e, b), id(f, c), id(e, c)); } } for (let e = 0; e < 8; e++) tri(id(e, 0), id(e, 1), id(e, 2));
      return this.roh(P, N, Uv, I, stoff, farbe, { ...o, x, y: y + h / 2, z });
    }
    // r1 oben, r2 unten, y = Unterkante
    zyl(r1, r2, h, stoff, farbe, x = 0, y = 0, z = 0, o = {}) { const n = o.n || (Math.max(r1, r2) > .3 ? 28 : Math.max(r1, r2) > .08 ? 14 : 8), g = new T.CylinderGeometry(r1, r2, h, n, 1, !!o.offen, 0, o.bogen || 2 * PI); return this.geo(g, o.quer ? h : 2 * PI * Math.max(r1, r2), o.quer ? 1 : h, stoff, farbe, { ...o, x, y: y + h / 2, z }); }
    kugel(r, stoff, farbe, x = 0, y = 0, z = 0, o = {}) { return this.geo(new T.SphereGeometry(r, o.n || 20, o.m || 14, 0, 2 * PI, 0, o.halb ? PI / 2 : PI), 6 * r, 3 * r, stoff, farbe, { ...o, x, y, z }); }
    // Drehkörper aus [[Radius, Höhe], ...]
    dreh(L, stoff, farbe, x = 0, y = 0, z = 0, o = {}) { const g = new T.LatheGeometry(L.map(p => new T.Vector2(...p)), o.n || 28); let l = 0; for (let i = 1; i < L.length; i++) l += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); return this.geo(g, 2 * PI * Math.max(...L.map(p => p[0])), l, stoff, farbe, { ...o, x, y, z }); }
    ring(R, r, stoff, farbe, x = 0, y = 0, z = 0, o = {}) { return this.geo(new T.TorusGeometry(R, r, o.m || 8, o.n || 28, o.bogen || 2 * PI), 2 * PI * R, 2 * PI * r, stoff, farbe, { ...o, x, y, z }); }
    // Rohr oder Seil durch Punkte
    rohr(L, r, stoff, farbe, o = {}) { const c = o.eckig ? new T.CurvePath() : new T.CatmullRomCurve3(L.map(p => V(...p))); if (o.eckig) for (let i = 1; i < L.length; i++) c.add(new T.LineCurve3(V(...L[i - 1]), V(...L[i]))); const s = o.s || (o.eckig ? (L.length - 1) * 2 : L.length * 5); return this.geo(new T.TubeGeometry(c, s, r, o.n || 7), c.getLength(), 2 * PI * r, stoff, farbe, { ...o, s: 1 }); }
    // gerade Stange von a nach b, rund oder eckig (o.b = Breite)
    stab(a, b, r, stoff, farbe, o = {}) { const A = V(...a), B = V(...b), L = A.distanceTo(B), m = new T.Matrix4().compose(A, Q0.setFromUnitVectors(V(0, 1, 0), B.clone().sub(A).normalize()), V(1, 1, 1)), alt = this.lage; this.lage = alt.clone().multiply(m); o.b ? this.kasten(o.b, L, r, stoff, farbe, 0, 0, 0, { hoch: 1, ...o }) : this.zyl(o.spitz ?? r, r, L, stoff, farbe, 0, 0, 0, { n: 8, ...o }); this.lage = alt; return this; }
    // Umriss [[x, y], ...] in z-Richtung ausziehen, mittig
    platte(L, tief, stoff, farbe, x = 0, y = 0, z = 0, o = {}) { const s = new T.Shape(L.map(p => new T.Vector2(...p))); (o.loch || []).forEach(q => s.holes.push(new T.Path(q.map(p => new T.Vector2(...p))))); const r = Math.min(o.r ?? .015, tief * .3), g = new T.ExtrudeGeometry(s, { depth: tief - 2 * r, bevelEnabled: r > 0, bevelSize: r, bevelOffset: -r, bevelThickness: r, bevelSegments: 1, curveSegments: 12 }); g.translate(0, 0, -tief / 2 + r); return this.geo(g, 1, 1, stoff, farbe, { ...o, x, y, z }); }
    // Fläche aus f(u, v) -> [x, y, z], glatt
    netz(f, nu, nv, stoff, farbe, o = {}) { const P = [], N = [], Uv = [], I = [], a = V(), b = V(), e = 1e-3, at = (u, v) => V(...f(u, v)); let lu = 0, lv = 0; for (let i = 0; i < nu; i++) lu += at(i / nu, .5).distanceTo(at((i + 1) / nu, .5)); for (let j = 0; j < nv; j++) lv += at(.5, j / nv).distanceTo(at(.5, (j + 1) / nv));
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = at(u, v); a.copy(at(Math.min(1, u + e), v)).sub(at(Math.max(0, u - e), v)); b.copy(at(u, Math.min(1, v + e))).sub(at(u, Math.max(0, v - e))); let n = a.clone().cross(b); if (n.lengthSq() < 1e-14) { const w = Math.min(.98, Math.max(.02, v)); a.copy(at(Math.min(1, u + e), w)).sub(at(Math.max(0, u - e), w)); b.copy(at(u, w + e)).sub(at(u, w - e)); n = a.clone().cross(b); } n.normalize(); P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); Uv.push(u * lu, v * lv); if (i < nu && j < nv) { const q = j * (nu + 1) + i; I.push(q, q + 1, q + nu + 2, q, q + nu + 2, q + nu + 1); } }
      return this.roh(P, N, Uv, I, stoff, farbe, o); }
    // Körper aus Querschnitten: L = [[x, y], ...] geschlossen, Z = [{ z, sx, sy, y }], glatt über die Länge
    rumpf(L, Z, stoff, farbe, o = {}) { const P = [], N = [], Uv = [], I = [], n = L.length, W = L.map((p, i) => { const a = L[(i + n - 1) % n], b = L[(i + 1) % n]; return [b[1] - a[1], a[0] - b[0]]; }); let um = 0; const U0 = [0]; for (let i = 0; i < n; i++) { const b = L[(i + 1) % n]; um += Math.hypot(b[0] - L[i][0], b[1] - L[i][1]); U0.push(um); }
      Z.forEach((s, k) => { const v = Z[Math.max(0, k - 1)], w = Z[Math.min(Z.length - 1, k + 1)], dz = w.z - v.z || 1; for (let i = 0; i <= n; i++) { const p = L[i % n], q = W[i % n], x = p[0] * (s.sx ?? 1) + (s.x || 0), y = p[1] * (s.sy ?? 1) + (s.y || 0), xs = (p[0] * ((w.sx ?? 1) - (v.sx ?? 1)) + (w.x || 0) - (v.x || 0)) / dz, ys = (p[1] * ((w.sy ?? 1) - (v.sy ?? 1)) + (w.y || 0) - (v.y || 0)) / dz, m = V(q[0], q[1], 0).normalize(); m.z = -(m.x * xs + m.y * ys); m.normalize(); P.push(x, y, s.z); N.push(m.x, m.y, m.z); Uv.push(s.z, U0[i]); if (k && i < n) { const e = (n + 1) * k + i, f = e - n - 1; I.push(f, f + 1, e + 1, f, e + 1, e); } } });
      if (!o.offen) [0, Z.length - 1].forEach(k => { const b = P.length / 3, s = Z[k], sg = k ? 1 : -1, F = T.ShapeUtils.triangulateShape(L.map(p => new T.Vector2(...p)), []); L.forEach(p => { P.push(p[0] * (s.sx ?? 1) + (s.x || 0), p[1] * (s.sy ?? 1) + (s.y || 0), s.z); N.push(0, 0, sg); Uv.push(p[0], p[1]); }); F.forEach(t => k ? I.push(b + t[0], b + t[1], b + t[2]) : I.push(b + t[0], b + t[2], b + t[1])); });
      return this.roh(P, N, Uv, I, stoff, farbe, o); }
    // Satteldach: w (First entlang x) mal d, Höhe h, Überstand a, Dicke e, y = Traufe
    satteldach(w, d, h, stoff, farbe, x, y, z, o = {}) { const a = o.a ?? .3, e = o.e ?? .12, L = Math.hypot(h, d / 2), k = Math.atan2(h, d / 2), l = L + a; this.in({ x, y, z, ry: o.ry || 0 }, () => { for (const s of [1, -1]) this.in({ ry: s < 0 ? PI : 0 }, () => this.in({ y: h, rx: k }, () => { this.kasten(w + 2 * a, e, l, stoff, farbe, 0, 0, l / 2, { r: .02, ...o.dach }); })); this.kasten(w + 2 * a + .02, .1, .2, stoff, farbe, 0, h + e * .75, 0, { r: .05 }); }); return this; }
    // Giebelwand als Dreieck unter dem Dach
    giebel(d, h, t, stoff, farbe, x, y, z, o = {}) { return this.platte([[-d / 2, 0], [d / 2, 0], [0, h]], t, stoff, farbe, x, y, z, { r: 0, ...o }); }
    fertig() { const g = new T.BufferGeometry(), f = (a, n) => new T.Float32BufferAttribute(a, n); g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('uv', f(this.u, 2)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('aD', f(this.d, 4)); g.setIndex(this.i); return g; }
  }
  U.TINT = new T.Color(1, 1, 1); U.Form = Form; const ART = U.ART = {}, GLB = U.ARTGLB = {}; // name -> f => ...

  // ---------- Material ----------
  let zt = { value: 0 }, SE = null, mat = null; const glbM = new Map();
  const VK = 'attribute vec4 aD,iT;varying vec4 vD4,vT4;varying vec2 vQ;varying vec3 vW5,vN5;\n', WEG = `#include <project_vertex>
    { vec4 w=vec4(transformed,1.);vec3 n=objectNormal;
      #ifdef USE_INSTANCING
      w=instanceMatrix*w;n=mat3(instanceMatrix)*n;
      #endif
      vW5=(modelMatrix*w).xyz;vN5=normalize(mat3(modelMatrix)*n); }`;
  const RAUSCH = 'float hh(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.54);}float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}\n';
  const stoff = U.dingstoff = () => mat || (mat = U.dingstoffNeu());
  U.dingstoffNeu = weiss => {
    const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); mat.shadowSide = T.DoubleSide; mat.customProgramCacheKey = () => 'ding' + (weiss || 0);
    mat.onBeforeCompile = s => { Object.assign(s.uniforms, SE, U.un, { uT: zt });
      s.vertexShader = VK + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvD4=aD;vQ=uv;vT4=vec4(1.,1.,1.,' + (+(weiss || 0)).toFixed(1) + ');\n#ifdef USE_INSTANCING\nvT4=iT;\n#endif\nif(aD.w>1.005){float z=aD.w;\n#ifdef USE_INSTANCING\nz+=dot(floor(instanceMatrix[3].xz),vec2(.37,.73));\n#endif\nz=fract(z);vD4.w=step(.42,z)*(.3+.5*z);}\n').replace('#include <project_vertex>', WEG);
      let f = s.fragmentShader; f = 'uniform mediump sampler2DArray uC,uN;uniform float uDa,uSnow,uNight,uT;varying vec4 vD4,vT4;varying vec2 vQ;varying vec3 vW5,vN5;float oR,oM,oB=0.,oL=0.,oE=0.;\n' + RAUSCH + U.LICHTKEGEL + `
        vec3 umf(vec2 xy,vec2 a,vec2 b,vec3 N,vec3 P){vec3 px=dFdx(P),py=dFdy(P),q1=cross(py,N),q0=cross(N,px);vec3 t=q1*a.x+q0*b.x,u=q1*a.y+q0*b.y;float d=max(dot(t,t),dot(u,u));if(d<1e-20)return N;float k=inversesqrt(d);return normalize(N+t*k*xy.x+u*k*xy.y);}\n` + f;
      f = f.replace('#include <color_fragment>', `float kl=vD4.x,ti=step(50.,kl);kl-=100.*ti;vec3 k=vColor*mix(vec3(1.),vT4.rgb,ti);oR=vD4.y;oM=vD4.z;oL=vD4.w;vec2 qa=dFdx(vQ),qb=dFdy(vQ),oN=vec2(0.);float up=normalize(vN5).y,g0=dot(k,vec3(.3,.59,.11));
        ${ECHT ? 'k=mix(vec3(g0),k,.84);' : 'k=mix(vec3(g0),k,1.25);k*=1.06;'}
        if(kl>=0.&&kl<29.&&uDa>.5){vec3 t=textureGrad(uC,vec3(vQ,kl),qa,qb).rgb,m=textureLod(uC,vec3(.5,.5,kl),12.).rgb;float l=dot(t,vec3(.3,.59,.11))/max(.03,dot(m,vec3(.3,.59,.11)));k*=mix(vec3(l),t/max(m,vec3(.03)),.35);vec3 n=textureGrad(uN,vec3(vQ,kl),qa,qb).rgb;oN=n.xy*2.-1.;oR=mix(oR,n.z,.6);k*=.88+.22*nn(vW5.xz*.7+vW5.y*.9);}
        else if(kl>29.5&&kl<30.5){oB=.18+.1*nn(vW5.xz*.4+vW5.y*.5);}
        else if(kl>30.5&&kl<31.5){float s=nn(vQ*vec2(5.,70.)),r=nn(vQ*vec2(9.,130.)+7.);k*=.62+.5*s+.28*r;oN=vec2(0.,(s-.5)*1.6);}
        else if(kl>31.5&&kl<32.5){vec2 w=sin(vQ*420.);float fw=1.-smoothstep(.002,.008,fwidth(vQ.x)+fwidth(vQ.y));k*=1.+.07*w.x*w.y*fw;k*=.93+.12*nn(vQ*3.);}
        else if(kl>32.5&&kl<33.5){k*=.94+.08*nn(vQ*4.);oN=vec2(nn(vQ*7.),nn(vQ*7.+9.))-.5;}
        else if(kl>33.5&&kl<34.5){vec2 w=abs(fract(vQ*8.)-.5);float fw=fwidth(vQ.x)+fwidth(vQ.y);if(fw<.06&&max(w.x,w.y)<.42)discard;if(fw>=.06){if(hh(floor(gl_FragCoord.xy))>.2)discard;k*=.6;}}
        else if(kl>36.5)oE=1.;
        else if(kl>35.5){float s=nn(vec2(vQ.x*7.,vQ.y*1.1+uT*2.6)),r=nn(vec2(vQ.x*24.,vQ.y*2.6+uT*4.4));k=mix(k,vec3(.9,.95,.98),smoothstep(.3,.95,s*.55+r*.6));oB=.1;}
        else if(kl>34.5){vec2 p=vW5.xz*2.6;oN=vec2(nn(p+uT*.5)-nn(p+vec2(.2,0.)+uT*.5),nn(p+uT*.5)-nn(p+vec2(0.,.2)+uT*.5))*1.4;oB=.12;}
        else k*=.95+.08*nn(vW5.xz*1.3+vW5.y);
        float sn=vT4.a<-.5?0.:max(vT4.a,uSnow);if(sn>.01&&kl<33.5&&(kl<29.||kl>30.5)){float r=nn(vW5.xz*1.1)*.7+nn(vW5.xz*4.)*.3,w=smoothstep(r*.6,r*.6+.25,sn)*smoothstep(.45,.72,up);k=mix(k,vec3(.82,.865,.93)*(.95+.07*nn(vW5.xz*1.7)),w);oR=mix(oR,.85,w);oM*=1.-w;oB*=1.-w;oN*=1.-w;}
        diffuseColor.rgb=k;`)
        .replace('#include <lights_physical_fragment>', `if(dot(oN,oN)>0.)normal=umf(oN*vec2(1.,-1.),qa,qb,normal,-vViewPosition);roughnessFactor=clamp(oR,.05,1.);metalnessFactor=oM;
        #if NUM_HEMI_LIGHTS > 0
        if(oB>0.)totalEmissiveRadiance+=pow(hemisphereLights[0].skyColor/3.14159*vec3(.78,.9,1.05),vec3(1./2.2))*oB;
        #endif
        #include <lights_physical_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*kegel(vW5,normalize(vN5))*3.2+diffuseColor.rgb*oE*1.3+mix(vec3(1.,.56,.2),vec3(1.,.72,.38),oL)*oL*uNight*1.7;`); s.fragmentShader = f; };
    return mat;
  };
  // Echte Modelle (GLB) bekommen Schnee und Laternenlicht dazu
  const glbStoff = m => { if (glbM.has(m)) return glbM.get(m); const f0 = m.onBeforeCompile; m.customProgramCacheKey = () => 'dingglb' + (m.map ? 1 : 0) + (m.normalMap ? 1 : 0) + (m.vertexColors ? 1 : 0); m.onBeforeCompile = (s, r) => { f0 && f0.call(m, s, r); Object.assign(s.uniforms, SE, U.un);
      s.vertexShader = 'attribute vec4 iT;varying vec4 vT4;varying vec3 vW5,vN5;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvT4=iT;').replace('#include <project_vertex>', WEG);
      s.fragmentShader = 'uniform float uSnow;varying vec4 vT4;varying vec3 vW5,vN5;\n' + RAUSCH + U.LICHTKEGEL + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=vT4.rgb*.82;float sw=0.;{float sn=max(vT4.a,uSnow);if(sn>.01){float r=nn(vW5.xz*1.1)*.7+nn(vW5.xz*4.)*.3;sw=smoothstep(r*.6,r*.6+.25,sn)*smoothstep(.45,.72,normalize(vN5).y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.64,.72,.84),sw);}}').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*kegel(vW5,normalize(vN5))*3.2;'); }; m.needsUpdate = true; glbM.set(m, m); return m; };

  // ---------- Platzhalter einsammeln und zeichnen ----------
  const L = new Map(), orte = {}, wo = {}, stand = {}; U.finde = t => Object.keys(wo).filter(n => n.includes(t)).map(n => [n, ...wo[n].slice(0, 6).map(([m]) => [m.elements[12] | 0, m.elements[14] | 0].join(':'))].join(' ')); // U.finde('haus') nennt die Stellen auf der Karte
  let gebaut = false;
  U.D = (name, o = {}, x = 0, y = 0, z = 0, ry = 0, s = 1) => { const g = new T.Group(); g.userData.ding = { name, ...o }; g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(s); return g; };
  U.setze = (name, m, o = {}) => { if (!L.has(name)) L.set(name, []); L.get(name).push([m.clone(), o]); };
  U.sammle = (g, ort) => { const F = []; g.traverse(q => q.userData.ding && F.push(q)); if (!F.length) return; g.updateMatrixWorld(true); for (const q of F) { const { name, ...o } = q.userData.ding; U.setze(name, q.matrixWorld, ort ? { ...o, ort } : o); q.userData.ding = null; q.parent && q !== g && q.parent.remove(q); } };
  const geos = {}, geo = n => { if (!geos[n]) { const f = new Form(); ART[n](f); geos[n] = f.fertig(); } return geos[n]; }; U.dinggeo = geo;
  const tint = L => { const a = new Float32Array(L.length * 4), c = new T.Color(); L.forEach(([, o], i) => { c.set(o.farbe || '#ffffff'); a.set([c.r, c.g, c.b, o.sn || 0], i * 4); }); return new T.InstancedBufferAttribute(a, 4); };
  const inst = (g, m, L, root, vor) => { const q = new T.BufferGeometry(); for (const a in g.attributes) q.setAttribute(a, g.attributes[a]); q.setIndex(g.index); q.setAttribute('iT', tint(L)); const o = new T.InstancedMesh(q, m, L.length), M = new T.Matrix4(); L.forEach(([w, p], i) => { M.copy(w); if (vor) M.multiply(vor); if (p.ort) { (orte[p.ort.key] = orte[p.ort.key] || []).push([o, i, vor ? M.clone() : w, p.ort]); M.scale(V(1e-4, 1e-4, 1e-4)); } o.setMatrixAt(i, M); }); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; root.add(o); return o; };
  U.baue = (root, u) => { if (!SE) { SE = u.SE; zt = u.U; } U.SE = SE; U.zeit = zt;
    for (const [n, l] of L) { wo[n] = l; if (ART[n]) inst(geo(n), stoff(), l, root); else if (GLB[n]) { const [datei, vor, knoten] = GLB[n]; U.warte.push(U.holGlb(datei).then(q => { const sz = q.scene; sz.updateMatrixWorld(true); sz.traverse(k => { if (!k.isMesh) return; if (knoten && k.name != knoten && k.parent.name != knoten) return; inst(k.geometry, glbStoff(k.material), l, root, (vor || new T.Matrix4()).clone().multiply(k.matrixWorld)); }); for (const k of new Set(l.map(([, p]) => p.ort && p.ort.key))) if (k in stand) U.deckung(k, stand[k]); U.neu = true; }).catch(e => console.error('Ultra-Ding', n, e))); } else console.error('Ultra: Ding fehlt', n); }
    L.clear(); const alt = U.deckung, M = new T.Matrix4(), O = new T.Matrix4(); U.deckung = (k, s) => { alt && alt(k, s); stand[k] = s; s = Math.max(1e-4, s); for (const [o, i, w, p] of orte[k] || []) { M.makeTranslation(p.x, p.y, p.z).multiply(O.makeScale(s, s, s)).multiply(w); o.setMatrixAt(i, M); o.instanceMatrix.needsUpdate = true; } U.neu = true; }; };
  const lade = {}; let GL = null; U.holGlb = n => lade[n] || (GL || (GL = new U.L.GLTFLoader(), GL.setMeshoptDecoder(U.L.MeshoptDecoder)), lade[n] = GL.loadAsync(U.DIR + n + '.glb'));
  // Eigenes Netz mit eigenem Stoff, der sich ausblenden lässt: fn(f) zeichnet, weiss = verschneit
  U.eigen = (u, fn, weiss) => { if (!SE) { SE = u.SE; zt = u.U; } const f = new Form(), h = fn(f), g = new T.Group(), m = new T.Mesh(f.fertig(), U.dingstoffNeu(weiss)); m.castShadow = m.receiveShadow = true; g.add(m); g.userData.mats = [m.material]; return { group: g, h }; };
  // Bewegte Dinge: ein Netz mit n Exemplaren (wie live() im Spiel) oder ein einzelnes
  U.reihe = (root, name, n, u, farbe) => { if (!SE) { SE = u.SE; zt = u.U; } const o = inst(geo(name), stoff(), Array.from({ length: n }, (_, i) => [new T.Matrix4(), { farbe: farbe && farbe(i) }]), root); o.userData.dyn = true; return o; };
  U.einzel = (root, name, u, farbe) => { const g = new T.Group(); U.reihe(g, name, 1, u, () => farbe); root.add(g); return g; };
})();
