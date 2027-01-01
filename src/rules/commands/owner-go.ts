// Il clic destro: il proprietario va lì, o lì accanto (PA-31).
import { ownerOf } from '../people/owner'
import { hasFloor, planOf } from '../plan/plan'
import { cell } from '../saves/shared-shapes'
import { dropAll } from '../tasks/tasks'
import { targetFor } from '../walk/target'
import { sendTo } from '../walk/walk'
import { rule } from './rule'

export const ownerGo = rule<'owner.go'>({
  parts: { to: cell },
  check(state, { to }) {
    if (!hasFloor(planOf(state), to.floor)) return { code: 'impossible' }
    return targetFor(state, ownerOf(state), to) === null ? { code: 'walk.noWay' } : null
  },
  run(state, { to }) {
    const owner = ownerOf(state), goal = targetFor(state, owner, to) ?? owner.cell
    dropAll(state, owner)                          // lascia tutto, e la lista si svuota (PA-129)
    sendTo(state, owner, goal)
  },
})
