// Le persone (docs/tecnica/negozio-3d.md, 4.4): ogni pezzo di vestiario è una serie, ogni copia sa solo di chi è. Il resto lo legge in due
// tabelle con una riga a persona: posto, movimento, faccia; e i colori. Le ossa le muove la scheda grafica.
import { BufferAttribute, DataTexture, DynamicDrawUsage, FloatType, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NearestFilter, RGBAFormat } from 'three'
import type { Material } from 'three'
import type { Zone } from '../shared/models'
import type { Acting } from './acting'
import type { Spot } from './carried'
import type { Feet } from './feet'
import type { Recipe, Wardrobe } from './materials'
import type { PeopleModel, Point, Wear } from './model'
import { STOUT } from './models'
import type { Layers } from './layers'
import type { Motion } from './motion'
import type { Palette } from './palette'

/** Quante persone al massimo: 400 clienti, i dipendenti e il proprietario (PA-39). */
export const MOST = 512
/**
 * Cinque punti a persona: posto e verso; le due pose; altezza, corporatura, faccia; di quanto spostare le suole; se ha il cappello. In fondo
 * al secondo e al terzo, di quanto alzare le suole.
 */
const COLUMNS = 5
/**
 * Le righe dopo le persone sono di ciò che uno ha ma non segue il suo corpo: il carrello, che non gira con lui, e il cestino, che posa a terra
 * mentre prende (docs/tecnica/negozio-3d.md, 7.5). La riga `MOST + n` è della persona `n`, e ne usa i colori. I pezzi sono nelle stesse serie.
 */
const ROWS = MOST * 2
/**
 * La loro ombra sta già dentro quella della testa, del cestino o del carrello: disegnarla costerebbe una chiamata a pezzo per niente. Le scarpe
 * no: senza la loro, chi prende da un ripiano sembra sollevato da terra.
 */
const SHADED = /^(glasses|basket_|cart_)/
/** Dove sta, fra i numeri di una persona, di quanto è girato il petto; subito dopo c'è la testa. */
const CHEST_AT = 17
/**
 * I colori di una persona: la pelle, poi tre per ogni parte. `more` è ciò che ha in mano: cestino, carrello, chiave. `gear` è l'oggetto del suo
 * profilo (AS-84), che porta insieme a tutto il resto. `load` è la spesa nel cestino o nel carrello, o le buste: ha sei colori, e quindi sta in fondo.
 */
export const PARTS = ['hair', 'top', 'pants', 'shoes', 'more', 'hat', 'glasses', 'gear', 'load'] as const
export type Part = (typeof PARTS)[number]
const FIRST = 1, EACH = 3, OF_LOAD = 6
/** Quanti colori ha un pezzo. */
const colorsOf = (part: Part): number => (part === 'load' ? OF_LOAD : EACH)
const columnOf = (part: Part | null): number => (part ? FIRST + PARTS.indexOf(part) * EACH : 0)
/** Quanti colori ha una riga della tavolozza delle persone. */
export const PERSON_COLORS = FIRST + (PARTS.length - 1) * EACH + OF_LOAD
/**
 * Sotto un cappello la parte alta dei capelli si stringe di un quinto verso il centro della testa (docs/tecnica/modelli.md, 8.3), che è qui:
 * negli assi del gioco, come nasce il modello. Quanto, punto per punto, lo dice il quarto numero di un capello.
 */
export const UNDER_HAT = { centre: [0, 1.39, 0], shrinks: 0.2 } as const
/**
 * Da dove cresce la testa di un bambino (AS-86), o si sposta in avanti quella di un anziano: la base del cranio, negli assi del gioco. Così il
 * mento resta sul collo. Ci vanno insieme capelli, cappello e occhiali.
 */
export const NAPE = [0, 1.11, 0] as const
/**
 * Il quarto numero di un vertice che pende da una mano (docs/tecnica/negozio-3d.md, 4.4). Vale solo per chi segue una mano: nei capelli lo
 * stesso numero dice quanto si schiacciano sotto un cappello.
 */
export const HANGS = 255
const HANDS = ['hand_l', 'hand_r'] as const

