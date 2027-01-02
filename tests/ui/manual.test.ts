// Il manuale senza browser (capitolo 8, SC-157, SC-158, SC-09): che cosa si trova, quale voce si apre da ogni schermata, e dove porta ogni
// «Portami lì». Come si vede lo guarda manual.game.ts; che le due lingue dicano le stesse cose, tests/text.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { PageRequest } from '@/shared/pages'
import { manual, type ManualEntry } from '@/text'
import type { Open } from '@/ui/game/controls'
import { FIRST_STEPS, listed, sectionsOf } from '@/ui/manual/find'
import { entryFor, entryOfFurniture, mostInNeed, placeOf } from '@/ui/manual/where'
import { createMemory, type ProductsPage, type Remembered } from '@/ui/memory'

const entry = (id: string, section: string, question: string, text: string): ManualEntry => ({ id, section, question, lines: [{ text, goTo: { page: 'dock' } }] })
const STEPS = entry(FIRST_STEPS, 'Primi passi', 'Da dove comincio con le buste?', 'Compra le buste.')
const BAGS = entry('bags', 'Clienti', 'A che servono le buste?', 'A portare via la spesa.'), SERVE = entry('serve', 'Clienti', 'Perché non paga nessuno?', 'Mancano le buste.'), MILK = entry('milk', 'Merci', 'Il latte scade?', 'No.')
const ALL = [STEPS, SERVE, BAGS, MILK], names = (found: readonly ManualEntry[]): string[] => found.map(({ id }) => id)

test('SC-157, SC-159: un argomento c’è se ha almeno una voce, una volta sola e nell’ordine delle voci; il primo è «Primi passi»', () => {
  assert.deepEqual(sectionsOf(ALL), [{ name: 'Primi passi', first: FIRST_STEPS }, { name: 'Clienti', first: 'serve' }, { name: 'Merci', first: 'milk' }])
  for (const language of ['it', 'en'] as const) {
    const order = manual[language].map(({ section }) => section), once = sectionsOf(manual[language]).map(({ name }) => name)
    assert.equal(sectionsOf(manual[language])[0].first, FIRST_STEPS)
    // le voci di un argomento stanno insieme: se no in mezzo se ne leggerebbe un altro
    assert.deepEqual(order.filter((name, at) => name !== order[at - 1]), once, language)
  }
})

test('SC-09: senza cercare si vedono le domande dell’argomento aperto; cercando, prima chi ha la parola nella domanda, poi chi l’ha in una riga, e «Primi passi» per ultima', () => {
  assert.deepEqual(names(listed(ALL, SERVE, '')), ['serve', 'bags'])
  assert.deepEqual(names(listed(ALL, MILK, 'buste')), ['bags', 'serve', FIRST_STEPS])
  assert.deepEqual(names(listed(ALL, MILK, 'merci')), ['milk'])
  assert.deepEqual(names(listed(ALL, MILK, 'aeroplano')), [])
})

test('SC-09: cercando «vendite perse» si trova la voce del conto; cercando «mani vuote», prima la domanda che lo chiede', () => {
  const found = (language: 'it' | 'en', search: string): string[] => names(listed(manual[language], manual[language][0], search))
  assert.deepEqual([found('it', 'vendite perse'), found('it', 'mani vuote'), found('en', 'missed sales'), found('en', 'empty-handed')], [['account'], ['customers', 'account'], ['account'], ['customers', 'account']])
})

