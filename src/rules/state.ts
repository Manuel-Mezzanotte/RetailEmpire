// Lo stato di una partita (docs/tecnica/regole.md, 3): un oggetto solo, fatto di numeri interi, testi, vero o falso, `null`, elenchi e
// oggetti. Tutto ciò che c'è qui si salva, e tutto ciò che serve a continuare la partita è qui. Gli elenchi sono in ordine di id.
// Ciò che si ricava, e ciò che serve solo alla vista, sta in beside.ts.
import type { CatalogId, Cents, Edge, Facing, Id, Named, Place, Time, Tint } from '../shared/basics'
import type { Opening, OwnerWork } from '../shared/commands'
import type { NewGame } from '../shared/envelopes'
import type { MoneyKind } from '../shared/money'
import type { CauseMoment, PriceMoment, ShelfMoment } from '../shared/pages/account'
import type { Carrier, Thought, Travel } from '../shared/visitors'

/** Chi può avere una sveglia. `wake` è l'istante, `order` il suo numero: se se ne mette una nuova, quella di prima non vale più. */
export interface Awake { wake: Time | null; order: number }

/** Pezzi di un prodotto che stanno insieme. */
export interface Stack { readonly product: CatalogId; units: number }
/** Dove la merce sta ferma: un posto dello scarico, da 0; un modulo del magazzino o un ripiano in sala, da 1. */
export type Stay = Readonly<{ at: 'atDock'; crate: number } | { at: 'inStockroom' | 'onShelf'; furniture: Id; shelf: number }>
/** Pezzi da prendere, o da posare, in uno di quei posti. */
export interface Part { readonly place: Stay; readonly units: number }

export interface State {
  readonly game: string                  // il codice della partita, scelto dalla pagina
  readonly seed: number
  now: Time
  nextId: Id
  nextOrder: number
  readonly midnight: Awake               // la mezzanotte che viene (regole.md, 2)
  readonly shop: ShopState
  readonly plan: PlanState
  readonly furniture: FurnitureState[]
  readonly deliveries: DeliveryState[]
  readonly dock: (Stack | null)[]        // i sei posti dello scarico, nell'ordine di `plan.crates`; un settimo solo finché serve (ME-113)
  readonly limits: LimitState[]          // il minimo e il massimo nel retro, solo dei prodotti in cui li ha scelti il giocatore (ME-68)
  readonly truck: TruckState
  readonly people: PersonState[]         // chi è nel lotto adesso
  readonly tasks: TaskState[]            // che cosa sta facendo chi lavora (regole.md, 10)
  readonly visits: VisitsState           // chi deve ancora arrivare (regole.md, 10)
  readonly lines: LineState[]            // le file delle casse, in ordine di cassa
  readonly money: MoneyState
  readonly growth: GrowthState
  readonly groups: GroupState[]          // il ricordo di ogni gruppo già venuto, in ordine di numero (CL-132)
  notices: NoticeState[]                 // quelli aperti, e quelli finiti negli ultimi sette giorni (SC-130)
  readonly history: HistoryState
}

/** La sua sveglia è il prossimo inizio, o la prossima fine, di una fascia: non ce l'ha prima del primo «Apri ora» (PA-60), né se non ce n'è più (PA-63). */
export interface ShopState extends Awake {
  name: string
  readonly symbol: number
  main: Tint
  second: Tint
  sign: CatalogId
  readonly difficulty: NewGame['difficulty']
  state: 'open' | 'closing' | 'closed'
  /** Da quando è aperto, o da quando ha smesso di esserlo: mentre si svuota non cambia (CL-17). */
  since: Time
  /** L'orario: sette giorni dal lunedì, ognuno con le sue fasce (PA-57). */
  week: Opening[][]
  /** Se c'è già stato il primo «Apri ora»: da lì l'orario vale (PA-60). */
  started: boolean
  /** È così perché lo ha deciso il giocatore. Dura fino all'inizio o alla fine di fascia che lo cambia, e un orario nuovo non lo tocca (PA-66). */
  byHand: boolean
  /** Una fascia è cominciata, ma non c'era una cassa pronta con le buste: apre appena c'è (PA-64, PA-127). */
  waiting: boolean
}

