// Una partita di acquisti, spostamenti e vendite a caso, sempre uguale per lo stesso seme. Ogni mossa la fanno sia le regole sia il
// quaderno (by-hand.ts): devono dare la stessa risposta, lo stesso saldo, gli stessi arredi e il proprietario nella stessa casella.
import assert from 'node:assert/strict'
import { advance, apply, pack, unpack, type State } from '../../src/rules'
import { applyDev } from '../../src/rules/commands/dev'
import { ownerOf } from '../../src/rules/people/owner'
import { lot, type CatalogId, type Facing, type Id } from '../../src/shared/basics'
import type { Reason, Reply } from '../../src/shared/reasons'
import { MODELS, Notebook, PRODUCTS, fitsIn, type Spot } from './by-hand'
import { clock, go, inLot, newShop } from './shop'

/** I 38 marciapiedi, le 10 caselle del vialetto e i 4 posti auto (CO-07) hanno i primi 52 numeri; il 53 è del proprietario. */
const YARD = 52
const ids = Object.keys(MODELS), goods = Object.keys(PRODUCTS)

/** Un generatore qualsiasi (mulberry32): quello del gioco serve alle regole. */
export function dice(seed: number): (n: number) => number {
  let at = seed >>> 0
  return (n) => {
    at = (at + 0x6d2b79f5) >>> 0
    let t = at
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4_294_967_296) * n)
  }
}

export class RandomGame {
  state: State
  readonly book: Notebook
  /** Quante volte è successa ogni cosa: una prova che non fa niente passerebbe sempre. */
  readonly tally: Record<string, number> = {}
  private readonly upTo: (n: number) => number
  /** Metà delle partite riempie un angolo solo, dove ci si dà fastidio di continuo. */
  private readonly crowded: boolean
  private what = ''

  constructor(readonly seed: number) {
    this.upTo = dice(seed)
    this.state = newShop({ seed })
    this.crowded = this.upTo(2) === 0
    // una partita su tre ha i 1.500 € veri; le altre di più, così il negozio si riempie
    const more = this.upTo(3) === 0 ? 0 : this.upTo(60) * 100_000
    if (more > 0) applyDev(this.state, { do: 'dev.money', more })
    this.book = new Notebook(150_000 + more)
    this.walk()
  }

  private one<T>(list: readonly T[]): T { return list[this.upTo(list.length)] }
  private readonly count = (what: string): void => { this.tally[what] = (this.tally[what] ?? 0) + 1 }

  play(moves: number): void {
    for (let move = 0; move < moves; move++) {
      const turn = this.upTo(100)
      if (turn < 40) this.buy()
      else if (turn < 60) this.move()
      else if (turn < 74) this.sell()
      else if (turn < 82) this.wait()
      else if (turn < 88) this.stocked()
      else if (turn < 93) for (let times = 0; times < 4; times++) this.assign()
      else if (turn < 97) this.walk()
      else this.reopen()
      this.same(move)
    }
  }

  /** Un posto a caso: quasi sempre nella stanza giusta, a volte in qualunque punto, anche fuori dal lotto. */
  private spot(model: CatalogId): Spot {
    const facing = this.upTo(4) as Facing
    if (this.upTo(8) === 0) return [this.upTo(28) - 1, this.upTo(22) - 1, facing]
    if (this.crowded) return [(MODELS[model].room === 'S' ? 2 : 14) + this.upTo(5), 2 + this.upTo(5), facing]
    return MODELS[model].room === 'S' ? [2 + this.upTo(12), 2 + this.upTo(10), facing] : [14 + this.upTo(7), 2 + this.upTo(5), facing]
  }
  private expect(reply: Reply, why: Reason | null, what: string): boolean {
    this.what = what
    if (why) assert.deepEqual(reply, { ok: false, why }, this.where())
    else assert.ok(reply.ok, `${this.where()}: per il quaderno si può, per le regole ${JSON.stringify(reply)}`)
    this.count(why ? why.code : what.split(' ')[0])
    return why === null
  }
  private where(): string { return `seme ${this.seed}, ${clock(this.state.now)}: ${this.what}` }
  private place([col, row, facing]: Spot) { return { ...lot(col, row), facing } }

