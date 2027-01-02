// Un arredo contro un muro lo tocca, e non ci entra mai: né lui né la sua merce (decisione 65; docs/tecnica/modelli.md, 2). Si prova con i
// modelli veri, nella pianta piena e in ogni angolo. I numeri dei muri sono riscritti a mano: 16 cm verso fuori, 8 fra due stanze.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Mesh } from 'three'
import type { Edge, Facing } from '../../src/shared/basics'
import { COLUMNS, ROWS, cellNumber } from '../../src/shared/basics'
import type { FurnitureLook, StructureLook } from '../../src/shared/frame'
import { getFurniture, getGoods, getStructure } from '../../src/catalog'
import { stillShop } from '../../src/stand-in/world'
import { BUILDING_COLORS, Building } from '../../src/world/building'
import { Furniture } from '../../src/world/furniture'
import { Goods, sizeOf } from '../../src/world/goods'
import type { Layers } from '../../src/world/layers'
import { Wardrobe } from '../../src/world/materials'
import { Library } from '../../src/world/models'
import { Palette } from '../../src/world/palette'
import { LEVELS } from '../../src/world/quality'
import { diskModels } from './disk'
import { startStructure } from './shop'

/** Un rettangolo visto dall'alto, in metri. */
interface Box { x0: number; x1: number; z0: number; z1: number }
const OUTSIDE = 0.16, BETWEEN = 0.08, MILLIMETRE = 0.001

const library = new Library(diskModels(), () => {}), plan = stillShop('full-plan')
await library.want({ furniture: plan.furniture.map(({ now }) => now.model), shapes: plan.furniture.flatMap(({ now }) => now.shelves.flatMap(({ product }) => (product ? [`shapes/${getGoods(product).shape}`] : []))), building: true })

/** Dove deve stare ogni muro: bordo per bordo, contando le stanze ai suoi lati. */
function wallsOf({ edges, rooms, uses }: StructureLook): { box: Box; edge: Edge; width: number }[] {
  const indoors = (col: number, row: number): boolean => { const room = rooms[0][(row - 1) * COLUMNS + col - 1]; return room > 0 && uses[room - 1] !== 'dock' }
  return edges.map(({ edge, piece }) => {
    const { col, row, side } = edge, north = side === 'north', width = getStructure(piece).width ?? 1, line = (north ? row : col) - 1
    const before = north ? indoors(col, row - 1) : indoors(col - 1, row), after = indoors(col, row)
    const from = before && after ? line - BETWEEN / 2 : before ? line : line - OUTSIDE, to = from + (before && after ? BETWEEN : OUTSIDE), start = (north ? col : row) - 1
    return { edge, width, box: north ? { x0: start, x1: start + width, z0: from, z1: to } : { x0: from, x1: to, z0: start, z1: start + width } }
  })
}
const boxOf = (points: Iterable<readonly [x: number, z: number]>): Box => {
  const box = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity }
  for (const [x, z] of points) { box.x0 = Math.min(box.x0, x); box.x1 = Math.max(box.x1, x); box.z0 = Math.min(box.z0, z); box.z1 = Math.max(box.z1, z) }
  return box
}
/** Di quanto un rettangolo entra in un altro, in metri: zero, o meno, se non si toccano. */
const into = (a: Box, b: Box): number => Math.min(a.x1 - b.x0, b.x1 - a.x0, a.z1 - b.z0, b.z1 - a.z0)
/** L'aria fra un arredo e il muro da una sua parte, in millimetri; `null` se da quella parte non c'è un muro. */
function gap(body: Box, walls: readonly { box: Box }[], way: number): number | null {
  const near = (from: number, to: number): boolean => from < 0.3 && from > -0.2 && to > 0.1
  const found = walls.flatMap(({ box }) => {
    const across = Math.min(body.x1, box.x1) - Math.max(body.x0, box.x0), along = Math.min(body.z1, box.z1) - Math.max(body.z0, box.z0)
    const away = [body.z0 - box.z1, box.x0 - body.x1, box.z0 - body.z1, body.x0 - box.x1][way]
    return near(away, way % 2 === 0 ? across : along) && (way % 2 === 0 ? box.x1 - box.x0 > 0.5 : box.z1 - box.z0 > 0.5) ? [away * 1000] : []
  })
  return found.length ? Math.min(...found) : null
}

