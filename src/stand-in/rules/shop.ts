// Il negozio finto: che cosa c'è, che ora è, e le novità per la vista. Chi ci si muove sta in people.ts, i lavori del proprietario in
// work.ts, i comandi in commands.ts. Ha le stesse funzioni della porta delle regole vere (docs/tecnica/regole.md, 1), così chi lo usa
// cambia poco quando arrivano.
import { DAY, MINUTE, PAPER_BAGS, PRODUCTS, SHORT_NAMES, START_PLAN, TRUCK_STOP, getFurniture, getGoods, getProduct, holds, hours, minutes, nameOf } from '../../catalog'
import type { Drive } from '../../catalog'
import { cellCenter, cellNumber, lot } from '../../shared/basics'
import type { CatalogId, Cell, Cents, Id, Named, Place, Slot, Time, Tint } from '../../shared/basics'
import type { FurnitureModel } from '../../shared/catalog'
import type { Command, OwnerWork } from '../../shared/commands'
import type { NewGame } from '../../shared/envelopes'
import { ACTION, NONE, NO_SHELF, SEGMENT_BYTES, TRUCK, writeSegment } from '../../shared/frame'
import type { Action, Change, DockCrate, Frame, FurnitureLook, Holding, PersonLook, StructureLook } from '../../shared/frame'
import type { Goods } from '../../shared/pages'
import type { Reply } from '../../shared/reasons'
import type { Snapshot } from '../../shared/snapshot'
import { Bell } from './bell'
import { answer } from './commands'
import { WEEK, type Week } from './hours'
import { customer, keeper, owner, truck } from './people'
import { FULL_PLAN, Roads, cellsIn, cellsOf, checkoutSpot, shelfSpot, structureLook, type Point, type Spot } from './plan'
import type { Limits } from './reorder'
import { endSkip, type Skip, type Skipped } from './skip'
import { SHELVES } from './stock'
import { Stores } from './stores'
import type { Listed } from './task-list'
import { handsOf, type FakeVisit } from './visit'
import { firstTrip, type Job } from './work'

/** Ciò che fa una persona, scritto come un elenco di cose da fare: ogni `yield` aspetta tanti millesimi di minuto. */
export type Script<Result = void> = Generator<Time, Result, void>

type Face = 'happy' | 'calm' | 'upset'
type Icon = Snapshot['furniture'][number]['icon']
/** Un tratto con i suoi istanti; nei messaggi diventano secondi contati dall'ora in testa. */
interface Moment {
  readonly who: Slot; readonly action: Action; readonly atOnce: boolean; readonly puts: boolean; readonly furniture: Slot; readonly shelf: number; readonly units: number
  readonly from: Point; readonly to: Point; readonly start: Time; readonly end: Time
}
export interface Person {
  readonly who: Slot; readonly look: PersonLook; holds: Holding | null; face: Face
  cell: Cell; doing: Moment
  /** Ciò che ha preso, pezzo per pezzo; il proprietario, i pezzi del collo che porta. */
  goods: CatalogId[]
  /** La sua visita, se è un cliente. */
  readonly visit?: FakeVisit
}
/** Un arredo. `shelf`: di quale ripiano parla l'icona; 0 se di nessuno. */
export interface Piece { readonly slot: Slot; look: FurnitureLook; icon: Icon; shelf: number }
/** Un ripiano della sala, con la casella da cui lo usa chi l'ha chiesto. `holds`: quanti pezzi ne tiene, del suo cartellino. */
export interface ShelfPlace {
  readonly slot: Slot; readonly shelf: number; readonly label: CatalogId | null; readonly product: CatalogId | null
  readonly units: number; readonly holds: number; readonly spot: Spot; readonly swing: boolean
}
type FurnitureShelf = FurnitureLook['shelves'][number]
/** Una consegna: ciò che deve ancora scendere dal camion. `waits`: è già arrivata, ma per questa parte non c'è posto (ME-35). */
export interface Delivery { readonly order: Id; readonly arrives: Time; readonly goods: readonly Goods[]; readonly waits: boolean }

/** Una costruzione per il sito si ferma se nei file finali trova `STAND_IN` (docs/TECNICA.md, 11): per questo è nei testi che restano. */
export const MADE_BY = 'STAND_IN rules'
export const OWNER: Slot = 0
const CUSTOMERS = 5
/** Quante persone possono stare in fila: quattro caselle dritte davanti alla cassa, poi verso nord. */
const LINE_CELLS = 6
/** I posti degli arredi: da 0 quelli di `FULL_PLAN`, poi quelli del piazzale, poi quelli comprati. */
const YARD_SLOT = 100, BOUGHT_SLOT = 200
/** Un arredo o un ordine qui arrivano dopo mezzo minuto vero: con i tempi di CO-56 e ME-26 si aspetterebbe troppo. */
export const DELIVERY = minutes(30)

