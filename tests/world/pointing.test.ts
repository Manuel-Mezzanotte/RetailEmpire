// Che cosa si prende con il mouse (docs/tecnica/negozio-3d.md, 6.2; SC-35, SC-36, SC-38). Il confronto è con three.js, che cerca faccia per
// faccia nei modelli veri: il gioco non lo usa perché non conosce gli arredi fusi, ma qui dice la stessa cosa per un'altra strada.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BoxGeometry, BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import type { Object3D } from 'three'
import type { Cell, Facing } from '../../src/shared/basics'
import { lot } from '../../src/shared/basics'
import type { DockCrate, FurnitureLook, PersonLook, StructureLook } from '../../src/shared/frame'
import type { Snapshot } from '../../src/shared/snapshot'
import type { Thing } from '../../src/shared/world'
import { getFurniture, getGoods } from '../../src/catalog'
import { heightsFrom } from '../../src/world/building'
import { Camera } from '../../src/world/camera'
import type { Driving } from '../../src/world/driving'
import { drivingAfter } from '../../src/world/driving'
import { Furniture } from '../../src/world/furniture'
import { cellsOf, edgeKey, toGround } from '../../src/world/grid'
import { Wardrobe } from '../../src/world/materials'
import type { Model } from '../../src/world/model'
import { Library } from '../../src/world/models'
import { Palette } from '../../src/world/palette'
import { PARCEL, boxSpots } from '../../src/world/parcels'
import type { Around } from '../../src/world/pointing'
import { cellUnder, thingUnder } from '../../src/world/pointing'
import { Playback } from '../../src/world/playback'
import { LEVELS } from '../../src/world/quality'
import { Roof } from '../../src/world/roof'
import { signPlaces } from '../../src/world/shop-front'
import { buildSign } from '../../src/world/shop-sign'
import { stillShop } from '../../src/stand-in/world'
import { diskModels } from './disk'
import { furniture as piece, snapshot, startStructure } from './shop'
import { dice, wallBoxes } from './walls-by-hand'

const library = new Library(diskModels(), () => {}), plan = stillShop('full-plan')
await library.want({
  furniture: [...plan.furniture.map(({ now }) => now.model), 'parking-space', 'sidewalk', 'wall-shelf-small', 'wall-shelf-large', 'gondola-small', 'fridge-single-door', 'fridge-double-door', 'storage-rack-small', 'cold-storage-rack', 'checkout-compact'], building: true, vehicles: true,
  shapes: [PARCEL, ...plan.furniture.flatMap(({ now }) => now.shelves.flatMap(({ product }) => (product ? [`shapes/${getGoods(product).shape}`] : [])))],
})

const { near: truckForm } = library.vehicles?.pieces.get('truck') ?? assert.fail('manca il camion')
/**
 * Un negozio con questi arredi, guardato dalla telecamera del gioco in una finestra di 1280 per 800. `closed`: i pacchi si vedono come
 * scatole. `cast`: dove si vedono i corpi delle persone; senza, in mezzo alla loro casella.
 */
function shopOf(looks: readonly FurnitureLook[], more: Partial<Snapshot> = {}, { structure = startStructure(), wallsUp = false, closed = false, truck = null, cast = null, sign = { shape: null, spots: [], wide: 0 } }: { sign?: Around['front']['sign']; structure?: StructureLook; wallsUp?: boolean; closed?: boolean; truck?: Driving | null; cast?: Around['cast'] } = {}) {
  const palette = new Palette(), furniture = new Furniture(library, palette, new Wardrobe(LEVELS.high, palette), () => ({ main: '#00836b', second: '#f08019' })), camera = new Camera()
  furniture.between(structure)
  looks.forEach((look, slot) => furniture.put(slot, look))
  camera.resize(1280, 800)
  camera.setLot({ minX: 48, maxX: 72, minZ: 66, maxZ: 84 })
  const play = new Playback(snapshot({ structure, furniture: looks.map((now, slot) => ({ slot, now, icon: null })), ...more })), box = library.shape(PARCEL)
  const parcels: Around['parcels'] = { boxesOf: (slot) => (closed && looks[slot]?.state === 'parcel' ? { model: box, spots: boxSpots(looks[slot], (edge) => furniture.wallAt(edge)) } : null) }
  const around: Around = { play, furniture, parcels, building: { highAt: (side) => heightsFrom(camera.view.turn, wallsUp)[side] }, truck: { now: truck, model: { near: truckForm, boards: [] } }, cast, roof: { under: () => null }, front: { sign } }
  const gaze = (x: number, y: number) => ({ eye: camera.eye(), ground: camera.ground(x, y) ?? assert.fail('lì si vede il cielo') })
  return {
    camera, furniture, play, structure, around,
    /** Si guarda la casella (col, row) del lotto, da lontano `distance` metri e girati di `turn` gradi: 0 da sud, 90 da est. */
    look(col: number, row: number, distance = 13, turn = 0): void { camera.place({ x: lot(col, row).col - 0.5, z: lot(col, row).row - 0.5, distance, turn: (turn * Math.PI) / 180, floor: 0 }) },
    /** Che cosa si prende puntando un punto del negozio, in metri; e dove va chi ci fa un clic destro. */
    at: (x: number, y: number, z: number): Thing | null => { const on = camera.toScreen(x, y, z); return thingUnder(gaze(on.x, on.y), 0, around) },
    walk: (x: number, y: number, z: number): Cell | null => { const on = camera.toScreen(x, y, z); return cellUnder(gaze(on.x, on.y), 0, around) },
    under: (x: number, y: number): Thing | null => thingUnder(gaze(x, y), 0, around),
    gaze,
  }
}
/** Il camion fermo allo scarico, girato a nord e con le porte aperte. */
const PARKED = drivingAfter('comes', 1)
/** Un punto di un arredo, detto nelle sue misure, portato nel negozio. */
const pointOf = (shop: ReturnType<typeof shopOf>, slot: number, [x, y, z]: readonly [number, number, number]): [number, number, number] => {
  const at = shop.furniture.get(slot)?.at ?? assert.fail('l’arredo non c’è'), ground = toGround(at, x, z)
  return [ground.x, y, ground.z]
}
/** La cosa, senza dire su che ripiano. */
const whole = (thing: Thing | null): Thing | null => (thing && 'furniture' in thing ? { furniture: thing.furniture } : thing)
const modelOf = (shop: ReturnType<typeof shopOf>, slot: number): Model => shop.furniture.get(slot)?.model ?? assert.fail('l’arredo non c’è')

