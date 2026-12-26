// Le buste di carta: viaggiano come un prodotto, e non lo sono (cap. 3, ME-111 e ME-112).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CannotOpen, fingerprint, pack, readPage, snapshot, unpack, type SavedGame, type State } from '../../src/rules'
import { applyDev } from '../../src/rules/commands/dev'
import { getById } from '../../src/rules/state'
import { lot, type Id } from '../../src/shared/basics'
import type { FurniturePage } from '../../src/shared/pages/furniture'
import { assign, restock, whole, work } from './errands'
import { E, N, S, put } from './placing'
import { must, newShop, order, pass, sound } from './shop'
import { atDock, onShelves, toDock, toShelf } from './stock'

const BAGS = 'paper-bags'
const till = (state: State, row = 9): Id => put(state, ['checkout-compact', 9, row, E])
const shelvesOf = (state: State, id: Id) => getById(state.furniture, id, 'l’arredo').shelves

test('ME-111 e ME-112: le buste si ordinano a colli, aspettano allo scarico o in magazzino, e si portano alla cassa, che tiene solo quelle', () => {
  const state = newShop(), checkout = till(state), other = till(state, 6), shelf = put(state, ['wall-shelf-small', 4, 2, S]), start = state.money.balance
  // sei colli da cento, a cinque centesimi la busta, più il trasporto
  const cost = 6 * (100 * 5 + 50) + 150
  must(state, { do: 'goods.order', lines: [{ product: BAGS, crates: 6 }], cost })
  pass(state, 120)
  assert.deepEqual([start - state.money.balance, atDock(state)], [cost, Array.from({ length: 6 }, () => [BAGS, 100])])
  const rack = put(state, ['storage-rack-small', 15, 2, S])
  whole(state, work({ kind: 'store' }))
  assert.deepEqual([atDock(state).every((spot) => spot === null), onShelves(state, rack)], [true, [null, [BAGS, 600]]])
  // una cassa ne tiene cinquecento, e quelle dell'altra non contano
  whole(state, restock(checkout, 1))
  assert.deepEqual([onShelves(state, checkout), onShelves(state, other), onShelves(state, rack)], [[[BAGS, 500]], [null], [null, [BAGS, 100]]])
  const no = { ok: false, why: { code: 'impossible' } }
  assert.deepEqual([assign(checkout, [1], 'rice'), assign(checkout, [1], null), assign(shelf, [1], BAGS)].map((command) => order(state, command)), [no, no, no])
})

test('il ripiano di una cassa nasce vuoto e già delle buste, una volta per cassa; quello degli altri arredi non è di nessuno', () => {
  const born = (model: string) => { const state = newShop(); return shelvesOf(state, put(state, [model, 5, 5, S])) }
  const bags = { label: BAGS, product: null, units: 0 }
  for (const model of ['checkout-compact', 'checkout-belt-short', 'checkout-belt-long', 'checkout-express', 'self-checkout-single']) assert.deepEqual(born(model), [bags], model)
  assert.deepEqual(born('self-checkout-island'), [bags, bags, bags, bags], 'un’isola sono quattro casse')
  assert.deepEqual(born('self-checkout-desk'), [], 'il banco di chi assiste non è una cassa')
  for (const model of ['wall-shelf-small', 'fridge-double-door', 'storage-rack-small']) assert.ok(born(model).length > 0 && born(model).every(({ label }) => label === null), model)
  // comprata davvero, il cartellino resta suo dalla sagoma in poi
  const state = newShop(), bought = must(state, { do: 'furniture.buy', model: 'checkout-compact', place: { ...lot(9, 9), facing: E }, cost: 60_000 })
  pass(state, 121)
  must(state, { do: 'furniture.move', furniture: bought, place: { ...lot(9, 7), facing: E } })
  assert.deepEqual([getById(state.furniture, bought, 'l’arredo').state, shelvesOf(state, bought)], ['parcel', [bags]])
})

test('le buste fanno la strada di ogni merce, dallo scarico alla mano alla cassa: ce ne stanno 500, e a terra cento per posto', () => {
  const state = newShop(), checkout = till(state)
  toShelf(state, checkout, 1, BAGS, 500)
  toDock(state, 0, BAGS, 100)
  sound(state)
  assert.deepEqual([onShelves(state, checkout), atDock(state)[0], state.history.goods], [[[BAGS, 500]], [BAGS, 100], [{ product: BAGS, bought: 600, sold: 0, today: 0, billed: 0 }]])
  assert.throws(() => toDock(state, 0, BAGS, 1), /paper-bags/)
  assert.throws(() => toShelf(newShop(), 0, 1, BAGS, 1), /l’arredo/)
  const full = newShop(), one = till(full)
  toShelf(full, one, 1, BAGS, 500)
  assert.throws(() => toShelf(full, one, 1, BAGS, 1), /paper-bags/)
})

