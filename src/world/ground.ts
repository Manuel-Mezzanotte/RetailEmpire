// Pavimenti, terreno e strada (docs/tecnica/negozio-3d.md, 5.1): una lastra sola. Una piccola texture, un punto per casella, dice colore
// e disegno; le fughe e i granelli li fa lo shader, quindi restano nitidi a ogni distanza.
import { DataTexture, LinearFilter, Mesh, MeshLambertMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from 'three'
import type { Material } from 'three'
import type { CatalogId, Cell } from '../shared/basics'
import { COLUMNS, ROWS } from '../shared/basics'
import type { StructureLook } from '../shared/frame'
import { TINTS } from '../shared/tints'
import { inside, landsOf } from './grid'
import { bytesOf } from './palette'
import type { Level } from './quality'
import { UNPAINTED } from './things'

/** I colori di AS-16; l'erba è quella delle immagini di prova. */
export const GROUND_COLORS = { grass: '#8fb573', asphalt: '#5b6467', pavement: '#cfcabf', street: '#4f585b', sales: '#cbd3d3', back: '#99a5a7', dock: '#8d999b' }
/** I disegni che lo shader sa fare. */
const PATTERN = { plain: 0, tiles: 1, slabs: 2, rough: 3, grass: 4, place: 5, passage: 6, pavement: 7, street: 8 }
type Pattern = keyof typeof PATTERN

/** La strada continua oltre i due capi dell'isolato, e oltre il marciapiede è larga così. */
const BEYOND = 20, STREET = 9
const WIDE = COLUMNS + BEYOND * 2, DEEP = ROWS + STREET
/** Fino dove arriva il prato, in metri: più in là di quanto si possa vedere. */
const WORLD = 500

/** Il marciapiede di chi gioca è terreno, non un arredo: disegnato con la stessa lastra, con quello pubblico è uno solo (CO-10). */
export const isPavement = (model: CatalogId): boolean => model === 'sidewalk'

/** Un punto per casella: tre numeri di colore e uno di disegno. `paved`: le caselle dove chi gioca ha un marciapiede. Calcolo puro. */
export function groundCells(structure: StructureLook, floor: number, paved: Iterable<Cell> = []): Uint8Array<ArrayBuffer> {
  const cells = new Uint8Array(WIDE * DEEP * 4)
  const put = (col: number, row: number, color: string, pattern: Pattern): void => {
    const at = ((row - 1) * WIDE + col - 1 + BEYOND) * 4
    cells.set(bytesOf(color), at)
    cells[at + 3] = PATTERN[pattern]
  }
  const lands = landsOf(structure.lots), rooms = structure.rooms[floor] as Uint16Array | undefined, tints = structure.floorTints[floor] as Uint8Array | undefined
  for (let row = 1; row <= DEEP; row++) for (let col = 1 - BEYOND; col <= COLUMNS + BEYOND; col++) {
    if (row > ROWS) { put(col, row, GROUND_COLORS.street, 'street'); continue }
    if (row > ROWS - 2) { put(col, row, GROUND_COLORS.pavement, 'pavement'); continue }
    const owned = lands.some((land) => inside(land, col - 0.5, row - 0.5))
    const number = col >= 1 && col <= COLUMNS ? (row - 1) * COLUMNS + col - 1 : -1, room = number < 0 ? 0 : rooms?.[number] ?? 0
    if (!room) { put(col, row, owned ? GROUND_COLORS.asphalt : GROUND_COLORS.grass, owned ? 'rough' : 'grass'); continue }
    const use = structure.uses[room - 1] ?? 'sales', tint = tints?.[number] ?? UNPAINTED
    put(col, row, tint === UNPAINTED ? GROUND_COLORS[use] : TINTS[tint].color, use === 'sales' ? 'tiles' : 'slabs')
  }
  for (const { col, row, floor: on } of paved) if (on === floor) put(col, row, GROUND_COLORS.pavement, 'pavement')
  const mark = ({ col, row, floor: on }: Cell, pattern: Pattern): void => {
    if (on === floor) cells[((row - 1) * WIDE + col - 1 + BEYOND) * 4 + 3] = PATTERN[pattern]
  }
  for (const cell of structure.truckPath) mark(cell, 'passage')
  for (const cell of structure.dockCells) mark(cell, 'place')
  return cells
}

const HELPERS = /* glsl */ `
varying vec3 vSpot;
uniform sampler2D uCells; uniform float uGrid;
float dots(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float clouds(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(dots(i), dots(i + vec2(1.0, 0.0)), f.x), mix(dots(i + vec2(0.0, 1.0)), dots(i + vec2(1.0, 1.0)), f.x), f.y); }
/* Righe a ogni numero intero, larghe una parte di casella. Da lontano sbiadiscono invece di sfarfallare. */
float lines(vec2 p, float wide, vec2 speed) {
  vec2 drawn = clamp(vec2(wide), speed, vec2(0.5)), soft = speed * 1.5, off = 1.0 - abs(fract(p) * 2.0 - 1.0);
  vec2 line = smoothstep(drawn + soft, drawn - soft, off) * clamp(wide / drawn, 0.0, 1.0);
  line = mix(line, vec2(wide), clamp(speed * 2.0 - 1.0, 0.0, 1.0));
  return mix(line.x, 1.0, line.y);
}
/* Dove un marciapiede finisce: asfalto, strada o prato. */
bool ends(ivec2 cell) {
  int pattern = int(texelFetch(uCells, clamp(cell, ivec2(0), ivec2(${WIDE - 1}, ${DEEP - 1})), 0).a * 255.0 + 0.5);
  return pattern == ${PATTERN.rough} || pattern == ${PATTERN.grass} || pattern == ${PATTERN.passage} || pattern == ${PATTERN.street};
}
/* Quanto manca, in metri, al bordo del marciapiede più vicino; gli angoli in dentro contano. */
float toEdge(vec2 cell) {
  ivec2 here = ivec2(cell); vec2 low = fract(cell), high = 1.0 - low; float far = 1.0;
  if (ends(here + ivec2(-1, 0))) far = min(far, low.x);
  if (ends(here + ivec2(1, 0))) far = min(far, high.x);
  if (ends(here + ivec2(0, -1))) far = min(far, low.y);
  if (ends(here + ivec2(0, 1))) far = min(far, high.y);
  if (ends(here + ivec2(-1, -1))) far = min(far, max(low.x, low.y));
  if (ends(here + ivec2(1, -1))) far = min(far, max(high.x, low.y));
  if (ends(here + ivec2(-1, 1))) far = min(far, max(low.x, high.y));
  if (ends(here + ivec2(1, 1))) far = min(far, max(high.x, high.y));
  return far;
}`

const PAINT = /* glsl */ `
vec2 spot = vSpot.xz, speed = fwidth(spot), size = vec2(${WIDE}.0, ${DEEP}.0);
vec2 cell = spot + vec2(${BEYOND}.0, 0.0);
bool known = all(greaterThanEqual(cell, vec2(0.0))) && all(lessThan(cell, size));
/* il bordo fra due caselle è netto, ma largo sempre un punto dello schermo */
vec2 seam = floor(cell + 0.5), smooth2 = seam + clamp((cell - seam) / max(speed, vec2(1e-5)), -0.5, 0.5);
vec3 paved = textureLod(uCells, smooth2 / size, 0.0).rgb;
int pattern = known ? int(texelFetch(uCells, ivec2(cell), 0).a * 255.0 + 0.5) : ${PATTERN.grass};
float tileLine = lines(spot, 0.022, speed * 2.0), slabLine = lines(spot * 0.5, 0.012, speed), grid = lines(spot, 0.035, speed * 2.0);
float fine = clouds(spot * 9.0), broad = clouds(spot * 0.35), one = dots(floor(spot));
vec2 within = abs(fract(spot) - 0.5); float edge = max(within.x, within.y), soft = max(speed.x, speed.y);
float box = smoothstep(0.4 - soft, 0.4 + soft, edge) - smoothstep(0.44 - soft, 0.44 + soft, edge);
float stripe = fract((spot.x + spot.y) * 0.5), hatch = smoothstep(0.0, soft + 0.01, stripe - 0.44) * (1.0 - smoothstep(0.0, soft + 0.01, stripe - 0.56));
vec3 paint = known ? paved : ${linear(GROUND_COLORS.grass)};
if (pattern == ${PATTERN.tiles}) paint *= (0.975 + 0.05 * one) * (1.0 - 0.22 * tileLine);
else if (pattern == ${PATTERN.slabs} || pattern == ${PATTERN.place}) paint *= (0.96 + 0.08 * broad) * (1.0 - 0.18 * slabLine);
else if (pattern == ${PATTERN.pavement}) {
  float far = toEdge(cell), kerb = 1.0 - smoothstep(0.15 - soft, 0.15 + soft, far), joint = 0.024 / max(0.024, soft * 2.0);
  joint *= 1.0 - smoothstep(0.012, 0.012 + max(0.012, soft), abs(far - 0.15));
  paint *= mix((0.96 + 0.08 * broad) * (1.0 - 0.18 * slabLine), 1.12 * (1.0 - 0.18 * tileLine), kerb) * (1.0 - 0.22 * joint);
}
else if (pattern == ${PATTERN.rough} || pattern == ${PATTERN.passage} || pattern == ${PATTERN.street}) paint *= 0.9 + 0.12 * fine + 0.1 * broad;
else if (pattern == ${PATTERN.grass}) paint *= 0.82 + 0.22 * fine + 0.18 * broad;
if (pattern == ${PATTERN.place}) paint = mix(paint, vec3(0.9), 0.75 * box);
/* la mezzeria: tratti lunghi due metri e mezzo, e altrettanto vuoto */
if (pattern == ${PATTERN.street}) {
  float side = abs(spot.y - ${(ROWS + STREET / 2).toFixed(1)}), along = abs(fract(spot.x * 0.2) - 0.5) * 5.0;
  paint = mix(paint, vec3(0.86, 0.87, 0.84), (1.0 - smoothstep(0.07 - soft, 0.07 + soft, side)) * (1.0 - smoothstep(1.25 - soft, 1.25 + soft, along)));
}
if (pattern == ${PATTERN.passage}) paint = mix(paint, vec3(0.86, 0.62, 0.14), 0.32 * hatch);
if (known && pattern != ${PATTERN.grass}) paint = mix(paint, paint * 0.55, uGrid * grid);
diffuseColor.rgb = paint;`

/** Un colore come lo vuole lo shader, già in luce vera. */
function linear(color: string): string {
  return `vec3(${bytesOf(color).map((byte) => { const c = byte / 255; return (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4).toFixed(4) }).join(', ')})`
}

export class Ground {
  readonly mesh: Mesh
  private readonly cells = new DataTexture(new Uint8Array(WIDE * DEEP * 4), WIDE, DEEP)
  private readonly grid = { value: 0 }
  private readonly material: Material

  constructor(level: Level) {
    this.cells.colorSpace = SRGBColorSpace
    this.cells.magFilter = this.cells.minFilter = LinearFilter
    const material = level.shiny ? new MeshStandardMaterial({ roughness: 0.6 }) : new MeshLambertMaterial()
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uCells: { value: this.cells }, uGrid: this.grid })
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = (modelMatrix * vec4(position, 1.0)).xyz;')
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${HELPERS}`).replace('#include <color_fragment>', PAINT)
        // solo le piastrelle sono un po' lucide
        .replace('#include <roughnessmap_fragment>', `float roughnessFactor = pattern == ${PATTERN.tiles} ? roughness : 0.95;`)
    }
    material.customProgramCacheKey = () => 'ground'
    this.material = material
    this.mesh = new Mesh(new PlaneGeometry(WORLD, WORLD).rotateX(-Math.PI / 2), material)
    this.mesh.position.set(COLUMNS / 2, 0, ROWS / 2)
    this.mesh.receiveShadow = true
  }

  show(structure: StructureLook, floor: number, paved?: Iterable<Cell>): void {
    this.cells.image.data?.set(groundCells(structure, floor, paved))
    this.cells.needsUpdate = true
  }
  /** La griglia delle caselle: con il tasto G, o con una cosa in mano. */
  showGrid(on: boolean): void { this.grid.value = on ? 1 : 0 }

  dispose(): void {
    this.mesh.geometry.dispose()
    this.material.dispose()
    this.cells.dispose()
  }
}
