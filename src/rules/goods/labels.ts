// I cartellini: di che prodotto è un ripiano in sala, o un modulo del magazzino.
import { getFurniture, getGoods } from '../../catalog'
import type { CatalogId } from '../../shared/basics'
import { beside } from '../beside'
import { canBuy, openFamily } from '../growth/open'
import type { FurnitureState, State } from '../state'
import { shelfLook } from '../view/looks'
import { tell } from '../view/news'
import { isStorage } from './storage'

/** Cambia subito, e la merce che c'è resta dov'è (ME-42, ME-47, ME-50). Chi porta della merce lo deve poi sapere: `checkTrips`. */
export function setLabel(state: State, furniture: FurnitureState, shelf: number, product: CatalogId | null): void {
  const spot = furniture.shelves[shelf - 1]
  if (spot.label === product) return
  spot.label = product
  tell(state, { is: 'shelf', at: state.now, furniture: beside(state).furniture.of(furniture.id), shelf, ...shelfLook(spot) })
  if (product === null || isStorage(getFurniture(furniture.model))) return
  // i clienti chiedono una famiglia da quando ha avuto un ripiano in sala (CL-38); le buste non ne hanno uno che si possa assegnare (ME-112)
  // la merce rimasta non apre la sua: con lei si chiederebbero anche tutti gli altri prodotti di un nodo che non c'è ancora (decisione 83)
  if (canBuy(state, product)) openFamily(state, getGoods(product).node)
}
