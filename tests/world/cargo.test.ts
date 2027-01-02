// I colli a bordo del camion (ME-35, AS-101; docs/tecnica/negozio-3d.md, 4.5), con il camion e le scatole veri: dove stanno nel cassone, chi
// scende e chi resta. Le misure sono riscritte a mano.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BufferAttribute, BufferGeometry, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { BUILT_PHASE, PRODUCTS } from '../../src/catalog'
import type { CatalogId } from '../../src/shared/basics'
import type { DockCrate } from '../../src/shared/frame'
import { Camera } from '../../src/world/camera'
import { Cargo, berths, restack } from '../../src/world/cargo'
import type { Driving } from '../../src/world/driving'
import { Goods, crateFor } from '../../src/world/goods'
import type { Layers } from '../../src/world/layers'
import { Wardrobe } from '../../src/world/materials'
import { Library } from '../../src/world/models'
import { Palette } from '../../src/world/palette'
import { LEVELS } from '../../src/world/quality'
import { Truck } from '../../src/world/truck'
import { diskModels } from './disk'

const library = new Library(diskModels(), (missing) => { throw new Error(`manca ${missing}`) })
await library.want({ vehicles: true, shapes: ['shapes/crate-small', 'shapes/crate-medium', 'shapes/crate-large'] })
/** Il piano del cassone, nelle misure del camion: 1,88 per 4,28, alto 1,80, a 86 centimetri da terra. Le porte stanno dietro. */
const FLOOR = 0.86, HIGH = 1.8, SIDE = 0.94, BACK = -2.98, FRONT = 1.3
const SIZES: Readonly<Record<string, readonly [width: number, depth: number, height: number]>> = { 'crate-small': [0.384, 0.284, 0.242], 'crate-medium': [0.444, 0.334, 0.302], 'crate-large': [0.524, 0.382, 0.382] }
const SOLD = PRODUCTS.filter(({ phase }) => phase <= BUILT_PHASE).map(({ id }) => id)
/** Tanti colli presi un po' a caso, sempre gli stessi per lo stesso `seed`. */
const some = (many: number, seed: number): CatalogId[] => Array.from({ length: many }, (_, i) => SOLD[(i * 7 + seed * 13 + ((i * seed) % 5)) % SOLD.length])
const crates = (products: readonly CatalogId[]): DockCrate[] => products.map((product) => ({ product, units: 5 }))
const PARKED: Driving = { x: 70, z: 75.5, turn: Math.PI, rolled: 0, steer: 0, open: 1 }

/** Il camion fermo allo scarico e la sua merce, senza scheda grafica. */
function parked(first: readonly CatalogId[]) {
  const palette = new Palette(), wardrobe = new Wardrobe(LEVELS.high, palette), labels = { texture: null } as unknown as Layers
  const goods = new Goods((key) => library.shape(key), palette, wardrobe, { packs: labels, crates: labels }, (product) => ({ main: '#ffffff', second: '#000000', layer: SOLD.indexOf(product) }), LEVELS.high)
  const { hold } = new Truck(library.vehicles, palette, wardrobe), cargo = new Cargo(goods, crates(first))
  return {
    goods, cargo, hold: hold ?? assert.fail('il camion non ha un piano per la merce'),
    frame(now: Driving | null, seconds = 0.02, calm = false): boolean { cargo.update({ now, hold }); return goods.update(true, seconds, calm) },
    /** Ciò che si vede: di quale prodotto, dove, e quanto è grande. */
    seen: () => (goods.group.children as Mesh[]).filter(({ visible }) => visible).flatMap(({ geometry }) => {
      const spot = geometry.getAttribute('aSpot'), size = geometry.getAttribute('aSize'), { instanceCount } = geometry as unknown as { instanceCount: number }
      return Array.from({ length: instanceCount }, (_, i) => ({ x: spot.getX(i), y: spot.getY(i), z: spot.getZ(i), scale: size.getY(i), product: SOLD[size.getW(i)] }))
    }),
  }
}
const { hold } = parked([])

