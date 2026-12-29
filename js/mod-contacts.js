/* Kontakte und Finanzaufsicht (kein DOM): erfundene Personen, die man besticht oder unter Vertrag nimmt. Immer mit Risiko: Wer Pech hat, wird abgezockt oder erwischt. Oberfläche: ui-contacts.js.
   Jeder Deal und auffälliges Handeln (hoher Hebel, All-in, viele schnelle Geschäfte, Rugpull) steigern den Verdacht h (0 bis 100). Er erhöht das Risiko aller Deals und ruft die Finanzaufsicht. Wer sauber spielt, hat 0 und bekommt höchstens Post vom Netzbetreiber, weil der große Stromanschluss nicht angemeldet ist.
   Zustand s.x.contacts = { h, p:{Person: {t Vertrauenspunkte, cd Pause, off abgetaucht (s)}}, act:[laufende Gefälligkeiten {p,k,left,dur}], con:[Verträge {p,age}], due:[geplante Folgen {in,id,p,k,F}], mal:[Auflagen {id,left}],
   case: offener Fall {id,p,k,F,left} | null, calm (s bis zur nächsten Prüfung), loan, rate, debt, tid/tn/rugs (zuletzt gesehene Geschäfte), churn, post:{site, in} (Post zum Stromanschluss, einmal je Standort), st, wall, back, backD, backU, backT (erstattete Insider-Upgrades, Deko, entfernte Upgrades, billigere Mitarbeiter, €) }.
   Beträge hängen an d.norm (Ertrag je Sekunde beim mittleren Kurs), am Handelslimit oder am Bargeld, damit sie in jede Spielphase passen. Abwesend steht alles still, nur der Verdacht sinkt. */
