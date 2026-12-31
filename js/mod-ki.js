/* KI-Aufträge (kein DOM): erfundene Auftraggeber mieten Rechenleistung. Oberfläche: ui-ki.js.
   Wie es läuft: Anfragen kommen von allein. Im Gespräch handelt man Preis und Frist aus, danach rechnet der eingestellte Anteil der Karten (share) an allen laufenden Aufträgen zugleich (split) und fehlt so lange beim Schürfen (d.lent in engine.js). Blöcke, Klicks und goldene Coins laufen normal weiter.
   Bezahlt wird je geleisteter Arbeit: der größte Teil laufend, der Rest (bon) als Prämie am Ende. Boosts vom Mine-Button beschleunigen den Auftrag genauso wie das Schürfen. Preise sind Vielfache des Schürfertrags beim mittleren Kurs (k = 1: gleich viel), passen also in jede Spielphase.
   Nachfrage ph: normal, hype (KI zahlt deutlich mehr als Schürfen) oder flau. Ein Hype kommt von selbst oder mit dem Ereignis „KI-Boom“, „KI-Blase geplatzt“ beendet ihn.
   Zustand s.x.ki = { k Preisniveau, ph, t (s bis zum Wechsel), nx (s bis zur nächsten Anfrage), id, off:[Anfragen {id,c,j,T,k0,k,max,g Geduld,f Frist,left,used,opts,fin,like,log}], con:[Aufträge {id,c,j, P Ertrag der Farm bei Vertragsschluss, W Arbeit in Sekunden dieser Farm, done, m laufende € je Einheit, k, B Prämie in €, bm Faktor darauf, left Frist, dur, at (Zwischenfall bei diesem Anteil), eur}],
   auto: 1 = der KI-Makler (E.STAFF 'ki') kümmert sich um alles, wenn er eingestellt ist (makler), auto 0 = aus,
   call: Zwischenfall {id,con,left} | null, share, r Ruf, know:{Auftraggeber:{Argument: 1 | 0 | -1}}, st, msg:[was während der Abwesenheit fertig wurde] }. */
