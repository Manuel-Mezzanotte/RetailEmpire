# A che punto siamo

**La fase 1, «Il primo negozio», è chiusa: Manuel ha dato l'ok il 1° gennaio 2027, ed è su `main`.** **La fase 2, «I clienti», è cominciata lo stesso giorno,** sul ramo `customers`. Che cosa si è fatto nella prima, e che cosa è diverso dal previsto, è in [RESOCONTO.md](RESOCONTO.md). Le quattro cose che ha chiesto dopo la sua partita del 31 dicembre (decisioni 94, 95 e 97, e la spesa vera dei muri) sono nel gioco dal 1° gennaio 2027. Questa pagina la aggiorna chi unisce, a ogni unione.

**Fase 2, «I clienti».** Il foglio di lavoro è [fasi/fase-2.md](fasi/fase-2.md).

| Passo | Stato |
|---|---|
| Domande a Manuel (decisioni da 98 a 104) | fatte |
| Disegni delle finestre, otto tavole `f2-*` (decisione 104) | approvati da Manuel |
| Due prove a vuoto, regole e catalogo messi a posto | fatte |
| Sosta, persone: otto clienti, un bambino, cestino e carrello (decisione 105) | approvata da Manuel |
| Sosta, merce: quattordici confezioni, i freschi sfusi, i banchi di frutta, pesce e carne, un'automobile (decisione 106) | approvata da Manuel |
| Basi, tre sottoagenti insieme ([fasi/fase-2.md](fasi/fase-2.md), 2) | fatte e provate |
| Giro 1, «Chi entra» | fatto e provato, sul ramo `customers-round-1`: aspetta l'ok di Manuel |
| Giri 2, 3 e 4 | da iniziare |

**Il giro 1, in breve.** Che cosa c'è di nuovo per chi gioca:

- **Chi entra** è un gruppo del quartiere, da uno a quattro, con la sua lista, i suoi soldi e il suo carattere. Chi fa la spesa insieme cammina insieme; i bambini corrono.
- **Cestini e carrelli.** Si comprano un portacestini (500 €) e una fila di carrelli (2.000 €, fuori). Chi compra di più li prende, li riempie, li svuota alla cassa e riporta il carrello.
- **Chi non trova** cerca un prodotto simile, ne fa a meno o se ne va, e dice che cosa pensa. Tutto si legge nella sua scheda, con la lista e com'è andata.
- **In vendita** ci sono 64 prodotti in sei reparti, e 26 arredi in sei categorie. Nuovi: 44 prodotti (conserve, colazione, snack, bevande), dodici scaffalature, sei arredi per cestini e carrelli. L'olio si compra di nuovo.
- **Il magazzino** ha un minimo e un massimo per ogni prodotto, e «Da riordinare» con «Ordina N».
- **Le finestre** nuove: scheda del cliente, Costruisci per categorie con la ricerca, «Che cosa ci metti?» per reparto, Ordina con la ricerca, la difficoltà in «Nuova partita».
- **Il Conto non dice più quale prodotto è troppo caro e per quanti** (decisione 100): i prezzi troppo alti sono una riga sola per tutto il negozio.

Le quattro partite di Manuel, su una copia del database, si aprono tutte anche qui, con i conti al centesimo. Il formato dei salvataggi è il 6.

Ciò che segue sulla vetrina è la fase 1: la vetrina con il giro 1 la rifà il direttore.

- **La vetrina** è la ventinovesima unione, `aa340c59`, su http://localhost:3060, con le partite vere di Manuel. In più rispetto a quella che ha giocato:
  - **due colli per viaggio**, anche di prodotti diversi, ognuno con il suo posto già tenuto (decisione 94);
  - **il Conto dice i soldi di oggi:** Incassi, Merce comprata, Costruzioni, Trasporto (decisione 95). L'avviso della sera dice la stessa cifra;
  - **il camion di «Ordini inviati» scorre**, un poco a ogni fotogramma, e in pausa sta fermo; **tutto il riquadro del prodotto**, in una scheda, apre la sua pagina (decisione 97);
  - **la barra dei muri dice la spesa vera**, tolto ciò che torna, e nomina tutti e due i pezzi quando ne copre due diversi;
  - **l'avviso delle consegne conta solo l'ultima** (SC-131): prima sommava la giornata, e diceva «13 allo scarico» quando ce n'erano 6;
  - **con più ripiani il prodotto scelto è una tessera** con immagine, nome, prezzo e freccia (SC-60).
