// Il quaderno della merce: ordini, consegne, magazzino, scarico, cartellini e vendite di arredi pieni, rifatti da capo dal capitolo 3. Come
// by-hand.ts non usa niente di `src/rules`. Che cosa fa il proprietario con quella merce sta in by-hand-work.ts.
import type { CatalogId, Id } from '../../src/shared/basics'
import type { OrderLine } from '../../src/shared/commands'
import type { Reason } from '../../src/shared/reasons'
import { BAGS, MODELS, Notebook, PRODUCTS, fitsIn, type Shelf, type Written } from './by-hand'

/** ME-43: quanti colli stanno allo scarico. Il settimo posto, `d6`, c'è solo quando serve alle buste (ME-113). */
const SPOTS = 6
/** Un posto in cui la merce sta ferma: `d0` è il primo dei sei dello scarico, `57.2` il secondo ripiano, o modulo, dell'arredo 57. */
export type Where = string
export interface Part { readonly where: Where; units: number }
/** Merce in mano, e da dove viene: finché è in mano quel posto resta suo (ME-07). */
export interface Held { readonly product: CatalogId; units: number; readonly home: Where }
/** `isSplit`: del collo rimasto a metà sul camion un pezzo è già allo scarico. */
interface Aboard { readonly product: CatalogId; units: number; isSplit?: boolean }
export interface Coming { readonly order: Id; readonly arrives: number; here: boolean; goods: Aboard[] }
/** I colli arrivati in un giorno, e dove sono finiti quelli già scesi dal camion. */
export interface Arrived { crates: number; stockroom: number; dock: number }

/** Un posto del retro in una copia che si può riempire per finta. */
interface Slot { readonly where: Where; label: CatalogId | null; product: CatalogId | null; units: number; readonly most: (product: CatalogId) => number }
export type Board = readonly Slot[]
export const isDock = (where: Where): boolean => where.startsWith('d')
/** Il giorno comincia a mezzanotte; il primo è l'1. */
export const dayOf = (time: number): number => Math.floor(time / 1_440_000) + 1
export const sum = (list: readonly { readonly units: number }[]): number => list.reduce((total, { units }) => total + units, 0)

/**
 * ME-40, ME-41, ME-43: mette dei pezzi nel retro e dice dove, e quanti restano fuori. Prima i moduli assegnati a quel prodotto, poi quelli
 * liberi che ne hanno già, poi quelli liberi e vuoti, poi lo scarico: i posti che ne hanno già, poi quelli vuoti. Un modulo assegnato che
 * ha ancora merce vecchia non prende niente (ME-42).
 */
export function settle(board: Board, product: CatalogId, units: number, dock = true): { readonly parts: Part[]; readonly left: number } {
  const modules = board.filter(({ where }) => !isDock(where)), spots = dock ? board.filter(({ where }) => isDock(where)) : []
  const turns = [
    modules.filter(({ label }) => label === product), modules.filter((one) => one.label === null && one.product === product),
    modules.filter((one) => one.label === null && one.product === null), spots.filter((one) => one.product === product), spots.filter((one) => one.product === null),
  ].flat()
  const parts: Part[] = []
  let left = units
  for (const slot of turns) {
    const some = slot.product === null || slot.product === product ? Math.min(left, slot.most(product) - slot.units) : 0
    if (some <= 0) continue
    slot.product = product
    slot.units += some
    left -= some
    parts.push({ where: slot.where, units: some })
  }
  return { parts, left }
}

export abstract class Storebook extends Notebook {
  readonly deliveries: Coming[] = []
  hands: Held[] = []
  /** Quanti pezzi si sono pagati di ogni prodotto. */
  readonly bought: Record<CatalogId, number> = {}
  /** Giorno per giorno, l'ultima consegna: è quella che dice l'avviso (SC-131). */
  readonly arrived = new Map<number, Arrived>()
  /** Quando è arrivata. */
  private readonly lastAt = new Map<number, number>()
  /** Gli arredi appena montati, finché ai ripiani non si dà un prodotto (CO-63, SC-131). */
  readonly fresh = new Set<Id>()

