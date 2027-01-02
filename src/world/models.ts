// Carica i .glb e li rende compatti (docs/tecnica/negozio-3d.md, 3; docs/TECNICA.md, 14).
import type { AnimationClip, BufferAttribute, BufferGeometry, InterleavedBufferAttribute, Mesh, Object3D, SkinnedMesh } from 'three'
import { AnimationMixer, LoopOnce, Matrix4 } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import index from '../../public/models/index.json'
import { getFurniture } from '../catalog'
import type { CatalogId } from '../shared/basics'
import type { ModelIndex, Zone } from '../shared/models'
import type { PackSheets } from '../shared/symbols/pack-sheets'
import { withBags } from './bag'
import type { Board, Clip, Door, Form, Model, ModelSource, Pack, PeopleModel, Point, Shape, Stand, Wear } from './model'
import { EMPTY, OPEN } from './model'
import { bytesOf, fromNetwork } from './network'
import { readSheets } from './pack-sheet'
import { plainBuilding, plainFurniture, plainShape } from './plain'

type Numbers = BufferAttribute | InterleavedBufferAttribute

/** Quante volte si prova a scaricare un modello, e quanto si aspetta prima di riprovare. */
const TRIES = 3, WAIT = 400

/**
 * I modelli del sito, e i fogli delle confezioni, che stanno accanto a loro. L'indirizzo porta l'impronta: se il sito non ha più quella,
 * il file è di una versione nuova, e qui non lo si prende (docs/TECNICA.md, 14).
 */
export function siteModels(list: ModelIndex = index as unknown as ModelIndex): ModelSource {
  const asked = new Map<string, Promise<unknown>>()
  /** `null`: il sito non ce l'ha, e si fa senza. Se risponde con un errore, o la rete non va, chi aspetta lo viene a sapere e può riprovare. */
  const download = async (name: string, hash: string): Promise<ArrayBuffer | null> => {
    const address = `/models/${hash}/${name}`
    return fromNetwork(async (signal) => {
      for (let tried = 1; ; tried++) {
        try {
          const file = await fetch(address, { signal })
          if (file.status === 404) return null
          if (file.ok) return await bytesOf(file)
          throw new Error(`il sito ha risposto ${file.status} a ${address}`)
        } catch (error) {
          if (tried === TRIES || signal.aborted) throw error
        }
        await new Promise((wake) => setTimeout(wake, WAIT * tried))
      }
    })
  }
  /** Ogni file si scarica e si legge una volta sola. */
  const once = <Kind>(name: string, hash: string, read: (file: ArrayBuffer) => Kind | Promise<Kind>): Promise<Kind | null> => {
    const before = asked.get(name) as Promise<Kind | null> | undefined
    if (before) return before
    const got = download(name, hash).then((file) => file && read(file)).catch((error: unknown) => {
      // quando la rete o il sito tornano si deve poter riprovare
      asked.delete(name)
      throw error
    })
    asked.set(name, got)
    return got
  }
  const model = async <Kind>(key: string, read: (file: ArrayBuffer) => Promise<Kind>): Promise<Kind | null> => (Object.hasOwn(list.files, key) ? once(`${key}.glb`, list.files[key].hash, read) : null)
  return {
    load: (key) => model(key, async (file) => ({ ...(await readModel(file)), stacks: list.files[key].stacks === true, lay: list.files[key].lay })),
    pack: (key) => model(key, readPack), people: () => model('people', readPeople), sheets: () => once('packs.json', list.packs.hash, readSheets),
  }
}

/** Che cosa scaricare: arredi, forme delle confezioni e dei colli, i fogli stampati sulle confezioni, i muri, l'insegna, ciò che sta intorno, il camion, le persone. */
export interface Wanted {
  readonly furniture?: Iterable<CatalogId>; readonly shapes?: Iterable<string>; readonly sheets?: boolean; readonly building?: boolean; readonly sign?: boolean; readonly outdoor?: boolean; readonly vehicles?: boolean; readonly people?: boolean
}

