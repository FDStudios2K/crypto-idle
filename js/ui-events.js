/* Zufallsereignisse: Banner mit Zeichnung, Statuschip, Entscheidung, Reiter "Ereignisse" unter Börse. Regeln: mod-events.js */
(() => {
  const CSS = `
.ban.evt-ban{align-items:stretch;gap:0;padding:0;background:var(--panel);color:var(--ink);border-radius:20px;overflow:hidden;box-shadow:0 8px 24px #000a,0 0 0 2px var(--evt)}
.evt-ban .bi{flex:none;width:104px;min-height:94px;position:relative}.evt-ban .bi svg{position:absolute;inset:0;width:100%;height:100%;display:block}
.evt-ban>span:last-child{flex:1;padding:10px 12px 11px}.evt-ban b{font-size:19px}
.ban.evt-ban small{-webkit-line-clamp:4;white-space:pre-line;color:#e2d5e3;line-height:1.3;margin-top:3px}
body:has(.evt-ban) #notes{top:calc(var(--top) + 122px)}
.evt-g{--evt:var(--good)}.evt-b{--evt:var(--bad)}.evt-n{--evt:var(--gold)}
.evt-pic{display:block;width:100%;height:auto;aspect-ratio:96/58;border-radius:16px}
.evt-rows .kv>b.good,.evt-rows .kv>b.bad{color:var(--good)}.evt-rows .kv>b.bad{color:var(--bad)}
.evt-left{display:flex;align-items:center;gap:10px;font-size:13px;font-weight:600;color:var(--mute)}.evt-left .bar{flex:1}.evt-left output{min-width:34px;text-align:right;color:var(--ink)}
.evt-opt{display:block;width:100%;text-align:left;background:#543f5d;border-radius:16px;padding:11px 14px 12px;box-shadow:0 4px 0 #1a1020;min-height:64px;transition:transform .06s,box-shadow .06s}
.evt-opt:active{transform:translateY(3px);box-shadow:0 1px 0 #1a1020}.evt-opt[disabled]{opacity:.55}
.evt-opt>*{pointer-events:none}.evt-opt .h{display:flex;flex-wrap:wrap;gap:0 10px;align-items:baseline;justify-content:space-between}.evt-opt .h b{font:400 18px/1.15 var(--num)}
.evt-opt .h i{flex:none;font-style:normal;font-weight:600;font-size:13px;color:var(--gold);white-space:nowrap}.evt-opt .h i.free{color:var(--good)}
.evt-opt p{font-size:13px;line-height:1.3;color:#e2d5e3;margin-top:2px}
.evt-opt .f{display:block;font-size:13px;line-height:1.35;font-weight:600;margin-top:5px}.evt-opt .f .good,.evt-opt .f .bad{white-space:nowrap}
.evt-opts{display:flex;flex-direction:column;gap:12px}
.evt-cur{overflow:hidden;padding:0!important}.evt-cur>.t{display:grid;grid-template-columns:112px minmax(0,1fr)}.evt-cur>.t svg{width:112px;height:100%;min-height:92px;display:block}.evt-cur>.t>span{padding:11px 12px;min-width:0}.evt-cur>.t p{margin-top:3px}.evt-cur>div:last-child{padding:12px;display:flex;flex-direction:column;gap:11px}
.evt-calm{display:flex;gap:12px;align-items:center}.evt-calm svg{width:72px;height:54px;border-radius:12px;flex:none}
.evt-n1{display:flex;gap:9px;padding:7px 0;font-size:15px;line-height:1.25}.evt-n1+.evt-n1{border-top:1px solid var(--line)}.evt-n1 i{font-style:normal;flex:none}.evt-n1 small{display:block;font-size:13px;color:var(--mute);margin-top:2px}
.evt-log{display:grid;grid-template-columns:52px minmax(0,1fr) auto;gap:10px;align-items:center;background:var(--panel2);border-radius:14px;padding:7px 12px 7px 7px}
.evt-log svg{width:52px;height:42px;border-radius:10px;display:block}.evt-log b{display:block;font-weight:600;font-size:15px;line-height:1.2}.evt-log small{display:block;font-size:13px;line-height:1.3;color:var(--mute)}
.evt-log{grid-template-columns:52px minmax(0,1fr)}.evt-log>span:last-child{grid-column:2;font:600 14px var(--dig);font-variant-numeric:tabular-nums;white-space:nowrap}.evt-log>span:last-child:empty{display:none}
.evt-h{margin:8px 4px 0}
@media(max-width:360px){.evt-ban .bi{width:84px}}`;

  // ---------- Zeichnungen: 96 x 72, je Ereignisart eine ----------
  const r = (x, y, w, h, f, q = 0, m = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${f}" ${m}/>`, c = (x, y, q, f, m = '') => `<circle cx="${x}" cy="${y}" r="${q}" fill="${f}" ${m}/>`, p = (d, f, m = '') => `<path d="${d}" fill="${f}" ${m}/>`, l = (d, f, w = 3, m = '') => `<path d="${d}" fill="none" stroke="${f}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${m}/>`;
  const coin = (x, y, q) => c(x, y, q, '#c98f12') + c(x, y - 1.5, q, '#ffd23f') + c(x, y - 1.5, q * .66, '#f2b01f'), house = (x, y, b, t) => r(x, y, 22, 20, b) + p(`M${x - 3} ${y}l14-12 14 12z`, t) + r(x + 4, y + 5, 6, 6, '#ffe08a', 1) + r(x + 13, y + 8, 6, 12, '#4a2f2a', 1);
  const gpu = (x, y, f = '#3a4152') => r(x, y, 44, 24, '#0003', 4, 'transform="translate(0 3)"') + r(x, y, 44, 24, f, 4) + [12, 32].map(q => c(x + q, y + 12, 8, '#1d2230') + p(`M${x + q} ${y + 12}l0-7a7 7 0 016 4zM${x + q} ${y + 12}l6 4a7 7 0 01-7 3zM${x + q} ${y + 12}l-6 3a7 7 0 010-7z`, '#8fa0bd')).join('') + r(x + 6, y + 24, 22, 4, '#ffd23f', 1);
  const bolt = (x, y, k, f) => p('M7 0L0 13h6l-3 11L15 9H8l4-9z', f, `transform="translate(${x} ${y}) scale(${k})"`), cloud = (x, y, f) => p(`M${x} ${y}h30a7 7 0 000-14 11 11 0 00-20-4 9 9 0 00-10 18z`, f);
  const ART = {
    hype: ['#2f6b57', p('M0 72V58l20-8 18 4 20-16 38-22v56z', '#3f8a6c') + l('M4 60l18-8 16 4 20-18 24-18', '#c9ffb8', 4) + l('M70 18l13 1-1 13', '#c9ffb8', 4) + coin(24, 30, 10) + coin(46, 18, 7) + coin(74, 50, 9)],
    crash: ['#6d2f3b', p('M0 72V20l20 8 16-4 22 20 38 16v12z', '#8a3b46') + l('M4 16l18 8 14-4 22 24 24 12', '#ffc2b5', 4) + l('M84 44l-1 13-13-1', '#ffc2b5', 4) + coin(74, 22, 10) + l('M74 13l-4 6 6 3-3 7', '#6d2f3b', 2)],
    war: ['#3d4a63', c(48, 38, 25, '#5f86a8') + p('M30 26q8-8 16-5l2 8-9 5-5 8-7-3zM54 38l12-6 6 8-7 14-9-4zM40 52l8 2-3 7z', '#8fb08a') + l('M23 38h50M48 13q-18 25 0 50M48 13q18 25 0 50', '#ffffff38', 1.5) + l('M6 62h20l5-10 7 16 6-12 5 6h41', '#ffd98a', 3) + p('M66 10q8-7 12 0l8-3-5 8q-5 8-14 5l-7 4 3-7z', '#fff6ea')],
    ai: ['#3c3f7a', r(27, 22, 42, 34, '#d6def2', 9) + r(32, 28, 32, 17, '#232848', 6) + c(41, 36, 4, '#6ff0e0') + c(55, 36, 4, '#6ff0e0') + l('M42 51h12', '#7c88ad', 3) + l('M48 22v-9', '#d6def2', 3) + c(48, 11, 4, '#ff8fb0') + l('M27 34h-9v12M69 34h9v12M36 56v9M60 56v9', '#8f9cf0', 3) + c(18, 48, 3, '#ffd23f') + c(78, 48, 3, '#ffd23f')],
    flood: ['#5f8fb4', house(16, 28, '#e7b98a', '#b5503f') + house(56, 33, '#d8d2c0', '#5a6f8c') + p('M0 48q12-7 24 0t24 0 24 0 24 0v24H0z', '#2f6ea3') + p('M0 57q12-6 24 0t24 0 24 0 24 0v15H0z', '#245a8a') + p('M42 45l10-3 8 5q-2 6-9 5t-9-7z', '#ffd23f') + c(43, 41, 4, '#ffd23f') + p('M36 41l5-1v3z', '#ff8a3a')],
    quake: ['#b98a5e', house(14, 22, '#f0d3a4', '#a34a3a').replace(/^/, '<g transform="rotate(-9 25 40)">') + '</g><g transform="rotate(8 68 40)">' + house(58, 22, '#cfd6d8', '#55708a') + '</g>' + p('M0 44h96v28H0z', '#7a5636') + p('M44 44l6 9-5 6 7 13h9l-5-12 5-7-5-9z', '#2c1c14') + l('M5 20l4 5-4 5 4 5M91 20l-4 5 4 5-4 5', '#fff1d6', 3)],
    storm: ['#4b5872', cloud(12, 30, '#8d9ab4') + cloud(46, 24, '#a9b4ca') + bolt(40, 28, 1.25, '#ffd23f') + l('M8 42h24M4 52h34M62 44h26M60 54h20', '#d3ddf0', 3) + p('M0 64h96v8H0z', '#37512f') + l('M78 65q2-10-6-18', '#5b3d2a', 4) + p('M72 48q-14-8-20 2 10 6 20-2z', '#5f9a4c')],
    heat: ['#ef8a3c', c(48, 30, 15, '#ffe36e') + l('M48 6v5M48 49v5M24 30h5M67 30h5M31 13l4 4M65 13l-4 4M31 47l4-4M65 47l-4-4', '#ffe36e', 4) + p('M0 60q24-9 48-2t48-3v17H0z', '#c65a2a') + r(76, 16, 9, 34, '#fff6ea', 4.5) + c(80.5, 52, 8, '#fff6ea') + r(78.5, 24, 4, 28, '#e23b2e', 2) + c(80.5, 52, 5, '#e23b2e')],
    cold: ['#6fb3dc', p('M0 54q24-8 48-2t48-3v23H0z', '#eaf6ff') + l('M48 10v38M31 19l34 20M65 19L31 39M42 13l6 5 6-5M42 45l6-5 6 5', '#fff', 4) + r(66, 48, 18, 14, '#2f3a56', 2) + c(75, 55, 5, '#8fd8ff') + c(14, 18, 2.5, '#fff') + c(80, 14, 2.5, '#fff') + c(20, 40, 2, '#fff')],
    volcano: ['#7a4a55', p('M44 26q-22-4-16-16t18-4q12-10 20 2 16 0 10 14-8 8-20 4z', '#5c5560') + p('M46 24q-10-4-6-10t12-1q9-5 12 3 6 8-6 8z', '#7d7480') + p('M8 72l30-42h20l30 42z', '#4a3038') + p('M38 30h20l4 6-6 8-4-5-5 13-4-14-7 2z', '#ff7a3a') + c(28, 38, 2, '#cfc3c6') + c(76, 34, 2, '#cfc3c6') + c(16, 48, 2, '#cfc3c6')],
    sun: ['#1f2450', p('M0 40Q24 16 48 34T96 22v16Q72 50 48 46T0 58z', '#45c79a', 'opacity=".75"') + p('M0 28Q24 8 50 24T96 10v8Q72 32 48 30T0 40z', '#9a6cf0', 'opacity=".7"') + c(82, 10, 18, '#ffb23a') + c(82, 10, 12, '#ffe36e') + l('M62 20q-6 3-9 8M70 31q-3 5-3 10', '#ffd98a', 3) + p('M0 62l18-10 16 8 20-14 18 12 24-8v22H0z', '#12162f') + c(14, 12, 1.5, '#fff') + c(38, 8, 1.5, '#fff')],
    meteor: ['#2c2a5c', l('M34 40L70 6M24 22L42 6M62 48l20-18', '#ffb86a', 6, 'opacity=".55"') + l('M34 40L58 17M24 22L36 11M62 48l12-11', '#ffe9a8', 3) + p('M22 40l8-7 10 3 3 9-8 8-11-3z', '#8a7a9c') + c(31, 43, 3, '#5f5273') + c(22, 24, 5, '#8a7a9c') + c(60, 50, 5.5, '#8a7a9c') + p('M0 62q26-8 50-2t46-3v15H0z', '#3f5a4c') + p('M76 58l4-7 5 2 2 6z', '#6ff0e0')],
    police: ['#2b4470', r(18, 40, 60, 18, '#f4f6fa', 6) + p('M30 41l7-13h22l8 13z', '#dfe6f0') + p('M35 40l5-9h7v9zM50 31h8l5 9H50z', '#39506f') + r(18, 47, 60, 5, '#3f78d6') + c(33, 59, 7, '#1b2233') + c(33, 59, 3, '#9fb0c4') + c(64, 59, 7, '#1b2233') + c(64, 59, 3, '#9fb0c4') + r(40, 23, 8, 5, '#ff5a4a', 2) + r(48, 23, 8, 5, '#5ab0ff', 2) + l('M36 18l-6-6M44 15l-1-8', '#ff8a7a', 3) + l('M60 18l6-6M52 15l1-8', '#8accff', 3) + r(0, 66, 96, 6, '#1b2a45')],
    blackout: ['#171a30', r(8, 26, 20, 46, '#2a2f4c') + r(32, 14, 24, 58, '#323858') + r(60, 32, 28, 40, '#262b46') + [[12, 32], [20, 32], [12, 42], [37, 20], [47, 20], [37, 31], [47, 42], [65, 38], [77, 38]].map(q => r(q[0], q[1], 5, 6, '#454c70', 1)).join('') + r(47, 31, 5, 6, '#ffcf5a', 1) + c(76, 14, 7, '#d8def5') + c(79, 12, 6, '#171a30') + r(68, 52, 9, 16, '#fff1d6', 2) + p('M72.5 39q7 8 0 12-7-4 0-12z', '#ffb23a')],
    party: ['#6a3d8f', l('M0 12q24 14 48 4t48 0', '#fff6ea', 2) + [[10, 17, '#ff6b4a'], [28, 20, '#ffd23f'], [46, 17, '#6fd3ff'], [64, 14, '#7ee07a'], [80, 13, '#ff8fb0']].map(q => p(`M${q[0]} ${q[1]}h10l-5 11z`, q[2])).join('') + p('M20 66l12-28 16 16z', '#ffd23f') + p('M26 53l4-9 11 11-8 4z', '#ff6b4a') + l('M44 42q6-10 14-6M48 50q12-8 20 0M40 38q0-6 4-9', '#fff6ea', 3) + c(66, 38, 3, '#6fd3ff') + c(76, 56, 3, '#7ee07a') + r(60, 58, 5, 5, '#ff8fb0', 1) + r(80, 40, 5, 5, '#ffd23f', 1) + c(54, 62, 2.5, '#ffd23f')],
    chip: ['#3d6a63', r(28, 16, 40, 40, '#22303c', 5) + r(37, 25, 22, 22, '#c9d6de', 3) + p('M42 41l6-11 6 11z', '#5a7a8c') + l([22, 30, 38, 46].map(y => `M28 ${y + 2}h-9M68 ${y + 2}h9`).join('') + [34, 42, 50, 58].map(x => `M${x + 2} 16V8M${x + 2} 56v8`).join(''), '#ffd23f', 3)],
    money: ['#47703f', r(24, 10, 44, 52, '#fff6ea', 4) + l('M32 21h20M32 29h28M32 37h24', '#b9a9ba', 3) + c(58, 50, 9, '#ff6b4a') + l('M54 50l3 3 6-6', '#fff', 3) + coin(20, 56, 9) + coin(80, 46, 8) + coin(82, 34, 8)],
    bank: ['#546a92', p('M16 28l32-18 32 18z', '#fff1d6') + r(18, 28, 60, 5, '#d8c4a0') + [24, 39, 54, 67].map(x => r(x, 34, 6, 22, '#fff1d6', 1)).join('') + r(14, 56, 68, 7, '#d8c4a0', 1) + coin(48, 22, 5) + l('M6 50l6-7 5 4 7-10', '#ffd23f', 3)],
    plug: ['#3f8a7a', p('M0 60q24-8 48-2t48-3v17H0z', '#5fae62') + l('M28 62V30', '#f4f6fa', 5) + '<g transform="translate(28 28)">' + [10, 130, 250].map(a => p('M-2 0Q-4-14 0-24 4-14 2 0z', '#f4f6fa', `transform="rotate(${a})"`)).join('') + '</g>' + c(28, 28, 3.5, '#c3ccd6') + r(58, 26, 24, 20, '#2f3a48', 6) + r(63, 17, 4, 10, '#d8def0', 1) + r(73, 17, 4, 10, '#d8def0', 1) + l('M70 46v8q0 8-12 8', '#2f3a48', 4) + bolt(64, 27, .75, '#ffd23f')],
    marten: ['#5a4334', l('M0 54h38M66 54h30', '#1f2430', 7) + l('M0 54h38M66 54h30', '#4fa8e0', 3) + l('M38 54l5-5M38 54l6 3M66 54l-5-4M66 54l-6 4', '#ffd23f', 2.5) + p('M22 50Q8 44 10 24q8 2 10 14 14-10 28-4 4-14 16-14l4-6 4 7q10 4 10 12-6 6-14 5-4 16-18 16z', '#8a5a34') + p('M62 34q10 6 18-2 2 6-6 8-6 12-14 10z', '#f2dcb4') + c(71, 25, 2.2, '#1d1420') + c(82, 29, 2.2, '#1d1420')],
    house: ['#7a9a6a', house(24, 34, '#f0d3a4', '#a34a3a').replace('<rect', '<rect') + c(68, 25, 9, '#f2c9a0') + p('M58 24q1-12 11-11t9 10q-10-5-20 1z', '#6a6a78') + p('M55 60q0-24 13-24t13 24z', '#4a6a94') + r(76, 40, 13, 17, '#fff6ea', 2) + l('M79 45h7M79 50h7', '#b05040', 2) + l('M64 30h7', '#8a4a3a', 2) + r(0, 58, 96, 14, '#5a7a4c')],
    coffee: ['#6b5470', r(0, 54, 96, 18, '#4d3a52') + gpu(8, 26) + p('M50 58q18-9 34-2 6 7-10 9-26 3-24-7z', '#6a3a1c') + '<g transform="rotate(68 70 34)">' + r(58, 24, 22, 22, '#fff6ea', 4) + l('M80 29q9 0 8 6t-8 5', '#fff6ea', 4) + '</g>' + p('M58 44q-2 8 4 13l8-3q-7-5-5-11z', '#6a3a1c') + l('M20 20q-4-4 0-8M32 20q-4-4 0-8', '#cbbccb', 3)],
    calm: ['#5f93b8', c(74, 18, 9, '#ffe36e') + cloud(14, 30, '#eef4fa') + p('M0 54q24-8 48-2t48-3v23H0z', '#6fae62') + house(40, 36, '#f0d3a4', '#a34a3a')],
  };
  const pic = (k, m = '') => { const a = ART[k] || ART.calm; return `<svg viewBox="0 0 96 72" preserveAspectRatio="xMidYMid slice" aria-hidden="true" ${m}>${r(0, 0, 96, 72, a[0])}${a[1]}</svg>`; };

  // Strichsymbole für Statuschip
  const IC = { good: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4l-5.3 3 1.2-6L3.4 9.3l6-.7z"/>', bad: '<path d="M12 4L2.8 20h18.4zM12 10v4.5M12 17.4v.1"/>', ask: '<path d="M8.5 9a3.6 3.6 0 117 1c-.6 2-3.5 2.2-3.5 4.6M12 18.6v.1"/>', tab: '<path d="M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c-5 5.5-5 12.5 0 18M12 3c5 5.5 5 12.5 0 18"/>' };
  const ic = d => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;

  // ---------- Hilfen ----------
  let A = null, dlg = null, root = null, el = null, sig = '', chipSig = null, timer = 0, mute = false;
  const api = () => A && A.chip ? A : A = window.App && window.App.api && window.App.api.chip ? window.App.api : A, X = () => { const a = api(), s = a && a.s(); return s && s.x && s.x.events; };
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), mk = (cls, html, tag = 'div') => { const e = document.createElement(tag); e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const set = (n, t) => { if (n && n._t !== t) n.textContent = n._t = t; }, bar = (n, f) => { const v = `scaleX(${Math.max(0, Math.min(1, f)).toFixed(3)})`; if (n && n._f !== v) n.style.transform = n._f = v; };
  const time = t => { t = Math.max(0, Math.ceil(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, 0); }, tone = t => t > 0 ? 'evt-g' : t < 0 ? 'evt-b' : 'evt-n', eur = v => (v > 0 ? '+' : v < 0 ? '−' : '') + E.fmt(Math.abs(v)) + ' €';
  const snd = n => { try { const x = api().sfx; x && (x.play ? x.play(n) : x(n)); } catch (e) { } }, EV = () => E.events, title = x => EV().title(x.id, x.c), art = id => EV().by[id].art || EV().by[id].kind || 'calm';
  // Kraftwerke, die der Spieler noch nicht kennt, kommen weder in Folgen noch in Texten vor
  const PL = { Solarstrom: 'solar', Windstrom: 'wind' }, knows = id => { const a = api(), s = a.s(), i = E.PLANTS.findIndex(p => p.id == id); return i < 0 || a.reveal && a.reveal() || s.plants[i] > 0 || E.plantOpen(s, i); }, seen = l => l.filter(q => !PL[q.label] || knows(PL[q.label]));
  const plain = t => { if (!knows('wind')) t = t.replace(/ ?[^.!?]*Windr[äa]d[^.!?]*[.!?]/g, ''); if (!E.PLANTS.some(p => knows(p.id))) t = t.replace(/ ?[^.!?]*(Kraftwerk|Solar)[^.!?]*[.!?]/g, ''); return t; };
  const rowsHtml = l => seen(l).map(q => `<div class="kv"><span>${esc(q.label)}</span><b class="${q.good ? 'good' : 'bad'}">${esc(q.val)}</b></div>`).join('') || '<p class="small mute">Wirkt gerade nicht direkt auf deine Farm.</p>';
  const inline = l => seen(l).map(q => `<span class="${q.good ? 'good' : 'bad'}">${esc(q.label)} ${esc(q.val)}</span>`).join(', ') || '<span class="mute">keine Folgen</span>';
  function style() { if (document.getElementById('evt-css')) return; const s = document.createElement('style'); s.id = 'evt-css'; s.textContent = CSS; document.head.append(s); }
  const helpText = (s, id) => { const h = EV().helper(s, id), q = h && E.STAFF.findIndex(p => p.name == h.name); return !h || q >= 0 && !s.staff[q] && !E.staffOpen(s, q) ? '' : h.cut ? `${h.name} mildert den Schaden um ${Math.round(h.cut * 100)} %.` : `Tipp: ${h.name} im Team mildert so etwas.`; };

  // ---------- Dialoge ----------
  const closeDlg = () => { const f = dlg && dlg.close; dlg = null; if (f) try { f(); } catch (e) { } };
  function open(o, body, buttons, live) { closeDlg(); const me = dlg = { live, id: o.id }; me.close = api().dialog({ title: o.title, el: body, buttons, big: true }); if (dlg == me) me.body = body; }
  const dropBan = () => { const b = document.querySelector('.ban.evt-ban'); if (b) { mute = true; b.click(); mute = false; } }; // Banner der Oberfläche wegräumen, wenn es überholt ist
  function details() {
    const x = X(); if (!x || mute) return; if (x.choice) return ask(); if (!x.cur) return api().open && api().open('boerse', 'events'); const s = api().s(), cur = x.cur, r = cur.opt != null ? EV().by[cur.id].opts[cur.opt] : null, help = helpText(s, cur.id);
    const b = mk('list', `${pic(art(cur.id), 'class="evt-pic"')}<p>${esc(plain(EV().text(cur.id, cur.c)))}</p>${r ? `<p class="small mute">Deine Wahl: ${esc(r.t)}</p>` : ''}<div class="evt-rows">${rowsHtml(EV().effects(s))}</div>${help ? `<p class="small mute">${esc(help)}</p>` : ''}<div class="evt-left"><span>Noch</span><div class="bar"><i></i></div><output></output></div>`);
    open({ id: cur.id, title: title(cur) }, b, [{ label: 'Alles klar', kind: 'gold' }], () => { const y = X(); if (!y || !y.cur || y.cur.id != cur.id) return closeDlg(); time2(b, y.cur.dur - y.cur.t, y.cur.dur); }); if (dlg) dlg.live();
  }
  const time2 = (b, left, all) => { set(b.querySelector('output'), time(left)); bar(b.querySelector('.bar>i'), left / all); };
  function optBtns() { // Möglichkeiten als große Knöpfe
    const s = api().s(), d = api().d(), x = X(), w = mk('evt-opts'); EV().by[x.cur.id].opts.forEach((_, k) => {
      const o = EV().optInfo(s, d, k), pr = q => Math.round(q * 100) + ' %', f = o.p < 1 ? `<span class="f">${pr(o.p)}: ${inline(o.win)}</span><span class="f">${pr(1 - o.p)}: ${o.lose.length ? inline(o.lose) : o.cost ? '<span class="bad">Einsatz weg</span>' : inline([])}</span>` : `<span class="f">${inline(o.win)}</span>`;
      const b = mk('evt-opt', `<span class="h"><b>${esc(o.t)}</b><i class="${o.cost ? '' : 'free'}">${o.cost ? 'Kostet ' + E.fmt(o.cost) + ' €' : o.p < 1 ? 'Riskant' : 'Sicher'}</i></span><p>${esc(plain(o.text))}</p>${f}`, 'button'); b.type = 'button'; b._k = k; b.disabled = !o.can; b.onclick = () => choose(k); w.append(b);
    }); return w;
  }
  const sync = w => { const s = api().s(), x = X(); if (x.choice) for (const b of w.children) { const no = x.choice.cost[b._k] > s.eur; if (b.disabled != no) b.disabled = no; } };
  function ask() {
    const x = X(); if (!x || !x.choice) return; const cur = x.cur, s = api().s(), help = helpText(s, cur.id), b = mk('list', `<p>${esc(plain(EV().text(cur.id, cur.c)))}</p>${help ? `<p class="small mute">${esc(help)}</p>` : ''}`), w = optBtns(); b.style.gap = '12px'; b.append(w, mk('evt-left', '<span>Sonst sichere Wahl in</span><div class="bar"><i></i></div><output></output>'));
    open({ id: cur.id, title: title(cur) }, b, [{ label: 'Später', kind: '' }], () => { const y = X(); if (!y || !y.choice) return closeDlg(); time2(b, y.choice.left, EV().Z.wait); sync(w); }); if (dlg) dlg.live();
  }
  function choose(k) {
    const a = api(); let r = null; const ev = []; a.act((s, d) => { r = EV().choose(s, d, k, (n, q) => ev.push([n, q])); }); if (!r) return a.toast('Dafür reicht das Geld nicht', 'bad'); closeDlg(); ev.forEach(([n, q]) => a.emit(n, q)); tick();
  }

  // ---------- Takt: Chip und offener Dialog, einmal je Sekunde ----------
  let newsSig = '';
  function newsChip(a) { // laufende Wirkung der neuesten Nachricht
    const r = E.newsRun ? E.newsRun(a.s())[0] : null, q = r && r.rows[0], t = r ? `${q.label} ${q.val} ${time(r.left)}` : ''; if (t === newsSig) return; newsSig = t;
    a.chip('news', r ? { text: t, icon: q.good ? IC.good : IC.bad, kind: q.good ? 'good' : 'warn', onTap: () => a.open('boerse', /schürfen/.test(q.label) && a.s().coin != r.c ? 'coin' : 'events') } : null);
  }
  function tick() {
    const a = api(), x = X(); if (!a || !x) return; newsChip(a); const cur = x.cur; if (dlg) { if (!dlg.body || dlg.body.isConnected) { if (dlg.live) dlg.live(); } else dlg = null; }
    if (!cur) { if (chipSig !== '') { chipSig = ''; a.chip('events', null); } return; }
    const e = EV().by[cur.id], q = x.choice, t = (q ? 'Entscheiden ' + time(q.left) : title(cur) + ' ' + time(cur.dur - cur.t)); if (t === chipSig) return; chipSig = t;
    a.chip('events', { text: t, icon: q ? IC.ask : e.tone < 0 ? IC.bad : IC.good, kind: q ? 'boost' : e.tone < 0 ? 'warn' : e.tone > 0 ? 'good' : '', onTap: details });
  }
  const run = () => { if (!timer) timer = setInterval(() => { try { tick(); } catch (e) { if (!run.err) console.error('Ereignisse', e); run.err = 1; } }, 1000); };

  // ---------- Reiter ----------
  function draw() {
    const s = api().s(), x = X(), cur = x.cur; el = {}; root.replaceChildren();
    const card = mk('card ' + (cur ? 'evt-cur ' + tone(EV().by[cur.id].tone) : ''));
    if (cur) {
      card.innerHTML = `<div class="t">${pic(art(cur.id))}<span><h3>${esc(title(cur))}</h3><p class="small mute">${esc(plain(EV().text(cur.id, cur.c)))}</p></span></div><div></div>`; const b = card.lastChild; if (x.choice) b.append(el.opts = optBtns()); else b.append(mk('evt-rows', rowsHtml(EV().effects(s))));
      b.append(el.left = mk('evt-left', `<span>${x.choice ? 'Sonst sichere Wahl in' : 'Noch'}</span><div class="bar"><i></i></div><output></output>`));
    } else { card.innerHTML = `<div class="evt-calm">${pic('calm')}<div><h3>Gerade ist alles ruhig</h3><p class="small mute"></p></div></div>`; el.warn = card.querySelector('p'); }
    const n = E.EVENTS.filter(e => x.seen[e.id]).length, sum = Object.values(x.seen).reduce((a, b) => a + b, 0);
    root.append(card, mk('card', `<div class="kv" style="padding-top:0"><span>Verschiedene Ereignisse erlebt</span><b>${n}</b></div><p class="small mute" style="margin-top:4px">${sum == 1 ? 'Ein Ereignis' : E.fmt(sum) + ' Ereignisse'} insgesamt. Während du weg bist, passiert nichts Schlimmes.</p>`), mk('evt-h', 'Nachrichten', 'h3'), el.news = mk('card evt-news'), mk('evt-h', 'Zuletzt passiert', 'h3')); el.newsK = '';
    if (!x.log.length) root.append(mk('empty', 'Noch nichts passiert. Das ändert sich.'));
    x.log.forEach(q => root.append(mk('evt-log', `${pic(art(q.id))}<span><b>${esc(title(q))}</b><small>${esc(q.msg || plain(EV().text(q.id, q.c)))}</small></span><span class="${q.got > 0 ? 'good' : q.got < 0 ? 'bad' : ''}">${Math.abs(q.got) >= .005 ? eur(q.got) : ''}</span>`)));
  }
  function newsList(s) {
    const x = s.x.news, run = E.newsRun(s), k = x.log.map(l => l.at + l.t).join() + '|' + run.map(r => r.id + Math.ceil(r.left)).join(); if (k === el.newsK) return; el.newsK = k;
    el.news.innerHTML = x.log.length ? x.log.slice(0, 6).map((l, i) => { const r = l.id && run.find(r => r.id == l.id && x.log.findIndex(q => q.id == l.id) == i); return `<div class="evt-n1"><i class="${l.dir > 0 ? 'good' : 'bad'}">${l.dir > 0 ? '▲' : '▼'}</i><span>${esc(l.t)}${l.id ? `<small>${r ? inline(r.rows) + ', noch ' + time(r.left) : E.newsRows(l.id, l.c).map(q => esc(q.label + ' ' + q.val)).join(', ') + ', vorbei'}</small>` : ''}</span></div>`; }).join('') : '<p class="small mute">Noch keine Nachrichten.</p>';
  }
  function update() {
    const x = X(); if (!root || !x) return; if (el && el.news && E.newsRun) newsList(api().s()); const cur = x.cur, k = [cur && cur.id, cur && cur.opt, !!x.choice, x.log.length, x.log[0] && x.log[0].at, cur && x.seen[cur.id]].join(); if (k !== sig) { sig = k; draw(); }
    if (cur) { const q = x.choice; time2(el.left, q ? q.left : cur.dur - cur.t, q ? EV().Z.wait : cur.dur); if (el.opts) sync(el.opts); }
    else set(el.warn, x.plan && api().d().warn ? `Timo Schlagzeil flüstert: ${EV().title(x.plan, null)}` : 'Die Welt holt kurz Luft. Lange dauert das nie.');
  }

  // ---------- Sandbox ----------
  function pickDlg(a) {
    const sel = mk('', E.EVENTS.map(e => `<option value="${e.id}">${esc(e.name)}</option>`).join(''), 'select'); sel.setAttribute('aria-label', 'Ereignis'); const b = mk('list'); b.append(sel);
    a.dialog({ title: 'Ereignis auslösen', el: b, buttons: [{ label: 'Abbrechen', kind: '' }, { label: 'Auslösen', kind: 'gold', run: () => fire(a, sel.value) }] });
  }
  function fire(a, id) { const ev = []; a.act((s, d) => E.events.trigger(s, d, id, (n, q) => ev.push([n, q]))); ev.forEach(([n, q]) => a.emit(n, q)); }

  (window.MODUI = window.MODUI || []).push({
    id: 'events', title: 'Ereignisse', tab: 'boerse', icon: IC.tab, order: 30, quiet: 1, locked: s => { const x = s.x && s.x.events; return x && (x.cur || Object.keys(x.seen).length) ? false : 'Noch ist nichts passiert'; },
    init(a) { A = a; style(); run(); },
    mount(target, a) { A = a; style(); run(); root = mk('list'); target.append(root); sig = ''; update(); }, update, unmount() { if (root) root.remove(); root = null; },
    badge: s => !!(s.x && s.x.events && s.x.events.choice),
    onEvent(n, q, a) {
      if (a) A = a; run(); if (!n.startsWith('events:')) return;
      if (n == 'events:start') { const x = X(); chipSig = null; tick(); if (q.choice || EV().by[q.id].r > 1) snd(window.TON?.['ev_' + q.id] ? 'ev_' + q.id : q.tone < 0 ? 'ev_schlecht' : q.tone ? 'ev_gut' : 'ev_egal'); if (x) a.banner({ title: q.name, text: plain(q.text) + '\n' + (q.choice ? 'Antippen und entscheiden' : seen(EV().effects(a.s())).slice(0, 2).map(r => r.label + ' ' + r.val).join(', ')), kind: 'evt-ban.' + tone(q.tone), icon: pic(q.art), ms: q.choice ? 12000 : 7500, onTap: details }); }
      else if (n == 'events:warn') a.toast(`Aus der Redaktion: Gleich „${q.name}“`, 'info');
      else if (n == 'events:chosen') { dropBan(); a.toast(q.msg + (Math.abs(q.got) >= .005 ? ` (${eur(q.got)})` : ''), !q.win || q.risk && q.got < 0 ? 'bad' : q.risk ? 'good' : 'info'); if (!q.auto) snd(q.win ? q.risk ? 'ev_wahl_gut' : 'ev_wahl_ok' : 'ev_wahl_pech'); if (q.auto && dlg) closeDlg(); chipSig = null; tick(); }
      else if (n == 'events:end') { chipSig = null; tick(); if (dlg && dlg.id == q.id) closeDlg(); }
    },
    dev: [{ label: 'Ereignis auswählen', run: pickDlg }, { label: 'Zufälliges Ereignis', run: a => fire(a) }, { label: 'Ereignis beenden', run: a => { const ev = []; a.act(s => E.events.stop(s, (n, q) => ev.push([n, q]))); ev.forEach(([n, q]) => a.emit(n, q)); } }],
  });
})();
