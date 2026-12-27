// Il sole attraverso una forma (M32). Nell'ombra il gioco disegna solo le facce girate dall'altra parte rispetto al sole: così una faccia non fa
// ombra su sé stessa. Un raggio che entra da una faccia e poi non ne incontra nessuna girata dall'altra parte, perché lì il pezzo è aperto, arriva a
// terra e lascia un punto chiaro in mezzo all'ombra.
import type { Model, Shape, Vec3 } from './glb'
import { dressed, type Problem } from './rules'

/** Da dove viene il sole del gioco, negli assi del gioco: gli stessi numeri di `src/world/light.ts`. */
export const SUN: Vec3 = [-18, 42, 24]
/** Quanto è grande un quadratino dell'ombra, in metri. */
const DOT = 0.01
/** Quanto deve arrivare da davanti il sole su un muro, da 0 a 1, perché la sua luce conti: più di taglio di così, quasi non lo illumina. Vale anche per chi guarda. */
const FRONT = 0.2
/** Da dove si guarda a terra: 48 gradi dalla verticale, da otto parti. */
const VIEWS = Array.from({ length: 8 }, (_, i): Vec3 => [Math.tan((48 * Math.PI) / 180) * Math.sin((i * Math.PI) / 4 + 0.13), 1, Math.tan((48 * Math.PI) / 180) * Math.cos((i * Math.PI) / 4 + 0.13)])

type Part = Pick<Shape, 'position' | 'index'> & Partial<Pick<Shape, 'glass'>>
/** Su che cosa sta una forma: il pavimento, a una certa altezza, o il muro che ha dietro. */
type On = { readonly floor: number } | { readonly wall: number }
export interface Light { /** Quanta parte dell'ombra è bucata, da 0 a 1. */ readonly part: number; /** Quanta luce c'è in mezzo, in centimetri quadrati, nel giro peggiore. */ readonly area: number }

/** I quadratini del pavimento coperti da una forma, guardando lungo `way`: uno da davanti, due dal rovescio, tre da tutt'e due. Il vetro non conta, se non è un muro. */
function cover(dots: Dots, { position, index, glass }: Part, floor: number, [x, y, z]: Vec3, panes: boolean): void {
  const count = position.length / 3, along = new Float64Array(count), across = new Float64Array(count)
  // mezzo quadratino in là, e non preciso: così uno spigolo dritto non passa mai proprio in mezzo a una fila
  for (let i = 0; i < count; i++) {
    const high = position[i * 3 + 1] - floor
    along[i] = (position[i * 3] - (x / y) * high) / DOT + 0.3819
    across[i] = (position[i * 3 + 2] - (z / y) * high) / DOT + 0.618
  }
  for (let t = 0; t < index.length; t += 3) {
    if (glass?.[t / 3] && !panes) continue
    const [i, j, k] = [index[t], index[t + 1], index[t + 2]], area = (along[j] - along[i]) * (across[k] - across[i]) - (across[j] - across[i]) * (along[k] - along[i])
    if (Math.abs(area) < 1e-6) continue
    const side = glass?.[t / 3] ? 3 : area < 0 ? 1 : 2, last = Math.min(dots.maxX, Math.max(along[i], along[j], along[k])), end = Math.min(dots.maxZ, Math.max(across[i], across[j], across[k]))
    for (let b = Math.max(dots.minZ, Math.ceil(Math.min(across[i], across[j], across[k]))); b <= end; b++) for (let a = Math.max(dots.minX, Math.ceil(Math.min(along[i], along[j], along[k]))); a <= last; a++) {
      const u = ((along[j] - a) * (across[k] - b) - (across[j] - b) * (along[k] - a)) / area, v = ((along[k] - a) * (across[i] - b) - (across[k] - b) * (along[i] - a)) / area
      if (u >= 0 && v >= 0 && u + v <= 1) dots.on[(b - dots.minZ) * dots.wide + a - dots.minX] |= side
    }
  }
}
/** Coricata: il muro che aveva dietro diventa il pavimento. */
const laid = ([x, y, z]: Vec3): Vec3 => [x, z, -y]
interface Dots { readonly on: Uint8Array; readonly minX: number; readonly maxX: number; readonly minZ: number; readonly maxZ: number; readonly wide: number }

/** Un pezzo di pavimento grande quanto l'ombra di queste forme, con un bordo vuoto. */
function ground(shapes: readonly Part[], floor: number, [x, y, z]: Vec3): Dots {
  let [minX, maxX, minZ, maxZ] = [Infinity, -Infinity, Infinity, -Infinity]
  for (const { position } of shapes) for (let i = 0; i < position.length; i += 3) {
    const high = position[i + 1] - floor, a = (position[i] - (x / y) * high) / DOT, b = (position[i + 2] - (z / y) * high) / DOT
    minX = Math.min(minX, a); maxX = Math.max(maxX, a); minZ = Math.min(minZ, b); maxZ = Math.max(maxZ, b)
  }
  const size = { minX: Math.floor(minX) - 1, maxX: Math.ceil(maxX) + 2, minZ: Math.floor(minZ) - 1, maxZ: Math.ceil(maxZ) + 2 }, wide = size.maxX - size.minX + 1
  return { ...size, wide, on: new Uint8Array(wide * (size.maxZ - size.minZ + 1)) }
}

