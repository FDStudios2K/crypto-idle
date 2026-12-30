/* Mein Coin: Oberfläche. Regeln in mod-token.js (Token). Namen des Spielers kommen nur als textContent auf die Seite. */
(() => {
  const T = window.Token; if (!T) return;
  const CSS = `
.tk{display:flex;flex-direction:column;gap:10px;font-variant-numeric:tabular-nums}
.tk-coin{flex:none;display:grid;place-items:center;width:52px;height:52px;border-radius:50%;background:var(--c);color:#1d1420;box-shadow:inset 0 0 0 3px #ffffff59,0 3px 0 #0006}
.tk-coin .ic{width:28px;height:28px}
.tk-coin.xl{width:80px;height:80px;box-shadow:inset 0 0 0 5px #ffffff59,0 6px 0 #0006}.tk-coin.xl .ic{width:44px;height:44px}
.tk-coin.dead{filter:grayscale(.9) brightness(.7);transform:rotate(-14deg)}
.tk-h{display:flex;gap:12px;align-items:center}.tk-h>div{flex:1;min-width:0}.tk-h h3{font-size:21px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tk-h .r{flex:none;text-align:right}.tk-h .r b{display:block;font:400 21px/1.15 var(--num);white-space:nowrap}
.tk-ch{height:150px;margin:8px -12px 0;position:relative}.tk-ch canvas{position:absolute;inset:0;width:100%;height:100%}
.tk-st{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-top:8px}.tk-st div{min-width:0}.tk-st div:first-child{grid-column:1/-1;display:flex;justify-content:space-between;align-items:baseline;gap:8px}.tk-st small{display:block;font-size:13px;color:var(--mute)}.tk-st b{font:400 17px/1.2 var(--num);white-space:nowrap}
.tk-m{display:grid;grid-template-columns:92px 1fr 34px;gap:8px;align-items:center;font-size:14px;font-weight:500;min-height:26px}.tk-m b{font:400 16px var(--num);text-align:right}
.tk-m .bar{height:12px}.tk-m .bar>i{transition:transform .35s}
.tk-as{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.tk-a{position:relative;overflow:hidden;background:var(--panel2);border-radius:16px;box-shadow:0 4px 0 #1a1020;margin-bottom:4px;padding:10px;min-height:92px;text-align:left;display:flex;flex-direction:column;gap:2px;transition:transform .06s}
.tk-a:active{transform:translateY(3px)}.tk-a>*{position:relative}.tk-a>.f{position:absolute;inset:0;background:#5b4630;transform-origin:left;transform:scaleX(0)}
.tk-a h4{margin:0;font:400 16px/1.15 var(--num)}.tk-a small{font-size:13px;color:var(--mute);line-height:1.25;flex:1}.tk-a b{font-weight:600;font-size:14px;color:var(--gold)}
.tk-a.no b,.tk-a.no h4{color:var(--mute)}
.tk-log{display:flex;flex-direction:column;gap:6px;font-size:14px}.tk-log div{display:flex;gap:8px;align-items:baseline}.tk-log div::before{content:"";flex:none;width:8px;height:8px;border-radius:50%;background:var(--good)}.tk-log div.d::before{background:var(--bad)}
.tk-warn{display:flex;gap:10px;align-items:center;background:var(--bad);color:#3b0d0d;border-radius:16px;padding:10px 12px;font-size:14px;font-weight:500;line-height:1.3}.tk-warn b{display:block;font:400 17px/1.15 var(--num)}
.tk-exit{display:grid;grid-template-columns:1fr 1fr;gap:10px}.tk-exit .btn{flex-direction:column;gap:1px;min-height:60px;margin:0 0 4px;padding:8px 6px}.tk-exit .btn{white-space:normal}.tk-exit b{font:400 18px/1.15 var(--num)}.tk-exit small{font-size:13px;font-weight:500}.tk-exit .btn:not(.bad):not(.off){background:#543f5d}
.tk-note{font-size:13px;color:var(--mute);text-align:center;line-height:1.35}
.tk-pv{display:flex;flex-direction:column;align-items:center;gap:8px;padding:8px 0 2px}.tk-pv h3{font-size:24px;min-height:27px}
.tk-f{display:grid;grid-template-columns:1fr 104px;gap:8px}.tk-f label,.tk-lb{font-size:13px;color:var(--mute);display:block}.tk-f input{margin-top:4px;user-select:text;-webkit-user-select:text}.tk-f input[data-e=tic]{text-transform:uppercase}
.tk-g{display:grid;grid-template-columns:repeat(6,1fr);gap:4px;margin-top:4px}.tk-g button{height:44px;border-radius:12px;display:grid;place-items:center;background:var(--bg);color:var(--mute)}
.tk-g button[aria-pressed=true]{background:var(--ink);color:#1d1420}.tk-g .c i{width:26px;height:26px;border-radius:50%;background:var(--c)}
.tk-rug{display:flex;flex-direction:column;gap:12px;text-align:center}.tk-rug .ch{position:relative;height:190px;border-radius:18px;overflow:hidden;background:var(--bg)}.tk-rug canvas{width:100%;height:100%;display:block}
.tk-rug .l{white-space:nowrap;font:700 clamp(20px,6.4vw,30px)/1.1 var(--dig);font-variant-numeric:tabular-nums;color:var(--gold)}.tk-rug .hd{min-height:150px;display:flex;flex-direction:column;gap:8px;justify-content:flex-start}
.tk-rug .hd div{background:#fff6ea;color:#2b1f30;border-radius:4px;padding:8px 12px;font:400 18px/1.15 var(--num);animation:tk-slam .28s cubic-bezier(.2,1.4,.5,1)}.tk-rug .hd div:nth-child(odd){transform:rotate(-1.200deg)}.tk-rug .hd div:nth-child(even){transform:rotate(1deg)}
.tk-rug.shake .ch{animation:tk-shake .5s linear 5}
@keyframes tk-slam{from{transform:scale(1.7) rotate(4deg);opacity:0}}
@keyframes tk-shake{25%{transform:translate(-4px,2px)}50%{transform:translate(4px,-2px)}75%{transform:translate(-3px,-2px)}}
`;
  const SYM = ['<path d="M12 2c4 3 5 7 5 11l-2 4H9l-2-4c0-4 1-8 5-11zM7 12l-4 5 5-1M17 12l4 5-5-1M10 21h4"/><circle cx="12" cy="9" r="1.500"/>', '<path d="M12 11c3 0 6 4 5 7s-4 1-5 1-4 2-5-1 2-7 5-7z"/><circle cx="5" cy="10" r="1.500"/><circle cx="9" cy="5" r="1.500"/><circle cx="15" cy="5" r="1.500"/><circle cx="19" cy="10" r="1.500"/>', '<path d="M3 18l1-11 5 5 3-8 3 8 5-5 1 11z"/>', '<path d="M20 14A8 8 0 1110 4a7 7 0 0010 10z"/>',
    '<path d="M13 2L5 13h6l-1 9 8-12h-6z"/>', '<path d="M3 12c4-6 10-7 14-1l4-4v10l-4-4c-4 6-10 5-14-1zM8 11h.1"/>', '<path d="M6 3h12l4 6-10 12L2 9zM2 9h20M9 9l3 12 3-12"/>', '<path d="M5 10h14v4a7 7 0 01-14 0zM5 10c-3-1-3-5-1-7M19 10c3-1 3-5 1-7M9 14h.1M15 14h.1M10 17h4"/>'];
  const ICON = '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M8.500 9.500C9 8 15 8 15 10s-6 2-6 4 6 2 6.500.500"/>';
  const ic = p => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`, coin = (o, cls = '') => `<span class="tk-coin ${cls}" style="--c:${T.COLORS[o.col]}">${ic(SYM[o.sym])}</span>`;
  let api, root, el = {}, view = '', form = { name: '', tic: '', sym: 0, col: 0 }, ro, cw = 0, chKey = '', show = 0;
  const tx = (e, t) => { if (e && e._t !== t) e.textContent = e._t = t; }, sx = (e, v) => { v = Math.max(0, Math.min(1, v)).toFixed(3); if (e._s !== v) { e._s = v; e.style.transform = `scaleX(${v})`; } };
  const eur = v => api.fmt(v) + ' €', kurs = p => p >= 1 ? eur(p) : p.toFixed(Math.min(10, p > 0 ? 2 - Math.floor(Math.log10(p)) : 2)).replace('.', ',') + ' €';
  const mm = s => s >= 90 ? Math.ceil(s / 60) + ' min' : Math.ceil(s) + ' s', X = () => api.s().x.token;
  const style = () => { if (!document.getElementById('tk-style')) { const s = document.createElement('style'); s.id = 'tk-style'; s.textContent = CSS; document.head.append(s); } };

  function mount(target, a) { unmount(); api = a; style(); root = document.createElement('div'); root.className = 'tk'; root.addEventListener('click', click); root.addEventListener('input', input); target.append(root); view = ''; if (window.ResizeObserver) { ro = new ResizeObserver(() => { chKey = ''; }); ro.observe(root); } update(); }
  function unmount() { if (!root) return; ro?.disconnect(); root.remove(); root = null; view = ''; }
  const grab = () => { el = {}; root.querySelectorAll('[data-e]').forEach(n => el[n.dataset.e] = n); chKey = ''; };

  // ---------- Gründen ----------
  function buildForm(x) {
    const g = x.grave;
    root.innerHTML = `<div data-e="warn"></div>${g ? `<div class="card tk-h">${coin(g, 'dead')}<div><h3 data-e="gn"></h3><span class="small mute" data-e="gt"></span></div></div>` : ''}
<div class="card"><div class="tk-pv"><span class="tk-coin xl" data-e="pv"></span><h3 data-e="pn"></h3></div>
<div class="tk-f"><label>Name<input data-e="name" maxlength="14" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="Omacoin"></label><label>Kürzel<input data-e="tic" maxlength="5" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done" placeholder="OMA"></label></div>
<span class="tk-lb" style="margin-top:10px">Zeichen</span><div class="tk-g">${SYM.map((p, i) => `<button data-sym="${i}" aria-label="Zeichen ${i + 1}">${ic(p)}</button>`).join('')}</div>
<span class="tk-lb" style="margin-top:8px">Farbe</span><div class="tk-g">${T.COLORS.map((c, i) => `<button class="c" data-col="${i}" aria-label="Farbe ${i + 1}" style="--c:${c}"><i></i></button>`).join('')}</div></div>
<button class="btn wide" data-a="launch" data-e="go" style="min-height:56px;flex-direction:column;gap:1px"><b class="num" style="font-size:19px" data-e="goT"></b><small style="font-size:13px" data-e="goS"></small></button>
<p class="tk-note" data-e="stat"></p><p class="tk-note">Bringe Leute dazu, an deinen Coin zu glauben. Bleib ehrlich und kassiere Gebühren, oder zieh irgendwann den Stecker. Alles nur Spielgeld.</p>`;
    grab(); if (g) { tx(el.gn, g.name + ' ist wertlos'); tx(el.gt, `Beute damals: ${eur(g.loot)}`); } el.name.value = form.name; el.tic.value = form.tic; preview();
  }
  function preview() { el.pv.style.setProperty('--c', T.COLORS[form.col]); el.pv.innerHTML = ic(SYM[form.sym]); tx(el.pn, T.cleanName(form.name) || 'Dein Coin'); root.querySelectorAll('[data-sym]').forEach(b => b.setAttribute('aria-pressed', b.dataset.sym == form.sym)); root.querySelectorAll('[data-col]').forEach(b => b.setAttribute('aria-pressed', b.dataset.col == form.col)); }
  function input(e) {
    const k = e.target.dataset.e; if (k == 'name') { form.name = e.target.value; if (!form.own) { form.tic = T.cleanTic(form.name.normalize('NFD')).slice(0, 3); el.tic.value = form.tic; } preview(); }
    if (k == 'tic') { form.own = 1; form.tic = T.cleanTic(e.target.value); if (!e.isComposing && e.target.value.toUpperCase() != form.tic) e.target.value = form.tic; } updForm();
  }
  function updForm() { const s = api.s(), d = api.d(), x = X(), c = T.launchCost(s, d), ok = T.cleanName(form.name) && T.cleanTic(form.tic).length > 1, can = ok && s.eur >= c && !(x.wait > 0); tx(el.goT, x.wait > 0 ? `Wieder in ${mm(x.wait)}` : 'Coin gründen'); tx(el.goS, x.wait > 0 ? 'Dich erkennt gerade jeder' : !ok ? 'Name und Kürzel fehlen noch' : eur(c)); el.go.classList.toggle('gold', !!can); tx(el.stat, x.n ? `Bisher gegründet: ${x.n}, davon Rugpulls: ${x.rugs}. Startvertrauen: ${Math.round(T.startTrust(s))} %` : ''); warn(x); }
  function warn(x) { const t = x.storm > 0 ? ['Shitstorm', `Noch ${mm(x.storm)}: Schürferlös −10 %, mehr Razzien`] : null, u = x.debt > 0 ? ['Ratenzahlung', `Noch ${eur(x.debt)} an deine Anleger`] : null, v = x.suit ? ['Klage läuft', 'Dein Anwalt schwitzt schon'] : null, l = [t, v, u].filter(Boolean), k = l.length ? l.map(q => q[0]).join(', ') : ''; el.warn.className = k ? 'tk-warn' : 'hide'; if (k && !el.warn.firstChild) { el.warn.innerHTML = '<div><b></b><span></span></div>'; } if (k) { tx(el.warn.querySelector('b'), k); tx(el.warn.querySelector('span'), l.map(q => q[1]).join('. ')); } }

  // ---------- Verwalten ----------
  function buildCoin(c) {
    root.innerHTML = `<div data-e="warn"></div><div class="card"><div class="tk-h">${coin(c)}<div><h3 data-e="n"></h3><span class="small mute" data-e="t"></span></div><div class="r"><b data-e="p"></b><span class="small" data-e="dp"></span></div></div><div class="tk-ch" role="img" aria-label="Kursverlauf"><canvas data-e="cv"></canvas></div>
<div class="tk-st"><div><small>Marktwert</small><b data-e="mv"></b></div><div><small>Anleger</small><b data-e="ho"></b></div><div><small>Dein Anteil</small><b data-e="ow"></b></div></div></div>
<div class="card">${[['t', 'Vertrauen', 'var(--good)'], ['f', 'Bekanntheit', 'var(--cool)'], ['h', 'Hype', 'var(--hot)']].map(([k, n, f]) => `<div class="tk-m"><span>${n}</span><div class="bar"><i data-e="b${k}" style="background:${f}"></i></div><b data-e="v${k}"></b></div>`).join('')}
<div class="kv" style="margin-top:6px"><span>Gebühren für dich</span><b class="good" data-e="fee"></b></div><div class="small mute" data-e="feeS"></div></div>
<div class="tk-as">${T.ACTS.map(a => `<button class="tk-a" data-act="${a.id}"><i class="f"></i><h4>${a.name}</h4><small>${a.text}</small><b></b></button>`).join('')}</div>
<div class="card"><div class="tk-log" data-e="log"></div></div>
<div class="tk-exit"><button class="btn" data-a="slice" data-e="sl"><b>5 % verkaufen</b><small data-e="slT"></small></button><button class="btn bad" data-a="rug"><b>Rugpull</b><small data-e="rgT"></small></button></div>
<p class="tk-note">Ein Rugpull bringt sofort viel Geld, kostet dich aber den Coin, die Gebühren und deinen Ruf.</p>`;
    grab(); tx(el.n, c.name); tx(el.t, c.tic + ', dein eigener Coin'); el.acts = T.ACTS.map(a => { const b = root.querySelector(`[data-act="${a.id}"]`); return { a, b, f: b.firstChild, t: b.lastChild }; });
  }
  function draw(c) {
    const cv = el.cv, w = cv.parentNode.clientWidth, h = cv.parentNode.clientHeight, v = c.hist.length > 1 ? c.hist : [c.hist[0] || 1, c.hist[0] || 1], k = w + '|' + v.length + '|' + v[0] + '|' + v.at(-1); if (!w || k == chKey) return; chKey = k;
    const g = fit(cv, w, h), color = T.COLORS[c.col]; let lo = Math.min(...v), hi = Math.max(...v); const pad = Math.max((hi - lo) * .15, hi * .04); lo -= pad; hi += pad; line(g, v, w, h, lo, hi, color, 90);
    g.font = '500 13px Rubik,system-ui,sans-serif'; g.fillStyle = '#c3b1c4'; g.fillText('Hoch ' + kurs(Math.max(...v)), 12, 14); g.fillText('Tief ' + kurs(Math.min(...v)), 12, h - 6);
  }
  const fit = (cv, w, h) => { const r = Math.min(3, devicePixelRatio || 1); cv.width = Math.round(w * r); cv.height = Math.round(h * r); const g = cv.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h); return g; };
  function line(g, v, w, h, lo, hi, color, full) { // füllt sich von rechts, bis der Verlauf voll ist
    const st = (w - 30) / Math.max(20, Math.min(full, v.length) - 1), P = v.map((p, i) => [w - 18 - (v.length - 1 - i) * st, h - (p - lo) / (hi - lo) * h]), path = () => { g.beginPath(); P.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); };
    path(); g.lineTo(P.at(-1)[0], h); g.lineTo(P[0][0], h); g.closePath(); const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, color + '66'); f.addColorStop(1, color + '00'); g.fillStyle = f; g.fill();
    path(); g.strokeStyle = color; g.lineWidth = 2.5; g.lineJoin = g.lineCap = 'round'; g.stroke(); const [x, y] = P.at(-1); g.beginPath(); g.arc(x, y, 5, 0, 7); g.fillStyle = color; g.fill(); return P;
  }
  function update() {
    if (!root) return; const s = api.s(), d = api.d(), x = X(); if (!x) return; const c = x.c, v = c ? 'c' + c.name + c.col : 'f' + (x.grave ? 1 : 0) + x.rugs; if (v != view) { view = v; c ? buildCoin(c) : buildForm(x); }
    if (!c) return updForm(); warn(x); const p = T.price(s, d), h0 = c.hist[0] || p, ch = p / h0 - 1;
    tx(el.p, kurs(p)); tx(el.dp, (ch < 0 ? '−' : '+') + Math.abs(ch * 100).toFixed(1).replace('.', ',') + ' %'); el.dp.classList.toggle('good', ch >= 0); el.dp.classList.toggle('bad', ch < 0);
    tx(el.mv, eur(T.cap(s, d))); tx(el.ho, api.fmt(Math.round(c.hold))); tx(el.ow, Math.round(c.own * 100) + ' %'); for (const k of ['t', 'f', 'h']) { sx(el['b' + k], c[k] / 100); tx(el['v' + k], String(Math.round(c[k]))); }
    tx(el.fee, `+${eur(d.tokenFee || 0)}/s`); tx(el.feeS, `+${(T.feeRate(c) * 100).toFixed(1).replace('.', ',')} % Ertrag, bis zu ${Math.round(T.Z.fee * 100)} % bei vollem Vertrauen`); draw(c);
    for (const { a, b, f, t } of el.acts) { const w = T.can(s, d, a), cd = c.cd[a.id]; b.classList.toggle('no', !!w); sx(f, cd / a.cd); tx(t, cd > 0 ? `Wieder in ${mm(cd)}` : T.useRp(s, a) ? `${a.rp} Forschungspunkte` : eur(T.actCost(s, d, a))); }
    const lk = c.log.map(l => l[1]).join('|'); if (el.log._k != lk) { el.log._k = lk; el.log.replaceChildren(...c.log.map(([dir, t]) => { const q = document.createElement('div'), r = document.createElement('span'); if (dir < 0) q.className = 'd'; r.textContent = t; q.append(r); return q; })); }
    const cl = c.own - T.Z.slice >= T.Z.ownMin - 1e-9; tx(el.slT, c.cd.sell > 0 ? `Wieder in ${mm(c.cd.sell)}` : cl ? `+${eur(T.sliceVal(s, d))} Vertrauen −${T.Z.sliceTrust}` : 'Mindestanteil erreicht'); el.sl.classList.toggle('off', c.cd.sell > 0 || !cl); tx(el.rgT, `+${eur(T.loot(s, d))} sofort`);
  }

  // ---------- Bedienung ----------
  function click(e) {
    const b = e.target.closest('button'); if (!b) return; const s = api.s(), d = api.d(), x = X();
    if (b.dataset.sym) { form.sym = +b.dataset.sym; api.sfx('tk_wahl'); return preview(); } if (b.dataset.col) { form.col = +b.dataset.col; api.sfx('tk_wahl'); return preview(); }
    if (b.dataset.act) { const a = T.ACTS.find(q => q.id == b.dataset.act), w = T.can(s, d, a); if (w) { api.sfx('error'); return api.toast({ warten: `Erst in ${mm(x.c.cd[a.id])} wieder.`, geld: 'Dafür fehlt dir gerade Geld.', punkte: 'Dafür fehlen Forschungspunkte.', anteil: 'Dein Anteil ist schon zu klein.' }[w], 'info'); } const r = api.act(() => T.act(api.s(), api.d(), a.id)); if (r?.flop) { api.sfx('tk_flop'); api.toast('Der Partner war ein Briefkasten.', 'bad'); } else api.sfx('tk_werbung'); return update(); }
    if (b.dataset.a == 'launch') {
      if (x.wait > 0) { api.sfx('error'); return api.toast('Warte, bis Gras über die Sache gewachsen ist.', 'info'); }
      if (!T.cleanName(form.name) || T.cleanTic(form.tic).length < 2) { api.sfx('error'); el.name.value ? el.tic.focus() : el.name.focus(); return api.toast('Dein Coin braucht Name und Kürzel (2 bis 5 Buchstaben).', 'info'); }
      const c = api.act(() => T.launch(api.s(), api.d(), form)); if (!c) { api.sfx('error'); return api.toast('Für die Gründung fehlt dir gerade Geld.', 'info'); }
      document.activeElement?.blur?.(); form = { name: '', tic: '', sym: c.sym, col: c.col }; api.sfx('tk_start'); api.emit('token:launch', { name: c.name, tic: c.tic, color: T.COLORS[c.col] }); api.banner({ title: c.name + ' ist geboren', text: 'Jetzt musst du nur noch die Welt überzeugen.', kind: 'good', icon: SYM[c.sym] }); update(); const w = root?.closest('.view'); if (w) w.scrollTop = 0; return;
    }
    if (b.dataset.a == 'slice') { const v = api.act(() => T.sellSlice(api.s(), api.d())); if (v) { api.sfx('tk_teil'); api.toast(`+${eur(v)} für 5 % Anteil`, 'good'); update(); } else { api.sfx('error'); api.toast(x.c.cd.sell > 0 ? 'Zu viel auf einmal fällt auf. Warte kurz.' : 'Weniger als 10 % darfst du nicht halten.', 'info'); } return; }
    if (b.dataset.a == 'rug') askRug();
  }
  function askRug() {
    const s = api.s(), d = api.d(), x = X(), c = x.c, v = T.loot(s, d), q = document.createElement('div'); q.className = 'tk-rug';
    q.innerHTML = '<p>Du verkaufst alles auf einmal und verschwindest durch die Hintertür.</p><div class="l"></div><div style="text-align:left" data-l></div>'; const L = q.querySelector('.l'), upd = () => { if (X().c) tx(L, '+' + eur(T.loot(api.s(), api.d()))); }; upd();
    const kv = (a, b, k) => { const r = document.createElement('div'), y = document.createElement('span'), z = document.createElement('b'); r.className = 'kv'; y.textContent = a; z.textContent = b; if (k) z.className = k; r.append(y, z); q.lastChild.append(r); };
    kv('Das sind', Math.max(1, Math.round(v / Math.max(1, d.gross) / 60)) + ' min Ertrag'); kv(c.name, 'sofort wertlos', 'bad'); kv('Gebühren verloren', `−${eur(d.tokenFee || 0)}/s`, 'bad'); kv('Shitstorm, Verkauf −10 %', mm(T.Z.storm), 'bad'); kv('Risiko einer Klage', Math.round(T.suitP(s, d) * 100) + ' %', 'bad'); if (x.rr) kv('Beute, weil man dich kennt', `×${(T.Z.rugFall ** x.rr).toFixed(2).replace('.', ',')}`, 'bad');
    api.dialog({ title: 'Den Stecker ziehen?', el: q, update: upd, buttons: [{ label: 'Ehrlich bleiben', kind: 'good' }, { label: 'Abhauen', kind: 'bad', run() { setTimeout(doRug, 260); } }] });
  }
  const HEAD = ['{c} stürzt ab!', 'Gründer spurlos verschwunden', '{h} Anleger starren auf ein Standbild', 'Strandfoto aufgetaucht: Ist er das?'];
  function doRug() {
    if (!X().c) return; const r = api.act(() => T.rug(api.s(), api.d())); if (!r) return; api.emit('token:rug', { name: r.name, e: r.e });
    const q = document.createElement('div'); q.className = 'tk-rug shake'; q.innerHTML = '<div class="ch"><canvas></canvas></div><div class="l">+0 €</div><div class="hd"></div>'; const cv = q.querySelector('canvas'), L = q.querySelector('.l'), hd = q.querySelector('.hd'), my = ++show;
    api.dialog({ title: 'Rugpull!', el: q, big: true, lock: true, buttons: [{ label: 'Nichts gesehen', kind: 'gold' }], onClose: () => { show++; update(); } }); api.sfx('tk_pump');
    const v = r.hist.slice(-40), top = Math.max(...v) * 1.1, t0 = performance.now(); let said = 0, hit = 0;
    const f = now => { if (my != show || !q.isConnected) return; const t = (now - t0) / 1000, k = Math.min(1, Math.max(0, (t - .5) / 1.8)), n = Math.floor(k * 34), w = cv.parentNode.clientWidth, h = 190, g = fit(cv, w, h), a = v.at(-1) ?? top / 2;
      const w2 = [...v]; for (let i = 1; i <= n; i++) w2.push(a * Math.max(.012, Math.exp(-i * .17) * (1 + Math.sin(i * 2.3) * .22))); line(g, w2.slice(-60), w, h, 0, top, k > .05 ? '#ff7a7a' : T.COLORS[r.face.col], 60);
      if (k > .05 && !hit) { hit = 1; api.sfx('tk_absturz'); } L.textContent = '+' + eur(r.e * (1 - (1 - k) ** 3)); while (said < HEAD.length && t > .9 + said * .75) { const e = document.createElement('div'); e.textContent = HEAD[said++].replace('{c}', r.name).replace('{h}', api.fmt(r.holders)); hd.append(e); while (hd.children.length > 3) hd.firstChild.remove(); api.sfx('tk_leute'); }
      if (t < 4.2) requestAnimationFrame(f); }; requestAnimationFrame(f); update();
  }
  const openSites = s => { for (let i = 0; i <= T.Z.loc; i++) if (!s.sites[i].own) s.sites[i].own = 1; s.maxLoc = Math.max(s.maxLoc, T.Z.loc); };
  const chips = api => { const x = api.s().x.token; api.chip('token', x?.storm > 0 ? { text: `Shitstorm ${mm(x.storm)}`, kind: 'bad', icon: '<path d="M4 10v4h4l9 5V5L8 10zM20 9v6"/>', onTap: () => api.open('boerse', 'token') } : null); };
  (window.MODUI = window.MODUI || []).push({
    id: 'token', title: 'Mein Coin', tab: 'boerse', icon: ICON, order: 20,
    locked: s => T.open(s) ? false : `Ab Standort ${E.SITES[T.Z.loc].name}, nach ${T.Z.forks} Neustarts schon ab ${E.SITES[T.Z.forkLoc].name}`, mount, update, unmount,
    badge(s, d) { const x = s.x.token; return !!x && T.open(s) && (!x.c && !x.n && s.eur >= T.launchCost(s, d) && !(x.wait > 0)); },
    onEvent(name, data, api) {
      if (name == 'token:suit') { api.sfx('tk_klage'); api.banner({ title: 'Deine Anleger klagen', text: `Rückzahlung: ${api.fmt(data.amt)} €${data.rest > 0 ? ', der Rest in Raten' : ''}`, kind: 'bad' }); }
      if (name == 'token:milestone') { api.sfx('tk_ziel'); api.banner({ title: `${api.fmt(data.n)} Anleger`, text: `So viele Leute glauben an ${data.name}.`, kind: 'good', icon: ICON, onTap: () => api.open('boerse', 'token') }); }
      if (name == 'token:calm') api.toast('Der Shitstorm ist vorbei. Alle reden über eine Katze.', 'info');
      chips(api);
    },
    dev: [{ label: 'Coin freischalten', run: a => { a.act(openSites); a.open('boerse', 'token'); } }, { label: 'Testcoin gründen', run: a => a.act((s, d) => { openSites(s); T.launch(s, d, { name: 'Omacoin', tic: 'OMA', sym: 7, col: 2 }, true); }) }, { label: 'Coin auf Höchstform', run: a => a.act(s => { const c = s.x.token.c; if (c) { c.t = 92; c.f = 92; c.h = 90; c.hold = 3e6; } }) }, { label: 'Abklingzeiten auf null', run: a => a.act(s => { const x = s.x.token; x.wait = 0; if (x.c) for (const k in x.c.cd) x.c.cd[k] = 0; }) },
      { label: 'Shitstorm beenden', run: a => { a.act(s => { s.x.token.storm = 0; s.x.token.suit = null; s.x.token.debt = 0; }); chips(a); } }, { label: 'Klage auslösen', run: a => a.act((s, d) => { s.x.token.suit = { in: 1, amt: d.gross * 300 }; }) }],
  });
})();
