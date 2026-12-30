/* Räume 11 und 12: Großrechenzentrum und Rechenzentrum-Campus. Werkzeuge aus rooms-b.js. */
(() => {
  const { MB, box, cyl, ball, torus, shape, at, panel, group, PI, H, G, F, GL, rng, range, live, geo, disc, row, swarm, fans, pools, facet, ground, text, sign, room, screen, mug, desk, chair, plant, sofa, lamp, crate, pallet, barrel, cone, stripes, tube, walls, city } = RaumB;
  const T = THREE, D = new T.Object3D(), GLATT = { tex: 'glatt' }, B = { wand: '#eceff1', fuge: '#c9cfd3', dunkel: '#3b454e', stahl: '#aeb7be', kuehl: '#6d9ab3', hell: '#e3e7e9', anzeige: '#9fd3ea', glas: '#d3e8f0' }, S2 = [-1, 1];

  // ---------- Bauteile für beide Räume ----------
  // Glaswand mit schmalem Rahmen, Länge entlang x
  const glasfront = (w, h = 2.7, n = Math.max(1, Math.round(w / 1.6))) => group(box(w, h - .1, .03, B.glas, 0, .05, 0, GL), box(w, .07, .08, B.dunkel, 0, 0, 0, GLATT), box(w, .08, .09, B.dunkel, 0, h - .08, 0, GLATT), range(n + 1, i => box(.05, h, .08, B.dunkel, -w / 2 + i * w / n, 0, 0, GLATT)));
  // Schrankreihe der unterbrechungsfreien Stromversorgung, n Schränke
  const usv = n => () => group(range(n, i => { const x = i - (n - 1) / 2; return [MB.rund(.97, 1.9, .8, '#e9ebee', x, .06, 0, .025, GLATT), box(.74, 1.1, .012, '#2f3942', x, .56, .4, GLATT), range(6, k => [box(.6, .11, .006, '#414d58', x, .62 + k * .17, .407, GLATT), box(.05, .02, .004, '#86d6a8', x - .22, .665 + k * .17, .412, G)]), box(.02, .16, .03, '#7d868e', x + .42, 1, .41, GLATT), range(4, k => box(.5, .012, .006, '#a3abb4', x, .22 + k * .05, .402, GLATT))]; }), box(n - .04, .06, .74, '#2d3238', 0, 0, 0));
  const arbeitsplatz = seed => desk({ top: '#eef0f1', leg: B.dunkel, acc: '#8b9ca7', scr: B.anzeige, n: 3, w: 2.3, seed });
  // Gleiche Bodenplatten in einem Draw Call. list: [x, z, Farbe], s = Rastermaß, g = Kantenlänge im Netz (ab .8 m legt js/mapart.js das Lochmuster darauf)
  const platten = (list, s, g, tiefe = s) => { const c = new T.Color(), m = new T.InstancedMesh(new T.PlaneGeometry(g, g).rotateX(-H), new T.MeshLambertMaterial(), list.length); m.userData.live = m.userData.boden = true; m.receiveShadow = true; list.forEach(([a, b, f], i) => { D.position.set(a, 0, b); D.rotation.set(0, 0, 0); D.scale.set(s * .975 / g, 1, tiefe * .975 / g); D.updateMatrix(); m.setMatrixAt(i, D.matrix); m.setColorAt(i, c.set(f)); }); return m; };
  // Kabeltrasse entlang x, mit Stützen
  const trasse = (len, x, y, z, st = []) => [[-.27, .27].map(k => box(len, .09, .03, B.stahl, x, y, z + k)), range(Math.round(len), i => box(.04, .025, .54, B.stahl, x - len / 2 + .5 + i * (len - 1) / (Math.round(len) - 1), y, z)), range(3, i => cyl(.034, .034, len, ['#59646d', '#7f98a8', '#3f4a53'][i], x, y + .05 - len / 2, z - .12 + i * .12, { rz: H, seg: 6 })), st.map(a => box(.05, .75, .05, B.stahl, a, y - .4, z + .27))];
  // Portal am Ende eines Kaltgangs, die Glasschiebetür steht offen vor dem Schrank
  const portal = (x, q) => group([-.56, .56].map(k => box(.07, 2.36, .08, B.dunkel, x, 0, q + k, GLATT)), box(.09, .16, 1.2, B.dunkel, x, 2.3, q, GLATT), box(.03, 2.2, .9, B.glas, x, .06, q - 1, GL), box(.04, .05, .92, B.stahl, x, 2.24, q - 1, GLATT));

  // ================= 11 Großrechenzentrum: Halle mit zwei Rackblöcken, Leitstand und Kühltürmen hinter der Glasfront =================
  const R11 = range(8, i => -4.6 + i * 2), NX = 8, RI = 2.2, RA = RI + (NX - 1) * 1.05, RM = (RI + RA) / 2, RL = NX * 1.05, ZG = -7.8, TX = range(6, i => -13 + i * 5.2); // Rackreihen, Schränke je Reihe und Block, innerster und äußerster Schrank, Mitte und Länge eines Blocks, Glasfront, Kühltürme
  // Kühlturm in Zellenbauweise: Lamellengehäuse mit Lüfterkranz, wie auf dem Hof großer Rechenzentren
  const kuehlturm = () => group(box(4.5, .25, 3.1, '#8d969c', 0, 0, 0), box(4.3, 3.5, 2.9, '#dfe4e6', 0, .25, 0, GLATT), box(4.44, .14, 3.04, B.dunkel, 0, 3.75, 0, GLATT), S2.map(s => [box(1.9, 2.1, .04, '#59646d', s * 1.02, .75, 1.45, GLATT), range(11, i => box(1.86, .05, .1, '#c3cbd0', s * 1.02, .82 + i * .19, 1.49, { rx: .5, ...GLATT }))]), box(.05, 3.4, .05, B.stahl, 0, .3, 1.47, GLATT), box(4.32, .03, .02, B.kuehl, 0, 3.3, 1.46, GLATT),
    cyl(1.28, 1.36, .2, '#c9d0d4', 0, 3.89, 0, { seg: 32 }), cyl(1.2, 1.28, .75, '#e3e7e9', 0, 4.09, 0, { seg: 32 }), torus(1.2, .05, B.stahl, 0, 4.85, 0, { rx: H, seg: 32 }), cyl(1.13, 1.13, .02, '#262d33', 0, 4.8, 0, { seg: 32 }), range(6, i => box(.24, .02, 1, '#7d8a92', Math.sin(i * PI / 3) * .56, 4.82, Math.cos(i * PI / 3) * .56, { ry: i * PI / 3, ...GLATT })), cyl(.18, .18, .08, B.dunkel, 0, 4.8, 0), [.4, .8].map(r => torus(r, .012, B.stahl, 0, 4.88, 0, { rx: H, seg: 28 })));
  // Plattenwärmetauscher mit Pumpe auf einem Grundrahmen
  const tauscher = () => group(box(1.7, .1, 2.5, B.dunkel, 0, 0, 0, GLATT), [-.95, .1].map(q => box(.95, 1.55, .1, '#7f98a8', -.25, .1, q, GLATT)), range(13, i => box(.8, 1.36, .05, i % 2 ? '#c3cbd0' : '#aab4ba', -.25, .18, -.84 + i * .07, GLATT)), S2.flatMap(s => [.3, 1.45].map(y => cyl(.02, .02, 1.3, B.stahl, -.25 + s * .42, y - .65, -.42, { rx: H, seg: 8 }))), S2.map(s => [disc(.1, .16, B.kuehl, -.25 + s * .22, 1.3, .2), disc(.1, .16, B.kuehl, -.25 + s * .22, .45, .2)]),
    disc(.24, .62, B.kuehl, .42, .46, .62), disc(.27, .06, B.stahl, .42, .46, .34), disc(.17, .16, B.stahl, .42, .46, .22), box(.4, .16, .7, '#59646d', .42, .1, .6, GLATT), MB.rund(.42, .8, .26, '#e3e7e9', -.45, .1, .98, .02, GLATT), box(.24, .13, .006, '#13202c', -.45, .68, 1.115, GLATT), box(.2, .09, .003, B.anzeige, -.45, .7, 1.12, G));
  // Fahrerloser Transportwagen an seiner Ladestation
  const wagenFTS = () => group(MB.rund(.95, .26, 1.5, '#e3e7e9', 0, .06, 0, .06, GLATT), box(.97, .05, 1.52, B.dunkel, 0, .05, 0, GLATT), box(.86, .05, 1.36, '#59646d', 0, .32, 0, GLATT), S2.map(s => box(.6, .02, .012, '#d8eef8', 0, .22, s * .752, G)), S2.map(s => cyl(.05, .05, .05, '#23292e', s * .36, .37, .6, { seg: 12 })), range(2, i => crate(.7, .3, .5, '#cf9a5f', 0, .37 + i * .3, -.18, i * .05)));
  const ladestation = () => group(MB.rund(.6, 1.35, .3, '#e3e7e9', 0, .04, 0, .03, GLATT), box(.64, .04, .34, B.dunkel, 0, 0, 0, GLATT), box(.36, .22, .01, '#13202c', 0, .98, .152, GLATT), box(.3, .03, .004, '#86d6a8', 0, 1.08, .159, G), box(.42, .16, .08, B.dunkel, 0, .14, .18, GLATT));
  room(11, {
    size: [34, 24], bg: '#c6d0d6', sky: '#f8fafc', ground: '#b4bcc3', hemi: .66, sun: { color: '#fffaf2', int: .48, pos: [8, 14, 8] }, rackType: 'cabinet',
    racks: R11.flatMap(z => [...row(NX, -RA, z, 1.05, 0), ...row(NX, RI, z, 1.05, 0)]),
    items: [
      // Hof mit sechs Kühltürmen hinter der Glasfront
      [null, 0, -9.95, 0, 34, 4.3], ...TX.map(k => [kuehlturm, k, -10, 0, 0, 0]),
      // Kühlung an der linken Wand: Klimaschränke, davor Wärmetauscher mit Pumpen
      ...range(5, i => [MB.klima(B.kuehl), -16.45, -6.5 + i * 1.85, H, 1.8, .85]), [tauscher, -13.7, -4.7, 0, 1.7, 2.5], [tauscher, -13.7, -1.1, 0, 1.7, 2.5],
      // Leitstand hinter Glas: sechs Arbeitsplätze vor der großen Anzeige
      [() => glasfront(5.7, 3), -14.15, 2.7, 0, 5.7, .16], [() => glasfront(3.1, 3), -11.25, 4.25, H, 3.1, .16], [() => glasfront(4.6, 3), -11.25, 9.7, H, 4.6, .16],
      ...[4.6, 7.4, 10.2].flatMap((k, i) => [[arbeitsplatz(41 + i * 7), -15.15, k, H, 2.3, .8], [arbeitsplatz(44 + i * 7), -13.05, k, H, 2.3, .8]]),
      // Notstrom an der Rückwand, rechts Anlieferung mit Transportwagen und Ersatzschränken
      [usv(6), 13.8, -7.3, 0, 6, .85],
      [wagenFTS, 15.2, 1.7, H, 1.5, 1], [ladestation, 16.4, 1.7, -H, .6, .4],
      ...[4.7, 6.3].map(k => [() => group(pallet(0, 0, 0, 0), S2.map(s => [box(.5, 1.3, .8, '#2b3238', s * .29, .14, 0, GLATT), box(.42, 1.16, .02, '#8fa3ae', s * .29, .2, .405, GL)])), 15.8, k, -H, 1.25, 1]),
      [MB.wagen, 12.7, 5.4, H, .9, .6], [() => group(at(sofa('#8b969e', 1.9, { kissen: '#c9d1d6' })(), 0, 0, -.9), at(sofa('#8b969e', 1.4, { kissen: '#c9d1d6' })(), -1.6, 0, .25, H), at(MB.couchtisch(), 0, 0, .35)), 14.6, 9.9, 0, 3.8, 2.8],
      ...[[-10.6, -7.3], [10.3, -7.3], [16.5, 8.3], [-16.5, 11.6]].map(([a, b]) => [plant({ s: 1.1, pot: '#f1f3f4' }), a, b, 0, .5, .5]),
    ],
    stations: [...[4.6, 7.4, 10.2].map(z => ({ x: -14.3, z, ry: -H, act: 'type' })), { x: -12.2, z: 7.4, ry: -H, act: 'type' }, { x: -15.4, z: -2.8, ry: -H, act: 'inspect' }, { x: -12.3, z: -4.2, ry: -H, act: 'inspect' }, { x: 12.8, z: -6.2, ry: PI, act: 'inspect' }, { x: 15, z: -6.2, ry: PI, act: 'inspect' }, { x: 13.7, z: 1.7, ry: H, act: 'inspect' }, { x: 12.5, z: 8.4, ry: .6, act: 'drink' }, { x: 0, z: -6.7, ry: PI, act: 'phone' }, { x: 5.4, z: 10.9, ry: -1, act: 'sweep' }, { x: -5.2, z: 10.8, ry: .8, act: 'carry' }],
    cat: { x: 14.6, y: .5, z: 9.1 },
    make(ticks) {
      const W = 34, d = 24, z = -d / 2, x = -W / 2, h = 4.4, tief = d / 2 - ZG, mz = (d / 2 + ZG) / 2, ST = B.stahl, DU = B.dunkel;
      // Doppelboden: Kaltgänge mit Lochplatten, Mittelgang etwas dunkler
      const feld = [[], []]; for (let i = 0; i < W; i++) for (let k = 0; k < 20; k++) { const a = x + .5 + i, b = 11.5 - k, gang = Math.floor((b - R11[0]) / 2), kalt = Math.abs(a) > 1.6 && Math.abs(a) < 10 && gang >= 0 && gang < 7 && gang % 2 == 0; feld[+kalt].push([a, b, kalt ? '#d3e0e7' : Math.abs(a) < 2 ? '#d6dcdf' : (i + k) % 2 ? '#e6eaec' : '#e9edef']); }
      // Dampf: sehr langsam, wird mit der Höhe größer und durchsichtig
      const n = 8, N = TX.length * n, pos = new Float32Array(N * 3), col = new Float32Array(N * 4).fill(1), dg = new T.BufferGeometry(); dg.setAttribute('position', new T.BufferAttribute(pos, 3)); dg.setAttribute('color', new T.BufferAttribute(col, 4)); dg.boundingSphere = new T.Sphere(new T.Vector3(0, 6, -10), 22);
      const dampf = new T.Points(dg, new T.PointsMaterial({ map: K.soft(64, [[0, 255, 255, 255, 255], [.45, 255, 255, 255, 120], [1, 255, 255, 255, 0]]), size: 3.6, transparent: true, depthWrite: false, vertexColors: true, opacity: .6 })); dampf.userData.live = true; dampf.renderOrder = 3;
      ticks.push(t => { for (let i = 0; i < N; i++) { const a = i / n | 0, u = (t * .045 + i * .618) % 1; pos[i * 3] = TX[a] + Math.sin(i * 2.4) * .45 + u * u * .9; pos[i * 3 + 1] = 4.7 + u * 3.2; pos[i * 3 + 2] = -10 + Math.cos(i * 1.7) * .4 - u * .3; col[i * 4 + 3] = Math.min(1, u * 5) * (1 - u); } dg.attributes.position.needsUpdate = dg.attributes.color.needsUpdate = true; });
      const wall = (len, a, b, ry, hh = h) => at(group(box(len, hh, .3, B.wand, 0, 0, -.15), box(len, .3, .02, DU, 0, 0, .01), box(len, .14, .4, DU, 0, hh, -.15), box(len, .02, .02, B.fuge, 0, 2.3, .002), range(Math.floor(len / 2.4), i => box(.025, hh - .3, .02, B.fuge, -len / 2 + (len % 2.4) / 2 + 1.2 + i * 2.4, .3, .002))), a, 0, b, ry);
      const map = (c, w, q) => { c.fillStyle = '#14212c'; c.fillRect(0, 0, w, q); const a = rng(8); // Anlagenbild: beide Rackblöcke und Verlauf
        for (const s of [0, 1]) for (let i = 0; i < 8; i++) for (let k = 0; k < 8; k++) { c.fillStyle = a() > .12 ? '#5f8fa8' : '#a9d6ea'; c.fillRect(w * (.05 + s * .27 + k * .028), q * (.14 + i * .095), w * .022, q * .06); }
        for (let r = 0; r < 3; r++) { const y0 = q * (.14 + r * .27), hq = q * .2; c.fillStyle = '#1d2f3c'; c.fillRect(w * .62, y0, w * .33, hq); c.strokeStyle = ['#a9d6ea', '#86d6a8', '#c9d1d6'][r]; c.lineWidth = q * .008; c.beginPath(); let v = .5; for (let i = 0; i < 40; i++) { v = Math.min(.85, Math.max(.15, v + (a() - .5) * .22)); c[i ? 'lineTo' : 'moveTo'](w * (.625 + i * .0082), y0 + hq * v); } c.stroke(); } };
      const rohr = (c, pts, r) => tube(c, pts, r, {}), KA = '#c9d3d8', WA = B.kuehl;
      return [
        // Doppelboden mit offener Schnittkante
        platten(feld[0], 1, .8), platten(feld[1], 1, .97), box(W, .03, tief, '#b9c1c7', 0, -.05, mz), box(W - .6, .7, tief - .4, '#2a3239', -.3, -.8, mz - .2), box(W + .1, .2, d + .1, '#59646d', 0, -1.05, 0), range(25, i => box(.08, .8, .08, '#c9cfd3', x + .06 + i * (W - .12) / 24, -.85, d / 2 - .07)), range(15, i => box(.08, .8, .08, '#c9cfd3', W / 2 - .07, -.85, ZG + .1 + i * (tief - .2) / 14)),
        range(3, i => [box(W - .1, .07, .07, ['#7f98a8', '#59646d', '#aeb7be'][i], 0, -.75 + i * .16, d / 2 - .24), box(.07, .07, tief - .1, ['#7f98a8', '#59646d', '#aeb7be'][i], W / 2 - .24, -.75 + i * .16, mz)]),
        // Hof: Betonplatte mit Rinne
        box(W, .85, 4.2, '#a7afb4', 0, -.86, -9.9), box(W, .012, .16, '#6b757c', 0, -.008, -8.15), range(6, i => box(.03, .012, 3.6, '#8f989e', -15.6 + i * 6.24, -.008, -10)),
        // Wände: links geschlossen, hinten Fensterband zwischen zwei festen Feldern
        wall(tief + .15, x, mz - .07, H), S2.map(s => wall(6.4, s * 13.8, ZG, 0)), wall(21.2, 0, ZG, 0, .8), box(21.2, .5, .3, B.wand, 0, 3.9, ZG - .15), box(21.2, .14, .4, DU, 0, h, ZG - .15), box(21.2, 3.1, .04, B.glas, 0, .8, ZG - .15, GL), range(9, i => box(.09, 3.1, .16, DU, -10.6 + i * 2.65, .8, ZG - .13, GLATT)), box(21.2, .06, .18, DU, 0, 3.86, ZG - .13, GLATT), box(21.2, .05, .34, '#f1f3f4', 0, .94, ZG - .05, GLATT),
        box(W, .035, .03, '#e8f5fb', 0, h - .12, ZG + .02, G), box(.03, .035, tief, '#e8f5fb', x + .02, h - .12, mz, G),
        sign(2.2, .36, null, '#5d6a73', 'Notstrom', 13.8, 2.75, ZG + .02, { alpha: true, f: .8 }), sign(2.2, .36, null, '#5d6a73', 'Kühlung', x + .02, 2.45, -2.8, { ry: H, alpha: true, f: .8 }),
        // Leitstand: große Anzeige, Glasdach nur als Rahmen, Schiebetür
        box(.12, 2, 7.2, '#1d252c', x + .08, 1.35, 7.4, GLATT), panel(7, 1.86, map, x + .15, 1.42, 7.4, { ry: H, px: 110 }), box(.14, .04, 7.2, B.kuehl, x + .08, 1.3, 7.4, GLATT), box(.08, .1, 1.6, DU, -11.25, 2.9, 6.6, GLATT), box(.03, 2.7, 1.5, B.glas, -11.12, .06, 8.2, GL),
        // Kühlwasserleitungen: zwei gedämmte Hauptrohre an der linken Wand, weiter über die Glasfront und durch die Wand zu den Kühltürmen
        [[KA, 3.75, .42], [WA, 3.3, .42]].map(([c, y, o], i) => [rohr(c, [[x + o, y, 1.9], [x + o, y, ZG + o], [15.6, y, ZG + o]], .17), TX.filter((q, k) => k % 2 == i).map(q => rohr(c, [[q, y, ZG + o], [q, y, ZG - .7]], .13)), range(5, k => rohr(c, [[x + o, y, -6.5 + k * 1.85 + (i ? .3 : -.3)], [x + o, 2, -6.5 + k * 1.85 + (i ? .3 : -.3)]], .07)), [-4.7, -1.1].map(q => rohr(c, [[x + o, y, q - .1 + i * .24], [-13.95 + (i ? .22 : -.22), y, q - .1 + i * .24], [-13.95 + (i ? .22 : -.22), 1.7, q - .1 + i * .24]], .1))]),
        range(8, i => box(.5, .05, .1, DU, x + .25, 3.05, -7 + i * 1.2, GLATT)), range(12, i => box(.1, .05, .5, DU, -15 + i * 2.6, 3.05, ZG + .25, GLATT)),
        // Kaltgänge: Portale an beiden Enden jedes Blocks, Glasdach darüber
        [0, 2, 4, 6].map(k => R11[k] + 1).map(q => S2.map(s => [portal(s * (RI - .6), q), portal(s * (RA + .6), q), box(RL, .03, 1.04, B.glas, s * RM, 2.42, q, GL), [-.53, .53].map(k => box(RL + .1, .06, .05, DU, s * RM, 2.4, q + k, GLATT))])),
        [1, 3, 5, 7].map(k => trasse(2 * RA + 1.6, 0, 2.75, R11[k], [-RA - .3, -RM, -RI + .3, RI - .3, RM, RA + .3])),
        // Wege: schmale Linien, eine Bahn vom Ladeplatz in den Mittelgang
        S2.map(s => box(.06, .01, 15.6, '#9fb2bd', s * 1.35, .001, 2.4)), box(15.2, .01, .05, '#9fb2bd', 7.6, .001, 11.3), box(.05, .01, 9.6, '#9fb2bd', 11.6, .001, 6.5), box(1.9, .01, .05, '#9fb2bd', 12.55, .001, 1.7), [[14.4, 1.05, 2.1, .06], [14.4, 2.35, 2.1, .06]].map(([a, b, w, q]) => box(w, .01, q, '#d9b23c', a, .002, b)),
        fans(ticks, [-2.8, -.95, -4.65, .9, -6.5].map(k => [x + .55, 2.46, k, H]).concat([[13.8, 3.5, ZG + .15, 0]]), .3, '#59646d', '#c9d1d6'), dampf,
        pools([...S2.map(s => [s * RM, .02, 2.4, 13, 18, '#cfe6f2', .12]), [-14, .02, 7.4, 7, 9, '#fff3de', .14], [x + .03, 2.4, 7.4, 11, 4.4, '#cfe6f2', .16, 'x'], [14.4, .02, 9.6, 6, 5, '#fff3de', .14]]),
      ].flat(9);
    }
  });

  // ================= 12 Rechenzentrum-Campus: vier gleiche Hallen auf eigenem Gelände =================
  // Spiegelbildlich um x = 0 und z = 0: Hallenmitten bei ±10.9 / ±8, dazwischen ein Wegekreuz mit Grün und verglasten Verbindungsgängen
  const HX = 10.9, HZ = 8, HW = 16, HD = 11.6, HH = 2.9, TOR = 2.2, HALLEN = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [a * HX, b * HZ]), REIHE = [-3, -1, 1, 3];
  const baum = (s = 1, seed = 1) => () => { const r = rng(seed * 97), g = ['#6f9a4c', '#7ea857', '#5f8a42']; return group(cyl(.05 * s, .085 * s, 1.25 * s, '#7a6248', 0, 0, 0, { seg: 8 }), ball(.62 * s, g[0], 0, 1.05 * s, 0, { s: [1, .95, 1] }), range(5, i => ball(.4 * s, g[i % 3], Math.sin(i * 1.26) * .38 * s, (1.1 + r() * .4) * s, Math.cos(i * 1.26) * .38 * s)), ball(.42 * s, g[1], .04 * s, 1.75 * s, 0)); };
  const saeulenbaum = (s = 1) => () => group(cyl(.05, .07, .5, '#7a6248', 0, 0, 0, { seg: 8 }), ball(.4 * s, '#668f47', 0, .3, 0, { s: [1, 4.1 * s, 1] }).translateY(.4 * 3.1 * s));
  const hecke = len => () => group(MB.rund(len, .55, .5, '#5f8a42', 0, 0, 0, .12), range(Math.round(len / .55), i => ball(.2, ['#6f9a4c', '#668f47'][i % 2], -len / 2 + .3 + i * (len - .6) / Math.max(1, Math.round(len / .55) - 1), .3, (i % 3 - 1) * .1, { s: [1.3, .8, 1.2] })));
  const laterne = () => group(cyl(.09, .11, .12, B.dunkel), cyl(.035, .05, 2.5, B.dunkel, 0, .1, 0, { seg: 10 }), cyl(.17, .17, .05, B.dunkel, 0, 2.66, 0, { seg: 18 }), cyl(.13, .13, .12, '#fff6e2', 0, 2.54, 0, { seg: 18, ...G }));
  const bank = () => group(range(4, i => box(1.7, .035, .1, '#b98d5e', 0, .43, -.17 + i * .115)), range(2, i => box(1.7, .1, .03, '#b98d5e', 0, .6 + i * .14, -.25 - i * .02)), S2.map(s => [box(.05, .43, .4, B.dunkel, s * .7, 0, 0, GLATT), box(.05, .42, .04, B.dunkel, s * .7, .43, -.27, GLATT)]));
  const rad = c => group(S2.map(s => [torus(.31, .022, '#23292e', s * .52, .33, 0, { seg: 22 }), torus(.29, .008, B.stahl, s * .52, .33, 0, { seg: 18 })]), tube(c, [[-.52, .33, 0], [-.18, .78, 0], [.36, .8, 0], [-.06, .32, 0], [-.18, .78, 0]], .02, {}), tube(c, [[.52, .33, 0], [.34, .93, 0]], .018, {}), tube(c, [[-.52, .33, 0], [-.06, .32, 0]], .015, {}), tube('#3b454e', [[-.18, .78, 0], [-.2, .88, 0]], .014, {}), box(.24, .05, .12, '#23292e', -.22, .87, 0), box(.03, .03, .46, '#3b454e', .35, .93, 0), cyl(.09, .09, .02, B.stahl, -.06, .31, 0, { rx: H }));
  const raeder = () => group(box(2.9, .04, .06, B.stahl, 0, .02, -.45), box(2.9, .04, .06, B.stahl, 0, .02, .45), range(4, i => [tube(B.stahl, [[-1.05 + i * .7, .03, -.3], [-1.05 + i * .7, .72, -.3], [-1.05 + i * .7, .72, .3], [-1.05 + i * .7, .03, .3]], .02, {}), i != 2 && at(rad(['#4f7f99', '#c9d1d6', '', '#59646d'][i]), -.93 + i * .7, 0, 0, H)]));
  // Kleiner Elektrokarren mit Ladefläche
  const karren = () => group(box(1.1, .1, 2.3, B.dunkel, 0, .26, 0, GLATT), MB.rund(1.14, .34, .55, '#eef1f2', 0, .3, .92, .08, GLATT), box(1.1, .3, .7, '#eef1f2', 0, .34, .1, GLATT), box(.98, .1, .5, '#59646d', 0, .64, .08, GLATT), box(.98, .42, .1, '#59646d', 0, .72, -.2, GLATT), box(1.14, .06, 1, '#8d979d', 0, .4, -.72, GLATT), S2.map(s => box(.04, .2, 1, '#eef1f2', s * .55, .44, -.72, GLATT)), box(1.14, .2, .04, '#eef1f2', 0, .44, -1.2, GLATT), [[-.46, .98], [.46, .98], [-.46, -.2], [.46, -.2]].map(([a, b]) => box(.04, 1.2, .04, B.dunkel, a, .6, b * .9, GLATT)), MB.rund(1.16, .06, 1.36, '#eef1f2', 0, 1.8, .36, .03, GLATT), box(.94, .72, .02, B.glas, 0, .8, .9, { rx: -.12, ...GL }), torus(.15, .016, '#23292e', -.24, .98, .56, { rx: -.6, seg: 16 }), S2.map(s => [box(.18, .07, .02, '#fff6e2', s * .38, .47, 1.2, G), [.82, -.72].map(b => cyl(.23, .23, .16, '#23292e', s * .5, .15, b, { rz: H, seg: 18 })), [.82, -.72].map(b => cyl(.12, .12, .17, B.stahl, s * .5, .145, b, { rz: H, seg: 14 }))]), crate(.7, .32, .5, '#cf9a5f', 0, .46, -.7, .06));
  const saeule = () => group(MB.rund(.32, 1.3, .22, '#e3e7e9', 0, .03, 0, .03, GLATT), box(.2, .14, .006, '#13202c', 0, 1.02, .113, GLATT), box(.16, .025, .003, '#86d6a8', 0, 1.09, .118, G), tube('#23292e', [[.1, .8, .12], [.16, .4, .26], [.1, .06, .34]], .014, {}));
  // Glasgang zwischen zwei Hallen, Länge entlang x, in der Mitte offen für den Weg
  const gang = (len, auf) => { const s = (len - auf) / 2; return group(S2.map(q => [S2.map(k => at(glasfront(s, 2.5, 2), k * (auf + s) / 2, 0, q * 1.15)), box(len, .1, .12, B.dunkel, 0, 2.5, q * 1.15, GLATT)]), box(len, .03, 2.3, B.glas, 0, 2.56, 0, GL), range(Math.round(len / 1.1) + 1, i => box(.06, .06, 2.3, B.dunkel, -len / 2 + i * len / Math.round(len / 1.1), 2.52, 0, GLATT))); };
  const RAND = (HX - HW / 2), RANDZ = (HZ - HD / 2); // 2.9 und 2.2: halbe Breite der Wege zwischen den Hallen
  // Beete neben den Wegen: [x, z, Breite, Tiefe]
  const BEETE = S2.flatMap(a => S2.flatMap(b => [[a * 2.05, b * 4.5, 1.5, 4.4], [a * 2.05, b * 12.05, 1.5, 5.5], [a * 6.3, b * 1.62, 6.4, 1], [a * 15.5, b * 1.62, 6.4, 1]]));
  const wandstueck = (len, a, b, ry) => at(group(box(len, HH, .22, '#f1f3f4', 0, 0, -.11), box(len, .26, .02, B.dunkel, 0, 0, .01), box(len, .12, .34, B.dunkel, 0, HH, -.11), box(len, .03, .02, '#e8f5fb', 0, HH - .1, .012, G), box(len, .5, .02, B.kuehl, 0, 2.1, -.232, GLATT), range(Math.floor(len / 1.6), i => box(.02, HH - .3, .012, B.fuge, -len / 2 + (len % 1.6) / 2 + .8 + i * 1.6, .28, .004))), a, 0, b, ry);
  room(12, {
    size: [42, 30], bg: '#b9cfae', sky: '#ffffff', ground: '#aebc9c', hemi: .68, sun: { color: '#fff6e6', int: .54, pos: [8, 14, 8] }, rackType: 'cabinet',
    racks: HALLEN.flatMap(([a, b]) => REIHE.flatMap(k => row(10, a - 4.725, b + k, 1.05, 0))),
    items: [
      // Jede Halle gleich: hinten Notstrom und Arbeitsplatz, links vier Klimaschränke, Wände mit Durchgang
      ...HALLEN.flatMap(([a, b], i) => [
        ...S2.flatMap(s => [[null, a + s * (HW + TOR) / 4, b - HD / 2 - .11, 0, (HW - TOR) / 2, .24], [null, a - HW / 2 - .11, b + s * (HD + TOR) / 4, 0, .24, (HD - TOR) / 2]]), a < 0 || b < 0 ? [null, a < 0 ? a - HW / 2 - .11 : a, a < 0 ? b : b - HD / 2 - .11, 0, a < 0 ? .24 : TOR, a < 0 ? TOR : .24] : null, a < 0 && b < 0 ? [null, a, b - HD / 2 - .11, 0, TOR, .24] : null,
        [usv(5), a - 3.8, b - 5.32, 0, 5, .85], [arbeitsplatz(71 + i * 5), a + 2.9, b - 5.32, 0, 2.3, .8],
        ...[-4.35, -2.35, 2.35, 4.35].map(k => [MB.klima(B.kuehl), a - 7.52, b + k, H, 1.8, .85]), [plant({ s: 1, pot: '#f1f3f4' }), a + 7.5, b + 5.3, 0, .5, .5],
      ].filter(Boolean)),
      // Glasgänge: Sperrflächen nur auf den Scheiben
      ...S2.map(s => [() => gang(2 * RAND, 2.1), 0, s * HZ, 0, 0, 0]), ...S2.map(s => [() => gang(2 * RANDZ, 2.1), s * HX, 0, H, 0, 0]),
      ...S2.flatMap(a => S2.flatMap(b => S2.flatMap(q => [[null, a * (1.05 + RAND) / 2, b * HZ + q * 1.15, 0, RAND - 1.05, .14], [null, a * HX + q * 1.15, b * (1.05 + RANDZ) / 2, 0, .14, RANDZ - 1.05]]))),
      // Grün: Beete neben den Wegen, runder Baumplatz in der Mitte
      ...BEETE.map(([a, b, w, q]) => [null, a, b, 0, w, q]), [null, 0, 0, 0, 2.2, 2.2], [baum(1.35, 3), 0, 0, 0, 0, 0],
      ...S2.flatMap(a => S2.flatMap(b => [[baum(1, 5 + a), a * 2.2, b * 5.7, 0, 0, 0], [baum(1.05, 9 + b), a * 2.2, b * 13.3, 0, 0, 0], [laterne, a * 1.5, b * 2.75, 0, 0, 0], [laterne, a * 1.5, b * 9.7, 0, 0, 0], [laterne, a * 13.2, b * 1.3, 0, 0, 0], [hecke(5.6), a * 6.3, b * 1.78, 0, 0, 0], [hecke(5.6), a * 15.5, b * 1.78, 0, 0, 0]])),
      ...S2.flatMap(a => S2.map(b => [bank, a * 1.72, b * 4.1, -a * H, 0, 0])), ...[[0, 13.3], [19.9, 0], [-18.2, 0]].flatMap(([a, b]) => [[null, a, b, 0, 1.6, 1.6], [baum(1.15, 7), a, b, 0, 0, 0]]),
      // Grünstreifen hinten, links und rechts
      [null, 0, -14.4, 0, 42, 1.2], ...S2.map(a => [null, a * 11.6, 14.4, 0, 16.6, 1.2]), ...S2.flatMap(a => range(5, i => [hecke(2.7), a * (4.9 + i * 3.1), 14.45, 0, 0, 0])), [null, -20.05, 0, 0, 1.9, 30], ...S2.map(b => [null, 20.6, b * 8.6, 0, .8, 12.8]),
      ...[-17.4, -13.9, -11, -8.1, -5.4, 5.4, 8.1, 11, 13.9, 17.4].map((k, i) => [saeulenbaum(.95 + i % 3 * .05), k, -14.5, 0, 0, 0]), ...[-11.4, -8, -4.6, 0, 4.6, 8, 11.4].map((k, i) => [baum(1 + i % 2 * .12, i + 20), -20, k, 0, 0, 0]), ...S2.flatMap(b => range(4, i => [hecke(2.7), 20.6, b * (3.8 + i * 3.1), H, 0, 0])),
      // Fahrräder und Elektrokarren am hinteren Ende des Weges
      [raeder, 0, -12.65, 0, 2.6, 1.9], [karren, 0, -10.35, H, 2.5, 1.2], [saeule, -1.15, -11.35, 0, .32, .3],
    ],
    stations: [...HALLEN.map(([a, b]) => ({ x: a + 2.9, z: b - 4.47, ry: PI, act: 'type' })), ...S2.map(a => ({ x: a * HX - 6.55, z: -5.65, ry: -H, act: 'inspect' })), ...S2.map(a => ({ x: a * HX - 3.8, z: 3.65, ry: PI, act: 'inspect' })), { x: .85, z: 4.1, ry: -.6, act: 'drink' }, { x: -.7, z: -4.4, ry: .5, act: 'phone' }, { x: .9, z: 9.6, ry: .8, act: 'sweep' }, { x: -5.4, z: .4, ry: H, act: 'carry' }, { x: 0, z: -9.35, ry: PI, act: 'inspect' }],
    cat: { x: 1.72, y: .47, z: -3.8 },
    make(ticks) {
      const W = 42, d = 30, x = -W / 2, z = -d / 2, DU = B.dunkel, r = rng(12);
      const hallen = [], loch = [], weg = []; HALLEN.forEach(([a, b]) => { for (let i = 0; i < HW; i++) for (let k = 0; k < 12; k++) { const u = i - 7.5, v = k - 5.5, kalt = Math.abs(u) < 5.6 && (Math.abs(v - 2) < .6 && v > 2 || Math.abs(v + 2) < .6 && v < -2); (kalt ? loch : hallen).push([a + u, b + v * HD / 12, kalt ? '#d3e0e7' : (i + k) % 2 ? '#e6eaec' : '#eaeef0']); } });
      const inHalle = (a, b) => HALLEN.some(([u, v]) => Math.abs(a - u) < HW / 2 + .28 && Math.abs(b - v) < HD / 2 + .28), inBeet = (a, b) => BEETE.some(([u, v, w, q]) => Math.abs(a - u) < w / 2 && Math.abs(b - v) < q / 2), gruen = (a, b) => a < -19.1 || b < -13.8 || inBeet(a, b) || a > 20.2 && Math.abs(b) > 2.2 || b > 13.8 && Math.abs(a) > 3.3 && a < 19.9;
      for (let i = 0; i < 70; i++) for (let k = 0; k < 50; k++) { const a = x + .3 + i * .6, b = z + .3 + k * .6; if (!inHalle(a, b) && !gruen(a, b)) weg.push([a, b, ['#d3d5d2', '#cdd0cd', '#d8dad7', '#c8cbc9'][r() * 4 | 0]]); }
      const pflanzen = []; BEETE.forEach(([a, b, w, q], i) => { if (w < q) for (let k = 0; k < 9; k++) pflanzen.push([a + (r() - .5) * (w - .5), b + (r() - .5) * (q - .6), i]); });
      return [
        // Gelände: Rasenplatte mit Erdkante, gepflasterte Wege
        box(W, .5, d, '#8d7a62', 0, -1.02, 0), box(W, .5, d, '#86a865', 0, -.535, 0), platten(weg, .6, .59), platten(hallen, 1, .8, HD / 12), platten(loch, 1, .97, HD / 12),
        box(2 * RAND + 0, .02, d, '#c4c7c4', 0, -.03, 0), box(W, .02, 2 * RANDZ, '#c4c7c4', 0, -.031, 0), box(2.1, .02, d, '#c4c7c4', 19.95, -.03, 0), box(W, .02, 1.2, '#c4c7c4', 0, -.032, 14.4),
        [[-20.05, 0, 1.9, d], [.95, -14.4, 40.1, 1.2], [20.6, -8, .8, 11.6], [20.6, 8.6, .8, 12.8], [-11.2, 14.4, 15.8, 1.2], [11.6, 14.4, 16.6, 1.2]].concat(BEETE).map(([a, b, w, q]) => [box(w, .05, q, '#86a865', a, -.02, b), S2.map(s => [box(w + .1, .07, .06, '#b9bebc', a, -.02, b + s * q / 2), box(.06, .07, q + .1, '#b9bebc', a + s * w / 2, -.02, b)])]),
        [[0, 0, 1.05], [0, 13.3, .78], [19.9, 0, .78], [-18.2, 0, .78]].map(([a, b, R]) => [cyl(R, R, .34, '#c9cecd', a, 0, b, { seg: 40 }), cyl(R - .17, R - .17, .02, '#6f5b45', a, .33, b, { seg: 32 }), torus(R - .05, .05, '#b98d5e', a, .36, b, { rx: H, seg: 40 }), range(10, i => ball(.16, ['#7ea857', '#668f47'][i % 2], a + Math.sin(i * .628) * (R - .42), .3, b + Math.cos(i * .628) * (R - .42), { s: [1, .8, 1] }))]),
        pflanzen.map(([a, b, i], k) => ball(.13 + r() * .08, ['#6f9a4c', '#7ea857', '#93a7c9', '#e8ebe4'][k % 4], a, .02, b, { s: [1.1, .8, 1.1] })),
        // Hallen: Bodenplatte, Wände hinten und links mit Durchgang, schlanker Rahmen vorne
        HALLEN.map(([a, b], i) => { const x0 = a - HW / 2, z0 = b - HD / 2, lz = a > 0, hz = b > 0, L = (HW - TOR) / 2, M = (HD - TOR) / 2; return [
          box(HW + .5, .5, HD + .5, '#c3c9cc', a - .1, -.52, b - .1), box(HW + .06, .04, HD + .06, '#aab3b8', a, -.045, b), box(HW + .1, .035, .07, DU, a, -.03, b + HD / 2 + .02, GLATT), box(.07, .035, HD + .1, DU, a + HW / 2 + .02, -.03, b, GLATT),
          hz ? [S2.map(s => wandstueck(L, a + s * (HW + TOR) / 4, z0, 0)), box(TOR, .5, .22, '#f1f3f4', a, 2.4, z0 - .11), box(TOR, .12, .34, DU, a, HH, z0 - .11), S2.map(s => box(.07, 2.4, .28, DU, a + s * TOR / 2, 0, z0 - .11, GLATT)), box(TOR, .07, .28, DU, a, 2.36, z0 - .11, GLATT)] : wandstueck(HW, a, z0, 0),
          lz ? [S2.map(s => wandstueck(M, x0, b + s * (HD + TOR) / 4, H)), box(.22, .5, TOR, '#f1f3f4', x0 - .11, 2.4, b), box(.34, .12, TOR, DU, x0 - .11, HH, b), S2.map(s => box(.28, 2.4, .07, DU, x0 - .11, 0, b + s * TOR / 2, GLATT)), box(.28, .07, TOR, DU, x0 - .11, 2.36, b, GLATT)] : wandstueck(HD, x0, b, H),
          box(.34, HH + .12, .34, DU, x0 - .11, 0, z0 - .11, GLATT), box(.12, HH, .12, DU, a + HW / 2 - .06, 0, z0 + .06, GLATT), box(.12, HH, .12, DU, x0 + .06, 0, b + HD / 2 - .06, GLATT),
          sign(2, .46, null, '#4d5a63', 'Halle ' + (i + 1), a + 5.9, 2.1, z0 + .025, { alpha: true, f: .82 }),
          // Kaltgänge mit Portalen und Glasdach, Trassen darüber
          [-2, 2].map(k => [S2.map(s => portal(a + s * 5.35, b + k)), box(10.5, .03, 1.04, B.glas, a, 2.42, b + k, GL), [-.53, .53].map(q => box(10.6, .06, .05, DU, a, 2.4, b + k + q, GLATT))]), trasse(11.2, a, 2.62, b - 1, [a - 5.4, a, a + 5.4]),
          tube(B.kuehl, [[x0 + .18, 2.55, b - 5.4], [x0 + .18, 2.55, b + 5.4]], .1, {}), tube('#c9d3d8', [[x0 + .42, 2.55, b - 5.4], [x0 + .42, 2.55, b + 5.4]], .1, {}), [-4.35, -2.35, 2.35, 4.35].map(k => [tube(B.kuehl, [[x0 + .18, 2.5, b + k - .3], [x0 + .18, 1.9, b + k - .3]], .05, {}), tube('#c9d3d8', [[x0 + .42, 2.5, b + k + .3], [x0 + .42, 1.9, b + k + .3]], .05, {})]),
        ]; }),
        fans(ticks, [-1.6, -1.6, 0, 0, 1.6, 1.6].map((k, i) => [(i % 2 ? 1 : -1) * HX - 3.8 + k, 2.62, -13.68, 0]), .26, '#59646d', '#c9d1d6'),
        pools([...HALLEN.map(([a, b]) => [a, .02, b, 16, 11.6, '#cfe6f2', .12]), ...S2.flatMap(a => S2.flatMap(b => [[a * 1.5, .03, b * 2.75, 2.6, 2.6, '#ffe9c4', .1], [a * 1.5, .03, b * 9.7, 2.6, 2.6, '#ffe9c4', .1]]))]),
      ].flat(9);
    }
  });
})();