/** Lo scheletro per la scheda grafica: in fondo ha due ossa in più, una per mano, che vanno dove va il palmo e non girano con il braccio. */
export function withHangers({ bones, poses, palms }: Pick<PeopleModel, 'bones' | 'poses' | 'palms'>): Float32Array {
  const from = bones.length * 12, to = from + HANDS.length * 12, lines = poses.length / from, all = new Float32Array(lines * to)
  for (let line = 0; line < lines; line++) {
    all.set(poses.subarray(line * from, (line + 1) * from), line * to)
    HANDS.forEach((hand, side) => {
      const at = line * from + bones.indexOf(hand) * 12, out = line * to + from + side * 12, [x, y, z] = palms[side]
      for (let k = 0; k < 3; k++) {
        all[out + k * 5] = 1
        all[out + k * 4 + 3] = poses[at + k * 4] * x + poses[at + k * 4 + 1] * y + poses[at + k * 4 + 2] * z + poses[at + k * 4 + 3] - palms[side][k]
      }
    })
  }
  return all
}
/** A quale osso è attaccato ogni vertice di un pezzo: chi pende segue il palmo, tutti gli altri quello che dice il file. */
export function jointsOf(wear: Pick<Wear, 'bones' | 'data'>, bones: readonly string[]): Uint8Array {
  const joints = Uint8Array.from(wear.bones)
  for (let i = 0; i < joints.length; i += 4) {
    const side = HANDS.findIndex((hand) => hand === bones[joints[i]])
    if (side < 0 || wear.data[i + 3] !== HANGS) continue
    joints[i] = bones.length + side
    joints[i + 2] = 255
  }
  return joints
}

/** Delle righe di pose, con quanto conta ognuna. */
export type Lines = readonly (readonly [line: number, weight: number])[]
/**
 * Il punto del pavimento sotto il corpo in ogni posa, x e z: a metà fra il bacino e le due suole. *Perché:* una presa fa un passo avanti, e
 * davanti a un'anta se ne fa uno indietro; se la macchia restasse al centro della casella, la persona sembrerebbe staccata da terra.
 */
export function underThe({ bones, poses, soles }: Pick<PeopleModel, 'bones' | 'poses' | 'soles'>): Float32Array {
  const step = bones.length * 12, out = new Float32Array((poses.length / step) * 2), hips = bones.indexOf('hips') * 12, feet = [bones.indexOf('foot_l') * 12, bones.indexOf('foot_r') * 12]
  const spot = (at: number, [x, y, z]: Point): number => poses[at] * x + poses[at + 1] * y + poses[at + 2] * z + poses[at + 3]
  for (let i = 0; i < out.length; i++) {
    // di una riga della tabella serve la prima fila, che è la x, e la terza, che è la z
    const line = (i >> 1) * step + (i % 2) * 8
    out[i] = spot(line + hips, [0, 0, 0]) / 2 + spot(line + feet[0], soles[0]) / 4 + spot(line + feet[1], soles[1]) / 4
  }
  return out
}

export interface Outfit {
  /** I pezzi, con la forma che hanno nel file e i loro colori. Il corpo c'è sempre. `apart`: non segue il corpo, e dove sta lo dice `beside`. */
  readonly wears: readonly { readonly part: Part; readonly shape: string; readonly colors: readonly string[]; readonly apart?: boolean }[]
  readonly skin: string
}
/**
 * Chi la veste può cambiarla quando vuole: si rilegge a ogni fotogramma. `head`: quante volte è più grande la testa. `stoop`: di quanti metri
 * sta più avanti, in chi ha la schiena curva.
 */
export interface Look { height: number; stout: number; face: number; readonly head: number; readonly stoop: number }

const POSE = /* glsl */ `
attribute float aWho; attribute float aPart; attribute vec4 aBones; attribute vec4 aStout; attribute vec2 aFace;
const vec3 HEAD = vec3(${UNDER_HAT.centre.map((value) => value.toFixed(3)).join(', ')}), NAPE = vec3(${NAPE.map((value) => value.toFixed(3)).join(', ')});
uniform highp sampler2D uPoses; uniform highp sampler2D uWho;
vec4 r0, r1, r2;
void bone(int line, int joint, float w) {
  r0 += w * texelFetch(uPoses, ivec2(joint * 3, line), 0); r1 += w * texelFetch(uPoses, ivec2(joint * 3 + 1, line), 0); r2 += w * texelFetch(uPoses, ivec2(joint * 3 + 2, line), 0);
}
void bones(int line, float w) {
  float first = aBones.z / 255.0;
  bone(line, int(aBones.x + 0.5), w * first);
  if (first < 0.998) bone(line, int(aBones.y + 0.5), w * (1.0 - first));
}
void pose(float at, float w) {
  float whole = floor(at), part = at - whole;
  bones(int(whole), w * (1.0 - part));
  if (part > 0.002) bones(int(whole) + 1, w * part);
}`