  /** I posti promessi ai viaggi che si stanno facendo, oltre a quelli di ciò che è in mano (ME-06). `without`: un arredo che se ne va. */
  protected abstract promised(without?: Written): readonly (Part & { readonly product: CatalogId })[]
  /** Un arredo se n'è andato; `now` dice dove sono finiti dei pezzi che erano su un suo ripiano. */
  protected abstract gone(sold: Written, now: (shelf: number, units: number) => readonly Part[]): void
  /** Qualcosa è cambiato: chi porta la merce ci ripensa. */
  protected changed(): void { this.unload() }

  // ------------------------------------------------------------ i posti

  shelf(where: Where): Shelf {
    const [id, number] = where.split('.').map(Number)
    return this.get(id).shelves[number - 1]
  }
  /** Che cosa c'è in un posto, davvero. */
  there(where: Where): { readonly product: CatalogId | null; readonly units: number } {
    return isDock(where) ? this.dock[Number(where.slice(1))] ?? { product: null, units: 0 } : this.shelf(where)
  }
  protected change(where: Where, product: CatalogId, by: number): void {
    const before = this.there(where), units = before.units + by, now = units === 0 ? null : product
    if (units < 0 || (before.product !== null && before.product !== product)) throw new Error(`nel quaderno ${by} ${product} in ${where}, dove ci sono ${before.units} ${before.product}`)
    if (isDock(where)) this.dock[Number(where.slice(1))] = now === null ? null : { product: now, units }
    else Object.assign(this.shelf(where), { product: now, units })
  }
  /**
   * Una copia del retro com'è adesso, senza un arredo che se ne va. I posti promessi, e quelli di ciò che è in mano, contano come pieni; uno
   * solo per gli stessi pezzi, se tornano da dove sono partiti. Se il loro posto se ne va con l'arredo gliene serve un altro, e uno basta.
   */
  board(without?: Written): Board {
    const racks = this.pieces.filter((piece) => piece !== without && piece.stage === 'ready')
    const board = [
      ...racks.flatMap(({ id, model, shelves }) => MODELS[model].fill.map((number): Slot => ({ where: `${id}.${number}`, ...shelves[number - 1], most: (product) => fitsIn(model, product) }))),
      // il settimo è solo del collo di buste che non aveva posto (ME-113)
      ...this.dock.slice(0, SPOTS).map((spot, index): Slot => ({ where: `d${index}`, label: null, product: spot?.product ?? null, units: spot?.units ?? 0, most: (product) => PRODUCTS[product].crate })),
    ]
    for (const { where, product, units } of [...this.hands.map(({ home, ...rest }) => ({ where: home, ...rest })), ...this.promised(without)]) {
      const slot = board.find((one) => one.where === where)
      if (!slot || units === 0) continue
      slot.product = product
      slot.units += units
    }
    return board
  }

  // ------------------------------------------------------------ ordini e consegne (ME-22…36)

  /** Riempie la copia con ciò che è in viaggio, una consegna dopo l'altra, e dice quanti pezzi di ognuna restano fuori. */
  arrivals(board: Board): readonly number[] {
    return this.deliveries.map(({ goods }) => goods.reduce((left, { product, units }) => left + settle(board, product, units).left, 0))
  }
  /** Il retro come sarà quando tutto è arrivato: per il resto il posto libero è questo (ME-33). */
  after(without?: Written): Board { const board = this.board(without); this.arrivals(board); return board }
  /** ME-33: l'ora della prima consegna che, se il retro fosse così, resterebbe senza un posto che adesso ha. */
  private neededAt(board: Board): number | null {
    const now = this.arrivals(this.board()), then = this.arrivals(board)
    return this.deliveries.find(({ here }, index) => !here && then[index] > now[index])?.arrives ?? null
  }