export type RoomUse = 'sales' | 'back' | 'dock'

export interface PlanState {
  lots: number[]                         // i terreni comprati (CO-14)
  rooms: RoomState[]                     // il numero di una stanza è il suo posto qui, da 1
  pieces: PieceState[]                   // muri, porte e vetrate, in ordine di bordo
  crates: number[]                       // le caselle dei sei posti dei colli
  truckWay: number[]                     // dove passa il camion (CO-87), a tratti come le stanze
  bought: BoughtCells[]                  // le caselle di edificio comprate (CO-23), dal prezzo più basso: serve per ciò che torna (CO-35)
  floorTints: SpotTint[]                 // solo le caselle dipinte
  wallTints: WallTint[]                  // solo i bordi dipinti
}
/** `cells`: le caselle a tratti di riga, cioè la prima e quante, poi la prima e quante. Una stanza grande pesa così poche decine di numeri. */
export interface RoomState { use: RoomUse; cells: number[] }
/** Le caselle a tratti, e quanto si è pagata ognuna. */
export interface BoughtCells { readonly paid: Cents; cells: number[] }
export interface PieceState { readonly edge: Edge; piece: CatalogId; paid: Cents }
export interface SpotTint { readonly cell: number; tint: Tint }
/** `tints`: prima il lato a nord o a ovest, poi l'altro; `null` è il colore di partenza. */
export interface WallTint { readonly edge: Edge; tints: [Tint | null, Tint | null] }

/** La sveglia di un arredo è l'arrivo del suo pacco: ce l'ha solo una sagoma (CO-55). */
export interface FurnitureState extends Awake {
  readonly id: Id
  readonly model: CatalogId
  readonly number: number                // «Cassa 1» (CO-123)
  place: Place
  paid: Cents
  state: 'ghost' | 'parcel' | 'ready'    // CO-55
  /** Di un pacco, quanto montaggio è già stato fatto, in minuti di chi lavora al 100% (CO-62). Negli altri casi è 0. */
  built: Time
  readonly shelves: ShelfState[]
}
/** Un ripiano o un modulo. `label` è il prodotto a cui è assegnato, `product` quello dei pezzi che ci sono (ME-49, ME-50). */
export interface ShelfState { label: CatalogId | null; product: CatalogId | null; units: number }

/**
 * Una consegna: di un ordine già pagato, ciò che arriva nello stesso minuto (ME-27). C'è finché non è scesa tutta dal camion. La sua
 * sveglia è l'arrivo: se ha già suonato, ciò che resta aspetta un posto (ME-35).
 */
export interface DeliveryState extends Awake {
  readonly id: Id
  readonly orderId: Id                   // l'ordine con cui è stata pagata; `order` è già il numero della sveglia
  readonly arrives: Time
  readonly goods: Stack[]                // nell'ordine in cui sono stati aggiunti al carrello (ME-36)
}

/** Come li ha scelti: se poi i moduli non bastano più, quelli che valgono scendono (ME-69, goods/reorder.ts). */
export interface LimitState { readonly product: CatalogId; readonly min: number; readonly max: number }

/** Il camion delle consegne: è uno solo, e la merce non lo aspetta (ME-34). Sta qui perché si vede e si clicca, anche riaprendo la partita. */
export interface TruckState extends Awake {
  doing: 'away' | 'coming' | 'here' | 'leaving'
  /** Da quando. */
  since: Time
  /** Ciò che ha portato questa volta, anche se è già sceso. */
  readonly brought: Stack[]
}

