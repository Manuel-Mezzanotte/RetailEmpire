// Quanti pezzi ci sono di un prodotto, e dove (ME-01, ME-09). Si conta ogni volta: non si salva da nessuna parte.
import { getFurniture, getGoods } from '../../catalog'
import type { CatalogId } from '../../shared/basics'
import type { Stack, State } from '../state'
import { isStorage } from './storage'
import type { PlaceKind } from './passages'

/** I posti in cui un pezzo può stare: tutti, meno i due capi. */
export type Held = Exclude<PlaceKind, 'supplier' | 'sold'>

/** Ogni mucchio di pezzi che c'è nel negozio, con il posto in cui sta. */
export function* everyStack(state: State): Generator<{ readonly at: Held; readonly product: CatalogId; readonly units: number }> {
  const all = function* (at: Held, goods: Iterable<Stack | null>) { for (const stack of goods) if (stack) yield { at, product: stack.product, units: stack.units } }
  for (const { goods } of state.deliveries) yield* all('inTransit', goods)
  yield* all('atDock', state.dock)
  for (const { model, shelves } of state.furniture) {
    const at = isStorage(getFurniture(model)) ? 'inStockroom' : 'onShelf'
    for (const { product, units } of shelves) if (product !== null) yield { at, product, units }
  }
  for (const person of state.people) yield* all(person.kind === 'customer' ? 'withCustomer' : 'carried', person.goods)
}

/** I prodotti che hanno almeno un pezzo su un ripiano in sala. */
export function onDisplay(state: State): ReadonlySet<CatalogId> {
  const products = new Set<CatalogId>()
  for (const { at, product } of everyStack(state)) if (at === 'onShelf') products.add(product)
  return products
}

/** In quanti colli stanno tanti pezzi: uno cominciato conta intero (ME-59). */
export const cratesFor = (product: CatalogId, units: number): number => Math.ceil(units / getGoods(product).crate)

/** Quanti pezzi ci sono in tutto, di ogni prodotto. */
export function countUnits(state: State): number {
  let units = 0
  for (const stack of everyStack(state)) units += stack.units
  return units
}
