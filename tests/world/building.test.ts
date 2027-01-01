// L'edificio aperto dall'alto: quali muri si abbassano, da che parte guardano, e gli angoli.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Mesh } from 'three'
import type { Edge } from '../../src/shared/basics'
import { Building, BUILDING_COLORS, heightsFrom, highestOf } from '../../src/world/building'
import { OVER, risingWithWall } from '../../src/world/fitting'
import { Wardrobe } from '../../src/world/materials'
import { Library } from '../../src/world/models'
import { Palette } from '../../src/world/palette'
import { plainBuilding } from '../../src/world/plain'
import { LEVELS } from '../../src/world/quality'
import type { Arrival, Face } from '../../src/world/walls'
import { postAt, wallSpot } from '../../src/world/walls'
import { diskModels } from './disk'
import { startStructure } from './shop'

const NORTH = 0, EAST = 1, SOUTH = 2, WEST = 3, INNER = 4
const face = (wall: string): Face => ({ wall, band: wall, trim: wall })
const paint = () => ({ ...BUILDING_COLORS, band: '#00836b', trim: '#f08019' }), PACK = plainBuilding()
const make = () => new Building(PACK, new Palette(), new Wardrobe(LEVELS.high, new Palette()), paint)
const arrives = (way: Arrival['way'], side: Arrival['side'], first = `prima ${way}`, second = `dopo ${way}`): Arrival => ({ way, side, faces: [face(first), face(second)] })

test('AS-54: i muri dalla parte di chi guarda scendono a 90 cm, gli altri restano a 3,2 metri; quelli di dentro sono sempre bassi', () => {
  const low = (turn: number) => heightsFrom(turn, false).flatMap((high, side) => { assert.ok(high === 0.9 || high === 3.2); return high === 0.9 ? [side] : [] })
  const quarter = Math.PI / 2
  assert.deepEqual([0, 1, 2, 3].map((i) => low(i * quarter)), [[SOUTH, INNER], [EAST, INNER], [NORTH, INNER], [WEST, INNER]])
  assert.deepEqual([0, 1, 2, 3].map((i) => low((i + 0.5) * quarter)), [[EAST, SOUTH, INNER], [NORTH, EAST, INNER], [NORTH, WEST, INNER], [SOUTH, WEST, INNER]])
  assert.deepEqual(heightsFrom(0, true), [3.2, 3.2, 3.2, 3.2, 3.2], 'con «Muri» stanno su tutti')
})

test('AS-54: un muro sale o scende in un quarto di secondo, e poi sta fermo', () => {
  const building = make()
  let frames = 1
  while (building.update(0, false, 1 / 100)) frames++
  assert.ok(frames >= 25 && frames <= 27, `${frames} centesimi di secondo`)
  assert.equal(building.update(0, false, 1 / 100), false)
})

test('modelli, 3.4: ciò che sta sopra un’apertura compare quando il muro ci arriva, non prima, fino alla sua cima', async () => {
  const library = new Library(diskModels(), () => {})
  await library.want({ furniture: [], building: true })
  /** Da che altezza c'è, in metri, ciò che arriva in cima al pezzo. */
  const from = (name: string): number => {
    const { at, data } = risingWithWall(library.building.pieces.get(name)?.near ?? assert.fail(name)).opaque ?? assert.fail(name)
    let top = 0
    for (let v = 0; v < at.length / 3; v++) {
      const mark = data[v * 4 + 3]
      if (mark === 0 || mark > OVER.most) continue
      if (at[v * 3 + 1] > 3.19) top = Math.max(top, mark * OVER.step)
    }
    return top
  }
  // dove finisce sotto, misurato sui modelli: può comparire fino a un centimetro e mezzo dopo, mai prima
  for (const [name, low] of [['door', 2.4], ['interior-door', 2.1], ['wall-with-window', 2.4], ['wall-with-large-window', 2.4], ['window', 3.12]] as const) {
    const late = from(name) - low
    assert.ok(late > -0.001 && late < 0.015, `${name}: ${from(name)}`)
  }
})

