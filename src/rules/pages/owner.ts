// La scheda del proprietario (SC-59): che cosa fa, che cosa ha in mano, e come si ferma.
import type { OwnerPage } from '../../shared/pages/owner'
import { unitsOf } from '../goods/move'
import { ownerOf } from '../people/owner'
import type { State } from '../state'
import { whyNotWork } from '../tasks/jobs'
import { ownerSays } from '../tasks/says'
import { taskOf } from '../tasks/tasks'
import { HIDDEN } from './parts'

export function owner(state: State): OwnerPage {
  const person = ownerOf(state), task = taskOf(state, person), isBusy = task !== undefined || person.goal !== null
  const canPutBack = person.goods.length > 0 && task?.work.kind !== 'putBack'
  return {
    page: 'owner', at: state.now,
    says: ownerSays(state),
    holds: [...new Set(person.goods.map(({ product }) => product))].map((product) => ({ product, units: unitsOf(person.goods, product) })),
    can: { stop: isBusy ? null : HIDDEN, putBack: canPutBack ? whyNotWork(state, person, { kind: 'putBack' }) : HIDDEN },
  }
}
