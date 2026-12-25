// L'edificio aperto dall'alto (docs/tecnica/negozio-3d.md, 5.1): i muri di un piano fusi in due forme, una opaca e una di vetro. Ogni vertice
// sa da che lato sta: per abbassare un lato, o rialzarlo, basta cambiare un numero.
import { Group } from 'three'
import type { Material, Mesh } from 'three'
import { getStructure } from '../catalog'
import type { Edge } from '../shared/basics'
import { COLUMNS, ROWS } from '../shared/basics'
import type { StructureLook } from '../shared/frame'
import type { Zone } from '../shared/models'
import { TINTS } from '../shared/tints'
import { castFrom, GLASS_LAST, meshOf } from './furniture'
import { edgeKey, edgeLine } from './grid'
import type { Recipe, Wardrobe } from './materials'
import type { Placed } from './merge'
import { merge } from './merge'
import type { Form, Pack } from './model'
import type { Palette } from './palette'
import { WALL } from './plain'

/** I lati dell'edificio, più i muri di dentro. */
const SIDES = ['north', 'east', 'south', 'west', 'inner'] as const
const INNER = 4
type SideNumber = 0 | 1 | 2 | 3 | 4
/** Verso dove guarda ogni lato: x e z. */
const OUT = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const
/** Quanto restano alti i muri abbassati, e in quanto tempo salgono o scendono, in secondi (AS-54). */
const LOW = 0.9, TIME = 0.25
/** Un muro si abbassa quando la telecamera lo guarda da fuori, anche un po' di lato. */
const FACING = 0.12

/** Le tinte dell'edificio, come le dice il negozio: `main` e `second` sono i due colori aziendali. */
export interface BuildingColors {
  readonly wall: string; readonly outside: string; readonly back: string; readonly band: string; readonly trim: string; readonly frame: string
}
/** Le tinte di partenza (AS-16, AS-17): il bianco e il crema di AS-20. */
const WHITE = TINTS[0].color, CREAM = TINTS[1].color
export const BUILDING_COLORS = { wall: CREAM, outside: WHITE, back: WHITE, frame: '#fbfaf6' }
/**
 * Il bordo del taglio: scuro sopra un muro, azzurro dove sopra c'è un vetro. Non prende né luce né ombra. *Perché:* l'ombra la fa il muro intero,
 * e su un taglio che gli sta dentro disegnava dei gradini.
 */
const CUT = { wall: 'vec3(0.032, 0.063, 0.06)', glass: 'vec3(0.38, 0.66, 0.78)' }

/** Il quarto numero di un vertice: sopra questo il taglio è azzurro; intorno a questo il vertice sparisce finché il muro è più basso di così, in metri (modelli.md, 3.4). */
const OVER_GLASS = 127.5, OVER_OPENING = 102, STANDS = 2
/** Di quanto un pilastrino rientra nei muri che chiude, in metri per lato: sullo stesso piano le due facce sfarfallano. */
const TUCKED = 0.0015

/** Una faccia di un muro: la tinta e le due strisce che la attraversano. */
export interface Face { readonly wall: string; readonly band: string; readonly trim: string }
/** Dove sta un pezzo di muro, da che lato dell'edificio, e le sue due facce: prima quella a nord o a ovest. */
export interface WallSpot { readonly x: number; readonly z: number; readonly turn: number; readonly side: SideNumber; readonly faces: readonly [Face, Face] }

/** `faceOf` dà la faccia vista da una stanza; `roomAt` il numero della stanza di una casella, 0 all'aperto. */
export function wallSpot(edge: Edge, width: number, roomAt: (col: number, row: number) => number, faceOf: (room: number, first: boolean) => Face): WallSpot {
  const { x1, z1, x2, z2 } = edgeLine(edge, width), north = edge.side === 'north'
  const before = north ? roomAt(edge.col, edge.row - 1) : roomAt(edge.col - 1, edge.row), after = roomAt(edge.col, edge.row)
  // il fronte guarda all'aperto; fra due stanze guarda a nord o a ovest
  const side: SideNumber = before && after ? INNER : north ? (after ? 0 : 2) : after ? 3 : 1
  const [outX, outZ] = side === INNER ? (north ? OUT[0] : OUT[3]) : OUT[side]
  return { x: (x1 + x2) / 2, z: (z1 + z2) / 2, turn: Math.atan2(outX, outZ), side, faces: [faceOf(before, true), faceOf(after, false)] }
}