/**
 * Sul viso, il disegno e poi le sopracciglia, che sono nello strato dopo e hanno il colore dei capelli; sul disco della busta il simbolo del
 * negozio, con dopo uno strato vuoto. Fuori dall'`if` la sfumatura è giusta.
 */
const FACE = /* glsl */ `
vec4 drawn = texture(uLabels, vLabel); float brows = texture(uLabels, vec3(vLabel.xy, vLabel.z + 1.0)).a;
if (vFinish.a > 0.5) diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - drawn.a) + drawn.rgb, vHair, brows);`

/** La zona 0 è la pelle, la 1 il viso; le altre sono i colori del pezzo: della busta la 3 è il disco con il simbolo del negozio. */
function recipeFor(poses: DataTexture, who: DataTexture, symbol: number): Recipe {
  return {
    name: 'people', uniforms: { uPoses: { value: poses }, uWho: { value: who } }, head: POSE,
    start: /* glsl */ `
      int person = int(aWho + 0.5), zone = int(aData.x + 0.5); bool apart = person >= ${MOST}; float row = apart ? aWho - ${MOST}.0 : aWho;
      vec4 spot = texelFetch(uWho, ivec2(0, person), 0), moves = texelFetch(uWho, ivec2(1, person), 0), look = texelFetch(uWho, ivec2(2, person), 0), feet = texelFetch(uWho, ivec2(3, person), 0), worn = texelFetch(uWho, ivec2(4, person), 0);
      // il petto e la testa si girano per conto loro verso chi passa (7.7): quanto li segue questo punto lo dice il quarto numero di aStout
      float facing = spot.w + (aStout.w < 0.0 ? 1.0 : aStout.w) * worn.y - min(aStout.w, 0.0) * worn.z;
      r0 = r1 = r2 = vec4(0.0);
      // ciò che non segue il corpo resta come nasce
      if (apart) { r0.x = r1.y = r2.z = 1.0; } else { pose(moves.y, moves.z); if (moves.z < 0.999) pose(moves.x, 1.0 - moves.z); }`,
    normal: /* glsl */ `
      objectNormal = vec3(dot(r0.xyz, normal), dot(r1.xyz, normal), dot(r2.xyz, normal));
      objectNormal.xz = turned(objectNormal.xz, facing);`,
    place: /* glsl */ `
      vec4 rest = vec4(position + aStout.xyz * ${STOUT.toFixed(2)} * look.y, 1.0);
      if (int(aPart + 0.5) == ${columnOf('hair')}) rest.xyz = mix(rest.xyz, HEAD, ${UNDER_HAT.shrinks.toFixed(2)} * worn.x * aData.w / 255.0);
      // un numero solo per la testa: sopra zero quanto è più grande, sotto zero di quanto sta più avanti. Il collo la segue in parte
      rest.xyz += max(-aStout.w, 0.0) * (max(worn.w, 0.0) * (rest.xyz - NAPE) + vec3(0.0, 0.0, max(-worn.w, 0.0)));
      transformed = vec3(dot(r0, rest), dot(r1, rest), dot(r2, rest)) * look.x;
      transformed.xz = turned(transformed.xz, facing);
      // il piede a terra resta dove si è posato, e la gamba lo segue
      float drag = (aBones.w - 128.0) / 127.0;
      transformed.xz += drag < 0.0 ? feet.xy * -drag : feet.zw * drag;
      transformed.y += drag < 0.0 ? moves.w * -drag : look.w * drag;
      transformed += spot.xyz;`,
    column: `zone < 2 ? 0 : int(aPart + 0.5) + zone - 2`,
    passes: 'varying vec3 vHair;',
    // solo sul viso e sul disco c'è un disegno: il resto della spesa punta a un angolo vuoto
    after: `bool disc = zone == 3 && int(aPart + 0.5) == ${columnOf('load')}; vFinish.a = zone == 1 || disc ? 1.0 : 0.0; vHair = zone == 1 ? texelFetch(uColors, ivec2(${columnOf('hair')}, int(row + 0.5)), 0).rgb : vec3(0.0);`,
    label: `vec3(aFace, disc ? ${symbol}.0 : look.z)`, drawn: FACE,
  }
}

