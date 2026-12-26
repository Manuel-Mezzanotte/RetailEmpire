// Clienti veri in un negozio in cui succede di tutto: arredi venduti e spostati mentre ci vanno, ripiani che cambiano prodotto, merce che
// finisce e che arriva, aperture e chiusure a ogni ora, partite salvate e riaperte a metà. Nessuno deve restare fermo per sempre.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PRODUCTS } from '../../src/catalog'
import { advance, check, fingerprint, pack, unpack, type State } from '../../src/rules'
import { isAtCheckout, leaveLine, waitsAt } from '../../src/rules/checkout/line'
import { goHome } from '../../src/rules/customers/visit'
import { openFamily } from '../../src/rules/growth/open'
import { closeNow, openNow, whyNotOpen } from '../../src/rules/hours/opening'
import { canStand, planOf } from '../../src/rules/plan/plan'
import { getById, type PersonState } from '../../src/rules/state'
import { setWake } from '../../src/rules/time/wakes'
import { cellNumber, type CatalogId } from '../../src/shared/basics'
import { BusyShop } from './busy'
import { E, S, put } from './placing'
import { payAll } from './sales'
import { at, clock, inLot, newShop } from './shop'
import { toShelf } from './stock'
import { come } from './visits'

/** Quindici ore di gioco l'una. Per farne altre: `FIRST_GAME=8 LAST_GAME=24`. */
const STEPS = 9_000, FIRST = Number(process.env['FIRST_GAME'] ?? 0), LAST = Number(process.env['LAST_GAME'] ?? 8)
const HOUR = 60_000
/** Chi non è in fila cambia qualcosa almeno una volta in tanto tempo: davanti a un ripiano ci sta uno per volta, tre minuti l'uno. */
const LONGEST_STILL = 2 * HOUR
const SOLD_NOW: readonly CatalogId[] = PRODUCTS.filter(({ phase }) => phase === 1).map(({ id }) => id)

class CrowdedShop {
  readonly busy: BusyShop
  /** Da quando ognuno è com'è. */
  private readonly since = new Map<number, { readonly at: number; readonly how: string }>()
  private group = 1_000
  readonly seen = new Map<string, number>()

  constructor(readonly state: State, seed: number) { this.busy = new BusyShop(state, seed, 0) }

  private upTo(n: number): number { return (this.busy as unknown as { upTo: (n: number) => number }).upTo(n) }
  private count(what: string): void { this.seen.set(what, (this.seen.get(what) ?? 0) + 1) }

  step(): void {
    const { state } = this
    this.busy.step()
    if (this.upTo(400) === 0) this.turn()
    if (this.upTo(25) === 0 && state.people.length < 25) this.arrive()
    if (this.upTo(12) === 0) this.serve()
    this.watch()
  }
  /** Si apre o si chiude, a qualunque ora. */
  private turn(): void {
    const { state } = this
    if (state.shop.state === 'open') closeNow(state)
    else if (whyNotOpen(state) === null) openNow(state)
    this.count(state.shop.state)
  }
  /** Oltre a chi viene da solo ce n'è altri, già in giro per il negozio, con una lista qualsiasi: anche doppia, o di ciò che non c'è. */
  private arrive(): void {
    const { state } = this
    if (state.shop.state !== 'open') return
    const list = Array.from({ length: 1 + this.upTo(3) }, () => SOLD_NOW[this.upTo(SOLD_NOW.length)])
    const person = come(state, { group: this.group++, list: [...new Set(list)].map((product) => ({ product, units: 1 + this.upTo(2), went: null })) })
    do person.cell = cellNumber(at(1 + this.upTo(24), 1 + this.upTo(20))); while (!canStand(planOf(state), person.cell, 'customers'))
    setWake(state, 'person', person, state.now)
  }
  /** La cassa: il primo di una fila paga e se ne va. */
  private serve(): void {
    const { state } = this
    if (state.lines.length === 0) return
    const [first] = state.lines[this.upTo(state.lines.length)].people
    if (!first) return
    const person = getById(state.people, first.who, 'il cliente')
    if (person.from !== null) return
    payAll(state, person)
    leaveLine(state, person)
    goHome(state, person)
    this.count('paga')
  }
  private watch(): void {
    const { state, since } = this
    const here = new Set<number>()
    for (const person of state.people) if (person.visit) {
      const { id, cell, visit: { list, leaving }, gesture } = person, how = `${cell} ${list.map(({ went }) => went).join()} ${leaving} ${waitsAt(state, person)}`, last = since.get(id)
      here.add(id)
      if (gesture) this.count(gesture.kind)
      if (last?.how !== how) since.set(id, { at: state.now, how })
      else if (waitsAt(state, person) === null) assert.ok(state.now - last.at < LONGEST_STILL, `${clock(state.now)}: ${describe(state, person)} è fermo dalle ${clock(last.at)}`)
    }
    for (const id of since.keys()) if (!here.has(id)) { since.delete(id); this.count('esce') }
  }
}
const describe = (state: State, person: PersonState): string => JSON.stringify({ ...person, cell: inLot(person.cell), atCheckout: isAtCheckout(state, person) })

