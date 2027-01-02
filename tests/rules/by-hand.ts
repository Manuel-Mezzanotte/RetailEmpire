// Un quaderno accanto al gioco: comprare, spostare e vendere rifatti da capo, leggendo solo i capitoli 2 e 3 e copiando i numeri a mano. È
// il modo più semplice e più lento, e non usa niente di `src/rules` né di `src/catalog`: se in migliaia di casi i due dicono la stessa cosa,
// è difficile che si sbaglino uguale. Le caselle si contano dal lotto, come nei disegni.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import type { CatalogId, Facing, Id } from '../../src/shared/basics'
import type { Reason } from '../../src/shared/reasons'

/** Il disegno di CO-07, lettera per lettera: sala, retro, scarico, colli, marciapiede, posti auto, vialetto, passaggio del camion. */
const LOT: readonly string[] = [
  '........................',
  '.SSSSSSSSSSSSRRRRRRR....',
  '.SSSSSSSSSSSSRRRRRRR....',
  '.SSSSSSSSSSSSRRRRRRR....',
  '.SSSSSSSSSSSSRRRRRRR....',
  '.SSSSSSSSSSSSRRRRRRR....',
  '.SSSSSSSSSSSSxxxxxxxTTTT',
  '.SSSSSSSSSSSSxxxxxxxTTTT',
  '.SSSSSSSSSSSSxxxcccxTTTT',
  '.SSSSSSSSSSSSxxxcccxTTTT',
  '.SSSSSSSSSSSSxxxxxxxTTTT',
  '.===================TTTT',
  '.===================TTTT',
  '.111222333444vv.....TTTT',
  '.111222333444vv.....TTTT',
  '.111222333444vv.....TTTT',
  '.111222333444vv.....TTTT',
  '.111222333444vv.....TTTT',
]
/** Sotto il lotto c'è il marciapiede pubblico: due righe, lungo tutto l'isolato. Non è suo, ma ci si cammina sempre (CO-10). */
const PUBLIC = 'p'
/** Le porte di CO-08: le due caselle ai lati di ogni bordo. La prima coppia è l'ingresso, le altre danno sul retro. */
const ENTRANCE = ['11,11 11,12', '12,11 12,12'], STAFF_DOORS = ['13,3 14,3', '13,4 14,4', '16,6 16,7', '17,6 17,7']

export type Who = 'customer' | 'squad' | 'goods'
/** Dove può stare chi cammina, prima degli arredi (CO-11, CO-12, CO-44, ME-104). */
export const WALKS: Readonly<Record<Who, string>> = { customer: 'S.=vp', squad: 'SRx.=vTp', goods: 'SRx.=vTp' }

