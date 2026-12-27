// Due giornate guardate cliente per cliente, con i conti del quaderno (crowd-watcher.ts): una bottega servita dal mattino alla chiusura, e una
// aperta anche di notte. Le botteghe a caso, dove il giocatore ci mette le mani, sono in crowds.random.ts.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, apply, check, type State } from '../../src/rules'
import { applyDev } from '../../src/rules/commands/dev'
import type { CatalogId, Facing, Id } from '../../src/shared/basics'
import type { Command } from '../../src/shared/commands'
import { CrowdWatcher } from './crowd-watcher'
import { reopened } from './crowds'
import { at, newShop } from './shop'

type Goods = readonly [product: CatalogId, units: number]
/** Una bottega già montata, il suo osservatore, e come si danno i comandi. */
function shop(seed: number, ...pieces: readonly (readonly [model: CatalogId, col: number, row: number, facing: Facing, ...goods: Goods[]])[]) {
  const state: State = newShop({ seed })
  applyDev(state, { do: 'dev.money', more: 3_000_000 })
  const ids = pieces.map(([model, col, row, facing, ...goods]): Id => {
    const reply = applyDev(state, { do: 'dev.furniture', model, place: { ...at(col, row), facing }, goods: goods.map(([product, units]) => ({ product, units })) })
    return reply.ok && reply.made !== undefined ? reply.made : assert.fail(`${model}: ${JSON.stringify(reply)}`)
  })
  const watcher = new CrowdWatcher(state)
  const give = (command: Command): void => {
    const reply = apply(state, command)
    assert.ok(reply.ok, `${command.do}: ${JSON.stringify(reply)}`)
    watcher.did(command, reply)
  }
  return { state, ids, watcher, give, serve: (station: Id): void => give({ do: 'owner.work', work: { kind: 'serve', station } }) }
}
const FULL = [
  ['wall-shelf-large', 2, 4, 1, ['spaghetti', 60]], ['wall-shelf-small', 2, 8, 1, ['rice', 5]], ['gondola-small', 6, 5, 0, ['sugar', 30], ['flour', 30]],
  ['fridge-double-door', 9, 2, 2, ['fresh-milk', 8], ['yogurt', 20], ['eggs', 8], ['mozzarella', 20], ['butter', 0]],
] as const

test('CL-12, CL-15, CL-16, CL-17, CL-39, CL-40, CL-43, CL-51, CL-58, CL-59, CL-60, CL-61, CL-86, CL-92, CL-97, CL-134, CL-149, CL-159, SO-17 e SV-01: una giornata intera, dal mattino alla chiusura, un cliente alla volta', () => {
  const { state, ids, watcher, give, serve } = shop(41, ...FULL, ['checkout-compact', 9, 9, 1, ['paper-bags', 60]])
  serve(ids[4])
  give({ do: 'shop.open' })
  watcher.pass(14 * 60)
  assert.deepEqual([check(state), state.shop.state, state.people.length], [[], 'closed', 1])
  const { receipts, causes, closing } = state.money.days[0], came = watcher.seen.get('arriva') ?? 0, late = watcher.seen.get('arriva, rimandato') ?? 0
  // chi è entrato ha pagato, ha rinunciato, o l'hanno mandato via: nient'altro
  assert.equal(receipts + causes.reduce((sum, { customers }) => sum + customers, 0) + closing + (watcher.seen.get('era ancora fuori') ?? 0), came + late)
  assert.ok(receipts > 20 && causes.length > 1, `${receipts} scontrini`)
  assert.equal(state.furniture.find(({ id }) => id === ids[4])?.shelves[0].units, 60 - receipts)
})

test('CL-13, CL-39, CL-90, CL-160, PA-61 e PA-67: aperto 24 ore su 24, con due casse e poche buste, si passa la mezzanotte con i clienti dentro', () => {
  const { state, ids, watcher, give, serve } = shop(97, ...FULL, ['checkout-compact', 9, 9, 1, ['paper-bags', 12]], ['checkout-compact', 12, 6, 0, ['paper-bags', 200]])
  give({ do: 'shop.hours', week: Array.from({ length: 7 }, () => [{ from: 0, to: 1_440 }]) })
  give({ do: 'shop.open' })
  // dodici ore alla prima cassa, che le buste le finisce; poi all'altra
  serve(ids[4])
  watcher.pass(12 * 60)
  assert.equal(state.furniture.find(({ id }) => id === ids[4])?.shelves[0].units, 0)
  const waiting = state.lines.reduce((sum, { people }) => sum + people.length, 0)
  assert.ok(waiting > 0, 'senza buste nessuno viene servito')
  serve(ids[5])
  watcher.pass(20 * 60)
  assert.deepEqual([check(state), state.shop.state, watcher.seen.get('mezzanotte aperto')], [[], 'open', 1])
  assert.ok((watcher.seen.get('sceglie fra più casse') ?? 0) > waiting)
})

test('CL-143 e SV-01: salvata e riaperta a ogni sveglia di due ore piene, la partita va avanti uguale', () => {
  const { state, ids, watcher, give, serve } = shop(41, ...FULL, ['checkout-compact', 9, 9, 1, ['paper-bags', 60]])
  serve(ids[4])
  give({ do: 'shop.open' })
  watcher.pass(9.5 * 60)
  const doing = new Set<string>()
  for (let half = 0; half < 240; half++) {
    const copy = reopened(state)
    for (const { kind, gesture, from } of state.people) if (kind === 'customer') doing.add(gesture?.kind ?? (from === null ? 'fermo' : 'cammina'))
    watcher.pass(0.517)
    advance(copy, state.now)
    assert.deepEqual(copy, reopened(state), `riaperta mezzo minuto prima delle ${state.now}`)
  }
  assert.deepEqual([...doing].sort(), ['cammina', 'fermo', 'miss', 'pay', 'pick', 'wait'])
})
