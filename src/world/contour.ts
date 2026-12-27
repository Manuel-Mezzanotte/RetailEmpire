// La riga intorno a ciò che si dipinge (docs/tecnica/negozio-3d.md, 6.3; CO-119): chiara, con un filo scuro ai lati, tutta intorno alla zona e non
// intorno a ogni pezzo. Una chiamata sola, e solo mentre si dipinge.
import { Color, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial } from 'three'
import type { Part } from '../rules/placement'
import type { Cell, Edge } from '../shared/basics'
import { WALL } from './plain'
import type { Here, SideNumber } from './walls'
import { SIDES } from './walls'

/** Un muro, visto da un bordo; `null`: lì non c'è. */
type WallAt = (edge: Edge) => Here | null

/**
 * Un rettangolo a terra o in piedi, e su quali suoi lati passa la riga. A terra `x` e `z` sono il centro; in piedi sono il mezzo del lato in basso, e
 * `turn` è verso dove guarda. `side`: di che lato dell'edificio è, che si abbassa e si alza; `null` a terra.
 */
export interface Patch { readonly x: number; readonly z: number; readonly turn: number; readonly wide: number; readonly high: number; readonly side: SideNumber | null; readonly lines: number }
/** I lati e gli angoli di un rettangolo, un bit l'uno. A terra il primo è il nord, poi in senso orario; in piedi il primo è in alto, il secondo a destra di chi guarda. */
export const LINE = { up: 1, right: 2, down: 4, left: 8, upRight: 16, downRight: 32, downLeft: 64, upLeft: 128 } as const

const cellKey = ({ col, row, floor }: Cell): string => `${floor} ${col} ${row}`

/** Una riga sola intorno a tutte queste parti. Un rettangolo su cui non passa c'è solo con `all`. */
export function contourOf(parts: readonly Part[], wallAt: WallAt, all = false): Patch[] {
  const cells = new Set(parts.flatMap((part) => ('floor' in part ? [cellKey(part.floor)] : []))), faces = parts.flatMap((part) => ('wall' in part ? [faceOf(part.wall, part.side, wallAt)] : [])).filter((face) => face !== null)
  /** Quante facce finiscono in un punto, viste dalla stessa parte: due si toccano, e lì la riga non passa. */
  const ends = new Map<string, number>()
  for (const { left, right } of faces) for (const end of [left, right]) ends.set(end, (ends.get(end) ?? 0) + 1)
  const patches: Patch[] = []
  for (const part of parts) {
    if (!('floor' in part)) continue
    const { col, row, floor } = part.floor, has = (x: number, z: number): boolean => cells.has(cellKey({ col: col + x, row: row + z, floor }))
    const up = has(0, -1), right = has(1, 0), down = has(0, 1), left = has(-1, 0)
    // in un angolo che rientra, fra due righe resterebbe una tacca
    const lines = (up ? 0 : LINE.up) + (right ? 0 : LINE.right) + (down ? 0 : LINE.down) + (left ? 0 : LINE.left)
      + (up && right && !has(1, -1) ? LINE.upRight : 0) + (down && right && !has(1, 1) ? LINE.downRight : 0) + (down && left && !has(-1, 1) ? LINE.downLeft : 0) + (up && left && !has(-1, -1) ? LINE.upLeft : 0)
    if (lines || all) patches.push({ x: col - 0.5, z: row - 0.5, turn: 0, wide: 1, high: 1, side: null, lines })
  }
  for (const { left, right, patch } of faces) patches.push({ ...patch, lines: LINE.up + LINE.down + (ends.get(right) === 1 ? LINE.right : 0) + (ends.get(left) === 1 ? LINE.left : 0) })
  return patches
}

/** Un bordo a uno dei suoi quattro lati di un incrocio della griglia: 0 verso nord, poi in senso orario. */
const edgeFrom = (x: number, z: number, floor: number, way: number): Edge => (way % 2 ? { col: way === 1 ? x + 1 : x, row: z + 1, floor, side: 'north' } : { col: x + 1, row: way === 2 ? z + 1 : z, floor, side: 'west' })

