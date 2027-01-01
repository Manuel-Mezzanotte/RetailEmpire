// La scheda del proprietario (SC-59).
import { DAY, hours } from '../../../catalog'
import type { OwnerPage } from '../../../shared/pages/owner'
import type { Saying } from '../../../shared/pages/saying'
import { OWNER, named, type FakeShop } from '../shop'
import { whyNot } from '../work'
import type { FakePage } from './index'

const page = 'owner', at = 2 * DAY + hours(10)

/** Che cosa fa: ciò che gli hanno chiesto, anche se in pausa non ha ancora cominciato. */
function sayingOf(shop: FakeShop): Saying {
  const { work, trip } = shop
  switch (work?.kind) {
    case 'go': return { code: 'owner.going' }
    case 'build': { const piece = shop.byId(work.furniture); return piece ? { code: 'owner.build', furniture: named(piece) } : { code: 'owner.idle' } }
    case 'restock': case 'restockProduct': return trip ? { code: 'owner.restock', product: trip } : { code: 'owner.idle' }
    case 'takeBack': case 'putBack': case 'store': return trip ? { code: `owner.${work.kind}`, product: trip } : { code: 'owner.idle' }
    default: return { code: 'owner.idle' }
  }
}

export const owner: FakePage<OwnerPage> = {
  /** Porta in sala un collo di spaghetti, e nello stesso viaggio uno di latte per il lavoro dopo (ME-58). */
  full: { page, at, says: { code: 'owner.restock', product: 'spaghetti' }, holds: [{ product: 'spaghetti', units: 20 }, { product: 'fresh-milk', units: 24 }], can: { stop: null, putBack: null } },
  /** Fermo, con le mani vuote: non c'è nemmeno un pulsante. */
  empty: { page, at, says: { code: 'owner.idle' }, holds: [], can: { stop: { code: 'impossible' }, putBack: { code: 'impossible' } } },
  read(shop) {
    const { goods } = shop.person(OWNER), { work } = shop
    return {
      page, at: shop.now, says: sayingOf(shop), holds: goods.length ? [{ product: goods[0], units: goods.length }] : [],
      can: { stop: work ? null : { code: 'impossible' }, putBack: !goods.length || work?.kind === 'putBack' ? { code: 'impossible' } : whyNot(shop, { kind: 'putBack' }) },
    }
  },
}
