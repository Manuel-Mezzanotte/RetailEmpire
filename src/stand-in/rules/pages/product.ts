// La scheda di un prodotto (SC-84).
import { DAY, hours, minutes } from '../../../catalog'
import type { ProductPage } from '../../../shared/pages/product'
import type { Examples } from './index'

const page = 'product', at = 2 * DAY + hours(10)
const NOTHING = { dock: 0, stockroom: 0, displayed: 0, soldToday: 0, carried: 0, withCustomers: 0 } as const
const FRIDGE = { id: 9, model: 'fridge-double-door', number: 1 } as const

export const product: Examples<ProductPage> = {
  /** Le 48 bottiglie di ME-E4: 24 in viaggio, 8 in magazzino, 10 nel frigo, 6 vendute. */
  full: {
    page, at, product: 'fresh-milk', ...NOTHING, coming: [{ units: 24, arrives: 2 * DAY + hours(10) + minutes(40) }], stockroom: 8, displayed: 10, soldToday: 6,
    shelves: [
      { furniture: FRIDGE, shelf: 1, units: 8, holds: 8, assigned: true }, { furniture: FRIDGE, shelf: 2, units: 2, holds: 8, assigned: true },
      { furniture: FRIDGE, shelf: 3, units: 0, holds: 8, assigned: true },
    ],
    can: { restock: null },
  },
  /** Un prodotto che il negozio non ha mai comprato. */
  empty: { page, at, product: 'polenta', ...NOTHING, coming: [], shelves: [], can: { restock: { code: 'impossible' } } },
}
