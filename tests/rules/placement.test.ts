// Il controllo della posa (docs/tecnica/regole.md, 7): i motivi di CO-54, nell'ordine, con i numeri degli esempi del capitolo 2.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { State } from '../../src/rules'
import { addFurniture } from '../../src/rules/plan/furniture'
import { planOf } from '../../src/rules/plan/plan'
import { checkPlacement, type InHand } from '../../src/rules/placement'
import { lot, type CatalogId, type Facing } from '../../src/shared/basics'
import type { Reason } from '../../src/shared/reasons'
import { newShop } from './shop'

const N = 0, E = 1, S = 2
const RICH = 100_000_000
type Piece = readonly [model: CatalogId, col: number, row: number, facing: Facing]

/** Se quell'arredo può stare lì: le caselle si contano dal lotto. */
const why = (state: State, [model, col, row, facing]: Piece, balance = RICH, moving?: number): Reason | null => {
  const item: InHand = moving === undefined ? { model } : { model, moving }
  return checkPlacement(planOf(state), item, { ...lot(col, row), facing }, balance)
}
/** Lo compra: per la pianta è una sagoma, con il suo id. */
function buy(state: State, piece: Piece, stage: 'ghost' | 'parcel' | 'ready' = 'ghost'): number {
  assert.equal(why(state, piece), null, piece.join(' '))
  const [model, col, row, facing] = piece
  return addFurniture(state, { model, place: { ...lot(col, row), facing }, paid: 0, state: stage }).id
}

const FULL_PLAN: readonly Piece[] = [
  ['checkout-compact', 9, 9, E], ['checkout-compact', 9, 7, E],
  ['wall-shelf-small', 2, 2, S], ['wall-shelf-small', 3, 2, S], ['wall-shelf-small', 4, 2, S],
  ['wall-shelf-small', 5, 2, S], ['wall-shelf-small', 6, 2, S], ['wall-shelf-small', 7, 2, S],
  ['fridge-double-door', 8, 2, S], ['fridge-double-door', 10, 2, S],
  ['wall-shelf-small', 2, 4, E], ['wall-shelf-small', 2, 5, E], ['wall-shelf-small', 2, 6, E], ['wall-shelf-small', 2, 7, E],
  ['wall-shelf-small', 2, 8, E], ['wall-shelf-small', 2, 9, E], ['wall-shelf-small', 2, 10, E],
  ['gondola-small', 4, 5, N], ['gondola-small', 6, 5, N],
  ['wall-shelf-large', 4, 8, N], ['wall-shelf-large', 4, 10, N],
  ['storage-rack-small', 16, 2, S], ['storage-rack-small', 17, 2, S], ['storage-rack-small', 18, 2, S],
  ['storage-rack-small', 19, 2, S], ['storage-rack-small', 20, 2, S],
]

test('i 26 arredi di una pianta piena, posati uno dopo l’altro, sono tutti verdi (CO-E7, con due 002 al posto dei 037)', () => {
  const state = newShop()
  for (const piece of FULL_PLAN) buy(state, piece)
  assert.equal(FULL_PLAN.length, 26)
})

test('uno scaffale davanti all’ingresso è rosso, una colonna più in là è verde (CO-E3)', () => {
  const state = newShop()
  assert.deepEqual(why(state, ['wall-shelf-small', 12, 11, N]), { code: 'place.doorBlocked' })
  assert.equal(why(state, ['wall-shelf-small', 10, 11, N]), null)
})

test('una fila che chiude la sala: undici scaffali verdi, il dodicesimo chiude la strada a tutti e dodici (CO-E4)', () => {
  const state = newShop()
  buy(state, ['checkout-compact', 9, 9, E])
  for (let col = 2; col <= 12; col++) buy(state, ['wall-shelf-small', col, 6, S])
  const first = state.furniture.find(({ model }) => model === 'wall-shelf-small')
  assert.deepEqual(why(state, ['wall-shelf-small', 13, 6, S]), {
    code: 'place.closesWay', to: { id: first?.id, model: 'wall-shelf-small', number: 1 }, others: 11,
  })
})

test('una gondola contro il muro nord è rossa, una riga più in basso è verde (CO-E5)', () => {
  const state = newShop()
  assert.deepEqual(why(state, ['gondola-small', 4, 2, N]), { code: 'place.noFront', furniture: { id: 0, model: 'gondola-small', number: 1 }, others: 0 })
  assert.equal(why(state, ['gondola-small', 4, 3, N]), null)
})

test('un angolo chiuso è permesso: sei scaffali verdi, e nove caselle restano chiuse (CO-E14, CO-125)', () => {
  const state = newShop()
  for (const piece of [['wall-shelf-small', 2, 8, N], ['wall-shelf-small', 3, 8, N], ['wall-shelf-small', 4, 8, N], ['wall-shelf-small', 5, 9, E], ['wall-shelf-small', 5, 10, E], ['wall-shelf-small', 5, 11, E]] as const) buy(state, piece)
})
