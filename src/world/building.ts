// L'edificio aperto dall'alto (docs/tecnica/negozio-3d.md, 5.1): i muri di un piano fusi in due forme, una opaca e una di vetro. Ogni vertice
// sa da che lato sta: per abbassare un lato, o rialzarlo, basta cambiare un numero.
import { Group } from 'three'
import type { Material, Mesh } from 'three'
import { getStructure } from '../catalog'
import type { CatalogId, Edge } from '../shared/basics'
import type { StructureLook } from '../shared/frame'
import type { Zone } from '../shared/models'
import { TINTS } from '../shared/tints'
import { corner, withoutHeads } from './fitting'
import type { Company } from './furniture'
import { castFrom, GLASS_LAST, meshOf } from './furniture'
import type { Figure, GhostLook } from './ghosts'
import { edgeKey, edgeLine, edgesOf } from './grid'
import type { Recipe, Wardrobe } from './materials'
import type { Placed } from './merge'
import { merge } from './merge'
import type { Form, Pack } from './model'
import type { Palette } from './palette'
import { WALL } from './plain'
import type { Arrival, Face, SideNumber } from './walls'
import { INNER, OUT, SIDES, postAt, roomsOf, wallSpot } from './walls'

/** Quanto restano alti i muri abbassati, e in quanto tempo salgono o scendono, in secondi (AS-54). */
export const LOW = 0.9
const TIME = 0.25
/** Un muro si abbassa quando la telecamera lo guarda da fuori, anche un po' di lato. */
const FACING = 0.12

const NOTHING: ReadonlySet<string> = new Set()
/** Il nome di un pezzo in `building.glb`. */
const nameOf = (piece: CatalogId): string => piece.replace('structure-', '')

/** Le tinte dell'edificio, come le dice il negozio: `main` e `second` sono i due colori aziendali. */
export interface BuildingColors {
  readonly wall: string; readonly outside: string; readonly back: string; readonly band: string; readonly trim: string; readonly frame: string
}
/** Le tinte di partenza (AS-16, AS-17): il bianco e il crema di AS-20. */
const WHITE = TINTS[0].color, CREAM = TINTS[1].color
export const BUILDING_COLORS = { wall: CREAM, outside: WHITE, back: WHITE, frame: '#fbfaf6' }
/** Con la fascia e il filo nei colori del negozio (AS-18). */
export const buildingIn = ({ main, second }: Company): BuildingColors => ({ ...BUILDING_COLORS, band: main, trim: second })
/**
 * Il bordo del taglio: scuro sopra un muro, azzurro dove sopra c'è un vetro. Non prende né luce né ombra. *Perché:* l'ombra la fa il muro intero,
 * e su un taglio che gli sta dentro disegnava dei gradini.
 */
const CUT = { wall: 'vec3(0.032, 0.063, 0.06)', glass: 'vec3(0.38, 0.66, 0.78)' }

/** Il quarto numero di un vertice: sopra questo il taglio è azzurro; intorno a questo il vertice sparisce finché il muro è più basso di così, in metri (modelli.md, 3.4). */
const OVER_GLASS = 127.5, OVER_OPENING = 102, STANDS = 2

/** Quanto deve essere alto ogni lato, visto da dove sta la telecamera: 0 a sud, un quarto di giro a est. */
export function heightsFrom(turn: number, wallsUp: boolean): number[] {
  if (wallsUp) return SIDES.map(() => WALL.high)
  return SIDES.map((_, side) => (side === INNER || OUT[side][0] * Math.sin(turn) + OUT[side][1] * Math.cos(turn) > FACING ? LOW : WALL.high))
}
/** L'altezza di ogni insieme di lati, uno per bit: il più alto fra loro. */
export function highestOf(heights: readonly number[], into: number[]): number[] {
  into[0] = WALL.high
  for (let sides = 1; sides < 1 << heights.length; sides++) into[sides] = heights.reduce((most, high, side) => (sides & (1 << side) ? Math.max(most, high) : most), 0)
  return into
}

/**
 * `trims`: le zone del filo in alto. Un muro tagliato non ce l'ha più: schiacciato sul taglio sporgerebbe, e si vedrebbe come un graffio.
 * Ciò che sta sopra un'apertura sparisce allo stesso modo: sarebbe una sbarra a mezz'aria.
 */
