// Il negozio della scena di carico (docs/tecnica/negozio-3d.md, 9 e 10): grande come quello di fine gioco e pieno di gente. Le regole vere per
// tante persone non ci sono ancora: qui ognuno segue percorsi finti, scritti nello stesso formato, e la vista non se ne accorge.
import { MINUTE, PRODUCTS, START_TIME, START_PLAN, STEP, getFurniture, getGoods, getStructure, holds } from '../../catalog'
import type { CatalogId, Cell, Edge, Facing, Slot, Time } from '../../shared/basics'
import { COLUMNS, ROWS, cellNumber } from '../../shared/basics'
import type { Change, Frame, FurnitureLook, Holding, Segment, StructureLook } from '../../shared/frame'
import { ACTION, NONE, NO_SHELF, SEGMENT_BYTES, writeSegment } from '../../shared/frame'
import type { Reply } from '../../shared/reasons'
import type { Snapshot } from '../../shared/snapshot'
import { PROFILES } from '../../shared/visitors'
import type { AnyShop } from './real-shop'

/** Quanto è grande una scena: clienti, arredi, forme diverse fra le confezioni. `groups`: una parte di loro fa la spesa con un altro, e gli va dietro. */
export interface Size { readonly people: number; readonly furniture: number; readonly shapes: number; readonly groups?: boolean }
/** Quanti vanno dietro a uno di loro, in media come in un negozio vero (CL-05): una famiglia ogni sette, e una coppia ogni tre degli altri. */
const withHim = (who: Slot): number => (PROFILES[who % PROFILES.length] === 'family' ? 2 : who % 3 ? 0 : 1)

const at = (col: number, row: number): Cell => ({ col, row, floor: 0 })
/** La sala: quella di partenza, e una grande dietro, sui terreni piccoli e medi. */
const HALL = { col: 38, row: 38, width: 46, depth: 30 }, [SALES] = START_PLAN.rooms, DOOR = at(59, 78)
/** Le corsie vanno da ovest a est, una fila di arredi ogni tre caselle; ogni tanto ci si passa in mezzo. */
const FIRST_ROW = 41, LAST_ROW = 62, EVERY = 3, CROSSINGS = [54, 55, 70, 71], WEST = 40, EAST = 81
/** Quante casse, e in che fila: una ogni quattro caselle, con la gente a ovest. */
const TILLS = 10, TILL_ROW = 65
/** Quanto durano i gesti, in minuti di gioco, cioè in secondi veri. */
const LASTS = { walk: 0.4, take: 1.5, swing: 3, wait: 6, pay: 3 }

interface Piece { readonly slot: Slot; look: FurnitureLook; readonly cells: readonly Cell[] }
/** Dove ci si ferma, verso dove ci si gira, e per fare che cosa. */
interface Spot { readonly stand: Cell; readonly look: { readonly x: number; readonly z: number }; readonly piece: Piece }
interface Walker { readonly who: Slot; readonly look: number; readonly companions: number; cell: Cell; way: Cell[]; spot: Spot | null; toTake: number; goods: CatalogId[]; holds: Holding | null; doing: Tract; then: (() => void) | null }
type Tract = Omit<Segment, 'start' | 'end'> & { readonly start: Time; readonly end: Time }

const middle = ({ col, row }: Cell): { x: number; z: number } => ({ x: col - 0.5, z: row - 0.5 })
const STEPS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const

export class Crowd implements AnyShop {
  paused = false
  now: Time = START_TIME
  readonly hasNews = false
  readonly packs: number
  private seed = 7
  private readonly pieces: Piece[] = []
  private readonly shelves: Spot[] = []
  private readonly tills: Spot[] = []
  private readonly structure = building()
  private readonly free: Uint8Array
  /** Da ogni casella, quanto manca a una fermata: si calcola la prima volta che qualcuno ci va. */
  private readonly maps = new Map<number, Uint16Array>()
  private readonly walkers: Walker[] = []
  private readonly tracts: Tract[] = []
  private changes: Change[] = []

