/* Tagesaufträge: jeden Tag drei kleine Ziele mit einem Paket als Belohnung, dazu ein Tagesbonus, der mit der Serie wächst.
   Ein Tag geht von Mitternacht bis Mitternacht in der Zeitzone des Geräts.
   Zustand s.x.daily = { day: Tag der Aufträge (0 = noch keine), l: [{ id, n: Ziel, p: Fortschritt, c: letzter Zählerstand, got: 1 abgeholt }], old: Kennungen von gestern,
     streak: Tage in Folge, best: längste Serie, fin: letzter Tag, an dem alles geschafft war, bon: 1 Tagesbonus abgeholt, sw: 1 heute schon getauscht, won: geschaffte Aufträge insgesamt, neu: 1 offene Aufträge neu würfeln }
   E.DAILY = { Z, LIST, BY, isOpen, today, left, streak, bonus, done, claim, claimAll, swap, roll } */
(() => {
  // ---------- Zahlen ----------
  const Z = {
    prize: [0, 1, 1],                 // Paket je Auftrag (leicht, mittel, schwer), Nummern wie in mod-loot.js
    week: [1, 1, 2, 1, 2, 2, 3],      // Tagesbonus am 1. bis 7. Tag einer Serie, danach von vorn
  };
  // ---------- Aufträge ----------
  // lv: 0 leicht, 1 mittel, 2 schwer. f: Verwandtschaft, davon kommt höchstens einer am Tag. c: Zähler im Spielstand, der nur wachsen muss (fällt er beim Neustart, zählt das nicht)
  // n: Ziel für diesen Stand, 0 = geht gerade nicht. go: Bereich, in dem man das erledigt
  const sum = a => a.reduce((x, y) => x + y, 0), purse = (s, d, sec) => s.eur + d.norm * sec, from = (rnd, ...a) => a[Math.floor(rnd() * a.length)]; // purse: so viel Geld hat man nach sec Sekunden
  const cards = (s, d) => { let m = 0; E.CARDS.forEach((_, i) => { if (!E.cardOpen(s, i)) return; let n = Math.min(60, E.room(s, d, i)); while (n >= 5 && E.netCost(s, d, i, n) > purse(s, d, 600) * .5) n -= 5; m = Math.max(m, n); }); return Math.floor(m / 5) * 5; };
  const blocks = (d, min) => Math.max(10, Math.round(min * 60 / E.B.block * d.block / 5) * 5);
  const LIST = [
    { id: 'tap', lv: 0, f: 'tap', name: n => `${E.fmt(n)}-mal selbst minen`, tip: 'Der goldene Knopf unten, auch gedrückt halten.', c: s => s.taps, n: (s, d, r) => from(r, 200, 300, 400) },
    { id: 'fever', lv: 0, f: 'tap', name: n => `${n}-mal Fieber auslösen`, tip: 'Schnell klicken, bis der blaue Ring voll ist.', c: s => s.fevers, n: (s, d, r) => from(r, 2, 3) },
    { id: 'loot', lv: 0, f: 'loot', name: n => `${n} Pakete auspacken`, tip: 'Der Paketbote bringt sie kostenlos.', c: s => s.x.loot.opened, n: () => 2, go: ['karten', 'loot'] },
    { id: 'gold2', lv: 0, f: 'gold', name: n => `${n} goldene Coins fangen`, tip: 'Sie fliegen alle paar Minuten vorbei.', c: s => s.golds, n: () => 2 },
    { id: 'fix', lv: 0, f: 'fix', name: n => `${n} Störungen beheben`, tip: 'Selbst oder durch dein Team.', c: s => s.fixes, n: (s, d) => d.used > 2 ? 3 : 0 },
    { id: 'block', lv: 1, f: 'block', name: n => `${n} Blöcke finden`, tip: 'Mit vollem Mine-Knopf geht es schneller.', c: s => s.blocks, n: (s, d) => d.used ? blocks(d, 7) : 0 },
    { id: 'gold5', lv: 1, f: 'gold', name: n => `${n} goldene Coins fangen`, tip: 'Sie fliegen alle paar Minuten vorbei.', c: s => s.golds, n: () => 5 },
    { id: 'cards', lv: 1, f: 'cards', name: n => `${n} Grafikkarten kaufen`, tip: 'Welche, ist egal.', c: s => s.buys, n: cards, go: ['karten', 'shop'] },
    { id: 'ups', lv: 1, f: 'ups', name: () => 'Ein Upgrade kaufen', tip: 'Welches, ist egal.', c: s => s.upsN, n: (s, d) => E.UPS.some(u => E.open(s, u) && E.upCost(s, u) <= purse(s, d, 1200)) ? 1 : 0, go: ['ups', 'ups'] },
    { id: 'money', lv: 1, f: 'money', eur: 1, name: n => `${E.fmt(n)} € verdienen`, tip: 'Alle Einnahmen zählen, auch von der Börse.', c: s => s.life, n: (s, d) => d.norm > 0 ? +Math.max(100, d.norm * 1500).toPrecision(2) : 0 },
    { id: 'win', lv: 2, f: 'win', name: n => n > 1 ? `${n} Trades mit Gewinn abschließen` : 'Einen Trade mit Gewinn abschließen', tip: 'Spot oder Futures, die Höhe ist egal.', c: s => s.wins, n: (s, d, r) => E.COINS.some((c, i) => !c.fix && E.tradable(s, i)) ? from(r, 1, 2) : 0, go: ['boerse', 'handel'] },
    { id: 'deal', lv: 2, f: 'deal', name: () => 'Ein Geschäft mit einem Kontakt machen', tip: 'Ob es klappt, ist egal.', c: s => s.x.contacts.st.n, n: s => window.Contacts && s.x.contacts && !s.x.contacts.debt && Contacts.LIST.some(p => Contacts.isOpen(s, p.id)) ? 1 : 0, go: ['team', 'contacts'] },
    { id: 'ki', lv: 2, f: 'ki', name: () => 'Einen KI-Auftrag liefern', tip: 'Auch der KI-Makler zählt.', c: s => s.x.ki.st.n, n: s => window.KI && s.x.ki && KI.isOpen(s) ? 1 : 0, go: ['karten', 'ki'] },
    { id: 'rival', lv: 1, f: 'rival', name: () => 'Die Konkurrenz einmal sabotieren', tip: 'Ob es klappt, ist egal.', c: s => s.x.rivale.st.sab + s.x.rivale.st.fail, n: (s, d) => window.Rivale && Rivale.da(s) && Rivale.sabCost(s, d, Rivale.SAB[0]) <= purse(s, d, 600) ? 1 : 0, go: ['team', 'rivale'] },
    { id: 'staff', lv: 2, f: 'staff', name: () => 'Jemanden einstellen oder befördern', tip: 'Jede neue Stufe im Team zählt.', c: s => sum(s.staff), n: (s, d) => E.STAFF.some((_, i) => E.staffOpen(s, i) && s.staff[i] < E.STAFF_MAX && E.staffCost(s, i) <= purse(s, d, 1800)) ? 1 : 0, go: ['team', 'team'] },
    { id: 'plant', lv: 2, f: 'plant', name: () => 'Ein Kraftwerk bauen oder ausbauen', tip: 'Jede neue Stufe zählt.', c: s => sum(s.plants), n: (s, d) => E.PLANTS.some((_, i) => E.plantOpen(s, i) && s.plants[i] < E.plantMax(i) && E.plantCost(s, i) <= purse(s, d, 1800)) ? 1 : 0, go: ['bau', 'plant'] },
    { id: 'block2', lv: 2, f: 'block', name: n => `${n} Blöcke finden`, tip: 'Mit vollem Mine-Knopf geht es schneller.', c: s => s.blocks, n: (s, d) => d.used ? blocks(d, 15) : 0 },
  ], BY = Object.fromEntries(LIST.map(a => [a.id, a]));

  // ---------- Tag ----------
  const X = s => s.x.daily, L = () => E.LOOT, isOpen = s => s.maxLoc >= 1 || s.forks > 0;
  const today = (t = E.jetzt()) => { const a = new Date(t); return Math.round(Date.UTC(a.getFullYear(), a.getMonth(), a.getDate()) / 864e5); }; // fortlaufende Nummer des Kalendertags
  const left = (t = E.jetzt()) => { const a = new Date(t); return Math.max(0, (new Date(a.getFullYear(), a.getMonth(), a.getDate() + 1) - a) / 1000); }; // Sekunden bis Mitternacht
  const full = q => q.p >= q.n, done = s => X(s).l.length > 0 && X(s).l.every(full);
  const streak = s => { const x = X(s); return x.fin >= x.day - 1 ? x.streak : 0; };           // gestern geschafft: die Serie lebt noch
  const bonus = s => Z.week[(Math.max(1, streak(s) + (X(s).fin == X(s).day ? 0 : 1)) - 1) % 7]; // Paket, das es heute für alle drei gibt
  const count = (s, id) => { try { const v = +BY[id].c(s); return isFinite(v) ? v : 0; } catch (e) { return 0; } };
  function make(s, d, lv, not, rnd) { // würfelt einen passenden Auftrag. not: Aufträge, die an diesem Tag schon da sind oder waren
    const x = X(s), fam = not.map(id => BY[id].f), aim = a => { try { return Math.floor(+a.n(s, d, rnd)) || 0; } catch (e) { return 0; } };
    const pool = LIST.filter(a => !fam.includes(a.f)).map(a => ({ a, n: aim(a) })).filter(q => q.n > 0), near = [lv, 1, 0, 2].map(v => pool.filter(q => q.a.lv == v)).find(l => l.length); if (!near) return null;
    const neu = near.filter(q => !x.old.includes(q.a.id)), q = from(rnd, ...(neu.length ? neu : near)); return { id: q.a.id, n: q.n, p: 0, c: count(s, q.a.id), got: 0 };
  }
  // Paket ins Lager legen. Ist es voll, gibt es den Wert in Geld
  function give(s, d, t) { const v = L().base(d, t); if (L().room(s) < 1) return { t, e: E.cash(s, v * L().Z.ev) }; s.x.loot.box.push({ t, v }); return { t }; }
  const prize = (s, i) => Z.prize[BY[X(s).l[i].id].lv];
  // i = 0 bis 2: Auftrag, 'bonus': Tagesbonus. Rückgabe { t, e? } oder null
  function claim(s, d, i) {
    const x = X(s); if (i == 'bonus') { if (!done(s) || x.bon) return null; x.bon = 1; return give(s, d, bonus(s)); }
    const q = x.l[i]; if (!q || q.got || !full(q)) return null; q.got = 1; return give(s, d, prize(s, i));
  }
  const claimAll = (s, d) => [...X(s).l.keys(), 'bonus'].map(i => claim(s, d, i)).filter(Boolean);
  function roll(s, d, day, rnd = Math.random) { // neuer Tag: Geschafftes, das noch nicht abgeholt ist, geht nicht verloren
    const x = X(s), got = claimAll(s, d); x.old = x.l.map(q => q.id); x.day = day; x.bon = x.sw = x.neu = 0; x.l = [];
    for (const lv of [0, 1, 2]) { const q = make(s, d, lv, x.l.map(q => q.id), rnd); if (q) x.l.push(q); } return got;
  }
  function swap(s, d, i, rnd = Math.random) { // einmal am Tag einen offenen Auftrag gegen einen anderen tauschen
    const x = X(s), q = x.l[i]; if (!q || x.sw || full(q)) return false; const n = make(s, d, BY[q.id].lv, x.l.map(q => q.id), rnd); if (!n) return false; x.l[i] = n; x.sw = 1; return true;
  }
  function sync(s, emit) { // Fortschritt aus den Zählern im Spielstand nachtragen
    const x = X(s); x.l.forEach((q, i) => { const c = count(s, q.id), was = full(q); if (c > q.c) q.p = Math.min(q.n, q.p + c - q.c); q.c = c; if (!was && full(q)) { x.won++; emit('daily:ready', { i, id: q.id }); } });
    if (done(s) && x.fin != x.day) { x.streak = streak(s) + 1; x.fin = x.day; x.best = Math.max(x.best, x.streak); emit('daily:all', { streak: x.streak, t: bonus(s) }); }
  }

  const fresh = () => ({ day: 0, l: [], old: [], streak: 0, best: 0, fin: 0, bon: 0, sw: 0, won: 0, neu: 0 });
  let wait = 0;
  E.use({
    id: 'daily', fresh,
    load(o) {
      const f = fresh(), num = (v, m = 1e9) => { v = Math.floor(+v); return isFinite(v) ? Math.min(m, Math.max(0, v)) : 0; }; if (!o || typeof o != 'object') return f;
      for (const [k, m] of [['day', 1e6], ['streak', 1e5], ['best', 1e5], ['fin', 1e6], ['bon', 1], ['sw', 1], ['won'], ['neu', 1]]) f[k] = num(o[k], m); if (Array.isArray(o.old)) f.old = o.old.filter(id => BY[id]).slice(0, 3);
      const l = Array.isArray(o.l) ? o.l.slice(0, 3) : []; f.l = l.filter(q => q && BY[q.id] && q.n > 0 && isFinite(q.n)).map(q => ({ id: q.id, n: +q.n, p: Math.min(+q.n, Math.max(0, +q.p || 0)), c: Math.max(0, +q.c || 0), got: q.got ? 1 : 0 })); if (f.l.length < l.length) f.day = Math.max(0, f.day - 1); /* Auftrag gibt es nicht mehr: neue würfeln */ return f;
    },
    tick(s, d, dt, emit, rnd) {
      if ((wait -= dt) > 0) return; wait = .5; if (!isOpen(s) || !E.LOOT) return; const x = X(s), t = today(); sync(s, emit);
      if (t > x.day || t < x.day - 1) { const erst = !x.day, got = roll(s, d, t, rnd); emit('daily:new', { erst, got }); } // eine etwas zurückgestellte Uhr (Reise nach Westen) gibt keine neuen Aufträge
      if (x.neu) { x.neu = 0; x.l.forEach((q, i) => { if (!full(q)) x.l[i] = make(s, d, BY[q.id].lv, x.l.map(q => q.id), rnd) || q; }); }
    },
    fork: a => ({ ...a, l: a.l.map(q => ({ ...q })), neu: 1 }), // nach dem Neustart passen offene Aufträge nicht mehr zum kleinen Imperium: sie werden neu gewürfelt, Geschafftes und Serie bleiben
  });
  E.DAILY = { Z, LIST, BY, isOpen, today, left, full, done, streak, bonus, prize, claim, claimAll, swap, roll, sync, state: X };
})();