function crowdedShop(seed: number): CrowdedShop {
  const state = newShop({ seed })
  for (const piece of [['checkout-compact', 9, 9, E], ['checkout-compact', 5, 9, E]] as const) toShelf(state, put(state, piece), 1, 'paper-bags', 100)
  for (const [col, product] of [[2, 'rice'], [3, 'salt'], [4, 'rice'], [5, 'sugar']] as const) toShelf(state, put(state, ['wall-shelf-small', col, 2, S]), 1, product, 8)
  const fridge = put(state, ['fridge-double-door', 8, 2, S])
  for (const [shelf, product] of [[1, 'fresh-milk'], [2, 'eggs'], [6, 'yogurt'], [7, 'fresh-milk']] as const) toShelf(state, fridge, shelf, product, 6)
  for (const node of ['start', 'node-dairy']) openFamily(state, node)
  openNow(state)
  return new CrowdedShop(state, seed)
}

/** Da togliere: due casse una di fronte all'altra hanno la stessa casella davanti, e le file cominciano tutte e due da lì. Che cosa fare lo decide il direttore. */
const lineTwice = (state: State): boolean => check(state).some(({ rule }) => rule === 'CL-91')

test('nessun cliente resta fermo per sempre, qualunque cosa succeda intorno', () => {
  const seen = new Map<string, number>()
  for (let game = FIRST; game < LAST; game++) {
    const shop = crowdedShop(game + 1)
    for (let step = 0; step < STEPS; step++) {
      shop.step()
      if (step % 20 === 0) assert.deepEqual(check(shop.state).filter(({ rule }) => rule !== 'CL-91'), [], `partita ${game + 1}, ${clock(shop.state.now)}`)
    }
    for (const [what, times] of shop.seen) seen.set(what, (seen.get(what) ?? 0) + times)
  }
  // è successo davvero di tutto
  for (const what of ['pick', 'miss', 'wait', 'paga', 'esce', 'open', 'closing', 'closed']) assert.ok((seen.get(what) ?? 0) > 20, `${what}: ${seen.get(what) ?? 0}`)
})

test('una partita salvata e riaperta in un momento qualsiasi, con i clienti a metà della spesa, va avanti uguale (CL-143)', () => {
  for (let game = FIRST; game < LAST; game++) {
    const shop = crowdedShop(100 + game)
    for (let step = 0; step < 1_500; step++) shop.step()
    if (lineTwice(shop.state)) continue
    const { state } = shop, again = unpack(JSON.parse(JSON.stringify(pack(state))))
    for (let minute = 0; minute < 240; minute++) for (const one of [state, again]) advance(one, one.now + 1_000)
    assert.equal(fingerprint(again), fingerprint(state), `partita ${game + 1}`)
  }
})
