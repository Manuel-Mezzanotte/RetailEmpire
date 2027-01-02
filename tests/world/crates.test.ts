// I colli dove si vedono fermi: nei moduli del magazzino, allo scarico, e mentre scendono dal camion; e la pila delle buste alla cassa
// (docs/tecnica/negozio-3d.md, 4.2 e 4.5; docs/tecnica/modelli.md, 7). Con gli arredi e le scatole veri. I numeri sono riscritti a mano.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Mesh } from 'three'
import { FURNITURE, PRODUCTS, SHAPES, SUPPLIES, getFurniture } from '../../src/catalog'
import { misfitOf } from '../../src/catalog/fits'
import type { FurnitureModel, GoodsModel } from '../../src/shared/catalog'
import type { DockCrate } from '../../src/shared/frame'
import { Goods, crateFor } from '../../src/world/goods'
import { Landing } from '../../src/world/landing'
import type { Layers } from '../../src/world/layers'
import { Wardrobe } from '../../src/world/materials'
import type { Model } from '../../src/world/model'
import { Library } from '../../src/world/models'
import { Palette } from '../../src/world/palette'
import { LEVELS } from '../../src/world/quality'
import { shelveCrates } from '../../src/world/shelving'
import { diskModels } from './disk'

const CRATES = ['shapes/crate-small', 'shapes/crate-medium', 'shapes/crate-large'], RACKS = ['storage-rack-small', 'cold-storage-rack']
const library = new Library(diskModels(), (missing) => { throw new Error(`manca ${missing}`) })
await library.want({ furniture: [...RACKS, 'checkout-compact'], shapes: [...CRATES, 'shapes/shape-bag-bundle'] })
const modelOf = (id: string): Model => library.furniture(id) ?? assert.fail(id)

/** Le misure di una scatola: larghezza, profondità, altezza. */
const SIZES: Readonly<Record<string, readonly [width: number, depth: number, height: number]>> = {
  'crate-small': [0.38, 0.28, 0.24], 'crate-medium': [0.44, 0.33, 0.3], 'crate-large': [0.52, 0.38, 0.38],
}
const near = (a: number, b: number, away = 0.001): boolean => Math.abs(a - b) <= away
const everything: readonly GoodsModel[] = [...PRODUCTS, ...SUPPLIES]
/** Ciò che un modulo può tenere, di tutte le fasi: la scatola degli ingombranti è un'altra (AS-147). */
const storedIn = (rack: FurnitureModel): readonly GoodsModel[] => everything.filter((goods) => {
  const shape = SHAPES.find(({ id }) => id === goods.shape) ?? assert.fail(goods.shape)
  return misfitOf(rack, goods, shape) === null && !('carried' in goods && goods.carried === 'bulky')
})

/** Un negozio in cui c'è solo la merce. Tutto sta fermo in mezzo, girato verso sud: i posti sono quelli del modello. */
function trial() {
  const palette = new Palette(), labels = { texture: null } as unknown as Layers
  const goods = new Goods((key) => library.shape(key), palette, new Wardrobe(LEVELS.high, palette), { packs: labels, crates: labels }, (product, crate) => ({ main: '#ffffff', second: '#000000', layer: everything.findIndex(({ id }) => id === product) + (crate ? 1000 : 0) }), LEVELS.high)
  const at = { x: 0, z: 0, turn: 0, width: 1, depth: 1 }
  return {
    goods,
    put(model: string, shelf: number, product: string, units: number, arrives = false): void { goods.put(1, shelf, at, modelOf(model), product, units, getFurniture(model), arrives) },
    /** Tutto ciò che si vede adesso, copia per copia. */
    seen() {
      return (goods.group.children as Mesh[]).filter(({ visible }) => visible).flatMap(({ geometry }) => {
        const spot = geometry.getAttribute('aSpot'), size = geometry.getAttribute('aSize'), { instanceCount } = geometry as unknown as { instanceCount: number }
        return Array.from({ length: instanceCount }, (_, i) => ({ x: spot.getX(i), y: spot.getY(i), z: spot.getZ(i), turn: spot.getW(i), scale: size.getY(i), label: size.getW(i) }))
      })
    },
  }
}

