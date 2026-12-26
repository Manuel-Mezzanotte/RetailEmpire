// L'avviso prima di un acquisto (SO-13): non lo vieta. Le scadenze fino a lunedì, terza riga, arrivano con la fase 2.
import { FURNITURE, PRODUCTS, getGoods } from '../../catalog'
import type { CatalogId, Cents } from '../../shared/basics'
import { everyStack } from '../goods/count'
import { transportFor } from '../goods/transport'
import { canBuy } from '../growth/open'
import { isCheckout } from '../plan/kinds'
import type { State } from '../state'

const cheapest = (prices: readonly Cents[]): Cents => prices.reduce((least, price) => Math.min(least, price), Number.MAX_SAFE_INTEGER)

/** Per che cosa non basterebbero i soldi, comprando questo arredo e restando con `after`: la prima riga che vale. */
export function shortAfter(state: State, buying: CatalogId, after: Cents): 'checkout' | 'goods' | null {
  // una cassa già pagata, anche se è ancora in viaggio, c'è
  const hasCheckout = isCheckout(buying) || state.furniture.some(({ model }) => isCheckout(model))
  if (!hasCheckout && after < cheapest(FURNITURE.filter(({ id }) => isCheckout(id) && canBuy(state, id)).map(({ price }) => price))) return 'checkout'
  // «merce» è ciò che si vende: le buste di carta non bastano ad averne
  const hasGoods = everyStack(state).some(({ product }) => getGoods(product).department !== null)
  const crates = PRODUCTS.filter(({ id }) => canBuy(state, id)).map(({ crate, cost }) => crate * cost + transportFor(1))
  return !hasGoods && after < cheapest(crates) ? 'goods' : null
}
