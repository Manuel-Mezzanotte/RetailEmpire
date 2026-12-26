// Il muro sotto il puntatore, con un pezzo di muro in mano (docs/tecnica/negozio-3d.md, 6.2). Il confronto è con un conto più lento e più
// semplice: si cammina lungo lo sguardo a passi di tre millimetri, e il primo muro in cui si entra è quello che si vede.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Edge } from '../../src/shared/basics'
import { getStructure } from '../../src/catalog'
import { Camera } from '../../src/world/camera'
import { edgeKey } from '../../src/world/grid'
import { wallUnder } from '../../src/world/picking'
import { WallMap } from '../../src/world/walls'
import { startStructure } from './shop'

interface Point { x: number; y: number; z: number }
/** I numeri dei muri, a mano: alti 3,2 metri; quelli esterni spessi 16 cm, tutti verso fuori; quelli fra due stanze 8, a cavallo della linea. */
const HIGH = 3.2, OUTSIDE = 0.16, HALF = 0.04
const structure = startStructure(), walls = new WallMap(structure)
/** I muri del negozio, tutti alti uguale. */
const up = (high: number) => (edge: Edge) => { const wall = walls.at(edge); return wall && { into: wall.into, high } }

/** Bordo per bordo, il muro come sta davvero: la pianta di CO-07 riscritta a mano, dal lato di fuori di ogni bordo. */
const boxes = structure.edges.flatMap(({ edge, piece }) => Array.from({ length: getStructure(piece).width ?? 1 }, (_, i) => {
  const north = edge.side === 'north', one: Edge = north ? { ...edge, col: edge.col + i } : { ...edge, row: edge.row + i }
  const line = (north ? one.row : one.col) - 1, start = (north ? one.col : one.row) - 1
  // a sud e a est del muro si è fuori: la sala finisce alla riga 77 e alla colonna 61, il retro alla riga 72 e alla colonna 68
  const inner = north ? false : line === 61 && one.row <= 72, after = north ? line >= 72 : line >= 61
  const from = inner ? line - HALF : after ? line : line - OUTSIDE, to = inner ? line + HALF : after ? line + OUTSIDE : line
  return { edge: one, north, from, to, start, line }
}))
/** Che muro si vede guardando da `eye` verso un punto per terra, se tutti sono alti `high`. */
function walk(eye: Point, ground: { x: number; z: number }, high: number): Edge | null {
  const long = Math.hypot(ground.x - eye.x, eye.y, ground.z - eye.z), steps = Math.ceil(long / 0.003)
  // sopra i muri non c’è niente: si parte da lì
  for (let i = Math.floor(steps * Math.max(0, 1 - high / eye.y)); i <= steps; i++) {
    const part = i / steps, x = eye.x + (ground.x - eye.x) * part, y = eye.y * (1 - part), z = eye.z + (ground.z - eye.z) * part
    const here = boxes.find(({ north, from, to, start }) => (north ? z : x) >= from && (north ? z : x) <= to && (north ? x : z) >= start && (north ? x : z) < start + 1)
    if (here && y <= high) return here.edge
  }
  return null
}
/** Una sequenza fissa di numeri fra 0 e 1. */
function dice(seed: number): () => number { return () => (seed = (seed * 48_271) % 2_147_483_647) / 2_147_483_647 }

test('negozio-3d, 6.2: con un pezzo di muro in mano si sceglie il muro che si vede, da ogni lato e a ogni distanza', () => {
  const next = dice(11), camera = new Camera(), seen = new Set<string>()
  camera.resize(1280, 800)
  camera.setLot({ minX: 48, maxX: 72, minZ: 66, maxZ: 84 })
  let checked = 0
  for (const high of [HIGH, 0.9]) for (let i = 0; i < 600; i++) {
    camera.place({ x: 52 + next() * 14, z: 68 + next() * 10, distance: 8 + next() * 30, turn: next() * Math.PI * 2, floor: 0 })
    const x = next() * 1280, y = next() * 800, ground = camera.ground(x, y), eye = camera.eye()
    if (!ground) continue
    const edge = walk(eye, ground, high), found = wallUnder({ eye, ground }, 0, up(high))
    // chi sfiora la cima per un centimetro può vedere il muro o ciò che c'è dietro: vanno bene tutti e due
    const [lower, higher] = [high - 0.01, high + 0.01].map((other) => walk(eye, ground, other))
    if ((lower && edgeKey(lower)) !== (higher && edgeKey(higher))) continue
    checked++
    assert.equal(found && edgeKey(found.edge), edge && edgeKey(edge), `da ${JSON.stringify(eye)} verso ${JSON.stringify(ground)}`)
    if (edge && found) {
      seen.add(edgeKey(edge))
      // da che lato lo si guarda: 0 da nord o da ovest
      assert.equal(found.side, (edge.side === 'north' ? eye.z < edge.row - 1 : eye.x < edge.col - 1) ? 0 : 1)
    }
  }
  assert.ok(checked > 700 && seen.size > 50, `${checked} sguardi, ${seen.size} muri diversi`)
})

test('negozio-3d, 6.2: dove non c’è un muro davanti si resta sul pavimento, e ciò che è sopra il taglio non ferma lo sguardo', () => {
  const eye = { x: 55, y: 20, z: 95 }
  // il muro a sud della sala sta fra la riga 77 e la 78. Lo sguardo gli passa sopra o lo prende secondo quanto è alto
  const low = { x: 55, z: 75 }
  const { part, ...seen } = wallUnder({ eye, ground: low }, 0, up(3.2)) ?? assert.fail('il muro non si prende')
  assert.deepEqual(seen, { edge: { col: 56, row: 78, floor: 0, side: 'north' }, side: 1 })
  // la sua faccia di fuori sta 16 cm più a sud della riga 77
  assert.ok(Math.abs(95 + (75 - 95) * part - 77.16) < 1e-9, `lo sguardo arriva a z ${95 - 20 * part}`)
  assert.equal(wallUnder({ eye, ground: low }, 0, up(0.9)), null)
  assert.equal(wallUnder({ eye, ground: low }, 0, () => null), null)
  // il bordo porta il piano che si guarda
  assert.equal(wallUnder({ eye, ground: low }, 2, () => ({ into: [0.04, 0.04], high: 3.2 }))?.edge.floor, 2)
})

test('negozio-3d, 6.2: un muro si prende anche guardandolo dritto, senza spostarsi di lato', () => {
  assert.deepEqual(wallUnder({ eye: { x: 55.5, y: 20, z: 95 }, ground: { x: 55.5, z: 76 } }, 0, up(3.2))?.edge, { col: 56, row: 78, floor: 0, side: 'north' })
  assert.deepEqual(wallUnder({ eye: { x: 30, y: 20, z: 70.5 }, ground: { x: 50, z: 70.5 } }, 0, up(3.2))?.edge, { col: 50, row: 71, floor: 0, side: 'west' })
})
