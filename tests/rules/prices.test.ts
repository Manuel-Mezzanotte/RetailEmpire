// I prezzi: quanto accettano i clienti (cap. 5, «I prezzi»).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MATTERS_SHIFT, PRODUCTS, PROFILE_SHIFT, getProduct } from '../../src/catalog'
import { advance, pack, readPage, snapshot, takeFrame, unpack, type State } from '../../src/rules'
import { REACH, accepts, mostFor } from '../../src/rules/money/accept'
import { priceOf } from '../../src/rules/money/prices'
import { STREAM, pick, textId } from '../../src/shared/dice'
import { margin } from '../../src/shared/money'
import type { PriceItem, PricesPage } from '../../src/shared/pages/prices'
import type { ProductPage } from '../../src/shared/pages/product'
import { EXAMPLES } from '../../src/stand-in/rules/pages'
import { must, newShop, order, sound } from './shop'

const prices = (state: State): PricesPage => readPage(state, { page: 'prices' }) as PricesPage
const setPrice = (product: string, price: number) => ({ do: 'price.set', product, price }) as const
/** Quanto si chiede per un prodotto, ovunque lo si legga: le regole, «Prezzi», la sua scheda e la vista. */
const asked = (state: State, product: string): readonly (number | undefined)[] => [
  priceOf(state, product), prices(state).items.find((item) => item.product === product)?.price, (readPage(state, { page: 'product', of: product }) as ProductPage).price?.price, snapshot(state).prices[product],
]

test('SO-02 e SO-03: di ogni prodotto si leggono costo, consigliato e prezzo, che all’inizio è il consigliato', () => {
  const state = newShop(), { items } = prices(state)
  assert.deepEqual(prices(state), { ...EXAMPLES.prices.empty, at: state.now }, 'gli stessi prodotti dell’esempio, nello stesso ordine')
  assert.equal(items.length, 20, 'i prodotti che si comprano nella fase 1, senza le buste')
  for (const { product, cost, advised, price } of items) {
    const { cost: spent, price: written } = getProduct(product)
    assert.deepEqual([cost, advised, price, margin(price, cost)], [spent, written, written, written - spent])
    assert.deepEqual(asked(state, product), [written, written, written, written])
  }
  assert.deepEqual(state.money.prices, [])
})

test('SO-04: da un centesimo a dieci volte il consigliato', () => {
  const state = newShop(), range = { ok: false, why: { code: 'price.range', min: 1, max: 1_600 } }
  for (const price of [1, 1_600, 159]) { must(state, setPrice('fresh-milk', price)); sound(state); assert.equal(priceOf(state, 'fresh-milk'), price) }
  for (const price of [0, -1, 1_601]) assert.deepEqual(order(state, setPrice('fresh-milk', price)), range)
  // un prezzo è di qualcosa che si vende: le buste no (decisione 66), e nemmeno un arredo
  for (const [product, price] of [['paper-bags', 10], ['fridge-single-door', 10], ['fresh-milk', 1.5]] as const) {
    assert.deepEqual(order(state, setPrice(product, price)), { ok: false, why: { code: 'impossible' } }, product)
  }
  assert.deepEqual(state.money.prices, [{ product: 'fresh-milk', price: 159 }], 'chi è stato rifiutato non ha cambiato niente')
})

test('SO-05: un prezzo per prodotto, che cambia subito dappertutto e resta nella partita; al consigliato si torna senza lasciare traccia', () => {
  const state = newShop(), advised = getProduct('rice').price
  must(state, setPrice('fresh-milk', 175))
  takeFrame(state)
  must(state, setPrice('rice', 290))
  must(state, setPrice('fresh-milk', 180))
  assert.deepEqual([asked(state, 'rice'), asked(state, 'fresh-milk'), asked(state, 'butter')], [[290, 290, 290, 290], [180, 180, 180, 180], [310, 310, 310, 310]])
  assert.deepEqual(takeFrame(state).changes.flatMap((change) => (change.is === 'price' ? [[change.product, change.price]] : [])), [['rice', 290], ['fresh-milk', 180]])
  const again = unpack(JSON.parse(JSON.stringify(pack(state))))
  assert.deepEqual([asked(again, 'rice'), asked(again, 'fresh-milk')], [[290, 290, 290, 290], [180, 180, 180, 180]])
  // gli altri prezzi, il costo e il consigliato non si sono mossi
  const other = ({ product }: PriceItem): boolean => product !== 'rice' && product !== 'fresh-milk'
  assert.deepEqual(prices(state).items.filter(other), EXAMPLES.prices.empty.items.filter(other))
  assert.deepEqual(prices(state).items.find(({ product }) => product === 'rice'), { product: 'rice', group: 'dept-pantry', cost: 200, advised, price: 290 })
  for (const [product, price] of [['rice', advised], ['fresh-milk', 160]] as const) must(state, setPrice(product, price))
  sound(state)
  assert.deepEqual([state.money.prices, asked(state, 'rice')], [[], [advised, advised, advised, advised]])
})

