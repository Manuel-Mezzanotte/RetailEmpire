// «Demolisci» con una porzione (CO-34): spariscono le caselle di edificio che copre, e torna l'80% di quelle comprate (CO-35).
import type { Cell, Portion } from '../../shared/basics'
import { checkShrink, shrinkWork, type ShrinkWork } from '../placement'
import { planOf } from '../plan/plan'
import { shrinkBuilding } from '../plan/walls'
import { whole } from '../saves/shape'
import { cell, portion } from '../saves/shared-shapes'
import type { State } from '../state'
import { rule } from './rule'

export const buildingShrink = rule<'building.shrink'>({
  parts: { portion, at: cell, value: whole },
  check(state, { portion: size, at, value }) {
    const why = checkShrink(planOf(state), size, at)
    if (why) return why
    const { back } = workOf(state, size, at)
    return value === back ? null : { code: 'cost.changed', now: back }
  },
  run(state, { portion: size, at }) { shrinkBuilding(state, workOf(state, size, at)) },
})
function workOf(state: State, size: Portion, at: Cell): ShrinkWork {
  const work = shrinkWork(planOf(state), size, at)
  if ('code' in work) throw new Error(`edificio: qui non si toglie, ${work.code}`)
  return work
}