test('SC-36: si prende l’arredo o il camion che si vede, non quello che sta sul pavimento dietro: in tutta la pianta piena, da ogni lato e a ogni distanza', () => {
  const looks = plan.furniture.map(({ now }) => now).filter(({ model }) => !['parking-space', 'sidewalk'].includes(model)), shop = shopOf(looks, {}, { truck: PARKED })
  const material = new MeshBasicMaterial({ side: DoubleSide }), names = new Map<Object3D, string>(), all = new Group()
  const add = (mesh: Mesh, name: string, into: Group): void => { names.set(mesh, name); into.add(mesh) }
  looks.forEach((look, slot) => {
    const { at, model } = shop.furniture.get(slot) ?? assert.fail(), one = new Group()
    one.position.set(at.x, 0, at.z)
    one.rotation.y = at.turn
    for (const shape of [model.near.opaque, model.near.glass]) if (shape) {
      const geometry = new BufferGeometry()
      geometry.setAttribute('position', new BufferAttribute(shape.at, 3))
      geometry.setIndex(new BufferAttribute(shape.index, 1))
      add(new Mesh(geometry, material), `arredo ${look.id}`, one)
    }
    // un ripiano conta anche vuoto: l'aria fra un'asse e quella sopra è sua
    for (const { x, y, z, width, depth, clear } of model.boards) {
      const mesh = new Mesh(new BoxGeometry(width, clear, depth), material)
      mesh.position.set(x, y + clear / 2, z)
      add(mesh, `arredo ${look.id}`, one)
    }
    all.add(one)
  })
  const parked = new Group(), body = new BufferGeometry(), { at, index } = truckForm.opaque ?? assert.fail()
  parked.position.set(PARKED.x, 0, PARKED.z)
  parked.rotation.y = PARKED.turn
  body.setAttribute('position', new BufferAttribute(at, 3))
  body.setIndex(new BufferAttribute(index, 1))
  add(new Mesh(body, material), 'camion', parked)
  all.add(parked)
  const walls = new Group(), next = dice(23), rays = new Raycaster(), from = new Vector3(), way = new Vector3(), found = new Set<string>()
  for (const { edge, north, from: near, to, start } of wallBoxes(shop.structure)) {
    const mesh = new Mesh(new BoxGeometry(north ? 1 : to - near, 1, north ? to - near : 1), material)
    mesh.position.set(north ? start + 0.5 : (near + to) / 2, 0.5, north ? (near + to) / 2 : start + 0.5)
    add(mesh, edgeKey(edge), walls)
  }
  all.add(walls)
  let checked = 0, close = 0
  for (let i = 0; i < 900; i++) {
    shop.camera.place({ x: 50 + next() * 18, z: 67 + next() * 11, distance: 5 + next() * 30, turn: next() * Math.PI * 2, floor: 0 })
    // i muri sono alti come li vuole la vista da quel lato
    const heights = heightsFrom(shop.camera.view.turn, false)
    for (const wall of walls.children) {
      const edge = [...wallBoxes(shop.structure)][walls.children.indexOf(wall)], high = heights[(shop.furniture.wallAt(edge.edge) ?? assert.fail()).side]
      wall.scale.y = high
      wall.position.y = high / 2
    }
    all.updateMatrixWorld(true)
    const { eye, ground } = shop.gaze(next() * 1280, next() * 800)
    from.set(eye.x, eye.y, eye.z)
    way.set(ground.x - eye.x, -eye.y, ground.z - eye.z)
    rays.far = way.length()
    rays.set(from, way.normalize())
    const hits = rays.intersectObject(all, true), first = hits.at(0), then = hits.find(({ object }) => names.get(object) !== names.get(first?.object ?? object))
    // due cose alla stessa distanza, come due arredi che si toccano: vanno bene tutte e due
    if (first && then && then.distance - first.distance < 0.002) { close++; continue }
    const taken = thingUnder({ eye, ground }, 0, { play: shop.play, furniture: shop.furniture, parcels: { boxesOf: () => null }, building: { highAt: (side) => heights[side] }, truck: shop.around.truck, cast: null, roof: shop.around.roof, front: shop.around.front })
    const name = !taken || 'cell' in taken || 'dock' in taken ? undefined : 'truck' in taken ? 'camion' : 'furniture' in taken ? `arredo ${taken.furniture}` : 'wall' in taken ? edgeKey(taken.wall) : JSON.stringify(taken)
    // chi non incontra niente finisce per terra: se quella casella è di un arredo, è lui
    const below = looks.find(({ model, place }) => cellsOf(place, getFurniture(model)).some(({ col, row }) => col === Math.ceil(ground.x) && row === Math.ceil(ground.z)))
    assert.equal(name, first ? names.get(first.object) : below && `arredo ${below.id}`, `sguardo ${i}, da ${JSON.stringify(eye)} verso ${JSON.stringify(ground)}`)
    checked++
    if (name) found.add(name)
  }
  const pieces = [...found].filter((name) => name.startsWith('arredo')).length
  assert.ok(checked > 800 && close < 40 && pieces === looks.length && found.has('camion') && found.size - pieces > 25, `${checked} sguardi, ${close} incerti, ${pieces} arredi su ${looks.length}, ${found.size - pieces} muri`)
})