export interface PersonState extends Awake {
  readonly id: Id
  readonly kind: 'owner' | 'customer' | 'employee'
  readonly look: number
  readonly wardrobe: number
  /** La casella in cui sta. Mentre cammina è già quella d'arrivo: chi parte la occupa subito (regole.md, 9). */
  cell: number
  /** La casella che sta lasciando; `null` se è fermo. */
  from: number | null
  /** Da quando fa ciò che sta facendo. */
  since: Time
  facing: Facing
  /** La direzione con cui è arrivato fin qui; `null` se parte da fermo: allora come era girato non conta (PA-116). */
  heading: Facing | null
  /** La casella a cui sta andando; `null` se da nessuna parte. */
  goal: number | null
  /** Che cosa sta facendo da fermo, da `since` fino alla sua sveglia; `null` se cammina, o se non fa niente. */
  gesture: Gesture | null
  /** La merce che ha con sé: in mano a chi lavora, o la spesa di un cliente finché non ha pagato. */
  readonly goods: Carried[]
  /** Com'è la sua visita, se è un cliente; `null` per chi lavora. */
  readonly visit: VisitState | null
}
/**
 * Pezzi che una persona ha con sé. `home`: da dove li ha presi chi lavora, perché finché li ha in mano quel posto resta occupato (ME-07);
 * se vengono da due posti sono due voci. Un cliente non li rimette a posto: per lui è `null`.
 */
export interface Carried extends Stack { readonly home: Stay | null }

/**
 * La visita di un cliente (CL-143). `group` e `day` decidono tutta la sua sorte (CL-14). Chi è in fila, e a quale cassa, sta con le casse.
 */
export interface VisitState {
  /** Il numero del gruppo nel quartiere, da 0 (CL-02). Di un passante della fase 1 è il suo numero di quel giorno, e non è di nessun gruppo. */
  readonly group: number
  readonly day: number
  /** Il gruppo com'è oggi; `null` per un passante entrato prima della fase 2 (CL-12): era solo, a piedi, e non aveva né un profilo né un budget. */
  readonly party: PartyState | null
  /** Che cosa è venuto a cercare, com'è uscito a sorte (CL-39): se non prende niente la causa è quella dell'articolo più in alto (CL-97). */
  readonly list: ArticleState[]
  /** Ciò che ha preso, nell'ordine in cui l'ha preso, al prezzo che ha visto (CL-64). Resta scritto anche dopo che ha pagato, con i pezzi già usciti dal conto. */
  readonly taken: Line[]
  /** Il ripiano a cui sta andando, o davanti a cui sta; `null` se adesso non ne cerca nessuno. */
  aim: AimState | null
  /** L'articolo che mancava o costava troppo, e al cui posto cerca adesso un prodotto simile (CL-52); `null` se nessuno. */
  swap: CatalogId | null
  /** Che cosa ha preso al posto di un articolo, nell'ordine in cui l'ha preso. */
  readonly swaps: SwapState[]
  /** L'acquisto d'impulso (CL-56): un prodotto che non era in lista. C'è da quando decide di prenderlo; `null` se non ne ha fatti. */
  impulse: CatalogId | null
  /** Ciò che non ha portato via, con il ripiano e l'ora (CL-54, CL-63). Se invece paga il resto sono articoli persi, non una rinuncia. */
  readonly lacked: LackState[]
  /** Il suo giro, se in sala non c'è un ripiano per niente di ciò che cercava (CL-147); se no `null`. */
  browse: BrowseState | null
  /** Com'era il negozio quando si è accorto di ciò che finora, se poi non compra niente, è la causa (CL-97, CL-99); `null` se non gli è mancato niente. */
  moment: Moment | null
  /** Che cosa ha pensato (CL-130), nell'ordine in cui l'ha pensato. */
  readonly thoughts: ThoughtState[]
  /** Se ne sta andando: ha pagato, oppure esce senza niente. */
  leaving: boolean
}
/** Un gruppo in una visita: ciò che il suo numero da solo non dice. Zona, profilo e carattere si ricavano (customers/neighbourhood.ts). */
export interface PartyState {
  /** In quanti sono, con chi guida la spesa (CL-05): le regole muovono solo lui. */
  readonly people: number
  /** Con che mezzo sono arrivati (CL-03). Finché non ci sono le automobili vengono tutti a piedi. */
  readonly travel: Travel
  readonly budget: Cents
  /** Con che cosa portano la spesa (CL-65): a mano, finché non hanno preso altro. Resta scritto anche dopo che l'hanno riportato. */
  carrier: Carrier
  /** Che cosa gli resta da fare con cestini e carrelli: andare a prenderne uno (CL-65), o riportare il carrello (CL-70); `null` se niente. */
  errand: Exclude<Carrier, 'hand'> | 'return' | null
  /** Quando sono arrivati sulla strada, quando sono entrati, e quando hanno pagato; `null` se non è ancora successo. */
  readonly came: Time
  entered: Time | null
  paid: Time | null
  /** Quando si sono messi in fila la prima volta, e quando sono usciti dalla sala l'ultima: servono alle ore del negozio (SO-77). */
  joined: Time | null
  out: Time | null
}
/**
 * Un articolo della lista, e com'è andata: `null` se lo deve ancora cercare; `taken` l'ha preso; `missing` manca (CL-59); `price` costa troppo
 * (CL-51); `similar` ha preso un simile (CL-52); `without` ne fa a meno, perché non lo avrebbe preso nemmeno al prezzo consigliato (CL-149);
 * `noRoom` non ci sta, e non lo cerca (CL-68). `matters`: quanto gli importa (CL-48).
 */
