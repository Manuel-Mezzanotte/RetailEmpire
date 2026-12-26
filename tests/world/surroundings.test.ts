// Ciò che sta intorno all'isolato (docs/progetto/9-aspetto.md, AS-55 e AS-68; docs/tecnica/negozio-3d.md, 5.1), con i modelli veri.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { InstancedBufferGeometry, Mesh, Object3D } from 'three'
import { fightsIn, summary } from '../../scripts/models/same-plane'
import { Camera } from '../../src/world/camera'
import type { Outside } from '../../src/world/gardens'
import { around } from '../../src/world/gardens'
import type { Area } from '../../src/world/grid'
import { landsOf } from '../../src/world/grid'
import { groundCells } from '../../src/world/ground'
import { Wardrobe } from '../../src/world/materials'
import type { Shape } from '../../src/world/model'
import { Library } from '../../src/world/models'
import { Palette, ZONES } from '../../src/world/palette'
import { LEVELS } from '../../src/world/quality'
import type { Box } from '../../src/world/surroundings'
import { MOST, Surroundings, covers, inTheWay, shadeOf, shapeFor } from '../../src/world/surroundings'
import { diskModels } from './disk'
import { startStructure } from './shop'

const library = new Library(diskModels(), () => {})
await library.want({ outdoor: true })
const pack = library.outdoor ?? assert.fail('manca outdoor.glb'), { things, paving, pits } = around()
const shapeOf = ({ piece }: Outside, detail: 'near' | 'far' = 'far'): Shape => pack.pieces.get(piece)?.[detail].opaque ?? assert.fail(`in outdoor.glb manca «${piece}»`)

/** I punti di una cosa, al loro posto nel mondo: x, y, z e il nome della sua zona di colore. */
function points(thing: Outside, detail: 'near' | 'far' = 'far'): { x: number; y: number; z: number; zone: string }[] {
  const { at, data } = shapeFor(shapeOf(thing, detail), thing), cos = Math.cos(thing.turn), sin = Math.sin(thing.turn)
  return Array.from({ length: at.length / 3 }, (_, i) => ({ x: at[i * 3] * cos + at[i * 3 + 2] * sin + thing.x, y: at[i * 3 + 1], z: at[i * 3 + 2] * cos - at[i * 3] * sin + thing.z, zone: pack.zones[data[i * 4]].name }))
}
const boxOf = (list: readonly { x: number; y: number; z: number }[]): Box => ({
  minX: Math.min(...list.map(({ x }) => x)), maxX: Math.max(...list.map(({ x }) => x)), minZ: Math.min(...list.map(({ z }) => z)), maxZ: Math.max(...list.map(({ z }) => z)), high: Math.max(...list.map(({ y }) => y)),
})
const crossing = (a: Area, b: Area): boolean => a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ
const isTree = ({ piece }: Outside): boolean => piece.startsWith('tree')
/** Ciò che tocca terra: di un albero solo il tronco, perché sotto la chioma ci si passa. */
const feet = (thing: Outside): Box => (isTree(thing) ? { minX: thing.x - 0.3, maxX: thing.x + 0.3, minZ: thing.z - 0.3, maxZ: thing.z + 0.3, high: 7 } : boxOf(points(thing)))

// l'isolato è 120 × 84 metri, con due metri di marciapiede davanti; poi nove di strada, e dall'altra parte altri due di marciapiede (CO-10)
const BLOCK: Area = { minX: 0, maxX: 120, minZ: 0, maxZ: 86 }, ROAD: Area = { minX: -20, maxX: 140, minZ: 86, maxZ: 95 }, ACROSS: Area = { minX: -20, maxX: 140, minZ: 95, maxZ: 97 }

/** Ciò che sta su un terreno dell'isolato, e quanto due rettangoli sono lontani. */
const onLand = things.filter(({ x, z }) => x > 0 && x < 120 && z > 0 && z < 86)
const between = (a: Area, b: Area): number => Math.hypot(Math.max(0, a.minX - b.maxX, b.minX - a.maxX), Math.max(0, a.minZ - b.maxZ, b.minZ - a.maxZ))

