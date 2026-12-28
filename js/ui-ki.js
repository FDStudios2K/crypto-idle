/* KI-Aufträge: Oberfläche. Reiter unter Karten mit Nachfrage, Anteil, laufenden Aufträgen und Anfragen, dazu das Gespräch als Chat und die Zwischenfälle. Regeln und Texte: mod-ki.js (KI) */
(() => {
  const K = window.KI, Z = window.ContactsUI?.zeichnen; if (!K || !Z) return;
  const CSS = `
.ki{display:flex;flex-direction:column;gap:10px;font-variant-numeric:tabular-nums}.ki h3.kh{font-size:18px;margin:6px 4px 0}
.ki-m{--h:var(--cool);display:flex;flex-direction:column;gap:9px}.ki-m.hype{--h:var(--gold);box-shadow:inset 0 0 0 2px var(--gold)}.ki-m.flau{--h:var(--mute)}
.ki-m .t{display:flex;align-items:baseline;justify-content:space-between;gap:10px}.ki-m .t h3{font-size:21px;color:var(--h)}.ki-m .t b{font:400 17px var(--num);color:var(--h)}
.ki-v{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:7px 10px;align-items:center;font-size:14px;font-weight:600}.ki-v .bar{height:14px}.ki-v .bar>i{transition:transform .4s;background:#8b6f96}.ki-v .bar.k>i{background:var(--h)}.ki-v b{font:600 14px var(--dig);text-align:right;white-space:nowrap}
.ki-a{display:flex;flex-direction:column;gap:8px}.ki-a .seg>button{font-variant-numeric:tabular-nums}
.ki-c{background:var(--panel2);border-radius:18px;padding:10px 12px 12px;display:flex;flex-direction:column;gap:9px;flex:none}.ki-c.wait{opacity:.72}
.ki-h{display:grid;grid-template-columns:56px minmax(0,1fr) auto;gap:11px;align-items:center}.ki-h svg{width:56px;height:56px;border-radius:13px;display:block}.ki-h h3{font-size:17px}.ki-h small{display:block;font-size:13px;line-height:1.3;color:var(--mute)}.ki-h .r{text-align:right;font:400 18px/1.15 var(--num);color:var(--gold);white-space:nowrap}.ki-h .r small{font:500 13px var(--txt)}
.ki-b{display:grid;grid-template-columns:52px minmax(0,1fr) auto;gap:5px 9px;align-items:center;font-size:13px;font-weight:600}.ki-b .bar.f>i{background:var(--good)}.ki-b .bar.f.eng>i{background:var(--bad)}.ki-b output{text-align:right;min-width:42px}
.ki-c .btn{min-height:46px}.ki-c .x{align-self:center;min-height:44px;padding:0 14px;font-size:13px;font-weight:600;color:var(--mute);margin:-4px 0 -8px}
.ki-r{display:flex;align-items:center;justify-content:space-between;gap:10px;font-weight:600}.ki-r span{display:flex;gap:4px}.ki-r i{width:18px;height:7px;border-radius:4px;background:#1d1420}.ki-r i.on{background:var(--gold)}
/* Gespräch */
.kg{display:flex;flex-direction:column;gap:10px}.kg-w{display:grid;grid-template-columns:60px minmax(0,1fr);gap:12px;align-items:center}.kg-w svg{width:60px;height:60px;border-radius:15px;display:block}.kg-w b{font:400 18px/1.1 var(--num)}.kg-w small{display:block;color:var(--mute);font-size:13px;line-height:1.3}
.kg-w .g{display:flex;align-items:center;gap:4px;margin-top:5px;font-size:13px;font-weight:600;color:var(--mute)}.kg-w .g i{width:15px;height:7px;border-radius:4px;background:#1d1420}.kg-w .g i.on{background:var(--good)}.kg-w .g.eng i.on{background:var(--bad)}.kg-w .g span{margin-right:4px}
.kg-l{height:clamp(120px,24vh,230px);overflow-y:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:7px;padding:10px;border-radius:16px;background:var(--bg);touch-action:pan-y;scrollbar-width:none}.kg-l::-webkit-scrollbar{display:none}
.kg-l p{max-width:86%;padding:8px 12px;border-radius:16px 16px 16px 5px;background:var(--panel2);font-size:15px;line-height:1.32;align-self:flex-start;flex:none}.kg-l p:first-child{margin-top:auto}.kg-l p.me{align-self:flex-end;background:#5b4630;border-radius:16px 16px 5px 16px}.kg-l p.neu{animation:kg .28s both}.kg-l p.me+p.neu{animation-delay:.34s}@keyframes kg{from{opacity:0;transform:translateY(9px)}}
.kg-p{display:grid;grid-template-columns:1.5fr 1fr 1fr;gap:8px;padding:9px 12px;border-radius:14px;background:#2f2236}.kg-p small{display:block;font-size:13px;color:var(--mute)}.kg-p b{font:400 17px/1.2 var(--num);white-space:nowrap}.kg-p b.up{animation:kgu .7s}.kg-p b.dn{animation:kgd .7s}@keyframes kgu{0%,60%{color:var(--good)}}@keyframes kgd{0%,60%{color:var(--bad)}}
.kg-o{display:grid;grid-template-columns:1fr 1fr;gap:8px}.kg-o .btn{white-space:normal;min-height:52px;flex-direction:column;gap:2px;margin:0 0 4px;padding:6px 8px;font-size:15px}.kg-o .btn small{font:500 13px/1.15 var(--txt);opacity:.9}.kg-o .btn small.good{color:var(--good)}.kg-o .btn small.bad{color:var(--bad)}.kg-o .btn.hot small{color:inherit}.kg-o .w{grid-column:1/-1}.kg-o .btn.off{background:#3a2a40}
.ki-e{display:grid;grid-template-columns:84px minmax(0,1fr);gap:12px;align-items:center}.ki-e svg{width:84px;height:84px;border-radius:18px;display:block}.ki-e small{display:block;color:var(--gold);font-size:13px;font-weight:600;margin-bottom:3px}.ki-e p{font-size:15px;line-height:1.35}
@media(prefers-reduced-motion:reduce){.kg-l p.neu,.kg-p b{animation:none!important}}`;

  // ---------- Porträts ----------
  const { R, O, P, L, face, shirt, specs, shades } = Z;
  const ART = {
    prompt: face({ bg: '#6a4a2c', skin: '#f0c19a', coat: '#7ec96a', in: R(28, 58, 16, 14, '#fff6ea', 3) + O(33, 64, 1.500, '#3a2a2a') + O(39, 64, 1.500, '#3a2a2a') + P('M34 66h4l-2 2z', '#3a2a2a') + O(30, 58, 3, '#fff6ea') + O(42, 58, 3, '#fff6ea'), hair: P('M19 30q-3-18 17-19 20 0 17 18-3-7-6-8-3-5-10-2-8-3-12 2-4 2-6 9z', '#7a4a26') + O(36, 7, 6, '#7a4a26'), bc: '#7a4a26', mouth: 'M30 42q6 6 12-1', plus: P('M23 40q1 11 13 11t13-11q-3 5-7 4-6-2-12 0-4 1-7-4z', '#7a4a26') + specs('#ffd23f', 5) }),
    quark: face({ bg: '#2f5a6a', skin: '#f5d3b8', coat: '#f4f8fb', in: shirt('#8fc7d8') + L('M47 60h8', '#9ab4c6', 2) + L('M49 60v-5M52 60v-6', '#e8553a', 2), back: P('M15 34q-2-24 21-24t21 24q2 9-4 13l-4-14H23l-4 14q-6-4-4-13z', '#d8d3cc'), hair: P('M19 30q1-17 17-17t17 17q-4-9-12-10-10 5-16 3-4 2-6 7z', '#ebe7e1') + L('M22 13l-4-5M36 11V5M50 13l5-5', '#ebe7e1', 3), bc: '#a59f97', mouth: 'M31 43q5 3 10 0', plus: specs('#5a6bd8', 5) + L('M56 20l8-4', '#ffd23f', 3) }),
    kev: face({ bg: '#6b2f6a', skin: '#e3a67c', coat: '#1d1a26', in: P('M27 52l9 7 9-7 4 3-5 5H28l-5-5z', '#33d6c8') + L('M29 60v9M43 60v9', '#33d6c8', 2), hair: P('M19 32q-3-18 9-20 3-7 14-4 14 3 11 24-2-8-5-11-10 2-21-2-5 4-8 13z', '#f3e08a') + P('M28 12q2-7 14-4l-3 9q-8 1-11-5z', '#ff6fae'), bc: '#8a6a3a', brow: 'M25 27q4-4 8-1M40 28.500h7', mouth: 'M30 41q7 7 13-1z', plus: P('M31 41.500q6 5 11-.5l-1 3q-5 3-9 0z', '#fff') + O(20.500, 39, 2, '#6fd3ff') + R(53, 42, 14, 24, '#17121c', 3) + O(60, 47, 3, '#6fd3ff') + O(60, 47, 1.300, '#17121c') + O(56, 62, 1.600, '#ff4a4a') }),
    amtmann: face({ bg: '#5b5a3e', skin: '#efc3a2', coat: '#8a7a5c', in: shirt('#e9e2cf', '#6d5a3a') + L('M26 56l-5 18M46 56l5 18', '#6f6148', 2), hair: P('M20 32q-2-9 3-12l0 9zM52 32q2-9-3-12l0 9z', '#8f8a80') + L('M23 18q12-6 26 0M24 21q11-5 24-1', '#8f8a80', 1.600), bc: '#8f8a80', brow: 'M25 28q4-2 7 0M40 28q4-2 7 0', mouth: 'M31 44h10', plus: P('M27 41q4-3 9-1 5-2 9 1-1 2-4 2-3-1-5-1t-5 1q-3 0-4-2z', '#8f8a80') + specs('#4a4438', 2) + R(4, 49, 14, 6, '#b03a3a', 2) + R(8, 40, 6, 10, '#7a4a2a', 2) + O(11, 39, 4, '#7a4a2a') }),
    render: face({ bg: '#8a4a3a', skin: '#fbdcc8', coat: '#2f4a6b', in: P('M24 52q12 14 24 0l3 5q-15 16-30 0z', '#ffd23f'), back: P('M14 50q-4-40 22-40t22 40q-5 5-11 3V26H25v27q-6 2-11-3z', '#c23b3b'), hair: P('M20 31q0-17 16-17t16 17q-5-8-11-9-6 5-14 3-5 2-7 6z', '#dd4a45') + P('M16 17q18-14 40-2l-2 4q-18-8-36 2z', '#2b2330'), bc: '#a8322f', mouth: 'M32 42.500q4 3 8 0', plus: O(26.500, 40, 2.600, '#ff9a8a', 'opacity=".55"') + O(45.500, 40, 2.600, '#ff9a8a', 'opacity=".55"') + L('M56 68l7-19', '#c9a45c', 3) + P('M61 50l4 1.500 1-7q-4 1-5 5.500z', '#6fd3ff') }),
    token: face({ bg: '#3c2a5e', skin: '#f2c8a6', coat: '#7a1f3a', in: P('M27 52l9 9 9-9 3 4-6 18H30l-6-18z', '#fff') + P('M31 58l5 3 5-3v7l-5-3-5 3z', '#ffd23f') + P('M22 53l8 18-9 3zM50 53l-8 18 9 3z', '#17121c'), hair: P('M20 31v-9h32v9q-1-6-4-7H24q-3 1-4 7z', '#2b2330') + R(21, 1, 30, 18, '#17121c', 2) + R(14, 17, 44, 4.500, '#17121c', 2) + R(21, 12, 30, 5, '#ffd23f'), bc: '#2b2330', brow: 'M25 29l7-2M40 27l7 2', mouth: 'M33 44.500h7', plus: L('M36 41q-5 3-9-1.500M36 41q5 3 9-1.500', '#2b2330', 2.600) + O(42.500, 33.200, 5.500, 'none', 'stroke="#ffd23f" stroke-width="1.800"') + L('M47 36q3 8 0 16', '#ffd23f', 1.200) }),
    halbert: `<svg viewBox="0 0 72 72" aria-hidden="true">${R(0, 0, 72, 72, '#1f4a5a')}${O(36, 34, 30, '#ffffff12')}${P('M12 74q0-18 14-20h20q14 2 14 20z', '#9fb0c4')}${R(30, 47, 12, 10, '#6d7f94', 2)}${L('M36 14V7', '#c9d6de', 2.500)}${O(36, 6, 3.500, '#ff6b4a')}${R(12, 26, 6, 13, '#6d7f94', 3)}${R(54, 26, 6, 13, '#6d7f94', 3)}${R(16, 13, 40, 36, '#dbe8f2', 11)}${R(21, 19, 30, 23, '#17242e', 7)}${O(29.500, 29, 3.600, '#6ff0e0')}${O(42.500, 29, 3.600, '#6ff0e0')}${O(30.500, 28, 1.200, '#fff')}${O(43.500, 28, 1.200, '#fff')}${L('M30 36.500q6 4 12 0', '#6ff0e0', 2)}${R(27, 60, 18, 9, '#17242e', 2)}${O(31.500, 64.500, 1.800, '#7ee07a')}${O(36, 64.500, 1.800, '#ffd23f')}${O(40.500, 64.500, 1.800, '#ff6b4a')}</svg>`,
    kessler: face({ bg: '#2c3a4c', skin: '#c99272', coat: '#e8edf2', in: P('M28 52l8 13 8-13 3 2-7 20h-8l-7-20z', '#1d2430') + P('M23 53l8 19-11 2zM49 53l-8 19 11 2z', '#cfd8e2'), back: P('M18 40V28q0-18 18-18t18 18v12l-5 2V26H23v16z', '#17141c'), hair: P('M20 31q-1-18 16-18t16 18l-3-9H30q-6 2-10 9z', '#221d2a'), bc: '#17141c', brow: 'M25.500 27.500l7 1.200M39.500 28.700l7-1.200', mouth: 'M32 44h8', plus: L('M31.500 44h9', '#a83248', 2.400) + O(20.500, 38.500, 1.800, '#e8edf6') + O(51.500, 38.500, 1.800, '#e8edf6') + O(56, 60, 8, '#ffd23f') + O(56, 60, 6, '#fff') + L('M56 56v4l3 1.500', '#17141c', 1.600) }),
  };
  const ICON = '<rect x="6" y="6" width="12" height="12" rx="3"/><path d="M9.500 2.500V6M14.500 2.500V6M9.500 18v3.500M14.500 18v3.500M2.500 9.500H6M2.500 14.500H6M18 9.500h3.500M18 14.500h3.500M10 10.500v3M14 10.500v3"/>', ASK = '<path d="M8.500 9a3.600 3.600 0 117 1c-.6 2-3.500 2.200-3.500 4.600M12 18.600v.1"/>';

  // ---------- Hilfen ----------
  let api = null, root = null, el = {}, sig = '', dlg = null, timer = 0, chipK = '';
  const A = () => api || (api = window.App?.api), X = () => A()?.s()?.x?.ki, esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const tx = (e, t) => { if (e && e._t !== t) e.textContent = e._t = t; }, cl = (e, k, v) => e.classList.toggle(k, !!v), eur = v => A().fmt(v) + ' €', pc = v => Math.max(1, Math.round(v * 100)) + ' %', mm = t => { t = Math.max(0, Math.ceil(t)); return t >= 3600 ? Math.floor(t / 3600) + ' h ' + Math.floor(t / 60) % 60 + ' min' : Math.floor(t / 60) + ':' + String(t % 60).padStart(2, 0); };
  const mk = (cls, html, tag = 'div') => { const e = document.createElement(tag); e.className = cls; if (html != null) e.innerHTML = html; if (tag == 'button') e.type = 'button'; return e; }, bar = (e, v) => { e.style.transform = `scaleX(${Math.min(1, Math.max(0, v)).toFixed(3)})`; };
  const style = () => { if (!document.getElementById('ki-css')) { const s = mk('', CSS, 'style'); s.id = 'ki-css'; document.head.append(s); } };
  const mal = v => (Math.round(v * 10) / 10).toFixed(1).replace('.', ',') + '-mal', name = q => K.BY[q.c].jobs[q.j][0];
  const fire = fn => { const ev = [], r = A().act((s, d) => fn(s, d, (n, x) => ev.push([n, x]))); ev.forEach(([n, x]) => A().emit(n, x)); return r; };

  // ---------- Reiter ----------
  function build() {
    const s = api.s(), x = X(); root.replaceChildren(); el = { con: [], off: [] };
    const m = el.m = mk('card ki-m', `<div class="t"><h3></h3><b></b></div><div class="ki-v"><span>Schürfen</span><div class="bar"><i></i></div><b></b><span>KI-Aufträge</span><div class="bar k"><i></i></div><b></b></div><p class="small mute"></p>`); [el.mT, el.mR, el.mP] = [m.querySelector('h3'), m.querySelector('.t b'), m.querySelector('p')]; el.mB = [...m.querySelectorAll('.bar i')]; el.mV = [...m.querySelectorAll('.ki-v b')]; root.append(m);
    const a = mk('card ki-a', '<h3>So viel Leistung bekommt die KI</h3><div class="seg full" role="group" aria-label="Anteil für KI-Aufträge"></div><p class="small mute"></p>'); el.seg = [.25, .5, .75, 1].map(v => { const b = mk('', v * 100 + ' %', 'button'); b.onclick = () => { api.act(s => { s.x.ki.share = v; }); api.sfx('tabs'); update(); }; a.children[1].append(b); return [v, b]; }); el.aP = a.lastChild; root.append(a);
    if (x.con.length) root.append(mk('kh', 'Laufende Aufträge', 'h3'));
    for (const c of x.con) {
      const p = K.BY[c.c], e = mk('ki-c', `<div class="ki-h">${ART[c.c]}<span><h3>${name(c)}</h3><small>${p.name}</small></span><span class="r"></span></div><div class="ki-b"><span>Arbeit</span><div class="bar"><i></i></div><output></output><span>Frist</span><div class="bar f"><i></i></div><output></output></div><p class="small mute"></p>`), r = { id: c.id, e, r: e.querySelector('.r'), i: [...e.querySelectorAll('.bar i')], o: [...e.querySelectorAll('output')], p: e.querySelector('p') };
      if (x.call?.con == c.id) { const b = mk('btn gold wide', 'Zwischenfall: jetzt entscheiden', 'button'); b.onclick = askCall; e.append(b); } const q = mk('x', 'Auftrag abbrechen', 'button'); q.onclick = () => stop(c.id); e.append(q); root.append(e); el.con.push(r);
    }
    root.append(mk('kh', 'Anfragen', 'h3')); if (!x.off.length) root.append(mk('empty', 'Gerade ruft niemand an. Die Nächsten melden sich von allein.'));
    for (const o of x.off) {
      const p = K.BY[o.c], e = mk('ki-c', `<div class="ki-h">${ART[o.c]}<span><h3>${name(o)}</h3><small>${p.name}, ${p.job}</small></span><span class="r"></span></div><p class="small mute"></p>`), b = mk('btn wide gold', 'Verhandeln', 'button'); b.onclick = () => chat(o.id); e.append(b); root.append(e); el.off.push({ id: o.id, r: e.querySelector('.r'), p: e.querySelector('p') });
    }
    const f = mk('card', `<div class="ki-r"><b>Dein Ruf</b><span>${'<i></i>'.repeat(5)}</span></div><p class="small mute" style="margin-top:6px"></p>`); el.ruf = [...f.querySelectorAll('i')]; el.rP = f.querySelector('p'); root.append(f);
  }
  function update() {
    if (!root) return; const s = api.s(), d = api.d(), x = X(); if (!x) return; const k = [x.con.map(c => c.id), '|', x.off.map(o => o.id), x.call?.con].join(); if (k != sig) { sig = k; build(); }
    const hype = x.ph == 'hype', mine = d.gross, ki = x.k * d.norm, top = Math.max(mine, ki, 1e-9); el.m.className = 'card ki-m ' + x.ph; tx(el.mT, K.PH[x.ph]); tx(el.mR, hype ? 'noch ' + mm(x.t) : ''); bar(el.mB[0], mine / top); bar(el.mB[1], ki / top); tx(el.mV[0], eur(mine) + '/s'); tx(el.mV[1], eur(ki) + '/s');
    tx(el.mP, hype ? `Alle wollen Rechenleistung. KI-Aufträge bringen gerade etwa ${mal(ki / Math.max(mine, 1e-9))} so viel wie Schürfen. Der Preis bleibt dir bis zum Ende des Auftrags.` : x.ph == 'flau' ? 'Kaum jemand braucht Rechenleistung. Schürfen lohnt sich gerade mehr.' : 'So viel brächte deine ganze Farm. Mit gutem Verhandeln holst du mehr heraus.');
    el.seg.forEach(([v, b]) => { cl(b, 'on', x.share == v); b.setAttribute('aria-pressed', x.share == v); }); tx(el.aP, x.con.length ? 'Dieser Teil schürft gerade nicht. Blöcke und Klicks laufen normal weiter.' : 'Gilt erst, wenn ein Auftrag läuft. Solange schürft alles.');
    const act = K.active(s), f = E.boost(s, d);
    for (const r of el.con) { const c = x.con.find(q => q.id == r.id); if (!c) continue; const on = c == act, eta = (c.W - c.done) * c.P / Math.max(1e-9, d.sites * f * x.share); cl(r.e, 'wait', !on); const h = `${eur(K.sum(c))}<small>${mal(K.versus(d, c.m * d.sites / Math.max(1e-9, d.norm)))} Schürfen</small>`; if (r.r._t != h) r.r.innerHTML = r.r._t = h; bar(r.i[0], c.done / c.W); tx(r.o[0], Math.floor(c.done / c.W * 100) + ' %'); bar(r.i[1], c.left / c.dur); tx(r.o[1], mm(c.left)); const eng = eta > c.left; cl(r.i[1].parentNode, 'eng', on && eng);
      tx(r.p, !on ? 'Wartet, bis der andere Auftrag fertig ist.' : (eng ? 'So wird es zu knapp. Mehr Leistung geben oder klicken! ' : `Fertig in etwa ${mm(eta)}. `) + (c.bm ? `Prämie am Ende: ${eur(K.bonus(c))}.` : 'Keine Prämie mehr.')); }
    for (const r of el.off) { const o = x.off.find(q => q.id == r.id); if (!o) continue; const h = `${eur(K.total(s, d, o))}<small>${mal(K.versus(d, o.k))} Schürfen</small>`; if (r.r._t != h) r.r.innerHTML = r.r._t = h; tx(r.p, `Frist ${mm(o.T * o.f)}. ${K.BY[o.c].risk ? `Prämie fällt mit ${pc(K.BY[o.c].risk)} Chance aus. ` : 'Zahlt immer. '}Wartet noch ${mm(o.left)}.`); }
    const l = K.level(s), S = x.st; el.ruf.forEach((i, n) => cl(i, 'on', n < l)); tx(el.rP, `${['Noch kennt dich niemand.', 'Man hat von dir gehört.', 'Man empfiehlt dich weiter.', 'Du bist gefragt.', 'Dein Name öffnet Türen.', 'Die Maschinen kennen dich beim Namen.'][l]} Du kannst ${K.slots(s) == 1 ? 'einen Auftrag' : K.slots(s) + ' Aufträge'} gleichzeitig annehmen. Pünktlich liefern hebt den Ruf und die Preise.${S.n ? ` Bisher ${S.n} geliefert, ${S.late} nicht, verdient ${eur(S.eur)}.` : ''}`);
  }
  function stop(id) { const c = X().con.find(q => q.id == id); if (!c) return; api.dialog({ title: 'Auftrag abbrechen?', text: `Das bisher Verdiente bleibt dir. Die Prämie von ${eur(K.bonus(c))} ist weg, und dein Ruf leidet.`, buttons: [{ label: 'Weitermachen' }, { label: 'Abbrechen', kind: 'hot', run: () => { fire((s, d, emit) => K.quit(s, id, emit)); update(); } }] }); }

  // ---------- Gespräch ----------
  const shut = () => { const f = dlg?.close; dlg = null; if (f) try { f(); } catch (e) { } };
  function chat(id) {
    const s = A().s(), o = K.find(s, id); if (!o) return A().toast('Schon aufgelegt', 'info'); shut(); const p = K.BY[o.c], b = mk('kg', `<div class="kg-w">${ART[o.c]}<div><b>${p.name}</b><small>${p.job}. ${p.text}</small><span class="g"><span>Geduld</span></span></div></div><div class="kg-l" aria-live="polite"></div><div class="kg-p"><div><small>Bezahlung</small><b></b></div><div><small>Schürfen</small><b></b></div><div><small>Frist</small><b></b></div></div><div class="kg-o"></div>`), q = { g: b.querySelector('.g'), l: b.querySelector('.kg-l'), v: [...b.querySelectorAll('.kg-p b')], o: b.querySelector('.kg-o') }, me = dlg = { id, b };
    let shown = 0, last = o.k; const g0 = Math.max(o.g, p.g + (K.level(s) >= 3 ? 1 : 0)); for (let i = 0; i < g0; i++) q.g.append(mk('', '', 'i'));
    const lines = o => { const ch = q.l.children.length; o.log.forEach(([w, t], i) => { if (i < shown) return; const e = mk((w == 'me' ? 'me' : '') + (ch ? ' neu' : ''), null, 'p'); e.textContent = t; q.l.append(e); }); shown = o.log.length; q.l.scrollTop = 1e6; };
    const live = () => { const s = A().s(), d = A().d(), o = K.find(s, id); if (!o) { if (dlg == me && !me.ende) { A().toast(`${p.name} hat aufgelegt`, 'info'); shut(); } return; } tx(q.v[0], eur(K.total(s, d, o))); tx(q.v[1], mal(K.versus(d, o.k))); tx(q.v[2], mm(o.T * o.f)); };
    const zeichne = () => {
      const s = A().s(), o = K.find(s, id); if (!o) return; if (o.log.length < shown || o.log.length == 16) { q.l.replaceChildren(); shown = 0; } lines(o); [...q.g.querySelectorAll('i')].forEach((i, n) => cl(i, 'on', n < o.g)); cl(q.g, 'eng', o.g < 2); live();
      if (o.k != last) { const e = q.v[0]; e.classList.remove('up', 'dn'); void e.offsetWidth; e.classList.add(o.k > last ? 'up' : 'dn'); last = o.k; }
      q.o.replaceChildren(); const know = X().know[o.c] || {}, btn = (t, sub, c, fn, cls = '') => { const e = mk('btn ' + cls, `<span>${t}</span>${sub ? `<small class="${c}">${sub}</small>` : ''}`, 'button'); e.onclick = fn; q.o.append(e); return e; };
      if (!o.fin) {
        for (const a of o.opts) btn(K.ARG[a].t, a in know ? ['Kommt schlecht an', 'Geht so', 'Kommt gut an'][know[a] + 1] : 'Noch nicht probiert', a in know ? ['bad', '', 'good'][know[a] + 1] : '', () => go(a));
        if (!o.zeit) btn('Mehr Zeit verlangen', 'Frist +35 %', '', () => go('zeit')); btn('Alles oder nichts', `${pc(K.pokerP(s, o))} Chance, sonst weg`, '', () => go('poker'), 'hot' + (o.opts.length + !o.zeit & 1 ? '' : ' w'));
      }
      const voll = X().con.length >= K.slots(s); btn(voll ? 'Erst den laufenden Auftrag fertig machen' : o.fin == 1 ? 'Letztes Wort annehmen' : 'Zuschlagen', '', '', () => { if (X().con.length >= K.slots(A().s())) { A().sfx('error'); return A().toast('Mehr Ruf erlaubt mehr Aufträge gleichzeitig', 'info'); } me.ende = 1; const c = fire((s, d, emit) => K.sign(s, d, id, emit)); if (c) { shut(); update(); } }, 'w ' + (voll ? 'off' : 'gold'));
    };
    const go = a => {
      const r = A().act((s, d) => K.talk(s, d, id, a)); if (!r) return; A().sfx(r.good > 0 ? 'ach' : r.good < 0 ? 'error' : 'tabs');
      if (r.gone) { me.ende = 1; lines(r.o); q.o.replaceChildren(mk('w mute', `${p.name} hat aufgelegt. Hoch gepokert, nichts gewonnen.`, 'p')); q.v.forEach(e => tx(e, '–')); return update(); } zeichne();
    };
    me.close = A().dialog({ title: name(o), el: b, big: true, buttons: [{ label: 'Später', kind: '' }, { label: 'Absagen', kind: '', run: () => { me.ende = 1; A().act(s => K.drop(s, id)); update(); } }], update: live, onClose: () => { if (dlg == me) dlg = null; } }); zeichne(); requestAnimationFrame(() => { q.l.scrollTop = 1e6; });
  }

  // ---------- Zwischenfälle ----------
  function folgen(r, c) {
    const l = [], p = v => Math.round(Math.abs(v - 1) * 100) + ' %'; if (r.end) l.push(['bad', 'Auftrag und Prämie weg']); if (r.p) l.push([r.p > 1 ? 'good' : 'bad', `Bezahlung ${r.p > 1 ? '+' : '−'}${p(r.p)}`]); if (r.b != null) l.push(r.b ? ['good', `Prämie ${eur(K.bonus({ ...c, bm: r.b }))}`] : ['bad', 'keine Prämie']); if (r.w) l.push([r.w < 1 ? 'good' : 'bad', `Arbeit ${r.w > 1 ? '+' : '−'}${p(r.w)}`]);
    if (r.f) l.push(['good', `Frist +${p(r.f)}`]); if (r.m) l.push(['good', `+${eur(r.m * Math.max(A().d().norm, .5))}`]); if (r.fault) l.push(['bad', 'Störung']); if (r.r) l.push([r.r > 0 ? 'good' : 'bad', `Ruf ${r.r > 0 ? '+' : '−'}${Math.abs(r.r)}`]); return l.map(q => `<span class="${q[0]}">${esc(q[1])}</span>`).join(', ') || '<span class="mute">keine Folgen</span>';
  }
  function askCall() {
    const x = X(), q = x?.call, c = q && x.con.find(k => k.id == q.con); if (!c) return; shut(); const S = K.CALLS[q.id], n = K.BY[c.c].name, fill = t => esc(t.replaceAll('{n}', n).replaceAll('{j}', name(c))), t0 = performance.now(), b = mk('kg', `<div class="ki-e">${ART[c.c]}<div><small>${n}, ${name(c)}</small><p>${fill(S.text)}</p></div></div>`), w = mk('evt-opts');
    for (const o of K.optsOf(A().s())) { const e = mk('evt-opt', `<span class="h"><b>${fill(o.t)}</b><i class="${o.p != null ? '' : 'free'}">${o.p != null ? 'Riskant' : 'Sicher'}</i></span><p>${fill(o.text)}</p>${o.p != null ? `<span class="f">${pc(o.p)}: ${folgen(o.win, c)}</span><span class="f">${pc(1 - o.p)}: ${folgen(o.lose, c)}</span>` : `<span class="f">${folgen(o.win, c)}</span>`}`, 'button'); e.onclick = () => { if (performance.now() - t0 > 400) { fire((s, d, emit) => K.choose(s, d, o.k, emit)); update(); } }; w.append(e); }
    b.append(w, mk('evt-left', '<span>Sonst sichere Wahl in</span><div class="bar"><i></i></div><output></output>')); const me = dlg = { call: 1, b }, live = () => { const q = X()?.call; if (!q) { if (dlg == me) shut(); return; } tx(b.querySelector('output'), mm(q.left)); bar(b.querySelector('.bar>i'), q.left / K.Z.wait); };
    me.close = A().dialog({ title: S.title, el: b, big: true, buttons: [{ label: 'Später entscheiden', kind: '' }], update: live, onClose: () => { if (dlg == me) dlg = null; } }); live();
  }

  // ---------- Statuschip, einmal je Sekunde ----------
  function chips() {
    const a = A(), x = X(); if (!a?.chip || !x) return; const c = K.isOpen(a.s()) && K.active(a.s()), t = x.call ? `Zwischenfall ${mm(x.call.left)}` : x.off.length && !dlg && x.con.length < K.slots(a.s()) ? x.off.length > 1 ? `${x.off.length} KI-Anfragen` : 'KI-Anfrage' : c ? `KI-Auftrag ${Math.floor(c.done / c.W * 100)} %` : x.ph == 'hype' && K.isOpen(a.s()) ? `KI-Hype ${mm(x.t)}` : '';
    if (t != chipK) { chipK = t; a.chip('ki', t ? { text: t, icon: x.call ? ASK : ICON, kind: x.call ? 'boost' : x.ph == 'hype' ? 'good' : '', onTap: () => { const x = X(); if (x.call) return askCall(); if (x.off.length == 1 && !x.con.length) return chat(x.off[0].id); a.open('karten', 'ki'); } } : null); }
    if (x.msg.length) { const l = x.msg; x.msg = []; a.dialog({ title: l.length > 1 ? 'KI-Aufträge fertig' : 'KI-Auftrag fertig', text: 'Während du weg warst:\n\n' + l.map(q => `${name(q)} für ${K.BY[q.c].name}: ${eur(q.eur)}${q.broke ? ', die Prämie fiel aus' : ''}`).join('\n'), buttons: [{ label: 'Sehr gut', kind: 'gold' }] }); }
  }
  const run = () => { style(); if (!timer) timer = setInterval(() => { try { chips(); } catch (e) { if (!run.err) console.error('KI-Aufträge', e); run.err = 1; } }, 1000); };
  const open = a => a.act(s => { for (let i = 0; i <= K.Z.loc; i++) if (!s.sites[i].own) s.sites[i].own = 1; s.maxLoc = Math.max(s.maxLoc, K.Z.loc); });
  let letzte = 0; // Banner für Anfragen höchstens alle 100 Sekunden, sonst reicht der Chip

  (window.MODUI = window.MODUI || []).push({
    id: 'ki', title: 'KI-Aufträge', tab: 'karten', icon: ICON, order: 6, locked: s => K.isOpen(s) || s.x.ki?.st.n ? false : `Ab Standort ${E.SITES[K.Z.loc].name}`,
    init(a) { api = a; run(); }, mount(t, a) { api = a; run(); root = mk('ki'); t.append(root); sig = ''; update(); }, update, unmount() { root?.remove(); root = null; },
    badge: s => !!s.x.ki && (!!s.x.ki.call || s.x.ki.off.length > 0 && s.x.ki.con.length < K.slots(s)),
    onEvent(n, q, a) {
      api = a; run(); if (!n.startsWith('ki:')) return; chipK = null; const p = K.BY[q.c];
      if (n == 'ki:offer') { const t = performance.now(); if (X().con.length < K.slots(a.s()) && !dlg && (!letzte || t - letzte > 1e5)) { letzte = t; a.sfx('news'); a.banner({ title: `Anfrage: ${name(q)}`, text: `${p.name} braucht Rechenleistung. Antippen und verhandeln`, kind: 'gold', icon: ICON, ms: 6000, onTap: () => chat(q.id) }); } }
      else if (n == 'ki:phase') { if (q.ph == 'hype') { a.sfx('level'); a.banner({ title: 'KI-Hype!', text: 'KI-Aufträge zahlen jetzt viel mehr als Schürfen', kind: 'gold', icon: ICON, ms: 7000, onTap: () => a.open('karten', 'ki') }); } else if (q.ph == 'flau') a.toast('Der KI-Hype ist vorbei', 'info'); }
      else if (n == 'ki:sign') { a.sfx('buy'); a.toast(`„${q.line}“`, 'good', p.name); }
      else if (n == 'ki:call') { a.sfx('alarm'); chips(); a.banner({ title: K.CALLS[q.id].title, text: `${name(q)}: antippen und entscheiden`, kind: 'gold', icon: ASK, ms: 9000, onTap: askCall }); }
      else if (n == 'ki:done') { if (dlg?.call) shut(); a.sfx(q.ok ? q.risk ? 'ach' : 'tabs' : 'error'); a.toast(q.msg + (q.got >= 1 ? ` (+${eur(q.got)})` : ''), q.ok ? q.risk ? 'good' : 'info' : 'bad'); }
      else if (n == 'ki:end') { if (dlg?.call) shut(); if (q.how == 'quit') a.toast('Auftrag abgebrochen', 'info'); else { const ok = q.how == 'done' && !q.broke; a.sfx(ok ? 'gold' : 'loss'); a.banner({ title: ok ? q.got >= 1 ? `Geliefert! Prämie +${eur(q.got)}` : 'Geliefert!' : q.broke ? 'Prämie ausgefallen' : 'Frist gerissen, Prämie weg', text: `${p.name}: „${q.line}“`, kind: ok ? 'good' : 'bad', icon: ICON, ms: 6500, onTap: () => a.open('karten', 'ki') }); } }
      chips(); if (root) update();
    },
    dev: [{ label: 'Neue Anfrage', run: a => { open(a); fire((s, d, emit) => K.offer(s, d, emit)); a.open('karten', 'ki'); } }, { label: 'KI-Hype starten', run: a => { open(a); fire((s, d, emit) => { K.phase(s, 'hype', 480, emit); s.x.ki.k = K.Z.k.hype; }); } }, { label: 'KI-Hype beenden', run: a => fire((s, d, emit) => K.phase(s, 'flau', 300, emit)) }, { label: 'Zwischenfall', run: a => { const ids = Object.keys(K.CALLS); if (!fire((s, d, emit) => K.call(s, ids[Math.random() * ids.length | 0], emit))) a.toast('Dafür muss ein Auftrag laufen', 'info'); else askCall(); } }, { label: 'Auftrag fertig rechnen', run: a => a.act(s => { const c = K.active(s); if (c) c.done = c.W * .995; }) }, { label: 'Ruf +10', run: a => a.act(s => { s.x.ki.r += 10; }) }],
  });
  window.KIUI = { ART, chat, askCall };
})();
