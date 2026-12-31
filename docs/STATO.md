# A che punto siamo

**Ripresi il 30 dicembre 2026 alle 22:10**, con il via di Manuel, dopo che ha scelto i suoni, il logo e gli ultimi disegni. Questa pagina la aggiorna chi unisce, a ogni unione.

- **La vetrina** è la ventisettesima unione, `cdef7905`, su http://localhost:3060. In più ha le correzioni nate da una partita di prova di tre giorni (31 dicembre): «Servi» che finisce da solo a negozio chiuso e vuoto, gli avvisi che aspettano il primo «Apri ora», il muro che non sfarfalla più quando si gira la vista, le persone che non stanno più una dentro l'altra, quanti pezzi tiene un arredo già in «Costruisci», «Il computer fa fatica», e un pezzo di muro caro che si può prendere quando basta la differenza. Passano `verify` e le partite a caso (45). Il giro intero nel browser, una volta sola: 442 prove su 460. Delle 18 cadute, 16 erano prove da aggiornare alle regole nuove, e due, quelle della scheda grafica che torna libera, da sole passano. Rilanciati da soli, i loro file passano tutti. Le quattro partite di Manuel, dei formati 2, 3 e 4, si aprono su una copia del database, vanno avanti di un'ora, si salvano e si riaprono uguali.
- **La vetrina è spenta** dalla sera del 31 dicembre, con il suo database: Manuel ha finito di giocare. Si riaccende come dice «Come si guarda».
- **Il ramo `first-store`** in più ha solo questa pagina. Le decisioni 94-97 sono nel ramo `first-store-first-game-choices`, che tocca solo `docs/`: si unisce per primo.
- **L'immagine Docker:** `verify:image` passava tutto con la ventiseiesima unione, provata su questo Mac. Da allora nessun pacchetto è cambiato, e non è stato rilanciato.

**Fase 1, «Il primo negozio»**, cominciata il 25 dicembre 2026 con l'ok di Manuel.

| Passo | Stato |
|---|---|
| Basi, sei sottoagenti insieme ([TECNICA.md](TECNICA.md), 13) | fatte |
| Sosta sullo stile (AS-11…13) | scelto: persone «Giocattolo», arredi e colori «Morbida» (decisioni 61 e 62) |
| Giro 1, il negozio vuoto | fatto |
| Giro 2, la merce | si gioca dall'inizio alla fine |
| **Giro 3, il primo scontrino** | si gioca: i clienti entrano, fanno la fila e pagano; restano le cose piccole scritte sotto |
| Giro 4, si riprende e si abbellisce | quasi finito: muri, pennello, insegna, manuale, suoni, «Fuori», impostazioni, account, tutte le finestre; restano le cose scritte sotto |
| Prova della fase, poi Manuel gioca | Manuel ha giocato il 31 dicembre: quattro scelte nuove (decisioni 94-97), da costruire. Poi rigioca, e con il suo ok si va su `main` |

## Prossimo giro: le scelte di Manuel dopo la sua partita

Manuel ha giocato la fase 1 il 31 dicembre 2026 e ha preso le decisioni 94-97. Le regole sono già riscritte nei capitoli, **il gioco no**: qui c'è che cosa costruire. I documenti di `docs/tecnica/` dicono ancora com'è il gioco oggi: li aggiorna chi costruisce il pezzo.

**Una prova è già rossa, ed è giusto così:** `tests/text/notices.test.ts`, «le due righe sono quelle della tabella del capitolo 8». Il capitolo dice già «Soldi di sabato: +43,20 €.», il gioco ancora «Utile 43,20 €.». Torna verde con il punto 2. Le altre restano verdi anche se provano la regola vecchia: vanno cambiate a mano, sono scritte punto per punto.

### Le partite di Manuel devono riaprirsi

I punti 1 e 2 cambiano lo stato. Si fa **una conversione sola, dal formato 4 al 5**, in `src/rules/saves/` (il modello è `from-3-to-4-lists.ts`; si aggiunge a `CONVERSIONS` in `pack.ts`, e la forma nuova in `state-shape.ts`). Dentro ci sono due cose:

