// Ordini a caso. Ogni conto delle regole si confronta con lo stesso fatto nel modo più semplice e più lento: un pezzo alla volta, e un
// collo alla volta rifacendo tutto da capo (ME-30…32, ME-36, ME-40). Il carrello lo dice prima (ME-28), il comando fa lo stesso, e ciò che
// si è pagato, quando arriva, trova sempre posto.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, apply, check, readPage, type State } from '../../src/rules'
import { applyDev } from '../../src/rules/commands/dev'
import { boardAfterArrivals, neededAt } from '../../src/rules/goods/incoming'
import { moveUnits, unitsOf, type Where } from '../../src/rules/goods/move'
import { boardOf, type Board } from '../../src/rules/goods/stow'
import { ownerOf } from '../../src/rules/people/owner'
import { enter as enterShop } from '../../src/rules/people/people'
import { contentsOf } from '../../src/rules/goods/stay'
import { getById, type Part, type Stay, type Trip } from '../../src/rules/state'
import { setWake } from '../../src/rules/time/wakes'
import { cellNumber, type CatalogId } from '../../src/shared/basics'
import type { OrderLine } from '../../src/shared/commands'
import type { CartPage } from '../../src/shared/pages/cart'
import { MODELS, PRODUCTS, fitsIn } from './by-hand'
import { standAt } from './errands'
import { put, S } from './placing'
import { payAll } from './sales'
import { at, clock, newShop } from './shop'
import { onTheWay, toDock, toShelf } from './stock'

const GAMES = 400, MOVES = 40
/** Pochi prodotti, così capita spesso che due posti ne abbiano uno uguale, e che qualcosa arrivi mentre lui lavora. */
const ids = ['rice', 'vinegar', 'salt', 'fresh-milk', 'yogurt', 'butter', 'paper-bags']

/** Un modulo o un posto dello scarico, copiato dal negozio. */
interface Slot { readonly place: Stay; readonly dock: boolean; readonly label: CatalogId | null; readonly most: (product: CatalogId) => number; product: CatalogId | null; units: number }
function slotsOf({ furniture, dock, people }: State): Slot[] {
  /** Finché la merce è in mano, il posto da cui è partita resta occupato (ME-07). */
  const away = (isThere: (home: Stay) => boolean): readonly { product: CatalogId; units: number }[] => people.flatMap(({ goods }) => goods.filter(({ home }) => home && isThere(home)))
  const slot = (its: Pick<Slot, 'place' | 'label' | 'most'>, product: CatalogId | null, units: number, gone: ReturnType<typeof away>): Slot =>
    ({ ...its, dock: its.place.at === 'atDock', product: product ?? gone[0]?.product ?? null, units: gone.reduce((sum, stack) => sum + stack.units, units) })
  return [
    ...furniture.filter(({ state }) => state === 'ready').flatMap(({ id, model, shelves }) => (MODELS[model]?.fill ?? []).map((number) => {
      const { label, product, units } = shelves[number - 1]
      return slot({ place: { at: 'inStockroom', furniture: id, shelf: number }, label, most: (one) => fitsIn(model, one) }, product, units, away((home) => home.at !== 'atDock' && home.furniture === id && home.shelf === number))
    })),
    ...dock.map((spot, crate) => slot({ place: { at: 'atDock', crate }, label: null, most: (one) => PRODUCTS[one].crate }, spot?.product ?? null, spot?.units ?? 0, away((home) => home.at === 'atDock' && home.crate === crate))),
  ]
}
const isExtra = ({ place }: Slot): boolean => place.at === 'atDock' && place.crate > 5
/** Un pezzo che entra sceglie il suo posto, guardandoli tutti da capo (ME-40). Se non c'è, `null`. */
function enter(slots: readonly Slot[], product: CatalogId): Slot | null {
  const open = slots.filter((slot) => (slot.product === null || slot.product === product) && slot.units < slot.most(product))
  // nel settimo posto non ci entra da sé niente: è del collo di buste che non aveva posto (ME-113)
  const racks = open.filter(({ dock }) => !dock), dock = open.filter((slot) => slot.dock && !isExtra(slot))
  const spot = racks.find(({ label }) => label === product) ?? racks.find((one) => one.label === null && one.product === product)
    ?? racks.find((one) => one.label === null && one.product === null) ?? dock.find((one) => one.product === product) ?? dock[0]
  if (!spot) return null
  spot.product = product
  spot.units++
  return spot
}
type Pile = readonly [product: CatalogId, units: number]
/** Quanti pezzi restano fuori, un prodotto dopo l'altro. */
function outside(slots: readonly Slot[], piles: readonly Pile[]): number {
  let left = 0
  for (const [product, units] of piles) for (let unit = 0; unit < units; unit++) if (!enter(slots, product)) left++
  return left
}
/** Ciò che è in viaggio, dal primo che arriva; a pari minuto, dall'ordine più vecchio. */
const coming = ({ deliveries }: State): Pile[] =>
  deliveries.toSorted((a, b) => a.arrives - b.arrives || a.id - b.id).flatMap(({ goods }) => goods.map(({ product, units }) => [product, units] as const))