/** Dove sta ognuno e da che parte guarda, e dove posa i piedi: una riga a persona, o quattro numeri. */
type Places = { readonly [Of in 'x' | 'z' | 'yaw']: ArrayLike<number> }
type Soles = { readonly [Of in keyof Pick<Feet, 'lift' | 'shift'>]: ArrayLike<number> }

interface Series { readonly near: Mesh; readonly far: Mesh; readonly who: InstancedBufferAttribute }

export class People {
  readonly group = new Group()
  private readonly table = new Float32Array(ROWS * COLUMNS * 4)
  private readonly who: DataTexture
  private readonly poses: DataTexture
  private readonly series = new Map<string, Series>()
  private readonly dressed = new Map<number, { readonly outfit: Outfit; readonly look: Look; readonly hat: number }>()
  private readonly material: Material
  private readonly shadow: Material
  /** Per ogni posa, il punto del pavimento sotto il corpo: x e z. */
  private readonly under: Float32Array
  /** Come una persona si mette al suo posto: serve anche a chi la disegna fuori dalle serie. */
  readonly recipe: Recipe
  private readonly bases = new Map<string, Point>()
  private stale = false

  /** `casts`: fanno ombra vera. Senza, hanno solo la macchia sotto i piedi. `symbol`: in che strato è disegnato il simbolo del negozio. */
  constructor(private readonly model: PeopleModel, wardrobe: Wardrobe, private readonly palette: Palette, faces: Layers, private readonly casts: boolean, symbol: number) {
    const lines = model.poses.length / (model.bones.length * 12), poses = withHangers(model)
    this.poses = numbers(poses, poses.length / lines / 4, lines)
    this.who = numbers(this.table, COLUMNS, ROWS)
    this.recipe = recipeFor(this.poses, this.who, symbol)
    this.material = wardrobe.opaque(this.recipe, faces.texture)
    this.shadow = wardrobe.shadow(this.recipe)
    this.under = underThe(model)
  }

  /** Una persona che entra, nella riga che ha nel movimento. */
  dress(row: number, outfit: Outfit, look: Look): void {
    const rough = 0.7, colors: string[] = [outfit.skin]
    for (const { part, colors: its } of outfit.wears) for (let k = 0; k < colorsOf(part); k++) colors[columnOf(part) + k] = its[Math.min(k, its.length - 1)] ?? outfit.skin
    const zones: Zone[] = Array.from({ length: PERSON_COLORS }, (_, i) => ({ name: '', start: colors[i] ?? outfit.skin, rough: i ? rough : 0.55, metal: 0, glow: 0 }))
    this.undress(row)
    this.palette.addAt(row, zones, ({ start }) => start)
    this.dressed.set(row, { outfit, look, hat: Number(outfit.wears.some(({ part }) => part === 'hat')) })
    this.stale = true
  }
  undress(row: number): void { if (this.dressed.delete(row)) this.stale = true }
  get rows(): Iterable<number> { return this.dressed.keys() }
  has(row: number): boolean { return this.dressed.has(row) }

  /** Di quanto sono girati il petto, e la testa, rispetto a dove guarda il corpo: radianti. */
  twist(row: number, chest: number, head: number): void {
    const at = row * COLUMNS * 4 + CHEST_AT
    this.table[at] = chest
    // la testa sta sul petto: qui c'è ciò che ci aggiunge
    this.table[at + 1] = head - chest
  }

