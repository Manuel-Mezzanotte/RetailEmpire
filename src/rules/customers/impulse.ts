// L'acquisto d'impulso (CL-56, CL-57, CL-07): un prodotto che non era in lista, preso perché ci si passa vicino.
import { IMPULSE, PERCENT, PRODUCTS, REACTIONS, WEIGHS_MORE, WHOLE, getFurniture } from '../../catalog'
import { cellFrom, type CatalogId } from '../../shared/basics'
import { STREAM, pick } from '../../shared/dice'
import { lineAhead, queues } from '../checkout/line'
import { priceOf } from '../money/prices'
import { apart } from '../plan/cells'
import { planOf } from '../plan/plan'
import { roadsTo, stepsFrom } from '../plan/roads'
import type { PersonState, State } from '../state'
import { spareRoom } from './carries'
import { homeOf } from './neighbourhood'
import { aimAt, insideDoors, nearestTo, placesFor, stockedWith, type Offer } from './spots'
import { verdictOf } from './wants'

const ON_IMPULSE: readonly CatalogId[] = PRODUCTS.filter(({ data }) => data.impulse).map(({ id }) => id)

/**
 * Che cosa prende passando di lì, se prende qualcosa: il più vicino a due caselle o meno, fra quelli che gli stanno in mano, nel budget e a un
 * prezzo che gli va bene. `isDone`: ha finito la lista e sta per andare alla cassa. 💡 Allora conta anche ciò che c'è accanto alla sua fila,
 * perché una volta in fila non ne esce più.
 */
export function temptedBy(state: State, person: PersonState, isDone: boolean): Offer | null {
  const visit = person.visit!, { group, list, swaps } = visit
  if (!visit.party || visit.impulse !== null || spareRoom(visit) < 1) return null
  const { profile } = homeOf(group), often = REACTIONS[profile].buysOnImpulse * PERCENT, ticket = pick(WHOLE, state.seed, STREAM.buysOnImpulse, group)
  if (ticket >= often * WEIGHS_MORE.times) return null
  const plan = planOf(state), ahead = isDone ? lineAhead(state, person) : [], at = [person.cell, ...ahead]
  /** Quanti passi ci sono, al massimo, da una di quelle caselle a davanti al ripiano. */
  const within = (offer: Offer, cells: readonly number[], most: number): boolean => {
    const map = roadsTo(plan, placesFor(state, aimAt(offer)), 'customers')
    return cells.some((cell) => { const steps = stepsFrom(map, cell); return steps !== null && steps <= most })
  }
  const passes = (offer: Offer): boolean => isNear(offer, at) && within(offer, at, IMPULSE.near)
  /** Dove vale il doppio: accanto a una fila e, per i visitatori occasionali, anche vicino all'ingresso. */
  const isTwice = (offer: Offer): boolean => within(offer, queues(state), IMPULSE.near) || (WEIGHS_MORE.on[profile] === 'impulseAtEntrance' && within(offer, insideDoors(plan), IMPULSE.entrance))
  const offers = ON_IMPULSE.filter((product) => !list.some((one) => one.product === product) && !swaps.some(({ instead }) => instead === product)).flatMap((product) => stockedWith(state, product))
  return nearestTo(person, state, offers.filter((offer) => passes(offer) && (ticket < often || isTwice(offer))
    && verdictOf(state, visit, { product: offer.product, units: 1, matters: 'optional', like: offer.product }, priceOf(state, offer.product)) === 'takes'))
}
/** In linea d'aria, per non cercare la strada di chi è dall'altra parte del negozio. */
const isNear = ({ furniture: { model, place } }: Offer, cells: readonly number[]): boolean => {
  const { width, depth } = getFurniture(model)
  return cells.some((cell) => apart(cellFrom(cell), place) <= IMPULSE.near + width + depth)
}