/** Di mille clienti, quanti lo prendono a tanti millesimi del consigliato. */
const howMany = (part: number): number => REACH.filter((reach) => part <= reach).length
/** La formula del capitolo, con le funzioni del computer: qui si può. */
const formula = (part: number): number => 1 / (1 + Math.exp(7 * (part / 1_000 - 1.17)))

test('SO-07: su cento clienti, quanti prendono un articolo normale a ogni prezzo', () => {
  assert.equal(REACH.length, 1_000)
  // −20%, −10%, uguale, +10%, +20%, +30%, +50%, il doppio
  assert.deepEqual([800, 900, 1_000, 1_100, 1_200, 1_300, 1_500, 2_000].map((part) => Math.round(howMany(part) / 10)), [93, 87, 77, 62, 45, 29, 9, 0])
})

/** Quanti di mille clienti diversi lo prendono a quel prezzo, ognuno con il suo gusto. */
const takers = (state: State, product: string, cents: number, shift: number): number =>
  Array.from({ length: 1_000 }, (_, group) => ({ group, day: 1 })).filter((visit) => accepts(state, visit, product, cents, { shift, like: product })).length

test('SO-07, SO-08: un essenziale lo prendono molti di più, un facoltativo un po’ meno: le tre righe della tabella', () => {
  const state = newShop(), rows = { essential: [100, 99, 98, 96, 93, 87, 62, 5], normal: [93, 87, 77, 62, 45, 29, 9, 0], optional: [87, 77, 62, 45, 29, 17, 5, 0] }
  // un prezzo tondo, per chiedere giusto il 10% in più: il burro costa 3,10 €
  const { price } = getProduct('butter')
  for (const matters of ['essential', 'normal', 'optional'] as const) for (const [i, more] of [0.8, 0.9, 1, 1.1, 1.2, 1.3, 1.5, 2].entries()) {
    const out = takers(state, 'butter', Math.round(price * more), MATTERS_SHIFT[matters]) / 10
    assert.ok(Math.abs(out - rows[matters][i]) <= 4, `${matters}, a ${more} volte: ${out} su cento, e dovevano essere ${rows[matters][i]}`)
  }
})

test('SO-09: di ogni profilo, metà accetta fino a tanto', () => {
  const state = newShop(), { price } = getProduct('butter')
  for (const [profile, more] of [['student', 1.09], ['senior', 1.14], ['worker', 1.17], ['family', 1.17], ['techFan', 1.2], ['visitor', 1.22], ['wealthy', 1.32]] as const) {
    const out = takers(state, 'butter', Math.round(price * more), PROFILE_SHIFT[profile]) / 10
    assert.ok(Math.abs(out - 50) <= 4.5, `${profile}, a ${more} volte: ${out} su cento`)
  }
})

test('SO-10 e PA-25: la difficoltà moltiplica tutto ciò che un cliente accetta; i passanti della fase 1 non la sentono', () => {
  const [easy, medium, hard] = (['easy', 'normal', 'hard'] as const).map((difficulty) => { const state = newShop(); Object.assign(state.shop, { difficulty }); return state })
  const taste = { shift: 0, like: 'fresh-milk' }, groups = Array.from({ length: 4_000 }, (_, group) => ({ group, day: 1 }))
  const most = (state: State, visit: (typeof groups)[number]): number => mostFor(state, visit, 'fresh-milk', taste)
  // il latte da 1,60 €: chi nel Medio arriva a 1,92 € nel Facile arriva a 2,11 € e nel Difficile a 1,73 €
  const one = groups.find((visit) => most(medium, visit) === 192)!
  assert.deepEqual([easy, medium, hard].map((state) => most(state, one)), [211, 192, 173])
  // al prezzo consigliato
  for (const [state, share] of [[easy, 86], [medium, 77], [hard, 60]] as const) {
    const out = groups.filter((visit) => most(state, visit) >= 160).length / 40
    assert.ok(Math.abs(out - share) <= 2, `${state.shop.difficulty}: ${out} su cento`)
  }
  assert.deepEqual([easy, hard].map((state) => mostFor(state, one, 'fresh-milk')), [192, 192])
})

