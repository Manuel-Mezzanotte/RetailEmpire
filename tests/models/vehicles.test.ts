// Il camion (docs/tecnica/modelli.md, 3, M31; docs/progetto, ME-34 e CO-87). Le misure sono riscritte a mano: il passaggio è largo 4 caselle, e
// lo scarico comincia al suo bordo. In fondo ci sono le automobili (AS-69).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { ROOT } from '../../scripts/models/catalog'
import { bounds, readGlb, type Model, type Shape, type Vec3 } from '../../scripts/models/glb'
import { checkVehicles, crosses, swung } from '../../scripts/models/vehicles'

const file = readFileSync(path.join(ROOT, 'public/models/vehicles.glb'))
const shapeOf = (model: Model, name: string): Shape => model.shapes.get(name) ?? assert.fail(`manca ${name}`)
const pointOf = (model: Model, name: string) => model.points.find((point) => point.name === name) ?? assert.fail(`manca ${name}`)
/** Le frasi di M31 dopo aver rovinato il camion in un modo solo. */
function after(spoil: (model: Model) => void): string[] {
  const model = readGlb(file)
  spoil(model)
  return checkVehicles(model).map(({ rule, text }) => `${rule} ${text}`)
}
/** I vertici di una parte mobile, come posti nell'elenco; 0 è ciò che sta fermo. */
const vertices = (shape: Shape, part: number): number[] => Array.from({ length: shape.position.length / 3 }, (_, i) => i).filter((i) => Math.round(shape.data[i * 4 + 1]) === part)
const BOTH = ['truck_near', 'truck_far']

test('M31: il camion di oggi va bene', () => {
  assert.deepEqual(after(() => {}), [])
  assert.deepEqual(after((model) => { model.shapes.clear() }), ['M31 manca il camion'])
})

test('M31: il camion poggia sulle ruote, e ognuna gira intorno al suo asse', () => {
  assert.deepEqual(after((model) => { pointOf(model, 'truck_pivot_1').data.radius = 0.37 }), [
    'M31 truck: la ruota 1 ha l\'asse a 400 mm da terra, e un raggio di 370 mm',
    'M31 truck: near: la ruota 1 è grande 400 mm intorno al suo asse, non 370 mm', 'M31 truck: far: la ruota 1 è grande 400 mm intorno al suo asse, non 370 mm',
  ])
  // solo da lontano, tutto più alto di 2 cm: le ruote restano in aria, e girano storte
  const raised = after((model) => { const { position } = shapeOf(model, 'truck_far'); for (let i = 1; i < position.length; i += 3) position[i] += 0.02 })
  assert.ok(raised.includes('M31 truck: far: non poggia a terra, ma a 20 mm') && raised.some((text) => /far: la ruota 2 è grande 4[12]\d mm/.test(text)), raised.join('\n'))
  assert.ok(after((model) => { const { data } = shapeOf(model, 'truck_far'); for (const i of vertices(shapeOf(model, 'truck_far'), 2)) data[i * 4 + 1] = 0 }).includes('M31 truck: far: la parte 2 ha un perno ma nessuna forma'))
  assert.ok(after((model) => { model.points.push({ name: 'truck_pivot_5', at: [0, 0, 0], data: { kind: 'turn', amount: 90 } }) }).includes('M31 truck: ha 5 parti mobili, il massimo è 4'))
})