  constructor({ people, furniture, shapes, groups = false }: Size) {
    this.furnish(furniture, shelved(shapes))
    this.free = this.floor()
    this.packs = this.pieces.reduce((sum, { look }) => sum + look.shelves.reduce((all, { units }) => all + units, 0), 0)
    const spots = this.shelves.filter(({ stand }) => this.free[cellNumber(stand)])
    this.shelves.splice(0, Infinity, ...spots)
    for (let i = 0, seen = 0; seen < people; i++) {
      const { stand } = this.pick(this.shelves), still = this.tract(i + 1, ACTION.idle, stand, middle(stand), 0)
      const companions = groups ? Math.min(withHim(i + 1), people - seen - 1) : 0
      seen += 1 + companions
      const walker: Walker = { who: i + 1, companions, look: this.below(2 ** 31), cell: stand, way: [], spot: null, toTake: 1 + this.below(6), goods: [], holds: null, doing: still, then: null }
      this.walkers.push(walker)
      this.go(walker)
      this.next(walker)
    }
  }

  // ------------------------------------------------------------ il negozio
  private furnish(count: number, products: Readonly<Record<'normal' | 'cold', readonly CatalogId[]>>): void {
    let next = 0
    const goods = (model: CatalogId): FurnitureLook['shelves'] => Array.from({ length: getFurniture(model).shelves }, () => {
      const list = products[getFurniture(model).keeps === 'cold' ? 'cold' : 'normal'], product = list[next++ % list.length]
      return { product, units: holds(getFurniture(model), getGoods(product)) }
    })
    const add = (model: CatalogId, col: number, row: number, facing: Facing, customers = true): void => {
      if (this.pieces.length >= count) return
      const { width } = getFurniture(model), slot = this.pieces.length + 1, isTill = model.startsWith('checkout')
      const look: FurnitureLook = { id: slot, model, number: slot, place: { ...at(col, row), facing }, state: 'ready', shelves: isTill ? [{ product: 'paper-bags', units: 400 }] : goods(model), ...(isTill ? { line: 3 } : {}) }
      const piece: Piece = { slot, look, cells: Array.from({ length: width }, (_, i) => at(col + i, row)) }
      this.pieces.push(piece)
      if (isTill) for (let place = 0; place < 4; place++) this.tills.push({ stand: at(col - 1, row - place), look: middle(at(col, row - (place ? place - 1 : 0))), piece })
      else if (customers) for (const cell of piece.cells) this.shelves.push({ stand: at(cell.col, row + (facing === 2 ? 1 : -1)), look: middle(cell), piece })
    }
    /** Contro i muri a ovest e a est: chi compra sta di fianco. */
    const beside = (col: number, row: number, facing: 1 | 3): void => {
      if (this.pieces.length >= count) return
      const slot = this.pieces.length + 1, model = 'wall-shelf-small', cell = at(col, row), piece: Piece = { slot, look: { id: slot, model, number: slot, place: { ...cell, facing }, state: 'ready', shelves: goods(model) }, cells: [cell] }
      this.pieces.push(piece)
      this.shelves.push({ stand: at(facing === 1 ? col + 1 : col - 1, row), look: middle(cell), piece })
    }
    // le casse e il retro per primi: così ci sono in ogni scena
    for (let i = 0; i < TILLS; i++) add('checkout-compact', WEST + 2 + i * 4, TILL_ROW, 3)
    for (let i = 0; i < 5; i++) add('storage-rack-small', 63 + i, 68, 2, false)
    for (let col = HALL.col + 1; col < HALL.col + HALL.width - 2; col += 2) add('fridge-double-door', col, HALL.row, 2)
    for (let row = FIRST_ROW, i = 0; row <= LAST_ROW; row += EVERY, i++) for (let col = WEST; col <= EAST; col++) {
      if (CROSSINGS.includes(col)) continue
      // una fila di gondole, a due facce, e una di scaffali piccoli
      const wide = i % 2 === 0 && col < EAST && !CROSSINGS.includes(col + 1)
      add(wide ? 'gondola-small' : 'wall-shelf-small', col, row, i % 4 === 1 ? 0 : 2)
      if (wide) col++
    }
    for (let row = FIRST_ROW; row <= LAST_ROW; row++) { beside(HALL.col, row, 1); beside(HALL.col + HALL.width - 1, row, 3) }
    for (let col = SALES.at.col; col < SALES.at.col + 9; col++) for (const row of [71, 74]) add('wall-shelf-small', col, row, 2)
  }
  /** Dove si cammina: la sala, senza gli arredi. */
  private floor(): Uint8Array {
    const free = new Uint8Array(COLUMNS * ROWS), [rooms] = this.structure.rooms
    for (let i = 0; i < free.length; i++) free[i] = rooms[i] === 1 ? 1 : 0
    for (const { cells } of this.pieces) for (const cell of cells) free[cellNumber(cell)] = 0
    return free
  }