interface Model {
  readonly code: string; readonly wide: number; readonly price: number; readonly resale: number; readonly hours: number; readonly room: 'S' | 'R'
  /** Da che lati si usa, contati dal fronte: 0 davanti, 2 dietro. */
  readonly customers: readonly (0 | 2)[]; readonly staff: readonly (0 | 2)[]
  /** Quanto spazio ha ogni ripiano, e quanti sono; `fill`: i moduli dal più in basso a sinistra (ME-40). */
  readonly keeps: 'normal' | 'cold'; readonly space: number; readonly shelves: number; readonly fill: readonly number[]
  /** Minuti per montarlo (CO-61); `doors`: i ripiani sono dietro un'anta che gira (ME-63). */
  readonly build: number; readonly doors?: true
}
/** Gli otto arredi della fase 1, da docs/catalogo/arredi.csv. Il prezzo è in centesimi; torna il 30% (CO-70), e la consegna è quella di CO-56. */
export const MODELS: Readonly<Record<CatalogId, Model>> = {
  'wall-shelf-small': { code: '001', wide: 1, price: 15_000, resale: 4_500, hours: 1, room: 'S', customers: [0], staff: [0], keeps: 'normal', space: 30, shelves: 1, fill: [], build: 15 },
  'wall-shelf-large': { code: '002', wide: 2, price: 38_000, resale: 11_400, hours: 1, room: 'S', customers: [0], staff: [0], keeps: 'normal', space: 80, shelves: 1, fill: [], build: 20 },
  'gondola-small': { code: '005', wide: 2, price: 35_000, resale: 10_500, hours: 1, room: 'S', customers: [0, 2], staff: [0, 2], keeps: 'normal', space: 35, shelves: 2, fill: [], build: 20 },
  'fridge-single-door': { code: '016', wide: 1, price: 100_000, resale: 30_000, hours: 2, room: 'S', customers: [0], staff: [0], keeps: 'cold', space: 10, shelves: 5, fill: [], build: 30, doors: true },
  'fridge-double-door': { code: '017', wide: 2, price: 125_000, resale: 37_500, hours: 2, room: 'S', customers: [0], staff: [0], keeps: 'cold', space: 10, shelves: 10, fill: [], build: 40, doors: true },
  'checkout-compact': { code: '108', wide: 1, price: 60_000, resale: 18_000, hours: 2, room: 'S', customers: [0], staff: [2], keeps: 'normal', space: 50, shelves: 1, fill: [], build: 30 },
  'storage-rack-small': { code: '118', wide: 1, price: 26_000, resale: 7_800, hours: 1, room: 'R', customers: [], staff: [0], keeps: 'normal', space: 100, shelves: 2, fill: [2, 1], build: 20 },
  'cold-storage-rack': { code: '124', wide: 2, price: 90_000, resale: 27_000, hours: 2, room: 'R', customers: [], staff: [0], keeps: 'cold', space: 100, shelves: 2, fill: [1, 2], build: 30 },
}
interface Product {
  readonly keeps: 'normal' | 'cold'; readonly size: number; readonly crate: number; readonly cost: number
  /** Gli arredi in cui sta la sua forma (CA-12), e se in un frigo ci va anche senza averne bisogno: le bevande (ME-18). */
  readonly suits: readonly string[]; readonly chills: boolean
}
/** Le righe di una tabella del catalogo, lette da qui e non dal gioco: in questi file non c'è una cella tra virgolette. */
export function table(name: 'prodotti' | 'forme' | 'arredi'): readonly Readonly<Record<string, string>>[] {
  const [head, ...lines] = readFileSync(path.resolve(import.meta.dirname, `../../docs/catalogo/${name}.csv`), 'utf8').trimEnd().split('\n').map((line) => line.split(';'))
  return lines.map((cells) => Object.fromEntries(head.map((title, i) => [title, cells[i]])))
}
/** I reparti arrivati con il giro 1 della fase 2. Degli altri della fase 2 non c'è ancora la confezione (SV-21). */
const ARRIVED = ['dept-canned-goods', 'dept-breakfast', 'dept-snacks', 'dept-drinks']
/** Le righe di prodotti.csv che oggi si vendono, nello stesso ordine. */
export const SOLD_NOW = table('prodotti').filter(({ fase, reparto }) => fase === '1' || (fase === '2' && ARRIVED.includes(reparto)))
/** «001-010,013» sono undici codici. */
const codesIn = (written: string): string[] => written.split(',').flatMap((part) => { const [from, to = from] = part.split('-').map(Number); return Array.from({ length: to - from + 1 }, (_, i) => `${from + i}`.padStart(3, '0')) })
const SUITS = new Map(table('forme').map(({ id, arredi_adatti }) => [id, codesIn(arredi_adatti)]))
/** Ingombro, pezzi in un collo, costo di un pezzo in centesimi: nel file i soldi sono in euro. */
export const PRODUCTS: Readonly<Record<CatalogId, Product>> = {
  ...Object.fromEntries(SOLD_NOW.map(({ id, ambiente, ingombro, pezzi_collo, costo, forma, reparto }): [CatalogId, Product] => [id, {
    keeps: ambiente === 'normale' ? 'normal' : 'cold', size: Number(ingombro), crate: Number(pezzi_collo), cost: Math.round(Number(costo) * 100), suits: SUITS.get(forma)!, chills: reparto === 'dept-drinks',
  }])),
  // le buste di carta, da docs/catalogo/materiali.csv: cento in un collo, a cinque centesimi l'una
  'paper-bags': { keeps: 'normal', size: 0.1, crate: 100, cost: 5, suits: ['108'], chills: false },
}
/** Una cassa tiene le sue buste e nient'altro; in sala le buste stanno solo lì, e in magazzino con il resto (ME-112). */
export const CHECKOUT = 'checkout-compact', BAGS = 'paper-bags'
/** ME-15: lo spazio diviso per l'ingombro, senza i decimali. In centesimi, perché 30 diviso 0,8 non dia mai 37,49. */
export const fitsIn = (model: CatalogId, product: CatalogId): number => {
  const { keeps, space, room } = MODELS[model]
  if (room === 'S' && (model === CHECKOUT) !== (product === BAGS)) return 0
  return PRODUCTS[product].keeps === keeps || (room === 'S' && PRODUCTS[product].chills) ? Math.floor(Math.round(space * 100) / Math.round(PRODUCTS[product].size * 100)) : 0
}

