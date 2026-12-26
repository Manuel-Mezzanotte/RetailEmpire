// Dove va la merce che entra nel retro del negozio finto, e da dove si prende (docs/TECNICA.md, 11). I nomi delle prove non hanno codici
// di regole: quelle vere sono di altri.
import assert from 'node:assert/strict'
import test from 'node:test'
import type { CatalogId, Slot } from '@/shared/basics'
import type { FakeShop } from '@/stand-in/rules'
import { Stores, sourceOf, spaceLeft } from '../../src/stand-in/rules/stores'
import { does, newShop } from './fake-shop'

const set = (shop: FakeShop, slot: Slot, shelf: number, product: CatalogId | null, units: number, label?: CatalogId | null): void =>
  shop.setShelf({ slot, shelf }, { product, units, ...(label === undefined ? {} : { label }) })

test('TECNICA 11: si riempiono prima i moduli del prodotto, poi quelli liberi che ne hanno già, poi quelli vuoti, dal più basso; alla fine lo scarico', () => {
  const shop = newShop(), put = (product: CatalogId, units: number) => Stores.of(shop).put(product, units)
  // il modulo degli spaghetti ne ha 60 su 100; quello libero di sopra ha del riso, quelli dello scaffale 5 sono vuoti
  assert.deepEqual(put('spaghetti', 30), { stockroom: 30, dock: 0, left: 0, first: { slot: 21, shelf: 1 } })
  const all = Stores.of(shop)
  all.put('spaghetti', 230)
  const seen = all.modules.filter(({ product }) => product === 'spaghetti').map(({ slot, shelf, units }) => [slot, shelf, units])
  assert.deepEqual(seen, [[21, 1, 100], [24, 2, 100], [25, 2, 90]])
  set(shop, 25, 1, 'spaghetti', 10, null)
  assert.deepEqual(put('spaghetti', 50).first, { slot: 21, shelf: 1 })
  set(shop, 21, 1, 'spaghetti', 100)
  assert.deepEqual(put('spaghetti', 50).first, { slot: 25, shelf: 1 })
  // il suo modulo viene prima anche se è vuoto
  set(shop, 21, 1, 'spaghetti', 0)
  assert.deepEqual(put('spaghetti', 50).first, { slot: 21, shelf: 1 })
  set(shop, 21, 1, 'spaghetti', 100)
  // assegnato ad altro, o ancora pieno della merce di prima, non va bene
  set(shop, 25, 1, 'spaghetti', 10, 'salt')
  assert.deepEqual([put('spaghetti', 50).first, put('salt', 60).first], [{ slot: 24, shelf: 2 }, { slot: 24, shelf: 1 }])
})

test('TECNICA 11: allo scarico i pezzi sfusi dello stesso prodotto si riuniscono, un collo al massimo per posto', () => {
  const shop = newShop()
  shop.dock[2] = { product: 'fresh-milk', units: 20 }
  const stores = Stores.of(shop)
  assert.deepEqual(stores.put('fresh-milk', 30), { stockroom: 0, dock: 30, left: 0, first: { dock: 2 } })
  assert.deepEqual(stores.dock, [{ product: 'fresh-milk', units: 24 }, { product: 'fresh-milk', units: 2 }, { product: 'fresh-milk', units: 24 }, null, null, null])
  assert.equal(stores.put('butter', 100).left, 40)
  // chiedere quanto ci starebbe non mette niente
  assert.deepEqual([stores.roomInside('salt', 300), stores.roomInside('salt', 300)], [300, 300])
  // si è lavorato su una copia
  assert.deepEqual(shop.dock, [null, null, { product: 'fresh-milk', units: 20 }, null, null, null])
})

test('TECNICA 11: gli scaffali larghi si riempiono da sinistra, colonna per colonna', () => {
  const shop = newShop(), piece = shop.piece(25)
  piece.look = { ...piece.look, model: 'cold-storage-rack', shelves: [{ product: null, units: 0 }, { product: null, units: 0 }] }
  const stores = Stores.of(shop), { first } = stores.put('fresh-milk', 90)
  assert.deepEqual(first, { slot: 25, shelf: 1 })
  assert.deepEqual(stores.modules.filter(({ slot }) => slot === 25).map(({ shelf, units }) => [shelf, units]), [[1, 80], [2, 10]])
  // la pasta secca lì non ci va
  assert.deepEqual(Stores.of(shop).put('spaghetti', 200).first, { slot: 21, shelf: 1 })
  assert.equal(Stores.of(shop).put('spaghetti', 200).stockroom, 140)
})

test('TECNICA 11: si prende prima dallo scarico, poi dai moduli che ora sono di altri; ogni volta dal posto con meno pezzi', () => {
  const shop = newShop()
  set(shop, 25, 1, 'spaghetti', 80, null)
  assert.deepEqual(sourceOf(shop, 'spaghetti'), { slot: 25, shelf: 1 })
  set(shop, 25, 1, 'spaghetti', 80, 'salt')
  set(shop, 25, 2, 'spaghetti', 90, 'salt')
  assert.deepEqual(sourceOf(shop, 'spaghetti'), { slot: 25, shelf: 1 })
  shop.dock[1] = { product: 'spaghetti', units: 20 }
  shop.dock[4] = { product: 'spaghetti', units: 3 }
  assert.deepEqual([sourceOf(shop, 'spaghetti'), sourceOf(shop, 'butter')], [{ dock: 4 }, null])
})

test('TECNICA 11: il posto della merce in viaggio è già occupato', () => {
  const shop = newShop()
  assert.deepEqual(spaceLeft(shop), { space: 100_000, free: 66_000 })
  does(shop, { do: 'goods.order', lines: [{ product: 'salt', crates: 2 }], cost: 40 * 40 + 250 })
  // quaranta pacchi da 80: il modulo del sale ha ancora posto per 65
  assert.deepEqual(spaceLeft(shop), { space: 100_000, free: 66_000 - 3_200 })
  assert.equal(Stores.of(shop).neededAt(shop), null)
  shop.dock.fill({ product: 'pudding', units: 20 })
  for (const [slot, shelf] of [[24, 1], [24, 2], [25, 1], [25, 2]] as const) set(shop, slot, shelf, 'couscous', 100)
  assert.equal(Stores.of(shop).neededAt(shop), shop.deliveries[0].arrives)
  // ciò che è rimasto sul camion non ferma nessuno: aspetta già
  shop.deliveries = shop.deliveries.map((one) => ({ ...one, waits: true }))
  assert.equal(Stores.of(shop).neededAt(shop), null)
})
