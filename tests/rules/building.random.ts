// Un negozio che si costruisce a caso mentre ci si lavora dentro: porzioni in più e in meno, stanze divise, unite e cambiate, pezzi di muro di ogni
// tipo, con arredi che arrivano e clienti in giro. Un quaderno a parte tiene che cosa è edificio, che cosa si è pagato e dove sono i muri, e a ogni
// lavoro rifà da sé conti e stanze (CO-23, 24, 25, 26, 27, 28, 30, 34, 35).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, apply, check, fingerprint, pack, snapshot, takeFrame, unpack, type State } from '../../src/rules'
import { applyDev } from '../../src/rules/commands/dev'
import { openNow } from '../../src/rules/hours/opening'
import { applyToPlan, checkGrow, checkShrink, checkWall, planFrom, type PlanCopy } from '../../src/rules/placement'
import { planOf } from '../../src/rules/plan/plan'
import { cellNumber, type CatalogId, type Cell, type Edge, type Portion } from '../../src/shared/basics'
import type { Command, IndoorUse } from '../../src/shared/commands'
import { BusyShop } from './busy'
import { clock, newShop } from './shop'
import { backOf } from './wall-prices'

/** Per farne altre: `FIRST_GAME=6 LAST_GAME=24`. */
const STEPS = 2_500, FIRST = Number(process.env['FIRST_GAME'] ?? 0), LAST = Number(process.env['LAST_GAME'] ?? 6)
const PRICES: Readonly<Record<CatalogId, number>> = {
  'structure-wall': 0, 'structure-wall-with-window': 8_000, 'structure-wall-with-large-window': 20_000, 'structure-window': 15_000, 'structure-door': 40_000,
  'structure-partition': 6_000, 'structure-interior-door': 14_000,
}
const OUTER = ['structure-wall', 'structure-wall-with-window', 'structure-wall-with-large-window', 'structure-window', 'structure-door']
const WIDE = ['structure-wall-with-large-window', 'structure-door']

type Spot = readonly [col: number, row: number]
const key = (...parts: readonly unknown[]): string => parts.join(' ')
const nameOf = ({ col, row, side }: Edge): string => key(col, row, side)
/** I quattro lati di una casella: il bordo, e la casella di là. */
const around = ([col, row]: Spot): readonly (readonly [edge: string, next: Spot])[] =>
  [[key(col, row, 'north'), [col, row - 1]], [key(col, row, 'west'), [col - 1, row]], [key(col, row + 1, 'north'), [col, row + 1]], [key(col + 1, row, 'west'), [col + 1, row]]]
const edgesOf = (edge: Edge, piece: CatalogId): readonly string[] =>
  (WIDE.includes(piece) ? [0, 1] : [0]).map((i) => (edge.side === 'north' ? key(edge.col + i, edge.row, 'north') : key(edge.col, edge.row + i, 'west')))

class Notebook {
  /** Ogni casella di edificio, e quanto si è pagata. */
  readonly cells = new Map<string, number>()
  /** Ogni pezzo di muro, dal bordo in cui comincia. */
  paid = new Map<string, number>()
  readonly seen = new Map<string, number>()
  readonly busy: BusyShop
  copy: PlanCopy
  constructor(public state: State, seed: number) {
    this.busy = new BusyShop(state, seed, 0)
    this.copy = planFrom(snapshot(state))
    takeFrame(state)
    for (const spot of this.indoors()) this.cells.set(key(...spot), 0)
  }
  upTo(n: number): number { return (this.busy as unknown as { upTo: (n: number) => number }).upTo(n) }
  one<T>(list: readonly T[]): T { return list[this.upTo(list.length)] }
  count(what: string): void { this.seen.set(what, (this.seen.get(what) ?? 0) + 1) }