test('AS-68: siepi, case e bosco stanno fuori dall’isolato e dalla strada, e nessuno blocca un marciapiede o un vialetto', () => {
  assert.ok(things.length > 60 && things.length <= MOST, String(things.length))
  assert.ok(things.some(({ piece }) => piece === 'house_low') && things.some(({ piece }) => piece === 'house_tall'))
  const paths = paving.map(({ x, z, width, depth }): Area => ({ minX: x, maxX: x + width, minZ: z, maxZ: z + depth - 0.75 }))
  for (const thing of things) if (!onLand.includes(thing)) {
    const place = `${thing.piece} in ${thing.x.toFixed(1)} ${thing.z.toFixed(1)}`, on = feet(thing)
    assert.ok(!crossing(on, BLOCK), `${place} è nell’isolato`)
    assert.ok(!crossing(on, ROAD), `${place} è sulla strada`)
    // sul marciapiede di fronte ci sono solo i suoi alberi, ognuno nel suo riquadro di terra
    if (crossing(on, ACROSS)) assert.ok(isTree(thing) && pits.some(({ x, z }) => on.minX >= x && on.maxX <= x + 1 && on.minZ >= z && on.maxZ <= z + 1), `${place} è sul marciapiede`)
    // la rimessa è un passo più indietro della casa: lì si guarda dove sono davvero i muri
    const low = thing.piece.startsWith('house') ? points(thing, 'near').filter(({ y }) => y < 2).map(({ x, z }): Area => ({ minX: x, maxX: x, minZ: z, maxZ: z })) : [on]
    for (const path of paths) assert.ok(!low.some((part) => crossing(part, path)), `${place} è su un vialetto`)
  }
})

/** Quanto stanno lontani da un terreno comprato, almeno: gli alberi 6 metri, i cespugli 2. */
const apart = (thing: Outside): number => (isTree(thing) ? 6 : 2)

test('AS-68: sui terreni da comprare c’è solo qualche albero, ad almeno 6 metri dal lotto, e qualche cespuglio, ad almeno 2: radi, e mai sopra il marciapiede', () => {
  const trees = onLand.filter(isTree), boxes = onLand.map((thing) => boxOf(points(thing)))
  assert.ok(onLand.every((thing) => isTree(thing) || thing.piece === 'bush'))
  assert.ok(trees.length >= 25 && trees.length <= 45 && onLand.length > trees.length + 5, `${trees.length} alberi, ${onLand.length} cose`)
  onLand.forEach((thing, i) => {
    const { minX, maxX, minZ, maxZ } = boxes[i], place = `${thing.piece} in ${thing.x.toFixed(1)} ${thing.z.toFixed(1)}`
    // il lotto da cui si comincia; il marciapiede pubblico sono le due file più a sud, da 84 a 86
    assert.ok(between(boxes[i], { minX: 48, maxX: 72, minZ: 66, maxZ: 84 }) >= apart(thing), `${place} è a ${between(boxes[i], { minX: 48, maxX: 72, minZ: 66, maxZ: 84 }).toFixed(1)} metri dal lotto`)
    assert.ok(minX >= 0 && maxX <= 120 && minZ >= 0 && maxZ <= 84, `${place} esce dai terreni`)
  })
  // radi: le chiome coprono meno di un decimo del prato. Ma dietro il negozio, dove si guarda quasi sempre, qualcuno c'è
  assert.ok(boxes.reduce((sum, { minX, maxX, minZ, maxZ }) => sum + (maxX - minX) * (maxZ - minZ), 0) < 120 * 84 / 10)
  assert.ok(trees.filter(({ x, z }) => x > 40 && x < 80 && z > 45 && z < 60).length >= 2, 'dietro il negozio c’è solo prato')
  // aprendo il gioco si vedono solo i primi 4 metri dietro il lotto: lì ci sono i cespugli bassi
  const low = boxes.filter(({ minZ, minX, maxX }) => minZ > 61.5 && maxX > 44 && minX < 78)
  assert.ok(low.length >= 4 && low.length <= 5 && low.every(({ high }) => high < 1.5), `${low.length} cespugli subito dietro il negozio`)
})