test('M31: con le porte aperte il camion sta nel suo passaggio, e aprendosi non entrano nel cassone', () => {
  for (const name of BOTH) {
    const model = readGlb(file), shape = shapeOf(model, name)
    // chiuse si toccano in mezzo; aperte stanno contro i due fianchi, fuori dal cassone, largo 2,06 m
    for (const [part, side] of [[3, -1], [4, 1]]) {
      const { at, data } = pointOf(model, `truck_pivot_${part}`), closed = vertices(shape, part).map((i): Vec3 => [shape.position[i * 3], shape.position[i * 3 + 1], shape.position[i * 3 + 2]])
      const open = closed.map((p) => swung(p, at, Number(data.amount)))
      assert.ok(Math.min(...closed.map(([x]) => x * side)) < 0.001, `${name} ${part}: chiusa non arriva in mezzo`)
      assert.ok(open.every(([x]) => x * side > 1.02 && x * side < 1.3), `${name} ${part}: aperta sta fra ${Math.min(...open.map(([x]) => x * side))} e ${Math.max(...open.map(([x]) => x * side))}`)
    }
  }
  const turned = (amounts: [number, number]) => after((model) => { amounts.forEach((amount, k) => { pointOf(model, `truck_pivot_${k + 3}`).data.amount = amount }) })
  assert.ok(turned([-95, 95]).includes('M31 truck: near: una porta, aprendosi, entra nel cassone'))                  // si fermano nello stesso posto, ma ci arrivano da dentro
  assert.ok(turned([180, -180]).some((text) => /near: con le porte aperte è 4\.\d\d × /.test(text)))                 // spalancate di lato
  assert.ok(turned([90, -90]).some((text) => /near: con le porte aperte è 2\.\d\d × 7\.\d\d m, il massimo è 2.6 × 7/.test(text)))
  assert.deepEqual(after((model) => { pointOf(model, 'truck_pivot_4').data.kind = 'slide' }), ['M31 truck: near: le porte dietro sono 1, non 2', 'M31 truck: far: le porte dietro sono 1, non 2'])
  const moved = after((model) => { for (const name of BOTH) { const { position } = shapeOf(model, name); for (let i = 0; i < position.length; i += 3) position[i] += 0.3 } })
  assert.ok(moved.includes('M31 truck: near: l’origine non è al centro'), moved.join('\n'))
})

test('M31: da dietro si vede ciò che è rimasto a bordo', () => {
  const load = (change: (data: Record<string, unknown>) => void) => after((model) => { change(pointOf(model, 'truck_load_1').data) })
  const lost = BOTH.map((name) => `M31 truck: ${name.slice(6)}: non dice dove sta il carico, o da che parte si guarda`)
  assert.deepEqual(load((data) => { delete data.back }), lost)
  assert.deepEqual(load((data) => { data.size = [1.88, 4.28] }), lost)
  assert.deepEqual(after((model) => { model.points.splice(model.points.findIndex(({ name }) => name === 'truck_load_1'), 1) }), lost)
  assert.ok(load((data) => { data.size = [1.88, 5, 1.8] }).includes('M31 truck: near: dove sta il carico c’è già qualcosa'))
  assert.deepEqual(after((model) => { const load = pointOf(model, 'truck_load_1'), [x, y, z] = load.at; load.at = [x, y + 0.05, z] }), BOTH.map((name) => `M31 truck: ${name.slice(6)}: il carico non poggia sul pianale`))
  // un bordo in fondo al pianale, alto 14 cm in un punto solo e con gli angoli fuori dalla larghezza del carico
  const edge = after((model) => {
    const shape = shapeOf(model, 'truck_near'), [a, b, c] = Array.from({ length: shape.index.length / 3 }, (_, t) => [0, 1, 2].map((k) => shape.index[t * 3 + k])).find((own) => own.every((i) => Math.round(shape.data[i * 4 + 1]) === 0))!
    for (const [i, p] of [[a, [-1, 0.86, -3]], [b, [1, 0.86, -3]], [c, [0, 1, -3]]] as const) shape.position.set(p, i * 3)
  })
  assert.ok(edge.includes('M31 truck: near: dietro al carico c’è qualcosa che lo copre, anche con le porte aperte'), edge.join('\n'))
  assert.ok(after((model) => { for (const part of [3, 4]) pointOf(model, `truck_pivot_${part}`).data.amount = 0 }).includes('M31 truck: far: dietro al carico c’è qualcosa che lo copre, anche con le porte aperte'))
})

