// L'unico posto che muove la merce (docs/tecnica/regole.md, 6).
import { PAPER_BAGS, getFurniture, getGoods, holds } from '../../catalog'
import type { CatalogId, Id } from '../../shared/basics'
import { beside } from '../beside'
import { getById, type Carried, type FurnitureState, type GoodsCount, type PersonState, type ShelfState, type Stack, type State, type Stay } from '../state'
import { holdingOf, shelfLook } from '../view/looks'
import { tell } from '../view/news'
import { tellRoad, walkersOf } from '../walk/walk'
import { allowed } from './passages'
import { isStorage } from './storage'
import { closeExtra, crateLooks, openExtra } from './last-bags'
import { samePlace, stayOf } from './stay'

/** Dov'è un pezzo: fermo in un posto, con qualcuno, in viaggio, o a uno dei due capi. */
export type Where = Stay | Readonly<{ at: 'supplier' } | { at: 'sold' } | { at: 'inTransit'; delivery: Id } | { at: 'carried' | 'withCustomer'; person: Id }>
export interface Move<To extends Where = Where> { readonly product: CatalogId; readonly units: number; readonly from: Where; readonly to: To; readonly by?: Id }

/** Sposta dei pezzi da un posto a un altro, tutti insieme: alla fine del gesto (ME-04). Se qualcosa non torna, è un difetto e ci si ferma. */
export function moveUnits(state: State, move: Move): void {
  const { product, units, from, to } = move
  const fail = (why: string): never => { throw new Error(`merce: ${units} × ${product} da ${from.at} a ${to.at}: ${why}`) }
  if (!Number.isSafeInteger(units) || units < 1) fail('quanti pezzi sono?')
  if (!allowed(from.at, to.at, product)) fail('ME-03 non lo permette')
  if (to.at === 'atDock' && product === PAPER_BAGS) openExtra(state, to.crate)
  const source = placeOf(state, product, from, to), target = placeOf(state, product, to, from)
  if (source.units() < units) fail(`lì ce ne sono ${source.units()}`)
  if (target.room() < units) fail(`c'è posto per ${target.room()}`)
  source.add(0 - units)
  target.add(units)
  // un pezzo in mano teneva occupato il posto da cui era partito (ME-07). E l'ultima busta che esce fa scendere quelle ferme sul camion (ME-35)
  if (from.at === 'atDock' || from.at === 'inStockroom' || from.at === 'carried' || product === PAPER_BAGS) beside(state).roomFreed = true
  closeExtra(state)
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

/** `other`: l'altro capo del passaggio. */
function placeOf(state: State, product: CatalogId, where: Where, other: Where): GoodsPlace {
  switch (where.at) {
    case 'supplier': case 'sold': return outside(state, product, where.at)
    case 'inTransit': return stacks(getById(state.deliveries, where.delivery, 'la consegna').goods, product, NO_SHOW)
    case 'atDock': return dockSpot(state, product, where.crate)
    case 'inStockroom': case 'onShelf': return shelf(state, product, getById(state.furniture, where.furniture, 'l’arredo'), where)
    case 'carried': case 'withCustomer': return hands(state, product, getById(state.people, where.person, 'la persona'), where.at, stayOf(other))
  }
}

/** Dal fornitore i pezzi nascono, e venduti escono dal conto (ME-02). */
function outside(state: State, product: CatalogId, at: 'supplier' | 'sold'): GoodsPlace {
  return {
    units: () => Number.MAX_SAFE_INTEGER,
    room: () => Number.MAX_SAFE_INTEGER,
    add: (units) => {
      const count = countOf(state, product)
      if (at === 'supplier') { count.bought -= units; return }
      count.sold += units
      count.today += units
    },
    show: NO_SHOW,
  }
}
/** Il conto di un prodotto, in ordine di `id`. Nasce la prima volta che lo si compra. */
export function countOf(state: State, product: CatalogId): GoodsCount {
  const { goods } = state.history
  const at = goods.findIndex((count) => count.product >= product)
  if (at >= 0 && goods[at].product === product) return goods[at]
  const count = { product, bought: 0, sold: 0, today: 0, billed: 0 }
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
/** Ciò che una persona ha con sé. `other`: il posto da cui prende i pezzi, o in cui li posa. */
function hands(state: State, product: CatalogId, person: PersonState, at: 'carried' | 'withCustomer', other: Stay | null): GoodsPlace {
  if ((person.kind === 'customer') !== (at === 'withCustomer')) throw new Error(`merce: la persona ${person.id} è «${person.kind}», e la merce sarebbe ${at}`)
  const { goods } = person, before = walkersOf(person)
  return {
    units: () => unitsOf(goods, product),
    room: () => Number.MAX_SAFE_INTEGER,
    add: (units) => { if (units > 0) pickUp(goods, product, units, at === 'carried' ? other : null); else putDown(goods, product, 0 - units, other) },
    show: () => {
      tell(state, { is: 'hands', at: state.now, who: beside(state).people.of(person.id), holds: holdingOf(person) })
      // con la merce in mano gli ingressi sono chiusi (CO-12): se stava camminando, la strada disegnata può essere un'altra
      if (person.goal !== null && walkersOf(person) !== before) tellRoad(state, person)
    },
  }
}
/** Quanti pezzi di un prodotto ha con sé una persona. */
export const unitsOf = (goods: readonly Stack[], product: CatalogId): number => goods.reduce((sum, stack) => (stack.product === product ? sum + stack.units : sum), 0)
/** Una voce per ogni prodotto e per ogni posto da cui viene. */
export function pickUp(goods: Carried[], product: CatalogId, units: number, home: Stay | null): void {
  const same = goods.find((stack) => stack.product === product && samePlace(stack.home, home))
  if (same) same.units += units
  else goods.push({ product, units, home })
}
/** Posa prima i pezzi che erano partiti proprio da lì, poi quelli presi prima. */
function putDown(goods: Carried[], product: CatalogId, units: number, to: Stay | null): void {
  const own = goods.filter((stack) => stack.product === product), isHome = ({ home }: Carried): boolean => to !== null && samePlace(home, to)
  let left = units
  for (const stack of [...own.filter(isHome), ...own.filter((one) => !isHome(one))]) {
    const some = Math.min(stack.units, left)
    stack.units -= some
    left -= some
    if (stack.units === 0) goods.splice(goods.indexOf(stack), 1)
  }
}

/** Uno dei posti dello scarico: un prodotto solo, al massimo i pezzi di un collo (ME-43). */
function dockSpot(state: State, product: CatalogId, crate: number): GoodsPlace {
  const { dock } = state
  if (dock[crate] === undefined) throw new Error(`merce: lo scarico non ha il posto ${crate}`)
  const others = (): boolean => dock[crate] !== null && dock[crate].product !== product
  const units = (): number => (others() ? 0 : dock[crate]?.units ?? 0)
  return {
    units,
    room: () => (others() ? 0 : getGoods(product).crate - units()),
    add: (more) => { const left = units() + more; dock[crate] = left === 0 ? null : { product, units: left } },
    show: (by) => tell(state, {
      is: 'dock', at: state.now, crates: crateLooks(state), ...(by === undefined ? {} : { by: beside(state).people.of(by) }),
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
    room: () => (spot.units > 0 && spot.product !== product ? 0 : holds(model, getGoods(product)) - spot.units),
    add: (units) => {
      // un ripiano che si svuota, o che ha di nuovo merce, si vede subito (AS-103)
      if (where.at === 'onShelf' && (spot.units === 0 || spot.units + units === 0)) beside(state).watchNow = true
      spot.units += units
      spot.product = spot.units === 0 ? null : product
    },
    show: (by) => {
      const side = beside(state)
      tell(state, {
        is: 'shelf', at: state.now, furniture: side.furniture.of(furniture.id), shelf: where.shelf, ...shelfLook(spot),
        ...(by === undefined ? {} : { by: side.people.of(by) }),
      })
    },
  }
}
