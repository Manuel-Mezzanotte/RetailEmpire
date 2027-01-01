// Legge un .glb senza Blender e senza three.js: basta Node. Ne tira fuori solo ciò che serve ai controlli.
import type { Zone } from '../../src/shared/models'

export type Vec3 = readonly [number, number, number]
/** Un giro: tre numeri per l'asse e uno per quanto. */
export type Quat = readonly [number, number, number, number]
/** Una forma, con tutte le sue parti messe in fila. Tre numeri per vertice, quattro in `data` (modelli.md, 3.4). */
export interface Shape {
  position: Float32Array
  normal: Float32Array
  data: Float32Array
  uv: Float32Array | null
  index: Uint32Array
  /** Uno per triangolo: 1 se è di vetro. */
  glass: Uint8Array
  /** I vertici della parte più grande: gli indici del gioco arrivano a 65.535. */
  largest: number
  /** Nelle persone, l'osso che ogni vertice segue; se ne segue due, i loro nomi con un `+`. */
  bones?: string[]
  /** Quanto conta il primo di quegli ossi, da 0 a 1: il resto è del secondo. */
  shares?: Float32Array
  /** Nelle persone, di quanto si sposta ogni vertice in chi è molto robusto: tre numeri, in metri. */
  stout?: Float32Array
}
export interface Point { name: string; at: Vec3; data: Record<string, unknown> }
/** Un osso: chi lo tiene, e dov'è rispetto a lui nella forma di partenza. */
export interface Bone { name: string; parent: string | null; at: Vec3; turn: Quat }
/** I numeri di un osso in un movimento: gli istanti, in secondi, e i valori, tre o quattro per istante. */
export interface Track { times: readonly number[]; values: readonly number[] }
/** Un movimento: chi non è scritto resta com'è nella forma di partenza. */
export interface Take { name: string; seconds: number; at: Map<string, Track>; turn: Map<string, Track> }
export interface Model {
  /** I nomi alla radice della scena: dev'essercene uno solo. */
  roots: string[]
  names: string[]
  cells: [number, number] | null
  zones: Zone[]
  shapes: Map<string, Shape>
  /** Ciò che un pezzo sa oltre alla sua forma: le ante di una porta, quanto è larga una lettera. */
  notes: Map<string, Record<string, unknown>>
  points: Point[]
  /** Solo nelle persone. */
  bones: Bone[]
  takes: Take[]
  /** Il centro dei due palmi nella forma di partenza, prima la sinistra. */
  palms: [Vec3, Vec3] | null
  materials: string[]
  /** Ciò che un modello non deve contenere (M6). */
  extra: { images: number; textures: number; lights: number; cameras: number; animations: number }
  bytes: number
}

interface GltfNode { name?: string; children?: number[]; mesh?: number; skin?: number; translation?: [number, number, number]; rotation?: [number, number, number, number]; extras?: Record<string, unknown>; extensions?: Record<string, unknown> }
interface Gltf {
  scenes: { nodes: number[] }[]
  nodes: GltfNode[]
  meshes?: { primitives: { attributes: Record<string, number>; indices: number; material?: number }[] }[]
  materials?: { name?: string }[]
  accessors: { bufferView: number; byteOffset?: number; componentType: number; count: number; type: string }[]
  bufferViews: { byteOffset?: number; byteStride?: number }[]
  skins?: { joints: number[] }[]
  images?: unknown[]; textures?: unknown[]; cameras?: unknown[]
  animations?: { name?: string; channels: { sampler: number; target: { node?: number; path: string } }[]; samplers: { input: number; output: number }[] }[]
  extensions?: { KHR_lights_punctual?: { lights: unknown[] } }
}

const PARTS: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }
const READ: Record<number, [size: number, read: (view: DataView, at: number) => number]> = {
  5121: [1, (view, at) => view.getUint8(at)],
  5123: [2, (view, at) => view.getUint16(at, true)],
  5125: [4, (view, at) => view.getUint32(at, true)],
  5126: [4, (view, at) => view.getFloat32(at, true)],
}

