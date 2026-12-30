/* Forschungsbaum: Oberfläche. Regeln und Texte in mod-research.js (Research). */
(() => {
  const R = window.Research; if (!R) return;
  const CSS = `
.rs{--e:#6fd3ff;--t:#7ee07a;--l:#ff9a5a;--x:#c58bff;position:relative;font-variant-numeric:tabular-nums}
.rs-top{position:sticky;top:-2px;z-index:4;background:var(--panel);display:flex;align-items:center;gap:10px;padding:4px 2px 8px}
.rs-top .rs-fl{flex:none;width:40px;height:40px;border-radius:12px;background:var(--panel2);display:grid;place-items:center;color:var(--epic)}
.rs-top>div{flex:1;min-width:0}.rs-top b{display:block;font:400 24px/1.05 var(--num)}.rs-top small{display:block;font-size:13px;color:var(--mute)}
.rs-top .btn{font-size:14px;margin:0}
.rs-heads{display:grid;grid-template-columns:repeat(3,1fr);margin:0 auto;text-align:center;font:400 17px/1.2 var(--num)}
.rs-heads small{display:block;font:500 13px/1.3 var(--txt);color:var(--mute)}
.rs-tree{position:relative;margin:4px auto 0}
.rs-tree svg.rs-ln{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}
.rs-ln path{fill:none;stroke:#4a3852;stroke-width:4;stroke-linecap:round}
.rs-ln path.half{stroke:var(--c);opacity:.42;stroke-dasharray:1 9}
.rs-ln path.lit{stroke:var(--c);opacity:1}
.rs-ln path.halo{stroke:var(--c);stroke-width:12;opacity:0}.rs-ln path.halo.lit{opacity:.2}
.rs-ln path.draw{animation:rs-draw .7s ease-out}
.rs-n{position:absolute;width:60px;height:60px;margin:-30px 0 0 -30px;border-radius:50%;background:#33243a;color:#8f7a96;display:grid;place-items:center;box-shadow:inset 0 0 0 3px #4a3852,0 4px 0 #1a1020;transition:transform .12s}
.rs-n::before{content:"";position:absolute;inset:-4px}
.rs-n .ic{width:28px;height:28px}
.rs-n:active{transform:scale(.94)}
.rs-n.open{color:var(--c);box-shadow:inset 0 0 0 3px var(--c),0 4px 0 #1a1020}
.rs-n.can{background:#4a3852;animation:rs-can 1.7s infinite}
.rs-n.got{background:var(--c);color:#1d1420;box-shadow:inset 0 0 0 3px #ffffff59,0 4px 0 #1a1020,0 0 20px -2px var(--c)}
.rs-n.out{opacity:.45}.rs-n.fog{color:#6b5674;font:400 24px var(--num)}.rs-n.fog i{display:none}
.rs-n.sel{outline:3px solid var(--ink);outline-offset:3px}
.rs-n.end{width:74px;height:74px;margin:-37px 0 0 -37px;border-radius:24px}.rs-n.end .ic{width:36px;height:36px}
.rs-n i{position:absolute;left:50%;bottom:-8px;transform:translateX(-50%);min-width:30px;padding:1px 7px;border-radius:9px;background:var(--bg);color:var(--mute);font:600 13px/1.35 var(--txt);text-align:center;font-style:normal}
.rs-n.can i{background:var(--c);color:#1d1420}.rs-n.got i{display:none}
.rs-n.best{outline:3px solid var(--good);outline-offset:3px}.rs-n.best::after{content:"Beste Wahl";position:absolute;left:50%;top:-17px;transform:translateX(-50%);padding:3px 7px;border-radius:8px;background:var(--good);color:#10300f;font:600 12px/1 var(--txt);white-space:nowrap;z-index:2}.rs-n.best.sel{outline-color:var(--ink)}
.rs-n.pop{animation:rs-pop .6s cubic-bezier(.2,1.6,.4,1)}
.rs-n.pop::after{content:"";position:absolute;inset:0;border-radius:inherit;box-shadow:0 0 0 4px var(--c);animation:rs-ring .8s ease-out forwards}
.rs-sp{position:absolute;width:8px;height:8px;margin:-4px;border-radius:50%;background:var(--c);pointer-events:none;animation:rs-fly .8s cubic-bezier(.1,.7,.4,1) forwards}
.rs-card{position:sticky;bottom:-10px;z-index:5;margin:18px -4px 0;background:var(--ink);color:#2b1f30;border-radius:20px;padding:12px;display:grid;grid-template-columns:1fr auto;gap:2px 12px;align-items:center;box-shadow:0 -6px 22px #0008}
.rs-card h3{font-size:19px}.rs-card h3 small{font:600 13px/1 var(--txt);opacity:.75;white-space:nowrap}
.rs-card p{grid-column:1;font-weight:600;font-size:15px;line-height:1.25}.rs-card em{grid-column:1/-1;font-style:normal;font-size:13px;color:#5d4a63}
.rs-card .btn{grid-column:2;grid-row:1/3;margin:0 0 4px;flex-direction:column;gap:0;min-width:112px;min-height:52px;background:#d9ccd6;color:#5d4a63;box-shadow:0 4px 0 #a897a6}
.rs-card .btn b{font:400 17px/1.15 var(--num)}.rs-card .btn small{font-size:13px}
.rs-card .btn.gold{background:var(--gold);color:#3a2205;box-shadow:0 4px 0 var(--gold2)}
/* halb offenes Blatt: Karte klein, damit der Baum sichtbar bleibt */
.rs.low .rs-top{position:relative;top:0}.rs.low .rs-card{padding:8px 10px;border-radius:16px;column-gap:8px}.rs.low .rs-card em,.rs.low .rs-card h3 small{display:none}.rs.low .rs-card h3{font-size:17px}.rs.low .rs-card p{font-size:13px}.rs.low .rs-card .btn{min-height:46px;min-width:100px;padding:4px 10px}
@keyframes rs-can{50%{box-shadow:inset 0 0 0 3px var(--c),0 4px 0 #1a1020,0 0 0 5px color-mix(in srgb,var(--c) 30%,transparent)}}
@keyframes rs-pop{0%{transform:scale(.6)}45%{transform:scale(1.25)}100%{transform:none}}
@keyframes rs-ring{to{transform:scale(2);opacity:0}}
@keyframes rs-fly{to{transform:translate(var(--dx),var(--dy)) scale(.2);opacity:0}}
@keyframes rs-draw{from{stroke-dasharray:0 400}to{stroke-dasharray:400 0}}
`;
  const IC = { // Inhalt von 24er-SVGs, Striche
    e0: '<path d="M13 2L5 13h6l-1 9 8-12h-6z"/>', e1: '<circle cx="12" cy="12" r="2"/><path d="M12 10c-1-4 0-7 3-7s3 4-1 7M14 12c4-1 7 0 7 3s-4 3-7-1M12 14c1 4 0 7-3 7s-3-4 1-7M10 12c-4 1-7 0-7-3s4-3 7 1"/>', e2: '<path d="M3 11l9-8 9 8M6 9v11h12V9M9 15h6"/>',
    e3: '<path d="M7 4c-3 3 3 5 0 8M12 4c-3 3 3 5 0 8M17 4c-3 3 3 5 0 8M4 17h16M6 21h12"/>', e4: '<path d="M6 16V11a6 6 0 0112 0v5l2 2H4zM10 21h4M12 2v2"/>', e5: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M6 6l1 1M17 17l1 1M18 6l-1 1M6 18l1-1"/>',
    e6: '<path d="M12 3c4 5 6 8 6 11a6 6 0 01-12 0c0-3 2-6 6-11zM9 14a3 3 0 003 3"/>', e7: '<path d="M20 14A8 8 0 1110 4a7 7 0 0010 10zM15 4h4l-4 5h4"/>', e8: '<path d="M12 12c-2-3-4-4-6-4a4 4 0 000 8c4 0 8-8 12-8a4 4 0 010 8c-2 0-4-1-6-4z"/>',
    t0: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V4h8v3M3 13h18"/>', t1: '<path d="M4 4l4 5h8l4-5v9l-8 8-8-8zM9 14h.1M15 14h.1"/>', t2: '<path d="M4 5h16v11h-9l-5 4v-4H4zM8 9h8M8 12h5"/>',
    t3: '<circle cx="12" cy="10" r="7"/><path d="M7 21h10M9 17l-1 4M15 17l1 4M9 9c1-2 2-2 3-2"/>', t4: '<path d="M4 13c4 0 5-7 10-7a4 4 0 014 4l3 1-3 2c0 4-3 6-7 6-3 0-6-2-7-6zM15 10h.1M10 19v3"/>', t5: '<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 8V4M9 13h.1M15 13h.1M10 16h4M2 12v4M22 12v4"/>',
    t6: '<path d="M3 9h11a3 3 0 10-3-3M3 14h15a3 3 0 11-3 3M3 19h7"/>', t7: '<path d="M12 21C5 16 3 12 3 9a4.500 4.500 0 019-1 4.500 4.500 0 019 1c0 3-2 7-9 12z"/>', t8: '<path d="M3 18l1-11 5 5 3-8 3 8 5-5 1 11zM4 21h16"/>',
    l0: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/>', l1: '<path d="M7 11v9H3v-9zM7 11l4-8c2 0 3 1 3 3v4h5a2 2 0 012 2l-2 7a2 2 0 01-2 1H7"/>', l2: '<path d="M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9"/>',
    l3: '<rect x="3" y="7" width="18" height="9" rx="1"/><path d="M7 10v3M11 10v3M15 10v3M6 16v3M10 16v3M14 16v3M18 16v3"/>', l4: '<path d="M4 8h16l-3 11H7zM8 4c-1 1 1 2 0 4M12 3c-1 2 1 3 0 5M16 4c-1 1 1 2 0 4"/>', l5: '<path d="M12 12c-5-1-6-7-3-8 2-1 3 1 3 3 0-2 1-4 3-3 3 1 2 7-3 8zM12 12c1 5 7 6 8 3 1-2-1-3-3-3M12 12c-1 5-7 6-8 3-1-2 1-3 3-3M12 12v10"/>',
    l6: '<path d="M12 2c1 4 6 6 6 12a6 6 0 01-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-2 1-5 1-9z"/>', l7: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6M12 2v3"/>', l8: '<circle cx="12" cy="12" r="3"/><ellipse cx="12" cy="12" rx="10" ry="4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)"/>',
    x0: '<path d="M8 3v5M16 3v5M5 8h14v3a7 7 0 01-14 0zM12 18v4"/>', x1: '<path d="M3 17l5-6 4 3 8-9M15 5h5v5M3 21h18"/>', x2: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 14l6-6M9 8h.1M15 14h.1"/>', x3: '<path d="M4 10v4h4l9 5V5L8 10zM20 9v6M9 14l1 6"/>' };
  const FL = '<path d="M9 3h6M10 3v6L4 19a1.500 1.500 0 001 2h14a1.500 1.500 0 001-2l-6-10V3M7 15h10"/>';
  const ic = p => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
  const col = n => n.b < 0 ? 'var(--x)' : `var(--${R.BRANCH[n.b].id})`;
  // Lage: Zeilenhöhe je Tiefe, seitlicher Versatz bei Gabelungen
  const Y = [40, 122, 166, 250, 402, 446, 530, 676, 772], DX = [0, -26, 26, 0, -26, 26, 0, 0, 0], YX = [326, 604], H = 830;
  const pos = (n, w) => n.b < 0 ? [w * (n.side + 1), YX[n.row]] : [w * (n.b + .5) + DX[n.k], Y[n.k]];

  let api, root, el = {}, nodes = {}, lines = [], vis = {}, sel = null,
    all = () => !!(api.reveal && api.reveal()), clear = (x, n) => !!x.got[n.id] || R.ready(x, n) || !!R.rival(x, n) && [...n.any, ...n.req].some(q => x.got[q]) || all(), step = (x, n) => clear(x, n) || [...n.any, ...n.req].some(q => x.got[q] || R.ready(x, R.by[q]));
  let ro, last = '', wNow = 0, timers = [];
  const style = () => { if (!document.getElementById('rs-style')) { const s = document.createElement('style'); s.id = 'rs-style'; s.textContent = CSS; document.head.append(s); } };
  const X = () => api.s().x.research, tx = (e, t) => { if (e._t !== t) e.textContent = e._t = t; };
  const nf = v => v < 100 ? (Math.floor(v * 10) / 10).toFixed(1).replace('.', ',') : api.fmt(Math.floor(v));

  function mount(target, a) {
    unmount(); api = a; style(); root = document.createElement('div'); root.className = 'rs';
    root.innerHTML = `<div class="rs-top"><span class="rs-fl">${ic(FL)}</span><div><b data-e="p"></b><small data-e="r"></small></div><button class="btn ghost" data-a="re" data-e="re">Umlernen</button></div>
<div class="rs-heads" data-e="heads">${R.BRANCH.map(b => `<div style="color:${b.color}">${b.name}<small data-e="h${b.id}"></small></div>`).join('')}</div>
<div class="rs-tree" data-e="tree"><svg class="rs-ln" data-e="svg" aria-hidden="true"></svg></div>
<div class="rs-card" data-e="card" aria-live="polite"><h3><span data-e="cn"></span> <small data-e="cb"></small></h3><p data-e="ci"></p><button class="btn" data-a="buy" data-e="buy"><b data-e="bt"></b><small data-e="bs"></small></button><em data-e="ct"></em></div>`;
    el = {}; root.querySelectorAll('[data-e]').forEach(n => el[n.dataset.e] = n); nodes = {}; lines = [];
    const g = (cls, c, d) => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.style.setProperty('--c', c); if (cls) p.setAttribute('class', cls); el.svg.append(p); return p; };
    for (const n of R.NODES) for (const q of [...n.any, ...n.req]) lines.push({ from: R.by[q], to: n, halo: g('halo', col(n)), p: g('', col(n)) });
    for (const n of R.NODES) { const b = document.createElement('button'); b.className = 'rs-n' + (n.end ? ' end' : ''); b.dataset.n = n.id; b.style.setProperty('--c', col(n)); b.innerHTML = ic(IC[n.id]) + '<i></i>'; b.setAttribute('aria-label', n.name); b.c = b.lastChild; el.tree.append(b); nodes[n.id] = b; }
    root.addEventListener('click', click); target.append(root); wNow = 0; layout(); last = '';
    if (window.ResizeObserver) { ro = new ResizeObserver(layout); ro.observe(root); const v = root.closest('.view'); if (v) ro.observe(v); }
    if (!sel) { const x = X(), o = R.NODES.filter(n => R.ready(x, n)); sel = (o[0] || R.NODES[0]).id; } update();
  }
  function unmount() { if (!root) return; ro?.disconnect(); timers.forEach(clearTimeout); timers = []; root.remove(); root = null; }
  function layout() {
    if (!root) return; const v = root.closest('.view'); root.classList.toggle('low', !!v && v.clientHeight > 0 && v.clientHeight < 380); const W = Math.min(480, root.clientWidth); if (!W || W == wNow) return; wNow = W; const w = W / 3; el.tree.style.width = el.heads.style.width = W + 'px'; el.svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    for (const n of R.NODES) { const [x, y] = pos(n, w); nodes[n.id].style.left = x + 'px'; nodes[n.id].style.top = y + 'px'; }
    for (const l of lines) { const [a, b] = pos(l.from, w), [c, d] = pos(l.to, w), m = (b + d) / 2, s = `M${a} ${b}C${a} ${m} ${c} ${m} ${c} ${d}`; l.p.setAttribute('d', s); l.halo.setAttribute('d', s); }
  }
  function update() {
    if (!root) return; const s = api.s(), d = api.d(), x = X(); if (!x) return; if (!wNow) layout();
    tx(el.p, nf(x.p) + ' Punkte'); tx(el.r, `+${(((d.research?.sec) || 0) * 60).toFixed(1).replace('.', ',')} je Minute, dazu Blöcke`);
    const t = E.tipp.best('research', s, d, { free: !!(api.free && api.free()) })?.k; for (const n of R.NODES) nodes[n.id].classList.toggle('best', n.id == t);
    const k = Object.keys(x.got).join() + '|' + R.NODES.filter(n => R.ready(x, n) && x.p >= R.costOf(x, n)).map(n => n.id).join() + '|' + sel + x.re;
    if (k != last) {
      last = k; let low = 0; for (const n of R.NODES) { const s1 = step(x, n), c1 = clear(x, n); vis[n.id] = s1; nodes[n.id].style.display = s1 ? '' : 'none'; if (s1) low = Math.max(low, pos(n, 1)[1]); if (nodes[n.id]._c1 !== c1) { nodes[n.id]._c1 = c1; nodes[n.id].firstChild.outerHTML = c1 ? ic(IC[n.id]) : '<span>?</span>'; nodes[n.id].classList.toggle('fog', !c1); nodes[n.id].setAttribute('aria-label', c1 ? n.name : 'Noch unbekannt'); } }
      el.tree.style.height = Math.min(H, low + 58) + 'px'; el.svg.style.height = H + 'px'; for (const l of lines) l.p.style.display = l.halo.style.display = vis[l.from.id] && vis[l.to.id] ? '' : 'none';
      for (const n of R.NODES) { const b = nodes[n.id], got = !!x.got[n.id], op = R.ready(x, n), can = op && x.p >= R.costOf(x, n); b.classList.toggle('got', got); b.classList.toggle('open', op); b.classList.toggle('can', can); b.classList.toggle('sel', sel == n.id); b.classList.toggle('out', !got && !!R.rival(x, n)); tx(b.c, String(R.costOf(x, n))); b.setAttribute('aria-pressed', sel == n.id); }
      for (const l of lines) { const a = !!x.got[l.from.id], b = !!x.got[l.to.id]; for (const p of [l.p, l.halo]) { p.classList.toggle('lit', a && b); p.classList.toggle('half', a && !b && p == l.p && !R.rival(x, l.to)); } }
      R.BRANCH.forEach((b, i) => tx(el['h' + b.id], R.NODES.filter(n => n.b == i && x.got[n.id]).length + ' erforscht')); el.re.classList.toggle('off', !!x.re || !R.count(x)); tx(el.re, x.re ? 'Umgelernt' : 'Umlernen');
    }
    card(s, x, d);
  }
  function card(s, x, d) {
    if (!clear(x, R.by[sel])) { tx(el.cn, '???'); tx(el.cb, ''); tx(el.ci, 'Was das wohl wird?'); tx(el.ct, 'Erforsche erst, was davor liegt.'); tx(el.bt, 'Gesperrt'); tx(el.bs, ' '); el.buy.classList.remove('gold'); el.buy.setAttribute('aria-disabled', true); return; }
    const n = R.by[sel], c = R.costOf(x, n), got = x.got[sel], riv = R.rival(x, n), op = R.ready(x, n), can = op && x.p >= c, names = q => q.map(i => R.by[i].name);
    tx(el.cn, n.name); tx(el.cb, n.b < 0 ? 'Querverbindung' : n.end ? 'Meisterstück' : R.BRANCH[n.b].name); tx(el.ci, n.info);
    const sec = d.research?.sec || 0, miss = Math.ceil((c - x.p) / Math.max(1e-6, sec) / 60);
    tx(el.ct, got ? n.text : riv ? `Ausgeschlossen, du hast dich für ${riv.name} entschieden.` : op ? n.end ? `${n.text} Schließt die anderen beiden Meisterstücke aus.` : n.text : n.req.length ? `Braucht ${names(n.req).join(' und ')}.` : `Braucht ${names(n.any).join(' oder ')}.`);
    tx(el.bt, got ? 'Erforscht' : riv ? 'Gesperrt' : 'Erforschen'); tx(el.bs, got ? 'bis zum Neustart' : riv ? 'dieser Durchgang' : can || !op ? `${c} Punkte` : miss < 100 ? `in ${miss} min` : `${c} Punkte`); el.buy.classList.toggle('gold', !!can); el.buy.setAttribute('aria-disabled', !can);
  }
  function click(e) {
    const b = e.target.closest('button'); if (!b) return; const x = X();
    if (b.dataset.n) { sel = b.dataset.n; api.sfx('fo_wahl'); update(); return reveal(b); }
    if (b.dataset.a == 'buy') {
      const n = R.by[sel]; if (x.got[sel]) return; if (!api.act(() => R.buy(api.s(), sel))) { api.sfx('error'); return api.toast(!R.ready(x, n) ? el.ct.textContent : 'Dafür fehlen noch Forschungspunkte.', 'info'); }
      api.sfx(n.end ? 'fo_ende' : 'fo_kauf'); update(); party(n); api.emit('research:done', { id: n.id, name: n.name, end: n.end }); if (n.end) api.banner({ title: n.name + ' erforscht', text: n.info, kind: 'good', icon: IC[n.id] }); return;
    }
    if (b.dataset.a == 're') {
      if (x.re) return api.toast('Umlernen geht einmal pro Durchgang. Das war es schon.', 'info'); if (!R.count(x)) return api.toast('Du hast noch nichts zu vergessen.', 'info');
      api.dialog({ title: 'Alles nochmal lernen?', text: `Du bekommst ${api.fmt(x.sp)} Punkte zurück und verteilst sie neu. Das geht nur einmal bis zum Neustart.`, buttons: [{ label: 'Lieber nicht' }, { label: 'Umlernen', kind: 'gold', run() { api.act(() => R.relearn(api.s())); sel = 'e0'; api.sfx('umlernen'); update(); } }] });
    }
  }
  function reveal(b) { // angetippter Knoten darf nicht unter der Karte verschwinden
    const v = root.closest('.view'); if (!v) return; const r = b.getBoundingClientRect(), over = r.bottom + 14 - el.card.getBoundingClientRect().top; if (over > 0 && el.card.getBoundingClientRect().bottom > r.top) v.scrollBy({ top: over, behavior: 'smooth' });
  }
  function party(n) { // Linie zeichnet sich, Knoten springt, Funken fliegen
    if (!root) return; const b = nodes[n.id]; b.classList.remove('pop'); b.offsetWidth; b.classList.add('pop'); const mine = lines.filter(l => l.to == n && X().got[l.from.id]); mine.forEach(l => l.p.classList.add('draw'));
    const f = document.createDocumentFragment(), sp = []; for (let i = 0; i < (n.end ? 22 : 12); i++) { const a = Math.random() * 6.28, r = 50 + Math.random() * (n.end ? 90 : 40), q = document.createElement('span'); q.className = 'rs-sp'; q.style.cssText = `left:${b.style.left};top:${b.style.top};--c:${col(n)};--dx:${Math.cos(a) * r | 0}px;--dy:${Math.sin(a) * r | 0}px`; f.append(q); sp.push(q); }
    el.tree.append(f); timers.push(setTimeout(() => { sp.forEach(q => q.remove()); b.classList.remove('pop'); mine.forEach(l => l.p.classList.remove('draw')); }, 850));
  }
  const give = (api, v) => api.act(s => { if (s.maxLoc < R.Z.loc) s.maxLoc = R.Z.loc; R.add(s, v); });
  (window.MODUI = window.MODUI || []).push({
    id: 'research', title: 'Forschung', tab: 'upgrades', icon: FL, order: 5,
    locked: s => R.on(s) ? false : 'Später', mount, update, unmount,
    badge: s => { const x = s.x.research; return !!x && R.on(s) && R.NODES.some(n => R.ready(x, n) && x.p >= R.costOf(x, n)); },
    onEvent(name, data, api) { if (name == 'block' && data?.r) R.block(api.s(), api.d(), data.r); }, // seltene Blöcke bringen Zusatzpunkte
    dev: [{ label: '+100 Forschungspunkte', run: a => give(a, 100) }, { label: '+5000 Forschungspunkte', run: a => give(a, 5000) }, { label: 'Ganzen Baum erforschen', run: a => a.act(s => { if (s.maxLoc < R.Z.loc) s.maxLoc = R.Z.loc; for (let i = 0; i < 12; i++) for (const n of R.NODES) R.buy(s, n.id, true); }) }, { label: 'Baum zurücksetzen', run: a => a.act(s => { s.x.research = { ...R.fresh(), p: s.x.research.p + s.x.research.sp }; }) }],
  });
})();
