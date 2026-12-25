// Il clic destro: il proprietario va lì, o lì accanto (PA-31).
import { ownerOf } from '../people/owner'
import { planOf } from '../plan/plan'
import { isCell, targetFor } from '../walk/target'
import { sendTo } from '../walk/walk'
import { rule } from './rule'

export const ownerGo = rule<'owner.go'>({
  check(state, { to }) {
    if (!isCell(planOf(state), to)) return { code: 'impossible' }
    return targetFor(state, ownerOf(state), to) === null ? { code: 'walk.noWay' } : null
  },
  run(state, { to }) {
    const owner = ownerOf(state)
    sendTo(state, owner, targetFor(state, owner, to) ?? owner.cell)
  },
})