- **Le partite di Manuel si aprono tutte.** Nella ventinovesima unione il formato dei salvataggi è il 5, e la sua conversione è una sola. Provato su una copia del database, con le quattro partite dei formati 2, 3 e 4: i conti dei giorni passati tornano al centesimo, vanno avanti di un'ora, si salvano e si riaprono uguali.
- **Le prove del giro 1 della fase 2** (2 gennaio 2027): passa `verify`. `test:random` intero, 45 su 45, prima delle ultime correzioni. Il giro intero nel browser, una volta sola, alla fine: 473 su 475. Le due cadute:
  - **SC-135**, il negozio che chiude alle 16, letto qualche minuto di gioco in ritardo: da sola passa, due volte su due.
  - **CO-42**, il doppio clic su «Compra»: la scritta «Va in sala» non è comparsa in trenta secondi. Non si è più ripetuta: da sola, con i clic lenti, con la pagina rallentata e con il Mac pieno passa sempre. **La causa non è stata trovata.** Se ricade, si guarda la fotografia della pagina in quel momento.
- **Le prove della fase 1:** passa `verify`. Dopo la ventinovesima, nel browser solo i file toccati: 108 su 108. Il giro intero nel browser, una volta sola, alla ventottesima: 458 prove su 460. Le due cadute da sole passano: una è quella della scheda grafica che torna libera; l'altra (SC-136, l'ora del salto che passa) cliccava un istante troppo presto, e adesso aspetta. Le partite a caso: 44 su 45; l'altra contava quanti riempiono uno scaffale in dieci partite, che è sorte, e la sua soglia è rifatta su cento partite.
- **L'immagine Docker:** `verify:image`, con `--phase 1 --all`, passa tutto, provata su questo Mac. Sul mini PC non è mai stata provata.

**Fase 1, «Il primo negozio»**, cominciata il 25 dicembre 2026 e chiusa il 1° gennaio 2027, con l'ok di Manuel.

| Passo | Stato |
|---|---|
| Basi, sei sottoagenti insieme ([TECNICA.md](TECNICA.md), 13) | fatte |
| Sosta sullo stile (AS-11…13) | scelto: persone «Giocattolo», arredi e colori «Morbida» (decisioni 61 e 62) |
| Giro 1, il negozio vuoto | fatto |
| Giro 2, la merce | fatto |
| Giro 3, il primo scontrino | fatto |
| Giro 4, si riprende e si abbellisce | fatto: muri, pennello, insegna, manuale, suoni, «Fuori», impostazioni, account, tutte le finestre |
| **Prova della fase, poi Manuel gioca** | Manuel ha giocato il 31 dicembre, e le sue scelte nuove (decisioni 94-97) sono costruite. Il 1° gennaio ha dato l'ok: la fase è su `main` |

## Che cosa si può già fare

