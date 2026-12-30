/* Eingangstür je Gebäude: steht an der offenen Vorderseite des Raums wie ein stehen gebliebenes Stück Wand. Belegschaft und Einbrecher (js/world.js) gehen hier ein und aus.
   Tuer.build(Standort, { tuer: Stufe der Stahltür, cam: Stufe der Kameras }) = { group, set(o), tick(t, dt) }. Ursprung = Mitte der Schwelle, außen = +z. Öffnung 1 m breit, Band links, Schloss rechts (von außen gesehen).
   Zustand: zu/offen über auf (0 bis 1), Rütteln beim Aufhebeln über ruck(), Alarmlampe über alarm. */
window.Tuer = (() => {
  const T = THREE, B = 1, H = 2.08, D = .16;
  // [Wand, Rahmen, Türblatt, Art]: holz = Kassetten, brett = Latten, glas = Glasfüllung, blech = Stahlblech
  const ART = [['#cf7f88', '#fff0dc', '#f3e6d2', 'holz'], ['#8fb594', '#5a4a3a', '#6d5138', 'brett'], ['#f7dcaa', '#d8472f', '#e8573c', 'blech'], ['#cfa2c4', '#5b3a2c', '#7d4f3a', 'holz'], ['#a8563c', '#3d4a44', '#3f7a62', 'brett'], ['#e2cf9c', '#5a3c26', '#7a5232', 'glas'], ['#f1efe9', '#3b4550', '#5b6a78', 'glas'], ['#4f7d6a', '#e8862c', '#6f7a80', 'blech'],
    ['#d9dee2', '#3b4550', '#7d8b96', 'glas'], ['#c9d0d6', '#2c3640', '#5d6b77', 'blech'], ['#4b545d', '#23292f', '#6d7a86', 'glas'], ['#d4dade', '#34404a', '#8593a0', 'blech'], ['#e5e8ea', '#2c3640', '#5f7382', 'glas'], ['#8b9198', '#2a3036', '#6a747d', 'blech']];
  const box = (...a) => K.box(...a), glow = c => new T.MeshBasicMaterial({ color: c });
  function blatt(loc, st) { // Türblatt, Ursprung am Band
    const [, , c, art] = ART[loc] || ART[8], g = new T.Group(), m = B / 2, dunkel = '#' + new T.Color(c).multiplyScalar(.72).getHexString(), hell = '#' + new T.Color(c).lerp(new T.Color('#fff'), .18).getHexString(), add = (...a) => g.add(...a);
    if (st) { // Stahltür: glattes Blech, je Stufe mehr Riegel
      add(box(B - .02, H - .02, .075, '#8d98a3', m, .01, 0, { tex: 'metal_sheet' })); for (const s of [-1, 1]) { add(box(B - .16, .09, .015, '#5d6873', m, .1, s * .044), box(B - .16, .09, .015, '#5d6873', m, H - .2, s * .044)); for (const x of [.09, B - .09]) for (let y = .3; y < H - .2; y += .28) add(K.cyl(.016, .016, .012, '#c9d1d8', x, y, s * .044 - .006, { rx: Math.PI / 2, seg: 8 })); }
      for (let k = 0; k < st; k++) for (const s of [-1, 1]) add(box(B - .22, .075, .035, k % 2 ? '#d9a62e' : '#4c5762', m, .5 + k * .52, s * .055), box(.06, .13, .05, '#2f373f', B - .1, .47 + k * .52, s * .06));
      if (st > 2) for (const s of [-1, 1]) add(K.torus(.12, .016, '#c9d1d8', m, 1.32, s * .1, { seg: 18 }), box(.24, .022, .02, '#c9d1d8', m, 1.309, s * .1), box(.022, .24, .02, '#c9d1d8', m, 1.2, s * .1));
    } else {
      add(box(B - .02, H - .02, .05, c, m, .01, 0, { tex: art == 'blech' ? 'metal_sheet' : 'moebel' }));
      for (const s of [-1, 1]) {
        if (art == 'holz') for (const [y, h] of [[.18, .62], [.95, .92]]) for (const x of [.27, .73]) add(box(.34, h, .012, dunkel, x, y, s * .026), box(.27, h - .07, .012, hell, x, y + .035, s * .03));
        if (art == 'brett') { for (let k = 1; k < 5; k++) add(box(.012, H - .1, .006, dunkel, k * .2, .05, s * .026)); for (const y of [.25, 1.65]) add(box(B - .1, .13, .02, hell, m, y, s * .032)); }
        if (art == 'blech') for (let k = 0; k < 7; k++) add(box(B - .16, .02, .01, dunkel, m, .25 + k * .24, s * .028));
        if (art == 'glas') { add(box(B - .2, .5, .01, dunkel, m, .14, s * .027)); add(box(.7, 1.12, .008, '#a9dcec', m, .8, s * .029), box(.74, .03, .02, hell, m, .78, s * .03), box(.74, .03, .02, hell, m, 1.92, s * .03), box(.03, 1.12, .02, hell, .14, .8, s * .03), box(.03, 1.12, .02, hell, .86, .8, s * .03)); }
      }
    }
    for (const s of [-1, 1]) add(box(.05, .2, .015, '#cfd5da', B - .08, .96, s * .045), box(.13, .024, .024, '#e9edf0', B - .125, 1.07, s * .085), box(.024, .024, .05, '#e9edf0', B - .075, 1.07, s * .065)); // Drücker
    return K.bake(g);
  }
  function rahmen(loc, o) {
    const [w, r] = ART[loc] || ART[8], g = new T.Group(), add = (...a) => g.add(...a);
    for (const s of [-1, 1]) add(box(.3, H + .34, D, w, s * (B / 2 + .23), 0, 0, { tex: 'wall_plaster' }), box(.08, H + .05, D + .07, r, s * (B / 2 + .04), 0, 0), box(.31, .035, D + .02, '#3a2c3c', s * (B / 2 + .23), H + .34, 0));
    add(box(B + .16, .29, D, w, 0, H + .05, 0, { tex: 'wall_plaster' }), box(B + .16, .08, D + .07, r, 0, H, 0), box(B + .16, .035, D + .02, '#3a2c3c', 0, H + .34, 0)); // Wand mit dunkler Schnittkante, wie die anderen Wände
    add(box(B, .02, D + .1, '#8a8f94', 0, 0, 0, { tex: 'metal_sheet' }), box(.95, .025, .55, '#5b4a3c', 0, 0, .52, { tex: 'carpet' })); // Schwelle und Fußmatte
    for (const s of [-1, 1]) add(box(.12, .06, .06, '#2f373f', 0, H + .12, s * (D / 2 + .03))); // Sockel der Alarmlampe
    if (o.cam) { const c = '#eef1f3'; add(box(.05, .05, .16, '#59636c', B / 2 + .23, H + .2, D / 2 + .08), box(.09, .085, .2, c, B / 2 + .19, H + .11, D / 2 + .2, { ry: -.5, rx: .28 }), K.cyl(.03, .03, .03, '#17191d', B / 2 + .135, H + .115, D / 2 + .3, { rx: Math.PI / 2 + .28, ry: 0, seg: 10 })); if (o.cam > 1) add(box(.09, .085, .2, c, -B / 2 - .19, H + .11, -D / 2 - .2, { ry: Math.PI - .5, rx: .28 })); }
    return K.bake(g);
  }
  function build(loc, o = {}) {
    const group = new T.Group(), dreh = new T.Group(), lampen = []; let teile = [], key = ''; dreh.position.set(-B / 2, 0, 0); group.add(dreh);
    for (const s of [-1, 1]) { const m = new T.Mesh(new T.SphereGeometry(.055, 12, 8), glow('#5a1a18')); m.position.set(0, H + .15, s * (D / 2 + .075)); group.add(m); lampen.push(m); }
    const T1 = { group, auf: 0, soll: 0, v: 0, wackel: 0, alarm: 0, kaputt: false, set(p = {}) { const k = (p.tuer | 0) + '|' + Math.min(2, p.cam | 0); if (k == key) return false; key = k; for (const t of teile) { t.parent.remove(t); t.traverse(m => m.geometry && m.geometry.dispose()); } const a = rahmen(loc, p), b = blatt(loc, p.tuer | 0); group.add(a); dreh.add(b); teile = [a, b]; T1.stahl = p.tuer | 0; return true; },
      ruck(k = 1) { T1.wackel = k; }, // ein Stoß mit dem Brecheisen
      tick(t, dt) { // Feder: aufgestoßen schwingt sie nach
        const h = Math.min(dt, .04); T1.v += ((T1.soll - T1.auf) * (T1.hart ? 90 : 26) - T1.v * (T1.hart ? 7 : 8)) * h; T1.auf += T1.v * h; if (T1.auf < 0) { T1.auf = 0; T1.v = Math.abs(T1.v) * .2; } if (T1.auf > 1.12) { T1.auf = 1.12; T1.v *= -.35; }
        T1.wackel *= Math.exp(-7 * dt); dreh.rotation.y = T1.auf * 1.7 + Math.sin(t * 55) * .035 * T1.wackel + T1.wackel * .03 + (T1.kaputt && T1.soll < .1 ? .03 : 0);
        const a = T1.alarm * (.5 + .5 * Math.sin(t * 7)); for (const m of lampen) m.material.color.setRGB(.35 + .65 * a, .1 + .16 * a, .09 + .12 * a); } };
    T1.set(o); return T1;
  }
  return { build, B, H };
})();
