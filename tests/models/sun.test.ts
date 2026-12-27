// Il sole attraverso le cose (docs/tecnica/modelli.md, 3, M32). Si prende un modello giusto, gli si toglie una faccia e si guarda se la regola se ne
// accorge. Le persone sono in people.test.ts.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { ROOT } from '../../scripts/models/catalog'
import { corner, cross, minus, readGlb, type Model, type Shape, type Vec3 } from '../../scripts/models/glb'
import { checkShade, sunThrough } from '../../scripts/models/sun'

const open = (file: string): Model => readGlb(readFileSync(path.join(ROOT, `public/models/${file}.glb`)))
const shape = (model: Model, name: string): Shape => model.shapes.get(name) ?? assert.fail(name)
/** La forma senza le facce che rispondono a `gone`: dov'è il loro centro, e da che parte guardano. */
function without(from: Shape, gone: (at: Vec3, way: Vec3) => boolean): Shape {
  const index: number[] = [], glass: number[] = []
  for (let t = 0; t < from.index.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => corner(from, from.index[t + k])), side = cross(minus(b, a), minus(c, a)), long = Math.hypot(...side)
    if (gone([0, 1, 2].map((k) => (a[k] + b[k] + c[k]) / 3) as unknown as Vec3, side.map((x) => x / long) as unknown as Vec3)) continue
    index.push(...from.index.subarray(t, t + 3))
    glass.push(from.glass[t / 3])
  }
  assert.ok(index.length < from.index.length, 'non è stato tolto niente')
  return { ...from, index: Uint32Array.from(index), glass: Uint8Array.from(glass) }
}
/** Una scatola, con gli spigoli in `low` e `high`. `bottom`: se ha il fondo. */
function box(low: Vec3, high: Vec3, bottom: boolean): Pick<Shape, 'position' | 'index'> {
  const position = Float32Array.from({ length: 24 }, (_, i) => ((Math.floor(i / 3) >> (i % 3)) & 1 ? high : low)[i % 3])
  const sides = [[0, 4, 6, 2], [1, 3, 7, 5], [2, 6, 7, 3], [0, 2, 3, 1], [4, 5, 7, 6], ...(bottom ? [[0, 1, 5, 4]] : [])]
  return { position, index: Uint32Array.from(sides.flatMap(([a, b, c, d]) => [a, b, c, a, c, d])) }
}

test('M32: una scatola senza fondo va bene se poggia a terra, e lascia passare il sole se è sospesa', () => {
  const floor = { on: { floor: 0 } }
  assert.equal(sunThrough([box([-0.2, 0, -0.2], [0.2, 0.4, 0.2], false)], floor).area, 0)
  assert.equal(sunThrough([box([-0.2, 1, -0.2], [0.2, 1.4, 0.2], true)], floor).area, 0)
  // sospesa, la luce esce da tutto il suo fondo: 40 centimetri per 40
  const { area, part } = sunThrough([box([-0.2, 1, -0.2], [0.2, 1.4, 0.2], false)], floor)
  assert.ok(area > 1500 && area < 1700, String(area))
  assert.ok(part > 0.4 && part < 0.6, String(part))
})

test('M32: la cassa, lo scaffale e il camion sono chiusi; senza una faccia di sotto, la regola lo dice', () => {
  const checkout = open('furniture/108'), shelf = open('furniture/001'), truck = open('vehicles')
  const down = (from: number, to: number) => ([, y]: Vec3, [, up]: Vec3) => up < -0.9 && y > from && y < to
  for (const [name, whole, gone] of [
    ['il cubo del numero', shape(checkout, 'far'), down(0.95, 1.1)], ['il cubo, da vicino', shape(checkout, 'near'), down(0.95, 1.1)], ['il banco', shape(checkout, 'far'), down(0.09, 0.12)],
    ['il dietro dello scaffale', shape(shelf, 'far'), ([, y, z]: Vec3, [, up]: Vec3) => up < -0.9 && y < 0.1 && z < -0.1],
    ['le ruote', shape(truck, 'truck_far'), ([x, y]: Vec3, [way]: Vec3) => y < 0.8 && Math.abs(way) > 0.99 && Math.sign(way) !== Math.sign(x) && Math.abs(x) < 0.8],
  ] as const) {
    assert.deepEqual(checkShade(name, whole), [], name)
    const [problem] = checkShade(name, without(whole, gone))
    assert.ok(problem?.rule === 'M32' && problem.text.startsWith(`${name}: il sole ci passa attraverso`), name)
  }
})

test('M32: una lettera dell’insegna può essere aperta dietro, dove tocca il pannello, ma non di lato', () => {
  const letter = shape(open('sign'), 'char_0042')
  assert.deepEqual(checkShade('B', letter, { leaning: true }), [])
  assert.notDeepEqual(checkShade('B', letter), [])
  assert.notDeepEqual(checkShade('B', without(letter, (_, [, up]) => up < -0.9), { leaning: true }), [])
})
