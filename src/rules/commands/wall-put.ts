// Il clic con un pezzo di muro in mano (CO-128): prende subito il posto di ciò che copre.
import { STRUCTURE } from '../../catalog'
import type { CatalogId, Edge } from '../../shared/basics'
import { canBuy } from '../growth/open'
import { checkWall, wallWork, type WallWork } from '../placement'
import { planOf } from '../plan/plan'
import { changeWalls } from '../plan/walls'
import { named, whole } from '../saves/shape'
import { edge } from '../saves/shared-shapes'
import type { State } from '../state'
import { rule } from './rule'

export const wallPut = rule<'wall.put'>({
  parts: { piece: named(STRUCTURE), at: edge, cost: whole, value: whole },
  check(state, { piece, at, cost, value }) {
    if (!canBuy(state, piece)) return { code: 'impossible' }
    const why = checkWall(planOf(state), { piece }, at, state.money.balance)
    if (why) return why
    // i due importi si leggono prima del clic (CO-128): se uno non è più quello, si dice com'è adesso (SC-07)
    const { price, back } = workOf(state, piece, at)
    return cost !== price ? { code: 'cost.changed', now: price } : value !== back ? { code: 'cost.changed', now: back } : null
  },
  run(state, { piece, at }) {
    const work = workOf(state, piece, at)
    changeWalls(state, work, { edge: at, piece, paid: work.price })
  },
})
function workOf(state: State, piece: CatalogId, at: Edge): WallWork {
  const work = wallWork(planOf(state), { piece }, at)
  if ('code' in work) throw new Error(`muri: ${piece} non si può mettere, ${work.code}`)
  return work
}
