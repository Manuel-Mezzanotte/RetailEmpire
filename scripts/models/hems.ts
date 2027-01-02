// La regola M33 di docs/tecnica/modelli.md, 3: a chi si accuccia o cammina la gamba esce dall'orlo di una gonna o di un cappotto, mai dalla stoffa.
import { posed, worn } from './gestures'
import { corner, minus, type Model, type Shape, type Vec3 } from './glb'
import type { Problem } from './rules'

/** Un gesto si guarda in tanti istanti, ma solo dove una coscia si piega di più di tanti gradi: a gambe dritte la stoffa non si sposta. */
const INSTANTS = 24, BENT = 40
/** Minuta, media e molto robusta. */
const BUILDS = [-0.3, 0, 1]
/** Di quanto può uscire, in metri: il ginocchio che preme sull'orlo e il polpaccio che lo tocca da dietro arrivano a tre centimetri. Il bordo largo
 * dei pantaloncini sta proprio alla quota dell'orlo di un cappotto, e sporge un po' di più. */
const MOST = { near: 0.035, far: 0.045 }, SHORT = 0.05
/** Fin dove scende, in metri, un paio di pantaloni lunghi. */
const ANKLE = 0.2
/** Sopra i fianchi la gamba sta nel busto; sotto il cavallo ognuna va per conto suo. */
const HIPS = 0.58, CROTCH = 0.45
/** Fin dove si cerca ancora della stoffa, oltre la pelle: chi è accucciato ha le cosce contro la pancia, e lì non si vedono. In volte la grossezza della gamba. */
const BEYOND = 8

/** Solo certi triangoli. */
const only = (shape: Shape, keep: (corners: readonly number[]) => boolean): Shape => {
  const index: number[] = []
  for (let t = 0; t < shape.index.length; t += 3) { const three = [...shape.index.subarray(t, t + 3)]; if (keep(three)) index.push(...three) }
  return { ...shape, index: Uint32Array.from(index) }
}
const high = (shape: Shape, vertex: number): number => shape.position[vertex * 3 + 1]
const middle = (shape: Shape, three: readonly number[]): Vec3 => [0, 1, 2].map((k) => three.reduce((sum, v) => sum + shape.position[v * 3 + k], 0) / 3) as unknown as Vec3

/** La gamba come una linea: ogni punto della sua pelle, portato sull'osso alla stessa altezza. Segue le stesse ossa, così si piega insieme. */
function bonesOf(model: Model, leg: Shape): Shape {
  const at = (bone: string): Vec3 => posed(model)(bone).at, position = new Float32Array(leg.position.length)
  for (let i = 0; i < position.length; i += 3) {
    const side = leg.position[i] > 0 ? 'l' : 'r', y = leg.position[i + 1], [hip, knee, ankle] = [at(`thigh_${side}`), at(`shin_${side}`), at(`foot_${side}`)]
    const [low, top] = y > knee[1] ? [knee, hip] : [ankle, knee], part = Math.min(1, Math.max(0, (y - low[1]) / (top[1] - low[1])))
    for (const k of [0, 1, 2]) position[i + k] = low[k] + (top[k] - low[k]) * part
  }
  return { ...leg, position, stout: undefined }
}

/** Di quanto la pelle della gamba sta fuori dalla stoffa, nel punto peggiore: si parte dall'osso e si guarda che cosa si incontra prima e dopo. */
function outside(cloth: Shape, leg: Shape, bones: Shape): number {
  // tutto in fila, numeri e basta: qui si passa milioni di volte
  const walls = new Float64Array(cloth.index.length * 3)
  cloth.index.forEach((v, n) => { for (const k of [0, 1, 2]) walls[n * 3 + k] = cloth.position[v * 3 + k] - (n % 3 ? walls[(n - (n % 3)) * 3 + k] : 0) })
  const look = ([x, y, z]: Vec3, skin: Vec3): number => {
    const dx = skin[0] - x, dy = skin[1] - y, dz = skin[2] - z
    let last = 0, leaves = false
    for (let n = 0; n < walls.length; n += 9) {                           // l'incontro di una retta con un triangolo: un angolo e due lati
      const ux = walls[n + 3], uy = walls[n + 4], uz = walls[n + 5], vx = walls[n + 6], vy = walls[n + 7], vz = walls[n + 8]
      const px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, area = ux * px + uy * py + uz * pz
      if (Math.abs(area) < 1e-12) continue
      const sx = x - walls[n], sy = y - walls[n + 1], sz = z - walls[n + 2], p = (sx * px + sy * py + sz * pz) / area
      if (p < 0 || p > 1) continue
      const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, r = (dx * qx + dy * qy + dz * qz) / area
      if (r < 0 || p + r > 1) continue
      const far = (vx * qx + vy * qy + vz * qz) / area
      if (far > 1 && far < BEYOND) return 0
      if (far > last && far <= 1) { last = far; leaves = area < 0 }
    }
    return leaves ? (1 - last) * Math.hypot(dx, dy, dz) : 0
  }
  let most = 0
  for (const v of new Set(leg.index)) most = Math.max(most, look(corner(bones, v), corner(leg, v)))
  for (let t = 0; t < leg.index.length; t += 3) { const three = [...leg.index.subarray(t, t + 3)]; most = Math.max(most, look(middle(bones, three), middle(leg, three))) }
  return most
}

