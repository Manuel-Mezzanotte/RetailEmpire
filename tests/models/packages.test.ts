// Il controllo delle confezioni, e tre regole degli arredi che un modello solo non basta a provare: ciò che è appeso, quante ante, dove
// comincia un'asse. Si rovina un modello giusto in un modo solo. I numeri sono riscritti a mano da docs/tecnica/modelli.md, 3.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { ROOT, table, type Row } from '../../scripts/models/catalog'
import { bounds, corner, readGlb, type Model, type Shape, type Vec3 } from '../../scripts/models/glb'
import { checkFurniture, checkShape, shapeLimit } from '../../scripts/models/rules'

const boxRow = table('forme').find(({ id }) => id === 'shape-small-box') as Row, shelfRow = table('arredi').find(({ codice }) => codice === '001') as Row
const boxFile = readFileSync(path.join(ROOT, 'public/models/shapes/shape-small-box.glb')), shelfFile = readFileSync(path.join(ROOT, 'public/models/furniture/001.glb'))
/** Larga, alta e profonda come in forme.csv, in metri. */
const SIZE: Vec3 = [0.1, 0.14, 0.06]
const each = (model: Model, change: (shape: Shape) => void): void => model.shapes.forEach(change)

/** Le frasi del controllo per una scatolina, dopo averla rovinata. */
function box(spoil: (model: Model) => void, size = SIZE): string[] {
  const model = readGlb(boxFile)
  spoil(model)
  return checkShape(model, 'shape-small-box', size, shapeLimit(boxRow)).map(({ rule, text }) => `${rule} ${text}`)
}
/** Le frasi di una regola sola per lo scaffale 001, dopo averlo rovinato. */
function shelf(rule: string, spoil: (model: Model) => void, of: Partial<Row> = {}): string[] {
  const model = readGlb(shelfFile)
  spoil(model)
  return checkFurniture(model, { ...shelfRow, ...of } as Row, null).filter((problem) => problem.rule === rule).map(({ text }) => text)
}
const move = (axis: number, by: number) => (model: Model): void => each(model, ({ position }) => { for (let i = axis; i < position.length; i += 3) position[i] += by })

test('la scatolina passa tutte le regole', () => assert.deepEqual(box(() => {}), []))

test('M1 e M2: una confezione è grande come nel catalogo, appoggiata e in mezzo', () => {
  for (const axis of [0, 1, 2]) {
    const wrong = box(() => {}, SIZE.map((size, k) => (k === axis ? size + 0.01 : size)) as unknown as Vec3)
    assert.equal(wrong.length, 1)
    assert.match(wrong[0], new RegExp(`^M1 lungo ${'xyz'[axis]} `))
  }
  assert.deepEqual(box(move(1, 0.002)), [])
  assert.match(box(move(1, 0.004)).join('\n'), /^M2 non appoggia[^\n]*$/)
  assert.match(box(move(0, 0.005)).join('\n'), /^M2 non è centrata lungo x$/)
})

