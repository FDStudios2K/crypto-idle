/* Nachrichten: viele Meldungen für die Börse, manche wirken eine Weile auf Schürfen, Strom, Kartenpreise oder Gebühren (kein DOM).
   Die Meldungen landen in E.NEWS und E.SHOCK, ausgewählt werden sie in makeNews (engine.js). Anzeige: ui-events.js (Reiter "Ereignisse") und exchange.js.
   Meldung: [Richtung 1|-1, Text mit {c}, { id, all: ganzer Markt, k: Stärke der Kursbewegung, v: Unruhe, fx: Faktoren, t: Dauer in Sekunden, min: Standort, c: Währung, w: Häufigkeit }]
   fx.mine gilt nur, solange die genannte Währung geschürft wird. Alle anderen Faktoren gelten wie bei den Ereignissen.
   Zustand s.x.news = { run:[{ id, c, left, wall }], last:[Text], log:[{ t, dir, at, id, c }] } */
(() => {
  const L = [
    // nur Kurs
    [1, 'Fußballverein zahlt Gehälter in {c}'], [1, 'Dorf benennt Marktplatz nach {c}'], [1, 'Autohaus nimmt {c} in Zahlung'], [1, 'Pensionskasse kauft {c}'], [1, 'Oma verdoppelt ihr Erbe mit {c}'], [1, 'Schlagerstar besingt {c}'], [1, 'Taxifahrer in drei Städten empfehlen {c}'], [1, 'Lottogewinner steckt alles in {c}'],
    [-1, 'Gerücht: {c} war nur ein Schulprojekt'], [-1, 'Supermarkt nimmt kein {c} mehr'], [-1, 'Entwickler von {c} zerstritten, einer hat das Passwort'], [-1, 'Promi verkauft {c} und weint im Livestream'], [-1, 'Talkshow warnt eine Stunde lang vor {c}'], [-1, 'Festplatte mit {c} landet im Altpapier'], [-1, 'Fonds wirft {c} aus dem Depot'], [-1, 'Wahrsagerin sieht schwarz für {c}'],
    // bestimmte Währungen
    [1, 'Shiba gewinnt Hundeschau, Dogecoin bellt mit', { c: 'DOGE', k: 1.4 }], [-1, 'Der echte Dogecoin-Hund mag lieber Katzenfutter', { c: 'DOGE', k: 1.2 }], [1, 'Raben im Tower lernen zählen, Ravencoin hebt ab', { c: 'RVN', k: 1.3 }], [1, 'Litecoin feiert Silberhochzeit mit der Börse', { c: 'LTC', k: 1.4 }],
    [1, 'Pizzeria zahlt 10.000 Bitcoin für zwei Pizzen zurück', { c: 'BTC', k: 1.4 }], [-1, 'Falscher Bitcoin-Erfinder Nummer 14 meldet sich', { c: 'BTC', k: 1.2 }], [1, 'Ethereum-Update klappt beim ersten Versuch', { c: 'ETH', k: 1.4 }], [-1, 'Ethereum-Update auf übermorgen verschoben, wieder', { c: 'ETH', k: 1.2 }], [1, 'Niemand weiß, wer Monero kauft. Genau darum steigt es', { c: 'XMR', k: 1.4 }], [-1, 'Zcash so geheim, dass Käufer es nicht finden', { c: 'ZEC', k: 1.2 }],
    // ganzer Markt
    [1, 'Notenbank senkt die Zinsen, alle Kurse ziehen an', { id: 'zinsrunter', all: 1 }], [-1, 'Notenbank erhöht überraschend die Zinsen', { id: 'zinsrauf', all: 1 }], [1, 'Volksbanken verkaufen Crypto am Schalter', { id: 'schalter', all: 1 }], [-1, 'Anleger nehmen Gewinne mit, alles gibt nach', { id: 'gewinne', all: 1 }], [-1, 'Steueramt lädt zum Info-Abend über Crypto', { id: 'infoabend', all: 1, k: .8 }], [1, 'Sommerloch: Zeitungen schreiben nur über Crypto', { id: 'sommerloch', all: 1, k: .8 }],
    [-1, 'Großer Verfallstag, Kurse spielen verrückt', { id: 'verfall', all: 1, k: .5, v: .9 }], [1, 'Zwei Milliardäre überbieten sich bei {c}', { id: 'duell', k: 1.2, v: 1 }],
    // Schürfen einer Währung: umschalten lohnt sich oder schadet
    [1, 'Stau im {c}-Netz, Gebühren steigen', { id: 'stau', fx: { mine: 1.4 }, t: 150, w: 1.5 }], [1, 'Großfarm vom Netz, {c} schürft sich leichter', { id: 'farmaus', fx: { mine: 1.55 }, t: 110, w: 1.5 }], [-1, 'Neue Riesenfarm schürft {c} weg', { id: 'riesenfarm', fx: { mine: .75 }, t: 130 }],
    [-1, 'Fehlerhaftes Update bremst Blöcke bei {c}', { id: 'bremse', fx: { mine: .7 }, t: 100 }], [1, 'Jubiläum: {c} zahlt eine Weile doppelte Blöcke', { id: 'doppelt', fx: { mine: 1.9 }, t: 60, w: .7 }],
    // Strom
    [1, 'Stürmische Nacht, Netzstrom wird billig', { id: 'billigstrom', all: 1, k: 0, fx: { strom: .55 }, t: 150 }], [-1, 'Trafohaus in Wartung, Netzstrom wird teurer', { id: 'wartung', all: 1, k: 0, fx: { strom: 1.35 }, t: 130, min: 1 }], [-1, 'Fernsehfinale: Halbzeitkaffee macht Strom knapp', { id: 'finale', all: 1, k: 0, fx: { strom: 1.6 }, t: 60, min: 1 }], [1, 'Stadtwerke feiern und erlassen Netzgebühren', { id: 'jubistrom', all: 1, k: 0, fx: { strom: .7 }, t: 180 }],
    // Karten und Gebäude
    [1, 'Händler räumt das Lager, Karten im Angebot', { id: 'lager', all: 1, k: 0, fx: { rabatt: .85 }, t: 120 }], [-1, 'Containerschiff steckt quer, Karten werden knapp', { id: 'schiff', all: 1, k: 0, fx: { rabatt: 1.2 }, t: 130, min: 1 }], [1, 'Makler überschätzen sich, Gebäude werden günstiger', { id: 'makler', all: 1, k: 0, fx: { move: .9 }, t: 150, min: 2 }], [-1, 'Alle wollen Lagerhallen, Gebäude werden teurer', { id: 'hallen', all: 1, k: 0, fx: { move: 1.1 }, t: 120, min: 2 }],
    // Handel und Glück
    [1, 'Börsen kämpfen um Kunden, Gebühren halbiert', { id: 'gebuehr', all: 1, k: 0, fx: { feeM: .5 }, t: 180 }], [-1, 'Börsen heben die Gebühren an', { id: 'gebuehrauf', all: 1, k: 0, fx: { feeM: 1.6 }, t: 120, min: 1 }], [1, 'Käufer zahlen Aufpreis für frisch geschürfte Coins', { id: 'aufpreis', all: 1, k: 0, fx: { sell: 1.15 }, t: 120 }], [-1, 'Käufer verlangen Rabatt für frisch geschürfte Coins', { id: 'abschlag', all: 1, k: 0, fx: { sell: .92 }, t: 100, min: 1 }],
    [1, 'Freitag der 13. fällt aus, Schürfer im Glück', { id: 'glueck', all: 1, k: 0, fx: { luck: 1.8 }, t: 150 }], [1, 'Prägeanstalt verliert eine Kiste goldener Coins', { id: 'kiste', all: 1, k: 0, fx: { gold: 1.8 }, t: 180 }], [1, 'Studie: Wer selbst tippt, schürft besser', { id: 'studie', all: 1, k: 0, fx: { tap: 1.7 }, t: 120 }],
  ];
  const S = [ // Schocknachrichten, der Kurs springt sofort
    [-1, 'Tippfehler verkauft Millionen {c} für einen Cent'], [-1, 'Verschollene {c}-Millionen werden verkauft'], [-1, 'Stromausfall im {c}-Netz, weniger Schürfer', { id: 'halbnetz', fx: { mine: 1.7 }, t: 120 }], [1, 'Inselstaat macht {c} zur Landeswährung'], [1, 'Tech-Konzern tauscht seine Kasse in {c}'], [1, 'Ansturm auf {c}, Gebühren explodieren', { id: 'schlange', fx: { mine: 1.5 }, t: 90 }],
  ];
  E.NEWS.push(...L); E.SHOCK.push(...S);
  const BY = Object.fromEntries([...L, ...S].filter(n => n[2]?.fx).map(n => [n[2].id, n])), WALL = 1e4, MAXRUN = 3; // WALL: so lange nach dem letzten Takt wirkt eine Nachricht noch, danach gilt man als abwesend
  const num = (v, lo, hi, z) => isFinite(v) && v !== null && v !== '' ? Math.min(hi, Math.max(lo, +v)) : z, X = s => s.x && s.x.news, fresh = () => ({ run: [], last: [], log: [] });
  const live = s => (X(s)?.run || []).filter(r => BY[r.id] && Date.now() - r.wall < WALL), coin = c => Number.isInteger(c) && E.COINS[c];
  E.use({
    id: 'news', fresh,
    load(o) {
      const x = fresh(), arr = a => Array.isArray(a) ? a : []; x.run = arr(o.run).filter(r => r && BY[r.id] && coin(r.c)).slice(0, MAXRUN).map(r => ({ id: r.id, c: r.c, left: num(r.left, 0, BY[r.id][2].t, 0), wall: num(r.wall, 0, Date.now(), 0) }));
      x.last = arr(o.last).filter(t => typeof t == 'string').slice(0, 14).map(t => t.slice(0, 120)); x.log = arr(o.log).filter(l => l && typeof l.t == 'string').slice(0, 8).map(l => ({ t: l.t.slice(0, 120), dir: l.dir < 0 ? -1 : 1, at: num(l.at, 0, 1e12, 0), id: BY[l.id] ? l.id : null, c: coin(l.c) ? l.c : 0 })); return x;
    },
    news(s, q, n) { // aufgerufen aus makeNews: Meldung merken, Wirkung starten
      const x = X(s), id = n[2]?.fx ? n[2].id : null; if (!x) return; x.last.unshift(n[1]); x.last.length = Math.min(14, x.last.length); x.log.unshift({ t: q.text, dir: q.dir, at: Math.round(s.play), id, c: q.c }); x.log.length = Math.min(8, x.log.length);
      if (id) { x.run = x.run.filter(r => r.id != id); x.run.unshift({ id, c: q.c, left: n[2].t, wall: Date.now() }); x.run.length = Math.min(MAXRUN, x.run.length); q.fx = rows(id, q.c).map(r => `${r.label} ${r.val}`).join(', '); }
    },
    pre(s, d) { d.move = d.move || 1; for (const r of live(s)) { const f = BY[r.id][2].fx; for (const k in f) if (k == 'mine') { if (s.coin == r.c) d.all *= f[k]; } else d[k] *= f[k]; } },
    tick(s, d, dt) { const x = X(s); if (!x.run.length) return; for (const r of x.run) { r.left -= dt; r.wall = Date.now(); } if (x.run.some(r => r.left <= 0)) x.run = x.run.filter(r => r.left > 0); },
    fork: a => ({ ...fresh(), last: a.last, log: a.log }),
    offline(s, d, sec) { if (sec >= 60) X(s).run = []; }, // während der Abwesenheit wirkt keine Nachricht
  });
  // ---------- Für die Oberfläche ----------
  const LAB = { strom: 'Stromkosten', rabatt: 'Kartenpreise', move: 'Gebäudepreise', feeM: 'Handelsgebühren', sell: 'Preis für Geschürftes', luck: 'Chance auf seltene Blöcke', gold: 'Goldene Coins', tap: 'Klickwert' }, UP = { strom: 1, rabatt: 1, move: 1, feeM: 1 };
  const rows = (id, c) => { const f = BY[id][2].fx; return Object.keys(f).map(k => ({ label: k == 'mine' ? `${E.COINS[c].name} schürfen` : LAB[k], val: `${f[k] < 1 ? '−' : '+'}${Math.round(Math.abs(f[k] - 1) * 100)} %`, good: UP[k] ? f[k] < 1 : f[k] > 1 })); };
  E.newsRun = s => live(s).map(r => ({ id: r.id, c: r.c, left: r.left, t: BY[r.id][2].t, dir: BY[r.id][0], rows: rows(r.id, r.c) }));
  E.newsRows = rows;
})();
