// Il carrello del tablet, senza browser: come cambiano i colli e che cosa si legge prima di pagare. Come si vede lo guarda order.game.ts.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { withAtLeast, withCrate } from '@/ui/tablet/products/use-cart'
import { warningsOf, type Warning } from '@/ui/tablet/products/warnings'

test('il carrello: un prodotto nuovo va in fondo, uno che c’è già resta al suo posto, e tolto l’ultimo collo la riga se ne va', () => {
  const none: [] = [], one = withCrate(none, 'rice', 1), two = withCrate(withCrate(one, 'fresh-milk', 1), 'rice', 1)
  assert.deepEqual([none, one, two], [[], [{ product: 'rice', crates: 1 }], [{ product: 'rice', crates: 2 }, { product: 'fresh-milk', crates: 1 }]])
  assert.deepEqual(withCrate(two, 'rice', -1), [{ product: 'rice', crates: 1 }, { product: 'fresh-milk', crates: 1 }])
  assert.deepEqual(withCrate(two, 'fresh-milk', -1), [{ product: 'rice', crates: 2 }])
  assert.deepEqual(withCrate(one, 'rice', -1), [])
  // «Ordina 60» dal Magazzino porta ciò che manca: premuto due volte non lo raddoppia, e non toglie ciò che si è già scelto
  assert.deepEqual([withAtLeast(one, 'eggs', 3), withAtLeast(two, 'rice', 5), withAtLeast(two, 'rice', 1)], [[...one, { product: 'eggs', crates: 3 }], [{ product: 'rice', crates: 5 }, two[1]], two])
})

test('SC-201: prima di pagare si legge quale arredo manca, che di buste non ce n’è, e per che cosa non basteranno i soldi', () => {
  const plain = (all: readonly Warning[]): string[] => all.map(({ text }) => text.replaceAll('\u00a0', ' '))
  const nothing = { lacking: [], withoutBags: false, short: null, after: 8_000 } as const
  assert.deepEqual(warningsOf(nothing, 'it'), [])
  const all = warningsOf({ ...nothing, lacking: [{ product: 'fresh-milk', category: 'refrigeration' }, { product: 'rice', category: 'shelving' }], withoutBags: true }, 'it')
  assert.deepEqual(plain(all), ['Latte fresco: manca un frigo', 'Riso: manca uno scaffale', 'Buste di carta: senza non si può aprire'])
  // lo stesso arredo che manca a più prodotti si legge una volta sola, al posto del primo
  const shelving = ['rice', 'spaghetti', 'penne', 'flour', 'sugar', 'salt', 'vinegar'].map((product) => ({ product, category: 'shelving' })), milk = { product: 'fresh-milk', category: 'refrigeration' }
  assert.deepEqual((['it', 'en'] as const).map((language) => plain(warningsOf({ ...nothing, lacking: [shelving[0], milk, ...shelving.slice(1)] }, language))),
    [['Manca uno scaffale per 7 prodotti', 'Latte fresco: manca un frigo'], ['You need a shelving unit for 7 products', 'Fresh milk: you need a fridge']])
  // quello delle buste porta in «Materiali» (SC-161)
  assert.deepEqual(all.map(({ group }) => group), [undefined, undefined, 'supplies'])
  assert.deepEqual(plain(warningsOf({ ...nothing, lacking: [{ product: 'paper-bags', category: 'checkouts' }] }, 'it')), ['Buste di carta: manca una cassa'])
  assert.deepEqual((['checkout', 'goods', 'bags'] as const).map((short) => plain(warningsOf({ ...nothing, short }, 'it'))),
    [['Dopo restano 80 €: non bastano per una cassa'], ['Dopo restano 80 €: non bastano per la prima merce'], ['Dopo restano 80 €: non bastano per le buste']])
  // se i soldi non bastano nemmeno per l'ordine, dopo non resta niente da dire
  assert.deepEqual(warningsOf({ ...nothing, short: 'goods', after: null }, 'it'), [])
})
