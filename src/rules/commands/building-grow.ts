// «Ingrandisci» (CO-23, CO-24): una porzione per clic. Le caselle nuove sono pronte subito (CO-20). Di una stanza nuova dà il numero: i clic dopo
// le aggiungono a lei.
import type { Cell, Portion } from '../../shared/basics'
import type { IndoorUse } from '../../shared/commands'
import { canBuy } from '../growth/open'
import { checkGrow, growWork, type GrowWork } from '../placement'
import { planOf } from '../plan/plan'
import { growBuilding } from '../plan/walls'
import { either, whole } from '../saves/shape'
import { cell, indoorUse, portion } from '../saves/shared-shapes'
import type { State } from '../state'
import { rule } from './rule'

export const buildingGrow = rule<'building.grow'>({
  parts: { portion, at: cell, room: either(whole, indoorUse), cost: whole, value: whole },
  check(state, { portion: size, at, room, cost, value }) {
    if (!canBuy(state, 'structure-floor')) return { code: 'impossible' }
    const why = checkGrow(planOf(state), { portion: size, room }, at, state.money.balance)
    if (why) return why
    const { price, back } = workOf(state, size, room, at)
    return cost !== price ? { code: 'cost.changed', now: price } : value !== back ? { code: 'cost.changed', now: back } : null
  },
  run(state, { portion: size, at, room }) {
    const work = workOf(state, size, room, at)
    growBuilding(state, work)
    return typeof room === 'string' ? work.room : undefined
  },
})
function workOf(state: State, size: Portion, room: number | IndoorUse, at: Cell): GrowWork {
  const work = growWork(planOf(state), { portion: size, room }, at)
  if ('code' in work) throw new Error(`edificio: qui non cresce, ${work.code}`)
  return work
}
