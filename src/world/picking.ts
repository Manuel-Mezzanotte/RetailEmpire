// Che cosa c'è sotto il puntatore (docs/tecnica/negozio-3d.md, 6.2): uno sguardo che va dall'occhio al pavimento. Calcolo puro.
import type { Edge } from '../shared/basics'
import type { Standing as Spot } from './grid'
import { fromGround } from './grid'
import type { Model, Shape } from './model'
import { WALL } from './plain'

/** Uno sguardo: dall'occhio al punto del pavimento che ha sotto. Dove incontra una cosa si dice con un numero: 0 è l'occhio, 1 il pavimento. */
export interface Gaze { readonly eye: { readonly x: number; readonly y: number; readonly z: number }; readonly ground: { readonly x: number; readonly z: number } }
/** Una scatola dritta, nelle misure della cosa a cui appartiene. */
export interface Box { readonly minX: number; readonly maxX: number; readonly minY: number; readonly maxY: number; readonly minZ: number; readonly maxZ: number }

/** Un bordo di casella, e da che lato lo si guarda: 0 da nord o da ovest, 1 dall'altra parte. */
export interface EdgeSeen { readonly edge: Edge; readonly side: 0 | 1 }
/** Un muro: quanto sporge dalla linea del suo bordo, prima a nord o a ovest e poi dall'altra parte, e quanto è alto adesso. In metri. */
export interface Standing { readonly into: readonly [before: number, after: number]; readonly high: number }

/**
 * Il primo muro che lo sguardo incontra prima di toccare terra. Si guardano solo le linee della griglia che attraversa più in basso di un
 * muro: una decina al massimo.
 */
export function wallUnder({ eye, ground }: Gaze, floor: number, wallAt: (edge: Edge) => Standing | null): (EdgeSeen & { readonly part: number }) | null {
  let nearest = Infinity, seen: ReturnType<typeof wallUnder> = null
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
        if (enters <= Math.min(outside, past, 1) && enters < nearest) { nearest = enters; seen = { edge, side: step > 0 ? 0 : 1, part: enters } }
      }
    }
  }
  return seen
}

const between = (least: number, value: number, most: number): number => Math.max(least, Math.min(value, most))
/** Fra quali punti del suo cammino, da 0 a 1, lo sguardo sta fra due linee parallele. */
function spanOf(from: number, way: number, low: number, high: number): [enters: number, leaves: number] {
  // chi va dritto resta fra le due linee, o ne resta fuori
  if (!way) return from >= low && from <= high ? [-Infinity, Infinity] : [Infinity, -Infinity]
  const a = (low - from) / way, b = (high - from) / way
  return a < b ? [a, b] : [b, a]
}

/** Lo stesso sguardo, detto nelle misure di una cosa posata. `wide`: di quanto è stretta rispetto al suo modello. */
export function gazeAt(at: Pick<Spot, 'x' | 'z' | 'turn'>, { eye, ground }: Gaze, wide = 1): Gaze {
  const from = fromGround(at, eye.x, eye.z), to = fromGround(at, ground.x, ground.z)
  return { eye: { x: from.x / wide, y: eye.y, z: from.z / wide }, ground: { x: to.x / wide, z: to.z / wide } }
}

/** Dove lo sguardo entra in una scatola: 0 se l'occhio ci sta già dentro, `null` se non la tocca. */
export function intoBox({ eye, ground }: Gaze, { minX, maxX, minY, maxY, minZ, maxZ }: Box): number | null {
  const [left, right] = spanOf(eye.x, ground.x - eye.x, minX, maxX), [top, bottom] = spanOf(eye.y, -eye.y, minY, maxY), [near, far] = spanOf(eye.z, ground.z - eye.z, minZ, maxZ)
  const part = Math.max(0, left, top, near)
  return part <= Math.min(right, bottom, far) ? part : null
}

