# A che punto siamo

**Fermi dal pomeriggio del 26 dicembre 2026**, per scelta di Manuel: si riparte quando lo dice lui. Questa pagina la aggiorna chi unisce, a ogni unione.

- **Il gioco in vetrina** è quello della sedicesima unione, `87388a5`. È acceso su http://localhost:3060 ed è rimasto quello apposta, perché Manuel ci può giocare.
- **Il ramo `first-store`** è avanti di un'unione, la diciassettesima: aggiunge i salvataggi più robusti, due ritocchi nel negozio 3D e le pagine dei conti, che per ora stanno solo in una pagina di prova. Passano `verify`, le partite a caso e, nel browser, il percorso intero e i pezzi toccati. Alla ripresa si riparte da lì.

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
- **Arredare.** Comprare un arredo, vederlo arrivare, montarlo, spostarlo, venderlo.
- **La merce.** Dare un prodotto a ogni ripiano e a ogni modulo del magazzino, riempire il carrello, pagare, vedere il camion che arriva e scarica. Poi «Porta in magazzino», «Rifornisci», «Riporta in magazzino».
- **Vendere.** Con una cassa montata e almeno una busta si preme «Apri ora», nella barra in alto. I clienti arrivano dal marciapiede, prendono ciò che serve e si mettono in fila. Con «Servi», nella scheda della cassa, pagano: salgono i soldi e l'esperienza, e scende una busta.
- **Capire che cosa succede.** Gli avvisi con la campana; una scheda per ogni arredo, cliente, cassa, per lo scarico, per il camion e per il proprietario; una pagina per ogni prodotto; i cartellini del prezzo.
- **Non perdere niente.** La partita si salva da sola. Dalle impostazioni, in «Partita», si salva a mano negli slot 2 e 3, si ricarica e si esce.

## Che cosa manca

- **Giro 2:** «Portami lì» (SC-161); in «Magazzino», passare dai prodotti agli scaffali con i loro moduli (SC-81).
- **Giro 3, i conti:** «Prezzi», «Registro» e «Conto» (SC-82, SC-86, SC-89) sono disegnati in `/dev/finance`, con le regole finte. Manca il loro posto nel tablet vero. Le regole per cambiare un prezzo (`price.set`, SO-03…05) sono a metà, nel ramo `first-store-prices`.
- **Giro 3, il resto:** scegliere gli orari (SC-135); saltare alla prossima apertura (PA-76…85); come si vede un livello nuovo (AS-106); aperto o chiuso sulla porta (AS-49); i suoni; le tre proposte per il logo (AS-133).
- **Giro 4:** cambiare i pezzi di muro, «Dipingi», le prove con 400 persone, i conflitti fra due computer, il manuale, il resto delle impostazioni.

**Le regole senza prova.** Su 572, `npm run rules:missing -- --phase 1` ne elenca 144, giro per giro e con chi le fa. Il numero è un po' più alto del vero: lo script guarda solo i codici in testa al nome della prova, e 14 di queste hanno il codice in un altro punto, quasi sempre in fondo fra parentesi. Alla ripresa, dove la prova copre davvero la regola, il codice va spostato in testa. Mancano anche 115 esempi dei capitoli.

## Come si guarda

- **La vetrina** è il gioco intero su questo Mac: http://localhost:3060. `npm run showcase`, in `.worktrees/merge`, la accende se è spenta, oppure la rifà con ciò che c'è nel ramo adesso.
- **Il primo giorno, senza accesso:** `/dev/ui/shop?rules=real&world=real`. Con `&game=` si parte da una partita pronta: `first-day`, `first-furniture`, `first-delivery`, `first-bags`, `first-fridge`, `first-line`, `full-plan`. Per vedere subito uno scontrino: `first-line`, con tre clienti già in fila, un clic sulla cassa e «Servi».
- **Un negozio già arredato, con i clienti finti:** `/dev/ui/shop?world=real`. Qui le regole sono finte: serve a guardare, non a provare.
- **Le pagine di prova:** `/dev/ui` (i pezzi delle schermate), `/dev/entry` (menu e accesso), `/dev/style` (persone, arredi e confezioni), `/dev/style/pictures` (le immagini degli arredi), `/dev/ready/first-day` (una partita pronta, dall'alto), `/dev/load-test` (la scena di carico). `/dev/finance` (i conti) c'è solo dalla diciassettesima.
- **Le prove:** `npm run verify`, da due a sei minuti; nel browser `npm run test:game`; partite a caso `npm run test:random`. `verify` e le prove nel browser non si lanciano insieme: usano la stessa porta.

## Difetti aperti

- **«Paga» e poi subito Esc:** se il tablet si chiude prima che arrivi la risposta, si riapre da solo su «Ordini inviati». Si paga una volta sola. Con il Mac libero capita solo entro un centesimo di secondo, con il Mac carico più facilmente. È in `src/ui/tablet/products/cart.tsx`, dopo il pagamento.
- **Le partite salvate prima della sedicesima non si aprono più:** nello stato adesso c'è la fila alle casse (`lines`), e in quelle manca. Il gioco lo dice («La versione nuova non apre questa partita. È al sicuro: riprova più avanti.») e la copia non si perde, ma il formato è rimasto il numero 1. Finché la fase è in costruzione va bene così; prima di andare online ogni cambio vuole il suo numero e la sua conversione (`src/rules/saves/pack.ts`). I minuti e i prezzi del catalogo invece si possono cambiare: dalla diciassettesima le partite di prima si aprono lo stesso.
  - Quelle giocate nella vetrina di adesso si aprono anche con la diciassettesima: controllato con le regole sole, 1.728 salvataggi in momenti diversi della giornata.
  - **Con i prezzi non si apriranno più:** `first-store-prices` aggiunge una voce allo stato (`money.prices`). Se Manuel ha una partita da tenere, prima di unirlo si scrive la conversione.
- **«Magazzino» è lento con cento scaffali:** circa 300 ms invece di 20, perché per ogni modulo rifà il conto delle consegne in viaggio (ME-33). È segnato `todo` in `tests/rules/pages.limits.ts`.
- **Con il Mac molto carico** qualche prova nel browser può scadere: prima di crederle si rifà da sola.
- **Non provati dopo la diciassettesima unione:** `npm run test:game` intero, solo i pezzi toccati, e `npm run verify:image`. Mai provati: l'immagine Docker sul mini PC, e Firefox, Safari e Windows, che guarda Manuel alla fine (decisione 60).

## Per riprendere

1. Si leggono questa pagina, [DECISIONI.md](DECISIONI.md) e [COME-SI-LAVORA.md](COME-SI-LAVORA.md). Il percorso intero di prova, dalla registrazione al primo scontrino, è `tests/journey.game.ts`.
2. Tutto il lavoro finito è dentro `first-store`. Resta fuori un ramo solo, lasciato a metà: `first-store-prices` (`7c6f617`, su GitHub), le regole dei prezzi. È indietro di qualche unione, e va in conflitto in quattro file: `src/rules/check.ts`, `src/rules/game.ts`, `src/rules/saves/state-shape.ts` e `tests/rules/pages.test.ts`. Per sapere se un altro ramo ha qualcosa in più: `git log --no-merges first-store..<ramo>`.
3. La vetrina nuova, con `npm run showcase`, quando Manuel non sta giocando su quella accesa.
4. Il lavoro ricomincia dalle cose piccole del giro 2 e da ciò che manca al giro 3. Dopo ogni unione: `npm run verify`, le prove nel browser dei pezzi toccati, la vetrina nuova e questa pagina.
