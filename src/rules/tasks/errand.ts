// Un lavoro che porta merce (docs/tecnica/regole.md, 10): un viaggio dopo l'altro, finché resta qualcosa da portare (ME-54).
import type { Reason } from '../../shared/reasons'
import type { Part, PersonState, State, Stay, Trip } from '../state'
import type { Job, WorkKind, WorkOf } from './job'
import { deliver, goesOn, nextOnTrip } from './trips'

/** Ciò che cambia da un lavoro all'altro. */
export interface Errand<Work> {
  /** Perché non si può fare; la strada si guarda dopo. */
  check(state: State, person: PersonState, work: Work): Reason | null
  /** I ripiani che riempirà, dal primo, per un lavoro che ne riempie (ME-54). */
  toFill?(state: State, person: PersonState, work: Work): readonly Stay[]
  /** Il prossimo viaggio, a mani vuote; `null` se non resta niente da portare. `toFill`: i ripiani che gli restano. */
  plan(state: State, person: PersonState, work: Work, toFill: readonly Stay[]): Trip | null
  /**
   * Dove può posare ciò che ha già in mano, e quanti pezzi al massimo; quelli che avanzano tornano da dove sono partiti. `now`: il viaggio
   * che stava facendo, e che non va più bene (ME-66); `null` se il lavoro è nuovo, e la merce gli era rimasta in mano da prima (ME-65).
   */
  places(state: State, person: PersonState, work: Work, now: Trip | null, toFill: readonly Stay[]): readonly Part[]
  own(work: Work): Work
}

/** È una `function` perché la chiamano i lavori appena nascono, e questo file può nascere dopo di loro. */
export function errand<Kind extends WorkKind>({ check, toFill = () => [], plan, places, own }: Errand<WorkOf<Kind>>): Job<WorkOf<Kind>> {
  const trip = (state: State, person: PersonState, work: WorkOf<Kind>, now: Trip | null, left: readonly Stay[]): Trip | null => {
    if (now && goesOn(state, person, now)) return now
    return person.goods.length === 0 ? plan(state, person, work, left) : deliver(state, person, now, places(state, person, work, now, left))
  }
  return {
    check(state, person, work) {
      const why = check(state, person, work)
      if (why) return why
      const first = trip(state, person, work, null, toFill(state, person, work))
      return first && nextOnTrip(state, person, first) ? null : { code: 'walk.noWay' }
    },
    toFill,
    trip,
    next: (state, person, _, now) => (now ? nextOnTrip(state, person, now) : null),
    own,
  }
}
