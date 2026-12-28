/* Pakete: Kaufansicht, Paketbote und die große Auspack-Schau. Regeln in mod-loot.js */
(() => {
  if (typeof E == 'undefined' || !E.LOOT) return;
  const L = E.LOOT, still = () => matchMedia('(prefers-reduced-motion: reduce)').matches, COL = ['#d9c7b0', '#6fb6ff', '#c58bff', '#ffd23f'], clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const h = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; if (tag == 'button') e.type = 'button'; for (const k of kids.flat()) if (k != null) e.append(k); return e; };
  const on = (e, f) => (e.addEventListener('click', f), e), tx = (e, v) => { if (e._t !== v) { e._t = v; e.textContent = v; } }, img = (src, cls) => { const i = h('img', cls); i.src = src; i.alt = ''; i.draggable = false; i.onerror = () => { i.style.visibility = 'hidden'; }; return i; };
  const svg = (d, c = '') => { const s = h('span', c); s.innerHTML = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`; return s; };
  const I = { money: '<circle cx="12" cy="12" r="8.500"/><path d="M15.500 8.500a4.300 4.300 0 100 7M7.500 11h5.500M7.500 13.500h5"/>', bull: '<path d="M3 20h18M4 15l5-5 4 3 7-8M15.500 5H20v4.500"/>', fieber: '<path d="M12 2.500c.5 4 5.500 5.500 5.500 11a5.500 5.500 0 01-11 0c0-2.500 1.300-4 2.500-5 .3 1.800 1 2.500 2 3 .8-3-.2-6 1-9z"/>', punkte: '<path d="M9.500 3h5M10.500 3v6L4.500 19a1.500 1.500 0 001.300 2.300h12.400a1.500 1.500 0 001.300-2.300L13.500 9V3M7.500 15h9"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.500M12 7.500v.1"/>', box: '<path d="M3.500 7.500L12 3l8.500 4.500v9L12 21l-8.500-4.500zM3.500 7.500L12 12l8.500-4.500M12 12v9M7.700 5.300l8.500 4.500v3"/>' };
  const CSS = `
.lt-stock{display:flex;gap:8px;margin-bottom:8px}.lt-stock .btn{flex:1}
.lt-row{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.lt-own{position:relative;background:#2f2236;border-radius:14px;padding:6px 4px 7px;text-align:center;font-size:13px;color:var(--mute);min-height:96px}
.lt-own img{width:58px;height:58px;display:block;margin:0 auto 3px;filter:grayscale(1) brightness(.45)}.lt-own.has{background:#543f5d;color:var(--ink)}.lt-own.has img{filter:none;animation:lt-ruck 5s ease-in-out infinite}.lt-own.has:nth-child(2) img{animation-delay:-1.3s}.lt-own.has:nth-child(3) img{animation-delay:-2.7s}.lt-own.has:nth-child(4) img{animation-delay:-3.9s}
.lt-own b{position:absolute;right:5px;top:5px;min-width:24px;height:24px;border-radius:12px;padding:0 6px;background:var(--hot);color:#34100a;font:400 15px/24px var(--num)}
.lt-own span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lt-item .pic{background:#2b1f30;object-fit:contain;padding:2px}
.lt-table{width:100%;border-collapse:collapse;font-size:14px}.lt-table th{font-weight:600;text-align:right;padding:5px 0 5px 4px;font-size:13px;color:var(--mute)}.lt-table td{text-align:right;padding:7px 0 7px 4px;border-top:1px solid #ffffff14;font-variant-numeric:tabular-nums}.lt-table td:first-child,.lt-table th:first-child{text-align:left}
.lt-dot{display:inline-block;width:11px;height:11px;border-radius:50%;margin-right:6px}
.lt-guest{display:flex;gap:12px;align-items:center;width:100%;text-align:left;background:var(--gold);color:#3a2205;border-radius:18px;padding:10px 12px;margin-bottom:8px;box-shadow:0 4px 0 var(--gold2)}.lt-guest img{width:54px;height:54px;border-radius:14px}.lt-guest b{font:400 18px/1.15 var(--num);display:block}
#lt{position:fixed;inset:0;z-index:80;background:radial-gradient(circle at 50% 42%,#4a2f57,#1d1420 72%);color:var(--ink);overflow:hidden;touch-action:manipulation;opacity:0;transition:opacity .18s;user-select:none;-webkit-user-select:none}#lt.on{opacity:1}
#lt .lt-rays{position:absolute;left:50%;top:42%;width:190vmax;height:190vmax;margin:-95vmax 0 0 -95vmax;opacity:0;transition:opacity .5s;pointer-events:none;background:repeating-conic-gradient(from 0deg,var(--c) 0 7deg,transparent 7deg 20deg);-webkit-mask:radial-gradient(circle,#000 0,#0008 18%,transparent 46%);mask:radial-gradient(circle,#000 0,#0008 18%,transparent 46%);animation:lt-turn 40s linear infinite}
#lt .lt-glow{position:absolute;left:50%;top:42%;width:560px;height:560px;margin:-280px 0 0 -280px;border-radius:50%;background:radial-gradient(circle,var(--c),transparent 66%);opacity:.12;transition:opacity .3s;pointer-events:none}
#lt .lt-flash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none}
#lt .lt-box{position:absolute;left:50%;top:42%;width:250px;height:250px;margin:-125px 0 0 -125px;display:block;outline-offset:8px}
#lt .lt-box img{width:100%;height:100%;display:block;pointer-events:none;filter:drop-shadow(0 22px 18px #0009)}
#lt .lt-3d{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none}#lt.d3 .lt-rays,#lt.d3 .lt-glow,#lt.d3 .lt-flash{display:none}#lt.d3 .lt-box{width:min(330px,86vw);height:min(330px,86vw);margin:max(-165px,-43vw) 0 0 max(-165px,-43vw);border-radius:50%;outline:0}
#lt .lt-box.idle{animation:lt-idle 1.6s ease-in-out infinite}
#lt .lt-crack{position:absolute;inset:0;pointer-events:none;overflow:visible;fill:none;stroke:#fff;stroke-width:5;stroke-linecap:round;stroke-linejoin:round;filter:drop-shadow(0 0 7px var(--c))}#lt .lt-crack path{stroke-dasharray:220;stroke-dashoffset:220;transition:stroke-dashoffset .16s}#lt .lt-crack path.on{stroke-dashoffset:0}
#lt .lt-top{position:absolute;left:16px;right:12px;top:calc(var(--st) + 12px);display:flex;justify-content:space-between;align-items:center;gap:8px;z-index:3}#lt .lt-top h2{font-size:26px}#lt .lt-top .btn{background:#2b1f30cc;margin:0}
#lt .lt-pips{position:absolute;left:0;right:0;top:calc(42% + 160px);text-align:center;font-weight:600}#lt .lt-pips i{display:inline-block;width:16px;height:16px;border-radius:50%;margin:12px 6px 0;background:#0005;box-shadow:inset 0 0 0 2px var(--mute);transition:background .1s}#lt .lt-pips i.on{background:var(--gold);box-shadow:0 0 12px var(--gold)}#lt .lt-pips span{display:block}
#lt .lt-cards{position:absolute;left:0;right:0;top:calc(var(--st) + 70px);bottom:calc(var(--sb) + 156px);display:flex;flex-wrap:wrap;gap:12px;justify-content:center;align-content:center;padding:0 12px;overflow:visible}
#lt .lt-cards.many{align-content:flex-start;margin-top:-16px;padding-top:16px;padding-bottom:16px}#lt .lt-cards.many.fest{overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y}
.lt-c{position:relative;width:min(112px,calc((100vw - 48px)/3));height:178px;perspective:700px;flex:none}.lt-c>i{position:absolute;inset:0;transform-style:preserve-3d;transition:transform .42s cubic-bezier(.3,1.4,.5,1);font-style:normal;display:block}.lt-c.on>i{transform:rotateY(180deg)}
.lt-f,.lt-b{position:absolute;inset:0;border-radius:16px;backface-visibility:hidden;-webkit-backface-visibility:hidden;overflow:hidden}
.lt-b{background:#5b3f6b;box-shadow:inset 0 0 0 5px #7a578d,0 8px 16px #0006;display:grid;place-items:center;color:#a583b8}.lt-b .ic{width:46px;height:46px}
.lt-f{transform:rotateY(180deg);background:var(--panel);box-shadow:inset 0 0 0 3px var(--r),0 8px 16px #0006;display:flex;flex-direction:column;align-items:center;text-align:center;padding:6px 6px 8px}
.lt-f .p{width:100%;height:78px;border-radius:11px;background:radial-gradient(circle at 50% 45%,color-mix(in srgb,var(--r) 45%,#3a2a40),#3a2a40 75%);display:grid;place-items:center;flex:none;overflow:hidden;color:var(--r)}.lt-f .p img{width:78px;height:78px;object-fit:contain}.lt-f .p img.g{width:100px;height:78px;object-fit:cover}.lt-f .p .ic{width:46px;height:46px}.lt-f .p svg.stk{width:66px;height:66px}
.lt-f b{font:400 15px/1.1 var(--num);margin-top:7px;overflow-wrap:anywhere}.lt-f small{font-size:13px;line-height:1.15;color:var(--mute);margin-top:3px}.lt-f em{position:absolute;left:0;right:0;top:66px;font-style:normal;color:var(--gold);font-size:14px;letter-spacing:-1px;text-shadow:0 1px 2px #000,0 0 3px #000}
.lt-f .lt-n{position:absolute;right:8px;top:8px;background:var(--r);color:#1d1420;border-radius:9px;padding:0 6px;font:400 15px/22px var(--num);margin:0}
.lt-c.lad{z-index:2}.lt-c.lad::before{content:"";position:absolute;inset:-12px;border-radius:28px;background:var(--r);filter:blur(14px);opacity:.75;animation:lt-breathe .18s ease-in-out infinite alternate}.lt-c.lad .lt-b{box-shadow:inset 0 0 0 5px var(--r),0 8px 16px #0006;color:var(--r)}
.lt-c.r2 .lt-f::after,.lt-c.r3 .lt-f::after{content:"";position:absolute;inset:-20% -60%;pointer-events:none;background:linear-gradient(105deg,transparent 42%,#ffffff70 50%,transparent 58%);transform:translateX(-70%)}.lt-c.r2.on .lt-f::after{animation:lt-sheen 3.4s .5s ease-in-out infinite}.lt-c.r3.on .lt-f::after{animation:lt-sheen 2.2s .4s ease-in-out infinite}
.lt-c.r3.on::before,.lt-c.r2.on::before{content:"";position:absolute;inset:-14px;border-radius:30px;background:var(--r);filter:blur(16px);opacity:.55;animation:lt-breathe 1.1s ease-in-out infinite alternate}
#lt .lt-foot{position:absolute;left:16px;right:16px;bottom:calc(var(--sb) + 16px);display:flex;flex-direction:column;gap:10px;align-items:center;transition:opacity .25s;max-width:460px;margin:0 auto}#lt .lt-foot p{text-align:center}#lt .lt-foot p b{font:400 26px/1.1 var(--num);display:block}#lt .lt-foot div{display:flex;gap:10px;width:100%}#lt .lt-foot .btn{flex:1;min-height:54px;font-size:17px}
#lt .off{opacity:0!important;pointer-events:none}
.lt-bit{position:absolute;left:50%;top:42%;pointer-events:none;border-radius:3px}
@keyframes lt-sheen{0%{transform:translateX(-70%)}45%,100%{transform:translateX(70%)}}@keyframes lt-ruck{0%,86%,100%{transform:none}88%{transform:rotate(-7deg)}91%{transform:rotate(7deg) translateY(-3px)}94%{transform:rotate(-5deg)}97%{transform:rotate(3deg)}}@keyframes lt-turn{to{transform:rotate(360deg)}}@keyframes lt-idle{0%,64%,100%{transform:none}70%{transform:rotate(-4deg)}78%{transform:rotate(4deg) translateY(-6px)}86%{transform:rotate(-3deg)}93%{transform:rotate(2deg)}}@keyframes lt-breathe{to{opacity:.85}}
@media(max-height:700px){.lt-c{height:164px}#lt .lt-cards{gap:9px;top:calc(var(--st) + 62px);bottom:calc(var(--sb) + 142px)}.lt-f .p{height:66px}.lt-f em{top:54px}}
@media(prefers-reduced-motion:reduce){.lt-own.has img,.lt-c .lt-f::after{animation:none!important}.lt-c>i,#lt .lt-crack path{transition:none}}`;
  const css = () => { if (!document.getElementById('lt-css')) { const s = h('style'); s.id = 'lt-css'; s.textContent = CSS; document.head.append(s); } };
  const eur = n => E.fmt(n < 100 ? Math.round(n) : n) + ' €', dur = s => Math.round(s) + ' s';

  // ---------- Eine aufgedeckte Karte ----------
  function face(x) {
    const p = h('span', 'p'); let name, sub, cnt = 0;
    if (x.k == 'karte') { p.append(img(E.CARDS[x.i].bild, 'g')); name = E.CARDS[x.i].full; cnt = x.n > 1 ? x.n : 0; sub = x.up ? 'Eine Stufe höher!' : x.r == 3 ? 'Legendäre Karte' : x.n > 1 ? `${E.fmt(x.n)} Stück` : 'Schon eingebaut'; }
    else if (x.k == 'coins') { const c = E.COINS[x.c], s = h('i', 'sym big', c.sym); s.style.cssText = `background:${c.color};font-style:normal`; p.append(s); name = eur(x.v).replace(/\./g, '.\u200b'); sub = `in ${c.name}`; }
    else if (x.k == 'kurio') { const s = h('span'); s.innerHTML = window.AlbumArt ? AlbumArt.curio(x.id.slice(1)) : ''; p.append(s); name = x.name; sub = 'Fürs Album'; }
    else if (x.k == 'punkte') { p.append(svg(I.punkte)); name = '+' + x.n; sub = 'Forschung'; } else if (x.k == 'bull') { p.append(svg(I.bull)); name = 'Bullrun'; sub = `Alles ×3, ${dur(x.t)}`; } else if (x.k == 'fieber') { p.append(svg(I.fieber)); name = 'Fieber'; sub = `Alles ×2, ${dur(x.t)}`; }
    else { p.append(svg(I.money)); name = eur(x.v).replace(/\./g, '.\u200b'); sub = 'Bar auf die Hand'; }
    const f = h('span', 'lt-f', p, h('b', '', name), h('small', '', sub)); if (cnt) f.append(h('span', 'lt-n', '×' + E.fmt(cnt)));
    const c = h('button', `lt-c r${x.r}`, h('i', '', h('span', 'lt-b', svg(I.box)), f)); c.style.setProperty('--r', COL[x.r]); c.setAttribute('aria-label', 'Umdrehen'); c.label = `${name}, ${sub}`; return c;
  }
  // gleiche Fundstücke zusammenfassen ("Alle öffnen")
  function merge(rs) {
    const m = new Map(); for (const r of rs) for (const x of r.items) { const k = x.k == 'karte' ? 'k' + x.i : x.k == 'coins' ? 'c' + x.c : x.k == 'kurio' ? x.id : x.k, o = m.get(k); if (!o) m.set(k, { ...x }); else { o.v += x.v; o.r = Math.max(o.r, x.r); for (const q of ['n', 't']) if (x[q]) o[q] += x[q]; o.up = o.up || x.up; } }
    return [...m.values()].sort((a, b) => b.r - a.r || b.v - a.v);
  }

  // ---------- Auspacken ----------
  const buzz = ms => { if (window.Sfx && Sfx.buzz) Sfx.buzz(ms); }, wenig = W => { try { const g = W.gfx(); return g.preset == 'niedrig' || g.now.res <= 1 && !document.documentElement.classList.contains('pc') || g.stufe > 2; } catch (e) { return false; } };
  let ov = null;
  function show(api, t, all) { // t = Stufe des Pakets, all = alle auf einmal
    if (ov) return; css(); const s = api.s(), l = s.x.loot, idx = all ? 0 : l.box.findIndex(b => b.t == t); if (idx < 0 || !l.box.length) return; if (all) t = Math.max(...l.box.map(b => b.t));
    const quiet = still(), l0 = l.box.map(b => b.t); let res; // der Inhalt ist sofort gutgeschrieben, die Schau kommt danach
    api.act((s, d) => { res = all ? L.openAll(s, d) : [L.open(s, d, idx)]; }); if (!res || !res[0]) return; api.emit('loot:open', { t, n: res.length, best: Math.max(...res.map(r => r.best)) });
    const items = all && res.length > 1 ? merge(res) : res[0].items, best = Math.max(...items.map(x => x.r)), value = res.reduce((a, r) => a + r.value, 0), T = L.TIERS[t];
    const typen = all ? [...l0].sort((a, b) => b - a) : [t]; let B3 = null, hits = 0, burst = false, done = false, hold = 0; const timers = new Set(), later = (f, ms) => { const k = setTimeout(() => { timers.delete(k); f(); }, ms); timers.add(k); };
    const el = h('div'), rays = h('div', 'lt-rays'), glow = h('div', 'lt-glow'), flash = h('div', 'lt-flash'), bx = h('button', 'lt-box idle', img(`img/box-${t}.webp`)), cards = h('div', 'lt-cards'), pips = h('div', 'lt-pips', h('span', '', 'Tippen oder halten zum Auspacken'), [0, 1, 2].map(() => h('i'))), foot = h('div', 'lt-foot off'), skip = on(h('button', 'btn', 'Überspringen'), e => { e.stopPropagation(); if (!cards.cs) rip(true); finish(); }), title = h('h2', '', all && res.length > 1 ? `${res.length} Pakete` : T.name);
    const cr = h('span'); cr.innerHTML = '<svg class="lt-crack" viewBox="0 0 250 250"><path d="M125 28l-14 34 24 20-18 30"/><path d="M34 104l36 12 12 28 38 2M150 96l30 22-8 30 30 18"/><path d="M117 112l22 26-26 30 16 44M82 144l-22 34M139 138l44 48"/></svg>'; bx.append(cr); bx.setAttribute('aria-label', T.name + ' auspacken');
    el.id = 'lt'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', T.name); el.style.setProperty('--c', COL[0]); el.append(rays, glow, h('div', 'lt-top', title, skip), cards, bx, pips, flash, foot); document.body.append(el); void el.offsetWidth; el.classList.add('on'); ov = el; bx.focus({ preventScroll: true });
    const W = api.World, ruhe = p => { try { W && W.pause && W.pause(p); } catch (e) { } }; if (!quiet && window.Paket3D) try { B3 = Paket3D.start(el, { tiers: typen, low: wenig(W), land: () => { api.sfx('drop'); buzz(18); }, klopf: () => api.sfx('knock') }); } catch (e) { B3 = null; }
    if (B3) { el.classList.add('d3'); bx.classList.remove('idle'); bx.replaceChildren(); later(() => ruhe(true), 220); } // die Karte ist verdeckt und muss nicht mitzeichnen
    const anim = (e, k, o) => !quiet && e.animate ? e.animate(k, o) : null;
    if (!B3) anim(bx, [{ transform: 'translateY(-70vh) rotate(-14deg)' }, { transform: 'translateY(0) scale(1.12,.86)', offset: .62 }, { transform: 'translateY(-26px) scale(.96,1.05)', offset: .8 }, { transform: 'none' }], { duration: 560, easing: 'ease-in' }); api.sfx('move');
    function bits(n, cols, far) { if (quiet || B3) return; for (let i = 0; i < n; i++) { const b = h('span', 'lt-bit'), a = Math.random() * 7, r = far * (.4 + Math.random() * .7), z = 6 + Math.random() * 11; b.style.cssText = `width:${z}px;height:${z * (.5 + Math.random() * .6)}px;background:${cols[i % cols.length]}`; el.insertBefore(b, foot); b.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r - 40}px) rotate(${r * 2}deg)`, opacity: 1, offset: .55 }, { transform: `translate(${Math.cos(a) * r * 1.25}px,${Math.sin(a) * r + 190}px) rotate(${r * 4}deg)`, opacity: 0 }], { duration: 900 + Math.random() * 600, easing: 'cubic-bezier(.15,.7,.5,1)' }).onfinish = () => b.remove(); } }
    const TC = [['#c78f5c', '#e3b184', '#8a5a34'], ['#2f8fe0', '#55f0ff', '#8b95ad'], ['#8f4be0', '#c77bff', '#d79a3a'], ['#ffc93a', '#ffe79a', '#d98a14']][t];
    function hit() {
      if (burst) return; bx.classList.remove('idle'); hits++; pips.children[hits] && pips.children[hits].classList.add('on'); cr.querySelectorAll('path')[hits - 1] && cr.querySelectorAll('path')[hits - 1].classList.add('on');
      if (B3) { // 3D: dreimal wackeln, dann lädt sich das Paket auf und platzt. Je besser der Fund, desto länger die Spannung
        B3.hit(hits); buzz(8 + hits * 8); if (hits > 1) B3.color(Math.min(best, hits - 1)); api.sfx('shake', hits); if (hits < 3) return;
        const d = [.5, .75, 1.05, 1.5][best]; burst = true; clearInterval(hold); pips.classList.add('off'); later(() => { B3.charge(best, d); api.sfx('charge', d); }, 260); later(rip, 260 + d * 1000); return;
      }
      if (hits > 1) el.style.setProperty('--c', COL[Math.min(best, hits - 1)]); glow.style.opacity = .15 + hits * .16; api.sfx(hits == 1 ? 'fix' : 'crit', hits / 3); const k = 5 + hits * 5;
      if (hits >= 3) return later(rip, quiet ? 0 : 170), burst = true;
      anim(bx, [{ transform: 'scale(1)' }, { transform: `scale(${1 - hits * .05}) rotate(${-k}deg)` }, { transform: `scale(${1.05 + hits * .05}) rotate(${k}deg)` }, { transform: `rotate(${-k / 2}deg)` }, { transform: 'none' }], { duration: 300 }); bits(5 + hits * 4, TC, 150);
    }
    function rip(fast) {
      burst = true; clearInterval(hold); el.style.setProperty('--c', COL[best]); rays.style.opacity = [.12, .3, .5, .75][best]; glow.style.opacity = [.25, .4, .55, .75][best]; pips.classList.add('off'); bx.style.pointerEvents = 'none';
      if (B3) { B3.burst(best); bx.remove(); api.sfx('burst', best); } else api.sfx('block', best); if (best > 1 && !B3) api.sfx('gold'); buzz(20 + best * 25); if (!fast) bits(26 + best * 14, best > 1 ? [...TC, COL[best], '#fff'] : TC, 330);
      if (!B3) anim(flash, [{ opacity: 0 }, { opacity: .75, offset: .2 }, { opacity: 0 }], { duration: 380 }); const a = B3 ? null : anim(bx, [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.35)', opacity: 1, offset: .35 }, { transform: 'scale(1.9)', opacity: 0 }], { duration: 300, fill: 'forwards' }); if (a) a.onfinish = () => bx.remove(); else bx.remove();
      const cs = items.map(face); cards.append(...cs); if (cs.length > 6) cards.classList.add('many'); cards.cs = cs; cs.forEach(c => on(c, () => flip(c)));
      if (B3) { // Karten springen einzeln aus dem offenen Paket auf ihre Plätze
        const viele = cs.length > 6, feld = cards.getBoundingClientRect(), unten = Math.max(...cs.slice(0, 12).map(c => c.getBoundingClientRect().bottom)), M = innerHeight * .43, tief = viele ? innerHeight * .3 : Math.min(innerHeight - 150, Math.max(unten + 70, M + 60)) - M; if (fast) { cards.classList.add('fest'); B3.leave(); return; }
        const [x0, y0] = B3.platz(tief, .62), gap = viele ? 55 : 150, start = 260; cs.forEach((c, i) => { if (i > 11) return void c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250, delay: start + 12 * gap + 200, fill: 'backwards' }); const r = c.getBoundingClientRect(), dx = x0 - r.left - r.width / 2, dy = y0 - r.top - r.height / 2, w = clamp(-dx / 9, -26, 26); later(() => { B3.pop(); api.sfx('pop', i); }, start + i * gap);
          c.animate([{ transform: `translate(${dx}px,${dy}px) scale(.08) rotate(${w}deg)`, opacity: 0, easing: 'cubic-bezier(.15,.7,.4,1)' }, { transform: `translate(${dx * .8}px,${dy * .45}px) scale(.6) rotate(${w * .8}deg)`, opacity: 1, offset: .22, easing: 'cubic-bezier(.2,.6,.4,1)' }, { transform: `translate(${dx * .18}px,-46px) scale(1.16) rotate(${-w * .5}deg)`, opacity: 1, offset: .62, easing: 'cubic-bezier(.5,0,.6,1)' }, { transform: 'translateY(5px) scale(.97,.95)', offset: .86 }, { transform: 'none', opacity: 1 }], { duration: 640, delay: start + i * gap, fill: 'backwards' }); });
        let t = start + Math.min(cs.length, 12) * gap + 560; later(() => cards.classList.add('fest'), t); cs.forEach((c, i) => { const r = items[i].r; later(() => flip(c), t); t += viele ? 110 : r > 1 ? 1150 : 330; }); return;
      }
      const mx = innerWidth / 2, my = innerHeight * .42; if (!fast && !quiet) cs.forEach((c, i) => { if (i > 11) return; const r = c.getBoundingClientRect(), dx = mx - r.left - r.width / 2, dy = my - r.top - r.height / 2, f = i - (Math.min(cs.length, 12) - 1) / 2; // erst als Fächer, dann auf ihre Plätze
        c.animate([{ transform: `translate(${dx}px,${dy}px) scale(.2)`, opacity: 0 }, { transform: `translate(${dx + f * 34}px,${dy + Math.abs(f) * 9}px) rotate(${f * 10}deg)`, opacity: 1, offset: .42 }, { transform: `translate(${dx + f * 34}px,${dy + Math.abs(f) * 9}px) rotate(${f * 10}deg)`, opacity: 1, offset: .62 }, { transform: 'none', opacity: 1 }], { duration: 820, easing: 'cubic-bezier(.2,.8,.3,1)' }); });
      cards.classList.add('fest'); if (fast) return; const start = quiet ? 100 : 950, gap = cs.length > 6 ? 120 : 330; cs.forEach((c, i) => later(() => flip(c), start + i * gap + (items[i].r > 1 && !quiet ? 260 : 0)));
    }
    function flip(c, mute) {
      if (c.classList.contains('on')) return; const x = items[cards.cs.indexOf(c)];
      if (B3 && !mute && x.r > 1 && !c.lad) { c.lad = 1; c.classList.add('lad'); api.sfx('charge', .5); anim(c, Array.from({ length: 13 }, (_, i) => ({ transform: i % 12 ? `rotate(${(i % 2 ? 1 : -1) * (1 + i * .4)}deg) scale(${1 + i * .012})` : 'none' })), { duration: 560 }); return void later(() => flip(c), 560); } // etwas Gutes zittert erst
      if (c.lad == 1 && !mute) { c.lad = 2; } c.classList.remove('lad'); c.classList.add('on'); if (B3 && !mute) { const r = c.getBoundingClientRect(); later(() => B3.spark(r.left + r.width / 2, r.top + r.height / 2, x.r), 130); if (x.r > 1) buzz(20 + x.r * 12); } c.setAttribute('aria-label', c.label);
      if (!mute) { if (B3 && x.r > 1) api.sfx('reveal', x.r); else api.sfx(x.r > 1 ? 'block' : x.r ? 'merge' : 'coin', x.r > 1 ? x.r : .3); if (x.r > 1) anim(c, [{ transform: 'scale(1)' }, { transform: 'scale(1.22) rotate(-3deg)' }, { transform: 'scale(1)' }], { duration: 460 }); }
      if (cards.cs.every(q => q.classList.contains('on'))) mute ? finish() : later(finish, 420);
    }
    function finish() {
      if (done || !cards.cs) return; done = true; cards.classList.add('fest'); for (const k of timers) clearTimeout(k); timers.clear(); if (B3) { B3.leave(); later(() => ruhe(true), 220); } cards.cs.forEach(c => { if (!c.classList.contains('on')) flip(c, true); }); skip.classList.add('off');
      const left = api.s().x.loot.box, next = left.length && Math.max(...left.map(b => b.t)), b1 = on(h('button', 'btn gold', 'Einsammeln'), close); const row = h('div', '', b1); if (left.length) row.prepend(on(h('button', 'btn', `Nächstes (${left.length})`), () => { close(true); show(api, next); }));
      const rar = h('span', '', L.RAR[best]); rar.style.color = COL[best]; const wert = h('b', 'goldt', 'Wert ' + eur(value)); foot.replaceChildren(h('p', '', wert, 'Bester Fund: ', rar), row); if (!quiet) { const t0 = performance.now(), lauf = () => { const k = Math.min(1, (performance.now() - t0) / 550); wert.textContent = 'Wert ' + eur(value * (1 - (1 - k) ** 3)); if (k < 1 && ov == el) requestAnimationFrame(lauf); }; lauf(); } foot.classList.remove('off'); b1.focus({ preventScroll: true });
    }
    function close(now) { for (const k of timers) clearTimeout(k); clearInterval(hold); document.removeEventListener('keydown', key); ov = null; if (!document.hidden) ruhe(false); const weg = () => { if (B3) B3.stop(); el.remove(); }; if (now === true) weg(); else { api.sfx('coin'); el.classList.remove('on'); setTimeout(weg, 200); } }
    const key = e => { if (e.key == 'Escape') done ? close() : skip.click(); }; document.addEventListener('keydown', key);
    bx.addEventListener('pointerdown', e => { e.preventDefault(); hit(); clearInterval(hold); hold = setInterval(hit, 240); }); bx.addEventListener('contextmenu', e => e.preventDefault()); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) bx.addEventListener(n, () => clearInterval(hold)); bx.addEventListener('keydown', e => { if (e.key == 'Enter' || e.key == ' ') { e.preventDefault(); hit(); } });
  }

  // ---------- Paketbote ----------
  let guest = null, gt = 0;
  function accept(api) {
    let r; api.act((s, d) => { r = L.take(s, d); }); gone(api); if (!r) return; api.sfx('gold');
    if (r.e) return api.toast(`Lager voll. Der Bote gibt dir ${eur(r.e)}.`, 'info'); show(api, r.t);
  }
  function gone(api) { clearInterval(gt); gt = 0; if (guest) { try { guest.leave && guest.leave(); } catch (e) { } guest = null; } if (api.chip) api.chip('loot', null); }
  function courier(api) {
    gone(api); const go = () => accept(api), W = api.World; let ok = false; if (W && typeof W.visitor == 'function') try { guest = W.visitor({ kind: 'courier', site: api.d().top, onTap: go }) || null; ok = !!guest; } catch (e) { }
    const gross = document.body.classList.contains('gross'); api.sfx('hire'); if ((!ok || gross) && api.banner) api.banner({ wichtig: 1, title: 'Der Paketbote ist da', text: 'Antippen, bevor er weiterfährt. Kostet nichts.', kind: 'good', icon: I.box, ms: 8000, onTap: go }); else if (ok) api.toast('Paketbote vor der Tür', 'good');
    const chip = () => { const n = api.s().x.loot.here; if (!(n > 0)) return gone(api); if (api.chip) api.chip('loot', { text: `Paketbote ${Math.ceil(n)} s`, icon: I.box, kind: 'boost', onTap: go }); }; chip(); gt = setInterval(chip, 500);
  }

  // ---------- Kaufansicht ----------
  const secret = t => { const e = document.createElement('div'); e.className = 'item slim secret'; e.innerHTML = '<span class="pic">?</span><div><h3>???</h3><p class="sub"></p></div>'; e.querySelector('p').textContent = t; return e; };
  // größere Pakete zeigen sich erst nach und nach
  const tier = (api, t) => { const s = api.s(); return !t || !!s.forks || s.maxLoc >= t || s.x.loot.box.some(b => b.t >= t) || !!(api.reveal && api.reveal()); };
  let V = null;
  const pct = x => (x < 10 ? x.toFixed(1).replace('.', ',').replace(',0', '') : Math.round(x)) + ' %';
  function info(api) {
    const t = h('table', 'lt-table'), tr = (tag, a) => t.append(h('tr', '', a.map(x => h(tag, '', x)))); const T = L.TIERS.filter((_, i) => tier(api, i)), rp = !!E.RESEARCH || !!window.Research, sci = rp && (Research.on(api.s()) || api.reveal && api.reveal()); tr('th', ['Je Fach', ...['Karton', 'Technik', 'Händler', 'Tresor'].slice(0, T.length)]);
    L.RAR.forEach((r, i) => { const n = h('span'), d = h('i', 'lt-dot'); d.style.background = COL[i]; n.append(d, r); tr('td', [n, ...T.map(q => pct(q.w[i]))]); });
    tr('td', ['Fächer', ...T.map(q => String(q.slots))]); tr('td', ['Episch oder besser im Paket', ...T.map((_, i) => pct(L.chance(i, 2)))]); tr('td', ['Kuriosität', ...T.map(q => pct(q.curio * 100))]);
    const K = L.Z.kinds, sum = Object.values(K).reduce((a, b) => a + b, 0), p = (a, b = '') => { const e = h('p', 'small', a); if (b) e.className += ' ' + b; return e; };
    api.dialog({ title: 'Was steckt drin?', big: true, el: h('div', 'list', t, p(`In einem Fach: Karten ${pct(K.karte / sum * 100)}, Geld ${pct(K.geld / sum * 100)}, Coins ${pct(K.coins / sum * 100)}, Boost ${pct(K.boost / sum * 100)}${sci ? `, Forschung ${pct(K.punkte / sum * 100)}` : ', Sonstiges ' + pct(K.punkte / sum * 100)}. Passt etwas gerade nicht, zum Beispiel weil kein Platz frei ist, gibt es den Wert in Geld.`), p(`Im Schnitt steckt etwa ${Math.round(L.Z.ev * 100)} % vom Grundpreis drin. Pakete sind Spaß, kein Geschäft.`), p(`Spätestens nach ${L.Z.pity} Paketen ohne Episches ist im nächsten sicher eins.`), p('Kaufst du viele hintereinander, steigt der Preis kurz und sinkt dann wieder. Ein gelagertes Paket behält seinen Wert vom Kauftag.' + (api.s().forks ? ' Nach einem Neustart ist es nur noch ein Startpaket.' : '')), p('Alles nur mit Spielgeld.', 'mute')), buttons: [{ label: 'Alles klar', kind: 'gold' }] });
  }
  function mount(el, api) {
    css(); const g = on(h('button', 'lt-guest hide', img('img/courier.webp'), h('span', '', h('b', '', 'Der Paketbote ist da'), h('span', '', 'Gratispaket annehmen'))), () => accept(api));
    const own = L.TIERS.map((T, t) => { const b = h('b'), e = on(h('button', 'lt-own', img(`img/box-${t}.webp`), h('span', '', ['Karton', 'Technik', 'Händler', 'Tresor'][t]), b), () => { if (api.s().x.loot.box.some(x => x.t == t)) show(api, t); else { api.sfx('error'); api.toast('Davon liegt gerade nichts im Lager', 'info'); } }); e.n = b; return e; });
    const all = on(h('button', 'btn gold', 'Alle öffnen'), () => show(api, 0, true)), inf = on(h('button', 'btn', svg(I.info), 'Chancen'), () => { api.sfx('tabs'); info(api); }), hd = h('p', 'small mute'), pity = h('p', 'small mute');
    let more; const rows = L.TIERS.map((T, t) => {
      const f = h('i', 'f'), b = h('b'), sm = h('small'), btn = h('button', 'btn buy', f, b, sm), tag = h('p', 'sub'); btn.setAttribute('aria-label', T.name + ' kaufen');
      on(btn, () => { const ok = api.act((s, d) => L.buy(s, d, t, api.free && api.free())); if (!ok) { api.sfx('error'); if (L.room(api.s()) < 1) api.toast('Dein Lager ist voll', 'bad'); return; } api.sfx('buy'); if (!still() && own[t].animate) own[t].animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18) rotate(-3deg)' }, { transform: 'scale(1)' }], { duration: 260 }); update(); });
      const e = h('div', 'item lt-item', img(`img/box-${t}.webp`, 'pic'), h('div', '', h('h3', '', T.name), h('p', 'sub', T.text), tag), btn); tag.textContent = `${T.slots} Fächer, ${pct(L.chance(t, 2))} episch`; tag.style.cssText = 'font-weight:600;color:var(--epic)'; return { e, f, b, sm, btn };
    });
    el.append(g, h('div', 'card', hd, h('div', 'lt-row', own), pity), h('div', 'tools', all, inf), h('div', 'list', rows.map(r => r.e), more = secret('Größere Pakete liefert der Bote später'))); hd.style.marginBottom = '8px'; pity.style.marginTop = '8px'; el.querySelector('.tools').style.cssText = 'position:static;margin:10px 0 4px'; all.style.flex = inf.style.flex = '1';
    V = { el, api, g, own, all, hd, pity, rows, more }; update();
  }
  function update() {
    if (!V) return; const s = V.api.s(), d = V.api.d(), l = s.x.loot, n = [0, 0, 0, 0], free = V.api.free && V.api.free(); for (const b of l.box) n[b.t]++;
    V.g.classList.toggle('hide', !(l.here > 0)); V.own.forEach((e, t) => { e.classList.toggle('hide', !tier(V.api, t)); e.classList.toggle('has', n[t] > 0); tx(e.n, String(n[t])); e.n.classList.toggle('hide', !n[t]); }); V.all.classList.toggle('off', !l.box.length); V.all.disabled = !l.box.length; tx(V.all, l.box.length > 1 ? `Alle ${l.box.length} öffnen` : 'Alle öffnen');
    tx(V.hd, l.box.length ? `Lager ${l.box.length}/${L.MAX}. Antippen zum Auspacken.` : 'Dein Lager ist leer. Der Paketbote kommt alle paar Minuten vorbei.'); const p = L.Z.pity - l.pity; tx(V.pity, p > 0 ? `Sicher episch spätestens in ${p + 1} Paketen` : 'Im nächsten Paket steckt sicher etwas Episches');
    V.more.classList.toggle('hide', tier(V.api, 3)); V.rows.forEach((r, t) => { const on = tier(V.api, t); r.e.classList.toggle('hide', !on); if (!on) return; const c = L.price(s, d, t), full = L.room(s) < 1, can = !full && (free || s.eur >= c), k = `scaleX(${full ? 0 : clamp(s.eur / c, 0, 1).toFixed(3)})`; r.btn.classList.toggle('can', can); r.btn.classList.toggle('no', full); if (r.k != k) r.f.style.transform = r.k = k; tx(r.b, eur(c)); { const n = r.b._t.length; r.btn.classList.toggle('mid', n > 10); r.btn.classList.toggle('m2', n > 13); r.e.classList.toggle('lp', n > 15); } const up = Math.round(l.heat[t] * L.Z.heat * 100); tx(r.sm, full ? 'Lager voll' : up ? `+${up} % gerade` : 'Kaufen'); });
  }
  const give = (api, t, n) => { api.act((s, d) => { while (n-- > 0 && L.room(s)) s.x.loot.box.push({ t, v: L.base(d, t) }); }); update(); };
  (window.MODUI = window.MODUI || []).push({
    id: 'loot', title: 'Pakete', tab: 'karten', order: 20, icon: I.box, locked: s => s.buys < 3 ? 'Kauf erst drei Karten' : false,
    mount, update, unmount() { V = null; }, badge: s => !!s.x.loot && (s.x.loot.box.length > 0 || s.x.loot.here > 0),
    onEvent(name, data, api) { if (name == 'loot:courier') courier(api); else if (name == 'loot:gone') { gone(api); api.toast('Der Paketbote ist weitergefahren', 'info'); } },
    dev: [{ label: 'Paketbote rufen', run(api) { api.act(s => L.call(s)); api.emit('loot:courier', { t: api.s().x.loot.ht }); } }, ...L.TIERS.map((T, t) => ({ label: `5 × ${T.name}`, run: api => give(api, t, 5) })), { label: 'Je ein Paket öffnen', run(api) { L.TIERS.forEach((_, t) => give(api, t, 1)); show(api, 3); } }],
  });
  window.LootUI = { show };
})();