  /** Dove sta, adesso, ciò che non segue il suo corpo: il mezzo della sua base. Senza, non si vede. */
  beside(row: number, shape: string, at: Spot | null): void {
    const first = (MOST + row) * COLUMNS * 4, { table } = this, its = this.dressed.get(row), [x, y, z] = this.baseOf(shape), scale = at?.scale ?? 0, turn = at?.turn ?? 0, cos = Math.cos(turn), sin = Math.sin(turn)
    table[first] = (at?.x ?? 0) - (x * cos + z * sin) * scale
    table[first + 1] = (at?.y ?? 0) - y * scale
    table[first + 2] = (at?.z ?? 0) - (z * cos - x * sin) * scale
    table[first + 3] = turn
    table[first + 8] = scale
    table[first + 9] = its?.look.stout ?? 0
  }
  /** Il mezzo della base di un pezzo che si porta, come nasce nel file. */
  private baseOf(shape: string): Point {
    const known = this.bases.get(shape)
    if (known) return known
    const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity], at = this.model.pieces.get(shape)?.near.at ?? new Float32Array(3)
    for (let i = 0; i < at.length; i++) { low[i % 3] = Math.min(low[i % 3], at[i]); high[i % 3] = Math.max(high[i % 3], at[i]) }
    const base: Point = [(low[0] + high[0]) / 2, low[1], (low[2] + high[2]) / 2]
    this.bases.set(shape, base)
    return base
  }
  /** Dove sta un pezzo che pende dalla mano sinistra. */
  hanging(row: number, shape: string, motion: Motion, acting: Acting): Spot {
    const scale = this.heightOf(row), turn = motion.yaw[row] + this.table[row * COLUMNS * 4 + CHEST_AT], cos = Math.cos(turn), sin = Math.sin(turn)
    const palm = this.palm(row, 0, motion, acting), base = this.baseOf(shape), [x, y, z] = base.map((value, k) => (value - this.model.palms[0][k]) * scale)
    return { x: palm[0] + x * cos + z * sin, y: palm[1] + y, z: palm[2] + z * cos - x * sin, turn, scale }
  }

  /** Quanto è alta questa persona rispetto alle altre. */
  heightOf(row: number): number { return this.dressed.get(row)?.look.height ?? 1 }

  /** Scrive dove sono tutti adesso. */
  update(motion: Places, acting: Acting, feet: Soles): void {
    if (this.stale) this.share()
    for (const [row, { look, hat }] of this.dressed) {
      const at = row * COLUMNS * 4, { table } = this
      table[at] = motion.x[row]; table[at + 2] = motion.z[row]; table[at + 3] = motion.yaw[row]
      table[at + 4] = acting.before[row]; table[at + 5] = acting.now[row]; table[at + 6] = acting.weight[row]
      table[at + 7] = feet.lift[row * 2]
      table[at + 8] = look.height; table[at + 9] = look.stout; table[at + 10] = look.face; table[at + 11] = feet.lift[row * 2 + 1]
      for (let k = 0; k < 4; k++) table[at + 12 + k] = feet.shift[row * 4 + k]
      table[at + 16] = hat; table[at + 19] = look.stoop ? -look.stoop : look.head - 1
    }
    this.who.needsUpdate = true
  }
  /** Da vicino o da lontano. */
  show(near: boolean): void {
    for (const { near: close, far } of this.series.values()) { close.visible = near; far.visible = !near }
  }

  /** L'elenco «quale pezzo per quali persone»: si rifà solo quando qualcuno entra, esce o si cambia. */
  private share(): void {
    this.stale = false
    const wanted = new Map<string, { part: Part | null; rows: number[] }>()
    const add = (shape: string, part: Part | null, row: number): void => {
      const list = wanted.get(shape)
      if (list) list.rows.push(row)
      else wanted.set(shape, { part, rows: [row] })
    }
    for (const [row, { outfit }] of this.dressed) {
      add('body', null, row)
      for (const { shape, part, apart } of outfit.wears) add(shape, part, apart ? MOST + row : row)
    }
    for (const [shape, { part, rows }] of wanted) {
      const series = this.series.get(shape) ?? this.make(shape, part)
      if (!series) continue
      rows.forEach((row, i) => { series.who.array[i] = row })
      series.who.needsUpdate = true
      for (const mesh of [series.near, series.far]) (mesh.geometry as InstancedBufferGeometry).instanceCount = rows.length
    }
    for (const [shape, { near, far }] of this.series) if (!wanted.has(shape)) for (const mesh of [near, far]) (mesh.geometry as InstancedBufferGeometry).instanceCount = 0
  }
  private make(shape: string, part: Part | null): Series | null {
    const piece = this.model.pieces.get(shape)
    if (!piece) return null
    const who = new InstancedBufferAttribute(new Uint16Array(MOST), 1)
    who.setUsage(DynamicDrawUsage)
    const column = columnOf(part)
    const mesh = (wear: Wear): Mesh => {
      const made = new Mesh(geometryOf(wear, jointsOf(wear, this.model.bones), who, column), this.material)
      made.name = shape
      made.matrixAutoUpdate = false
      // le persone sono sparse per il negozio: il centro della forma non dice dove sono
      made.frustumCulled = false
      made.castShadow = this.casts && !SHADED.test(shape)
      made.receiveShadow = true
      made.customDepthMaterial = this.shadow
      this.group.add(made)
      return made
    }
    const series: Series = { near: mesh(piece.near), far: mesh(piece.far), who }
    this.series.set(shape, series)
    return series
  }

  /** Delle persone con tutto ciò che hanno addosso, in una forma sola che le segue: per il loro contorno (6.3). `same`: finché è lo stesso, la forma va bene. */
  figure(rows: readonly number[], near: boolean): { readonly same: readonly unknown[]; readonly shape: () => InstancedBufferGeometry } | null {
    const all = rows.flatMap((row) => { const outfit = this.dressed.get(row)?.outfit; return outfit ? [{ row, outfit }] : [] }), { pieces, bones } = this.model
    return all.length ? {
      same: [near, ...all.flatMap(({ row, outfit }) => [row, outfit])],
      shape: () => together(all.flatMap(({ row, outfit }) => [{ shape: 'body', part: null, apart: false }, ...outfit.wears].flatMap(({ shape, part, apart }) => {
        const wear = pieces.get(shape)?.[near ? 'near' : 'far']
        return wear ? [{ wear, joints: jointsOf(wear, bones), column: columnOf(part), row: apart ? MOST + row : row }] : []
      }))),
    } : null
  }

  /** Dove sta adesso sul pavimento: ci stanno la sua macchia e il suo anello, e lì la si clicca. */
  ground(row: number, motion: Motion, acting: Acting): readonly [x: number, z: number] {
    const { under } = this, height = this.heightOf(row), cos = Math.cos(motion.yaw[row]), sin = Math.sin(motion.yaw[row])
    let x = 0, z = 0
    for (const [line, weight] of [[acting.now[row], acting.weight[row]], [acting.before[row], 1 - acting.weight[row]]]) {
      if (weight <= 0) continue
      const whole = Math.floor(line), part = line - whole, next = part ? whole + 1 : whole
      x += weight * (under[whole * 2] + (under[next * 2] - under[whole * 2]) * part)
      z += weight * (under[whole * 2 + 1] + (under[next * 2 + 1] - under[whole * 2 + 1]) * part)
    }
    return [motion.x[row] + height * (x * cos + z * sin), motion.z[row] + height * (z * cos - x * sin)]
  }

  /** Il palmo, adesso: 0 il sinistro, 1 il destro. */
  palm(row: number, side: 0 | 1, motion: Motion, acting: Acting): Point { return this.pointOn(row, side ? 'hand_r' : 'hand_l', this.model.palms[side], motion, acting) }
  /** Il centro della base di ciò che si porta con due mani. */
  prop(row: number, motion: Motion, acting: Acting): Point { return this.pointOn(row, 'prop', this.model.prop, motion, acting) }
  /** Quanta strada fa la mano che ne fa di più, da una posa all'altra. */
  between(from: number, to: number): number {
    const way = (side: 0 | 1): number => {
      const bone = side ? 'hand_r' : 'hand_l', [x, y, z] = this.posed(bone, this.model.palms[side], [[from, 1]]), [toX, toY, toZ] = this.posed(bone, this.model.palms[side], [[to, 1]])
      return Math.hypot(toX - x, toY - y, toZ - z)
    }
    return Math.max(way(0), way(1))
  }
  /**
   * Dove arrivano le mani di chi guarda a sud, rispetto a dove sta: il palmo destro, o ciò che porta con due mani. Le righe delle pose con
   * il loro peso: serve a sapere prima di un gesto dove bisogna mettersi.
   */
  reach(hands: 'palm' | 'prop', lines: Lines): Point { return hands === 'palm' ? this.posed('hand_r', this.model.palms[1], lines) : this.posed('prop', this.model.prop, lines) }
  /** Dove si trova adesso un punto attaccato a un osso. */
  private pointOn(row: number, bone: string, point: Point, motion: Motion, acting: Acting): Point {
    // mani e braccia girano con il petto
    const height = this.heightOf(row), yaw = motion.yaw[row] + this.table[row * COLUMNS * 4 + CHEST_AT], cos = Math.cos(yaw), sin = Math.sin(yaw)
    const [x, y, z] = this.posed(bone, point, [[acting.now[row], acting.weight[row]], [acting.before[row], 1 - acting.weight[row]]]).map((value) => value * height)
    return [motion.x[row] + x * cos + z * sin, y, motion.z[row] - x * sin + z * cos]
  }
  private posed(bone: string, point: Point, lines: Lines): Point {
    const { poses, bones } = this.model, joint = bones.indexOf(bone), out: [number, number, number] = [0, 0, 0], step = bones.length * 12
    for (const [line, weight] of lines) {
      const whole = Math.floor(line), part = line - whole
      for (const [at, share] of [[whole, weight * (1 - part)], [whole + 1, weight * part]] as const) {
        if (share <= 0) continue
        const from = at * step + joint * 12
        for (let k = 0; k < 3; k++) out[k] += share * (poses[from + k * 4] * point[0] + poses[from + k * 4 + 1] * point[1] + poses[from + k * 4 + 2] * point[2] + poses[from + k * 4 + 3])
      }
    }
    return out
  }

  dispose(): void {
    for (const { near, far } of this.series.values()) { near.geometry.dispose(); far.geometry.dispose() }
    this.poses.dispose()
    this.who.dispose()
  }
}

