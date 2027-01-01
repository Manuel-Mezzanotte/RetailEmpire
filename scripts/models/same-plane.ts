// Trova le facce che sfarfallano: due triangoli sullo stesso piano, che guardano dalla stessa parte e si coprono. La scheda grafica non sa
// quale sta davanti, e a ogni passo della telecamera ne sceglie una diversa. Lo usano `npm run models:check`, dentro ogni modello, e le prove
// del negozio montato, fra un pezzo e l'altro.
//
// Nei file i numeri sono arrotondati: due facce inclinate dello stesso piano non guardano più esattamente dalla stessa parte. Per questo la
// distanza fra due facce si misura nel punto in cui si coprono, e non da lontano.

/** Una forma da controllare. `about` dice che cos'è un vertice: due facce uguali in tutto si possono sovrapporre, non si vede. */
export interface Solid {
  readonly at: ArrayLike<number>; readonly index: ArrayLike<number>
  readonly name: string; readonly about: (vertex: number) => string
  /** Di che pezzo è un vertice: fra due facce dello stesso pezzo non si guarda. Senza, si guarda tutto. */
  readonly owner?: (vertex: number) => string
}
type Triple = readonly [number, number, number]
type Point = readonly [number, number]
/** `at`: in mezzo al pezzo che hanno in comune. `area`: quanto è grande, in metri quadrati. */
export interface Fight { readonly first: string; readonly second: string; readonly at: Triple; readonly normal: Triple; readonly area: number }

/** `close`: più vicine di così, in metri, da lontano si confondono. `alike`: due facce uguali in tutto si possono sovrapporre. */
export interface Eye { readonly close?: number; readonly alike?: boolean }
/** Sotto quest'area, in metri quadrati, non si vede; e nemmeno se è un filo più stretto di così, in metri: lo fa l'arrotondamento fra due pezzi accostati. */
const SEEN = 0.00002, HAIR = 0.0005
/** Due facce guardano dalla stessa parte se il coseno dell'angolo fra loro è almeno questo: due gradi e mezzo, quanto può storcere l'arrotondamento una striscia di mezzo centimetro. */
const SAME_WAY = 0.999
/** Gli scomparti in cui si cerca, in metri: lo spessore di quelli per le facce dritte, il lato di quelli per le altre. */
const THIN = 0.01, CELL = 0.25

interface Face { readonly solid: Solid; readonly corners: Triple; readonly points: readonly Triple[]; readonly normal: Triple; readonly low: Triple; readonly high: Triple; readonly about: string }

export function fightsIn(solids: readonly Solid[], { close = 0.0004, alike = true }: Eye = {}): Fight[] {
  const places = new Map<string, Face[]>()
  for (const solid of solids) for (let i = 0; i < solid.index.length; i += 3) {
    const face = faceOf(solid, [solid.index[i], solid.index[i + 1], solid.index[i + 2]])
    if (face) for (const place of placesOf(face, close * 3)) {
      const list = places.get(place)
      if (list) list.push(face)
      else places.set(place, [face])
    }
  }
  const fights: Fight[] = [], met = new Map<Face, Set<Face>>()
  for (const faces of places.values()) {
    // si scorrono in fila lungo un lato che le facce hanno davvero
    const along = Math.abs(faces[0].normal[0]) > 0.9 ? 1 : 0
    faces.sort((a, b) => a.low[along] - b.low[along])
    for (let i = 0; i < faces.length; i++) for (let j = i + 1; j < faces.length && faces[j].low[along] < faces[i].high[along]; j++) {
      const a = faces[i], b = faces[j]
      if ((alike && a.about === b.about) || dot(a.normal, b.normal) < SAME_WAY || !touching(a, b, close) || met.get(a)?.has(b)) continue
      const owner = a.solid.owner?.(a.corners[0])
      if (owner !== undefined && owner === b.solid.owner?.(b.corners[0])) continue
      const { area, wide, at } = shared(a, b)
      if (area <= SEEN || wide <= HAIR || Math.abs(heightOver(b, at)) > close) continue
      // contro un'altra faccia che guarda dalla parte opposta non si vede: è la fine di un muro dove ne comincia un altro
      if (placeAt(a, at).some((place) => places.get(place)?.some((face) => dot(face.normal, a.normal) < -SAME_WAY && Math.abs(heightOver(face, at)) < close * 3 && holds(face, at)))) continue
      for (const [one, other] of [[a, b], [b, a]]) met.set(one, (met.get(one) ?? new Set()).add(other))
      fights.push({ first: a.about, second: b.about, at, normal: a.normal, area })
    }
  }
  return fights
}

function faceOf(solid: Solid, corners: Triple): Face | null {
  const points = corners.map((v): Triple => [solid.at[v * 3], solid.at[v * 3 + 1], solid.at[v * 3 + 2]])
  const [a, b] = [1, 2].map((i) => points[i].map((value, k) => value - points[0][k]))
  const cross = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], size = Math.hypot(...cross)
  if (size < 1e-9) return null
  const edge = (pick: (...values: number[]) => number): Triple => [0, 1, 2].map((k) => pick(...points.map((point) => point[k]))) as unknown as Triple
  return { solid, corners, points, normal: cross.map((value) => value / size) as unknown as Triple, low: edge(Math.min), high: edge(Math.max), about: `${solid.name} ${[...new Set(corners.map(solid.about))].sort().join('/')}` }
}

