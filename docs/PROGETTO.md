# Retail Empire: il progetto

Un gestionale 3D di un supermercato, da giocare nel browser su PC e Mac. Si parte da un edificio vuoto con 1.500 € e quattro posti auto. All'inizio il giocatore fa tutto da solo: ordina, scarica, rifornisce, sta in cassa, pulisce. Poi costruisce, assume, delega un pezzo alla volta e arriva a un ipermercato su più piani che sa andare avanti da solo.

L'idea e le regole sono di Manuel e stanno nella sua guida di 122 pagine (`guida/guida.txt`). Questi capitoli la trasformano in regole numerate, pronte per essere costruite e provate. Se un capitolo e `DECISIONI.md` dicono cose diverse, vince `DECISIONI.md`.

---

## Il giro del gioco

Ordina la merce → arriva allo scarico → portala sugli scaffali → il cliente la trova, la prende e la paga → con l'incasso ricompri, amplia o assumi.

Ogni giro fa crescere tre cose diverse, che non vanno confuse:

- **i soldi**, che pagano arredi, merce, stipendi e terreni;
- **i punti sviluppo (PS)**, che si guadagnano salendo di livello e aprono le possibilità nell'albero;
- **le stelle**, che dicono cosa pensa il quartiere del negozio e portano clienti.

## Cinque idee che valgono sempre

Quando una regola non è scritta, si sceglie la soluzione che le rispetta.

1. **Ogni problema ha una causa che si vede.** Se Elena esce senza comprare, il giocatore deve poter risalire al frigo vuoto, e dal frigo vuoto a chi doveva riempirlo. Mai un numero che scende senza un perché da aprire.
2. **Prima si fa a mano, poi si delega.** Ogni lavoro che un dipendente può fare lo può fare anche il proprietario, dal primo giorno all'ultimo. Finché non lo si è automatizzato si fa a mano, anche se è ripetitivo: prima il gioco non dà scorciatoie (decisione 51).
3. **Niente sfortuna.** Non ci sono eventi casuali, scadenze, sfide obbligatorie, trofei o game over. I guai nascono da come è organizzato il negozio.
4. **La pianta è del giocatore.** Costruisce, sposta e colora come vuole. Il gioco blocca solo ciò che renderebbe il negozio impossibile da usare, e dice perché.
5. **Fermarsi non costa.** In pausa, o con la pagina nascosta, si ferma tutto e si riparte dallo stesso istante.

---

## I capitoli

| | Capitolo | Codice | Di che cosa parla | Pagine della guida |
|---|---|---|---|---|
| 1 | [Partita e tempo](progetto/1-partita.md) | PA | Account, menu, nuova partita, difficoltà, salvataggi, orologio, calendario, apertura e chiusura | 3-5, 12-15, 70, 97 |
| 2 | [Costruire](progetto/2-costruire.md) | CO | Lotto, edificio, piani, posa, consegna e montaggio, spostare, vendere, colori, parcheggi e terreni | 9, 16-19, 23, 25, 26, 42, 60 |
| 3 | [Merce](progetto/3-merce.md) | ME | Prodotti, ordini, consegne, scarico, magazzino, ripiani, rifornimento, liquidazione | 10, 20-24, 53-56 |
| 4 | [Clienti](progetto/4-clienti.md) | CL | Chi arriva, liste, percorsi, casse, rinunce, parcheggio, recensioni, attrattiva, ritorni | 11, 15, 37-50 |
| 5 | [Soldi](progetto/5-soldi.md) | SO | Prezzi e domanda, prima spesa, costi, tasse, utile e saldo, rosso, prestiti, durata della partita | 51, 52, 57-59, 61-66 |
| 6 | [Squadra](progetto/6-squadra.md) | SQ | Ruoli, candidati, contratti, preferenze, turni, pause, energia, umore, paghe, divise, pulizia, furti | 27, 28, 67-69, 71-79 |
| 7 | [Sviluppo](progetto/7-sviluppo.md) | SV | Esperienza, livelli, albero, gradini della delega, regole automatiche, autonomia | 80-96 |
| 8 | [Schermate](progetto/8-schermate.md) | SC | Barre, tablet, avvisi, schede, statistiche, manuale, comandi, lingue | 3, 6-9, 13, 44, 49-52, 71, 82, 97 |
| 9 | [Aspetto e suoni](progetto/9-aspetto.md) | AS | Stile, persone, confezioni, luci, stagioni, movimenti, suoni, musica | 15, 25-28, 96, 97, 100-105 |

