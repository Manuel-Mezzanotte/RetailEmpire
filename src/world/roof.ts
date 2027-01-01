// Il tetto che chiude l'edificio quando lo si guarda da fuori (docs/progetto/9-aspetto.md, AS-56; docs/tecnica/negozio-3d.md, 5.1). Nasce dalla
// pianta, casella per casella: se il negozio cresce lo segue da solo. Niente modelli: una lastra, una cornice sul bordo e qualche macchina.
import { Group, type Material, type Mesh } from 'three'
import { COLUMNS } from '../shared/basics'
import type { StructureLook } from '../shared/frame'
import type { Zone } from '../shared/models'
import type { BuildingColors } from './building'
import { GLASS_LAST, meshOf } from './furniture'
import { LINES } from './ground'
import type { Recipe, Wardrobe } from './materials'
import { merge } from './merge'
import type { Shape } from './model'
import type { Palette } from './palette'
import { bytesOf } from './palette'
import type { Gaze } from './picking'
import { WALL } from './plain'
import { roomsOf } from './walls'

/** In quanto tempo compare o svanisce, in secondi. Con i muri che salgono prima e scendono dopo (AS-54) fa mezzo secondo in tutto. */
const TIME = 0.25
/** A che altezza sta la lastra: un filo sopra i muri, e così copre il bordo scuro del loro taglio. */
const SLAB = WALL.high + 0.05
/**
 * La cornice, in metri: fin dove sporge dalla faccia di dentro dei muri, quanto rientra sul tetto, fin dove è alta, e quanto sono tondi i suoi spigoli.
 * Sporge un filo meno dell'insegna, che arriva a 26 cm: più in fuori, dall'alto, le copriva la cima.
 */
const RIM = { out: 0.25, back: 0.12, top: WALL.high + 0.26, round: 0.07 }
/** Quanta luce del cielo arriva ai piedi della cornice, da 0 a 1. */
const FOOT = 0.72
/** Le macchine dell'aria, in metri: la cassa e le sue due ventole, e fin dove le arriva intorno un'ombra morbida. */
const UNIT = { wide: 1.6, deep: 1, high: 0.6, round: 0.07, fan: 0.31, soft: 0.4 }
/** Quante caselle vuole la prima, ogni quante ce n'è un'altra, e quanto stanno lontane fra loro, in metri. */
const UNITS = { first: 24, every: 90, apart: 5 }

const zone = (name: string, rough: number): Zone => ({ name, start: name, rough, metal: 0, glow: 0 })
const ZONES = [zone('roof', 0.95), zone('rim', 0.7), zone('unit', 0.7), zone('dark', 0.8), zone('hub', 0.7)]
const ROOF = 0, EDGE = 1, CASE = 2, DARK = 3, HUB = 4
/** Il crema del tetto, le macchine e le loro ventole. La cornice ha il primo colore del negozio, come la fascia dei muri, e il tetto ne prende un poco. */
const TINGE = 0.1
const COLORS = { roof: '#d9d5ca', unit: '#f4f3ee', dark: '#7d898b', hub: '#e6e5de' }

/** Un colore, spostato di una parte verso un altro. */
const mixed = (from: string, to: string, part: number): string => { const goal = bytesOf(to); return `#${bytesOf(from).map((one, i) => Math.round(one + (goal[i] - one) * part).toString(16).padStart(2, '0')).join('')}` }

/** Un angolo del bordo di un edificio, sulla griglia, e verso dove si esce dai due lati che ci si incontrano. */
interface Corner { readonly x: number; readonly z: number; readonly outX: number; readonly outZ: number }
type Inside = (col: number, row: number) => boolean
/** Verso dove si cammina lungo il bordo: a est, a sud, a ovest, a nord. L'edificio resta a destra, e a sinistra si esce. */
const WAYS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const

