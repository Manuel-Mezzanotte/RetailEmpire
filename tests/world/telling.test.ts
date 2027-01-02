// Ogni gesto racconta una regola (AS-96, AS-97): nel negozio vero, con le regole vere, si vede sempre che cosa sta facendo una persona.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getFurniture } from '../../src/catalog'
import { ACTION, NONE, TRUCK } from '../../src/shared/frame'
import { RealShop } from '../../src/stand-in/world'
import { cellsOf } from '../../src/world/grid'
import { bodiesOf } from './bodies'
import { diskModels } from './disk'
import { runningShop } from './running'

const MODEL = (await diskModels().people()) ?? assert.fail('manca public/models/people.glb')

/** Che cosa fanno testa e mani di ognuno mentre sta facendo qualcosa sul posto: un elenco per ogni tratto, nell'ordine in cui finiscono. */
interface Doing { readonly who: number; readonly action: number; readonly furniture: number; readonly shelf: number; readonly turns: number[]; readonly hands: number[][]; readonly at: number[]; toShelf: number; after: number; again: boolean }
async function doings(from: number, seconds: number, rules: RealShop): Promise<Doing[]> {
  const shop = await runningShop(from, rules), { motion, rows, shop: { furniture } } = shop.play, bodies = bodiesOf(shop.cast, MODEL), open = new Map<number, Doing & { start: number }>(), all: Doing[] = []
  const between = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle)) * 180 / Math.PI
  shop.run(seconds, () => {
    for (const [who, row] of rows) {
      if (who === TRUCK) continue
      const before = open.get(who), action = motion.action(row), start = motion.start(row)
      if (before && before.start !== start) { before.after = action; before.again = action === before.action && motion.furniture(row) === before.furniture && motion.shelf(row) === before.shelf; open.delete(who); all.push(before) }
      if (action === ACTION.walk || action === ACTION.idle && motion.furniture(row) === NONE) continue
      const one = open.get(who) ?? { who, action, start, furniture: motion.furniture(row), shelf: motion.shelf(row), turns: [], hands: [], at: [], toShelf: 0, after: -1, again: false }
      open.set(who, one)
      // da che parte guarda la testa rispetto al corpo, e dove sono le mani
      const back = bodies.point(row, 'head', [0, 1.5, 0]), front = bodies.point(row, 'head', [0, 1.5, 0.3])
      one.turns.push(between(Math.atan2(front[0] - back[0], front[2] - back[2]) - motion.yaw[row]))
      one.hands.push(bodies.palms(row).flat())
      one.at.push(Math.hypot(motion.x[row], motion.z[row]))
      const thing = furniture.get(motion.furniture(row))?.now.place
      if (thing) {
        const cells = cellsOf(thing, getFurniture(furniture.get(motion.furniture(row))?.now.model ?? '')), away = Math.min(...cells.map(({ col, row: line }) => Math.abs(between(Math.atan2(col - 0.5 - motion.x[row], line - 0.5 - motion.z[row]) - motion.yaw[row]))))
        one.toShelf = away
      }
    }
  })
  // chi alla fine sta ancora lavorando
  return [...all, ...open.values()]
}
const spread = (values: readonly number[]): number => Math.max(...values) - Math.min(...values)

