// «Sposta» su un pezzo di muro (CO-33): gratis e subito. Dov'era il muro si richiude; di ciò che copre torna l'80%.
import type { Edge } from '../../shared/basics'
import { checkWall, wallWork } from '../placement'
import { edgeNumber } from '../plan/cells'
import { planOf } from '../plan/plan'
import { changeWalls } from '../plan/walls'
import { optional } from '../saves/shape'
import { edge, indoorUse } from '../saves/shared-shapes'
import type { PieceState, State } from '../state'
import { rule } from './rule'

export const wallMove = rule<'wall.move'>({
  parts: { from: edge, to: edge, becomes: optional(indoorUse) },
  check(state, { from, to }) {
    const moved = pieceOn(state, from)
    return moved ? checkWall(planOf(state), { piece: moved.piece, moving: from }, to, state.money.balance) : { code: 'gone' }
  },
  run(state, { from, to }) {
    const moved = pieceOn(state, from), work = moved && wallWork(planOf(state), { piece: moved.piece, moving: from }, to)
    if (!work || 'code' in work) throw new Error('muri: il pezzo da spostare non c’è, o lì non può stare')
    changeWalls(state, work, { edge: to, piece: moved.piece, paid: moved.paid })
  },
})
/** Il pezzo che sta su quel bordo, anche se lì ha la sua seconda metà. */
function pieceOn(state: State, on: Edge): PieceState | undefined {
  const there = planOf(state).pieces.get(edgeNumber(on))
  return there && state.plan.pieces.find((piece) => edgeNumber(piece.edge) === edgeNumber(there.edge))
}
