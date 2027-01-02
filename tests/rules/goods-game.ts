// Una partita di merce a caso, sempre uguale per lo stesso seme: ordini, consegne, cartellini, lavori del proprietario interrotti a metà,
// clienti che comprano, arredi presi, spostati e venduti sotto il suo naso. Regole e quaderno fanno le stesse mosse (two-games.ts).
import type { CatalogId, Facing, Id } from '../../src/shared/basics'
import type { OrderLine, OwnerWork } from '../../src/shared/commands'
import { CHECKOUT, MODELS, PRODUCTS, fitsIn, type Spot, type Written } from './by-hand'
import { dice } from './random-game'
import { TwoGames, type Load } from './two-games'

/**
 * La merce da cui si pesca. Quella che vuole il freddo è una su quattro, com'era con i primi venti prodotti: nel catalogo adesso è una su tredici, e
 * i momenti scomodi dei frighi, che qui si cercano, non capiterebbero quasi più.
 */
const COLD = Object.keys(PRODUCTS).filter((product) => PRODUCTS[product].keeps === 'cold'), products = [...Object.keys(PRODUCTS), ...COLD, ...COLD, ...COLD]
const models = Object.keys(MODELS), RACKS = ['storage-rack-small', 'storage-rack-small', 'cold-storage-rack']
export const WORKS: readonly OwnerWork['kind'][] = ['restock', 'restock', 'restockProduct', 'takeBack', 'store', 'putBack', 'build']

export interface Choices {
  /** I lavori che si danno, e quanto spesso. */
  readonly works?: readonly OwnerWork['kind'][]
  /** Guarda le due partite ogni tanti millesimi di minuto, invece che ogni tanto. */
  readonly every?: number
  readonly customers?: boolean
  /** Con pochi soldi: ogni tanto non bastano. */
  readonly poor?: boolean
  /** Si comincia a giocare alle 22:30: a mezzanotte c'è merce in viaggio, in mano e sul camion. */
  readonly late?: boolean
}

export class GoodsGame extends TwoGames {
  private readonly upTo: (n: number) => number
  private readonly works: readonly OwnerWork['kind'][]
  /** Un negozio su tre ha il retro sempre pieno: ordina tutto ciò che ci sta. */
  private readonly isCrammed: boolean

  constructor(seed: number, private readonly choices: Choices = {}) {
    const upTo = dice(seed)
    super(`seme ${seed}`, seed, choices.poor ? upTo(20) * 25_000 : 1_000_000 + upTo(40) * 100_000)
    this.upTo = upTo
    this.roll = dice(seed + 77)
    this.works = choices.works ?? WORKS
    this.isCrammed = upTo(3) === 0
    // si comincia già con qualche arredo. Una volta su due il magazzino arriva dopo la merce, che quindi è rimasta allo scarico
    for (let some = 2 + upTo(5); some > 0; some--) this.stocked(this.one(models.filter((model) => MODELS[model].room === 'S')))
    if (upTo(2) === 0) { this.goods(); this.pass(120_000, () => 20_000) }
    for (let some = upTo(4); some > 0; some--) this.stocked(this.one(RACKS))
    if (choices.late) this.pass(22 * 60_000 + 30_000 - this.book.now, () => 60_000)
  }

  private one<T>(all: readonly T[]): T { return all[this.upTo(all.length)] }

  // ------------------------------------------------------------ ciò che si guarda sul tablet: un dado a parte, così le mosse restano le stesse

  readonly roll: (n: number) => number
  /** Un carrello qualunque: da uno a quattro prodotti. */
  basket(): readonly OrderLine[] {
    return [...new Set(Array.from({ length: 1 + this.roll(4) }, () => products[this.roll(products.length)]))].map((product) => ({ product, crates: 1 + this.roll(6) }))
  }
  /** Un arredo, e uno dei suoi ripiani o tutti: quelli per cui si preme «Assegna prodotto». */
  choice(): { readonly id: Id; readonly shelves: readonly number[] } | null {
    const { pieces } = this.book, piece = pieces.at(this.roll(Math.max(1, pieces.length)))
    return piece ? { id: piece.id, shelves: this.roll(2) === 0 ? piece.shelves.map((_, index) => index + 1) : [1 + this.roll(piece.shelves.length)] } : null
  }

