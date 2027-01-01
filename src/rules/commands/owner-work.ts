// I pulsanti degli incarichi: se il proprietario è libero parte, se no il lavoro va nella sua lista (SC-58, PA-32).
import { ownerOf } from '../people/owner'
import { work } from '../saves/shared-shapes'
import { giveTask, whyNotGive } from '../tasks/tasks'
import { rule } from './rule'

export const ownerWork = rule<'owner.work'>({
  parts: { work },
  check: (state, { work }) => whyNotGive(state, ownerOf(state), work),
  run(state, { work }) { giveTask(state, ownerOf(state), work) },
})
