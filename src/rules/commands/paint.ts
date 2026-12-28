// «Dipingi» (CO-112, CO-113, CO-115): pareti e pavimenti cambiano tinta subito, gratis, e non serve nessuno che lo faccia.
import type { Cell, Edge } from '../../shared/basics'
import type { PaintSpot } from '../../shared/commands'
import { TINTS } from '../../shared/tints'
import { checkPaint } from '../placement'
import { paint as paintPlan } from '../plan/paint'
import { structureOf } from '../plan/structure'
import { either, list, maybe, object, oneOf, whole, type Shape } from '../saves/shape'
import { cell, edge } from '../saves/shared-shapes'
import { tell } from '../view/news'
import { rule } from './rule'

const floor = object<{ floor: Cell }>({ floor: cell }), wall = object<{ wall: Edge; side: 0 | 1 }>({ wall: edge, side: oneOf(0, 1) })
const spot: Shape<PaintSpot> = either(floor, either(wall, object<{ room: Cell; all: 'floor' | 'walls' }>({ room: cell, all: oneOf('floor', 'walls') })))

export const paint = rule<'paint'>({
  parts: { spots: list(spot), tint: maybe(whole) },
  check(state, { spots, tint }) {
    // una delle trenta (AS-26), o il colore di partenza (CO-119)
    return tint !== null && TINTS[tint] === undefined ? { code: 'impossible' } : checkPaint(structureOf(state), spots)
  },
  run(state, { spots, tint }) {
    const structure = paintPlan(state, spots, tint)
    if (structure) tell(state, { is: 'structure', at: state.now, structure })
  },
})