  play(moves: number): void {
    for (let move = 0; move < moves; move++) {
      if (this.upTo(4) === 0) this.reopen()
      const turn = this.upTo(100)
      if (turn < 26) this.job()
      else if (turn < 38) this.goods()
      else if (turn < 47) this.tag()
      else if (turn < 50) this.go([1 + this.upTo(24), 1 + this.upTo(20)])
      else if (turn < 52) this.stop()
      else if (turn < 55) { const model = this.one(models); this.buy(model, this.spot(model)) }
      else if (turn < 59) this.shift()
      else if (turn < 62) this.away()
      else if (turn < 64) this.stocked(this.one(models))
      else if (turn < 66) this.stocked(this.one(RACKS))
      else if (turn < 71 && this.choices.customers) this.shopper()
      else this.sometime()
    }
  }

  // ------------------------------------------------------------ le mosse

  private some(kind: OwnerWork['kind'], piece: Written | undefined): OwnerWork | null {
    if (kind === 'store' || kind === 'putBack') return { kind }
    if (!piece) return null
    if (kind === 'build') return { kind, furniture: piece.id }
    const all = piece.shelves.map((_, index) => index + 1)
    return kind === 'restock' || kind === 'takeBack' ? { kind, furniture: piece.id, shelves: this.upTo(2) === 0 ? all : [this.one(all)] } : null
  }
  /** La lista dei lavori: uno esce, o cambia posto; più spesso l'ultimo passa davanti a tutti, e quello in corso si interrompe. */
  private shuffle(): void {
    const { length } = this.book.jobs, one = this.upTo(length)
    if (this.upTo(3) === 0) this.drop(one)
    else if (this.upTo(3) > 0) this.sort(length - 1, 0)
    else this.sort(one, this.upTo(4) === 0 ? null : this.upTo(length))
  }
  /** Due volte su tre un lavoro che si può fare, come chi preme solo i pulsanti accesi; se no uno qualunque. */
  private job(): void {
    if (this.book.jobs.length > this.upTo(6)) return this.shuffle()
    const { book } = this, labels = [...new Set(book.pieces.flatMap(({ model, shelves }) => (MODELS[model].room === 'S' ? shelves.flatMap(({ label }) => label ?? []) : [])))]
    const all = (kind: OwnerWork['kind']): readonly OwnerWork[] =>
      (kind === 'restockProduct' ? labels.map((product) => ({ kind, product })) : [undefined, ...book.pieces].flatMap((piece) => this.some(kind, piece) ?? []))
    if (this.upTo(3) > 0) {
      const lit = [...new Set(this.works)].map((kind) => all(kind).filter((work) => book.whyNotWork(work) === null)).filter((some) => some.length > 0)
      if (lit.length > 0) { this.work(this.one(this.one(lit))); return }
    }
    const kind = this.one(this.works), pieces = book.pieces.filter(({ model, stage }) => (kind === 'build' ? stage !== 'ready' : MODELS[model].room === 'S'))
    const work = kind === 'restockProduct' ? { kind, product: this.one(labels.length > 0 && this.upTo(12) > 0 ? labels : products) } as const
      : this.some(kind, pieces.length > 0 && this.upTo(15) > 0 ? this.one(pieces) : book.pieces.at(0))
    if (work) this.work(work)
  }

