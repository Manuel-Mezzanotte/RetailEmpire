// «Sostituisci» (SC-49, CO-78, CO-79). Lo stesso conto risponde al comando `furniture.replace`.
import { DAY, getFurniture, getGoods, hours, minutes, misfit } from '../../../catalog'
import type { CatalogId, Cents } from '../../../shared/basics'
import type { BuildItem } from '../../../shared/pages/build'
import type { ReplacePage, ReplaceQuote } from '../../../shared/pages/replace'
import { DELIVERY, labelOf, type FakeShop, type Piece } from '../shop'
import { FOR_SALE, itemOf } from './build'
import type { FakePage } from './index'
import { saleOf } from './sale'

const page = 'replace', at = 2 * DAY + hours(10)
/** Gli altri della sua categoria. Quanto manca conta già ciò che torna del vecchio. */
const itemsFor = (model: CatalogId, balance: Cents): readonly BuildItem[] =>
  FOR_SALE.filter(({ id, category }) => id !== model && category === getFurniture(model).category).map((other) => itemOf(other, balance))
/** Ognuno al suo posto, nello stesso ordine, e chi lì non può stare resta senza (CO-79). */
function withoutShelf(labels: readonly (CatalogId | null)[], model: CatalogId): readonly CatalogId[] {
  const next = getFurniture(model), kept = new Set<CatalogId>()
  labels.forEach((label, index) => { if (label !== null && index < next.shelves && !misfit(next, getGoods(label))) kept.add(label) })
  return [...new Set(labels)].filter((label) => label !== null).filter((label) => !kept.has(label))
}
function quoteOf(item: BuildItem, back: Cents, balance: Cents, labels: readonly (CatalogId | null)[]): ReplaceQuote {
  const after = balance + back - item.price
  return { ...item, after: after < 0 ? null : after, pays: item.price - back, delivery: DELIVERY, building: minutes(getFurniture(item.model).buildMinutes), without: withoutShelf(labels, item.model) }
}
/** Il prezzo nuovo è quello del catalogo anche qui: la pagina tiene già conto di ciò che torna. */
export function replacing(shop: FakeShop, piece: Piece, model?: CatalogId): ReplacePage {
  const { id, model: old, number, goods, value: back, can: { sell } } = saleOf(shop, piece), items = itemsFor(old, shop.balance + back), item = items.find((one) => one.model === model)
  return { page, at: shop.now, id, model: old, number, back, goods, items, quote: item ? quoteOf(item, back, shop.balance, piece.look.shelves.map(labelOf)) : null, can: { replace: sell } }
}

const FRIDGE = 'fridge-single-door', BALANCE = 118_000, BACK = 30_000
export const replace: FakePage<ReplacePage> = {
  /** Il disegno di SC-49: un frigo a una porta diventa a due. Costa 1.250 €, ne tornano 300: se ne pagano 950, e ne restano 230. */
  full: {
    page, at, id: 9, model: FRIDGE, number: 1, back: BACK, goods: [{ product: 'fresh-milk', stockroom: 24, dock: 0 }, { product: 'butter', stockroom: 0, dock: 12 }],
    items: itemsFor(FRIDGE, BALANCE + BACK), can: { replace: null },
    quote: { ...itemOf(getFurniture('fridge-double-door'), BALANCE + BACK), after: 23_000, pays: 95_000, delivery: hours(2), building: minutes(40), without: [] },
  },
  /** Uno scaffale alto per uno più piccolo, prima di scegliere quale; e qualcosa adesso lo ferma: la sua merce non trova posto. */
  empty: { page, at, id: 71, model: 'wall-shelf-small', number: 2, back: 4_500, goods: [], items: itemsFor('wall-shelf-small', 0), quote: null, can: { replace: { code: 'sell.noRoom', units: 12 } } },
  read(shop, { of, model }) {
    const piece = shop.byId(of)
    return piece ? replacing(shop, piece, model) : null
  },
}