/** ME-32: un collo alla volta, nell'ordine del carrello; se di buste non ce n'è, un loro collo prima di tutti, e sempre. Nella fase 1 ci mettono tutti due ore: un ordine nuovo arriva sempre per ultimo. */
function proposal(state: State, lines: readonly OrderLine[]): OrderLine[] {
  const crates = lines.flatMap((line) => Array.from({ length: line.crates }, () => line.product)), first = hasBags(state) ? -1 : crates.indexOf('paper-bags')
  // un collo di buste in viaggio può non avere un posto già adesso: non è colpa di quest'ordine (ME-113)
  const stuck = outside(slotsOf(state), coming(state))
  let kept: CatalogId[] = first < 0 ? [] : ['paper-bags']
  for (const product of first < 0 ? crates : crates.toSpliced(first, 1)) {
    // si contano sempre nell'ordine del carrello, com'è quello che poi si paga
    const more = [...kept, product].sort((a, b) => crates.indexOf(a) - crates.indexOf(b))
    if (outside(slotsOf(state), [...coming(state), ...more.map((one) => [one, PRODUCTS[one].crate] as const)]) === stuck) kept = more
  }
  return lines.map(({ product }) => ({ product, crates: kept.filter((one) => one === product).length })).filter((line) => line.crates > 0)
}
/** Se da qualche parte c'è una busta: in viaggio, allo scarico, su un ripiano o in mano a qualcuno. */
const hasBags = ({ deliveries, dock, furniture, people }: State): boolean =>
  [...deliveries.flatMap(({ goods }) => goods), ...dock, ...furniture.flatMap(({ shelves }) => shelves), ...people.flatMap(({ goods }) => goods)].some((stack) => stack?.product === 'paper-bags')
/** Se un prodotto è fermo in negozio, o in mano a qualcuno: quello in viaggio non conta. */
const isStill = (state: State, product: CatalogId): boolean => [...slotsOf(state), ...state.furniture.flatMap(({ shelves }) => shelves), ...state.people.flatMap(({ goods }) => goods)].some((one) => one.product === product)
/** Quanti colli di un ordine che ci sta finiranno in magazzino e quanti allo scarico: chi ha anche un pezzo solo fuori conta lì (ME-41). */
function placesOf(state: State, lines: readonly OrderLine[]): [stockroom: number, dock: number] {
  const slots = slotsOf(state)
  outside(slots, coming(state))
  let all = 0, dock = 0
  for (const { product, crates } of lines) {
    let units = 0
    for (let unit = 0; unit < crates * PRODUCTS[product].crate; unit++) if (enter(slots, product)?.dock ?? true) units++
    dock += Math.ceil(units / PRODUCTS[product].crate)
    all += crates
  }
  return [all - dock, dock]
}
const seenBy = (board: readonly Pick<Slot, 'product' | 'units'>[]) => board.map(({ product, units }) => (units === 0 ? null : [product, units]))

