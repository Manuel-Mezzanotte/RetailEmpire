# A che punto siamo

**In pausa dalla sera del 27 dicembre 2026**, per scelta di Manuel: si riprende quando lo dice lui. Questa pagina la aggiorna chi unisce, a ogni unione.

- **La vetrina** è la ventesima unione, `b482034`, su http://localhost:3060: Manuel ci gioca. Passano `verify`, le partite a caso e 302 prove nel browser su 303: quella che cade è fra i difetti aperti. Le partite salvate con le due vetrine di prima si aprono.
- **Il ramo `first-store`** in più ha solo documenti: questa pagina e le decisioni 70-77, prese il 27 dicembre.
- **L'immagine Docker** (`npm run verify:image`) l'ultima volta è passata sulla diciottesima, `f0c0421`.

**Fase 1, «Il primo negozio»**, cominciata il 25 dicembre 2026 con l'ok di Manuel.

| Passo | Stato |
|---|---|
| Basi, sei sottoagenti insieme ([TECNICA.md](TECNICA.md), 13) | fatte |
| Sosta sullo stile (AS-11…13) | scelto: persone «Giocattolo», arredi e colori «Morbida» (decisioni 61 e 62) |
| Giro 1, il negozio vuoto | fatto |
| Giro 2, la merce | si gioca dall'inizio alla fine; restano le cose piccole scritte sotto |
| **Giro 3, il primo scontrino** | a metà: i clienti entrano, fanno la fila e pagano |
| Giro 4, si riprende e si abbellisce | da cominciare |
| Prova della fase, poi Manuel gioca e sceglie il logo | da fare |

## Che cosa si può già fare

- **Entrare.** Registrarsi, accedere, creare una partita con nome, simbolo, colori e proprietario.
- **Arredare.** Comprare un arredo, vederlo arrivare, montarlo, spostarlo, venderlo. Con un arredo in mano si vedono le caselle da tenere libere, e in rosso quelle che non lo sono.
- **La merce.** Dare un prodotto a ogni ripiano e a ogni modulo del magazzino, riempire il carrello, pagare, vedere il camion che arriva e scarica. Poi «Porta in magazzino», «Rifornisci», «Riporta in magazzino».
- **Vendere.** Con una cassa montata e almeno una busta si preme «Apri ora», nella barra in alto. I clienti arrivano dal marciapiede, prendono ciò che serve e si mettono in fila. Con «Servi», nella scheda della cassa, pagano: salgono i soldi e l'esperienza, e scende una busta.
- **Capire che cosa succede.** Gli avvisi con la campana; un'icona sopra gli arredi che hanno bisogno di qualcosa; una targa accesa accanto alla porta, che dice se il negozio è aperto, in chiusura o chiuso; una scheda per ogni arredo, cassa, per lo scarico, per il camion e per il proprietario; quella di un cliente, con il suo inventario e quanto ha speso finora; una pagina per ogni prodotto; i cartellini del prezzo.
- **I conti e i prezzi.** «Finanze», nella barra in basso: il conto di ogni giorno e il registro di ogni movimento. In «Prodotti», la pagina «Prezzi»: si cambia il prezzo di ogni prodotto, e il cartellino sullo scaffale lo segue.
- **Non perdere niente.** La partita si salva da sola. Dalle impostazioni, in «Partita», si salva a mano negli slot 2 e 3, si ricarica e si esce.

## Che cosa manca

- **Giro 2:** in «Magazzino», passare dai prodotti agli scaffali con i loro moduli (SC-81), in un ramo.
- **Giro 3, il resto:** scegliere gli orari (SC-135), saltare alla prossima apertura (PA-76…85) e quanto valgono le vendite perse, pronti nei rami; come si vede un livello nuovo (AS-106); i suoni, cominciati; le tre proposte per il logo (AS-133).
- **Giro 4:** cambiare i pezzi di muro, «Dipingi», le prove con 400 persone, i conflitti fra due computer, il manuale, il resto delle impostazioni.