/**
 * La luce in mezzo all'ombra di queste forme, girandole sotto il sole.
 * `on`: ciò su cui poggiano. Se c'è, conta solo la luce che si vede: il fondo di un mobile può essere aperto, se poggia a terra. `panes`: i vetri fermano il sole.
 */
export function sunThrough(all: readonly Part[], { turns = 8, on: rests, panes = false }: { turns?: number; on?: On; panes?: boolean } = {}): Light {
  const wall = rests && 'wall' in rests, floor = !rests ? 0 : 'wall' in rests ? rests.wall : rests.floor, facing = ([x, y, z]: Vec3): boolean => !wall || y > FRONT * Math.hypot(x, y, z)
  const shapes = !wall ? all : all.map((shape) => ({ ...shape, position: shape.position.map((_, i, from) => (i % 3 === 0 ? from[i] : i % 3 === 1 ? from[i + 1] : -from[i - 1])) }))
  let dark = 0, light = 0, most = 0
  for (let turn = 0; turn < turns; turn++) {
    const a = (turn * 2 * Math.PI) / turns, from: Vec3 = [SUN[0] * Math.cos(a) + SUN[2] * Math.sin(a), SUN[1], SUN[2] * Math.cos(a) - SUN[0] * Math.sin(a)], sun = wall ? laid(from) : from
    if (!facing(sun)) continue
    const shadow = ground(shapes, floor, sun), { on, wide } = shadow
    for (const shape of shapes) cover(shadow, shape, floor, sun, panes)
    const open = on.map((side) => Number(side === 1))
    if (rests && open.includes(1)) {
      const seen = new Uint8Array(on.length)
      for (const view of wall ? VIEWS.map(laid) : VIEWS) {
        if (!facing(view)) continue
        const over: Dots = { ...shadow, on: new Uint8Array(on.length) }
        for (const shape of shapes) cover(over, shape, floor, view, true)
        for (let i = 0; i < seen.length; i++) if (!over.on[i]) seen[i] = 1
      }
      for (let i = 0; i < open.length; i++) open[i] &= seen[i]
    }
    // conta solo la luce larga almeno due quadratini per due: una riga più sottile sul bordo, nel gioco, non si vede
    const square = (i: number): boolean => open[i] + open[i + 1] + open[i + wide] + open[i + wide + 1] === 4
    let here = 0
    for (let i = wide + 1; i < on.length - wide - 1; i++) {
      if (on[i]) dark++
      if (open[i] && (square(i) || square(i - 1) || square(i - wide) || square(i - wide - 1))) here++
    }
    light += here
    most = Math.max(most, here)
  }
  return { part: dark === 0 ? 0 : light / dark, area: most * DOT * DOT * 10_000 }
}

/** Da vicino nell'ombra di una persona non resta niente di chiaro; da lontano un polsino aperto non si vede. */
const LEAKS = { near: 0.002, far: 0.01 }
/** Quanta luce può restare nell'ombra di una cosa, in centimetri quadrati. */
const SPOT = 4

/** M32: ogni pezzo di una persona è chiuso anche dove guarda in basso. */
export function checkSun(model: Model): Problem[] {
  const pieces = new Set([...model.shapes.keys()].map((name) => name.replace(/_(near|far)$/, ''))), found: Problem[] = []
  for (const piece of pieces) for (const detail of ['near', 'far'] as const) {
    const { part } = sunThrough([dressed(model, piece, detail)])
    if (part > LEAKS[detail]) found.push({ rule: 'M32', text: `${piece}_${detail}: il sole ci passa attraverso, e ${(part * 100).toFixed(1)} punti su 100 della sua ombra sono chiari` })
  }
  return found
}
/** M32 per tutto il resto: un arredo, una confezione, un muro, il camion. Può essere aperto solo dove poggia: sotto o, se è `leaning`, dietro. */
export function checkShade(name: string, shape: Part, { leaning = false, panes = false } = {}): Problem[] {
  const least = shape.position.reduce((low, x, i) => (i % 3 === (leaning ? 2 : 1) ? Math.min(low, x) : low), Infinity)
  const { area } = sunThrough([shape], { turns: leaning ? 8 : 4, on: leaning ? { wall: least } : { floor: least }, panes })
  return area > SPOT ? [{ rule: 'M32', text: `${name}: il sole ci passa attraverso, e nella sua ombra restano ${Math.round(area)} centimetri quadrati di luce` }] : []
}
