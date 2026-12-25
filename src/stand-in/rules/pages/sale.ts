// «Vendi» (SC-62).
import { DAY, hours } from '../../../catalog'
import type { SalePage } from '../../../shared/pages/sale'
import type { Examples } from './index'

const page = 'sale', at = 2 * DAY + hours(10)

export const sale: Examples<SalePage> = {
  /** Il frigo di SC-60, l'unico arredo che espone: una parte entra nella scaffalatura refrigerata, il resto occupa tre posti dello scarico. */
  full: {
    page, at, id: 9, model: 'fridge-double-door', number: 1, value: 37_500, percent: 30,
    goods: [
      { product: 'fresh-milk', stockroom: 27, dock: 0 }, { product: 'yogurt', stockroom: 34, dock: 0 },
      { product: 'mozzarella', stockroom: 0, dock: 6 }, { product: 'cream', stockroom: 0, dock: 20 },
    ],
    withoutShelf: ['fresh-milk', 'yogurt', 'butter', 'mozzarella', 'cream'], last: 'shelf', can: { sell: null },
  },
  /** «Il 30%: 45 €»: uno scaffale vuoto, e in sala ce ne sono altri. */
  empty: { page, at, id: 71, model: 'wall-shelf-small', number: 2, value: 4_500, percent: 30, goods: [], withoutShelf: [], last: null, can: { sell: null } },
}
