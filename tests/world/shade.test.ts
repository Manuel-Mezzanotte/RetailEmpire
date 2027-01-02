// L'ombra della merce (docs/tecnica/negozio-3d.md, 5.3 e 9): una scatola sola per tutte le forme, ripetuta per ogni pezzo con le sue misure.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { InstancedBufferGeometry, Mesh } from 'three'
import { BUILT_PHASE, PRODUCTS, getFurniture } from '../../src/catalog'
import { Furniture } from '../../src/world/furniture'
import { Goods, crateFor, shapeKey, sizeOf, stretch } from '../../src/world/goods'
import type { Layers } from '../../src/world/layers'
import { Wardrobe } from '../../src/world/materials'
import { OPEN } from '../../src/world/model'
import { Library } from '../../src/world/models'
import { Palette } from '../../src/world/palette'
import type { Level } from '../../src/world/quality'
import { LEVELS } from '../../src/world/quality'
import { diskModels } from './disk'
import { furniture } from './shop'

const SOLD = PRODUCTS.filter(({ phase }) => phase <= BUILT_PHASE).map(({ id }) => id), SHELF = 'wall-shelf-large'
const library = new Library(diskModels(), () => {})
await library.want({ furniture: [SHELF], shapes: SOLD.flatMap((id) => [shapeKey(id), `shapes/${crateFor(id)}`, `shapes/${crateFor(id)}${OPEN}`]) })

function shelf(level: Level) {
  const palette = new Palette(), wardrobe = new Wardrobe(level, palette), labels = { texture: null } as unknown as Layers
  const all = new Furniture(library, palette, wardrobe, () => ({ main: '#00836b', second: '#f08019' })), entry = getFurniture(SHELF)
  const goods = new Goods((key) => library.shape(key), palette, wardrobe, { packs: labels, crates: labels }, () => ({ main: '#ffffff', second: '#000000', layer: 0 }), level)
  all.put(1, furniture(1, SHELF, 1, [9, 9, 2]))
  const kept = all.get(1) ?? assert.fail('manca lo scaffale')
  return { goods, fill: (board: number, product: string | null, units: number): void => { goods.put(1, board, kept.at, kept.model, product, units, entry) } }
}
const meshesOf = (goods: Goods): Mesh[] => goods.group.children as Mesh[]
const copiesOf = ({ geometry }: Mesh): number => (geometry as InstancedBufferGeometry).instanceCount
/** Le scatole che si disegnano nella mappa delle ombre, quelle grandi zero escluse: posto, giro e tre misure. Arrotondate al decimo di millimetro. */
function boxesOf(goods: Goods): number[][] {
  const casting = meshesOf(goods).filter(({ castShadow }) => castShadow)
  assert.ok(casting.length <= 1, `fanno ombra in ${casting.length}`)
  return casting.flatMap((mesh) => {
    const [before, later] = [mesh.onBeforeShadow, mesh.onAfterShadow] as unknown as readonly (() => void)[]
    before()
    const count = copiesOf(mesh), spots = mesh.geometry.getAttribute('aSpot'), sizes = mesh.geometry.getAttribute('aSize')
    later()
    // nella vista non se ne disegna nessuna: lì costerebbe un'altra chiamata, e si vedrebbero delle scatole
    assert.equal(copiesOf(mesh), 0)
    return Array.from({ length: count }, (_, i) => [spots.getX(i), spots.getY(i), spots.getZ(i), spots.getW(i), sizes.getX(i), sizes.getZ(i), sizes.getY(i)].map((value) => Math.round(value * 1e4) / 1e4)).filter((box) => box[4] > 0)
  })
}