const nameFor = (model: CatalogId): string => (SHORT_NAMES[model] ?? nameOf(model)).it
/** Quanti pezzi stanno su un ripiano. */
export const holdsOf = (model: FurnitureModel, product: CatalogId): number => holds(model, getGoods(product))
/** Quanti colli fanno dei pezzi: uno cominciato conta intero (ME-59). */
export const cratesOf = (product: CatalogId, units: number): number => Math.ceil(units / getGoods(product).crate)
/** I colli di un mucchio di pezzi: per primo quello già cominciato. */
const inCrates = ({ product, units }: Goods): DockCrate[] => {
  const { crate } = getGoods(product), crates = cratesOf(product, units)
  return Array.from({ length: crates }, (_, i) => ({ product, units: i ? crate : units - (crates - 1) * crate }))
}
/** Un arredo da deposito: i suoi ripiani sono moduli, e la merce che c'è dentro è in magazzino. */
export const isRack = (model: CatalogId): boolean => getFurniture(model).category === 'stockroom'
export const isCheckout = (model: CatalogId): boolean => getFurniture(model).category === 'checkouts'
/** A chi è assegnato un ripiano: nel messaggio è scritto solo se non è il prodotto dei pezzi che ci sono (formati.md, 4). */
export const labelOf = ({ product, label = product }: FurnitureShelf): CatalogId | null => label
const shelfLook = (label: CatalogId | null, product: CatalogId | null, units: number): FurnitureShelf =>
  units === 0 ? { product: label, units: 0 } : label === product ? { product, units } : { product, units, label }

/** L'esperienza della barra disegnata in SC-28. */
export const XP = 1_450
/** Da dove si comincia, per vedere in fretta ciò che succede di rado: quante buste restano nella prima cassa, e quanta esperienza si ha già (il livello dopo è a 2.000). */
export interface Beginning { readonly bags?: number; readonly xp?: number; readonly tasks?: number }
/** Le scelte del modulo iniziale, e da dove si comincia. */
export interface FakeGame extends NewGame, Beginning {}

/** A che ora si apre il negozio finto. */
export const SHOP_START: Time = 2 * DAY + hours(10)

export class FakeShop {
  now: Time = SHOP_START
  /** Una partita si apre in pausa (PA-48). */
  paused = true
  /** La pagina si sta guardando (PA-46): se no il tempo è fermo, e per la vista è una pausa come le altre. */
  visible = true
  balance: Cents = 245_000
  /** L'orario, e se adesso si entra: lo cambiano le sue ore, «Apri ora» e «Chiudi ora». */
  week: Week = WEEK
  /** Il salto che si sta facendo, e il riepilogo dell'ultimo (PA-83). */
  skip: Skip | null = null
  skipped: Skipped | null = null
  isOpen = true
  /** L'esperienza con cui si è cominciato. */
  readonly xp: number
  /** Quanti scontrini da quando si è aperto: ognuno dà un po' di esperienza (SV-01). */
  receipts = 0
  readonly pieces = new Map<Slot, Piece>()
  readonly people = new Map<Slot, Person>()
  readonly dock: (DockCrate | null)[] = START_PLAN.crates.map(() => null)
  readonly bell = new Bell()
  /** La cassa che lavora, e chi ci è in fila dal primo. */
  checkout: Slot = 0
  readonly line: Slot[] = []
  /** Da quando ognuno è in fila. */
  readonly joined = new Map<Slot, Time>()
  /** Il minimo e il massimo scelti dal giocatore (ME-68); gli altri prodotti hanno quelli di partenza. */
  readonly limits = new Map<CatalogId, Limits>()
  /** Il lavoro che il giocatore ha appena chiesto, e quello che il proprietario sta facendo: comincia appena il gesto di prima si può fermare. */
  asked: Job | null = null
  job: Job | null = null
  /** I lavori dati dal giocatore, in ordine: il primo è quello in corso (task-list.ts). */
  list: readonly Listed[] = []
  /** Il prodotto di questo viaggio, se il lavoro ne porta uno. */
  trip: CatalogId | null = null
  /** Il proprietario ha altro da fare: chi arriva alla cassa aspetta. */
  away = false
  /**
   * Da quando il giocatore ordina della merce o dà un lavoro, nessuno fa più niente da solo: né il camion né il proprietario. Fino ad allora
   * il negozio va avanti da sé, così si può guardare. Alla cassa invece torna sempre, se qualcuno aspetta: solo qui, finché con il giro 3 non
   * arriva «Servi». Nel gioco vero non succede mai: dopo un lavoro resta dov'è (PA-34), e un ritorno da solo Manuel l'ha escluso.
   */
  byHand = false
  /** Le consegne pagate e non ancora scese, dalla prima. */
  deliveries: readonly Delivery[] = []
  /** Che cosa ha portato il camion che è nel piazzale; `null` se non c'è. */
  cargo: readonly Delivery[] | null = null
  /** I colli che ha a bordo adesso, nell'ordine in cui scendono. */
  aboard: readonly DockCrate[] = []

