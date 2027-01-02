// Le casse (docs/tecnica/modelli.md, 3: M12, M14 e M29). Si prende la cassa compatta, la si rovina in un modo solo e si guarda se la
// regola se ne accorge. I numeri sono riscritti a mano dai documenti.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { ROOT, table, type Row } from '../../scripts/models/catalog'
import { bounds, readGlb, type Model, type Point, type Shape } from '../../scripts/models/glb'
import { checkFurniture } from '../../scripts/models/rules'

const row = table('arredi').find((r) => r.codice === '108') as Row
const file = readFileSync(path.join(ROOT, 'public/models/furniture/108.glb'))
/** Che cosa dicono le regole della cassa compatta, dopo averla rovinata. */
function after(spoil: (model: Model) => void, of: Row = row): string[] {
  const model = readGlb(file)
  spoil(model)
  return checkFurniture(model, of, null).map(({ rule, text }) => `${rule} ${text}`)
}
const point = (model: Model, name: string) => model.points.find((p) => p.name === name) as Point
const without = (name: string) => (model: Model) => { model.points = model.points.filter((p) => p.name !== name) }

test('la cassa compatta passa tutte le regole', () => {
  assert.deepEqual(after(() => {}), [])
})

test('si paga alla prima casella da sinistra del fronte, chi serve sta di fronte, e il nastro va verso destra', () => {
  for (const [code, cells] of [['108', 1], ['109', 2], ['110', 4], ['111', 1]] as const) {
    const model = readGlb(readFileSync(path.join(ROOT, `public/models/furniture/${code}.glb`)))
    const at = (name: string) => point(model, name).at, first = -cells / 2 + 0.5, goods = point(model, 'goods_1').data.size as number[]
    assert.ok(Math.abs(at('take_1')[0] - first) < 0.001 && Math.abs(at(`staff_${cells}`)[0] - first) < 0.001, code)
    assert.ok(Math.abs(at('pay_1')[0] - (first + 0.12)) < 0.05, `${code}: il lettore delle carte non è davanti a take_1`)
    assert.ok(Math.abs(at('board_1_1')[0] - first) < 0.5, `${code}: le buste non sono da chi serve`)
    if (cells > 1) assert.ok(goods[0] > cells - 0.9 && at('goods_1')[0] - goods[0] / 2 > first, `${code}: il nastro è ${goods[0]} m`)
  }
})

test('M12: il ripiano di una cassa è delle buste, senza cartellino, e ci sta la pila intera', () => {
  assert.deepEqual(after((model) => { model.points.push({ name: 'price_1', at: [0, 1, 0], data: {} }) }), ['M12 il ripiano 1 è delle buste: non ha un cartellino'])
  const size = (...measures: number[]) => (model: Model) => { point(model, 'board_1_1').data.size = measures }
  assert.deepEqual(after(size(0.32, 0.2, 0.3)), [])
  assert.deepEqual(after(size(0.31, 0.2, 0.3)), ['M12 board_1_1 è 31 cm × 20 cm: un mazzetto di buste è 32 cm × 20 cm'])
  assert.deepEqual(after(size(0.32, 0.19, 0.3)), ['M12 board_1_1 è 32 cm × 19 cm: un mazzetto di buste è 32 cm × 20 cm'])
  assert.deepEqual(after(size(0.32, 0.2, 0.29)), ['M12 board_1_1 ha 29 cm liberi sopra, ne servono 30 cm'])
  // un altro arredo dello stesso posto il cartellino lo vuole
  assert.ok(after(() => {}, { ...row, categoria: 'Scaffalature' }).includes('M12 il ripiano 1 non ha il cartellino'))
})

test('AS-149: dieci mazzetti stanno uno sull’altro nel posto delle buste', () => {
  const bundle = readGlb(readFileSync(path.join(ROOT, 'public/models/shapes/shape-bag-bundle.glb'))), { low, high } = bounds(bundle.shapes.get('near') as Shape)
  const [wide, deep, tall] = point(readGlb(file), 'board_1_1').data.size as number[]
  assert.ok(high[0] - low[0] <= wide && high[2] - low[2] <= deep && 10 * (high[1] - low[1]) <= tall)
})

test('M14: alla cassa il cliente non prende niente, chi serve usa le buste', () => {
  assert.deepEqual(after((model) => { point(model, 'take_1').data.boards = [1] }), ['M14 da take_1 si usano i ripiani 1, per PA-124 nessuno'])
  assert.deepEqual(after((model) => { point(model, 'staff_1').data.boards = [] }), ['M14 da staff_1 si usano i ripiani nessuno, per PA-124 1'])
})

test('M29: di una cassa si sa dove compare la spesa e dove si paga', () => {
  assert.deepEqual(after(without('goods_1')), ['M29 manca il posto della spesa goods_1, o è più piccolo di 30 × 25 cm'])
  assert.deepEqual(after((model) => { point(model, 'goods_1').data.size = [0.29, 0.32] }), ['M29 manca il posto della spesa goods_1, o è più piccolo di 30 × 25 cm'])
  const move = (name: string, axis: number, by: number) => (model: Model) => { const at = [...point(model, name).at] as [number, number, number]; at[axis] += by; point(model, name).at = at }
  assert.deepEqual(after(move('goods_1', 1, 0.01)), ['M29 goods_1 non è posato su un piano, o sopra non ha 30 cm liberi'])
  assert.deepEqual(after(move('goods_1', 0, 0.3)), ['M29 goods_1 non è posato su un piano, o sopra non ha 30 cm liberi'])         // finisce sotto il lettore delle carte
  for (const axis of [0, 1, 2]) assert.deepEqual([0.045, 0.055].map((by) => after(move('pay_1', axis, by)).length), [0, 1], `asse ${axis}`)
  assert.deepEqual(after(without('pay_1')), ['M29 pay_1 manca, o la mano di chi paga non ci arriva'])
  assert.deepEqual(point(readGlb(file), 'pay_1').at.map((x) => Math.round(x * 100)), [12, 88, 44])                                // il cliente sta a un metro dal centro e guarda la cassa
})

test('M29: il numero si legge da davanti e da dietro, ed è appoggiato al suo cubo', () => {
  assert.deepEqual(after(without('text_3')), ['M29 il numero della cassa non si legge da davanti e da dietro'])
  assert.deepEqual(after((model) => { point(model, 'text_1').data.show = 'state' }), ['M29 il numero della cassa non si legge da davanti e da dietro'])
  assert.deepEqual(after((model) => { point(model, 'text_2').data.turn = 270 }), ['M29 text_2 non è appoggiato a una faccia che lo contiene tutto'])
  assert.deepEqual(after((model) => { point(model, 'text_4').data.size = [0.25, 0.16] }), ['M29 text_4 non è appoggiato a una faccia che lo contiene tutto'])
  assert.deepEqual(after((model) => { delete point(model, 'text_1').data.size }), ['M29 text_1 non ha le misure'])
  const [x, y, z] = point(readGlb(file), 'text_1').at
  assert.deepEqual([0.0005, 0.004].map((by) => after((model) => { point(model, 'text_1').at = [x, y, z + by] }).length), [0, 1])
})
