// L'edificio aperto dall'alto: quali muri si abbassano, da che parte guardano, e gli angoli.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Mesh } from 'three'
import type { Edge } from '../../src/shared/basics'
import type { Arrival, Face } from '../../src/world/building'
import { Building, BUILDING_COLORS, heightsFrom, highestOf, postAt, wallSpot } from '../../src/world/building'
import { startStructure } from '../../src/stand-in/world'
import { Wardrobe } from '../../src/world/materials'
import { Palette } from '../../src/world/palette'
import { plainBuilding } from '../../src/world/plain'
import { LEVELS } from '../../src/world/quality'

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

test('negozio-3d, 5.1: ogni muro ha il fronte verso l’aperto, e la faccia di ogni stanza dalla sua parte', () => {
  // una stanza sola, alle colonne 5-6 e righe 5-6
  const roomAt = (col: number, row: number) => (col >= 5 && col <= 6 && row >= 5 && row <= 6 ? 1 : 0)
  const spot = (edge: Edge) => wallSpot(edge, 1, roomAt, (room) => face(room ? 'stanza' : 'fuori'))
  const front = (turn: number) => [Math.round(Math.sin(turn)), Math.round(Math.cos(turn))]
  const north = spot({ col: 5, row: 5, floor: 0, side: 'north' }), south = spot({ col: 5, row: 7, floor: 0, side: 'north' })
  const west = spot({ col: 5, row: 5, floor: 0, side: 'west' }), east = spot({ col: 7, row: 5, floor: 0, side: 'west' })
  assert.deepEqual([north, east, south, west].map(({ side }) => side), [NORTH, EAST, SOUTH, WEST])
  assert.deepEqual([north, east, south, west].map(({ turn }) => front(turn)), [[0, -1], [1, 0], [0, 1], [-1, 0]])
  // il bordo a nord della casella 5, 5 va da x 4 a x 5, sulla riga z 4
  assert.deepEqual([north.x, north.z, west.x, west.z], [4.5, 4, 4, 4.5])
  assert.deepEqual([north, east, south, west].map(({ faces }) => faces.map(({ wall }) => wall)), [['fuori', 'stanza'], ['stanza', 'fuori'], ['stanza', 'fuori'], ['fuori', 'stanza']])
  const between = wallSpot({ col: 6, row: 5, floor: 0, side: 'west' }, 1, (col) => (col < 6 ? 1 : 2), (room) => face(`stanza ${room}`))
  assert.equal(between.side, INNER)
  assert.deepEqual(between.faces.map(({ wall }) => wall), ['stanza 1', 'stanza 2'])
})

test('negozio-3d, 5.1: dove un muro gira o finisce c’è un pilastrino solo; dove tira dritto nessuno', () => {
  // l'angolo in alto a sinistra di una stanza: un muro va a est, l'altro a sud. Di fuori si vedono le facce a nord e a ovest
  assert.deepEqual(postAt([arrives(1, NORTH), arrives(2, WEST)]), { sides: (1 << NORTH) | (1 << WEST), along: face('prima 1'), across: face('prima 2') })
  assert.deepEqual(postAt([arrives(3, SOUTH), arrives(0, EAST)]), { sides: (1 << SOUTH) | (1 << EAST), along: face('dopo 3'), across: face('dopo 0') })
  assert.equal(postAt([arrives(1, NORTH), arrives(3, NORTH)]), null)
  // un divisorio che arriva in mezzo a un muro ci finisce dentro
  assert.equal(postAt([arrives(1, NORTH), arrives(3, NORTH), arrives(2, INNER)]), null)
  assert.equal(postAt([arrives(0, INNER), arrives(1, INNER), arrives(2, INNER), arrives(3, INNER)]), null)
  assert.deepEqual(postAt([arrives(0, INNER)])?.sides, 1 << INNER)
  // dritto, ma fra due lati che si alzano in momenti diversi
  assert.deepEqual(postAt([arrives(0, INNER), arrives(2, EAST)])?.sides, (1 << INNER) | (1 << EAST))
  assert.equal(postAt([]), null)
})

test('negozio-3d, 5.1: un pilastrino è alto come il più alto dei muri che ci arrivano: da un muro alto non spunta il taglio di uno basso', () => {
  const heights = highestOf([3.2, 3.2, 0.9, 3.2, 0.9], [])
  assert.equal(heights.length, 32)
  assert.equal(heights[(1 << SOUTH) | (1 << EAST)], 3.2)
  assert.equal(heights[(1 << SOUTH) | (1 << INNER)], 0.9)
  assert.deepEqual([NORTH, EAST, SOUTH, WEST, INNER].map((side) => heights[1 << side]), [3.2, 3.2, 0.9, 3.2, 0.9])
})

test('CO-07: nella pianta di partenza ogni angolo ha il suo pilastrino, una volta sola', () => {
  const building = make()
  building.show(startStructure(), 0)
  const mesh = building.group.children[0] as Mesh, rows = mesh.geometry.getAttribute('aRows'), corner = PACK.pieces.get('wall-corner')?.near.opaque
  assert.ok(corner)
  const vertices = new Map<number, number>()
  for (let i = 0; i < rows.count; i++) vertices.set(rows.getY(i), (vertices.get(rows.getY(i)) ?? 0) + 1)
  // un lato solo: muri dritti. Più lati: pilastrini. Il lato est della sala guarda lo scarico, che è all'aperto: gli angoli a sud-est sono due
  const posts = [...vertices].filter(([sides]) => ![NORTH, EAST, SOUTH, WEST, INNER].some((side) => sides === 1 << side)).map(([sides, count]) => [sides, count / (corner.at.length / 3)])
  assert.deepEqual(new Map(posts as [number, number][]), new Map([
    [(1 << NORTH) | (1 << WEST), 1], [(1 << SOUTH) | (1 << WEST), 1], [(1 << NORTH) | (1 << EAST), 1], [(1 << SOUTH) | (1 << EAST), 2],
    [(1 << INNER) | (1 << SOUTH) | (1 << EAST), 1],
  ]))
})
