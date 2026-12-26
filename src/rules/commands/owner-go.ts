// Il clic destro: il proprietario va lì, o lì accanto (PA-31).
import { ownerOf } from '../people/owner'
import { planOf } from '../plan/plan'
import { dropTask } from '../tasks/tasks'
import { isCell, targetFor } from '../walk/target'
import { sendTo } from '../walk/walk'
import { rule } from './rule'

export const ownerGo = rule<'owner.go'>({
  check(state, { to }) {
    if (!isCell(planOf(state), to)) return { code: 'impossible' }
    return targetFor(state, ownerOf(state), to) === null ? { code: 'walk.noWay' } : null
  },
  run(state, { to }) {
    const owner = ownerOf(state), goal = targetFor(state, owner, to) ?? owner.cell
    dropTask(state, owner)                         // un ordine nuovo prende il posto di quello in corso (PA-32)
    sendTo(state, owner, goal)
  },
})
