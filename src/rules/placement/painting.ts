// Che cosa si dipinge (docs/progetto/2-costruire.md, CO-112…116 e CO-119): da un colpo di pennello alle caselle e ai lati di muro che cambiano,
// e le tinte dell'edificio dopo. È una funzione sola: la usano l'anteprima e il comando, così colorano le stesse cose.
import { getStructure } from '../../catalog'
import { cellFrom, cellNumber, type Cell, type Edge, type Tint } from '../../shared/basics'
import type { PaintSpot } from '../../shared/commands'
import type { StructureLook } from '../../shared/frame'
import type { Reason } from '../../shared/reasons'
import { START_TINTS } from '../../shared/tints'
import { FLOOR_CELLS, edgesFrom, onGrid } from '../plan/cells'

/** Una casella di pavimento, o un lato di un bordo: 0 quello a nord o a ovest. */
export type Part = Exclude<PaintSpot, { readonly room: Cell }>

/** Il numero di una casella dentro il suo piano. */
const inFloor = ({ col, row }: Cell): number => cellNumber({ col, row, floor: 0 })
/** La stanza di una casella, 0 all'aperto. Lo scarico è all'aperto. */
export function roomIn({ rooms, uses }: Pick<StructureLook, 'rooms' | 'uses'>, cell: Cell): number {
  if (!onGrid(cell) || cell.floor >= rooms.length) return 0
  const room = rooms[cell.floor][inFloor(cell)]
  return room && uses[room - 1] !== 'dock' ? room : 0
}
/** La casella da cui si vede un lato di un bordo. */
export const cellFacing = ({ col, row, floor, side }: Edge, seen: 0 | 1): Cell =>
  seen ? { col, row, floor } : side === 'north' ? { col, row: row - 1, floor } : { col: col - 1, row, floor }

/** Un nome per ogni parte. */
export const partKey = (part: Part): string => ('floor' in part ? `${cellNumber(part.floor)}` : `${wallKey(part.wall)} ${part.side}`)
const wallKey = ({ col, row, floor, side }: Edge): string => `${floor} ${col} ${row} ${side}`
/** I bordi che copre un pezzo di muro. */
const edgesUnder = ({ edge, piece }: StructureLook['edges'][number]): readonly Edge[] => edgesFrom(edge, getStructure(piece).width ?? 1)

/**
 * Le parti che questi colpi colorano, senza doppioni e nel loro ordine. Una stanza intera è tutte le sue caselle, o tutti i lati di muro che la
 * guardano; con una casella all'aperto, tutti i lati di fuori (CO-115). Un bordo senza muro non si dipinge, e nemmeno il terreno. Un pezzo largo
 * più di un bordo prende una tinta sola: si colora tutto, anche se il pennello ne tocca metà.
 */
export function partsOf(structure: StructureLook, spots: readonly PaintSpot[]): readonly Part[] {
  const { rooms, edges } = structure, parts: Part[] = [], done = new Set<string>()
  const add = (part: Part): void => {
    const key = partKey(part)
    if (done.has(key)) return
    done.add(key)
    parts.push(part)
  }
  const pieces = new Map<string, readonly Edge[]>()
  for (const piece of edges) {
    const under = edgesUnder(piece)
    for (const edge of under) pieces.set(wallKey(edge), under)
  }
  for (const spot of spots) {
    if ('floor' in spot) { if (roomIn(structure, spot.floor)) add({ floor: spot.floor }) }
    else if ('wall' in spot) for (const wall of pieces.get(wallKey(spot.wall)) ?? []) add({ wall, side: spot.side })
    else {
      const { room: cell, all } = spot, room = roomIn(structure, cell)
      if (all === 'floor') { if (room) rooms[cell.floor].forEach((here, i) => { if (here === room) add({ floor: cellFrom(cell.floor * FLOOR_CELLS + i) }) }) }
      else for (const piece of edges) if (piece.edge.floor === cell.floor) for (const wall of edgesUnder(piece)) for (const side of [0, 1] as const) if (roomIn(structure, cellFacing(wall, side)) === room) add({ wall, side })
    }
  }
  return parts
}

/** Perché questi colpi non colorano niente. Se fra le caselle ce n'è almeno una al coperto si dipinge quella, e le altre si saltano (CO-115). */
export function checkPaint(structure: StructureLook, spots: readonly PaintSpot[]): Reason | null {
  if (partsOf(structure, spots).length > 0) return null
  return spots.some((spot) => 'floor' in spot || ('room' in spot && spot.all === 'floor')) ? { code: 'paint.outdoors' } : { code: 'impossible' }
}

/** L'edificio dopo aver dipinto, e le parti che adesso hanno un'altra tinta. `null` è il colore di partenza. Se non cambia niente è quello di prima. */
export interface Painted { readonly structure: StructureLook; readonly changed: readonly Part[] }
export function paintWith(structure: StructureLook, spots: readonly PaintSpot[], tint: Tint | null): Painted {
  const floorTints = structure.floorTints.map((tints) => tints.slice())
  const wallTints = structure.wallTints.map(({ edge, tints }) => ({ edge, tints: [tints[0], tints[1]] as [Tint | null, Tint | null] }))
  const walls = new Map(wallTints.map((wall) => [wallKey(wall.edge), wall]))
  const changed = partsOf(structure, spots).filter((part) => {
    if ('floor' in part) {
      const tints = floorTints[part.floor.floor], cell = inFloor(part.floor), before = tints[cell]
      tints[cell] = tint ?? UNPAINTED
      return tints[cell] !== before
    }
    const key = wallKey(part.wall), before = walls.get(key), wall = before ?? { edge: part.wall, tints: [null, null] as [Tint | null, Tint | null] }
    if (wall.tints[part.side] === tint) return false
    wall.tints[part.side] = tint
    if (!before) { walls.set(key, wall); wallTints.push(wall) }
    return true
  })
  return changed.length > 0 ? { structure: { ...structure, floorTints, wallTints: wallTints.filter(({ tints }) => tints[0] !== null || tints[1] !== null) }, changed } : { structure, changed }
}

/** Una casella mai dipinta, nelle tinte dei pavimenti: in un byte −1 è 255. */
export const [UNPAINTED] = Uint8Array.of(-1)

/** Di che tinta è una parte: di una mai dipinta, quella con cui è nata. È ciò che copia il contagocce (CO-116): il grigio di un pavimento, messo su una parete, resta grigio. */
export function tintAt(structure: StructureLook, part: Part): Tint {
  const cell = 'floor' in part ? part.floor : cellFacing(part.wall, part.side), room = roomIn(structure, cell)
  const born = room ? START_TINTS[structure.uses[room - 1] === 'sales' ? 'sales' : 'back'] : null
  if ('floor' in part) {
    const tint = structure.floorTints[cell.floor][inFloor(cell)]
    return tint === UNPAINTED ? born?.floor ?? START_TINTS.outside : tint
  }
  const key = wallKey(part.wall)
  return structure.wallTints.find(({ edge }) => wallKey(edge) === key)?.tints[part.side] ?? born?.walls ?? START_TINTS.outside
}

/** La prima casella di una stanza, o la prima all'aperto: così «tutta la stanza» ha un nome solo, da qualunque casella la si indichi. */
export function firstOf(structure: StructureLook, cell: Cell): Cell {
  const room = roomIn(structure, cell)
  return room ? cellFrom(cell.floor * FLOOR_CELLS + structure.rooms[cell.floor].indexOf(room)) : { col: 1, row: 1, floor: cell.floor }
}
