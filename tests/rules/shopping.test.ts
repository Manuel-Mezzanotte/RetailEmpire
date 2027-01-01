// La spesa di un cliente: dal ripiano più vicino, un articolo per volta. Si guarda con una lista scritta a mano, a negozio
// chiuso: così non entra nessun altro.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PRODUCTS, fits, getFurniture } from '../../src/catalog'
import { advance, type State } from '../../src/rules'
import { isAtCheckout, waitsAt } from '../../src/rules/checkout/line'
import { lineSpots } from '../../src/rules/checkout/spots'
import { openNow } from '../../src/rules/hours/opening'
import { finishBuilding } from '../../src/rules/plan/building'
import { planOf } from '../../src/rules/plan/plan'
import { getById, type FurnitureState, type PersonState } from '../../src/rules/state'
import { openReady } from '../../src/ready'
import type { CatalogId, Id } from '../../src/shared/basics'
import type { OwnerWork } from '../../src/shared/commands'
import { assign, restock } from './errands'
import { E, S, put, shopWith } from './placing'
import { at, inLot, must, pass, sound } from './shop'
import { onShelves, toDock, toShelf } from './stock'
import { sala, shopper } from './visits'

const customersOf = ({ people }: State): readonly PersonState[] => people.filter(({ kind }) => kind === 'customer')
const unitsOn = (state: State, id: Id): number => getById(state.furniture, id, 'lo scaffale').shelves[0].units
/** Chi è uscito senza comprare, oggi: quanti, per causa. Quanto valeva e la fotografia sono in `cause.test.ts`. */
const causesOf = (state: State): readonly string[] => state.money.days[0].causes.map(({ cause, product, customers }) => `${cause} ${product} ${customers}`)
const wentOf = ({ visit }: PersonState): readonly string[] => visit!.list.map(({ product, went }) => `${product} ${went}`)
const tookIn = ({ visit }: PersonState): readonly CatalogId[] => visit!.taken.map(({ product }) => product)
const doing = ({ gesture, from }: PersonState): string => (gesture ? gesture.kind : from !== null ? 'cammina' : 'fermo')

test('CL-E1: la prima metà: chi entra va al frigorifero, prende il suo latte e va in fila', () => {
  const state = openReady('first-fridge'), balance = state.money.balance
  const fridge = state.furniture.find(({ model }) => model === 'fridge-double-door')!, milk = ({ shelves }: FurnitureState): number => shelves.reduce((sum, { units }) => sum + units, 0)
  assert.equal(milk(fridge), 24)
  openNow(state)
  // il primo che vuole solo del latte
  const isFirst = ({ visit }: PersonState): boolean => visit!.list.length === 1 && visit!.list[0].product === 'fresh-milk'
  while (!customersOf(state).some(isFirst)) pass(state, 1)
  const first = customersOf(state).find(isFirst)!, [{ units }] = first.visit!.list
  // viene dalla strada, lungo il vialetto
  assert.equal(inLot(first.cell)[0], 14)
  assert.deepEqual(first.visit?.list, [{ product: 'fresh-milk', units, matters: 'essential', went: null }])
  const before = milk(fridge)
  while (first.goods.length === 0) pass(state, 0.1)
  // le bottiglie sono sue, ma finché non paga non sono né uno scontrino né dei soldi (CL-62)
  assert.equal(milk(fridge), before - units)
  assert.deepEqual([first.visit?.taken, first.goods], [[{ product: 'fresh-milk', units, price: 160 }], [{ product: 'fresh-milk', units, home: null }]])
  assert.ok(isAtCheckout(state, first))
  assert.deepEqual([state.money.balance, state.money.days[0].receipts], [balance, 0])
  sound(state)
})

