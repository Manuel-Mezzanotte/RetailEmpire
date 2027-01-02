// «Terreni» (SC-47): quelli intorno, con quanto costano e perché non si possono ancora comprare.
import { DAY, hours } from '../../../catalog'
import { checkLot, lotOpen, lotPrice, lotsLeft } from '../../../rules/placement'
import type { Cents } from '../../../shared/basics'
import type { LotItem, LotsPage } from '../../../shared/pages/lots'
import type { FakePage } from './index'

const page = 'lots', at = 2 * DAY + hours(10)
function lotsOf(lots: readonly number[], balance: Cents): readonly LotItem[] {
  return lotsLeft({ lots }).map((lot): LotItem => {
    const { number, model, width, depth } = lot, price = lotPrice(lot)
    return { lot: number, model: model ?? '', width, depth, cells: width * depth, price, after: balance < price ? null : balance - price, open: lotOpen({ lots }, lot), can: { buy: checkLot({ lots }, number, balance) } }
  })
}

export const lots: FakePage<LotsPage> = {
  /** Il disegno di SC-47: con 12.400 €, dopo un terreno medio ne restano 2.400. I grandi e l'extra grande hanno il lucchetto (CO-E11). */
  full: { page, at, lots: lotsOf([0], 1_240_000) },
  /** Tutti comprati. */
  empty: { page, at, lots: [] },
  read: ({ now, balance, structure }) => ({ page, at: now, lots: lotsOf(structure.lots, balance) }),
}
