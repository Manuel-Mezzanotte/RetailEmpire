// La scheda del proprietario (SC-59): che cosa fa, che cosa ha in mano, e come si ferma.
import type { OwnerPage } from '../../shared/pages/owner'
import { boxesOf } from '../goods/hands'
import { ownerOf } from '../people/owner'
import type { State } from '../state'
import { ownerSays } from '../tasks/says'
import { taskOf } from '../tasks/list'
import { whyNotGive } from '../tasks/tasks'
import { HIDDEN } from './parts'
import { asSeen } from './seen'

export function owner(state: State): OwnerPage {
  const person = ownerOf(state), task = taskOf(state, person), isBusy = task !== undefined || person.goal !== null
  const canPutBack = person.goods.length > 0 && task?.work.kind !== 'putBack', seen = asSeen(state)
  return {
    page: 'owner', at: state.now,
    says: ownerSays(state),
    holds: boxesOf(seen, ownerOf(seen)),
    can: { stop: isBusy ? null : HIDDEN, putBack: canPutBack ? whyNotGive(state, person, { kind: 'putBack' }) : HIDDEN },
  }
}
