// Il negozio finto: che cosa c'è, che ora è, e le novità per la vista. Chi ci si muove sta in people.ts. Ha le stesse funzioni della
// porta delle regole vere (docs/tecnica/regole.md, 1), così chi lo usa cambia poco quando arrivano.
import { DAY, PAPER_BAGS, PRODUCTS, SHORT_NAMES, START_PLAN, getFurniture, getGoods, getProduct, holds, hours, minutes, nameOf } from '../../catalog'
import { cellCenter, cellNumber, lot } from '../../shared/basics'
import type { CatalogId, Cell, Cents, Id, Place, Slot, Time } from '../../shared/basics'
import type { FurnitureModel } from '../../shared/catalog'
import type { Command } from '../../shared/commands'
import type { NewGame } from '../../shared/envelopes'
import { ACTION, NONE, NO_SHELF, SEGMENT_BYTES, TRUCK, writeSegment } from '../../shared/frame'
import type { Action, Change, DockCrate, Frame, FurnitureLook, Holding, PersonLook } from '../../shared/frame'
import type { Reply } from '../../shared/reasons'
import type { Snapshot } from '../../shared/snapshot'
import { customer, owner, truck } from './people'
import { FULL_PLAN, Roads, cellsIn, cellsOf, checkoutSpot, shelfSpot, structureLook, type Point, type Spot } from './plan'
import { SHELVES } from './stock'

/** Ciò che fa una persona, scritto come un elenco di cose da fare: ogni `yield` aspetta tanti millesimi di minuto. */
export type Script<Result = void> = Generator<Time, Result, void>

type Face = 'happy' | 'calm' | 'upset'
type Icon = Snapshot['furniture'][number]['icon']
/** Un tratto con i suoi istanti; nei messaggi diventano secondi contati dall'ora in testa. */
interface Moment {
  readonly who: Slot; readonly action: Action; readonly furniture: Slot; readonly shelf: number; readonly units: number
  readonly from: Point; readonly to: Point; readonly start: Time; readonly end: Time
}
export interface Person {
  readonly who: Slot; readonly look: PersonLook; holds: Holding | null; face: Face
  cell: Cell; doing: Moment
  /** Ciò che ha preso, pezzo per pezzo; il proprietario, i pezzi del collo che porta. */
  goods: CatalogId[]
}
/** Un arredo. `shelf`: di quale ripiano parla l'icona; 0 se di nessuno. */
export interface Piece { readonly slot: Slot; look: FurnitureLook; icon: Icon; shelf: number }
/** Un ripiano, con la casella da cui lo usa chi l'ha chiesto. */
export interface ShelfPlace {
  readonly slot: Slot; readonly shelf: number; readonly product: CatalogId; readonly units: number; readonly holds: number
  readonly spot: Spot; readonly swing: boolean
}

/** Una costruzione per il sito si ferma se nei file finali trova `STAND_IN` (docs/TECNICA.md, 11): per questo è nei testi che restano. */
export const MADE_BY = 'STAND_IN rules'
export const OWNER: Slot = 0
const CUSTOMERS = 5
/** Quante persone possono stare in fila: quattro caselle dritte davanti alla cassa, poi verso nord. */
const LINE_CELLS = 6
/** I posti degli arredi: da 0 quelli di `FULL_PLAN`, poi quelli del piazzale, poi quelli comprati. */
const YARD_SLOT = 100, BOUGHT_SLOT = 200
/** Una sagoma comprata qui arriva dopo mezzo minuto vero: con i tempi di CO-56 si aspetterebbe troppo. */
export const DELIVERY = minutes(30)

const nameFor = (model: CatalogId): string => (SHORT_NAMES[model] ?? nameOf(model)).it
/** Quanti pezzi stanno su un ripiano. */
export const holdsOf = (model: FurnitureModel, product: CatalogId): number => holds(model, getGoods(product))

export class FakeShop {
  now: Time = 2 * DAY + hours(10)
  /** Una partita si apre in pausa (PA-48). */
  paused = true
  /** La pagina si sta guardando (PA-46): se no il tempo è fermo, e per la vista è una pausa come le altre. */
  visible = true
  balance: Cents = 245_000
  /** Quanti scontrini da quando si è aperto: ognuno dà un po' di esperienza (SV-01). */
  receipts = 0
  readonly pieces = new Map<Slot, Piece>()
  readonly people = new Map<Slot, Person>()
  readonly dock: (DockCrate | null)[] = START_PLAN.crates.map(() => null)
  /** La cassa che lavora, chi ci è in fila dal primo, dove si sta e da dove si serve. */
  readonly checkout: Slot = 0
  readonly line: Slot[] = []
  readonly lineSpots: readonly Spot[]
  readonly station: Spot
  /** Dove il giocatore ha mandato il proprietario; `null` se fa da sé. */
  order: Cell | null = null
  /** Il proprietario è alla cassa, o ci sta andando. */
  serving = true

