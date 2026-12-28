/* Immobilien: Hauspreise schwanken langsam und nach Nachrichten; nicht mehr genutzte Gebäude kann man vermieten, verkaufen oder kündigen (kein DOM).
   Zustand s.x.immo = { m, f:[je Standort], push:[...], paid:[Kaufpreis|0], mv:[Maklerfaktor beim Kauf], hist:[[Preisfaktoren, 1 je Minute]], n, in, news, got, win }.
   Preisfaktor eines Standorts = exp(m + f[i]); 1 = normal. s.sites[i].v: 0 selbst genutzt, 1 vermietet, 2 abgegeben. */
const Immo = (() => {
  const N = E.SITES.length, Z = {
    mk: .0003, mv: .005, fk: .0004, fv: .0045,  // Rückkehr zum Normalpreis und Unruhe je Schritt (2 s): ganzer Markt, einzelnes Haus. Etwa ±10 % in einer Stunde, dazu Nachrichten
    max: .75, glide: .035,                      // Grenze des Ausschlags (logarithmisch), so viel einer Nachricht kommt je Schritt an
    fee: .05,                                   // Maklergebühr beim Verkauf
    yield: 1 / 7200,                            // Mieteinnahme je Sekunde als Anteil des Marktwerts: ein Haus zum Normalpreis trägt sich in 2 Stunden
    gap: [500, 1000],                            // Sekunden zwischen Nachrichten
  };
  const NEWS = [ // [logarithmische Änderung, Text], {h} = ein Gebäude, ohne {h} gilt es für alle
    [.14, 'Neue U-Bahn hält bald neben: {h}'], [.12, 'Hippe Kaffeerösterei zieht neben: {h}'], [.18, 'Filmteam dreht hier, alle wollen einziehen: {h}'], [.1, 'Fassade frisch gestrichen: {h}'],
    [-.13, 'Großbaustelle bis 2041 neben: {h}'], [-.1, 'Waschbären im Dach gesichtet: {h}'], [-.16, 'Gutachter findet Risse: {h}'], [-.09, 'Nachbar lernt Schlagzeug: {h}'],
    [.1, 'Zinsen sinken, alle suchen Häuser'], [.08, 'Wohnraum wird knapp, Preise ziehen an'], [-.1, 'Zinsen steigen, Käufer zögern'], [-.12, 'Studie: Immobilien sind zu teuer']];
  const EVENT = { flut: -.1, beben: -.14, sturm: -.04, kiboom: .07, crash: -.03, hype: .03 }; // Zufallsereignisse wirken auch auf Hauspreise
  const TEN = ['Töpferkurs', 'Startup für Sockenabos', 'Yoga-Studio', 'Brettspielverein', 'Steuerbüro Knauser', 'Podcast-Duo', 'Fahrradwerkstatt', 'Imkerverein', 'Escape-Room', 'Schachclub', 'Karaokebar'];
  const zero = v => E.SITES.map(() => v), lim = (v, lo, hi, z = 0) => typeof v == 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : z;
  const fresh = () => ({ m: 0, f: zero(0), push: zero(0), paid: zero(0), mv: zero(1), hist: E.SITES.map(() => []), n: 0, in: 200, news: null, ev: '', got: 0, win: 0 });
  const X = s => s.x.immo;
  const idx = (s, i) => { const x = X(s); return x ? Math.exp(lim(x.m + x.f[i], -Z.max, Z.max)) : 1; };
  const base = i => (E.SITES[i].cost || 400) * E.B.buy;
  const value = (s, d, i) => base(i) * Math.min(d.move, X(s).mv[i] || 1) * idx(s, i);  // Marktwert. Wer billig über Rabatte gekauft hat, verkauft auch nur zu diesem Satz
  const proceeds = (s, d, i) => value(s, d, i) * (1 - Z.fee);
  const income = (s, i) => base(i) * (X(s).mv[i] || 1) * idx(s, i) * Z.yield;           // Mieteinnahme je Sekunde
  const old = (s, i) => s.sites[i].own > 0 && i != E.topSite(s);                      // das neueste Gebäude bleibt immer in Benutzung
  // Platz schaffen: true, wenn alle Karten auch ohne dieses Gebäude unterkommen
  function clear(s, d, i) { const l = E.SITES[i].slots; if (!E.inUse(s, i) || d.used <= d.slots - l) return true; if (!d.merge) return false; E.mergeAll(s, d); return E.derive(s).used <= d.slots - l; }
  const fits = (s, d, i) => !E.inUse(s, i) || d.used <= d.slots - E.SITES[i].slots;
  function letOut(s, d, i) { if (!old(s, i) || s.sites[i].own != 2 || s.sites[i].v || !clear(s, d, i)) return false; s.sites[i].v = 1; return true; }
  function takeBack(s, i) { const x = s.sites[i]; if (!x.v) return false; x.v = 0; return true; } // Mieter zieht aus, oder ein gekündigtes Gebäude wird wieder gemietet
  function quit(s, d, i) { if (!old(s, i) || s.sites[i].own != 1 || s.sites[i].v || !clear(s, d, i)) return false; s.sites[i].v = 2; return true; }
  function sell(s, d, i) { // Rückgabe: { e, win } oder null
    if (!old(s, i) || s.sites[i].own != 2 || !clear(s, d, i)) return null; const x = X(s), e = proceeds(s, d, i), win = e - x.paid[i];
    s.sites[i] = { own: 1, cool: 0, v: 2 }; s.eur = Math.min(E.MAX, s.eur + e); if (win > 0) { s.run = Math.min(E.MAX, s.run + win); s.life = Math.min(E.MAX, s.life + win); } x.win += win; x.paid[i] = 0; x.mv[i] = 1; return { e, win };
  }
  function step(s, d, rnd, emit) {
    const x = X(s), r = v => (rnd() + rnd() + rnd() - 1.5) * v; x.m = lim(x.m * (1 - Z.mk) + r(Z.mv), -.5, .5);
    for (let i = 0; i < N; i++) { const g = x.push[i] * Z.glide; x.push[i] -= g; x.f[i] = lim(x.f[i] * (1 - Z.fk) + r(Z.fv) + g, -.5, .5); }
    if (++x.n >= 30) { x.n = 0; for (let i = 0; i < N; i++) if (s.sites[i].own) { x.hist[i].push(+idx(s, i).toFixed(3)); if (x.hist[i].length > 60) x.hist[i].shift(); } }
    const ev = s.x.events?.cur?.id || ''; if (ev != x.ev) { x.ev = ev; if (EVENT[ev]) for (let i = 0; i < N; i++) x.push[i] += EVENT[ev]; }
    if ((x.in -= 2) <= 0) {
      x.in = Z.gap[0] + rnd() * (Z.gap[1] - Z.gap[0]); if (s.maxLoc < 1) return; const o = E.SITES.map((_, i) => i).filter(i => s.sites[i].own), h = o[Math.floor(rnd() * o.length)], [v, t] = NEWS[Math.floor(rnd() * NEWS.length)], one = t.includes('{h}');
      for (let i = 0; i < N; i++) if (!one || i == h) x.push[i] += v * (.7 + rnd() * .6); x.news = { dir: Math.sign(v), text: t.replace('{h}', E.SITES[h].name), site: one ? h : -1 }; emit('immo', x.news);
    }
  }
  E.ext.house = idx;
  E.use({
    id: 'immo', fresh,
    load(o) { const f = fresh(), a = (k, lo, hi, z) => f[k].map((_, i) => lim(o[k]?.[i], lo, hi, z)); return { m: lim(o.m, -.5, .5), f: a('f', -.5, .5, 0), push: a('push', -1, 1, 0), paid: a('paid', 0, E.MAX, 0), mv: a('mv', .1, 1, 1), hist: f.hist.map((_, i) => Array.isArray(o.hist?.[i]) ? o.hist[i].filter(v => typeof v == 'number' && v > 0 && v < 9).slice(-60) : []), n: Math.floor(lim(o.n, 0, 30)), in: lim(o.in, 0, 600, 200), news: o.news && typeof o.news.text == 'string' ? { dir: o.news.dir > 0 ? 1 : -1, text: o.news.text.slice(0, 120), site: Math.floor(lim(o.news.site, -1, N - 1, -1)) } : null, ev: typeof o.ev == 'string' ? o.ev : '', got: lim(o.got, 0, E.MAX), win: lim(o.win, -E.MAX, E.MAX) }; },
    derive(s, d) { let m = 0; for (let i = 0; i < N; i++) if (s.sites[i].own == 2 && !X(s).paid[i]) X(s).paid[i] = base(i); // vor diesem Update gekauft: Normalpreis annehmen
      for (let i = 0; i < N; i++) if (s.sites[i].own == 2 && s.sites[i].v == 1) m += income(s, i); d.miet = m; d.net += m; },
    tick(s, d, dt) { if (d.miet) X(s).got = Math.min(E.MAX, X(s).got + d.miet * dt); },
    market: step,
    bought(s, d, i, c) { const x = X(s); x.paid[i] = c; x.mv[i] = Math.min(1, d.move); },
  });
  const tenant = (s, i) => TEN[(i * 7 + s.forks * 3) % TEN.length];
  return { Z, idx, value, proceeds, income, old, fits, letOut, takeBack, quit, sell, tenant };
})();
if (typeof globalThis != 'undefined') globalThis.Immo = Immo;