test('negozio-3d, 5.3: tutte le forme di merce che si vendono fanno ombra in una chiamata sola, e ogni pezzo la fa con le sue misure vere', () => {
  const { goods, fill } = shelf(LEVELS.high)
  const shapes = [...new Map(SOLD.map((id) => [shapeKey(id), id])).values()]
  assert.ok(shapes.length >= 15, `solo ${shapes.length} forme`)
  // uno alla volta sullo stesso ripiano, e gli altri intorno: le serie sono già tutte nate
  for (const product of shapes) {
    fill(1, product, 1)
    goods.update(true)
    const [[, , , , ...size], ...others] = boxesOf(goods), real = sizeOf(product), grown = size[0] / real[0]
    assert.equal(others.length, 0, product)
    assert.ok(grown >= 0.999 && grown <= 2.001, `${product}: ingrandito ${grown} volte`)
    real.forEach((one, i) => { assert.ok(Math.abs(size[i] - one * grown) < 2e-4, `${product}: ${size.join()} invece di ${real.join()} per ${grown}`) })
  }
  assert.equal(meshesOf(goods).filter(({ castShadow }) => castShadow).length, 1)
})

test('negozio-3d, 5.3: la scatola contiene la sua confezione: niente spunta fuori dalla sua ombra', () => {
  for (const product of SOLD) {
    const { near } = library.shape(shapeKey(product)), fits = stretch(product), [width, depth, height] = sizeOf(product), at = near.opaque?.at ?? assert.fail(product)
    for (let i = 0; i < at.length; i += 3) {
      const out = Math.max(Math.abs(at[i] * fits[0]) - width / 2, Math.abs(at[i + 2] * fits[1]) - depth / 2, at[i + 1] * fits[2] - height, -at[i + 1])
      assert.ok(out < 0.004, `${product}: esce di ${(out * 1000).toFixed(1)} mm`)
    }
  }
})

test('negozio-3d, 5.3: l’ombra segue la merce: cala con lei, sparisce con lei, e quella degli altri ripiani non si tocca', () => {
  const { goods, fill } = shelf(LEVELS.high), seen = (): number => meshesOf(goods).filter(({ visible }) => visible).reduce((sum, mesh) => sum + copiesOf(mesh), 0)
  const look = (): string[] => { goods.update(true); const boxes = boxesOf(goods).map(String); assert.equal(boxes.length, seen()); return boxes }
  fill(2, 'penne', 30); fill(3, 'fresh-milk', 4)
  const others = look()
  // prima ne arrivano tante, che nel loro tratto non stanno più; poi calano, e infine se ne vanno
  const counts = [1, 80, 5].map((units) => {
    fill(1, 'spaghetti', units)
    const all = new Set(look())
    assert.ok(others.every((box) => all.has(box)), `con ${units} pezzi è cambiata l’ombra di un altro ripiano`)
    return all.size - others.length
  })
  assert.ok(counts[0] === 1 && counts[1] > 20 && counts[2] > 0 && counts[2] < 10, counts.join())
  goods.remove(1)
  assert.deepEqual(look(), [])
})

test('negozio-3d, 5.3: ciò che si porta in mano fa ombra in Alta, dove si rifà a ogni fotogramma; in Media no, e in Bassa non ne fa niente', () => {
  const counts = [LEVELS.high, LEVELS.medium, LEVELS.low].map((level) => {
    const { goods, fill } = shelf(level)
    fill(1, 'rice', 1)
    const held = goods.carry({ product: 'rice', crate: false, x: 3, y: 1, z: 4, turn: 0, scale: 1 })
    goods.carry({ product: 'rice', crate: true, x: 5, y: 1, z: 4, turn: 0, scale: 1 })
    goods.update(true)
    const first = boxesOf(goods)
    held.x = 3.5
    goods.update(true)
    const moved = boxesOf(goods)
    if (level.always) assert.ok(first.some(([x]) => x === 3) && moved.some(([x]) => x === 3.5) && !moved.some(([x]) => x === 3))
    goods.drop(held)
    goods.update(true)
    return [first.length, moved.length, boxesOf(goods).length]
  })
  assert.deepEqual(counts, [[3, 3, 2], [1, 1, 1], [0, 0, 0]])
})
