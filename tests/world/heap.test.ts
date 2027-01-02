// Come stanno i freschi (docs/tecnica/negozio-3d.md, 4.2; AS-146): a mucchio mele, arance, lattuga e banane; a tegole il pesce; a strati i
// cestini e la carne. Cambia come stanno i pezzi, non quanti sono. Con gli arredi e le forme veri; capienze e tetto sono riscritti a mano.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FURNITURE, PRODUCTS, SHAPES } from '../../src/catalog'
import { misfitOf } from '../../src/catalog/fits'
import type { FreshLay, ModelIndex } from '../../src/shared/models'
import { sizeOf } from '../../src/world/goods'
import type { Board } from '../../src/world/model'
import { Library } from '../../src/world/models'
import { drawn, heapUp, shelve } from '../../src/world/shelving'
import written from '../../public/models/index.json'
import { diskModels } from './disk'

const index = written as unknown as ModelIndex, { files } = index
/** Come sta un prodotto: lo dice il suo file, se ne ha uno, o quello della sua forma. */
const layOf = (product: string, shape: string): FreshLay | undefined => files[index.products[product] ?? `shapes/${shape}`]?.lay
const library = new Library(diskModels(), (missing) => { throw new Error(`manca ${missing}`) })
const counters = FURNITURE.filter(({ code }) => ['023', '024', '036', '037', '038'].includes(code))
await library.want({ furniture: counters.map(({ id }) => id), shapes: [] })

interface Trial { readonly name: string; readonly lay: FreshLay; readonly boards: readonly Board[]; readonly size: readonly [number, number, number]; readonly capacity: number }
/** Ogni fresco in ogni ripiano di espositore o di vetrina che lo può tenere. */
const trials: readonly Trial[] = counters.flatMap((counter) => PRODUCTS.flatMap((product) => {
  const shape = SHAPES.find(({ id }) => id === product.shape) ?? assert.fail(product.shape), lay = layOf(product.id, shape.id)
  if (!lay || misfitOf(counter, product, shape) !== null) return []
  const boards = (library.furniture(counter.id) ?? assert.fail(counter.id)).boards.filter(({ shelf }) => shelf === 1)
  return [{ name: `${product.id} su ${counter.id}`, lay, boards, size: sizeOf(product.id), capacity: Math.floor(counter.space / product.size) }]
}))
const heapOf = ({ boards, size: [width, depth, height], capacity, lay }: Trial, hand = 0) => heapUp(boards, { width, depth, height }, capacity, hand, lay)
/** I pezzi, uno per uno, nell'ordine in cui si riempie. */
const piecesOf = ({ spots, count }: { spots: Float32Array; count: number }) => Array.from({ length: count }, (_, i) => ({ x: spots[i * 4], y: spots[i * 4 + 1], z: spots[i * 4 + 2], turn: spots[i * 4 + 3] }))

test('AS-146: a mucchio, a tegole e a strati stanno solo i freschi, e tutto il resto resta com’era', () => {
  const groups = new Map(SHAPES.map(({ id, group }) => [id, group]))
  const marked = Object.keys(files).filter((key) => files[key].lay).map((key) => key.replace('shapes/', '').replace(/--.*/, ''))
  // dei confezionati solo la vaschetta della carne, che sta nella sua vetrina
  assert.ok(marked.length > 0 && marked.every((id) => groups.get(id) === 'fresh' || id === 'shape-meat-tray'), marked.join(', '))
  assert.ok(Object.values(files).every((file) => !(file.lay && file.stacks)), 'una forma o si impila o ha il suo modo di stare')
  assert.ok(trials.length > 20, `${trials.length}`)
  assert.deepEqual(['apples', 'zucchini', 'sea-bass', 'mussels', 'strawberries', 'steak'].map((id) => trials.find(({ name }) => name.startsWith(`${id} su`))?.lay), ['heap', 'heap', 'tiles', 'tiles', 'layers', 'layers'])
})

test('AS-146: dei freschi si vedono tanti pezzi quanti ne dice la regola di tutti i ripiani, quaranta al massimo', () => {
  for (const trial of trials) {
    const { boards, size: [width, depth, height], capacity, name } = trial, { count, scale } = heapOf(trial)
    assert.equal(count, Math.min(capacity, 40), name)
    assert.ok(count >= shelve(boards, { width, depth, height, stacks: false }, capacity).count, name)
    assert.ok(scale >= 1 && scale <= 1.6, `${name}: ${scale}`)
    for (const units of [0, 1, Math.ceil(capacity / 2), capacity]) assert.equal(drawn(units, capacity, count), capacity <= 40 ? units : Math.ceil((units * 40) / capacity), name)
  }
})

