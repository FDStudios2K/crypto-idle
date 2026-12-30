/* Überfälle und Coups: Oberfläche. „Coups“, am PC eigener Bereich, am Handy unter Stadt (Ausrüstung gegen Diebe, Leute, Ziele), die Leiste während eines Überfalls (liegt über dem Raum, Diebe lassen sich dort und im Raum antippen) und das Fenster für den laufenden Coup. Regeln: mod-coups.js (Coups) */
(() => {
  const C = window.Coups; if (!C) return; const Z = C.Z;
  const CSS = `
.co{display:flex;flex-direction:column;gap:10px;font-variant-numeric:tabular-nums}.co h3.k{font-size:19px;margin:8px 2px 0}.co .mute{color:var(--mute)}
.co-g{display:flex;flex-direction:column;gap:8px}.co-z{display:grid;grid-template-columns:1fr 1fr;gap:8px 12px}.co-z small{display:block;font-size:13px;line-height:1.3;color:var(--mute)}.co-z b{font:400 21px/1.15 var(--num)}.co-z .good{color:var(--good)}.co-z .bad{color:var(--bad)}
.co-i.top1{box-shadow:inset 0 0 0 2px var(--good)}.co-i{position:relative;display:grid;grid-template-columns:44px minmax(0,1fr) auto;gap:4px 12px;align-items:center;background:var(--panel2);border-radius:18px;padding:10px 12px}.co-i>svg{width:44px;height:44px;padding:9px;border-radius:13px;background:#1d1420;color:var(--gold);fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.co-i h4{margin:0;font-size:16px;display:flex;align-items:center;gap:8px}.co-i h4 span{display:flex;gap:3px}.co-i h4 i{width:12px;height:6px;border-radius:4px;background:#1d1420}.co-i h4 i.on{background:var(--gold)}.co-i p{font-size:13px;line-height:1.3;color:var(--mute)}.co-i p.g{color:var(--good);font-weight:600}.co-i .btn{min-height:46px;min-width:96px;font-size:14px;white-space:normal;line-height:1.2}
.co-c{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.co-c button{position:relative;display:flex;flex-direction:column;align-items:center;gap:3px;padding:8px 6px 9px;border-radius:18px;background:var(--panel2);text-align:center;box-shadow:inset 0 0 0 2px transparent}.co-c svg{width:64px;height:64px;border-radius:16px;display:block}.co-c b{font-size:15px;line-height:1.15}.co-c small{font-size:13px;line-height:1.25;color:var(--mute)}.co-c button[aria-pressed=true]{box-shadow:inset 0 0 0 2.5px var(--gold)}.co-c button[aria-pressed=true] small.f{color:var(--gold)}
.co-t{background:var(--panel2);border-radius:18px;overflow:hidden;flex:none}.co-h{display:grid;grid-template-columns:minmax(0,1fr) 20px;gap:12px;align-items:center;width:100%;padding:11px 14px;text-align:left}.co-h h4{margin:0;font-size:17px}.co-h small{display:block;font-size:13px;line-height:1.3;color:var(--mute)}.co-h small.on{color:var(--good)}.co-h .ch{width:9px;height:9px;border:solid var(--mute);border-width:0 2.5px 2.5px 0;transform:rotate(45deg);margin:-5px auto 0}.co-t.on .ch{transform:rotate(225deg);margin-top:5px}
.co-b{display:none;padding:0 12px 12px;flex-direction:column;gap:10px}.co-t.on .co-b{display:flex}.co-b>p{font-size:14px;line-height:1.35;color:#e2d5e3}.co-b .sp-b{border-radius:14px}.co-b .btn{min-height:50px;white-space:normal}.co-b .btn:not(.gold){background:#543f5d}.co-b .btn.off{background:#3a2a40}
.co-l{display:flex;gap:6px}.co-l i{width:18px;height:18px;border-radius:50%;background:#4a3852}.co-l i.on{background:#ff4b3e;box-shadow:0 0 10px #ff4b3e}
#raub{position:absolute;left:8px;right:8px;bottom:calc(var(--cover,96px) + 24px);z-index:29;background:#2b1f30f2;border-radius:20px;padding:10px 12px 12px;display:flex;flex-direction:column;gap:8px;box-shadow:0 0 0 2px #ff4b3e,0 8px 24px #0008;pointer-events:auto;font-variant-numeric:tabular-nums;animation:raubauf .2s ease-out both}@keyframes raubauf{from{opacity:0;transform:translateY(14px)}}
#raub header{display:flex;align-items:center;justify-content:space-between;gap:10px}#raub h3{font-size:18px;color:#ff8d82}#raub header span{font-size:14px;font-weight:600}#raub p{font-size:13px;line-height:1.3;color:var(--mute);min-height:17px}
#raub .d{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:8px}#raub .d button{position:relative;display:flex;flex-direction:column;align-items:center;gap:3px;padding:6px 4px 8px;border-radius:14px;background:#46334e;text-align:center;min-height:96px;touch-action:manipulation}#raub .d svg{width:44px;height:44px;border-radius:12px;display:block}
#raub .d b{font-size:14px;line-height:1.15}#raub .d small{font-size:13px;line-height:1.1;color:var(--mute)}#raub .d u{position:absolute;left:8px;right:8px;bottom:4px;height:4px;border-radius:3px;background:#1d1420;overflow:hidden}#raub .d u::after{content:"";position:absolute;inset:0;background:var(--c,#ffd23f);transform-origin:left;transform:scaleX(var(--v,1))}
#raub .d .z2{--c:#ff4b3e}#raub .d .z2 b{color:#ff8d82}#raub .d .z3,#raub .d .z4{pointer-events:none}#raub .d .z3{opacity:.5}#raub .d .z4{background:#28503a}#raub .d .z4 b{color:var(--good)}#raub.wart .d button:not(.z3,.z4){opacity:.6}#raub .d .miss{animation:spw .16s 3}
body.raub #side,body.raub #where{opacity:0;pointer-events:none}body.raub #side *,body.raub #where *{pointer-events:none!important}
html.pc #raub{left:16px;right:auto;width:min(560px,calc(50% - var(--side)/2 - 110px));min-width:420px;bottom:22px}html.pc #raub .d button:hover{filter:brightness(1.12)}html.pc .co-c button:hover,html.pc .co-h:hover{filter:brightness(1.08)}html.pc body.raub #side{opacity:1;pointer-events:auto}html.pc body.raub #side *{pointer-events:auto!important}`;

  // ---------- Bilder ----------
  const { R, O, P, L, face, shirt, specs } = window.ContactsUI.zeichnen;
  const maske = (auge = '#2b1f30', bg = '#4b2430') => `<svg viewBox="0 0 72 72" aria-hidden="true">${R(0, 0, 72, 72, bg)}${O(36, 34, 30, '#ffffff12')}${P('M8 74q1-20 18-22h20q17 2 18 22z', '#17141d')}${R(29, 43, 14, 12, '#17141d', 5)}${R(20, 13, 32, 37, '#201c28', 15)}${R(24, 27, 24, 10, '#e9b48c', 5)}${O(30, 32, 2.300, auge)}${O(42, 32, 2.300, auge)}${O(30.800, 31.200, .8, '#fff')}${O(42.800, 31.200, .8, '#fff')}${L('M26 27.500l7 1.500M46 27.500l-7 1.500', '#17141d', 2)}</svg>`;
  const DIEB = [maske(), maske('#3d6a3a', '#33304f'), maske('#4a6a8a', '#4a3a28'), maske('#6a4526', '#28423f')];
  const LEUTE = {
    otto: face({ bg: '#4f4636', skin: '#e2aa82', coat: '#3f4a3c', in: shirt('#c9bfa8') + L('M28 52l-3 22M44 52l3 22', '#7a5c26', 3), hair: P('M19 25q1-15 17-15t17 15q-17 5-34 0z', '#59684f') + P('M42 24q9-1 15 3l-2 2q-7-3-13-2z', '#46523e'), brow: 'M25 29q4-3 7.500-.5M40 28.500q4-2.500 7.500.5', bc: '#d8d2c8', mouth: 'M32 45q4 2 8 0', plus: P('M26 41q10-7 20 0-1 4-5 2.500-5-2-10 0-4 1.500-5-2.500z', '#e6e0d6') + L('M54 46v14M50 60h8M54 46h5', '#ffd23f', 3) }),
    nele: face({ bg: '#25465a', skin: '#c98f6a', coat: '#6a3fa0', in: shirt('#1d1420') + L('M30 54v8M42 54v8', '#fff', 1.800), back: P('M15 46V29q0-20 21-20t21 20v17q-4 4-9 3H24q-5 1-9-3z', '#1f1a2a'), hair: P('M20 33q-2-20 16-20t16 20q-1-6-4-10-12 5-22-1-4 4-6 11z', '#2c2440') + P('M44 14q7 3 8 13l-3-2q-2-6-7-9z', '#4fe0c0'), mouth: 'M32 43.500q5 2 8-1.500', plus: specs('#4fe0c0', 3) + R(3, 54, 22, 15, '#1d1420', 2) + L('M7 59l3 2.500L7 64M12 64.500h6', '#7ee07a', 1.600) }),
    ricky: face({ bg: '#6a3a24', skin: '#f0c39c', coat: '#c22f35', in: shirt('#fff') + L('M12 62l10-8M60 62l-10-8', '#fff', 2.500), hair: P('M20 30q-2-19 17-19 15 0 15 18-3-5-5-7-8 2-17-2-7 3-10 10z', '#c98a2e') + P('M23 14q12-10 27 0l-3 3q-11-6-21 0z', '#e0a040'), bc: '#8a5a1c', brow: 'M25.500 28.500q3-2.500 7-1M40 27q4-2 7 .5', mouth: 'M30 42.500q6 5 12-1', plus: O(29.500, 20.500, 5.500, '#7fd0e8', 'stroke="#2b2330" stroke-width="2"') + O(42.500, 20.500, 5.500, '#7fd0e8', 'stroke="#2b2330" stroke-width="2"') + L('M35 20.500h2M18 22l6-1M48 20.500l6 1', '#2b2330', 2) + O(58, 60, 9, 'none', 'stroke="#ffd23f" stroke-width="3"') + L('M49 60h18M58 60v9', '#ffd23f', 2.500) }),
  };
  const GI = { cam: '<path d="M3 7l13-3 2 7-13 3zM8 13l-1 5H3M18 8l3 1"/><circle cx="14" cy="9" r="1.300"/>', tuer: '<rect x="5" y="3" width="14" height="18" rx="1.500"/><circle cx="12" cy="11" r="3.200"/><path d="M12 6.500v9M7.500 11h9M12 21v-4"/>', ruf: '<path d="M6 17v-4a6 6 0 0112 0v4M4 20h16v-3H4zM12 4V2.500M4.500 6.500l-1-1M19.500 6.500l1-1"/>' };
  const ICON = '<path d="M4 9.500C4 6 7.500 4 12 4s8 2 8 5.500-1 10.500-8 10.500S4 13 4 9.500z"/><path d="M7 10.500q2.500-2 4 .5-2.500 2-4-.5zM17 10.500q-2.500-2-4 .5 2.500 2 4-.5z"/>', ALARM = '<path d="M6 17v-4a6 6 0 0112 0v4M4 20h16v-3H4zM12 4V2.500M4.500 6.500l-1-1M19.500 6.500l1-1"/>';
  // Grundriss von der Seite: fünf Räume, 340 x 124. n = Raum, in dem die Leute stehen (-1 draußen)
  const FARBE = { lager: ['#5a4632', '#ffb35c'], hafen: ['#2f4f63', '#6fd3ff'], auktion: ['#6b2f45', '#ff9ab8'], labor: ['#2f5a52', '#7ff0d0'], bank: ['#57502f', '#ffd23f'] }, rx = i => 40 + i * 59;
  const RAUM = [
    x => R(x + 20, 62, 20, 38, '#1d1420', 2) + O(x + 36, 82, 1.800, '#ffd23f') + R(x + 18, 56, 24, 4, '#ffffff40', 2),
    x => R(x + 10, 66, 34, 34, '#00000038', 2) + L(`M${x + 10} 77h34M${x + 10} 88h34`, '#ffffff50', 2) + R(x + 14, 69, 7, 8, '#ffffff66', 1) + R(x + 27, 80, 9, 8, '#ffffff55', 1) + R(x + 16, 91, 8, 9, '#ffffff66', 1),
    (x, id) => id == 'lager' ? P(`M${x + 14} 100v-12q0-6 7-6h12l3-7 4 3 5 2-2 6-4 1v13h-4v-8h-13v8z`, '#8a5a34') + O(x + 39, 81, 1.200, '#fff') : O(x + 28, 71, 6, '#f0c39c') + P(`M${x + 20} 69q0-8 8-8t8 8z`, '#2d3a78') + P(`M${x + 18} 100V86q0-7 10-7t10 7v14z`, '#3f51a0') + R(x + 33, 86, 12, 4, '#fff3b0', 2),
    x => R(x + 20, 46, 14, 8, '#e8edf6', 2) + O(x + 23, 50, 2, '#ff4b3e') + P(`M${x + 22} 54h10l12 46H${x + 6}z`, '#ff4b3e', 'opacity=".22"') + L(`M${x + 8} 72l38 8M${x + 8} 92l38-10`, '#ff6b5e', 1.600),
    (x, id) => ({
      lager: [0, 1, 2].map(i => R(x + 9, 68 + i * 11, 36, 9, '#2b2330', 2) + [0, 1, 2].map(k => O(x + 16 + k * 11, 72.5 + i * 11, 3.200, '#8ea0c0')).join('')).join(''),
      hafen: R(x + 6, 66, 42, 34, '#d9632f', 2) + L(`M${x + 14} 70v26M${x + 21} 70v26M${x + 28} 70v26M${x + 35} 70v26M${x + 42} 70v26`, '#8f3c18', 2),
      auktion: R(x + 10, 58, 34, 26, '#ffd23f', 2) + R(x + 14, 62, 26, 18, '#4a7fb0', 1) + P(`M${x + 14} 80l8-10 6 6 5-4 7 8z`, '#7fc26a') + R(x + 16, 92, 22, 8, '#8a5a34', 2),
      labor: P(`M${x + 22} 60h10v13l10 23q1 4-3 4H${x + 15}q-4 0-3-4l10-23z`, '#c8f5ea', 'opacity=".5"') + P(`M${x + 16} 88h22l4 9q1 3-3 3H${x + 15}q-4 0-3-3z`, '#3fe0b0'),
      bank: R(x + 6, 58, 42, 42, '#8b93a8', 4) + O(x + 27, 79, 14, '#c3cad9') + O(x + 27, 79, 9, '#8b93a8') + L(`M${x + 27} 68v22M${x + 16} 79h22`, '#e8edf6', 3),
    })[id]];
  const kopf = (x, s = 1) => `<g transform="translate(${x} 0)">${P('M-7 100v-10q0-6 7-6t7 6v10z', '#6d6488')}${R(-6, 72, 12, 14, '#4b4462', 6)}${R(-4, 76.500, 8, 4, '#f7d3b2', 2)}${O(-1.800, 78.500, .9, '#17141d')}${O(1.800, 78.500, .9, '#17141d')}</g>`;
  const haus = (id, k = 0) => { const [w, a] = FARBE[id]; return `<svg class="sp-b" viewBox="0 0 340 124" aria-hidden="true">${R(0, 0, 340, 124, '#1f1830', 16)}${O(24, 24, 9, '#fff3c4')}${O(20, 21, 8, '#1f1830')}${P('M0 100h340v8a16 16 0 01-16 16H16a16 16 0 01-16-16z', '#130f1a')}${R(37, 34, 301, 68, '#120d18', 5)}${[0, 1, 2, 3, 4].map(i => `<g class="ra" data-i="${i}">${R(rx(i), 38, 57, 62, w, 2)}${R(rx(i), 38, 57, 5, a, 2, 'opacity=".55"')}${RAUM[i](rx(i) + 1, id)}${R(rx(i), 38, 57, 62, '#0c0812', 2, 'class="du" opacity=".55" style="transition:opacity .4s"')}</g>`).join('')}<g class="le" style="transition:transform .9s cubic-bezier(.45,.05,.35,1);transform:translateX(0px)">${Array.from({ length: 1 + k }, (_, i) => kopf(28 - i * 14)).join('')}</g></svg>`; };

  // ---------- Hilfen ----------
  let api = null, root = null, el = {}, rows = [], sig = '', offen = null, crew = ['otto'], tisch = null, zug = false, leiste = null, timer = 0, chipK = '';
  const A = () => api || (api = window.App?.api), X = () => A()?.s()?.x?.coups, esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const tx = (e, t) => { if (e && e._t !== t) e.textContent = e._t = t; }, cl = (e, k, v) => e.classList.toggle(k, !!v), eur = v => A().fmt(v) + ' €', pc = v => Math.round(v * 100) + ' %', mm = t => { t = Math.max(0, Math.ceil(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, 0); }, karten = n => n == 1 ? 'eine Karte' : `${A().fmt(n)} Karten`;
  const mk = (cls, html, tag = 'div') => { const e = document.createElement(tag); e.className = cls; if (html != null) e.innerHTML = html; if (tag == 'button') e.type = 'button'; return e; }, knopf = (cls, text, fn) => { const b = mk('btn ' + cls, text, 'button'); b.onclick = fn; return b; };
  const style = () => { if (!document.getElementById('co-css')) { const s = mk('', CSS, 'style'); s.id = 'co-css'; document.head.append(s); } };
  const fire = fn => { const ev = [], r = A().act((s, d) => fn(s, d, (n, x) => ev.push([n, x]))); ev.forEach(([n, x]) => A().emit(n, x)); return r; };

  // ---------- Überfall: Leiste über dem Raum ----------
  const ABS = ['Schleicht herein', 'Packt ein', 'Rennt weg', 'Entkommen', 'Gefasst'], was = (r, q) => r.tor > 0 ? 'An der Tür' : !q.z && q.T[0] - q.t < q.w ? 'Steht Schmiere' : ABS[q.z]; // q.w: so lange wartet er vor der Tür
  function raubAuf(weit) { // weit: angetippt, dann auch in den Raum schalten
    const r = X()?.raid; if (!r) return; if (weit && !A().imRaum()) A().raum(); if (leiste) return; style();
    const e = mk('', `<header><h3></h3><span></span></header><div class="d"></div><p></p>`); e.id = 'raub'; e.setAttribute('role', 'group'); e.setAttribute('aria-label', 'Überfall'); const D = e.querySelector('.d');
    leiste = { e, r, h: e.querySelector('h3'), z: e.querySelector('header span'), p: e.querySelector('p'), b: r.th.map((q, j) => { const b = mk('', `${DIEB[j % 4]}<b></b><small></small><u></u>`, 'button'); b.onpointerdown = ev => { ev.preventDefault(); greif(j); }; b.onclick = ev => { if (!ev.detail) greif(j); }; D.append(b); return b; }) };
    document.getElementById('ui').append(e); document.body.classList.add('raub'); raubZeig(); A().platz(e.offsetHeight - 10);
  }
  function raubZu() { if (!leiste) return; leiste.e.remove(); leiste = null; document.body.classList.remove('raub'); A().platz(0); }
  function raubZeig() {
    const l = leiste, r = l?.r; if (!l) return; const s = A().s(), d = A().d(), n = C.da(r); tx(l.h, (r.pro ? 'Profibande ' : 'Einbrecher ') + (r.tor > 0 ? 'an der Tür!' : 'im Haus!')); tx(l.z, `Zugriff klappt zu ${pc(C.hit(s, d))}`); cl(l.e, 'wart', r.cd > 0 || r.tor > 0);
    r.th.forEach((q, j) => { const b = l.b[j], T = q.T[0] + q.T[1] + q.T[2], c = 'z' + q.z + (b._m ? ' miss' : ''); if (b.className != c) b.className = c; tx(b.children[1], was(r, q)); tx(b.children[2], q.z < 3 ? `noch ${Math.ceil(C.rest(q))} s` : q.z == 3 ? karten(q.k) : ''); b.children[3].style.setProperty('--v', (C.rest(q) / T).toFixed(3)); b.setAttribute('aria-label', `Dieb ${j + 1}: ${was(r, q)}`); });
    tx(l.p, (r.tor > 0 ? `Sie brechen die Tür auf, noch ${Math.ceil(r.tor)} s. Danach kannst du zugreifen.` : r.cd > 0 ? `Neuer Zugriff in ${Math.ceil(r.cd)} s.` : 'Tippe einen Dieb an, hier oder im Raum.') + (r.pol > 0 ? ` Polizei da in ${Math.ceil(r.pol)} s.` : r.pro && C.lvl(s, 'ruf') ? ' Die Notrufleitung ist gekappt.' : '')); if (!n) return;
  }
  function greif(j) {
    const r = X()?.raid; if (!r || r.th[j]?.z > 2) return; if (r.cd > 0 || r.tor > 0) { A().sfx('error'); return; } fire((s, d, emit) => C.grab(s, d, j, emit)); raubZeig();
  }
  function raubTakt() { // läuft, solange ein Überfall läuft
    const r = X()?.raid; if (leiste && leiste.r !== r) { if (!r) raubZeig(); return; } if (!r) return; const k = C.da(r) + '|' + Math.ceil(Math.max(0, ...r.th.map(C.rest)));
    if (!leiste && A().imRaum()) raubAuf(); else if (leiste && !A().imRaum()) raubZu(); raubZeig(); if (k != chipK) { chipK = k; A().chip('raub', leiste ? null : { text: `Einbrecher: ${C.da(r)}`, icon: ALARM, kind: 'bad', onTap: () => raubAuf(true) }); }
  }
  function raubStart(x) {
    raubZu(); chipK = ''; const r = X()?.raid; if (!r) return; A().World?.diebe?.(r, greif, A().d().top, n => A().sfx(n)); A().sfx('co_einbruch'); clearInterval(timer); timer = setInterval(raubTakt, 200);
    if (A().imRaum()) raubAuf(); else A().banner({ title: x?.pro ? 'Eine Profibande bricht ein!' : `${x?.n || C.da(r)} Einbrecher an der Tür!`, text: 'Tippe hier, um sie zu fassen', kind: 'bad', icon: ALARM, wichtig: 1, sofort: 1, ms: 9000, onTap: () => raubAuf(true) }); raubTakt();
  }
  function raubEnde(x) {
    clearInterval(timer); timer = 0; raubZeig(); A().chip('raub', null); A().World?.diebe?.(null); const l = leiste; setTimeout(() => { if (leiste == l) raubZu(); }, 1500); if (!x) return raubZu();
    const lohn = x.v ? `Finderlohn +${eur(x.v)}` : '', weg = x.k ? `${x.k == 1 ? 'Eine Karte ist' : `${A().fmt(x.k)} Karten sind`} weg. Hol sie dir aus dem Versteck zurück` : ''; A().sfx(x.k ? 'co_beute' : 'co_abwehr'); if (x.pol) A().sfx('co_polizei');
    A().banner({ title: !x.k ? x.pol ? 'Die Polizei hat alle geschnappt!' : 'Alle Diebe gefasst!' : x.got ? `${x.got} von ${x.n} Dieben gefasst` : 'Die Diebe sind entkommen', text: [lohn, weg].filter(Boolean).join('. '), kind: x.k ? 'bad' : 'good', icon: ALARM, wichtig: 1, ms: 6000, onTap: () => { if (x.k) offen = 'lager'; A().open('team', 'coups'); } }); update();
  }

  // ---------- Reiter ----------
  const item = (id, name) => mk('co-i', `<svg viewBox="0 0 24 24" aria-hidden="true">${GI[id]}</svg><div><h4>${name}<span><i></i><i></i><i></i></span></h4><p class="g"></p><p class="t"></p></div>`);
  function build() {
    const s = api.s(); rows = []; root.replaceChildren(); el = {};
    const top = mk('card co-g', `<div class="co-z"><div><small>Dein Zugriff klappt zu</small><b></b></div><div><small>Karten im Versteck der Bande</small><b></b></div></div><p class="small mute"></p>`);[el.hit, el.lost] = top.querySelectorAll('b'); el.sec = top.querySelector('p'); root.append(top);
    root.append(mk('k', 'Gegen Einbrecher', 'h3')); el.g = C.GEAR.map(g => { const e = item(g.id, g.name), b = knopf('', '', () => { if (fire((s, d) => C.buyGear(s, d, g.id))) { api.sfx({ cam: 'co_kamera', tuer: 'co_tuer' }[g.id] || 'co_notruf'); update(); } else api.sfx('error'); }); const m = mk('lohnt', 'Beste Wahl', 'em'); m.style.display = 'none'; e.append(b, m); root.append(e); return { g, e, b, m, p: [...e.querySelectorAll('h4 i')], i: e.querySelector('.g'), t: e.querySelector('.t') }; });
    root.append(mk('k', 'Eigene Coups: deine Leute', 'h3')); const c = mk('co-c'); el.c = C.CREW.map(k => { const b = mk('', `${LEUTE[k.id]}<b>${k.name}</b><small>${k.job}</small><small>${k.info}</small><small class="f">+${Math.round(k.fee * 100)} % vom Einsatz</small>`, 'button'); b.onclick = () => { crew = crew.includes(k.id) ? crew.filter(q => q != k.id) : [...crew, k.id].slice(-Z.crew); api.sfx('co_team'); update(); }; c.append(b); return { k, b }; }); root.append(c, mk('small mute', `Höchstens ${Z.crew} kommen mit. Tippe sie an.`, 'p'));
    root.append(mk('k', 'Ziele', 'h3')); const zu = C.LIST.filter(t => !C.isOpen(s, t.id) && !(t.lager && s.maxLoc >= t.loc));
    for (const t of C.LIST) if (!zu.includes(t)) {
      const e = mk('co-t'), h = mk('co-h', `<span><h4>${t.name}</h4><small></small></span><i class="ch"></i>`, 'button'), b = mk('co-b', `${haus(t.id)}<p>${t.text}</p><div class="co-z"><div><small>Leise Wege</small><b class="good"></b></div><div><small>Schnelle Wege</small><b></b></div><div><small>Einsatz</small><b></b></div><div><small>Verdacht</small><b></b></div></div>${t.lager ? '' : '<p class="bt"></p>'}`), r = { t, e, h, st: h.querySelector('small'), v: [...b.querySelectorAll('.co-z b')], bt: b.querySelector('.bt') };
      b.querySelectorAll('.du').forEach(q => q.setAttribute('opacity', 0)); if (t.giftText) b.append(mk('small mute', `${t.giftText}, wenn auch der letzte Raum klappt.`, 'p')); if (t.lager) b.append(mk('small mute', 'Hier gibt es kein Geld zu holen, nur deine eigenen Karten.', 'p'));
      r.look = knopf('wide', '', () => { if (fire(s => C.observe(s, t.id))) { api.sfx('co_spaehen'); update(); } }); r.go = knopf('wide', '', () => los(t)); b.append(r.look, r.go); h.onclick = () => { offen = offen == t.id ? '' : t.id; api.sfx('co_ziel'); update(); if (offen) e.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }; e.append(h, b); root.append(e); rows.push(r);
    }
    if (zu[0]) { const n = mk('item secret slim', `<span class="pic">?</span><div><h3>???</h3><p class="sub" style="white-space:normal"></p></div>`); n.querySelector('p').textContent = api.known(zu[0].loc) ? `Neues Ziel ab Standort ${E.SITES[zu[0].loc].name}` : 'Neues Ziel ein paar Umzüge später'; root.append(n); }
    root.append(el.st = mk('ko-st', null, 'p'));
  }
  const GRUND = { spiel: 'Erst den laufenden Coup beenden', schuld: 'Erst die Strafe abzahlen', zu: 'Keine deiner Karten ist dort' };
  function update() {
    if (!root) return; const s = api.s(), d = api.d(), x = X(); if (!x) return; const n = C.LIST.map(t => +(s.maxLoc >= t.loc)).join(''); if (n != sig) { sig = n; build(); if (offen == null) offen = [...rows].reverse().find(r => C.isOpen(s, r.t.id))?.t.id || ''; }
    const l = C.lostN(s), lv = s.staff[6]; tx(el.hit, pc(C.hit(s, d))); tx(el.lost, l ? api.fmt(l) : 'Keine'); el.lost.className = l ? 'bad' : 'good';
    tx(el.sec, !C.open(s) ? 'In dein Kellerzimmer verirrt sich kein Einbrecher. Nach dem Umzug sieht das anders aus.' : (lv ? `Deine Security ist auf Stufe ${lv}. Sie greift von allein zu und macht deine Zugriffe sicherer und schneller.` : api.known(7) ? `Eine Security gibt es ab Standort ${E.SITES[7].name}. Sie fasst Diebe von allein.` : 'Später kannst du jemanden einstellen, der Diebe von allein fasst.') + ' Diebe kommen nur, wenn du da bist.');
    const best = E.tipp.best('gear', s, d)?.k; for (const q of el.g) { const an = q.g.id == best; q.m.style.display = an ? '' : 'none'; cl(q.e, 'top1', an); const v = C.lvl(s, q.g.id), w = C.gearWhy(s, d, q.g.id), L = q.g.loc[v]; q.p.forEach((i, k) => cl(i, 'on', k < v)); tx(q.i, v ? q.g.info(v) : ''); q.i.style.display = v ? '' : 'none'; tx(q.t, v >= 3 ? q.g.text : `${v ? 'Nächste Stufe: ' : ''}${q.g.info(v + 1)}`); tx(q.b, w == 'voll' ? 'Voll' : w == 'zu' ? api.known(L) ? `Ab ${E.SITES[L].name}` : 'Später' : eur(C.gearCost(s, d, q.g.id))); cl(q.b, 'gold', !w); cl(q.b, 'off', w); q.b.setAttribute('aria-label', `${q.g.name}: ${q.b._t}`); }
    for (const q of el.c) q.b.setAttribute('aria-pressed', crew.includes(q.k.id));
    for (const r of rows) {
      const t = r.t, on = offen == t.id, my = x.play?.id == t.id, w = C.why(s, d, t.id, crew), look = x.look?.id == t.id ? x.look : null; cl(r.e, 'on', on); r.h.setAttribute('aria-expanded', on);
      tx(r.st, my ? 'Coup läuft' : t.lager ? l ? `${l == 1 ? 'Eine Karte liegt' : `${api.fmt(l)} Karten liegen`} hier` : 'Zurzeit liegt hier nichts von dir' : look ? look.left > 0 ? `Wird beobachtet, noch ${mm(look.left)}` : 'Ausgekundschaftet' : `Einsatz ${eur(C.cost(s, d, t.id, crew))}`); r.st.className = my || t.lager && l || look && look.left <= 0 ? 'on' : ''; if (!on) continue;
      const p = C.spanne(s, t.id, crew);[0, 1].forEach(i => tx(r.v[i], p[i][0] == p[i][1] ? pc(p[i][0]) : `${Math.round(p[i][0] * 100)} bis ${Math.round(p[i][1] * 100)} %`)); tx(r.v[2], eur(C.cost(s, d, t.id, crew))); tx(r.v[3], t.heat ? `+${t.heat} %` : 'Keiner'); if (r.bt) { const v = C.voll(s, d, t.id); tx(r.bt, `In allen fünf Räumen zusammen liegen etwa ${eur(v[0])}, auf schnellen Wegen bis ${eur(v[1])}.`); }
      const kann = C.isOpen(s, t.id) && !x.play; r.look.style.display = kann ? '' : 'none'; tx(r.look, look ? look.left > 0 ? `Wird beobachtet, noch ${mm(look.left)}` : `Ausgekundschaftet, jede Chance +${Math.round(Z.lookP * 100)} %` : `Erst beobachten: ${Z.look} Sekunden, jede Chance +${Math.round(Z.lookP * 100)} %`); cl(r.look, 'off', look);
      tx(r.go, my ? 'Weitermachen' : w == 'warten' ? `Untertauchen, noch ${mm(x.cd)}` : GRUND[w] || `Einsteigen: ${eur(C.cost(s, d, t.id, crew))}`); cl(r.go, 'gold', my || !w); cl(r.go, 'off', !my && w);
    }
    const S = x.st, t = []; if (S.raid) t.push(`${S.raid} ${S.raid == 1 ? 'Überfall' : 'Überfälle'}, ${S.dieb} ${S.dieb == 1 ? 'Dieb' : 'Diebe'} gefasst, ${S.weg} entkommen.`); if (S.coup) t.push(`${S.coup} ${S.coup == 1 ? 'Coup' : 'Coups'}, davon ${S.ok} mit gelungener Flucht. Unterm Strich ${S.plus < 0 ? '−' : '+'}${eur(Math.abs(S.plus))}.`); tx(el.st, t.join(' ') || 'Die angezeigten Chancen sind die echten. Alles erfunden und nur mit Spielgeld.');
  }
  function los(t) {
    if (zug) return; const s = api.s(), d = api.d(), x = X(); if (x.play) return coup(); const w = C.why(s, d, t.id, crew); if (w) { api.sfx('error'); api.toast(w == 'geld' ? 'Dafür fehlt dir gerade Geld.' : w == 'warten' ? `Noch ${mm(x.cd)} untertauchen` : GRUND[w], 'info'); return update(); }
    if (x.look?.id == t.id && x.look.left > 0) api.toast('Ohne fertig zu beobachten eingestiegen', 'info'); if (!fire((s, d) => C.start(s, d, t.id, crew))) return update(); api.sfx('co_start'); coup(); update();
  }

  // ---------- Laufender Coup ----------
  const alive = t => tisch == t && t.box.isConnected;
  function coup() {
    const y = X()?.play; if (!y || tisch || zug) return; style(); const T = C.BY[y.id], t0 = performance.now(), box = mk('sp'), t = tisch = { box }; box.addEventListener('click', e => { if (performance.now() - t0 < 350) { e.stopPropagation(); e.preventDefault(); } }, true); t.close = A().dialog({ title: T.name, el: box, big: true, buttons: [], onClose: () => { if (tisch == t) tisch = null; chips(); update(); } });
    const bild = mk('', haus(y.id, y.crew.length)), le = bild.querySelector('.le'), du = [...bild.querySelectorAll('.du')], kopfz = mk('sp-w'), unten = mk('sp'), lost = C.lostN(A().s()); t.box.append(bild, kopfz, unten);
    const hin = i => { le.style.transform = `translateX(${i < 0 ? 0 : rx(i) + 1 + y.crew.length * 7}px)`; du.forEach((e, k) => e.setAttribute('opacity', k <= i ? 0 : .55)); }, sperre = an => { t.zu = zug = an; cl(t.box, 'zu', an); };
    const beute = v => T.lager ? karten(Math.ceil(lost * Math.min(1, v) - 1e-9)) : eur(v * y.e), lampen = (a = y.a) => `<span class="co-l" role="img" aria-label="${a} von ${Z.lamps} Alarmlampen an">${[0, 1, 2].map(i => `<i class="${i < a ? 'on' : ''}"></i>`).join('')}</span>`;
    const kopfZeig = (a, v = y.v) => { kopfz.innerHTML = `<div><small>${T.lager ? 'Eingepackt' : `Beute, Einsatz ${eur(y.c)}`}</small><b class="${T.lager || v * y.e >= y.c ? 'good' : ''}">${v ? beute(v) : 'Noch nichts'}</b></div><div><small>Alarm</small>${lampen(a)}</div>`; };
    const spaeter = () => { const b = mk('sp-x', 'Später weiter', 'button'); b.onclick = () => t.close(); return b; };
    const zeig = hinweis => {
      hin(y.n - 1); kopfZeig(); unten.replaceChildren(); if (hinweis) unten.append(mk('mute', esc(hinweis), 'p')); if (y.w) unten.append(mk('', `Raum ${y.n + 1} von ${C.ROOMS}: ${T.rooms[y.n]}`, 'h3'));
      (y.w || []).forEach((w, k) => { const [n, text] = C.WAYS[y.n][k][w.t], L = C.noise(y, k), raus = y.a + L >= Z.lamps, b = mk('evt-opt', `<span class="h"><b>${n}</b><i>${pc(w.p)}</i></span><p>${text}</p><span class="f">Klappt: <span class="good">+${beute(w.g)}</span>, sonst <span class="bad">${raus ? 'alles weg' : L == 1 ? 'eine Lampe an' : 'zwei Lampen an'}</span></span>`, 'button'); b.onclick = () => schritt(k); unten.append(b); });
      if (y.n) { const p = C.exit(A().s()), b = knopf(y.v ? 'gold wide' : 'wide', y.v ? `Flüchten mit ${beute(y.v)}, klappt zu ${pc(p)}` : `Mit leeren Händen gehen, klappt zu ${pc(p)}`, flucht); unten.append(b); } unten.append(spaeter());
    };
    const melde = (kind, h, text) => { if (!alive(t)) A().banner({ title: h, text, kind: kind == 'weg' ? 'bad' : 'good', icon: ICON, wichtig: 1, ms: 6000, onTap: () => A().open('team', 'coups') }); }, ende = (kind, h, text) => { const b = knopf('gold', 'Fertig', () => t.close()); unten.replaceChildren(mk('sp-r neu ' + kind, `<h3>${esc(h)}</h3><p>${esc(text)}</p>`), b); melde(kind, h, text); chips(); update(); };
    const erwischt = r => { kopfZeig(Z.lamps, 0); A().sfx('co_erwischt'); ende('weg', T.lager ? 'Rausgeflogen' : `−${eur(r.e)}`, r.why); };
    const schritt = k => {
      if (t.zu || X()?.play !== y) return; sperre(true); const n = y.n; hin(n); A().sfx('co_schritt');
      setTimeout(() => {
        const r = X()?.play === y ? fire((s, d) => C.step(s, d, k)) : null; sperre(false); if (!r) return alive(t) && t.close(); if (r.end) return erwischt(r); A().sfx(r.ok ? 'co_gut' : 'co_alarm', n); chips();
        if (!alive(t)) return A().banner({ title: r.ok ? 'Raum geschafft' : 'Alarmlampe an', text: 'Tippe hier, um weiterzumachen', kind: r.ok ? 'good' : 'bad', icon: ICON, wichtig: 1, onTap: coup }); zeig(r.ok ? r.last ? 'Alles ausgeräumt. Jetzt nur noch raus hier.' : '' : r.why);
      }, 1050);
    };
    const flucht = () => {
      if (t.zu || X()?.play !== y) return; sperre(true); hin(-1); du.forEach(e => e.setAttribute('opacity', .55)); A().sfx('co_flucht');
      setTimeout(() => {
        const r = X()?.play === y ? fire((s, d) => C.flee(s, d)) : null; sperre(false); if (!r) return alive(t) && t.close(); if (!r.ok) return erwischt(r);
        if (T.lager) { const q = r.karten, txt = [q.n - q.sold ? `${q.n - q.sold == 1 ? 'Eine ist' : `${A().fmt(q.n - q.sold)} sind`} wieder eingebaut` : '', q.sold ? `${q.sold == 1 ? 'eine' : A().fmt(q.sold)} ohne freien Platz verkauft für ${eur(q.e)}` : ''].filter(Boolean).join(', '); A().sfx(q.n ? 'co_abwehr' : 'co_ziel'); return ende(q.n ? r.leer ? 'top' : 'gut' : '', q.n ? q.n == 1 ? 'Eine Karte zurück' : `${A().fmt(q.n)} Karten zurück` : 'Nichts mitgenommen', q.n ? txt[0].toUpperCase() + txt.slice(1) + '.' : 'Immerhin heil wieder draußen.'); }
        const p = r.v - r.e, top = y.top; A().sfx(p > 0 ? top ? 'co_geschafft' : 'ko_verkauf' : 'h_gleich'); ende(p > 0 ? top ? 'top' : 'gut' : '', `${p < 0 ? '−' : '+'}${eur(Math.abs(p))}`, `${p > 0 ? 'Entkommen mit' : 'Entkommen, aber nur mit'} ${eur(r.v)} Beute bei ${eur(r.e)} Einsatz.${r.gift ? ` ${r.gift[0] == '4' ? 'Dazu ' + r.gift : r.gift}.` : ''}`);
      }, 950);
    };
    kopfZeig(); zeig();
  }
  const chips = () => { const y = X()?.play; A().chip('coup', y && !tisch ? { text: 'Coup läuft', icon: ICON, kind: 'boost', onTap: coup } : null); };

  C.halt = () => !!document.querySelector('#dlg.on') || !!document.getElementById('lt'); C.warten = () => C.halt() || document.body.classList.contains('gross') || zug;
  const alles = fn => a => { a.act((s, d) => { s.maxLoc = Math.max(s.maxLoc, 1); fn(s, d); }); sig = ''; update(); };
  (window.MODUI = window.MODUI || []).push({
    id: 'coups', title: 'Coups', tab: 'team', icon: ICON, order: 6, locked: s => s.maxLoc >= Z.loc ? false : `Ab Standort ${E.SITES[Z.loc].name}`,
    init(a) { api = a; style(); chips(); }, mount(t, a) { api = a; style(); root = mk('co'); t.append(root); sig = ''; update(); }, update, unmount() { root?.remove(); root = null; rows = []; }, show(id) { if (C.BY[id]) offen = id; sig = ''; },
    badge: s => !!s.x.coups && (C.lostN(s) > 0 && !s.x.coups.cd && !s.x.coups.play),
    onEvent(n, q, a) {
      api = a; if (n == 'state' || n == 'start') { raubEnde(); tisch?.close(); zug = false; if (X()?.raid) raubStart(); chips(); return update(); } if (!n.startsWith('coups:')) return;
      if (n == 'coups:raid') raubStart(q); else if (n == 'coups:auf') { a.sfx('co_sirene'); raubTakt(); } else if (n == 'coups:end') raubEnde(q);
      else if (n == 'coups:grab') { if (!q.auto) a.sfx(q.ok ? 'co_treffer' : 'co_daneben'); const b = leiste?.b[q.j]; if (b && !q.ok) { b._m = 1; setTimeout(() => { b._m = 0; }, 480); } if (q.auto) a.toast(q.ok ? 'Security hat einen Dieb gefasst' : 'Security hat danebengegriffen', q.ok ? 'good' : 'info'); raubZeig(); }
      else if (n == 'coups:weg') a.sfx('co_weg'); else if (n == 'coups:look') { a.sfx('co_spaehen'); a.toast(`${C.BY[q.id].name}: ausgekundschaftet`, 'good'); update(); }
    },
    dev: [{ label: 'Überfall auslösen', run: a => { a.raum(); fire((s, d, emit) => { s.x.coups.raid = null; s.maxLoc = Math.max(s.maxLoc, 1); return C.starte(s, d, emit, E.zufall, 0); }) || a.toast('Dafür brauchst du Karten', 'info'); } }, { label: 'Profibande auslösen', run: a => { a.raum(); fire((s, d, emit) => { s.x.coups.raid = null; return C.starte(s, d, emit, E.zufall, 1); }) || a.toast('Dafür brauchst du Karten', 'info'); } }, { label: 'Karten ins Versteck legen', run: alles(s => { const i = s.cards.reduce((b, n, k) => n > 0 ? k : b, 0), n = Math.min(20, s.cards[i]); s.cards[i] -= n; s.x.coups.lost[i] += n; }) }, { label: 'Ausrüstung voll', run: alles(s => { for (const g of C.GEAR) s.x.coups.lv[g.id] = 3; }) }, { label: 'Ausrüstung weg', run: alles(s => { for (const g of C.GEAR) s.x.coups.lv[g.id] = 0; }) }, { label: 'Pause beenden, Ziel ausgekundschaftet', run: alles(s => { s.x.coups.cd = 0; if (s.x.coups.look) s.x.coups.look.left = 0; }) }, { label: 'Alle Ziele', run: alles(s => { s.maxLoc = Math.max(s.maxLoc, 8); }) }],
  });
  window.CoupsUI = { raubAuf, coup, haus };
})();