- **I viaggi:** quello di oggi, che ha un prodotto solo, diventa un viaggio con un collo. Chi era a metà strada lo finisce così.
- **L'avviso del conto:** `day.closed` tiene `data: { day, profit }`. L'utile diventa i soldi di quel giorno, presi dal suo conto. Se no gli avvisi vecchi mostrano il numero di prima.

**Un giorno passato non si converte.** `state.money.days` tiene per sempre, per ogni giorno, `kinds` (quanto si è mosso per tipo: `sale`, `goods`, `furniture`, `works`, `land`, `resale`) e `profit` (con dentro `transport`). `goods` è merce e trasporto insieme. Le caselle nuove si ricavano, anche per i giorni di prima:

| Casella | Da dove |
|---|---|
| Incassi | `sale` |
| Merce comprata | `goods` meno `profit.transport` |
| Costruzioni | `furniture` + `works` + `land` + `resale` |
| Trasporto | `profit.transport` |
| Soldi di oggi | la somma di tutti i `kinds` |

I numeri sono già con il loro segno. Provato sulle 60 partite di `tests/saves/`, dal formato 1 al 4, appena aperte e dopo un giorno di gioco: il capitale più la somma dei giorni fa sempre il saldo.

Prima di unire: partite nuove con `npm run saves:freeze`, `tests/rules/old-saves.test.ts` verde, e le quattro partite di Manuel aperte su una copia del database, come l'altra volta.

### 1. Due colli per viaggio (decisione 94)

**Regole:** ME-58 (come si sceglie il secondo), ME-06, ME-46, ME-59, ME-62, ME-65, ME-66, ME-96, PA-128, PA-129, SC-59, AS-89. Esempi: ME-E12 (52 minuti) e ME-E15.

**Che cosa cambia**

- **Lo stato** (`src/rules/state.ts`): `Trip` e `Handling` hanno un prodotto solo. Il secondo collo può essere anche dell'incarico dopo, che intanto aspetta: oggi chi aspetta non ha un viaggio. 💡 La strada più corta: ogni incarico tiene un elenco di viaggi, uno per collo, al posto di uno solo.
- **Il motore** (`src/rules/tasks/`): `trips.ts` e `errand.ts` sono il cuore; poi `restock.ts`, `store.ts`, `take-back.ts`, `put-back.ts`, `list.ts`, `tasks.ts`, `says.ts`, `gestures.ts`, `job.ts`. Il secondo si cerca in `handOver`, quando la presa del primo è finita.
- **La merce** (`src/rules/goods/`): `reserved.ts`, `move.ts`, `back.ts`, `leaving.ts`, `shelves.ts`; e `src/rules/commands/furniture-sell.ts`.
- **Il numero:** «due» sta nel catalogo, in `src/catalog/numbers/goods.ts`, accanto a `CARRY_TIMES`.
- **Nel negozio:** `holdingOf` in `src/rules/view/looks.ts`, `Holding` in `src/shared/frame.ts`, `src/world/carried.ts` (la classe `Carried` ha un collo solo) e `src/world/cast.ts`. I due colli stanno uno sopra l'altro.
- **La scheda «Tu»:** la pagina dice già tutto ciò che ha in mano (`src/rules/pages/owner.ts`), ma `src/ui/cards/owner-card.tsx` mostra solo il primo.
- **Le regole finte:** `src/stand-in/rules/work.ts` e `pages/owner.ts`.

**Dove si sbaglia facilmente**

- `deliver` e `take-back.ts` guardano solo `goods[0]`: con due prodotti il secondo sparirebbe dal conto.
- `holdingOf` toglie i doppioni: due colli di riso diventerebbero uno. Ne serve uno per collo.
- `possible.ts` si ferma se più di un incarico ha `carries`: adesso possono essere due. «Rimetti a posto» li toglie tutti e due (`list.ts`).
- Il posto del secondo si riserva quando lo si sceglie, e si libera se il suo incarico esce dalla lista.
- Due colli dello stesso prodotto per due ripiani diversi: in mano i pezzi si uniscono, ma i due posti restano due.