/** I modelli già arrivati. Chi disegna chiede e va avanti; al posto di quelli che mancano c'è una forma di riserva. */
export class Library {
  private readonly ready = new Map<string, Model>()
  /** Le forme semplici prestate a chi non si è riusciti a scaricare. */
  private readonly lent = new Map<CatalogId, Model>()
  private walls: Pack | null = null
  private letters: Pack | null = null
  private garden: Pack | null = null
  private wheeled: Pack | null = null
  private persons: PeopleModel | null = null
  private printed: PackSheets | null = null
  constructor(private readonly source: ModelSource, private readonly missing: (id: string) => void) {}

  /** Il modello di un arredo, se è già arrivato, o la forma che gli si è prestata. */
  furniture(id: CatalogId): Model | null { return this.ready.get(furnitureKey(id)) ?? this.lent.get(id) ?? null }
  /** Il suo modello è arrivato, o si sa che non esiste. */
  has(id: CatalogId): boolean { return this.ready.has(furnitureKey(id)) }
  /** Una forma semplice, finché il suo modello non si riesce a scaricare. */
  lend(id: CatalogId): void { this.lent.set(id, this.lent.get(id) ?? plainFurniture(id)) }
  /** La forma di una confezione o di un collo. Se non è ancora arrivata, quella di riserva: di un collo aperto, il collo chiuso. */
  shape(key: string): Model {
    const model = this.ready.get(key) ?? (key.endsWith(OPEN) ? this.shape(key.slice(0, -OPEN.length)) : plainShape(key))
    this.ready.set(key, model)
    return model
  }
  get building(): Pack { return this.walls ??= plainBuilding() }
  /** I pezzi dell'insegna. `null`: non sono arrivati, e la facciata resta senza. */
  get sign(): Pack | null { return this.letters }
  /** Alberi, siepi e case. `null`: intorno c'è solo prato. */
  get outdoor(): Pack | null { return this.garden }
  /** Il camion. `null`: la merce arriva lo stesso, ma lui non si vede. */
  get vehicles(): Pack | null { return this.wheeled }
  get people(): PeopleModel | null { return this.persons }
  /** Ciò che è stampato sulle confezioni. Prima che arrivi, niente: le confezioni portano un'etichetta semplice. */
  get sheets(): PackSheets { return this.printed ?? NO_SHEETS }

  /** Aspetta che ci sia tutto questo. `arrived` conta i file arrivati. */
  async want({ furniture = [], shapes = [], sheets = false, building = false, sign = false, outdoor = false, vehicles = false, people = false }: Wanted, arrived: (count: number, of: number) => void = () => {}): Promise<void> {
    const waiting: (() => Promise<void>)[] = []
    for (const id of new Set(furniture)) {
      const key = furnitureKey(id)
      if (!this.ready.has(key)) waiting.push(async () => { this.ready.set(key, (await this.source.load(key)) ?? this.instead(id, plainFurniture(id))) })
    }
    for (const key of new Set(shapes)) if (!this.ready.has(key)) waiting.push(async () => { this.ready.set(key, (await this.source.load(key)) ?? this.instead(key, plainShape(key.replace(OPEN, '')))) })
    if (sheets && !this.printed) waiting.push(async () => { this.printed = (await this.source.sheets()) ?? this.instead('packs', NO_SHEETS) })
    if (building && !this.walls) waiting.push(async () => { this.walls = (await this.source.pack('building')) ?? this.instead('building', plainBuilding()) })
    if (sign && !this.letters) waiting.push(async () => { this.letters = (await this.source.pack('sign')) ?? this.instead('sign', null) })
    if (outdoor && !this.garden) waiting.push(async () => { this.garden = (await this.source.pack('outdoor')) ?? this.instead('outdoor', null) })
    if (vehicles && !this.wheeled) waiting.push(async () => { this.wheeled = (await this.source.pack('vehicles')) ?? this.instead('vehicles', null) })
    if (people && !this.persons) waiting.push(async () => { this.persons = (await this.source.people()) ?? this.instead('people', null) })
    let count = 0
    await Promise.all(waiting.map(async (get) => {
      await get()
      arrived(++count, waiting.length)
    }))
  }
  private instead<Kind>(id: string, plain: Kind): Kind {
    this.missing(id)
    return plain
  }
}
const furnitureKey = (id: CatalogId): string => `furniture/${getFurniture(id).code}`
const NO_SHEETS: PackSheets = { parts: {}, packs: {} }

