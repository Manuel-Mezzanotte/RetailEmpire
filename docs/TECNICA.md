# Retail Empire: com'è costruito

Per chi costruisce il gioco. Dice quali parti ci sono, come si parlano, dove sta ogni file, come si prova e da dove si comincia. **Che cosa succede nel negozio è nei capitoli di `progetto/`**: qui c'è solo il modo di ottenerlo.

| Documento | Che cosa c'è |
|---|---|
| Questo | Disegno, versioni, cartelle, catalogo, parole, tablet, suoni, errori, prove, limiti, basi della fase 1, messa online, copie di lavoro |
| [tecnica/regole.md](tecnica/regole.md) | Il motore del negozio: tempo, caso, soldi, merce, strade, folla, incarichi, avvisi |
| [tecnica/formati.md](tecnica/formati.md) | I formati comuni, da copiare: comandi, risposte, messaggi, avvisi, voci del catalogo |
| [tecnica/salvataggi.md](tecnica/salvataggi.md) | Salvataggi, account, sicurezza, database |
| [tecnica/negozio-3d.md](tecnica/negozio-3d.md) | Come il gioco disegna |
| [tecnica/modelli.md](tecnica/modelli.md) | Da Blender al gioco |
| [tecnica/partite-automatiche.md](tecnica/partite-automatiche.md) | Come giocano i quattro giocatori finti, e in che ordine comprano |
| [fasi/fase-1.md](fasi/fase-1.md) | Chi costruisce quale regola della fase 1, giro per giro, e le risposte a chi comincia |

Ogni affermazione importante porta un segno:

- ✅ provata dal 23 al 25 dicembre 2026 su questo Mac (Apple M4 Pro, 24 GB) con un prototipo, che non fa parte del gioco: i risultati sono nella sezione 15;
- 📖 letta in una fonte, scritta accanto;
- ❓ da provare nella fase 1;
- 💡 scelta nostra, dove la guida tace.

**Sei parole tecniche.**

| Parola | Vuol dire |
|---|---|
| Processo separato (*Worker*) | Un programma che il browser fa girare accanto alla pagina, su un'altra parte del processore. Se lavora tanto, la grafica non rallenta |
| Stato | Tutto ciò che il gioco ricorda di una partita: soldi, merce, persone, orologio |
| Impronta | Otto lettere e cifre calcolate da un contenuto. Se cambia anche una virgola, cambia l'impronta |
| Seme | Il numero da cui nasce la sorte di una partita (PA-42) |
| Costruzione (*build*) | Il gioco preparato per essere usato, con i file già ridotti e compressi |
| Migrazione | Un cambiamento alle tabelle del database, scritto in un file e applicato una volta sola |

---

## 1. Il disegno in una pagina

```
IL BROWSER DI CHI GIOCA
┌─ la pagina ───────────────────────────────────────────────┐
│   tablet, barre, menu (React)      negozio 3D (three.js)  │
└─────┬─────────────▲─────────────────────▲─────────────────┘
      │ comandi     │ risposte, pagine    │ chi si muove e che cosa cambia,
      ▼             │ del tablet          │ dieci volte al secondo
┌─ processo delle regole ─────────────────┴─────────────────┐
│   lo stato della partita, l'orologio, il catalogo         │
└─────┬─────────────────────────────────────────────────────┘
      │ una copia della partita, ogni due minuti veri
      ▼
┌─ processo dei salvataggi ──┐            IL MINI PC
│ comprime, tiene una copia  │   HTTPS    ┌───────────────────────────┐
│ nel browser, la spedisce   ├───────────▶│ sito: pagine, account,    │
└────────────────────────────┘            │ tre slot per ogni account │
                                          │ database PostgreSQL       │
                                          └───────────────────────────┘
```

| Parte | Che cosa fa | Perché è fatta così |
|---|---|---|
| **Regole** | Decidono tutto. Girano nel browser, in un processo separato | 400 clienti non rallentano la grafica: un passo dura in media 0,2 ms e nel caso peggiore 3, e ne ha a disposizione 100 ✅ |
| **Negozio 3D** | Mostra quello che le regole hanno deciso | Si può rifare un movimento o una luce senza toccare una regola |
| **Sito e tablet** | Mostra numeri e pulsanti, manda comandi | Un pulsante e una partita automatica usano gli stessi comandi: si prova tutto senza aprire il browser |
| **Processo dei salvataggi** | Comprime, conserva e spedisce | Comprimere la partita più grande dura 0,12 secondi: le regole starebbero ferme ✅ |
| **Server** | Pagine, account, tre file per account. Non sa giocare | Un mini PC regge molti giocatori, e senza rete si continua a giocare (PA-102) |

**Che cosa non può mai succedere, e che cosa lo impedisce.**

| Non può succedere che… | Lo impedisce |
|---|---|
| la grafica o il tablet cambino lo stato | Ricevono solo copie. Per cambiare qualcosa mandano un comando |
| il server simuli, o apra una partita | Un controllo automatico vieta al server di usare le regole (sezione 3) |
| un numero di gioco sia scritto dentro una regola | Nelle regole si accettano solo 0, 1, 2 e −1. Il resto viene dal catalogo (sezione 4) |
| una mossa resti a metà | Un comando prima controlla tutto, poi agisce. Quando agisce non può più fallire |
| nasca o sparisca un pezzo di merce, o un centesimo | Una funzione sola sposta la merce e una sola muove i soldi. Nelle prove il conto si rifà a ogni passo |
| le stesse mosse diano due partite diverse | Tempi interi, sorte senza sequenza, niente calcoli che i browser fanno in modo diverso ([regole.md](tecnica/regole.md), 2, 4 e 5) |
| un errore passi in silenzio | Ogni parte ha un posto solo in cui gli errori arrivano, si vedono e si scrivono (sezione 8) |

---

## 2. Le versioni

Sono quelle di AI Giants, con le correzioni di sicurezza uscite dopo. Si scrivono esatte, senza `^` né `~`.

| Che cosa | Versione |
|---|---|
| Node e npm | 24 (`>=24 <25`), npm 11.4.2 |
| Next.js, eslint-config-next | 16.5.3 |
| React, react-dom | 19.3.1 |
| TypeScript | 5.9.3 |
| three, @types/three | 0.187.0 |
| Blender | 5.3.1 |
| PostgreSQL | 18.6 (`postgres:18.6-bookworm`) |
| prisma, @prisma/client, @prisma/adapter-pg | 7.10.1 |
| pg, @types/pg | 8.23.1 |
| better-auth | 1.7.31 |
| zod | 4.6.7 |
| tailwindcss, @tailwindcss/postcss; postcss | 4.3.5; 8.5.35 |
| @base-ui/react, lucide-react | 1.9.0, 1.71.0 |
| class-variance-authority, cn, tw-animate-css | 0.7.1, 0.5.2, 1.5.0 |
| server-only, dotenv | 0.0.1, 18.0.10 |
| tsx, eslint, shadcn | 4.23.15, 9.39.5, 4.24.1 |
| @types/node, @types/react, @types/react-dom | 24.19.2, 19.3.0, 19.3.0 |
| playwright-core | 1.65.0 |

Con due correzioni imposte ai pacchetti degli altri (`overrides`): in `@prisma/config`, `deepmerge-ts` 8.0.3 ed `effect` 3.22.6; in `prisma`, `mysql2` 3.27.0.

✅ Insieme fanno 816 pacchetti, installati davvero il 25 dicembre 2026, senza conflitti e con zero avvisi di sicurezza.

