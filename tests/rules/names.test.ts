// Come si chiama un arredo (CO-123): il nome del catalogo più il numero più piccolo libero.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SHORT_NAMES } from '../../src/catalog'
import { planChanged } from '../../src/rules/walk/plan-changed'
import { snapshot } from '../../src/rules'
import { N, S, put, shopWith, why } from './placing'
import { newShop } from './shop'

test('CO-123: il numero è il più piccolo libero fra gli arredi con lo stesso nome, si prende comprando e poi non cambia', () => {
  const state = newShop()
  const numberOf = (id: number): number | undefined => state.furniture.find((piece) => piece.id === id)?.number
  const [first, second, third] = [2, 3, 4].map((col) => put(state, ['wall-shelf-small', col, 2, S], 'ghost'))
  assert.deepEqual([first, second, third].map(numberOf), [1, 2, 3])
  // se ne va il secondo: gli altri restano com'erano, e il suo numero lo prende il prossimo
  state.furniture.splice(state.furniture.findIndex(({ id }) => id === second), 1)
  planChanged(state)
  assert.deepEqual([first, third].map(numberOf), [1, 3])
  // nei messaggi quello in mano ha già il numero che prenderebbe
  assert.deepEqual(why(state, ['wall-shelf-small', 8, 2, N]), { code: 'place.noFront', furniture: { id: 0, model: 'wall-shelf-small', number: 2 }, side: 'front', others: 0 })
  assert.deepEqual([put(state, ['wall-shelf-small', 5, 2, S]), put(state, ['wall-shelf-small', 6, 2, S])].map(numberOf), [2, 4])
  // spostato, tiene il suo
  const moved = state.furniture.find(({ id }) => id === third)
  assert.ok(moved)
  moved.place = { ...moved.place, row: moved.place.row + 4 }
  assert.equal(numberOf(third), 3)
  // un arredo con un altro nome comincia da 1
  assert.equal(numberOf(put(state, ['wall-shelf-large', 9, 2, S])), 1)
})

test('CO-123: tutte le casse con un cassiere hanno una numerazione sola, e così le casse automatiche; i posti auto di partenza sono già 1, 2, 3 e 4 da ovest', () => {
  const state = shopWith(
    ['checkout-compact', 4, 4, S], ['checkout-belt-long', 4, 8, S], ['self-checkout-single', 9, 4, S], ['checkout-express', 7, 4, S], ['self-checkout-island', 9, 8, S], ['checkout-belt-short', 7, 8, S], ['restocking-cart', 16, 4, S],
  )
  const numbers = (models: RegExp): number[] => state.furniture.filter(({ model }) => models.test(model)).map(({ number }) => number)
  assert.deepEqual([numbers(/^checkout-/), numbers(/^self-checkout-/), numbers(/^restocking-cart$/)], [[1, 2, 3, 4], [1, 2], [1]])
  assert.deepEqual([SHORT_NAMES['checkout-belt-long']?.it, SHORT_NAMES['self-checkout-island']?.it, SHORT_NAMES['restocking-cart']?.it], ['Cassa', 'Cassa automatica', 'Carrello'])
  const spots = snapshot(newShop()).furniture.map(({ now }) => now).filter(({ model }) => model === 'parking-space')
  assert.deepEqual(spots.map(({ number, place }) => [number, place.col - 48]), [[1, 2], [2, 5], [3, 8], [4, 11]])
})
