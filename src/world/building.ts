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
/** AS-16, AS-17. */
export const BUILDING_COLORS = { wall: '#f9e8c9', outside: '#f4f5f2', back: '#f4f5f2', frame: '#fbfaf6' }
/** Il bordo del taglio: scuro sopra un muro, azzurro dove sopra c'è un vetro. */
const CUT = { wall: 'vec3(0.045, 0.075, 0.08)', glass: 'vec3(0.38, 0.66, 0.78)' }

/** Dove sta un pezzo di muro, da che lato dell'edificio, e quali stanze ha dietro. */
export interface WallSpot { readonly x: number; readonly z: number; readonly turn: number; readonly side: SideNumber; readonly room: number }

/** Calcolo puro: `roomAt` dice il numero della stanza di una casella, 0 fuori; lo scarico è all'aperto. */
export function wallSpot(edge: Edge, width: number, indoorsAt: (col: number, row: number) => number): WallSpot {
  const { x1, z1, x2, z2 } = edgeLine(edge, width), north = edge.side === 'north'
  const before = north ? indoorsAt(edge.col, edge.row - 1) : indoorsAt(edge.col - 1, edge.row), after = indoorsAt(edge.col, edge.row)
  // fuori sta dalla parte senza stanza; fra due stanze il fronte guarda a nord o a ovest
  const side: SideNumber = before && after ? INNER : north ? (after ? 0 : 2) : after ? 3 : 1
  const [outX, outZ] = side === INNER ? (north ? OUT[0] : OUT[3]) : OUT[side]
  return { x: (x1 + x2) / 2, z: (z1 + z2) / 2, turn: Math.atan2(outX, outZ), side, room: after || before }
}

/** Quanto deve essere alto ogni lato, visto da dove sta la telecamera: 0 a sud, un quarto di giro a est. */
export function heightsFrom(turn: number, wallsUp: boolean): number[] {
  if (wallsUp) return SIDES.map(() => WALL.high)
  return SIDES.map((_, side) => (side === INNER || OUT[side][0] * Math.sin(turn) + OUT[side][1] * Math.cos(turn) > FACING ? LOW : WALL.high))
}

const recipeFor = (heights: { value: number[] }): Recipe => ({
  name: 'building', uniforms: { uHeights: heights },
  head: `attribute vec2 aRows; uniform float uHeights[${SIDES.length}];`,
  start: 'float row = aRows.x, high = uHeights[int(aRows.y + 0.5)]; bool cut = position.y > high - 0.002;',
  normal: '',
  place: 'if (cut) transformed.y = high;',
  after: `if (cut && normal.y > 0.5) vPaint = aData.w > 127.5 ? ${CUT.glass} : ${CUT.wall};`,
})

export class Building {
  readonly group = new Group()
  /** Gli stessi numeri li legge lo shader. */
  private readonly heights = { value: SIDES.map(() => WALL.high) }
  private readonly opaque: Material
  private readonly glass: Material
  private readonly shadow: Material
  private meshes: Mesh[] = []
  private rows: number[] = []

  constructor(private readonly pack: Pack, private readonly palette: Palette, wardrobe: Wardrobe, private readonly colors: () => BuildingColors) {
    const recipe = recipeFor(this.heights)
    this.opaque = wardrobe.opaque(recipe)
    this.glass = wardrobe.glass(recipe)
    // l'ombra resta sempre quella del muro intero
    this.shadow = wardrobe.shadow({ ...recipe, name: 'whole building', place: '' })
  }

  /** Rifà tutti i muri di un piano: con mille pezzi meno di un millesimo di secondo. */
  show(structure: StructureLook, floor: number): void {
    this.clear()
    const rooms = structure.rooms[floor] as Uint16Array | undefined
    const indoorsAt = (col: number, row: number): number => {
      const room = col < 1 || col > COLUMNS || row < 1 || row > ROWS ? 0 : rooms?.[(row - 1) * COLUMNS + col - 1] ?? 0
      return room && structure.uses[room - 1] !== 'dock' ? room : 0
    }
    const painted = new Map(structure.wallTints.map(({ edge, tints }) => [edgeKey(edge), tints])), colors = this.colors(), rowOf = new Map<string, number>()
    const row = (inside: string, outside: string, band: string, trim: string): number => {
      const key = [inside, outside, band, trim].join(), before = rowOf.get(key)
      if (before !== undefined) return before
      const by: Readonly<Record<string, string>> = { wall: inside, outside, band, trim, frame: colors.frame }
      const made = this.palette.add(this.pack.zones, ({ start }: Zone) => by[start] ?? start)
      this.rows.push(made)
      rowOf.set(key, made)
      return made
    }
    const list: Record<keyof Form, Placed[]> = { opaque: [], glass: [] }
    const put = (name: string, x: number, z: number, turn: number, colorRow: number, side: number): void => {
      const piece = this.pack.pieces.get(name)
      if (piece) for (const kind of ['opaque', 'glass'] as const) { const shape = piece.near[kind]; if (shape) list[kind].push({ shape, x, y: 0, z, turn, colors: colorRow, thing: side }) }
    }
    /** Chi arriva a ogni incrocio della griglia: dove due muri fanno angolo resta un vuoto da riempire. */
    const corners = new Map<string, { x: number; z: number; across: boolean; along: boolean; row: number; side: number }>()
    for (const { edge, piece } of structure.edges) {
      if (edge.floor !== floor) continue
      const { width } = getStructure(piece), wide = width ?? 1, spot = wallSpot(edge, wide, indoorsAt), sales = structure.uses[spot.room - 1] === 'sales'
      const [first, second] = painted.get(edgeKey(edge)) ?? [null, null], front = spot.side === 0 || spot.side === 3 || spot.side === INNER
      const [out, inside] = front ? [first, second] : [second, first]
      // le stanze di servizio sono bianche e senza fascia
      const wall = inside === null ? (sales ? colors.wall : colors.back) : TINTS[inside].color, face = out === null ? (spot.side === INNER ? wall : colors.outside) : TINTS[out].color
      const colorRow = row(wall, face, sales ? colors.band : wall, sales ? colors.trim : wall)
      put(piece.replace('structure-', ''), spot.x, spot.z, spot.turn, colorRow, spot.side)
      const { x1, z1, x2, z2 } = edgeLine(edge, wide), along = edge.side === 'north'
      for (const [x, z] of [[x1, z1], [x2, z2]]) {
        const key = `${x} ${z}`, corner = corners.get(key) ?? { x, z, across: false, along: false, row: colorRow, side: spot.side }
        corner[along ? 'along' : 'across'] = true
        // all'angolo fra un lato alto e uno basso resta il più basso
        corners.set(key, corner)
      }
    }
    for (const { x, z, across, along, row: colorRow, side } of corners.values()) if (across && along) put('wall-corner', x, z, 0, colorRow, side)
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
    const wanted = heightsFrom(turn, wallsUp), { value } = this.heights, most = ((WALL.high - LOW) / TIME) * seconds
    let moving = false
    for (let side = 0; side < value.length; side++) {
      const way = wanted[side] - value[side]
      if (way) { value[side] += Math.max(-most, Math.min(most, way)); moving = true }
    }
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
