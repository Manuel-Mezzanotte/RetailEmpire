// Il carrello, prima di pagare (SC-78). Il conto di ME-28 è uno solo: lo legge la pagina, e lo rifà il comando `goods.order`.
import { BUILT_PHASE, FURNITURE, PAPER_BAGS, TRANSPORT, getFurniture, getGoods, hours, minutes, misfit } from '../../../catalog'
import type { CatalogId } from '../../../shared/basics'
import type { OrderLine } from '../../../shared/commands'
import type { CartLine, CartPage, Lacking } from '../../../shared/pages/cart'
import type { Reason } from '../../../shared/reasons'
import { isRack, type FakeShop } from '../shop'
import { Stores, whereIs } from '../stores'
import type { FakePage } from './index'

const page = 'cart'
const NOW = { page, at: hours(8) + minutes(40), smaller: null, lacking: [], withoutBags: false, short: null } as const

function lineOf(product: CatalogId, crates: number): CartLine {
  const { crate, cost } = getGoods(product), units = crates * crate
  return { product, crates, units, cost: units * cost }
}
/** Un prodotto per riga, nell'ordine in cui è entrato. */
function inLines(crates: readonly CatalogId[]): OrderLine[] {
  return [...new Set(crates)].map((product) => ({ product, crates: crates.filter((one) => one === product).length }))
}

/** Gli arredi che stanno in sala, come sono scritti nel catalogo: il primo adatto dice che cosa manca (ME-24). Per le buste è una cassa. */
const TO_DISPLAY = FURNITURE.filter(({ phase, category, keeps }) => phase <= BUILT_PHASE && keeps !== null && category !== 'stockroom')
  .toSorted((a, b) => Number(a.code) - Number(b.code))
function lackingIn(shop: FakeShop, products: readonly CatalogId[]): Lacking[] {
  const models = [...new Set([...shop.pieces.values()].map(({ look }) => look.model))].filter((model) => !isRack(model)).map(getFurniture)
  return products.flatMap((product) => {
    const goods = getGoods(product), fitting = TO_DISPLAY.find((model) => misfit(model, goods) === null)
    return !fitting || models.some((model) => misfit(model, goods) === null) ? [] : [{ product, category: fitting.category }]
  })
}

/** Se è un ordine: dei colli interi, ogni prodotto in una riga sola. Un carrello vuoto non chiede niente, ma si può guardare. */
const isOrder = (lines: readonly OrderLine[]): boolean =>
  lines.every(({ crates }) => Number.isInteger(crates) && crates > 0) && new Set(lines.map(({ product }) => product)).size === lines.length

export function cartOf(shop: FakeShop, cart: readonly OrderLine[]): CartPage | null {
  if (!isOrder(cart)) return null
  const crates = cart.flatMap(({ product, crates: many }) => Array.from({ length: many }, () => product)), lines = inLines(crates).map((line) => lineOf(line.product, line.crates))
  const bags = Object.values(whereIs(shop, PAPER_BAGS)).some((units) => units > 0), first = bags ? -1 : crates.indexOf(PAPER_BAGS)
  // un collo alla volta, nell'ordine in cui sono entrati: chi non trova posto si salta, e si prova con quello dopo; se di buste non ce n'è,
  // un loro collo viene prima di tutti (ME-32)
  const stores = Stores.later(shop), turns = first < 0 ? crates : [PAPER_BAGS, ...crates.toSpliced(first, 1)]
  let stockroom = 0
  const fitting = turns.filter((product) => {
    const { left, dock } = stores.put(product, getGoods(product).crate)
    // uno diviso conta allo scarico: è lì che poi lo si vede
    if (!dock && !left) stockroom++
    return left === 0
  })
  const goods = lines.reduce((sum, { cost }) => sum + cost, 0), transport = crates.length ? TRANSPORT.order + crates.length * TRANSPORT.crate : 0, total = goods + transport
  const missing = total - shop.balance, isAll = fitting.length === crates.length
  const pay: Reason | null = !crates.length ? { code: 'impossible' }
    : !isAll ? { code: 'order.noRoom', crates: crates.length - fitting.length, fits: fitting.length } : missing > 0 ? { code: 'money.short', missing } : null
  return {
    page, at: shop.now, lines, crates: crates.length, units: lines.reduce((sum, { units }) => sum + units, 0), goods, transport, total, after: missing > 0 ? null : -missing,
    arrivals: crates.length ? [{ at: shop.nextArrival, crates: crates.length }] : [], stockroom, dock: fitting.length - stockroom, smaller: isAll ? null : inLines(lines.flatMap((line) => fitting.filter((product) => product === line.product))),
    lacking: lackingIn(shop, lines.map(({ product }) => product)), withoutBags: crates.length > 0 && !bags && !crates.includes(PAPER_BAGS), short: null, can: { pay },
  }
}

export const cart: FakePage<CartPage> = {
  /** «Carrello: 2 colli · 32,00 €» in SC-77 e «Paga 34,50 €» in SC-78. Senza un magazzino restano tutti e due allo scarico; di buste non ce n'è (SC-201). */
  full: {
    ...NOW, withoutBags: true, lines: [lineOf('spaghetti', 1), lineOf('penne', 1)], crates: 2, units: 44, goods: 3_200, transport: 250, total: 3_450, after: 57_790,
    arrivals: [{ at: hours(10) + minutes(40), crates: 2 }], stockroom: 0, dock: 2, can: { pay: null },
  },
  /** Tolto l'ultimo collo: non c'è niente da pagare. */
  empty: {
    ...NOW, lines: [], crates: 0, units: 0, goods: 0, transport: 0, total: 0, after: 61_240,
    arrivals: [], stockroom: 0, dock: 0, can: { pay: { code: 'impossible' } },
  },
  read: (shop, { cart: lines = [] }) => cartOf(shop, lines),
}