test('ME-35: nel cassone i colli non si toccano, non escono e non restano sospesi, da uno a cento, e nemmeno mentre scendono uno alla volta', () => {
  for (let many = 1; many <= 100; many += many < 40 ? 1 : 12) {
    const all = some(many, many), sizes = all.map((product) => SIZES[crateFor(product)]), spots = berths(hold, sizes.map(([, , high]) => high), many)
    assert.equal(spots.length, many, `di ${many} colli se ne vedono ${spots.length}`)
    const boxes = spots.map(({ x, y, z, turn }, i) => {
      const [width, depth, high] = sizes[i], cos = Math.abs(Math.cos(turn)), sin = Math.abs(Math.sin(turn)), wide = (width * cos + depth * sin) / 2, deep = (width * sin + depth * cos) / 2
      return { left: x - wide, right: x + wide, back: z - deep, front: z + deep, low: y, top: y + high }
    })
    boxes.forEach((one, i) => {
      const why = `collo ${i + 1} di ${many}`
      assert.ok(one.left >= -SIDE && one.right <= SIDE && one.back >= BACK && one.front <= FRONT && one.low >= FLOOR - 1e-6 && one.top <= FLOOR + HIGH, `${why}: esce dal cassone ${JSON.stringify(one)}`)
      // ciò che lo regge è venuto prima di lui: chi scende per primo è l'ultimo, quindi sotto a chi resta c'è sempre qualcosa
      const holds = boxes.slice(0, i).some((under) => Math.abs(under.top - one.low) < 1e-4 && under.left < one.right && under.right > one.left && under.back < one.front && under.front > one.back)
      assert.ok(holds || Math.abs(one.low - FLOOR) < 1e-4, `${why}: è sospeso`)
      for (const other of boxes.slice(0, i)) {
        const apart = other.right <= one.left || other.left >= one.right || other.front <= one.back || other.back >= one.front || other.top <= one.low + 1e-4 || other.low >= one.top - 1e-4
        assert.ok(apart, `${why}: ne tocca un altro`)
      }
    })
  }
})

test('ME-35: ciò che resta a bordo si vede da dove guarda la telecamera: da vicino, dalla distanza normale e da tre lati', () => {
  const { at, index, data } = library.vehicles?.pieces.get('truck')?.near.opaque ?? assert.fail(), kept: number[] = []
  // il camion senza le due porte, che sono aperte
  for (let i = 0; i < index.length; i += 3) if (data[index[i] * 4 + 1] < 3) kept.push(index[i], index[i + 1], index[i + 2])
  const truck = new Mesh(new BufferGeometry().setAttribute('position', new BufferAttribute(at, 3)).setIndex(kept), new MeshBasicMaterial()), caster = new Raycaster()
  truck.position.set(PARKED.x, 0, PARKED.z)
  truck.rotation.y = PARKED.turn
  truck.updateMatrixWorld()
  for (const many of [1, 2, 3, 5, 11, 24, 36]) for (const [distance, turn] of [[8, 0.3], [28, 0], [28, 0.6], [28, -0.6]] as const) {
    const all = some(many, 3), camera = new Camera(), { frame, seen } = parked(all)
    camera.resize(1280, 720)
    camera.place({ x: PARKED.x, z: PARKED.z, distance, turn })
    frame(PARKED)
    const eye = camera.eye(), from = new Vector3(eye.x, eye.y, eye.z)
    const visible = seen().filter(({ x, y, z, product }) => {
      // il mezzo del bordo di sopra, dalla parte delle porte
      const [, depth, high] = SIZES[crateFor(product)], point = new Vector3(x, y + high, z + depth / 2), way = point.clone().sub(from), far = way.length()
      caster.set(from, way.normalize())
      return (caster.intersectObject(truck)[0]?.distance ?? Infinity) > far - 0.01
    })
    assert.ok(visible.length >= Math.min(many, 3), `di ${many} colli, da ${distance} metri e girati di ${turn}, se ne vedono ${visible.length}`)
  }
})

test('ME-35: i colli si vedono solo quando le porte sono aperte, ognuno del suo prodotto; chi apre il gioco mentre il camion aspetta li trova già lì', () => {
  const aboard: CatalogId[] = ['fresh-milk', 'fresh-milk', 'butter'], { frame, seen, cargo } = parked(aboard), names = (): string[] => seen().map(({ product }) => product).sort()
  frame(null)
  frame({ ...PARKED, x: 100, open: 0 })
  assert.deepEqual(names(), [], 'il camion è per strada, e i suoi colli sono già allo scarico')
  assert.ok(frame({ ...PARKED, open: 0.1 }), 'le ombre sono da rifare')
  assert.deepEqual(names(), [...aboard].sort())
  // sono interi, dietro, e il camion guarda a nord: le porte sono a sud
  for (const { x, z, scale } of seen()) assert.ok(scale === 1 && Math.abs(x - 70) < SIDE && z > 77 && z < 75.5 - BACK, `${x} ${z} ${scale}`)
  assert.equal(frame(PARKED), false, 'finché non cambia niente non c’è niente da rifare')
  // se n'è andato: al viaggio dopo ci sono solo quelli nuovi
  cargo.told([])
  frame(PARKED, 5)
  frame(null)
  cargo.told(crates(['yogurt']))
  frame(PARKED)
  assert.deepEqual(names(), ['yogurt'])
  // senza il camion i suoi colli non restano per aria
  frame(null)
  assert.deepEqual(names(), [])
})