test('SO-08: a ogni prezzo, da un millesimo a dieci volte il consigliato, i clienti sono quelli della formula', () => {
  for (let part = 1; part <= 10_000; part++) {
    const off = Math.abs(howMany(part) / 1_000 - formula(part))
    assert.ok(off <= 0.000_5 + 1e-12, `a ${part} millesimi: ${howMany(part)} clienti, la formula dice ${formula(part) * 1_000}`)
  }
})

test('SO-06: ogni cliente ha il suo prezzo massimo per ogni articolo, e niente di ciò che succede in negozio lo cambia', () => {
  const state = newShop(), visits = Array.from({ length: 20 }, (_, group) => ({ group, day: 3 }))
  const all = () => visits.map((visit) => PRODUCTS.map(({ id }) => mostFor(state, visit, id)))
  const first = all()
  must(state, { do: 'goods.order', lines: [{ product: 'rice', crates: 1 }], cost: 2_200 })
  advance(state, 2 * 1_440_000)
  assert.deepEqual(all(), first)
  // dipende da chi è, dal giorno, dall'articolo e dalla partita: spaghetti e budino costano uguale
  const most = (seed: number, group: number, day: number, product: string) => mostFor(newShop({ seed }), { group, day }, product)
  const answers = [most(1, 0, 1, 'spaghetti'), most(2, 0, 1, 'spaghetti'), most(1, 1, 1, 'spaghetti'), most(1, 0, 2, 'spaghetti'), most(1, 0, 1, 'pudding')]
  assert.equal(new Set(answers).size, answers.length, answers.join(' '))
})

test('regole.md, 4: il prezzo massimo viene dal tiro 29, con gruppo, giorno e prodotto; un centesimo in più non lo paga (SO-06)', () => {
  const state = newShop({ seed: 7311 })
  for (let group = 0; group < 130; group++) for (const { id, price } of PRODUCTS.filter(({ phase }) => phase === 1)) {
    const reach = REACH[pick(1_000, 7311, STREAM.maxPrice, group, 5, textId(id))], most = mostFor(state, { group, day: 5 }, id)
    assert.ok(most * 1_000 <= price * reach && (most + 1) * 1_000 > price * reach, `${id}: ${most} centesimi, con ${reach} millesimi di ${price}`)
    assert.deepEqual([accepts(state, { group, day: 5 }, id, most), accepts(state, { group, day: 5 }, id, most + 1)], [true, false])
  }
})

test('chi compra davvero si divide come la tabella: diecimila clienti, a ogni prezzo (SO-07)', () => {
  const state = newShop(), { price } = getProduct('fresh-milk'), clients = Array.from({ length: 10_000 }, (_, i) => ({ group: i % 130, day: 1 + Math.floor(i / 130) }))
  for (const [more, share] of [[0.8, 93], [0.9, 87], [1, 77], [1.1, 62], [1.2, 45], [1.3, 29], [1.5, 9], [2, 0]] as const) {
    const buyers = clients.filter((visit) => accepts(state, visit, 'fresh-milk', Math.round(price * more))).length / 100
    assert.ok(Math.abs(buyers - share) <= 1.5, `a ${more} volte il consigliato: ${buyers} su cento`)
  }
})

test('SO-E1: tre prezzi per il latte, che cercano in 34', () => {
  const { cost, price } = getProduct('fresh-milk')
  const rows = [140, 160, 190].map((asked) => {
    const sold = Math.round((34 * howMany(Math.ceil((asked * 1_000) / price))) / 1_000)
    return [sold, sold * asked, sold * margin(asked, cost)]
  })
  assert.deepEqual(rows, [[30, 4_200, 2_400], [26, 4_160, 2_600], [16, 3_040, 2_080]])
})
