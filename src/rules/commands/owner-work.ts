// I pulsanti degli incarichi: con un clic parte il proprietario (SC-58).
import { ownerOf } from '../people/owner'
import { canonical } from '../saves/canonical'
import { work } from '../saves/shared-shapes'
import { ownWork, whyNotWork } from '../tasks/jobs'
import { giveTask, taskOf } from '../tasks/tasks'
import { rule } from './rule'

export const ownerWork = rule<'owner.work'>({
  parts: { work },
  check: (state, { work }) => whyNotWork(state, ownerOf(state), work),
  run(state, { work }) {
    const owner = ownerOf(state), now = taskOf(state, owner)
    // un clic doppio non lo ferma e non lo fa ricominciare: lo sta già facendo
    if (now && canonical(now.work) === canonical(ownWork(work))) return
    giveTask(state, owner, work)
  },
})