  /** L'edificio e i due colori: chi gioca li cambia. */
  structure = structureLook()
  private name: string
  private colors: { readonly main: Tint; readonly second: Tint }
  private roads: Roads
  /** Quanti pezzi si sono venduti, e in che giorno. */
  private readonly sold = new Map<string, number>()
  private path = new Uint16Array()
  /** Ciò che fa il camion: i pezzi del suo viaggio, o lui fermo allo scarico. */
  private truckAt: readonly Moment[] = []
  private nextId: Id = 1
  private nextTurn = 1
  private alarms: { readonly at: Time; readonly turn: number; readonly script: Script }[] = []
  // le novità che aspettano il prossimo messaggio
  private moments: Moment[] = []
  private changes: Change[] = []

  constructor(readonly game: FakeGame) {
    this.name = game.shop
    this.colors = { main: game.main, second: game.second }
    FULL_PLAN.forEach(([model, col, row, facing], slot) => this.put(slot, model, { ...lot(col, row), facing }))
    this.xp = game.xp ?? XP
    if (game.bags !== undefined) this.setShelf({ slot: this.checkout, shelf: 1 }, { product: PAPER_BAGS, units: game.bags })
    // ciò che nel lotto c'è già (CO-09): il marciapiede e i quattro posti auto
    const yard = [...[...cellsIn(START_PLAN.sidewalk), ...cellsIn(START_PLAN.path)].map((cell) => ({ model: 'sidewalk', cell })), ...START_PLAN.parking.map(({ at }) => ({ model: 'parking-space', cell: at }))]
    yard.forEach(({ model, cell }, i) => this.put(YARD_SLOT + i, model, { ...cell, facing: 2 }))

    this.roads = this.findRoads()

    this.enter(OWNER, { kind: 'owner', look: game.avatar, wardrobe: 1, companions: 0 }, this.station.stand, undefined, this.station.look)
    this.start(owner(this))
    for (let who = 1; who <= CUSTOMERS; who++) this.start(customer(this, who, CUSTOMERS))
    this.start(truck(this))
    this.start(keeper(this))
    this.start(this.bell.watch(this))
    this.list = someTasks(this, game.tasks ?? 0)
    if (this.list.length) this.ask(this.list[0].job)
    this.refresh()
    this.bell.open(this)
    this.takeFrame()
  }

  // ---------------------------------------------------------------- la porta, come quella delle regole vere

  /** Un comando: che cosa vuol dire ognuno è in commands.ts. */
  apply(command: Command): Reply {
    const reply = answer(this, command)
    this.refresh()
    this.bell.check(this)
    return reply
  }

  /** Porta avanti il negozio fino a quell'istante compreso. */
  advance(until: Time): void {
    for (;;) {
      let next = -1
      for (const [i, { at, turn }] of this.alarms.entries()) {
        const best = this.alarms[next]
        if (at <= until && (!best || at < best.at || (at === best.at && turn < best.turn))) next = i
      }
      if (next < 0) break
      const [{ at, script }] = this.alarms.splice(next, 1)
      this.now = at
      const { done, value } = script.next()
      if (!done) this.alarms.push({ at: at + value, turn: this.nextTurn++, script })
    }
    this.now = until
    this.refresh()
    if (this.skip && until >= this.skip.until) {
      this.bell.check(this)
      this.skipped = endSkip(this, this.skip)
      this.skip = null
    }
  }

  /** Le novità per la vista, e le azzera. `spare`: un blocco avanzato da riempire di nuovo. */
  takeFrame(spare?: ArrayBuffer): Omit<Frame, 'step' | 'pace'> {
    const news = { now: this.now, paused: this.still, ...this.write(this.moments, spare), changes: this.changes }
    this.moments = []
    this.changes = []
    return news
  }
  /** Se c'è qualcosa da far vedere anche con il tempo fermo (PA-44). */
  get hasNews(): boolean { return this.changes.length > 0 || this.moments.length > 0 }
  /** Il tempo è fermo: per la pausa del giocatore, o perché la pagina non si guarda. */
  get still(): boolean { return this.paused || !this.visible }