const recipeFor = (heights: { value: number[] }, trims: readonly number[]): Recipe => ({
  name: `building ${trims.join()}`, uniforms: { uHeights: heights },
  head: `attribute vec2 aRows; uniform float uHeights[${heights.value.length}];`,
  start: `float row = aRows.x, high = uHeights[int(aRows.y + 0.5)]; bool cut = position.y > high - 0.002;
    bool gone = (high < ${STANDS.toFixed(1)} && abs(aData.w - ${OVER_OPENING}.0) < 10.0) || (high < ${(WALL.high - 0.01).toFixed(3)} && (${trims.map((zone) => `abs(aData.x - ${zone}.0) < 0.5`).join(' || ') || 'false'}));`,
  normal: '',
  place: 'if (gone) transformed.y = -1.0; else if (cut) transformed.y = high;',
  after: `if (cut && normal.y > 0.5) { vPaint = aData.w > ${OVER_GLASS} ? ${CUT.glass} : ${CUT.wall}; vShade = -1.0; }`,
})

/** Un pezzo di muro al suo posto: da che lato sta, le sue due facce, e la riga dei suoi colori. */
interface Laid { readonly x: number; readonly z: number; readonly turn: number; readonly side: SideNumber; readonly faces: readonly [Face, Face]; readonly colors: number }

export class Building {
  readonly group = new Group()
  /** Mette un pezzo sulla pianta che si vede adesso. */
  private lay: ((edge: Edge, piece: CatalogId) => Laid) | null = null
  /** Quanto è alto adesso ogni lato, e ogni insieme di lati: questi numeri li legge lo shader. */
  private readonly now = SIDES.map(() => WALL.high)
  private readonly heights = { value: highestOf(this.now, []) }
  private readonly opaque: Material
  private readonly glass: Material
  private readonly shadow: Material
  private meshes: Mesh[] = []
  private rows: number[] = []
  private readonly pieces: Pack['pieces']

  constructor(private readonly pack: Pack, private readonly palette: Palette, wardrobe: Wardrobe, private readonly colors: () => BuildingColors) {
    const recipe = recipeFor(this.heights, pack.zones.flatMap(({ name }, zone) => (name.endsWith('_trim') ? [zone] : [])))
    this.opaque = wardrobe.opaque(recipe)
    this.glass = wardrobe.glass(recipe)
    // l'ombra resta sempre quella del muro intero
    this.shadow = wardrobe.shadow({ ...recipe, name: 'whole building', place: '' })
    const fit = (name: string, form: Form): Form => (name === 'wall-corner' ? corner(form, WALL.thick / 2, false) : name === 'partition-corner' ? corner(form, WALL.inner / 2, true) : withoutHeads(form))
    this.pieces = new Map([...pack.pieces].map(([name, { near, far }]) => [name, { near: fit(name, near), far: fit(name, far) }]))
  }

