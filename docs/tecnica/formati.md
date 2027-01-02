# I formati comuni

Le quattro officine si parlano solo con questi. Nelle basi della fase 1 si copiano in `src/shared/`, un file per sezione; gli esempi diventano prove. I nomi sono quelli della tabella delle parole ([TECNICA.md](../TECNICA.md), 5).

**Quattro regole**
- **Chi riceve non cambia mai ciò che ha ricevuto.** I tipi sono tutti `readonly`.
- **Mai una frase:** un codice, con i suoi dati. Il testo lo mette `src/text`, nella lingua di chi gioca.
- **I codici, i comandi e gli avvisi di una fase si scrivono tutti nelle basi di quella fase**, con le due frasi. I capitoli li elencano già.
- **Cambiare un formato, o aggiungere una pagina, passa dal direttore.** *Perché anche una pagina:* la devono riempire sia le regole finte sia quelle vere.

---

## 1. Misure e id

```ts
// src/shared/basics.ts

/** Millesimi di minuto dalle 00:00 del giorno 1. Un minuto è 1 000, un'ora 60 000, un giorno 1 440 000. */
export type Time = number
/** Centesimi interi: 1,60 € è 160. */
export type Cents = number
/** Centesimi di ingombro o di spazio: 1,25 è 125. */
export type Size = number
/** Parti su mille: un'energia del 75% è 750. */
export type PerMille = number

/** Una voce del catalogo: 'fresh-milk'. */
export type CatalogId = string
/** Una cosa della partita. Non cambia e non si riusa mai. */
export type Id = number
/** Il posto di una persona o di un arredo nei messaggi alla vista, da 0 a 65 535. Si riusa. */
export type Slot = number

/** 0 nord, 1 est, 2 sud, 3 ovest. */
export type Facing = 0 | 1 | 2 | 3
/** Una casella: colonna da 1 a 120 verso est, riga verso sud, piano da 0 a 4. Le righe da 1 a 84 sono l'isolato, 85 e 86 il marciapiede pubblico, dalla 87 la strada. */
export interface Cell { readonly col: number; readonly row: number; readonly floor: number }
/** Dove sta una cosa: la sua casella più a nord e più a ovest, anche da girata (CO-03), e verso dove guarda il fronte. */
export interface Place extends Cell { readonly facing: Facing }
/** Il bordo fra due caselle: sempre il lato nord o il lato ovest di una casella, così si scrive in un modo solo. */
export interface Edge extends Cell { readonly side: 'north' | 'west' }
/** Il lato di una porzione di edificio, in caselle (CO-23, CO-34). */
export type Portion = 1 | 3 | 6
/** Un arredo dentro una frase: «Cassa 1» (CO-123). Mai un id da solo. */
export interface Named { readonly id: Id; readonly model: CatalogId; readonly number: number }
/** Una tinta: 0-7 le neutre, 8-15 le chiare, 16-23 le forti di AS-26, dall'alto in basso; 24-29 i sei colori di PA-21. */
export type Tint = number

/** Il numero di una casella, da 0: è anche il suo posto negli elenchi con una voce per casella (regole.md, 7). */
export declare function cellNumber(cell: Cell): number                                       // (60, 77) al piano terra è 9179
/** La casella dal suo numero: il contrario. */
export declare function cellFrom(number: number): Cell
/** Il centro di una casella nella vista, in metri. */
export declare function cellCenter(cell: Cell): { readonly x: number; readonly z: number }   // (60, 77) è x 59,5 e z 76,5
/** Una casella contata dall'angolo del lotto di partenza, come negli esempi dei capitoli. */
export declare function lot(col: number, row: number, floor?: number): Cell                  // lot(12, 11) è (60, 77)
```

```ts
// src/shared/tints.ts: i trenta colori, nell'ordine di Tint. Li scrivono le basi, da AS-26 e AS-17
export declare const TINTS: readonly { readonly color: string; readonly ink: 'white' | 'dark' }[]   // '#008577' e 'white': il colore, e la scritta che ci si legge sopra (AS-21)
export declare const START_TINTS: { sales: { floor: Tint; walls: Tint }; back: { floor: Tint; walls: Tint }; outside: Tint }   // con che tinte nasce ciò che nessuno ha dipinto (AS-16, AS-17): le copia il contagocce (CO-116)
```

- **Le caselle sono sempre quelle dell'isolato**, non del lotto. *Perché:* comprando un terreno a ovest i numeri del lotto cambierebbero tutti, e con loro ogni salvataggio. Il lotto di partenza va dalla colonna 49 alla 72 e dalla riga 67 alla 84. Gli esempi dei capitoli contano dal lotto: `lot(12, 11)` li traduce, e dà (60, 77).
- **Sulle righe 85 e 86 si cammina sempre e non si posa niente:** sono il marciapiede pubblico (CO-10). Sulla strada, dalla riga 87, ci sta solo un attraversamento (CO-88). Non sono terreni, quindi nessun'altra regola li guarda. Auto e camion le attraversano: per loro la strada comincia subito sotto la riga 84 ([regole.md](regole.md), 8).
- **Nella vista** 1 casella è 1 metro. Il centro della casella (60, 77) è il punto x = 59,5, z = 76,5: x cresce verso est, z verso sud. Un fronte a sud è una rotazione di zero gradi.
- **Perché `Named` e non un id:** un avviso di tre giorni fa può parlare di una cassa che non c'è più, e chi scrive la frase non saprebbe come si chiamava.
- **Come sta un arredo** (in piedi, a parete, al soffitto, sopra un altro) lo dice il catalogo, non la posizione. A parete, il muro è quello alle sue spalle; sopra un altro arredo, è quello che c'è nella stessa casella.
- **Un divisorio ha due facce** (CO-44). La casella e il verso di una cosa appesa dicono già quale: sui due lati dello stesso muro possono starci due cose.
- **Un pezzo di muro largo più di un bordo**, come una finestra grande, si dice con il suo bordo più a nord o più a ovest.
- **Le scelte di «Nuova partita»** (SC-22) hanno i loro numeri. `main` e `second`, i due colori, sono una `Tint` da 24 a 29. `symbol` va da 0 a 11, nell'ordine di AS-46. `avatar` è 0 per il femminile, 1 per il maschile. *Perché scriverlo qui:* li leggono la pagina e l'insegna, che sono di due officine.

---

## 2. I comandi

Tutto ciò che il giocatore può fare. Li manda la pagina, li mandano le partite automatiche, li contiene il giornale delle mosse.

```ts
// src/shared/commands.ts
export type Command =
  // tempo e apertura
  | { do: 'time.pause'; on: boolean }                                          // PA-43
  | { do: 'time.skip'; before: 0 | 30 | 60 | 180 }                             // PA-78: minuti prima dell'apertura
  | { do: 'shop.open' } | { do: 'shop.close' }                                 // PA-62
  | { do: 'shop.hours'; week: readonly (readonly Opening[])[] }                // PA-57, 66: sette giorni, dal lunedì
  | { do: 'shop.name'; name: string }                                          // PA-26, SC-64: com'è scritto, lo mettono a posto le regole
  | { do: 'shop.colors'; main: Tint; second: Tint }                            // SC-64
  // costruire
  | { do: 'furniture.buy'; model: CatalogId; place: Place; cost: Cents }       // CO-42
  | { do: 'furniture.move'; furniture: Id; place: Place }                      // CO-60, 64, 65
  | { do: 'furniture.sell'; furniture: Id; value: Cents }                      // CO-70
  | { do: 'furniture.replace'; furniture: Id; model: CatalogId; place: Place; cost: Cents; value: Cents }   // CO-78: value è quanto torna del vecchio, ed entra per primo
  // muri e colori. `becomes`: che cosa diventano una sala e un retro che così si uniscono (CO-27); se non si uniscono non c'è
  | { do: 'wall.put'; piece: CatalogId; at: Edge; cost: Cents; value: Cents }  // CO-128: cost è il pezzo nuovo, value quanto torna del vecchio
  | { do: 'wall.move'; from: Edge; to: Edge; becomes?: IndoorUse }             // CO-33
  | { do: 'wall.remove'; at: Edge; value: Cents; becomes?: IndoorUse }         // CO-30, 35
  | { do: 'paint'; spots: readonly PaintSpot[]; tint: Tint | null }            // CO-112, 115; null: il colore di partenza
  // terreni, edificio, stanze, scarico (fase 2). I numeri di terreni e stanze sono quelli di `StructureLook`
  | { do: 'lot.buy'; lot: number; cost: Cents }                                // CO-15
  | { do: 'building.grow'; portion: Portion; at: Cell; room: number | IndoorUse; cost: Cents; value: Cents }   // CO-23, 24: la stanza che cresce, o una nuova di quell'uso; value: quanto torna del marciapiede coperto
  | { do: 'building.shrink'; portion: Portion; at: Cell; value: Cents }        // CO-34
  | { do: 'room.use'; room: number; use: IndoorUse }                           // CO-28
  | { do: 'dock.move'; place: Place }                                          // CO-37: il fronte guarda via dal muro del retro
  | { do: 'truckWay.remove' }                                                  // CO-87: il passaggio iniziale, tutto intero; non torna niente
  // merce
  | { do: 'goods.order'; lines: readonly OrderLine[]; cost: Cents }            // ME-22
  | { do: 'shelf.assign'; furniture: Id; shelves: readonly number[]; product: CatalogId | null }
  | { do: 'price.set'; product: CatalogId; price: Cents }                      // SO-02
  | { do: 'stock.limits'; product: CatalogId; min: number; max: number }       // ME-68: quanti pezzi tenere in magazzino
  // il proprietario
  | { do: 'owner.go'; to: Cell }                                               // PA-31; se è occupata, si va lì accanto (regole.md, 8)
  | { do: 'owner.work'; work: OwnerWork }                                      // SC-58: se è occupato va in fondo alla lista (PA-32)
  | { do: 'owner.sort'; task: Id; before: Id | null }                          // PA-128: davanti a quell'incarico; null: in fondo
  | { do: 'owner.drop'; task: Id }                                             // la ✕ (SC-231)
  | { do: 'owner.stop' }                                                       // «Fermati»
  // avvisi
  | { do: 'notice.read'; notices: readonly Id[] }                              // SC-126

export type OwnerWork =
  | { kind: 'build'; furniture: Id }                                           // «Monta»
  | { kind: 'restock'; furniture: Id; shelves: readonly number[] }             // «Rifornisci»
  | { kind: 'restockProduct'; product: CatalogId }                             // «Rifornisci tutti» (ME-53)
  | { kind: 'takeBack'; furniture: Id; shelves: readonly number[] }            // «Riporta in magazzino»
  | { kind: 'putBack' }                                                        // «Rimetti a posto», ciò che ha in mano (ME-65)
  | { kind: 'store' }                                                          // «Porta in magazzino», dallo scarico
  | { kind: 'serve'; station: Id }                                             // «Servi»: una cassa; dalla fase 3, con «Segui», anche le casse automatiche

/** L'uso di una stanza dell'edificio (CO-11). Lo scarico è all'aperto, e non lo cambia. */
export type IndoorUse = 'sales' | 'back'
export interface Opening { readonly from: number; readonly to: number }        // minuti dalle 00:00: 480 e 1200
export interface OrderLine { readonly product: CatalogId; readonly crates: number }
/** Che cosa si dipinge. Fasce, cornici e arredi si aggiungono con la 4. */
export type PaintSpot =
  | { readonly floor: Cell }                                                   // una casella di pavimento
  | { readonly wall: Edge; readonly side: 0 | 1 }                              // un lato di un muro: 0 quello a nord o a ovest
  | { readonly room: Cell; readonly all: 'floor' | 'walls' }                   // tutta la stanza in cui sta questa casella; con 'walls' e una casella all'aperto, tutto l'esterno (CO-115)
```

- **Un comando è un'intenzione, non un risultato.** Non dice «togli 150 €», ma «compra questo scaffale, e io ho letto 150 €».
- `cost` e `value` sono la cifra scritta sul pulsante (SC-07). Se intanto è cambiata, il comando viene rifiutato con `cost.changed`.
- **Tutto ciò che cambia la partita passa da qui**, anche solo aver letto un avviso: altrimenti il giornale delle mosse non basterebbe a rifarla.
- **`shop.name` porta il nome com'è scritto:** lo mettono a posto le regole, con `tidyShopName` (spazi attorno, apostrofo curvo, segni invisibili). Se non va bene lo rifiutano con `name.malformed` o `name.notOnSign`, e resta quello di prima. Un nome buono va sulla facciata con il cambiamento `name` (sezione 4). *Perché due comandi, nome e colori:* i colori vanno subito, il nome solo con «Fatto».
- **«Dipingi» manda un comando solo**, quando si preme «Applica» (SC-51). L'anteprima la fa la vista: «Annulla» non manda niente.
- **I ripiani si contano da 1**, come nel catalogo (CA-11) e nei modelli: dall'alto in basso, poi la colonna accanto verso destra, guardando il fronte. Nel frigo 017 il 6 è il primo in alto dietro l'anta destra. Se stanno su due lati la prima metà è sul fronte; l'altra è dietro, e si conta allo stesso modo guardando quel lato (PA-124). Negli elenchi il ripiano 1 è il primo posto.
- Lingua, volumi e qualità non sono comandi: non cambiano la partita (AS-137). Restano nel browser, in `localStorage`: la qualità sotto `quality` (`src/ui/settings/quality.ts`), e parte da `medium`. *Perché non nell'account:* un portatile lento e un computer potente vogliono qualità diverse.

- **Ingrandire, rimpicciolire, unire** (fase 2):
  - *`building.grow`* porta la porzione come la dice la sagoma: `at` è la casella più a nord e più a ovest. `cost` sono solo le caselle nuove (CO-23). Per una stanza nuova `made` è il suo numero: i clic dopo lo mandano in `room`, e le caselle si aggiungono a lei (CO-24).
  - *`becomes`* serve solo quando il lavoro unisce una sala e un retro: lo dicono `joins` nella sagoma e nella scheda del muro. Senza, il comando risponde `impossible`, perché il tablet doveva chiederlo prima.
  - *`building.shrink`* non unisce mai due stanze: per quello si demolisce il muro in mezzo.
- **`furniture.replace` è una mossa sola**, e non una vendita seguita da un acquisto: *perché* se il nuovo non ci sta il vecchio deve restare dov'era. `made` è l'id del nuovo.

Un esempio: `{ "do": "furniture.buy", "model": "wall-shelf-small", "place": { "col": 50, "row": 68, "floor": 0, "facing": 2 }, "cost": 15000 }`

---

## 3. La risposta e i motivi

```ts
// src/shared/reasons.ts
export type Reply = { ok: true; made?: Id } | { ok: false; why: Reason }

/** Ogni codice con i suoi dati: chi scrive la frase non può usarne uno che non c'è. */
export interface Reasons {
  'place.doorBlocked': {}
  'place.closesWay': { to: Named | 'entrance' | 'dock'; others: number }
  'money.short': { missing: Cents }
  // … tutta la tabella qui sotto
}
export type Reason = { [C in keyof Reasons]: { code: C } & Reasons[C] }[keyof Reasons]
```

`made` è l'id della cosa nata: l'arredo comprato, l'ordine inviato; o il numero della stanza nuova. **Un comando rifiutato non ha cambiato niente** (ME-102). Nei dati un arredo è sempre un `Named`. **Quello che si ha in mano ha `id` 0** e il numero che prenderebbe, perché non è ancora nato: la frase non lo nomina, e nel negozio non si cerca (CO-54). Si legge «Non resta spazio dietro», oppure «Qui non ci si arriva». 💡

**I codici.** Si controllano nell'ordine in cui sono scritti nei capitoli e si risponde con il primo che non va.