test('AS-97: chi trova il ripiano vuoto, o un prezzo troppo alto, si ferma, lo guarda, scuote la testa e riparte; chi non l’avrebbe preso comunque guarda e riparte, e basta', async () => {
  const all = await doings(540, 170, new RealShop('full-plan', [[0, { do: 'shop.open' }]]))
  const shook = all.filter(({ action, turns }) => action === ACTION.miss && turns.length > 30), looked = all.filter(({ action, turns }) => action === ACTION.idle && turns.length > 30)
  assert.ok(shook.length >= 3 && looked.length >= 3, `${shook.length} scuotono la testa, ${looked.length} guardano soltanto`)
  /** Quante volte la testa passa da una parte all'altra. */
  const swings = (turns: readonly number[]): number => { let side = 0, times = 0; for (const turn of turns) { const now = turn > 8 ? 1 : turn < -8 ? -1 : side; if (side && now !== side) times++; side = now } return times }
  for (const { who, turns, at, toShelf, after, again } of shook) {
    assert.ok(swings(turns) >= 3 && spread(turns) > 35, `il cliente ${who} gira la testa ${swings(turns)} volte, di ${spread(turns).toFixed(0)} gradi`)
    // nel primo mezzo secondo prende ancora il suo posto fra chi c'è già (7.7);
    // da lì può mancargli anche un'altra cosa della lista: allora la scuote di nuovo, ma per un altro ripiano
    assert.ok(spread(at.slice(30)) < 0.02 && toShelf < 50 && !again, `il cliente ${who} si sposta di ${spread(at.slice(30)).toFixed(2)} metri, ha il ripiano a ${toShelf.toFixed(0)} gradi, e poi fa ${after}`)
  }
  for (const { who, turns, toShelf } of looked) assert.ok(swings(turns) < 2 && toShelf < 50, `il cliente ${who} gira la testa ${swings(turns)} volte, e ha il ripiano a ${toShelf.toFixed(0)} gradi`)
})

test('AS-96: ogni lavoro e ogni gesto si vedono: le mani, o la testa, si muovono molto più di quando si sta fermi', async () => {
  const names = new Map<number, string>(Object.entries(ACTION).map(([name, number]) => [number, name])), seen = new Map<string, number[]>(), quiet: number[] = []
  /** Quanta strada fa in un secondo la mano che si muove di più, in centimetri; e la testa, in gradi. Il primo quarto di secondo è di ciò che faceva prima. */
  const busy = ({ hands, turns }: Doing): number => {
    const from = 15, seconds = (hands.length - 1 - from) / 60
    let left = 0, right = 0, head = 0
    for (let i = from + 1; i < hands.length; i++) {
      const [now, before] = [hands[i], hands[i - 1]]
      left += Math.hypot(now[0] - before[0], now[1] - before[1], now[2] - before[2])
      right += Math.hypot(now[3] - before[3], now[4] - before[4], now[5] - before[5])
      head += Math.abs(turns[i] - turns[i - 1])
    }
    return Math.max(left * 100, right * 100, head) / seconds
  }
  const shops: readonly (readonly [name: ConstructorParameters<typeof RealShop>[0], does: ConstructorParameters<typeof RealShop>[1], from: number, seconds: number])[] = [
    ['full-plan', [[0, { do: 'shop.open' }]], 330, 60], ['first-line', [[0.5, { do: 'owner.work', work: { kind: 'serve', station: 54 } }]], 0, 40],
    ['first-delivery', [[0.1, { do: 'owner.work', work: { kind: 'restock', furniture: 58, shelves: [1] } }]], 0, 30], ['first-furniture', [[0.1, { do: 'owner.work', work: { kind: 'build', furniture: 55 } }]], 0, 12],
  ]
  for (const [name, does, from, seconds] of shops) for (const one of await doings(from, seconds, new RealShop(name, does))) {
    if (one.turns.length < 40) continue
    if (one.action === ACTION.idle || one.action === ACTION.wait) quiet.push(busy(one)); else { const name = names.get(one.action) ?? ''; seen.set(name, [...(seen.get(name) ?? []), busy(one)]) }
  }
  assert.deepEqual([...seen.keys()].sort(), ['build', 'crate', 'miss', 'pay', 'scan', 'stock', 'take'])
  // di solito: chi si è appena fermato muove ancora le mani per un attimo
  const usual = (all: readonly number[]): number => [...all].sort((a, b) => a - b)[Math.floor(all.length / 2)], still = usual(quiet)
  assert.ok(quiet.length > 20 && still < 25, `da fermi: ${still.toFixed(0)}`)
  for (const [name, all] of seen) assert.ok(Math.min(...all) > 50, `${name}: ${Math.min(...all).toFixed(0)} centimetri al secondo, da fermi ${still.toFixed(0)}`)
})
