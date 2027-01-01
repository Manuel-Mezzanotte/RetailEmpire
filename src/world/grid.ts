// Caselle e metri (docs/tecnica/formati.md, 1; docs/tecnica/modelli.md, 3.1): una casella è un metro, x cresce verso est e z verso sud.
// Calcolo puro: niente three.js, niente pagina.
import { LOTS } from '../catalog'
import type { Cell, Edge, Facing, Place } from '../shared/basics'
import { COLUMNS, ROWS } from '../shared/basics'

/** Un rettangolo di terreno, in metri. */
export interface Area { readonly minX: number; readonly maxX: number; readonly minZ: number; readonly maxZ: number }

/** I terreni comprati (CO-14), in metri: quello di partenza c'è sempre. */
export function landsOf(lots: readonly number[]): Area[] {
  return LOTS.filter(({ number }) => number === 0 || lots.includes(number))
    .map(({ at, width, depth }) => ({ minX: at.col - 1, maxX: at.col - 1 + width, minZ: at.row - 1, maxZ: at.row - 1 + depth }))
}
/** Il rettangolo che li contiene tutti. */
export function landOf(lots: readonly number[]): Area {
  const owned = landsOf(lots)
  return {
    minX: Math.min(...owned.map((lot) => lot.minX)), maxX: Math.max(...owned.map((lot) => lot.maxX)),
    minZ: Math.min(...owned.map((lot) => lot.minZ)), maxZ: Math.max(...owned.map((lot) => lot.maxZ)),
  }
}
export function inside(area: Area, x: number, z: number): boolean {
  return x >= area.minX && x < area.maxX && z >= area.minZ && z < area.maxZ
}
/** Quanto è grande una cosa posata, in caselle, prima di girarla. Una cosa appesa al muro ha profondità 0. */
export interface Extent { readonly width: number; readonly depth: number }
/** Dove sta una cosa posata: il centro, di quanto è girata e quanto terreno copre com'è girata. */
export interface Standing { readonly x: number; readonly z: number; readonly turn: number; readonly width: number; readonly depth: number }

/** La casella che contiene un punto del terreno. */
export function cellAt(x: number, z: number, floor: number): Cell {
  return { col: Math.floor(x) + 1, row: Math.floor(z) + 1, floor }
}

/** Una casella che ha un numero: l'isolato e il marciapiede pubblico. */
export function onGrid(cell: Cell): boolean {
  return cell.col >= 1 && cell.col <= COLUMNS && cell.row >= 1 && cell.row <= ROWS
}

/** Di quanti radianti si gira un modello, che nasce con il fronte a sud. */
export function turnOf(facing: Facing): number {
  return ((2 - facing) * Math.PI) / 2
}

/** Girato a est o a ovest, larghezza e profondità si scambiano (CO-04). */
export function extentFacing(extent: Extent, facing: Facing): Extent {
  return facing === 1 || facing === 3 ? { width: extent.depth, depth: extent.width } : extent
}

/** Di quanto si sposta, in metri, chi guarda da quella parte e fa un passo avanti. */
export function ahead(facing: Facing): { readonly x: number; readonly z: number } {
  switch (facing) {
    case 0: return { x: 0, z: -1 }
    case 1: return { x: 1, z: 0 }
    case 2: return { x: 0, z: 1 }
    case 3: return { x: -1, z: 0 }
  }
}

/**
 * Dal posto che mandano le regole, la casella più a nord e più a ovest, al centro della cosa.
 * Una cosa appesa al muro conta come profonda una casella, poi arretra di mezzo metro fino al muro alle sue spalle.
 */
export function standing(place: Place, extent: Extent): Standing {
  const hung = extent.depth === 0
  const { width, depth } = extentFacing(hung ? { width: extent.width, depth: 1 } : extent, place.facing)
  const back = hung ? ahead(place.facing) : { x: 0, z: 0 }
  return {
    x: place.col - 1 + width / 2 - back.x / 2, z: place.row - 1 + depth / 2 - back.z / 2,
    turn: turnOf(place.facing), width, depth,
  }
}

