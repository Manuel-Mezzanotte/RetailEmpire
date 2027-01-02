// Il giro di chi non trova niente di ciò che cercava (CL-145, CL-147): tre ripiani, un minuto davanti a ognuno, e poi si arrende.
import { BROWSES, CUSTOMER_TIMES, PRODUCTS, getFurniture } from '../../catalog'
import type { CatalogId } from '../../shared/basics'
import { isStorage } from '../goods/storage'
import { foundNothing } from '../notices/events'
import { facingTo } from '../plan/access'
import { planOf } from '../plan/plan'
import { arrivalFrom, roadsTo } from '../plan/roads'
import type { Browsing, Gesture, PersonState, State, VisitState } from '../state'
import { begin } from '../tasks/gestures'
import { dayOf } from '../time/clock'
import { stepOn } from '../walk/walk'
import { nearestTo, placesFor, spotOf, type Offer } from './spots'
import { think } from './thoughts'

/** Se di ciò che cercava non c'è niente, e in mano ha al massimo un acquisto d'impulso: allora prima di arrendersi fa un giro. Un passante della fase 1 no (CL-12). */
export const isLost = ({ party, list, taken, impulse }: VisitState): boolean => party !== null && taken.every(({ product }) => product === impulse) && list.every(({ went }) => went === null || went === 'noRoom')

/** Va al prossimo ripiano da guardare, o se ce l'ha davanti lo guarda. Falso se ha finito il giro, o se non ce n'è un altro. */
export function looksAround(state: State, person: PersonState): boolean {
  const visit = person.visit!
  if (visit.browse === null) think(state, visit, { is: 'nothingSold' })
  const { seen } = visit.browse ??= { at: state.now, sold: soldNow(state), seen: [], gaveUp: null }
  const next = seen.length < BROWSES ? nextToSee(state, person, seen) : null
  if (!next) return false
  const places = placesFor(state, { furniture: next.furniture.id, shelf: next.shelf })
  if (places.includes(person.cell)) {
    begin(state, person, { gesture: { kind: 'browse', furniture: next.furniture.id, shelf: next.shelf }, facing: facingTo(next.furniture, person.cell), lasts: CUSTOMER_TIMES.browse })
  } else {
    person.goal = arrivalFrom(roadsTo(planOf(state), places, 'customers'), person.cell, person.heading)
    stepOn(state, person)
  }
  return true
}
/** Il più vicino che non ha ancora guardato. 💡 Prima di un altro arredo: gli altri ripiani di questo li vede dallo stesso posto, e un giro si deve vedere. */
function nextToSee(state: State, person: PersonState, seen: readonly Spot[]): Offer | null {
  const shelves = displayed(state).filter(({ furniture: { id }, shelf }) => !seen.some((one) => one.furniture === id && one.shelf === shelf)), fresh = shelves.filter(({ furniture: { id } }) => !seen.some((one) => one.furniture === id))
  return nearestTo(person, state, fresh) ?? nearestTo(person, state, shelves)
}
type Spot = Pick<Browsing, 'furniture' | 'shelf'>
/** I ripiani in sala di cui si vende qualcosa. */
const displayed = (state: State): readonly Offer[] => state.furniture.flatMap((furniture) => (furniture.state !== 'ready' || isStorage(getFurniture(furniture.model)) ? [] : furniture.shelves
  .flatMap(({ label, product }, index) => { const sold = product ?? label; return sold !== null && isSold(sold) ? [{ furniture, shelf: index + 1, product: sold }] : [] })))
const isSold = (product: CatalogId): boolean => PRODUCTS.some(({ id }) => id === product)
/** Che cosa si vendeva, nell'ordine del catalogo: è la fotografia di questa causa (CL-99). */
function soldNow(state: State): CatalogId[] {
  const sold = new Set(displayed(state).map(({ product }) => product))
  return PRODUCTS.filter(({ id }) => sold.has(id)).map(({ id }) => id)
}

export const isBrowsing = (gesture: Gesture): gesture is Browsing => gesture.kind === 'browse'
/** L'ha guardato. */
export function finishLooking({ visit }: PersonState, { furniture, shelf }: Browsing): void { visit!.browse!.seen.push({ furniture, shelf }) }
/** Se quel ripiano è ancora lì davanti (CL-138). */
export function looksHere(state: State, { cell, facing }: PersonState, { furniture, shelf }: Browsing): boolean {
  const spot = spotOf(state, { furniture, shelf })
  return spot !== null && placesFor(state, { furniture, shelf }).includes(cell) && facingTo(spot.furniture, cell) === facing
}

/** Se è uscito, o sta uscendo, per la causa «Niente di ciò che cercava» (CL-98): ha fatto il suo giro, e non ha preso niente. */
export const wentForNothing = ({ browse, taken }: Pick<VisitState, 'browse' | 'taken'>): boolean => browse !== null && taken.length === 0
/**
 * Si arrende adesso. L'avviso del giorno conta quanti sono, e che cosa cercavano di più; a pari merito, il primo nel catalogo. Si guarda quando
 * ognuno si è arreso: un giro può cominciare prima di mezzanotte e finire dopo, e chi è mandato via perché si chiude non si era arreso.
 */
export function tellNothing(state: State, { browse }: VisitState): void {
  browse!.gaveUp = state.now
  const today = dayOf(state.now), visits = [...state.history.visits, ...state.people.flatMap(({ visit }) => visit ?? [])]
  const lists = visits.flatMap(({ browse: round, list }) => (round && round.gaveUp !== null && dayOf(round.gaveUp) === today ? [list] : []))
  const many = (product: CatalogId): number => lists.filter((list) => list.some((one) => one.product === product)).length
  const [{ id }] = PRODUCTS.map((one) => ({ id: one.id, many: many(one.id) })).sort((a, b) => b.many - a.many)
  foundNothing(state, { customers: lists.length, product: id })
}
