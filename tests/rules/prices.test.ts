// I prezzi: quanto accettano i clienti (cap. 5, «I prezzi»).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PRODUCTS, getProduct } from '../../src/catalog'
import { advance } from '../../src/rules'
import { REACH, accepts, mostFor } from '../../src/rules/money/accept'
import { STREAM, pick, textId } from '../../src/shared/dice'
import { margin } from '../../src/shared/money'
import { must, newShop } from './shop'

/** Di mille clienti, quanti lo prendono a tanti millesimi del consigliato. */
const howMany = (part: number): number => REACH.filter((reach) => part <= reach).length
/** La formula del capitolo, con le funzioni del computer: qui si può. */
const formula = (part: number): number => 1 / (1 + Math.exp(7 * (part / 1_000 - 1.17)))

test('SO-07: su cento clienti, quanti prendono un articolo normale a ogni prezzo', () => {
  assert.equal(REACH.length, 1_000)
  // −20%, −10%, uguale, +10%, +20%, +30%, +50%, il doppio
  assert.deepEqual([800, 900, 1_000, 1_100, 1_200, 1_300, 1_500, 2_000].map((part) => Math.round(howMany(part) / 10)), [93, 87, 77, 62, 45, 29, 9, 0])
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
