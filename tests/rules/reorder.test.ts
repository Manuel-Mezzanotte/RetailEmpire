// La scorta: minimo, massimo, «Da riordinare» e quanti colli servono (ME-67…71, ME-105, ME-106). In un modulo dello scaffale piccolo del retro
// stanno 100 confezioni di spaghetti, o di penne; un collo ne ha 20.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PRODUCTS, fits, getFurniture, getGoods } from '../../src/catalog'
import { advance, pack, readPage, unpack, type State } from '../../src/rules'
import { apply } from '../../src/rules/commands/apply'
import { applyDev } from '../../src/rules/commands/dev'
import { canBuy } from '../../src/rules/growth/open'
import type { CatalogId, Id } from '../../src/shared/basics'
import type { BarPage } from '../../src/shared/pages/bar'
import type { CartPage } from '../../src/shared/pages/cart'
import type { OrderPage } from '../../src/shared/pages/order'
import type { ProductPage } from '../../src/shared/pages/product'
import type { Stock } from '../../src/shared/pages/stock'
import type { StockroomPage } from '../../src/shared/pages/stockroom'
import { S, put } from './placing'
import { dice } from './random-game'
import { must, newShop, order, sound } from './shop'
import { onTheWay, toDock, toHand, toShelf } from './stock'

const room = (state: State): StockroomPage => readPage(state, { page: 'stockroom' }) as StockroomPage
const bar = (state: State): number | undefined => (readPage(state, { page: 'bar' }) as BarPage).toReorder
/** La scorta di un prodotto, la stessa nelle tre pagine in cui si legge. */
function stock(state: State, product: CatalogId): Stock | undefined {
  const its = (readPage(state, { page: 'product', of: product }) as ProductPage).stock
  assert.deepEqual((readPage(state, { page: 'order' }) as OrderPage).items.find((item) => item.product === product)?.stock, its)
  const row = room(state).goods.find((one) => one.product === product)
  if (row) assert.deepEqual(row.stock, its)
  return its
}
const numbers = (state: State, product: CatalogId): readonly unknown[] => { const { have, min, max, space, crates } = stock(state, product)!; return [have, min, max, space, crates] }
const label = (state: State, furniture: Id, shelf: number, product: CatalogId | null): void => { must(state, { do: 'shelf.assign', furniture, shelves: [shelf], product }) }
/** Un negozio con uno scaffale del retro: gli spaghetti nel primo modulo, e tanti pezzi dentro. */
function shop(units = 0): { readonly state: State; readonly rack: Id } {
  const state = newShop(), rack = put(state, ['storage-rack-small', 15, 2, S])
  label(state, rack, 1, 'spaghetti')
  if (units > 0) toShelf(state, rack, 1, 'spaghetti', units)
  return { state, rack }
}
/** Ciò che si ordina oggi e sta in un modulo di quello scaffale. */
const storable = (state: State): readonly CatalogId[] => PRODUCTS.filter((goods) => canBuy(state, goods.id) && fits(getFurniture('storage-rack-small'), goods)).map(({ id }) => id)
const limits = (product: CatalogId, min: number, max: number) => ({ do: 'stock.limits', product, min, max }) as const

test('ME-67: finché non si cambiano, il minimo è un quinto dei moduli assegnati, per difetto, e il massimo quattro quinti, per eccesso', () => {
  const { state, rack } = shop(60)
  assert.deepEqual(stock(state, 'spaghetti'), { have: 60, min: 20, max: 80, space: 100, module: true, crates: 0 })
  // il sale: 125 pezzi in un modulo; con due moduli i numeri sono il doppio
  label(state, rack, 2, 'salt')
  assert.deepEqual(numbers(state, 'salt'), [0, 25, 100, 125, 5])
  label(state, rack, 2, 'spaghetti')
  assert.deepEqual(numbers(state, 'spaghetti'), [60, 40, 160, 200, 0])
  // 166 vasetti di ricotta in un modulo freddo: un quinto sono 33,2 e quattro quinti 132,8
  const cold = newShop()
  label(cold, put(cold, ['cold-storage-rack', 15, 2, S]), 1, 'ricotta')
  assert.deepEqual(numbers(cold, 'ricotta'), [0, 33, 133, 166, 11])
})