| Codice | Dati | Regola |
|---|---|---|
| `place.notYours` | – | CO-54, 1 |
| `place.wrongRoom` | `needs`: `sales`, `back`, `backGround`, `outside`, `inside`, `dockWall`, `dockClear` | CO-54, 2 |
| `place.noFloor` | – | CO-54, 3 |
| `place.taken` | `by`: l'arredo, oppure `dock`, `column` | CO-54, 4 |
| `place.wallBetween` | – | CO-54, 5 |
| `place.needsSupport` | `support`: che cosa serve, l'elenco è qui sotto | CO-54, 6 |
| `place.doorBlocked` | – | CO-54, 7 |
| `place.landingBlocked` | `furniture` | CO-54, 8 |
| `place.noFront` | `furniture`; `side`: `front`, `back`, o `around` se si usa da tutti i lati; `others` | CO-54, 9 |
| `place.closesWay` | `to`: l'arredo, `entrance` o `dock`; `others` | CO-54, 10 |
| `place.linesMeet` | `furniture`: la cassa che ha già davanti quella casella | CO-54, 10 bis |
| `place.truckBlocked`, `place.carBlocked` | –; `furniture` | CO-54, 11 e 12 |
| `place.tooMany` | `max` | CO-54, 13 |
| `money.short` | `missing` | CO-54, 14; ME-102; SO-14 |
| `cost.changed` | `now` | SC-07 |
| `gone` | – | La cosa non c'è più: venduta un attimo prima 💡 |
| `notReady` | `furniture` | CO-63: assegnare o servire dove non è ancora montato 💡 |
| `impossible` | – | Ciò che il tablet non dovrebbe mai mandare: un ripiano che non esiste, un prodotto per il ripiano delle buste (ME-112), un ordine senza colli, orari che si accavallano 💡 |
| `wall.needsOuter`, `wall.tooShort`, `wall.closesBuilding`, `wall.lastEntrance` | – | CO-80 |
| `wall.same` | `piece` | CO-80 |
| `wall.first` | `piece`, il pezzo di muro da togliere prima; `door`: `entrance` o `loading`, solo se è «Ingresso o portone», per dire quale dei due è (CO-127) | CO-80, fase 2. Se da togliere è un arredo appeso il codice è `sell.holds` |
| `lot.apart` | – | CO-80, CO-15 |
| `room.apart`, `building.apart` | – | CO-80, CO-24: le caselle non toccano la stanza che cresce; le prime di una stanza nuova non toccano l'edificio |
| `building.already`, `building.notEmpty`, `building.splits` | – | CO-80, CO-23, CO-34 |
| `room.customers` | – | CO-80, CO-28 |
| `room.cannotHold` | `use`, quello che la stanza prenderebbe; `furniture` | CO-80, CO-28 |
| `dock.needsDoor` | – | CO-80, CO-37 |
| `paint.outdoors` | – | CO-80, CO-115 |
| `use.busy`, `use.queue` | – | CO-80 |
| `sell.onTheWay`, `sell.lastCheckout` | – | CO-80 |
| `sell.noRoom` | `units` | CO-80 |
| `sell.neededAt`, `shelf.neededAt` | `at` | CO-80, ME-102 |
| `sell.holds` | `furniture` | CO-80 |
| `order.noRoom` | `crates`, `fits` | ME-102 |
| `shelf.wrongShape` | `product` | ME-102 |
| `shelf.needs`, `shelf.only` | `keeps`: `cold` o `frozen` | ME-102 |
| `shelf.tooBig`, `shelf.tooTall` | – | ME-102 |
| `restock.full` | – | ME-102 |
| `restock.nothing` | `product`, `arrives` se è in viaggio | ME-102 |
| `restock.aboard` | `product` | ME-102: è arrivata, ma aspetta sul camion che si faccia posto (ME-35) |
| `rack.needed` | `product`; `keeps`: che scaffale gli serve nel retro, `normal`, `cold` o `frozen` | ME-102 |
| `takeBack.noRoom` | `units` | ME-102 |
| `takeBack.nothing`, `store.nothing`, `putBack.nothing` | – | Il ripiano, lo scarico o le mani sono vuoti 💡 |
| `work.listed`, `work.full` | – | «In lista», in inglese «Queued», e «La lista è piena», «The list is full» (PA-128). «In lista» si scrive sul pulsante al posto del suo nome (SC-58) |
| `walk.noWay` | – | PA-38 |
| `open.nothing` | – | PA-127: mancano la cassa e le buste |
| `open.noCheckout` | – | PA-64 |
| `open.noBags` | `then`, come in `product.missing` (sezione 7) | PA-127 |
| `skip.open`, `skip.noOpening`, `skip.always` | – | PA-85 |
| `skip.passed` | – | L'ora del salto è già passata (PA-78) 💡 |
| `skip.closing` | `customers` | PA-85 |
| `name.malformed` | `is`: `empty`, `short`, `long`, `noLetters` | PA-19. Con `empty` e `short` chi scrive non ha ancora finito |
| `name.notOnSign` | `signs`: i caratteri che sull'insegna non ci sono, ognuno una volta, al massimo cinque | PA-19 |
| `price.range` | `min`, `max` | SO-04 |
| `stock.range` | `which`: `min` o `max`; `from` e `to`, fin dove può andare | ME-69: il massimo da un collo a quanto ci sta nei suoi moduli, il minimo da 0 al massimo meno un collo. Si guarda prima il massimo. Senza un modulo il comando risponde `impossible` (ME-105) |

Un esempio, con la sua frase: `{ "ok": false, "why": { "code": "place.closesWay", "to": { "id": 1042, "model": "checkout-compact", "number": 1 }, "others": 3 } }` diventa «Chiude la strada verso: Cassa 1 e altri 3».

- **`impossible` non ha una frase.** Se un comando torna così è un difetto del tablet: la pagina non mostra niente e lo segnala con `report()` ([TECNICA.md](../TECNICA.md), 8). Nel `can` di una pagina invece vuol dire che quel pulsante non c'è (sezione 6). *Perché serve lo stesso:* le mosse a caso delle prove mandano anche comandi così, e le regole devono dire di no senza rompersi.
- **Una porzione usa anche i codici della posa:** `place.notYours` fuori dal proprio lotto, `place.taken` su un posto auto o su un altro arredo, `place.wrongRoom` con `dockClear` sullo scarico, `place.truckBlocked` sul passaggio del camion, o se il camion non arriverebbe più. `place.taken` lo dà anche un pezzo di muro che dentro passerebbe sotto un arredo.
- **`support` ha un valore per ogni frase della riga 6 di CO-54**, nello stesso ordine: `wall`, `window`, `entrance`, `checkout`, `shelf`, `table`, `backTable`, `desk`, `anyTop`, `aboveCheckout`, `aboveFresh`, `lane`, `roadIn`, `roadOut`. Nella fase 1 non serve ancora nessuno.

---

## 4. Il messaggio alla vista

**Chi viene a fare la spesa ha i suoi nomi in un file solo**, `src/shared/visitors.ts`. Li usano il messaggio alla vista, le pagine, le regole, i testi e il guardaroba: un nome nuovo nasce qui. Ogni elenco è nell'ordine della sua tabella, nel capitolo 4.

```ts
// src/shared/visitors.ts
export const PROFILES = ['student', 'worker', 'family', 'senior', 'wealthy', 'visitor', 'regular', 'techFan'] as const          // gli otto di CL-04
export type Profile = (typeof PROFILES)[number]
export const TRAVELS = ['foot', 'bike', 'motorcycle', 'car'] as const                                                          // con che cosa si arriva (CL-03)
export type Travel = (typeof TRAVELS)[number]
export const CARRIERS = ['hand', 'basket', 'cart'] as const                                                                    // come si porta la spesa (CL-65)
export type Carrier = (typeof CARRIERS)[number]
export const CAUSES = ['parkingFull', 'traffic', 'nothingSold', 'missing', 'price', 'noBags', 'queue', 'blocked', 'tooFar'] as const   // le cause di CL-98: a parità vince la prima (CL-97)
export type CauseName = (typeof CAUSES)[number]

/** Un pensiero (CL-130). Il prodotto c'è quando si pensa a quello. Quelli della pulizia arrivano con la fase 3, in fondo. */
export type Thought =
  | { is: 'goodPrices'; product: CatalogId }                   // «I prezzi mi sembrano buoni.»: l'ultimo dei tre che ha preso
  | { is: 'tooDear'; product: CatalogId }                      // «Qui costa troppo.»: il prodotto che ha lasciato
  | { is: 'notFound'; product: CatalogId }                     // «Non trovo il latte.»
  | { is: 'nothingSold' }                                      // «Qui non c'è niente che mi serve.»
  | { is: 'longQueue' }                                        // «Questa fila non finisce più.»
  | { is: 'noBags' }                                           // «Qui sono finite le buste.»
  | { is: 'foundAll' }                                         // «Ho trovato tutto.»
  | { is: 'wantsBasket' } | { is: 'wantsCart' }                // «Con un cestino prenderei altro.», «Con un carrello prenderei altro.»
  | { is: 'noPlants' }                                         // «Qui non c'è nemmeno una pianta.»
  | { is: 'noParking' }                                        // «Nemmeno un posto libero.»
```

- **Abituale è l'ottavo profilo, ma si aggiunge a quello che si aveva** (CL-04, CL-10). Alla vista arriva sempre quello con cui il gruppo è nato, *perché* chi diventa abituale tiene i suoi vestiti (AS-82, AS-84): che torna spesso lo dice la sua scheda.
- **Due nomi si somigliano e non sono la stessa cosa:** `missing` è la causa per cui si va via, `notFound` il pensiero di chi non trova un articolo. Il secondo non vuol dire per forza il primo.

Parte dieci volte al secondo e porta **solo le novità**. Perché è fatto così è in [negozio-3d.md](negozio-3d.md), 7.

```ts
// src/shared/frame.ts
export interface Frame {
  readonly step: number            // cresce di uno: se ne manca uno, la vista chiede lo stato completo
  readonly now: Time               // l'ora del negozio alla fine del passo
  readonly pace: number            // 1 di solito; meno se il computer è lento (PA-41)
  readonly paused: boolean         // il tempo è fermo: per la pausa del giocatore, o perché la scheda è nascosta
  readonly segments: ArrayBuffer   // i tratti, 32 byte l'uno: passa di mano senza essere copiato, e poi torna indietro
  readonly count: number           // quanti tratti: valgono i primi `count`, il resto del blocco è avanzo di un messaggio vecchio
  readonly changes: readonly Change[]
}
```

### I tratti

| Byte | Che cosa | Tipo |
|---|---|---|
| 0-1 | Il posto della persona | intero, 16 bit |
| 2 | L'azione; più 128 vuol dire «subito» (negozio-3d.md, 7.6) | 8 bit |
| 3 | I primi 4 bit: il piano; per chi sale o scende, quello di partenza. Più 16: il carrello sta davanti. Più 32: sta dietro. Più 64: della merce che muove, la posa; senza, la prende | 8 bit |
| 4-5 | Il posto dell'arredo che usa; 65 535 se nessuno | 16 bit |
| 6 | Il ripiano, da 1; allo scarico, dove l'arredo non c'è, il posto del collo, da 1 a 6, o 7 per l'ultimo collo di buste (ME-113); 0 se nessuno | 8 bit |
| 7 | Quanti pezzi passano di mano | 8 bit |
| 8-23 | Partenza x e z; arrivo x e z, o il punto verso cui si gira. In metri | 4 numeri con la virgola da 32 bit |
| 24-31 | Inizio e fine, in secondi veri dall'ora in testa. Possono essere prima | 2 numeri con la virgola da 32 bit |

- **`wait` è solo di chi è in fila** (decisione 77, CL-60): davanti a un ripiano non si aspetta, ci stanno tutti insieme. Le strade intorno alle casse e chi si disegna sparso (AS-145) non cambiano nessun formato.
- **In ogni numero il byte più basso viene per primo**, come nella busta dei salvataggi ([salvataggi.md](salvataggi.md), 2).
- **Quanti tratti sono validi lo dice `count`, mai la lunghezza del blocco.** *Perché:* il blocco si riusa ([negozio-3d.md](negozio-3d.md), 7), e dopo i tratti nuovi ci sono ancora quelli vecchi, che sembrano buoni.
- **Si scrivono e si leggono solo con le funzioni di `frame.ts`:** `writeSegment`, `readSegment`, e `readSegments` per tutti quelli di un messaggio. `SEGMENT_BYTES` è 32. *Perché:* se regole e vista contassero i byte ognuna per conto suo, uno sbaglio si vedrebbe solo come gente che cammina nei muri. `writeSegment` si ferma con un errore se un numero non entra nel suo posto.

```ts
/** Che cosa fa una persona. Un numero usato non cambia più: i nuovi si aggiungono in fondo. */
export const ACTION = {
  idle: 0, walk: 1, run: 2, wait: 3,       // wait: in fila alla cassa
  take: 4, stock: 5, crate: 6,             // un cliente prende; si sistema un ripiano; si alza o si posa un collo, o si toglie la merce da un ripiano in sala
  build: 7, scan: 8, pay: 9, miss: 10,     // miss: l'avrebbe preso, ma manca o costa troppo (AS-97)
  drive: 11,                               // camion, automobili, moto e biciclette
  talk: 12,                                // parla e indica: chi chiede aiuto alla cassa (CL-87)
} as const
export const NONE = 65_535, NO_SHELF = 0
export const TRUCK: Slot = 65_000          // il camion è uno solo
export const VEHICLES: Slot = 60_000       // da qui in su, fino al camion, i posti di automobili, moto e biciclette
```

**Un esempio.** Sono le 09:00:00. La persona 12 lascia la casella (60, 77) e va in quella a nord, fra un decimo di secondo. Al passo del proprietario ci mette 0,4 secondi:

`persona 12 · walk · piano 0 · arredo 65535 · ripiano 0 · pezzi 0 · 59,5 76,5 → 59,5 75,5 · da 0,1 a 0,5`

- **L'arredo e la persona sono «posti», non id.** Un id cresce per tutta la partita e in un anno supera 65 535. Quando una persona esce, il suo posto passa a un'altra; il cambiamento `enter` dice chi è.
- **Il posto di chi esce resta suo fino alla fine del messaggio.** Nello stesso messaggio in cui c'è il suo `leave` ci può essere ancora un suo tratto, per esempio quello di chi si ferma sull'uscita. Quindi la vista legge prima chi entra, poi i tratti, e per ultimo chi esce. *Perché:* un cliente arriva all'uscita ed esce nello stesso istante. Togliendo prima il posto, quel tratto non sarebbe di nessuno.
- Di un gruppo si manda solo chi guida la spesa. Quanti sono con lui è scritto in `PersonLook`.
- Il camion non ha un `enter`: compare con il suo primo tratto e sparisce con `leave`.
- **Un'auto, una moto o una bici ha un `enter` con `vehicle` al posto di `person`**, un posto da 60 000 in su, e un `leave` come tutti. In mezzo fa solo `drive`, da una casella all'altra, e resta `idle` dove ha parcheggiato. *Perché un posto suo e non quello di chi ci è arrivato:* la persona cammina per il negozio mentre l'auto è ferma fuori.

**Sei casi in cui la vista ha bisogno di sapere di più**

| Che cosa succede | Che cosa si manda |
|---|---|
| Chi non trova o rifiuta un prodotto che non avrebbe comunque comprato (CL-149, AS-97) | `idle` con l'arredo e il ripiano, non `miss`: guarda e riparte. *Perché:* se scuotesse la testa, chi gioca cercherebbe un errore che non c'è |
| Chi viene spostato da una posa (CO-124) | Un `walk` «subito» di un terzo di secondo. Per le regole è già arrivato |
| Chi alza o posa della merce nel retro, o la toglie da un ripiano della sala (ME-51, ME-63) | `crate`, con l'arredo, il ripiano, i pezzi e se li posa. Allo scarico l'arredo non c'è, il ripiano è il posto del collo, e chi lo fa guarda i colli. Dietro un'anta che gira, l'anta si apre anche per questo. Se in una fermata sola lavora su più posti, il tratto dice il primo e i pezzi di quello. *Perché se posa o prende:* chi ha già un collo in mano, davanti a un modulo con lo stesso prodotto, può fare tutte e due le cose, e la mano deve sapere che cosa muovere quando tocca. *Perché il posto:* i colli sono sei, e deve chinarsi su quello giusto |
| Il carrello (fase 2) | Se sta davanti o dietro, a ogni tratto ([regole.md](regole.md), 9) |
| Chi prende un cestino o un carrello, e chi riporta il carrello (CL-65, CL-70) | `take`, con il portacestini o la fila di carrelli come arredo, nessun ripiano e 0 pezzi; con «la posa» se lo riporta. Che cosa ha con sé lo dice `hands`, alla fine del gesto. Il cestino non si riporta: dopo aver pagato `hands` dice la busta, e basta |
| Il camion (ME-34) | Per arrivare due `drive`, mandati insieme: 8 secondi sulla strada e 5 nel piazzale, e finisce al minuto della consegna. Poi `idle`, che guarda a nord, per 10. Per uscire altri due `drive`, di 9 e 10. Se a bordo resta della merce (ME-35), o se sta per arrivare un'altra consegna, resta fermo lì |

### I cambiamenti