/** Da davanti, un po' di lato, da vicino e da lontano: le viste da cui si legge un ripiano. */
const VIEWS = [[-35, 8], [0, 13], [30, 13], [0, 28], [-20, 40]] as const

/** Gli arredi della fase 1 con i ripiani in vista. */
const SHELVED = ['wall-shelf-small', 'wall-shelf-large', 'gondola-small', 'fridge-single-door', 'fridge-double-door', 'storage-rack-small', 'cold-storage-rack'] as const

for (const model of SHELVED) test(`SC-36: cliccando un ripiano si prende quel ripiano, anche se è vuoto o dietro un vetro, e il bordo con il cartellino è suo: ${getFurniture(model).name.it}`, () => {
  for (const facing of [2, 1] as const satisfies readonly Facing[]) {
    const shop = shopOf([piece(40, model, 1, [6, 4, facing])]), { boards, prices } = modelOf(shop, 0)
    assert.ok(boards.length > 3 && prices.length === new Set(boards.map(({ shelf }) => shelf)).size)
    for (const [turn, distance] of VIEWS) for (const back of [false, true]) {
      const how = `girati di ${turn} a ${distance} metri`
      shop.look(6, 4, distance, turn + (facing === 1 ? 90 : 0) + (back ? 180 : 0))
      for (const { shelf, x, y, z, depth, clear } of boards.filter((board) => board.back === back)) {
        assert.deepEqual(shop.at(...pointOf(shop, 0, [x, y + clear * 0.3, back ? z - depth / 2 : z + depth / 2])), { furniture: 40, shelf }, `la merce davanti sul ripiano ${shelf}, ${how}`)
      }
      for (const { shelf, x, y, z } of prices.filter((price) => price.back === back)) assert.deepEqual(shop.at(...pointOf(shop, 0, [x, y, z])), { furniture: 40, shelf }, `il cartellino del ripiano ${shelf}, ${how}`)
    }
  }
})

