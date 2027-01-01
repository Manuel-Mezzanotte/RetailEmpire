// L'edificio aperto dall'alto (docs/tecnica/negozio-3d.md, 5.1): i muri di un piano fusi in due forme, una opaca e una di vetro. Ogni vertice
// sa da che lato sta: per abbassare un lato, o rialzarlo, basta cambiare un numero.
import { Group } from 'three'
import type { Material, Mesh } from 'three'
import { getStructure } from '../catalog'
import type { CatalogId, Edge } from '../shared/basics'
import type { StructureLook } from '../shared/frame'
import type { Zone } from '../shared/models'
import { TINTS } from '../shared/tints'
import { IS_HEAD, OVER, corner, joined, risingWithWall, withoutHeads } from './fitting'
import type { Company } from './furniture'
import { castFrom, GLASS_LAST, meshOf } from './furniture'
import type { Gate } from './gates'
import { Gates } from './gates'
import type { Figure, GhostLook } from './ghosts'
import type { Standing } from './grid'
import { edgeKey, edgeLine, edgesOf } from './grid'
import type { Recipe, Wardrobe } from './materials'
import type { Placed } from './merge'
import { merge } from './merge'
import type { Door, Form, Pack } from './model'
import type { Motion } from './motion'
import type { Palette } from './palette'
import { ThingTable } from './palette'
import { WALL } from './plain'
import type { Arrival, Face, SideNumber } from './walls'
import { INNER, OUT, SIDES, postAt, roomsOf, wallSpot } from './walls'

/** Quanto restano alti i muri abbassati, e in quanto tempo salgono o scendono, in secondi (AS-54). */
export const LOW = 0.9
const TIME = 0.25
/** Un muro si abbassa quando la telecamera lo guarda da fuori, anche un po' di lato. */
const FACING = 0.12

const NOTHING: ReadonlySet<string> = new Set()
const NOWHERE: Standing = { x: 0, z: 0, turn: 0, width: 1, depth: 1 }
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
/** Il colore di una zona di un pezzo di muro. Quelle della faccia davanti si chiamano `out_…`, quelle della faccia dietro `in_…`. */
export function zoneColor({ name, start }: Zone, out: Face, inside: Face, frame: string): string {
  const { wall, band, trim } = name.startsWith('in_') ? inside : out
  return start === 'wall' || start === 'outside' ? wall : start === 'band' ? band : start === 'trim' ? trim : start === 'frame' ? frame : start
}
/** Un pezzo di muro da solo, come sta in sala, per la sua miniatura: una porta ha le ante chiuse. `null`: non è un pezzo di muro. */
export function wallPiece(pack: Pack, piece: CatalogId): Form | null { return wholeOf(pack.pieces, leavesIn(pack, nameOf(piece)), nameOf(piece)) }
/** Un pezzo con le sue ante, chiuse. */
function wholeOf(pieces: Pack['pieces'], leaves: Leaves | null, name: string): Form | null {
  const frame = pieces.get(name)?.near, leaf = pieces.get(leaves?.leaf ?? '')?.near
  return frame ? joined([{ form: frame, x: 0, turn: 0 }, ...(leaf && leaves ? leaves.hinges.map(({ x, closed }) => ({ form: leaf, x, turn: closed * RADIANS })) : [])]) : null
}
function leavesIn({ notes }: Pack, name: string): Leaves | null {
  const its = notes.get(name) as Partial<Leaves> | undefined
  return its?.leaf && its.hinges ? { leaf: its.leaf, hinges: its.hinges } : null
}
/**
 * Il bordo del taglio: scuro sopra un muro, azzurro dove sopra c'è un vetro. Non prende né luce né ombra. *Perché:* l'ombra la fa il muro intero,
 * e su un taglio che gli sta dentro disegnava dei gradini.
 */
const CUT = { wall: 'vec3(0.032, 0.063, 0.06)', glass: 'vec3(0.38, 0.66, 0.78)' }

/**
 * Di quanto il taglio sta davanti a ciò che è schiacciato alla sua quota, in metri verso l'occhio: prima quello scuro, poi quello di un vetro, poi
 * il resto. *Perché:* sono tutti sullo stesso piano, e senza un ordine la scheda ne sceglieva uno diverso a ogni fotogramma. Cambia solo la profondità:
 * abbassare davvero una faccia lascerebbe una fessura fra il muro e il suo taglio.
 */
const AHEAD = { wall: 0.004, glass: 0.002 }

/** Quanti insieme di lati ci sono. Il secondo numero di riga di un vertice è il suo insieme di lati, più la riga della sua anta per questo. */
const SETS = 1 << SIDES.length
/** Un'anta gira intorno al suo cardine. */
const TURN_LEAF = 'if (leaf > 0) transformed.xz = hinge.xy + turned(transformed.xz - hinge.xy, hinge.z);'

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
 * Ciò che sta sopra un'apertura non c'è finché il muro non arriva alla sua quota: schiacciato più in basso sarebbe una sbarra a mezz'aria.
 */