/** La faccia di un muro, da un capo all'altro, e un nome per ogni capo: due facce che si toccano ce l'hanno uguale. */
function faceOf(edge: Edge, seen: 0 | 1, wallAt: WallAt): { readonly left: string; readonly right: string; readonly patch: Omit<Patch, 'lines'> } | null {
  const wall = wallAt(edge)
  if (!wall) return null
  // verso dove guarda, e che cosa ha a destra chi la guarda: contando i lati come `Facing`
  const north = edge.side === 'north', facing = north ? (seen ? 2 : 0) : seen ? 1 : 3, right = (facing + 3) % 4, [outX, outZ] = WAYS[facing], [alongX, alongZ] = WAYS[right]
  const x = edge.col - 1, z = edge.row - 1, middleX = x + (north ? 0.5 : 0), middleZ = z + (north ? 0 : 0.5)
  /** Quanto la faccia va oltre l'incrocio, o si ferma prima: dipende dal muro che lì gira. */
  const reach = (way: number): { readonly far: number; readonly name: string } => {
    const [toX, toZ] = WAYS[way], cornerX = Math.round(middleX + toX / 2), cornerZ = Math.round(middleZ + toZ / 2), at = (turned: number): Here | null => wallAt(edgeFrom(cornerX, cornerZ, edge.floor, turned))
    const from = (other: Here, looksAt: number): number => other.into[looksAt === 0 || looksAt === 3 ? 0 : 1]
    const front = at(facing), behind = at((facing + 2) % 4), name = `${edge.floor} ${cornerX} ${cornerZ}`
    // un angolo: il muro che viene in qua ferma la faccia. Chi guarda nello stesso angolo ha lo stesso nome
    if (front) return { far: -from(front, (way + 2) % 4), name: `${name} ${corner(facing, (way + 2) % 4)}` }
    if (at(way)) return { far: 0, name: `${name} ${facing} flat` }
    return behind ? { far: from(behind, way), name: `${name} ${corner(facing, way)}` } : { far: 0, name: `${name} ${facing} end` }
  }
  const toRight = reach(right), toLeft = reach((right + 2) % 4), out = wall.into[seen] + PROUD, shift = (toRight.far - toLeft.far) / 2
  return {
    left: toLeft.name, right: toRight.name,
    patch: { x: middleX + outX * out + alongX * shift, z: middleZ + outZ * out + alongZ * shift, turn: Math.atan2(outX, outZ), wide: 1 + toRight.far + toLeft.far, high: WALL.high, side: wall.side },
  }
}
/** Nord, est, sud, ovest: x e z. */
const WAYS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const
/** Le due parti verso cui guarda un angolo, in un ordine solo. */
const corner = (a: number, b: number): string => `corner ${Math.min(a, b)} ${Math.max(a, b)}`
/**
 * Quanto sta staccata dal muro, più della fascia e delle cornici; quanto da terra; quanto si ferma prima della cima, in metri. *Perché:* così
 * passa dentro l'insegna e gli scaffali a parete, che la coprono; arrivando alla cima spuntava da sopra l'insegna, alta come il muro.
 */
const PROUD = 0.03, HIGH = 0.014, UNDER_TOP = 0.012
/** Quanto è larga la riga con i suoi fili scuri, in metri, e almeno in punti dello schermo. */
const LINES = { wide: 0.12, points: 5 }

