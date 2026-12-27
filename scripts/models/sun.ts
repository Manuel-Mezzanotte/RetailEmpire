// Il sole attraverso una forma (M32). Nell'ombra il gioco disegna solo le facce girate dall'altra parte rispetto al sole: così una faccia non fa
// ombra su sé stessa. Un raggio che entra da una faccia e poi non ne incontra nessuna girata dall'altra parte, perché lì il pezzo è aperto, arriva a
// terra e lascia un punto chiaro in mezzo all'ombra.
import { cross, dot, type Model, type Shape, type Vec3 } from './glb'
import { dressed, type Problem } from './rules'

/** Da dove viene il sole del gioco, negli assi del gioco: gli stessi numeri di `src/world/light.ts`. */
export const SUN: Vec3 = [-18, 42, 24]
/** Quanto è grande un quadratino dell'ombra, in metri. */
const DOT = 0.01

/** Quanta parte dell'ombra è bucata, da 0 a 1, girando le forme sotto il sole. Un quadratino chiaro da solo, sul bordo, non conta. */
export function sunThrough(shapes: readonly Pick<Shape, 'position' | 'index'>[], turns = 8): number {
  const reach = Math.max(...shapes.flatMap(({ position }) => [...position].map(Math.abs))) * Math.sqrt(3), side = Math.ceil((reach * 2) / DOT)
  let dark = 0, light = 0
  for (let turn = 0; turn < turns; turn++) {
    const a = (turn * 2 * Math.PI) / turns, sun: Vec3 = [SUN[0] * Math.cos(a) + SUN[2] * Math.sin(a), SUN[1], SUN[2] * Math.cos(a) - SUN[0] * Math.sin(a)]
    const long = Math.hypot(...sun), flat = Math.hypot(sun[0], sun[2]), right: Vec3 = [sun[2] / flat, 0, -sun[0] / flat], up = cross([sun[0] / long, sun[1] / long, sun[2] / long], right)
    const enters = new Uint8Array(side * side), leaves = new Uint8Array(side * side)
    for (const { position, index } of shapes) {
      const place = (way: Vec3): Float64Array => Float64Array.from({ length: position.length / 3 }, (_, i) => dot(way, [position[i * 3], position[i * 3 + 1], position[i * 3 + 2]]) / DOT + side / 2)
      const xs = place(right), ys = place(up)
      for (let t = 0; t < index.length; t += 3) {
        const [i, j, k] = [index[t], index[t + 1], index[t + 2]], area = (xs[j] - xs[i]) * (ys[k] - ys[i]) - (ys[j] - ys[i]) * (xs[k] - xs[i])
        if (Math.abs(area) < 1e-6) continue
        const into = area > 0 ? enters : leaves, last = Math.max(xs[i], xs[j], xs[k]), top = Math.max(ys[i], ys[j], ys[k])
        for (let y = Math.ceil(Math.min(ys[i], ys[j], ys[k])); y <= top; y++) for (let x = Math.ceil(Math.min(xs[i], xs[j], xs[k])); x <= last; x++) {
          const u = ((xs[j] - x) * (ys[k] - y) - (ys[j] - y) * (xs[k] - x)) / area, v = ((xs[k] - x) * (ys[i] - y) - (ys[k] - y) * (xs[i] - x)) / area
          if (u >= 0 && v >= 0 && u + v <= 1) into[y * side + x] = 1
        }
      }
    }
    const open = (i: number): boolean => enters[i] === 1 && leaves[i] === 0
    for (let i = side; i < side * (side - 1); i++) {
      if (enters[i] || leaves[i]) dark++
      if (open(i) && Number(open(i - 1)) + Number(open(i + 1)) + Number(open(i - side)) + Number(open(i + side)) >= 2) light++
    }
  }
  return dark === 0 ? 0 : light / dark
}

/** Da vicino nell'ombra di una persona non resta niente di chiaro; da lontano un polsino aperto non si vede. */
const LEAKS = { near: 0.002, far: 0.01 }
/** M32: ogni pezzo di una persona è chiuso anche dove guarda in basso. */
export function checkSun(model: Model): Problem[] {
  const pieces = new Set([...model.shapes.keys()].map((name) => name.replace(/_(near|far)$/, ''))), found: Problem[] = []
  for (const piece of pieces) for (const detail of ['near', 'far'] as const) {
    const through = sunThrough([dressed(model, piece, detail)])
    if (through > LEAKS[detail]) found.push({ rule: 'M32', text: `${piece}_${detail}: il sole ci passa attraverso, e ${(through * 100).toFixed(1)} punti su 100 della sua ombra sono chiari` })
  }
  return found
}
