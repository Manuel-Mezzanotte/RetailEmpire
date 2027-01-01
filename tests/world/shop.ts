// Il negozio di partenza (CO-07) scritto a mano, per provare la vista senza le regole.
import type { Cell, Edge, Facing, Slot } from '@/shared/basics'
import { COLUMNS, ROWS, cellNumber, lot } from '@/shared/basics'
import type { Change, Frame, FurnitureLook, Segment, StructureLook } from '@/shared/frame'
import { ACTION, NONE, NO_SHELF, SEGMENT_BYTES, writeSegment } from '@/shared/frame'
import type { Snapshot } from '@/shared/snapshot'

export function startStructure(): StructureLook {
  const rooms = new Uint16Array(COLUMNS * ROWS)
  const room = (number: number, fromCol: number, toCol: number, fromRow: number, toRow: number): void => {
    for (let row = fromRow; row <= toRow; row++) for (let col = fromCol; col <= toCol; col++) rooms[cellNumber(lot(col, row))] = number
  }
  room(1, 2, 13, 2, 11)
  room(2, 14, 20, 2, 6)
  room(3, 14, 20, 7, 11)
  const edges: { edge: Edge; piece: string; opens: boolean; back: number }[] = []
  const wall = (col: number, row: number, side: Edge['side'], piece = 'structure-wall', opens = false): void => { edges.push({ edge: { ...lot(col, row), side }, piece, opens, back: 0 }) }
  for (let col = 2; col <= 20; col++) wall(col, 2, 'north')
  for (let row = 2; row <= 11; row++) wall(2, row, 'west')
  for (let col = 2; col <= 13; col++) if (col !== 11 && col !== 12) wall(col, 12, 'north')
  wall(11, 12, 'north', 'structure-door', true)
  for (let row = 2; row <= 6; row++) if (row === 3 || row === 4) wall(14, row, 'west', 'structure-interior-door', true); else wall(14, row, 'west', 'structure-partition')
  for (let row = 7; row <= 11; row++) wall(14, row, 'west')
  for (let row = 2; row <= 6; row++) wall(21, row, 'west')
  for (let col = 14; col <= 20; col++) if (col !== 16 && col !== 17) wall(col, 7, 'north')
  wall(16, 7, 'north', 'structure-door', true)
  const truckPath: Cell[] = []
  for (let row = 7; row <= 18; row++) for (let col = 21; col <= 24; col++) truckPath.push(lot(col, row))
  return {
    rooms: [rooms], uses: ['sales', 'back', 'dock'], edges, floorTints: [new Uint8Array(COLUMNS * ROWS).fill(255)], wallTints: [], lots: [0],
    dockCells: [lot(17, 9), lot(18, 9), lot(19, 9), lot(17, 10), lot(18, 10), lot(19, 10)], truckPath,
  }
}

export function furniture(id: number, model: string, number: number, place: readonly [col: number, row: number, facing: Facing], more: Partial<FurnitureLook> = {}): FurnitureLook {
  return { id, model, number, place: { ...lot(place[0], place[1]), facing: place[2] }, state: 'ready', shelves: [], ...more }
}

export function snapshot(more: Partial<Snapshot> = {}): Snapshot {
  return {
    step: 1, now: 480_000, pace: 1, paused: false, balance: 1_200_000,
    shop: { name: 'Prova', symbol: 0, main: 24, second: 25, sign: 'structure-store-sign', state: 'open' },
    structure: startStructure(), furniture: [], prices: {}, dock: [null, null, null, null, null, null], cargo: [], people: [], vehicles: [], ground: [], path: new Uint16Array(), ...blockOf([]), ...more,
  }
}

export function segment(who: Slot, more: Partial<Segment> = {}): Segment {
  return { who, action: ACTION.idle, atOnce: false, floor: 0, cart: null, puts: false, furniture: NONE, shelf: NO_SHELF, units: 0, fromX: 0, fromZ: 0, toX: 0, toZ: 0, start: 0, end: 0, ...more }
}

/** Un blocco di tratti come lo mandano le regole: più lungo di quanto serve, con in fondo gli avanzi di un messaggio vecchio. */
export function blockOf(segments: readonly Segment[], spare = 3): { segments: ArrayBuffer; count: number } {
  const block = new ArrayBuffer((segments.length + spare) * SEGMENT_BYTES), view = new DataView(block)
  segments.forEach((one, index) => writeSegment(view, index, one))
  for (let i = 0; i < spare; i++) writeSegment(view, segments.length + i, segment(999, { action: ACTION.walk, toX: 50, end: 9 }))
  return { segments: block, count: segments.length }
}

export function frame(step: number, now: number, segments: readonly Segment[] = [], changes: readonly Change[] = [], more: Partial<Frame> = {}): Frame {
  return { step, now, pace: 1, paused: false, changes, ...blockOf(segments), ...more }
}