test('AS-68: quando un terreno si compra, ciò che ci sta sopra se ne va con la sua ombra, e così gli alberi a meno di 6 metri e i cespugli a meno di 2; il resto non cambia', () => {
  const all = new Surroundings(library.outdoor, new Palette(), new Wardrobe(LEVELS.medium, new Palette())), { gone } = all as unknown as { gone: { value: Float32Array } }
  const shade = (one: Surroundings): Uint8Array => (one.shade.image.data as Uint8Array).slice(), before = shade(all)
  // da così in alto nessuno copre niente: chi manca, manca perché il terreno è stato comprato
  const look = (lots: readonly number[]): Outside[] => {
    all.bought(landsOf(lots))
    all.update({ x: 60, y: 900, z: 75 }, { x: 60, z: 75 }, landsOf(lots), true, Infinity)
    return things.filter((_, i) => gone.value[i] < 1)
  }
  assert.equal(look([0]).length, things.length, 'con il solo lotto di partenza ci sono tutti')
  assert.deepEqual(shade(all), before)
  // il terreno medio a nord-est: da 60 a 84 e da 36 a 66
  const land: Area = { minX: 60, maxX: 84, minZ: 36, maxZ: 66 }, stay = things.filter((thing) => !onLand.includes(thing) || between(boxOf(points(thing)), land) >= apart(thing))
  assert.ok(stay.length < things.length - 2)
  assert.deepEqual(look([0, 4]), stay)
  const alone = new Surroundings(library.outdoor, new Palette(), new Wardrobe(LEVELS.medium, new Palette()), stay)
  assert.ok(Buffer.compare(shade(all), shade(alone)) === 0, 'a terra è rimasta l’ombra di un albero che non c’è più')
  // con tutto l'isolato comprato restano solo il bosco, i giardini e le case
  assert.deepEqual(look([0, 1, 2, 3, 4, 5, 6, 7]), things.filter((thing) => !onLand.includes(thing)))
  alone.dispose()
  all.dispose()
})

test('AS-68: due case, una casa e un albero, una casa e una siepe non entrano mai una nell’altra', () => {
  const houses = things.filter(({ piece }) => piece.startsWith('house')).map((thing) => ({ thing, box: boxOf(points(thing).filter(({ zone }) => zone !== 'roof')) }))
  for (const { thing: house, box } of houses) for (const other of things) if (other !== house && other.piece !== 'bush') {
    assert.ok(!crossing(box, feet(other)), `la casa in ${house.x} tocca ${other.piece} in ${other.x.toFixed(1)} ${other.z.toFixed(1)}`)
  }
})

test('AS-68: ogni vialetto finisce davanti alla porta di casa, e ogni rimessa ha la sua strada larga', () => {
  const houses = things.filter(({ piece }) => piece.startsWith('house'))
  assert.equal(paving.filter(({ width }) => width === 1).length, houses.length)
  for (const house of houses) {
    const all = points(house, 'near').filter(({ zone }) => zone === 'door'), middle = (list: typeof all): number => (Math.min(...list.map(({ x }) => x)) + Math.max(...list.map(({ x }) => x))) / 2
    // la porta comincia sopra il gradino, la rimessa da terra; le persiane stanno più in alto
    const front = Math.min(...all.map(({ z }) => z)), door = all.filter(({ y, z }) => y > 0.1 && y < 0.3 && z < front + 0.1), garage = all.filter(({ y }) => y < 0.05)
    assert.ok(door.length, `la casa in ${house.x} non ha la porta`)
    const path = paving.find(({ x, width }) => width === 1 && Math.abs(x + 0.5 - middle(door)) < 0.05)
    assert.ok(path, `la porta è in ${middle(door)}`)
    assert.ok(path.z === 97 && path.z + path.depth > front - 1.2, `il vialetto finisce in ${path.z + path.depth}, la porta è in ${front}`)
    if (garage.length) assert.ok(paving.some(({ x, width }) => width === 3 && Math.abs(x + 1.5 - middle(garage)) < 0.05), `la rimessa è in ${middle(garage)}`)
  }
})

