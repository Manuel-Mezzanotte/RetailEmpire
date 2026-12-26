// Da dove si usa un arredo, e da dove si monta (CO-46, CO-47, PA-117). Fra più caselle si sceglie la più vicina: lo dice una mappa delle
// strade con tutte queste mete. Le cose appoggiate, che si usano dai lati dell'arredo che le regge, arrivano con la fase 2.
import { getFurniture } from '../../catalog'
import type { CatalogId, Facing, Place } from '../../shared/basics'
import type { Sides } from '../../shared/catalog'
import type { Reasons } from '../../shared/reasons'
import { FACINGS, NOWHERE, cellBeside, opposite } from './cells'
import { canStand, footprint, noWall, type Floor, type Walkers } from './plan'

/** I lati da cui si usa, contati dal fronte: 0 davanti, 1 a destra di chi guarda verso il fronte, 2 dietro. */
const ACCESS: Readonly<Record<Sides, readonly number[]>> = { none: [], front: [0], back: [2], both: [0, 2], all: FACINGS }

export interface Standing { readonly model: CatalogId; readonly place: Place }

/** Da che lati si usa: per i clienti e per la squadra possono essere diversi (CO-46). */
function sidesFor(model: CatalogId, walkers: Walkers): Sides {
  const { customers, staff } = getFurniture(model)
  return walkers === 'customers' ? customers : staff
}

/**
 * La fila di caselle davanti a un lato, per tutta la sua larghezza: `null` dove non ci si può mettere, per un muro in mezzo o perché la
 * casella non è libera. Di una cosa appesa conta la casella sotto.
 */
function rowBeside(plan: Floor, { model, place }: Standing, fromFront: number, walkers: Walkers): readonly (number | null)[] {
  const own = footprint(model, place), free = (cell: number): number | null => (cell !== NOWHERE && canStand(plan, cell, walkers) ? cell : null)
  if (getFurniture(model).stands === 'wall') return own.map(free)
  const side = ((place.facing + fromFront) % FACINGS.length) as Facing
  return own.filter((cell) => !own.includes(cellBeside(cell, side))).map((cell) => (noWall(plan, cell, side, walkers) ? free(cellBeside(cell, side)) : null))
}

export type ClosedSide = Reasons['place.noFront']['side']
/**
 * Il primo dei suoi lati di accesso che non è libero per tutta la larghezza o, con `reached`, che non si raggiunge; `null` se si può usare.
 * A chi si usa da tutti i lati ne basta uno (CO-47).
 */
export function closedSide(plan: Floor, piece: Standing, walkers: Walkers, reached: Uint8Array | null = null): ClosedSide | null {
  const access = sidesFor(piece.model, walkers)
  const isOpen = (fromFront: number): boolean => rowBeside(plan, piece, fromFront, walkers).every((cell) => cell !== null && (!reached || reached[cell] === 1))
  if (access === 'all') return ACCESS.all.some(isOpen) ? null : 'around'
  const closed = ACCESS[access].find((fromFront) => !isOpen(fromFront))
  return closed === undefined ? null : closed === 0 ? 'front' : 'back'
}
export const canUse = (plan: Floor, piece: Standing, walkers: Walkers, reached: Uint8Array | null = null): boolean => closedSide(plan, piece, walkers, reached) === null

/** Le caselle libere accanto a un arredo, dai lati dati. In ordine di numero, ognuna una volta. */
const cellsBeside = (plan: Floor, piece: Standing, sides: readonly number[], walkers: Walkers): readonly number[] =>
  [...new Set(sides.flatMap((fromFront) => rowBeside(plan, piece, fromFront, walkers)))].filter((cell) => cell !== null).sort((a, b) => a - b)

/** Le caselle da cui si usa: quelle davanti ai suoi lati di accesso. */
export const cellsToUse = (plan: Floor, piece: Standing, walkers: Walkers): readonly number[] => cellsBeside(plan, piece, ACCESS[sidesFor(piece.model, walkers)], walkers)
/** Tutte quelle accanto. Da una di queste si monta. */
export const cellsAround = (plan: Floor, piece: Standing, walkers: Walkers): readonly number[] => cellsBeside(plan, piece, FACINGS, walkers)
export const cellsToBuild = (plan: Floor, piece: Standing): readonly number[] => cellsAround(plan, piece, 'squad')

/** Da che parte è girato chi lavora a un arredo da una casella lì accanto: verso di lui. Di una cosa appesa si sta sotto, e si guarda la parete. */
export function facingTo({ model, place }: Standing, cell: number): Facing {
  if (getFurniture(model).stands === 'wall') return opposite(place.facing)
  const own = footprint(model, place), side = FACINGS.find((way) => own.includes(cellBeside(cell, way)))
  if (side === undefined) throw new Error(`pianta: la casella ${cell} non è accanto a ${model}`)
  return side
}