**Le regole senza prova.** Su 578, `npm run rules:missing -- --phase 1` ne elenca 139, giro per giro e con chi le fa. Il numero è un po' più alto del vero: lo script guarda solo i codici in testa al nome della prova, e alcune di queste hanno il codice in un altro punto, quasi sempre in fondo fra parentesi. Dove la prova copre davvero la regola, il codice va spostato in testa. Mancano anche 113 esempi dei capitoli.

## Come si guarda

- **La vetrina** è il gioco intero su questo Mac: http://localhost:3060. `npm run showcase`, in `.worktrees/merge`, la accende se è spenta, oppure la rifà con ciò che c'è nel ramo adesso.
- **Il primo giorno, senza accesso:** `/dev/ui/shop?rules=real&world=real`. Con `&game=` si parte da una partita pronta: `first-day`, `first-furniture`, `first-delivery`, `first-bags`, `first-fridge`, `first-line`, `tenth-day`, `full-plan`. Per guardare i conti: `tenth-day`, con dieci giorni di movimenti. Per vedere subito uno scontrino: `first-line`, con tre clienti già in fila, un clic sulla cassa e «Servi».
- **Un negozio già arredato, con i clienti finti:** `/dev/ui/shop?world=real`. Qui le regole sono finte: serve a guardare, non a provare.
- **Le pagine di prova:** `/dev/ui` (i pezzi delle schermate), `/dev/entry` (menu e accesso), `/dev/style` (persone, arredi e confezioni), `/dev/style/pictures` (le immagini degli arredi), `/dev/ready/first-day` (una partita pronta, dall'alto), `/dev/load-test` (la scena di carico).
- **Le prove:** `npm run verify`, da due a sei minuti; nel browser `npm run test:game`; partite a caso `npm run test:random`. `verify` e le prove nel browser non si lanciano insieme: usano la stessa porta.

## Difetti aperti

- **Le partite salvate prima della sedicesima unione non si aprono:** nello stato manca la fila alle casse (`lines`). Il gioco lo dice («La versione nuova non apre questa partita. È al sicuro: riprova più avanti.») e la copia non si perde.
  - **Quelle fatte dopo si devono aprire sempre:** dal 27 dicembre ogni cambiamento dello stato porta la sua conversione ([salvataggi.md](tecnica/salvataggi.md), 3). Il formato adesso è il 2. Le partite dei formati 1 e 2 sono in `tests/saves/`, e `tests/rules/old-saves.test.ts` le riapre tutte a ogni `verify`. La stessa prova si ferma se cambiano le misure di un arredo, o i pezzi per collo e l'ingombro di un prodotto.
- **«Magazzino» è lento con cento scaffali:** circa 300 ms invece di 20, perché per ogni modulo rifà il conto delle consegne in viaggio (ME-33). È segnato `todo` in `tests/rules/pages.limits.ts`.
- **Una prova nel browser corre troppo:** «se il sito non manda il codice del negozio 3D…», in `tests/ui/game-screen.game.ts`, legge lo stato prima che sia cambiato. Il gioco è a posto: aspettando «scarico 0» prima di mandare avanti l'orologio passa. La corregge chi ha il file.
- **Un negozio senza buste può non finire di chiudere:** chi è in fila aspetta (CL-160), e senza soldi, o con lo scarico pieno, può restare così per sempre. La regola adesso c'è, è ME-113, ed è da costruire; due prove rosse sono in `first-store-stranded`.
- **Con il Mac molto carico** qualche prova nel browser può scadere: prima di crederle si rifà da sola.
- **Mai provati:** l'immagine Docker sul mini PC, e Firefox, Safari e Windows, che guarda Manuel alla fine (decisione 60).

## Per riprendere

1. Si leggono questa pagina, [DECISIONI.md](DECISIONI.md) e [COME-SI-LAVORA.md](COME-SI-LAVORA.md). Il percorso intero di prova, dalla registrazione al primo scontrino, è `tests/journey.game.ts`.
2. Dentro `first-store` c'è tutto fino alla ventesima unione. **La ventunesima non è cominciata:** la prendono questi rami, dal commit scritto qui o da uno più nuovo, se chi lo ha fatto dice che è verde.
   - `first-store-docs` (e2fa1b4), il salto alla prossima apertura; `first-store-app` (c3082e6), le sue schermate e gli orari.
   - `first-store-core` (1fae93d), i clienti, il formato 3 dei salvataggi e la scheda dello scaffale; dopo si lancia `npm run saves:freeze`.
   - `first-store-account-statement` (1b45269), le vendite perse nel «Conto».
   - `first-store-cards` (fa9707f), le schede; `first-store-world` (d94380a), il muro puntato e le porte.
   - `first-store-scene`, le pareti dipinte: aspetta il commit che scioglie i conflitti.
   - Nella ventiduesima: i muri in «Costruisci», in `first-store-core` da 2748036 in poi. A metà, da non unire: `first-store-account-net` e `first-store-world-pending`.
3. **Deciso e da costruire** (decisioni 70-77). I documenti lo dicono già, il codice non ancora:
   - **Il collo di buste che si ordina sempre**, e l'avviso che non manda a un ordine rifiutato (ME-113, SO-14, CL-160, SC-131): T1, nella copia `rules`. Quando i sei posti dello scarico sono pieni il collo va in un settimo posto, accanto agli altri (ME-43): lo disegna Negozio 3D. Se cambia lo stato salvato, serve la sua conversione.
   - **Due pezzi uguali e liste da uno a tre articoli** (CL-12): Cuore, con i conti di W2 in `.bozze/fase-1/rapporti/primo-giorno.md`. Poi si rifà la simulazione: i numeri di CL-12, di SO-71 e la tabella di SO-07.
   - **«Venduti negli ultimi sette giorni»** (SC-84): Cuore per il dato, Barre per la pagina.
   - **La lista dei lavori del proprietario** (decisione 75: PA-32, PA-33, PA-34, PA-128, PA-129, ME-65, SC-231). Cuore: le regole, i due comandi, la pagina `tasks` e, se serve, la conversione dello stato ([regole.md](tecnica/regole.md), 10; [formati.md](tecnica/formati.md), 6). Barre: la lista sullo schermo, con i segni dei lavori, e i pulsanti «In lista». Modelli non ha niente da fare: le figurine sono le miniature che ci sono già. Cambia la prova «PA-32: un incarico nuovo prende il posto di quello in corso», in `tests/rules/build.test.ts`, e il quaderno `tests/rules/by-hand-work.ts`.
   - **I clienti girano intorno alle casse** (decisione 76: CL-161, PA-116). Cuore, in `src/rules/plan/roads.ts` ([regole.md](tecnica/regole.md), 8). Si rimisura il tempo di una mappa.
   - **Le persone si attraversano, e allo scaffale prendono tutti insieme** (decisione 77: CL-60, CL-78, CL-91, ME-05, AS-145). Fra loro lo fanno già: resta il posto davanti ai ripiani. Cuore toglie la prenotazione e l'attesa (`customers/shopping.ts`), con la conversione dello stato ([regole.md](tecnica/regole.md), 9; [formati.md](tecnica/formati.md), 4); cambiano le prove di CL-60 in `tests/rules/shopping.test.ts` e il controllo in `possible.ts`. Negozio 3D disegna un po' sparso chi è fermo davanti allo stesso ripiano, e lascia fermo chi è in fila ([negozio-3d.md](tecnica/negozio-3d.md), 7.7).
   - **Dopo la 76 e la 77 si rifà la simulazione**, una volta sola, insieme a quella di CL-12: si cammina un po' di più e ai ripiani non si aspetta.
   - **Niente da costruire per la decisione 73:** si controlla solo che «Ordina» non dica a quanto si vende, e che nessuna pagina dica quanti accettano un prezzo.
4. Dopo ogni unione: `npm run verify`, `npm run test:random` (trova ciò che `verify` non vede), le prove nel browser dei pezzi toccati, la vetrina nuova e questa pagina.
