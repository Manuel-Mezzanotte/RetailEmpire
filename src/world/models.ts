// Carica i .glb e li rende compatti (docs/tecnica/negozio-3d.md, 3; docs/TECNICA.md, 14).
import type { BufferAttribute, BufferGeometry, InterleavedBufferAttribute, Mesh, Object3D } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import index from '../../public/models/index.json'
import type { ModelIndex, Zone } from '../shared/models'
import type { Board, Door, Form, Model, ModelSource, Shape, Stand } from './model'

type Numbers = BufferAttribute | InterleavedBufferAttribute

/** Quante volte si prova a scaricare un modello, e quanto si aspetta prima di riprovare. */
const TRIES = 3, WAIT = 400

/**
 * I modelli del sito. L'indirizzo porta l'impronta: se il sito non ha più quella, il modello è di una versione nuova, e qui non lo si
 * prende (docs/TECNICA.md, 14).
 */
export function siteModels(list: ModelIndex = index as unknown as ModelIndex, folder = '/models'): ModelSource {
  const asked = new Map<string, Promise<Model | null>>()
  const fetchModel = async (key: string): Promise<Model | null> => {
    if (!Object.hasOwn(list.files, key)) return null
    const address = `${folder}/${list.files[key].hash}/${key}.glb`
    for (let tried = 1; ; tried++) {
      const file = await fetch(address).catch((error: unknown) => {
        if (tried === TRIES) throw error
        return null
      })
      if (file?.ok) return readModel(await file.arrayBuffer())
      if (file?.status === 404 || tried === TRIES) return null
      await new Promise((wake) => setTimeout(wake, WAIT * tried))
    }
  }
  return {
    load(key) {
      let model = asked.get(key)
      if (!model) {
        model = fetchModel(key)
        asked.set(key, model)
        // una rete che torna deve poterci riprovare
        model.catch(() => asked.delete(key))
      }
      return model
    },
  }
}

export async function readModel(file: ArrayBuffer): Promise<Model> {
  const { scene } = await new GLTFLoader().parseAsync(file, '')
  const [root] = scene.children
  scene.updateMatrixWorld(true)
  const points = new Map<string, Object3D>()
  root.traverse((node) => { if (node !== root) points.set(node.name, node) })
  const numbered = (kind: string): { number: number; node: Object3D }[] =>
    [...points].filter(([name]) => name.startsWith(`${kind}_`)).map(([name, node]) => ({ number: Number(name.split('_')[1]), node })).sort((a, b) => a.number - b.number)

  const boards: Board[] = numbered('board').map(({ number, node }) => {
    const [width, depth, clear] = (node.userData as { size: readonly number[] }).size
    return { shelf: number, ...placeOf(node), width, depth, clear, back: !!(node.userData as { back?: unknown }).back }
  }).sort((a, b) => a.shelf - b.shelf || b.y - a.y)
  const stands = (kind: string): Stand[] => numbered(kind).map(({ node }) => ({ x: node.position.x, z: node.position.z, boards: listOf(node) }))
  return {
    zones: (root.userData as { zones: readonly Zone[] }).zones,
    near: formOf(points.get('near')), far: formOf(points.get('far')),
    boards,
    prices: numbered('price').map(({ number, node }) => ({ shelf: number, ...placeOf(node), back: boards.some(({ shelf, back }) => shelf === number && back) })),
    doors: numbered('pivot').map(({ node }) => {
      const { kind, amount } = node.userData as Pick<Door, 'kind' | 'amount'>
      return { kind, amount, ...placeOf(node), boards: listOf(node) }
    }),
    takes: stands('take'),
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
