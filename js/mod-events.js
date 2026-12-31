/* Zufallsereignisse: Daten, Zahlen und Regeln (kein DOM). Oberfläche: ui-events.js, Darstellung auf der Karte: worldfx.js.
   Zustand s.x.events = { cur:{id,kind,t,dur,opt,c,k,wall}|null, next, last, seen:{id:n}, choice:{id,left,cost:[€]}|null, plan, log, got }.
   cur.t läuft in Sekunden bis cur.dur. Solange choice gesetzt ist, wirkt nur fx des Ereignisses, danach das der gewählten Möglichkeit.
   E.events: choose(s,d,k,emit) | trigger(s,d,id,emit) | stop(s,emit) | effects(s) | optInfo(s,k) | pct(s,id) ; E.EVENTS = Liste für das Sammelalbum. */
(() => {
  // ---------- Zahlen ----------
  const Z = {
    first: 300, gap: [150, 300], wait: 45,       // Sekunden: Schonfrist am Anfang, Abstand, Bedenkzeit
    warn: 25,                                    // Vorwarnung durch den Draht in die Redaktion (mod-contacts.js)
    weight: [10, 6, 3, 1.2],                     // Häufigkeit je Seltenheit
    lossCash: .1, lossSec: 120,                  // Verlust höchstens 10 % des Bargelds und höchstens 120 s Ertrag
    jump: .7, drift: [.55, 1.25],                // so viel der Kursbewegung kommt sofort (nicht planbar), Endstand des Rests ist ungewiss
    kurs: [1.2, 1.4],                            // Kursbewegung: Zahl aus der Liste mal übliche Tagesschwankung der Währung mal das hier (ganzer Markt, eine Währung)
    hold: 0, decay: .07,                      // wie die Kursrechnung in engine.js: Ereignisse bleiben im Kurs, Abklingen des Schubs
    mild: { klima: [.07, .75], elektriker: [.07, .75], security: [.08, .8], technik: [.06, .7] }, // je Stufe, höchstens
    trader: [.006, .1],                          // Traderin: bei Hypes je Stufe mehr Leistung, höchstens
    wall: 1e4,                                   // so lange nach dem letzten Takt (ms) wirkt ein Ereignis noch, danach gilt man als abwesend
  };
  const RAR = ['Häufig', 'Selten', 'Episch', 'Legendär'];

  /* id, name, text, kind (für WorldFx), art (Zeichnung), r Seltenheit 0..3, min Standort, dur [von,bis], tone 1 gut / -1 schlecht / 0 gemischt
     fx: Faktoren für pre (solar/wind = Kraftwerksleistung), mild: Beruf, der schlechte Faktoren und Verluste abschwächt
     kurs: [Ziel 'all'|'one'|'mine', Stärke, siehe Z.kurs], money: Sekunden Ertrag (+/-), hype: Traderin hilft
     opts: [{ t, text, cost (Sekunden Ertrag), p (Chance), win:{fx,kurs,money,msg}, lose:{...} }], die erste Möglichkeit ist immer sicher und gratis */
  const L = [
    // Crypto
    { id: 'hype', name: 'Crypto-Hype', text: 'Sogar der Friseur fragt nach deinem Wallet.', kind: 'hype', r: 0, min: 0, dur: [90, 150], tone: 1, fx: { all: 1.2 }, kurs: ['all', .22], hype: 1 },
    { id: 'crash', name: 'Kurssturz', text: 'Alle verkaufen gleichzeitig. Niemand weiß, wer angefangen hat.', kind: 'crash', r: 0, min: 0, dur: [80, 130], tone: -1, kurs: ['all', -.22] },
    { id: 'halving', name: 'Halving', text: 'Halbe Belohnung je Block, dafür zieht der Kurs deiner Währung an.', kind: 'hype', r: 2, min: 1, dur: [150, 240], tone: 1, fx: { all: .92 }, kurs: ['mine', .65], hype: 1 },
    { id: 'etf', name: 'ETF zugelassen', text: '{c} gibt es jetzt neben Bausparvertrag und Tagesgeld.', kind: 'hype', r: 1, min: 2, dur: [100, 170], tone: 1, fx: { all: 1.1 }, kurs: ['one', .61], hype: 1 },
    { id: 'pleite', name: 'Börsenpleite', text: 'Die Handelsplattform CoinKiste ist „kurz im Wartungsmodus“.', kind: 'crash', r: 1, min: 1, dur: [80, 130], tone: -1, kurs: ['all', -.13], mild: 'security', opts: [
      { t: 'Sofort abheben', text: 'Ein Teil ist weg, der Rest ist sicher.', win: { money: -20, msg: 'Rest gerettet' } },
      { t: 'Auf den Insolvenzverwalter hoffen', text: 'Manchmal gibt es sogar Entschädigung.', p: .55, win: { money: 45, msg: 'Entschädigung bekommen' }, lose: { money: -60, msg: 'Der Verwalter ist im Urlaub' } }] },
    { id: 'meme', name: 'Meme-Rausch', text: 'Ein Hamster mit Sonnenbrille treibt {c} nach oben.', kind: 'hype', r: 1, min: 0, dur: [70, 110], tone: 1, kurs: ['one', .54], hype: 1, opts: [
      { t: 'Zuschauen und schürfen', text: 'Die Netzwerke laufen heiß, deine Karten auch.', win: { fx: { all: 1.12 }, msg: 'Gemütlich mitgeschürft' } },
      { t: 'Hamster-Coins kaufen', text: 'Mit Glück das 2,5-Fache zurück.', cost: 40, p: .5, win: { money: 100, msg: 'Der Hamster fliegt zum Mond' }, lose: { msg: 'Der Hamster ist ausgebüxt' } }] },
    { id: 'verbot', name: 'Verbot in Lummerau', text: 'Die Republik Lummerau verbietet {c}. Beide Nutzer sind empört.', kind: 'crash', r: 1, min: 1, dur: [80, 140], tone: -1, kurs: ['one', -.54] },
    { id: 'wal', name: 'Großinvestor steigt ein', text: 'Ein Unbekannter kauft {c} in rauen Mengen. Er zahlt bar.', kind: 'hype', r: 1, min: 1, dur: [80, 140], tone: 1, fx: { all: 1.08 }, kurs: ['one', .5], hype: 1 },
    // KI
    { id: 'kiboom', name: 'KI-Boom', text: 'Alle wollen Grafikkarten. KI-Aufträge zahlen jetzt viel mehr als Schürfen, neue Karten sind teurer.', kind: 'ai', r: 0, min: 2, dur: [120, 200], tone: 1, fx: { rabatt: 1.2 } },
    { id: 'kiblase', name: 'KI-Blase geplatzt', text: 'Ein Kühlschrank mit KI war wohl einer zu viel. Karten sind billig, Aufträge auch.', kind: 'ai', r: 1, min: 1, dur: [90, 150], tone: 0, fx: { rabatt: .75, all: .96 } },
    { id: 'kimiete', name: 'KI-Messe', text: 'Drei Startups stehen gleichzeitig vor deiner Tür. Alle wollen Rechenleistung, alle sind zu früh.', kind: 'ai', r: 1, min: 2, dur: [100, 160], tone: 1 }, // Anfragen kommen im Minutentakt (mod-ki.js)
    { id: 'chatbot', name: 'Chatbot empfiehlt {c}', text: '„Als Sprachmodell rate ich zu {c}.“ Millionen hören zu.', kind: 'ai', r: 1, min: 0, dur: [80, 140], tone: 1, fx: { all: 1.08 }, kurs: ['mine', .4], hype: 1 },
    { id: 'deepfake', name: 'Deepfake-Panik', text: 'Im Video weint der Erfinder von {c}. Es ist ein Kürbis mit Filter.', kind: 'crash', r: 1, min: 1, dur: [80, 130], tone: -1, kurs: ['mine', -.4], opts: [
      { t: 'Aussitzen', text: 'Kürbisse beruhigen sich von selbst.', win: { msg: 'Ruhig geblieben' } },
      { t: 'Gegendarstellung posten', text: 'Kann den Kurs retten. Oder den Kürbis berühmter machen.', cost: 10, p: .7, win: { kurs: ['mine', .36], fx: { all: 1.06 }, msg: 'Das Netz glaubt dir' }, lose: { msg: 'Jetzt folgen dem Kürbis noch mehr' } }] },
    // Natur
    { id: 'flut', name: 'Hochwasser', text: 'Der Fluss besucht die Stadt. Er bleibt länger als geplant.', kind: 'flood', r: 1, min: 1, dur: [110, 180], tone: -1, mild: 'technik', opts: [
      { t: 'Pumpen laufen lassen', text: 'Ein paar Karten müssen so lange umziehen.', win: { fx: { all: .89, strom: 1.1 }, msg: 'Pumpen laufen' } },
      { t: 'Sandsäcke kaufen', text: 'Kostet jetzt, dafür bleibt es trocken.', cost: 12, win: { fx: { all: .97 }, msg: 'Trockene Füße' } }] },
    { id: 'beben', name: 'Erdbeben', text: 'Stärke 4,2. Die Regale haben 4,3 getanzt.', kind: 'quake', r: 2, min: 2, dur: [70, 110], tone: -1, fx: { all: .89, faultM: 2 }, mild: 'technik' },
    { id: 'hitze', name: 'Hitzewelle', text: '38 Grad im Schatten, und der Schatten ist ausverkauft.', kind: 'heat', r: 0, min: 0, dur: [120, 200], tone: -1, fx: { cool: .8, solar: 1.4 }, mild: 'klima' },
    { id: 'kaelte', name: 'Kältewelle', text: 'Fenster auf, Karten freuen sich. Nur die Nachbarn klagen.', kind: null, art: 'cold', r: 0, min: 0, dur: [120, 200], tone: 1, fx: { cool: 1.35, all: 1.15 } },
    { id: 'sturm', name: 'Sturm', text: 'Trampoline ziehen Richtung Osten. Windräder feiern.', kind: 'storm', r: 0, min: 1, dur: [90, 160], tone: 0, fx: { wind: 1.7, solar: .5, faultM: 1.6, strom: 1.1 }, mild: 'elektriker' },
    { id: 'asche', name: 'Vulkanasche', text: 'Ein Vulkan mit unaussprechlichem Namen pustet Staub in deine Lüfter.', kind: null, art: 'volcano', r: 2, min: 3, dur: [90, 160], tone: -1, fx: { solar: .3, cool: .85, all: .97 }, mild: 'klima' },
    { id: 'sonne', name: 'Sonnensturm', text: 'Polarlichter über der Stadt. Die Karten finden seltsame Blöcke.', kind: null, art: 'sun', r: 2, min: 1, dur: [90, 150], tone: 1, fx: { luck: 2, block: 1.25, all: 1.05 } },
    { id: 'meteor', name: 'Meteoritenschauer', text: 'Es regnet Steine mit seltenen Erden. Chiphersteller stehen Schlange.', kind: 'meteor', r: 3, min: 1, dur: [120, 180], tone: 1, opts: [
      { t: 'Dem Museum melden', text: 'Finderlohn und ein Händedruck.', win: { fx: { rabatt: .9 }, money: 40, msg: 'Finderlohn erhalten' } },
      { t: 'Selbst graben', text: 'Seltene Erden oder nur Erde.', cost: 20, p: .6, win: { fx: { rabatt: .8 }, money: 110, msg: 'Seltene Erden gefunden' }, lose: { fx: { rabatt: .95 }, msg: 'Es war eine alte Radkappe' } }] },
    // Politik und Wirtschaft
    { id: 'krieg', name: 'Krieg in der Ferne', text: 'Im fernen Ostravien wird gekämpft. Energie wird knapp, die Märkte sind nervös.', kind: 'war', r: 2, min: 2, dur: [140, 220], tone: -1, fx: { strom: 1.35 }, kurs: ['all', -.11], noise: .012, mild: 'elektriker' },
    { id: 'frieden', name: 'Friedensvertrag', text: 'Ostravien und seine Nachbarn haben unterschrieben. Alle atmen auf.', kind: 'party', r: 2, min: 2, dur: [140, 220], tone: 1, fx: { strom: .75, all: 1.18 }, kurs: ['all', .14], hype: 1 },
    { id: 'zoll', name: 'Zölle auf Chips', text: 'Ein Beamter hat das Wort Grafikkarte entdeckt.', kind: null, art: 'chip', r: 1, min: 1, dur: [110, 180], tone: -1, opts: [
      { t: 'Zähneknirschend zahlen', text: 'Karten sind für eine Weile teurer.', win: { fx: { rabatt: 1.22 }, msg: 'Zoll bezahlt' } },
      { t: 'Container umleiten', text: 'Offiziell sind es jetzt Toaster.', cost: 12, p: .7, win: { fx: { rabatt: .92 }, msg: 'Toaster günstig verzollt' }, lose: { fx: { rabatt: 1.22 }, msg: 'Ein Toaster hatte drei Lüfter' } }] },
    { id: 'razzia', name: 'Steuerrazzia', text: 'Zwölf Beamte, ein Schuhkarton voller Belege.', kind: 'police', r: 1, min: 2, dur: [70, 110], tone: -1, mild: 'security', opts: [
      { t: 'Alles offenlegen', text: 'Kleine Nachzahlung, dann ist Ruhe.', win: { money: -25, msg: 'Nachgezahlt, Akte geschlossen' } },
      { t: 'Steuerberaterin holen', text: 'Sie kennt Paragrafen, die noch keiner kennt.', cost: 10, p: .7, win: { money: 30, msg: 'Sogar Geld zurück' }, lose: { money: -35, msg: 'Der Karton war von 2019' } }] },
    { id: 'foerder', name: 'Förderprogramm', text: 'Das Amt fördert „Digitales mit Lüfter“. Das bist du.', kind: null, art: 'money', r: 1, min: 1, dur: [60, 90], tone: 1, opts: [
      { t: 'Kurzantrag stellen', text: 'Eine Seite, sofort bewilligt.', win: { money: 40, msg: 'Bewilligt' } },
      { t: 'Großer Antrag', text: '74 Seiten, dreifache Ausfertigung.', cost: 10, p: .55, win: { money: 115, msg: 'Volle Förderung' }, lose: { msg: 'Seite 73 fehlte' } }] },
    { id: 'zinshoch', name: 'Zinswende nach oben', text: 'Geld wird teuer. Vermieter auch. Verkäufer werden nervös.', kind: null, art: 'bank', r: 1, min: 2, dur: [110, 180], tone: 0, fx: { rentM: 1.3, move: .9 }, kurs: ['all', -.09] },
    { id: 'zinstief', name: 'Zinswende nach unten', text: 'Das Sparbuch bringt nichts mehr. Alle suchen etwas mit mehr Pfeffer.', kind: null, art: 'bank', r: 1, min: 2, dur: [110, 180], tone: 1, fx: { rentM: .8, all: 1.08 }, kurs: ['all', .18], hype: 1 },
    { id: 'stromkrise', name: 'Stromkrise', text: 'Das Netz wackelt. Die Stadtwerke bitten um Kerzen.', kind: 'blackout', r: 1, min: 1, dur: [110, 180], tone: -1, mild: 'elektriker', opts: [
      { t: 'Sparbetrieb', text: 'Weniger Leistung, normale Rechnung.', win: { fx: { all: .88 }, msg: 'Karten auf Sparflamme' } },
      { t: 'Volle Leistung', text: 'Teurer Netzstrom. Lohnt sich mit eigenen Kraftwerken.', win: { fx: { strom: 1.6 }, msg: 'Der Zähler glüht' } },
      { t: 'Ersatzleitung mieten', text: 'Kostet jetzt, dann läuft alles normal.', cost: 14, win: { fx: { strom: 1.05 }, msg: 'Leitung steht' } }] },
    { id: 'negativ', name: 'Strom fast geschenkt', text: 'Zu viel Wind, zu wenig Waschmaschinen.', kind: null, art: 'plug', r: 1, min: 0, dur: [120, 200], tone: 1, fx: { strom: .3 } },
    { id: 'mangel', name: 'Chipmangel', text: 'Fabrik wartet auf Teile, Teile warten auf Fabrik.', kind: null, art: 'chip', r: 1, min: 1, dur: [110, 180], tone: 0, fx: { rabatt: 1.28, all: 1.1 } },
    { id: 'ueber', name: 'Chip-Überproduktion', text: 'Jemand hat eine Null zu viel bestellt. Karten gibt es fast im Bündel.', kind: null, art: 'chip', r: 1, min: 0, dur: [80, 130], tone: 1, fx: { rabatt: .75 } },
    // Alltag
    { id: 'fest', name: 'Stadtfest', text: 'Blaskapelle, Bratwurst und erstaunlich viele goldene Coins.', kind: 'party', r: 0, min: 0, dur: [100, 160], tone: 1, fx: { all: 1.18, gold: 1.6, tap: 1.5 } },
    { id: 'lan', name: 'LAN-Party', text: 'Zwanzig Freunde bringen ihre Rechner mit. Und Nudelsalat.', kind: 'party', r: 0, min: 0, dur: [90, 140], tone: 1, fx: { all: 1.22, tap: 1.3 } },
    { id: 'influencer', name: 'Influencer zu Besuch', text: 'Er filmt alles. Wirklich alles.', kind: 'party', r: 1, min: 1, dur: [90, 140], tone: 1, mild: 'security', opts: [
      { t: 'Kurze Führung', text: 'Ein paar nette Bilder, mehr nicht.', win: { fx: { tap: 1.4, all: 1.12 }, msg: 'Nettes Video' } },
      { t: 'Livestream im Serverraum', text: 'Reichweite! Hoffentlich hängt kein Passwort an der Wand.', p: .6, win: { fx: { tap: 1.8, all: 1.28 }, kurs: ['mine', .22], msg: 'Zwei Millionen schauen zu' }, lose: { money: -30, msg: 'Das Passwort war im Bild' } }] },
    { id: 'marder', name: 'Marder im Kabel', text: 'Er bevorzugt Glasfaser. Feinschmecker.', kind: null, art: 'marten', r: 0, min: 0, dur: [70, 120], tone: -1, fx: { all: .93, faultM: 1.8 }, mild: 'technik' },
    { id: 'vermieter', name: 'Vermieter-Kontrolle', text: '„Ich wollte nur kurz den Zähler ablesen. Warum ist es hier 40 Grad?“', kind: null, art: 'house', r: 0, min: 0, dur: [90, 140], tone: -1, opts: [
      { t: 'Ehrlich sein', text: 'Er will mehr Miete.', win: { fx: { rentM: 1.5 }, msg: 'Miete steigt kurz' } },
      { t: 'Kuchen anbieten', text: 'Hilft fast immer.', cost: 5, win: { fx: { rentM: .9 }, msg: 'Er nimmt noch ein Stück' } },
      { t: 'Als Sauna ausgeben', text: 'Mutig. Er mag Saunen.', p: .5, win: { fx: { rentM: .5, all: 1.06 }, msg: 'Er kommt mit Handtuch wieder' }, lose: { money: -20, msg: 'Er hat eine Rechnung geschrieben' } }] },
    { id: 'kaffee', name: 'Kaffee im Netzteil', text: 'Der Praktikant war es. Er hat auch schon Entschuldigungskekse geholt.', kind: null, art: 'coffee', r: 0, min: 1, dur: [60, 90], tone: -1, fx: { all: .95 }, money: -18, mild: 'technik', need: s => s.staff[0] > 0 },
    { id: 'einbruch', name: 'Einbruchsversuch', text: 'Jemand wollte die Karten tragen. Er kam bis zur Treppe.', kind: 'police', r: 1, min: 3, dur: [60, 100], tone: -1, money: -40, mild: 'security' },
    // Netz und Börse
    { id: 'fork', name: 'Netz spaltet sich', text: 'Aus {c} werden zwei. Beide Hälften halten sich für das Original.', kind: 'hype', art: 'crash', r: 2, min: 1, dur: [100, 160], tone: 0, opts: [
      { t: 'Beim Original bleiben', text: 'Solide. Der Kurs wackelt nur kurz.', win: { fx: { all: 1.05 }, msg: 'Alles beim Alten' } },
      { t: 'Neue Kette schürfen', text: 'Kaum Konkurrenz, wenn sie überlebt.', p: .55, win: { fx: { all: 1.45, luck: 1.4 }, msg: 'Die neue Kette läuft' }, lose: { fx: { all: .8 }, msg: 'Nach zwei Blöcken war Schluss' } }] },
    { id: 'angriff', name: 'Angriff auf das Netz', text: 'Jemand hat die Mehrheit im Netz von {c} und schreibt die Geschichte um.', kind: 'crash', r: 2, min: 2, dur: [90, 140], tone: -1, fx: { block: .8 }, kurs: ['mine', -.35], mild: 'security', opts: [
      { t: 'Abwarten', text: 'Die Blöcke kommen langsamer.', win: { msg: 'Der Angreifer gibt auf' } },
      { t: 'Zum Schutz mitschürfen', text: 'Kostet Strom und Nerven. Das Netz ist dankbar.', cost: 15, p: .65, win: { fx: { block: 1.5, luck: 1.5 }, kurs: ['mine', .3], msg: 'Netz verteidigt' }, lose: { fx: { strom: 1.2 }, msg: 'Er hatte mehr Karten' } }] },
    { id: 'gebuehren', name: 'Gebührenrausch', text: 'Alle wollen gleichzeitig überweisen. Wer schürft, kassiert mit.', kind: 'hype', r: 0, min: 0, dur: [80, 130], tone: 1, fx: { all: 1.25, block: 1.15 } },
    { id: 'bankrun', name: 'Schlange vor der Bank', text: 'Die Sparkasse hat gerade „technische Probleme“. Viele probieren Crypto.', kind: 'hype', art: 'bank', r: 2, min: 2, dur: [110, 170], tone: 1, kurs: ['all', .28], hype: 1 },
    { id: 'walkampf', name: 'Duell der Großanleger', text: 'Zwei Riesen handeln gegeneinander. Dazwischen wird es ungemütlich.', kind: 'crash', art: 'hype', r: 1, min: 1, dur: [100, 160], tone: 0, noise: .035, fx: { sell: 1.08 } },
    { id: 'altwal', name: 'Uralte Coins erwachen', text: 'Nach 14 Jahren bewegt sich ein vergessenes Wallet voller {c}. Alle halten die Luft an.', kind: 'crash', r: 2, min: 1, dur: [80, 130], tone: -1, kurs: ['one', -.6] },
    // Farm und Alltag
    { id: 'trojaner', name: 'Erpresser-Virus', text: 'Auf allen Bildschirmen steht: „Zahlen, bitte.“ Immerhin höflich.', kind: 'blackout', r: 1, min: 1, dur: [80, 130], tone: -1, mild: 'security', opts: [
      { t: 'Sicherung einspielen', text: 'Dauert, klappt aber immer.', win: { fx: { all: .8 }, msg: 'Sicherung läuft ein' } },
      { t: 'Lösegeld zahlen', text: 'Vielleicht halten sie Wort.', cost: 18, p: .6, win: { msg: 'Alles wieder frei' }, lose: { fx: { all: .75 }, msg: 'Sie wollen noch einmal Geld' } },
      { t: 'Den Praktikanten fragen', text: 'Er kennt da jemanden.', p: .4, win: { fx: { all: 1.15 }, msg: 'Virus weg, Rechner schneller' }, lose: { fx: { all: .7 }, msg: 'Jetzt läuft überall ein Spiel' } }] },
    { id: 'festplatte', name: 'Alte Festplatte gefunden', text: 'Ganz unten in einer Kiste liegt sie. Aufschrift: „Wichtig? 2011“.', kind: null, art: 'chip', r: 1, min: 0, dur: [50, 80], tone: 1, opts: [
      { t: 'Auf dem Flohmarkt verkaufen', text: 'Ein Sammler zahlt sofort.', win: { money: 30, msg: 'An einen Sammler verkauft' } },
      { t: 'Passwort raten', text: 'Darauf könnte ein Vermögen liegen. Oder Urlaubsfotos.', p: .3, win: { money: 115, msg: 'Passwort war „passwort“' }, lose: { msg: 'Es waren Urlaubsfotos' } },
      { t: 'Datenretter beauftragen', text: 'Teuer, aber er kann etwas.', cost: 25, p: .65, win: { money: 105, msg: 'Altes Wallet gerettet' }, lose: { msg: 'Der Magnet war keine gute Idee' } }] },
    { id: 'abwaerme', name: 'Nachbarn wollen Wärme', text: 'Das Freibad nebenan fragt, ob du heizen könntest. Du heizt sowieso.', kind: null, art: 'heat', r: 1, min: 1, dur: [120, 190], tone: 1, opts: [
      { t: 'Wärme verschenken', text: 'Der Vermieter ist gerührt.', win: { fx: { rentM: .7, cool: 1.1 }, msg: 'Das Freibad ist beliebt' } },
      { t: 'Wärme verkaufen', text: 'Rohre kosten, danach zahlt das Freibad mit.', cost: 12, win: { fx: { strom: .6, cool: 1.15 }, msg: 'Das Freibad zahlt mit' } },
      { t: 'Sauna eröffnen', text: 'Vielleicht der Renner des Winters.', cost: 15, p: .6, win: { money: 85, msg: 'Ausverkauft bis Sonntag' }, lose: { fx: { cool: .85 }, msg: 'Der Aufguss lief in die Lüftung' } }] },
    { id: 'pizza', name: 'Hunger im Team', text: 'Der Kühlschrank ist leer, die Stimmung auch.', kind: null, art: 'coffee', r: 0, min: 1, dur: [90, 140], tone: 0, need: s => s.staff.some(n => n > 0), opts: [
      { t: 'Auf später vertrösten', text: 'Mit leerem Magen schraubt es sich schlecht.', win: { fx: { all: .94 }, msg: 'Der Magen knurrt lauter als die Lüfter' } },
      { t: 'Pizza für alle', text: 'Bewährtes Mittel gegen alles.', cost: 6, win: { fx: { all: 1.15, faultM: .5 }, msg: 'Satt und fleißig' } },
      { t: 'Grillfest', text: 'Großartig, solange die Würstchen nicht am Rack liegen.', cost: 14, p: .75, win: { fx: { all: 1.3, tap: 1.3 }, msg: 'Bestes Team der Stadt' }, lose: { fx: { cool: .8, all: 1.05 }, msg: 'Rauch in der Lüftung' } }] },
    { id: 'paket', name: 'Streik der Paketboten', text: 'Die Boten sitzen im Kreis und singen. Pakete liegen daneben.', kind: null, art: 'chip', r: 1, min: 0, dur: [110, 170], tone: -1, opts: [
      { t: 'Abwarten', text: 'Karten sind so lange teurer.', win: { fx: { rabatt: 1.15 }, msg: 'Der Streik geht weiter' } },
      { t: 'Selbst abholen', text: 'Mit Handkarren und Nachbars Dackel.', cost: 8, win: { fx: { rabatt: .9 }, msg: 'Ab Lager ist es billiger' } }] },
    { id: 'blitz', name: 'Gewitter über der Farm', text: 'Es blitzt. Die Karten zucken. Du auch.', kind: 'storm', r: 1, min: 1, dur: [70, 120], tone: -1, mild: 'elektriker', opts: [
      { t: 'Teile ausstecken', text: 'Sicher ist sicher.', win: { fx: { all: .82 }, msg: 'Halbe Kraft, kein Schaden' } },
      { t: 'Weiterlaufen lassen', text: 'Meistens geht es gut.', p: .65, win: { fx: { all: 1.05 }, msg: 'Kein Einschlag' }, lose: { fx: { all: .8, faultM: 2.5 }, money: -25, msg: 'Einschlag im Nachbarhaus, Funken bei dir' } }] },
    { id: 'schnee', name: 'Schneechaos', text: 'Zwei Meter Neuschnee. Die Karten sind begeistert, der Lieferdienst nicht.', kind: null, art: 'cold', r: 1, min: 0, dur: [120, 180], tone: 0, fx: { cool: 1.4, all: 1.12, rabatt: 1.12, solar: .5 } },
    { id: 'finsternis', name: 'Sonnenfinsternis', text: 'Mittags wird es Nacht. Alle schauen hoch, die Blöcke fallen herunter.', kind: null, art: 'sun', r: 3, min: 0, dur: [80, 120], tone: 1, fx: { solar: .1, luck: 3, gold: 2, all: 1.1 } },
    { id: 'doku', name: 'Fernsehteam kommt', text: '„Wir drehen etwas über die Zukunft. Können Sie dabei blinken?“', kind: 'party', r: 1, min: 2, dur: [90, 140], tone: 1, opts: [
      { t: 'Kurzes Interview', text: 'Danach klicken alle mit.', win: { fx: { tap: 1.5, gold: 1.3 }, msg: 'Schöner Beitrag, kurz vor dem Wetter' } },
      { t: 'Ganze Serie drehen', text: 'Bringt Geld, die Lampen brauchen Strom.', p: .7, win: { money: 80, fx: { strom: 1.15 }, msg: 'Staffel zwei bestellt' }, lose: { fx: { all: .9 }, msg: 'Das Kabelteam zog den falschen Stecker' } }] },
    { id: 'immoflaute', name: 'Flaute bei Gebäuden', text: 'Keiner will mehr Hallen. Außer dir, zufällig.', kind: null, art: 'house', r: 1, min: 2, dur: [130, 200], tone: 1, fx: { move: .85, rentM: .8 } },
    { id: 'volksentscheid', name: 'Abstimmung über Crypto', text: 'Die Stadt stimmt ab, ob Schürfer den Marktplatz heizen dürfen.', kind: 'party', art: 'bank', r: 1, min: 2, dur: [110, 170], tone: 0, opts: [
      { t: 'Nicht einmischen', text: 'Es geht knapp aus, wie immer.', win: { fx: { all: 1.06 }, msg: 'Knapp dafür' } },
      { t: 'Plakate kleben', text: 'Mit Glück gibt es Rabatt auf Strom.', cost: 12, p: .65, win: { fx: { strom: .55, all: 1.1 }, msg: 'Deutliche Mehrheit für dich' }, lose: { fx: { strom: 1.15 }, msg: 'Das Plakat hatte einen Tippfehler' } }] },
    { id: 'ufo', name: 'Lichter am Himmel', text: 'Etwas Rundes schwebt über der Farm. Deine Karten rechnen plötzlich fremde Zahlen.', kind: 'meteor', art: 'sun', r: 3, min: 3, dur: [100, 150], tone: 1, opts: [
      { t: 'Höflich winken', text: 'Man winkt zurück. Mit etwas.', win: { fx: { all: 1.25, luck: 2 }, msg: 'Nette Leute' } },
      { t: 'Eine Karte tauschen', text: 'Ihre Karte sieht sehr ungewöhnlich aus.', cost: 20, p: .65, win: { fx: { all: 1.7, luck: 2 }, msg: 'Die Karte schwebt beim Rechnen' }, lose: { fx: { all: 1.05 }, msg: 'Es war ein Toaster' } }] },
  ];
  const BY = Object.fromEntries(L.map(e => [e.id, e])), C = i => E.COINS[i] ? E.COINS[i].name : 'Bitcoin';
  const fill = (t, c) => t.replace(/\{c\}/g, c == null ? 'deine Währung' : C(c));

  // ---------- Hilfen ----------
  const base = d => Math.max(d.gross, .5);                                             // Ertrag je Sekunde, gegen Null am Anfang
  const lvl = (s, id) => { const i = E.STAFF.findIndex(x => x.id == id); return i < 0 ? 0 : s.staff[i] * (1 + .5 * s.train[i]); };
  const shield = (s, e) => { const m = e.mild && Z.mild[e.mild]; return m ? Math.min(m[1], m[0] * lvl(s, e.mild)) : 0; }; // Anteil des Schadens, der wegfällt
  const upBad = { strom: 1, rentM: 1, faultM: 1, heatM: 1, rabatt: 1, move: 1 }, bad = (k, f) => upBad[k] ? f > 1 : f < 1;
  const X = s => s.x && s.x.events;
  function out(cur) { const e = BY[cur.id], o = e.opts && cur.opt != null ? e.opts[cur.opt] : null; return o ? (cur.win === false ? o.lose : o.win) || {} : null; }
  // aktuell wirkende Faktoren samt Milderung
  function factors(s, cur) {
    const e = BY[cur.id], r = { ...e.fx }, o = out(cur), m = shield(s, e); if (o && o.fx) for (const k in o.fx) r[k] = (r[k] || 1) * o.fx[k];
    for (const k in r) if (m && bad(k, r[k])) r[k] = 1 + (r[k] - 1) * (1 - m);
    if (e.hype) { const t = Math.min(Z.trader[1], Z.trader[0] * lvl(s, 'trader')); if (t) r.all = (r.all || 1) * (1 + t); } return r;
  }
  const loss = (s, d, sec, m) => { const v = Math.max(0, Math.min(s.eur * Z.lossCash, base(d) * Math.min(Z.lossSec, sec) * (1 - m))); s.eur -= v; return -v; };
  const money = (s, d, sec, m) => !sec ? 0 : sec > 0 ? E.cash(s, base(d) * sec) : loss(s, d, -sec, m);
  function kurs(s, cur, k, rnd) { // Sprung sofort, Rest als Trend mit ungewissem Ende, danach gehalten bis zum Ereignisende
    if (!k) return; const c = k[0] == 'mine' ? cur.c ?? s.coin : k[0] == 'one' ? cur.c : -1, a = Z.drift;
    E.COINS.forEach((q, i) => { if (q.fix || c >= 0 && i != c) return; const m = s.market[i], w = k[1] * q.tag * (c < 0 ? Z.kurs[0] : Z.kurs[1]), end = w * (a[0] + (a[1] - a[0]) * rnd()); m.p = E.clampP(m.p * Math.exp(w * Z.jump)); m.tr += (end - w * Z.jump) * Z.decay + end * Z.hold; cur.k.push([i, end]); });
  }
  const can = (s, e) => E.hoechst(s) >= e.min && (!e.need || e.need(s));
  function pick(s, rnd) {
    const x = X(s), l = L.filter(e => can(s, e) && e.id != x.last), w = l.map(e => Z.weight[e.r] * (e.id == 'frieden' ? (x.seen.krieg || 0) > (x.seen.frieden || 0) ? 4 : .3 : 1)); // Frieden folgt meist auf Krieg
    let r = rnd() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < l.length; i++) if ((r -= w[i]) < 0) return l[i].id; return l[0].id;
  }

  // ---------- Ablauf ----------
  const pack = (s, cur, more) => { const e = BY[cur.id]; return { id: cur.id, kind: e.kind, art: e.art || e.kind, name: fill(e.name, cur.c), text: fill(e.text, cur.c), tone: e.tone, c: cur.c, ...more }; };
  function start(s, d, id, emit, rnd) {
    const e = BY[id], x = X(s); if (!e) return false; if (x.cur) stop(s, emit);
    const open = E.COINS.map((_, i) => i).filter(i => E.tradable(s, i)).slice(-4), dur = Math.round(e.dur[0] + rnd() * (e.dur[1] - e.dur[0]));
    const at = [e.kurs, ...(e.opts || []).flatMap(o => [o.win && o.win.kurs, o.lose && o.lose.kurs])].filter(Boolean).map(k => k[0]);
    const cur = x.cur = { id, kind: e.kind, t: 0, dur: e.opts ? dur + Z.wait : dur, opt: null, win: null, c: at.includes('one') ? open[Math.floor(rnd() * open.length)] : at.includes('mine') ? E.tradable(s, s.coin) ? s.coin : open[open.length - 1] : null, k: [], n: 0, got: 0, first: 0, wall: Date.now() };
    x.last = id; x.plan = null; x.seen[id] = (x.seen[id] || 0) + 1; cur.first = x.seen[id] == 1 ? 1 : 0;
    kurs(s, cur, e.kurs, rnd); cur.got = money(s, d, e.money, shield(s, e));
    if (e.opts) x.choice = { id, left: Z.wait, dur, cost: e.opts.map(o => (o.cost || 0) * base(d)) }; else x.choice = null;
    emit('events:start', pack(s, cur, { got: cur.got, choice: !!e.opts, first: !!cur.first })); if (e.opts) emit('events:choice', pack(s, cur, { left: Z.wait })); return true;
  }
  function choose(s, d, k, emit = () => {}, rnd = E.zufall, auto) {
    const x = X(s), ch = x && x.choice, cur = x && x.cur; if (!ch || !cur) return null; const e = BY[cur.id], o = e.opts[k], c = ch.cost[k]; if (!o || c > s.eur) return null;
    s.eur -= c; x.choice = null; cur.opt = k; cur.win = o.p == null || rnd() < o.p; cur.dur = cur.t + ch.dur; const r = out(cur);
    kurs(s, cur, r.kurs, rnd); const v = money(s, d, r.money, shield(s, e)); cur.got += v - c;
    const res = pack(s, cur, { opt: k, label: o.t, msg: r.msg || o.t, win: cur.win, risk: o.p != null, got: v - c, auto: !!auto }); emit('events:chosen', res); return res;
  }
  function stop(s, emit = () => {}) {
    const x = X(s), cur = x.cur; if (!cur) return; const e = BY[cur.id], r = out(cur);
    x.log.unshift({ id: cur.id, c: cur.c, at: Math.round(s.play), got: cur.got, msg: r && r.msg || '' }); x.log.length = Math.min(8, x.log.length);
    x.cur = x.choice = null; emit('events:end', pack(s, cur, { got: cur.got, msg: r && r.msg || '' }));
  }
  const gap = rnd => Z.gap[0] + rnd() * (Z.gap[1] - Z.gap[0]);

  const num = (v, lo, hi, z) => isFinite(v) && v !== null && v !== '' ? Math.min(hi, Math.max(lo, +v)) : z;
  const fresh = () => ({ cur: null, next: Z.first, last: null, seen: {}, choice: null, plan: null, log: [] });
  E.use({
    voll(s) { for (const e of L) X(s).seen[e.id] = X(s).seen[e.id] || 1; }, // Sandbox: alles freigeschaltet
    id: 'events', fresh,
    revalue(x, n) { for (const l of [x.cur, ...(x.log || [])]) if (l) l.got = n(l.got); if (x.choice && Array.isArray(x.choice.cost)) x.choice.cost = x.choice.cost.map(v => n(v)); },
    load(o) {
      const x = fresh(); if (!o || typeof o != 'object') return x; const co = c => Number.isInteger(c) && E.COINS[c] ? c : null;
      x.next = num(o.next, 0, 600, 200); x.last = BY[o.last] ? o.last : null; x.plan = BY[o.plan] ? o.plan : null;
      for (const e of L) { const n = Math.floor(num(o.seen && o.seen[e.id], 0, 1e9, 0)); if (n) x.seen[e.id] = n; }
      if (Array.isArray(o.log)) x.log = o.log.filter(l => l && BY[l.id]).slice(0, 8).map(l => ({ id: l.id, c: co(l.c), at: num(l.at, 0, 1e12, 0), got: num(l.got, -1e60, 1e60, 0), msg: String(l.msg || '').slice(0, 80) }));
      const c = o.cur, e = c && BY[c.id]; if (e) {
        const n = e.opts ? e.opts.length : 0, ch = o.choice, wait = n && ch && Array.isArray(ch.cost) && ch.cost.length == n, opt = n && Number.isInteger(c.opt) && e.opts[c.opt] ? c.opt : null; if (n && !wait && opt == null) return x;
        x.cur = { id: e.id, kind: e.kind, t: num(c.t, 0, 600, 0), dur: num(c.dur, 1, 600, 60), opt, win: opt == null ? null : c.win !== false || !e.opts[opt].lose, c: co(c.c), k: Array.isArray(c.k) ? c.k.filter(q => Array.isArray(q) && co(q[0]) != null && isFinite(q[1])).slice(0, 24).map(q => [q[0], num(q[1], -1, 1, 0)]) : [], n: 0, got: num(c.got, -1e60, 1e60, 0), first: 0, wall: num(c.wall, 0, Date.now(), 0) };
        if (wait && opt == null) x.choice = { id: e.id, left: num(ch.left, 0, Z.wait, Z.wait), dur: num(ch.dur, 30, 300, 90), cost: ch.cost.map(v => num(v, 0, 1e60, 0)) };
      } return x;
    },
    pre(s, d) {
      const x = X(s), cur = x && x.cur; d.move = d.move || 1; if (!cur || !BY[cur.id] || Date.now() - cur.wall > Z.wall) return; // war man weg, wirkt nichts (Offline-Ertrag bleibt unberührt)
      const f = factors(s, cur); for (const k in f) if (k == 'solar') d.plantW[0] *= f[k]; else if (k == 'wind') d.plantW[1] *= f[k]; else d[k] *= f[k];
    },
    tick(s, d, dt, emit, rnd) {
      const x = X(s), cur = x.cur; if (cur) {
        const e = BY[cur.id]; cur.t += dt; cur.wall = Date.now(); cur.n += dt;
        for (let g = 0; cur.n >= 2 && g < 30; g++) { cur.n -= 2; for (const [i, end] of cur.k) s.market[i].tr += end * Z.hold * Z.decay; if (e.noise) s.market.forEach((m, i) => { m.tr += (rnd() - .5) * e.noise * .4 * E.COINS[i].tag; }); }
        if (x.choice) { if ((x.choice.left -= dt) <= 0) choose(s, d, 0, emit, rnd, true); } else if (cur.t >= cur.dur) { stop(s, emit); x.next = gap(rnd); }
        return;
      }
      x.next -= dt; if (s.play < Z.first) { x.next = Math.max(x.next, 5); return; }
      if (!x.plan && x.next <= Z.warn) { x.plan = pick(s, rnd); if (d.warn) { const e = BY[x.plan]; emit('events:warn', { id: e.id, kind: e.kind, art: e.art || e.kind, name: fill(e.name, null), tone: e.tone, in: Math.max(0, x.next) }); } }
      if (x.next <= 0) { const id = x.plan && can(s, BY[x.plan]) ? x.plan : pick(s, rnd); start(s, d, id, emit, rnd); }
    },
    fork(a) { return { ...fresh(), next: 240, last: a.last, seen: { ...a.seen }, log: a.log }; },
    offline(s, d, sec) { const x = X(s), cur = x.cur; if (sec < 60) { if (cur) cur.wall = Date.now(); return; } if (cur) stop(s); x.plan = null; x.next = Math.max(60, x.next); }, // kein Schaden während der Abwesenheit
  });

  // ---------- Für die Oberfläche ----------
  const LAB = { all: 'Leistung aller Karten', strom: 'Stromkosten', cool: 'Kühlleistung', rabatt: 'Kartenpreise', rentM: 'Miete', faultM: 'Störungen', heatM: 'Abwärme', luck: 'Chance auf seltene Blöcke', block: 'Blöcke füllen sich', gold: 'Goldene Coins', tap: 'Klickwert', move: 'Gebäudepreise', solar: 'Solarstrom', wind: 'Windstrom', sell: 'Schürferlös' };
  const pc = f => { const v = Math.round((f - 1) * 100); return (v < 0 ? '−' + -v : '+' + v) + ' %'; };
  const fxRows = f => Object.keys(f).filter(k => LAB[k] && Math.round((f[k] - 1) * 100)).map(k => ({ label: LAB[k], val: pc(f[k]), good: !bad(k, f[k]) }));
  const kRow = (k, c) => k && ({ label: k[0] == 'all' ? 'Alle Kurse' : 'Kurs ' + (c == null ? 'deiner Währung' : C(c)), val: 'ca. ' + pc(Math.exp(k[1] * .9)), good: k[1] > 0 });
  // Zeilen { label, val, good } der gerade wirkenden Folgen
  function effects(s) {
    const x = X(s), cur = x && x.cur; if (!cur) return []; const e = BY[cur.id], o = out(cur), k = e.kurs && o && o.kurs ? [e.kurs[0], e.kurs[1] + o.kurs[1]] : e.kurs || o && o.kurs, r = [...fxRows(factors(s, cur)), k && Math.abs(k[1]) > .03 && kRow(k, cur.c)].filter(Boolean);
    if (cur.got) r.push({ label: cur.got > 0 ? 'Einmalig erhalten' : 'Einmalig verloren', val: E.fmt(Math.abs(cur.got)) + ' €', good: cur.got > 0 }); return r;
  }
  // Folgen einer Möglichkeit: { t, text, cost, can, safe, p, win:[Zeilen], lose:[Zeilen] }
  function optInfo(s, d, k) {
    const x = X(s), e = BY[x.cur.id], o = e.opts[k], m = shield(s, e), rows = w => { if (!w) return []; const f = { ...w.fx }; for (const q in f) if (m && bad(q, f[q])) f[q] = 1 + (f[q] - 1) * (1 - m); const r = [...fxRows(f), kRow(w.kurs, x.cur.c)].filter(Boolean); if (w.money) { const v = w.money > 0 ? base(d) * w.money : Math.min(s.eur * Z.lossCash, base(d) * -w.money * (1 - m)); r.push({ label: 'Geld', val: (w.money > 0 ? '+' : '−') + E.fmt(v) + ' €', good: w.money > 0 }); } return r; };
    const cost = x.choice ? x.choice.cost[k] : 0; return { t: o.t, text: o.text, cost, can: cost <= s.eur, safe: k == 0, p: o.p == null ? 1 : o.p, win: rows(o.win), lose: rows(o.lose) };
  }
  const HELP = { klima: 'Kältetechniker', elektriker: 'Elektriker', security: 'Security', technik: 'Technikerin' };
  E.EVENTS = L.map(e => ({ id: e.id, name: fill(e.name, null), text: fill(e.text, null), kind: e.kind, art: e.art || e.kind, rarity: e.r, tone: e.tone, min: e.min }));
  E.events = { Z, RAR, list: L, by: BY, choose, stop, effects, optInfo, title: (id, c) => fill(BY[id].name, c), text: (id, c) => fill(BY[id].text, c),
    trigger: (s, d, id, emit = () => {}, rnd = E.zufall) => start(s, d, id || pick(s, rnd), emit, rnd),
    helper: (s, id) => { const e = BY[id], m = shield(s, e); return e.mild ? { name: HELP[e.mild], cut: m } : null; } };
})();
