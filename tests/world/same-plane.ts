// Trova le facce che sfarfallano: due triangoli sullo stesso piano, che guardano dalla stessa parte e si coprono. La scheda grafica non sa
// quale sta davanti, e a ogni passo della telecamera ne sceglie una diversa.

/** Una forma da controllare. `about` dice che cos'è un vertice: due facce uguali in tutto si possono sovrapporre, non si vede. */
export interface Solid {
  readonly at: ArrayLike<number>; readonly index: ArrayLike<number>
  readonly name: string; readonly about: (vertex: number) => string
  /** Di che pezzo è un vertice: fra due facce dello stesso pezzo non si guarda. Senza, si guarda tutto. */
  readonly owner?: (vertex: number) => string
}
export interface Fight { readonly first: string; readonly second: string; readonly at: readonly [number, number, number]; readonly normal: readonly number[]; readonly area: number }

/** Più vicine di così, in metri, da lontano si confondono; e sotto quest'area, in metri quadrati, non si vede. */
const CLOSE = 0.0004, SEEN = 0.00002

interface Face { readonly solid: Solid; readonly corners: readonly number[]; readonly normal: readonly number[]; readonly d: number; readonly biggest: number; readonly flat: readonly (readonly [number, number])[]; readonly minX: number; readonly maxX: number; readonly minY: number; readonly maxY: number; readonly about: string }
type Point = readonly [number, number]

export function fightsIn(solids: readonly Solid[]): Fight[] {
  const planes = new Map<string, Face[]>()
  for (const solid of solids) for (let i = 0; i < solid.index.length; i += 3) {
    const corners = [solid.index[i], solid.index[i + 1], solid.index[i + 2]], p = corners.map((v) => [solid.at[v * 3], solid.at[v * 3 + 1], solid.at[v * 3 + 2]])
    const a = p[1].map((value, k) => value - p[0][k]), b = p[2].map((value, k) => value - p[0][k])
    const cross = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], size = Math.hypot(...cross)
    if (size < 1e-9) continue
    const normal = cross.map((value) => value / size), d = normal[0] * p[0][0] + normal[1] * p[0][1] + normal[2] * p[0][2]
    const biggest = normal.map(Math.abs).reduce((best, value, k, all) => (value > all[best] ? k : best), 0), flat = p.map((point) => point.filter((_, k) => k !== biggest) as unknown as Point)
    const xs = flat.map(([x]) => x), ys = flat.map(([, y]) => y)
    const face: Face = { solid, corners, normal, d, biggest, flat, minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys), about: `${solid.name} ${[...new Set(corners.map(solid.about))].sort().join('/')}` }
    const key = keyOf(normal, d), list = planes.get(key)
    if (list) list.push(face)
    else planes.set(key, [face])
  }
  const fights: Fight[] = []
  for (const faces of planes.values()) {
    faces.sort((a, b) => a.minX - b.minX)
    for (let i = 0; i < faces.length; i++) for (let j = i + 1; j < faces.length && faces[j].minX < faces[i].maxX; j++) {
      const a = faces[i], b = faces[j]
      if (Math.abs(a.d - b.d) > CLOSE || a.minY >= b.maxY || b.minY >= a.maxY || a.about === b.about) continue
      const owner = a.solid.owner?.(a.corners[0])
      if (owner !== undefined && owner === b.solid.owner?.(b.corners[0])) continue
      const [area, x, y] = shared(a.flat, b.flat)
      // contro un'altra faccia che guarda dalla parte opposta non si vede: è la fine di un muro dove ne comincia un altro
      const facing = area > SEEN ? planes.get(keyOf(a.normal.map((value) => -value), -a.d)) ?? [] : []
      if (area > SEEN && !facing.some((face) => Math.abs(face.d + a.d) < CLOSE * 3 && holds(face.flat, [x, y]))) { const v = a.corners[0]; fights.push({ first: a.about, second: b.about, at: [a.solid.at[v * 3], a.solid.at[v * 3 + 1], a.solid.at[v * 3 + 2]], normal: a.normal, area }) }
    }
  }
  return fights
}

const turnOf = (a: Point, b: Point, c: Point): number => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
const keyOf = (normal: readonly number[], d: number): string => `${normal.map((value) => Math.round(value * 200) || 0).join()} ${Math.round(d / 0.01) || 0}`
/** Un punto sta dentro un triangolo. */
function holds([a, b, c]: readonly Point[], p: Point): boolean {
  const sides = [turnOf(a, b, p), turnOf(b, c, p), turnOf(c, a, p)]
  return sides.every((side) => side >= -1e-9) || sides.every((side) => side <= 1e-9)
}
/** Quanto si sovrappongono due triangoli, e il centro del pezzo in comune: il primo ritagliato con i lati del secondo. */
function shared(first: readonly Point[], second: readonly Point[]): readonly [area: number, x: number, y: number] {
  const cutter = turnOf(second[0], second[1], second[2]) < 0 ? [...second].reverse() : second
  let left: Point[] = [...first]
  for (let i = 0; i < 3 && left.length; i++) {
    const a = cutter[i], b = cutter[(i + 1) % 3], next: Point[] = []
    left.forEach((p, k) => {
      const q = left[(k + 1) % left.length], sideP = turnOf(a, b, p), sideQ = turnOf(a, b, q)
      if (sideP >= 0) next.push(p)
      if (sideP * sideQ < 0) { const part = sideP / (sideP - sideQ); next.push([p[0] + (q[0] - p[0]) * part, p[1] + (q[1] - p[1]) * part]) }
    })
    left = next
  }
  let area = 0
  for (let i = 1; i + 1 < left.length; i++) area += turnOf(left[0], left[i], left[i + 1])
  const middle = (k: 0 | 1): number => left.reduce((sum, point) => sum + point[k], 0) / Math.max(1, left.length)
  return [Math.abs(area) / 2, middle(0), middle(1)]
}

/** Le sovrapposizioni raccolte per coppia: quante, quanto grandi, e dove sta la prima. */
export function summary(fights: readonly Fight[]): string[] {
  const groups = new Map<string, { count: number; area: number; at: Fight['at'] }>()
  for (const { first, second, at, area } of fights) {
    const key = [first, second].sort().join('  ×  '), before = groups.get(key)
    groups.set(key, { count: (before?.count ?? 0) + 1, area: (before?.area ?? 0) + area, at: before?.at ?? at })
  }
  return [...groups].sort(([, a], [, b]) => b.area - a.area).map(([key, { count, area, at }]) => `${key}: ${count} coppie, ${(area * 1e4).toFixed(1)} cm², per esempio a ${at.map((value) => value.toFixed(3)).join(' ')}`)
}