  snapshot(): Omit<Snapshot, 'step' | 'pace'> {
    const { symbol } = this.game, { main, second } = this.colors, people = [...this.people.values()]
    return {
      now: this.now, paused: this.still, balance: this.balance, structure: this.structure, dock: [...this.dock], cargo: this.aboard, path: this.path,
      shop: { name: this.name, symbol, main, second, sign: 'structure-store-sign', state: this.state },
      furniture: [...this.pieces.values()].map(({ slot, look, icon, shelf }) => ({ slot, now: look, icon, ...(shelf ? { shelf } : {}) })),
      prices: Object.fromEntries(PRODUCTS.map(({ id, price }) => [id, price])),
      people: people.map(({ who, look, holds, face }) => ({ who, person: look, holds, face, hurry: false })),
      vehicles: [], ground: [],
      // «subito» vale solo appena succede: in uno stato completo non si dice, come nelle regole vere
      ...this.write([...people.map(({ doing }) => ({ ...doing, atOnce: false })), ...this.truckAt.filter(({ action, end }) => action === ACTION.idle || end > this.now)]),
    }
  }

  // ---------------------------------------------------------------- ciò che usa chi si muove

  person(who: Slot): Person { return found(this.people.get(who), `al posto ${who} non c’è nessuno`) }
  piece(slot: Slot): Piece { return found(this.pieces.get(slot), `al posto ${slot} non c’è nessun arredo`) }
  /** L'arredo con quell'id, se c'è: le pagine del tablet e i comandi non conoscono i posti. */
  byId(id: unknown): Piece | undefined { return [...this.pieces.values()].find(({ look }) => look.id === id) }
  /** Ciò che nel lotto c'era già (CO-09): si sposta e si toglie dalla fase 2. */
  isYard(slot: Slot): boolean { return slot >= YARD_SLOT && slot < BOUGHT_SLOT }
  /** Da dove si serve alla cassa che lavora. */
  get station(): Spot { return this.atCheckout(true) }
  /** I posti di chi è in fila, dal primo. */
  get lineSpots(): readonly Spot[] {
    const { stand, look } = this.atCheckout(false)
    return Array.from({ length: LINE_CELLS }, (_, i): Spot => {
      const east = Math.min(i, 3)
      return { stand: { col: stand.col + east, row: stand.row - (i - east), floor: stand.floor }, look }
    })
  }

  enter(who: Slot, about: Omit<PersonLook, 'id'>, cell: Cell, visit?: FakeVisit, look = cellCenter(cell)): void {
    const person: PersonLook = { id: this.nextId++, ...about }, at = cellCenter(cell)
    const doing: Moment = { who, action: ACTION.idle, atOnce: false, puts: false, furniture: NONE, shelf: NO_SHELF, units: 0, from: at, to: look, start: this.now, end: this.now }
    this.people.set(who, { who, look: person, holds: null, face: 'calm', cell, doing, goods: [], ...(visit && { visit }) })
    this.moments.push(doing)
    this.tell({ is: 'enter', who, person })
  }
  leave(who: Slot): void {
    const before = this.state
    this.people.delete(who)
    if (who === TRUCK) this.truckAt = []
    this.tell({ is: 'leave', who })
    // è uscito l'ultimo cliente: adesso è chiuso davvero (PA-67)
    if (this.state !== before) this.tell({ is: 'shop', state: this.state })
  }
  /** Se si entra ancora. Finché dentro c'è qualcuno, un negozio che non fa entrare è «In chiusura» (PA-67). */
  setOpen(on: boolean): void {
    if (on === this.isOpen) return
    this.isOpen = on
    this.tell({ is: 'shop', state: this.state })
  }
  get customers(): number { return [...this.people.values()].filter(({ look }) => look.kind === 'customer').length }
  get state(): 'open' | 'closing' | 'closed' { return this.isOpen ? 'open' : this.customers > 0 ? 'closing' : 'closed' }

