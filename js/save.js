/* Spielstand: lokal (localStorage) und in der Cloud (privates Dokument des Spielers).
   Im gespeicherten JSON stehen zusätzlich _r (Zeitpunkt des letzten Zurücksetzens/Imports: der jüngere gewinnt immer)
   und _w (Schreiber der Fassung, um Änderungen anderer Geräte zu erkennen). E.load wirft beide wieder weg.
   Stände mit kleinerer Versionsnummer (v) gelten überall als nicht vorhanden und werden überschrieben. */
window.Save = (() => {
  const KEY = { main: 'cryptominer.main', sandbox: 'cryptominer.sandbox' };
  const LOCAL_MS = 5000, CLOUD_MS = 30000, AWAY_MS = 10000, GET_MS = 75000, SET_MS = 120000;
  const me = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  const TXT = { cloud: 'In der Cloud gespeichert', local: 'Nur auf diesem Gerät gespeichert', none: 'Speichern ist hier nicht möglich' };
  const mem = {}, epoch = { main: 0, sandbox: 0 };
  let cb = null, slot = 'main', localOk = true, status = '', lastLocal = 0;
  let hideT = 0, hidePlay = 0, beat = 0, beatPlay = 0;                 // Abwesenheit
  let doc = null, ready = false, busy = false, again = false, frozen = false, fails = 0, nextTry = 0; // Cloud
  let seen = null, lastSig = '', lastWrite = 0, lastCheck = 0, mainT = 0, cloudOk = false;

  // ---------- lokal ----------
  function read(sl) {
    let raw = null; try { raw = localStorage.getItem(KEY[sl]); } catch (e) { localOk = false; }
    return parse(raw ?? mem[sl]);
  }
  function parse(raw) { try { const o = typeof raw == 'string' ? JSON.parse(raw) : null; return o && typeof o == 'object' && o.v === E.fresh().v ? o : null; } catch (e) { return null; } }
  function write(sl, text) {
    mem[sl] = text;
    try { localStorage.setItem(KEY[sl], text); localOk = true; } catch (e) { localOk = false; }
  }
  const pack = (s, sl) => JSON.stringify({ ...s, _r: epoch[sl], _w: me });
  const clampT = t => { const n = Date.now(); return isFinite(t) && t > 0 ? Math.min(+t, n) : 0; }; // Zukunft zählt als jetzt
  // Im Hintergrund steht die Uhr des Spielstands auf dem Moment des Verlassens, sonst ginge die Abwesenheit verloren
  function stamp(s) { s.t = hideT ? Math.min(Date.now(), hideT + Math.max(0, s.play - hidePlay) * 1000) : Date.now(); }
  function saveLocal() {
    const s = cb && cb.get(); if (!s) return null; stamp(s); if (slot == 'main') mainT = s.t;
    const text = pack(s, slot); write(slot, text); lastLocal = Date.now(); showStatus(); return text;
  }
  function showStatus() {
    const t = slot == 'main' && cloudOk ? TXT.cloud : localOk ? TXT.local : TXT.none;
    if (t != status) { status = t; try { cb && cb.onStatus && cb.onStatus(t); } catch (e) { console.error(e); } }
  }
  // Roh-JSON -> spielbarer Stand samt Ertrag der Abwesenheit (genau einmal)
  function wake(o) { const s = E.load(o); s.t = clampT(s.t) || Date.now(); return { s, info: E.offline(s) }; }
  function open(sl) {
    const o = read(sl); epoch[sl] = +(o && o._r) || 0; if (sl == 'main') mainT = o ? clampT(o.t) : 0;
    const w = o ? wake(o) : { s: E.fresh(), info: null }; mark(w.s); cb.put(w.s, w.info);
  }
  function mark(s) { beat = Date.now(); beatPlay = s ? s.play : 0; }

  // ---------- Cloud ----------
  const limit = (p, ms) => new Promise((ok, no) => { const t = setTimeout(() => no(new Error('Zeit abgelaufen')), ms); Promise.resolve(p).then(v => { clearTimeout(t); ok(v); }, e => { clearTimeout(t); no(e); }); });
  async function connect() {
    try {
      for (let i = 0; i < 20 && !(window.claude && window.claude.use); i++) await new Promise(r => setTimeout(r, 500));
      if (!(window.claude && window.claude.use)) return;
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); if (!db || !user) return;
      const id = await user.id(); if (!id) return;
      doc = db.doc('data/users/' + id + '/save'); sync();
    } catch (e) { doc = null; }
  }
  const mainText = () => { if (slot == 'main') return pack(cb.get(), 'main'); const o = read('main'); return o && JSON.stringify(o); };
  const sigOf = text => text.replace(/"t":\d+(\.\d+)?,/, '').replace(/"_w":"[^"]*"/, '');
  const score = (a, b) => a.genAll != b.genAll ? a.genAll > b.genAll : a.life > b.life * 1.001 + 1;
  const ahead = (a, b) => a.genAll >= b.genAll && a.life >= b.life && (a.genAll > b.genAll || a.life > b.life * 1.25 + 500); // deutlich weiter

  // Fremden Stand mit dem eigenen vergleichen; übernimmt ihn, wenn er gewinnt.
  // live = beide Geräte spielen gerade: die Uhrzeit sagt dann nichts, der größere Fortschritt gewinnt
  function merge(o, localT, live) {
    const r = +o._r || 0; let own, hasOwn = true;
    if (slot == 'main') own = cb.get(); else { const l = read('main'); hasOwn = !!l; own = l ? wake(l).s : E.fresh(); }
    const other = wake(o); let take;
    if (r != epoch.main) take = r > epoch.main && (r > 0);
    else if (!hasOwn) take = true;
    else if (live) take = score(other.s, own);
    else if (ahead(own, other.s)) take = false;
    else if (ahead(other.s, own)) take = true;
    else take = clampT(o.t) > localT;
    if (!take) return false;
    epoch.main = r;
    if (slot == 'main') { mark(other.s); cb.put(other.s, other.info); saveLocal(); }
    else { write('main', JSON.stringify(o)); mainT = clampT(o.t); }      // Abwesenheit wird erst beim Zurückwechseln gerechnet
    return true;
  }
  async function check() { // liest die Cloud; danach darf geschrieben werden
    const live = ready, snap = await limit(doc.get(), GET_MS);
    if (snap.metadata && snap.metadata.fromCache) throw new Error('nur Zwischenspeicher');
    const data = snap.exists ? snap.data() : null; let o = null;
    if (data) { try { o = JSON.parse(data.json); } catch (e) { o = null; } }
    if (o && o.v > E.fresh().v) { frozen = true; return; }                // neuere Spielversion: nie überschreiben
    if (o && !(o.v >= E.fresh().v)) lastSig = '';                          // alter Stand: wie leer, der eigene wird gleich geschrieben
    if (o && o.v === E.fresh().v && o._w != me && o._w + '|' + o.t != seen) { merge(o, mainT0, live); seen = o._w + '|' + o.t; }
    ready = true; lastCheck = Date.now();
  }
  let mainT0 = 0; // Uhr des lokalen Stands, als die Cloud zuletzt nicht beobachtet wurde (Start oder Rückkehr)
  async function sync(force) {
    if (!doc || frozen || !cb) return; const now = Date.now();
    if (busy) { if (force) again = true; return; }
    if (!force && (now < nextTry || ready && now - lastWrite < CLOUD_MS)) return;
    busy = true; let retry = false;
    try {
      const direct = force && ready && now - lastCheck < 2 * CLOUD_MS;    // beim Verlassen bleibt keine Zeit zum Lesen
      if (!direct) await check();
      const text = !frozen && mainText(), sig = text && sigOf(text); lastWrite = Date.now();
      if (text && sig != lastSig) {
        const o = JSON.parse(text);
        await limit(doc.set({ json: text, t: o.t, play: o.play }), SET_MS); lastSig = sig;
      }
      fails = 0; nextTry = 0; cloudOk = !frozen;
    } catch (e) { fails++; nextTry = Date.now() + Math.min(60000, 4000 * 2 ** Math.min(fails - 1, 4)); cloudOk = false; retry = true; }
    busy = false; showStatus();
    if (again) { again = false; if (!retry) sync(true); }
  }

  // ---------- Verlassen und Zurückkommen ----------
  function leave() {
    if (!cb || hideT) return; const s = cb.get(); if (!s) return;
    saveLocal(); hideT = Date.now(); hidePlay = s.play; sync(true);
  }
  function back() {
    if (!cb || !hideT) return; const s = cb.get(), from = hideT, now = Date.now(), was = s && s.t;
    if (s) {
      if (was <= from + 500 || was > now) {                                // sonst hat die Oberfläche die Zeit schon verrechnet
        stamp(s); if (now - s.t > AWAY_MS) { const info = E.offline(s, now); hideT = 0; cb.put(s, info); }
      }
      hideT = 0; mark(cb.get());
    }
    hideT = 0; if (now - from > AWAY_MS) { if (ready) mainT0 = slot == 'main' ? from : mainT; ready = false; nextTry = 0; } // blieb die erste Antwort aus, gilt weiter die Uhr vom Start
    saveLocal(); sync();
  }
  function timer() {
    if (!cb || document.hidden || hideT) return; const now = Date.now(), s = cb.get(); if (!s) return;
    if (now - beat > 20000) { hideT = beat; hidePlay = beatPlay; return back(); } // Gerät schlief ohne Meldung
    if (now < beat - 2000) mark(s);                                        // Uhr wurde zurückgestellt
    mark(s); saveLocal(); sync();
  }

  // ---------- Text zum Weitergeben ----------
  const HEAD = 'CM4-';
  function sum(t) { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36).padStart(7, '0'); }
  function b64(t) { const b = new TextEncoder().encode(t); let r = ''; for (let i = 0; i < b.length; i += 8192) r += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(r).replace(/=+$/, ''); }
  function unb64(t) { return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(t), c => c.charCodeAt(0))); }

  function purge() { // Stände früherer Spielversionen auf diesem Gerät löschen
    for (const sl in KEY) try { const raw = localStorage.getItem(KEY[sl]), o = raw && JSON.parse(raw); if (o && !(o.v >= E.fresh().v)) localStorage.removeItem(KEY[sl]); } catch (e) { }
  }
  const WHY = { old: 'Dieser Spielstand stammt aus einer älteren Version und passt leider nicht mehr.', bad: 'Das ist kein gültiger Spielstand.' };
  let why = '';

  const api = {
    get why() { return why; },                                             // Begründung, wenn import false geliefert hat
    get slot() { return slot; },
    get status() { return status; },
    start(o) {
      const first = !cb; cb = o; if (first) purge(); slot = 'main'; hideT = 0; open('main'); mainT0 = mainT; saveLocal();
      if (!first) return;
      setInterval(timer, LOCAL_MS);
      document.addEventListener('visibilitychange', () => document.hidden ? leave() : back());
      addEventListener('pagehide', leave); addEventListener('pageshow', () => { if (!document.hidden) back(); });
      if (document.hidden) leave();
      connect();
    },
    now() { if (!cb) return; saveLocal(); if (Date.now() - lastWrite >= CLOUD_MS) sync(); },
    export() {
      const s = cb && cb.get(); if (!s) return ''; stamp(s);
      const t = b64(JSON.stringify({ ...s, market: s.market.map(m => ({ ...m, h: [], l: [] })) })); return HEAD + sum(t) + '-' + t; // ohne Kursverlauf, spart die Hälfte
    },
    import(text) {
      try {
        why = WHY.bad; const m = /^CM([24])-([0-9a-z]{7})-([A-Za-z0-9+/]+)$/.exec(String(text).replace(/\s+/g, '')); if (!m || sum(m[3]) != m[2]) return false;
        const raw = unb64(m[3]); if (m[1] == '2' || !(JSON.parse(raw).v >= E.fresh().v)) { why = WHY.old; return false; }
        const o = parse(raw); if (!o || !Array.isArray(o.cards) || !Array.isArray(o.sites) || !cb) return false; why = '';
        const w = wake(o); epoch[slot] = Math.max(Date.now(), epoch[slot] + 1); mark(w.s); cb.put(w.s, w.info); saveLocal(); if (slot == 'main') sync(true); return true;
      } catch (e) { return false; }
    },
    reset() {
      if (!cb) return; epoch[slot] = Math.max(Date.now(), epoch[slot] + 1);
      const s = E.fresh(); mark(s); cb.put(s, null); saveLocal(); if (slot == 'main') sync(true); return s;
    },
    useSlot(sl) {
      if (!KEY[sl] || !cb) return false; if (sl == slot) return true;
      saveLocal(); if (slot == 'main') sync(true); slot = sl; open(sl); saveLocal(); return true;
    },
    // für den Entwicklermodus
    copyToSandbox() {
      if (!cb) return false; if (slot == 'main') saveLocal(); const o = read('main'); if (!o) return false;
      write('sandbox', JSON.stringify(o)); if (slot == 'sandbox') open('sandbox'); return true;
    },
    away(sec) { const s = cb && cb.get(); if (!s) return null; const now = Date.now(); s.t = now - sec * 1000; const info = E.offline(s, now); cb.put(s, info); saveLocal(); return info; },
  };
  return api;
})();
