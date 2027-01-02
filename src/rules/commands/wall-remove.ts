// «Demolisci» (SC-45): il pezzo se ne va e torna l'80% (CO-35). Il muro si richiude da solo (CO-30); dove stava un divisorio resta un varco (CO-27).
import type { Edge } from '../../shared/basics'
import type { IndoorUse } from '../../shared/commands'
import { customerCells } from '../people/where'
import { checkRemoval, removalWork, type WallWork } from '../placement'
import { planOf } from '../plan/plan'
import { changeWalls } from '../plan/walls'
import { optional, whole } from '../saves/shape'
import { edge, indoorUse } from '../saves/shared-shapes'
import type { State } from '../state'
import { rule } from './rule'

export const wallRemove = rule<'wall.remove'>({
  parts: { at: edge, value: whole, becomes: optional(indoorUse) },
  check(state, { at, value, becomes = null }) {
    const why = checkRemoval(planOf(state), at, becomes, customerCells(state))
    if (why) return why
    const { back, joins } = workOf(state, at, becomes)
    // una sala e un retro si uniscono: prima si sceglie che cosa diventano (CO-27)
    if (joins && !becomes) return { code: 'impossible' }
    return value === back ? null : { code: 'cost.changed', now: back }
  },
  run(state, { at, becomes = null }) { changeWalls(state, workOf(state, at, becomes), null) },
})
function workOf(state: State, at: Edge, becomes: IndoorUse | null): WallWork {
  const work = removalWork(planOf(state), at, becomes)
  if ('code' in work) throw new Error(`muri: non si può togliere, ${work.code}`)
  return work
}
