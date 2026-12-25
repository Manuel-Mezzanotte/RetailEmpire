// Gli arredi nella pianta: come nascono (docs/tecnica/regole.md, 7).
import { getFurniture } from '../../catalog'
import type { CatalogId, Cents, Place } from '../../shared/basics'
import { beside } from '../beside'
import { newId, type FurnitureState, type State } from '../state'
import { furnitureLook } from '../view/looks'
import { tell } from '../view/news'
import { planChanged } from '../walk/walk'

/** Il numero più piccolo libero fra gli arredi con lo stesso nome (CO-123). */
function nextNumber(state: State, model: CatalogId): number {
  const taken = new Set(state.furniture.filter((other) => other.model === model).map((other) => other.number))
  let number = 1
  while (taken.has(number)) number++
  return number
}

export interface NewFurniture { readonly model: CatalogId; readonly place: Place; readonly paid: Cents; readonly state: FurnitureState['state'] }
/** Un arredo nuovo nella pianta. Se lì ci può stare lo ha già detto chi lo mette. */
export function addFurniture(state: State, { model, place, paid, state: stage }: NewFurniture): FurnitureState {
  const { furniture: slots } = beside(state)      // prima di metterlo in elenco: i posti di chi c'è già si danno in ordine di id
  const { shelves } = getFurniture(model)
  const furniture: FurnitureState = {
    id: newId(state), model, number: nextNumber(state, model), place: { ...place }, paid, state: stage,
    shelves: Array.from({ length: shelves }, () => ({ label: null, product: null, units: 0 })),
  }
  state.furniture.push(furniture)
  planChanged(state)
  tell(state, { is: 'furniture', at: state.now, slot: slots.take(furniture.id), now: furnitureLook(furniture) })
  return furniture
}