test('CL-61: il primo pezzo di un articolo dura un minuto e mezzo, ognuno degli altri un quarto; dietro un’anta che gira tre minuti', () => {
  const { state, ids: [rice] } = sala([4, 'rice', 10]), one = shopper(state, ['rice'], [4, 3])
  pass(state, 1.4)
  assert.deepEqual([doing(one), unitsOn(state, rice)], ['pick', 10])
  pass(state, 0.1)
  assert.deepEqual([tookIn(one), unitsOn(state, rice)], [['rice'], 9])

  const more = sala([4, 'rice', 10]), three = shopper(more.state, ['rice'], [4, 3])
  Object.assign(three.visit!.list[0], { units: 3 })
  pass(more.state, 1.9)
  assert.equal(unitsOn(more.state, more.ids[0]), 10)
  pass(more.state, 0.1)
  assert.deepEqual([three.visit!.taken, unitsOn(more.state, more.ids[0])], [[{ product: 'rice', units: 3, price: 300 }], 7])

  const cold = shopWith(['checkout-compact', 9, 9, E]), fridge = put(cold, ['fridge-double-door', 4, 2, S])
  toShelf(cold, fridge, 1, 'fresh-milk', 8)
  const thirsty = shopper(cold, ['fresh-milk'], [4, 3])
  pass(cold, 2.9)
  assert.equal(unitsOn(cold, fridge), 8)
  pass(cold, 0.1)
  assert.deepEqual([tookIn(thirsty), unitsOn(cold, fridge)], [['fresh-milk'], 7])
})

test('CL-58: prende per primo l’articolo più vicino a piedi, in qualunque ordine sia la lista', () => {
  const near = sala([3, 'salt', 5], [10, 'rice', 5]), one = shopper(near.state, ['salt', 'rice'], [10, 6])
  pass(near.state, 20)
  assert.deepEqual([tookIn(one), wentOf(one)], [['rice', 'salt'], ['salt taken', 'rice taken']])
})

test('CL-59: dei ripiani di un prodotto sceglie il più vicino che ne ha; se sono tutti vuoti va al più vicino, e se ne accorge in un minuto', () => {
  const { state, ids: [near, far] } = sala([10, 'rice', 0], [3, 'rice', 5]), one = shopper(state, ['rice'], [10, 6])
  pass(state, 12)
  assert.deepEqual([tookIn(one), unitsOn(state, near), unitsOn(state, far)], [['rice'], 0, 4])

  const empty = sala([10, 'rice', 0], [3, 'rice', 0]), two = shopper(empty.state, ['rice'], [10, 6])
  // tre caselle fino a (10, 3), un minuto e due decimi
  pass(empty.state, 1.2)
  assert.deepEqual([inLot(two.cell), doing(two)], [[10, 3], 'miss'])
  pass(empty.state, 0.9)
  assert.deepEqual(wentOf(two), ['rice null'])
  pass(empty.state, 0.1)
  assert.deepEqual([wentOf(two), two.visit!.leaving], [['rice missing'], true])
})

test('CL-59: un articolo che non ha nessun ripiano viene per ultimo, e se ne accorge lì dove si trova', () => {
  const { state } = sala([4, 'rice', 5]), one = shopper(state, ['sugar', 'rice'], [4, 5])
  // due caselle, poi un minuto e mezzo per il riso
  pass(state, 2.3)
  assert.deepEqual([wentOf(one), inLot(one.cell), doing(one)], [['sugar null', 'rice taken'], [4, 3], 'miss'])
  pass(state, 1)
  // il riso però lo paga (CL-12)
  assert.deepEqual([wentOf(one), one.visit!.leaving, isAtCheckout(state, one)], [['sugar missing', 'rice taken'], false, true])
  assert.deepEqual(state.money.days[0].causes, [])
})

test('CL-60, CL-78: davanti a un ripiano prendono tutti insieme, dalla stessa casella: nessuno aspetta', () => {
  const { state, ids: [rice] } = sala([4, 'rice', 10]), all = [shopper(state, ['rice'], [4, 5]), shopper(state, ['rice'], [4, 5]), shopper(state, ['rice'], [5, 4])]
  // due caselle per tutti e tre
  pass(state, 0.8)
  assert.deepEqual(all.map((one) => [inLot(one.cell), doing(one)]), [[[4, 3], 'pick'], [[4, 3], 'pick'], [[4, 3], 'pick']])
  pass(state, 1.4)
  assert.equal(unitsOn(state, rice), 10)
  pass(state, 0.1)
  assert.deepEqual([all.map(tookIn), unitsOn(state, rice)], [[['rice'], ['rice'], ['rice']], 7])
})

