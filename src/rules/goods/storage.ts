// Dove sta la merce di un arredo, in magazzino o esposta, e in che ordine si riempiono i suoi moduli.
import { getFurniture } from '../../catalog'
import type { CatalogId } from '../../shared/basics'
import type { FurnitureModel } from '../../shared/catalog'
import type { FurnitureState, State } from '../state'

/** Un arredo da deposito: i clienti non lo usano mai. La sua merce è in magazzino, quella degli altri è esposta. */
export const isStorage = (model: FurnitureModel): boolean => model.keeps !== null && model.customers === 'none'

/** Gli arredi da deposito pronti, dal primo comprato: sono un magazzino solo (ME-37). */
export const racksOf = ({ furniture }: State): readonly FurnitureState[] => furniture.filter(({ model, state }) => state === 'ready' && isStorage(getFurniture(model)))

/**
 * A che altezza sta un ripiano, contando dall'alto, da 0. Dopo il più basso di una colonna comincia la colonna accanto, e un arredo a due
 * lati ha metà dei ripiani per lato (docs/tecnica/modelli.md, 3.2).
 */
export function rowOf({ shelves, width, staff }: FurnitureModel, shelf: number): number {
  const side = staff === 'both' ? shelves / 2 : shelves, high = side % width === 0 ? side / width : side
  return (shelf - 1) % high
}

/**
 * I numeri dei moduli, da quello che si riempie per primo: il più in basso e, alla stessa altezza, il più a sinistra (ME-40). I numeri vanno
 * dall'alto in basso, poi la colonna accanto (CA-11). C'è una colonna per casella se i moduli si dividono in parti uguali, altrimenti
 * stanno tutti uno sopra l'altro (docs/tecnica/modelli.md, 3.2).
 */
export function fillOrder({ shelves, width }: FurnitureModel): readonly number[] {
  const columns = shelves % width === 0 ? width : 1, high = shelves / columns
  return Array.from({ length: shelves }, (_, turn) => (turn % columns) * high + high - Math.floor(turn / columns))
}
/** Se quel ripiano è dietro un'anta a battente, che va aperta e richiusa ogni volta (CL-61, ME-63). */
export const isBehindDoor = (model: CatalogId, shelf: number): boolean => getFurniture(model).data.swingDoors?.includes(shelf) ?? false