export interface ArticleState {
  readonly product: CatalogId; readonly units: number; readonly matters: 'essential' | 'normal' | 'optional'
  went: 'taken' | 'similar' | 'missing' | 'price' | 'without' | 'noRoom' | null
}
export interface ThoughtState { readonly at: Time; readonly thought: Thought }
export interface SwapState { readonly product: CatalogId; readonly instead: CatalogId }
/** `sold`: che cosa si vendeva quando se n'è accorto, la fotografia di questa causa (CL-99). `seen`: i ripiani che ha già guardato. `gaveUp`: quando si è arreso, e se ne va senza niente. */
export interface BrowseState { readonly at: Time; readonly sold: readonly CatalogId[]; readonly seen: Pick<Browsing, 'furniture' | 'shelf'>[]; gaveUp: Time | null }
/** Quanti pezzi, e quanto costava uno (CL-55). `shelf`: davanti a quale ripiano se n'è accorto; `null` se non ne aveva uno. */
export interface LackState { readonly product: CatalogId; readonly units: number; readonly price: Cents; readonly at: Time; readonly shelf: ShelfMoment['shelf'] }
/** Per quale articolo. Lì davanti non prenota niente: ci sta chiunque arriva (CL-60). */
export interface AimState { readonly furniture: Id; readonly shelf: number; readonly product: CatalogId }

/** Chi deve ancora arrivare. Chi vorrebbe venire non è scritto qui, perché lo ridà il seme (CL-14): c'è solo ciò che dopo non si potrebbe più sapere. */
export interface VisitsState extends Awake {
  /** La sveglia è l'arrivo del prossimo cliente: `null` a negozio non aperto, e se per oggi non viene più nessuno. */
  photo: PhotoState | null
  /** Chi voleva venire nella mezz'ora prima dell'apertura, e quando arriva (CL-17). */
  late: LateState[]
  /** I gruppi che a mezzanotte erano ancora nel lotto: oggi non si sorteggiano (CL-13). */
  inside: number[]
  /** In quanti giorni, fra quelli finiti, il negozio ha aperto: i primi sette sono diversi (CL-40, CL-146). Se oggi ha aperto lo dice `photo`. */
  openDays: number
}
/** La fotografia del giorno (CL-39): i prodotti che i clienti chiedono, e quelli che avevano un ripiano in sala alla prima apertura. */
export interface PhotoState { readonly asked: readonly CatalogId[]; readonly shown: readonly CatalogId[] }
export interface LateState { readonly group: number; readonly day: number; readonly at: Time }

