// La scheda del proprietario (SC-59): che cosa fa, che cosa ha in mano, e come si ferma.
import type { OwnerWork } from '../../shared/commands'
import type { OwnerPage } from '../../shared/pages/owner'
import type { Saying } from '../../shared/pages/saying'
import { ownerOf } from '../people/owner'
import { named } from '../plan/names'
import { getById, type State } from '../state'
import { taskOf } from '../tasks/tasks'
import { HIDDEN } from './parts'

export function owner(state: State): OwnerPage {
  const person = ownerOf(state), task = taskOf(state, person), isBusy = task !== undefined || person.goal !== null
  return {
    page: 'owner', at: state.now,
    says: task ? about(state, task.work) : { code: isBusy ? 'owner.going' : 'owner.idle' },
    holds: person.goods.map(({ product, units }) => ({ product, units })),
    // «Rimetti a posto» compare con il suo lavoro
    can: { stop: isBusy ? null : HIDDEN, putBack: HIDDEN },
  }
}

function about(state: State, work: OwnerWork): Saying {
  switch (work.kind) {
    case 'build': return { code: 'owner.build', furniture: named(getById(state.furniture, work.furniture, 'il pacco')) }
    default: throw new Error(`pagine: di «${work.kind}» non si sa ancora che cosa dire`)
  }
}