  private buy(): void {
    const { state, book } = this, model = this.one(ids), spot = this.spot(model), { price } = MODELS[model]
    const cost = this.upTo(12) === 0 ? price - 1 + 2 * this.upTo(2) : price
    const why = book.why(model, spot) ?? (cost === price ? null : { code: 'cost.changed', now: price } as const)
    const reply = apply(state, { do: 'furniture.buy', model, place: this.place(spot), cost })
    if (this.expect(reply, why, `compra ${model} in ${spot.join(' ')}`) && reply.ok) book.buy(this.newborn(reply.made), model, spot)
  }
  /** Un numero nuovo è sempre più alto di tutti quelli dati finora. */
  private newborn(made: Id | undefined): Id {
    assert.ok(made !== undefined && made > YARD + 1 && this.book.pieces.every(({ id }) => id < made), `${this.where()}: è nato ${made}`)
    return made
  }

  private move(): void {
    const { state, book } = this
    if (book.pieces.length === 0 || this.upTo(12) === 0) {
      const id = this.upTo(2) === 0 ? 1 + this.upTo(YARD) : 90_000
      this.expect(apply(state, { do: 'furniture.move', furniture: id, place: this.place([5, 5, 0]) }), { code: id <= YARD ? 'impossible' : 'gone' }, `sposta ${id}`)
      return
    }
    const { id, model, spot: [col, row, facing] } = this.one(book.pieces)
    // di una casella, girato sul posto, dov'è già, o da tutt'altra parte
    const spot: Spot = this.upTo(2) === 0 ? [col + this.upTo(3) - 1, row + this.upTo(3) - 1, this.upTo(3) === 0 ? facing : this.upTo(4) as Facing] : this.spot(model)
    if (this.expect(apply(state, { do: 'furniture.move', furniture: id, place: this.place(spot) }), book.why(model, spot, id), `sposta ${model} ${id} in ${spot.join(' ')}`)) book.move(id, spot)
  }

  private sell(): void {
    const { state, book } = this
    if (book.pieces.length === 0 || this.upTo(12) === 0) {
      const id = this.upTo(2) === 0 ? 1 + this.upTo(YARD) : 90_000
      this.expect(apply(state, { do: 'furniture.sell', furniture: id, value: 0 }), { code: id <= YARD ? 'impossible' : 'gone' }, `vendi ${id}`)
      return
    }
    const { id, model } = this.one(book.pieces), { resale } = MODELS[model], value = this.upTo(8) === 0 ? resale + 1 : resale
    const why = book.whyNotSell(id) ?? (value === resale ? null : { code: 'cost.changed', now: resale } as const)
    if (!this.expect(apply(state, { do: 'furniture.sell', furniture: id, value }), why, `vendi ${model} ${id}`)) return
    if (book.get(id).shelves.some(({ units }) => units > 0)) this.count('venduto pieno')
    book.sell(id)
  }

