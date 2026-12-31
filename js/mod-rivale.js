/* Rivale: Raffke Mining, eine zweite Mining-Firma in der Stadt. Wächst mit, schnappt KI-Anfragen weg, bietet bei Großaufträgen mit, shortet Währungen,
   lässt sich sabotieren und Paket für Paket aufkaufen. Nach einer Übernahme kommt er nach einer Weile mit neuem Firmennamen wieder. Oberfläche: ui-rivale.js
   Zustand s.x.rivale:
     da: schon vorgestellt, P: sein Ertrag in €/s (Maß wie d.norm), n: geglätteter eigener d.norm, zorn 0..100, a: Anteile in %, pr: Preisaufschlag auf das nächste Paket, acd: Pause bis zum nächsten Paket,
     cd: {Sabotage: s}, mole: Maulwurf aktiv s, dark: ohne Strom s, ruhe: Waffenstillstand s, fx: [{t Name, f Ertragsfaktor, left}], nx: s bis zum nächsten Zug, next: Art des nächsten Zugs, last,
     sh: Short-Attacke {c, wait, en, lo, hi, n, m} | null, du: Bieterduell {j, v, lo, hi, left, b} | null, case: {id, left} | null, bid: {id, in, left} | null, kid: letzte gesehene KI-Anfrage,
     k: Übernahmen in diesem Durchgang, weg: s bis zur Rückkehr nach einer Übernahme (0 = er ist da), name: Nummer des Firmennamens, log: [[Spielzeit, Text, gut 1 | schlecht -1 | 0]], msg: Dividende aus der Abwesenheit, st: Zähler
   Meldungen: rivale:da | back | bid | snap | short | squeeze | duel | duelEnd | case | done | sab | buy | win | lead */
