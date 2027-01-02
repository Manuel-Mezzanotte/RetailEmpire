// Ciò che resta di una visita finita (CL-132): la visita intera per sette giorni, e per sempre il ricordo di quel gruppo.
import { REMEMBERED, THOUGHTS, VISITS_KEPT, getProduct } from '../../catalog'
import type { CatalogId } from '../../shared/basics'
import { addById, findById, type GroupState, type Line, type PersonState, type State } from '../state'
import { dayOf } from '../time/clock'

/**
 * Un cliente esce dal lotto. Chi non è mai entrato non è venuto (CL-134), e un passante della fase 1 non è un gruppo del quartiere: di loro non
 * resta niente.
 */
export function remember(state: State, { id, look, wardrobe, visit }: PersonState): void {
  if (!visit?.party || visit.party.entered === null) return
  const { group, day, party, list, taken, swaps, impulse, lacked, browse, moment, thoughts } = visit, { people, travel, budget, carrier, came, entered, paid, joined, out } = party
  addById(state.history.visits, { id, look, wardrobe, group, day, people, travel, budget, carrier, came, entered, paid, joined, out, left: state.now, list, taken, swaps, impulse, lacked, browse, moment, thoughts: thoughts.slice(0 - THOUGHTS.shown) })
  let known = findById(state.groups, group)
  const today = dayOf(party.came)
  if (!known) addById(state.groups, known = { id: group, wardrobe, visits: 0, first: today, last: today, days: 0, spent: 0, departments: [], recent: [] })
  const since = today - known.last
  known.days = since < REMEMBERED.days ? shifted(known.days, since) | 1 : 1
  known.last = today
  known.visits++
  if (party.paid !== null) bought(known, taken)
}
/** Ha già comprato qualcosa, in una visita finita (SV-03). */
export const hasBought = ({ groups }: State, group: number): boolean => (findById(groups, group)?.spent ?? 0) > 0
/** I suoi giorni visti da un'ultima visita più recente: ognuno è più lontano, e i più vecchi escono. */
const shifted = (days: number, by: number): number => (days << by) & ((1 << REMEMBERED.days) - 1)

function bought(known: GroupState, lines: readonly Line[]): void {
  for (const { product, units, price } of lines) {
    known.spent += units * price
    const { department } = getProduct(product), count = known.departments.find((one) => one.department === department)
    if (count) count.units += units
    else known.departments.splice(known.departments.filter((one) => one.department < department).length, 0, { department, units })
  }
  const last: CatalogId[] = lines.map(({ product }) => product).reverse()
  known.recent = [...last, ...known.recent.filter((product) => !last.includes(product))].slice(0, REMEMBERED.products)
}

/** A mezzanotte: delle visite restano i sette giorni finiti prima di oggi, più oggi (CL-132, SO-77). */
export function forgetVisits(state: State): void {
  const { history } = state, from = dayOf(state.now) - VISITS_KEPT
  history.visits = history.visits.filter(({ left }) => dayOf(left) >= from)
}
/** In quali giorni è venuto, fra i 28 che finiscono con quello della sua ultima visita, dal più recente (CL-127). */
export const daysOf = ({ last, days }: GroupState): readonly number[] =>
  Array.from({ length: REMEMBERED.days }, (_, ago) => ago).filter((ago) => (days >> ago) & 1).map((ago) => last - ago)