test('AS-38: il collo è una di tre scatole, secondo quanto ingombra tutto: piccola fino a 10, media fino a 20, grande oltre', () => {
  const contents = everything.map((goods) => [crateFor(goods.id), (goods.size * goods.crate) / 100] as const)
  for (const [crate, size] of contents) assert.equal(crate, size <= 10 ? 'crate-small' : size <= 20 ? 'crate-medium' : 'crate-large')
  assert.equal(new Set(contents.map(([crate]) => crate)).size, 3)
  assert.deepEqual([crateFor('rice'), crateFor('spaghetti'), crateFor('fresh-milk'), crateFor('paper-bags')], ['crate-small', 'crate-medium', 'crate-large', 'crate-small'])
})

test('AS-38: l’etichetta del prodotto sta su due lati del collo, davanti e dietro, intera e per il verso giusto', () => {
  for (const key of CRATES) for (const form of ['near', 'far'] as const) {
    const { opaque } = library.shape(key)[form] ?? assert.fail(key), sides = new Map<number, { left: number; right: number; low: number; high: number }>()
    assert.ok(opaque?.label, `${key} ${form}`)
    const zone = library.shape(key).zones.findIndex(({ name }) => name === 'label')
    for (let i = 0; i < opaque.at.length / 3; i++) {
      if (opaque.data[i * 4] !== zone) continue
      const way = Math.round(opaque.normals[i * 4 + 2] / 127), across = way * opaque.at[i * 3], side = sides.get(way) ?? { left: 1, right: 0, low: 1, high: 0 }
      // da sinistra a destra e dal basso in alto, visto da chi ha quel lato davanti
      const u = opaque.label[i * 2], v = opaque.label[i * 2 + 1]
      assert.ok(Math.abs(across) < 0.001 || Math.sign(across) === Math.sign(u - 0.5) || Math.abs(u - 0.5) < 0.02, `${key} ${form}: l'etichetta è al contrario`)
      sides.set(way, { left: Math.min(side.left, u), right: Math.max(side.right, u), low: Math.min(side.low, v), high: Math.max(side.high, v) })
    }
    assert.deepEqual([...sides.keys()].sort(), [-1, 1], `${key} ${form}`)
    for (const { left, right, low, high } of sides.values()) assert.ok(left < 0.02 && right > 0.98 && low < 0.02 && high > 0.98, `${key} ${form}: l'etichetta è tagliata`)
  }
})

test('AS-38: in magazzino si vede una scatola per ogni collo o parte di collo, con l’etichetta del suo prodotto', () => {
  const { goods, put, seen } = trial(), rice = everything.findIndex(({ id }) => id === 'rice')
  // il riso viene in colli da 10, e un modulo ne tiene 100
  for (const [units, crates] of [[0, 0], [1, 1], [10, 1], [11, 2], [99, 10], [100, 10]]) {
    put('storage-rack-small', 1, 'rice', units)
    goods.update(true)
    assert.equal(seen().length, crates, `${units} pezzi`)
    assert.ok(seen().every(({ label }) => label === rice + 1000), 'l’etichetta è quella del collo')
  }
  // le buste di carta in magazzino sono un prodotto come gli altri (ME-111): 250 buste in colli da 100
  put('storage-rack-small', 1, 'paper-bags', 250)
  goods.update(true)
  assert.equal(seen().length, 3)
})