```ts
/** `at`: l'istante in cui si deve vedere. Per il resto aspettano il loro turno come i tratti. */
export type Change = { readonly at: Time } & (
  | { is: 'enter'; who: Slot; person: PersonLook }                                   // ha la faccia calma e nessuna fretta, finché non arriva un `mood`
  | { is: 'enter'; who: Slot; vehicle: VehicleLook }                                 // un'auto, una moto o una bici, con un posto da `VEHICLES` in su
  | { is: 'leave'; who: Slot }                                                       // una persona o un veicolo
  | { is: 'hands'; who: Slot; holds: Holding | null }
  | { is: 'mood'; who: Slot; face: 'happy' | 'calm' | 'upset'; hurry: boolean }     // AS-87, AS-98
  | { is: 'path'; cells: Uint16Array }                                              // la strada del proprietario (AS-88): i numeri delle caselle, per `cellFrom`
  | { is: 'furniture'; slot: Slot; now: FurnitureLook | null }                      // posato, girato, montato; null: venduto
  | { is: 'shelf'; furniture: Slot; shelf: number; product: CatalogId | null; units: number; label?: CatalogId | null; by?: Slot }
  | { is: 'dock'; crates: readonly (DockCrate | null)[]; by?: Slot }                // i sei posti dello scarico; un settimo solo quando serve (ME-113, qui sotto)
  | { is: 'cargo'; crates: readonly DockCrate[] }                                   // i colli a bordo del camion, nell'ordine in cui scendono (ME-35)
  | { is: 'icon'; furniture: Slot; icon: 'unserved' | 'empty' | 'build' | null; shelf?: number }   // AS-103; il ripiano, se manca la merce
  | { is: 'line'; checkout: Slot; people: number }                                  // «Cassa 1 · 3 in fila» (SC-35)
  | { is: 'balance'; now: Cents }                                                   // serve alla sagoma: verde solo se i soldi bastano (CO-54, 14)
  | { is: 'price'; product: CatalogId; price: Cents }
  | { is: 'receipt'; checkout: Slot; total: Cents }                                 // «+13,00 €», AS-102
  | { is: 'shop'; state: 'open' | 'closing' | 'closed' }
  | { is: 'name'; name: string }                                                    // il nome del negozio, su ogni insegna (PA-26)
  | { is: 'colors'; main: Tint; second: Tint }
  | { is: 'structure'; structure: StructureLook }                                   // raro: sempre intera
  | { is: 'ground'; id: Id; now: GroundLook | null }                                // una spesa lasciata a terra (CL-101), o diventata una busta che aspetta posto (CL-104); null: non c'è più
  | { is: 'sign'; model: CatalogId }                                                // quale insegna c'è adesso (SC-199)
)

export interface PersonLook {
  readonly id: Id
  readonly kind: 'owner' | 'customer' | 'employee'
  readonly look: number              // da questo numero la vista ricava viso, capelli e abiti
  readonly wardrobe: number          // l'edizione del guardaroba con cui è nato
  readonly profile?: Profile         // solo i clienti: quello con cui è nato il gruppo. Chi diventa abituale tiene i suoi vestiti (AS-84): lo dice la scheda
  readonly woman?: boolean           // solo i clienti: se chi fa la spesa è una donna. Lo dice `whoIs`, come il nome (src/shared/names.ts)
  readonly travel?: Travel           // solo i clienti: con che cosa è arrivato oggi (CL-03)
  readonly role?: CatalogId          // dalla fase 3: la divisa
  readonly companions: number        // quante persone sono con lui
}
/** Un'auto, una moto o una bici (CL-105, CL-111): un gruppo arriva sempre con la stessa (AS-69). */
export interface VehicleLook {
  readonly id: Id                    // il suo, non quello di chi ci è arrivato
  readonly model: CatalogId          // quale modello, fra quelli di `vehicles.glb`
  readonly tint: Tint
}
export interface Holding {
  readonly what: 'basket' | 'cart' | 'bag' | 'crate' | 'units'
  readonly products?: readonly CatalogId[]   // uno per pezzo, nell'ordine in cui li ha presi, al massimo 12, anche dopo aver pagato. Con `crate` uno per collo, due al massimo: il primo è quello che poserà per primo, e sta sopra (AS-89)
  readonly fill: 0 | 1 | 2 | 3
  readonly paid?: true                       // dalla fase 2, con un carrello: la spesa è nelle buste (AS-90)
  readonly bulky?: CatalogId                 // dalla fase 4: l'ingombrante sul carrello, nella sua scatola (AS-147)
}
/** Una spesa a terra: ci si clicca sopra, e ha la sua scheda. Con `bag` è già stata raccolta, oppure chi l'ha lasciata non aveva né cestino né carrello. */
export interface GroundLook { readonly id: Id; readonly cell: Cell; readonly holds: Holding }
export interface FurnitureLook extends Named {                                      // «Frigorifero a due porte 1»
  readonly place: Place
  readonly state: 'ghost' | 'parcel' | 'ready'
  readonly arrives?: Time            // solo le sagome in viaggio (CO-57)
  readonly built?: PerMille          // solo i pacchi: quanto è già montato, quando qualcuno comincia o si ferma
  readonly line?: number             // solo le casse: quanti sono in fila
  readonly shelves: readonly { product: CatalogId | null; units: number; label?: CatalogId | null }[]   // label: il cartellino, se non è quello dei pezzi: già di un altro prodotto (ME-50), o null se è stato tolto (ME-49)
  readonly paint?: Readonly<Record<string, { color: Tint; finish: number }>>       // solo le parti dipinte a mano
  readonly paid?: Cents              // solo ciò che sta sul piazzale, se si è comprato: quanto è costato. Ne torna l'80% togliendolo, o coprendolo con l'edificio (CO-35)
}
export interface DockCrate { readonly product: CatalogId; readonly units: number }
export interface StructureLook {
  readonly rooms: readonly Uint16Array[]                                            // un piano l'uno, 10 320 caselle: 0 fuori, poi il numero della stanza
  readonly uses: readonly ('sales' | 'back' | 'dock')[]                             // l'uso di ogni stanza
  readonly edges: readonly { edge: Edge; piece: CatalogId; opens: boolean; back: Cents }[]   // muri, porte e vetrate: ogni pezzo una volta sola; back: quanto torna togliendolo (CO-35)
  readonly bought?: readonly { back: Cents; cells: readonly number[] }[]            // le caselle di edificio comprate, con il loro numero: back, quanto torna di ognuna togliendola (CO-35). Le altre c'erano già, e rendono 0
  readonly floorTints: readonly Uint8Array[]                                        // un piano l'uno: la tinta di ogni casella; 255, il colore di partenza
  readonly wallTints: readonly { edge: Edge; tints: readonly [Tint | null, Tint | null] }[]   // solo i bordi dipinti; prima il lato a nord o a ovest
  readonly lots: readonly number[]                                                  // i terreni comprati (CO-14): 0 la partenza; 1 e 2 i piccoli, a ovest e a est; 3 e 4 i medi; 5 e 6 i grandi; 7 l'extra grande. I numeri li tiene LOTS, in src/catalog/numbers
  readonly dock?: Place                                                             // lo scarico tutto intero: la sua casella più a nord e più a ovest, e il fronte, che guarda via dal muro del retro (CO-37). Senza, sta dov'era all'inizio
  readonly dockCells: readonly Cell[]                                               // i sei posti dei colli, nell'ordine di `dock`; il settimo, che c'è solo ogni tanto, è EXTRA_CRATE del catalogo (ME-113)
  readonly truckPath: readonly Cell[]                                               // il passaggio iniziale del camion: lì non si posa niente (CO-87). Vuoto quando si è tolto
}
```

- **`paused` è vero anche quando la scheda è nascosta** (PA-46), non solo con la pausa del giocatore. *Perché:* al ritorno la vista riparte come dopo una pausa, con il suo piccolo ritardo, invece di correre per raggiungere le regole.
- **`path` è la strada che resta al proprietario:** le caselle dopo quella in cui sta entrando, fino alla meta. Parte solo quando la strada cambia: un ordine nuovo, la pianta che cambia, l'arrivo, che la svuota. Le caselle già passate le toglie chi la disegna. *Perché:* rimandarla a ogni passo vorrebbe dire due messaggi e mezzo al secondo per una riga che è già quella giusta.
- **Una strada viaggia con i numeri delle sue caselle**, piano compreso, che stanno tutti in 16 bit. *Perché:* da un angolo all'altro dell'isolato sono 204 caselle. Scritte per esteso pesano 5,5 kB, più di un messaggio intero; così mezzo. ✅
- **`units` è quanti ce ne sono adesso**, non quanti in più. Se un messaggio si perde, quello dopo rimette a posto tutto.
- **La tinta è del bordo, non del pezzo:** cambiando un muro in una vetrata resta (CO-128). Si scrive il colore vero, anche quando è quello aziendale: se poi il giocatore cambia i colori del negozio, ciò che ha dipinto a mano resta com'è (AS-23).
- **`built` c'è in ogni pacco, anche quando è 0, e non cambia mentre si monta:** fra quando si comincia e quando ci si ferma la vista lo ricava dal tratto `build`. *Perché:* a ogni passo sarebbero dieci messaggi al secondo per una barra.
- **Il cartellino quasi sempre è quello dei pezzi**, e allora `label` non c'è. C'è in due casi, finché sul ripiano restano pezzi: un codice, se il giocatore ha già scelto un altro prodotto (ME-50), quindi `product` è il vecchio e `label` il nuovo; `null`, se l'ha tolto (ME-49), quindi i pezzi restano e il cartellino sparisce subito (AS-37). Lo porta anche il cambiamento `shelf`.
- **Le buste di carta viaggiano come un prodotto** (ME-111): sul ripiano di una cassa, allo scarico, in mano. Dove c'è `product` ci può essere il loro id, e quanto è alta la pila lo dice `units` di quel ripiano (AS-149). Il cartellino nasce con la cassa e non cambia mai: `label` non c'è. Se finiscono `icon` è `empty`, come per ogni ripiano vuoto.
- **Il settimo posto dello scarico** (ME-43, ME-113) è solo del collo di buste che non aveva posto. `dock` è lungo sei, e sette solo mentre lì c'è il collo: quando torna lungo sei il collo non c'è più, e non c'è niente da disegnare, nemmeno il segno per terra. La sua casella non è in `dockCells`: è `EXTRA_CRATE`, di `src/catalog`, a terra nell'angolo accanto agli altri sei. Chi lo prende o lo rimette ha `shelf` 7 nel suo tratto. *Perché non una settima casella in `dockCells`:* chi disegna lì mette sei segni per terra, e su quelle caselle non si cammina; su questa sì.
- **`cargo` parte quando il camion parte per venire qui, e ogni volta che da bordo è sceso qualcosa.** Dice sempre tutto ciò che resta: nessun collo, cassone vuoto. *Perché:* da fermo il camion ha le porte aperte e dentro si vede. Se allo scarico non c'è posto la merce è ancora lì, e un cassone vuoto direbbe che è sparita. 💡
- **`icon` parte solo quando cambia** (SC-132). Quella di un arredo venduto se ne va con lui: non arriva un messaggio per toglierla.
- **`by` dice chi ha cambiato la quantità:** la vista cancella l'anticipo di quella persona (negozio-3d.md, 7.5).
- **`products` serve tre volte:** dice che cosa c'è nell'inventario di un cliente (SC-65), che non si vede in mano (AS-89); quali pezzi si posano sulla cassa, anche dopo aver riaperto la partita; e, dalla fase 4, se dalla busta di chi ha pagato spunta una baguette (AS-90). Nella fase 1 cestini e carrelli non ci sono (CL-61): va tutto nell'inventario, con `what: 'units'`. Dalla fase 2 `units` è di chi compra a mano (CL-65), `basket` e `cart` di chi ha un cestino o un carrello, anche vuoti.
- **`fill` è quanto è alto il mucchio** dentro un cestino, un carrello o una busta: 0 vuoto, poi un terzo, due terzi, pieno. Per un collo e per ciò che si ha in mano è 0. 💡
- **Una spesa a terra arriva nello stesso istante in cui `hands` svuota le mani di chi la lascia.** Se poi ne resta una parte senza posto arriva un altro `ground`, con lo stesso `id`, e dentro ha una `bag` con ciò che resta.
- **Il guardaroba ha un'edizione** 💡. Aggiungere un capo cambierebbe i vestiti di tutti, e Elena deve tornare con i suoi (AS-82). Un gruppo che ha già un'edizione sceglie solo fra i capi di quella; i capi nuovi si aggiungono sempre in fondo. Da `look` ai vestiti ci arriva una funzione sola, `dress` ([modelli.md](modelli.md), 8.3).

---

## 5. Lo stato completo

Arriva quando si apre una partita, dopo un salto, e quando la vista lo chiede. Lo usano anche lo sfondo del menu e la scena di carico.

```ts
// src/shared/snapshot.ts
export interface Snapshot {
  readonly step: number; readonly now: Time; readonly pace: number; readonly paused: boolean
  readonly shop: { name: string; symbol: number; main: Tint; second: Tint; sign: CatalogId; state: 'open' | 'closing' | 'closed' }
  readonly balance: Cents
  readonly structure: StructureLook
  readonly furniture: readonly { slot: Slot; now: FurnitureLook; icon: 'unserved' | 'empty' | 'build' | null; shelf?: number }[]
  readonly prices: Readonly<Record<CatalogId, Cents>>
  readonly dock: readonly (DockCrate | null)[]                                      // sei posti; sette solo con l'ultimo collo di buste (ME-113)
  readonly cargo: readonly DockCrate[]   // i colli a bordo del camion, come in `Change`; nessuno se è via o ha già scaricato tutto
  readonly people: readonly { who: Slot; person: PersonLook; holds: Holding | null; face: 'happy' | 'calm' | 'upset'; hurry: boolean }[]
  readonly vehicles: readonly { who: Slot; vehicle: VehicleLook }[]                 // automobili, moto e biciclette; il camion no
  readonly ground: readonly GroundLook[]   // le spese a terra, dalla più vecchia
  readonly segments: ArrayBuffer    // il tratto in corso di ogni persona, di ogni veicolo e, se c'è, del camion, con i suoi tempi
  readonly count: number            // quanti tratti: valgono i primi `count`, come in Frame
  readonly path: Uint16Array        // la strada del proprietario (AS-88), come in `Change`; vuota se è fermo
}
```

**Una prova lo tiene d'accordo con i messaggi:** si prende uno stato completo, ci si applicano mille messaggi e si confronta con lo stato completo di quel momento. Devono essere uguali.

---

## 6. Le pagine del tablet

```ts
// src/shared/pages.ts
export interface PageRequest {
  readonly page: string
  readonly of?: Id | CatalogId | Edge      // di quale cosa si parla: il suo id, una voce del catalogo, il bordo per un pezzo di muro, il giorno per un conto, il numero di una stanza
  readonly model?: CatalogId               // l'arredo nuovo, quando `of` è quello da sostituire: lo vuole `replace` (CO-78)
  readonly show?: string                   // ciò che si è scelto in «Mostra» (SC-89), o la parte di una pagina che si vuole
  readonly shelves?: readonly number[]     // i ripiani scelti in una scheda, da 1: li vuole `assign`
  readonly cart?: readonly OrderLine[]     // i colli del carrello, nell'ordine in cui sono stati aggiunti (ME-32)
  readonly name?: string                   // il nome del negozio che si sta scrivendo: lo vuole `sign` (PA-19)
}
export interface PageBase { readonly page: string; readonly at: Time }
/** Per ogni pulsante il motivo per cui è spento, o `null` se si può. */
export type Can<Button extends string> = Readonly<Record<Button, Reason | null>>
/** Dei pezzi di un prodotto. Come in tutte le pagine, `product` può essere anche un materiale del negozio: le buste di carta (decisione 66). */
export interface Goods { readonly product: CatalogId; readonly units: number }
```

Ogni pagina è un file in `src/shared/pages/`. **I tipi di un giro si scrivono tutti alla sua apertura** ([COME-SI-LAVORA.md](../COME-SI-LAVORA.md)), dai capitoli 8 e 5: *perché* le due officine che li usano partono insieme. Poi le Regole riempiono la pagina, in `src/rules/pages/`, e Sito e tablet la mostra. Un esempio, la scheda di SC-60:

```ts
// src/shared/pages/furniture.ts
export interface FurniturePage extends PageBase {
  readonly page: 'furniture'
  readonly id: Id; readonly model: CatalogId; readonly number: number               // «Frigorifero a due porte 1»
  readonly says: Saying                                                             // «Burro: finito in sala.»
  readonly coming: boolean                                                          // SC-57: «Ci stai già portando la merce.»
  readonly shelves: readonly ShelfCard[]                                            // il ripiano 1 è il primo
  readonly paid: Cents; readonly resale: Cents
  readonly can: Can<'move' | 'sell' | 'replace'>                                    // replace: «Sostituisci» (SC-49), la pagina `replace`
}
/** Un ripiano, o un modulo di un arredo da deposito. */
export interface ShelfCard {
  readonly product: CatalogId | null   // quello dei pezzi che ci sono; se è vuoto, quello del cartellino
  readonly label: CatalogId | null     // il cartellino: può essere già di un altro prodotto (ME-50); null se è libero, anche con dei pezzi sopra (ME-39, ME-49)
  readonly units: number; readonly holds: number; readonly missing: boolean
  readonly can: Can<'restock' | 'assign' | 'free' | 'takeBack'>
}
```

- **I pezzi delle schede sono quelli che si vedono** 💡 (ME-04). Mentre una persona sistema un ripiano della sala, o lo svuota, `units` e `missing` in `shelves`, `displayed`, `carried` e `shelves` in `product`, e `holds` in `owner` contano anche i pezzi già passati in quel gesto: tanti quanti ne tocca al tempo trascorso, interi. Se il gesto si interrompe tornano quelli di prima. I colli di un modulo si muovono interi, a gesto finito. `can`, gli avvisi e ogni altra pagina guardano i pezzi delle regole. Lo fa `src/rules/pages/seen.ts`, senza toccare lo stato.
- **`can` c'è in ogni pagina con dei pulsanti.** Sta accanto alla cosa a cui si riferisce: due ripiani dello stesso scaffale, uno pieno e uno vuoto, danno due risposte diverse. Con più ripiani scelti il pulsante si accende se va bene almeno uno.
- **Con `impossible` il pulsante non c'è proprio** (SC-54): «Rifornisci» su un modulo del magazzino, «Monta» su una sagoma in viaggio, o su un pacco di cui il proprietario si sta già occupando: allora `coming` è vero, e al posto del pulsante c'è la riga che lo dice (SC-57). Con ogni altro motivo si vede, spento, con la sua frase. *Perché:* quali pulsanti ha una cosa lo sanno le regole, e la scheda non rifà il conto.
- **`free` toglie il cartellino.** Su un modulo del magazzino è il pulsante «Libera» (SC-59); su un ripiano in sala è «Nessun prodotto», dentro «Assegna prodotto» (SC-61).
- **Le pagine della fase 1:** `bar`, `build`, `order`, `cart`, `orders`, `stockroom`, `prices`, `product`, `account`, `ledger`, `notices`, `opening`; le schede `furniture`, `checkout`, `customer`, `parcel`, `dock`, `truck`, `sign`, `owner`, `wall`; e altre quattro:

| Pagina | Che cos'è |
|---|---|
| `assign` | «Assegna prodotto»: che cosa va bene su quel ripiano e, di ciò che non va, il motivo (SC-61) |
| `sale` | La conferma di una vendita: quanto si incassa e dove va la merce (SC-62, CO-71) |
| `level` | Gli XP che mancano e da dove arrivano (SC-29) |
| `skipped` | Il riepilogo dopo un salto (SC-137, PA-83) |

