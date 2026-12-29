// La scheda di un pezzo di muro (SC-59, SC-45): che cos'è, quanto torna, e che cosa se ne può fare.
import { getStructure } from '../../catalog'
import type { Edge } from '../../shared/basics'
import type { PageRequest } from '../../shared/pages'
import type { WallPage, WallSwap } from '../../shared/pages/wall'
import { canBuy } from '../growth/open'
import { checkRemoval } from '../placement'
import { OUTER, checkChange, checkMoving, checkWall, wallWork } from '../placement/wall'
import { cellsAcross, edgeNumber } from '../plan/cells'
import { planOf, roomUse, type Plan, type WallPiece } from '../plan/plan'
import { isDoor } from '../plan/structure'
import type { State } from '../state'

export function wall(state: State, { of }: PageRequest): WallPage | null {
  const plan = planOf(state), found = isEdge(of) ? plan.pieces.get(edgeNumber(of)) : undefined
  if (!found) return null
  const { piece, edge, back } = found, [here, there] = cellsAcross(edge)
  const sides = [roomUse(plan, there), roomUse(plan, here)] as const
  return {
    page: 'wall', at: state.now, piece, edge, back, sides, door: doorOf(found, sides), width: getStructure(piece).width ?? 1, swaps: swapsOf(state, plan, found),
    can: { change: checkChange(plan, found), move: checkMoving(plan, found), remove: checkRemoval(plan, edge) },
  }
}
/** Con che cosa si può cambiare. Chi lì non ci sta non si propone; chi ci sta ma adesso no, si legge perché (SC-10). */
function swapsOf(state: State, plan: Plan, old: WallPiece): WallSwap[] {
  if (!OUTER.includes(old.piece)) return []
  return OUTER.filter((piece) => piece !== old.piece && canBuy(state, piece)).flatMap((piece) => {
    const work = wallWork(plan, { piece }, old.edge)
    return 'code' in work ? [] : [{ piece, price: work.price, back: work.back, can: checkWall(plan, { piece }, old.edge, state.money.balance) }]
  })
}

const isEdge = (of: PageRequest['of']): of is Edge => typeof of === 'object'

/** Lo stesso pezzo è l'ingresso se dà sulla sala, e il portone se dà su un retro (CO-127). Una porta interna è solo una porta. */
const doorOf = ({ piece }: WallPiece, sides: WallPage['sides']): WallPage['door'] => (!isDoor(piece) || !OUTER.includes(piece) ? null : sides.includes('sales') ? 'entrance' : 'loading')
