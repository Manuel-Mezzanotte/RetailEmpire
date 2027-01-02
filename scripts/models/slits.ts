// AS-148: da vicino nessuno spigolo sfarfalla. Una fessura più stretta di un centimetro, con in fondo un altro colore, nel gioco è sottile
// quanto un punto dello schermo: muovendo la vista si accende e si spegne a puntini. Qui si disegna il modello accanto a un altro uguale, sul
// pavimento e contro il muro, a 2 mm per punto e da più parti, e si cercano le aperture così.
import { corner, dot, type Model, type Vec3 } from './glb'

export interface Slit { between: string; long: number; wide: number; at: Vec3 }
/** Un triangolo da disegnare: dove sta, la sua luce e di che zona è. Il vicino ha un apice nel nome. */
interface Tile { at: readonly Vec3[]; lab: Vec3; who: string }

const PIXEL = 0.002, THIN = 0.0085, LONG = 0.06
/** Meno profondo di così è un gradino e non una fessura: un'anta sporge dalla scocca di 3 mm. */
const DEEP = 0.004
/** Sotto, i due colori si somigliano: una riga di puntini non si nota. */
const CONTRAST = 18
/** Da dove si guarda: quanto è girata la vista e quanto è inclinata dalla verticale, in gradi. Sono i due estremi del gioco, da vicino. */
const VIEWS = [[0, 52], [0, 42], [25, 42], [-25, 52], [55, 52], [-55, 42]] as const, BEHIND = [[180, 42], [125, 52], [-125, 52]] as const
const COMPANY: Readonly<Record<string, string>> = { main: '#a73d63', second: '#008577' }
const FLOOR = '#cbd3d3', WALL = '#fff5e0'

