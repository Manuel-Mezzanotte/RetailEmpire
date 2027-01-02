// Le stanze dopo un lavoro (CO-26, CO-27): si rifanno dai muri che restano. Una stanza sono le caselle dell'edificio a cui si arriva senza
// passare da un pezzo di muro, di qualunque tipo, anche una porta.
import { getStructure } from '../../catalog'
import type { Edge } from '../../shared/basics'
import type { IndoorUse } from '../../shared/commands'
import type { StructureLook } from '../../shared/frame'
import { FACINGS, FLOOR_CELLS, NOWHERE, cellBeside, cellsAcross, edgeNumber, edgesFrom, opposite, sideOf } from '../plan/cells'
import type { WallPiece } from '../plan/plan'

/** I bordi che copre un pezzo. */
export const edgesOf = ({ piece, edge }: WallPiece): readonly Edge[] => edgesFrom(edge, getStructure(piece).width ?? 1)

/** Le caselle della stessa stanza, e i numeri che avevano prima: più di uno se così si uniscono. */
interface Group { readonly cells: readonly number[]; readonly were: readonly number[] }
export interface Arranged {
  readonly structure: StructureLook
  /** Una sala e un retro sono diventati una stanza sola: che cosa diventa lo sceglie il giocatore (CO-27). */
  readonly joins: boolean
}

/**
 * Le stanze rifatte dai muri. Di ogni casella `rooms` dice di chi era, o di chi sarà: 0 se non è più edificio. Divise, tutte e due restano
 * ciò che erano. Unite, tengono l'uso se è lo stesso; se no `becomes`, e finché non si è scelto quello della prima.
 *
 * Chi c'era tiene il suo numero: di una stanza divisa la parte più grande, di due unite il più piccolo. Le altre vanno in fondo. Le tinte di
 * ciò che non c'è più spariscono.
 */
export function arrange(structure: StructureLook, becomes: IndoorUse | null = null): Arranged {
  const { uses, edges } = structure, before = new Uint16Array(structure.rooms.length * FLOOR_CELLS)
  structure.rooms.forEach((floor, index) => before.set(floor, index * FLOOR_CELLS))
  const groups = groupsOf(before, uses, edges), free = new Set(groups)
  const kept = uses.flatMap((use, index): (Group | 'dock')[] => {
    if (use === 'dock') return ['dock']
    const mine = groups.filter(({ were }) => were[0] === index + 1)
    if (mine.length === 0) return []
    const largest = mine.reduce((most, one) => (one.cells.length > most.cells.length ? one : most))
    free.delete(largest)
    return [largest]
  })
  const rooms = [...kept, ...free], flat = new Uint16Array(before.length), dock = uses.indexOf('dock') + 1
  rooms.forEach((room, index) => {
    if (room !== 'dock') for (const cell of room.cells) flat[cell] = index + 1
  })
  const dockNow = rooms.indexOf('dock') + 1
  if (dock > 0) before.forEach((room, cell) => { if (room === dock) flat[cell] = dockNow })

  let joins = false
  const usesNow = rooms.map((room): StructureLook['uses'][number] => {
    if (room === 'dock') return 'dock'
    const all = room.were.map((number) => uses[number - 1])
    if (all.every((use) => use === all[0])) return all[0]
    joins = true
    return becomes ?? all[0]
  })
  const walls = new Set(edges.flatMap(edgesOf).map(edgeNumber)), isIndoors = (cell: number): boolean => flat[cell] > 0 && flat[cell] !== dockNow
  return {
    joins,
    structure: {
      ...structure, uses: usesNow,
      rooms: structure.rooms.map((_, floor) => flat.slice(floor * FLOOR_CELLS, (floor + 1) * FLOOR_CELLS)),
      floorTints: structure.floorTints.map((tints, floor) => tints.map((tint, cell) => (isIndoors(floor * FLOOR_CELLS + cell) ? tint : -1))),
      wallTints: structure.wallTints.filter(({ edge }) => walls.has(edgeNumber(edge))),
    },
  }
}

function groupsOf(rooms: Uint16Array, uses: StructureLook['uses'], edges: readonly WallPiece[]): readonly Group[] {
  // di ogni casella e di ogni lato, se c'è un muro
  const walls = new Uint8Array(rooms.length * FACINGS.length), seen = new Uint8Array(rooms.length), groups: Group[] = []
  for (const edge of edges.flatMap(edgesOf)) {
    const [here, there] = cellsAcross(edge), side = sideOf(edge)
    if (here !== NOWHERE) walls[here * FACINGS.length + side] = 1
    if (there !== NOWHERE) walls[there * FACINGS.length + opposite(side)] = 1
  }
  for (let first = 0; first < rooms.length; first++) {
    if (seen[first] === 1 || rooms[first] === 0 || uses[rooms[first] - 1] === 'dock') continue
    const cells = [first], were = new Set<number>()
    seen[first] = 1
    // l'elenco si allunga mentre lo si scorre
    for (const cell of cells) {
      were.add(rooms[cell])
      for (const side of FACINGS) {
        const next = cellBeside(cell, side)
        if (next === NOWHERE || seen[next] === 1 || rooms[next] === 0 || walls[cell * FACINGS.length + side] === 1 || uses[rooms[next] - 1] === 'dock') continue
        seen[next] = 1
        cells.push(next)
      }
    }
    groups.push({ cells, were: [...were].sort((a, b) => a - b) })
  }
  return groups
}
