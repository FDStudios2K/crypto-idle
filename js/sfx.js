/* Klang: ausschließlich echte Aufnahmen, nichts wird hier künstlich erzeugt. Herkunft und Lizenzen: ton/LIZENZEN.txt
   js/ton.js sagt, welches Geräusch wo in welchem Paket liegt (ton/*.mp3, gebaut von tools/ton/bauen.py aus rezept.txt).
   Jedes Paket wird einmal geladen, jedes Geräusch beim ersten Gebrauch daraus entpackt. Musik: ganze Stücke aus ton/musik, nacheinander mit Pausen. */
window.Sfx = (() => {
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem('cryptominer.' + k); localStorage.setItem('cryptominer.' + k, v ? '1' : '0'); } catch (e) { } return null; };
  let on = store('sound') !== '0', mus = store('music') !== '0', hap = store('haptik') !== '0';
  // Lautstärke 0 bis 1 je Regler, 1 ist der volle Pegel. Im Quadrat, damit der halbe Regler auch halb so laut klingt
  const V = { all: 1, fx: 1, music: 1 }; try { const o = JSON.parse(localStorage.getItem('cryptominer.volume')) || {}; for (const k in V) if (o[k] >= 0 && o[k] <= 1) V[k] = +o[k]; } catch (e) { }
  const outV = () => .8 * V.all ** 2, fxV = () => on ? .9 * V.fx ** 2 : 0;
  let ctx = null, out, fx, music, lvl = 0, voices = 0, lastAt = {}, timer = 0, unlocked = false;
  let born = 0, builds = 0, broken = false, stale = false, probe = 0, seenT = -1, seenAt = 0; // Selbstheilung, siehe unten
  const now = () => performance.now(), IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || /Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
  const TON = window.TON || {}, PAK = window.TON_PAK || {}, LIEDER = window.TON_MUSIK || {}, MAXV = 26, R = Math.random, klemm = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---------- Aufbau ----------
  function build() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) { } // mischt sich mit eigener Musik, achtet auf den Stummschalter
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { ctx = null; return false; }
    const c = ctx, lim = c.createDynamicsCompressor(); out = c.createGain();
    lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 18; lim.attack.value = .002; lim.release.value = .14; out.gain.value = outV();
    lim.connect(out); out.connect(c.destination);
    fx = c.createGain(); fx.gain.value = fxV(); fx.connect(lim);
    music = c.createGain(); music.gain.value = 0; music.connect(lim);
    c.onstatechange = () => { if (c !== ctx) return; seenT = -1; if (c.state == 'running') { if (!document.hidden) startMusic(); } };
    voices = 0; lastAt = {}; born = now(); builds++; broken = stale = false; seenT = -1; vorrat(); if (c.state == 'running') startMusic(); return true;
  }
  const live = () => ctx && ctx.state == 'running';
  function wake() { if (ctx && ctx.state != 'running' && ctx.state != 'closed') { try { const p = ctx.resume(); p && p.catch(() => { }); } catch (e) { } } }

  /* Selbstheilung: iOS hält den Klang beim Verlassen der App, bei Anrufen oder Siri an ('suspended'/'interrupted') und lässt ihn danach oft nicht
     mehr los, manchmal meldet er sogar 'running', obwohl die Uhr steht. Darum: bei jeder Rückkehr und jeder Berührung wecken, nach 300 ms
     nachsehen, ob die Uhr wirklich läuft, und sonst den ganzen Klang neu aufbauen. */
  const want = () => on || mus;
  function drop() { const c = ctx; halt(); ctx = null; clearInterval(timer); timer = 0; if (!c) return; c.onstatechange = null; try { const p = c.close(); p && p.catch(() => { }); } catch (e) { } }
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

  // ---------- Pakete und Aufnahmen ----------
  const paket = {}, fertig = new Map(), arbeit = {}; let summe = 0; // fertig: entpackte Aufnahmen, zuletzt gebrauchte hinten
  function hole(p) { // Paket laden; klappt es nicht, versucht es der nächste Ton frühestens nach 5 s erneut
    const [url, len] = PAK[p] || []; if (!url) return Promise.reject(); const q = paket[p]; if (q && (q.ok || q.laeuft || now() - q.t < 5000)) return q.w;
    const n = paket[p] = { laeuft: true, t: now() }, holen = o => fetch(url, o).then(r => r.ok ? r.arrayBuffer() : Promise.reject());
    n.w = holen().then(b => b.byteLength == len ? b : holen({ cache: 'reload' })).then(b => { if (b.byteLength != len) throw 0; n.ok = true; return b; }); // falsche Größe: Datei und Verzeichnis passen (noch) nicht zusammen
    n.w.catch(() => { n.t = now(); }).then(() => { n.laeuft = false; }); return n.w;
  }
  const entpacke = (c, b) => new Promise((ok, no) => { const p = c.decodeAudioData(b, ok, no); p && p.catch && p.catch(no); }); // ältere iOS kennen nur die Rückruf-Form
  function lade(name, i) { // -> { b: AudioBuffer, s: Sekunden Stille am Anfang (mp3 hat immer etwas) }
    const k = name + '/' + i, f = fertig.get(k); if (f) { fertig.delete(k); fertig.set(k, f); return f; } if (arbeit[k]) return arbeit[k];
    const T = TON[name], [a, n] = T.t[i], c = ctx;
    return arbeit[k] = hole(T.p).then(b => entpacke(c, b.slice(a, a + n))).then(b => {
      const d = b.getChannelData(0), e = b.numberOfChannels > 1 ? b.getChannelData(1) : d; let m = 0; for (let j = 0; j < d.length; j += 3) m = Math.max(m, Math.abs(d[j]), Math.abs(e[j]));
      let s = 0; while (s < d.length && Math.abs(d[s]) < m * .015 && Math.abs(e[s]) < m * .015) s++; const q = { b, s: Math.max(0, s / b.sampleRate - .001) };
      delete arbeit[k]; fertig.set(k, q); summe += b.duration * b.numberOfChannels; for (const [w, v] of fertig) { if (summe < 150 || w == k) break; fertig.delete(w); summe -= v.b.duration * v.b.numberOfChannels; } return q;
    }, e => { delete arbeit[k]; throw e; });
  }
  // Was ständig vorkommt, liegt schon entpackt bereit, der Rest folgt beim ersten Gebrauch
  const OFT = ['tap', 'crit', 'tabs', 'schalter', 'wahl', 'error', 'buy', 'coin', 'klapp', 'menue', 'menue_zu', 'karte', 'raum', 'drehen', 'filter', 'menge', 'gold', 'h_tippen', 'h_coin', 'h_kauf', 'sell'];
  async function vorrat(l = OFT) { try { for (const n of l) for (let i = 0; i < (TON[n] ? TON[n].t.length : 0); i++) { if (!ctx) return; await lade(n, i); } if (l == OFT) setTimeout(() => hole('firma').then(() => hole('stadt')).catch(() => { }), 4000); } catch (e) { } }

  // ---------- Abspielen ----------
  const LEITER = [0, 2, 4, 7, 9], letzte = {};
  function wahl(T, name, x) { // welche Aufnahme
    const n = T.t.length; if (T.x == 'stufe') return klemm(Math.round(x) - (T.o || 0), 0, n - 1); if (n < 2) return 0;
    let i = Math.floor(R() * n); if (i == letzte[name]) i = (i + 1) % n; return letzte[name] = i; // nie zweimal hintereinander dieselbe
  }
  // ton: Tempo und damit Tonhöhe der Aufnahme (2 = eine Oktave höher), laut: Faktor auf die Lautstärke
  function play(name, x = 0, ton = 1, laut = 1) {
    const T = TON[name]; if (!on || !T || ort == 'casino' && !name.startsWith('ca_')) return; // im Casino schweigt das übrige Spiel
    if (!live()) return wake(); x = +x || 0;
    const t = ctx.currentTime; if (t - (lastAt[name] ?? -9) < (T.g ?? .03)) return; if (voices > (T.g < .06 ? MAXV : MAXV * 2)) return; lastAt[name] = t;
    const i = wahl(T, name, x), q = lade(name, i); if (q.b) return los(T, i, q, x, t, 0, ton, laut);
    const c = ctx, spaet = T.p == 'stadt' ? 3 : Math.max(.25, T.t[i][3] * .4); q.then(b => { if (c !== ctx || !on || !live()) return; const w = ctx.currentTime - t; if (w < spaet) los(T, i, b, x, ctx.currentTime, w, ton, laut); }, () => { }); // zu spät geladen: lieber still als hinterher
  }
  function los(T, i, q, x, t, spaet, ton = 1, laut = 1) {
    const [, , pegel, dauer] = T.t[i], s = ctx.createBufferSource(), g = ctx.createGain(); let r = 1, v = pegel, ab = q.s;
    if (T.x == 'leiter') { const n = klemm(T.l ? Math.round(Math.log2(1 + Math.max(0, x)) * 2) : Math.round(x) - (T.o || 0), 0, 12); r = 2 ** ((LEITER[n % 5] + 12 * Math.floor(n / 5)) / 12); if (n > 9) r = 2 ** ((21 + n - 9) / 12); }
    else if (T.x == 'combo') r = 2 ** (klemm(x, 0, 1) * 3 / 12); else if (T.x == 'laut') v *= .15 + .85 * klemm(x, 0, 1); else if (T.x == 'laut2') { const k = klemm(x, 1, 5); v *= .5 + k * .1; r = 2 ** ((3 - k) / 24); }
    if (T.z) { r *= 1 + (R() - .5) * T.z / 50; v *= .9 + R() * .2; }
    r *= ton; v *= laut; s.buffer = q.b; s.playbackRate.value = r; s.connect(g); g.connect(fx); t += .002;
    if (T.x == 'dauer' && x > 0) { // Spannung: die letzten x Sekunden der Aufnahme, anschwellend, Schluss genau bei x
      const d = Math.max(.1, x - spaet), l = Math.min(d, dauer / r); ab += dauer - l * r; t += d - l; g.gain.setValueAtTime(v * .25, t); g.gain.linearRampToValueAtTime(v, t + l * .92); g.gain.linearRampToValueAtTime(0, t + l + .05); s.start(t, ab); s.stop(t + l + .06);
    } else { g.gain.value = v; s.start(t, ab); }
    const c = ctx; voices++; s.onended = () => { if (c === ctx) voices--; g.disconnect(); }; if (T.m) duck(T.m);
  }

  // ---------- Musik: echte Stücke nacheinander, dazwischen kurze Ruhe ----------
  const VOLL = .44; let ort = 'spiel', lied = null, holt = false, ab = 0, folge = [], wunsch = null, nr = 0, war = []; // lied: { n, o, b, g, pos, src, t0 }, ab: Zeit (ms), ab der das nächste Stück kommen darf, wunsch: selbst gewählt, war: zuletzt gespielte Stücke
  const vol = () => mus ? VOLL * V.music ** 2 : 0;
  function duck(r) { if (!ctx || !mus) return; const g = music.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(vol() * .4, t, .04); g.setTargetAtTime(vol(), t + .6 + r * .7, .5); }
  function startMusic() {
    if (!ctx || !live()) return; const t = ctx.currentTime; music.gain.cancelScheduledValues(t); music.gain.setTargetAtTime(vol(), t, builds > 1 ? .2 : .8);
    if (mus && !timer) { timer = setInterval(takt, 500); takt(); }
  }
  function stopMusic() { clearInterval(timer); timer = 0; if (ctx) { const t = ctx.currentTime; music.gain.cancelScheduledValues(t); music.gain.setTargetAtTime(0, t, .1); } halt(.5); }
  function halt(aus = 0) { // Stück anhalten und die Stelle merken
    const l = lied; if (!l || !l.src) return; const s = l.src; l.pos += Math.max(0, ctx.currentTime - l.t0); l.src = null; s.onended = null; try { s.stop(ctx.currentTime + aus); } catch (e) { }
  }
  function naechstes() { // gemischt, erst wenn alle dran waren von vorn, nie zweimal dasselbe hintereinander
    const l = LIEDER[ort] || []; folge = folge.filter(q => l.includes(q)); if (!folge.length) { folge = l.slice(); for (let i = folge.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [folge[i], folge[j]] = [folge[j], folge[i]]; } if (folge.length > 1 && lied && folge[0][0] == lied.n) folge.push(folge.shift()); }
    return folge.shift();
  }
  async function takt() {
    if (!mus || !live() || holt || document.hidden) return; if (lied && lied.o == ort && !lied.aus) { if (!lied.src) spiele(); return; } if (now() < ab) return;
    const q = wunsch || naechstes(), o = ort, m = ++nr; if (!q) return; holt = true;
    try {
      const r = await fetch('ton/musik/' + q[0] + '.mp3'); if (!r.ok) throw 0; const a = await r.arrayBuffer(), OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const b = await entpacke(IOS && OC ? new OC(2, 1, 32000) : ctx, a); if (m != nr) return; if (o == ort) { wunsch = null; folge = folge.filter(x => x != q); lied = { n: q[0], o, b, g: q[1], pos: 0, src: null }; if (o == 'spiel' && war[war.length - 1] != q[0]) war.push(q[0]); if (war.length > 30) war.shift(); if (mus && timer && live()) spiele(); } // 32 kHz spart auf dem iPhone Speicher
    } catch (e) { if (m != nr) return; wunsch = null; ab = now() + 20000; } holt = false;
  }
  function spiele() {
    const l = lied, c = ctx, t = c.currentTime + .05, rest = l.b.duration - l.pos; if (rest < 3) return ende(l); const s = c.createBufferSource(), g = c.createGain(); s.buffer = l.b; s.connect(g); g.connect(music);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(l.g, t + 1.6); g.gain.setValueAtTime(l.g, Math.max(t + 1.6, t + rest - 3)); g.gain.linearRampToValueAtTime(0, Math.max(t + 1.7, t + rest));
    s.start(t, l.pos); l.src = s; l.gain = g; l.t0 = t; s.onended = () => { g.disconnect(); if (l.src === s) { l.src = null; ende(l); } };
  }
  function ende(l) { l.aus = true; l.b = null; ab = now() + (l.o == 'casino' ? 1500 : 6000 + R() * 12000); }
  function weg(aus) { // laufendes Stück ausblenden und vergessen
    const l = lied; if (l && l.src && live()) { const t = ctx.currentTime, g = l.gain.gain; g.cancelScheduledValues(t); g.setTargetAtTime(0, t, aus / 4); const s = l.src; l.src = null; s.onended = null; try { s.stop(t + aus); } catch (e) { } } if (l) l.aus = true, l.b = null;
  }
  function stueck(n) { // Stück selbst wählen, schaltet die Musik bei Bedarf ein
    const q = (LIEDER.spiel || []).find(x => x[0] == n); if (!q || ort != 'spiel') return; wunsch = q; nr++; holt = false; weg(.5); ab = 0; if (!mus) { mus = true; store('music', mus); } unlock(); startMusic(); takt();
  }
  function skip(d) { // 1: nächstes Stück der gemischten Folge, -1: das vorige
    if (ort != 'spiel') return; const l = LIEDER.spiel || [], da = wunsch ? wunsch[0] : lied ? lied.n : ''; if (!l.length) return;
    if (d > 0) return stueck(naechstes()[0]); while (war.length && war[war.length - 1] == da) war.pop(); const i = l.findIndex(q => q[0] == da); stueck(war.pop() || l[(Math.max(0, i) - 1 + l.length) % l.length][0]);
  }
  function szene(o = '') { // Casino hat eigene Geräusche und eigene Musik
    o = o || 'spiel'; if (o == ort) return; ort = o; if (o == 'casino') vorrat(Object.keys(TON).filter(n => TON[n].p == 'casino' && n != 'ca_gross'));
    wunsch = null; weg(1); ab = now() + 700;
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
    play, unlock, buzz, szene, stueck, skip,
    get stuecke() { const l = lied && lied.o == 'spiel' && !lied.aus ? lied.n : ''; return { l: (LIEDER.spiel || []).map(q => q[0]), n: wunsch ? wunsch[0] : l, laedt: !!wunsch }; }, // für die Auswahl im Menü
    level(x) { if (x === undefined) return lvl; const n = Math.max(0, Math.min(11, Math.round(+x || 0))); lvl = n; return lvl; },
    get enabled() { return on; }, set enabled(v) { on = !!v; store('sound', on); if (ctx) fx.gain.setTargetAtTime(fxV(), ctx.currentTime, .02); if (on) unlock(); },
    get music() { return mus; }, set music(v) { mus = !!v; store('music', mus); if (mus) { unlock(); startMusic(); } else stopMusic(); },
    volume(k, v) { // k: all, fx oder music. Ohne v nur lesen
      if (v === undefined) return V[k]; V[k] = Math.max(0, Math.min(1, +v || 0)); try { localStorage.setItem('cryptominer.volume', JSON.stringify(V)); } catch (e) { }
      if (ctx) { const t = ctx.currentTime; out.gain.setTargetAtTime(outV(), t, .03); fx.gain.setTargetAtTime(fxV(), t, .03); if (timer) { music.gain.cancelScheduledValues(t); music.gain.setTargetAtTime(vol(), t, .05); } } return V[k];
    },
    get haptic() { return hap; }, set haptic(v) { hap = !!v; store('haptik', hap); },
    get info() { return { state: ctx ? ctx.state : 'aus', voices, builds, music: !!timer, lied: lied && lied.src ? lied.n : '', geladen: fertig.size, time: ctx ? ctx.currentTime : 0 }; },
  };
})();
