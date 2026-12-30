// Pavimenti, terreno e strada (docs/tecnica/negozio-3d.md, 5.1): una lastra sola. Una piccola texture, un punto per casella, dice colore
// e disegno; le fughe e i granelli li fa lo shader, quindi restano nitidi a ogni distanza.
import { DataTexture, LinearFilter, Mesh, MeshLambertMaterial, MeshStandardMaterial, PlaneGeometry, RedFormat, SRGBColorSpace } from 'three'
import type { IUniform, Material, Texture } from 'three'
import type { CatalogId, Cell } from '../shared/basics'
import { COLUMNS, ROWS } from '../shared/basics'
import type { StructureLook } from '../shared/frame'
import { TINTS } from '../shared/tints'
import { ACROSS, BEYOND, GARDENS, STREET, around } from './gardens'
import type { Area } from './grid'
import { inside, landsOf } from './grid'
import { bytesOf } from './palette'
import type { Level } from './quality'
import { UNPAINTED } from './things'
import { WindowLight } from './window-light'

/** I colori di AS-16. L'erba è spenta: è lo sfondo (AS-68). */
export const GROUND_COLORS = { grass: '#90a77c', asphalt: '#5b6467', pavement: '#cfcabf', street: '#4f585b', sales: '#cbd3d3', back: '#99a5a7', dock: '#8d999b' }
/**
 * Il giallo caldo della luce che entra dalle finestre, e quanta strada fa il pavimento verso quel colore (CO-127). `through`: quanto la striscia
 * schiarisce l'ombra del muro; senza, nella metà in ombra sembrava una macchia.
 */
const WINDOW_LIGHT = { color: '#ffebad', most: 0.5, through: 0.8 }
/** I disegni che lo shader sa fare. */
const PATTERN = { plain: 0, tiles: 1, slabs: 2, rough: 3, grass: 4, place: 5, passage: 6, pavement: 7, street: 8 }
type Pattern = keyof typeof PATTERN

/** Le caselle che hanno un disegno: l'isolato, la strada e, di fronte, il marciapiede e i vialetti dei giardini. */
const WIDE = COLUMNS + BEYOND * 2, DEEP = GARDENS + 8
/** Ciò che c'è di fronte non cambia mai. */
const { paving: PAVING, pits: PITS } = around()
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
    if (row > GARDENS) { put(col, row, GROUND_COLORS.grass, 'grass'); continue }
    if (row > ROWS && row <= ACROSS) { put(col, row, GROUND_COLORS.street, 'street'); continue }
    if (row > ROWS - 2) { put(col, row, GROUND_COLORS.pavement, 'pavement'); continue }
    const owned = lands.some((land) => inside(land, col - 0.5, row - 0.5))
    const number = col >= 1 && col <= COLUMNS ? (row - 1) * COLUMNS + col - 1 : -1, room = number < 0 ? 0 : rooms?.[number] ?? 0
    if (!room) { put(col, row, owned ? GROUND_COLORS.asphalt : GROUND_COLORS.grass, owned ? 'rough' : 'grass'); continue }
    const use = structure.uses[room - 1] ?? 'sales', tint = tints?.[number] ?? UNPAINTED
    put(col, row, tint === UNPAINTED ? GROUND_COLORS[use] : TINTS[tint].color, use === 'sales' ? 'tiles' : 'slabs')
  }
  for (const { col, row, floor: on } of paved) if (on === floor) put(col, row, GROUND_COLORS.pavement, 'pavement')
  for (const { x, z, width, depth } of PAVING) for (let i = 0; i < width * depth; i++) put(x + (i % width) + 1, z + Math.floor(i / width) + 1, GROUND_COLORS.pavement, 'pavement')
  for (const { x, z } of PITS) put(x + 1, z + 1, GROUND_COLORS.grass, 'grass')
  const mark = ({ col, row, floor: on }: Cell, pattern: Pattern): void => {
    if (on === floor) cells[((row - 1) * WIDE + col - 1 + BEYOND) * 4 + 3] = PATTERN[pattern]
  }
  for (const cell of structure.truckPath) mark(cell, 'passage')
  for (const cell of structure.dockCells) mark(cell, 'place')
  return cells
}

