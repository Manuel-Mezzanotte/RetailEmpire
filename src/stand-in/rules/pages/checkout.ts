// La scheda di una cassa pronta (SC-59).
import { DAY, PAPER_BAGS, hours, minutes } from '../../../catalog'
import type { CheckoutPage } from '../../../shared/pages/checkout'
import type { ShelfCard } from '../../../shared/pages/furniture'
import type { Examples } from './index'

const TILL = { page: 'checkout', at: 2 * DAY + hours(10), id: 14, model: 'checkout-compact', number: 1, paid: 60_000, resale: 18_000, coming: false, serves: null } as const
const HIDDEN = { code: 'impossible' } as const
/** Il ripiano delle buste: non si assegna, non si libera e non si riporta indietro (formati.md, 6). */
const bags = (units: number): ShelfCard =>
  ({ product: PAPER_BAGS, label: PAPER_BAGS, units, holds: 500, missing: units === 0, can: { restock: null, assign: HIDDEN, free: HIDDEN, takeBack: HIDDEN } })

export const checkout: Examples<CheckoutPage> = {
  /** Tre in fila e nessuno che serve: finché c'è la fila non si sposta e non si vende (CO-68). */
  full: {
    ...TILL, says: { code: 'checkout.unserved', waiting: 3 }, shelves: [bags(340)], waiting: 3, waited: minutes(4), receipts: 38,
    can: { serve: null, move: { code: 'use.queue' }, sell: { code: 'use.queue' } },
  },
  /** Appena montata, senza buste. */
  empty: { ...TILL, says: { code: 'bags.missing' }, shelves: [bags(0)], waiting: 0, waited: null, receipts: 0, can: { serve: null, move: null, sell: null } },
}
