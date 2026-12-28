// Ordinare la merce (docs/progetto/3-merce.md, ME-22…32): che cosa si può ordinare, quanto costa, e se ci sta. Come arriva sta in
// deliveries.test.ts.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PRODUCTS, getGoods } from '../../src/catalog'
import { advance, type State } from '../../src/rules'
import { inOrder } from '../../src/rules/goods/arrivals'
import { send } from '../../src/rules/goods/deliveries'
import { billOf, planOrder } from '../../src/rules/goods/order'
import type { CatalogId } from '../../src/shared/basics'
import type { Command, OrderLine } from '../../src/shared/commands'
import type { Reason } from '../../src/shared/reasons'
import { put, S } from './placing'
import { at, must, newShop, order, pass } from './shop'
import { atDock, onTheWay, toDock, toShelf } from './stock'

type Goods = readonly [product: CatalogId, crates: number]
const cart = (...goods: readonly Goods[]): readonly OrderLine[] => goods.map(([product, crates]) => ({ product, crates }))
const buying = (...goods: readonly Goods[]): Command => ({ do: 'goods.order', lines: cart(...goods), cost: billOf(cart(...goods)).total })
/** Perché si rifiuta; lo stato deve restare quello di prima. */
function refused(state: State, command: Command): Reason {
  const before = structuredClone(state), reply = order(state, command)
  assert.deepEqual(state, before, 'un ordine rifiutato non cambia niente (ME-102)')
  assert.ok(!reply.ok, 'doveva essere rifiutato')
  return reply.why
}
const impossible = { code: 'impossible' }
/** Le consegne in viaggio: a che ora arrivano, e con che cosa. */
const coming = (state: State) => inOrder(state).map(({ arrives, goods }) => [(arrives % 1_440_000) / 60_000, ...goods.map(({ product, units }) => `${units} ${product}`)])

test('ME-E1: un collo di latte e uno di mele sono 44 pezzi, 23,40 € più 2,50 € di trasporto: 25,90 €', () => {
  assert.equal(getGoods('fresh-milk').crate + getGoods('apples').crate, 44)
  assert.deepEqual(billOf(cart(['fresh-milk', 1], ['apples', 1])), { goods: 2_340, transport: 250, total: 2_590 })
})

test('ME-E10: un collo di riso sono 20 € di merce e 2 € di trasporto; si paga subito, in una volta sola, e arriva due ore dopo', () => {
  const state = newShop(), id = must(state, buying(['rice', 1]))
  assert.equal(state.money.balance, 150_000 - 2_200)
  const lines = [{ product: 'rice', units: 10, price: 200 }]
  assert.deepEqual(state.money.rows, [{ at: 420_000, day: 1, kind: 'goods', amount: -2_200, profit: -200, after: 147_800, about: id, lines }], 'dei due, solo il trasporto è già una spesa')
  assert.deepEqual(coming(state), [[9, '10 rice']])
  assert.equal(state.deliveries[0].orderId, id)
})

test('ME-22: un pezzo costa uguale qualunque quantità si ordini, e il fornitore non finisce mai niente', () => {
  for (const { id, crate, cost } of PRODUCTS) for (const crates of [1, 7, 500]) assert.equal(billOf(cart([id, crates])).goods, crates * crate * cost, id)
  const state = newShop()
  for (let times = 0; times < 6; times++) must(state, buying(['salt', 1]))
  assert.equal(state.deliveries.length, 6)
})

test('ME-23: si ordina a colli interi, e in un ordine stanno più prodotti; una riga per prodotto', () => {
  const state = newShop()
  for (const crates of [0, -1]) assert.deepEqual(refused(state, { do: 'goods.order', lines: cart(['rice', crates]), cost: 0 }), impossible)
  assert.deepEqual(refused(state, { do: 'goods.order', lines: cart(['rice', 1.5]), cost: 3_225 }), impossible)
  assert.deepEqual(refused(state, { do: 'goods.order', lines: [], cost: 150 }), impossible, 'un ordine di niente')
  assert.deepEqual(refused(state, buying(['rice', 1], ['penne', 1], ['rice', 1])), impossible, 'lo stesso prodotto in due righe')
  must(state, buying(['rice', 2], ['penne', 1]))
  assert.deepEqual(coming(state), [[9, '20 rice', '24 penne']])
})