/** I bordi dell'edificio, uno per ogni pezzo staccato e per ogni cortile: gli angoli in fila. Le caselle si contano da 1. */
export function outlineOf(cells: readonly (readonly [col: number, row: number])[], inside: Inside): Corner[][] {
  /** Se da un incrocio si può andare da quella parte tenendo l'edificio a destra. Le caselle a destra e a sinistra del passo: */
  const beside = (x: number, z: number, way: number, right: boolean): boolean => {
    const [goX, goZ] = WAYS[way], side = right ? 0.5 : -0.5
    // a destra di chi va a est c'è il sud
    return inside(Math.ceil(x + goX * 0.5 - goZ * side), Math.ceil(z + goZ * 0.5 + goX * side))
  }
  const runs = (x: number, z: number, way: number): boolean => beside(x, z, way, true) && !beside(x, z, way, false)
  const seen = new Set<string>(), loops: Corner[][] = []
  for (const [col, row] of cells) {
    // ogni bordo ha almeno un lato che guarda a nord: da lì si parte verso est
    if (inside(col, row - 1) || seen.has(`${col - 1} ${row - 1} 0`)) continue
    const loop: Corner[] = []
    let x = col - 1, z = row - 1, way = 0
    while (!seen.has(`${x} ${z} ${way}`)) {
      seen.add(`${x} ${z} ${way}`)
      x += WAYS[way][0]
      z += WAYS[way][1]
      // dove due pezzi si toccano solo con l'angolo si resta sul proprio: prima si prova a girare a destra
      const next = [1, 0, 3].map((turn) => (way + turn) % 4).find((one) => runs(x, z, one)) ?? way
      if (next !== way) loop.push({ x, z, outX: WAYS[way][1] + WAYS[next][1], outZ: -WAYS[way][0] - WAYS[next][0] })
      way = next
    }
    loops.push(loop)
  }
  return loops
}

/** Chi scrive una forma un vertice alla volta. */
class Pen {
  private readonly at: number[] = []
  private readonly normals: number[] = []
  private readonly data: number[] = []
  private readonly index: number[] = []
  vertex(point: readonly number[], normal: readonly number[], zone: number, shade: number): number {
    this.at.push(...point)
    this.normals.push(...normal.map((one) => Math.round(one * 127)), 0)
    this.data.push(zone, 0, Math.round(shade * 255), 0)
    return this.at.length / 3 - 1
  }
  /** Quattro vertici in giro, visti da fuori in senso antiorario. `other`: si taglia lungo l'altra diagonale. */
  join(a: number, b: number, c: number, d: number, other = false): void { this.index.push(...(other ? [b, c, d, b, d, a] : [a, b, c, a, c, d])) }
  /** Lo stesso, da quattro punti: ognuno con la sua normale e la sua luce. */
  quad(points: readonly (readonly number[])[], normals: readonly (readonly number[])[], zone: number, shades: readonly number[]): void {
    const [a, b, c, d] = points.map((point, i) => this.vertex(point, normals[i], zone, shades[i]))
    this.join(a, b, c, d)
  }
  /** Un triangolo in piena luce. */
  face(points: readonly (readonly number[])[], normal: readonly number[], zone: number): void { this.index.push(...points.map((point) => this.vertex(point, normal, zone, 1))) }
  get shape(): Shape {
    return { at: Float32Array.from(this.at), normals: Int8Array.from(this.normals), data: Uint8Array.from(this.data), label: null, index: Uint16Array.from(this.index) }
  }
}

/** Il profilo della cornice, da fuori verso il tetto: quanto sta in fuori, a che altezza, verso dove guarda e quanta luce prende. */
const HALF = Math.SQRT1_2
const PROFILE = ((): readonly { readonly out: number; readonly y: number; readonly n: readonly [out: number, up: number]; readonly shade: number }[] => {
  const { out, back, top, round } = RIM, curve = round * (1 - HALF)
  return [
    { out, y: WALL.high - 0.01, n: [1, 0], shade: 0.9 }, { out, y: top - round, n: [1, 0], shade: 1 }, { out: out - curve, y: top - curve, n: [HALF, HALF], shade: 1 }, { out: out - round, y: top, n: [0, 1], shade: 1 },
    { out: round - back, y: top, n: [0, 1], shade: 1 }, { out: curve - back, y: top - curve, n: [-HALF, HALF], shade: 1 }, { out: -back, y: top - round, n: [-1, 0], shade: 0.95 }, { out: -back, y: SLAB - 0.01, n: [-1, 0], shade: FOOT },
  ]
})()