**Prove da cambiare:** in `tests/rules/`: `restock.test.ts` (ME-06, ME-58 e ME-59, ME-E12, ME-E15), `store.test.ts`, `take-back.test.ts` (ME-51), `list.test.ts`, `goods-second-opinion.test.ts`, `goods-corners.test.ts` (ME-58), `serve.test.ts`, `bags.test.ts`, `last-bags.test.ts`, `frames.test.ts`; chi rifà i conti a mano, `by-hand-goods.ts`, `by-hand-work.ts`, `busy.ts`, `errands.ts`; le partite a caso `thousand-goods-games.random.ts` e `interrupted.random.ts`. Poi `tests/world/carried.test.ts` e `tests/ui/cards-work.test.tsx`.

**Le prime settimane si rimisurano** (SO-71, `tests/rules/first-weeks.random.ts`): si va più svelti, quindi si guadagna un po' di più. I numeri nuovi si scrivono, non si compensa niente (decisione 94).

**Documenti tecnici:** `regole.md` 10, `formati.md` 4 (`Holding`), `salvataggi.md` 3, `negozio-3d.md` 4.2 e 7.5, `partite-automatiche.md` («un collo alla volta»).

### 2. Il Conto dice i soldi di oggi (decisione 95)

**Regole:** SO-34 (le caselle), SO-16 e SO-17 (che cosa va dove), SO-36, SC-86, SC-87, SC-89, e la riga dell'avviso nel capitolo 8.

**Che cosa cambia**

- **La pagina:** `src/shared/pages/account.ts` e `src/rules/pages/account.ts`, con le cinque caselle della tabella qui sopra. L'utile si calcola come adesso (`src/rules/money/days.ts`) ma nessuna pagina lo mostra.
- **La vista:** `src/ui/finance/account.tsx`, `operation.tsx`, `week.tsx`: da sei a cinque caselle, senza «Margine»; la ⓘ passa su «Costruzioni»; una casella che va al contrario ha il «+». Il grafico e le righe dei giorni usano lo stesso numero.
- **L'avviso:** `src/shared/notices.ts`, `src/rules/notices/events.ts`, `src/ui/notices/notice-tile.tsx` e `picture-of.tsx`.
- **I testi, in italiano e in inglese:** `src/text/it/` e `src/text/en/`, file `finance.ts`, `notices.ts`, `manual.ts`. Nel manuale «guarda l'utile» e «Gli arredi non sono nel conto» diventano falsi.
- **Le regole finte:** `src/stand-in/rules/pages/account.ts`, `notices.ts`, `skipped.ts`.
- **Il controllo:** in `src/rules/check.ts` si aggiunge che capitale più giorni fa il saldo.
- **La tavola** `docs/finestre/e-conto.webp` si rifà; poi si toglie la nota in `STILE-E.md`.

**Prove da cambiare:** `tests/rules/` `money-pages.test.ts`, `money.test.ts`, `notices.test.ts` (SO-34 e SC-126), `goods-corners.test.ts` (ME-26), `check.test.ts`; `tests/catalog/` `opening-examples.test.ts`, `page-examples.test.ts`; `tests/text/` `check.ts`, `examples/finance.ts`, `examples/notices.ts`; `tests/ui/` `finance/account.game.ts`, `finance/account.test.tsx`, `notices.game.ts`, `real-customers.game.ts`, `shop.game.ts`, `states.ts`.

**Documenti tecnici:** `formati.md` 6 (la pagina `account`) e l'avviso `day.closed`.

### 3. Il camion scorre, il prodotto si clicca tutto (decisione 97)