export interface Shelf { label: CatalogId | null; product: CatalogId | null; units: number }
export type Spot = readonly [col: number, row: number, facing: Facing]
export interface Written {
  readonly id: Id; readonly model: CatalogId; readonly number: number; readonly paid: number; readonly arrives: number
  spot: Spot; stage: 'ghost' | 'parcel' | 'ready'; shelves: Shelf[]
}
export type Cell = readonly [col: number, row: number]
const STEPS: readonly Cell[] = [[0, -1], [1, 0], [0, 1], [-1, 0]]
const name = ([col, row]: Cell): string => `${col},${row}`
const cellOf = (text: string): Cell => text.split(',').map(Number) as [number, number]
export const letter = ([col, row]: Cell): string => ((row === 19 || row === 20) && col > -48 && col <= 72 ? PUBLIC : LOT[row - 1]?.[col - 1] ?? '')
export const indoors = (cell: Cell): boolean => letter(cell) !== '' && 'SR'.includes(letter(cell))

/** Se da una casella si passa in quella accanto: tutto intorno alla sala e al retro c'è un muro, tranne dove c'è una porta (CO-13, CO-29). */
export function passes(from: Cell, to: Cell, who: Who): boolean {
  if (letter(from) === letter(to) || (!indoors(from) && !indoors(to))) return true
  const edge = [`${name(from)} ${name(to)}`, `${name(to)} ${name(from)}`]
  if (edge.some((one) => ENTRANCE.includes(one))) return who !== 'goods'
  return edge.some((one) => STAFF_DOORS.includes(one)) && who !== 'customer'
}
export const beside = ([col, row]: Cell, side: number): Cell => { const [right, down] = STEPS[side % 4]; return [col + right, row + down] }

export const cellsOf = (model: CatalogId, [col, row, facing]: Spot): readonly Cell[] =>
  Array.from({ length: MODELS[model].wide }, (_, i): Cell => (facing % 2 === 0 ? [col + i, row] : [col, row + i]))

type Piece = Pick<Written, 'id' | 'model' | 'number' | 'spot' | 'stage'>
export const named = ({ id, model, number }: Pick<Written, 'id' | 'model' | 'number'>): { id: Id; model: CatalogId; number: number } => ({ id, model, number })

export class Notebook {
  /** In ordine di acquisto. */
  readonly pieces: Written[] = []
  readonly dock: ({ product: CatalogId; units: number } | null)[] = [null, null, null, null, null, null]
  /** Dov'è il proprietario, quando sta fermo. */
  owner: Cell = [11, 11]

  constructor(public balance = 150_000, public now = 7 * 60_000) {}

  // ------------------------------------------------------------ posare (CO-54)