type Ring = readonly { readonly x: number; readonly z: number; readonly outX: number; readonly outZ: number }[]
/** Quattro angoli, o un tondo: sempre in giro come il bordo di un edificio, in misure da uno. */
const SQUARE: Ring = WAYS.map(([x, z]) => ({ x: x - z, z: z + x, outX: 0, outZ: 0 })), ROUND: Ring = Array.from({ length: 20 }, (_, i) => { const x = Math.cos(i * Math.PI / 10), z = Math.sin(i * Math.PI / 10); return { x, z, outX: x, outZ: z } })

/**
 * Una cosa posata sul tetto: un giro di fianchi, un bordo smussato e un piano in cima. Un tondo ha i fianchi sfumati, una cassa no. `soft`: quanto
 * è larga l'ombra che lascia intorno a sé.
 */
function solid(pen: Pen, ring: Ring, { x, z, wide, deep, low, high, round, soft = 0 }: { x: number; z: number; wide: number; deep: number; low: number; high: number; round: number; soft?: number }, zone: number): void {
  const at = (point: Ring[number], y: number, grown: number): number[] => [x + point.x * (wide / 2 + grown), y, z + point.z * (deep / 2 + grown)], up = [0, 1, 0]
  ring.forEach((from, i) => {
    const to = ring[(i + 1) % ring.length], long = Math.hypot(to.z - from.z, to.x - from.x), flat = [(to.z - from.z) / long, (from.x - to.x) / long]
    const [first, last] = [from, to].map(({ outX, outZ }) => (outX || outZ ? [outX, outZ] : flat)), side = ([a, b]: number[], rise: number): number[] => [a * Math.sqrt(1 - rise * rise), rise, b * Math.sqrt(1 - rise * rise)]
    if (soft) pen.quad([at(to, low, soft), at(from, low, soft), at(from, low, 0), at(to, low, 0)], [up, up, up, up], ROOF, [1, 1, FOOT, FOOT])
    pen.quad([at(to, low, 0), at(from, low, 0), at(from, high - round, 0), at(to, high - round, 0)], [side(last, 0), side(first, 0), side(first, 0), side(last, 0)], zone, [FOOT, FOOT, 1, 1])
    pen.quad([at(to, high - round, 0), at(from, high - round, 0), at(from, high, -round), at(to, high, -round)], [side(last, HALF), side(first, HALF), side(first, HALF), side(last, HALF)], zone, [1, 1, 1, 1])
    pen.face([[x, high, z], at(to, high, -round), at(from, high, -round)], up, zone)
  })
}

/** Dove stanno le macchine: lontano dal bordo e una dall'altra, sempre negli stessi posti per la stessa pianta. */
export function unitsOn(cells: readonly (readonly [col: number, row: number])[], inside: Inside): { x: number; z: number }[] {
  const free = cells.filter(([col, row]) => [-1, 0, 1, 2].every((across) => [-1, 0, 1].every((down) => inside(col + across, row + down))))
  const most = cells.length < UNITS.first ? 0 : 1 + Math.floor(cells.length / UNITS.every), found: { x: number; z: number }[] = []
  // la prima in fondo a sinistra, lontano dall'ingresso; le altre dove sono più distanti da quelle che ci sono già
  while (found.length < most && free.length) {
    const far = ([col, row]: readonly [number, number]): number => Math.min(...found.map(({ x, z }) => Math.hypot(col - x, row - 0.5 - z)))
    const best = found.length ? free.reduce((one, other) => (far(other) > far(one) ? other : one)) : free[0]
    if (found.length && far(best) < UNITS.apart) break
    found.push({ x: best[0], z: best[1] - 0.5 })
  }
  return found
}

