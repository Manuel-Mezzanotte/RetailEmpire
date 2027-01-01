// Le sagome, disegnate (docs/tecnica/negozio-3d.md, 6.3 e 6.4): dove stanno, di che tinta sono, che cosa nascondono, quando se ne vanno.
// I numeri delle caselle sono scritti a mano: la casella (5, 5) del lotto va da x 52 a 53 e da z 70 a 71.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Mesh } from 'three'
import type { Cell, Edge, Facing } from '../../src/shared/basics'
import { lot } from '../../src/shared/basics'
import type { FurnitureLook } from '../../src/shared/frame'
import type { Snapshot } from '../../src/shared/snapshot'
import type { Held, Preview } from '../../src/shared/world'
import { RealShop } from '../../src/stand-in/world'
import { BUILDING_COLORS, Building } from '../../src/world/building'
import { Furniture } from '../../src/world/furniture'
import { Hand } from '../../src/world/hand'
import { InHand } from '../../src/world/in-hand'
import type { Mark, Marks } from '../../src/world/marks'
import { Wardrobe } from '../../src/world/materials'
import { Library } from '../../src/world/models'
import { Palette, ZONES } from '../../src/world/palette'
import { plainBuilding } from '../../src/world/plain'
import type { Verdict } from '../../src/world/placing'
import { judge } from '../../src/world/placing'
import { Playback } from '../../src/world/playback'
import { LEVELS } from '../../src/world/quality'
import { ShopCopy } from '../../src/world/shop-copy'
import type { Scene } from '../../src/world/stage'
import { newShop } from '../rules/shop'
import { diskModels } from './disk'
import { furniture, snapshot } from './shop'

/** Le tinte di una sagoma, come le conta lo shader. */
const GREEN = 0, RED = 1
const SHELF = 'wall-shelf-large', library = new Library(diskModels(), () => {})
await library.want({ furniture: [SHELF, 'wall-shelf-small', 'fridge-double-door'], building: true })

/** Un negozio con qualcosa dentro, e una mano. */
function workshop({ things = [], models = library, verdict = { why: null } }: { things?: readonly FurnitureLook[]; models?: Library; verdict?: Verdict } = {}) {
  const palette = new Palette(), wardrobe = new Wardrobe(LEVELS.high, palette), company = () => ({ main: '#00836b', second: '#f08019' }), needed: string[] = []
  const shop = new ShopCopy(snapshot({ furniture: things.map((now, slot) => ({ slot, now, icon: null })) })), hand = new Hand()
  const standing = new Furniture(models, palette, wardrobe, company), building = new Building(plainBuilding(), palette, wardrobe, () => ({ ...BUILDING_COLORS, band: '#00836b', trim: '#f08019' }))
  standing.between(shop.structure)
  for (const { slot, now } of shop.furniture.values()) standing.put(slot, now)
  standing.update(true, 0)
  building.show(shop.structure, 0)
  const inHand = new InHand(wardrobe, palette, standing, building, company, (model) => needed.push(model)), scene = { play: { shop }, hand, preview: null } as unknown as Scene
  const update = (floor = 0): boolean => inHand.update(scene, floor)
  /** Prende in mano una cosa e la porta in un posto. */
  const point = (what: Held | null, at: Cell | Edge | null, facing: Facing = 2, says = verdict): boolean => { hand.hold(null, facing); hand.hold(what, facing); hand.point(at); hand.judged(says); return update() }
  const trying = (preview: Preview | null): boolean => { scene.preview = preview; return update() }
  const marks = (): Mark[] => { const list: Mark[] = []; inHand.mark({ add: (mark: Mark) => list.push(mark) } as unknown as Marks); return list }
  return { palette, shop, hand, standing, building, inHand, needed, update, point, trying, marks }
}
const color = (mesh: Mesh): Mesh => mesh.parent?.children.at(-1) as Mesh
const ghosts = (group: { readonly children: readonly unknown[] }): Mesh => color(group.children[0] as Mesh)
/** Il rettangolo che una forma occupa visto dall'alto, al centimetro. */
function boxOf(mesh: Mesh): number[] {
  const at = mesh.geometry.getAttribute('position'), box = [Infinity, -Infinity, Infinity, -Infinity]
  for (let i = 0; i < at.count; i++) { box[0] = Math.min(box[0], at.getX(i)); box[1] = Math.max(box[1], at.getX(i)); box[2] = Math.min(box[2], at.getZ(i)); box[3] = Math.max(box[3], at.getZ(i)) }
  return box.map((value) => Math.round(value * 100) / 100)
}
/** Le tinte che ci sono in un gruppo di sagome. */
const looksIn = (mesh: Mesh): number[] => { const rows = mesh.geometry.getAttribute('aRows'); return [...new Set(Array.from({ length: rows.count }, (_, i) => rows.getY(i)))].sort() }
/** Quanti triangoli dei muri stanno in mezzo a un bordo in orizzontale, dalla colonna `col` alla `col` + `wide` del lotto. */
function trianglesAt(building: Building, col: number, row: number, wide = 1): number {
  const { geometry } = building.group.children[0] as Mesh, at = geometry.getAttribute('position'), index = geometry.getIndex()
  assert.ok(index)
  const { col: x, row: z } = lot(col, row), middle = (i: number, axis: 'getX' | 'getZ') => (at[axis](index.getX(i)) + at[axis](index.getX(i + 1)) + at[axis](index.getX(i + 2))) / 3
  let count = 0
  for (let i = 0; i < index.count; i += 3) if (middle(i, 'getX') > x - 0.99 && middle(i, 'getX') < x - 1.01 + wide && Math.abs(middle(i, 'getZ') - (z - 1)) < 0.3) count++
  return count
}