  private readonly structure = structureLook()
  private readonly roads: Roads
  private path = new Uint16Array()
  private truckAt: Moment | null = null
  private nextId: Id = 1
  private nextTurn = 1
  private alarms: { readonly at: Time; readonly turn: number; readonly script: Script }[] = []
  // le novità che aspettano il prossimo messaggio
  private moments: Moment[] = []
  private changes: Change[] = []

  constructor(readonly game: NewGame) {
    FULL_PLAN.forEach(([model, col, row, facing], slot) => this.put(slot, model, { ...lot(col, row), facing }))
    // ciò che nel lotto c'è già (CO-09): il marciapiede e i quattro posti auto
    const yard = [...[...cellsIn(START_PLAN.sidewalk), ...cellsIn(START_PLAN.path)].map((cell) => ({ model: 'sidewalk', cell })), ...START_PLAN.parking.map(({ at }) => ({ model: 'parking-space', cell: at }))]
    yard.forEach(({ model, cell }, i) => this.put(YARD_SLOT + i, model, { ...cell, facing: 2 }))

    const solid = FULL_PLAN.flatMap((_, slot) => { const { place, model } = this.piece(slot).look; return cellsOf(place, getFurniture(model)) })
    this.roads = new Roads([...solid, ...START_PLAN.crates])
    const { place, model } = this.piece(this.checkout).look
    this.station = checkoutSpot(place, getFurniture(model), true)
    const { stand, look } = checkoutSpot(place, getFurniture(model), false)
    this.lineSpots = Array.from({ length: LINE_CELLS }, (_, i): Spot => {
      const east = Math.min(i, 3)
      return { stand: { col: stand.col + east, row: stand.row - (i - east), floor: stand.floor }, look }
    })

    this.enter(OWNER, { kind: 'owner', look: game.avatar, wardrobe: 1, companions: 0 }, this.station.stand, this.station.look)
    this.start(owner(this))
    for (let who = 1; who <= CUSTOMERS; who++) this.start(customer(this, who, CUSTOMERS))
    this.start(truck(this))
    this.refreshIcons()
    this.takeFrame()
  }

  // ---------------------------------------------------------------- la porta, come quella delle regole vere

  /** Un comando. Tre li capisce: la pausa, il clic destro, un arredo da comprare. Gli altri li accetta, e non succede niente. */
  apply(command: Command): Reply {
    switch (command.do) {
      case 'time.pause':
        this.paused = command.on
        return { ok: true }
      case 'owner.go':
        if (!this.roads.path(this.person(OWNER).cell, command.to, false)) return { ok: false, why: { code: 'walk.noWay' } }
        this.order = command.to
        return { ok: true }
      case 'furniture.buy':
        this.earn(-command.cost)
        return { ok: true, made: this.buy(command.model, command.place) }
      case 'goods.order':
        return { ok: true, made: this.nextId++ }
      default:
        return { ok: true }
    }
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
    this.refreshIcons()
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
    const { shop, symbol, main, second } = this.game, people = [...this.people.values()]
    return {
      now: this.now, paused: this.still, balance: this.balance, structure: this.structure, dock: [...this.dock], path: this.path,
      shop: { name: shop, symbol, main, second, sign: 'structure-store-sign', state: 'open' },
      furniture: [...this.pieces.values()].map(({ slot, look, icon, shelf }) => ({ slot, now: look, icon, ...(shelf ? { shelf } : {}) })),
      prices: Object.fromEntries(PRODUCTS.map(({ id, price }) => [id, price])),
      people: people.map(({ who, look, holds, face }) => ({ who, person: look, holds, face, hurry: false })),
      ...this.write([...people.map(({ doing }) => doing), ...(this.truckAt ? [this.truckAt] : [])]),
    }
  }

  // ---------------------------------------------------------------- ciò che usa chi si muove

  person(who: Slot): Person { return found(this.people.get(who), `al posto ${who} non c’è nessuno`) }
  piece(slot: Slot): Piece { return found(this.pieces.get(slot), `al posto ${slot} non c’è nessun arredo`) }
  /** L'arredo con quell'id, se c'è: le pagine del tablet non conoscono i posti. */
  byId(id: unknown): FurnitureLook | undefined { return [...this.pieces.values()].find(({ look }) => look.id === id)?.look }

