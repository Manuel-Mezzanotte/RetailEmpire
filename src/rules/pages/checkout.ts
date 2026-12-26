// La scheda di una cassa pronta (SC-59): chi serve, quanti aspettano, gli scontrini di oggi, le buste. Si chiede come `furniture`.
import { MINUTE } from '../../catalog'
import type { Time } from '../../shared/basics'
import type { CheckoutPage } from '../../shared/pages/checkout'
import type { Saying } from '../../shared/pages/saying'
import { peopleAt } from '../checkout/line'
import { isUnserved, nextAt, receiptsOf } from '../checkout/serve'
import { bagsIn } from '../notices/troubles'
import { ownerOf } from '../people/owner'
import type { FurnitureState, State } from '../state'
import { whyNotWork } from '../tasks/jobs'
import { taskOf } from '../tasks/tasks'
import { cans, common, isComing, shelfCards } from './furniture'
import { HIDDEN } from './parts'

export function checkoutPage(state: State, piece: FurnitureState): CheckoutPage {
  const owner = ownerOf(state), serves = servesAt(state, piece), waiting = peopleAt(state, piece.id)
  const says: Saying = bagsIn(piece) === 0 ? { code: 'bags.missing' } : isUnserved(state, piece) ? { code: 'checkout.unserved', waiting } : { code: 'nothing.missing' }
  return {
    page: 'checkout', ...common(state, piece), says, coming: isComing(state, piece), shelves: shelfCards(state, piece),
    serves, waiting, waited: waitedAt(state, piece), receipts: receiptsOf(state, piece.id),
    // se serve già qui, o ci sta andando, al posto del pulsante c'è la riga che lo dice (SC-57)
    can: { serve: serves === null ? whyNotWork(state, owner, { kind: 'serve', station: piece.id }) : HIDDEN, ...cans(state, piece) },
  }
}

/** Il proprietario: `going` anche se prima deve finire lo scontrino di un'altra cassa. Chi qui finisce solo quello cominciato non serve più. */
function servesAt(state: State, { id }: FurnitureState): CheckoutPage['serves'] {
  const owner = ownerOf(state), work = taskOf(state, owner)?.work, { from, goal, gesture } = owner
  if (work?.kind !== 'serve' || work.station !== id) return null
  return from === null && goal === null && (gesture?.kind !== 'scan' || gesture.checkout === id) ? 'here' : 'going'
}
/** Da quanto aspetta il primo a cui non stanno ancora passando la spesa: minuti interi, almeno uno. */
function waitedAt(state: State, { id }: FurnitureState): Time | null {
  const first = nextAt(state, id)
  if (!first) return null
  const waits = state.now - first.since
  return Math.max(MINUTE, waits - (waits % MINUTE))
}
