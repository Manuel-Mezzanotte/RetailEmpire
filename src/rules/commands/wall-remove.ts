// «Demolisci» (SC-45): il pezzo se ne va, il muro si richiude da solo e torna l'80% (CO-30, CO-35).
import type { Edge } from '../../shared/basics'
import { checkRemoval, removalWork, type WallWork } from '../placement'
import { planOf } from '../plan/plan'
import { changeWalls } from '../plan/walls'
import { optional, whole } from '../saves/shape'
import { edge, indoorUse } from '../saves/shared-shapes'
import type { State } from '../state'
import { rule } from './rule'

export const wallRemove = rule<'wall.remove'>({
  parts: { at: edge, value: whole, becomes: optional(indoorUse) },
  check(state, { at, value }) {
    const why = checkRemoval(planOf(state), at)
    if (why) return why
    const { back } = workOf(state, at)
    return value === back ? null : { code: 'cost.changed', now: back }
  },
  run(state, { at }) { changeWalls(state, workOf(state, at), null) },
})
function workOf(state: State, at: Edge): WallWork {
  const work = removalWork(planOf(state), at)
  if ('code' in work) throw new Error(`muri: non si può togliere, ${work.code}`)
  return work
}
