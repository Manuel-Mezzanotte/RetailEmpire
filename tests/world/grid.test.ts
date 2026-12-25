import assert from 'node:assert/strict'
import test from 'node:test'
import { getFurniture } from '@/catalog'
import type { Facing } from '@/shared/basics'
import { lot } from '@/shared/basics'
import { cellAt, cellsOf, edgeLine, edgeNear, fromGround, landOf, standing, toGround } from '../../src/world/grid'

const FRIDGE = getFurniture('fridge-double-door')
const at = (facing: Facing) => ({ ...lot(12, 11), facing })
const names = (facing: Facing) => cellsOf(at(facing), FRIDGE).map(({ col, row }) => `${col},${row}`)

test('modelli, 3.1: il frigo a due porte sulla (60, 77) ha il centro a 60 e 76,5 se guarda a sud, a 59,5 e 77 se guarda a est', () => {
  const south = standing(at(2), FRIDGE), east = standing(at(1), FRIDGE)
  assert.deepEqual([south.x, south.z, south.turn], [60, 76.5, 0])
  assert.deepEqual([east.x, east.z, east.turn], [59.5, 77, Math.PI / 2])
})

test('CO-03, CO-04: girando un frigo 2 × 1 la sua casella resta la stessa, e larghezza e profondità si scambiano', () => {
  assert.deepEqual(names(2), ['60,77', '61,77'])
  assert.deepEqual(names(0), ['60,77', '61,77'])
  assert.deepEqual(names(1), ['60,77', '60,78'])
  assert.deepEqual(names(3), ['60,77', '60,78'])
})

test('CO-03: il fronte guarda davvero da quella parte, in tutti e quattro i versi', () => {
  // un punto un metro davanti al centro, e uno un metro a destra di chi guarda il fronte
  const expected: Record<Facing, [x: number, z: number, rightX: number, rightZ: number]> = {
    0: [60, 75.5, 59, 76.5], 1: [60.5, 77, 59.5, 76], 2: [60, 77.5, 61, 76.5], 3: [58.5, 77, 59.5, 78],
  }
  for (const facing of [0, 1, 2, 3] as const) {
    const spot = standing(at(facing), FRIDGE), front = toGround(spot, 0, 1), right = toGround(spot, 1, 0)
    assert.deepEqual([front.x, front.z, right.x, right.z].map((n) => Math.round(n * 100) / 100), expected[facing], `verso ${facing}`)
    const back = fromGround(spot, front.x, front.z)
    assert.ok(Math.abs(back.x) < 1e-9 && Math.abs(back.z - 1) < 1e-9)
  }
})

test('CO-44: una cosa appesa sta contro il muro alle sue spalle, non in mezzo alla casella', () => {
  const spots = ([0, 1, 2, 3] as const).map((facing) => { const { x, z } = standing(at(facing), { width: 1, depth: 0 }); return [x, z] })
  assert.deepEqual(spots, [[59.5, 77], [59, 76.5], [59.5, 76], [60, 76.5]])
})

test('CO-05: il bordo più vicino a un punto è il lato nord o ovest di una casella, e si sa da che parte lo si guarda', () => {
  assert.deepEqual(edgeNear(59.5, 76.125, 0), { edge: { col: 60, row: 77, floor: 0, side: 'north' }, side: 1, distance: 0.125 })
  assert.deepEqual(edgeNear(59.5, 75.875, 0), { edge: { col: 60, row: 77, floor: 0, side: 'north' }, side: 0, distance: 0.125 })
  assert.deepEqual(edgeNear(59.875, 76.5, 0), { edge: { col: 61, row: 77, floor: 0, side: 'west' }, side: 0, distance: 0.125 })
  assert.deepEqual(edgeLine({ col: 60, row: 77, floor: 0, side: 'west' }, 2), { x1: 59, z1: 76, x2: 59, z2: 78 })
})

test('formati, 1: il punto (59,5; 76,5) sta nella casella (60, 77), e così tutto il metro intorno', () => {
  for (const [x, z] of [[59, 76], [59.5, 76.5], [59.999, 76.999]]) assert.deepEqual(cellAt(x, z, 0), { col: 60, row: 77, floor: 0 })
  assert.deepEqual(cellAt(60, 77, 0), { col: 61, row: 78, floor: 0 })
})

test('CO-14: il lotto di partenza va da 48 a 72 metri e da 66 a 84; con il medio a ovest ci si allarga fino a 36', () => {
  assert.deepEqual(landOf([0]), { minX: 48, maxX: 72, minZ: 66, maxZ: 84 })
  assert.deepEqual(landOf([]), landOf([0]))
  assert.deepEqual(landOf([0, 3]), { minX: 36, maxX: 72, minZ: 36, maxZ: 84 })
})
