# A che punto siamo

**Ripresi il 28 dicembre 2026 alle 14:40**, con il via di Manuel, dopo la pausa della sera prima. Questa pagina la aggiorna chi unisce, a ogni unione.

- **La vetrina** è la ventiduesima unione, `f202b8b`, su http://localhost:3060: Manuel ci gioca. Passano `verify`, le partite a caso e 363 prove nel browser su 364: quella che cade è fra i difetti aperti. Le partite salvate con le vetrine di prima si aprono.
- **Il ramo `first-store`** in più ha solo questa pagina.
- **L'immagine Docker** passa le sue verifiche (`npm run verify:image`) su `f202b8b`.

**Fase 1, «Il primo negozio»**, cominciata il 25 dicembre 2026 con l'ok di Manuel.

| Passo | Stato |
|---|---|
| Basi, sei sottoagenti insieme ([TECNICA.md](TECNICA.md), 13) | fatte |
| Sosta sullo stile (AS-11…13) | scelto: persone «Giocattolo», arredi e colori «Morbida» (decisioni 61 e 62) |
| Giro 1, il negozio vuoto | fatto |
| Giro 2, la merce | si gioca dall'inizio alla fine |
| **Giro 3, il primo scontrino** | si gioca: i clienti entrano, fanno la fila e pagano; restano le cose piccole scritte sotto |
| Giro 4, si riprende e si abbellisce | cominciato: muri, pennello, insegna, manuale e suoni |
| Prova della fase, poi Manuel gioca | da fare; il logo l'ha già scelto (decisione 78) |

## Che cosa si può già fare

- **Entrare.** Registrarsi, accedere, creare una partita con nome, simbolo, colori e proprietario.
- **Arredare.** Comprare un arredo, vederlo arrivare, montarlo, spostarlo, venderlo. Con un arredo in mano si vedono le caselle da tenere libere, e in rosso quelle che non lo sono.
- **Rifare la facciata e dipingere.** In «Costruisci», sotto «Strutture»: muro con finestra, vetrata, finestra grande e ingresso si scelgono dalla barra in basso e si mettono un pezzo per clic. Togliendoli torna l'80%. «Dipingi» colora muri e pavimenti, con l'anteprima prima di «Applica». Cliccando un muro o l'insegna si apre la loro scheda.
- **La lista dei lavori.** Più lavori si cliccano uno dietro l'altro, fino a dieci in attesa: il proprietario li fa in ordine. Le figurine sopra la barra in basso si trascinano, si tolgono con la ✕, e un clic lo fa subito.
- **La merce.** Dare un prodotto a ogni ripiano e a ogni modulo del magazzino, riempire il carrello, pagare, vedere il camion che arriva e scarica. Poi «Porta in magazzino», «Rifornisci», «Riporta in magazzino». In «Magazzino» si passa dai prodotti agli scaffali del retro. Un collo di buste si può ordinare sempre, anche senza soldi e con lo scarico pieno.
- **Vendere.** Con una cassa montata e almeno una busta si preme «Apri ora», nella barra in alto. I clienti arrivano dal marciapiede, prendono ciò che serve e si mettono in fila. Con «Servi», nella scheda della cassa, pagano: salgono i soldi e l'esperienza, e scende una busta.
- **Capire che cosa succede.** Gli avvisi con la campana; un'icona sopra gli arredi che hanno bisogno di qualcosa; una targa accesa accanto alla porta, che dice se il negozio è aperto, in chiusura o chiuso; una scheda per ogni arredo, cassa, per lo scarico, per il camion e per il proprietario; quella di un cliente, con il suo inventario e quanto ha speso finora; una pagina per ogni prodotto; i cartellini del prezzo.
- **I conti e i prezzi.** «Finanze», nella barra in basso: il conto di ogni giorno, con quanto valevano le vendite perse e com'era il negozio in quel momento, e il registro di ogni movimento. In «Prodotti», la pagina «Prezzi»: si cambia il prezzo di ogni prodotto, e il cartellino sullo scaffale lo segue.
- **Gli orari e la notte.** Da «Aperto», nella barra in alto: gli orari giorno per giorno, e il salto alla prossima apertura con il riassunto di ciò che è successo.
- **Non perdere niente.** La partita si salva da sola. Dalle impostazioni, in «Partita», si salva a mano negli slot 2 e 3, si ricarica e si esce.
- **Il manuale.** Si apre con H o con il punto di domanda, e si cerca dentro.

## Che cosa manca

