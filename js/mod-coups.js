/* Überfälle und eigene Coups (kein DOM). Oberfläche: ui-coups.js, Diebe im Raum: world.js (diebe).
   Überfall: Ab und zu brechen Diebe am aktuellen Standort die Tür auf (tor), schleichen zu den Racks, packen Karten ein und rennen hinaus. Jeder Dieb hat drei Abschnitte (rein, packt, raus), in denen man ihn mit einem Zugriff (grab) erwischen kann. Die angezeigte Chance ist die echte.
   Kameras melden früher und machen Zugriffe sicherer, die Stahltür hält die Diebe länger auf, die Notrufleitung holt die Polizei, die alle fasst, die noch da sind. Security greift von allein zu und macht eigene Zugriffe schneller und sicherer.
   Wer entkommt, nimmt ein paar Karten mit. Sie liegen dann im Versteck der Bande und lassen sich mit einem Coup zurückholen.
   Coup: fünf Räume, in jedem zwei Wege (leise, schnell). Klappt es, kommt Beute dazu. Geht es schief, geht Alarm an: leise eine Lampe, schnell zwei. Bei drei Lampen ist alles weg. Nach jedem Raum kann man flüchten, je mehr Lampen brennen, desto riskanter. Leute und Beobachten verbessern die Chancen, Verdacht (Contacts) verschlechtert sie.
   Zustand s.x.coups = { lv:{cam,tuer,ruf} Stufen, in: s bis zum nächsten Überfall, raid: {tor Sekunden, bis die Tür nachgibt, t, cd, auto, pol, pro Profibande, k gestohlen, n, th:[{z Abschnitt, t Rest, T Dauer, w wartet so lange vor der Tür, i Karte, k Anzahl}]} | null, lost: [Anzahl je Karte im Versteck], cd: Pause bis zum nächsten Coup,
   look: {id, left} Beobachten | null, play: laufender Coup {id, e Einsatz, v Beute (Anteil des Einsatzes), n Raum, a Lampen, kn Bonus, crew:[…], w:[{t,p,g} leise, schnell]} | null, st, wall }. Überfälle gibt es nur, solange man da ist. */