  // ------------------------------------------------------------ la gente
  /** Un numero a caso fra 0 e `below`, escluso: a ogni apertura sono gli stessi, così due misure guardano la stessa scena. */
  private below(below: number): number {
    this.seed = (this.seed * 48_271) % 2_147_483_647
    return this.seed % below
  }
  private pick<Kind>(list: readonly Kind[]): Kind { return list[this.below(list.length)] }
  private go(one: Walker): void {
    const paying = one.toTake === 0
    one.spot = this.pick(paying ? this.tills : this.shelves)
    one.way = this.road(one.cell, one.spot.stand)
  }
  /** La prossima cosa che fa: un passo, o ciò per cui è venuto. */
  private next(one: Walker): void {
    const { who, spot } = one, start = Math.max(one.doing.end, this.now)
    const step = one.way.shift()
    if (step) {
      const from = one.cell
      one.cell = step
      one.doing = { ...this.tract(who, ACTION.walk, from, middle(step), LASTS.walk), start, end: start + LASTS.walk * MINUTE }
      one.then = null
    } else if (spot && one.toTake > 0) {
      const { look, slot } = spot.piece, swing = getFurniture(look.model).category === 'refrigeration', shelf = 1 + this.below(look.shelves.length)
      one.doing = { ...this.tract(who, ACTION.take, one.cell, spot.look, swing ? LASTS.swing : LASTS.take, start), furniture: slot, shelf, units: 1 }
      one.then = () => { this.take(one, spot.piece, shelf) }
    } else if (spot) {
      const first = spot === this.tills.find(({ piece }) => piece === spot.piece)
      one.doing = { ...this.tract(who, first ? ACTION.pay : ACTION.wait, one.cell, spot.look, first ? LASTS.pay : LASTS.wait, start), furniture: spot.piece.slot }
      one.then = () => { this.paid(one) }
    }
    this.tracts.push(one.doing)
  }
  private take(one: Walker, piece: Piece, shelf: number): void {
    const shelves = [...piece.look.shelves], { product, units } = shelves[shelf - 1]
    if (!product) return
    // sotto i due terzi lo si riempie di nuovo: la scena resta sempre piena uguale
    const full = holds(getFurniture(piece.look.model), getGoods(product)), left = units - 1 > (full * 2) / 3 ? units - 1 : full
    shelves[shelf - 1] = { product, units: left }
    piece.look = { ...piece.look, shelves }
    this.changes.push({ at: this.now, is: 'shelf', furniture: piece.slot, shelf, product, units: left, ...(left < units ? { by: one.who } : {}) })
    one.goods = [...(one.holds?.what === 'bag' ? [] : one.goods), product].slice(0, 12)
    this.hold(one, { what: 'units', products: one.goods, fill: 1 })
    one.toTake--
    this.go(one)
  }
  private paid(one: Walker): void {
    this.hold(one, { what: 'bag', products: one.goods, fill: 2 })
    one.toTake = 1 + this.below(6)
    this.go(one)
  }
  private hold(one: Walker, holding: Holding): void {
    one.holds = holding
    this.changes.push({ at: this.now, is: 'hands', who: one.who, holds: holding })
  }
  private tract(who: Slot, action: Segment['action'], from: Cell, to: { readonly x: number; readonly z: number }, lasts: number, start = this.now): Tract {
    const { x, z } = middle(from)
    return { who, action, atOnce: false, floor: 0, cart: null, puts: false, furniture: NONE, shelf: NO_SHELF, units: 0, fromX: x, fromZ: z, toX: to.x, toZ: to.z, start, end: start + lasts * MINUTE }
  }
  /** La strada più corta, che va dritta finché può. */
  private road(from: Cell, to: Cell): Cell[] {
    const target = cellNumber(to)
    let map = this.maps.get(target)
    if (!map) {
      map = new Uint16Array(COLUMNS * ROWS).fill(NONE)
      map[target] = 0
      for (const queue = [to]; queue.length;) {
        const cell = queue.shift() ?? to, far = map[cellNumber(cell)] + 1
        for (const [x, z] of STEPS) {
          const next = at(cell.col + x, cell.row + z), number = cellNumber(next)
          if (this.free[number] && map[number] === NONE) { map[number] = far; queue.push(next) }
        }
      }
      this.maps.set(target, map)
    }
    const way: Cell[] = []
    let here = from, went: (typeof STEPS)[number] = STEPS[this.below(4)]
    while (map[cellNumber(here)] > 0 && map[cellNumber(here)] !== NONE) {
      const far = map[cellNumber(here)], nearer = ([x, z]: (typeof STEPS)[number]): boolean => map[cellNumber(at(here.col + x, here.row + z))] === far - 1
      went = nearer(went) ? went : STEPS.find(nearer) ?? went
      here = at(here.col + went[0], here.row + went[1])
      way.push(here)
    }
    return way
  }

