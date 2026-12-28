// La scheda di un pezzo di muro (SC-59, SC-45): che cos'è, quanto torna, e che cosa se ne può fare.
import { getStructure } from '../../catalog'
import type { Edge } from '../../shared/basics'
import type { PageRequest } from '../../shared/pages'
import type { WallPage } from '../../shared/pages/wall'
import { checkRemoval } from '../placement'
import { OUTER, checkChange, checkMoving } from '../placement/wall'
import { cellsAcross, edgeNumber } from '../plan/cells'
import { planOf, roomUse, type WallPiece } from '../plan/plan'
import { isDoor } from '../plan/structure'
import type { State } from '../state'

export function wall(state: State, { of }: PageRequest): WallPage | null {
  const plan = planOf(state), found = isEdge(of) ? plan.pieces.get(edgeNumber(of)) : undefined
  if (!found) return null
  const { piece, edge, back } = found, [here, there] = cellsAcross(edge)
  const sides = [roomUse(plan, there), roomUse(plan, here)] as const
  return {
    page: 'wall', at: state.now, piece, edge, back, sides, door: doorOf(found, sides), width: getStructure(piece).width ?? 1,
    can: { change: checkChange(plan, found), move: checkMoving(plan, found), remove: checkRemoval(plan, edge) },
  }
}
const isEdge = (of: PageRequest['of']): of is Edge => typeof of === 'object'

/** Lo stesso pezzo è l'ingresso se dà sulla sala, e il portone se dà su un retro (CO-127). Una porta interna è solo una porta. */
const doorOf = ({ piece }: WallPiece, sides: WallPage['sides']): WallPage['door'] => (!isDoor(piece) || !OUTER.includes(piece) ? null : sides.includes('sales') ? 'entrance' : 'loading')
