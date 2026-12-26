// La visita di un cliente (CL-143): che cosa ha preso, e come se ne va. La spesa è in shopping.ts, la fila e il pagamento sono della cassa.
import { beside } from '../beside'
import { planOf } from '../plan/plan'
import { wayOutFrom } from '../plan/street'
import type { Line, PersonState, State, VisitState } from '../state'
import { faceOf, holdingOf } from '../view/looks'
import { tell } from '../view/news'
import { sendTo } from '../walk/walk'

/** La sua visita. Chi lavora non ne ha: chiederla è un difetto di chi chiede. */
export function visitOf({ id, visit }: PersonState): VisitState {
  if (!visit) throw new Error(`clienti: ${id} non è un cliente`)
  return visit
}
/** Che cosa ha preso, con il prezzo che ha visto (CL-64). */
export const basketOf = (person: PersonState): readonly Line[] => visitOf(person).taken

/** Se ne va: ha pagato, e la spesa è nella busta (AS-90), oppure esce senza niente. */
export function goHome(state: State, person: PersonState): void {
  const visit = visitOf(person), face = faceOf(person)
  visit.aim = null
  visit.leaving = true
  const who = beside(state).people.of(person.id), at = state.now
  if (visit.taken.length > 0) tell(state, { is: 'hands', at, who, holds: holdingOf(person) })
  if (faceOf(person) !== face) tell(state, { is: 'mood', at, who, face: faceOf(person), hurry: false })
  sendTo(state, person, wayOutFrom(planOf(state), person.cell))
}