  /** Le caselle dell'edificio, lette dallo stato a mano: i tratti di ogni stanza, tranne lo scarico. */
  indoors(): readonly Spot[] {
    return this.state.plan.rooms.flatMap(({ use, cells }) => (use === 'dock' ? [] : cells.flatMap((first, i) => (i % 2 === 1 ? [] : Array.from({ length: cells[i + 1] }, (_, n): Spot => [((first + n) % 120) + 1, Math.floor((first + n) / 120) + 1])))))
  }
  /** I muri e le stanze sono quelli che ci vogliono, contati da capo. */
  watch(): void {
    const { rooms, pieces } = this.state.plan, room = new Map<string, number>(), walls = new Map<string, CatalogId>()
    rooms.forEach(({ use, cells }, index) => { if (use !== 'dock') cells.forEach((first, i) => { if (i % 2 === 0) for (let n = 0; n < cells[i + 1]; n++) room.set(key(((first + n) % 120) + 1, Math.floor((first + n) / 120) + 1), index + 1) }) })
    for (const { edge, piece } of pieces) for (const name of edgesOf(edge, piece)) { assert.ok(!walls.has(name), `due pezzi in ${name}`); walls.set(name, piece) }
    assert.deepEqual([...room.keys()].sort(), [...this.cells.keys()].sort(), 'le caselle dell’edificio')
    const used = new Set<string>()
    for (const name of room.keys()) {
      const spot = name.split(' ').map(Number) as unknown as Spot
      for (const [edge, next] of around(spot)) {
        const wall = walls.get(edge), other = room.get(key(...next))
        if (wall) used.add(edge)
        // verso l'esterno un pezzo da muro esterno, dentro uno di dentro; fra due stanze sempre, nella stessa anche niente
        if (other === undefined) assert.ok(wall && OUTER.includes(wall), `${edge}: verso l’esterno c’è ${wall}`)
        else if (wall) assert.ok(!OUTER.includes(wall), `${edge}: dentro c’è ${wall}`)
        else assert.equal(room.get(name), other, `${edge}: un varco fra due stanze`)
      }
    }
    assert.deepEqual([...walls.keys()].filter((edge) => !used.has(edge)), [], 'muri che non toccano l’edificio')
    // ogni stanza è un pezzo solo, senza passare da un muro; e tutto l'edificio anche
    const reach = (isOpen: (edge: string) => boolean, from: string): number => {
      const reached = new Set([from])
      for (const name of reached) for (const [edge, next] of around(name.split(' ').map(Number) as unknown as Spot)) if (room.has(key(...next)) && isOpen(edge)) reached.add(key(...next))
      return reached.size
    }
    const first = new Map<number, string>(), size = new Map<number, number>()
    for (const [name, number] of room) { if (!first.has(number)) first.set(number, name); size.set(number, (size.get(number) ?? 0) + 1) }
    for (const [number, name] of first) assert.equal(reach((edge) => !walls.has(edge), name), size.get(number), `la stanza ${number} è in due parti`)
    assert.equal(reach(() => true, [...room.keys()][0]), room.size, 'l’edificio è in due parti')
    assert.ok(pieces.every(({ edge, paid }) => paid === (this.paid.get(nameOf(edge)) ?? 0)), 'quanto si è pagato ogni pezzo')
    for (const change of takeFrame(this.state).changes) applyToPlan(this.copy, change)
  }

  /** Un comando: se passa il saldo è cambiato di quanto dice il quaderno, se no non è cambiato niente. */
  does(what: string, command: Command, change: number): boolean {
    const { balance } = this.state.money, before = fingerprint(this.state), reply = apply(this.state, command)
    if (!reply.ok) {
      assert.equal(fingerprint(this.state), before, what)
      // una cifra sbagliata è un errore del quaderno, o delle regole
      assert.notEqual(reply.why.code, 'cost.changed', `${what}: ${JSON.stringify([command, reply.why])}`)
      this.count(`${what}: ${reply.why.code}`)
      return false
    }
    assert.equal(this.state.money.balance, balance + change, what)
    this.count(what)
    return true
  }