/** Gli scomparti di una faccia: quelli della sua quota se è dritta, quelli da cui passa se è inclinata. Chi è quasi dritta sta in tutti e due. */
function placesOf(face: Face, close: number): string[] {
  const { normal, low, high } = face, places: string[] = [], [most, axis] = steepest(normal)
  const steps = (k: number, step: number): number[] => { const from = Math.floor((low[k] - close) / step); return Array.from({ length: Math.floor((high[k] + close) / step) - from + 1 }, (_, i) => from + i) }
  if (most > 0.998) places.push(...steps(axis, THIN).map((at) => `${axis} ${at}`))
  if (most > 0.9995) return places
  const reach = (Math.abs(normal[0]) + Math.abs(normal[1]) + Math.abs(normal[2])) * CELL / 2 + close
  for (const x of steps(0, CELL)) for (const y of steps(1, CELL)) for (const z of steps(2, CELL)) if (Math.abs(heightOver(face, [(x + 0.5) * CELL, (y + 0.5) * CELL, (z + 0.5) * CELL])) <= reach) places.push(`${x} ${y} ${z}`)
  return places
}
/** Gli scomparti di un punto su una faccia. */
const placeAt = ({ normal }: Face, at: Triple): string[] => [`${steepest(normal)[1]} ${Math.floor(at[steepest(normal)[1]] / THIN)}`, at.map((value) => Math.floor(value / CELL)).join(' ')]

const dot = (a: Triple, b: Triple): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
/** La direzione in cui una faccia guarda di più, e quanto. */
const steepest = (normal: Triple): readonly [most: number, axis: number] => normal.reduce<[number, number]>((best, value, k) => (Math.abs(value) > best[0] ? [Math.abs(value), k] : best), [0, 0])
/** Quanto un punto è staccato dal piano di una faccia. */
const heightOver = ({ normal, points: [p] }: Face, at: Triple): number => normal[0] * (at[0] - p[0]) + normal[1] * (at[1] - p[1]) + normal[2] * (at[2] - p[2])
const touching = (a: Face, b: Face, close: number): boolean => [0, 1, 2].every((k) => a.low[k] < b.high[k] + close && b.low[k] < a.high[k] + close)
const turnOf = (a: Point, b: Point, c: Point): number => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
/** Una faccia vista lungo un asse. */
const flat = (points: readonly Triple[], axis: number): Point[] => points.map((point) => point.filter((_, k) => k !== axis) as unknown as Point)

/** Un punto sta davanti a una faccia, dentro il suo triangolo. */
function holds(face: Face, at: Triple): boolean {
  const [, axis] = steepest(face.normal), [a, b, c] = flat(face.points, axis), [p] = flat([at], axis), sides = [turnOf(a, b, p), turnOf(b, c, p), turnOf(c, a, p)]
  return sides.every((side) => side >= -1e-9) || sides.every((side) => side <= 1e-9)
}
/** Il pezzo che due facce hanno in comune: quant'è grande, quant'è largo, e dov'è il suo centro sulla prima. È la prima, ritagliata con i lati della seconda. */
function shared(first: Face, second: Face): { readonly area: number; readonly wide: number; readonly at: Triple } {
  const [most, axis] = steepest(first.normal), other = flat(second.points, axis), cutter = turnOf(other[0], other[1], other[2]) < 0 ? other.reverse() : other
  let left = flat(first.points, axis)
  for (let i = 0; i < 3 && left.length; i++) {
    const a = cutter[i], b = cutter[(i + 1) % 3], next: Point[] = []
    left.forEach((p, k) => {
      const q = left[(k + 1) % left.length], sideP = turnOf(a, b, p), sideQ = turnOf(a, b, q)
      if (sideP >= 0) next.push(p)
      if (sideP * sideQ < 0) { const part = sideP / (sideP - sideQ); next.push([p[0] + (q[0] - p[0]) * part, p[1] + (q[1] - p[1]) * part]) }
    })
    left = next
  }
  let twice = 0
  for (let i = 1; i + 1 < left.length; i++) twice += turnOf(left[0], left[i], left[i + 1])
  const area = Math.abs(twice) / 2, long = Math.max(0, ...left.flatMap((p) => left.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1]))))
  const middle = (k: 0 | 1): number => left.reduce((sum, point) => sum + point[k], 0) / Math.max(1, left.length)
  const at = [middle(0), middle(1)]
  at.splice(axis, 0, first.points[0][axis])                       // sul piano della prima: si scende o si sale fin lì
  at[axis] -= heightOver(first, at as unknown as Triple) / first.normal[axis]
  return { area: area / most, wide: long ? area / long : 0, at: at as unknown as Triple }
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
