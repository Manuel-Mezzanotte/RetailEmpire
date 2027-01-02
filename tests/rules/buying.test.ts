// Comprare un arredo, e aspettarlo: capitolo 2, «Comprare» e «Consegna e montaggio».
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FURNITURE } from '../../src/catalog'
import { advance, apply, createGame, fingerprint, snapshot, takeFrame, type State } from '../../src/rules'
import { furnitureBuy } from '../../src/rules/commands/furniture-buy'
import { ownerOf } from '../../src/rules/people/owner'
import { planOf } from '../../src/rules/plan/plan'
import { deliveryOf, waitingFor } from '../../src/rules/plan/waiting'
import { pack, unpack } from '../../src/rules/saves/pack'
import { lot } from '../../src/shared/basics'
import type { Command } from '../../src/shared/commands'
import { E, S, type Piece } from './placing'
import { MARTA, go, inLot, must, newShop, order, pass, sound } from './shop'

const HOUR = 60
/** «Compra», con il prezzo letto sul tablet. */
const buying = ([model, col, row, facing]: Piece, cost = FURNITURE.find(({ id }) => id === model)!.price): Command & { do: 'furniture.buy' } =>
  ({ do: 'furniture.buy', model, place: { ...lot(col, row), facing }, cost })
const fridge: Piece = ['fridge-single-door', 5, 2, S], shelf: Piece = ['wall-shelf-small', 3, 2, S]
/** Un arredo dello stato, con ciò che di lui vede la vista. */
const seen = (state: State, id: number) => {
  const at = state.furniture.findIndex((piece) => piece.id === id)
  return { ...state.furniture[at], look: snapshot(state).furniture[at].now }
}

test('CO-55 e CO-59: un arredo comprato è una sagoma, poi un pacco nel posto scelto, e si paga una volta sola', () => {
  const state = newShop(), id = must(state, buying(fridge))
  assert.deepEqual([seen(state, id).state, seen(state, id).place, seen(state, id).paid], ['ghost', { ...lot(5, 2), facing: S }, 100_000])
  assert.equal(state.money.balance, 50_000)
  pass(state, 2 * HOUR)
  assert.deepEqual([seen(state, id).state, seen(state, id).place], ['parcel', { ...lot(5, 2), facing: S }])
  advance(state, state.now + 24 * HOUR * 1_000)
  sound(state)
  assert.equal(seen(state, id).state, 'parcel', 'non si monta da solo')
  assert.equal(state.money.balance, 50_000)
  assert.deepEqual(state.money.rows.map(({ kind, amount, about }) => [kind, amount, about]), [['furniture', -100_000, 'fridge-single-door']])
})

test('CO-56: meno di 500 € un’ora, da 500 € due, da 2.500 € quattro, da 15.000 € otto', () => {
  const hours = (euro: number) => deliveryOf(Math.round(euro * 100)) / 60_000
  assert.deepEqual([1, 499.99, 500, 2_499.99, 2_500, 14_999.99, 15_000, 90_000].map(hours), [1, 1, 2, 2, 4, 4, 8, 8])
  // un frigo da 1.000 € ci mette due ore, uno scaffale da 150 € una
  assert.deepEqual([waitingFor('fridge-single-door'), waitingFor('wall-shelf-small')], [{ delivery: 120_000, building: 30_000 }, { delivery: 60_000, building: 15_000 }])
  const state = newShop(), id = must(state, buying(shelf))
  pass(state, 59.9)
  assert.equal(seen(state, id).state, 'ghost')
  pass(state, 0.1)
  assert.equal(seen(state, id).state, 'parcel')
})

test('CO-57: la sagoma dice a che ora arriva, il pacco e l’arredo pronto no', () => {
  const state = newShop(), id = must(state, buying(fridge))
  assert.equal(seen(state, id).look.arrives, state.now + 2 * HOUR * 1_000)
  takeFrame(state)
  pass(state, 2 * HOUR)
  assert.equal('arrives' in seen(state, id).look, false)
  const told = takeFrame(state).changes.flatMap((change) => (change.is === 'furniture' ? [[change.at, change.now?.state]] : []))
  assert.deepEqual(told, [[state.now, 'parcel']], 'alla vista si dice al suo istante')
})

test('CO-58: il pacco arriva anche di notte e a negozio chiuso, e non passa dallo scarico', () => {
  const state = newShop()
  advance(state, 23.5 * HOUR * 1_000)
  const id = must(state, buying(fridge))
  assert.equal(state.shop.state, 'closed')
  pass(state, 2 * HOUR)
  assert.equal(state.now, 25.5 * HOUR * 1_000, 'è l’una e mezza')
  assert.equal(seen(state, id).state, 'parcel')
  assert.ok(state.dock.every((spot) => spot === null))
})

test('CO-E6: un frigo comprato alle 10:00 arriva alle 12:00, e si è pagato una volta sola', () => {
  const state = newShop()
  advance(state, 10 * HOUR * 1_000)
  const id = must(state, buying(fridge))
  pass(state, HOUR)
  assert.equal(seen(state, id).look.arrives! - state.now, HOUR * 1_000, 'alle 11:00 manca ancora un’ora')
  pass(state, HOUR)
  assert.deepEqual([state.now, seen(state, id).state, state.money.rows.length], [12 * HOUR * 1_000, 'parcel', 1])
})