test('ordini a caso: il preventivo è quello fatto un collo alla volta, la merce finisce dove dice ME-40, e ciò che si è pagato trova sempre posto', (context) => {
  const all: Record<string, number> = {}, count = (what: string, times = 1): void => { all[what] = (all[what] ?? 0) + times }
  for (let seed = 1; seed <= GAMES; seed++) {
    let dice = seed
    const upTo = (n: number): number => { dice = (Math.imul(dice, 1_103_515_245) + 12_345) >>> 0; return Math.floor((dice / 4_294_967_296) * n) }
    const one = <T>(list: readonly T[]): T => list[upTo(list.length)]
    const state = newShop({ seed }), racks = upTo(6)
    applyDev(state, { do: 'dev.money', more: 100_000_000 })
    for (let rack = 0; rack < racks; rack++) put(state, [upTo(3) === 0 && rack < 5 ? 'cold-storage-rack' : 'storage-rack-small', 14 + rack, 2 + 2 * (rack % 2), S])
    for (const piece of [['wall-shelf-large', 2, 2, S], ['fridge-double-door', 5, 2, S], ['checkout-compact', 9, 9, S]] as const) put(state, piece)
    const customer = enterShop(state, { kind: 'customer', look: 1, wardrobe: 1, cell: cellNumber(at(6, 8)), facing: S })
    setWake(state, 'person', customer, 1e12)
    const where = (move: number): string => `seme ${seed}, mossa ${move}, ${clock(state.now)}`
    const modules = state.furniture.filter(({ model }) => MODELS[model]?.fill.length > 0)

    const buy = (move: number): void => {
      const lines = [...new Set(Array.from({ length: 1 + upTo(4) }, () => one(ids)))].map((product) => ({ product, crates: 1 + upTo(upTo(3) === 0 ? 30 : 4) }))
      const byHand = proposal(state, lines), sum = (some: readonly OrderLine[]): number => some.reduce((all, { crates }) => all + crates, 0), over = sum(lines) - sum(byHand)
      const cost = lines.reduce((total, { product, crates }) => total + crates * (PRODUCTS[product].crate * PRODUCTS[product].cost + 50), 150)
      const page = readPage(state, { page: 'cart', cart: lines }) as CartPage, noRoom = over > 0 ? { code: 'order.noRoom', crates: over, fits: sum(byHand) } : null
      assert.deepEqual([page.can.pay, page.smaller, page.total, page.after], [noRoom, noRoom && byHand, cost, state.money.balance - cost], where(move))
      assert.deepEqual([page.stockroom, page.dock], placesOf(state, byHand), where(move))
      const reply = apply(state, { do: 'goods.order', lines, cost })
      if (over > 0) assert.deepEqual(reply, { ok: false, why: noRoom }, where(move))
      else assert.ok(reply.ok, `${where(move)}: ${JSON.stringify(reply)}`)
      count(over > 0 ? 'non ci sta' : 'ordine')
      if (over === 0 || byHand.length === 0) return
      // il carrello più piccolo passa sempre
      const less = byHand.reduce((total, { product, crates }) => total + crates * (PRODUCTS[product].crate * PRODUCTS[product].cost + 50), 150)
      assert.ok(apply(state, { do: 'goods.order', lines: byHand, cost: less }).ok, where(move))
      count('ordine più piccolo')
    }
    /** Avanti fino alla prossima consegna: ogni pezzo deve finire dove lo mette `enter`. */
    const arrive = (move: number): void => {
      const next = Math.min(...state.deliveries.map(({ arrives }) => arrives))
      if (next === Infinity) return
      const slots = slotsOf(state), piles = state.deliveries.filter(({ arrives }) => arrives === next).flatMap(({ goods }) => goods.map(({ product, units }) => [product, units] as const))
      // resta fuori solo il collo di buste ordinato quando non ce n'erano più: va nel settimo posto (ME-35, ME-113)
      const out = piles.flatMap((pile) => { const units = outside(slots, [pile]); return units > 0 ? [[pile[0], units]] : [] })
      if (out.length > 0) assert.deepEqual([out, isStill(state, 'paper-bags')], [[['paper-bags', 100]], false], where(move))
      advance(state, next)
      assert.deepEqual(seenBy(slotsOf(state)), [...seenBy(slots), ...out], where(move))
      if (out.length > 0) count('settimo posto')
      count('consegna')
    }
    /** Un modulo cambia prodotto, o torna libero, se alla merce in viaggio non toglie il posto (ME-33). */
    const assign = (move: number): void => {
      // chi non ha un posto già adesso non lo perde
      if (modules.length === 0 || outside(slotsOf(state), coming(state)) > 0) return
      const { model, shelves } = one(modules), shelf = one(shelves), was = shelf.label
      shelf.label = upTo(3) === 0 ? null : one(ids.filter((product) => fitsIn(model, product) > 0))
      const board: Board = boardOf(state), fits = outside(slotsOf(state), coming(state)) === 0
      shelf.label = was
      assert.equal(neededAt(state, board) === null, fits, where(move))
      count(fits ? 'assegna' : 'serve a una consegna')
      if (fits) shelf.label = board.find(({ to }) => to.at === 'inStockroom' && getShelf(state, to) === shelf)!.label
    }
    /** Il proprietario prende in mano dei pezzi, da un modulo o dallo scarico: non si libera ancora niente (ME-07). */
    const take = (): void => {
      const full: { where: Where; product: CatalogId; units: number }[] = [
        ...state.dock.flatMap((spot, crate) => (spot ? [{ where: { at: 'atDock', crate } as const, ...spot }] : [])),
        ...modules.flatMap(({ id, shelves }) => shelves.flatMap(({ product, units }, index) => (product === null ? [] : [{ where: { at: 'inStockroom', furniture: id, shelf: index + 1 } as const, product, units }]))),
      ]
      if (full.length === 0) return
      const { where: from, product, units: held } = one(full)
      moveUnits(state, { product, units: upTo(2) === 0 ? held : 1 + upTo(held), from, to: { at: 'carried', person: ownerOf(state).id } })
      count('prende')
    }
    /**
     * Ciò che ha in mano va in sala, un ripiano pieno alla volta, e si vende: il posto da cui era partito torna libero. Ogni tanto così la merce
     * in viaggio si sistemerebbe in un altro modo, e non ci starebbe più: è il caso raro di ME-35, che ha le sue prove in deliveries.test.ts.
     * Qui si conta e si lascia stare.
     */
    const sell = (): void => {
      const all = (shop: State): void => {
        for (const { product, units } of ownerOf(shop).goods.slice()) {
          const { id, model } = shop.furniture.find((piece) => MODELS[piece.model]?.fill.length === 0 && fitsIn(piece.model, product) > 0)!
          for (let left = units; left > 0; left -= fitsIn(model, product)) {
            const path: readonly Where[] = [{ at: 'carried', person: ownerOf(shop).id }, { at: 'onShelf', furniture: id, shelf: 1 }, { at: 'withCustomer', person: customer.id }]
            for (const [step, to] of path.slice(1).entries()) moveUnits(shop, { product, units: Math.min(left, fitsIn(model, product)), from: path[step], to })
            payAll(shop, getById(shop.people, customer.id, 'il cliente'))
          }
        }
      }
      if (ownerOf(state).goods.length === 0) return
      const after = structuredClone(state)
      all(after)
      if (outside(slotsOf(after), coming(after)) > 0) return count('si sistemerebbe in un altro modo')
      all(state)
      count('vende')
    }
    for (let move = 0; move < MOVES; move++) {
      const turn = upTo(10)
      if (turn < 4) buy(move)
      else if (turn < 6) arrive(move)
      else if (turn < 7) assign(move)
      else if (turn < 9) { take(); if (upTo(3) > 0) sell() }
      else advance(state, state.now + 100 * upTo(600))
      assert.ok(state.deliveries.every(({ wake }) => wake !== null), `${where(move)}: qualcosa è rimasto sul camion`)
      // il posto che resta per tutto il resto è quello dopo gli arrivi (ME-33)
      const slots = slotsOf(state)
      outside(slots, coming(state))
      assert.deepEqual(seenBy(boardAfterArrivals(state)), seenBy(slots.filter((slot) => !isExtra(slot))), where(move))
    }
    assert.deepEqual(check(state), [], `seme ${seed}`)
  }
  context.diagnostic(JSON.stringify(all))
  for (const what of ['ordine', 'non ci sta', 'ordine più piccolo', 'consegna', 'assegna', 'serve a una consegna', 'prende', 'vende']) assert.ok(all[what] > 100, `${what}: ${all[what]}`)
  assert.ok(all['settimo posto'] > 50, `settimo posto: ${all['settimo posto']}`)
})
const getShelf = (state: State, { furniture, shelf }: Extract<Where, { at: 'inStockroom' | 'onShelf' }>) => state.furniture.find(({ id }) => id === furniture)!.shelves[shelf - 1]