const Coups = (() => {
  // ---------- Zahlen ----------
  const Z = {
    // Überfälle
    loc: 1, first: 420, gap: [1500, 2700],        // ab diesem Standort; der erste kommt nach so vielen Sekunden dort, danach in diesem Abstand
    n: [[1, 2], [4, 3], [7, 4]],                  // ab Standort: so viele Diebe
    tor: 7, t: [11, 8, 8], late: 4, fast: .04, profi: [5, .35],            // tor: so lange brechen sie an der Tür, vorher läuft keine Uhr; dann rein, packen, raus (s); jeder weitere kommt später; je Standort so viel schneller. profi: ab diesem Standort mit dieser Chance eine Profibande, die vorher die Notrufleitung kappt
    hit: .7, hitMax: .96, zug: 6.5,              // Zugriff: Chance, höchstens, Pause danach (s)
    secu: [.045, .12, .45, 15, 7],                // Security: Wirkung je Stufe (höchstens 1), dadurch mehr Chance, kürzere Pause, eigener Zugriff alle ... bis ... s
    part: .012, voll: .1, bounty: 30,             // jeder Dieb nimmt diesen Anteil der Karten mit, zusammen liegt höchstens dieser Anteil im Versteck (danach trägt jeder nur noch eine Karte weg); Finderlohn je gefasstem Dieb (Sekunden Ertrag)
    // Eigene Coups
    W: [.16, .18, .22, .28, .36], M: .935, ev: [1, 1.18], P: [[.87, .94], [.70, .82]], out: [.93, .8, .58], lamps: 3, // Beute je Raum (Anteil des Einsatzes), Aufschlag für schnell, Chancen je Weg, Fluchtchance je brennender Lampe
    playHeat: .1, look: 90, lookP: .03, cd: 480, crew: 2, lager: [.16, .18, .2, .22, .24], lagerP: .03, // Verdacht, Beobachten (s, Bonus), Pause, so viele Leute gehen mit, Versteck: Anteil der Karten je Raum und Bonus
    heat: 5, bust: .15,                           // geschnappt: Verdacht dazu und Chance auf Post von der Kripo ohne jeden Verdacht
  };
  // Ausrüstung: add = Wirkung je Stufe, sec = Preis in Sekunden Ertrag, loc = nötiger Standort je Stufe
  const GEAR = [
    { id: 'cam', name: 'Kameras', text: 'Sehen Diebe schon im Treppenhaus.', add: 4, hit: .04, sec: [150, 420, 1100], loc: [1, 3, 6], info: l => `Diebe ${l * 4} s früher bemerkt, Zugriff +${l * 4} %` },
    { id: 'tuer', name: 'Stahltür', text: 'Geht schwer auf. Vor allem von innen.', add: 4, sec: [150, 420, 1100], loc: [1, 3, 6], info: l => `Diebe brauchen ${l * 4} s länger nach draußen` },
    { id: 'ruf', name: 'Notrufleitung', text: 'Direkt auf den Schreibtisch der Wache.', at: [33, 29, 26], sec: [200, 540, 1400], loc: [2, 4, 7], info: l => `Polizei nach ${[33, 29, 26][l - 1]} s da und fasst alle, die noch im Haus sind` },
  ], GB = Object.fromEntries(GEAR.map(g => [g.id, g]));
  // Ziele: sec = Einsatz in Sekunden Ertrag, heat = Verdacht, gift = Zugabe, wenn der letzte Raum klappt, m = Beute dafür etwas kleiner
  const LIST = [
    { id: 'lager', name: 'Versteck der Bande', loc: 1, sec: 30, heat: 0, lager: 1, text: 'Hier stapeln die Diebe deine Karten. Die Polizei rufen sie eher nicht.', rooms: ['Hoftor', 'Werkstatt', 'Wachhund', 'Büro der Bande', 'Lagerraum'] },
    { id: 'hafen', name: 'Lagerhalle am Hafen', loc: 2, sec: 180, heat: 4, m: 1, text: 'Zollfreie Ware, müde Wachleute und sehr viele Möwen.', rooms: ['Zaun', 'Laderampe', 'Wachstube', 'Kamerahalle', 'Kühlcontainer'] },
    { id: 'auktion', name: 'Auktionshaus', loc: 4, sec: 360, heat: 6, m: .96, gift: 'box', giftText: 'Dazu ein Paket', text: 'Zum Ersten, zum Zweiten, und weg.', rooms: ['Lieferanteneingang', 'Garderobe', 'Saalwache', 'Lichtschranken', 'Schmucklager'] },
    { id: 'labor', name: 'Konzernlabor', loc: 6, sec: 600, heat: 8, m: .98, gift: 'punkte', giftText: 'Dazu 4 Forschungspunkte', text: 'Baupläne, die es offiziell gar nicht gibt.', rooms: ['Tiefgarage', 'Personalschleuse', 'Nachtwache', 'Serverraum', 'Reinraum'] },
    { id: 'bank', name: 'Privatbank', loc: 8, sec: 1200, heat: 11, m: 1, text: 'Der Tresor ist älter als der Direktor. Und schwerer.', rooms: ['Seiteneingang', 'Schalterhalle', 'Wachraum', 'Lasergang', 'Tresor'] },
  ], BY = Object.fromEntries(LIST.map(t => [t.id, t])), ROOMS = Z.W.length;
  // Leute: fee = Anteil am Einsatz
  const CREW = [
    { id: 'otto', name: 'Otto Dietrich', job: 'Panzerknacker', fee: .13, p: .06, text: 'Hört Schlösser flüstern.', info: 'Jede Chance im Haus +6 %' },
    { id: 'nele', name: 'Nele Nullbyte', job: 'Hackerin', fee: .1, text: 'Hat die Kameras in Urlaub geschickt.', info: 'Schnelle Wege machen nur noch eine Lampe an' },
    { id: 'ricky', name: 'Ricky Vollgas', job: 'Fluchtfahrer', fee: .14, text: 'Parkt grundsätzlich mit laufendem Motor.', info: 'Flucht klappt bis zu einer Lampe immer, bei zwei zu 90 %' },
  ], CB = Object.fromEntries(CREW.map(c => [c.id, c]));
  const FLUCHT = [1, 1, .9]; // mit Ricky
  // Wege je Raum: leise, schnell
  const WAYS = [
    [[['Schloss knacken', 'Drei Minuten, null Kratzer.'], ['Übers Dach', 'Nur nicht nach unten sehen.']], [['Tür aufhebeln', 'Es knirscht. Laut.'], ['Durchs Fenster', 'Es war angelehnt. Jetzt ist es offen.']]],
    [[['Auf Socken', 'Die Schuhe bleiben draußen.'], ['An der Wand entlang', 'Immer im Schatten der Zimmerpflanze.']], [['Mitten durch', 'Wer rennt, hat es eilig. Wer es eilig hat, gehört dazu.'], ['Mit dem Rollwagen', 'Ein Rad quietscht.']]],
    [[['Schichtwechsel abwarten', 'Um drei wechseln sie. Um fünf nach drei auch noch.'], ['Als Putzkraft vorbei', 'Niemand fragt den Mopp.']], [['Ablenken', 'Ein Handy klingelt im Nebenraum.'], ['Einfach grüßen', 'Mit Klemmbrett kommt man überall durch.']]],
    [[['Im toten Winkel', 'Die Kamera braucht acht Sekunden für eine Runde.'], ['Unten durchkriechen', 'Der Teppich könnte mal gesaugt werden.']], [['Sicherung raus', 'Dunkel wird es für alle.'], ['Kabel durchschneiden', 'Rot oder blau. Eins von beiden.']]],
    [[['Kombination ablauschen', 'Links, rechts, links, und kurz Luft anhalten.'], ['Zweitschlüssel', 'Lag unter der Fußmatte. Kein Witz.']], [['Aufbohren', 'Die Nachbarn haben morgen Redebedarf.'], ['Aufsprengen', 'Nur die Tür. Hoffentlich.']]]];
  const FAIL = ['Eine Diele knarzt, irgendwo geht Licht an.', 'Jemand ruft „Hallo?“. Niemand antwortet.', 'Eine Vase. Es war eine teure Vase.', 'Ein Sensor blinkt, den niemand auf dem Plan hatte.'];
  const WEG = ['Der Hausmeister war Ringer.', 'Draußen wartet schon ein Streifenwagen.', 'Die Tür fällt ins Schloss. Von außen.', 'Alle Lichter gehen an. Applaus gibt es keinen.'];

  if (typeof Contacts != 'undefined') Contacts.CASES.coup = { title: 'Fingerabdrücke', who: 'Kripo, Abteilung Einbruch', sec: 60, text: '„Am Tatort lag eine Mütze mit deinem Namen darin. Von deiner Mutter eingenäht, vermuten wir.“', opts: [
    { k: 'pay', t: 'Kaution zahlen', text: 'Teuer, aber danach ist Ruhe.', win: { f: .8, h: -30, msg: 'Kaution bezahlt' } },
    { k: 'ali', t: 'Alibi vorlegen', text: 'Du warst zu Hause und hast Lüfter gezählt.', p: .6, win: { h: -15, msg: 'Das Alibi hält' }, lose: { f: 1.1, h: 5, msg: 'Die Lüfter konnten es nicht bezeugen' } },
    { k: 'law', t: 'Anwältin einschalten', text: 'Sie sammelt inzwischen Treuepunkte.', cost: .2, p: .75, win: { h: -25, msg: 'Verfahren eingestellt' }, lose: { f: 1, h: -10, msg: 'Auch die Anwältin fand die Mütze überzeugend' } }] };

  // ---------- Hilfen ----------
  const X = s => s.x.coups, num = (v, lo, hi, z = 0) => typeof v == 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : z, base = d => Math.max(d.norm, .5), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sum = a => a.reduce((x, y) => x + y, 0);
  const fresh = () => ({ lv: { cam: 0, tuer: 0, ruf: 0 }, in: Z.first, raid: null, lost: E.CARDS.map(() => 0), cd: 0, look: null, play: null, wall: 0, st: { raid: 0, sauber: 0, dieb: 0, weg: 0, karten: 0, zur: 0, coup: 0, ok: 0, top: 0, all: 0, plus: 0 } });
  const verdacht = s => typeof Contacts != 'undefined' && s.x.contacts ? s.x.contacts.h : 0, hot = s => (verdacht(s) / 100) ** 1.5;
  const mehr = (s, v) => { const k = s.x.contacts; if (k) k.h = clamp(k.h + v, 0, 100); };
  const secu = d => Math.min(1, Z.secu[0] * (d.staffPow?.[6] || 0)), ganz = p => Math.round(p * 100) / 100;
  function gain(s, v, e) { s.eur = Math.min(E.MAX, s.eur + v); const w = v - e; if (w > 0) for (const k of ['free', 'run', 'life']) s[k] = Math.min(E.MAX, s[k] + w); } // wie ein Handelsgewinn: zählt nicht zur Schwierigkeit

  // ---------- Ausrüstung ----------
  const lvl = (s, id) => X(s).lv[id], gearCost = (s, d, id) => { const l = lvl(s, id); return l < 3 ? Math.max(50, GB[id].sec[l] * base(d)) : 0; };
  const gearWhy = (s, d, id) => { const l = lvl(s, id); return l >= 3 ? 'voll' : E.topSite(s) < GB[id].loc[l] ? 'zu' : s.eur < gearCost(s, d, id) ? 'geld' : ''; };
  function buyGear(s, d, id) { if (!GB[id] || gearWhy(s, d, id)) return false; s.eur -= gearCost(s, d, id); X(s).lv[id]++; return true; }

  // ---------- Überfall ----------
  let warten = () => false, halt = () => false; // die Oberfläche sagt, wann kein Überfall beginnen soll und wann ein laufender stillsteht (ein Fenster liegt darüber)
  const open = s => E.topSite(s) >= Z.loc, hit = (s, d) => ganz(Math.min(Z.hitMax, Z.hit + GB.cam.hit * lvl(s, 'cam') + Z.secu[1] * secu(d))), pause = d => Z.zug * (1 - Z.secu[2] * secu(d)), anzahl = loc => Z.n.reduce((a, [l, n]) => loc >= l ? n : a, 2);
  const beste = s => { let r = -1; s.cards.forEach((n, i) => { if (n > 0 && (r < 0 || E.CARDS[i].rate > E.CARDS[r].rate)) r = i; }); return r; };
  function starte(s, d, emit = () => {}, rnd = E.zufall, pro) {
    const x = X(s), i = beste(s); if (x.raid || i < 0) return null; const n = anzahl(d.top), f = 1 - Z.fast * d.top, k = Math.max(1, Math.min(Math.round(d.used * Z.part), Math.floor((d.used * Z.voll - lostN(s)) / n))), ruf = lvl(s, 'ruf'); pro = pro ?? (d.top >= Z.profi[0] && rnd() < Z.profi[1]);
    x.raid = { tor: Z.tor, t: 0, cd: 0, auto: secu(d) ? 6 : -1, pol: ruf && !pro ? GB.ruf.at[ruf - 1] : -1, pro: +pro, n, k: 0, got: 0, th: Array.from({ length: n }, (_, j) => { const T = [Z.t[0] * f + GB.cam.add * lvl(s, 'cam') + j * Z.late, Z.t[1] * f, Z.t[2] * f + GB.tuer.add * lvl(s, 'tuer')]; return { z: 0, t: T[0], T, i, k, w: j * Z.late }; }) };
    x.st.raid++; emit('coups:raid', { n, pro: +pro }); return x.raid;
  }
  const da = r => r.th.filter(q => q.z < 3).length;
  function fasse(s, r, q) { q.z = 4; r.got++; X(s).st.dieb++; }
  // Zugriff auf Dieb j. Rückgabe { ok } oder null, wenn es gerade nicht geht
  function grab(s, d, j, emit = () => {}, rnd = E.zufall, auto) {
    const r = X(s).raid, q = r?.th[j]; if (!q || q.z > 2 || r.tor > 0 || !auto && r.cd > 0) return null; const ok = rnd() < hit(s, d); if (auto) r.auto = Z.secu[3] - (Z.secu[3] - Z.secu[4]) * secu(d); else r.cd = pause(d);
    if (ok) fasse(s, r, q); emit('coups:grab', { j, ok, auto: !!auto }); if (!da(r)) schluss(s, d, emit); return { ok };
  }
  function stehle(s, r, q) { let k = q.k, got = 0; for (const i of [q.i, ...E.CARDS.map((_, i) => i).sort((a, b) => E.CARDS[b].rate - E.CARDS[a].rate)]) { const n = Math.min(k, s.cards[i]); if (n > 0) { s.cards[i] -= n; X(s).lost[i] += n; k -= n; got += n; } if (!k) break; } q.z = 3; r.k += got; X(s).st.weg++; X(s).st.karten += got; }
  function schluss(s, d, emit, pol) { const x = X(s), r = x.raid; x.raid = null; const v = r.got * Z.bounty * base(d); if (v) gain(s, v, 0); if (!r.k && r.got) x.st.sauber++; emit('coups:end', { n: r.n, got: r.got, k: r.k, v, pol: !!pol }); }
  function raidTick(s, d, dt, emit, rnd) {
    const r = X(s).raid; if (r.tor > 0) { if ((r.tor -= dt) > 0) return; dt = -r.tor; r.tor = 0; emit('coups:auf', { n: r.n }); } r.t += dt; r.cd = Math.max(0, r.cd - dt);
    for (const q of r.th) if (q.z < 3 && (q.t -= dt) <= 0) { if (q.z == 2) { stehle(s, r, q); emit('coups:weg', { k: q.k }); } else { q.z++; q.t += q.T[q.z]; } }
    if (!da(r)) return schluss(s, d, emit); if (r.pol > 0 && (r.pol -= dt) <= 0) { for (const q of r.th) if (q.z < 3) fasse(s, r, q); return schluss(s, d, emit, true); }
    if (r.auto > 0 && (r.auto -= dt) <= 0) { const l = r.th.map((q, j) => j).filter(j => r.th[j].z < 3).sort((a, b) => rest(r.th[a]) - rest(r.th[b])); grab(s, d, l[0], emit, rnd, true); } // die Wache nimmt sich den vor, der am weitesten ist
  }
  const rest = q => q.z > 2 ? 0 : q.t + (q.z < 1 ? q.T[1] : 0) + (q.z < 2 ? q.T[2] : 0); // Sekunden, bis er draußen ist

  // ---------- Eigene Coups ----------
  const lostN = s => sum(X(s).lost), isOpen = (s, id) => s.maxLoc >= BY[id].loc && (!BY[id].lager || lostN(s) > 0), bonus = (t, crew, look) => (crew.includes('otto') ? CB.otto.p : 0) + (look ? Z.lookP : 0) + (t.lager ? Z.lagerP : 0);
  const einsatz = (s, d, id) => Math.max(20, BY[id].sec * base(d)), cost = (s, d, id, crew = []) => einsatz(s, d, id) * (1 + sum(crew.map(c => CB[c].fee)));
  const looked = (s, id) => X(s).look?.id == id && X(s).look.left <= 0;
  function why(s, d, id, crew = []) { const x = X(s); if (!isOpen(s, id)) return 'zu'; if (x.play) return 'spiel'; if (x.cd > 0) return 'warten'; if (s.x.contacts?.debt > 0) return 'schuld'; return s.eur < cost(s, d, id, crew) ? 'geld' : ''; }
  const observe = (s, id) => { const x = X(s); if (!isOpen(s, id) || x.play || x.look?.id == id) return false; x.look = { id, left: Z.look }; return true; };
  const chance = (s, p, kn = 0) => ganz(clamp(p + kn, .05, .98) - Z.playHeat * hot(s));
  const spanne = (s, id, crew = []) => Z.P.map(p => p.map(q => chance(s, q, bonus(BY[id], crew, looked(s, id))))); // von bis, leise und schnell, fürs Anzeigen vor dem Start
  const voll = (s, d, id) => Z.P.map((p, k) => sum(Z.W) * Z.M * BY[id].m * Z.ev[k] / ((p[0] + p[1]) / 2) * einsatz(s, d, id)); // Beute aus allen fünf Räumen, nur leise und nur schnell
  const wege = (s, y, rnd) => WAYS[y.n].map((l, k) => { const t = BY[y.id], p = Z.P[k][0] + (Z.P[k][1] - Z.P[k][0]) * rnd(); return { t: Math.floor(rnd() * l.length), p: chance(s, p, y.kn), g: t.lager ? Z.lager[y.n] * (k ? 1.5 : 1) : Z.W[y.n] * Z.M * t.m * Z.ev[k] / p }; }); // die Beute richtet sich nach der Chance ohne Hilfe und Verdacht
  const exit = (s, a = X(s).play.a, y = X(s).play) => y.crew.includes('ricky') ? FLUCHT[a] : Math.max(.05, ganz(Z.out[a] - Z.playHeat * hot(s))), noise = (y, k) => k && !y.crew.includes('nele') ? 2 : 1;
  function start(s, d, id, crew = [], rnd = E.zufall) {
    crew = CREW.map(c => c.id).filter(c => crew.includes(c)).slice(0, Z.crew); const x = X(s), t = BY[id]; if (!t || why(s, d, id, crew)) return null; const e = cost(s, d, id, crew); s.eur -= e;
    const y = x.play = { id, e: einsatz(s, d, id), c: e, v: 0, n: 0, a: 0, crew, kn: bonus(t, crew, looked(s, id)), w: null }; y.w = wege(s, y, rnd); x.look = null; x.st.coup++; x.wall = Date.now(); mehr(s, t.heat); return y;
  }
  function weg(s, d, y, rnd, text) { // geschnappt: Einsatz und Beute weg, vielleicht meldet sich die Kripo
    const x = X(s), t = BY[y.id]; x.play = null; x.cd = Z.cd; x.st.plus -= y.c; if (!t.lager) { mehr(s, Z.heat); if (s.x.contacts && !s.x.contacts.case && rnd() < Math.min(.6, Z.bust + .4 * hot(s)) * (Contacts.effects(s).guard || 1)) s.x.contacts.due.push({ in: 5, id: 'coup', p: null, F: Math.min(y.c, Math.max(60 * base(d), s.eur * .2)) }); }
    return { ok: false, end: true, e: y.c, why: text || WEG[Math.floor(rnd() * WEG.length)] };
  }
  // Weg k (0 leise, 1 schnell) im aktuellen Raum. Rückgabe { ok, end, g Beute dazu, why }
  function step(s, d, k, rnd = E.zufall) {
    const x = X(s), y = x.play, w = y?.w?.[k]; if (!w) return null; const ok = rnd() < w.p, r = { ok, k, room: y.n }; if (ok) { y.v += w.g; r.g = w.g; if (y.n == ROOMS - 1) y.top = 1; } else { y.a += noise(y, k); r.why = FAIL[Math.floor(rnd() * FAIL.length)]; if (y.a >= Z.lamps) return { ...weg(s, d, y, rnd), room: y.n }; }
    y.n++; y.w = y.n < ROOMS ? wege(s, y, rnd) : null; r.last = !y.w; return r;
  }
  // Mit der Beute flüchten. Rückgabe { ok, v Auszahlung, e Einsatz, karten, box, punkte }
  function flee(s, d, rnd = E.zufall) {
    const x = X(s), y = x.play; if (!y) return null; if (rnd() >= exit(s)) return weg(s, d, y, rnd); const t = BY[y.id], r = { ok: true, end: true, e: y.c, v: 0 }; x.play = null; x.cd = y.v ? Z.cd : Z.cd / 2; x.st.ok++;
    if (t.lager) { r.karten = zurueck(s, d, Math.min(1, y.v + 1e-9)); x.st.plus -= y.c; r.leer = !lostN(s); if (r.leer && r.karten.n) x.st.all++; }
    else { r.v = y.v * y.e; gain(s, r.v, y.c); x.st.plus += r.v - y.c; if (y.top) { x.st.top++; if (t.gift == 'box' && E.LOOT && E.LOOT.room(s) > 0) { s.x.loot.box.push({ t: 0, v: E.LOOT.base(d, 0) }); r.gift = 'Ein Paket liegt für dich bereit'; } if (t.gift == 'punkte' && E.ALBUM?.research(s, 4)) r.gift = '4 Forschungspunkte'; } }
    return r;
  }
  function zurueck(s, d, f) { // Karten aus dem Versteck: auf freie Plätze, der Rest wird verkauft
    const x = X(s); let left = Math.ceil(lostN(s) * f), frei = Math.max(0, d.slots - d.used); const r = { n: 0, sold: 0, e: 0 };
    for (let i = x.lost.length - 1; i >= 0 && left > 0; i--) { const n = Math.min(left, x.lost[i]); if (!n) continue; x.lost[i] -= n; left -= n; const a = E.passt(s, i) ? Math.min(n, frei) : 0, b = n - a; s.cards[i] += a; frei -= a; r.n += n; r.sold += b; r.e += b * E.CARDS[i].cost * E.B.used; } if (r.e) gain(s, r.e, r.e); x.st.zur += r.n; return r;
  }

  function tick(s, d, dt, emit, rnd) {
    const x = X(s); x.wall = Date.now(); x.cd = Math.max(0, x.cd - dt); if (x.look?.left > 0 && (x.look.left -= dt) <= 0) { x.look.left = 0; emit('coups:look', { id: x.look.id }); }
    if (x.raid) return halt() ? undefined : raidTick(s, d, dt, emit, rnd); if (!open(s) || d.used < 12) return;
    if (x.in > 0) x.in -= dt; else if (!warten() && !s.fault && !s.x.contacts?.case && !s.x.events?.choice) { x.in = Z.gap[0] + (Z.gap[1] - Z.gap[0]) * rnd(); starte(s, d, emit, rnd); }
  }
  function load(o) {
    const f = fresh(), int = (v, lo, hi, z) => Math.floor(num(v, lo, hi, z)); for (const g of GEAR) f.lv[g.id] = int(o.lv?.[g.id], 0, 3); f.in = num(o.in, 0, Z.gap[1], Z.first); f.lost = f.lost.map((_, i) => int(o.lost?.[i], 0, 1e6)); f.cd = num(o.cd, 0, Z.cd); for (const k in f.st) f.st[k] = num(o.st?.[k], k == 'plus' ? -E.MAX : 0, E.MAX);
    if (BY[o.look?.id]) f.look = { id: o.look.id, left: num(o.look.left, 0, Z.look) }; const y = o.play, t = BY[y?.id]; // ein laufender Überfall wird beim Laden vergessen
    if (t && y.n >= 0 && y.n <= ROOMS) { const n = int(y.n, 0, ROOMS), w = n < ROOMS && Array.isArray(y.w) && y.w.length == 2 ? y.w.map((w, k) => ({ t: int(w?.t, 0, WAYS[n][k].length - 1), p: num(w?.p, .05, .98, .5), g: num(w?.g, 0, 2) })) : null; if (w || n == ROOMS) f.play = { id: t.id, e: num(y.e, 0, E.MAX), c: num(y.c, 0, E.MAX), v: num(y.v, 0, 4), n, a: int(y.a, 0, Z.lamps - 1), crew: CREW.map(c => c.id).filter(c => Array.isArray(y.crew) && y.crew.includes(c)).slice(0, Z.crew), kn: num(y.kn, 0, .2), w, ...(y.top && { top: 1 }) }; }
    return f;
  }

  [['cou1', 'Schönen Gruß an die Wache', 'Einen Überfall ohne Verlust abgewehrt', x => x.st.sauber >= 1], ['cou2', 'Sammelstelle', '25 Diebe gefasst', x => x.st.dieb >= 25], ['cou3', 'Alles wieder da', 'Das Versteck der Bande leer geräumt', x => x.st.all >= 1], ['cou4', 'Saubere Arbeit', 'Bei einem Coup auch den letzten Raum ausgeräumt', x => x.st.top >= 1]].forEach(([id, name, text, ok]) => E.ACH.push({ id, name, text, ok: s => !!X(s) && ok(X(s)) }));

  return E.use({
    id: 'coups', Z, GEAR, LIST, BY, CREW, CB, WAYS, ROOMS, fresh, load, state: X, lvl, gearCost, gearWhy, buyGear, open, hit, pause, secu, starte, grab, da, rest, lostN, isOpen, einsatz, cost, looked, why, spanne, voll, observe, start, step, flee, exit, noise, zurueck, tick, get warten() { return warten; }, set warten(f) { warten = f; }, get halt() { return halt; }, set halt(f) { halt = f; },
    revalue(x, n) { if (x.play) { x.play.e = n(x.play.e); x.play.c = n(x.play.c); } },
    offline(s, d, sec) { const x = X(s); x.raid = null; x.cd = Math.max(0, x.cd - sec); if (x.look) x.look.left = Math.max(0, x.look.left - sec); x.in = Math.max(x.in, 90); }, // wer weg war, wird nicht sofort überfallen
    fork(a) { const f = fresh(); if (a) f.st = { ...a.st }; f.in = Z.gap[0]; return f; },
  });
})();
if (typeof globalThis != 'undefined') globalThis.Coups = Coups;