test('SC-157: da ogni schermata si apre la sua voce; dal negozio, e da dove una sua non c’è, il manuale resta dov’era', () => {
  const kept = createMemory().now(), from = (open: Open, now: Partial<Remembered> = {}): unknown => entryFor(open, { ...kept, ...now }).entry
  assert.equal(kept.manual.entry, FIRST_STEPS)
  assert.deepEqual(entryFor({ is: 'nothing' }, kept), {})
  assert.deepEqual(entryFor({ is: 'notices', week: false }, kept), {})
  assert.equal(from({ is: 'card', of: 'dock', shelf: null }), 'stockroom')
  assert.equal(from({ is: 'card', of: { person: 4 }, shelf: null }), 'customers')
  assert.equal(from({ is: 'card', of: { wall: { col: 3, row: 4, floor: 0, side: 'north' }, side: 0 }, shelf: null }), 'windows')
  assert.deepEqual((['truck', 'owner', 'sign'] as const).map((of) => from({ is: 'card', of, shelf: null })), ['order', 'tasks', 'paint'])
  assert.deepEqual([from({ is: 'opening', show: 'now' }), from({ is: 'tablet', section: 'finance' }), from({ is: 'tablet', section: 'settings' }), from({ is: 'tablet', section: 'manual' })], ['opening', 'account', 'save', undefined])
  const products = (page: ProductsPage) => from({ is: 'tablet', section: 'products' }, { products: { ...kept.products, page } })
  assert.deepEqual([products('order'), products('sent'), products('racks'), products('prices'), products({ of: 'rice' })], ['order', 'order', 'stockroom', 'prices', 'shelf'])
  assert.deepEqual((['all', 'checkouts', 'structures', 'customerServices'] as const).map((category) => from({ is: 'tablet', section: 'build' }, { build: { ...kept.build, category } })), ['buy', 'buy', 'windows', 'baskets'])
  // davanti alla pagina di un arredo ci si chiede quale scegliere
  assert.equal(from({ is: 'tablet', section: 'build' }, { build: { ...kept.build, of: 'gondola-small' } }), 'choose')
  assert.equal(from({ is: 'tablet', section: 'products' }, { products: { ...kept.products, page: 'stockroom' } }), 'stockroom')
  assert.equal(from({ is: 'tablet', section: 'build' }, { build: { ...kept.build, category: 'stockroom' } }), 'stockroom')
  // di un arredo si sa solo il numero: la voce la dice la sua pagina
  assert.deepEqual(entryFor({ is: 'card', of: 7, shelf: 2 }, kept), { search: '', of: 7 })
  assert.equal(entryOfFurniture({ page: 'checkout', model: 'checkout-compact' }).entry, 'serve')
  assert.equal(entryOfFurniture({ page: 'furniture', model: 'storage-rack-small' }).entry, 'stockroom')
  assert.equal(entryOfFurniture({ page: 'furniture', model: 'wall-shelf-small' }).entry, 'shelf')
  assert.equal(entryOfFurniture({ page: 'furniture', model: 'cart-row' }).entry, 'baskets')
  assert.equal(entryOfFurniture({ page: 'parcel', model: 'storage-rack-small' }).entry, 'buy')
  // e ogni voce che si può aprire c'è davvero
  const there = new Set(manual.it.map(({ id }) => id))
  for (const id of ['serve', 'windows', 'order', 'tasks', 'paint', 'opening', 'account', 'save', 'stockroom', 'prices', 'shelf', 'buy', 'move', 'customers', 'baskets', 'choose']) assert.ok(there.has(id), id)
})

test('SC-158: ogni «Portami lì» porta da qualche parte, anche in un negozio dove non c’è ancora una cassa', () => {
  for (const { id, lines } of manual.it) for (const { text, goTo } of lines) if (goTo) for (const checkout of [null, 1]) assert.ok(placeOf(goTo, checkout), `${id}: «${text}» non porta da nessuna parte`)
  const checkout: PageRequest = { page: 'checkout' }
  assert.deepEqual([placeOf(checkout, 4), placeOf({ page: 'shop' }, null), placeOf({ page: 'opening' }, null)], [{ to: 'card', of: 4 }, { to: 'shop' }, { to: 'opening' }])
  assert.deepEqual(placeOf(checkout, null), { to: 'build', at: { category: 'checkouts', search: '', first: 0, of: null } })
  assert.deepEqual(placeOf({ page: 'order', show: 'supplies' }, null), { to: 'products', at: { page: 'order', group: 'supplies', search: '', first: 0 } })
  assert.equal(placeOf({ page: 'marketing' }, null), null)
})

test('SC-158: fra più casse si va da quella che ha più bisogno: senza buste, poi con la fila e nessuno che serve, se no la prima', () => {
  const well = { id: 1, says: { code: 'nothing.missing' } } as const, alone = { id: 2, says: { code: 'checkout.unserved', waiting: 3 } } as const, empty = { id: 3, says: { code: 'bags.missing' } } as const
  assert.deepEqual([[], [well], [well, alone], [well, alone, empty]].map(mostInNeed), [null, 1, 2, 3])
})
