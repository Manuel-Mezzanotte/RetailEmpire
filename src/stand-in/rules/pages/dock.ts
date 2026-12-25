// La scheda dello scarico (SC-59).
import { DAY, getProduct, hours } from '../../../catalog'
import type { CatalogId } from '../../../shared/basics'
import type { DockPage, DockSpot } from '../../../shared/pages/dock'
import type { Examples } from './index'

const page = 'dock', at = 2 * DAY + hours(10)
const spotOf = (product: CatalogId, units: number): DockSpot => ({ product, units, holds: getProduct(product).crate })

export const dock: Examples<DockPage> = {
  /** Trenta bottiglie di latte occupano due posti, con 24 e 6 bottiglie (ME-43). */
  full: {
    page, at, says: { code: 'dock.crates', crates: 5 }, coming: true, room: { free: 5_000, space: 20_000 }, can: { store: null },
    crates: [spotOf('fresh-milk', 24), spotOf('fresh-milk', 6), spotOf('rice', 10), spotOf('penne', 24), spotOf('flour', 7), null],
  },
  /** Prima di ogni consegna, e senza uno scaffale nel retro. */
  empty: {
    page, at, says: { code: 'dock.empty' }, coming: false, room: { free: 0, space: 0 }, can: { store: { code: 'store.nothing' } },
    crates: [null, null, null, null, null, null],
  },
}
