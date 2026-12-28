// L'ultimo collo di buste (cap. 3, ME-113): si ordina sempre, e allo scarico ha un posto suo.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cellBeside } from '../../src/rules/plan/cells'
import { pack, readPage, snapshot, unpack, type State } from '../../src/rules'
import { moveUnits } from '../../src/rules/goods/move'
import { noticesOf } from '../../src/rules/notices/shown'
import { ownerOf } from '../../src/rules/people/owner'
import { pay } from '../../src/rules/money/pay'
import { cellNumber, lot, type Id } from '../../src/shared/basics'
import type { OrderLine } from '../../src/shared/commands'
import type { CartPage } from '../../src/shared/pages/cart'
import type { DockPage } from '../../src/shared/pages/dock'
import { restock, whole, work } from './errands'
import { E, S, put } from './placing'
import { must, newShop, order, pass, sound } from './shop'
import { atDock, onShelves, onTheWay, toDock, toShelf } from './stock'

const BAGS = 'paper-bags', ONE = [{ product: BAGS, crates: 1 }], FULL = Array.from({ length: 6 }, () => ['rice', 10])
const buy = (lines: readonly OrderLine[], cost: number) => ({ do: 'goods.order', lines, cost }) as const
const left = (state: State, balance: number): void => pay(state, { kind: 'works', amount: balance - state.money.balance, about: null })
/** Lo scarico pieno di riso, e nessuno scaffale nel retro. */
const crowded = (state: State): void => { for (let crate = 0; crate < 6; crate++) toDock(state, crate, 'rice', 10) }
const till = (state: State): Id => put(state, ['checkout-compact', 9, 9, E])
const cartOf = (state: State, cart: readonly OrderLine[]): CartPage => readPage(state, { page: 'cart', cart }) as CartPage
/** Riletta dal disco è la stessa partita. */
const reopened = (state: State): State => unpack(pack(state))

test('ME-113, SO-14, SC-78: senza buste un loro collo si ordina con qualunque saldo, che va sotto zero e si legge prima di pagare', () => {
  const state = newShop()
  left(state, 300)
  const { after, total, can, dock } = cartOf(state, ONE)
  assert.deepEqual([after, total, can.pay, dock], [-400, 700, null, 1])
  must(state, buy(ONE, 700))
  assert.equal(state.money.balance, -400)
  // le buste adesso sono in viaggio: tornano le regole di sempre, anche in rosso
  assert.deepEqual(order(state, buy(ONE, 700)), { ok: false, why: { code: 'money.short', missing: 1_100 } })
  assert.equal(cartOf(state, ONE).after, null)
  sound(state)
})

test('ME-113: passa solo un collo, e solo di buste: due, o uno insieme al riso, no', () => {
  const state = newShop()
  left(state, 300)
  assert.deepEqual(order(state, buy([{ product: BAGS, crates: 2 }], 1_250)), { ok: false, why: { code: 'money.short', missing: 950 } })
  const both = [{ product: 'rice', crates: 1 }, ...ONE], { total, after } = cartOf(state, both)
  assert.deepEqual([order(state, buy(both, total)), after], [{ ok: false, why: { code: 'money.short', missing: total - 300 } }, null])
  assert.equal(state.money.balance, 300)
})

for (const [where, place] of [
  ['in una cassa', (state) => toShelf(state, till(state), 1, BAGS, 1)],
  ['in un modulo', (state) => toShelf(state, put(state, ['storage-rack-small', 15, 2, S]), 2, BAGS, 1)],
  ['allo scarico', (state) => toDock(state, 0, BAGS, 1)],
  ['in viaggio', (state) => { onTheWay(state, 60, [[BAGS, 100]]) }],
  ['in mano', (state) => { toDock(state, 0, BAGS, 1); moveUnits(state, { product: BAGS, units: 1, from: { at: 'atDock', crate: 0 }, to: { at: 'carried', person: ownerOf(state).id } }) }],
] as const satisfies readonly (readonly [string, (state: State) => void])[]) {
  test(`ME-113: basta una busta ${where} e un collo si paga come tutto il resto`, () => {
    const state = newShop()
    place(state)
    left(state, 300)
    assert.deepEqual(order(state, buy(ONE, 700)), { ok: false, why: { code: 'money.short', missing: 400 } })
  })
}

test('ME-32, ME-113: con lo scarico pieno l’ordine più piccolo è il collo di buste da solo', () => {
  const state = newShop()
  crowded(state)
  for (const lines of [[{ product: 'rice', crates: 2 }, ...ONE], [{ product: BAGS, crates: 3 }]]) {
    const { smaller, can } = cartOf(state, lines), over = lines.reduce((sum, { crates }) => sum + crates, 0) - 1
    assert.deepEqual([smaller, can.pay], [ONE, { code: 'order.noRoom', crates: over, fits: 1 }])
  }
  // senza buste nel carrello non c'è niente da proporre
  assert.deepEqual(cartOf(state, [{ product: 'rice', crates: 1 }]).smaller, [])
})