test('CO-10, AS-68: anche di fronte c’è un marciapiede, uguale al nostro, con i vialetti e il prato intorno', () => {
  // un punto per casella, dalla colonna −19; la riga 1 è la più a nord
  const cells = groundCells(startStructure(), 0), at = (x: number, z: number): string => { const from = (z * 160 + x + 20) * 4; return cells.subarray(from, from + 4).join(' ') }
  const ours = at(60, 85), lawn = at(10, 40), free = (x: number): boolean => !pits.some((pit) => pit.x === x)
  for (let x = -20; x < 140; x++) {
    assert.equal(at(x, 95), ours, `in ${x}`)
    if (free(x)) assert.equal(at(x, 96), ours, `in ${x}`)
  }
  for (const { x, z } of pits) assert.equal(at(x, z), lawn, `il riquadro in ${x}`)
  for (const { x, z, width, depth } of paving) assert.deepEqual([at(x, z), at(x + width - 1, z + depth - 1), at(x - 1, z), at(x + width, z + depth - 1)], [ours, ours, lawn, lawn], `il vialetto in ${x}`)
})

// ------------------------------------------------------------ AS-55
interface Point { x: number; y: number; z: number }
/** Lo sguardo da un punto a un altro passa per la scatola? Rifatto a mano, faccia per faccia. */
function through(eye: Point, to: Point, { minX, maxX, minZ, maxZ, high }: Box): boolean {
  let from = 0, until = 1
  for (const [start, end, low, up] of [[eye.x, to.x, minX, maxX], [eye.y, to.y, 0, high], [eye.z, to.z, minZ, maxZ]]) {
    const way = end - start
    if (Math.abs(way) < 1e-12) { if (start <= low || start >= up) return false; continue }
    const a = (low - start) / way, b = (up - start) / way
    from = Math.max(from, Math.min(a, b)); until = Math.min(until, Math.max(a, b))
  }
  return from < until
}
const grid = ({ minX, maxX, minZ, maxZ }: Area, step: number): Point[] => {
  const across = Math.ceil((maxX - minX) / step), down = Math.ceil((maxZ - minZ) / step)
  return Array.from({ length: (across + 1) * (down + 1) }, (_, i) => ({ x: minX + (maxX - minX) * (i % (across + 1)) / across, y: 0, z: minZ + (maxZ - minZ) * Math.floor(i / (across + 1)) / down }))
}
/** Numeri a caso, sempre gli stessi. */
function dice(seed: number): (from: number, to: number) => number {
  let now = seed
  return (from, to) => { now = (Math.imul(now, 1664525) + 1013904223) >>> 0; return from + (now / 2 ** 32) * (to - from) }
}

test('AS-55: una cosa copre un terreno esattamente quando almeno uno sguardo verso quel terreno la incontra', () => {
  const pick = dice(7), seen = { covered: 0, free: 0 }
  for (let i = 0; i < 3000; i++) {
    const eye = { x: pick(-30, 30), y: pick(2, 40), z: pick(-30, 30) }, x = pick(-25, 25), z = pick(-25, 25), area: Area = { minX: x, maxX: x + pick(1, 12), minZ: z, maxZ: z + pick(1, 12) }
    const bx = pick(-25, 25), bz = pick(-25, 25), box: Box = { minX: bx, maxX: bx + pick(0.5, 8), minZ: bz, maxZ: bz + pick(0.5, 8), high: pick(0.5, 9) }
    const hit = grid(area, 0.25).some((point) => through(eye, point, box)), said = covers(eye, box, area), about = JSON.stringify({ eye, area, box })
    if (hit) assert.ok(said, `coperto, e il conto dice di no: ${about}`)
    // se il conto dice di sì e nessuno sguardo di prova la incontra, deve bastare una cosa appena più grande: è un pelo del bordo
    else if (said) assert.ok(grid(area, 0.1).some((point) => through(eye, point, { minX: box.minX - 0.1, maxX: box.maxX + 0.1, minZ: box.minZ - 0.1, maxZ: box.maxZ + 0.1, high: box.high + 0.1 })), `libero, e il conto dice di sì: ${about}`)
    seen[hit ? 'covered' : 'free']++
  }
  assert.ok(seen.covered > 200 && seen.free > 200, JSON.stringify(seen))
})