test('modelli, 7: in un modulo ci stanno tutti i suoi colli, uno per uno, grandi come in mano o al massimo a tre quarti', () => {
  let whole = 0, all = 0
  for (const id of RACKS) {
    const rack = getFurniture(id), model = modelOf(id)
    for (const goods of storedIn(rack)) for (const shelf of [1, 2]) {
      const boards = model.boards.filter((board) => board.shelf === shelf), [width, depth, height] = SIZES[crateFor(goods.id)]
      // un modulo tiene cento unità d'ingombro
      const crates = Math.ceil(Math.floor(10_000 / goods.size) / goods.crate), { count, scale, spots } = shelveCrates(boards, { width, depth, height }, crates)
      const what = `${id}, ${goods.id}: ${crates} colli a ${scale.toFixed(3)}`
      assert.equal(count, crates, what)
      assert.ok(scale <= 1 && scale >= 0.75, what)
      if (id === 'storage-rack-small' && shelf === 1) { all++; if (scale === 1) whole++ }
      const boxes = Array.from({ length: count }, (_, i) => {
        const [x, y, z, turn] = spots.subarray(i * 4, i * 4 + 4), cos = Math.abs(Math.cos(turn)), sin = Math.abs(Math.sin(turn))
        const wide = (width * cos + depth * sin) * scale, deep = (depth * cos + width * sin) * scale
        return { x0: x - wide / 2, x1: x + wide / 2, y0: y, y1: y + height * scale, z0: z - deep / 2, z1: z + deep / 2 }
      })
      for (const [i, one] of boxes.entries()) {
        const board = boards.find(({ y, clear }) => one.y0 >= y - 0.001 && one.y1 <= y + clear + 0.001) ?? assert.fail(`${what}: il collo ${i} non sta sopra nessun piano`)
        // un collo un po' storto può sporgere dal piano di mezzo centimetro
        assert.ok(Math.abs((one.x0 + one.x1) / 2 - board.x) + (one.x1 - one.x0) / 2 <= board.width / 2 + 0.006, `${what}: il collo ${i} esce di lato`)
        assert.ok(Math.abs((one.z0 + one.z1) / 2 - board.z) + (one.z1 - one.z0) / 2 <= board.depth / 2 + 0.007, `${what}: il collo ${i} esce davanti o dietro`)
        for (const other of boxes.slice(i + 1)) {
          const into = Math.min(one.x1 - other.x0, other.x1 - one.x0, one.y1 - other.y0, other.y1 - one.y0, one.z1 - other.z0, other.z1 - one.z0)
          assert.ok(into <= 0.0001, `${what}: due colli entrano uno nell'altro di ${(into * 1000).toFixed(1)} mm`)
        }
      }
    }
  }
  assert.ok(whole > all / 2, 'più di metà dei prodotti ha i colli a grandezza vera')
})

test('modelli, 7: si riempie prima il piano più alto, dal davanti; e così chi prende comincia dal basso, da dietro', () => {
  const model = modelOf('storage-rack-small'), boards = model.boards.filter(({ shelf }) => shelf === 1), [width, depth, height] = SIZES['crate-small']
  const { count, spots, scale } = shelveCrates(boards, { width, depth, height }, 10), at = Array.from({ length: count }, (_, i) => ({ x: spots[i * 4], y: spots[i * 4 + 1], z: spots[i * 4 + 2] }))
  assert.equal(scale, 1)
  // due per fila, tre file: sei in alto e quattro sotto
  assert.deepEqual(at.map(({ y }) => (near(y, 1.5985) ? 'alto' : near(y, 1.109) ? 'basso' : String(y))), [...Array<string>(6).fill('alto'), ...Array<string>(4).fill('basso')])
  assert.deepEqual(at.map(({ z }) => Math.round((0.339 - z) / 0.3)), [0, 0, 1, 1, 2, 2, 0, 0, 1, 1])
  // la prima fila arriva fin sul bordo, e i due colli si dividono il piano
  assert.ok(near(at[0].z + depth / 2, 0.012 + 0.934 / 2) && near(Math.abs(at[0].x), 0.225) && near(at[0].x, -at[1].x))
})

test('modelli, 7: i due moduli del 118 stanno uno sopra l’altro, quelli del 124 uno accanto all’altro', () => {
  const placesOf = (id: string, product: string): { x: number; y: number }[][] => [1, 2].map((shelf) => {
    const { goods, put, seen } = trial()
    put(id, shelf, product, 1000)
    goods.update(true)
    return seen()
  })
  const [above, below] = placesOf('storage-rack-small', 'rice'), [left, right] = placesOf('cold-storage-rack', 'butter')
  assert.ok(above.every(({ y }) => y > 1) && below.every(({ y }) => y < 1), '118')
  assert.ok(left.every(({ x }) => x < 0) && right.every(({ x }) => x > 0) && new Set(left.map(({ y }) => y)).size === 3, '124')
})

test('negozio-3d, 6.3: il contorno di uno scaffale del magazzino gira intorno ai suoi colli', () => {
  const { goods, put } = trial(), model = modelOf('storage-rack-small')
  put('storage-rack-small', 1, 'rice', 85)
  // nove colli piccoli: sei sul piano alto, tre su quello sotto
  const [above, below, ...others] = goods.volumesOn(1, model)
  assert.equal(others.length, 0)
  assert.ok(near(above.at[1], 1.5985) && near(below.at[1], 1.109) && near(above.size[1], 0.24) && near(below.size[1], 0.24))
  // due colli da 38 centimetri si dividono 90 centimetri: i loro mezzi distano 45
  assert.ok(near(above.size[0], 0.83) && near(above.size[2], 0.28 * 3 + 0.02 * 2) && near(below.size[2], 0.28 * 2 + 0.02))
  assert.equal(goods.shownOn(1, 2), 'rice 9,')
})

