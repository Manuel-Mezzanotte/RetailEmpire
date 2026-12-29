// L'olio d'oliva si vendeva dalla partenza, e adesso si compra più avanti (decisione 83). Una partita cominciata prima può averne ancora in
// magazzino o su un ripiano: si apre, si vende fino all'ultima bottiglia, e non se ne ordina altro.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { getProduct } from '../../src/catalog'
import { advance, pack, readPage, snapshot, unpack, type SavedGame, type State } from '../../src/rules'
import { whereIs } from '../../src/rules/goods/count'
import type { AssignPage } from '../../src/shared/pages/assign'
import type { NoticesPage } from '../../src/shared/pages/notices'
import type { OrderPage } from '../../src/shared/pages/order'
import type { PricesPage } from '../../src/shared/pages/prices'
import type { ProductPage } from '../../src/shared/pages/product'
import { assign, instead, label, restock, work } from './errands'
import { E, S, put, shopWith } from './placing'
import { must, newShop, order, sound } from './shop'
import { onTheWay, toDock, toShelf } from './stock'

const OIL = 'olive-oil', HOUR = 60_000, DAY = 24 * HOUR
const left = (state: State): number => Object.values(whereIs(state)(OIL)).reduce((sum, units) => sum + units, 0)
/** Quanti ne sono finiti su uno scontrino, da sempre: il registro tiene solo gli ultimi giorni. */
const sold = (state: State): number => state.history.goods.find(({ product }) => product === OIL)?.billed ?? 0
const priced = (state: State): boolean => (readPage(state, { page: 'prices' }) as PricesPage).items.some(({ product }) => product === OIL)
const ordered = (state: State): boolean => (readPage(state, { page: 'order' }) as OrderPage).items.some(({ product }) => product === OIL)
const page = (state: State): ProductPage => readPage(state, { page: 'product', of: OIL }) as ProductPage
const choices = (state: State, furniture: number): readonly string[] => (readPage(state, { page: 'assign', of: furniture, shelves: [1] }) as AssignPage).choices.map(({ product }) => product)
const missing = (state: State): readonly unknown[] => (readPage(state, { page: 'notices' }) as NoticesPage).notices.filter(({ code, about }) => code === 'product.missing' && about === OIL)
const nope = { ok: false, why: { code: 'impossible' } }

/** Come una partita di prima: 24 bottiglie in magazzino, le buste alla cassa, e uno scaffale con la pasta. */
function oldGame() {
  const state = shopWith(['checkout-compact', 9, 9, E], ['storage-rack-small', 16, 2, S]), [till, rack] = state.furniture.slice(-2).map(({ id }) => id)
  const pasta = put(state, ['wall-shelf-small', 2, 2, S]), shelf = put(state, ['wall-shelf-small', 4, 2, S])
  toShelf(state, till, 1, 'paper-bags', 500)
  toShelf(state, rack, 1, OIL, 24)
  label(state, pasta, 'spaghetti')
  return { state, till, shelf }
}

test('decisione 83: chi comincia adesso l’olio non lo trova da nessuna parte, e non lo può ordinare né assegnare', () => {
  const state = newShop(), shelf = put(state, ['wall-shelf-small', 4, 2, S])
  assert.deepEqual([ordered(state), priced(state), choices(state, shelf).includes(OIL)], [false, false, false])
  assert.deepEqual(order(state, assign(shelf, [1], OIL)), nope)
  assert.deepEqual(order(state, { do: 'goods.order', lines: [{ product: OIL, crates: 1 }], cost: 4_040 }), nope)
  assert.deepEqual(order(state, { do: 'price.set', product: OIL, price: 500 }), nope)
  assert.deepEqual([getProduct(OIL).price, getProduct(OIL).cost], [490, 320])
})

