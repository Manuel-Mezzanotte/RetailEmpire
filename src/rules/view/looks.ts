// Persone, merce e arredi come li vede la vista (docs/tecnica/formati.md, 4).
import type { CatalogId } from '../../shared/basics'
import type { FurnitureLook, Holding, PersonLook } from '../../shared/frame'
import type { FurnitureState, PersonState, ShelfState } from '../state'

export const personLook = ({ id, kind, look, wardrobe }: PersonState): PersonLook => ({ id, kind, look, wardrobe, companions: 0 })

/**
 * Che cosa ha in mano. Chi lavora porta un collo; un cliente i suoi pezzi uno per uno, perché nella fase 1 cestini e carrelli non ci
 * sono (CL-61). `fill` è l'altezza del mucchio in un cestino: qui non serve.
 */
export function holdingOf({ kind, goods }: PersonState): Holding | null {
  if (goods.length === 0) return null
  if (kind !== 'customer') return { what: 'crate', products: goods.map(({ product }) => product), fill: 0 }
  return { what: 'units', products: goods.flatMap(({ product, units }) => Array.from({ length: units }, () => product)), fill: 0 }
}

/** Un ripiano. Vuoto, si vede il prodotto del cartellino; con dei pezzi, il loro, e il cartellino solo se è già di un altro (ME-50) o se è stato tolto (ME-49). */
export function shelfLook({ label, product, units }: ShelfState): { product: CatalogId | null; units: number; label?: CatalogId | null } {
  if (units === 0) return { product: label, units }
  return label === product ? { product, units } : { product, units, label }
}

/** Una sagoma dice anche quando arriva: il conto alla rovescia lo fa la vista (CO-57). */
export const furnitureLook = ({ id, model, number, place, state, shelves, wake }: FurnitureState): FurnitureLook =>
  ({ id, model, number, place, state, ...(state === 'ghost' && wake !== null ? { arrives: wake } : {}), shelves: shelves.map(shelfLook) })
