// La visita di un cliente (CL-143): che cosa ha preso, e come se ne va. La spesa è in shopping.ts, la fila e il pagamento sono della cassa.
import { beside } from '../beside'
import { planOf } from '../plan/plan'
import { wayOutFrom } from '../plan/street'
import type { Line, PersonState, State, VisitState } from '../state'
import { setWake } from '../time/wakes'
import { faceOf } from '../view/looks'
import { tell, tellHands } from '../view/news'

/** La sua visita. Chi lavora non ne ha: chiederla è un difetto di chi chiede. */
export function visitOf({ id, visit }: PersonState): VisitState {
  if (!visit) throw new Error(`clienti: ${id} non è un cliente`)
  return visit
}
/** Smette di cercare: il ripiano a cui andava, il simile, e l'acquisto d'impulso che non ha ancora in mano. */
export function stopLooking(visit: VisitState): void {
  visit.aim = visit.swap = null
  if (!visit.taken.some(({ product }) => product === visit.impulse)) visit.impulse = null
}
/** Che cosa ha preso, con il prezzo che ha visto (CL-64). */
export const basketOf = (person: PersonState): readonly Line[] => visitOf(person).taken

/**
 * Se ne va: ha pagato, e la spesa è nella busta (AS-90), oppure esce senza niente. La chiama la cassa appena il pagamento è finito. Il cestino
 * torna da solo al suo posto; il carrello lo riporta lui (CL-70).
 */
export function goHome(state: State, person: PersonState): void {
  const visit = visitOf(person), { party } = visit, face = faceOf(person)
  stopLooking(visit)
  visit.leaving = true
  if (party) party.errand = party.carrier === 'cart' ? 'return' : null
  if (visit.taken.length > 0 || (party && party.carrier !== 'hand')) tellHands(state, person)
  if (faceOf(person) !== face) tell(state, { is: 'mood', at: state.now, who: beside(state).people.of(person.id), face: faceOf(person), hurry: false })
  person.goal = wayOutFrom(planOf(state), person.cell)
  person.heading = null
  // una sveglia ce l'ha sempre, anche chi è già sulla strada: è lì che sparisce
  if (person.from === null) setWake(state, 'person', person, state.now)
}
