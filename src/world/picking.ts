// Che cosa c'è sotto il puntatore (docs/tecnica/negozio-3d.md, 6.2): un raggio che va dall'occhio al pavimento. Calcolo puro.
import type { Edge } from '../shared/basics'
import { WALL } from './plain'

/** Un bordo di casella, e da che lato lo si guarda: 0 da nord o da ovest, 1 dall'altra parte. */
export interface EdgeSeen { readonly edge: Edge; readonly side: 0 | 1 }

/**
 * Il primo muro che il raggio incontra prima di toccare terra. `highAt`: quanto è alto il muro di un bordo, in metri; 0 se non c'è.
 * Il raggio passa da una linea della griglia all'altra: quelle che attraversa più in basso di un muro sono una decina al massimo.
 */
export function wallUnder(eye: { readonly x: number; readonly y: number; readonly z: number }, ground: { readonly x: number; readonly z: number }, floor: number, highAt: (edge: Edge) => number): EdgeSeen | null {
  let nearest = Infinity, seen: EdgeSeen | null = null
  for (const west of [true, false]) {
    const from = west ? eye.x : eye.z, way = (west ? ground.x : ground.z) - from
    if (!way) continue
    // di quanto il raggio scende mentre attraversa lo spessore di un muro: anche la sua cima è muro
    const top = (WALL.thick * eye.y) / Math.abs(way), side = way > 0 ? 0 : 1, step = way > 0 ? 1 : -1
    // da dove è più in basso del muro più alto, fino a terra
    const start = from + way * Math.max(0, 1 - (WALL.high + top) / eye.y), last = from + way
    for (let line = way > 0 ? Math.ceil(start) : Math.floor(start); step * line <= step * last; line += step) {
      const part = (line - from) / way
      if (part >= nearest) break
      const across = west ? eye.z + (ground.z - eye.z) * part : eye.x + (ground.x - eye.x) * part, cell = Math.floor(across) + 1
      const edge: Edge = west ? { col: line + 1, row: cell, floor, side: 'west' } : { col: cell, row: line + 1, floor, side: 'north' }
      const high = highAt(edge)
      if (high && eye.y * (1 - part) <= high + top) { nearest = part; seen = { edge, side }; break }
    }
  }
  return seen
}
