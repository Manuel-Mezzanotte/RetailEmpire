// Le forme si adattano ai muri (docs/tecnica/modelli.md, 2; docs/tecnica/negozio-3d.md, 5.1). Un muro fra due stanze entra di 4 cm nelle
// caselle accanto: lì un arredo si stringe di quei centimetri, con le assi, le ante e i posti. E le teste dei muri si tirano appena
// indietro, perché due facce sullo stesso piano sfarfallano. Calcolo puro.
import type { Extent } from './grid'
import { merge } from './merge'
import type { Board, Form, Model, Shape } from './model'
import type { Tight } from './walls'

/** Il filo davanti delle assi: di lì in avanti non si muove niente, e la mano arriva dove arrivava. */
function frontOf({ boards }: Model, depth: number): number {
  const edges = boards.filter(({ back }) => !back).map(({ z, depth: deep }) => z + deep / 2)
  return edges.length ? Math.max(...edges) : depth / 2
}
/** Quanto è largo e fin dove arriva dietro un arredo, senza le ante. */
function sidesOf({ near: { opaque } }: Model): { readonly left: number; readonly right: number; readonly back: number } {
  let left = 0, right = 0, back = 0
  if (opaque) for (let i = 0; i < opaque.at.length / 3; i++) {
    if (opaque.data[i * 4 + 1]) continue
    left = Math.min(left, opaque.at[i * 3]); right = Math.max(right, opaque.at[i * 3]); back = Math.min(back, opaque.at[i * 3 + 2])
  }
  return { left, right, back }
}
/** Meno aria di così, in metri, fra un arredo e il muro è una fessura: lì si allarga fino a toccarlo. Di più, è un arredo più piccolo delle sue caselle. */
const CRACK = 0.03
/** Fin dove arriva un lato, sapendo dove sta la faccia del muro. */
const reachTo = (side: number, wall: number | null): number => (wall !== null && Math.abs(side) > wall - CRACK ? Math.sign(side) * wall : side)

/** L'arredo che tocca i muri che ha di fianco e dietro, senza entrarci. Se va già bene com'è, lo stesso oggetto. */
export function tightened(model: Model, { width, depth }: Extent, { left, right, back }: Tight): Model {
  const sides = sidesOf(model), face = (size: number, into: number | null): number | null => (into === null ? null : size / 2 - into)
  const to = { left: reachTo(sides.left, face(width, left)), right: reachTo(sides.right, face(width, right)), back: reachTo(sides.back, face(depth, back)) }
  if (Math.max(Math.abs(to.left - sides.left), Math.abs(to.right - sides.right), Math.abs(to.back - sides.back)) < 0.001) return model
  const front = frontOf(model, depth), wide = (to.right - to.left) / (sides.right - sides.left), deep = (front - to.back) / (front - sides.back)
  const alongX = (x: number): number => to.left + (x - sides.left) * wide, alongZ = (z: number): number => (z < front ? front + (z - front) * deep : z)
  const moved = <Kind extends { readonly x: number; readonly z: number }>(point: Kind): Kind => ({ ...point, x: alongX(point.x), z: alongZ(point.z) })
  const board = (one: Board): Board => {
    const near = alongZ(one.z + one.depth / 2), far = alongZ(one.z - one.depth / 2)
    return { ...one, x: alongX(one.x), z: (near + far) / 2, width: one.width * wide, depth: near - far }
  }
  const form = (one: Form): Form => both(one, alongX, alongZ)
  return {
    ...model, near: form(model.near), far: form(model.far), boards: model.boards.map(board), prices: model.prices.map(moved), panels: model.panels.map(moved), takes: model.takes.map(moved),
    doors: model.doors.map((door) => ({ ...moved(door), amount: door.kind === 'slide' ? door.amount * wide : door.amount })),
  }
}

/** Di quanto rientrano, in metri: la testa di un muro, e un pilastrino da ogni lato. */
const HEAD = 0.002, TUCK = 0.0015
/** Un pezzo di muro con le due teste un filo più in dentro: dove due muri si incrociano starebbero sulla faccia dell'altro. */
export function withoutHeads(form: Form): Form {
  return both(form, (x, normal) => (Math.abs(normal) > 125 && Math.abs(x) > 0.499 && Math.abs(x * 2 - Math.round(x * 2)) < 0.001 ? x - Math.sign(x) * HEAD : x), (z) => z)
}
/**
 * Un pilastrino. Fra due muri di dentro sta mezzo dentro di loro: è un filo più stretto. Fra due muri esterni sta di fianco, e riempie la
 * tacca per intero: solo le strisce, che gli girano intorno, rientrano. `half`: metà del suo spessore.
 */
export function corner(form: Form, half: number, inside: boolean): Form {
  const fit = (value: number): number => {
    const size = Math.abs(value)
    return size < half / 2 ? value : Math.sign(value) * (inside || size > half + TUCK ? size - TUCK : half)
  }
  return both(form, fit, fit)
}

/** Più forme in una, ognuna spostata di lato e girata intorno alla verticale: una porta con le sue ante. Una sola resta com'è. */
export function joined(parts: readonly { readonly form: Form; readonly x: number; readonly turn: number }[]): Form {
  if (parts.length === 1) return parts[0].form
  const one = (kind: keyof Form): Shape | null => {
    const merged = merge(parts.flatMap(({ form, x, turn }) => { const shape = form[kind]; return shape ? [{ shape, x, y: 0, z: 0, turn, colors: 0, thing: 0 }] : [] }))
    return merged && { at: merged.at, normals: merged.normals, data: merged.data, label: null, index: Uint16Array.from(merged.index) }
  }
  return { opaque: one('opaque'), glass: one('glass') }
}

/** Le due parti di una forma con le x e le z cambiate. `normalX`: quanto la faccia guarda di lato, fino a 127. */
function both({ opaque, glass }: Form, xOf: (x: number, normalX: number) => number, zOf: (z: number) => number): Form {
  const one = (shape: Shape | null): Shape | null => shape && { ...shape, at: shape.at.map((value, i) => (i % 3 === 0 ? xOf(value, shape.normals[(i / 3) * 4]) : i % 3 === 2 ? zOf(value) : value)) }
  return { opaque: one(opaque), glass: one(glass) }
}
