// Un lavoro che porta merce (docs/tecnica/regole.md, 10): un giro dopo l'altro, finché resta qualcosa da portare (ME-54).
import type { Reason } from '../../shared/reasons'
import { handsOf } from '../goods/hands'
import { anew, type Asking } from '../goods/reserved'
import type { PersonState, State, Stay, Trip } from '../state'
import type { Carrying, Job, WorkKind, WorkOf } from './job'
import { deliver, nextOnTrip } from './trips'

/** Ciò che cambia da un lavoro all'altro. */
export interface Errand<Work> extends Carrying<Work> {
  /** Perché non si può fare; la strada si guarda dopo. */
  check(state: State, person: PersonState, work: Work): Reason | null
  /** I ripiani che riempirà, dal primo, per un lavoro che ne riempie (ME-54). */
  toFill?(state: State, person: PersonState, work: Work): readonly Stay[]
  own(work: Work): Work
}

/** È una `function` perché la chiamano i lavori appena nascono, e questo file può nascere dopo di loro. */
export function errand<Kind extends WorkKind>({ check, toFill = () => [], plan, places, own }: Errand<WorkOf<Kind>>): Job<WorkOf<Kind>> {
  const carrying: Carrying<WorkOf<Kind>> = { plan, places }
  return {
    check(state, person, work) {
      const why = check(state, person, work)
      if (why) return why
      const left = toFill(state, person, work), asking = anew(person)
      const first = person.goods.length === 0 ? plan(state, person, work, left, asking) : claimed(state, person, carrying, work, left, asking).at(0)
      return first && nextOnTrip(state, person, first) ? null : { code: 'walk.noWay' }
    },
    toFill,
    carrying,
    next: () => null,
    own,
  }
}

/**
 * I viaggi dei pezzi in mano che non sono di nessuno, un prodotto per volta: un lavoro che porta merce prende quelli che gli servono e rimette a
 * posto gli altri (ME-65). Quelli di `asking` restano come sono.
 */
export function claimed<Work>(state: State, person: PersonState, { places }: Carrying<Work>, work: Work, toFill: readonly Stay[], asking: Asking): readonly Trip[] {
  const { loose } = handsOf(person.goods, asking.trips), trips: Trip[] = []
  for (const product of new Set(loose.map((stack) => stack.product))) {
    const held = { product, goods: loose.filter((stack) => stack.product === product), now: null, asking: { ...asking, trips: [...asking.trips, ...trips], about: product } }
    trips.push(deliver(state, held, places(state, person, work, held, toFill)))
  }
  return trips
}
