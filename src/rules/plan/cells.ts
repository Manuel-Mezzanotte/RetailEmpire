// Caselle, lati e bordi come numeri (docs/tecnica/regole.md, 7). Le tabelle della pianta hanno una voce per casella, un piano dopo l'altro.
import { COLUMNS, ROWS, cellFrom, cellNumber, type Cell, type Edge, type Facing } from '../../shared/basics'

/** Quante caselle ha un piano. */
export const FLOOR_CELLS = COLUMNS * ROWS
/** Oltre il bordo della griglia non c'è nessuna casella. */
export const NOWHERE = -1

/** Le quattro caselle accanto, nell'ordine di `Facing`: nord, est, sud, ovest. È anche l'ordine che decide i pareggi (PA-116). */
export const SIDES: readonly { readonly col: number; readonly row: number }[] = [
  { col: 0, row: -1 }, { col: 1, row: 0 }, { col: 0, row: 1 }, { col: -1, row: 0 },
]
export const FACINGS = SIDES.map((_, side) => side as Facing)
export const opposite = (side: Facing): Facing => ((side + 2) % SIDES.length) as Facing

/** Se una casella ha un numero: dalla riga 87 in giù c'è la strada, e lì non ne hanno. */
export const onGrid = (cell: Cell): boolean =>
  cell.col >= 1 && cell.col <= COLUMNS && cell.row >= 1 && cell.row <= ROWS && cell.floor >= 0

// Le caselle accanto a ognuna, su un piano solo. Servono a ogni passo di ogni strada: si calcolano una volta, all'avvio.
const NEXT = new Int32Array(FLOOR_CELLS * SIDES.length)
for (let cell = 0; cell < FLOOR_CELLS; cell++) {
  const { col, row } = cellFrom(cell)
  SIDES.forEach((side, index) => {
    const next = { col: col + side.col, row: row + side.row, floor: 0 }
    NEXT[cell * SIDES.length + index] = onGrid(next) ? cellNumber(next) : NOWHERE
  })
}
/** Il numero della casella accanto, sullo stesso piano, o `NOWHERE` se si esce dalla griglia. */
export function cellBeside(number: number, side: Facing): number {
  const inFloor = number % FLOOR_CELLS
  const next = NEXT[inFloor * SIDES.length + side]
  return next === NOWHERE ? NOWHERE : number - inFloor + next
}

/** Quanto sono lontane due caselle, in righe più colonne (CO-124). */
export const apart = (a: Cell, b: Cell): number => Math.abs(a.col - b.col) + Math.abs(a.row - b.row)

/** Da che lato di una casella sta un bordo scritto con quella casella. */
export const sideOf = (edge: Edge): Facing => (edge.side === 'north' ? 0 : opposite(1))
/**
 * Il numero di un bordo: mette in fila i bordi sempre nello stesso ordine. Ce n'è una colonna e una riga più delle caselle: il lato est
 * dell'ultima colonna è il lato ovest di una casella che non esiste.
 */
export const edgeNumber = ({ col, row, floor, side }: Edge): number =>
  ((floor * (ROWS + 1) + row - 1) * (COLUMNS + 1) + col - 1) * 2 + (side === 'west' ? 1 : 0)
/** Le due caselle divise da un bordo: quella con cui è scritto, e quella a nord o a ovest. `NOWHERE` dove finisce la griglia. */
export function cellsAcross(edge: Edge): readonly [here: number, there: number] {
  const { col, row } = SIDES[sideOf(edge)], there = { col: edge.col + col, row: edge.row + row, floor: edge.floor }
  return [onGrid(edge) ? cellNumber(edge) : NOWHERE, onGrid(there) ? cellNumber(there) : NOWHERE]
}
/** Il bordo che sta a un lato di una casella, scritto nell'unico modo che c'è: il lato nord o il lato ovest di una casella. */
export function edgeOf(cell: number, side: Facing): Edge {
  const { col, row, floor } = cellFrom(cell)
  switch (side) {
    case 0: return { col, row, floor, side: 'north' }
    case 1: return { col: col + 1, row, floor, side: 'west' }
    case 2: return { col, row: row + 1, floor, side: 'north' }
    default: return { col, row, floor, side: 'west' }
  }
}
/** I bordi che copre un pezzo di struttura: quello dato è il più a nord, o il più a ovest. */
export const edgesFrom = (edge: Edge, width: number): readonly Edge[] =>
  Array.from({ length: width }, (_, i) => (edge.side === 'north' ? { ...edge, col: edge.col + i } : { ...edge, row: edge.row + i }))

/** Le caselle di un rettangolo, da nord a sud e da ovest a est, quindi già in ordine di numero. */
export function areaCells(area: { readonly at: Cell; readonly width: number; readonly depth: number }): readonly number[] {
  const first = cellNumber(area.at)
  return Array.from({ length: area.width * area.depth }, (_, i) => first + Math.floor(i / area.width) * COLUMNS + (i % area.width))
}

/** Un elenco di caselle in ordine, scritto a tratti: la prima e quante, poi la prima e quante. */
export function toRuns(cells: readonly number[]): number[] {
  const runs: number[] = []
  for (const cell of cells) {
    const last = runs.length - 2
    if (last >= 0 && runs[last] + runs[last + 1] === cell) runs[last + 1]++
    else runs.push(cell, 1)
  }
  return runs
}
export function fromRuns(runs: readonly number[]): number[] {
  const cells: number[] = []
  for (let i = 0; i < runs.length; i += 2) for (let n = 0; n < runs[i + 1]; n++) cells.push(runs[i] + n)
  return cells
}
