// La pianta del negozio finto: quella di `full-plan` (docs/TECNICA.md, 12), e come ci si cammina.
import { START_PLAN, getStructure, type Area } from '../../catalog'
import { COLUMNS, ROWS, cellNumber, lot } from '../../shared/basics'
import type { CatalogId, Cell, Edge, Facing, Place } from '../../shared/basics'
import type { FurnitureModel } from '../../shared/catalog'
import type { StructureLook } from '../../shared/frame'

/** I 26 arredi di CO-E7 nell'ordine in cui si comprano: voce, colonna e riga nel lotto, fronte. Al posto dei due 037, della fase 2, due 002. */
export const FULL_PLAN: readonly (readonly [model: CatalogId, col: number, row: number, facing: Facing])[] = [
  ['checkout-compact', 9, 9, 1], ['checkout-compact', 9, 7, 1],
  ['wall-shelf-small', 2, 2, 2], ['wall-shelf-small', 3, 2, 2], ['wall-shelf-small', 4, 2, 2],
  ['wall-shelf-small', 5, 2, 2], ['wall-shelf-small', 6, 2, 2], ['wall-shelf-small', 7, 2, 2],
  ['fridge-double-door', 8, 2, 2], ['fridge-double-door', 10, 2, 2],
  ['wall-shelf-small', 2, 4, 1], ['wall-shelf-small', 2, 5, 1], ['wall-shelf-small', 2, 6, 1], ['wall-shelf-small', 2, 7, 1],
  ['wall-shelf-small', 2, 8, 1], ['wall-shelf-small', 2, 9, 1], ['wall-shelf-small', 2, 10, 1],
  ['gondola-small', 4, 5, 0], ['gondola-small', 6, 5, 0],
  ['wall-shelf-large', 4, 8, 0], ['wall-shelf-large', 4, 10, 0],
  ['storage-rack-small', 16, 2, 2], ['storage-rack-small', 17, 2, 2], ['storage-rack-small', 18, 2, 2],
  ['storage-rack-small', 19, 2, 2], ['storage-rack-small', 20, 2, 2],
]

export function cellsIn({ at, width, depth }: Area): Cell[] {
  return Array.from({ length: width * depth }, (_, i) => ({ ...at, col: at.col + (i % width), row: at.row + Math.floor(i / width) }))
}
/** Le caselle che copre un arredo: girato a est o a ovest, larghezza e profondità si scambiano (CO-04). */
export function cellsOf(place: Place, { width, depth }: FurnitureModel): Cell[] {
  const at: Cell = { col: place.col, row: place.row, floor: place.floor }
  return cellsIn(place.facing % 2 ? { at, width: depth, depth: width } : { at, width, depth })
}

type Use = 'sales' | 'back' | 'dock' | null
const uses = new Map(START_PLAN.rooms.flatMap((room) => cellsIn(room).map((cell) => [cellNumber(cell), room.use] as const)))
const roomAt = (cell: Cell): Use => uses.get(cellNumber(cell)) ?? null
const indoors = (use: Use): boolean => use === 'sales' || use === 'back'
/** È già dentro l'edificio. */
export const isInside = (cell: Cell): boolean => indoors(roomAt(cell))

const edgeKey = ({ col, row, side }: Edge): string => `${col} ${row} ${side}`
const along = (edge: Edge, by: number): Edge => (edge.side === 'north' ? { ...edge, col: edge.col + by } : { ...edge, row: edge.row + by })
/** La casella dall'altra parte di un bordo. */
const beyond = (edge: Edge): Cell => ({ col: edge.col - (edge.side === 'west' ? 1 : 0), row: edge.row - (edge.side === 'north' ? 1 : 0), floor: edge.floor })

