// La scheda di un pezzo di muro (SC-59, SC-45): che cos'è, quanto torna, e che cosa se ne può fare.
import { getStructure } from '../../catalog'
import type { Edge } from '../../shared/basics'
import type { PageRequest } from '../../shared/pages'
import type { WallPage, WallSwap } from '../../shared/pages/wall'
import { canBuy } from '../growth/open'
import { customerCells } from '../people/where'
import { checkRemoval, removalWork } from '../placement'
import { INNER, OUTER, checkChange, checkMoving, checkWall, doorKind, wallWork } from '../placement/wall'
import { cellsAcross, edgeNumber } from '../plan/cells'
import { planOf, roomUse, type Plan, type WallPiece } from '../plan/plan'
import type { State } from '../state'

export function wall(state: State, { of }: PageRequest): WallPage | null {
  const plan = planOf(state), found = isEdge(of) ? plan.pieces.get(edgeNumber(of)) : undefined
  if (!found) return null
  const { piece, edge, back } = found, [here, there] = cellsAcross(edge)
  const sides = [roomUse(plan, there), roomUse(plan, here)] as const, customers = customerCells(state), work = removalWork(plan, edge)
  return {
    page: 'wall', at: state.now, piece, edge, back, sides, door: doorKind(plan, found), width: getStructure(piece).width ?? 1, swaps: swapsOf(state, plan, found),
    can: { change: checkChange(plan, found), move: checkMoving(plan, found), remove: checkRemoval(plan, edge, null, customers) },
    // una sala e un retro che diventano una stanza sola: prima si sceglie quale (CO-27)
    ...(!('code' in work) && work.joins ? { joins: { sales: checkRemoval(plan, edge, 'sales', customers), back: checkRemoval(plan, edge, 'back', customers) } } : {}),
  }
}
/** Con che cosa si può cambiare. Chi lì non ci sta non si propone; chi ci sta ma adesso no, si legge perché (SC-10). */
function swapsOf(state: State, plan: Plan, old: WallPiece): WallSwap[] {
  const pieces = OUTER.includes(old.piece) ? OUTER : INNER
  return pieces.filter((piece) => piece !== old.piece && canBuy(state, piece)).flatMap((piece) => {
    const work = wallWork(plan, { piece }, old.edge)
    return 'code' in work ? [] : [{ piece, price: work.price, back: work.back, can: checkWall(plan, { piece }, old.edge, state.money.balance) }]
  })
}

const isEdge = (of: PageRequest['of']): of is Edge => typeof of === 'object'