test('SC-36: il fianco, la cima e lo schienale sono l’arredo, senza un ripiano; in una cassa le buste stanno dalla parte del cassiere', () => {
  // `top`: un punto della sua cima, sopra l'ultimo ripiano
  for (const [model, top] of [['wall-shelf-small', [0, 1.95, -0.47]], ['fridge-double-door', [0, 1.89, -0.4]]] as const) for (const facing of [2, 1] as const) {
    const shop = shopOf([piece(40, model, 1, [6, 4, facing])]), { boards, near } = modelOf(shop, 0), east = facing === 1
    shop.look(6, 4, 13, east ? 20 : 70)
    const side = Math.max(...Array.from(near.opaque?.at ?? []).filter((_, i) => i % 3 === 0))
    assert.deepEqual([shop.at(...pointOf(shop, 0, [east ? -side : side, 1, -0.3])), shop.at(...pointOf(shop, 0, top))], [{ furniture: 40 }, { furniture: 40 }])
    shop.look(6, 4, 13, east ? 270 : 180)
    for (const { x, y, clear } of boards) assert.deepEqual(shop.at(...pointOf(shop, 0, [x, y + clear / 2, -0.5])), { furniture: 40 })
  }
  const shop = shopOf([piece(40, 'checkout-compact', 1, [6, 4, 2])]), { boards: [{ x, y, z, depth }] } = modelOf(shop, 0)
  shop.look(6, 4, 13, 180)
  assert.deepEqual(shop.at(...pointOf(shop, 0, [x, y + 0.05, z - depth / 2])), { furniture: 40, shelf: 1 })
  shop.look(6, 4, 13)
  assert.deepEqual(shop.at(...pointOf(shop, 0, [0, 0.4, 0.45])), { furniture: 40 })
})

test('SC-36: un clic in cima all’arredo davanti prende quello, non quello dietro; e del secondo si prende la parte che spunta', () => {
  const shop = shopOf([piece(1, 'gondola-small', 1, [5, 8, 0]), piece(2, 'gondola-small', 2, [5, 5, 0])])
  shop.look(6, 7, 20)
  const top = 1.6, front = lot(5, 8).row - 0.5, behind = lot(5, 5).row - 0.5, x = lot(5, 8).col
  assert.deepEqual(whole(shop.at(x, top - 0.02, front)), { furniture: 1 })
  assert.deepEqual(whole(shop.at(x, 0.8, front + 0.48)), { furniture: 1 })
  assert.deepEqual(whole(shop.at(x, top - 0.02, behind)), { furniture: 2 })
  // con la vista più vicina l'occhio sta sopra l'arredo: se ne vede la cima in basso, e si prende anche quella
  shop.camera.place({ x, z: front - 2.7, distance: 4, turn: 0, floor: 0 })
  assert.ok(shop.camera.eye().z < front + 0.5 && shop.camera.toScreen(x, top - 0.02, front - 0.3).y < 800, 'la prova non guarda da sopra l’arredo')
  assert.deepEqual(whole(shop.at(x, top - 0.02, front - 0.3)), { furniture: 1 })
  shop.look(6, 7, 20)
  // fra le due si vede il pavimento
  assert.deepEqual(shop.at(x - 0.5, 0, front - 2.3), { cell: { col: 53, row: Math.floor(front - 2.3) + 1, floor: 0 } })
})

const PEOPLE: Partial<Snapshot> = (() => {
  const people: { who: number; person: PersonLook; holds: null; face: 'calm'; hurry: false }[] = [
    { who: 100, person: { id: 900, kind: 'customer', seed: 1, large: false } as unknown as PersonLook, holds: null, face: 'calm', hurry: false },
    { who: 101, person: { id: 901, kind: 'owner', seed: 2, large: false } as unknown as PersonLook, holds: null, face: 'calm', hurry: false },
  ]
  return { people }
})()
/** Il negozio con un cliente nella casella (7, 6) e il proprietario nella (10, 6). */
function withPeople(looks: readonly FurnitureLook[] = [], cast: Around['cast'] = null) {
  const shop = shopOf(looks, PEOPLE, { cast }), { motion, rows } = shop.play
  for (const [who, col] of [[100, 7], [101, 10]] as const) { const row = rows.get(who) ?? assert.fail('la persona non c’è'); motion.x[row] = lot(col, 6).col - 0.5; motion.z[row] = lot(col, 6).row - 0.5 }
  return { ...shop, x: lot(7, 6).col - 0.5, z: lot(7, 6).row - 0.5 }
}

test('SC-35: una persona si prende con comodo, in 64 centimetri da ogni lato la si guardi; il proprietario è il proprietario', () => {
  const shop = withPeople(), { x, z } = shop
  for (const turn of [0, 45, 120, 250]) for (const distance of [6, 28]) {
    shop.look(7, 6, distance, turn)
    const right = { x: Math.cos((turn * Math.PI) / 180), z: -Math.sin((turn * Math.PI) / 180) }
    for (const y of [0.2, 1, 1.7]) {
      assert.deepEqual([-0.3, 0, 0.3].map((away) => shop.at(x + right.x * away, y, z + right.z * away)), [{ person: 900 }, { person: 900 }, { person: 900 }], `a ${y} metri da terra, girati di ${turn} a ${distance} metri`)
      for (const away of [-0.45, 0.45]) assert.ok(!('person' in (shop.at(x + right.x * away, y, z + right.z * away) ?? {})), 'chi clicca accanto non prende la persona')
    }
  }
  shop.look(10, 6)
  assert.deepEqual(shop.at(lot(10, 6).col - 0.5, 1.2, lot(10, 6).row - 0.5), { owner: true })
})

