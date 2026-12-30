/* Tagesaufträge: Ansicht unter Mehr (am PC eigener Bereich), Meldungen und Knopf oben, wenn etwas abzuholen ist. Regeln in mod-daily.js */
(() => {
  if (typeof E == 'undefined' || !E.DAILY || !E.LOOT) return;
  const A = E.DAILY, T = E.LOOT.TIERS, h = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; if (tag == 'button') e.type = 'button'; for (const k of kids.flat()) if (k != null) e.append(k); return e; };
  const on = (e, f) => (e.addEventListener('click', f), e), tx = (e, v) => { if (e._t !== v) { e._t = v; e.textContent = v; } }, svg = d => { const s = h('span'); s.innerHTML = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`; return s.firstChild; };
  const I = { list: '<path d="M8 4H6a2 2 0 00-2 2v13a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-2M8 3h8v4H8zM8.500 14l2.500 2.500 4.500-5"/>', swap: '<path d="M4 9h15l-4-4M20 15H5l4 4"/>', ok: '<path d="M4 12.500l5 5L20 6.500"/>' };
  const CSS = `
.dy-top{display:flex;align-items:baseline;justify-content:space-between;gap:10px;padding:2px 4px 8px}.dy-top h3{font-size:20px}.dy-top span{font-size:13px;color:var(--mute);font-variant-numeric:tabular-nums;text-align:right}
.dy-a{grid-template-columns:64px minmax(0,1fr) auto}.dy-a .pic{width:64px;height:64px;background:#2b1f30;object-fit:contain;padding:2px}
.dy-bar{display:flex;align-items:center;gap:8px;margin-top:6px;font-size:13px;font-weight:600;font-variant-numeric:tabular-nums}.dy-bar .bar{flex:1;min-width:30px}.dy-bar .bar>i{transition:transform .3s}
.dy-a .sub{margin-top:3px}.dy-a.ready{box-shadow:inset 0 0 0 2px var(--gold)}.dy-a.got{background:#2f2236}.dy-a.got .pic{filter:grayscale(1) brightness(.5)}.dy-a.got h3{color:var(--mute)}.dy-a.got .bar>i{background:var(--good)}.dy-a.got .dy-bar{color:var(--mute)}
.dy-a .act{flex-direction:row;align-items:center}.dy-a .act .btn{margin:0}.dy-sw{width:44px;height:44px;border-radius:14px;display:grid;place-items:center;color:var(--mute);background:#2b1f30}.dy-sw:active{color:var(--gold)}
.dy-ok{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:var(--good);color:#10300f}
.dy-note{padding:8px 4px 0;font-size:13px;color:var(--mute)}
.dy-week{margin-top:14px}.dy-week>p{margin-top:5px;font-size:14px;color:var(--mute);line-height:1.35}
.dy-row{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px;margin:12px 0}
.dy-d{position:relative;background:#2b1f30;border-radius:12px;padding:6px 2px 5px;text-align:center;font-size:13px;line-height:1.2;color:var(--mute);font-variant-numeric:tabular-nums}.dy-d img{display:block;width:100%;max-width:58px;aspect-ratio:1;margin:0 auto 3px;object-fit:contain}
.dy-d.now{background:#543f5d;color:var(--ink);font-weight:600;box-shadow:inset 0 0 0 2px var(--gold)}.dy-d.was img{filter:grayscale(1) brightness(.45)}.dy-d.dark img{filter:brightness(0) opacity(.55)}.dy-d.dark::before{content:"?";position:absolute;left:0;right:0;top:12px;z-index:1;font:400 22px/1 var(--num);color:var(--mute)}
.dy-d .ic{position:absolute;left:50%;top:14px;width:26px;height:26px;margin-left:-13px;color:var(--good);stroke-width:3.4;display:none}.dy-d.was .ic{display:block}
.dy-week .btn{margin:0 0 4px}
html.pc .dy-top h3{font-size:24px}html.pc .dy-top span,html.pc .dy-bar,html.pc .dy-note{font-size:15px}html.pc .dy-a{grid-template-columns:78px minmax(0,1fr) auto;padding:12px}html.pc .dy-a .pic{width:78px;height:78px}html.pc .dy-a h3{font-size:19px}html.pc .dy-a .sub{font-size:14px}html.pc .dy-week>p{font-size:15px}html.pc .dy-d{font-size:14px}html.pc .dy-sw:hover{color:var(--gold)}
`;
  const css = () => { if (!document.getElementById('dy-css')) { const s = h('style'); s.id = 'dy-css'; s.textContent = CSS; document.head.append(s); } };
  const dur = t => { const m = Math.ceil(t / 60), a = Math.floor(m / 60); return a ? `${a} Std. ${m % 60} Min.` : m > 1 ? `${m} Minuten` : 'einer Minute'; }, tage = n => n == 1 ? '1 Tag' : `${E.fmt(n)} Tage`;
  const known = (api, t) => { const f = window.LootUI?.tier; return !f || f(api, t); }; // größere Pakete bleiben dunkel, bis es sie im Spiel gibt
  const open = s => A.state(s).l.filter(q => A.full(q) && !q.got).length + (A.done(s) && !A.state(s).bon ? 1 : 0); // so viel liegt zum Abholen bereit

  let V = null;
  function claim(api, i) {
    let r; api.act((s, d) => { r = A.claim(s, d, i); }); if (!r) return; api.sfx(i == 'bonus' ? 'tag_bonus' : 'tag_holen'); update(); chip(api);
    if (r.e) return api.toast(`Dein Lager ist voll. Dafür gibt es ${E.fmt(r.e)} €`, 'info'); window.LootUI?.show(api, r.t);
  }
  function swap(api, i) { let ok; api.act((s, d) => { ok = A.swap(s, d, i); }); if (!ok) { api.sfx('error'); return api.toast('Gerade gibt es keinen passenden Ersatz', 'info'); } api.sfx('tag_tausch'); update(); const e = V?.rows[i].e; if (e?.animate) e.animate([{ transform: 'rotateX(80deg)', opacity: .3 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'ease-out' }); }
  function mount(el, api) {
    css(); const rows = [0, 1, 2].map(i => {
      const im = h('img', 'pic'), t = h('h3'), sub = h('p', 'sub'), f = h('i'), n = h('span'), act = h('div', 'act'), get = on(h('button', 'btn gold', 'Abholen'), () => claim(api, i)), go = on(h('button', 'btn', 'Los'), () => { const g = A.BY[A.state(api.s()).l[i]?.id]?.go; if (g) api.open(g[0], g[1]); }), sw = on(h('button', 'dy-sw', svg(I.swap)), () => swap(api, i)), ok = h('span', 'dy-ok', svg(I.ok));
      im.alt = ''; im.draggable = false; sw.title = 'Gegen einen anderen Auftrag tauschen'; act.append(sw, go, get, ok); return { e: h('div', 'item dy-a', im, h('div', '', t, h('div', 'dy-bar', h('div', 'bar', f), n), sub), act), im, t, sub, f, n, act, get, go, sw, ok };
    });
    const left = h('span'), note = h('p', 'dy-note'), st = h('h3'), sx = h('p'), days = A.Z.week.map((t, i) => { const im = h('img'); im.alt = ''; im.src = `img/box-${t}.webp`; return { t, e: h('div', 'dy-d', im, svg(I.ok), h('span', '', `Tag ${i + 1}`)) }; }), bonus = on(h('button', 'btn wide'), () => claim(api, 'bonus'));
    el.append(h('div', 'dy-top', h('h3', '', 'Heute'), left), h('div', 'list', rows.map(r => r.e)), note, h('div', 'card dy-week', st, sx, h('div', 'dy-row', days.map(d => d.e)), bonus)); V = { api, rows, left, note, st, sx, days, bonus }; update();
  }
  function update() {
    if (!V) return; const { api } = V, s = api.s(), x = A.state(s), vis = (e, v) => e.classList.toggle('hide', !v); tx(V.left, `Neue Aufträge in ${dur(A.left())}`);
    V.rows.forEach((r, i) => {
      const q = x.l[i]; vis(r.e, q); if (!q) return; const a = A.BY[q.id], t = A.prize(s, i), full = A.full(q), num = v => E.fmt(Math.floor(v)); if (r.im._s !== t) { r.im._s = t; r.im.src = `img/box-${t}.webp`; r.im.title = T[t].name; }
      tx(r.t, a.name(q.n)); tx(r.sub, q.got ? 'Erledigt' : full ? `Belohnung: ${T[t].name}` : a.tip); tx(r.n, a.eur ? `${Math.floor(q.p / q.n * 100)} %` : `${num(q.p)} von ${num(q.n)}`); const k = `scaleX(${(q.p / q.n).toFixed(3)})`; if (r.f._k !== k) r.f.style.transform = r.f._k = k;
      r.e.classList.toggle('ready', full && !q.got); r.e.classList.toggle('got', !!q.got); vis(r.get, full && !q.got); vis(r.go, !full && !!a.go); vis(r.sw, !full && !x.sw); vis(r.ok, q.got); r.get.setAttribute('aria-label', `${T[t].name} abholen: ${a.name(q.n)}`); r.sw.setAttribute('aria-label', `Auftrag tauschen: ${a.name(q.n)}`);
    });
    tx(V.note, x.l.every(q => A.full(q)) ? 'Für heute ist alles geschafft.' : x.sw ? 'Getauscht hast du heute schon.' : 'Einen Auftrag darfst du heute gegen einen anderen tauschen.');
    const n = A.streak(s), heute = x.fin == x.day, at = heute ? (n - 1) % 7 : n % 7, t = A.bonus(s), rest = x.l.filter(q => !A.full(q)).length; tx(V.st, n ? `Serie: ${tage(n)}` : 'Tagesbonus und Serie');
    tx(V.sx, `Schaffst du alle drei Aufträge, gibt es ein Paket dazu. Mit jedem Tag in Folge wächst die Serie, nach einem ausgelassenen Tag beginnt sie von vorn.${x.best > 1 && x.best > n ? ` Deine längste: ${tage(x.best)}.` : ''}`);
    V.days.forEach((d, i) => { const c = d.e.classList; c.toggle('was', i < at || i == at && heute && !!x.bon); c.toggle('now', i == at); c.toggle('dark', !known(api, d.t)); });
    const can = heute && !x.bon; V.bonus.classList.toggle('gold', can); V.bonus.disabled = !can; tx(V.bonus, can ? `${T[t].name} abholen` : x.bon ? 'Tagesbonus abgeholt' : `Noch ${rest} ${rest == 1 ? 'Auftrag' : 'Aufträge'} bis zum Tagesbonus`);
  }
  function chip(api) { const s = api.s(), n = A.isOpen(s) ? open(s) : 0; api.chip('daily', n ? { text: n > 1 ? `${n} Belohnungen abholen` : 'Belohnung abholen', icon: I.list, kind: 'boost', onTap: () => api.open('mehr', 'daily') } : null); }

  (window.MODUI = window.MODUI || []).push({
    id: 'daily', title: 'Tagesaufträge', tab: 'mehr', order: 5, icon: I.list, locked: s => A.isOpen(s) ? false : 'Nach dem ersten Umzug',
    mount, update, unmount() { V = null; }, badge: s => A.isOpen(s) && open(s) > 0, init: chip,
    onEvent(name, x, api) {
      if (name == 'daily:ready') { const q = A.state(api.s()).l[x.i]; api.sfx('tag_fertig'); if (q && !A.done(api.s())) api.toast(`Tagesauftrag geschafft: ${A.BY[q.id].name(q.n)}`, 'good'); }
      else if (name == 'daily:all') { api.sfx('tag_alle'); api.toast(x.streak > 1 ? `Tagesbonus bereit, ${x.streak}. Tag in Folge` : 'Alle Tagesaufträge geschafft', 'big'); }
      else if (name == 'daily:new') { if (!x.erst) api.toast(x.got.length ? `Neue Tagesaufträge. ${x.got.length == 1 ? 'Ein Paket' : x.got.length + ' Pakete'} von gestern ${x.got.length == 1 ? 'liegt' : 'liegen'} im Lager` : 'Neue Tagesaufträge sind da', 'info'); }
      else if (name != 'start' && name != 'state') return; chip(api); if (V) update();
    },
    dev: [{ label: 'Tagesaufträge erfüllen', run(api) { api.act(s => { for (const q of A.state(s).l) q.c = -Infinity; A.sync(s, (n, x) => api.emit(n, x)); }); if (V) update(); } }, { label: 'Nächster Tag', run(api) { api.act(s => { const y = A.state(s); y.day--; y.fin = Math.max(0, y.fin - 1); }); } }, { label: 'Serie auf 6 Tage', run(api) { api.act(s => { const y = A.state(s); if (y.fin != y.day) { y.streak = 6; y.fin = y.day - 1; } else y.streak = 6; }); if (V) update(); } }],
  });
})();
