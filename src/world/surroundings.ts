// Alberi, siepi e case intorno all'isolato (docs/tecnica/negozio-3d.md, 5.1): fermi, fusi insieme a pezzi grandi. Chi sta fra la telecamera e
// il negozio sparisce (AS-55). La loro ombra è un disegno solo: lo stende il terreno, e resta anche quando spariscono. Ciò che sta su un terreno
// se ne va davvero, con la sua ombra, quando lo si compra (AS-68).
import type { Material, Mesh } from 'three'
import { DataTexture, Group, LinearFilter, RedFormat } from 'three'
import type { Zone } from '../shared/models'
import { meshOf } from './furniture'
import type { Outside } from './gardens'
import { APART, LOOKS, around, gap, onBlock } from './gardens'
import type { Area } from './grid'
import { SUN_FROM } from './light'
import type { Recipe, Wardrobe } from './materials'
import type { Placed } from './merge'
import { merge, tileOf } from './merge'
import type { Pack, Shape } from './model'
import type { Palette } from './palette'

/** Il lato dei pezzi in cui si fondono, in metri: se ne vedono uno o due alla volta, e ognuno è una chiamata. */
const TILE = 48
/** Quante cose al massimo: di ognuna lo shader sa quanto si vede. */
export const MOST = 320
/** In quanto tempo una cosa sparisce e ricompare, in secondi. */
const TIME = 0.25
/** Una cosa sparita ricompare solo quando è fuori di tanto, in metri: se no, sul confine, andrebbe e verrebbe. */
const SLACK = 1
/** Il punto che si guarda non è mai coperto: lui e un poco di terreno intorno. */
const LOOKED = 0.5
/** Quanto sta lontana dall'occhio, almeno, ciò che si vede: più vicino si guarderebbe da dentro. */
const CLOSE = 1.2

/** Ciò che una cosa occupa: un rettangolo a terra e fin dove arriva in alto, in metri. */
export interface Box extends Area { readonly high: number }
interface Eye { readonly x: number; readonly y: number; readonly z: number }

/**
 * Una cosa copre un pezzo di questo terreno a chi guarda da `eye`? È come un'ombra, con la luce al posto dell'occhio: ogni fetta della cosa,
 * salendo, cade più lontana e più grande. Si cerca una fetta che tocchi il terreno, senza provarle tutte: di quanto è ingrandita è un numero solo.
 */
export function covers({ x, y, z }: Eye, box: Box, area: Area): boolean {
  let from = 1, to = y > box.high ? y / (y - box.high) : Infinity
  /** Tiene solo gli ingrandimenti per cui `start + slope × ingrandimento` è positivo. */
  const keep = (start: number, slope: number): void => {
    if (slope > 0) from = Math.max(from, -start / slope)
    else if (slope < 0) to = Math.min(to, -start / slope)
    else if (start <= 0) to = 0
  }
  keep(area.maxX - x, x - box.minX)
  keep(x - area.minX, box.maxX - x)
  keep(area.maxZ - z, z - box.minZ)
  keep(z - area.minZ, box.maxZ - z)
  return from < to
}
const wider = ({ minX, maxX, minZ, maxZ }: Area, by: number): Area => ({ minX: minX - by, maxX: maxX + by, minZ: minZ - by, maxZ: maxZ + by })

/** Che cosa va nascosto: ciò che copre un terreno comprato o il punto che si guarda, e ciò che si guarderebbe da dentro. `before`: era già nascosto. */
export function inTheWay(eye: Eye, looked: { readonly x: number; readonly z: number }, lands: readonly Area[], box: Box, before: boolean): boolean {
  const slack = before ? SLACK : 0, { x, z } = looked
  const { minX, maxX, minZ, maxZ } = wider(box, CLOSE + slack)
  if (eye.x > minX && eye.x < maxX && eye.z > minZ && eye.z < maxZ && eye.y < box.high + CLOSE + slack) return true
  return covers(eye, box, wider({ minX: x, maxX: x, minZ: z, maxZ: z }, LOOKED + slack)) || lands.some((land) => covers(eye, box, wider(land, slack)))
}

