// La pianta dei muri (docs/tecnica/negozio-3d.md, 5.1): dove sta ogni pezzo, da che parte guarda, dove servono i pilastrini, e quanto ogni
// muro entra nelle caselle accanto. Calcolo puro.
import { getStructure } from '../catalog'
import type { Edge, Place } from '../shared/basics'
import { COLUMNS, ROWS, cellNumber } from '../shared/basics'
import type { StructureLook } from '../shared/frame'
import type { Extent } from './grid'
import { edgeKey, edgeLine, edgesOf, extentFacing, onGrid } from './grid'
import { WALL } from './plain'

/** I lati dell'edificio, più i muri di dentro. */
export const SIDES = ['north', 'east', 'south', 'west', 'inner'] as const
export const INNER = 4
export type SideNumber = 0 | 1 | 2 | 3 | 4
/** Verso dove guarda ogni lato, e verso dove se ne va un muro da un incrocio: x e z. */
export const OUT = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const
/** Di quanto un muro esterno sta più in fuori della linea fra le caselle. */
const AWAY = WALL.thick / 2

/** Una faccia di un muro: la tinta e le due strisce che la attraversano. */
export interface Face { readonly wall: string; readonly band: string; readonly trim: string }
/** Dove sta un pezzo di muro, da che lato dell'edificio, e le sue due facce: prima quella a nord o a ovest. */
export interface WallSpot { readonly x: number; readonly z: number; readonly turn: number; readonly side: SideNumber; readonly faces: readonly [Face, Face] }
/** Il numero della stanza di una casella, 0 all'aperto. */
type RoomAt = (col: number, row: number) => number

/** Una porta fra una sala e l'esterno (CO-13). Quella sullo scarico è un portone: l'insegna non ci va. */
export function isEntrance({ rooms, uses }: Pick<StructureLook, 'rooms' | 'uses'>, edges: readonly Edge[]): boolean {
  const found = new Set(edges.flatMap(({ col, row, floor, side }) => [{ col, row, floor }, side === 'north' ? { col, row: row - 1, floor } : { col: col - 1, row, floor }]).map((cell) => {
    const room = onGrid(cell) ? rooms[cell.floor][cellNumber({ ...cell, floor: 0 })] : 0
    return room ? uses[room - 1] : 'outside'
  }))
  return found.size === 2 && found.has('sales') && found.has('outside')
}

/** Le stanze di un piano. Lo scarico è all'aperto. */
export function roomsOf({ rooms, uses }: Pick<StructureLook, 'rooms' | 'uses'>, floor: number): RoomAt {
  const here = rooms[floor] as Uint16Array | undefined
  return (col, row) => {
    const room = col < 1 || col > COLUMNS || row < 1 || row > ROWS ? 0 : here?.[(row - 1) * COLUMNS + col - 1] ?? 0
    return room && uses[room - 1] !== 'dock' ? room : 0
  }
}
/** Da che lato dell'edificio sta il muro di un bordo. */
function sideOf({ col, row, side }: Edge, roomAt: RoomAt): SideNumber {
  const north = side === 'north', before = north ? roomAt(col, row - 1) : roomAt(col - 1, row), after = roomAt(col, row)
  return before && after ? INNER : north ? (after ? 0 : 2) : after ? 3 : 1
}

/**
 * Un muro esterno cresce tutto verso fuori: la sua faccia interna sta sulla linea fra le caselle. *Perché:* a cavallo della linea entrava di
 * 8 cm nella casella, e in un angolo tagliava lo scaffale e la merce. Un muro fra due stanze sta a cavallo, ed è spesso la metà.
 * `faceOf` dà la faccia vista da una stanza.
 */
export function wallSpot(edge: Edge, width: number, roomAt: RoomAt, faceOf: (room: number, first: boolean) => Face): WallSpot {
  const { x1, z1, x2, z2 } = edgeLine(edge, width), north = edge.side === 'north', side = sideOf(edge, roomAt), away = side === INNER ? 0 : AWAY
  // il fronte guarda all'aperto; fra due stanze guarda a nord o a ovest
  const [outX, outZ] = side === INNER ? (north ? OUT[0] : OUT[3]) : OUT[side]
  return {
    x: (x1 + x2) / 2 + outX * away, z: (z1 + z2) / 2 + outZ * away, turn: Math.atan2(outX, outZ), side,
    faces: [faceOf(north ? roomAt(edge.col, edge.row - 1) : roomAt(edge.col - 1, edge.row), true), faceOf(roomAt(edge.col, edge.row), false)],
  }
}

/** Un muro che arriva a un incrocio della griglia: da che parte se ne va, contando come i lati, e le sue facce. */
export interface Arrival { readonly way: 0 | 1 | 2 | 3; readonly side: SideNumber; readonly faces: readonly [Face, Face] }
/**
 * Un pilastrino. `x` e `z`: quanto il suo centro dista dall'incrocio. `sides`: di che lati è, un bit l'uno. `along` è la faccia dei fianchi a
 * nord e a sud, `across` di quelli a est e a ovest.
 */
export interface Post { readonly piece: 'wall-corner' | 'partition-corner'; readonly x: number; readonly z: number; readonly sides: number; readonly along: Face; readonly across: Face }