/** Il tetto di un piano; `null` se non c'è neanche una stanza. */
export function roofShape(structure: StructureLook, floor: number): { readonly shape: Shape; readonly covers: Inside } | null {
  const roomAt = roomsOf(structure, floor), covers: Inside = (col, row) => roomAt(col, row) > 0, cells: [number, number][] = [], rooms = structure.rooms[floor] as Uint16Array | undefined
  rooms?.forEach((room, number) => { const col = (number % COLUMNS) + 1, row = Math.floor(number / COLUMNS) + 1; if (room && covers(col, row)) cells.push([col, row]) })
  if (!cells.length) return null
  const pen = new Pen()
  // prima ciò che sporge: mentre compare, ciò che ha dietro non gli si vede attraverso
  for (const { x, z } of unitsOn(cells, covers)) {
    const { wide, deep, high, round, fan, soft } = UNIT, top = SLAB + high
    for (const aside of [-wide / 4, wide / 4]) {
      solid(pen, ROUND, { x: x + aside, z, wide: fan * 0.6, deep: fan * 0.6, low: top, high: top + 0.07, round: 0.02 }, HUB)
      solid(pen, ROUND, { x: x + aside, z, wide: fan * 2, deep: fan * 2, low: top - 0.01, high: top + 0.04, round: 0.03 }, DARK)
    }
    // l'ombra sta un filo sopra la lastra: sullo stesso piano sfarfallerebbe
    solid(pen, SQUARE, { x, z, wide, deep, low: SLAB + 0.004, high: top, round, soft }, CASE)
  }
  for (const loop of outlineOf(cells, covers)) loop.forEach((from, i) => {
    const to = loop[(i + 1) % loop.length], wayX = Math.sign(to.x - from.x), wayZ = Math.sign(to.z - from.z)
    // si esce a sinistra di chi cammina
    const outX = wayZ, outZ = -wayX
    for (let k = 1; k < PROFILE.length; k++) {
      const [low, high] = [PROFILE[k - 1], PROFILE[k]], at = (corner: Corner, { out, y }: (typeof PROFILE)[number]): number[] => [corner.x + corner.outX * out, y, corner.z + corner.outZ * out]
      const facing = ({ n: [out, up] }: (typeof PROFILE)[number]): number[] => [outX * out, up, outZ * out]
      pen.quad([at(to, low), at(from, low), at(from, high), at(to, high)], [facing(low), facing(low), facing(high), facing(high)], EDGE, [low.shade, low.shade, high.shade, high.shade])
    }
  })
  // la lastra, a mezze caselle: ai piedi della cornice arriva meno luce. I vertici sono in comune, così un negozio grande quanto l'isolato ci sta
  const known = new Map<string, readonly [number: number, light: boolean]>()
  const point = (x: number, z: number): readonly [number: number, light: boolean] => {
    const key = `${x} ${z}`, before = known.get(key)
    if (before) return before
    const light = [-1, 1].every((across) => [-1, 1].every((down) => covers(Math.floor((x * 2 + across) / 4) + 1, Math.floor((z * 2 + down) / 4) + 1)))
    const made = [pen.vertex([x / 2, SLAB, z / 2], [0, 1, 0], ROOF, light ? 1 : FOOT), light] as const
    known.set(key, made)
    return made
  }
  for (const [col, row] of cells) for (const [right, down] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const x = (col - 1) * 2 + right, z = (row - 1) * 2 + down, [a, b, c, d] = [point(x, z + 1), point(x + 1, z + 1), point(x + 1, z), point(x, z)]
    // l'ombra gira l'angolo senza scalini: si taglia dall'angolo scuro verso quello chiaro
    pen.join(a[0], b[0], c[0], d[0], Number(a[1]) + Number(c[1]) < Number(b[1]) + Number(d[1]))
  }
  return { shape: pen.shape, covers }
}

