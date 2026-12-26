// M31 (docs/tecnica/modelli.md, 3): un veicolo poggia sulle sue ruote, e ognuna gira intorno al suo asse. Il camion sta nel suo passaggio anche
// con le porte aperte, e da dietro si vede ciò che ha a bordo.
import { bounds, corner, type Model, type Point, type Shape, type Vec3 } from './glb'
import type { Problem } from './rules'

/** Quanto può essere grande il camion con le porte aperte: il passaggio è largo 4 caselle, e lo scarico comincia al suo bordo (CO-87). */
const WIDEST = 2.6, LONGEST = 7
const near = (a: number, b: number, by: number): boolean => Math.abs(a - b) <= by
const millimetres = (x: number): string => `${Math.round(x * 1000)} mm`
interface Pivot extends Point { part: number }

/** Un punto girato intorno a un perno verticale, come fa il gioco con le ante: gradi, in senso antiorario visto dall'alto. */
export function swung([x, y, z]: Vec3, [px, , pz]: Vec3, degrees: number): Vec3 {
  const a = (degrees * Math.PI) / 180, [cos, sin] = [Math.cos(a), Math.sin(a)]
  return [px + (x - px) * cos + (z - pz) * sin, y, pz - (x - px) * sin + (z - pz) * cos]
}
/** I triangoli di una parte; 0 è ciò che sta fermo. Quelli di una porta, aperta quanto dice `far`: 1 è del tutto. */
function trianglesOf(shape: Shape, part: number, door?: Pivot, far = 1): Vec3[][] {
  const out: Vec3[][] = []
  for (let i = 0; i < shape.index.length; i += 3) {
    if (Math.round(shape.data[shape.index[i] * 4 + 1]) !== part) continue
    out.push([0, 1, 2].map((k) => corner(shape, shape.index[i + k])).map((p) => (door ? swung(p, door.at, Number(door.data.amount) * far) : p)))
  }
  return out
}
/** Se un triangolo passa dentro una scatola, anche solo con un pezzo: lo si taglia con le sei facce e si guarda se resta qualcosa. */
export function crosses(triangle: readonly Vec3[], low: Vec3, high: Vec3): boolean {
  let left = [...triangle]
  for (const k of [0, 1, 2]) for (const [sign, edge] of [[1, low[k]], [-1, high[k]]]) {
    left = left.flatMap((p, i) => {
      const q = left[(i + 1) % left.length], a = sign * (p[k] - edge), b = sign * (q[k] - edge), t = a / (a - b)
      return [...(a > 0 ? [p] : []), ...(a > 0 !== b > 0 ? [p.map((x, n) => x + (q[n] - x) * t) as unknown as Vec3] : [])]
    })
    if (!left.length) return false
  }
  return true
}

export function checkVehicles(model: Model): Problem[] {
  const found: Problem[] = []
  const pieces = new Set([...model.shapes.keys()].map((name) => name.replace(/_(near|far)$/, '')))
  if (!pieces.has('truck')) found.push({ rule: 'M31', text: 'manca il camion' })
  for (const piece of pieces) {
    const say = (text: string): void => { found.push({ rule: 'M31', text: `${piece}: ${text}` }) }
    const pivots: Pivot[] = model.points.flatMap((point) => {
      const part = point.name.match(new RegExp(`^${piece}_pivot_(\\d)$`))?.[1]
      return part ? [{ ...point, part: Number(part) }] : []
    })
    if (pivots.length > 4) say(`ha ${pivots.length} parti mobili, il massimo è 4`)
    for (const { part, at, data } of pivots) if (data.kind === 'roll' && !near(at[1], Number(data.radius), 0.002)) say(`la ruota ${part} ha l'asse a ${millimetres(at[1])} da terra, e un raggio di ${millimetres(Number(data.radius))}`)
    for (const detail of ['near', 'far']) {
      const shape = model.shapes.get(`${piece}_${detail}`)
      if (!shape) continue
      const { low } = bounds(shape)
      if (!near(low[1], 0, 0.003)) say(`${detail}: non poggia a terra, ma a ${millimetres(low[1])}`)
      for (const { part, at, data } of pivots) {
        const own = trianglesOf(shape, part).flat()
        if (!own.length) say(`${detail}: la parte ${part} ha un perno ma nessuna forma`)
        else if (data.kind === 'roll') {
          const radius = Number(data.radius), wide = Math.max(...own.map((p) => Math.hypot(p[1] - at[1], p[2] - at[2])))
          if (!near(wide, radius, 0.003)) say(`${detail}: la ruota ${part} è grande ${millimetres(wide)} intorno al suo asse, non ${millimetres(radius)}`)
        }
      }
      if (piece === 'truck') for (const text of checkTruck(model, shape, pivots)) say(`${detail}: ${text}`)
    }
  }
  return found
}

