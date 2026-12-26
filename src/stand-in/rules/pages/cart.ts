// Il carrello, prima di pagare (SC-78).
import { getGoods, hours, minutes } from '../../../catalog'
import type { CatalogId } from '../../../shared/basics'
import type { CartLine, CartPage } from '../../../shared/pages/cart'
import type { Examples } from './index'

const NOW = { page: 'cart', at: hours(8) + minutes(40), smaller: null, lacking: [], withoutBags: false, short: null } as const

function lineOf(product: CatalogId, crates: number): CartLine {
  const { crate, cost } = getGoods(product), units = crates * crate
  return { product, crates, units, cost: units * cost }
}

export const cart: Examples<CartPage> = {
  /** «Carrello: 2 colli · 32,00 €» in SC-77 e «Paga 34,50 €» in SC-78. Senza un magazzino restano tutti e due allo scarico; di buste non ce n'è (SC-201). */
  full: {
    ...NOW, withoutBags: true, lines: [lineOf('spaghetti', 1), lineOf('penne', 1)], crates: 2, units: 44, goods: 3_200, transport: 250, total: 3_450, after: 57_790,
    arrivals: [{ at: hours(10) + minutes(40), crates: 2 }], stockroom: 0, dock: 2, can: { pay: null },
  },
  /** Tolto l'ultimo collo: non c'è niente da pagare. */
  empty: {
    ...NOW, lines: [], crates: 0, units: 0, goods: 0, transport: 0, total: 0, after: 61_240,
    arrivals: [], stockroom: 0, dock: 0, can: { pay: { code: 'impossible' } },
  },
}