  enter(who: Slot, about: Omit<PersonLook, 'id'>, cell: Cell, look = cellCenter(cell)): void {
    const person: PersonLook = { id: this.nextId++, ...about }, at = cellCenter(cell)
    const doing: Moment = { who, action: ACTION.idle, furniture: NONE, shelf: NO_SHELF, units: 0, from: at, to: look, start: this.now, end: this.now }
    this.people.set(who, { who, look: person, holds: null, face: 'calm', cell, doing, goods: [] })
    this.moments.push(doing)
    this.tell({ is: 'enter', who, person })
  }
  leave(who: Slot): void {
    this.people.delete(who)
    if (who === TRUCK) this.truckAt = null
    this.tell({ is: 'leave', who })
  }

  /** Fa vedere un gesto, e rende quanto dura: lo si aspetta con `yield`. */
  show(who: Slot, action: Action, lasts: Time, look: Point, what: { readonly furniture?: Slot; readonly shelf?: number; readonly units?: number } = {}): Time {
    const person = this.person(who)
    person.doing = {
      who, action, furniture: what.furniture ?? NONE, shelf: what.shelf ?? NO_SHELF, units: what.units ?? 0,
      from: cellCenter(person.cell), to: look, start: this.now, end: this.now + lasts,
    }
    this.moments.push(person.doing)
    return lasts
  }
  /** Una casella alla volta fino a `to`. A ogni casella `stop` può dire di fermarsi. Rende `true` se è arrivato. */
  *walk(who: Slot, to: Cell, pace: Time, stop?: () => boolean): Script<boolean> {
    const person = this.person(who), path = this.roads.path(person.cell, to, person.look.kind === 'customer') ?? []
    const numbers = Uint16Array.from(path, cellNumber)
    for (const [i, cell] of path.entries()) {
      if (stop?.()) break
      // la strada che resta, dalla casella dopo: si dice quando cambia, e quelle passate le toglie chi disegna (formati.md, 4)
      if (who === OWNER) this.path = numbers.slice(i + 1)
      if (who === OWNER && i === 0) this.tell({ is: 'path', cells: this.path })
      this.show(who, ACTION.walk, pace, cellCenter(cell))
      person.cell = cell
      yield pace
    }
    if (who === OWNER && path.length) {
      this.path = new Uint16Array()
      this.tell({ is: 'path', cells: this.path })
    }
    return same(person.cell, to)
  }
  drive(lasts: Time, from: Point, to: Point): Time {
    this.truckAt = { who: TRUCK, action: ACTION.drive, furniture: NONE, shelf: NO_SHELF, units: 0, from, to, start: this.now, end: this.now + lasts }
    this.moments.push(this.truckAt)
    return lasts
  }
  hold(who: Slot, holds: Holding | null): void {
    this.person(who).holds = holds
    this.tell({ is: 'hands', who, holds })
  }
  feel(who: Slot, face: Face): void {
    this.person(who).face = face
    this.tell({ is: 'mood', who, face, hurry: false })
  }

  /** I ripiani della sala che hanno un prodotto, nell'ordine in cui si sono comprati gli arredi. Le buste di una cassa non si vendono. */
  onSale(who: Slot): ShelfPlace[] {
    return [...this.pieces.values()].filter(({ look }) => look.state === 'ready').flatMap(({ slot, look }) => {
      const model = getFurniture(look.model)
      return model.customers === 'none' || model.category === 'checkouts' ? [] : look.shelves.flatMap(({ product, units }, i) => (product === null ? [] : [{
        slot, shelf: i + 1, product, units, holds: holdsOf(model, product), spot: shelfSpot(look.place, model, i + 1, who), swing: model.data.swingDoors?.includes(i + 1) ?? false,
      }]))
    })
  }
  /** I prodotti finiti: hanno un ripiano, ma nessun pezzo su nessuno dei loro. */
  ended(): CatalogId[] {
    const all = this.onSale(OWNER), left = new Set(all.filter(({ units }) => units > 0).map(({ product }) => product))
    return [...new Set(all.map(({ product }) => product))].filter((product) => !left.has(product))
  }
  /** Aggiunge o toglie pezzi da un ripiano, e rende quanti: se ce ne sono meno si prendono quelli che ci sono (CL-63). */
  moveUnits({ slot, shelf }: Pick<ShelfPlace, 'slot' | 'shelf'>, units: number, by: Slot): number {
    const piece = this.piece(slot), old = piece.look.shelves[shelf - 1], moved = Math.max(-old.units, units)
    piece.look = { ...piece.look, shelves: piece.look.shelves.with(shelf - 1, { ...old, units: old.units + moved }) }
    this.tell({ is: 'shelf', furniture: slot, shelf, product: old.product, units: old.units + moved, by })
    return Math.abs(moved)
  }
  setDock(place: number, crate: DockCrate | null, by?: Slot): void {
    this.dock[place] = crate
    this.tell({ is: 'dock', crates: [...this.dock], ...(by === undefined ? {} : { by }) })
  }

