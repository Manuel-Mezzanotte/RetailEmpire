// «Prezzi» (SC-82).
import { DAY, PAPER_BAGS, getProduct, hours } from '../../../catalog'
import type { CatalogId, Cents } from '../../../shared/basics'
import type { PriceItem, PriceTag, PricesPage } from '../../../shared/pages/prices'
import type { Examples } from './index'
import { FOR_ORDER } from './order'

const page = 'prices', FOR_SALE = FOR_ORDER.filter((product) => product !== PAPER_BAGS)

/** Quelli del catalogo; `null` per un materiale, che non si vende. */
export function tagOf(product: CatalogId): PriceTag | null {
  if (!FOR_SALE.includes(product)) return null
  const { cost, price: advised } = getProduct(product)
  return { cost, advised, price: advised }
}
/** Ogni prodotto al prezzo consigliato (SO-03), tranne quelli che si dicono qui. */
const itemsWith = (changed: Readonly<Record<CatalogId, Cents>>): PriceItem[] => FOR_SALE.map((product) => {
  const { cost, price: advised, department } = getProduct(product)
  return { product, group: department, cost, advised, price: changed[product] ?? advised }
})

export const prices: Examples<PricesPage> = {
  /** Tre prezzi cambiati: uno più caro, uno più basso e uno sotto costo. */
  full: { page, at: 2 * DAY + hours(10), items: itemsWith({ 'fresh-milk': 180, rice: 270, salt: 35 }) },
  /** Il primo minuto di una partita: l'elenco è già lo stesso, tutto al consigliato. */
  empty: { page, at: hours(7), items: itemsWith({}) },
}
