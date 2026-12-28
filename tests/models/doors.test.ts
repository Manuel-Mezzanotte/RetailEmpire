// Chi apre un'anta (docs/tecnica/modelli.md, 3, M19; 8.5): il corpo non entra nell'anta che gira, e due persone alle due ante dello stesso frigo non
// si toccano. Le misure si prendono negli assi del frigo 017, con le ante aperte quanto dice `motions.json` a ogni istante.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { ROOT } from '../../scripts/models/catalog'
import { posed, worn } from '../../scripts/models/gestures'
import { corner, readGlb, type Model, type Shape, type Take, type Vec3 } from '../../scripts/models/glb'
import written from '../../src/shared/motions.json'

const open = (file: string): Model => readGlb(readFileSync(path.join(ROOT, `public/models/${file}.glb`)))
const people = open('people'), fridge = open('furniture/017'), motions = written as unknown as Record<string, { readonly door: readonly [number, number, number, number] }>
const LEVELS = ['low', 'mid', 'high'], STEPS = 60
const smooth = (from: number, to: number, t: number): number => { const k = Math.min(1, Math.max(0, (t - from) / (to - from))); return k * k * (3 - 2 * k) }

/** Le due ante: la cerniera, da che parte vanno, quanto sono larghe e fra quali quote; e chi le apre, che le sta davanti. */
const doors = [1, 2].map((part) => {
  const near = fridge.shapes.get('near') as Shape, hinge = fridge.points.find(({ name }) => name === `pivot_${part}`), stand = fridge.points.find(({ name }) => name === `take_${part}`)
  assert.ok(hinge && stand)
  const own = Array.from({ length: near.position.length / 3 }, (_, i) => i).filter((i) => near.data[i * 4 + 1] === part).map((i) => corner(near, i))
  const across = own.map(([x]) => x - hinge.at[0]), out = own.map(([, , z]) => z - hinge.at[2]), heights = own.map(([, y]) => y), way = Math.sign(across.reduce((sum, x) => sum + x, 0))
  return { hinge: hinge.at, stand: stand.at, way, side: way > 0 ? 'left' : 'right', wide: Math.max(...across.map((x) => x * way)), low: Math.min(...heights), high: Math.max(...heights), back: Math.min(...out), thick: 0.02 }
})
type Door = (typeof doors)[number]

/** I punti di chi apre quest'anta, in un istante del gesto. `stout`: 0 una persona media, 1 una molto robusta. */
function body(door: Door, level: string, t: number, outfit: readonly string[], stout: number): { readonly at: Vec3; readonly bone: string }[] {
  const take = people.takes.find(({ name }) => name === `door_${door.side}_${level}`) as Take, pose = posed(people, take, t * take.seconds)
  return outfit.flatMap((name) => {
    const shape = worn(people, people.shapes.get(`${name}_near`) as Shape, pose, stout)
    // chi prende guarda il frigo: la sua destra è dalla parte opposta a quella del frigo
    return Array.from({ length: shape.position.length / 3 }, (_, i) => { const [x, y, z] = corner(shape, i); return { at: [door.stand[0] - x, y, door.stand[2] - z] as Vec3, bone: shape.bones?.[i] ?? '' } })
  })
}
/** Quanto passa fra un punto e l'anta aperta di `angle`; sotto zero, di quanto ci è dentro. */
function gap({ hinge, way, wide, low, high, back, thick }: Door, [x, y, z]: Vec3, angle: number): number {
  if (y < low || y > high) return Infinity
  const dx = (x - hinge[0]) * way, dz = z - hinge[2], along = dx * Math.cos(angle) + dz * Math.sin(angle), out = dz * Math.cos(angle) - dx * Math.sin(angle)
  const [a, b] = [Math.max(along - wide, -along), Math.max(out - thick, back - out)]
  return a > 0 || b > 0 ? Math.hypot(Math.max(a, 0), Math.max(b, 0)) : Math.max(a, b)
}
/** Ciò che sporge di più nel guardaroba: la felpa, la gonna, i capelli larghi. Gli altri pezzi, guardati uno per uno, stanno più in dentro. */
const OUTFITS = [['body', 'hair_bob', 'top_hoodie', 'pants_skirt', 'shoes_boots'], ['body', 'hair_curls', 'top_vest', 'pants_shorts', 'shoes_low']]

test('M19: chi apre un’anta non ci entra mai per più di un centimetro, nemmeno se è molto robusto', () => {
  for (const door of doors) for (const level of LEVELS) for (const stout of [0, 1]) for (const outfit of OUTFITS) for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS, times = motions[`door_${door.side}_${level}`].door, angle = ((smooth(times[0], times[1], t) - smooth(times[2], times[3], t)) * 95 * Math.PI) / 180
    for (const { at, bone } of body(door, level, t, outfit, stout)) {
      if (/^hand/.test(bone) && t < 0.24) continue                      // finché la tira, e mentre la lascia, la mano è sulla maniglia
      const free = gap(door, at, angle)
      assert.ok(free > -0.01, `door_${door.side}_${level}, istante ${t.toFixed(2)}: ${bone} è dentro l’anta di ${(-free * 100).toFixed(1)} cm, a ${at[1].toFixed(2)} m da terra`)
    }
  }
})

test('M19: due persone insieme alle due ante di un frigo non si toccano mai, in nessuna coppia di istanti', () => {
  const CELL = 0.06, [one, other] = doors
  /** Fin dove arriva una persona verso l'altra anta, a ogni altezza e profondità, a quadretti di sei centimetri. */
  const reach = (door: Door, level: string, stout: number, outfit: readonly string[]): Map<number, number>[] => Array.from({ length: 31 }, (_, i) => {
    const far = new Map<number, number>()
    for (const { at: [x, y, z], bone } of body(door, level, i / 30, outfit, stout)) {
      if (/^hand/.test(bone)) continue                                  // le due maniglie sono a nove centimetri: le mani si sfiorano, a due altezze diverse
      const key = Math.round(y / CELL) * 1000 + Math.round(z / CELL)
      far.set(key, Math.max(far.get(key) ?? -Infinity, x * door.way))
    }
    return far
  })
  /** Quanto resta fra i due nel momento peggiore, se stanno più vicini di `closer`. */
  const least = (closer = 0): number => {
    let free = Infinity
    for (const stout of [0, 1]) for (const outfit of OUTFITS) {
      const [left, right] = [one, other].map((door) => LEVELS.flatMap((level) => reach(door, level, stout, outfit)))
      for (const a of left) for (const b of right) for (const [key, x] of a) free = Math.min(free, -x - (b.get(key) ?? -Infinity) - closer)
    }
    return free
  }
  assert.ok(least() > 0, `${(least() * 100).toFixed(1)} cm`)
  assert.ok(least(0.05) < 0)
})