/** Si ferma, e dice perché, se il file è vuoto, tagliato o di un altro tipo. Il nome del file lo sa chi chiama. */
export function readGlb(file: Uint8Array): Model {
  if (!file.byteLength) throw new Error('è vuoto')
  const head = new DataView(file.buffer, file.byteOffset, file.byteLength)
  if (file.byteLength < 4 || head.getUint32(0, true) !== 0x46546c67) throw new Error('non è un .glb')
  const whole = file.byteLength < 20 ? 20 : head.getUint32(8, true)    // un .glb scrive in testa quanto è lungo
  if (whole !== file.byteLength) throw new Error(`è lungo ${file.byteLength} byte invece di ${file.byteLength < 20 ? 'almeno ' : ''}${whole}: è tagliato, o qualcuno ci ha aggiunto qualcosa`)
  const length = head.getUint32(12, true)
  const gltf = JSON.parse(new TextDecoder().decode(file.subarray(20, 20 + length))) as Gltf
  const body = new DataView(file.buffer, file.byteOffset + 20 + length + 8)

  const values = (number: number): { count: number; parts: number; list: number[] } => {
    const accessor = gltf.accessors[number]
    const view = gltf.bufferViews[accessor.bufferView]
    const parts = PARTS[accessor.type]
    const [size, read] = READ[accessor.componentType]
    const start = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0)
    const step = view.byteStride ?? parts * size
    const list: number[] = []
    for (let i = 0; i < accessor.count; i++) for (let k = 0; k < parts; k++) list.push(read(body, start + i * step + k * size))
    return { count: accessor.count, parts, list }
  }

  const shape = (mesh: number, joints?: readonly string[]): Shape => {
    const bones: string[] = [], shares: number[] = [], stout: number[] = []
    const all = { position: [] as number[], normal: [] as number[], data: [] as number[], uv: [] as number[], index: [] as number[], glass: [] as number[] }
    let largest = 0
    let hasUv = false
    for (const part of gltf.meshes?.[mesh].primitives ?? []) {
      const before = all.position.length / 3
      const position = values(part.attributes.POSITION)
      const uv = part.attributes.TEXCOORD_0 === undefined ? null : values(part.attributes.TEXCOORD_0)
      hasUv ||= uv !== null
      const index = values(part.indices)
      largest = Math.max(largest, position.count)
      for (const x of position.list) all.position.push(x)
      for (const x of values(part.attributes.NORMAL).list) all.normal.push(x)
      for (const x of part.attributes._DATA === undefined ? new Array<number>(position.count * 4).fill(Number.NaN) : values(part.attributes._DATA).list) all.data.push(x)
      for (const x of uv ? uv.list : new Array<number>(position.count * 2).fill(0)) all.uv.push(x)
      for (const x of part.attributes._STOUT === undefined ? [] : values(part.attributes._STOUT).list) stout.push(x)
      for (const x of index.list) all.index.push(before + x)
      const glass = gltf.materials?.[part.material ?? -1]?.name === 'glass' ? 1 : 0
      if (joints && part.attributes.JOINTS_0 !== undefined) {
        const which = values(part.attributes.JOINTS_0).list, much = values(part.attributes.WEIGHTS_0).list
        for (let i = 0; i < position.count; i++) {
          const kept = [0, 1, 2, 3].filter((k) => much[i * 4 + k] > 0.002)
          bones.push(kept.map((k) => joints[which[i * 4 + k]]).join('+'))
          shares.push(much[i * 4 + (kept[0] ?? 0)] / kept.reduce((sum, k) => sum + much[i * 4 + k], 0))
        }
      }
      for (let i = 0; i < index.count; i += 3) all.glass.push(glass)
    }
    return {
      position: Float32Array.from(all.position), normal: Float32Array.from(all.normal), data: Float32Array.from(all.data),
      uv: hasUv ? Float32Array.from(all.uv) : null, index: Uint32Array.from(all.index), glass: Uint8Array.from(all.glass), largest,
      ...(bones.length ? { bones, shares: Float32Array.from(shares) } : {}), ...(stout.length ? { stout: Float32Array.from(stout) } : {}),
    }
  }

  const joints = [...new Set((gltf.skins ?? []).flatMap((skin) => skin.joints))]
  const nameOf = (n: number) => gltf.nodes[n].name ?? ''
  const bones = joints.map((n): Bone => {
    const holder = joints.find((other) => gltf.nodes[other].children?.includes(n)), { translation, rotation } = gltf.nodes[n]
    return { name: nameOf(n), parent: holder === undefined ? null : nameOf(holder), at: translation ?? [0, 0, 0], turn: rotation ?? [0, 0, 0, 1] }
  })
  const takes = (gltf.animations ?? []).map((animation): Take => {
    const at = new Map<string, Track>(), turn = new Map<string, Track>()
    for (const { sampler, target } of animation.channels) {
      const track: Track = { times: values(animation.samplers[sampler].input).list, values: values(animation.samplers[sampler].output).list }
      if (target.node !== undefined && target.path !== 'scale') (target.path === 'rotation' ? turn : at).set(nameOf(target.node), track)
    }
    return { name: animation.name ?? '', seconds: Math.max(0, ...[...at.values(), ...turn.values()].map(({ times }) => times.at(-1) ?? 0)), at, turn }
  })

  const roots = gltf.scenes[0].nodes.map((n) => gltf.nodes[n])
  const extras = roots[0]?.extras ?? {}
  const palms = extras.palms as number[] | undefined
  const shapes = new Map<string, Shape>(), notes = new Map<string, Record<string, unknown>>()
  const points: Point[] = []
  for (const node of gltf.nodes) {
    if (roots.includes(node)) continue
    if (node.mesh === undefined) points.push({ name: node.name ?? '', at: node.translation ?? [0, 0, 0], data: node.extras ?? {} })
    else shapes.set(node.name ?? '', shape(node.mesh, node.skin === undefined ? undefined : gltf.skins?.[node.skin].joints.map((n) => gltf.nodes[n].name ?? '')))
    if (node.mesh !== undefined && node.extras) notes.set(node.name ?? '', node.extras)
  }
  return {
    roots: roots.map((node) => node.name ?? ''),
    names: gltf.nodes.map((node) => node.name ?? ''),
    cells: (extras.cells as [number, number] | undefined) ?? null,
    zones: (extras.zones as Zone[] | undefined) ?? [],
    shapes,
    notes,
    points,
    bones,
    takes,
    palms: palms ? [[palms[0], palms[1], palms[2]], [palms[3], palms[4], palms[5]]] : null,
    materials: (gltf.materials ?? []).map((material) => material.name ?? ''),
    extra: {
      images: gltf.images?.length ?? 0, textures: gltf.textures?.length ?? 0, cameras: gltf.cameras?.length ?? 0, animations: gltf.animations?.length ?? 0,
      lights: gltf.extensions?.KHR_lights_punctual?.lights.length ?? 0,
    },
    bytes: file.byteLength,
  }
}

