// La merce che non è in sala: dove sta, dove finisce quella che entra, da dove si prende. Prima i moduli del magazzino, poi i sei posti
// dello scarico (ME-36, ME-40, ME-43). Si lavora su una copia, così lo stesso conto serve anche a dire prima che cosa ci starebbe.
import { PRODUCTS, SUPPLIES, fits, getFurniture, getGoods } from '../../catalog'
import type { CatalogId, Slot, Time } from '../../shared/basics'
import type { FurnitureModel, ProductModel } from '../../shared/catalog'
import type { DockCrate } from '../../shared/frame'
import type { Reserve, Worth } from '../../shared/pages/stock'
import type { SpaceLeft } from '../../shared/pages/stockroom'
import { holdsOf, isRack, labelOf, type FakeShop } from './shop'

/** Un posto della merce: uno dei sei dello scarico, o un ripiano di un arredo. */
export type Where = { readonly dock: number } | { readonly slot: Slot; readonly shelf: number }
/** Dove sono andati dei pezzi. `left`: quelli rimasti senza un posto. `first`: il primo posto usato, quello a cui li si porta. */
export interface Stowed { readonly stockroom: number; readonly dock: number; readonly left: number; readonly first: Where | null }

interface Module {
  readonly slot: Slot; readonly model: CatalogId; readonly shelf: number; readonly label: CatalogId | null
  product: CatalogId | null; units: number
}

/** I moduli da quello che si riempie per primo: il più in basso, poi il più a sinistra (ME-40). I loro numeri scendono, colonna per colonna. */
function fillOrder({ shelves, width }: FurnitureModel): number[] {
  const columns = shelves % width === 0 ? width : 1, high = shelves / columns
  return Array.from({ length: shelves }, (_, turn) => (turn % columns) * high + high - Math.floor(turn / columns))
}

export class Stores {
  private constructor(readonly modules: readonly Module[], readonly dock: (DockCrate | null)[]) {}

  /** I posti come sono adesso; senza un arredo, se lo si sta vendendo. */
  static of(shop: FakeShop, without?: Slot): Stores {
    const racks = [...shop.pieces.values()].filter(({ slot, look }) => slot !== without && look.state === 'ready' && isRack(look.model))
    return new Stores(racks.flatMap(({ slot, look: { model, shelves } }) => fillOrder(getFurniture(model)).map((shelf) => {
      const { product, units } = shelves[shelf - 1]
      return { slot, model, shelf, label: labelOf(shelves[shelf - 1]), product: units ? product : null, units }
    })), [...shop.dock])
  }
  /** …e come se la merce in viaggio fosse già arrivata: i suoi posti non sono più liberi (ME-31, ME-33). */
  static later(shop: FakeShop): Stores {
    const stores = Stores.of(shop)
    for (const { goods } of shop.deliveries) for (const { product, units } of goods) stores.put(product, units)
    return stores
  }
  copy(): Stores { return new Stores(this.modules.map((module) => ({ ...module })), [...this.dock]) }
  /** Come sarebbero con un altro cartellino su quei moduli. */
  relabel(slot: Slot, shelves: readonly number[], label: CatalogId | null): Stores {
    return new Stores(this.modules.map((module) => (module.slot === slot && shelves.includes(module.shelf) ? { ...module, label } : { ...module })), [...this.dock])
  }

  /** Trova un posto a dei pezzi: moduli del prodotto, moduli liberi che ne hanno già, moduli liberi e vuoti, poi lo scarico (ME-40). */
  put(product: CatalogId, units: number): Stowed {
    const goods = getGoods(product), { crate } = goods
    const turn = ({ label, units: here }: Module): number => (label === product ? 0 : here > 0 ? 1 : 2)
    let left = units, first: Where | null = null
    // in un modulo appena assegnato può esserci ancora la merce di prima: finché resta lì, di quella nuova non ne entra (ME-42)
    const open = this.modules.filter((one) => (one.label === product || one.label === null) && (one.units === 0 || one.product === product) && fits(getFurniture(one.model), goods))
    for (const one of open.toSorted((a, b) => turn(a) - turn(b))) {
      const moved = Math.min(left, holdsOf(getFurniture(one.model), product) - one.units)
      if (moved <= 0) continue
      Object.assign(one, { product, units: one.units + moved })
      first ??= { slot: one.slot, shelf: one.shelf }
      left -= moved
    }
    const stockroom = units - left
    // i pezzi sfusi dello stesso prodotto si riuniscono: prima i colli già cominciati, poi i posti vuoti
    const places = [...this.dock.keys()]
    for (const place of [...places.filter((one) => this.dock[one]?.product === product), ...places.filter((one) => !this.dock[one])]) {
      const here = this.dock[place]?.units ?? 0, moved = Math.min(left, crate - here)
      if (moved <= 0) continue
      this.dock[place] = { product, units: here + moved }
      first ??= { dock: place }
      left -= moved
    }
    return { stockroom, dock: units - stockroom - left, left, first }
  }
  /** Quanti pezzi entrerebbero nei moduli. */
  roomInside(product: CatalogId, units: number): number { return this.copy().put(product, units).stockroom }
  /** L'ora della prima consegna che qui non ci starebbe tutta (ME-33); `null` se ci stanno. Non conta ciò che è già rimasto sul camion. */
  neededAt(shop: FakeShop): Time | null {
    const stores = this.copy()
    return shop.deliveries.find(({ goods, waits }) => goods.filter(({ product, units }) => stores.put(product, units).left > 0).length > 0 && !waits)?.arrives ?? null
  }
}