/** Viste di ogni tipo sul lotto di partenza: intorno, da vicino e da lontano, fin dove si può andare. */
function* views(): Generator<{ eye: Point; looked: { x: number; z: number } }> {
  const camera = new Camera()
  camera.resize(1600, 900)
  camera.setLot({ minX: 48, maxX: 72, minZ: 66, maxZ: 84 })
  for (const x of [40, 60, 80]) for (const z of [58, 76, 94]) for (const distance of [4, 10, 28, 45]) for (let turn = 0; turn < 6.2; turn += Math.PI / 6) {
    camera.place({ x, z, distance, turn, floor: 0 })
    yield { eye: camera.eye(), looked: camera.view }
  }
}
const lands = landsOf(startStructure().lots), START: Area = { minX: 48, maxX: 72, minZ: 66, maxZ: 84 }

test('AS-55: da nessuna parte alberi e case coprono il lotto di chi gioca; e ciò che non copre niente resta', () => {
  assert.deepEqual(lands.map(({ minX, maxX, minZ, maxZ }) => ({ minX, maxX, minZ, maxZ })), [START])
  const solids = things.map((thing) => ({ name: `${thing.piece} in ${thing.x.toFixed(1)} ${thing.z.toFixed(1)}`, box: boxOf(points(thing)) })), spots = grid(START, 1.5)
  let hidden = 0, shown = 0
  for (const { eye, looked } of views()) for (const { name, box } of solids) {
    const gone = inTheWay(eye, looked, lands, box, false), about = `${name}, guardando da ${eye.x.toFixed(1)} ${eye.y.toFixed(1)} ${eye.z.toFixed(1)}`
    const covering = spots.some((spot) => through(eye, spot, box))
    if (covering) assert.ok(gone, `copre il lotto: ${about}`)
    if (gone) hidden++; else shown++
    // lontana dal lotto, dal punto guardato e dall'occhio, non c'è motivo di toglierla
    if (gone && !covering) {
      const large = { minX: box.minX - 2, maxX: box.maxX + 2, minZ: box.minZ - 2, maxZ: box.maxZ + 2, high: box.high + 2 }
      const close = eye.x > large.minX && eye.x < large.maxX && eye.z > large.minZ && eye.z < large.maxZ && eye.y < large.high
      assert.ok(close || [...spots, { x: looked.x, y: 0, z: looked.z }].some((spot) => through(eye, spot, large)), `non copre niente, ed è nascosta: ${about}`)
    }
  }
  assert.ok(hidden > 30 && shown > hidden, `${hidden} nascoste, ${shown} no`)
})

test('AS-55: sul confine non va e viene: chi è sparito ricompare solo quando è fuori di un metro', () => {
  // un palo alto 6 metri, 10 metri a sud di chi guarda verso nord da 20: la sua cima cade a 14,3 metri dall'occhio
  const eye = { x: 0, y: 20, z: 0 }, box: Box = { minX: -0.5, maxX: 0.5, minZ: -10.5, maxZ: -9.5, high: 6 }, looked = { x: 0, z: 50 }
  const land = (from: number): Area[] => [{ minX: -5, maxX: 5, minZ: -30, maxZ: -from }]
  assert.deepEqual([14.8, 15.2, 15.8, 16.2].map((from) => [inTheWay(eye, looked, land(from), box, false), inTheWay(eye, looked, land(from), box, true)]), [[true, true], [false, true], [false, true], [false, false]])
})

test('AS-55: non si guarda mai da dentro una chioma', () => {
  // un albero alle spalle di chi guarda verso nord: non copre niente, ma a mezzo metro dagli occhi riempirebbe lo schermo
  const behind = (far: number): Box => ({ minX: -2, maxX: 2, minZ: far, maxZ: far + 4, high: 5 }), looked = { x: 0, z: -6 }
  assert.deepEqual([-2, 0.5, 3].map((far) => inTheWay({ x: 0, y: 5.5, z: 0 }, looked, [], behind(far), false)), [true, true, false])
  assert.equal(inTheWay({ x: 0, y: 9, z: 0 }, looked, [], behind(0.5), false), false, 'da sopra la si vede')
})