test('SC-35: una persona si prende dove la si vede, anche mentre fa un passo verso lo scaffale', () => {
  const shop = withPeople([], { groundOf: () => [x + 0.4, z], together: (row) => [row] }), { x, z } = shop
  shop.look(7, 6)
  assert.deepEqual([0.1, 0.4, 0.7].map((away) => shop.at(x + away, 1, z)), [{ person: 900 }, { person: 900 }, { person: 900 }])
  assert.ok(!('person' in (shop.at(x - 0.2, 1, z) ?? {})), 'dove stava prima non c’è più nessuno')
})

test('AS-82: cliccare uno qualsiasi di una famiglia prende chi guida la spesa', () => {
  const shop = withPeople([], { groundOf: (row) => [row === 77 ? x - 1 : x, z], together: (row) => [row, 77] }), { x, z } = shop
  shop.look(7, 6)
  assert.deepEqual([-1, 0].map((away) => shop.at(x + away, 0.6, z)), [{ person: 900 }, { person: 900 }])
  assert.ok(!('person' in (shop.at(x - 2, 0.6, z) ?? {})))
})

test('negozio-3d, 6.2: chi sta dietro un arredo non si prende attraverso; chi ci sta davanti sì', () => {
  const shop = withPeople([piece(3, 'gondola-small', 1, [6, 7, 0]), piece(4, 'gondola-small', 2, [6, 5, 0])]), { x, z } = shop
  shop.look(7, 6, 20)
  // da sud: la gondola alla riga 7 gli copre le gambe, lui copre quella alla riga 5
  assert.deepEqual(whole(shop.at(x, 0.2, z)), { furniture: 3 })
  assert.deepEqual(shop.at(x, 1.7, z), { person: 900 })
  assert.deepEqual(shop.at(x, 1.2, z), { person: 900 })
})

test('SC-45: la parte bassa di un muro si prende, dal lato da cui la si guarda; sopra il taglio si prende ciò che c’è dietro', () => {
  const shop = shopOf([piece(5, 'wall-shelf-small', 1, [6, 11, 0])]), south = lot(6, 12).row - 1, x = lot(6, 12).col - 0.5
  shop.look(6, 11, 13)
  assert.deepEqual(shop.at(x, 0.4, south + 0.16), { wall: { ...lot(6, 12), side: 'north' }, side: 1 })
  // lo scaffale contro il muro a sud, visto da fuori: ne spunta la metà di sopra
  assert.deepEqual(shop.at(x, 1.9, south - 0.02), { furniture: 5 })
  // con i muri alti lo scaffale è nascosto
  const high = shopOf([piece(5, 'wall-shelf-small', 1, [6, 11, 0])], {}, { wallsUp: true })
  high.look(6, 11, 13)
  assert.deepEqual(high.at(x, 1.9, south - 0.02), { wall: { ...lot(6, 12), side: 'north' }, side: 1 })
})

test('negozio-3d, 6.2: lo scarico si prende dai suoi colli e dalle sue caselle', () => {
  const dock: (DockCrate | null)[] = [{ product: 'spaghetti', units: 20 } as DockCrate, null, null, null, null, null]
  const shop = shopOf([], { dock })
  shop.look(18, 9)
  const [cell] = shop.structure.dockCells
  // il collo è alto 36 centimetri: copre un po' della casella dietro; dove non c'è un collo, no
  const north = shop.structure.dockCells.filter(({ row }) => row === cell.row), [, empty] = north
  assert.deepEqual([cell, empty].map(({ col, row }) => shop.at(col - 0.5, 0, row - 1.1)), [{ dock: true }, { cell: { ...empty, row: empty.row - 1 } }])
  assert.deepEqual(shop.at(cell.col - 0.5, 0.3, cell.row - 0.5), { dock: true })
  assert.deepEqual(shop.at(cell.col + 1.2, 0, cell.row - 0.3), { dock: true })
})

test('ME-113: l’ultimo collo di buste ha un settimo posto allo scarico, che si prende come gli altri; senza il collo lì c’è solo asfalto', () => {
  const rice = { product: 'rice', units: 10 } as DockCrate, full = Array.from({ length: 6 }, () => rice), seventh = lot(20, 11), middle = [seventh.col - 0.5, 0.3, seventh.row - 0.5] as const
  const shown = (dock: readonly (DockCrate | null)[]): Thing | null => { const shop = shopOf([], { dock }); shop.look(18, 9); return shop.at(...middle) }
  assert.deepEqual(shown([...full, { product: 'paper-bags', units: 500 } as DockCrate]), { dock: true })
  // mentre lo riportano in mano il posto resta suo
  assert.deepEqual(shown([...full, null]), { dock: true })
  assert.equal('cell' in (shown(full) ?? {}), true)
})

