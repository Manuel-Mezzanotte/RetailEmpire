// «Terreni» (SC-47, CO-16): quelli che non sono ancora suoi, con quanto costano e perché non si possono ancora comprare.
import type { LotItem, LotsPage } from '../../shared/pages/lots'
import { canBuy } from '../growth/open'
import { checkLot, lotOpen, lotPrice, lotsLeft } from '../placement'
import { planOf } from '../plan/plan'
import type { State } from '../state'

export function lots(state: State): LotsPage {
  return { page: 'lots', at: state.now, lots: lotsFor(state) }
}
/** Quelli che si possono comprare dalla fase in cui siamo, nell'ordine dei loro numeri. */
export function lotsFor(state: State): readonly LotItem[] {
  const { structure } = planOf(state), { balance } = state.money
  return lotsLeft(structure).flatMap((lot): LotItem[] => {
    const { number, model, width, depth } = lot, price = lotPrice(lot)
    if (model === null || !canBuy(state, model)) return []
    const after = balance < price ? null : balance - price
    return [{ lot: number, model, width, depth, cells: width * depth, price, after, open: lotOpen(structure, lot), can: { buy: checkLot(structure, number, balance) } }]
  })
}
