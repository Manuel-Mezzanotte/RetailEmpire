// Che cosa c'è sotto il puntatore (docs/tecnica/negozio-3d.md, 6.2): uno sguardo che va dall'occhio al pavimento. Calcolo puro.
import type { Edge } from '../shared/basics'
import { WALL } from './plain'

/** Un bordo di casella, e da che lato lo si guarda: 0 da nord o da ovest, 1 dall'altra parte. */
export interface EdgeSeen { readonly edge: Edge; readonly side: 0 | 1 }
/** Un muro: quanto sporge dalla linea del suo bordo, prima a nord o a ovest e poi dall'altra parte, e quanto è alto adesso. In metri. */
export interface Standing { readonly into: readonly [before: number, after: number]; readonly high: number }

/**
 * Il primo muro che lo sguardo incontra prima di toccare terra. Si guardano solo le linee della griglia che attraversa più in basso di un
 * muro: una decina al massimo.
 */
export function wallUnder(eye: { readonly x: number; readonly y: number; readonly z: number }, ground: { readonly x: number; readonly z: number }, floor: number, wallAt: (edge: Edge) => Standing | null): EdgeSeen | null {
  let nearest = Infinity, seen: EdgeSeen | null = null
  for (const west of [true, false]) {
    const from = west ? eye.x : eye.z, way = (west ? ground.x : ground.z) - from, along = west ? eye.z : eye.x, slide = (west ? ground.z : ground.x) - along
    // lungo un muro si vede solo il suo taglio
    if (!way) continue
    const step = Math.sign(way), low = Math.max(0, 1 - WALL.high / eye.y), first = from + way * low - step * WALL.thick, last = from + way + step * WALL.thick
    for (let line = step > 0 ? Math.ceil(first) : Math.floor(first); step * line <= step * last; line += step) {
      // le caselle che lo sguardo sfiora mentre attraversa lo spessore: quasi sempre una, due vicino a un incrocio
      const [start, end] = [-step, step].map((edge) => Math.floor(along + slide * between(low, (line + edge * WALL.thick - from) / way, 1)))
      for (let cell = Math.min(start, end); cell <= Math.max(start, end); cell++) {
        const edge: Edge = west ? { col: line + 1, row: cell + 1, floor, side: 'west' } : { col: cell + 1, row: line + 1, floor, side: 'north' }, wall = wallAt(edge)
        if (!wall) continue
        const { into: [before, after], high } = wall
        const [across, outside] = spanOf(from, way, line - before, line + after), [beside, past] = spanOf(along, slide, cell, cell + 1)
        const enters = Math.max(across, beside, 1 - high / eye.y)
        if (enters <= Math.min(outside, past, 1) && enters < nearest) { nearest = enters; seen = { edge, side: step > 0 ? 0 : 1 } }
      }
    }
  }
  return seen
}

const between = (least: number, value: number, most: number): number => Math.max(least, Math.min(value, most))
/** Fra quali punti del suo cammino, da 0 a 1, lo sguardo sta fra due linee parallele. */
function spanOf(from: number, way: number, low: number, high: number): [enters: number, leaves: number] {
  // chi va dritto resta fra le due linee da cui è partito
  if (!way) return [-Infinity, Infinity]
  const a = (low - from) / way, b = (high - from) / way
  return a < b ? [a, b] : [b, a]
}
