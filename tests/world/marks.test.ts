// I segni per terra: la strada tratteggiata del proprietario.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dashes } from '../../src/world/marks'

const LONG = 0.28, GAP = 0.22
const at = (points: readonly (readonly [x: number, z: number])[]) => points.map(([x, z]) => ({ x, z }))
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9

test('AS-88: i trattini sono tutti interi, uno ogni mezzo metro, e nessuno sta in una curva', () => {
  // due metri a est, una curva, tre metri a sud: una casella alla volta, come li dà la strada
  const road = at([[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [2, 3]]), marks = dashes(road, LONG, GAP)
  assert.equal(marks.length, 4 + 6)
  const east = marks.filter(({ z }) => near(z, 0)).map(({ x }) => x).sort(), south = marks.filter(({ x }) => near(x, 2)).map(({ z }) => z).sort()
  assert.ok(east.every((x, i) => near(x, 0.25 + i * 0.5)), east.join())
  assert.ok(south.every((z, i) => near(z, 0.25 + i * 0.5)), south.join())
  // ognuno guarda lungo la sua strada: a est o a ovest i primi, a nord o a sud gli altri
  for (const { x, z, turn } of marks) assert.ok(near(Math.abs(near(z, 0) && x < 2 ? Math.sin(turn) : Math.cos(turn)), 1))
})

test('AS-88: mentre il proprietario cammina i trattini stanno fermi, e spariscono uno alla volta sotto di lui', () => {
  const cells = at([[2, 0], [3, 0], [3, 1], [3, 2]]), key = ({ x, z }: { x: number; z: number }) => `${x.toFixed(6)} ${z.toFixed(6)}`
  let before = new Set(dashes([{ x: 0.5, z: 0 }, ...cells], LONG, GAP).map(key))
  const all = before.size
  assert.equal(all, 5 + 4)
  for (let x = 0.5; x < 2; x += 0.04) {
    const now = new Set(dashes([{ x, z: 0 }, ...cells], LONG, GAP).map(key))
    assert.ok([...now].every((mark) => before.has(mark)), `a ${x} un trattino si è mosso`)
    assert.ok(before.size - now.size <= 1)
    before = now
  }
  assert.equal(before.size, all - 3)
})

test('AS-88: chi è già arrivato non ha più strada, e due caselle uguali non rompono niente', () => {
  assert.deepEqual(dashes(at([[4, 4]]), LONG, GAP), [])
  assert.deepEqual(dashes(at([[4, 4], [4, 4]]), LONG, GAP), [])
  assert.equal(dashes(at([[0, 0], [0, 0], [1, 0], [1, 0], [2, 0]]), LONG, GAP).length, 4)
  // chi deve tornare indietro ha due tratti, non uno solo
  assert.equal(dashes(at([[0, 0], [1, 0], [0, 0]]), LONG, GAP).length, 4)
})