test('ME-24: si ordina solo ciò che è aperto; se nel negozio manca l’arredo adatto si può ordinare lo stesso', () => {
  const state = newShop()
  for (const product of ['apples', 'smartphone', 'wall-shelf-small', 'nessuno', 'toString']) {
    assert.deepEqual(refused(state, { do: 'goods.order', lines: [{ product, crates: 1 }], cost: 2_000 }), impossible, product)
  }
  // nemmeno un frigo, e il latte si ordina
  must(state, buying(['fresh-milk', 1]))
})

test('ME-25: ogni ordine paga 1,50 € di trasporto, più 0,50 € a collo', () => {
  assert.equal(billOf(cart(['rice', 1])).transport, 200)
  assert.equal(billOf(cart(['rice', 4], ['penne', 6])).transport, 650, 'i colli si contano tutti insieme')
})

test('ME-27: pasta e divani arrivano in due volte, ma il trasporto si è pagato una volta sola', () => {
  const state = newShop(), lines = cart(['sofas', 1], ['penne', 1], ['rice', 1])
  // i divani si vendono dalla fase 4: qui l'ordine parte senza passare dal tablet
  send(state, 7, lines)
  assert.deepEqual(coming(state), [[9, '24 penne', '10 rice'], [15, '1 sofas']])
  assert.deepEqual(state.deliveries.map(({ orderId, arrives }) => [orderId, arrives]), [[7, 540_000], [7, 900_000]], 'nascono dalla prima che arriva')
  assert.equal(billOf(lines).transport, 300)
})

test('ME-29: un ordine pagato non si cambia più: chi ordina di nuovo fa un altro ordine, con il suo trasporto', () => {
  const state = newShop()
  must(state, buying(['rice', 1]))
  pass(state, 5)
  must(state, buying(['rice', 1]))
  assert.deepEqual(state.money.rows.map(({ amount }) => amount), [-2_200, -2_200])
  assert.equal(state.deliveries.length, 2)
})

test('se intanto il prezzo è cambiato non si paga: si legge quello di adesso, e si decide di nuovo', () => {
  assert.deepEqual(refused(newShop(), { do: 'goods.order', lines: cart(['rice', 1]), cost: 2_100 }), { code: 'cost.changed', now: 2_200 })
})

test('ME-E6: con un collo di riso allo scarico e due di penne in viaggio, di quattro colli di farina ce ne stanno tre', () => {
  const state = newShop()
  toDock(state, 0, 'rice', 10)
  onTheWay(state, 30, [['penne', 48]])
  assert.deepEqual(planOrder(state, cart(['flour', 4])), { fits: cart(['flour', 3]), over: 1, stockroom: 0, dock: 3 })
  assert.deepEqual(refused(state, buying(['flour', 4])), { code: 'order.noRoom', crates: 1, fits: 3 })
  must(state, buying(['flour', 3]))
  assert.deepEqual(refused(state, buying(['flour', 1])), { code: 'order.noRoom', crates: 1, fits: 0 }, 'adesso lo scarico è tutto promesso')
})

test('ME-30: conta tutto il posto che c’è, in magazzino e allo scarico, e quello della merce che deve ancora arrivare', () => {
  const state = newShop(), rack = put(state, ['storage-rack-small', 16, 2, S])
  // due moduli da 100 pezzi, che sono dieci colli l'uno, più i sei posti dello scarico
  assert.deepEqual(planOrder(state, cart(['rice', 26])), { fits: cart(['rice', 26]), over: 0, stockroom: 20, dock: 6 })
  assert.deepEqual(refused(state, buying(['rice', 27])), { code: 'order.noRoom', crates: 1, fits: 26 })
  toShelf(state, rack, 1, 'penne', 1)
  assert.equal(planOrder(state, cart(['rice', 26])).over, 10, 'una sola confezione di penne tiene il modulo')
  onTheWay(state, 30, [['salt', 100]])
  assert.equal(planOrder(state, cart(['rice', 26])).over, 20, 'e il sale in viaggio tiene l’altro')
})

test('ME-31: si prova una consegna dopo l’altra: chi arriva prima sceglie prima, anche se è di un ordine più nuovo', () => {
  const state = newShop()
  put(state, ['storage-rack-small', 16, 2, S])
  // due divani ordinati prima ci mettono otto ore. Fossero già arrivati, terrebbero un modulo a testa; il riso arriva prima e li prende lui
  send(state, 1, cart(['sofas', 2]))
  assert.deepEqual(planOrder(state, cart(['rice', 20])), { fits: cart(['rice', 20]), over: 0, stockroom: 20, dock: 0 })
  // ma ai divani resta sempre un posto: allo scarico, dove il riso non può prenderli tutti e sei
  assert.deepEqual(planOrder(state, cart(['rice', 25])), { fits: cart(['rice', 24]), over: 1, stockroom: 20, dock: 4 })
})