test('CO-20: ciò che nel catalogo ha 0 minuti di montaggio è pronto appena pagato, senza consegna', () => {
  for (const { id, buildMinutes } of FURNITURE) {
    const { delivery, building } = waitingFor(id)
    assert.deepEqual([delivery === 0, building], [buildMinutes === 0, buildMinutes * 1_000], id)
  }
  // un dissuasore da 45 €: si vende dalla fase 2, quindi il comando lo rifiuta, ma chi lo esegue sa già che cosa farne
  const state = newShop(), bollard = buying(['bollard', 5, 15, S])
  assert.deepEqual(order(state, bollard), { ok: false, why: { code: 'impossible' } })
  const id = furnitureBuy.run(state, bollard)!
  sound(state)
  assert.deepEqual([seen(state, id).state, seen(state, id).wake, state.money.balance], ['ready', null, 150_000 - 4_500])
})

test('SO-14 e CO-E17: si compra solo se il saldo copre tutto; dopo due casse da 600 €, per la terza mancano 300 €', () => {
  const state = newShop(), till = (row: number): Piece => ['checkout-compact', 9, row, E]
  must(state, buying(till(9)))
  assert.equal(state.money.balance, 90_000)
  must(state, buying(till(7)))
  assert.equal(state.money.balance, 30_000)
  const before = fingerprint(state)
  assert.deepEqual(order(state, buying(till(5))), { ok: false, why: { code: 'money.short', missing: 30_000 } })
  assert.equal(fingerprint(state), before, 'un comando rifiutato non cambia niente')
  // 300 € giusti bastano per due scaffali da 150 €
  must(state, buying(['wall-shelf-small', 2, 2, S]))
  must(state, buying(['wall-shelf-small', 3, 2, S]))
  assert.equal(state.money.balance, 0)
})

test('un prezzo diverso da quello letto sul tablet si rifiuta, e dice quello di adesso (SC-07); ma prima vengono gli altri motivi', () => {
  const state = newShop()
  assert.deepEqual(order(state, buying(fridge, 99_900)), { ok: false, why: { code: 'cost.changed', now: 100_000 } })
  assert.deepEqual(order(state, buying(['fridge-single-door', 5, 1, S], 99_900)), { ok: false, why: { code: 'place.wrongRoom', needs: 'sales' } })
  must(state, buying(fridge))
  assert.deepEqual(order(state, buying(['fridge-single-door', 8, 2, S], 1)), { ok: false, why: { code: 'money.short', missing: 50_000 } })
})

test('non si compra ciò che non è un arredo, o che non è ancora in vendita', () => {
  const state = newShop()
  for (const model of ['rice', 'inner-wall', 'parking-space', 'sidewalk', 'checkout-belt-short', 'nessuno', '']) {
    assert.deepEqual(order(state, { do: 'furniture.buy', model, place: { ...lot(5, 5), facing: S }, cost: 0 }), { ok: false, why: { code: 'impossible' } }, model)
  }
})

test('si compra anche in pausa, e il tempo della consegna parte quando il gioco riparte (PA-44)', () => {
  const state = newShop()
  must(state, { do: 'time.pause', on: true })
  const id = must(state, buying(shelf))
  assert.equal(seen(state, id).look.arrives, state.now + HOUR * 1_000)
  assert.equal(state.money.balance, 135_000)
})

test('i pacchi che arrivano nello stesso istante arrivano nell’ordine in cui sono stati comprati, anche dopo una riapertura', () => {
  const buyAll = () => {
    const state = newShop()
    for (const col of [4, 2, 3]) must(state, buying(['wall-shelf-small', col, 2, S]))
    return state
  }
  const arrivals = (state: State) => {
    takeFrame(state)
    pass(state, HOUR)
    return takeFrame(state).changes.flatMap((change) => (change.is === 'furniture' && change.now ? [change.now.place.col - 48] : []))
  }
  assert.deepEqual(arrivals(buyAll()), [4, 2, 3])
  assert.deepEqual(arrivals(unpack(JSON.parse(JSON.stringify(pack(buyAll()))))), [4, 2, 3])
})

test('CO-58: chi riapre la partita trova la consegna dov’era: arriva allo stesso minuto', () => {
  const state = newShop()
  must(state, buying(fridge))
  pass(state, 70)
  const again = unpack(JSON.parse(JSON.stringify(pack(state))))
  pass(state, HOUR)
  pass(again, HOUR)
  assert.equal(again.furniture.at(-1)!.state, 'parcel')
  assert.equal(fingerprint(again), fingerprint(state))
})

test('sulla sagoma si cammina, sul pacco no (CO-52)', () => {
  const state = newShop()
  must(state, buying(['wall-shelf-small', 5, 6, S]))
  must(state, go(5, 6))
  pass(state, 10)
  assert.deepEqual(inLot(ownerOf(state).cell), [5, 6])
  assert.ok(planOf(state).furniture.length > 0)
})

test('due partite con gli stessi acquisti sono la stessa partita', () => {
  const play = () => {
    const state = createGame(MARTA)
    apply(state, buying(fridge)); apply(state, buying(shelf)); advance(state, state.now + 100_000)
    return fingerprint(state)
  }
  assert.equal(play(), play())
})