- **Entrare.** Registrarsi, accedere, creare una partita con nome, simbolo, colori e proprietario. Dal menu si continua, si carica una partita, si elimina, e si aprono le stesse impostazioni del tablet. Chi vuole andarsene elimina l'account, con la password.
- **Guardare da fuori.** «Fuori», o il tasto V: l'edificio si chiude e si vedono tetto, facciata e insegna. Si riapre da solo quando serve vedere dentro.
- **Arredare.** Comprare un arredo, vederlo arrivare, montarlo, spostarlo, venderlo. Con un arredo in mano si vedono le caselle da tenere libere, e in rosso quelle che non lo sono.
- **Rifare la facciata e dipingere.** In «Costruisci», sotto «Strutture»: muro con finestra, vetrata, finestra grande e ingresso si scelgono dalla barra in basso e si mettono un pezzo per clic. Togliendoli torna l'80%. «Dipingi» colora muri e pavimenti, con l'anteprima prima di «Applica». Cliccando un muro o l'insegna si apre la loro scheda.
- **La lista dei lavori.** Più lavori si cliccano uno dietro l'altro, fino a dieci in attesa: il proprietario li fa in ordine. Le figurine sopra la barra in basso si trascinano, si tolgono con la ✕, e un clic lo fa subito.
- **La merce.** Dare un prodotto a ogni ripiano e a ogni modulo del magazzino, riempire il carrello, pagare, vedere il camion che arriva e scarica. Poi «Porta in magazzino», «Rifornisci», «Riporta in magazzino»: il proprietario porta due colli per viaggio, anche di prodotti diversi. In «Magazzino» si passa dai prodotti agli scaffali del retro. Un collo di buste si può ordinare sempre, anche senza soldi e con lo scarico pieno.
- **Vendere.** Con una cassa montata e almeno una busta si preme «Apri ora», nella barra in alto. I clienti arrivano dal marciapiede, prendono ciò che serve e si mettono in fila. Con «Servi», nella scheda della cassa, pagano: salgono i soldi e l'esperienza, e scende una busta.
- **Capire che cosa succede.** Gli avvisi con la campana; un'icona sopra gli arredi che hanno bisogno di qualcosa; una targa accesa accanto alla porta, che dice se il negozio è aperto, in chiusura o chiuso; una scheda per ogni arredo, cassa, per lo scarico, per il camion e per il proprietario; quella di un cliente, con il suo inventario e quanto ha speso finora; una pagina per ogni prodotto; i cartellini del prezzo.
- **I conti e i prezzi.** «Finanze», nella barra in basso: i soldi di ogni giorno, da dove vengono e dove sono andati, con quanto valevano le vendite perse e com'era il negozio in quel momento, e il registro di ogni movimento. In «Prodotti», la pagina «Prezzi»: si cambia il prezzo di ogni prodotto, e il cartellino sullo scaffale lo segue.
- **Gli orari e la notte.** Da «Aperto», nella barra in alto: gli orari giorno per giorno, e il salto alla prossima apertura con il riassunto di ciò che è successo.
- **Sentire il negozio.** I sedici suoni scelti da Manuel (decisione 92): apertura, chiusura, porta, lettore della cassa, incasso, avvisi, livello nuovo, camion, montaggio, arredo appoggiato, «Non si può», e un brusio dove c'è gente. Si sentono solo da vicino, tranne quelli che riguardano tutto il negozio. Sette volumi, in Impostazioni › Suoni. Si comincia dal primo clic sulla pagina.
- **Non perdere niente.** La partita si salva da sola. Dalle impostazioni, in «Partita», si salva a mano negli slot 2 e 3, si ricarica, si elimina e si esce. Se la stessa partita si apre in un'altra finestra o su un altro computer il gioco lo chiede prima, e chi resta indietro sceglie che cosa tenere. Se l'accesso scade si rientra senza chiudere il gioco.
- **Il manuale.** Si apre con H o con il punto di domanda, e si cerca dentro.

## Che cosa manca

- **Sei cose si giudicano solo a occhio** (AS-11, AS-13, AS-14, AS-47, AS-113 e AS-118): se giocando a Manuel una non piace, si cambia. Le altre 19 delle 25 di `by-eye.json`, che elenca `npm run rules:missing -- --phase 1`, vanno.
- **Nessuno ha ascoltato i suoni nel gioco:** sono solo misurati. Lo fa Manuel, giocando e da `/dev/sounds`.
- **Le misure in Helium** ci sono, con 400 persone finte e con il gioco vero ([negozio-3d.md](tecnica/negozio-3d.md), 9). Manca l'isolato con 1.500 arredi (CO-109).
- **È della fase 2, e qui non manca:** in «Prezzi» solo i prodotti sbloccati (decisione 96, SC-82). Il gioco lo fa già, ma fino all'albero della fase 3 è tutto aperto (SV-21). Dove si vede l'utile Manuel l'ha deciso: in una riga sotto il Conto (decisione 98).

**Le regole.** Tutte le 578 della fase hanno la loro prova, o stanno fra quelle che si guardano a occhio. Gli esempi dei capitoli hanno tutti la loro prova, o la fase in cui arrivano.

## Come si guarda

