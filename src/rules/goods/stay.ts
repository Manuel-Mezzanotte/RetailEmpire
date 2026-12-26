// I posti in cui la merce sta ferma: riconoscerli, e che cosa c'è dentro.
import { getFurniture, getGoods, holds, misfit } from '../../catalog'
import type { CatalogId, Id } from '../../shared/basics'
import { findById, type ShelfState, type State, type Stay } from '../state'
import type { Where } from './move'
import { isStorage } from './storage'

/** Un nome per ogni posto: due posti uguali hanno lo stesso. */
export const keyOf = (place: Stay): string => (place.at === 'atDock' ? `scarico ${place.crate}` : `${place.furniture} ${place.shelf}`)
export const samePlace = (a: Stay | null, b: Stay | null): boolean => (a === null || b === null ? a === b : keyOf(a) === keyOf(b))
/** `null` se la merce lì non sta ferma: è in viaggio, con qualcuno, o a uno dei due capi. */
export const stayOf = (where: Where): Stay | null => (where.at === 'atDock' || where.at === 'inStockroom' || where.at === 'onShelf' ? where : null)
/** Se è in quell'arredo. */
export const isIn = (place: Stay | null, furniture: Id): boolean => place !== null && place.at !== 'atDock' && place.furniture === furniture

/** Che cosa c'è in un posto; allo scarico non ci sono cartellini. `null` se il posto non c'è, o non c'è più, o se il suo arredo non è pronto. */
export function contentsOf(state: State, place: Stay): Readonly<ShelfState> | null {
  if (place.at === 'atDock') {
    const spot = state.dock[place.crate]
    return spot === undefined ? null : { label: null, product: spot?.product ?? null, units: spot?.units ?? 0 }
  }
  const furniture = findById(state.furniture, place.furniture)
  if (furniture?.state !== 'ready' || isStorage(getFurniture(furniture.model)) !== (place.at === 'inStockroom')) return null
  return furniture.shelves[place.shelf - 1] ?? null
}

/** Quanti pezzi di un prodotto ne terrebbe un posto vuoto: 0 se lì non ci può stare. Il cartellino non conta. */
export function capacityOf(state: State, place: Stay, product: CatalogId): number {
  const goods = getGoods(product)
  if (place.at === 'atDock') return goods.crate
  const furniture = findById(state.furniture, place.furniture), model = furniture && getFurniture(furniture.model)
  return !model || misfit(model, goods) ? 0 : holds(model, goods)
}
/**
 * Se lì può entrare della merce nuova di un prodotto. In sala solo se il cartellino è il suo (ME-49); un modulo senza cartellino, e un posto
 * dello scarico, prendono qualunque cosa (ME-39, ME-43).
 */
export const isMeantFor = (place: Stay, label: CatalogId | null, product: CatalogId): boolean => label === product || (label === null && place.at !== 'onShelf')
