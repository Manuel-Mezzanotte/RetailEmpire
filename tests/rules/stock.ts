// Merce nelle prove, senza ordini né consegne: nasce dal fornitore, passa dallo scarico e arriva dove serve (ME-03).
import { getFurniture, getGoods } from '../../src/catalog'
import type { State } from '../../src/rules'
import { addDelivery } from '../../src/rules/goods/deliveries'
import { countOf, moveUnits, type Where } from '../../src/rules/goods/move'
import { isStorage } from '../../src/rules/goods/storage'
import { awaitNext } from '../../src/rules/goods/truck'
import { ownerOf } from '../../src/rules/people/owner'
import { getById, newId, type DeliveryState } from '../../src/rules/state'
import { setWake } from '../../src/rules/time/wakes'
import type { CatalogId, Id } from '../../src/shared/basics'

/** Dei pezzi allo scarico, nel posto dato (da 0). */
export function toDock(state: State, crate: number, product: CatalogId, units: number): void { arrive(state, product, units, { at: 'atDock', crate }) }
/** Dei pezzi su un ripiano, o in un modulo (da 1). In sala il cartellino diventa il suo; a un modulo non se ne assegna nessuno. */
export function toShelf(state: State, furniture: Id, shelf: number, product: CatalogId, units: number): void {
  const piece = getById(state.furniture, furniture, 'l’arredo')
  if (isStorage(getFurniture(piece.model))) return arrive(state, product, units, { at: 'inStockroom', furniture, shelf })
  // in sala i pezzi ce li porta qualcuno: un collo alla volta, da un posto libero dello scarico
  const owner = { at: 'carried', person: ownerOf(state).id } as const, crate = state.dock.indexOf(null), most = getGoods(product).crate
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
  const { id } = addDelivery(state, state.nextId)
  moveUnits(state, { product, units, from: { at: 'supplier' }, to: { at: 'inTransit', delivery: id } })
  moveUnits(state, { product, units, from: { at: 'inTransit', delivery: id }, to })
  state.deliveries.pop()
}
/** Una consegna in viaggio, che arriva fra tanti minuti: nel gioco sarebbero almeno due ore. Se la sua merce ci starà nessuno lo ha guardato. */
export function onTheWay(state: State, minutes: number, goods: readonly (readonly [product: CatalogId, units: number])[]): DeliveryState {
  const delivery = addDelivery(state, newId(state), (Math.floor(state.now / 1_000) + minutes) * 1_000)
  setWake(state, 'delivery', delivery, delivery.arrives)
  for (const [product, units] of goods) moveUnits(state, { product, units, from: { at: 'supplier' }, to: { at: 'inTransit', delivery: delivery.id } })
  awaitNext(state)
  return delivery
}
/** Di questi prodotti se n'è già venduto uno, prima della prova: da adesso senza un pezzo in sala sono «finiti» (SC-131). */
export function soldBefore(state: State, ...products: readonly CatalogId[]): void {
  for (const product of products) for (const what of ['bought', 'sold', 'billed'] as const) countOf(state, product)[what]++
}
/** Il primo «Apri ora» c'è già stato. Senza un orario, così il negozio non apre da solo. */
export function openedBefore(state: State): void {
  state.shop.started = true
  state.shop.week = state.shop.week.map(() => [])
}
/** Che cosa c'è su ogni ripiano: prodotto e pezzi, o `null`. */
export const onShelves = (state: State, furniture: Id): readonly (readonly [CatalogId, number] | null)[] =>
  getById(state.furniture, furniture, 'l’arredo').shelves.map(({ product, units }) => (product === null ? null : [product, units]))
export const atDock = (state: State): readonly (readonly [CatalogId, number] | null)[] => state.dock.map((spot) => spot && [spot.product, spot.units])