## Gli altri documenti

| Documento | Che cosa c'è |
|---|---|
| [DECISIONI.md](DECISIONI.md) | Le scelte fatte, chi le ha fatte e perché. Vince su tutti gli altri |
| [CATALOGO.md](CATALOGO.md), con gli otto file di `catalogo/` | Arredi, prodotti, materiali del negozio, reparti, ruoli, nodi dell'albero, pezzi dell'edificio e forme delle confezioni, con prezzi e misure |
| [TECNICA.md](TECNICA.md) | Come è costruito il gioco: parti, versioni, cartelle, prove, messa online |
| [tecnica/formati.md](tecnica/formati.md) | I formati con cui le quattro officine si parlano |
| [tecnica/regole.md](tecnica/regole.md) | Il motore del negozio: tempo, caso, soldi, merce, folla, incarichi |
| [tecnica/salvataggi.md](tecnica/salvataggi.md) | Partite salvate, account e sicurezza |
| [tecnica/modelli.md](tecnica/modelli.md) | Come nasce un modello in Blender e come si giudica |
| [tecnica/negozio-3d.md](tecnica/negozio-3d.md) | Come si disegnano negozio, merce e folla, e quanto possono pesare |
| [tecnica/partite-automatiche.md](tecnica/partite-automatiche.md) | Come giocano i giocatori finti che provano i numeri del gioco, e in che ordine comprano |
| [PIANO.md](PIANO.md) | L'ordine dei lavori: cinque fasi, e quando ognuna è finita |
| [COME-SI-LAVORA.md](COME-SI-LAVORA.md) | Chi fa cosa, i rami, le prove |
| [fasi/fase-1.md](fasi/fase-1.md) | La fase 1 divisa fra officine e giri, regola per regola, con le risposte a chi comincia |
| [fasi/fase-2.md](fasi/fase-2.md) | Lo stesso per la fase 2, con le basi e le regole della fase 1 che cambiano |
| [ricerca/retail-tycoon.md](ricerca/retail-tycoon.md) | Che cosa funzionava nel gioco da cui nasce l'idea, e che cosa ne abbiamo preso |

## Come si legge una regola

Ogni regola ha un codice che non cambia mai. Lo usano il piano, i test e i rapporti di chi prova.

> **SV-28 · Quanto costa.** I punti si spendono una volta. Poi si pagano la postazione e, ogni settimana, lo stipendio. *Perché: il freno sono i soldi e la squadra, non il livello.* `fase 3 · dec. 11`

- Alla fine ci sono la **fase di lavoro** in cui la regola si costruisce e la **pagina della guida** da cui viene. Al posto della pagina può esserci una decisione (`dec. 5`).
- **💡** davanti al titolo segna una regola aggiunta da noi, che Manuel non ha ancora confermato. Le regole senza segno vengono dalla guida o da una sua decisione.
- Accanto ai minuti di gioco c'è il tempo vero: «15 minuti (15 secondi veri)».
- Un codice eliminato non si riusa.
- Ogni numero sta in un posto solo. Gli altri documenti rimandano lì. Quando una regola è costruita, il numero che conta è quello nel codice e il capitolo si aggiorna.

---

## Le parole del gioco

Usate sempre così, nei documenti e sullo schermo. I nomi corrispondenti nel codice sono in `TECNICA.md`.

**Il negozio**