- **Il camion** (SC-79): `Road` in `src/ui/tablet/products/sent-orders.tsx` usa `left`, che scende di un minuto alla volta: è lì che scatta. La posizione si ricava da `arrives` e da un orologio che scorre a ogni fotogramma, e in pausa sta fermo. La vista ne ha già uno così, `src/world/clock.ts`. 💡 Si cambia solo la posizione del camion, senza ridisegnare la pagina. Il testo «tra 1 ora e 10 minuti» resta com'è.
- **Il riquadro del prodotto** (SC-60, SC-84): in `src/ui/cards/one-shelf.tsx` si clicca solo il nome, deve aprire la scheda tutto il riquadro. Con più ripiani il clic sul ripiano lo sceglie, come adesso (`shelves.tsx`); è la riga del prodotto scelto, in `shelf-actions.tsx`, ad aprire la scheda, prezzo compreso.
- **Prove:** `tests/ui/stockroom.game.ts` (SC-79: aggiungere che si muove dentro lo stesso minuto e che in pausa è fermo), `tests/ui/cards.game.ts` (SC-13 e SC-60), `tests/ui/cards-shelves.test.tsx`.

### 4. La spesa vera nei muri

- **Che cosa cambia** (SO-14, SC-44): Manuel ha letto «spesi 150 €» quando dal saldo ne erano usciti 86. `putWall`, in `src/ui/game/controls.ts`, somma il prezzo pieno: va tolto ciò che torna (`covers.replaces.back`, che manda già alle regole). Se in tutto è tornato di più si legge «tornati 40 €»: il testo è `placed`, in `src/text/it/bars.ts` e `src/text/en/bars.ts`.
- **Prove:** `tests/ui/walls.game.ts` (SC-44 si aspetta il prezzo pieno: 2 vetrate e una finestra, senza ciò che torna) e `tests/text/examples/bars.ts`.

### Da non costruire adesso

- **«Prezzi» con i soli prodotti sbloccati** (decisione 96, SC-82) è della fase 2. Il gioco lo fa già: `src/rules/pages/prices.ts` mostra ciò che si può comprare e la merce rimasta. Oggi si vedono tutti perché fino all'albero della fase 3 è tutto aperto (SV-21).
- **Dove si vede l'utile** quando arrivano le tasse: si chiede a Manuel prima della fase 2 ([DECISIONI.md](DECISIONI.md), «Ancora aperte»).

## Che cosa si può già fare

- **Entrare.** Registrarsi, accedere, creare una partita con nome, simbolo, colori e proprietario. Dal menu si continua, si carica una partita, si elimina, e si aprono le stesse impostazioni del tablet. Chi vuole andarsene elimina l'account, con la password.
- **Guardare da fuori.** «Fuori», o il tasto V: l'edificio si chiude e si vedono tetto, facciata e insegna. Si riapre da solo quando serve vedere dentro.
- **Arredare.** Comprare un arredo, vederlo arrivare, montarlo, spostarlo, venderlo. Con un arredo in mano si vedono le caselle da tenere libere, e in rosso quelle che non lo sono.
- **Rifare la facciata e dipingere.** In «Costruisci», sotto «Strutture»: muro con finestra, vetrata, finestra grande e ingresso si scelgono dalla barra in basso e si mettono un pezzo per clic. Togliendoli torna l'80%. «Dipingi» colora muri e pavimenti, con l'anteprima prima di «Applica». Cliccando un muro o l'insegna si apre la loro scheda.
- **La lista dei lavori.** Più lavori si cliccano uno dietro l'altro, fino a dieci in attesa: il proprietario li fa in ordine. Le figurine sopra la barra in basso si trascinano, si tolgono con la ✕, e un clic lo fa subito.
- **La merce.** Dare un prodotto a ogni ripiano e a ogni modulo del magazzino, riempire il carrello, pagare, vedere il camion che arriva e scarica. Poi «Porta in magazzino», «Rifornisci», «Riporta in magazzino». In «Magazzino» si passa dai prodotti agli scaffali del retro. Un collo di buste si può ordinare sempre, anche senza soldi e con lo scarico pieno.
- **Vendere.** Con una cassa montata e almeno una busta si preme «Apri ora», nella barra in alto. I clienti arrivano dal marciapiede, prendono ciò che serve e si mettono in fila. Con «Servi», nella scheda della cassa, pagano: salgono i soldi e l'esperienza, e scende una busta.
- **Capire che cosa succede.** Gli avvisi con la campana; un'icona sopra gli arredi che hanno bisogno di qualcosa; una targa accesa accanto alla porta, che dice se il negozio è aperto, in chiusura o chiuso; una scheda per ogni arredo, cassa, per lo scarico, per il camion e per il proprietario; quella di un cliente, con il suo inventario e quanto ha speso finora; una pagina per ogni prodotto; i cartellini del prezzo.
- **I conti e i prezzi.** «Finanze», nella barra in basso: il conto di ogni giorno, con quanto valevano le vendite perse e com'era il negozio in quel momento, e il registro di ogni movimento. In «Prodotti», la pagina «Prezzi»: si cambia il prezzo di ogni prodotto, e il cartellino sullo scaffale lo segue.
- **Gli orari e la notte.** Da «Aperto», nella barra in alto: gli orari giorno per giorno, e il salto alla prossima apertura con il riassunto di ciò che è successo.
- **Sentire il negozio.** I sedici suoni scelti da Manuel (decisione 92): apertura, chiusura, porta, lettore della cassa, incasso, avvisi, livello nuovo, camion, montaggio, arredo appoggiato, «Non si può», e un brusio dove c'è gente. Si sentono solo da vicino, tranne quelli che riguardano tutto il negozio. Sette volumi, in Impostazioni › Suoni. Si comincia dal primo clic sulla pagina.
- **Non perdere niente.** La partita si salva da sola. Dalle impostazioni, in «Partita», si salva a mano negli slot 2 e 3, si ricarica, si elimina e si esce. Se la stessa partita si apre in un'altra finestra o su un altro computer il gioco lo chiede prima, e chi resta indietro sceglie che cosa tenere. Se l'accesso scade si rientra senza chiudere il gioco.
- **Il manuale.** Si apre con H o con il punto di domanda, e si cerca dentro.

