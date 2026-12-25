// Le caselle più vicine a un punto (CO-124, SC-38): le usano chi viene spostato da una posa e chi clicca su una casella occupata.
import { cellFrom, type Cell } from '../../shared/basics'
import { FLOOR_CELLS, apart } from '../plan/cells'

/**
 * Fra quelle dello stesso piano che vanno bene, le più vicine contate in righe più colonne, anche attraverso arredi e muri. Sono in
 * ordine di numero: la prima è la più a nord e, sulla stessa riga, la più a ovest.
 */
export function nearestCells(from: Cell, fits: (cell: number) => boolean): readonly number[] {
  const first = from.floor * FLOOR_CELLS
  let nearest: number[] = [], distance = -1
  for (let cell = first; cell < first + FLOOR_CELLS; cell++) {
    if (!fits(cell)) continue
    const steps = apart(cellFrom(cell), from)
    if (distance < 0 || steps < distance) { nearest = [cell]; distance = steps }
    else if (steps === distance) nearest.push(cell)
  }
  return nearest
}
