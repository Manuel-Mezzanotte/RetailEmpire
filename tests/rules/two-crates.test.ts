// Due colli per viaggio (docs/progetto/3-merce.md, ME-58, e capitolo 1, PA-129): che cosa si prende insieme, e che cosa ne è se cambia la lista.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getProduct } from '../../src/catalog'
import { advance, readPage, type State } from '../../src/rules'
import type { CatalogId, Id } from '../../src/shared/basics'
import type { OwnerPage } from '../../src/shared/pages/owner'
import type { TasksPage } from '../../src/shared/pages/tasks'
import { inHand, label, restock, standAt, story, work } from './errands'
import { E, N, S, put, shopWith } from './placing'
import { must, pass } from './shop'
import { atDock, onShelves, toDock, toShelf } from './stock'

const SHELF = 'wall-shelf-small', RACK = 'storage-rack-small'
/** Scaffali uno accanto all'altro, ognuno di un prodotto, con un collo intero di ognuno allo scarico; il proprietario è lì. */
function shop(...products: readonly CatalogId[]): { readonly state: State; readonly shelves: readonly Id[] } {
  const state = shopWith(...products.map((_, i) => [SHELF, 2 + i, 2, S] as const)), shelves = products.length ? state.furniture.slice(-products.length).map(({ id }) => id) : []
  products.forEach((product, i) => { label(state, shelves[i], product); toDock(state, i, product, getProduct(product).crate) })
  standAt(state, 16, 9)
  return { state, shelves }
}
/** Che cosa fa, senza i minuti e le caselle. */
const gestures = (state: State): readonly string[] => story(state).map((line) => line.split(' | ').slice(2).join(' '))
const untilHolding = (state: State, crates: number): void => { while (inHand(state).length < crates) pass(state, 0.1) }

test('ME-58: due colli per viaggio, di prodotti e di lavori diversi; si prendono tutti e due, e si posano nello stesso ordine', () => {
  const { state, shelves } = shop('penne', 'rice', 'flour')
  for (const shelf of shelves) must(state, restock(shelf, 1))
  assert.deepEqual(gestures(state), ['take d0 24', 'take d1 10', 'put 1.1 24', 'put 2.1 10', 'take d2 12', 'put 3.1 12', 'fine'])
})

test('ME-E12: quattro colli su quattro ripiani della stessa casella sono due viaggi: 52 minuti, e non 84', () => {
  // si prendono tutti dalla casella (16, 9), e si sistemano tutti dalla (2, 3): i passi fra un collo e l'altro non ci sono
  const products: readonly CatalogId[] = ['penne', 'spaghetti', 'rice', 'flour']
  let minutes = 0
  for (const pair of [products.slice(0, 2), products.slice(2)]) {
    const state = shopWith([SHELF, 2, 2, S], [SHELF, 2, 4, N], [RACK, 16, 10, N]), [one, two, rack] = state.furniture.slice(-3).map(({ id }) => id), start = state.now
    pair.forEach((product, i) => { label(state, [one, two][i], product); toShelf(state, rack, 1 + i, product, getProduct(product).crate) })
    standAt(state, 16, 9)
    for (const shelf of [one, two]) must(state, restock(shelf, 1))
    while (state.tasks.length > 0) advance(state, state.now + 100)
    minutes += (state.now - start) / 1_000 + 8
  }
  assert.equal(minutes, 52)
})

test('ME-58: uno su un ripiano e uno in magazzino va bene; al primo lavoro che non porta merce ci si ferma', () => {
  const mixed = shop('penne', 'rice'), rack = put(mixed.state, [RACK, 16, 2, S])
  must(mixed.state, restock(mixed.shelves[0], 1))
  must(mixed.state, work({ kind: 'store' }))
  untilHolding(mixed.state, 2)
  story(mixed.state)
  assert.deepEqual([onShelves(mixed.state, mixed.shelves[0]), onShelves(mixed.state, rack), onShelves(mixed.state, mixed.shelves[1])], [[['penne', 24]], [null, ['rice', 10]], [null]])

  const { state, shelves } = shop('penne', 'rice'), parcel = put(state, [SHELF, 8, 2, S], 'parcel')
  must(state, restock(shelves[0], 1))
  must(state, work({ kind: 'build', furniture: parcel }))
  must(state, restock(shelves[1], 1))
  assert.deepEqual(gestures(state), ['take d0 24', 'put 1.1 24', 'take d1 10', 'put 2.1 10', 'fine'])
})