test('ME-70, ME-71: contano i pezzi in magazzino, allo scarico e in viaggio; arrivati al minimo servono i colli interi che stanno fino al massimo', () => {
  const { state } = shop(21)
  assert.deepEqual(numbers(state, 'spaghetti'), [21, 20, 80, 100, 0])
  const low = shop(20).state
  assert.deepEqual([numbers(low, 'spaghetti'), bar(low)], [[20, 20, 80, 100, 3], 1], 'fino a 80 mancano 60 pezzi: tre colli')
  assert.deepEqual(numbers(shop(1).state, 'spaghetti'), [1, 20, 80, 100, 3])
  // allo scarico e in viaggio sì; sul ripiano e in mano no: il magazzino non dipende dai ripiani (ME-68)
  toShelf(low, put(low, ['wall-shelf-small', 2, 2, S]), 1, 'spaghetti', 9)
  toHand(low, 'spaghetti', 20)
  assert.equal(stock(low, 'spaghetti')!.have, 20)
  toDock(low, 0, 'spaghetti', 5)
  assert.deepEqual([numbers(low, 'spaghetti'), bar(low)], [[25, 20, 80, 100, 0], undefined])
  const coming = shop(1).state
  onTheWay(coming, 60, [['spaghetti', 20]])
  assert.deepEqual(numbers(coming, 'spaghetti'), [21, 20, 80, 100, 0])
  // almeno un collo, anche se sopra il massimo: 15 pezzi, al massimo 30
  const tight = shop(15).state
  must(tight, limits('spaghetti', 10, 30))
  assert.equal(stock(tight, 'spaghetti')!.crates, 0)
  const last = shop(10).state
  must(last, limits('spaghetti', 10, 30))
  assert.deepEqual(numbers(last, 'spaghetti'), [10, 10, 30, 100, 1])
})

test('ME-68, ME-69: i due numeri si cambiano, valgono da subito e si salvano; chi chiede troppo legge fin dove può andare', () => {
  const { state } = shop(60), range = (which: 'min' | 'max', from: number, to: number) => ({ code: 'stock.range', which, from, to })
  must(state, limits('spaghetti', 60, 100))
  assert.deepEqual(numbers(state, 'spaghetti'), [60, 60, 100, 100, 2])
  assert.deepEqual(numbers(unpack(JSON.parse(JSON.stringify(pack(state)))), 'spaghetti'), [60, 60, 100, 100, 2])
  // il massimo da un collo a quanto ci sta; il minimo da 0 al massimo meno un collo
  const why = (min: number, max: number): unknown => { const reply = order(state, limits('spaghetti', min, max)); return reply.ok ? null : reply.why }
  assert.deepEqual([why(0, 101), why(0, 19), why(61, 80), why(-1, 80), why(200, 300)], [range('max', 20, 100), range('max', 20, 100), range('min', 0, 60), range('min', 0, 60), range('max', 20, 100)])
  assert.deepEqual(numbers(state, 'spaghetti'), [60, 60, 100, 100, 2], 'un rifiuto non cambia niente')
  assert.deepEqual([why(0, 20), stock(state, 'spaghetti')!.max, why(80, 100), stock(state, 'spaghetti')!.min, state.limits.length], [null, 20, null, 80, 1])
})

test('ME-69: tolti dei moduli, il massimo scelto scende a quanto ci sta, e il minimo solo se serve', () => {
  const numbersAfter = (min: number): readonly unknown[] => {
    const { state, rack } = shop(60)
    label(state, rack, 2, 'spaghetti')
    must(state, limits('spaghetti', min, 200))
    label(state, rack, 2, null)
    sound(state)
    return numbers(state, 'spaghetti')
  }
  assert.deepEqual([numbersAfter(90), numbersAfter(10)], [[60, 80, 100, 100, 2], [60, 10, 100, 100, 0]])
})

test('ME-105: senza un modulo il massimo è il posto in vendita e il minimo la metà, e non si scelgono; contano anche i pezzi esposti e in mano', () => {
  const state = newShop(), shelf = put(state, ['wall-shelf-small', 2, 2, S])
  toShelf(state, shelf, 1, 'penne', 9)
  const { shelves } = readPage(state, { page: 'product', of: 'penne' }) as ProductPage, space = shelves[0].holds, half = Math.floor(space / 2)
  assert.deepEqual(stock(state, 'penne'), { have: 9, min: half, max: space, space, module: false, crates: 9 > half ? 0 : Math.max(1, Math.floor((space - 9) / 20)) })
  label(state, put(state, ['wall-shelf-small', 4, 2, S]), 1, 'penne')
  assert.deepEqual([stock(state, 'penne')!.space, stock(state, 'penne')!.min], [space * 2, space])
  toHand(state, 'penne', 20)
  toDock(state, 0, 'penne', 3)
  assert.equal(stock(state, 'penne')!.have, 9 + 20 + 3)
  for (const product of ['penne', 'rice', 'paper-bags', 'olive-oil']) assert.deepEqual(apply(state, limits(product, 0, 20)), { ok: false, why: { code: 'impossible' } })
})