  /** ME-25: 1,50 € a ordine più 0,50 € a collo. */
  cost(lines: readonly OrderLine[]): number {
    return lines.reduce((total, { product, crates }) => total + crates * (PRODUCTS[product].crate * PRODUCTS[product].cost + 50), 150)
  }
  /** ME-113: se di buste non se ne sono mai pagate, un ordine di un loro collo e nient'altro. */
  lastBags(lines: readonly OrderLine[]): boolean { return !(BAGS in this.bought) && lines.length === 1 && lines[0].product === BAGS && lines[0].crates === 1 }
  /**
   * ME-32: quanti colli di ogni riga ci stanno, uno alla volta nell'ordine in cui sono stati aggiunti. Se di buste non se ne sono mai pagate,
   * un loro collo viene prima di tutti, e non si toglie mai: ogni prova rifà da capo tutto il carrello.
   */
  fitting(lines: readonly OrderLine[]): readonly number[] {
    const bags = BAGS in this.bought ? -1 : lines.findIndex(({ product }) => product === BAGS)
    if (bags >= 0) {
      const kept = lines.map(() => 0)
      for (const its of [bags, ...lines.flatMap(({ crates }, index) => Array.from({ length: index === bags ? crates - 1 : crates }, () => index))]) {
        const more = this.after()
        kept[its]++
        if (lines.some(({ product }, index) => settle(more, product, kept[index] * PRODUCTS[product].crate).left > 0) && !(its === bags && kept[its] === 1)) kept[its]--
      }
      return kept
    }
    let board = this.after()
    return lines.map(({ product, crates }) => {
      for (let fits = 0; ; fits++) {
        const next = board.map((slot) => ({ ...slot }))
        if (fits === crates || settle(next, product, PRODUCTS[product].crate).left > 0) return fits
        board = next
      }
    })
  }
  whyNotOrder(lines: readonly OrderLine[], cost: number): Reason | null {
    const absurd = lines.some(({ product, crates }, index) => !(product in PRODUCTS) || !Number.isInteger(crates) || crates < 1 || lines.findIndex((line) => line.product === product) !== index)
    if (lines.length === 0 || absurd) return { code: 'impossible' }
    const asked = lines.reduce((total, { crates }) => total + crates, 0), fits = this.fitting(lines).reduce((total, crates) => total + crates, 0), total = this.cost(lines)
    if (fits < asked) return { code: 'order.noRoom', crates: asked - fits, fits }
    if (total > this.balance && !this.lastBags(lines)) return { code: 'money.short', missing: total - this.balance }
    return cost === total ? null : { code: 'cost.changed', now: total }
  }
  /** ME-26, ME-29: si paga subito, e ogni prodotto della fase 1 arriva due ore dopo, a un minuto intero. */
  order(id: Id, lines: readonly OrderLine[]): void {
    this.balance -= this.cost(lines)
    const goods = lines.map(({ product, crates }) => ({ product, units: crates * PRODUCTS[product].crate }))
    for (const { product, units } of goods) this.bought[product] = (this.bought[product] ?? 0) + units
    this.deliveries.push({ order: id, arrives: Math.floor((this.now + 120_000) / 1_000) * 1_000, here: false, goods })
    this.changed()
  }
  /** Il camion è allo scarico. */
  protected landed(delivery: Coming): void {
    const day = dayOf(delivery.arrives), together = this.lastAt.get(day) === delivery.arrives, today = (together && this.arrived.get(day)) || { crates: 0, stockroom: 0, dock: 0 }
    today.crates += delivery.goods.reduce((all, { product, units }) => all + units / PRODUCTS[product].crate, 0)
    this.arrived.set(day, today)
    this.lastAt.set(day, delivery.arrives)
    delivery.here = true
    this.unload()
  }
  /**
   * ME-41: i colli scendono uno alla volta, prima nei moduli e poi allo scarico. Uno diviso fra i due conta allo scarico; uno rimasto a metà
   * sul camion conta quando finisce di scendere.
   */
  private countDown(arrives: number, some: Aboard, parts: readonly Part[]): void {
    const { crate } = PRODUCTS[some.product], day = this.lastAt.get(dayOf(arrives)) === arrives ? this.arrived.get(dayOf(arrives)) : undefined
    let inside = sum(parts.filter(({ where }) => !isDock(where))), outside = sum(parts.filter(({ where }) => isDock(where)))
    for (let left = some.units; left > 0 && inside + outside > 0;) {
      const its = left % crate || crate, first = Math.min(its, inside), then = Math.min(its - first, outside)
      inside -= first
      outside -= then
      left -= its
      some.isSplit ||= then > 0
      if (first + then < its) return
      if (day) day[some.isSplit ? 'dock' : 'stockroom']++
      some.isSplit = false
    }
  }
  /** ME-35, ME-36: ciò che è arrivato entra da solo, un prodotto alla volta, prima l'ordine più vecchio. Ciò che non ci sta resta sul camion. */
  protected unload(): void {
    this.clearExtra()
    for (const { arrives, here, goods } of this.deliveries) for (const some of here ? goods : []) {
      const { parts, left: out } = settle(this.board(), some.product, some.units)
      for (const { where, units } of parts) this.change(where, some.product, units)
      const left = out - this.landBags(some.product, out, parts)
      this.countDown(arrives, some, parts)
      some.units = left
    }
    for (const delivery of this.deliveries) delivery.goods = delivery.goods.filter(({ units }) => units > 0)
    this.deliveries.splice(0, this.deliveries.length, ...this.deliveries.filter(({ goods }) => goods.length > 0))
  }