/**
 * Il pilastrino di un incrocio: serve solo dove due muri girano e di fuori resta una tacca (modelli.md, 2). È uno solo, alto come il più alto
 * dei due. *Perché:* con uno per lato, il taglio di quello basso spuntava dal muro alto come un graffio. In un angolo che rientra due muri
 * esterni si incrociano, e non resta niente da chiudere: tranne la testa di un muro di dentro che finisce lì.
 */
export function postAt(arrivals: readonly Arrival[]): Post | null {
  const outer = arrivals.filter(({ side }) => side !== INNER), pair = outer.length ? outer : arrivals
  const along = pair.find(({ way }) => way % 2 === 1), across = pair.find(({ way }) => way % 2 === 0)
  if (pair.length !== 2 || !along || !across) return null
  // la faccia di fuori di ognuno è quella opposta all'altro
  const first = along.faces[across.way === 2 ? 0 : 1], second = across.faces[along.way === 1 ? 0 : 1], sides = (1 << along.side) | (1 << across.side)
  if (!outer.length) return { piece: 'partition-corner', x: 0, z: 0, sides, along: first, across: second }
  const [x, z] = OUT[across.side as 0], [alongX, alongZ] = OUT[along.side as 0]
  // un angolo che rientra: ogni muro guarda verso dove se ne va l'altro
  if (OUT[along.way][0] === x) return headAt(arrivals, [along, across])
  return { piece: 'wall-corner', x: (x + alongX) * AWAY, z: (z + alongZ) * AWAY, sides, along: first, across: second }
}

/**
 * La testa di un muro di dentro che finisce dove un muro esterno prosegue dritto. Metà è coperta, metà sporge nella stanza di 4 cm: senza niente
 * davanti si vedrebbe un filo del colore della stanza accanto. La copre un pilastrino del colore giusto, quasi tutto dentro il muro.
 */
function headAt(arrivals: readonly Arrival[], outer: readonly Arrival[]): Post | null {
  for (const { way, side, faces } of arrivals) {
    const on = side === INNER && outer.find((one) => one.way === (way + 2) % 4)
    if (!on) continue
    // la metà che sporge è dalla parte opposta a dove cresce il muro esterno
    const face = faces[on.side === 0 || on.side === 3 ? 1 : 0], [x, z] = OUT[way], back = WALL.inner / 2 - HEAD_OUT
    return { piece: 'partition-corner', x: x * back, z: z * back, sides: 1 << INNER, along: face, across: face }
  }
  return null
}
/** Quanto il pilastrino di una testa esce dal suo muro, in metri: quanto basta a non stare sullo stesso piano, anche se è un filo più stretto. */
const HEAD_OUT = 0.003

/** I muri che un arredo ha intorno, visti da chi lo guarda da davanti: di quanto entrano nelle sue caselle, in metri. `null`: lì non c'è un muro. */
export interface Tight { readonly left: number | null; readonly right: number | null; readonly back: number | null }
export const LOOSE: Tight = { left: null, right: null, back: null }

/** Un muro visto da un bordo: di che lato dell'edificio è, quanto entra nella casella a nord o a ovest, e quanto in quella dall'altra parte. */
export interface Here { readonly side: SideNumber; readonly into: readonly [before: number, after: number] }

/** I muri bordo per bordo. Nelle caselle accanto non entrano quelli esterni, da dentro; quelli fra due stanze per metà del loro spessore. */
export class WallMap {
  private readonly here = new Map<string, Here>()

  constructor(structure: Pick<StructureLook, 'edges' | 'rooms' | 'uses'>) {
    const half = WALL.inner / 2, floors = structure.rooms.map((_, floor) => roomsOf(structure, floor))
    for (const { edge, piece } of structure.edges) {
      const side = sideOf(edge, floors[edge.floor]), into = side === INNER ? [half, half] as const : side === 0 || side === 3 ? [WALL.thick, 0] as const : [0, WALL.thick] as const
      for (const one of edgesOf(edge, getStructure(piece).width)) this.here.set(edgeKey(one), { side, into })
    }
  }

  /** Il muro di un bordo; `null` se lì non ce n'è uno. */
  at(edge: Edge): Here | null { return this.here.get(edgeKey(edge)) ?? null }

  /** I muri che un arredo ha di fianco e dietro. Davanti non ce ne sono: da lì ci si arriva. */
  around({ col, row, floor, facing }: Place, extent: Extent): Tight {
    const { width, depth } = extentFacing({ width: extent.width, depth: Math.max(1, extent.depth) }, facing)
    const most = (way: number): number | null => {
      const along = way % 2 === 0, far = way === 1 || way === 2
      let into: number | null = null
      for (let i = 0; i < (along ? width : depth); i++) {
        const edge: Edge = along ? { col: col + i, row: far ? row + depth : row, floor, side: 'north' } : { col: far ? col + width : col, row: row + i, floor, side: 'west' }
        const wall = this.here.get(edgeKey(edge))
        if (wall) into = Math.max(into ?? 0, wall.into[far ? 0 : 1])
      }
      return into
    }
    return { left: most((facing + 1) % 4), right: most((facing + 3) % 4), back: most((facing + 2) % 4) }
  }
}