test('ME-70: non ha una scorta un prodotto senza un modulo né un ripiano, né le buste di carta', () => {
  const { state, rack } = shop(), till = put(state, ['checkout-compact', 9, 9, S])
  toShelf(state, till, 1, 'paper-bags', 5)
  label(state, rack, 2, 'paper-bags')
  toDock(state, 0, 'rice', 5)
  assert.deepEqual(['rice', 'paper-bags'].map((product) => stock(state, product)), [undefined, undefined])
  // un arredo ancora nel pacco non ha posto per nessuno
  state.furniture.push({ ...structuredClone(state.furniture.find(({ id }) => id === rack)!), id: state.nextId++, number: 2, state: 'parcel', place: { col: 64, row: 60, floor: 0, facing: S } })
  assert.equal(stock(state, 'spaghetti')!.space, 100)
})

test('ME-70, ME-106: in «Magazzino» ciò che è da riordinare sta in cima, anche se nel retro non ce n’è; e si legge quanti moduli sono liberi', () => {
  const state = newShop()
  assert.equal('freeModules' in room(state), false, 'senza uno scaffale')
  const rack = put(state, ['storage-rack-small', 15, 2, S]), free = getFurniture('storage-rack-small').shelves
  assert.equal(room(state).freeModules, free)
  toShelf(state, rack, 1, 'flour', 50)
  label(state, rack, 2, 'spaghetti')
  toShelf(state, rack, 2, 'spaghetti', 60)
  // un ripiano di penne vuoto: nel retro non ce n'è nemmeno una
  label(state, put(state, ['wall-shelf-small', 2, 2, S]), 1, 'penne')
  assert.deepEqual([room(state).goods.map(({ product }) => product), room(state).freeModules, bar(state)], [['penne', 'spaghetti', 'flour'], free - 2, 1])
})

test('ME-106: un modulo libero serve a turno: torna libero appena si svuota, e uno assegnato aspetta il suo prodotto', () => {
  const { state, rack } = shop(), model = getFurniture('storage-rack-small')
  applyDev(state, { do: 'dev.money', more: 1_000_000 })
  const buy = (product: CatalogId): void => {
    const cart = [{ product, crates: 1 }]
    must(state, { do: 'goods.order', lines: cart, cost: (readPage(state, { page: 'cart', cart }) as CartPage).total })
    advance(state, state.now + 130_000)
  }
  // il riso va in un modulo libero; quello degli spaghetti resta vuoto
  buy('rice')
  const inRack = (): readonly unknown[] => state.furniture.find(({ id }) => id === rack)!.shelves.map(({ product }) => product)
  assert.deepEqual([inRack().includes('rice'), inRack()[0], room(state).freeModules], [true, null, model.shelves - 2])
  const turn = inRack().indexOf('rice') + 1, spot = state.furniture.find(({ id }) => id === rack)!.shelves[turn - 1]
  toShelf(state, put(state, ['wall-shelf-small', 2, 2, S]), 1, 'rice', 1)
  must(state, { do: 'owner.work', work: { kind: 'restockProduct', product: 'rice' } })
  while (spot.units > 0) advance(state, state.now + 1_000)
  assert.equal(room(state).freeModules, model.shelves - 1)
  buy('flour')
  assert.deepEqual([inRack()[turn - 1], inRack()[0]], ['flour', null])
})

test('a caso: ordinati i colli che servono, il prodotto non è più da riordinare, e se ha un modulo ci stanno tutti (ME-67, ME-71)', () => {
  const { state, rack } = shop(), spot = state.furniture.find(({ id }) => id === rack)!.shelves[0], roll = dice(7), products = storable(state)
  let short = 0
  for (let turn = 0; turn < 400; turn++) {
    const product = products[roll(products.length)], { crate } = getGoods(product)
    Object.assign(spot, { label: product, product: null, units: 0 })
    const { space } = stock(state, product)!, max = crate + roll(space - crate + 1), min = roll(max - crate + 1)
    if (roll(2) === 0) assert.deepEqual(apply(state, limits(product, min, max)), { ok: true })
    Object.assign(spot, { product, units: 1 + roll(space) })
    const before = stock(state, product)!
    if (before.crates === 0) continue
    short++
    assert.ok(before.have + before.crates * crate <= space, `${product}: ${JSON.stringify(before)}`)
    Object.assign(spot, { units: before.have + before.crates * crate })
    assert.equal(stock(state, product)!.crates, 0, `${product}: ${JSON.stringify(before)}`)
  }
  assert.ok(short > 50, `${short} volte`)
})
