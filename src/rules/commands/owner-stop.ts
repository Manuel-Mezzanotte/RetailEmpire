// «Fermati»: finisce il passo e resta lì (PA-31).
import { ownerOf } from '../people/owner'
import { stopWalking } from '../walk/walk'
import { rule } from './rule'

export const ownerStop = rule<'owner.stop'>({
  check: () => null,
  run(state) { stopWalking(state, ownerOf(state)) },
})
