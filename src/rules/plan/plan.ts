// La pianta come serve a chi cammina (docs/tecnica/regole.md, 7): tabelle con una voce per casella, che dicono dove si può stare e da
// che parte si esce. Si ricavano dall'edificio e dagli arredi, e non si salvano mai.
import { BLOCK_ROWS, LOTS, getFurniture, getStructure } from '../../catalog'
import { cellNumber, type CatalogId, type Edge, type Facing, type Id, type Place } from '../../shared/basics'
import type { StructureLook } from '../../shared/frame'
import { beside } from '../beside'
import type { State } from '../state'
import { FACINGS, FLOOR_CELLS, NOWHERE, areaCells, cellBeside, edgesFrom, opposite, sideOf } from './cells'
import type { RoadMap } from './roads'
import { structureOf } from './structure'

/** Chi può stare in una casella, o passare da un bordo: nessuno, solo la squadra, tutti (CO-12, CO-13). */
export const NOBODY = 0, SQUAD = 1, EVERYONE = 2
/** Chi cammina: i clienti non possono andare dappertutto, la squadra sì (CO-11). */
export type Walkers = 'squad' | 'customers'
const LEVEL: Readonly<Record<Walkers, number>> = { squad: SQUAD, customers: EVERYONE }

/** Un arredo, per quanto serve a sapere dove si cammina. */
export interface Placed { readonly id: Id; readonly model: CatalogId; readonly place: Place; readonly state: 'ghost' | 'parcel' | 'ready' }

export interface Plan {
  /** Di ogni casella il numero della stanza; 0 fuori. Un piano dopo l'altro. */
  readonly rooms: Uint16Array
  /** Chi ci può stare in piedi. */
  readonly stand: Uint8Array
  /** Di ogni casella e di ogni lato, chi passa da quel bordo: dove non c'è un muro, tutti. */
  readonly passes: Uint8Array
  /** Da che lati si esce, un bit per lato: verso una casella in cui si può stare, senza un muro in mezzo. */
  readonly exits: Readonly<Record<Walkers, Uint8Array>>
  /** Le mappe delle strade già fatte su questa pianta (roads.ts): cambiata la pianta, si buttano con lei. */
  readonly roads: Map<string, RoadMap>
}

/** La pianta di adesso. Si rifà da sola la prima volta che serve dopo un cambiamento. */
export function planOf(state: State): Plan {
  const side = beside(state)
  return (side.plan ??= buildPlan(structureOf(state), state.furniture))
}

/** Le caselle che copre un arredo: girato di un quarto, larghezza e profondità si scambiano (CO-03). */
export function footprint(model: CatalogId, place: Place): readonly number[] {
  const { width, depth } = getFurniture(model)
  const turned = place.facing % 2 === 1
  return areaCells({ at: place, width: turned ? depth : width, depth: turned ? width : depth })
}

/** Se un arredo ferma chi cammina (CO-44). Una sagoma pagata non ancora: ci si passa finché non arriva il pacco (CO-49). */
function blocks(piece: Placed): boolean {
  if (piece.state === 'ghost') return false
  const { stands, data } = getFurniture(piece.model)
  return stands === 'floor' || stands === 'outdoor' || (stands === 'yard' && data.cars !== undefined)
}

/** Chi passa da una porta (CO-13): se di qua o di là c'è un retro o lo scarico solo la squadra, altrimenti tutti. */
function doorFor({ uses }: StructureLook, rooms: Uint16Array, edges: readonly Edge[]): number {
  const beside = edges.flatMap((edge) => [cellNumber(edge), cellBeside(cellNumber(edge), sideOf(edge))])
  const whatIs = (cell: number) => (cell === NOWHERE || rooms[cell] === 0 ? 'outside' : uses[rooms[cell] - 1])
  return beside.some((cell) => whatIs(cell) === 'back' || whatIs(cell) === 'dock') ? SQUAD : EVERYONE
}

export function buildPlan(structure: StructureLook, furniture: Iterable<Placed>): Plan {
  const cells = structure.rooms.length * FLOOR_CELLS
  const rooms = new Uint16Array(cells)
  structure.rooms.forEach((floor, index) => rooms.set(floor, index * FLOOR_CELLS))

  // Dove si può stare. All'aperto: nei terreni comprati e sul marciapiede pubblico, dove si passa sempre (CO-10).
  const stand = new Uint8Array(cells)
  for (const number of structure.lots) for (const cell of areaCells(LOTS[number])) stand[cell] = EVERYONE
  stand.fill(EVERYONE, cellNumber({ col: 1, row: BLOCK_ROWS + 1, floor: 0 }), FLOOR_CELLS)
  for (const cell of structure.truckPath) stand[cellNumber(cell)] = SQUAD
  for (let cell = 0; cell < cells; cell++) if (rooms[cell] > 0) stand[cell] = structure.uses[rooms[cell] - 1] === 'sales' ? EVERYONE : SQUAD
  for (const cell of structure.dockCells) stand[cellNumber(cell)] = NOBODY
  for (const piece of furniture) if (blocks(piece)) for (const cell of footprint(piece.model, piece.place)) stand[cell] = NOBODY

  const passes = new Uint8Array(cells * FACINGS.length).fill(EVERYONE)
  for (const { edge, piece, opens } of structure.edges) {
    const edges = edgesFrom(edge, getStructure(piece).width ?? 1)
    const pass = opens ? doorFor(structure, rooms, edges) : NOBODY
    for (const covered of edges) {
      const here = cellNumber(covered), side = sideOf(covered), there = cellBeside(here, side)
      passes[here * FACINGS.length + side] = pass
      if (there !== NOWHERE) passes[there * FACINGS.length + opposite(side)] = pass
    }
  }

  const exits = { squad: new Uint8Array(cells), customers: new Uint8Array(cells) }
  for (let cell = 0; cell < cells; cell++) {
    if (stand[cell] === NOBODY) continue
    for (const side of FACINGS) {
      const next = cellBeside(cell, side)
      if (next === NOWHERE) continue
      const pass = Math.min(stand[cell], stand[next], passes[cell * FACINGS.length + side])
      if (pass >= LEVEL.squad) exits.squad[cell] |= 1 << side
      if (pass >= LEVEL.customers) exits.customers[cell] |= 1 << side
    }
  }
  return { rooms, stand, passes, exits, roads: new Map() }
}

/** Se chi cammina può stare in quella casella. */
export const canStand = (plan: Plan, cell: number, walkers: Walkers): boolean => plan.stand[cell] >= LEVEL[walkers]
/** Se fra una casella e quella accanto non c'è niente che ferma chi cammina, qualunque cosa ci sia di là. */
export const noWall = (plan: Plan, cell: number, side: Facing, walkers: Walkers): boolean =>
  plan.passes[cell * FACINGS.length + side] >= LEVEL[walkers]