const VERTEX = /* glsl */ `
attribute vec4 aAt; attribute vec4 aLook;
uniform float uHeights[${SIDES.length}];
varying vec2 vAt; flat varying vec2 vSize; flat varying int vLines; flat varying float vFill;
void main() {
  bool stands = aLook.w > -0.5; float c = cos(aAt.z), s = sin(aAt.z);
  vec2 size = vec2(aLook.x, stands ? min(aLook.y, uHeights[int(max(aLook.w, 0.0) + 0.5)]) - ${UNDER_TOP} : aLook.y);
  /* da sinistra a destra, e dal basso in alto: a terra l'alto è il nord */
  vec2 p = position.xy + 0.5; vAt = p * size; vSize = size; vLines = int(aLook.z + 0.5) % 256; vFill = aAt.w;
  vec3 at = stands ? vec3(aAt.x + c * (p.x - 0.5) * size.x, vAt.y, aAt.y - s * (p.x - 0.5) * size.x) : vec3(aAt.x + (p.x - 0.5) * size.x, ${HIGH}, aAt.y - (p.y - 0.5) * size.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
}`
const FRAGMENT = /* glsl */ `
varying vec2 vAt; flat varying vec2 vSize; flat varying int vLines; flat varying float vFill;
uniform vec3 uLight; uniform vec3 uDark;
bool has(int line) { return (vLines / line) % 2 == 1; }
void main() {
  vec2 speed = fwidth(vAt), far = vSize - vAt; float soft = max(speed.x, speed.y), wide = max(${LINES.wide}, soft * ${LINES.points.toFixed(1)}), near = 1e3;
  if (has(${LINE.up})) near = min(near, far.y);
  if (has(${LINE.right})) near = min(near, far.x);
  if (has(${LINE.down})) near = min(near, vAt.y);
  if (has(${LINE.left})) near = min(near, vAt.x);
  if (has(${LINE.upRight})) near = min(near, max(far.x, far.y));
  if (has(${LINE.downRight})) near = min(near, max(far.x, vAt.y));
  if (has(${LINE.downLeft})) near = min(near, max(vAt.x, vAt.y));
  if (has(${LINE.upLeft})) near = min(near, max(vAt.x, far.y));
  float on = 1.0 - smoothstep(wide - soft, wide, near), light = smoothstep(wide * 0.5 - soft * 0.5, wide * 0.5 + soft * 0.5, wide * 0.82 - abs(near - wide * 0.5));
  gl_FragColor = vec4(mix(uLight, mix(uDark, uLight, light), on), max(on, vFill));
  if (gl_FragColor.a < 0.004) discard;
  #include <colorspace_fragment>
}`

/** Le zone disegnate adesso: quanto si schiariscono dentro lo dice `fill`, da 0 a 1. */
export interface Zone { readonly patches: readonly Patch[]; readonly fill: number }

export class Contour {
  readonly mesh: Mesh
  private readonly geometry = new InstancedBufferGeometry()
  private readonly material: ShaderMaterial
  private readonly heights = { value: SIDES.map(() => WALL.high) }

  constructor() {
    const plane = new PlaneGeometry(1, 1)
    this.geometry.setAttribute('position', plane.getAttribute('position'))
    this.geometry.setIndex(plane.getIndex())
    this.material = new ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false,
      uniforms: { uHeights: this.heights, uLight: { value: new Color('#ffffff') }, uDark: { value: new Color('#103536') } },
    })
    this.mesh = new Mesh(this.geometry, this.material)
    this.mesh.frustumCulled = this.mesh.matrixAutoUpdate = false
    this.mesh.renderOrder = 1
    this.show([])
  }

  show(zones: readonly Zone[]): void {
    const all = zones.flatMap(({ patches, fill }) => patches.map((patch) => ({ ...patch, fill }))), at = new Float32Array(Math.max(1, all.length) * 4), look = new Float32Array(at.length)
    all.forEach(({ x, z, turn, fill, wide, high, lines, side }, i) => { at.set([x, z, turn, fill], i * 4); look.set([wide, high, lines, side ?? -1], i * 4) })
    // un'altra grandezza è un'altra forma per la scheda grafica
    this.geometry.dispose()
    this.geometry.setAttribute('aAt', new InstancedBufferAttribute(at, 4))
    this.geometry.setAttribute('aLook', new InstancedBufferAttribute(look, 4))
    this.geometry.instanceCount = all.length
    this.mesh.visible = all.length > 0
  }
  /** Quanto è alto adesso ogni lato dell'edificio: la riga sale e scende con i muri. */
  update(highAt: (side: SideNumber) => number): void { SIDES.forEach((_, side) => { this.heights.value[side] = highAt(side as SideNumber) }) }

  dispose(): void { this.geometry.dispose(); this.material.dispose() }
}