  /** ME-35: se in negozio di buste non ce n'è nemmeno una, un loro collo scende lo stesso, nel settimo posto. Dice quanti pezzi. */
  private landBags(product: CatalogId, out: number, parts: Part[]): number {
    const here = [...this.dock, ...this.pieces.flatMap(({ shelves }) => shelves), ...this.hands]
    if (product !== BAGS || out === 0 || here.some((some) => some?.product === BAGS)) return 0
    const units = out % PRODUCTS[BAGS].crate || PRODUCTS[BAGS].crate, where: Where = `d${SPOTS}`
    this.dock.push({ product, units })
    parts.push({ where, units })
    return units
  }
  /** Il settimo posto sparisce quando è vuoto, e nessuno ha in mano delle buste prese da lì (ME-43, ME-07). */
  protected clearExtra(): void {
    if (this.dock[SPOTS] === null && !this.hands.some(({ home }) => home === `d${SPOTS}`)) this.dock.pop()
  }

  // ------------------------------------------------------------ cartellini (ME-38, ME-42, ME-47)

  whyNotLabel(id: Id, shelves: readonly number[], product: CatalogId | null): Reason | null {
    const why = this.whyNotAssign(id, product)
    if (why || MODELS[this.get(id).model].room === 'S') return why
    const board = this.board()
    for (const slot of board) if (shelves.some((number) => slot.where === `${id}.${number}`)) slot.label = product
    const at = this.neededAt(board)
    return at === null ? null : { code: 'shelf.neededAt', at }
  }
  label(id: Id, shelves: readonly number[], product: CatalogId | null): void {
    for (const number of shelves) this.get(id).shelves[number - 1].label = product
    if (MODELS[this.get(id).model].room === 'S' && this.get(id).shelves.some(({ label }) => label !== null)) this.fresh.delete(id)
    this.changed()
  }

  // ------------------------------------------------------------ vendere un arredo pieno (CO-72, ME-06, ME-07)