/** Muri pieni verso l'esterno, divisori fra sala e retro, e le aperture di CO-08. */
function edgesOf(): StructureLook['edges'] {
  const openings = new Map(START_PLAN.openings.flatMap((opening) => {
    const width = getStructure(opening.piece).width ?? 1
    return Array.from({ length: width }, (_, i) => [edgeKey(along(opening.edge, i)), opening] as const)
  }))
  const edges: StructureLook['edges'][number][] = []
  for (let row = 1; row <= ROWS; row++) for (let col = 1; col <= COLUMNS; col++) for (const side of ['north', 'west'] as const) {
    const edge: Edge = { col, row, floor: 0, side }
    const here = roomAt(edge), there = roomAt(beyond(edge))
    if (here === there || !(indoors(here) || indoors(there))) continue
    const opening = openings.get(edgeKey(edge))
    if (!opening) edges.push({ edge, piece: indoors(here) && indoors(there) ? 'structure-partition' : 'structure-wall', opens: false, back: 0 })
    // un'apertura larga due bordi si scrive una volta sola, dal suo bordo più a nord o più a ovest
    else if (edgeKey(opening.edge) === edgeKey(edge)) edges.push({ edge, piece: opening.piece, opens: true, back: 0 })
  }
  return edges
}

export function structureLook(): StructureLook {
  const rooms = new Uint16Array(COLUMNS * ROWS)
  START_PLAN.rooms.forEach((room, index) => { for (const cell of cellsIn(room)) rooms[cellNumber(cell)] = index + 1 })
  return {
    rooms: [rooms], uses: START_PLAN.rooms.map(({ use }) => use), edges: edgesOf(),
    floorTints: [new Uint8Array(COLUMNS * ROWS).fill(255)], wallTints: [], lots: [0],
    dockCells: START_PLAN.crates, truckPath: cellsIn(START_PLAN.truckWay),
  }
}

// ---------------------------------------------------------------- camminare

const [LOT_FIRST, LOT_LAST] = [lot(1, 1), lot(24, 18)]
const inLot = ({ col, row }: Cell): boolean => col >= LOT_FIRST.col && col <= LOT_LAST.col && row >= LOT_FIRST.row && row <= LOT_LAST.row
/** I clienti stanno in sala, sul marciapiede e sul vialetto (CO-12). */
const forCustomers = new Set([START_PLAN.sidewalk, START_PLAN.path, START_PLAN.rooms[0]].flatMap(cellsIn).map(cellNumber))
const closed = new Set(edgesOf().filter(({ opens }) => !opens).map(({ edge }) => edgeKey(edge)))

/** Le quattro caselle accanto, nell'ordine di PA-116: nord, est, sud, ovest. Ognuna con il bordo che le divide. */
function around(cell: Cell): { readonly cell: Cell; readonly edge: Edge }[] {
  const { col, row, floor } = cell
  const south: Cell = { col, row: row + 1, floor }, east: Cell = { col: col + 1, row, floor }
  return [
    { cell: { col, row: row - 1, floor }, edge: { col, row, floor, side: 'north' } }, { cell: east, edge: { ...east, side: 'west' } },
    { cell: south, edge: { ...south, side: 'north' } }, { cell: { col: col - 1, row, floor }, edge: { col, row, floor, side: 'west' } },
  ]
}

/** Le caselle accanto a un gruppo di caselle, senza un muro in mezzo: da lì si monta un pacco e si prende un collo (PA-117, ME-104). */
export function cellsAround(cells: readonly Cell[]): Cell[] {
  const inside = new Set(cells.map(cellNumber)), beside = new Map<number, Cell>()
  for (const { cell, edge } of cells.flatMap(around)) if (!inside.has(cellNumber(cell)) && !closed.has(edgeKey(edge))) beside.set(cellNumber(cell), cell)
  return [...beside.values()]
}

/** Le strade del lotto. Per un negozio finto bastano: la più corta, che va dritta finché può. Quelle vere sono in regole.md, 8. */
export class Roads {
  private readonly taken: ReadonlySet<number>
  constructor(taken: Iterable<Cell>) { this.taken = new Set([...taken].map(cellNumber)) }