/** Dove lo sguardo incontra la prima faccia di una forma, da qualunque lato la guardi. `Infinity`: non ne incontra. */
export function intoShape({ eye, ground }: Gaze, { at, index }: Pick<Shape, 'at' | 'index'>): number {
  const wayX = ground.x - eye.x, wayY = -eye.y, wayZ = ground.z - eye.z
  let nearest = Infinity
  // Möller e Trumbore: una faccia alla volta, senza preparare niente
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3
    const oneX = at[b] - at[a], oneY = at[b + 1] - at[a + 1], oneZ = at[b + 2] - at[a + 2], twoX = at[c] - at[a], twoY = at[c + 1] - at[a + 1], twoZ = at[c + 2] - at[a + 2]
    const pX = wayY * twoZ - wayZ * twoY, pY = wayZ * twoX - wayX * twoZ, pZ = wayX * twoY - wayY * twoX, flat = oneX * pX + oneY * pY + oneZ * pZ
    if (!flat) continue
    const sX = eye.x - at[a], sY = eye.y - at[a + 1], sZ = eye.z - at[a + 2], u = (sX * pX + sY * pY + sZ * pZ) / flat
    if (u < 0) continue
    const qX = sY * oneZ - sZ * oneY, qY = sZ * oneX - sX * oneZ, qZ = sX * oneY - sY * oneX, v = (wayX * qX + wayY * qY + wayZ * qZ) / flat
    if (v < 0 || u + v > 1) continue
    const part = (twoX * qX + twoY * qY + twoZ * qZ) / flat
    if (part >= 0 && part <= 1 && part < nearest) nearest = part
  }
  return nearest
}

/** Quanto è alto, e quanto può sporgere, il bordo di un'asse con il suo cartellino: conta con la merce che ha sopra. In metri. */
const RAIL = { high: 0.05, out: 0.06 }
/** Un modello, pronto per chi lo punta: la scatola che contiene tutto, e il posto della merce ripiano per ripiano. */
interface Solid { readonly box: Box; readonly shelves: readonly { readonly shelf: number; readonly back: boolean; readonly box: Box }[] }
const solids = new WeakMap<object, Solid>()

function solidOf(model: Pick<Model, 'near' | 'boards'>): Solid {
  const before = solids.get(model)
  if (before) return before
  const { near: { opaque, glass }, boards } = model
  const shelves = boards.map(({ shelf, x, y, z, width, depth, clear, back }) => {
    // il bordo dell'asse arriva fin dove finisce l'aria del ripiano sotto
    const under = boards.filter((other) => other.back === back && other.y < y && Math.abs(other.x - x) < width / 2).map((other) => other.y + other.clear)
    return { shelf, back, box: { minX: x - width / 2, maxX: x + width / 2, minY: Math.max(y - RAIL.high, ...under.filter((top) => top <= y)), maxY: y + clear, minZ: z - depth / 2, maxZ: z + depth / 2 } }
  })
  const box = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity, minZ: Infinity, maxZ: -Infinity }
  const add = (x: number, y: number, z: number): void => {
    box.minX = Math.min(box.minX, x); box.maxX = Math.max(box.maxX, x); box.minY = Math.min(box.minY, y); box.maxY = Math.max(box.maxY, y); box.minZ = Math.min(box.minZ, z); box.maxZ = Math.max(box.maxZ, z)
  }
  for (const shape of [opaque, glass]) if (shape) for (let i = 0; i < shape.at.length; i += 3) add(shape.at[i], shape.at[i + 1], shape.at[i + 2])
  for (const { box: { minX, maxX, minY, maxY, minZ, maxZ } } of shelves) { add(minX, minY, minZ); add(maxX, maxY, maxZ) }
  const made = { box, shelves }
  solids.set(model, made)
  return made
}

/**
 * Dove lo sguardo incontra un arredo, e su che ripiano. Un ripiano conta anche se è vuoto o dietro un vetro, e il bordo della sua asse con
 * lui; un montante, un fianco o lo schienale sono l'arredo e basta. `null`: ci passa accanto, o in mezzo. `gaze` è nelle misure dell'arredo.
 */
export function intoModel(gaze: Gaze, model: Pick<Model, 'near' | 'boards'>): { readonly part: number; readonly shelf: number | null } | null {
  const { box, shelves } = solidOf(model), { opaque, glass } = model.near
  if (intoBox(gaze, box) === null) return null
  const solid = opaque ? intoShape(gaze, opaque) : Infinity
  let part = solid, shelf: number | null = null
  for (const one of shelves) {
    const into = intoBox(gaze, one.box)
    if (into !== null && into < part) { part = into; shelf = one.shelf }
  }
  // prima dell'aria di un ripiano c'è il bordo di un'asse: è di chi sta a quell'altezza
  if (shelf === null && solid <= 1) {
    const { eye, ground } = gaze, x = eye.x + (ground.x - eye.x) * solid, y = eye.y * (1 - solid), z = eye.z + (ground.z - eye.z) * solid
    shelf = shelves.find(({ back, box: { minX, maxX, minY, maxY, minZ, maxZ } }) => {
      const out = back ? minZ - z : z - maxZ
      return x >= minX && x <= maxX && y >= minY && y < maxY && out >= -0.001 && out <= RAIL.out
    })?.shelf ?? null
  }
  part = Math.min(part, glass ? intoShape(gaze, glass) : Infinity)
  return part <= 1 ? { part, shelf } : null
}
