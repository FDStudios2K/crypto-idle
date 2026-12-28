/* Ultra für die Karte. Die Form der Stadt kommt unverändert aus mapart.js, hier werden nur Oberflächen und Bäume ausgetauscht.
   stil 'echt': fotografierte Oberflächen (img/ultra/stadt), spiegelndes Glas und Wasser, Bäume aus echten Modellen (img/ultra/baeume.webp).
   stil 'comic': die gemalten Bilder des Spiels bleiben, dazu kommen Licht, weiche Schatten und spiegelndes Wasser. */
(() => {
  if (!window.Ultra) return; const T = THREE, U = Ultra, ECHT = U.O.stil == 'echt', DIR = U.DIR + 'stadt/';
  const LAGEN = ['rasen', 'wiese', 'wald', 'acker', 'sand', 'fels', 'asphalt', 'gehweg', 'ziegel', 'putz', 'dach', 'schiefer', 'beton', 'blech', 'kies', 'buero', 'glas', 'stein', 'holz', 'bretter', 'mauer'];
  const un = { uC: { value: null }, uN: { value: null }, uDa: { value: 0 }, uAA: { value: Array.from({ length: 7 }, () => new T.Vector4()) }, uAB: { value: Array.from({ length: 7 }, () => new T.Vector4()) }, uAR: { value: new Float32Array(7) }, uAn: { value: 0 }, uLa: { value: null }, uLr: { value: new T.Vector4(0, 0, 1, 1) } };
  // ---------- Texturen: zwei Stapel, Farbe und Relief (x, y, Rauheit) ----------
  if (ECHT) U.warte.push(new Promise(ok => {
    const S = 1024, hol = e => Promise.all(LAGEN.map(n => new Promise((ja, no) => { const i = new Image(); i.onload = () => ja(i); i.onerror = no; i.src = DIR + n + e; }))).then(L => {
      const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }), d = new Uint8Array(S * S * 4 * L.length); L.forEach((im, i) => { g.drawImage(im, 0, 0, S, S); d.set(g.getImageData(0, 0, S, S).data, S * S * 4 * i); });
      const t = new T.DataArrayTexture(d, S, S, L.length); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; return t; });
    Promise.all([hol('_c.webp'), hol('_n.webp')]).then(([c, n]) => { un.uC.value = c; un.uN.value = n; un.uDa.value = 1; ok(); }).catch(e => { console.error('Ultra: Stadttexturen fehlen', e); ok(); });
  }));

  U.un = un;
  const KOPF = `uniform mediump sampler2DArray uC,uN;uniform float uDa;
    float oR=-1.,oM=0.,oNk=0.,oB=0.;vec3 oN=vec3(0.),oC=vec3(0.);vec4 gK=vec4(0.);vec2 gU=vec2(0.),gQ=vec2(0.),gA=vec2(0.),gB=vec2(0.);
    float lu(vec3 c){return dot(c,vec3(.3,.59,.11));}
    vec3 bl(float l,vec2 q,vec2 a,vec2 b){return textureGrad(uC,vec3(q,l),a,b).rgb;}
    vec3 re(float l,vec2 q,vec2 a,vec2 b){vec3 n=textureGrad(uN,vec3(q,l),a,b).rgb;return vec3(n.xy*2.-1.,n.z);}
    // Zweimal gedreht überlagert, damit man die Wiederholung nicht sieht
    void lage(float l,vec2 p,vec2 dx,vec2 dy,float s,float w,vec3 ton,inout vec3 c,inout vec3 n){ if(w<.01)return; vec2 q=p*s,a=dx*s,b=dy*s;mat2 r=mat2(.34,.24,-.24,.34);float m=smoothstep(.35,.65,nn(p*.13+l*7.));
      vec3 k=mix(bl(l,q,a,b),bl(l,q.yx*.83+.31,a.yx*.83,b.yx*.83),m),g=bl(l,r*q+.17,r*a,r*b);k*=mix(1.,lu(g)/max(.05,lu(textureLod(uC,vec3(.5,.5,l),12.).rgb)),.55);
      c=mix(c,k*ton,w); n=mix(n,re(l,q,a,b),w); }
    vec3 umfeld(vec2 xy,vec2 a,vec2 b,vec3 N,vec3 P){ // Relief ohne Tangenten: Richtung aus den Ableitungen der Texturkoordinaten
      vec3 px=dFdx(P),py=dFdy(P),q1=cross(py,N),q0=cross(N,px);vec3 t=q1*a.x+q0*b.x,u=q1*a.y+q0*b.y;float d=max(dot(t,t),dot(u,u));if(d<1e-20)return N;float k=inversesqrt(d);return normalize(N+t*k*xy.x+u*k*xy.y); }\n`;
  // Boden: gleiche Gewichtskarten wie im Spiel (A: Wald, Sand, Fels, Schnee; M: Acker, Weg, Schatten, Wiese)
  const BODEN = `if(uDa>.5){ vec3 k=vec3(.3,.42,.16),n=vec3(0.,0.,.9);float w; big=nn(p*.03+3.)*.6+nn(p*.11)*.4;
      lage(0.,p,dx,dy,.2,1.,mix(vec3(.84,.8,1.),vec3(1.06,.95,1.2),big),k,n);
      lage(1.,p,dx,dy,.13,smoothstep(.3,.75,M.a+e)*.85,mix(vec3(.62,.72,.5),vec3(.82,.86,.62),big),k,n);
      lage(2.,p,dx,dy,.16,smoothstep(.2,.8,A.r+e)*.8,vec3(.46,.52,.32),k,n);
      lage(14.,p,dx,dy,.22,smoothstep(.3,.66,M.g+e*.8),vec3(.95,.92,.86),k,n);
      lage(3.,p,dx,dy,.2,smoothstep(.35,.65,M.r+e*.6),vec3(1.15,1.05,.95),k,n);
      lage(4.,p,dx,dy,.12,smoothstep(.25,.7,A.g+e*.7),vec3(1.16,1.12,1.04)*(vW.y<.12?mix(.62,1.,smoothstep(-.35,.12,vW.y)):1.),k,n);
      w=smoothstep(.2,.75,A.b+e); if(w>.01){ vec3 bn=abs(vNn);bn=pow(bn,vec3(3.));bn/=bn.x+bn.y+bn.z;vec3 f=bl(5.,p*.07,dx*.07,dy*.07)*bn.y;vec2 q=vW.zy*.07;f+=bl(5.,q,dFdx(q),dFdy(q))*bn.x;q=vW.xy*.07;f+=bl(5.,q,dFdx(q),dFdy(q))*bn.z;f=mix(vec3(lu(f)),f,.35)*vec3(1.02,1.,.97)*mix(.82,1.15,big);k=mix(k,f,w);n=mix(n,re(5.,p*.07,dx*.07,dy*.07)*1.6,w);gg*=1.-w; }
      w=smoothstep(.3,.62,A.a+e); if(w>.01){k=mix(k,vec3(.93,.95,.98)*(.94+.08*nn(p*.6)),w);n=mix(n,vec3((nn(p*1.3)-.5)*.3,(nn(p*1.3+9.)-.5)*.3,.6),w);}
      c=k; oN=vec3(n.xy,0.); oNk=1.; oR=clamp(n.z,.35,1.); }\n`;
  // Straßen, Wege, Beete: Arten 7 bis 11 und 14
  const LAND = `if(uDa>.5&&uTex>.001&&kl>6.5&&kl<14.5&&(kl<11.5||kl>13.5)){vec2 p=vW.xz,dx=dFdx(p),dy=dFdy(p);vec3 k=vec3(.4),n=vec3(0.,0.,.9);
      if(kl>13.5){k=mix(vec3(lu(vc)),vc,.7)*vec3(.62,.64,.5);k*=.75+.5*nn(p*5.+vW.y*4.);}
      else if(vUp<.6){k=bl(12.,vW.xy*.3,dFdx(vW.xy)*.3,dFdy(vW.xy)*.3)*.8;}
      else if(kl<7.5){lage(6.,p,dx,dy,.32,1.,vec3(.78,.775,.77),k,n);float f=nn(p*.22+4.);k*=.84+.3*f;k*=1.-.22*smoothstep(.62,.7,nn(p*.09+40.));n.z=mix(.95,.7,f);}
      else if(kl<8.5){lage(7.,p,dx,dy,.5,1.,vec3(1.2,1.2,1.2),k,n);}
      else if(kl<9.5)lage(14.,p,dx,dy,.22,1.,vec3(.95,.92,.86),k,n);
      else if(kl<10.5)lage(3.,p,dx,dy,.25,1.,vec3(1.15,1.05,.95),k,n);
      else lage(0.,p,dx,dy,.2,1.,vec3(1.),k,n);
      diffuseColor.rgb=mix(diffuseColor.rgb,k,uTex);oN=vec3(n.xy,0.);oNk=.8;oR=n.z;}\n`;
  // Häuser: K.skin kennt Art (kF.x), Achse und Maß jeder Fläche. Reihenfolge der Bilder: Dach, vier Fassaden, Putz, Ziegel, Blech
  U.FASSADE = ECHT ? 'gK=kF;gU=kU;if(kF.y<3.5){gQ=q/kF.z;gA=a/kF.z;gB=b/kF.z;}else{gA=ux;gB=uy;}' : '';
  const HAUS = `if(uDa>.5){ float s;vec2 q,a,b;vec3 k,n; vec3 v0=vc;v0.g+=clamp(min(v0.r,v0.b)-v0.g,0.,1.)*.8;float g0=lu(v0),sat=max(v0.r,max(v0.g,v0.b))-min(v0.r,min(v0.g,v0.b));
      #ifdef FELSBERG
      if(v0.r>v0.g&&v0.g>v0.b&&max(abs(vNn.x),abs(vNn.z))<.995){ // Berg am Bunker: Fels statt Dach
        vec3 w=abs(normalize(vNn));q=(w.y>.6?vW.xz:w.x>w.z?vW.zy:vW.xy)*.12;a=dFdx(q);b=dFdy(q);k=bl(5.,q,a,b);n=re(5.,q,a,b);diffuseColor.rgb=k*mix(vec3(.8,.78,.76),v0*1.6,.35)*(.8+.4*nn(vW.xz*.35+vW.y*.2));oN=n;oNk=1.4;oR=n.z;gK.x=1.;gA=a;gB=b; }
      else
      #endif
      if(kl>.5&&kl<6.5||kl>14.5||wf>.5&&wf<4.5){ // Glas: spiegelt den Himmel, dahinter mal heller, mal dunkler Raum
        vec2 h=floor(vec2(vW.x+vW.z,vW.y)*.55);float z=hh(h+.5);diffuseColor.rgb=mix(vec3(.16,.19,.22),vec3(.5,.49,.45),step(.72,z)*.8);oR=.08;oB=mix(.16,.34,fract(z*7.)); }
      else if(gK.x>.5){
        if(gK.x<1.5){ // Dach. Rottöne bekommen Tonziegel, alles andere Schiefer
          q=gQ;a=gA;b=gB; float rot=smoothstep(.12,.3,v0.r-v0.b); s=.34;
          vec3 t=bl(10.,q*s,a*s,b*s),u=bl(11.,q.yx*.42,a.yx*.42,b.yx*.42);n=rot>.5?re(10.,q*s,a*s,b*s):re(11.,q.yx*.42,a.yx*.42,b.yx*.42).yxz;
          k=rot>.5?t*mix(vec3(1.02,.92,.86),vec3(1.2,.98,.84),hh(floor(vc.rg*40.))):u*mix(vec3(.62,.66,.74),v0*1.25,.3); k*=.86+.28*nn(vW.xz*.5+vW.y);
          oN=n;oNk=1.5;oR=n.z;if(rot<.5){gA=a.yx*.42;gB=b.yx*.42;oN.xy=re(11.,q.yx*.42,gA,gB).xy;} diffuseColor.rgb=k; }
        else if(gK.x<5.5){ // Hochhaus: ein Fenster je Rasterfeld
          q=gU*2.;a=gA*2.;b=gB*2.; float l=gK.x<2.5?17.:gK.x<3.5?15.:gK.x<4.5?16.:15.; vec2 m=l==16.?vec2(1./14.,1./7.):vec2(1./6.,1./6.);q.y=-q.y;a.y=-a.y;b.y=-b.y;q*=m;a*=m;b*=m;
          k=bl(l,q,a,b);n=re(l,q,a,b);float gl=smoothstep(.45,.2,n.z);if(l<16.)k=mix(k*1.3*mix(vec3(1.),v0/max(.2,g0),.3),k,gl); oB=gl*mix(.14,.34,hh(floor(gU*2.)+.5)); diffuseColor.rgb=k;oN=n;oNk=1.;gA=a;gB=b;oR=mix(n.z,.08,gl); }
        else if(gK.x<6.5){ // Putz in gedeckten Hausfarben, am Sockel leicht verwittert
          q=gQ*.3;a=gA*.3;b=gB*.3;k=mix(vec3(g0),v0,.55);k=mix(k,vec3(.86,.82,.75),.22)*bl(9.,q,a,b)*1.12;n=re(9.,q,a,b);
          k*=mix(vec3(.72,.7,.66),vec3(1.),smoothstep(.0,1.1,vW.y+nn(vec2(vW.x+vW.z,vW.y)*2.)*.5));k*=.94+.1*nn(vec2((vW.x-vW.z)*1.6,vW.y*.35));diffuseColor.rgb=k;oN=n;oNk=.9;oR=.9;gA=a;gB=b; }
        else if(gK.x<7.5){ q=gQ*.55;a=gA*.55;b=gB*.55;k=bl(8.,q,a,b)*mix(vec3(1.),v0/max(.2,g0),.3)*(.88+.2*nn(vW.xz*.4+vW.y*.3));n=re(8.,q,a,b);diffuseColor.rgb=k;oN=n;oNk=1.2;oR=n.z;gA=a;gB=b; }
        else { q=gQ*.4;a=gA*.4;b=gB*.4;k=vec3(lu(bl(13.,q,a,b)))*4.2*mix(vec3(g0),v0,.6);n=re(13.,q,a,b);diffuseColor.rgb=k;oN=n;oNk=1.;oR=.45;oM=.2;gA=a;gB=b; } }
      else if(kl<6.5&&oR<0.&&vUp>.92&&vW.y>2.6&&sat<.3){ // Flachdächer: Kies und Bitumen statt glatter Farbe
        vec3 c=vec3(.5),m=vec3(0.,0.,.9);vec2 p=vW.xz;lage(12.,p,dFdx(p),dFdy(p),.22,1.,vec3(1.),c,m);diffuseColor.rgb=c*mix(.55,.85,g0)*vec3(1.,.985,.95);oR=.92;oN=vec3(m.xy,0.);oNk=.6; }
      else if(kl<6.5&&oR<0.&&vUp>.35&&vUp<.92&&vW.y>2.4&&length(fwidth(vNn))<.02&&sat<.35){ // Schrägdächer ohne eigene Art: Schiefer
        vec2 h=normalize(vec2(-vNn.z,vNn.x)+1e-4);q=vec2(dot(vW.xz,h),-vW.y/max(.3,sqrt(1.-vUp*vUp)))*.36;a=dFdx(q);b=dFdy(q);k=bl(11.,q,a,b);n=re(11.,q,a,b);diffuseColor.rgb=k*mix(vec3(.74,.76,.82),v0*1.2,.35)*(.86+.28*nn(vW.xz*.5));oN=n;oNk=1.2;oR=n.z;gK.x=1.;gA=a;gB=b; }
      else if(kl<6.5&&oR<0.){ // kleine Teile: Lack, Holz, Metall in etwas ruhigeren Farben
        diffuseColor.rgb=mix(vec3(g0),v0,mix(.9,.62,smoothstep(.3,.8,sat))*mix(.45,1.,smoothstep(.12,.42,g0)))*mix(.96,.86,smoothstep(.5,1.,g0));oR=.62; }
    }\n`;
  // Schnee liegt auf allem, was nach oben zeigt, auch auf steilen Dächern
  const SCHNEE = `if(uSnow>.001&&uDa>.5&&kl<6.5||uSnow>.001&&uDa>.5&&kl>14.5||uSnow>.001&&uDa>.5&&kl>11.5&&kl<13.5){float f=nn(vW.xz*.8)*.7+nn(vW.xz*3.)*.3,w=smoothstep(f*.7,f*.7+.25,uSnow)*smoothstep(.3,.55,vUp)*smoothstep(.2,.45,vW.y)*(1.-won);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.865,.93)*(.95+.07*nn(vW.xz*1.7)),w);oR=mix(oR<0.?.8:oR,.85,w);oM*=1.-w;oB*=1.-w;oNk*=1.-.75*w;}\n`;
  const WASSER = `{ vec2 p=vW.xz;float z=uT; vec2 w=vec2(0.);float am=1.,f=.42;mat2 r=mat2(.8,.6,-.6,.8);vec2 q=p; float nah=1.-smoothstep(.15,1.2,fwidth(p.x)+fwidth(p.y));
      for(int i=0;i<4;i++){float e=.18;vec2 o=q*f+vec2(z*.35,z*.22)*(1.+float(i)*.35);float h=nn(o);w+=am*(vec2(nn(o+vec2(e,0.)),nn(o+vec2(0.,e)))-h)/e*(i>1?nah:1.);q=r*q;f*=2.07;am*=.62;}
      float d=max(0.,vD); vec3 k=mix(vec3(.4,.64,.6),vec3(.14,.42,.48),smoothstep(.05,1.1,d));k=mix(k,vec3(.08,.27,.37),smoothstep(.9,3.4,d));k*=.9+.2*nn(p*.02);
      float s=smoothstep(.34,.06,d+(nn(p*1.1+z*.12)-.5)*.3)*.75*smoothstep(.25,.6,nn(p*3.1-z*.1)+.2);
      ${ECHT ? 'diffuseColor.rgb=mix(k,vec3(.9,.93,.92),s);' : 'diffuseColor.rgb=mix(diffuseColor.rgb,k*1.35,.3);'} oN=vec3(w*${ECHT ? '.16' : '.12'}*mix(.35,1.,nah),0.);oNk=1.;oR=${ECHT ? '.09+s*.5' : '.16'};oM=0.; }\n`;
  // Am Ende des Farbteils, wenn Spiel, Jahreszeit und K.skin fertig sind
  const SCHLUSS = art => `if(oR>=0.){roughnessFactor=oR;metalnessFactor=oM;}
      #if NUM_HEMI_LIGHTS > 0
      if(oB>0.)totalEmissiveRadiance+=pow(hemisphereLights[0].skyColor/3.14159*vec3(.78,.9,1.05),vec3(1./2.2))*oB*(1.-won); // Himmel im Glas
      #endif

      if(oNk>0.){ ${art == 'ground' || art == 'sea' ? `vec3 wn=normalize(vNn*vec3(1.,1.,1.)+vec3(oN.x,0.,${art == 'sea' ? '' : '-'}oN.y)*oNk*.8);normal=normalize((viewMatrix*vec4(wn,0.)).xyz);` : `if(gK.x>.5)normal=umfeld(oN.xy*oNk*vec2(1.,-1.),gA,gB,normal,-vViewPosition);else{vec3 wn=normalize(vNn+vec3(oN.x,0.,-oN.y)*oNk*.8);normal=normalize((viewMatrix*vec4(wn,0.)).xyz);}`} }\n`;

  // ---------- Scheinwerfer: jedes Auto wirft zwei weiche Kegel auf alles, was vor ihm liegt, und ein rotes Glimmen nach hinten ----------
  U.autos = (f, nacht) => { U.flotte = f; un.uAA.value = f.uA; un.uAB.value = f.uB; un.uAR.value = f.uBr.value; un.uAn.value = nacht > .1 ? nacht : 0; };
  // Straßenlaternen: ihr Licht liegt als weiche Karte über der Stadt (0,5 m je Punkt), einmal beim Laden gerechnet
  U.laternen = (L, x0, z0, w, d) => {
    const n = Math.round(w * 2), m = Math.round(d * 2), a = new Float32Array(n * m); for (const [x, y, z] of L) { const R = 9.5, h = Math.max(2.4, y - .1); for (let j = Math.max(0, Math.floor((z - R - z0) * 2)); j < Math.min(m, (z + R - z0) * 2); j++) for (let i = Math.max(0, Math.floor((x - R - x0) * 2)); i < Math.min(n, (x + R - x0) * 2); i++) { const u = (i + .5) / 2 + x0 - x, v = (j + .5) / 2 + z0 - z, q = u * u + v * v, c = h / Math.sqrt(q + h * h); a[j * n + i] += c ** 4 * Math.max(0, 1 - q / (R * R)); } }
    const b = new Uint8Array(n * m * 4); for (let i = 0; i < n * m; i++) { b[i * 4] = Math.min(255, a[i] * 170); b[i * 4 + 3] = 255; } const t = new T.DataTexture(b, n, m); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; un.uLa.value = t; un.uLr.value.set(x0, z0, w, d); };
  U.LICHTKEGEL = `uniform sampler2D uLa;uniform vec4 uLr;uniform vec4 uAA[7],uAB[7];uniform float uAR[7],uAn;
    vec3 kegel(vec3 w,vec3 n){ vec3 s=vec3(0.); if(uAn<.05)return s; vec2 lq=(w.xz-uLr.xy)/uLr.zw; if(lq.x>0.&&lq.y>0.&&lq.x<1.&&lq.y<1.)s=vec3(1.,.66,.32)*texture2D(uLa,lq).r*.62*smoothstep(5.2,2.2,w.y)*mix(.75,1.,clamp(n.y,0.,1.));
      for(int i=0;i<7;i++){ vec2 d=w.xz-uAA[i].xz; if(dot(d,d)>484.)continue; vec2 f=vec2(sin(uAA[i].w),cos(uAA[i].w)); float l=dot(d,f),c=dot(d,vec2(f.y,-f.x)),v=l-1.8,k=clamp(1.-uAB[i].z*7.,.55,1.5);
        if(v>0.){ float b=.42+v*.25,p=(c-.52)/b,q=(c+.52)/b,r=smoothstep(.1,2.6,v)*exp(-v*.16/k)*smoothstep(21.,10.,v),wand=mix(1.,2.2*max(0.,-dot(n.xz,f)),clamp(1.-n.y,0.,1.));
          s+=vec3(1.,.87,.64)*(exp(-p*p)+exp(-q*q)+.12*exp(-c*c/(b*b*7.)))*r*wand*smoothstep(1.7+v*.03,.45,w.y); }
        float u=-l-1.75; if(u>0.&&u<7.)s+=vec3(1.,.045,.03)*exp(-u*.9-c*c*.7)*smoothstep(1.5,.3,w.y)*(.1+.5*uAR[i]); }
      return s*uAn; }\n`;

  U.stoff = (m, art, o = {}) => {
    const f0 = m.onBeforeCompile, k0 = m.customProgramCacheKey; m.customProgramCacheKey = () => k0() + '|ultra'; if (art == 'leaf') return m;
    m.onBeforeCompile = (s, r) => {
      f0(s, r); Object.assign(s.uniforms, un); let f = s.fragmentShader; const tausch = (a, b) => { const q = f.replace(a, b); if (q == f) console.error('Ultra Stadt: Stelle fehlt', art, String(a).slice(0, 60)); f = q; };
      // hh() und nn() stehen im Kopf des Spiels, der eigene Kopf kommt danach
      tausch(/(vec3 tg\(float l)/, '//KOPF\n$1'); f = f.replace('//KOPF\n', '\n' + KOPF + U.LICHTKEGEL);
      if (ECHT && art == 'ground') tausch('diffuseColor.rgb=mix(diffuseColor.rgb,c,uTex);g=mix(g,gg,uTex);', BODEN + 'diffuseColor.rgb=mix(diffuseColor.rgb,c,uTex);g=mix(g,gg,uTex);');
      if (ECHT && art == 'land') tausch('diffuseColor.rgb*=mix(vec3(1.),m,uTex);}', 'diffuseColor.rgb*=mix(vec3(1.),m,uTex);}' + LAND);
      if (ECHT) f = f.replaceAll('vec3(.93,.965,1.)', 'vec3(.80,.845,.92)').replaceAll('vec3(.95,.975,1.)', 'vec3(.82,.865,.93)'); // Schnee: hell, aber mit Zeichnung statt überstrahlt
      f = f.replace('.b*uTex;diffuseColor.rgb*=mix', '.b*uTex*.12;diffuseColor.rgb*=mix'); // gemalte Baumschatten: in Ultra werfen die Bäume echte
      if (ECHT) f = f.replace('diffuseColor.rgb*=.97*mix(vec3(1.),vec3(.74,.78,.9),cl(vW.xz));', 'diffuseColor.rgb*=mix(vec3(1.),vec3(.86,.88,.94),cl(vW.xz));');
      tausch('#include <lights_physical_fragment>', (art == 'sea' ? WASSER : ECHT && art != 'ground' ? HAUS + SCHNEE : '') + SCHLUSS(art) + '#include <lights_physical_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*kegel(vW,vNn)*3.2;'); s.fragmentShader = f;
    }; return m;
  };

  // ---------- Bäume ----------
  U.ATLAS = ECHT ? 4096 : 1024;
  U.baeume = () => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = U.DIR + 'baeume.webp'; }); if (!ECHT) U.baeume = null;
  // Echte Baumschatten: im Schattenbild dreht sich die Fläche zur Sonne, sonst gleiche Rechnung wie im Bild
  U.baum = (mesh, u) => {
    const d = new T.ShaderMaterial({ roh: 1, uniforms: { t0: u.t0 }, vertexShader: `attribute vec4 iA,iB;varying vec2 vQ;varying float vC;
      void main(){vec3 cR=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),cU=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]),cD=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);vec2 q=position.xy;float sz=iA.w;vQ=vec2(iB.w>.5?-q.x:q.x,q.y);vC=iB.x;
        vec3 p=iA.xyz+cR*q.x*sz+cU*(q.y*mix(1.,cU.y/.707,.45)-.02)*sz-cD*(.25+sz*.16);gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(p,1.);}`,
      fragmentShader: `#include <packing>\nuniform sampler2D t0;varying vec2 vQ;varying float vC;void main(){float ce=floor(vC+.5);vec2 uv=vec2((mod(ce,4.)+.5+clamp(vQ.x,-.497,.497))*.25,1.-(floor(ce*.25)+1.-clamp(vQ.y,.003,.997))*.25);if(texture2D(t0,uv).a<.4)discard;gl_FragColor=packDepthToRGBA(gl_FragCoord.z);}` });
    d.side = T.DoubleSide; mesh.customDepthMaterial = d; mesh.castShadow = true; mesh.material.shadowSide = T.DoubleSide;
  };
})();
