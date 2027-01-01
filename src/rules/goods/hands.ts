// Di quale viaggio sono i pezzi che una persona ha in mano (ME-58). Non è scritto da nessuna parte: due colli dello stesso prodotto in mano si
// uniscono, e a chi li porta non importa quali pezzi vanno dove. Si contano sempre allo stesso modo, così ognuno sa sempre qual è il suo posto.
import { getGoods } from '../../catalog'
import type { Carried, Part, PersonState, Stack, State, Stay, Trip } from '../state'
import { cratesFor } from './count'
import { share, sumOf } from './parts'
import { samePlace } from './stay'

/** Quanti dei suoi pezzi sono già in mano: gli altri li deve ancora prendere. */
export const heldOf = ({ take, put }: Trip): number => sumOf(put) - sumOf(take)

/** I viaggi di una persona, un collo ognuno: quelli dell'incarico in corso, poi quelli che ha già per i lavori dopo. */
export const tripsOf = ({ tasks }: Pick<State, 'tasks'>, { id }: Pick<PersonState, 'id'>): readonly Trip[] => tasks.filter(({ who }) => who === id).flatMap(({ trips }) => trips)

/** I pezzi in mano, divisi: quelli di ogni viaggio, nell'ordine dato, e quelli che non sono di nessuno. */
export interface Hands { readonly of: readonly (readonly Carried[])[]; readonly loose: readonly Carried[] }
/** Ogni viaggio ha i primi pezzi del suo prodotto, quelli presi prima: è lo stesso ordine in cui si posano (move.ts). */
export function handsOf(goods: readonly Carried[], trips: readonly Trip[]): Hands {
  const left = goods.map((stack) => ({ ...stack }))
  const of = trips.map((trip) => {
    let wanted = heldOf(trip)
    return left.flatMap((stack): readonly Carried[] => {
      const some = stack.product === trip.product ? Math.min(stack.units, wanted) : 0
      wanted -= some
      stack.units -= some
      return some > 0 ? [{ ...stack, units: some }] : []
    })
  })
  return { of, loose: left.filter(({ units }) => units > 0) }
}
/** Di un viaggio lasciato a metà resta solo ciò che ha già in mano, con il posto dove andrà; `null` se non aveva ancora preso niente (PA-129). */
export function onlyHeld(trip: Trip): Trip | null {
  if (trip.take.length === 0) return trip
  const put = share(heldOf(trip), trip.put)
  return put.length > 0 ? { product: trip.product, take: [], put } : null
}

/** Quanti di quei pezzi vengono da un posto: lì il loro posto c'è sempre (ME-07). */
export const unitsFrom = (goods: readonly Carried[], place: Stay): number => goods.reduce((sum, { home, units }) => (samePlace(home, place) ? sum + units : sum), 0)
/** Da dove vengono. */
export const homesIn = (goods: readonly Carried[]): readonly Part[] => goods.flatMap(({ home, units }) => (home === null ? [] : [{ place: home, units }]))

/** I colli che ha in mano, come si contano (ME-59) e come si vedono: dal primo che poserà, con i pezzi che ci sono dentro (AS-89, SC-59). */
export function boxesOf(state: Pick<State, 'tasks'>, person: Pick<PersonState, 'id' | 'goods'>): readonly Stack[] {
  return [...new Set([...tripsOf(state, person), ...person.goods].map(({ product }) => product))].flatMap((product) => {
    const units = person.goods.reduce((sum, stack) => (stack.product === product ? sum + stack.units : sum), 0), { crate } = getGoods(product)
    return Array.from({ length: cratesFor(product, units) }, (_, index) => ({ product, units: Math.min(crate, units - index * crate) }))
  })
}