  /** Dove va ciò che ha dentro, un prodotto alla volta: prima il posto di ciò che gli è stato preso ed è ancora in mano, poi i ripiani dal primo. */
  private emptied(piece: Written): { readonly board: Board; readonly moves: ReadonlyMap<CatalogId, readonly Part[]>; readonly left: number } {
    const board = this.board(piece), homes = this.hands.filter(({ home }) => home.startsWith(`${piece.id}.`)), moves = new Map<CatalogId, readonly Part[]>()
    let outside = 0
    for (const product of new Set([...homes.map((held) => held.product), ...piece.shelves.flatMap((shelf) => shelf.product ?? [])])) {
      const { parts, left } = settle(board, product, sum(piece.shelves.filter((shelf) => shelf.product === product)) + sum(homes.filter((held) => held.product === product)))
      moves.set(product, parts)
      outside += left
    }
    return { board, moves, left: outside }
  }
  override whyNotSell(id: Id): Reason | null {
    const piece = this.pieces.find((one) => one.id === id)
    if (!piece) return { code: 'gone' }
    if (piece.stage === 'ghost') return { code: 'sell.onTheWay' }
    const { board, left } = this.emptied(piece), at = this.neededAt(board)
    if (left > 0) return { code: 'sell.noRoom', units: left }
    return at === null ? null : { code: 'sell.neededAt', at }
  }
  /** CO-71, SC-62: dove andrà ciò che c'è sui ripiani, prodotto per prodotto. Ciò che è già in mano al proprietario prende i primi posti, e non si conta. */
  leaving(id: Id): readonly { readonly product: CatalogId; readonly stockroom: number; readonly dock: number }[] {
    const piece = this.get(id), { moves } = this.emptied(piece), rows: { product: CatalogId; stockroom: number; dock: number }[] = []
    for (const product of new Set(piece.shelves.flatMap((shelf) => shelf.product ?? []))) {
      const row = { product, stockroom: 0, dock: 0 }
      let held = sum(this.hands.filter((one) => one.product === product && one.home.startsWith(`${id}.`)))
      for (const { where, units } of moves.get(product) ?? []) {
        const its = Math.min(held, units)
        held -= its
        row[isDock(where) ? 'dock' : 'stockroom'] += units - its
      }
      if (row.stockroom + row.dock > 0) rows.push(row)
    }
    return rows
  }
  override sell(id: Id): void {
    const piece = this.get(id), { moves } = this.emptied(piece)
    this.fresh.delete(id)
    this.pieces.splice(this.pieces.indexOf(piece), 1)
    this.balance += MODELS[piece.model].resale
    /** Dei pezzi che erano su un suo ripiano, dove sono finiti: chi chiede per primo ha i primi. */
    const now = new Map<number, Part[]>()
    const some = (from: Part[], units: number): Part[] => {
      let left = units
      return from.flatMap((part) => {
        const its = Math.min(part.units, left)
        part.units -= its
        left -= its
        return its > 0 ? [{ where: part.where, units: its }] : []
      })
    }
    for (const [product, parts] of moves) {
      const rest = parts.map((part) => ({ ...part }))
      some(rest, sum(this.hands.filter((one) => one.product === product && one.home.startsWith(`${id}.`))))
      piece.shelves.forEach((shelf, index) => { if (shelf.product === product) now.set(index + 1, some(rest, shelf.units)) })
      // i primi posti sono di ciò che è in mano: finché non lo posa restano suoi. Negli altri vanno i pezzi che c'erano
      const isHeld = ({ product: held, home }: Held): boolean => held === product && home.startsWith(`${id}.`), homes: Held[] = []
      let held = sum(this.hands.filter(isHeld))
      for (const { where, units } of parts) {
        const some = Math.min(held, units)
        if (some > 0) homes.push({ product, units: some, home: where })
        held -= some
        if (units > some) this.change(where, product, units - some)
      }
      this.hands = this.hands.flatMap((one) => (isHeld(one) ? homes.splice(0) : [one]))
    }
    this.gone(piece, (shelf, units) => some(now.get(shelf) ?? [], units))
    this.pushOwner()
    this.changed()
  }
}