type Heap = Map<string, { readonly place: Stay; units: number }>
/** Quanti pezzi entrano nei moduli, uno alla volta e con la merce in viaggio già al suo posto, e dove (ME-33, ME-40). */
function indoors(state: State, product: CatalogId, units: number, into: Heap = new Map()): number {
  const slots = slotsOf(state)
  outside(slots, coming(state))
  const racks = slots.filter(({ dock }) => !dock)
  for (let unit = 0; unit < units; unit++) {
    const spot = enter(racks, product)
    if (!spot) return unit
    pile(into, spot.place, 1)
  }
  return units
}
function pile(heap: Heap, place: Stay, units: number): void {
  const key = JSON.stringify(place), there = heap.get(key)
  if (there) there.units += units
  else heap.set(key, { place, units })
}
/** Il viaggio di chi porta in magazzino a mani vuote: il primo posto dello scarico che ha dove andare, un collo, dal posto con meno pezzi (ME-46, ME-56). */
function firstCrate(state: State): Trip | null {
  for (const spot of state.dock) {
    if (!spot) continue
    const { product } = spot, put: Heap = new Map(), take: Part[] = []
    const same = state.dock.flatMap((one, crate) => (one?.product === product ? [{ crate, units: one.units }] : [])).sort((a, b) => a.units - b.units || a.crate - b.crate)
    let left = indoors(state, product, Math.min(PRODUCTS[product].crate, same.reduce((sum, { units }) => sum + units, 0)), put)
    if (left === 0) continue
    for (const { crate, units } of same) {
      if (left > 0) take.push({ place: { at: 'atDock', crate }, units: Math.min(left, units) })
      left -= Math.min(left, units)
    }
    return { product, take, put: [...put.values()] }
  }
  return null
}

