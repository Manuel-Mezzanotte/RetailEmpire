// «Monta»: si va al pacco e si lavora lì, per i minuti del catalogo (CO-61).
import { cellsToBuild, facingTo } from '../plan/access'
import { toBuild } from '../plan/building'
import { planOf } from '../plan/plan'
import { arrivalFrom, roadsTo } from '../plan/roads'
import { findById, type FurnitureState, type PersonState, type State } from '../state'
import { walkersOf } from '../walk/walk'
import { job } from './job'

export const build = job<'build'>({
  check(state, person, { furniture: id }) {
    const furniture = findById(state.furniture, id)
    if (!furniture) return { code: 'gone' }
    if (furniture.state !== 'parcel') return { code: 'impossible' }                // non è ancora arrivato, o è già montato
    return cellFor(state, person, furniture) === null ? { code: 'walk.noWay' } : null
  },
  toFill: () => [],
  trip: () => null,
  next(state, person, { furniture: id }) {
    const furniture = findById(state.furniture, id)
    if (furniture?.state !== 'parcel') return null
    const cell = cellFor(state, person, furniture)
    if (cell === null) return null
    if (cell !== person.cell) return { go: cell }
    return { gesture: { kind: 'build', furniture: id }, facing: facingTo(furniture, cell), lasts: toBuild(furniture) }
  },
  own: ({ furniture }) => ({ kind: 'build', furniture }),
})

/** Da dove lo monta: la casella più vicina fra tutte quelle accanto, senza muri in mezzo (PA-117). `null` se non ci si arriva. */
function cellFor(state: State, person: PersonState, furniture: FurnitureState): number | null {
  const plan = planOf(state)
  return arrivalFrom(roadsTo(plan, cellsToBuild(plan, furniture), walkersOf(person)), person.cell, person.heading)
}