/** Un gesto: ciò che una persona fa da ferma. Chi lavora è davanti alla cosa su cui lavora (regole.md, 10), un cliente davanti a un ripiano. */
export type Gesture = Building | Handling | Scanning | Picking | Missing | Browsing | Paying | Lending
export interface Building { readonly kind: 'build'; readonly furniture: Id }
/** Prendere o posare della merce. Più posti a cui si arriva da dove si sta fanno un gesto solo (ME-63). */
export interface Handling { readonly kind: 'take' | 'put'; readonly product: CatalogId; readonly parts: readonly Part[] }
/** Uno scontrino, dal primo pezzo a quando il cliente ha pagato (CL-86). Cominciato si finisce sempre, anche se l'incarico è già un altro (PA-33). */
export interface Scanning { readonly kind: 'scan'; readonly checkout: Id; readonly customer: Id }
/** Il cliente paga, mentre chi serve finisce il suo scontrino. */
export interface Paying { readonly kind: 'pay'; readonly checkout: Id }
/** Un cliente prende dei pezzi da un ripiano in sala. `price`: quello esposto quando allunga la mano, che è quanto pagherà (CL-64). */
export interface Picking { readonly kind: 'pick'; readonly product: CatalogId; readonly units: number; readonly price: Cents; readonly place: OnShelf }
/**
 * Un cliente si accorge che un articolo manca, che costa troppo, o che ne fa a meno (CL-59, CL-149). `place`: `null` se un ripiano non ce l'ha.
 * `price`: quello che ha visto; `null` se manca.
 */
export interface Missing {
  readonly kind: 'miss'; readonly product: CatalogId; readonly went: 'missing' | 'price' | 'without'; readonly price: Cents | null; readonly place: OnShelf | null
}
/** Un cliente che non trova niente di ciò che cercava guarda un ripiano (CL-147). */
export interface Browsing { readonly kind: 'browse'; readonly furniture: Id; readonly shelf: number }
/** Un cliente prende un cestino o un carrello, o rimette il carrello nella sua fila (CL-61, CL-65, CL-70). */
export interface Lending { readonly kind: 'borrow' | 'giveBack'; readonly furniture: Id }
/** Un ripiano in sala. */
export type OnShelf = Readonly<{ at: 'onShelf'; furniture: Id; shelf: number }>

/**
 * Un incarico (regole.md, 10): il lavoro, com'era nel comando, e chi lo fa. Di una persona il primo è quello in corso (PA-32); gli altri
 * aspettano, in quest'ordine (PA-128), e non tengono da parte niente (PA-129), tranne il collo già preso per loro (ME-58).
 */
export interface TaskState {
  readonly id: Id
  readonly work: OwnerWork
  readonly who: Id
  /**
   * I suoi viaggi, uno per collo, dal primo preso: due al massimo, contando quelli di tutti gli incarichi della stessa persona (ME-58). Uno che
   * aspetta ne ha se il suo collo è già in mano, o se è il secondo che si sta andando a prendere. Vuoto per un lavoro in cui non si porta niente.
   */
  trips: readonly Trip[]
  /**
   * Di «Rifornisci»: i ripiani che restano da riempire, dal primo (ME-57). Sono quelli a cui mancava qualcosa quando è nato; uno arrivato in
   * cima si toglie, e in quest'ordine non ci si torna più (ME-54). Per gli altri lavori è vuoto. `null`: non è ancora cominciato, e si decide allora.
   */
  toFill: readonly Stay[] | null
}
/**
 * Il viaggio di un collo: da dove prenderlo e dove portarlo, nell'ordine in cui lo si fa. Ciò che è scritto qui è riservato (ME-06): i
 * pezzi di `take` e il posto di `put`. Ciò che è già fatto si toglie, quindi i pezzi di `put` sono quelli in mano più quelli di `take`. Quali dei
 * pezzi in mano sono i suoi si ricava (goods/hands.ts).
 */
export interface Trip { readonly product: CatalogId; readonly take: readonly Part[]; readonly put: readonly Part[] }
/** Di chi non porta niente. */
export const NO_TRIPS: readonly Trip[] = []