/** Dal punto più basso al più alto, asse per asse. */
export function bounds(shape: Shape): { low: Vec3; high: Vec3 } {
  const low: [number, number, number] = [Infinity, Infinity, Infinity]
  const high: [number, number, number] = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < shape.position.length; i++) {
    const k = i % 3
    low[k] = Math.min(low[k], shape.position[i])
    high[k] = Math.max(high[k], shape.position[i])
  }
  return { low, high }
}

export const triangles = (shape: Shape): number => shape.index.length / 3
export const corner = (shape: Shape, vertex: number): Vec3 => [shape.position[vertex * 3], shape.position[vertex * 3 + 1], shape.position[vertex * 3 + 2]]
export const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

/** Il primo triangolo che un raggio incontra: a che distanza, e se lo prende dal davanti o dal rovescio. Il vetro non lo ferma. */
export function firstHit(shape: Shape, from: Vec3, way: Vec3): { distance: number; front: boolean; zone: number } | null {
  let best: { distance: number; front: boolean; zone: number } | null = null
  for (let t = 0; t < shape.glass.length; t++) {
    if (shape.glass[t]) continue
    const a = corner(shape, shape.index[t * 3])
    const u = minus(corner(shape, shape.index[t * 3 + 1]), a)
    const v = minus(corner(shape, shape.index[t * 3 + 2]), a)
    const side = cross(way, v)
    const area = dot(u, side)
    if (Math.abs(area) < 1e-12) continue
    const s = minus(from, a)
    const p = dot(s, side) / area
    if (p < 0 || p > 1) continue
    const q = cross(s, u)
    const r = dot(way, q) / area
    if (r < 0 || p + r > 1) continue
    const distance = dot(v, q) / area
    if (distance > 1e-6 && (!best || distance < best.distance)) best = { distance, front: area > 0, zone: Math.round(shape.data[shape.index[t * 3] * 4]) }
  }
  return best
}