test('M31: un triangolo entra in una scatola anche quando i suoi angoli sono tutti fuori', () => {
  const low: Vec3 = [0, 0, 0], high: Vec3 = [1, 1, 1]
  assert.ok(crosses([[-5, 0.5, 0.5], [5, 0.5, 0.4], [5, 0.5, 0.6]], low, high))
  assert.ok(crosses([[0.4, 0.5, 0.5], [0.6, 0.5, 0.5], [0.5, 0.6, 0.5]], low, high))
  assert.ok(!crosses([[-1, 0.5, 0.5], [0.5, 0.5, 2.6], [-1, 0.5, 2.6]], low, high))                                    // passa davanti a uno spigolo senza toccarlo
  assert.ok(!crosses([[0, 1.1, 0], [1, 1.1, 0], [0, 1.1, 1]], low, high))
  // novanta gradi in senso antiorario, visto dall'alto: ciò che sta a destra va verso il fondo, ciò che sta davanti va a destra
  const [x, y, z] = swung([2, 7, 3], [1, 0, 1], 90)
  assert.ok(Math.abs(x - 3) < 1e-9 && y === 7 && Math.abs(z) < 1e-9)
})

test('M31: il camion è lungo circa sei metri, largo poco più di due e alto meno di tre, e i suoi colori non sono di un’azienda', () => {
  const model = readGlb(file), { low, high } = bounds(shapeOf(model, 'truck_near'))
  assert.ok(high[2] - low[2] > 5.8 && high[2] - low[2] < 6.6 && high[0] - low[0] > 2 && high[0] - low[0] < 2.4 && high[1] > 2.6 && high[1] < 2.9)
  // AS-19: lo scarico non porta i colori del negozio, e i cinque di AS-17 restano riconoscibili come suoi
  for (const { start } of model.zones) assert.ok(/^#[0-9a-f]{6}$/.test(start) && !['#008577', '#ff9433', '#225787', '#a73d63', '#6b599b'].includes(start), start)
})

test('M31, AS-69: l’automobile sta nel suo posto di 3 × 5 caselle, poggia su due assi che girano, e cambia colore in una zona sola', () => {
  const model = readGlb(file), pivots = model.points.filter(({ name }) => name.startsWith('car_small_pivot_'))
  assert.deepEqual(pivots.map(({ data }) => data.kind), ['roll', 'roll'])
  for (const name of ['car_small_near', 'car_small_far']) {
    const shape = shapeOf(model, name), { low, high } = bounds(shape), paint = model.zones.findIndex((zone) => zone.name === 'paint')
    assert.ok(high[0] - low[0] < 2.1 && high[2] - low[2] < 4 && high[1] > 1.4 && high[1] < 1.6, `${name}: ${low} ${high}`)
    assert.ok(Math.abs(low[0] + high[0]) < 0.01 && Math.abs(low[2] + high[2]) < 0.06, `${name}: l’origine non è al centro`)
    // la vernice è la sua: il camion non la usa, e la carrozzeria non prende i colori del camion
    const zones = (piece: string): Set<number> => new Set(Array.from({ length: shapeOf(model, piece).position.length / 3 }, (_, i) => Math.round(shapeOf(model, piece).data[i * 4])))
    assert.ok(zones(name).has(paint) && !zones(name).has(model.zones.findIndex((zone) => zone.name === 'cab')) && !zones(name.replace('car_small', 'truck')).has(paint))
  }
  // con le ruote più grandi di come sono disegnate, l’auto si fa notare
  const wrong = after((spoiled) => { pointOf(spoiled, 'car_small_pivot_2').data.radius = 0.4 })
  assert.ok(wrong.some((text) => text.startsWith('M31 car_small: la ruota 2 ha l\'asse a 315 mm')), wrong.join('\n'))
})
