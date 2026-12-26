// Dove può stare un prodotto: le regole di docs/CATALOGO.md e del capitolo 3, con esempi presi dai capitoli.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fits, FURNITURE, getFurniture, getGoods, getProduct, holds, measuresOf, misfit, PRODUCTS, SUPPLIES } from '../../src/catalog'

const why = (furniture: string, goods: string) => misfit(getFurniture(furniture), getGoods(goods))
/** I codici della guida degli arredi in cui può stare. */
const homes = (goods: string, stockroom: boolean) =>
  FURNITURE.filter((model) => (model.category === 'stockroom') === stockroom && fits(model, getGoods(goods))).map((model) => model.code).sort()

test('CA-12: gli spaghetti stanno sullo scaffale 001, il latte nel frigo 017', () => {
  assert.equal(why('wall-shelf-small', 'spaghetti'), null)
  assert.equal(why('fridge-double-door', 'fresh-milk'), null)
})

test('CA-12, ME-16: in sala conta la forma', () => {
  assert.deepEqual(why('wall-shelf-small', 'apples'), { code: 'shelf.wrongShape', product: 'apples' })
})

test('ME-17: chi ha bisogno del freddo o del gelo sta solo lì', () => {
  assert.deepEqual(why('wall-shelf-small', 'fresh-milk'), { code: 'shelf.needs', keeps: 'cold' })
})

test('ME-18: in un frigo di sala, senza averne bisogno, stanno solo bevande, frutta e verdura', () => {
  assert.equal(why('fridge-double-door', 'still-water'), null)
  // l'olio ha una forma che lì è ammessa, ma è della Dispensa
  assert.deepEqual(why('fridge-double-door', 'olive-oil'), { code: 'shelf.only', keeps: 'cold' })
  assert.deepEqual(why('cold-storage-rack', 'still-water'), { code: 'shelf.only', keeps: 'cold' })
})

test('CA-13: in magazzino contano solo la temperatura e lo spazio per un pezzo', () => {
  assert.deepEqual(homes('spaghetti', true), ['118', '119', '120', '121', '122', '123', '127', '128'])
  assert.deepEqual(homes('fresh-milk', true), ['124', '125'])
  assert.equal(why('storage-rack-small', 'apples'), null)
})

test('CA-12: dove non si tiene merce non ci sta niente', () => {
  assert.deepEqual(why('self-checkout-desk', 'spaghetti'), { code: 'impossible' })
  assert.deepEqual(why('self-checkout-desk', 'paper-bags'), { code: 'impossible' })
})

// ME-111 e ME-112 non stanno nei nomi: finiscono quando le buste si ordinano e si portano, nel giro 2, e `rules:missing` le crederebbe già costruite.
test('CA-42: in sala le buste di carta stanno solo nelle casse, e nelle casse non sta altro', () => {
  assert.deepEqual(homes('paper-bags', false), ['108', '109', '110', '111', '112', '113'])
  assert.deepEqual(why('wall-shelf-small', 'paper-bags'), { code: 'impossible' })
  for (const model of FURNITURE.filter(({ category }) => category === 'checkouts')) {
    assert.deepEqual(PRODUCTS.filter((product) => fits(model, product)).map(({ id }) => id), [], model.id)
  }
  assert.deepEqual(why('checkout-compact', 'spaghetti'), { code: 'impossible' })
})

test('CA-13: nel retro le buste di carta stanno dove sta la pasta', () => {
  assert.deepEqual(homes('paper-bags', true), homes('spaghetti', true))
  assert.deepEqual(why('cold-storage-rack', 'paper-bags'), { code: 'shelf.only', keeps: 'cold' })
})

test('una cassa tiene 500 buste, l’isola da quattro 500 per ripiano', () => {
  const bags = getGoods('paper-bags'), [compact, island] = ['checkout-compact', 'self-checkout-island'].map(getFurniture)
  assert.deepEqual([compact.shelves, holds(compact, bags)], [1, 500])
  assert.deepEqual([island.shelves, holds(island, bags)], [4, 500])
  assert.equal(holds(getFurniture('storage-rack-small'), bags), 1_000)
})

test('CA-27: quanto è grande un pezzo: le sue misure, o quelle della sua forma', () => {
  assert.deepEqual(measuresOf(getProduct('fresh-milk')), [76, 76, 255])
  assert.equal(getProduct('cereal').data.measures, undefined)
  assert.deepEqual(measuresOf(getProduct('cereal')), [200, 60, 280])
  assert.deepEqual(measuresOf(getGoods('paper-bags')), [320, 200, 30])
})

test('di un ingombrante in sala ce ne sta uno solo, in magazzino quanti ne entrano (ME-15, ME-88)', () => {
  // un murale grande ha 8000 di spazio, un tavolino ne occupa 3000; lo scaffale da ingombranti ne ha 30000
  const [table, shelf, rack] = [getProduct('coffee-tables'), getFurniture('wall-shelf-large'), getFurniture('bulky-storage-rack')]
  assert.deepEqual([table.size, shelf.space, rack.space], [3_000, 8_000, 30_000])
  assert.deepEqual([holds(shelf, table), holds(rack, table)], [1, 10])
  assert.equal(holds(getFurniture('wall-shelf-small'), { ...table, size: 1_000_000 }), 0, 'se viene zero, lì non si può mettere')
})

test('quanti pezzi stanno su un ripiano: tolti i decimali, con lo stesso conto in sala e in magazzino (ME-15)', () => {
  const units = (furniture: string, product: string) => holds(getFurniture(furniture), getProduct(product))
  // l'olio occupa 150: in 3000 ce ne stanno 20 giusti, in 3500 ventitré e un pezzo
  assert.equal(getProduct('olive-oil').size, 150)
  assert.deepEqual([units('wall-shelf-small', 'olive-oil'), units('gondola-small', 'olive-oil'), units('storage-rack-small', 'olive-oil')], [20, 23, 66])
  assert.deepEqual([units('fridge-double-door', 'fresh-milk'), units('cold-storage-rack', 'fresh-milk')], [8, 80])
})

test('dove un prodotto o un materiale può stare, almeno un pezzo ci sta (ME-15)', () => {
  const wrong = FURNITURE.flatMap((model) => [...PRODUCTS, ...SUPPLIES].filter((goods) => fits(model, goods) && holds(model, goods) < 1).map((goods) => `${model.id} ${goods.id}`))
  assert.deepEqual(wrong, [])
})
