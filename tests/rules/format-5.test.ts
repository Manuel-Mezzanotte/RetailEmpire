// Dal formato 4 al 5 (docs/tecnica/salvataggi.md, 3): un incarico non ha più un viaggio solo, ma uno per ogni collo (ME-58). Le partite vere messe da
// parte le apre old-saves.test.ts; qui c'è chi ha salvato con un collo in mano.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { check, pack, unpack, type SavedGame, type State } from '../../src/rules'
import { ownerOf } from '../../src/rules/people/owner'
import { inHand, label, restock, standAt, story, work } from './errands'
import { S, put } from './placing'
import { must, newShop, pass, sound } from './shop'
import { atDock, onShelves, toDock } from './stock'

/** Com'era scritta nel formato 4: un viaggio, o nessuno. Quello di un lavoro interrotto non c'era più, e `carries` diceva che la merce in mano era sua. */
function asBefore(state: State): SavedGame {
  const tasks = structuredClone(state.tasks).map(({ trips, ...task }, index) => ({ ...task, trip: index === 0 ? trips.at(0) ?? null : null, carries: trips.length > 0 && inHand(state).length > 0 }))
  return JSON.parse(JSON.stringify({ ...pack({ ...state, tasks } as unknown as State), format: 4 })) as SavedGame
}
/** Un ripiano di penne, e un collo solo che ci va. */
function shop() {
  const state = newShop(), shelf = put(state, ['wall-shelf-small', 2, 2, S]), parcel = put(state, ['wall-shelf-small', 8, 2, S], 'parcel')
  label(state, shelf, 'penne')
  toDock(state, 0, 'penne', 24)
  standAt(state, 16, 9)
  must(state, restock(shelf, 1))
  return { state, shelf, build: work({ kind: 'build', furniture: parcel }) }
}

test('salvataggi, 3: chi ha salvato nel formato 4 andando a prendere un collo, o con il collo in mano, lo riapre e lo finisce com’era', () => {
  const { state, shelf } = shop()
  for (const minutes of [0.5, 4, 8]) {
    pass(state, minutes)
    assert.deepEqual(unpack(asBefore(state)), state)
  }
  const again = unpack(asBefore(state))
  story(again)
  assert.deepEqual([onShelves(again, shelf), inHand(again), check(again)], [[['penne', 24]], [], []])
})

test('salvataggi, 3 e ME-65: se quel lavoro era stato interrotto la merce resta in mano, e quando tocca a lui la porta dove serve', () => {
  const { state, shelf, build } = shop()
  pass(state, 4)
  must(state, build)
  must(state, { do: 'owner.sort', task: state.tasks[1].id, before: state.tasks[0].id })
  const again = unpack(asBefore(state))
  assert.deepEqual([inHand(again), again.tasks.map(({ trips }) => trips.length)], [['24 penne d0'], [0, 0]])
  story(again)
  assert.deepEqual([onShelves(again, shelf), atDock(again)[0], ownerOf(again).goods], [[['penne', 24]], null, []])
  sound(again)
})

test('salvataggi, 3: fra le partite messe da parte ce n’è una del formato 4 con un collo in mano', () => {
  const folder = path.resolve(import.meta.dirname, '../saves'), games = readdirSync(folder).filter((file) => file.endsWith('.format-4.json') && !file.startsWith('catalog'))
  assert.ok(games.some((file) => ownerOf(unpack(JSON.parse(readFileSync(path.join(folder, file), 'utf8')) as SavedGame)).goods.length > 0))
})