  /** Fa vedere un gesto, e rende quanto dura: lo si aspetta con `yield`. Se quello di prima non è finito, lo interrompe subito. */
  show(who: Slot, action: Action, lasts: Time, look: Point, what: { readonly furniture?: Slot; readonly shelf?: number; readonly units?: number; readonly puts?: boolean } = {}): Time {
    const person = this.person(who)
    person.doing = {
      who, action, atOnce: person.doing.end > this.now, puts: what.puts ?? false, furniture: what.furniture ?? NONE, shelf: what.shelf ?? NO_SHELF, units: what.units ?? 0,
      from: cellCenter(person.cell), to: look, start: this.now, end: this.now + lasts,
    }
    this.moments.push(person.doing)
    return lasts
  }
  /** Una casella alla volta fino a `to`. A ogni casella `stop` può dire di fermarsi. Rende `true` se è arrivato. */
  *walk(who: Slot, to: Cell, pace: Time, stop?: () => boolean): Script<boolean> {
    const person = this.person(who)
    let roads: Roads | null = null, left: readonly Cell[] = [], told = false
    while (!stop?.()) {
      // si parte, o intanto è cambiata la pianta: si cerca la strada di adesso, e se non c'è ci si ferma (PA-38)
      const isNew = roads !== this.roads
      if (isNew) left = this.wayFor(person, to) ?? []
      roads = this.roads
      if (!left.length) break
      const [next, ...after] = left
      left = after
      if (who === OWNER) {
        // la strada che resta, dalla casella dopo: si dice quando cambia, e quelle passate le toglie chi disegna (formati.md, 4)
        this.path = Uint16Array.from(left, cellNumber)
        if (isNew) this.tell({ is: 'path', cells: this.path })
        told = true
      }
      this.show(who, ACTION.walk, pace, cellCenter(next))
      person.cell = next
      yield pace
    }
    if (told) {
      this.path = new Uint16Array()
      this.tell({ is: 'path', cells: this.path })
    }
    return same(person.cell, to)
  }
  /** Le caselle da una persona a `to`; `null` se non ci si arriva. */
  wayFor({ cell, look }: Person, to: Cell): readonly Cell[] | null { return this.roads.path(cell, to, look.kind === 'customer') }
  /** Il camion fa un viaggio: i pezzi si mandano tutti insieme, e si rende quanto dura (negozio-3d.md, 4.5). */
  drive(way: readonly Drive[]): Time {
    let start = this.now
    this.move(way.map(({ from, to, lasts }) => ({ action: ACTION.drive, from, to, start, end: (start += lasts) })))
    return start - this.now
  }
  /** È allo scarico, fermo e girato a nord. */
  park(): void { this.move([{ action: ACTION.idle, from: TRUCK_STOP, to: { x: TRUCK_STOP.x, z: TRUCK_STOP.z - 1 }, start: this.now, end: this.now }]) }
  private move(doing: readonly Pick<Moment, 'action' | 'from' | 'to' | 'start' | 'end'>[]): void {
    this.truckAt = doing.map((one) => ({ ...one, who: TRUCK, atOnce: false, puts: false, furniture: NONE, shelf: NO_SHELF, units: 0 }))
    this.moments.push(...this.truckAt)
  }
  hold(who: Slot, holds: Holding | null): void {
    this.person(who).holds = holds
    this.tell({ is: 'hands', who, holds })
  }
  feel(who: Slot, face: Face): void {
    this.person(who).face = face
    this.tell({ is: 'mood', who, face, hurry: false })
  }

  /** I ripiani della sala, nell'ordine in cui si sono comprati gli arredi. Con quello delle buste di ogni cassa, che si riempie da dietro. */
  shelves(who: Slot): ShelfPlace[] {
    return [...this.pieces.values()].filter(({ look }) => look.state === 'ready' && !isRack(look.model)).flatMap(({ slot, look }) => {
      const model = getFurniture(look.model)
      return look.shelves.map((one, i): ShelfPlace => {
        const { product, units } = one, shelf = i + 1, label = labelOf(one)
        const spot = isCheckout(look.model) ? checkoutSpot(look.place, model, true) : shelfSpot(look.place, model, shelf, who)
        return { slot, shelf, label, product, units, holds: label ? holdsOf(model, label) : 0, spot, swing: model.data.swingDoors?.includes(shelf) ?? false }
      })
    })
  }
  /** Quelli da cui si compra: con della merce, o con il cartellino di quella che manca. */
  onSale(who: Slot): ShelfPlace[] { return this.shelves(who).filter(({ slot, product }) => product !== null && !isCheckout(this.piece(slot).look.model)) }
  /** Lo stesso ripiano com'è adesso. `undefined` se intanto è stato venduto o spostato: chi ci andava deve ricominciare (ME-66). */
  recheck({ slot, shelf, spot }: ShelfPlace, who: Slot): ShelfPlace | undefined {
    return this.shelves(who).find((one) => one.slot === slot && one.shelf === shelf && same(one.spot.stand, spot.stand))
  }
  /** I prodotti finiti: hanno un ripiano, ma in sala non ce n'è più nemmeno un pezzo (SQ-156). Le buste non sono un prodotto. */
  ended(): CatalogId[] {
    const left = new Set(this.onSale(OWNER).filter(({ units }) => units > 0).map(({ product }) => product))
    return [...new Set(this.shelves(OWNER).map(({ label }) => label))].filter((label) => label !== null && label !== PAPER_BAGS && !left.has(label)) as CatalogId[]
  }
  /** Di ogni ripiano di un arredo, se gli manca la merce: il suo prodotto è finito. Una cassa guarda solo le sue buste (ME-112). */
  missingIn({ look: { model, state, shelves } }: Piece, ended = this.ended()): boolean[] {
    if (state !== 'ready' || isRack(model)) return shelves.map(() => false)
    return shelves.map((one) => (isCheckout(model) ? one.units === 0 : ended.some((product) => product === labelOf(one))))
  }
  /** Scrive un ripiano o un modulo. Senza `label` il cartellino resta quello che c'è. */
  setShelf({ slot, shelf }: Pick<ShelfPlace, 'slot' | 'shelf'>, { product, units, label }: FurnitureShelf, by?: Slot): void {
    const piece = this.piece(slot), { shelves } = piece.look, now = shelfLook(label === undefined ? labelOf(shelves[shelf - 1]) : label, product, units)
    piece.look = { ...piece.look, shelves: shelves.with(shelf - 1, now) }
    this.tell({ is: 'shelf', furniture: slot, shelf, ...now, ...(by === undefined ? {} : { by }) })
  }
  /** Aggiunge o toglie dei pezzi, e rende quanti: se ce ne sono meno si prendono quelli che ci sono (CL-63). */
  moveUnits(at: Pick<ShelfPlace, 'slot' | 'shelf'>, product: CatalogId, units: number, by?: Slot): number {
    const old = this.piece(at.slot).look.shelves[at.shelf - 1], moved = old.units && old.product !== product ? 0 : Math.max(-old.units, units)
    if (moved) this.setShelf(at, { product, units: old.units + moved }, by)
    return Math.abs(moved)
  }
  setDock(crates: readonly (DockCrate | null)[], by?: Slot): void {
    this.dock.splice(0, this.dock.length, ...crates)
    this.tell({ is: 'dock', crates: [...this.dock], ...(by === undefined ? {} : { by }) })
  }
  /** Che cosa c'è sul camion: si dice solo se è cambiato. */
  load(deliveries: readonly Delivery[]): void {
    const crates = deliveries.flatMap(({ goods }) => goods.flatMap(inCrates)), count = (all: readonly DockCrate[]): number => all.reduce((sum, { units }) => sum + units, 0)
    if (count(crates) === count(this.aboard)) return
    this.aboard = crates
    this.tell({ is: 'cargo', crates })
  }
  /** Mette la merce dov'è in `stores`: dice solo i posti che cambiano. */
  store(stores: Stores, by?: Slot): void {
    for (const { slot, shelf, product, units } of stores.modules) {
      const old = this.piece(slot).look.shelves[shelf - 1]
      if (old.units !== units || (units && old.product !== product)) this.setShelf({ slot, shelf }, { product, units }, by)
    }
    if (stores.dock.some((crate, i) => crate?.product !== this.dock[i]?.product || crate?.units !== this.dock[i]?.units)) this.setDock(stores.dock, by)
  }