test('CL-60: chi arriva mentre un altro sta già prendendo comincia subito', () => {
  const state = shopWith(['checkout-compact', 9, 9, E]), fridge = put(state, ['fridge-double-door', 4, 2, S])
  toShelf(state, fridge, 1, 'fresh-milk', 8)
  const first = shopper(state, ['fresh-milk'], [4, 3]), second = shopper(state, ['fresh-milk'], [4, 5])
  pass(state, 0.8)
  assert.deepEqual([doing(first), doing(second), inLot(second.cell)], ['pick', 'pick', [4, 3]])
  // tre minuti a testa, dietro l'anta: il secondo ha cominciato otto decimi dopo
  pass(state, 2.2)
  assert.deepEqual([tookIn(first), tookIn(second)], [['fresh-milk'], []])
  pass(state, 0.8)
  assert.deepEqual(tookIn(second), ['fresh-milk'])
})

test('ME-05: l’ultimo pezzo è di chi arriva per primo al ripiano, e per l’altro manca', () => {
  const { state, ids: [rice] } = sala([4, 'rice', 1]), far = shopper(state, ['rice'], [4, 9]), near = shopper(state, ['rice'], [4, 5])
  pass(state, 15)
  assert.deepEqual([tookIn(near), wentOf(near), tookIn(far), wentOf(far)], [['rice'], ['rice taken'], [], ['rice missing']])
  assert.deepEqual([unitsOn(state, rice), causesOf(state)], [0, ['missing rice 1']])

  // tre insieme davanti a due pezzi: il terzo si accorge subito che manca, senza aspettare che gli altri finiscano
  const two = sala([4, 'rice', 2]), all = [1, 2, 3].map(() => shopper(two.state, ['rice'], [4, 3]))
  pass(two.state, 0.1)
  assert.deepEqual(all.map(doing), ['pick', 'pick', 'miss'])
  pass(two.state, 1.5)
  assert.deepEqual([all.map(tookIn), unitsOn(two.state, two.ids[0])], [[['rice'], ['rice'], []], 0])
})

test('CL-90: una cassa appena montata si usa subito, anche se le file erano già state cercate', () => {
  const { state } = sala([4, 'rice', 5]), near = put(state, ['checkout-compact', 5, 6, E], 'parcel')
  assert.equal(lineSpots(planOf(state)).has(near), false)
  finishBuilding(state, getById(state.furniture, near, 'la cassa'))
  const one = shopper(state, ['rice'], [4, 3])
  pass(state, 8)
  assert.equal(waitsAt(state, one), near)
})

test('CL-138: se il ripiano cambia posto lo raggiunge di là; se si vende va a un altro con lo stesso prodotto', () => {
  const { state, ids: [near, far] } = sala([10, 'rice', 0], [3, 'rice', 5]), one = shopper(state, ['rice'], [10, 6])
  pass(state, 1)
  must(state, { do: 'furniture.move', furniture: far, place: { ...at(6, 2), facing: S } })
  pass(state, 8)
  assert.deepEqual([tookIn(one), unitsOn(state, far), unitsOn(state, near)], [['rice'], 4, 0])

  const sold = sala([10, 'rice', 0], [6, 'rice', 0], [3, 'rice', 0]), two = shopper(sold.state, ['rice'], [10, 6])
  // sta già guardando il ripiano vuoto più vicino
  pass(sold.state, 1.5)
  assert.equal(doing(two), 'miss')
  must(sold.state, { do: 'furniture.sell', furniture: sold.ids[0], value: 0 })
  assert.notEqual(doing(two), 'miss')
  pass(sold.state, 2)
  assert.deepEqual([inLot(two.cell), doing(two), wentOf(two)], [[6, 3], 'miss', ['rice null']])
  pass(sold.state, 1)
  assert.deepEqual(wentOf(two), ['rice missing'])
})

