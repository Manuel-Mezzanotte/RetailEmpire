// I ripiani in sala visti da chi li riempie, e i posti da cui si prende: quale viene prima (ME-56, ME-57). Si guarda e basta.
import { getFurniture, getGoods, holds } from '../../catalog'
import type { CatalogId, Id } from '../../shared/basics'
import { cellsBySpot, cellsForShelf } from '../plan/access'
import { planOf, type Plan, type Walkers } from '../plan/plan'
import { roadsTo, stepsFrom } from '../plan/roads'
import type { FurnitureState, Part, State, Stay } from '../state'
import { roomFor, unitsFree, type Reserves } from './reserved'
import { isStorage, racksOf, rowOf } from './storage'

/** Un ripiano in sala con un cartellino. */
export interface Labelled {
  readonly place: Stay; readonly furniture: FurnitureState; readonly shelf: number
  readonly label: CatalogId; readonly product: CatalogId | null; readonly units: number
}
/** Da dove si parte, e che strade si possono fare. */
export interface Start { readonly cell: number; readonly walkers: Walkers }

/** Quelli di un arredo pronto, o solo quelli dati. */
export function labelledIn(furniture: FurnitureState, only: readonly number[] | null = null): readonly Labelled[] {
  if (furniture.state !== 'ready' || isStorage(getFurniture(furniture.model))) return []
  return furniture.shelves.flatMap(({ label, product, units }, index) => {
    const shelf = index + 1
    return label === null || (only && !only.includes(shelf)) ? [] : [{ place: { at: 'onShelf', furniture: furniture.id, shelf }, furniture, shelf, label, product, units }]
  })
}
/** Tutti quelli di un prodotto. */
export const labelledFor = ({ furniture }: State, product: CatalogId): readonly Labelled[] =>
  furniture.flatMap((piece) => labelledIn(piece)).filter(({ label }) => label === product)

/** Se ci sono ancora i pezzi di un altro prodotto: prima di riempirlo si riportano indietro (ME-50). */
export const isOld = ({ label, product }: Labelled): boolean => product !== null && product !== label
/** Se gli manca qualcosa. */
export const isOpen = (state: State, shelf: Labelled, reserves: Reserves): boolean => isOld(shelf) || roomFor(state, shelf.place, shelf.label, reserves) > 0

/** Più lontano di tutto: lì non si arriva. */
const NO_WAY = Number.MAX_SAFE_INTEGER
/** Dov'è un ripiano, per chi parte. */
interface Reach { readonly steps: number; readonly id: Id; readonly row: number; readonly shelf: number }
const reachOf = (state: State, furniture: FurnitureState, shelf: number, from: Start): Reach =>
  ({ steps: stepsToShelf(state, furniture, shelf, from), id: furniture.id, row: rowOf(getFurniture(furniture.model), shelf), shelf })
/** Il più vicino, poi quello più in alto e più a sinistra. Fra due arredi ugualmente vicini si fa prima tutto quello comprato prima. */
const nearest = (a: Reach, b: Reach): number => a.steps - b.steps || a.id - b.id || a.row - b.row || a.shelf - b.shelf

/** Un ripiano di un arredo, contato da 1. */
export interface Spot { readonly furniture: FurnitureState; readonly shelf: number }
/** Il più vicino per chi parte da lì; a parità il primo dato. `null` se non ce n'è nessuno a cui si arriva. */
export function closest<One extends Spot>(state: State, spots: readonly One[], from: Start): One | null {
  let best: { readonly spot: One; readonly reach: Reach } | null = null
  for (const spot of spots) {
    const reach = reachOf(state, spot.furniture, spot.shelf, from)
    if (reach.steps < NO_WAY && (!best || nearest(reach, best.reach) < 0)) best = { spot, reach }
  }
  return best?.spot ?? null
}

/** In che ordine si riempiono (ME-57): il più vuoto in proporzione, contando i pezzi che ha, di qualunque prodotto siano; a parità il più vicino. */
export const byNeed = (state: State, shelves: readonly Labelled[], from: Start): readonly Labelled[] =>
  shelves.map((one) => ({ one, most: holds(getFurniture(one.furniture.model), getGoods(one.product ?? one.label)), reach: reachOf(state, one.furniture, one.shelf, from) }))
    .sort((a, b) => a.one.units * b.most - b.one.units * a.most || nearest(a.reach, b.reach)).map(({ one }) => one)

/** Dei pezzi che si possono portare via da un ripiano in sala, qualunque cartellino abbia. */
export interface Filled extends Part { readonly product: CatalogId }
/** Quelli dei ripiani dati, senza ciò che è promesso ad altri (ME-06), dal più vicino. */
export const filledIn = (state: State, furniture: FurnitureState, only: readonly number[], reserves: Reserves, from: Start): readonly Filled[] =>
  furniture.shelves.flatMap(({ product }, index) => {
    const shelf = index + 1, place = { at: 'onShelf', furniture: furniture.id, shelf } as const, units = product === null ? 0 : unitsFree(state, place, product, reserves)
    return product === null || units <= 0 || !only.includes(shelf) ? [] : [{ one: { place, product, units }, reach: reachOf(state, furniture, shelf, from) }]
  }).sort((a, b) => nearest(a.reach, b.reach)).map(({ one }) => one)
/**
 * Quante caselle a piedi fino a un ripiano, o a un modulo. Uno a cui non si arriva è il più lontano di tutti. La strada è lunga uguale nei
 * due versi: basta una mappa sola, quella che parte da chi chiede.
 */
function stepsToShelf(state: State, furniture: FurnitureState, shelf: number, from: Start): number {
  return stepsTo(planOf(state), cellsForShelf(planOf(state), furniture, shelf, from.walkers), from)
}
function stepsTo(plan: Plan, cells: readonly number[], { cell, walkers }: Start): number {
  const map = roadsTo(plan, [cell], walkers)
  return Math.min(NO_WAY, ...cells.map((beside) => stepsFrom(map, beside) ?? NO_WAY))
}

/**
 * Da dove si prende un prodotto, e quanti pezzi se ne possono ancora prendere (ME-56). Prima lo scarico, poi il magazzino, dove vengono
 * prima i moduli che ora sono di un altro prodotto. In tutti e due si comincia dal posto con meno pezzi, a parità dal più vicino.
 */
export function sourcesOf(state: State, product: CatalogId, reserves: Reserves, from: Start): readonly Part[] {
  const free = (place: Stay): Part => ({ place, units: unitsFree(state, place, product, reserves) }), hasSome = ({ units }: Part): boolean => units > 0
  const dock = state.dock.map((_, crate) => ({ part: free({ at: 'atDock', crate }), crate })).filter(({ part }) => hasSome(part))
    .map(({ part, crate }) => ({ part, steps: stepsTo(planOf(state), cellsBySpot(planOf(state), crate), from) })).sort((a, b) => a.part.units - b.part.units || a.steps - b.steps)
  const modules = racksOf(state).flatMap((furniture) => furniture.shelves.map(({ label }, index) => ({ furniture, shelf: index + 1, isOthers: label !== null && label !== product })))
    .flatMap(({ furniture, shelf, isOthers }) => {
      const part = free({ at: 'inStockroom', furniture: furniture.id, shelf })
      return hasSome(part) ? [{ part, isOthers, steps: stepsToShelf(state, furniture, shelf, from) }] : []
    })
    .sort((a, b) => Number(b.isOthers) - Number(a.isOthers) || a.part.units - b.part.units || a.steps - b.steps)
  return [...dock, ...modules].map(({ part }) => part)
}