  // ---------------------------------------------------------------- ciò che fa un comando

  newId(): Id { return this.nextId++ }
  /** L'incarico del proprietario; anche quello appena chiesto, che in pausa non è ancora cominciato. */
  get work(): Job | null { return this.asked?.kind === 'stop' ? null : this.asked ?? this.job }
  /** Prende il posto di quello in corso, appena il gesto si può fermare. */
  ask(job: Job): void {
    if (job.kind !== 'go') this.byHand = true
    this.asked = job
    this.trip = firstTrip(this, job)
  }
  buy(model: CatalogId, place: Place, cost: Cents): Id {
    const slot = Math.max(BOUGHT_SLOT, ...this.pieces.keys()) + 1, look = this.put(slot, model, place, { state: 'ghost', arrives: this.now + DELIVERY })
    this.earn(-cost)
    this.tell({ is: 'furniture', slot, now: look })
    this.start(this.bring(slot, look.id))
    return look.id
  }
  /** Un arredo com'è adesso, `null` se si è venduto: chi guarda lo riceve intero. */
  change(piece: Piece, now: FurnitureLook | null): void {
    const { slot, look } = piece
    if (now) piece.look = now
    else this.pieces.delete(slot)
    this.tell({ is: 'furniture', slot, now })
    if (now?.place !== look.place || now.state !== look.state) this.roads = this.findRoads()
    // venduta la cassa che lavora, si serve all'altra
    if (!now && slot === this.checkout) this.checkout = found([...this.pieces.values()].find((other) => other.look.state === 'ready' && isCheckout(other.look.model)), 'non c’è più una cassa').slot
  }
  /** A che ora arriverebbe un ordine fatto adesso: a minuti interi, perché è l'ora che si legge (ME-34). */
  get nextArrival(): Time { return Math.ceil((this.now + DELIVERY) / MINUTE) * MINUTE }
  /** Una consegna in più: parte subito, e arriva tutta insieme (ME-29). */
  send(goods: readonly Goods[], arrives: Time): Id {
    const order = this.newId()
    this.deliveries = [...this.deliveries, { order, arrives, goods, waits: false }].toSorted((a, b) => a.arrives - b.arrives)
    return order
  }
  /**
   * Scende ciò che è arrivato e trova posto, un prodotto dopo l'altro (ME-36). Il resto aspetta sul camion (ME-35). Un collo diviso fra un
   * modulo e lo scarico conta allo scarico, come nel carrello: così il numero è quello dei colli che poi si vedono lì.
   */
  unload(): void {
    const stores = Stores.of(this), down = { crates: 0, stockroom: 0, dock: 0 }
    // un camion nuovo fa un avviso nuovo, e ciò che intanto scende da quello di prima lì non si conta
    const more = !this.deliveries.some(({ arrives, waits }) => arrives <= this.now && !waits)
    let landed = false
    this.deliveries = this.deliveries.flatMap((delivery) => {
      if (delivery.arrives > this.now) return [delivery]
      const goods = delivery.goods.flatMap(({ product, units }) => {
        const { dock, left } = stores.put(product, units), crates = cratesOf(product, units - left), outside = cratesOf(product, dock)
        landed ||= crates > 0
        if (more || !delivery.waits) {
          down.crates += crates
          down.stockroom += crates - outside
          down.dock += outside
        }
        return left ? [{ product, units: left }] : []
      })
      return goods.length ? [{ ...delivery, goods, waits: true }] : []
    })
    this.load(this.deliveries.filter(({ waits }) => waits))
    if (!landed) return
    this.store(stores)
    if (down.crates) this.bell.delivered(this, down, more)
  }
  /** Quanti pezzi di un prodotto si sono venduti oggi. */
  soldToday(product: CatalogId): number { return this.soldOn(this.day, product) }
  /** Nei sette giorni finiti prima di oggi (SC-84). */
  soldInWeek(product: CatalogId): number { return Array.from({ length: 7 }, (_, ago) => this.soldOn(this.day - 1 - ago, product)).reduce((sum, units) => sum + units, 0) }
  private soldOn(day: number, product: CatalogId): number { return this.sold.get(`${day} ${product}`) ?? 0 }
  get day(): number { return Math.floor(this.now / DAY) + 1 }

