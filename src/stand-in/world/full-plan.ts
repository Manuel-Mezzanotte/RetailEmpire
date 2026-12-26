// La pianta piena di CO-E7, ferma: serve a guardare e a misurare il disegno finché non ci sono le regole e le partite pronte.
import { PRODUCTS, START_PLAN, fits, getFurniture, getGoods, holds } from '../../catalog'
import type { CatalogId, Cell, Edge, Facing } from '../../shared/basics'
import { COLUMNS, ROWS, cellNumber, lot } from '../../shared/basics'
import type { FurnitureLook, StructureLook } from '../../shared/frame'
import type { Snapshot } from '../../shared/snapshot'

type Places = readonly (readonly [col: number, row: number])[]
/** Gli arredi nell'ordine dell'esempio. La 037 arriva nella fase 2: al suo posto stanno altre due gondole. */
const PLAN: readonly { readonly model: CatalogId; readonly at: Places; readonly facing: Facing; readonly goods?: readonly CatalogId[] }[] = [
  { model: 'checkout-compact', at: [[9, 9], [9, 7]], facing: 1, goods: ['paper-bags'] },
  { model: 'wall-shelf-small', at: [[2, 2], [3, 2], [4, 2], [5, 2], [6, 2], [7, 2]], facing: 2, goods: ['spaghetti'] },
  { model: 'fridge-double-door', at: [[8, 2], [10, 2]], facing: 2, goods: ['fresh-milk', 'yogurt'] },
  { model: 'wall-shelf-small', at: [[2, 4], [2, 5], [2, 6], [2, 7], [2, 8], [2, 9], [2, 10]], facing: 1 },
  { model: 'gondola-small', at: [[4, 5], [6, 5], [4, 8], [4, 10]], facing: 0 },
  { model: 'storage-rack-small', at: [[16, 2], [17, 2], [18, 2], [19, 2], [20, 2]], facing: 2 },
]

/** I muri e le porte di CO-07: pieni verso l'esterno, divisori fra sala e retro. Lo scarico è all'aperto. */
function startEdges(rooms: Uint16Array): StructureLook['edges'] {
  const indoors = (cell: Cell): string | null => {
    const room = rooms[cellNumber(cell)], found = room ? START_PLAN.rooms[room - 1].use : null
    return found === 'dock' ? null : found
  }
  const openings = new Map<string, CatalogId | null>()
  const key = ({ col, row, side }: Edge): string => `${col} ${row} ${side}`
  for (const { piece, edge } of START_PLAN.openings) {
    openings.set(key(edge), piece)
    // una porta è larga due bordi: il secondo non ha un pezzo suo
    if (piece === 'structure-door') openings.set(key(edge.side === 'north' ? { ...edge, col: edge.col + 1 } : { ...edge, row: edge.row + 1 }), null)
  }
  const edges: { edge: Edge; piece: CatalogId; opens: boolean; back: number }[] = []
  for (let row = 66; row <= 84; row++) for (let col = 48; col <= 72; col++) for (const side of ['north', 'west'] as const) {
    const here = indoors({ col, row, floor: 0 }), there = indoors(side === 'north' ? { col, row: row - 1, floor: 0 } : { col: col - 1, row, floor: 0 })
    if (here === there) continue
    const edge: Edge = { col, row, floor: 0, side }, opening = openings.get(key(edge))
    if (opening === null) continue
    edges.push({ edge, piece: opening ?? (here && there ? 'structure-partition' : 'structure-wall'), opens: !!opening, back: 0 })
  }
  return edges
}

export function startStructure(): StructureLook {
  const rooms = new Uint16Array(COLUMNS * ROWS)
  START_PLAN.rooms.forEach(({ at, width, depth }, i) => {
    for (let row = 0; row < depth; row++) for (let col = 0; col < width; col++) rooms[cellNumber({ col: at.col + col, row: at.row + row, floor: 0 })] = i + 1
  })
  const { truckWay } = START_PLAN
  return {
    rooms: [rooms], uses: START_PLAN.rooms.map(({ use }) => use), edges: startEdges(rooms),
    floorTints: [new Uint8Array(COLUMNS * ROWS).fill(255)], wallTints: [], lots: [0], dockCells: START_PLAN.crates,
    truckPath: Array.from({ length: truckWay.width * truckWay.depth }, (_, i) => ({ col: truckWay.at.col + (i % truckWay.width), row: truckWay.at.row + Math.floor(i / truckWay.width), floor: 0 })),
  }
}

/** I ripiani di un arredo, pieni: ognuno con il prossimo prodotto dell'elenco. */
function full(model: CatalogId, goods: readonly CatalogId[], from: number): FurnitureLook['shelves'] {
  const known = getFurniture(model)
  if (!known.keeps || !goods.length) return []
  return Array.from({ length: known.shelves }, (_, i) => {
    const product = goods[(from + i) % goods.length]
    return { product, units: holds(known, getGoods(product)) }
  })
}

/** Il negozio pieno e fermo, senza nessuno dentro. */
export function fullPlan(): Snapshot {
  const furniture: { slot: number; now: FurnitureLook; icon: null }[] = [], numbers = new Map<CatalogId, number>()
  const put = (model: CatalogId, cell: Cell, facing: Facing, shelves: FurnitureLook['shelves'] = []): void => {
    const number = (numbers.get(model) ?? 0) + 1, id = furniture.length + 1
    numbers.set(model, number)
    furniture.push({ slot: id, icon: null, now: { id, model, number, place: { ...cell, facing }, state: 'ready', shelves } })
  }
  const { sidewalk, path, parking } = START_PLAN
  for (const area of [sidewalk, path]) for (let row = 0; row < area.depth; row++) for (let col = 0; col < area.width; col++) put('sidewalk', { ...area.at, col: area.at.col + col, row: area.at.row + row }, 2)
  for (const { at } of parking) put('parking-space', at, 2)
  const goodsFor = new Map<CatalogId, readonly CatalogId[]>()
  let next = 0
  for (const { model, at, facing, goods } of PLAN) {
    const entry = getFurniture(model)
    const list = goods ?? goodsFor.get(model) ?? PRODUCTS.filter((product) => product.phase === 1 && fits(entry, product)).map(({ id }) => id)
    goodsFor.set(model, list)
    for (const [col, row] of at) {
      put(model, lot(col, row), facing, full(model, list, next))
      next += entry.shelves
    }
  }
  return {
    step: 1, now: 600_000, pace: 1, paused: false, balance: 1_500_000,
    shop: { name: 'Prova', symbol: 0, main: 24, second: 25, sign: 'structure-store-sign', state: 'open' },
    structure: startStructure(), furniture, prices: Object.fromEntries(PRODUCTS.filter(({ phase }) => phase === 1).map(({ id, cost }) => [id, Math.round(cost * 1.5)])),
    dock: [null, null, null, null, null, null], cargo: [], people: [], segments: new ArrayBuffer(0), count: 0, path: new Uint16Array(),
  }
}
