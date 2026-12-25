// Dove può stare un prodotto: le regole di docs/CATALOGO.md e del capitolo 3, con esempi presi dai capitoli.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fits, FURNITURE, getFurniture, getProduct, holds, misfit, PRODUCTS } from '../../src/catalog'

const why = (furniture: string, product: string) => misfit(getFurniture(furniture), getProduct(product))
/** I codici della guida degli arredi in cui può stare. */
const homes = (product: string, stockroom: boolean) =>
  FURNITURE.filter((model) => (model.category === 'stockroom') === stockroom && fits(model, getProduct(product))).map((model) => model.code).sort()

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
  assert.deepEqual(why('checkout-compact', 'spaghetti'), { code: 'impossible' })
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

test('dove un prodotto può stare, almeno un pezzo ci sta (ME-15)', () => {
  const wrong = FURNITURE.flatMap((model) => PRODUCTS.filter((product) => fits(model, product) && holds(model, product) < 1).map((product) => `${model.id} ${product.id}`))
  assert.deepEqual(wrong, [])
})