- **La vetrina** è il gioco intero su questo Mac: http://localhost:3060. `npm run showcase`, in `.worktrees/merge`, la accende se è spenta, oppure la rifà con ciò che c'è nel ramo adesso.
- **Il primo giorno, senza accesso:** `/dev/ui/shop?rules=real&world=real`. Con `&game=` si parte da una partita pronta: `first-day`, `first-furniture`, `first-delivery`, `first-bags`, `first-fridge`, `first-line`, `tenth-day`, `full-plan`. Del giro 1 della fase 2: `neighbourhood` (un negozio avviato, con la fila e una famiglia che va a prendere il carrello), `new-shelves` (le scaffalature nuove, piene), `everything` (54 prodotti, cestini e carrelli, famiglie che escono), `two-checkouts` (due casse con due file). Per guardare i conti: `tenth-day`, con dieci giorni di movimenti. Per vedere subito uno scontrino: `first-line`, con tre clienti già in fila, un clic sulla cassa e «Servi».
- **Un negozio già arredato, con i clienti finti:** `/dev/ui/shop?world=real`. Qui le regole sono finte: serve a guardare, non a provare.
- **Le pagine di prova:** `/dev/ui` (i pezzi delle schermate), `/dev/entry` (menu e accesso), `/dev/style` (persone, arredi e confezioni), `/dev/style/pictures` (le immagini degli arredi), `/dev/sounds` (i suoni), `/dev/ready/first-day` (una partita pronta, dall'alto), `/dev/load-test` (la scena di carico).
- **Le prove:** `npm run verify`, da due a sei minuti; nel browser `npm run test:game`; partite a caso `npm run test:random`. `verify` e le prove nel browser non si lanciano insieme: usano la stessa porta.

## Difetti aperti

- **Le partite salvate prima della sedicesima unione non si aprono:** nello stato manca la fila alle casse (`lines`). Il gioco lo dice («La versione nuova non apre questa partita. È al sicuro: riprova più avanti.») e la copia non si perde.
  - **Quelle fatte dopo si devono aprire sempre:** dal 27 dicembre ogni cambiamento dello stato porta la sua conversione ([salvataggi.md](tecnica/salvataggi.md), 3). Il formato adesso è il 6. Le partite dei formati da 1 a 6 sono in `tests/saves/`, e `tests/rules/old-saves.test.ts` le riapre tutte a ogni `verify`. Sono tutte finte: nascono dalle partite pronte. La stessa prova si ferma se cambiano le misure di un arredo, o i pezzi per collo e l'ingombro di un prodotto; e se a un arredo o a un prodotto già nel gioco mancano le misure messe da parte.
- **Una prova nel browser da rifare:** SC-54, in `tests/ui/cards.game.ts`, misura le distanze mentre la scheda si sta ancora disponendo. Con il Mac carico può cadere, da sola passa. Nei giri interi della ventitreesima e della ventiquattresima è passata sempre.
- **Le regole finte portano ancora un collo per viaggio** (`src/stand-in/rules/work.ts`). Si vede solo in `/dev/ui/shop` senza `rules=real`: nel gioco no. Tutto quel file ragiona con un collo solo, e portarlo a due vuol dire riscriverlo.
- **Una perdita accettata, in una partita vecchia:** chi nel formato 4 aveva un lavoro interrotto con la merce in mano, e dopo l'aggiornamento preme «Rimetti a posto», ritrova quel lavoro ancora in lista. La merce non si perde.
- **Con il Mac molto carico** qualche prova nel browser può scadere: prima di crederle si rifà da sola. Le ultime: in `tests/ui/walls.game.ts` SC-E11; in `tests/ui/game-screen.game.ts` e in `tests/world/graphics-card.game.ts` quelle della scheda grafica che torna libera; in `tests/ui/opening.game.ts` la notte intera con le regole vere (SC-136, SC-137), caduta una volta sola e mai più in altre quarantacinque.
- **Chi rifornisce ha un piede per aria** quando si allunga: è il gesto disegnato in Blender (`take_…`), non un errore di calcolo. Si cambia solo se a Manuel non piace.
- **Dal giro 1 della fase 2**, tutti piccoli:
  - **Con la fila di carrelli a destra della porta**, chi riporta il carrello lo lascia un quarto di secondo prima: finisce di girarsi da solo, e passa dentro i primi della fila. Dalla vista di partenza lo copre il corpo; di lato e da vicino si vede.
  - **Uscendo con il carrello** la punta passa l'anta mentre è ancora chiusa, per circa due decimi di secondo.
  - **Fra le 13 e le 15 il negozio pieno di merce è quasi vuoto**, e vendere più prodotti non porta più gente: in un giorno 80 gruppi in `everything`, 119 in `two-checkouts`. L'attrattiva arriva nel giro 3.
  - **Chi aspetta in fila da ore pensa ancora «Ho trovato tutto.»:** la pazienza arriva nel giro 2.
  - **La fila di carrelli contro la facciata copre l'insegna.** La piccola e la grande costano uguale, 2.000 €, come nel catalogo.
  - **Una prova a caso debole:** `crowds.random.ts` pretende di vedere un negozio «riaperto a metà», che nelle dodici botteghe di ogni giorno capita una volta sola.
- **Se nessuno serve per ore**, chi arriva quando la fila è già piena si ferma nella stessa casella degli altri, uno dentro l'altro (CL-91): con 64 in fila, fino a venti. La fila vera arriva nel giro 2.
- **Con lo zoom al massimo e Q** la vista può finire dietro un muro.
- **Chi cammina verso il suo posto** attraversa ancora per circa mezzo secondo chi è fermo o in fila (decisione 77); oltre una decina di persone nella stessa casella ci si tocca di nuovo.
- **Mai provati:** l'immagine Docker sul mini PC, e Firefox, Safari e Windows, che guarda Manuel alla fine (decisione 60).

## Per riprendere

**Le finestre nuove sono nel gioco.** Il modello resta [finestre/STILE-E.md](finestre/STILE-E.md), i pezzi pronti sono in [finestre/MATTONI.md](finestre/MATTONI.md).

**Il prossimo passo:** Manuel gioca il giro 1, che è su `customers-round-1`; con il suo ok si unisce a `customers`, e comincia il giro 2 ([fasi/fase-2.md](fasi/fase-2.md)). Il ramo della fase è `customers`, nato da `main`. La sosta con Manuel è finita: persone e merce sono approvate (decisioni 105 e 106), e i Modelli possono fare gli altri.

1. Si leggono questa pagina, [DECISIONI.md](DECISIONI.md) e [COME-SI-LAVORA.md](COME-SI-LAVORA.md). Il percorso intero di prova, dalla registrazione al primo scontrino, è `tests/journey.game.ts`.
2. Dentro `first-store` c'è tutto fino alla ventinovesima unione, con tutte le finestre della fase 1 sui disegni approvati.
   - **Rami che non servono più,** perché sono già dentro: `first-store-ui-bricks`, `first-store-ui-cards`, `first-store-ui-tablet`, `first-store-ui-pages`, `first-store-ui-test-a`, `first-store-ui-test-b`, `first-store-ui-test-c`, `first-store-ui-test-d`, `first-store-finish`, `first-store-missing-rules`, `first-store-hard-cases`, quelli della ventitreesima, e gli otto della ventiseiesima: `first-store-new-choices`, `first-store-account-check` (con dentro `first-store-account-games` e `first-store-account-net`), `first-store-last-tablet`, `first-store-new-sounds`, `first-store-new-entry`, `first-store-last-cards`, `first-store-outside-view`, `first-store-examples`; e i quattro della ventisettesima: `first-store-last-touches`, `first-store-awkward-cases`, `first-store-player-windows`, `first-store-player-view`; e i quattro della ventottesima: `first-store-first-game-choices`, `first-store-two-crates`, `first-store-money-of-the-day`, `first-store-small-touches`; e quello della ventinovesima, `first-store-check-28`.
   - **Non serve più** nemmeno `first-store-world-pending`: le sue due prove dei cartellini sono dentro, il resto non si unisce.
3. **Che cosa resta delle decisioni 70-81:**
   - **I due pezzi interni della decisione 80**, divisorio con finestra e ingresso interno a due ante, sono nel catalogo ma sono della fase 2.
   - **Niente da costruire per la decisione 73:** si controlla solo che «Ordina» non dica a quanto si vende, e che nessuna pagina dica quanti accettano un prezzo.
4. Dopo ogni unione: `npm run verify`, `npm run test:random` (trova ciò che `verify` non vede), le prove nel browser dei pezzi toccati, la vetrina nuova e questa pagina.
