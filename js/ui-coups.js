/* Überfälle: Oberfläche. „Einbruchschutz“ unter Gebäude (Kameras, Stahltür, Notrufleitung, gestohlene Karten) und die Leiste während eines Überfalls (liegt über dem Raum, Diebe lassen sich dort und im Raum antippen). Regeln: mod-coups.js (Coups) */
(() => {
  const C = window.Coups; if (!C) return; const Z = C.Z;
  const CSS = `
.co{display:flex;flex-direction:column;gap:10px;font-variant-numeric:tabular-nums}.co h3.k{font-size:19px;margin:8px 2px 0}.co .mute{color:var(--mute)}
.co-g{display:flex;flex-direction:column;gap:8px}.co-z{display:grid;grid-template-columns:1fr 1fr;gap:8px 12px}.co-z small{display:block;font-size:13px;line-height:1.3;color:var(--mute)}.co-z b{font:400 21px/1.15 var(--num)}.co-z .good{color:var(--good)}.co-z .bad{color:var(--bad)}
.co-i.top1{box-shadow:inset 0 0 0 2px var(--good)}.co-i{position:relative;display:grid;grid-template-columns:44px minmax(0,1fr) auto;gap:4px 12px;align-items:center;background:var(--panel2);border-radius:18px;padding:10px 12px}.co-i>svg{width:44px;height:44px;padding:9px;border-radius:13px;background:#1d1420;color:var(--gold);fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.co-i h4{margin:0;font-size:16px;display:flex;align-items:center;gap:8px}.co-i h4 span{display:flex;gap:3px}.co-i h4 i{width:12px;height:6px;border-radius:4px;background:#1d1420}.co-i h4 i.on{background:var(--gold)}.co-i p{font-size:13px;line-height:1.3;color:var(--mute)}.co-i p.g{color:var(--good);font-weight:600}.co-i .btn{min-height:46px;min-width:96px;font-size:14px;white-space:normal;line-height:1.2}
#raub{position:absolute;left:8px;right:8px;bottom:calc(var(--cover,96px) + 24px);z-index:29;background:#2b1f30f2;border-radius:20px;padding:10px 12px 12px;display:flex;flex-direction:column;gap:8px;box-shadow:0 0 0 2px #ff4b3e,0 8px 24px #0008;pointer-events:auto;font-variant-numeric:tabular-nums;animation:raubauf .2s ease-out both}@keyframes raubauf{from{opacity:0;transform:translateY(14px)}}
#raub header{display:flex;align-items:center;justify-content:space-between;gap:10px}#raub h3{font-size:18px;color:#ff8d82}#raub header span{font-size:14px;font-weight:600}#raub p{font-size:13px;line-height:1.3;color:var(--mute);min-height:17px}
#raub .d{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:8px}#raub .d button{position:relative;display:flex;flex-direction:column;align-items:center;gap:3px;padding:6px 4px 8px;border-radius:14px;background:#46334e;text-align:center;min-height:96px;touch-action:manipulation}#raub .d svg{width:44px;height:44px;border-radius:12px;display:block}
#raub .d b{font-size:14px;line-height:1.15}#raub .d small{font-size:13px;line-height:1.1;color:var(--mute)}#raub .d u{position:absolute;left:8px;right:8px;bottom:4px;height:4px;border-radius:3px;background:#1d1420;overflow:hidden}#raub .d u::after{content:"";position:absolute;inset:0;background:var(--c,#ffd23f);transform-origin:left;transform:scaleX(var(--v,1))}
#raub .d .z2{--c:#ff4b3e}#raub .d .z2 b{color:#ff8d82}#raub .d .z3,#raub .d .z4{pointer-events:none}#raub .d .z3{opacity:.5}#raub .d .z4{background:#28503a}#raub .d .z4 b{color:var(--good)}#raub.wart .d button:not(.z3,.z4){opacity:.6}#raub .d .miss{animation:spw .16s 3}
body.raub #side,body.raub #where{opacity:0;pointer-events:none}body.raub #side *,body.raub #where *{pointer-events:none!important}
html.pc #raub{left:16px;right:auto;width:min(560px,calc(50% - var(--side)/2 - 110px));min-width:420px;bottom:22px}html.pc #raub .d button:hover{filter:brightness(1.12)}html.pc body.raub #side{opacity:1;pointer-events:auto}html.pc body.raub #side *{pointer-events:auto!important}`;

  // ---------- Bilder ----------
  const { R, O, P, L } = window.ContactsUI.zeichnen;
  const maske = (auge = '#2b1f30', bg = '#4b2430') => `<svg viewBox="0 0 72 72" aria-hidden="true">${R(0, 0, 72, 72, bg)}${O(36, 34, 30, '#ffffff12')}${P('M8 74q1-20 18-22h20q17 2 18 22z', '#17141d')}${R(29, 43, 14, 12, '#17141d', 5)}${R(20, 13, 32, 37, '#201c28', 15)}${R(24, 27, 24, 10, '#e9b48c', 5)}${O(30, 32, 2.300, auge)}${O(42, 32, 2.300, auge)}${O(30.800, 31.200, .8, '#fff')}${O(42.800, 31.200, .8, '#fff')}${L('M26 27.500l7 1.500M46 27.500l-7 1.500', '#17141d', 2)}</svg>`;
  const DIEB = [maske(), maske('#3d6a3a', '#33304f'), maske('#4a6a8a', '#4a3a28'), maske('#6a4526', '#28423f')];
  const GI = { cam: '<path d="M3 7l13-3 2 7-13 3zM8 13l-1 5H3M18 8l3 1"/><circle cx="14" cy="9" r="1.300"/>', tuer: '<rect x="5" y="3" width="14" height="18" rx="1.500"/><circle cx="12" cy="11" r="3.200"/><path d="M12 6.500v9M7.500 11h9M12 21v-4"/>', ruf: '<path d="M6 17v-4a6 6 0 0112 0v4M4 20h16v-3H4zM12 4V2.500M4.500 6.500l-1-1M19.500 6.500l1-1"/>' };
  const ALARM = '<path d="M6 17v-4a6 6 0 0112 0v4M4 20h16v-3H4zM12 4V2.500M4.500 6.500l-1-1M19.500 6.500l1-1"/>';

  // ---------- Hilfen ----------
  let api = null, root = null, el = {}, leiste = null, timer = 0, chipK = '';
  const A = () => api || (api = window.App?.api), X = () => A()?.s()?.x?.coups;
  const tx = (e, t) => { if (e && e._t !== t) e.textContent = e._t = t; }, cl = (e, k, v) => e.classList.toggle(k, !!v), eur = v => A().fmt(v) + ' €', pc = v => Math.round(v * 100) + ' %', karten = n => n == 1 ? 'eine Karte' : `${A().fmt(n)} Karten`;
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
    const lohn = x.v ? `Finderlohn +${eur(x.v)}` : '', weg = x.k ? `${x.k == 1 ? 'Eine Karte ist' : `${A().fmt(x.k)} Karten sind`} weg` : '', zur = x.zur ? `${x.zur == 1 ? 'Eine Karte' : `${A().fmt(x.zur)} Karten`} aus dem Versteck zurück${x.sold ? x.sold == x.zur ? `, mangels Platz verkauft für ${eur(x.e)}` : `, davon ${A().fmt(x.sold)} mangels Platz verkauft für ${eur(x.e)}` : ''}` : ''; A().sfx(x.k ? 'co_beute' : 'co_abwehr'); if (x.pol) A().sfx('co_polizei');
    A().banner({ title: !x.k ? x.pol ? 'Die Polizei hat alle geschnappt!' : 'Alle Diebe gefasst!' : x.got ? `${x.got} von ${x.n} Dieben gefasst` : 'Die Diebe sind entkommen', text: [weg, zur, lohn].filter(Boolean).join('. '), kind: x.k ? 'bad' : 'good', icon: ALARM, wichtig: 1, ms: 6000, onTap: () => A().open('bau', 'coups') }); update();
  }

  // ---------- Reiter ----------
  const item = (id, name) => mk('co-i', `<svg viewBox="0 0 24 24" aria-hidden="true">${GI[id]}</svg><div><h4>${name}<span><i></i><i></i><i></i></span></h4><p class="g"></p><p class="t"></p></div>`);
  function build() {
    root.replaceChildren(); el = {};
    const top = mk('card co-g', `<div class="co-z"><div><small>Dein Zugriff klappt zu</small><b></b></div><div><small>Karten im Versteck der Bande</small><b></b></div></div><p class="small"></p><p class="small mute"></p>`);[el.hit, el.lost] = top.querySelectorAll('b');[el.zur, el.sec] = top.querySelectorAll('p'); root.append(top);
    root.append(mk('k', 'Gegen Einbrecher', 'h3')); el.g = C.GEAR.map(g => { const e = item(g.id, g.name), b = knopf('', '', () => { if (fire((s, d) => C.buyGear(s, d, g.id))) { api.sfx({ cam: 'co_kamera', tuer: 'co_tuer' }[g.id] || 'co_notruf'); update(); } else api.sfx('error'); }); const m = mk('lohnt', 'Beste Wahl', 'em'); m.style.display = 'none'; e.append(b, m); root.append(e); return { g, e, b, m, p: [...e.querySelectorAll('h4 i')], i: e.querySelector('.g'), t: e.querySelector('.t') }; });
    root.append(el.st = mk('ko-st', null, 'p'));
  }
  function update() {
    if (!root) return; const s = api.s(), d = api.d(), x = X(); if (!x) return; if (!el.hit) build();
    const l = C.lostN(s), lv = s.staff[6]; tx(el.hit, pc(C.hit(s, d))); tx(el.lost, l ? api.fmt(l) : 'Keine'); el.lost.className = l ? 'bad' : 'good'; tx(el.zur, 'Gefasste Diebe verraten das Versteck: Fasst du die Hälfte, bekommst du die Hälfte der Karten zurück. Fasst du alle, kommt alles zurück.');
    tx(el.sec, !C.open(s) ? 'In dein Kellerzimmer verirrt sich kein Einbrecher. Nach dem Umzug sieht das anders aus.' : (lv ? `Deine Security ist auf Stufe ${lv}. Sie greift von allein zu und macht deine Zugriffe sicherer und schneller.` : api.known(7) ? `Eine Security gibt es ab Standort ${E.SITES[7].name}. Sie fasst Diebe von allein.` : 'Später kannst du jemanden einstellen, der Diebe von allein fasst.') + ' Diebe kommen nur, wenn du da bist.');
    const best = E.tipp.best('gear', s, d)?.k; for (const q of el.g) { const an = q.g.id == best; q.m.style.display = an ? '' : 'none'; cl(q.e, 'top1', an); const v = C.lvl(s, q.g.id), w = C.gearWhy(s, d, q.g.id), L = q.g.loc[v]; q.p.forEach((i, k) => cl(i, 'on', k < v)); tx(q.i, v ? q.g.info(v) : ''); q.i.style.display = v ? '' : 'none'; tx(q.t, v >= 3 ? q.g.text : `${v ? 'Nächste Stufe: ' : ''}${q.g.info(v + 1)}`); tx(q.b, w == 'voll' ? 'Voll' : w == 'zu' ? api.known(L) ? `Ab ${E.SITES[L].name}` : 'Später' : eur(C.gearCost(s, d, q.g.id))); cl(q.b, 'gold', !w); cl(q.b, 'off', w); q.b.setAttribute('aria-label', `${q.g.name}: ${q.b._t}`); }
    const S = x.st, t = []; if (S.raid) t.push(`${S.raid} ${S.raid == 1 ? 'Überfall' : 'Überfälle'}, ${S.dieb} ${S.dieb == 1 ? 'Dieb' : 'Diebe'} gefasst, ${S.weg} entkommen.${S.zur ? ` ${S.zur == 1 ? 'Eine Karte' : `${api.fmt(S.zur)} Karten`} zurückgeholt.` : ''}`); tx(el.st, t.join(' ') || 'Die angezeigten Chancen sind die echten.');
  }

  C.halt = () => !!document.querySelector('#dlg.on') || !!document.getElementById('lt'); C.warten = () => C.halt() || document.body.classList.contains('gross');
  const alles = fn => a => { a.act((s, d) => { s.maxLoc = Math.max(s.maxLoc, 1); fn(s, d); }); update(); };
  (window.MODUI = window.MODUI || []).push({
    id: 'coups', title: 'Einbruchschutz', tab: 'bau', icon: ALARM, order: 6, locked: s => s.maxLoc >= Z.loc ? false : `Ab Standort ${E.SITES[Z.loc].name}`,
    init(a) { api = a; style(); }, mount(t, a) { api = a; style(); root = mk('co'); t.append(root); el = {}; update(); }, update, unmount() { root?.remove(); root = null; el = {}; },
    onEvent(n, q, a) {
      api = a; if (n == 'state' || n == 'start') { raubEnde(); if (X()?.raid) raubStart(); return update(); } if (!n.startsWith('coups:')) return;
      if (n == 'coups:raid') raubStart(q); else if (n == 'coups:auf') { a.sfx('co_sirene'); raubTakt(); } else if (n == 'coups:end') raubEnde(q);
      else if (n == 'coups:grab') { if (!q.auto) a.sfx(q.ok ? 'co_treffer' : 'co_daneben'); const b = leiste?.b[q.j]; if (b && !q.ok) { b._m = 1; setTimeout(() => { b._m = 0; }, 480); } if (q.auto) a.toast(q.ok ? 'Security hat einen Dieb gefasst' : 'Security hat danebengegriffen', q.ok ? 'good' : 'info'); raubZeig(); }
      else if (n == 'coups:weg') a.sfx('co_weg');
    },
    dev: [{ label: 'Überfall auslösen', run: a => { a.raum(); fire((s, d, emit) => { s.x.coups.raid = null; s.maxLoc = Math.max(s.maxLoc, 1); return C.starte(s, d, emit, E.zufall, 0); }) || a.toast('Dafür brauchst du Karten', 'info'); } }, { label: 'Profibande auslösen', run: a => { a.raum(); fire((s, d, emit) => { s.x.coups.raid = null; return C.starte(s, d, emit, E.zufall, 1); }) || a.toast('Dafür brauchst du Karten', 'info'); } }, { label: 'Karten ins Versteck legen', run: alles(s => { const i = s.cards.reduce((b, n, k) => n > 0 ? k : b, 0), n = Math.min(20, s.cards[i]); s.cards[i] -= n; s.x.coups.lost[i] += n; }) }, { label: 'Ausrüstung voll', run: alles(s => { for (const g of C.GEAR) s.x.coups.lv[g.id] = 3; }) }, { label: 'Ausrüstung weg', run: alles(s => { for (const g of C.GEAR) s.x.coups.lv[g.id] = 0; }) }],
  });
  window.CoupsUI = { raubAuf };
})();