/** La fila di una cassa: c'è finché qualcuno ci aspetta o ci sta andando (CL-90, CL-143). Dove sta ognuno si ricava dalla pianta (checkout/spots.ts). */
export interface LineState {
  readonly checkout: Id
  /** Chi aspetta, dal primo: chi paga è qui finché non ha finito. */
  readonly people: InLine[]
  /** Chi ci sta andando, da chi è partito prima. */
  readonly coming: Id[]
}
/** `since`: da quando è in fila. */
export interface InLine { readonly who: Id; readonly since: Time }

export interface MoneyState {
  start: Cents                           // il capitale iniziale
  balance: Cents
  readonly prices: PriceState[]          // solo quelli diversi dal consigliato (SO-03)
  rows: LedgerRow[]                      // il registro, riga per riga (SO-29)
  readonly days: DayAccount[]            // un conto al giorno, per sempre; l'ultimo è quello aperto
}
export interface PriceState { readonly product: CatalogId; readonly price: Cents }
/**
 * Un movimento. `profit` è quanto pesa sull'utile, che non è il saldo (SO-16, SO-17). `lines`: che cosa c'è sullo scontrino, o nell'ordine; per
 * gli altri movimenti è vuoto.
 */
export interface LedgerRow {
  readonly day: number; readonly at: Time; readonly kind: MoneyKind
  readonly amount: Cents; readonly profit: Cents; readonly after: Cents
  readonly about: Id | CatalogId | null
  readonly lines: readonly Line[]
}
/** Dei pezzi di un prodotto, e quanto l'uno. Su uno scontrino ci sono anche le buste, a 0: il cliente non le paga. */
export interface Line { readonly product: CatalogId; readonly units: number; readonly price: Cents }
/** Un giorno: quanto si è mosso di ogni voce del registro, da cui vengono le caselle di SO-34, quanto pesa sull'utile, e com'è andata con i clienti. */
export interface DayAccount {
  readonly day: number
  readonly kinds: KindTotal[]
  /** L'utile, diviso in ciò che lo fa (SO-16): ciò che toglie è sotto zero. */
  readonly profit: { income: Cents; goods: Cents; bags: Cents; transport: Cents }
  /** Quanti hanno pagato. */
  receipts: number
  /** Quanti hanno rinunciato, per ogni causa e prodotto (CL-97). */
  readonly causes: CauseTotal[]
  /** Quanti sono usciti senza niente perché si chiudeva (CL-134). */
  closing: number
}
export interface KindTotal { readonly kind: MoneyKind; amount: Cents }
/** `lost`: quanto valevano le loro liste, tutte insieme (CL-55); `null` se di qualcuno non si sa, perché è uscito prima che si contasse. La fotografia è quella dell'ultimo, e dopo sette giorni si toglie (CL-99). */
export type CauseTotal = { readonly product: CatalogId; readonly customers: number; readonly lost: Cents | null } & CauseMoment
/** La fotografia del momento (CL-99). Quella del giorno, in `PhotoState`, è un'altra cosa. */
export type Moment = ShelfMoment | PriceMoment

export interface GrowthState {
  xp: number
  level: number
  points: number
  /** Le famiglie di prodotti che hanno avuto un ripiano in sala, e da quale giorno (CL-38). Una famiglia è il nodo che la apre. */
  readonly families: { readonly node: CatalogId; readonly since: number }[]
}