  joinLine(who: Slot): void {
    this.line.push(who)
    this.joined.set(who, this.now)
    this.tellLine()
  }
  /** È il suo turno: la spesa passa già sulla cassa. */
  pays(who: Slot): void {
    const { visit } = this.person(who)
    if (visit) visit.doing = { is: 'paying' }
  }
  /** Il pagamento: succede tutto insieme, una volta sola (CL-92). */
  cash(who: Slot): void {
    const person = this.person(who), { goods, visit } = person, total = goods.reduce((sum, product) => sum + getProduct(product).price, 0), { day } = this
    for (const product of goods) this.sold.set(`${day} ${product}`, this.soldToday(product) + 1)
    // pagati, non sono più merce del negozio
    person.goods = []
    this.line.splice(this.line.indexOf(who), 1)
    // la spesa esce in una busta di quella cassa (CL-159)
    this.moveUnits({ slot: this.checkout, shelf: 1 }, PAPER_BAGS, -1)
    this.earn(total)
    this.receipts++
    this.tell({ is: 'receipt', checkout: this.checkout, total })
    if (visit) {
      visit.doing = { is: 'leaving', why: null }
      this.hold(who, handsOf(visit, true))
    }
    this.feel(who, 'happy')
    this.tellLine()
  }

  // ---------------------------------------------------------------- dentro

  /** Un muro o una tinta è cambiata: la struttura si manda sempre intera. */
  rebuild(structure: StructureLook): void {
    this.structure = structure
    this.tell({ is: 'structure', structure })
  }
  rename(name: string): void {
    this.name = name
    this.tell({ is: 'name', name })
  }
  recolor(main: Tint, second: Tint): void {
    this.colors = { main, second }
    this.tell({ is: 'colors', main, second })
  }
  private tell(change: Untimed<Change>): void { this.changes.push({ at: this.now, ...change }) }
  private start(script: Script): void { this.alarms.push({ at: this.now, turn: this.nextTurn++, script }) }
  private atCheckout(back: boolean): Spot {
    const { place, model } = this.piece(this.checkout).look
    return checkoutSpot(place, getFurniture(model), back)
  }
  /** Non si cammina sugli arredi né sullo scarico. Una sagoma non è ancora lì, e il piazzale si calpesta. */
  private findRoads(): Roads {
    const solid = [...this.pieces.values()].filter(({ slot, look }) => look.state !== 'ghost' && !this.isYard(slot))
    return new Roads([...solid.flatMap(({ look: { place, model } }) => cellsOf(place, getFurniture(model))), ...START_PLAN.crates])
  }
  private put(slot: Slot, model: CatalogId, place: Place, more: Partial<FurnitureLook> = {}): FurnitureLook {
    // il numero più piccolo libero fra gli arredi con lo stesso nome (CO-123)
    const taken = new Set([...this.pieces.values()].filter(({ look }) => nameFor(look.model) === nameFor(model)).map(({ look }) => look.number))
    let number = 1
    while (taken.has(number)) number++
    // il ripiano di una cassa nasce già delle buste (ME-112)
    const { shelves: count, category } = getFurniture(model), product = category === 'checkouts' ? PAPER_BAGS : null
    const shelves = Array.from({ length: count }, (_, i) => SHELVES[slot]?.[i] ?? { product, units: 0 })
    const look: FurnitureLook = { id: this.nextId++, model, number, place, state: 'ready', shelves, ...more }
    this.pieces.set(slot, { slot, look, icon: null, shelf: 0 })
    return look
  }
  /** CO-55: prima una sagoma, poi un pacco da montare. */
  private *bring(slot: Slot, id: Id): Script {
    yield DELIVERY
    const piece = this.pieces.get(slot)
    if (piece?.look.id !== id) return
    const { model, number, place, shelves } = piece.look
    this.change(piece, { id, model, number, place, state: 'parcel', built: 0, shelves })
    this.bell.check(this)
  }
  earn(money: Cents): void {
    this.balance += money
    this.tell({ is: 'balance', now: this.balance })
  }
  private tellLine(): void {
    const piece = this.piece(this.checkout), people = this.line.length
    piece.look = { ...piece.look, line: people }
    this.tell({ is: 'line', checkout: this.checkout, people })
  }