  // ------------------------------------------------------------ come ogni altro negozio
  advance(until: Time): void {
    while (this.now < until) {
      this.now += STEP
      for (const one of this.walkers) while (one.doing.end <= this.now) {
        one.then?.()
        this.next(one)
      }
    }
  }
  takeFrame(): Omit<Frame, 'step' | 'pace'> {
    const tracts = this.tracts.splice(0), { changes } = this
    this.changes = []
    return { now: this.now, paused: this.paused, segments: this.write(tracts), count: tracts.length, changes }
  }
  snapshot(): Omit<Snapshot, 'step' | 'pace'> {
    const products = new Set(this.pieces.flatMap(({ look }) => look.shelves.flatMap(({ product }) => product ?? [])))
    return {
      now: this.now, paused: this.paused, shop: { name: 'Scena di carico', symbol: 0, main: 24, second: 25, sign: 'structure-store-sign', state: 'open' }, balance: 0, structure: this.structure,
      furniture: this.pieces.map(({ slot, look }) => ({ slot, now: look, icon: null })), prices: Object.fromEntries([...products].map((id) => [id, 199])),
      dock: START_PLAN.crates.map(() => ({ product: 'rice', units: getGoods('rice').crate })), cargo: [],
      people: this.walkers.map(({ who, look, companions, holds: held }) => ({ who, person: { id: 100_000 + who, kind: 'customer', look, profile: PROFILES[who % PROFILES.length], wardrobe: 2, companions }, holds: held, face: 'calm', hurry: false })),
      vehicles: [], ground: [], segments: this.write(this.walkers.map(({ doing }) => doing)), count: this.walkers.length, path: new Uint16Array(),
    }
  }
  apply(): Reply { throw new Error('la scena di carico non prende ordini') }
  private write(tracts: readonly Tract[]): ArrayBuffer {
    const block = new ArrayBuffer(tracts.length * SEGMENT_BYTES), view = new DataView(block)
    tracts.forEach((tract, i) => { writeSegment(view, i, { ...tract, start: (tract.start - this.now) / MINUTE, end: (tract.end - this.now) / MINUTE }) })
    return block
  }
}