  /** Il primo motivo di CO-54 che non va, o `null`. `moving` è l'arredo che si sposta: spostare è gratis (CO-65). */
  why(model: CatalogId, spot: Spot, moving?: Id): Reason | null {
    const own = cellsOf(model, spot), { room, price } = MODELS[model]
    if (own.some((cell) => ['', PUBLIC].includes(letter(cell)))) return { code: 'place.notYours' }                                          // 1
    if (own.some((cell) => letter(cell) !== room)) return { code: 'place.wrongRoom', needs: room === 'S' ? 'sales' : 'backGround' }       // 2
    const covers = (other: Written): boolean => other.id !== moving && cellsOf(other.model, other.spot).some((cell) => own.some((mine) => name(mine) === name(cell)))
    const there = this.pieces.find(covers)
    if (there) return { code: 'place.taken', by: named(there) }                                                                          // 4
    // 5: sala e retro sono due stanze diverse, quindi chi sta a cavallo del muro si è già fermato alla riga 2
    if ([...ENTRANCE, ...STAFF_DOORS].some((edge) => own.some((cell) => edge.split(' ').includes(name(cell))))) return { code: 'place.doorBlocked' }   // 7
    const before = this.pieces.find(({ id }) => id === moving)
    const piece: Piece = before ? { ...before, spot } : { id: 0, model, number: this.nextNumber(model), spot, stage: 'ghost' }
    const after: readonly Piece[] = before ? this.pieces.map((other) => (other === before ? piece : other)) : [...this.pieces, piece]
    const full = taken(after)
    const shut = (one: Piece): (0 | 2)[] => sidesOf(one, 'customer').concat(sidesOf(one, 'squad')).filter((step) => !step.open(full)).map(({ side }) => side)
    const lacking = after.filter((one) => shut(one).length > 0)
    // 9: nella fase 1 nessun arredo si usa da tutti i lati, quindi manca o davanti o dietro; se mancano tutti e due si dice davanti
    if (lacking.length > 0) return { code: 'place.noFront', furniture: named(lacking[0]), side: shut(lacking[0]).includes(0) ? 'front' : 'back', others: lacking.length - 1 }
    const cut = after.filter(cutOff(full))
    if (cut.length > 0) return { code: 'place.closesWay', to: named(cut[0]), others: cut.length - 1 }                                     // 10
    // 10 bis: due casse davanti alla stessa casella (CL-91). Una cassa compatta ne ha una sola davanti
    const front = ({ spot: [col, row, facing] }: Piece): string => name(beside([col, row], facing))
    const facing = model === CHECKOUT ? after.find((other) => other !== piece && other.model === CHECKOUT && front(other) === front(piece)) : undefined
    if (facing) return { code: 'place.linesMeet', furniture: named(facing) }
    return !before && price > this.balance ? { code: 'money.short', missing: price - this.balance } : null                               // 14
  }

  /** CO-123: il più piccolo libero fra gli arredi con lo stesso nome. Nella fase 1 ogni voce ha un nome suo. */
  private nextNumber(model: CatalogId): number {
    for (let number = 1; ; number++) if (!this.pieces.some((piece) => piece.model === model && piece.number === number)) return number
  }

  buy(id: Id, model: CatalogId, spot: Spot, ready = false): Written {
    const { price, hours, shelves } = MODELS[model]
    const piece: Written = {
      id, model, number: this.nextNumber(model), paid: price, arrives: this.now + hours * 60_000, spot, stage: ready ? 'ready' : 'ghost',
      shelves: Array.from({ length: shelves }, () => ({ label: model === CHECKOUT ? BAGS : null, product: null, units: 0 })),
    }
    this.pieces.push(piece)
    this.balance -= price
    this.pushOwner()
    return piece
  }
  move(id: Id, spot: Spot): void { this.get(id).spot = spot; this.pushOwner() }

  // ------------------------------------------------------------ dare un prodotto (ME-16…18, ME-102, ME-112, CO-63)

  /** Qui non c'è mai della merce in viaggio, quindi un modulo si può sempre cambiare (ME-33). Senza prodotto si toglie il cartellino. */
  whyNotAssign(id: Id, product: CatalogId | null): Reason | null {
    const piece = this.get(id), { room, keeps, code } = MODELS[piece.model]
    if (piece.model === CHECKOUT || (product === BAGS && room === 'S' && piece.stage === 'ready')) return { code: 'impossible' }
    if (piece.stage !== 'ready') return { code: 'notReady', furniture: named(piece) }
    if (product === null) return null
    // in magazzino la forma non conta (ME-19)
    if (room === 'S' && !PRODUCTS[product].suits.includes(code)) return { code: 'shelf.wrongShape', product }
    if (PRODUCTS[product].keeps === keeps || (room === 'S' && PRODUCTS[product].chills)) return null
    return keeps === 'cold' ? { code: 'shelf.only', keeps } : { code: 'shelf.needs', keeps: 'cold' }
  }

  // ------------------------------------------------------------ vendere (CO-70…74, CO-76)