test('SC-35: marciapiede e posti auto non si accendono: finché non hanno una scheda, dalla fase 2, lì c’è solo il pavimento', () => {
  const shop = shopOf([piece(6, 'parking-space', 1, [2, 14, 2]), piece(7, 'sidewalk', 1, [6, 13, 2]), piece(8, 'wall-shelf-small', 1, [7, 13, 2])])
  shop.look(4, 14)
  for (const cell of [lot(3, 16), lot(6, 13)]) assert.deepEqual(shop.at(cell.col - 0.5, 0, cell.row - 0.5), { cell })
  // davanti al piede di uno scaffale, invece, è ancora lo scaffale
  assert.deepEqual(shop.at(lot(7, 13).col - 0.5, 0, lot(7, 13).row - 0.02), { furniture: 8 })
})

test('negozio-3d, 6.4: di un pacco si prendono le scatole che si vedono, non l’arredo che ci sta dentro; di ciò che è in viaggio la sagoma', () => {
  const parcel = piece(8, 'wall-shelf-small', 1, [6, 6, 2], { state: 'parcel' }), top: [number, number, number] = [lot(6, 6).col - 0.5, 1.9, lot(6, 6).row - 0.9]
  const boxed = shopOf([parcel], {}, { closed: true }), open = shopOf([parcel]), coming = shopOf([{ ...parcel, state: 'ghost' }])
  for (const shop of [boxed, open, coming]) shop.look(6, 6, 13)
  // a 1,90 metri da terra c'è lo scaffale, ma sopra la scatola solo aria
  assert.ok('cell' in (boxed.at(...top) ?? {}))
  assert.deepEqual([open.at(...top), coming.at(...top)], [{ furniture: 8 }, { furniture: 8 }])
  assert.deepEqual(boxed.at(lot(6, 6).col - 0.5, 0.3, lot(6, 6).row - 0.06), { furniture: 8 })
  // uno largo due caselle arriva in due scatole, e in mezzo si vede ciò che sta dietro
  const two = shopOf([piece(9, 'wall-shelf-large', 1, [6, 6, 2], { state: 'parcel' })], {}, { closed: true }), between = lot(6, 6).col, back = lot(6, 6).row - 0.9
  two.look(6, 6, 13)
  assert.deepEqual([-0.5, 0, 0.5].map((away) => Object.keys(two.at(between + away, 0.2, back) ?? {})), [['furniture'], ['cell'], ['furniture']])
  // in un angolo fra due muri interni la scatola si stringe: da mezza larghezza di 45 centimetri a 41
  const inCorner = piece(9, 'wall-shelf-small', 1, [14, 7, 2], { state: 'parcel' }), corner = shopOf([inCorner], {}, { closed: true }), [spot] = boxSpots(inCorner, (edge) => corner.furniture.wallAt(edge))
  corner.look(14, 7, 8)
  assert.deepEqual([0.39, 0.43].map((away) => Object.keys(corner.at(spot.x + away, 0.05, spot.z + 0.3) ?? {})), [['furniture'], ['cell']])
  // un ripiano comincia a esserci quando è montato
  const { boards: [{ x, y, z, depth, clear }] } = modelOf(open, 0), shelf = pointOf(open, 0, [x, y + clear / 3, z + depth / 2])
  assert.deepEqual([open.at(...shelf), coming.at(...shelf)], [{ furniture: 8 }, { furniture: 8 }])
})

test('SC-38: un clic destro su uno scaffale in fondo, contro il muro, manda alla sua casella, e mai fuori dall’edificio', () => {
  const shop = withPeople([piece(9, 'wall-shelf-small', 1, [8, 2, 2]), piece(10, 'wall-shelf-large', 2, [2, 5, 1])]), x = lot(8, 2).col - 0.5, back = lot(8, 2).row - 1
  shop.look(7, 6, 28)
  for (const y of [0.3, 1, 1.9]) assert.deepEqual(shop.walk(x, y, back + 0.6), lot(8, 2), `a ${y} metri da terra`)
  // uno largo due caselle: quella più vicina a dove si è cliccato
  shop.look(7, 6, 28, 60)
  assert.deepEqual([shop.walk(lot(2, 5).col - 0.3, 1.2, lot(2, 5).row - 0.8), shop.walk(lot(2, 5).col - 0.3, 1.2, lot(2, 6).row - 0.2)], [lot(2, 5), lot(2, 6)])
  // il muro in fondo è alto: si va davanti a lui, dalla parte da cui lo si guarda
  shop.look(7, 6, 28)
  assert.deepEqual(shop.walk(lot(5, 2).col - 0.5, 2.5, back), lot(5, 2))
  // un muro tagliato non ferma: si va dove si vede il pavimento, e anche cliccando il muro si resta dentro
  for (const inside of [0.9, 0.3]) assert.deepEqual(shop.walk(lot(5, 11).col - 0.5, 0, lot(5, 11).row - inside), lot(5, 11))
  assert.ok('wall' in (shop.at(lot(5, 11).col - 0.5, 0, lot(5, 11).row - 0.3) ?? {}))
})

