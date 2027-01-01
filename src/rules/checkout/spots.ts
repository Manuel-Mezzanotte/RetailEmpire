// Le caselle delle file (docs/tecnica/regole.md, 9). Si ricavano dalla pianta, tutte insieme, e non si salvano: due file non usano mai la
// stessa casella (CL-91).
import { LINE_FROM_DOOR, LINE_LONGEST, LINE_STRAIGHT } from '../../catalog'
import { cellFrom, type Facing, type Id } from '../../shared/basics'
import { cellsToUse } from '../plan/access'
import { FACINGS, apart, cellBeside } from '../plan/cells'
import { isCheckout, isDisplay } from '../plan/kinds'
import type { Plan } from '../plan/plan'

/** Di ogni cassa pronta le caselle della sua fila: la prima è quella da cui si paga. */
export type LineSpots = ReadonlyMap<Id, readonly number[]>
const KNOWN = new WeakMap<Plan, LineSpots>()

export function lineSpots(plan: Plan): LineSpots {
  let spots = KNOWN.get(plan)
  if (!spots) KNOWN.set(plan, spots = findSpots(plan))
  return spots
}

/**
 * Prima qualche casella dritta davanti a ognuna, poi si allungano a turno, una casella alla volta. In una corsia solo se non c'è altro posto,
 * vicino a una porta solo se non c'è nemmeno lì, e mai proprio davanti; a parità si va dritti, e se no verso il primo lato libero da nord.
 */
function findSpots(plan: Plan): LineSpots {
  const ready = plan.furniture.filter(({ state }) => state === 'ready'), customers = 'customers'
  const lines = ready.filter(({ model }) => isCheckout(model)).map((piece) => ({ id: piece.id, ahead: piece.place.facing, cells: cellsToUse(plan, piece, customers).slice(0, 1) }))
  const used = new Set(lines.flatMap(({ cells }) => cells)), aisles = new Set(ready.filter(({ model }) => isDisplay(model)).flatMap((piece) => cellsToUse(plan, piece, customers)))
  const doors = plan.doors.flatMap(({ cells }) => cells), isByDoor = (cell: number): boolean => doors.some((door) => apart(cellFrom(door), cellFrom(cell)) < LINE_FROM_DOOR)
  const discomfort = (cell: number): number => (isByDoor(cell) ? 2 : aisles.has(cell) ? 1 : 0)
  /** La casella accanto, da quel lato, se un cliente ci passa e non è di nessuna fila. */
  const free = (cell: number, side: Facing): number | null => {
    const next = cellBeside(cell, side)
    return (plan.exits[customers][cell] & (1 << side)) !== 0 && !used.has(next) ? next : null
  }
  const add = (cells: number[], next: number): void => { cells.push(next); used.add(next) }
  for (const { ahead, cells } of lines) while (cells.length > 0 && cells.length <= LINE_STRAIGHT) {
    const next = free(cells[cells.length - 1], ahead)
    if (next === null) break
    add(cells, next)
  }
  for (let grows = true; grows;) {
    grows = false
    for (const line of lines) {
      const { cells } = line, last = cells.at(-1)
      if (last === undefined || cells.length >= LINE_LONGEST) continue
      const sides = [line.ahead, ...FACINGS.filter((side) => side !== line.ahead)].flatMap((side) => {
        const next = free(last, side)
        return next === null || doors.includes(next) ? [] : [{ side, next, discomfort: discomfort(next) }]
      })
      if (sides.length === 0) continue
      const best = sides.reduce((least, one) => (one.discomfort < least.discomfort ? one : least))
      add(cells, best.next)
      line.ahead = best.side
      grows = true
    }
  }
  return new Map(lines.map(({ id, cells }) => [id, cells]))
}
