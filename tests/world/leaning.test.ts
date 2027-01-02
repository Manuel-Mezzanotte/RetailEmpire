// La merce sullo scaffale a ripiani inclinati (013) e sul pannello a ganci (011), con i modelli veri (docs/tecnica/modelli.md, 3.2). Di quanto
// pendono e quanto sono profondi quei ripiani è riscritto a mano.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { stillShop } from '../../src/stand-in/world'
import { Carried } from '../../src/world/carried'
import { Furniture } from '../../src/world/furniture'
import type { GoodsSpot, Loose } from '../../src/world/goods'
import { Goods, sizeOf } from '../../src/world/goods'
import type { Layers } from '../../src/world/layers'
import { Wardrobe } from '../../src/world/materials'
import { Library } from '../../src/world/models'
import { Palette } from '../../src/world/palette'
import { intoModel } from '../../src/world/picking'
import { LEVELS } from '../../src/world/quality'
import { getFurniture, getGoods } from '../../src/catalog'
import { diskModels } from './disk'

const LEAN = (20 * Math.PI) / 180, MILLIMETRE = 0.001, plan = stillShop('new-shelves')
const library = new Library(diskModels(), () => {}), looks = plan.furniture.map(({ now }) => now).filter(({ model }) => model === 'slanted-shelf' || model === 'pegboard-panel')
await library.want({ furniture: looks.map(({ model }) => model), shapes: looks.flatMap(({ shelves }) => shelves.flatMap(({ product }) => (product ? [`shapes/${getGoods(product).shape}`] : []))) })
const palette = new Palette(), wardrobe = new Wardrobe(LEVELS.high, palette), labels = { texture: null } as unknown as Layers
const furniture = new Furniture(library, palette, wardrobe, () => ({ main: '#00836b', second: '#f08019' }))
const goods = new Goods((key) => library.shape(key), palette, wardrobe, { packs: labels, crates: labels }, () => ({ main: '#ffffff', second: '#000000', layer: 0 }), LEVELS.medium)
looks.forEach((look, slot) => {
  furniture.put(slot, look)
  const { at, model } = furniture.get(slot) ?? assert.fail()
  look.shelves.forEach(({ product, units }, i) => { if (product) goods.put(slot, i + 1, at, model, product, units, getFurniture(look.model)) })
})

/** Ogni pezzo che si vede, nelle misure del suo arredo: il fronte è verso le z che crescono. */
function pieces(wanted: string): { shelf: number; slot: number; spot: GoodsSpot; x: number; y: number; z: number; size: readonly number[] }[] {
  return looks.flatMap((look, slot) => (look.model !== wanted ? [] : look.shelves.flatMap(({ product, units }, i) => Array.from({ length: units }, (_, n) => {
    const spot = goods.spotOf(slot, i + 1, n + 1), { at } = furniture.get(slot) ?? assert.fail(), cos = Math.cos(at.turn), sin = Math.sin(at.turn)
    assert.ok(spot && product)
    const dx = spot.x - at.x, dz = spot.z - at.z
    return { shelf: i + 1, slot, spot, x: dx * cos - dz * sin, y: spot.y, z: dx * sin + dz * cos, size: sizeOf(product).map((one) => one * spot.scale) }
  }))))
}

test('modelli, 3.2: sul ripiano inclinato ogni pezzo pende di venti gradi, poggia sull’asse e sta fra lo schienale e il bordo', () => {
  const all = pieces('slanted-shelf')
  assert.ok(all.length > 60, `${all.length}`)
  for (const { spot, y, z, size: [, depth] } of all) {
    const board = spot.board ?? assert.fail('un pezzo senza la sua asse'), ahead = (z - board.z) / Math.cos(LEAN)
    assert.ok(Math.abs((spot.lean ?? 0) - LEAN) < 1e-6)
    // la base è sul piano che scende di venti gradi verso chi compra, o sopra un altro pezzo
    const up = (y - (board.y - (z - board.z) * Math.tan(LEAN))) * Math.cos(LEAN)
    assert.ok(up > -MILLIMETRE, `un pezzo entra nell’asse di ${(-up * 1000).toFixed(1)} mm`)
    if (up < MILLIMETRE) assert.ok(Math.abs(ahead) + depth / 2 <= 0.5 / 2 + 0.01, `esce dall’asse: ${ahead.toFixed(3)}`)
  }
})

test('modelli, 3.2: sui ganci la cima di ogni pezzo sta all’altezza del gancio, e nessuno arriva alla fila sotto', () => {
  const all = pieces('pegboard-panel')
  assert.ok(all.length > 80, `${all.length}`)
  for (const { spot, y, size: [, , height] } of all) {
    const board = spot.board ?? assert.fail()
    assert.ok(board.hang && !spot.lean && Math.abs(y + height - board.y) < MILLIMETRE && height <= board.clear + MILLIMETRE)
  }
})

test('negozio-3d, 6.2: cliccando un pezzo che pende o che è appeso si prende il suo ripiano', () => {
  for (const { slot, shelf, spot, x, y, z, size: [, depth, height] } of [...pieces('slanted-shelf'), ...pieces('pegboard-panel')]) {
    const { model } = furniture.get(slot) ?? assert.fail(), lean = spot.lean ?? 0, line = (spot.board?.z ?? 0) + (spot.board?.depth ?? 0) / 2 * Math.cos(lean)
    // il mezzo della faccia davanti dei pezzi in prima fila, guardato dall'alto e da davanti
    if (z + depth / 2 * Math.cos(lean) < line - 0.03) continue
    const face = { x, y: y + (height / 2) * Math.cos(lean) - (depth / 2) * Math.sin(lean), z: z + (depth / 2) * Math.cos(lean) + (height / 2) * Math.sin(lean) }
    const eye = { x: x + 0.4, y: face.y + 3, z: face.z + 5 }, part = eye.y / (eye.y - face.y)
    assert.equal(intoModel({ eye, ground: { x: eye.x + (face.x - eye.x) * part, z: eye.z + (face.z - eye.z) * part } }, model)?.shelf, shelf, `ripiano ${shelf}`)
  }
})

test('AS-89: un pezzo preso dal ripiano inclinato si raddrizza arrivando nella mano', () => {
  const loose = new Set<Loose>(), carried = new Carried({ carry: (one) => { loose.add(one); return one }, drop: (one) => { loose.delete(one) }, crateHigh: () => 0.3 })
  const [{ spot }] = pieces('slanted-shelf'), hand = { x: 0, y: 1, z: 0, turn: 0, scale: 1 }
  const hands = { crate: () => hand, piece: () => hand, basket: () => hand, stands: () => [0, 0] as const, faces: () => 0, body: () => [0, 100] as const }, leaning: number[] = []
  carried.take('rice', spot, 0, 9)
  for (const time of [0, 0.05, 0.1, 0.15, 0.2]) { carried.update(time, hands); leaning.push([...loose][0].lean ?? 0) }
  assert.ok(Math.abs(leaning[0] - LEAN) < 1e-6 && Math.abs(leaning[4]) < 1e-6 && leaning.every((one, i) => i === 0 || one < leaning[i - 1]), leaning.join(' '))
})
