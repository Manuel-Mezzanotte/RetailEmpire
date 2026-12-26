// I clienti visti da fuori: ciò che la vista ne disegna e ciò che dice la loro scheda. Qui la visita è scritta a mano: come nasce, e come va
// avanti, è nelle prove dopo.
import assert from 'node:assert/strict'
import test from 'node:test'
import { pack, readPage, snapshot, unpack, type State } from '../../src/rules'
import { enter, leave } from '../../src/rules/people/people'
import type { PersonState, VisitState } from '../../src/rules/state'
import { cellNumber } from '../../src/shared/basics'
import { line } from './sales'
import { at, newShop } from './shop'

const come = (state: State, visit: Partial<VisitState> = {}): PersonState =>
  enter(state, { kind: 'customer', look: 0, wardrobe: 1, cell: cellNumber(at(8, 8)), facing: 0, visit: { group: 0, day: 1, list: [], taken: [], aim: null, leaving: false, ...visit } })
/** Come lo vede la vista: che cosa ha con sé, e la faccia. */
const seen = (state: State, { id }: PersonState): unknown[] => {
  const { holds, face } = snapshot(state).people.find(({ person }) => person.id === id)!
  return [holds, face]
}
const wants = (went: VisitState['list'][number]['went'], product = 'rice'): VisitState['list'][number] => ({ product, units: 1, went })

test('la scheda di un cliente dice che cosa ha preso e quanto spende, al prezzo che ha visto; quando esce non c’è più (SC-59, CL-64)', () => {
  const state = newShop(), customer = come(state)
  const page = (of: unknown = customer.id): unknown => readPage(state, { page: 'customer', of: of as number })
  assert.deepEqual(page(), { page: 'customer', at: state.now, id: customer.id, goods: [], total: 0 })
  // il riso l'ha visto a 2,70 €: conta quello, anche se adesso costa di nuovo 3 €
  customer.visit!.taken.push(line('fresh-milk', 1), line('rice', 2, 270))
  const goods = [{ product: 'fresh-milk', units: 1, cost: 160 }, { product: 'rice', units: 2, cost: 540 }]
  assert.deepEqual(page(), { page: 'customer', at: state.now, id: customer.id, goods, total: 700 })
  // di chi lavora, di un arredo e di niente non c'è una scheda così
  assert.deepEqual([state.people[0].id, state.furniture[0].id, 'rice', undefined].map((of) => readPage(state, { page: 'customer', of })), [null, null, null, null])
  leave(state, customer)
  assert.equal(page(), null)
})

test('sorride chi ha trovato tutto, è scontento chi va via senza niente, gli altri sono calmi (AS-87, CL-149)', () => {
  const state = newShop(), taken = [line('rice', 1)]
  const faces = ([
    [{ list: [wants(null)] }, 'calm'],
    [{ list: [wants('taken'), wants(null, 'salt')], taken }, 'calm'],
    [{ list: [wants('taken')], taken }, 'happy'],
    // al prezzo giusto non lo avrebbe preso lo stesso: non è deluso
    [{ list: [wants('taken'), wants('without', 'salt')], taken }, 'happy'],
    [{ list: [wants('taken'), wants('missing', 'salt')], taken }, 'calm'],
    [{ list: [wants('price', 'salt'), wants('taken')], taken, leaving: true }, 'calm'],
    [{ list: [wants('missing')] }, 'calm'],
    [{ list: [wants('missing')], leaving: true }, 'upset'],
    [{ list: [wants('without')], leaving: true }, 'upset'],
  ] satisfies readonly (readonly [Partial<VisitState>, string])[])
  for (const [visit, face] of faces) assert.equal(seen(state, come(state, visit))[1], face, JSON.stringify(visit))
})

test('la spesa sta nell’inventario, un pezzo per volta; chi ha pagato esce con la busta, e lì dentro c’è ancora tutto (AS-89, AS-90)', () => {
  const state = newShop(), taken = [line('rice', 1), line('fresh-milk', 2)], customer = come(state, { taken })
  for (const { product, units } of taken) customer.goods.push({ product, units, home: null })
  assert.deepEqual(seen(state, customer)[0], { what: 'units', products: ['rice', 'fresh-milk', 'fresh-milk'], fill: 0 })
  customer.goods.splice(0)
  customer.visit!.leaving = true
  assert.deepEqual(seen(state, customer)[0], { what: 'bag', products: ['rice', 'fresh-milk', 'fresh-milk'], fill: 0 })
  // chi non ha preso niente non ha una busta
  assert.equal(seen(state, come(state, { leaving: true }))[0], null)
})

test('formati.md, 4: di ciò che un cliente ha con sé la vista riceve al massimo dodici pezzi, i primi', () => {
  const state = newShop(), customer = come(state)
  customer.goods.push({ product: 'rice', units: 11, home: null }, { product: 'salt', units: 99_999_999, home: null })
  assert.deepEqual(seen(state, customer)[0], { what: 'units', products: [...Array.from({ length: 11 }, () => 'rice'), 'salt'], fill: 0 })
})

test('una visita si salva intera: lista, prezzi visti, ripiano a cui va, posto prenotato (CL-143)', () => {
  const state = newShop(), aim = { furniture: state.furniture[0].id, shelf: 1, since: state.now, place: cellNumber(at(9, 8)) }
  const customer = come(state, { group: 41, list: [wants('taken'), wants(null, 'salt')], taken: [line('rice', 1, 270)], aim })
  customer.goods.push({ product: 'rice', units: 1, home: null })
  Object.assign(customer, { wake: state.now + 1_000, order: state.nextOrder++ })
  state.history.goods.push({ product: 'rice', bought: 1, sold: 0, today: 0, billed: 0 })
  assert.deepEqual(unpack(JSON.parse(JSON.stringify(pack(state)))).people[1], customer)
})
