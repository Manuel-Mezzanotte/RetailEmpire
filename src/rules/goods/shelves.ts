// I ripiani in sala visti da chi li riempie, e i posti da cui si prende: quale viene prima (ME-56, ME-57). Si guarda e basta.
import { getFurniture, getGoods, holds } from '../../catalog'
import type { CatalogId } from '../../shared/basics'
import { cellsForShelf } from '../plan/access'
import { planOf, type Walkers } from '../plan/plan'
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

/**
 * In che ordine si riempiono (ME-57): il più vuoto in proporzione, contando i pezzi che ha, di qualunque prodotto siano; a parità il più
 * vicino a chi parte, poi quello più in alto e più a sinistra. Fra due arredi ugualmente vicini si fa prima tutto quello comprato prima.
 */
export function byNeed(state: State, shelves: readonly Labelled[], from: Start): readonly Labelled[] {
  const ranked = shelves.map((one) => {
    const { furniture, shelf, label, product, units } = one, model = getFurniture(furniture.model)
    return { one, units, most: holds(model, getGoods(product ?? label)), steps: stepsToShelf(state, furniture, shelf, from), row: rowOf(model, shelf) }
  })
  return ranked.sort((a, b) => a.units * b.most - b.units * a.most || a.steps - b.steps || a.one.furniture.id - b.one.furniture.id || a.row - b.row || a.one.shelf - b.one.shelf)
    .map(({ one }) => one)
}
/** Dei pezzi che si possono portare via da un ripiano in sala, qualunque cartellino abbia. */
export interface Filled extends Part { readonly product: CatalogId }
/** Quelli dei ripiani dati, senza ciò che è promesso ad altri (ME-06): dal più vicino a chi parte, poi dal più in alto e più a sinistra. */
export function filledIn(state: State, furniture: FurnitureState, only: readonly number[], reserves: Reserves, from: Start): readonly Filled[] {
  const model = getFurniture(furniture.model)
  return furniture.shelves.flatMap(({ product }, index) => {
    const shelf = index + 1, place = { at: 'onShelf', furniture: furniture.id, shelf } as const, units = product === null ? 0 : unitsFree(state, place, product, reserves)
    return product === null || units <= 0 || !only.includes(shelf) ? [] : [{ one: { place, product, units }, shelf, steps: stepsToShelf(state, furniture, shelf, from), row: rowOf(model, shelf) }]
  }).sort((a, b) => a.steps - b.steps || a.row - b.row || a.shelf - b.shelf).map(({ one }) => one)
}
/**
 * Quante caselle a piedi fino a un ripiano, o a un modulo. Uno a cui non si arriva è il più lontano di tutti. La strada è lunga uguale nei
 * due versi: basta una mappa sola, quella che parte da chi chiede.
 */
function stepsToShelf(state: State, furniture: FurnitureState, shelf: number, { cell, walkers }: Start): number {
  const plan = planOf(state), map = roadsTo(plan, [cell], walkers)
  return Math.min(Number.MAX_SAFE_INTEGER, ...cellsForShelf(plan, furniture, shelf, walkers).map((beside) => stepsFrom(map, beside) ?? Number.MAX_SAFE_INTEGER))
}

/**
 * Da dove si prende un prodotto, e quanti pezzi se ne possono ancora prendere (ME-56). Prima lo scarico, poi il magazzino, dove vengono
 * prima i moduli che ora sono di un altro prodotto. In tutti e due si comincia dal posto con meno pezzi, a parità dal più vicino: ai sei
 * posti dello scarico si arriva dalla stessa casella, quindi fra loro conta il numero.
 */
export function sourcesOf(state: State, product: CatalogId, reserves: Reserves, from: Start): readonly Part[] {
  const free = (place: Stay): Part => ({ place, units: unitsFree(state, place, product, reserves) }), hasSome = ({ units }: Part): boolean => units > 0
  const dock = state.dock.map((_, crate) => free({ at: 'atDock', crate })).filter(hasSome).sort((a, b) => a.units - b.units)
  const modules = racksOf(state).flatMap((furniture) => furniture.shelves.map(({ label }, index) => ({ furniture, shelf: index + 1, isOthers: label !== null && label !== product })))
    .flatMap(({ furniture, shelf, isOthers }) => {
      const part = free({ at: 'inStockroom', furniture: furniture.id, shelf })
      return hasSome(part) ? [{ part, isOthers, steps: stepsToShelf(state, furniture, shelf, from) }] : []
    })
    .sort((a, b) => Number(b.isOthers) - Number(a.isOthers) || a.part.units - b.part.units || a.steps - b.steps)
  return [...dock, ...modules.map(({ part }) => part)]
}