/** I prodotti da mettere sui ripiani: tante forme diverse, prima quelle che nel gioco ci sono già. */
function shelved(shapes: number): Record<'normal' | 'cold', CatalogId[]> {
  const chosen = new Map<string, (typeof PRODUCTS)[number][]>(), small = PRODUCTS.filter(({ carried, size }) => carried === 'hand' && size >= 10 && size <= 150).toSorted((a, b) => a.phase - b.phase)
  for (const product of small) {
    const before = chosen.get(product.shape)
    if (before) before.push(product)
    else if (chosen.size < shapes) chosen.set(product.shape, [product])
  }
  const all = [...chosen.values()].flatMap((list) => list.slice(0, 3))
  return { normal: all.filter(({ keeps }) => keeps !== 'cold').map(({ id }) => id), cold: all.filter(({ keeps }) => keeps === 'cold').map(({ id }) => id) }
}

/** I muri intorno alla sala, al retro e allo scarico; verso la strada, una finestra grande dietro l'altra. */
function building(): StructureLook {
  const rooms = new Uint16Array(COLUMNS * ROWS), [, back, dock] = START_PLAN.rooms
  const fill = (col: number, row: number, width: number, depth: number, room: number): void => { for (let z = 0; z < depth; z++) for (let x = 0; x < width; x++) rooms[cellNumber(at(col + x, row + z))] = room }
  fill(HALL.col, HALL.row, HALL.width, HALL.depth, 1)
  for (const [i, { at: { col, row }, width, depth }] of [SALES, back, dock].entries()) fill(col, row, width, depth, i + 1)
  const roomAt = (col: number, row: number): number => (col < 1 || row < 1 || col > COLUMNS || row > ROWS ? 0 : rooms[cellNumber(at(col, row))]), wide = getStructure('structure-door').width ?? 1
  const edges: StructureLook['edges'][number][] = [], covered = new Set<string>()
  const put = (edge: Edge, piece: CatalogId, width = 1): void => {
    edges.push({ edge, piece, opens: piece === 'structure-door', back: 0 })
    for (let i = 0; i < width; i++) covered.add(`${edge.col + i} ${edge.row}`)
  }
  for (let row = 1; row <= ROWS; row++) for (let col = 1; col <= COLUMNS; col++) for (const side of ['north', 'west'] as const) {
    const here = roomAt(col, row), across = side === 'north' ? roomAt(col, row - 1) : roomAt(col - 1, row), edge: Edge = { ...at(col, row), side }
    // lo scarico è un cortile: fra lui e fuori non c'è muro
    if (here === across || (here !== 1 && here !== 2 && across !== 1 && across !== 2) || (side === 'north' && covered.has(`${col} ${row}`))) continue
    if (side === 'west') { put({ ...edge }, here && across ? 'structure-partition' : 'structure-wall'); continue }
    const isDoor = col === DOOR.col && row === DOOR.row
    // fuori è a sud: la strada
    const isFront = !here && across === 1 && !roomAt(col + 1, row) && roomAt(col + 1, row - 1) === 1 && col + 1 !== DOOR.col
    if (isDoor) put(edge, 'structure-door', wide)
    else if (isFront) put(edge, 'structure-wall-with-large-window', 2)
    else put(edge, here && across ? 'structure-partition' : 'structure-wall')
  }
  return {
    rooms: [rooms], uses: ['sales', 'back', 'dock'], edges, floorTints: [new Uint8Array(COLUMNS * ROWS).fill(255)], wallTints: [], lots: [0, 1, 2, 3, 4], dockCells: START_PLAN.crates,
    truckPath: Array.from({ length: START_PLAN.truckWay.width * START_PLAN.truckWay.depth }, (_, i) => at(START_PLAN.truckWay.at.col + (i % START_PLAN.truckWay.width), START_PLAN.truckWay.at.row + Math.floor(i / START_PLAN.truckWay.width))),
  }
}