test('negozio-3d, 5.1: ogni muro ha il fronte verso l’aperto, e la faccia di ogni stanza dalla sua parte', () => {
  // una stanza sola, alle colonne 5-6 e righe 5-6
  const roomAt = (col: number, row: number) => (col >= 5 && col <= 6 && row >= 5 && row <= 6 ? 1 : 0)
  const spot = (edge: Edge) => wallSpot(edge, 1, roomAt, (room) => face(room ? 'stanza' : 'fuori'))
  const front = (turn: number) => [Math.round(Math.sin(turn)), Math.round(Math.cos(turn))]
  const north = spot({ col: 5, row: 5, floor: 0, side: 'north' }), south = spot({ col: 5, row: 7, floor: 0, side: 'north' })
  const west = spot({ col: 5, row: 5, floor: 0, side: 'west' }), east = spot({ col: 7, row: 5, floor: 0, side: 'west' })
  assert.deepEqual([north, east, south, west].map(({ side }) => side), [NORTH, EAST, SOUTH, WEST])
  assert.deepEqual([north, east, south, west].map(({ turn }) => front(turn)), [[0, -1], [1, 0], [0, 1], [-1, 0]])
  // il bordo a nord della casella 5, 5 va da x 4 a x 5, sulla riga z 4; il muro è spesso 16 cm e cresce tutto verso fuori
  const middle = ({ x, z }: { x: number; z: number }) => [x, z].map((value) => Math.round(value * 1000) / 1000)
  assert.deepEqual([north, east, south, west].map(middle), [[4.5, 3.92], [6.08, 4.5], [4.5, 6.08], [3.92, 4.5]])
  assert.deepEqual([north, east, south, west].map(({ faces }) => faces.map(({ wall }) => wall)), [['fuori', 'stanza'], ['stanza', 'fuori'], ['stanza', 'fuori'], ['fuori', 'stanza']])
  const between = wallSpot({ col: 6, row: 5, floor: 0, side: 'west' }, 1, (col) => (col < 6 ? 1 : 2), (room) => face(`stanza ${room}`))
  assert.equal(between.side, INNER)
  assert.deepEqual(middle(between), [5, 4.5], 'un muro fra due stanze sta a cavallo della linea')
  assert.deepEqual(between.faces.map(({ wall }) => wall), ['stanza 1', 'stanza 2'])
})

test('modelli.md, 2: un pilastrino chiude solo gli angoli che sporgono, ed è uno solo', () => {
  const round = (post: ReturnType<typeof postAt>) => post && { ...post, x: Math.round(post.x * 1000) / 1000, z: Math.round(post.z * 1000) / 1000 }
  // l'angolo in alto a sinistra di una stanza: un muro va a est, l'altro a sud. Di fuori si vedono le facce a nord e a ovest
  assert.deepEqual(round(postAt([arrives(1, NORTH), arrives(2, WEST)])), { piece: 'wall-corner', x: -0.08, z: -0.08, sides: (1 << NORTH) | (1 << WEST), along: face('prima 1'), across: face('prima 2') })
  // quello in basso a destra: le facce a sud e a est
  assert.deepEqual(round(postAt([arrives(3, SOUTH), arrives(0, EAST)])), { piece: 'wall-corner', x: 0.08, z: 0.08, sides: (1 << SOUTH) | (1 << EAST), along: face('dopo 3'), across: face('dopo 0') })
  // un angolo che rientra: i due muri si incrociano da soli
  assert.equal(postAt([arrives(1, SOUTH), arrives(2, EAST)]), null)
  // fra due stanze il pilastrino è quello sottile, in mezzo all'incrocio
  assert.deepEqual(round(postAt([arrives(1, INNER), arrives(2, INNER)])), { piece: 'partition-corner', x: 0, z: 0, sides: 1 << INNER, along: face('prima 1'), across: face('prima 2') })
  // dritto, a T, a croce, o un divisorio che finisce: niente
  for (const none of [[arrives(1, NORTH), arrives(3, NORTH)], [arrives(1, NORTH), arrives(3, NORTH), arrives(2, INNER)], [arrives(0, INNER), arrives(1, INNER), arrives(2, INNER)], [arrives(0, INNER)], []]) assert.equal(postAt(none), null)
})

