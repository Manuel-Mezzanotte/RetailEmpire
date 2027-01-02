// La scheda dello scarico (SC-59).
import { DAY, getGoods, hours } from '../../../catalog'
import type { CatalogId } from '../../../shared/basics'
import type { DockPage, DockSpot } from '../../../shared/pages/dock'
import type { Saying } from '../../../shared/pages/saying'
import { cratesOf, type FakeShop } from '../shop'
import { spaceLeft } from '../stores'
import { whyNotListed } from '../task-list'
import { whyNotStore } from '../work'
import type { FakePage } from './index'

const page = 'dock', at = 2 * DAY + hours(10)
const spotOf = (product: CatalogId, units: number): DockSpot => ({ product, units, holds: getGoods(product).crate })

/** I colli rimasti sul camion: sono arrivati, ma non c'è posto (ME-35). */
export const heldOnTruck = ({ deliveries }: FakeShop): number =>
  deliveries.filter(({ waits }) => waits).flatMap(({ goods }) => goods).reduce((sum, { product, units }) => sum + cratesOf(product, units), 0)
function sayingOf(shop: FakeShop): Saying {
  const held = heldOnTruck(shop), crates = shop.dock.filter((crate) => crate !== null).length
  if (held) return { code: 'dock.holding', crates: held }
  return crates === shop.dock.length ? { code: 'dock.full' } : crates ? { code: 'dock.crates', crates } : { code: 'dock.empty' }
}

export const dock: FakePage<DockPage> = {
  /** Trenta bottiglie di latte occupano due posti, con 24 e 6 bottiglie (ME-43). */
  full: {
    page, at, says: { code: 'dock.crates', crates: 5 }, coming: false, room: { free: 5_000, space: 20_000 }, can: { store: null, move: null },
    crates: [spotOf('fresh-milk', 24), spotOf('fresh-milk', 6), spotOf('rice', 10), spotOf('penne', 24), spotOf('flour', 7), null],
  },
  /** Prima di ogni consegna, e senza uno scaffale nel retro. Ma il camion è lì: finché non se ne va lo scarico non si sposta (CO-68). */
  empty: {
    page, at, says: { code: 'dock.empty' }, coming: false, room: { free: 0, space: 0 }, can: { store: { code: 'store.nothing' }, move: null },
    crates: [null, null, null, null, null, null],
  },
  read(shop) {
    // chi lo sta già facendo non ha un pulsante per farlo (SC-57)
    const coming = shop.work?.kind === 'store'
    return {
      page, at: shop.now, says: sayingOf(shop), coming, crates: shop.dock.map((crate) => crate && spotOf(crate.product, crate.units)), room: spaceLeft(shop),
      can: { store: coming ? { code: 'impossible' } : whyNotListed(shop, { kind: 'store' }) ?? whyNotStore(shop), move: shop.cargo ? { code: 'use.busy' } : null },
    }
  },
}