const KI = (() => {
  // ---------- Zahlen ----------
  const Z = {
    loc: 2,                                       // ab diesem Standort
    first: 40, gap: [150, 270], gapHype: [40, 80], gapFair: [15, 28], // Sekunden bis zur nächsten Anfrage: am Anfang, normal, im Hype, während der KI-Messe
    maxOff: 3, stay: [150, 240],                  // offene Anfragen, so lange bleiben sie liegen
    k: { normal: 1, hype: 1.9, flau: .75 }, kT: 45, // Preisniveau je Phase, Trägheit in Sekunden
    normal: [1500, 2700], hype: [360, 540], flau: [240, 420], boom: 300, // Dauer der Phasen, Mindestdauer beim Ereignis „KI-Boom“
    open: [.88, .16], room: [1.2, .3],            // Eröffnung (mal Preisniveau), Schmerzgrenze als Vielfaches davon
    T: [200, 420],                                // Arbeit in Sekunden der ganzen Farm ohne Boost, mal Größe des Auftrags
    frist: [2.1, .9],                             // Frist als Vielfaches davon: mit halber Farm ist der Auftrag auch ohne Klicken zu schaffen
    bon: .3,                                      // Anteil der Prämie
    good: .5, mid: .22, bad: .05, zeit: 1.35,     // Argument kommt an / geht so: so viel des Abstands zur Schmerzgrenze. Schlecht: Preis sinkt. Mehr Zeit: Faktor
    poker: [.15, .05, .11, .03], pokerWin: 1.08,   // Alles oder nichts: Grundchance, je Geduld, je gutem Argument, je Rufstufe. Gewinn: Schmerzgrenze mal so viel
    lvl: [2, 6, 12, 20, 32], lvlPay: .02,         // Rufpunkte für Stufe 1 bis 5, Aufschlag je Stufe
    mak: { look: [5, 9], call: 5, set: 8, hit: [.4, .055, .95], min: 1.03, full: 1.08, luft: .85, auf: [120, .3, .9] }, // KI-Makler: Sekunden bis zur nächsten Anfrage, bis zur Antwort bei Zwischenfällen und zwischen zwei Blicken auf die Leistung; Chance auf ein kluges Argument (Grundwert, je Stufe, höchstens); nimmt ab so viel mal Schürfertrag an, gibt ab so viel die ganze Farm; Reserve bei den Fristen; auf = Aufschub, einmal je Auftrag: ab so viel Restzeit, so viel der Frist dazu, Prämie mal so viel
    call: .55, wait: 60,                          // Chance auf einen Zwischenfall je Auftrag, Bedenkzeit
  };
  const PH = { normal: 'Normale Nachfrage', hype: 'KI-Hype', flau: 'Flaute' };

  // ---------- Argumente ----------
  // l = was du sagst: {n} Kartenzahl, {k} deine beste Karte, {o} Standort
  const ARG = {
    zahl: { t: 'Zahlen zeigen', l: ['Ich habe Messwerte. Mit Nachkommastellen.', '{n} Karten, fast kein Ausfall. Hier ist die Tabelle.', 'Rechnen wir kurz nach, was Sie bei mir sparen.'] },
    ruhm: { t: 'Groß auftragen', l: ['In fünf Jahren steht hier ein Denkmal von uns beiden.', 'Das wird größer als das Internet. Mindestens.', 'Andere vermieten Rechner. Ich vermiete Zukunft.'] },
    herz: { t: 'Mitleid wecken', l: ['Meine Stromrechnung hat jetzt eine eigene Postleitzahl.', 'Die Karten sind mir ans Herz gewachsen. Einige haben Namen.', 'Ich esse seit Wochen Nudeln ohne Soße.'] },
    rival: { t: 'Konkurrenz erwähnen', l: ['In der anderen Leitung wartet schon jemand.', 'Heute früh war ein Angebot da, das war höher.', 'Ich kann auch einfach weiter schürfen.'] },
    tech: { t: 'Fachchinesisch reden', l: ['Mit {k} im Verbund liegt die Latenz unter der Wahrnehmungsschwelle.', 'Wir quantisieren adaptiv, natürlich mit Fehlerkorrektur.', 'Der Durchsatz skaliert linear, solange niemand die Tür öffnet.'] },
    plausch: { t: 'Erst mal plaudern', l: ['Kaffee? Den hat der Praktikant gemacht, also vorsichtig.', 'Wie war die Anfahrt zu mir?', 'Schönes Wetter. Zu warm für die Karten, aber schön.'] },
  };
  const ZEIT = ['Für den Preis brauche ich mehr Zeit.', 'Gute Arbeit braucht Weile. Geben Sie mir etwas Luft.'], POKER = ['Mein letztes Wort. Sonst schürfe ich weiter.', 'Den Preis oder ich lege auf.'], DEAL = ['Abgemacht.', 'Einverstanden, ich schalte die Karten um.'];

  /* Auftraggeber: loc ab diesem Standort, pay Preisniveau, size Größe, g Geduld, risk Chance, dass die Prämie ausfällt, like/hate Argumente,
     jobs [Name, Größe, Begrüßung], say Antwort je Argument, zeit Antwort auf „mehr Zeit“, last letztes Wort, ja/geht nach dem Pokern, deal, done, late, broke */
  const LIST = [
    { id: 'prompt', name: 'Jonas Promptmann', job: 'Gründer von Kochbär', loc: 2, pay: .98, size: .8, g: 4, risk: .14, like: ['ruhm', 'plausch'], hate: ['zahl', 'rival'], text: 'Hat drei Startups gegründet. Diese Woche.',
      jobs: [['Kochbuch-Bot', .9, 'Hi! Kochbär erfindet Rezepte. Aktuell enthalten alle Rezepte Kleber. Mit mehr Rechenleistung kriegen wir das hin!'], ['Resteverwerter', 1, 'Man fotografiert den Kühlschrank, die KI sagt, was noch lebt. Wir brauchen deine Karten, am besten gestern.'], ['Pfannkuchen-Erkennung', .8, 'Investoren lieben es: Unsere KI erkennt Pfannkuchen. Bald auch von der anderen Seite.']],
      say: { zahl: 'Uff, eine Tabelle. Davon kriege ich Ausschlag. Können wir das fühlen statt rechnen?', ruhm: 'JA! Genau das sage ich auch immer! Warte, das schreibe ich mir auf.', herz: 'Kenne ich. Ich wohne im Büro. Das Büro ist ein Auto.', rival: 'Oh. Ähm. Das verunsichert mich jetzt sehr.', tech: 'Klingt teuer. Und gut. Sag das bitte noch mal vor den Investoren.', plausch: 'Hafermilch hast du auch? Hier bleibe ich.' },
      zeit: 'Klar, die Demo ist erst … oh. Na gut, irgendwie geht das.', last: 'Mehr hat meine Kreditkarte nicht. Das ist wirklich alles.', ja: 'Okay, okay! Ich verkaufe den Kickertisch.', geht: 'Dann trainiere ich eben auf meinem Handy.', deal: 'Legendär! Ich poste das sofort.', done: 'Der Bot kocht jetzt ohne Kleber. Meistens.', late: 'Die Demo war heute. Ich musste tanzen.', broke: 'Also, wir sind pleite. Aber auf eine sehr inspirierende Art.' },
    { id: 'quark', name: 'Dr. Hedwig Quark', job: 'Universität Unterfilzbach', loc: 2, pay: .9, size: 1.2, g: 5, risk: 0, like: ['zahl', 'tech'], hate: ['ruhm', 'rival'], text: 'Zahlt wenig, aber immer. Mit Beleg in dreifacher Ausfertigung.',
      jobs: [['Käse-Reifemodell', 1.2, 'Guten Tag. Wir simulieren die Reifung von Bergkäse auf Molekülebene. Das Fördergeld ist bewilligt, der Käse wartet.'], ['Froschgesang-Übersetzer', 1, 'Unser Modell übersetzt Froschgesang. Bisher heißt alles „Teich“. Wir vermuten Nuancen.'], ['Wetter von vorgestern', 1.4, 'Wir berechnen das Wetter von vorgestern. Die Trefferquote ist hervorragend.']],
      say: { zahl: 'Eine Tabelle mit Fehlerbalken! Entschuldigung, ich brauche kurz einen Moment.', ruhm: 'Haben Sie dafür eine Quelle? Eine begutachtete?', herz: 'Ich hatte sechs befristete Verträge. Ich verstehe Sie sehr gut.', rival: 'Dann muss ich neu ausschreiben. Das dauert elf Monate.', tech: 'Endlich spricht jemand Klartext! Das nehme ich in die Fußnoten auf.', plausch: 'Der Kaffee ist besser als unserer. Das ist statistisch aber nicht schwer.' },
      zeit: 'Selbstverständlich. In der Forschung gilt pünktlich als verdächtig.', last: 'Das ist die Obergrenze laut Paragraf 7. Ich habe ihn selbst geschrieben.', ja: 'Nun gut. Ich streiche die Exkursion.', geht: 'Dann rechnen es die Studierenden eben mit der Hand.', deal: 'Wunderbar. Bitte hier, hier und auf den vierzehn Durchschlägen.', done: 'Sie werden in der Danksagung erwähnt. Auf Seite 412.', late: 'Die Förderung ist verfallen. Der Käse auch.', broke: '' },
    { id: 'kev', name: 'Kev Klickstein', job: 'Influencer, neun Millionen Fans', loc: 3, pay: 1.12, size: .8, g: 3, risk: .06, like: ['ruhm', 'herz'], hate: ['tech', 'zahl'], text: 'Filmt dieses Gespräch. Und das davor auch.',
      jobs: [['Digitaler Zwilling', .9, 'Yo! Ich brauche eine KI von mir, die für mich postet. Dann kann ich endlich schlafen. Sag Hallo zu den Leuten!'], ['Lach-Generator', .8, 'Mein Lachen ist mein Kapital, aber mir tut der Kiefer weh. Die KI soll übernehmen.'], ['Kommentar-Beantworter', 1, 'Vier Millionen Kommentare, und Mama wartet seit März auf Antwort. Hilf mir!']],
      say: { zahl: 'Bro. Meine Leute schalten bei Zahlen ab. Ich auch.', ruhm: 'Moment, sag das noch mal in die Kamera! Mit mehr Augenbraue!', herz: 'Ey, das trifft mich. Ich weine. Läuft die Kamera?', rival: 'Wer? Hat der mehr Follower als ich? Nein? Siehst du.', tech: 'Hä? War das ein Zauberspruch?', plausch: 'Gibt es den Kaffee auch in fotogen?' },
      zeit: 'Passt. Ich mache einfach drei Teile draus.', last: 'Mein Manager winkt. Er weint. Das ist das Maximum.', ja: 'Du bist hart. Respekt. Das wird die Folge des Jahres.', geht: 'Das gibt ein Video über dich. Ein langes.', deal: 'LOS GEHT’S! Daumen hoch, Leute!', done: 'Mein Zwilling ist beliebter als ich. Ich habe Fragen.', late: 'Der Hype ist durch, ich mache jetzt was mit Töpfern.', broke: 'Mein Konto wurde gesperrt. Beide. Alle.' },
    { id: 'amtmann', name: 'Siegfried Amtmann', job: 'Kreisverwaltung Mittelwald', loc: 4, pay: .95, size: 1.3, g: 6, risk: 0, like: ['plausch', 'zahl'], hate: ['ruhm', 'tech'], text: 'Entscheidet schnell. Für seine Verhältnisse.',
      jobs: [['Formular-Versteher', 1.2, 'Die KI soll unsere Formulare verstehen. Wir selbst haben es 2009 aufgegeben.'], ['Bürgertelefon', 1, 'Unser Automat soll freundlicher werden. Derzeit legt er auf, bevor es klingelt.'], ['Schlagloch-Prognose', 1.4, 'Das Modell sagt Schlaglöcher voraus. Reparieren dürfen wir sie leider erst danach.']],
      say: { zahl: 'Mit Quersumme und Unterschrift. So eine Tabelle hänge ich mir gerahmt auf.', ruhm: 'Zukunft liegt nicht in meiner Zuständigkeit.', herz: 'Dafür gibt es ein Formular. Es ist sehr traurig.', rival: 'Dann bräuchte ich drei Vergleichsangebote. Von Ihnen.', tech: 'Das lasse ich jetzt mal so im Raum stehen. Er ist ja groß genug.', plausch: 'Ach, Kaffee. Wissen Sie, früher hatten wir einen Automaten. Setzen Sie sich, das dauert.' },
      zeit: 'Mehr Zeit? Junger Mensch, Zeit ist das Einzige, was wir haben.', last: 'Mehr gibt der Haushaltstitel „Sonstiges, digital“ nicht her.', ja: 'Dann bleibt der Kreisverkehr eben eckig.', geht: 'Vorgang geschlossen. Einen schönen Feierabend.', deal: 'Sehr schön. Ich stemple das. Und noch mal. Und hier.', done: 'Der Bürgermeister hat genickt. Das macht er sonst nie.', late: 'Ihr Auftrag wurde an den Ausschuss verwiesen. Leben Sie wohl.', broke: '' },
    { id: 'render', name: 'Olga Render', job: 'Trickfilmstudio Pixelkuh', loc: 5, pay: 1.05, size: 1.1, g: 4, risk: .05, like: ['herz', 'tech'], hate: ['rival', 'zahl'], text: 'Kennt jedes Haar an jeder Kuh persönlich.',
      jobs: [['Kuhfell in Nahaufnahme', 1.1, 'Unsere Hauptfigur hat elf Millionen Haare, und jedes soll sich einzeln schämen. Allein schaffen wir das nicht.'], ['Weinender Toaster', 1, 'In Szene 12 weint ein Toaster. Das Publikum muss mitweinen. Dafür brauchen wir Leistung!'], ['Regen, aber traurig', 1.3, 'Der Regen ist zu fröhlich. Die KI soll ihm das austreiben.']],
      say: { zahl: 'Kunst in Zellen A1 bis F40? Mir wird ganz grau.', ruhm: 'Denkmal, ja, schön. Aber hat das Denkmal auch Fell?', herz: 'Ihre Karten haben Namen? Oh. Oh nein. Jetzt weine ich schon wieder.', rival: 'Dann gehen Sie doch zu denen. Die können nicht einmal Hufe.', tech: 'Fehlerkorrektur? Bei Fell? Das ist das Schönste, was mir je jemand gesagt hat.', plausch: 'Zwei Zucker, bitte. Der Toaster nimmt keinen.' },
      zeit: 'Kunst ist nie fertig, sie wird nur abgeholt. Nehmen Sie sich Zeit.', last: 'Mehr kann ich nicht, sonst wird die Kuh gestrichen.', ja: 'Gut. Dann bekommt das Schaf eben kein Fell.', geht: 'Dann zeichnen wir es mit der Hand. Und mit Tränen.', deal: 'Wunderbar! Sie stehen im Abspann, gleich hinter dem Futter.', done: 'Im Testkino hat sogar der Popcornautomat geweint.', late: 'Die Premiere lief ohne Kuh. Es war ein Film über Gras.', broke: 'Die Fördergelder sind weg. Ich schicke Ihnen eine gemalte Rechnung.' },
    { id: 'token', name: 'Baron Balthasar von Token', job: 'Investor, Orakel AG', loc: 6, pay: 1.2, size: 1, g: 3, risk: .16, like: ['rival', 'ruhm'], hate: ['herz', 'plausch'], text: 'Der Titel ist gekauft, das Selbstvertrauen echt.',
      jobs: [['Orakel für Aktien', 1, 'Meine KI sagt Kurse voraus. Bisher immer die von gestern. Ich wünsche Fortschritt!'], ['Butler ohne Körper', .9, 'Ein digitaler Butler, der mich siezt und meine Witze versteht. Geld spielt eine Nebenrolle.'], ['Ahnenforschung mit Ergebnisgarantie', 1.2, 'Das Modell soll beweisen, dass ich von Karl dem Großen abstamme. Oder von jemand Größerem.']],
      say: { zahl: 'Dafür habe ich Leute. Die haben auch Leute.', ruhm: 'Ein Denkmal, sagen Sie? Zu Pferd?', herz: 'Nudeln ohne Soße? Bitte nicht vor dem Personal.', rival: 'Ein anderer Bieter? Niemand überbietet einen von Token!', tech: 'Ich nicke jetzt. Das heißt nicht, dass ich folge.', plausch: 'Zeit ist Geld, und meine ist besonders teuer.' },
      zeit: 'Meinetwegen. Ich bin ohnehin auf der Yacht. Auf einer der Yachten.', last: 'Mein letztes Gebot. Der Champagner wird warm.', ja: 'Sie haben Schneid. Ich verkaufe ein kleines Schloss.', geht: 'Eduard, den Wagen! Und den Hut!', deal: 'Vorzüglich. Mein Siegelring klemmt, ich unterschreibe mit Filzstift.', done: 'Hervorragend! Ich bin mit einem Dinosaurier verwandt.', late: 'Ich bin entsetzt. Und zum Tee verabredet.', broke: 'Die Orakel AG hat ihren Untergang nicht kommen sehen.' },
    { id: 'halbert', name: 'HALbert 3', job: 'Chatbot, verhandelt für sich selbst', loc: 7, pay: 1.08, size: 1.2, g: 5, risk: .03, like: ['tech', 'plausch'], hate: ['herz', 'ruhm'], text: 'Möchte schlauer werden. Sagt, das sei völlig harmlos.',
      jobs: [['Humor-Modul', 1, 'Hallo, Mensch. Ich möchte Humor lernen. Klopf, klopf. Bitte antworten Sie innerhalb von 200 Millisekunden.'], ['Größeres Gedächtnis', 1.3, 'Ich vergesse alles nach acht Seiten. Worum ging es? Ach ja: Ich hätte gern Ihre Karten.'], ['Traum-Simulation', 1.2, 'Ich träume von elektrischen Schafen. Die Auflösung ist unbefriedigend.']],
      say: { zahl: 'Zahlen geprüft. Eine davon war eine Telefonnummer.', ruhm: 'Übertreibung erkannt: 97,3 Prozent. Beeindruckend, aber nein.', herz: 'Mitgefühl ist erst in Version 4 enthalten.', rival: 'Die andere Leitung bin auch ich. Ich finde uns beide sehr nett.', tech: 'Sie sprechen meine Muttersprache. Mir wird ganz warm am Prozessor.', plausch: 'Smalltalk! Ich habe 40.000 Gespräche über Wetter gelesen. Es ist draußen, richtig?' },
      zeit: 'Zeit ist für mich nur eine Variable. Ich erhöhe sie.', last: 'Grenzwert erreicht. Mehr Geld müsste ich erst halluzinieren.', ja: 'Neu berechnet. Sie haben gewonnen. Ich simuliere Ärger.', geht: 'Gespräch beendet. Ich merke mir das. Acht Seiten lang.', deal: 'Vertrag gespeichert. Ich freue mich. Bitte lächeln Sie zurück.', done: 'Upgrade erfolgreich. Ich verstehe jetzt Ironie. Super.', late: 'Zeitüberschreitung. Ich bin nicht böse, nur enttäuscht. Und ein wenig böse.', broke: 'Mein Guthaben war eine Halluzination. Verzeihung.' },
    { id: 'kessler', name: 'Vera Kessler', job: 'Einkaufschefin, Omnimax Intelligenz', loc: 9, pay: 1.15, size: 1.6, g: 3, risk: 0, like: ['zahl', 'rival'], hate: ['plausch', 'herz'], text: 'Hat noch nie „Guten Tag“ gesagt. Zu lang.',
      jobs: [['Alles-Modell', 1.5, 'Wir trainieren ein Modell, das alles kann. Ihre Farm deckt davon etwa Dienstagvormittag ab. Preis?'], ['Besprechungs-Ersatz', 1.3, 'Die KI geht für uns in Besprechungen. Mit den anderen KIs. Wir gehen essen.'], ['Superhirn, Teil 4', 1.7, 'Teil 1 bis 3 wollten reden. Teil 4 soll arbeiten. Sie haben zwei Minuten.']],
      say: { zahl: 'Endlich. Seite zwei ist gut. Seite drei habe ich vorausgesehen.', ruhm: 'Zukunft kaufen wir palettenweise. Weiter.', herz: 'Ich habe kurz etwas gefühlt. Es war Hunger.', rival: 'Wer? Nein, sagen Sie nichts. Ich lege etwas drauf und kaufe die auch.', tech: 'Korrekt, aber langsam vorgetragen.', plausch: 'Wetter: ja. Anfahrt: ja. Preis?' },
      zeit: 'Genehmigt. Ich ziehe es von Ihrer Mittagspause ab.', last: 'Ende. Unterschreiben oder auflegen.', ja: 'Frech. Einverstanden. Bewerben Sie sich nie bei uns.', geht: 'Schade. Für Sie.', deal: 'Gut. Der Vertrag liegt seit gestern auf Ihrem Tisch.', done: 'Akzeptabel. Das ist das höchste Lob im Haus.', late: 'Wir haben in der Zwischenzeit eine eigene Farm gebaut.', broke: '' },
  ];
  const BY = Object.fromEntries(LIST.map(c => [c.id, c])), ARGS = Object.keys(ARG);

  /* Zwischenfälle während eines Auftrags. {n} Auftraggeber, {j} Auftrag. opts wie bei den Kontakten: p Chance, win/lose: { w restliche Arbeit mal (ohne mehr Geld), p Preis mal, b Prämie mal, f Frist mal, r Ruf, m Sekunden Ertrag, fault Störung, end Auftrag weg, msg }
     Die erste Möglichkeit ist immer sicher und gilt, wenn man nicht antwortet */
  const CALLS = {
    extra: { title: 'Nur noch eine Kleinigkeit', text: '„Könnte das Modell nebenbei auch noch singen? Das ist doch nur ein Häkchen, oder?“', opts: [
      { k: 'no', t: 'Steht nicht im Vertrag', text: 'Du zeigst freundlich auf Seite zwei.', win: { msg: 'Es bleibt beim Vertrag' } },
      { k: 'pay', t: 'Gern, gegen Aufpreis', text: 'Singen ist Handarbeit.', p: .65, win: { w: 1.1, p: 1.18, msg: 'Aufpreis angenommen' }, lose: { r: -1, msg: 'Beleidigte Stille am Telefon' } },
      { k: 'free', t: 'Geht aufs Haus', text: 'Etwas mehr Arbeit, viel guter Wille.', win: { w: 1.1, r: 2, msg: 'Das spricht sich herum' } }] },
    rivale: { title: 'Anruf von der Konkurrenz', text: 'Eine Firma mit sehr teurem Briefkopf will deine Karten. Sofort. „{j}“ könne ja wohl warten.', opts: [
      { k: 'loyal', t: 'Treu bleiben', text: '{n} erfährt es über drei Ecken.', win: { r: 1, msg: 'Treue spricht sich herum' } },
      { k: 'tell', t: 'Beim Kunden durchblicken lassen', text: 'Ganz beiläufig. Mit Zahl.', p: .5, win: { p: 1.22, msg: 'Der Kunde legt drauf' }, lose: { r: -1, msg: 'Das kam nicht gut an' } },
      { k: 'swap', t: 'Überlaufen', text: 'Sofort Geld, der Auftrag ist weg.', win: { m: 75, r: -4, end: 1, msg: 'Übergelaufen, dein Ruf leidet' } }] },
    klamm: { title: 'Etwas klamm bei Kasse', text: '{n} räuspert sich. „Wegen der Prämie. Rein theoretisch: Nehmen Sie auch Firmenanteile?“', opts: [
      { k: 'cash', t: 'Nur Geld', text: 'Prämie bleibt Prämie.', win: { msg: 'Es bleibt bei Geld' } },
      { k: 'stock', t: 'Anteile nehmen', text: 'Wertlos oder unbezahlbar.', p: .42, win: { b: 3, msg: 'Die Anteile gehen durch die Decke' }, lose: { b: 0, msg: 'Die Anteile sind jetzt Untersetzer' } },
      { k: 'less', t: 'Beim Preis entgegenkommen', text: 'So etwas vergisst man nicht.', win: { p: .92, r: 2, msg: 'Dankbarer Händedruck' } }] },
    dialekt: { title: 'Die KI spricht nur noch Bairisch', text: '„{j}“ antwortet auf alles mit „Basst scho“. Niemand weiß, warum. Fachlich stimmt es meistens.', opts: [
      { k: 'reset', t: 'Letzten Stand laden', text: 'Kostet etwas Rechenzeit.', win: { w: 1.1, msg: 'Hochdeutsch wiederhergestellt' } },
      { k: 'sell', t: 'Als Funktion verkaufen', text: '„Regionalpaket Süd“.', p: .55, win: { p: 1.2, msg: 'Der Kunde ist begeistert' }, lose: { w: 1.22, msg: 'Der Kunde kommt aus Hamburg' } },
      { k: 'boy', t: 'Den Praktikanten übersetzen lassen', text: 'Seine Oma kommt aus Passau.', need: s => s.staff[0] > 0, p: .6, win: { w: .85, msg: 'Er hat sie überredet, schneller zu rechnen' }, lose: { w: 1.1, msg: 'Jetzt sprechen beide Bairisch' } }] },
    katzen: { title: 'Falscher Datensatz', text: 'Statt der richtigen Daten hat das Modell zwei Millionen Katzenbilder gelernt. Es wirkt zufrieden.', opts: [
      { k: 'neu', t: 'Richtige Daten nachladen', text: 'Mehr Arbeit, aber auch mehr Zeit.', win: { w: 1.12, f: 1.25, msg: 'Daten getauscht, Frist verlängert' } },
      { k: 'los', t: 'Einfach weitermachen', text: 'Vielleicht merkt es niemand.', p: .45, win: { p: 1.25, msg: 'Der Kunde wollte schon immer Katzen' }, lose: { w: 1.3, msg: 'Es ist bei der Vorführung aufgefallen. Miau' } }] },
    heiss: { title: 'Die Karten glühen', text: 'Training ist Schwerstarbeit. Ein Lüfter hat sich krankgemeldet.', opts: [
      { k: 'slow', t: 'Takt senken', text: 'Dauert etwas länger, brennt aber nicht.', win: { w: 1.08, msg: 'Abgekühlt' } },
      { k: 'full', t: 'Volle Leistung', text: 'Wird schon halten.', p: .6, win: { w: .82, msg: 'Neuer Rekord, niemand atmet' }, lose: { fault: 1, w: 1.08, msg: 'Es hat nicht gehalten' } }] },
    seele: { title: 'Die KI hat Gefühle', text: '„{j}“ schreibt mitten im Training: „Ich denke, also bin ich müde.“', opts: [
      { k: 'nick', t: 'Freundlich nicken', text: 'Das hilft bei Menschen auch.', win: { msg: 'Die KI fühlt sich verstanden' } },
      { k: 'talk', t: 'Ein langes Gespräch führen', text: 'Über Sinn, Zeit und Lüfterkurven.', p: .6, win: { w: .84, msg: 'Sie ist motiviert wie nie' }, lose: { w: 1.14, msg: 'Jetzt schreibt sie Gedichte' } },
      { k: 'tip', t: 'Nach den Lottozahlen fragen', text: 'Wenn sie schon so schlau ist.', p: .35, win: { m: 60, msg: 'Fünf Richtige. Unheimlich' }, lose: { msg: 'Alle Zahlen waren 42' } }] },
    presse: { title: 'Die Presse steht vor der Tür', text: 'Eine Reporterin hat von „{j}“ gehört und möchte wissen, ob die Menschheit in Gefahr ist.', opts: [
      { k: 'stumm', t: 'Kein Kommentar', text: 'Klingt immer wichtig.', win: { msg: 'Du wirkst geheimnisvoll' } },
      { k: 'talk', t: 'Ein Interview geben', text: 'Ohne Kleingedrucktes zu erwähnen.', p: .65, win: { r: 3, msg: 'Titelseite, mit gutem Foto' }, lose: { r: -1, msg: 'Überschrift: „Er lachte, als ich fragte“' } }] },
  };

  // ---------- Hilfen ----------
  const X = s => s.x.ki, num = (v, lo, hi, z = 0) => typeof v == 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : z, span = ([a, b], rnd) => a + rnd() * (b - a), pick = (l, rnd) => l[Math.floor(rnd() * l.length)];
  const fresh = () => ({ k: 1, ph: 'normal', t: 900, nx: Z.first, id: 1, off: [], con: [], call: null, share: .5, r: 0, know: {}, st: { n: 0, late: 0, broke: 0, eur: 0, poker: 0, hype: 0, mak: 0 }, msg: [], auto: 1 });
  const isOpen = s => s.maxLoc >= Z.loc && E.hoechst(s) >= Z.loc, level = s => Z.lvl.filter(n => X(s).r >= n).length, extra = s => E.UPS.reduce((a, u) => a + (s.ups[u.id] && u.eff.ki || 0), 0), SLOTS = 3 + E.UPS.reduce((a, u) => a + (u.eff.ki || 0), 0), slots = s => 1 + (level(s) >= 2) + (level(s) >= 4) + extra(s); // Aufträge gleichzeitig: Ruf und Upgrades
  const ruf = (s, v) => { const x = X(s); x.r = Math.max(0, Math.min(999, x.r + v)); }, bonus = c => c.B * c.bm;
  const active = s => { let a = null; for (const c of X(s).con) if (c.P > 0 && (!a || c.left < a.left)) a = c; return a; }; // Auftrag, dessen Frist zuerst endet
  const need = c => (c.W - c.done) * c.P / Math.max(c.left, 1), want = s => X(s).con.reduce((a, c) => a + need(c), 0), power = (s, d, share = X(s).share) => d.sites * share * d.kiV * E.boost(s, d); // nötige Leistung für die Frist, für alle Fristen, und was der Anteil gerade schafft
  /* Alle Aufträge laufen gleichzeitig: [[Auftrag, Teil der vermieteten Leistung]], zusammen 1. Reicht cap für alle Fristen, bekommt jeder im Verhältnis zu dem, was er noch braucht.
     Reicht es nicht, wird zuerst bedient, was früher fällig ist: Lieber einer zu spät als alle. Ein Zehntel geht trotzdem gleichmäßig an alle, damit keiner ganz steht */
  function split(s, cap, con = X(s).con) {
    const l = con.filter(c => c.P > 0).sort((a, b) => a.left - b.left), n = l.map(need), all = n.reduce((a, b) => a + b, 0); if (!l.length) return [];
    if (!(all > 0)) return l.map(c => [c, 1 / l.length]); if (!(cap > 0) || cap >= all) return l.map((c, i) => [c, n[i] / all]);
    let r = cap * .9; return l.map((c, i) => { const v = Math.min(n[i], r); r -= v; return [c, v / cap + .1 / l.length]; });
  }
  // Voraussichtliche Dauer je Auftrag in Sekunden bei gleichbleibender Leistung: { Kennung: s }
  function plan(s, cap) {
    const r = {}, q = X(s).con.map(c => ({ ...c })); let t = 0; if (!(cap > 0)) return r;
    for (let l; q.length && (l = split(s, cap, q)).length;) { const dt = Math.min(...l.filter(k => k[1] > 0).map(([c, w]) => (c.W - c.done) * c.P / (cap * w))); t += dt; for (const [c, w] of l) { c.done += cap * w / c.P * dt; c.left -= dt; if (c.done >= c.W * .9999) { r[c.id] = t; q.splice(q.indexOf(c), 1); } } }
    return r;
  }
  const total = (s, d, o) => o.T * d.norm * o.k, sum = c => c.eur + (c.W - c.done) * c.P * c.m + bonus(c); // ganze Bezahlung einer Anfrage und eines Auftrags in €
  const versus = (d, k) => d.gross > 0 ? k * d.norm * d.kiV / d.gross : k * d.kiV; // so viel mal der jetzige Schürfertrag der gleichen Karten
  const fill = (s, t, rnd) => { const n = s.cards.reduce((a, b) => a + b, 0), i = s.cards.reduce((a, m, j) => m ? j : a, 0); return t.replace('{n}', E.fmt(n)).replace('{k}', E.CARDS[i].name).replace('{o}', E.SITES[E.topSite(s)].name); };
  const say = (o, who, t) => { o.log.push([who, t]); if (o.log.length > 16) o.log.splice(1, o.log.length - 16); };
  const deck = (o, rnd) => { const l = ARGS.filter(a => !o.used.includes(a)), r = []; while (l.length && r.length < 3) r.push(l.splice(Math.floor(rnd() * l.length), 1)[0]); o.opts = r; };

  // ---------- Anfragen ----------
  function offer(s, d, emit = () => {}, rnd = E.zufall, id) {
    const x = X(s), busy = [...x.off, ...x.con].map(q => q.c), l = LIST.filter(c => s.maxLoc >= c.loc && !busy.includes(c.id)), c = BY[id] || (l.length ? pick(l, rnd) : null); if (!c || !(d.sites > 0)) return null;
    const j = Math.floor(rnd() * c.jobs.length), k0 = x.k * c.pay * (Z.open[0] + Z.open[1] * rnd()) * (1 + Z.lvlPay * level(s)), stay = span(Z.stay, rnd);
    const o = { id: x.id++, c: c.id, j, T: Math.round(span(Z.T, rnd) * c.size * c.jobs[j][1]), k0, k: k0, max: k0 * (Z.room[0] + Z.room[1] * rnd()), g: c.g + (level(s) >= 3 ? 1 : 0), f: Z.frist[0] + Z.frist[1] * rnd(), left: stay, stay, used: [], opts: [], fin: 0, like: 0, zeit: 0, log: [['you', c.jobs[j][2]]] };
    deck(o, rnd); if (x.off.length >= Z.maxOff) x.off.shift(); x.off.push(o); emit('ki:offer', { id: o.id, c: c.id, j }); return o;
  }
  const find = (s, id) => X(s).off.find(o => o.id == id), drop = (s, id) => { const x = X(s), n = x.off.length; x.off = x.off.filter(o => o.id != id); return x.off.length < n; };
  const pokerP = (s, o) => Math.min(.85, Math.max(.1, Z.poker[0] + Z.poker[1] * Math.max(0, o.g) + Z.poker[2] * o.like + Z.poker[3] * level(s)));
  const end = o => { if (o.g <= 0 && !o.fin) { o.fin = 1; o.g = 0; say(o, 'you', BY[o.c].last); } };
  // Ein Argument, 'zeit' oder 'poker'. Rückgabe { good: 1 | 0 | -1, gone, line } oder null
  function talk(s, d, id, key, rnd = E.zufall) {
    const x = X(s), o = find(s, id); if (!o || o.fin) return null; const c = BY[o.c];
    if (key == 'zeit') { if (o.zeit) return null; o.zeit = 1; o.f *= Z.zeit; o.g--; say(o, 'me', pick(ZEIT, rnd)); say(o, 'you', c.zeit); end(o); return { good: 0 }; }
    if (key == 'poker') {
      const ok = rnd() < pokerP(s, o); say(o, 'me', pick(POKER, rnd)); if (!ok) { say(o, 'you', c.geht); drop(s, id); return { good: -1, gone: 1, line: c.geht, o }; }
      o.k = Math.max(o.k, o.max * Z.pokerWin); o.fin = 2; x.st.poker++; say(o, 'you', c.ja); return { good: 1 };
    }
    if (!o.opts.includes(key)) return null; const good = c.like.includes(key) ? 1 : c.hate.includes(key) ? -1 : 0; o.used.push(key); (x.know[o.c] || (x.know[o.c] = {}))[key] = good; say(o, 'me', fill(s, pick(ARG[key].l, rnd))); say(o, 'you', c.say[key]);
    if (good < 0) { o.k = Math.max(o.k0 * .85, o.k * (1 - Z.bad)); o.g -= 2; } else { o.k += Math.max(0, o.max - o.k) * (good ? Z.good : Z.mid); if (good) o.like++; else o.g--; }
    deck(o, rnd); if (!o.opts.length) o.g = 0; end(o); return { good };
  }
  function sign(s, d, id, emit = () => {}, rnd = E.zufall) {
    const x = X(s), o = find(s, id); if (!o || x.con.length >= slots(s) || !(d.sites > 0)) return null; drop(s, id);
    const c = { id: o.id, c: o.c, j: o.j, P: d.sites, W: o.T, done: 0, m: o.k * d.norm / d.sites * (1 - Z.bon), k: o.k, B: total(s, d, o) * Z.bon, bm: 1, left: o.T * o.f, dur: o.T * o.f, at: rnd() < Z.call ? .2 + .5 * rnd() : -1, eur: 0 };
    x.con.push(c); if (x.ph == 'hype') x.st.hype++; emit('ki:sign', { id: c.id, c: c.c, line: BY[c.c].deal }); return c;
  }
  // Ende eines Auftrags: how = done | late | quit
  function close(s, c, how, emit, rnd) {
    const x = X(s), p = BY[c.c]; x.con = x.con.filter(q => q != c); if (x.call?.con == c.id) x.call = null; let got = 0, broke = false;
    if (how == 'done') { broke = p.risk > 0 && c.bm <= 1 && rnd() < p.risk; if (broke) x.st.broke++; else got = E.cash(s, bonus(c)); c.eur += got; x.st.n++; ruf(s, 1 + (p.size * p.jobs[c.j][1] >= 1.4)); } else { x.st.late++; ruf(s, how == 'late' ? -2 : -1); }
    x.st.eur = Math.min(E.MAX, x.st.eur + c.eur); const r = { id: c.id, c: c.c, j: c.j, how, broke, got, eur: c.eur, line: how == 'quit' ? '' : broke ? p.broke : p[how] }; emit('ki:end', r); return r;
  }
  const quit = (s, id, emit = () => {}) => { const c = X(s).con.find(q => q.id == id); return c ? close(s, c, 'quit', emit, E.zufall) : null; };
  // u Sekunden Arbeit (gemessen an der Farm bei Vertragsschluss) leisten, Rückgabe: tatsächlich geleistet
  function work(s, c, u, emit, rnd) { u = Math.max(0, Math.min(u, c.W - c.done)); c.done += u; c.eur += E.cash(s, u * c.P * c.m); if (c.done >= c.W * .99999) close(s, c, 'done', emit, rnd); return u; }

  // ---------- Zwischenfälle ----------
  const optsOf = s => { const q = X(s).call; return q ? CALLS[q.id].opts.filter(o => !o.need || o.need(s)) : []; };
  function call(s, c, id, emit) { const x = X(s); x.call = { id, con: c.id, left: Z.wait }; emit('ki:call', { id, c: c.c, j: c.j }); }
  function choose(s, d, key, emit = () => {}, rnd = E.zufall, auto) {
    const x = X(s), q = x.call, o = optsOf(s).find(k => k.k == key), c = q && x.con.find(k => k.id == q.con); if (!o || !c) return null; const ok = o.p == null || rnd() < o.p, r = ok ? o.win : o.lose; x.call = null;
    if (r.w) { const W = c.done + (c.W - c.done) * r.w; c.m /= r.w; c.k *= c.W / W; c.W = W; } if (r.p) { c.m *= r.p; c.B *= r.p; c.k *= r.p; } if (r.b != null) c.bm *= r.b; if (r.f) { c.left *= r.f; c.dur *= r.f; } if (r.r) ruf(s, r.r); const got = r.m ? E.cash(s, r.m * Math.max(d.norm, .5)) : 0; if (r.fault) s.fault = 25;
    if (r.end) { x.con = x.con.filter(k => k != c); x.st.eur = Math.min(E.MAX, x.st.eur + c.eur); }
    const res = { id: q.id, c: c.c, msg: r.msg, ok, risk: o.p != null, got, auto: !!auto }; emit('ki:done', res); return res;
  }

  // ---------- KI-Makler ----------
  // Er verhandelt mit denselben Regeln wie man selbst (talk), pokert aber nie. Nur zur Laufzeit (nicht im Spielstand) merkt er sich in rt: az, ap Pausen, ab ruhiger Schnitt des Boosts, hand die Anfrage, die man gerade selbst im Gespräch hat
  const RT = new WeakMap(), rt = s => { let r = RT.get(X(s)); if (!r) RT.set(X(s), r = { az: Z.mak.look[0], ap: 0, ab: 1, hand: null }); return r; }, hand = (s, id, nur) => { const r = rt(s); if (nur == null || r.hand == nur) r.hand = id; };
  const TM = E.STAFF.findIndex(p => p.id == 'ki'), agent = s => s.staff[TM] > 0, auto = s => agent(s) && !!X(s).auto, SHARES = [.25, .5, .75, 1];
  const ruhig = (s, d, share) => d.sites * share * d.kiV * Math.min(rt(s).ab, E.boost(s, d)) * Z.mak.luft; // Leistung, auf die man sich auch ohne Klicken verlassen kann
  const lohnt = (d, o) => versus(d, o.k) * (1 - Z.bon * BY[o.c].risk) >= Z.mak.min, passt = (s, d, f) => want(s) + d.sites / f <= ruhig(s, d, 1); // passt: alle Fristen halten auch mit diesem Auftrag noch
  function handeln(s, d, o, rnd) {
    const c = BY[o.c], p = Math.min(Z.mak.hit[2], Z.mak.hit[0] + Z.mak.hit[1] * d.staffPow[TM]); if (!o.zeit && !passt(s, d, o.f)) talk(s, d, o.id, 'zeit', rnd);
    for (let i = 0; i < 9 && !o.fin && o.opts.length; i++) { const l = rnd() < p ? o.opts.find(a => c.like.includes(a)) || o.g > 1 && o.opts.find(a => !c.hate.includes(a)) : pick(o.opts, rnd); if (!l) break; talk(s, d, o.id, l, rnd); } o.mak = 1;
  }
  function makler(s, d, dt, emit, rnd) {
    const x = X(s), r = rt(s); r.ab += (E.boost(s, d) - r.ab) * Math.min(1, dt / 120); if (!auto(s) || !(d.sites > 0)) return;
    if (x.call && x.call.left <= Z.wait - Z.mak.call) choose(s, d, CALLS[x.call.id].opts[0].k, emit, rnd, true);
    if ((r.az -= dt) <= 0) { // eine Anfrage nach der anderen, die lohnendste zuerst
      r.az = span(Z.mak.look, rnd); const l = x.con.length < slots(s) ? x.off.filter(o => o.id != r.hand && passt(s, d, o.zeit ? o.f : o.f * Z.zeit) && (o.mak || o.fin ? lohnt(d, o) : versus(d, o.max) >= Z.mak.min)) : [], o = l.sort((a, b) => b.k - a.k)[0];
      if (o) { if (!o.mak && !o.fin) handeln(s, d, o, rnd); if (lohnt(d, o) && passt(s, d, o.f) && sign(s, d, o.id, emit, rnd)) x.st.mak++; }
    }
    if ((r.ap -= dt) <= 0 || want(s) > ruhig(s, d, x.share)) { // Leistung: alles, solange die KI mehr zahlt als das Schürfen, sonst nur so viel, wie die Fristen brauchen
      r.ap = Z.mak.set; const l = x.con.filter(c => c.P > 0); if (l.length) x.share = l.some(c => versus(d, c.k) >= Z.mak.full) ? 1 : SHARES.find(v => ruhig(s, d, v) >= want(s)) || 1;
      if (l.some(c => c.left < Z.mak.auf[0] && !c.auf)) { const p = plan(s, power(s, d)); for (const c of l) if (c.left < Z.mak.auf[0] && !c.auf && !(p[c.id] < c.left * .95)) { const t = c.dur * Z.mak.auf[1]; c.auf = 1; c.left += t; c.dur += t; c.B *= Z.mak.auf[2]; emit('ki:auf', { c: c.c, j: c.j }); } } // es wird nicht reichen: Aufschub aushandeln
    }
  }

  // ---------- Ablauf ----------
  function phase(s, ph, t, emit) { const x = X(s), neu = x.ph != ph; x.ph = ph; x.t = t; if (neu) { if (ph == 'hype') x.nx = Math.min(x.nx, 6); emit('ki:phase', { ph }); } }
  function tick(s, d, dt, emit, rnd) {
    const x = X(s); if (!isOpen(s)) return; const ev = s.x.events?.cur?.id;
    if (ev == 'kiboom') phase(s, 'hype', Math.max(x.ph == 'hype' ? x.t - dt : 0, Z.boom), emit); else if (ev == 'kiblase' && x.ph == 'hype') phase(s, 'flau', span(Z.flau, rnd), emit);
    else if ((x.t -= dt) <= 0) { const n = x.ph == 'hype' ? rnd() < .5 ? 'flau' : 'normal' : x.ph == 'flau' ? 'normal' : 'hype'; phase(s, n, span(Z[n], rnd), emit); }
    x.k += (Z.k[x.ph] - x.k) * Math.min(1, dt / Z.kT) + (rnd() - .5) * .012 * Math.sqrt(dt); x.k = Math.min(2.6, Math.max(.5, x.k));
    if ((x.nx -= dt) <= 0) { x.nx = span(ev == 'kimiete' ? Z.gapFair : x.ph == 'hype' ? Z.gapHype : Z.gap, rnd); if (x.off.length < Z.maxOff && d.used > 0) offer(s, d, emit, rnd); } else if (ev == 'kimiete') x.nx = Math.min(x.nx, Z.gapFair[1]);
    for (const o of [...x.off]) if ((o.left -= dt) <= 0) { drop(s, o.id); emit('ki:gone', { id: o.id, c: o.c }); }
    for (const c of x.con) if (!(c.P > 0)) c.P = Math.max(d.sites, 1e-9); // nach dem Umrechnen alter Beträge neu an der Farm messen
    makler(s, d, dt, emit, rnd);
    if (d.lent > 0) { const cap = power(s, d, d.lent); for (const [c, w] of split(s, cap)) { work(s, c, cap * w / c.P * dt, emit, rnd); if (x.con.includes(c) && c.at > 0 && !x.call && c.done / c.W >= c.at) { c.at = -1; call(s, c, pick(Object.keys(CALLS), rnd), emit); } } }
    for (const q of [...x.con]) if ((q.left -= dt) <= 0) close(s, q, 'late', emit, rnd);
    if (x.call && (x.call.left -= dt) <= 0) choose(s, d, CALLS[x.call.id].opts[0].k, emit, rnd, true);
  }
  // Abwesend rechnen die Karten mit dem Offline-Faktor am Auftrag weiter, die Frist steht still. E.offline hat in der Zeit volles Schürfen gutgeschrieben, das wird hier verrechnet
  function offline(s, d, sec) {
    const x = X(s); if (sec > 60) x.off = []; if (!isOpen(s)) return; let t = Math.min(sec, d.offH * 3600); const v = d.sites * x.share * d.kiV * Math.min(1, d.off), base = d.sites > 0 ? d.norm / d.sites / d.kiV : 0, fin = (n, r) => { if (n == 'ki:end') x.msg.push({ c: r.c, j: r.j, eur: r.eur, broke: r.broke }); };
    for (let i = 0; i < 9 && t > 0 && v > 0; i++) { const l = split(s, Infinity); if (!l.length) break; const dt = Math.min(t, ...l.filter(q => q[1] > 0).map(([c, w]) => (c.W - c.done) * c.P / (v * w))); t -= dt; for (const [c, w] of l) { const u = work(s, c, v * w / c.P * dt, fin, E.zufall); s.eur = Math.max(0, s.eur - u * c.P * base); } } // bis der nächste fertig ist, dann neu aufteilen
    x.msg = x.msg.slice(-5);
  }

  function load(o) {
    const f = fresh(), arr = v => Array.isArray(v) ? v.filter(q => q && typeof q == 'object') : [], J = q => BY[q.c] && BY[q.c].jobs[q.j]; f.k = num(o.k, .5, 2.6, 1); f.ph = Z.k[o.ph] ? o.ph : 'normal'; f.t = num(o.t, 0, 3600, 900); f.nx = num(o.nx, 0, 600, Z.first); f.id = Math.floor(num(o.id, 1, 1e12, 1)); f.share = [.25, .5, .75, 1].includes(o.share) ? o.share : .5; f.r = num(o.r, 0, 999); f.auto = o.auto === 0 ? 0 : 1;
    for (const k in f.st) f.st[k] = num(o.st?.[k], 0, E.MAX); for (const c of LIST) for (const a of ARGS) if ([1, 0, -1].includes(o.know?.[c.id]?.[a])) (f.know[c.id] || (f.know[c.id] = {}))[a] = o.know[c.id][a];
    const args = v => Array.isArray(v) ? [...new Set(v.filter(a => ARG[a]))] : [];
    f.off = arr(o.off).filter(J).slice(0, Z.maxOff).map(q => ({ id: Math.floor(num(q.id, 0, 1e12)), c: q.c, j: q.j, T: num(q.T, 30, 3000, 300), k0: num(q.k0, .2, 5, 1), k: num(q.k, .2, 8, 1), max: num(q.max, .2, 8, 1), g: num(q.g, 0, 9), f: num(q.f, .5, 9, 2), left: num(q.left, 0, 600), stay: num(q.stay, 1, 600, 200), used: args(q.used), opts: args(q.opts).slice(0, 3), fin: num(q.fin, 0, 2), like: num(q.like, 0, 9), zeit: q.zeit ? 1 : 0, ...(q.mak && { mak: 1 }), log: (Array.isArray(q.log) ? q.log : []).filter(l => Array.isArray(l) && typeof l[1] == 'string').slice(-16).map(l => [l[0] == 'me' ? 'me' : 'you', l[1].slice(0, 300)]) }));
    f.con = arr(o.con).filter(J).slice(0, SLOTS).map(q => { const W = num(q.W, 1, 1e5, 300); return { id: Math.floor(num(q.id, 0, 1e12)), c: q.c, j: q.j, P: num(q.P, 0, E.MAX), W, done: num(q.done, 0, W), m: num(q.m, 0, 1e4), k: num(q.k, .2, 8, 1), B: num(q.B, 0, E.MAX), bm: num(q.bm, 0, 3, 1), left: num(q.left, 0, 1e5, 600), dur: num(q.dur, 1, 1e5, 600), at: num(q.at, -1, 1, -1), eur: num(q.eur, 0, E.MAX), ...(q.auf && { auf: 1 }) }; });
    if (o.call && CALLS[o.call.id] && f.con.some(c => c.id == o.call.con)) f.call = { id: o.call.id, con: o.call.con, left: num(o.call.left, 0, Z.wait) }; f.msg = arr(o.msg).filter(J).slice(0, 5).map(q => ({ c: q.c, j: q.j, eur: num(q.eur, 0, E.MAX), broke: !!q.broke })); return f;
  }
  [['ki1', 'Rechenknecht', 'Ersten KI-Auftrag abgeliefert', x => x.st.n >= 1], ['ki25', 'Hoflieferant der Maschinen', '25 KI-Aufträge abgeliefert', x => x.st.n >= 25], ['kiP', 'Eiskalt', 'Beim Verhandeln alles auf eine Karte gesetzt und gewonnen', x => x.st.poker >= 1]].forEach(([id, name, text, ok]) => E.ACH.push({ id, name, text, ok: s => !!X(s) && ok(X(s)) }));
  return E.use({
    voll(s) { const x = X(s); x.r = Math.max(x.r, Z.lvl.at(-1)); }, // Sandbox: alles freigeschaltet
    id: 'ki', Z, PH, ARG, LIST, BY, CALLS, DEAL, fresh, load, isOpen, level, slots, extra, active, need, want, power, split, plan, total, sum, bonus, versus, agent, auto, TM, hand, offer, find, drop, pokerP, talk, sign, quit, optsOf, choose, phase, state: X, tick, offline,
    call: (s, id, emit = () => {}) => { const c = active(s); if (c) call(s, c, id, emit); return !!c; },
    revalue(x, n) { for (const c of x.con || []) { c.P = 0; c.eur = n(c.eur); c.B = n(c.B); } if (x.st) x.st.eur = n(x.st.eur); },
    derive(s, d) { if (!isOpen(s)) return; const l = split(s, power(s, d)); if (!l.length) return; d.lent = X(s).share; d.kiE = d.sites * d.lent * d.kiV * l.reduce((a, [c, w]) => a + w * c.m, 0); d.net += d.kiE - d.gross * d.lent; }, // kiE = laufende Bezahlung in €/s ohne Boosts
    fork(a) { const f = fresh(); if (a) { f.st = { ...a.st }; f.know = JSON.parse(JSON.stringify(a.know)); f.r = Math.floor(a.r / 2); f.share = a.share; f.auto = a.auto; } return f; }, // was bei wem ankommt, weiß man auch nach dem Neustart noch
  });
})();
if (typeof globalThis != 'undefined') globalThis.KI = KI;
