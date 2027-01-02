// I modelli su misura di un prodotto (docs/tecnica/formati.md, 10; docs/tecnica/modelli.md, 7): chi ne ha uno nell'elenco usa quello, sugli
// scaffali, nella sua ombra e nelle miniature, senza che nessuno lo tiri per adattarlo. Qui l'elenco è finto: due prodotti della fase 1.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { InstancedBufferGeometry, Mesh } from 'three'
import index from '../../public/models/index.json'
import { PRODUCTS, getFurniture, getGoods, getShape, measuresOf } from '../../src/catalog'
import { Furniture } from '../../src/world/furniture'
import type { Layers } from '../../src/world/layers'
import { Wardrobe } from '../../src/world/materials'
import type { Model, ModelSource } from '../../src/world/model'
import { Library } from '../../src/world/models'
import { Palette } from '../../src/world/palette'
import { plainShape } from '../../src/world/plain'
import { LEVELS } from '../../src/world/quality'
import { shapeOf } from '../../src/world/shaper'
import { diskModels } from './disk'
import { furniture } from './shop'

const MILK = 'shapes/shape-milk-bottle--fresh-milk', BUTTER = 'shapes/shape-wrapped-block--butter', list = index.products as Record<string, string>
// prima di leggere la merce: le forme da scaricare si contano una volta sola, quando parte il gioco
Object.assign(list, { 'fresh-milk': MILK, butter: BUTTER })
const { Goods, shapeKey, sizeOf, stretch } = await import('../../src/world/goods'), { SHAPES_SOLD } = await import('../../src/world/prints')

/** Un file su misura: grande come il prodotto, e con i colori suoi. */
function ownModel(product: string): Model {
  const [width, depth, height] = sizeOf(product), form = { opaque: shapeOf([{ at: [0, 0, 0], size: [width, height, depth], zone: 0 }]), glass: null }
  return { zones: [{ name: 'glass', start: '#123456', rough: 0.2, metal: 0, glow: 0 }], near: form, far: form, boards: [], prices: [], panels: [], doors: [], takes: [], stacks: true }
}
/** I modelli veri, più quello del latte. Quello del burro il sito non ce l'ha. */
const asked: string[] = [], disk = diskModels(), source: ModelSource = { ...disk, load: async (key) => { asked.push(key); return key === MILK ? ownModel('fresh-milk') : disk.load(key) } }

test('modelli, 7: chi ha un file su misura usa quello, gli altri quello della loro forma; tutti e due si scaricano all’inizio', () => {
  assert.equal(shapeKey('fresh-milk'), MILK)
  assert.equal(shapeKey('lactose-free-milk'), 'shapes/shape-milk-bottle')
  assert.ok(SHAPES_SOLD.includes(MILK) && SHAPES_SOLD.includes('shapes/shape-milk-bottle'))
  // un prodotto che si chiama come una parola di JavaScript non ne ha uno per sbaglio
  for (const { id, shape } of PRODUCTS) if (!Object.hasOwn(list, id)) assert.equal(shapeKey(id), `shapes/${shape}`)
})

test('modelli, 7: un file su misura è già grande come il suo prodotto: non si tira da nessuna parte; gli altri sì', () => {
  assert.deepEqual(stretch('fresh-milk'), [1, 1, 1])
  const other = PRODUCTS.find(({ id, shape }) => !Object.hasOwn(list, id) && String(measuresOf(getGoods(id))) !== String(getShape(shape).measures)) ?? assert.fail('nessuno ha misure sue')
  assert.ok(stretch(other.id).some((one) => Math.abs(one - 1) > 0.01))
})

test('modelli, 7: sul ripiano si vede il file su misura, con i suoi colori; la sua ombra è grande come lui', async () => {
  const library = new Library(source, () => {}), palette = new Palette(), wardrobe = new Wardrobe(LEVELS.high, palette), labels = { texture: null } as unknown as Layers, FRIDGE = 'fridge-single-door'
  await library.want({ furniture: [FRIDGE], shapes: [shapeKey('fresh-milk')] })
  assert.deepEqual(asked.filter((key) => key.startsWith('shapes/')), [MILK])
  const all = new Furniture(library, palette, wardrobe, () => ({ main: '#00836b', second: '#f08019' })), goods = new Goods((key) => library.shape(key), palette, wardrobe, { packs: labels, crates: labels }, () => ({ main: '#ffffff', second: '#000000', layer: 0 }), LEVELS.high)
  all.put(1, furniture(1, FRIDGE, 1, [9, 9, 2]))
  const kept = all.get(1) ?? assert.fail('manca il frigo')
  goods.put(1, 1, kept.at, kept.model, 'fresh-milk', 1, getFurniture(FRIDGE))
  goods.update(true)
  const seen = (goods.group.children as Mesh[]).find((mesh) => mesh.visible && (mesh.geometry as InstancedBufferGeometry).instanceCount > 0) ?? assert.fail('non si vede niente')
  assert.deepEqual([...seen.geometry.getAttribute('position').array], [...library.shape(MILK).near.opaque?.at ?? []])
  const sizes = seen.geometry.getAttribute('aSize'), row = seen.geometry.getAttribute('aRow').getX(0), { data, width } = palette.colors.image as { data: Uint8Array; width: number }
  // ingrandito della stessa quantità dappertutto
  assert.ok(sizes.getX(0) >= 1 && Math.abs(sizes.getX(0) - sizes.getY(0)) < 1e-6 && Math.abs(sizes.getX(0) - sizes.getZ(0)) < 1e-6)
  assert.deepEqual([...data.subarray(row * width * 4, row * width * 4 + 3)], [0x12, 0x34, 0x56])
  const shade = (goods.group.children as Mesh[]).find(({ castShadow }) => castShadow) ?? assert.fail('non fa ombra'), box = shade.geometry.getAttribute('aSize')
  ;[box.getX(0), box.getZ(0), box.getY(0)].forEach((size, i) => { assert.ok(Math.abs(size - sizeOf('fresh-milk')[i] * sizes.getX(0)) < 1e-6) })
})

test('modelli, 7: se il file su misura non arriva, al suo posto c’è una scatola con le misure di quel prodotto', async () => {
  const missing: string[] = [], library = new Library(source, (id) => missing.push(id))
  await library.want({ shapes: [shapeKey('butter')] })
  assert.deepEqual(missing, [BUTTER])
  for (const model of [library.shape(BUTTER), plainShape(BUTTER)]) {
    const at = model.near.opaque?.at ?? assert.fail(), most = (axis: number): number => Math.max(...at.filter((_, i) => i % 3 === axis))
    const [width, depth, height] = sizeOf('butter')
    for (const [real, wanted] of [[most(0) * 2, width], [most(1), height], [most(2) * 2, depth]]) assert.ok(Math.abs(real - wanted) < 1e-6)
  }
})
