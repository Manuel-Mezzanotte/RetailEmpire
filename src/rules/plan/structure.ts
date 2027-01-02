// Com'è fatto l'edificio, scritto come lo riceve la vista (docs/tecnica/formati.md, 4). Da qui, e dagli arredi, si ricava la pianta:
// le regole e la vista partono dalla stessa cosa, e quindi danno le stesse risposte.
import { BUILDING_RESALE } from '../../catalog'
import { cellFrom, type CatalogId, type Cents } from '../../shared/basics'
import type { StructureLook } from '../../shared/frame'
import { share } from '../numbers/share'
import type { State } from '../state'
import { FLOOR_CELLS, fromRuns } from './cells'

/** I pezzi da cui si passa (CO-29): tutti gli altri fermano chiunque. */
const DOORS: readonly CatalogId[] = ['structure-door', 'structure-automatic-door', 'structure-interior-door', 'structure-interior-double-door']
export const isDoor = (piece: CatalogId): boolean => DOORS.includes(piece)

/** Quanto torna togliendo un pezzo: l'80% di quanto è costato (CO-35). */
export const backFor = (paid: Cents): Cents => share(paid, BUILDING_RESALE)

export function structureOf(state: State): StructureLook {
  const { plan } = state
  const cells = plan.rooms.map((room) => fromRuns(room.cells))
  // un piano per volta: quanti sono lo dice la stanza più in alto
  const floors = cells.reduce((most, room) => Math.max(most, Math.floor(room[room.length - 1] / FLOOR_CELLS) + 1), 1)
  const rooms = Array.from({ length: floors }, () => new Uint16Array(FLOOR_CELLS))
  cells.forEach((room, index) => {
    for (const cell of room) rooms[Math.floor(cell / FLOOR_CELLS)][cell % FLOOR_CELLS] = index + 1
  })
  const floorTints = Array.from({ length: floors }, () => new Uint8Array(FLOOR_CELLS).fill(-1))    // −1 in un byte è 255: il colore di partenza
  for (const { cell, tint } of plan.floorTints) floorTints[Math.floor(cell / FLOOR_CELLS)][cell % FLOOR_CELLS] = tint
  return {
    rooms,
    uses: plan.rooms.map((room) => room.use),
    edges: plan.pieces.map(({ edge, piece, paid }) => ({ edge, piece, opens: isDoor(piece), back: backFor(paid) })),
    floorTints,
    wallTints: plan.wallTints,
    lots: [...plan.lots],
    ...(plan.bought.length > 0 ? { bought: plan.bought.map(({ paid, cells: its }) => ({ back: backFor(paid), cells: fromRuns(its) })) } : {}),
    dockCells: plan.crates.map(cellFrom),
    truckPath: fromRuns(plan.truckWay).map(cellFrom),
  }
}
