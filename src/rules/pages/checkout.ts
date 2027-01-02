// La scheda di una cassa pronta (SC-59): chi serve, quanti aspettano, gli scontrini di oggi, le buste. Si chiede come `furniture`.
import { MINUTE } from '../../catalog'
import type { Time } from '../../shared/basics'
import type { PersonLook } from '../../shared/frame'
import type { CheckoutPage } from '../../shared/pages/checkout'
import type { Saying } from '../../shared/pages/saying'
import { isUnserved, nextAt, receiptsOf } from '../checkout/serve'
import { ownerOf } from '../people/owner'
import { getById, type FurnitureState, type State } from '../state'
import { taskOf } from '../tasks/list'
import { whyNotGive } from '../tasks/tasks'
import { personLook } from '../view/looks'
import { common, isComing, readyCans, shelfCards } from './furniture'
import { HIDDEN } from './parts'

export function checkoutPage(state: State, piece: FurnitureState): CheckoutPage {
  const owner = ownerOf(state), serves = servesAt(state, piece), people = peopleAt(state, piece), waiting = people.length
  const shelves = shelfCards(state, piece), says: Saying = shelves.some(({ missing }) => missing) ? { code: 'bags.missing' } : isUnserved(state, piece) ? { code: 'checkout.unserved', waiting } : { code: 'nothing.missing' }
  return {
    page: 'checkout', ...common(state, piece), says, coming: isComing(state, piece), shelves,
    serves, waiting, line: people.map(({ look }) => look), people, waited: waitedAt(state, piece), receipts: receiptsOf(state, piece.id),
    // se serve già qui, o ci sta andando, al posto del pulsante c'è la riga che lo dice (SC-57)
    can: { serve: serves === null ? whyNotGive(state, owner, { kind: 'serve', station: piece.id }) : HIDDEN, ...readyCans(state, piece) },
  }
}

/** Chi è in fila, dal primo, come lo ha il negozio in 3D. */
const peopleAt = (state: State, { id }: FurnitureState): readonly PersonLook[] =>
  state.lines.find(({ checkout }) => checkout === id)?.people.map(({ who }) => personLook(state, getById(state.people, who, 'il cliente'))) ?? []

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
