// «Ordina» (SC-77).
import { getProduct, hours, minutes } from '../../../catalog'
import type { CatalogId } from '../../../shared/basics'
import type { OrderItem, OrderPage } from '../../../shared/pages/order'
import type { Examples } from './index'

/** Ciò che si ordina nella fase 1, nell'ordine dei file del catalogo, come nello schizzo di SC-77. */
export const FOR_ORDER: readonly CatalogId[] = [
  'spaghetti', 'penne', 'rice', 'flour', 'sugar', 'salt', 'olive-oil', 'vinegar', 'polenta', 'couscous',
  'fresh-milk', 'lactose-free-milk', 'yogurt', 'butter', 'cream', 'mozzarella', 'ricotta', 'eggs', 'pudding', 'fresh-pasta',
]
const page = 'order'

/** `inShop`: di ogni prodotto quanti ce ne sono, e quanti ne arrivano. */
const itemsOf = (inShop: Readonly<Record<CatalogId, readonly [have: number, coming: number]>>): OrderItem[] => FOR_ORDER.map((product) => {
  const { department, crate, cost } = getProduct(product), [have, coming] = inShop[product] ?? [0, 0]
  return { product, group: department, crate, cost: crate * cost, have, coming }
})

export const order: Examples<OrderPage> = {
  /** La griglia disegnata in SC-77. */
  full: { page, at: hours(8) + minutes(40), items: itemsOf({ spaghetti: [12, 0], rice: [4, 10] }), sent: 1 },
  /** Il primo minuto di una partita: l'elenco c'è, la merce no. */
  empty: { page, at: hours(7), items: itemsOf({}), sent: 0 },
}
