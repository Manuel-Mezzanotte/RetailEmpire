// La scheda del camion (SC-59).
import { DAY, hours } from '../../../catalog'
import type { TruckGoods, TruckPage } from '../../../shared/pages/truck'
import { cratesOf } from '../shop'
import { heldOnTruck } from './dock'
import type { FakePage } from './index'

const page = 'truck', at = 2 * DAY + hours(10)

export const truck: FakePage<TruckPage> = {
  /** Lo scarico non bastava: due colli di farina sono ancora a bordo (ME-35). */
  full: {
    page, at, says: { code: 'truck.holding', crates: 2 },
    goods: [{ product: 'spaghetti', units: 40, crates: 2, aboard: 0 }, { product: 'flour', units: 36, crates: 3, aboard: 24 }],
  },
  /** Un camion non viene mai vuoto: qui porta un collo solo. */
  empty: { page, at, says: { code: 'truck.brings', crates: 1 }, goods: [{ product: 'penne', units: 24, crates: 1, aboard: 0 }] },
  read(shop) {
    if (!shop.cargo) return null
    const brought = shop.cargo.flatMap(({ goods }) => goods), aboard = shop.deliveries.filter(({ waits }) => waits).flatMap(({ goods }) => goods), held = heldOnTruck(shop)
    const goods = [...new Set(brought.map(({ product }) => product))].map((product): TruckGoods => {
      const count = (all: typeof brought): number => all.filter((one) => one.product === product).reduce((sum, { units }) => sum + units, 0), units = count(brought)
      return { product, units, crates: cratesOf(product, units), aboard: count(aboard) }
    })
    return { page, at: shop.now, goods, says: held ? { code: 'truck.holding', crates: held } : { code: 'truck.brings', crates: goods.reduce((sum, { crates }) => sum + crates, 0) } }
  },
}