/** Le due porte e il carico. Il dietro del camion guarda verso -Z: è da lì che lo si vede allo scarico. */
function checkTruck(model: Model, shape: Shape, pivots: readonly Pivot[]): string[] {
  const said: string[] = [], doors = pivots.filter(({ data }) => data.kind === 'turn')
  if (doors.length !== 2) return [`le porte dietro sono ${doors.length}, non 2`]
  const opened = doors.map((door) => trianglesOf(shape, door.part, door)), still = trianglesOf(shape, 0), all = [...still, ...opened.flat(), ...trianglesOf(shape, 1), ...trianglesOf(shape, 2)].flat()
  const [low, high] = [Math.min, Math.max].map((most) => [0, 1, 2].map((k) => all.reduce((best, p) => most(best, p[k]), most === Math.min ? Infinity : -Infinity)))
  if (high[0] - low[0] > WIDEST || high[2] - low[2] > LONGEST) said.push(`con le porte aperte è ${(high[0] - low[0]).toFixed(2)} × ${(high[2] - low[2]).toFixed(2)} m, il massimo è ${WIDEST} × ${LONGEST}`)
  if (!near(low[0] + high[0], 0, 0.1) || !near(low[2] + high[2], 0, 0.2)) said.push('l’origine non è al centro')

  const load = model.points.find(({ name }) => name === 'truck_load_1'), size = load?.data.size
  if (!load || !Array.isArray(size) || size.length !== 3 || load.data.back !== true) return [...said, 'non dice dove sta il carico, o da che parte si guarda']
  const [wide, deep, free] = size.map(Number), [x, y, z] = load.at
  const inside: Vec3[] = [[x - wide / 2, y + 0.01, z - deep / 2], [x + wide / 2, y + free, z + deep / 2]]
  if (still.some((one) => crosses(one, inside[0], inside[1]))) said.push('dove sta il carico c’è già qualcosa')
  // le porte girano da fuori: dalla parte sbagliata finirebbero nello stesso posto, ma passando attraverso il cassone
  if (doors.some((door) => [0.1, 0.25, 0.5, 0.75, 1].some((far) => trianglesOf(shape, door.part, door, far).some((one) => crosses(one, inside[0], inside[1]))))) said.push('una porta, aprendosi, entra nel cassone')
  // chi guarda da dietro vede il primo collo intero: fra lui e il carico niente bordi più alti di 2 cm, e le porte stanno di lato
  if ([...still, ...opened.flat()].some((one) => crosses(one, [x - wide / 2, y + 0.02, -LONGEST], [x + wide / 2, y + free, z - deep / 2]))) said.push('dietro al carico c’è qualcosa che lo copre, anche con le porte aperte')
  const floor = still.some((one) => one.every((p) => near(p[1], y, 0.003)) && crosses(one.map(([px, , pz]) => [px, 0, pz]), [x - 0.1, -1, z - 0.1], [x + 0.1, 1, z + 0.1]))
  if (!floor) said.push('il carico non poggia sul pianale')
  return said
}
