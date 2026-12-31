/* Kontakte und Finanzaufsicht (kein DOM): vier erfundene Personen, jede mit eigenem Glücksspiel und festen Vorteilen ab einem gewissen Vertrauen. Oberfläche: ui-contacts.js.
   fahrt (Ramona): Ware über fünf Stationen schmuggeln, an jeder zwischen zwei Wegen wählen oder verkaufen. umschlag (Timo): einer von vier Umschlägen. wuerfel (Bodo): um die eigene Akte. kurs (Victoria): eine Absprache immer weiter ausbauen, bis man sie startet oder sie platzt.
   Insider-Infos stimmen immer, ein Umschlag kann aber leer sein. Jede Chance, die angezeigt wird, ist die echte.
   Jeder Deal und auffälliges Handeln (sehr hoher Einsatz über dem Handelslimit, viele schnelle Geschäfte, Rugpull) steigern den Verdacht h (0 bis 100). Er senkt die Chancen in den Spielen und ruft die Finanzaufsicht. Wer sauber spielt, hat 0 und bekommt höchstens Post vom Netzbetreiber, weil der große Stromanschluss nicht angemeldet ist.
   Zustand s.x.contacts = { h, p:{Person: {t Vertrauenspunkte, cd Pause, off abgetaucht (s)}}, play: laufendes Spiel | null (siehe START), due:[geplante Folgen {in,id,p,F}], mal:[Auflagen {id,left}],
   case: offener Fall {id,p,F,left} | null, calm (s bis zur nächsten Prüfung), debt, tid/tn/rugs (zuletzt gesehene Geschäfte), churn, post:{site, in} (Post zum Stromanschluss, einmal je Standort), st, wall, back, backD, backU, backT, backH (erstattete Insider-Upgrades, Deko, entfernte Upgrades, billigere Mitarbeiter, ausgezahlte Hebel-Trades, €), backO (1 = Hebel-Orders gestrichen), backS (ausgezahlte Shitcoins, €), gut (Erstattung für die acht alten Kontakte in Sekunden Ertrag), neu }.
   Beträge hängen an d.norm (Ertrag je Sekunde beim mittleren Kurs), am Handelslimit oder am Bargeld, damit sie in jede Spielphase passen. Abwesend steht alles still, nur der Verdacht sinkt. */
