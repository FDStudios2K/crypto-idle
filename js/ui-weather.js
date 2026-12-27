/* Wetter: Statuschip, kleine Vorhersage, Reiter unter Gebäude. Reicht Zeit, Wetter und laufendes Ereignis an WorldFx weiter. */
(() => {
  if (typeof Weather == 'undefined') return;
  const P = { // Symbole
    sonne: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.5 1.5M17.1 17.1l1.5 1.5M18.6 5.4l-1.5 1.5M6.9 17.1l-1.5 1.5"/>',
    mond: '<path d="M19.5 14.2A8 8 0 0 1 9.8 4.5a8 8 0 1 0 9.7 9.7z"/>', wolke: '<path d="M7 18.5a4.2 4.2 0 0 1-.4-8.4 5.6 5.6 0 0 1 10.8 1.2 3.6 3.6 0 0 1-.4 7.2z"/>',
    regen: '<path d="M7 14.5a4 4 0 0 1-.4-8 5.4 5.4 0 0 1 10.4 1.2 3.4 3.4 0 0 1-.2 6.8z"/><path d="M8.5 17.5l-1 3M12.5 17.5l-1 3M16.5 17.5l-1 3"/>', gewitter: '<path d="M7 14.5a4 4 0 0 1-.4-8 5.4 5.4 0 0 1 10.4 1.2 3.4 3.4 0 0 1-.2 6.8"/><path d="M12.8 11l-3 5h4l-2.6 5"/>',
    nebel: '<path d="M4 8h12M7 12h13M4 16h10M17 16h3M8 20h9"/>', sturm: '<path d="M3 9h11a2.8 2.8 0 1 0-2.7-3.5M3 13h15a2.8 2.8 0 1 1-2.7 3.5M3 17h7a2.2 2.2 0 1 1-2 3"/>',
    schnee: '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.8 4.4L12 6.6l2.2-2.2M9.8 19.6l2.2-2.2 2.2 2.2"/>', hitze: '<path d="M10 14.2V5a2 2 0 1 1 4 0v9.2a4 4 0 1 1-4 0z"/><path d="M12 9v7.5M18 5h3M18 9h2"/>',
    wind: '<path d="M12 11v10"/><circle cx="12" cy="9" r="1.6"/><path d="M12 7.4V2M13.4 9.8l4.7 2.8M10.6 9.8l-4.7 2.8"/>', wasser: '<path d="M12 3.5c3.4 4.2 5.4 7 5.4 9.8a5.4 5.4 0 0 1-10.8 0c0-2.8 2-5.6 5.4-9.800z"/>', netz: '<path d="M13 2.500L5 13.500h6l-1 8 8-11h-6z"/>',
  };
  const nacht = t => t < .24 || t > .82, icon = o => o.kind == 'klar' ? nacht(o.time) ? P.mond : P.sonne : P[{ wolken: 'wolke' }[o.kind] || o.kind], svg = p => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
  const name = o => o.kind == 'klar' && nacht(o.time) ? 'Sternenklar' : Weather.KINDS[o.kind].name, part = t => t < .24 || t >= .92 ? 'Nacht' : t < .45 ? 'Morgen' : t < .7 ? 'Nachmittag' : 'Abend';
  const SPRUCH = { klar: 'Perfektes Wetter, um drinnen zu sitzen.', wolken: 'Der Himmel macht auf Beton.', regen: 'Gut, dass die Karten drinnen stehen.', gewitter: 'Stecker festhalten.', nebel: 'Irgendwo da draußen steht dein Gebäude.', sturm: 'Fenster zu, Rechner an.', schnee: 'Gratis Kühlung vom Himmel.', hitze: 'Die Karten schwitzen auch.' };
  const css = document.createElement('style'); css.textContent = `.wx-now{display:flex;align-items:center;gap:14px}.wx-big{flex:none;width:58px;height:58px;border-radius:16px;background:var(--bg);display:grid;place-items:center;color:var(--gold)}.wx-big .ic{width:36px;height:36px}.wx-now h3{font-size:20px}.wx-now p{font-size:14px;color:var(--mute);margin-top:2px}
.wx-eff{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;margin-top:12px}.wx-eff>span{display:flex;flex-direction:column;align-items:center;gap:3px;background:var(--bg);border-radius:12px;padding:8px 2px;font-size:13px;color:var(--mute);min-width:0}.wx-eff .ic{width:20px;height:20px}.wx-eff b{font:400 15px/1.1 var(--num);color:var(--ink)}.wx-eff b.good{color:var(--good)}.wx-eff b.bad{color:var(--bad)}
.wx h4{font:400 16px/1.2 var(--num);margin:14px 2px 8px}.wx-next{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.wx-next>div{background:var(--bg);border-radius:14px;padding:10px 6px;text-align:center;font-size:13px;color:var(--mute);min-width:0}.wx-next .ic{width:28px;height:28px;margin:5px auto;color:var(--gold)}.wx-next strong{display:block;color:var(--ink);font-weight:600;font-size:14px}.wx-next i{display:flex;justify-content:space-between;font-style:normal;padding:2px 3px 0}.wx-next i b{font-weight:600}.wx-note{font-size:13px;color:var(--mute);line-height:1.35;margin-top:10px}`; document.head.append(css);
  const pc = v => { const n = Math.round((v - 1) * 100); return n ? (n > 0 ? '+' : '−') + Math.abs(n) + ' %' : '±0 %'; }, cls = (v, neg) => { const n = Math.round((v - 1) * 100) * (neg ? -1 : 1); return n > 2 ? 'good' : n < -2 ? 'bad' : ''; };
  const EFF = [['Solar', 'solar', P.sonne], ['Wind', 'wind', P.wind], ['Wasser', 'wasser', P.wasser], ['Kühlung', 'cool', P.schnee], ['Strompreis', 'strom', P.netz, 1]], KURZ = ['Solar', 'Wind', 'Wasser', 'Kühlung', 'Preis'];
  const has = i => i > 2 || !api || !api.reveal || api.reveal() || (k => { const q = E.PLANTS.findIndex(p => p.id == k), s = api.s(); return q >= 0 && (s.plants[q] > 0 || E.plantOpen(s, q)); })(EFF[i][1]); // Kraftwerke erst nennen, wenn es sie gibt
  function html(x) {
    const L = EFF.map((q, i) => [q[0], q[1], q[2], q[3], i]).filter((_, i) => has(i));
    const o = Weather.sample(x), e = Weather.effect(o), f = Weather.forecast(x, 3).slice(1), day = Math.floor(x.t / Weather.Z.day) % Weather.Z.seasonDays + 1;
    return `<div class="wx-now"><span class="wx-big">${svg(icon(o))}</span><div><h3>${name(o)}, ${Math.round(o.temp)} °C</h3><p>${Weather.clock(o.time)} Uhr, ${Weather.SEASONS[Weather.seasonIdx(x.t)]}, Tag ${day} von ${Weather.Z.seasonDays}</p><p>${SPRUCH[o.kind]}</p></div></div>
      <div class="wx-eff" style="grid-template-columns:repeat(${L.length},minmax(0,1fr))">${L.map(([, k, p, neg, i]) => `<span>${svg(p)}${KURZ[i]}<b class="${cls(e[k], neg)}">${pc(e[k])}</b></span>`).join('')}</div><h4>Vorhersage</h4><div class="wx-next">${f.map(q => `<div>${part((Weather.timeOf(q.start) + .06) % 1)}, ${Weather.clock(Weather.timeOf(q.start))}${svg(icon(q))}<strong>${name(q)}</strong>${Math.round(q.temp)} °C${L.map(([, k, , neg, i]) => `<i>${KURZ[i]}<b class="${cls(q.eff[k], neg)}">${pc(q.eff[k])}</b></i>`).join('')}</div>`).join('')}</div>
      <p class="wx-note">Bist du weg, zählt der Durchschnitt.</p>`;
  }
  const keyOf = x => Math.floor(x.t / 10) + '|' + (x.set ? x.set.k + x.set.a : '') + Math.floor(x.t / Weather.Z.seg);
  let api = null, el = null, k1 = '', dlgEl = null, k2 = '', chipKey = '', timer = 0;
  const X = () => { try { return api.s().x.weather; } catch (e) { return null; } };
  function push() { // fünfmal je Sekunde: Welt, Chip, offener Dialog
    if (!api || document.hidden) return; const x = X(); if (!x) return; const o = Weather.sample(x), fx = window.WorldFx, ev = api.s().x.events, c = ev && ev.cur;
    if (fx) fx.set({ time: o.time, season: o.season, weather: { clouds: o.clouds, rain: o.rain, snow: o.snow, wind: o.wind, storm: o.storm, fog: o.fog }, event: c && c.kind ? { id: c.id, kind: c.kind, t: c.dur > 0 ? Math.min(1, c.t / c.dur) : 0 } : null });
    const t = Weather.clock(o.time), k = t + o.kind + nacht(o.time); if (k != chipKey) { chipKey = k; api.chip('weather', { text: 'Wetter: ' + name(o), mini: 1, icon: icon(o), onTap: show }); }
    if (dlgEl) { if (!dlgEl.isConnected) dlgEl = null; else if (keyOf(x) != k2) { k2 = keyOf(x); dlgEl.innerHTML = html(x); } }
  }
  function show() { const x = X(); if (!x) return; const d = document.createElement('div'); d.className = 'wx'; d.innerHTML = html(x); k2 = keyOf(x); api.dialog({ title: 'Wetter', el: d, buttons: [{ label: 'Alles klar', kind: 'gold' }] }); dlgEl = d; }
  function start(a) { if (a) api = a; if (!timer && api) { timer = setInterval(() => { try { push(); } catch (e) { if (!push.err) console.error('ui-weather', e); push.err = 1; } }, 200); } }
  const dev = (label, fn) => ({ label, run(a) { a.act(s => fn(s.x.weather)); chipKey = ''; } });
  const M = {
    id: 'weather', title: 'Wetter', tab: 'gebaeude', icon: '<path d="M8.5 18.500a3.7 3.7 0 0 1-.3-7.4 5 5 0 0 1 9.6 1.1 3.2 3.2 0 0 1-.3 6.300z"/><path d="M4.2 10.500a4 4 0 0 1 5.6-4.700M7 2.500v1M2.5 7h1M3.8 3.800l.7.7"/>', order: 60, quiet: 1, locked: s => s.maxLoc > 0 || s.forks ? false : 'Später',
    init: start, mount(e, a) { start(a); el = document.createElement('div'); el.className = 'wx card'; e.append(el); k1 = ''; M.update(); }, update() { const x = X(); if (!el || !x) return; const k = keyOf(x); if (k != k1) { k1 = k; el.innerHTML = html(x); } }, unmount() { if (el) el.remove(); el = null; },
    onEvent(n, x, a) { start(a); if (n == 'weather:season' && a) a.toast(['Frühling! Die Pollen schürfen mit.', 'Sommer! Bitte Karten lüften.', 'Herbst! Laub vor dem Lüfter ist normal.', 'Winter! Die Kühlung kommt jetzt von draußen.'][x.season], 'info'); else if (n == 'weather:change' && a && x.kind == 'hitze') a.toast('Hitzewelle: Die Kühlung schwächelt.', 'info'); },
    dev: [...[['Morgens 7 Uhr', .29], ['Mittags', .5], ['Goldene Stunde', .75], ['Mitternacht', 0]].map(([l, v]) => dev(l, x => Weather.setTime(x, v))), ...Weather.SEASONS.map((l, i) => dev(l, x => Weather.setSeason(x, i))), ...Weather.KEYS.map(k => dev(Weather.KINDS[k].name, x => Weather.setKind(x, k))), dev('Wetter zufällig', x => { Weather.setKind(x, null); x.seed = Math.floor(Math.random() * 1e9); x.first = 0; })],
  };
  (window.MODUI = window.MODUI || []).push(M);
})();
