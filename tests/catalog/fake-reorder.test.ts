// La scorta nel negozio finto: minimo, massimo e quanti colli servono (docs/TECNICA.md, 11). I nomi delle prove non hanno codici di regole:
// quelle vere sono di altri.
import assert from 'node:assert/strict'
import test from 'node:test'
import type { CatalogId, Slot } from '@/shared/basics'
import type { FakeShop } from '@/stand-in/rules'
import { stockIn } from '../../src/stand-in/rules/reorder'
import { HIDDEN, does, newShop } from './fake-shop'

/** Uno scaffale piccolo del retro, con gli spaghetti in un modulo e le penne nell'altro; e uno vuoto. */
const RACK: Slot = 21, EMPTY: Slot = 25
const limits = (shop: FakeShop, product: CatalogId, min: number, max: number) => shop.apply({ do: 'stock.limits', product, min, max })
const numbers = (shop: FakeShop, product: CatalogId): readonly number[] => { const { have, min, max, space, crates } = stockIn(shop)(product)!; return [have, min, max, space, crates] }

test('TECNICA 11: di partenza il minimo è un quinto dei moduli e il massimo quattro quinti; senza un modulo contano i ripiani', () => {
  const shop = newShop(), stock = stockIn(shop)
  assert.deepEqual(stock('spaghetti'), { have: 60, min: 20, max: 80, space: 100, module: true, crates: 0 })
  // in un modulo ci stanno 125 pacchi di sale
  assert.deepEqual(numbers(shop, 'salt'), [60, 25, 100, 125, 0])
  // il burro ha un ripiano del frigo e nessun modulo, ed è finito; la mozzarella sta sotto la metà
  assert.deepEqual(stock('butter'), { have: 0, min: 12, max: 25, space: 25, module: false, crates: 1 })
  assert.deepEqual([stock('mozzarella')!.crates, stock('cream')!.crates], [1, 0])
  // le buste, l'olio che si compra più avanti, e un prodotto che non ha un posto
  shop.setShelf({ slot: 6, shelf: 1 }, { product: null, units: 0, label: null })
  assert.deepEqual(['paper-bags', 'olive-oil', 'polenta'].map(stockIn(shop)), [undefined, undefined, undefined])
})

test('TECNICA 11: arrivati al minimo servono i colli interi che stanno fino al massimo; ciò che è in viaggio conta già', () => {
  const shop = newShop(), set = (units: number): void => shop.setShelf({ slot: RACK, shelf: 1 }, { product: 'spaghetti', units })
  set(21)
  assert.equal(stockIn(shop)('spaghetti')!.crates, 0)
  // fino a 80 mancano 60 pezzi: tre colli da 20
  set(20)
  assert.equal(stockIn(shop)('spaghetti')!.crates, 3)
  set(1)
  assert.equal(stockIn(shop)('spaghetti')!.crates, 3)
  shop.send([{ product: 'spaghetti', units: 20 }], shop.nextArrival)
  assert.deepEqual(numbers(shop, 'spaghetti'), [21, 20, 80, 100, 0])
})

test('TECNICA 11: minimo e massimo si cambiano, e chi chiede troppo legge fin dove può andare', () => {
  const shop = newShop()
  does(shop, { do: 'stock.limits', product: 'spaghetti', min: 60, max: 100 })
  assert.deepEqual(numbers(shop, 'spaghetti'), [60, 60, 100, 100, 2])
  const range = (which: 'min' | 'max', from: number, to: number) => ({ ok: false, why: { code: 'stock.range', which, from, to } })
  assert.deepEqual([limits(shop, 'spaghetti', 0, 101), limits(shop, 'spaghetti', 0, 19)], [range('max', 20, 100), range('max', 20, 100)])
  assert.deepEqual([limits(shop, 'spaghetti', 61, 80), limits(shop, 'spaghetti', -1, 80)], [range('min', 0, 60), range('min', 0, 60)])
  // senza un modulo i due numeri non si scelgono
  for (const product of ['butter', 'paper-bags', 'niente']) assert.deepEqual(limits(shop, product, 0, 20), { ok: false, why: HIDDEN })
  assert.deepEqual(numbers(shop, 'spaghetti'), [60, 60, 100, 100, 2], 'un rifiuto non cambia niente')
})

test('TECNICA 11: tolto un modulo, il massimo scelto scende a quanto ci sta; il minimo solo se serve', () => {
  const shop = newShop(), label = (slot: Slot, product: CatalogId | null): void => shop.setShelf({ slot, shelf: 1 }, { ...shop.piece(slot).look.shelves[0], label: product })
  label(EMPTY, 'spaghetti')
  does(shop, { do: 'stock.limits', product: 'spaghetti', min: 90, max: 200 })
  label(EMPTY, null)
  assert.deepEqual(numbers(shop, 'spaghetti'), [60, 80, 100, 100, 2])
  label(EMPTY, 'spaghetti')
  does(shop, { do: 'stock.limits', product: 'spaghetti', min: 10, max: 200 })
  label(EMPTY, null)
  assert.deepEqual(numbers(shop, 'spaghetti'), [60, 10, 100, 100, 0])
})
