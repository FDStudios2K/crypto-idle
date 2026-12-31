/* Oberfläche: baut das DOM einmal auf und schreibt danach nur geänderte Werte. Regeln und Zahlen kommen aus E. */
(() => {
  'use strict';
  // ================= Kleine Helfer =================
  const $ = id => document.getElementById(id), root = document.documentElement, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const F = E.fmt, eur = n => F(Math.abs(n) < 100 && Math.abs(n - Math.round(n)) < .005 ? Math.round(n) : n) + ' €', eurs = n => (n >= 0 ? '+' : '') + F(Math.abs(n) < 1e-9 ? 0 : n) + ' €/s', pct = x => Math.round(x * 100) + ' %', nf = x => F(+x.toFixed(2));
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dur = s => { s = Math.max(0, Math.ceil(s)); if (s < 60) return s + ' s'; if (s < 3600) return Math.round(s / 60) + ' min'; if (s < 172800) { const h = Math.floor(s / 3600), m = Math.round(s % 3600 / 60); return h + ' h' + (m ? ' ' + m + ' min' : ''); } return s < 864e5 ? Math.round(s / 86400) + ' Tage' : 'sehr lange'; };
  const store = { get(k, f) { try { const v = JSON.parse(localStorage.getItem('cm-ui-' + k)); return v ?? f; } catch (e) { return f; } }, set(k, v) { try { localStorage.setItem('cm-ui-' + k, JSON.stringify(v)); } catch (e) { } } };
  // Aufrufe in Nachbarmodule: fehlt eins, läuft das Spiel still weiter
  const warned = {};
  const wrap = (name, get) => (m, ...a) => { try { const o = get(); return typeof o?.[m] == 'function' ? o[m](...a) : undefined; } catch (e) { const k = name + m; if (!warned[k]) { warned[k] = 1; console.warn(name + '.' + m, e); } } };
  const mod = { World: () => typeof World != 'undefined' ? World : null, Sfx: () => typeof Sfx != 'undefined' ? Sfx : null, Save: () => typeof Save != 'undefined' ? Save : null, Exchange: () => typeof Exchange != 'undefined' ? Exchange : null, Dev: () => typeof Dev != 'undefined' ? Dev : null, Rivale: () => typeof Rivale != 'undefined' ? Rivale : null };
  const W = wrap('World', mod.World), SV = wrap('Save', mod.Save), X = wrap('Exchange', mod.Exchange), DV = wrap('Dev', mod.Dev), SF = wrap('Sfx', mod.Sfx);
  const free = () => !!mod.Dev()?.free; // Sandbox: alles kostenlos
  const sfx = (...a) => SF('play', ...a), buzz = ms => SF('buzz', ms);

  // ================= Icons =================
  const P = {
    chip: '<rect x="6" y="6" width="12" height="12" rx="2.500"/><path d="M9.500 2.500V6M14.500 2.500V6M9.500 18v3.500M14.500 18v3.500M2.500 9.500H6M2.500 14.500H6M18 9.500h3.500M18 14.500h3.500"/><circle cx="12" cy="12" r="1.800"/>',
    card: '<rect x="2.5" y="6" width="19" height="11" rx="2"/><circle cx="8.5" cy="11.5" r="2.7"/><circle cx="15.5" cy="11.5" r="2.7"/><path d="M6 17v2.5M10 17v2.5"/>',
    up: '<path d="M12 3l8 8h-4.5v5h-7v-5H4z"/><path d="M8.5 20h7"/>', house: '<path d="M4 21V9l8-6 8 6v12zM9.5 21v-6h5v6"/>',
    team: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-4 3-6 6.500-6s6.500 2 6.500 6M16 5a3.300 3.300 0 010 6.300M18 14.500c2.200.8 3.500 2.700 3.500 5.500"/>', chart: '<path d="M3 20h18M4 15l5-5 4 3 7-8M15.500 5H20v4.500"/>',
    more: '<rect x="4" y="4" width="6.500" height="6.500" rx="1.800"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="1.800"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1.800"/><path d="M16.800 13.500v6.500M13.500 16.800h6.500"/>',
    gear: '<circle cx="12" cy="12" r="3.200"/><path d="M12 2.800v3M12 18.200v3M2.800 12h3M18.200 12h3M5.500 5.500l2.100 2.100M16.400 16.400l2.100 2.100M18.500 5.500l-2.100 2.100M7.600 16.400l-2.100 2.100"/>',
    map: '<path d="M3 6l6-2.500 6 2.500 6-2.500v14.500L15 20.500 9 18l-6 2.500zM9 3.500V18M15 6v14.500"/>', pin: '<path d="M12 21.500c4.500-5 7-8.300 7-11.700a7 7 0 10-14 0c0 3.400 2.500 6.700 7 11.700z"/><circle cx="12" cy="9.700" r="2.500"/>',
    bolt: '<path d="M13 2.500L5 13.500h6l-1 8 8-11h-6z"/>', flame: '<path d="M12 2.500c.5 4 5.500 5.500 5.500 11a5.500 5.500 0 01-11 0c0-2.500 1.300-4 2.500-5 .3 1.800 1 2.500 2 3 .8-3-.2-6 1-9z"/>',
    snow: '<path d="M12 2.500v19M3.800 7.200l16.400 9.600M20.200 7.200L3.800 16.800M9.500 4L12 6.500 14.500 4M9.500 20l2.500-2.500 2.500 2.500"/>', lock: '<rect x="5" y="10.500" width="14" height="10" rx="2.500"/><path d="M8 10.500V7.500a4 4 0 018 0v3"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>', pick: '<path d="M4 8.500C8.500 3 15.500 3 20 8.500c-4.500-2.300-11.500-2.300-16 0zM12 6.800V21.500"/>', gem: '<path d="M7 4h10l4 5.500L12 21 3 9.500zM3 9.500h18M9 9.500L12 21l3-11.500"/>',
    wrench: '<path d="M20 6.500a5 5 0 01-6.700 5.900L6.500 19.200a2 2 0 01-2.800-2.800l6.800-6.800A5 5 0 0116.500 3l-2.700 3 1 3 3 1z"/>', cup: '<path d="M7 4h10v5a5 5 0 01-10 0zM7 5.500H3.500C3.500 9 5 10.500 7.300 10.500M17 5.500h3.500c0 3.500-1.500 5-3.800 5M12 14v4M8 20.500h8"/>',
    check: '<path d="M4.500 12.500l5 5 10-11"/>', chev: '<path d="M9 5l7 7-7 7"/>', back: '<path d="M15 5l-7 7 7 7"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.500M12 7.500v.1"/>', news: '<path d="M3.500 10v4l3 .5L15 19V5L6.500 9.500zM18 9a4 4 0 010 6M7 15l1.500 5h2.500L9.700 15.800"/>',
    solar: '<path d="M5 13h14l2.500 7h-19zM12 13v7M4 16.500h16"/><circle cx="12" cy="6" r="2.500"/><path d="M12 1.500v.5M7 6h.5M16.500 6h.5"/>', wind: '<path d="M12 10v11.500M12 9V2.500M12 9l6 3.500M12 9l-6 3.500"/><circle cx="12" cy="9" r="1.500"/>', gas: '<path d="M3 21V12l5 3v-3l5 3V4h4l1 17z"/><path d="M15 1.500v0"/>',
    wasser: '<path d="M12 2.500c4 5 6 7.500 6 10.500a6 6 0 01-12 0c0-3 2-5.500 6-10.500z"/><path d="M9.500 14a2.700 2.700 0 002.500 2.500"/>', atom: '<circle cx="12" cy="12" r="1.500"/><ellipse cx="12" cy="12" rx="10" ry="4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)"/>',
    fusion: '<circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="9"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>', halle: '<path d="M2.500 21V9L12 4l9.500 5v12zM6.500 21v-8h11v8M6.500 17h11"/>', turm: '<path d="M7 21c2-5 2-9 0-13h10c-2 4-2 8 0 13zM9 5c0-1.500 1.500-1.500 1.500-3M14 5c0-1.500 1.500-1.500 1.500-3"/>',
    labor: '<path d="M9.500 3h5M10.500 3v6L4.500 19a1.500 1.500 0 001.300 2.300h12.400a1.500 1.500 0 001.300-2.300L13.500 9V3M7.500 15h9"/>', boerse: '<path d="M8 21V7l4-4.500L16 7v14M4 21v-8h4M20 21v-8h-4M3 21h18M12 9v2M12 14v2"/>', umspann: '<path d="M8 21l4-18 4 18M5 8h14M6.500 12.500h11M9.500 14.500l5 6M14.500 14.500l-5 6"/>', campus: '<path d="M3 21V10h8v11M11 21V5h10v16M6 14h2M6 17.500h2M14.500 9h3M14.500 13h3M14.500 17h3"/>',
    full: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>', crane: '<path d="M7 21V4M4 21h6M3 7.500h18L7 3M17 7.500V13h-2.500v3h5v-3H17"/>', moon: '<path d="M20 14.500A8.500 8.500 0 119.500 4a7 7 0 0010.500 10.500z"/>', spin: '<path d="M4.500 9.500A8 8 0 0119 8.500M19.500 14.500A8 8 0 015 15.500"/><path d="M19.800 4v4.800H15M4.200 20v-4.800H9"/>', sliders: '<path d="M4 7h9M17.500 7H20M4 17h2.500M11 17h9"/><circle cx="15.200" cy="7" r="2.200"/><circle cx="8.700" cy="17" r="2.200"/>', reset: '<path d="M4 12a8 8 0 108-8c-2.500 0-4.500 1-6 2.700M5.500 2.500v4.500H10"/>', deco: '<path d="M12 21v-8M12 13C7 13 5 10 5 6c4 0 7 2 7 7zM12 15c0-4 2.500-6 7-6 0 4-2.500 6-7 6zM7.500 21h9"/>',
  };
  const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${P[n] || P.info}</svg>`;

  // ================= DOM =================
  function h(tag, a, ...kids) { // h('div.klasse', {on.., html, ...}, Kinder)
    const [t, ...c] = tag.split('.'), e = document.createElement(t || 'div'); if (c.length) e.className = c.join(' '); if (t == 'button') e.type = 'button';
    for (const k in a || {}) if (k == 'html') e.innerHTML = a[k]; else if (k == 'on') e.addEventListener('click', a[k]); else if (a[k] != null) e.setAttribute(k, a[k]);
    for (const x of kids.flat()) if (x != null) e.append(x); return e;
  }
  const tx = (e, v) => { if (e._t !== v) { e._t = v; e.textContent = v; } }, ht = (e, v) => { if (e._h !== v) { e._h = v; e.innerHTML = v; } };
  const cl = (e, c, on) => { const k = '_c' + c; on = !!on; if (e[k] !== on) { e[k] = on; e.classList.toggle(c, on); } }, show = (e, on) => cl(e, 'hide', !on);
  const sx = (e, v) => { v = clamp(isFinite(v) ? v : 0, 0, 1).toFixed(3); if (e._s !== v) { e._s = v; e.style.transform = `scaleX(${v})`; } }, st = (e, k, v) => { if (e['_y' + k] !== v) { e['_y' + k] = v; e.style.setProperty(k, v); } };
  const at = (e, k, v) => { if (e['_a' + k] !== v) { e['_a' + k] = v; e.setAttribute(k, v); } };
  const ptr = { x: innerWidth / 2, y: innerHeight * .7 };
  // Tippen kauft einmal (erst beim Loslassen, damit Scrollen nie kauft), Halten kauft immer schneller weiter
  function press(b, fn, hold) {
    let t, held = false, x0, y0; const stop = () => { clearTimeout(t); t = 0; b.classList.remove('down'); };
    b.addEventListener('pointerdown', e => { held = false; x0 = e.clientX; y0 = e.clientY; b.classList.add('down'); if (!hold) return; let ms = 230; const go = () => { held = true; if (!b.isConnected || fn(true) === false) return stop(); ms = Math.max(55, ms * .88); t = setTimeout(go, ms); }; t = setTimeout(go, 400); });
    b.addEventListener('pointermove', e => { if (Math.hypot(e.clientX - x0, e.clientY - y0) > 12) stop(); });
    for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, stop);
    b.addEventListener('click', () => { if (held) { held = false; return; } if (fn(false) === false) shake(b); }); return b;
  }
  const anim = (e, k, o) => { if (!still && e.animate) return e.animate(k, o); };
  const shake = b => { sfx('error'); anim(b, [{ transform: 'none' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], { duration: 180 }); };
  const pop = b => anim(b, [{ transform: 'scale(1)' }, { transform: 'scale(1.09)' }, { transform: 'scale(1)' }], { duration: 200, easing: 'ease-out' });
  // Kaufknopf mit Füllstand. set(preis, unterzeile, zustand): zustand 'no' = gerade nicht möglich
  function buyBtn(fn, { hold, flat, label } = {}) {
    const f = h('i.f'), b = h('b'), s = h('small'), el = h('button.btn.buy' + (flat ? '.flat' : ''), label ? { 'aria-label': label } : {}, f, b, s); press(el, fn, hold);
    el.set = (cost, sub, no) => { const can = !no && (S.eur >= cost || free()); cl(el, 'can', can); cl(el, 'no', no); sx(f, no ? 0 : S.eur / cost); tx(b, typeof cost == 'string' ? cost : eur(cost)); const w = !no && !can ? eta(cost) : ''; tx(s, w ? 'in ' + w : sub || ' '); const n = b._t.length; cl(el, 'mid', n > 10); cl(el, 'm2', n > 13); cl(el, 'long', n > 15); if (!flat) { const it = el._it || (el._it = el.closest('.item')); if (it) cl(it, 'lp', n > 15); } };
    return el;
  }
  const eta = c => { const n = netNow; return n > 0 && S.eur < c ? dur((c - S.eur) / n) : ''; };
  const pic = (src, icon, alt) => { const i = h('img.pic', { alt: alt || '', width: 64, height: 64, decoding: 'async', draggable: 'false' }); i.onerror = () => { i.onerror = null; const u = typeof icon == 'function' && icon(); if (u) i.src = u; else i.replaceWith(h('span.pic', { html: ic(typeof icon == 'string' ? icon : 'card') })); }; i.src = src; return i; };
  const sw = (title, sub, fn) => { const t = h('small', {}, sub), b = h('button.sw', { role: 'switch', 'aria-checked': 'false', on: () => { fn(); sfx('schalter'); ui(true); } }, h('span', {}, h('b', {}, title), t), h('i')); b.sub = t; b.set = (on, dis, text) => { at(b, 'aria-checked', String(!!on)); cl(b, 'dis', dis); if (text) tx(t, text); }; return b; };
  const seg = (opts, fn, full) => { const bs = opts.map(([v, t]) => { const b = h('button', { on: () => { fn(v); sfx('wahl'); ui(true); } }, t); b.v = v; return b; }), e = h('div.seg' + (full ? '.full' : ''), { role: 'group' }, bs); e.set = v => bs.forEach(b => { cl(b, 'on', b.v === v); at(b, 'aria-pressed', String(b.v === v)); }); return e; };
  const fades = e => { const f = () => { cl(e, 'fl', e.scrollLeft > 6); cl(e, 'fr', e.scrollLeft + e.clientWidth < e.scrollWidth - 6); }; e.addEventListener('scroll', f, { passive: true }); e.fades = f; return e; }; // Rand-Verlauf, wo es noch weitergeht
  const fit = (e, base, avail, k = .56) => { const n = Math.min(base, avail / Math.max(1, (e._t || e.textContent).length * k)).toFixed(1) + 'px'; if (e._fs !== n) e.style.fontSize = e._fs = n; }; // lange Beträge: Schrift passt sich an, statt überzulaufen
  // „Beste Wahl“ am sinnvollsten Eintrag, den man sich gerade leisten kann (Rechnung in js/mod-tipp.js). mark(an, Zusatz)
  const wahl = e => { const b = h('em.lohnt', {}, 'Beste Wahl'); show(b, false); e.append(b); return (on, was) => { show(b, on); cl(e, 'top1', on); if (on) tx(b, was ? 'Beste Wahl: ' + was : 'Beste Wahl'); }; };
  const tipp = (m, nur) => E.tipp.best(m, S, D, { free: free(), nur });
  const secret = text => { const s = h('p.sub', {}, text || ''), e = h('div.item.slim.secret', {}, h('span.pic', {}, '?'), h('div', {}, h('h3', {}, '???'), s)); e.say = v => tx(s, v); return e; }; // höchstens ein Vorgeschmack je Liste
  const kv = (k, cls) => { const b = h('b' + (cls ? '.' + cls : '')), s = h('span', {}, k), e = h('div.kv', {}, s, b); e.set = (v, c) => { tx(b, v); if (c != null && b.className != c) b.className = c; }; e.key = v => tx(s, v); return e; };

  // ================= Zustand =================
  let S = E.fresh(), D = E.derive(S), dirty = false, speed = 1, running = false, netNow = 0, curSite = 0, viewMode = 'site', faultSite = 0;
  let amount = store.get('amt', 1), devOn = store.get('dev', false), saveText = '';
  // Grafik: gilt je Gerät, nicht je Spielstand. Voreinstellungen füllen die Regler, jede Handänderung macht daraus 'eigene'
  const VERSION = document.querySelector('#load small')?.textContent || '© FDStudios'; // sw.py zählt sie in index.html hoch
  const GFX = {
    niedrig: { textures: 'klassisch', res: 1, shadows: 'aus', plants: 'wenig', fps: 30, weather: false, crowd: false, sway: false, particles: false, spar: true },
    mittel: { textures: 'einfach', res: 1.5, shadows: 'einfach', plants: 'mittel', fps: 60, weather: true, crowd: true, sway: false, particles: true, spar: true },
    hoch: { textures: 'leonardo', res: 2, shadows: 'schoen', plants: 'viel', fps: 60, weather: true, crowd: true, sway: false, particles: true, spar: true },
  }, STEPS = ['niedrig', 'mittel', 'hoch'], OPT = { res: [.75, 1, 1.5, 2], shadows: ['aus', 'einfach', 'schoen'], plants: ['wenig', 'mittel', 'viel'], fps: [30, 60, 120, 999], textures: ['klassisch', 'einfach', 'leonardo'] };
  // Ultra (nur PC, js/ultra) ersetzt beim Laden den ganzen Renderer, deshalb lädt das Spiel beim Umschalten neu. Die Regler darin merkt es sich getrennt ('gfxu')
  const ULTRA = window.Ultra ? Ultra.O.stil : '', GK = ULTRA ? 'gfxu' : 'gfx';
  function setUltra(v) { if (v == ULTRA) return; try { if (v) localStorage.setItem('cm-ultra', v); else localStorage.removeItem('cm-ultra'); localStorage.removeItem('cm-ultra-start'); } catch (e) { return; } Promise.race([Promise.resolve(SV('now')), new Promise(r => setTimeout(r, 1500))]).catch(() => { }).then(() => location.reload()); }
  const weak = () => (navigator.deviceMemory || 8) <= 2 || (navigator.hardwareConcurrency || 8) <= 2;
  let gfx = (() => { // Unbekanntes oder Kaputtes aus dem Speicher fällt auf die Voreinstellung zurück
    const o = store.get(GK, null) || {}, base = { ...GFX.hoch }, g = { preset: ULTRA ? o.preset == 'eigene' ? 'eigene' : 'hoch' : GFX[o.preset] || o.preset == 'eigene' ? o.preset : 'auto', auto: GFX[o.auto] ? o.auto : weak() ? 'mittel' : 'hoch', showFps: !!o.showFps, tv: 1 }; if (!o.tv) delete o.textures; // vor der Freigabe gespeichert, also keine Wahl des Spielers
    if (!ULTRA && !store.get('gfx', null) && store.get('quality', '') == 'low') g.preset = 'niedrig'; // früherer Schalter "Sparsam"
    for (const k in base) g[k] = OPT[k] ? OPT[k].includes(o[k]) ? o[k] : base[k] : typeof o[k] == 'boolean' ? o[k] : base[k]; return g;
  })();
  const art = () => typeof MapArt != 'undefined' ? MapArt : null, texReady = () => Object.values(art()?.TEX_READY || {}).some(Boolean);
  function gfxNow() { const { auto, showFps, tv, ...g } = gfx; Object.assign(g, GFX[g.preset == 'auto' ? auto : g.preset]); g.textures = art()?.preview ? 'leonardo' : texReady() ? g.textures : 'klassisch'; return g; } // so wie es an die Welt geht
  function applyGfx() { const g = gfxNow(); if (typeof mod.World()?.setGfx == 'function') W('setGfx', g); else W('quality', g.res <= 1 ? 'low' : 'high'); }
  function setGfx(o) { if (o.preset) { Object.assign(gfx, GFX[o.preset], o); if (o.preset == 'auto') gfx.auto = weak() ? 'mittel' : 'hoch'; } else { if (Object.keys(o).some(k => k in GFX.hoch)) { const { preset, ...g } = gfxNow(); Object.assign(gfx, g, { preset: 'eigene' }); } Object.assign(gfx, o); } slowT = 0; store.set(GK, gfx); applyGfx(); ui(true); }
  let slowT = 0; function watchFps() { // 1x/s: Anzeige, und Automatik schaltet auf langsamen Geräten eine Stufe zurück
    const n = W('info')?.fps, g = gfxNow(); show(cFps, gfx.showFps && n != null); tx(cFps.t, `${n} Bilder/s`); if (ULTRA) return ultraFps(n);
    if (gfx.preset != 'auto' || typeof mod.World()?.setGfx == 'function' ||  !(n >= 0) || S.play < 8) return; slowT = n < g.fps * .6 ? slowT + 1 : Math.max(0, slowT - 2); const i = STEPS.indexOf(gfx.auto); if (slowT >= 12 && i > 0) { slowT = 0; gfx.auto = STEPS[i - 1]; store.set('gfx', gfx); applyGfx(); }
  }
  let uT = 0; function ultraFps(n) { // läuft Ultra sichtbar nicht flüssig, einmal je Start nachfragen
    if (++uT == 10) try { localStorage.removeItem('cm-ultra-start'); } catch (e) { } if (uT < 15 || slowT < 0 || !(n >= 0) || dlg) return; slowT = n < 20 ? slowT + 1 : Math.max(0, slowT - 2); if (slowT < 15) return;
    slowT = -1; ask('Ultra läuft hier langsam', `Dein PC schafft gerade nur etwa ${n} Bilder pro Sekunde. Möchtest du zur Stufe Hoch wechseln? Das Spiel lädt dafür kurz neu. Oft reicht auch eine geringere Bildschärfe in den Grafikeinstellungen.`, 'Zu Hoch wechseln', () => setUltra(''));
  }
  const genG = (s = S) => Math.floor(E.genGain(s) * (D.genM || 1)), pMax = i => E.plantMax(i), energy = w => w > 1e14 ? 'unendlich' : E.watt(w);
  const rentRaw = () => S.sites.reduce((a, x, i) => a + (x.own == 1 && E.inUse(S, i) ? E.SITES[i].rent || E.SITES[i].cost * E.B.rent : 0), 0), rentK = () => { const r = rentRaw(); return r > 0 ? D.rent / r : 1; }; // tatsächliche Miete nach Kappung und Nachlässen
  // Spoiler-Regel: beim Namen genannt wird nur, was bezogen ist, und genau der nächste Standort. In der Sandbox zeigt "Alles zeigen" alles
  const reveal = () => !!mod.Dev()?.reveal, known = i => reveal() || S.sites[i]?.own > 0 || E.siteOpen(S, i), atSite = i => known(i) ? `Ab Standort ${E.SITES[i].name}` : 'Kommt nach ein paar Umzügen';
  const act = fn => { const r = fn(S, D); D = E.derive(S); ui(true); return r; };
  const api = { s: () => S, d: () => D, act, toast: (t, k) => note(t, k), sfx: Object.assign((...a) => sfx(...a), { play: (...a) => sfx(...a) }), speed: x => { if (x != null && isFinite(x)) speed = Math.max(0, +x); return speed; }, setState: s => setState(s), emit: (n, x) => emit(n, x), fmt: E.fmt, free, reveal, known, dialog: o => apiDialog(o), banner: o => banner(o), chip: (id, o) => modChip(id, o), raum: () => { curSite = D.top; viewMode = 'site'; worldSet(); W('focusSite', curSite); if (!wide()) setSheet('closed'); ui(true); }, platz: px => { platz = px; setSheet(sheet); }, imRaum: () => !dlg && viewMode == 'site' && curSite == D.top && (wide() || sheet == 'closed'), open: (t, id, focus) => openTab(ALIAS[t] || t || tab, id, false, focus), textures: on => { const a = art(); if (!a) return false; if (on != null && !!a.preview != on) { a.preview = !!on; applyGfx(); ui(true); } return !!a.preview; }, refresh: () => { D = E.derive(S); worldSet(); ui(true); }, get World() { return mod.World(); } };
  window.App = { api, open: (t, s) => openTab(ALIAS[t] || t, s) };
  // Oberflächenmodule (js/ui-*.js): Unterreiter, Ereignisse, Punkte. Ein Fehler in einem Modul darf das Spiel nie anhalten
  const ALIAS = { upgrades: 'ups', karten: 'ups', gebaeude: 'bau' }, MODS = (window.MODUI || []).filter(m => m && m.id).sort((a, b) => (a.order || 0) - (b.order || 0));
  const mcall = (m, k, ...a) => { if (typeof m[k] == 'function') try { return m[k](...a); } catch (e) { const w = m.id + '.' + k; if (!warned[w]) { warned[w] = 1; console.error('Modul ' + w, e); } } };
  const mlock = m => mcall(m, 'locked', S) || false, tell = (n, x) => { for (const m of MODS) mcall(m, 'onEvent', n, x, api); };

  // ================= Gerüst =================
  const UI = $('ui'), mqW = matchMedia('(min-width:900px),(min-width:600px) and (max-height:500px) and (orientation:landscape)'), wide = () => mqW.matches, pc = () => !!window.PCQ?.matches, sideW = () => pc() ? tabs.offsetWidth + (zu ? 0 : sheetEl.offsetWidth) : wide() ? sheetEl.offsetWidth : 0;
  let zu = false; // PC: Menü zugeklappt, nur die Leiste rechts bleibt
  const eurEl = h('span', { id: 'eur' }, '0 €'), netEl = h('span', { id: 'net' });
  const cash = h('button', { id: 'cash', 'aria-label': 'Aufschlüsselung der Einnahmen', on: () => breakdown() }, eurEl, netEl), mini = h('div', { id: 'mini' }), money = h('div', { id: 'money' }, cash, mini, h('button.round', { 'aria-label': 'Einstellungen', html: ic('gear'), on: () => openTab('mehr', 'set') }));
  const chip = (cls, icon, fn, label) => { const t = h('span'), e = h('button.chip' + cls, { on: fn, 'aria-label': label, html: icon ? ic(icon) : '' }, t); e.t = t; return e; };
  const cFix = chip('.fix', 'wrench', () => fixFault(), 'Störung beheben'), cBull = chip('.boost', 'chart', () => { }, 'Bullrun'), cFev = chip('.boost', 'flame', () => { }, 'Fieber'), cHand = chip('.boost', 'pick', () => openTab('ups', 'ups'), 'Eigenklick-Boost'), cBox = chip('.boost', 'gear', () => openTab('mehr', 'dev'), 'Sandbox');
  const cCoin = chip('', '', () => openTab('boerse', 'coin'), 'Gewählte Währung'), cSym = h('i.sym', { style: 'font-style:normal' }); cCoin.prepend(cSym); cCoin.className = 'minib'; cCoin.t.remove(); mini.append(cCoin);
  const cHeat = chip('', 'flame', () => openTab('bau', 'loc'), 'Hitze'); tx(cFix.t, 'Störung beheben'); tx(cBox.t, 'Sandbox');
  const cFps = chip('.hide', '', () => openTab('mehr', 'gfx'), 'Bildrate, zu den Grafikeinstellungen');
  const chips = fades(h('div', { id: 'chips' }, cFix, cHeat, cBull, cFev, cHand, cBox, cFps));
  const gF = h('i.f'), gI = h('i', { html: ic('pin') }), gT = h('span'), gB = h('b'), goalEl = h('button', { id: 'goal', on: () => goalFn && goalFn() }, gF, gI, gT, gB); let goalFn = null;
  const tick1 = h('span'), ticker = h('button.hide', { id: 'ticker', on: () => openTab('boerse', 'handel') }, tick1);
  const top = h('div', { id: 'top' }, money, chips, ticker), tip = h('div.hide', { id: 'tip', role: 'status' });
  const bMap = h('button', { id: 'bview', 'aria-label': 'Ganze Karte zeigen', on: () => viewMode == 'map' ? goSite(E.inUse(S, curSite) ? curSite : D.top) : goMap() }); // ein Knopf: Karte oder zurück ins Zimmer
  // Zoom ohne Zwei-Finger-Geste: in der Claude-App schließt das Zusammenziehen der Finger das Fenster
  const zoomBtn = (name, path, f) => { const b = h('button', { 'aria-label': name, html: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round">${path}</svg>` }); let iv = 0; const stop = () => { clearInterval(iv); iv = 0; };
    b.addEventListener('pointerdown', e => { e.preventDefault(); stop(); W('zoomBy', f ** 3); iv = setInterval(() => W('zoomBy', f), 40); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, stop); b.addEventListener('keydown', e => { if (e.key == 'Enter') W('zoomBy', f ** 6); }); return b; };
  let spinDir = 1, spinning = 0; const bSpin = h('button.hide', { id: 'bspin', 'aria-label': 'Karte drehen', html: ic('spin'), on: () => { // dreht weich ein Stück weiter und am Anschlag wieder zurück
    const yaw = () => mod.World()?._?.cur?.yaw ?? 0, a = yaw(), id = ++spinning; sfx('drehen');
    const turn = end => { let t0 = 0, done = 0; const go = t => { if (id != spinning) return; t0 = t0 || t; const k = still ? 1 : clamp((t - t0) / 380, 0, 1), v = k * k * (3 - 2 * k); W('rotateBy', spinDir * .44 * (v - done)); done = v; if (k < 1) requestAnimationFrame(go); else end?.(); }; requestAnimationFrame(go); };
    turn(() => { const d = Math.abs(yaw() - a); if (d < .4) spinDir = -spinDir; if (d < .05) turn(); }); } });
  const side = h('div', { id: 'side' }, bSpin, h('div', { class: 'zoom' }, zoomBtn('Hineinzoomen', '<path d="M12 5v14M5 12h14"/>', 1.05), zoomBtn('Herauszoomen', '<path d="M5 12h14"/>', 1 / 1.05)), bMap), whereT = h('span'), where = h('div', { id: 'where' }, h('button', { 'aria-label': 'Voriger Standort', html: ic('back'), on: () => stepSite(-1) }), whereT, h('button', { 'aria-label': 'Nächster Standort', html: ic('chev'), on: () => stepSite(1) }));
  // Mine-Button: äußerer Ring = Multiplikator, innerer Ring = Combo, dazu zwei kleine Zahlen
  const R1 = 2 * Math.PI * 45.5, R2 = 2 * Math.PI * 40, mB = h('b'), cB = h('em.hide'), mine = h('button', { id: 'mine', 'aria-label': 'Minen', html: `<svg class="ring" viewBox="0 0 96 96"><circle class="r0" cx="48" cy="48" r="45.5"/><circle class="r0" cx="48" cy="48" r="40"/><circle class="r1" cx="48" cy="48" r="45.5" stroke-dasharray="${R1}" stroke-dashoffset="${R1}"/><circle class="r2" cx="48" cy="48" r="40" stroke-dasharray="${R2}" stroke-dashoffset="${R2}"/></svg><span class="face">${ic('pick')}</span>` }), ring = mine.querySelector('.r1'), ring2 = mine.querySelector('.r2'), face = mine.querySelector('.face'); face.append(mB); mine.append(cB);
  const arc = (e, len, v) => { const o = (len * (1 - clamp(v, 0, 1))).toFixed(1); if (e._o !== o) { e._o = o; e.style.strokeDashoffset = o; e.style.opacity = v > .01 ? 1 : 0; } };
  for (const m of MODS) if (m.icon) P['mod-' + m.id] = m.icon;
  const TABS = [['ups', 'Upgrades', 'card'], ['bau', 'Gebäude', 'house'], ['team', 'Team', 'team'], ['boerse', 'Börse', 'chart'], ['stadt', 'Stadt', 'boerse'], ['mehr', 'Mehr', 'more'],
    // nur in der Leiste am PC (PCS), dort ersetzen sie „Stadt“ und „Mehr“
    ['lab', 'Forschung', 'labor'], ['ki', 'KI-Aufträge', 'chip'], ['kontakte', 'Kontakte', 'mod-contacts'], ['rivale', 'Rivale', 'mod-rivale'], ['casino', 'Casino', 'mod-casino'], ['tag', 'Tagesaufträge', 'mod-daily'], ['neu', 'Neustart', 'gem'], ['fort', 'Fortschritt', 'cup'], ['dev', 'Sandbox', 'sliders'], ['set', 'Einstellungen', 'gear']], tabB = {},
    // Leiste am PC: vier Gruppen mit Überschrift, FUSS steht ganz unten. TASTE ist die Taste zum Bereich
    GRUPPEN = [['Firma', ['ups', 'bau', 'team', 'lab']], ['Geld', ['boerse', 'ki']], ['Stadt', ['kontakte', 'rivale', 'casino']], ['Ziele', ['tag', 'neu', 'fort']]].map(([n, l]) => [h('i.lg', {}, n), l]), FUSS = ['dev', 'set'],
    TASTE = { ups: '1', bau: '2', team: '3', lab: '4', boerse: '5', ki: '6', kontakte: '7', rivale: '8', casino: 'C', tag: 'T', neu: 'N', fort: 'P', set: '0' };
  const RG = 2 * Math.PI * 17, tabL = TABS.map(([id, t, i]) => { const dot = h('i.dot'), b = tabB[id] = h('button', { html: ic(i), on: () => { if (pc() && tab == id && !zu) return fold(true); if (sheet == 'closed' || tab != id || wide()) openTab(id, null, true); else setSheet('closed'); } }, h('span', {}, t), dot, TASTE[id] ? h('kbd', { 'aria-hidden': 'true' }, TASTE[id]) : null); b.dot = dot; return b; });
  tabB.bau.insertAdjacentHTML('afterbegin', `<svg class="gr" viewBox="0 0 38 38" aria-hidden="true"><circle cx="19" cy="19" r="17"/><circle class="g1" cx="19" cy="19" r="17" stroke-dasharray="${RG}" stroke-dashoffset="${RG}"/></svg>`); const goalRing = tabB.bau.querySelector('.g1');
  const tabs = h('nav', { id: 'tabs', 'aria-label': 'Bereiche' }, h('div.tg', {}, tabL.slice(0, 3)), h('i.gap'), h('div.tg', {}, tabL.slice(3, -FUSS.length))), tg = [tabs.firstChild, tabs.lastChild], fsT = h('span', {}, 'Vollbild'), fsB = h('button', { title: 'Vollbild ein und aus (F)', html: ic('full'), on: () => fullscreen() }, fsT), dock = h('div', { id: 'dock' }, tabs, mine);
  tabs.append(h('div.pcr', {}, FUSS.map(id => tabB[id]), h('div.pcf', {}, h('button', { title: 'Tasten und Maus (H)', html: ic('info'), on: () => helpDlg() }, h('span', {}, 'Tasten')), fsB))); // nur am PC zu sehen (pc.css)
  // Sichtbare Symbole gleichmäßig links und rechts vom Mine-Button verteilen, auch solange Bereiche noch fehlen
  function spread() {
    if (pc()) { for (const [k, l] of GRUPPEN) { tg[0].append(k, ...l.map(id => tabB[id])); show(k, l.some(id => !tabB[id]._chide)); } cl(tg[0], 'few', false); show(tabs.querySelector('.gap'), false); return; }
    for (const [k] of GRUPPEN) k.remove();
    show(tabs.querySelector('.gap'), true); const v = tabL.filter(b => !b._chide), n = Math.ceil(v.length / 2), l = [v.slice(0, n), v.slice(n)]; tg.forEach((g, i) => { l[i].forEach((b, k) => { if (g.children[k] != b) g.insertBefore(b, g.children[k] || null); }); st(g, '--n', String(Math.max(1, l[i].length))); cl(g, 'few', v.length < 5); }); }
  const shT = h('h2'), shI = h('span.info'), subs = fades(h('div', { id: 'subs' })), grip = h('div', { id: 'grip' }, shT, subs, shI, h('button.round', { 'aria-label': 'Schließen', html: ic('x'), on: () => pc() ? fold(true) : setSheet('closed') })), views = h('div', { id: 'views' }), sheetEl = h('section', { id: 'sheet', 'aria-label': 'Menü' }, grip, views);
  const notes = h('div', { id: 'notes', 'aria-live': 'polite' }), fx = h('div', { id: 'fx', 'aria-hidden': 'true' }), dlgEl = h('div', { id: 'dlg' });
  UI.append(top, side, where, sheetEl, dock, tip, notes, fx, dlgEl);
  { // Karte ziehen: Nebenelemente treten kurz zurück
    const c = $('world'); let p = null, t = 0; c.addEventListener('pointerdown', e => { p = [e.clientX, e.clientY]; }); c.addEventListener('pointermove', e => { if (p && Math.hypot(e.clientX - p[0], e.clientY - p[1]) > 12) { clearTimeout(t); cl(document.body, 'pan', true); } });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) c.addEventListener(n, () => { if (!p) return; p = null; clearTimeout(t); t = setTimeout(() => cl(document.body, 'pan', false), 420); });
  }

  // ================= Zahlen am Finger, Meldungen =================
  const pool = Array.from({ length: 22 }, () => fx.appendChild(h('span.fly'))); let pi = 0;
  function fly(x, y, text, cls = '') {
    const e = pool[pi = (pi + 1) % pool.length]; e.className = 'fly ' + cls; e.textContent = text; const fs = Math.min(cls.includes('crit') ? 32 : cls == 'soft' ? 15 : 20, (innerWidth - 24) / (text.length * .56)), w = text.length * fs * .56; e.style.fontSize = fs + 'px'; const dx = (Math.random() - .5) * 60;
    x = clamp(x - w / 2, 4, innerWidth - w - 4); y -= 34; if (!e.animate) return;
    e.animate([{ transform: `translate(${x}px,${y}px) scale(.6)`, opacity: 0 }, { transform: `translate(${x + dx * .3}px,${y - 26}px) scale(1.12)`, opacity: 1, offset: .16 }, { transform: `translate(${x + dx * .7}px,${y - 74}px) scale(1)`, opacity: 1, offset: .65 }, { transform: `translate(${x + dx}px,${y - 112}px) scale(.9)`, opacity: 0 }], { duration: cls == 'crit' ? 1150 : 850, easing: 'cubic-bezier(.2,.7,.4,1)' });
  }
  function note(text, kind = '', sub, ms, own) { // kleine Meldung unter der Kopfleiste, fängt nie Berührungen ab; im großen Handel nur zu eigenen Geschäften, dann unten
    if (gross() && !own) return;
    text = String(text); const old = [...notes.children].find(n => n._k == text); if (old) old.remove(); while (notes.children.length > (sheet == 'full' && !wide() ? 0 : 1)) notes.firstChild.remove();
    const n = h('div.note' + (kind ? '.' + kind : ''), {}, text, sub ? h('small', {}, sub) : null); n._k = text; notes.append(n); setTimeout(() => { n.classList.add('out'); setTimeout(() => n.remove(), 260); }, ms || 2400);
  }

  // ================= Dialog =================
  let dlg = null, dlgAt = 0; const dq = []; // keep: wartet, bis der offene Dialog zu ist
  function dialog(o) {
    if (dlg && dlg != o) { if (o.keep) { dq.push(o); return; } closeDlg(true); }
    dlg = o; dlgAt = performance.now(); allUp(); hideBan(); const list = o.acts || [['Schließen', '']];
    const acts = list.map(([t, c, fn]) => h('button.btn' + (c ? '.' + c : ''), { on: () => { if (dlg != o || performance.now() - dlgAt < 320) return; if (!fn || fn() !== false) closeDlg(false, o); } }, t)); // kurze Sperre gegen Tippen im Eifer
    dlgEl.replaceChildren(h('div.box' + (o.big ? '.big' : ''), { role: 'dialog', 'aria-modal': 'true', 'aria-label': o.title || 'Hinweis' }, o.title ? h('h2', {}, o.title) : null, h('div.cont', {}, o.body || null), acts.length ? h('div.acts' + (acts.length > 2 ? '.col' : ''), {}, acts) : null)); dlgEl.getBoundingClientRect(); dlgEl.classList.add('on'); o.upd && o.upd();
  }
  function closeDlg(now, only) {
    const o = dlg; if (only && only != o) { const i = dq.indexOf(only); if (i >= 0) dq.splice(i, 1); return; } if (!o) return;
    dlg = null; if (dlgEl.contains(document.activeElement)) document.activeElement.blur(); dlgEl.classList.remove('on'); o.done && o.done(); if (!now) setTimeout(() => { if (dlg) return; const n = dq.shift(); if (n) dialog(n); else nextBan(); }, 220);
  }
  dlgEl.addEventListener('click', e => { if (e.target == dlgEl && !dlg?.lock && performance.now() - dlgAt > 320) closeDlg(); });
  function apiDialog(o) { // { title, el | text, buttons: [{ label, kind, run }], big, lock, onClose, update } -> close()
    const bs = o.buttons, d = { keep: 1, title: o.title, big: o.big, lock: o.lock ?? (bs?.length > 1), body: o.el || (o.text != null ? h('p', { style: 'white-space:pre-line' }, o.text) : null), acts: bs ? bs.map(b => [b.label, b.kind == 'primary' ? 'gold' : b.kind || '', b.run]) : undefined, done: o.onClose, upd: o.update };
    dialog(d); return () => closeDlg(false, d);
  }

  // ================= Banner (immer nur eins) und Statuschips der Module =================
  const banEl = h('div', { id: 'ban' }), bq = []; let ban = null; UI.append(banEl);
  function banner(o) { if (!o || !o.title && !o.text || bq.some(q => q.title == o.title && q.text == o.text)) return; if (o.sofort) { const alt = ban && ban.o; bq.unshift(o, ...(alt ? [alt] : [])); if (alt) return hideBan(true); } else { bq.push(o); if (bq.length > 4) bq.shift(); } nextBan(); }
  const urgent = o => o.wichtig || /^(evt-ban|bad)/.test(o.kind || ''); // darf auch über dem großen Handel erscheinen, alles andere wartet
  function nextBan() {
    if (ban || dlg) return; const at0 = gross() ? bq.findIndex(urgent) : 0, o = at0 < 0 ? null : bq.splice(at0, 1)[0]; if (!o) return; const off = () => { if (ban?.o == o) hideBan(true); };
    const e = h('button.ban' + (o.kind ? '.' + o.kind : ''), {}, h('span.bi', { html: icon(o.icon || (o.kind == 'bad' ? 'bolt' : 'news')) }), h('span', {}, h('b', {}, o.title || ''), o.text ? h('small', {}, o.text) : null));
    let y0 = null; e.addEventListener('pointerdown', q => { y0 = q.clientY; }); e.addEventListener('pointermove', q => { if (y0 != null && y0 - q.clientY > 16) { y0 = null; off(); } });
    e.addEventListener('click', () => { off(); try { o.onTap && o.onTap(api); } catch (x) { console.error(x); } }); banEl.replaceChildren(e); cl(document.body, 'hasban', true); ban = { o, at: performance.now(), t: setTimeout(off, o.ms || 4500) };
  }
  function hideBan(next) { if (!ban) return; clearTimeout(ban.t); const { o, at } = ban; ban = null; cl(document.body, 'hasban', false); banEl.replaceChildren(); if (!next && performance.now() - at < 1500) bq.unshift(o); else if (next) setTimeout(nextBan, 350); }
  const icon = i => !i ? '' : P[i] ? ic(i) : String(i).includes('<svg') ? i : `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${i}</svg>`;
  const mchips = {};
  function modChip(id, o) {
    let c = mchips[id]; if (!o) { if (c) show(c, false); return; }
    if (o.mini) { if (!c) { c = mchips[id] = h('button.minib', { on: () => c.fn && c.fn(api) }); mini.prepend(c); } c.fn = o.onTap; ht(c, icon(o.icon)); at(c, 'aria-label', o.text || id); return show(c, true); }
    if (!c) { c = mchips[id] = chip('', '', () => { try { c.fn && c.fn(api); } catch (e) { console.error(e); } }, ''); c.i = h('i.ci'); c.prepend(c.i); chips.insertBefore(c, cBox); }
    c.fn = o.onTap; ht(c.i, icon(o.icon)); show(c.i, o.icon); tx(c.t, o.text ?? ''); at(c, 'aria-label', o.text || id); for (const k of ['good', 'bad', 'info', 'warn', 'boost']) cl(c, k, o.kind == k); show(c, true);
  }
  const ask = (title, text, yes, fn, cls = 'hot') => dialog({ title, body: h('p', {}, text), acts: [['Abbrechen', ''], [yes, cls, fn]] });

  function breakdown() { // alle Zeilen in echten €/s aus E.flow: oben untereinander ergeben sie „Bleibt übrig“, dieselbe Zahl wie oben im Spiel
    const r = { g: kv('Ertrag der Karten'), b: kv('Boosts'), v: kv('An KI vermietet'), a: kv('KI-Auftrag zahlt'), t: kv('Blitzhandel'), u: kv('Raffke-Dividende'), s: kv('Strom'), m: kv('Miete'), z: kv('Schulden abzahlen'), c: kv('Coins ins Wallet'), n: kv('Bleibt übrig') }, q = { b: kv('Blöcke'), p: kv('Praktikant') }, i = { d: kv('Netzwerk-Schwierigkeit'), h: kv('Drosselung durch Hitze'), w: kv('Strombedarf'), x: kv('Je Klick') }, t = h('p.small.mute'), extra = h('div', {}, h('p.kvh', {}, 'Kommt im Schnitt noch dazu'), Object.values(q));
    r.n.classList.add('sum'); const minus = (e, v) => { e.set(v > 0 ? '−' + eur(v) + '/s' : 'keine', v > 0 ? 'bad' : 'good'); };
    dialog({ title: 'Deine Einnahmen', body: h('div', {}, Object.values(r), extra, h('p.kvh', {}, 'Gut zu wissen'), Object.values(i), t), upd() {
      const w = E.flow(S, D), n = S.x.ki?.con?.length || 0, cap = !D.owned && D.sites * E.B.rentMax < rentRaw();
      r.g.set(eurs(w.cards), 'good'); r.b.key(`Boosts ×${nf(w.f)}`); r.b.set(eurs(w.boost), w.boost > 0 ? 'goldt' : 'mute'); r.v.set('−' + eur(w.lent) + '/s', 'bad'); r.a.key(n > 1 ? 'KI-Aufträge zahlen' : 'KI-Auftrag zahlt'); r.a.set(eurs(w.ki), 'good'); show(r.v, D.lent > 0); show(r.a, D.lent > 0); r.t.set(eurs(w.bot), 'good'); show(r.t, w.bot > 0); r.u.set(eurs(w.riv), 'good'); show(r.u, w.riv > 0);
      minus(r.s, w.power); minus(r.m, w.rent); minus(r.z, w.debt); show(r.z, w.debt > 0); r.c.set('−' + eur(w.hold) + '/s', 'mute'); show(r.c, w.hold > 0); r.n.set(eurs(w.net), w.net >= 0 ? 'good' : 'bad');
      q.b.key(w.hold > 0 ? 'Blöcke, in Coins' : 'Blöcke'); q.b.set(eurs(w.blocks), 'good'); show(q.b, w.blocks > 0); q.p.set(eurs(w.intern), 'good'); show(q.p, w.intern > 0); show(extra, w.blocks > 0 || w.intern > 0);
      i.d.set('÷' + nf(D.diff), D.diff > 1.5 ? 'bad' : ''); i.h.set(D.eff < 1 ? 'auf ' + pct(D.eff) : 'keine', D.eff < 1 ? 'bad' : 'good'); i.w.set(E.watt(D.watt)); i.x.set(eur(E.tapVal(S, D) * (S.fever > 0 ? E.B.fever : 1)));
      tx(t, [w.f > 1 && `Boosts wirken auf ${D.lent > 0 ? 'Karten und KI-Aufträge' : 'die Karten'}, nicht auf die Kosten.`, D.lent > 0 && 'Die Prämie für einen fertigen KI-Auftrag kommt extra.', w.hold > 0 && 'Du hältst deine Coins, das Geld kommt erst beim Verkauf.', D.owned ? 'Das Gebäude gehört dir, deshalb zahlst du keine Miete.' : `${cap && D.gross > 0 ? `Die Miete ist gedeckelt, gerade sind es ${pct(D.rent / D.gross)} vom Ertrag der Karten. ` : ''}Ein gekauftes Gebäude kostet keine Miete.`, D.gen > 0 && `Eigener Strom deckt ${pct(D.autark)} des Bedarfs.`,
        D.diff < 1.005 ? 'Die Netzwerk-Schwierigkeit bremst dich noch nicht.' : `Die Schwierigkeit steigt mit dem, was du schürfst${avail('boni') ? ', ein Neustart mit Genesis-Coins setzt sie zurück' : ''}.`].filter(Boolean).join(' ')); } });
  }

  // ================= Mine-Button =================
  let comboFlash = 0; const holdT = new Map();
  function doTap(x, y, quiet) {
    const r = E.tap(S, D), c = clamp(S.combo / 100, 0, 1); fly(x, y, '+' + eur(r.v), r.crit ? 'crit' : ''); W('tap', x, y, r.crit, c); sfx(r.crit ? 'crit' : 'tap', S.fever > 0 ? 1 : c); if (!quiet) buzz(r.crit ? 22 : 8);
    if (r.crit) pulse(); if (r.fever) { sfx('fever'); buzz(60); W('party'); note('Fieber! Alles ×' + E.B.fever, 'big', dur(D.feverT) + ' lang'); }
  }
  let lastPulse = 0; function pulse() { const n = performance.now(); if (n - lastPulse < 160) return; lastPulse = n; anim(eurEl, [{ transform: 'scale(1)' }, { transform: 'scale(1.1)' }, { transform: 'scale(1)' }], { duration: 190 }); }
  function mineDown(id, x, y) { if (holdT.has(id)) return; doTap(x, y); mine.classList.add('down'); holdT.set(id, setInterval(() => running && doTap(x + Math.random() * 30 - 15, y, true), 330)); }
  function mineUp(id) { clearInterval(holdT.get(id)); holdT.delete(id); if (!holdT.size) mine.classList.remove('down'); }
  mine.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); try { mine.setPointerCapture(e.pointerId); } catch (_) { } mineDown(e.pointerId, e.clientX, e.clientY); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) mine.addEventListener(n, e => mineUp(e.pointerId));
  const allUp = () => [...holdT.keys()].forEach(mineUp);
  const mid = () => { const r = mine.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

  // ================= Karte und Standorte =================
  const owned = () => S.sites.map((x, i) => E.inUse(S, i) ? i : -1).filter(i => i >= 0);
  function goMap() { viewMode = 'map'; W('showMap'); if (!wide() && sheet == 'full') setSheet('half'); S.seen.zoom = 1; sfx('karte'); ui(true); }
  const offen = () => mod.Dev()?.sand ? S.sites.map((x, i) => x.own ? i : -1).filter(i => i >= 0) : owned(); // in der Sandbox kann man in jedes bezogene Gebäude (Dev.hin)
  function goSite(i) { curSite = i; viewMode = 'site'; worldSet(); W('focusSite', i); if (!wide() && sheet == 'full') setSheet('half'); sfx('raum'); ui(true); }
  function stepSite(n) { const o = offen(), i = o[(o.indexOf(curSite) + n + o.length) % o.length] ?? D.top; if (E.inUse(S, i) || mod.Dev()?.hin(i)) goSite(i); }
  function onSite(i) { if (E.inUse(S, i)) return goSite(i); if (S.sites[i].own) return mod.Dev()?.hin(i) ? goSite(i) : note(E.SITES[i].name + ' ist verkauft'); if (E.siteOpen(S, i)) return openTab('bau', 'loc', false, 'loc' + i); note('Hier ist noch alles ruhig'); }
  function goPlant(i) { if (E.PLANTS[i].inf) { curSite = E.PLANTS[i].loc; viewMode = 'site'; worldSet(); } else viewMode = 'map'; if (!wide()) setSheet('half'); W('focusPlant', i); ui(true); } // Fusion steht im Raum, alles andere auf der Karte
  function onPlant(i) { if (E.plantOpen(S, i) || S.plants[i]) openTab('bau', 'plant', false, 'plant' + i); else note('Hier ist noch alles ruhig'); }
  function onPlot(i) { if (E.buildOpen(S)) openTab('bau', 'plot', false, 'plot' + i); else note('Hier ist noch alles ruhig'); }
  function fixFault(x = ptr.x, y = ptr.y) { if (!(S.fault > 0)) return; const v = act((s, d) => E.repair(s, d)); fly(x, y, '+' + eur(v), 'crit'); sfx('fix'); buzz(20); pulse(); worldSet(); }
  const plantCond = i => { const p = E.PLANTS[i]; return !S.sites[p.loc].own ? atSite(p.loc) : `Ab ${p.forks} Neustarts`; };

  // ================= Reiter =================
  // Zwei Einteilungen derselben Ansichten: Handy und schmales Fenster mit „Mehr“, am PC steht alles einzeln in der Leiste.
  // SUBS ist immer die gerade gültige; openTab findet den Bereich einer Ansicht selbst (home), Aufrufe wie openTab('mehr', 'set') gelten also überall
  const HANDY = {
    ups: [['shop', 'Karten'], ['ups', 'Upgrades']], bau: [['loc', 'Standorte'], ['plant', 'Kraftwerke'], ['plot', 'Bauplätze']], team: [['team', 'Mitarbeiter']], boerse: [['handel', 'Handel'], ['coin', 'Währung']], stadt: [],
    mehr: [['boni', 'Neustart'], ['ach', 'Erfolge'], ['stat', 'Statistik'], ['set', 'Einstellungen'], ['gfx', 'Grafik'], ['dev', 'Sandbox']],
  }, PCS = {
    ups: HANDY.ups.slice(), bau: HANDY.bau.slice(), team: HANDY.team.slice(), lab: [], boerse: HANDY.boerse.slice(), ki: [], kontakte: [], rivale: [], casino: [],
    tag: [], neu: [['boni', 'Neustart']], fort: [['ach', 'Erfolge'], ['stat', 'Statistik']], dev: [['dev', 'Sandbox']], set: [['set', 'Allgemein'], ['gfx', 'Grafik']],
  }, ORT = { // Modul: [Bereich am Handy, Bereich am PC]. Was hier fehlt, landet nach seinem „tab“
    research: ['ups', 'lab'], ki: ['team', 'ki'], contacts: ['stadt', 'kontakte'], coups: ['bau', 'bau'], rivale: ['stadt', 'rivale'], casino: ['stadt', 'casino'], loot: ['stadt', 'casino'], daily: ['mehr', 'tag'] };
  for (const m of MODS) { // Module einsortieren: hinter die eigenen Ansichten, in Mehr und Fortschritt vor Statistik, Tagesaufträge ganz nach vorn
    const t = ALIAS[m.tab] || (HANDY[m.tab] ? m.tab : 'mehr'), [th, tp] = ORT[m.id] || [t, t == 'mehr' ? 'fort' : t], q = [m.key = 'mod-' + m.id, m.title || m.id], add = l => { const i = l.findIndex(x => x[0] == 'stat'); l.splice(m.id == 'daily' ? 0 : i < 0 ? l.length : i, 0, q); }; add(HANDY[th]); add(PCS[tp]);
  }
  let SUBS = pc() ? PCS : HANDY;
  const home = s => Object.keys(SUBS).find(t => SUBS[t].some(q => q[0] == s)), subId = s => !s ? null : home('mod-' + s) ? 'mod-' + s : home(s) ? s : null, leaf = s => s == 'gfx' && !pc() ? 'set' : s; // Grafik ist am Handy eine Unterseite der Einstellungen
  // Welche Bereiche es schon gibt. Alles andere fehlt ganz und meldet sich beim Freischalten mit "Neu: ..."
  const market = () => S.forks || S.maxLoc > 0 || S.tradeSum || S.wallet.some(Boolean);
  const AVAIL = { handel: market, coin: () => true, team: () => S.forks || E.STAFF.some((_, i) => S.staff[i] || E.staffOpen(S, i)), plant: () => E.PLANTS.some((_, i) => S.plants[i] || E.plantOpen(S, i)), plot: () => E.buildOpen(S), boni: () => S.forks || S.genAll || S.maxLoc >= 2, ach: () => Object.keys(S.ach).length, stat: () => S.buys > 0 };
  const avail = id => { if (id == 'dev') return devOn; if (reveal()) return true; const m = MODS.find(q => q.key == id); return !!(m ? !mlock(m) : !AVAIL[id] || AVAIL[id]()); }, subsOf = t => (SUBS[t] || []).filter(q => avail(q[0]));
  const NEW = { handel: ['Börse', 'chart'], team: ['Team', 'team'], plant: ['Kraftwerke', 'bolt'], plot: ['Bauplätze', 'crane'], boni: ['Neustart', 'gem'] }; for (const m of MODS) if (!m.quiet) NEW[m.key] = [m.title, m.icon];
  // Pakete gibt es lange vor dem Casino und vor den Leuten in der Stadt: bis dahin heißt der Bereich „Pakete“
  const nenn = t => t == 'casino' && !avail('mod-casino') || t == 'stadt' && subsOf(t).every(q => q[0] == 'mod-loot') ? ['Pakete', 'mod-loot'] : TABS.find(q => q[0] == t).slice(1);
  const taufen = () => { for (const t of ['casino', 'stadt']) { const [n, i] = nenn(t), b = tabB[t]; if (b._n == n) continue; b._n = n; tx(b.querySelector('span'), n); b.querySelector('.ic').outerHTML = ic(i); } };
  let visKey = ''; function sight() {
    const f = S.seen.f, now = Object.values(SUBS).flat().map(q => q[0]).filter(avail), k = now.join(); if (k != visKey) { visKey = k; for (const t in tabB) show(tabB[t], subsOf(t).length); taufen(); spread(); if (sheet != 'closed' || wide()) drawSubs(); requestAnimationFrame(measure); }
    if (reveal()) return; if (!f) { S.seen.f = Object.fromEntries(now.map(n => [n, 1])); return; } const neu = now.filter(n => !f[n]); if (!neu.length) return; for (const n of neu) f[n] = 1; const l = neu.filter(n => NEW[n]); if (!l.length) return;
    const t = home(l[0]); sfx('frei'); buzz([20, 40, 30]); W('party'); banner({ title: 'Neu: ' + l.map(n => NEW[n][0]).join(', '), text: 'Antippen und ansehen', kind: 'gold', icon: NEW[l[0]][1], ms: 6000, onTap: () => openTab(t, l[0]) }); const b = tabB[t]; b.classList.remove('fresh'); void b.offsetWidth; b.classList.add('fresh');
  }
  const V = {}, last = {}, scroll = {}; let tab = 'ups', sub = 'shop', sheet = 'closed', y = 0, gross0 = false; // gross0: der Handel hat das Menü von selbst groß gemacht
  const subB = {}; for (const [id, n] of Object.values(HANDY).flat()) subB[id] = h('button', { on: () => openTab(tab, id, true) }, n);
  function einteilen() { // Handy oder PC: beim Start und wenn das Fenster die Größe wechselt
    SUBS = pc() ? PCS : HANDY; visKey = ''; for (const [id, n] of Object.values(SUBS).flat()) tx(subB[id], n); if (pc()) top.insertBefore(goalEl, chips); else if (V.loc) V.loc.el.prepend(goalEl); else goalEl.remove();
    tab = home(sub); if (started) sight();
  }
  const fold = v => { zu = v; cl(document.body, 'zu', v); setSheet('half'); sfx(v ? 'menue_zu' : 'menue'); ui(true); }; // PC: Menü auf- und zuklappen
  function openTab(t, s, user, focus) {
    if (user && t == tab && !s && sheet != 'closed' && !wide()) return; t = ALIAS[t] || t; s = subId(s); t = s ? home(s) : SUBS[t] ? t : t == 'mehr' ? 'fort' : tab; const from = sub, ok = subsOf(t).map(q => q[0]); s = [s, last[t], ...ok].find(q => q && ok.includes(q)); if (!s) return note('Das kommt später');
    if (V[from]) { if (!V[from].el.classList.contains('hide')) scroll[from] = V[from].el.scrollTop; if (from != s) { V[from].el.classList.add('hide'); V[from].hide?.(); } }
    tab = t; sub = s; zu = false; cl(document.body, 'zu', false); cl(document.body, 'breit', s == 'handel'); last[t] = leaf(s); if (!V[s]) { const el = h('div.view'); views.append(el); V[s] = { el, ...(VIEWS[s] || modView)(el, s) }; } const v = V[s]; v.el.classList.remove('hide'); v.show && v.show();
    drawSubs();
    for (const k in tabB) { cl(tabB[k], 'on', k == t); at(tabB[k], 'aria-current', String(k == t)); }
    const auf = s == 'handel' && from != s; if (s != 'handel' && from == 'handel' && gross0) gross0 = false, setSheet(sheet == 'full' ? 'half' : sheet == 'closed' ? 'half' : sheet); else if (wide()) setSheet('half'); else if (s == 'handel' && (auf || sheet == 'closed')) { gross0 = sheet != 'full' || gross0; setSheet('full'); } else setSheet(sheet == 'closed' ? 'half' : sheet); sfx('tabs'); ui(true); measure(); v.el.scrollTop = scroll[s] || 0; if (scroll[s] && !focus) requestAnimationFrame(() => { if (sub == s) v.el.scrollTop = scroll[s]; }); if (ok.length > 1) { const b = subB[leaf(s)]; subs.scrollLeft = b.offsetLeft - (subs.clientWidth - b.offsetWidth) / 2; subs.fades(); }
    const f = focus && v.el.querySelector(`[data-k="${focus}"]`); if (f) { f.click0?.(); v.el.scrollTop = f.offsetTop - 58; scroll[s] = v.el.scrollTop; f.classList.remove('flash'); void f.offsetWidth; f.classList.add('flash'); }
  }
  const reiter = t => subsOf(t).filter(q => leaf(q[0]) == q[0]);
  function drawSubs() { const l = reiter(tab), many = l.length > 1, t = pc() || !many; subs.replaceChildren(...(many ? l.map(q => subB[q[0]]) : [])); show(subs, many); cl(grip, 'many', many); show(shT, t); show(shI, t); for (const k in subB) cl(subB[k], 'on', k == leaf(sub)); tx(shT, nenn(tab)[0]); subs.fades(); }
  let H = innerHeight, dockH = 94, topH = 60, moneyB = 56;
  const gross = () => sheet == 'full' && sub == 'handel' && !wide(); // Handel deckt auch die Kopfleiste zu
  const stops = () => ({ full: sub == 'handel' ? Math.max(6, moneyB - 44) : moneyB + 8, half: Math.max(moneyB + 8, H - dockH - Math.max(364, Math.round(H * .49))), closed: H + 30 });
  let kb = 0; function sizeSheet() { if (wide()) return; const top = kb ? Math.min(y, stops().full) : y; st(sheetEl, 'transform', `translateY(${top}px)`); st(sheetEl, 'height', Math.max(160, H - (kb ? top + kb : Math.min(top, stops().half) + dockH)) + 'px'); }
  function setSheet(m) {
    const was = sheet; sheet = m; y = stops()[m]; const g0 = document.body.classList.contains('gross'); cl(document.body, 'wide', wide()); cl(document.body, 'open', m != 'closed' || wide()); cl(document.body, 'full', m == 'full' && !wide()); cl(document.body, 'gross', gross()); root.style.setProperty('--gy', y + 'px'); if (gross() != g0) { if (g0) nextBan(); else { notes.replaceChildren(); if (ban && !urgent(ban.o)) hideBan(); if (S.fault > 0) faultBan(); } } sizeSheet(); if (m == 'closed' && was != m) sfx('menue_zu');
    if (was != m) measure(); y = stops()[m]; sizeSheet(); if (was == 'closed' && m != 'closed') V[sub]?.show?.();
    for (const k in tabB) cl(tabB[k], 'on', k == tab && (m != 'closed' || wide())); const cover = wide() || m == 'closed' ? dockH : H - y; root.style.setProperty('--cover', cover - (m == 'closed' && !wide() ? 36 : 0) + 'px');
    if (m != 'full') W('setInsets', { top: Math.round(moneyB) + 6, bottom: Math.round(cover + (wide() ? 0 : platz)), left: 0, right: sideW() });
  }
  let platz = 0; // so viel Platz braucht ein Modul unten über der Welt (Leiste beim Überfall), der Raum rückt dafür nach oben
  function measure() {
    const h1 = UI.clientHeight || innerHeight, dh = dock.offsetHeight, b = money.getBoundingClientRect().bottom, th = top.offsetHeight; if (h1 == H && dh == dockH && Math.abs(b - moneyB) < 1 && th == topH) return;
    const big = Math.abs(h1 - H) > 1 || dh != dockH || b != moneyB; H = h1; dockH = dh; topH = th; moneyB = b; root.style.setProperty('--dock', dh + 'px'); root.style.setProperty('--top', th + 'px'); if (big && !drag) setSheet(sheet); chips.fades(); subs.fades();
  }
  if (window.ResizeObserver) new ResizeObserver(() => measure()).observe(UI); // iOS vergrößert die Seite beim Start ohne resize-Ereignis
  addEventListener('resize', () => { measure(); if (wide()) { if (!V[sub] || sheet == 'closed') openTab(tab, sub); } setSheet(sheet); ui(true); });
  window.PCQ?.addEventListener?.('change', () => { zu = false; cl(document.body, 'zu', false); cl(root, 'pc', pc()); einteilen(); drawSubs(); X('layout'); dispatchEvent(new Event('resize')); }); // Fenster vergrößert oder verkleinert
  let drag = null;
  const dragOn = (cy, t) => { drag = { y0: cy, s: y, t, y: cy, v: 0, m: 0 }; sheetEl.classList.add('drag'); };
  const dragTo = (cy, t) => { const dt = Math.max(1, t - drag.t); drag.v = drag.v * .6 + (cy - drag.y) / dt * .4; drag.t = t; drag.y = cy; drag.m = Math.max(drag.m, Math.abs(cy - drag.y0)); const f = stops().full, n = drag.s + cy - drag.y0; y = n < f ? f - (f - n) * .2 : n; sizeSheet(); };
  const dragEnd = t => {
    if (!drag) return; const g = drag; drag = null; sheetEl.classList.remove('drag'); const p = stops(); if (t - g.t > 90) g.v = 0; // vor dem Loslassen angehalten: kein Schwung
    const near = ['full', 'half', 'closed'].sort((a, b) => Math.abs(p[a] - (y + g.v * 180)) - Math.abs(p[b] - (y + g.v * 180)))[0]; setSheet(g.v > .9 && y > p.half - 20 ? 'closed' : y > p.half + (H - p.half) * .3 && g.v > -.3 ? 'closed' : near == 'closed' && y < p.half + 70 && g.v < .5 ? 'half' : near);
  };
  let gp = null; // Griff: erst ab 7 px senkrecht wird gezogen, sonst bleibt es ein Tipp (auch auf Unterreitern)
  grip.addEventListener('pointerdown', e => { if (wide() || e.button || gp) return; gp = { id: e.pointerId, x: e.clientX, y: e.clientY, btn: e.target.closest('button') }; });
  grip.addEventListener('pointermove', e => { if (!gp || e.pointerId != gp.id) return; if (!drag) { const dx = Math.abs(e.clientX - gp.x), dy = Math.abs(e.clientY - gp.y); if (dy < 7 || dy < dx) return; dragOn(gp.y, e.timeStamp); try { grip.setPointerCapture(e.pointerId); } catch (_) { } } dragTo(e.clientY, e.timeStamp); });
  const gEnd = e => { if (!gp || e.pointerId != gp.id) return; const g = gp; gp = null; if (drag) dragEnd(e.timeStamp); else if (e.type == 'pointerup' && !g.btn && !wide() && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 7) setSheet(sheet == 'half' ? 'full' : 'half'); };
  grip.addEventListener('pointerup', gEnd); grip.addEventListener('pointercancel', gEnd);
  // Liste steht ganz oben und der Finger zieht nach unten: das Blatt kommt mit
  let pull = null;
  views.addEventListener('touchstart', e => { pull = null; if (wide() || kb || e.touches.length > 1 || e.target.closest('input,textarea,select,[data-noswipe]')) return; let n = e.target; while (n && n != views) { if (n.scrollTop > 0) return; n = n.parentElement; } pull = { x: e.touches[0].clientX, y: e.touches[0].clientY, on: 0 }; }, { passive: true });
  views.addEventListener('touchmove', e => { if (!pull) return; const q = e.touches[0], dx = q.clientX - pull.x, dy = q.clientY - pull.y; if (!pull.on) { if (Math.hypot(dx, dy) < 4) return; if (dy <= Math.abs(dx) || !e.cancelable) { pull = null; return; } pull.on = 1; dragOn(q.clientY, e.timeStamp); } if (e.cancelable) e.preventDefault(); dragTo(q.clientY, e.timeStamp); }, { passive: false });
  for (const n of ['touchend', 'touchcancel']) views.addEventListener(n, e => { if (pull?.on) dragEnd(e.timeStamp); pull = null; }, { passive: true });
  // Ein Tipp, der nur den Schwung der Liste anhält, darf nichts kaufen
  let lastScroll = 0, dead = false; views.addEventListener('scroll', () => { lastScroll = performance.now(); }, { capture: true, passive: true });
  views.addEventListener('pointerdown', e => { dead = e.pointerType != 'mouse' && performance.now() - lastScroll < 70; lastTouch = performance.now(); if (dead) e.stopPropagation(); }, true);
  views.addEventListener('click', e => { if (dead) { dead = false; e.stopPropagation(); e.preventDefault(); } }, true);
  let lastTouch = 0;
  // Bildschirmtastatur: Blatt und Dialog rutschen darüber, das Eingabefeld bleibt sichtbar
  const vv = window.visualViewport;
  function keyboard() {
    const f = document.activeElement, typing = f && f.matches('textarea,select,input:not([type=range]):not([type=checkbox])') && UI.contains(f), n = typing && vv ? Math.max(0, Math.round((UI.clientHeight || innerHeight) - vv.height * vv.scale)) : 0, k = n > 110 ? n : 0;
    if (k == kb) return; kb = k; root.style.setProperty('--kb', k + 'px'); cl(document.body, 'kb', k); setSheet(sheet); if (k) { scrollTo(0, 0); setTimeout(() => f.scrollIntoView({ block: 'center' }), 60); } else scrollTo(0, 0);
  }
  vv?.addEventListener('resize', keyboard); document.addEventListener('focusin', () => setTimeout(keyboard, 350)); document.addEventListener('focusout', () => setTimeout(keyboard, 80));

  // ================= Ansichten =================
  // Eintrag antippen zeigt weitere Knöpfe; so bleiben Listen kurz
  function foldable(e, more, start) { let on = !!start; cl(more, 'shut', !on); cl(e, 'exp', on); const set = v => { on = v; cl(more, 'shut', !on); cl(e, 'exp', on); }; e.click0 = () => set(true); e.classList.add('fo'); e.addEventListener('click', q => { if (q.target.closest('button') || e._clock) return; set(!on); sfx('klapp'); }); return set; }
  const VIEWS = {
    shop(el) {
      const sg = seg([[1, '×1'], [10, '×10'], [0, 'Max']], v => { amount = v; store.set('amt', v); });
      const list = h('div.list'), hint = h('p.small.mute', { style: 'padding:10px 4px' }), rows = E.CARDS.map((c, i) => cardRow(c, i)); const more = secret(); st(more, 'order', '99'); list.append(...rows.map(r => r.el), more); const pl = h('span.small.mute', { style: 'flex:1;text-align:center;font-weight:600;white-space:nowrap' }); el.append(h('div.tools', {}, sg, pl), list, hint);
      // € je zusätzlichem €/s; ersetzt der Kauf eine alte Karte, zählt nur der Unterschied
      const mbar = h('i'), mt = h('span'), mg = h('b'), all = h('div.allb', {}, h('p', {}, 'Bonus für alle Karten', mg), h('div.mile', {}, h('div.bar', {}, mbar), mt)); list.before(all);
      let lastN = -1; const worth = i => { if (!E.cardOpen(S, i) || E.room(S, D, i) < 1) return Infinity; let g = E.unit(S, D, i); if (D.used >= D.slots) { let w = Infinity; for (const [a] of E.swapPlan(S, D, i).out) w = E.unit(S, D, a); g -= w == Infinity ? 0 : w; } return g > 0 ? (E.netCost(S, D, i) + S.eur * .03 + Math.max(0, netNow) * 5) / g : Infinity; }; // Zuschlag: wer reich ist, soll keine Plätze mit Kleinkram füllen
      const can = i => S.eur + Math.max(0, netNow) * 20 >= E.netCost(S, D, i);
      function sortNow() { const a = rows.map((_, i) => i).filter(i => E.cardOpen(S, i)).map(i => [i, worth(i), can(i)]).sort((x, y) => y[2] - x[2] || (x[1] == y[1] ? y[0] - x[0] : x[1] - y[1])); a.forEach(([i], k) => rows[i].place(k)); lastN = a.length; } // nur beim Öffnen, damit beim Tippen nichts verrutscht
      function mark() { let b = -1, w = Infinity; rows.forEach((_, i) => { const x = worth(i); if (x < w && (free() || S.eur >= E.netCost(S, D, i, Math.max(1, Math.min(amount || 1, E.room(S, D, i)))))) { b = i; w = x; } }); rows.forEach((r, i) => r.best(i == b)); } // nur, was gerade bezahlbar ist, in der gewählten Menge
      return { show: sortNow, info: () => '', upd() { tx(pl, `${F(D.used)}/${F(D.slots)} Plätze`); cl(pl, 'bad', D.used >= D.slots); at(pl, 'aria-label', 'Belegte Plätze');
        if (rows.filter((_, i) => E.cardOpen(S, i)).length != lastN) sortNow();
        sg.set(amount); let nx = -1; const N = D.cardN, up = E.MILE.find(m => m[0] > N), lo = E.MILE.filter(m => m[0] <= N).pop()?.[0] || 0; show(all, N); tx(mg, `+${F(Math.round((D.cardG - 1) * 100))} %`); sx(mbar, up ? (N - lo) / (up[0] - lo) : 1); tx(mt, up ? `${F(N)}/${F(up[0])} gekauft für +${Math.round(up[1] * 100)} %` : `${F(N)} gekauft`);
        rows.forEach((r, i) => { const o = E.cardOpen(S, i), v = o || reveal(); if (!o && nx < 0 && E.passt(S, i)) nx = i; show(r.el, v); if (v) r.upd(o); }); show(more, nx >= 0 && !reveal()); if (nx >= 0) { const c = E.CARDS[nx]; more.say(!S.sites[c.loc].own ? E.siteOpen(S, c.loc) ? 'Eine stärkere Karte wartet nach dem nächsten Umzug' : 'Da kommt noch was, aber nicht heute' : c.build ? 'Dafür fehlt dir noch etwas Besonderes' : 'Noch streng geheim'); }
        mark(); tx(hint, D.used >= D.slots && E.CARDS.some((_, i) => E.cardOpen(S, i) && E.room(S, D, i) > 0) ? 'Alles voll. Kaufst du eine stärkere Karte, wird die schwächste automatisch verkauft und die neue eingebaut.' : E.SITES[D.top].nur ? `Hier laufen nur die stärksten Karten: ${nurKarten(D.top)}.` : ''); } };
    },
    ups(el) {
      const KN = { alle: 'Alle', karte: 'Karten', technik: 'Technik', strom: 'Strom', button: 'Button', boerse: 'Börse', offline: 'Offline', deko: 'Deko' }, KI = { karte: 'card', technik: 'gear', strom: 'bolt', button: 'pick', boerse: 'chart', offline: 'moon', deko: 'deco' }; let kind = 'alle', open = false;
      const fb = Object.keys(KN).map(k => { const b = h('button.btn', { on: () => { kind = k; el.scrollTop = 0; sfx('filter'); ui(true); }, style: 'flex:none;min-height:44px;padding:6px 13px' }, KN[k]); b.k = k; return b; }), fbar = fades(h('div.hscroll', {}, fb));
      const list = h('div.list'), empty = h('p.empty'), done = h('div'), fold = h('button.fold', { on: () => { open = !open; ui(true); } }, h('span'), h('span', { html: ic('chev') }));
      const allB = h('button.btn.gold.wide', { style: 'margin-bottom:10px' }); press(allB, () => { let n = 0; act(s => { for (const u of sorted) if (E.open(s, u) && (kind == 'alle' || kind == u.kind) && E.buyUp(s, u, free())) n++; }); if (!n) return false; sfx('alles'); buzz(30); worldSet(); note(`${n} Upgrades gekauft`, 'good'); });
      const sorted = [...E.UPS].sort((a, b) => a.cost - b.cost), rows = sorted.map(u => { const b = buyBtn(() => { if (!act(s => E.buyUp(s, u, free()))) return false; sfx(u.cost > 1e5 ? 'upgradeBig' : 'upgrade'); buzz(16); worldSet(); note(u.name, 'good', u.text); }, { label: u.name + ' kaufen' }), e = h('div.item.slim', { 'data-k': u.id }, h('span.pic', { html: ic(KI[u.kind]) }), h('div', {}, h('h3', {}, u.name), h('p.sub', {}, u.text)), b), best = wahl(e), dn = h('div.done', { html: ic('check') }, h('span', {}, u.name)); list.append(e); done.append(dn); return { u, e, b, dn, best }; });
      el.append(h('div.tools', {}, fbar), allB, list, empty, fold, done); fbar.style.minWidth = 0; fbar.parentNode.style.display = 'block';
      return { info: () => `${Object.keys(S.ups).length} gekauft`, upd() {
        let n = 0, m = 0, can = 0, sum = 0; const has = {}, t = tipp('ups', kind == 'alle' ? null : c => c.art == kind); fb.forEach(b => cl(b, 'gold', b.k == kind));
        for (const r of rows) { const f = kind == 'alle' || r.u.kind == kind, o = E.open(S, r.u), g = !!S.ups[r.u.id]; if (o) has[r.u.kind] = 1; show(r.e, f && o); show(r.dn, f && g && open); r.best(t?.k == r.u.id); if (f && o) { n++; const c = E.upCost(S, r.u); r.b.set(c, 'Kaufen'); if (free() || S.eur >= sum + c) { can++; sum += c; } } if (f && g) m++; }
        show(allB, can > 1); tx(allB, `Alle ${can} kaufen: ${eur(sum)}`); show(empty, !n); tx(empty, 'Gerade nichts Neues hier. Mehr gibt es mit neuen Standorten und mehr Karten.'); show(fold, m); tx(fold.firstChild, `Gekauft (${m})`); cl(fold, 'on', open);
        fb.forEach(b => show(b, b.k == 'alle' || has[b.k] || b.k == kind || rows.some(r => r.u.kind == b.k && S.ups[r.u.id]))); } };
    },
    loc(el) {
      const list = h('div.list'), rows = E.SITES.map((l, i) => {
        const sb = h('p.sub'), tag = h('p.sub'), zieh = () => { const alt = E.SITES[D.top].name, v = E.saleValue(S), weg = E.umzugVerkauf(S, i); if (!act((s, d) => E.rentSite(s, d, i, free()))) return false; moved(i, alt, v, weg); }, rent = buyBtn(() => { const w = E.umzugVerkauf(S, i); if (!w.n || !free() && S.eur < E.siteCost(S, D, i)) return zieh(); ask(`In den ${l.name} ziehen?`, `Hier laufen nur ${nurKarten(i)}. ${F(w.n)} schwächere Karten werden beim Umzug automatisch verkauft und bringen ${eur(w.e)}.`, 'Einziehen', zieh); }, { label: l.name + ' mieten' });
        const buyIt = () => { if (!act((s, d) => E.buySite(s, d, i, free()))) return false; sfx('standort'); buzz(40); if (E.inUse(S, i)) goSite(i); W('celebrate', 'own', i); note(l.name + ' gehört dir', 'big', `Keine Miete mehr und alles +${pct(E.B.own)}`); }, coolIt = () => { if (!act(s => E.buyCool(s, i, free()))) return false; sfx('kuehlung'); buzz(16); worldSet(); note(E.COOL[S.sites[i].cool - 1], 'good', 'Kühlung verbessert'); };
        const own = buyBtn(buyIt, { flat: 1, label: l.name + ' kaufen' }), cool = buyBtn(coolIt, { flat: 1, label: l.name + ' kühlen' }), setCool = b => { const c = S.sites[i].cool; if (c < E.COOL.length) b.set(E.coolCost(S, i), `Kühlung ${c}/${E.COOL.length}`); else b.set('Eiskalt', 'Kühlung voll', 1); };
        const go = h('button.btn.goto', { on: () => { if (!wide()) setSheet('half'); onSite(i); }, 'aria-label': 'Zu ' + l.name, html: ic('pin') });
        for (const b of [cool, own]) b.style.flex = '1 1 130px'; const more = h('div.more', {}, cool, own), e = h('div.item', { 'data-k': 'loc' + i }, pic(`img/loc-${i}.webp`, 'house'), h('div', {}, h('h3', {}, l.name), sb, tag), h('div.act', {}, rent, go), more), best = wahl(e); foldable(e, more);
        return { e, best(t) { const m = t?.k == i; best(m, m && { kuehl: 'Kühlung', kauf: 'Kaufen' }[t.art]); cl(cool, 'tipp', m && t.art == 'kuehl'); cl(own, 'tipp', m && t.art == 'kauf'); }, upd(o, op, k) {
          cl(e, 'lock', !o && !op); cl(e, 'fo', o); e._clock = !o; show(rent, !o && op); if (!op) cl(e, 'lp', false); const da = o && E.inUse(S, i); show(go, o); show(more, da); st(e, 'order', String(o ? 50 - i : op ? 0 : 60 + i)); tx(sb, `Alles ×${nf(l.mult)}, ${l.slots} Plätze${l.nur ? `, nur ${nurKarten(i)}` : ''}`);
          tx(tag, o && !da ? 'Sandbox: Pin antippen und hineingehen' : o == 2 ? `Gehört dir, bringt beim Umzug ${eur(E.saleValue(S))}. Kühlung ${S.sites[i].cool}/${E.COOL.length}` : o ? `Miete ${eur((l.rent || l.cost * E.B.rent) * k)}/s, Kühlung ${S.sites[i].cool}/${E.COOL.length}` : op ? `${E.SITES[D.top].name} wird ${E.saleValue(S) > 0 ? `verkauft (+${eur(E.saleValue(S))})` : 'gekündigt'}, ${E.umzugVerkauf(S, i).n ? 'schwächere Karten werden verkauft' : 'alle Karten ziehen mit um'}` : `Erst ${E.SITES[i - 1].name} mieten`); if (op) rent.set(E.siteCost(S, D, i), 'Einziehen');
          if (o && !da) { cl(go, 'gold', false); cl(e, 'due', false); } else if (o) { setCool(cool); show(own, o == 1); if (o == 1) own.set(E.siteBuyCost(S, D, i), 'Kaufen'); cl(go, 'gold', viewMode == 'site' && curSite == i); cl(e, 'due', S.sites[i].cool < E.COOL.length && D.eff < 1 && S.eur >= E.coolCost(S, i) || o == 1 && S.eur >= E.siteBuyCost(S, D, i)); } } };
      }); list.append(...rows.map(r => r.e)); const heat = h('p.small.lead'); const more = secret('Zieh um, dann zeigt sich die nächste Adresse'); st(more, 'order', '55'); list.append(more); el.append(...(pc() ? [] : [goalEl]), heat, list); // am PC steht das Ziel oben links

      return { info: () => '', upd() { let nx = 0; const k = rentK(), t = tipp('loc'); tx(heat, D.eff < .995 ? `Zu heiß, Karten laufen nur mit ${pct(D.eff)}. Tippe einen Standort an und kühle ihn.` : `Kühlung reicht: ${E.watt(D.watt)} von ${E.watt(D.coolCap)}.`); cl(heat, 'bad', D.eff < .995); cl(heat, 'mute', D.eff >= .995); rows.forEach((r, i) => { const o = S.sites[i].own, op = E.siteOpen(S, i), v = o && E.inUse(S, i) || op || reveal(); if (!v) nx++; show(r.e, v); if (v) r.upd(o, op, k); r.best(t); }); show(more, nx); } };
    },
    plant(el) {
      const list = h('div.list'), head = h('p.small.mute', { style: 'padding:0 4px 8px' }), rows = E.PLANTS.map((p, i) => {
        const sb = h('p.sub'), lv = h('p.sub'), bar = h('i'), barW = h('div.mile', {}, h('div.bar', {}, bar)), sv = h('p.sub', { style: 'color:var(--good)' }), go = h('button.btn', { on: () => goPlant(i) }, 'Hingehen'), b = buyBtn(() => { if (!act(s => E.buyPlant(s, i, free()))) return false; sfx('kraftwerk'); buzz(35); worldSet(); goPlant(i); W('celebrate', 'plant', i); note(S.plants[i] == 1 ? p.name + ' gebaut' : `${p.name}: Stufe ${S.plants[i]}`, 'big', p.text); }, { label: p.name + ' bauen' });
        const e = h('div.item', { 'data-k': 'plant' + i }, pic(`img/plant-${i}.webp`, p.id), h('div', {}, h('h3', {}, p.name), sb, lv, sv, barW), h('div.act', {}, b, go)), best = wahl(e); list.append(e);
        return t => { best(t?.k === i); const o = E.plantOpen(S, i), l = S.plants[i], v = o || l || reveal(); show(e, v); if (!v) return; cl(e, 'lock', !o && !l); const mx = pMax(i), w = p.watt * (D.plantW?.[i] || 1); tx(sb, p.inf ? 'Unendlich Energie, nie wieder Stromkosten' : `${E.watt(w)} je Stufe`); { const e = l < mx && o ? E.plantSave(S, D, i) : 0, t = e > 0 ? E.plantCost(S, i) / e : 0; show(sv, e > 0); if (e > 0) tx(sv, `Spart ${eur(e)}/s` + (t < 86400 ? `, bezahlt nach ${dur(t)}` : '')); } tx(lv, !o && !l ? plantCond(i) : p.inf ? (l ? 'Läuft mitten im Alpenbunker' : p.text) : l ? `Stufe ${l}/${mx}, liefert ${E.watt(w * l)}` : p.text); show(b, (o || l) && !(p.inf && l)); show(go, p.inf && l); sx(bar, l / mx); show(barW, l && !p.inf); if (l >= mx) b.set('Fertig', 'Maximum', 1); else b.set(E.plantCost(S, i), l ? 'Ausbauen' : 'Bauen'); };
      }); const more = secret('Größere Anlagen kommen mit neuen Standorten'); list.append(more); el.append(head, list); return { info: () => '', upd() { show(more, !reveal() && E.PLANTS.some((_, i) => !E.plantOpen(S, i) && !S.plants[i])); tx(head, D.gen > 1e14 ? `Du brauchst ${E.watt(D.watt)} und hast unendlich Energie. Strom kostet dich nichts mehr.` : `Du brauchst ${E.watt(D.watt)}, eigener Strom deckt ${pct(D.autark)}. Den Rest kaufst du für ${eur(D.stromCost)}/s.`); const t = tipp('plant'); rows.forEach(f => f(t)); } };
    },
    plot(el) {
      const list = h('div.list'), head = h('p.small.mute', { style: 'padding:0 4px 8px' }), rows = Array.from({ length: E.PLOTS }, (_, i) => {
        const p = h('span.pic'), t = h('h3'), sb = h('p.sub'), lv = h('p.sub'), nb = h('button.btn.gold', { on: () => pickBuild(i) }, 'Bauen'), b = buyBtn(() => { const q = S.plots[i]; if (!q || !act(s => E.upgradeBuild(s, i, free()))) return false; built(i); }, { label: 'Ausbauen' });
        const raze = h('button.btn.ghost', { on: () => { const q = S.plots[i], B = q && E.BUILDS[q.b]; if (B) ask(B.name + ' abreißen?', `Der Bauplatz wird frei, das Geld für Stufe ${q.l} bekommst du nicht zurück.${B.id == 'halle' ? ' Karten ohne Platz gehen verloren.' : ''}`, 'Abreißen', () => { act(s => E.razeBuild(s, i)); sfx('abriss'); worldSet(); }, 'bad'); } }, 'Abreißen'), go = h('button.btn', { on: () => { viewMode = 'map'; if (!wide()) setSheet('half'); W('focusPlot', i); ui(true); } }, 'Ansehen'), more = h('div.more', {}, go, raze);
        const e = h('div.item', { 'data-k': 'plot' + i }, p, h('div', {}, t, sb, lv), h('div.act', {}, nb, b), more), best = wahl(e); list.append(e); foldable(e, more);
        return w => { const m = w?.k === i; best(m, m && w.art == 'neu' && E.BUILDS[w.b].name); const q = S.plots[i], B = q && E.BUILDS[q.b]; e._clock = !B; cl(e, 'fo', B); ht(p, ic(B ? B.id : 'crane')); tx(t, B ? B.name : `Bauplatz ${i + 1}`); tx(sb, B ? B.eff : 'Frei für dein eigenes Gebäude'); tx(lv, B ? `Stufe ${q.l}/${E.BUILD_MAX}` : ''); show(nb, !B); if (!B) cl(e, 'lp', false); show(b, B); show(more, B); if (B) { if (q.l >= E.BUILD_MAX) b.set('Fertig', 'Maximum', 1); else b.set(E.buildCost(S, q.b, i), 'Ausbauen'); } };
      }); el.append(head, list);
      return { info: () => `${S.plots.filter(Boolean).length}/${E.PLOTS}`, upd() { const o = E.buildOpen(S); tx(head, o ? 'Acht freie Flächen auf der Karte. Jedes weitere Gebäude wird teurer.' : `Hier baust du später eigene Gebäude. Bis dahin: weiter umziehen.`); show(list, o); if (o) { const w = tipp('plot'); rows.forEach(f => f(w)); } } };
    },
    team(el) {
      const buy = sw('Auto-Einkauf', '', () => { if (S.staff[7]) S.autoBuy = !S.autoBuy; }), trd = sw('Blitzhandel', '', () => { if (D.bot) S.autoTrade = !S.autoTrade; }), kim = E.STAFF.findIndex(p => p.id == 'ki'), kia = sw('KI-Aufträge', '', () => { if (S.staff[kim]) S.x.ki.auto = +!S.x.ki.auto; }), list = h('div.list');
      const rows = E.STAFF.map((p, i) => { const sb = h('p.sub'), lv = h('p.sub'), b = buyBtn(() => { if (!act(s => E.hire(s, i, free()))) return false; sfx(S.staff[i] == 1 ? 'hire' : 'schulung'); buzz(20); worldSet(); if (S.staff[i] == 1) note(p.name + ' ist im Team', 'big', p.text); }, { hold: 1, label: p.name });
        const tr = buyBtn(() => { if (!act(s => E.trainStaff(s, i, free()))) return false; sfx('schulung'); buzz(30); note(p.name + ' geschult', 'good', 'Wirkt jetzt deutlich stärker'); }, { flat: 1, label: p.name + ' schulen' }), tn = h('p.sub', { style: 'flex:1' }), more = h('div.more', {}, tn, tr);
        const e = h('div.item', { 'data-k': 'staff' + i }, pic(`img/staff-${p.img}.webp`, 'team'), h('div', {}, h('h3', {}, p.name), sb, lv), b, more), best = wahl(e);
        return { e, best(t) { const m = t?.k === i; best(m, m && t.art == 'schule' && 'Schulung'); cl(tr, 'tipp', m && t.art == 'schule'); }, upd() { const o = E.staffOpen(S, i), l = S.staff[i], t = S.train[i]; cl(e, 'lock', !o && !l); tx(sb, o || l ? p.eff : atSite(p.loc)); tx(lv, l ? `Stufe ${l}/${E.STAFF_MAX}, geschult ${t}/${E.TRAIN_MAX}, gesamt +${nf(+(p.add * D.staffPow[i] * 100).toFixed(1))} %${i ? i == Bot.T && D.botE ? `, Blitzhandel ${eur(D.botE)}/s` : '' : `, ${nf(E.internRate(l, t))} Klicks/s`}` : o ? p.text : ''); show(b, o); if (l >= E.STAFF_MAX) b.set('Meister', 'Volle Stufe', 1); else b.set(E.staffCost(S, i), l ? 'Befördern' : 'Einstellen');
          const to = l && E.trainOpen(S, i); show(more, to); if (to) { tx(tn, 'Bereit für die Schulung'); tr.set(E.trainCost(S, i), 'Schulen: +50 %'); } } }; }); list.append(...E.STAFF.map((p, i) => i).sort((a, b) => E.STAFF[a].loc - E.STAFF[b].loc || a - b).map(i => rows[i].e)); // in der Reihenfolge, in der sie dazukommen
      const autos = h('div.card', { style: 'padding:6px 14px;margin-top:10px' }, h('h3', { style: 'padding:8px 0 2px' }, 'Läuft von allein'), buy, trd, kia), more = secret('Neue Leute melden sich nach dem Umzug'); list.append(more); el.append(list, h('p.small.mute', { style: 'padding:8px 4px 0' }, 'Die Werte gelten je Stufe, jede Schulung bringt 50 % dazu. „gesamt“ ist der Ertrag, den jemand jetzt bringt.'), autos);
      return { info: () => `${S.staff.filter(Boolean).length} im Team`, upd() { const all = reveal(); show(buy, all || S.staff[7]); show(trd, all || D.bot); show(kia, all || S.staff[kim]); show(autos, all || S.staff[7] || D.bot || S.staff[kim]);
        buy.set(S.autoBuy && S.staff[7], !S.staff[7], S.staff[7] ? 'Die Managerin kauft Karten, wenn Platz ist' : `Dafür brauchst du die ${E.STAFF[7].name}`); kia.set(S.staff[kim] && S.x.ki.auto, !S.staff[kim], S.staff[kim] ? 'Der KI-Makler verhandelt, startet und hält die Fristen ein' : `Dafür brauchst du den ${E.STAFF[kim].name}`); trd.set(S.autoTrade && D.bot, !D.bot, D.bot ? 'Der Bot verdient nebenbei, deine Coins rührt er nicht an' : `Dafür brauchst du die ${E.STAFF[4].name} oder den Trading-Bot`); let nx = 0; const t = tipp('team'); rows.forEach((r, i) => { const v = E.staffOpen(S, i) || S.staff[i] || all; if (!v) nx++; show(r.e, v); if (v) r.upd(); r.best(t); }); show(more, nx); } };
    },
    handel(el) { const box = h('div', { style: '--panel:#392a40;--ex-pad:0px' }); el.append(box); return { on: false, info: () => '', hide() { if (V.handel.on) { X('unmount'); V.handel.on = false; } }, show() { if (!V.handel.on) { V.handel.on = true; box.replaceChildren(); if (!mod.Exchange()) box.append(h('p.empty', {}, 'Die Börse öffnet gleich.')); else X('mount', box, { ...api, toast: (t, k, sub) => note(t, k, sub, 0, true) }); } }, upd() { X('update'); } }; },
    coin(el) {
      const sg = seg([[true, 'Auto-Verkauf'], [false, 'Halten']], v => { S.auto = v; }, 1), ex = h('p.small.mute', { style: 'padding:8px 4px 12px' }), list = h('div.list'), rows = E.COINS.map((c, i) => {
        const sb = h('p.sub'), sc = h('p.sub'), sv = h('p.sub', {}, 'Stablecoin, schwankt nie'), b = h('button.btn'); press(b, () => { if (S.coin == i) return; if (!act(s => E.setCoin(s, i))) return false; sfx('schuerfen'); worldSet(); note(`Du schürfst jetzt ${c.name}`, 'good'); });
        const e = h('div.item', { style: 'grid-template-columns:48px minmax(0,1fr) auto' }, h('i.sym.big', { style: `background:${c.color};font-style:normal` }, c.sym), h('div', {}, h('h3', {}, c.name), sb, sc, sv), b); c.fix ? list.prepend(e) : list.append(e);
        return best => { const o = E.coinOpen(S, i), m = S.market[i]; show(e, o || reveal()); if (!o && !reveal()) return; const q = m.p / (m.a || 1), u = q >= 1; st(e, 'opacity', o ? '1' : '.6'); tx(sb, c.fix ? `${eur(1)}, Kurs steht immer fest` : o ? `${E.kurs(E.price(S, i))}  ${u ? '▲' : '▼'} ${nf(Math.round(Math.abs(q - 1) * 1000) / 10)} %` : atSite(c.loc)); cl(sb, 'good', !c.fix && o && u); cl(sb, 'bad', !c.fix && o && !u); show(sv, o); if (!c.fix && o) tx(sv, E.volName(i)); tx(sc, c.fix ? `Ertrag ×${nf(E.mineRate(S, i))}${best ? ', gerade am besten' : ''}` : `Ertrag ×${nf(c.yield)}${o ? `, mit Kurs ×${nf(E.mineRate(S, i))}` : ''}${best ? ', gerade am besten' : ''}`); cl(sc, 'goldt', best); show(b, o); cl(b, 'gold', S.coin == i); tx(b, S.coin == i ? 'Aktiv' : 'Schürfen'); };
      }); const more = secret('Mit jedem Umzug wird die Auswahl größer'); list.append(more); el.append(sg, ex, list); return { info: () => E.holds(S) ? 'Du hältst' : '', upd() { sg.set(S.auto); tx(ex, S.auto ? 'Jeder geschürfte Coin wird sofort zu Geld. Bequem und sicher.' : 'Geschürfte Coins landen im Wallet. Verkaufe sie im Handel, wenn der Kurs hoch steht. Miete und Strom laufen weiter.'); let b = -1, x = 0; E.COINS.forEach((c, i) => { const v = E.mineRate(S, i); if (E.minable(S, i) && v > x) { x = v; b = i; } }); rows.forEach((f, i) => f(i == b)); show(more, !reveal() && E.COINS.some((c, i) => !E.coinOpen(S, i))); } };
    },
    boni(el) {
      const g = h('p.huge.num', { style: 'font-size:38px;color:var(--epic);text-align:center' }), gt = h('p.small.mute', { style: 'text-align:center' }), nb = h('i', { style: 'background:var(--epic)' }), nt = h('p.small.mute', { style: 'margin:6px 0 12px;text-align:center' }), fk = h('button.btn.wide.hot'); press(fk, () => genG() ? askFork() : false);
      const df = h('b.num', { style: 'font-size:18px' }), db = h('i', { style: 'background:var(--bad)' }), dt = h('p.small.mute', { style: 'margin-top:8px' }), list = h('div.list'), have = h('h3', { style: 'padding:12px 4px 8px' }), pmore = secret('Dauerhafte Boni zeigen sich nach dem ersten Verkauf'), perks = h('div', { style: 'margin-top:8px' }, have, list, pmore); el.style.cssText = 'display:flex;flex-direction:column';
      const rows = E.PERKS.map(p => { const f = h('p.sub'), b = h('button.btn.buy'), x = h('b'), s = h('small'); b.append(x, s); press(b, () => { if (!act(q => E.buyPerk(q, p, free()))) return false; sfx('genesis'); buzz(25); note(p.name, 'b2', p.info(S.perks[p.id])); }, 1); const e = h('div.item', { style: 'grid-template-columns:minmax(0,1fr) auto', 'data-k': p.id }, h('div', {}, h('h3', {}, p.name), h('p.sub', {}, p.text), f), b), best = wahl(e); list.append(e);
        return t => { best(t?.k == p.id); const l = S.perks[p.id] || 0, m = l >= p.max, c = E.perkCost(S, p); tx(f, `${p.info(l)} (${l}/${p.max})`); cl(f, 'goldt', l); tx(x, m ? 'Voll' : F(c)); tx(s, m ? 'Maximum' : 'Genesis'); cl(b, 'can', !m && (S.gen >= c || free())); cl(b, 'no', m); }; });
      el.append(h('div.card', {}, h('h3', {}, 'Imperium verkaufen'), h('p.small.mute', { style: 'margin:4px 0 8px' }, `Du fängst neu an und bekommst Genesis-Coins. Jeder bringt für immer +${pct(E.B.genBonus)} Ertrag, dazu kaufst du damit dauerhafte Boni. Wenige große Neustarts bringen dich ans Ziel, darum muss sich jeder richtig lohnen.`), g, gt, h('div.bar', { style: 'margin-top:10px' }, nb), nt, fk,
        h('div.small', { style: 'margin-top:12px;line-height:1.5' }, h('p', {}, h('b.good', {}, 'Bleibt: '), 'Genesis-Coins, Boni, Erfolge, Kurse, Statistik'), h('p', {}, h('b.bad', {}, 'Weg: '), 'Geld, Coins im Wallet, Karten, Standorte, Kraftwerke, Gebäude, Upgrades, Team'))),
        h('div.card', { style: 'margin-top:8px' }, h('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:8px' }, h('h3', {}, 'Netzwerk-Schwierigkeit'), df), h('div.bar', {}, db), dt), perks);
      let nextAt = 0, forG = -1; return { info: () => S.genAll ? `Ertrag +${Math.round(S.genAll * E.B.genBonus * 100)} %` : '', upd() {
        const n = genG(), open = E.hoechst(S) >= E.FORK_LOC; const ok = E.forkOk(S), ab = E.forkRun(S); if (n != forG && open) { forG = n; let hi = Math.max(1, S.run), k = 0; while (genG({ ...S, run: hi }) <= n && k++ < 400) hi *= 2; let lo = 0; for (k = 0; k < 50; k++) { const m = (lo + hi) / 2; if (genG({ ...S, run: m }) > n) hi = m; else lo = m; } nextAt = hi; }
        tx(g, '+' + F(n)); tx(gt, n ? ok ? 'Genesis-Coins bei Verkauf' : 'Genesis-Coins bisher' : open ? 'Verdiene noch etwas mehr' : known(E.FORK_LOC) ? `Möglich ab Standort ${E.SITES[E.FORK_LOC].name}` : 'Dafür ist dein Imperium noch zu klein'); sx(nb, open ? S.run / (ok ? nextAt : ab) : owned().length / (E.FORK_LOC + 1)); tx(nt, open && !ok ? `Neustart möglich ab ${eur(ab)} Verdienst in diesem Durchlauf, du bist bei ${eur(S.run)}` : open ? `Nächster Coin bei ${eur(nextAt)} Verdienst` : `${owned().length} von ${E.FORK_LOC + 1} Standorten`); cl(fk, 'off', !ok); tx(fk, ok ? 'Verkaufen und neu starten' : 'Noch nicht möglich');
        tx(df, '÷' + nf(D.diff)); cl(df, 'bad', D.diff > 1.5); sx(db, Math.log10(D.diff) / 3); tx(dt, S.run < D.diffAt ? `Bremst spürbar ab ${eur(D.diffAt)} Verdienst in diesem Durchlauf, du bist bei ${eur(S.run)}. Genesis-Coins und die Schwierigkeits-Bremse verschieben diese Grenze.` : `Dein Ertrag wird gerade durch ${nf(D.diff)} geteilt. Je mehr du verdienst, desto stärker. Irgendwann hilft nur ein Neustart mit mehr Genesis-Coins.`);
        { const v = S.genAll > 0 || reveal(); show(list, v); show(pmore, !v); show(have, v); } tx(have, `Dauerhafte Boni: ${F(S.gen)} Genesis frei`); st(perks, 'order', S.gen > 0 ? '-1' : '0'); st(perks, 'margin-bottom', S.gen > 0 ? '12px' : '0'); const t = tipp('perks'); rows.forEach(f => f(t)); } };
    },
    ach(el) { const list = h('div.list'), rows = E.ACH.map(a => { const e = h('div.ach', { html: ic('cup') }, h('div', {}, h('b', {}, a.name), a.text)); list.append(e); return [a, e]; }), more = secret(), hd = h('p.small.mute', { style: 'padding:0 4px 8px' }); list.append(more); el.append(hd, list); return { info: () => '', upd() { const n = E.ACH.length - D.achN; more.say(n == 1 ? 'Einer ist noch geheim' : `Noch ${n} geheime Erfolge. Einfach weiterspielen.`); show(more, n && !reveal()); tx(hd, `Jeder Erfolg bringt für immer +2 % Ertrag. Zusammen gerade +${D.achN * 2} %.`); for (const [a, e] of rows) { cl(e, 'on', S.ach[a.id]); show(e, S.ach[a.id] || reveal()); } } }; },
    stat(el) {
      const R = [['Insgesamt verdient', () => eur(S.life)], ['In diesem Durchlauf', () => eur(S.run)], ['Spielzeit', () => dur(S.play)], ['Klicks', () => F(S.taps)], ['Karten gekauft', () => F(S.buys)], ['Alte Karten ersetzt', () => F(S.swaps)], ['Blöcke gefunden', () => F(S.blocks)], ['Davon legendär', () => F(S.legs)], ['Goldene Coins', () => F(S.golds)], ['Fieber', () => F(S.fevers)], ['Störungen behoben', () => F(S.fixes)], ['Gewinn an der Börse', () => eur(S.tradeSum)], ['Neustarts', () => F(S.forks)], ['Genesis insgesamt', () => F(S.genAll)], ['Offline-Ertrag', () => pct(D.off)], ['Rechnet offline weiter', () => dur(D.offH * 3600)], ['Kritische Klicks', () => pct(D.crit)]].map(([k, f]) => { const e = kv(k); e.f = f; return e; });
      el.append(h('div.card', {}, R)); return { info: () => '', upd() { R.forEach(e => { const v = e.f(); e.set(v); show(e, reveal() || !/^0( |$)/.test(v)); }); } }; // was noch bei null steht, wird nicht verraten
    },
    set(el) {
      const S1 = () => mod.Sfx(), snd = sw('Ton', 'Klicks, Käufe, Blöcke', () => { const s = S1(); if (s) s.enabled = !s.enabled; }), mus = sw('Musik', 'Ruhige Stücke im Wechsel', () => { const s = S1(); if (s) s.music = !s.music; }), gs = h('small'), gb = h('button.sw.nav', { on: () => openTab('mehr', 'gfx') }, h('span', {}, h('b', {}, 'Grafik'), gs), h('span.go', { html: ic('chev') })), dev = sw('Entwicklermodus', 'Zeigt die Sandbox zum Ausprobieren', () => { devOn = !devOn; store.set('dev', devOn); sight(); openTab('mehr', 'set'); }), sv = h('p.small.mute');
      // Musik selbst wählen: vor, zurück, Liste zum Antippen
      const lName = n => n.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' '), lT = h('b'), lU = h('small'), lKnopf = (d, t) => h('button.mk', { 'aria-label': t, html: ic(d < 0 ? 'back' : 'chev'), on: () => { S1()?.skip(d); ui(true); } }),
        lW = h('button.mt', { 'aria-expanded': 'false', on: () => { const auf = lL.hidden; lL.hidden = !auf; at(lW, 'aria-expanded', String(auf)); sfx('klapp'); ui(true); } }, lT, lU), lL = h('div.ml'), lR = (S1()?.stuecke.l || []).map(n => { const b = h('button', { on: () => { S1().stueck(n); ui(true); } }, lName(n)); lL.append(b); return [n, b]; }), lied = h('div.mus', {}, h('div.mr', {}, lKnopf(-1, 'Voriges Stück'), lW, lKnopf(1, 'Nächstes Stück')), lL); lL.hidden = true;
      const liedUpd = s => { show(lied, !!s && lR.length > 0); if (!s) return; const q = s.stuecke, an = s.music && q.n; tx(lT, an ? lName(q.n) : s.music ? 'Kurze Pause' : 'Musik ist aus'); tx(lU, q.laedt && s.music ? 'Wird geladen' : lL.hidden ? 'Stück auswählen' : 'Liste schließen'); for (const [n, b] of lR) { cl(b, 'on', an && n == q.n); at(b, 'aria-pressed', String(!!(an && n == q.n))); } };
      // Lautstärke: nur mit Maus zu sehen (.vol in pc.css), am Handy regeln das die Tasten am Gerät
      const volume = (k, name, sample) => { const o = h('output'), i = h('input', { type: 'range', min: 0, max: 100, step: 1, 'aria-label': name }), e = h('label.vol', {}, h('span', {}, name), i, o);
        i.addEventListener('input', () => { const s = S1(); if (!s) return; s.volume(k, i.value / 100); if (+i.value) { if (k == 'fx' && !s.enabled) s.enabled = true; if (k == 'music' && !s.music) s.music = true; } ui(true); }); if (sample) i.addEventListener('change', () => sfx('coin'));
        e.upd = on => { const v = Math.round((S1()?.volume(k) ?? 1) * 100); if (+i.value != v) i.value = v; st(i, '--v', v + '%'); tx(o, v + ' %'); cl(e, 'aus', !on); }; return e; }, vAll = volume('all', 'Gesamtlautstärke', 1), vFx = volume('fx', 'Lautstärke Ton', 1), vMus = volume('music', 'Lautstärke Musik');
      // Vollbild: vom Home-Bildschirm aus ist es schon da, sonst per Knopf, wo der Browser es kann; am iPhone bleibt nur der Hinweis
      const inApp = !pc() && !fsNow() && (navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches); let top1 = false; try { top1 = self === top; } catch (e) { }
      const fsb = h('button.btn.wide', { on: () => fullscreen() }, 'Vollbild'), fsS = sw('Beim Start fragen', 'Zeigt vor dem Spiel den Knopf für das Vollbild', () => { store.set('pcstart', store.get('pcstart', '') == 'fenster' ? 'voll' : 'fenster'); });
      const fsCard = fsCan && !inApp ? h('div.card', {}, h('h3', {}, 'Anzeige'), h('div', { style: 'height:8px' }), fsb, pc() ? fsS : null) : top1 && !inApp && /iPhone|iPad|iPod/.test(navigator.userAgent) ? h('div.card', {}, h('h3', {}, 'Vollbild'), h('p.small.mute', { style: 'margin:4px 0 0' }, 'In Safari auf Teilen tippen, dann „Zum Home-Bildschirm“ wählen und das Spiel über das Symbol starten.')) : null;
      const ex = h('button.btn', { on: exportDlg }, 'Sichern'), im = h('button.btn', { on: importDlg }, 'Laden'), rs = h('button.btn.ghost.bad.wide', { style: 'background:none;color:var(--bad)', on: () => ask('Alles zurücksetzen?', 'Dein ganzer Fortschritt geht verloren, auch Genesis-Coins und Erfolge. Sichere vorher deinen Spielstand, wenn du unsicher bist.', 'Zurücksetzen', () => { const old = S; SV('reset'); if (S === old) setState(E.fresh()); SV('now'); note('Neues Spiel gestartet'); }, 'bad') }, 'Fortschritt zurücksetzen');
      el.append(h('div.list', {}, h('div.card', { style: 'padding:6px 14px' }, vAll, snd, vFx, mus, vMus, lied), h('div.card.hd', { style: 'padding:6px 14px' }, gb), h('div.card', {}, h('h3', {}, 'Spielstand'), h('p.small.mute', { style: 'margin:4px 0 10px' }, 'Wird von selbst gespeichert. Als Text kannst du ihn auf ein anderes Gerät mitnehmen.'), h('div.grid2', {}, ex, im), sv, h('div', { style: 'height:10px' }), rs), fsCard, h('div.card', { style: 'padding:6px 14px' }, dev), h('p.copy', {}, VERSION)));
      return { info: () => '', upd() { const s = S1(); snd.set(s?.enabled, !s); mus.set(s?.music, !s); vAll.upd(s?.enabled || s?.music); vFx.upd(s?.enabled); vMus.upd(s?.music); liedUpd(s); tx(gs, `${ULTRA ? 'Ultra' : { auto: 'Automatisch', niedrig: 'Niedrig', mittel: 'Mittel', hoch: 'Hoch', eigene: 'Eigene Einstellungen' }[gfx.preset]}. Schärfe, Schatten, Bildrate, Akku`); dev.set(devOn); tx(sv, saveText); tx(fsb, fsNow() ? 'Vollbild beenden' : 'Vollbild'); fsS.set(store.get('pcstart', '') != 'fenster'); } };
    },
    gfx(el) { // Unterseite von Einstellungen, das Blatt bleibt halb offen: jede Änderung ist sofort in der Welt zu sehen
      const pre = seg([['auto', 'Automatisch'], ['niedrig', 'Niedrig'], ['mittel', 'Mittel'], ['hoch', 'Hoch'], ...(ULTRA || pc() ? [['ultra', 'Ultra']] : [])], v => { if (v == 'ultra') return setUltra(ULTRA || 'echt'); if (!ULTRA) return setGfx({ preset: v }); store.set('gfx', { ...(store.get('gfx', null) || {}), ...GFX[v], preset: v, tv: 1 }); setUltra(''); }, 1), pt = h('p.small.mute', { style: 'margin-top:8px' });
      const stadt = seg([['echt', 'Realistisch'], ['comic', 'Comic']], setUltra, 1), stadtE = h('div.gl', { style: 'margin-top:12px' }, h('b', {}, 'Stadt'), h('small', {}, 'Die Räume sind in Ultra immer realistisch. Beim Wechsel lädt das Spiel kurz neu'), stadt); stadt.setAttribute('aria-label', 'Stadt');
      const line = (k, name, hint, opts) => { const s = seg(opts, v => setGfx({ [k]: v }), 1), e = h('div.gl', {}, h('b', {}, name), h('small', {}, hint), s); s.setAttribute('aria-label', name); e.k = k; e.set = s.set; return e; }, tog = (k, name, hint) => { const e = sw(name, hint, () => setGfx({ [k]: !gfxNow()[k] })); e.k = k; return e; };
      const tex = line('textures', 'Texturen', 'Aussehen von Landschaft, Autos, Häusern und Räumen', [['klassisch', 'Schlicht'], ['einfach', 'Einfach'], ['leonardo', 'Fein']]);
      const L = [pc() ? line('fps', 'Framecap', 'So viele Bilder pro Sekunde zeichnet das Spiel höchstens. Mehr läuft weicher, fordert aber die Grafikkarte', [[30, '30'], [60, '60'], [120, '120'], [999, 'Wie der Monitor']]) : line('fps', 'Bildrate', '30 spart am meisten Akku, 60 läuft flüssiger', [[30, '30 Bilder/s'], [60, '60 Bilder/s']]), line('res', 'Bildschärfe', pc() ? 'Weniger Schärfe läuft auf schwächeren Grafikkarten flüssiger' : 'Weniger Schärfe hält das Handy kühl und spart viel Akku', [[.75, 'Weich'], [1, 'Normal'], [1.5, 'Scharf'], [2, 'Maximal']]), line('shadows', 'Schatten', 'Ohne Schatten spart spürbar Akku', [['aus', 'Aus'], ['einfach', 'Einfach'], ['schoen', 'Schön']]), line('plants', 'Bäume und Pflanzen', 'Weniger hilft älteren Handys auf der Karte', [['wenig', 'Wenig'], ['mittel', 'Mittel'], ['viel', 'Viel']]), tex];
      const B = [...(pc() ? [tog('spar', 'Im Leerlauf sparen', 'Ohne Eingabe 30 Bilder pro Sekunde, bei jeder Bewegung sofort wieder volle Bildrate')] : []), tog('crowd', 'Passanten und Verkehr', 'Leben auf den Straßen. Aus spart Akku'), tog('weather', 'Wettereffekte', 'Regen, Schnee und Nebel. Nur die Optik, das Wetter wirkt trotzdem'), tog('sway', 'Wind in den Bäumen', 'Bäume und Gräser wiegen sich. Aus läuft flüssiger'), tog('particles', 'Funken und Teilchen', 'Kleine Effekte beim Tippen und Feiern')], fs = sw('Bildrate anzeigen', 'Kleine Anzeige oben im Bild', () => { setGfx({ showFps: !gfx.showFps }); watchFps(); });
      const rs = h('button.btn.wide', { on: () => { setGfx({ preset: ULTRA ? 'hoch' : 'auto', showFps: false }); watchFps(); sfx('zurueck'); note('Grafik zurückgesetzt', 'good'); } }, 'Grafik zurücksetzen');
      el.append(h('div.gh', {}, h('button.round', { 'aria-label': 'Zurück zu den Einstellungen', html: ic('back'), on: () => openTab('mehr', 'set') }), h('h3', {}, 'Grafik')), h('div.list', {}, h('div.card', {}, pre, pt, ULTRA ? stadtE : null), h('div.card.gls', {}, L), h('div.card', { style: 'padding:6px 14px' }, B, fs), rs, h('p.small.mute', { style: 'padding:0 4px' }, 'Gilt nur für dieses Gerät und bleibt auch bei einem neuen Spiel erhalten.')));
      return { info: () => '', show() { if (!wide() && sheet == 'full') setSheet('half'); }, upd() { const g = gfxNow(); pre.set(ULTRA ? 'ultra' : gfx.preset); stadt.set(ULTRA); tx(pt, ULTRA ? 'Nur für den PC: echte Oberflächen, weiches Licht und Spiegelungen. Braucht eine kräftige Grafikkarte. Ruckelt es, hilft eine geringere Bildschärfe.' : { auto: `Passt sich deinem Gerät an, gerade: ${{ niedrig: 'Niedrig', mittel: 'Mittel', hoch: 'Hoch' }[gfx.auto]}.`, niedrig: 'Läuft am flüssigsten: schlichte Flächen ohne Bildtexturen, ohne Schatten, 30 Bilder/s.', mittel: 'Wenn es bei Hoch ruckelt: gleiche Texturen, einfacher berechnet, weniger Schatten.', hoch: 'Schönstes Bild mit feinen Texturen und schönen Schatten. Braucht am meisten Akku.', eigene: 'Deine eigene Mischung.' }[gfx.preset]); show(tex, !ULTRA && texReady()); if (ULTRA) show(L[2], false); for (const e of [...L, ...B]) e.set(g[e.k]); fs.set(gfx.showFps); } };
    },
    dev(el) { let on = false; return { info: () => '', show() { if (on) return; on = true; if (!mod.Dev()) el.append(h('p.empty', {}, 'Die Sandbox ist noch nicht da.')); else DV('mount', el, api); }, upd() { DV('update'); } }; },
  };

  function modView(el, key) { // Ansicht eines Moduls; gesperrte zeigen nur ihre Bedingung
    const m = MODS.find(q => q.key == key), lt = h('p.mute'), lock = h('div.empty', {}, h('span', { html: icon(m.icon) || ic('lock'), style: 'display:block;width:24px;transform:scale(2);margin:10px auto 26px' }), h('h3', { style: 'margin-bottom:8px;color:var(--ink)' }, m.title), lt); let on = false, box = null;
    const off = () => { if (on) { on = false; mcall(m, 'unmount'); box.remove(); box = null; } };
    const go = () => { const l = mlock(m); if (l) { off(); if (!lock.isConnected) el.append(lock); tx(lt, String(l)); return false; } if (!on) { lock.remove(); el.append(box = h('div')); on = true; mcall(m, 'mount', box, api); } return true; };
    return { info: () => '', show: go, hide: off, upd() { if (go()) mcall(m, 'update'); }, redo() { off(); go(); } };
  }

  const sold = i => S.bought[i] - (S.x.coups?.lost?.[i] || 0) >= (E.cardMax?.[i] ?? Infinity);
  function cardRow(c, i) {
    const rate = h('b.good'), meta = h('span'), line = h('p.sub', {}, rate, meta), cnt = h('i.cnt');
    const swap = h('p.swap', { html: ic('spin') }), swapT = h('span'); swap.append(swapT);
    const cond = h('p.cond', { html: ic('lock') }), condT = h('span'); cond.append(condT);
    const buy = buyBtn(held => buyCards(i, buy, held), { hold: 1, label: c.full + ' kaufen' }), pw = h(c.rgb ? 'div.pw.rgb' : 'div.pw', {}, pic(c.bild, () => W('cardIcon', i, 128, 128)), c.led ? h('i.led', { style: `--m:url(${new URL(c.bild.replace('card-', 'led-'), document.baseURI).href})` }) : null, cnt);
    const el = h('div.item.cardrow', { 'data-k': 'card' + i }, pw, h('div', {}, c.marke ? h('p.marke', { style: `color:${c.farbe}` }, c.marke) : null, h('h3', {}, c.name), line, cond), buy, swap), best = wahl(el); let ord = 50 - i;
    return { el, place(k) { ord = k; }, best, upd(open) {
      cl(el, 'lock', !open); st(el, 'order', String(open ? ord : 60 + i)); show(cond, !open); show(buy, open); show(rate, open); show(swap, false); const all = S.cards[i]; show(cnt, all); tx(cnt, F(all)); tx(meta, (open || !c.vram ? '' : c.vram + ' GB, ') + E.watt(c.watt * D.cw[i]));
      if (!open) { tx(condT, S.sites[c.loc].own && !E.passt(S, i) ? `Läuft nicht im ${E.SITES[D.top].name}` : !S.sites[c.loc].own ? atSite(c.loc) : c.forks && S.forks < c.forks ? `Ab ${c.forks} Neustarts` : c.build ? `Braucht ${E.BUILDS.find(b => b.id == c.build)?.name}` : 'Noch gesperrt'); return; }
      tx(rate, eurs(E.unit(S, D, i)));
      const r = E.room(S, D, i), n = Math.max(1, amount ? Math.min(amount, r) : E.maxBuy(S, D, i, free())); if (sold(i)) buy.set('Ausverkauft', 'Alle gekauft', 1); else if (r < 1) buy.set('Voll', 'Kein Platz', 1); else { const w = E.swapPlan(S, D, i, n); buy.set(E.netCost(S, D, i, n), w.n ? n > 1 ? `${n} tauschen` : 'Tauschen' : n > 1 ? `${n} kaufen` : 'Kaufen'); show(swap, w.n); if (w.n) tx(swapT, `Ersetzt ${w.out.map(([a, m]) => `${F(m)} × ${E.CARDS[a].name}`).join(', ')} (bringt ${eur(w.e)})`); }
    } };
  }
  function buyCards(i, btn, held) {
    const top0 = S.tops, b0 = D.cardN, n = act((s, d) => { const r = E.room(s, d, i); return E.buyCard(s, d, i, Math.max(1, amount ? Math.min(amount, r) : E.maxBuy(s, d, i, free())), free()); }); if (!n) return false;
    W('bought', i, n); worldSet(); sfx(n >= 10 ? 'buyBig' : 'buy'); buzz(12); pop(btn); fly(ptr.x, ptr.y, '+' + n, 'soft'); const m = E.MILE.filter(q => q[0] > b0 && q[0] <= b0 + n).pop();
    if (m) { note(`${F(m[0])} Karten gekauft`, 'big', `Meilenstein, alle Karten schürfen ×${nf(m[1])}`); sfx('meilenstein'); W('party'); buzz(40); return held ? false : undefined; } if (S.tops > top0) { note('Neu: ' + E.CARDS[i].full, 'b1', E.CARDS[i].text); if (top0 >= 0) W('party'); }
  }
  const nurKarten = i => { const a = E.SITES[i].nur.map(k => E.CARDS[k].name); return a.slice(0, -1).join(', ') + ' und ' + a.at(-1); }; // Karten, die an diesem Standort laufen
  function moved(i, alt = '', sale = 0, weg = { n: 0 }) { sfx('move'); buzz([30, 40, 60]); curSite = i; viewMode = 'site'; worldSet(); if (!wide()) setSheet('closed'); W('focusSite', i); W('celebrate', 'site', i); W('party'); SF('level', i); const l = E.SITES[i], c = E.CARDS.filter((x, k) => x.loc == i && E.cardOpen(S, k)).map(x => x.name).join(', '), hier = E.siteCards(S, i).reduce((a, b) => a + b, 0); if (hier) setTimeout(() => { sfx('eingezogen'); note(`${F(D.used)} Karten sind mit umgezogen`, 'good', D.used > hier ? `${nf(hier)} davon stehen im neuen Gebäude` : 'Alle stehen im neuen Gebäude', 4200); }, 1500); if (weg.n) setTimeout(() => note(`${F(weg.n)} schwächere Karten verkauft`, 'good', `+${eur(weg.e)}`), hier ? 4900 : 3200); if (alt) setTimeout(() => note(sale > 0 ? `${alt} verkauft` : `${alt} gekündigt`, 'good', sale > 0 ? `+${eur(sale)}` : 'Es war nur gemietet'), hier ? 3200 : 1500); note('Willkommen: ' + l.name, 'b3', `Alles ×${nf(l.mult)}, ${l.slots} neue Plätze${c ? ', neu: ' + c : ''}`, 4200); ui(true); }
  function built(i) { const q = S.plots[i], B = E.BUILDS[q.b]; sfx('haus'); buzz(35); worldSet(); viewMode = 'map'; if (!wide()) setSheet('half'); W('focusPlot', i); W('celebrate', 'plot', i); note(q.l == 1 ? B.name + ' gebaut' : `${B.name}: Stufe ${q.l}`, 'big', B.eff); ui(true); }
  function pickBuild(i) {
    const bs = E.BUILDS.map((B, b) => { const x = buyBtn(() => { if (!act(s => E.build(s, i, b, free()))) return false; closeDlg(); built(i); }, { label: B.name + ' bauen' }); x.b = b; return [B, x, h('div.item.slim', {}, h('span.pic', { html: ic(B.id) }), h('div', {}, h('h3', {}, B.name), h('p.sub', {}, B.eff)), x)]; }), best = bs.map(q => wahl(q[2]));
    dialog({ title: `Bauplatz ${i + 1}: Was soll hier hin?`, body: h('div.list', {}, bs.map(q => q[2])), acts: [['Abbrechen', '']], upd() { const t = tipp('plot', c => c.art == 'neu'); bs.forEach(([, x], k) => { x.set(E.buildCost(S, x.b, i), 'Bauen'); best[k](t?.b === k); }); } });
  }
  function askFork() {
    const n = genG(), t = h('p'); dialog({ title: 'Imperium verkaufen?', body: h('div', {}, h('p.huge', { style: 'color:var(--epic)' }, '+' + F(n)), h('p', { style: 'text-align:center;margin-bottom:12px' }, `Genesis-Coins, also +${Math.round(n * E.B.genBonus * 100)} % Ertrag für immer.`), h('p.mute', {}, 'Karten, Standorte, Gebäude, Upgrades, Team und Geld sind danach weg. Boni, Erfolge und Genesis-Coins bleiben.')), acts: [['Noch nicht', ''], ['Neu starten', 'hot', () => {
      const f = E.fork(S); if (!f) return false; setState(f); sfx('fork'); buzz([40, 60, 90]); W('party'); note(`+${F(n)} Genesis-Coins`, 'b3', 'Such dir jetzt dauerhafte Boni aus', 4500); openTab('mehr', 'boni'); V.boni.el.scrollTop = 0; SV('now'); }]] });
  }
  function exportDlg() {
    const v = SV('export') || JSON.stringify(S), ta = h('textarea', { readonly: '', 'aria-label': 'Spielstand' }); ta.value = v;
    dialog({ title: 'Spielstand sichern', body: h('div', {}, h('p.small.mute', { style: 'margin-bottom:10px' }, 'Kopiere den Text und bewahre ihn auf, zum Beispiel in deinen Notizen.'), ta), acts: [['Schließen', ''], ['Kopieren', 'gold', () => { const ok = () => note('Kopiert', 'good'), old = () => { ta.focus(); ta.select(); let r = false; try { r = document.execCommand('copy'); } catch (e) { } r ? ok() : note('Bitte Text markieren und kopieren'); }; try { navigator.clipboard.writeText(v).then(ok, old); } catch (e) { old(); } return false; }]] });
  }
  function importDlg() { const ta = h('textarea', { 'aria-label': 'Spielstand einfügen', placeholder: 'Text hier einfügen' }), er = h('p.small.bad'); dialog({ title: 'Spielstand laden', body: h('div', {}, h('p.small.mute', { style: 'margin-bottom:10px' }, 'Dein jetziger Fortschritt wird dabei ersetzt.'), ta, er), acts: [['Abbrechen', ''], ['Laden', 'gold', () => { if (ta.value.trim() && SV('import', ta.value.trim())) { note('Spielstand geladen', 'good'); return; } tx(er, mod.Save()?.why || 'Das ist kein gültiger Spielstand.'); sfx('error'); return false; }]] }); }
  // Was an der Börse passiert ist, für Meldungen und die Übersicht nach einer Pause: [Text, Zusatz, gut?] oder null
  function handelText(x) {
    const c = E.COINS[x.c].name, pm = v => `${v >= 0 ? '+' : '−'}${eur(Math.abs(v))}`; if (x.why == 'fund') return null;
    if (x.why == 'order') return x.ok ? [`${x.typ}-Order ausgeführt: ${c}`, x.win == null ? 'Für ' + eur(x.e) : pm(x.win), true] : [`${x.typ}-Order nicht ausgeführt: ${c}`, 'Positionslimit erreicht oder kein Bestand mehr, das Geld ist zurück', false];
    return [{ sl: 'Stop-Loss ausgelöst: ', trail: 'Trailing-Stop ausgelöst: ', tp: 'Take-Profit ausgelöst: ', liq: 'Liquidiert: ' }[x.why] + c + (x.spot ? '' : ` ${x.dir > 0 ? 'Long' : 'Short'} ${x.lev}×`) + (x.gap > .003 ? `, Kurslücke ${nf(Math.round(x.gap * 1000) / 10)} %` : ''), x.why == 'liq' ? `Die ganze Margin ist weg: ${pm(x.win)}` : pm(x.win), x.win >= 0];
  }
  function offlineDlg(o) {
    if (!o || o.sec < 60) return; const n = h('p.huge'), t0 = performance.now(), e = Math.max(0, o.e || 0); shown = Math.max(0, S.eur - e); let live = true;
    const run = () => { if (!live) return; const k = still ? 1 : clamp((performance.now() - t0 - 250) / 1500, 0, 1), v = e * (1 - (1 - k) ** 3); tx(n, '+' + eur(v < 100 ? Math.floor(v * 10) / 10 : v)); fit(n, 42, Math.min(innerWidth - 60, 390)); if (k < 1) requestAnimationFrame(run); else if (e) { sfx('coin'); anim(n, [{ transform: 'scale(1)' }, { transform: 'scale(1.15)' }, { transform: 'scale(1)' }], { duration: 260 }); } };
    const T = o.trades || [], tl = T.map(handelText).filter(Boolean), fu = T.filter(x => x.why == 'fund').reduce((a, x) => a + x.e, 0); if (Math.abs(fu) >= .01) tl.push(['Finanzierung der Futures', `${fu > 0 ? '+' : '−'}${eur(Math.abs(fu))}`, fu > 0]);
    const boerse = tl.length ? h('div', { style: 'margin-top:14px;padding-top:10px;border-top:1px solid #ffffff1f;display:flex;flex-direction:column;gap:7px' }, h('b', {}, 'Inzwischen an der Börse'), ...tl.slice(-6).map(([a, b, ok]) => h('p.small', {}, a, h('br'), h(ok ? 'span.good' : 'span.bad', {}, b))), tl.length > 6 ? h('p.small.mute', {}, `und ${tl.length - 6} weitere`) : '') : '';
    holdShown = true; dialog({ keep: 1, offline: 1, title: 'Schön, dass du da bist', body: h('div', {}, h('p', {}, `Du warst ${dur(o.sec)} weg. Deine Karten haben weitergeschürft:`), n, h('p.small.mute', { style: 'text-align:center' }, o.capped ? `Nach ${dur(o.t)} war der Speicher voll. Offline-Upgrades verlängern das.` : e ? `Offline-Ertrag gerade ${pct(D.off)}` : 'Strom und Miete haben diesmal alles aufgebraucht.'), boerse), acts: [[e ? 'Einsammeln' : 'Weiter', 'gold']], upd() { }, done() { live = false; holdShown = false; if (e) { sfx('offline'); buzz(30); W('party'); pulse(); const [x, y] = [innerWidth / 2, innerHeight / 2]; for (let i = 0; i < 6; i++) setTimeout(() => fly(x + (Math.random() - .5) * 200, y + (Math.random() - .5) * 80, '+' + eur(e / 6), ''), i * 70); } } }); run();
  }

  // ================= Nächstes Ziel und Einstieg =================
  // Eine kleine Sprechblase zeigt auf das Element, um das es gerade geht, und verschwindet danach
  const inView = (v, q) => sub == v && !zu && (sheet != 'closed' || wide()) && V[v]?.el.querySelector(q);
  const inTab = s => tab == home(s) && sub != s && !zu && (sheet != 'closed' || wide()) ? subB[s] : tabB[home(s)]; // Menü schon offen: auf den Reiter zeigen, sonst auf den Bereich
  const TUT = [
    { ok: () => S.eur >= E.netCost(S, D, 0) || S.buys > 0, at: () => sheet == 'closed' || wide() ? mine : null, t: () => S.taps < 3 ? pc() ? 'Klick auf den goldenen Knopf oder drück die Leertaste' : 'Tippe auf den goldenen Knopf' : `Noch ${F(Math.max(1, Math.ceil(E.cardCost(S, D, 0) - S.eur - .01)))} € bis zur ersten Karte` },
    { ok: () => S.buys > 0, at: () => inView('shop', '[data-k=card0] .buy') || inTab('shop'), t: () => 'Kauf hier deine erste Karte', hint: 1 },
    { ok: () => S.seen.zoom, at: () => bMap, t: () => 'Schau mal von oben', side: 1 },
    { ok: () => S.upsN > 0, at: () => { const u = tipp('ups'); return !u ? null : inView('ups', `[data-k="${u.k}"] .buy`) || inTab('ups'); }, t: () => 'Zeit für dein erstes Upgrade', hint: 1 },
  ];
  function bubble(u) {
    const e = u && !dlg && !ban && sheet != 'full' && u.at(), r = e && e.getBoundingClientRect(), inS = !!e && subs.contains(e), left = !!e && (u.side || pc() && (inS || tabs.contains(e))), on = r && r.width > 0 && (r.top > moneyB || left) && r.bottom <= H + 2; show(tip, on); if (!on) return; tx(tip, u.t()); cl(tip, 'l', left);
    const w = tip.offsetWidth, th = tip.offsetHeight, m = r.left + r.width / 2, x = left ? (inS ? sheetEl.getBoundingClientRect().left : r.left) - w - 12 : clamp(m - w / 2, 8, innerWidth - w - 8), y = left ? r.top + r.height / 2 - th / 2 : r.top - th - 10; st(tip, 'left', Math.round(x) + 'px'); st(tip, 'top', Math.round(y) + 'px'); st(tip, '--ax', Math.round(clamp(m - x, 14, w - 14)) + 'px');
  }
  function goal() {
    let t = S.seen.tut || 0; if (S.forks || S.maxLoc > 0) t = 4; while (t < 4 && TUT[t].ok()) { t++; if (S.play > 3) sfx('tutorial'); if (t == 4) note('Du hast den Dreh raus', 'good', 'Ab jetzt: Geld sparen und umziehen'); } if (S.seen.tut !== t) S.seen.tut = t; const u = TUT[t];
    bubble(u); const zeig = u?.hint && u.at(); for (const b of [...Object.values(tabB), subB.shop, subB.ups]) cl(b, 'hint', b == zeig);
    const i = E.SITES.findIndex((_, i) => E.siteOpen(S, i)), g = genG(); let icon = 'pin', name, p = 0, val, fn;
    if (i > 0) { const c = E.siteCost(S, D, i); name = E.SITES[i].name; p = S.eur / c; const w = eta(c); fn = () => openTab('bau', 'loc', false, 'loc' + i); val = p >= 1 ? 'Umziehen' : Math.floor(p * 100) + ' %'; if (p < 1 && w) name += ` in ${w}`;
      if (avail('boni') && E.forkOk(S) && (c - S.eur) / Math.max(1e-9, netNow) > 5400) { icon = 'gem'; name = 'Neustart lohnt sich'; p = 1; val = '+' + F(g); fn = () => openTab('mehr', 'boni'); } }
    else { const pl = E.PLANTS.findIndex((_, i) => E.plantOpen(S, i) && S.plants[i] < pMax(i)), q = E.CARDS.findIndex((c, k) => E.cardOpen(S, k) && !S.bought[k]); if (q >= 0) { const c = E.cardCost(S, D, q); icon = 'card'; name = E.CARDS[q].name; p = S.eur / c; val = pct(Math.min(1, p)); fn = () => openTab('karten', 'shop', false, 'card' + q); } else { icon = 'gem'; name = g ? 'Imperium verkaufen' : 'Weiter so'; p = g ? 1 : 0; val = g ? '+' + F(g) : ''; fn = () => openTab('mehr', 'boni'); } if (q < 0 && pl >= 0 && D.autark < 1) { const c = E.plantCost(S, pl); icon = 'bolt'; name = E.PLANTS[pl].name; p = S.eur / c; val = pct(Math.min(1, p)); fn = () => openTab('bau', 'plant', false, 'plant' + pl); } }
    ht(gI, ic(icon)); tx(gT, name); tx(gB, val); sx(gF, p); cl(goalEl, 'ready', p >= 1); goalFn = fn; arc(goalRing, RG, t < 3 ? 0 : p); cl(tabB.bau, 'ready', t > 2 && p >= 1);
  }
  function dots() {
    sight();
    const m = S.eur, up = E.UPS.some(u => E.upCost(S, u) <= m && E.open(S, u)), loc = E.SITES.some((_, i) => E.siteOpen(S, i) && E.siteCost(S, D, i) <= m || E.inUse(S, i) && S.sites[i].cool < E.COOL.length && D.eff < 1 && E.coolCost(S, i) <= m || S.sites[i].own == 1 && E.inUse(S, i) && E.siteBuyCost(S, D, i) <= m), plant = E.PLANTS.some((_, i) => D.autark < 1 && E.plantOpen(S, i) && S.plants[i] < pMax(i) && E.plantCost(S, i) <= m);
    const plot = E.buildOpen(S) && S.plots.some((x, i) => x ? x.l < E.BUILD_MAX && E.buildCost(S, x.b, i) <= m : E.BUILDS.some((_, b) => E.buildCost(S, b, i) <= m)), boni = E.PERKS.some(p => S.gen >= E.perkCost(S, p) && (S.perks[p.id] || 0) < p.max) || E.forkOk(S);
    const d = { shop: E.CARDS.some((_, i) => E.cardOpen(S, i) && !sold(i) && E.room(S, D, i) > 0 && E.netCost(S, D, i) <= m), ups: up, loc, plant, plot, boni, team: E.STAFF.some((_, i) => E.staffOpen(S, i) && S.staff[i] < E.STAFF_MAX && E.staffCost(S, i) <= m || E.trainOpen(S, i) && E.trainCost(S, i) <= m) };
    for (const m of MODS) d[m.key] = avail(m.key) && !!mcall(m, 'badge', S, D);
    for (const k in d) cl(subB[k], 'has', d[k]); for (const t in SUBS) cl(tabB[t].dot, 'on', SUBS[t].some(q => d[q[0]]));
  }

  // ================= Ereignisse aus der Engine =================
  // Was von allein und oft kommt, bleibt stumm (Wunsch von Frank, 30.12.2026). Einen Ton haben nur eigene Aktionen, Entscheidungen, Gefahr und Seltenes
  let autoV = 0, autoT = 0, tickT = 0, coinEl = null, goldWait = false; // goldWait: kam im großen Handel, erscheint danach
  function emit(n, x) {
    if (n == 'block') { W('block', x.r); if (x.r == 3) sfx('block'); /* nur der legendäre klingt, sonst alle paar Sekunden */ if (x.v) { if (!x.r) { if (sheet != 'full' || wide()) note(`Block gefunden +${eur(x.v)}`, 'b0', null, 1300); } else { note(E.RAR[x.r].name, 'b' + x.r, '+' + eur(x.v), 1600 + x.r * 900); buzz(20 * x.r); if (x.r == 3) W('party'); } } pulse(); }
    else if (n == 'gold') goldCoin(); else if (n == 'fault') { const o = owned(); faultSite = viewMode == 'site' && E.inUse(S, curSite) ? curSite : o[Math.random() * o.length | 0]; buzz(40); chips.scrollLeft = 0; worldSet(); if (gross()) faultBan(); } else if (n == 'fixed') { note('Dein Team hat die Störung behoben', 'good'); }
    else if (n == 'insider') { const t = E.tipInfo(S); if (t && avail('handel')) { sfx('insider'); buzz(30); say({ ...t, text: t.title.replace('Insider: ', '') }, true); banner({ title: t.title, text: t.text, kind: t.dir > 0 ? 'good' : 'bad', wichtig: 1, ms: 9000, onTap: () => { if (!gross()) openTab('boerse', 'handel'); X('select', t.c); } }); } }
    else if (n == 'news') { if (avail('handel')) { say(x); if (gross() && (S.wallet[x.c] > 0 || S.x.trade.pos.some(p => p.c == x.c) || S.x.trade.ord.some(o => o.c == x.c) || S.coin == x.c || x.all)) banner({ title: `${x.shock ? 'Schocknachricht' : 'Nachricht'} ${x.all ? 'zum Markt' : 'zu ' + E.COINS[x.c].name}`, text: x.text + (x.fx ? '\n' + x.fx : ''), kind: x.dir > 0 ? 'good' : 'bad', wichtig: 1, ms: 5000, onTap: () => X('select', x.c) }); } }
    else if (n == 'alarm') { if (!avail('handel')) return; if (S.wallet[x.c] > 0 || S.x.trade.pos.some(p => p.c == x.c)) sfx('alarm'); note(`Kursalarm: ${E.COINS[x.c].name} ${x.dir > 0 ? 'steigt' : 'fällt'} stark`, x.dir > 0 ? 'good' : 'bad', `${x.r ? `${x.r > 0 ? '+' : '−'}${nf(Math.round(Math.abs(x.r) * 1000) / 10)} % gegen das 10-Minuten-Mittel, ` : ''}Kurs ${E.kurs(E.price(S, x.c))}`); }
    else if (n == 'bot') { X('log', x); const c = E.COINS[x.c].name; if (x.sell != null && sub != 'handel') note(`Bot: ${c} geschlossen`, x.win >= 0 ? 'good' : 'bad', `${x.win >= 0 ? '+' : ''}${eur(x.win)}`); }
    else if (n == 'auto') { autoV += x.v; if (!holdT.size) { mine.classList.add('auto'); clearTimeout(autoT); autoT = setTimeout(() => mine.classList.remove('auto'), 90); } }
    else if (n == 'trade') { const q = handelText(x); if (q) { sfx(x.why == 'order' ? x.ok ? 'h_ausgef' : 'h_storno' : x.why == 'liq' ? 'h_liq' : x.win >= 0 ? 'sell' : 'h_stopp'); note(q[0], q[2] ? 'good' : 'bad', q[1], x.why == 'liq' ? 6000 : 4000, true); if (x.why == 'liq') buzz([60, 50, 60]); } }
    tell(n, x);
  }
  function faultBan() { banner({ title: 'Störung', text: 'Antippen zum Beheben', kind: 'bad', icon: 'wrench', ms: 15000, fix: 1, onTap: () => fixFault() }); }
  function say(n, ins) { tick1.className = n.dir > 0 ? 'good' : 'bad'; tx(tick1, `${n.dir > 0 ? '▲' : '▼'} ${ins ? 'Insider: ' : ''}${n.text}`); show(ticker, true); tickT = ins ? 12 : 16; measure(); }
  function goldCoin() {
    if (gross()) { goldWait = true; return; } if (coinEl || document.hidden) return; const e = coinEl = h('button', { id: 'goldcoin', 'aria-label': 'Goldener Coin', html: '<i></i>' }), bild = e.firstChild, t0 = performance.now(), dir = Math.random() < .5, off = Math.random() * 9; fx.after(e);
    const w = innerWidth - sideW(), step = () => { if (coinEl != e) return; const t = (performance.now() - t0) / 12000; if (t >= 1) return kill(); const k = dir ? t : 1 - t, y0 = topH + 16, y1 = Math.max(y0 + 60, H - dockH - 200); const f = (performance.now() - t0) / 62 % 24 | 0; bild.style.backgroundPosition = `${f % 8 * -88}px ${(f >> 3) * -88}px`; e.style.transform = `translate(${-88 + k * (w + 88)}px,${y0 + (y1 - y0) * (.5 + .5 * Math.sin(t * 9 + off))}px)`; requestAnimationFrame(step); }, kill = () => { e.remove(); if (coinEl == e) coinEl = null; };
    e.addEventListener('pointerdown', ev => { ev.preventDefault(); if (coinEl != e) return; kill(); const r = act((s, d) => E.gold(s, d)); sfx('gold'); buzz([20, 30, 50]); W('party'); note(r.name, 'big', r.text, 3000); fly(ev.clientX, ev.clientY, r.name, 'crit'); pulse(); }); step();
  }

  // ================= Werte schreiben =================
  let shown = 0, holdShown = false, cashW = 200, eurK = '';
  function rivalSet() { const R = mod.Rivale(), x = S.x.rivale; return R && x?.da ? { l: R.stufe(S), name: R.name(S), mine: x.weg > 0 ? 1 : 0, dark: x.dark > 0 ? 1 : 0 } : null; }
  function worldSet() {
    const c = E.COINS[S.coin], site = S.sites[curSite]?.own && E.inUse(S, curSite) ? curSite : D.top;
    W('set', { sites: S.sites.map((x, i) => x.own && !E.inUse(S, i) ? 3 : x.own), cool: S.sites.map(x => x.cool), site, cards: E.siteCards(S, site), plants: S.plants, plots: S.plots.map(x => x && { id: E.BUILDS[x.b].id, l: x.l }), deco: E.UPS.filter(u => u.kind == 'deko' && S.ups[u.id]).map(u => u.id), staff: S.staff, eff: D.eff, oc: S.turbo > .5, bull: S.bull > 0, frenzy: S.fever > 0, fault: S.fault > 0, faultSite, cps: D.cps * E.boost(S, D), coinColor: c.color, coinSym: c.sym, buildOpen: E.buildOpen(S), rival: rivalSet(), schutz: S.x.coups?.lv, reveal: reveal(), price: { sites: E.SITES.map((_, i) => E.siteCost(S, D, i)), plants: E.PLANTS.map((_, i) => E.plantCost(S, i)) } });
  }
  function ui() { // ca. 5x/s und nach jeder Aktion
    const c = E.COINS[S.coin], m = S.market[S.coin]; netNow = E.flow(S, D).net;
    tx(netEl, !E.holds(S) ? eurs(netNow) : `${eurs(netNow)}, Coins gehalten`); st(netEl, 'color', netNow >= 0 ? 'var(--good)' : 'var(--bad)'); cashW = cash.clientWidth;
    tx(cSym, c.sym); st(cSym, 'background', c.color); show(cCoin, avail('coin')); const mq = m.p / (m.a || 1); cl(cCoin, 'dn', mq < 1); at(cCoin, 'aria-label', `${c.name}: ${eur(E.price(S, S.coin))}, ${mq >= 1 ? 'plus' : 'minus'} ${Math.round(Math.abs(mq - 1) * 100)} %`); const hot = D.eff < .995; show(cHeat, hot || D.watt > D.coolCap * .9); tx(cHeat.t, hot ? `Zu heiß, ${pct(D.eff)}` : ''); at(cHeat, 'aria-label', hot ? 'Zu heiß, zur Kühlung' : 'Bald zu warm'); cl(cHeat, 'warn', hot);
    show(cFix, S.fault > 0); show(cBull, S.bull > 0); show(cFev, S.fever > 0); show(cHand, S.own > .02); if (S.own > .02) tx(cHand.t, `Eigenklick ×${E.handMult(S, D).toFixed(2).replace('.', ',')}`); if (S.bull > 0) tx(cBull.t, `×3 ${dur(S.bull)}`); if (S.fever > 0) tx(cFev.t, `×${E.B.fever} ${dur(S.fever)}`); show(cBox, mod.Save()?.slot == 'sandbox');
    cl(document.body, 'fever', S.fever > 0); cl(document.body, 'bull', S.bull > 0);
    show(bSpin, viewMode == 'map' && typeof mod.World()?.rotateBy == 'function'); ht(bMap, ic(viewMode == 'map' ? 'house' : 'map')); at(bMap, 'aria-label', viewMode == 'map' ? 'Zum Standort' : 'Ganze Karte zeigen'); show(where, viewMode == 'site' && (sheet == 'closed' || wide())); tx(whereT, E.SITES[curSite].name); cl(where, 'solo', offen().length < 2);
    if (goldWait && !gross()) { goldWait = false; goldCoin(); } if (ban?.o.fix && !(S.fault > 0)) hideBan(true);
    chips.fades(); goal(); if (V[sub] && (sheet != 'closed' || wide())) { V[sub].upd(); tx(shI, V[sub].info()); } dlg?.upd?.();
  }
  function frame(dt) { // jedes Bild: nur Zähler und Mine-Button
    if (!holdShown) { const g = S.eur - shown; shown = Math.abs(g) < .005 || Math.abs(g) > 1e6 * Math.max(1, shown) ? S.eur : shown + g * (1 - Math.exp(-dt * 11)); if (Math.abs(S.eur - shown) < S.eur * 1e-5) shown = S.eur; }
    tx(eurEl, eur(shown < 100 ? Math.floor(shown * 10 + 1e-6) / 10 : shown)); const L = eurEl._t.length, ek = L + '|' + cashW + pc(); if (ek != eurK) { eurK = ek; let em = 0; for (const c of eurEl._t) em += c == '.' || c == ',' || c == ' ' ? .29 : c == '€' ? .8 : .665; const f = Math.min(pc() ? 34 : 24, cashW * .97 / em).toFixed(1) + 'px'; eurEl.style.fontSize = f; } // feste Ziffernbreite: Schrift ändert sich nur, wenn eine Stelle dazukommt
    const t = S.turbo; arc(ring, R1, t); cl(mine, 'hold', S.hold > 0 && t > 0); tx(mB, '×' + (E.turboMult(S, D) * E.handMult(S, D)).toFixed(1).replace('.', ','));
    const fv = S.fever > 0; arc(ring2, R2, fv ? S.fever / Math.max(D.feverT, S.fever) : S.combo / 100); show(cB, fv || S.combo >= 1); tx(cB, fv ? '×' + E.B.fever : Math.floor(S.combo) + ' %');
  }

  // ================= Spielschleife =================
  let prev = 0, tD = 0, tU = 0, tS = 0;
  function away(sec) { const o = E.offline(S); D = E.derive(S); shown = S.eur; worldSet(); ui(true); offlineDlg(o); return sec; }
  function loop(now) {
    requestAnimationFrame(loop); if (!running) { prev = now; return; } let dt = Math.max(0, (now - prev) / 1000); prev = now; const gap = Math.max(dt, (Date.now() - S.t) / 1000); if (gap > 5) { S.t = Date.now() - gap * 1000; away(gap); return; } S.t = Date.now();
    const real = Math.min(dt, 1); let left = Math.min(dt * speed, 600), n = 0; while (left > 1e-6) { const q = Math.min(.5, left); E.tick(S, D, q, emit); left -= q; if (++n % 8 == 0) D = E.derive(S); }
    tD += real; tU += real; tS += real; if (tD > .2) { tD = 0; D = E.derive(S); } if (tU > .2) { tU = 0; worldSet(); ui(); } frame(real);
    if (tS > 1) { tS = 0; dots(); measure(); watchFps(); if (autoV > 0) { const [x, yy] = mid(); if (!holdT.size && (sheet == 'closed' || wide())) fly(x, yy - 20, '+' + eur(autoV), 'soft'); autoV = 0; } if (tickT > 0 && --tickT <= 0) { show(ticker, false); measure(); } const a = E.newAch(S); if (a.length) { D = E.derive(S); sfx('ach'); note(a.length > 2 ? `${a.length} Erfolge geschafft` : a.map(q => q.name).join(', '), 'big', `Erfolg: Ertrag +${a.length * 2} %`); } }
  }
  function setState(s, info) { dq.length = bq.length = 0; hideBan(true); if (!dlg?.offline) holdShown = false; S = s; S.seen = S.seen || {}; D = E.derive(S); shown = S.eur; curSite = D.top; viewMode = 'site'; autoV = 0; prev = performance.now(); coinEl?.remove(); coinEl = null; SF('level', D.top); worldSet(); W('focusSite', curSite); if (running) { sight(); ui(true); dots(); } tell('state', null); V[sub]?.redo?.(); if (info) offlineDlg(info); }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { allUp(); SV('now'); running = false; W('pause', true); } else if (started) { running = true; prev = performance.now(); W('pause', false); const g = (Date.now() - S.t) / 1000; if (g > 5) away(g); else { E.tick(S, D, Math.max(0, g), emit); S.t = Date.now(); } } });
  addEventListener('pagehide', () => SV('now')); addEventListener('blur', allUp);

  // ================= Eingaben =================
  addEventListener('pointerdown', e => { ptr.x = e.clientX; ptr.y = e.clientY; }, true); for (const n of ['pointerup', 'click', 'keydown']) addEventListener(n, () => SF('unlock'), { capture: true, once: true });
  for (const n of ['gesturestart', 'gesturechange', 'dblclick', 'contextmenu', 'dragstart']) document.addEventListener(n, e => { if (!e.target.closest?.('input,textarea')) e.preventDefault(); }, { passive: false });
  // PC: Tasten und Maus. Gehaltene Tasten bewegen die Karte, der Rest schaltet
  const HOLD = { arrowleft: 'l', a: 'l', arrowright: 'r', d: 'r', arrowup: 'u', w: 'u', arrowdown: 'o', s: 'o', q: 'q', e: 'e', '+': '+', '=': '+', '-': '-' }, held = new Set(); let heldT = 0;
  const glide = t => { if (!held.size) { heldT = 0; return; } const dt = heldT ? Math.min(.05, (t - heldT) / 1000) : .016, on = k => held.has(k) ? 1 : 0; heldT = t; const x = on('r') - on('l'), y = on('o') - on('u'), r = on('e') - on('q'), z = on('+') - on('-'); if (x || y) W('panBy', x * 950 * dt, y * 950 * dt); if (r) W('rotateBy', r * 1.3 * dt); if (z) W('zoomBy', Math.exp(z * 1.7 * dt)); requestAnimationFrame(glide); };
  function pcKey(e) { // true: Taste ist erledigt
    const k = e.key.toLowerCase(); if (startOn || $('lt')) return true;
    if (k == 'escape') { if (dlg) { if (!dlg.lock) closeDlg(); } else if (!zu) fold(true); else if (fsNow()) fullscreen(); return true; }
    if (k == 'f') { if (!e.repeat) fullscreen(); return true; } if (dlg) return true;
    if (HOLD[k]) { e.preventDefault(); if (!held.size) requestAnimationFrame(glide); held.add(HOLD[k]); return true; } if (e.repeat) return false;
    const t = Object.keys(TASTE).find(q => TASTE[q].toLowerCase() == k); if (t) { const l = reiter(t); if (l.length) { if (t == tab && !zu) openTab(t, l[(l.findIndex(q => q[0] == last[t]) + 1) % l.length][0], true); else openTab(t); } return true; }
    if (k == 'h' || k == '?') { helpDlg(); return true; } if (k == 'x') { amount = { 1: 10, 10: 0, 0: 1 }[amount] ?? 1; store.set('amt', amount); sfx('menge'); ui(true); return true; }
    return false;
  }
  addEventListener('keyup', e => { const k = HOLD[e.key.toLowerCase()]; if (k) held.delete(k); }); addEventListener('blur', () => held.clear());
  sheetEl.addEventListener('wheel', e => { const r = pc() && !e.shiftKey && !e.ctrlKey && e.target.closest('#subs,.hscroll,.ex-coins'); if (!r || r.scrollWidth <= r.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; e.preventDefault(); r.scrollLeft += e.deltaMode ? e.deltaY * 30 : e.deltaY; }, { passive: false }); // waagerechte Reihen mit dem Mausrad
  addEventListener('change', e => { if (pc() && e.target.type == 'range') e.target.blur(); }); addEventListener('click', e => { if (pc() && e.detail) e.target.closest?.('button')?.blur(); }); // sonst nähmen Regler und Knöpfe die Tasten weg
  function helpDlg() {
    const L = [[['Leertaste'], 'Minen, auch gedrückt halten'], [['1', 'bis', '8'], 'Bereich öffnen, noch einmal: nächster Reiter'], [['C', 'T', 'N', 'P'], 'Casino, Tagesaufträge, Neustart, Fortschritt'], [['0'], 'Einstellungen'], [['W', 'A', 'S', 'D'], 'Karte schieben, auch Pfeiltasten oder ziehen'], [['+', '−'], 'Zoomen, auch mit dem Mausrad'], [['Q', 'E'], 'Drehen, auch mit der rechten Maustaste ziehen'], [['M'], 'Karte oder zurück ins Gebäude'], [['X'], 'Kaufmenge ×1, ×10, Max'], [['F'], 'Vollbild ein und aus'], [['Esc'], 'Fenster schließen, Menü zuklappen'], [['H'], 'Diese Übersicht']];
    dialog({ title: 'Tasten und Maus', big: 1, body: h('div.tasten', {}, L.flatMap(([k, t]) => [h('b', {}, k.map(x => x == 'bis' ? x : h('kbd', {}, x))), h('span', {}, t)])) });
  }
  addEventListener('keydown', e => { if (e.target.closest?.('input,textarea,select') || e.metaKey || e.ctrlKey || e.altKey) return; if (pc() && pcKey(e)) return; if (e.key == 'Escape') { if (dlg) { if (!dlg.lock) closeDlg(); } else if (!wide()) setSheet('closed'); return; } if (dlg) return; if (e.code == 'Space') { e.preventDefault(); if (!e.repeat) mineDown('key', ...mid()); } else if (/^[1-6]$/.test(e.key)) { const t = TABS[e.key - 1][0]; if (subsOf(t).length) openTab(t); } else if (e.key == 'm' || e.key == 'M') viewMode == 'map' ? goSite(E.inUse(S, curSite) ? curSite : D.top) : goMap(); });
  addEventListener('keyup', e => { if (e.code == 'Space') { mineUp('key'); if (!e.target.closest?.('input,textarea')) e.preventDefault(); } });

  // ================= Vollbild =================
  // Browser erlauben Vollbild nur direkt nach einem Klick oder Tastendruck. Am PC fragt deshalb das Startbild danach; „Im Fenster spielen“ merkt es sich
  const fsNow = () => document.fullscreenElement || document.webkitFullscreenElement, fsReq = root.requestFullscreen || root.webkitRequestFullscreen, fsCan = !!((document.fullscreenEnabled || document.webkitFullscreenEnabled) && fsReq);
  async function fullscreen() { try { if (fsNow()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document); else { await fsReq.call(root, { navigationUI: 'hide' }); if (pc()) await navigator.keyboard?.lock?.(['Escape']); } } catch (e) { } ui(true); } // lock: Esc schließt erst Dialog und Menü, gedrückt halten beendet das Vollbild immer
  for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, () => { tx(fsT, fsNow() ? 'Fenster' : 'Vollbild'); if (started) ui(true); });
  show(fsB, fsCan);
  let startOn = false; const startWanted = () => pc() && fsCan && !fsNow() && !matchMedia('(display-mode: fullscreen)').matches && store.get('pcstart', '') != 'fenster';
  function startScreen(l, go) { // das Spiel läuft dahinter schon
    startOn = true; const end = v => { if (!startOn) return; startOn = false; store.set('pcstart', v); if (v == 'voll') fullscreen(); go(); }, a = h('button.btn.gold', { on: () => end('voll') }, 'Im Vollbild spielen'), b = h('button.btn.ghost', { on: () => end('fenster') }, 'Im Fenster spielen');
    l.querySelector('i').remove(); $('loadtext').replaceWith(h('div.pcs', {}, a, b, h('p', {}, 'Eingabetaste startet, mit F wechselst du jederzeit'))); a.focus({ preventScroll: true });
  }

  // ================= Start =================
  let started = false;
  function start() {
    // Hatte dieses Gerät noch einen Stand von vor dem Umbau der Preise? Den räumt save.js weg, hier gibt es nur den Hinweis
    const V4 = E.fresh().v >= 4; let was = false; if (V4 && !store.get('neu4', false)) { try { const o = JSON.parse(localStorage.getItem('cryptominer.main')); was = !!o && typeof o == 'object' && !(o.v >= 4); } catch (e) { } was = was || !!(mod.Save()?.wiped); }
    applyGfx(); W('init', $('world'), { onTap: (x, y) => doTap(x, y), onCat(x, y) { act(s => s.cat++); fly(x, y, '♥', 'crit heart'); sfx('katze'); }, onFault: (x, y) => fixFault(x, y), onSite, onPlant, onPlot, onRival: () => openTab('team', 'rivale'), onView(m, i) { viewMode = m; if (m == 'map') { S.seen.zoom = 1; } else if (i != null && S.sites[i]?.own && i != curSite) { curSite = i; worldSet(); } if (started) ui(true); } });
    applyGfx(); measure();
    einteilen(); SV('start', { get: () => S, put: (s, info) => { if (!s || V4 && s.v != null && !(s.v >= 4)) { s = E.fresh(); info = null; } s = s && s.cards && s.market ? s : E.load(s); if (!info) info = E.offline(s); s.t = Date.now(); setState(s, info); }, onStatus: t => { saveText = String(t || ''); } });
    curSite = D.top; worldSet(); W('focusSite', curSite); started = true; for (const m of MODS) mcall(m, 'init', api); tell('start', null); running = !document.hidden; prev = performance.now(); S.t = Math.max(S.t, Date.now() - 4000); y = stops().closed; sight(); if (wide()) openTab('karten'); else setSheet('closed'); ui(true); dots(); frame(0); measure(); requestAnimationFrame(loop); if (!running) W('pause', true);
    if (window.ULTRA_AUS) note('Ultra ließ sich nicht starten', 'bad', 'Das Spiel läuft jetzt wieder mit der normalen Grafik'); if (V4) store.set('neu4', true); if (was) dialog({ keep: 1, title: 'Neues Update, neuer Start', body: h('div', {}, h('p', {}, 'Preise und Verdienste sind jetzt realistisch, in ganz normalen Zahlen. Damit das für alle passt, beginnt jedes Spiel noch einmal im Studentenzimmer.'), h('p.mute', { style: 'margin-top:8px' }, 'Viel Spaß beim neuen Imperium!')), acts: [['Los geht’s', 'gold']] });
    const l = $('load'), off = () => { l.classList.add('off'); setTimeout(() => l.remove(), 600); }; const los = () => { if (startWanted()) startScreen(l, off); else setTimeout(off, 350); };
    if (ULTRA) { let zu = 0; const los1 = () => { if (!zu++) los(); }; Ultra.laden(p => { if (!zu && $('loadtext')) tx($('loadtext'), `Ultra-Grafik wird geladen, ${p} %`); }).then(los1, los1); setTimeout(los1, 45000); } else los(); // erst zeigen, wenn Möbel, Bäume und Oberflächen da sind
    try { const hot = window.claude?.hot; hot?.snapshot?.(() => { SV('now'); return null; }); hot?.ready?.(() => { }); } catch (e) { }
  }
  Promise.resolve(window.UPDATE).then(() => setTimeout(start, 40)); // index.html sieht vorher nach einem Update
})();
