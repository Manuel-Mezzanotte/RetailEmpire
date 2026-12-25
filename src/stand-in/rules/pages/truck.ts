// La scheda del camion (SC-59).
import { DAY, hours } from '../../../catalog'
import type { TruckPage } from '../../../shared/pages/truck'
import type { Examples } from './index'

const page = 'truck', at = 2 * DAY + hours(10)

export const truck: Examples<TruckPage> = {
  /** Lo scarico non bastava: due colli di farina sono ancora a bordo (ME-35). */
  full: {
    page, at, says: { code: 'truck.holding', crates: 2 },
    goods: [{ product: 'spaghetti', units: 40, crates: 2, aboard: 0 }, { product: 'flour', units: 36, crates: 3, aboard: 24 }],
  },
  /** Un camion non viene mai vuoto: qui porta un collo solo. */
  empty: { page, at, says: { code: 'truck.brings', crates: 1 }, goods: [{ product: 'penne', units: 24, crates: 1, aboard: 0 }] },
}
