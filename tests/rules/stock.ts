// Merce nelle prove, senza ordini né consegne: nasce dal fornitore, passa dallo scarico e arriva dove serve (ME-03).
import { getFurniture, getProduct } from '../../src/catalog'
import type { State } from '../../src/rules'
import { moveUnits, type Where } from '../../src/rules/goods/move'
import { isStorage } from '../../src/rules/goods/storage'
import { ownerOf } from '../../src/rules/people/owner'
import { getById, newId } from '../../src/rules/state'
import type { CatalogId, Id } from '../../src/shared/basics'

/** Dei pezzi allo scarico, nel posto dato (da 0). */
export function toDock(state: State, crate: number, product: CatalogId, units: number): void { arrive(state, product, units, { at: 'atDock', crate }) }
/** Dei pezzi su un ripiano, o in un modulo (da 1). In sala il cartellino diventa il suo; a un modulo non se ne assegna nessuno. */
export function toShelf(state: State, furniture: Id, shelf: number, product: CatalogId, units: number): void {
  const piece = getById(state.furniture, furniture, 'l’arredo')
  if (isStorage(getFurniture(piece.model))) return arrive(state, product, units, { at: 'inStockroom', furniture, shelf })
  // in sala i pezzi ce li porta qualcuno: un collo alla volta, da un posto libero dello scarico
  const owner = { at: 'carried', person: ownerOf(state).id } as const, crate = state.dock.indexOf(null), most = getProduct(product).crate
  piece.shelves[shelf - 1].label = product
  for (let left = units; left > 0; left -= most) {
    const some = Math.min(left, most)
    arrive(state, product, some, { at: 'atDock', crate })
    moveUnits(state, { product, units: some, from: { at: 'atDock', crate }, to: owner })
    moveUnits(state, { product, units: some, from: owner, to: { at: 'onShelf', furniture, shelf } })
  }
}
/** Dei pezzi in mano al proprietario, da un posto libero dello scarico. */
export function toHand(state: State, product: CatalogId, units: number): void {
  const crate = state.dock.indexOf(null)
  toDock(state, crate, product, units)
  moveUnits(state, { product, units, from: { at: 'atDock', crate }, to: { at: 'carried', person: ownerOf(state).id } })
}
function arrive(state: State, product: CatalogId, units: number, to: Where): void {
  const order = { id: newId(state), goods: [] }
  state.orders.push(order)
  moveUnits(state, { product, units, from: { at: 'supplier' }, to: { at: 'inTransit', order: order.id } })
  moveUnits(state, { product, units, from: { at: 'inTransit', order: order.id }, to })
  state.orders.pop()
}
/** Che cosa c'è su ogni ripiano: prodotto e pezzi, o `null`. */
export const onShelves = (state: State, furniture: Id): readonly (readonly [CatalogId, number] | null)[] =>
  getById(state.furniture, furniture, 'l’arredo').shelves.map(({ product, units }) => (product === null ? null : [product, units]))
export const atDock = (state: State): readonly (readonly [CatalogId, number] | null)[] => state.dock.map((spot) => spot && [spot.product, spot.units])