- **Next.js mai sotto la 16.5.2.** Il 15 dicembre 2026 sono stati corretti cinque difetti gravi e tre medi. 📖 [nextjs.org, December 2026 security release](https://nextjs.org/blog/december-2026-security-release)
- **Mai installare un pacchetto senza versione.** `npm install prisma` oggi prende la 8.0.1, mentre `@prisma/client` è alla 7.10.1: il gioco non parte più. ✅ letto nel registro di npm
- **TypeScript resta alla 5** anche se c'è la 7: il controllo dei confini legge i file con il compilatore della 5.
- **three.js resta alla 0.187.0**, quella delle prove di `negozio-3d.md`. La 0.188.0 è uscita il 21 dicembre: si valuta fra una fase e l'altra, mai a metà.
- **`playwright-core`** è l'unico pacchetto che AI Giants non ha. Serve a `npm run world:limits` e alle prove nel browser. Ogni sua versione vuole un Chromium preciso: la 1.65.0 vuole il 1254, che su questo Mac c'è. ✅ `npm run setup` controlla che ci sia; se manca, scrive il comando per scaricarlo. *Perché:* quella cartella è comune a tutti i progetti del Mac, e un altro può cambiarla.
- **`eslint` resta alla 9**, come in AI Giants, anche se npm la segna come non più seguita: non è un avviso di sicurezza. Si passa alla 10 fra una fase e l'altra, dopo averla provata con `eslint-config-next`.
- Si aggiornano all'inizio di ogni fase, in un commit a parte, dopo aver riletto gli avvisi di sicurezza.

---

## 3. Le cartelle e chi ci scrive

```
docs/                 i documenti; docs/catalogo/ è la fonte di arredi, prodotti e nodi
docs/fasi/            per ogni fase, chi costruisce quale regola e in quale giro
art/                  i programmi di Blender
public/models/        i .glb, packs.json (i disegni delle confezioni) e index.json
public/logo/          il logo che sta accanto al nome
public/               anche fonts/, music/ e manual/: caratteri, brani, immagini del manuale; e menu/shop.webp, l'immagine del menu
prisma/               tabelle del database e migrazioni
scripts/              i comandi, in una cartella per officina: rules/, models/, world/, app/
src/
  shared/             i formati comuni (formati.md), la sorte, i soldi, i trenta colori (tints.ts); movimenti, vestiti, simboli, parti da colorare
  catalog/            il catalogo letto dal gioco, e i numeri dei capitoli
  rules/              le regole
  runtime/            il processo delle regole: passo, messaggi, giornale delle mosse
  ready/              le partite pronte
  world/              il negozio 3D
  audio/              suoni e musica
  ui/                 tablet, barre, schede, menu
  text/               italiano e inglese, manuale compreso
  save/               il processo dei salvataggi e la copia nel browser
  server/             account, salvataggi, database
  app/                pagine e indirizzi del sito (il nome lo vuole Next.js)
  app/dev/            le pagine di sviluppo, che online non esistono (sezione 12)
  pages/api/models/   la strada dei modelli, l'unica fuori da app/ (sezione 14)
  proxy.ts            le regole di sicurezza di ogni pagina, prima che parta
  stand-in/           le controfigure, in una cartella per officina
tests/                le prove, divise come src/
deploy/               la messa online, dalla fase 5
```

| Cartella | Officina che ci scrive | Che cosa può usare |
|---|---|---|
| `docs/catalogo`, `docs/fasi` | Nessuna: solo tramite il direttore | – |
| `src/shared` | Nessuna: solo tramite il direttore. Le voci di movimenti, vestiti, simboli e parti da colorare le scrivono i Modelli ([formati.md](tecnica/formati.md), 10) | Niente |
| `src/catalog` | Regole | `shared` |
| `scripts/rules` | Regole | `shared`, `catalog`, `rules`, `ready`, `text` e la controfigura delle regole. *Perché:* `npm run play` apre una partita e la racconta a parole; `saves:freeze` scrive quelle pronte |
| `src/rules` | Regole | `shared`, `catalog` |
| `src/runtime`, `src/ready` | Regole | `rules`, `catalog`, `shared` |
| `art`, `public/models`, `public/logo`, `scripts/models`; in `src/app` solo `favicon.ico` e `apple-icon.png` | Modelli | I CSV del catalogo; in `src/shared` `motions.json`, `wardrobe.json`, `paint-names.json`, `symbols/` e, dalla fase 4, `finishes.json`; il carattere in `public/fonts` |
| `src/world`, `scripts/world` | Negozio 3D | `shared`, `catalog`, `text`, three.js, l'elenco `public/models/index.json` e una sola porta delle regole: `rules/placement`, il controllo della posa. `scripts/world` usa anche `site.ts` e `commands.ts` di `scripts/app`. *Perché:* `world:limits` misura il gioco costruito, e lì c'è già chi lo costruisce, lo accende e lo spegne, anche se lo si ferma a metà |
| `src/audio`, `public/music`, `public/menu` | Negozio 3D | `shared` |
| `src/text`, `public/fonts`, `public/manual` | Sito e tablet | `shared`, `catalog` |
| `src/save` | Sito e tablet | `shared` |
| `src/ui` | Sito e tablet | `shared`, `catalog`, `text`, React, Base UI e le porte di `runtime`, `world`, `audio`, `save` |
| `src/server`, `prisma`, `scripts/app`, `deploy` | Sito e tablet | `shared`, Prisma, better-auth, zod |
| `src/app`, `src/proxy.ts` | Sito e tablet | `ui`, `server`, `text`, `shared` |
| `src/pages/api/models` | Sito e tablet | `server/models`, `shared` |
| `src/app/dev` | Ogni officina la sua sottocartella: `ready` Regole; `models` Modelli; `style` e `load-test` Negozio 3D; `ui` Sito e tablet | Tutto, anche `stand-in`, `ready` e il processo delle regole, `runtime/worker` |
| `src/stand-in/…` | Ognuna la sua | Tutto. Nessuno può usarla, tranne le pagine di sviluppo e le prove |

- **Una cartella si usa solo dalla sua porta**, il file `index.ts`. Quello che la porta non mostra è affare suo. `src/runtime` e `src/save` ne hanno due, perché girano in due posti: `client.ts` per la pagina, `worker.ts` che è il processo. `runtime/worker` lo usano solo le pagine di sviluppo. *Perché:* le partite pronte e i comandi di sviluppo stanno in un processo loro, in `src/app/dev/ready/`, e così non entrano mai in quello online. Di `src/shared` si importa il file che serve. Anche `src/catalog` ha una seconda porta, `fits.ts`, solo per `scripts/rules`. *Perché:* i controlli di `npm run catalog` chiedono dove può stare un prodotto prima che esista il file generato, che `index.ts` importa. Fanno eccezione due file di `src/server` che si leggono direttamente, perché dalla porta si accenderebbe anche il database: `security-headers.ts`, che serve a `next.config.ts` e a `src/proxy.ts`, e `models.ts`, che serve alla strada dei modelli. Com'è divisa dentro lo dicono [regole.md](tecnica/regole.md), 1, [negozio-3d.md](tecnica/negozio-3d.md), 3, e [modelli.md](tecnica/modelli.md), 2.
- **`src/text` non conosce né React né le regole.** Lo usano la pagina e il Negozio 3D, che scrive importi e parole sopra le cose. *Perché:* così c'è un modo solo di scrivere i soldi.
- **Nessun file fa qualcosa solo perché lo si importa.** Un `import './qualcosa'` senza nomi non si scrive: fanno eccezione gli stili e `server-only`. *Perché:* in `package.json` c'è `sideEffects`, che lo promette a chi costruisce il gioco. Così una pagina che usa una frase sola della porta dei testi non si porta dietro tutto il catalogo: ✅ 137 kB da scaricare invece di 174. In cambio, un file importato senza nomi sparirebbe dal gioco senza nessun errore: per questo una prova lo vieta.
- **I file della radice** (`package.json`, `tsconfig`, `next.config.ts`, `compose.yaml`…) li cambia solo chi unisce. *Perché:* li toccano tutti, ed è lì che nascono i conflitti.
- **Chi prova** aggiunge file solo in `tests/`, nella cartella dell'officina che sta provando.
- **In un giro con molte regole un'officina può essere in due**, ognuno con il suo ramo: nella fase 1 Sito e tablet nei primi due giri, Regole nel secondo. Chi dei due scrive dove è nella sezione 13.

**Il controllo dei confini** è una prova, `tests/boundaries.test.ts`, copiata da AI Giants. Legge gli import di ogni file con il compilatore di TypeScript e si ferma se qualcuno usa ciò che la tabella non permette. In più, dentro `rules`, `catalog` e `shared` vieta:

- ogni pacchetto, il browser e la rete;
- `Date`, `performance`, `Intl`, `crypto`, `setTimeout` e gli altri orologi;
- ogni funzione di `Math` che non è fra quelle permesse ([regole.md](tecnica/regole.md), 5);
- `for…in`, e `Object.keys`, `values` ed `entries` senza un `sort` accanto ([regole.md](tecnica/regole.md), 3);
- ogni numero scritto a mano diverso da 0, 1, 2 e −1, solo in `rules`.

Le regole si controllano anche con un `tsconfig.rules.json` che non conosce il browser. Così un nome dimenticato come `Node` o `Selection` dà errore, invece di prendere quello del browser. Un file solo ne resta fuori, `src/shared/saves.ts`, la busta dei salvataggi. *Perché:* usa `TextEncoder` e `TextDecoder`, che ci sono in ogni browser e in Node ma non nel linguaggio, e le regole la busta non la usano: la scrivono `src/save` e il sito. Se un giorno la importassero, il controllo tornerebbe a guardarla e si fermerebbe. ✅

**Il nome del gioco** sta in un file solo, `src/shared/brand.ts` (decisione 21). Una prova lo cerca in tutti gli altri e si ferma se lo trova.

---

## 4. Il catalogo e i numeri

**I CSV restano dove sono, in `docs/catalogo/`, e sono l'unica fonte.** *Perché non spostarli:* li leggono già anche i programmi di Blender, e così chi legge i documenti e chi gioca guardano gli stessi numeri.

`npm run catalog` li trasforma in dati per il gioco:

1. legge gli otto file della cartella: arredi, prodotti, forme, reparti, nodi, ruoli, `materiali.csv`, con ciò che il negozio usa e non vende (CA-42), e `struttura.csv`, con muri, porte, tetti, terreni e insegne (CA-39);
2. fa i controlli elencati in fondo a [CATALOGO.md](CATALOGO.md). Se qualcosa non va si ferma e scrive file, riga, colonna e motivo. Le tabelle e le frasi di quella pagina che vengono dai CSV non si correggono a mano: le riscrive `npm run catalog -- --page`;
3. trasforma: denaro, ingombri e misure in numeri interi, colonne e parole di `dati` (CA-06) nei nomi inglesi di [formati.md](tecnica/formati.md), 8, e le parti da colorare in quelli di `src/shared/paint-names.json`. Una colonna, una parola o una parte che nessuno conosce è un errore. `note` e i testi degli anelli (`testo_1`…) non entrano nel gioco: sono per chi costruisce;
4. scrive `src/catalog/generated/catalog.ts` con la sua impronta.

**Il file generato non va in git.** Si rifà da solo prima di `dev`, delle prove e della costruzione. *Perché:* due copie in git prima o poi dicono cose diverse. Dentro Docker i CSV devono quindi entrare: `!docs/catalogo` va in `.dockerignore`.

**Aggiungere un prodotto** vuol dire aggiungere una riga a `prodotti.csv`. Se la sua forma c'è già non serve altro; se manca, la fa l'officina Modelli.

**I numeri che non sono nei CSV**, come i minuti dei gesti o la pazienza, stanno nei capitoli. Nel codice vanno in `src/catalog/numbers/`, un file per capitolo, ognuno con il codice della sua regola:

```ts
// src/catalog/numbers/goods.ts
export const TAKE_CRATE = minutes(1)        // ME-63
export const PLACE_EVERY = 5                // ME-63: un minuto ogni 5 di ingombro
export const PLACE_SHELF = minutes(0.5)     // ME-63: mezzo minuto in più a ripiano
export const SWING_DOOR = minutes(1.5)      // ME-63: un altro minuto e mezzo dietro un'anta che gira
```

La prova di una regola **riscrive a mano il numero del capitolo**, senza prenderlo da qui. *Perché:* se lo prendesse da qui, una cifra sbagliata passerebbe la prova.

**Ogni cosa ha il nodo che la apre** fin dalla fase 1, anche se l'albero arriva nella 3. Nessuna regola guarda il nodo da sé. Lo chiede a due funzioni, perché le domande sono due: `canBuy`, si può comprare? e `isAsked`, i clienti lo chiedono? Che cosa rispondono finché l'albero non c'è lo dice [regole.md](tecnica/regole.md), 10.

---

## 5. Id e parole

### Gli id

| Id | Com'è fatto | Esempio |
|---|---|---|
| Di una voce del catalogo | Parole inglesi con il trattino, scritte nel CSV (CA-02) | `fresh-milk`, `node-dairy` |
| Di una cosa nella partita | Un numero, da un contatore solo per tutta la partita | frigo 1042, ordine 1043 |
| Di un gruppo di clienti | Il suo numero nel quartiere, da 0 a 10.947 (CL-02). Nella fase 1 il quartiere non c'è: i clienti si contano da 0 ogni giorno | 7311 |
| Di una partita, di un salvataggio, di una finestra | Un codice a caso (UUID), creato dal browser fuori dalle regole | – |

- **Un id non cambia e non si riusa mai**, nemmeno se la cosa viene venduta. *Perché:* un salvataggio di sei mesi fa lo contiene ancora, e indicherebbe un'altra cosa.
- **Una voce del catalogo non si toglie.** Dalla messa online un controllo confronta il catalogo con l'elenco degli id già usciti.
- **Il nome sullo schermo è un'altra cosa.** «Cassa 1» usa il numero più piccolo libero (CO-123), quindi può tornare a un'altra cassa. Nello stato c'è l'id, e accanto il numero da mostrare.

### Le parole del gioco e i nomi nel codice

Le parole italiane sono in [PROGETTO.md](PROGETTO.md). Nel codice si usano solo questi nomi, uguali in tutte le officine.

| Parola | Nome | | Parola | Nome |
|---|---|---|---|---|
| Lotto | `lot` | | Gruppo | `group` |
| Isolato | `block` | | Visita | `visit` |
| Piazzale | `yard` | | Profilo | `profile` |
| Casella | `cell` | | Lista della spesa | `shoppingList` |
| Piano | `floor` | | Rinuncia | `walkout` |
| Verso | `facing` | | Spesa abbandonata | `abandonedBasket` |
| Struttura | `structure` | | Cestino, carrello | `basket`, `cart` |
| Stanza; sala, retro | `room`; `sales`, `back` | | Fila | `queue` |
| Arredo | `furniture` | | Cassa | `checkout` |
| Sagoma, pacco, pronto | `ghost`, `parcel`, `ready` | | Scontrino | `receipt` |
| Scarico | `dock` | | Recensione, stelle | `review`, `stars` |
| Magazzino | `stockroom` | | Pazienza | `patience` |
| Reparto | `department` | | Proprietario | `owner` |
| Famiglia (di prodotti) | `productSet` | | Dipendente, candidato | `employee`, `candidate` |
| Prodotto | `product` | | Ruolo | `role` |
| Variante | `variant` | | Mansione | `duty` |
| Pezzo | `unit` | | Postazione | `station` |
| Collo | `crate` | | Turno | `shift` |
| Ripiano, modulo | `shelf` | | Incarico | `task` |
| Ingombro, spazio | `size`, `space` | | Energia, umore | `energy`, `mood` |
| In viaggio | `inTransit` | | Livello, XP | `level`, `xp` |
| Allo scarico | `atDock` | | PS | `skillPoints` |
| In magazzino | `inStockroom` | | Ramo, nodo, anello | `branch`, `treeNode`, `ring` |
| In mano | `carried` | | Gradino | `delegationStep` |
| Esposto | `onShelf` | | Regola automatica | `automation` |
| Con un cliente | `withCustomer` | | Tappa | `stage` |
| A terra | `onGround` | | Passo dell'orologio | `step` |
| Ingombrante | `bulky` | | Comando, rifiuto, motivo | `command`, `refusal`, `reason` |
| Ladro | `thief` | | Avviso | `notice` |
| Materiale | `supply` | | Prodotto o materiale | `goods` |

- **«Fase» nel codice non esiste.** È solo una colonna del catalogo, che dice quando una voce si costruisce.
- **«Famiglia» ha due significati:** i prodotti che un nodo apre insieme (`productSet`) e il profilo di cliente (`family`).
- **`crate` e non `case`, `parcel` e non `package`:** gli altri due sono parole riservate del linguaggio.
- **`stockroom` e non `storage`, `notice` e non `alert` o `notification`, `treeNode` e non `node`:** gli altri nomi li ha già il browser. Chi dimentica un import prenderebbe quelli, senza nessun errore.

---

## 6. Tablet, lingue, suoni

### Come il tablet riceve i numeri

**Il tablet non ha lo stato: chiede delle pagine.** Chi apre la scheda del latte fa partire una richiesta: «la pagina `product` di `fresh-milk`». Le regole la preparano e la rimandano solo quando è cambiata, al massimo quattro volte al secondo. Chiusa la scheda, smettono.

- *Perché:* contare, sommare e ordinare si fa nel processo delle regole, non accanto alla grafica.
- La barra in alto è una pagina sempre aperta.
- In pausa la pagina torna subito dopo ogni comando (PA-44). In pausa o no, torna subito anche quando cambia la domanda, per esempio aggiungendo un collo al carrello.
- **Una pagina non calcola mai un numero di gioco.** Margini, totali e percentuali arrivano già pronti: lei decide solo come scriverli.
- **Due sole eccezioni:** due numeri che le regole non possono sapere.
  - Il margine di un pezzo mentre si scrive un prezzo (SC-82): quel prezzo vale solo con Invio (SC-188). Lo calcola `margin(price, cost)`, in `src/shared/money.ts`, la stessa funzione che usano le regole.
  - Quanti pezzi di muro si sono già messi, e quanto si è speso, da quando se ne ha uno in mano (SC-44). La pagina conta i sì ricevuti e somma i prezzi che ha mandato.
- **Ogni pulsante arriva con il suo motivo.** Se non si può premere, la pagina riceve già il perché (SC-10). È la stessa funzione che controllerà il comando.
- **Il comando porta la cifra letta.** Se si conferma «Vendi per 300 €» e intanto il valore è cambiato, il comando viene rifiutato e la conferma mostra la cifra nuova (SC-07).
- Una pagina pesa al massimo 40 kB. A React non arriva mai niente a ogni fotogramma.

### I pezzi dell'interfaccia

Si costruiscono una volta sola, in `src/ui/parts/`, con Base UI e Tailwind come in AI Giants: barra in alto, barra in basso, tablet, scheda, finestrella, avviso a tutto schermo, conferma, pulsante con il motivo accanto, ⓘ, pagina vuota, nome che è un collegamento, riquadro di uno slot. Misure e colori, presi dai capitoli 8 e 9, stanno in un file solo, `src/ui/theme.css`.

- **Un riquadro alla volta** (SC-03): c'è una sola variabile che dice che cosa è aperto, quindi due riquadri insieme non si possono scrivere.
- **I tasti** (SC-165) si ascoltano in un posto solo, `src/ui/keys.ts`.
- **Il tablet ricorda** pagina, categoria, punto della lista (SC-14) e carrello in `src/ui/memory.ts`, finché la pagina resta aperta. Il carrello non è della partita: non si salva, e riaprendola è vuoto.
- Le miniature le prepara il Negozio 3D ([negozio-3d.md](tecnica/negozio-3d.md), 4.6).

### Le lingue

- `src/text/it/` e `src/text/en/` hanno gli stessi file e le stesse voci. Se ne manca una il gioco non si costruisce; se manca nel manuale, che è un elenco, si ferma `npm test`.
- **Regole e server non scrivono mai frasi.** Mandano un codice con i suoi dati, `{ code: 'money.short', missing: 12000 }`, e il testo diventa «Ti mancano 120 €» o «You need €120 more». *Perché:* così la lingua si cambia anche a partita aperta (SC-185), e un salvataggio non contiene parole di una lingua sola.
- I nomi di arredi e prodotti vengono dal CSV. A che cosa serve un arredo no: la frase sta in `src/text/it/furniture.ts` e `src/text/en/furniture.ts`, una per ogni arredo che si può comprare. Una prova si ferma se ne manca una (SC-222).
- Importi, ore e percentuali si scrivono solo con `src/text/format.ts` (SC-186). Singolare e plurale con una funzione sola: all'italiano e all'inglese bastano due forme.
- **La prova dei testi** controlla che nelle due lingue ci siano le stesse voci e gli stessi dati, che nessuna sia rimasta uguale all'altra per sbaglio, e che con il nome più lungo del catalogo si resti nelle misure di SC-181.

### Il manuale

Cresce con il gioco: ogni fase scrive le voci di ciò che aggiunge (SC-157…159).

- Le voci stanno in `src/text/it/manual.ts` e `src/text/en/manual.ts`: `{ id, section, question, lines: { text, where?, goTo? }[] }`. L'immagine di ogni riga la sceglie `src/ui/manual/pictures.tsx`. Le righe sono al massimo quattro, ognuna con il suo «Portami lì» (SC-158): `goTo` è una pagina del tablet, scritta come in [formati.md](tecnica/formati.md), 6. Fa eccezione «Primi passi», che ha dieci righe senza «Portami lì» (SC-175): ognuna ha invece `where`, dove si clicca.
- **Due pagine che esistono solo per `goTo`,** perché il manuale non sa quali arredi ci sono: `checkout` senza `of`, cioè la cassa con più bisogno (senza buste, poi con la fila e nessuno che serve, se no la prima), o Costruisci › Casse se non ce n'è ancora una; `shop`, che chiude il tablet e mostra tutto il negozio, per ciò che si fa cliccando un arredo.
- Quale voce si apre da ogni pagina, e dove porta ogni riga, sta in `src/ui/manual/where.ts`.
- Le immagini si prendono dalle partite pronte (sezione 12), e stanno in `public/manual/`.
- **Una prova si ferma** se le voci delle due lingue non sono le stesse, se manca un «Portami lì» fuori da «Primi passi», o se uno non porta a una pagina che c'è.

### Suoni e musica

- **I suoni sono file**, scelti da Manuel (AS-109). Gli originali, senza perdita, stanno in `art/sounds/`. `art/sounds/compress.sh` ne rifà le copie compresse in `public/sounds/`: Ogg Opus, un canale solo per ciò che nasce in un punto, 1,5 MB in tutto. ✅
- **Si scaricano mentre la pagina si apre**, tutti tranne il brusio, e li decomprime il browser, fuori dalla pagina. I due file del brusio arrivano solo la prima volta che c'è gente. *Perché:* pronti da suonare occupano 37 MB, e in un negozio piccolo non servono mai.
- **Il brusio gira senza scatti.** Ogni file ha un quarto di secondo in più prima e dopo, e il ciclo di 48 secondi gira lì in mezzo (`files.ts`). *Perché:* un file compresso ai bordi si sporca. ✅ Misurato: sulla giuntura non c'è nessun salto.
- **Chi li chiede:** il Negozio 3D per ciò che si vede (un bip, uno scontrino, il camion), la pagina per gli avvisi e il livello. Il primo non li suona da sé: manda l'avviso `sound` dalla sua porta, e la pagina lo passa a `src/audio`. Le funzioni di tutte e due le porte sono in [formati.md](tecnica/formati.md), 11. Le regole non sanno che i suoni esistono.
- **Chi decide se si sentono:** `src/audio/mixer.ts` e, per il brusio, `murmur.ts`: conti puri con i limiti di AS-109…119. I volumi di AS-110, con «Tutto a zero» e i volumi iniziali, sono in `volumes.ts`. `speaker.ts` e `crowd.ts` hanno solo i fili di Web Audio.

| Che cosa | Come |
|---|---|
| **Lettore, incasso, porta, montaggio, arredo pronto** | Pieni a 4 metri, a zero alla distanza normale (28) e a 10 metri di lato (AS-111) |
| **Camion** | Lo stesso, ma dura dieci secondi: parte sempre, e il suo volume segue la telecamera. È abbassato di 9 decibel: il file è il più forte di tutti, 4 sopra l'incasso, e qui sta 5 sotto |
| **Posa, «Non si può»** | Rispondono a un clic: da ogni altezza, più piano salendo, e anche in pausa |
| **Avvisi, livello, apertura, chiusura** | Uguali da ovunque |
| **Brusio** (AS-112) | Quante persone ci sono entro 10 metri dal punto che si guarda. Da 10 a 40 si passa da un ciclo all'altro. Il numero si insegue piano, quindi non cambia di colpo e non trema fra nove e dieci |
| **Un volume a zero** (AS-110) | Quei suoni non partono nemmeno, e non prendono il posto di altri fra i dodici. Spostando una barra cambia subito anche ciò che sta già suonando |
| **Troppi insieme** (AS-112) | Chi è più vicino prende il posto del più lontano; ciò che riguarda chi gioca passa davanti a tutto |
| **Mai due volte uguale** (AS-114) | Una variante a caso, mai quella di prima. Altezza e forza non cambiano: restano quelle scelte da Manuel |
| **File che cominciano in ritardo** | Qualcuno ha qualche centesimo di silenzio davanti: si comincia a leggerlo da lì (`beginsAt`), senza toccare il file |
| **Due avvisi vicini** (AS-115) | Quelli arrivati insieme si aspettano 80 millesimi, e suona il più grave. Per quattro secondi quelli non più gravi si saltano; uno più grave aspetta che passino 💡 |

- **La prova di un volume** (SC-155) è `sample`: si sente anche in pausa, da lontano e senza una partita aperta. Per «Gente» sono due secondi di brusio, per «Fuori» la frenata.
- **Il browser vuole prima un gesto.** L'audio si accende al primo clic o tasto. Quello che è successo prima si salta, non si mette in coda. 📖 [MDN, Autoplay](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay)
- **Quel primo clic deve cadere nel menu:** ✅ accendere il motore audio ha fermato la pagina una volta sola, per circa 0,2 secondi, nel Chromium delle prove.
- **`/dev/sounds`** li fa ascoltare uno per uno, da più vicino e da più lontano, con poca e con tanta gente. Se vanno bene lo dice solo chi li ascolta: le prove guardano quando partono, quanto forte e che i file ci siano.
- **La musica** arriva nella fase 4: sei brani in `public/music/`, scaricati a pezzi mentre suonano e solo se il volume non è a zero.

---

## 7. Dall'indirizzo al negozio

1. Si sceglie la lingua, quella del browser finché non la si cambia (SC-184).
2. Si controlla che il browser basti: WebGL 2, processi separati, compressione, memoria per le copie. Se non basta lo si dice qui, **prima** di chiedere un account (SC-20). Se la finestra è troppo piccola si chiede di allargarla (SC-169).
3. Se la sessione vale ancora si va avanti, altrimenti accesso o registrazione.
4. Si guarda se in questo browser c'è una copia che il sito non ha, e la si manda ([salvataggi.md](tecnica/salvataggi.md), 5).
5. Menu, con la partita ferma.
6. «Scarico i modelli»: solo quelli che servono a quella partita. Se manca la rete, se il sito risponde con un errore o se per dieci secondi non arriva niente, si ferma e propone «Riprova» (SC-25): il salvataggio non viene toccato. Se un modello è il sito a non averlo (404), si apre lo stesso con una scatola al suo posto. Il perché è in [negozio-3d.md](tecnica/negozio-3d.md), 4.1.
7. «Preparo il negozio»: si apre la partita. Prima pianta e arredi, poi merce, poi persone; per ultimi strade e file, che si ricavano. Intanto si disegna una volta tutto ciò che servirà, per non avere scatti dopo.
8. Il negozio compare, in pausa (PA-48).

---

## 8. Quando qualcosa va storto

| Che cosa succede | Che cosa fa il gioco | Che cosa vede chi gioca | Che cosa resta scritto |
|---|---|---|---|
| Una regola si rompe | Le regole si fermano. **Da lì in poi non si salva più niente:** lo stato potrebbe essere rovinato | «Il negozio si è fermato. Si riparte dal salvataggio delle 11:22.» (SC-26) | Nel browser il caso intero, da rifare. Al sito il tipo di errore, la versione e il passo |
| La scheda grafica si ferma | Pausa. Il disegno si rifà da solo ([negozio-3d.md](tecnica/negozio-3d.md), 7.6) | Il negozio torna com'era. Se dopo 10 secondi non torna, «Ricarica» | Nome della scheda e quante volte |
| Manca la rete | Si continua. La copia resta nel browser e riparte da sola | La nuvola sbarrata (SC-31) | L'ora dell'ultimo salvataggio confermato |
| Non si salva né sul sito né nel browser | Si continua, e si riprova ogni volta | Subito l'avviso di tenere aperta la pagina (PA-104) | Il motivo dei due rifiuti |
| Un modello non arriva a partita aperta | Lo si chiede tre volte, e intanto al suo posto c'è una scatola grigia con le sue misure. Se manca la rete si richiede ogni 20 secondi; se è il sito a non averlo, la scatola resta | La scatola | Il nome del file |
| Si rompe una pagina del tablet | Si chiude quel riquadro. Negozio e regole vanno avanti | Il riquadro con «Riprova» 💡 | La pagina e il tipo di errore |
| Esce una versione nuova mentre si gioca | La pagina lo scopre dal segnale dei 30 secondi, salva e propone di ricaricare | «Il gioco è stato aggiornato.» e «Ricarica» 💡 | La versione vecchia e la nuova |
| L'accesso è finito | Pausa. La copia resta nel browser | Nome e password sopra la partita (PA-122) | – |
| Il computer non ce la fa | Il tempo del negozio rallenta e non si perde niente (PA-41) | La proposta di una qualità più bassa (SC-154) | – |
| Il sito ha un errore | Risponde con un codice, mai con il testo dell'errore | «Non riesco a collegarmi. Riprova tra poco.» | Ora, richiesta, tipo di errore, durata |

**Ciò che si guasta nel Negozio 3D** arriva alla pagina come avviso della sua porta: `missing`, `lost`, `back`, `slow`, `broken` ([formati.md](tecnica/formati.md), 11). Che cosa fare lo decide la pagina.

**Nessun errore si ingoia.** In ogni parte c'è una funzione sola, `report()`. Chi cattura un errore o lo rilancia, o lo passa a lei: una prova legge i `catch` e si ferma se ne trova uno che non fa nessuna delle due cose. Anche un'attesa di cui nessuno guarda l'esito è un errore del controllo del codice.

**Il caso da rifare.** Stesso inizio e stesse mosse danno la stessa partita, quindi ogni blocco si può ripetere. Il browser tiene l'ultima copia fatta o aperta, anche dopo che è arrivata al sito ([salvataggi.md](tecnica/salvataggi.md), 5). Quando le regole si fermano consegnano le mosse fatte da lì in poi (`stopped.moves`, [formati.md](tecnica/formati.md), 9). In sviluppo l'avviso ha un collegamento in più, «Scarica il caso» ([formati.md](tecnica/formati.md), 10), e `npm run play -- --case <file>` lo rifà fino all'errore. Online al sito arrivano solo tipo di errore, versione e passo: mai la partita.

**La versione del gioco** si legge da `process.env.NEXT_PUBLIC_BUILD`: sono i primi sette caratteri del commit. La mette `next.config.ts` mentre si costruisce, e dice `dev` se git non c'è. Finisce in `build` di ogni partita salvata e nella risposta di `POST /api/play` ([salvataggi.md](tecnica/salvataggi.md), 2 e 6). Dentro Docker git non c'è: la passa chi costruisce l'immagine, con `--build-arg NEXT_PUBLIC_BUILD=…`, e senza la costruzione si ferma. *Perché:* se tutte le versioni si chiamassero `dev`, chi gioca non saprebbe mai che ne è uscita una nuova.

**Account e partite: ciò che le finestre trovano pronto.** Tutto passa da `Saves` (`src/ui/game-page/saves.ts`): `client` fa, `state` e `view` dicono.

- **Partita aperta altrove** (PA-105…107): `client.open` e `client.begin` rispondono `elsewhere`, e con `take` si continua qui; `state.elsewhere` dice che la partita è passata di là, `client.resume(play)` la riprende, `keeper.keep({ …, moves: true })` la conserva. Le finestrelle di oggi sono in `another-window.tsx`.
- **«Elimina»** (PA-98, SC-215): la conferma mostra `view.onSite[slot - 1]` e tutte le `view.here` di quello slot; poi `client.erase({ slot, saw, copies })` con i loro codici. `changed`: la conferma si rifà. Se era la partita aperta, dopo il sì `keeper.erased()`.
- **Eliminare l'account** (PA-11, PA-12): `removeAccount(player, password, client)` di `src/ui/entry/requests.ts` lo elimina dal sito e poi da questo browser.
- **Accesso finito** (PA-122, PA-125): `state.access` è `over` o `another`; rientrato lo stesso account, `client.wake()` fa ripartire subito ciò che aspetta.
- **Versione nuova** (SC-128): `state.build` è quella del sito, da confrontare con `NEXT_PUBLIC_BUILD`.

**Che cosa non si scrive mai nei registri** è in [salvataggi.md](tecnica/salvataggi.md), 9.

---

## 9. Le prove

| Che cosa | Comando | Quando | Al massimo |
|---|---|---|---|
| Codice, tipi, costruzione con il database spento e senza i segreti, come dentro Docker | `npm run check` | A ogni consegna | 2 minuti |
| Regole, catalogo, testi, confini, calcoli del 3D, tablet | `npm test` | A ogni consegna | 1 minuto |
| Server e database | `npm run test:server` | A ogni consegna | 1 minuto |
| Modelli, e l'elenco di quelli che mancano | `npm run models:check` | A ogni consegna | 10 secondi |
| Tempi dei calcoli e pesi (sezione 10) | `npm run test:limits` | A ogni consegna, da solo | 1 minuto |
| L'elenco delle regole senza prova: di ognuna il giro e l'officina | `npm run rules:missing -- --phase 1` | A ogni consegna | 1 secondo |
| Mosse a caso: 1.500 partite da 60 mosse; 20.000 storie di salvataggi ([salvataggi.md](tecnica/salvataggi.md), 8) | `npm run test:random` | A ogni unione | 5 minuti |
| La partita intera nel browser, senza finestra | `npm run test:game` | A ogni unione | 3 minuti |
| Tempi del disegno | `npm run world:limits` | A ogni unione, sul Mac | 2 minuti |
| Partite automatiche: le prime settimane. Dal giro 4 della fase 1 | `npm run play:auto -- --early` | A ogni consegna | 1 minuto |
| Partite automatiche: una intera per giocatore | `npm run play:auto` | Dopo ogni cambio ai numeri dell'economia | 20 minuti |
| Partite automatiche: tutte | `npm run play:auto -- --full` | A fine fase, e prima di toccare quei numeri | Una notte ❓ |
| Tutto dentro Docker. A fine fase con `-- --phase 1 --all` | `npm run verify:image` | Alla fine delle basi e della fase | 10 minuti |

`npm run verify` fa in fila quelle di ogni consegna. I minuti sono obiettivi 💡: se una prova li supera si divide, perché una prova lenta prima o poi non la lancia nessuno.

**`--phase 1` stampa, `--phase 1 --all` si ferma.** Vale per `models:check` e per `rules:missing`: con la prima si legge che cosa manca ancora in quella fase, con la seconda ci si ferma se l'elenco non è vuoto. A fine fase `verify:image -- --phase 1 --all` li lancia tutti e due così, prima di costruire. Senza opzioni non li lancia: alla fine delle basi manca ancora quasi tutto.

**Come si scrive una prova**
- Il nome comincia con il codice della regola: `test('CL-12: con tre prodotti in vendita arrivano circa 95 persone in un giorno medio', …)`. Può portarne più di uno, con «, » o « e » in mezzo.
- **Il codice sta all'inizio solo se la prova dice ciò che dice la regola.** Chi ne controlla solo un numero lo scrive dopo: `i numeri di PA-49 e PA-51: …`. *Perché:* `rules:missing` crederebbe finita una regola che nessuno ha ancora costruito.
- `rules:missing` legge i codici e le fasi direttamente dai capitoli e da `CATALOGO.md` ✅, il giro e l'officina di ognuno da `docs/fasi/fase-1-regole.csv` e, dalla fase 2, da quello di ogni fase, per esempio `fase-2-regole.csv`. Se i capitoli e quell'elenco non hanno le stesse regole si ferma sempre. *Perché:* una regola aggiunta a metà fase resterebbe senza nessuno che la costruisce.
- **Nella colonna `officina` di quell'elenco** ci può essere solo `Basi`, `Regole`, `Modelli`, `Negozio 3D`, `Sito e tablet`, `Account e server`, `Barre e tablet` o `nessuno`: con un'altra parola il comando si ferma. Di ciò che è di `nessuno` la prova non si cerca.
- Le regole che si giudicano solo guardando stanno in `by-eye.json`, con il perché. Sono l'elenco di chi chiude la fase.
- Gli «Esempi che devono tornare» sono prove con il loro codice: `ME-E15: …`. Non portano scritta una fase: quelli che chiedono qualcosa che non c'è ancora stanno in `later.json`, con la fase da cui valgono. Il primo è CO-E7, che usa un arredo della 2 (sezione 12).
- **Di quei due file ce n'è uno per cartella di prove:** `tests/rules/by-eye.json`, `tests/world/by-eye.json` e così via. `rules:missing` li legge insieme. *Perché:* un file solo, scritto da quattro officine nello stesso giro, darebbe un conflitto a ogni unione.
  - `by-eye.json` dice la regola, o l'esempio, e perché si giudica a occhio: `{ "AS-12": "la luce e le ombre si giudicano guardandole" }`.
  - `later.json` dice l'esempio, la fase da cui vale e il perché: `{ "CO-E7": { "from": 2, "why": "la 037 arriva nella fase 2" } }`.
- Ogni controllo dice che cosa ci si aspettava. Le prove girano senza rete.

**La prova più importante** è quella delle mosse a caso. Un programma fa mosse qualsiasi, anche assurde: compra, sposta, vende, salva e riapre, chiude il negozio con la gente dentro. Dopo ogni mossa si rifanno tutti i controlli di [regole.md](tecnica/regole.md), 12. *Perché:* in AI Giants le prove dei singoli pezzi erano tutte verdi, mentre il difetto più grave stava fra un pezzo e l'altro.

**Le partite automatiche** dicono in quante ore vere si arriva a ogni tappa, dove ci si annoia e dove ci si blocca. **Nella fase 2 no** 💡: cercano errori e conti che non tornano, perché quanto si guadagna lo giudica Manuel giocando (SO-78). Chi sono i giocatori finti, che cosa comprano e quali numeri devono uscire è in [partite-automatiche.md](tecnica/partite-automatiche.md). Qui c'è solo come si lanciano. 💡

- **Con `--early`** i tre giocatori delle prime settimane giocano 20 volte a testa: circa 1.250 giornate da negozietto. *Perché a ogni consegna:* costano poco. Nel prototipo mille durano 2 secondi ✅; con le regole vere, tutte insieme, forse una decina ❓.
- **Senza opzioni** ci sono anche le partite intere: una per giocatore, nel Medio, fino all'ultima tappa che c'è in quella fase. Girano insieme, una per processore. Una giornata da ipermercato chiede circa un secondo ✅, con le regole vere forse da tre a cinque ❓: una partita intera dura quindi da 10 a 20 minuti.
- **Con `--full`** c'è tutto ciò che la sezione 1 di quel documento chiede nella fase in cui si è.
- **Con `--only` e un nome** si rifà una prova sola, quando si cambia ciò che misura:

| Nome | Quale prova | Regola |
|---|---|---|
| `stores` | Stessi soldi, negozi diversi | SO-81 |
| `department` | Un reparto in più | SO-84 |
| `thieves` | Lo stesso negozio, con più e meno sicurezza | SO-85 |
| `prices` | Tutti i prezzi insieme | SO-11 |
| `difficulty` | Le stesse partite in Facile e Difficile | SO-83 |
| `loan` | Il prestito all'inizio | SO-55 |
| `levers` | Una leva alla volta. Non sta in `--full`: serve a scegliere quale numero toccare | SO-76 |

I conti di fine tappa, quanto passa fra due acquisti e i livelli (SO-72, 73, 75, SV-10) li controlla ogni partita intera.

**La stessa partita in ogni browser.** Una giornata da ipermercato, circa 1.120 gruppi, dà la stessa impronta in Node, nel motore di Chrome e in quello di Safari, e anche se la si salva e riapre 149 volte. ✅ Firefox lo prova Manuel prima di andare online (decisione 60). ❓

---

## 10. I limiti

Tutti qui, tranne quelli del disegno e dei modelli, che sono in [negozio-3d.md](tecnica/negozio-3d.md), 9. Fanno fallire `npm run test:limits`.

| Che cosa | Limite | Oggi, con il prototipo ✅ |
|---|---|---|
| Un passo delle regole con 400 clienti e 40 addetti nell'isolato intero, su tre piani: media | 2 ms | 0,18 |
| Lo stesso: il più lungo | 20 ms | 3,0 |
| Il primo passo dopo aver posato un arredo, con le strade da rifare | 40 ms | 9,7; il più lungo 15,6 |
| Controllare le vie mentre la sagoma si muove | 4 ms | 0,04; il più lungo 0,5 |
| Una giornata intera da ipermercato, circa 1.120 gruppi | 5 s | 1,2 |
| Il salto di 12 ore (PA-84) | 5 s | meno di 1; con le regole vere 0,03 nel lotto di partenza pieno, 0,06 con cento scaffali vuoti |
| Regole ferme mentre si prepara un salvataggio | 80 ms | 35–41, con 5 MB di testo |
| Riaprire ciò che si salva, prima di mandarlo, con cento scaffali e 400 clienti | 20 ms | 2,2, con le regole vere |
| Leggere una pagina del tablet, con cento scaffali in magazzino e dieci consegne in viaggio | 20 ms | «Magazzino» 10, con le regole vere; la scheda di un arredo 0,4 |
| Comprimere un salvataggio, nel suo processo | 500 ms | 113–126, con 5 MB di testo |
| Un messaggio alla vista | 4 kB | 1,6 di solito, 2,5 al massimo |
| Ritardo fra un messaggio e il seguente, anche mentre si salva | 150 ms | 111 al massimo |
| Una pagina del tablet | 40 kB | – |
| Memoria del processo delle regole | 250 MB | 39 MB per mille mappe delle strade |
| Una partita salvata, compressa | 2,5 MB in prova; il sito ne accetta 3 | 1,92 nel caso peggiore |
| L'immagine di uno slot | 40 kB | 27, con il negozio pieno |
| Programma da scaricare la prima volta (JavaScript e stile, compressi) | 900 kB | 774 (AI Giants ne pesa 907) |
| I disegni di tutte le confezioni, compressi: un dato, che arriva con i modelli ([modelli.md](tecnica/modelli.md), 7) | 450 kB | 113, con 66 confezioni su 178 |

- I tempi valgono su questo Mac. La prova prende il migliore di tre giri e fallisce a **cinque volte** il numero di oggi, o al limite se è più basso. *Perché:* con altri programmi aperti un tempo può raddoppiare da solo.
- **Si conta il tempo di processore, non l'orologio** (`lasts`, in `tests/rules/timing.ts`). *Perché:* con più officine che provano insieme un programma aspetta il suo turno, e l'orologio conta anche l'attesa. ✅ Con il Mac carico l'orologio ha dato tre falsi allarmi su tre, il processore nessuno; un rallentamento messo apposta lo vede.
- Se un numero supera il limite non si alza il limite: si cerca il motivo e lo decide il direttore.
- La prima riga conta il prototipo, che ha le regole che pesano di più ma non tutte. Con quelle vere un passo può costare da tre a cinque volte tanto ❓: resta un margine di oltre cento.

---

## 11. Le controfigure

Servono a lavorare senza aspettare gli altri. Le scrive chi fa le basi, in `src/stand-in/`, con gli stessi formati di quelle vere; poi ognuna è dell'officina che imita.

| Al posto di… | C'è… | La usano |
|---|---|---|
| Regole | Un negozio finto che va da solo: la pianta di `full-plan` (sezione 12), cinque clienti che girano, un frigo che si svuota, un camion ogni due minuti. Accetta ogni comando dopo un attimo e, a richiesta, rifiuta con il motivo che si vuole. Risponde anche alle pagine del tablet, con un esempio pieno e uno vuoto per ognuna | Negozio 3D, Sito e tablet |
| Modelli | Una scatola con le misure del catalogo e il colore del prodotto | Negozio 3D |
| Negozio 3D | La **mappa piatta**: il negozio visto dall'alto a quadretti, con persone, merce e strade. Ha la stessa porta del mondo vero ([formati.md](tecnica/formati.md), 11): tiene in mano la sagoma, manda i clic, e al posto delle miniature dà riquadri colorati | Regole, Sito e tablet, chi prova |
| Tablet | Una riga di comando: `npm run play` apre una partita nel terminale e accetta gli stessi comandi | Regole, chi prova |
| Server | Tre slot tenuti in memoria, che a richiesta rispondono in ritardo, si perdono o dicono di no | Sito e tablet |

**Le regole finte crescono con i giri.** L'apertura di ogni giro insegna loro le pagine e le azioni nuove di quel giro. *Perché:* altrimenti chi le usa aspetterebbe quelle vere fino all'unione.

**Come si tolgono.** Si scelgono solo dalle pagine di sviluppo, con un'opzione. Il gioco vero non le conosce: il controllo dei confini lo vieta, e la costruzione per il sito si ferma se nei file finali trova la parola `STAND_IN`, che ogni controfigura porta in un suo testo, o il nome di un loro file fra quelli che Next.js scrive accanto al sito. *Perché due controlli:* ✅ la parola vede anche i processi separati, il nome vede anche un pezzo di controfigura che la parola non ce l'ha. Quella delle regole perde un pezzo a ogni unione, quando arriva quello vero. **Restano per sempre** i suoi esempi delle pagine, che servono all'apertura di ogni giro, anche nelle fasi dopo; e, per le prove, le scatole (solo in sviluppo), la mappa piatta, la riga di comando e il server finto.

---

## 12. Le partite pronte

Aprono il gioco in un momento preciso: `npm run dev`, poi `/dev/ready/first-fridge`.

| Nome | Che cosa c'è | Dalla fase |
|---|---|---|
| `first-day` | Lunedì, ore 07:00, negozio vuoto | 1 |
| `first-furniture` | Lunedì, ore 08:58, con i 1.500 € dell'inizio: tre pacchi da montare e due sagome in viaggio. La cassa arriva dopo due minuti. Le mosse sono tutte del giocatore, senza comandi di sviluppo | 1 |
| `first-fridge` | Il negozio di prova della guida (CA-E9): cassa con 100 buste, due scaffali, il frigo 017 con 24 bottiglie di latte | 1 |
| `first-bags` | Lunedì, ore 09:30: una cassa ancora senza buste, e allo scarico un collo di buste e uno di riso. Nel retro uno scaffale vuoto, dove ci sta tutto | 1 |
| `first-delivery` | Lunedì, ore 11:00: quattro colli allo scarico, tre scaffali vuoti nel retro, e un camion che sta entrando. Il latte non ha posto, perché vuole un arredo freddo | 1 |
| `first-line` | Lunedì, ore 08:34: il negozio è aperto, tre clienti in fila e nessuno alla cassa. Nella cassa 100 buste, altre 100 nel retro. È la partita del primo scontrino | 1 |
| `tenth-day` | Mercoledì della seconda settimana, giorno 10, ore 10:30: nove giorni di conti, con la domenica e il lunedì chiusi, un ordine, un arredo venduto e uno comprato. È la partita dei soldi | 1 |
| `full-plan` | I 26 arredi di CO-E7, pieni; nelle casse le buste. Nella fase 1 al posto dei due 037, che arrivano nella 2, ci sono due scaffali 002, rivolti anche loro a nord. Alla fine della fase anche una vetrata, una finestra e due pareti dipinte | 1 |
| `neighbourhood` | Mercoledì della seconda settimana, giorno 10, ore 10:00: un negozietto che ha venduto tutti i giorni, con cestini e carrelli, e un gruppo di ogni profilo in sala, tranne i tecnologici, che non trovano niente (CL-21), e gli abituali | 2 |
| `new-shelves` | Giovedì, giorno 4, ore 08:05: gli scaffali nuovi della fase 2 con i prodotti nuovi. Gli angolari, la gondola doppia con le due testate, i ripiani inclinati, i ganci, i cestelli, e i banchi di carne, pesce, frutta e verdura. Entro un minuto vero qualcuno prende un carrello, fa la spesa, paga e lo riporta | 2 |
| `everything` | Martedì della seconda settimana, giorno 9, ore 12:45: un negozio che ha su un ripiano ogni prodotto che oggi si vende, con i cestini dentro e una fila di carrelli fuori. È passata la prima settimana, e a mezzogiorno in sala c'è più di un carrello. Quando arriva un reparto si aggiungono qui i suoi ripiani: una prova si ferma se manca | 2 |
| `two-checkouts` | Lunedì, ore 10:32: due casse servite insieme da due cassieri, con dieci persone in fila a ognuna, e dei carrelli. Il proprietario è libero | 2 |
| `saturday` | Un supermercato nel sabato pieno: recensioni, rinunce di ogni tipo, spese a terra | 2 |
| `full-car-park` | Il parcheggio pieno, tre auto che aspettano, una in ingresso | 2 |
| `in-the-red` | Il saldo sotto zero, con una rata e le tasse che scadono | 2 |
| `two-hundred` | Un negozio grande con 200 clienti insieme, le auto e la sera | 2 |
| `night-shift` | Una squadra intera, con un turno che passa la mezzanotte | 3 |
| `hypermarket` | Tre piani e 400 clienti, all'ora di punta | 4 |

- **Una partita pronta non è un file salvato: è un elenco di mosse** in `src/ready/`. Le regole le rifanno in un attimo, in Node o nel browser. *Perché:* quando cambia il formato dei salvataggi non c'è niente da convertire. Se cambia una regola e una mossa non si può più fare, una prova dice quale.
- **`READY`, in `src/ready/index.ts`, è l'elenco di quelle che ci sono:** da lì le prende la pagina `/dev/ready/<nome>`. Per aggiungerne una si scrive un file accanto, con il nome, la partita nuova da cui parte e le mosse, ognuna con il suo istante; poi la si mette nell'elenco. Il modello è `first-day.ts`.
- **`/dev/ready/…` si apre in pausa**, sulla mappa piatta: la barra spaziatrice fa partire il tempo, il clic destro manda il proprietario. Con `?rules=stand-in` in fondo ci sono le regole finte, che partono da sole.
- Per arrivare a un ipermercato servirebbero mesi di gioco. Queste mosse possono quindi usare comandi che il giocatore non ha: dare soldi, un arredo già montato e rifornito, riempire di nuovo i ripiani, un cassiere già alla sua cassa, aprire un nodo, portare avanti il calendario. Stanno in `src/rules/commands/dev.ts`. *Perché lì e non in `src/ready/`:* lo stato lo cambiano solo le regole. Passano dagli stessi controlli di quelle vere: un arredo che non si potrebbe posare ferma la partita pronta, e si legge quale mossa.
- **Non possono finire online.** Le conosce solo chi rifà una partita pronta, che sta nel processo delle pagine di sviluppo; quello vero non le accetta, e nei suoi file non ci sono ✅. Se un giorno ci finissero la costruzione si fermerebbe, perché portano la parola `STAND_IN` delle controfigure.
- Una partita pronta non tocca gli slot. Per salvarla si usa il server finto.
- **Prima di cambiare il formato dei salvataggi**, `npm run saves:freeze` scrive ognuna di queste partite nel formato di adesso, in `tests/saves/`. Da lì in poi la prova delle conversioni le riapre tutte.

### Le pagine di sviluppo

Stanno in `src/app/dev/`, e il loro file si chiama `page.dev.tsx`: un nome che Next.js, di suo, non guarda. In `next.config.ts` glielo si fa guardare in due casi soli: 💡

```ts
const devPages = phase === PHASE_DEVELOPMENT_SERVER || process.env.DEV_PAGES === '1'
return { pageExtensions: devPages ? ['dev.tsx', 'tsx', 'ts'] : ['tsx', 'ts'], output: devPages ? undefined : 'standalone', … }
```

- **Con `npm run dev`**, sempre.
- **Con `DEV_PAGES=1` davanti a `npm run build` e a `npm start`**, solo sul Mac. Serve a misurare la scena di carico sul gioco costruito, che è più veloce di quello in sviluppo ([negozio-3d.md](tecnica/negozio-3d.md), 10). In più `/dev/load-test` riceve le intestazioni `Cross-Origin-Opener-Policy: same-origin` e `Cross-Origin-Embedder-Policy: require-corp`, che danno orologi più precisi. 📖 [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Performance_API/High_precision_timing) Lo fanno da soli `test:game` e `world:limits`, prima di accendere il sito delle prove. La costruzione normale fatta dopo non ne lascia traccia. ✅
- **Nell'immagine mai.** Il `Dockerfile` quell'opzione non la nomina, e `verify:image` chiede ogni volta le pagine `/dev/…` e pretende «non trovato».

✅ Provato con Next.js 16.5.3: la costruzione normale non lascia traccia di quelle pagine, nemmeno dentro i file; con l'opzione rispondono, con le due intestazioni.

---

## 13. Le basi della fase 1

Quelle della fase 2, che partono da un gioco già fatto, sono in [fasi/fase-2.md](fasi/fase-2.md), 2.

Le preparano **sei sottoagenti insieme**, ognuno con il suo ramo, la sua copia (sezione 17) e le sue cartelle. *Perché:* Manuel vuole che il lavoro si divida sempre, così si fa prima (decisione 31). Un punto è finito quando si vede ciò che c'è scritto in «Fatto quando». Ogni punto è almeno un commit.

| Chi | Ramo e copia | Punti | Dove scrive |
|---|---|---|---|
| **Progetto**, che unisce anche gli altri | `first-store-merge`, `merge` | 1, 2, 3, 13; del 12 i comandi suoi | I file della radice, `prisma`, `src/app` (tranne `dev`), `src/proxy.ts`, `src/server`, `scripts/app`, `public/fonts`; `tests/boundaries.test.ts`, `tests/setup`, `tests/server` |
| **Formati e testi** | `first-store-app`, `app` | 5, 8; del 9 il server finto | `src/shared`, tranne ciò che è di altri qui sotto; `src/text`, `src/stand-in/server`; `tests/shared`, `tests/text` |
| **Catalogo** | `first-store-rules`, `rules` | 4; del 9 le regole finte e `npm run play`; del 12 `rules:missing` | `scripts/rules`, `src/catalog`, `src/shared/paint-names.json`, `src/stand-in/rules`; `tests/catalog` |
| **Cuore** | `first-store-core`, `core` | 6, 7 | `src/rules`, `src/runtime`, `src/ready`, `src/app/dev/ready`; `tests/rules`, `tests/runtime` |
| **Modelli** | `first-store-models`, `models` | 10 e 11, la parte di Blender; del 12 `models:check` | `art`, `public/models`, `scripts/models`, `src/shared/symbols`; `tests/models` |
| **Negozio 3D** | `first-store-world`, `world` | 10 e 11, la parte nel gioco; del 9 la mappa piatta e le scatole; del 12 `world:limits` | `src/world`, `scripts/world`, `src/stand-in/world`, `src/app/dev/style`; `tests/world` |

Partono tutti insieme. Progetto consegna per primi i punti 1 e 2, Formati e testi i tipi del 5: appena ci sono si uniscono, e gli altri li prendono dal ramo della fase («Mezzo giro», [COME-SI-LAVORA.md](COME-SI-LAVORA.md)).

Si parte da un `main` che ha già un commit, con questi documenti. ✅ *Perché:* senza nessun commit il ramo nuovo prende il posto di `main`, che sparisce, e git non fa nessuna copia di lavoro.

Le risposte a ciò che chi le fa potrebbe chiedere, punto per punto, sono in [fasi/fase-1.md](fasi/fase-1.md), 3.

Dove è scritto «da AI Giants» si copia il file da `~/Desktop/MiniPCProgram/AI-Giants` e si cambiano nomi, porte e testi. Non si copiano mai file `.env`, tranne `.env.example`.

**1. Il progetto.**
- Da AI Giants: `.npmrc`, `.dockerignore`, `tsconfig.json`, `eslint.config.mjs`, `postcss.config.mjs`, `components.json`, `prisma.config.ts`, `next.config.ts`, `src/proxy.ts`, e `src/config/security-headers.ts`, che qui diventa `src/server/security-headers.ts`. Il `.gitignore` c'è già: si aggiungono `src/generated/`, `src/catalog/generated/` e `public/models/style-*/`.
- In `next.config.ts` le pagine di sviluppo (sezione 12). In `eslint.config.mjs`, fra le cartelle da saltare, `.worktrees/**`. *Perché:* ✅ da solo non la salta, e dalla cartella principale controllerebbe il codice di tutte le copie.
- `package.json` con le versioni e gli `overrides` della sezione 2. La prima volta `npm install`, che crea `package-lock.json`; poi sempre `npm ci`.
- Nel controllo del codice: un numero scritto a mano dentro `src/rules/` è un errore, tranne 0, 1, 2 e −1; un'attesa di cui nessuno guarda l'esito è un errore; un `catch` vuoto è un errore.
- *Fatto quando:* `npm run check` passa e `npm run dev` apre una pagina su `http://localhost:3010`. Se `npm audit` ha avvisi nuovi, prima si sentono il direttore e la loro fonte.

**2. Le cartelle e i confini.**
- L'albero della sezione 3, con un `index.ts` per cartella. `tsconfig.rules.json`, dal `tsconfig.sim.json` di AI Giants.
- `tests/boundaries.test.ts`, da `tests/unit/boundaries.test.ts` di AI Giants, con la tabella della sezione 3. `tests/setup/no-network.ts`, che fa fallire ogni prova che prova a uscire in rete.
- `src/shared/brand.ts` con il nome del gioco.
- *Fatto quando:* si mette apposta `import { Scene } from 'three'` e `Math.random()` in un file di `src/rules/`, e tutti e due fanno fallire `npm test`.

**3. Il database di sviluppo.**
- `compose.yaml` con PostgreSQL, sulla porta di quella copia (sezione 17); `prisma/schema.prisma` con le tabelle di [salvataggi.md](tecnica/salvataggi.md), 10; la prima migrazione.
- `npm run setup`, da `scripts/setup.ts` di AI Giants: sceglie le porte (sezione 17), crea `.env` se manca, con un segreto a caso che non mostra mai, controlla il Chromium (sezione 2), accende il database, crea quello delle prove e applica le migrazioni. Rifarlo non rompe niente.
- *Fatto quando:* da una cartella appena scaricata, `npm ci && npm run setup && npm run dev` basta per cominciare; e in due copie di lavoro, `merge` e `rules` (sezione 17), girano nello stesso momento sito e prove.

**4. Il catalogo.**
- `npm run catalog` come nella sezione 4, con i controlli di `CATALOGO.md` che diventano prove. Chi ha scritto i CSV ha già i suoi controlli in Python, una cinquantina, in `.bozze/w4/` (`controlla.py` e i file che usa): si riscrivono in TypeScript, e finché i due non dicono la stessa cosa il punto non è finito. Lì `rompi.py` rovina apposta il catalogo per vedere se i controlli se ne accorgono: si riscrive anche quello.
- `src/shared/paint-names.json`, con il nome inglese e il colore di partenza di ogni parte da colorare che c'è nei CSV ([formati.md](tecnica/formati.md), 10; AS-18). *Perché qui e non con i modelli:* senza, il catalogo non si può trasformare. Poi lo tengono i Modelli.
- `src/catalog/numbers/` con i soli valori che le basi usano. Gli altri li aggiunge chi costruisce la regola.
- *Fatto quando:* cambiando un prezzo nel CSV cambia nel gioco senza toccare altro; una virgola al posto di un punto ferma tutto con file, riga e colonna.

**5. I formati comuni.**
- `src/shared/` con i tipi di [formati.md](tecnica/formati.md), copiati da lì. Gli esempi di quel documento diventano prove: un tratto scritto e riletto dà gli stessi numeri.
- *Fatto quando:* le quattro officine possono scrivere il loro codice importando solo da `src/shared`.

**6. Il cuore delle regole.**
- Di [regole.md](tecnica/regole.md): tempo, coda delle sveglie, sorte, soldi, stato, impronta, comandi con controllo e motivo, movimenti della merce, mappe delle distanze; `canBuy` e `isAsked`, con le risposte di prima dell'albero.
- Con una sola fetta di gioco vera: la pianta di partenza (CO-07…12), la pausa (PA-43, PA-44) e il proprietario che cammina (PA-31, PA-37, PA-115…117).
- *Fatto quando:* l'esempio PA-E9 torna, cioè 17 caselle e 6,8 minuti; una partita fermata a metà, scritta, riletta e continuata dà la stessa impronta di quella mai fermata.

**7. I processi e la prima pagina.**
- Il processo delle regole con i suoi messaggi, il giornale delle mosse e la porta `src/runtime/client.ts`, l'unica che la pagina usa.
- `/dev/ready/first-day`, con la mappa piatta: il pavimento a quadretti, il proprietario che è un pallino, il clic destro che lo manda.
- *Fatto quando:* con la scheda nascosta per un minuto il negozio si ferma e poi riprende (PA-46), e nella console non c'è neanche un errore.

**8. I testi.**
- `src/text/it`, `src/text/en`, `format.ts` e la prova delle voci. Dentro ci sono le frasi di tutti i motivi e di tutti gli avvisi di [formati.md](tecnica/formati.md), 3 e 7, in italiano e in inglese.
- Un file per argomento, anche se ancora vuoto: motivi, avvisi, ciò che viene prima di giocare (`entry.ts`), barre, tablet, schede, arredi, manuale. *Perché:* nel primo giro ci scrivono in due, e così nessuno tocca il file dell'altro né l'indice.
- *Fatto quando:* togliendo una voce inglese il gioco non si costruisce più; se la si toglie dal manuale, voce intera o una sua riga, si ferma `npm test`.

**9. Le controfigure** della sezione 11, tutte e cinque.
- *Fatto quando:* con le regole finte la mappa piatta mostra cinque clienti che girano, un frigo che si svuota e un rifiuto con il suo motivo.

**10. Da Blender al gioco.**
- `art/kit.py`, `art/build.py`, `art/style.py` e un solo arredo, lo scaffale 001, come dice [modelli.md](tecnica/modelli.md). `npm run models`, `models:check`, `models:show`.
- `src/world/` quanto basta a mostrarlo sul pavimento, con la telecamera e la luce di [negozio-3d.md](tecnica/negozio-3d.md).
- La strada dello scaricamento: indirizzo con l'impronta e versione già compressa (sezione 14).
- *Fatto quando:* `npm run models -- furniture 001` cambia lo scaffale che si vede nel gioco, e due esecuzioni danno lo stesso file.

**11. Carattere e simboli.**
- Il carattere è **Archivo**, normale e stretto (AS-39). Con l'ok di Manuel è già sul Mac dal 25 dicembre 2026, in `.bozze/carattere/`: si copia in `public/fonts/`, con la licenza `OFL.txt` accanto. ✅ I file sono identici a quelli dell'archivio ufficiale, [github.com/Omnibus-Type/Archivo](https://github.com/Omnibus-Type/Archivo), cartella `fonts/webfonts`; il commit da cui vengono è in `da-dove.txt`.
- **I file separati, non quello variabile**, che Blender legge solo nel peso normale ([modelli.md](tecnica/modelli.md), 2). Per cominciare quattro: `Archivo-Regular`, `Archivo-SemiBold`, `ArchivoCondensed-Regular` e `ArchivoCondensed-SemiBold`, in `.woff2`, circa 52 kB l'uno 📖. 💡
- `src/shared/symbols/`, con un simbolo solo, il cestino. Gli altri undici sono la prima cosa che l'officina Modelli consegna nel giro 1: servono a «Nuova partita».
- *Fatto quando:* le stesse lettere e lo stesso cestino si vedono nella pagina, disegnati su una confezione di prova e, solidi, su una targa di prova fatta da Blender con cinque lettere. La targa serve solo a provare la strada, e non va in git. E un numero che cambia non balla (AS-39).

**12. Le prove.**
- Tutti i comandi della sezione 9 esistono e girano, anche quelli che per ora hanno poco da controllare. `rules:missing` legge i capitoli e [fasi/fase-1-regole.csv](fasi/fase-1-regole.csv).
- *Fatto quando:* `npm run verify` passa. `rules:missing` e `models:check`, con `-- --phase 1`, stampano ciò che resta da fare in questa fase; il primo dice anche di chi è, e in quale giro. Con `--all` si fermano tutti e due.

**13. Docker.**
- `Dockerfile` da AI Giants, con in più `public/` e i CSV, che vanno anche in `.dockerignore`. `npm run verify:image` costruisce l'immagine, la accende su un database vuoto, applica le migrazioni, e controlla che la prima pagina e `/api/health` rispondano e che `/dev/ready/first-day` dica «non trovato».
- Chi costruisce account e salvataggi aggiunge qui la sua parte: crea un account (giro 1), salva una partita e la rilegge (giro 2).
- *Fatto quando:* passa due volte di fila, e alla fine non resta acceso niente.

**Che cosa non si fa nelle basi:** nessun'altra regola dei capitoli, nessuna schermata finita, nessun modello oltre lo scaffale. Chi le prepara consegna al direttore l'elenco dei punti con il loro «Fatto quando», e che cosa è venuto diverso.

**Poi un altro sottoagente le prova:** rifà uno per uno i «Fatto quando» e cerca di farli fallire. Quando passano tutti, il direttore dà il via alle officine. *Perché:* sopra le basi lavorano in cinque, e uno sbaglio qui si scoprirebbe solo a fine giro.

**Da quel momento sul ramo della fase scrive direttamente solo il direttore, e solo i documenti.** Aperture, unioni e cambi ai formati si fanno su `first-store-merge`, un sottoagente alla volta. Il ramo della fase va avanti fino a lì quando le prove passano ([COME-SI-LAVORA.md](COME-SI-LAVORA.md), «Rami e cartelle»).

### Dopo le basi: due strade insieme

```
basi ─┬─ sosta sullo stile (Modelli, Negozio 3D) ─ Manuel sceglie ─ giro 1 di Modelli e Negozio 3D ─┬─ unione
      └─ apertura del giro 1 ─ giro 1 di Regole e di Sito e tablet ────────────────────────────────┘
```

*Perché insieme:* lo stile dei modelli non cambia né le regole né le schermate.

**La sosta sullo stile** la fanno due sottoagenti, ognuno sul ramo della sua officina.
- **Modelli** fa scaffale, frigo, pasta, latte, yogurt, collo e un pezzo di muro e una persona con cinque movimenti, nello stile che Manuel ha scelto (AS-12; [modelli.md](tecnica/modelli.md), 11).
- **Negozio 3D** fa la pagina `/dev/style` e, in `src/world/`, quanto basta a quella scena ([negozio-3d.md](tecnica/negozio-3d.md), 3). Comincia con le scatole. Quando un modello è pronto, chi unisce gli porta i programmi di `art/` («Mezzo giro», [COME-SI-LAVORA.md](COME-SI-LAVORA.md)), e lui li esegue: i modelli di prova non vanno in git. Anche questo passa da `first-store-merge`: se lì si sta scrivendo l'apertura del giro 1, chi unisce aspetta che sia finita, o il contrario.
- **Non è lavoro da buttare:** è l'inizio vero di `people.ts`, `goods.ts`, `labels.ts` e `building.ts`.
- *Fatto quando:* la scena di AS-11 gira a 60 fotogrammi al secondo, la telecamera si muove, e Manuel ha detto se il passo gli va bene.

**L'apertura del giro 1** la fanno in tre insieme, ognuno sul suo ramo: chi ha fatto il cuore scrive la posa, chi ha fatto il catalogo le pagine del tablet e le regole finte, chi ha fatto formati e testi ciò che serve alle schermate. *Perché in tre:* le parti non si toccano, e le officine partono prima. Scrivono ciò che serve a due di quelli che poi lavorano insieme:
- `src/rules/placement/`, intero per la fase 1 ([regole.md](tecnica/regole.md), 7). Con quello le Regole decidono, e il Negozio 3D colora la sagoma.
- I tipi delle pagine del tablet di questo giro ([formati.md](tecnica/formati.md), 6): `bar`, `build` e le schede di ciò che si posa. Le Regole le riempiono, Sito e tablet le mostra.
- Nelle regole finte (sezione 11) quelle pagine, piene e vuote, e ciò che succede a un arredo comprato: prima la sagoma, poi il pacco.
- Ciò che serve ai due di Sito e tablet: `src/ui/theme.css`; in `src/ui/parts/` il pulsante con il suo motivo, la casella di testo, la conferma, l'avviso a tutto schermo e la ⓘ; `src/ui/game/`, la schermata del negozio, ancora vuota. La apre «Nuova partita», la riempie chi fa le barre. In più la lingua, la misura della finestra e la porta di quella schermata, che sono in [fasi/fase-1.md](fasi/fase-1.md), 2.
- *Fatto quando:* i 26 arredi di `full-plan`, posati uno dopo l'altro, sono tutti verdi; ogni controllo di CO-54, e ogni motivo di CO-80 per un pezzo di muro, che può scattare nella fase 1 ha una prova che fa diventare rossa la sagoma; e le regole finte rispondono a ogni pagina di questo giro.

**Anche l'apertura la prova un altro**, prima che le officine partano. Che cosa scrivono quelle dei giri 2, 3 e 4 è in [fasi/fase-1.md](fasi/fase-1.md), 2.

### Da dove comincia ogni officina, nel giro 1

| Chi | Prima cosa | Poi | Come prova da solo |
|---|---|---|---|
| **Regole** | Lotto, edificio e griglia; acquisto e consegna, sulla posa già pronta | Orologio, pausa e calendario; le pagine del tablet di questo giro | Mappa piatta e `npm run play` |
| **Modelli** | I dodici simboli, che servono a «Nuova partita», e i pezzi della struttura | L'insegna; i dieci arredi della fase, da cinque kit, e la scatola del pacco; prato, strada, alberi e case intorno | `models:check` e `models:show` |
| **Negozio 3D** | Telecamera ed edificio aperto dall'alto, con le regole finte | La sagoma, con `rules/placement`; la selezione; la luce del giorno; l'insegna, anche in «Nuova partita»; ciò che sta intorno al lotto | Regole finte, e scatole al posto dei modelli |
| **Sito e tablet: account e server** | Registrazione e accesso, sul server vero | Il controllo del browser, il menu, «Nuova partita», il caricamento | `npm run test:server`; il server finto, che risponde tardi o dice di no |
| **Sito e tablet: barre e tablet** | Le due barre e la scheda, con la mappa piatta | «Costruisci», i tasti, i messaggi, la finestra minima | Regole finte, che a richiesta rifiutano |

- **Quale regola è di chi**, giro per giro, è in [fasi/fase-1.md](fasi/fase-1.md), 1; le risposte a chi comincia sono nella 3. L'elenco completo è in [fasi/fase-1-regole.csv](fasi/fase-1-regole.csv).
- **Chi ha bisogno di un formato che manca** non lo aggiunge: lo dice al direttore ([COME-SI-LAVORA.md](COME-SI-LAVORA.md), «I formati comuni»).
- Che cosa si fa nei giri dopo è in [PIANO.md](PIANO.md). Si riparte dalle stesse porte: ogni officina toglie la controfigura appena il pezzo vero arriva sul ramo della fase.

**Sito e tablet in due**, nei giri 1 e 2. Ognuno ha il suo ramo e la sua copia (sezione 17), e nessuna cartella è di tutti e due: 💡

| | Account e server | Barre e tablet |
|---|---|---|
| Ramo | `first-store-account` | `first-store-app` |
| Schermate | Quelle che SC-16 mette «Fuori dalla partita»; nel giro 2 la pagina «Partita» delle impostazioni e lo stato del salvataggio | Quelle «Nel negozio» e «Nel tablet». L'ingranaggio lo mette lui, e apre la pagina dell'altro |
| Dove scrive | `src/server`, `src/proxy.ts`, `prisma`, `scripts/app`, `src/stand-in/server`; `src/app`, tranne `dev/ui`; in `src/ui` solo `entry/` e `game-page/`; `src/save`; per conto del direttore `src/shared`, tranne `pages/` durante l'apertura e le voci dei Modelli | Il resto di `src/ui`, con `theme.css` e `parts/`; `src/app/dev/ui`; `public/fonts` |
| In `src/text` | `entry.ts` e il file dei salvataggi, nelle due lingue | Gli altri file |
| Prove | `tests/server`, `tests/save`, `tests/ui/entry`, `tests/ui/game-page` | Il resto di `tests/ui`, `tests/text` |

**Regole in due**, nel giro 2. *Perché:* è il giro con più regole, e si dividono bene fra chi muove le persone e chi fa arrivare la merce. 💡

| | Il lavoro delle persone | La merce che arriva, e gli avvisi |
|---|---|---|
| Ramo e copia | `first-store-core`, `core` | `first-store-docs`, `rules` |
| In `src/rules` | `people/`, `walk/`; in `commands/` proprietario, arredi e ripiani; in `goods/` `passages.ts` e `stow.ts` | `goods/`, in file nuovi per ordine, consegna, scarico e moduli; `notices/` |
| In `src/rules/pages/` | `furniture`, `assign`, `sale`, `owner`, `product` | `order`, `cart`, `orders`, `stockroom`, `dock`, `truck`, `notices` |

- **Chi dei due ha bisogno di un pezzo dell'altro** lo chiede al direttore, come fra due officine. Vale per tutte e due le coppie.
- **Nel CSV le regole dei giri 3 e 4 sono ancora di «Sito e tablet»:** se si resta in due, si dividono all'apertura del giro, come queste.

---

## 14. Online

Solo nella fase 5 (decisione 25). Si fa come AI Giants, che gira sullo stesso mini PC: si copiano `Dockerfile`, `compose.production.yaml`, `deploy/` e `.github/workflows/deploy.yml`, e si cambiano nomi, porte e percorsi.

**Che cosa succede quando si aggiorna `main`:** il mini PC riceve il codice, costruisce il gioco in Docker, rifà le prove su un database vuoto, copia il database vero, applica le migrazioni, accende la versione nuova accanto alla vecchia, la controlla da internet e solo allora scambia le due. Se un passo fallisce resta quella di prima.

**I comandi sul mini PC li lancia Manuel** (`sudo retail-empire …`): `stato`, `log`, `riavvia`, `backup`, `ultimi-account`, `togli-account`, `prova-ripristino`, `ripristina`, `registrazione`. `stato` dice anche quanto disco resta, e se una copia della notte non è partita. Tre sono nuovi ([salvataggi.md](tecnica/salvataggi.md), 3 e 10):

- `rimetti` riporta in uno slot la copia di prima di un aggiornamento;
- `spazio` cambia quanto disco si dà alle partite;
- `libera-spazio` fa posto quando il disco è quasi pieno.

**Ognuno dice con parole semplici che cosa sta per fare, e chiede conferma prima di togliere qualcosa.**

A differenza di AI Giants **non c'è `password`**: chi la dimentica può solo farsi cancellare l'account (PA-10, PA-13).

**Che cosa è diverso da AI Giants**

| Che cosa | Qui | Perché |
|---|---|---|
| I modelli | Si chiedono a `/models/<impronta>/<nome>.glb`. Il sito accetta solo i nomi scritti in `index.json` e manda la versione brotli preparata durante la costruzione. Chi non legge brotli riceve l'originale. Allo stesso modo viaggiano i disegni delle confezioni, `/models/<impronta>/packs.json`: sono un dato, che il gioco legge e controlla passo per passo, e mai un pezzo di programma Con un'impronta che non è quella di adesso risponde «non trovato» | Cambia il modello, cambia l'indirizzo: nessuno vede mai un modello vecchio con un gioco nuovo (guida 108). Per questo il gioco porta con sé `index.json`, con un import, e non lo scarica |
| La strada dei modelli | Sta in `src/pages/api/models/`, l'unica di quel tipo | Alle strade di `src/app` e a `src/proxy.ts` Next 16.5.3 toglie sempre l'intestazione `Content-Encoding`: il browser riceverebbe un file compresso senza saperlo. ✅ Provato in Chromium: lo scaffale 001 viaggia in 7 kB invece di 50 |
| La cache | `Cache-Control: public, max-age=31536000, immutable`, nessun cookie, e una regola di Cloudflare per `/models/*` | Cloudflare tiene da solo immagini, stile e JavaScript, ma i `.glb` non sono nel suo elenco. 📖 [Cloudflare, Default cache behavior](https://developers.cloudflare.com/cache/concepts/default-cache-behavior/) |
| Il peso dei salvataggi | Fino a 3 MB, contro i 30 kB di AI Giants, con un limite allo spazio che Manuel cambia quando vuole | Una partita da ipermercato pesa 1,92 MB dopo 365 giorni ✅. Quando lo spazio sta per finire arriva un avviso a lui; quando finisce si fermano solo le registrazioni nuove. Se il disco è quasi pieno il sito smette di salvare, e le copie aspettano nei browser (PA-126; [salvataggi.md](tecnica/salvataggi.md), 10) |
| Le copie del database | Sette notti e tre domeniche, non ventotto notti 💡 | I salvataggi sono già compressi: ogni copia pesa quanto tutto il database. Ciò che si cancella sparisce comunque entro un mese |
| Le pagine di sviluppo | Nell'immagine non esistono (sezione 12) | Ci sono comandi che regalano soldi |

**Aggiornare mentre qualcuno gioca.** Ogni versione ha un suo nome, l'impronta del commit, e i suoi file hanno indirizzi nuovi. Chi stava giocando continua con quella che ha già in memoria. Il segnale dei 30 secondi porta indietro il nome della versione online: se è diverso, il gioco salva e propone di ricaricare. Lo stesso succede se chiede un modello o un pezzo di programma della versione prima, che sul sito non c'è più: non lo sostituisce mai con uno nuovo.

**Di ogni versione resta scritto** (guida 106): impronta del commit, nome dell'immagine Docker, `format` dei salvataggi. Da lì si rifà qualunque errore, modelli compresi: la versione di Blender è in `index.json`, nello stesso commit. Sul mini PC restano le immagini delle ultime versioni, come in AI Giants. Rimettere quella di prima si può solo se il `format` è lo stesso ([salvataggi.md](tecnica/salvataggi.md), 3).

**Prima di aprire al pubblico** (guida 99)
1. Una copia ripristinata davvero, con `prova-ripristino`, e due partite riaperte da lì.
2. Due browser sullo stesso account e due account diversi, sul sito vero.
3. Helium, poi Safari, Firefox e un PC Windows senza scheda grafica potente, a 1280×720 e a 1920×1080, nelle tre qualità. Gli ultimi tre li prova Manuel (decisione 60).
4. Un salvataggio fatto prima di un aggiornamento, riaperto dopo.
5. Venti account insieme che scaricano tutto da zero e salvano: quanti dati escono, quanto tarda la conferma, quante richieste falliscono. Si misura con gli altri siti del mini PC accesi.

**Lo fa Manuel:** l'indirizzo `retailempire.mezzalab.eu` nel tunnel di Cloudflare, la regola di cache per `/models/*`, i comandi sul mini PC.

---

## 15. Le prove dal 23 al 25 dicembre 2026

Un prototipo in JavaScript, che non fa parte del gioco: tre piani, scaffali, casse, clienti con una lista che camminano, si ostacolano, prendono, fanno la fila, pagano ed escono. Mac M4 Pro, Node 24.3.0, con altri programmi al lavoro (circa tre processori occupati su dodici). Un passo delle regole ha **100 millesimi di secondo** a disposizione. Dov'è scritto «99 su 100», novantanove passi su cento durano meno.

Folla, salvataggi e «stessa partita» li ha rifatti da zero, con programmi suoi, anche chi ha controllato questi documenti. Le tabelle sono quelle di dopo le sue correzioni.

**In queste prove le persone si ostacolavano:** una per casella, con chi cede il passo. Dalla decisione 77 si attraversano. Un passo ha quindi meno da fare, e i tempi qui sotto dovrebbero solo scendere ❓.

**Quanto dura un passo**, con in più 40 dipendenti che si muovono:

| Clienti insieme | Tre piani da 60×40, 6 casse: media · 99 su 100 · il più lungo | Isolato intero, 120×84 su tre piani, 16 casse |
|---|---|---|
| 50 | 0,02 · 0,12 · 1,2 ms | 0,08 · 0,68 · 2,7 ms |
| 100 | 0,02 · 0,12 · 0,4 ms | 0,09 · 0,69 · 1,4 ms |
| 200 | 0,05 · 0,21 · 1,1 ms | 0,10 · 0,70 · 3,7 ms |
| 400 | 0,11 · 0,30 · 2,1 ms | 0,18 · 0,82 · 3,0 ms |

- Nel motore di Chrome e in quello di Safari i tempi cambiano di un decimo.
- **Una giornata da ipermercato**, circa 1.120 gruppi e fino a 250 insieme, si rigioca in 1,0-1,2 secondi. Una da negozietto in 1,6 millesimi.

**Stesso inizio, stesse mosse, stessa partita**, su tre semi diversi. Danno la stessa impronta: due giornate rifatte; una salvata a metà e riaperta; una salvata e riaperta 149 volte; la stessa giornata in Node, nel motore di Chrome e in quello di Safari. Con due casse chiuse dalle 17 arrivano gli stessi gruppi, con le stesse liste, la stessa pazienza e gli stessi soldi, e il risultato cambia: è ciò che chiede CL-13.

**La partita più pesante che riesco a immaginare**, dopo 365 giorni e con tutto ciò che si conserva ([salvataggi.md](tecnica/salvataggi.md), 1): 10.926 gruppi con i loro ricordi, 9.160 visite in otto giorni, oggi compreso, con 102.934 articoli, 24.000 incarichi, 1.500 arredi, 4.500 ripiani, 70 persone in squadra, 229 ladri.

| | Peso | Compresso |
|---|---|---|
| Scritta nel modo più comune, un oggetto per riga | 20,9 MB | 2,84 MB |
| **Scritta per colonne** | 6,8 MB | **1,92 MB** (circa 2,05 con la compressione del browser) |

**Il salvataggio non si sente.** Con 5 MB di testo le regole stanno ferme 35-41 millesimi di secondo; a comprimere ci pensa l'altro processo, in 113-126. Durante tre salvataggi di fila la distanza fra due messaggi alla vista resta fra 89 e 110 millesimi: nessun singhiozzo. Con i 6,8 MB della partita più pesante, in proporzione, circa 55 e 170 ❓.

**Il ponte fra regole e vista**, con 400 clienti: di solito 50 tratti a passo, cioè 1,6 kB, al massimo 77 (2,5 kB). Prepararli costa 0,02 ms, il viaggio 0,04.

**Le strade.** Una mappa delle distanze di 2.400 caselle si calcola in 0,05 ms, e dà la stessa strada di una ricerca completa in 327 casi su 327. Tenerne in memoria al massimo mille costa 39 MB e un passo medio di 0,40 ms con 400 clienti sparsi nell'isolato. Con cento il passo sale a 7,9 ms, senza limite scende a 0,14 ma servono 92 MB.

**La folla: perché le persone si attraversano** (decisione 77). Sono le misure di quando si ostacolavano. Circa duemila sabati pieni, con le piante e le visite dei capitoli 4 e 5, e quasi 800.000 gruppi: 1.088 con le prime liste della spesa, 960 con quelle di oggi, che sono più lunghe. Nessuno è rimasto dentro, ma in tanti casi ci voleva troppo. La tabella è quella di oggi, l'ha rifatta con lo stesso programma chi ha controllato il capitolo 4. Non conta la pazienza, né chi alla chiusura smette di cercare (CL-142): nel gioco vero si esce prima. «Senza ostacoli» è quanto dura la visita se le persone si attraversano, cioè nel gioco di adesso.

| Negozio e larghezza delle corsie | Visita senza ostacoli | Visita con gli ostacoli | Vuoto, al più tardi, dopo la chiusura | Lo stesso, con corsie senza uscita |
|---|---|---|---|---|
| Minimarket, 1 casella | 33 min | 53 min | 1,5 ore | 2,1 ore |
| Minimarket, 2 · 3 · 4 | 32 · 32 · 32 | 35 · 35 · 36 | 1,0 · 1,0 · 0,9 | 1,1 · 0,9 · 0,9 |
| Supermercato, 1 casella | 58 | 221 | 6,7 | 10,3 |
| Supermercato, 2 · 3 · 4 | 57 · 56 · 55 | 96 · 72 · 72 | 3,1 · 1,9 · 2,4 | 5,2 · 3,0 · 2,2 |
| Ipermercato, 1 casella | 96 | 343 | 11,0 | 16,7 |
| Ipermercato, 2 · 3 · 4 | 100 · 97 · 97 | 173 · 147 · 142 | 6,4 · 4,7 · 5,7 | 9,3 · 6,8 · 5,5 |

- **Con corsie da una casella** la visita durava il 280% in più nel Supermercato e il 255% nell'Ipermercato, che con corsie senza uscita poteva metterci quasi diciassette ore a svuotarsi. Anche con corsie da due durava il 70% in più nel primo, il 75% nel secondo.
- Nella prova peggiore, con corsie da due caselle in su, il Supermercato si svuota dopo 5,5 ore e l'Ipermercato dopo 6,9. Con le prime liste bastavano circa due ore e quattro. Un secondo programma, scritto a parte, dice la stessa cosa.
- Con le regole scritte all'inizio nei capitoli, quattro ore dopo la chiusura c'erano ancora dentro fino a 316 gruppi. Per non bloccarli servivano cinque modi di fare un passo, un ordine delle precedenze e la strada di ognuno nel salvataggio.

**I salvataggi non si perdono.** Storie a caso con due computer e fino a tre finestre: richieste e risposte che si perdono o arrivano minuti dopo, ore senza rete, schede chiuse di colpo, computer che si addormentano, «Esci», «Continua», caricamenti dal menu e mentre si gioca, slot eliminati, il sito tornato alla notte prima. 20.000 storie per riga, circa 1,4 milioni di invii ognuna. «Danno» vuol dire una copia sparita, o tornata, senza che il giocatore l'abbia scelto.

| Regole di [salvataggi.md](tecnica/salvataggi.md) | Storie con un danno |
|---|---|
| **Tutte** | **0** |
| **Tutte, e il sito torna alla copia della notte** | **0** |
| **Tutte, e il sito torna a una notte in cui la partita non era ancora nata** | **0** |
| Senza dire quale copia si sostituisce (`after`) | 19.812 |
| Una riga sola per slot nel browser | 17.434 |
| Prima si sostituisce e poi si conserva, al contrario di PA-118 | 16.222 |
| Caricando lo slot 2 o 3 si guarda la data del sito, non `base` | 10.541 |
| Caricandolo si guarda quando la copia è stata fatta | 8.904 |
| Chi prende il posto di una copia che aspetta non ne eredita `after` | 4.563 |
| Una copia nuova può coprirne una che il giocatore non ha mai visto | 905 |
| Davanti a uno slot vuoto non si guarda se il sito conosce `after` (`knew`) | 275; 742 se la partita era nata dopo la copia della notte |
| Uno slot eliminato dimentica i codici | 307 |
| Eliminando uno slot si mostra solo la copia più nuova | 151 |
| Una finestra fermata toglie tutte le sue copie dello slot 1 | 49 |
| Giocando si spediscono anche le copie di altre partite, e `after` è ciò che il sito ha appena detto di avere | 17 |
| Senza la regola della finestra sola | 0, con il 13% di domande in più |
| Senza l'elenco delle copie già mandate | 0, con il 5% di domande in più |

**Il programma di chi ha controllato conta in modo più severo** ([salvataggi.md](tecnica/salvataggi.md), 8). Questa tabella torna, ma lui ha trovato altri due difetti: un'eliminazione ripetuta che il sito non riconosceva, in 3 storie su 20.000, e una partita appena conservata che spariva dopo un ritorno alla notte, in 5 su 40.000. Con il codice dell'eliminazione e `kept`, e tutte le altre regole insieme: **165.000 storie, nessun danno**. Ci sono anche il disco pieno per qualche ora, eliminazioni frequenti, «Carica» premuto di continuo mentre si gioca e storie di due giorni.

**La password.** Trasformarla in un codice che non si può rileggere dura 111 ms e chiede 32 MB, con i numeri di [salvataggi.md](tecnica/salvataggi.md), 7.

**La formula dei prezzi senza `Math.exp`.** Fatta di sole somme e moltiplicazioni sbaglia al massimo alla quindicesima cifra. La tabella dei prezzi massimi si prepara in 0,8 ms e sta entro 0,05 punti dalla formula di SO-08.

**Che cosa queste prove non dicono.** Il prototipo non aveva recensioni, incarichi veri, energia, umore, furti e consegne. Non è stato provato in Firefox, né su un computer lento. ❓

---

## 16. Le pagine della guida

La guida descrive un gioco fatto con Godot. Qui conta che cosa deve succedere, non con quale programma.

| Pagina | Resta | Cambia | Dove |
|---|---|---|---|
| 98 | Percorsi e comandi sono proposte, da decidere quando si costruisce | – | Questo documento |
| 99 | Prima il disegno, poi un pezzo piccolo ma vero, poi il resto. Si pubblica solo dopo aver ripristinato una copia | L'ordine è quello delle cinque fasi. Niente prova privata sul mini PC prima della quinta (decisione 25) | [PIANO.md](PIANO.md); 14 |
| 100 | Il negozio di prova: cassa, due scaffali, frigo, dieci prodotti, cinque clienti | Il dipendente arriva nella fase 3 | 12, `first-fridge` |
| 101 | Ogni cosa ha un id che non cambia e la stessa scheda | La scheda è una riga dei CSV | 4 e 5 |
| 102 | Il frigo 017 si fa per primo e si prova salvando e riaprendo | Blender guidato da programmi, `.glb` | [modelli.md](tecnica/modelli.md) |
| 103 | Un controllo segnala codici doppi, forme e miniature mancanti | – | 4; [modelli.md](tecnica/modelli.md), 7 |
| 104 | Un gruppo ha sempre lo stesso aspetto | Si salvano solo il seme e l'edizione del guardaroba: l'aspetto si ricalcola | [regole.md](tecnica/regole.md), 4; [formati.md](tecnica/formati.md), 4 |
| 105 | Davanti al frigo prendono tutti insieme (decisione 77), il pezzo passa di mano una volta sola | «Distribuire i calcoli nel tempo» non serve: un passo dura 0,2 ms su 100 ✅ | [regole.md](tecnica/regole.md), 6 e 9 |
| 106 | Una casella è un metro; una cosa per commit; di ogni versione si scrive com'è fatta | `tools/`, `game/`, `web/` diventano `art/`, `scripts/`, `src/` | 3 e 14 |
| 107 | Lingua prima dell'accesso, controllo del browser prima dei modelli, scaricare e preparare sono due passi distinti, «Riprova» | – | 7 |
| 108 | Ogni versione ha indirizzi nuovi; mai mescolare file di versioni diverse; si ricarica dopo aver salvato | L'impronta di ogni file al posto di una cartella `r42` | 14 |
| 109 | Il negozio gira nel browser, il sito tiene account e slot, il browser non parla mai con il database | Le regole hanno un processo tutto loro | 1 |
| 110 | Gli indirizzi per leggere, scrivere ed eliminare uno slot; ogni richiesta controlla chi sei e di chi è lo slot. I file del gioco sono pubblici: lì dentro non c'è mai niente di segreto | In più gli indirizzi per la finestra che gioca e per copiare uno slot | [salvataggi.md](tecnica/salvataggi.md), 4 |
| 111 | Prima piani e arredi, poi le persone; le strade si ricalcolano; revisione e formato sono due numeri diversi | La partita non è un campo JSONB ma un file compresso: il database non deve leggerla, e pesa quattro volte meno | [salvataggi.md](tecnica/salvataggi.md), 1-3 |
| 112 | La prova del latte: 24 → 23, 1,60 € in più, uno scontrino, 2 XP, revisione 41 → 42 | Si confronta il codice a caso della copia, non il numero della revisione: tornando a un salvataggio della notte i numeri si ripetono, i codici no | ME-E11; PA-E7; `first-fridge` |
| 113 | «Salvato» solo dopo la conferma; la stessa richiesta rimandata dà la stessa conferma; la copia del browser appartiene ad account e slot; una finestra sola scrive | – | [salvataggi.md](tecnica/salvataggi.md), 4-6 |
| 114 | Sito e database in due contenitori, rete interna, password fuori dal codice | Lingua, volumi e qualità restano nel browser, non nell'account: ogni computer ha i suoi | 14; [formati.md](tecnica/formati.md), 2 |
| 115 | Un comando solo per pubblicare, e un controllo dopo l'avvio | Lo lancia GitHub, sul mini PC, dopo un aggiornamento di `main` | 14 |
| 116 | Si converte una copia, si controllano id, pezzi, saldo e XP, l'originale resta | Le partite vecchie si convertono quando si aprono, nel browser: il sito non sa leggerle | [salvataggi.md](tecnica/salvataggi.md), 3 |
| 117 | Prove con 50, 100, 200 e 400 clienti, più browser, tre qualità, due finestre, turno di notte, molti account insieme | – | 9, 10 e 14; [negozio-3d.md](tecnica/negozio-3d.md), 10 |

---

## 17. Le copie di lavoro e le loro porte

Ogni copia di lavoro ([COME-SI-LAVORA.md](COME-SI-LAVORA.md), «Rami e cartelle») ha le sue. Così tutti provano nello stesso momento.

| Copia | Sito in sviluppo | Sito acceso dalle prove | Database |
|---|---|---|---|
| Cartella principale | 3010 | 3011 | 55439 |
| `rules` | 3020 | 3021 | 55440 |
| `models` | 3030 | 3031 | 55441 |
| `world` | 3040 | 3041 | 55442 |
| `app` | 3050 | 3051 | 55443 |
| `merge` | 3060 | 3061 | 55444 |
| `account`, quando Sito e tablet sono in due | 3070 | 3071 | 55445 |
| `core`, dalle basi della fase 1 | 3080 | 3081 | 55446 |
| `test-a`, per chi prova | 3090 | 3091 | 55447 |
| `test-b`, per chi prova | 3100 | 3101 | 55448 |
| `scene`, quando il negozio 3D si fa in due | 3110 | 3111 | 55449 |
| `sounds`, per i suoni della fase 1 | 3120 | 3121 | 55450 |
| `cards`, per le schede di ciò che si sceglie | 3140 | 3141 | 55452 |

✅ Il 25 dicembre 2026 erano libere, e nessun altro progetto della cartella le nomina; quelle di `scene` lo erano il 26. Il database si raggiunge solo da questo Mac.

- **Una copia nuova** si prepara, dalla cartella principale, con `git worktree add -b first-store-rules .worktrees/rules first-store`, che crea anche il ramo dell'officina da quello della fase; poi lì dentro `npm ci` e `npm run setup`.
- **Le copie nascono tutte prima delle basi**, tranne tre che nascono quando le basi finiscono: `account`, `test-a` e `test-b`. Appena il punto 3 è unito, in ognuna `git merge first-store`, `npm ci` e `npm run setup`.
- **`scene` è nata per ultima**, il 26 dicembre, dal ramo `first-store-world`: lì un'altra persona costruisce ciò che nel negozio 3D sta fermo, e chi ha cominciato fa le persone.
- **`test-a` e `test-b` sono di chi prova**, sui rami `first-store-test-a` e `first-store-test-b`. *Perché:* chi prova non è chi ha scritto, e rompe il codice apposta. Con una copia sua lo fa senza disturbare chi costruisce, e in due provano nello stesso momento.
- **Una copia che non serve più**, come `account` quando Sito e tablet torna uno solo, si lascia ferma: unito il suo ramo, lì dentro `docker compose stop`. La cartella resta: toglierla vuol dire cancellarne una intera, e si chiede a Manuel.
- **Dalla fase 2 le copie ci sono già.** Lì dentro nasce solo il ramo nuovo: `git switch -c customers-rules customers`, poi sempre `npm ci` e `npm run setup`, perché le basi della fase nuova possono aver cambiato pacchetti e database. ✅ Un altro `git worktree add` nella stessa cartella dà un errore.
- **`npm run setup` sceglie le porte** dal nome della cartella e le scrive nel suo `.env`, insieme all'indirizzo per l'accesso, che contiene la porta. Che cosa vuol dire ogni valore lo spiega `.env.example`. Si rilancia quando un'unione porta una migrazione, e per riaccendere il database dopo aver spento il Mac: rifarlo dura due secondi. ✅
- **`npm run setup` non prende mai il database di un'altra cartella.** Se quel nome è già di un'altra si ferma, dice quale è, e non cambia niente. ✅ *Perché:* una copia scaricata altrove ha il nome e le porte della cartella principale: userebbe le sue partite, e chi poi la pulisce le cancellerebbe. Chi vuole provare il progetto da una cartella appena scaricata le dà prima un nome e delle porte sue, nel `.env`.
- **`npm run dev` e `npm start` passano da `scripts/app/serve.ts`**, che legge il `.env` e dà la porta a Next.js: la prima o la seconda. ✅ *Perché:* da solo Next.js non la prende da lì 📖 [Next.js, CLI](https://nextjs.org/docs/app/api-reference/cli/next), e con `node --env-file` non parte ✅.
- **`npm run showcase` è la vetrina**, per chi vuole guardare e provare il gioco mentre si costruisce. Accende il database della copia, costruisce il gioco con le pagine di sviluppo, ne fa una copia in `.showcase` e la lascia accesa sulla prima porta, che risponde solo a questo Mac. Alla fine dice gli indirizzi e il suo numero. ✅ *Perché in una cartella sua:* `verify` e le prove rifanno `.next`, e cambierebbero i file sotto le mani di chi sta giocando.
  - **La volta dopo prende il posto di quella di prima**, ma solo se è davvero lei: la riconosce dalla porta e dalla cartella in cui lavora. Se su quella porta c'è un altro programma, anche un `npm run dev`, lo lascia acceso, si ferma e dice qual è. ✅
  - **Gli account di prova** creati lì restano nel database di quella copia, e ci sono ancora la volta dopo.
- **Ogni copia ha il suo contenitore del database**, con i suoi dati: basta un nome diverso nel `.env`, `COMPOSE_PROJECT_NAME=retail-empire-rules`. ✅
- **I cookie non distinguono le porte.** 📖 [RFC 6265, 8.5](https://www.rfc-editor.org/rfc/rfc6265#section-8.5) Il loro prefisso porta quindi il nome della copia: altrimenti, entrando in una, si uscirebbe dall'altra.
- **Le prove del server usano un database a parte**, `retail_empire_test`, con uno schema per prova: lo prepara `withDatabase`, in `tests/setup/database.ts`, da AI Giants. *Perché:* così non toccano mai la partita di chi sviluppa.

**Con più copie git ha tre trappole.** ✅ Provate tutte in un deposito finto, con i comandi di COME-SI-LAVORA.
- **Ogni comando dice la sua cartella:** `git -C .worktrees/rules …`. *Perché:* un sottoagente a ogni comando riparte dalla cartella principale. Lì un commit finisce dritto sul ramo della fase, e un'unione risponde «Already up to date», come se fosse andata bene.
- **Mai `git stash`.** È uno solo per tutte le copie: chi lo riapre si trova in casa il lavoro di un altro.
- **Dopo un conflitto** `git add`, poi `git commit --no-edit`. `git merge --continue` apre un editor, e nessuno lo chiude.