/** Le caselle che una cosa copre. Per una cosa appesa sono quelle davanti al muro. */
export function cellsOf(place: Place, extent: Extent): Cell[] {
  const { width, depth } = extentFacing({ width: extent.width, depth: Math.max(1, extent.depth) }, place.facing)
  const cells: Cell[] = []
  for (let row = 0; row < depth; row++)
    for (let col = 0; col < width; col++) cells.push({ col: place.col + col, row: place.row + row, floor: place.floor })
  return cells
}

/** La casella accanto a un muro: `side` 0 è quella a nord o a ovest. E da che parte guarda chi gli dà le spalle. */
export function besideWall({ col, row, floor, side: way }: Edge, side: 0 | 1): { readonly cell: Cell; readonly away: Facing } {
  if (way === 'north') return side ? { cell: { col, row, floor }, away: 2 } : { cell: { col, row: row - 1, floor }, away: 0 }
  return side ? { cell: { col, row, floor }, away: 1 } : { cell: { col: col - 1, row, floor }, away: 3 }
}

/** Un punto detto nelle misure di una cosa, portato sul terreno: x cresce verso la destra di chi la guarda da davanti, z verso il fronte. */
export function toGround(at: Pick<Standing, 'x' | 'z' | 'turn'>, x: number, z: number): { x: number; z: number } {
  const cos = Math.cos(at.turn), sin = Math.sin(at.turn)
  return { x: at.x + x * cos + z * sin, z: at.z - x * sin + z * cos }
}
/** Il contrario: un punto del terreno, detto nelle misure della cosa. */
export function fromGround(at: Pick<Standing, 'x' | 'z' | 'turn'>, x: number, z: number): { x: number; z: number } {
  const cos = Math.cos(at.turn), sin = Math.sin(at.turn), dx = x - at.x, dz = z - at.z
  return { x: dx * cos - dz * sin, z: dx * sin + dz * cos }
}

/** I due capi di un pezzo di muro largo `width` bordi: comincia dal suo bordo più a nord o più a ovest. */
export function edgeLine(edge: Edge, width = 1): { x1: number; z1: number; x2: number; z2: number } {
  const x = edge.col - 1, z = edge.row - 1
  return edge.side === 'north' ? { x1: x, z1: z, x2: x + width, z2: z } : { x1: x, z1: z, x2: x, z2: z + width }
}

/** I bordi che copre un pezzo di muro: comincia dal più a nord o più a ovest. */
export function edgesOf(edge: Edge, width: number | null): Edge[] {
  return Array.from({ length: width ?? 1 }, (_, i) => (edge.side === 'north' ? { ...edge, col: edge.col + i } : { ...edge, row: edge.row + i }))
}

/** Il bordo di casella più vicino a un punto del terreno, e da che lato del muro sta il punto: 0 a nord o a ovest, 1 dall'altra parte. */
export function edgeNear(x: number, z: number, floor: number): { edge: Edge; side: 0 | 1; distance: number } {
  const lineX = Math.round(x), lineZ = Math.round(z)
  const toWest = Math.abs(x - lineX), toNorth = Math.abs(z - lineZ)
  return toNorth <= toWest
    ? { edge: { col: Math.floor(x) + 1, row: lineZ + 1, floor, side: 'north' }, side: z < lineZ ? 0 : 1, distance: toNorth }
    : { edge: { col: lineX + 1, row: Math.floor(z) + 1, floor, side: 'west' }, side: x < lineX ? 0 : 1, distance: toWest }
}

/** Un nome per un bordo, per cercarlo in una tabella. */
export function edgeKey(edge: Edge): string {
  return `${edge.floor}:${edge.col}:${edge.row}:${edge.side}`
}

/** Il rettangolo più piccolo che contiene tutte queste caselle; `null` se non ce n'è nessuna. */
export function areaOf(cells: Iterable<Cell>): Area | null {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity
  for (const cell of cells) {
    minX = Math.min(minX, cell.col - 1); maxX = Math.max(maxX, cell.col)
    minZ = Math.min(minZ, cell.row - 1); maxZ = Math.max(maxZ, cell.row)
  }
  return minX <= maxX ? { minX, maxX, minZ, maxZ } : null
}
