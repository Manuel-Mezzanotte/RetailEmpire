// Quanti pezzi ci sono di un prodotto, e dove (ME-01, ME-09). Si conta ogni volta: non si salva da nessuna parte.
import { PAPER_BAGS, getFurniture, getGoods } from '../../catalog'
import type { CatalogId } from '../../shared/basics'
import type { Worth } from '../../shared/pages/stock'
import type { Stack, State } from '../state'
import { isStorage } from './storage'
import type { PlaceKind } from './passages'

/** I posti in cui un pezzo può stare: tutti, meno i due capi. */
export type Held = Exclude<PlaceKind, 'supplier' | 'sold'>

/** Ogni mucchio di pezzi che c'è nel negozio, con il posto in cui sta. */
export function* everyStack(state: State): Generator<{ readonly at: Held; readonly product: CatalogId; readonly units: number }> {
  const all = function* (at: Held, goods: Iterable<Stack | null>) { for (const stack of goods) if (stack) yield { at, product: stack.product, units: stack.units } }
  for (const { goods } of state.deliveries) yield* all('inTransit', goods)
  yield* all('atDock', state.dock)
  for (const { model, shelves } of state.furniture) {
    const at = isStorage(getFurniture(model)) ? 'inStockroom' : 'onShelf'
    for (const { product, units } of shelves) if (product !== null) yield { at, product, units }
  }
  for (const person of state.people) yield* all(person.kind === 'customer' ? 'withCustomer' : 'carried', person.goods)
}

const NOWHERE: Readonly<Record<Held, number>> = { inTransit: 0, atDock: 0, inStockroom: 0, onShelf: 0, carried: 0, withCustomer: 0 }

/** Quanti pezzi di un prodotto ci sono in ognuno dei suoi posti (ME-09). Il conto di tutti si fa una volta sola. */
export function whereIs(state: State): (product: CatalogId) => Readonly<Record<Held, number>> {
  const found = new Map<CatalogId, Record<Held, number>>()
  for (const { at, product, units } of everyStack(state)) {
    const places = found.get(product) ?? { ...NOWHERE }
    places[at] += units
    found.set(product, places)
  }
  return (product) => found.get(product) ?? NOWHERE
}

/** Quanto è costata la merce che c'è, di un prodotto o di tutti (SO-32). 💡 Ciò che ha in mano un cliente è ancora in sala, e ciò che porta il proprietario viene dal retro. */
export function worthOf(state: State, of: CatalogId | null = null): Worth {
  const worth = { shop: 0, back: 0 }
  for (const { at, product, units } of everyStack(state)) {
    if (at === 'inTransit' || (of !== null && product !== of)) continue
    worth[at === 'onShelf' || at === 'withCustomer' ? 'shop' : 'back'] += units * getGoods(product).cost
  }
  return worth
}

/** Di buste di carta non ce n'è da nessuna parte, nemmeno in viaggio: senza, il negozio non può aprire (PA-127). */
export function lacksBags(state: State): boolean {
  for (const { product } of everyStack(state)) if (product === PAPER_BAGS) return false
  return true
}

/** I prodotti che hanno almeno un pezzo su un ripiano in sala. */
export function onDisplay(state: State): ReadonlySet<CatalogId> {
  const products = new Set<CatalogId>()
  for (const { at, product } of everyStack(state)) if (at === 'onShelf') products.add(product)
  return products
}

/**
 * Se un prodotto in sala c'è già stato: qualcuno l'ha comprato, o ne ha in mano. Dei pezzi portati in sala e poi tolti dal giocatore, senza
 * venderne uno, non resta traccia: valgono come mai arrivati.
 */
export function wasOnSale(state: State): (product: CatalogId) => boolean {
  const products = new Set(state.history.goods.filter(({ sold }) => sold > 0).map(({ product }) => product))
  for (const { at, product } of everyStack(state)) if (at === 'withCustomer') products.add(product)
  return (product) => products.has(product)
}

/** In quanti colli stanno tanti pezzi: uno cominciato conta intero (ME-59). */
export const cratesFor = (product: CatalogId, units: number): number => Math.ceil(units / getGoods(product).crate)

/** I colli di un mucchio di merce, prodotto per prodotto. */
export const cratesOf = (goods: readonly Stack[]): number => goods.reduce((sum, { product, units }) => sum + cratesFor(product, units), 0)

/** Quanti pezzi ci sono in tutto, di ogni prodotto. */
export function countUnits(state: State): number {
  let units = 0
  for (const stack of everyStack(state)) units += stack.units
  return units
}
