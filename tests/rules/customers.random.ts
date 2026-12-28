// Clienti veri in un negozio in cui succede di tutto: arredi venduti e spostati mentre ci vanno, ripiani che cambiano prodotto, merce che
// finisce e che arriva, aperture e chiusure a ogni ora, partite salvate e riaperte a metà. Nessuno deve restare fermo per sempre.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PRODUCTS, getProduct } from '../../src/catalog'
import { advance, apply, check, fingerprint, pack, unpack, type State } from '../../src/rules'
import { goToCheckout, isAtCheckout, waitsAt } from '../../src/rules/checkout/line'
import { lineSpots } from '../../src/rules/checkout/spots'
import { openFamily } from '../../src/rules/growth/open'
import { closeNow, openNow, whyNotOpen } from '../../src/rules/hours/opening'
import { isCheckout } from '../../src/rules/plan/kinds'
import { canStand, planOf } from '../../src/rules/plan/plan'
import { roadsTo, stepsFrom } from '../../src/rules/plan/roads'
import type { PersonState } from '../../src/rules/state'
import { setWake } from '../../src/rules/time/wakes'
import { cellNumber, type CatalogId } from '../../src/shared/basics'
import { BusyShop } from './busy'
import { E, S, put } from './placing'
import { at, clock, inLot, newShop } from './shop'
import { toShelf } from './stock'
import { come } from './visits'

/** Quindici ore di gioco l'una. Per farne altre: `FIRST_GAME=8 LAST_GAME=24`. */
const STEPS = 9_000, FIRST = Number(process.env['FIRST_GAME'] ?? 0), LAST = Number(process.env['LAST_GAME'] ?? 8)
const HOUR = 60_000
/** Chi non è in fila cambia qualcosa almeno una volta in tanto tempo: davanti a un ripiano ci sta uno per volta, tre minuti l'uno. */
const LONGEST_STILL = 2 * HOUR
/** Con venticinque persone dentro, e il proprietario che serve solo ogni tanto. */
const LONGEST_CLOSING = 12 * HOUR
const SOLD_NOW: readonly CatalogId[] = PRODUCTS.filter(({ phase }) => phase === 1).map(({ id }) => id)

class CrowdedShop {
  readonly busy: BusyShop
  /** Da quando ognuno è com'è. */
  private readonly since = new Map<number, { readonly at: number; readonly how: string }>()
  private group = 1_000
  readonly seen = new Map<string, number>()

  /** Fino a quando il proprietario sta alla cassa: intanto non gli si dà altro da fare. */
  private serving = 0
  /** La giornata è finita: non si riapre più. */
  private isOver = false

  constructor(readonly state: State, seed: number) {
    this.busy = new BusyShop(state, seed, 0)
    // in una partita su quattro le buste se le portano via, e chi è in fila aspetta finché non ne tornano
    this.busy.leaveBags = seed % 4 !== 3
    const inside = this.busy as unknown as { click: () => void }, click = inside.click.bind(this.busy)
    inside.click = () => { if (state.now >= this.serving) click() }
  }

  private upTo(n: number): number { return (this.busy as unknown as { upTo: (n: number) => number }).upTo(n) }
  private count(what: string): void { this.seen.set(what, (this.seen.get(what) ?? 0) + 1) }