/** Come si rimedia a una merce che manca: il primo che vale (SC-131). Se la sta già portando qualcuno, per ora è il proprietario. */
export type RemedyState = { readonly then: 'coming' | 'restock' | 'aboard' | 'order' } | { readonly then: 'arrives'; readonly at: Time }
/** Che cosa ferma una cassa senza buste: chi aspetta lì, o l'apertura del negozio (SC-131). Allora l'avviso è urgente. */
export type StopsState = Readonly<Record<never, never>> | { readonly stops: 'opening' } | { readonly stops: 'customers'; readonly waiting: number }
/** Un ordine di buste che sarebbe rifiutato: manca il posto, o mancano dei soldi (SC-131). Succede solo se in un'altra cassa ce n'è ancora. */
export type NoOrderState = { readonly then: 'makeRoom' } | { readonly then: 'tooPoor'; readonly missing: Cents }
/** Le buste di una cassa. Prima di ordinarne si può servire a un'altra che ne ha: chi aspettava ci va da solo, e non è fermo niente (CL-160). */
export type BagsRemedyState = (RemedyState & StopsState) | (NoOrderState & StopsState) | { readonly then: 'serve'; readonly other: Named }
/** Gli avvisi delle regole: di che cosa parla ognuno, e che cosa dice. Quelli che aggiunge la pagina qui non ci sono (formati.md, 7). */
export interface NoticeFacts {
  readonly 'checkout.unserved': { readonly about: Id; data: { readonly furniture: Named; readonly waiting: number } }
  readonly 'checkout.bags': { readonly about: Id; data: { readonly furniture: Named; readonly units: number } & BagsRemedyState }
  readonly 'shop.nothingToSell': { readonly about: null; data: Readonly<Record<never, never>> }
  readonly 'product.missing': { readonly about: CatalogId; data: RemedyState }
  readonly 'stockroom.full': { readonly about: null; data: { readonly crates: number } }
  readonly 'truck.holding': { readonly about: null; data: { readonly crates: number } }
  readonly 'parcel.arrived': { readonly about: Id; data: { readonly furniture: Named } }
  readonly 'furniture.ready': { readonly about: Id; data: { readonly furniture: Named } }
  readonly 'delivery.arrived': { readonly about: null; data: { readonly crates: number; readonly stockroom: number; readonly dock: number } }
  /** `money`: i soldi di quel giorno, non l'utile (SO-34). */
  readonly 'day.closed': { readonly about: null; data: { readonly day: number; readonly money: Cents } }
  readonly 'customers.foundNothing': { readonly about: null; data: { readonly customers: number; readonly product: CatalogId } }
}
export type NoticeCode = keyof NoticeFacts
/**
 * Un avviso (regole.md, 10). Quanto è grave, dove porta un clic e che cosa fare con un arredo pronto si ricavano. `since`: da quando è così,
 * cioè da quando è nato o è tornato da leggere. `until`: da quando non c'è più niente da fare; `null` se c'è ancora.
 */
export type NoticeState = {
  [Code in NoticeCode]: { readonly id: Id; readonly code: Code; since: Time; until: Time | null; read: boolean } & NoticeFacts[Code]
}[NoticeCode]

/**
 * Il ricordo di un gruppo (CL-132), da quando esce la prima volta: per sempre. `id` è il suo numero nel quartiere (CL-02), e non viene dal contatore.
 * Le visite riuscite arrivano con la soddisfazione, e il ricordo di CL-124 con le recensioni.
 */
export interface GroupState {
  readonly id: number
  /** L'edizione del guardaroba con cui è nato: torna sempre con gli stessi vestiti (AS-82). */
  readonly wardrobe: number
  /** Quante volte è entrato, il giorno della prima e quello dell'ultima. */
  visits: number
  readonly first: number
  last: number
  /** In quali giorni è venuto, fino a 27 prima dell'ultimo (CL-127): un sì o no a giorno, uno per cifra binaria. La più bassa è `last`, ed è sempre un sì. */
  days: number
  /** Quanto ha speso in tutto; 0 se non ha mai comprato (SV-03). */
  spent: Cents
  /** Quanti pezzi ha comprato in ogni reparto, in ordine di nome, e gli ultimi sei prodotti diversi, dal più recente (CL-11). */
  readonly departments: DepartmentCount[]
  recent: readonly CatalogId[]
}
export interface DepartmentCount { readonly department: CatalogId; units: number }

