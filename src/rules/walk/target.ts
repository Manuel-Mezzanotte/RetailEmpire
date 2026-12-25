// Dove va il proprietario quando si clicca su una casella (SC-38; docs/tecnica/regole.md, 8).
import { cellFrom, cellNumber, type Cell } from '../../shared/basics'
import { FLOOR_CELLS, apart, onGrid } from '../plan/cells'
import { canStand, planOf, type Plan } from '../plan/plan'
import { arrivalFrom, roadsTo } from '../plan/roads'
import type { PersonState, State } from '../state'
import { walkersOf } from './walk'

/** Se è una casella di un piano che c'è. Può stare anche fuori dalla griglia: chi clicca sulla strada ha cliccato fuori. */
export const isCell = (plan: Plan, { col, row, floor }: Cell): boolean =>
  [col, row, floor].every((value) => Number.isSafeInteger(value)) && floor >= 0 && floor * FLOOR_CELLS < plan.rooms.length

/**
 * Le caselle fra cui scegliere: quella cliccata, se è libera. Altrimenti le libere più vicine, contate in righe più colonne, nella
 * stessa stanza; o fuori, se il clic era fuori. *Perché la stessa stanza:* dietro uno scaffale a parete c'è il piazzale.
 */
function nearestFree(plan: Plan, clicked: Cell): readonly number[] {
  const number = onGrid(clicked) ? cellNumber(clicked) : null
  if (number !== null && canStand(plan, number, 'squad')) return [number]
  const room = number === null ? 0 : plan.rooms[number]
  const first = clicked.floor * FLOOR_CELLS
  let nearest: number[] = [], distance = -1
  for (let cell = first; cell < first + FLOOR_CELLS; cell++) {
    if (plan.rooms[cell] !== room || !canStand(plan, cell, 'squad')) continue
    const steps = apart(cellFrom(cell), clicked)
    if (distance < 0 || steps < distance) { nearest = [cell]; distance = steps }
    else if (steps === distance) nearest.push(cell)
  }
  return nearest
}

/** La casella in cui andare; a parità di distanza quella con la strada più corta. `null` se da qui non si arriva (PA-38). */
export function targetFor(state: State, person: PersonState, clicked: Cell): number | null {
  const plan = planOf(state)
  return arrivalFrom(roadsTo(plan, nearestFree(plan, clicked), walkersOf(person)), person.cell)
}