function geometryOf(wear: Wear, joints: Uint8Array, who: InstancedBufferAttribute, column: number): InstancedBufferGeometry {
  const geometry = new InstancedBufferGeometry()
  geometry.instanceCount = 0
  geometry.setAttribute('position', new BufferAttribute(wear.at, 3))
  geometry.setAttribute('normal', new BufferAttribute(wear.normals, 4, true))
  geometry.setAttribute('aData', new BufferAttribute(wear.data, 4))
  geometry.setAttribute('aBones', new BufferAttribute(joints, 4))
  geometry.setAttribute('aStout', new BufferAttribute(wear.stout, 4, true))
  geometry.setAttribute('aFace', new BufferAttribute(wear.label ?? new Float32Array((wear.at.length / 3) * 2), 2))
  geometry.setAttribute('aWho', who)
  geometry.setAttribute('aPart', new InstancedBufferAttribute(new Uint8Array(MOST).fill(column), 1))
  geometry.setIndex(new BufferAttribute(wear.index, 1))
  return geometry
}
/** I pezzi di una persona, uno dopo l'altro: solo ciò che dice dove sta ogni punto. */
function together(pieces: readonly { readonly wear: Wear; readonly joints: Uint8Array; readonly column: number; readonly row: number }[]): InstancedBufferGeometry {
  const count = pieces.reduce((sum, { wear }) => sum + wear.at.length / 3, 0), geometry = new InstancedBufferGeometry()
  const at = new Float32Array(count * 3), data = new Uint8Array(count * 4), bones = new Uint8Array(count * 4), stout = new Int8Array(count * 4), parts = new Uint8Array(count), who = new Uint16Array(count), index: number[] = []
  let first = 0
  for (const { wear, joints, column, row } of pieces) {
    at.set(wear.at, first * 3); data.set(wear.data, first * 4); bones.set(joints, first * 4); stout.set(wear.stout, first * 4)
    parts.fill(column, first, first + wear.at.length / 3)
    who.fill(row, first, first + wear.at.length / 3)
    for (const corner of wear.index) index.push(first + corner)
    first += wear.at.length / 3
  }
  geometry.setAttribute('position', new BufferAttribute(at, 3))
  geometry.setAttribute('aData', new BufferAttribute(data, 4))
  geometry.setAttribute('aBones', new BufferAttribute(bones, 4))
  geometry.setAttribute('aStout', new BufferAttribute(stout, 4, true))
  geometry.setAttribute('aPart', new BufferAttribute(parts, 1))
  geometry.setAttribute('aWho', new BufferAttribute(who, 1))
  geometry.setIndex(index)
  return geometry
}
/** Una tabella di numeri che lo shader legge punto per punto. */
function numbers(data: Float32Array, width: number, height: number): DataTexture {
  const texture = new DataTexture(data as Float32Array<ArrayBuffer>, width, height, RGBAFormat, FloatType)
  texture.minFilter = texture.magFilter = NearestFilter
  texture.needsUpdate = true
  return texture
}