export async function readModel(file: ArrayBuffer): Promise<Model> {
  const { scene } = await new GLTFLoader().parseAsync(file, '')
  const [root] = scene.children
  scene.updateMatrixWorld(true)
  const points = new Map<string, Object3D>()
  root.traverse((node) => { if (node !== root) points.set(node.name, node) })
  const numbered = (kind: string): { number: number; node: Object3D }[] =>
    [...points].filter(([name]) => name.startsWith(`${kind}_`)).map(([name, node]) => ({ number: Number(name.split('_')[1]), node })).sort((a, b) => a.number - b.number)

  const boards: Board[] = numbered('board').map(({ number, node }) => {
    const { size: [width, depth, clear], back, lean, hang } = node.userData as { size: readonly number[]; back?: unknown; lean?: number; hang?: unknown }
    return { shelf: number, ...placeOf(node), width, depth, clear, back: !!back, ...(lean ? { lean: (lean * Math.PI) / 180 } : {}), ...(hang ? { hang: true } : {}) }
  }).sort((a, b) => a.shelf - b.shelf || b.y - a.y)
  const stands = (kind: string): Stand[] => numbered(kind).map(({ node }) => ({ x: node.position.x, z: node.position.z, boards: listOf(node) }))
  return {
    zones: (root.userData as { zones: readonly Zone[] }).zones,
    near: formOf(points.get('near')), far: formOf(points.get('far')),
    boards,
    prices: numbered('price').map(({ number, node }) => ({ shelf: number, ...placeOf(node), back: boards.some(({ shelf, back }) => shelf === number && back) })),
    panels: numbered('text').map(({ node }) => {
      const { size: [width, height], turn = 0, show } = node.userData as { size: readonly [number, number]; turn?: number; show?: string }
      return { ...placeOf(node), width, height, turn: (turn * Math.PI) / 180, show }
    }),
    doors: numbered('pivot').map(({ node }) => {
      const { kind, amount } = node.userData as Pick<Door, 'kind' | 'amount'>
      return { kind, amount, ...placeOf(node), boards: listOf(node) }
    }),
    takes: stands('take'), lends: numbered('lend').map(({ node }) => ({ ...placeOf(node), turn: ((node.userData as { turn: number }).turn * Math.PI) / 180 })), stacks: false,
  }
}

const placeOf = ({ position }: Object3D): { x: number; y: number; z: number } => ({ x: position.x, y: position.y, z: position.z })
const listOf = (node: Object3D): readonly number[] => (node.userData as { boards?: readonly number[] }).boards ?? []

/** `near` e `far` hanno una parte opaca e, a volte, una di vetro: con due parti GLTFLoader ne fa un gruppo. */
function formOf(node: Object3D | undefined): Form {
  const form: { opaque: Shape | null; glass: Shape | null } = { opaque: null, glass: null }
  node?.traverse((part) => {
    if (!('isMesh' in part)) return
    const mesh = part as Mesh, { name } = mesh.material as { name: string }
    form[name === 'glass' ? 'glass' : 'opaque'] = compact(mesh.geometry)
  })
  return form
}

function compact(geometry: BufferGeometry): Shape {
  // GLTFLoader scrive in minuscolo i nomi degli attributi che non conosce
  const at = geometry.getAttribute('position'), normal = geometry.getAttribute('normal'), data = geometry.getAttribute('_data') as Numbers | undefined
  const label = geometry.getAttribute('uv') as Numbers | undefined, { index } = geometry
  if (!data || !index) throw new Error('modello senza _DATA o senza indice')
  const { count } = at, shape: Shape = {
    at: new Float32Array(count * 3), normals: new Int8Array(count * 4), data: new Uint8Array(count * 4),
    label: label ? new Float32Array(count * 2) : null, index: Uint16Array.from(index.array),
  }
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 3; k++) {
      shape.at[i * 3 + k] = at.getComponent(i, k)
      shape.normals[i * 4 + k] = Math.round(normal.getComponent(i, k) * 127)
    }
    shape.data[i * 4] = Math.round(data.getX(i))
    shape.data[i * 4 + 1] = Math.round(data.getY(i))
    shape.data[i * 4 + 2] = Math.round(data.getZ(i) * 255)
    shape.data[i * 4 + 3] = Math.round(data.getW(i) * 255)
    if (label && shape.label) { shape.label[i * 2] = label.getX(i); shape.label[i * 2 + 1] = label.getY(i) }
  }
  geometry.dispose()
  return shape
}

