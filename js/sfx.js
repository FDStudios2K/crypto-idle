/* Klang: alles live synthetisiert (WebAudio), keine Dateien.
   Holz (Marimba), Metall (Glocke, Münze) und Bauch (tiefer Schlag); alles in C-Dur-Pentatonik, damit Töne und Musik zusammenpassen. */
window.Sfx = (() => {
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem('cryptominer.' + k); localStorage.setItem('cryptominer.' + k, v ? '1' : '0'); } catch (e) { } return null; };
  let on = store('sound') !== '0', mus = store('music') !== '0', hap = store('haptik') !== '0';
  // Lautstärke 0 bis 1 je Regler, 1 ist der volle Pegel. Im Quadrat, damit der halbe Regler auch halb so laut klingt
  const V = { all: 1, fx: 1, music: 1 }; try { const o = JSON.parse(localStorage.getItem('cryptominer.volume')) || {}; for (const k in V) if (o[k] >= 0 && o[k] <= 1) V[k] = +o[k]; } catch (e) { }
  const outV = () => .8 * V.all ** 2, fxV = () => on ? .9 * V.fx ** 2 : 0;
  let ctx = null, out, fx, music, rev, noise, lvl = 0, voices = 0, lastAt = {}, walk = 0, timer = 0, unlocked = false;
  let born = 0, builds = 0, broken = false, stale = false, probe = 0, seenT = -1, seenAt = 0; // Selbstheilung, siehe unten
  const now = () => performance.now(), IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || /Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
  const MAXV = 26, R = Math.random, PENTA = [0, 2, 4, 7, 9];
  const hz = m => 440 * 2 ** ((m - 69) / 12), pen = (i, base = 60) => base + 12 * Math.floor(i / 5) + PENTA[((i % 5) + 5) % 5];

  // ---------- Aufbau ----------
  function build() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) { } // mischt sich mit eigener Musik, achtet auf den Stummschalter
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { ctx = null; return false; }
    const c = ctx, warm = c.createBiquadFilter(), lim = c.createDynamicsCompressor(); out = c.createGain();
    warm.type = 'highshelf'; warm.frequency.value = 5200; warm.gain.value = -5;
    lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 18; lim.attack.value = .002; lim.release.value = .14; out.gain.value = outV();
    warm.connect(lim); lim.connect(out); out.connect(c.destination);
    fx = c.createGain(); fx.gain.value = fxV(); fx.connect(warm);
    music = c.createGain(); music.gain.value = 0; music.connect(warm);
    noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const n = noise.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = R() * 2 - 1;
    const len = Math.floor(c.sampleRate * 1.3), ir = c.createBuffer(2, len, c.sampleRate); // kleiner, dunkler Raum
    for (let ch = 0; ch < 2; ch++) { const a = ir.getChannelData(ch); let y = 0; for (let i = 0; i < len; i++) { const k = i / len; y += (R() * 2 - 1 - y) * (.5 - .4 * k); a[i] = y * (1 - k) ** 3; } }
    rev = c.createConvolver(); rev.buffer = ir; const wet = c.createGain(); wet.gain.value = .5; rev.connect(wet); wet.connect(warm);
    c.onstatechange = () => { if (c !== ctx) return; seenT = -1; if (c.state == 'running') { if (!document.hidden) startMusic(); } };
    voices = 0; lastAt = {}; born = now(); builds++; broken = stale = false; seenT = -1; if (c.state == 'running') startMusic(); return true;
  }
  const live = () => ctx && ctx.state == 'running';
  function wake() { if (ctx && ctx.state != 'running' && ctx.state != 'closed') { try { const p = ctx.resume(); p && p.catch(() => { }); } catch (e) { } } }

  /* Selbstheilung: iOS hält den Klang beim Verlassen der App, bei Anrufen oder Siri an ('suspended'/'interrupted') und lässt ihn danach oft nicht
     mehr los, manchmal meldet er sogar 'running', obwohl die Uhr steht. Darum: bei jeder Rückkehr und jeder Berührung wecken, nach 300 ms
     nachsehen, ob die Uhr wirklich läuft, und sonst den ganzen Klang neu aufbauen. */
  const want = () => on || mus;
  function drop() { const c = ctx; ctx = null; clearInterval(timer); timer = 0; if (!c) return; c.onstatechange = null; try { const p = c.close(); p && p.catch(() => { }); } catch (e) { } }
  function rebuild() { drop(); if (!build()) return false; wake(); blip(); check(1000); return true; }
  function blip() { try { const b = ctx.createBufferSource(); b.buffer = ctx.createBuffer(1, 1, 22050); b.connect(ctx.destination); b.start(0); } catch (e) { } } // stummer Ton schaltet iOS frei
  function check(ms = 300) { // läuft die Uhr nach ms wirklich weiter?
    clearTimeout(probe); const c = ctx, t0 = c.currentTime;
    probe = setTimeout(() => {
      if (c !== ctx || document.hidden || !want()) return; if (live() && c.currentTime > t0) { broken = false; return; }
      if (!broken && now() - born > 900) rebuild(); broken = true; // klappt es ohne Berührung nicht, erledigt es die nächste
    }, ms);
  }
  const frozen = () => { // 'running', aber die Uhr steht seit der letzten Probe
    if (!live()) return false; const t = ctx.currentTime, n = now(); if (t !== seenT) { seenT = t; seenAt = n; return false; } return n - seenAt > 250;
  };
  // Läuft bei jeder Berührung mit und kostet nichts, solange alles in Ordnung ist
  function unlock() {
    if (!want()) return; const ice = frozen();
    if (ctx && !stale && !ice && live()) { broken = false; unlocked = true; return; }
    if (!ctx) { if (!build()) return; } else if (ctx.state == 'closed' || stale || (ice || broken) && now() - born > 700) { rebuild(); unlocked = true; return; }
    wake(); blip(); check(now() - born < 700 ? 1000 : 300); unlocked = true;
  }
  let goneAt = 0;
  function gone() { if (!ctx || goneAt) return; goneAt = now(); clearTimeout(probe); stopMusic(); if (!IOS) try { const p = ctx.suspend(); p && p.catch(() => { }); } catch (e) { } } // iOS hält selbst an; ein eigenes suspend() verklemmt sich dort
  function back() {
    if (!ctx || document.hidden || !unlocked || !want()) return; const away = goneAt && now() - goneAt; goneAt = 0; seenT = -1;
    if (IOS && away > 1000) stale = true; // nach dem Hintergrund kann iOS stumm 'laufen': die erste Berührung baut sicherheitshalber neu auf
    wake(); if (live()) startMusic(); check();
  }
  if (typeof document != 'undefined') {
    for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(ev, unlock, { capture: true, passive: true }); // dauerhaft
    document.addEventListener('visibilitychange', () => document.hidden ? gone() : back());
    addEventListener('pagehide', gone); for (const ev of ['pageshow', 'focus']) addEventListener(ev, back);
    setInterval(() => { if (!ctx || !unlocked || document.hidden || !want()) return; if (broken) wake(); else if (frozen() || !live()) back(); }, 1500); // Unterbrechung ohne Verlassen (Anruf, Siri)
  }

  // ---------- Bausteine ----------
  // Hüllkurve + Panorama + Hallanteil; meldet die Stimme ab, wenn src endet
  function chain(t, v, a, dur, o, src) {
    const g = ctx.createGain(), dest = o.bus || fx; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setTargetAtTime(0, t + a, dur / 5);
    let last = g; if (o.pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = o.pan; g.connect(p); last = p; }
    last.connect(dest); let w = null; if (o.wet && (o.bus ? mus : on)) { w = ctx.createGain(); w.gain.value = o.wet * (o.bus ? music.gain.value : fx.gain.value); last.connect(w); w.connect(rev); }
    const c = ctx; voices++; src.onended = () => { if (c === ctx) voices--; g.disconnect(); if (last !== g) last.disconnect(); if (w) w.disconnect(); }; return g;
  }
  function osc(type, f, t, v, dur, o = {}) {
    const s = ctx.createOscillator(); s.type = type; s.frequency.setValueAtTime(Math.min(f, 18000), t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide || dur * .5));
    const g = chain(t, v, o.a || .002, dur, o, s); if (o.lp) { const l = ctx.createBiquadFilter(); l.type = 'lowpass'; l.frequency.setValueAtTime(o.lp, t); if (o.lpTo) l.frequency.exponentialRampToValueAtTime(o.lpTo, t + dur * .6); s.connect(l); l.connect(g); } else s.connect(g);
    s.start(t); s.stop(t + (o.a || 0) + dur * 1.25);
  }
  function hiss(t, v, dur, f, o = {}) {
    const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; const l = ctx.createBiquadFilter(); l.type = o.type || 'bandpass'; l.Q.value = o.q || 1; l.frequency.setValueAtTime(f, t); if (o.to) l.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    s.connect(l); l.connect(chain(t, v, o.a || .001, dur, o, s)); s.start(t, R() * .8); s.stop(t + (o.a || 0) + dur * 1.25);
  }
  const wood = (m, t, v = .3, o = {}) => { const f = hz(m), d = o.d || Math.min(.6, 90 / f + .16); osc('sine', f, t, v, d, o); osc('sine', f * 3.93, t, v * .26, d * .3, o); if (!o.soft) hiss(t, v * .3, .018, 2400, { ...o, wet: 0 }); };
  const bell = (m, t, v = .2, o = {}) => { const f = hz(m), d = o.d || 1; osc('sine', f, t, v, d, { wet: .3, ...o }); osc('sine', f * 2.005, t, v * .4, d * .6, o); if (!o.soft) osc('sine', f * 5.4, t, v * .12, d * .16, o); };
  const coin = (m, t, v = .16, o = {}) => { bell(m, t, v * .8, { d: .12, wet: .15, ...o }); bell(m + 5, t + .055, v, { d: .5, wet: .25, ...o }); hiss(t, v * .25, .02, 6000, o); };
  const thud = (t, v = .5, f = 150, d = .2) => osc('sine', f, t, v, d, { to: f * .33, glide: .08 });
  const click = (t, v = .16, f = 1900) => hiss(t, v, .014, f, { q: 2 });
  const run = (notes, t, gap, fn) => notes.forEach((n, i) => fn(n, t + i * gap, i));

  // ---------- Geräusche ----------
  const S = {
    tap(t, x) { // steigt mit der Combo die Tonleiter hoch und tänzelt dabei
      walk = R() < .3 ? -walk : [0, 1, 2, -1][Math.floor(R() * 4)]; const m = pen(Math.round(x * 11) + walk, 60) + (R() - .5) * .12, v = .085 + R() * .025, pan = (R() - .5) * .4;
      wood(m, t, v, { pan, wet: .06 + x * .12 }); thud(t, .045, 120, .06); if (x > .55) bell(m + 12, t + .01, .01 + x * .014, { d: .3, pan });
    },
    auto(t) { osc('sine', hz(60 + PENTA[Math.floor(R() * 3)]), t, .016, .07, { pan: (R() - .5) * .3 }); }, // Praktikant klickt: kaum hörbar
    crit(t, x) { thud(t, .2, 190, .16); const b = 4 + Math.round((x || 0) * 4); run([0, 2, 4, 7], t, .042, (n, a, i) => { wood(pen(b + n, 60), a, .13); bell(pen(b + n, 72), a, .03 + i * .01, { d: .55 }); }); },
    buy(t) { thud(t, .34, 170, .12); click(t, .2); const k = Math.floor(R() * 3); wood(pen(3 + k), t + .012, .3); coin(pen(6 + k), t + .06, .16); },
    buyBig(t) { thud(t, .6, 150, .3); hiss(t, .1, .25, 500, { to: 3000, a: .05 }); run([0, 2, 3, 5, 7], t + .02, .06, (n, a) => wood(pen(n), a, .28, { wet: .15 })); coin(84, t + .34, .18); coin(88, t + .43, .14, { pan: .3 }); },
    merge(t) { osc('triangle', 196, t, .16, .3, { to: 784, glide: .2, lp: 1400, wet: .2 }); hiss(t, .1, .2, 600, { to: 5000, a: .08 }); thud(t + .2, .42, 200, .18); bell(79, t + .2, .2, { d: .9 }); bell(84, t + .25, .13, { d: 1 }); },
    block(t, x) {
      const r = Math.max(0, Math.min(3, Math.round(x || 0))); thud(t, .4 + r * .1, 140, .2 + r * .1);
      if (!r) return run([0, 2, 4], t, .055, (n, a) => { wood(pen(5 + n), a, .22, { wet: .12 }); bell(pen(10 + n), a, .045, { d: .4 }); });
      if (r > 1) duck(r); const up = [[0, 2, 4, 5, 7], [0, 1, 2, 4, 5, 7, 9], [0, 2, 4, 5, 7, 9, 10, 12, 14]][r - 1], gap = .07 - r * .004, end = t + up.length * gap;
      run(up, t, gap, (n, a, i) => { wood(pen(n + 2), a, .26, { pan: Math.sin(i) * .4 }); bell(pen(n + 7), a, .08, { d: .5 + r * .2, pan: -Math.sin(i) * .4 }); });
      [60, 64, 67, 72].slice(0, r + 1).forEach((m, i) => bell(m + 12, end + i * .012, .1, { d: 1 + r * .5, wet: .5 }));
      if (r == 3) { thud(end, .75, 110, .6); hiss(end, .12, 1.2, 5000, { type: 'highpass', wet: .3 }); for (let i = 0; i < 9; i++) bell(pen(15 + Math.floor(R() * 7)), end + .15 + i * .11, .05, { d: .5, soft: 1, pan: R() * 1.4 - .7 }); }
    },
    gold(t) { run([7, 9, 12], t, .07, (n, a, i) => coin(pen(n), a, .17, { pan: (i - 1) * .3 })); bell(88, t + .24, .13, { d: 1.5, wet: .5 }); hiss(t, .05, .5, 7000, { type: 'highpass', a: .1 }); },
    fever(t) { hiss(t, .16, .55, 300, { to: 6000, a: .3 }); osc('triangle', 131, t, .18, .5, { to: 523, glide: .4, lp: 1600 }); run([5, 7, 9, 10, 12], t + .3, .05, (n, a) => { wood(pen(n), a, .3); bell(pen(n + 5), a, .07, { d: .6 }); }); thud(t + .55, .7, 160, .4); },
    move(t) { hiss(t, .13, .5, 250, { to: 1800, a: .2 }); run([48, 55, 60, 64, 67], t + .18, .085, (n, a) => { wood(n + 12, a, .28, { wet: .25 }); osc('triangle', hz(n), a, .1, .8, { lp: 900 }); }); thud(t + .62, .5, 130, .3); bell(84, t + .62, .13, { d: 1.4, wet: .4 }); },
    build(t) { [0, .15, .3].forEach((a, i) => { thud(t + a, .5, 210 - i * 12, .1); wood(50 + i * 2, t + a, .3, { d: .13 }); hiss(t + a, .14, .035, 1500 + i * 200); }); coin(79, t + .46, .13); hiss(t + .3, .07, .3, 900, { a: .06 }); },
    coin(t) { coin(79 + PENTA[Math.floor(R() * 3)], t, .14, { pan: (R() - .5) * .5 }); },
    sell(t, x) { click(t, .2); for (let i = 0; i < 5; i++) coin(pen(6 + i), t + i * .05 + R() * .012, .1, { pan: (i - 2) * .15 }); thud(t + .03, .25, 160, .1); bell(84, t + .27, .12, { d: .9 }); },
    loss(t) { [64, 60, 57].forEach((n, i) => wood(n, t + i * .11, .28, { soft: 1, d: .4 })); thud(t + .24, .25, 110, .22); },
    alarm(t) { [0, .16, .5, .66].forEach((a, i) => bell(i % 2 ? 83 : 79, t + a, .12, { d: .35 })); },
    news(t) { run([67, 72, 74], t, .09, (n, a) => wood(n, a, .22, { wet: .2 })); hiss(t, .05, .12, 3000); },
    fault(t) { for (let i = 0; i < 5; i++) hiss(t + i * .05 + R() * .03, .16, .02, 2500 + R() * 2500, { q: 3 }); osc('triangle', 196, t, .22, .3, { to: 110, glide: .28, lp: 900 }); wood(52, t + .22, .28); wood(51, t + .36, .28); },
    fix(t) { for (let i = 0; i < 4; i++) click(t + i * .042, .2, 1500 + i * 280); wood(67, t + .2, .28); wood(72, t + .28, .28); bell(84, t + .28, .12, { d: .7 }); },
    hire(t) { run([60, 64, 67, 72], t, .08, (n, a) => wood(n, a, .27, { wet: .15 })); osc('sine', 660, t + .4, .09, .16, { to: 990, glide: .1, a: .02 }); osc('sine', 880, t + .55, .09, .22, { to: 1180, glide: .12, a: .02 }); },
    level(t) { run([3, 5, 7, 8], t, .065, (n, a) => { wood(pen(n), a, .28); bell(pen(n + 5), a, .05, { d: .5 }); }); thud(t + .2, .35, 160, .2); },
    error(t) { wood(48, t, .32, { soft: 1, d: .13 }); wood(47, t + .09, .3, { soft: 1, d: .16 }); },
    tabs(t) { wood(72 + PENTA[Math.floor(R() * 3)], t, .09, { d: .09 }); click(t, .07, 2300); },
    ach(t) { duck(1); run([5, 7, 9, 12], t, .1, (n, a) => { bell(pen(n), a, .14, { d: 1.1, wet: .4 }); wood(pen(n), a, .2); }); [72, 76, 79].forEach(n => bell(n, t + .45, .07, { d: 1.8, wet: .5 })); },
    fork(t) { duck(3); hiss(t, .18, 1.5, 200, { to: 5000, a: 1 }); osc('sine', 65, t, .4, 1.7, { to: 262, glide: 1.4, a: .3 }); run([0, 2, 4, 5, 7, 9, 10, 12, 14, 15], t + .4, .1, (n, a, i) => bell(pen(n), a, .1, { d: 1, wet: .5, pan: i / 9 * 1.2 - .6 })); thud(t + 1.5, .85, 120, .9); [48, 60, 64, 67, 72, 79].forEach(n => bell(n + 12, t + 1.5, .08, { d: 3, wet: .7 })); },
  };
  // Erweiterungen: Lootbox, Forschung, eigener Coin, Weltereignisse, Paketbote
  Object.assign(S, {
    box(t) { thud(t, .3, 130, .12); hiss(t + .03, .2, .16, 900, { to: 4200, q: .8 }); for (let i = 0; i < 6; i++) hiss(t + .2 + i * .032 + R() * .012, .15, .03, 1800 + i * 420, { q: 1.6, pan: (i - 2.5) * .12 }); hiss(t + .42, .12, .14, 3200, { to: 900 }); wood(55, t + .46, .24); wood(62, t + .53, .22); }, // Klebeband reißen, Deckel auf
    // Geschenkpaket auspacken (js/ui-loot.js)
    drop(t) { thud(t, .75, 135, .24); hiss(t, .16, .09, 700, { q: .7, to: 260 }); wood(48, t, .26, { d: .16 }); for (let i = 0; i < 4; i++) wood(60 + R() * 14, t + .07 + i * .045 + R() * .02, .06, { d: .05, pan: R() - .5 }); }, // landet, innen klappert es
    knock(t) { [0, .085, .2].forEach((a, i) => { thud(t + a, .11 - i * .02, 190, .06); wood(55 + i * 3 + R() * 2, t + a, .055, { d: .06 }); }); }, // da will etwas raus
    shake(t, x) { const n = 4 + Math.round(x || 1) * 2; for (let i = 0; i < n; i++) { const a = t + i * .045 + R() * .012; hiss(a, .07 + (x || 1) * .015, .03, 900 + R() * 2200, { q: 1.4, pan: i % 2 ? .35 : -.35 }); wood(58 + R() * 16 + (x || 1) * 2, a, .09, { d: .06, pan: i % 2 ? .35 : -.35 }); } thud(t, .28 + (x || 1) * .07, 165, .14); bell(pen(5 + (x || 1) * 2), t + .02, .07, { d: .5 }); if (x == 2) hiss(t + .05, .2, .17, 1200, { to: 5200, q: .8 }); }, // beim zweiten Mal reißt ein Band
    charge(t, d) { d = Math.max(.25, d || .6); duck(1); osc('triangle', 110, t, .15, d * 1.2, { to: 660, glide: d, a: d * .8, lp: 700, lpTo: 3200 }); hiss(t, .1, d, 300, { to: 5200, a: d * .85, q: .9 }); const n = Math.round(6 + d * 9); for (let i = 0; i < n; i++) { const k = i / n; wood(60 + k * 19, t + d * (1 - (1 - k) ** 1.7), .05 + k * .1, { d: .06, pan: i % 2 ? .3 : -.3 }); } }, // Spannung steigt, der Wirbel wird schneller
    burst(t, x) { const r = Math.max(0, Math.min(3, Math.round(x || 0))); hiss(t, .32, .22 + r * .06, 2600, { to: 300, q: .5 }); thud(t, .75, 120, .35 + r * .1); osc('sine', 300, t, .16, .3, { to: 1250, glide: .16 }); hiss(t + .05, .07, .7, 6500, { type: 'highpass', wet: .3 }); S.reveal(t + .04, r); },
    pop(t, x) { const m = pen(5 + Math.min(12, x || 0), 60); osc('sine', hz(m) * .7, t, .17, .1, { to: hz(m) * 1.5, glide: .05 }); wood(m + 12, t + .03, .1, { d: .12 }); hiss(t, .05, .05, 1600); }, // eine Karte springt heraus
    reveal(t, x) { // Seltenheit 0..3
      const r = Math.max(0, Math.min(3, Math.round(x || 0))); osc('triangle', 220, t, .12, .22, { to: 520 + r * 130, glide: .18, lp: 1500 }); if (r > 1) duck(r);
      const e = t + .16 + r * .05; thud(e, .3 + r * .13, 150, .16 + r * .12); [[0, 2], [0, 2, 4, 7], [0, 2, 4, 5, 7, 9], [0, 2, 4, 5, 7, 9, 10, 12, 14]][r].forEach((n, i) => { const a = e + i * .058; bell(pen(6 + n), a, .11, { d: .5 + r * .25, wet: .2 + r * .1, pan: Math.sin(i * 1.7) * .4 }); if (r) wood(pen(3 + n), a, .2); });
      if (r == 3) { [60, 64, 67, 72, 76].forEach(m => bell(m + 12, e + .56, .07, { d: 2.6, wet: .6 })); hiss(e + .5, .09, 1, 6000, { type: 'highpass', wet: .3 }); thud(e + .56, .7, 110, .6); }
    },
    research(t) { osc('sine', 330, t, .1, .3, { to: 990, glide: .28, a: .03, wet: .3 }); for (let i = 0; i < 5; i++) hiss(t + i * .05, .05, .025, 1200 + i * 500, { q: 6 }); run([4, 7, 9, 11], t + .24, .075, (n, a) => { bell(pen(n), a, .12, { d: .9, wet: .4 }); wood(pen(n), a, .16); }); },
    launch(t) { duck(2); hiss(t, .2, .9, 220, { to: 5200, a: .55 }); osc('triangle', 98, t, .2, .9, { to: 784, glide: .8, lp: 1500, a: .1 }); thud(t + .78, .75, 140, .4); run([5, 7, 9, 12, 14], t + .8, .06, (n, a) => { bell(pen(n), a, .13, { d: 1.1, wet: .4 }); wood(pen(n), a, .24); }); coin(88, t + 1.15, .14); },
    rug(t) { osc('triangle', 784, t, .2, 1, { to: 78, glide: .85, lp: 1700 }); hiss(t, .1, .5, 3500, { to: 300 }); [67, 64, 60, 55].forEach((m, i) => wood(m, t + .12 + i * .13, .24, { soft: 1, d: .3 })); thud(t + .86, .7, 105, .45); hiss(t + .86, .13, .22, 500); for (let i = 0; i < 4; i++) bell(76 - i * 3 + R(), t + 1 + i * .09, .05, { d: .25, pan: R() - .5 }); }, // alles rutscht weg, ein paar Münzen kullern nach
    event_good(t) { duck(1); [[67, 0], [67, .11], [72, .22], [76, .4]].forEach(([m, a]) => { wood(m, t + a, .28, { wet: .25 }); bell(m + 12, t + a, .07, { d: .8, wet: .35 }); }); osc('triangle', hz(60), t + .4, .1, .7, { lp: 1000 }); osc('triangle', hz(67), t + .4, .08, .7, { lp: 1000 }); },
    event_bad(t) { duck(1); [[62, 0], [62, .13], [56, .28]].forEach(([m, a]) => { wood(m, t + a, .32, { soft: 1, d: .4 }); osc('triangle', hz(m - 12), t + a, .15, .35, { lp: 700 }); }); thud(t + .28, .5, 95, .45); hiss(t + .28, .06, .5, 260); },
    choice(t) { wood(67, t, .22, { wet: .2 }); wood(74, t + .13, .22, { wet: .25 }); bell(86, t + .13, .05, { d: .7, wet: .4 }); },
    thunder(t) { const p = R() - .5; hiss(t, .075, .1, 1400, { type: 'lowpass', to: 300, pan: p }); for (let i = 0; i < 4; i++) hiss(t + .08 + i * .3 + R() * .16, .13 - i * .022, .7, 170 - i * 18, { type: 'lowpass', to: 60, a: .06, wet: .35, pan: p * .6 }); }, // leise und weit weg
    stamp(t) { thud(t, .6, 170, .12); hiss(t, .16, .045, 700, { q: .8 }); wood(45, t, .3, { d: .14 }); hiss(t + .13, .05, .09, 2600); click(t + .2, .08, 1500); },
    courier(t) { [0, .16].forEach(a => { bell(88, t + a, .15, { d: .55, wet: .25 }); bell(93, t + a + .035, .09, { d: .4 }); click(t + a, .06, 4200); }); }, // Fahrradklingel
    power(t) { osc('sawtooth', 55, t, .13, 1.2, { to: 110, glide: .9, a: .3, lp: 260, lpTo: 1300 }); osc('sine', 82, t, .3, 1.2, { to: 165, glide: .9, a: .25 }); hiss(t, .08, .8, 400, { to: 4000, a: .6 }); thud(t + .85, .6, 130, .35); [60, 67, 72, 79].forEach((m, i) => bell(m, t + .85 + i * .05, .1, { d: 1.6, wet: .5 })); },
  });
  // Casino (js/ui-casino.js): Walzen, Karten, Jetons, Kugel
  Object.assign(S, {
    ca_walze(t) { hiss(t, .07, .5, 500, { to: 1500, a: .12, q: .7 }); for (let i = 0; i < 9; i++) click(t + i * .05, .035, 1300 + i * 60); thud(t, .16, 170, .08); },
    ca_stopp(t, x) { thud(t, .26 + x * .03, 165, .1); wood(50 + x * 2, t, .16, { d: .1, pan: (x - 2) * .2 }); click(t + .012, .09, 1500); },
    ca_scatter(t, x) { const n = Math.max(1, x); thud(t, .34, 150, .18); [0, 2, 4].forEach((k, i) => bell(pen(5 + n * 2 + k), t + i * .05, .1 + n * .015, { d: .7 + n * .15, wet: .4 })); },
    ca_berg(t) { [0, .11].forEach(a => { bell(91, t + a, .1, { d: .35, wet: .3 }); wood(55, t + a, .2, { d: .09 }); }); hiss(t, .1, .05, 3000); },
    ca_muenze(t, x) { coin(pen(8 + x), t, .12, { pan: (x - 2) * .2 }); thud(t, .14, 190, .07); },
    ca_spannung(t, x) { S.charge(t, x || 1.2); },
    ca_linie(t, x) { const r = Math.max(0, Math.min(3, Math.round(x || 0))); run([[0, 2, 4], [0, 2, 4, 5], [0, 2, 4, 5, 7], [0, 2, 4, 5, 7, 9]][r], t, .055, (n, a, i) => { wood(pen(5 + r + n), a, .2, { wet: .12 }); bell(pen(10 + r + n), a, .05 + r * .012, { d: .45 + r * .15 }); }); },
    ca_frei(t) { S.fever(t); [60, 64, 67, 72].forEach((m, i) => bell(m + 12, t + .62 + i * .06, .09, { d: 1.8, wet: .5 })); },
    ca_knall(t) { hiss(t, .15, .16, 2400, { to: 400, q: .6 }); thud(t, .32, 140, .14); for (let i = 0; i < 4; i++) bell(pen(12 + Math.floor(R() * 6)), t + .02 + i * .03, .035, { d: .25, soft: 1, pan: R() - .5 }); },
    ca_sammel(t, x) { const m = pen(5 + Math.min(14, x)); coin(m, t, .13, { pan: (R() - .5) * .5 }); wood(m - 12, t, .12); },
    ca_faktor(t, x) { const n = Math.min(9, Math.round(Math.log2(1 + x) * 2)); bell(pen(6 + n), t, .13, { d: .9, wet: .35 }); bell(pen(9 + n), t + .07, .1, { d: 1, wet: .35 }); osc('triangle', 260, t, .09, .2, { to: 700 + n * 60, glide: .16, lp: 1700 }); },
    ca_tresor(t, x) { thud(t, .55, 100, .3); hiss(t, .15, .12, 900, { q: 2 }); wood(43, t, .3, { d: .3 }); [79, 84].forEach((m, i) => bell(m + (x || 0) * 2, t + .1 + i * .08, .11, { d: 1.1, wet: .4 })); },
    ca_gross(t, x) { S.block(t, x); [0, .35, .7].slice(0, x).forEach(a => { hiss(t + .5 + a, .1, .5, 5200, { type: 'highpass', wet: .3 }); run([9, 11, 12, 14], t + .5 + a, .05, (n, b, i) => coin(pen(n), b, .07, { pan: i % 2 ? .4 : -.4 })); }); },
    ca_platz(t, x) { hiss(t, .1, .07, 2000, { to: 700, pan: (x - 2) * .1 }); osc('sine', hz(pen(4 + Math.min(12, x))), t, .13, .09, { to: hz(pen(9 + Math.min(12, x))), glide: .05 }); },
    ca_kugel(t, x) { hiss(t, .09, .1, 5000, { q: 3 }); for (let i = 0; i < 3; i++) hiss(t + i * .04, .09, .02, 2600 + R() * 3000, { q: 5 }); bell(pen(8 + Math.min(10, Math.round(Math.log2(1 + x) * 2))), t + .02, .12, { d: .8, wet: .4 }); },
    ca_karte(t) { hiss(t, .13, .09, 2600, { to: 5200, q: .7, a: .02 }); click(t + .085, .13, 1700); },
    ca_jeton(t) { [0, .035].forEach((a, i) => { bell(96 - i * 3 + R(), t + a, .045, { d: .09, soft: 1 }); hiss(t + a, .1, .014, 4200, { q: 3 }); }); thud(t, .1, 230, .04); },
    ca_jetons(t) { for (let i = 0; i < 6; i++) { const a = t + i * .042 + R() * .015; bell(93 + R() * 5, a, .035, { d: .08, soft: 1, pan: R() * .6 - .3 }); hiss(a, .08, .014, 3600 + R() * 1500, { q: 3 }); } },
    ca_schieb(t) { hiss(t, .08, .35, 900, { to: 1900, a: .06, q: .8 }); S.ca_jetons(t + .12); },
    ca_neben(t) { S.ca_linie(t, 3); coin(88, t + .4, .12); },
    ca_verkauft(t) { wood(52, t, .26, { soft: 1, d: .2 }); wood(48, t + .12, .26, { soft: 1, d: .3 }); },
    ca_gut21(t) { run([5, 7, 9], t, .06, (n, a) => bell(pen(n + 5), a, .08, { d: .7, wet: .3 })); },
    ca_gewonnen(t, x) { S.ca_linie(t, Math.min(3, 1 + (x || 0))); coin(84, t + .3, .13); },
    ca_gleich(t) { wood(64, t, .2, { soft: 1 }); wood(64, t + .13, .16, { soft: 1 }); },
    ca_verloren(t) { [60, 57].forEach((m, i) => wood(m, t + i * .13, .2, { soft: 1, d: .3 })); },
    ca_kugelstart(t) { click(t, .2, 1500); hiss(t, .06, 1.1, 1100, { to: 1700, a: .1, q: 1.6 }); },
    ca_kugelroll(t, x) { hiss(t, .03 + x * .03, .13, 900 + x * 800, { q: 2.2, a: .03, pan: Math.sin(t * (3 + x * 6)) * .5 }); },
    ca_kugelschlag(t, x) { bell(93 + R() * 4, t, .05 + x * .05, { d: .08, soft: 1, pan: R() * .6 - .3 }); wood(72 + R() * 6, t, .07 + x * .12, { d: .06 }); hiss(t, .06 + x * .08, .012, 3600); },
    ca_kugelfach(t) { wood(60, t, .24, { d: .12 }); thud(t, .2, 180, .08); bell(84, t + .06, .08, { d: .7, wet: .3 }); },
  });
  const GAP = { ca_kugelroll: .07, ca_karte: .05, ca_linie: .15, ca_gross: .5, thunder: 1.5, knock: .4, charge: .2, drop: .15, box: .2, stamp: .08, reveal: .1, tap: .028, coin: .05, tabs: .04, error: .12, crit: .06, buy: .045, block: .12, fault: .5, alarm: .5 }; // Mindestabstand
  function play(name, x = 0) {
    if (!on || !S[name]) return; if (!live()) return wake();
    const t = ctx.currentTime + .004; if (t - (lastAt[name] ?? -9) < (GAP[name] ?? .03)) return;
    const soft = name == 'tap' || name == 'auto' || name == 'coin' || name == 'tabs'; if (voices > (soft ? MAXV : name == 'pop' ? MAXV * 4 : MAXV * 2.5)) return; lastAt[name] = t;
    try { S[name](t, +x || 0); } catch (e) { }
  }

  // ---------- Musik: ruhiger Lo-Fi-Loop, jeder Fortschritt bringt eine Schicht dazu ----------
  const CH = [[53, [57, 60, 64, 67]], [52, [55, 59, 62, 67]], [50, [53, 57, 60, 64]], [48, [55, 59, 62, 64]], [53, [57, 60, 64, 67]], [55, [57, 60, 62, 65]], [57, [55, 60, 64, 67]], [48, [55, 59, 62, 64]]]; // Fmaj9 Em7 Dm9 Cmaj9 | Fmaj9 G9sus Am7 Cmaj9
  let step = 0, next = 0, mel = 7, motif = [];
  const vol = () => mus ? Math.max(.36, .6 - lvl * .04) * V.music ** 2 : 0; // wenige Schichten brauchen mehr Pegel
  function duck(r) { if (!ctx || !mus) return; const g = music.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(vol() * .4, t, .04); g.setTargetAtTime(vol(), t + .5 + r * .5, .5); }
  function startMusic() {
    if (!ctx || !live()) return; const t = ctx.currentTime; music.gain.cancelScheduledValues(t); music.gain.setTargetAtTime(vol(), t, builds > 1 ? .2 : .8);
    if (mus && !timer) { next = t + .15; timer = setInterval(sched, 90); }
  }
  function stopMusic() { clearInterval(timer); timer = 0; if (ctx) { const t = ctx.currentTime; music.gain.cancelScheduledValues(t); music.gain.setTargetAtTime(0, t, .15); } }
  function sched() {
    if (!live()) return; if (next < ctx.currentTime - .3) next = ctx.currentTime + .1; const st = 60 / (70 + lvl * .8) / 4;
    while (next < ctx.currentTime + .28) { const sw = step % 2 ? st * .2 : 0; try { note(step, next + sw + R() * .008, st); } catch (e) { } step = (step + 1) % 1024; next += st; }
  }
  function note(n, t, st) {
    const q = n % 16, bar = Math.floor(n / 16), [root, ch] = CH[bar % 8], o = { bus: music }, L = lvl, calm = bar % 16 > 13; // alle 16 Takte kurz durchatmen
    if (q == 0 || q == 10 && R() < .45) ch.forEach((m, i) => { const a = t + i * .018, v = (q ? .05 : .085); osc('triangle', hz(m), a, v, st * (q ? 6 : 13), { ...o, a: .015, lp: 900, lpTo: 420, wet: .2, pan: (i - 1.5) * .2 }); if (L > 3) osc('sine', hz(m) * 1.004, a, v * .5, st * 12, { ...o, a: .03 }); });
    if (L >= 1 && (q == 0 || q == 7 && R() < .5 || q == 10)) osc('sine', hz(root - 12 + (q == 7 ? 7 : 0)), t, .3, st * 5, { ...o, a: .012 }), osc('triangle', hz(root - 12), t, .06, st * 3, { ...o, lp: 300 });
    if (q == 0 && bar % 4 == 0 || !motif.length) motif = Array.from({ length: 16 }, (_, i) => R() < (i % 2 ? .1 : .3) + L * .012 ? Math.floor(R() * 5) - 2 : null); // kleines Motiv, vier Takte lang wiederholt
    if (motif[q] != null && bar % 2 == (L < 2 ? 1 : bar % 2) && R() < .85) { mel = Math.max(4, Math.min(12, mel + motif[q])); wood(pen(mel), t, .1 + R() * .04, { ...o, soft: 1, wet: .35, pan: .25, d: .5 }); }
    if (L >= 2 && !calm && (q == 0 || q == 8 && L > 6 || q == 10 && bar % 2)) osc('sine', 115, t, .42, .22, { ...o, to: 42, glide: .09 });
    if (L >= 3 && !calm && q % 4 == 2) hiss(t, .035 + R() * .02, .04, 7000, { ...o, type: 'highpass' });
    if (L >= 4 && !calm && (q == 4 || q == 12)) { hiss(t, .1, .11, 1700, { ...o, wet: .2 }); osc('triangle', 185, t, .08, .08, o); }
    if (L >= 5 && !calm && q % 2 && R() < .5) hiss(t, .016, .03, 8000, { ...o, type: 'highpass', pan: -.3 });
    if (L >= 6 && q % 2 == 0 && bar % 4 > 1) wood(ch[(q / 2) % 4] + 12, t, .05, { ...o, soft: 1, pan: -.35, wet: .3 });
    if (L >= 8 && q == 0 && bar % 2 == 0) [0, 2].forEach(i => osc('sawtooth', hz(ch[i]) * (1 + (i - 1) * .003), t, .022, st * 30, { ...o, a: 1.2, lp: 700, wet: .5, pan: i - 1 > 0 ? .5 : -.5 }));
    if (L >= 9 && (q == 6 || q == 14) && R() < .5) bell(pen(10 + Math.floor(R() * 6)), t, .035, { ...o, d: 1.6, soft: 1, wet: .6, pan: R() - .5 });
    if (L >= 11 && q == 0 && bar % 4 == 0) bell(root + 24, t, .05, { ...o, d: 3, wet: .6 });
    if (R() < .12) hiss(t + R() * st, .012 + R() * .012, .006, 3500, { ...o, q: 2 }); // Schallplatte
  }

  // ---------- Vibration ----------
  let sw = null, lastBuzz = 0;
  function buzz(ms = 8) {
    if (!hap) return; const now = Date.now(); if (now - lastBuzz < 40) return; lastBuzz = now;
    try {
      if (navigator.vibrate) return void navigator.vibrate(ms); if (!/iP(hone|ad|od)/.test(navigator.userAgent)) return;
      if (!sw) { sw = document.createElement('label'); sw.style.display = 'none'; sw.setAttribute('aria-hidden', 'true'); const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); sw.appendChild(i); sw.addEventListener('click', e => e.stopPropagation()); document.head.appendChild(sw); }
      sw.click(); // iPhone kennt kein vibrate; ein Schalter tippt je nach iOS-Version leicht
    } catch (e) { }
  }

  return {
    play, unlock, buzz,
    level(x) { if (x === undefined) return lvl; const n = Math.max(0, Math.min(11, Math.round(+x || 0))); if (n != lvl) { lvl = n; if (timer && live()) music.gain.setTargetAtTime(vol(), ctx.currentTime, 1); } return lvl; },
    get enabled() { return on; }, set enabled(v) { on = !!v; store('sound', on); if (ctx) fx.gain.setTargetAtTime(fxV(), ctx.currentTime, .02); if (on) unlock(); },
    get music() { return mus; }, set music(v) { mus = !!v; store('music', mus); if (mus) { unlock(); startMusic(); } else stopMusic(); },
    volume(k, v) { // k: all, fx oder music. Ohne v nur lesen
      if (v === undefined) return V[k]; V[k] = Math.max(0, Math.min(1, +v || 0)); try { localStorage.setItem('cryptominer.volume', JSON.stringify(V)); } catch (e) { }
      if (ctx) { const t = ctx.currentTime; out.gain.setTargetAtTime(outV(), t, .03); fx.gain.setTargetAtTime(fxV(), t, .03); if (timer) { music.gain.cancelScheduledValues(t); music.gain.setTargetAtTime(vol(), t, .05); } } return V[k];
    },
    get haptic() { return hap; }, set haptic(v) { hap = !!v; store('haptik', hap); },
    get info() { return { state: ctx ? ctx.state : 'aus', voices, builds, music: !!timer, time: ctx ? ctx.currentTime : 0 }; },
  };
})();