const Contacts = (() => {
  // ---------- Zahlen ----------
  const Z = {
    cool: 1.6,                                    // Verdacht sinkt je Minute
    lvl: [1, 3, 6, 10, 15],                       // Vertrauenspunkte für Stufe 1 bis 5
    heatRisk: .45, trustRisk: .05, playHeat: .1,  // Erwischt: Aufschlag bei vollem Verdacht, Nachlass je Vertrauensstufe. playHeat: so viel schlechter stehen die Chancen in Spielen bei vollem Verdacht
    secu: [.012, .3],                             // Security senkt das Risiko je wirksamer Stufe, höchstens
    fine: 4, fineCash: .2, fineSec: 60,           // Strafe: so viel mal der Preis, höchstens dieser Anteil des Geldes (oder so viele Sekunden Ertrag)
    off: 300, wait: 90, hold: 180,                // so lange taucht jemand ab, Bedenkzeit im Dialog, so lange wartet ein Fall auf ein laufendes Spiel
    post: [.5, 240, 1200, .3], postLoc: 2,        // Stromanschluss: Chance je Standort, frühestens und spätestens nach s, Anteil der Polizei darunter, ab diesem Standort
    calm: 240, watch: 35, hunt: [.02, .1],        // Ruhe nach einer Prüfung, ab diesem Verdacht prüft die Aufsicht auch ohne Anlass (Chance je Minute)
    // Aufsicht bei Futures, je Hebel ab: [Hebel, Verdacht, Chance auf eine Prüfung ohne jeden Verdacht]. Ohne Verdacht bleibt sie immer klein (Wunsch vom 29.12.2026), mit Verdacht steigt sie, bei hohem Hebel schneller
    hebel: [[100, 16, .04], [50, 11, .03], [25, 7, .02], [10, 3, .01]], klein: .3, // klein = Positionen unter diesem Anteil des Positionslimits fallen niemandem auf
    buss: 2,                                      // Strafhöhe F bei Handelsfällen: so viel mal Margin plus Gewinn. Jede Strafe dort nimmt mindestens das 0,55-Fache davon, also immer mehr als Einsatz und Gewinn zusammen
    wall: 1e4,                                    // wie bei den Ereignissen: länger ohne Takt (ms) gilt als abwesend, dann wirkt nichts
    // Schmuggelfahrt: Stationen, Warenwert am Start (Anteil des Einsatzes), Aufschlag am Ziel, Chance auf dem ruhigen und dem wilden Weg, Wert je Weg (Chance mal Aufschlag), Verdacht und Risiko einer Anzeige, wenn sie scheitert
    ride: { n: 5, start: .88, goal: 1.12, p: [[.94, .99], [.68, .88]], ev: [.95, 1.06], heat: 6, bust: .12 },
    // Umschläge: Stärke je Fund (leer, klein, groß, Hauptgewinn) und Chance, dass der eine große ein Hauptgewinn ist
    info: [.25, .2],                              // Vorab-Info: Stärke von, Zufall dazu
    env: { A: [0, .16, .36, .65], jack: .25 },
    dice: { lose: 12, calm: 600 },                // verlorener Wurf: Verdacht dazu; gewonnener: so lange keine Prüfung
    pump: { A: [.16, .26, .4, .58, .85], p: [.96, .91, .85, .78], heat: 7, bust: .2, risk: .02 }, // Kurs treiben: Stärke je Stufe, Chance der nächsten Stufe, Verdacht je Stufe, Anzeige beim Platzen, Risiko je Stufe nach dem Start
  };
  /* Personen: loc = ab diesem Standort, mal = Auflage, wenn es auffliegt, perks = feste Vorteile ab Vertrauen lvl (fx = Faktoren wie in derive, guard = Risiko, warn = Vorwarnung vor Ereignissen), deals: id, name, text, info (Wirkung), risk, heat, cd Pause danach,
     cost: { sec: Ertrag, eur: Anteil des Bargelds (höchstens 3 mal sec), cap: Anteil des Handelslimits ohne den Faktor B.capX } (der höchste zählt), g = Spiel, sizes = wählbare Einsätze { name, sec, heat, lvl }, tip Stufe der Insider-Info, cool Verdacht senken */
  const LIST = [
    { id: 'import', name: 'Ramona Kistner', job: 'Schmugglerin', loc: 1, mal: 'pruef', text: 'Ihre Kartons haben nie einen Absender.', perks: [
      { lvl: 2, text: 'Der Container: der größte Einsatz' }, { lvl: 4, text: 'Einmal je Fahrt findet sie zwei andere Wege für dich' }], deals: [
      { id: 'a', g: 'fahrt', name: 'Schmuggelfahrt', text: 'Fünf Stationen bis zum Ziel. An jeder wählst du den Weg oder verkaufst.', info: 'Die Ware wird unterwegs immer mehr wert. Oder ist weg.', cd: 210, risk: 0,
        sizes: [{ name: 'Kofferraum', sec: 90, heat: 4 }, { name: 'Lieferwagen', sec: 240, heat: 7 }, { name: 'Container', sec: 600, heat: 12, lvl: 2 }] }] },
    { id: 'presse', name: 'Timo Schlagzeil', job: 'Börsenreporter', loc: 2, mal: 'limit', text: 'Weiß alles eine Stunde vor der Zeitung.', perks: [
      { lvl: 2, text: 'Er hält einen der vier Umschläge für dich gegen das Licht' }, { lvl: 4, text: 'Warnt dich vor jedem Ereignis', fx: { warn: 1 } }], deals: [
      { id: 'a', g: 'umschlag', name: 'Vier Umschläge', text: 'Er mischt sie vor deinen Augen. Schlecht, aber ehrlich.', info: 'Einer ist leer, einer gut, zwei sind richtig gut', risk: .04, heat: 7, cd: 120, cost: { cap: .085, sec: 27 } },
      { id: 'b', name: 'Vorab-Info', text: 'Ein Zettel unter der Kaffeetasse.', info: 'Sicher: welcher Kurs sich bewegt, wann und wie weit', risk: .06, heat: 11, cd: 180, cost: { cap: .1, sec: 30 }, tip: 2 }] },
    { id: 'polizei', name: 'Bodo Aktenberg', job: 'Kriminalkommissar', loc: 3, mal: 'pruef', text: 'Verliert ständig wichtige Unterlagen.', perks: [
      { lvl: 2, text: 'Risiko, erwischt zu werden, −30 %', fx: { guard: .7 } }, { lvl: 4, text: 'Ein verlorener Wurf macht keinen Verdacht' }], deals: [
      { id: 'a', g: 'wuerfel', name: 'Würfeln um deine Akte', text: 'Du wirfst drei Würfel, die besten zwei zählen. Er hat nur zwei, und Gleichstand gehört dir.', info: 'Gewonnen: Verdacht auf null und 10 Minuten keine Prüfung', risk: 0, heat: 0, cd: 60, cost: { sec: 45 } },
      { id: 'b', name: 'Akte verlegt', text: 'Zuletzt gesehen in der Kantine.', info: 'Sicher: Verdacht −30', risk: 0, heat: 0, cd: 240, cost: { sec: 45, eur: .02 }, cool: 30 }] },
    { id: 'fonds', name: 'Victoria von Haien', job: 'Hedgefonds-Managerin', loc: 4, mal: 'limit', text: 'Lächelt nur, wenn andere nervös werden.', perks: [
      { lvl: 2, text: 'Positionslimit +25 %, Handelsgebühren −50 %', fx: { cap: 1.25, feeM: .5 } }, { lvl: 4, text: 'Schürferlös +6 %', fx: { sell: 1.06 } }], deals: [
      { id: 'a', g: 'kurs', name: 'Kurs treiben', text: 'Je mehr mitmachen, desto stärker. Und desto eher plaudert jemand.', info: 'Du bestimmst Währung, Richtung und wann es losgeht', risk: 0, heat: 6, cd: 300, cost: { cap: .18, sec: 55 } }] },
  ];
  const BY = Object.fromEntries(LIST.map(p => [p.id, p])), deal = (p, k) => BY[p]?.deals.find(q => q.id == k);
  // Wege der Schmuggelfahrt: ruhig und wild. Eine Station nimmt aus jeder Reihe einen
  const WAYS = [
    [['Feldweg', 'Holprig, aber ohne Blaulicht.'], ['Alte Landstraße', 'Hinter einem Traktor fällt niemand auf.'], ['Nachtfähre', 'Der Kapitän schläft meistens.'], ['Umweg über drei Dörfer', 'Alle winken. Keiner fragt.'], ['Waldweg', 'Nur ein Reh hat etwas gesehen.']],
    [['Autobahn', 'Drei Spuren, zwei Streifenwagen.'], ['Direkt durch den Zoll', 'Laut Papieren sind es Toaster.'], ['Hafen bei Tag', 'Freundlich lächeln und nicht anhalten.'], ['Polizeikontrolle', 'Heute ist Tag der offenen Heckklappe.'], ['Durchs Regierungsviertel', 'Wer hier parkt, gehört dazu.']]];
  const FAIL = ['Der Zoll hat den Wagen geöffnet. Es waren keine Toaster.', 'Der Spürhund mochte die Ladung sehr.', 'Der Fahrer ist mit der Ware nach Süden abgebogen.', 'Eine Mautstation hat Fragen gestellt. Viele Fragen.'];
  const CREW = ['nur ihr zwei', 'ein Reeder mit Langeweile', 'drei Banker vom Golfplatz', 'ein sehr reicher Prinz', 'eine halbe Zentralbank'];
  // Auflagen nach einem Fall: wirken eine Weile gegen dich
  const MAL = {
    limit: { name: 'Positionslimit halbiert', fx: { cap: .5 }, dur: 300 }, sperre: { name: 'Positionslimit −80 %', fx: { cap: .2 }, dur: 240 },
    strom: { name: 'Nachberechnung: Strom +30 %', fx: { strom: 1.3 }, dur: 300 }, pruef: { name: 'Prüfer im Haus: Karten −8 %', fx: { all: .92 }, dur: 240 },
  };
  /* Fälle: Dialoge mit Auswahl. who = wer fragt, opts: k Kennung, t, text, cost (mal Strafe F), p Chance, need (wann es die Möglichkeit gibt), win/lose: { f Strafe mal F, h Verdacht, g Belohnung in Sekunden Ertrag, mal, close offene Positionen schließen, rat Kontakt verpfeifen, tr Vertrauen des Kommissars, msg }
     Die erste Möglichkeit ist immer sicher und gilt, wenn man nicht antwortet. sec = Strafe in Sekunden Ertrag, wenn der Anlass keine eigene Höhe hat */
  const AMT = 'Dr. Agnes Sorgfalt, Finanzaufsicht', copper = s => s.maxLoc >= BY.polizei.loc && level(X(s).p.polizei?.t || 0) >= 1 && !(X(s).p.polizei?.off > 0);
  const CALL = { k: 'cop', t: 'Kommissar Aktenberg anrufen', text: 'Er schuldet dir noch einen Gefallen.', p: .7, need: copper, win: { h: -25, msg: 'Die Akte ist unauffindbar' }, lose: { f: 1.3, h: 10, tr: -2, msg: 'Aktenberg war nicht allein im Büro' } };
  const CASES = {
    bust: { title: 'Erwischt!', who: 'Kripo, Abteilung Wirtschaft', text: 'Der Deal mit {p} ist aufgeflogen. Zwei Leute in Mänteln stehen vor deinen Karten.', opts: [
      { k: 'pay', t: 'Strafe zahlen', text: 'Teuer, aber danach ist Ruhe.', win: { f: 1, h: -30, msg: 'Strafe bezahlt' } },
      { k: 'law', t: 'Anwältin einschalten', text: 'Sie findet Formfehler in Einkaufszetteln.', cost: .2, p: .55, win: { h: -20, msg: 'Verfahren eingestellt' }, lose: { f: 1.3, h: -20, msg: 'Der Richter fand sie nicht lustig' } },
      { k: 'rat', t: 'Auspacken', text: '{p} ist dann sauer und lange weg.', win: { f: .3, h: -45, rat: 1, msg: 'Kronzeuge mit Rabatt' } }, CALL] },
    einsatz: { title: 'Auffällig hohes Risiko', who: AMT, sec: 50, text: '„So viel Geld auf eine einzige Wette? Entweder wissen Sie etwas, oder Sie wissen gar nichts. Was davon ist es?“', opts: [
      { k: 'pay', t: 'Strafe zahlen', text: 'Mehr als Einsatz und Gewinn zusammen, aber danach ist Ruhe.', win: { f: .55, h: -40, msg: 'Strafe bezahlt, Akte zu' } },
      { k: 'doc', t: 'Unterlagen vorlegen', text: 'Sie liest jede Seite. Zweimal.', p: .5, win: { h: -25, mal: 'limit', msg: 'Geprüft, mit Auflagen' }, lose: { f: .75, h: -10, msg: 'Seite 14 fehlte. Seite 14 war wichtig' } },
      { k: 'boy', t: 'Der Praktikant war es', text: 'Er wird rot. Das kann helfen.', p: .4, win: { h: -25, msg: 'Sie gibt ihm ein Taschenbuch über Risiko' }, lose: { f: 1, h: 10, msg: 'Er hatte an dem Tag Berufsschule' } }, CALL] },
    insider: { title: 'Verdächtig gutes Timing', who: AMT, sec: 70, text: '„Sie steigen ein, eine Minute später bewegt sich der Kurs. Haben Sie eine Kristallkugel oder ein Telefon?“', opts: [
      { k: 'self', t: 'Reue zeigen', text: 'Kleinste Strafe, warmer Händedruck.', win: { f: .6, h: -35, msg: 'Reue wirkt strafmildernd' } },
      { k: 'gut', t: '„Reines Bauchgefühl“', text: 'Ihr Blick wandert zu deinem Bauch.', p: .5, win: { h: -15, msg: 'Sie notiert: hat Bauchgefühl' }, lose: { f: 1, h: 10, msg: 'Der Bauch hatte eine Telefonnummer' } },
      { k: 'del', t: 'Chats löschen', text: 'Alles oder nichts.', p: .4, win: { h: -50, msg: 'Keine Chats, kein Fall' }, lose: { f: 1.4, h: 15, mal: 'limit', msg: 'Es gab eine Sicherung' } }, CALL] },
    gewinn: { title: 'Zu schön, um wahr zu sein', who: AMT, sec: 60, text: '„Glückwunsch zum Gewinn. In meinen zwanzig Jahren hatten drei Leute so viel Glück. Zwei davon besuche ich sonntags.“', opts: [
      { k: 'tax', t: 'Nachzahlung mit Zuschlag', text: 'Einsatz und Gewinn sind weg, und noch etwas mehr.', win: { f: .55, h: -30, msg: 'Quittung mit Smiley' } },
      { k: 'show', t: 'Strategie erklären', text: 'Mit Folien. Vielen Folien.', p: .6, win: { h: -20, msg: 'Nach Folie 40 geht sie freiwillig' }, lose: { f: .8, h: 5, msg: 'Folie 12 war der Chat mit dem Tipp' } },
      { k: 'job', t: 'Ihr einen Beraterposten anbieten', text: 'Firmenwagen inklusive.', cost: .15, p: .5, win: { h: -60, msg: 'Sie nimmt den Kombi' }, lose: { f: 1.4, h: 20, msg: 'Das war das Falscheste, was du sagen konntest' } }, CALL] },
    schein: { title: 'Kaufen, verkaufen, kaufen', who: AMT, sec: 50, text: '„So viele Geschäfte in so kurzer Zeit. Handeln Sie, oder tippen Sie nur gern?“', opts: [
      { k: 'stop', t: 'Eine Pause versprechen', text: 'Sie stellt dir eine Eieruhr hin.', win: { h: -30, mal: 'sperre', msg: 'Die Eieruhr läuft' } },
      { k: 'bot', t: 'Auf den Bot schieben', text: 'Der kann sich nicht wehren.', p: .6, win: { h: -20, msg: 'Der Bot wird verwarnt' }, lose: { f: 1, h: 5, msg: 'Der Bot hat Protokoll geführt' } },
      { k: 'pay', t: 'Bußgeld sofort zahlen', text: 'Ohne Diskussion, mit Beleg.', win: { f: .6, h: -35, msg: 'Beleg abgeheftet' } }, CALL] },
    konto: { title: 'Woher kommt das Geld?', who: AMT, sec: 80, text: '„Ihre Buchhaltung ist ein Schuhkarton. Darin liegen ein Döner-Gutschein und sehr viele Fragen.“', opts: [
      { k: 'open', t: 'Alles offenlegen', text: 'Prüfer ziehen für eine Weile ein.', win: { f: .3, h: -40, mal: 'pruef', msg: 'Die Prüfer mögen deinen Kaffee' } },
      { k: 'law', t: 'Steuerberater vorschicken', text: 'Er spricht fließend Paragraf.', cost: .25, p: .65, win: { h: -35, msg: 'Sie verstehen sich prächtig' }, lose: { f: .9, h: -10, msg: 'Er hat den falschen Karton gebracht' } },
      { k: 'env', t: 'Umschlag liegen lassen', text: 'Ganz zufällig neben ihrer Tasse.', cost: .5, p: .5, win: { h: -100, msg: 'Der Umschlag ist weg, die Fragen auch' }, lose: { f: 1.5, h: 20, mal: 'limit', msg: 'Im Umschlag war auch deine Visitenkarte' } }, CALL] },
    netz: { title: 'Post vom Netzbetreiber', who: 'Netzgesellschaft Mittelwald', sec: 60, text: '„Ihr Anschluss ist als Zweipersonenhaushalt gemeldet. Sie verbrauchen so viel wie eine Kleinstadt mit Schwimmbad. Bitte melden Sie Anlage und Gewerbe an.“', opts: [
      { k: 'reg', t: 'Alles nachmelden', text: 'Drei Formulare und eine Gebühr.', win: { f: .4, msg: 'Angemeldet, mit Stempel' } },
      { k: 'sit', t: 'Aussitzen', text: 'Vielleicht vergessen sie es.', p: .5, win: { msg: 'Der Brief liegt jetzt unter der Heizung' }, lose: { f: 1, h: 8, mal: 'strom', msg: 'Sie haben es nicht vergessen' } },
      { k: 'env', t: 'Den Prüfer schmieren', text: 'Er mag Pralinen. Und Bargeld.', cost: .25, p: .75, win: { h: 6, msg: 'Der Zähler war wohl kaputt' }, lose: { f: 1.2, h: 18, msg: 'Er mag vor allem Dienstvorschriften' } }] },
    plantage: { title: 'Polizei! Aufmachen!', who: 'Drogenfahndung mit Spürhund', sec: 60, text: 'Riesiger Stromverbrauch, warme Fenster, ständiges Summen: Die Fahnder sind sicher, dass hier eine Plantage steht.', opts: [
      { k: 'open', t: 'Tür aufmachen', text: 'Es sind doch nur Grafikkarten.', win: { msg: 'Nur Grafikkarten. Der Hund ist enttäuscht' } },
      { k: 'tour', t: 'Führung anbieten', text: 'Mit Kaffee und Vortrag über Hashraten.', p: .65, win: { g: 90, msg: 'Zwei Beamte schürfen jetzt auch. Sie haben Eintritt bezahlt' }, lose: { f: .3, msg: 'Ein Beamter ist über ein Kabel gestolpert' } },
      { k: 'joke', t: '„Die Ernte ist im Keller“', text: 'Kommt sehr auf den Humor an.', p: .4, win: { g: 200, msg: 'Schallendes Gelächter, das Video geht um die Welt' }, lose: { f: .8, h: 10, mal: 'pruef', msg: 'Niemand hat gelacht. Nicht mal der Hund' } }] },
    rug: { title: 'Fragen zu deinem Coin', who: AMT, sec: 90, text: '„Ihr Coin ist verschwunden, das Geld der Anleger auch. Sie sind noch da. Das macht es einfach.“', opts: [
      { k: 'pay', t: 'Teil der Beute zurückgeben', text: 'Tut weh, wirkt aber ehrlich.', win: { f: 1, h: -40, msg: 'Die Anleger winken zögerlich' } },
      { k: 'hack', t: '„Wir wurden gehackt“', text: 'Der Klassiker.', p: .45, win: { h: -20, msg: 'Sie sucht jetzt den Hacker' }, lose: { f: 1.6, h: 10, msg: 'Der Hacker hatte dein Passwort' } },
      { k: 'law', t: 'Anwältin einschalten', text: 'Sie hatte selbst welche von den Coins.', cost: .2, p: .5, win: { h: -20, msg: 'Verfahren eingestellt' }, lose: { f: 1.2, msg: 'Sie vertritt jetzt die Anleger' } }, CALL] },
  };

  // ---------- Hilfen ----------
  const X = s => s.x.contacts, num = (v, lo, hi, z = 0) => typeof v == 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : z, base = d => Math.max(d.norm, .5);
  const fresh = () => ({ h: 0, p: {}, play: null, due: [], mal: [], case: null, calm: 0, debt: 0, tid: 0, tn: 0, rugs: -1, churn: 0, post: { site: -1, in: -1 }, st: { n: 0, bust: 0, fine: 0, ride: 0, goal: 0, top: 0, plus: 0 }, wall: 0, back: 0, backD: 0, backU: 0, backT: 0, backH: 0, backO: 0, backS: 0, boerse: 0, gut: 0, neu: 0 });
  const person = (s, id) => X(s).p[id] || (X(s).p[id] = { t: 0, cd: 0, off: 0 }), level = t => Z.lvl.filter(n => t >= n).length, trust = (s, id) => level(X(s).p[id]?.t || 0);
  const live = s => { const x = X(s); return !!x && Date.now() - x.wall < Z.wall; }, isOpen = (s, id) => s.maxLoc >= BY[id].loc, perk = (s, id, l) => trust(s, id) >= l && isOpen(s, id) && !(X(s).p[id].off > 0);
  // alle Faktoren, die gerade wirken: Vorteile der Kontakte (immer) und Auflagen (nur, solange man da ist)
  function effects(s) { const r = {}, x = X(s), add = f => { for (const k in f) r[k] = (r[k] || 1) * f[k]; }; if (!x) return r; for (const p of LIST) for (const v of p.perks) if (v.fx && perk(s, p.id, v.lvl)) add(v.fx); if (live(s)) for (const m of x.mal) add(MAL[m.id].fx); return r; }
  const heat = (s, v) => { const x = X(s); x.h = Math.min(100, Math.max(0, x.h + v)); };
  const price = (s, d, p, k, o = {}) => { if (k.sizes) return Math.max(20, (k.sizes[o.z] || k.sizes[0]).sec * base(d)); const c = k.cost; return Math.max(20, (c.sec || 0) * base(d), Math.min((c.eur || 0) * s.eur, 3 * (c.sec || 0) * base(d)), (c.cap || 0) * d.tradeCap / E.B.capX) * (1 - .03 * trust(s, p)); };
  const shield = (s, d) => (effects(s).guard || 1) * (1 - Math.min(Z.secu[1], Z.secu[0] * (d.staffPow?.[6] || 0)));
  const hot = s => (X(s).h / 100) ** 1.5;
  const risk = (s, d, p, k) => k.risk ? Math.min(.9, (k.risk + Z.heatRisk * hot(s)) * shield(s, d) * (1 - Z.trustRisk * trust(s, p))) : 0; // Risiko, bei diesem Deal erwischt zu werden
  const odds = (s, p) => Math.round(Math.max(.05, p - Z.playHeat * hot(s)) * 100) / 100; // Chance in einem Spiel, bei Verdacht schlechter; ganze Prozent, damit die Anzeige genau stimmt
  const capFine = (s, d, f) => Math.min(f, Math.max(Z.fineSec * base(d), s.eur * Z.fineCash)), fine = (s, d, p, k) => capFine(s, d, price(s, d, p, k) * Z.fine * (1 + X(s).h / 200));
  // Warum geht es gerade nicht? '' = es geht. o = { c Währung, dir Richtung, z Einsatz }
  function why(s, d, p, k, o = {}) {
    const x = X(s), q = x.p[p]; if (!isOpen(s, p)) return 'zu'; if (x.case) return 'fall'; if (x.play) return 'spiel'; if (q?.off > 0) return 'weg'; if (x.debt > 0) return 'schuld'; if (q?.cd > 0) return 'warten';
    if (k.sizes && trust(s, p) < (k.sizes[o.z]?.lvl || 0)) return 'vertrauen'; if ((k.tip || k.g == 'umschlag' || k.g == 'kurs') && s.tip?.lvl > 0) return 'tipp'; if (k.g == 'kurs' && !(E.COINS[o.c] && E.tradable(s, o.c))) return 'coin'; if ((k.cool || k.g == 'wuerfel') && x.h < 5) return 'sauber';
    return s.eur < price(s, d, p, k, o) ? 'geld' : '';
  }
  const bust = (s, d, p, F, wait) => X(s).due.push({ in: wait, id: 'bust', p, F: capFine(s, d, F) });
  function win(s, v, e) { s.eur = Math.min(E.MAX, s.eur + v); const w = v - e; X(s).st.plus += w; if (w > 0) for (const k of ['free', 'run', 'life']) s[k] = Math.min(E.MAX, s[k] + w); } // wie ein Handelsgewinn: zählt nicht zur Schwierigkeit

  // ---------- Spiele ----------
  const rand = (a, b, rnd) => a + (b - a) * rnd(), swing = (c, A) => A * E.COINS[c].tag * 2; // Stärke einer Absprache: Bewegung gemessen an der üblichen Tagesschwankung
  const ways = (s, rnd) => WAYS.map((l, i) => { const p = rand(...Z.ride.p[i], rnd); return { t: Math.floor(rnd() * l.length), p: odds(s, p), m: Math.round(Math.max(1.02, rand(...Z.ride.ev, rnd) / p) * 100) / 100 }; }); // der Aufschlag richtet sich nach der Chance ohne Verdacht
  const START = { // Zustand eines Spiels: g Spiel, p Person, e Einsatz, t Alter in s
    fahrt: (s, e, o, rnd) => ({ z: o.z, v: e * Z.ride.start, n: 0, re: perk(s, 'import', 4) ? 1 : 0, w: ways(s, rnd) }),                       // z Größe, v Wert der Ware, n geschaffte Stationen, re = noch einmal andere Wege, w die zwei Wege { t Text, p Chance, m Aufschlag }
    umschlag: (s, e, o, rnd) => { const c = [0, 1, 2, rnd() < Z.env.jack ? 3 : 2]; for (let i = 3; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } return { c, see: perk(s, 'presse', 2) ? Math.floor(rnd() * 4) : -1 }; }, // c Inhalt je Umschlag, see gegen das Licht gehalten
    kurs: (s, e, o) => ({ c: o.c, dir: o.dir < 0 ? -1 : 1, n: 0, q: odds(s, Z.pump.p[0]) }),                 // n Stufe, q Chance der nächsten
  };
  // Deal machen. Rückgabe null oder { cost, p, k, heat, dice? }
  function make(s, d, pid, kid, o = {}, emit = () => {}, rnd = E.zufall) {
    const k = deal(pid, kid), x = X(s); if (!k) return null; if (k.sizes) o = { ...o, z: k.sizes[o.z] ? o.z : 0 }; if (why(s, d, pid, k, o)) return null;
    const q = person(s, pid), cost = price(s, d, pid, k, o), F = fine(s, d, pid, k), pb = risk(s, d, pid, k), r = { cost, p: pid, k: kid }; s.eur -= cost; x.wall = Date.now(); x.st.n++; q.cd = k.cd;
    if (k.g == 'wuerfel') { const w = [0, 0, 0, 0, 0].map(() => 1 + Math.floor(rnd() * 6)), ok = w[0] + w[1] + w[2] - Math.min(w[0], w[1], w[2]) >= w[3] + w[4]; r.dice = w; // drei eigene, die besten zwei zählen (72 % Chance), dann seine zwei
      r.ok = ok; if (ok) { x.h = 0; x.calm = Math.max(x.calm, Z.dice.calm); } else if (!perk(s, pid, 4)) heat(s, Z.dice.lose); }
    else if (k.g) x.play = { g: k.g, p: pid, e: cost, t: 0, ...START[k.g](s, cost, o, rnd) };
    heat(s, k.sizes ? k.sizes[o.z].heat : k.heat); if (k.cool) heat(s, -k.cool); if (k.tip) { const o = E.COINS.map((_, c) => c).filter(c => E.tradable(s, c)), c = o[Math.floor(rnd() * o.length)]; E.makeTip(s, { c, A: swing(c, Z.info[0] + Z.info[1] * rnd()), lvl: Math.min(3, k.tip + (d.insider || 0)) }, emit, rnd); }
    if (pb && rnd() < pb) bust(s, d, pid, F, 25 + 60 * rnd()); q.t++; return r;
  }
  const playing = (s, g) => { const y = X(s).play; return y?.g == g ? y : null; };
  // Fahrt: Weg i nehmen. Rückgabe { ok, end, v Wert oder Auszahlung, why }
  function drive(s, d, i, rnd = E.zufall) {
    const x = X(s), y = playing(s, 'fahrt'), w = y?.w[i]; if (!w) return null;
    if (rnd() < w.p) { y.v *= w.m; y.n++; if (y.n < Z.ride.n) { y.w = ways(s, rnd); return { ok: true, v: y.v }; } y.v *= Z.ride.goal; x.st.goal++; return { ok: true, end: true, ...sell(s) }; }
    x.play = null; win(s, 0, y.e); x.st.ride++; heat(s, Z.ride.heat); if (rnd() < (Z.ride.bust + Z.heatRisk * hot(s)) * shield(s, d)) bust(s, d, y.p, y.e, 4); return { ok: false, end: true, why: FAIL[Math.floor(rnd() * FAIL.length)], e: y.e };
  }
  function reroute(s, rnd = E.zufall) { const y = playing(s, 'fahrt'); if (!y?.re) return false; y.re--; y.w = ways(s, rnd); return true; }
  function sell(s) { const x = X(s), y = playing(s, 'fahrt'); if (!y) return null; x.play = null; win(s, y.v, y.e); x.st.ride++; x.st.top = Math.max(x.st.top, y.v / y.e); return { v: y.v, e: y.e }; }
  // Umschlag i öffnen: { i, c alle Inhalte }
  function pick(s, d, i, emit = () => {}, rnd = E.zufall) { const x = X(s), y = playing(s, 'umschlag'); if (!y || !(i in y.c)) return null; const w = y.c[i]; x.play = null; let tip = null; if (w) { const o = E.COINS.map((_, c) => c).filter(c => E.tradable(s, c)), c = o[Math.floor(rnd() * o.length)]; tip = { ...E.makeTip(s, { c, A: swing(c, Z.env.A[w] * (.9 + .2 * rnd())), lvl: Math.min(3, w + (d.insider || 0)) }, emit, rnd) }; } return { i, c: y.c, w, tip }; }
  // Kurs treiben: noch jemanden einweihen. Rückgabe { ok }
  function more(s, d, rnd = E.zufall) {
    const x = X(s), y = playing(s, 'kurs'); if (!y || y.n >= Z.pump.p.length) return null; heat(s, Z.pump.heat);
    if (rnd() < y.q) { y.n++; y.q = y.n < Z.pump.p.length ? odds(s, Z.pump.p[y.n]) : 0; return { ok: true }; }
    x.play = null; x.st.plus -= y.e; if (rnd() < (Z.pump.bust + Z.heatRisk * hot(s)) * shield(s, d)) bust(s, d, y.p, y.e * 2, 4); return { ok: false, e: y.e };
  }
  function launch(s, d, emit = () => {}, rnd = E.zufall) { const x = X(s), y = playing(s, 'kurs'); if (!y) return null; x.play = null; const n = y.n; E.makeTip(s, { c: y.c, dir: y.dir, A: swing(y.c, Z.pump.A[n]), lvl: 3 }, emit, rnd); if (rnd() < (Z.pump.risk * (n + 1) + Z.heatRisk * hot(s) * .5) * shield(s, d)) bust(s, d, y.p, y.e * 2, 90 + 60 * rnd()); return { n, c: y.c, dir: y.dir }; }
  const aim = (c, dir, n) => Math.exp(dir * swing(c, Z.pump.A[n])) - 1; // so weit bewegt sich der Kurs ab dem Start der Absprache

  // ---------- Fälle ----------
  // Margin plus Gewinn einer Position, offen oder schon (teilweise) geschlossen
  function beute(s, id) { const T = s.x.trade, p = T.pos.find(p => p.id == id), l = T.log.filter(l => l.pid == id); return Math.max(1, (p ? p.m + Math.max(0, Trade.pnl(s, p)) : 0) + l.reduce((a, l) => a + l.m + Math.max(0, l.win), 0)); }
  function start(s, d, c, emit) { const x = X(s), S = CASES[c.id]; x.case = { id: c.id, p: BY[c.p] ? c.p : null, F: c.pos ? Z.buss * beute(s, c.pos) : c.voll ? c.F : capFine(s, d, c.F || (S.sec || 60) * base(d)), left: Z.wait }; if (c.id == 'bust') { x.st.bust++; const q = person(s, c.p); q.t = Math.max(0, q.t - 1); } emit('contacts:case', { id: c.id, p: c.p }); }
  const optsOf = s => { const c = X(s).case; return c ? CASES[c.id].opts.filter(o => !o.need || o.need(s)) : []; };
  const optCost = (s, o) => (o.cost || 0) * X(s).case.F;
  function pay(s, v) { const x = X(s), p = Math.min(s.eur, v); s.eur -= p; x.debt += v - p < 1 ? 0 : v - p; x.st.fine = Math.min(E.MAX, x.st.fine + v); return v; }
  function choose(s, d, key, emit = () => {}, rnd = E.zufall, auto) { // Rückgabe { msg, ok, risk, fine, auto } oder null
    const x = X(s), c = x.case, o = optsOf(s).find(q => q.k == key); if (!o) return null; const cost = optCost(s, o); if (cost > s.eur) return null; s.eur -= cost;
    const ok = o.p == null || rnd() < o.p, r = ok ? o.win : o.lose; x.case = null; x.calm = Math.max(x.calm, Z.calm); let v = 0; if (r.f) v = pay(s, r.f * c.F); if (r.h) heat(s, r.h); const got = r.g ? E.cash(s, r.g * base(d)) : 0;
    const mal = r.mal || c.id == 'bust' && !r.rat && r.f && BY[c.p]?.mal; if (mal) { x.mal = x.mal.filter(m => m.id != mal); x.mal.push({ id: mal, left: MAL[mal].dur }); }
    if (r.close && s.x.trade) for (const p of [...s.x.trade.pos]) Trade.close(s, d, p.id); if (r.tr) { const q = person(s, 'polizei'); q.t = Math.max(0, q.t + r.tr); q.off = Z.off; }
    if (r.rat) { const q = person(s, c.p); q.t = 0; q.off = Z.off * 6; for (const id in x.p) if (id != c.p) x.p[id].t = Math.max(0, x.p[id].t - 1); }
    const res = { id: c.id, msg: r.msg, ok, risk: o.p != null, fine: v + cost, got, mal: mal ? MAL[mal].name : '', auto: !!auto }; emit('contacts:done', res); return res;
  }
  // Auffälliges Handeln: v Verdacht, q Chance auf eine Prüfung ganz ohne Verdacht, k = so stark zählt der bisherige Verdacht, o = Strafe { pos Position | F, voll }. Es zählt der Verdacht von vorher, der neue erst beim nächsten Mal
  const chance = (s, d, q, k = 1) => Math.min(.9, (q + .5 * hot(s) * k) * shield(s, d));
  function notice(s, d, id, v, q, F, rnd, k = 1, o = {}) { const x = X(s), p = chance(s, d, q, k); heat(s, v); if (x.calm > 0 || x.case || x.due.some(e => e.id != 'bust') || s.play < 300) return; if (rnd() < p) x.due.push({ in: 4 + 12 * rnd(), id, p: null, F, ...o }); }
  // Was eine neue Futures-Position bei der Aufsicht auslöst: { v Verdacht, q, k, p Chance auf eine Prüfung } oder null, wenn sie niemandem auffällt
  function blick(s, d, c, lev, size) { const h = Z.hebel.find(h => lev >= h[0]); return h && size >= Trade.cap(d, c) * Z.klein ? { v: h[1], q: h[2], k: .3 + .7 * Math.min(1, lev / 100), p: X(s).calm > 0 ? 0 : chance(s, d, h[2], .3 + .7 * Math.min(1, lev / 100)) } : null; }
  const neue = new WeakMap(); E.ext.melder = (s, d, o) => { const T = s.x.trade, l = neue.get(T) || []; l.push(o); neue.set(T, l.slice(-20)); }; // seit dem letzten Takt eröffnete Positionen
  function watch(s, d, rnd) {
    const x = X(s), T = s.x.trade; if (!T) return; if (!x.tid) { x.tid = 1; x.tn = T.st.n; } // erster Takt: Geschäfte von früher zählen nicht
    for (const o of neue.get(T) || []) {
      const b = blick(s, d, o.c, o.lev, o.size), cap = Trade.cap(d, o.c), used = T.pos.reduce((a, q) => a + q.m, 0), all = used / Math.max(1, s.eur + used) >= Trade.Z.all * .8, t = s.tip, tip = t?.lvl > 0 && t.c == o.c && t.b > 0 && (t.to > s.market[o.c].p ? 1 : -1) == o.dir;
      if (b) notice(s, d, 'einsatz', b.v, b.q, 0, rnd, b.k, { pos: o.id }); if (o.m > cap * 1.05) notice(s, d, 'einsatz', all ? 14 : 8, all ? .04 : .03, 0, rnd, 1, { pos: o.id }); // über dem Limit geht es nur mit erhöhtem Positionslimit
      if (tip && o.size > cap * .3) notice(s, d, 'insider', 5, .03, 0, rnd, 1, { pos: o.id, in: (Math.max(0, t.a) + t.b) * 2 + 10 + 20 * rnd() }); // sie meldet sich erst, wenn der Kurs gelaufen ist
    } neue.delete(T);
    if (T.st.n > x.tn) {
      const n = Math.min(T.log.length, T.st.n - x.tn); x.churn += n; for (const l of T.log.slice(0, n)) if (l.win > Math.max(150 * base(d), d.tradeCap * .35)) notice(s, d, 'gewinn', 8, .03, 0, rnd, 1, { pos: l.pid });
      if (x.churn >= 9) { x.churn = 3; const l = T.log[0]; notice(s, d, 'schein', 7, .05, Z.buss * (l.m + Math.max(0, l.win)), rnd, 1, { voll: 1 }); }
    } x.tn = T.st.n;
    const r = s.x.token?.rugs || 0; if (x.rugs < 0) x.rugs = r; if (r > x.rugs) notice(s, d, 'rug', 22, .35, (s.x.token.grave?.loot || 0) * .2, rnd); x.rugs = r;
  }

  function tick(s, d, dt, emit, rnd) {
    const x = X(s); x.wall = Date.now(); heat(s, -Z.cool * dt / 60); x.calm = Math.max(0, x.calm - dt); x.churn = Math.max(0, x.churn - dt / 50);
    for (const id in x.p) { const q = x.p[id]; q.cd = Math.max(0, q.cd - dt); if (q.off > 0 && (q.off = Math.max(0, q.off - dt)) == 0) emit('contacts:back', { p: id }); }
    x.mal = x.mal.filter(m => (m.left -= dt) > 0);
    if (x.play) x.play.t += dt; if (x.gut > 0) { const v = x.gut * base(d); s.eur = Math.min(E.MAX, s.eur + v); x.neu += v; x.gut = 0; }
    if (x.debt > 0) { const v = Math.min(x.debt, s.eur, d.gross * .4 * dt); s.eur -= v; x.debt = x.debt - v < 1 ? 0 : x.debt - v; }
    watch(s, d, rnd);
    if (x.post.site != d.top) x.post = { site: d.top, in: d.top >= Z.postLoc && rnd() < Z.post[0] ? Z.post[1] + rnd() * (Z.post[2] - Z.post[1]) : -1 };
    if (x.post.in > 0 && (x.post.in -= dt) <= 0 && d.grid > d.watt * .3) x.due.push({ in: 1, id: rnd() < Z.post[3] ? 'plantage' : 'netz', p: null, F: 0 }); // wer seinen Strom selbst macht, fällt niemandem auf
    if (!x.case && !x.calm && !x.due.length && x.h >= Z.watch && rnd() < (Z.hunt[0] + Z.hunt[1] * (x.h - Z.watch) / (100 - Z.watch)) * shield(s, d) * dt / 60) x.due.push({ in: 1, id: 'konto', p: null, F: 0 });
    if (x.case) { if ((x.case.left -= dt) <= 0) choose(s, d, CASES[x.case.id].opts[0].k, emit, rnd, true); } // die sichere Möglichkeit kostet nie vorab etwas
    else if (!(x.play && x.play.t < Z.hold)) for (const e of [...x.due]) if ((e.in -= dt) <= 0) { x.due.splice(x.due.indexOf(e), 1); start(s, d, e, emit); break; }
  }

  const ALT = { import: 45, presse: 30, strom: 40, polizei: 60, bank: 60, chip: 60, fonds: 80, amt: 60 }; // bis Version 51 gab es acht Kontakte mit Verträgen und Gefälligkeiten: Preis der Verträge in Sekunden Ertrag, wird erstattet, offene Kredite sind erlassen
  function load(o) {
    const f = fresh(), P = v => BY[v] ? v : null, arr = v => Array.isArray(v) ? v.filter(q => q && typeof q == 'object') : [], big = v => num(v, 0, E.MAX), int = (v, lo, hi, z) => Math.floor(num(v, lo, hi, z));
    f.h = num(o.h, 0, 100); f.calm = num(o.calm, 0, 600); f.churn = num(o.churn, 0, 99); for (const k of ['debt', 'back', 'backD', 'backU', 'backT', 'backH', 'backO', 'backS', 'boerse', 'neu']) f[k] = big(o[k]); f.gut = num(o.gut, 0, 1e3); f.tid = int(o.tid, 0, 1e12); f.tn = int(o.tn, 0, 1e12); f.rugs = int(o.rugs, -1, 1e9, -1); f.post = { site: int(o.post?.site, -1, 99, -1), in: num(o.post?.in, -1, 1200, -1) }; f.wall = num(o.wall, 0, Date.now());
    for (const k in f.st) f.st[k] = num(o.st?.[k], k == 'plus' ? -E.MAX : 0, E.MAX);
    for (const p of LIST) { const q = o.p?.[p.id]; if (q) f.p[p.id] = { t: int(q.t, 0, 1e6), cd: num(q.cd, 0, 3600), off: num(q.off, 0, 3600) }; }
    if (o.act || o.con) { f.gut = arr(o.con).slice(0, 2).reduce((a, c) => a + (ALT[c.p] || 0), 0) + arr(o.act).slice(0, 8).reduce((a, c) => a + 45 * num(c.left / c.dur, 0, 1), 0); if (Object.keys(o.p || {}).length) f.neu = 1; for (const id in f.p) f.p[id].cd = 0; }
    const y = o.play, r = y && BY[y.p]?.deals.some(k => k.g == y.g) && { g: y.g, p: y.p, e: big(y.e), t: num(y.t, 0, 1e9) };
    if (r?.g == 'fahrt' && Array.isArray(y.w) && y.w.length == 2) f.play = { ...r, z: int(y.z, 0, 2), v: big(y.v), n: int(y.n, 0, Z.ride.n - 1), re: int(y.re, 0, 1), w: y.w.map((w, i) => ({ t: int(w?.t, 0, WAYS[i].length - 1), p: num(w?.p, .05, .99, .5), m: num(w?.m, 1, 3, 1) })) };
    else if (r?.g == 'umschlag' && Array.isArray(y.c) && y.c.length > 2 && y.c.length < 5) f.play = { ...r, c: y.c.map(v => int(v, 0, 3)), see: int(y.see, -1, y.c.length - 1, -1) };
    else if (r?.g == 'kurs' && E.COINS[y.c]) f.play = { ...r, c: y.c, dir: y.dir < 0 ? -1 : 1, n: int(y.n, 0, Z.pump.p.length), q: num(y.q, 0, 1) };
    for (const e of [...arr(o.due), o.case]) if (e?.id == 'hebel') e.id = 'einsatz'; // hieß bis Version 65 so
    const fall = e => CASES[e.id] && (e.id != 'bust' || BY[e.p]); f.due = arr(o.due).filter(fall).slice(0, 9).map(e => ({ in: num(e.in, 0, 600), id: e.id, p: P(e.p), F: big(e.F), ...(e.pos > 0 && { pos: int(e.pos, 1, 1e12) }), ...(e.voll && { voll: 1 }) })); f.mal = arr(o.mal).filter(m => MAL[m.id]).slice(0, 6).map(m => ({ id: m.id, left: num(m.left, 0, MAL[m.id].dur) }));
    if (o.case && fall(o.case)) f.case = { id: o.case.id, p: P(o.case.p), F: big(o.case.F), left: num(o.case.left, 0, Z.wait) }; return f;
  }

  [['kon1', 'Eine Hand wäscht die andere', 'Erster Deal mit einem Kontakt', x => x.st.n >= 1], ['kon50', 'Gut vernetzt', '50 Deals gemacht', x => x.st.n >= 50], ['konZ', 'Laut Papieren sind es Toaster', 'Eine Schmuggelfahrt bis ans Ziel gebracht', x => x.st.goal >= 1], ['konF', 'Aktenkundig', 'Zum ersten Mal erwischt worden', x => x.st.bust >= 1]].forEach(([id, name, text, ok]) => E.ACH.push({ id, name, text, ok: s => !!X(s) && ok(X(s)) }));

  return E.use({
    voll(s) { for (const p of LIST) Object.assign(person(s, p.id), { t: Math.max(person(s, p.id).t, Z.lvl.at(-1)), cd: 0, off: 0 }); }, // Sandbox: volles Vertrauen
    id: 'contacts', Z, LIST, BY, MAL, CASES, WAYS, CREW, fresh, load, deal, level, trust, isOpen, perk, effects, price, risk, fine, why, make, drive, reroute, sell, pick, more, launch, aim, meet: person, optsOf, optCost, choose, start, notice, chance, blick, state: X,
    revalue(x, n) { x.debt = n(x.debt); for (const e of [...(x.due || []), x.case]) if (e) e.F = n(e.F); if (x.play) for (const k of ['e', 'v']) if (x.play[k]) x.play[k] = n(x.play[k]); },
    pre(s, d) { const f = effects(s); for (const k in f) if (k == 'warn') d.warn = live(s) ? 1 : 0; else if (k != 'guard') d[k] = (d[k] ?? 1) * f[k]; },
    derive(s, d) { const x = X(s); if (x?.debt > 0) d.debtE += Math.min(x.debt, d.gross * .4); },
    tick,
    fork(a) { const f = fresh(); if (a) { f.st = { ...a.st }; for (const id in a.p) f.p[id] = { t: Math.floor(a.p[id].t / 2), cd: 0, off: 0 }; } return f; }, // die Kontakte erinnern sich halb
    offline(s, d, sec) { heat(s, -Z.cool * sec / 60); },
  });
})();
if (typeof globalThis != 'undefined') globalThis.Contacts = Contacts;