/** M33: ogni capo che pende dai fianchi, con le gambe che ha sotto, in tutti i movimenti che le piegano. */
export function checkHems(model: Model, details: readonly ('near' | 'far')[] = ['near', 'far']): Problem[] {
  const found: Problem[] = [], isSkin = (shape: Shape, vertex: number): boolean => model.zones[Math.round(shape.data[vertex * 4])]?.name === 'skin'
  const bends = (pose: ReturnType<typeof posed>): boolean => ['l', 'r'].some((side) => {
    const [hip, knee] = [pose(`thigh_${side}`).at, pose(`shin_${side}`).at], [, down, ahead] = minus(knee, hip)
    return Math.abs(Math.atan2(ahead, -down)) > (BENT * Math.PI) / 180
  })
  const poses = model.takes.flatMap((take) => Array.from({ length: INSTANTS }, (_, i) => ({ name: take.name, part: i / INSTANTS, pose: posed(model, take, (i / INSTANTS) * take.seconds) }))).filter(({ pose }) => bends(pose))
  for (const detail of details) {
    const clothes = [...model.shapes].filter(([name]) => /^(top|pants)_/.test(name) && name.endsWith(`_${detail}`)).map(([name, whole]) => {
      const cloth = only(whole, ([v]) => !isSkin(whole, v)), low = Math.min(...[...cloth.index].map((v) => high(whole, v)))
      // la faccia che chiude l'orlo non è stoffa, le gambe ci passano per forza; se va da una gamba all'altra il capo pende
      const closes = (three: readonly number[]): boolean => three.every((v) => high(whole, v) < low + 0.004)
      const walls = only(cloth, (three) => !closes(three))
      const hangs = low < CROTCH && only(cloth, (three) => closes(three) && [-1, 1].every((side) => three.some((v) => whole.position[v * 3] * side > 0.02))).index.length > 0
      return { name, whole, low, walls, hangs }
    })
    for (const { name, whole, walls } of clothes.filter(({ hangs }) => hangs)) {
      // una gonna porta con sé le sue gambe nude; sotto un cappotto ci sono i pantaloni, lunghi o corti
      const under = name.startsWith('pants_')
        ? [{ name, all: only(whole, ([v]) => isSkin(whole, v)), most: MOST[detail] }]
        : clothes.filter((one) => one.name.startsWith('pants_') && !one.hangs).map((one) => ({ name: one.name, all: one.whole, most: one.low < ANKLE ? MOST[detail] : SHORT }))
      for (const { name: below, all, most } of under) {
        const leg = only(all, (three) => middle(all, three)[1] < HIPS), bones = bonesOf(model, leg)
        let worst = { by: 0, where: '' }
        for (const stout of BUILDS) for (const { name: gesture, part, pose } of poses) {
          const by = outside(worn(model, walls, pose, stout), worn(model, leg, pose, stout), worn(model, bones, pose))
          if (by > worst.by) worst = { by, where: `${gesture} a ${part.toFixed(2)}, corporatura ${stout}` }
        }
        if (worst.by > most) found.push({ rule: 'M33', text: `${name}: la gamba${below === name ? '' : ` di ${below}`} esce dalla stoffa di ${(worst.by * 100).toFixed(1)} cm (${worst.where})` })
      }
    }
  }
  return found
}