/** Un muro che arriva a un incrocio della griglia: da che parte se ne va, contando come i lati, e le sue facce. */
export interface Arrival { readonly way: 0 | 1 | 2 | 3; readonly side: SideNumber; readonly faces: readonly [Face, Face] }
/** Un pilastrino. `sides`: di che lati è, un bit l'uno. `along` è la faccia dei fianchi a nord e a sud, `across` di quelli a est e a ovest. */
export interface Post { readonly sides: number; readonly along: Face; readonly across: Face }

/**
 * Il pilastrino di un incrocio, dove un muro gira, finisce o passa fra due lati che si alzano in momenti diversi: lì resta uno spigolo aperto.
 * È uno solo, alto come il più alto dei suoi lati. *Perché:* con uno per lato, il taglio di quello basso spuntava dal muro alto come un graffio.
 * Dove un muro tira dritto non serve: gli altri gli finiscono dentro.
 */
export function postAt(arrivals: readonly Arrival[]): Post | null {
  if (!arrivals.length || arrivals.some(({ way, side }) => arrivals.some((other) => other.side === side && other.way === (way + 2) % 4))) return null
  const alongs = arrivals.filter(({ way }) => way % 2 === 1), acrosses = arrivals.filter(({ way }) => way % 2 === 0)
  const corner = alongs.length === 1 && acrosses.length === 1
  // in un angolo si vedono le due facce di fuori, quelle opposte all'altro muro; altrove quella dalla parte delle stanze
  const seen = ({ side, faces }: Arrival, away: Arrival | undefined): Face => faces[corner && away ? (away.way === 1 || away.way === 2 ? 0 : 1) : side === 0 || side === 3 ? 1 : 0]
  const along = alongs[0] as Arrival | undefined, across = acrosses[0] as Arrival | undefined
  const first = along ? seen(along, across) : across && seen(across, undefined), second = across ? seen(across, along) : first
  return first && second ? { sides: arrivals.reduce((sides, { side }) => sides | (1 << side), 0), along: first, across: second } : null
}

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

export class Building {
  readonly group = new Group()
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
    this.pieces = new Map([...pack.pieces].map(([name, piece]) => [name, name === 'wall-corner' ? { near: tucked(piece.near), far: tucked(piece.far) } : piece]))
  }

  /** Rifà tutti i muri di un piano: con mille pezzi meno di un millesimo di secondo. */
  show(structure: StructureLook, floor: number): void {
    this.clear()
    const rooms = structure.rooms[floor] as Uint16Array | undefined, colors = this.colors()
    /** Lo scarico è all'aperto. */
    const roomAt = (col: number, row: number): number => {
      const room = col < 1 || col > COLUMNS || row < 1 || row > ROWS ? 0 : rooms?.[(row - 1) * COLUMNS + col - 1] ?? 0
      return room && structure.uses[room - 1] !== 'dock' ? room : 0
    }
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
    const list: Record<keyof Form, Placed[]> = { opaque: [], glass: [] }
    const put = (name: string, x: number, z: number, turn: number, colorRow: number, sides: number): void => {
      const piece = this.pieces.get(name)
      if (piece) for (const kind of ['opaque', 'glass'] as const) { const shape = piece.near[kind]; if (shape) list[kind].push({ shape, x, y: 0, z, turn, colors: colorRow, thing: sides }) }
    }
    const crossings = new Map<string, { x: number; z: number; arrivals: Arrival[] }>()
    for (const { edge, piece } of structure.edges) {
      if (edge.floor !== floor) continue
      const wide = getStructure(piece).width ?? 1, { x, z, turn, side, faces } = wallSpot(edge, wide, roomAt, faceOf(edge)), [first, second] = faces
      const firstOut = side === 0 || side === 3 || side === INNER
      put(piece.replace('structure-', ''), x, z, turn, firstOut ? row(first, second) : row(second, first), 1 << side)
      const { x1, z1, x2, z2 } = edgeLine(edge, wide), along = edge.side === 'north'
      for (const [cornerX, cornerZ, way] of [[x1, z1, along ? 1 : 2], [x2, z2, along ? 3 : 0]] as const) {
        const key = `${cornerX} ${cornerZ}`, crossing = crossings.get(key) ?? { x: cornerX, z: cornerZ, arrivals: [] }
        crossing.arrivals.push({ way, side, faces })
        crossings.set(key, crossing)
      }
    }
    for (const { x, z, arrivals } of crossings.values()) {
      const post = postAt(arrivals)
      if (post) put('wall-corner', x, z, 0, row(post.along, post.across), post.sides)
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

/** Un pilastrino appena più stretto, tutto intorno. */
function tucked(form: Form): Form {
  const { opaque } = form
  return opaque ? { ...form, opaque: { ...opaque, at: opaque.at.map((value, i) => (i % 3 === 1 ? value : value - Math.sign(value) * TUCKED)) } } : form
}