- **Le finestre nuove:** Manuel ha scelto lo stile «Giocattolo a tessere» e le finestre di oggi si rifanno tutte (decisioni 85, 86 e 87). I disegni e le regole sono in [finestre/STILE-E.md](finestre/STILE-E.md), il lavoro diviso in pezzi in [fasi/fase-1.md](fasi/fase-1.md), 5. Nel gioco non è ancora cominciato niente.
- **I suoni:** Manuel li ha scelti tutti (decisioni 82, 84 e 88). Quelli calcolati, con il mixer e i volumi, sono nel ramo `first-store-sounds` e si ascoltano in `/dev/sounds`; nel gioco non ci sono ancora. I sette già fatti da altri li scarica lui a mano, dalle pagine scritte in AS-109: finché i file non arrivano restano quelli calcolati. Manca anche la pagina dei volumi (SC-155).
- **Giro 4:** il resto delle impostazioni, le prove con 400 persone nel gioco vero (la scena di carico c'è), i conflitti fra due computer, le voci del manuale che mancano.

**Le regole senza prova.** Su 578, `npm run rules:missing -- --phase 1` ne elenca 50, giro per giro e con chi le fa. Il numero è un po' più alto del vero: lo script guarda solo i codici in testa al nome della prova, e alcune di queste hanno il codice in un altro punto, quasi sempre in fondo fra parentesi. Dove la prova copre davvero la regola, il codice va spostato in testa. Mancano anche 110 esempi dei capitoli.

## Come si guarda

- **La vetrina** è il gioco intero su questo Mac: http://localhost:3060. `npm run showcase`, in `.worktrees/merge`, la accende se è spenta, oppure la rifà con ciò che c'è nel ramo adesso.
- **Il primo giorno, senza accesso:** `/dev/ui/shop?rules=real&world=real`. Con `&game=` si parte da una partita pronta: `first-day`, `first-furniture`, `first-delivery`, `first-bags`, `first-fridge`, `first-line`, `tenth-day`, `full-plan`. Per guardare i conti: `tenth-day`, con dieci giorni di movimenti. Per vedere subito uno scontrino: `first-line`, con tre clienti già in fila, un clic sulla cassa e «Servi».
- **Un negozio già arredato, con i clienti finti:** `/dev/ui/shop?world=real`. Qui le regole sono finte: serve a guardare, non a provare.
- **Le pagine di prova:** `/dev/ui` (i pezzi delle schermate), `/dev/entry` (menu e accesso), `/dev/style` (persone, arredi e confezioni), `/dev/style/pictures` (le immagini degli arredi), `/dev/sounds` (i suoni), `/dev/ready/first-day` (una partita pronta, dall'alto), `/dev/load-test` (la scena di carico).
- **Le prove:** `npm run verify`, da due a sei minuti; nel browser `npm run test:game`; partite a caso `npm run test:random`. `verify` e le prove nel browser non si lanciano insieme: usano la stessa porta.

## Difetti aperti

- **Le partite salvate prima della sedicesima unione non si aprono:** nello stato manca la fila alle casse (`lines`). Il gioco lo dice («La versione nuova non apre questa partita. È al sicuro: riprova più avanti.») e la copia non si perde.
  - **Quelle fatte dopo si devono aprire sempre:** dal 27 dicembre ogni cambiamento dello stato porta la sua conversione ([salvataggi.md](tecnica/salvataggi.md), 3). Il formato adesso è il 4. Le partite dei formati 1, 2, 3 e 4 sono in `tests/saves/`, e `tests/rules/old-saves.test.ts` le riapre tutte a ogni `verify`. La stessa prova si ferma se cambiano le misure di un arredo, o i pezzi per collo e l'ingombro di un prodotto.
- **Spazio durante il salto della notte:** premuto proprio mentre il salto finisce, dopo il tempo corre invece di restare in pausa. In `src/ui/game/controls.ts` `pause` non guarda se si sta saltando. Lo corregge Barre, come primo pezzo; la prova che lo trova è SC-136, in `tests/ui/opening.game.ts`.
- **Una prova nel browser da rifare:** SC-54, in `tests/ui/cards.game.ts`, misura le distanze mentre la scheda si sta ancora disponendo. Con il Mac carico cade, da sola passa.
- **Con il Mac molto carico** qualche prova nel browser può scadere: prima di crederle si rifà da sola.
- **Mai provati:** l'immagine Docker sul mini PC, e Firefox, Safari e Windows, che guarda Manuel alla fine (decisione 60).

## Per riprendere

**La prossima ripresa comincia dalle finestre.** Chi ne stava costruendo una si ferma, legge [finestre/STILE-E.md](finestre/STILE-E.md) e riparte da [fasi/fase-1.md](fasi/fase-1.md), 5: prima i mattoni comuni, poi tre pezzi insieme.

1. Si leggono questa pagina, [DECISIONI.md](DECISIONI.md) e [COME-SI-LAVORA.md](COME-SI-LAVORA.md). Il percorso intero di prova, dalla registrazione al primo scontrino, è `tests/journey.game.ts`.
2. Dentro `first-store` c'è tutto fino alla ventiduesima unione. **Per la prossima:** i suoni nuovi (`first-store-sounds`, 89252b5) e le prove di `first-store-test-a` e `first-store-test-b`, che Prova A e Prova B rimettono prima in pari con la ventiduesima. A metà, da non unire finché chi li ha non dice che sono verdi: `first-store-account-net` e `first-store-world-pending`. `first-store-stranded` non serve più: il suo difetto è corretto.
3. **Che cosa resta delle decisioni 70-81:**
   - **I due pezzi interni della decisione 80**, divisorio con finestra e ingresso interno a due ante, sono nel catalogo ma sono della fase 2.
   - **Niente da costruire per la decisione 73:** si controlla solo che «Ordina» non dica a quanto si vende, e che nessuna pagina dica quanti accettano un prezzo.
4. Dopo ogni unione: `npm run verify`, `npm run test:random` (trova ciò che `verify` non vede), le prove nel browser dei pezzi toccati, la vetrina nuova e questa pagina.
