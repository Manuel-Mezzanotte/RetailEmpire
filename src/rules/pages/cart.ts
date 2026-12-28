// Il carrello, prima di pagare (SC-78, SC-201): il conto di ME-28. Il comando `goods.order` lo rifà uguale, con le stesse funzioni.
import { FURNITURE, PAPER_BAGS, fits, getDepartment, getFurniture, getGoods } from '../../catalog'
import type { CatalogId } from '../../shared/basics'
import type { PageRequest } from '../../shared/pages'
import type { CartPage, Lacking } from '../../shared/pages/cart'
import { shipmentsOf } from '../goods/arrivals'
import { cratesOf, lacksBags } from '../goods/count'
import { isLastBags } from '../goods/last-bags'
import { billOf, costOf, cratesIn, isOrder, planOrder, whyNotPay } from '../goods/order'
import { isStorage } from '../goods/storage'
import { shortAfter } from '../money/advice'
import type { State } from '../state'
import { HIDDEN } from './parts'

export function cart(state: State, { cart: basket = [] }: PageRequest): CartPage | null {
  const isEmpty = basket.length === 0
  if (!isEmpty && !isOrder(state, basket)) return null
  const { goods, transport, total } = billOf(basket), rest = state.money.balance - total
  // l'ultimo collo di buste si paga anche se il saldo va sotto zero, e lì si legge (ME-113)
  const after = rest >= 0 || isLastBags(state, basket) ? rest : null
  const plan = planOrder(state, basket), lines = basket.map((line) => ({ product: line.product, crates: line.crates, units: line.crates * getGoods(line.product).crate, cost: costOf(line) }))
  const products = basket.map(({ product }) => product)
  return {
    page: 'cart', at: state.now, lines, crates: cratesIn(basket), units: lines.reduce((sum, { units }) => sum + units, 0), goods, transport, total, after,
    arrivals: shipmentsOf(state.now, basket).map(({ arrives, loads }) => ({ at: arrives, crates: cratesOf(loads) })),
    stockroom: plan.stockroom, dock: plan.dock, smaller: plan.over > 0 ? plan.fits : null,
    lacking: products.flatMap((product) => lackingFor(state, product) ?? []),
    withoutBags: !isEmpty && !products.includes(PAPER_BAGS) && lacksBags(state),
    short: isEmpty || after === null ? null : shortAfter(state, { goods: products }, after),
    can: { pay: isEmpty ? HIDDEN : whyNotPay(state, plan, total) },
  }
}

/** L'arredo che manca in sala per esporre un prodotto (ME-24): il primo fra quelli consigliati al suo reparto. `null` se uno adatto c'è già, anche ancora da montare. */
function lackingFor(state: State, product: CatalogId): Lacking | null {
  const goods = getGoods(product), shows = (id: CatalogId): boolean => !isStorage(getFurniture(id)) && fits(getFurniture(id), goods)
  if (state.furniture.some(({ model }) => shows(model))) return null
  // un materiale non ha un reparto: si guardano tutti gli arredi
  const suggested = goods.department === null ? FURNITURE.map(({ id }) => id) : getDepartment(goods.department).suggested, its = suggested.find(shows)
  if (its === undefined) throw new Error(`catalogo: nessun arredo consigliato può esporre ${product}`)
  return { product, category: getFurniture(its).category }
}