- **`bar` ha `minute`,** l'inizio del minuto che si legge nell'orologio. *Perché:* una pagina in cui cambia solo `at` non si rimanda; così la barra torna una volta al minuto di gioco, e non quattro volte al secondo.
- **`bar.bell` è la campana:** quanti avvisi sono da leggere (`unread`), il livello del più grave ancora da sistemare (`worst`), letto o no, e `fresh`, quelli `urgent` e `warning` ancora da leggere, nati o tornati da leggere negli ultimi 5 minuti di gioco. I cinque minuti finiscono insieme a un minuto dell'orologio, così la barra cambia una volta sola. La pagina mostra ognuno una volta sola, per 5 secondi veri (SC-129): lo riconosce da `id` e `level`. *Perché 5 minuti:* chi riapre la partita non rivede passare gli avvisi di prima.
- **`bar.avatar` è chi si è scelto all'inizio** (PA-23), 0 o 1, com'è in `NewGame`: la foto sul pulsante di un lavoro che si fa di persona («Rifornisci», «Porta in magazzino») è la sua. Non cambia mai. *Perché qui e non in `owner`:* quel pulsante sta in tante finestre, anche nel tablet, e la barra è l'unica pagina sempre aperta.
- **Per una cosa che ha un id si chiede sempre `furniture`.** La risposta dice in `page` quale scheda è: `parcel` finché è pagata ma non pronta, cioè sagoma in viaggio o pacco; poi `furniture` o, dal giro 3, `checkout`. Cambia da sola, per esempio quando il pacco è montato. Se la cosa non c'è più arriva `null`, e la scheda si chiude (SC-37).
- **Senza `of`, `build` è l'elenco:** `items`, con prezzo e `can.buy`. Con `of` = una voce del catalogo arriva solo `quote`, il suo preventivo, e `items` è vuoto. Serve alla pagina dell'arredo (SC-75).
- **Mentre si ha in mano qualcosa da comprare** la pagina tiene aperta `build`, con `of`. Da `quote` vengono i numeri della barra: prezzo, saldo dopo il prossimo clic (con Maiusc o senza, CO-42), consegna, montaggio e, se serve, l'avviso di SO-13 (SC-40, SC-42). `after` è `null` quando i soldi non bastano. *Perché:* quanto ci mette ad arrivare è una regola (CO-56), e la pagina non può usare le regole.
- **La scheda `owner`** dice che cosa fa e che cosa ha in mano (SC-59). «Fermati» c'è finché ha un incarico, quindi anche mentre serve senza clienti; «Rimetti a posto» se ha in mano della merce e non la sta già rimettendo a posto (ME-65). Se no sono `impossible`. `says` guarda il viaggio, non il lavoro: per rifornire un ripiano a volte prima lo si libera (`owner.takeBack`), o si rimette a posto ciò che si aveva in mano (`owner.putBack`).
- **La scheda `checkout`** è quella di una cassa pronta (SC-59). Il suo ripiano è uno solo, quello delle buste. `waiting` conta tutta la fila, compreso chi paga, come «Cassa 1 · 3 in fila» (SC-35); `line` dice com'è vestito ognuno, dal primo (AS-81), così la scheda disegna la fila; `waited` è l'attesa del primo che non sta ancora pagando, a minuti interi, almeno uno. `says` è il primo che vale fra `bags.missing`, `checkout.unserved` e `nothing.missing`: *perché* senza buste non basta che qualcuno serva (CL-160). «Servi» non c'è se serve già qui o ci sta andando, e al suo posto si legge `serves` (SC-57).
- **La scheda `customer`** si chiede con `of`, il suo id. Nella fase 1 dice solo il suo inventario (SC-65, SC-59): di ogni prodotto quanti pezzi ha preso e quanto costano, al prezzo che ha visto (CL-64), e la spesa fin lì. `look` è com'è vestito, per il suo ritratto. Resta anche dopo che ha pagato; quando esce dal lotto arriva `null`, e si chiude. È una pagina e non un pezzo del messaggio alla vista: *perché* serve solo a chi ha cliccato, e dalla fase 3 per un ladro deve dire che non ha preso niente (AS-95). Lo decidono le regole, così la pagina non lo sa.
- **Le altre schede** arrivano con la loro fase, una per riga di SC-59.

**Le pagine della merce e del lavoro** arrivano nel giro 2. Che cosa vuol dire ogni campo è scritto accanto al suo tipo; qui, come si chiedono e perché sono fatte così.

| Pagina | Si chiede con | Da sapere |
|---|---|---|
| `order` | – | L'elenco intero, reparto dopo reparto: reparti e ricerca li fa la pagina. Il costo è del collo intero. Non ha `can`: «+1 collo» non si spegne mai, e se è troppo lo dice il carrello |
| `cart` | `cart`, i colli | Il conto di ME-28. `total` è il `cost` di `goods.order`. Se non ci sta tutto, `can.pay` è `order.noRoom` e `smaller` è l'ordine da proporre: un clic lo mette al posto del carrello (ME-32). `short` dice per che cosa dopo non basterebbero i soldi: `checkout`, `goods` o `bags`, il primo che vale di SO-13, come in `quote`. In `lacking` un prodotto non c'è più appena si è pagato un arredo adatto, anche se deve ancora arrivare. Un carrello che non è un ordine, con un prodotto ripetuto o chiuso, non ha una pagina: `null` |
| `orders` | – | Una tessera per consegna, con il camion sulla strada (SC-79): dov'è lo dice `left`, da due ore in giù. Con `left` a 0 la merce è arrivata, ma aspetta sul camion (ME-35) |
| `stockroom` | – | I prodotti e gli scaffali del retro insieme: passare dagli uni agli altri (SC-81) non chiede niente |
| `product` | `of`, il prodotto | Dov'è la merce (ME-09, ME-10) e i suoi ripiani. In `coming` una consegna la cui ora è già passata aspetta sul camion (ME-35). «Rifornisci tutti» manda `restockProduct`. `null` se `of` non è una merce che si può comprare |
| `assign` | `of`, l'arredo; `shelves`, i ripiani scelti | `shelves` e `product` sono quelli di `shelf.assign`. I prodotti sono sempre nell'ordine del catalogo. Di quelli che non hanno ancora un ripiano, o un modulo, `waiting` sono i pezzi che il negozio ha già, `arriving` quelli in viaggio; degli altri sono 0. Ciò che non va ha il suo motivo, in fondo (SC-61) |
| `sale` | `of`, l'arredo | `value` è quello di `furniture.sell`. `goods` dice dove finisce ogni prodotto, `withoutShelf` chi resta senza un posto (CO-71) |
| `notices` | `show`: niente, o `week` | Da sistemare o da leggere; con `week` gli ultimi sette giorni, anche quelli risolti (SC-124) |
| `dock`, `truck`, `owner` | – | Tre schede: di ognuno ce n'è uno solo, quindi senza `of`. Quella del camion diventa `null` quando se ne va, e si chiude. In quella dello scarico `coming` dice che il proprietario sta già portando dentro i colli: la riga prende il posto di «Porta in magazzino» (SC-57). La chiede anche la scheda di uno scaffale del retro, che dice quanti colli aspettano lì (ME-46) |

**Le pagine dell'apertura e dei soldi** arrivano nel giro 3.

| Pagina | Si chiede con | Da sapere |
|---|---|---|
| `opening` | – | La finestrella che scende dallo stato (SC-133). `week` è quello di `shop.hours`: per cambiare un giorno si rimandano tutti e sette. Di «Apri ora» e «Chiudi ora» uno è sempre `impossible`. Se non si può saltare `skips` è vuoto, e il motivo di `can.skip` si legge al suo posto (PA-85). Se si può, le righe sono sempre quattro: una già passata è spenta, e i suoi numeri sono zero. `days` dice fra quanti giorni è: se non è oggi il pulsante dice il giorno (SC-136). `skip.passed` arriva solo come risposta al comando |
| `skipped` | – | L'ultimo salto da quando si è aperta la partita, se no `null`. Non si salva 💡: *perché* appena si riprende a giocare non serve più. `notices` sono gli avvisi nati mentre il tempo correva e non ancora risolti, nell'ordine della campana. Mentre il tempo corre la pagina non cambia: ci sono i messaggi `skipping` (sezione 9) |
| `level` | – | La finestrella di SC-29. In `sources` c'è solo ciò che dà esperienza nella fase in cui si gioca |
| `prices` | – | L'elenco intero, reparto dopo reparto, come `order`. Non ha `can`: «Torna al consigliato» c'è se `price` è diverso da `advised`, e una cifra che non va la rifiuta `price.set` (SO-04). Il margine lo calcola la pagina con `margin(price, cost)`, da `src/shared/money.ts`, perché deve cambiare mentre si scrive |
| `account` | `of`, il giorno; senza, oggi | Le caselle di SO-34 arrivano in `rows`, nel loro ordine e già con il segno: `income`, `goods` (gli ordini senza il trasporto, buste comprese), `building` (arredi, lavori e terreni, meno ciò che torna: può essere sopra zero), `transport`, e `total`, i soldi del giorno, che è la loro somma e di quanto è cambiato il saldo. Si ricavano dai totali di ogni voce, quindi anche per i giorni di una partita vecchia. L'utile non c'è (SO-16). `without` è la somma di `causes` e di `closing`. In `causes` c'è una voce per ogni motivo e prodotto, e `goTo` è il suo «Portami lì» (CL-98): il ripiano, la scheda del prodotto o, per un prezzo, `{ page: 'prices', of }`, cioè la sua riga in «Prezzi» (SC-161). `lost` è quanto valevano le loro liste, tutte insieme (CL-55); `null` se qualcuno di loro era uscito prima che si contasse, in una partita del formato 2 o di prima. `moment` è la fotografia dell'ultimo (CL-99), nel minuto `at`. Se il prodotto mancava dice il ripiano che ha guardato, `null` se in sala non ne ha uno, i pezzi in magazzino e allo scarico, e che cosa stava facendo il proprietario. Se costava troppo, il prezzo che ha visto e fino a quanto avrebbe pagato. Dopo sette giorni è `null`, come le righe del registro |
| `ledger` | `show`, il reparto; senza, tutto | Riga per riga oggi e i sette giorni prima, poi un totale per voce e per giorno (SO-29). Con un reparto scelto ci sono solo gli scontrini e gli ordini in cui c'è qualcosa di suo, e `amount` è la sua parte; `after` è sempre il saldo dopo tutto il movimento 💡. Di un ordine `order` dice quanti prodotti e quanti colli, con un reparto scelto solo i suoi: si contano dai pezzi già salvati con la riga (`lines` di `src/rules/state.ts`), quindi il formato delle partite non cambia. È `null` per gli altri movimenti, e per un ordine salvato senza i suoi pezzi: si legge «Ordine di merce». Le buste date con la spesa non contano: valgono 0. Un giorno vecchio senza movimenti non c'è 💡. Il trasporto non si divide, e `days` è vuoto: *perché* dei giorni vecchi si tiene solo il totale di ogni voce |
| `tasks` | – | La lista dei lavori (SC-231): il primo è quello in corso, gli altri aspettano, in quest'ordine. Arriva anche vuota o con un lavoro solo; si vede da due in su. Piena ha undici voci, e può averne dodici: «Rimetti a posto» e un lavoro interrotto entrano sempre. `on` è la miniatura e il nome 💡: l'arredo che si monta o si svuota, la cassa, il prodotto che si porta. «Rifornisci» dà il prodotto se quei ripiani ne hanno uno solo, se no l'arredo. «Porta in magazzino» e «Rimetti a posto» danno quello del viaggio in corso o, se aspettano, del primo che farebbero adesso: `null` se non c'è niente da portare |

**Le pagine dell'edificio** arrivano nel giro 4. I comandi che mandano sono nella sezione 2, le sagome nella 11.

| Pagina | Si chiede con | Da sapere |
|---|---|---|
| `build` | – | «Strutture» è `walls`: i pezzi di muro che si possono comprare, nell'ordine di CO-127, con il prezzo. È la stessa voce nei riquadri del tablet e nelle figurine della barra in basso (decisione 68). `can.buy` dice quanto manca se i soldi non bastano nemmeno per la differenza più piccola, cioè al posto del muro che rende di più dove il pezzo ci può stare (`bestTrade`, SO-14); su quello che si copre davvero lo dice la sagoma (SC-44). Un pezzo di muro non ha una pagina sua, come quella di un arredo (SC-75): il suo riquadro lo mette in mano 💡 |
| `build` | `of`, un pezzo di muro | Finché lo si ha in mano arriva `wall`: prezzo, saldo dopo e, se serve, l'avviso di SO-13. Valgono finché la sagoma non è su un muro; lì che cosa copre, quanto torna e il saldo dopo li dà `held`, con `replaces` e `after`; se i soldi non bastano `after` non c'è, e si legge quanti ne mancano. Cambiando figurina cambia `of` |
| `wall` | `of`, uno qualunque dei suoi bordi | La scheda di un pezzo di muro (SC-59). `back` è quanto torna, cioè il `value` di `wall.remove`: se è 0 si legge «Non torna niente: c'era già.» (SC-45). `can.remove` dice perché non si demolisce: è l'unico ingresso, qualcuno non arriverebbe più dove deve, un muro pieno chiude l'edificio. `swaps` sono i pezzi di «Cambialo con», nell'ordine di CO-127, senza quello che c'è già e senza quelli che lì non ci stanno: un clic manda `wall.put` su `edge`, con `price` come `cost` e `back` come `value`; `can` dice perché quel pezzo adesso no. Se con `move` non c'è un motivo, dove si può mettere lo dice la sagoma. I pezzi che stanno dentro hanno `change`, `move` e `remove` `impossible`, e `swaps` vuoto: nella fase 1 si dipingono e basta. `null` se lì non c'è più un muro. Se il pezzo cambia la scheda resta, con quello nuovo |
| `sign` | `name`, il nome che si sta scrivendo; senza, se non se ne scrive uno | L'insegna (SC-64). Il simbolo si legge e basta; `name` è il nome di adesso, i colori sono due di `COMPANY_TINTS`, sempre diversi. `can.name` dice perché il nome della domanda non va bene (PA-19), ed è lo stesso motivo con cui `shop.name` lo rifiuterebbe; `null` se va bene o se non c'è. È tutto gratis, e i colori non hanno un `can`: quello già preso lo sa la pagina. Con «Annulla» la pagina rimanda il nome e i due colori che aveva trovato |

**Le pagine della fase 2.** Qui ci sono i giri 1 e 2; ogni giro aggiunge le sue quando si apre. Un campo che le regole non riempiono ancora manca: *perché* uno zero si leggerebbe come un numero vero.

- **La scorta è un tipo solo,** `Stock`, in `src/shared/pages/stock.ts`. Sta in `stock` in tre pagine: `stockroom` per ogni prodotto, `product`, `order` per ogni voce. *Perché:* «Da riordinare» vuol dire la stessa cosa dappertutto, e il conto lo fanno le regole una volta sola.

| Campo di `stock` | Che cos'è |
|---|---|
| `have` | La somma di ME-70: in magazzino, allo scarico e in viaggio; senza un modulo anche esposti e in mano |
| `min`, `max` | I due numeri di ME-67. Si cambiano con `stock.limits` |
| `space` | Dove finisce la barra di SC-80, e fin dove può arrivare il massimo (ME-69): quanto ci sta nei moduli assegnati o, senza, il posto in vendita |
| `module` | Ha un modulo assegnato. Se no si legge «Nessun modulo», e i due numeri non si scelgono (SC-224, ME-105) |
| `crates` | Quanti colli servono (ME-71). Da 1 in su il prodotto è «Da riordinare»; 0 vuol dire che basta |

- **`stock` non c'è** se il prodotto non ha né un modulo né un ripiano, e per le buste di carta 💡. *Perché le buste:* ME-67 parla di prodotti, e le buste sono un materiale (ME-111); che stanno finendo lo dice già il loro avviso.
- **Nemmeno un prodotto che oggi non si può ordinare ha `stock`:** quello che si compra più avanti, e di cui resta la merce vecchia (decisione 83). Vale per le regole vere e per quelle finte. Niente barra, niente minimo e massimo, niente «Da riordinare», e non conta in `toReorder`; quanti pezzi restano lo dicono ancora `stockroom`, `dock` e `displayed`. Quando l'albero lo apre, `stock` compare da solo. *Perché:* «Da riordinare» chiederebbe una cosa che il tablet non lascia fare.
- **In `stockroom`** ciò che è da riordinare sta in cima (SC-80), anche se nel retro non ce n'è nemmeno un pezzo. `freeModules` sono i moduli liberi, e c'è solo se c'è almeno uno scaffale.
- **In `bar`** `toReorder` dice quanti prodotti sono da riordinare, con o senza un modulo (SC-33, SC-224). Se non ce n'è nessuno il campo non c'è, e il pulsante non ha un numero.
- **La scheda `customer`** ha `visit`, con tutte le voci di CL-129: nome, chi è, quante visite, soddisfazione, pazienza, che cosa fa, quanto ha con sé, come porta la spesa, la lista e i pensieri. `goods` e `total` restano quelli della fase 1.
- **Un articolo preso solo in parte:** nella lista `units` resta quanti pezzi ne voleva, e `took` dice quanti ne ha presi. C'è solo quando sono meno. `cost` è sempre quello dei pezzi presi. *Perché:* «8» accanto a «1,30 €» sembra un errore; con `took` la tessera dice «1 su 8».
- **Per i ritratti** `customer` ha `person` e `checkout` ha `people`, uno per ogni posto di `line`: sono gli stessi `PersonLook` che riceve il negozio 3D. *Perché:* da `look` da solo non si sa come è vestito: contano anche il profilo, se è una donna e l'edizione del guardaroba con cui è nato. Con `person` si disegnano anche gli altri del suo gruppo. Sono facoltativi: dove mancano, il ritratto è uno di quelli pronti.
  - *`satisfaction` e `patience`* sono `null` finché non si contano, cioè fino al giro 2: le due barre non ci sono.
  - *`profile`* è quello con cui il gruppo è nato, e non è mai `regular`: che è un cliente abituale lo dice `regular`, accanto (CL-10).
  - *`name` e `woman`* vengono da `whoIs(seme, numero del gruppo)`, in `src/shared/names.ts`: sempre la stessa persona, mai salvata. `woman` serve alle parole, «Studentessa» o «Studente» 💡, e con lo stesso valore in `PersonLook` ai vestiti: così nome, parole e aspetto vanno d'accordo.
  - *`doing`* dice una cosa sola. Mentre va a uno scaffale, e mentre prende, è `seeking` con il prodotto; il reparto lo sa la pagina, dal catalogo. Chi ha deciso di andarsene senza comprare ha subito `leaving`, con la causa in `why` (CL-97); chi ha pagato ha `why` a `null`.
  - *La lista* è nell'ordine in cui è nata, con l'acquisto d'impulso in fondo; «in ricerca» è l'articolo di `doing`. In `similar` il prodotto è quello preso, com'è disegnato. `found` e `wanted` sono «Trovati 3 su 6»: contano anche ciò che non ci sta, e non l'acquisto d'impulso (SC-65). Un articolo con almeno un pezzo è trovato (CL-63).
  - *I pensieri* sono al massimo quattro, dal più nuovo. Ognuno ha un prodotto quando parla di quello, e allora accanto c'è la sua immagine. `goTo` porta al ripiano che manca, al prezzo troppo alto, o a ciò che c'è da ordinare; è vuoto quando non c'è niente da sistemare. 💡 È vuoto anche per «Con un cestino prenderei altro.»: nessun avviso lo dice (CL-68), e i cestini possono essere ancora da sbloccare.
  - *Chi è uscito* ha `doing` a `left`. Dal giro 2 la scheda resta (SC-66) e prende le voci di CL-99; fino ad allora arriva `null`, come nella fase 1.

