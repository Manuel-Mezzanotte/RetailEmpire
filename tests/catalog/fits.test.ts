// Dove può stare un prodotto: le regole di docs/CATALOGO.md e del capitolo 3, con esempi presi dai capitoli.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fits, FURNITURE, getFurniture, getProduct, misfit } from '../../src/catalog'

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