test('CL-139: i pezzi rimasti di un prodotto che ha perso il ripiano si comprano ancora', () => {
  const { state, ids: [shelf] } = sala([4, 'rice', 5])
  must(state, assign(shelf, [1], 'salt'))
  const one = shopper(state, ['rice'], [4, 5]), two = shopper(state, ['salt'], [6, 5])
  pass(state, 10)
  assert.deepEqual([tookIn(one), onShelves(state, shelf)[0], wentOf(two)], [['rice'], ['rice', 4], ['salt missing']])
})

test('CL-97: chi esce senza niente conta una volta sola, con la causa dell’articolo più in alto nella sua lista', () => {
  const { state } = sala([4, 'rice', 0], [8, 'salt', 0]), one = shopper(state, ['salt', 'rice'], [4, 5])
  pass(state, 10)
  // il riso è più vicino e se ne accorge prima; conta il sale, che è il primo della lista
  assert.deepEqual([wentOf(one), causesOf(state)], [['salt missing', 'rice missing'], ['missing salt 1']])
})

test('CL-149: chi non lo prenderebbe nemmeno al prezzo consigliato guarda e ne fa a meno; se ne fa a meno di tutto, è il prezzo', () => {
  const { state, ids: [rice] } = sala([4, 'rice', 5]), one = shopper(state, ['rice'], [4, 3], false)
  pass(state, 0.5)
  assert.equal(doing(one), 'miss')
  pass(state, 0.5)
  assert.deepEqual([wentOf(one), unitsOn(state, rice), one.visit!.leaving], [['rice without'], 5, true])
  assert.deepEqual(causesOf(state), ['price rice 1'])
})

test('ME-64: mentre il proprietario riempie un ripiano i clienti ci prendono ancora', () => {
  const { state, ids: [rice] } = sala([4, 'rice', 2])
  toDock(state, 0, 'rice', 10)
  const one = shopper(state, ['rice'], [4, 5])
  must(state, restock(rice, 1))
  pass(state, 40)
  assert.deepEqual([tookIn(one), unitsOn(state, rice)], [['rice'], 11])
})

/** Che cosa può fare il proprietario nella fase 1: portare, montare, servire. Un lavoro nuovo va scritto anche qui, e allora si guarda ME-109. */
const WORKS = { build: 'monta', restock: 'porta', restockProduct: 'porta', takeBack: 'porta', store: 'porta', putBack: 'porta', serve: 'serve' } as const satisfies Record<OwnerWork['kind'], string>

test('ME-109: ogni prodotto va dal collo al ripiano e dal ripiano al cliente com’è arrivato, e a chi lavora basta portarlo', () => {
  assert.deepEqual([...new Set(Object.values(WORKS))].toSorted(), ['monta', 'porta', 'serve'], 'nessun lavoro prepara o taglia')
  const products = PRODUCTS.filter(({ phase }) => phase === 1)
  assert.equal(products.length, 20)
  for (const product of products) {
    const model = (['wall-shelf-small', 'fridge-single-door'] as const).find((one) => fits(getFurniture(one), product))
    assert.ok(model, `${product.id}: non ha un arredo in cui venderlo`)
    const state = shopWith(['checkout-compact', 9, 9, E]), shelf = put(state, [model, 4, 2, S]), did = new Set<string>()
    toDock(state, 0, product.id, 1)
    must(state, assign(shelf, [1], product.id))
    must(state, restock(shelf, 1))
    const until = (happens: () => boolean): void => {
      for (let steps = 0; !happens(); steps++) {
        assert.ok(steps < 1_000, `${product.id}: non succede mai`)
        advance(state, state.now + 100)
        for (const { gesture } of state.people) if (gesture) did.add(gesture.kind)
      }
    }
    until(() => unitsOn(state, shelf) === 1)
    const one = shopper(state, [product.id], [4, 5])
    until(() => one.goods.length > 0)
    sound(state)
    assert.deepEqual([one.goods, [...did]], [[{ product: product.id, units: 1, home: null }], ['take', 'put', 'pick']], product.id)
  }
})
