// Le tinte di muri e pavimenti nella partita (CO-39, CO-112): solo le caselle e i bordi dipinti, sempre in ordine. Dipingere non cambia la pianta.
import type { Edge, Tint } from '../../shared/basics'
import type { PaintSpot } from '../../shared/commands'
import type { StructureLook } from '../../shared/frame'
import { UNPAINTED, paintWith } from '../placement'
import type { State } from '../state'
import { FLOOR_CELLS, edgeNumber, edgesFrom } from './cells'
import { structureOf } from './structure'

/** Dipinge, gratis e subito. Dà l'edificio di dopo, o `null` se aveva già quelle tinte. Che si possa lo ha già detto `checkPaint`. */
export function paint(state: State, spots: readonly PaintSpot[], tint: Tint | null): StructureLook | null {
  const { structure, changed } = paintWith(structureOf(state), spots, tint)
  if (changed.length === 0) return null
  state.plan.floorTints = structure.floorTints.flatMap((tints, floor) => Array.from(tints).flatMap((one, cell) => (one === UNPAINTED ? [] : [{ cell: floor * FLOOR_CELLS + cell, tint: one }])))
  state.plan.wallTints = structure.wallTints.map(({ edge: { col, row, floor, side }, tints }) => ({ edge: { col, row, floor, side }, tints: [tints[0], tints[1]] as [Tint | null, Tint | null] }))
    .sort((a, b) => edgeNumber(a.edge) - edgeNumber(b.edge))
  return structure
}

/** Un pezzo largo più di un bordo ha una tinta sola per lato, quella che c'è dove comincia (CO-115, CO-128): si vede già così nella sagoma. */
export function oneTintFor(state: State, edge: Edge, width: number): void {
  if (edgesFrom(edge, width).length < 2) return
  const first = edgeNumber(edge), tints = state.plan.wallTints.find((wall) => edgeNumber(wall.edge) === first)?.tints ?? [null, null]
  for (const side of [0, 1] as const) paint(state, [{ wall: edge, side }], tints[side])
}