const recipeFor = (heights: { value: number[] }, trims: readonly number[], leaves: ThingTable): Recipe => ({
  name: `building ${trims.join()}`, uniforms: { uHeights: heights, uLeaves: { value: leaves.texture } },
  head: `attribute vec2 aRows; uniform float uHeights[${SETS}]; uniform highp sampler2D uLeaves;`,
  start: `int stands = int(aRows.y + 0.5), leaf = stands / ${SETS}; float row = aRows.x, high = uHeights[stands - leaf * ${SETS}];
    vec3 hinge = leaf > 0 ? texelFetch(uLeaves, ivec2(1, leaf), 0).xyz : vec3(0.0); bool cut = position.y > high - 0.002;
    bool glassy = aData.w > ${OVER.most.toFixed(1)}, gone = (!glassy && high < aData.w * ${OVER.step}) || (high < ${(WALL.high - 0.01).toFixed(3)} && (${trims.map((zone) => `abs(aData.x - ${zone}.0) < 0.5`).join(' || ') || 'false'}));`,
  normal: 'if (leaf > 0) objectNormal.xz = turned(objectNormal.xz, hinge.z);',
  place: `if (gone) transformed.y = -1.0; else if (cut) transformed.y = high; ${TURN_LEAF}`,
  after: `if (cut && normal.y > 0.5) { vPaint = glassy ? ${CUT.glass} : ${CUT.wall}; vShade = -1.0; }`,
  ahead: `cut && normal.y > 0.5 ? (glassy ? ${AHEAD.glass} : ${AHEAD.wall}) : 0.0`,
})

/** Dove `building.glb` dice che vanno le ante di una porta (modelli.md, 3.2): che pezzo sono, e i loro cardini. */
interface Leaves { readonly leaf: string; readonly hinges: readonly { readonly x: number; readonly closed: number; readonly open: number }[] }
/** Un'anta al suo posto: la sua riga, come si apre, e quanto è spesso ciò che ha accanto: metà muro e metà anta, in metri. */
interface Leaf { readonly row: number; readonly at: Standing; readonly door: Door; readonly clear: number }
const RADIANS = Math.PI / 180
/** Quanto sporge un'anta dal suo mezzo, maniglie comprese, più un filo d'aria. */
const thickOf = (leaf: Form | undefined): number => { const at = leaf?.opaque?.at ?? []; let most = 0; for (let i = 2; i < at.length; i += 3) most = Math.max(most, Math.abs(at[i])); return most + 0.005 }
/** Quanto è lunga un'anta dal suo cardine, in metri: la più larga. */
const LEAF = 0.92

/** Un pezzo di muro al suo posto: da che lato sta, le sue due facce, e la riga dei suoi colori. */
interface Laid { readonly x: number; readonly z: number; readonly turn: number; readonly side: SideNumber; readonly faces: readonly [Face, Face]; readonly colors: number }

export class Building {
  readonly group = new Group()
  /** Come i muri si abbassano e le ante girano: lo leggono anche le ombre, e le prove. */
  readonly recipe: Recipe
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
  /** Le porte, e le loro ante: la riga 0 è di ciò che non gira. */
  private readonly gates = new Gates()
  private readonly turns = new ThingTable()
  private leaves: readonly Leaf[] = []

