// Il denaro fermo nella merce (SO-32), per quanti giorni basta (SO-33), e le vendite di ogni prodotto su cui si contano.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, pack, readPage, unpack, type State } from '../../src/rules'
import type { ProductPage } from '../../src/shared/pages/product'
import type { StockroomPage } from '../../src/shared/pages/stockroom'
import { buyFrom } from './errands'
import { S, put } from './placing'
import { line, payAll, receipt } from './sales'
import { newShop, sound } from './shop'
import { onTheWay, toDock, toHand, toShelf } from './stock'

const DAY = 1_440_000
const reserve = (state: State, of: string) => (readPage(state, { page: 'product', of }) as ProductPage).reserve
const all = (state: State): readonly unknown[] => { const { worth, income } = readPage(state, { page: 'stockroom' }) as StockroomPage; return [worth, income] }
const nextDay = (state: State): void => advance(state, (Math.floor(state.now / DAY) + 1) * DAY)

test('SO-32: di un prodotto si legge quanto è costata la merce in sala e quella nel retro; ciò che è in viaggio non c’è ancora', () => {
  const state = newShop(), shelf = put(state, ['wall-shelf-small', 4, 2, S])
  assert.deepEqual(reserve(state, 'rice').worth, { shop: 0, back: 0 })
  // il riso costa 2 €. In sala 30 pezzi, e 2 li ha in mano un cliente; nel retro 10 allo scarico e 5 in mano al proprietario; 20 in viaggio
  toShelf(state, shelf, 1, 'rice', 30)
  buyFrom(state, shelf, 1, 'rice', 2)
  toDock(state, 1, 'rice', 10)
  toHand(state, 'rice', 5)
  onTheWay(state, 300, [['rice', 20]])
  assert.deepEqual(reserve(state, 'rice').worth, { shop: 60_00, back: 30_00 })
  // di tutto il negozio, buste comprese: 100 a 5 centesimi l'una
  toDock(state, 2, 'paper-bags', 100)
  const [worth] = all(state)
  assert.deepEqual([worth, reserve(state, 'paper-bags').worth], [{ shop: 60_00, back: 30_00 + 100 * 5 }, { shop: 0, back: 100 * 5 }])
  // venduti, quei due non ci sono più. Conta quanto erano costati, non il prezzo
  payAll(state)
  assert.deepEqual(reserve(state, 'rice').worth, { shop: 56_00, back: 30_00 })
})

test('SO-33: per quanti giorni basta un prodotto: tutti i pezzi, anche in viaggio, divisi per quanti se ne vendono al giorno nell’ultima settimana; «–» se nessuno', () => {
  const state = newShop(), shelf = put(state, ['wall-shelf-small', 4, 2, S]), second = put(state, ['wall-shelf-small', 8, 2, S])
  toShelf(state, shelf, 1, 'rice', 30)
  onTheWay(state, 300, [['rice', 20]])
  const seen = (): readonly unknown[] => { const { days, income } = reserve(state, 'rice'); return [days, income] }
  // oggi non è finito: una media al giorno non c'è ancora
  receipt(state, [line('rice', 10)])
  assert.deepEqual(seen(), [null, 0])
  nextDay(state)
  // un giorno, 10 pezzi a 3 €: i 50 che ci sono bastano per cinque
  assert.deepEqual(seen(), [5, 30_00])
  nextDay(state)
  // il secondo giorno non si è venduto niente, ma conta: 5 al giorno
  assert.deepEqual(seen(), [10, 15_00])
  // uno che non si vende, e uno quasi finito: meno di un giorno
  toShelf(state, second, 1, 'salt', 3)
  assert.deepEqual([reserve(state, 'salt').days, reserve(state, 'salt').income], [null, 0])
  receipt(state, [line('salt', 60)])
  nextDay(state)
  assert.equal(reserve(state, 'salt').days, 0)
  // di tutto il negozio si legge quanto si incassa in media: 10 × 3 € e 60 × 0,90 € in tre giorni
  assert.equal(all(state)[1], (30_00 + 60 * 90) / 3)
  // dopo sette giorni il riso è uscito dalla settimana
  for (let day = 4; day < 9; day++) nextDay(state)
  assert.deepEqual(seen(), [null, 0])
  sound(state)
})

test('SO-77: le vendite di ogni prodotto restano giorno per giorno per 56 giorni, poi settimana per settimana, e fanno sempre gli incassi del Conto', () => {
  const state = newShop(), { sales } = state.history
  for (let day = 1; day <= 75; day++) {
    receipt(state, [line('rice', 1), line('salt', day % 7 === 0 ? 2 : 1, 50)], 1)
    if (day % 20 === 0) sound(state)
    nextDay(state)
    // i giorni finiti che restano uno per uno sono almeno 56, e mai una settimana intera di più
    const alone = sales.days.length - 1
    assert.ok(alone === Math.min(day, alone) && (day <= 56 ? alone === day : alone >= 56 && alone <= 62), `dopo ${day} giorni: ${alone}`)
  }
  // è il giorno 76: la domenica della seconda settimana, il 14, ha più di 56 giorni; quella della terza no
  assert.deepEqual(sales.weeks.map(({ from }) => from), [1, 8])
  assert.deepEqual(sales.weeks[0].goods, [{ product: 'paper-bags', units: 7, income: 0 }, { product: 'rice', units: 7, income: 21_00 }, { product: 'salt', units: 8, income: 4_00 }])
  assert.deepEqual([sales.days[0].day, sales.days.at(-1)], [15, { day: 76, goods: [] }])
  sound(state)
  assert.deepEqual(unpack(JSON.parse(JSON.stringify(pack(state)))).history.sales, sales)
})
