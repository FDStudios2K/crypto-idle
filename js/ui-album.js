/* Sammelalbum: Seiten mit Aufklebern, die der Spieler selbst einklebt. Regeln in mod-album.js, Zeichnungen in AlbumArt */
window.AlbumArt = (() => {
  const D = '#33213b', p = (d, f, x = '') => `<path d="${d}" fill="${f}" ${x}/>`, c = (x, y, r, f, z = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${z}/>`, r = (x, y, w, h, f, q = 3, z = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${f}" ${z}/>`, l = (d, f = D, w = 2.5) => `<path d="${d}" fill="none" stroke="${f}" stroke-width="${w}"/>`, eyes = (x, y, g) => c(x, y, 2, D, 'stroke="none"') + c(x + g, y, 2, D, 'stroke="none"');
  const A = { // Kuriositäten, je 64 x 64
    stick: r(12, 26, 30, 16, '#4a7de0') + r(42, 29, 12, 10, '#d5dbe4', 1) + l('M46 32v0M46 36v0') + c(20, 34, 3, '#ffd23f'),
    fan: c(32, 32, 23, '#ffd23f') + p('M32 32C24 18 36 12 41 17C44 22 38 28 32 32C48 30 51 41 46 46C40 49 35 41 32 32C28 48 16 48 15 41C15 34 24 32 32 32z', '#c98f12') + c(32, 32, 5, '#fff0b0'),
    floppy: p('M12 12h34l7 7v33H12z', '#3f5fc4') + r(21, 12, 20, 14, '#cfd6e0', 1) + r(33, 14, 5, 9, D, 1, 'stroke="none"') + r(18, 33, 28, 19, '#fff6ea', 1) + l('M23 39h18M23 45h12', '#b89fbd', 2),
    duck: p('M12 36c0 14 9 18 21 18c14 0 21-8 20-20c-6 5-10 3-14 1c4-4 6-8 5-13C43 13 36 10 30 11c-8 1-12 8-10 15c1 4 3 6 5 8c-5 3-9 3-13 2z', '#ffd23f') + p('M20 22c-6 0-9 2-11 5c5 3 9 2 12 0z', '#ff8b3d') + eyes(29, 20, 0) + l('M32 42c5 3 9 2 12-1', '#c98f12'),
    mug: p('M14 20h30v28c0 4-3 6-6 6H20c-3 0-6-2-6-6z', '#e2574c') + l('M44 27h5c7 0 7 15 0 15h-5', D, 3) + c(29, 37, 8, '#ffd23f') + l('M29 33v8') + l('M22 14c-3-3 2-5 0-8M32 14c-3-3 2-5 0-8', '#c3b1c4'),
    key: c(20, 24, 12, '#ffd23f') + c(20, 24, 5, '#fff6ea') + p('M28 31l22 20-3 4-5-4-3 3-4-3 3-4-13-12z', '#ffd23f'),
    cactus: p('M26 46V18c0-9 13-9 13 0v28z', '#4fae62') + p('M26 36c-10 0-13-4-13-13c0-4 6-4 6 0c0 5 2 7 7 7z', '#4fae62') + p('M39 32c8 0 10-3 10-9c0-4-6-4-6 0c0 2-1 4-4 4z', '#4fae62') + p('M19 44h27l-4 14H23z', '#d9773f') + c(32, 11, 4, '#ff8fb0') + l('M32 22v3M32 31v3', '#d9f2c9', 2),
    hdd: r(14, 9, 36, 46, '#9aa4b2', 5) + c(32, 28, 14, '#e6ebf1') + c(32, 28, 4, '#9aa4b2') + l('M44 48L35 32', D, 3) + p('M10 50c5-6 9 2 14-3c4 5 8 0 9 7c-7 5-18 4-23-4z', '#7a5a33'),
    rocket: p('M32 5c11 8 13 22 9 38H23C19 27 21 13 32 5z', '#fff6ea') + p('M22 30l-9 11v8l11-6zM42 30l9 11v8l-11-6z', '#e2574c') + c(32, 24, 6, '#6fd3ff') + p('M26 45h12c0 6-3 9-6 14c-3-5-6-8-6-14z', '#ff9a3c'),
    note: p('M11 12h42v30L42 53H11z', '#ffe26b') + p('M42 53V42h11z', '#d9b52e') + `<text x="29" y="37" font-size="17" font-weight="700" text-anchor="middle" fill="${D}" stroke="none" font-family="Rubik,system-ui" transform="rotate(-6 29 35)">1234</text>`,
    banana: r(5, 5, 54, 54, '#d8e6ee', 4) + p('M18 18c2 18 13 28 30 26c2 0 2 4 0 5C28 54 12 40 13 19c0-3 5-4 5-1z', '#ffd23f') + p('M20 41l20-16 6 7-20 16z', '#b9bfc7'),
    disc: c(32, 32, 23, '#dfe6f2') + p('M32 32L20 12a23 23 0 0118-2zM32 32l12 20a23 23 0 01-18 2z', '#9fd8ff', 'stroke="none"') + p('M32 32l21-9a23 23 0 012 12z', '#ffb3d1', 'stroke="none"') + c(32, 32, 7, '#fff') + c(32, 32, 2.5, D),
    crown: p('M9 46l-2-28 13 11L32 11l12 18 13-11-2 28z', '#ffd23f') + r(9, 46, 46, 8, '#d9a92e', 2) + c(32, 38, 4, '#e2574c') + c(20, 40, 2.5, '#6fd3ff') + c(44, 40, 2.5, '#6fd3ff'),
    glasses: p('M4 25h56v6h-3v8H39v-8h-5v8H15v-4H11v-4H4z', D, 'stroke="#fff6ea" stroke-width="1.500"') + l('M19 30h4v4h4M43 30h4v4h4', '#fff6ea', 3) + l('M24 50c5 4 11 4 16 0', D, 3),
    modem: r(8, 30, 48, 20, '#e9dfcf') + l('M15 30L10 12M49 30l5-18', D, 3) + c(18, 40, 3, '#7ee07a') + c(27, 40, 3, '#ffd23f') + c(36, 40, 3, '#ff6b4a') + l('M27 20c3-4 7-4 10 0M22 15c6-7 14-7 20 0', '#8b5cf0'),
    egg: p('M32 7c11 0 19 17 19 29c0 12-8 20-19 20s-19-8-19-20C13 24 21 7 32 7z', '#5dc08a') + p('M22 24l6 5 4-6 5 6 6-5v8l-6 5-5-5-5 5-5-5z', '#c9f0b8') + c(24, 46, 3, '#c9f0b8') + c(39, 47, 4, '#c9f0b8') + l('M36 9l-3 6 5 3', D, 2),
    gnome: p('M18 30C20 17 28 8 36 5c3 9 8 16 10 25z', '#e2574c') + c(32, 33, 9, '#f6c79c') + p('M16 32c3 5 9 5 16 5s13 0 16-5c2 13-6 21-16 25c-10-4-18-12-16-25z', '#fff') + eyes(28, 32, 8) + c(32, 37, 3, '#ef9f7a'),
    brick: p('M8 24l10-8h38v22l-10 9H8z', '#b8502f') + p('M8 24h38v23H8z', '#d56a42') + c(18, 35, 3.5, '#8a3a20') + c(27, 35, 3.5, '#8a3a20') + c(36, 35, 3.5, '#8a3a20') + l('M46 24l10-8'),
    pizza: p('M32 58L8 17c14-10 34-10 48 0z', '#ffcf5a') + p('M8 17c14-10 34-10 48 0l-3 6c-13-8-29-8-42 0z', '#c97b35') + c(27, 29, 4.5, '#d9402f') + c(40, 28, 4.5, '#d9402f') + c(33, 42, 4.5, '#d9402f'),
    moon: p('M44 47A22 22 0 1130 8a18 18 0 0014 39z', '#ffe28a') + c(24, 24, 3, '#e5bd4e') + c(20, 36, 2, '#e5bd4e') + p('M48 12l2 5 5 2-5 2-2 5-2-5-5-2 5-2z', '#fff6ea') + l('M44 34h8l-8 9h8', '#8b5cf0'),
    toast: p('M12 24c-6-10 4-14 20-14s26 4 20 14v28H12z', '#5c3b2a') + p('M18 25c-4-7 4-9 14-9s18 2 14 9v21H18z', '#33241d') + l('M25 36c3-3 11-3 14 0', '#ff7a4a') + eyes(26, 28, 12).replace(/#33213b/g, '#ff7a4a'),
    hair: r(8, 16, 48, 32, '#9aa4b2', 4) + c(24, 32, 12, '#5a6472') + l('M24 20v24M12 32h24', '#9aa4b2', 2) + l('M20 34c8-10 14 8 20-2s12 2 16-10', '#ff9a3c', 3) + l('M30 42c6-8 10 4 18-5', '#ff9a3c', 3),
    storm: p('M15 36c-10-1-9-14 1-14c2-11 18-13 23-4c10-3 16 6 12 12c-2 4-5 6-9 6z', '#8b7ae0') + p('M34 30l-11 14h8l-3 14 14-18h-8l5-10z', '#ffd23f'),
    leet: p('M10 56C10 24 18 8 32 8s22 16 22 48z', '#3d4a5c') + p('M20 42c0-15 4-22 12-22s12 7 12 22c0 8-24 8-24 0z', '#141019') + eyes(27, 34, 10).replace(/#33213b/g, '#7ee07a') + l('M27 42h10', '#7ee07a', 2),
  };
  const Y = '#ffd23f', R = '#e2574c', B = '#4a7de0', G = '#4fae62', cloud = f => p('M15 34c-10-1-9-14 1-14c2-11 18-13 23-4c10-3 16 6 12 12c-2 4-5 6-9 6z', f);
  const EV = { // Weltereignisse nach art aus E.EVENTS
    hype: l('M9 54V10M9 54h46', D, 3) + l('M14 46l11-12 9 7 17-23', G, 5) + p('M42 16l13-3-2 14z', G), crash: l('M9 54V10M9 54h46', D, 3) + l('M14 16l11 12 8-5 16 20', R, 5) + p('M40 45l14 3-1-14z', R),
    ai: r(13, 18, 38, 32, '#9fd8ff', 8) + r(19, 25, 26, 13, D, 6) + c(26, 31, 2.5, '#7ee07a', 'stroke="none"') + c(38, 31, 2.5, '#7ee07a', 'stroke="none"') + l('M26 44h12M32 18V9') + c(32, 9, 3, R), flood: p('M18 34V22l14-12 14 12v12z', '#fff6ea') + p('M14 24L32 8l18 16-4 3-14-12-14 12z', R) + p('M6 38c6-6 9 4 17-1s9 5 17-1 10 4 18 0v18H6z', B) + l('M12 48c6-4 8 3 14 0s8 3 14 0', '#bfe0ff'),
    quake: p('M8 50V24l12-10 12 10v26z', '#e9dfcf') + p('M36 50V20h20v30z', '#c3a7cf') + p('M4 50h22l5-9 4 9 3-6 4 6h18v8H4z', '#a5744a') + l('M20 14l3 9-5 6 6 7M46 20l-3 8 5 5'), heat: r(26, 7, 12, 34, '#fff6ea', 6) + c(32, 46, 10, R) + r(29.5, 18, 5, 26, R, 2, 'stroke="none"') + l('M46 14c4 4-3 6 1 11M52 12c4 4-3 6 1 11M15 14c4 4-3 6 1 11', '#ff9a3c'),
    cold: c(32, 32, 24, '#cfeeff') + l('M32 13v38M15.500 22.500l33 19M48.500 22.500l-33 19M27 17l5 5 5-5M27 47l5-5 5 5', B, 3.5), storm: cloud('#8b9ac0') + l('M14 42h26c8 0 8 10 1 10M10 50h18', B, 3.5), volcano: p('M6 54l17-30h18l17 30z', '#8a5a44') + p('M23 24h18l4 8-6 9-5-8-5 10-5-9-5 1z', '#ff7a2f') + p('M27 22c-9-1-9-12 0-12c2-7 13-6 13 1c9 0 8 11 0 11z', '#a9a3ad'),
    sun: c(32, 32, 13, Y) + l('M32 6v7M32 51v7M6 32h7M51 32h7M14 14l5 5M45 45l5 5M50 14l-5 5M19 45l-5 5', '#ff9a3c', 4), meteor: p('M10 8l26 16 6 6-14 14-5-7z', '#ff9a3c') + p('M22 8l18 16-10 10z', Y) + c(41, 43, 13, '#8b7a72') + c(38, 40, 3, '#6b5b54') + c(46, 47, 2.5, '#6b5b54'), war: p('M32 7l21 7c1 21-6 35-21 43C17 49 10 35 11 14z', '#8d99a6') + p('M32 7v50C17 49 10 35 11 14z', '#6d7985') + l('M25 24l14 14M39 24L25 38', '#fff6ea', 4),
    party: p('M9 55l12-32 20 20z', Y) + l('M17 34l13 13M13 45l6 6', R, 3.5) + l('M33 23c2-6-3-7 0-13M43 33c6-2 7 3 13 0M38 26l11-13', B) + c(24, 11, 2.5, R) + c(52, 20, 2.5, G) + c(47, 45, 2.5, '#8b5cf0'), chip: l('M22 8v48M32 8v48M42 8v48M8 22h48M8 32h48M8 42h48', '#8d99a6', 3) + r(15, 15, 34, 34, '#2f8f5a', 4) + r(23, 23, 18, 18, Y, 2), police: r(12, 34, 40, 14, '#fff6ea', 5) + p('M18 34l6-10h18l6 10z', '#9fd8ff') + r(12, 38, 40, 5, B, 1) + r(27, 16, 10, 8, '#4a7de0') + c(21, 49, 5, D) + c(43, 49, 5, D) + l('M20 16l-5-4M44 16l5-4', R, 3),
    money: r(6, 19, 52, 28, '#6fc97e') + c(32, 33, 9, '#e5ffe2') + l('M35 29c-7-4-9 11 0 8M25 32h7M25 35h6', D, 2) + c(13, 33, 2, '#e5ffe2') + c(51, 33, 2, '#e5ffe2'), bank: p('M8 24L32 9l24 15z', '#e9dfcf') + r(8, 48, 48, 7, '#e9dfcf', 2) + r(14, 26, 7, 20, '#fff', 1) + r(28.5, 26, 7, 20, '#fff', 1) + r(43, 26, 7, 20, '#fff', 1) + c(32, 18, 3, Y), blackout: p('M24 42c-13-9-9-32 8-32s21 23 8 32z', '#6b5b76') + r(24, 43, 16, 11, '#a9a3ad') + l('M12 12l40 40', R, 5),
    plug: p('M20 24h24v12c0 7-5 11-12 11s-12-4-12-11z', G) + l('M26 24V11M38 24V11', D, 4) + l('M32 47v11', D, 4), marten: p('M10 14l10 5c6-3 18-3 24 0l10-5-3 17c0 14-9 23-19 23S13 45 13 31z', '#8a5a34') + p('M24 36h16c2 9-3 16-8 16s-10-7-8-16z', '#fff0d8') + eyes(24, 30, 16) + c(32, 38, 3, D) + l('M27 45c3 3 7 3 10 0', D, 2), house: p('M14 54V28l18-16 18 16v26z', '#ffcf9a') + p('M8 31L32 9l24 22-4 4-20-18-20 18z', R) + r(27, 38, 10, 16, '#8a5a34', 1) + c(47, 45, 8, '#cfeeff') + l('M53 51l6 6', D, 4),
    coffee: p('M12 12h26l-3 20H15z', '#fff6ea') + p('M14 20h22l-2 12H16z', '#8a5a34') + p('M8 48c-1-8 9-6 11-13h12c2 8 22 3 24 13c1 10-46 9-47 0z', '#7a4a2a') + l('M18 48h8M34 50h9', '#b98a63'),
  };
  const event = (k, n) => EV[k] ? `<svg class="stk" viewBox="0 0 64 64" stroke="${D}" stroke-width="2.200" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${EV[k]}</svg>` : world(n);
  const curio = id => `<svg class="stk" viewBox="0 0 64 64" stroke="${D}" stroke-width="2.200" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${A[id] || A.key}</svg>`;
  const rosette = (n, g) => `<svg class="stk" viewBox="0 0 64 64" stroke="${D}" stroke-width="2.200" stroke-linejoin="round" aria-hidden="true">${p('M22 38l-6 20 9-4 5 7 5-19zM42 38l6 20-9-4-5 7-3-19z', '#e2574c')}${c(32, 26, 19, g)}${c(32, 26, 13, '#fff6ea')}${p('M25 20h14v5c0 9-14 9-14 0zM32 32v4M27 37h10', '#ffd23f')}</svg>`;
  const world = n => `<svg class="stk" viewBox="0 0 64 64" stroke="${D}" stroke-width="2.200" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${r(9, 12, 46, 40, '#fff6ea')}${p('M9 15a3 3 0 013-3h40a3 3 0 013 3v8H9z', ['#e2574c', '#4a7de0', '#4fae62', '#8b5cf0', '#ff9a3c'][n % 5])}${r(14, 28, 16, 18, ['#ffd23f', '#6fd3ff', '#ff8fb0'][n % 3], 2)}${l('M35 30h14M35 36h14M35 42h9', '#b89fbd', 2.5)}</svg>`;
  return { curio, rosette, event };
})();
(() => {
  if (typeof E == 'undefined' || !E.ALBUM) return;
  const A = E.ALBUM, still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const h = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; if (tag == 'button') e.type = 'button'; for (const k of kids.flat()) if (k != null) e.append(k); return e; }, on = (e, f) => (e.addEventListener('click', f), e), tx = (e, v) => { if (e._t !== v) { e._t = v; e.textContent = v; } };
  const CSS = `
.al-all{position:sticky;top:-4px;z-index:5;margin:-4px -12px 0;padding:6px 12px 10px;background:var(--panel)}.al-all .btn{width:100%}
.al-tabs{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;margin:0 -12px;padding:4px 12px 0;touch-action:pan-x;overscroll-behavior:contain}.al-tabs::-webkit-scrollbar{display:none}
.al-tabs button{position:relative;flex:none;min-height:46px;padding:0 13px 4px;border-radius:14px 14px 0 0;background:#8d6f86;color:#2b1f30;font-size:14px;font-weight:600;white-space:nowrap}.al-tabs button.on{background:#f6ead3}.al-tabs button.full::before{content:"★ ";color:#7a4a00}
.al-tabs button.neu::after{content:"";position:absolute;right:3px;top:3px;width:12px;height:12px;border-radius:50%;background:var(--hot);box-shadow:0 0 0 2px var(--panel)}
.al-page{position:relative;background:#f6ead3;color:#3b2747;border-radius:4px 18px 18px 18px;padding:14px 12px 16px;box-shadow:inset 9px 0 12px -9px #a5876055,0 5px 0 #cdb68f,0 10px 0 #a68e69;margin-bottom:12px}
.al-page h3{font-size:22px}.al-head{display:flex;justify-content:space-between;align-items:baseline;gap:10px}.al-head b{font:400 19px var(--num)}
.al-bar{position:relative;height:12px;border-radius:9px;background:#dcc8a4;margin:9px 0 7px}.al-bar i{display:block;height:100%;border-radius:9px;background:#d9662f;transition:width .3s}.al-bar s{position:absolute;top:-2px;width:3px;height:16px;border-radius:2px;background:#8e7349}
.al-bonus{font-size:14px;font-weight:600;color:#7a3d16}.al-bonus.on{color:#24692a}.al-sub{font-size:13px;color:#654d5e}
.al-info{position:sticky;top:60px;z-index:4;background:#3b2747;color:var(--ink);border-radius:14px;padding:9px 12px;margin:10px 0 12px;min-height:58px;font-size:14px;display:flex;gap:10px;align-items:center}.al-info>span{flex:1;min-width:0}.al-info b{display:block;font:400 17px/1.15 var(--num);color:var(--gold)}
.al-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px 8px}.al-grid.w3{grid-template-columns:repeat(3,minmax(0,1fr))}
.al-s{position:relative;display:flex;flex-direction:column;align-items:center;gap:5px;min-width:0;font-size:13px;line-height:1.15;color:#3b2747;font-weight:500}.al-s>span{overflow-wrap:break-word;-webkit-hyphens:auto;hyphens:auto;letter-spacing:-.015em;max-width:100%;text-align:center}
.al-s .slot{position:relative;width:100%;aspect-ratio:1;border-radius:14px;display:grid;place-items:center}.al-grid.w3 .slot{aspect-ratio:3/2}
.al-s.no .slot{border:2.500px dashed #a88d68;color:#a88d68;font:400 24px var(--num)}.al-s.no>span{color:#755e6e}
.al-k{position:absolute;inset:1px;border-radius:14px;background:#fff;box-shadow:0 1px 3px #0005;padding:4px;transform:rotate(var(--a));display:grid;place-items:center;overflow:hidden}.al-k img{width:100%;height:100%;object-fit:cover;border-radius:10px;display:block;min-height:0;background:#3a2a40}.al-k .stk{width:92%;height:92%}.al-k .sym{width:76%;height:auto;aspect-ratio:1;font-size:30px;font-style:normal}
.al-k .tag{position:absolute;right:4px;bottom:4px;width:24px;height:24px;border-radius:50%;background:#4fae62;color:#fff;display:grid;place-items:center;box-shadow:0 0 0 2px #fff}.al-k .tag svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
.al-s.neu .slot{border:2.500px dashed #d9662f}.al-s.neu .al-k{transform:rotate(9deg) translate(4px,-7px) scale(.94);box-shadow:0 9px 14px #0006;animation:al-wob 1.4s ease-in-out infinite;background:linear-gradient(135deg,#fff 0 70%,#ffe08a)}.al-s.neu>span{color:#9a3c0e;font-weight:700}
.al-s.neu .al-k::after{content:"";position:absolute;inset:0;background:linear-gradient(110deg,transparent 35%,#ffffffb0 50%,transparent 65%);background-size:260% 100%;animation:al-shine 1.8s linear infinite}
.al-s>.al-st{display:flex;justify-content:center;gap:1px;height:14px;font-size:13px;line-height:14px;letter-spacing:0;color:#d3c09c}.al-st i{font-style:normal}.al-st i.on{color:#d98a00}.al-st i.neu{color:#d9402f;animation:pulse 1s infinite}
.al-foot{display:flex;gap:10px;justify-content:space-between;align-items:center}.al-foot .btn{flex:1}
.al-bit{position:fixed;left:0;top:0;pointer-events:none;z-index:70;color:#ffd23f;font-size:17px;text-shadow:0 0 3px #7a4a00}
@keyframes al-wob{0%,100%{transform:rotate(9deg) translate(4px,-7px) scale(.94)}50%{transform:rotate(5deg) translate(3px,-10px) scale(.97)}}@keyframes al-shine{from{background-position:130% 0}to{background-position:-130% 0}}
@media(max-width:374px){.al-s{font-size:13px}.al-grid{gap:10px 6px}}`;
  const css = () => { if (!document.getElementById('al-css')) { const s = h('style'); s.id = 'al-css'; s.textContent = CSS; document.head.append(s); } };
  const img = (src, alt) => { const i = h('img'); i.src = src; i.alt = ''; i.draggable = false; i.loading = 'lazy'; i.decoding = 'async'; if (alt) i.onerror = () => { const s = h('span'); s.style.display = 'contents'; s.innerHTML = alt; i.replaceWith(s); }; return i; };
  const CHK = '<svg viewBox="0 0 24 24"><path d="M4.500 12.500l5 5 10-11"/></svg>', UPA = '<svg viewBox="0 0 24 24"><path d="M4 16l6-6 4 3 6-8M15 5h5v5"/></svg>', CAP = '<svg viewBox="0 0 24 24"><path d="M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5"/></svg>';
  function art(it) { // Inhalt eines Aufklebers
    const k = h('span', 'al-k'), n = [...it.id].reduce((a, c) => a * 31 + c.charCodeAt(0) & 1023, 7); k.style.setProperty('--a', (n % 9 - 4) * .8 + 'deg'); const tag = t => { const e = h('i', 'tag'); e.innerHTML = t; k.append(e); };
    if (it.art == 'card') k.append(img(E.CARDS[it.i].bild)); else if (it.art == 'loc') k.append(img(`img/loc-${it.i}.webp`)); else if (it.art == 'plant') k.append(img(`img/plant-${it.i}.webp`));
    else if (it.art == 'staff' || it.art == 'pro') { k.append(img(`img/staff-${E.STAFF[it.i].img}.webp`)); if (it.art == 'pro') tag(CAP); }
    else if (it.art == 'coin' || it.art == 'coinwin') { const c = E.COINS[it.i], s = h('i', 'sym', c.sym); s.style.background = c.color; k.append(s); if (it.art == 'coinwin') tag(UPA); }
    else { const s = h('span'); s.style.display = 'contents'; s.innerHTML = it.art == 'curio' ? AlbumArt.curio(it.key) : it.art == 'ach' ? AlbumArt.rosette(it.i, ['#6fb6ff', '#ffd23f', '#7ee07a', '#c58bff', '#ff9a5a'][it.i % 5]) : AlbumArt.event(it.ev.art, it.i); k.append(s); }
    return k;
  }

  let V = null, cur = 'cards';
  const state = (s, it) => { const a = s.x.album, st = a.st[it.id] || 0; return st == 2 && it.art == 'card' && a.best[it.i] > a.star[it.i] ? 3 : st; };
  function draw(it) { // ein Platz auf der Seite: leer, neu oder eingeklebt
    const s = V.api.s(), a = s.x.album, z = state(s, it), b = h('button', 'al-s' + (z == 1 ? ' neu' : z ? '' : ' no')), slot = h('span', 'slot'); if (z) slot.append(art(it)); else slot.textContent = '?'; b.append(slot);
    if (it.art == 'card') { const e = h('span', 'al-st'); for (let k = 1; k <= A.Z.steps.length; k++) e.append(h('i', k <= a.star[it.i] && z > 1 ? 'on' : k <= a.best[it.i] && z ? 'neu' : '', '★')); b.append(e); }
    b.append(h('span', '', z ? it.name : '')); b.setAttribute('aria-label', z == 1 || z == 3 ? it.name + ' einkleben' : z ? it.name : 'Leerer Platz'); b.it = it; b.z = z; on(b, () => tap(b)); return b;
  }
  const say = (t, x) => { tx(V.iT, t); tx(V.iX, x); };
  function tap(b) {
    const { api } = V, it = b.it, z = state(api.s(), it); if (z == 1 || z == 3) return stick([it], b);
    say(z ? it.name : 'Noch leer', z ? it.text : it.art == 'curio' ? it.hint : HINT[it.page] || 'Kommt mit der Zeit.'); api.sfx('al_bild'); if (!still() && b.animate) b.firstChild.animate([{ transform: 'none' }, { transform: 'scale(1.09)' }, { transform: 'none' }], { duration: 190 });
  }
  const HINT = { cards: 'Hier fehlt eine Grafikkarte.', coins: 'Schürfe oder handle weiter.', places: 'Hier fehlt ein Ort oder ein Bauwerk.', team: 'Hier fehlt ein Gesicht.', events: 'Passiert irgendwann in der Welt.', ach: 'Ein geheimer Erfolg.' };
  const shown = s => A.pages().filter((p, i) => !i || V.api.reveal && V.api.reveal() || p.items.some(it => s.x.album.st[it.id])); // leere Seiten gibt es noch nicht
  function sparkle(el) { if (still() || !el.animate) return; const r = el.getBoundingClientRect(); for (let i = 0; i < 8; i++) { const e = h('span', 'al-bit', '★'), a = i / 8 * 6.28, x = r.left + r.width / 2 - 8, y = r.top + r.height / 2 - 10; document.body.append(e); e.animate([{ transform: `translate(${x}px,${y}px) scale(.3)`, opacity: 1 }, { transform: `translate(${x + Math.cos(a) * 62}px,${y + Math.sin(a) * 62}px) scale(1.1) rotate(90deg)`, opacity: 0 }], { duration: 620, easing: 'ease-out' }).onfinish = () => e.remove(); } }
  function stick(items, one) {
    const { api } = V, full = [], sum = { eur: 0, gen: 0, pts: 0 }; let rew = []; api.act((s, d) => { for (const it of items) { const r = A.glue(s, d, it.id); if (r) { rew.push(...r.rewards); for (const k in sum) sum[k] += r[k]; if (r.page) full.push(r.page); } } });
    if (!one) rew = [sum.eur && `+${E.fmt(sum.eur)} €`, sum.gen && `+${sum.gen} Genesis`, sum.pts && `+${sum.pts} Forschungspunkte`].filter(Boolean); // viele Seiten auf einmal: Belohnungen zusammengezählt
    items.forEach((it, i) => { const old = [...V.grid.children].find(b => b.it.id == it.id); if (!old) return; const b = draw(it), foc = document.activeElement == old; old.replaceWith(b); if (foc) b.focus({ preventScroll: true }); const k = b.querySelector('.al-k'); if (!still() && k.animate && i < 24) k.animate([{ transform: 'translateY(-46px) rotate(24deg) scale(1.7)', opacity: .2, boxShadow: '0 30px 30px #0006' }, { transform: 'rotate(-7deg) scale(1.16)', opacity: 1, offset: .55 }, { transform: 'rotate(var(--a)) scale(.92)', offset: .76 }, { transform: 'rotate(var(--a)) scale(1)' }], { duration: 430, delay: i * 45, fill: 'backwards', easing: 'cubic-bezier(.3,.7,.3,1)' }); if (one || i % 5 == 0 && i < 24) setTimeout(() => k.isConnected && sparkle(k), 240 + i * 45); });
    api.sfx('al_kleben'); if (window.Sfx && Sfx.buzz) Sfx.buzz(18); if (one) say(items[0].name, items[0].text); else say(`${items.length} eingeklebt`, 'Schön gerade geworden. Fast.');
    if (rew.length) { api.sfx('al_lohn'); api.toast(rew.join(', '), 'good'); }
    if (full.length) {
      api.sfx('al_seite'); if (api.World && api.World.party) try { api.World.party(); } catch (e) { } for (const p of full) api.emit('album:page', { page: p.id, name: p.name });
      api.dialog({ title: full.length > 1 ? `${full.length} Seiten voll` : `Seite voll: ${full[0].name}`, text: full.length > 1 ? 'Ab jetzt gilt für immer:\n' + full.map(p => `${p.name}: ${p.bonus[2]}`).join('\n') : `Kein Platz mehr frei. Ab jetzt gilt für immer: ${full[0].bonus[2]}.`, buttons: [{ label: 'Großartig', kind: 'gold' }] });
    }
    V.sig = ''; update();
  }
  function build() {
    const s = V.api.s(), pg = shown(s), P = pg.find(p => p.id == cur) || pg[0]; V.pn = pg.length; V.tabs.replaceChildren(...(pg.length > 1 ? pg : []).map(p => { const b = on(h('button', '', p.id == 'places' ? 'Orte' : p.name), () => go(p.id)); b.pid = p.id; return b; })); V.foot.classList.toggle('hide', pg.length < 2); cur = P.id; const wide = P.id == 'places'; V.P = P; V.grid.className = 'al-grid' + (wide ? ' w3' : '');
    tx(V.t, P.id == 'places' ? 'Orte und Bauwerke' : P.name); V.grid.replaceChildren(...P.items.map(draw)); say(P.id == 'curios' ? 'Fundstücke' : 'Tippe auf einen Aufkleber', P.id == 'curios' ? 'Gibt es in Paketen und an geheimen Stellen.' : 'Neue klebst du mit einem Tipp ein.');
    for (const b of V.tabs.children) { b.classList.toggle('on', b.pid == cur); if (b.pid == cur) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); } V.sig = ''; V.lay = P.items.length; update();
  }
  function go(id, scroll) { cur = id; build(); V.api.sfx('al_blatt'); const b = [...V.tabs.children].find(b => b.pid == id); if (b) V.tabs.scrollTo({ left: b.offsetLeft - 60, behavior: still() ? 'auto' : 'smooth' }); if (scroll) { const v = V.el.closest('.view') || V.el; v.scrollTop = 0; } if (!still() && V.pg.animate) V.pg.animate([{ transform: 'perspective(900px) rotateY(-14deg)', opacity: .5 }, { transform: 'none', opacity: 1 }], { duration: 240, easing: 'ease-out' }); }
  function mount(el, api) {
    css(); const step = n => { const p = shown(V.api.s()), i = p.findIndex(q => q.id == cur); go(p[(i + n + p.length) % p.length].id, true); };
    V = { el, api, t: h('h3'), n: h('b'), fill: h('i'), bonus: h('p', 'al-bonus'), sub: h('p', 'al-sub'), iT: h('b'), iX: h('span'), grid: h('div', 'al-grid'), tabs: h('div', 'al-tabs'), sig: '' };
    V.all = on(h('button', 'btn gold'), () => { const s = api.s(), l = [V.P, ...A.pages().filter(p => p.id != V.P.id)].flatMap(p => p.items).filter(it => [1, 3].includes(state(s, it))); if (l.length) stick(l); }); // alle Seiten auf einmal, die offene zuerst
    const m1 = h('s'), m2 = h('s'); m1.style.left = '33.3%'; m2.style.left = '66.6%';
    V.pg = h('div', 'al-page', h('div', 'al-head', V.t, V.n), h('div', 'al-bar', V.fill, m1, m2), V.bonus, V.sub, h('div', 'al-info', h('span', '', V.iT, V.iX)), V.grid); V.foot = h('div', 'al-foot', on(h('button', 'btn', 'Zurückblättern'), () => step(-1)), on(h('button', 'btn', 'Weiterblättern'), () => step(1))); el.append(h('div', 'al-all', V.all), V.tabs, V.pg, V.foot);
    if (!A.page(cur)) cur = 'cards'; const s = api.s(); if (!A.count(s, cur).neu) { const p = A.pages().find(p => A.count(s, p.id).neu); if (p) cur = p.id; } build();
  }
  function update() {
    if (!V) return; const s = V.api.s(), a = s.x.album, sig = Object.keys(a.st).length + '.' + A.news(s) + '.' + A.stars(s) + '.' + a.best.join('') + (V.s === s); if (sig == V.sig) return; if (V.s !== s && V.s || shown(s).length != V.pn) { V.s = s; return build(); } V.s = s; V.sig = Object.keys(a.st).length + '.' + A.news(s) + '.' + A.stars(s) + '.' + a.best.join('') + true;
    const c = A.count(s, V.P.id), done = !!a.done[V.P.id]; tx(V.n, `${c.n}/${c.all}`); V.fill.style.width = c.n / c.all * 100 + '%'; tx(V.bonus, done ? `Für immer: ${V.P.bonus[2]}` : `Volle Seite: ${V.P.bonus[2]}, für immer`); V.bonus.classList.toggle('on', done);
    const st = A.stars(s); tx(V.sub, V.P.id == 'cards' ? `${st} Sterne. Sterne gibt es für ${A.Z.steps.slice(0, -1).join(', ')} und ${A.Z.steps.at(-1)} gekaufte Karten einer Sorte, alle ${A.Z.starStep} Sterne 1 Genesis-Coin.` : done ? 'Alles eingeklebt.' : c.n < Math.ceil(c.all / 3) ? 'Nächstes Zwischenziel: ein Geldsegen' : c.n < Math.ceil(c.all * 2 / 3) ? `Nächstes Zwischenziel: ${A.Z.twoThirds} Genesis-Coin` : `Zum Schluss zusätzlich ${A.Z.full} Genesis-Coins`);
    const neu = A.news(s); tx(V.all, neu ? `Alle einkleben (${neu})` : 'Nichts Neues zum Einkleben'); V.all.disabled = !neu; V.all.classList.toggle('gold', neu > 0); for (const b of V.tabs.children) { b.classList.toggle('neu', A.count(s, b.pid).neu > 0); b.classList.toggle('full', !!a.done[b.pid]); }
    for (const b of [...V.grid.children]) if (state(s, b.it) != b.z || b.z == 3 && b.bs != a.best[b.it.i]) { const n = draw(b.it); n.bs = a.best[b.it.i]; b.replaceWith(n); }
  }
  let last = 0;
  (window.MODUI = window.MODUI || []).push({
    id: 'album', title: 'Album', tab: 'mehr', order: 10, icon: '<path d="M4 5.500C4 4 5 3 6.500 3H20v15H6.500A2.500 2.500 0 004 20.500zM4 20.500C4 22 5 22 6.500 22H20v-4M12 7l1.300 2.600 2.900.4-2.100 2 .5 2.900L12 13.500l-2.600 1.400.5-2.900-2.100-2 2.900-.4z"/>', quiet: 1, locked: s => s.buys > 0 ? false : 'Später',
    mount, update, unmount() { V = null; }, badge: s => !!s.x.album && A.news(s) > 0,
    onEvent(name, x, api) { if (name != 'album:new' || V) return; const now = Date.now(); if (now - last < 25000) return; last = now; api.toast(x.n > 1 ? `${x.n} neue Aufkleber fürs Album` : x.stars ? `Neue Sterne fürs Album: ${x.name}` : `Neuer Aufkleber: ${x.name}`, 'info'); },
    dev: [{ label: 'Album füllen', run(api) { api.act(s => { for (const p of A.pages()) for (const it of p.items) if (!s.x.album.st[it.id]) s.x.album.st[it.id] = 1; s.x.album.best = E.CARDS.map(() => A.Z.steps.length); }); if (V) build(); } }, { label: 'Kuriosität geben', run(api) { api.act(s => { const c = A.CURIOS.find(c => !s.x.album.st[c.id]); if (c) A.give(s, c.id); }); update(); } }, { label: 'Album leeren', run(api) { api.act(s => { Object.assign(s.x.album, { st: {}, done: {}, ms: {}, star: E.CARDS.map(() => 0), best: E.CARDS.map(() => 0) }); }); if (V) build(); } }],
  });
})();