- **`product` ha anche il prezzo** (SC-84): `price`, con costo, consigliato e prezzo di un pezzo; `null` per i materiali.
- **I pezzi venduti negli ultimi sette giorni** (SC-84) sono `soldInWeek`, accanto a `soldToday`, `null` per i materiali. Sono quelli dei sette giorni finiti prima di oggi, e li danno le vendite giorno per giorno di SO-77.
- **Quanto vale la merce e per quanto basta** (SO-32, SO-33): in `product` è `reserve`, per chi clicca «Scorta»; in `stockroom` sono `worth` e `income` di tutta la merce, buste comprese. `worth` è ciò che è costata, divisa fra sala e retro 💡: ciò che ha in mano un cliente è ancora in sala, ciò che porta il proprietario è nel retro, e ciò che è in viaggio non c'è ancora. `days` è a giorni interi, per difetto; `null` vuol dire che in una settimana non se n'è venduto nessuno, e si legge «–».
- **Il collo di buste che si ordina sempre** (ME-113): per quell'ordine `can.pay` non è mai `order.noRoom` né `money.short`, `dock` lo conta, e `after` è sotto zero se i soldi non bastano: lì non è `null`. `crates` di `dock` ha un settimo posto solo mentre lì c'è il collo.
- **`skipped`** non ha `delivery.arrived` fra i suoi avvisi 💡: *perché* quell'avviso conta solo l'ultima consegna, e accanto a tutti i colli del salto sarebbe un altro numero.
- **La lista dei lavori** (PA-128, SC-231):
  - *`owner.work`* comincia subito, o va in fondo. Prima di un «Servi» che aspetta 💡: niente gli va oltre (PA-34). Se il proprietario sta servendo va per primo, e quel «Servi» è finito. «Rimetti a posto» va sempre per primo, e il lavoro che portava quella merce esce. Lo spengono `work.listed` e `work.full`, prima dei motivi del lavoro; solo `impossible` viene prima di loro, perché lì il pulsante non esiste.
  - *`owner.sort`* mette `task` davanti a `before`, o in fondo con `null`: sempre prima di «Servi». «Fallo subito» è `before` uguale al primo della lista. È `gone` se uno dei due non c'è più, `impossible` se si chiede a «Servi» di andare in un posto che non è il primo o l'ultimo.
  - *`owner.drop`* toglie un incarico solo; su quello in corso si passa al prossimo. `gone` se non c'è più. `owner.stop` e `owner.go` svuotano la lista.
  - *La pagina `tasks`* lo schermo la tiene aperta. *Perché non dentro `bar`:* la barra torna ogni minuto, la lista solo quando cambia.
  - *Le schede degli arredi e dello scarico* dicono `coming` solo per il lavoro in corso; per uno in attesa il pulsante è spento con `work.listed`.
  - *Prima del salto* la pagina `opening` dice in `tasks` quanti sono (PA-82), compreso quello in corso. `toBuild` toglie i pacchi che nella lista faranno in tempo a essere montati.
- **Le ore di una consegna sono a minuti interi,** come `minute` nella barra: «Arriva alle 10:40» cambia una volta al minuto, non a ogni messaggio.
- **I materiali del negozio non hanno campi loro.** Dove c'è un prodotto ci può essere anche il collo delle buste (ME-111): `getGoods(id)`, dal catalogo, dice quale dei due è. Solo in `order` hanno una voce a parte, `group: 'supplies'`, che si legge «Materiali» (SC-77).
- **Il ripiano delle buste è uno di `shelves`**, nella scheda di una cassa come in quella di uno scaffale (ME-112). Ha acceso solo `restock`: `assign`, `free` e `takeBack` sono `impossible`. Quando una cassa resta senza, la prima riga lo dice con un codice suo, `bags.missing`, «Qui mancano le buste di carta.», e non con `product.missing`. *Perché:* «finito in sala» sarebbe falso, se le ha la cassa accanto.
- **`SpaceLeft` conta la merce in viaggio come già arrivata** (ME-33), nel magazzino e nella scheda dello scarico. *Perché:* è il posto su cui si può contare davvero.

**Le pagine del giro 2, l'edificio.**

| Pagina | Si chiede con | Da sapere |
|---|---|---|
| `lots` | – | «Terreni» (SC-47): solo quelli che non sono ancora suoi, nell'ordine di `LOTS`; vuoto se li ha tutti. `open` dice se tocca il suo lotto: se no ha il lucchetto, e `can.buy` è `lot.apart`. Uno che tocca ma costa troppo non ha il lucchetto: si legge quanto manca 💡. Gli stessi numeri e gli stessi `open` vanno a `preview({ lots })` |
| `rooms` | – | «Stanze» (SC-46), scarico compreso. `number` è quello che si legge, «Sala 2», e `null` se di quell'uso ce n'è una sola: lo dà `roomNumber`, in `src/shared/rooms.ts`, che usa anche il negozio 3D per la scritta sul pavimento |
| `room` | `of`, il numero della stanza | La stessa voce, con `can.change`: perché non può diventare l'altro uso (CO-28). Il tasto dell'uso di adesso è sempre spento, e lo sa la pagina. Per lo scarico `change` è `impossible`. `null` se quel numero non c'è più |
| `replace` | `of`, l'arredo da cambiare; `model`, quello nuovo, quando è scelto | «Sostituisci» (SC-49): `items` sono gli altri della sua categoria, con il prezzo; in `can.buy` quanto manca conta già `back`, ciò che torna del vecchio (SO-14). `goods` dice dove va la merce che contiene, come in `sale`. Con `model` arriva `quote`: `price` e `back` sono il `cost` e il `value` di `furniture.replace`, `pays` la differenza, `after` il saldo dopo, `without` i prodotti che nel nuovo restano senza un ripiano (CO-79). `can.replace` dice perché quell'arredo adesso non si cambia con niente. Un pacco e una sagoma non si sostituiscono: si vendono 💡 |

- **In `build`** ci sono anche `grow`, quanto costa una casella e se i soldi bastano almeno per una, e `lots`, quanti terreni restano da comprare: a zero la voce «Terreni» non serve più. Di ogni pezzo di muro `where` dice se va su un muro esterno (`outer`) o dentro (`inner`).
- **In `wall`** c'è `joins` solo se demolendo quel pezzo una sala e un retro diventano una stanza sola (CO-27): sono i due tasti, ognuno con il motivo che lo spegne. Quello scelto è il `becomes` di `wall.remove`. Se si spegnerebbero tutti e due il motivo sta già in `can.remove`.
- **«Sostituisci» e «Sposta» nelle schede:** `can.replace` c'è negli arredi pronti e nelle casse; un pacco non ce l'ha. Nella scheda dello scarico `can.move` mette in mano `{ dock: true }`; è `use.busy` finché c'è il camion (CO-68).

**La prima riga di una scheda** (SC-56) è `says`: un codice con i suoi dati, come un motivo. È una sola, e comincia dal problema. I codici sono in `src/shared/pages/saying.ts`; la frase la dà `sayCard(says, language)`, da `src/text`. Ogni giro aggiunge quelli delle sue schede.

| Codice di `says` | Dati | La frase |
|---|---|---|
| `parcel.onTheWay` | `left` | «Arriva tra 2 ore» (CO-57) |
| `parcel.toBuild` | `left` | «Da montare: 15 minuti.» 💡 |
| `product.missing` | `product`: il primo ripiano con un prodotto finito | «Burro: finito in sala.» |
| `bags.missing` | – | Una cassa senza buste, anche se quella accanto le ha: «Qui mancano le buste di carta.» 💡 |
| `checkout.unserved` | `waiting`: quanti in fila | Una cassa con la fila, se nessuno la serve e nessuno ci sta andando: «Non serve nessuno: 3 clienti aspettano.» 💡 |
| `shelves.free` | – | Nessun ripiano ha un cartellino: «Nessun prodotto: scegli che cosa metterci.» 💡 |
| `nothing.missing` | – | «Tutto a posto.» |
| `modules.room`, `modules.full` | – | Arredo da deposito: «Qui c’è ancora posto.», «Qui è tutto pieno.» 💡 |
| `owner.idle`, `owner.going` | – | «Non stai facendo niente.», «Stai andando dove hai cliccato.» 💡 |
| `owner.build` | `furniture` | «Stai montando: Scaffale a parete piccolo 2.» 💡 |
| `owner.restock`, `owner.takeBack`, `owner.putBack`, `owner.store` | `product`: quello di questo viaggio | «Stai rifornendo: Burro.», «Stai riportando indietro: Burro.», «Stai rimettendo a posto: Burro.», «Stai portando in magazzino: Burro.» 💡 |
| `owner.serve` | `furniture`: la cassa | «Stai servendo: Cassa 1.» Anche mentre ci va, e senza nessuno in fila (PA-34) 💡 |
| `owner.finishing` | `furniture`: la cassa | «Stai finendo lo scontrino: Cassa 1.» Gli si è detto di fermarsi, o di fare altro, a metà di uno scontrino: prima lo finisce (PA-33) 💡 |
| `dock.holding` | `crates`: quelli rimasti sul camion | Lo scarico, il primo che vale: «2 colli sono rimasti sul camion: fai posto e scendono da soli.» |
| `dock.full` | – | «Lo scarico è pieno.» 💡 |
| `dock.crates` | `crates` | «Qui ci sono 5 colli.» 💡 |
| `dock.empty` | – | «Qui non c’è niente.» 💡 |
| `truck.brings`, `truck.holding` | `crates` | «Porta 3 colli.», «2 colli sono rimasti a bordo: non c’è posto.» 💡 |
| `shop.openUntil` | `at`; `today`, se succede oggi | «Aperto fino alle 20:00.» |
| `shop.openAlways` | – | «Aperto finché non premi “Chiudi ora”.» |
| `shop.closedUntil` | `at`, `today`; `closing`, se dentro c'è ancora qualcuno | «Chiuso. Riapre lunedì alle 08:00.» |
| `shop.closedAlways` | `closing` | «Chiuso finché non premi “Apri ora”.» |
| `shop.notYetOpened` | – | «Chiuso. La prima volta si apre a mano.» |
| `shop.cannotOpen` | `closing`; `why`, il motivo: `open.nothing`, `open.noCheckout` o `open.noBags` | «Chiuso. Per aprire serve una cassa pronta.» |

`left` è a minuti interi, per eccesso: un minuto cominciato conta intero. *Perché:* come `minute`, la scheda torna una volta al minuto.

**I codici `shop.…` sono la riga dello stato** (SC-134), in cima ad «Apertura». Con `today` falso si legge anche il giorno: «Aperto fino a lunedì alle 20:00.» Le 24:00 sono del giorno che finisce, «Aperto fino a mezzanotte.»; le 00:00 di quello che comincia, «Riapre domenica alle 00:00.» 💡. Con `closing` si legge «In chiusura» al posto di «Chiuso» 💡.

---

## 7. Gli avvisi

```ts
// src/shared/notices.ts
export interface Notice {
  readonly id: Id
  readonly code: NoticeCode                       // uno di quelli qui sotto: 'product.missing'
  readonly level: NoticeLevel                     // 'urgent' | 'warning' | 'info': !!, !, i
  readonly about: Id | CatalogId | null           // la cosa: codice + cosa = un avviso solo (SC-125)
  readonly data: Readonly<Record<string, number | string | Named>>
  readonly since: Time                            // da quando; se torna entro un'ora è ancora quella di prima (SC-125)
  readonly until: Time | null                     // null: il problema c'è ancora
  readonly read: boolean
  readonly goTo: GoTo
}
/** Dove porta un clic su un avviso, o «Portami lì»: la scheda di un arredo, una casella, una pagina del tablet (SC-127, SC-128). */
export interface GoTo { readonly furniture?: Id; readonly cell?: Cell; readonly page?: PageRequest; readonly action?: 'reload' }
```

| Codice | Livello | Dati |
|---|---|---|
| `checkout.unserved` | `warning` | `furniture`, `waiting` |
| `checkout.bags` | `warning`; `urgent` se di buste non ne ha più, e per questo lì qualcuno aspetta o il negozio non può aprire | `furniture`; `units`, le buste che restano; `then`, come qui sotto, e prima di `order` anche `serve`: `other` è la cassa che ne ha ancora, e `stops` non c'è, perché chi aspettava ci va da solo (CL-160); al posto di `order`, quando l'ordine sarebbe rifiutato, `makeRoom` o `tooPoor`, con `missing`, i centesimi che mancano (SC-131); se è urgente `stops`: `customers`, con `waiting`, o `opening` |
| `shop.nothingToSell` | `warning` | – |
| `product.missing` | `warning` | `then`, il primo che vale: `coming`, la sta già portando il proprietario; `restock`; `aboard`, è arrivata ma aspetta sul camion che si faccia posto (ME-35); `arrives`, con `at`; `order`. Dalla fase 3, se la porta un altro, con `coming` c'è `who`: il suo nome |
| `stockroom.full`, `truck.holding` | `warning` | `crates` |
| `parcel.arrived` | `info` | `furniture` |
| `furniture.ready` | `info` | `furniture`; `then`: `product`, c'è da scegliere un prodotto; `serve`, è una cassa; `store`, è uno scaffale del retro. Dalla fase 2, per gli altri arredi, manca |
| `delivery.arrived` | `info` | `crates`, `stockroom`, `dock`: quanti colli ha portato l'ultima consegna, quanti sono entrati in magazzino e quanti sono rimasti allo scarico. Due camion nello stesso momento sono una consegna sola. Se la somma non torna, gli altri sono ancora sul camion. `since` è l'ora dell'ultima consegna |
| `day.closed` | `info` | `day`; `money`, i soldi di quel giorno: di quanto è cambiato il saldo (SO-34) |
| `customers.foundNothing`, dalla fase 2 | `info` | `customers`, quanti non hanno trovato niente; `product`, quello che hanno cercato di più (CL-145) |

Un esempio, del giorno 34 alle 11:24: `{ "id": 5120, "code": "product.missing", "level": "warning", "about": "fresh-milk", "data": { "then": "restock" }, "since": 48204000, "until": null, "read": false, "goTo": { "furniture": 1042 } }`

**Dove porta un clic** (SC-127): `furniture` apre la scheda di quell'arredo, `page` una pagina del tablet. Lo scarico ha tutte e due le cose, `{ cell, page: { page: 'dock' } }`: la telecamera va sulla casella e si apre la sua scheda 💡. Se c'è da ordinare qualcosa (`then: 'order'`) si apre la scheda del prodotto, dove c'è «Ordina» (SC-131); se la merce è ancora sul camion (`then: 'aboard'`) si va allo scarico, dove c'è da fare posto; con `then: 'serve'` si apre la scheda dell'altra cassa, dove c'è «Servi». `day.closed` apre il conto di quel giorno; `customers.foundNothing` la scheda del prodotto più cercato 💡 e, dal giro 3, «Rinunce». Se quell'arredo intanto è stato venduto `goTo` è vuoto, e il clic non porta da nessuna parte.

**Quando non c'è niente da sistemare, letto vuol dire anche risolto** (SC-126): vale per `day.closed`, `delivery.arrived` e `furniture.ready` senza un prodotto da scegliere. Lì `notice.read` scrive anche `until`. Quando nascono, e quando si chiudono da soli, è in [regole.md](regole.md), 10.

**Tre avvisi li aggiunge la pagina**, non le regole, e non finiscono nel salvataggio: `save.failing`, `urgent` (PA-104); `game.slow`, `info` (SC-154); `game.updated`, `info`, con il pulsante «Ricarica» (SC-128). Il loro `id` sta sotto lo zero, perché le regole danno solo numeri da 1 in su, e non si mandano mai con `notice.read`. Finché durano contano nella campana e stanno in cima alla sua finestrella: che sono letti lo ricorda la pagina. I primi due portano alle impostazioni, che sono una pagina di chi apre la partita e non delle regole: `{ page: { page: 'settings' } }`, e per `game.slow` anche `show: 'general'`, cioè «Gioco». `game.slow` dura finché non si sceglie un'altra qualità. Il terzo ha `{ action: 'reload' }`: `src/ui/game-page/own-notices.ts` lo aggiunge quando la versione che dice il sito non è `NEXT_PUBLIC_BUILD`, e «Ricarica» fa una copia, la manda e ricarica la pagina.

---