test('AS-55: si nasconde un po’ alla volta, e la sua ombra resta', () => {
  const around1 = new Surroundings(library.outdoor, new Palette(), new Wardrobe(LEVELS.medium, new Palette())), shade = (around1.shade.image.data as Uint8Array).slice()
  const from = { x: 58, y: 9, z: 101 }, looked = { x: 58, z: 90 }
  assert.equal(around1.update(from, looked, lands, true, 0.05), true, 'l’albero davanti agli occhi comincia a sparire')
  let steps = 1
  while (around1.update(from, looked, lands, true, 0.05)) steps++
  assert.ok(steps >= 5 && steps <= 7, `in ${steps * 0.05} secondi`)
  assert.deepEqual(around1.shade.image.data, shade)
  assert.equal(around1.update({ x: 60, y: 20, z: 50 }, { x: 60, z: 70 }, lands, true, 0.05), true, 'da nord ricompare')
  around1.dispose()
})

// ------------------------------------------------------------ le ombre e la forma
test('negozio-3d, 5.1: le ombre dei dintorni cadono dalla stessa parte di quelle vere, lunghe quanto le vuole il sole', () => {
  // un cubo di 2 metri alto 4,2, con il sole che scende di 42 mentre va 18 a est e 24 a nord: la cima si sposta di 1,8 e di 2,4
  const at = [-1, 1].flatMap((x) => [0, 4.2].flatMap((y) => [-1, 1].flatMap((z) => [x, y, z]))), index = [2, 3, 7, 2, 7, 6, 0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3]
  const shape = { at: Float32Array.from(at), index: Uint32Array.from(index), normals: new Int8Array(), data: new Uint8Array() } as unknown as Shape
  const { cells, wide, deep, area } = shadeOf([{ shape, x: 10, z: 10, turn: 0 }], { minX: 0, maxX: 20, minZ: 0, maxZ: 20 }), dark = (x: number, z: number): number => cells[Math.floor((z - area.minZ) * deep / 20) * wide + Math.floor((x - area.minX) * wide / 20)]
  // piena sotto il cubo e sotto la cima spostata; niente dall'altra parte
  assert.deepEqual([dark(10, 10), dark(11.8, 7.6), dark(12.3, 7.1)], [255, 255, 255])
  assert.deepEqual([dark(8.2, 12.4), dark(13.5, 7), dark(11, 5.8), dark(8, 8), dark(12.4, 10.6)], [0, 0, 0, 0, 0])
})

test('negozio-3d, 11: nei dintorni non ci sono due facce di colori diversi sullo stesso piano', () => {
  const palette = new Palette(), all = new Surroundings(library.outdoor, palette, new Wardrobe(LEVELS.high, palette)), paint = palette.colors.image.data as Uint8Array
  for (const near of [true, false]) {
    all.update({ x: 60, y: 60, z: 60 }, { x: 60, z: 70 }, lands, near, Infinity)
    const solids = all.group.children.filter((child: Object3D) => child.visible).map((child) => {
      const geometry = (child as Mesh).geometry as InstancedBufferGeometry, data = geometry.getAttribute('aData'), rows = geometry.getAttribute('aRows')
      return { at: geometry.getAttribute('position').array, index: geometry.getIndex()?.array ?? [], name: 'dintorni', owner: (v: number) => String(rows.getY(v)), about: (v: number) => { const from = (rows.getX(v) * ZONES + data.getX(v)) * 4; return paint.subarray(from, from + 3).join(' ') } }
    })
    assert.ok(solids.length > 3 && solids.length <= 20, `${solids.length} pezzi in tutto, e ognuno che si vede è una chiamata`)
    assert.deepEqual(summary(fightsIn(solids)), [], near ? 'da vicino' : 'da lontano')
  }
  all.dispose()
})