test('AS-38 e ME-43: allo scarico c’è un collo per posto, a terra in mezzo alla sua casella; se lo si porta via resta il posto vuoto', () => {
  const { goods, seen } = trial(), cells = [17, 18, 19].map((col) => ({ col, row: 9, floor: 0 })), rice: DockCrate = { product: 'rice', units: 3 }, milk: DockCrate = { product: 'fresh-milk', units: 24 }
  goods.dock([rice, null, milk], cells)
  assert.ok(goods.update(true), 'le ombre sono da rifare')
  const places = (): number[] => seen().map(({ x, y, z, scale }) => { assert.ok(near(y, 0) && near(z, 8.5) && scale === 1); return x }).sort((a, b) => a - b)
  assert.deepEqual(places(), [16.5, 18.5])
  assert.equal(goods.update(true), false)
  goods.dock([null, null, milk], cells)
  assert.ok(goods.update(true))
  assert.deepEqual(places(), [18.5])
  // allo stesso posto può arrivare un altro prodotto, con un'altra scatola
  goods.dock([null, null, rice], cells)
  goods.update(true)
  assert.deepEqual([places(), seen()[0].label], [[18.5], everything.findIndex(({ id }) => id === 'rice') + 1000])
})

test('AS-149: dieci mazzetti quando la cassa è piena, uno in meno ogni 50 buste, l’ultimo finché ce n’è una, poi niente', () => {
  const { goods, put, seen } = trial()
  const bundles = [500, 451, 450, 401, 400, 250, 51, 50, 1, 0].map((units) => { put('checkout-compact', 1, 'paper-bags', units); goods.update(true); return seen().length })
  assert.deepEqual(bundles, [10, 10, 9, 9, 8, 5, 2, 1, 1, 0])
})

test('AS-149: è una pila sola, che cala dall’alto e sta tutta nel suo posto', () => {
  const { goods, put, seen } = trial(), board = modelOf('checkout-compact').boards[0]
  put('checkout-compact', 1, 'paper-bags', 500)
  goods.update(true)
  const pile = seen().sort((a, b) => a.y - b.y), [{ scale }] = pile, high = 0.03 * scale
  // grande come in mano, meno il centesimo che serve per non uscire dal posto anche quando è un po' storto
  assert.ok(scale > 0.98 && scale <= 1, String(scale))
  for (const [i, { x, y, z, turn }] of pile.entries()) {
    assert.ok(near(x, board.x) && near(z, board.z) && near(y, board.y + i * high, 0.0001), `mazzetto ${i + 1}`)
    const crooked = Math.abs(turn - Math.PI), wide = (0.32 * Math.cos(crooked) + 0.2 * Math.sin(crooked)) * scale, deep = (0.2 * Math.cos(crooked) + 0.32 * Math.sin(crooked)) * scale
    assert.ok(crooked < 0.1 && wide <= board.width && deep <= board.depth, `mazzetto ${i + 1}: esce dal suo posto`)
  }
  assert.ok(10 * high <= board.clear)
  put('checkout-compact', 1, 'paper-bags', 120)
  goods.update(true)
  assert.deepEqual(seen().map(({ y }) => y).sort(), pile.slice(0, 3).map(({ y }) => y).sort())
})

/** Quante scatole intere, quante stanno ancora crescendo, e quante non si vedono ancora. */
const stages = (sizes: readonly number[], of: number): readonly number[] => [sizes.filter((size) => size > 0.999).length, sizes.filter((size) => size <= 0.999).length, of - sizes.length]