/** Il punto è già al suo posto: resta da leggere il colore. La lastra è a teli di due metri, con una riga appena visibile fra l'uno e l'altro. */
const RECIPE: Recipe = {
  name: 'roof', uniforms: {}, head: 'attribute vec2 aRows;', start: 'float row = aRows.x;', normal: '', place: '',
  passes: 'varying vec3 vSheet;', after: `vSheet = vec3(position.xz * 0.5, aData.x < ${ROOF}.5 ? 1.0 : 0.0);`,
  helpers: LINES, drawn: 'diffuseColor.rgb *= 1.0 - 0.13 * vSheet.z * lines(vSheet.xy, 0.018, fwidth(vSheet.xy));',
}

export class Roof {
  readonly group = new Group()
  /** Quanto si vede, da 0 a 1: a 1 l'edificio è chiuso. */
  seen = 0
  private covers: Inside = () => false
  /** Intero, e mentre compare o svanisce. *Perché due:* intero si disegna per primo, e la scheda salta tutto ciò che copre. */
  private readonly whole: Material
  private readonly coming: Material
  private meshes: { readonly whole: Mesh; readonly coming: Mesh } | null = null
  private row: number | null = null

  constructor(private readonly palette: Palette, wardrobe: Wardrobe, private readonly colors: () => Pick<BuildingColors, 'band'>) {
    this.whole = wardrobe.opaque(RECIPE)
    this.coming = wardrobe.written(RECIPE)
  }

  /** Lo rifà sopra la pianta di un piano, nei colori del negozio. */
  show(structure: StructureLook, floor: number): void {
    this.clear()
    const made = roofShape(structure, floor), { band } = this.colors()
    const colorOf = ({ name }: Zone): string => (name === 'rim' ? band : name === 'roof' ? mixed(COLORS.roof, band, TINGE) : COLORS[name as keyof typeof COLORS])
    this.covers = made?.covers ?? (() => false)
    if (!made) return
    this.row ??= this.palette.add(ZONES, colorOf)
    this.palette.paint(this.row, ZONES, colorOf)
    const merged = merge([{ shape: made.shape, x: 0, y: 0, z: 0, turn: 0, colors: this.row, thing: 0 }])
    if (!merged) return
    const whole = meshOf(merged, this.whole), coming = meshOf(merged, this.coming)
    whole.renderOrder = -1
    coming.renderOrder = GLASS_LAST + 1
    this.meshes = { whole, coming }
    this.group.add(whole, coming)
    this.fade()
  }
  private fade(): void {
    if (!this.meshes) return
    this.meshes.whole.visible = this.seen === 1
    this.meshes.coming.visible = this.seen > 0 && this.seen < 1
    this.coming.opacity = this.seen * this.seen * (3 - 2 * this.seen)
  }

  /** Compare o svanisce, un po' alla volta. `true`: sta ancora cambiando. */
  update(closed: boolean, seconds: number): boolean {
    const before = this.seen
    this.seen = closed ? Math.min(1, before + seconds / TIME) : Math.max(0, before - seconds / TIME)
    if (this.seen !== before) this.fade()
    return this.seen !== before
  }

  /** Dove uno sguardo incontra il tetto, se l'edificio è chiuso o si sta chiudendo; `null` se passa fuori. */
  under({ eye, ground }: Gaze): number | null {
    const part = 1 - WALL.high / eye.y
    if (!this.seen || part < 0) return null
    return this.covers(Math.floor(eye.x + (ground.x - eye.x) * part) + 1, Math.floor(eye.z + (ground.z - eye.z) * part) + 1) ? part : null
  }

  private clear(): void {
    if (!this.meshes) return
    const { whole, coming } = this.meshes
    this.group.remove(whole, coming)
    whole.geometry.dispose()
    coming.geometry.dispose()
    this.meshes = null
  }
  dispose(): void { this.clear() }
}