test('SC-38: chi cammina non ferma un clic destro, e fuori dal terreno non si va', () => {
  const shop = withPeople()
  shop.look(7, 6)
  assert.deepEqual(shop.at(shop.x, 0.05, shop.z), { person: 900 })
  assert.deepEqual(shop.walk(shop.x, 0, shop.z), lot(7, 6))
  // dietro di lui, dove il suo corpo copre il pavimento
  assert.deepEqual([shop.at(shop.x, 0, shop.z - 1), shop.walk(shop.x, 0, shop.z - 1)], [{ person: 900 }, lot(7, 5)])
  shop.camera.place({ x: 60, z: 90, distance: 28, turn: 0, floor: 0 })
  assert.deepEqual([shop.walk(60, 0, 95), shop.at(60, 0, 95)], [null, null])
})

test('SC-35, SC-36: il camion si prende da ogni lato, anche dentro il cassone aperto e mentre curva; chi gli sta davanti si prende prima di lui', () => {
  const shop = shopOf([], PEOPLE, { truck: PARKED }), { motion, rows } = shop.play, row = rows.get(100) ?? assert.fail('la persona non c’è')
  for (const turn of [0, 60, 120, 180, 240, 300]) for (const distance of [9, 28]) {
    shop.camera.place({ x: 70, z: 75.5, distance, turn: (turn * Math.PI) / 180, floor: 0 })
    assert.deepEqual(shop.at(70, 2.75, 75), { truck: true }, `il tetto, da ${distance} metri e girati di ${turn}`)
  }
  shop.camera.place({ x: 70, z: 77, distance: 9, turn: 0, floor: 0 })
  // in fondo al cassone, e il paraurti; ai lati c'è l'asfalto
  assert.deepEqual([shop.at(70, 1, 77), shop.at(70, 0.6, 78.6), shop.at(71.6, 0, 77.5)], [{ truck: true }, { truck: true }, { cell: { col: 72, row: 78, floor: 0 } }])
  motion.x[row] = 70
  motion.z[row] = 80
  assert.deepEqual([shop.at(70, 1, 80), shop.at(70, 2.2, 78)], [{ person: 900 }, { truck: true }])
  // mentre curva è girato: si prende il suo muso, e non la casella in cui sarebbe da fermo
  const bend = drivingAfter('comes', 0.62), turning = shopOf([], {}, { truck: bend }), nose = { x: bend.x + Math.sin(bend.turn) * 2.5, z: bend.z + Math.cos(bend.turn) * 2.5 }
  assert.ok(Math.abs(Math.sin(bend.turn)) > 0.2 && Math.abs(Math.cos(bend.turn)) > 0.2, 'sta curvando')
  turning.camera.place({ x: bend.x, z: bend.z, distance: 13, turn: 0.4, floor: 0 })
  assert.deepEqual([turning.at(nose.x, 2, nose.z), turning.at(70.5, 0, 73.5)], [{ truck: true }, { cell: { col: 71, row: 74, floor: 0 } }])
  // senza camion, o su un altro piano, c'è solo il pavimento
  const empty = shopOf([])
  empty.camera.place({ x: 70, z: 75.5, distance: 13, turn: 0, floor: 0 })
  assert.deepEqual(empty.at(70, 0, 75.5), { cell: { col: 71, row: 76, floor: 0 } })
  const over = shop.camera.toScreen(70, 2.75, 75)
  assert.equal('truck' in (thingUnder(shop.gaze(over.x, over.y), 1, shop.around) ?? {}), false)
})

test('SC-38: un clic destro sul camion manda accanto a lui, di fianco o dietro, e mai sotto o contro il muro davanti', () => {
  const shop = shopOf([], {}, { truck: PARKED }), row = (z: number): number => Math.floor(z) + 1
  let asked = 0
  for (const turn of [0, 45, 90, 135, 180, 225, 270, 315]) {
    shop.camera.place({ x: 70, z: 75.5, distance: 13, turn: (turn * Math.PI) / 180, floor: 0 })
    for (let z = 72.6; z < 78.6; z += 0.5) for (const x of [69.1, 69.6, 70.4, 70.9]) {
      if (!('truck' in (shop.at(x, 2.7, z) ?? {}))) continue
      const cell = shop.walk(x, 2.7, z) ?? assert.fail('non ci si può andare')
      asked++
      // il camion copre le colonne 70 e 71; dietro finisce nella riga 79
      const beside = (cell.col === 69 || cell.col === 72) && Math.abs(cell.row - row(z)) <= 1, behind = cell.row === 80 && (cell.col === 70 || cell.col === 71)
      assert.ok(beside || behind, `sul tetto in (${x}, ${z}), girati di ${turn}: ${JSON.stringify(cell)}`)
      // la cabina è più bassa del cassone: lì lo sguardo arriva più in là di dove si punta
      if (beside && z > 74.5) assert.equal(cell.col, x < 70 ? 69 : 72, `sul tetto in (${x}, ${z}), girati di ${turn}`)
    }
  }
  assert.ok(asked > 100, `${asked} clic`)
  // dal dietro: dentro il cassone aperto si va dietro al camion
  shop.camera.place({ x: 70, z: 77, distance: 9, turn: 0, floor: 0 })
  assert.deepEqual(shop.walk(70.3, 0.6, 78.6), { col: 71, row: 80, floor: 0 })
})