  step(serves = true): void {
    const { state } = this
    this.busy.step()
    if (this.upTo(400) === 0 && !this.isOver) this.turn()
    if (this.upTo(200) === 0) this.reprice()
    if (this.upTo(25) === 0 && state.people.length < 25) this.arrive()
    if (serves && state.now >= this.serving && this.upTo(150) === 0) this.serve()
    this.watch()
  }
  /** Alla fine si chiude, e chi è dentro prima o poi esce: finisce di pagare, o se ne va. Intanto succede ancora di tutto. */
  closeForGood(): void {
    const { state } = this, start = state.now
    this.isOver = true
    if (state.shop.state === 'open') closeNow(state)
    while (state.shop.state !== 'closed') {
      assert.ok(state.now - start < LONGEST_CLOSING, `chiude dalle ${clock(start)}, e dentro c’è ancora ${state.people.filter(({ visit }) => visit).map((person) => describe(state, person)).join(' ')}`)
      this.step()
    }
    this.count('closed')
  }
  /** Si apre o si chiude, a qualunque ora. */
  private turn(): void {
    const { state } = this
    if (state.shop.state === 'open') closeNow(state)
    else if (whyNotOpen(state) === null) openNow(state)
    this.count(state.shop.state)
  }
  /** Un prezzo cambia: di solito intorno al consigliato, ogni tanto da regalo o da pazzi. Chi ha già il pezzo in mano paga quello che ha visto (CL-64). */
  private reprice(): void {
    const { state } = this, product = SOLD_NOW[this.upTo(SOLD_NOW.length)], { price } = getProduct(product), part = this.upTo(5) === 0 ? 1 + this.upTo(100) : 8 + this.upTo(8)
    if (apply(state, { do: 'price.set', product, price: Math.min(10 * price, Math.max(1, Math.round((price * part) / 10))) }).ok) this.count('prezzo')
  }
  /** Oltre a chi viene da solo ce n'è altri, già in giro per il negozio, con una lista qualsiasi: anche doppia, o di ciò che non c'è. `done`: la spesa l'ha già fatta. */
  arrive(done = false): void {
    const { state } = this
    if (state.shop.state !== 'open' && !done) return
    const list = Array.from({ length: 1 + this.upTo(3) }, () => SOLD_NOW[this.upTo(SOLD_NOW.length)])
    const person = come(state, { group: this.group++, list: [...new Set(list)].map((product) => ({ product, units: 1 + this.upTo(2), went: null })) })
    // dove si può stare, e da dove si può uscire: in un buco chiuso fra gli arredi un cliente vero non ci arriva
    const plan = planOf(state), wayIn = roadsTo(plan, plan.doors.filter(({ entrance }) => entrance).flatMap(({ cells }) => cells), 'customers')
    do person.cell = cellNumber(at(1 + this.upTo(24), 1 + this.upTo(20))); while (!canStand(plan, person.cell, 'customers') || stepsFrom(wayIn, person.cell) === null)
    if (done) goToCheckout(state, person)
    else setWake(state, 'person', person, state.now)
  }
  /** Il proprietario va a una cassa qualsiasi, e ci resta fino a un'ora: chi è in fila da un'altra parte cambia cassa. */
  private serve(): void {
    const { state } = this, tills = state.furniture.filter(({ model, state: stage }) => stage === 'ready' && isCheckout(model))
    if (tills.length === 0) return
    // le buste ogni tanto le portano via tutte: qui tornano da sole, se allo scarico c'è un posto per farle passare
    for (const { id, shelves: [{ units }] } of tills) if (units === 0 && state.dock.includes(null)) toShelf(state, id, 1, 'paper-bags', 20)
    if (apply(state, { do: 'owner.work', work: { kind: 'serve', station: tills[this.upTo(tills.length)].id } }).ok) this.serving = state.now + (5 + this.upTo(55)) * 1_000
  }
  private watch(): void {
    const { state, since } = this
    const here = new Set<number>()
    for (const person of state.people) if (person.visit) {
      const { id, cell, visit: { list, taken, leaving }, gesture } = person, how = `${cell} ${list.map(({ went }) => went).join()} ${leaving} ${waitsAt(state, person)}`, last = since.get(id)
      here.add(id)
      if (gesture) this.count(gesture.kind === 'miss' ? gesture.went : gesture.kind)
      if (leaving && taken.length > 0 && person.goods.length === 0 && !last?.how.includes('true')) this.count('paga')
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
  // una partita su due comincia la sera, e passa la mezzanotte
  if (seed % 2 === 0) advance(state, 18 * HOUR)
  openNow(state)
  return new CrowdedShop(state, seed)
}

test('nessun cliente resta fermo per sempre, qualunque cosa succeda intorno', (context) => {
  const seen = new Map<string, number>()
  for (let game = FIRST; game < LAST; game++) {
    const shop = crowdedShop(game + 1)
    for (let step = 0; step < STEPS; step++) {
      shop.step()
      if (step % 20 === 0) assert.deepEqual(check(shop.state), [], `partita ${game + 1}, ${clock(shop.state.now)}`)
    }
    // dove le buste si portano via può non restarne nessuna: chi è in fila allora aspetta, e il negozio non finisce di chiudere (CL-160)
    if (shop.busy.leaveBags) shop.closeForGood()
    assert.deepEqual(check(shop.state), [], `partita ${game + 1}, alla fine`)
    for (const [what, times] of shop.seen) seen.set(what, (seen.get(what) ?? 0) + times)
  }
  context.diagnostic(JSON.stringify(Object.fromEntries(seen)))
  // è successo davvero di tutto: si guarda solo se le partite sono abbastanza
  if (LAST - FIRST >= 8) for (const what of ['pick', 'missing', 'price', 'without', 'prezzo', 'wait', 'paga', 'esce', 'open', 'closing', 'closed']) assert.ok((seen.get(what) ?? 0) > 5, `${what}: ${JSON.stringify([...seen])}`)
})

test('una partita salvata e riaperta in un momento qualsiasi, con i clienti a metà della spesa, va avanti uguale (CL-143)', () => {
  for (let game = FIRST; game < LAST; game++) {
    const shop = crowdedShop(100 + game)
    for (let step = 0; step < 1_500; step++) shop.step()
    const { state } = shop, again = unpack(JSON.parse(JSON.stringify(pack(state))))
    for (let minute = 0; minute < 240; minute++) for (const one of [state, again]) advance(one, one.now + 1_000)
    assert.equal(fingerprint(again), fingerprint(state), `partita ${game + 1}`)
  }
})

test('con la fila piena e nessuno che serve si compra, si monta, si sposta e si vende, e la partita si chiude e si riapre a ogni passo (CL-90, CL-143)', () => {
  let ready = 0, moved = 0, longest = 0
  for (let game = FIRST * 3; game < LAST * 3; game++) {
    const shop = crowdedShop(200 + game)
    for (let more = 0; more < 12; more++) shop.arrive(true)
    for (let step = 0; step < 150; step++) shop.step(false)
    let { state, busy: { seed } } = shop
    for (let step = 0; step < 120; step++) {
      state = unpack(JSON.parse(JSON.stringify(pack(state))))
      const busy = new BusyShop(state, seed, 0), before = spotsTaken(state)
      busy.leaveBags = true
      if (busy.works()) { ready++; if (spotsTaken(state) !== before) moved++ }
      busy.step()
      ;({ seed } = busy)
      if (step % 5 === 0) assert.deepEqual(check(state), [], `partita ${game + 1}, ${clock(state.now)}`)
      longest = Math.max(longest, ...state.lines.map(({ people }) => people.length))
    }
  }
  if (LAST - FIRST >= 8) assert.ok(ready > 300 && moved > 20 && longest > 10, JSON.stringify({ ready, moved, longest }))
})
/** Le caselle di chi è in fila adesso, cassa per cassa. */
const spotsTaken = (state: State): string => JSON.stringify(state.lines.map(({ checkout, people }) => lineSpots(planOf(state)).get(checkout)?.slice(0, people.length)))
