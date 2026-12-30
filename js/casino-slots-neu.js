/* Drei weitere Slots auf der Bühne von casino-slots.js: „Buch der Krypta“ (ausgelostes Symbol wächst über ganze Walzen), „Falkenauge“ (Falke breitet sich aus und wertet Tafeln auf), „Mondfahrt“ (Raketen fliegen Walze für Walze nach links).
   Jeder Eintrag in ART beschreibt Aussehen und Farben, neu(X) baut die Besonderheiten: runde(r) zeigt eine fertige Runde und gibt den Gewinn zurück, landung(q, s, Walze, Reihe) meldet Symbole beim Einrasten (true = erledigt),
   haus(...) Zusätze am Rahmen, platz() nach Größenänderung, ruhe(r) Linien für den Leerlauf. X sind die Helfer aus casino-slots.js, Regeln in mod-casino.js. Klänge heißen wie in ton.js ohne „ca_“ */
(() => {
  const B = window.CasinoSlots, K = window.Casino3D, C = window.Casino; if (!B || !K || !C) return;
  const { T, PI, rnd, mix, pick, vec, HELL, ADD, sm, stoff, text, TXM, flach } = K;
  const NULLEN = [0, 1, 2, 3, 4].map(() => [0, 0, 0]), wS = l => l.reduce((a, q) => a + q.w, 0), mal = v => `${String(+v.toFixed(2)).replace('.', ',')}×`, GOLD = ['#ffd23f', '#fff1b8', '#ff9d2e'];
  const zellenMit = (X, s) => { const z = []; for (let c = 0; c < 5; c++) for (let r = 0; r < 3; r++) if (X.sy(c, r).s == s) z.push([c, r]); return z; };
  const lauter = q => { q.los = 1; q.U.uKl.value = 99; return q; };
  // Freispielsymbole zahlen auch selbst
  async function streu(X, s, w, bis) { if (!w) return; const z = zellenMit(X, s); for (const [c, r] of z) { const q = X.sy(c, r); X.schein(q, 1.1, .15); X.glanz(q, .6); X.S.tw(.6, k => { q.puls = Math.sin(k * PI) * 1.2; }, 'lin'); } X.sfx('muenze', 2); X.hud.win(bis, .4); await X.S.wait(X.turbo ? .3 : .6); }
  async function ende(X, w, titel = 'Freispiele beendet') { X.normal(); X.hud.frei(null); X.aufraeumen(); X.frei = null; X.gew = null; X.sfx('bilanz'); await X.hud.banner(titel, null, 1.4, w); X.stimmung(0); }
  // Dunkler Schleier vor den Walzen, damit davor etwas wirken kann
  const schleier = X => { const m = new T.Mesh(flach, sm({ ...ADD, depthTest: false, vertexShader: 'varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 vU;uniform float uO;uniform vec3 uC;void main(){float d=length(vU);gl_FragColor=vec4(uC*exp(-d*d*2.2)*.5*uO,.80*uO);}', uniforms: { uO: { value: 0 }, uC: { value: vec(X.A.bg) } } })); m.renderOrder = 55; m.visible = false; X.innen.add(m); return { zu(k, d = .3) { const a = m.material.uniforms.uO, v = a.value; m.visible = true; m.scale.set(5.12, 3 * X.CH + .1, 1); m.position.z = .2; return X.S.tw(d, t => { a.value = mix(v, k, t); m.visible = a.value > .01; }); } }; };
  const lichter = (X, farbe) => [0, 1, 2, 3, 4].map(c => { const m = X.licht(2, farbe, X.S); m.renderOrder = 5; X.innen.add(m); return { m, an(k = 1) { const u = m.material.uniforms.uK, v = u.value; m.visible = true; m.position.set(X.xv(c), 0, -.1); m.scale.set(1, 3 * X.CH, 1); return X.S.tw(.25, t => { u.value = mix(v, k, t); m.visible = u.value > .01; }); } }; });

  // ================= Buch der Krypta =================
  const NAMEN = ['', 'Forscherin', 'Goldmaske', 'Schakal', 'Skarabäus', 'Ass', 'König', 'Dame', 'Bube', 'Zehn'];
  function buch(X) {
    const { S, hud, sfx } = X, sl = schleier(X), li = lichter(X, '#ffb84a'), fack = [-1, 1].map(s => { const q = lauter(X.hol(11)); q.seite = s; q.ord = 8; q.gr = .78; if (s < 0) q.sp = 1; return q; });
    const platz = () => fack.forEach(q => { q.x = q.seite * 2.79; q.y = 1.5 * X.CH + .42; q.rz = -q.seite * .06; }); platz();
    let t0 = 0; S.jeden((_, d) => { if ((t0 -= d) > 0) return; t0 = S.low ? .11 : .05; for (const q of fack) { const [x, y] = X.ort({ x: q.x - .03, y: q.y + .22, z: .2 }); S.add({ x: x + rnd(-3, 3), y, vx: rnd(-9, 9), vy: rnd(-70, -30) * S.u(), dr: .6, z: rnd(9, 19) * S.u(), l: rnd(.25, .6), k: 1, c: S.F(X.frei ? pick(['#4fe08a', '#b8ffcf']) : pick(['#ffb03a', '#ff7a2a', '#ffe28a'])) }); } });
    // Das Buch geht auf, Seiten blättern, darüber laufen die Symbole durch, bis eins stehen bleibt
    async function auswahl(s) {
      const b = lauter(X.hol(10)), k = lauter(X.hol(1 + Math.floor(rnd(9)))), CH = X.CH, seiten = []; b.ord = 40; k.ord = 44; b.y = -.62 * CH; b.z = .7; b.gr = 0; k.y = .55 * CH; k.z = 1; k.gr = 0; sl.zu(1, .4); X.schein(b, 1.3, .4); await S.tw(.5, t => { b.gr = 3.3 * t; }, 'back'); sfx('blaettern'); S.tw(.3, t => { k.gr = 1.5 * t; }, 'back');
      const blatt = d => { const g = new T.Group(), m = new T.Mesh(flach, sm({ ...ADD, side: T.DoubleSide, depthTest: false, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: HELL + 'varying vec2 vU;uniform float uK;void main(){float z=step(.5,fract(vU.y*9.))*step(.14,vU.x)*step(vU.x,.86)*step(.12,vU.y)*step(vU.y,.9);vec3 c=mix(vec3(1.,.86,.56),vec3(.72,.50,.26),z*.35)*(.55+.6*uK)*(.75+.3*vU.x);gl_FragColor=vec4(hell(c),1.);}', uniforms: { uK: { value: 1 } } })); m.scale.set(1.28, .98, 1); m.position.x = .66; g.position.set(0, b.y + .1, .95); g.rotation.x = -.5; m.renderOrder = 62; g.add(m); X.innen.add(g); seiten.push(g); return S.tw(d, t => { m.rotation.y = 0; g.rotation.y = -t * PI; m.material.uniforms.uK.value = Math.abs(Math.cos(t * PI)) * .8 + .3; }, 'io').then(() => { X.innen.remove(g); m.material.dispose(); }); };
      let vor = 0; const n = X.turbo ? 9 : 15; for (let i = 0; i < n; i++) { let z = i == n - 1 ? s : 1 + Math.floor(rnd(9)); if (z == vor || i == n - 2 && z == s) z = z % 9 + 1; if (i == n - 2 && z == s) z = z % 9 + 1; vor = z; k.setz(i == n - 1 ? s : z); S.tw(.12, t => { k.puls = Math.sin(t * PI) * .7; }, 'lin'); if (i < n - 2) blatt(.34); const [x, y] = X.ort(k); S.funk(x, y, 3, '#ffd98a', 160); await S.wait(.07 + .3 * (i / n) ** 3); }
      sfx('auswahl'); X.buzz(50); S.blitz(.8); S.beben(.7); const [x, y] = X.ort(k); S.ring(x, y, '#fff1b8', 460, .7); S.split(x, y, 26, [...GOLD, X.A.farb[s]], 620); S.funk(x, y, 34, [X.A.farb[s], '#ffd23f'], 560); X.schein(k, 1.5, .15); X.glanz(k, .8); X.drehung(k, .9, 1); S.tw(.45, t => { k.gr = 1.5 + .9 * t; k.y = mix(.55 * CH, .35 * CH, t); }, 'back');
      await hud.titel(NAMEN[s], 'ist dein Sondersymbol und wächst über ganze Walzen', X.turbo ? 1.3 : 2.1); hud.sonder(s); sl.zu(0, .35); X.schein(b, 0, .3); await S.tw(.35, t => { b.gr = 3.3 * (1 - t); k.gr = 2.4 * (1 - t); k.y = mix(.35, 1.9, t) * CH; }, 'in'); b.weg(); k.weg();
    }
    async function wachsen(q, s, vor) { // auf jeder Walze mit dem Sondersymbol füllt es alle drei Felder
      X.aufraeumen(.12); await S.wait(X.turbo ? .1 : .25); const z = [], F = X.A.farb[s];
      for (let c = 0; c < 5; c++) if (!q.wa.includes(c)) for (let r = 0; r < 3; r++) X.grau(X.sy(c, r), 1);
      for (const c of q.wa) { sfx('wachsen', q.wa.indexOf(c)); li[c].an(1); const da = [0, 1, 2].filter(r => q.f[c][r] == s), von = da[0]; for (const r of da) { const y = X.sy(c, r); X.schein(y, 1.1, .15); X.glanz(y, .6); S.tw(.45, k => { y.puls = Math.sin(k * PI) * 1.5; }, 'lin'); }
        for (let r = 0; r < 3; r++) { z.push([c, r]); if (da.includes(r)) continue; const y = X.sy(c, r), nah = da.reduce((a, b) => Math.abs(b - r) < Math.abs(a - r) ? b : a, von); S.tw(.13, k => { y.U.uO.value = 1 - k; y.gr = 1 - k * .5; }).then(() => { y.setz(s); X.schein(y, .9, .2); return S.tw(.32, k => { y.U.uO.value = Math.min(1, k * 1.6); y.gr = .45 + .55 * k; y.y = mix(X.yv(nah), X.yv(r), k); }, 'back'); }).then(() => { y.gr = 1; y.y = X.yv(r); y.U.uO.value = 1; }); }
        const [x, y] = X.ort({ x: X.xv(c), y: 0, z: 0 }); S.funk(x, y, 16, [F, '#ffd23f'], 420); S.beben(.25); X.buzz(16); await S.wait(X.turbo ? .14 : .3); }
      await S.wait(.35); X.lampen = 1.6; X.rahmenAn(z, F); X.feiern(z, '', q.ww >= 20); sfx('linie', q.wa.length - 1); S.blitz(.3 + q.wa.length * .1); hud.win(vor + q.ww, .8); hud.zeile(`${NAMEN[s]} auf allen 10 Linien`); X.flug(text(`+${mal(q.ww)}`, { f: '#ffffff', g: '#ffe28a', r: '#3a2206' }), { x: 0, y: 0 }, X.lochA(), .6, .7); await S.wait(X.turbo ? .7 : 1.4); X.rahmenAus(); q.wa.forEach(c => li[c].an(0));
    }
    async function frei(r, vor) {
      await X.einstieg(zellenMit(X, 0), `${r.frei.n} Freispiele`, 'Das Buch sucht dein Sondersymbol aus'); X.frei = r.frei; X.gew = C.BU.fw; await auswahl(r.frei.s); let ges = vor, tot = r.frei.n;
      for (let i = 0; i < r.frei.d.length; i++) { X.normal();
        const q = r.frei.d[i]; hud.frei(i + 1, tot); X.aufraeumen(.1); await X.dreh(q.f, NULLEN); if (q.l.length) { await X.linien(q.l, ges); ges += wS(q.l); } if (q.scw) { ges += q.scw; await streu(X, 0, q.scw, ges); } if (q.wa) { await wachsen(q, r.frei.s, ges); ges += q.ww; }
        if (q.plus) { tot += q.plus; hud.frei(i + 1, tot); S.blitz(.8); S.konf(S.W / 2, S.H * .55, 60, GOLD, 900); sfx('frei'); await hud.banner(`+${q.plus} Freispiele`, 'Drei Bücher', 1.5); } await S.wait(X.turbo ? .1 : .28);
      } hud.sonder(null); await ende(X, r.frei.w); return ges;
    }
    return { platz, landung: () => false, ruhe: r => r.frei ? [] : r.l,
      async runde(r) { let w = 0; await X.dreh(r.f, NULLEN); if (r.l.length) { await X.linien(r.l); w = wS(r.l); } if (r.scw) { w += r.scw; await streu(X, 0, r.scw, w); } return r.frei ? frei(r, w) : w; } };
  }

  // ================= Falkenauge =================
  const TAFEL = { 2: 'Auge', 3: 'Kobra', 4: 'Ankh', 5: 'Lotus', 6: 'Krummstab' };
  function falke(X) {
    const { S, hud, sfx, ersatz } = X, li = lichter(X, '#ffd76a'), L = []; // L stehende Falken
    const mass = q => { const h = Math.min(3 * X.CH * .98, 1.22 * 1024 / 392); q.sk = [h * 392 / 1024, h]; };
    async function wachse(c, r) {
      const u = [0, 1, 2].map(k => X.sy(c, k)), q = lauter(X.hol(0, 0, 0, true)); q.ord = 6; q.c = c; q.x = X.xv(c); q.y = X.yv(r); q.z = .1; mass(q); q.gr = .3; q.U.uO.value = 0; L.push(q); [0, 1, 2].forEach(k => ersatz.set(c * 3 + k, q)); sfx('fluegel', c); li[c].an(1); const [x, y] = X.ort(q); S.ring(x, y, '#fff1b8', 330, .5); S.split(x, y, 18, ['#ffd23f', '#3fd0c8', '#2f6fe0'], 520); S.funk(x, y, 26, ['#ffd23f', '#7af0e4'], 480); X.schein(q, .7, .3);
      S.tw(.25, k => { u.forEach(p => { p.U.uO.value = 1 - k; }); }); const y0 = q.y; await S.tw(X.turbo ? .35 : .6, (k, t) => { q.gr = .3 + .7 * k; q.y = mix(y0, 0, Math.min(1, t * 1.6)); q.U.uO.value = Math.min(1, t * 3); q.ry = (1 - t) * (1 - t) * 1.1; }, 'back'); q.gr = 1; q.y = 0; q.ry = 0; u.forEach(p => { p.U.uO.value = 0; }); S.beben(.6); X.buzz(26); X.glanz(q, .8); li[c].an(.55);
    }
    const raus = () => { ersatz.clear(); for (const q of L.splice(0)) { li[q.c].an(0); const y0 = q.y; S.tw(.32, k => { q.y = y0 - k * 4.6; q.U.uO.value = 1 - k; }, 'in').then(() => q.weg()); } };
    async function dreh(q) { raus(); await X.dreh(q.f, NULLEN); if (q.vo.length) { await S.wait(X.turbo ? .02 : .12); await Promise.all(q.vo.map((c, i) => S.wait(i * (X.turbo ? .08 : .22)).then(() => wachse(c, q.f[c].indexOf(0))))); await S.wait(X.turbo ? .02 : .15); } }
    const gewichte = st => C.FA.w[2].map((v, i) => { const k = C.FA.leiter.indexOf(i); return i == 0 ? C.FA.ff : k >= 0 && k < st ? 0 : k == st && k > 0 ? v + C.FA.leiter.slice(0, st).reduce((a, j) => a + C.FA.w[2][j], 0) : v; });
    async function aufwerten(q) { // die unterste Tafel wird zur nächsthöheren, auch die im Bild
      for (let i = q.st + 1; i <= q.nach; i++) { const neu = C.FA.leiter[i], alt = C.FA.leiter.slice(0, i); X.aufraeumen(.1); sfx('aufstieg', i); hud.leiter(i); X.gew = gewichte(i); S.blitz(.4); for (let c = 0; c < 5; c++) for (let r = 0; r < 3; r++) { const y = X.sy(c, r); if (!alt.includes(y.s) || y.sk) continue; X.schein(y, 1.2, .15); X.drehung(y, .6); S.wait(.3).then(() => { y.setz(neu); const [a, b] = X.ort(y); S.funk(a, b, 12, [X.A.farb[neu], '#ffd23f'], 330); S.ring(a, b, X.A.farb[neu], 190); }); } await S.wait(X.turbo ? .5 : .85); }
    }
    async function frei(r, vor) {
      await X.einstieg(zellenMit(X, 1), `${r.frei.n} Freispiele`, 'Jeder Falke wertet deine Tafeln auf', 'tor'); X.frei = r.frei; let ges = vor, tot = r.frei.n; hud.leiter(0); X.gew = gewichte(0);
      for (let i = 0; i < r.frei.d.length; i++) { X.normal();
        const q = r.frei.d[i]; hud.frei(i + 1, tot); X.aufraeumen(.1); await dreh(q); if (q.l.length) { await X.linien(q.l, ges); ges += wS(q.l); } if (q.scw) { ges += q.scw; await streu(X, 1, q.scw, ges); }
        if (q.nach > q.st) await aufwerten(q); const p = C.FA.plus[q.vo.length]; if (p) { const t = text(`+${p}`, { f: '#ffffff', g: '#8ff0e4', r: '#0a3a4a' }); await Promise.all(L.map(s => X.flug(t, s, { x: -2, y: 1.5 * X.CH + .5 }, .4, .6))); tot += p; hud.frei(i + 1, tot); sfx('sammel', p); }
        if (q.sc > 2) { tot += C.FA.frei; hud.frei(i + 1, tot); S.blitz(.8); S.konf(S.W / 2, S.H * .55, 60, GOLD, 900); sfx('tor'); await hud.banner(`+${C.FA.frei} Freispiele`, 'Die Tore stehen offen', 1.5); } await S.wait(X.turbo ? .1 : .28);
      } hud.leiter(null); await ende(X, r.frei.w); return ges;
    }
    return { platz: () => L.forEach(mass), ruhe: r => r.frei ? [] : r.l,
      landung(q, s) { if (s != 0) return false; sfx('falke'); X.buzz(20); X.schein(q, 1.2, .12); X.glanz(q, .5); S.tw(.4, k => { q.puls = Math.sin(k * PI) * 1.3; }, 'lin'); const [x, y] = X.ort(q); S.funk(x, y, 18, ['#ffd23f', '#7af0e4'], 360); S.ring(x, y, '#ffe28a', 200); return true; },
      async runde(r) { let w = 0; await dreh(r); if (r.l.length) { await X.linien(r.l); w = wS(r.l); } if (r.scw) { w += r.scw; await streu(X, 1, r.scw, w); } return r.frei ? frei(r, w) : w; } };
  }

  // ================= Mondfahrt =================
  const HOEHE = ['Startrampe', 'Wolken', 'Umlaufbahn', 'Mond', 'Weltraum'], HF = ['#3fc8ff', '#7ab8ff', '#a07aff', '#ffc84a', '#ff5fd0'];
  function mond(X) {
    const { S, hud, sfx, ersatz } = X, R = []; let wandert = new Set(), hoehe = 0, sterne = 0; // R Raketen über den Walzen
    const spur = (q, n = 2) => { const [x, y] = X.ort({ x: q.x + .3 * q.gr, y: q.y - .32 * q.gr, z: q.z }); for (let i = n; i--;) S.add({ x: x + rnd(-5, 5), y: y + rnd(-5, 5), vx: rnd(40, 170) * S.u(), vy: rnd(40, 170) * S.u(), dr: 2.4, z: rnd(9, 24) * S.u(), l: rnd(.2, .5), k: 1, c: S.F(pick(['#5fd8ff', '#ffffff', '#ffb84a'])) }); };
    S.jeden((_, d) => { for (const q of R) if (q.fliegt) spur(q, S.low ? 1 : 2); if (X.frei && (sterne -= d) < 0) { sterne = (S.low ? .09 : .045) / (1 + hoehe * .4); S.add({ x: rnd(S.W), y: -10, vy: rnd(160, 380) * (1 + hoehe * .45) * S.u(), z: rnd(5, 13) * S.u(), l: 4, a: .8, k: pick([1, 2]), c: S.F(pick(['#ffffff', '#bfe8ff', HF[hoehe]])) }); } });
    const parke = (c, r, x) => { const u = X.sy(c, r); if (R.some(q => q.c == c && q.r == r)) { u.U.uO.value = 0; return; } const q = lauter(X.hol(0, x)); q.ord = 6; q.c = c; q.r = r; q.x = X.xv(c); q.y = X.yv(r); u.U.uO.value = 0; R.push(q); };
    const merke = () => { ersatz.clear(); for (const q of R) { X.walzen[q.c].l[q.r + 1].U.uO.value = 0; ersatz.set(q.c * 3 + q.r, q); } };
    const abflug = (l, laut = true) => { if (!l.length) return; if (laut) sfx('rakete'); for (const q of l) { const i = R.indexOf(q); if (i >= 0) R.splice(i, 1); q.fliegt = 1; const x0 = q.x, y0 = q.y; S.tw(.55, k => { q.x = x0 - k * 3.4; q.y = y0 + k * 1.5; q.z = k * .6; spur(q, 2); q.U.uO.value = Math.min(1, (1 - k) * 4); }, 'in').then(() => { q.fliegt = 0; q.weg(); }); } };
    const matrix = st => { const m = [0, 1, 2, 3, 4].map(() => [0, 0, 0]); for (const [c, r, x] of st.rk) m[c][r] = x; return m; };
    async function fahrt(q, vor) { // ein Dreh samt aller Weiterdrehs
      let ges = vor; for (let i = 0; i < q.s.length; i++) {
        const st = q.s[i]; wandert = new Set(); ersatz.clear();
        if (!i) { abflug(R.slice()); hud.fakt(null); await X.dreh(st.f, matrix(st)); }
        else { // Raketen zünden, heben ab und fliegen eine Walze weiter, darunter drehen die Walzen kostenlos
          X.aufraeumen(.1); abflug(R.filter(p => !p.c), false); for (const p of R) { wandert.add((p.c - 1) * 3 + p.r); X.schein(p, 1, .2); } sfx('zuendung'); X.buzz(20); const los = S.tw(X.turbo ? .2 : .45, k => { for (const p of R) { p.z = .45 * k; p.puls = k * .9; p.rz = Math.sin(k * 40 + p.r) * .05 * k; } }, 'lin'); for (const p of R) p.fliegt = 1; const lauf = X.dreh(st.f, matrix(st)); await los; sfx('rakete'); S.beben(.35);
          await Promise.all(R.map(p => { const x0 = p.x, x1 = X.xv(p.c - 1), y0 = X.yv(p.r); return S.tw(X.turbo ? .28 : .5, (k, t) => { p.x = mix(x0, x1, k); p.y = y0 + Math.sin(t * PI) * .34; p.rz = Math.sin(t * PI) * .2; }, 'io').then(() => { p.c--; p.y = y0; p.rz = 0; p.fliegt = 0; const x = st.rk.find(v => v[0] == p.c && v[1] == p.r)?.[2] || 1; p.setz(0, x); const [a, b] = X.ort(p); S.ring(a, b, '#8fe8ff', 230); S.funk(a, b, 14, ['#5fd8ff', '#ffffff'], 340); }); })); await lauf; S.tw(.25, k => { for (const p of R) { p.z = .45 * (1 - k); p.puls = .9 * (1 - k); } });
        }
        for (const [c, r, x] of st.rk) parke(c, r, x); merke(); if (st.x > 1) { hud.fakt(st.x); if (st.rk.length > 1 || i) sfx('faktor', st.x); }
        if (st.l.length) { if (st.x > 1) for (const p of R) { X.schein(p, 1.1, .15); X.flug(text(`×${p.v}`, { f: '#ffffff', g: '#8fe8ff', r: '#0a2a5a' }), p, X.lochA(), X.turbo ? .25 : .45, .5); } await X.linien(st.l, ges, st.x); ges += st.w; } if (i + 1 < q.s.length) await S.wait(X.turbo ? .12 : .35);
      } return ges;
    }
    async function frei(r, vor) {
      await X.einstieg(zellenMit(X, 1), `${r.frei.n} Freiflüge`, `Je ${C.MO.hoch} Raketen geht es eine Höhe weiter`); X.frei = r.frei; hoehe = 0; let ges = vor, tot = r.frei.n; hud.hoehe(HOEHE[0], 0); X.gew = C.MO.w[2].map((v, i) => i ? v : C.MO.fr); const farbe = S.bg.uC.value;
      for (let i = 0; i < r.frei.d.length; i++) { X.normal();
        const q = r.frei.d[i]; hud.frei(i + 1, tot); X.aufraeumen(.1); ges = await fahrt(q, ges); if (q.scw) { ges += q.scw; await streu(X, 1, q.scw, ges); } hud.hoehe(HOEHE[q.h], q.nach >= C.MO.stufen ? C.MO.hoch : q.nach > q.h ? C.MO.hoch : q.rak % C.MO.hoch);
        if (q.nach > q.h) { hoehe = q.nach; tot += (q.nach - q.h) * C.MO.plus; hud.frei(i + 1, tot); hud.hoehe(HOEHE[hoehe], hoehe >= C.MO.stufen ? C.MO.hoch : q.rak % C.MO.hoch); sfx('hoehe', hoehe); S.blitz(.9); S.beben(.8); X.buzz(40); const a = farbe.clone(), b = vec(HF[hoehe]); S.tw(1.2, k => { farbe.lerpVectors(a, b, k); }); for (let j = 0; j < (S.low ? 14 : 34); j++) S.add({ x: rnd(S.W), y: rnd(-S.H * .4, 0), vy: rnd(900, 1700) * S.u(), z: rnd(8, 18) * S.u(), l: 1.3, k: 2, c: S.F(pick(['#ffffff', HF[hoehe]])) }); X.aufraeumen(.1); await hud.banner(`Höhe: ${HOEHE[hoehe]}`, `+${(q.nach - q.h) * C.MO.plus} Freiflüge, neue Raketen starten mit ×${hoehe + 1}`, X.turbo ? 1.4 : 2); }
        if (q.sc > 2) { tot += C.MO.frei; hud.frei(i + 1, tot); sfx('frei'); S.blitz(.8); await hud.banner(`+${C.MO.frei} Freiflüge`, 'Drei Monde', 1.5); } await S.wait(X.turbo ? .1 : .28);
      } hud.hoehe(null); hud.fakt(null); hoehe = 0; await ende(X, r.frei.w, 'Mission beendet'); const a = farbe.clone(), b = vec(X.A.bg); S.tw(1, k => { farbe.lerpVectors(a, b, k); }); return ges;
    }
    return { platz: () => R.forEach(q => { q.y = X.yv(q.r); }), ruhe: r => { if (r.frei) return []; const s = r.s[r.s.length - 1]; return s.l.map(q => ({ ...q, w: q.w * s.x })); },
      landung(q, s, c, r) { if (wandert.has(c * 3 + r)) { q.U.uO.value = 0; return true; } if (s != 0) return false; sfx('rakete'); X.buzz(20); X.schein(q, 1.1, .12); X.glanz(q, .5); S.tw(.4, k => { q.puls = Math.sin(k * PI) * 1.2; }, 'lin'); const [x, y] = X.ort(q); S.funk(x, y, 18, ['#5fd8ff', '#ffffff'], 360); S.ring(x, y, '#8fe8ff', 200); return true; },
      async runde(r) { let w = await fahrt(r, 0); if (r.scw) { w += r.scw; await streu(X, 1, r.scw, w); } return r.frei ? frei(r, w) : w; } };
  }

  Object.assign(B.ART, {
    buch: { farb: ['#ffd23f', '#5fd08a', '#ffd76a', '#7ae08a', '#4fe07a', '#ff5a5a', '#c07aff', '#4fe07a', '#5a9aff', '#ff9a3c', '#ffe28a', '#7aff9a'], walzen: 1, sc: 0, scTon: 'buch', selten: [0], w: () => C.BU.w[1], joker: '#ffc84a', bg: '#3fd07a', licht: [.52, .47, .40], rand: '#c89a5a', randO: { me: .35, gl: .5, art: 2 }, kante: '#ffc548', lack: ['#1d3a2a', '#07180f'], feld: '#4a3a2a', linie: '#e0a04a', birnen: ['#a8ffc4', '#3fe07a'], start: [[7, 3, 5], [4, 0, 9], [1, 6, 2], [8, 0, 4], [5, 2, 7]], neu: buch },
    falke: { farb: ['#ffd23f', '#ffc05a', '#3fd0c8', '#ffb83a', '#3fd8d0', '#5a9aff', '#5a7aff', '#ff5a5a', '#b87aff', '#4fe07a', '#5a9aff', '#ff9a3c'], walzen: 1, sc: 1, selten: [0, 1], w: () => C.FA.w[1], joker: '#ffd24a', bg: '#ffc04a', licht: [.60, .55, .50], rand: '#ffbe3a', kante: '#ffd976', lack: ['#123f8a', '#061a44'], feld: '#1f4a5e', linie: '#ffd070', birnen: ['#a8fff4', '#2fd8cc'], bilder: ['falke-saeule', 'falke-saeule-hoehe'], start: [[7, 4, 9], [2, 11, 5], [8, 0, 3], [6, 10, 2], [9, 1, 7]], neu: falke },
    mond: { farb: ['#5fd8ff', '#ffe08a', '#ffc87a', '#6fe07a', '#7fe8ff', '#ffc83a', '#ffd23f', '#ffb45a', '#5ab0ff', '#ff7a4a', '#a8ecff', '#c07aff'], walzen: 1, sc: 1, scTon: 'mond', selten: [0, 1], w: () => C.MO.w[2], joker: '#5fd8ff', bg: '#3fc8ff', licht: [.46, .50, .64], rand: '#c4cede', kante: '#ffcf5a', lack: ['#13234e', '#070f2a'], feld: '#26356a', linie: '#5fd0ff', neon: ['#3fd0ff', '#ffc84a'], start: [[8, 5, 10], [3, 11, 6], [9, 2, 7], [4, 0, 8], [7, 1, 9]], swert: [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 1, 0], [0, 0, 0]], neu: mond },
  });
})();
