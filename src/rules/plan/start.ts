// La pianta con cui comincia ogni partita (CO-07…09). Il disegno è START_PLAN, nel catalogo: qui diventa stanze, muri e porte.
import { START_PLAN, getStructure } from '../../catalog'
import { cellNumber, type CatalogId } from '../../shared/basics'
import type { PieceState, PlanState, RoomState, RoomUse } from '../state'
import { FACINGS, areaCells, cellBeside, edgeNumber, edgeOf, edgesFrom, toRuns } from './cells'

/** Una stanza dell'edificio. Lo scarico è all'aperto: ha un numero anche lui, ma nessun muro suo. */
const indoors = (use: RoomUse | undefined): boolean => use === 'sales' || use === 'back'

/** Che muro ci vuole fra due stanze diverse: pieno verso l'esterno, un divisorio fra due stanze, niente fra scarico e piazzale. */
function wallBetween(here: RoomUse | undefined, there: RoomUse | undefined): CatalogId | null {
  if (indoors(here) && indoors(there)) return 'structure-partition'
  return indoors(here) || indoors(there) ? 'structure-wall' : null
}

export function startingPlan(): PlanState {
  const rooms: RoomState[] = START_PLAN.rooms.map((room) => ({ use: room.use, cells: toRuns(areaCells(room)) }))
  const roomOf = new Map<number, number>()
  START_PLAN.rooms.forEach((room, index) => { for (const cell of areaCells(room)) roomOf.set(cell, index) })
  const roomUse = (cell: number): RoomUse | undefined => { const room = roomOf.get(cell); return room === undefined ? undefined : rooms[room].use }

  const pieces = new Map<number, PieceState>()
  for (const cell of roomOf.keys()) {
    for (const side of FACINGS) {
      const beside = cellBeside(cell, side)
      const piece = roomOf.get(cell) === roomOf.get(beside) ? null : wallBetween(roomUse(cell), roomUse(beside))
      const edge = edgeOf(cell, side)
      if (piece) pieces.set(edgeNumber(edge), { edge, piece, paid: 0 })
    }
  }
  // ogni apertura prende il posto dei muri larghi quanto lei (CO-30)
  for (const { piece, edge } of START_PLAN.openings) {
    for (const covered of edgesFrom(edge, getStructure(piece).width ?? 1)) pieces.delete(edgeNumber(covered))
    pieces.set(edgeNumber(edge), { edge: { ...edge }, piece, paid: 0 })
  }

  return {
    lots: [0],
    rooms,
    pieces: [...pieces.values()].sort((a, b) => edgeNumber(a.edge) - edgeNumber(b.edge)),
    crates: START_PLAN.crates.map(cellNumber),
    truckWay: toRuns(areaCells(START_PLAN.truckWay)),
    bought: [],
    floorTints: [],
    wallTints: [],
  }
}
