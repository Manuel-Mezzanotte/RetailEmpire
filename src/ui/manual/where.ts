// Il manuale e il resto del gioco: quale voce si apre da ogni schermata (SC-157), e dove porta «Portami lì» (SC-158). Senza React.
import { getFurniture } from '@/catalog'
import type { CatalogId, Id } from '@/shared/basics'
import type { PageRequest } from '@/shared/pages'
import type { CheckoutPage } from '@/shared/pages/checkout'
import type { Goal, Open } from '../game/controls'
import type { ProductsPage, Remembered } from '../memory'
import { goalOf } from '../notices/goal'

type Kept = Partial<Remembered['manual']>
const at = (entry: string): Kept => ({ entry, search: '', of: null })

/** La voce di ciò che si ha davanti. Niente, se una sua non c'è: il manuale si riapre dov'era. */
export function entryFor(open: Open, { build, products }: Remembered): Kept {
  switch (open.is) {
    case 'card': return typeof open.of === 'number' ? { search: '', of: open.of } : at(typeof open.of !== 'object' ? OF_ONLY_ONES[open.of] : 'wall' in open.of ? 'windows' : 'customers')
    case 'opening': return at('opening')
    case 'placing': return at('buy')
    case 'moving': return at('move')
    case 'walls': case 'movingWall': return at('windows')
    case 'painting': return at('paint')
    case 'tablet': switch (open.section) {
      case 'build': return at(build.of === null ? OF_CATEGORIES[build.category] ?? 'buy' : 'choose')
      case 'products': return at(typeof products.page === 'object' ? 'shelf' : OF_PRODUCTS[products.page])
      case 'finance': return at('account')
      case 'settings': return at('save')
      case 'manual': return {}
    }
    default: return {}
  }
}
const OF_CATEGORIES: Partial<Record<Remembered['build']['category'], string>> = { stockroom: 'stockroom', structures: 'windows', customerServices: 'baskets' }
const OF_ONLY_ONES = { dock: 'stockroom', truck: 'order', owner: 'tasks', sign: 'paint' } as const satisfies Record<Extract<Extract<Open, { is: 'card' }>['of'], string>, string>
const OF_PRODUCTS = { order: 'order', cart: 'order', sent: 'order', stockroom: 'stockroom', racks: 'stockroom', prices: 'prices' } as const satisfies Record<Extract<ProductsPage, string>, string>

/** La voce di un arredo: `page` dice quale scheda ha. */
export function entryOfFurniture({ page, model }: { readonly page: 'furniture' | 'checkout' | 'parcel'; readonly model: CatalogId }): Kept {
  if (page === 'parcel') return at('buy')
  if (page === 'checkout') return at('serve')
  const { category, data: { lends } } = getFurniture(model)
  return at(lends ? 'baskets' : category === 'stockroom' ? 'stockroom' : 'shelf')
}

/** Fra più casse, quella che ha più bisogno: senza buste, poi con la fila e nessuno che serve; se vanno tutte bene, la prima. */
export function mostInNeed(checkouts: readonly Pick<CheckoutPage, 'id' | 'says'>[]): Id | null {
  const saying = (code: CheckoutPage['says']['code']) => checkouts.find(({ says }) => says.code === code)
  return (saying('bags.missing') ?? saying('checkout.unserved') ?? checkouts.at(0))?.id ?? null
}

/** Dove porta una riga. `checkout`: quella cassa del negozio; se non ce n'è ancora una, si va dove la si compra. */
export function placeOf(goTo: PageRequest, checkout: Id | null): Goal | null {
  if (goTo.page === 'shop') return { to: 'shop' }
  if (goTo.page !== 'checkout') return goalOf({ page: goTo })
  return checkout === null ? goalOf({ page: { page: 'build', show: 'checkouts' } }) : { to: 'card', of: checkout }
}