test('a una cassa non si dà un prodotto, e in sala le buste non stanno in nessun altro arredo; in un deposito sì', () => {
  const furnish = (model: string, col: number, product: string) => applyDev(newShop(), { do: 'dev.furniture', model, place: { ...lot(col, 3), facing: S }, goods: [{ product, units: 1 }] })
  assert.deepEqual(furnish('checkout-compact', 5, 'spaghetti'), { ok: false, why: { code: 'impossible' } })
  for (const model of ['wall-shelf-small', 'fridge-single-door']) assert.deepEqual(furnish(model, 5, BAGS), { ok: false, why: { code: 'impossible' } }, model)
  assert.ok(furnish('checkout-compact', 5, BAGS).ok)
  assert.ok(furnish('storage-rack-small', 17, BAGS).ok)
})

test('la scheda di una cassa: le sue buste su 500; se non ne ha dice che mancano lì, anche se la cassa accanto le ha', () => {
  const state = newShop(), [one, other] = [till(state, 9), till(state, 7)]
  toShelf(state, one, 1, BAGS, 340)
  const card = (id: Id) => {
    const { says, shelves } = readPage(state, { page: 'furniture', of: id }) as FurniturePage
    return { says, shelves: shelves.map(({ product, label, units, holds, missing }) => ({ product, label, units, holds, missing })) }
  }
  assert.deepEqual(card(one), { says: { code: 'nothing.missing' }, shelves: [{ product: BAGS, label: BAGS, units: 340, holds: 500, missing: false }] })
  assert.deepEqual(card(other), { says: { code: 'bags.missing' }, shelves: [{ product: BAGS, label: BAGS, units: 0, holds: 500, missing: true }] })
  // in un'isola basta una delle quattro casse rimasta senza
  const shop = newShop(), island = put(shop, ['self-checkout-island', 5, 5, S])
  for (const shelf of [1, 2, 4]) toShelf(shop, island, shelf, BAGS, 5)
  const { says, shelves } = readPage(shop, { page: 'furniture', of: island }) as FurniturePage
  assert.deepEqual([says, shelves.map(({ missing }) => missing)], [{ code: 'bags.missing' }, [false, false, true, false]])
  assert.deepEqual(snapshot(state).furniture.slice(-2).map(({ now }) => now.shelves), [[{ product: BAGS, units: 340 }], [{ product: BAGS, units: 0 }]])
})

test('CO-72: vendendo una cassa le sue buste vanno in magazzino, e quelle che non ci stanno allo scarico, cento per posto', () => {
  const state = newShop(), checkout = till(state), rack = put(state, ['storage-rack-small', 17, 2, S])
  toShelf(state, checkout, 1, BAGS, 500)
  // un modulo è di un altro prodotto; nell'altro, che ne terrebbe mille, resta posto per 250
  shelvesOf(state, rack)[0].label = 'rice'
  toShelf(state, rack, 2, BAGS, 750)
  toDock(state, 0, BAGS, 80)
  must(state, { do: 'furniture.sell', furniture: checkout, value: 0 })
  assert.deepEqual(onShelves(state, rack), [null, [BAGS, 1_000]])
  assert.deepEqual(atDock(state), [[BAGS, 100], [BAGS, 100], [BAGS, 100], [BAGS, 30], null, null])
})

test('le buste non hanno un prezzo, e non aprono la famiglia di chi si vende dalla partenza', () => {
  const state = newShop()
  assert.ok(applyDev(state, { do: 'dev.furniture', model: 'checkout-compact', place: { ...lot(9, 9), facing: E }, goods: [{ product: BAGS, units: 100 }] }).ok)
  assert.deepEqual([Object.keys(snapshot(state).prices).length, BAGS in snapshot(state).prices, state.growth.families], [20, false, []])
  // gli spaghetti invece sì: sono della stessa famiglia, quella che c'è da subito
  assert.ok(applyDev(state, { do: 'dev.furniture', model: 'wall-shelf-small', place: { ...lot(5, 5), facing: N }, goods: [{ product: 'spaghetti', units: 1 }] }).ok)
  assert.deepEqual(state.growth.families, [{ node: 'start', since: 1 }])
})

test('una partita con le buste in una cassa si salva e si riapre uguale; una di prima, dove la cassa non aveva un ripiano, dice perché non si apre', () => {
  const state = newShop(), checkout = till(state)
  toShelf(state, checkout, 1, BAGS, 340)
  toDock(state, 2, BAGS, 100)
  const file = (from: State): SavedGame => JSON.parse(JSON.stringify(pack(from)))
  assert.equal(fingerprint(unpack(file(state))), fingerprint(state))
  const old = newShop(), bare = till(old)
  shelvesOf(old, bare).length = 0
  assert.throws(() => unpack(file(old)), (error) => error instanceof CannotOpen && /i ripiani sono 0, checkout-compact ne ha 1/.test(error.message))
})
