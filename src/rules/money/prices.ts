// I prezzi di vendita (SO-02 … SO-05). Nello stato ci sono solo quelli diversi dal consigliato: così un prodotto appena aperto ha già il suo.
import { PRICE_RANGE, PRODUCTS, getProduct } from '../../catalog'
import type { CatalogId, Cents } from '../../shared/basics'
import type { PriceTag } from '../../shared/pages/prices'
import { canBuy } from '../growth/open'
import type { State } from '../state'
import { tell } from '../view/news'

/** Quanto si chiede per un pezzo, dappertutto (SO-05). */
export const priceOf = ({ money }: State, product: CatalogId): Cents => money.prices.find((one) => one.product === product)?.price ?? getProduct(product).price
/** Se ha un prezzo: i materiali del negozio non si vendono (decisione 66). */
export const isForSale = (state: State, product: CatalogId): boolean => PRODUCTS.some(({ id }) => id === product) && canBuy(state, product)

/** Da quanto a quanto può andare (SO-04). */
export function rangeOf(product: CatalogId): { readonly min: Cents; readonly max: Cents } {
  return { min: PRICE_RANGE.least, max: getProduct(product).price * PRICE_RANGE.times }
}
export function setPrice(state: State, product: CatalogId, price: Cents): void {
  const { prices } = state.money, now = prices.findIndex((one) => one.product === product)
  if (now >= 0) prices.splice(now, 1)
  if (price !== getProduct(product).price) prices.push({ product, price })
  tell(state, { is: 'price', at: state.now, product, price })
}
/** Costo, consigliato e prezzo di un pezzo (SO-02). */
export function tagOf(state: State, product: CatalogId): PriceTag {
  const { cost, price: advised } = getProduct(product)
  return { cost, advised, price: priceOf(state, product) }
}
