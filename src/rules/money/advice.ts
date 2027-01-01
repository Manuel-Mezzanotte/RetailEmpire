// L'avviso prima di un acquisto (SO-13): non lo vieta. Le scadenze fino a lunedì, quarta riga, arrivano con la fase 2.
import { FURNITURE, PAPER_BAGS, PRODUCTS, getGoods } from '../../catalog'
import type { CatalogId, Cents } from '../../shared/basics'
import type { Quote } from '../../shared/pages/build'
import { everyStack } from '../goods/count'
import { billOf } from '../goods/order'
import { canBuy } from '../growth/open'
import { isCheckout } from '../plan/kinds'
import type { State } from '../state'

const cheapest = (prices: readonly Cents[]): Cents => prices.reduce((least, price) => Math.min(least, price), Number.MAX_SAFE_INTEGER)

const oneCrate = ({ id: product }: { readonly id: CatalogId }): Cents => billOf([{ product, crates: 1 }]).total

/** Ciò che si sta comprando: un arredo, o la merce di un ordine; nessuna, se è un pezzo di muro. */
export type Buying = Readonly<{ furniture: CatalogId } | { goods: readonly CatalogId[] }>

/** Per che cosa non basterebbero i soldi, comprando questo e restando con `after`: la prima riga che vale. */
export function shortAfter(state: State, buying: Buying, after: Cents): Quote['short'] {
  // ciò che è già pagato c'è, anche se è ancora in viaggio
  const models = [...state.furniture.map(({ model }) => model), ...('furniture' in buying ? [buying.furniture] : [])]
  if (!models.some(isCheckout) && after < cheapest(FURNITURE.filter(({ id }) => isCheckout(id) && canBuy(state, id)).map(({ price }) => price))) return 'checkout'
  const products = [...everyStack(state).map(({ product }) => product), ...('goods' in buying ? buying.goods : [])]
  // «merce» è ciò che si vende: le buste di carta non bastano ad averne
  if (products.every((id) => getGoods(id).department === null) && after < cheapest(PRODUCTS.filter(({ id }) => canBuy(state, id)).map(oneCrate))) return 'goods'
  return !products.includes(PAPER_BAGS) && after < oneCrate({ id: PAPER_BAGS }) ? 'bags' : null
}