  /**
   * Rifà tutti i muri di un piano: con mille pezzi meno di un millesimo di secondo. `hidden`: i bordi su cui c'è una sagoma; il pezzo che ci
   * sta sotto non si disegna, neanche se è più largo (6.3).
   */
  show(structure: StructureLook, floor: number, hidden: ReadonlySet<string> = NOTHING): void {
    this.clear()
    const roomAt = roomsOf(structure, floor), colors = this.colors()
    const painted = new Map(structure.wallTints.map(({ edge, tints }) => [edgeKey(edge), tints]))
    /** AS-16, AS-17: la sala e l'esterno hanno la fascia e il filo del negozio, le stanze di servizio no. */
    const faceOf = (edge: Edge) => (room: number, first: boolean): Face => {
      const tint = painted.get(edgeKey(edge))?.[first ? 0 : 1] ?? null, shop = !room || structure.uses[room - 1] === 'sales'
      const wall = tint === null ? (room ? (shop ? colors.wall : colors.back) : colors.outside) : TINTS[tint].color
      return { wall, band: shop ? colors.band : wall, trim: shop ? colors.trim : wall }
    }
    const rowOf = new Map<string, number>()
    /** Le zone della faccia davanti si chiamano `out_…`, quelle della faccia dietro `in_…`. */
    const row = (out: Face, inside: Face): number => {
      const key = [out, inside].map(({ wall, band, trim }) => `${wall} ${band} ${trim}`).join(), before = rowOf.get(key)
      if (before !== undefined) return before
      const made = this.palette.add(this.pack.zones, ({ name, start }: Zone) => {
        const { wall, band, trim } = name.startsWith('in_') ? inside : out
        return start === 'wall' || start === 'outside' ? wall : start === 'band' ? band : start === 'trim' ? trim : start === 'frame' ? colors.frame : start
      })
      this.rows.push(made)
      rowOf.set(key, made)
      return made
    }
    const lay = this.lay = (edge, piece) => {
      const { x, z, turn, side, faces } = wallSpot(edge, getStructure(piece).width ?? 1, roomAt, faceOf(edge)), [first, second] = faces
      return { x, z, turn, side, faces, colors: side === 0 || side === 3 || side === INNER ? row(first, second) : row(second, first) }
    }
    const list: Record<keyof Form, Placed[]> = { opaque: [], glass: [] }
    const put = (name: string, x: number, z: number, turn: number, colorRow: number, sides: number): void => {
      const piece = this.pieces.get(name)
      if (piece) for (const kind of ['opaque', 'glass'] as const) { const shape = piece.near[kind]; if (shape) list[kind].push({ shape, x, y: 0, z, turn, colors: colorRow, thing: sides }) }
    }
    const crossings = new Map<string, { x: number; z: number; arrivals: Arrival[] }>()
    for (const { edge, piece } of structure.edges) {
      if (edge.floor !== floor) continue
      const wide = getStructure(piece).width ?? 1, { x, z, turn, side, faces, colors: colorRow } = lay(edge, piece)
      if (!hidden.size || !edgesOf(edge, wide).some((one) => hidden.has(edgeKey(one)))) put(nameOf(piece), x, z, turn, colorRow, 1 << side)
      const { x1, z1, x2, z2 } = edgeLine(edge, wide), along = edge.side === 'north'
      for (const [cornerX, cornerZ, way] of [[x1, z1, along ? 1 : 2], [x2, z2, along ? 3 : 0]] as const) {
        const key = `${cornerX} ${cornerZ}`, crossing = crossings.get(key) ?? { x: cornerX, z: cornerZ, arrivals: [] }
        crossing.arrivals.push({ way, side, faces })
        crossings.set(key, crossing)
      }
    }
    for (const { x, z, arrivals } of crossings.values()) {
      const post = postAt(arrivals)
      if (post) put(post.piece, x + post.x, z + post.z, 0, row(post.along, post.across), post.sides)
    }
    for (const kind of ['opaque', 'glass'] as const) {
      const merged = merge(list[kind])
      if (!merged) continue
      const mesh = meshOf(merged, kind === 'glass' ? this.glass : this.opaque)
      if (kind === 'glass') mesh.renderOrder = GLASS_LAST
      else { mesh.receiveShadow = true; castFrom(mesh, this.shadow, () => true) }
      this.group.add(mesh)
      this.meshes.push(mesh)
    }
  }

  /** Un pezzo di muro che non c'è ancora, nei colori che avrebbe lì. Vale fino al prossimo `show`. */
  ghost(edge: Edge, piece: CatalogId, look: GhostLook): Figure | null {
    const form = this.pieces.get(nameOf(piece))?.near, laid = this.lay?.(edge, piece)
    return form && laid ? { form, x: laid.x, z: laid.z, turn: laid.turn, colors: laid.colors, look } : null
  }

  /** Quanto è alto adesso un lato, in metri. */
  highAt(side: SideNumber): number { return this.now[side] }

  /** Alza e abbassa i lati, un po' alla volta. `true`: qualcosa si muove ancora. */
  update(turn: number, wallsUp: boolean, seconds: number): boolean {
    const wanted = heightsFrom(turn, wallsUp), { now } = this, most = ((WALL.high - LOW) / TIME) * seconds
    let moving = false
    for (let side = 0; side < now.length; side++) {
      const way = wanted[side] - now[side]
      if (way) { now[side] += Math.max(-most, Math.min(most, way)); moving = true }
    }
    if (moving) highestOf(now, this.heights.value)
    return moving
  }

  private clear(): void {
    for (const mesh of this.meshes) { this.group.remove(mesh); mesh.geometry.dispose() }
    for (const row of this.rows) this.palette.remove(row)
    this.meshes = []
    this.rows = []
  }
  dispose(): void { this.clear() }
}
