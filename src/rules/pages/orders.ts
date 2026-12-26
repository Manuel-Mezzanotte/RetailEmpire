// «Ordini inviati» (SC-79): una riga per consegna, dalla prima che arriva.
import type { OrdersPage } from '../../shared/pages/orders'
import { inOrder } from '../goods/arrivals'
import { isAboard } from '../goods/truck'
import type { State } from '../state'
import { inCrates, wholeMinutes } from './parts'

export const orders = (state: State): OrdersPage => ({
  page: 'orders', at: state.now,
  deliveries: inOrder(state).map((delivery) => ({
    order: delivery.orderId, arrives: delivery.arrives, left: isAboard(delivery) ? 0 : wholeMinutes(delivery.arrives - state.now), goods: inCrates(delivery.goods),
  })),
})
