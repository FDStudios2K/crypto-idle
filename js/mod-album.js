/* Sammelalbum: Einträge schalten sich durch Spielen frei, werden vom Spieler eingeklebt und bleiben über Neustarts.
   Zustand s.x.album = { st: { eintrag: 1 frei | 2 eingeklebt }, star: [15 eingeklebte Sterne], best: [15 erreichte Sterne], done: { seite: 1 }, ms: { ziel: 1 } }
   E.ALBUM = { pages(), page(id), item(id), count(s, id), glue(s, d, id), give(s, id), news(s), CURIOS } */
(() => {
  // ---------- Zahlen ----------
  const Z = {
    bonus: { cards: ['all', 1.06, 'Alles ×1,06'], coins: ['sell', 1.05, 'Schürferlös ×1,05'], places: ['all', 1.05, 'Alles ×1,05'], team: ['team', 1.08, 'Team wirkt ×1,08'], events: ['gold', 1.1, 'Goldene Coins ×1,1'], curios: ['luck', 1.1, 'Blockglück ×1,1'], ach: ['tap', 1.1, 'Klickwert ×1,1'] },
    third: 180,            // 1. Zwischenziel: Sekunden Ertrag (mindestens thirdMin €)
    thirdMin: 100, points: 5, // und Forschungspunkte, falls es sie gibt
    twoThirds: 1, full: 2, // Genesis-Coins (nur zum Ausgeben, zählen nicht für den Dauerbonus)
    steps: [60, 150, 300, 600, 1200], // so viele Karten einer Sorte gekauft: je ein Stern
    starStep: 15,          // alle 15 eingeklebten Sterne 1 Genesis-Coin
  };
  // Kuriositäten: loot 1 = nur aus Paketen, sonst Geheimnis mit Bedingung
  const CURIOS = [
    ['stick', 'Vergessener USB-Stick', 'Passwort: siehe Zettel. Zettel: siehe Umzug.', 1], ['fan', 'Goldener Lüfter', 'Macht exakt gleich viel Wind.', 1], ['floppy', 'Diskette', 'Darauf passt ein halber Kontoauszug.', 1], ['duck', 'Quietscheente', 'Erklär ihr den Fehler. Sie urteilt nicht.', 1],
    ['mug', 'Tasse vom ersten Pool', 'Nur Handwäsche. Seit 2011 ungewaschen.', 1], ['key', 'Schlüssel ohne Schloss', 'Passt nirgends, bleibt am Bund.', 1], ['cactus', 'Bürokaktus', 'Überlebt alles, sogar den Praktikanten.', 1], ['hdd', 'Festplatte aus der Deponie', 'Da war mal was drauf. Vielleicht.', 1],
    ['rocket', 'Mondrakete', 'Hinflug gebucht, Rückflug optional.', 1], ['note', 'Klebezettel', 'Es steht 1234 drauf. Bitte löschen.', 1], ['banana', 'Banane mit Klebeband', 'Kunst. Mindestens 100.000 € wert.', 1], ['disc', 'Treiber-CD', 'Version 1.0, beiliegend seit 1998.', 1],
    ['crown', 'Pappkrone', 'Für den Mitarbeiter des Blocks.', 1], ['glasses', 'Laserbrille', 'Seitdem glaubt dir jeder Kursziele.', 1], ['modem', 'Pfeifendes Modem', 'Singt den Song deiner Jugend.', 1], ['egg', 'Drachenei', 'Laut Verkäufer kurz vor dem Schlüpfen.', 1],
    ['gnome', 'Wächterzwerg', 'Bewacht den Router. Schläft nie.', 1], ['brick', 'Ziegelstein im Kartenkarton', 'Schürft nichts, stürzt aber nie ab.', 1],
    ['pizza', 'Erste Pizza für 10.000 Coins', 'Mit extra Käse und ewiger Reue.', 'Halte einmal richtig viele Dogecoins.', s => s.wallet[0] >= 1e4], ['moon', 'Drei Uhr nachts', 'Nur noch ein Block. Versprochen.', 'Manche Dinge sieht man nur nachts.', (s, h) => h == 3], ['toast', 'Verbrannter Toast', 'Direkt auf der Grafikkarte geröstet.', 'Wird es heiß genug, riecht es nach Frühstück.', s => s.minEff < .6],
    ['hair', 'Katzenhaar', 'Findet sich in jedem Netzteil.', 'Jemand Pelziges mag es, gestreichelt zu werden.', s => s.cat >= 25], ['storm', 'Der perfekte Sturm', 'Bullrun, Fieber und voller Knopf zugleich.', 'Alles auf einmal, und zwar jetzt.', s => s.bull > 0 && s.fever > 0 && s.turbo > .95], ['leet', 'Hackerkapuze', 'Tippt schneller, als der Film erlaubt.', 'Klick dich zur Elite. 1337 mal zehn.', s => s.taps >= 13370],
  ].map(([id, name, text, how, ok]) => ({ id: 'k' + id, key: id, name, text, loot: how === 1, hint: how === 1 ? 'Steckt in einem Paket.' : how, ok: ok || (() => false) }));

  // Ereignisse (mod-events.js, optional): Liste und gesehene Einträge in beliebiger Form lesen
  const evList = () => { const v = E.EVENTS; if (!v) return []; const a = Array.isArray(v) ? v : Object.entries(v).map(([id, x]) => ({ id, ...x })); return a.filter(x => x && (x.name || x.title)); };
  const evSeen = (s, id, i) => { const v = s.x && s.x.events && s.x.events.seen; if (!v) return false; if (Array.isArray(v)) return v.includes(id) || v[i] === true || v[i] === 1 && !v.some(x => typeof x == 'string'); return !!v[id]; };

  let cache = null, evN = -1;
  function pages() {
    const ev = evList(); if (cache && evN == ev.length) return cache; evN = ev.length;
    const P = [
      { id: 'cards', name: 'Grafikkarten', items: E.CARDS.map((c, i) => ({ id: 'c' + i, i, art: 'card', name: c.full, text: c.text, hint: c.forks && 'Streng geheim. Kommt nach einigen Neustarts.' || `Ab ${E.SITES[c.loc].name}`, ok: s => s.bought[i] > 0 || s.cards[i] > 0 })) },
      { id: 'coins', name: 'Währungen', items: E.COINS.flatMap((c, i) => [{ id: 'm' + i, i, art: 'coin', name: `${c.name} geschürft`, text: 'Frisch aus deinem Rechner.', hint: `Schürfe ${c.name}`, ok: () => false }, !c.fix && { id: 'w' + i, i, art: 'coinwin', name: `${c.name} mit Gewinn`, text: 'Billig rein, teuer raus.', hint: `Verkaufe ${c.name} mit Gewinn`, ok: () => false }].filter(Boolean)) },
      { id: 'places', name: 'Standorte und Kraftwerke', items: [...E.SITES.map((l, i) => ({ id: 'l' + i, i, art: 'loc', name: l.name, text: l.text, hint: 'Zieh um', ok: s => s.maxLoc >= i })), ...E.PLANTS.map((p, i) => ({ id: 'p' + i, i, art: 'plant', name: p.name, text: p.text, hint: 'Bau dieses Kraftwerk', ok: s => s.plants[i] > 0 }))] },
      { id: 'team', name: 'Team', items: [...E.STAFF.map((m, i) => ({ id: 't' + i, i, art: 'staff', name: m.name, text: m.text, hint: `Stell jemanden ein: ${m.name}`, ok: s => s.staff[i] > 0 })), ...E.STAFF.map((m, i) => ({ id: 'u' + i, i, art: 'pro', name: `${m.name} mit Diplom`, text: 'Hat auf der Schulung sogar mitgeschrieben.', hint: `Schule: ${m.name}`, ok: s => s.train[i] > 0 }))] },
      { id: 'events', name: 'Ereignisse', items: ev.map((e, i) => ({ id: 'e' + (e.id ?? i), i, art: 'event', ev: e, name: e.name || e.title, text: e.text || e.desc || 'Du warst dabei.', hint: 'Passiert irgendwann in der Welt', ok: s => evSeen(s, e.id ?? i, i) })) },
      { id: 'curios', name: 'Kuriositäten', items: CURIOS.map((c, i) => ({ ...c, i, art: 'curio' })) },
      { id: 'ach', name: 'Erfolge', items: E.ACH.map((a, i) => ({ id: 'a' + a.id, i, art: 'ach', name: a.name, text: a.text, hint: a.text, ok: s => !!s.ach[a.id] })) },
    ].filter(p => p.items.length);
    for (const p of P) { p.bonus = Z.bonus[p.id]; for (const it of p.items) it.page = p.id; }
    return cache = P;
  }
  const page = id => pages().find(p => p.id == id), item = id => { for (const p of pages()) for (const it of p.items) if (it.id == id) return it; };
  const count = (s, id) => { const p = page(id), st = s.x.album.st; let n = 0, neu = 0; for (const it of p.items) { if (st[it.id] == 2) n++; else if (st[it.id]) neu++; } if (id == 'cards') neu += E.CARDS.filter((_, i) => st['c' + i] == 2 && s.x.album.best[i] > s.x.album.star[i]).length; return { n, neu, all: p.items.length }; };
  const news = s => pages().reduce((a, p) => a + count(s, p.id).neu, 0);
  const stars = s => s.x.album.star.reduce((a, b) => a + b, 0);

  function research(s, n) { // Forschungspunkte gutschreiben, falls das Modul da ist
    if (E.RESEARCH && typeof E.RESEARCH.give == 'function') { E.RESEARCH.give(s, n); return true; }
    const r = s.x.research; if (!r) return false; for (const k of ['pts', 'points', 'p', 'rp', 'fp']) if (typeof r[k] == 'number') { r[k] += n; return true; } return false;
  }
  // Klebt einen Eintrag (oder neue Sterne einer Karte) ein. Rückgabe: { rewards: [Text], page: Seite falls gerade voll, eur, gen, pts: dieselben Belohnungen als Zahlen } oder null
  function glue(s, d, id) {
    const a = s.x.album, it = item(id); if (!it || !a.st[id]) return null; const star = it.art == 'card' ? a.best[it.i] : 0, r = { rewards: [], page: null, eur: 0, gen: 0, pts: 0 }, s0 = stars(s);
    if (a.st[id] == 2 && !(star > (a.star[it.i] || 0) && it.art == 'card')) return null; a.st[id] = 2; if (it.art == 'card') { a.star[it.i] = star; const g = Math.floor(stars(s) / Z.starStep) - (a.ms.star || 0); if (g > 0) { a.ms.star = (a.ms.star || 0) + g; s.gen += r.gen = g; r.rewards.push(`${stars(s)} Sterne: +${g} Genesis`); } r.stars = stars(s) - s0; }
    const p = page(it.page), { n, all } = count(s, p.id), hit = (k, need) => n >= need && !a.ms[p.id + k] && (a.ms[p.id + k] = 1);
    if (hit(1, Math.ceil(all / 3))) { const v = Math.max(Z.thirdMin, d.gross * Z.third); E.cash(s, r.eur = v); r.rewards.push(`+${E.fmt(v)} €` + (research(s, Z.points) && (r.pts = Z.points) ? ` und ${Z.points} Forschungspunkte` : '')); }
    if (hit(2, Math.ceil(all * 2 / 3))) { s.gen += Z.twoThirds; r.gen += Z.twoThirds; r.rewards.push(`+${Z.twoThirds} Genesis`); }
    if (n >= all && !a.done[p.id]) { a.done[p.id] = 1; if (hit(3, all)) { s.gen += Z.full; r.gen += Z.full; r.rewards.push(`+${Z.full} Genesis`); } r.page = p; }
    return r;
  }
  const give = (s, id) => { const a = s.x.album; if (a.st[id]) return false; a.st[id] = 1; return true; };

  // Freischaltungen prüfen. Rückgabe: neue Einträge
  function check(s) {
    const a = s.x.album, out = [], h = new Date().getHours();
    for (const p of pages()) for (const it of p.items) if (!a.st[it.id] && it.ok(s, h)) { a.st[it.id] = 1; out.push(it); }
    s.bought.forEach((n, i) => { const k = Z.steps.filter(x => n >= x).length; if (k > a.best[i]) { a.best[i] = k; if (a.st['c' + i]) out.push({ ...item('c' + i), stars: k }); } });
    return out;
  }

  const zero = () => E.CARDS.map(() => 0), fresh = () => ({ st: {}, star: zero(), best: zero(), done: {}, ms: {} });
  let ref = null, paid = [], wins = 0, acc = 0, queue = [];
  E.use({
    voll(s) { const a = s.x.album; for (const p of pages()) { a.done[p.id] = 1; for (const k of [1, 2, 3]) a.ms[p.id + k] = 1; for (const it of p.items) a.st[it.id] = 2; } a.best = E.CARDS.map(() => Z.steps.length); a.star = [...a.best]; a.ms.star = Math.floor(stars(s) / Z.starStep); }, // Sandbox: alles eingeklebt
    id: 'album', fresh,
    load(o) { const f = fresh(), num = (v, m) => Math.min(m, Math.max(0, Math.floor(+v || 0))); for (const k in o.st || {}) if (o.st[k] == 1 || o.st[k] == 2) f.st[k] = o.st[k]; for (const k of ['star', 'best']) f[k] = f[k].map((_, i) => num(o[k] && o[k][i], Z.steps.length)); for (const k in o.done || {}) if (o.done[k]) f.done[k] = 1; for (const k in o.ms || {}) f.ms[k] = num(o.ms[k], 99); return f; },
    pre(s, d) { const a = s.x.album; if (!a) return; for (const k in Z.bonus) if (a.done[k]) d[Z.bonus[k][0]] *= Z.bonus[k][1]; },
    tick(s, d, dt, emit) {
      const a = s.x.album; if (ref !== s) { ref = s; paid = [...s.paid]; wins = s.wins; acc = 1; }
      if (s.wins > wins) for (let i = 0; i < paid.length; i++) if (s.paid[i] < paid[i] && !a.st['w' + i] && item('w' + i)) { a.st['w' + i] = 1; queue.push(item('w' + i)); }
      wins = s.wins; for (let i = 0; i < paid.length; i++) paid[i] = s.paid[i];
      if (d.used && !a.st['m' + s.coin]) { a.st['m' + s.coin] = 1; queue.push(item('m' + s.coin)); }
      if ((acc += dt) < 1) return; acc = 0; const n = [...queue, ...check(s)]; queue = [];
      if (n.length) emit('album:new', { n: n.length, id: n[0].id, name: n[0].name, page: n[0].page, stars: n[0].stars || 0 });
    },
    fork: old => old,
  });
  E.ALBUM = { Z, CURIOS, pages, page, item, count, news, stars, glue, give, check, research };
})();