test('AS-101: i colli di una consegna compaiono uno dopo l’altro, nei moduli e poi allo scarico, e in un secondo e mezzo ci sono tutti', () => {
  const { goods, put, seen } = trial(), sizes = (): number[] => seen().map(({ scale }) => scale)
  put('storage-rack-small', 1, 'rice', 20)
  goods.update(true)
  // ne arrivano altri 3 nel modulo e 2 allo scarico; i due che c'erano già restano com'erano
  put('storage-rack-small', 1, 'rice', 50, true)
  goods.dock([{ product: 'rice', units: 10 }, { product: 'rice', units: 10 }], [{ col: 1, row: 30, floor: 0 }, { col: 2, row: 30, floor: 0 }], true)
  goods.update(true, 0.05)
  assert.deepEqual(stages(sizes(), 7), [2, 1, 4])
  goods.update(true, 0.15)
  assert.deepEqual(stages(sizes(), 7), [2, 2, 3])
  // a gioco fermo restano dove sono
  goods.update(true, 0)
  assert.deepEqual(stages(sizes(), 7), [2, 2, 3])
  // prima il modulo, poi lo scarico: è l'ordine in cui lo dicono le regole
  assert.ok(seen().every(({ z }) => z < 10))
  let whole = 2, shadows = 0
  for (let passed = 0.2; passed < 1.5; passed += 0.02) {
    if (goods.update(true, 0.02)) shadows++
    const now = stages(sizes(), 7)[0]
    assert.ok(now >= whole, 'chi è cresciuto non torna indietro')
    whole = now
  }
  assert.equal(whole, 7)
  // le ombre si rifanno quando un collo ha finito di crescere, non a ogni fotogramma
  assert.equal(shadows, 5)
  assert.equal(goods.update(true, 1), false)
})

test('AS-101: anche trenta colli insieme ci mettono un secondo e mezzo, e nessuno compare prima di quello che gli sta davanti', () => {
  const landing = new Landing()
  landing.add('a', 0, 20)
  landing.add('b', 5, 15)
  const sizes = (): number[] => [...Array.from({ length: 20 }, (_, i) => landing.sizeOf('a', i)), ...Array.from({ length: 10 }, (_, i) => landing.sizeOf('b', i + 5))]
  for (let passed = 0; passed < 1.49; passed += 0.01) {
    landing.tick(0.01, false)
    sizes().forEach((size, i, all) => { assert.ok(i === 0 || size <= all[i - 1]) })
  }
  assert.ok(sizes()[29] < 1)
  landing.tick(0.02, false)
  assert.ok(sizes().every((size) => size === 1))
  assert.deepEqual(landing.tick(0.02, false), { places: [], gone: [], settled: false })
  // quelli che c'erano già non si sono mossi
  assert.equal(landing.sizeOf('b', 0), 1)
})

test('AS-101 e AS-107: ciò che posa una persona è lì subito, e con «riduci movimento» anche ciò che scende dal camion', () => {
  const { goods, put, seen } = trial()
  put('storage-rack-small', 1, 'rice', 30)
  goods.update(true, 0.01)
  assert.deepEqual(stages(seen().map(({ scale }) => scale), 3), [3, 0, 0])
  put('storage-rack-small', 1, 'rice', 60, true)
  assert.ok(goods.update(true, 0.01, true))
  assert.deepEqual(stages(seen().map(({ scale }) => scale), 6), [6, 0, 0])
  assert.equal(goods.update(true, 0.01), false)
})

test('AS-101: se mentre scendono qualcuno ne porta via uno, o il modulo cambia prodotto, non resta niente a metà', () => {
  const { goods, put, seen } = trial()
  put('storage-rack-small', 1, 'rice', 40, true)
  goods.update(true, 0.2)
  put('storage-rack-small', 1, 'rice', 10)
  goods.update(true, 0.2)
  assert.equal(seen().length, 1)
  put('storage-rack-small', 1, 'spaghetti', 20)
  goods.update(true, 0.01)
  assert.deepEqual(seen().map(({ scale }) => scale), [1])
  put('storage-rack-small', 1, 'spaghetti', 40, true)
  goods.remove(1)
  goods.update(true, 0.01)
  assert.deepEqual([seen(), goods.update(true, 0.01)], [[], false])
})

test('la forma dei colli c’è per ogni arredo da deposito che esiste già', () => {
  const missing = FURNITURE.filter(({ category, phase }) => category === 'stockroom' && phase === 1).map(({ id }) => id)
  assert.deepEqual(missing.sort(), [...RACKS].sort())
  for (const id of RACKS) assert.ok((modelOf(id)).boards.length > 0)
})