| Parola | Vuol dire |
|---|---|
| Lotto | Tutto il terreno del giocatore. |
| Piazzale | La parte di lotto senza edificio: posti auto, corsie, marciapiedi. |
| Casella | Il quadrato di un metro per un metro. È la misura di tutto. |
| Struttura | Muri, porte, finestre, vetrate, pavimenti, tetto, scale, scale mobili, ascensori. Non fa parte dei 266 arredi: ha un elenco suo. |
| Arredo | Una delle 266 voci del catalogo: anche una cassa, un armadietto o un lampione. |
| Scarico | L'area esterna dove arrivano i colli, separata dai clienti. |
| Magazzino | L'insieme di tutti gli arredi da deposito del retro. È uno solo per tutti i piani. |

**La merce**

| Parola | Vuol dire |
|---|---|
| Reparto | Uno dei 24 gruppi di prodotti: dieci in ognuno, quattordici nelle bevande. |
| Famiglia | I prodotti che un nodo dell'albero apre insieme: un reparto intero o una sua parte. |
| Prodotto | Una voce del catalogo: il latte fresco. |
| Variante | Un prodotto in più, aperto dal secondo o terzo anello: il kefir. |
| Materiale | Ciò che il negozio compra per sé e non vende: le buste di carta delle casse. |
| Pezzo | Una singola unità in vendita: una bottiglia. |
| Collo | La scatola con cui i pezzi arrivano: 24 bottiglie. |
| Ripiano | Il posto più piccolo a cui si assegna un prodotto. |
| In viaggio, allo scarico, in magazzino, esposto | I quattro posti in cui può trovarsi la merce prima della vendita. |

**I clienti**

| Parola | Vuol dire |
|---|---|
| Gruppo | Una o più persone con una sola lista, una sola auto e un solo scontrino. |
| Visita | Tutto ciò che succede a un gruppo, dall'arrivo all'uscita. |
| Profilo | Il tipo di cliente: studente, famiglia, lavoratore… |
| Rinuncia | Un gruppo che va via senza comprare. Ha sempre una sola causa principale. |
| Spesa abbandonata | La busta, il cestino o il carrello lasciato in corsia da chi rinuncia. |

**La squadra**

| Parola | Vuol dire |
|---|---|
| Ruolo | Il mestiere per cui una persona è assunta: cassiere. |
| Mansione | Un tipo di lavoro che sa fare. Un cassiere può saper anche rifornire. |
| Postazione | L'arredo o lo strumento che serve per lavorare, uno a testa. |
| Turno | Le ore assegnate a una persona in un giorno. |
| Incarico | Un singolo lavoro da fare adesso: «riporta il latte a 24». |

**La crescita**

| Parola | Vuol dire |
|---|---|
| Livello, XP, PS | L'esperienza fa salire di livello; ogni livello dà punti sviluppo. |
| Ramo, nodo, anello | L'albero ha 13 rami e 152 nodi, undici o dodici per ramo; ogni nodo ha uno, tre o cinque anelli. |
| Gradino | Un passo della delega (decisione 10). |
| Regola automatica | Un'istruzione che il giocatore dà alla squadra dal tablet. Da sola, la parola «regola» indica una regola di questi capitoli. |
| Tappa | Uno dei cinque momenti di crescita del negozio: negozietto, minimarket, supermercato, ipermercato, direzione. |
| Fase | Una delle cinque fasi di lavoro di `PIANO.md`. Non c'entra con le tappe. |

---

## Fuori dalla prima versione

La guida li tiene come idee per il futuro (pag. 118-122). Non si costruiscono e non si preparano in anticipo, ma nessuna scelta tecnica deve renderli impossibili.

Fornitori diversi e contratti di fornitura, consegne in ritardo, ordini online, concorrenti, filiali, promozioni, dipendenti che imparano e chiedono aumenti, avatar da personalizzare, impianto elettrico e blackout, usura e riparazioni.