test('M18: l’etichetta è dritta, non è a specchio, e c’è', () => {
  const relabel = (change: (u: number, v: number) => readonly [number, number]) => (model: Model): void => each(model, ({ uv }) => {
    if (uv) for (let i = 0; i < uv.length; i += 2) [uv[i], uv[i + 1]] = change(uv[i], uv[i + 1])
  })
  const wrong = (change: Parameters<typeof relabel>[0]): string[] => box(relabel(change))
  assert.deepEqual(wrong((u, v) => [1 - u, v]), ['M18 far: l\'etichetta è a specchio', 'M18 near: l\'etichetta è a specchio'])
  assert.deepEqual(wrong((u, v) => [1 - u, 1 - v]), ['M18 far: l\'etichetta è capovolta', 'M18 near: l\'etichetta è capovolta'])
  assert.match(wrong(() => [0.5, 0.5]).join('\n'), /^M18 far: \d+ triangoli dell'etichetta sono senza coordinate\nM18 near: \d+ triangoli/)
})

test('M4: ciò che è appeso sporge dal muro al massimo 25 centimetri', () => {
  /** Lo scaffale schiacciato contro il muro, profondo così. */
  const hung = (deep: number): string[] => shelf('M4', (model) => {
    const { low, high } = bounds(model.shapes.get('near') as Shape)
    each(model, ({ position }) => { for (let i = 2; i < position.length; i += 3) position[i] = ((position[i] - low[2]) / (high[2] - low[2])) * deep })
  }, { posa: 'parete', profondo: '0' }).filter((text) => text.startsWith('sporge'))
  assert.deepEqual(hung(0.25), [])
  assert.match(hung(0.26).join('\n'), /^sporge [^\n]* dal muro, il massimo è 25$/)
})

test('M11: al massimo quattro parti mobili', () => {
  const doors = (count: number) => (model: Model): void => {
    for (let part = 1; part <= count; part++) {
      model.points.push({ name: `pivot_${part}`, at: [0, 0, 0], data: { kind: 'turn', amount: 95, boards: [1] } })
      each(model, ({ data }) => { data[part * 4 + 1] = part })
    }
  }
  assert.deepEqual(shelf('M11', doors(4)), [])
  assert.deepEqual(shelf('M11', doors(5)), ['ha 5 parti mobili, il massimo è 4'])
})

test('M12: il bordo davanti di un’asse sta fra 5 e 22 centimetri dentro il filo', () => {
  /** L'asse resta ferma dietro e finisce a questa distanza dal filo della casella. */
  const edgeAt = (inside: number) => (model: Model): void => {
    for (const board of model.points) {
      if (!board.name.startsWith('board_')) continue
      const [wide, deep, high] = board.data.size as number[], back = board.at[2] - deep / 2, front = 0.5 - inside
      board.at = [board.at[0], board.at[1], (back + front) / 2]
      board.data.size = [wide, front - back, high]
    }
  }
  const wrong = (inside: number): string[] => shelf('M12', edgeAt(inside)).filter((text) => text.startsWith('il bordo davanti'))
  assert.deepEqual([wrong(0.22), wrong(0.051)], [[], []])
  assert.equal(wrong(0.23).length, 4)
  assert.equal(wrong(0.04).length, 4)
})

test('AS-38: un collo aperto è lo stesso collo, con le falde alzate e vuoto dentro', () => {
  for (const [name, wide, high, deep] of [['small', 0.38, 0.24, 0.28], ['medium', 0.44, 0.3, 0.33], ['large', 0.52, 0.38, 0.38]] as const) {
    const [shut, open] = ['', '--open'].map((state) => readGlb(readFileSync(path.join(ROOT, `public/models/shapes/crate-${name}${state}.glb`)))), floor = open.points.find((point) => point.name === 'board_1_1')
    const label = (model: Model) => { const near = model.shapes.get('near') as Shape, zone = model.zones.findIndex((one) => one.name === 'label'); return Array.from({ length: near.position.length / 3 }, (_, i) => i).filter((i) => near.data[i * 4] === zone).map((i) => corner(near, i)) }
    assert.deepEqual(label(open), label(shut), name)
    assert.deepEqual(open.zones.map((zone) => zone.name), shut.zones.map((zone) => zone.name))
    for (const detail of ['near', 'far']) {
      const own = open.shapes.get(detail) as Shape, { low, high: top } = bounds(own)
      // le falde: al massimo 8 centimetri per lato, perché accanto può esserci un muro
      for (const [side, half] of [[top[0], wide / 2], [-low[0], wide / 2], [top[2], deep / 2], [-low[2], deep / 2]]) assert.ok(side > half + 0.04 && side <= half + 0.08, `${name} ${detail}: ${side - half}`)
      // dall'alto, dentro la bocca, si vede solo il fondo
      const mouth = Array.from({ length: own.index.length / 3 }, (_, t) => [0, 1, 2].map((k) => corner(own, own.index[t * 3 + k]))).filter((three) => three.every(([x, , z]) => Math.abs(x) < wide / 2 - 0.005 && Math.abs(z) < deep / 2 - 0.005))
      assert.ok(mouth.length >= 2 && mouth.every((three) => three.every(([x, y, z]) => y < 0.01 || Math.abs(x) > wide / 2 - 0.01 || Math.abs(z) > deep / 2 - 0.01)), `${name} ${detail}`)
    }
    const [inside, across, free] = floor?.data.size as [number, number, number]
    assert.ok(floor && floor.at[1] < 0.01 && Math.abs(floor.at[1] + free - high) < 0.001 && inside > wide - 0.02 && inside < wide && across > deep - 0.02 && across < deep, name)
  }
})
