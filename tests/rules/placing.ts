// Posare nelle prove: le caselle si contano dal lotto, come negli esempi del capitolo 2.
import assert from 'node:assert/strict'
import type { State } from '../../src/rules'
import { addFurniture } from '../../src/rules/plan/furniture'
import { planOf } from '../../src/rules/plan/plan'
import { checkPlacement } from '../../src/rules/placement'
import { lot, type CatalogId, type Cents, type Facing, type Id } from '../../src/shared/basics'
import type { Reason } from '../../src/shared/reasons'
import { newShop } from './shop'

export const N = 0, E = 1, S = 2, W = 3
/** Voce, colonna, riga e fronte. */
export type Piece = readonly [model: CatalogId, col: number, row: number, facing: Facing]
/** Abbastanza per qualunque cosa: qui i soldi non sono il problema. */
const RICH: Cents = 100_000_000

/** Perché quell'arredo non può stare lì; `null` se può. Con `moving` è uno che c'è già. */
export const why = (state: State, [model, col, row, facing]: Piece, balance = RICH, moving?: Id): Reason | null =>
  checkPlacement(planOf(state), moving === undefined ? { model } : { model, moving }, { ...lot(col, row), facing }, balance)

/** Lo mette lì, che si possa o no. */
export const put = (state: State, [model, col, row, facing]: Piece, stage: 'ghost' | 'parcel' | 'ready' = 'ready'): Id =>
  addFurniture(state, { model, place: { ...lot(col, row), facing }, paid: 0, state: stage }).id
/** Lo compra: deve essere verde, e da lì in poi è una sagoma. */
export function buy(state: State, piece: Piece): Id {
  assert.equal(why(state, piece), null, `${piece[0]} in (${piece[1]}, ${piece[2]})`)
  return put(state, piece, 'ghost')
}
/** Un negozio nuovo con questi arredi già montati. */
export function shopWith(...pieces: readonly Piece[]): State {
  const state = newShop()
  for (const piece of pieces) put(state, piece)
  return state
}