// ------------------------------------------------------------ le forme
/** La forma di una cosa com'è lì: grande quanto deve, allo specchio, o lunga quanto serve. */
export function shapeFor(shape: Shape, { size, long, flipped }: Outside): Shape {
  const at = shape.at.slice(), normals = shape.normals.slice(), index = shape.index.slice(), more = long ? long / 2 - 1 : 0
  for (let i = 0; i < at.length; i += 3) {
    // una siepe si allunga spostandone i due capi: nel modello è lunga due metri
    if (more) at[i] += Math.sign(at[i]) * more
    at[i] *= flipped ? -size : size
    at[i + 1] *= size
    at[i + 2] *= size
  }
  if (flipped) {
    for (let i = 0; i < normals.length; i += 4) normals[i] = -normals[i]
    for (let i = 0; i < index.length; i += 3) { const first = index[i]; index[i] = index[i + 1]; index[i + 1] = first }
  }
  return { ...shape, at, normals, index }
}
function boxOf({ at }: Shape, { x, z, turn }: Outside): Box {
  const cos = Math.cos(turn), sin = Math.sin(turn), box = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity, high: 0 }
  for (let i = 0; i < at.length; i += 3) {
    const east = at[i] * cos + at[i + 2] * sin + x, south = at[i + 2] * cos - at[i] * sin + z
    box.minX = Math.min(box.minX, east); box.maxX = Math.max(box.maxX, east)
    box.minZ = Math.min(box.minZ, south); box.maxZ = Math.max(box.maxZ, south)
    box.high = Math.max(box.high, at[i + 1])
  }
  return box
}

// ------------------------------------------------------------ l'ombra a terra
/** Quanti punti al metro ha il disegno delle ombre. Il suo bordo è sfumato: una cosa alta fa un'ombra morbida. */
const DENSE = 5
/** Il disegno delle ombre: dove comincia, quanto è grande e, punto per punto, quanto è in ombra: 255, tutto. */
export interface Shade { readonly area: Area; readonly wide: number; readonly deep: number; readonly cells: Uint8Array<ArrayBuffer> }

/** Schiaccia ogni forma a terra lungo la luce del sole, e riempie ciò che copre: due ombre una sull'altra sono scure come una. */
export function shadeOf(list: readonly { readonly shape: Shape; readonly x: number; readonly z: number; readonly turn: number }[], area: Area): Shade {
  const wide = Math.round((area.maxX - area.minX) * DENSE), deep = Math.round((area.maxZ - area.minZ) * DENSE), cells = new Uint8Array(wide * deep)
  const east = -SUN_FROM.x / SUN_FROM.y, south = -SUN_FROM.z / SUN_FROM.y
  for (const { shape: { at, index }, x, z, turn } of list) {
    const cos = Math.cos(turn), sin = Math.sin(turn), flat = new Float32Array((at.length / 3) * 2)
    for (let i = 0, k = 0; i < at.length; i += 3) {
      flat[k++] = (at[i] * cos + at[i + 2] * sin + x + at[i + 1] * east - area.minX) * DENSE
      flat[k++] = (at[i + 2] * cos - at[i] * sin + z + at[i + 1] * south - area.minZ) * DENSE
    }
    for (let i = 0; i < index.length; i += 3) fill(cells, wide, deep, flat, index[i] * 2, index[i + 1] * 2, index[i + 2] * 2)
  }
  return { area, wide, deep, cells: soften(cells, wide, deep) }
}
/** Un triangolo: i punti che hanno il centro dentro. Quelli che guardano dall'altra parte coprono lo stesso terreno, e si saltano. */
function fill(cells: Uint8Array, wide: number, deep: number, flat: Float32Array, a: number, b: number, c: number): void {
  const ax = flat[a], ay = flat[a + 1], bx = flat[b], by = flat[b + 1], cx = flat[c], cy = flat[c + 1]
  if ((bx - ax) * (cy - ay) - (by - ay) * (cx - ax) >= 0) return
  const left = Math.max(0, Math.floor(Math.min(ax, bx, cx))), right = Math.min(wide - 1, Math.ceil(Math.max(ax, bx, cx)))
  const top = Math.max(0, Math.floor(Math.min(ay, by, cy))), bottom = Math.min(deep - 1, Math.ceil(Math.max(ay, by, cy)))
  for (let row = top; row <= bottom; row++) for (let col = left; col <= right; col++) {
    const x = col + 0.5, y = row + 0.5
    if ((bx - ax) * (y - ay) <= (by - ay) * (x - ax) && (cx - bx) * (y - by) <= (cy - by) * (x - bx) && (ax - cx) * (y - cy) <= (ay - cy) * (x - cx)) cells[row * wide + col] = 255
  }
}
/** Sfuma il bordo: ogni punto prende metà di sé e un quarto da ogni vicino, prima in riga e poi in colonna, due volte. */
function soften(cells: Uint8Array<ArrayBuffer>, wide: number, deep: number): Uint8Array<ArrayBuffer> {
  let now = cells, next = new Uint8Array(cells.length)
  for (const step of [1, wide, 1, wide]) {
    for (let i = 0; i < now.length; i++) next[i] = (now[Math.max(0, i - step)] + now[i] * 2 + now[Math.min(now.length - 1, i + step)] + 2) >> 2
    ;[now, next] = [next, now]
  }
  return deep ? now : cells
}
/** Il terreno che il disegno delle ombre prende: l'isolato e ciò che c'è intorno. */
const DRAWN: Area = { minX: -36, maxX: 156, minZ: -36, maxZ: 144 }