/** Un pezzo si chiama `nome_near` o `nome_far`; se ha una forma sola, soltanto `nome`. */
const PIECE = /^(.+)_(near|far)$/

export async function readPack(file: ArrayBuffer): Promise<Pack> {
  const { scene } = await new GLTFLoader().parseAsync(file, '')
  const [root] = scene.children, pieces = new Map<string, { near: Form; far: Form }>(), notes = new Map<string, Record<string, unknown>>()
  for (const node of root.children) {
    const [, name = node.name, detail] = (PIECE.exec(node.name) ?? []) as (string | undefined)[], form = formOf(node)
    notes.set(name, { ...node.userData, ...placeOf(node) })
    if (detail) pieces.set(name, { near: EMPTY, far: EMPTY, ...pieces.get(name), [detail]: form })
    else if (form.opaque || form.glass) pieces.set(name, { near: form, far: form })
  }
  return { zones: (root.userData as { zones: readonly Zone[] }).zones, pieces, notes }
}

/** Le pose sono scritte trenta volte al secondo. */
const RATE = 30
/** Quanto vale 127 nello spostamento di chi è robusto, in metri. */
export const STOUT = 0.1

export async function readPeople(file: ArrayBuffer): Promise<PeopleModel> {
  const { scene, animations } = await new GLTFLoader().parseAsync(file, '')
  const [root] = scene.children, skins: SkinnedMesh[] = []
  root.traverse((node) => { if ('isSkinnedMesh' in node) skins.push(node as SkinnedMesh) })
  const { bones, boneInverses } = skins[0].skeleton, names = bones.map(({ name }) => name)
  const { zones, palms } = root.userData as { zones: readonly Zone[]; palms: readonly number[] }
  const prop = bones[names.indexOf('prop')]
  const rest: Point = [prop.position.x, prop.position.y, prop.position.z]
  // prima di muovere le ossa: qui sono ancora nella posa in cui i pezzi sono modellati
  const hip = new Matrix4().copy(boneInverses[names.indexOf('thigh_l')]).invert().elements[13]
  const { clips, poses } = bake(root, bones, boneInverses, animations)
  const pieces = new Map<string, { near: Wear; far: Wear }>()
  for (const skin of skins) {
    const [, name, detail] = PIECE.exec(skin.name) ?? []
    if (!name) throw new Error(`pezzo di persona senza near o far: ${skin.name}`)
    const wear = wearOf(skin, names, hip)
    pieces.set(name, { near: wear, far: wear, ...pieces.get(name), [detail]: wear })
  }
  return { zones, pieces: withBags(pieces, names), bones: names, poses, clips, palms: [[palms[0], palms[1], palms[2]], [palms[3], palms[4], palms[5]]], prop: rest, soles: solesOf(pieces) }
}

/** Il centro di ciò che segue il piede fino in fondo, cioè delle scarpe: a sinistra e a destra. */
function solesOf(pieces: PeopleModel['pieces']): PeopleModel['soles'] {
  const sums = [[0, 0, 0], [0, 0, 0]]
  for (const { near } of pieces.values()) {
    for (let i = 0; i < near.at.length / 3; i++) {
      const drag = near.bones[i * 4 + 3] - 128
      if (Math.abs(drag) < SOLE) continue
      const sum = sums[drag < 0 ? 0 : 1]
      sum[0]++; sum[1] += near.at[i * 3]; sum[2] += near.at[i * 3 + 2]
    }
  }
  const [left, right] = sums.map(([count, x, z]): Point => (count ? [x / count, 0, z / count] : [0, 0, 0]))
  return [left, right]
}

