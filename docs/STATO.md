# A che punto siamo

**Ripresi il 30 dicembre 2026 alle 22:10**, con il via di Manuel, dopo che ha scelto i suoni, il logo e gli ultimi disegni. Questa pagina la aggiorna chi unisce, a ogni unione.

- **La vetrina** è la ventisettesima unione, `cdef7905`, su http://localhost:3060. In più ha le correzioni nate da una partita di prova di tre giorni (31 dicembre): «Servi» che finisce da solo a negozio chiuso e vuoto, gli avvisi che aspettano il primo «Apri ora», il muro che non sfarfalla più quando si gira la vista, le persone che non stanno più una dentro l'altra, quanti pezzi tiene un arredo già in «Costruisci», «Il computer fa fatica», e un pezzo di muro caro che si può prendere quando basta la differenza. Passano `verify` e le partite a caso (45). Il giro intero nel browser, una volta sola: 442 prove su 460. Delle 18 cadute, 16 erano prove da aggiornare alle regole nuove, e due, quelle della scheda grafica che torna libera, da sole passano. Rilanciati da soli, i loro file passano tutti. Le quattro partite di Manuel, dei formati 2, 3 e 4, si aprono su una copia del database, vanno avanti di un'ora, si salvano e si riaprono uguali.
- **Il ramo `first-store`** in più ha solo questa pagina.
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
| Prova della fase, poi Manuel gioca | da fare; il logo l'ha già scelto (decisione 91) |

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

1. Si leggono questa pagina, [DECISIONI.md](DECISIONI.md) e [COME-SI-LAVORA.md](COME-SI-LAVORA.md). Il percorso intero di prova, dalla registrazione al primo scontrino, è `tests/journey.game.ts`.
2. Dentro `first-store` c'è tutto fino alla ventisettesima unione, con tutte le finestre della fase 1 sui disegni approvati.
   - **Rami che non servono più,** perché sono già dentro: `first-store-ui-bricks`, `first-store-ui-cards`, `first-store-ui-tablet`, `first-store-ui-pages`, `first-store-ui-test-a`, `first-store-ui-test-b`, `first-store-ui-test-c`, `first-store-ui-test-d`, `first-store-finish`, `first-store-missing-rules`, `first-store-hard-cases`, quelli della ventitreesima, e gli otto della ventiseiesima: `first-store-new-choices`, `first-store-account-check` (con dentro `first-store-account-games` e `first-store-account-net`), `first-store-last-tablet`, `first-store-new-sounds`, `first-store-new-entry`, `first-store-last-cards`, `first-store-outside-view`, `first-store-examples`; e i quattro della ventisettesima: `first-store-last-touches`, `first-store-awkward-cases`, `first-store-player-windows`, `first-store-player-view`.
   - **Non serve più** nemmeno `first-store-world-pending`: le sue due prove dei cartellini sono dentro, il resto non si unisce.
3. **Che cosa resta delle decisioni 70-81:**
   - **I due pezzi interni della decisione 80**, divisorio con finestra e ingresso interno a due ante, sono nel catalogo ma sono della fase 2.
   - **Niente da costruire per la decisione 73:** si controlla solo che «Ordina» non dica a quanto si vende, e che nessuna pagina dica quanti accettano un prezzo.
4. Dopo ogni unione: `npm run verify`, `npm run test:random` (trova ciò che `verify` non vede), le prove nel browser dei pezzi toccati, la vetrina nuova e questa pagina.
