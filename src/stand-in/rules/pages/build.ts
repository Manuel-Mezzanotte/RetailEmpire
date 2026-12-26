// «Costruisci»: l'elenco (SC-74), e il preventivo di un arredo solo, per la sua pagina e per la barra della posa (SC-40, SC-75).
import { BUILT_PHASE, DAY, FURNITURE, NOT_SOLD_YET, hours, minutes } from '../../../catalog'
import type { CatalogId, Cents, Time } from '../../../shared/basics'
import type { FurnitureModel } from '../../../shared/catalog'
import type { BuildItem, BuildPage, Quote } from '../../../shared/pages/build'
import { DELIVERY, type FakeShop } from '../shop'
import type { FakePage } from './index'

/** Ciò che si può già comprare, nell'ordine del catalogo: nella fase 1 sono otto arredi (SC-73). */
const FOR_SALE = FURNITURE.filter(({ id, phase }) => phase <= BUILT_PHASE && !NOT_SOLD_YET.includes(id)).sort((a, b) => Number(a.code) - Number(b.code))
const page = 'build'
const at: Time = 2 * DAY + hours(10)

const itemOf = ({ id, price }: FurnitureModel, balance: Cents): BuildItem =>
  ({ model: id, price, can: { buy: balance < price ? { code: 'money.short', missing: price - balance } : null } })
const listOf = (balance: Cents): Pick<BuildPage, 'items' | 'quote'> => ({ items: FOR_SALE.map((model) => itemOf(model, balance)), quote: null })
function quoteOf(id: CatalogId, balance: Cents, delivery: Time, short: Quote['short'] = null): Pick<BuildPage, 'items' | 'quote'> | null {
  const model = FOR_SALE.find((other) => other.id === id)
  if (!model) return null
  const after = (times: number): Cents | null => (balance < times * model.price ? null : balance - times * model.price)
  const goes = model.customers !== 'none' ? 'sales' : model.category === 'stockroom' ? 'backGround' : 'inside'
  return { items: [], quote: { ...itemOf(model, balance), after: after(1), afterTwo: after(2), delivery, building: minutes(model.buildMinutes), goes, short } }
}

export const build: FakePage<BuildPage> = {
  /** Dopo la prima cassa restano 900 € (SC-E1): i due frigoriferi costano troppo. */
  full: { page, at, ...listOf(90_000) },
  /** Vuoto è il saldo: l'elenco non lo è mai. */
  empty: { page, at, ...listOf(0) },
  read: ({ now, balance }) => ({ page, at: now, ...listOf(balance) }),
}

/** L'elenco come sarà alla fine, con ogni arredo del catalogo: serve a guardare le pagine di riquadri e i nomi più lunghi. */
export const everyPiece = ({ now, balance }: Pick<FakeShop, 'now' | 'balance'>): BuildPage =>
  ({ page, at: now, items: FURNITURE.toSorted((a, b) => Number(a.code) - Number(b.code)).map((model) => itemOf(model, balance)), quote: null })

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
