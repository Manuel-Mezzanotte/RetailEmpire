// «Ordina» (SC-77).
import { BUILT_PHASE, NOT_SOLD_YET, PAPER_BAGS, PRODUCTS, SUPPLIES, asWritten, getGoods, hours, minutes } from '../../../catalog'
import type { CatalogId } from '../../../shared/basics'
import type { OrderItem, OrderPage } from '../../../shared/pages/order'
import type { FakeShop } from '../shop'
import { everywhere } from '../stores'
import type { FakePage } from './index'

/** Tutta la merce già costruita, com'è scritta nel catalogo; i materiali, in fondo (ME-111). */
export const ALL_BUILT: readonly CatalogId[] = [...asWritten(PRODUCTS).filter(({ phase }) => phase <= BUILT_PHASE).map(({ id }) => id), PAPER_BAGS]
/** Quella che si ordina adesso: lo schizzo di SC-77. L'olio, che questo negozio ha ancora, no (decisione 83). */
export const FOR_ORDER = ALL_BUILT.filter((id) => !NOT_SOLD_YET.includes(id))
const page = 'order'

/** `inShop`: di un prodotto quanti ce ne sono, e quanti ne arrivano. */
const itemsOf = (all: readonly CatalogId[], inShop: (product: CatalogId) => readonly [have: number, coming: number]): OrderItem[] => all.map((product) => {
  const { department, crate, cost } = getGoods(product), [have, coming] = inShop(product)
  return { product, group: department ?? 'supplies', crate, cost: crate * cost, have, coming }
})
function pageOf(shop: FakeShop, all: readonly CatalogId[]): OrderPage {
  const where = everywhere(shop)
  const items = itemsOf(all, (product) => { const { coming, ...here } = where(product); return [Object.values(here).reduce((sum, units) => sum + units, 0), coming] })
  return { page, at: shop.now, items, sent: shop.deliveries.length }
}

export const order: FakePage<OrderPage> = {
  /** La griglia disegnata in SC-77. */
  full: { page, at: hours(8) + minutes(40), items: itemsOf(FOR_ORDER, (product) => (product === 'spaghetti' ? [12, 0] : product === 'rice' ? [4, 10] : [0, 0])), sent: 1 },
  /** Il primo minuto di una partita: l'elenco c'è, la merce no. */
  empty: { page, at: hours(7), items: itemsOf(FOR_ORDER, () => [0, 0]), sent: 0 },
  read: (shop) => pageOf(shop, FOR_ORDER),
}

/** L'elenco come sarà alla fine, con ogni prodotto del catalogo: serve a guardare le pagine di riquadri e i nomi più lunghi. */
export const everyProduct = (shop: FakeShop): OrderPage => pageOf(shop, [...asWritten(PRODUCTS), ...SUPPLIES].map(({ id }) => id))