  private goods(): void {
    const { book, upTo } = this, shown = book.pieces.flatMap(({ shelves }) => shelves.flatMap(({ label }) => label ?? []))
    const some = new Set(Array.from({ length: 1 + upTo(4) }, () => (shown.length > 0 && upTo(3) > 0 ? this.one(shown) : this.one(products))))
    let lines: readonly OrderLine[] = [...some].map((product) => ({ product, crates: 1 + upTo(this.isCrammed || upTo(3) === 0 ? 12 : 4) }))
    if (upTo(30) === 0) lines = this.one([[], [...lines, lines[0]], [{ product: 'niente', crates: 1 }], [{ ...lines[0], crates: 0 }]])
    const known = lines.every(({ product }) => product in PRODUCTS), total = known ? book.cost(lines) : 0
    if (this.order(lines, upTo(25) === 0 ? total + 1 : total)?.code !== 'order.noRoom' || (!this.isCrammed && upTo(3) === 0)) return
    // si accetta l'ordine più piccolo che il tablet propone (ME-32)
    const fits = book.fitting(lines), smaller = lines.map(({ product }, index) => ({ product, crates: fits[index] })).filter(({ crates }) => crates > 0)
    if (smaller.length > 0) this.order(smaller)
  }

  private tag(): void {
    const { book, upTo } = this
    if (book.pieces.length === 0) return
    const { id, model, shelves } = this.one(book.pieces), all = shelves.map((_, index) => index + 1), some = upTo(3) === 0 ? all : [this.one(all)]
    const fitting = products.filter((product) => fitsIn(model, product) > 0)
    const near = [...new Set([...book.deliveries.flatMap(({ goods }) => goods), ...book.dock.flatMap((spot) => spot ?? [])].map(({ product }) => product))].filter((product) => fitsIn(model, product) > 0)
    this.label(id, some, upTo(5) === 0 ? null : near.length > 0 && upTo(3) > 0 ? this.one(near) : upTo(8) > 0 && fitting.length > 0 ? this.one(fitting) : this.one(products))
  }

  private spot(model: CatalogId): Spot {
    const facing = this.upTo(4) as Facing
    return MODELS[model].room === 'S' ? [2 + this.upTo(12), 2 + this.upTo(10), facing] : [14 + this.upTo(7), 2 + this.upTo(5), facing]
  }
  private shift(): void {
    const { book, upTo } = this
    if (book.pieces.length === 0) return
    const { id, model, spot: [col, row, facing] } = this.one(book.pieces)
    this.move(id, upTo(2) === 0 ? [col + upTo(3) - 1, row + upTo(3) - 1, upTo(3) === 0 ? facing : upTo(4) as Facing] : this.spot(model))
  }
  private away(): void { if (this.book.pieces.length > 0) this.sell(this.one(this.book.pieces).id) }
  /** Un arredo già montato, a volte con della merce. */
  private stocked(model: CatalogId): Id | null {
    const { upTo } = this, fitting = products.filter((product) => fitsIn(model, product) > 0), filled = upTo(3) > 0
    const load: Load = filled ? Array.from({ length: MODELS[model].shelves }, () => { const product = this.one(fitting); return { product, units: upTo(3) === 0 ? 0 : upTo(1 + fitsIn(model, product)) } }) : []
    return this.stock(model, this.spot(model), load)
  }
  private shopper(): void {
    const full = this.book.pieces.filter(({ model }) => MODELS[model].room === 'S' && model !== CHECKOUT)
      .flatMap(({ id, shelves }) => shelves.flatMap(({ product, units }, index) => (product === null ? [] : [{ id, shelf: index + 1, units }])))
    if (full.length === 0) return
    const { id, shelf, units } = this.one(full)
    this.customer(id, shelf, 1 + this.upTo(Math.min(units, 6)))
  }

  /** Spesso proprio fino a qualcosa che succede, o a un passo prima; a volte ore intere. */
  private sometime(): void {
    const { book, upTo } = this, gap = (): number => this.one([100, 1_000, 5_000, 20_000])
    const soon = [...book.pieces.filter(({ stage }) => stage === 'ghost').map(({ arrives }) => arrives), ...book.deliveries.filter(({ here }) => !here).map(({ arrives }) => arrives), ...(book.until === null ? [] : [book.until, book.until])]
    const time = soon.length > 0 && upTo(3) === 0 ? Math.max(100, this.one(soon) - book.now - 100 * upTo(2)) : this.one([100 * (1 + upTo(30)), 100 * (1 + upTo(300)), 100 * (1 + upTo(900))])
    this.pass(time, () => this.choices.every ?? gap())
  }
}
