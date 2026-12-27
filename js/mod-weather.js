/* Lebendige Welt: Tageszeit, Jahreszeit und Wetter samt Wirkung auf Strom und Kühlung. Kein DOM, läuft auch in Node.
   Das Wetter ist aus der eigenen Spielzeit berechnet (gleicher Stand = gleiches Wetter), darum stimmt die Vorhersage immer. */
const Weather = (() => {
  // ---------- Zahlen ----------
  const Z = {
    day: 480, seasonDays: 3, start: .69,            // Sekunden je Tag, Tage je Jahreszeit, Startuhrzeit (0 = Mitternacht)
    seg: 120, blend: 22,                            // Länge eines Wetterabschnitts und Übergang in Sekunden
    akku: .3, solarSeason: [1.05, 1.25, .95, .75],  // Solar: Grundanteil nachts (Akku), Faktor je Jahreszeit
    cloud: .55, windLo: .45, wasserLo: .7,
    cool: .15, strom: .15, fault: 1.6,              // höchste Abweichung bei Kühlung und Netzstrom, Störungen bei Gewitter
    plantLo: .15, plantHi: 2.6,
    temp: [12, 23, 11, -1], tempDay: 5,             // Grad je Jahreszeit, Schwankung über den Tag
  };
  // Wetterarten. w = Gewicht je Jahreszeit (Frühling, Sommer, Herbst, Winter)
  const KINDS = {
    klar: { name: 'Klar', w: [30, 38, 20, 24], clouds: .08, wind: .3, temp: 1 },
    wolken: { name: 'Bewölkt', w: [24, 16, 24, 24], clouds: .6, wind: .42, temp: 0 },
    regen: { name: 'Regen', w: [24, 10, 24, 6], clouds: .85, rain: .7, wind: .45, temp: -2 },
    gewitter: { name: 'Gewitter', w: [8, 14, 5, 0], clouds: .95, rain: 1, wind: .75, storm: 1, temp: -2 },
    nebel: { name: 'Nebel', w: [6, 2, 13, 10], clouds: .45, fog: 1, wind: .12, temp: -2 },
    sturm: { name: 'Sturm', w: [8, 4, 14, 8], clouds: .8, rain: .3, wind: 1, temp: -2 },
    schnee: { name: 'Schneefall', w: [0, 0, 0, 28], clouds: .75, snow: 1, wind: .35, temp: -3 },
    hitze: { name: 'Hitzewelle', w: [0, 16, 0, 0], clouds: 0, wind: .15, temp: 11 },
  };
  const SEASONS = ['Frühling', 'Sommer', 'Herbst', 'Winter'], KEYS = Object.keys(KINDS), F = ['clouds', 'rain', 'snow', 'wind', 'storm', 'fog'], YEAR = Z.day * Z.seasonDays * 4;
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, smooth = x => (x = clamp(x), x * x * (3 - 2 * x)), mix = (a, b, t) => a + (b - a) * t;
  const hash = n => { n = Math.imul(n ^ n >>> 15, 0x2c1b3c6d); n = Math.imul(n ^ n >>> 12, 0x297a2d39); return ((n ^ n >>> 15) >>> 0) / 4294967296; };

  // ---------- Zeit ----------
  const timeOf = t => (t / Z.day) % 1, seasonIdx = t => Math.floor((t % YEAR) / (Z.day * Z.seasonDays));
  // stufenlos 0..4 (0 = Frühling), am letzten Tag wechselt sie weich zur nächsten
  const seasonOf = t => { const q = (t % YEAR) / (Z.day * Z.seasonDays), i = Math.floor(q); return (i + smooth((q - i - .72) / .28)) % 4; };
  function kindAt(x, seg) {
    if (x.set && seg >= x.set.a && seg < x.set.b) return x.set.k; if (seg <= x.first) return 'klar'; // der erste Abend bleibt schön
    const s = seasonIdx(seg * Z.seg), r = hash(seg * 2 + x.seed | 0), sum = KEYS.reduce((a, k) => a + KINDS[k].w[s], 0); let q = r * sum; for (const k of KEYS) if ((q -= KINDS[k].w[s]) < 0) return k; return 'klar';
  }
  const field = (k, f) => KINDS[k][f] || 0;
  function sample(x, t = x.t) { // gemischter Zustand zu einer Zeit
    const seg = Math.floor(t / Z.seg), k = kindAt(x, seg), p = kindAt(x, seg - 1), b = smooth((t - seg * Z.seg) / Z.blend), o = { kind: k, seg, time: timeOf(t), season: seasonOf(t), temp: 0 };
    for (const f of F) o[f] = mix(field(p, f), field(k, f), b);
    const i = Math.floor(o.season), g = o.season - i; o.temp = mix(Z.temp[i], Z.temp[(i + 1) % 4], g) - Math.cos((o.time - .1) * Math.PI * 2) * Z.tempDay + mix(field(p, 'temp'), field(k, 'temp'), b); return o;
  }

  // ---------- Wirkung ----------
  const sun = time => Math.max(0, Math.sin((time - .24) / .54 * Math.PI)) * (time > .24 && time < .78 ? 1 : 0);
  function rohwert(o) {
    const i = Math.floor(o.season) % 4, g = o.season - Math.floor(o.season), S = a => mix(a[i], a[(i + 1) % 4], g), melt = Math.max(0, 1 - Math.abs(o.season - 0) * 1.6) + Math.max(0, 1 - Math.abs(o.season - 4) * 1.6);
    return { solar: (Z.akku + sun(o.time) * 2.2) * (1 - Z.cloud * o.clouds) * S(Z.solarSeason), wind: Z.windLo + o.wind * 1.25, wasser: Z.wasserLo + o.rain * .8 + melt * .3 - (o.season > 2.6 && o.season < 3.4 ? .12 : 0),
      cool: clamp((11 - o.temp) / 20, -1, 1), strom: -Math.cos((o.time - .04) * Math.PI * 2) * .75 + (o.time > .72 && o.time < .85 ? .25 : 0), fault: 1 + (Z.fault - 1) * o.storm };
  }
  // Mittelwerte über ein ganzes Jahr, damit alles im Schnitt neutral bleibt
  const M = (() => { const m = { solar: 0, wind: 0, wasser: 0, cool: 0, strom: 0, fault: 0 }; let W = 0; for (let s = 0; s < 4; s++) { const sum = KEYS.reduce((a, k) => a + KINDS[k].w[s], 0); for (const k of KEYS) { const w = KINDS[k].w[s] / sum; if (!w) continue; for (let h = 0; h < 24; h++) { const o = { time: (h + .5) / 24, season: s }; for (const f of F) o[f] = field(k, f); o.temp = Z.temp[s] - Math.cos((o.time - .1) * Math.PI * 2) * Z.tempDay + field(k, 'temp'); const r = rohwert(o); for (const q in m) m[q] += r[q] * w; W += w; } } } for (const q in m) m[q] /= W; return m; })();
  function effect(o) {
    const r = rohwert(o), c = (v, m) => clamp(v / m, Z.plantLo, Z.plantHi);
    return { solar: c(r.solar, M.solar), wind: c(r.wind, M.wind), wasser: c(r.wasser, M.wasser), cool: 1 + clamp(r.cool - M.cool, -1, 1) * Z.cool, strom: 1 + clamp(r.strom - M.strom, -1, 1) * Z.strom, fault: r.fault / M.fault };
  }
  const NEUTRAL = { solar: 1, wind: 1, wasser: 1, cool: 1, strom: 1, fault: 1 };
  function forecast(x, n = 3) { const a = Math.floor(x.t / Z.seg), r = []; for (let i = 0; i <= n; i++) { const t0 = (a + i) * Z.seg, o = sample(x, t0 + Z.seg * .6); r.push({ ...o, start: t0, in: Math.max(0, t0 - x.t), eff: effect(o) }); } return r; }
  const clock = time => { const m = Math.floor(time * 144) * 10; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

  // ---------- Entwicklermodus ----------
  const setTime = (x, v) => { const n = Math.floor(x.t / Z.day); x.t = (n + clamp(v, 0, .9999)) * Z.day + (v * Z.day < x.t - n * Z.day ? Z.day : 0); };
  const setSeason = (x, i) => { x.t = Math.floor(x.t / YEAR) * YEAR + (i * Z.seasonDays + 1) * Z.day + timeOf(x.t) * Z.day; if (x.set) x.set = null; };
  const setKind = (x, k) => { const a = Math.floor(x.t / Z.seg); x.set = KINDS[k] ? { a, b: a + 4, k } : null; if (KINDS[k]) x.t = Math.max(x.t, a * Z.seg + Z.blend * .7); };

  // ---------- Anschluss an die Engine ----------
  const fresh = () => ({ t: Z.start * Z.day, seed: Math.floor(Math.random() * 1e9), first: Math.floor(Z.start * Z.day / Z.seg), set: null });
  let last = 0; const away = new WeakSet(), last2 = new WeakMap();   // Abwesenheit rechnet mit Mittelwerten statt mit dem Wetter beim Verlassen
  E.use({
    id: 'weather', fresh,
    load(r) { const f = fresh(), n = (v, d, hi) => typeof v == 'number' && isFinite(v) && v >= 0 ? Math.min(v, hi) : d; return { t: n(r.t, f.t, 1e11), seed: Math.floor(n(r.seed, f.seed, 1e9)), first: Math.floor(n(r.first, 0, 1e9)), set: r.set && KINDS[r.set.k] && isFinite(r.set.a) && isFinite(r.set.b) ? { a: +r.set.a, b: +r.set.b, k: r.set.k } : null }; },
    pre(s, d) {
      const x = s.x.weather; if (!x) return; const now = Date.now(); if (now - last > 6e4 && now - s.t > 6e4) away.add(s);
      const e = away.has(s) ? NEUTRAL : effect(sample(x)); d.plantW[0] *= e.solar; d.plantW[1] *= e.wind; d.plantW[3] *= e.wasser; d.cool *= e.cool; d.strom *= e.strom; d.faultM *= e.fault;
    },
    tick(s, d, dt, emit) {
      last = Date.now(); away.delete(s); const x = s.x.weather; x.t += dt; const g = Math.floor(x.t / Z.seg), q = seasonIdx(x.t), o = last2.get(x); last2.set(x, [g, q]);
      if (o && o[0] != g) { const k = kindAt(x, g); if (k != kindAt(x, g - 1)) emit('weather:change', { kind: k }); } if (o && o[1] != q) emit('weather:season', { season: q });
    },
    fork: (alt, a, neu) => alt || neu.x.weather,
    offline(s, d, sec) { away.delete(s); s.x.weather.t += sec; },
  });
  return { Z, KINDS, KEYS, SEASONS, sample, effect, forecast, clock, timeOf, seasonOf, seasonIdx, setTime, setSeason, setKind, mean: M };
})();
if (typeof globalThis != 'undefined') globalThis.Weather = Weather;
