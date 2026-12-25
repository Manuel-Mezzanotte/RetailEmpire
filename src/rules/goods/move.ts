// L'unico posto che muove la merce (docs/tecnica/regole.md, 6).
import { getFurniture, getProduct } from '../../catalog'
import type { CatalogId, Id } from '../../shared/basics'
import type { FurnitureModel, ProductModel } from '../../shared/catalog'
import { beside } from '../beside'
import { getById, type FurnitureState, type GoodsCount, type PersonState, type ShelfState, type Stack, type State } from '../state'
import { holdingOf, shelfLook } from '../view/looks'
import { tell } from '../view/news'
import { tellRoad, walkersOf } from '../walk/walk'
import { allowed } from './passages'

/** Dov'è un pezzo. `shelf` è il ripiano, o il modulo, da 1; `crate` uno dei sei posti dello scarico, da 0. */
export type Where = Readonly<
  | { at: 'supplier' } | { at: 'sold' }
  | { at: 'inTransit'; order: Id }
  | { at: 'atDock'; crate: number }
  | { at: 'inStockroom' | 'onShelf'; furniture: Id; shelf: number }
  | { at: 'carried' | 'withCustomer'; person: Id }
>
export interface Move { readonly product: CatalogId; readonly units: number; readonly from: Where; readonly to: Where; readonly by?: Id }

/** Un arredo da deposito: i clienti non lo usano mai. La sua merce è in magazzino, quella degli altri è esposta. */
export const isStorage = (model: FurnitureModel): boolean => model.keeps !== null && model.customers === 'none'

/** Quanti pezzi di un prodotto ci stanno in un ripiano o in un modulo (ME-15). In sala di un ingombrante uno solo (ME-88). */
export function holds(model: FurnitureModel, product: ProductModel): number {
  const units = Math.floor(model.space / product.size)
  return product.carried === 'bulky' && !isStorage(model) ? Math.min(units, 1) : units
}

/** Sposta dei pezzi da un posto a un altro, tutti insieme: alla fine del gesto (ME-04). Se qualcosa non torna, è un difetto e ci si ferma. */
export function moveUnits(state: State, move: Move): void {
  const { product, units, from, to } = move
  const fail = (why: string): never => { throw new Error(`merce: ${units} × ${product} da ${from.at} a ${to.at}: ${why}`) }
  if (!Number.isSafeInteger(units) || units < 1) fail('quanti pezzi sono?')
  if (!allowed(from.at, to.at)) fail('ME-03 non lo permette')
  const source = placeOf(state, product, from), target = placeOf(state, product, to)
  if (source.units() < units) fail(`lì ce ne sono ${source.units()}`)
  if (target.room() < units) fail(`c'è posto per ${target.room()}`)
  source.add(0 - units)
  target.add(units)
  source.show(move.by)
  target.show(move.by)
}

/** Un posto, visto da chi sposta un prodotto: quanti pezzi ha, quanti ne può ancora prendere, come cambia. */
interface GoodsPlace {
  units(): number
  room(): number
  add(units: number): void
  show(by: Id | undefined): void
}
const NO_SHOW = (): void => {}

function placeOf(state: State, product: CatalogId, where: Where): GoodsPlace {
  switch (where.at) {
    case 'supplier': case 'sold': return outside(state, product, where.at)
    case 'inTransit': return stacks(getById(state.orders, where.order, 'l’ordine').goods, product, NO_SHOW)
    case 'atDock': return dockSpot(state, product, where.crate)
    case 'inStockroom': case 'onShelf': return shelf(state, product, getById(state.furniture, where.furniture, 'l’arredo'), where)
    case 'carried': case 'withCustomer': return hands(state, product, getById(state.people, where.person, 'la persona'), where.at)
  }
}