/** Righe sottili nello shader: le usa anche il tetto. */
export const LINES = /* glsl */ `/* Righe a ogni numero intero, larghe una parte di casella. Da lontano sbiadiscono invece di sfarfallare. */
float lines(vec2 p, float wide, vec2 speed) {
  vec2 drawn = clamp(vec2(wide), speed, vec2(0.5)), soft = speed * 1.5, off = 1.0 - abs(fract(p) * 2.0 - 1.0);
  vec2 line = smoothstep(drawn + soft, drawn - soft, off) * clamp(wide / drawn, 0.0, 1.0);
  line = mix(line, vec2(wide), clamp(speed * 2.0 - 1.0, 0.0, 1.0));
  return mix(line.x, 1.0, line.y);
}`

const HELPERS = /* glsl */ `
varying vec3 vSpot;
uniform sampler2D uCells; uniform float uGrid; uniform sampler2D uShade; uniform vec4 uShadeAt; uniform sampler2D uLight;
float dots(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float clouds(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(dots(i), dots(i + vec2(1.0, 0.0)), f.x), mix(dots(i + vec2(0.0, 1.0)), dots(i + vec2(1.0, 1.0)), f.x), f.y); }
${LINES}
/* Chi confina con chi ha un cordolo. Un marciapiede (0): contro prato, asfalto e strada. Il piazzale (1): contro il prato. Il prato (2): contro il piazzale. */
bool ends(ivec2 cell, int from) {
  int pattern = int(texelFetch(uCells, clamp(cell, ivec2(0), ivec2(${WIDE - 1}, ${DEEP - 1})), 0).a * 255.0 + 0.5);
  bool yard = pattern == ${PATTERN.rough} || pattern == ${PATTERN.passage};
  return from == 2 ? yard : pattern == ${PATTERN.grass} || (from == 0 && (yard || pattern == ${PATTERN.street}));
}
/* Quanto manca, in metri, al bordo più vicino; gli angoli in dentro contano. */
float toEdge(vec2 cell, int from) {
  ivec2 here = ivec2(cell); vec2 low = fract(cell), high = 1.0 - low; float far = 1.0;
  if (ends(here + ivec2(-1, 0), from)) far = min(far, low.x);
  if (ends(here + ivec2(1, 0), from)) far = min(far, high.x);
  if (ends(here + ivec2(0, -1), from)) far = min(far, low.y);
  if (ends(here + ivec2(0, 1), from)) far = min(far, high.y);
  if (ends(here + ivec2(-1, -1), from)) far = min(far, max(low.x, low.y));
  if (ends(here + ivec2(1, -1), from)) far = min(far, max(high.x, low.y));
  if (ends(here + ivec2(-1, 1), from)) far = min(far, max(low.x, high.y));
  if (ends(here + ivec2(1, 1), from)) far = min(far, max(high.x, high.y));
  return far;
}
/* Il cordolo, largo così in metri: quanto si è dentro (x), e quanto si è nella fuga scura che lo stacca (y). */
vec2 kerbAt(float far, float wide, float soft) {
  float joint = 0.024 / max(0.024, soft * 2.0) * (1.0 - smoothstep(0.012, 0.012 + max(0.012, soft), abs(far - wide)));
  return vec2(1.0 - smoothstep(wide - soft, wide + soft, far), joint);
}
/* Un ciuffo d'erba in una casella sì e una no: tre fili che si aprono verso l'alto dello schermo, chiari o scuri. */
float tuft(vec2 p, vec2 up, float soft) {
  vec2 cell = floor(p); float seed = dots(cell + 11.3), on = 0.0;
  if (seed < 0.62) return 0.0;
  vec2 from = fract(p) - 0.5 - (vec2(dots(cell + 3.1), dots(cell + 7.7)) - 0.5) * 0.55;
  vec2 at = vec2(dot(from, vec2(-up.y, up.x)), dot(from, up) + 0.14);
  for (int i = -1; i <= 1; i++) {
    float high = i == 0 ? 0.34 : 0.25, t = clamp(at.y / high, 0.0, 1.0), off = abs(at.x - float(i) * (0.03 + 0.15 * t * t)), wide = 0.030 * (1.0 - t * t);
    on = max(on, (1.0 - smoothstep(wide, wide + soft, off)) * step(0.0, at.y) * step(at.y, high));
  }
  return seed > 0.81 ? on : -on;
}
/* Un fiore: di che colore è, e quanto copre l'erba. Stanno a macchie, non dappertutto. */
vec4 flower(vec2 p, float soft) {
  vec2 cell = floor(p); float seed = dots(cell + 5.7);
  if (seed < 0.45) return vec4(0.0);
  vec2 from = fract(p) - 0.5 - (vec2(dots(cell + 1.9), dots(cell + 8.3)) - 0.5) * 0.6;
  float r = length(from), petals = (0.075 + 0.02 * dots(cell + 2.2)) * (0.84 + 0.16 * cos(5.0 * atan(from.y, from.x) + seed * 20.0));
  vec3 color = seed < 0.78 ? vec3(0.89, 0.87, 0.79) : seed < 0.92 ? vec3(0.80, 0.63, 0.24) : vec3(0.74, 0.47, 0.51);
  return vec4(mix(vec3(0.72, 0.50, 0.12), color, smoothstep(0.024, 0.024 + soft, r)), 1.0 - smoothstep(petals - soft * 0.5, petals + soft * 0.5, r));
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
  vec2 kerb = kerbAt(toEdge(cell, 0), 0.15, soft);
  paint *= mix((0.96 + 0.08 * broad) * (1.0 - 0.18 * slabLine), 1.12 * (1.0 - 0.18 * tileLine), kerb.x) * (1.0 - 0.22 * kerb.y);
}
else if (pattern == ${PATTERN.rough} || pattern == ${PATTERN.passage} || pattern == ${PATTERN.street}) paint *= 0.9 + 0.12 * fine + 0.1 * broad;
else if (pattern == ${PATTERN.grass}) {
  /* chiazze larghe e morbide; ciuffi e fiori solo da dove si distinguono */
  vec2 askew = vec2(0.86 * spot.x - 0.51 * spot.y, 0.51 * spot.x + 0.86 * spot.y);
  float tone = 0.62 * clouds(askew * 0.075) + 0.38 * clouds(askew.yx * 0.24 + 31.0), seen = 1.0 - smoothstep(0.012, 0.024, soft);
  paint *= mix(vec3(0.88, 0.92, 0.90), vec3(1.07, 1.05, 0.98), smoothstep(0.25, 0.75, tone)) * (0.975 + 0.05 * clouds(spot * 2.3));
  if (seen > 0.0) {
    paint *= 1.0 + 0.17 * seen * tuft(spot / 0.46, normalize(spot - cameraPosition.xz + 1e-4), soft / 0.46);
    vec4 bloom = flower(spot / 0.52, soft / 0.52);
    paint = mix(paint, bloom.rgb, bloom.a * seen * step(0.62, clouds(floor(spot / 0.52) * 0.11 + 9.0) + 0.16 * dots(floor(spot / 0.52) + 4.4)));
  }
}
if (pattern == ${PATTERN.place}) paint = mix(paint, vec3(0.9), 0.75 * box);
/* la mezzeria: tratti lunghi due metri e mezzo, e altrettanto vuoto */
if (pattern == ${PATTERN.street}) {
  float side = abs(spot.y - ${(ROWS + STREET / 2).toFixed(1)}), along = abs(fract(spot.x * 0.2) - 0.5) * 5.0;
  paint = mix(paint, vec3(0.86, 0.87, 0.84), (1.0 - smoothstep(0.07 - soft, 0.07 + soft, side)) * (1.0 - smoothstep(1.25 - soft, 1.25 + soft, along)));
}
if (pattern == ${PATTERN.passage}) paint = mix(paint, vec3(0.86, 0.62, 0.14), 0.32 * hatch);
/* dove il piazzale tocca il prato c'è un cordolo; il suo bordo di fuori sfuma metà di qua e metà di là, se no sarebbe seghettato */
if (pattern == ${PATTERN.rough} || pattern == ${PATTERN.passage} || (pattern == ${PATTERN.grass} && edge > 0.5 - soft)) {
  bool lawn = pattern == ${PATTERN.grass}; float far = toEdge(cell, lawn ? 2 : 1), over = clamp(far / soft, 0.0, 0.5);
  vec2 kerb = kerbAt(far, 0.12, soft); vec3 stone = ${linear(GROUND_COLORS.pavement)} * 1.06 * (1.0 - 0.18 * tileLine);
  paint = lawn ? mix(stone, paint, 0.5 + over) : mix(${linear(GROUND_COLORS.grass)}, mix(paint, stone, kerb.x) * (1.0 - 0.3 * kerb.y), 0.5 + over);
}
/* la striscia di luce delle finestre: tinge il pavimento, non aggiunge luce. Sulle piastrelle chiare, già quasi bianche, non si vedrebbe */
#ifdef WINDOW_LIGHT
float lit = max(0.0, texture(uLight, spot / vec2(${COLUMNS}.0, ${ROWS}.0)).r * 2.0 - 1.0);
paint = mix(paint, ${linear(WINDOW_LIGHT.color)}, ${WINDOW_LIGHT.most} * lit);
#endif
/* l'ombra di alberi e case spegne il sole, come le ombre vere */
float shade = texture(uShade, (spot - uShadeAt.xy) / uShadeAt.zw).r;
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
  /** Il disegno delle ombre di chi non ne ha: un punto solo, senza ombra. */
  private readonly none = new DataTexture(new Uint8Array(1), 1, 1, RedFormat)
  private readonly light = new WindowLight()
  private readonly material: Material

  /** `shade`: l'ombra di ciò che sta intorno, già disegnata, e il terreno che prende. Senza, niente ombre. */
  constructor(private readonly level: Level, shade: { readonly texture: Texture; readonly area: Area } | null = null) {
    const { minX, maxX, minZ, maxZ } = shade?.area ?? { minX: 0, maxX: 1, minZ: 0, maxZ: 1 }
    this.cells.colorSpace = SRGBColorSpace
    this.cells.magFilter = this.cells.minFilter = LinearFilter
    this.none.needsUpdate = true
    const material = level.shiny ? new MeshStandardMaterial({ roughness: 0.6 }) : new MeshLambertMaterial()
    // con la luce spenta lo shader non legge il suo disegno: non costa niente
    if (level.windowLight) material.defines = { ...material.defines, WINDOW_LIGHT: '' }
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uCells: { value: this.cells }, uGrid: this.grid, uShade: { value: shade?.texture ?? this.none }, uShadeAt: { value: [minX, minZ, maxX - minX, maxZ - minZ] }, uLight: { value: this.light.texture } } satisfies Record<string, IUniform>)
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = (modelMatrix * vec4(position, 1.0)).xyz;')
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${HELPERS}`).replace('#include <color_fragment>', PAINT)
        // solo le piastrelle sono un po' lucide
        .replace('#include <roughnessmap_fragment>', `float roughnessFactor = pattern == ${PATTERN.tiles} ? roughness : 0.95;`)
        .replace('#include <aomap_fragment>', `
          #if defined(WINDOW_LIGHT) && NUM_DIR_LIGHTS > 0
            vec3 sun = saturate(dot(normal, directionalLights[0].direction)) * directionalLights[0].color * BRDF_Lambert(diffuseColor.rgb);
            reflectedLight.directDiffuse = max(reflectedLight.directDiffuse, sun * lit * ${WINDOW_LIGHT.through});
          #endif
          reflectedLight.directDiffuse *= 1.0 - shade; reflectedLight.directSpecular *= 1.0 - shade;`)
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
    if (this.level.windowLight) this.light.show(structure, floor)
  }
  /** La griglia delle caselle: con il tasto G, o con una cosa in mano. */
  showGrid(on: boolean): void { this.grid.value = on ? 1 : 0 }

  dispose(): void {
    this.mesh.geometry.dispose()
    this.material.dispose()
    this.cells.dispose()
    this.none.dispose()
    this.light.dispose()
  }
}