const Rivale = (() => {
  const Z = {
    loc: 3, start: .85, ziel: 1.35, zielK: .08, T: 900, min: .15,   // Größe beim Auftauchen und auf Dauer, gemessen am eigenen Ertrag. zielK: je Übernahme stärker. T: so träge holt er auf (s)
    markt: .4, marktMax: .06,                                       // Marktanteil: über der Hälfte etwas mehr Ertrag, darunter weniger, höchstens 6 %
    gap: [300, 480], first: 150, zornGap: .35, cool: 2,             // Abstand seiner Züge, kürzer bei Zorn. Zorn sinkt je Minute
    bid: { p: .45, zorn: .2, in: [18, 40], left: 45, snap: .025, weg: .02 },
    short: { wait: 25, A: .8, dauer: 120, plus: .06, minus: .15, loot: 90, mob: 3, mobSec: 30, mobX: .6 },
    duel: { V: 200, breit: .25, from: .3, step: .08, q: [.2, .25, .35, .45, .55, .6, .65], left: 60, snap: .03, over: [.08, .13] },
    kauf: { sec: 7000, mehr: .12, k: 1.6, pause: 60, zorn: 8, div: .6, pak: [10, 10, 10, 10, 11] },
    win: { all: .06, max: 4, loot: 450, weg: 2700, wegK: .3 },
    wait: 90, sabHeat: .1, sabZorn: .05,
  };
  const NAMEN = ['Raffke Mining', 'Raffke & Söhne', 'Neue Raffke Holding', 'Raffke Ltd. (Briefkasten)', 'Raffke Reloaded', 'Frau Raffke Mining', 'Raffke Mining (in Gründung)'];
  // Sabotage: sec Kosten in Sekunden Ertrag, p Chance ohne Verdacht und Zorn, P Wirkung auf seinen Ertrag, heat Verdacht, zorn, cd Pause
  const SAB = [
    { id: 'gerede', name: 'Gerüchte streuen', text: 'Im Bäcker reicht ein halber Satz.', sec: 20, p: .95, P: .05, heat: 1, zorn: 5, cd: 90, ok: ['Die halbe Stadt glaubt, Raffkes Karten seien aus Pappe', 'Beim Bäcker heißt er nur noch „der mit dem Taschenrechner“', 'Drei Großkunden haben plötzlich viel zu tun'], no: ['Der Bäcker ist sein Cousin'] },
    { id: 'kleber', name: 'Klebstoff in die Lüfter', text: 'Der gute, aus dem Bastelladen.', sec: 60, p: .88, P: .12, heat: 4, zorn: 10, cd: 240, ok: ['Seine Lüfter stehen. Es riecht nach Bastelstunde', 'Halle 2 ist jetzt eine Sauna'], no: ['Dein Mann klebt noch am Lüfter', 'Es war Wasser drin. Die Karten glänzen jetzt'] },
    { id: 'strom', name: 'Strom abdrehen', text: 'Ein Hebel, ein Handschuh, ein ruhiger Moment.', sec: 120, p: .8, P: .2, heat: 7, zorn: 16, cd: 480, dark: 180, ok: ['Bei Raffke ist es stockdunkel. Von hier aus kann man ihn fluchen hören'], no: ['Falscher Hebel. Der Kindergarten hatte kurz keinen Strom', 'Am Sicherungskasten hing eine Kamera. Und ein Hund'] },
    { id: 'mole', name: 'Maulwurf einschleusen', text: 'Ein Praktikant mit sehr guten Ohren.', sec: 90, p: .9, P: 0, heat: 3, zorn: 0, cd: 900, mole: 900, ok: ['Dein Maulwurf sitzt neben dem Drucker und hört alles'], no: ['Der Maulwurf hat sich verplappert. Beim Vorstellungsgespräch'] },
  ];
  /* Dialoge. Die erste Antwort ist immer sicher und gilt, wenn man nichts sagt. cost in Sekunden Ertrag, p Chance.
     Folgen: g Geld (Sekunden Ertrag), P sein Ertrag (Faktor), z Zorn, h Verdacht, a Anteile in %, e [Name, Ertragsfaktor, Sekunden], ruhe Waffenstillstand (s), fault Störung, mole Maulwurf (s), pr Preis des nächsten Pakets (Faktor) */
  const CASES = {
    werben: { title: 'Kopfjäger im Treppenhaus', text: '„Ihr bester Mann kriegt bei mir das Doppelte. Und einen Obstkorb.“ Dein Team schaut auffällig unauffällig zur Tür.', need: s => s.staff.some(n => n > 0), opts: [
      { k: 'frei', t: 'Reisende soll man nicht aufhalten', text: 'Einer geht zum Probearbeiten. Er kommt wieder, der Obstkorb war aus Wachs.', win: { e: ['Mann beim Probearbeiten', .95, 300], msg: 'Fünf Minuten lang fehlt dir ein Mann' } },
      { k: 'korb', t: 'Größeren Obstkorb hinstellen', text: 'Mit Ananas.', cost: 25, win: { msg: 'Alle bleiben. Die Ananas ist schon weg' } },
      { k: 'dreh', t: 'Seinen Kopfjäger abwerben', text: 'Der Mann kann offenbar überzeugen.', cost: 25, p: .75, win: { P: .92, z: 8, mole: 600, msg: 'Der Kopfjäger arbeitet jetzt für dich und erzählt gern' }, lose: { e: ['Mann beim Probearbeiten', .95, 300], msg: 'Er nimmt dein Geld und deinen Mann' } }] },
    patent: { title: 'Patent aufs Blinken', text: 'Raffkes Anwalt legt eine Urkunde vor: Das Blinken von Leuchtdioden sei seit Dienstag geschützt. Du blinkst sehr viel.', opts: [
      { k: 'aus', t: 'Leuchten abkleben', text: 'Ohne Blinken rechnen die Karten gefühlt langsamer.', win: { e: ['Abgeklebte Leuchten', .96, 300], msg: 'Fünf Minuten Dunkelheit, dann fällt das Klebeband ab' } },
      { k: 'zahl', t: 'Lizenz kaufen', text: 'Unbegrenztes Blinken, auch an Feiertagen.', cost: 40, win: { P: 1.02, msg: 'Du darfst blinken, so viel du willst' } },
      { k: 'klage', t: 'Gegenklage: Patent aufs Rauschen', text: 'Seine Lüfter rauschen auch.', cost: 30, p: .78, win: { g: 90, P: .93, z: 10, msg: 'Raffke zahlt jetzt Gebühren fürs Rauschen' }, lose: { g: -30, msg: 'Der Richter hat selbst eine blinkende Kaffeemaschine' } }] },
    schmutz: { title: 'Schlagzeile am Kiosk', text: '„Mining-Boss heizt Badewanne mit Omas Rente!“ Das Foto zeigt dich. Die Badewanne ist montiert.', opts: [
      { k: 'aus', t: 'Aussitzen', text: 'In einer Woche wickelt man Fisch darin ein.', win: { e: ['Schlechte Presse', .96, 300], msg: 'Du liest fünf Minuten lang keine Zeitung' } },
      { k: 'wanne', t: 'Eine echte Badewanne aufstellen', text: 'Eintritt frei, Handtuch mitbringen.', cost: 30, p: .85, win: { g: 75, z: 6, msg: 'Die Badewanne ist die Attraktion der Stadt' }, lose: { msg: 'Es kam nur einer. Er geht nicht mehr' } },
      { k: 'konter', t: 'Eigene Schlagzeile kaufen', text: '„Raffke zählt nachts seine Cents“. Das stimmt sogar.', cost: 45, p: .8, win: { P: .88, z: 14, h: 2, msg: 'Raffke dementiert. Mit Taschenrechner in der Hand' }, lose: { P: 1.04, z: 6, msg: 'Die Leser fanden ihn sympathisch' } }] },
    wette: { title: 'Raffke will wetten', text: '„Mein Praktikant isst zehn Döner schneller als deiner. Ich lege {g} hin. Oder hast du Angst?“', opts: [
      { k: 'nein', t: 'Heute nicht', text: 'Dein Praktikant hat gerade erst gefrühstückt.', win: { msg: 'Raffke macht Hühnergeräusche und geht' } },
      { k: 'ja', t: 'Wette annehmen', text: 'Mit scharfer Soße.', cost: 60, p: .55, win: { g: 120, z: 8, msg: 'Zehn Döner in vier Minuten. Legendär' }, lose: { msg: 'Beim siebten war Schluss' } },
      { k: 'soss', t: 'Soße präparieren', text: 'Dreifach scharf, nur auf der anderen Seite.', cost: 60, p: .78, win: { g: 110, z: 14, h: 3, msg: 'Raffkes Praktikant trinkt den Brunnen leer' }, lose: { h: 4, msg: 'Die Teller wurden vertauscht' } }] },
    rueck: { title: 'Raffke will seine Anteile zurück', text: '„Mein Name steht auf dem Briefkopf, nicht deiner.“ Er schiebt einen Koffer über den Tisch: {g} für 10 %.', need: s => X(s).a >= 10, opts: [
      { k: 'nein', t: 'Behalten', text: 'Der Koffer ist ohnehin hässlich.', win: { z: 5, msg: 'Raffke nimmt den Koffer wieder mit' } },
      { k: 'ja', t: 'Verkaufen', text: 'Mehr, als das Paket gerade wert ist.', win: { ag: 1.35, a: -10, z: -15, msg: '10 % verkauft, mit Aufschlag' } },
      { k: 'mehr', t: 'Den Koffer behalten und die Anteile auch', text: 'Er hat nichts Schriftliches.', p: .5, win: { g: 90, z: 25, h: 4, msg: 'Er merkt es erst im Aufzug' }, lose: { g: -60, z: 10, h: 4, msg: 'Im Koffer war ein Sender. Und ein Anwalt' } }] },
    golf: { title: 'Einladung zum Golf', text: '„Neun Löcher. Verlierst du, zahlst du die Runde. Gewinnst du, lasse ich dich eine Weile in Ruhe. Ehrenwort.“', opts: [
      { k: 'nein', t: 'Absagen', text: 'Du hast keine karierte Hose.', win: { msg: 'Raffke golft allein und schreibt sich gute Zahlen auf' } },
      { k: 'ja', t: 'Ehrlich spielen', text: 'Du triffst den Ball meistens.', cost: 30, p: .7, win: { ruhe: 600, z: -40, msg: 'Zehn Minuten Waffenstillstand' }, lose: { z: -10, msg: 'Der Ball liegt noch im Teich, die Rechnung zahlst du' } },
      { k: 'trick', t: 'Den Caddie bestechen', text: 'Bälle rollen auf einmal bergauf.', cost: 50, p: .9, win: { ruhe: 600, z: -40, g: 30, msg: 'Neun Mal eingelocht. Zehn Minuten Waffenstillstand' }, lose: { z: 15, h: 3, msg: 'Der Caddie arbeitet schon für Raffke' } }] },
    kabel: { title: 'Fremdes Kabel im Keller', text: 'Aus deinem Sicherungskasten führt ein Kabel quer durch die Stadt. Am anderen Ende brummt eine Halle mit rotem Tor.', opts: [
      { k: 'ab', t: 'Kabel abziehen', text: 'Einfach. Etwas langweilig.', win: { P: .97, z: 3, msg: 'Bei Raffke wird es etwas leiser' } },
      { k: 'rech', t: 'Rechnung schicken', text: 'Rückwirkend, mit Mahngebühr.', p: .7, win: { g: 90, z: 6, msg: 'Er hat tatsächlich bezahlt' }, lose: { msg: 'Die Rechnung kam zurück: „Empfänger unbekannt, hihi“' } },
      { k: 'volt', t: 'Mehr Spannung draufgeben', text: 'Viel hilft viel.', cost: 20, p: .8, win: { P: .85, z: 14, h: 3, msg: 'Kurzes Leuchten am Horizont, dann Ruhe' }, lose: { fault: 1, h: 3, msg: 'Die Spannung kam zurück. Bei dir raucht es' } }] },
    paket: { title: 'Ein sehr großes Geschenk', text: 'Vor der Tür steht ein Paket, so groß wie ein Kleiderschrank. Auf der Karte: „Von einem Freund. Nicht Raffke.“ Es niest.', opts: [
      { k: 'zu', t: 'Annahme verweigern', text: 'Freunde niesen nicht.', win: { msg: 'Das Paket trägt sich selbst zurück' } },
      { k: 'auf', t: 'Aufmachen', text: 'Vielleicht ist doch etwas Schönes drin.', p: .6, win: { g: 90, mole: 600, msg: 'Darin saß sein Praktikant. Er will die Seiten wechseln und hat die Portokasse dabei' }, lose: { fault: 1, msg: 'Darin saß sein Praktikant. Mit Zange' } },
      { k: 'post', t: 'Zurück an den Absender', text: 'Per Seefracht, zweite Klasse.', cost: 15, p: .85, win: { P: .93, z: 9, msg: 'Raffke fehlt nun wochenlang ein Mitarbeiter' }, lose: { msg: 'Unfrei verschickt. Es kam zurück, das Porto zahlst du' } }] },
    brand: { title: 'Rauch über Raffkes Halle', text: 'Es qualmt aus dem roten Tor. Raffke steht mit einer Gießkanne davor und tut so, als wäre alles geplant.', opts: [
      { k: 'schau', t: 'Zuschauen', text: 'Jemand verteilt Popcorn.', win: { P: .92, msg: 'Schöner Abend. Bei Raffke fehlt eine Regalreihe' } },
      { k: 'hilf', t: 'Mit löschen', text: 'Mit deinem Kühlwasser.', cost: 20, win: { P: .97, z: -45, ruhe: 420, msg: 'Raffke ist gerührt. Sieben Minuten Ruhe' } },
      { k: 'kauf', t: 'Karten aus der Halle retten', text: 'Und sie ganz aus Versehen mitnehmen.', p: .72, win: { g: 120, P: .88, z: 15, h: 5, msg: 'Leicht angeräuchert, läuft einwandfrei' }, lose: { h: 9, z: 8, msg: 'Die Feuerwehr hat dich beim Retten gefilmt' } }] },
    pille: { title: 'Giftpille', text: '„Bevor du die Mehrheit kriegst, drucke ich neue Aktien. Der Drucker läuft schon.“ Man hört ihn. Er klemmt noch.', only: 1, opts: [
      { k: 'ruhig', t: 'Abwarten', text: 'Das letzte Paket wird etwas teurer.', win: { pr: 1.2, msg: 'Neue Aktien im Umlauf, das letzte Paket kostet 20 % mehr' } },
      { k: 'toner', t: 'Toner aufkaufen', text: 'Den ganzen der Stadt.', cost: 60, win: { z: 8, msg: 'Der Drucker blinkt. Raffke auch' } },
      { k: 'stecker', t: 'Den Stecker ziehen lassen', text: 'Der Hausmeister mag Raffke sowieso nicht.', cost: 20, p: .75, win: { pr: .9, P: .95, z: 12, msg: 'Kein Drucker, keine Aktien. Das letzte Paket wird sogar billiger' }, lose: { pr: 1.3, z: 5, msg: 'Falscher Stecker. Der Drucker läuft jetzt doppelt so schnell, das letzte Paket kostet 30 % mehr' } }] },
  };
  const AUFTRAG = ['die Rechenleistung für das neue Rathaus-Orakel', 'den Dauerauftrag der Lottogesellschaft', 'die Wettervorhersage für die ganze Küste', 'das Hochrechnen der Bundesliga bis zum Jahr 2090', 'die Heizung des Freibads mit Abwärme', 'den Großrechner der Bäckerinnung', 'die Suche nach der größten Primzahl des Landkreises'];

  // ---------- Hilfen ----------
  const X = s => s.x.rivale, num = (v, lo, hi, z = 0) => typeof v == 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : z, span = ([a, b], rnd) => a + rnd() * (b - a), pick = (l, rnd) => l[Math.floor(rnd() * l.length)], nichts = () => {};
  const ST = { sab: 0, fail: 0, sq: 0, lost: 0, duel: 0, over: 0, snap: 0, win: 0, div: 0 };
  const fresh = () => ({ da: 0, P: 0, n: 0, zorn: 0, a: 0, pr: 1, acd: 0, cd: {}, mole: 0, dark: 0, ruhe: 0, fx: [], nx: Z.first, next: '', last: '', sh: null, du: null, case: null, bid: null, kid: 0, k: 0, weg: 0, name: 0, pille: 0, vorn: 0, log: [], msg: 0, st: { ...ST } });
  const isOpen = s => E.hoechst(s) >= Z.loc, da = s => { const x = X(s); return !!x && x.da > 0 && !(x.weg > 0) && isOpen(s); }, name = s => NAMEN[X(s).name % NAMEN.length], base = d => Math.max(d.norm, .5);
  const share = s => { const x = X(s); return !x?.da ? .5 : x.weg > 0 ? 1 : x.n > 0 ? x.n / (x.n + x.P) : .5; };        // eigener Marktanteil
  const markt = s => da(s) || X(s)?.weg > 0 && isOpen(s) ? 1 + Math.max(-Z.marktMax, Math.min(Z.marktMax, (share(s) - .5) * Z.markt)) : 1;
  const stufe = s => { const t = E.hoechst(s); return !X(s)?.da || t < Z.loc ? 0 : t < 5 ? 1 : t < 8 ? 2 : 3; };           // Ausbau seines Firmensitzes auf der Karte
  const laune = s => X(s).zorn < 25 ? 0 : X(s).zorn < 50 ? 1 : X(s).zorn < 75 ? 2 : 3;
  const log = (s, t, w = 0) => { const x = X(s); x.log.unshift([Math.round(s.play), t, w]); x.log.length = Math.min(x.log.length, 6); };
  const zorn = (s, v) => { const x = X(s); x.zorn = Math.min(100, Math.max(0, x.zorn + v)); }, heat = (s, v) => { const c = s.x.contacts; if (c && v) c.h = Math.min(100, Math.max(0, (c.h || 0) + v)); };
  const schlag = (s, f) => { const x = X(s); x.P = Math.max(x.n * Z.min, x.P * f); };
  const gewinn = (s, v) => { E.cash(s, v); if (v > 0) s.free = Math.min(s.run, s.free + v); return v; };                 // zählt wie Handelsgewinn nicht zur Schwierigkeit
  const odds = (s, p) => Math.round(Math.max(.05, p + (X(s).mole > 0 ? .05 : 0) - Z.sabHeat * ((s.x.contacts?.h || 0) / 100) ** 1.5 - Z.sabZorn * X(s).zorn / 100) * 100) / 100; // ganze Prozent, damit die Anzeige genau stimmt
  const gap = (s, rnd) => span(Z.gap, rnd) * (1 - Z.zornGap * X(s).zorn / 100);

  // ---------- Sabotage ----------
  const sab = id => SAB.find(q => q.id == id), sabCost = (s, d, q) => q.sec * base(d), sabP = (s, q) => Math.min(.99, odds(s, q.p));
  const sabWhy = (s, d, q) => !da(s) ? 'weg' : X(s).cd[q.id] > 0 ? 'warten' : q.mole && X(s).mole > 0 ? 'drin' : s.eur < sabCost(s, d, q) ? 'geld' : '';
  function sabotage(s, d, id, emit = nichts, rnd = E.zufall) {
    const x = X(s), q = sab(id); if (!q || sabWhy(s, d, q)) return null; const p = sabP(s, q), cost = sabCost(s, d, q), ok = rnd() < p; s.eur -= cost; x.cd[id] = q.cd;
    const k = ok ? 1 : 2, P0 = x.P, text = pick(ok ? q.ok : q.no, rnd); zorn(s, (q.zorn || 6) * k); heat(s, q.heat * k);
    if (ok) { x.st.sab++; if (q.P) schlag(s, 1 - q.P); if (q.dark) x.dark = q.dark; if (q.mole) { x.mole = q.mole; plane(s, d, rnd); } } else { x.st.fail++; if (!x.ruhe) x.nx = Math.min(x.nx, 25); }
    log(s, text, ok ? 1 : -1); const r = { id, ok, p, cost, text, weg: P0 ? 1 - x.P / P0 : 0 }; emit('rivale:sab', r); return r;
  }

  // ---------- Anteile und Übernahme ----------
  const paket = s => { let i = 0, a = X(s).a; while (a >= Z.kauf.pak[i] && i < Z.kauf.pak.length) a -= Z.kauf.pak[i++]; return i; };
  const wert = (s, pct, i = 0) => Math.max(X(s).P, .5) * Z.kauf.sec * pct / 100 * (1 + Z.kauf.mehr * i) * Z.kauf.k ** Math.min(20, X(s).k);  // so viel sind pct Prozent wert, spätere Pakete und jede weitere Firma in diesem Durchgang teurer
  const preis = s => { const i = paket(s), n = Z.kauf.pak[i]; return n ? wert(s, n, i) * X(s).pr : 0; }, dividende = s => da(s) ? X(s).P * X(s).a / 100 * Z.kauf.div : 0;
  const kaufWhy = (s, d) => !da(s) ? 'weg' : X(s).case?.id == 'pille' ? 'pille' : X(s).acd > 0 ? 'warten' : s.eur < preis(s) ? 'geld' : '';
  function kaufen(s, d, emit = nichts, rnd = E.zufall, free) {
    const x = X(s); if (!da(s) || !free && kaufWhy(s, d)) return null; const i = paket(s), n = Z.kauf.pak[i], c = free ? 0 : preis(s); s.eur -= c; x.a += n; x.pr = 1; x.acd = Z.kauf.pause; zorn(s, Z.kauf.zorn);
    if (x.a >= 51) return uebernahme(s, d, emit); log(s, `Du hältst jetzt ${x.a} % an ${name(s)}`, 1); if (x.a == 40 && !x.pille) { x.pille = 1; x.nx = Math.min(x.nx, 15); x.next = 'pille'; } const r = { a: x.a, c }; emit('rivale:buy', r); return r;
  }
  function uebernahme(s, d, emit = nichts) {
    const x = X(s), g = gewinn(s, Z.win.loot * base(d)), n = name(s); x.k++; x.st.win++; x.weg = Z.win.weg * (1 + Z.win.wegK * (x.k - 1)); x.a = 0; x.pr = 1; x.P = 0; x.pille = 0; x.zorn = 0; x.sh = x.du = x.case = x.bid = null; x.mole = x.dark = x.ruhe = x.acd = 0; x.cd = {}; x.next = '';
    log(s, `${n} gehört dir`, 1); const r = { name: n, g, k: x.k, bonus: bonus(s) }; emit('rivale:win', r); return { win: 1, ...r };
  }
  const bonus = s => Z.win.all * Math.min(Z.win.max, X(s)?.k || 0);

  // ---------- Short-Attacke ----------
  /* Er wettet auf fallende Kurse und macht mit vielen kleinen Orders Unruhe: Der Kurs zittert stärker, aber in beide Richtungen gleich, der Markt bleibt fair.
     Steigt der Kurs auf hi, wird er liquidiert, fällt er auf lo, hat er gewonnen. Bei einem fairen Kurs ist die Chance genau der Abstand zu lo geteilt durch die ganze Strecke */
  const ziele = s => E.COINS.map((c, i) => i).filter(i => E.tradable(s, i) && !(s.tip?.lvl && s.tip.c == i));
  function short(s, d, emit = nichts, rnd = E.zufall, c) {
    const x = X(s), l = ziele(s); if (!l.length || x.sh) return null; const L = (s.x.trade?.pos || []).filter(p => p.dir > 0 && l.includes(p.c)).map(p => p.c), H = l.filter(i => E.holdVal(s, i) > 20 * base(d)).sort((a, b) => E.holdVal(s, b) - E.holdVal(s, a));
    c = c ?? (L.length ? pick(L, rnd) : H[0] ?? (l.includes(s.coin) ? s.coin : pick(l, rnd))); x.sh = { c, wait: Z.short.wait, en: 0, lo: 0, hi: 0, n: 0, m: 0, z: E.COINS[c].tag * Z.short.A * (1 + .5 * x.zorn / 100) }; emit('rivale:short', { c, halt: H.includes(c) || L.includes(c) }); return x.sh;
  }
  const squeeze = s => { const h = X(s).sh, p = h?.en ? s.market[h.c].p : 0; return !h ? 0 : !h.en ? .5 : Math.min(.99, Math.max(.01, (p - h.lo) / (h.hi - h.lo))); }; // Chance, dass es ihn erwischt
  const mobCost = d => Z.short.mobSec * base(d), mobWhy = (s, d) => !X(s).sh?.en ? 'warten' : X(s).sh.m >= Z.short.mob ? 'voll' : s.eur < mobCost(d) ? 'geld' : '';
  function mobil(s, d) { const x = X(s), h = x.sh; if (mobWhy(s, d)) return null; s.eur -= mobCost(d); h.m++; const p = s.market[h.c].p; h.hi = Math.max(p * 1.0002, p + (h.hi - p) * Z.short.mobX); return h; } // Kleinanleger kündigen ihm die geliehenen Coins, sein Liquidationspreis rückt näher
  function market(s, d, rnd, emit, n) {
    const x = X(s), h = x?.sh; if (!h || n != 1 || d.quiet) return; const m = s.market[h.c], tip = s.tip && s.tip.c == h.c && s.tip.a <= 0;
    if (h.wait > 0) { if ((h.wait -= 2) > 0) return; h.en = m.p; h.lo = E.clampP(m.p * (1 - h.z)); h.hi = E.clampP(m.p * (1 + h.z)); return; }
    const p0 = h.p || h.en, q = tip ? 0 : h.z / Math.sqrt(Z.short.dauer / 2) * (1 + h.n / 90), v = 2 * (p0 * Math.hypot(q, E.schritt(h.c))) ** 2; h.n++; if (q) m.p = E.clampP(m.p * (1 + q * (rnd() + rnd() + rnd() + rnd() - 2) * 1.732));
    // Auch zwischen zwei Schritten kann der Kurs die Schwelle berührt haben, sonst wären die angezeigten Chancen zu gut
    const p1 = m.p, traf = (z, k) => k * (p1 - z) >= 0 || k * (p0 - z) < 0 && rnd() < Math.exp(-4 * (z - p0) * (z - p1) / v), up = traf(h.hi, 1); h.p = p1; if (!up && !traf(h.lo, -1)) return; x.sh = null; if (!tip && Math.abs(p1 / p0 - 1) < 4 * q) m.p = E.clampP(up ? h.hi : h.lo); const c = h.c, nm = E.COINS[c].name;
    if (up) { x.st.sq++; schlag(s, 1 - Z.short.minus); zorn(s, 12); const g = gewinn(s, Z.short.loot * base(d)); log(s, `Short Squeeze: Raffke bei ${nm} liquidiert`, 1); emit('rivale:squeeze', { c, ok: true, g }); }
    else { x.st.lost++; schlag(s, 1 + Z.short.plus); zorn(s, -10); log(s, `Raffke hat mit seinem Short auf ${nm} verdient`, -1); emit('rivale:squeeze', { c, ok: false, g: 0 }); }
  }

  // ---------- Bieterduell ----------
  /* Beide bieten abwechselnd auf einen Großauftrag. Was er einbringt (v), weiß keiner genau, nur die Spanne lo bis hi. j = Nummer deines nächsten Gebots, b = sein stehendes Gebot in €.
     Bietet er am Ende mehr, als der Auftrag wert ist, hat er sich verhoben */
  function duel(s, d, emit = nichts, rnd = E.zufall) { const x = X(s), D = Z.duel, m = D.V * base(d) * (.8 + .4 * rnd()), v = m * (1 + D.breit * (2 * rnd() - 1)); x.du = { j: 0, m, v, lo: m * (1 - D.breit), hi: m * (1 + D.breit), b: 0, left: D.left, t: Math.floor(rnd() * AUFTRAG.length) }; emit('rivale:duel', {}); return x.du; }
  const gebot = (s, j = X(s).du.j) => X(s).du.m * (Z.duel.from + Z.duel.step * 2 * j), duelP = s => Z.duel.q[Math.min(X(s).du.j, Z.duel.q.length - 1)];
  function bieten(s, d, emit = nichts, rnd = E.zufall) {
    const x = X(s), u = x.du; if (!u) return null; const c = gebot(s); if (s.eur < c) return null; u.left = Z.duel.left;
    if (rnd() < duelP(s)) { x.du = null; const g = u.v - c; if (g > 0) gewinn(s, g); else s.eur = Math.max(0, s.eur + g); x.st.duel++; zorn(s, 6); log(s, g >= 0 ? 'Großauftrag vor Raffkes Nase geholt' : 'Großauftrag geholt, aber zu teuer', g >= 0 ? 1 : -1); const r = { win: 1, v: u.v, c, g }; emit('rivale:duelEnd', r); return r; }
    u.b = u.m * (Z.duel.from + Z.duel.step * (2 * u.j + 1)); u.j++; return { win: 0, b: u.b };
  }
  function raus(s, d, emit = nichts, auto) {
    const x = X(s), u = x.du; if (!u) return null; x.du = null; const f = u.b / u.v, over = f > 1; if (over) { x.st.over++; schlag(s, 1 - (f > 1.15 ? Z.duel.over[1] : Z.duel.over[0])); zorn(s, 8); } else { x.st.snap++; schlag(s, 1 + Z.duel.snap); }
    log(s, over ? 'Raffke hat für einen Auftrag viel zu viel bezahlt' : 'Raffke bekommt den Großauftrag', over ? 1 : -1); const r = { win: 0, over, v: u.v, b: u.b, auto: !!auto }; emit('rivale:duelEnd', r); return r;
  }

  // ---------- Dialoge ----------
  const optCost = (d, o) => (o.cost || 0) * base(d), optP = (s, o) => o.p == null ? null : odds(s, o.p);
  function start(s, d, id, emit = nichts) { const x = X(s); if (!CASES[id]) return; x.case = { id, left: Z.wait }; emit('rivale:case', { id }); }
  function choose(s, d, k, emit = nichts, rnd = E.zufall, auto) {
    const x = X(s), c = x.case, o = c && CASES[c.id].opts.find(q => q.k == k); if (!o) return null; const cost = optCost(d, o); if (s.eur < cost) return null; const p = optP(s, o), ok = p == null || rnd() < p, r = ok ? o.win : o.lose; s.eur -= cost; x.case = null; let g = 0;
    if (r.ag) g += gewinn(s, wert(s, 10, Math.max(0, paket(s) - 1)) * r.ag); if (r.g > 0) g += gewinn(s, r.g * base(d)); else if (r.g < 0) { const v = Math.min(s.eur, -r.g * base(d)); s.eur -= v; g -= v; }
    if (r.P) schlag(s, r.P); if (r.z) zorn(s, r.z); if (r.h) heat(s, r.h); if (r.a) { x.a = Math.max(0, x.a + r.a); if (x.a < 40) x.pille = 0; } if (r.pr) x.pr = r.pr; if (r.ruhe) x.ruhe = r.ruhe; if (r.mole) { x.mole = Math.max(x.mole, r.mole); } if (r.fault) s.fault = 25; if (r.e) x.fx.push({ t: r.e[0], f: r.e[1], left: r.e[2] });
    if (x.mole > 0) plane(s, d, rnd); log(s, r.msg, ok ? (r.e ? -1 : 1) : -1); const q = { id: c.id, msg: r.msg, ok, risk: p != null, g, cost, auto: !!auto }; emit('rivale:done', q); return q;
  }

  // ---------- Seine Züge ----------
  const ZUG = { short: 'greift eine deiner Währungen an', duel: 'will dir einen Großauftrag wegschnappen', fall: 'heckt etwas gegen dich aus', pille: 'druckt neue Aktien' };
  function plane(s, d, rnd) { const x = X(s); if (x.next) return x.next; const l = [['short', ziele(s).length ? 1 : 0], ['duel', 1], ['fall', 1.6]].map(([k, w]) => [k, k == x.last ? w * .35 : w]); let r = rnd() * l.reduce((a, q) => a + q[1], 0); x.next = (l.find(q => (r -= q[1]) < 0) || l[2])[0]; return x.next; }
  const besetzt = s => { const x = X(s), y = s.x; return !!(x.sh || x.du || x.case || y.contacts?.case || y.contacts?.play || y.events?.choice || y.ki?.call); };
  function zug(s, d, emit, rnd) {
    const x = X(s), k = plane(s, d, rnd); x.next = ''; x.last = k; x.nx = gap(s, rnd); if (k == 'short') { if (short(s, d, emit, rnd)) return; } if (k == 'duel') return void duel(s, d, emit, rnd); if (k == 'pille') return start(s, d, 'pille', emit);
    const l = Object.keys(CASES).filter(id => !CASES[id].only && id != x.lc && (!CASES[id].need || CASES[id].need(s))); x.lc = pick(l, rnd); start(s, d, x.lc, emit);
  }
  // KI-Anfragen wegschnappen. Er meldet sich erst nach einer Weile, dann läuft die Frist ab. Eine Anfrage, über die man gerade verhandelt, lässt er in Ruhe
  function anfragen(s, d, dt, emit, rnd) {
    const x = X(s), k = s.x.ki, B = Z.bid; if (!k) return; const neu = k.off.filter(o => o.id > x.kid); if (neu.length) { x.kid = Math.max(...neu.map(o => o.id)); if (!x.bid && !x.ruhe && x.dark <= 0) { const o = neu[neu.length - 1]; if (rnd() < B.p + B.zorn * x.zorn / 100) x.bid = { id: o.id, in: span(B.in, rnd), left: 0 }; } }
    const b = x.bid; if (!b) return; const o = k.off.find(q => q.id == b.id);
    if (!o) { x.bid = null; if (b.left > 0 && k.con.some(c => c.id == b.id)) { schlag(s, 1 - B.weg); zorn(s, 5); log(s, 'KI-Auftrag vor Raffke unterschrieben', 1); } return; }
    if (b.in > 0) { if ((b.in -= dt) <= 0) { b.in = 0; b.left = Math.min(B.left, Math.max(20, o.left)); o.left = Math.max(o.left, b.left + 2); emit('rivale:bid', { id: o.id, c: o.c, j: o.j }); } return; }
    if (o.log.length > 1 && !o.mak && !b.fair) { b.fair = 1; b.left += 30; o.left = Math.max(o.left, b.left + 2); } // wer verhandelt, bekommt etwas mehr Zeit
    if ((b.left -= dt) <= 0) { x.bid = null; globalThis.KI?.drop(s, b.id); if (k.off.some(q => q.id == b.id)) k.off = k.off.filter(q => q.id != b.id); x.st.snap++; schlag(s, 1 + B.snap); log(s, 'Raffke hat dir einen KI-Auftrag weggeschnappt', -1); emit('rivale:snap', { c: o.c, j: o.j }); }
  }

  function tick(s, d, dt, emit, rnd) {
    const x = X(s); if (!isOpen(s) || !(d.norm > 0)) return; x.n = x.n > 0 ? x.n * (d.norm / x.n) ** Math.min(1, dt / 20) : d.norm;
    for (const k in x.cd) if ((x.cd[k] -= dt) <= 0) delete x.cd[k]; for (const k of ['mole', 'dark', 'ruhe', 'acd']) x[k] = Math.max(0, x[k] - dt); if (x.fx.length) x.fx = x.fx.filter(q => (q.left -= dt) > 0);
    if (x.weg > 0) { if ((x.weg -= dt) > 0) return; x.weg = 0; x.name++; x.P = x.n * Z.start; x.nx = Z.first; x.kid = s.x.ki?.id || 0; log(s, `Raffke ist zurück, jetzt als ${name(s)}`); emit('rivale:back', { name: name(s) }); return; }
    if (!x.da || !(x.P > 0)) { const neu = !x.da; if (neu && besetzt(s)) return; x.da = 1; x.P = x.n * Z.start; x.nx = Z.first; x.kid = s.x.ki?.id || 0; if (neu) emit('rivale:da', { name: name(s) }); return; }
    zorn(s, -Z.cool * dt / 60); x.P *= (x.n * (Z.ziel + Z.zielK * x.k) / x.P) ** (dt / Z.T); x.P = Math.max(x.P, x.n * Z.min); if (x.dark > 0) x.P *= 1 - dt / Z.T * .15;
    const e = dividende(s); if (e > 0) { E.cash(s, e * dt); x.st.div = Math.min(E.MAX, x.st.div + e * dt); }
    const v = share(s); if (x.vorn >= 0 && v < .46) { if (x.vorn) emit('rivale:lead', { vorn: -1 }); x.vorn = -1; } else if (x.vorn <= 0 && v > .54) { if (x.vorn) emit('rivale:lead', { vorn: 1 }); x.vorn = 1; }
    anfragen(s, d, dt, emit, rnd);
    if (x.du && (x.du.left -= dt) <= 0) raus(s, d, emit, true); if (x.case && (x.case.left -= dt) <= 0) choose(s, d, CASES[x.case.id].opts[0].k, emit, rnd, true);
    if (x.ruhe > 0 || x.dark > 0) return; if (x.mole > 0) plane(s, d, rnd); if ((x.nx -= dt) <= 0) { if (besetzt(s)) x.nx = 8; else zug(s, d, emit, rnd); }
  }
  function load(o) {
    const f = fresh(), obj = v => v && typeof v == 'object' && !Array.isArray(v) ? v : null; for (const k of ['P', 'n', 'msg']) f[k] = num(o[k], 0, E.MAX); f.da = o.da ? 1 : 0; f.zorn = num(o.zorn, 0, 100); f.a = [0, 10, 20, 30, 40].includes(o.a) ? o.a : 0; f.pr = num(o.pr, .5, 2, 1); f.acd = num(o.acd, 0, Z.kauf.pause); f.mole = num(o.mole, 0, 900); f.dark = num(o.dark, 0, 180); f.ruhe = num(o.ruhe, 0, 900); f.nx = num(o.nx, 0, 900, Z.first); f.k = Math.floor(num(o.k, 0, 999)); f.weg = num(o.weg, 0, 1e5); f.name = Math.floor(num(o.name, 0, 9999)); f.pille = o.pille ? 1 : 0; f.vorn = Math.sign(num(o.vorn, -1, 1)); f.kid = Math.floor(num(o.kid, 0, 1e12));
    f.next = ZUG[o.next] ? o.next : ''; f.last = ZUG[o.last] ? o.last : ''; if (CASES[o.lc]) f.lc = o.lc; for (const q of SAB) { const v = num(o.cd?.[q.id], 0, q.cd); if (v) f.cd[q.id] = v; } for (const k in ST) f.st[k] = num(o.st?.[k], 0, E.MAX);
    f.fx = (Array.isArray(o.fx) ? o.fx : []).filter(obj).slice(0, 5).map(q => ({ t: String(q.t || '').slice(0, 60), f: num(q.f, .8, 1.2, 1), left: num(q.left, 0, 900) })); f.log = (Array.isArray(o.log) ? o.log : []).filter(q => Array.isArray(q) && typeof q[1] == 'string').slice(0, 6).map(q => [num(q[0], 0, E.MAX), q[1].slice(0, 200), Math.sign(num(q[2], -1, 1))]);
    const h = obj(o.sh), c = h && E.COINS[h.c]; if (c && !c.fix && num(h.z, 0, 1) > 0 && (h.wait > 0 || h.lo > 0 && h.hi > h.lo && h.en > 0)) f.sh = { c: h.c, wait: num(h.wait, 0, Z.short.wait), en: num(h.en, 0, 1e9), lo: num(h.lo, 0, 1e9), hi: num(h.hi, 0, 1e9), ...(h.p > 0 && { p: num(h.p, 0, 1e9) }), n: Math.floor(num(h.n, 0, 1e5)), m: Math.floor(num(h.m, 0, Z.short.mob)), z: num(h.z, 0, 1) };
    const u = obj(o.du); if (u && num(u.m, 0, E.MAX) > 0 && num(u.v, 0, E.MAX) > 0) f.du = { j: Math.floor(num(u.j, 0, 99)), m: num(u.m, 0, E.MAX), v: num(u.v, 0, E.MAX), lo: num(u.lo, 0, E.MAX), hi: num(u.hi, 0, E.MAX), b: num(u.b, 0, E.MAX), left: num(u.left, 0, Z.duel.left), t: Math.floor(num(u.t, 0, AUFTRAG.length - 1)) };
    if (CASES[o.case?.id]) f.case = { id: o.case.id, left: num(o.case.left, 0, Z.wait) }; const b = obj(o.bid); if (b && b.id > 0) f.bid = { id: Math.floor(num(b.id, 0, 1e12)), in: num(b.in, 0, 60), left: num(b.left, 0, 90), ...(b.fair && { fair: 1 }) }; return f;
  }
  [['rv1', 'Klebrige Finger', 'Raffke zum ersten Mal sabotiert', x => x.st.sab >= 1], ['rvS', 'Short Squeeze', 'Raffke bei einem Short liquidiert', x => x.st.sq >= 1], ['rvW', 'Feindliche Übernahme', 'Raffke Mining aufgekauft', x => x.st.win >= 1], ['rv5', 'Wer zuletzt rafft', 'Raffke fünfmal aufgekauft', x => x.st.win >= 5]].forEach(([id, name, text, ok]) => E.ACH.push({ id, name, text, ok: s => !!X(s) && ok(X(s)) }));

  return E.use({
    voll(s, d) { const x = X(s); if (x.da) return; x.da = 1; x.n = base(d); x.P = x.n * Z.start; }, // Sandbox: Raffke ist schon da
    id: 'rivale', Z, NAMEN, SAB, CASES, AUFTRAG, ZUG, fresh, load, state: X, isOpen, da, name, share, markt, stufe, laune, odds, sab, sabCost, sabP, sabWhy, sabotage, paket, wert, preis, dividende, kaufWhy, kaufen, uebernahme, bonus, short, squeeze, mobCost, mobWhy, mobil, duel, gebot, duelP, bieten, raus, optCost, optP, start, choose, plane, zug, tick, market,
    pre(s, d) { const x = X(s); if (!x) return; d.all *= markt(s) * (1 + bonus(s)); if (isOpen(s)) for (const q of x.fx) d.all *= q.f; },
    derive(s, d) { d.rivE = dividende(s); d.net += d.rivE; },
    revalue(x, n) { x.P = n(x.P); x.n = n(x.n); x.du = null; },
    fork(a) { const f = fresh(); if (a) { f.st = { ...a.st }; f.da = a.da; f.name = a.name + (a.weg > 0 ? 1 : 0); } return f; }, // auch Raffke fängt neu an, die Anteile sind weg
    offline(s, d, sec) { const x = X(s), e = dividende(s) * Math.min(sec, d.offH * 3600) * Math.min(1, d.off); if (x.case) x.case.left = Math.max(x.case.left, 30); if (e > 0) { E.cash(s, e); x.st.div = Math.min(E.MAX, x.st.div + e); if (sec > 60) x.msg += e; } },
  });
})();
if (typeof globalThis != 'undefined') globalThis.Rivale = Rivale;
