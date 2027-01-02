// Ciò che si può fare a qualunque ora e in qualunque momento: salvare (PA-95), e il lavoro con la merce a negozio chiuso (ME-11). E quanti
// ripiani ha un arredo (ME-12).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FURNITURE } from '../../src/catalog'
import { advance, fingerprint, pack, readPage, unpack, type State } from '../../src/rules'
import { canBuy } from '../../src/rules/growth/open'
import type { FurniturePage } from '../../src/shared/pages/furniture'
import { inHand, label, restock, whole, work } from './errands'
import { E, S, buy, put } from './placing'
import { must, newShop, order, pass, sound } from './shop'
import { atDock, onShelves, toDock, toShelf } from './stock'
import { shopper } from './visits'

const reopened = (state: State): State => unpack(JSON.parse(JSON.stringify(pack(state))) as ReturnType<typeof pack>)

test('PA-95: si salva anche con un cliente che paga, un arredo e della merce in viaggio, e un collo in mano: riaperta, la partita va avanti uguale', () => {
  const state = newShop(), till = put(state, ['checkout-compact', 9, 9, E]), shelf = put(state, ['wall-shelf-small', 4, 2, S]), other = put(state, ['wall-shelf-small', 6, 2, S])
  toShelf(state, till, 1, 'paper-bags', 100)
  toShelf(state, shelf, 1, 'penne', 6)
  label(state, other, 'rice')
  toDock(state, 0, 'rice', 10)
  must(state, restock(other, 1))
  while (inHand(state).length === 0) pass(state, 0.1)
  must(state, work({ kind: 'serve', station: till }))
  must(state, { do: 'owner.sort', task: state.tasks[1].id, before: state.tasks[0].id })
  buy(state, ['wall-shelf-small', 8, 2, S])
  must(state, { do: 'goods.order', lines: [{ product: 'rice', crates: 1 }], cost: 2_200 })
  const customer = shopper(state, ['penne'], [4, 5])
  while (!state.people.some(({ gesture }) => gesture?.kind === 'scan')) pass(state, 0.1)
  // tutto insieme, a metà di un gesto
  advance(state, state.now + 50)
  assert.deepEqual([inHand(state).length, state.furniture.at(-1)!.state, state.deliveries.length, customer.goods.length], [1, 'ghost', 1, 1])
  const again = reopened(state)
  assert.deepEqual(again, state)
  for (const one of [state, again]) advance(one, one.now + 120_000)
  assert.equal(fingerprint(again), fingerprint(state))
  assert.deepEqual([state.money.days[0].receipts, state.deliveries.length], [1, 0], 'e intanto tutto è andato in fondo')
  sound(state)
})

test('ME-11: a negozio chiuso, e di notte, si ordina, la merce arriva, e si rifornisce', () => {
  const state = newShop(), shelf = put(state, ['wall-shelf-small', 4, 2, S])
  label(state, shelf, 'rice')
  advance(state, 26 * 60_000)
  assert.equal(state.shop.state, 'closed')
  must(state, { do: 'goods.order', lines: [{ product: 'rice', crates: 1 }], cost: 2_200 })
  while (state.deliveries.length > 0) pass(state, 1)
  assert.ok(state.now < 30 * 60_000, 'è ancora notte')
  assert.deepEqual([atDock(state)[0], state.shop.state], [['rice', 10], 'closed'])
  whole(state, restock(shelf, 1))
  assert.deepEqual([onShelves(state, shelf), atDock(state)[0], state.shop.state], [[['rice', 10]], null, 'closed'])
})

test('ME-12: ogni arredo ha tanti ripiani quanti ne dice il catalogo, ognuno con il suo prodotto; lo scaffale piccolo ne ha uno', () => {
  const state = newShop()
  assert.deepEqual(Object.fromEntries(FURNITURE.filter(({ id }) => canBuy(state, id)).map(({ id, shelves }) => [id, shelves])), {
    'checkout-compact': 1, 'cold-storage-rack': 2, 'fridge-double-door': 10, 'fridge-single-door': 5, 'gondola-small': 2, 'storage-rack-small': 2, 'wall-shelf-large': 1, 'wall-shelf-small': 1,
    // gli scaffali del giro 1 della fase 2
    'basket-shelf': 4, 'corner-shelf-inner': 1, 'corner-shelf-outer': 1, 'display-shelf-low': 2, 'end-cap': 1, 'gondola-large': 8, 'gondola-low': 2, 'heavy-duty-shelf': 2,
    'pegboard-panel': 4, 'slanted-shelf': 3, 'split-shelf': 5, 'wall-shelf-tall': 2,
    // cestini e carrelli non tengono merce
    'basket-stand-large': 0, 'basket-stand-small': 0, 'cart-row': 0, 'cart-row-large': 0, 'kids-cart-row': 0, 'rolling-basket-stack': 0,
  })
  const small = put(state, ['wall-shelf-small', 2, 2, S]), gondola = put(state, ['gondola-small', 5, 6, S])
  label(state, gondola, 'rice', 'salt')
  label(state, small, 'penne')
  const shelves = (id: number) => (readPage(state, { page: 'furniture', of: id }) as FurniturePage).shelves.map((shelf) => shelf.label)
  assert.deepEqual([shelves(small), shelves(gondola)], [['penne'], ['rice', 'salt']])
  assert.equal(order(state, { do: 'shelf.assign', furniture: small, shelves: [2], product: 'rice' }).ok, false, 'un secondo ripiano non c’è')
})