  /** L'icona di ogni arredo (AS-103): prima chi aspetta e nessuno serve, poi la merce che manca, poi un pacco da montare. */
  private refresh(): void {
    const ended = this.ended()
    for (const piece of this.pieces.values()) {
      const { slot, look } = piece, unserved = slot === this.checkout && this.isUnserved
      const shelf = unserved ? 0 : this.missingIn(piece, ended).indexOf(true) + 1
      const icon: Icon = unserved ? 'unserved' : shelf ? 'empty' : look.state === 'parcel' ? 'build' : null
      if (icon === piece.icon && shelf === piece.shelf) continue
      Object.assign(piece, { icon, shelf })
      this.tell({ is: 'icon', furniture: slot, icon, ...(shelf ? { shelf } : {}) })
    }
  }
  /** Le buste della cassa che lavora: senza, non si comincia a servire nessun altro (CL-160). */
  get bags(): number { return this.piece(this.checkout).look.shelves[0].units }
  /** Qualcuno aspetta alla cassa, e nessuno ci sta andando (SC-131). Se mancano le buste, prima servono loro. */
  get isUnserved(): boolean { return this.line.length > 0 && this.away && this.bags > 0 }

  /** I tratti in un blocco. In quello avanzato i tratti vecchi restano in fondo, e non contano: è così anche nelle regole vere. */
  private write(moments: readonly Moment[], spare?: ArrayBuffer): { segments: ArrayBuffer; count: number } {
    const needed = moments.length * SEGMENT_BYTES
    const segments = spare && spare.byteLength >= needed ? spare : new ArrayBuffer(Math.max(needed, 16 * SEGMENT_BYTES)), view = new DataView(segments)
    moments.forEach(({ from, to, start, end, ...rest }, i) => writeSegment(view, i, {
      // chi ha un carrello lo spinge davanti a sé: qui le caselle occupate non si guardano
      ...rest, floor: 0, cart: this.people.get(rest.who)?.holds?.what === 'cart' ? 'ahead' : null,
      fromX: from.x, fromZ: from.z, toX: to.x, toZ: to.z, start: (start - this.now) / minutes(1), end: (end - this.now) / minutes(1),
    }))
    return { segments, count: moments.length }
  }
}

type Untimed<C> = C extends unknown ? Omit<C, 'at'> : never
/** Un arredo come lo nominano le frasi: «Cassa 1» (CO-123). */
/** Dei lavori già in lista (SC-231): tanti quanti se ne chiedono, e da due in su l'ultimo è «Servi». */
function someTasks(shop: FakeShop, many: number): readonly Listed[] {
  if (many < 1) return []
  const labelled = shop.shelves(OWNER).filter(({ label }) => label !== null && label !== PAPER_BAGS)
  /** Il primo di ogni modello, e ogni prodotto una volta sola. */
  const models = new Map(labelled.map(({ slot }) => [shop.piece(slot).look.model, slot] as const).toReversed()), products = new Set(labelled.flatMap(({ label }) => label ?? []))
  const others: OwnerWork[] = [
    ...[...models.values()].slice(0, 2).map((slot): OwnerWork => ({ kind: 'takeBack', furniture: shop.piece(slot).look.id, shelves: [1] })),
    ...[...products].map((product): OwnerWork => ({ kind: 'restockProduct', product })),
  ]
  const jobs: OwnerWork[] = many === 1 ? others.slice(0, 1) : [...others.slice(0, many - 1), { kind: 'serve', station: shop.piece(shop.checkout).look.id }]
  return jobs.map((job) => ({ id: shop.newId(), job }))
}
export const named = ({ look: { id, model, number } }: Piece): Named => ({ id, model, number })
export const same = (a: Cell, b: Cell): boolean => a.col === b.col && a.row === b.row && a.floor === b.floor
function found<T>(thing: T | undefined, or: string): T {
  if (thing === undefined) throw new Error(`${MADE_BY}: ${or}`)
  return thing
}