/** Calcola una volta per tutte dove porta ogni osso, posa per posa: poi le ossa le muove la scheda grafica. */
function bake(root: Object3D, bones: readonly Object3D[], inverses: readonly Matrix4[], animations: readonly AnimationClip[]): { clips: Record<string, Clip>; poses: Float32Array } {
  const mixer = new AnimationMixer(root), clips: Record<string, Clip> = {}, matrix = new Matrix4()
  let line = 0
  const each = animations.map((clip) => {
    const count = Math.round(clip.duration * RATE)
    clips[clip.name] = { first: line, last: line + count, seconds: clip.duration }
    line += count + 1
    return { clip, count }
  })
  const poses = new Float32Array(line * bones.length * 12)
  let at = 0
  for (const { clip, count } of each) {
    mixer.stopAllAction()
    const action = mixer.clipAction(clip)
    action.setLoop(LoopOnce, 1)
    action.clampWhenFinished = true
    action.play()
    for (let pose = 0; pose <= count; pose++) {
      action.time = Math.min(pose / RATE, clip.duration)
      mixer.update(0)
      root.updateMatrixWorld(true)
      bones.forEach((bone, i) => {
        const { elements: e } = matrix.multiplyMatrices(bone.matrixWorld, inverses[i])
        for (let row = 0; row < 3; row++) for (let column = 0; column < 4; column++) poses[at++] = e[column * 4 + row]
      })
    }
  }
  return { clips, poses }
}

/** Da qui in su, su 127, un punto è della suola. */
const SOLE = 120
/** Le ossa delle gambe, a sinistra e a destra: sono quelle che il piede fermo a terra si porta dietro. */
const LEGS = [['thigh_l', 'shin_l', 'foot_l'], ['thigh_r', 'shin_r', 'foot_r']] as const

/** Quanto ogni osso segue il petto, e la testa, quando si girano verso chi passa. */
const WITH_CHEST: Readonly<Record<string, number>> = { spine: 0.5, chest: 1, arm_l: 1, fore_l: 1, hand_l: 1, arm_r: 1, fore_r: 1, hand_r: 1, prop: 1 }, WITH_HEAD: Readonly<Record<string, number>> = { head: 1 }

/** `hip`: quanto è alta l'anca. Sotto, un punto segue il piede tanto di più quanto è in basso: niente all'anca, tutto alla suola. */
function wearOf(skin: SkinnedMesh, bones: readonly string[], hip: number): Wear {
  const { geometry } = skin, joints = geometry.getAttribute('skinIndex'), weights = geometry.getAttribute('skinWeight')
  const stout = geometry.getAttribute('_stout') as Numbers | undefined, { count } = joints
  const wear = { ...compact(geometry), bones: new Uint8Array(count * 4), stout: new Int8Array(count * 4) }
  const legs = LEGS.map((side) => side.map((name) => bones.indexOf(name)))
  for (let i = 0; i < count; i++) {
    // due ossa a vertice, le più forti
    const pulls = [0, 1, 2, 3].map((k) => ({ bone: joints.getComponent(i, k), weight: weights.getComponent(i, k) })).sort((a, b) => b.weight - a.weight)
    const [first, second] = pulls, all = first.weight + second.weight
    wear.bones[i * 4] = first.bone
    wear.bones[i * 4 + 1] = second.weight > 0 ? second.bone : first.bone
    wear.bones[i * 4 + 2] = Math.round((first.weight / all) * 255)
    // il quarto numero: 128 fermo, sotto la gamba sinistra, sopra la destra
    const side = legs.findIndex((leg) => leg.includes(first.bone)), low = Math.max(0, Math.min(1, 1 - wear.at[i * 3 + 1] / hip))
    wear.bones[i * 4 + 3] = 128 + (side < 0 ? 0 : Math.round(low * 127) * (side ? 1 : -1))
    // ciò che segue il petto quando si gira da solo, e con il segno meno ciò che segue la testa, che al petto sta sopra (7.7)
    const pull = (names: Readonly<Record<string, number>>): number => ((names[bones[first.bone]] ?? 0) * first.weight + (names[bones[second.bone]] ?? 0) * second.weight) / all, turns = pull(WITH_HEAD)
    wear.stout[i * 4 + 3] = Math.round((turns ? -turns : pull(WITH_CHEST)) * 127)
    for (let k = 0; k < 3; k++) wear.stout[i * 4 + k] = stout ? Math.max(-127, Math.min(127, Math.round((stout.getComponent(i, k) / STOUT) * 127))) : 0
  }
  return wear
}