  /** Un arredo già montato, con della merce sopra: da solo nella fase 1 non ci si arriva ancora. */
  private stocked(): void {
    const { state, book } = this, model = this.one(ids), spot = this.spot(model), { price, shelves } = MODELS[model]
    const fitting = goods.filter((product) => fitsIn(model, product) > 0)
    const load = fitting.length === 0 ? [] : Array.from({ length: shelves }, () => { const product = this.one(fitting); return { product, units: this.upTo(1 + fitsIn(model, product)) } })
    const cost = load.reduce((sum, { product, units }) => sum + units * PRODUCTS[product].cost, 0)
    // la merce passa un attimo dallo scarico: con i sei posti pieni questo comando di prova non la sa mettere
    if (book.balance < price + cost || !book.dock.includes(null)) return
    const reply = applyDev(state, { do: 'dev.furniture', model, place: this.place(spot), goods: load })
    if (!this.expect(reply, book.why(model, spot), `mette ${model} in ${spot.join(' ')}`) || !reply.ok) return
    const piece = book.buy(this.newborn(reply.made), model, spot, true)
    book.balance -= cost
    load.forEach(({ product, units }, index) => {
      piece.shelves[index] = { label: MODELS[model].room === 'S' ? product : null, product: units > 0 ? product : null, units }
    })
  }
  /** Dei ripiani, o dei moduli, si danno a un prodotto, o si toglie il cartellino (ME-38, ME-47). Quasi sempre l'arredo è pronto; spesso il prodotto lì non ci può stare. */
  private assign(): void {
    const { state, book } = this, ready = book.pieces.filter(({ stage }) => stage === 'ready')
    if (book.pieces.length === 0) return
    const { id, model, shelves } = this.one(ready.length > 0 && this.upTo(8) > 0 ? ready : book.pieces), some = [1 + this.upTo(shelves.length), 1 + this.upTo(shelves.length)]
    const fitting = goods.filter((product) => fitsIn(model, product) > 0), product = this.upTo(4) === 0 ? null : this.one(this.upTo(2) > 0 && fitting.length > 0 ? fitting : goods)
    const reply = apply(state, { do: 'shelf.assign', furniture: id, shelves: some, product })
    if (this.expect(reply, book.whyNotAssign(id, product), `assegna ${product} a ${model} ${id}, ${some.join(' ')}`)) for (const shelf of some) shelves[shelf - 1].label = product
  }

  private wait(): void {
    // a volte proprio fino all'arrivo di un pacco, o a un passo prima
    const next = this.book.pieces.filter(({ stage }) => stage === 'ghost').map(({ arrives }) => arrives - this.book.now)
    const time = next.length > 0 && this.upTo(2) === 0 ? Math.max(100, this.one(next) - 100 * this.upTo(2)) : 100 * (1 + this.upTo(1_800))
    this.what = `aspetta ${time / 1_000} minuti`
    const before = this.book.pieces.filter(({ stage }) => stage === 'ghost').length
    advance(this.state, this.state.now + time)
    this.book.wait(time)
    if (this.book.pieces.filter(({ stage }) => stage === 'ghost').length < before) this.count('arrivi')
  }

  /** Il proprietario cammina fino in fondo. Dove arriva lo dicono le regole: qui conta solo che ci si possa stare. */
  private walk(): void {
    const { state, book } = this, target = [1 + this.upTo(24), 1 + this.upTo(18)] as const
    this.what = `cammina verso ${target.join(' ')}`
    if (!apply(state, go(...target)).ok) return
    while (ownerOf(state).wake !== null) { advance(state, state.now + 100); book.wait(100) }
    book.owner = inLot(ownerOf(state).cell)
    assert.ok(book.canGo(book.owner), `${this.where()}: è finito in ${book.owner.join(' ')}`)
    this.count('cammina')
  }

  private reopen(): void {
    this.what = 'salva e riapre'
    this.state = unpack(JSON.parse(JSON.stringify(pack(this.state))) as ReturnType<typeof pack>)
    this.count('riaperta')
  }

  /** Le due partite sono la stessa. */
  same(move: number): void {
    const { state, book } = this, where = `${this.where()} (mossa ${move})`
    assert.equal(state.money.balance, book.balance, where)
    assert.equal(state.now, book.now, where)
    const seen = state.furniture.slice(YARD).map(({ id, model, number, paid, state: stage, place, shelves }) => {
      assert.equal(place.floor, 0)
      return { id, model, number, paid, stage, spot: [...inLot((place.row - 1) * 120 + place.col - 1), place.facing], shelves }
    })
    assert.deepEqual(seen, book.pieces.map(({ id, model, number, paid, stage, spot, shelves }) => ({ id, model, number, paid, stage, spot, shelves })), where)
    assert.deepEqual(state.dock, book.dock, where)
    assert.deepEqual(inLot(ownerOf(state).cell), book.owner, where)
  }
}