/** Un negozio in cui si posa un arredo alla volta. */
function trial(structure: StructureLook): (look: FurnitureLook) => { body: Box; goods: Box[] } {
  const palette = new Palette(), wardrobe = new Wardrobe(LEVELS.high, palette), labels = { texture: null } as unknown as Layers
  const furniture = new Furniture(library, palette, wardrobe, () => ({ main: '#00836b', second: '#f08019' }))
  const goods = new Goods((key) => library.shape(key), palette, wardrobe, { packs: labels, crates: labels }, () => ({ main: '#ffffff', second: '#000000', layer: 0 }), LEVELS.medium)
  furniture.between(structure)
  return (look) => {
    furniture.put(1, look)
    furniture.update(true, 0)
    const points: (readonly [number, number])[] = []
    for (const mesh of furniture.group.children) { const at = (mesh as Mesh).geometry.getAttribute('position'); for (let i = 0; i < at.count; i++) points.push([at.getX(i), at.getZ(i)]) }
    const kept = furniture.get(1), pieces: Box[] = []
    assert.ok(kept && points.length)
    look.shelves.forEach(({ product, units }, i) => {
      if (!product) return
      goods.put(1, i + 1, kept.at, kept.model, product, units, getFurniture(look.model))
      const [width, depth] = sizeOf(product)
      for (let n = 1; n <= units; n++) {
        const spot = goods.spotOf(1, i + 1, n)
        if (!spot) continue
        const cos = Math.cos(spot.turn), sin = Math.sin(spot.turn)
        pieces.push(boxOf([[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => { const x = (a * width * spot.scale) / 2, z = (b * depth * spot.scale) / 2; return [spot.x + x * cos + z * sin, spot.z - x * sin + z * cos] })))
      }
    })
    furniture.put(1, null)
    furniture.update(true, 0)
    goods.remove(1)
    return { body: boxOf(points), goods: pieces }
  }
}
const nameOf = ({ model, place }: FurnitureLook): string => `${model} a ${place.col} ${place.row}, girato ${place.facing}`

function checkAll(structure: StructureLook, looks: readonly FurnitureLook[]): { touched: number; tight: number } {
  const walls = wallsOf(structure), place = trial(structure)
  let touched = 0, tight = 0
  for (const look of looks) {
    const { body, goods } = place(look), { facing } = look.place
    for (const { box } of walls) {
      assert.ok(into(body, box) <= MILLIMETRE, `${nameOf(look)} entra in un muro di ${(into(body, box) * 1000).toFixed(1)} mm`)
      for (const piece of goods) assert.ok(into(piece, box) <= MILLIMETRE, `un pezzo di ${nameOf(look)} entra in un muro di ${(into(piece, box) * 1000).toFixed(1)} mm`)
    }
    // dietro e di fianco: con un muro, lo tocca
    for (const way of [(facing + 2) % 4, (facing + 1) % 4, (facing + 3) % 4]) {
      const air = gap(body, walls, way)
      if (air === null) continue
      touched++
      assert.ok(air <= 3.1, `fra ${nameOf(look)} e il muro restano ${air.toFixed(1)} mm`)
    }
    if (body.x1 - body.x0 < 0.98 && body.z1 - body.z0 < 0.98) tight++
  }
  return { touched, tight }
}

test('decisione 65: nella pianta piena niente entra in un muro, e chi ha un muro dietro o di fianco lo tocca', () => {
  const real = plan.furniture.map(({ now }) => now).filter(({ model }) => ['wall-shelf-small', 'fridge-double-door'].includes(model))
  assert.equal(real.length, 15)
  const { touched } = checkAll(startStructure(), real)
  // tredici scaffali e due frigo, tutti di schiena a un muro; i due in fondo alle file ne hanno anche uno di fianco
  assert.equal(touched, 16)
})

/** Quattro stanze a croce, dentro lo stesso edificio: in ogni angolo ci sono due muri, di dentro o di fuori. */
function fourRooms(): StructureLook {
  const rooms = new Uint16Array(COLUMNS * ROWS), edges: { edge: Edge; piece: string; opens: boolean; back: number }[] = []
  const roomAt = (col: number, row: number): number => (col < 50 || col > 61 || row < 70 || row > 81 ? 0 : 1 + Math.floor((col - 50) / 6) + 2 * Math.floor((row - 70) / 6))
  for (let row = 70; row <= 82; row++) for (let col = 50; col <= 62; col++) {
    const here = roomAt(col, row)
    if (here) rooms[cellNumber({ col, row, floor: 0 })] = here
    for (const [side, there] of [['north', roomAt(col, row - 1)], ['west', roomAt(col - 1, row)]] as const) {
      if (here !== there) edges.push({ edge: { col, row, floor: 0, side }, piece: here && there ? 'structure-partition' : 'structure-wall', opens: false, back: 0 })
    }
  }
  return { ...startStructure(), rooms: [rooms], uses: ['sales', 'sales', 'sales', 'sales'], edges }
}

test('decisione 65: in ogni angolo, di fuori o di dentro, l’arredo e la merce toccano i due muri e non ci entrano', () => {
  const structure = fourRooms(), looks: FurnitureLook[] = []
  for (const model of ['wall-shelf-small', 'fridge-double-door']) {
    const { width, shelves, space } = getFurniture(model), goods = plan.furniture.find(({ now }) => now.model === model && now.shelves.length)?.now.shelves[0].product ?? null
    assert.ok(goods)
    // di ogni stanza, i quattro angoli; in ognuno, di schiena a un muro e poi all'altro
    for (const west of [50, 56]) for (const north of [70, 76]) for (const facing of [0, 1, 2, 3] as Facing[]) for (const end of [0, 6 - width]) {
      const place = facing === 2 ? { col: west + end, row: north } : facing === 0 ? { col: west + end, row: north + 5 } : facing === 1 ? { col: west, row: north + end } : { col: west + 5, row: north + end }
      looks.push({ id: 1, model, number: 1, state: 'ready', place: { ...place, floor: 0, facing }, shelves: Array.from({ length: shelves }, () => ({ product: goods, units: Math.floor(space / getGoods(goods).size) })) })
    }
  }
  assert.equal(looks.length, 64)
  const { touched } = checkAll(structure, looks)
  assert.equal(touched, 128, 'ognuno tocca due muri')
})

test('modelli.md, 2: accanto a un muro di dentro il davanti resta dov’era, e la mano trova il pezzo a meno di un centimetro', () => {
  const free = trial({ ...startStructure(), edges: [] }), tight = trial(fourRooms())
  for (const model of ['wall-shelf-small', 'fridge-double-door']) {
    const { shelves, space, width } = getFurniture(model), product = plan.furniture.find(({ now }) => now.model === model && now.shelves.length)?.now.shelves[0].product ?? null
    assert.ok(product)
    // con le spalle al divisorio a nord della terza stanza, e il fianco contro quello a est
    const look: FurnitureLook = { id: 1, model, number: 1, state: 'ready', place: { col: 56 - width, row: 76, floor: 0, facing: 2 }, shelves: Array.from({ length: shelves }, () => ({ product, units: Math.floor(space / getGoods(product).size) })) }
    const before = free(look), after = tight(look)
    assert.ok(Math.abs(before.body.z1 - after.body.z1) < MILLIMETRE, 'il davanti non si muove')
    // il muro a nord sta a cavallo della riga z 75, quello a est della colonna x 55: ognuno entra di 4 cm
    assert.ok(Math.abs(after.body.z0 - 75.04) < MILLIMETRE && Math.abs(after.body.x1 - 54.96) < MILLIMETRE, 'si stringe fino alle due facce')
    assert.ok(Math.abs(before.body.x0 - after.body.x0) < MILLIMETRE, 'l’altro fianco resta fermo')
    const first = (goods: readonly Box[]): number => Math.max(...goods.map(({ z1 }) => z1))
    assert.ok(Math.abs(first(before.goods) - first(after.goods)) < 0.01, 'la prima fila di merce è dove la mano la cerca')
    // le assi si stringono con l'arredo: fra l'ultimo pezzo e il fianco resta la stessa aria
    const air = ({ body, goods }: ReturnType<typeof free>): number => body.x1 - Math.max(...goods.map(({ x1 }) => x1))
    assert.ok(Math.abs(air(before) - air(after)) < 0.01, `l’aria di fianco passa da ${air(before).toFixed(3)} a ${air(after).toFixed(3)} m`)
  }
})

test('modelli.md, 2: se accanto a un arredo nasce un divisorio si stringe, e se lo si toglie torna com’era', () => {
  const with4 = fourRooms(), without = { ...with4, edges: with4.edges.filter(({ piece }) => piece === 'structure-wall') }, palette = new Palette()
  const furniture = new Furniture(library, palette, new Wardrobe(LEVELS.high, palette), () => ({ main: '#00836b', second: '#f08019' }))
  const wide = (): number => { furniture.update(true, 0); const at = (furniture.group.children[0] as Mesh).geometry.getAttribute('position'); return Math.round(Math.max(...Array.from({ length: at.count }, (_, i) => at.getX(i))) * 1000) }
  const look = { id: 7, model: 'wall-shelf-small', number: 1, state: 'ready', place: { col: 55, row: 70, floor: 0, facing: 2 }, shelves: [] } satisfies FurnitureLook
  furniture.between(without)
  furniture.put(3, look)
  assert.equal(wide(), 55_000)
  assert.deepEqual(furniture.between(with4), [3], 'dice quale arredo va rimesso')
  furniture.put(3, look)
  assert.equal(wide(), 54_960)
  assert.deepEqual(furniture.between(with4), [], 'gli stessi muri non spostano niente')
  assert.deepEqual(furniture.between(without), [3])
  furniture.put(3, look)
  assert.equal(wide(), 55_000)
})

test('modelli.md, 2: i muri disegnati sono spessi 16 cm verso fuori e 8 fra due stanze', () => {
  for (const structure of [startStructure(), fourRooms()]) {
    const palette = new Palette(), building = new Building(library.building, palette, new Wardrobe(LEVELS.high, palette), () => ({ ...BUILDING_COLORS, band: '#00836b', trim: '#f08019' }))
    building.show(structure, 0)
    const { geometry } = building.group.children[0] as Mesh, at = geometry.getAttribute('position'), zone = geometry.getAttribute('aData'), sides = geometry.getAttribute('aRows')
    const walls = library.building.zones.flatMap(({ name }, i) => (name.endsWith('_wall') ? [i] : [])), isPost = (mask: number): boolean => (mask & (mask - 1)) !== 0
    for (const { box, edge } of wallsOf(structure)) {
      const north = edge.side === 'north', across: number[] = []
      // i punti di quel pezzo: dentro la sua lunghezza, lontani dagli incroci e a meno di 30 cm dalla linea
      for (let i = 0; i < at.count; i++) {
        const x = at.getX(i), z = at.getZ(i), along = north ? x : z, away = north ? z : x, [from, to] = north ? [box.x0, box.x1] : [box.z0, box.z1], line = (north ? edge.row : edge.col) - 1
        if (walls.includes(zone.getX(i)) && !isPost(sides.getY(i)) && along >= from - 1e-4 && along <= to + 1e-4 && Math.abs(away - line) < 0.3) across.push(away)
      }
      const [low, high] = north ? [box.z0, box.z1] : [box.x0, box.x1]
      assert.ok(across.some((value) => Math.abs(value - low) < 1e-4) && across.some((value) => Math.abs(value - high) < 1e-4), `le due facce del muro a ${edge.col} ${edge.row} ${edge.side}`)
    }
  }
})
