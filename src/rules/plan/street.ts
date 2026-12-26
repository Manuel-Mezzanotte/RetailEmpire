// La strada davanti al lotto: da dove arriva e dove sparisce chi viene a piedi (CO-51).
import { BLOCK_ROWS } from '../../catalog'
import { COLUMNS, cellNumber, type Facing } from '../../shared/basics'
import type { Plan } from './plan'
import { arrivalFrom, roadsTo, stepsFrom } from './roads'

/** L'ultima riga dell'isolato, quella lungo la strada. */
export const LAST_ROW: readonly number[] = Array.from({ length: COLUMNS }, (_, i) => cellNumber({ col: 1, row: BLOCK_ROWS, floor: 0 }) + i)

/** Dove sparisce chi se ne va partendo da questa casella: la più vicina dell'ultima riga. Passa dall'ingresso che gli fa fare meno strada. */
export function wayOutFrom(plan: Plan, cell: number, heading: Facing | null = null): number {
  const end = arrivalFrom(roadsTo(plan, LAST_ROW, 'customers'), cell, heading)
  if (end === null) throw new Error(`pianta: dalla casella ${cell} un cliente non arriva alla strada`)
  return end
}
/** Dove compare chi arriva: la casella dell'ultima riga da cui un ingresso è più vicino. */
export function wayInTo(plan: Plan): number {
  const map = roadsTo(plan, LAST_ROW, 'customers')
  let door: number | null = null, least = Number.MAX_SAFE_INTEGER
  for (const { entrance, cells } of plan.doors) if (entrance) for (const cell of cells) {
    const steps = stepsFrom(map, cell)
    if (steps !== null && steps < least) { door = cell; least = steps }
  }
  if (door === null) throw new Error('pianta: dalla strada non si arriva a nessun ingresso')
  return wayOutFrom(plan, door)
}