const Contacts = (() => {
  // ---------- Zahlen ----------
  const Z = {
    cool: 1.6, floor: 8,                          // Verdacht: sinkt je Minute, jeder Vertrag hält ihn mindestens auf diesem Wert
    lvl: [1, 3, 6, 10, 15],                       // Vertrauenspunkte für Stufe 1 bis 5
    trick: [1, .6, .4, .25, .15, .08],            // Abzocke je Vertrauensstufe, mal trick der Person
    heatRisk: .45, conRisk: .05, trustRisk: .05,  // Erwischt: Aufschlag bei vollem Verdacht (Deal, Vertrag je Minute), Nachlass je Vertrauensstufe
    secu: [.012, .3],                             // Security senkt das Risiko je wirksamer Stufe, höchstens
    fine: 4, fineCash: .2, fineSec: 60,          // Strafe: so viel mal der Preis, höchstens dieser Anteil des Geldes (oder so viele Sekunden Ertrag)
    off: 300, maxCon: 2, wait: 90,                // nach einer Abzocke abgetaucht, Verträge gleichzeitig, Bedenkzeit im Dialog
    post: [.5, 240, 1200, .3], postLoc: 2,        // Stromanschluss: Chance je Standort, frühestens und spätestens nach s, Anteil der Polizei darunter, ab diesem Standort
    calm: 240, watch: 35, hunt: [.02, .1],        // Ruhe nach einer Prüfung, ab diesem Verdacht prüft die Aufsicht auch ohne Anlass (Chance je Minute)
    loan: 360, loanBack: 1.15, loanT: 900,        // Kredit: Sekunden Ertrag, Rückzahlung, Laufzeit
    wall: 1e4,                                    // wie bei den Ereignissen: länger ohne Takt (ms) gilt als abwesend, dann wirkt nichts
  };
  /* Personen: loc = ab diesem Standort, trick = Abzocke am Anfang, deals: id, name, text, info (Wirkung), lvl nötiges Vertrauen, risk, heat, cd Pause danach, dur Sekunden,
     cost: { sec: Ertrag, eur: Anteil des Bargelds (höchstens 3 mal sec), cap: Anteil des Handelslimits, strom: Sekunden Stromkosten } (der höchste zählt), fx Faktoren wie in derive (up = Upgradepreise, build = eigene Gebäude),
     tip Stufe der Insider-Info, push [Richtung, Stärke] Kurs einer gewählten Währung bewegen, cool Verdacht senken, loan Kredit; con: 1 = Vertrag, fee: { gross, strom } Schweigegeld als Anteil. mal: Auflage, wenn es auffliegt */
  const LIST = [
    { id: 'import', name: 'Ramona Kistner', job: 'Grafikkarten-Importeurin', loc: 1, trick: .16, mal: 'karten', text: 'Ihre Kartons haben nie einen Absender.', deals: [
      { id: 'a', name: 'Kartons ohne Rechnung', text: 'Bar auf die Hand, Fragen kosten extra.', info: 'Karten −20 %', lvl: 0, risk: .04, heat: 8, dur: 240, cd: 90, cost: { sec: 25, eur: .03 }, fx: { rabatt: .8 } },
      { id: 'b', name: 'Container am Zoll vorbei', text: 'Laut Papieren sind es Toaster.', info: 'Karten −35 %', lvl: 2, risk: .09, heat: 16, dur: 240, cd: 180, cost: { sec: 60, eur: .06 }, fx: { rabatt: .65 } },
      { id: 'v', con: 1, name: 'Stammkundin', text: 'Jede Lieferung landet zuerst bei dir.', info: 'Karten −12 %', lvl: 2, risk: .004, heat: 6, cost: { sec: 45 }, fee: { gross: .03 }, fx: { rabatt: .88 } }] },
    { id: 'presse', name: 'Timo Schlagzeil', job: 'Börsenreporter', loc: 2, trick: .14, mal: 'limit', text: 'Weiß alles eine Stunde vor der Zeitung.', deals: [
      { id: 'a', name: 'Vorab-Info', text: 'Ein Zettel unter der Kaffeetasse.', info: 'Welcher Kurs gleich steigt oder fällt', lvl: 0, risk: .04, heat: 8, cd: 150, cost: { cap: .05, sec: 15 }, tip: 1 },
      { id: 'b', name: 'Heiße Spur', text: 'Er kennt jemanden, der jemanden kennt.', info: 'Kurs, Startzeit und Ziel', lvl: 1, risk: .06, heat: 11, cd: 180, cost: { cap: .08, sec: 25 }, tip: 2 },
      { id: 'c', name: 'Jubelartikel', text: 'Titelseite, drei Ausrufezeichen.', info: 'Eine Währung deiner Wahl steigt', lvl: 2, risk: .12, heat: 20, cd: 300, cost: { cap: .11, sec: 40 }, push: [1, .2] },
      { id: 'v', con: 1, name: 'Draht in die Redaktion', text: 'Eine Nachricht, bevor es alle wissen.', info: 'Warnt vor jedem Ereignis', lvl: 1, risk: .002, heat: 3, cost: { sec: 30 }, fee: { gross: .01 }, fx: { warn: 1 } }] },
    { id: 'strom', name: 'Herbert Amper', job: 'Chef der Stadtwerke', loc: 3, trick: .1, mal: 'strom', text: 'Sein Zähler geht nach dem Mond.', deals: [
      { id: 'a', name: 'Zähler rückwärts', text: 'Ein Magnet, mehr braucht es nicht.', info: 'Stromkosten −50 %', lvl: 0, risk: .05, heat: 9, dur: 360, cd: 120, cost: { strom: 65, sec: 8 }, fx: { strom: .5 } },
      { id: 'b', name: 'Rechnung verlegt', text: 'Sie liegt sicher noch im Kopierer.', info: 'Stromkosten −85 %', lvl: 2, risk: .1, heat: 17, dur: 480, cd: 240, cost: { strom: 150, sec: 15 }, fx: { strom: .15 } },
      { id: 'v', con: 1, name: 'Sondertarif', text: 'Steht in keiner Preisliste.', info: 'Stromkosten −25 %', lvl: 2, risk: .004, heat: 6, cost: { sec: 40 }, fee: { strom: .15 }, fx: { strom: .75 } }] },
    { id: 'polizei', name: 'Bodo Aktenberg', job: 'Kriminalkommissar', loc: 3, trick: .12, mal: 'pruef', text: 'Verliert ständig wichtige Unterlagen.', deals: [
      { id: 'a', name: 'Akte verlegt', text: 'Zuletzt gesehen in der Kantine.', info: 'Verdacht −30', lvl: 0, risk: .03, heat: 0, cd: 240, cost: { sec: 40, eur: .02 }, cool: 30 },
      { id: 'b', name: 'Beweise im Reißwolf', text: 'Ein bedauerlicher Bürounfall.', info: 'Verdacht −65', lvl: 2, risk: .06, heat: 0, cd: 480, cost: { sec: 100, eur: .05 }, cool: 65 },
      { id: 'v', con: 1, name: 'Ein Auge zudrücken', text: 'Manchmal auch beide.', info: 'Risiko, erwischt zu werden, −40 %', lvl: 2, risk: .003, heat: 4, cost: { sec: 60 }, fee: { gross: .03 }, fx: { guard: .6 } }] },
    { id: 'bank', name: 'Dr. Konrad Zinnser', job: 'Bankdirektor', loc: 4, trick: .07, mal: 'limit', text: 'Golfplatz, Mittwoch, Loch neun.', deals: [
      { id: 'a', name: 'Limit ohne Nachfrage', text: 'Das Formular füllt er selbst aus.', info: 'Handelslimit +60 %', lvl: 0, risk: .04, heat: 9, dur: 600, cd: 150, cost: { cap: .05, sec: 20 }, fx: { cap: 1.6 } },
      { id: 'b', name: 'Kredit ohne Unterlagen', text: 'Als Sicherheit reicht ein Lächeln.', info: 'Sofort Geld, 15 % Zinsen', lvl: 1, risk: .07, heat: 13, cd: 600, cost: { sec: 20 }, loan: 1 },
      { id: 'v', con: 1, name: 'Stilles Konto', text: 'Ohne Namen, mit Keksen.', info: 'Handelsgebühr −50 %, Limit +25 %', lvl: 2, risk: .004, heat: 6, cost: { sec: 60 }, fee: { gross: .02 }, fx: { feeM: .5, cap: 1.25 } }] },
    { id: 'chip', name: 'Prof. Edda Wafer', job: 'Chefin der Chipfabrik', loc: 5, trick: .08, mal: 'pruef', text: 'Trägt den Reinraumanzug auch privat.', deals: [
      { id: 'a', name: 'Geheime Treiber', text: 'Offiziell gibt es diese Datei nicht.', info: 'Alle Karten +20 %', lvl: 0, risk: .05, heat: 10, dur: 480, cd: 150, cost: { sec: 40 }, fx: { all: 1.2 } },
      { id: 'b', name: 'Werksrabatt', text: 'Nur für Mitarbeiter und für dich.', info: 'Upgrades −25 %', lvl: 1, risk: .08, heat: 14, dur: 240, cd: 240, cost: { sec: 50, eur: .05 }, fx: { up: .75 } },
      { id: 'v', con: 1, name: 'Entwicklervertrag', text: 'Du testest, was es noch nicht gibt.', info: 'Alle Karten +8 %, Upgrades −8 %', lvl: 2, risk: .004, heat: 6, cost: { sec: 60 }, fee: { gross: .03 }, fx: { all: 1.08, up: .92 } }] },
    { id: 'fonds', name: 'Victoria von Haien', job: 'Hedgefonds-Managerin', loc: 6, trick: .1, mal: 'limit', text: 'Lächelt nur, wenn Kurse fallen.', deals: [
      { id: 'a', name: 'Absprache mitlesen', text: 'Du stehst zufällig im Verteiler.', info: 'Wann und zu welchem Kurs die Großen verkaufen', lvl: 0, risk: .07, heat: 13, cd: 210, cost: { cap: .1, sec: 30 }, tip: 3 },
      { id: 'b', name: 'Kurs hochkaufen', text: 'Alle ziehen gleichzeitig.', info: 'Eine Währung deiner Wahl steigt stark', lvl: 1, risk: .15, heat: 26, cd: 420, cost: { cap: .17, sec: 60 }, push: [1, .4] },
      { id: 'c', name: 'Kurs drücken', text: 'Alle lassen gleichzeitig los.', info: 'Eine Währung deiner Wahl fällt stark', lvl: 1, risk: .15, heat: 26, cd: 420, cost: { cap: .17, sec: 60 }, push: [-1, .4] },
      { id: 'v', con: 1, name: 'Stille Teilhaberin', text: 'Ihr Name steht nirgends. Darauf besteht sie.', info: 'Verkaufspreis +9 %', lvl: 2, risk: .005, heat: 8, cost: { sec: 80 }, fee: { gross: .03 }, fx: { sell: 1.09 } }] },
    { id: 'amt', name: 'Gisela Stempel', job: 'Leiterin des Bauamts', loc: 7, trick: .06, mal: 'bau', text: 'Ein Stempel von ihr versetzt Berge.', deals: [
      { id: 'a', name: 'Genehmigung über Nacht', text: 'Der Einspruch ist verschwunden.', info: 'Standorte und Gebäude −10 %', lvl: 0, risk: .06, heat: 12, dur: 240, cd: 240, cost: { sec: 60, eur: .025 }, fx: { move: .9, build: .9 } },
      { id: 'b', name: 'Grundstück unter Wert', text: 'Im Gutachten steht: Sumpf.', info: 'Standorte und Gebäude −22 %', lvl: 2, risk: .13, heat: 24, dur: 240, cd: 480, cost: { sec: 120, eur: .055 }, fx: { move: .78, build: .78 } },
      { id: 'v', con: 1, name: 'Beratervertrag', text: 'Sie berät dich, indem sie nichts sagt.', info: 'Miete −60 %, eigene Gebäude −8 %', lvl: 2, risk: .003, heat: 5, cost: { sec: 60 }, fee: { gross: .015 }, fx: { rentM: .4, build: .92 } }] },
  ];
  const BY = Object.fromEntries(LIST.map(p => [p.id, p])), deal = (p, k) => BY[p]?.deals.find(q => q.id == k);
  // Auflagen nach einem Fall: wirken eine Weile gegen dich
  const MAL = {
    limit: { name: 'Handelslimit halbiert', fx: { cap: .5 }, dur: 300 }, sperre: { name: 'Handelslimit −80 %', fx: { cap: .2 }, dur: 240 }, karten: { name: 'Zollaufschlag: Karten +20 %', fx: { rabatt: 1.2 }, dur: 300 },
    strom: { name: 'Nachberechnung: Strom +30 %', fx: { strom: 1.3 }, dur: 300 }, bau: { name: 'Baustopp-Prüfung: Gebäude +12 %', fx: { move: 1.12, build: 1.12 }, dur: 300 }, pruef: { name: 'Prüfer im Haus: Karten −8 %', fx: { all: .92 }, dur: 240 },
  };
  /* Fälle: Dialoge mit Auswahl. who = wer fragt, opts: k Kennung, t, text, cost (mal Strafe F), p Chance, need (wann es die Möglichkeit gibt), win/lose: { f Strafe mal F, h Verdacht, g Belohnung in Sekunden Ertrag, mal, close offene Positionen schließen, rat Kontakt verpfeifen, tr Vertrauen des Kommissars, msg }
     Die erste Möglichkeit ist immer sicher und gilt, wenn man nicht antwortet. sec = Strafe in Sekunden Ertrag, wenn der Anlass keine eigene Höhe hat */
  const AMT = 'Dr. Agnes Sorgfalt, Finanzaufsicht', trades = s => s.x.trade?.pos.length > 0, copper = s => s.maxLoc >= BY.polizei.loc && level(X(s).p.polizei?.t || 0) >= 1 && !(X(s).p.polizei?.off > 0);
  const CALL = { k: 'cop', t: 'Kommissar Aktenberg anrufen', text: 'Er schuldet dir noch einen Gefallen.', p: .7, need: copper, win: { h: -25, msg: 'Die Akte ist unauffindbar' }, lose: { f: 1.3, h: 10, tr: -2, msg: 'Aktenberg war nicht allein im Büro' } };
  const CASES = {
    bust: { title: 'Erwischt!', who: 'Kripo, Abteilung Wirtschaft', text: 'Der Deal mit {p} ist aufgeflogen. Zwei Leute in Mänteln stehen vor deinen Karten.', opts: [
      { k: 'pay', t: 'Strafe zahlen', text: 'Teuer, aber danach ist Ruhe.', win: { f: 1, h: -30, msg: 'Strafe bezahlt' } },
      { k: 'law', t: 'Anwältin einschalten', text: 'Sie findet Formfehler in Einkaufszetteln.', cost: .2, p: .55, win: { h: -20, msg: 'Verfahren eingestellt' }, lose: { f: 1.3, h: -20, msg: 'Der Richter fand sie nicht lustig' } },
      { k: 'rat', t: 'Auspacken', text: '{p} ist dann sauer und lange weg.', win: { f: .3, h: -45, rat: 1, msg: 'Kronzeuge mit Rabatt' } }, CALL] },
    hebel: { title: 'Ungewöhnlich hoher Hebel', who: AMT, sec: 50, text: '„So viel Geld auf eine einzige Wette? Entweder wissen Sie etwas, oder Sie wissen gar nichts. Was davon ist es?“', opts: [
      { k: 'doc', t: 'Unterlagen vorlegen', text: 'Sie liest jede Seite. Zweimal.', win: { h: -25, mal: 'limit', msg: 'Geprüft, mit Auflagen' } },
      { k: 'shut', t: 'Alle Positionen schließen', text: 'Zum aktuellen Kurs, sofort.', need: trades, win: { h: -40, close: 1, msg: 'Alles geschlossen, sie nickt' } },
      { k: 'boy', t: 'Der Praktikant war es', text: 'Er wird rot. Das kann helfen.', p: .5, win: { h: -25, msg: 'Sie gibt ihm ein Taschenbuch über Risiko' }, lose: { f: 1, h: 10, msg: 'Er hatte an dem Tag Berufsschule' } }, CALL] },
    insider: { title: 'Verdächtig gutes Timing', who: AMT, sec: 70, text: '„Sie steigen ein, eine Minute später bewegt sich der Kurs. Haben Sie eine Kristallkugel oder ein Telefon?“', opts: [
      { k: 'self', t: 'Reue zeigen', text: 'Halbe Strafe, warmer Händedruck.', win: { f: .5, h: -35, msg: 'Reue wirkt strafmildernd' } },
      { k: 'gut', t: '„Reines Bauchgefühl“', text: 'Ihr Blick wandert zu deinem Bauch.', p: .55, win: { h: -15, msg: 'Sie notiert: hat Bauchgefühl' }, lose: { f: 1.1, h: 10, msg: 'Der Bauch hatte eine Telefonnummer' } },
      { k: 'del', t: 'Chats löschen', text: 'Alles oder nichts.', p: .4, win: { h: -50, msg: 'Keine Chats, kein Fall' }, lose: { f: 1.4, h: 15, mal: 'limit', msg: 'Es gab eine Sicherung' } }, CALL] },
    gewinn: { title: 'Zu schön, um wahr zu sein', who: AMT, sec: 60, text: '„Glückwunsch zum Gewinn. In meinen zwanzig Jahren hatten drei Leute so viel Glück. Zwei davon besuche ich sonntags.“', opts: [
      { k: 'tax', t: 'Freiwillig nachversteuern', text: 'Ein Teil des Gewinns ist weg.', win: { f: .5, h: -30, msg: 'Quittung mit Smiley' } },
      { k: 'show', t: 'Strategie erklären', text: 'Mit Folien. Vielen Folien.', p: .6, win: { h: -20, msg: 'Nach Folie 40 geht sie freiwillig' }, lose: { f: 1, h: 5, msg: 'Folie 12 war der Chat mit dem Tipp' } },
      { k: 'job', t: 'Ihr einen Beraterposten anbieten', text: 'Firmenwagen inklusive.', cost: .4, p: .5, win: { h: -60, msg: 'Sie nimmt den Kombi' }, lose: { f: 1.4, h: 20, msg: 'Das war das Falscheste, was du sagen konntest' } }, CALL] },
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
  const fresh = () => ({ h: 0, p: {}, act: [], con: [], due: [], mal: [], case: null, calm: 0, loan: 0, rate: 0, debt: 0, tid: 0, tn: 0, rugs: -1, churn: 0, post: { site: -1, in: -1 }, st: { n: 0, scam: 0, bust: 0, fine: 0 }, wall: 0, back: 0, backD: 0, backU: 0, backT: 0 });
  const person = (s, id) => X(s).p[id] || (X(s).p[id] = { t: 0, cd: 0, off: 0 }), level = t => Z.lvl.filter(n => t >= n).length, trust = (s, id) => level(X(s).p[id]?.t || 0);
  const live = s => { const x = X(s); return !!x && Date.now() - x.wall < Z.wall; }, isOpen = (s, id) => s.maxLoc >= BY[id].loc, signed = (s, id) => X(s).con.some(c => c.p == id), running = (s, id) => X(s).act.find(a => a.p == id);
  // alle Faktoren, die gerade wirken (Gefälligkeiten, Verträge, Auflagen)
  function effects(s) { const r = {}, x = X(s), add = f => { for (const k in f) r[k] = (r[k] || 1) * f[k]; }; if (!live(s)) return r; for (const a of x.act) add(deal(a.p, a.k).fx); for (const c of x.con) add(deal(c.p, 'v').fx); for (const m of x.mal) add(MAL[m.id].fx); return r; }
  const heat = (s, v) => { const x = X(s); x.h = Math.min(100, Math.max(x.con.length * Z.floor, x.h + v)); };
  const price = (s, d, p, k) => { const c = k.cost; return Math.max(20, (c.sec || 0) * base(d), Math.min((c.eur || 0) * s.eur, 3 * (c.sec || 0) * base(d)), (c.cap || 0) * d.tradeCap, (c.strom || 0) * d.stromCost) * (1 - .03 * trust(s, p)); };
  const shield = (s, d) => (effects(s).guard || 1) * (1 - Math.min(Z.secu[1], Z.secu[0] * (d.staffPow?.[6] || 0)));
  const hot = s => (X(s).h / 100) ** 1.5;
  // Risiko, erwischt zu werden: bei Verträgen je Minute, sonst je Deal
  const risk = (s, d, p, k) => Math.min(.9, (k.risk + (k.con ? Z.conRisk : Z.heatRisk) * hot(s)) * shield(s, d) * (1 - Z.trustRisk * trust(s, p)));
  const scam = (s, p) => BY[p].trick * Z.trick[trust(s, p)];
  const capFine = (s, d, f) => Math.min(f, Math.max(Z.fineSec * base(d), s.eur * Z.fineCash)), fine = (s, d, p, k) => capFine(s, d, (k.con ? 100 * base(d) : price(s, d, p, k) * Z.fine) * (1 + X(s).h / 200));
  const loanSum = d => Z.loan * base(d);
  // Warum geht es gerade nicht? '' = es geht
  function why(s, d, p, k, o = {}) {
    const x = X(s), q = x.p[p]; if (!isOpen(s, p)) return 'zu'; if (x.case) return 'fall'; if (q?.off > 0) return 'weg'; if (trust(s, p) < k.lvl) return 'vertrauen'; if (x.debt > 0) return 'schuld';
    if (k.con) return signed(s, p) ? 'schon' : x.con.length >= Z.maxCon ? 'voll' : s.eur < price(s, d, p, k) ? 'geld' : '';
    if (q?.cd > 0 || running(s, p)) return 'warten'; if ((k.tip || k.push) && s.tip?.lvl > 0) return 'tipp'; if (k.push && !(E.COINS[o.c] && E.tradable(s, o.c))) return 'coin'; if (k.loan && x.loan > 0) return 'kredit'; if (k.cool && x.h < 5) return 'sauber';
    return s.eur < price(s, d, p, k) ? 'geld' : '';
  }

  // ---------- Deals ----------
  // Rückgabe null oder { scam, cost, p, k }. o.c = gewählte Währung bei Kursabsprachen
  function make(s, d, pid, kid, o = {}, emit = () => {}, rnd = Math.random) {
    const k = deal(pid, kid), x = X(s); if (!k || why(s, d, pid, k, o)) return null; const q = person(s, pid), cost = price(s, d, pid, k), F = fine(s, d, pid, k), pb = risk(s, d, pid, k), ps = scam(s, pid); s.eur -= cost; x.wall = Date.now(); x.st.n++;
    if (rnd() < ps) { q.t = Math.max(0, q.t - 1); q.off = Z.off; x.st.scam++; heat(s, k.heat * .3); return { scam: true, cost, p: pid, k: kid }; }
    q.t++; heat(s, k.heat);
    if (k.con) x.con.push({ p: pid, age: 0 }), heat(s, 0);
    else {
      q.cd = k.cd + (k.dur || 0); if (k.dur) x.act.push({ p: pid, k: kid, left: k.dur, dur: k.dur }); if (k.cool) heat(s, -k.cool); if (k.loan) { const v = loanSum(d); s.eur = Math.min(E.MAX, s.eur + v); x.loan = v * Z.loanBack; x.rate = x.loan / Z.loanT; }
      if (k.tip) E.makeTip(s, { lvl: Math.min(3, k.tip + (d.insider || 0)) }, emit, rnd); if (k.push) E.makeTip(s, { c: o.c, dir: k.push[0], A: k.push[1] * E.COINS[o.c].vol ** .6 * (.85 + .3 * rnd()), lvl: 3 }, emit, rnd);
      if (rnd() < pb) x.due.push({ in: k.dur ? k.dur * (.15 + .7 * rnd()) : 25 + 60 * rnd(), id: 'bust', p: pid, k: kid, F });
    }
    return { scam: false, cost, p: pid, k: kid };
  }
  function quit(s, pid) { const x = X(s), n = x.con.length; x.con = x.con.filter(c => c.p != pid); return x.con.length < n; }

  // ---------- Fälle ----------
  function start(s, d, c, emit) { const x = X(s), S = CASES[c.id]; x.case = { id: c.id, p: BY[c.p] ? c.p : null, k: c.k || null, F: capFine(s, d, c.F || (S.sec || 60) * base(d)), left: Z.wait }; if (c.id == 'bust') { x.st.bust++; x.act = x.act.filter(a => a.p != c.p); quit(s, c.p); const q = person(s, c.p); q.t = Math.max(0, q.t - 1); } emit('contacts:case', { id: c.id, p: c.p }); }
  const optsOf = s => { const c = X(s).case; return c ? CASES[c.id].opts.filter(o => !o.need || o.need(s)) : []; };
  const optCost = (s, o) => (o.cost || 0) * X(s).case.F;
  function pay(s, v) { const x = X(s), p = Math.min(s.eur, v); s.eur -= p; x.debt += v - p < 1 ? 0 : v - p; x.st.fine = Math.min(E.MAX, x.st.fine + v); return v; }
  function choose(s, d, key, emit = () => {}, rnd = Math.random, auto) { // Rückgabe { msg, ok, risk, fine, auto } oder null
    const x = X(s), c = x.case, o = optsOf(s).find(q => q.k == key); if (!o) return null; const cost = optCost(s, o); if (cost > s.eur) return null; s.eur -= cost;
    const ok = o.p == null || rnd() < o.p, r = ok ? o.win : o.lose; x.case = null; x.calm = Z.calm; let v = 0; if (r.f) v = pay(s, r.f * c.F); if (r.h) heat(s, r.h); const got = r.g ? E.cash(s, r.g * base(d)) : 0;
    const mal = r.mal || c.id == 'bust' && !r.rat && r.f && BY[c.p]?.mal; if (mal) { x.mal = x.mal.filter(m => m.id != mal); x.mal.push({ id: mal, left: MAL[mal].dur }); }
    if (r.close && s.x.trade) for (const p of [...s.x.trade.pos]) Trade.close(s, d, p.id); if (r.tr) { const q = person(s, 'polizei'); q.t = Math.max(0, q.t + r.tr); q.off = Z.off; }
    if (r.rat) { const q = person(s, c.p); q.t = 0; q.off = Z.off * 6; for (const id in x.p) if (id != c.p) x.p[id].t = Math.max(0, x.p[id].t - 1); }
    const res = { id: c.id, msg: r.msg, ok, risk: o.p != null, fine: v + cost, got, mal: mal ? MAL[mal].name : '', auto: !!auto }; emit('contacts:done', res); return res;
  }
  // Auffälliges Handeln: v Verdacht, q Grundchance auf eine Prüfung, F Strafhöhe
  function notice(s, d, id, v, q, F, rnd) { const x = X(s); heat(s, v); if (x.calm > 0 || x.case || x.due.some(e => e.id != 'bust') || s.play < 300) return; if (rnd() < (q + .5 * hot(s)) * shield(s, d)) x.due.push({ in: 4 + 12 * rnd(), id, p: null, k: null, F }); }
  function watch(s, d, rnd) {
    const x = X(s), T = s.x.trade; if (!T) return;
    if (!x.tid) { x.tid = T.id; x.tn = T.st.n; } // erster Takt: Geschäfte von früher zählen nicht
    if (T.id != x.tid) {
      for (const p of T.pos) if (p.id >= x.tid) {
        const size = p.m * p.lev, used = T.pos.reduce((a, q) => a + q.m, 0), share = used / Math.max(1, s.eur + used), all = share >= Trade.Z.all * .8 && p.m > used * .2, // so viel vom ganzen Geld steckt in offenen Trades, „volles Risiko“ erlaubt höchstens Trade.Z.all
          big = size > d.tradeCap * .85, tip = s.tip?.lvl > 0 && s.tip.c == p.c && (s.tip.to > p.en ? 1 : -1) == p.dir && s.tip.b > 0;
        if (p.lev >= 10 && all) notice(s, d, 'hebel', 16, .3, size * .12, rnd); else if (p.lev >= 5 && (share >= .3 || size > d.tradeCap * 1.05)) notice(s, d, 'hebel', 9, .12, size * .12, rnd); else if (p.lev >= 10 && big) notice(s, d, 'hebel', 5, .05, size * .12, rnd);
        if (tip && size > d.tradeCap * .3) notice(s, d, 'insider', 5, .05, size * .15, rnd);
      } x.tid = T.id;
    }
    if (T.st.n > x.tn) {
      const n = Math.min(T.log.length, T.st.n - x.tn); x.churn += n; for (const l of T.log.slice(0, n)) if (l.win > Math.max(150 * base(d), d.tradeCap * .35)) notice(s, d, 'gewinn', 8, .1, l.win * .4, rnd);
      if (x.churn >= 9) { x.churn = 3; notice(s, d, 'schein', 7, .15, 0, rnd); }
    } x.tn = T.st.n;
    const r = s.x.token?.rugs || 0; if (x.rugs < 0) x.rugs = r; if (r > x.rugs) notice(s, d, 'rug', 22, .35, (s.x.token.grave?.loot || 0) * .2, rnd); x.rugs = r;
  }

  function tick(s, d, dt, emit, rnd) {
    const x = X(s); x.wall = Date.now(); heat(s, -Z.cool * dt / 60); x.calm = Math.max(0, x.calm - dt); x.churn = Math.max(0, x.churn - dt / 50);
    for (const id in x.p) { const q = x.p[id]; q.cd = Math.max(0, q.cd - dt); if (q.off > 0 && (q.off = Math.max(0, q.off - dt)) == 0) emit('contacts:back', { p: id }); }
    for (const a of [...x.act]) if ((a.left -= dt) <= 0) { x.act.splice(x.act.indexOf(a), 1); emit('contacts:end', { p: a.p, k: a.k }); }
    x.mal = x.mal.filter(m => (m.left -= dt) > 0);
    if (x.loan > 0) { const v = Math.min(x.loan, x.rate * dt, s.eur); s.eur -= v; x.loan = x.loan - v < 1 ? 0 : x.loan - v; if (!x.loan) emit('contacts:loan', {}); }
    if (x.debt > 0) { const v = Math.min(x.debt, s.eur, d.gross * .4 * dt); s.eur -= v; x.debt = x.debt - v < 1 ? 0 : x.debt - v; }
    for (const c of [...x.con]) { const a = Math.floor(c.age / 300); c.age += dt; if (Math.floor(c.age / 300) > a) person(s, c.p).t++; const k = deal(c.p, 'v'); if (!x.case && rnd() < risk(s, d, c.p, k) * dt / 60) x.due.push({ in: 1, id: 'bust', p: c.p, k: 'v', F: fine(s, d, c.p, k) }); }
    watch(s, d, rnd);
    if (x.post.site != d.top) x.post = { site: d.top, in: d.top >= Z.postLoc && rnd() < Z.post[0] ? Z.post[1] + rnd() * (Z.post[2] - Z.post[1]) : -1 };
    if (x.post.in > 0 && (x.post.in -= dt) <= 0 && d.grid > d.watt * .3) x.due.push({ in: 1, id: rnd() < Z.post[3] ? 'plantage' : 'netz', p: null, k: null, F: 0 }); // wer seinen Strom selbst macht, fällt niemandem auf
    if (!x.case && !x.calm && !x.due.length && x.h >= Z.watch && rnd() < (Z.hunt[0] + Z.hunt[1] * (x.h - Z.watch) / (100 - Z.watch)) * shield(s, d) * dt / 60) x.due.push({ in: 1, id: 'konto', p: null, k: null, F: 0 });
    if (x.case) { if ((x.case.left -= dt) <= 0) choose(s, d, CASES[x.case.id].opts[0].k, emit, rnd, true); } // die sichere Möglichkeit kostet nie vorab etwas
    else for (const e of [...x.due]) if ((e.in -= dt) <= 0) { x.due.splice(x.due.indexOf(e), 1); if (e.k == 'v' && !signed(s, e.p)) continue; start(s, d, e, emit); break; }
  }

  function load(o) {
    const f = fresh(), P = v => BY[v] ? v : null, arr = v => Array.isArray(v) ? v.filter(q => q && typeof q == 'object') : [], big = v => num(v, 0, E.MAX);
    f.h = num(o.h, 0, 100); f.calm = num(o.calm, 0, 600); f.churn = num(o.churn, 0, 99); f.loan = big(o.loan); f.rate = big(o.rate); f.debt = big(o.debt); f.back = big(o.back); f.backD = big(o.backD); f.backU = big(o.backU); f.backT = big(o.backT); f.tid = Math.floor(num(o.tid, 0, 1e12)); f.tn = Math.floor(num(o.tn, 0, 1e12)); f.rugs = Math.floor(num(o.rugs, -1, 1e9, -1)); f.post = { site: Math.floor(num(o.post?.site, -1, 99, -1)), in: num(o.post?.in, -1, 1200, -1) }; f.wall = num(o.wall, 0, Date.now());
    if (f.loan && !f.rate) f.rate = f.loan / Z.loanT; for (const k in f.st) f.st[k] = num(o.st?.[k], 0, E.MAX);
    for (const p of LIST) { const q = o.p?.[p.id]; if (q) f.p[p.id] = { t: Math.floor(num(q.t, 0, 1e6)), cd: num(q.cd, 0, 3600), off: num(q.off, 0, 3600) }; }
    f.act = arr(o.act).filter(a => deal(a.p, a.k)?.dur).slice(0, LIST.length).map(a => ({ p: a.p, k: a.k, left: num(a.left, 0, deal(a.p, a.k).dur), dur: deal(a.p, a.k).dur })); f.con = arr(o.con).filter((c, i, l) => P(c.p) && l.findIndex(q => q.p == c.p) == i).slice(0, Z.maxCon).map(c => ({ p: c.p, age: num(c.age, 0, 1e9) }));
    const fall = e => CASES[e.id] && (e.id != 'bust' || deal(e.p, e.k)); f.due = arr(o.due).filter(fall).slice(0, 9).map(e => ({ in: num(e.in, 0, 600), id: e.id, p: P(e.p), k: e.k || null, F: big(e.F) })); f.mal = arr(o.mal).filter(m => MAL[m.id]).slice(0, 6).map(m => ({ id: m.id, left: num(m.left, 0, MAL[m.id].dur) }));
    if (o.case && fall(o.case)) f.case = { id: o.case.id, p: P(o.case.p), k: o.case.k || null, F: big(o.case.F), left: num(o.case.left, 0, Z.wait) }; return f;
  }

  E.ext.upM = s => effects(s).up || 1; E.ext.buildM = s => effects(s).build || 1;
  [['kon1', 'Eine Hand wäscht die andere', 'Erster Deal mit einem Kontakt', x => x.st.n - x.st.scam >= 1], ['kon50', 'Gut vernetzt', '50 Deals gemacht', x => x.st.n >= 50], ['konF', 'Aktenkundig', 'Zum ersten Mal erwischt worden', x => x.st.bust >= 1]].forEach(([id, name, text, ok]) => E.ACH.push({ id, name, text, ok: s => !!X(s) && ok(X(s)) }));

  return E.use({
    id: 'contacts', Z, LIST, BY, MAL, CASES, fresh, load, deal, level, trust, isOpen, signed, running, effects, price, risk, scam, fine, loanSum, why, make, quit, meet: person, optsOf, optCost, choose, start, notice, state: X,
    revalue(x, n) { for (const k of ['loan', 'rate', 'debt']) x[k] = n(x[k]); for (const e of [...(x.due || []), x.case]) if (e) e.F = n(e.F); },
    pre(s, d) { const f = effects(s); for (const k in f) if (k == 'warn') d.warn = 1; else if (!['up', 'build', 'guard'].includes(k)) d[k] = (d[k] ?? 1) * f[k]; },
    derive(s, d) { d.hush = 0; if (!live(s)) return; for (const c of X(s).con) { const f = deal(c.p, 'v').fee; d.hush += d.gross * (f.gross || 0) + d.stromCost * (f.strom || 0); } d.cost += d.hush; d.net -= d.hush; }, // Schweigegeld läuft wie Strom und Miete
    tick,
    fork(a) { const f = fresh(); if (a) { f.st = { ...a.st }; for (const id in a.p) f.p[id] = { t: Math.floor(a.p[id].t / 2), cd: 0, off: 0 }; } return f; }, // die Kontakte erinnern sich halb
    offline(s, d, sec) { heat(s, -Z.cool * sec / 60); },
  });
})();
if (typeof globalThis != 'undefined') globalThis.Contacts = Contacts;
