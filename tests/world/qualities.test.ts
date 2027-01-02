// Bassa, Media e Alta (capitolo 9, AS-135 e AS-136): che cosa cambia da una all'altra, e che cosa no. I numeri sono riscritti a mano da
// docs/tecnica/negozio-3d.md, 8; come si vede lo guarda qualities.game.ts.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { InstancedBufferGeometry, Mesh, Object3D } from 'three'
import type { FurnitureLook } from '../../src/shared/frame'
import { Furniture, companyOf } from '../../src/world/furniture'
import { Light } from '../../src/world/light'
import type { Mark, Marks } from '../../src/world/marks'
import { Wardrobe } from '../../src/world/materials'
import { Library } from '../../src/world/models'
import { Palette } from '../../src/world/palette'
import { LEVELS, seesNear } from '../../src/world/quality'
import { diskModels } from './disk'
import { runningShop } from './running'
import { furniture, startStructure } from './shop'

const { high, medium, low } = LEVELS, ALL = [high, medium, low]

test('AS-135: da Bassa a Media ad Alta crescono insieme le ombre, la distanza dei modelli dettagliati e la ricchezza degli effetti', () => {
  // le ombre: nessuna; 2048 punti, solo quando serve; 4096, a ogni fotogramma
  const shadows = ALL.map((level) => { const light = new Light(level); return [level.shadow, light.wantsShadow(), light.wantsShadow()] })
  assert.deepEqual(shadows, [[4096, true, true], [2048, true, false], [0, false, false]])
  // i modelli dettagliati si vedono fino a 34, 24 e 14 metri
  assert.deepEqual(ALL.map((level) => [13, 23, 33, 35].map((metres) => seesNear(level, metres, true))), [[true, true, true, false], [true, true, false, false], [true, false, false, false]])
  // gli effetti: riflessi della stanza e superfici lucide; solo lucide; né l'uno né l'altro. E quanto è fine un'etichetta
  assert.deepEqual(ALL.map(({ reflections, shiny, label }) => [reflections, shiny, label]), [[true, true, 256], [false, true, 128], [false, false, 128]])
})

test('AS-136, AS-E12: nelle tre qualità ci sono le stesse persone, negli stessi posti e con gli stessi gesti, la stessa merce e gli stessi arredi', async () => {
  /** Di ogni pezzo disegnato, quante copie se ne vedono. L'ombra della merce non si vede, e in Bassa non c'è. */
  const copies = (group: Object3D): number[] => group.children.filter(({ name }) => name !== 'shade').map((mesh) => (mesh.visible ? ((mesh as Mesh).geometry as InstancedBufferGeometry).instanceCount : 0))
  const [rich, ...others] = await Promise.all(ALL.map(async (level) => {
    const shop = await runningShop(20, undefined, level)
    shop.run(12)
    return { people: shop.cast.standing.map(({ row, x, z }) => [row, x, z]), bodies: copies(shop.cast.group), goods: copies(shop.goods.group), furniture: copies(shop.furniture.group), loose: shop.loose.size }
  }))
  assert.ok(rich.people.length > 3 && rich.goods.some((count) => count > 10), `${rich.people.length} persone`)
  for (const other of others) assert.deepEqual(other, rich)
})

test('AS-136: dove le ombre vere non ci sono, ogni arredo in piedi ne ha una morbida sotto, che gli esce intorno e si ferma ai muri; chi è appeso, piatto o in mano no', async () => {
  const library = new Library(diskModels(), () => {}), models = ['wall-shelf-large', 'gondola-small', 'fridge-single-door', 'sidewalk']
  await library.want({ furniture: models })
  const palette = new Palette(), all = new Furniture(library, palette, new Wardrobe(low, palette), () => companyOf({ main: 24, second: 25 }))
  all.between(startStructure())
  const under = (looks: readonly FurnitureLook[], floor = 0): number[][] => {
    const marks: Mark[] = []
    looks.forEach((look, i) => { all.put(i + 1, look) })
    all.mark({ add: (mark: Mark) => marks.push(mark) } as unknown as Marks, floor, 0.6)
    assert.ok(marks.every(({ shape, alpha }) => shape === 'shade' && alpha === 0.6))
    // il rettangolo che copre visto dall'alto: ovest, est, nord, sud
    const boxes = marks.map(({ x, z, width, length, turn = 0 }) => { const flat = Math.abs(Math.sin(turn)) < 0.5, [wide, deep] = flat ? [width, length] : [length, width]; return [x - wide / 2, x + wide / 2, z - deep / 2, z + deep / 2].map((side) => Math.round(side * 100) / 100) })
    looks.forEach((_, i) => { all.put(i + 1, null) })
    return boxes
  }
  // in mezzo alla sala esce di un quarto di metro da ogni parte: uno scaffale largo due caselle verso sud, e lo stesso verso est
  assert.deepEqual(under([furniture(1, 'wall-shelf-large', 1, [5, 5, 2])]), [[51.75, 54.25, 69.75, 71.25]])
  assert.deepEqual(under([furniture(1, 'wall-shelf-large', 1, [5, 5, 1])]), [[51.75, 53.25, 69.75, 72.25]])
  // nell'angolo a nord-ovest due lati hanno il muro: di là non passa. Verso sud, verso nord con le spalle libere, verso est
  assert.deepEqual(under([furniture(1, 'fridge-single-door', 1, [2, 2, 2])]), [[49, 50.25, 67, 68.25]])
  assert.deepEqual(under([furniture(1, 'fridge-single-door', 1, [2, 2, 1])]), [[49, 50.25, 67, 68.25]])
  const three = [furniture(1, 'gondola-small', 1, [6, 6, 0]), furniture(2, 'sidewalk', 1, [5, 14, 2]), furniture(3, 'fridge-single-door', 1, [9, 6, 2], { state: 'ghost' })]
  assert.equal(under(three).length, 1, 'il marciapiede è piatto, e ciò che è in viaggio non c’è ancora')
  assert.equal(under([furniture(3, 'fridge-single-door', 1, [9, 6, 2], { state: 'parcel' })]).length, 1)
  assert.deepEqual(under(three, 1), [], 'chi guarda un altro piano non la vede')
  all.put(1, three[0])
  all.hide(1, true)
  const held: Mark[] = []
  all.mark({ add: (mark: Mark) => held.push(mark) } as unknown as Marks, 0, 0.6)
  assert.deepEqual(held, [])
})