test('ME-43, ME-113: con lo scarico pieno il collo va nel settimo posto, che nella partita, nella vista e nella scheda c’è solo finché serve', () => {
  const state = newShop(), checkout = till(state), dockOf = () => (readPage(state, { page: 'dock' }) as DockPage)
  crowded(state)
  assert.deepEqual([snapshot(state).dock.length, dockOf().crates.length, dockOf().says], [6, 6, { code: 'dock.full' }])
  must(state, buy(ONE, 700))
  pass(state, 120)
  assert.deepEqual([atDock(state), state.deliveries], [[...FULL, [BAGS, 100]], []])
  assert.deepEqual([snapshot(state).dock[6], dockOf().crates[6], dockOf().says], [{ product: BAGS, units: 100 }, { product: BAGS, units: 100, holds: 100 }, { code: 'dock.full' }])
  sound(state)
  assert.deepEqual(reopened(state), state)
  // non è un posto libero: con uno dei sei vuoto un collo solo ci sta, due no
  assert.deepEqual(order(state, buy([{ product: 'rice', crates: 1 }], cartOf(state, [{ product: 'rice', crates: 1 }]).total)), { ok: false, why: { code: 'order.noRoom', crates: 1, fits: 0 } })
  whole(state, restock(checkout, 1))
  assert.deepEqual([atDock(state), onShelves(state, checkout), snapshot(state).dock.length], [FULL, [[BAGS, 100]], 6])
  sound(state)
})

test('ME-07, ME-43: finché le sue buste sono in mano il settimo posto resta, vuoto e fuori dalla vista; se tornano indietro ci tornano', () => {
  const state = newShop(), checkout = till(state), owner = ownerOf(state)
  crowded(state)
  must(state, buy(ONE, 700))
  pass(state, 120)
  must(state, restock(checkout, 1))
  // le va a prendere: si ferma accanto alla loro casella, girato verso di lei
  for (let ticks = 0; owner.gesture?.kind !== 'take'; ticks++) { assert.ok(ticks < 600); pass(state, 0.1) }
  assert.equal(cellBeside(owner.cell, owner.facing), cellNumber(lot(20, 11)))
  while (owner.goods.length === 0) pass(state, 0.1)
  assert.deepEqual([state.dock.length, state.dock[6], snapshot(state).dock.length], [7, null, 6])
  sound(state)
  assert.deepEqual(reopened(state), state)
  must(state, { do: 'owner.stop' })
  whole(state, work({ kind: 'putBack' }))
  assert.deepEqual([atDock(state), owner.goods], [[...FULL, [BAGS, 100]], []])
  sound(state)
})

test('ME-35: le ultime buste scendono sempre: se in negozio non ce n’è più nessuna un loro collo va nel settimo posto, il resto aspetta', () => {
  const state = newShop(), rice = 'rice'
  crowded(state)
  onTheWay(state, 30, [[rice, 10], [BAGS, 200]])
  pass(state, 31)
  assert.deepEqual([atDock(state)[6], state.deliveries.map(({ goods }) => goods)], [[BAGS, 100], [[{ product: rice, units: 10 }, { product: BAGS, units: 100 }]]])
  sound(state)
  // e se una cassa ne ha ancora aspettano tutte, finché esce l'ultima
  const other = newShop(), checkout = till(other)
  toShelf(other, checkout, 1, BAGS, 1)
  crowded(other)
  onTheWay(other, 30, [[BAGS, 100]])
  pass(other, 31)
  assert.deepEqual([other.dock.length, other.deliveries.length], [6, 1])
})

test('SC-131: se in un’altra cassa di buste ce n’è ancora, l’avviso non manda a un ordine rifiutato: prima il posto, poi i soldi', () => {
  const state = newShop(), empty = till(state), other = put(state, ['checkout-compact', 9, 5, E])
  toShelf(state, other, 1, BAGS, 60)
  const says = () => { pass(state, 1); const { data: { then, missing }, goTo } = noticesOf(state).find(({ code, about }) => code === 'checkout.bags' && about === empty)!; return [then, missing, goTo] }
  const goods = { page: { page: 'product', of: BAGS } }
  assert.deepEqual(says(), ['order', undefined, goods])
  left(state, 400)
  assert.deepEqual(says(), ['tooPoor', 300, goods])
  crowded(state)
  assert.deepEqual(says(), ['makeRoom', undefined, { cell: lot(18, 9), page: { page: 'dock' } }])
  left(state, 100_000)
  assert.equal(says()[0], 'makeRoom')
  assert.deepEqual(reopened(state), state)
})
