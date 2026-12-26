# A che punto siamo

**Fermi dal pomeriggio del 26 dicembre 2026**, per scelta di Manuel: si riparte quando lo dice lui. Questa pagina la aggiorna chi unisce, a ogni unione. L'ultima è la quindicesima, sul ramo `first-store`, con il gioco di `63ef262`.

**Fase 1, «Il primo negozio»**, cominciata il 25 dicembre 2026 con l'ok di Manuel.

| Passo | Stato |
|---|---|
| Basi, sei sottoagenti insieme ([TECNICA.md](TECNICA.md), 13) | fatte |
| Sosta sullo stile (AS-11…13) | scelto: persone «Giocattolo», arredi e colori «Morbida» (decisioni 61 e 62) |
| Giro 1, il negozio vuoto | fatto |
| **Giro 2, la merce** | si gioca dall'inizio alla fine; restano le cose piccole scritte sotto |
| **Giro 3, il primo scontrino** | cominciato: il negozio apre e chiude, ma non entra ancora nessuno |
| Giro 4, si riprende e si abbellisce | da cominciare |
| Prova della fase, poi Manuel gioca e sceglie il logo | da fare |

## Che cosa si può già fare

- **Entrare.** Registrarsi, accedere, creare una partita con nome, simbolo, colori e proprietario.
- **Arredare.** Comprare un arredo, vederlo arrivare, montarlo, spostarlo, venderlo.
- **La merce.** Dare un prodotto a ogni ripiano e a ogni modulo del magazzino, riempire il carrello, pagare, vedere il camion che arriva e scarica. Poi «Porta in magazzino», «Rifornisci», «Riporta in magazzino». Alle casse si riforniscono le buste.
- **Aprire e chiudere.** Dallo stato del negozio, nella barra in alto: servono una cassa montata e almeno una busta.
- **Capire che cosa succede.** Gli avvisi con la campana; una scheda per ogni arredo, per lo scarico, per il camion e per il proprietario; una pagina per ogni prodotto; i cartellini del prezzo.
- **Non perdere niente.** La partita si salva da sola. Dalle impostazioni, in «Partita», si salva a mano negli slot 2 e 3, si ricarica e si esce.

## Che cosa manca

- **Giro 2:** «Portami lì» (SC-161); in «Magazzino», passare dai prodotti agli scaffali con i loro moduli (SC-81).
- **Giro 3:** i clienti. Chi vorrebbe venire, con quale lista e come esce sono già scritti nelle regole (`src/rules/customers`), ma il gioco non li chiama ancora. Poi: servire alla cassa, cambiare i prezzi, saltare alla prossima apertura, il conto del giorno, i livelli, i suoni.
- **Giro 4:** cambiare i pezzi di muro, «Dipingi», le prove con 400 persone, i conflitti fra due computer, il manuale, il resto delle impostazioni.

**Le regole senza prova.** Su 572, `npm run rules:missing -- --phase 1` ne elenca 202, giro per giro e con chi le fa. Il numero è più alto del vero: lo script guarda solo i codici in testa al nome della prova, e 35 di queste hanno il codice in un altro punto, quasi tutte in fondo fra parentesi. Alla ripresa, dove la prova copre davvero la regola, il codice va spostato in testa. Mancano anche 116 esempi dei capitoli.

## Come si guarda

- **La vetrina** è il gioco intero su questo Mac: http://localhost:3060. Se è spenta: `npm run showcase` in `.worktrees/merge`.
- **Il primo giorno, senza accesso:** `/dev/ui/shop?rules=real&world=real`. Con `&game=` si parte da una partita pronta: `first-day`, `first-furniture`, `first-fridge`, `first-delivery`, `first-bags`, `full-plan`.
- **Un negozio già arredato, con i clienti finti:** `/dev/ui/shop?world=real`. Qui le regole sono finte: serve a guardare, non a provare.
- **Le pagine di prova:** `/dev/ui` (i pezzi delle schermate), `/dev/entry` (menu e accesso), `/dev/style` (persone, arredi e confezioni), `/dev/style/pictures` (le immagini degli arredi), `/dev/ready/first-day` (una partita pronta, dall'alto), `/dev/load-test` (la scena di carico).
- **Le prove:** `npm run verify`, da tre a sei minuti; nel browser `npm run test:game`; partite a caso `npm run test:random`. `verify` e le prove nel browser non si lanciano insieme: usano la stessa porta.

## Difetti aperti

- **Le partite salvate con una versione di prima non si aprono.** Il gioco lo dice e la copia non si perde, ma il formato è rimasto il numero 1 anche se lo stato è cambiato. Finché la fase è in costruzione va bene così; prima di andare online ogni cambio vuole il suo numero e la sua conversione (`src/rules/saves/pack.ts`).
- **«Magazzino» è lento con cento scaffali:** circa 300 ms invece di 20, perché per ogni modulo rifà il conto delle consegne in viaggio (ME-33). È segnato `todo` in `tests/rules/pages.limits.ts`.
- **«Paga» e poi subito Esc:** se fra i due passa meno di un centesimo di secondo circa, il tablet si chiude e si riapre da solo su «Ordini inviati». Si paga comunque una volta sola.
- **Con il Mac molto carico** qualche prova nel browser può scadere: prima di crederle si rifà da sola.
- **Mai provati:** l'immagine Docker sul mini PC, e Firefox, Safari e Windows, che guarda Manuel alla fine (decisione 60).

## Per riprendere

1. Si leggono questa pagina, [DECISIONI.md](DECISIONI.md) e [COME-SI-LAVORA.md](COME-SI-LAVORA.md); il percorso intero di prova è `tests/journey.game.ts`.
2. Si uniscono i rami che hanno già lavoro finito, in quest'ordine. Le punte sono quelle delle 14:57 e sono tutte sul Mac, nelle copie di `.worktrees/`; quelle con * non sono ancora su GitHub.

| Ramo | Commit | Che cosa porta |
|---|---|---|
| `first-store-core` | `71aede0` * | i clienti entrano quando il negozio apre, prendono ciò che serve e fanno la fila alla cassa |
| `first-store-docs` | `90192a9` * | la pagina della scheda della cassa, e quelle del conto del giorno, del registro e del livello |
| `first-store-cards` | `d7133c7` * | la scheda della cassa con chi serve, la fila, gli scontrini di oggi e il pulsante «Servi» |
| `first-store-world` | `5cb8fe6` * | i clienti arrivano dal marciapiede e se ne vanno di lì |
| `first-store-models` | `e7f077c` * | i primi cinque clienti fatti in Blender |
| `first-store-app` | `4868298` | gli avvisi aggiunti dalla pagina contano nella campana; la ricerca guarda anche le categorie |
| `first-store-account` | `dd1ad67` | i prezzi, il registro e il conto del giorno |
| `first-store-scene` | `6b9bf98` | cinque cespugli dietro il negozio |
| `first-store-test-a` | `b10dac5` | la merce confrontata con un secondo libro, scritto a mano |

3. Dopo ogni unione `npm run verify`, poi le prove nel browser dei pezzi toccati, poi la vetrina nuova.