  build(): void {
    const { state } = this, [col, row] = this.one(this.indoors()), portion = this.one<Portion>([1, 1, 3, 3, 6]), what = this.upTo(10)
    const corner: Spot = [col - this.upTo(portion + 1), row - this.upTo(portion + 1)], cell: Cell = { col: corner[0], row: corner[1], floor: 0 }
    const spots = Array.from({ length: portion * portion }, (_, i): Spot => [corner[0] + (i % portion), corner[1] + Math.floor(i / portion)])
    if (what < 4) this.grow(portion, cell, spots)
    else if (what < 6) this.shrink(portion, cell, spots)
    else if (what === 6) {
      const room = 1 + this.upTo(state.plan.rooms.length), use = this.one<IndoorUse>(['sales', 'back'])
      if (this.does('cambia uso', { do: 'room.use', room, use }, 0)) assert.equal(state.plan.rooms[room - 1].use, use)
    } else this.wall()
    this.watch()
  }
  private grow(portion: Portion, cell: Cell, spots: readonly Spot[]): void {
    const { state } = this, fresh = spots.filter((spot) => !this.cells.has(key(...spot))), cost = fresh.length * 2_500
    const room = this.upTo(4) === 0 ? this.one<IndoorUse>(['sales', 'back']) : 1 + this.upTo(state.plan.rooms.length), many = state.plan.rooms.length
    // la vista risponde come le regole, sulla sua copia
    assert.deepEqual(checkGrow(this.copy, { portion, room }, cell, state.money.balance), checkGrow(planOf(state), { portion, room }, cell, state.money.balance))
    if (!this.does('cresce', { do: 'building.grow', portion, at: cell, room, cost, value: 0 }, 0 - cost)) return
    for (const spot of fresh) this.cells.set(key(...spot), 2_500)
    assert.equal(state.plan.rooms.length, typeof room === 'string' ? many + 1 : many)
    const at = cellNumber({ col: fresh[0][0], row: fresh[0][1], floor: 0 }), number = planOf(state).rooms[at]
    if (typeof room === 'string') assert.deepEqual([number, state.plan.rooms[number - 1].use], [many + 1, room])
    else assert.equal(number, room)
  }
  private shrink(portion: Portion, cell: Cell, spots: readonly Spot[]): void {
    const { state, paid } = this, gone = spots.filter((spot) => this.cells.has(key(...spot))), edges = new Set(gone.flatMap((spot) => around(spot).map(([edge]) => edge)))
    const back = gone.reduce((sum, spot) => sum + backOf(this.cells.get(key(...spot))!), 0) + [...edges].reduce((sum, edge) => sum + backOf(paid.get(edge) ?? 0), 0)
    assert.deepEqual(checkShrink(this.copy, portion, cell), checkShrink(planOf(state), portion, cell))
    if (!this.does('si stringe', { do: 'building.shrink', portion, at: cell, value: back }, back)) return
    for (const spot of gone) this.cells.delete(key(...spot))
    for (const edge of edges) paid.delete(edge)
  }
  /** Un pezzo si mette, si sposta o si demolisce; se così una sala e un retro si uniscono si sceglie a caso. */
  private wall(): void {
    const { state, paid } = this, { pieces } = state.plan, what = this.upTo(3), becomes = this.one<IndoorUse>(['sales', 'back'])
    const [col, row] = this.one(this.indoors()), to: Edge = { col: col + this.upTo(2), row: row + this.upTo(2), floor: 0, side: this.one(['north', 'west'] as const) }
    /** Quanto torna dei pezzi che stanno su quei bordi; e non ci sono più. */
    const cover = (edges: readonly string[], but?: Edge): readonly Edge[] => state.plan.pieces.filter((old) => (!but || nameOf(old.edge) !== nameOf(but)) && edgesOf(old.edge, old.piece).some((edge) => edges.includes(edge))).map(({ edge }) => edge)
    const worth = (edges: readonly Edge[]): number => edges.reduce((sum, edge) => sum + backOf(paid.get(nameOf(edge)) ?? 0), 0)
    if (what === 0) {
      const piece = this.one(Object.keys(PRICES)), covered = cover(edgesOf(to, piece)), back = worth(covered)
      assert.deepEqual(checkWall(this.copy, { piece }, to, state.money.balance), checkWall(planOf(state), { piece }, to, state.money.balance))
      if (!this.does(`mette ${OUTER.includes(piece) ? 'fuori' : 'dentro'}`, { do: 'wall.put', piece, at: to, cost: PRICES[piece], value: back }, back - PRICES[piece])) return
      for (const edge of covered) paid.delete(nameOf(edge))
      if (PRICES[piece] > 0) paid.set(nameOf(to), PRICES[piece])
      return
    }
    const { edge, piece } = this.one(pieces.filter((old) => old.piece !== 'structure-wall')), price = paid.get(nameOf(edge)) ?? 0
    if (what === 1) {
      if (this.does('demolisce', { do: 'wall.remove', at: edge, value: backOf(price), becomes }, backOf(price))) paid.delete(nameOf(edge))
      return
    }
    const covered = cover(edgesOf(to, piece), edge), back = worth(covered)
    if (!this.does('sposta', { do: 'wall.move', from: edge, to, becomes }, back)) return
    for (const old of [...covered, edge]) paid.delete(nameOf(old))
    if (price > 0) paid.set(nameOf(to), price)
  }
}

test('CO-23, CO-24, CO-25, CO-26, CO-27, CO-28, CO-30, CO-34 e CO-35: costruendo a caso con la gente dentro, muri, stanze e conti sono sempre quelli del quaderno, e la vista risponde come le regole', (context) => {
  const seen = new Map<string, number>()
  for (let game = FIRST; game < LAST; game++) {
    const state = newShop({ seed: game + 1 })
    applyDev(state, { do: 'dev.money', more: 50_000_000 })
    // una partita su due comincia con due terreni in più: lì c'è posto
    if (game % 2 === 0) for (const [lot, cost] of [[1, 300_000], [4, 1_000_000]] as const) assert.ok(apply(state, { do: 'lot.buy', lot, cost }).ok)
    openNow(state)
    const book = new Notebook(state, game + 1)
    for (let step = 0; step < STEPS; step++) {
      // di solito un arredo, un prodotto o un incarico; una volta su tre un lavoro
      if (book.upTo(3) === 0) book.build()
      else { book.busy.step(); book.watch() }
      if (step % 25 === 0) assert.deepEqual(check(state), [], `partita ${game + 1}, passo ${step}, ${clock(state.now)}`)
      if (step % 250 === 0) assert.equal(fingerprint(unpack(JSON.parse(JSON.stringify(pack(state))) as ReturnType<typeof pack>)), fingerprint(state))
    }
    advance(state, state.now + 60_000)
    assert.deepEqual(check(state), [], `partita ${game + 1}, un’ora dopo`)
    for (const [what, times] of book.seen) seen.set(what, (seen.get(what) ?? 0) + times)
  }
  context.diagnostic(JSON.stringify(Object.fromEntries([...seen].sort())))
  const enough = ['cresce', 'si stringe', 'cambia uso', 'mette fuori', 'mette dentro', 'demolisce', 'sposta', 'cresce: room.apart', 'cresce: wall.first', 'si stringe: building.notEmpty', 'si stringe: building.splits']
  if (LAST - FIRST >= 6) for (const what of enough) assert.ok((seen.get(what) ?? 0) > 5, `${what}: ${JSON.stringify([...seen])}`)
})