test('AS-101: la sagoma sta nelle caselle che l’arredo occupa, con il rettangolo sotto e la freccia davanti al suo fronte', () => {
  const { point, inHand, marks } = workshop(), round = (value: number) => Math.round(value * 1000) / 1000
  // largo due caselle e profondo una: verso sud e nord ne occupa due di fianco, verso est e ovest due in fila
  const boxes = { south: [52, 54, 70, 71], east: [52, 53, 70, 72] }
  for (const [facing, [left, right, top, bottom], arrow] of [[0, boxes.south, [53, 69.65]], [1, boxes.east, [53.35, 71]], [2, boxes.south, [53, 71.35]], [3, boxes.east, [51.65, 71]]] as const) {
    point({ model: SHELF }, lot(5, 5), facing)
    const mesh = ghosts(inHand.group), [x0, x1, z0, z1] = boxOf(mesh)
    assert.ok(mesh.visible)
    assert.ok(x0 >= left && x1 <= right && z0 >= top && z1 <= bottom, `${[x0, x1, z0, z1].join(' ')} verso ${facing}`)
    const [long, deep] = facing % 2 ? [z1 - z0, x1 - x0] : [x1 - x0, z1 - z0]
    assert.ok(long > 1.9 && deep > 0.4, 'lo scaffale è grande quanto è scritto')
    const [spot, tip] = marks()
    assert.deepEqual([spot.shape, spot.x, spot.z, spot.width, spot.length].map((value) => (typeof value === 'number' ? round(value) : value)), ['spot', (left + right) / 2, (top + bottom) / 2, right - left, bottom - top])
    assert.deepEqual([tip.shape, round(tip.x), round(tip.z)], ['arrow', ...arrow])
  }
})

test('negozio-3d, 6.3: la sagoma di un frigo ha anche i vetri delle porte', () => {
  const { point, inHand } = workshop(), model = library.furniture('fridge-double-door')
  assert.ok(model?.near.glass && model.near.opaque)
  point({ model: 'fridge-double-door' }, lot(5, 5))
  assert.equal(ghosts(inHand.group).geometry.getAttribute('position').count, (model.near.opaque.at.length + model.near.glass.at.length) / 3)
})

test('AS-101: è verde dove va bene e rossa dove no, e con lei il rettangolo e la freccia', () => {
  const { point, inHand, marks } = workshop()
  point({ model: SHELF }, lot(5, 5))
  assert.deepEqual([looksIn(ghosts(inHand.group)), marks().map(({ tint }) => tint)], [[GREEN], ['yes', 'yes']])
  point({ model: SHELF }, lot(5, 5), 2, { why: { code: 'placement.poor', price: 38_000, balance: 100 } } as unknown as Verdict)
  assert.deepEqual([looksIn(ghosts(inHand.group)), marks().map(({ tint }) => tint)], [[RED], ['no', 'no']])
  point(null, null)
  assert.equal(ghosts(inHand.group).visible, false)
  assert.deepEqual(marks(), [])
})

test('negozio-3d, 6.3: muovere una sagoma per il negozio non consuma niente, e se resta ferma non si rifà', () => {
  const { point, update, inHand } = workshop()
  // la tavolozza ha 2.048 righe: chi non rende le sue la finisce
  for (let i = 0; i < 2_100; i++) point({ model: SHELF }, lot(3 + (i % 5), 5))
  for (let i = 0; i < 600; i++) point({ piece: 'structure-window' }, { ...lot(3 + (i % 5), 12), side: 'north' })
  const mesh = ghosts(inHand.group), before = mesh.geometry
  assert.equal(update(), false)
  assert.equal(mesh.geometry, before)
})

