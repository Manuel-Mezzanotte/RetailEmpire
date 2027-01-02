// A che cosa pensa chi fa la spesa (CL-130). Quelli della fila, delle buste, delle piante e del parcheggio non nascono ancora: per questo nei nomi
// il codice della regola non c'è.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getProduct } from '../../src/catalog'
import { readPage, type State } from '../../src/rules'
import { verdictOf } from '../../src/rules/customers/wants'
import type { PersonState } from '../../src/rules/state'
import type { CustomerPage, Thinking } from '../../src/shared/pages/customer'
import { put, S } from './placing'
import { must, pass } from './shop'
import { come, comesFor, sala, shopper, type Wanted } from './visits'

/** Ciò che si legge nella sua scheda, dal più nuovo. */
const thinks = (state: State, { id }: PersonState): readonly Thinking[] => (readPage(state, { page: 'customer', of: id }) as CustomerPage).visit!.thoughts
const words = (thoughts: readonly Thinking[]): unknown[] => thoughts.map(({ thought }) => thought)
/** Finché ha guardato tutta la lista: è in fila, o esce senza niente. */
function shops(state: State, person: PersonState): readonly Thinking[] {
  while (!person.visit!.leaving && state.lines.every(({ people }) => !people.some(({ who }) => who === person.id))) pass(state, 0.1)
  return thinks(state, person)
}
const comes = (state: State, ...wanted: readonly Wanted[]): PersonState => comesFor(state, wanted)

test('chi prende tre articoli al prezzo consigliato pensa che i prezzi sono buoni, e chi trova tutta la lista che ha trovato tutto; il più nuovo è il primo', () => {
  const { state } = sala([4, 'rice', 9], [6, 'penne', 9], [13, 'salt', 9]), person = comes(state, ['rice', 1], ['penne', 1], ['salt', 1])
  while (person.visit!.taken.length < 2) pass(state, 0.1)
  assert.deepEqual(thinks(state, person), [], 'due articoli non bastano')
  const thoughts = shops(state, person), last = person.visit!.taken[2].product
  assert.deepEqual(words(thoughts), [{ is: 'foundAll' }, { is: 'goodPrices', product: last }])
  assert.ok(thoughts[0].at >= thoughts[1].at)
  assert.deepEqual(thoughts.map(({ goTo }) => goTo), [{}, {}], 'non c’è niente da sistemare')
})

test('CL-63, CL-52: chi di un articolo ha preso meno pezzi di quanti ne voleva l’ha trovato, ma non pensa di aver trovato tutto; con un simile preso per intero sì', () => {
  const ends = (units: number, ...on: readonly (readonly [number, string, number])[]): readonly [string[], number, string | null] => {
    const { state } = sala(...on), person = comesFor(state, [['spaghetti', units]], undefined, { takesSimilar: true }), thoughts = shops(state, person)
    return [thoughts.map(({ thought }) => thought.is).filter((is) => is === 'foundAll'), (readPage(state, { page: 'customer', of: person.id }) as CustomerPage).visit!.found, person.visit!.list[0].went]
  }
  assert.deepEqual(ends(3, [4, 'spaghetti', 3]), [['foundAll'], 1, 'taken'])
  assert.deepEqual(ends(3, [4, 'spaghetti', 1]), [[], 1, 'taken'], '1 su 3')
  assert.deepEqual(ends(3, [4, 'spaghetti', 0], [7, 'penne', 3]), [['foundAll'], 1, 'similar'])
  assert.deepEqual(ends(3, [4, 'spaghetti', 0], [7, 'penne', 1]), [[], 1, 'similar'], 'un simile, ma 1 su 3')
})

test('un prezzo sopra il consigliato non è un buon prezzo, anche se lo paga', () => {
  const { state } = sala([4, 'rice', 9], [6, 'penne', 9], [13, 'salt', 9])
  must(state, { do: 'price.set', product: 'salt', price: getProduct('salt').price + 1 })
  const person = comes(state, ['rice', 1], ['penne', 1], ['salt', 1])
  assert.deepEqual(words(shops(state, person)), person.visit!.taken.length === 3 ? [{ is: 'foundAll' }] : [{ is: 'tooDear', product: 'salt' }])
})

