# A che punto siamo

**Fermi dal pomeriggio del 26 dicembre 2026**, per scelta di Manuel: si riparte quando lo dice lui. Questa pagina la aggiorna chi unisce, a ogni unione. L'ultima è la sedicesima, sul ramo `first-store`, con il gioco di `87388a5`.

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
- **Giro 3:** cambiare i prezzi (SC-82, SO-03…05); scegliere gli orari (SC-135); saltare alla prossima apertura (PA-76…85); il conto del giorno e il registro nel tablet (SC-86, SC-89); come si vede un livello nuovo (AS-106); aperto o chiuso sulla porta (AS-49); i suoni; le tre proposte per il logo (AS-133).
- **Giro 4:** cambiare i pezzi di muro, «Dipingi», le prove con 400 persone, i conflitti fra due computer, il manuale, il resto delle impostazioni.

**Le regole senza prova.** Su 572, `npm run rules:missing -- --phase 1` ne elenca 151, giro per giro e con chi le fa. Il numero è un po' più alto del vero: lo script guarda solo i codici in testa al nome della prova, e 16 di queste hanno il codice in un altro punto, quasi sempre in fondo fra parentesi. Alla ripresa, dove la prova copre davvero la regola, il codice va spostato in testa. Mancano anche 115 esempi dei capitoli.

## Come si guarda

- **La vetrina** è il gioco intero su questo Mac: http://localhost:3060. Se è spenta: `npm run showcase` in `.worktrees/merge`.
- **Il primo giorno, senza accesso:** `/dev/ui/shop?rules=real&world=real`. Con `&game=` si parte da una partita pronta: `first-day`, `first-furniture`, `first-delivery`, `first-bags`, `first-fridge`, `first-line`, `full-plan`. Per vedere subito uno scontrino: `first-line`, con tre clienti già in fila, e «Servi».
- **Un negozio già arredato, con i clienti finti:** `/dev/ui/shop?world=real`. Qui le regole sono finte: serve a guardare, non a provare.
- **Le pagine di prova:** `/dev/ui` (i pezzi delle schermate), `/dev/entry` (menu e accesso), `/dev/style` (persone, arredi e confezioni), `/dev/style/pictures` (le immagini degli arredi), `/dev/ready/first-day` (una partita pronta, dall'alto), `/dev/load-test` (la scena di carico).
- **Le prove:** `npm run verify`, da tre a sei minuti; nel browser `npm run test:game`; partite a caso `npm run test:random`. `verify` e le prove nel browser non si lanciano insieme: usano la stessa porta.

## Difetti aperti

- **«Paga» e poi subito Esc:** se il tablet si chiude prima che arrivi la risposta, si riapre da solo su «Ordini inviati». Si paga una volta sola. Con il Mac libero capita solo entro un centesimo di secondo, con il Mac carico più facilmente. È in `src/ui/tablet/products/cart.tsx`, dopo il pagamento.
- **Le partite salvate con una versione di prima possono non aprirsi.** Il gioco lo dice e la copia non si perde, ma il formato è rimasto il numero 1 anche se lo stato è cambiato. Finché la fase è in costruzione va bene così; prima di andare online ogni cambio vuole il suo numero e la sua conversione (`src/rules/saves/pack.ts`).
- **«Magazzino» è lento con cento scaffali:** circa 300 ms invece di 20, perché per ogni modulo rifà il conto delle consegne in viaggio (ME-33). È segnato `todo` in `tests/rules/pages.limits.ts`.
- **Una partita salvata quando un minuto del catalogo era diverso non si apre più.** Corretto in `first-store-core-minutes`, non ancora dentro.
- **Negozio 3D:** «+1,40 €» copre un pezzetto dello schermo della cassa, e chi si scosta per due persone insieme può finire contro gli scaffali. Corretti in `first-store-world`, non ancora dentro.
- **Con il Mac molto carico** qualche prova nel browser può scadere: prima di crederle si rifà da sola.
- **Non provati dopo la sedicesima unione:** `npm run test:game` intero, solo i pezzi toccati, e `npm run verify:image`. Mai provati: l'immagine Docker sul mini PC, e Firefox, Safari e Windows, che guarda Manuel alla fine (decisione 60).

## Per riprendere

1. Si leggono questa pagina, [DECISIONI.md](DECISIONI.md) e [COME-SI-LAVORA.md](COME-SI-LAVORA.md). Il percorso intero di prova, dalla registrazione al primo scontrino, è `tests/journey.game.ts`.
2. Si uniscono i rami che hanno lavoro non ancora dentro. Sono tutti su GitHub.

| Ramo | Commit | Che cosa porta |
|---|---|---|
| `first-store-core-minutes` | `26016aa` | una partita salvata quando un minuto del catalogo era diverso si apre lo stesso |
| `first-store-test-a` | `b10dac5` | la merce e i salvataggi confrontati con un secondo libro, scritto a mano |
| `first-store-world` | `eb409f0` | l'incasso parte più in alto, sopra la cassa |
| `first-store-account` | `dd1ad67` | «Prezzi», «Registro» e «Conto», con PA-86 |

3. Dopo ogni unione `npm run verify`, poi le prove nel browser dei pezzi toccati, poi la vetrina nuova.
4. Il lavoro ricomincia dalle cose piccole del giro 2 e da ciò che manca al giro 3.