test('ciò che è già fermo sul camion non impedisce di ordinare ciò che un posto ce l’ha (ME-30, ME-35)', () => {
  const state = newShop()
  put(state, ['cold-storage-rack', 16, 2, S])
  advance(state, onTheWay(state, 30, [['rice', 70]]).arrives)
  assert.equal(state.deliveries.length, 1, 'il settimo collo aspetta')
  must(state, buying(['fresh-milk', 1]))
  assert.deepEqual(refused(state, buying(['rice', 1])), { code: 'order.noRoom', crates: 1, fits: 0 })
})

test('un ordine si rifiuta prima per il posto, poi per i soldi: e si legge quanto manca (ME-102)', () => {
  const state = newShop()
  must(state, { do: 'furniture.buy', model: 'fridge-single-door', place: { ...at(3, 2), facing: S }, cost: 100_000 })
  must(state, { do: 'furniture.buy', model: 'wall-shelf-large', place: { ...at(5, 2), facing: S }, cost: 38_000 })
  // restano 120 €. Sei colli di riso ne costano 124,50, trasporto compreso
  assert.deepEqual(refused(state, buying(['rice', 6])), { code: 'money.short', missing: 450 })
  assert.deepEqual(refused(state, buying(['rice', 7])), { code: 'order.noRoom', crates: 1, fits: 6 })
  must(state, buying(['rice', 5]))
})

test('ME-32: si propone ciò che resta togliendo i colli che non trovano posto, nell’ordine del carrello', () => {
  const state = newShop()
  // sei posti: due di riso, tre di penne, uno di farina. Dell'ultimo prodotto non ci sta più niente, e nel carrello più piccolo non c'è
  assert.deepEqual(planOrder(state, cart(['rice', 2], ['penne', 3], ['flour', 4], ['salt', 1])).fits, cart(['rice', 2], ['penne', 3], ['flour', 1]))
  toDock(state, 0, 'flour', 1)
  // un posto è già di farina, con un pezzo solo: il primo collo si divide, e con i cinque posti vuoti ce ne stanno cinque
  assert.deepEqual(planOrder(state, cart(['flour', 9])).fits, cart(['flour', 5]))
  assert.deepEqual(atDock(state)[0], ['flour', 1], 'è solo un conto: non si è mosso niente')
})

test('ME-32: finché di buste non ce n’è da nessuna parte, un loro collo non si toglie mai; gli altri come sempre', () => {
  const state = newShop(), fits = (...lines: readonly (readonly [string, number])[]) => planOrder(state, cart(...lines)).fits
  // sei posti, e le buste aggiunte per ultime: prima se le portava via la pasta
  assert.deepEqual(fits(['spaghetti', 6], ['paper-bags', 1]), cart(['spaghetti', 5], ['paper-bags', 1]))
  assert.deepEqual(fits(['spaghetti', 3], ['penne', 9], ['paper-bags', 1]), cart(['spaghetti', 3], ['penne', 2], ['paper-bags', 1]))
  // un collo basta per aprire: il secondo aspetta il suo turno, e se le buste sono le prime si tengono tutte
  assert.deepEqual(fits(['spaghetti', 6], ['paper-bags', 2]), cart(['spaghetti', 5], ['paper-bags', 1]))
  assert.deepEqual(fits(['spaghetti', 4], ['paper-bags', 4]), cart(['spaghetti', 4], ['paper-bags', 2]))
  assert.deepEqual(fits(['paper-bags', 2], ['spaghetti', 6]), cart(['paper-bags', 2], ['spaghetti', 4]))
  // l'ordine proposto si paga davvero, e dal momento che sono in viaggio le buste valgono come il resto
  must(state, buying(['spaghetti', 1], ['paper-bags', 1]))
  assert.deepEqual(fits(['penne', 4], ['paper-bags', 1]), cart(['penne', 4]))
  // se non c'è posto nemmeno per loro si ordina il loro collo da solo, che ha un posto suo (ME-113)
  const full = newShop()
  for (let crate = 0; crate < 6; crate++) toDock(full, crate, 'salt', 10)
  assert.deepEqual(planOrder(full, cart(['penne', 1], ['paper-bags', 1])).fits, cart(['paper-bags', 1]))
})
