/* Bühne der Slots, alle 5 Walzen mal 3 Reihen: „Goldader“ mit echten Walzen und „Bullrun“ mit nachrutschenden Symbolen, dazu Buch der Krypta, Falkenauge und Mondfahrt mit Walzen (deren Aussehen und Besonderheiten: casino-slots-neu.js). Die Runde ist schon ausgerechnet (mod-casino.js), hier wird sie nur gezeigt.
   Symbole sind Reliefs: Bild plus Höhenkarte, mit Dicke, Glanz und Schatten je nach Drehung. Gemeinsame Bühne: casino3d.js, Knöpfe und Anzeigen: ui-casino.js (hud)
   const g = await CasinoSlots.start(host, { id, low, hud, sfx, buzz }) oder null; await g.zeig(runde, { turbo }); g.schnell(); g.stop() */
const CasinoSlots = (() => {
  const K = window.Casino3D, C = window.Casino; if (!K || !C) return null;
  const { T, PI, rnd, clamp, mix, pick, rgb, vec, EASE, HELL, NOISE, RAUM, ADD, sm, stoff, geo, rahmen, bogen, text, TXM, flach } = K;
  // Farben für Splitter und Schein je Symbol
  // Aussehen je Slot: farb je Symbol; walzen echte Walzen statt Nachrutschen; sc Freispielsymbol, selten = Symbole, die nie nur zur Zierde über dem Feld liegen; w, fw Gewichte der vorbeilaufenden Symbole; bg, licht Hintergrund;
  // rand, kante Metall, lack mit Leuchten; feld, linie Walzenfeld; birnen oder neon [normal, Freispiele]; neu(ctx) = Zusätze eines Slots, siehe casino-slots-neu.js
  const ART = {
    gold: { farb: ['#ffd23f', '#ff5a3c', '#ffc83a', '#ffb45a', '#ffae3a', '#4ff0c8', '#ffb347', '#ffd76a', '#ff4a5c', '#3fe07a', '#4a90ff', '#b06bff'], walzen: 1, sc: 1, selten: [1, 2], w: () => C.G.w[1], fw: () => C.G.fw, joker: '#ffb03a', bg: '#ff9a2e', licht: [.52, .44, .46], rand: '#f0a92a', kante: '#ffc548', lack: ['#4a1f4f', '#1c0a1e'], feld: '#54325c', linie: '#ffb84a', birnen: ['#ffcf7a', '#ffb84a'], start: [[9, 2, 0], [8, 7, 3], [11, 1, 4], [6, 2, 5], [10, 0, 7]], swert: [[0, 5, 0], [0, 0, 0], [0, 0, 0], [0, 10, 0], [0, 0, 0]] },
    bull: { farb: ['#ff4fd0', '#ff5a4a', '#ffc83a', '#b46bff', '#8fe08a', '#ff9a3c', '#5aa8ff', '#4fe07a', '#b06bff', '#ff5a4a', '#5fd8ff', '#ff8a3c'], walzen: 0, sc: 0, selten: [0], w: () => C.B.w, fw: () => C.B.fw, joker: '#ff4fd0', bg: '#ff3fb0', licht: [.5, .42, .62], rand: '#f0a92a', kante: '#ffc548', lack: ['#1f1a4a', '#120c2c'], feld: '#3a2a6a', linie: '#ff5fd0', neon: ['#ff58cf', '#4ff0c8'], start: [[1, 8, 5], [6, 0, 3], [9, 2, 10], [7, 4, 6], [11, 1, 8]], swert: [[0, 0, 0], [0, 0, 0], [0, 0, 5], [0, 0, 0], [100, 0, 0]] },
  };
  const LFARB = ['#ffd23f', '#ff6b9a', '#5fd8ff', '#7ee07a', '#c58bff', '#ff9a4a', '#4ff0c8', '#ff5a5a'];

  // ---------- Symbol als Relief ----------
  const SV = `attribute float aL;uniform float uZ,uBl,uTh,uRel;uniform vec2 uG;uniform sampler2D uH;varying vec2 vQ;varying float vL;varying vec3 vP;varying mat3 vM;
    vec2 cell(vec2 q){q=clamp(q,.004,.996);return vec2((mod(uZ,uG.x)+q.x)/uG.x,1.-(floor(uZ/uG.x)+1.-q.y)/uG.y);}
    void main(){vec3 p=position;p.y*=1.+2.*uBl;vQ=vec2(uv.x,(uv.y-.5)*(1.+2.*uBl)+.5);vL=aL;p.z=aL>.99?texture2D(uH,cell(vQ)).r*uRel:(aL-1.)*uTh;vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vM=mat3(modelMatrix);gl_Position=projectionMatrix*viewMatrix*w;}`;
  const SF = HELL + RAUM + `varying vec2 vQ;varying float vL;varying vec3 vP;varying mat3 vM;uniform sampler2D uA,uH;uniform vec3 uCam,uC;uniform vec2 uG;uniform float uZ,uBl,uRel,uSw,uHell,uGrau,uO,uKl,uTrom;
    vec2 cell(vec2 q){return vec2((mod(uZ,uG.x)+q.x)/uG.x,1.-(floor(uZ/uG.x)+1.-q.y)/uG.y);}
    vec4 tex(vec2 q){vec2 s=step(vec2(.004),q)*step(q,vec2(.996));return texture2D(uA,cell(q))*s.x*s.y;}
    float H(vec2 q){return texture2D(uH,cell(clamp(q,.004,.996))).r;}
    void main(){vec4 t=vec4(0.);if(uBl>.01){float z=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);for(int i=0;i<12;i++)t+=tex(vQ+vec2(0.,((float(i)+z)/12.-.5)*2.*uBl));t/=12.;t*=1.25;}else t=tex(vQ);
      float a=t.a;if(a<.01)discard;vec3 c=t.rgb/max(a,.001);
      if(vL<.99){if(a<.6)discard;c=c*mix(.3,.62,vL)+vec3(.07,.045,.02);a=1.;}
      else{vec2 e=vec2(1./110.,0.);vec3 nl=normalize(vec3((H(vQ-e.xy)-H(vQ+e.xy))*uRel*55.,(H(vQ-e.yx)-H(vQ+e.yx))*uRel*55.,1.)),n=normalize(vM*nl),v=normalize(uCam-vP),k=normalize(vec3(-.45,.72,.6));
        float d=dot(n,k)-dot(nl,k);c*=1.+.75*d;c+=(c*.8+.12)*raum(reflect(-v,n))*.16*(1.-min(1.,uBl*5.));
        float b=vQ.x*.8+vQ.y*.45-uSw;c+=(c*.7+.35)*exp(-b*b*90.)*.95;}
      float l=dot(c,vec3(.3,.59,.11));c=mix(c,vec3(l)*vec3(.62,.5,.7),uGrau*.75)*(1.-uGrau*.55);c=mix(c,uC*1.2+.25,uHell);
      float y=abs(vP.y)/uKl;c*=1.-uTrom*.5*y*y*y;a*=uO*(uKl<90.?smoothstep(1.,.985,y):1.);if(a<.004)discard;gl_FragColor=vec4(hell(max(c,0.))*a,a);}`;
  // Schein hinter dem Symbol, Rahmen um ein Gewinnfeld, Lichtsäule
  const LV = 'varying vec2 vU;varying vec3 vP;void main(){vU=uv*2.-1.;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
  const LF = HELL + `varying vec2 vU;varying vec3 vP;uniform vec3 uC;uniform float uK,uT,uArt,uAsp;void main(){float a=0.;vec3 c=uC;
    if(uArt<.5){float d=length(vU),an=atan(vU.y,vU.x);a=exp(-d*d*4.5)*.9+(pow(.5+.5*sin(an*8.+uT*1.3),3.)+pow(.5+.5*sin(an*5.-uT*.9),3.))*.45*exp(-d*2.6);a*=smoothstep(1.,.55,d);c=mix(c,vec3(1.),exp(-d*d*16.)*.35);}
    else if(uArt<1.5){vec2 q=abs(vU)*vec2(1.,uAsp)-vec2(.90,uAsp-.10)+.16;float d=abs(length(max(q,0.))+min(max(q.x,q.y),0.)-.16),an=atan(vU.y,vU.x);float l=pow(.5+.5*cos(an-uT*5.),4.)+pow(.5+.5*cos(an-uT*5.+3.14159),4.);a=exp(-d*d*1600.)*(.75+l)+exp(-d*13.)*.35+.10*smoothstep(.1,-.4,max(q.x,q.y));c=mix(c,vec3(1.),exp(-d*d*2600.)*.55);}
    else{float x=abs(vU.x);a=(.20+.14*sin(vU.y*7.-uT*16.)+.7*exp(-pow((x-.94)*17.,2.)))*(.75+.25*sin(uT*19.));a*=smoothstep(1.,.9,abs(vU.y))*smoothstep(1.,.98,x);}
    gl_FragColor=vec4(hell(c*a*uK*1.25),0.);}`;
  const licht = (art, farbe, S, asp = 1) => { const m = new T.Mesh(flach, sm({ ...ADD, vertexShader: LV, fragmentShader: LF, uniforms: { uC: { value: vec(farbe) }, uK: { value: 0 }, uT: S.uT, uArt: { value: art }, uAsp: { value: asp } }, depthTest: false })); m.visible = false; return m; };
  let GS = null;
  function formen(low) { // Dicke aus flachen Lagen, vorne das Relief
    if (GS && GS.low == low) return GS; const L = 9, n = low ? 18 : 34, P = [], U = [], A = [], lagen = [], top = []; for (let i = 0; i < L; i++) { const b = P.length / 3; for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { P.push(x - .5, y - .5, 0); U.push(x, y); A.push(i / L); } lagen.push([b, b + 1, b + 2, b + 1, b + 3, b + 2]); }
    const b0 = P.length / 3; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { P.push(i / n - .5, j / n - .5, 0); U.push(i / n, j / n); A.push(1); } for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = b0 + j * (n + 1) + i; top.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1); }
    const mk = idx => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('aL', new T.Float32BufferAttribute(A, 1)); g.setIndex(idx); g.bleibt = 1; return g; };
    return GS = { low, voll: mk([...lagen.flat(), ...top]), nur: mk(top) };
  }

  const LOGO = `varying vec2 vU;varying vec3 vP;uniform sampler2D uA;uniform float uT,uO;void main(){vec2 u=vU*.5+.5;vec4 t=texture2D(uA,u);float b=u.x+u.y*.25-fract(uT*.16)*3.2+.6;t.rgb+=t.a*(t.rgb*.6+.3)*exp(-b*b*70.);gl_FragColor=t*uO;}`;

  async function start(host, o) {
    const id = o.id, A = ART[id], gold = id == 'gold', roll = !!A.walzen, low = !!o.low, hoch = () => host.clientHeight > host.clientWidth; let bilder; const S = K.start(host, { low, verloren: o.verloren }); if (!S) return null;
    try { bilder = await Promise.all([`${id}-symbole`, `${id}-hoehe`, `${id}-logo`, hoch() ? `${id}-hoch` : `${id}-quer`, ...(A.bilder || [])].map(K.lade)); } catch (e) { S.stop(); return null; } if (S.weg) return null;
    const [atlas, hoehe, logo, bg, saeuleB, saeuleH] = bilder; for (const t of [atlas, logo, saeuleB].filter(Boolean)) if (!t.premultiplyAlpha) { t.premultiplyAlpha = true; t.needsUpdate = true; }
    const hud = o.hud, sfx = o.sfx || (() => { }), buzz = o.buzz || (() => { }), F = A.farb, wild = A.joker, FO = formen(low), W = A.w(); let CH = hoch() ? 1.2 : 1, turbo = false, akt = 0, idle = null, quer = !hoch();
    S.bg.uC.value.copy(vec(A.bg)); S.hinter(bg); K.amb.value.set(...A.licht);
    const M = new T.Group(), innen = new T.Group(); S.sc.add(M); M.add(innen);

    // ----- Gehäuse -----
    const gm = stoff(A.rand, { me: .9, gl: 1.15, ...A.randO }), gm2 = stoff(A.kante, { me: .9, gl: 1.25 }), em = stoff(A.lack[0], { me: .15, gl: .9, e: A.lack[1], ...A.lackO }), neon = stoff(A.neon ? A.neon[0] : '#ff4fd0', { gl: .2, e: A.neon ? A.neon[0] : '#ff58cf' }), haus = new T.Group(); M.add(haus); let birnen = null, BN = [], logoM, feld, extra = null;
    function gehaeuse() {
      for (const c of haus.children.slice()) { haus.remove(c); if (!c.geometry.bleibt && c.geometry != flach) c.geometry.dispose(); } const w = 2.56, h = 1.5 * CH + .05, A = (g, m) => { const q = new T.Mesh(g, m); haus.add(q); return q; };
      feld = A(flach, feld?.material || sm({ vertexShader: LV, fragmentShader: HELL + NOISE + `varying vec2 vU;varying vec3 vP;uniform vec3 uC,uD;uniform float uT,uFrei,uTrom,uTres,uCH;void main(){vec2 p=vec2(vP.x+2.5,vP.y+1.5*uCH);vec2 q=vec2(fract(p.x),fract(p.y/uCH));float y=abs(vP.y)/(1.5*uCH);vec3 c=mix(uC,uC*.42,y*y*mix(.6,1.,uTrom));
          float s=min(q.x,1.-q.x);c*=mix(.55,1.,smoothstep(0.,.13,s));c+=uD*exp(-s*60.)*.22;c=mix(c,c*1.2+uD*.10*(1.-y),uFrei);
          vec2 b=abs(q-.5)*vec2(1.,uCH)-vec2(.43,uCH*.5-.07)+.12;float d=length(max(b,0.))+min(max(b.x,b.y),0.)-.12;vec3 t=mix(vec3(.10,.055,.10),vec3(.21,.12,.20),q.y)*smoothstep(.02,-.02,d)+uD*.5*exp(-abs(d)*42.);c=mix(c,t,uTres);
          c+=(h1(gl_FragCoord.xy)-.5)/140.;gl_FragColor=vec4(hell(c),1.);}`, uniforms: { uC: { value: vec(ART[id].feld) }, uD: { value: vec(ART[id].linie) }, uT: S.uT, uFrei: S.bg.uFrei, uTrom: { value: roll ? 1 : 0 }, uTres: { value: 0 }, uCH: { value: CH } } })); feld.material.uniforms.uCH.value = CH; feld.scale.set(w * 2 + .1, h * 2 + .1, 1); feld.position.z = -.5; feld.renderOrder = -10;
      A(rahmen([[0, -.5, -1, 0], [0, .02, -1, 0], ...bogen(.07, .02, .07, 180, 0, 8)], w, h, .16), gm2);
      A(rahmen([[.12, .04, 0, 1], [.36, .04, 0, 1]], w, h, .16), em); A(rahmen([[.34, .04, -1, 0], ...bogen(.44, .05, .1, 180, 0, 10), [.54, -.5, 1, 0]], w, h, .16), gm); if (ART[id].neon) A(rahmen(bogen(.24, .07, .035, 200, -20, 8), w, h, .16), neon);
      // Glühbirnen laufen rundherum
      const pw = w + .24, ph = h + .24, n = low ? 34 : 52, um = 2 * (pw + ph) * 2; BN = []; for (let i = 0; i < n; i++) { let s = i / n * um; const q = s < 2 * pw ? [-pw + s, ph] : (s -= 2 * pw) < 2 * ph ? [pw, ph - s] : (s -= 2 * ph) < 2 * pw ? [pw - s, -ph] : [-pw, -ph + s - 2 * pw]; const r = .4, cx = clamp(q[0], -pw + r, pw - r), cy = clamp(q[1], -ph + r, ph - r), dx = q[0] - cx, dy = q[1] - cy, l = Math.hypot(dx, dy); if (l > r) { q[0] = cx + dx / l * r; q[1] = cy + dy / l * r; } BN.push(q); }
      if (ART[id].birnen) { birnen = new T.InstancedMesh(new T.SphereGeometry(.062, 12, 8), stoff(ART[id].birnen[0], { gl: .3, e: ART[id].birnen[1], k: .35 }), n); const m = new T.Matrix4(); BN.forEach(([x, y], i) => { m.makeTranslation(x, y, .07); birnen.setMatrixAt(i, m); birnen.setColorAt(i, new T.Color(1, 1, 1)); }); haus.add(birnen); } else birnen = null;
      // Stege zwischen den Walzen
      for (let c = 1; c < 5; c++) { const q = A(new T.CylinderGeometry(.022, .022, h * 2, 8), gm); q.position.set(c - 2.5, 0, roll ? .06 : -.3); q.renderOrder = -5; }
      extra && extra.haus && extra.haus(haus, w, h);
    }
    logoM = new T.Mesh(flach, sm({ ...ADD, vertexShader: LV, fragmentShader: LOGO, uniforms: { uA: { value: logo }, uT: S.uT, uO: { value: 1 } }, depthTest: false })); logoM.renderOrder = 50; M.add(logoM);
    const la = logo.image.width / logo.image.height, B0 = { x: 0, y: 0 };
    S.layout = (w, h) => { // Platz zwischen oberer und unterer Leiste (Bildschirmpunkte aus ui-casino.js)
      const q = w > h, ch = q ? 1 : clamp(((h - (o.rand ? o.rand()[0] + o.rand()[1] : 240)) / (w / 6.24) - 2.75) / 3, 1, 1.34); if (Math.abs(ch - CH) > .01 || !feld) { CH = ch; gehaeuse(); setzeAlle(); }
      if (q != quer) { quer = q; K.lade(`${id}-${q ? 'quer' : 'hoch'}`).then(t => { if (!S.weg) S.hinter(t); }).catch(() => { }); }
      const [ob, un] = o.rand ? o.rand() : [70, 170], fw = 6.24, fh = 3 * CH + 1.2, lh = q ? .9 : 1.55, frei = h - ob - un, ppu = Math.min(w * (q ? .8 : 1) / fw, frei / (fh + lh)), d = h / (2 * Math.tan(14 * PI / 180) * ppu), ges = (fh + lh) * ppu, oben = ob + (frei - ges) * (q ? .5 : .4), my = oben + lh * ppu + fh * ppu / 2; B0.y = (my - h / 2) / ppu; S.cam.position.set(0, B0.y, d); S.cam.near = d * .3; S.cam.far = d * 3; S.cam.updateProjectionMatrix(); S.cam.lookAt(0, B0.y, 0);
      const lw = Math.min(q ? 3.7 : 4.9, (lh + .12) * la); logoM.scale.set(lw, lw / la, 1); logoM.position.set(0, fh / 2 + lh / 2 - .1, .5); S.ppu = ppu; S.kasten = { x: w / 2, y: my, w: fw * ppu, h: fh * ppu, oben, unten: my + fh * ppu / 2 }; o.gelegt && o.gelegt(S.kasten);
    };

    // ----- Symbole -----
    const alle = []; let nr = 0;
    function neu(lang) { // lang: das hohe Bild über eine ganze Walze. Symbol: s Nummer, x, y, z Platz, rx, ry Drehung, gr Größe
      const U = { uA: { value: lang ? saeuleB : atlas }, uH: { value: lang ? saeuleH : hoehe }, uG: { value: lang ? new T.Vector2(1, 1) : new T.Vector2(4, 3) }, uZ: { value: 0 }, uBl: { value: 0 }, uTh: { value: .16 }, uRel: { value: .26 }, uCam: K.kam, uC: { value: vec('#ffffff') }, uSw: { value: -1 }, uHell: { value: 0 }, uGrau: { value: 0 }, uO: { value: 1 }, uKl: { value: 1.5 * CH }, uTrom: { value: roll ? 1 : 0 } };
      const m = new T.Mesh(FO.nur, sm({ ...ADD, side: T.DoubleSide, vertexShader: SV, fragmentShader: SF, uniforms: U, depthTest: false })), g = new T.Group(), sch = licht(0, '#ffffff', S), t = new T.Mesh(flach, TXM()); t.visible = false; g.add(sch, m, t); innen.add(g); m.frustumCulled = false;
      const q = { g, m, t, U, sch, s: 0, x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, gr: 1, ord: 0, ph: rnd(7), puls: 0, v: 0, da: true, sk: null };
      q.setz = (s, v = 0, jp = 0) => { q.s = s; U.uZ.value = lang ? 0 : s; U.uC.value.copy(vec(F[s])); sch.material.uniforms.uC.value.copy(vec(F[s])); q.v = v; q.jp = jp; const l = v ? jp ? jp.toUpperCase() : (gold ? '' : '×') + String(v).replace('.', ',') + (gold ? '×' : '') : ''; if (l != q.l) { q.l = l; if (l) { const x = text(l, gold ? jp ? { f: '#ffffff', g: '#ffe28a', r: { mini: '#1f6a3a', minor: '#1f4a9a', major: '#8a1fa0', grand: '#a01f2a' }[jp] } : { f: '#fffbe6', g: '#ffe28a', r: '#5a2a04' } : { f: '#ffffff', g: v > 24 ? '#ffd23f' : '#c8f4ff', r: v > 24 ? '#7a1408' : '#0a2a5a' }); t.material.uniforms.uMap.value = x; const h = Math.min(jp ? .36 : .44, .8 / x.asp); t.scale.set(h * x.asp, h, 1); } t.visible = !!l; } return q; };
      q.auf = () => { q.s = 0; q.los = 0; q.ord = 0; q.x = q.y = q.z = q.rx = q.ry = q.rz = q.puls = 0; q.gr = 1; q.da = true; U.uBl.value = U.uHell.value = U.uGrau.value = 0; U.uO.value = 1; U.uSw.value = -1; U.uKl.value = 1.5 * CH; sch.material.uniforms.uK.value = 0; return q; };
      q.weg = () => { q.da = false; g.visible = false; const i = alle.indexOf(q); if (i >= 0) alle.splice(i, 1); (lang ? lagerL : lager).push(q); };
      return q;
    }
    const lager = [], lagerL = [], hol = (s, v, jp, lang) => { const q = ((lang ? lagerL : lager).pop() || neu(lang)).auf(); alle.push(q); return q.setz(s, v, jp); };
    const yv = r => (1 - r) * CH, xv = c => c - 2, R = 3.4; // R Radius der Walze
    function stelle(q) { // auf der Walze gebogen
      const g = q.g, U = q.U, gr = q.gr * (1 + q.puls * .16) * (gold && q.s == 2 ? .93 : .98); let y = q.y, z = q.z, rx = q.rx; if (roll && !q.los && !q.sk) { const a = clamp(q.y / (R * CH), -1, 1); y = Math.sin(a) * R * CH; z += (Math.cos(a) - 1) * R; rx -= a * .55; } g.visible = q.da && U.uO.value > .01; g.position.set(q.x, y, z); const ry = q.ry - PI * Math.round(q.ry / PI); g.rotation.set(rx, ry, q.rz); if (q.sk) g.scale.set(gr * q.sk[0], gr * q.sk[1], gr); else g.scale.setScalar(gr);
      const c = Math.cos(ry), dreh = Math.abs(ry) + Math.abs(rx) > .12, bl = U.uBl.value > .02; q.m.geometry = dreh && !bl ? FO.voll : FO.nur; U.uRel.value = bl ? .02 : .26; const ro = q.ord + (q.los ? 20 : 0); q.sch.renderOrder = ro - .2; q.m.renderOrder = ro; q.t.renderOrder = ro + .3; q.sch.visible = q.sch.material.uniforms.uK.value > .01; q.sch.scale.setScalar(2.1); q.sch.position.z = -.25; if (q.t.visible = !!q.l && c > 0 && U.uBl.value < .1) { q.t.material.uniforms.uO.value = U.uO.value * (1 - U.uGrau.value * .6) * (U.uKl.value > 90 ? 1 : clamp((1.5 * CH + .1 - Math.abs(y)) * 4, 0, 1)); q.t.position.set(0, gold ? 0 : -.02, .34); }
    }
    const drehung = (q, d, n = 1, e = 'io') => S.tw(d, k => { q.ry = k * 2 * PI * n; if (k >= 1) q.ry = 0; }, e), glanz = (q, d = .7) => S.tw(d, k => { q.U.uSw.value = k >= 1 ? -1 : -.3 + k * 1.9; }, 'lin'), schein = (q, k, d = .25) => { const a = q.sch.material.uniforms.uK, v = a.value; return S.tw(d, t => { a.value = mix(v, k, t); }); }, grau = (q, k, d = .2) => { const a = q.U.uGrau, v = a.value; return S.tw(d, t => { a.value = mix(v, k, t); }); };
    const ort = q => { const v = new T.Vector3(q.x, q.y, q.z); M.localToWorld(v); return S.scrV(v); };
    // Gewinnrahmen, werden wiederverwendet
    const rahm = Array.from({ length: 15 }, () => { const m = licht(1, '#ffd23f', S); innen.add(m); m.renderOrder = 15; return m; }), rahmenAn = (l, farbe) => { rahm.forEach((m, i) => { const z = l[i]; m.visible = !!z; if (z) { m.position.set(xv(z[0]), yv(z[1]), .12); m.scale.set(1.0, CH, 1); m.material.uniforms.uAsp.value = CH; m.material.uniforms.uC.value.copy(vec(farbe)); m.material.uniforms.uK.value = 1; } }); }, rahmenAus = () => rahm.forEach(m => { m.visible = false; });
    const saeule = licht(2, roll ? wild : '#ff5fd0', S); innen.add(saeule); saeule.renderOrder = 14;

    // ----- Walzen (Goldader) -----
    const zufall = w => { let s = 0; for (const v of w) s += v; let r = Math.random() * s, i = 0; while (i < w.length - 1 && (r -= w[i]) >= 0) i++; return i; }, rwert = s => gold ? s == 2 ? pick([.5, 1, 1, 2, 2, 3, 5]) : 0 : !roll && s == 10 ? pick([2, 2, 3, 4, 5]) : !roll && s == 11 ? 25 : 0;
    let gew = W; const walzen = Array.from({ length: 5 }, (_, c) => ({ c, o: 0, v: 0, l: [], plan: [], an: false }));
    const wz = (w, s, v) => { const q = hol(s, v); q.x = xv(w.c); return q; };
    function walzenStell(w) { w.l.forEach((q, i) => { q.y = yv(i - 1 + w.o); q.U.uBl.value = clamp((w.v - 7) / 60, 0, .34); q.ord = i; }); }
    function vor(w, d) { w.o += d; while (w.o >= 1 && !w.fest) { w.o -= 1; const q = w.l.pop(), n = w.plan.shift() || (() => { const s = zufall(gew); return [s, rwert(s)]; })(); q.auf(); q.x = xv(w.c); q.setz(n[0], n[1]); w.l.unshift(q); if (w.tick) w.tick(); if (w.plan.zahl && !w.plan.length) w.fest = 1; } }
    S.jeden(dt => { for (const w of walzen) if (w.an) { vor(w, w.v * dt); walzenStell(w); } });
    function fuelle(f, m) { for (const w of walzen) { w.l.forEach(q => q.weg()); w.l = [0, 1, 2, 3, 4].map(i => { const r = i - 1, s = f && r >= 0 && r < 3 ? f[w.c][r] : zufall(gew); return wz(w, s, f && r >= 0 && r < 3 ? m[w.c][r] : rwert(s)); }); w.o = 0; walzenStell(w); } }
    const ersatz = new Map(), sy = (c, r) => ersatz.get(c * 3 + r) || (roll ? walzen[c].l[r + 1] : netz[c][r]); // ersatz: Figuren, die über den Walzen stehen (Falke, Rakete)
    async function drehStart() { sfx('walze'); for (const w of walzen) { (async () => { await S.wait(w.c * .045); w.fest = 0; w.plan = []; await S.tw(.13, k => { w.o = -.22 * Math.sin(k * PI / 2); walzenStell(w); }, 'lin'); w.an = true; w.v = 6; S.tw(.22, k => { w.v = mix(6, 24, k); }, 'in'); })(); } await S.wait(.45); }
    async function drehStop(w, col, m, v0 = 24, zart = 0) { // die drei Symbole von unten nach oben einreihen und ausrollen lassen; zart: langsam auslaufen
      await S.wait(0.01); w.plan = [[col[2], m[2]], [col[1], m[1]], [col[0], m[0]], [(s => A.selten.includes(s) ? 9 : s)(zufall(gew)), 0]]; w.an = false; if (w.o < 0) w.o = 0; let weg = 0; const D = 4 - w.o; w.fest = 0; w.plan.zahl = 1;
      await S.tw(D / v0 * (zart || 1.35), k => { const s = zart ? D * (1 - (1 - k) ** zart) : D * k; vor(w, s - weg); weg = s; w.v = v0 * (1 - k * .6); walzenStell(w); }, 'lin'); while (w.plan.length) { w.o = 1; vor(w, 0); } /* fehlt durch Rundung das letzte Symbol, nachholen */ w.o = 0; w.fest = 1; w.v = 0; w.tick = null; sfx('stopp', w.c); S.beben(.05); const wuchs = S.tw(.34, k => { w.o = .2 * Math.sin(k * PI) * (1 - k * .55) * (k < 1 ? 1 : 0); walzenStell(w); }, 'lin'); landung(w.c); await wuchs; w.o = 0; walzenStell(w);
    }
    // ----- Spannung: Liegen schon zwei Freispielsymbole, läuft jede weitere Walze langsam aus. n zählt diese Walzen, sie werden immer langsamer -----
    let sca = 0; const HOCH = [0, .667, 1, 1.335, 1.682, 2], tonH = n => HOCH[Math.min(n, 5)] || 1; // Tonhöhe je Freispielsymbol: tief, mittel, hoch, noch höher
    const scVor = (f, c) => { let n = 0; for (let i = 0; i < c; i++) for (const s of f[i]) if (s == A.sc) n++; return n; }, NAH = ['#ffc83a', '#ff8a2e', '#ff4a6a'];
    function sctreffer(q, i = 0) { const n = ++sca, los = () => { sfx('scatter', 0, tonH(n), 1.15); if (A.scTon) sfx(A.scTon, 3, tonH(n)); buzz(12 + n * 8); schein(q, .8 + n * .15, .15); S.tw(.5, k => { q.puls = Math.sin(k * PI) * (1.3 + n * .2); }, 'lin'); glanz(q, .5); const [x, y] = ort(q); S.funk(x, y, 10 + n * 6, F[q.s], 280 + n * 50); S.ring(x, y, F[q.s], 130 + n * 40); if (n > 2) { S.blitz(.35 + n * .08); S.beben(.3 + n * .1); lampen = 1.2; } }; i ? S.wait(i * .16).then(los) : los(); }
    let ruck = 0; const naeher = z => { const a = ruck; ruck = z; S.tw(.5, k => { M.scale.setScalar(1 + .03 * mix(a, z, k)); }, 'io'); };
    function spannAn(c, n, dauer) { // Walze c anleuchten, alles andere abdunkeln; zu hören ist nur ein leises Klicken je Symbol (Trommelwirbel hat Frank gestört)
      n = Math.min(n, 2); saeule.visible = true; saeule.position.set(xv(c), 0, .1); saeule.scale.set(1, 3 * CH, 1); const u = saeule.material.uniforms; u.uC.value.copy(vec(NAH[n])); S.tw(dauer, (_, l) => { u.uK.value = .75 + l * .6 + Math.sin(l * l * dauer * 16) * .3 * (.4 + l); }, 'lin'); naeher(1 + n * .5); buzz(15);
      for (let i = 0; i < c; i++) for (let r = 0; r < 3; r++) { const q = sy(i, r); if (q.s == A.sc) { schein(q, 1.1, .3); q.warte = 1; S.tw(dauer, k => { if (q.warte) q.puls = .35 + Math.sin(k * dauer * 9) * .35; }, 'lin').then(() => { q.warte = 0; q.puls = 0; }); } else grau(q, .85, .3); }
    }
    const spannAus = f => { saeule.visible = false; saeule.material.uniforms.uC.value.copy(vec(roll ? wild : '#ff5fd0')); naeher(0); for (let i = 0; i < 5; i++) for (let r = 0; r < 3; r++) { const q = sy(i, r); if (!q) continue; q.warte = 0; grau(q, 0, .2); if (q.s == A.sc) schein(q, scVor(f, 5) > 2 ? .9 : 0, .3); } };
    function landung(c) { // Besonderes meldet sich beim Einrasten
      let mehr = 0; for (let r = 0; r < 3; r++) { const q = sy(c, r), s = q.s; if (extra && extra.landung && extra.landung(q, s, c, r)) continue; if (s == A.sc) sctreffer(q, mehr++); else if (gold ? s == 2 || s == 3 && frei : !roll && s > 9) { S.tw(.36, k => { q.puls = Math.sin(k * PI) * .8; }, 'lin'); glanz(q, .6); sfx(s == 3 || s == 11 ? 'berg' : 'muenze', c); if (s == 3 || s == 11) { schein(q, .8, .15); const [x, y] = ort(q); S.funk(x, y, 12, F[s], 280); } } }
    }
    async function goldDreh(f, m) {
      sca = 0; await drehStart(); const t0 = turbo ? .02 : .28, gap = turbo ? .05 : .2; await S.wait(t0); const ende = [];
      let nah = 0; for (let c = 0; c < 5; c++) {
        const w = walzen[c]; if (scVor(f, c) < 2) { ende.push(drehStop(w, f[c], m[c])); await S.wait(gap); continue; }
        await Promise.all(ende); await S.wait(turbo ? .05 : .22); const n = Math.min(nah++, 2), v1 = turbo ? 9 : 7 - n * .9, t1 = turbo ? .4 : 1 + n * .25, aus = 4 / v1 * 1.7, v2 = w.v; spannAn(c, n, t1 + aus); w.tick = () => { if (w.v < 13) sfx('kugelschlag', .3, .72, .5); };
        await S.tw(t1, k => { w.v = mix(v2, v1, 1 - (1 - k) ** 2); }, 'lin'); await drehStop(w, f[c], m[c], v1, 1.7);
      }
      await Promise.all(ende); if (nah) { await S.wait(turbo ? .05 : .2); spannAus(f); }
    }

    // ----- Gewinnlinien -----
    const band = new T.Mesh(new T.BufferGeometry(), sm({ ...ADD, side: T.DoubleSide, depthTest: false, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: HELL + 'varying vec2 vU;uniform vec3 uC;uniform float uK,uT,uL;void main(){float d=abs(vU.y),a=exp(-d*d*26.)+exp(-d*3.4)*.35;a*=smoothstep(1.,.8,d)*smoothstep(uL+.02,uL-.02,vU.x);float r=pow(.5+.5*sin(vU.x*22.-uT*13.),6.);vec3 c=mix(uC,vec3(1.),exp(-d*d*70.)*.75+r*.3);gl_FragColor=vec4(hell(c*a*(.85+r*.6)*uK),0.);}', uniforms: { uC: { value: vec('#ffd23f') }, uK: { value: 1 }, uT: S.uT, uL: { value: 1 } } })); band.visible = false; band.frustumCulled = false; band.renderOrder = 30; innen.add(band);
    function bandWeg(l) { const p = [[-2.62, yv(l[0])], ...l.map((r, c) => [xv(c), yv(r)]), [2.62, yv(l[4])]], P = [], N = [], U = [], I = [], w = .17; p.forEach(([x, y], i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], n = (u, v) => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [-(v[1] - u[1]) / l, (v[0] - u[0]) / l]; }, n1 = i ? n(a, p[i]) : n(p[i], b), n2 = i < p.length - 1 ? n(p[i], b) : n1; let mx = n1[0] + n2[0], my = n1[1] + n2[1], ml = Math.hypot(mx, my); mx /= ml; my /= ml; const s = w / Math.max(.45, mx * n1[0] + my * n1[1]); for (const e of [-1, 1]) { P.push(x + mx * s * e, y + my * s * e, .3); N.push(0, 0, 1); U.push(i / (p.length - 1), e); } if (i) { const k = i * 2; I.push(k - 2, k - 1, k, k - 1, k + 1, k); } }); const g = geo(P, N, U, I); band.geometry.dispose(); band.geometry = g; }
    const zellen = l => C.G.lines[l.i].slice(0, l.n).map((r, c) => [c, r]);
    function feiern(z, farbe, gross) { for (const [c, r] of z) { const q = sy(c, r); q.los = 1; S.tw(.7, k => { q.puls = Math.sin(Math.min(1, k * 1.4) * PI * .5) * (k < .75 ? 1 : (1 - k) * 4); q.z = q.puls * .35; if (k >= 1) { q.los = 0; q.puls = q.z = 0; } }, 'lin'); schein(q, .75, .15); glanz(q, .7); if (gross) drehung(q, .8); else S.tw(.7, k => { q.ry = Math.sin(k * PI * 2) * .5 * (1 - k); }, 'lin'); } }
    async function linien(l, fakt = 0, mal = 1) {
      if (!l.length) return; const an = new Set(), z = []; l.forEach(q => zellen(q).forEach(([c, r]) => { if (!an.has(c * 3 + r)) { an.add(c * 3 + r); z.push([c, r]); } })); const best = Math.max(...l.map(q => q.w)) * mal, summe = l.reduce((a, q) => a + q.w, 0) * mal, dabei = new Set(z.map(([c, r]) => sy(c, r)));
      for (let c = 0; c < 5; c++) for (let r = 0; r < 3; r++) if (!dabei.has(sy(c, r))) grau(sy(c, r), 1); feiern(z, '#ffd23f', best >= 4); rahmenAn(z, '#ffd23f'); sfx('linie', Math.min(3, Math.floor(Math.log2(1 + summe)))); for (const [c, r] of z) { const [x, y] = ort(sy(c, r)); S.funk(x, y, 5, F[sy(c, r).s], 230); } lampen = 1.2;
      const b = l.slice().sort((a, q) => q.w - a.w)[0]; zeigBand(b, 0); hud.win(summe + fakt, turbo ? .25 : .6); await S.wait(turbo ? .45 : .95);
      if (!frei && !turbo && l.length > 1) return; // der Rest läuft im Leerlauf weiter
    }
    function zeigBand(q, i) { bandWeg(C.G.lines[q.i]); band.visible = true; band.material.uniforms.uC.value.copy(vec(LFARB[(i + q.i) % LFARB.length])); S.tw(.32, k => { band.material.uniforms.uL.value = k * 1.05; }, 'lin'); }
    function aufraeumen(d = .15) { idle = null; band.visible = false; rahmenAus(); for (const q of alle) { if (q.U.uGrau.value) grau(q, 0, d); if (q.sch.material.uniforms.uK.value) schein(q, 0, d); } }
    // Leerlauf: Gewinnlinien nacheinander, ab und zu blitzt ein Symbol
    let lampen = 0, idleT = 2; S.jeden((dt, d0) => {
      if (birnen) { const t = S.uT.value, c = new T.Color(); lampen = Math.max(0, lampen - d0); const F2 = S.bg.uFrei.value; for (let i = 0; i < BN.length; i++) { const k = lampen ? (Math.floor(t * 12) + i) % 2 ? 1.5 : .15 : .3 + 1.1 * Math.pow(.5 + .5 * Math.sin(i * PI / 4 - t * (frei ? 7 : 3)), 4); c.setRGB(k, k * mix(1, .8, F2), k * mix(1, .55, F2)); birnen.setColorAt(i, c); } birnen.instanceColor.needsUpdate = true; } else { lampen = Math.max(0, lampen - d0); const t = S.uT.value, [n0, n1] = A.neon || ['#ff58cf', '#4ff0c8']; neon.uniforms.uE.value.copy(vec(n0)).multiplyScalar(lampen ? .5 + (Math.floor(t * 12) % 2) * .9 : .75 + .2 * Math.sin(t * 2.2)); if (frei) neon.uniforms.uE.value.lerp(vec(n1), .5 + .5 * Math.sin(t * 5)); }
      if ((idleT -= dt) < 0) { idleT = idle ? 1.1 : rnd(1.6, 3); if (idle && idle.length) { const q = idle[idle.i = ((idle.i ?? -1) + 1) % idle.length], z = zellen(q); for (let c = 0; c < 5; c++) for (let r = 0; r < 3; r++) { const y = sy(c, r), an = z.some(p => sy(p[0], p[1]) == y); grau(y, an ? 0 : 1); schein(y, an ? .6 : 0); } feiern(z, '', 0); rahmenAn(z, LFARB[(idle.i + q.i) % LFARB.length]); zeigBand(q, idle.i); hud.klein(q); } else if (!laeuft) { const v = alle.filter(q => Math.abs(q.y) < 1.4 * CH); if (v.length) { const q = pick(v); glanz(q, .9); S.tw(1.1, k => { q.ry = Math.sin(k * PI * 2) * .22 * (1 - k); if (k >= 1) q.ry = 0; }, 'lin'); } } }
      M.rotation.y += ((S.mx || 0) * .055 + Math.sin(S.uT.value * .4) * .012 - M.rotation.y) * Math.min(1, d0 * 5); M.rotation.x += ((S.my || 0) * .035 - M.rotation.x) * Math.min(1, d0 * 5); S.bg.uV.value.set((S.mx || 0) * .012 + Math.sin(S.uT.value * .13) * .008, -(S.my || 0) * .008 + Math.cos(S.uT.value * .11) * .005);
      logoM.position.z = .5 + Math.sin(S.uT.value * 1.3) * .06; logoM.rotation.y = Math.sin(S.uT.value * .7) * .06; const lo = logoM.material.uniforms.uO, eng = S.kasten && (o.pz ? o.pz() : 0) > S.kasten.oben + logoM.scale.y * S.ppu * .3; lo.value += ((eng ? 0 : 1) - lo.value) * Math.min(1, d0 * 7); logoM.visible = lo.value > .01; for (const q of alle) stelle(q); // auf kleinen iPhones weicht der Schriftzug den Anzeigen
    });

    // ----- Text fliegt von einem Platz zum anderen -----
    const flug = async (t, a, b, d = .45, gr = .5) => { const m = new T.Mesh(flach, TXM()); m.material.uniforms.uMap.value = t; m.renderOrder = 90; innen.add(m); const hx = (a.x + b.x) / 2 + (b.y - a.y) * .25, hy = Math.max(a.y, b.y) + .6; await S.tw(d, k => { const q = 1 - k, s = gr * (1 + Math.sin(k * PI) * .5); m.position.set(q * q * a.x + 2 * q * k * hx + k * k * b.x, q * q * a.y + 2 * q * k * hy + k * k * b.y, .7); m.scale.set(s * t.asp, s, 1); if (Math.random() < .5) { const [x, y] = ort(m.position); S.funk(x, y, 1, '#ffd98a', 60); } }, 'io'); innen.remove(m); m.material.dispose(); };
    const lochA = () => ({ x: 0, y: -1.5 * CH - .75 }); // Gewinnanzeige unter dem Rahmen

    // ----- Freispiele -----
    let frei = null, laeuft = false; const stimmung = (k, d = 1) => { const a = S.bg.uFrei.value, r = S.bg.uRay.value; return S.tw(d, t => { S.bg.uFrei.value = mix(a, k, t); S.bg.uRay.value = mix(r, k * .16, t); }, 'lin', 1); };
    async function einstieg(z, titel, sub, ton = 'frei') { normal(); // die Auslöser drehen sich, laden sich auf und platzen
      aufraeumen(); await S.wait(.15); for (let c = 0; c < 5; c++) for (let r = 0; r < 3; r++) if (!z.some(q => q[0] == c && q[1] == r)) grau(sy(c, r), 1); sfx(ton); buzz(40); lampen = 2.4; rahmenAn(z, wild); await Promise.all(z.map(([c, r], i) => { const q = sy(c, r); q.los = 1; q.U.uKl.value = 99; schein(q, 1.3, .3); glanz(q, .8); return S.tw(1.3, k => { q.z = Math.sin(k * PI * .5) * .5; q.puls = k * 2.2; q.ry = k * k * PI * 4; q.rz = Math.sin(k * 60 + i) * .05 * k; q.U.uHell.value = k > .85 ? (k - .85) * 5 : 0; }, 'lin'); }));
      sfx('knall'); S.blitz(.9); S.beben(1.4); buzz(60); for (const [c, r] of z) { const [x, y] = ort(sy(c, r)); S.split(x, y, 30, ['#ffd23f', '#ff7a3c', '#fff1b8', F[sy(c, r).s]], 720); S.funk(x, y, 40, ['#ffd23f', '#ff9a3c'], 700); S.rauch(x, y, 6); S.ring(x, y, '#fff1b8', 460, .7); } stimmung(1); rahmenAus(); z.forEach(([c, r]) => { const q = sy(c, r); q.U.uHell.value = 0; schein(q, .4, .3); S.tw(.4, k => { q.puls = 2.2 * (1 - k); q.z = .5 * (1 - k); if (k >= 1) { q.los = 0; q.ry = q.rz = 0; q.U.uKl.value = 1.5 * CH; } }); }); S.konf(S.W / 2, S.H * .5, 70, ['#ffd23f', '#fff1b8', '#c58bff', '#ff7ad1'], 1000); await S.wait(.35); await hud.banner(titel, sub, 2.2); aufraeumen(.3);
    }
    async function goldFrei(r, vor) {
      const z = []; for (let c = 0; c < 5; c++) for (let k = 0; k < 3; k++) if (sy(c, k).s == 1) z.push([c, k]); await einstieg(z, `${r.frei.n} Freispiele`, 'Der Bergmann sammelt alle Münzen ein'); frei = r.frei; gew = C.G.fw; let ges = vor, tot = frei.n; hud.berg(0, 1);
      for (let i = 0; i < frei.d.length; i++) { normal();
        const q = frei.d[i]; hud.frei(i + 1, tot); aufraeumen(.1); await goldDreh(q.f, q.m); if (q.l.length) { await linien(q.l, ges); ges += q.l.reduce((a, l) => a + l.w, 0); }
        if (q.k) { band.visible = false; rahmenAus(); const M1 = [], B1 = []; for (let c = 0; c < 5; c++) for (let k = 0; k < 3; k++) { const y = sy(c, k); if (y.s == 2) M1.push(y); if (y.s == 3) B1.push(y); if (y.s != 2 && y.s != 3) grau(y, 1); else grau(y, 0); }
          for (const b of B1) { b.los = 1; schein(b, 1.1); S.tw(.4, k => { b.puls = k * 1.3; b.z = k * .4; }); if (M1.length) { let v = 0; const lab = new T.Mesh(flach, TXM()); lab.renderOrder = 95; innen.add(lab); const zeig = t => { const x = text(t, { f: '#fffbe6', g: '#ffd23f', r: '#5a2a04' }), h = Math.min(.55, 1.5 / x.asp); lab.material.uniforms.uMap.value = x; lab.scale.set(h * x.asp, h, 1); lab.position.set(b.x, b.y - .28, 1); }; await S.wait(.2);
              for (const m of M1) { sfx('sammel', M1.indexOf(m)); S.tw(.3, k => { m.puls = Math.sin(k * PI); }, 'lin'); m.ry = 0; drehung(m, .4); await flug(text(m.l, { f: '#fffbe6', g: '#ffe28a', r: '#5a2a04' }), m, b, turbo ? .22 : .34, .44); v += m.v; zeig(String(+v.toFixed(1)).replace('.', ',') + '×'); const [x, y] = ort(b); S.funk(x, y, 7, '#ffd23f', 260); b.puls = 1.9; S.tw(.15, k => { b.puls = 1.9 - .6 * k; }); }
              if (q.x > 1) { await S.wait(.15); sfx('faktor', q.x); v *= q.x; zeig(`${String(+v.toFixed(1)).replace('.', ',')}×`); const [x, y] = ort(b); S.ring(x, y, '#ffd23f', 240); S.beben(.4); hud.fakt(q.x); await S.wait(.45); } ges += v; hud.win(ges, .4); await flug(lab.material.uniforms.uMap.value, b, lochA(), .35, .5); innen.remove(lab); lab.material.dispose(); }
            const nb = B1.indexOf(b) + 1, st = q.berg - B1.length + nb; hud.berg(st, C.G.mult[Math.min(3, Math.floor(st / 4))]); sfx('berg', 1); S.tw(.25, k => { b.puls = 1.3 * (1 - k); b.z = .4 * (1 - k); if (k >= 1) b.los = 0; }); await S.wait(.2); }
          if (q.plus) { tot += q.plus; hud.frei(i + 1, tot); S.blitz(.8); S.konf(S.W / 2, S.H * .55, 60, ['#ffd23f', '#fff1b8', '#ff9d2e'], 900); sfx('gluecksdreh'); await hud.banner(`+${q.plus} Freispiele`, `Münzen zählen jetzt ×${C.G.mult[Math.min(3, Math.floor(q.berg / 4))]}`, 1.5); } }
        await S.wait(turbo ? .12 : .3);
      }
      normal(); hud.frei(null); hud.berg(null); aufraeumen(); frei = null; gew = W; sfx('bilanz'); await hud.banner('Freispiele beendet', null, 1.4, r.frei.w); stimmung(0); return ges;
    }

    // ----- Tresorrunde -----
    async function goldHalt(r, vor) {
      const h = r.halt, F1 = {}, T1 = feld.material.uniforms.uTres; aufraeumen(); sfx('frei'); lampen = 2.5; const da = [];
      for (let c = 0; c < 5; c++) for (let k = 0; k < 3; k++) { const q = sy(c, k); if (q.s == 2) { da.push(q); F1[c * 3 + k] = q; schein(q, .9); drehung(q, .9); S.tw(.9, t => { q.puls = Math.sin(t * PI) * 1.4; }, 'lin'); } else grau(q, 1); } await S.wait(1); S.blitz(1.1); S.beben(1); sfx('knall');
      for (let c = 0; c < 5; c++) for (let k = 0; k < 3; k++) { const q = sy(c, k); if (q.s != 2) { q.los = 1; const d = rnd(.14), sw = rnd(-3, 3); S.wait(d).then(() => S.tw(.6, t => { q.y = yv(k) - t * t * 5; q.rz = sw * t; q.U.uO.value = 1 - t; if (t >= 1) { q.los = 0; } }, 'lin')); } } S.tw(.6, t => { T1.value = t; }, 'lin'); walzen.forEach(w => { w.l[0].U.uO.value = w.l[4].U.uO.value = 0; }); stimmung(1); await hud.banner('Tresorrunde', 'Jede neue Münze setzt die Drehs auf 3 zurück', 2.1); let left = 3; hud.halt(left);
      const gast = [], stand = () => 15 - Object.keys(F1).length; await S.wait(.2);
      for (const nn of h.d) { normal(); // alle leeren Felder drehen für sich
        hud.halt(--left); sfx('walze'); const frei1 = []; for (let i = 0; i < 15; i++) if (!F1[i]) { const q = hol(2); q.s = 2; q.los = 1; q.x = xv(Math.floor(i / 3)); q.y = yv(i % 3); q.U.uO.value = 0; q.U.uKl.value = 99; q.ord = 3; q.zelle = i; q.setz(2, 0); frei1.push(q); }
        let lauf = true; const ab = S.jeden(() => { if (!lauf) return; for (const q of frei1) if (!q.ruh) { const t = (S.uT.value * 7 + q.ph) % 1; q.y = yv(q.zelle % 3) + (.5 - t) * CH * .5; q.U.uBl.value = .2; q.U.uO.value = Math.sin(t * PI) * (Math.floor(S.uT.value * 7 + q.ph) % 3 ? .16 : .5); } }); await S.wait(turbo ? .25 : stand() < 4 ? 1.1 : .55);
        for (const q of frei1) { const t = nn.find(p => p[0] * 3 + p[1] == q.zelle); q.ruh = 1; q.U.uBl.value = 0; q.y = yv(q.zelle % 3); if (!t) { q.weg(); if (stand() < 7) await S.wait(turbo ? .02 : .05); continue; }
          q.setz(2, t[2], t[3] || 0); q.U.uO.value = 1; F1[q.zelle] = q; gast.push(q); da.push(q); schein(q, t[3] ? 1.4 : .9, .1); sfx('tresor', t[3] ? 2 : 0); const [x, y] = ort(q); S.funk(x, y, t[3] ? 50 : 14, t[3] ? ['#ffd23f', '#ff7ad1', '#fff'] : '#ffd23f', t[3] ? 620 : 320); S.ring(x, y, '#ffe28a', t[3] ? 380 : 190); S.beben(t[3] ? 1 : .3); buzz(t[3] ? 50 : 14); await S.tw(.2, k => { q.gr = 1.7 - .7 * k; q.z = .6 * (1 - k); }, 'in'); left = 3; hud.halt(3); if (t[3]) { hud.jackpot(t[3]); drehung(q, .8, 2); S.konf(S.W / 2, S.H * .5, 60, ['#ffd23f', '#fff1b8', '#ff7ad1'], 950); await hud.banner(`${{ mini: 'Mini', minor: 'Minor', major: 'Major', grand: 'Grand' }[t[3]]} Jackpot!`, null, 1.5, t[2]); } else await S.wait(turbo ? .05 : .16); }
        lauf = false; ab(); for (const q of frei1) q.ruh = 0; await S.wait(turbo ? .1 : .25);
      }
      if (h.grand) { sfx('gross', 3); S.blitz(2); S.regen(5, 40); hud.jackpot('grand'); await hud.banner('Grand Jackpot!', 'Alle 15 Felder voll', 3, C.G.jack.grand); }
      hud.halt(null); let ges = vor + (h.grand ? C.G.jack.grand : 0); da.sort((a, b) => a.x - b.x || b.y - a.y); await S.wait(.3); // auszählen
      for (const q of da) { q.los = 1; ges += q.v; sfx('sammel', da.indexOf(q)); S.tw(.3, k => { q.puls = Math.sin(k * PI) * 1.2; q.z = q.puls * .3; }, 'lin'); drehung(q, .4); const [x, y] = ort(q); S.funk(x, y, 9, '#ffd23f', 280); hud.win(ges, .2); flug(text(q.l, { f: '#fffbe6', g: '#ffe28a', r: '#5a2a04' }), q, lochA(), .35, .42); await S.wait(turbo ? .1 : .2); }
      await S.wait(.4); gast.forEach(q => q.weg()); S.tw(.5, t => { T1.value = 1 - t; }, 'lin'); stimmung(0); fuelle(r.f, r.m); for (const q of alle) { q.U.uO.value = 0; S.tw(.4, k => { q.U.uO.value = k; }); } await S.wait(.35); return ges;
    }

    // ----- Bullrun: Felder fallen, platzen, rutschen nach -----
    const netz = [[], [], [], [], []]; const lege = (c, r, s, v) => { const q = hol(s, v); q.x = xv(c); q.y = yv(r); q.ord = 2 - r; netz[c][r] = q; return q; };
    const fall = async (q, y1, d = 0) => { const y0 = q.y; if (d) await S.wait(d); const h = y0 - y1, t = Math.sqrt(2 * h / 46); await S.tw(t, (_, k) => { q.y = y0 - h * k * k; q.U.uBl.value = clamp(k * h * .035, 0, .16); }, 'lin'); q.U.uBl.value = 0; S.tw(.3, (_, k) => { q.y = y1 + Math.sin(k * PI) * .11 * (1 - k); q.g.scale.y = 1; q.rx = Math.sin(k * PI * 2) * .16 * (1 - k); if (k >= 1) { q.y = y1; q.rx = 0; } }, 'lin'); };
    async function bullFall(f, m) {
      sca = 0; const alt = netz.flat(); sfx('walze'); alt.forEach(q => { const y0 = q.y, d = (q.x + 2) * .04 + (1 - (q.y / CH + 1) / 2) * -.0 + (q.y / CH + 1) * .03; S.wait(d).then(() => S.tw(.3, (_, k) => { q.y = y0 - k * k * 4.6; q.U.uBl.value = k * .14; }, 'lin')).then(() => q.weg()); }); await S.wait(turbo ? .18 : .32); const alleF = [];
      let nah = 0; for (let c = 0; c < 5; c++) {
        const spann = scVor(f, c) >= 2 && !frei, n = Math.min(nah, 2), t1 = turbo ? .25 : .8 + n * .2, je = turbo ? .16 : .42 + n * .08; if (spann) { nah++; await Promise.all(alleF); await S.wait(turbo ? .05 : .2); spannAn(c, n, t1 + je * 3); await S.wait(t1); }
        netz[c] = []; const p = []; for (let r = 2; r >= 0; r--) { const q = lege(c, r, f[c][r], m[c][r]); q.y = yv(r) + 3.4 * CH + (2 - r) * .25; const y0 = q.y, y1 = yv(r); p.push(spann ? S.wait((2 - r) * je).then(() => S.tw(je * 1.5, k => { q.y = mix(y0, y1, k); }, 'io')).then(() => { sfx('stopp', 0, 1, .5); S.beben(.05); }) : fall(q, y1, (2 - r) * (turbo ? .02 : .05))); }
        const w = Promise.all(p).then(() => { if (!spann) { sfx('stopp', c); S.beben(.06); } landung(c); }); alleF.push(w); if (spann) await w; else await S.wait(turbo ? .04 : .1);
      }
      await Promise.all(alleF); if (nah) { await S.wait(turbo ? .05 : .2); spannAus(f); } await S.wait(turbo ? .05 : .15);
    }
    async function bullKette(q, vor) { // q.s Nachrutscher; gibt den Gewinn ohne Faktor zurück
      let r = 0, n = 0; for (const st of q.s) {
        n++; const an = new Set(), z = []; st.l.forEach(l => l.z.forEach(([c, k]) => { if (!an.has(c * 3 + k)) { an.add(c * 3 + k); z.push([c, k]); } })); const w = st.l.reduce((a, l) => a + l.w, 0), best = st.l.slice().sort((a, b) => b.w - a.w)[0]; for (let c = 0; c < 5; c++) for (let k = 0; k < 3; k++) grau(sy(c, k), an.has(c * 3 + k) || sy(c, k).s > 9 ? 0 : 1); feiern(z, '', w >= 3); rahmenAn(z, F[best.s]); sfx('linie', Math.min(3, n - 1)); lampen = .8; r += w; hud.win(vor + r, .35); hud.weg(best); await S.wait(turbo ? .35 : .72);
        const mitte = z[Math.floor(z.length / 2)]; flug(text(`+${String(+w.toFixed(2)).replace('.', ',')}×`, { f: '#ffffff', g: '#ffe28a', r: '#5a0a4a' }), sy(...mitte), lochA(), .5, .5); sfx('platz', n); S.beben(.25 + n * .08); buzz(14); rahmenAus();
        for (const [c, k] of z) { const y = sy(c, k), [px, py] = ort(y); S.split(px, py, 11, [F[y.s], '#ffd23f', '#ffffff'], 470); S.funk(px, py, 9, F[y.s], 380); S.ring(px, py, F[y.s], 150, .35); y.U.uHell.value = .8; S.tw(.13, t => { y.gr = 1 + t * .35; y.U.uO.value = 1 - t; }).then(() => y.weg()); netz[c][k] = null; } await S.wait(turbo ? .08 : .16);
        const fl = []; for (let c = 0; c < 5; c++) { const rest = netz[c].filter(Boolean), neu1 = st.neu[c], leer = neu1.length; if (!leer) continue; netz[c] = new Array(3); rest.forEach((y, i) => { const zi = leer + i; netz[c][zi] = y; y.ord = 2 - zi; if (Math.abs(y.y - yv(zi)) > .01) fl.push(fall(y, yv(zi), (2 - zi) * .03)); }); for (let i = leer - 1; i >= 0; i--) { const y = lege(c, i, neu1[i], st.nm[c][i]); y.y = 2.1 * CH + (leer - 1 - i) * CH; fl.push(fall(y, yv(i), .05 + (leer - 1 - i) * .05).then(() => { sfx('stopp', 2); if (y.s > 9 || y.s == 0) { glanz(y); schein(y, .8, .15); if (y.s == 0) sctreffer(y); else sfx('berg', 1); const [a, b] = ort(y); S.funk(a, b, 12, F[y.s], 300); } })); } }
        for (const y of netz.flat()) if (y && y.U.uGrau.value) grau(y, 0); await Promise.all(fl); await S.wait(turbo ? .08 : .2);
      } return r;
    }
    async function kugeln(q, vor, r, ges) { // Faktoren sammeln und mit dem Gewinn malnehmen
      const l = netz.flat().filter(y => y.s > 9); if (!l.length) return; for (const y of netz.flat()) grau(y, y.s > 9 ? 0 : 1); let x = 0; for (const y of l) { x += y.v; sfx('kugel', x); y.los = 1; schein(y, 1.4, .15); S.tw(.45, k => { y.puls = Math.sin(k * PI) * 2; y.z = y.puls * .3; }, 'lin'); drehung(y, .5); const [a, b] = ort(y); S.funk(a, b, 24, F[y.s], 460); S.ring(a, b, F[y.s], 240); if (y.v >= 25) { S.beben(1); S.blitz(.8); } hud.fakt((ges || 0) + x); await flug(text(y.l, { f: '#ffffff', g: y.v > 24 ? '#ffd23f' : '#c8f4ff', r: '#0a2a5a' }), y, lochA(), turbo ? .25 : .45, .55); }
      sfx('faktor', x); S.beben(.5); S.blitz(.35); const [a, b] = [S.kasten.x, S.kasten.unten]; S.funk(a, b, 40, '#ffd23f', 520); hud.win(vor + r * ((ges || 0) + x), .6); await S.wait(turbo ? .4 : .8); for (const y of netz.flat()) { grau(y, 0); schein(y, 0); y.los = 0; }
    }
    async function bullFrei(r, vor) {
      const z = []; for (let c = 0; c < 5; c++) for (let k = 0; k < 3; k++) if (sy(c, k).s == 0) z.push([c, k]); await einstieg(z, `${r.frei.n} Freispiele`, 'Alle Faktoren bleiben und wachsen weiter'); frei = r.frei; gew = C.B.fw; let ges = vor, tot = frei.n, g0 = 0; hud.fakt(null, 1);
      for (let i = 0; i < frei.d.length; i++) { normal(); const q = frei.d[i]; hud.frei(i + 1, tot); aufraeumen(.1); await bullFall(q.f, q.m); const w = await bullKette(q, ges); if (w && q.x) await kugeln(q, ges, w, g0); g0 = q.ges; hud.fakt(g0 || null, 1); ges += q.w; hud.win(ges, .3); if (q.plus) { tot += q.plus; hud.frei(i + 1, tot); for (const y of netz.flat()) if (y.s == 0) { schein(y, 1.2); drehung(y, .8, 2); } sfx('gluecksdreh'); S.blitz(.8); await hud.banner(`+${q.plus} Freispiele`, null, 1.3); } await S.wait(turbo ? .1 : .28); }
      normal(); hud.frei(null); hud.fakt(null); aufraeumen(); frei = null; gew = W; sfx('bilanz'); await hud.banner('Freispiele beendet', null, 1.4, r.frei.w); stimmung(0); return ges;
    }

    // ----- Runde zeigen -----
    function normal() { S.tempo = turbo ? 1.35 : 1; } // Tippen beschleunigt nur den laufenden Dreh, jeder Freispieldreh und jeder Dreh der Tresorrunde beginnt wieder normal
    async function zeig(r, p = {}) {
      laeuft = true; turbo = !!p.turbo; normal(); aufraeumen(); hud.win(0, 0); let w = 0; const n = ++akt;
      if (gold) { await goldDreh(r.f, r.m); w = r.l.reduce((a, l) => a + l.w, 0); if (r.l.length) await linien(r.l); if (r.halt) w = await goldHalt(r, w); if (r.frei) w = await goldFrei(r, w); }
      else if (extra) w = await extra.runde(r);
      else { await bullFall(r.f, r.m); const e = await bullKette(r, 0); w = e; if (e && r.x) { await kugeln(r, 0, e); w = e * r.x; } if (r.scw) { w += r.scw; hud.win(w, .4); await S.wait(.4); } if (r.frei) w = await bullFrei(r, w); }
      if (n != akt) return; S.tempo = 1; if (r.w != w) hud.win(r.w, .2); const stufe = r.w >= 100 ? 3 : r.w >= 40 ? 2 : r.w >= 12 ? 1 : 0;
      if (stufe) { const [x, y] = [S.kasten.x, S.kasten.y]; S.blitz(.6 + stufe * .4); S.beben(.5 + stufe * .3); lampen = 6; S.fontaene(x, S.H, 24 + stufe * 26, 1 + stufe * .12); S.regen([0, 2.5, 4.5, 8][stufe], [0, 12, 22, 38][stufe]); S.konf(x, y, 40 + stufe * 40, ['#ffd23f', '#fff1b8', '#ff7ad1', '#c58bff', '#7ee07a'], 1000); sfx('gross', stufe); await hud.gross(stufe, r.w); S.regenAus(); }
      const ruhe = gold ? r.l : extra && extra.ruhe ? extra.ruhe(r) : []; if (ruhe.length && !p.auto) { idle = ruhe; idleT = 1.3; } else if (!p.auto) aufraeumen(.4); laeuft = false; hud.fakt(null);
    }
    gehaeuse(); function setzeAlle() { for (const w of walzen) if (w.l.length) walzenStell(w); netz.forEach(c => c.forEach((q, r) => { if (q) q.y = yv(r); })); for (const q of alle) if (q.U.uKl.value < 90) q.U.uKl.value = 1.5 * CH; extra && extra.platz && extra.platz(); }
    const ctx = { S, hud, sfx, buzz, T, K, C, A, M, innen, hol, alle, sy, ersatz, walzen, walzenStell, ort, xv, yv, licht, dreh: goldDreh, normal, linien, feiern, grau, schein, glanz, drehung, rahmenAn, rahmenAus, aufraeumen, zeigBand, band, flug, lochA, stimmung, einstieg, fuelle, get CH() { return CH; }, get turbo() { return turbo; }, get frei() { return frei; }, set frei(v) { frei = v; }, set gew(v) { gew = v || W; }, set lampen(v) { lampen = v; } };
    if (A.neu) { extra = A.neu(ctx); if (extra.haus) gehaeuse(); }
    if (roll) fuelle(A.start, A.swert || A.start.map(() => [0, 0, 0])); else A.start.forEach((c, i) => c.forEach((s, r) => lege(i, r, s, A.swert[i][r])));
    S.W && S.layout(S.W, S.H); S.los();
    return { S, zeig, bild: () => [0, 1, 2, 3, 4].map(c => [0, 1, 2].map(r => [sy(c, r).s, sy(c, r).v])), get laeuft() { return laeuft; }, neig(x, y) { S.mx = x; S.my = y; }, schnell() { if (laeuft) S.tempo = 3; }, ruhe() { aufraeumen(); }, stop() { akt++; S.stop(); } };
  }
  return { start, ART };
})();
window.CasinoSlots = CasinoSlots;