/** Dal fornitore i pezzi nascono, e venduti escono dal conto (ME-02). */
function outside(state: State, product: CatalogId, at: 'supplier' | 'sold'): GoodsPlace {
  return {
    units: () => Number.MAX_SAFE_INTEGER,
    room: () => Number.MAX_SAFE_INTEGER,
    add: (units) => { if (at === 'supplier') countOf(state, product).bought -= units; else countOf(state, product).sold += units },
    show: NO_SHOW,
  }
}
/** Il conto di un prodotto, in ordine di `id`. Nasce la prima volta che lo si compra. */
function countOf(state: State, product: CatalogId): GoodsCount {
  const { goods } = state.history
  const at = goods.findIndex((count) => count.product >= product)
  if (at >= 0 && goods[at].product === product) return goods[at]
  const count = { product, bought: 0, sold: 0 }
  goods.splice(at < 0 ? goods.length : at, 0, count)
  return count
}

function stacks(goods: Stack[], product: CatalogId, show: GoodsPlace['show']): GoodsPlace {
  const find = (): Stack | undefined => goods.find((stack) => stack.product === product)
  return {
    units: () => find()?.units ?? 0,
    room: () => Number.MAX_SAFE_INTEGER,
    add: (units) => {
      const stack = find()
      if (!stack) goods.push({ product, units })
      else if (stack.units + units === 0) goods.splice(goods.indexOf(stack), 1)
      else stack.units += units
    },
    show,
  }
}
function hands(state: State, product: CatalogId, person: PersonState, at: 'carried' | 'withCustomer'): GoodsPlace {
  if ((person.kind === 'customer') !== (at === 'withCustomer')) throw new Error(`merce: la persona ${person.id} è «${person.kind}», e la merce sarebbe ${at}`)
  const before = walkersOf(person)
  return stacks(person.goods, product, () => {
    tell(state, { is: 'hands', at: state.now, who: beside(state).people.of(person.id), holds: holdingOf(person) })
    // con la merce in mano gli ingressi sono chiusi (CO-12): se stava camminando, la strada disegnata può essere un'altra
    if (person.goal !== null && walkersOf(person) !== before) tellRoad(state, person)
  })
}

/** Uno dei sei posti dello scarico: un prodotto solo, al massimo i pezzi di un collo (ME-43). */
function dockSpot(state: State, product: CatalogId, crate: number): GoodsPlace {
  const { dock } = state
  if (dock[crate] === undefined) throw new Error(`merce: lo scarico non ha il posto ${crate}`)
  const others = (): boolean => dock[crate] !== null && dock[crate].product !== product
  const units = (): number => (others() ? 0 : dock[crate]?.units ?? 0)
  return {
    units,
    room: () => (others() ? 0 : getProduct(product).crate - units()),
    add: (more) => { const left = units() + more; dock[crate] = left === 0 ? null : { product, units: left } },
    show: (by) => tell(state, {
      is: 'dock', at: state.now, crates: dock.map((spot) => spot && { ...spot }), ...(by === undefined ? {} : { by: beside(state).people.of(by) }),
    }),
  }
}

/** Un ripiano in sala, o un modulo in magazzino. Tiene pezzi di un prodotto solo; vuoto, resta del prodotto del cartellino (ME-49). */
function shelf(state: State, product: CatalogId, furniture: FurnitureState, where: { readonly at: 'inStockroom' | 'onShelf'; readonly shelf: number }): GoodsPlace {
  const model = getFurniture(furniture.model)
  const spot: ShelfState | undefined = furniture.shelves[where.shelf - 1]
  if (!spot || isStorage(model) !== (where.at === 'inStockroom')) throw new Error(`merce: ${furniture.model} ${furniture.id} non ha il ripiano ${where.shelf}, ${where.at}`)
  return {
    units: () => (spot.product === product ? spot.units : 0),
    room: () => (spot.units > 0 && spot.product !== product ? 0 : holds(model, getProduct(product)) - spot.units),
    add: (units) => { spot.units += units; spot.product = spot.units === 0 ? null : product },
    show: (by) => {
      const side = beside(state)
      tell(state, {
        is: 'shelf', at: state.now, furniture: side.furniture.of(furniture.id), shelf: where.shelf, ...shelfLook(spot),
        ...(by === undefined ? {} : { by: side.people.of(by) }),
      })
    },
  }
}
