/* Ultra: das Fusionskraftwerk im Bunkerraum als Tokamak. Ablauf und Bewegung (Baustelle, Aufstart, Betrieb) kommen aus js/rooms-b.js, hier werden nur die Körper ausgetauscht.
   U.fusion(q): q = root.userData.teile. Maße wie dort: Plasmaring mit Radius TR in Höhe TY, Fundament bis Radius 3,4, Eckflächen bis 3,5. Einheit: 1 = 1 Meter. */
(() => {
  const T = THREE, U = Ultra, PI = Math.PI, ph = PI / 2, S = Math.sin, C = Math.cos, { modell, viele, flaeche, farbe, leucht, setz, quader, rund, walze, gruppe, an, schirm, leitung, druck, chrom, stahl, schwarz, weiss, scheibe, ring, palette, buendeln, kurse, konsole } = U.B;
  const TY = 2.05, TR = 1.75, N = 12, je = (n, f) => Array.from({ length: n }, (_, i) => f(i)), W = i => (i + .5) / N * PI * 2;
  const edel = farbe('#c3c9cc', .36, .35), gehaeuse = farbe('#9aa4ab', .42, .3), dunkel = farbe('#4a5259', .5, .3), kupfer = farbe('#cf7a45', .34, .45), wickel = farbe('#a8602f', .5, .25), isolier = farbe('#dfe3e4', .32, .3), gelb = farbe('#d0a52c', .6), rot = farbe('#a5302a', .55), kohle = farbe('#44474b', .7, .1), beton = () => flaeche('betonwand', { hell: 1.3 });
  const netz = (g, m, x = 0, y = 0, z = 0, o) => setz(new T.Mesh(g, m), x, y, z, o);
  // Drehkörper um die Hochachse, Umriss von unten außen nach oben, Normalen nach außen
  const dreh = (L, m, seg = 72) => netz(new T.LatheGeometry(L.map(p => new T.Vector2(...p)), seg), m);
  const reif = (R, b, h, m, y, seg = 96) => dreh([[R - b / 2, y - h / 2], [R + b / 2, y - h / 2], [R + b / 2, y + h / 2], [R - b / 2, y + h / 2], [R - b / 2, y - h / 2]].flatMap((p, i, a) => i && i < 4 ? [p, p] : [p]), m, seg);

  // ---------- Toroidalspule: D-Form, x zeigt nach außen ----------
  const dform = (k, n = 72) => je(n, i => { const a = i / n * 2 * PI; return new T.Vector2(Math.max(-.86 - k, .02 + (.93 + k) * C(a)), (1.17 + k) * S(a)); });
  const band = (a, b, tief, fase = .012) => { const s = new T.Shape(dform(b)); s.holes.push(new T.Path(dform(a))); const g = new T.ExtrudeGeometry(s, { depth: tief - 2 * fase, bevelEnabled: true, bevelThickness: fase, bevelSize: fase, bevelOffset: -fase, bevelSegments: 2, curveSegments: 8 }); g.translate(0, 0, -(tief - 2 * fase) / 2); return g; };
  const verein = L => { const P = [], O = [], I = [], v = new T.Vector3(), M = new T.Matrix3(); for (const [g, m] of L) { const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position, n = q.attributes.normal; m && M.getNormalMatrix(m); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); m && v.applyMatrix4(m); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i); m && v.applyMatrix3(M).normalize(); O.push(v.x, v.y, v.z); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(O, 3)); return g; };
  const lage = (x, y, z, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(1, 1, 1));
  let SP = null; const spule = () => SP || (SP = [
    [verein([[band(0, .2, .25)], [new T.BoxGeometry(.5, .16, .3), lage(.05, -1.43, 0)], [new T.BoxGeometry(.24, .26, .2), lage(.05, -1.6, 0)], [new T.BoxGeometry(.34, .1, .3), lage(-.1, 1.41, 0)]]), gehaeuse],
    [band(.055, .145, .3, .008), kupfer],
    [verein(je(26, i => { const a = -2.2 + i * 4.4 / 25, x = .02 + (.93 + .028) * C(a), y = (1.17 + .028) * S(a); return x > -.8 && [-1, 1].map(s => [new T.CylinderGeometry(.013, .013, .02, 8), lage(x, y, s * .13, ph)]); }).filter(Boolean).flat()), chrom]]);

  // ---------- Vakuumgefäß: untere Hälfte offen sichtbar, oben Sichtfenster ----------
  const schale = (r, a0, a1, m, innen, seg = 144) => { const n = 26, L = je(n + 1, i => { const a = a0 + (a1 - a0) * (innen ? n - i : i) / n; return [TR + C(a) * r, TY + S(a) * r]; }); return dreh(L, m, seg); };
  const fliesen = () => { const g = new T.BoxGeometry(.2, .02, .155), n = 66, z = 13, m = new T.InstancedMesh(g, kohle, n * z), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), s = new T.Vector3(); let k = 0; for (let j = 0; j < z; j++) for (let i = 0; i < n; i++) { const b = PI + .12 + (PI - .24) * (j + .5) / z, a = i / n * 2 * PI, R = TR + C(b) * .755; Q.setFromEuler(E.set(0, -a, b + ph, 'YXZ')); s.set(1, 1, R * 2 * PI / n / .155 * .93); m.setMatrixAt(k++, M.compose(P.set(C(a) * R, TY + S(b) * .755, S(a) * R), Q, s)); } m.receiveShadow = true; return m; };

  const sockel = () => { const g = gruppe(
    dreh([[3.02, .1], [3.02, .1], [3.06, .13], [3.06, .24], [3.02, .28], [3.02, .28], [0, .28]], dunkel, 96), reif(3.03, .03, .05, gelb, .3), dreh([[2.5, .28], [2.5, .28], [2.5, .42], [2.44, .46], [2.44, .46], [.9, .46]], gehaeuse, 96),
    je(48, i => { const a = i * PI / 24; return walze(.028, .028, .03, chrom, C(a) * 2.9, .28, S(a) * 2.9, { seg: 6 }); }), je(36, i => { const a = i * PI / 18 + .04; return walze(.022, .022, .03, chrom, C(a) * 2.3, .46, S(a) * 2.3, { seg: 6 }); }),
    // Stützen, Kühlrohre und Verteiler unter dem Gefäß
    je(12, i => { const a = i * PI / 6; return [walze(.07, .09, .72, edel, C(a) * TR, .46, S(a) * TR), leitung([[C(a) * 2.62, .28, S(a) * 2.62], [C(a) * 2.62, .85, S(a) * 2.62], [C(a) * 2.45, 1.2, S(a) * 2.45], [C(a) * 2.25, 1.42, S(a) * 2.25]], .038, i % 2 ? farbe('#2f5f86', .4, .4) : farbe('#a5402e', .4, .4))]; }), [2.62].map(R => ring(R, .06, isolier, 0, .5, 0, { rx: ph })), ring(1.2, .07, isolier, 0, .56, 0, { rx: ph }),
    // Gefäß mit Rippen und Rand
    schale(.84, PI, 2 * PI, edel), schale(.78, PI, 2 * PI, dunkel, 1), reif(TR + .81, .1, .05, gehaeuse, TY), reif(TR - .81, .1, .05, gehaeuse, TY), je(12, i => { const a = i * PI / 6, q = netz(new T.TorusGeometry(.86, .022, 8, 40, PI), gehaeuse); q.rotation.set(0, -a, 0); const h = gruppe(q); q.rotation.z = PI; q.rotation.y = 0; q.position.set(TR, 0, 0); h.position.y = TY; h.rotation.y = -a; return h; }),
    // Messstutzen nach außen, je zweiter mit Flansch und Leitung
    je(12, i => { const a = i * PI / 6, h = gruppe(walze(.12, .12, .5, edel, 0, -.25, 0), je(2, k => walze(.17, .17, .04, gehaeuse, 0, .2 + k * .045, 0)), je(8, k => walze(.013, .013, .11, chrom, C(k * PI / 4) * .145, .185, S(k * PI / 4) * .145, { seg: 6 })), i % 3 ? walze(.075, .075, .18, dunkel, 0, .28, 0) : scheibe(.1, .02, farbe('#0c1420', .06, .3), 0, .3, 0)); h.rotation.z = -ph; h.position.set(TR + .98, 0, 0); const k = gruppe(h); k.position.y = TY - .42; k.rotation.y = -a; return k; }),
    ecken());
    buendeln(g); g.add(fliesen()); return g; };

  // ---------- Technik in den Ecken: Heizstrahl, Kältebehälter, Schaltschränke ----------
  const ecken = () => { const L = 4.02, strahl = gruppe(walze(.4, .4, 1.15, isolier, 0, -.575, 0, { seg: 40 }), [-.575, -.2, .2, .575].map(y => walze(.45, .45, .05, gehaeuse, 0, y - .025, 0, { seg: 40 })), je(16, k => walze(.016, .016, .09, chrom, C(k * PI / 8) * .425, .53, S(k * PI / 8) * .425, { seg: 6 })), walze(.2, .32, .3, edel, 0, -.9, 0), walze(.2, .2, .5, edel, 0, -1.35, 0), walze(.3, .3, .2, dunkel, 0, .6, 0), [-.18, .18].map(k => walze(.05, .05, .3, kupfer, k, .78, 0))); strahl.rotation.z = -ph; strahl.position.set(L - .2, 1.62, 0);
    const nb = gruppe(strahl, [-.3, .35].map(k => [quader(.12, 1.1, .62, gehaeuse, L - .2 + k, .1, 0), quader(.3, .06, .8, dunkel, L - .2 + k, .1, 0)])); nb.rotation.y = -PI * 1.25; // Richtung (-x, -z)
    const tank = gruppe(walze(.42, .42, 1.55, isolier, 0, .42, 0, { seg: 44 }), [[.42, PI], [1.97, 0]].map(([y, r]) => { const k = netz(new T.SphereGeometry(.42, 40, 12, 0, 7, 0, ph), isolier, 0, y, 0, { rx: r }); k.scale.y = .42; return k; }), [.6, 1.2, 1.8].map(y => ring(.425, .014, gehaeuse, 0, y, 0, { rx: ph })), je(4, i => { const a = i * ph + .78; return walze(.03, .03, .45, stahl, C(a) * .34, 0, S(a) * .34); }), walze(.09, .09, .2, edel, 0, 2.1, 0), ring(.1, .012, rot, .2, 2.2, 0, { ry: ph }), scheibe(.07, .03, weiss, .15, 1.5, .4, { rx: ph })); an(tank, 2.82, 0, -2.82);
    const rohr = leitung([[2.82, 2.25, -2.82], [2.82, 2.55, -2.82], [2.5, 2.72, -2.5], [1.9, 2.72, -1.9], [1.72, 2.5, -1.72]], .075, isolier);
    const schrank = gruppe(je(2, i => { const x = (i - .5) * .82; return [rund(.8, 1.9, .55, .012, farbe('#d5d8d8', .45, .1), x, .1, 0), quader(.8, .1, .5, schwarz, x, 0, 0), rund(.7, 1.68, .012, .006, farbe('#c5cacb', .45, .1), x, .2, .28), quader(.02, .22, .03, dunkel, x + .28, 1, .3), rund(.34, .22, .01, .005, schwarz, x - .08, 1.45, .288), je(3, k => quader(.03, .012, .004, leucht(['#66e09a', '#66e09a', '#ffc45a'][k], 1.4), x - .18 + k * .07, 1.54, .295)), je(6, k => quader(.5, .012, .004, kohle, x, .32 + k * .035, .288))]; })); an(schrank, -2.8, 0, 2.95, 0);
    const kabel = [-.12, 0, .12].map((k, i) => leitung([[-2.5 + k, 1.95, 2.9], [-2.5 + k, 2.4, 2.85], [-2.25 + k * .6, 2.95, 2.25 + k * .6], [-1.55, 3.32 + i * .02, 1.55 + k]], .035, i == 1 ? farbe('#c06a28', .55) : schwarz));
    return [nb, tank, rohr, schrank, kabel]; };

  // ---------- Zentralspule ----------
  const mitte = () => buendeln(gruppe(walze(.62, .66, .16, gehaeuse, 0, .46, 0, { seg: 48 }), je(6, i => { const y = .66 + i * .5; return [dreh([[.44, y], [.44, y], [.47, y + .03], [.47, y + .41], [.44, y + .44], [.44, y + .44], [0, y + .44]], i % 2 ? wickel : kupfer, 48), je(7, k => ring(.471, .006, dunkel, 0, y + .06 + k * .053, 0, { rx: ph })), walze(.52, .52, .06, edel, 0, y - .06, 0, { seg: 48 })]; }), je(9, i => { const a = i * PI * 2 / 9; return setz(quader(.05, 3.05, .09, edel), C(a) * .525, 2.1, S(a) * .525, { ry: -a }); }), walze(.56, .56, .1, edel, 0, 3.62, 0, { seg: 48 }), walze(.4, .5, .16, gehaeuse, 0, 3.72, 0, { seg: 48 }), je(12, i => walze(.025, .025, .06, chrom, C(i * PI / 6) * .5, 3.72, S(i * PI / 6) * .5, { seg: 6 })), walze(.16, .16, .3, isolier, 0, 3.88, 0), walze(.24, .24, .05, gehaeuse, 0, 4.12, 0)));

  // ---------- Ringspulen, Deckelstern, Stromschienen ----------
  const spulenring = (R, y, b = .17, h = .2) => [reif(R, b, h, gehaeuse, y), reif(R, b + .02, h * .55, wickel, y), je(24, i => { const a = i * PI / 12; return setz(quader(b + .05, h + .04, .05, edel), C(a) * R, y, S(a) * R, { ry: -a }); })];
  const kaefig = () => buendeln(gruppe(spulenring(1.32, TY + 1.52), spulenring(2.62, TY + 1.03, .2, .22), spulenring(2.93, TY - .56, .15, .18), spulenring(2.72, TY - 1.12, .2, .22),
    je(N, i => { const a = W(i), g = gruppe(quader(1.05, .12, .1, edel, 1.1, TY + 1.53 - .06, 0), quader(.05, .32, .16, edel, 1.62, TY + 1.3, 0)); g.rotation.y = -a; return g; }),
    [-.14, 0, .14].map((k, i) => leitung([[-.45, 3.8, k], [-1.3, 3.86, k], [-2.1, 3.7, k], [-2.7, 3.14, k], [-3.6, 3.12, k]], .045, i == 1 ? farbe('#c06a28', .55) : schwarz)), je(3, i => { const a = i * PI * 2 / 3 + .5; return leitung([[C(a) * .2, 4.0, S(a) * .2], [C(a) * .7, 4.05, S(a) * .7], [C(a) * 1.25, 3.72, S(a) * 1.25]], .05, isolier); })));

  // ---------- Baustelle, solange noch nichts gebaut ist ----------
  const kegel = (x, z) => an(gruppe(quader(.34, .03, .34, schwarz, 0, 0, 0), walze(.035, .13, .5, farbe('#d8551f', .6), 0, .03, 0), walze(.075, .1, .1, weiss, 0, .22, 0), walze(.05, .062, .06, weiss, 0, .4, 0)), x, .1, z);
  const baustelle = () => { const B = .1, g = gruppe(
    walze(2.6, 2.6, .02, flaeche('beton', { hell: 2.2 }), 0, B, 0, { seg: 72 }), walze(.75, .8, .3, beton(), 0, B, 0, { seg: 48 }), walze(.62, .62, .03, edel, 0, .4, 0, { seg: 48 }), je(12, i => { const a = i * PI / 6; return [walze(.018, .018, .16, chrom, C(a) * .54, .4, S(a) * .54, { seg: 8 }), quader(.3, .03, .3, edel, C(a + .26) * TR, B + .02, S(a + .26) * TR, { ry: -a - .26 }), [-.1, .1].map(k => walze(.012, .012, .1, chrom, C(a + .26) * (TR + k), B + .03, S(a + .26) * (TR + k), { seg: 6 }))]; }),
    // Bewehrung am Rand, wo der Sockel hinkommt
    je(60, i => { const a = i * PI / 30; return walze(.009, .009, .42, wickel, C(a) * 2.8, B, S(a) * 2.8, { seg: 6 }); }), [.2, .34, .47].map(y => ring(2.8, .009, wickel, 0, y, 0, { rx: ph })),
    // Absperrung an den beiden offenen Seiten
    [[-2.6, 3.0, 1.3, 3.0], [3.0, 1.4, 3.0, -2.5]].map(([a, b, c, d]) => { const n = 2; return [je(n, i => { const t = (i + .5) / n, x = a + (c - a) * t, z = b + (d - b) * t, q = gruppe(je(9, k => quader(.2, .2, .025, k % 2 ? weiss : rot, (k - 4) * .2, .85, 0)), quader(1.8, .1, .02, farbe('#d8551f', .55), 0, .5, 0), [-.8, .8].map(k => [quader(.05, 1.0, .05, stahl, k, .05, -.03), quader(.12, .05, .5, schwarz, k, 0, -.03)])); return an(q, x, B, z, a == c ? ph : 0); })]; }),
    kegel(-2.7, -2.7), kegel(.5, -2.75),
    // Schild
    [-1, 1].map(k => quader(.07, 2.1, .07, stahl, -.3 + k * 1.0, B, -2.42)), rund(2.5, 1.2, .04, .03, weiss, -.3, 1.05, -2.36),
    // Erste Spule im Transportgestell, Kupferringe auf Palette
    (() => { const [a, b, c] = spule(), h = gruppe(netz(a[0], a[1]), netz(b[0], b[1]), netz(c[0], c[1])); h.children.forEach(m => m.geometry = uv(m.geometry.clone())); h.rotation.set(-ph + .0, 0, .5); h.position.set(-1.45, .62, .75); return h; })(), [[-2.2, .3], [-.8, 1.1], [-1.9, 1.35], [-1.1, .1]].map(([x, z]) => quader(.18, .34, .18, flaeche('altdielen', { hell: 1.4 }), x, B + .02, z))); buendeln(g);
    const s = druck(2.4, 1.1, (c, w, h) => { c.fillStyle = '#f3f2ee'; c.fillRect(0, 0, w, h); c.fillStyle = '#d0a52c'; c.fillRect(0, 0, w, h * .1); c.fillRect(0, h * .9, w, h * .1); c.fillStyle = '#22262b'; c.textAlign = 'center'; c.textBaseline = 'middle'; [['Hier entsteht das', .27, .13, 500], ['Fusionskraftwerk', .49, .19, 800], ['Strom für die ganze Anlage', .73, .11, 500]].forEach(([t, y, k, f]) => { c.font = `${f} ${h * k}px system-ui, sans-serif`; c.fillText(t, w / 2, h * y); }); }); s.position.set(-.3, 1.65, -2.33);
    const p = palette(2.0, -1.5, .4); p.position.y = B; g.add(s, p, buendeln(an(gruppe(je(4, i => ring(.36, .07, kupfer, 0, .22 + i * .145, 0, { rx: ph }))), 2.0, B, -1.5)), an(gruppe(modell('werkzeugwagen', 0, 0, 0, { s: .72 })), 1.7, B, 1.4, .5)); return g; };
  const uv = g => { if (!g.attributes.uv) g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; };

  // ---------- Bedienpult, die Anzeige (face) kommt aus dem Original ----------
  const pult = () => { const w = 1.62, s = new T.Shape([[-.3, 0], [.26, 0], [.3, .82], [.3, .86], [-.15, 1.11], [-.3, 1.11]].map(q => new T.Vector2(...q))), k = netz(new T.ExtrudeGeometry(s, { depth: w, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelOffset: -.012, bevelSegments: 2 }), farbe('#39424a', .45, .35), w / 2, 0, 0, { ry: -ph });
    const r = gruppe(rund(1.44, .52, .02, .02, schwarz, 0, -.26, 0)); r.position.set(0, .998, .066); r.rotation.x = -1.06; return buendeln(gruppe(k, r, quader(1.5, .5, .012, farbe('#2b3238', .5, .4), 0, .14, .292, { rx: .05 }), quader(1.66, .06, .6, schwarz, 0, 0, -.02), walze(.045, .045, .03, rot, .74, .93, .2), je(5, i => quader(.05, .02, .03, i < 3 ? leucht('#66e09a', 1) : leucht('#ffc45a', 1), -.6 + i * .09, .862, .29)))); };

  // ---------- Plasma: am Rand hell, innen durchsichtig, wie auf Aufnahmen echter Anlagen ----------
  const plasma = pl => {
    pl.core.geometry = new T.TorusGeometry(TR, .5, 28, 140); pl.halo.geometry = new T.TorusGeometry(TR, .74, 20, 96);
    const kopf = 'uniform float p,t;varying vec2 q;varying vec3 n,v;void main(){float f=abs(dot(normalize(n),normalize(v))),a=q.x*6.28318,b=q.y*6.28318;', add = { transparent: true, blending: T.AdditiveBlending, depthWrite: false };
    Object.assign(pl.core.material, add); pl.core.material.side = T.DoubleSide; pl.core.renderOrder = 2;
    pl.core.material.fragmentShader = kopf + 'float r=pow(1.-f,1.6),w=sin(b*2.+t*1.3)+.6*sin(a*4.-t*1.7),x=.5+.5*sin(a*3.+b*5.-t*6.+w),y=.5+.5*sin(a*7.-b*9.+t*8.-w);vec3 c=mix(vec3(1.,.2,.42),vec3(.62,.24,1.),.35+.35*sin(b+.6)+.2*x);c=c*(.09+1.3*r)*(.75+.35*x)+vec3(1.,.7,.85)*pow(y*x,4.)*.3*(1.-r);gl_FragColor=vec4(c*p*.95,1.);}';
    pl.halo.material.fragmentShader = kopf + 'float g=pow(f,2.6)*p*(.17+.03*sin(t*5.+a*3.));gl_FragColor=vec4(vec3(1.,.36,.62)*g,1.);}'; pl.core.material.needsUpdate = pl.halo.material.needsUpdate = true;
  };

  U.fusion = q => {
    const tausch = (alt, neu) => { alt.traverse(m => m !== alt && m.geometry && m.geometry.dispose()); alt.clear(); alt.add(neu); };
    tausch(q.site, baustelle()); tausch(q.base, sockel()); tausch(q.cage, kaefig()); tausch(q.column, mitte()); q.pult.remove(q.face); tausch(q.pult, pult()); q.pult.add(q.face);
    // Spulen übernehmen die Lagen der alten Exemplare
    for (const [g, m] of spule()) { const o = new T.InstancedMesh(g, m, q.coils.count); o.instanceMatrix = q.coils.instanceMatrix; o.frustumCulled = false; o.castShadow = o.receiveShadow = true; q.re.add(o); }
    q.coils.visible = q.coils.castShadow = false; for (const o of [q.ringUp, q.sparks, q.crown]) q.re.remove(o); plasma(q.pl); q.lamp.color.set('#ff9fc4'); q.wave.material.color.set('#5a4a56'); q.glow.material.color.set('#ff8fc0').multiplyScalar(.7);
  };
})();