## 8. Una voce del catalogo

I tipi stanno in `src/shared/catalog.ts`; le voci in `src/catalog/generated/`, scritte da `npm run catalog`. Che cosa vuol dire ogni colonna è in [CATALOGO.md](../CATALOGO.md): qui c'è come si chiama nel codice.

```ts
// src/shared/catalog.ts
export interface Names { readonly it: string; readonly en: string }
export type Phase = 1 | 2 | 3 | 4 | 5
export type Keeps = 'normal' | 'cold' | 'frozen'
export type Sides = 'none' | 'front' | 'back' | 'both' | 'all'                       // nessuno, fronte, retro, due-lati, tutti
export type Measures = readonly [width: number, depth: number, height: number]       // millimetri
/** `line` è la sua riga nel CSV, come la conta un editor. Serve solo a mostrare un elenco nell'ordine in cui è scritto (SC-77). */
export interface Entry { readonly id: CatalogId; readonly name: Names; readonly phase: Phase; readonly line: number }
/** Ciò che si compra. `node` e `ring` dicono che cosa lo apre; 'start' è la partenza. */
export interface ForSale extends Entry { readonly price: Cents; readonly node: CatalogId | 'start'; readonly ring: number }

/** arredi.csv */
export interface FurnitureModel extends ForSale {
  readonly code: string; readonly category: string                                   // '017', 'refrigeration'
  readonly width: number; readonly depth: number; readonly height: number            // caselle, caselle, millimetri
  readonly stands: 'floor' | 'wall' | 'ceiling' | 'onTop' | 'flat' | 'passage' | 'outdoor' | 'yard'   // CA-08, nello stesso ordine
  readonly customers: Sides; readonly staff: Sides                                   // da che lato si usa
  readonly keeps: Keeps | null                                                       // null: non tiene merce
  readonly shelves: number; readonly space: Size                                     // quanti ripiani, e lo spazio di ognuno
  readonly appeal: number; readonly buildMinutes: number
  readonly stationOf: CatalogId | null; readonly needsStaff: boolean
  readonly paintable: readonly string[]; readonly kit: CatalogId                     // i nomi inglesi di src/shared/paint-names.json
  readonly data: FurnitureData
}
/** Ciò che arriva in colli e si posa su un ripiano, che si venda o no. */
export interface Goods extends Entry {
  readonly label: Names                                                              // la scritta sulla confezione, o sul collo
  readonly shape: CatalogId; readonly color: string; readonly keeps: Keeps
  readonly size: Size; readonly crate: number; readonly cost: Cents                  // ingombro di un pezzo; pezzi in un collo
  readonly node: CatalogId | 'start'; readonly ring: number
}
/** prodotti.csv */
export interface ProductModel extends Goods, ForSale {
  readonly department: CatalogId
  readonly demand: 'high' | 'medium' | 'low'
  readonly carried: 'hand' | 'basket' | 'cart' | 'bulky'                             // mano, cestino, carrello, ingombrante: le regole guardano solo l'ultimo (CA-23)
  readonly variant: boolean; readonly stage: number
  readonly data: ProductData
}
/** materiali.csv: ciò che il negozio usa e non vende (CA-42). Non ha un prezzo, e non sta in un reparto. */
export interface SupplyModel extends Goods { readonly department: null }
/** Un prodotto o un materiale. Quale dei due è lo dice `department`. */
export type GoodsModel = ProductModel | SupplyModel
/** forme.csv. Le misure valgono per i prodotti che non hanno le loro (CA-27). */
export interface ShapeModel extends Entry {
  readonly measures: Measures; readonly group: 'pack' | 'fresh' | 'object'           // confezione, fresco, oggetto
  readonly fitsIn: readonly CatalogId[]                                              // `arredi_adatti`
}
/** reparti.csv */
export interface DepartmentModel extends Entry {
  readonly stage: number; readonly keeps: Keeps
  readonly suggested: readonly CatalogId[]; readonly nodes: readonly (CatalogId | 'start')[]
}
/** struttura.csv: muri, porte, piani, scale, tetti, insegne, terreni (CA-39). */
export interface StructurePiece extends ForSale {                                    // il prezzo è di una casella, o di tutto il pezzo anche se è largo due bordi
  readonly paidBy: readonly ('cell' | 'edge' | 'piece')[]                            // colonna `misura`; i rivestimenti ne hanno due
  readonly width: number | null; readonly depth: number | null                       // in bordi o in caselle; null le insegne, larghe quanto il nome (AS-45)
  readonly data: { readonly pricePerFloor?: Cents }                                  // l'ascensore: per ogni piano oltre i primi due
}
/** nodi.csv. Si usa dalla fase 3; prima basta sapere se un nodo è aperto (TECNICA.md, 4). */
export interface TreeNodeModel extends Entry {
  readonly branch: string; readonly row: number; readonly place: number; readonly requires: readonly CatalogId[]
  readonly rings: readonly {
    readonly cost: number; readonly phase: Phase; readonly opens: readonly CatalogId[]
    readonly needs: readonly (readonly { node: CatalogId; ring: number }[])[]        // `serve`: servono tutti i gruppi, di ogni gruppo basta un nodo
  }[]
}
/** ruoli.csv, dalla fase 3. */
export interface RoleModel extends Entry { readonly kind: 'works' | 'decides'; readonly stations: readonly CatalogId[]; readonly node: CatalogId }
```

- **`FurnitureData` e `ProductData`** hanno i campi della tabella delle parole, più sotto, tutti facoltativi: ciò che riguarda solo alcune voci.
- **Un elenco di codici diventa un elenco di `id`:** nel gioco `108-111` sono le quattro casse. I numeri della guida restano solo in `code`.
- **Non si copiano nel gioco** `fonte`, `note`, i testi degli anelli, i conteggi di forme e reparti, `mansioni` e `divisa`: servono a chi costruisce.

Il frigo 017, com'è nel CSV e com'è nel gioco:

`017;fridge-double-door;Frigorifero a due porte;Double-door fridge;Refrigerazione e congelamento;2;1;2.0;pavimento;fronte;fronte;freddo;10;10;2;1250;40;node-double-fridge;;no;telaio,maniglie,pannelli,fasce;kit-door-cooler;1;misto;luce=30 ante-girevoli=1-10;…`

```ts
{ id: 'fridge-double-door', code: '017', name: { it: 'Frigorifero a due porte', en: 'Double-door fridge' },
  category: 'refrigeration', width: 2, depth: 1, height: 2000, stands: 'floor', customers: 'front', staff: 'front',
  keeps: 'cold', shelves: 10, space: 1000, appeal: 2, price: 125000, buildMinutes: 40,
  node: 'node-double-fridge', ring: 1, stationOf: null, needsStaff: false,
  paintable: ['frame', 'handles', 'panels', 'bands'], kit: 'kit-door-cooler', phase: 1, line: 18,
  data: { clearance: 300, swingDoors: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] } }
```

Il latte fresco:

`fresh-milk;dept-chilled;Latte fresco;Fresh milk;LATTE;MILK;shape-milk-bottle;blu;freddo;1.25;24;0.60;1.60;alta;mano;node-dairy;1;no;2;1;guida;simili=fresh-milk;…`

```ts
{ id: 'fresh-milk', department: 'dept-chilled', name: { it: 'Latte fresco', en: 'Fresh milk' },
  label: { it: 'LATTE', en: 'MILK' }, shape: 'shape-milk-bottle', color: 'blue', keeps: 'cold',
  size: 125, crate: 24, cost: 60, price: 160, demand: 'high', carried: 'hand',
  node: 'node-dairy', ring: 1, variant: false, stage: 2, phase: 1, line: 84,
  data: { similar: 'fresh-milk' } }
```

Le buste di carta, che non si vendono:

`paper-bags;Buste di carta;Paper bags;BUSTE DI CARTA;PAPER BAGS;shape-bag-bundle;beige;normale;0.1;100;0.05;partenza;1;1;manuel;…`

```ts
{ id: 'paper-bags', department: null, name: { it: 'Buste di carta', en: 'Paper bags' },
  label: { it: 'BUSTE DI CARTA', en: 'PAPER BAGS' }, shape: 'shape-bag-bundle', color: 'beige', keeps: 'normal',
  size: 10, crate: 100, cost: 5, node: 'start', ring: 1, phase: 1, line: 2 }
```

Un pezzo di muro:

`structure-wall-with-large-window;Muro con finestra grande;Wall with large window;bordo;2;0;200;partenza;1;1;manuel;;…`

```ts
{ id: 'structure-wall-with-large-window', name: { it: 'Muro con finestra grande', en: 'Wall with large window' },
  paidBy: ['edge'], width: 2, depth: 0, price: 20000, node: 'start', ring: 1, phase: 1, line: 4, data: {} }
```

- **Tutto intero:** denaro in centesimi, ingombro e spazio in centesimi, misure in millimetri. *Perché:* 0,1 più 0,2 in un computer non fa 0,3, e un ripiano perderebbe un pezzo.
- **Quanti ce ne stanno** è una divisione fra interi: 1000 ÷ 125 = 8 bottiglie per ripiano (CA-E3).
- **Se una merce può stare in un arredo** lo dice una funzione sola, `fits(model, goods)`: forma, temperatura, altezza, almeno un pezzo (CA-12, CA-13); nelle casse solo i materiali, e in sala un materiale solo lì (ME-112). La usano le regole, il tablet e i controlli del catalogo. Il latte è alto 255 mm e la `luce` del 017 è 300: ci sta.
- **Chi ordina, porta o posa un collo chiede `getGoods(id)`**, che trova un prodotto o un materiale; chi vende `getProduct(id)`, che per un materiale si ferma. Lo stesso per gli elenchi: `PRODUCTS` e `SUPPLIES` sono due. *Perché:* così le buste non finiscono in una lista della spesa, in un prezzo o in una classifica per una dimenticanza.
- **Gli elenchi sono in ordine di `id`.** Una pagina che ne mostra uno lo passa ad `asWritten`, che lo rimette nell'ordine del CSV grazie a `line`: così «Ordina» mostra i reparti, e in ogni reparto i prodotti (SC-77). *Perché:* nei CSV le cose simili stanno vicine, e l'ordine è lo stesso nelle due lingue.

**Gli elenchi fissi.** I nomi sono nello stesso ordine dei file.

| Colonna | Nel codice |
|---|---|
| `categoria`, in `arredi.csv` | `shelving`, `refrigeration`, `produce`, `bakeryDeli`, `clothing`, `electronics`, `specialDisplays`, `checkouts`, `stockroom`, `staff`, `security`, `customerServices`, `decor`, `lighting`, `outdoor` |
| `colore`, riga per riga in AS-24 | `white`, `cream`, `beige`, `yellow`, `gold`, `orange`, `red`, `darkRed`, `pink`, `purple`, `blue`, `sky`, `paleBlue`, `green`, `lightGreen`, `darkGreen`, `brown`, `gray`, `silver`, `black` |
| `ramo`, in `nodi.csv` | `construction`, `storeFurniture`, `refrigeration`, `food`, `clothing`, `technology`, `homeLeisure`, `logistics`, `staff`, `infrastructure`, `security`, `appeal`, `automation` |
| `stagione`, da inverno a `tutte` | `winter`, `spring`, `summer`, `autumn`, `all` |

**Le parole della colonna `dati`** (CA-06). Una che non è in questa tabella ferma `npm run catalog`.

| Nel CSV | Nel codice | | Nel CSV | Nel codice |
|---|---|---|---|---|
| `anello` | `ring`, fra i campi di tutti: 1 se manca | | `raggio` | `lightRadius` |
| `su`, `tocca` | `standsOn`, `mustTouch`: elenchi di `id`, anche di struttura | | `stagione` | `season` |
| `luce` | `clearance`, in millimetri | | `auto`, `moto`, `bici` | `cars`, `motorcycles`, `bikes` |
| `ante-girevoli` | `swingDoors`: i numeri dei ripiani | | `scena` | `decorOnly` |
| `posti` | `spots` | | `simili`, `impulso` | `similar`, `impulse` |
| `terminali` | `terminals` | | `misure` | `measures`: tre numeri, in millimetri |
| `colli` | `crates` | | `fase` (di un anello) | `phase` |
| `offre` | `lends`: `'basket'` o `'cart'` (CL-70) | | `serve` (di un anello) | `needs`: gruppi di nodi, di ogni gruppo ne basta uno |
| `prezzo-piano` | `pricePerFloor`, in centesimi | | | |

---

## 9. Le buste fra la pagina e le regole

```ts
// src/shared/envelopes.ts
export type ToRules =
  | { kind: 'open'; saved: Uint8Array<ArrayBuffer> | null; start: NewGame | null; ready?: string }   // saved: il testo del file, mai compresso; ready: solo nelle pagine di sviluppo
  | { kind: 'command'; n: number; command: Command }
  | { kind: 'watch'; key: string; page: PageRequest } | { kind: 'unwatch'; key: string }
  | { kind: 'visible'; on: boolean }                                                    // PA-46: no se si cambia scheda o applicazione
  | { kind: 'resync' }                                                                  // la vista vuole lo stato completo
  | { kind: 'save'; n: number; page: PageState | null }                                 // null: il negozio non si è ancora visto. Riaprendola si vede tutto il negozio
  | { kind: 'saveTo'; to: CopyPort; page: PageState | null }                            // la copia va dritta ai salvataggi: la pagina si sta chiudendo (SC-153)
  | { kind: 'spare'; segments: ArrayBuffer }                                            // un blocco vuoto da riempire di nuovo

export type FromRules =
  | { kind: 'opened'; snapshot: Snapshot; page: PageState | null }
  | { kind: 'cannotOpen'; why: 'newer' | 'convert' | 'broken' }                          // PA-119: lo slot resta com'è
  | { kind: 'frame'; frame: Frame } | { kind: 'snapshot'; snapshot: Snapshot }
  | { kind: 'reply'; n: number; reply: Reply }
  | { kind: 'page'; key: string; page: PageBase | null }                                // null: la cosa non c'è più
  | { kind: 'skipping'; now: Time; until: Time }                                        // SC-137
  | { kind: 'saved'; n: number } & GameCopy                                             // da mandare al processo dei salvataggi
  | { kind: 'stopped'; code: string; step: number; message: string                      // le regole si sono rotte
      moves: readonly { at: Time; command: Command }[] }                                // le mosse dall'ultima copia: con quella rifanno l'errore (TECNICA.md, 8)
  | { kind: 'checkFailed'; code: string; day: number }                                  // a mezzanotte un conto non torna: la regola, come 'ME-02', e il giorno che si è chiuso (regole.md, 12)

/** Una copia della partita: il testo del file, mai compresso, e ciò che si legge sul suo slot. */
export interface GameCopy { readonly bytes: Uint8Array<ArrayBuffer>; readonly summary: SlotSummary }
/** Il capo di un canale che finisce nel processo dei salvataggi: nel browser è una `MessagePort`. */
export interface CopyPort { postMessage(copy: GameCopy, give: readonly object[]): void }

export interface NewGame { readonly shop: string; readonly symbol: number; readonly main: Tint; readonly second: Tint
  readonly avatar: 0 | 1; readonly difficulty: 'easy' | 'normal' | 'hard'; readonly seed: number; readonly game: string }
/** Ciò che si salva con la partita ma non è della partita (AS-59). */
export interface PageState { readonly camera: { x: number; z: number; floor: number; distance: number; turn: number } }   // turn: in radianti; con 0 la telecamera sta a sud del punto guardato, con π/2 a est
```

- **Ogni comando ha un numero `n`** e una risposta con lo stesso numero. Si applicano nell'ordine in cui arrivano.
- **`saved` e `bytes` sono il testo della partita, mai compresso.** A comprimerlo e ad aprirlo pensa solo il processo dei salvataggi ([salvataggi.md](salvataggi.md), 2).
- **Una partita si può salvare senza la vista** (`page: null`). Riaprendola si guarda dall'inquadratura iniziale, «Tutto il negozio», come una nuova. *Perché:* la prima copia si fa appena si entra (PA-30), e il negozio può non aver ancora disegnato il primo fotogramma.
- **La pagina sa subito se c'è qualcosa da salvare**, senza chiederlo: `changes()`, in `src/runtime/client.ts`, conta i comandi accettati e i messaggi in cui il tempo va avanti. Se è lo stesso numero di quando ha chiesto l'ultima copia, non è cambiato niente. *Perché:* quando si chiude la pagina il browser vuole una risposta in quell'istante (SC-153). Se una copia nasce davvero lo decide poi il processo dei salvataggi, che confronta il testo ([salvataggi.md](salvataggi.md), 2).
- **`saveTo` fa la stessa copia di `save`, ma la dà a una porta** che finisce nel processo dei salvataggi: la pagina non la vede passare e non riceve risposta. Serve solo quando la pagina si chiude ([salvataggi.md](salvataggi.md), 5). *Perché:* mentre il browser chiede se uscire la pagina è ferma, i due processi no.
- Il seme e il codice della partita li sceglie la pagina, con `crypto`: le regole non sanno inventare numeri a caso.
- **Il `code` di `stopped` è una parola nostra**, mai il nome di una classe di errore. Dice che cosa si stava facendo: `time` se passava il tempo, altrimenti il `kind` della busta a cui si rispondeva. `process` vuol dire che si è rotto il processo stesso. In sviluppo, se è un controllo che non torna, è il codice della sua regola, come `SO-29`. *Perché:* arriva fino alle segnalazioni del sito, senza il testo dell'errore.
- **`checkFailed` non ferma niente**, a differenza di `stopped`: il conto della merce o quello dei soldi non torna, e la partita va avanti ([regole.md](regole.md), 12). La pagina ci aggiunge la versione del gioco e lo manda al sito.
- **`Uint8Array<ArrayBuffer>`, non `Uint8Array` e basta:** altrimenti TypeScript 5.9 non lascia farne un `Blob`. ✅ Vale anche per l'immagine della sezione 11.

