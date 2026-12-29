/* Arbeitsplätze der Belegschaft: Tische mit Rechnern, Werkbank, Kühlgerät und Schaltschrank.
   Arbeit.place() sucht freie Bodenflächen im Raum, Arbeit.build() baut die Möbel. Verhalten der Figuren: js/world.js.
   Lage: Die Person schaut nach +z, die Tischkante liegt bei z = 0, der Stuhl davor bei z < 0. Alle Maße in Metern. */
const Arbeit = (() => {
  const T = THREE, PI = Math.PI, rnd = (a, b) => a + Math.random() * (b - a);
  // role = Figur (siehe WHO in js/people.js), w = Breite, t = Tiefe, v = Platz davor, sitz = Arbeit im Sitzen, fw = Breite des freien Platzes davor
  const ART = {
    trade: { role: 5, w: 2.5, t: .95, v: 1.3, sitz: 1, breit: .75, maus: .25 }, test: { role: 3, w: 1.9, t: .8, v: 1.3, sitz: 1, breit: .4, maus: .2 }, chefin: { role: 8, w: 1.6, t: .8, v: 1.3, sitz: 1, breit: .2, maus: .4 }, wache: { role: 7, w: 1.7, t: .8, v: 1.3, sitz: 1, breit: .55, maus: -.2 }, makler: { role: 9, w: 1.7, t: .8, v: 1.3, sitz: 1, breit: .4, maus: .3 },
    bank: { role: 2, w: 1.7, t: .75, v: .9 }, kuehl: { role: 4, w: 1.15, t: .6, v: .9 }, strom: { role: 6, w: 1.1, t: .4, v: .9 }, ich: { role: 0, w: 1.5, t: .75, v: 1.3, sitz: 1, breit: .3, maus: .3 }
  };
  const FOLGE = ['trade', 'test', 'bank', 'kuehl', 'chefin', 'makler', 'wache', 'strom', 'ich'];

  // ----- Bildschirminhalte: ein gemeinsames Bild mit 16 Feldern, das nur ab und zu neu gezeichnet wird -----
  const FW = 160, FH = 100; let cv = null, tex = null, mat = null, uhr = 0, dran = 0; const kurs = {};
  const feld = (i, f) => { const g = cv.getContext('2d'); g.save(); g.translate(i % 4 * FW, (i >> 2) * FH); g.beginPath(); g.rect(0, 0, FW, FH); g.clip(); f(g); g.restore(); };
  const grund = (g, c = '#0f1722') => { g.fillStyle = c; g.fillRect(0, 0, FW, FH); };
  function kerzen(i) { // Kursverlauf als Kerzen, wandert nach links
    const L = kurs[i] = kurs[i] || (() => { const l = []; let v = 50; for (let k = 0; k < 22; k++) { const o = v; v = Math.max(14, Math.min(86, v + rnd(-9, 10))); l.push([o, v, Math.max(o, v) + rnd(0, 6), Math.min(o, v) - rnd(0, 6)]); } return l; })();
    { const o = L[L.length - 1][1], v = Math.max(14, Math.min(86, o + rnd(-9, 9.5) + (50 - o) * .06)); L.push([o, v, Math.max(o, v) + rnd(0, 6), Math.min(o, v) - rnd(0, 6)]); L.shift(); }
    feld(i, g => { grund(g); g.strokeStyle = '#223044'; for (let y = 20; y < FH; y += 20) { g.beginPath(); g.moveTo(0, y); g.lineTo(FW, y); g.stroke(); } L.forEach(([o, c, h, l], k) => { const x = 6 + k * 6.9, up = c >= o; g.fillStyle = up ? '#36d27c' : '#ff5a5a'; g.fillRect(x + 1.8, FH - h, 1.2, h - l); g.fillRect(x, FH - Math.max(o, c), 5, Math.max(1.5, Math.abs(c - o))); }); });
  }
  function linie(i, col, bg) {
    const L = kurs[i] = kurs[i] || Array.from({ length: 40 }, (_, k) => 45 + Math.sin(k * .4) * 12 + rnd(-5, 5)); { const o = L[39]; L.push(Math.max(15, Math.min(88, o + rnd(-7, 7.4) + (52 - o) * .06))); L.shift(); }
    feld(i, g => { grund(g, bg); g.beginPath(); L.forEach((v, k) => g.lineTo(k * FW / 39, FH - v)); g.strokeStyle = col; g.lineWidth = 2.4; g.stroke(); g.lineTo(FW, FH); g.lineTo(0, FH); g.globalAlpha = .22; g.fillStyle = col; g.fill(); });
  }
  function buch(i) { feld(i, g => { grund(g); for (let k = 0; k < 11; k++) { const a = k < 5, w = rnd(18, 82); if (k == 5) { g.fillStyle = '#e8eef6'; g.fillRect(10, 46, 58, 6); continue; } g.globalAlpha = .3; g.fillStyle = a ? '#ff5a5a' : '#36d27c'; g.fillRect(FW - w, 4 + k * 8.6, w, 6.6); g.globalAlpha = 1; g.fillRect(10, 5.5 + k * 8.6, 34, 3.4); g.fillStyle = '#8fa2b8'; g.fillRect(62, 5.5 + k * 8.6, 22, 3.4); } }); }
  function kamera(i) { // Überwachungsbild: Gang mit Schränken, ab und zu geht jemand durch
    const n = i - 8, x = (kurs[i] = ((kurs[i] === undefined ? rnd(0, 260) : kurs[i]) + 9) % 260) - 20;
    feld(i, g => { grund(g, '#6c7a80'); g.fillStyle = '#4a565c'; g.beginPath(); g.moveTo(0, FH); g.lineTo(FW * .35, 34); g.lineTo(FW * .65, 34); g.lineTo(FW, FH); g.fill(); g.fillStyle = '#2c363b'; for (let k = 0; k < 4; k++) { const z = 1 - k * .22; if (n != 1) g.fillRect(k * 14 - 4, 16 + k * 5, 13, 74 * z); if (n != 2) g.fillRect(FW - 9 - k * 14, 16 + k * 5, 13, 74 * z); } if (x > 40 && x < 118) { g.fillStyle = '#dfe6e8'; g.fillRect(x, 48, 5, 5); g.fillStyle = '#93a3aa'; g.fillRect(x - 2, 53, 9, 14); g.fillRect(x - 1, 67, 3, 11); g.fillRect(x + 4, 67, 3, 11); } g.fillStyle = '#ff4040'; g.fillRect(8, 8, 5, 5); g.fillStyle = '#ffffff'; g.fillRect(17, 8.5, 26, 4); });
  }
  function fest() { // Bilder, die sich nicht ändern
    feld(4, g => { grund(g, '#ffffff'); g.fillStyle = '#2f7d5b'; g.fillRect(0, 0, FW, 12); for (let y = 0; y < 9; y++) for (let x = 0; x < 6; x++) { g.fillStyle = y ? (x == 5 ? '#d6efe0' : y % 2 ? '#f0f4f7' : '#fff') : '#cfdbe3'; g.fillRect(2 + x * 26.4, 15 + y * 9.3, 25, 8.3); g.fillStyle = '#54646f'; if (x) g.fillRect(8 + x * 26.4, 18 + y * 9.3, 8 + (x * 7 + y * 5) % 11, 2.6); else g.fillRect(4, 18 + y * 9.3, 18, 2.6); } });
    feld(12, g => { grund(g, '#f3f5f8'); g.fillStyle = '#2c4a78'; g.fillRect(0, 0, 34, FH); for (let k = 0; k < 7; k++) { g.fillStyle = k == 1 ? '#dbe7fb' : '#ffffff'; g.fillRect(38, 5 + k * 13.4, 118, 11.6); g.fillStyle = '#33404e'; g.fillRect(43, 8 + k * 13.4, 34 + k * 7 % 23, 2.8); g.fillStyle = '#9aa7b4'; g.fillRect(43, 12.5 + k * 13.4, 76 + k * 11 % 28, 2.2); } });
    feld(13, g => { grund(g, '#141a22'); const c = ['#7fd4f0', '#9be08a', '#f0c36a', '#c9d3de']; for (let y = 0; y < 13; y++) { let x = 6 + (y * 5 % 3) * 8; for (let k = 0; k < 4; k++) { const w = 8 + (y * 7 + k * 13) % 26; g.fillStyle = c[(y + k) % 4]; g.fillRect(x, 6 + y * 7, w, 3); x += w + 5; } } });
    feld(15, g => { grund(g, '#101820'); g.fillStyle = '#e8eef6'; g.fillRect(8, 8, 50, 5); for (let k = 0; k < 12; k++) { g.fillStyle = ['#36d27c', '#36d27c', '#f0c36a', '#36d27c', '#ff5a5a'][k * 7 % 5]; g.fillRect(8 + k % 6 * 25, 22 + (k / 6 | 0) * 36, 21, 30); } });
  }
  const LAUF = [() => kerzen(0), () => linie(5, '#4fc3f7', '#0f1722'), () => kerzen(1), () => buch(6), () => linie(14, '#ffb547', '#161a20'), () => kerzen(2), () => kamera(8), () => linie(7, '#36d27c', '#0f1722'), () => kamera(9), () => kerzen(3), () => kamera(10), () => kamera(11)];
  function schirme() { if (mat) return mat; cv = document.createElement('canvas'); cv.width = FW * 4; cv.height = FH * 4; fest(); LAUF.forEach(f => f()); tex = new T.CanvasTexture(cv); tex.anisotropy = 4; return mat = new T.MeshBasicMaterial({ map: tex }); }
  function tick(dt) { if (mat && (uhr -= dt) < 0) { uhr = .45; LAUF[dran = (dran + 1) % LAUF.length](); LAUF[dran = (dran + 1) % LAUF.length](); tex.needsUpdate = true; } } // reihum je zwei Felder

  // ----- Möbel -----
  const { box, cyl, ball, torus } = K, DU = '#2a2e36', MET = '#8d96a3';
  function build(art) {
    const A = ART[art], g = new T.Group(), P = [], add = (...m) => m.flat().forEach(x => g.add(x)), H = .74, tisch = (w, t, c, h = H, leg = DU) => { add(box(w, .035, t, c, 0, h - .035, t / 2)); for (const x of [-1, 1]) { add(box(.05, h - .035, .05, leg, x * (w / 2 - .06), 0, .07), box(.05, h - .035, .05, leg, x * (w / 2 - .06), 0, t - .07), box(.05, .04, t - .1, leg, x * (w / 2 - .06), 0, t / 2)); } add(box(w - .16, .3, .02, leg, 0, h - .37, t - .08)); };
    // Bildschirm: w × h, Mitte x, y, z, um ry zur Person gedreht, zeigt Feld f. fuss = Tischhöhe oder 0 für Halterung
    const schirm = (w, h, x, y, z, ry, f, fuss = H) => { const q = new T.Group(); q.add(box(w + .025, h + .025, .03, '#15171c', 0, -h / 2 - .0125, .02)); if (fuss) q.add(box(.05, y - fuss, .03, '#30343d', 0, fuss - y, .05), box(.24, .012, .16, '#30343d', 0, fuss - y, .05)); else q.add(box(.06, .06, .1, '#30343d', 0, -.03, .08)); q.position.set(x, y, z); q.rotation.y = ry; g.add(q); P.push([w, h, x, y, z, ry, f]); };
    const tast = (x = 0, z = .15, h = H) => add(box(.42, .018, .14, '#23262d', x, h, z), box(.4, .006, .12, '#4a505c', x, h + .016, z), box(.24, .004, .2, '#30343d', x - .33, h, z), box(.06, .026, .1, '#e9ecf0', x - .3, h + .003, z)); // Maus rechts von der Person
    const pc = (x, z) => add(box(.2, .42, .42, '#1c1f26', x, .02, z), box(.012, .3, .012, '#6fd3ff', x + (x > 0 ? -.106 : .106), .08, z - .12, { mat: 'glow' }));
    const papier = (x, z, h = H, ry = .2) => add(box(.21, .012, .29, '#f7f5ee', x, h, z, { ry }), box(.21, .004, .29, '#ffffff', x + .01, h + .012, z, { ry: ry + .15 }));
    const o = { art, A, group: g, stuhl: null, rotoren: [], tasse: null, z0: A.t };
    if (art == 'trade') { // großes Setup: acht Bildschirme in zwei Reihen auf Haltearmen
      tisch(A.w, A.t, '#3b2f2a'); add(box(A.w, .012, .03, '#6b5546', 0, H - .02, .012)); add(box(1.7, .05, .05, '#30343d', 0, 1.02, .8), box(1.7, .05, .05, '#30343d', 0, 1.42, .8)); for (const x of [-.55, .55]) add(box(.06, .76, .06, '#30343d', x, H, .82));
      [[-.93, -.42, .57, 0], [-.31, -.14, .71, 5], [.31, .14, .71, 1], [.93, .42, .57, 6]].forEach(([x, ry, z, f]) => schirm(.58, .35, x, 1.0, z, ry, f, 0)); [[-.93, -.42, .59, 7], [-.31, -.14, .73, 2], [.31, .14, .73, 14], [.93, .42, .59, 3]].forEach(([x, ry, z, f]) => schirm(.58, .35, x, 1.4, z, ry, f, 0));
      tast(); pc(1.02, .5); add(cyl(.045, .04, .09, '#c23a30', .62, H, .22), box(.075, .01, .15, '#15171c', .8, H, .2, { ry: -.3 })); papier(-.75, .25);
    } else if (art == 'test') { // Prüfstand: offene Halterung mit einer echten Karte aus dem Rack, daneben zwei Bildschirme mit Messkurven
      tisch(A.w, A.t, '#e4e7ea', H, '#5b6470'); schirm(.56, .34, -.28, 1.06, .56, -.12, 14); schirm(.56, .34, .33, 1.06, .56, .14, 15); tast(); add(box(.62, .03, .34, '#3a4049', -.0 + .62, H, .3), box(.52, .014, .3, '#1f7a4a', .62, H + .03, .3)); add(box(.03, .3, .03, MET, .36, H, .42), box(.03, .3, .03, MET, .88, H, .42), box(.55, .025, .025, MET, .62, H + .28, .42));
      { const m = o.halter = new T.Group(); m.position.set(.62, H + .19, .33); m.rotation.set(.12, PI, 0); m.scale.setScalar(.82); m.userData.live = 1; g.add(m); } add(box(.26, .16, .2, '#d9a62e', -.74, H, .5), box(.14, .09, .01, '#bff5cc', -.72, H + .04, .395, { mat: 'glow' }), cyl(.014, .014, .02, '#23262d', -.83, H + .07, .39, { rx: PI / 2 })); papier(-.68, .22);
    } else if (art == 'chefin') {
      tisch(A.w, A.t, '#8a5a3a', H, '#4a3427'); add(box(.42, .52, A.t - .16, '#7a4e32', .54, .1, A.t / 2)); for (let k = 0; k < 3; k++) add(box(.14, .02, .02, '#d8c08a', .54, .22 + k * .16, .07)); schirm(.6, .36, .06, 1.08, .55, 0, 4); schirm(.42, .27, -.5, 1.02, .5, -.4, 12); tast(); papier(.52, .26, H, -.15); papier(.6, .5, H, .1);
      add(cyl(.07, .08, .02, '#c9a24a', .7, H, .6), cyl(.011, .011, .3, '#c9a24a', .7, H + .02, .6), cyl(.05, .11, .11, '#2f6b55', .7, H + .3, .6)); for (let k = 0; k < 4; k++) add(box(.05, .25, .19, ['#c23a30', '#2f6aa8', '#e8b92e', '#3f8f5a'][k], -.72 + k * .055, H, .62));
    } else if (art == 'wache') { // vier Kamerabilder und ein Funkgerät
      tisch(A.w, A.t, '#4c5561', H, '#2f353e'); schirm(.54, .33, -.32, 1.02, .58, -.16, 8, 0); schirm(.54, .33, .32, 1.02, .58, .16, 9, 0); schirm(.54, .33, -.32, 1.39, .58, -.16, 10, 0); schirm(.54, .33, .32, 1.39, .58, .16, 11, 0); add(box(.06, .82, .06, '#30343d', 0, H, .7), box(1.0, .05, .04, '#30343d', 0, .98, .69), box(1.0, .05, .04, '#30343d', 0, 1.36, .69)); tast();
      add(box(.1, .05, .1, '#23262d', .6, H, .3), box(.05, .17, .035, '#16181e', .6, H + .04, .3), cyl(.005, .005, .12, '#16181e', .615, H + .2, .3), box(.34, .44, .05, '#5d6874', -.72, H, .7), box(.03, .06, .01, '#ffd23f', -.8, H + .26, .67), box(.03, .06, .01, '#e8edf2', -.7, H + .26, .67), box(.03, .06, .01, '#e8edf2', -.62, H + .14, .67)); papier(-.62, .28);
    } else if (art == 'makler') { // Anfragen, Auslastung der Karten, Telefon mit Hörer
      tisch(A.w, A.t, '#d9cbb8', H, '#4a3f63'); schirm(.56, .34, -.3, 1.06, .56, -.14, 12); schirm(.56, .34, .31, 1.06, .56, .14, 15); tast(); papier(-.68, .24); papier(-.6, .5, H, -.1);
      add(box(.19, .05, .17, '#2a2440', .66, H, .28), box(.09, .004, .06, '#7fe8ff', .69, H + .05, .32, { mat: 'glow' }), box(.055, .04, .19, '#6d5a98', .6, H + .052, .28), cyl(.045, .04, .09, '#6d5a98', .4, H, .24));
    } else if (art == 'ich') {
      tisch(A.w, A.t, '#c58f5a', H, '#3a3f48'); schirm(.62, .37, -.05, 1.08, .52, 0, 15); schirm(.42, .3, .5, 1.04, .46, .42, 13); tast(); pc(-.58, .42); papier(-.55, .24);
    } else if (art == 'bank') { // Werkbank: Matte, Lochwand mit Werkzeug, Schraubstock, Schubladen
      const h = .9; tisch(A.w, A.t, '#b98a5a', h, '#4d5663'); add(box(.5, .5, A.t - .14, '#c8473a', .52, .28, A.t / 2)); for (let k = 0; k < 3; k++) add(box(.44, .012, .01, '#7d2a22', .52, .4 + k * .14, .064), box(.16, .02, .025, '#e9ecf0', .52, .33 + k * .14, .055)); add(box(.95, .012, .5, '#2f6f8f', -.08, h, .32), box(A.w, .62, .03, '#59636f', 0, h, A.t - .03));
      const y = h + .32, z = A.t - .06; for (let k = 0; k < 5; k++) add(box(.022, .15, .015, MET, -.68 + k * .1, y, z), box(.034, .1, .03, ['#e8b92e', '#c23a30', '#2f6aa8', '#e8b92e', '#c23a30'][k], -.68 + k * .1, y + .13, z)); add(torus(.05, .012, MET, .0, y + .16, z), box(.026, .16, .015, MET, 0, y - .05, z), torus(.038, .01, MET, .15, y + .18, z), box(.022, .16, .015, MET, .15, y, z), box(.2, .07, .06, '#e8b92e', .46, y + .14, z - .02), box(.05, .14, .05, '#23262d', .4, y, z - .02));
      add(box(.12, .1, .16, '#3a6ea5', .72, h, .18), box(.17, .05, .05, MET, .72, h + .1, .13), cyl(.05, .05, .1, '#e9ecf0', -.72, h, .5), box(.01, .16, .01, '#c23a30', -.73, h + .05, .5), box(.01, .15, .01, '#e8b92e', -.7, h + .05, .51), box(.16, .05, .1, '#59636f', .5, h, .52)); o.ort = [0, h + .012, .3]; // hier liegt die ausgebaute Karte
    } else if (art == 'kuehl') { // Kühlgerät: zwei große Lüfter übereinander, Rohre nach hinten
      const h = 1.62; add(box(A.w, h, .44, '#dfe4e8', 0, .06, .36), box(A.w + .02, .05, .46, '#7d8894', 0, h + .05, .36), box(A.w - .06, .06, .4, '#5b6470', 0, 0, .36)); for (const x of [-1, 1]) add(box(.03, h - .06, .03, '#aeb8c2', x * (A.w / 2 - .02), .09, .135));
      for (const y of [.5, 1.2]) { add(cyl(.32, .32, .02, '#1b2027', -.12, y - .01, .135, { rx: PI / 2, seg: 26 }), torus(.325, .018, '#7d8894', -.12, y, .12, { seg: 28 })); for (const r of [.11, .22]) add(torus(r, .005, '#59636f', -.12, y, .088, { seg: 24 })); for (let k = 0; k < 4; k++) add(box(.64, .008, .008, '#59636f', -.12, y - .004, .09, { rz: k * PI / 4 })); const R = new T.Group(); for (let k = 0; k < 5; k++) { const b = box(.115, .24, .01, '#aab6c2', 0, .04, 0, { ry: .5 }), q = new T.Group(); q.add(b); q.rotation.z = k * PI * 2 / 5; R.add(q); } R.add(cyl(.05, .05, .04, '#3a6ea5', 0, -.02, 0, { rx: PI / 2 })); const n = K.bake(R); n.position.set(-.12, y, .108); n.userData.live = 1; g.add(n); o.rotoren.push(n); }
      for (let k = 0; k < 7; k++) add(box(.17, .012, .01, '#8d98a4', .42, .3 + k * .07, .135)); add(box(.17, .24, .02, '#30343d', .42, 1.18, .13), box(.12, .06, .01, '#7fe8ff', .42, 1.32, .118, { mat: 'glow' }), box(.02, .02, .01, '#5be07a', .37, 1.24, .118, { mat: 'glow' })); add(cyl(.045, .045, .5, '#c9753a', .3, h + .06, .46), cyl(.035, .035, .5, '#e9ecf0', .42, h + .06, .46));
    } else if (art == 'strom') { // Schaltschrank mit offener Tür
      const h = 1.85; add(box(.8, h, .32, '#9aa5b0', -.1, .05, .22), box(.72, h - .14, .02, '#d9dee3', -.1, .12, .062), box(.8, .05, .3, '#4c5561', -.1, 0, .22)); for (let r = 0; r < 4; r++) { add(box(.62, .16, .03, '#2f353e', -.1, .62 + r * .28, .045)); for (let k = 0; k < 8; k++) add(box(.055, .1, .03, '#eef1f4', -.35 + k * .072, .65 + r * .28, .03), box(.022, .035, .025, (r * 3 + k) % 9 == 4 ? '#c23a30' : '#30343d', -.35 + k * .072, .69 + r * .28, .015)); }
      add(box(.3, .1, .03, '#1b2027', -.24, 1.72, .045), box(.26, .06, .01, '#7dffb0', -.24, 1.74, .027, { mat: 'glow' }), box(.05, .05, .02, '#ffb02e', .1, 1.74, .035, { mat: 'glow' }), box(.03, .03, .02, '#ff5a5a', .2, 1.75, .035, { mat: 'glow' })); for (let k = 0; k < 5; k++) add(box(.022, .34, .02, ['#c23a30', '#2f6aa8', '#e8b92e', '#23262d', '#3f8f5a'][k], -.3 + k * .1, .2, .045));
      const d = new T.Group(); d.add(box(.76, h - .04, .025, '#aab4be', .38, .07, 0), box(.2, .18, .008, '#ffd23f', .4, 1.3, .015), box(.03, .12, .03, '#30343d', .7, .95, -.02)); d.position.set(.3, 0, .06); d.rotation.y = 1.9; g.add(d);
    }
    const U = window.Ultra && Ultra.arbeit, stat = U ? U(art, A, g.children.filter(c => c.userData.live), P) : K.bake(g); if (o.halter && !o.halter.parent) stat.add(o.halter); o.group = stat;
    if (P.length) { // alle Bildschirme eines Platzes in einem Netz
      const p = [], u = [], ix = [], E = new T.Euler(), v = new T.Vector3(); P.forEach(([w, h, x, y, z, ry, f], k) => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(-a * w / 2, b * h / 2, .003).applyEuler(E.set(0, ry, 0)); p.push(x + v.x, y + v.y, z + v.z); u.push((f % 4 + (a + 1) / 2 * .98 + .01) / 4, 1 - ((f >> 2) + (1 - b) / 2 * .98 + .01) / 4); } ix.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3); });
      const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(p, 3)); G.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); G.setIndex(ix); const m = new T.Mesh(G, schirme()); stat.add(m); o.bild = m;
    }
    if (A.sitz) { // Drehstuhl, rollt mit der Person
      const c = art == 'chefin' ? '#5a3a2a' : art == 'trade' ? '#8f2f3a' : art == 'wache' ? '#30363f' : art == 'makler' ? '#5d4c86' : '#3f6f9f', s = new T.Group(); for (let k = 0; k < 5; k++) { const a = k * PI * .4; s.add(box(.03, .03, .27, '#23262d', Math.sin(a) * .135, .06, Math.cos(a) * .135, { ry: a }), ball(.028, '#15171c', Math.sin(a) * .27, .002, Math.cos(a) * .27)); }
      s.add(cyl(.025, .025, .32, '#8d96a3', 0, .08, 0), box(.46, .075, .45, c, 0, .385, 0), box(.05, .3, .03, '#23262d', 0, .42, -.27), box(.43, .5, .06, c, 0, .56, -.265, { rx: -.1 })); for (const x of [-1, 1]) s.add(box(.03, .2, .03, '#23262d', x * .25, .42, -.06), box(.05, .025, .24, '#23262d', x * .25, .62, -.02)); o.stuhl = U ? Ultra.arbeitsstuhl(art) : K.bake(s); stat.add(o.stuhl);
      const t = K.bake(K.group(cyl(.04, .033, .09, '#f7f4ee', 0, 0, 0), cyl(.035, .035, .004, '#4a2c1c', 0, .087, 0), torus(.024, .006, '#f7f4ee', .045, .045, 0))); t.position.set(-.5, H, .16); t.visible = false; stat.add(t); o.tasse = t;
    }
    stat.traverse(m => { if (m.isMesh && m !== o.bild && m.material !== K.glow) m.castShadow = m.receiveShadow = true; }); return o;
  }
  function weg(o) { o.group.parent && o.group.parent.remove(o.group); o.group.traverse(m => { if (m.isInstancedMesh) m.dispose(); else if (m.isMesh) m.geometry.dispose(); }); }

  // ----- Freie Plätze suchen -----
  const welt = (p, x, z) => [p.x + Math.cos(p.ry) * x + Math.sin(p.ry) * z, p.z - Math.sin(p.ry) * x + Math.cos(p.ry) * z];
  function rechteck(p, x0, x1, z0, z1) { const a = welt(p, x0, z0), b = welt(p, x1, z1); return { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, w: Math.abs(a[0] - b[0]), d: Math.abs(a[1] - b[1]) }; }
  // Sperrflächen für die Wegsuche: Möbel und Stuhl, der Rest davor bleibt begehbar
  const sperre = p => { const A = ART[p.art], l = [rechteck(p, -A.w / 2, A.w / 2, 0, A.t)]; if (A.sitz) l.push(rechteck(p, -.33, .33, -A.v + .1, -.55)); return l; };
  // size, bl = belegte Rechtecke, vorn = Flächen vor den Racks (bleiben frei), schon = bereits gestellte Plätze. Gibt die besten Lagen zurück, beste zuerst
  function suche(art, size, bl, vorn, schon, mitte) {
    const A = ART[art], [w, d] = size, out = [], hit = (a, b, m) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + m && Math.abs(a.z - b.z) < (a.d + b.d) / 2 + m, eng = schon.flatMap(p => [rechteck(p, -ART[p.art].w / 2, ART[p.art].w / 2, -ART[p.art].v, ART[p.art].t)]);
    for (const [ry, straf] of [[PI, 0], [-PI / 2, 0], [PI / 2, 1.6], [0, 1.6]]) for (let x = -w / 2 + .1; x < w / 2; x += .2) for (let z = -d / 2 + .1; z < d / 2; z += .2) {
      const p = { art, x, z, ry }, M = rechteck(p, -A.w / 2, A.w / 2, 0, A.t), Z = rechteck(p, -A.w / 2, A.w / 2, -A.v, 0); if ([M, Z].some(r => r.x - r.w / 2 < -w / 2 + .06 || r.x + r.w / 2 > w / 2 - .06 || r.z - r.d / 2 < -d / 2 + .06 || r.z + r.d / 2 > d / 2 - .06)) continue;
      if (bl.some(b => hit(M, b, .05) || hit(Z, b, .02)) || vorn.some(b => hit(M, b, .1) || hit(Z, b, -.25)) || eng.some(b => hit(M, b, .3) || hit(Z, b, .12))) continue;
      const rand = Math.min(...[M.x - M.w / 2 + w / 2, M.z - M.d / 2 + d / 2, w / 2 - M.x - M.w / 2, d / 2 - M.z - M.d / 2]), hinten = [0, 0]; { const q = welt(p, 0, A.t); hinten[0] = Math.sin(ry) * q[0]; hinten[1] = Math.cos(ry) * q[1]; } const wand = (Math.abs(Math.sin(ry)) > .5 ? w / 2 : d / 2) - (Math.abs(Math.sin(ry)) > .5 ? hinten[0] : hinten[1]);
      p.s = straf + Math.min(wand, 3) * .8 + rand * .1 + Math.hypot(x - mitte.x, z - mitte.z) * .07; out.push(p);
    }
    out.sort((a, b) => a.s - b.s); const L = []; for (const p of out) { if (L.length > 9) break; if (!L.some(q => q.ry == p.ry && Math.hypot(q.x - p.x, q.z - p.z) < .9)) L.push(p); } return L;
  }
  return { ART, FOLGE, build, weg, tick, suche, sperre, welt, rechteck };
})();
window.Arbeit = Arbeit;
