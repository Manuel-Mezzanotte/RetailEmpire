// Dove ci si ferma per usare un arredo, o per montarlo (PA-117). Restano da scegliere: la più vicina la dice una mappa delle strade con
// tutte queste mete. Le cose appese e appoggiate, che si usano da un altro posto (CO-46), arrivano con la fase 2.
import { getFurniture } from '../../catalog'
import type { CatalogId, Facing, Place } from '../../shared/basics'
import type { Sides } from '../../shared/catalog'
import { FACINGS, NOWHERE, cellBeside } from './cells'
import { canStand, footprint, noWall, type Floor, type Walkers } from './plan'

/** I lati da cui si usa, contati dal fronte: 0 davanti, 1 a destra di chi guarda verso il fronte, 2 dietro. */
const ACCESS: Readonly<Record<Sides, readonly number[]>> = { none: [], front: [0], back: [2], both: [0, 2], all: FACINGS }

export interface Standing { readonly model: CatalogId; readonly place: Place }

/** Da che lati si usa, per i clienti e per la squadra: possono essere diversi (CO-46). */
export function sidesFor(model: CatalogId, walkers: Walkers): Sides {
  const { customers, staff } = getFurniture(model)
  return walkers === 'customers' ? customers : staff
}

/**
 * Se i suoi lati di accesso sono liberi per tutta la larghezza, senza un muro in mezzo; con `reached`, anche raggiungibili. Se si usa da
 * tutti i lati ne basta uno (CO-47).
 */
export function canUse(plan: Floor, { model, place }: Standing, walkers: Walkers, reached: Uint8Array | null = null): boolean {
  const access = sidesFor(model, walkers), own = footprint(model, place)
  const free = (fromFront: number): boolean => {
    const side = ((place.facing + fromFront) % FACINGS.length) as Facing
    return own.every((cell) => {
      const next = cellBeside(cell, side)
      return own.includes(next) || (next !== NOWHERE && noWall(plan, cell, side, walkers) && canStand(plan, next, walkers) && (!reached || reached[next] === 1))
    })
  }
  return access === 'all' ? ACCESS.all.some(free) : ACCESS[access].every(free)
}

/** Le caselle libere accanto a un arredo, dai lati dati, senza un muro in mezzo. In ordine di numero. */
function cellsBeside(plan: Floor, { model, place }: Standing, sides: readonly number[], walkers: Walkers): readonly number[] {
  const own = footprint(model, place)
  return own.flatMap((cell) => sides.flatMap((fromFront) => {
    const side = ((place.facing + fromFront) % FACINGS.length) as Facing
    const next = cellBeside(cell, side)
    return next !== NOWHERE && !own.includes(next) && noWall(plan, cell, side, walkers) && canStand(plan, next, walkers) ? [next] : []
  })).sort((a, b) => a - b)
}

/** Le caselle da cui si usa: quelle davanti ai suoi lati di accesso. */
export const cellsToUse = (plan: Floor, furniture: Standing, walkers: Walkers): readonly number[] =>
  cellsBeside(plan, furniture, ACCESS[sidesFor(furniture.model, walkers)], walkers)
/** Tutte quelle accanto. */
export const cellsAround = (plan: Floor, furniture: Standing, walkers: Walkers): readonly number[] => cellsBeside(plan, furniture, FACINGS, walkers)
/** Le caselle da cui si monta. */
export const cellsToBuild = (plan: Floor, furniture: Standing): readonly number[] => cellsAround(plan, furniture, 'squad')