test('decisione 83: le bottiglie già in magazzino si assegnano, si vendono fino all’ultima, e i conti tornano; riordinarle no', () => {
  const { state, till, shelf } = oldGame(), serve = work({ kind: 'serve', station: till })
  assert.deepEqual([ordered(state), priced(state), choices(state, shelf).includes(OIL)], [false, true, true])
  assert.deepEqual([page(state).stockroom, page(state).can.order], [24, { code: 'impossible' }])
  assert.deepEqual(order(state, { do: 'goods.order', lines: [{ product: OIL, crates: 1 }], cost: 4_040 }), nope)
  must(state, assign(shelf, [1], OIL))
  must(state, { do: 'price.set', product: OIL, price: 450 })
  // il nodo dell'olio non c'è ancora: assegnarlo non fa chiedere anche il caffè e i pomodori
  assert.deepEqual(state.growth.families.map(({ node }) => node), ['start'])
  must(state, restock(shelf, 1))
  must(state, { do: 'shop.open' })
  must(state, serve)
  for (const end = state.now + 40 * DAY; left(state) > 0 && state.now < end;) {
    // sul ripiano ce ne stanno venti: le ultime le porta quando si è svuotato
    if (whereIs(state)(OIL).onShelf === 0 && whereIs(state)(OIL).inStockroom > 0 && state.tasks.length < 2) { instead(state, restock(shelf, 1)); must(state, serve) }
    advance(state, state.now + 3 * HOUR)
    sound(state)
    assert.equal(left(state) + sold(state), 24, 'nessuna bottiglia nasce o sparisce')
  }
  assert.deepEqual([left(state), sold(state)], [0, 24])
  // finito, il cartellino resta (ME-49): nessuno lo chiede più, nessun avviso dice di ordinarlo, e il ripiano si dà ad altro
  advance(state, state.now + 2 * DAY)
  sound(state)
  assert.deepEqual([missing(state), priced(state), ordered(state), state.visits.photo?.asked.includes(OIL) ?? false], [[], false, false, false])
  assert.deepEqual([page(state).displayed, page(state).can.order], [0, { code: 'impossible' }])
  assert.equal(Object.hasOwn(snapshot(state).prices, OIL), true, 'la vista conosce il prezzo di ciò che è costruito')
  assert.deepEqual(order(state, assign(shelf, [1], OIL)), nope)
  must(state, assign(shelf, [1], 'rice'))
})

test('decisione 83: conta anche l’olio in viaggio o allo scarico, e una partita così si salva e si riapre', () => {
  for (const arrive of [(state: State) => { onTheWay(state, 30, [[OIL, 12]]) }, (state: State) => { toDock(state, 0, OIL, 12) }]) {
    const state = newShop(), shelf = put(state, ['wall-shelf-small', 4, 2, S])
    arrive(state)
    must(state, assign(shelf, [1], OIL))
    const again = unpack(JSON.parse(JSON.stringify(pack(state))) as SavedGame)
    sound(again)
    assert.deepEqual([left(again), choices(again, shelf).includes(OIL)], [12, true])
  }
})

test('decisione 83: nelle partite messe da parte l’olio c’è ancora tutto; dove era già finito, l’avviso di ordinarlo si chiude', () => {
  const read = (name: string): State => unpack(JSON.parse(readFileSync(path.resolve(import.meta.dirname, `../saves/${name}.format-4.json`), 'utf8')) as SavedGame)
  const plan = read('full-plan'), rack = plan.furniture.find(({ model, shelves }) => model.startsWith('storage') && shelves.some(({ product }) => product === OIL))!
  assert.deepEqual([left(plan), priced(plan), whereIs(plan)(OIL).inStockroom], [86, true, 24])
  must(plan, assign(rack.id, [2], OIL))
  const tenth = read('tenth-day')
  assert.ok(tenth.furniture.some(({ shelves }) => shelves.some(({ label: its }) => its === OIL)))
  advance(tenth, tenth.now + HOUR)
  sound(tenth)
  assert.deepEqual([left(tenth), missing(tenth)], [0, []])
})
