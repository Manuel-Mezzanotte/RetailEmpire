// Dove ci si ferma per usare un arredo, o per montarlo (PA-117). Restano da scegliere: la più vicina la dice una mappa delle strade con
// tutte queste mete. Le cose appese e appoggiate, che si usano da un altro posto (CO-46), arrivano con la fase 2.
import { getFurniture } from '../../catalog'
import type { CatalogId, Facing, Place } from '../../shared/basics'
import type { Sides } from '../../shared/catalog'
import { FACINGS, NOWHERE, cellBeside } from './cells'
import { canStand, footprint, noWall, type Plan, type Walkers } from './plan'

/** I lati da cui si usa, contati dal fronte: 0 davanti, 1 a destra di chi guarda verso il fronte, 2 dietro. */
const ACCESS: Readonly<Record<Sides, readonly number[]>> = { none: [], front: [0], back: [2], both: [0, 2], all: FACINGS }

interface Standing { readonly model: CatalogId; readonly place: Place }

/** Le caselle libere accanto a un arredo, dai lati dati, senza un muro in mezzo. In ordine di numero. */
function cellsBeside(plan: Plan, { model, place }: Standing, sides: readonly number[], walkers: Walkers): readonly number[] {
  const own = footprint(model, place)
  return own.flatMap((cell) => sides.flatMap((fromFront) => {
    const side = ((place.facing + fromFront) % FACINGS.length) as Facing
    const next = cellBeside(cell, side)
    return next !== NOWHERE && !own.includes(next) && noWall(plan, cell, side, walkers) && canStand(plan, next, walkers) ? [next] : []
  })).sort((a, b) => a - b)
}

/** Le caselle da cui si usa: quelle davanti ai suoi lati di accesso, che per i clienti e per la squadra possono essere diversi. */
export function cellsToUse(plan: Plan, furniture: Standing, walkers: Walkers): readonly number[] {
  const { customers, staff } = getFurniture(furniture.model)
  return cellsBeside(plan, furniture, ACCESS[walkers === 'customers' ? customers : staff], walkers)
}
/** Le caselle da cui si monta: tutte quelle accanto. */
export const cellsToBuild = (plan: Plan, furniture: Standing): readonly number[] => cellsBeside(plan, furniture, FACINGS, 'squad')
