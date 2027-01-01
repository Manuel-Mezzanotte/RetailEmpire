// La merce sfusa a mucchio (docs/tecnica/negozio-3d.md, 4.2; AS-146): mele, arance, lattuga, banane. Cambia come stanno i pezzi, non quanti
// sono. Con gli espositori e le forme veri; capienze e tetto sono riscritti a mano.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FURNITURE, PRODUCTS, SHAPES } from '../../src/catalog'
import { misfitOf } from '../../src/catalog/fits'
import type { ModelIndex } from '../../src/shared/models'
import { sizeOf } from '../../src/world/goods'
import type { Board } from '../../src/world/model'
import { Library } from '../../src/world/models'
import { drawn, heapUp, shelve } from '../../src/world/shelving'
import written from '../../public/models/index.json'
import { diskModels } from './disk'

const files = (written as unknown as ModelIndex).files, loose = (shape: string): boolean => files[`shapes/${shape}`]?.loose === true
const library = new Library(diskModels(), (missing) => { throw new Error(`manca ${missing}`) })
const stands = FURNITURE.filter(({ code }) => ['036', '037', '038'].includes(code))
await library.want({ furniture: stands.map(({ id }) => id), shapes: [] })

interface Trial { readonly name: string; readonly boards: readonly Board[]; readonly size: readonly [number, number, number]; readonly capacity: number }
/** Ogni frutto sfuso in ogni cassetta che lo può tenere. */
const trials: readonly Trial[] = stands.flatMap((stand) => PRODUCTS.flatMap((product) => {
  const shape = SHAPES.find(({ id }) => id === product.shape) ?? assert.fail(product.shape)
  if (!loose(shape.id) || misfitOf(stand, product, shape) !== null) return []
  const boards = (library.furniture(stand.id) ?? assert.fail(stand.id)).boards.filter(({ shelf }) => shelf === 1)
  return [{ name: `${product.id} su ${stand.id}`, boards, size: sizeOf(product.id), capacity: Math.floor(stand.space / product.size) }]
}))
const heapOf = ({ boards, size: [width, depth, height], capacity }: Trial, hand = 0) => heapUp(boards, { width, depth, height }, capacity, hand)
/** I pezzi, uno per uno, nell'ordine in cui si riempie. */
const piecesOf = ({ spots, count }: { spots: Float32Array; count: number }) => Array.from({ length: count }, (_, i) => ({ x: spots[i * 4], y: spots[i * 4 + 1], z: spots[i * 4 + 2], turn: spots[i * 4 + 3] }))

test('AS-146: a mucchio sta solo la frutta e la verdura sfusa, e tutto il resto resta com’era', () => {
  const groups = new Map(SHAPES.map(({ id, group }) => [id, group]))
  const marked = Object.keys(files).filter((key) => files[key].loose).map((key) => key.replace('shapes/', '').replace(/--.*/, ''))
  assert.ok(marked.length > 0 && marked.every((id) => groups.get(id) === 'fresh'), marked.join(', '))
  assert.ok(Object.values(files).every((file) => !(file.loose && file.stacks)), 'una forma o si impila o si ammucchia')
  assert.ok(trials.length > 20, `${trials.length}`)
})

test('AS-146: nel mucchio si vedono tanti pezzi quanti ne dice la regola di tutti i ripiani, quaranta al massimo', () => {
  for (const trial of trials) {
    const { boards, size: [width, depth, height], capacity, name } = trial, { count, scale } = heapOf(trial)
    assert.equal(count, Math.min(capacity, 40), name)
    assert.ok(count >= shelve(boards, { width, depth, height, stacks: false }, capacity).count, name)
    assert.ok(scale >= 1 && scale <= 1.6, `${name}: ${scale}`)
    for (const units of [0, 1, Math.ceil(capacity / 2), capacity]) assert.equal(drawn(units, capacity, count), capacity <= 40 ? units : Math.ceil((units * 40) / capacity), name)
  }
})

test('AS-146: il mucchio cala dall’alto: un pezzo sparisce solo quando sopra non ha più niente, e gli altri non si muovono', () => {
  for (const trial of trials) for (const hand of [0, -0.3]) {
    const heap = heapOf(trial, hand), pieces = piecesOf(heap), [width, depth, height] = trial.size.map((size) => size * heap.scale)
    // gli stessi posti a ogni conto: quanti pezzi restano decide solo quanti se ne disegnano, dal primo in poi
    assert.deepEqual(piecesOf(heapOf(trial, hand)), pieces, trial.name)
    const floor = Math.min(...pieces.map(({ y }) => y))
    pieces.forEach((piece, i) => {
      if (piece.y < floor + 0.001) return
      // chi sta sopra arriva dopo tutti quelli che ha sotto
      const under = pieces.flatMap((other, k) => (other.y < piece.y - 0.001 && Math.abs(other.x - piece.x) < width * 0.95 && Math.abs(other.z - piece.z) < depth * 0.95 ? [k] : []))
      assert.ok(under.length > 0 && under.every((k) => k < i), `${trial.name}: il pezzo ${i} resta per aria`)
      // e ci è posato: il più vicino lo tocca, senza entrarci per più di un ottavo
      const close = Math.min(...under.map((k) => Math.hypot((pieces[k].x - piece.x) / width, (pieces[k].z - piece.z) / depth, (pieces[k].y - piece.y) / height)))
      assert.ok(close > 0.875 && close < 1.15, `${trial.name}: il pezzo ${i} sta a ${close.toFixed(2)} dal più vicino`)
    })
  }
})

test('AS-146: nessun pezzo esce dalla sua cassetta, e quelli di uno strato non entrano uno nell’altro', () => {
  for (const trial of trials) {
    const heap = heapOf(trial), pieces = piecesOf(heap), [width, depth, height] = trial.size.map((size) => size * heap.scale), [board] = trial.boards
    for (const { x, y, z } of pieces) {
      assert.ok(Math.abs(x - board.x) <= (board.width - width) / 2 + 0.001 && Math.abs(z - board.z) <= (board.depth - depth) / 2 + 0.001, `${trial.name}: ${x} ${z}`)
      assert.ok(y >= board.y - 0.001 && y + height <= board.y + board.clear + 0.001, `${trial.name}: ${y}`)
    }
    for (const [i, a] of pieces.entries()) for (const b of pieces.slice(i + 1)) {
      if (Math.abs(a.y - b.y) < 0.001) assert.ok(Math.hypot((a.x - b.x) / width, (a.z - b.z) / depth) > 0.97, `${trial.name}: due pezzi si compenetrano`)
    }
  }
})

test('AS-146: un ripiano troppo piccolo mostra lo stesso il suo pezzo, e uno vuoto niente', () => {
  const [{ boards: [board] }] = trials, tiny: Board = { ...board, width: 0.05, depth: 0.05, clear: 0.05 }, apple = { width: 0.08, depth: 0.08, height: 0.08 }
  assert.deepEqual(heapUp([tiny], apple, 12), shelve([tiny], { ...apple, stacks: false }, 12))
  assert.equal(heapUp([tiny], apple, 12).count, 1)
  for (const nothing of [heapUp([], apple, 12), heapUp([board], apple, 0)]) assert.equal(nothing.count, 0)
})
