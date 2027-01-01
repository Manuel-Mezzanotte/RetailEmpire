// Dove finisce la merce che entra in magazzino, e quella che resta allo scarico (ME-40, ME-43). Guarda e basta: a muoverla è chi lo chiede.
import { getFurniture, getGoods, holds, misfit } from '../../catalog'
import type { CatalogId, Id } from '../../shared/basics'
import type { FurnitureState, Stack, State, Stay } from '../state'
import type { Move, Where } from './move'
import { reservesOf, type Asking, type Reserves } from './reserved'
import { keyOf } from './stay'
import { fillOrder, racksOf } from './storage'

/** Dei pezzi da sistemare, e dove sono adesso. */
export interface Load extends Stack { readonly from: Where }
export interface Stowing {
  readonly moves: readonly Move<Stay>[]
  /** Quanti pezzi non hanno trovato posto da nessuna parte. */
  readonly left: number
}

/** Un modulo, o un posto dello scarico, mentre si riempie. `space` dice quanti pezzi ne terrebbe da vuoto. */
export interface Spot {
  readonly to: Stay; readonly stockroom: boolean; readonly label: CatalogId | null
  product: CatalogId | null; units: number
  readonly space: (product: CatalogId) => number
}
/** Tutti i posti del retro, com'è adesso. È una copia: riempirla non sposta niente, e si può riempire più volte (ME-31). */
export type Board = readonly Spot[]

/** Dove andrebbero dei pezzi che entrano adesso. */
export const stow = (state: State, loads: readonly Load[]): Stowing => settle(boardOf(state), loads)

/** Un posto riservato vale come pieno (ME-06, ME-07). `leaving`: l'arredo che si sta vendendo, senza i suoi moduli. `asking`: chi sta decidendo dove va ciò che porta (reserved.ts). */
export function boardOf(state: State, leaving: Id | null = null, asking: Asking | null = null): Board {
  const reserves = reservesOf(state, asking, leaving)
  return [...modules(state, leaving), ...dockSpots(state)].map((spot) => withReserves(spot, reserves))
}
function withReserves(spot: Spot, reserves: Reserves): Spot {
  const reserved = reserves.get(keyOf(spot.to))
  return reserved ? { ...spot, product: spot.product ?? reserved.product, units: spot.units + reserved.room } : spot
}

/** Una copia del quadro, con un altro cartellino su dei moduli. */
export const relabelled = (board: Board, furniture: Id, shelves: readonly number[], label: CatalogId | null): Board =>
  board.map((spot) => ({ ...spot, label: spot.to.at === 'inStockroom' && spot.to.furniture === furniture && shelves.includes(spot.to.shelf) ? label : spot.label }))

/** Riempie i posti con dei pezzi che entrano insieme. Un collo si divide fra più moduli, se serve (ME-41). */
export const settle = (board: Board, loads: readonly Load[]): Stowing => settling(board)(loads)
/**
 * Lo stesso, per più carichi uno dopo l'altro sullo stesso quadro. I posti si dividono per cartellino una volta sola: con cento scaffali e
 * dieci consegne cercarli da capo per ogni prodotto era quasi tutto il tempo di «Magazzino».
 */
export function settling(board: Board): (loads: readonly Load[]) => Stowing {
  const labelled = new Map<CatalogId, Spot[]>(), free: Spot[] = [], dock: Spot[] = []
  for (const spot of board) {
    const { stockroom, label } = spot, own = stockroom && label !== null ? labelled.get(label) : stockroom ? free : dock
    if (own) own.push(spot)
    else if (label !== null) labelled.set(label, [spot])
  }
  /** ME-40: prima i moduli assegnati a lui, poi quelli liberi che ne hanno già, poi quelli liberi e vuoti; alla fine lo scarico. */
  const choiceFor = (product: CatalogId): readonly Spot[] =>
    [...labelled.get(product) ?? [], ...[free, dock].flatMap((spots) => [...spots.filter((spot) => spot.product === product), ...spots.filter((spot) => spot.product === null)])]
  return (loads) => {
    const moves: Move<Stay>[] = []
    let left = 0
    // un prodotto alla volta, nell'ordine in cui si incontrano
    for (const product of new Set(loads.map((load) => load.product))) {
      const choice = choiceFor(product)
      for (const load of loads) if (load.product === product) {
        let units = load.units
        for (const spot of choice) {
          if (units === 0) break
          const taken = Math.min(units, roomIn(spot, product))
          if (taken <= 0) continue
          moves.push({ product, units: taken, from: load.from, to: spot.to })
          spot.product = product
          spot.units += taken
          units -= taken
        }
        left += units
      }
    }
    return { moves, left }
  }
}

/** In un modulo appena assegnato può esserci ancora la merce di prima: finché resta lì, di quella nuova non ne entra (ME-42). */
const roomIn = ({ product: held, units, space }: Spot, product: CatalogId): number => (held !== null && held !== product ? 0 : space(product) - units)

/** I moduli pronti, dall'arredo comprato prima. */
const modules = (state: State, leaving: Id | null): readonly Spot[] =>
  racksOf(state).filter(({ id }) => id !== leaving).flatMap(modulesOf)
function modulesOf({ id, model, shelves }: FurnitureState): readonly Spot[] {
  const entry = getFurniture(model)
  const space = (product: CatalogId): number => (misfit(entry, getGoods(product)) ? 0 : holds(entry, getGoods(product)))
  return fillOrder(entry).map((shelf) => {
    const { label, product, units } = shelves[shelf - 1]
    return { to: { at: 'inStockroom', furniture: id, shelf }, stockroom: true, label, product, units, space }
  })
}
/** I sei posti dello scarico: i pezzi sfusi dello stesso prodotto si riuniscono, al massimo quelli di un collo (ME-43). Il settimo non è un posto libero: è solo del suo collo (ME-113). */
const dockSpots = ({ dock, plan }: State): readonly Spot[] => dock.slice(0, plan.crates.length).map((spot, crate) => ({
  to: { at: 'atDock', crate }, stockroom: false, label: null, product: spot?.product ?? null, units: spot?.units ?? 0, space: (product) => getGoods(product).crate,
}))
