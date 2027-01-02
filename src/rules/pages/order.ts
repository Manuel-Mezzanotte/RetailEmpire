// «Ordina» (SC-77): ciò che si può ordinare, e quanto ce n'è già.
import { PRODUCTS, SUPPLIES, asWritten } from '../../catalog'
import type { GoodsModel } from '../../shared/catalog'
import type { OrderPage } from '../../shared/pages/order'
import { whereIs } from '../goods/count'
import { stockIn } from '../goods/reorder'
import { canBuy } from '../growth/open'
import type { State } from '../state'

/** Tutta la merce com'è scritta nel catalogo, reparto dopo reparto; i materiali in fondo. */
export const ALL_GOODS: readonly GoodsModel[] = [...asWritten(PRODUCTS), ...asWritten(SUPPLIES)]

export function order(state: State): OrderPage {
  const where = whereIs(state), stockOf = stockIn(state)
  return {
    page: 'order', at: state.now, sent: state.deliveries.length,
    items: ALL_GOODS.filter(({ id }) => canBuy(state, id)).map(({ id, department, crate, cost }) => {
      const { inTransit, atDock, inStockroom, onShelf, carried, withCustomer } = where(id), stock = stockOf(id)
      return { product: id, group: department ?? 'supplies', crate, cost: crate * cost, have: atDock + inStockroom + onShelf + carried + withCustomer, coming: inTransit, ...(stock && { stock }) }
    }),
  }
}
