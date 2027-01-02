// Che cosa va riordinato, e quanti colli: lo dice una funzione sola (ME-67…71, ME-105; docs/tecnica/regole.md, 6). Guarda e basta.
import { PAPER_BAGS, PRODUCTS, STOCK_LIMITS, WHOLE, getFurniture, getGoods, holds } from '../../catalog'
import type { CatalogId } from '../../shared/basics'
import type { Stock } from '../../shared/pages/stock'
import type { Reason } from '../../shared/reasons'
import { canBuy } from '../growth/open'
import type { LimitState, State } from '../state'
import { whereIs } from './count'
import { isStorage } from './storage'

/** Il posto di un prodotto: nei moduli assegnati a lui, e nei suoi ripiani in sala (ME-48). Conta solo ciò che è montato. */
interface Space { modules: number; shelves: number }
function spacesOf({ furniture }: State): ReadonlyMap<CatalogId, Space> {
  const spaces = new Map<CatalogId, Space>()
  for (const { model: id, state, shelves } of furniture) if (state === 'ready') {
    const model = getFurniture(id), where = isStorage(model) ? 'modules' : 'shelves'
    for (const { label } of shelves) if (label !== null) {
      const space = spaces.get(label) ?? { modules: 0, shelves: 0 }
      space[where] += holds(model, getGoods(label))
      spaces.set(label, space)
    }
  }
  return spaces
}

/**
 * La scorta di ogni prodotto: quanto ce n'è, i due numeri e i colli che servono. Chi la chiede per più prodotti conta tutto una volta sola. Non
 * ce l'ha un prodotto senza né un modulo né un ripiano, né le buste, che sono un materiale, né ciò che oggi non si può ordinare (decisione 83).
 */
export function stockIn(state: State): (product: CatalogId) => Stock | undefined {
  const where = whereIs(state), spaces = spacesOf(state)
  return (product) => {
    const space = spaces.get(product)
    if (!space || product === PAPER_BAGS || !canBuy(state, product)) return undefined
    const { inStockroom, atDock, inTransit, onShelf, carried } = where(product), behind = inStockroom + atDock + inTransit
    // senza un modulo contano anche i pezzi esposti e quelli in mano a chi lavora (ME-70, ME-105): dimenticarli vuol dire ordinarli due volte
    if (space.modules === 0) return { ...needed(product, behind + onShelf + carried, { min: Math.floor(space.shelves / 2), max: space.shelves }), space: space.shelves, module: false }
    return { ...needed(product, behind, limitsOf(state, product, space.modules)), space: space.modules, module: true }
  }
}
/** Quelli da riordinare, nell'ordine del catalogo (ME-70). */
export function toReorder(state: State): readonly CatalogId[] {
  const stockOf = stockIn(state)
  return PRODUCTS.filter(({ id }) => isShort(stockOf(id))).map(({ id }) => id)
}
/** «Da riordinare». */
export const isShort = (stock: Stock | undefined): boolean => stock !== undefined && stock.crates > 0

/** I due numeri (ME-67). Quelli scelti restano scritti com'erano: se i moduli non bastano più scendono qui, e se tornano risalgono (ME-69). */
function limitsOf(state: State, product: CatalogId, space: number): Pick<Stock, 'min' | 'max'> {
  const chosen = state.limits.find((one) => one.product === product)
  if (!chosen) return { min: Math.floor((space * STOCK_LIMITS.min) / WHOLE), max: Math.ceil((space * STOCK_LIMITS.max) / WHOLE) }
  const max = Math.min(chosen.max, space)
  return { min: Math.min(chosen.min, mostMin(product, max)), max }
}
/** Il minimo più alto: fra i due numeri ci sta almeno un collo. */
const mostMin = (product: CatalogId, max: number): number => Math.max(0, max - getGoods(product).crate)
/** Al minimo, o sotto, servono i colli interi che stanno fino al massimo, e almeno uno (ME-70, ME-71). */
const needed = (product: CatalogId, have: number, { min, max }: Pick<Stock, 'min' | 'max'>): Pick<Stock, 'have' | 'min' | 'max' | 'crates'> =>
  ({ have, min, max, crates: have > min ? 0 : Math.max(1, Math.floor((max - have) / getGoods(product).crate)) })

/** Perché quei due numeri non vanno; `null` se vanno. Prima il massimo. Senza un modulo non si scelgono (ME-105). */
export function whyNotLimits(state: State, { product, min, max }: LimitState): Reason | null {
  const stock = stockIn(state)(product)
  if (!stock?.module) return { code: 'impossible' }
  const ends = { which: 'max', from: Math.min(getGoods(product).crate, stock.space), to: stock.space } as const, most = mostMin(product, max)
  if (max < ends.from || max > ends.to) return { code: 'stock.range', ...ends }
  return min < 0 || min > most ? { code: 'stock.range', which: 'min', from: 0, to: most } : null
}
