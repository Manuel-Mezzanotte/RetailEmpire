// Da sala a retro e viceversa (CO-28): gratis, e subito.
import { checkUse, withUse } from '../placement'
import { customerCells } from '../people/where'
import { planOf } from '../plan/plan'
import { changeUse } from '../plan/walls'
import { whole } from '../saves/shape'
import { indoorUse } from '../saves/shared-shapes'
import { rule } from './rule'

export const roomUse = rule<'room.use'>({
  parts: { room: whole, use: indoorUse },
  check: (state, { room, use }) => checkUse(planOf(state), room, use, customerCells(state)),
  run(state, { room, use }) { changeUse(state, withUse(planOf(state).structure, room, use)) },
})