---

## 10. I file comuni e i salvataggi

Questi elenchi li leggono in tanti, anche i programmi di Blender, che sono in Python: per questo sono JSON. Le voci le scrive l'officina Modelli; i campi si cambiano solo con il direttore. Le regole non li usano.

| File | Che cosa c'è | Come si usa |
|---|---|---|
| `src/shared/motions.json` | I movimenti delle persone | [modelli.md](modelli.md), 8.6 |
| `src/shared/wardrobe.json` | I vestiti e gli abbinamenti vietati | [modelli.md](modelli.md), 8.3 |
| `src/shared/symbols/` | Simboli, pittogrammi e macchie, come tracciati | [modelli.md](modelli.md), 2 |
| `src/shared/paint-names.json` | Le parti che si dipingono: dal nome italiano del catalogo a quello nel codice, con il colore di partenza (AS-18). Lo legge anche `npm run catalog` | [modelli.md](modelli.md), 4 |
| `src/shared/finishes.json` | Dalla fase 4, le tre finiture degli scaffali | [modelli.md](modelli.md), 4 |
| `public/models/index.json` | I modelli pronti; lo scrive `npm run models` | [modelli.md](modelli.md), 2 |

```ts
// src/shared/motions.ts: le parti di un gesto vanno da 0 a 1
export interface Motion {
  readonly seconds: number; readonly phase: Phase
  readonly times: 'loop' | 'many' | 'once'                                 // di continuo, più volte, una sola
  readonly touch?: number; readonly canStopAt?: number                     // quando la mano tocca; da dove si può interrompere
  readonly height?: number                                                 // a che altezza da terra si ferma il palmo, in metri
  readonly footDown?: readonly [number, number]; readonly stride?: number  // chi cammina: quando un piede è a terra; i metri di un ciclo
  readonly repeat?: readonly [number, number]                              // dietro un'anta: la parte che si ripete
  readonly door?: readonly [number, number, number, number]                // l'anta comincia ad aprirsi, è aperta, comincia a chiudersi, è chiusa
}
// src/shared/models.ts
export interface ModelIndex {
  readonly blender: string
  readonly packs: { readonly hash: string; readonly bytes: number }         // packs.json, i fogli stampati sulle confezioni: sta accanto ai .glb
  readonly files: Readonly<Record<string, ModelFile>>                      // 'furniture/017', 'shapes/shape-bottle', 'shapes/crate-small'
  readonly products: Readonly<Record<CatalogId, string>>                   // solo i prodotti con un file su misura
}
/** A mucchio, a tegole, a strati (negozio-3d.md, 4.2). */
export type FreshLay = 'heap' | 'tiles' | 'layers'
export interface ModelFile {
  readonly hash: string; readonly bytes: number; readonly triangles: readonly [near: number, far: number]
  readonly zones: readonly string[]; readonly points: readonly string[]
  readonly stacks?: true                                                   // solo le forme: un pezzo può stare sopra un altro
  readonly lay?: FreshLay                                                  // solo i freschi e la carne: come stanno sul ripiano
}
/** paint-names.json: la chiave è il nome italiano del catalogo. */
export type PaintNames = Readonly<Record<string, { readonly name: string; readonly start: string }>>
/** Una parte colorata. Stanno dentro il .glb, sulla radice del modello, in `zones`, nell'ordine dei loro numeri. */
export interface Zone {
  readonly name: string
  readonly start: string                                                   // 'main', 'second' (nella merce sono i colori del prodotto, altrove quelli del negozio) o uno fisso: '#e4b473'
  readonly paint?: true                                                    // si può dipingere
  readonly rough: number; readonly metal: number; readonly glow: number    // quanto è opaca, metallica, luminosa: da 0 a 1
}
// src/shared/dress.ts
export interface Wardrobe {
  readonly edition: number
  readonly items: readonly {
    id: string; part: string; shape: string; colors: readonly string[]; since: number
    for?: readonly string[]                                                // solo per loro, e loro in quella parte scelgono solo fra queste
    not?: readonly string[]                                                // a chi non va mai: un profilo, `child`, `woman`, `man`
  }[]
  readonly never: readonly { shapes: readonly [string, string]; since: number }[]
  readonly share: Readonly<Record<'hat' | 'glasses', PerMille>>            // quanti li hanno
  readonly outfits: Readonly<Record<string, readonly string[]>>            // i vestiti completi della fase 1: 'owner-0', 'customer-3'; e i campioni dei profili: 'senior-1'
  readonly uniforms?: Readonly<Record<CatalogId, readonly string[]>>       // dalla fase 3: i pezzi di ogni ruolo
}
export type Dress = (person: PersonLook, member?: number) => readonly Wardrobe['items'][number][]   // member: il posto nel gruppo
export type Tall = (person: PersonLook, member?: number) => PerMille       // l'altezza: da 920 a 1.080; un bambino 670
export type Head = (person: PersonLook, member?: number) => { readonly size: PerMille; readonly ahead: number }   // quanto è grande la testa, e di quanti millimetri sta più avanti (AS-84, AS-86)
```

```json
{ "take_mid":      { "seconds": 1.4, "times": "many", "touch": 0.45, "canStopAt": 0.8, "height": 0.95, "phase": 1 },
  "walk":          { "seconds": 0.6, "times": "loop", "footDown": [0.08, 0.30], "stride": 1.5, "phase": 1 },
  "door_left_mid": { "seconds": 2.2, "times": "many", "touch": 0.45, "canStopAt": 0.74, "height": 0.95, "repeat": [0.24, 0.78], "door": [0.08, 0.26, 0.76, 0.93], "phase": 1 } }
```

**`paint-names.json` nasce nelle basi**, con tutti i nomi che ci sono nei CSV; poi lo tengono i Modelli. Una voce: `"bordi": { "name": "edges", "start": "main" }`. Un modello può partire da un altro colore, come il grigio degli arredi del retro (AS-19): nel gioco vale quello scritto nel modello.

**`main` e `second` non sono sempre gli stessi due colori.** Nelle confezioni e nei colli sono quelli del prodotto: `main` sull'etichetta, `second` su fascia e tappo ([modelli.md](modelli.md), 7). In tutto il resto sono quelli del negozio.

**Nessun messaggio dice di che misura è un collo, né com'è fatto un pacco.** Li ricava la vista: il primo dall'ingombro di tutto il collo, con le soglie di [modelli.md](modelli.md), 7; il secondo da `state`, dalle misure dell'arredo e da come è posato ([negozio-3d.md](negozio-3d.md), 6.4).

**`dress` e `tall` tirano a sorte con le stesse funzioni delle regole**, `roll` e `pick` ([regole.md](regole.md), 4). Per questo quelle stanno in `src/shared/dice.ts`: `src/shared` non può usare `src/rules`. Anche la pagina usa `dress`, per il ritratto in una scheda: così è vestito come in negozio. Le scrivono le aperture: quella del giro 2 della fase 1 per i vestiti completi (`outfits`), quella della fase 2 per il tiro a sorte.

**Ciò che si legge su uno slot** (PA-87) viaggia accanto al file della partita, perché il sito non sa aprirlo:

```ts
// src/shared/slots.ts
export interface SlotSummary {
  readonly shop: string; readonly symbol: number; readonly main: Tint; readonly second: Tint
  readonly now: Time; readonly balance: Cents; readonly level: number
  readonly format: number          // il formato del file (salvataggi.md, 3)
  readonly build: string           // la versione del gioco che l'ha scritto
}
```

**Il caso da rifare** ([TECNICA.md](../TECNICA.md), 8) è un altro file: lo scrive la pagina con «Scarica il caso», e lo legge `npm run play -- --case <file>`.

```ts
// src/shared/game-case.ts
export interface GameCase {
  readonly saved: string | null    // il testo dell'ultima copia fatta o aperta…
  readonly start: NewGame | null   // …o l'inizio, se una copia non c'è ancora
  readonly moves: Extract<FromRules, { readonly kind: 'stopped' }>['moves']   // le mosse fatte da lì in poi (sezione 9)
  readonly now: Time               // l'ora dell'ultimo messaggio arrivato
  readonly message: string         // com'è finita
}
```

---

## 11. Fra la pagina e il negozio 3D

**Il mondo ha una porta sola.** Non conosce le regole, né i suoni, né le frasi: riceve e avvisa. Chi collega le parti è la pagina: porta al mondo i messaggi delle regole, alle regole i clic, a `src/audio` i suoni. La mappa piatta ([TECNICA.md](../TECNICA.md), 11) ha la stessa porta: così Sito e tablet prova «Costruisci» senza aspettare il 3D.

`src/world/index.ts` dà due funzioni: `createWorld(canvas, tell, { models })`, dove `tell` riceve gli avvisi, e `createStudio()`, per le miniature. `models` si può non dare: è l'elenco dei modelli da usare al posto di quello del gioco. *Perché:* le pagine di sviluppo guardano così i modelli di prova, senza toccare quelli veri.

```ts
// src/shared/world.ts
export interface World {
  // la partita
  open(all: Snapshot, camera: PageState['camera'] | null): Promise<void>   // SC-25. Con null la vista resta dov'è: dopo un salto, o dopo un `resync`
  frame(f: Frame): void
  time(): Time                                                             // l'istante che si vede adesso: scorre a ogni fotogramma, e in pausa sta fermo (SC-79)
  close(): void
  // come si guarda
  settings(s: { quality: 'high' | 'medium' | 'low'; language: 'it' | 'en'; calm: boolean }): void     // calm: meno movimento (AS-107)
  view(v: { floor: number; walls: 'low' | 'high'; from: 'inside' | 'outside'; grid: boolean }): void  // SC-34, tasto G
  steer(s: { right: number; ahead: number; turn: number; closer: number }): void                      // i tasti tenuti premuti: da −1 a 1
  covered(by: { top: number; right: number; bottom: number; left: number }): void   // quanto coprono barre e scheda, in punti: ogni volta che cambia
  flyTo(where: Thing | 'all' | 'owner'): void                              // SC-127, il mirino di SC-36, tasti 0 e P
  // che cosa c'è in mano, che cosa è scelto
  hold(what: Held | null): void
  turn(): void                                                             // tasto R
  select(thing: Thing | null): void                                        // il contorno spesso (AS-101)
  preview(what: Preview | null): void
  answer(reply: Reply): void                                               // che cosa hanno risposto le regole a una posa, ad «Applica», a «Demolisci»
  picture(): Promise<Uint8Array<ArrayBuffer> | null>                       // l'immagine dello slot (PA-87); null se non riesce
}

/** Le miniature. Va anche senza una partita aperta: serve a «Nuova partita» (SC-22) e ai riquadri del tablet (SC-74, SC-77). */
export interface Studio {
  // un indirizzo per <img>. large: l'immagine grande della pagina di un arredo. ahead: si prepara prima che serva, e passa dopo ciò che qualcuno guarda.
  // signal: l'`AbortSignal` di chi l'ha chiesta. Se la ritira e non è ancora cominciata lascia il posto, e non arriva nessuna risposta
  draw(what: Portrait, how: { language: 'it' | 'en'; main: Tint; second: Tint; large?: true; ahead?: true; signal?: TakenBack }): Promise<string>
  close(): void
}
export type Portrait = { model: CatalogId } | { crate: CatalogId } | { front: string; symbol: number; avatar: 0 | 1 } | { person: PersonLook; member: number }   // un arredo, un prodotto, un pezzo di muro; il collo chiuso di un prodotto, con la sua etichetta; l'insegna di SC-22 con il suo nome; o una persona dalla vita in su. member: il suo posto nel gruppo, 0 è chi fa la spesa

export type Held =
  | { model: CatalogId; moving?: Id; replacing?: Id }                      // da comprare; con `moving`, da spostare; con `replacing`, al posto di quell'arredo, che intanto si nasconde (SC-49)
  | { piece: CatalogId; moving?: Edge; becomes?: IndoorUse | null }        // un pezzo di muro (CO-128, CO-33); becomes: solo spostandolo, come per `demolish`
  | { brush: 'floor' | 'walls'; whole: boolean }                           // «Dipingi»; whole: tutta la stanza (CO-115)
  | { dropper: true }                                                      // il contagocce (CO-116)
  | { portion: Portion; room: number | IndoorUse | null }                  // «Ingrandisci» (SC-195): la stanza che cresce; null: quella che la porzione tocca; 'sales' e 'back': una stanza nuova
  | { demolish: 'piece' | Portion; becomes: IndoorUse | null }             // «Demolisci» da Costruisci (SC-216); becomes: che cosa diventano una sala e un retro che si uniscono (CO-27); null finché non si è scelto
  | { dock: true }                                                         // lo scarico, tutto intero, da spostare (CO-37): `at` è il suo posto, e il fronte guarda via dal muro del retro
  | { project: readonly YardPiece[] }                                      // un progetto del piazzale, o un disegno del giocatore: si gira come un arredo (SC-48)
/** Un pezzo di un progetto. `at` si conta dall'angolo a nord ovest del disegno, che è la casella (1, 1), prima di girarlo. */
export interface YardPiece { readonly model: CatalogId; readonly at: Place }
export type Preview =
  | { spots: readonly PaintSpot[]; tint: Tint | null }                     // prima di «Applica» (CO-119)
  | { remove: Edge }                                                       // prima di «Demolisci»: il pezzo diventa rosso (SC-45)
  | { rooms: true }                                                        // «Stanze»: ogni stanza con la sua tinta, il nome e quante caselle sono (SC-46)
  | { lots: readonly { lot: number; open: boolean }[] }                    // «Terreni»: quelli da mostrare, visti dall'alto; open: si può già comprare, se no ha il lucchetto (SC-47)
  | { sign: CatalogId }                                                    // un'altra grandezza dell'insegna, sulla facciata (SC-199)

/** Una cosa del negozio, sempre con il suo id. I «posti» della sezione 4 restano fra le regole e il mondo. */
export type Thing =
  | { furniture: Id; shelf?: number } | { person: Id } | { owner: true }
  | { wall: Edge; side: 0 | 1 } | { cell: Cell } | { dock: true } | { truck: true } | { sign: true }
  | { ground: Id }                                                         // una spesa a terra (CL-101)
  | { car: Id }                                                            // un'auto, una moto o una bici: la scheda apre anche la visita di chi ci è arrivato (SC-59)
  | { room: number }                                                       // il suo numero in `rooms`, da 1: si sceglie solo mentre si vedono le stanze
  | { lot: number }                                                        // il suo numero in LOTS: si sceglie solo mentre si vedono i terreni
  | { truckWay: true }                                                     // il passaggio iniziale del camion: si indica solo con «Demolisci» in mano (CO-87)

export type WorldEvent =
  // si carica, si rompe
  | { is: 'loading'; doing: 'download' | 'prepare'; done: PerMille }       // la barra di SC-25
  | { is: 'missing'; model: CatalogId }                                    // un modello che non c'è: al suo posto sta una scatola grigia
  | { is: 'lost' } | { is: 'back' }                                        // la scheda grafica si è fermata, è tornata (TECNICA.md, 8)
  | { is: 'slow'; fps: number }                                            // SC-154
  | { is: 'broken'; message: string }                                      // SC-26
  // per le altre parti
  | { is: 'camera'; camera: PageState['camera'] }                          // ogni volta che la vista si ferma: va nel salvataggio
  | { is: 'sound'; name: SoundName; at: Spot | null; from: number }        // AS-111: dove nasce, se in un punto; da che secondo del suono si comincia
  | { is: 'ears'; ears: Ears }                                             // da dove si guarda, e quanta gente c'è lì (AS-111, AS-112): cinque volte al secondo
  | { is: 'spare'; segments: ArrayBuffer } | { is: 'resync' }              // da girare alle regole (sezione 9)
  // il mouse: x e y sono punti dello schermo, dove la pagina scrive la riga, il prezzo o il motivo (SC-35, SC-39, SC-41)
  | ({ readonly x: number; readonly y: number } & (
      | { is: 'over'; thing: Thing | null; about: FurnitureLook | { piece: CatalogId } | { crates: number } | { aboard: number } | { left: Holding } | null }   // crates: allo scarico; aboard: ancora sul camion; left: a terra
      | { is: 'pick'; thing: Thing }                                       // un clic
      | { is: 'walkTo'; cell: Cell }                                       // un clic destro breve (SC-38): la casella indicata, anche se è occupata
      | { is: 'held'; what: Held; at: Place | Edge | null; why: Reason | null   // la sagoma ha cambiato casella o verso
          replaces?: { pieces: CatalogId[]; back: Cents }                  // ciò che sparisce, prima quello che vale di più, e quanto torna: sotto un pezzo di muro, sotto una porzione nuova, o ciò che si demolisce
          after?: Cents                                                    // solo un pezzo di muro e una porzione: il saldo dopo, con ciò che torna, se i soldi bastano
          cost?: Cents                                                     // solo una porzione e un progetto: si pagano solo le caselle, o i pezzi, che non ci sono ancora (CO-23, CO-92)
          room?: number                                                    // solo una porzione: la stanza che crescerebbe qui
          joins?: true                                                     // demolendo o spostando un pezzo: una sala e un retro diventano una stanza sola, e prima si sceglie quale (CO-27)
          thing?: Thing                                                    // solo con `demolish: 'piece'`, se sotto non c'è un muro: il passaggio del camion, o un pezzo del piazzale
          lacks?: Reason                                                   // si può mettere lo stesso, ma a un posto auto o a un progetto manca la strada (CO-129, SC-213)
          cared?: { before: PerMille; after: PerMille } }                  // solo una decorazione o una luce: quanta sala è curata adesso, e quanta con lei qui (CL-162)
      | { is: 'place'; what: Held; at: Place | Edge; again: boolean }      // un clic su una sagoma verde; again: con Maiusc (CO-42)
      | { is: 'brush'; spots: readonly PaintSpot[] } | { is: 'tint'; tint: Tint }
    ))
```

