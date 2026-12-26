// «Ordini inviati» (SC-79).
import { hours, minutes } from '../../../catalog'
import type { OrdersPage } from '../../../shared/pages/orders'
import { cratesOf } from '../shop'
import type { FakePage } from './index'
import { wholeMinutes } from './parcel'

const page = 'orders', at = hours(8) + minutes(40)

export const orders: FakePage<OrdersPage> = {
  /** Il collo di riso di SC-77, e subito dopo il carrello appena pagato. */
  full: {
    page, at, deliveries: [
      { order: 31, arrives: hours(9) + minutes(50), left: minutes(70), goods: [{ product: 'rice', units: 10, crates: 1 }] },
      { order: 34, arrives: hours(10) + minutes(40), left: hours(2), goods: [{ product: 'spaghetti', units: 20, crates: 1 }, { product: 'penne', units: 24, crates: 1 }] },
    ],
  },
  empty: { page, at, deliveries: [] },
  read: ({ now, deliveries }) => ({
    page, at: now, deliveries: deliveries.map(({ order, arrives, goods }) =>
      ({ order, arrives, left: wholeMinutes(Math.max(0, arrives - now)), goods: goods.map(({ product, units }) => ({ product, units, crates: cratesOf(product, units) })) })),
  }),
}
