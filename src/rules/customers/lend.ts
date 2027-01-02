// Cestini e carrelli (CL-65…68, CL-70): non si contano e non finiscono mai, basta che ci sia da dove prenderli. Il carrello sta fuori, il
// cestino appena dentro; a mano non si ferma nessuno (CL-66).
import { CARRIES, CUSTOMER_TIMES, getFurniture } from '../../catalog'
import type { Carrier } from '../../shared/visitors'
import { cellsToUse, facingTo } from '../plan/access'
import { planOf } from '../plan/plan'
import { arrivalFrom, roadsTo } from '../plan/roads'
import { findById, type FurnitureState, type Gesture, type Lending, type PersonState, type State } from '../state'
import { begin } from '../tasks/gestures'
import { tellHands } from '../view/news'
import { stepOn } from '../walk/walk'
import { visitOf } from './visit'

type Lent = Exclude<Carrier, 'hand'>
const lends = ({ model, state }: FurnitureState, what: Lent): boolean => state === 'ready' && getFurniture(model).data.lends === what
const cellsOf = (state: State, piece: FurnitureState): readonly number[] => cellsToUse(planOf(state), piece, 'customers')
/** La casella da cui si prende, o si riporta: quella a cui arriva prima. `null` se non ce n'è nessuna, o se non ci si arriva. */
function placeFor(state: State, person: PersonState, what: Lent): number | null {
  const cells = state.furniture.flatMap((piece) => (lends(piece, what) ? cellsOf(state, piece) : []))
  return cells.length === 0 ? null : arrivalFrom(roadsTo(planOf(state), cells, 'customers'), person.cell, person.heading)
}

/**
 * Che cosa va a prendere, contati i pezzi della lista (CL-65): niente se ci sta in mano, un cestino fino a dodici, poi un carrello. Se quello
 * non c'è va bene l'altro (CL-67); se non c'è nemmeno l'altro resta a mani vuote (CL-68).
 */
function wants(state: State, person: PersonState): Lent | null {
  const units = visitOf(person).list.reduce((sum, article) => sum + article.units, 0)
  if (units <= CARRIES.hand) return null
  const either: readonly Lent[] = units <= CARRIES.basket ? ['basket', 'cart'] : ['cart', 'basket']
  return either.find((what) => placeFor(state, person, what) !== null) ?? null
}
/** È appena arrivato dalla strada, e sceglie. */
export function chooseCarrier(state: State, person: PersonState): void {
  const { party } = visitOf(person)
  if (party) party.errand = wants(state, person)
}

/**
 * Se deve ancora prendere un cestino o un carrello, o riportarlo: fa un passo, o comincia il gesto. Falso se non deve, o se non si può più: il
 * portacestini può essere venduto mentre ci va, e allora sceglie di nuovo (CL-138). 💡 Se non c'è più nessuna fila di carrelli esce dal lotto
 * con il suo.
 */
export function runsErrand(state: State, person: PersonState): boolean {
  const { party, leaving } = visitOf(person)
  if (!party || party.errand === null) return false
  if (!leaving && placeFor(state, person, asLent(party.errand)) === null) party.errand = wants(state, person)
  const { errand } = party, place = errand && placeFor(state, person, asLent(errand))
  if (errand === null || place === null) return false
  if (place !== person.cell) { person.goal = place; stepOn(state, person); return true }
  const piece = state.furniture.find((one) => lends(one, asLent(errand)) && cellsOf(state, one).includes(place))!
  begin(state, person, { gesture: { kind: errand === 'return' ? 'giveBack' : 'borrow', furniture: piece.id }, facing: facingTo(piece, place), lasts: CUSTOMER_TIMES.lend })
  return true
}
/** Si riporta solo il carrello: il cestino, dopo aver pagato, torna da solo al suo posto (CL-70). */
const asLent = (errand: Lent | 'return'): Lent => (errand === 'return' ? 'cart' : errand)

export const isLending = (gesture: Gesture): gesture is Lending => gesture.kind === 'borrow' || gesture.kind === 'giveBack'
/** Il gesto è finito: ce l'ha, o l'ha rimesso in fila. */
export function finishLending(state: State, person: PersonState): void {
  const party = visitOf(person).party!
  if (party.errand !== 'return' && party.errand !== null) party.carrier = party.errand
  party.errand = null
  tellHands(state, person)
}
/** Se il gesto si può finire da dove sta: l'arredo è ancora lì davanti (CL-138). */
export function lendsHere(state: State, { cell, facing, visit }: PersonState, { furniture }: Lending): boolean {
  const piece = findById(state.furniture, furniture), errand = visit?.party?.errand ?? null
  return errand !== null && piece !== undefined && lends(piece, asLent(errand)) && cellsOf(state, piece).includes(cell) && facingTo(piece, cell) === facing
}