test('SC-64, SC-59: cliccando l’insegna si sceglie l’insegna, alta sopra la porta o abbassata con il muro; accanto no, e chi ci cammina va davanti al suo muro', async () => {
  await library.want({ sign: true })
  const { shape, wide } = buildSign(library.sign ?? assert.fail('manca sign.glb'), 'Via Roma', 0, () => 0), [place] = signPlaces(startStructure(), 0, wide)
  for (const [wallsUp, spot] of [[true, place.raised], [false, place.lowered]] as const) {
    const shop = shopOf([], {}, { wallsUp, sign: { shape, spots: [spot], wide } }), bare = shopOf([], {}, { wallsUp }), half = (wide * spot.size) / 2, high = 0.8 * spot.size, out = spot.z + 0.05 * spot.size, name = wallsUp ? 'alta' : 'bassa'
    for (const one of [shop, bare]) one.look(11, 13, 16, 20)
    for (const x of [-half + 0.05, 0, half - 0.05]) for (const y of [0.05, high - 0.05]) {
      const at = [spot.x + x, spot.y + y, out] as const
      assert.deepEqual(shop.at(...at), { sign: true }, `${name}, a ${x.toFixed(2)} e ${y.toFixed(2)}`)
      assert.deepEqual(shop.walk(...at), bare.walk(...at), `${name}: chi ci cammina`)
    }
    for (const [x, y] of [[-half - 0.1, high / 2], [half + 0.1, high / 2], [0, high + 0.12], [0, -0.1]]) assert.equal('sign' in (shop.at(spot.x + x, spot.y + y, out) ?? {}), false, `${name}, fuori: ${x.toFixed(2)} e ${y.toFixed(2)}`)
  }
  // da dentro, con il muro alto, in mezzo c'è il muro
  const inside = shopOf([], {}, { wallsUp: true, sign: { shape, spots: [place.raised], wide } })
  inside.look(11, 9, 12, 180)
  assert.equal('sign' in (inside.at(place.raised.x, place.raised.y + 0.2, place.raised.z) ?? {}), false)
  // un muro troppo corto: l'insegna abbassata non c'è
  const gone = shopOf([], {}, { sign: { shape, spots: [{ ...place.lowered, size: 0 }], wide } })
  gone.look(11, 13)
  assert.equal('sign' in (gone.at(place.lowered.x, place.lowered.y, place.lowered.z) ?? {}), false)
})

test('AS-56: a edificio chiuso ciò che sta sotto il tetto non si prende e non ci si va; ciò che sta fuori sì', () => {
  const looks = [piece(1, 'gondola-small', 1, [6, 6, 0]), piece(2, 'parking-space', 1, [5, 15, 0])], shop = shopOf(looks, {}, { wallsUp: true }), cell = lot(6, 6)
  const palette = new Palette(), roof = new Roof(palette, new Wardrobe(LEVELS.low, palette), () => ({ band: '#00836b' })), closed = { ...shop.around, roof }
  roof.show(startStructure(), 0)
  roof.update(true, 1)
  shop.look(6, 6, 20)
  const on = shop.camera.toScreen(cell.col - 0.5, 0.8, cell.row - 0.5), gaze = shop.gaze(on.x, on.y)
  assert.deepEqual(whole(thingUnder(gaze, 0, shop.around)), { furniture: 1 })
  assert.equal('cell' in (thingUnder(gaze, 0, closed) ?? {}), true, 'sul tetto è come sul negozio vuoto')
  assert.equal(cellUnder(gaze, 0, closed), null)
  shop.look(5, 15, 20)
  const out = shop.camera.toScreen(lot(5, 15).col - 0.5, 0, lot(5, 15).row - 0.5), there = shop.gaze(out.x, out.y)
  assert.deepEqual([thingUnder(there, 0, closed), cellUnder(there, 0, closed)], [thingUnder(there, 0, shop.around), cellUnder(there, 0, shop.around)])
  assert.ok(cellUnder(there, 0, closed))
})
