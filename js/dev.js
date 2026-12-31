/* Entwicklermodus: Sandbox mit eigenem Spielstand. Im echten Spielstand ist alles gesperrt bis auf den Wechsel in die Sandbox. */
window.Dev = (() => {
  let root = null, api = null, free = false, reveal = false, pins = null, pinTimer = 0, amount = 10, away = true, opened = { alles: 1 }, live = [], lastSlot = '', armed = null;
  const sand = () => window.Save && Save.slot == 'sandbox';
  const S = () => api.s(), D = () => api.d(), num = n => E.fmt(+n || 0), x2 = n => '×' + (n >= 1000 ? num(n) : (+n).toFixed(2).replace('.', ',')), pct = n => Math.round(n * 100) + ' %';
  const say = (t, k) => api.toast && api.toast(t, k);
  const snd = n => { try { api.sfx && api.sfx.play(n); } catch (e) { } };
  function act(fn, note) { if (!sand()) return; api.act(() => fn(S(), D())); if (note) say(note, 'good'); refresh(); }
  function setState(s, note) { if (!sand()) return; s.seen.voll = 1; api.setState(s); try { Save.now(); } catch (e) { } if (note) say(note, 'good'); render(); if (api.refresh) api.refresh(); }
  function refresh() { if (api.refresh) api.refresh(); sync(); update(); }

  // ---------- Bausteine ----------
  function h(tag, cls, ...kids) { const e = document.createElement(tag); if (cls) e.className = cls; for (const k of kids.flat(9)) if (k != null) e.append(k); return e; }
  const btn = (t, fn, cls = '') => { const b = h('button', 'dev-b ' + cls, t); b.type = 'button'; b.addEventListener('click', () => { snd('tabs'); fn(b); }); return b; };
  // Gefährliches erst beim zweiten Tippen (confirm gibt es im iframe nicht)
  const sure = (t, fn, cls) => btn(t, b => { if (armed == b) { armed = null; b.textContent = t; fn(b); return; } armed = b; b.textContent = 'Sicher? Nochmal tippen'; setTimeout(() => { if (armed == b) armed = null; b.textContent = t; }, 3000); }, cls);
  const row = (...k) => h('div', 'dev-row', k), grid = (n, ...k) => { const g = h('div', 'dev-grid', k); g.style.gridTemplateColumns = `repeat(${n},minmax(0,1fr))`; return g; };
  const note = t => h('p', 'dev-note', t), sub = t => h('h4', 'dev-sub', t);
  let syncs = []; const sync = () => syncs.forEach(f => f());      // Bedienelemente an den Stand angleichen
  function group(id, title, build) {
    const d = h('details', 'dev-g'), sum = h('summary', '', title), body = h('div', 'dev-body'); d.append(sum, body); d.open = !!opened[id];
    const fill = () => { if (!body.firstChild) { body.append(...build().flat(9).filter(Boolean)); sync(); update(); } }; if (d.open) queueMicrotask(fill);
    d.addEventListener('toggle', () => { opened[id] = d.open; if (d.open) fill(); }); return d;
  }
  // Zeile mit Minus, Zahl, Plus
  function stepper(name, get, set, max) {
    const v = h('b', 'dev-val'), go = n => { const a = get(), b = Math.max(0, Math.min(max(), a + n)); if (a != b) act(s => set(s, b)); };
    const m = btn('−', () => go(-1), 'dev-s'), p = btn('+', () => go(1), 'dev-s'); m.setAttribute('aria-label', name + ' weniger'); p.setAttribute('aria-label', name + ' mehr');
    syncs.push(() => { const a = get(); v.textContent = `${a}/${max()}`; m.disabled = a <= 0; p.disabled = a >= max(); }); return row(h('span', 'dev-name', name), m, v, p);
  }
  function range(name, min, max, step, get, set, show) {
    const v = h('b', 'dev-val dev-wide'), i = h('input', 'dev-range'); i.type = 'range'; i.min = min; i.max = max; i.step = step; i.setAttribute('aria-label', name);
    i.addEventListener('input', () => { v.textContent = show(+i.value); set(+i.value); });
    syncs.push(() => { if (document.activeElement != i || !i.matches(':active')) { const a = get(); i.value = a; v.textContent = show(a); } }); return h('div', 'dev-rg', row(h('span', 'dev-name', name), v), i);
  }
  function seg(names, get, set, spalten = names.length) { const bs = names.map((n, i) => btn(n, () => set(i))); syncs.push(() => { const a = get(); bs.forEach((b, i) => { b.classList.toggle('dev-on', i === a); b.setAttribute('aria-pressed', i === a); }); }); return grid(spalten, bs); }
  function toggle(name, info, get, set) {
    const b = btn('', () => { set(!get()); sync(); }, 'dev-tg'); b.append(h('span', '', h('b', '', name), h('small', '', info)), h('i', 'dev-sw')); b.setAttribute('role', 'switch');
    syncs.push(() => { b.classList.toggle('dev-on', get()); b.setAttribute('aria-checked', get()); }); return b;
  }

  // ---------- Eingriffe in den Stand ----------
  const total = s => s.cards.reduce((a, n) => a + n, 0), fixTop = s => { s.maxLoc = Math.max(s.maxLoc, E.topSite(s)); };
  function setSite(s, i, own) { if (!i && !own) own = 1; if (own && !s.sites[i].own) E.rentSite(s, E.derive(s), i, true); if (own == 2 && s.sites[i].own == 1) E.buySite(s, E.derive(s), i, true); s.sites[i].own = own; if (!own) s.sites[i].cool = 0; fixTop(s); }
  function giveCard(s, i, n) { s.cards[i] = Math.max(0, s.cards[i] + n); if (n > 0) { s.bought[i] += n; s.buys += n; s.tops = Math.max(s.tops, i); } }
  const upsOf = k => E.UPS.filter(u => !k || u.kind == k);
  function setUps(s, list, n) { list.forEach((u, i) => { if (i < n) { if (!s.ups[u.id]) E.buyUp(s, u, true); } else delete s.ups[u.id]; }); }
  function setPlot(s, p, b, l) { if (!l) { if (s.plots[p]) E.razeBuild(s, p); return; } s.plots[p] = { b, l }; }
  function quiet(s) { E.newAch(s); return s; }                        // Erfolge still gutschreiben, sonst hagelt es Meldungen
  function parseMoney(t) {
    const m = /^([\d.,]+(?:e\+?\d+)?)\s*([a-zäöü]*)/i.exec(String(t).trim()); if (!m) return NaN; let n = m[1];
    n = /e/i.test(n) ? n.replace(',', '.') : n.includes(',') ? n.replace(/\./g, '').replace(',', '.') : /^\d{1,3}(\.\d{3})+$/.test(n) ? n.replace(/\./g, '') : n;
    return /^(euro?)?$/i.test(m[2]) ? +n : NaN; // nur ausgeschriebene Zahlen, keine Kürzel
  }
  function skip(hours) {
    if (!sand()) return;
    if (away) { const i = Save.away(hours * 3600); render(); if (api.refresh) api.refresh(); return i && say(`${hours} h Abwesenheit: +${num(i.e)} €`, 'good'); }
    const s = S(), a = s.life, blocks = s.blocks, end = performance.now() + 4000, dt = hours > 8 ? 1 : .5; let t = 0, d = E.derive(s);
    for (let k = 0; t < hours * 3600; k++, t += dt) { if (k % 20 == 0) { d = E.derive(s); if (performance.now() > end) break; } E.tick(s, d, dt); }
    s.t = Date.now(); act(() => { }, `${num(t / 3600)} h gespielt: +${num(s.life - a)} €, ${num(s.blocks - blocks)} Blöcke`);
  }
  function block(r) { act((s, d) => { const v = E.mine(s, d, Math.max(d.sites * E.boost(s, d) * E.B.blockSec, 3) * E.RAR[r].mult); s.blocks++; if (r == 3) s.legs++; api.emit('block', { r, v }); }); }
  function newsNow(dir, sh, n) { const ev = []; act(s => { E.makeNews(s, { dir, sh: n ? null : !!sh, n }, (a, b) => ev.push([a, b])); }); ev.forEach(([a, b]) => api.emit(a, b)); }
  function newsPick() { const all = [...E.NEWS, ...E.SHOCK], f = h('select'); f.setAttribute('aria-label', 'Nachricht'); all.forEach((n, i) => { const o = h('option', '', (E.SHOCK.includes(n) ? 'Schock: ' : '') + n[1].replace('{c}', '…')); o.value = i; f.append(o); }); return h('div', 'dev-pick', f, btn('Diese Nachricht auslösen', () => newsNow(0, 0, all[+f.value]))); }
  function alarm(dir) { act(s => { const c = E.tradable(s, s.coin) ? s.coin : 0; s.market[c].p *= Math.exp(dir * 1.2 * E.COINS[c].tag); s.market[c].tr = 0; s.alarmed[c] = dir; if (pins) pins[c] = s.market[c].p; api.emit('alarm', { c, dir, r: s.market[c].p / s.market[c].a - 1 }); }); }
  function fork() {
    const s = S(); let t = s, f = E.fork(s), forced = '';
    if (!f) { t = E.load(JSON.parse(JSON.stringify(s))); for (let i = 1; i <= E.FORK_LOC; i++) if (!t.sites[i].own) t.sites[i].own = 1; t.maxLoc = Math.max(t.maxLoc, E.FORK_LOC); t.run = Math.max(t.run, E.forkRun(t)); f = E.fork(t); forced = ' (Voraussetzungen ergänzt)'; }
    if (f) setState(f, `Neustart: +${num(f.gen - s.gen)} Genesis${forced}`);
  }

  // ---------- Szenarien ----------
  function fillCards(s, top, cap, part) { // Plätze mit den besten offenen Karten füllen
    let left = E.derive(s).slots; const list = E.CARDS.map((c, i) => i).filter(i => E.cardOpen(s, i) && i <= top).slice(-4).reverse();
    list.forEach((i, k) => { const n = k == list.length - 1 ? left : Math.floor(left * part[k]); left -= n; s.bought[i] = Math.max(s.bought[i], Math.min(cap * E.DICHT, n)); s.cards[i] += n; s.tops = Math.max(s.tops, i); });
    s.buys = s.bought.reduce((a, b) => a + b, 0);
  }
  const top = () => Math.max(E.SITES.at(-1).cost, ...E.CARDS.map(c => c.cost), ...E.UPS.map(u => u.cost), ...E.PLANTS.map(p => p.cost)); // teuerster Einzelpreis im Spiel
  // Alles freigeschaltet: jedes Gebäude, jede Karte, jeder Bereich. Neue Bereiche melden sich selbst an: voll(s, d) in E.use schaltet frei, leer(s) nimmt Gekauftes wieder weg
  function alles(s) {
    const last = E.SITES.length - 1, hier = E.SITES.findLastIndex(l => !l.nur), max = (k, v) => { s[k] = Math.max(s[k], v); }; s.maxLoc = last; s.sites.forEach(x => { x.own = 1; }); s.homes = Math.max(s.homes, E.SITES.length);
    for (const [k, v] of Object.entries({ eur: top() * 100, run: top() * 15, life: top() * 25, forks: 6, gen: 1000, genAll: 1260, taps: 32000, blocks: 4200, legs: 14, golds: 80, fevers: 90, swaps: 420, fixes: 90, wins: 70, cat: 12, play: 90 * 3600, won: 1 })) max(k, v);
    E.PERKS.forEach(p => { s.perks[p.id] = p.max; }); s.staff = s.staff.map(() => E.STAFF_MAX); s.train = s.train.map(() => E.TRAIN_MAX); s.plants = s.plants.map((_, i) => E.plantMax(i)); s.plots = s.plots.map((x, i) => ({ b: i < E.BUILDS.length ? i : 0, l: E.BUILD_MAX }));
    E.CARDS.forEach((_, i) => { s.bought[i] = Math.max(s.bought[i], 75 * E.DICHT); }); upsOf().forEach(u => { s.ups[u.id] = 1; if (u.req.card != null) s.bought[u.req.card] = Math.max(s.bought[u.req.card], u.req.n || 0); }); max('upsN', upsOf().length); s.tops = E.CARDS.length - 1;
    E.ACH.forEach(a => { s.ach[a.id] = 1; }); s.seen.tut = 4; max('buys', s.bought.reduce((a, b) => a + b, 0)); einzug(s, hier); /* größtes Gebäude, in dem alle Karten laufen, im Alpenbunker sind es nur drei */ for (const m of E.MODS) m.voll?.(s, E.derive(s)); s.seen.voll = 1; return s;
  }
  function nackt(s) { // alles offen, aber nichts gekauft: zum Durchprobieren der Käufe
    alles(s); s.ups = {}; s.perks = {}; s.staff.fill(0); s.train.fill(0); s.plants.fill(0); s.plots.fill(null); s.bought.fill(0); s.cards.fill(0); s.upsN = 0; for (const m of E.MODS) m.leer?.(s); s.sites[E.topSite(s)].cool = 0; s.cards[0] = s.bought[0] = 30; s.run = s.free = 0; /* sonst erdrückt die Schwierigkeit jeden Ertrag */ return s;
  }
  // In ein bezogenes Gebäude gehen, ohne dass etwas anderes wieder zugeht. Die Karten werden passend zu den Plätzen dort neu verteilt
  function einzug(s, i) { s.ort = i == E.SITES.length - 1 ? 0 : i + 1; s.sites.forEach((x, k) => { if (x.own) x.own = 1; x.cool = 0; }); Object.assign(s.sites[i], { own: 2, cool: 5 }); s.home = E.siteBuyCost(s, E.derive(s), i); s.cards.fill(0); fillCards(s, E.CARDS.length, 25, [.02, .1, .3]); fixTop(s); }
  function hin(i) { if (!sand() || !S().sites[i].own) return false; if (!E.inUse(S(), i)) { act(s => einzug(s, i)); try { Save.now(); } catch (e) { } } return true; }
  const SCEN = {
    voll: () => alles(E.fresh()), nackt: () => nackt(E.fresh()),
    // Stand kurz nach dem ersten Einzug in ein Gebäude, abgelesen aus einem Testlauf: Stunden, Geld, Verdienst im Durchgang, Genesis, Neustarts, gekaufte Karten, Mitarbeiter, Kraftwerke
    at(top) {
      const [h, eur, run, G, forks, cards, staff, plants] = [, [.1, 200, 3405, 0, 0, [15, 3], [], []], [.2, 500, 39e3, 0, 0, [21, 21, 27], [], []], [.3, 7900, 288e3, 0, 0, [33, 33, 36, 48], [3], []], [.4, 8900, 1.77e6, 0, 0, [33, 33, 39, 48, 75], [5, 2], [5]],
        [.6, 385e3, 7.5e6, 0, 0, [48, 48, 51, 48, 75, 72], [8, 4, 1], [8]], [.9, 2e6, 38e6, 0, 0, [63, 66, 72, 60, 75, 90, 105], [10, 6, 4], [10, 2]], [1.5, 3e6, 167e6, 0, 0, [96, 84, 81, 60, 75, 90, 105, 105], [10, 8, 7, 1], [10, 5]],
        [4.5, 6e6, 480e6, 11, 2, [114, 102, 96, 90, 108, 105, 120, 120, 120], [10, 10, 9, 3], [10, 9, 5]], [8, 15e6, 1.2e9, 20, 3, [141, 132, 126, 123, 120, 117, 120, 129, 129, 123], [10, 10, 10, 3, 2], [10, 10, 8]], [9, 18e6, 1.3e9, 24, 4, [156, 147, 141, 138, 135, 129, 129, 132, 132, 129, 120], [10, 10, 10, 4, 2], [10, 10, 8]], [10, 20e6, 1.45e9, 28, 4, [177, 168, 159, 153, 147, 141, 138, 138, 138, 135, 126, 111], [10, 10, 10, 4, 2], [10, 10, 9, 1]], [10.7, 22e6, 1.5e9, 31, 4, [198, 189, 177, 168, 159, 153, 147, 144, 141, 135, 129, 120, 105], [10, 10, 10, 4, 2], [10, 10, 9, 1]], [11.5, 25e6, 1.6e9, 35, 4, [219, 207, 192, 180, 171, 162, 156, 150, 144, 135, 129, 126, 120], [10, 10, 10, 4, 2], [10, 10, 9, 1]]][top];
      const s = E.fresh(), put = (a, v, k = 1) => v.forEach((n, i) => { a[i] = n * k; }); for (let i = 0; i <= top; i++) s.sites[i] = { own: 1, cool: i == top ? 3 : 0 }; fixTop(s); put(s.bought, cards, E.DICHT); put(s.staff, staff); put(s.plants, plants);
      Object.assign(s, { eur, run, life: run * (forks + 1), forks, gen: G ? 3 : 0, genAll: G, taps: 1500 * Math.ceil(h), blocks: 50 * Math.ceil(h), golds: 4 * Math.ceil(h), fevers: 5 * Math.ceil(h), swaps: 60 * top, fixes: 2 * Math.ceil(h), play: h * 3600 }); if (G) s.perks = { start: 2, hash: G > 15 ? 2 : 1, diff: G > 30 ? 2 : 1, ...(G > 15 && { finger: 2, rabatt: 1, cool: 1, move: 1 }) };
      let left = E.derive(s).slots; for (let i = cards.length - 1; i >= 0 && left > 0; i--) { const n = !E.passt(s, i) ? 0 : i ? Math.min(left, s.bought[i]) : left; s.cards[i] = n; left -= n; } s.tops = cards.length - 1; s.buys = s.bought.reduce((a, b) => a + b, 0);
      upsOf().forEach(u => { if ((u.req.loc != null ? u.req.loc <= top : s.bought[u.req.card] >= u.req.n) && u.cost < run * .04) s.ups[u.id] = 1; }); s.upsN = Object.keys(s.ups).length; return quiet(s);
    },
    mid() {
      const s = E.fresh(), top = E.BUILD_LOC; for (let i = 0; i <= top; i++) s.sites[i] = { own: i < 3 ? 2 : 1, cool: i < top ? 4 : 3 }; fixTop(s);
      Object.assign(s, { eur: E.SITES[top + 1].cost * .15, run: E.SITES[top].cost * 6, life: E.SITES[top].cost * 7, forks: 1, gen: 3, genAll: 8, taps: 2400, blocks: 260, golds: 9, fevers: 14, swaps: 30, fixes: 12, wins: 4, play: 6 * 3600 }); s.perks = { start: 1, hash: 1 };
      E.CARDS.forEach((c, i) => { if (c.loc < top - 1) s.bought[i] = 75 * E.DICHT; }); E.STAFF.forEach((m, i) => { if (m.loc <= top) s.staff[i] = Math.max(1, 5 - Math.floor(i * .7)); });
      E.PLANTS.forEach((p, i) => { if (p.loc <= top) s.plants[i] = 5 - i * 2; }); s.plots[0] = { b: 0, l: 1 }; s.plots[1] = { b: 2, l: 1 }; fillCards(s, top - 1, 24, [.25, .4, .5]);
      upsOf().forEach(u => { if (u.req.loc != null ? u.req.loc < top : s.bought[u.req.card] >= u.req.n) s.ups[u.id] = 1; }); s.upsN = Object.keys(s.ups).length; return quiet(s);
    },
    end() {
      const s = E.fresh(), last = E.SITES.length - 1; s.sites.forEach(x => { x.own = 2; x.cool = 5; }); fixTop(s);
      Object.assign(s, { eur: top() * 2, run: top() * 15, life: top() * 25, forks: 6, gen: 40, genAll: 260, taps: 32000, blocks: 4200, legs: 14, golds: 80, fevers: 90, swaps: 420, fixes: 90, wins: 70, cat: 12, play: 90 * 3600, won: 1 });
      E.PERKS.forEach(p => { s.perks[p.id] = Math.min(p.max, 3); }); s.staff = s.staff.map(() => E.STAFF_MAX); s.train = s.train.map(() => E.TRAIN_MAX); s.plants = s.plants.map((_, i) => E.plantMax(i));
      s.plots = s.plots.map((_, i) => ({ b: i % E.BUILDS.length, l: i % 3 ? 2 : 3 })); E.CARDS.forEach((_, i) => { s.bought[i] = 75 * E.DICHT; }); upsOf().forEach(u => { if (u.req.loc != null || s.bought[u.req.card] >= u.req.n) s.ups[u.id] = 1; }); s.upsN = Object.keys(s.ups).length; fillCards(s, last + 9, 25, [.004, .02, .2]); return quiet(s);
    },
  };

  // ---------- Live-Werte ----------
  function values() {
    const s = S(), d = D(), g = q => { const e = E.derive(q); return e.mult * e.diff; }, base = d.mult * d.diff, f = o => base / g({ ...s, ...o }), none = a => a.map(() => 0);
    const perks = { ...s.perks }; delete perks.hash; let w = {}; try { w = api.World && api.World.info ? api.World.info() || {} : {}; } catch (e) { }
    return [['Ertrag', [['Brutto', num(d.gross) + ' €/s'], ['Netto', num(d.net) + ' €/s', d.net < 0], ['Mit Boost', num(E.flow(s, d).net) + ' €/s'], ['Strom', num(d.stromCost) + ' €/s'], ['Miete', num(d.rent) + ' €/s'], ['Je Tipp', num(E.tapVal(s, d)) + ' €']]],
      ['Multiplikator ' + x2(d.mult), [['Upgrades', x2(f({ ups: {} }))], ['Team', x2(f({ staff: none(s.staff) }))], ['Gebäude', x2(f({ plots: s.plots.map(() => null) }))], ['Standort', x2(E.SITES[d.top].mult)], ['Eigentum', x2(f({ sites: s.sites.map(q => ({ ...q, own: q.own ? 1 : 0 })) }))], ['Erfolge', x2(f({ ach: {} }))], ['Genesis', x2(f({ genAll: 0 }))], ['Protokoll', x2(f({ perks }))], ['Schwierigkeit', '÷' + x2(d.diff).slice(1), d.diff > 10], ['Drossel Hitze', x2(d.eff), d.eff < 1], ['Kurs', x2(d.price)], ['Boost', x2(E.boost(s, d))]]],
      ['Technik', [['Karten', num(d.used) + ' / ' + num(d.slots), d.used > d.slots], ['Hitze', pct(d.coolCap ? d.watt / d.coolCap : 0), d.watt > d.coolCap], ['Verbrauch', E.watt(d.watt)], ['Eigenstrom', E.watt(d.gen)], ['Netzstrom', E.watt(d.grid)], ['Schwierig ab', num(d.diffAt) + ' €'], ['Genesis jetzt', '+' + num(E.genGain(s))], ['Spielzeit', num(s.play / 3600) + ' h'], ['FPS', w.fps ?? '?'], ['Draw Calls', w.calls ?? '?'], ['Dreiecke', w.tris == null ? '?' : num(w.tris)], ['Tempo', '×' + (api.speed ? api.speed() : 1)]]]];
  }
  function liveBox() { const box = h('div'); live = []; values().forEach(([t, rows]) => { const head = sub(t), g = h('div', 'dev-live'); live.push(head); rows.forEach(([k]) => { const b = h('b'); g.append(h('div', '', h('span', '', k), b)); live.push(b); }); box.append(head, g); }); return box; }
  function update() {
    if (!root || !root.isConnected || !api) return; if (lastSlot != (window.Save && Save.slot)) return render(); if (!sand() || !opened.live || !live.length || !live[0].isConnected) return;
    let i = 0; const put = (e, t) => { if (e && e.textContent !== t) e.textContent = t; }; values().forEach(([t, rows]) => { put(live[i++], t); rows.forEach(([, v, bad]) => { const e = live[i++]; put(e, String(v)); if (e) e.classList.toggle('dev-bad', !!bad); }); });
  }

  // ---------- Kurse ----------
  function setPrice(i, p) { const s = S(); s.market[i].p = p; s.market[i].g = Math.log(p); s.market[i].tr = 0; if (pins) pins[i] = p; api.act(() => { }); update(); }
  function pin(v) { pins = v ? S().market.map(m => m.p) : null; clearInterval(pinTimer); if (v) pinTimer = setInterval(() => { if (!sand() || !pins) return pin(false); S().market.forEach((m, i) => { m.p = pins[i]; m.tr = 0; }); }, 400); }

  // ---------- Stand kopieren ----------
  function copy(b) {
    const t = JSON.stringify(S()), ok = () => say('Spielstand kopiert', 'good'), show = () => { const a = h('textarea', 'dev-ta'); a.readOnly = true; a.value = t; b.after(a); a.focus(); a.select(); let done = false; try { done = document.execCommand('copy'); } catch (e) { } if (done) { a.remove(); ok(); } else say('Bitte von Hand kopieren'); };
    b.parentNode.querySelectorAll('.dev-ta').forEach(e => e.remove()); try { navigator.clipboard.writeText(t).then(ok, show); } catch (e) { show(); }
  }

  // ---------- Aufbau ----------
  // seen.voll: Dieser Stand wurde schon einmal freigeschaltet oder bewusst anders gewählt (Kopie, Szenario). Sonst beim Betreten alles öffnen, auch bei Sandboxen von früher
  function go(slot, wieEsIst) { free = false; reveal = slot == 'sandbox'; pin(false); if (api.textures) api.textures(false); if (api.speed) api.speed(1); Save.useSlot(slot); if (sand()) { if (wieEsIst) S().seen.voll = 1; else if (!S().seen.voll) return setState(alles(S())); } if (api.refresh) api.refresh(); render(); }
  function groups() {
    const all = (list, max, set) => grid(3, [0, .5, 1].map(q => btn(q ? q == 1 ? 'Alle voll' : 'Alle halb' : 'Alle auf 0', () => act(s => list.forEach((_, i) => set(s, i, Math.round(max * q)))))));
    return [
      group('alles', 'Alles freigeschaltet', () => [note('Alle Gebäude, Karten, Upgrades, Mitarbeiter und Bereiche sind offen. Tippe ein Gebäude an, um hineinzugehen, auf der Karte geht das auch.'),
        seg(E.SITES.map(l => l.name), () => D().top, i => { if (!S().sites[i].own) act(s => { s.sites[i].own = 1; }); hin(i); api.raum(); sync(); }, 2),
        sub('Neu aufsetzen'), grid(2, sure('Wieder alles freischalten', () => setState(alles(S()), 'Alles freigeschaltet'), 'dev-gold'), sure('Offen, aber nichts gekauft', () => setState(SCEN.nackt(), 'Alles offen, nichts gekauft')))]),
      group('live', 'Live-Werte', () => [liveBox()]),
      group('geld', 'Geld und Zeit', () => {
        const i = h('input', 'dev-in'); i.type = 'text'; i.inputMode = 'numeric'; i.placeholder = 'z. B. 2.500.000'; i.addEventListener('input', e => { if (e.isComposing || /[^\d.]/.test(i.value)) return; const d = i.value.replace(/\D/g, '').slice(0, 18), end = i.selectionStart == i.value.length; if (!end) return; i.value = d.replace(/\B(?=(\d{3})+$)/g, '.'); }); i.autocomplete = 'off'; i.setAttribute('aria-label', 'Geldbetrag');
        const set = () => { const n = parseMoney(i.value); if (!(n >= 0) || !isFinite(n)) { snd('error'); return say('Betrag nicht verstanden', 'bad'); } i.blur(); act(s => { s.eur = n; }, `Kontostand: ${num(n)} €`); }; i.addEventListener('keydown', e => { if (e.key == 'Enter') set(); });
        return [toggle('Alles kostenlos', 'Käufe im Spiel kosten nichts', () => free, v => { free = v; if (api.refresh) api.refresh(); }),
        toggle('Alles zeigen', 'Karte und Listen verraten auch das Spätere', () => reveal, v => { reveal = v; if (api.refresh) api.refresh(); }),
        api.textures && typeof MapArt != 'undefined' ? toggle('Leonardo-Vorschau', 'Zeigt alle neuen Texturen, auch noch nicht freigegebene', () => !!api.textures(), v => { api.textures(v); }) : null,
        sub('Geld'), row(i, btn('Setzen', set, 'dev-gold')), grid(2, btn('Preis vom nächsten Umzug', () => act((s, d) => { const k = E.SITES.findIndex((_, k) => E.siteOpen(s, k)); if (k > 0) s.eur = Math.max(s.eur, E.siteCost(s, d, k)); })), btn('Alles bezahlbar', () => act(s => { s.eur = Math.max(s.eur, top() * 10); }))), grid(4, btn('Auf 0', () => act(s => { s.eur = 0; })), ...[2, 10, 1e3].map(f => btn('×' + num(f), () => act(s => { s.eur = Math.max(s.eur, 100) * f; })))),
        sub('Genesis-Coins'), grid(4, [1, 10, 100, 1000].map(n => btn('+' + num(n), () => act(s => { s.gen += n; s.genAll += n; }, `+${num(n)} Genesis`)))),
        sub('Tempo'), seg(['Pause', '×1', '×5', '×20', '×100'], () => [0, 1, 5, 20, 100].indexOf(api.speed()), k => { api.speed([0, 1, 5, 20, 100][k]); sync(); }),
        sub('Zeit vorspulen'), seg(['Abwesend', 'Durchgespielt'], () => away ? 0 : 1, k => { away = !k; sync(); }), grid(4, [[1, '+1 h'], [8, '+8 h'], [24, '+1 Tag'], [168, '+1 Woche']].map(([n, t]) => btn(t, () => skip(n)))), note('Abwesend rechnet wie eine geschlossene App. Durchgespielt läuft Tick für Tick, mit Blöcken und Kursen.')];
      }),
      group('events', 'Ereignisse', () => [grid(2, btn('Goldener Coin', () => api.emit('gold')), btn('Fieber', () => act((s, d) => { s.fever = d.feverT; s.fevers++; s.combo = 0; }))), sub('Block'), grid(2, E.RAR.map((r, i) => btn(r.name.replace('Block gefunden', 'Normaler Block'), () => block(i)))),
      sub('Sonstiges'), grid(2, btn('Schock hoch', () => newsNow(1, 1)), btn('Schock tief', () => newsNow(-1, 1)), btn('Störung', () => act(s => { s.fault = 25; api.emit('fault'); })), btn('Bullrun', () => act(s => { s.bull = 25; })), btn('Gute Nachricht', () => newsNow(1)), btn('Schlechte Nachricht', () => newsNow(-1)), btn('Kursalarm hoch', () => alarm(1)), btn('Kursalarm tief', () => alarm(-1))), sub('Bestimmte Nachricht'), newsPick()]),
      group('kurse', 'Kurse', () => [toggle('Kurse festhalten', 'Sonst schwanken sie gleich weiter', () => !!pins, pin), grid(3, [['Tief', .4], ['Normal', 1], ['Hoch', 2.5]].map(([t, p]) => btn(t, () => { E.COINS.forEach((c, i) => c.fix || setPrice(i, p)); sync(); }))),
      sub('Pump and Dump'), grid(3, E.COINS.map((c, i) => c.tag >= E.B.pumpMin ? btn(c.name, () => act(s => { E.starte(s, i); }, `${c.name} wird jetzt gepumpt`)) : null).filter(Boolean)), sub('Kurs einstellen'), note('Gemessen am üblichen Kurs der Währung.'),
      E.COINS.map((c, i) => c.fix ? null : range(c.name, -1.2, 1.09, .01, () => Math.log(S().market[i].p), v => setPrice(i, Math.min(3, Math.exp(v))), v => x2(Math.exp(v))))]),
      group('sites', 'Standorte', () => [grid(3, btn('Nur Zimmer', () => act(s => s.sites.forEach((_, i) => setSite(s, i, i ? 0 : 1)))), btn('Alle mieten', () => act(s => s.sites.forEach((_, i) => setSite(s, i, 1)))), btn('Alle kaufen', () => act(s => s.sites.forEach((_, i) => setSite(s, i, 2))))),
      E.SITES.map((l, i) => h('div', 'dev-card', h('b', 'dev-t', `${i + 1}. ${l.name}`), seg(['Zu', 'Gemietet', 'Gekauft'], () => S().sites[i].own, k => act(s => setSite(s, i, k))), stepper('Kühlung', () => S().sites[i].cool, (s, v) => { s.sites[i].cool = v; }, () => 5)))]),
      group('cards', 'Karten', () => { const count = h('p', 'dev-note'); syncs.push(() => { const s = S(), d = D(); count.textContent = `${num(total(s))} von ${num(d.slots)} Plätzen belegt` + (total(s) > d.slots ? '. Zu viele: beim nächsten Kauf werden schwache Karten verkauft.' : ''); });
        return [sub('Menge je Tipp'), seg(['1', '3', '10', '25', '100'], () => [1, 3, 10, 25, 100].indexOf(amount), k => { amount = [1, 3, 10, 25, 100][k]; sync(); }),
        count, grid(2, btn('Allen geben', () => act(s => E.CARDS.forEach((_, i) => giveCard(s, i, amount))), 'dev-gold'), btn('Alle entfernen', () => act(s => s.cards.fill(0)))),
        E.CARDS.map((c, i) => { const v = h('b', 'dev-val'); syncs.push(() => { v.textContent = num(S().cards[i]); }); return row(h('span', 'dev-name', c.name), btn('−', () => act(s => giveCard(s, i, -amount)), 'dev-s'), v, btn('+', () => act(s => giveCard(s, i, amount)), 'dev-s')); })]; }),
      group('ups', 'Upgrades', () => [grid(2, btn('Alle kaufen', () => act(s => setUps(s, upsOf(), 1e3))), btn('Alle entfernen', () => act(s => setUps(s, upsOf(), 0)))), [['karte', 'Karten'], ['technik', 'Technik'], ['strom', 'Strom'], ['button', 'Mine-Button'], ['boerse', 'Börse'], ['offline', 'Offline'], ['deko', 'Deko']].map(([k, t]) => { const l = upsOf(k); return range(t, 0, l.length, 1, () => l.filter(u => S().ups[u.id]).length, v => { api.act(() => setUps(S(), l, v)); update(); }, v => `${v}/${l.length}`); }),
      sub('Dauerhafte Boni'), E.PERKS.map(p => stepper(p.name, () => S().perks[p.id] || 0, (s, v) => { s.perks[p.id] = v; }, () => p.max))]),
      group('power', 'Kraftwerke und Gebäude', () => [sub('Kraftwerke'), all(E.PLANTS, E.PLANT_MAX, (s, i, v) => { s.plants[i] = Math.min(v, E.plantMax(i)); }), E.PLANTS.map((p, i) => stepper(p.name, () => S().plants[i], (s, v) => { s.plants[i] = v; }, () => E.plantMax(i))),
      sub('Bauplätze'), all(Array(E.PLOTS).fill(), E.BUILD_MAX, (s, i, v) => setPlot(s, i, s.plots[i] ? s.plots[i].b : i % E.BUILDS.length, v)), Array.from({ length: E.PLOTS }, (_, i) => {
        const sel = h('select', 'dev-in', E.BUILDS.map((b, k) => { const o = h('option', '', b.name); o.value = k; return o; })); sel.value = i % E.BUILDS.length; sel.setAttribute('aria-label', 'Gebäude auf Platz ' + (i + 1)); sel.addEventListener('change', () => act(s => { if (s.plots[i]) s.plots[i].b = +sel.value; }));
        syncs.push(() => { const x = S().plots[i]; if (x) sel.value = x.b; }); return h('div', 'dev-card', row(h('b', 'dev-t', 'Platz ' + (i + 1)), sel), stepper('Stufe', () => S().plots[i] ? S().plots[i].l : 0, (s, v) => setPlot(s, i, +sel.value, v), () => E.BUILD_MAX)); })]),
      group('team', 'Mitarbeiter', () => [all(E.STAFF, E.STAFF_MAX, (s, i, v) => { s.staff[i] = v; s.train[i] = v == E.STAFF_MAX ? E.TRAIN_MAX : 0; }), E.STAFF.map((m, i) => h('div', 'dev-card', h('b', 'dev-t', m.name), stepper('Stufe', () => S().staff[i], (s, v) => { s.staff[i] = v; }, () => E.STAFF_MAX), stepper('Schulung', () => S().train[i], (s, v) => { s.train[i] = v; }, () => E.TRAIN_MAX)))]),
      ...(window.MODUI || []).filter(m => m.dev && m.dev.length).map(m => group('mod-' + m.id, m.title || m.id, () => [grid(2, m.dev.map(x => btn(x.label, () => { if (!sand()) return; try { x.run(api); } catch (e) { console.error(e); say('Das hat nicht geklappt', 'bad'); } refresh(); })))])),
      group('scen', 'Szenarien und Neustart', () => [grid(3, sure('Anfang', () => setState(E.fresh(), 'Szenario Anfang')), sure('Büroetage', () => setState(SCEN.mid(), 'Szenario Büroetage')), sure('Endgame', () => setState(SCEN.end(), 'Szenario Endgame'))), sub('Typischer Stand in einem Gebäude'), grid(2, E.SITES.slice(1).map((x, i) => sure(x.name, () => setState(SCEN.at(i + 1), x.name)))), note('So steht man kurz nach dem Einzug im echten Spiel da, mit passenden Karten, Mitarbeitern und Neustarts. Späteres ist dann noch gesperrt.'), note('Ersetzt den Stand der Sandbox. Dein echter Spielstand bleibt unberührt.'),
      grid(2, sure('Neustart auslösen', fork), sure('Sandbox zurücksetzen', () => { Save.reset(); pin(false); free = false; reveal = true; api.speed(1); setState(SCEN.voll(), 'Sandbox zurückgesetzt, alles freigeschaltet'); }, 'dev-red')), btn('Zustand als JSON kopieren', copy)]),
    ];
  }
  function render() {
    if (!root) return; syncs = []; live = []; armed = null; lastSlot = window.Save ? Save.slot : ''; const y = root.scrollTop; root.replaceChildren();
    const box = h('div', 'dev-root'); root.append(box);
    const take = () => { if (!Save.copyToSandbox()) return say('Noch kein echter Spielstand da', 'bad'); if (!sand()) return go('sandbox', true), say('Echter Stand kopiert', 'good'); S().seen.voll = 1; if (api.refresh) api.refresh(); render(); say('Echter Stand kopiert', 'good'); };
    if (!sand()) return void box.append(h('div', 'dev-intro', h('h3', '', 'Sandbox'), h('p', '', 'Hier ist alles sofort freigeschaltet: jedes Gebäude, jede Karte, jeder Bereich, dazu Geld, Zeit und Ereignisse zum Ausprobieren. Die Sandbox hat einen eigenen Spielstand, dein echter bleibt unberührt.'), btn('Sandbox starten', () => go('sandbox'), 'dev-gold'), btn('Mit Kopie meines Stands starten', take)));
    box.append(h('div', 'dev-top', row(h('b', 'dev-tag', 'SANDBOX'), h('span', 'dev-name', 'Eigener Teststand'), btn('Zurück zum Spiel', () => { go('main'); say('Dein echter Spielstand läuft wieder', 'good'); }, 'dev-gold'))), sure('Echten Stand in die Sandbox kopieren', take), ...groups());
    sync(); root.scrollTop = y;
  }

  const CSS = `.dev-root{color:var(--ink,#fff6ea);font:400 15px/1.35 Rubik,system-ui,sans-serif;display:flex;flex-direction:column;gap:10px;min-width:0;-webkit-tap-highlight-color:transparent}
.dev-root *{box-sizing:border-box}.dev-root h3,.dev-sub,.dev-g summary,.dev-tag{font-family:"Lilita One",Rubik,system-ui,sans-serif;font-weight:400}.dev-root h3{font-size:24px;margin:0}
.dev-top{position:sticky;top:0;z-index:3;padding:8px 10px;border-radius:14px;background:var(--panel2,#3a2a40);box-shadow:0 0 0 2px var(--cool,#6fd3ff),0 6px 14px rgba(0,0,0,.35)}
.dev-tag{color:#12303d;background:var(--cool,#6fd3ff);padding:4px 9px;border-radius:9px;font-size:15px;letter-spacing:.04em}
.dev-intro{display:flex;flex-direction:column;gap:12px;padding:18px;border-radius:18px;background:var(--panel,#2b1f30)}.dev-intro p,.dev-note{margin:0;color:var(--mute,#c3b1c4)}.dev-note{font-size:13px}
.dev-b{appearance:none;border:0;margin:0 0 4px;min-width:0;min-height:44px;padding:6px 8px;border-radius:14px;background:#553f5d;color:inherit;font:600 14px/1.15 Rubik,system-ui,sans-serif;box-shadow:0 4px 0 #20141f;cursor:pointer;touch-action:manipulation;user-select:none;-webkit-user-select:none;overflow-wrap:anywhere}
.dev-b:active{transform:translateY(4px);box-shadow:0 0 0 #20141f}.dev-b:disabled{opacity:.38;cursor:default}.dev-b:focus-visible,.dev-in:focus-visible,.dev-g summary:focus-visible{outline:3px solid var(--cool,#6fd3ff);outline-offset:2px}
.dev-gold{background:var(--gold,#ffd23f);color:#3a2400;box-shadow:0 4px 0 #a87a00}.dev-red{background:#a83a3a;box-shadow:0 4px 0 #581a1f}.dev-b.dev-on:not(.dev-tg){background:var(--cool,#6fd3ff);color:#12303d;box-shadow:0 4px 0 #2b7893}
.dev-g{border-radius:16px;background:var(--panel,#2b1f30)}.dev-g summary{list-style:none;display:flex;align-items:center;justify-content:space-between;min-height:50px;padding:0 14px;font-size:18px;cursor:pointer;border-radius:16px;touch-action:manipulation}.dev-g summary::-webkit-details-marker{display:none}
.dev-g summary::after{content:"";width:9px;height:9px;border:solid var(--mute,#c3b1c4);border-width:0 3px 3px 0;transform:rotate(45deg);margin:0 4px 5px 0}.dev-g[open] summary::after{transform:rotate(225deg);margin-bottom:-5px}
.dev-body{display:flex;flex-direction:column;gap:9px;padding:2px 12px 14px}.dev-sub{margin:6px 0 0;font-size:15px;color:var(--gold,#ffd23f)}
.dev-row{display:flex;align-items:center;gap:8px;min-width:0}.dev-name{flex:1;min-width:0;overflow-wrap:anywhere}.dev-name small{display:block;font-size:13px;color:var(--mute,#c3b1c4)}.dev-grid{display:grid;gap:8px}
.dev-s{width:48px;flex:none;font-size:22px;padding:0}.dev-val{min-width:46px;text-align:center;font-variant-numeric:tabular-nums}.dev-wide{text-align:right}
.dev-card{display:flex;flex-direction:column;gap:8px;padding:10px;border-radius:14px;background:var(--panel2,#3a2a40)}.dev-t{flex:none;font-weight:600}
.dev-in{flex:1;min-width:0;width:100%;height:46px;border:2px solid #6a5272;border-radius:12px;background:var(--bg,#1d1420);color:inherit;font:500 16px Rubik,system-ui,sans-serif;padding:0 10px}.dev-ta{width:100%;height:110px;font-size:16px;border-radius:12px;background:var(--bg,#1d1420);color:inherit}
.dev-range{display:block;width:100%;height:44px;margin:0;accent-color:var(--gold,#ffd23f);touch-action:pan-y}.dev-rg{margin-bottom:-6px}
.dev-tg{display:flex;align-items:center;justify-content:space-between;gap:10px;text-align:left;padding:8px 12px;font-size:15px}.dev-tg small{display:block;font-weight:400;font-size:13px;color:var(--mute,#c3b1c4)}.dev-sw{flex:none;width:50px;height:30px;border-radius:15px;background:#20141f;position:relative;transition:background .15s}.dev-sw::after{content:"";position:absolute;left:3px;top:3px;width:24px;height:24px;border-radius:50%;background:#fff6ea;transition:transform .15s}.dev-on .dev-sw{background:#3fa34d}.dev-on .dev-sw::after{transform:translateX(20px)}
.dev-live{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2px 16px}.dev-live div{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px;padding:4px 0;border-bottom:1px solid rgba(255,255,255,.08);font-size:13px}.dev-live span{color:var(--mute,#c3b1c4)}.dev-live b{margin-left:auto;text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}.dev-bad{color:var(--bad,#ff7a7a)}
@media (prefers-reduced-motion:reduce){.dev-root *{transition:none!important}}`;

  return {
    get sand() { return !!(api && sand()); }, hin: i => !!api && hin(i), alles, nackt, get free() { return free && !!sand(); }, get reveal() { return reveal && !!sand(); }, scenario: k => SCEN[k] && SCEN[k](),
    mount(el, a) { api = a; root = el; if (!document.getElementById('dev-css')) { const st = h('style', '', CSS); st.id = 'dev-css'; document.head.append(st); } render(); },
    update,
  };
})();
