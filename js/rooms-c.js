/* Räume 8 und 10: Kleines Rechenzentrum und Etagen-Rechenzentrum. Werkzeuge aus rooms-b.js. */
(() => {
  const { MB, box, cyl, ball, torus, shape, at, panel, group, PI, H, G, F, GL, rng, range, live, geo, disc, KABEL, row, swarm, fans, pools, facet, ground, text, sign, room, screen, mug, desk, chair, plant, sofa, lamp, crate, pallet, barrel, cone, stripes, tube, walls, city } = RaumB;
  const T = THREE, D = new T.Object3D(), GLATT = { tex: 'glatt' }, SEITEN = [-1, 1], DUNKEL = '#3b454e', STAHL = '#aeb7be', GRAU = '#59646d', KUEHL = '#6d9ab3', HELL = '#e9ecee', LICHT = '#e8f5fb';

  // ---------- Bauteile (Ursprung am Boden, Vorderseite +z) ----------
  // Paneelwand entlang x mit Sockel, Fugen, Abdeckung und einer schmalen Lichtlinie
  const paneel = (len, h, a, y, b, ry, o = {}) => at(group(box(len, h, .2, o.c || '#eef1f3', 0, 0, -.1), box(len, .18, .02, o.sockel || DUNKEL, 0, 0, .01, GLATT), box(len + (o.ecke || 0), .1, .28, o.kappe || GRAU, -(o.ecke || 0) / 2, h, -.1, GLATT), o.licht === false ? null : box(len, .03, .025, LICHT, 0, h - .1, .015, G), range(Math.floor(len / 1.2), i => box(.018, h - .3, .01, '#cdd4d8', -len / 2 + (len % 1.2) / 2 + .6 + i * 1.2, .18, .003))), a, y, b, ry);
  // Stahltür mit Glasausschnitt, daneben Zutrittsleser
  const tuer = (o = {}) => () => { const w = o.w || 1.1; return group(box(w + .2, 2.36, .1, DUNKEL, 0, 0, .05, GLATT), box(w, 2.24, .05, o.c || '#8fa1ac', 0, .02, .1, GLATT), o.voll ? [box(.02, 2.24, .02, DUNKEL, 0, .02, .118, GLATT), SEITEN.map(k => box(.03, .5, .05, STAHL, k * .1, .85, .15, GLATT))] : [box(w * .5, .8, .02, '#24323c', 0, 1.2, .118, GLATT), box(.05, .05, .1, STAHL, w * .36, 1, .16, GLATT), box(.2, .03, .04, STAHL, w * .28, 1.01, .2, GLATT)], box(w - .1, .16, .015, STAHL, 0, .06, .128, GLATT),
    box(.13, .22, .05, '#1d252c', w / 2 + .3, 1.12, .03, GLATT), box(.07, .05, .01, '#86d6a8', w / 2 + .3, 1.25, .058, G), box(.08, .09, .01, '#4b5963', w / 2 + .3, 1.14, .058, GLATT), box(w + .1, .012, .6, GRAU, 0, 0, .42, GLATT)); };
  const loescher = () => group(cyl(.09, .09, .46, '#b8322a', 0, .3, .12, { seg: 16, ...GLATT }), ball(.09, '#b8322a', 0, .67, .12), cyl(.025, .03, .09, '#23282d', 0, .83, .12, { seg: 8 }), box(.13, .03, .04, '#23282d', .03, .9, .12), tube('#23282d', [[.03, .87, .14], [.13, .78, .15], [.13, .45, .15]], .012, {}), box(.1, .12, .004, '#f4f5f6', 0, .47, .211), box(.26, .04, .05, GRAU, 0, .36, .03, GLATT), box(.24, .24, .015, '#b8322a', 0, 1.35, .01, GLATT), cyl(.03, .03, .1, '#ffffff', -.01, 1.41, .02, { seg: 8 }), box(.06, .02, .005, '#ffffff', .02, 1.52, .02));
  const klima = MB.klima(KUEHL);
  // Kabeltrasse entlang x
  const bahn = (len, x, y, z, stuetz) => group([-.25, .25].map(k => box(len, .08, .03, STAHL, x, y, z + k)), range(Math.round(len / 1.05), i => box(.04, .025, .5, STAHL, x - len / 2 + .5 + i * 1.05, y, z)), ['#59646d', '#7f98a8', '#3f4a53', '#8fb0c0'].map((c, i) => cyl(.032, .032, len, c, x, y + .05 - len / 2, z - .15 + i * .1, { rz: H, seg: 6 })), stuetz.map(a => [box(.05, .62, .05, STAHL, a, y - .52, z + .25), box(.05, .62, .05, STAHL, a, y - .52, z - .25)]));
  // Doppelboden: 60er Platten, gelochte Platten nur in den Kaltgängen (kalt(x, z)), offene Schnittkante vorn und rechts
  const boden = (W, d, kalt, c1, c2, ck) => {
    const tc = new T.Color(), feld = [[], []]; for (let i = 0; i < W; i++) for (let k = 0; k < d; k++) { const a = .5 + i - W / 2, b = .5 + k - d / 2, q = kalt(a, b); feld[+!!q].push([a, b, q ? ck : (i + k) % 2 ? c1 : c2]); }
    const platten = feld.map((L, q) => { const g = q ? .97 : .8, m = new T.InstancedMesh(new T.PlaneGeometry(g, g).rotateX(-H), new T.MeshLambertMaterial(), L.length); m.userData.live = m.userData.boden = true; m.receiveShadow = true; L.forEach(([a, b, c], i) => { D.position.set(a, 0, b); D.rotation.set(0, 0, 0); D.scale.setScalar(.975 / g); D.updateMatrix(); m.setMatrixAt(i, D.matrix); m.setColorAt(i, tc.set(c)); }); return m; });
    return [...platten, box(W, .03, d, '#b3bcc3', 0, -.05, 0), box(W - .6, .7, d - .6, '#2a3239', -.3, -.8, -.3), box(W + .1, .2, d + .1, GRAU, 0, -1.05, 0), range(Math.round(W / 1.2) + 1, i => box(.08, .8, .08, '#c9cfd3', -W / 2 + .06 + i * (W - .12) / Math.round(W / 1.2), -.85, d / 2 - .07)), range(Math.round(d / 1.2) + 1, i => box(.08, .8, .08, '#c9cfd3', W / 2 - .07, -.85, -d / 2 + .1 + i * (d - .2) / Math.round(d / 1.2))), ['#7f98a8', '#59646d', '#aeb7be'].map((c, i) => [box(W - .1, .07, .07, c, 0, -.75 + i * .16, d / 2 - .24), box(.07, .07, d - .1, c, W / 2 - .24, -.75 + i * .16, 0)])];
  };
  const strich = (w, d, a, b) => box(w, .008, d, '#8fa9b8', a, .001, b);
  const platz = (seed, w = 2.3) => desk({ top: '#eef0f1', leg: DUNKEL, acc: '#8b9ca7', scr: '#9fd3ea', n: 3, w, seed });

  // ================= 8 Kleines Rechenzentrum: eine saubere, helle Halle =================
  const Z8 = range(6, i => -4.2 + i * 2), KG8 = [0, 2, 4].map(i => Z8[i] + 1);
  // Übersicht der sechs Reihen im Leitstand
  const lage = (c, w, h) => { c.fillStyle = '#121a21'; c.fillRect(0, 0, w, h); text(c, 'Belegung', w * .05, h * .11, h * .09, '#dbe4e9', { a: 'left', w: 600 }); text(c, 'Temperatur', w * .64, h * .11, h * .09, '#dbe4e9', { a: 'left', w: 600 }); for (let i = 0; i < 6; i++) for (let k = 0; k < 10; k++) { c.fillStyle = (i * 7 + k * 5) % 9 ? '#4f7f97' : '#8fc0d6'; c.fillRect(w * (.05 + k * .053), h * (.22 + i * .12), w * .045, h * .08); } c.strokeStyle = '#26333e'; c.lineWidth = 2; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(w * .64, h * (.24 + i * .16)); c.lineTo(w * .95, h * (.24 + i * .16)); c.stroke(); } [['#9fd3ea', .4, 0], ['#7f98a8', .62, 2]].forEach(([f, y, p]) => { c.strokeStyle = f; c.lineWidth = h * .012; c.beginPath(); for (let i = 0; i <= 40; i++) c.lineTo(w * (.64 + i * .31 / 40), h * (y + .05 * Math.sin(i * .5 + p) + .025 * Math.sin(i * 1.3))); c.stroke(); }); };
  const lager = () => group(SEITEN.flatMap(k => SEITEN.map(q => box(.05, 1.9, .05, GRAU, k * .97, 0, q * .22, GLATT))), [.1, .68, 1.26, 1.84].map(y => box(1.98, .04, .5, '#c9d0d5', 0, y, 0, GLATT)), range(3, i => MB.rund(.52, .34, .4, ['#dfe4e7', '#8fa9b8', '#dfe4e7'][i], -.62 + i * .62, .14, 0, .02, GLATT)), range(4, i => MB.rund(.4, .24, .4, ['#8fa9b8', '#dfe4e7'][i % 2], -.7 + i * .47, .72, 0, .02, GLATT)), range(3, i => box(.46, .09, .4, '#2f3942', -.62 + i * .62, 1.3, 0, GLATT)), range(3, i => box(.46, .09, .4, '#46525c', -.62 + i * .62, 1.4, 0, GLATT)));
  room(8, {
    size: [20, 15], bg: '#b7c6cf', sky: '#f8fafc', ground: '#b7c0c7', hemi: .66, sun: { color: '#fffaf2', int: .46, pos: [7, 13, 7] }, rackType: 'cabinet',
    racks: Z8.flatMap(z => row(10, -4.725, z, 1.05, 0)),
    items: [
      ...[-2.2, .8, 3.8].map(k => [klima, -9.45, k, H, 1.8, .85]),
      [platz(41, 2.4), 0, -6.75, 0, 2.4, .8],
      [tuer(), 8, -7.5, 0, 1.3, .1], [loescher, 6.6, -7.5, 0, .4, .25],
      [lager, -7.6, -7.1, 0, 2, .55],
      [MB.wagen, 7.6, -3.4, .25, .9, .6], [() => group(pallet(0, 0, 0, 0), SEITEN.map(k => crate(.5, .62, .8, '', k * .28, .14, 0)), crate(.62, .3, .5, '', -.2, .76, 0, .1)), 9.2, -4.6, 0, 1.25, 1],
      [plant({ s: 1.1, pot: '#f1f3f4' }), -3.6, -6.95, 0, .5, .5], [plant({ s: 1.1, pot: '#f1f3f4' }), 3.6, -6.95, 0, .5, .5],
    ],
    stations: [{ x: 0, z: -5.9, ry: PI, act: 'type' }, { x: -7.6, z: -6.3, ry: PI, act: 'inspect' }, { x: -8.4, z: -2.2, ry: -H, act: 'inspect' }, { x: -8.4, z: 3.8, ry: -H, act: 'inspect' }, { x: 8.3, z: -6.4, ry: PI, act: 'inspect' }, { x: 7.6, z: -2.5, ry: PI, act: 'carry' }, { x: 6.3, z: -1.2, ry: -H, act: 'inspect' }, { x: 8.2, z: 2.4, ry: -1, act: 'phone' }, { x: 7, z: 6, ry: -.8, act: 'sweep' }, { x: -6.6, z: 6.5, ry: .8, act: 'phone' }],
    cat: { x: .75, y: .77, z: -6.7 },
    make(ticks) {
      const W = 20, d = 15, h = 3.6, z = -d / 2, x = -W / 2;
      return [
        paneel(W, h, 0, 0, z, 0, { ecke: .2 }), paneel(d, h, x, 0, 0, H), box(.2, h, .2, '#eef1f3', x - .1, 0, z - .1),
        box(W, .05, .02, KUEHL, 0, 1.0, z + .012, GLATT), box(.02, .05, d, KUEHL, x + .012, 1.0, 0, GLATT),
        boden(W, d, (a, b) => Math.abs(a) < 5.3 && KG8.some(q => Math.abs(b - q) < .5), '#e4e9ec', '#dfe5e8', '#cfdde5'),
        // Leitstand: eine Anzeige über dem Arbeitsplatz
        box(3.3, 1.36, .08, '#1d252c', 0, 1.62, z + .05, GLATT), panel(3.16, 1.24, lage, 0, 1.68, z + .095, { px: 150 }),
        sign(1.7, .3, null, '#5d6a73', 'Kühlung', x + .02, 2.75, .8, { ry: H, alpha: true, f: .8 }), sign(1.5, .3, null, '#5d6a73', 'Ersatzteile', -7.6, 2.45, z + .02, { alpha: true, f: .8 }), sign(1.2, .26, null, '#5d6a73', 'Zutritt', 8, 2.48, z + .02, { alpha: true, f: .8 }),
        // Trassen über jeder zweiten Reihe, quer verbunden
        [0, 2, 4].map(i => bahn(10.9, 0, 2.62, Z8[i], [-4.7, 0, 4.7])), [-.25, .25].map(k => box(.03, .08, 9.6, STAHL, -5.7 + k, 2.62, -.6)), range(9, i => box(.5, .025, .04, STAHL, -5.7, 2.62, -5 + i * 1.05)), [-5.3, 4.1].map(b => cyl(.05, .05, 2.62, GRAU, -5.7, 0, b, { seg: 10 })),
        // Rohre der Kühlung
        tube(KUEHL, [[x + .3, 2.5, -2.6], [x + .3, 2.5, 4.2]], .07, {}), tube('#aeb7be', [[x + .3, 2.3, -2.6], [x + .3, 2.3, 4.2]], .05, {}), [-2.2, .8, 3.8].map(k => cyl(.06, .06, .5, KUEHL, x + .3, 2, k, { seg: 10 })),
        fans(ticks, [[-9, 1.2, -2.62, H], [-9, 1.2, -1.78, H], [-9, 1.2, .38, H], [-9, 1.2, 1.22, H], [-9, 1.2, 3.38, H], [-9, 1.2, 4.22, H]], .3, GRAU, '#c9d1d6'),
        // Laufweg von der Tür zu den Reihen
        [5.95, 7.0].map(a => strich(.06, 11.4, a, 0)),
        pools([[0, .02, .8, 13, 12, '#dcecf4', .1], [0, 2.3, z + .1, 6, 3, '#dcecf4', .16, 'z'], [8, .02, -6.2, 4, 3, '#fff3de', .14], [x + .1, 2, .8, 9, 3, '#dcecf4', .14, 'x']]),
      ].flat(9);
    }
  });

  // ================= 10 Etagen-Rechenzentrum: Mittelachse mit Glasaufzug, darüber die nächsten Etagen =================
  // Streng spiegelbildlich um x = 0: zwei Blöcke mit je 6 Reihen zu 10 Schränken, dahinter zwei gleiche Treppen und der Aufzug.
  // Etage 2 setzt hinter den Wänden zurück und verdeckt deshalb nichts
  const Z10 = range(6, i => -2.5 + i * 1.95), KG10 = [0, 2, 4].map(i => Z10[i] + .975), XI = 1.125, BM = XI + 4.5 * 1.05, W10 = 26, D10 = 18, E2 = 3.4, E3 = 6.7, TF = 3.2, UE = .35;
  const schrankreihe = (n, a, y, b, ry) => at(group(box(n * 1.05, .06, .8, '#1d252c', 0, 0, 0), range(n, i => { const x = (i - (n - 1) / 2) * 1.05; return [box(.99, 2.02, .86, '#39424c', x, .06, 0, GLATT), box(.86, 1.86, .015, '#252c34', x, .13, .435, GLATT), range(8, k => box(.72, .1, .006, '#46525e', x, .26 + k * .21, .445, GLATT)), box(.02, .2, .03, STAHL, x + .4, .95, .45, GLATT)]; })), a, y, b, ry);
  // Glasgeländer entlang x
  const gelaender = (len, a, y, b, ry = 0) => { const n = Math.max(1, Math.round(len / 1.5)); return at(group(box(len, .86, .02, '#d3e8f0', 0, .1, 0, GL), box(len, .045, .06, STAHL, 0, 1.0, 0, GLATT), range(n + 1, i => box(.04, 1, .05, GRAU, -len / 2 + i * len / n, 0, 0, GLATT))), a, y, b, ry); };
  // Treppe: steigt von x = 0 nach s * lauf bis Höhe E2
  const treppe = s => () => { const n = 18, L = 5, st = E2 / n; const w = [-.55, .55].map(k => { const m = box(Math.hypot(L, E2), .24, .05, GRAU, 0, -.12, 0, GLATT); m.position.set(s * L / 2, E2 / 2 - .06, k); m.rotation.z = s * Math.atan2(E2, L); return m; }), lauf = [-.55, .55].map(k => { const m = box(Math.hypot(L, E2), .05, .05, STAHL, 0, 0, 0, GLATT); m.position.set(s * L / 2, E2 / 2 + 1.0, k); m.rotation.z = s * Math.atan2(E2, L); return m; });
    return group(range(n, i => box(L / n + .03, .05, 1.08, '#c3cbd1', s * (i + .5) * L / n, (i + 1) * st - .05, 0, GLATT)), w, lauf, range(6, i => [-.55, .55].map(k => box(.035, 1, .035, GRAU, s * (i + .5) * L / 6, (i + .5) * E2 / 6, k, GLATT)))); };
  // Verglaster Aufzug, unten offen betretbar, Schacht bis in Etage 3
  const aufzug = () => { const w = 2.2, t = 1.9, h = E3 + 1; return group([-1, 1].flatMap(k => SEITEN.map(q => box(.1, h, .1, DUNKEL, k * w / 2, 0, q * t / 2, GLATT))), [2.45, E2, E2 + 2.45, E3, h - .1].map(y => [SEITEN.map(q => box(w, .1, .08, DUNKEL, 0, y, q * t / 2, GLATT)), SEITEN.map(k => box(.08, .1, t, DUNKEL, k * w / 2, y, 0, GLATT))]), SEITEN.map(k => box(.03, h, t - .1, '#cfe4ec', k * w / 2, 0, 0, GL)), box(w - .1, h - 2.55, .03, '#cfe4ec', 0, 2.55, t / 2, GL),
    // Kabine
    box(w - .3, .1, t - .3, GRAU, 0, .02, 0, GLATT), box(w - .3, .12, t - .3, HELL, 0, 2.3, 0, GLATT), box(w - .7, .02, .9, '#fff8ea', 0, 2.285, 0, G), box(w - .3, 2.2, .04, '#c9d1d6', 0, .1, -t / 2 + .17, GLATT), SEITEN.map(k => box(.035, .06, t - .5, STAHL, k * (w / 2 - .2), 1, 0, GLATT)), [-.5, .5].map(k => box(.025, h - 2.5, .025, '#2a3239', k * .3, 2.42, 0)), SEITEN.map(k => box(.35, 2.3, .04, '#aeb9c1', k * (w / 2 - .24), .06, t / 2 - .02, GLATT)),
    box(.16, .3, .05, '#1d252c', w / 2 + .02, 1.05, t / 2 + .06, GLATT), box(.05, .05, .01, '#9fd3ea', w / 2 + .02, 1.24, t / 2 + .09, G), box(.05, .05, .01, '#9fd3ea', w / 2 + .02, 1.14, t / 2 + .09, G)); };
  room(10, {
    size: [W10, D10], bg: '#9fb1bd', sky: '#f4f7fa', ground: '#9faab3', hemi: .62, sun: { color: '#fff8ee', int: .5, pos: [8, 14, 8] }, rackType: 'cabinet', wallH: 5,
    racks: Z10.flatMap(z => [...row(10, -(XI + 9 * 1.05), z, 1.05, 0), ...row(10, XI, z, 1.05, 0)]),
    items: [
      [aufzug, 0, -7.7, 0, 2.3, 2], ...SEITEN.map(s => [treppe(-s), s * 7.8, -8.3, 0, 0, 0]), ...SEITEN.map(s => [null, s * 5.3, -8.35, 0, 5, 1.3]),
      ...[-1, 1].map(s => [platz(s < 0 ? 51 : 58), s * 5.2, -5.6, 0, 2.3, .8]),
      ...SEITEN.map(s => [tuer({ w: 1.6, voll: true }), s * 11.4, -9, 0, 1.8, .1]), ...SEITEN.map(s => [loescher, s * 8.35, -9, 0, .4, .25]),
      ...[-1.52, 1.08, 3.67, 6.27].map(k => [klima, -12.5, k, H, 1.8, .85]),
      ...SEITEN.map(s => [plant({ s: 1.1, pot: '#f1f3f4' }), s * 2.1, -6.6, 0, .5, .5]),
      [MB.wagen, 12.2, -5.6, H, .9, .6],
    ],
    stations: [{ x: -5.2, z: -4.75, ry: PI, act: 'type' }, { x: 5.2, z: -4.75, ry: PI, act: 'type' }, { x: 1.35, z: -6.2, ry: PI, act: 'inspect' }, { x: -11.4, z: -7.8, ry: PI, act: 'inspect' }, { x: 11.4, z: -7.8, ry: PI, act: 'inspect' }, { x: -11.55, z: 2.4, ry: -H, act: 'inspect' }, { x: -11.55, z: -3.4, ry: -H, act: 'phone' }, { x: 0, z: -4.2, ry: 0, act: 'inspect' }, { x: 11.2, z: -5.6, ry: H, act: 'carry' }, { x: 12, z: 2.4, ry: -H, act: 'phone' }, { x: 12, z: 6.8, ry: -.8, act: 'sweep' }, { x: -8.6, z: -5.2, ry: .6, act: 'phone' }],
    cat: { x: 6, y: .77, z: -5.6 },
    make(ticks) {
      const W = W10, d = D10, z = -d / 2, x = -W / 2, wc = { c: '#dfe4e8', licht: false }, zr = z - TF, xr = x - TF;
      const lh = E3 - E2 - .3;
      return [
        // Etage 1: Wände und Boden
        paneel(W, E2 - .3, 0, 0, z, 0, wc), paneel(d, E2 - .3, x, 0, 0, H, wc),
        boden(W, d, (a, b) => Math.abs(a) > XI - .6 && Math.abs(a) < 11.2 && KG10.some(q => Math.abs(b - q) < .5), '#d3dade', '#cdd5da', '#bccdd7'),
        // Etage 2: Deckenplatte mit Überstand, Lichtlinie darunter, Rückwände, Schrankreihen, Glasgeländer
        box(W + TF, .3, TF + UE, '#c3cbd1', -TF / 2, E2 - .3, z - TF / 2 + UE / 2, GLATT), box(TF + UE, .3, d - UE, '#c3cbd1', x - TF / 2 + UE / 2, E2 - .3, UE / 2, GLATT),
        box(W - UE, .2, .03, GRAU, UE / 2, E2 - .25, z + UE + .015, GLATT), box(.03, .2, d - UE, GRAU, x + UE + .015, E2 - .25, UE / 2, GLATT), box(W - UE, .025, .05, LICHT, UE / 2, E2 - .33, z + UE - .06, G), box(.05, .025, d - UE, LICHT, x + UE - .06, E2 - .33, UE / 2, G),
        paneel(W + TF, lh, -TF / 2, E2, zr, 0, { c: '#c3d0da', licht: false }), paneel(d + TF, lh, xr, E2, -TF / 2, H, { c: '#c3d0da', licht: false }),
        // Boden der Etage 2
        box(W + TF - .02, .012, TF + UE - .04, '#b4bfc7', -TF / 2, E2, z - TF / 2 + UE / 2), box(TF + UE - .04, .012, d - UE, '#b4bfc7', x - TF / 2 + UE / 2, E2, UE / 2),
        SEITEN.map(s => schrankreihe(8, s * 5.7, E2 + .01, z - 1.75, 0)), schrankreihe(14, x - 1.75, E2 + .01, .9, H),
        gelaender(10.15, 7.925, E2, z + UE - .08), gelaender(9.8, -7.75, E2, z + UE - .08), gelaender(d - UE, x + UE - .08, E2, UE / 2, H),
        // Podeste neben dem Aufzug, dort enden die Treppen
        SEITEN.map(s => [box(1.65, .14, .95, '#c3cbd1', s * 2.02, E2 - .14, z + .8, GLATT), gelaender(1.65, s * 2.02, E2, z + 1.24)]),
        // Etage 3 nur angeschnitten
        box(W + TF, .3, 1.1, '#c3cbd1', -TF / 2, E3 - .3, zr + .55 - .2, GLATT), box(1.1, .3, d + TF - 1.1, '#c3cbd1', xr + .55 - .2, E3 - .3, .55 - TF / 2, GLATT), box(W + TF - 1, .2, .03, GRAU, -TF / 2 + .5, E3 - .25, zr + .915, GLATT), box(.03, .2, d + TF - 1, GRAU, xr + .915, E3 - .25, -TF / 2 + .5, GLATT),
        gelaender(W + TF - 1.1, -TF / 2 + .55, E3, zr + .8), gelaender(d + TF - 1.1, xr + .8, E3, -TF / 2 + .55, H),
        // Sachliche Hinweise
        sign(1.6, .5, null, '#4b5963', 'Etage 1', 9.45, 1.35, z + .02, { alpha: true, f: .85 }), sign(2.2, .5, null, '#4b5963', 'Etage 2', 11.5, E2 + 1.5, zr + .02, { alpha: true, f: .85 }), sign(1.3, .34, '#3b454e', '#f1f5f7', 'Aufzug', 0, 2.62, -6.7, { f: .7 }),
        // Kaltgänge: Glasportale an beiden Enden, die Schiebetür steht offen vor dem Schrank
        KG10.map(q => SEITEN.map(s => [.54, 11.17].map(a => [[-.53, .53].map(k => box(.08, 2.36, .07, DUNKEL, s * a, 0, q + k, GLATT)), box(.09, .22, 1.13, DUNKEL, s * a, 2.24, q, GLATT), box(.03, 2.2, .86, '#d3e8f0', s * a, .06, q - .98, GL)]))), KG10.map(q => [-.54, 11.17].map(a => sign(.9, .17, null, '#e8f1f5', 'Kaltgang', a + .05, 2.265, q, { ry: H, alpha: true, f: .85 }))),
        // Kabeltrassen über jeder zweiten Reihe, Sammeltrasse über dem Mittelgang
        [0, 2, 4].map(i => SEITEN.map(s => bahn(10.6, s * BM, 2.62, Z10[i], [-3.7, 0, 3.7].map(k => s * BM + k)))), at(bahn(10.4, 0, 2.95, 0, []), 0, 0, 1.9, H), [-3.1, 6.9].map(b => SEITEN.map(k => cyl(.05, .05, 2.95, GRAU, k * .36, 0, b, { seg: 10 }))),
        // Kühlung an der linken Wand
        tube(KUEHL, [[x + .3, 2.55, -2.2], [x + .3, 2.55, 7]], .07, {}), tube('#aeb7be', [[x + .3, 2.35, -2.2], [x + .3, 2.35, 7]], .05, {}), [-1.52, 1.08, 3.67, 6.27].map(k => cyl(.06, .06, .55, KUEHL, x + .3, 2, k, { seg: 10 })),
        fans(ticks, [-1.52, 1.08, 3.67].flatMap(k => [[-12.04, 1.2, k - .42, H], [-12.04, 1.2, k + .42, H]]), .3, GRAU, '#c9d1d6'),
        // Laufweg quer hinter den Reihen
        [-4.35, -3.4].map(b => strich(22.4, .06, 0, b)),
        pools([[-BM, .02, 2.4, 13, 12, '#cfe6f2', .1], [BM, .02, 2.4, 13, 12, '#cfe6f2', .1], [0, .02, -6, 9, 4, '#fff3de', .14], [0, E2 + .03, z - 1, 22, 4, '#dcecf4', .05], [x - 1, E2 + .03, 0, 4, 17, '#dcecf4', .05]]),
      ].flat(9);
    }
  });
})();