  constructor(private readonly pack: Pack, private readonly palette: Palette, wardrobe: Wardrobe, private readonly colors: () => BuildingColors) {
    const recipe = this.recipe = recipeFor(this.heights, pack.zones.flatMap(({ name }, zone) => (name.endsWith('_trim') ? [zone] : [])), this.turns)
    this.turns.add(NOWHERE, [])
    this.opaque = wardrobe.opaque(recipe)
    this.glass = wardrobe.glass(recipe)
    // l'ombra resta sempre quella del muro intero, senza le teste in mezzo
    this.shadow = wardrobe.shadow({ ...recipe, name: 'whole building', place: `if (int(aData.y + 0.5) == ${IS_HEAD}) transformed = vec3(0.0, -1.0, 0.0); ${TURN_LEAF}` })
    const fit = (name: string, form: Form): Form => risingWithWall(name === 'wall-corner' ? corner(form, WALL.thick / 2, false) : name === 'partition-corner' ? corner(form, WALL.inner / 2, true) : withoutHeads(form))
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
    const row = (out: Face, inside: Face): number => {
      const key = [out, inside].map(({ wall, band, trim }) => `${wall} ${band} ${trim}`).join(), before = rowOf.get(key)
      if (before !== undefined) return before
      const made = this.palette.add(this.pack.zones, (zone) => zoneColor(zone, out, inside, colors.frame))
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
    const gates: Gate[] = [], leaves: Leaf[] = []
    for (const { edge, piece } of structure.edges) {
      if (edge.floor !== floor) continue
      const wide = getStructure(piece).width ?? 1, { x, z, turn, side, faces, colors: colorRow } = lay(edge, piece)
      const { x1, z1, x2, z2 } = edgeLine(edge, wide), along = edge.side === 'north'
      if (!hidden.size || !edgesOf(edge, wide).some((one) => hidden.has(edgeKey(one)))) {
        const name = nameOf(piece), has = this.leavesOf(name), thick = has ? thickOf(this.pieces.get(has.leaf)?.near) : 0, cos = Math.cos(turn), sin = Math.sin(turn)
        put(name, x, z, turn, colorRow, 1 << side)
        for (const { x: aside, closed, open } of has?.hinges ?? []) {
          const at = { x, z, turn, width: 1, depth: 1 }, door: Door = { kind: 'turn', amount: open, x: aside, y: 0, z: 0, boards: [] }, row = this.turns.add(at, [door])
          const hinge = [x + aside * cos, z - aside * sin] as const, half = wide / (has?.hinges.length ?? 1) / 2, middle = aside + (closed ? -half : half)
          leaves.push({ row, at, door, clear: (side === INNER ? WALL.inner : WALL.thick) / 2 + thick })
          put(has?.leaf ?? '', ...hinge, turn + closed * RADIANS, colorRow, (1 << side) + row * SETS)
          // aperta verso l'interno va dalla parte opposta al fronte
          gates.push({ key: `${edgeKey(edge)} ${aside}`, x: x + middle * cos, z: z - middle * sin, half, hinge, long: LEAF, into: along ? [0, -Math.sign(cos)] : [-Math.sign(sin), 0] })
        }
      }
      for (const [cornerX, cornerZ, way] of [[x1, z1, along ? 1 : 2], [x2, z2, along ? 3 : 0]] as const) {
        const key = `${cornerX} ${cornerZ}`, crossing = crossings.get(key) ?? { x: cornerX, z: cornerZ, arrivals: [] }
        crossing.arrivals.push({ way, side, faces })
        crossings.set(key, crossing)
      }
    }
    this.leaves = leaves
    this.gates.set(gates)
    gates.forEach((_, index) => { this.turn(index) })
    for (const { x, z, arrivals } of crossings.values()) {
      const post = postAt(arrivals)
      if (post) put(post.piece, x + post.x, z + post.z, 0, row(post.along, post.across), post.sides)
    }
    for (const kind of ['opaque', 'glass'] as const) {
      const merged = merge(list[kind])
      if (!merged) continue
      const mesh = meshOf(merged, kind === 'glass' ? this.glass : this.opaque)
      if (kind === 'glass') mesh.renderOrder = GLASS_LAST
      else mesh.receiveShadow = true
      // i vetri fanno ombra come il muro: con il sole che passa si vedrebbero due luci, una dritta e una storta (5.3)
      castFrom(mesh, this.shadow, () => true)
      this.group.add(mesh)
      this.meshes.push(mesh)
    }
  }

  /** Le porte si aprono davanti a chi ci sta per passare. `true`: qualche anta si è mossa. */
  pass(motion: Motion, floor: number, seconds: number): boolean {
    let moved = false
    this.gates.update(motion, floor, seconds, (index) => { this.turn(index); moved = true })
    return moved
  }
  /** Mette un'anta com'è aperta adesso. */
  private turn(index: number): void {
    const { row, at, door, clear } = this.leaves[index], { much, wide } = this.gates.at(index)
    // il cardine sta nel mezzo del muro: scostandosi l'anta ci scivola davanti, altrimenti ci finirebbe dentro. Girando di mezzo giro il doppio
    this.turns.open(row, 1, at, { ...door, z: (-wide * clear) / 2 }, much)
  }
  private leavesOf(name: string): Leaves | null { return leavesIn(this.pack, name) }

  /** Un pezzo di muro che non c'è ancora, nei colori che avrebbe lì: una porta con le sue ante chiuse. Vale fino al prossimo `show`. */
  ghost(edge: Edge, piece: CatalogId, look: GhostLook): Figure | null {
    const name = nameOf(piece), form = wholeOf(this.pieces, this.leavesOf(name), name), laid = this.lay?.(edge, piece)
    return form && laid ? { form, x: laid.x, z: laid.z, turn: laid.turn, colors: laid.colors, look } : null
  }

  /** Quanto è alto adesso un lato, in metri. */
  highAt(side: SideNumber): number { return this.now[side] }

  /** Se i muri sono tutti alti: solo allora ci si può posare sopra il tetto. */
  get isWhole(): boolean { return this.now.every((high) => high === WALL.high) }

  /** Alza e abbassa i lati, un po' alla volta. `true`: qualcosa si muove ancora. */
  update(turn: number, wallsUp: boolean, seconds: number): boolean {
    const wanted = heightsFrom(turn, wallsUp), { now } = this, most = ((WALL.high - LOW) / TIME) * seconds
    let moving = false
    for (let side = 0; side < now.length; side++) {
      const way = wanted[side] - now[side]
      if (way) { now[side] = Math.abs(way) <= most ? wanted[side] : now[side] + Math.sign(way) * most; moving = true }
    }
    if (moving) highestOf(now, this.heights.value)
    return moving
  }

  private clear(): void {
    for (const mesh of this.meshes) { this.group.remove(mesh); mesh.geometry.dispose() }
    for (const row of this.rows) this.palette.remove(row)
    for (const { row } of this.leaves) this.turns.remove(row)
    this.meshes = []
    this.leaves = []
    this.rows = []
  }
  dispose(): void { this.clear(); this.turns.dispose() }
}