/** Quanto posto resta nei moduli, di quello che c'è in tutto. La merce in viaggio conta come già arrivata (ME-33). */
export function spaceLeft(shop: FakeShop): SpaceLeft {
  const { modules } = Stores.later(shop), space = modules.reduce((sum, { model }) => sum + getFurniture(model).space, 0)
  return { space, free: space - modules.reduce((sum, { product, units }) => sum + (product && units ? units * getGoods(product).size : 0), 0) }
}

/** Dove sono i pezzi di un prodotto (ME-09, ME-10), tranne quelli venduti. */
export type Whereabouts = Readonly<Record<'coming' | 'dock' | 'stockroom' | 'displayed' | 'carried' | 'withCustomers', number>>
const NOWHERE: Whereabouts = { coming: 0, dock: 0, stockroom: 0, displayed: 0, carried: 0, withCustomers: 0 }
/** Di ogni prodotto, contando una volta sola tutto ciò che c'è. */
export function everywhere(shop: FakeShop): (product: CatalogId) => Whereabouts {
  const found = new Map<CatalogId, Whereabouts>()
  const add = (where: keyof Whereabouts, all: Iterable<{ readonly product: CatalogId | null; readonly units: number } | null>): void => {
    for (const one of all) {
      if (!one?.product || !one.units) continue
      const before = found.get(one.product) ?? NOWHERE
      found.set(one.product, { ...before, [where]: before[where] + one.units })
    }
  }
  for (const { goods } of shop.deliveries) add('coming', goods)
  add('dock', shop.dock)
  for (const { look } of shop.pieces.values()) add(isRack(look.model) ? 'stockroom' : 'displayed', look.shelves)
  for (const { look, goods } of shop.people.values()) add(look.kind === 'owner' ? 'carried' : 'withCustomers', goods.map((product) => ({ product, units: 1 })))
  return (product) => found.get(product) ?? NOWHERE
}
export const whereIs = (shop: FakeShop, product: CatalogId): Whereabouts => everywhere(shop)(product)
const finishedDays = ({ day }: FakeShop): number => Math.min(7, day - 1)
const incomeOf = (shop: FakeShop, product: ProductModel): number => shop.soldInWeek(product.id) * product.price
/** Il denaro fermo in un prodotto, per quanti giorni basta e quanto si incassa al giorno (SO-32, SO-33). */
export function reserveOf(shop: FakeShop, product: CatalogId): Reserve {
  const { coming, dock, stockroom, displayed, carried, withCustomers } = whereIs(shop, product), { cost } = getGoods(product), sold = shop.soldInWeek(product), days = finishedDays(shop), model = PRODUCTS.find(({ id }) => id === product)
  return {
    worth: { shop: (displayed + withCustomers) * cost, back: (dock + stockroom + carried) * cost },
    days: sold === 0 ? null : Math.floor(((coming + dock + stockroom + displayed + carried + withCustomers) * days) / sold), income: model ? Math.round(incomeOf(shop, model) / Math.max(1, days)) : 0,
  }
}
/** Lo stesso di tutta la merce del negozio. */
export function reserveOfAll(shop: FakeShop): { readonly worth: Worth; readonly income: number } {
  const worths = [...PRODUCTS, ...SUPPLIES].map(({ id }) => reserveOf(shop, id).worth)
  return {
    worth: { shop: worths.reduce((sum, one) => sum + one.shop, 0), back: worths.reduce((sum, one) => sum + one.back, 0) },
    income: Math.round(PRODUCTS.reduce((sum, one) => sum + incomeOf(shop, one), 0) / Math.max(1, finishedDays(shop))),
  }
}
/** Quanti pezzi si possono ancora portare in sala: nel retro, o già in mano al proprietario. */
export function inBack(shop: FakeShop, product: CatalogId): number {
  const { dock, stockroom, carried } = whereIs(shop, product)
  return dock + stockroom + carried
}

/** Da dove si prende un prodotto (ME-56): prima lo scarico, poi il magazzino, e lì prima i moduli che ora sono di un altro; ogni volta dal posto con meno pezzi. */
export function sourceOf(shop: FakeShop, product: CatalogId): Where | null {
  const crates = shop.dock.flatMap((crate, dock) => (crate?.product === product ? [{ dock, units: crate.units }] : [])).toSorted((a, b) => a.units - b.units)
  if (crates.length) return { dock: crates[0].dock }
  const modules = Stores.of(shop).modules.filter((module) => module.product === product && module.units > 0)
    .toSorted((a, b) => Number(a.label === product) - Number(b.label === product) || a.units - b.units)
  return modules.length ? { slot: modules[0].slot, shelf: modules[0].shelf } : null
}
