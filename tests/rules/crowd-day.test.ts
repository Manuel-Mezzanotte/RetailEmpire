// Due giornate guardate cliente per cliente, con i conti del quaderno (crowd-watcher.ts): una bottega servita dal mattino alla chiusura, e una
// aperta anche di notte. Le botteghe a caso, dove il giocatore ci mette le mani, sono in crowds.random.ts.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, apply, check, type State } from '../../src/rules'
import type { CatalogId, Id } from '../../src/shared/basics'
import type { Command } from '../../src/shared/commands'
import { CrowdWatcher } from './crowd-watcher'
import { furnishedShop, reopened, type Piece } from './crowds'
import { dice } from './random-game'

/** Una bottega già montata, il suo osservatore, e come si danno i comandi. */
function shop(seed: number, ...pieces: readonly Piece[]) {
  const { state, ids } = furnishedShop(seed, ...pieces)
  return watched(state, ids, new CrowdWatcher(state))
}
function watched(state: State, ids: readonly Id[], watcher: CrowdWatcher) {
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
] as const satisfies readonly Piece[]

test('CL-02, CL-05, CL-15, CL-16, CL-17, CL-18, CL-39, CL-40, CL-43, CL-49, CL-51, CL-58, CL-59, CL-60, CL-61, CL-86, CL-92, CL-97, CL-132, CL-134, CL-146, CL-149, CL-159, SO-17 e SV-01: una giornata intera, dal mattino alla chiusura, un cliente alla volta', () => {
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

test('CL-41, CL-42, CL-46, CL-47, CL-48, CL-132, CL-145 e CL-146: dall’ottavo giorno di apertura le liste sono quelle di sempre, e chi è già venuto sa che cosa non vendi', () => {
  const { state, ids, watcher, give, serve } = shop(41, ...FULL, ['checkout-compact', 9, 9, 1, ['paper-bags', 500]])
  give({ do: 'shop.open' })
  for (let day = 1; day <= 10; day++) {
    serve(ids[4])
    watcher.pass(24 * 60)
  }
  assert.deepEqual([check(state), state.visits.openDays], [[], 10])
  // le liste lunghe arrivano solo adesso: prima erano al massimo di due articoli. Con nove prodotti in sala non passano la metà, per eccesso
  const longest = (from: number, until: number): number => Math.max(...state.history.visits.filter(({ day }) => day >= from && day < until).map(({ list }) => list.length))
  assert.deepEqual([longest(1, 8), longest(8, 12)], [2, 5])
  assert.ok(state.groups.some(({ visits }) => visits > 1), 'qualcuno è tornato')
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
  assert.deepEqual([...doing].sort(), ['browse', 'cammina', 'fermo', 'miss', 'pay', 'pick'])
})

test('CL-17, CL-39, CL-134, PA-66, PA-67, PA-69 e PA-70: aperta e chiusa a mano tutto il giorno, anche con la gente dentro: chi ha già qualcosa va a pagare, gli altri se ne vanno, e chi ha trovato chiuso ritenta una volta sola', () => {
  const { state, ids, watcher, give, serve } = shop(50, ...FULL, ['gondola-small', 4, 8, 0, ['penne', 24], ['salt', 30]], ['checkout-compact', 9, 9, 1, ['paper-bags', 400]]), upTo = dice(12)
  serve(ids[5])
  // dalle 12 il ripiano del riso è del couscous, e poi della polenta: le liste di oggi restano quelle della prima apertura (CL-39)
  const changes: [hour: number, product: CatalogId][] = [[12, 'couscous'], [15, 'polenta']]
  while (state.now < 20 * 60 * 1_000) {
    if (changes.length > 0 && state.now >= changes[0][0] * 60_000) for (const [, product] of changes.splice(0, 1)) give({ do: 'shelf.assign', furniture: ids[1], shelves: [1], product })
    if (state.shop.state !== 'open') give({ do: 'shop.open' })
    watcher.pass(4 + upTo(22))
    if (state.shop.state === 'open') give({ do: 'shop.close' })
    watcher.pass(upTo(3) === 0 ? 0.5 + upTo(3) : 5 + upTo(40))
  }
  assert.deepEqual(check(state), [])
  for (const [what, least] of [['chiude', 20], ['riapre a metà', 4], ['arriva, rimandato', 15], ['mandato via', 5], ['va a pagare: si chiude', 5]] as const) assert.ok((watcher.seen.get(what) ?? 0) >= least, `${what}: ${watcher.seen.get(what)}`)
})

test('CL-13: chi a mezzanotte è ancora dentro, in fila a una cassa dove non serve nessuno, in quel giorno non arriva un’altra volta', () => {
  const { state, ids, watcher, give, serve } = shop(23, ...FULL, ['checkout-compact', 9, 9, 1, ['paper-bags', 400]])
  give({ do: 'shop.hours', week: Array.from({ length: 7 }, () => [{ from: 0, to: 1_440 }]) })
  give({ do: 'shop.open' })
  watcher.pass(17 * 60)
  const inside = state.people.flatMap(({ visit }) => (visit ? [visit.group] : []))
  assert.ok(inside.length >= 40, `${inside.length} dentro`)
  serve(ids[4])
  watcher.pass(24 * 60)
  assert.deepEqual([check(state), state.people.filter(({ visit }) => visit?.day === 1).length], [[], 0])
})

test('ME-05, CL-59 e CL-60: con un pezzo solo per ripiano e la gente di mezz’ora tutta insieme, l’ultimo pezzo è di uno solo, e gli altri lo trovano finito', () => {
  let missed = 0
  for (let seed = 1; seed <= 12; seed++) {
    const { state, watcher, give } = shop(seed, ['wall-shelf-large', 2, 4, 1, ['spaghetti', 1]], ['gondola-small', 6, 5, 0, ['sugar', 1], ['flour', 1]], ['fridge-single-door', 9, 2, 2, ['fresh-milk', 1]], ['checkout-compact', 9, 9, 1, ['paper-bags', 60]])
    // chi voleva venire prima delle dieci arriva nella prima mezz'ora (CL-17)
    watcher.pass(3 * 60)
    give({ do: 'shop.open' })
    watcher.pass(60)
    assert.deepEqual([check(state), state.furniture.flatMap(({ shelves }) => shelves).filter(({ units }) => units < 0)], [[], []])
    missed += watcher.seen.get('manca, davanti') ?? 0
  }
  assert.ok(missed >= 50, `${missed} arrivati tardi`)
})

test('CL-160: di due casse dove non serve nessuno, chi arriva non sceglie quella senza buste', () => {
  const { state, ids } = furnishedShop(97, ...FULL, ['checkout-compact', 9, 9, 1, ['paper-bags', 0]], ['checkout-compact', 12, 6, 0, ['paper-bags', 200]]), { watcher, give } = watched(state, ids, new CrowdWatcher(state, 'due casse'))
  give({ do: 'shop.open' })
  watcher.pass(5 * 60)
  assert.deepEqual(state.lines.map(({ checkout }) => checkout), [ids[5]])
})
