// «Ordina» (SC-77).
import { BUILT_PHASE, PAPER_BAGS, PRODUCTS, asWritten, getGoods, hours, minutes } from '../../../catalog'
import type { CatalogId } from '../../../shared/basics'
import type { OrderItem, OrderPage } from '../../../shared/pages/order'
import type { Examples } from './index'

/** Ciò che si ordina adesso, com'è scritto nel catalogo: lo schizzo di SC-77. I materiali, in fondo (ME-111). */
export const FOR_ORDER: readonly CatalogId[] = [...asWritten(PRODUCTS).filter(({ phase }) => phase <= BUILT_PHASE).map(({ id }) => id), PAPER_BAGS]
const page = 'order'

/** `inShop`: di ogni prodotto quanti ce ne sono, e quanti ne arrivano. */
const itemsOf = (inShop: Readonly<Record<CatalogId, readonly [have: number, coming: number]>>): OrderItem[] => FOR_ORDER.map((product) => {
  const { department, crate, cost } = getGoods(product), [have, coming] = inShop[product] ?? [0, 0]
  return { product, group: department ?? 'supplies', crate, cost: crate * cost, have, coming }
})

export const order: Examples<OrderPage> = {
  /** La griglia disegnata in SC-77. */
  full: { page, at: hours(8) + minutes(40), items: itemsOf({ spaghetti: [12, 0], rice: [4, 10] }), sent: 1 },
  /** Il primo minuto di una partita: l'elenco c'è, la merce no. */
  empty: { page, at: hours(7), items: itemsOf({}), sent: 0 },
}
