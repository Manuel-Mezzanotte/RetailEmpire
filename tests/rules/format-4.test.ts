// Dal formato 3 al 4 (docs/tecnica/salvataggi.md, 3): via i posti prenotati davanti ai ripiani, e gli incarichi in una lista. Le partite vere
// messe da parte le apre old-saves.test.ts; qui ci sono i momenti che quelle non hanno.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pack, unpack, type State } from '../../src/rules'
import { ownerOf } from '../../src/rules/people/owner'
import { inHand, restock, work } from './errands'
import { E, S, put } from './placing'
import { must, newShop, pass, sound } from './shop'
import { atDock, onShelves, toDock, toShelf } from './stock'
import { shopper } from './visits'

/** Com'era scritta nel formato 3: un cliente sapeva da quando andava a un ripiano, e il posto che si era preso; un incarico aveva un viaggio solo. */
function asBefore(state: State): ReturnType<typeof pack> {
  const old = structuredClone(state) as unknown as { people: { visit: { aim: object | null } | null }[]; tasks: { trips: readonly object[] }[] }
  for (const { visit } of old.people) if (visit?.aim) visit.aim = { ...visit.aim, since: state.now, place: null }
  const tasks = old.tasks.map(({ trips, ...task }) => ({ ...task, trip: trips.at(0) ?? null }))
  return JSON.parse(JSON.stringify({ ...pack({ ...old, tasks } as unknown as State), format: 3 })) as ReturnType<typeof pack>
}

test('salvataggi, 3: del formato 3 si apre anche chi ha lo scarico con il settimo posto (ME-113), della merce in mano e dei clienti per strada', () => {
  const state = newShop(), till = put(state, ['checkout-compact', 9, 9, E]), shelf = put(state, ['wall-shelf-small', 2, 2, S])
  toShelf(state, shelf, 1, 'penne', 4)
  for (let crate = 0; crate < 6; crate++) toDock(state, crate, crate === 0 ? 'penne' : 'rice', 10)
  must(state, { do: 'goods.order', lines: [{ product: 'paper-bags', crates: 1 }], cost: 700 })
  pass(state, 120)
  assert.deepEqual(atDock(state)[6], ['paper-bags', 100])
  must(state, restock(shelf, 1))
  while (inHand(state).length === 0) pass(state, 0.1)
  const { id } = shopper(state, ['penne'], [8, 9])
  pass(state, 0.1)
  assert.equal(state.people.find((person) => person.id === id)!.visit!.aim!.furniture, shelf)
  const opened = unpack(asBefore(state))
  assert.deepEqual(opened, state)
  // chi aspettava un posto libero davanti a un ripiano adesso ci va, alla sveglia che aveva già (CL-60)
  const stuck = structuredClone(state), waiting = stuck.people.find((person) => person.id === id)!
  Object.assign(waiting, { gesture: { kind: 'wait', place: { at: 'onShelf', furniture: shelf, shelf: 1 } } })
  assert.deepEqual(unpack(asBefore(stuck)), state)
  // quel lavoro sa ancora che la merce è sua, e la porta; poi le buste escono dal settimo posto, che sparisce
  must(opened, restock(till, 1))
  while (opened.tasks.length > 0) pass(opened, 0.1)
  assert.deepEqual([onShelves(opened, till), opened.dock.length], [[['paper-bags', 100]], 6])
  sound(opened)

  // chi la stava rimettendo a posto non la porta a nessun lavoro (ME-65)
  must(state, { do: 'owner.stop' })
  must(state, work({ kind: 'putBack' }))
  pass(state, 0.1)
  assert.deepEqual([inHand(state).length, ownerOf(state).goal !== null], [1, true])
  assert.deepEqual(unpack(asBefore(state)), state)
})