// ------------------------------------------------------------ il disegno
/**
 * Una cosa sparisce a puntini, senza trasparenze da mettere in ordine. Sui tetti le file di tegole vengono dal quarto numero dei vertici, che dice
 * quanto si è scesi dal colmo (modelli.md, 3.4): così sono nitide da ogni distanza, e uguali da vicino e da lontano.
 */
const recipeFor = (gone: { value: Float32Array }): Recipe => ({
  name: 'surroundings', uniforms: { uGone: gone },
  head: `attribute vec2 aRows; uniform vec4 uGone[${MOST / 4}];`,
  start: 'float row = aRows.x; int thing = int(aRows.y + 0.5); float hidden = uGone[thing / 4][thing % 4];',
  normal: '',
  place: 'if (hidden >= 1.0) transformed = vec3(0.0, -9.0, 0.0);',
  passes: 'varying float vGone; varying vec3 vWhere; varying float vDown; varying float vAcross;',
  after: `vGone = hidden; vWhere = position; vDown = aData.w * ${(8 / 255).toFixed(6)}; vAcross = abs(normal.x) > abs(normal.z) ? position.z : position.x;`,
  drawn: /* glsl */ `
    if (vGone > fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard;
    float line = vDown / 0.36, soft = fwidth(line);
    if (vDown > 0.05) {
      float seen = 1.0 - smoothstep(0.30, 0.75, soft), under = fract(line), tile = floor(vAcross / 0.44 + 0.5 * floor(line));
      float tint = fract(sin(dot(vec2(tile, floor(line)), vec2(12.9898, 78.233))) * 43758.5453);
      diffuseColor.rgb *= 1.0 + seen * (0.10 * (tint - 0.5) - 0.26 * (smoothstep(0.80 - soft, 0.92, under) - smoothstep(1.0 - soft * 0.5, 1.0, under)));
    }`,
})

export class Surroundings {
  readonly group = new Group()
  /** La sua ombra a terra, per chi disegna il terreno. */
  readonly shade: DataTexture
  readonly shaded: Area = DRAWN
  private readonly boxes: Box[] = []
  private readonly dark: { readonly shape: Shape; readonly x: number; readonly z: number; readonly turn: number }[] = []
  /** Sta su un terreno da comprare; quel terreno è stato comprato, o ne è troppo vicino. */
  private readonly loose: boolean[] = []
  private readonly cleared: boolean[] = []
  private readonly hidden: boolean[] = []
  private readonly gone = { value: new Float32Array(MOST) }
  private readonly near: Mesh[] = []
  private readonly far: Mesh[] = []

