// «Ordina» (SC-77): ciò che si può ordinare, e quanto ce n'è già.
import { PRODUCTS, SUPPLIES, asWritten } from '../../catalog'
import type { GoodsModel } from '../../shared/catalog'
import type { OrderPage } from '../../shared/pages/order'
import { whereIs } from '../goods/count'
import { canBuy } from '../growth/open'
import type { State } from '../state'

/** Tutta la merce com'è scritta nel catalogo, reparto dopo reparto; i materiali in fondo. */
export const ALL_GOODS: readonly GoodsModel[] = [...asWritten(PRODUCTS), ...asWritten(SUPPLIES)]

export function order(state: State): OrderPage {
  const where = whereIs(state)
  return {
    page: 'order', at: state.now, sent: state.deliveries.length,
    items: ALL_GOODS.filter(({ id }) => canBuy(state, id)).map(({ id, department, crate, cost }) => {
      const { inTransit: coming, ...here } = where(id)
      return { product: id, group: department ?? 'supplies', crate, cost: crate * cost, have: Object.values(here).reduce((sum, units) => sum + units, 0), coming }
    }),
  }
}