  free(cell: Cell, customer: boolean): boolean {
    return inLot(cell) && !this.taken.has(cellNumber(cell)) && (!customer || forCustomers.has(cellNumber(cell)))
  }

  /** Le caselle da `from` a `to`, senza la prima. `null` se non ci si arriva. */
  path(from: Cell, to: Cell, customer: boolean): Cell[] | null {
    if (!this.free(to, customer)) return null
    const far = new Map([[cellNumber(to), 0]])
    for (const queue = [to]; queue.length && !far.has(cellNumber(from));) {
      const cell = queue.shift() as Cell
      for (const next of around(cell)) {
        if (closed.has(edgeKey(next.edge)) || far.has(cellNumber(next.cell)) || !(this.free(next.cell, customer) || cellNumber(next.cell) === cellNumber(from))) continue
        far.set(cellNumber(next.cell), (far.get(cellNumber(cell)) ?? 0) + 1)
        queue.push(next.cell)
      }
    }
    let left = far.get(cellNumber(from))
    if (left === undefined) return null
    const path: Cell[] = []
    for (let cell = from, way = -1; left > 0; left--) {
      const steps = around(cell)
      const good = steps.map((step) => !closed.has(edgeKey(step.edge)) && far.get(cellNumber(step.cell)) === (left ?? 0) - 1)
      if (way < 0 || !good[way]) way = good.indexOf(true)
      cell = steps[way].cell
      path.push(cell)
    }
    return path
  }
}

// ---------------------------------------------------------------- davanti a un arredo

export interface Point { readonly x: number; readonly z: number }
/** Da dove si usa una cosa: la casella in cui ci si ferma, e il punto verso cui ci si gira. */
export interface Spot { readonly stand: Cell; readonly look: Point }

/** Per ogni fronte, dove sta la destra di chi guarda l'arredo da davanti, e dove sta il davanti. */
const SIDES: Readonly<Record<Facing, { readonly right: Point; readonly front: Point }>> = {
  0: { right: { x: -1, z: 0 }, front: { x: 0, z: -1 } }, 1: { right: { x: 0, z: -1 }, front: { x: 1, z: 0 } },
  2: { right: { x: 1, z: 0 }, front: { x: 0, z: 1 } }, 3: { right: { x: 0, z: 1 }, front: { x: -1, z: 0 } },
}

/** La casella davanti alla colonna `column` di un lato, contata da sinistra guardando quel lato. */
function before(place: Place, { width, depth }: FurnitureModel, back: boolean, column: number): Spot {
  const { right, front } = SIDES[place.facing], turned = place.facing % 2 === 1
  const center: Point = { x: place.col - 1 + (turned ? depth : width) / 2, z: place.row - 1 + (turned ? width : depth) / 2 }
  const side = back ? -1 : 1, x = side * (column + 0.5 - width / 2), z = side * (depth / 2 + 0.5)
  const look: Point = { x: center.x + right.x * x, z: center.z + right.z * x }
  return { stand: { col: Math.floor(look.x + front.x * z) + 1, row: Math.floor(look.z + front.z * z) + 1, floor: place.floor }, look }
}

/** Davanti a un ripiano (PA-124). Se da un lato i ripiani sono meno delle caselle vanno bene tutte: `who` ne sceglie una. */
export function shelfSpot(place: Place, model: FurnitureModel, shelf: number, who: number): Spot {
  const twoSides = model.staff === 'both', count = twoSides ? model.shelves / 2 : model.shelves
  const back = twoSides && shelf > count, index = (shelf - 1) % count
  return before(place, model, back, count < model.width ? who % model.width : Math.ceil(((index + 0.5) * model.width) / count) - 1)
}
/** Davanti a una cassa, o dietro, dove sta chi serve. */
export const checkoutSpot = (place: Place, model: FurnitureModel, back: boolean): Spot => before(place, model, back, 0)