  /** Senza `outdoor.glb` intorno c'è solo prato, e il gioco va avanti. */
  constructor(pack: Pack | null, palette: Palette, wardrobe: Wardrobe, things: readonly Outside[] = around().things) {
    const material = wardrobe.opaque(recipeFor(this.gone)), rows = new Map<string, number>()
    const tiles = new Map<number, { near: Placed[]; far: Placed[] }>()
    for (const outside of pack ? things.slice(0, MOST) : []) {
      const { piece, look, x, z, turn } = outside, forms = pack?.pieces.get(piece), near = forms?.near.opaque, far = forms?.far.opaque
      if (!pack || !near || !far) continue
      const colors = rows.get(look) ?? palette.add(pack.zones, ({ name, start }: Zone) => (LOOKS[look] as Readonly<Record<string, string>>)[name] ?? start)
      rows.set(look, colors)
      const place = { x, y: 0, z, turn, colors, thing: this.boxes.length }, distant = shapeFor(far, outside), number = tileOf(x, z, 0, TILE), tile = tiles.get(number) ?? { near: [], far: [] }
      tiles.set(number, tile)
      tile.near.push({ shape: shapeFor(near, outside), ...place })
      tile.far.push({ shape: distant, ...place })
      this.dark.push({ shape: distant, x, z, turn })
      this.boxes.push(boxOf(distant, outside))
      this.loose.push(onBlock(outside))
      this.cleared.push(false)
      this.hidden.push(false)
    }
    for (const tile of tiles.values()) for (const detail of ['near', 'far'] as const) this[detail].push(...this.fuse(tile[detail], material))
    const { wide, deep, cells } = shadeOf(this.dark, DRAWN)
    this.shade = new DataTexture(cells, wide, deep, RedFormat)
    this.shade.magFilter = this.shade.minFilter = LinearFilter
    this.shade.needsUpdate = true
  }
  private fuse(list: readonly Placed[], material: Material): Mesh[] {
    const merged = merge(list)
    if (!merged) return []
    const mesh = meshOf(merged, material)
    this.group.add(mesh)
    return [mesh]
  }

  /** I terreni comprati: ciò che ci sta sopra, o a meno di `APART` metri, se ne va con la sua ombra. Capita di rado: l'ombra si rifà tutta. */
  bought(lands: readonly Area[]): void {
    const { boxes, loose, cleared, dark, shade } = this, now = boxes.map((box, i) => loose[i] && lands.some((land) => gap(box, land) < APART))
    if (now.every((gone, i) => gone === cleared[i])) return
    cleared.splice(0, cleared.length, ...now)
    ;(shade.image.data as Uint8Array).set(shadeOf(dark.filter((_, i) => !now[i]), DRAWN).cells)
    shade.needsUpdate = true
  }

  /** Nasconde e rimostra, un po' alla volta. `true`: qualcosa si muove ancora. */
  update(eye: Eye, looked: { readonly x: number; readonly z: number }, lands: readonly Area[], near: boolean, seconds: number): boolean {
    const { boxes, hidden, cleared, gone: { value } } = this, most = seconds / TIME
    let moving = false
    for (let i = 0; i < boxes.length; i++) {
      hidden[i] = cleared[i] || inTheWay(eye, looked, lands, boxes[i], hidden[i])
      const way = (hidden[i] ? 1 : 0) - value[i]
      if (way) { value[i] += Math.max(-most, Math.min(most, way)); moving = true }
    }
    for (const mesh of this.near) mesh.visible = near
    for (const mesh of this.far) mesh.visible = !near
    return moving
  }

  dispose(): void {
    for (const mesh of [...this.near, ...this.far]) { this.group.remove(mesh); mesh.geometry.dispose() }
    this.shade.dispose()
  }
}