test('a caso: «Porta in magazzino» sceglie collo e moduli come chi rifà i conti un pezzo alla volta, finisce quando non entra più niente, e non toglie il posto a ciò che è in viaggio (ME-33, ME-40, ME-46, ME-65)', (context) => {
  const all: Record<string, number> = {}, count = (what: string): void => { all[what] = (all[what] ?? 0) + 1 }
  for (let seed = 1; seed <= GAMES; seed++) {
    let dice = seed
    const upTo = (n: number): number => { dice = (Math.imul(dice, 1_103_515_245) + 12_345) >>> 0; return Math.floor((dice / 4_294_967_296) * n) }
    const one = <T>(list: readonly T[]): T => list[upTo(list.length)]
    const state = newShop({ seed }), racks = Array.from({ length: upTo(5) }, (_, rack) => put(state, [upTo(3) === 0 ? 'cold-storage-rack' : 'storage-rack-small', 15 + rack, 2, S]))
    const some = Array.from({ length: 5 }, () => one(ids)), crowd = upTo(6), where = (): string => `seme ${seed}, ${clock(state.now)}`
    for (const id of racks) for (const [index, shelf] of getById(state.furniture, id, 'l’arredo').shelves.entries()) {
      const { model } = getById(state.furniture, id, 'l’arredo'), able = some.filter((product) => fitsIn(model, product) > 0)
      if (able.length === 0) continue
      const product = one(able)
      if (upTo(2) === 0) toShelf(state, id, index + 1, product, upTo(4) === 0 ? fitsIn(model, product) : 1 + upTo(fitsIn(model, product)))
      if (upTo(2) === 0) shelf.label = one(able)
    }
    for (let crate = 0; crate < 6; crate++) if (upTo(5) < crowd) { const product = one(some); toDock(state, crate, product, upTo(2) === 0 ? PRODUCTS[product].crate : 1 + upTo(PRODUCTS[product].crate)) }
    for (let times = upTo(3); times > 0; times--) onTheWay(state, 14 + upTo(60), [...new Set([one(some), one(some)])].map((product) => [product, PRODUCTS[product].crate * (1 + upTo(4))]))
    standAt(state, 16, 9)
    // a volte ha già in mano qualcosa: dallo scarico, da un modulo, o da tutti e due
    const owner = ownerOf(state), stores = slotsOf(state).filter(({ units }) => units > 0)
    for (let times = upTo(3); times > 0 && stores.length > 0; times--) {
      const { place } = one(stores), there = contentsOf(state, place)!, most = there.product === null ? 0 : Math.min(there.units, PRODUCTS[there.product].crate - unitsOf(owner.goods, there.product))
      if (there.product === null || most <= 0 || owner.goods.some(({ product }) => product !== there.product)) continue
      moveUnits(state, { product: there.product, units: 1 + upTo(most), from: place, to: { at: 'carried', person: owner.id } })
    }

    // che cosa risponde, e dove porta ciò che ha in mano
    const held = owner.goods.filter(({ home }) => home?.at === 'atDock').reduce((sum, { units }) => sum + units, 0), first: Heap = new Map()
    for (const { home, units } of owner.goods) if (home?.at === 'inStockroom') pile(first, home, units)
    const entering = held > 0 ? indoors(state, owner.goods[0].product, held, first) : 0, waiting = state.dock.reduce((sum, spot) => sum + (spot?.units ?? 0), held)
    // il primo prodotto, fra ciò che ha in mano e i sei posti, che non entrerebbe nemmeno in uno scaffale vuoto
    const here = [...(held > 0 ? [owner.goods[0].product] : []), ...state.dock.flatMap((spot) => (spot ? [spot.product] : []))]
    const lacking = here.find((product) => racks.every((id) => fitsIn(getById(state.furniture, id, 'l’arredo').model, product) === 0))
    const stuck = lacking === undefined ? { code: 'takeBack.noRoom', units: waiting } : { code: 'rack.needed', product: lacking, keeps: fitsIn('cold-storage-rack', lacking) > 0 ? 'cold' : 'normal' }
    const why = waiting === 0 ? { code: 'store.nothing' } : entering === 0 && firstCrate(state) === null ? stuck : null
    const lost = outside(slotsOf(state), coming(state)), reply = apply(state, { do: 'owner.work', work: { kind: 'store' } })
    assert.deepEqual(reply, why ? { ok: false, why } : { ok: true }, where())
    count(why ? why.code : 'comincia')
    if (why) continue
    if (owner.goods.length > 0) {
      const { put: places } = state.tasks[0].trips[0], inside = places.filter(({ place }) => place.at === 'inStockroom')
      const sorted = (parts: Iterable<Part>): string[] => [...parts].map((part) => JSON.stringify(part)).sort()
      assert.deepEqual(sorted(inside), sorted(first.values()), where())
      assert.equal(places.reduce((sum, { units }) => sum + units, 0), unitsOf(owner.goods, owner.goods[0].product), where())
      count(held === 0 ? 'in mano, da un modulo' : inside.length === first.size && held < unitsOf(owner.goods, owner.goods[0].product) ? 'in mano, da tutti e due' : 'in mano, dallo scarico')
    }
    let known = null as Trip | null, before = JSON.stringify(state.deliveries)
    while (state.tasks.length > 0) {
      // il secondo collo, che conta anche il posto promesso al primo, lo rifà il quaderno (by-hand-work.ts)
      const trip = state.tasks[0].trips.at(0) ?? null, hasLanded = JSON.stringify(state.deliveries) !== before
      if (hasLanded) count('intanto è arrivato qualcosa')
      // presa la merce da un posto si va al prossimo, che ha un'altra casella accanto (ME-104): il viaggio è lo stesso, meno ciò che è già in mano
      if (trip && known && trip !== known && trip.take.length > 0 && known.product === trip.product && owner.goods.length > 0) {
        const { goods } = owner, inHand = ({ place }: Part): boolean => goods.some(({ home }) => JSON.stringify(home) === JSON.stringify(place))
        if (!hasLanded) assert.deepEqual(trip, { ...known, take: known.take.filter((part) => !inHand(part)) }, where())
        count('a metà fra due posti')
      } else if (trip && trip.take.length > 0 && trip !== known) {
        // se è successo nello stesso istante il viaggio era già deciso
        if (!hasLanded) assert.deepEqual(trip, firstCrate(state), where())
        count(trip.put.length > 1 ? 'diviso fra due moduli' : 'viaggio')
        if (trip.take.length > 1) count('preso da due posti')
      }
      known = trip
      before = JSON.stringify(state.deliveries)
      advance(state, state.now + 100)
      assert.ok(state.now < 600 * 60_000, `${where()}: non finisce`)
    }
    assert.deepEqual([check(state), owner.goods, firstCrate(state)], [[], [], null], where())
    assert.ok(outside(slotsOf(state), coming(state)) <= lost, `${where()}: qualcosa in viaggio ha perso il suo posto`)
  }
  context.diagnostic(JSON.stringify(all))
  for (const what of ['comincia', 'store.nothing', 'takeBack.noRoom', 'rack.needed', 'viaggio', 'diviso fra due moduli', 'preso da due posti', 'a metà fra due posti', 'intanto è arrivato qualcosa', 'in mano, da un modulo', 'in mano, dallo scarico', 'in mano, da tutti e due']) {
    assert.ok(all[what] >= 5, `${what}: ${all[what]}`)
  }
})
