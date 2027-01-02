// Che cosa ferma `npm run world:limits` (docs/tecnica/negozio-3d.md, 9): i limiti di `full-plan`, riscritti a mano.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LIMITS, broken, slower, type Measures, type Row } from '../../scripts/world/judge'

const VIEWS = ['near', 'normal', 'far']
const row = (quality: Row['quality'], view: string, more: Partial<Row> = {}): Row => {
  const [width, height] = quality === 'high' ? [3840, 2160] : quality === 'medium' ? [2880, 1620] : [1920, 1080]
  return { quality, view, ms: 2, calls: 60, triangles: 300_000, memory: 60_000_000, width, height, ...more }
}
/** Nove misure buone, tranne ciò che si cambia in quelle di una qualità. */
const measures = (changed: Row['quality'] = 'high', more: Partial<Row> = {}, all: Partial<Measures> = {}): Measures => ({
  card: 'ANGLE (Apple, ANGLE Metal Renderer: Apple M4)', browser: '', window: [1920, 1080], people: 50, script: 0,
  rows: (['high', 'medium', 'low'] as const).flatMap((quality) => VIEWS.map((view) => row(quality, view, quality === changed ? more : {}))), ...all,
})

test('negozio-3d, 9: al limite si passa, appena sopra no: 6, 4 e 3 millesimi, 180 chiamate in Alta e 130 nelle altre, 800.000 e 500.000 triangoli', () => {
  assert.deepEqual(broken(measures()), [])
  for (const [quality, ms, triangles, calls] of [['high', 6, 800_000, 180], ['medium', 4, 500_000, 130], ['low', 3, 500_000, 130]] as const) {
    assert.deepEqual(broken(measures(quality, { ms, triangles, calls })), [], quality)
    assert.equal(broken(measures(quality, { ms: ms + 0.01 })).length, 3, quality)
    assert.equal(broken(measures(quality, { triangles: triangles + 1 })).length, 3, quality)
    assert.equal(broken(measures(quality, { calls: calls + 1 })).length, 3, quality)
  }
})

test('negozio-3d, 9: le scene con la gente finta tengono i limiti di prima: 130 chiamate per la «50» in ogni qualità, 260 per la «400»', () => {
  for (const [scene, calls] of [['50', 130], ['100', 130], ['200', 180], ['400', 260]] as const) for (const quality of ['high', 'medium', 'low'] as const) assert.equal(LIMITS[scene][quality].calls, calls, scene)
})

test('negozio-3d, 9: una misura che non vale ferma anche lei: senza scheda vera, con meno punti, con una riga che manca o un numero che non c’è', () => {
  assert.match(broken(measures('high', {}, { card: 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device))' })).join(), /scheda/)
  assert.match(broken(measures('high', { width: 1920, height: 1080 })).join(), /1920 × 1080 punti invece di 3840 × 2160/)
  assert.match(broken(measures('high', {}, { rows: [] })).join(), /0 invece di 9/)
  assert.equal(broken(measures('low', { ms: NaN })).length, 3)
})

test('negozio-3d, 9: si nota ciò che peggiora di oltre un quinto dall’ultima unione, e non il rumore', () => {
  const before = measures('high', { ms: 4 })
  assert.deepEqual(slower(measures('high', { ms: 4.7 }), before), [])
  assert.equal(slower(measures('high', { ms: 4.9 }), before).length, 3)
  assert.equal(slower(measures('low', { calls: 73, ms: 2.45 }), measures()).length, 3)
  assert.match(slower(measures('low', { memory: 80_000_000 }), measures()).join(), /low near: memory/)
  // su un altro computer i tempi sono altri, le chiamate no
  assert.equal(slower(measures('high', { ms: 9, calls: 90 }, { card: 'NVIDIA' }), measures()).length, 3)
})