  joinLine(who: Slot): void {
    this.line.push(who)
    this.tellLine()
  }
  /** Il pagamento: succede tutto insieme, una volta sola (CL-92). */
  cash(who: Slot): void {
    const { goods } = this.person(who), total = goods.reduce((sum, product) => sum + getProduct(product).price, 0)
    this.line.splice(this.line.indexOf(who), 1)
    this.earn(total)
    this.receipts++
    this.tell({ is: 'receipt', checkout: this.checkout, total })
    this.hold(who, { what: 'bag', products: goods.slice(0, 12), fill: 1 })
    this.feel(who, 'happy')
    this.tellLine()
  }

  // ---------------------------------------------------------------- dentro

  private tell(change: Untimed<Change>): void { this.changes.push({ at: this.now, ...change }) }
  private start(script: Script): void { this.alarms.push({ at: this.now, turn: this.nextTurn++, script }) }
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
  private buy(model: CatalogId, place: Place): Id {
    const slot = Math.max(BOUGHT_SLOT, ...this.pieces.keys()) + 1, look = this.put(slot, model, place, { state: 'ghost', arrives: this.now + DELIVERY })
    this.tell({ is: 'furniture', slot, now: look })
    this.start(this.delivery(slot))
    return look.id
  }
  /** CO-55: prima una sagoma, poi un pacco. Qui nessuno lo monta: lo insegna l'apertura del giro 2. */
  private *delivery(slot: Slot): Script {
    yield DELIVERY
    const { id, model, number, place, shelves } = this.piece(slot).look
    this.piece(slot).look = { id, model, number, place, state: 'parcel', built: 0, shelves }
    this.tell({ is: 'furniture', slot, now: this.piece(slot).look })
  }
  private earn(money: Cents): void {
    this.balance += money
    this.tell({ is: 'balance', now: this.balance })
  }
  private tellLine(): void {
    const piece = this.piece(this.checkout), people = this.line.length
    piece.look = { ...piece.look, line: people }
    this.tell({ is: 'line', checkout: this.checkout, people })
  }

  /** L'icona di ogni arredo (AS-103): prima chi aspetta e nessuno serve, poi un prodotto finito, poi un pacco da montare. */
  private refreshIcons(): void {
    const ended = new Set(this.ended())
    for (const piece of this.pieces.values()) {
      const { slot, look } = piece, unserved = slot === this.checkout && this.line.length > 0 && !this.serving
      const shelf = unserved ? 0 : look.shelves.findIndex(({ product }) => product !== null && ended.has(product)) + 1
      const icon: Icon = unserved ? 'unserved' : shelf ? 'empty' : look.state === 'parcel' ? 'build' : null
      if (icon === piece.icon && shelf === piece.shelf) continue
      Object.assign(piece, { icon, shelf })
      this.tell({ is: 'icon', furniture: slot, icon, ...(shelf ? { shelf } : {}) })
    }
  }

  /** I tratti in un blocco. In quello avanzato i tratti vecchi restano in fondo, e non contano: è così anche nelle regole vere. */
  private write(moments: readonly Moment[], spare?: ArrayBuffer): { segments: ArrayBuffer; count: number } {
    const needed = moments.length * SEGMENT_BYTES
    const segments = spare && spare.byteLength >= needed ? spare : new ArrayBuffer(Math.max(needed, 16 * SEGMENT_BYTES)), view = new DataView(segments)
    moments.forEach(({ from, to, start, end, ...rest }, i) => writeSegment(view, i, {
      ...rest, atOnce: false, floor: 0, cart: null,
      fromX: from.x, fromZ: from.z, toX: to.x, toZ: to.z, start: (start - this.now) / minutes(1), end: (end - this.now) / minutes(1),
    }))
    return { segments, count: moments.length }
  }
}

type Untimed<C> = C extends unknown ? Omit<C, 'at'> : never
export const same = (a: Cell, b: Cell): boolean => a.col === b.col && a.row === b.row && a.floor === b.floor
function found<T>(thing: T | undefined, or: string): T {
  if (thing === undefined) throw new Error(`${MADE_BY}: ${or}`)
  return thing
}
