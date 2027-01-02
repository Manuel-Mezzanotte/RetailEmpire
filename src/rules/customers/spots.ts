// I ripiani in sala visti da un cliente: quali hanno ciò che cerca, quanti pezzi può ancora prendere, e da dove (CL-59, CL-60, CL-139).
import { getFurniture } from '../../catalog'
import type { CatalogId } from '../../shared/basics'
import { pickedFrom } from '../goods/reserved'
import { closest, type Spot } from '../goods/shelves'
import { isStorage } from '../goods/storage'
import { cellsForShelf } from '../plan/access'
import { planOf, roomUse, type Plan } from '../plan/plan'
import { findById, type AimState, type PersonState, type State } from '../state'

/** Un ripiano, e che cosa ci va a prendere. */
export type Offer = Spot & { readonly product: CatalogId }
export const aimAt = ({ furniture, shelf, product }: Offer): AimState => ({ furniture: furniture.id, shelf, product })

/** I ripiani in sala di un prodotto: quelli con il suo cartellino, e quelli che ne hanno ancora dei pezzi anche se ormai sono di un altro (CL-139). */
export const shelvesFor = (state: State, product: CatalogId): readonly Offer[] => state.furniture.flatMap((furniture) =>
  (furniture.state !== 'ready' || isStorage(getFurniture(furniture.model)) ? [] : furniture.shelves
    .flatMap((spot, index) => (spot.label === product || spot.product === product ? [{ furniture, shelf: index + 1, product }] : []))))
/** Quelli che hanno almeno un pezzo per lui. */
export const stockedWith = (state: State, product: CatalogId): readonly Offer[] => shelvesFor(state, product).filter((spot) => leftFor(state, spot, product) > 0)
/** Quanti pezzi può ancora prendere lui: quelli che un altro cliente sta già prendendo sono dell'altro (ME-05). */
export function leftFor(state: State, { furniture, shelf }: Spot, product: CatalogId): number {
  const spot = furniture.shelves[shelf - 1]
  return spot.product === product ? spot.units - pickedFrom(state, { at: 'onShelf', furniture: furniture.id, shelf }) : 0
}
/** Il più vicino per chi sta lì. */
export const nearestTo = ({ cell }: PersonState, state: State, offers: readonly Offer[]): Offer | null => closest(state, offers, { cell, walkers: 'customers' })
type At = Pick<AimState, 'furniture' | 'shelf'>
/** Le caselle da cui si arriva a quel ripiano (PA-124). */
export function placesFor(state: State, aim: At): readonly number[] {
  const spot = spotOf(state, aim)
  return spot ? cellsForShelf(planOf(state), spot.furniture, spot.shelf, 'customers') : []
}
/** `null` se l'arredo non c'è più. */
export function spotOf(state: State, { furniture: id, shelf }: At): Spot | null {
  const furniture = findById(state.furniture, id)
  return furniture?.state === 'ready' ? { furniture, shelf } : null
}
/** Le caselle appena dentro gli ingressi. */
export const insideDoors = (plan: Plan): readonly number[] => plan.doors.flatMap(({ entrance, cells }) => (entrance ? cells.filter((cell) => roomUse(plan, cell) !== 'outside') : []))