test('ME-58: il secondo collo si prende solo se ha già il suo posto: dove non ci sta più niente resta allo scarico', () => {
  const { state, shelves: [shelf] } = shop('penne')
  toDock(state, 1, 'penne', 24)
  // ce ne stanno 30 in tutto: un collo, e sei pezzi dell'altro
  must(state, restock(shelf, 1))
  assert.deepEqual(gestures(state), ['take d0 24', 'take d1 6', 'put 1.1 24', 'put 1.1 6', 'fine'])
  const full = shop('penne')
  toShelf(full.state, full.shelves[0], 1, 'penne', 6)
  toDock(full.state, 1, 'penne', 24)
  must(full.state, restock(full.shelves[0], 1))
  assert.deepEqual([gestures(full.state), atDock(full.state)[1]], [['take d0 24', 'put 1.1 24', 'fine'], ['penne', 24]])
})

test('ME-65: interrotto con due colli, di due lavori, li tiene e poi li porta; «Rimetti a posto» li riporta tutti e due, e toglie tutti e due i lavori', () => {
  for (const back of [false, true]) {
    const { state, shelves } = shop('penne', 'rice'), parcel = put(state, [SHELF, 8, 2, S], 'parcel')
    for (const shelf of shelves) must(state, restock(shelf, 1))
    untilHolding(state, 2)
    const { holds } = readPage(state, { page: 'owner' }) as OwnerPage
    assert.deepEqual(holds, [{ product: 'penne', units: 24 }, { product: 'rice', units: 10 }])
    must(state, work({ kind: 'build', furniture: parcel }))
    must(state, { do: 'owner.sort', task: state.tasks[2].id, before: state.tasks[0].id })
    if (back) { must(state, work({ kind: 'putBack' })); assert.deepEqual(state.tasks.map(({ work: { kind } }) => kind), ['putBack', 'build']) }
    const told = gestures(state)
    if (back) assert.deepEqual([told, atDock(state).slice(0, 2)], [['put d0 24', 'put d1 10', 'fine'], [['penne', 24], ['rice', 10]]])
    else assert.deepEqual([told, shelves.map((shelf) => onShelves(state, shelf)[0])], [['put 1.1 24', 'put 2.1 10', 'fine'], [['penne', 24], ['rice', 10]]])
  }
})

test('ME-65 e PA-129: se il lavoro del secondo collo esce dalla lista torna solo lui dov’era, e l’altro va avanti', () => {
  const { state, shelves } = shop('penne', 'rice')
  for (const shelf of shelves) must(state, restock(shelf, 1))
  untilHolding(state, 2)
  must(state, { do: 'owner.drop', task: state.tasks[1].id })
  story(state)
  assert.deepEqual([shelves.map((shelf) => onShelves(state, shelf)[0]), atDock(state).slice(0, 2), inHand(state)], [[['penne', 24], null], [null, ['rice', 10]], []])
})

test('PA-129, SC-231: venduto lo scaffale di uno dei due colli, quel collo torna indietro e l’altro va avanti; e la lista si legge sempre', () => {
  for (const which of [0, 1]) {
    const { state, shelves } = shop('penne', 'rice'), other = 1 - which
    for (const shelf of shelves) must(state, restock(shelf, 1))
    untilHolding(state, 2)
    must(state, { do: 'furniture.sell', furniture: shelves[which], value: 0 })
    while (state.tasks.length > 0) {
      assert.ok((readPage(state, { page: 'tasks' }) as TasksPage).tasks.every(({ on }) => on !== null && 'product' in on))
      pass(state, 0.5)
    }
    assert.deepEqual([onShelves(state, shelves[other]), atDock(state)[which], atDock(state)[other], inHand(state)], [[[['penne', 24], ['rice', 10]][other]], [['penne', 24], ['rice', 10]][which], null, []])
  }
})

test('ME-58: il posto del secondo collo è suo appena parte: un altro lavoro non lo può prendere, e quello di chi aspetta senza merce sì (PA-129)', () => {
  const state = shopWith([SHELF, 2, 2, S], [RACK, 16, 2, S], ['checkout-compact', 9, 9, E]), [shelf, , till] = state.furniture.slice(-3).map(({ id }) => id)
  label(state, shelf, 'penne')
  toDock(state, 0, 'penne', 24)
  toDock(state, 1, 'paper-bags', 100)
  standAt(state, 16, 9)
  must(state, restock(shelf, 1))
  must(state, restock(till, 1))
  assert.deepEqual(state.tasks.map(({ trips }) => trips.length), [1, 0])
  untilHolding(state, 1)
  assert.deepEqual(state.tasks.map(({ trips }) => trips.length), [1, 1], 'lo sceglie appena il primo è in mano')
  story(state)
  assert.deepEqual([onShelves(state, shelf), onShelves(state, till)], [[['penne', 24]], [['paper-bags', 100]]])
})
