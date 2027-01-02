// «Costruisci»: l'elenco (SC-74), e il preventivo di un arredo solo, per la sua pagina e per la barra della posa (SC-40, SC-75).
import { DAY, FURNITURE, NOT_SOLD_YET, getStructure, hours, isBuilt, minutes } from '../../../catalog'
import { lotsLeft } from '../../../rules/placement'
import type { CatalogId, Cents, Time } from '../../../shared/basics'
import type { FurnitureModel } from '../../../shared/catalog'
import type { PageRequest } from '../../../shared/pages'
import type { BuildItem, BuildPage, Quote, WallItem, WallQuote } from '../../../shared/pages/build'
import { DELIVERY, type FakeShop } from '../shop'
import type { FakePage } from './index'
import { INNER, OUTER, WIDE } from './walls'

/** Ciò che si può già comprare, nell'ordine del catalogo: nella fase 1 sono otto arredi (SC-73). */
export const FOR_SALE = FURNITURE.filter((model) => isBuilt(model) && !NOT_SOLD_YET.includes(model.id)).sort((a, b) => Number(a.code) - Number(b.code))
const WALLS = [...OUTER, WIDE, ...INNER], CELL = getStructure('structure-floor').price
export const isWall = (of: PageRequest['of']): of is CatalogId => WALLS.some((piece) => piece === of)
const page = 'build'
const at: Time = 2 * DAY + hours(10)

type Lists = Omit<BuildPage, 'page' | 'at'>
const priced = (price: Cents, balance: Cents): Pick<BuildItem, 'price' | 'can'> =>
  ({ price, can: { buy: balance < price ? { code: 'money.short', missing: price - balance } : null } })
export const itemOf = ({ id, price }: FurnitureModel, balance: Cents): BuildItem => ({ model: id, ...priced(price, balance) })
const wallOf = (piece: CatalogId, balance: Cents): WallItem => ({ piece, where: INNER.includes(piece) ? 'inner' : 'outer', ...priced(getStructure(piece).price, balance) })
function wallQuoteOf(piece: CatalogId, balance: Cents, short: Quote['short'] = null): Lists {
  const item = wallOf(piece, balance), wall: WallQuote = { ...item, after: item.can.buy ? null : balance - item.price, short }
  return { items: [], walls: [], quote: null, wall }
}
const wallsOf = (balance: Cents): readonly WallItem[] => WALLS.map((piece) => wallOf(piece, balance))
/** `lots`: quanti terreni restano da comprare. */
const listOf = (balance: Cents, lots: number, items = FOR_SALE): Lists => {
  const { price: cell, can } = priced(CELL, balance)
  return { items: items.map((model) => itemOf(model, balance)), walls: wallsOf(balance), quote: null, wall: null, grow: { cell, can: { grow: can.buy } }, lots }
}
function quoteOf(id: CatalogId, balance: Cents, delivery: Time, short: Quote['short'] = null): Lists | null {
  const model = FOR_SALE.find((other) => other.id === id)
  if (!model) return null
  const goes = model.stands === 'outdoor' || model.stands === 'yard' ? 'outside' : model.customers !== 'none' ? 'sales' : model.category === 'stockroom' ? 'backGround' : 'inside'
  return { items: [], walls: [], quote: { ...itemOf(model, balance), after: balance < model.price ? null : balance - model.price, delivery, building: minutes(model.buildMinutes), goes, short }, wall: null }
}

export const build: FakePage<BuildPage> = {
  /** Dopo la prima cassa restano 900 € (SC-E1): i due frigoriferi costano troppo. */
  full: { page, at, ...listOf(90_000, 7) },
  /** Vuoto è il saldo: l'elenco non lo è mai. E i terreni sono già tutti suoi. */
  empty: { page, at, ...listOf(0, 0) },
  read: ({ now, balance, structure }) => ({ page, at: now, ...listOf(balance, lotsLeft(structure).length) }),
}

/** L'elenco come sarà alla fine, con ogni arredo del catalogo: serve a guardare le pagine di riquadri e i nomi più lunghi. */
export const everyPiece = ({ now, balance, structure }: Pick<FakeShop, 'now' | 'balance' | 'structure'>): BuildPage =>
  ({ page, at: now, ...listOf(balance, lotsLeft(structure).length, FURNITURE.toSorted((a, b) => Number(a.code) - Number(b.code))) })

export const quote: FakePage<BuildPage> = {
  /** Il settimo scaffale di SO-E8: dopo restano 450 €, che non bastano per una cassa. */
  full: { page, at, ...quoteOf('wall-shelf-small', 60_000, hours(1), 'checkout')! },
  /** Un frigorifero con 900 €: ne mancano 100. */
  empty: { page, at, ...quoteOf('fridge-single-door', 90_000, hours(2))! },
  read({ now, balance }, { of }) {
    const found = quoteOf(String(of), balance, DELIVERY)
    return found && { page, at: now, ...found }
  },
}

/** Lo stesso, con in mano un pezzo di muro (SC-44, decisione 68). */
export const wallQuote: FakePage<BuildPage> = {
  /** La vetrata del disegno di SC-44, con 800 €: ne restano 650. */
  full: { page, at, ...wallQuoteOf('structure-window', 80_000) },
  /** Un ingresso con 60 €: ne mancano 340. */
  empty: { page, at, ...wallQuoteOf('structure-door', 6_000) },
  read: ({ now, balance }, { of }) => (isWall(of) ? { page, at: now, ...wallQuoteOf(of, balance) } : null),
}