test('chi non trova un articolo, o lo trova troppo caro, lo pensa di quell’articolo, e il pensiero porta al ripiano o al prezzo; se ne leggono quattro', () => {
  const { state, ids: [rice] } = sala([4, 'rice', 0], [6, 'penne', 9])
  must(state, { do: 'price.set', product: 'penne', price: 900 })
  const person = comes(state, ['rice', 1], ['penne', 1], ['salt', 1]), thoughts = shops(state, person)
  const of = (is: string, product: string): Thinking | undefined => thoughts.find(({ thought }) => thought.is === is && 'product' in thought && thought.product === product)
  assert.deepEqual(of('notFound', 'rice')?.goTo, { furniture: rice })
  assert.deepEqual(of('tooDear', 'penne')?.goTo, { page: { page: 'prices', of: 'penne' } })
  assert.deepEqual(of('notFound', 'salt')?.goTo, { page: { page: 'product', of: 'salt' } }, 'non ha un ripiano: si ordina')
  assert.equal(thoughts.length, 3)
  const many = comes(state, ['rice', 1], ['salt', 1], ['flour', 1], ['sugar', 1], ['penne', 1]), all = shops(state, many)
  assert.equal(many.visit!.thoughts.length, 5)
  assert.deepEqual(words(all), many.visit!.thoughts.slice(1).reverse().map(({ thought }) => thought))
  // uscito, della visita restano quelli che si leggevano (CL-132)
  while (state.people.includes(many)) pass(state, 0.1)
  assert.deepEqual(state.history.visits.find(({ id }) => id === many.id)!.thoughts.map(({ thought }) => thought), [...words(all)].reverse())
})

test('chi non ha in lista nemmeno un articolo con un ripiano pensa solo che qui non c’è niente che gli serve, una volta', () => {
  const { state } = sala([4, 'rice', 9]), thoughts = shops(state, comes(state, ['salt', 1], ['flour', 1]))
  assert.deepEqual(words(thoughts), [{ is: 'nothingSold' }])
  assert.deepEqual(thoughts[0].goTo, { page: { page: 'product', of: 'salt' } })
})

test('chi ne farebbe a meno anche al prezzo consigliato non pensa niente, e nemmeno un passante della fase 1', () => {
  const { state } = sala([4, 'rice', 9]), { price } = getProduct('rice')
  const person = comes(state, ['rice', 1]), visit = person.visit!, want = { product: 'rice', units: 1, matters: 'normal', like: 'rice' } as const
  let group = 0
  while (verdictOf(state, { ...visit, group }, want, price) !== 'without') group++
  Object.assign(visit, { group })
  assert.deepEqual([shops(state, person), visit.list[0].went], [[], 'without'])
  const passing = shopper(state, ['salt'], [4, 5])
  while (!passing.visit!.leaving) pass(state, 0.1)
  assert.deepEqual(passing.visit!.thoughts, [])
  assert.ok(come(state).visit!.thoughts.length === 0)
})

test('chi entra e non può portare tutta la lista pensa al cestino o al carrello che avrebbe preso; chi la porta tutta no', () => {
  const enters = (units: number, basket: boolean): string[] => {
    const { state } = sala([4, 'rice', 30])
    if (basket) put(state, ['basket-stand-small', 12, 2, S])
    const person = comes(state, ['rice', units])
    while (person.visit!.party!.entered === null) { assert.deepEqual(thinks(state, person), [], 'fuori non lo sa ancora'); pass(state, 0.1) }
    while (person.visit!.taken.length === 0) pass(state, 0.1)
    return thinks(state, person).map(({ thought }) => thought.is).filter((is) => is !== 'foundAll')
  }
  assert.deepEqual(enters(4, false), [], 'in mano ci sta')
  assert.deepEqual(enters(5, false), ['wantsBasket'])
  assert.deepEqual(enters(13, false), ['wantsCart'])
  assert.deepEqual(enters(12, true), [], 'nel cestino ci sta')
  assert.deepEqual(enters(13, true), ['wantsCart'])
})