test('AS-101: i colli lasciano il cassone allo stesso passo con cui compaiono a terra, dall’ultimo in cima; con «riduci movimento» subito (AS-107)', () => {
  const order = some(6, 2), cells = order.map((_, i) => ({ col: 66 + (i % 3), row: 20 + i, floor: 0 }))
  for (const calm of [false, true]) {
    const { frame, seen, cargo, goods } = parked(order), inTruck = () => seen().filter(({ z }) => z > 70), onGround = () => seen().filter(({ z }) => z < 70)
    frame(PARKED)
    goods.dock(crates(order), cells, true)
    cargo.told([])
    let shadows = 0
    for (let passed = 0; passed < 1.6; passed += 0.02) {
      if (frame(PARKED, 0.02, calm)) shadows++
      // chi non è ancora comparso a terra è ancora intero a bordo, e chi è intero a terra a bordo non c'è più
      const waiting = 6 - onGround().length, whole = onGround().filter(({ scale }) => scale === 1).length
      assert.ok(inTruck().filter(({ scale }) => scale === 1).length <= waiting + 1 && inTruck().length <= 6 - whole, `dopo ${passed.toFixed(2)} secondi: ${inTruck().length} a bordo, ${onGround().length} a terra`)
      assert.ok(inTruck().filter(({ scale }) => scale === 1).length >= waiting, `dopo ${passed.toFixed(2)} secondi qualcuno non è né a bordo né a terra`)
      // erano tre sotto e tre sopra: scesi i primi tre, resta lo strato di sotto
      if (whole === 3) assert.deepEqual(inTruck().map(({ y }) => Math.round(y * 100)), [86, 86, 86])
      if (calm) assert.deepEqual([inTruck().length, whole], [0, 6])
    }
    assert.deepEqual([inTruck().length, onGround().length], [0, 6])
    assert.ok(shadows <= 14, `le ombre si rifanno a ogni fotogramma: ${shadows}`)
  }
})

test('ME-35: chi resta a bordo non cambia posto, se non per prendere quello di chi scende da sotto; e scende proprio ciò che le regole non dicono più', () => {
  const count = (all: readonly CatalogId[]): Record<string, number> => Object.fromEntries([...new Set(all)].sort().map((product) => [product, all.filter((one) => one === product).length]))
  // alla partenza: il primo che scende è l'ultimo
  assert.deepEqual(restack([], crates(['spaghetti', 'rice', 'butter'])), { all: ['butter', 'rice', 'spaghetti'], stay: 3 })
  assert.deepEqual(restack(['butter', 'rice', 'spaghetti'], crates(['butter'])), { all: ['butter', 'rice', 'spaghetti'], stay: 1 })
  // resta quello in cima: scende al posto di uno di quelli sotto, e gli altri non si toccano
  assert.deepEqual(restack(['butter', 'rice', 'salt', 'spaghetti'], crates(['spaghetti', 'butter'])), { all: ['butter', 'spaghetti', 'rice', 'salt'], stay: 2 })
  // mentre aspetta gliene arrivano altri
  assert.deepEqual(restack(['butter'], crates(['butter', 'rice'])), { all: ['butter', 'rice'], stay: 2 })
  for (let seed = 1; seed < 60; seed++) {
    const before = some(3 + (seed % 20), seed), left = before.filter((_, i) => (i * seed) % 3 === 0), { all, stay } = restack(before, crates(left))
    assert.deepEqual([count(all), count(all.slice(0, stay))], [count(before), count(left)], `${seed}: ${before.join()} → ${left.join()}`)
    // si muovono solo quelli che erano più su di quanti ne restano
    const goes = count(all.slice(stay))
    before.slice(0, stay).forEach((product, i) => { if (!goes[product]) assert.equal(all[i], product, `${seed}: il collo ${i} si è mosso senza motivo`) })
  }
})