test('AS-146: i freschi calano dall’alto: un pezzo sparisce solo quando sopra non ha più niente, e gli altri non si muovono', () => {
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
      // e ci è posato: il più vicino lo tocca, senza entrarci per più di un ottavo. A tegole si coprono, e quindi stanno un po' più vicini
      const close = Math.min(...under.map((k) => Math.hypot((pieces[k].x - piece.x) / width, (pieces[k].z - piece.z) / depth, (pieces[k].y - piece.y) / height)))
      assert.ok(close > (trial.lay === 'tiles' ? 0.72 : 0.875) && close < 1.15, `${trial.name}: il pezzo ${i} sta a ${close.toFixed(2)} dal più vicino`)
    })
  }
})

test('AS-146: nessun pezzo esce dal suo posto, e quelli di uno strato non entrano uno nell’altro; a tegole si coprono meno di metà', () => {
  for (const trial of trials) {
    const heap = heapOf(trial), pieces = piecesOf(heap), [width, depth, height] = trial.size.map((size) => size * heap.scale), [board] = trial.boards
    for (const { x, y, z } of pieces) {
      assert.ok(Math.abs(x - board.x) <= (board.width - width) / 2 + 0.001 && Math.abs(z - board.z) <= (board.depth - depth) / 2 + 0.001, `${trial.name}: ${x} ${z}`)
      assert.ok(y >= board.y - 0.001 && y + height <= board.y + board.clear + 0.001, `${trial.name}: ${y}`)
    }
    for (const [i, a] of pieces.entries()) for (const b of pieces.slice(i + 1)) {
      const apart = Math.hypot((a.x - b.x) / width, (a.z - b.z) / depth)
      if (Math.abs(a.y - b.y) < 0.001) assert.ok(apart > (trial.lay === 'tiles' ? 0.55 : 0.97), `${trial.name}: due pezzi a ${apart.toFixed(2)}`)
    }
  }
})

test('AS-146: i cestini e la carne coprono prima tutto il fondo, e solo dopo fanno un altro strato; il pesce resta basso', () => {
  for (const trial of trials) {
    const { scale, spots, count } = heapOf(trial), pieces = piecesOf({ spots, count }), [width, depth, height] = trial.size.map((size) => size * scale), [board] = trial.boards
    const layers = new Map<number, number>()
    for (const { y } of pieces) layers.set(Math.round(y * 1000), (layers.get(Math.round(y * 1000)) ?? 0) + 1)
    const many = [...layers].sort(([a], [b]) => a - b).map(([, units]) => units)
    if (trial.lay === 'layers') {
      // in uno strato non ne entra un altro, né di fianco né in fondo; e con quella grandezza gli strati sono i meno possibile
      assert.ok(many[0] === Math.min(count, Math.floor((board.width + 0.006) / (width + 0.006) + 1e-6) * Math.floor((board.depth + 0.006) / (depth + 0.006) + 1e-6)), `${trial.name}: ${many.join(' + ')}`)
      assert.ok(many.slice(0, -1).every((units) => units === many[0]) && many.length === Math.ceil(count / many[0]), `${trial.name}: ${many.join(' + ')}`)
      // fra un cestino più grande e uno strato in meno vince lo strato in meno: nelle cassette non si va mai oltre il secondo
      if (trial.name.includes('produce-stand')) assert.ok(many.length <= 2, `${trial.name}: ${many.join(' + ')}`)
    }
    if (trial.lay === 'tiles') {
      // sotto ce n'è più che in ogni altro strato, e il mucchio non passa i venti centimetri: di cozze ce ne stanno cinque, poi quattro, poi tre
      assert.ok(many.length <= 3 && many.slice(1).every((units) => units < many[0]), `${trial.name}: ${many.join(' + ')}`)
      assert.ok(Math.max(...pieces.map(({ y }) => y)) + height - board.y < 0.2, trial.name)
    }
  }
})

test('AS-146: sotto un’altra asse gli strati si fermano dove finisce lo spazio', () => {
  const board: Board = { ...trials[0].boards[0], width: 0.34, depth: 0.25, clear: 0.2 }, tray = { width: 0.16, depth: 0.12, height: 0.06 }
  const { count, scale, spots } = heapUp([board], tray, 40, 0, 'layers'), tops = piecesOf({ spots, count }).map(({ y }) => y + tray.height * scale - board.y)
  assert.equal(count, 12, 'quattro per strato, tre strati da sei centimetri in venti')
  assert.ok(Math.max(...tops) <= board.clear + 0.001, `${Math.max(...tops)}`)
})

test('AS-146: un ripiano troppo piccolo mostra lo stesso il suo pezzo, e uno vuoto niente', () => {
  const [{ boards: [board] }] = trials, tiny: Board = { ...board, width: 0.05, depth: 0.05, clear: 0.05 }, apple = { width: 0.08, depth: 0.08, height: 0.08 }
  assert.deepEqual(heapUp([tiny], apple, 12), shelve([tiny], { ...apple, stacks: false }, 12))
  assert.equal(heapUp([tiny], apple, 12).count, 1)
  for (const nothing of [heapUp([], apple, 12), heapUp([board], apple, 0)]) assert.equal(nothing.count, 0)
})
