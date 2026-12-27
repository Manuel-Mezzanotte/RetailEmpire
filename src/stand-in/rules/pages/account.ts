// «Conto» (SC-86).
import { DAY, hours, minutes } from '../../../catalog'
import type { AccountPage } from '../../../shared/pages/account'
import type { Examples } from './index'

const page = 'account', FRIDAY = 32 * DAY

export const account: Examples<AccountPage> = {
  /** Il venerdì di cui parla l'avviso di `notices`: 43,20 € di utile. I movimenti di quel giorno sono in `ledger`. */
  full: {
    page, at: 33 * DAY + hours(11) + minutes(24), day: 33, today: false, previous: 32, next: 34,
    rows: [
      { row: 'income', amount: 9_880 }, { row: 'goods', amount: -5_060 }, { row: 'margin', amount: 4_820 },
      { row: 'bags', amount: -200 }, { row: 'transport', amount: -300 }, { row: 'profit', amount: 4_320 },
    ],
    receipts: 40, without: 11, closing: 1,
    causes: [
      {
        cause: 'missing', product: 'fresh-milk', customers: 5, lost: 1_420, goTo: { furniture: 1_042 },
        moment: {
          at: FRIDAY + hours(18) + minutes(12), shelf: { furniture: { id: 1_042, model: 'fridge-double-door', number: 1 }, shelf: 3 }, inStockroom: 24, atDock: 0,
          owner: { code: 'owner.serve', furniture: { id: 1_007, model: 'checkout-compact', number: 1 } },
        },
      },
      { cause: 'price', product: 'rice', customers: 3, lost: 900, moment: { at: FRIDAY + hours(11) + minutes(5), price: 300, most: 280 }, goTo: { page: { page: 'product', of: 'rice' } } },
      // non ha un ripiano in sala: si apre la sua scheda (CL-98)
      {
        cause: 'missing', product: 'fresh-pasta', customers: 2, lost: 780, goTo: { page: { page: 'product', of: 'fresh-pasta' } },
        moment: { at: FRIDAY + hours(16) + minutes(40), shelf: null, inStockroom: 0, atDock: 0, owner: { code: 'owner.idle' } },
      },
    ],
  },
  /** Il primo minuto di una partita. */
  empty: {
    page, at: hours(7), day: 1, today: true, previous: null, next: null,
    rows: (['income', 'goods', 'margin', 'bags', 'transport', 'profit'] as const).map((row) => ({ row, amount: 0 })),
    receipts: 0, without: 0, causes: [], closing: 0,
  },
}
