// «Fermati»: finisce il passo e resta lì (PA-31). Un gesto lo lascia subito, e non si perde niente (PA-33).
import { ownerOf } from '../people/owner'
import { dropTask } from '../tasks/tasks'
import { stopWalking } from '../walk/walk'
import { rule } from './rule'

export const ownerStop = rule<'owner.stop'>({
  parts: {},
  check: () => null,
  run(state) {
    const owner = ownerOf(state)
    dropTask(state, owner)
    stopWalking(state, owner)
  },
})