  /** Il negozio di queste partite non apre mai: l'ultima cassa si può vendere (CO-76). */
  whyNotSell(id: Id): Reason | null {
    const piece = this.pieces.find((one) => one.id === id)
    if (!piece) return { code: 'gone' }
    if (piece.stage === 'ghost') return { code: 'sell.onTheWay' }
    const { left } = this.stowed(piece)
    return left > 0 ? { code: 'sell.noRoom', units: left } : null
  }
  sell(id: Id): void {
    const piece = this.get(id), { modules, dock } = this.stowed(piece)
    for (const [shelf, { product, units }] of modules) Object.assign(shelf, { product, units })
    dock.forEach((spot, index) => { this.dock[index] = spot })
    this.pieces.splice(this.pieces.indexOf(piece), 1)
    this.balance += MODELS[piece.model].resale
    this.pushOwner()
  }

  /**
   * Dove va la merce di un arredo che si vende (CO-72, ME-40, ME-41, ME-43): un prodotto alla volta, nell'ordine dei ripiani. Prima i moduli
   * assegnati a lui, poi quelli liberi che ne hanno già, poi quelli liberi e vuoti, poi lo scarico.
   */
  private stowed(leaving: Written): { left: number; modules: Map<Shelf, { product: CatalogId; units: number }>; dock: Notebook['dock'] } {
    const racks = this.pieces.filter((piece) => piece !== leaving && piece.stage === 'ready' && MODELS[piece.model].fill.length > 0)
    const modules = racks.flatMap(({ model, shelves }) => MODELS[model].fill.map((number) => ({ shelf: shelves[number - 1], most: (product: CatalogId) => fitsIn(model, product), ...shelves[number - 1] })))
    const dock = this.dock.map((spot) => spot && { ...spot })
    let left = 0
    for (const product of new Set(leaving.shelves.flatMap((shelf) => (shelf.product === null ? [] : [shelf.product])))) {
      let units = leaving.shelves.reduce((sum, shelf) => sum + (shelf.product === product ? shelf.units : 0), 0)
      const turns = [
        modules.filter(({ label }) => label === product), modules.filter((one) => one.label === null && one.product === product), modules.filter((one) => one.label === null && one.product === null),
      ]
      for (const one of turns.flat()) {
        if (one.product !== null && one.product !== product) continue
        const some = Math.min(units, Math.max(0, one.most(product) - one.units))
        if (some === 0) continue
        one.product = product
        one.units += some
        units -= some
      }
      const { crate } = PRODUCTS[product]
      for (const only of [true, false]) for (const [index, spot] of dock.entries()) {
        if (index > 5 || units === 0 || (only ? spot?.product !== product : spot !== null)) continue
        const some = Math.min(units, crate - (spot?.units ?? 0))
        dock[index] = { product, units: (spot?.units ?? 0) + some }
        units -= some
      }
      left += units
    }
    return { left, dock, modules: new Map(modules.flatMap(({ shelf, product, units }) => (product === null ? [] : [[shelf, { product, units }]]))) }
  }

  // ------------------------------------------------------------ il tempo e il proprietario

  /** Passa il tempo: i pacchi arrivano, quello comprato prima per primo (CO-55, CO-56, CO-58). */
  wait(time: number): void {
    this.now += time
    const due = this.pieces.filter(({ stage, arrives }) => stage === 'ghost' && arrives <= this.now).sort((a, b) => a.arrives - b.arrives || a.id - b.id)
    for (const piece of due) { piece.stage = 'parcel'; this.pushOwner() }
  }
  /** Le caselle in cui il proprietario può stare e da cui arriva a un ingresso: su una sagoma si cammina (CO-49). */
  private free(): ReadonlySet<string> {
    return reach(['11,11', '12,11', '11,12', '12,12'], 'squad', taken(this.pieces.filter(({ stage }) => stage !== 'ghost')), WALKS.squad)
  }
  canGo(cell: Cell): boolean { return this.free().has(name(cell)) }
  /** CO-50 e CO-124: chi è rimasto sotto o chiuso va nella casella più vicina, in righe più colonne; poi la più a nord, poi la più a ovest. */
  protected pushOwner(): void {
    const free = this.free(), [col, row] = this.owner
    if (free.has(name(this.owner))) return
    const far = ([c, r]: Cell): number => Math.abs(c - col) + Math.abs(r - row)
    this.owner = [...free].map(cellOf).filter((cell) => indoors(cell) === indoors(this.owner)).sort((a, b) => far(a) - far(b) || a[1] - b[1] || a[0] - b[0])[0]
  }
  get(id: Id): Written {
    const piece = this.pieces.find((one) => one.id === id)
    if (!piece) throw new Error(`nel quaderno non c’è ${id}`)
    return piece
  }
}