## Che cosa manca

- **Nessuno ha ascoltato i suoni nel gioco:** sono solo misurati. Lo fa Manuel, giocando e da `/dev/sounds`.
- **La prova della fase:** delle 25 regole che si giudicano a occhio (`by-eye.json`, le elenca `npm run rules:missing -- --phase 1`) 19 vanno; sei le decide Manuel, giocando: AS-11, AS-13, AS-14, AS-47, AS-113 e AS-118.
- **Le misure in Helium** ci sono, con 400 persone finte e con il gioco vero ([negozio-3d.md](tecnica/negozio-3d.md), 9). Manca l'isolato con 1.500 arredi (CO-109).

**Le regole.** Tutte le 578 della fase hanno la loro prova, o stanno fra quelle che si guardano a occhio. Gli esempi dei capitoli hanno tutti la loro prova, o la fase in cui arrivano.

## Come si guarda

- **La vetrina** è il gioco intero su questo Mac: http://localhost:3060. `npm run showcase`, in `.worktrees/merge`, la accende se è spenta, oppure la rifà con ciò che c'è nel ramo adesso.
- **Il primo giorno, senza accesso:** `/dev/ui/shop?rules=real&world=real`. Con `&game=` si parte da una partita pronta: `first-day`, `first-furniture`, `first-delivery`, `first-bags`, `first-fridge`, `first-line`, `tenth-day`, `full-plan`. Per guardare i conti: `tenth-day`, con dieci giorni di movimenti. Per vedere subito uno scontrino: `first-line`, con tre clienti già in fila, un clic sulla cassa e «Servi».
- **Un negozio già arredato, con i clienti finti:** `/dev/ui/shop?world=real`. Qui le regole sono finte: serve a guardare, non a provare.
- **Le pagine di prova:** `/dev/ui` (i pezzi delle schermate), `/dev/entry` (menu e accesso), `/dev/style` (persone, arredi e confezioni), `/dev/style/pictures` (le immagini degli arredi), `/dev/sounds` (i suoni), `/dev/ready/first-day` (una partita pronta, dall'alto), `/dev/load-test` (la scena di carico).
- **Le prove:** `npm run verify`, da due a sei minuti; nel browser `npm run test:game`; partite a caso `npm run test:random`. `verify` e le prove nel browser non si lanciano insieme: usano la stessa porta.

## Difetti aperti

- **Le partite salvate prima della sedicesima unione non si aprono:** nello stato manca la fila alle casse (`lines`). Il gioco lo dice («La versione nuova non apre questa partita. È al sicuro: riprova più avanti.») e la copia non si perde.
  - **Quelle fatte dopo si devono aprire sempre:** dal 27 dicembre ogni cambiamento dello stato porta la sua conversione ([salvataggi.md](tecnica/salvataggi.md), 3). Il formato adesso è il 4. Le partite dei formati 1, 2, 3 e 4 sono in `tests/saves/`, e `tests/rules/old-saves.test.ts` le riapre tutte a ogni `verify`. La stessa prova si ferma se cambiano le misure di un arredo, o i pezzi per collo e l'ingombro di un prodotto.
- **Una prova nel browser da rifare:** SC-54, in `tests/ui/cards.game.ts`, misura le distanze mentre la scheda si sta ancora disponendo. Con il Mac carico può cadere, da sola passa. Nei giri interi della ventitreesima e della ventiquattresima è passata sempre.
- **Con il Mac molto carico** qualche prova nel browser può scadere: prima di crederle si rifà da sola. Le ultime: in `tests/ui/walls.game.ts` SC-E11; in `tests/ui/game-screen.game.ts` e in `tests/world/graphics-card.game.ts` quelle della scheda grafica che torna libera.
- **Chi rifornisce ha un piede per aria** quando si allunga: è il gesto disegnato in Blender (`take_…`), non un errore di calcolo. Si cambia solo se a Manuel non piace.
- **Chi cammina verso il suo posto** attraversa ancora per circa mezzo secondo chi è fermo o in fila (decisione 77); oltre una decina di persone nella stessa casella ci si tocca di nuovo.
- **Mai provati:** l'immagine Docker sul mini PC, e Firefox, Safari e Windows, che guarda Manuel alla fine (decisione 60).

## Per riprendere

**Le finestre nuove sono nel gioco.** Il modello resta [finestre/STILE-E.md](finestre/STILE-E.md), i pezzi pronti sono in [finestre/MATTONI.md](finestre/MATTONI.md).

**Si comincia dal «Prossimo giro»**, qui sopra.

1. Si leggono questa pagina, [DECISIONI.md](DECISIONI.md) e [COME-SI-LAVORA.md](COME-SI-LAVORA.md). Il percorso intero di prova, dalla registrazione al primo scontrino, è `tests/journey.game.ts`.
2. Dentro `first-store` c'è tutto fino alla ventisettesima unione, con tutte le finestre della fase 1 sui disegni approvati.
   - **Rami che non servono più,** perché sono già dentro: `first-store-ui-bricks`, `first-store-ui-cards`, `first-store-ui-tablet`, `first-store-ui-pages`, `first-store-ui-test-a`, `first-store-ui-test-b`, `first-store-ui-test-c`, `first-store-ui-test-d`, `first-store-finish`, `first-store-missing-rules`, `first-store-hard-cases`, quelli della ventitreesima, e gli otto della ventiseiesima: `first-store-new-choices`, `first-store-account-check` (con dentro `first-store-account-games` e `first-store-account-net`), `first-store-last-tablet`, `first-store-new-sounds`, `first-store-new-entry`, `first-store-last-cards`, `first-store-outside-view`, `first-store-examples`; e i quattro della ventisettesima: `first-store-last-touches`, `first-store-awkward-cases`, `first-store-player-windows`, `first-store-player-view`.
   - **Non serve più** nemmeno `first-store-world-pending`: le sue due prove dei cartellini sono dentro, il resto non si unisce.
3. **Che cosa resta delle decisioni 70-81:**
   - **I due pezzi interni della decisione 80**, divisorio con finestra e ingresso interno a due ante, sono nel catalogo ma sono della fase 2.
   - **Niente da costruire per la decisione 73:** si controlla solo che «Ordina» non dica a quanto si vende, e che nessuna pagina dica quanti accettano un prezzo.
4. Dopo ogni unione: `npm run verify`, `npm run test:random` (trova ciò che `verify` non vede), le prove nel browser dei pezzi toccati, la vetrina nuova e questa pagina.