test('CO-42: ciò che le regole hanno accettato resta disegnato finché non arriva la cosa vera, anche a mani vuote', () => {
  const { point, hand, update, inHand, marks } = workshop()
  point({ model: SHELF }, lot(5, 5))
  assert.ok(hand.ask())
  hand.answer({ ok: true, made: 9 } as Parameters<Hand['answer']>[0])
  point(null, null)
  assert.deepEqual([ghosts(inHand.group).visible, Math.round(boxOf(ghosts(inHand.group))[0]), marks().length], [true, 52, 2])
  hand.arrived({ at: 0, is: 'furniture', slot: 4, now: furniture(9, SHELF, 1, [5, 5, 2], { state: 'ghost' }) })
  update()
  assert.deepEqual([ghosts(inHand.group).visible, marks().length], [false, 0])
})

test('negozio-3d, 6.3: una sagoma ha i colori che l’arredo avrà: quelli del negozio, e quelli dipinti a mano se lo si sta spostando', () => {
  const model = 'fridge-double-door', painted = furniture(7, model, 1, [5, 5, 2], { paint: { panels: { color: 2, finish: 0 } } }), { point, inHand, palette } = workshop({ things: [painted] })
  const zones = library.furniture(model)?.zones.map(({ name }) => name) ?? []
  const color = (zone: string) => {
    const at = (ghosts(inHand.group).geometry.getAttribute('aRows').getX(0) * ZONES + zones.indexOf(zone)) * 4
    return [...(palette.colors.image.data as Uint8Array).subarray(at, at + 3)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
  }
  point({ model }, lot(8, 5))
  assert.deepEqual(['panels', 'bands', 'handles'].map(color), ['f4f5f2', '00836b', 'f08019'])
  point({ model, moving: 7 }, lot(8, 5))
  // il colore 2 è la sabbia
  assert.deepEqual(['panels', 'bands', 'handles'].map(color), ['e4c9a0', '00836b', 'f08019'])
})

test('negozio-3d, 6.3: sotto la sagoma di un pezzo di muro quello di prima sparisce, anche se è più largo; e torna quando ci si sposta', () => {
  const { point, building } = workshop(), edge = (col: number): Edge => ({ ...lot(col, 12), side: 'north' })
  const wall = trianglesAt(building, 5, 12), door = trianglesAt(building, 11, 12, 2)
  assert.ok(wall > 0 && door > 0)
  // il muro della colonna 5: quelli accanto restano
  assert.equal(point({ piece: 'structure-window' }, edge(5)), true, 'i muri sono cambiati: le ombre sono da rifare')
  assert.deepEqual([4, 5, 6].map((col) => trianglesAt(building, col, 12)), [wall, 0, wall])
  // la porta è larga due caselle, da 11 a 12: basta coprirne una
  point({ piece: 'structure-window' }, edge(12))
  assert.deepEqual([trianglesAt(building, 5, 12), trianglesAt(building, 11, 12, 2)], [wall, 0])
  // una vetrina larga due nasconde i due muri che copre
  point({ piece: 'structure-wall-with-large-window' }, edge(5))
  assert.deepEqual([4, 5, 6, 7].map((col) => trianglesAt(building, col, 12)), [wall, 0, 0, wall])
  assert.equal(point(null, null), true)
  assert.deepEqual([trianglesAt(building, 5, 12), trianglesAt(building, 6, 12), trianglesAt(building, 11, 12, 2)], [wall, wall, door])
  assert.equal(point({ model: SHELF }, lot(5, 5)), false, 'un arredo non tocca i muri')
})

test('AS-28: la sagoma di un pezzo di muro è un muro al suo posto, verde o rosso', () => {
  const { point, inHand } = workshop()
  // il muro a sud della sala sta sulla linea z 77 e cresce verso fuori di 16 cm; il telaio della finestra sporge di uno
  point({ piece: 'structure-window' }, { ...lot(5, 12), side: 'north' })
  assert.deepEqual(boxOf(ghosts(inHand.group)), [52, 53, 76.99, 77.17])
  assert.deepEqual(looksIn(ghosts(inHand.group)), [GREEN])
  // largo due: sta in mezzo ai suoi due bordi
  point({ piece: 'structure-wall-with-large-window' }, { ...lot(5, 12), side: 'north' })
  assert.deepEqual(boxOf(ghosts(inHand.group)), [52, 54, 76.99, 77.17])
  point({ piece: 'structure-window' }, { ...lot(5, 12), side: 'north' }, 2, { why: { code: 'placement.wallNeeded' } } as unknown as Verdict)
  assert.deepEqual(looksIn(ghosts(inHand.group)), [RED])
})

test('CO-21: di un lavoro sui muri si sa tutto prima del clic: quanto costa, quanto torna, quanti bordi prende e se chiude una via; verde se si può fare, rosso se no', () => {
  const { point, inHand } = workshop(), shop = new RealShop(newShop()), edge = (col: number, row = 12): Edge => ({ ...lot(col, row), side: 'north' })
  /** Punta un pezzo su un muro, con il giudizio delle regole vere: che cosa si legge, quanti bordi prende la sagoma, di che tinta è. */
  const aim = (piece: string, at: Edge, more: Partial<Snapshot> = {}): readonly unknown[] => {
    const { why, replaces, after } = judge(new Playback({ step: 0, pace: 1, ...shop.snapshot(), ...more }), { piece }, at)
    point({ piece }, at, 2, { why })
    const [left, right] = boxOf(ghosts(inHand.group))
    return [why, replaces, after, Math.round(right - left), looksIn(ghosts(inHand.group))]
  }
  // 1.500 € in cassa e una vetrata da 150 €: il muro pieno che c'è sotto non vale niente
  assert.deepEqual(aim('structure-window', edge(5)), [null, { pieces: ['structure-wall'], back: 0 }, 135_000, 1, [GREEN]])
  // finché si guarda e basta non è successo niente
  assert.equal(shop.snapshot().balance, 150_000)
  assert.ok(shop.apply({ do: 'wall.put', piece: 'structure-window', at: edge(5), cost: 15_000, value: 0 }).ok)
  // una finestra grande, 200 €, prende due bordi, e copre la vetrata, che ne fa tornare 120
  assert.deepEqual(aim('structure-wall-with-large-window', edge(5)), [null, { pieces: ['structure-window', 'structure-wall'], back: 12_000 }, 135_000 + 12_000 - 20_000, 2, [GREEN]])
  // con 50 € in cassa e i 120 che tornano ne mancano 30, e un saldo dopo non c'è
  const [short, , after, , red] = aim('structure-wall-with-large-window', edge(5), { balance: 5_000 })
  assert.deepEqual([short, after, red], [{ code: 'money.short', missing: 3_000 }, undefined, [RED]])
  // il portone murato: la merce non passa più
  const [closed, , , , still] = aim('structure-wall', edge(16, 7))
  assert.deepEqual([closed, still], [{ code: 'place.closesWay', to: 'dock', others: 0 }, [RED]])
})

test('SC-45: ciò che si demolirebbe è rosso, tutto intero anche se si indica la sua metà, e sotto non c’è più; con un no torna com’era', () => {
  const { trying, inHand, building } = workshop(), edge = (col: number): Edge => ({ ...lot(col, 12), side: 'north' }), wall = trianglesAt(building, 5, 12), door = trianglesAt(building, 11, 12, 2)
  assert.equal(trying({ remove: edge(12) }), true)
  // la porta va dalla colonna 11 alla 12
  assert.deepEqual(boxOf(ghosts(inHand.group)).slice(0, 2), [58, 60])
  assert.deepEqual(looksIn(ghosts(inHand.group)), [RED])
  assert.deepEqual([trianglesAt(building, 5, 12), trianglesAt(building, 11, 12, 2)], [wall, 0])
  assert.equal(trying(null), true)
  assert.deepEqual([trianglesAt(building, 11, 12, 2), inHand.group.visible && ghosts(inHand.group)?.visible], [door, false])
  // dove non c'è un muro non c'è niente da togliere, e provando una tinta nemmeno
  assert.equal(trying({ remove: { ...lot(5, 5), side: 'north' } }), false)
  assert.equal(trying({ spots: [{ floor: lot(5, 5) }], tint: 12 }), false)
})

test('TECNICA, 14: se il modello di ciò che si ha in mano deve ancora arrivare lo si chiede, e la sagoma compare appena c’è', async () => {
  const models = new Library(diskModels(), () => {}), { point, update, inHand, needed } = workshop({ models })
  point({ model: SHELF }, lot(5, 5))
  assert.deepEqual([needed, ghosts(inHand.group).visible], [[SHELF], false])
  await models.want({ furniture: [SHELF] })
  update()
  assert.equal(ghosts(inHand.group).visible, true)
})
