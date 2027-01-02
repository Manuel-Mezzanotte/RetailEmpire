// La scorta di un prodotto nel negozio finto: minimo, massimo e quanti colli servono (da ME-67 a ME-71, ME-105).
import { NOT_SOLD_YET, PAPER_BAGS, getFurniture, getGoods } from '../../catalog'
import type { CatalogId } from '../../shared/basics'
import type { Stock } from '../../shared/pages/stock'
import type { Reason } from '../../shared/reasons'
import { OWNER, holdsOf, type FakeShop } from './shop'
import { Stores, everywhere } from './stores'

/** Il minimo e il massimo che ha scelto il giocatore. */
export interface Limits { readonly min: number; readonly max: number }

/** Di ogni prodotto, contando una volta sola tutto ciò che c'è. Senza un modulo né un ripiano non c'è niente da tenere d'occhio, e nemmeno se non si può ordinare. */
export function stockIn(shop: FakeShop): (product: CatalogId) => Stock | undefined {
  const where = everywhere(shop), { modules } = Stores.of(shop), shelves = shop.shelves(OWNER)
  return (product) => {
    if (product === PAPER_BAGS || NOT_SOLD_YET.includes(product)) return undefined
    const its = modules.filter(({ label }) => label === product), sale = shelves.filter(({ label }) => label === product)
    if (!its.length && !sale.length) return undefined
    const { coming, dock, stockroom, displayed, carried } = where(product), inBack = coming + dock + stockroom
    if (!its.length) {
      const space = sale.reduce((sum, { holds }) => sum + holds, 0)
      return { ...needed(product, { have: inBack + displayed + carried, min: Math.floor(space / 2), max: space }), space, module: false }
    }
    const space = its.reduce((sum, { model }) => sum + holdsOf(getFurniture(model), product), 0), chosen = shop.limits.get(product)
    // se si tolgono moduli e il massimo non ci sta più, scende; il minimo scende solo se serve (ME-69)
    const max = chosen ? Math.min(chosen.max, space) : Math.ceil(space * 0.8), min = chosen ? Math.min(chosen.min, Math.max(0, max - getGoods(product).crate)) : Math.floor(space * 0.2)
    return { ...needed(product, { have: inBack, min, max }), space, module: true }
  }
}
/** «Da riordinare». */
export const isShort = (stock: Stock | undefined): boolean => stock !== undefined && stock.crates > 0
/** I colli interi che ci stanno fra ciò che c'è e il massimo, ma almeno uno; nessuno, finché non si arriva al minimo. */
function needed(product: CatalogId, { have, min, max }: Limits & { readonly have: number }): Pick<Stock, 'have' | 'min' | 'max' | 'crates'> {
  return { have, min, max, crates: have > min ? 0 : Math.max(1, Math.floor((max - have) / getGoods(product).crate)) }
}

/** Fin dove vanno i due numeri (ME-69). Senza un modulo non si scelgono (ME-105). */
export function whyNotLimits(shop: FakeShop, product: CatalogId, { min, max }: Limits): Reason | null {
  const stock = stockIn(shop)(product)
  if (!stock?.module) return { code: 'impossible' }
  const { crate } = getGoods(product), ends = { which: 'max', from: Math.min(crate, stock.space), to: stock.space } as const
  if (max < ends.from || max > ends.to) return { code: 'stock.range', ...ends }
  const most = Math.max(0, max - crate)
  return min < 0 || min > most ? { code: 'stock.range', which: 'min', from: 0, to: most } : null
}