const taken = (pieces: readonly Pick<Piece, 'model' | 'spot'>[]): ReadonlySet<string> => new Set(pieces.flatMap(({ model, spot }) => cellsOf(model, spot).map(name)))
const stands = (cell: Cell, who: Who, full: ReadonlySet<string>): boolean => letter(cell) !== '' && WALKS[who].includes(letter(cell)) && !full.has(name(cell))

/** Le caselle accanto a un arredo da un lato, ognuna con la sua risposta: ci si può stare, senza un muro in mezzo? */
interface Step { readonly cell: string; readonly open: (full: ReadonlySet<string>) => boolean }
function rowBeside({ model, spot }: Pick<Piece, 'model' | 'spot'>, side: number, who: Who): Step[] {
  const own = cellsOf(model, spot), mine = new Set(own.map(name))
  return own.map((cell) => [cell, beside(cell, side)] as const).filter(([, next]) => !mine.has(name(next)))
    .map(([cell, next]) => ({ cell: name(next), open: (full) => stands(next, who, full) && passes(cell, next, who) }))
}
/** Le file davanti ai lati da cui un arredo si usa (CO-46, CO-47). */
const sidesOf = (piece: Piece, who: 'customer' | 'squad'): (Step & { readonly side: 0 | 2 })[] =>
  MODELS[piece.model][who === 'customer' ? 'customers' : 'staff'].flatMap((side) => rowBeside(piece, piece.spot[2] + side, who).map((step) => ({ ...step, side })))

/** Le caselle a cui si arriva da queste, un passo alla volta nelle quattro direzioni (PA-115), restando su queste lettere. */
function reach(from: readonly string[], who: Who, full: ReadonlySet<string>, on: string): ReadonlySet<string> {
  const found = new Set(from.filter((text) => on.includes(letter(cellOf(text))) && stands(cellOf(text), who, full)))
  for (const text of found) {
    const cell = cellOf(text)
    for (let side = 0; side < 4; side++) {
      const next = beside(cell, side)
      if (!found.has(name(next)) && on.includes(letter(next) || '?') && stands(next, who, full) && passes(cell, next, who)) found.add(name(next))
    }
  }
  return found
}
/** Le caselle accanto a ognuno dei sei posti dei colli: solo da lì si prende o si posa quello (ME-104). */
export const BESIDE_CRATE = [['17,8', '16,9'], ['18,8'], ['19,8', '20,9'], ['17,11', '16,10'], ['18,11'], ['19,11', '20,10'], ['20,10', '19,11', '21,11', '20,12']]
// il settimo è in 20,11, e non è un posto della pianta: chi compra non ci deve poter arrivare per forza (ME-43)
const BESIDE_CRATES = BESIDE_CRATE.slice(0, 6).flat()

/** CO-51: se una delle vie verso questo arredo è chiusa, per i clienti, per la squadra o per la merce. */
function cutOff(full: ReadonlySet<string>): (piece: Piece) => boolean {
  const customers = reach(['11,11', '12,11'], 'customer', full, 'S'), squad = reach(['11,11', '12,11'], 'squad', full, WALKS.squad)
  const goods = reach(BESIDE_CRATES, 'goods', full, 'SRx')
  return (piece) => sidesOf(piece, 'customer').some(({ cell }) => !customers.has(cell))
    || sidesOf(piece, 'squad').some(({ cell }) => !squad.has(cell) || !goods.has(cell))
    || (piece.stage !== 'ready' && ![0, 1, 2, 3].flatMap((side) => rowBeside(piece, side, 'squad')).some(({ cell, open }) => open(full) && squad.has(cell)))
}
