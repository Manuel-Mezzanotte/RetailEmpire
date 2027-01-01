// «Ordini inviati» (SC-79).
import { hours, minutes } from '../../../catalog'
import type { OrdersPage } from '../../../shared/pages/orders'
import { SHOP_START, cratesOf } from '../shop'
import type { FakePage } from './index'
import { wholeMinutes } from './parcel'

/** L'ora a cui si apre il negozio finto: i camion si spostano con il suo orologio, e a un'altra ora si vedrebbero già arrivati (SC-79). */
const page = 'orders', at = SHOP_START

export const orders: FakePage<OrdersPage> = {
  /** Il collo di riso di SC-77, e subito dopo il carrello appena pagato. */
  full: {
    page, at, deliveries: [
      { order: 31, arrives: at + minutes(70), left: minutes(70), goods: [{ product: 'rice', units: 10, crates: 1 }] },
      { order: 34, arrives: at + hours(2), left: hours(2), goods: [{ product: 'spaghetti', units: 20, crates: 1 }, { product: 'penne', units: 24, crates: 1 }] },
    ],
  },
  empty: { page, at, deliveries: [] },
  read: ({ now, deliveries }) => ({
    page, at: now, deliveries: deliveries.map(({ order, arrives, goods }) =>
      ({ order, arrives, left: wholeMinutes(Math.max(0, arrives - now)), goods: goods.map(({ product, units }) => ({ product, units, crates: cratesOf(product, units) })) })),
  }),
}