export interface HistoryState {
  /** Di ogni prodotto quanti pezzi sono stati comprati e quanti sono usciti dal conto (ME-02), in ordine di prodotto. */
  readonly goods: GoodsCount[]
  /** Le visite finite degli ultimi sette giorni, più oggi (CL-132), in ordine di chi è arrivato prima. Chi non è mai entrato non c'è (CL-134). */
  visits: PastVisit[]
  readonly sales: SalesState
  /** I giorni finiti di cui si sa ancora ogni ora (SO-77), senza buchi; l'ultimo è ieri. Di un'ora in cui non c'era nessuno, e non si è mosso un centesimo, non c'è la riga. */
  hours: { readonly day: number; readonly hours: HourState[] }[]
}
/**
 * Un'ora del negozio, da 0 a 23. `entered`: quanti gruppi sono entrati. `bought`: quanti hanno pagato. `people`: quante persone c'erano insieme nel
 * momento più pieno (CL-137), con chi accompagna. `line`: quanti gruppi erano in fila insieme, al massimo, in tutte le casse. `kinds`: di quanto si è
 * mosso il saldo, voce per voce.
 */
export interface HourState { readonly hour: number; readonly entered: number; readonly bought: number; readonly people: number; readonly line: number; readonly kinds: KindTotal[] }
/**
 * Le vendite di ogni prodotto, e le buste uscite (SO-77). `days`: i giorni uno per uno, senza buchi; l'ultimo è oggi. `weeks`: le settimane più
 * vecchie, ognuna dal suo primo giorno fino alla domenica. Un prodotto che non si è venduto non ha una riga.
 */
export interface SalesState {
  readonly days: { readonly day: number; readonly goods: SoldState[] }[]
  readonly weeks: { readonly from: number; readonly goods: SoldState[] }[]
}
/** Quanti pezzi, e quanto si è incassato. Quanto erano costati lo dice il catalogo (SO-19). */
export interface SoldState { readonly product: CatalogId; units: number; income: Cents }
/** Una visita finita: chi era, com'è andata e quando è uscito. `id` è quello che aveva da cliente. Perché non ha comprato si ricava dalla lista, come finché è dentro (CL-97). */
export interface PastVisit extends Omit<PartyState, 'errand'>, Pick<VisitState, 'group' | 'day' | 'list' | 'taken' | 'swaps' | 'impulse' | 'lacked' | 'browse' | 'moment' | 'thoughts'> {
  readonly id: Id
  readonly look: number
  readonly wardrobe: number
  readonly entered: Time
  readonly left: Time
}
/** `today`: quanti di quelli usciti sono di oggi (ME-09). `billed`: quanti sono su uno scontrino, cioè tutti quelli usciti (SO-34, CL-159). */
export interface GoodsCount { readonly product: CatalogId; bought: number; sold: number; today: number; billed: number }

/** L'id di una cosa nuova. Cresce sempre, e non si riusa mai. */
export const newId = (state: State): Id => state.nextId++

/** Una cosa di un elenco in ordine di id, dal suo id. */
export function findById<Thing extends { readonly id: Id }>(list: readonly Thing[], id: Id): Thing | undefined {
  let low = 0, high = list.length - 1
  while (low <= high) {
    const middle = Math.floor((low + high) / 2)
    const thing = list[middle]
    if (thing.id === id) return thing
    if (thing.id < id) low = middle + 1
    else high = middle - 1
  }
  return undefined
}
/** Ne aggiunge una al suo posto, per non perdere l'ordine. Quasi sempre è l'ultima. */
export function addById<Thing extends { readonly id: Id }>(list: Thing[], thing: Thing): void {
  let place = list.length
  while (place > 0 && list[place - 1].id > thing.id) place--
  list.splice(place, 0, thing)
}
/** La stessa cosa, quando deve esserci: se manca è un difetto del programma. */
export function getById<Thing extends { readonly id: Id }>(list: readonly Thing[], id: Id, what: string): Thing {
  const thing = findById(list, id)
  if (!thing) throw new Error(`${what} ${id} non c'è`)
  return thing
}