test('negozio-3d, 5.1: dove un divisorio finisce contro un muro esterno che prosegue dritto, la sua testa ha il colore della stanza in cui sporge', () => {
  const head = (arrivals: Parameters<typeof postAt>[0]) => { const post = postAt(arrivals); return post && [post.piece, Math.round(post.x * 1000), Math.round(post.z * 1000), post.sides, post.along.wall, post.across.wall] }
  // il divisorio va a sud, il muro esterno continua a nord e cresce verso ovest: la metà che si vede è quella a est, e il pilastrino esce di 3 millimetri
  assert.deepEqual(head([arrives(3, NORTH), arrives(0, WEST), arrives(2, INNER)]), ['partition-corner', 0, 37, 1 << INNER, 'dopo 2', 'dopo 2'])
  // la pianta di partenza: il divisorio viene da nord, il lato est della sala continua a sud e cresce verso est
  assert.deepEqual(head([arrives(0, INNER), arrives(1, SOUTH), arrives(2, EAST)]), ['partition-corner', 0, -37, 1 << INNER, 'prima 0', 'prima 0'])
  // sdraiato: il divisorio va a est, il muro esterno continua a ovest e cresce verso sud
  assert.deepEqual(head([arrives(1, INNER), arrives(2, WEST), arrives(3, SOUTH)]), ['partition-corner', 37, 0, 1 << INNER, 'prima 1', 'prima 1'])
})

test('negozio-3d, 5.1: un pilastrino è alto come il più alto dei muri che ci arrivano: da un muro alto non spunta il taglio di uno basso', () => {
  const heights = highestOf([3.2, 3.2, 0.9, 3.2, 0.9], [])
  assert.equal(heights.length, 32)
  assert.equal(heights[(1 << SOUTH) | (1 << EAST)], 3.2)
  assert.equal(heights[(1 << SOUTH) | (1 << INNER)], 0.9)
  assert.deepEqual([NORTH, EAST, SOUTH, WEST, INNER].map((side) => heights[1 << side]), [3.2, 3.2, 0.9, 3.2, 0.9])
})

test('negozio-3d, 5.3: i vetri fanno ombra come il muro, sempre alti come il muro intero', () => {
  const building = make(), start = startStructure()
  // tutti i muri esterni diventano vetrate
  building.show({ ...start, edges: start.edges.map((one) => (one.piece === 'structure-wall' ? { ...one, piece: 'structure-window' } : one)) }, 0)
  const [walls, panes] = building.group.children as Mesh[]
  assert.deepEqual([walls.castShadow, panes.castShadow], [true, true])
  assert.equal(panes.customDepthMaterial, walls.customDepthMaterial)
})

test('CO-07: nella pianta di partenza ogni angolo che sporge ha il suo pilastrino, una volta sola', () => {
  const building = make()
  building.show(startStructure(), 0)
  const mesh = building.group.children[0] as Mesh, rows = mesh.geometry.getAttribute('aRows'), corner = PACK.pieces.get('wall-corner')?.near.opaque
  assert.ok(corner)
  const vertices = new Map<number, number>()
  for (let i = 0; i < rows.count; i++) vertices.set(rows.getY(i), (vertices.get(rows.getY(i)) ?? 0) + 1)
  // un lato solo: muri dritti. Due lati: pilastrini. Il lato est della sala guarda lo scarico, che è all'aperto: gli angoli a sud-est sono due
  const posts = [...vertices].filter(([sides]) => ![NORTH, EAST, SOUTH, WEST, INNER].some((side) => sides === 1 << side)).map(([sides, count]) => [sides, count / (corner.at.length / 3)])
  assert.deepEqual(new Map(posts as [number, number][]), new Map([
    [(1 << NORTH) | (1 << WEST), 1], [(1 << SOUTH) | (1 << WEST), 1], [(1 << NORTH) | (1 << EAST), 1], [(1 << SOUTH) | (1 << EAST), 2],
  ]))
})