**Chi fa che cosa**
- **Che cosa c'è in mano lo decide la pagina**, con `hold`. Il mondo non svuota mai la mano da solo. Con Maiusc, o con ciò che si mette un pezzo dopo l'altro, come i muri, la pagina la lascia piena (CO-22, CO-42).
- **Dopo un `place` il mondo aspetta `answer`:** fino ad allora un altro clic non conta. Così un doppio clic compra una volta sola (CO-42).
- **Dopo un sì il mondo tiene ciò che mostrava** finché non arriva il cambiamento vero, anche se la mano è già vuota. *Perché:* passa circa un decimo di secondo, e si rivedrebbe per un attimo com'era prima.
- **I tasti li ascolta la pagina** (`src/ui/keys.ts`), il mouse sul negozio il mondo. *Perché:* solo la pagina sa se si sta scrivendo in una casella (SC-166).
- **`flyTo` porta la cosa cercata in mezzo alla parte libera** dello schermo, che il mondo conosce da `covered`. *Perché:* al centro dello schermo finirebbe sotto la scheda. Da solo `covered` non sposta la vista: la fa scivolare solo se la scheda copre ciò che è scelto (AS-59).
- **I muri si alzano da soli** con in mano un pezzo di muro o il pennello delle pareti, e con `preview({ remove })` (AS-54, AS-142): `view` non serve.
- **Con il pennello `held` arriva solo per un no:** un clic su un pavimento che non si dipinge dà `at: null` e il motivo, `paint.outdoors`, una volta per clic. La pagina lo mostra lì accanto, come ogni altro rifiuto, e lo toglie da sola. *Perché non passandoci sopra:* girando la vista con il pennello in mano la frase comparirebbe di continuo. 💡
- **`over` e `held` arrivano al massimo una volta per fotogramma.** `over` arriva di nuovo anche con il mouse fermo, se cambia ciò che se ne dice, per esempio quanti pezzi restano. La pagina scrive posto e parole direttamente nel riquadro, senza passare da React.
- **Un clic su un'icona è un clic sulla cosa da sistemare** (AS-103): `pick` con l'arredo e, se manca la merce, con il ripiano. Un clic sul pavimento, nella fase 1, chiude solo la scheda.
- **Gli indirizzi di `draw` sono dello studio:** la pagina li mostra e basta. La stessa domanda dà lo stesso indirizzo. Quando cambia l'insegna, un colore o la lingua, lo studio libera quello vecchio appena il nuovo è pronto; `close` li libera tutti. *Perché:* un'immagine non liberata resta in memoria, e in «Nuova partita» ne nasce una a ogni lettera del nome.
- **La pagina richiede l'indirizzo allo studio ogni volta che mostra un riquadro**, e non se lo tiene da parte. *Perché:* uno già liberato e rimesso più tardi dà un'immagine rotta. ✅
- **Una miniatura è quadrata, su fondo trasparente**, e la pagina le dà lo sfondo. `large` la chiede una volta e mezza più grande, e solo quando si apre la pagina di quell'arredo. L'insegna è larga 3 e alta 2, senza trasparenza: si mostra intera, senza tagliarla.
- **L'indirizzo arriva quando l'immagine si può già mostrare**: metterlo al posto del vecchio non dà lampi. ✅ Fino ad allora la pagina tiene l'immagine che ha.
- **`front` può essere vuoto:** c'è l'insegna con il solo simbolo. Chi scrive in fretta non deve aspettare niente: la pagina chiede a ogni lettera, e lo studio salta i nomi di mezzo. Chi li aspettava riceve l'ultima. ✅
- **Se `draw` fallisce** la pagina lascia il riquadro com'è; richiedendo la stessa cosa lo studio ci riprova.

**Le cose della fase 2**
- **Di una porzione `at` è la casella più a nord e più a ovest**, con il verso a 0, che non conta. Anche demolendo una porzione; demolendo un pezzo è il suo bordo.
- **Un terreno non si tiene in mano.** La pagina chiama `preview({ lots })` e la vista si alza; un clic dà `pick` con `{ lot }`, la pagina lo accende con `select`, e si compra dalla barra (SC-47). *Perché:* un terreno sta dove sta, e con un clic sul negozio partirebbero 10.000 €. Uno che ha il lucchetto si sceglie lo stesso: la barra dice perché non si compra.
- **Le stanze uguale:** `preview({ rooms: true })`, poi `pick` con `{ room }`. Nelle altre viste un clic sul pavimento resta un clic sul pavimento. I numeri delle stanze sono quelli di `StructureLook`: se due stanze si uniscono possono cambiare, e allora la pagina chiude la scheda.
- **Quali caselle cura una decorazione le disegna il mondo da solo** (CL-162), con in mano una di loro e anche quando è scelta. Passandoci sopra con il mouse si leggono solo nome e numero, come per ogni arredo.
- **Che cosa manda un clic.** Una porzione: `building.grow`, con `cost` e `replaces.back`. «Demolisci» con una porzione: `building.shrink`; con `'piece'`: `wall.remove`, o `truckWay.remove` se `thing` è il passaggio. Lo scarico: `dock.move`. Un arredo con `replacing`: `furniture.replace`. Con `joins` il clic conta solo dopo aver scelto `becomes`: fino ad allora `why` è `null`, e la pagina chiede.
- **Lo scarico in mano** si gira e si posa tutto intero. Una cassa o un frigo si spostano ancora con `moving`.
- **Il verde non basta più a dire che va tutto bene:** con `lacks` la sagoma resta verde e si può posare, ma sotto il prezzo si legge che cosa manca (SC-213).

**La porta dei suoni.** `src/audio/index.ts` dà una funzione sola, `createSounds()`. Ciò che torna ha anche `warmUp()`, che serve solo alla pagina: costruisce il motore, che resta fermo, e scarica i suoni.

```ts
// src/shared/sounds.ts, accanto a SoundName: l'elenco di AS-119, con i nomi in inglese
export const VOLUMES = ['all', 'tills', 'door', 'notices', 'work', 'outside', 'people', 'music'] as const   // nell'ordine di AS-110
export type VolumeName = (typeof VOLUMES)[number]
export type Volumes = Readonly<Record<VolumeName, number>>                         // ognuno da 0 a 100

export interface Spot { x: number; z: number }                                     // un punto del negozio, in metri
export interface Ears extends Spot { distance: number; turn: number; people: number }   // il punto che si guarda, da quanti metri, girati di quanto; e i clienti lì intorno

export interface Sounds {
  wake(): void                                                                     // al primo clic o tasto: prima il browser non fa sentire niente (AS-117)
  play(name: SoundName, at?: Spot | null, from?: number): void                     // at e from solo per ciò che succede nel negozio: sono quelli dell'avviso `sound`
  ears(ears: Ears): void                                                           // ciò che dice l'avviso `ears`
  volumes(v: Volumes): void                                                        // da 0 a 100 (AS-110)
  sample(which: VolumeName): void                                                  // quando si lascia la barra di un volume lo si sente, anche in pausa (SC-155)
  hush(what: 'none' | 'half' | 'shop' | 'all'): void                               // AS-116: niente; tablet o manuale aperti; pausa; pagina nascosta o salto
}
```

Quanto si sente ciò che nasce in un punto, quanto brusio c'è, quanti suoni insieme e quanto passa fra due avvisi (AS-111, 112, 114, 115) lo decide `src/audio` da solo.

**I volumi.** La schermata di SC-155 trova nella stessa porta anche i conti: `FIRST_VOLUMES` e `NO_VOLUMES`, per i due pulsanti; `turnVolume(volumi, quale, quanto)`, quando si sposta una barra; `volumesFrom(…)`, per aprire quelli tenuti da parte nel browser. Uno che manca, o che non si capisce, parte come la prima volta: così una fase può aggiungerne, e chi giocava prima non perde i suoi. Se però aveva spento tutto, i nuovi partono da zero anche loro. ✅ La pagina «Suoni» vuole solo `sounds`: si monta nel tablet e nel menu.

**Chi li collega.** `src/ui/sounds.ts` ne tiene uno solo per tutta la pagina, e `wakeOnTouch` lo accende al primo clic o tasto. Il motore nasce prima, appena la pagina di ingresso è disegnata (`warmUp`). *Perché:* costruirlo ferma la pagina per due decimi di secondo o più, e al primo clic si vedrebbe. ✅ Nel negozio la pagina chiede `warning` e `urgent` per ogni avviso che arriva sotto la campana, `levelUp`. Dopo un salto chiede lei `shopOpen`, se il negozio è aperto: il negozio 3D riparte in silenzio.

**Comprare uno scaffale, dall'inizio alla fine**

| Il giocatore | Fra pagina e mondo | Fra pagina e regole |
|---|---|---|
| Preme «Compra» | `hold({ model: 'wall-shelf-small' })` | `watch` della pagina `build`, con `of: 'wall-shelf-small'`: i numeri della barra |
| Muove il mouse | `held` a ogni casella: il motivo, oppure `null`, e allora si legge il prezzo | – |
| Clicca | `place` | `furniture.buy`, con il prezzo che si leggeva |
| – | `answer`, con la risposta | `reply` |
| Se è sì | `hold(null)`; un decimo di secondo dopo la sagoma pagata arriva con `frame` | `unwatch`; `frame` |
| Se è no | La sagoma resta in mano, rossa, con il motivo | – |

Con un pezzo di muro è uguale, con `wall.put`: `cost` è il prezzo del pezzo, `value` è `replaces.back`, 0 se non copre niente di pagato. «Messi 3 pezzi, spesi 450 €» (SC-44) li conta la pagina: i sì ricevuti, e i loro `cost`. Con «Dipingi» ogni `brush` si aggiunge all'elenco della pagina, che chiama `preview`; «Applica» manda un `paint` solo.

**Che cosa si aggiunge dopo.** Ciò che serve alla fase 2 è già qui sopra, per tutti e quattro i giri.

| Fase | Dove | Che cosa |
|---|---|---|
| 3 | `Portrait` | Una persona con la divisa (SQ-115) |
| 3 | `Held`, `select` | Per una telecamera o uno specchio `reach`, quanto lontano vede ([regole.md](regole.md), 7): dipende dai nodi aperti, che il mondo non conosce. Le caselle a terra le disegna lui (AS-101) |
| 3 | `held` | Quanti arredi con merce vedrebbe da lì (SC-40) |
| 3 | `follow(person: Id): void`, una funzione nuova | La vista vola da un ladro e gli va dietro (SC-230). Si ferma da sola appena il giocatore la muove, quando le mani di lui si svuotano, cioè è stato preso, o quando sparisce. *Perché non glielo dice la pagina:* se intanto si chiude la scheda, la pagina non sa più com'è andata; il mondo sì |
| 4 | `view`, `pick` | I percorsi (SC-145); il tasto Maiusc (SC-52) |
| 4 | `held`, `place` | Con un rivestimento in mano, il lato del muro (CO-115) |

---

## 12. I formati reggono anche le fasi dopo

I casi difficili, seguiti dalle regole fino a ciò che si vede. L'ultima colonna è tutto ciò che la fase deve aggiungere: codici nuovi in fondo agli elenchi, mai un campo che cambia significato.

| Che cosa succede | Come passa | Si aggiunge |
|---|---|---|
| Cambio alla cassa (SQ-56) | Chi smonta: `scan` fino all'ultimo scontrino, poi `walk`. Chi arriva: `walk`, `scan`. La cassa non ha mai l'icona | Comandi dei turni |
| Si sposta un frigo pieno (CO-65, 66) | Comando `furniture.move`. Un `furniture` con il posto nuovo e gli stessi ripiani. Chi lo stava usando riceve un tratto «subito» verso il posto nuovo | Niente |
| L'insegna più grande (SC-199, fase 2) | Un cambiamento dice quale c'è adesso: `sign` | Un comando |
| Un'auto arriva e parcheggia (fase 2) | Un posto da 60.000 in su, tratti `drive` da una casella all'altra. Quali posti sono collegati, e quali caselle si uniscono da sole, lo dice `yardOf(plan)`, in `rules/placement`: regole e vista la chiamano sulla loro pianta | Niente: in `enter` e in `Snapshot` c'è già `VehicleLook`, cioè quale modello e che colore, tirati a sorte per gruppo, sempre gli stessi. Per il piazzale nessun messaggio |
| Una spesa a terra (CL-101…104, fase 2) | Le mani del cliente si svuotano con `hands`; nello stesso istante un cambiamento dice che cosa è rimasto, e in quale casella. È una cosa su cui si clicca, con la sua scheda. Chi la raccoglie: `walk`, poi `crate` senza arredo, per due minuti. Alla fine la merce torna a posto tutta insieme, con altri `shelf`, o con `dock` se non ci sta, e un altro cambiamento toglie la cosa. Se qualcosa non trova posto la cosa resta, diventa una `bag` e si svuota da sola, con altri `shelf`: intanto «Recupera prodotti» è spento, con il suo motivo | Il cambiamento `ground`, l'elenco in `Snapshot` e la voce in `Thing` ci sono già. Mancano una voce in `OwnerWork` con quell'`id`, una scheda e un motivo |
| Un furto (SQ-140, 182, 183, fase 3) | Un ladro arriva come `customer` e fa gli stessi tratti di un cliente. **Nessun messaggio dice che è un ladro.** *Perché:* accorgersene è il gioco, e ciò che la pagina non riceve non può mostrarlo per sbaglio. Uscito, continua a camminare sul marciapiede. Se un varco suona, il suo `furniture` ha `alarm` finché il ladro non è preso o sparito: luce e suono li fa la vista (AS-101, AS-119). Se in più nessuna guardia lo riconosce, compaiono insieme l'icona sul varco e un avviso urgente che porta da lui, e insieme spariscono (AS-103, SC-132). L'avviso è uno per ladro: `about` è lui, non il varco. Chi lo insegue: `run`, poi un minuto di `stop`. Le sue mani si svuotano con `hands`, e la merce torna a posto come quella di una spesa a terra: ciò che non ci sta compare in una `bag` accanto all'ingresso. Quando non c'è più la sua scheda resta e dice com'è finita, con la cifra (SC-37, 230); se è uscito a mani vuote è quella di un cliente che non ha comprato, con la causa e la sua fotografia (SC-229). Viene dalla sua riga in `history` ([salvataggi.md](salvataggi.md), 1) | L'azione `stop`; `alarm` in `FurnitureLook`; un'icona; un codice di avviso; `person` in `goTo`; nella scheda del cliente com'è finita, e la cifra |
| «Fermalo» (SQ-141, SC-69, SC-230, fase 3) | Un lavoro del proprietario. Dove lo raggiunge lo dice `intercept` ([regole.md](regole.md), 9). La scheda ha il pulsante solo da quando il ladro ha varcato la porta con merce non pagata; se non si fa più in tempo è spento, con il suo motivo. Appena le regole rispondono sì la pagina chiama `follow`, e la vista va dal ladro | In `OwnerWork` `{ kind: 'catch'; person: Id }`; il motivo `catch.tooFar`; `follow` nel mondo (sezione 11) |
| Copiare i turni (SQ-179…181, SC-108, fase 3) | La pagina chiede che cosa succederebbe, e riceve quanti turni vengono sostituiti e quali saltano, con il motivo. «Copia» manda lo stesso dato come comando. Risponde sempre la stessa funzione | In `PageRequest` la copia che si sta scegliendo; un comando |
| Un ingombrante (CL-71, AS-147, fase 4) | Un `take` e uno `shelf`, come per ogni prodotto. Da lì `hands` dice che cosa c'è sul carrello, in `bulky`; dopo la cassa la stessa cosa, con `paid` | Niente |
| Il bagno (CL-158, fase 4) | `walk` fino alla casella davanti alla porta, poi `idle` con l'arredo per cinque minuti: entrare e uscire li fa la vista, dentro quel tempo. Il carrello resta dove dice il tratto. Chi lo trova occupato riparte con un altro `walk` | Niente |
| Scale e ascensori (CL-76, fase 4) | Un tratto con l'arredo della scala e il piano di partenza; quello dopo è già sul piano nuovo. Scala fissa e colonna, che nel catalogo sono pezzi della struttura, nei messaggi sono arredi come gli altri: hanno un `id`, un numero e una scheda | Niente |
| Il montacarichi (SV-104, fase 4) | Porta colli, non persone: un cambiamento dice da che piano, a che piano, da quando e fino a quando. I colli sono i suoi ripiani | `{ is: 'lift'; furniture: Slot; from: number; to: number; until: Time }` |
| «Proposta ordine» (SV-79, SC-225, fase 5) | La prepara la funzione che dice che cosa va riordinato ([regole.md](regole.md), 6), quando si apre Ordina. Ciò che il giocatore toglie, e «Non adesso», li ricorda la pagina. «Conferma» manda un `goods.order` come sempre. I prodotti senza posto stanno in fondo, ognuno con il motivo e con il modulo che si può liberare (SC-119, SV-133): «Libera un modulo» è uno `shelf.assign` con `null` | Nella pagina `order` due elenchi: uno di `OrderLine`; uno con prodotto, `Reason` e modulo |
| Le proposte di chi decide (SV-34…36, SC-113, SC-119, fase 5) | Ogni gradino in «Propone» ne tiene pronta una sola, che sta nello stato. La mostrano la sua pagina (`order`, `prices`, turni, candidati) e «Deleghe». «Conferma» e «Non adesso» sono comandi. Il secondo le mette un segno: da lì non conta più nel numero su «Regole», finché non cambia. *Perché qui non basta la pagina:* il numero deve restare spento anche dopo aver ricaricato | Due comandi; la proposta nelle pagine che la mostrano |
