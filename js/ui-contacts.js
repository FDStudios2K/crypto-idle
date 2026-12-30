/* Kontakte: Oberfläche. Am PC eigener Bereich, am Handy unter Stadt, mit Verdacht, Auflagen und Personen, die vier Spiele als Fenster (Schmuggelfahrt, Umschläge, Würfel, Kurs treiben) und die Dialoge von Kripo, Finanzaufsicht und Netzbetreiber. Regeln: mod-contacts.js (Contacts) */
(() => {
  const C = window.Contacts; if (!C) return;
  const CSS = `
.ko{display:flex;flex-direction:column;gap:10px;font-variant-numeric:tabular-nums}
.ko-heat{--h:var(--good);display:flex;flex-direction:column;gap:8px}.ko-heat.l1{--h:var(--gold)}.ko-heat.l2{--h:#ff9a5a}.ko-heat.l3{--h:var(--bad)}
.ko-heat .t{display:flex;align-items:baseline;justify-content:space-between;gap:10px}.ko-heat h3{font-size:21px;color:var(--h)}.ko-heat .t b{font:400 21px var(--num);color:var(--h)}
.ko-m{position:relative;height:14px;border-radius:9px;background:var(--bg)}.ko-m i{position:absolute;inset:0;border-radius:9px;overflow:hidden}.ko-m i::after{content:"";position:absolute;inset:0;border-radius:9px;background:var(--h);transform-origin:left;transform:scaleX(var(--v,0));transition:transform .4s}
.ko-m u{position:absolute;top:-3px;bottom:-3px;width:2px;margin-left:-1px;border-radius:2px;background:var(--ink)}
.ko-run{display:flex;flex-direction:column;gap:9px}.ko-run:empty{display:none}.ko-run>div{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:3px 10px;font-size:14px;font-weight:500}.ko-run b{font-weight:600}.ko-run .bar{grid-column:1/-1;height:6px}.ko-run .bar>i{background:var(--c,var(--gold))}.ko-run .m{--c:var(--bad)}
.ko-p{background:var(--panel2);border-radius:18px;overflow:hidden;flex:none}
.ko-h{display:grid;grid-template-columns:64px minmax(0,1fr) 20px;gap:12px;align-items:center;width:100%;padding:8px 12px 8px 8px;text-align:left}
.ko-h>svg{width:64px;height:64px;border-radius:14px;display:block}.ko-h h3{font-size:18px}.ko-h small{display:block;font-size:13px;line-height:1.3;color:var(--mute)}
.ko-h .ch{width:9px;height:9px;border:solid var(--mute);border-width:0 2.5px 2.5px 0;transform:rotate(45deg);transition:transform .15s;margin:-5px auto 0}.ko-p.on .ch{transform:rotate(225deg);margin-top:5px}
.ko-tr{display:flex;align-items:center;gap:4px;margin-top:5px;font-size:13px;color:var(--mute);min-height:17px}.ko-tr i{width:14px;height:6px;border-radius:4px;background:#1d1420}.ko-tr i.on{background:var(--gold)}.ko-tr span{margin-left:5px;font-weight:600}.ko-tr span.neu{color:var(--good)}.ko-tr span.weg{color:var(--bad)}
.ko-b{display:none;padding:2px 12px 12px;flex-direction:column;gap:10px}.ko-p.on .ko-b{display:flex}.ko-b>p{font-size:14px;color:#e2d5e3}
.ko-d{background:#2f2236;border-radius:16px;padding:11px 12px 9px;display:flex;flex-direction:column;gap:3px}.ko-d h4{margin:0;font:400 18px/1.15 var(--num)}
.ko-d .i{font-size:15px;font-weight:600;color:var(--good);line-height:1.25}.ko-d .x{font-size:13px;color:var(--mute);line-height:1.3}
.ko-r{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:6px 0 8px}.ko-r small{display:block;font-size:13px;color:var(--mute)}.ko-r b{font:400 16px/1.2 var(--num);white-space:nowrap}
.ko-d .btn{min-height:46px;white-space:normal}.ko-d .btn:not(.gold){background:#543f5d}.ko-d .btn.off{background:#3a2a40}
.ko-c{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 0}.ko-c button{display:flex;align-items:center;gap:6px;min-height:44px;padding:0 12px 0 8px;border-radius:12px;background:var(--bg);font-size:14px;font-weight:600;color:var(--mute)}.ko-c button[aria-pressed=true]{background:var(--ink);color:#1d1420}
.ko-ask{display:flex;flex-direction:column;gap:12px}.ko-who{display:grid;grid-template-columns:84px minmax(0,1fr);gap:12px;align-items:center}.ko-who svg{width:84px;height:84px;border-radius:18px;display:block}.ko-who small{display:block;color:var(--gold);font-size:13px;font-weight:600;margin-bottom:3px}.ko-who p{font-size:15px;line-height:1.35}
.ko-st{font-size:13px;color:var(--mute);text-align:center;line-height:1.4;padding:2px 8px}
.ko-v{display:flex;flex-direction:column;gap:6px;font-size:14px;line-height:1.3}.ko-v div{display:grid;grid-template-columns:20px minmax(0,1fr);gap:8px;color:var(--mute)}.ko-v i{width:20px;height:20px;border-radius:7px;background:#1d1420;font:600 13px/20px var(--txt);text-align:center;font-style:normal;color:var(--mute)}.ko-v .on{color:var(--ink)}.ko-v .on i{background:var(--good);color:#10300f}
.ko-d .seg{margin:7px 0 2px}.ko-d .seg>button{min-height:52px;font-size:14px;line-height:1.2}.ko-d .seg small{display:block;font-size:13px;font-weight:500;white-space:nowrap}.ko-d .seg>button.zu{opacity:.55}
/* Spiele */
.sp{display:flex;flex-direction:column;gap:12px;font-variant-numeric:tabular-nums}.sp-b{display:block;width:100%;border-radius:16px;background:var(--bg)}.sp p{line-height:1.35}
.sp-w{display:flex;align-items:baseline;justify-content:space-between;gap:10px}.sp-w small{display:block;font-size:13px;color:var(--mute)}.sp-w b{font:400 28px/1.1 var(--num);white-space:nowrap}.sp-w div:last-child{text-align:right;white-space:nowrap}.sp-w .good{color:var(--good)}.sp-w .bad{color:var(--bad)}
.sp .btn{min-height:52px;white-space:normal;margin:0 0 4px}.sp .btn:not(.gold,.hot,.good){background:#543f5d}.sp-2{display:grid;grid-template-columns:1fr 1fr;gap:10px}.sp .evt-opt{min-height:0}.sp .evt-opt .h{flex-wrap:nowrap}.sp .evt-opt .h i{font-size:18px;color:var(--gold)}.sp-x{align-self:center;min-height:44px;padding:0 16px;font-size:14px;font-weight:600;color:var(--mute);margin:-6px 0}
.sp.zu .evt-opt,.sp.zu .btn,.sp.zu .sp-x{pointer-events:none;opacity:.45}
.sp-r{text-align:center;padding:4px 0}.sp-r h3{font-size:24px}.sp-r.gut h3{color:var(--good)}.sp-r.weg h3{color:var(--bad)}.sp-r.top h3{color:var(--gold);font-size:30px}.sp-r p{margin-top:4px}.sp-r.neu{animation:spr .35s cubic-bezier(.2,1.6,.4,1) both}@keyframes spr{from{opacity:0;transform:scale(.7)}}
.sp-c{transition:transform 1.25s cubic-bezier(.45,.05,.35,1)}.sp-c g{animation:spc .22s infinite}.sp-c.ruhe g{animation:none}.sp-c.weg{transition:transform .7s ease-in,opacity .7s}@keyframes spc{50%{transform:translateY(-1.5px)}}
.sp-l{animation:spl .5s steps(1) infinite}@keyframes spl{50%{opacity:.15}}
.sp-u{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:8px}.sp-u button{padding:0;text-align:center;font-size:13px;font-weight:600;line-height:1.25;color:var(--mute)}.sp-u svg{display:block;width:100%;overflow:visible;transition:transform .18s}.sp-u span{display:block;min-height:34px;margin-top:4px}
.sp-u .z{transform:translateY(32px);transition:transform .45s .24s cubic-bezier(.2,1.4,.4,1)}.sp-u .k{transform-origin:50% 38px;transition:transform .14s}.sp-u .k.o{transform:scaleY(0);transition-delay:.14s}.sp-u .auf .z{transform:none}.sp-u .auf .k{transform:scaleY(0)}.sp-u .auf .k.o{transform:none}.sp-u .hin svg{animation:spw .16s 4}@keyframes spw{25%{transform:rotate(-3deg)}75%{transform:rotate(3deg)}}
.sp-u .auf.w0 span{color:var(--bad)}.sp-u .auf.w1 span,.sp-u .auf.w2 span{color:var(--good)}.sp-u .auf.w3 span{color:var(--gold)}.sp-u .nein{opacity:.5}
.sp-d{display:grid;grid-template-columns:1.35fr 1fr;gap:10px}.sp-d>div{background:var(--bg);border-radius:16px;padding:12px;text-align:center}.sp-d small{display:block;font-size:13px;color:var(--mute)}.sp-d span{display:flex;justify-content:center;gap:8px;margin:8px 0}.sp-d svg{width:50px;min-width:0;flex:0 1 50px;display:block}.sp-d b{font:400 26px/1 var(--num)}.sp-d .an{color:var(--good)}.sp-d.los svg{animation:spd .28s linear infinite}.sp-d.los svg:nth-child(2){animation-direction:reverse}@keyframes spd{0%{transform:rotate(0) translateY(0)}50%{transform:rotate(180deg) translateY(-7px)}to{transform:rotate(360deg)}}
.sp-k path{transition:stroke-dashoffset .6s}`;

  // ---------- Porträts: 72 x 72, aus wenigen Flächen ----------
  const R = (x, y, w, h, f, q = 0, m = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${f}" ${m}/>`, O = (x, y, r, f, m = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${m}/>`, P = (d, f, m = '') => `<path d="${d}" fill="${f}" ${m}/>`, L = (d, f, w = 2, m = '') => `<path d="${d}" fill="none" stroke="${f}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${m}/>`;
  // o: bg, skin, coat, back (Haar hinter dem Kopf), hair (davor), brow, mouth, plus (Brille, Hut, Bart, Gegenstand), in (Hemd, Krawatte)
  const face = o => `<svg viewBox="0 0 72 72" aria-hidden="true">${R(0, 0, 72, 72, o.bg)}${O(36, 34, 30, '#ffffff12')}${o.back || ''}${P('M8 74q1-20 18-22h20q17 2 18 22z', o.coat)}${o.in || ''}${R(30, 43, 12, 12, o.skin, 5)}${R(30, 47, 12, 4, '#0002', 2)}${O(20.500, 33, 3.500, o.skin)}${O(51.500, 33, 3.500, o.skin)}${R(21, 15, 30, 34, o.skin, 14.500)}${O(29.500, 33, 2.300, '#2b1f30')}${O(42.500, 33, 2.300, '#2b1f30')}${O(30.300, 32.200, .8, '#fff')}${O(43.300, 32.200, .8, '#fff')}${L('M36 34.500l-1.500 4h2.500', '#0003', 1.600)}${L(o.brow || 'M26 28.500q3-2 6.500-.5M40 28q3-1.500 6 .5', o.bc || '#3a2a2a', 2)}${L(o.mouth || 'M31 43q5 3 10-.5', '#7a3038', 2)}${o.hair || ''}${o.plus || ''}</svg>`;
  const shirt = (a, t) => P('M27 52l9 9 9-9 3 3-6 19H30l-6-19z', a) + (t ? P('M33.500 59h5l-1 4 2.500 11h-8l2.500-11z', t) : ''), shades = L('M24 32h24', '#17121c', 2.500) + R(24, 30, 11, 7.500, '#17121c', 3) + R(37, 30, 11, 7.500, '#17121c', 3) + L('M27 32.500l3-1M40 32.500l3-1', '#ffffff80', 1.400), specs = (f, q = 5) => R(23.500, 28.500, 11.500, 9.500, 'none', q, `stroke="${f}" stroke-width="2"`) + R(37, 28.500, 11.500, 9.500, 'none', q, `stroke="${f}" stroke-width="2"`) + L('M35 32.500h2', f, 2);
  const ART = {
    import: face({ bg: '#31566b', skin: '#e7a878', coat: '#c9682f', in: shirt('#2b2330') + L('M27 53l-6 21M45 53l6 21', '#8f431a', 2), back: P('M17 40q-5-30 19-30t19 30l2 14H15z', '#4a2418'), hair: P('M20 30q1-16 17-16 14 0 15 15-7-8-17-8-8 6-15 9z', '#5e2f1f') + R(18, 12, 36, 7, '#ffd23f', 3.500), mouth: 'M31 42.500q6 4 11-2', plus: O(19.500, 39, 2, '#ffd23f') + O(52.500, 39, 2, '#ffd23f') + R(50, 52, 20, 16, '#c79a62', 2) + R(58, 52, 4, 16, '#e9cf9d') }),
    presse: face({ bg: '#5b3d52', skin: '#f3c9a2', coat: '#b99a6b', in: shirt('#f4efe6', '#a33a3a'), hair: P('M20 28q-1-15 16-15t16 15q-4-5-7-6-10 3-18 1-5 1-7 5z', '#a4562a') + P('M12 17q24 5 48 0l-1 4q-23 5-46 0z', '#4a3a2c') + P('M20 17q1-13 16-13t16 13q-16 3-32 0z', '#6b5540') + R(20, 13, 32, 4, '#2f241c') + R(44, 5, 9, 9, '#fff6ea', 1, 'transform="rotate(12 48 9)"') + L('M46 9h5M46 11.500h4', '#8a7a6a', 1, 'transform="rotate(12 48 9)"'), brow: 'M26 28q3-3 6.500-1M40 27q4-1 6 2', mouth: 'M33 43q4 1 8-2', plus: R(5, 54, 17, 18, '#fff6ea', 2, 'transform="rotate(-10 13 62)"') + L('M8 60l10-2M9 64l10-2M10 68l7-1.500', '#b9a9ba', 1.600) + L('M22 58l-5 9', '#ffd23f', 3) }),
    polizei: face({ bg: '#2f3f63', skin: '#d99e76', coat: '#5a5148', in: shirt('#cfd8e6', '#2d3a55') + P('M22 52l8 16-10 6zM50 52l-8 16 10 6z', '#6d6256'), hair: P('M20 31q-2-17 16-18 17 0 16 18-2-6-4-9-12 1-20-3-6 3-8 12z', '#3b332f'), bc: '#3b332f', brow: 'M25 29.500l7-1.500M40 28l7 1.500', mouth: 'M31 44h9', plus: P('M23 38q0 11 13 11t13-11q-2 6-6 5-7-3-14 0-4 1-6-5z', '#3b332f', 'opacity=".35"') + R(49, 49, 19, 24, '#c9a45c', 2, 'transform="rotate(8 58 60)"') + R(53, 45, 10, 8, '#c9a45c', 2, 'transform="rotate(8 58 60)"') + L('M54 58l9 1.500M53 63l9 1.500', '#7a5c26', 1.800) }),
    fonds: face({ bg: '#5a2338', skin: '#f6d7c3', coat: '#17121c', in: P('M27 52l9 14 9-14 2 3-7 19h-8l-7-19z', '#e2d9d4') + O(36, 57, 2, '#fff') + O(31.500, 55, 1.800, '#fff') + O(40.500, 55, 1.800, '#fff'), back: P('M16 48V30q0-20 20-20t20 20v18q-3 3-8 3H24q-5 0-8-3z', '#efe3c8'), hair: P('M20 33q-1-19 16-19t16 19q-1-5-3-9H27q-5 0-7 9z', '#fbf1d9'), mouth: 'M32 43.500q5 1 9-2', plus: shades + L('M31.500 43.300q5 1.200 9-1.800', '#c22f45', 2.600) }),
    aufsicht: face({ bg: '#3a4152', skin: '#eebf98', coat: '#454f6b', in: shirt('#fff', '#6fd3ff'), back: P('M17 42V30q0-19 19-19t19 19v12z', '#26211f'), hair: P('M20 32V26q3-12 16-12t16 12v6q-1-7-5-9H25q-4 2-5 9z', '#342c29'), bc: '#26211f', brow: 'M25.500 26.500l7 1M39.500 27.500l7-1', mouth: 'M32 44q4-1 8 0', plus: specs('#e8edf6', 3) + R(3, 52, 19, 22, '#6fd3ff', 2, 'transform="rotate(-6 12 62)"') + R(6, 55, 13, 16, '#fff', 1, 'transform="rotate(-6 12 62)"') + L('M8.500 60l8-1M9 64l8-1M9.500 68l5-.6', '#8a94ad', 1.500) }),
    kripo: face({ bg: '#26324f', skin: '#c98a62', coat: '#4a4038', in: shirt('#e8edf6', '#17121c') + P('M20 51l11 20-14 4zM52 51L41 71l14 4z', '#5b4f45'), hair: P('M13 21q23 6 46 0l-1 4q-22 5-44 0z', '#2b2320') + P('M20 21q0-14 16-15 16 1 16 15-16 4-32 0z', '#3c322c') + R(20, 17, 32, 4, '#17121c'), brow: 'M25 29l7 1M40 30l7-1', mouth: 'M31 44.500q5-2 10 0', plus: P('M53 52l7-3 7 3v8q0 7-7 10-7-3-7-10z', '#ffd23f') + P('M60 53l1.700 3.600 3.800.4-2.800 2.700.8 4-3.500-2-3.500 2 .8-4-2.800-2.700 3.800-.4z', '#a8730c') }),
    netz: face({ bg: '#59624a', skin: '#e9b48c', coat: '#ff8f2e', in: R(12, 62, 48, 5, '#fff3b0') + shirt('#4a5568'), hair: P('M17 24q0-17 19-17t19 17z', '#ffd23f') + R(14, 22, 44, 5, '#e6ae12', 2.500) + R(33, 7, 6, 15, '#e6ae12', 2), mouth: 'M32 43.500h9', plus: R(4, 50, 17, 22, '#d8c4a0', 2) + R(6.500, 54, 12, 15, '#fff', 1) + L('M9 58h7M9 61.500h7M9 65h4', '#8a94ad', 1.400) }),
    hund: `<svg viewBox="0 0 72 72" aria-hidden="true">${R(0, 0, 72, 72, '#26324f')}${O(36, 34, 30, '#ffffff12')}${P('M14 74q2-22 22-22t22 22z', '#6a4526')}${P('M16 14l12 8-8 14zM56 14l-12 8 8 14z', '#4a2e18')}${R(19, 17, 34, 32, '#8a5a34', 15)}${P('M27 36q9-7 18 0v9q-3 8-9 8t-9-8z', '#e2b98a')}${O(28, 31, 2.800, '#1d1420')}${O(44, 31, 2.800, '#1d1420')}${O(29, 30, 1, '#fff')}${O(45, 30, 1, '#fff')}${R(31, 36, 10, 7, '#1d1420', 3.500)}${L('M36 43v4q-4 3-6 0M36 47q4 3 6 0', '#5a3a20', 2)}${P('M33 49h6v5q-3 4-6 0z', '#ff8fa0')}${R(18, 56, 36, 7, '#3f78d6', 3)}${O(36, 63, 4, '#ffd23f')}</svg>`,
  };
  const WHO = { bust: 'kripo', coup: 'kripo', netz: 'netz', plantage: 'hund' };
  const ICON = '<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c0-4 3-6.500 6.500-6.500S15.500 16 15.500 20M16 4.500h5.500M16 8.500h5.500M18 12.500h3.500"/>', EYE = '<path d="M2 12s3.600-6.500 10-6.500S22 12 22 12s-3.600 6.500-10 6.500S2 12 2 12z"/><circle cx="12" cy="12" r="2.800"/>', ASK = '<path d="M8.500 9a3.600 3.600 0 117 1c-.6 2-3.500 2.200-3.500 4.600M12 18.600v.1"/>';
  let api = null, root = null, el = {}, rows = [], open = '', coin = -1, dir = 1, size = 0, tisch = null, zug = false, dlg = null, timer = 0, chipK = '', sig = '';
  const A = () => api || (api = window.App?.api), X = () => A()?.s()?.x?.contacts, esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const tx = (e, t) => { if (e && e._t !== t) e.textContent = e._t = t; }, cl = (e, k, v) => e.classList.toggle(k, !!v), eur = v => A().fmt(v) + ' €', pc = v => Math.max(1, Math.round(v * 100)) + ' %', mm = t => { t = Math.max(0, Math.ceil(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, 0); };
  const mk = (cls, html, tag = 'div') => { const e = document.createElement(tag); e.className = cls; if (html != null) e.innerHTML = html; if (tag == 'button') e.type = 'button'; return e; };
  const style = () => { if (!document.getElementById('ko-css')) { const s = mk('', CSS, 'style'); s.id = 'ko-css'; document.head.append(s); } };
  const HEAT = [[15, 'Unauffällig', 'Niemand interessiert sich für dich.'], [C.Z.watch, 'Es wird getuschelt', 'Noch sind es nur Gerüchte.'], [65, 'Im Visier', 'Die Finanzaufsicht schaut jetzt öfter vorbei.'], [101, 'Kurz vor der Razzia', 'Jeder weitere Deal kann der letzte sein.']], hl = h => HEAT.findIndex(q => h < q[0]);
  const fire = fn => { const ev = [], r = A().act((s, d) => fn(s, d, (n, x) => ev.push([n, x]))); ev.forEach(([n, x]) => A().emit(n, x)); return r; };

  // ---------- Reiter ----------
  const SPIEL = { fahrt: 'Schmuggelfahrt', umschlag: 'Umschläge', kurs: 'Kurs treiben' }, wahl = () => ({ c: coin, dir, z: size });
  function build() {
    const s = api.s(); rows = []; root.replaceChildren(); el.heat = mk('card ko-heat', `<div class="t"><h3></h3><b></b></div><div class="ko-m" role="img"><i></i><u style="left:${C.Z.watch}%"></u></div><p class="small mute"></p><div class="ko-run"></div>`); [el.hT, el.hN, el.hB, el.hP, el.run] = ['h3', '.t b', '.ko-m', 'p', '.ko-run'].map(q => el.heat.querySelector(q)); root.append(el.heat);
    for (const p of C.LIST) if (C.isOpen(s, p.id)) root.append(card(p));
    const next = C.LIST.find(p => !C.isOpen(s, p.id)); if (next) { const n = mk('item secret slim', `<span class="pic">?</span><div><h3>???</h3><p class="sub"></p></div>`); n.querySelector('p').textContent = api.known(next.loc) ? `Lernst du kennen ab Standort ${E.SITES[next.loc].name}` : 'Lernst du ein paar Umzüge später kennen'; n.querySelector('p').style.whiteSpace = 'normal'; root.append(n); }
    root.append(el.st = mk('ko-st', null, 'p'));
  }
  const seg = (list, on) => { const e = mk('seg full'); list.forEach(([html, v]) => { const b = mk('', html, 'button'); b.dataset.v = v; b.onclick = () => { on(v); api.sfx('ko_wahl'); update(); }; e.append(b); }); return e; };
  function card(p) {
    const e = mk('ko-p'), h = mk('ko-h', `${ART[p.id]}<span><h3>${p.name}</h3><small>${p.job}</small><span class="ko-tr">${'<i></i>'.repeat(5)}<span></span></span></span><i class="ch"></i>`, 'button'), b = mk('ko-b', `<p>${p.text}</p>`), r = { p, e, h, pips: [...h.querySelectorAll('.ko-tr i')], st: h.querySelector('.ko-tr span'), deals: [] }; e.dataset.k = p.id;
    h.onclick = () => { open = open == p.id ? '' : p.id; api.act(s => C.meet(s, p.id)); api.sfx('ko_person'); update(); if (open) e.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }; r.perks = mk('ko-v', p.perks.map(v => `<div><i></i><span></span></div>`).join(''));
    for (const k of p.deals) {
      const q = mk('ko-d', `<h4>${k.name}</h4><p class="i">${k.info}</p><p class="x">${k.text}</p>`), t = { k, q };
      if (k.sizes) q.append(t.sizes = seg(k.sizes.map((z, i) => [`${z.name}<small></small>`, i]), v => { size = v; }));
      if (k.g == 'kurs') { const c = mk('ko-c'); E.COINS.forEach((m, i) => { if (!E.tradable(api.s(), i)) return; const x = mk('', `<i class="sym" style="font-style:normal;background:${m.color}">${m.sym}</i>${m.id}`, 'button'); x.dataset.c = i; x.setAttribute('aria-label', m.name); x.onclick = () => { coin = i; api.sfx('ko_wahl'); update(); }; c.append(x); }); q.append(c, t.dirs = seg([['Kurs hoch', 1], ['Kurs runter', -1]], v => { dir = v; })); t.coins = [...c.children]; }
      if (k.risk) { const g = mk('ko-r', `<div><small>Erwischt</small><b class="bad"></b></div><div><small>Strafe</small><b></b></div>`); [t.pb, t.f] = g.querySelectorAll('b'); q.append(g); } else q.append(mk('', null)); q.lastChild.style.marginBottom = '7px';
      t.b = mk('btn wide', null, 'button'); t.b.onclick = () => go(p, k); q.append(t.b); b.append(q); r.deals.push(t);
    }
    b.append(r.perks); e.append(h, b); rows.push(r); return e;
  }
  function reason(w, p, k) {
    const q = X().p[p.id] || {}; return { fall: 'Erst den offenen Fall klären', spiel: 'Erst das laufende Spiel beenden', weg: `Abgetaucht, wieder da in ${mm(q.off)}`, vertrauen: `Braucht Vertrauen ${k.sizes?.[size]?.lvl}`, schuld: 'Erst die Strafe abzahlen', warten: `Wieder in ${mm(q.cd)}`, tipp: 'Eine Insider-Info läuft schon', sauber: 'Über dich gibt es keine Akte', coin: 'Erst eine Währung wählen' }[w] || '';
  }
  const RUF = { fahrt: 'Losfahren', umschlag: 'Mischen lassen', wuerfel: 'Würfeln', kurs: 'Absprache beginnen' };
  function update() {
    if (!root) return; const s = api.s(), d = api.d(), x = X(); if (!x) return; const n = C.LIST.filter(p => C.isOpen(s, p.id)).length + '|' + E.COINS.filter((_, i) => E.tradable(s, i)).length; if (n != sig) { sig = n; build(); } if (coin >= 0 && !E.tradable(s, coin)) coin = -1;
    const l = hl(x.h), H = HEAT[l]; el.heat.className = 'card ko-heat l' + l; tx(el.hT, H[1]); tx(el.hN, Math.round(x.h) + ' %'); el.hB.style.setProperty('--v', (x.h / 100).toFixed(3)); el.hB.setAttribute('aria-label', `Verdacht ${Math.round(x.h)} von 100`); tx(el.hP, `${H[2]} Je mehr Verdacht, desto schlechter deine Chancen. Er sinkt mit der Zeit.`);
    const run = [...x.mal.map(m => ({ t: C.MAL[m.id].name, r: mm(m.left), v: m.left / C.MAL[m.id].dur })), x.debt > 0 && { t: 'Strafe in Raten', r: eur(x.debt), v: 1 }].filter(Boolean);
    while (el.run.children.length > run.length) el.run.lastChild.remove(); while (el.run.children.length < run.length) el.run.append(mk('m', '<span></span><b></b><div class="bar"><i></i></div>')); run.forEach((q, i) => { const e = el.run.children[i]; tx(e.children[0], q.t); tx(e.children[1], q.r); e.querySelector('i').style.transform = `scaleX(${Math.min(1, q.v).toFixed(3)})`; });
    for (const r of rows) {
      const q = x.p[r.p.id], lv = C.trust(s, r.p.id), on = open == r.p.id, my = x.play?.p == r.p.id; cl(r.e, 'on', on); r.h.setAttribute('aria-expanded', on); r.pips.forEach((i, k) => cl(i, 'on', k < lv));
      const [t, c] = !q ? ['Neu', 'neu'] : my ? ['Spiel läuft', 'neu'] : q.off > 0 ? [`Abgetaucht ${mm(q.off)}`, 'weg'] : ['Vertrauen ' + lv, '']; tx(r.st, t); r.st.className = c; if (!on) continue;
      r.p.perks.forEach((v, i) => { const e = r.perks.children[i], ok = lv >= v.lvl; cl(e, 'on', ok); tx(e.children[0], ok ? '✓' : v.lvl); tx(e.children[1], ok ? v.text : `Ab Vertrauen ${v.lvl}: ${v.text}`); });
      for (const t of r.deals) {
        const k = t.k, w = C.why(s, d, r.p.id, k, wahl()), mine = my && x.play.g == k.g, ok = !w || mine; if (t.pb) { tx(t.pb, pc(C.risk(s, d, r.p.id, k))); tx(t.f, 'ca. ' + eur(C.fine(s, d, r.p.id, k))); }
        t.coins?.forEach(b => b.setAttribute('aria-pressed', b.dataset.c == coin)); t.dirs?.childNodes.forEach(b => cl(b, 'on', b.dataset.v == dir)); t.sizes?.childNodes.forEach((b, i) => { cl(b, 'on', i == size); cl(b, 'zu', lv < (k.sizes[i].lvl || 0)); tx(b.lastChild, eur(C.price(s, d, r.p.id, k, { z: i }))); });
        tx(t.b, mine ? 'Weiterspielen' : !w || w == 'geld' ? `${RUF[k.g] || 'Zustecken'}: ${eur(C.price(s, d, r.p.id, k, wahl()))}` : reason(w, r.p, k)); cl(t.b, 'gold', ok); cl(t.b, 'off', !ok);
      }
    }
    const S = x.st; tx(el.st, S.n ? `${S.n} ${S.n == 1 ? 'Deal' : 'Deals'}, ${S.bust}-mal erwischt.${S.ride ? ` ${S.ride} ${S.ride == 1 ? 'Fahrt' : 'Fahrten'}, ${S.goal} bis ans Ziel, beste ×${zahl(S.top)}.` : ''} Aus Fahrten und geplatzten Absprachen: ${S.plus < 0 ? '−' : '+'}${eur(Math.abs(S.plus))}.` : 'Jeder Deal kann schiefgehen: Mal ist das Geld weg, mal steht die Kripo vor der Tür. Alles erfunden und nur mit Spielgeld.');
  }
  const zahl = v => v.toFixed(v < 10 ? 2 : 1).replace('.', ',');
  function go(p, k) {
    if (zug) return;
    const s = api.s(), d = api.d(), x = X(); if (x.play?.p == p.id && x.play.g == k.g) return spiel(); const o = wahl(), w = C.why(s, d, p.id, k, o); if (w) { api.sfx('error'); api.toast(w == 'geld' ? 'Dafür fehlt dir gerade Geld.' : reason(w, p, k), 'info'); return update(); }
    if (k.g == 'wuerfel') return wuerfel(p, k); const r = fire((s, d, emit) => C.make(s, d, p.id, k.id, o, emit)); if (!r) return update();
    api.sfx('ko_geld'); if (k.g) spiel(); else if (!k.tip) api.toast('Deal!', 'good', k.info); update();
  }

  // ---------- Spiele: ein Fenster, das jeder Zug neu füllt ----------
  const alive = t => tisch == t && t.box.isConnected, knopf = (cls, text, fn) => { const b = mk('btn ' + cls, text, 'button'); b.onclick = fn; return b; };
  function fenster(title) { const t0 = performance.now(), box = mk('sp'), t = tisch = { box, zu: false }; box.addEventListener('click', e => { if (performance.now() - t0 < 350) { e.stopPropagation(); e.preventDefault(); } }, true); t.close = A().dialog({ title, el: box, big: true, buttons: [], onClose: () => { if (tisch == t) tisch = null; chipK = null; update(); } }); return t; }
  const sperre = (t, an) => { t.zu = zug = an; // zug: solange einer läuft, geht kein zweites Fenster auf, sonst zeigte es noch die alten Chancen
    cl(t.box, 'zu', an); }, spaeter = t => { const b = mk('sp-x', 'Später weiter', 'button'); b.onclick = () => t.close(); return b; };
  const weiter = (t, kind, h, text) => { if (alive(t)) return; if (kind) A().banner({ title: h, text, kind: kind == 'weg' ? 'bad' : 'good', icon: EYE, wichtig: 1, ms: 6000 }); else spiel(); }; // Fenster mitten im Zug geschlossen: Ergebnis trotzdem melden oder weiterspielen
  const ergebnis = (kind, h, text) => mk('sp-r neu ' + kind, `<h3>${esc(h)}</h3>${text ? `<p>${esc(text)}</p>` : ''}`);
  const fertig = (t, tip) => { const b = knopf(tip ? '' : 'gold', 'Fertig', () => t.close()); if (!tip) return b; const g = mk('sp-2'); g.append(b, knopf('gold', 'Zum Handel', () => { t.close(); setTimeout(() => { A().open('boerse', 'handel'); window.Exchange?.select?.(tip.c); }, 250); })); return g; };
  function spiel() { const y = X()?.play; if (!y || tisch || zug) return; ({ fahrt, umschlag, kurs })[y.g](fenster(SPIEL[y.g]), y); }

  // Schmuggelfahrt
  const strecke = () => { const px = i => 34 + i * 54.4; return `<svg class="sp-b" viewBox="0 0 340 104" aria-hidden="true">${R(0, 0, 340, 104, '#241a35', 16)}${O(292, 24, 11, '#fff3c4')}${O(287, 21, 10, '#241a35')}${[[40, 18], [96, 30], [150, 14], [212, 26], [250, 12]].map(([x, y]) => O(x, y, 1.2, '#ffffff90')).join('')}${P('M0 74q40-34 84-14 44-30 92-4 50-28 92-2 36-16 72 2v48H0z', '#33264a')}${R(0, 70, 340, 34, '#1a1422')}${P('M0 90a14 14 0 0014 14h312a14 14 0 0014-14v14H0z', '#1a1422')}${L('M8 88h324', '#ffffff30', 2, 'stroke-dasharray="12 10"')}${[1, 2, 3, 4, 5].map(i => `<g class="st" data-i="${i}">${R(px(i) - 1.5, 44, 3, 28, '#8a7a94')}${i < 5 ? O(px(i), 42, 9, '#4a3852') : P(`M${px(i) + 1} 34h20l-5 7 5 7h-20z`, '#4a3852')}</g>`).join('')}<g class="sp-c ruhe"><g>${R(-22, 62, 28, 19, '#c9682f', 3)}${R(-19, 66, 22, 3, '#8f431a', 1)}${P('M6 68h9l6 7v6H6z', '#ffd23f')}${P('M9 70h5l4 5H9z', '#2b1f30')}${O(-13, 82, 5, '#0d0a12')}${O(12, 82, 5, '#0d0a12')}${O(-13, 82, 2, '#b9a9ba')}${O(12, 82, 2, '#b9a9ba')}${P('M21 76l22-4v9l-22-1z', '#fff3c430')}</g></g><g class="blau" style="display:none">${O(0, 34, 6, '#3f8bff', 'class="sp-l"')}${O(14, 34, 6, '#ff4b4b', 'class="sp-l" style="animation-delay:-.25s"')}</g></svg>`; };
  function fahrt(t, y) {
    const px = i => 34 + i * 54.4, e0 = y.e, sc = mk('', strecke()), car = sc.querySelector('.sp-c'), wert = mk('sp-w'), unten = mk('sp'), at = (x, extra = '') => { car.style.transform = `translateX(${x}px)${extra}`; }; t.box.append(sc, wert, unten);
    const marke = (i, f) => { const e = sc.querySelector(`.st[data-i="${i}"]`)?.lastChild; if (e) e.setAttribute('fill', f); }, zeig = v => { wert.innerHTML = `<div><small>Einsatz ${eur(e0)}</small>Ware wert</div><div><b class="${v >= e0 ? 'good' : 'bad'}">${eur(v)}</b><small>×${zahl(v / e0)}</small></div>`; };
    const zeige = () => {
      const last = y.n == C.Z.ride.n - 1; zeig(y.v); unten.replaceChildren(); for (let i = 1; i <= y.n; i++) marke(i, '#7ee07a'); marke(y.n + 1, '#ffd23f');
      y.w.forEach((w, i) => { const [n, text] = C.WAYS[i][w.t], b = mk('evt-opt', `<span class="h"><b>${n}</b><i>${pc(w.p)}</i></span><p>${text}</p><span class="f">${last ? 'Am Ziel' : 'Kommt durch'}: <span class="good">${eur(y.v * w.m * (last ? C.Z.ride.goal : 1))}</span>, sonst <span class="bad">alles weg</span></span>`, 'button'); b.onclick = () => los(i); unten.append(b); });
      const v = knopf('gold wide', `Verkaufen: ${eur(y.v)}`, () => { if (t.zu) return; const r = fire(s => C.sell(s)); if (!r) return t.close(); ende(r.v > r.e ? 'gut' : '', r.v > r.e ? `+${eur(r.v - r.e)}` : 'Lieber nicht', r.v > r.e ? `Verkauft nach ${y.n} ${y.n == 1 ? 'Station' : 'Stationen'}, bevor es brenzlig wurde.` : 'Ramona behält eine kleine Gebühr.'); A().sfx('ko_verkauf'); });
      if (y.re) { const g = mk('sp-2'); g.append(knopf('', 'Andere Wege', () => { if (!t.zu && fire(s => C.reroute(s))) { A().sfx('ko_weg'); zeige(); } }), v); unten.append(g); } else unten.append(v); unten.append(spaeter(t));
    };
    const ende = (kind, h, text) => { unten.replaceChildren(ergebnis(kind, h, text), fertig(t)); chipK = null; update(); weiter(t, kind || 'gut', h, text); };
    const los = i => {
      if (t.zu) return; sperre(t, true); const n = y.n; car.setAttribute('class', 'sp-c'); at(px(n + 1) - 12); A().sfx('ko_fahrt', 0); setTimeout(() => A().sfx('ko_fahrt', 1 + n % 2), 550);
      setTimeout(() => {
        const r = X()?.play === y ? fire((s, d) => C.drive(s, d, i)) : null; sperre(t, false); if (!r) return alive(t) && t.close(); car.setAttribute('class', 'sp-c ruhe');
        if (r.ok && !r.end) { A().sfx('ko_station', n); if (!alive(t)) return weiter(t); return zeige(); }
        if (r.ok) { for (let k = 1; k <= 5; k++) marke(k, '#7ee07a'); zeig(r.v); A().sfx('ko_ziel'); return ende('top', `Am Ziel! +${eur(r.v - r.e)}`, `Die ganze Strecke geschafft, dein Einsatz mal ${zahl(r.v / r.e)}.`); }
        marke(n + 1, '#ff7a7a'); const b = sc.querySelector('.blau'); b.style.display = ''; b.setAttribute('transform', `translate(${px(n + 1) - 19} -14)`); zeig(0); A().sfx('ko_erwischt'); car.setAttribute('class', 'sp-c ruhe weg'); at(px(n + 1) - 12, ' rotate(4deg)'); ende('weg', `−${eur(e0)}`, r.why);
      }, 1300);
    };
    at(px(y.n) - 12); zeige();
  }

  // Umschläge
  const FUND = [['Leer', '#8a7a94'], ['Kleiner Tipp', '#7ee07a'], ['Großer Tipp', '#6fd3ff'], ['Hauptgewinn', '#ffd23f']];
  const brief = w => `<svg viewBox="0 0 100 92" aria-hidden="true">${R(6, 36, 88, 52, '#a5875a', 6)}<g class="k o">${P('M8 38L47 12q3-2 6 0l39 26z', '#c7a970')}</g><g class="z">${R(14, 4, 72, 48, w == null ? '#fff6ea' : w ? '#fff6ea' : '#d8cfd6', 4)}${w ? L(w == 1 ? 'M26 32l13-6 11 4 24-10' : w == 2 ? 'M26 36l13-8 11 4 24-20' : 'M22 38l12-9 10 5 14-15 8 4 12-13', FUND[w][1] == '#ffd23f' ? '#e0a200' : w == 1 ? '#3e9a4a' : '#2b8fc0', 4) : w == 0 ? L('M42 14l16 16M58 14L42 30', '#a08fa3', 4) : ''}</g>${P('M6 40v42a6 6 0 006 6h76a6 6 0 006-6V40L50 68z', '#e9cf9d')}${L('M8 86l32-26M92 86L60 60', '#c7a970', 1.600)}<g class="k">${P('M6 40q0-4 5-4h78q5 0 5 4L54 68q-4 3-8 0z', '#d8b87e')}</g></svg>`;
  function umschlag(t, y) {
    const text = mk('', y.c.length > 3 ? 'Einer ist leer, einer enthält einen kleinen Tipp, zwei einen großen. Manchmal ist sogar ein Hauptgewinn dabei.' : 'Einer ist leer, einer enthält einen kleinen Tipp, einer einen großen.', 'p'), g = mk('sp-u'), unten = mk('sp'); const bs = y.c.map((w, i) => { const b = mk('', brief(null) + '<span></span>', 'button'); b.setAttribute('aria-label', 'Umschlag ' + (i + 1)); b.onclick = () => wahl(i); g.append(b); return b; });
    const auf = (i, nein) => { const w = y.c[i], b = bs[i]; b.innerHTML = brief(w) + `<span>${FUND[w][0]}</span>`; b.getBoundingClientRect(); requestAnimationFrame(() => { b.classList.add('auf', 'w' + w); if (nein) b.classList.add('nein'); }); }; t.box.append(text, g, unten); unten.append(spaeter(t));
    if (y.see >= 0) { bs[y.see].lastChild.textContent = `Gegen das Licht: ${FUND[y.c[y.see]][0]}`; bs[y.see].lastChild.style.color = FUND[y.c[y.see]][1]; }
    const wahl = i => {
      if (t.zu) return; sperre(t, true); bs[i].classList.add('hin'); A().sfx('ko_umschlag');
      setTimeout(() => {
        const r = X()?.play === y ? fire((s, d, emit) => C.pick(s, d, i, emit)) : null; if (!r) { sperre(t, false); return alive(t) && t.close(); } auf(i); A().sfx('ko_inhalt', r.w);
        setTimeout(() => { bs.forEach((_, k) => { if (k != i) auf(k, true); }); sperre(t, false); bs.forEach(b => { b.onclick = null; }); const T = r.tip, n = T && E.COINS[T.c].name;
          unten.replaceChildren(r.w ? ergebnis(r.w == 3 ? 'top' : 'gut', `${n} ${T.dir > 0 ? 'steigt' : 'fällt'} gleich`, `${['', 'Ein kleiner Tipp.', 'Ein großer Tipp.', 'Hauptgewinn! Das wird gewaltig.'][r.w]} Er stimmt sicher, los geht es in etwa einer Minute.`) : ergebnis('weg', 'Leer', 'Nur ein Döner-Gutschein. Abgelaufen.'), fertig(t, T)); chipK = null; update(); if (!r.w) weiter(t, 'weg', 'Umschlag leer', 'Nur ein Döner-Gutschein. Abgelaufen.'); }, 750);
      }, 650);
    };
  }

  // Würfeln um die Akte
  const PIP = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]], wurf = (n, f = '#fff6ea') => `<svg viewBox="0 0 60 60" aria-hidden="true">${R(3, 3, 54, 54, f, 13)}${PIP[n].map(i => O(16 + i % 3 * 14, 16 + (i / 3 | 0) * 14, 5, '#2b1f30')).join('')}</svg>`;
  function wuerfel(p, k) {
    if (tisch || zug) return; const t = fenster('Würfeln um deine Akte'), g = mk('sp-d los', `<div><small>Du</small><span></span><b>?</b></div><div><small>Bodo Aktenberg</small><span></span><b>?</b></div>`), [a, b] = g.children, unten = mk('sp'), cost = eur(C.price(A().s(), A().d(), p.id, k)); t.box.append(g, unten); unten.append(mk('mute', `Einsatz ${cost}. Deine besten zwei Würfel zählen, Gleichstand gehört dir.`, 'p')); sperre(t, true);
    const roll = () => { const z = () => 1 + Math.floor(E.zufall() * 6); a.children[1].innerHTML = wurf(z()) + wurf(z()) + wurf(z()); b.children[1].innerHTML = wurf(z(), '#ffb9a8') + wurf(z(), '#ffb9a8'); }; roll(); const iv = setInterval(roll, 90); A().sfx('ko_wuerfel'); setTimeout(() => A().sfx('ko_wurf'), 780);
    setTimeout(() => {
      clearInterval(iv); sperre(t, false); const r = fire((s, d, emit) => C.make(s, d, p.id, k.id, {}, emit)); if (!r) { A().toast('Dafür fehlt dir gerade Geld.', 'bad'); return alive(t) && t.close(); } const w = r.dice; g.classList.remove('los'); const lo = w.indexOf(Math.min(w[0], w[1], w[2])); a.children[1].innerHTML = [0, 1, 2].map(i => wurf(w[i])).join(''); a.children[1].children[lo].style.opacity = .3; b.children[1].innerHTML = wurf(w[3], '#ffb9a8') + wurf(w[4], '#ffb9a8'); a.lastChild.textContent = w[0] + w[1] + w[2] - w[lo]; b.lastChild.textContent = w[3] + w[4]; (r.ok ? a : b).lastChild.classList.add('an'); A().sfx('ko_stempel');
      setTimeout(() => A().sfx(r.ok ? 'ko_sieg' : 'ko_pech'), 200); unten.replaceChildren(r.ok ? ergebnis('gut', 'Welche Akte?', 'Verdacht auf null. Die nächsten 10 Minuten kommt niemand vorbei.') : ergebnis('weg', 'Bodo gewinnt', C.perk(A().s(), 'polizei', 4) ? `${cost} sind weg, aber er hat nichts gesehen.` : `${cost} sind weg, und er schreibt alles auf: Verdacht +${C.Z.dice.lose}.`), fertig(t)); update(); weiter(t, r.ok ? 'gut' : 'weg', r.ok ? 'Welche Akte?' : 'Bodo gewinnt', r.ok ? 'Verdacht auf null, 10 Minuten keine Prüfung.' : `${cost} sind weg.`);
    }, 1300);
  }

  // Kurs treiben
  function kurs(t, y) {
    const m = E.COINS[y.c], up = y.dir > 0, N = C.Z.pump.A.length, bild = mk(''), wert = mk('sp-w'), unten = mk('sp'); t.box.append(bild, wert, unten); const ziel = n => C.aim(y.c, y.dir, n), pro = v => `${v < 0 ? '−' : '+'}${(Math.abs(v) * 100).toFixed(1).replace('.', ',')} %`, max = Math.abs(ziel(N - 1));
    const zeig = (weg, neu) => { // Kurve bis zur erreichten Stufe, dahinter gestrichelt die nächste
      const Y = v => up ? 92 - 74 * Math.abs(v) / max : 18 + 74 * Math.abs(v) / max, X0 = i => 26 + i * 56, pt = i => i < 0 ? [12, Y(0)] : [X0(i) + 28, Y(ziel(i))], f = weg ? '#ff7a7a' : up ? '#7ee07a' : '#ff9a5a', pts = Array.from({ length: y.n + 2 }, (_, i) => pt(i - 1)), line = 'M' + pts.map(q => q.map(v => v.toFixed(1)).join(' ')).join('L'), last = pts.at(-1), nx = y.n < N - 1 && !weg ? pt(y.n + 1) : null;
      bild.innerHTML = `<svg class="sp-b sp-k" viewBox="0 0 340 110" aria-hidden="true">${R(0, 0, 340, 110, '#1d1420', 16)}${[28, 55, 82].map(q => L(`M12 ${q}h316`, '#ffffff12', 1)).join('')}${nx ? L(`M${last.join(' ')}L${nx.join(' ')}`, '#c3b1c4', 2.500, 'stroke-dasharray="5 6"') : ''}${L(line, f, 4.500, neu ? 'pathLength="1" stroke-dasharray="1" stroke-dashoffset="0"' : '')}${weg ? L(`M${last.join(' ')}L${last[0] + 26} ${up ? 104 : 6}`, '#ff7a7a', 4.500) : O(last[0], last[1], 6, f)}</svg>`;
      wert.innerHTML = `<div>${m.name}<small>Dabei: ${C.CREW[y.n]}</small></div><div><b class="${weg ? 'bad' : up ? 'good' : 'bad'}">${weg ? '0 %' : pro(ziel(y.n))}</b><small>Stufe ${y.n + 1} von ${N}</small></div>`; };
    const zeige = neu => {
      zeig(false, neu); unten.replaceChildren(); if (y.n < N - 1) { const b = mk('evt-opt', `<span class="h"><b>Noch jemanden einweihen</b><i>${pc(y.q)}</i></span><p>Als Nächstes: ${C.CREW[y.n + 1]}</p><span class="f">Hält dicht: <span class="good">${pro(ziel(y.n + 1))}</span>, plaudert: <span class="bad">${eur(y.e)} weg</span>. Verdacht +${C.Z.pump.heat}</span>`, 'button'); b.onclick = mehr; unten.append(b); }
      unten.append(knopf('gold wide', `Jetzt starten: ${pro(ziel(y.n))}`, () => { if (t.zu) return; const r = fire((s, d, emit) => C.launch(s, d, emit)); if (!r) return t.close(); A().sfx('ko_rakete'); unten.replaceChildren(ergebnis(r.n >= 3 ? 'top' : 'gut', `${m.name} ${up ? 'steigt' : 'fällt'} gleich`, `Etwa ${pro(ziel(r.n))}, los geht es in etwa einer Minute. Steig vorher ein und rechtzeitig wieder aus.`), fertig(t, { c: r.c })); chipK = null; update(); }), spaeter(t));
    };
    const mehr = () => { if (t.zu) return; sperre(t, true); A().sfx('ko_pumpe'); setTimeout(() => { const r = X()?.play === y ? fire((s, d) => C.more(s, d)) : null; sperre(t, false); if (!r) return alive(t) && t.close(); if (r.ok) { A().sfx('ko_hoeher', y.n - 1); if (!alive(t)) return weiter(t); return zeige(true); } zeig(true); A().sfx('ko_platzt'); unten.replaceChildren(ergebnis('weg', 'Geplatzt', `Jemand hat geplaudert. ${eur(r.e)} sind weg.`), fertig(t)); chipK = null; update(); weiter(t, 'weg', 'Geplatzt', `Jemand hat geplaudert. ${eur(r.e)} sind weg.`); }, 1000); };
    zeige();
  }

  // ---------- Fälle ----------
  const shut = () => { const f = dlg?.close; dlg = null; if (f) try { f(); } catch (e) { } };
  function rowsOf(r, F) { // Folgen einer Antwort in Worten
    if (!r) return '<span class="mute">nichts</span>'; const l = []; if (r.f) l.push(['bad', `Strafe ${eur(r.f * F)}`]); if (r.g) l.push(['good', `+${eur(r.g * Math.max(A().d().norm, .5))}`]); if (r.h) l.push([r.h < 0 ? 'good' : 'bad', `Verdacht ${r.h <= -100 ? 'auf null' : (r.h < 0 ? '−' : '+') + Math.abs(r.h)}`]);
    const c = X().case, mal = r.mal || c?.id == 'bust' && !r.rat && r.f && C.BY[c.p]?.mal; if (mal) l.push(['bad', C.MAL[mal].name]); if (r.close) l.push(['bad', 'Alle Positionen werden geschlossen']); if (r.rat) l.push(['bad', 'Kontakt für 30 min weg, alle anderen misstrauischer']); if (r.tr) l.push(['bad', 'Kommissar taucht ab']); return l.map(q => `<span class="${q[0]}" style="white-space:normal">${esc(q[1])}</span>`).join(', ') || '<span class="good">keine Folgen</span>';
  }
  function ask() {
    const x = X(), c = x?.case; if (!c || dlg) return; const S = C.CASES[c.id], n = c.p ? C.BY[c.p].name : '', fill = t => esc(t.replaceAll('{p}', n)), t0 = performance.now(), b = mk('ko-ask', `<div class="ko-who">${ART[WHO[c.id] || 'aufsicht']}<div><small>${esc(S.who)}</small><p>${fill(S.text)}</p></div></div>`), w = mk('evt-opts');
    for (const o of C.optsOf(A().s())) {
      const cost = C.optCost(A().s(), o), q = mk('evt-opt', `<span class="h"><b>${fill(o.t)}</b><i class="${cost || o.p != null ? '' : 'free'}">${cost ? 'Kostet ' + eur(cost) : o.p != null ? 'Riskant' : 'Sicher'}</i></span><p>${fill(o.text)}</p>${o.p != null ? `<span class="f">${pc(o.p)}: ${rowsOf(o.win, c.F)}</span><span class="f">${pc(1 - o.p)}: ${rowsOf(o.lose, c.F)}</span>` : `<span class="f">${rowsOf(o.win, c.F)}</span>`}`, 'button');
      q._c = cost; q.disabled = cost > A().s().eur; q.onclick = () => { if (performance.now() - t0 < 500) return; if (!fire((s, d, emit) => C.choose(s, d, o.k, emit))) A().toast('Dafür reicht das Geld nicht', 'bad'); }; w.append(q);
    }
    b.append(w, mk('evt-left', '<span>Sonst sichere Wahl in</span><div class="bar"><i></i></div><output></output>')); const me = dlg = { body: b, id: c.id }; me.close = A().dialog({ title: S.title, el: b, big: true, buttons: [{ label: 'Später entscheiden', kind: '' }], update: () => time(b), onClose: () => { if (dlg == me) dlg = null; } });
  }
  function time(b) { const c = X()?.case; if (!c) return; tx(b.querySelector('output'), mm(c.left)); b.querySelector('.bar>i').style.transform = `scaleX(${(c.left / C.Z.wait).toFixed(3)})`; b.querySelectorAll('.evt-opt').forEach(q => { q.disabled = q._c > A().s().eur; }); }
  // Statuschip: offener Fall oder hoher Verdacht. Dazu einmal die Nachrichten über Erstattungen
  function chips() {
    const a = A(), x = X(); if (!a?.chip || !x) return; const c = x.case, y = x.play; if (!c && dlg) shut(); const t = c ? `Entscheiden ${mm(c.left)}` : y && !tisch ? `${SPIEL[y.g]} wartet` : x.h >= C.Z.watch ? `Verdacht ${Math.round(x.h)} %` : ''; if (t != chipK) { chipK = t; a.chip('contacts', t ? { text: t, icon: c ? ASK : EYE, kind: c || y ? 'boost' : 'warn', onTap: () => X().case ? ask() : X().play ? spiel() : a.open('team', 'contacts') } : null); }
    if (x.backU > 0) { const v = x.backU; x.backU = 0; a.dialog({ title: 'Upgrades aufgeräumt', text: `Viele kleine Upgrades sind weg oder stecken jetzt in einem größeren. Für alles, was dir dadurch fehlt, bekommst du ${eur(v)} zurück.`, buttons: [{ label: 'Alles klar', kind: 'gold' }] }); }
    if (x.boerse) { const v = x.boerse; x.boerse = 0; a.dialog({ title: 'Die neue Börse', big: true, text: ['Die Kurse bewegen sich jetzt wie an echten Kryptobörsen und laufen rund um die Uhr weiter, auch wenn das Spiel zu ist.', 'Dafür stehen alle Währungen wieder bei einem normalen Kurs. Deine Coins wurden so umgetauscht, dass sie genauso viel wert sind wie vorher.', 'Neu sind Futures mit Hebel, Liquidationspreis und Finanzierung, dazu ein Orderbuch. Vorsicht: Mit hohem Hebel ist die Margin schnell weg, und die Finanzaufsicht schaut genauer hin.', v & 2 && 'Bitte neu einrichten: deine offenen Orders.'].filter(Boolean).join('\n\n'), buttons: [{ label: 'Später' }, { label: 'Zur Börse', kind: 'gold', run: () => { setTimeout(() => a.open('boerse', 'handel'), 250); } }] }); }
    if (x.backH > 0 || x.backO) { const v = x.backH; x.backH = x.backO = 0; a.dialog({ title: 'Kein Hebel mehr', text: [v > 0 && `Deine offenen Hebel-Trades sind geschlossen: Einsatz, Gebühr und Gewinne sind zurück auf deinem Konto, Verluste erlassen. Das sind ${eur(v)}.`, 'Offene Hebel-Orders gibt es nicht mehr. Long und Short gehen weiter, ohne Hebel.'].filter(Boolean).join(' '), buttons: [{ label: 'Alles klar', kind: 'gold' }] }); }
    if (x.backS > 0) { const v = x.backS; x.backS = 0; a.dialog({ title: 'Shitcoins ausgezahlt', text: `Shiba Inu, Bonk, Pepe, dogwifhat und Fartcoin gibt es nicht mehr. Dein Bestand, offene Positionen und Orders darin sind zum letzten Kurs ausgezahlt: ${eur(v)}.`, buttons: [{ label: 'Alles klar', kind: 'gold' }] }); }
    if (x.backT > 0) { const v = x.backT; x.backT = 0; a.dialog({ title: 'Mitarbeiter günstiger', text: `Alle Mitarbeiter bringen jetzt für ihr Geld etwa gleich viel, die meisten kosten dafür viel weniger. Was du bisher mehr bezahlt hast, bekommst du zurück: ${eur(v)}.`, buttons: [{ label: 'Später' }, { label: 'Zum Team', kind: 'gold', run: () => { setTimeout(() => a.open('team', 'team'), 250); } }] }); }
    if (x.backD > 0) { const v = x.backD; x.backD = 0; a.dialog({ title: 'Deko erstattet', text: `Gaming-Stuhl, Kaffeemaschine und Büro-Katze mit Kratzbaum gibt es nicht mehr. Du bekommst ${eur(v)} zurück.`, buttons: [{ label: 'Alles klar', kind: 'gold' }] }); }
    if (x.neu > 0 && !x.gut) { const v = x.neu - 1; x.neu = 0; a.dialog({ title: 'Weniger Kontakte, mehr Nervenkitzel', text: `Aus acht Kontakten sind vier geworden, und jeder hat jetzt sein eigenes Spiel: Schmuggelfahrt, Umschläge, Würfeln um deine Akte und Kurse treiben. Rabatte auf Karten und Strom gibt es nicht mehr.${v >= 1 ? `\n\nFür deine laufenden Verträge bekommst du ${eur(v)} zurück.` : ''}`, buttons: [{ label: 'Später' }, { label: 'Zu den Kontakten', kind: 'gold', run: () => { setTimeout(() => a.open('team', 'contacts'), 250); } }] }); }
    if (x.back > 0) { const v = x.back; x.back = 0; a.dialog({ title: 'Insider-Upgrades erstattet', text: `Automatische Insider-Tipps gibt es nicht mehr. Du bekommst ${eur(v)} zurück.\n\nInsider-Infos verkaufen dir jetzt deine Kontakte, zum Beispiel Timo Schlagzeil. Sie stimmen immer, aber du kannst dabei erwischt werden.`, buttons: [{ label: 'Später' }, { label: 'Zu den Kontakten', kind: 'gold', run: () => { setTimeout(() => a.open('team', 'contacts'), 250); } }] }); }
  }
  const run = () => { style(); if (!timer) timer = setInterval(() => { try { chips(); } catch (e) { if (!run.err) console.error('Kontakte', e); run.err = 1; } }, 1000); };

  const all = a => a.act(s => { for (let i = 0; i <= 4; i++) if (!s.sites[i].own) s.sites[i].own = 1; s.maxLoc = Math.max(s.maxLoc, 4); for (const p of C.LIST) Object.assign(C.meet(s, p.id), { t: 15, cd: 0, off: 0 }); });
  (window.MODUI = window.MODUI || []).push({
    id: 'contacts', title: 'Kontakte', tab: 'team', icon: ICON, order: 5, locked: s => s.maxLoc >= C.LIST[0].loc ? false : `Ab Standort ${E.SITES[C.LIST[0].loc].name}`,
    init(a) { api = a; run(); }, mount(t, a) { api = a; run(); root = mk('ko'); t.append(root); sig = ''; update(); }, update, unmount() { root?.remove(); root = null; rows = []; },
    show(id) { open = id; sig = ''; },
    badge: s => !!s.x.contacts && (!!s.x.contacts.case || C.LIST.some(p => C.isOpen(s, p.id) && !s.x.contacts.p[p.id])),
    onEvent(n, q, a) {
      api = a; run(); if (!n.startsWith('contacts:')) return;
      if (n == 'contacts:case') { chipK = null; a.sfx('ko_polizei'); chips(); ask(); }
      else if (n == 'contacts:done') { shut(); chipK = null; chips(); const v = q.got - q.fine; if (!q.auto) a.sfx('ko_urteil', q.ok ? q.risk ? 2 : 1 : 0); a.banner({ title: q.msg, text: [Math.abs(v) >= 1 ? `${v > 0 ? '+' : '−'}${eur(Math.abs(v))}` : '', q.mal, q.auto ? 'Du hast nicht geantwortet, es galt die sichere Wahl' : ''].filter(Boolean).join('. '), kind: q.ok ? 'good' : 'bad', icon: EYE, wichtig: 1, ms: 5000 }); }
      else if (n == 'contacts:back') a.toast(`${C.BY[q.p].name} ist wieder erreichbar`, 'info');
    },
    dev: [{ label: 'Alle Kontakte, volles Vertrauen', run: a => { all(a); a.open('team', 'contacts'); } }, { label: 'Alle Pausen beenden', run: a => a.act(s => { for (const id in s.x.contacts.p) Object.assign(s.x.contacts.p[id], { cd: 0, off: 0 }); s.x.contacts.debt = 0; s.tip = null; }) }, { label: 'Zufälliger Fall', run: a => { const ids = Object.keys(C.CASES), id = ids[E.zufall() * ids.length | 0]; fire((s, d, emit) => { C.meet(s, 'import'); s.x.contacts.case = null; C.start(s, d, { id, p: id == 'bust' ? 'import' : null, F: 0 }, emit); }); } }, { label: 'Verdacht auf 80', run: a => a.act(s => { s.x.contacts.h = 80; }) }, { label: 'Verdacht auf 0', run: a => a.act(s => { s.x.contacts.h = 0; }) }],
  });
  window.ContactsUI = { ART, zeichnen: { R, O, P, L, face, shirt, specs, shades }, ask, show(id) { open = id; if (root) update(); } };
})();
