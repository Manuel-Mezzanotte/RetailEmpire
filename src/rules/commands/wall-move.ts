// «Sposta» su un pezzo di muro (CO-33): gratis e subito. Dov'era il muro si richiude, o resta un varco (CO-27); di ciò che copre torna l'80%.
import type { Edge } from '../../shared/basics'
import { checkWall, wallWork } from '../placement'
import { customerCells } from '../people/where'
import { edgeNumber } from '../plan/cells'
import { planOf } from '../plan/plan'
import { changeWalls } from '../plan/walls'
import { optional } from '../saves/shape'
import { edge, indoorUse } from '../saves/shared-shapes'
import type { PieceState, State } from '../state'
import { rule } from './rule'

export const wallMove = rule<'wall.move'>({
  parts: { from: edge, to: edge, becomes: optional(indoorUse) },
  check(state, { from, to, becomes }) {
    const moved = pieceOn(state, from)
    if (!moved) return { code: 'gone' }
    const item = { piece: moved.piece, moving: from, becomes }, work = wallWork(planOf(state), item, to)
    // una sala e un retro si uniscono: prima si sceglie che cosa diventano (CO-27)
    if (!('code' in work) && work.joins && !becomes) return { code: 'impossible' }
    return checkWall(planOf(state), item, to, state.money.balance, customerCells(state))
  },
  run(state, { from, to, becomes }) {
    const moved = pieceOn(state, from), work = moved && wallWork(planOf(state), { piece: moved.piece, moving: from, becomes }, to)
    if (!work || 'code' in work) throw new Error('muri: il pezzo da spostare non c’è, o lì non può stare')
    changeWalls(state, work, { edge: to, piece: moved.piece, paid: moved.paid })
  },
})
/** Il pezzo che sta su quel bordo, anche se lì ha la sua seconda metà. */
function pieceOn(state: State, on: Edge): PieceState | undefined {
  const there = planOf(state).pieces.get(edgeNumber(on))
  return there && state.plan.pieces.find((piece) => edgeNumber(piece.edge) === edgeNumber(there.edge))
}
