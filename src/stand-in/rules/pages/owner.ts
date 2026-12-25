// La scheda del proprietario (SC-59).
import { DAY, hours } from '../../../catalog'
import type { OwnerPage } from '../../../shared/pages/owner'
import type { Examples } from './index'

const page = 'owner', at = 2 * DAY + hours(10)

export const owner: Examples<OwnerPage> = {
  /** Porta un collo di spaghetti in sala. */
  full: { page, at, says: { code: 'owner.restock', product: 'spaghetti' }, holds: [{ product: 'spaghetti', units: 20 }], can: { stop: null, putBack: null } },
  /** Fermo, con le mani vuote: non c'è nemmeno un pulsante. */
  empty: { page, at, says: { code: 'owner.idle' }, holds: [], can: { stop: { code: 'impossible' }, putBack: { code: 'impossible' } } },
}