const linear = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const channels = (hex: string): Vec3 => [1, 3, 5].map((k) => linear(parseInt(hex.slice(k, k + 2), 16) / 255)) as unknown as Vec3
function toLab([r, g, b]: Vec3, light: number): Vec3 {
  const f = (t: number): number => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
  const [x, y, z] = [[0.4124, 0.3576, 0.1805, 0.9505], [0.2126, 0.7152, 0.0722, 1], [0.0193, 0.1192, 0.9505, 1.089]].map(([p, q, s, white]) => f((light * (p * r + q * g + s * b)) / white))
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}
const apart = (a: Vec3, b: Vec3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

function tilesOf(model: Model, name: string, width: number, depth: number, alone: boolean): Tile[] {
  const shape = model.shapes.get(name), tiles: Tile[] = []
  if (!shape) return tiles
  const colours = model.zones.map(({ start }) => channels(COMPANY[start] ?? start))
  for (const copy of alone ? [0] : [0, 1]) for (let t = 0; t < shape.glass.length; t++) {
    if (shape.glass[t]) continue
    const own = [0, 1, 2].map((k) => shape.index[t * 3 + k]), zone = Math.round(shape.data[own[0] * 4])
    const mean = (list: ArrayLike<number>, many: number, k: number): number => own.reduce((sum, i) => sum + list[i * many + k] / 3, 0)
    const n = [0, 1, 2].map((k) => mean(shape.normal, 3, k)), sun = Math.max(0, (n[0] * -18 + n[1] * 42 + n[2] * 24) / 51.6)
    const light = Math.min(1.25, (0.55 + 0.25 * n[1]) * mean(shape.data, 4, 2) + model.zones[zone].glow + sun * 0.6)
    tiles.push({ at: own.map((i) => { const [x, y, z] = corner(shape, i); return [x + copy * width, y, z] as const }), lab: toLab(colours[zone], light), who: model.zones[zone].name + (copy ? '’' : '') })
  }
  const back = -depth / 2, sheet = (at: readonly [Vec3, Vec3, Vec3, Vec3], hex: string, who: string): void => { for (const k of [1, 2]) tiles.push({ at: [at[0], at[k], at[k + 1]], lab: toLab(channels(hex), 1), who }) }
  const far = alone ? -9 : back
  sheet([[-9, 0, far], [-9, 0, 9], [9, 0, 9], [9, 0, far]], FLOOR, 'pavimento')
  if (!alone) sheet([[-9, 0, back], [9, 0, back], [9, 3.2, back], [-9, 3.2, back]], WALL, 'muro')   // largo quanto il pavimento: il più lungo è di tre metri, e di scorcio se ne vede anche accanto
  return tiles
}

/** Le fessure di una forma, fra i suoi pezzi e fra due uguali vicine. `alone`: sta da sola, come una cassa, e si guarda da ogni parte. */
export function slitsIn(model: Model, shape: string, width: number, depth: number, alone = false): Slit[] {
  const tiles = tilesOf(model, shape, width, depth, alone), found = new Map<string, Slit>()
  for (const [turn, down] of alone ? [...VIEWS, ...BEHIND] : VIEWS) {
    const a = ((turn + 3) * Math.PI) / 180, d = (down * Math.PI) / 180                   // un po' storta: fra due vicini che si toccano si guarda dentro solo proprio di fronte
    const to: Vec3 = [Math.sin(d) * Math.sin(a), Math.cos(d), Math.sin(d) * Math.cos(a)], right: Vec3 = [Math.cos(a), 0, -Math.sin(a)]
    const up: Vec3 = [to[1] * right[2], to[2] * right[0] - to[0] * right[2], -to[1] * right[0]]
    const seen = tiles.map(({ at }) => at.map((p): Vec3 => [dot(p, right) / PIXEL, dot(p, up) / PIXEL, dot(p, to)])), own = seen.slice(0, alone ? -2 : -4).flat()
    const [u0, v0] = [0, 1].map((k) => own.reduce((low, p) => Math.min(low, p[k]), Infinity)), [u1, v1] = [0, 1].map((k) => own.reduce((high, p) => Math.max(high, p[k]), -Infinity))
    const wide = Math.ceil(u1 - u0), tall = Math.ceil(v1 - v0), depths = new Float32Array(wide * tall).fill(-Infinity), who = new Int32Array(wide * tall).fill(-1)
    seen.forEach(([p, q, r], id) => {
      const area = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
      if (area <= 1e-6) return
      const [x0, x1] = [Math.max(0, Math.floor(Math.min(p[0], q[0], r[0]) - u0)), Math.min(wide - 1, Math.ceil(Math.max(p[0], q[0], r[0]) - u0))]
      const [y0, y1] = [Math.max(0, Math.floor(Math.min(p[1], q[1], r[1]) - v0)), Math.min(tall - 1, Math.ceil(Math.max(p[1], q[1], r[1]) - v0))]
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const u = x + 0.5 + u0, v = y + 0.5 + v0
        const e0 = ((q[0] - u) * (r[1] - v) - (q[1] - v) * (r[0] - u)) / area, e1 = ((r[0] - u) * (p[1] - v) - (r[1] - v) * (p[0] - u)) / area, e2 = 1 - e0 - e1
        if (e0 < 0 || e1 < 0 || e2 < 0) continue
        const near = e0 * p[2] + e1 * q[2] + e2 * r[2]
        if (near > depths[y * wide + x]) { depths[y * wide + x] = near; who[y * wide + x] = id }
      }
    })
    // lungo ogni riga e ogni colonna: si scende di almeno `DEEP`, e si risale prima di `THIN`
    const most = Math.round(THIN / PIXEL), runs = new Map<string, { points: number; slit: Slit }>()
    for (const [step, length, lines] of [[1, wide, tall], [wide, tall, wide]]) for (let line = 0; line < lines; line++) {
      const from = step === 1 ? line * wide : line
      for (let i = 1; i < length; i++) {
        const edge = from + (i - 1) * step
        if (who[edge] < 0 || depths[edge] - depths[edge + step] < DEEP) continue
        let j = i
        while (j < length && j - i <= most && depths[from + j * step] < depths[edge] - 0.002) j++
        const other = from + j * step
        if (j - i > most || j >= length || who[other] < 0) continue
        // i due lati vicini solo nel disegno, come due maniglie viste di scorcio, non fanno una fessura
        if (Math.hypot((j - i + 1) * PIXEL, depths[edge] - depths[other]) > 0.015) continue
        const [left, inside, end] = [tiles[who[edge]], ...[Math.floor((i + j - 1) / 2), j].map((k) => tiles[who[from + k * step]])]
        if (Math.min(apart(inside.lab, left.lab), apart(inside.lab, end.lab)) < CONTRAST) continue
        const [u, v] = step === 1 ? [i, line] : [line, i], at = ([0, 1, 2] as const).map((k) => (u + u0) * PIXEL * right[k] + (v + v0) * PIXEL * up[k] + depths[edge] * to[k]) as unknown as Vec3
        // una fessura è una riga dritta: si contano i suoi punti che stanno sulla stessa verticale, o alla stessa altezza
        const between = `${left.who} e ${end.who}, con ${inside.who} in fondo`, key = `${between} ${step === 1 ? [at[0], at[2]].map((x) => Math.round(x * 20)).join(' ') : Math.round(at[1] * 20)}`
        const run = runs.get(key) ?? { points: 0, slit: { between, long: 0, wide: (j - i) * PIXEL, at } }
        run.points++
        runs.set(key, run)
        i = j
      }
    }
    for (const { points, slit } of runs.values()) if (points * PIXEL >= Math.max(LONG, found.get(slit.between)?.long ?? 0)) found.set(slit.between, { ...slit, long: points * PIXEL })
  }
  return [...found.values()].sort((a, b) => b.long - a.long)
}
