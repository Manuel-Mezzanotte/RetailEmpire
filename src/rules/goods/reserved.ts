// Ciò che è già promesso (ME-06, ME-07): i pezzi che qualcuno sta andando a prendere, e il posto per quelli che porterà o che ha in mano. Le
// riserve sono scritte sull'incarico e sui pezzi in mano: qui si sommano ogni volta, così non ne resta mai una dimenticata.
import type { CatalogId, Id } from '../../shared/basics'
import type { Carried, PersonState, State, Stay, Trip } from '../state'
import { handsOf, tripsOf, unitsFrom } from './hands'
import { capacityOf, contentsOf, isIn, isMeantFor, keyOf, samePlace } from './stay'

/** Quanto di un posto è promesso: `units` pezzi a chi li va a prendere, `room` posti a quelli che arriveranno o torneranno. */
export interface Reserved { readonly place: Stay; readonly product: CatalogId; units: number; room: number }
/** Dal nome del posto, `keyOf`. */
export type Reserves = ReadonlyMap<string, Reserved>

/**
 * Chi sta decidendo dove va ciò che porta, e per quale collo. `trips`: i suoi viaggi, come sarebbero. Quello di `but`, il suo posto nell'elenco, è
 * quello che si sta decidendo, e non conta. `about`: il prodotto di cui si decide; `null` se è tutto ciò che ha in mano.
 */
export interface Asking { readonly who: Id; readonly trips: readonly Trip[]; readonly but: number | null; readonly about: CatalogId | null }
/** Chi comincerebbe un lavoro nuovo: i viaggi che sta facendo non contano più. */
export const anew = ({ id }: Pick<PersonState, 'id'>): Asking => ({ who: id, trips: [], but: null, about: null })

/**
 * Le riserve di tutti, posto per posto.
 *
 * `asking`: chi sta decidendo. Un ripiano in sala che ha appena svuotato lo può riempire lui, con ciò di cui decide. Nel retro invece i pezzi che
 * ha in mano possono ancora tornare, e quel posto resta occupato (ME-07). Senza `asking` contano i viaggi di tutti: è così che si cerca il secondo
 * collo, che deve trovare il suo posto libero adesso (ME-58).
 *
 * `leaving`: l'arredo che si sta vendendo. Chi ha in mano della merce partita da lì le cerca un posto nuovo, e quello in cui la stava
 * portando non è più suo.
 */
export function reservesOf(state: State, asking: Asking | null = null, leaving: Id | null = null): Reserves {
  const all = new Map<string, Reserved>()
  const at = (place: Stay, product: CatalogId): Reserved => {
    const key = keyOf(place), known = all.get(key)
    if (known) return known
    const fresh = { place, product, units: 0, room: 0 }
    all.set(key, fresh)
    return fresh
  }
  for (const person of state.people) if (person.kind !== 'customer') {
    const its = person.id === asking?.who ? asking : null, trips = its?.trips ?? tripsOf(state, person), { of, loose } = handsOf(person.goods, trips)
    /** `isDeciding`: sono i pezzi di cui si decide. */
    const hold = (goods: readonly Carried[], isDeciding: boolean): void => {
      for (const { product, units, home } of goods) {
        const isFree = isDeciding && its !== null && home?.at === 'onShelf' && (its.about === null || its.about === product)
        if (home !== null && !isFree) at(home, product).room += units
      }
    }
    hold(loose, its?.but === null)
    for (const [index, { product, take, put }] of trips.entries()) {
      const goods = of[index], isDeciding = its !== null && index === its.but
      hold(goods, isDeciding)
      if (isDeciding) continue
      for (const { place, units } of take) at(place, product).units += units
      // ciò che torna da dove è partito è già contato: sono gli stessi pezzi che tengono il posto
      const isMoving = leaving !== null && goods.some(({ home }) => isIn(home, leaving))
      if (!isMoving) for (const { place, units } of put) at(place, product).room += Math.max(0, units - unitsFrom(goods, place))
    }
  }
  return all
}
/** Quanti pezzi di un ripiano in sala stanno già passando a un cliente: sono suoi, anche se non li ha ancora in mano (ME-05, ME-64). */
export const pickedFrom = (state: State, place: Stay): number =>
  state.people.reduce((sum, { gesture }) => (gesture?.kind === 'pick' && samePlace(gesture.place, place) ? sum + gesture.units : sum), 0)

/** I posti che restano occupati finché una persona ha in mano ciò che ha preso (ME-07). */
export function homesOf({ goods }: PersonState): Reserves {
  const homes = new Map<string, Reserved>()
  for (const { product, units, home } of goods) if (home !== null) {
    const known = homes.get(keyOf(home))
    if (known) known.units += units
    else homes.set(keyOf(home), { place: home, product, units, room: 0 })
  }
  return homes
}

/** Quanti pezzi di un prodotto può ancora prendere un posto, senza toccare ciò che è promesso ad altri. Tiene un prodotto solo (ME-13). */
export function roomFor(state: State, place: Stay, product: CatalogId, reserves: Reserves): number {
  const there = contentsOf(state, place), reserved = reserves.get(keyOf(place)), held = there?.product ?? reserved?.product ?? product
  if (there === null || held !== product || !isMeantFor(place, there.label, product)) return 0
  return capacityOf(state, place, product) - there.units - (reserved?.room ?? 0)
}
/** Quanti pezzi di un prodotto si possono ancora prendere da un posto. */
export function unitsFree(state: State, place: Stay, product: CatalogId, reserves: Reserves): number {
  const there = contentsOf(state, place)
  return there?.product === product ? there.units - (reserves.get(keyOf(place))?.units ?? 0) - pickedFrom(state, place) : 0
}
