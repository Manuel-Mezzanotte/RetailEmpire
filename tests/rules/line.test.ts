// La fila di una cassa (CL-90, CL-91, CL-140, CL-143). I clienti li mette la prova, già con la spesa finita: che cosa fanno prima e dopo ha le sue prove.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fingerprint, pack, snapshot, takeFrame, unpack, type State } from '../../src/rules'
import { goToCheckout, isAtCheckout, leaveLine, waitsAt } from '../../src/rules/checkout/line'
import { lineSpots } from '../../src/rules/checkout/spots'
import { leave } from '../../src/rules/people/people'
import { canStand, planOf } from '../../src/rules/plan/plan'
import { getById, type PersonState } from '../../src/rules/state'
import { cellNumber, type Id } from '../../src/shared/basics'
import { ACTION, readSegments } from '../../src/shared/frame'
import { customerAt } from './errands'
import { E, N, S, W, put, shopWith } from './placing'
import { at, inLot, must, newShop, order, pass, sound } from './shop'

/** Un cliente con la spesa finita, che parte da lì. */
function shopper(state: State, col: number, row: number): PersonState {
  const person = customerAt(state, col, row)
  goToCheckout(state, person)
  return person
}
const spots = (state: State, checkout: Id): readonly number[] => lineSpots(planOf(state)).get(checkout)!
const line = (state: State, checkout: Id): readonly Id[] => state.lines.find((one) => one.checkout === checkout)?.people.map(({ who }) => who) ?? []
/** Dove sta e da che parte guarda. */
const where = ({ cell, facing }: PersonState): readonly number[] => [...inLot(cell), facing]

test('CL-90 e CL-91: la prima casella è quella da cui si paga; ognuno si mette dopo l’ultimo, il primo guarda la cassa e gli altri chi hanno davanti', () => {
  const state = newShop(), till = put(state, ['checkout-compact', 9, 9, E])
  assert.deepEqual(spots(state, till).slice(0, 5).map(inLot), [[10, 9], [11, 9], [12, 9], [13, 9], [13, 8]], 'dritta davanti alla cassa, e poi lungo il muro')
  const near = shopper(state, 12, 5), far = shopper(state, 5, 3), last = shopper(state, 3, 3)
  takeFrame(state)
  pass(state, 10)
  assert.deepEqual(line(state, till), [near.id, far.id, last.id], 'in ordine di arrivo')
  assert.deepEqual([near, far, last].map(where), [[10, 9, W], [11, 9, W], [12, 9, W]])
  assert.deepEqual([near, far, last].map((person) => [person.wake, waitsAt(state, person)]), [[null, till], [null, till], [null, till]], 'li sveglia la fila')
  // alla vista: quanti sono in fila, ogni volta che cambia, e chi aspetta
  const frame = takeFrame(state), slot = snapshot(state).furniture.find(({ now }) => now.id === till)!
  assert.deepEqual(frame.changes.flatMap((change) => (change.is === 'line' ? [[change.checkout, change.people]] : [])), [[slot.slot, 1], [slot.slot, 2], [slot.slot, 3]])
  assert.equal(slot.now.line, 3)
  const waiting = readSegments(frame).filter(({ action }) => action === ACTION.wait)
  assert.deepEqual(waiting.map(({ furniture }) => furniture), [slot.slot, slot.slot, slot.slot])
})

test('CL-90: uno esce dalla fila, e chi sta dietro avanza di un posto', () => {
  const state = newShop(), till = put(state, ['checkout-compact', 9, 9, E]), people = [shopper(state, 12, 5), shopper(state, 12, 4), shopper(state, 12, 3), shopper(state, 12, 2)]
  pass(state, 12)
  leaveLine(state, people[1])
  assert.equal(isAtCheckout(state, people[1]), false)
  leave(state, people[1])
  pass(state, 2)
  assert.deepEqual(line(state, till), [people[0].id, people[2].id, people[3].id])
  assert.deepEqual([people[0], people[2], people[3]].map(where), [[10, 9, W], [11, 9, W], [12, 9, W]])
  for (const person of [people[0], people[2], people[3]]) { leaveLine(state, person); leave(state, person) }
  assert.deepEqual(state.lines, [], 'una fila vuota non c’è più')
})

test('CL-90: nella fase 1 la cassa più vicina, senza contare la fila; a parità la prima comprata', () => {
  const state = newShop(), one = put(state, ['checkout-compact', 9, 9, E]), other = put(state, ['checkout-compact', 9, 4, E])
  const south = [shopper(state, 13, 10), shopper(state, 13, 11), shopper(state, 12, 10)], north = shopper(state, 13, 3)
  pass(state, 12)
  assert.deepEqual([line(state, one).toSorted(), line(state, other)], [south.map(({ id }) => id).toSorted(), [north.id]])
})

/** La sala vista dall'alto: # dove non si sta, e le file, ognuna con le sue lettere dalla prima casella. */
function drawing(state: State): readonly string[] {
  const plan = planOf(state), letters = new Map([...lineSpots(plan).values()].flatMap((cells, index) => cells.map((cell, place) => [cell, 'aAα'.codePointAt(index)! + place] as const)))
  return Array.from({ length: 10 }, (_, row) => Array.from({ length: 12 }, (_, col) => {
    const cell = cellNumber(at(col + 2, row + 2)), letter = letters.get(cell)
    return letter !== undefined ? String.fromCodePoint(letter) : canStand(plan, cell, 'customers') ? '.' : '#'
  }).join(''))
}

test('CL-91: due file non usano mai la stessa casella, e non finiscono proprio davanti a una porta; in una corsia, o vicino a una porta, solo se non c’è altro posto', () => {
  // l'ingresso è in basso, la porta del retro a destra: la prima fila va lungo il muro, poi se ne allontana
  assert.deepEqual(drawing(shopWith(['checkout-compact', 9, 9, E])), [
    'v...........',
    'u...........',
    't...........',
    's...........',
    'r...........',
    'qponmlkjihgf',
    '...........e',
    '.......#abcd',
    '............',
    '............',
  ])
  // con due scaffali la fila scende in mezzo: davanti agli scaffali non ci passa
  assert.deepEqual(drawing(shopWith(['checkout-compact', 5, 9, N], ['fridge-single-door', 3, 2, S], ['wall-shelf-small', 6, 2, S])), [
    '.#hg#.......',
    '..if........',
    '..je........',
    '..kd........',
    '..lc........',
    '..mb........',
    '..na........',
    '..o#.v......',
    '..p..u......',
    '..qrst......',
  ])
  const state = shopWith(['checkout-compact', 9, 9, E], ['checkout-compact', 9, 7, E], ['checkout-compact', 6, 9, W], ['gondola-small', 11, 4, S], ['wall-shelf-small', 5, 2, S])
  const lines = [...lineSpots(planOf(state)).values()], cells = lines.flat(), doors = planOf(state).doors.flatMap((door) => door.cells)
  assert.deepEqual([lines.length, new Set(cells).size], [3, cells.length])
  for (const one of lines) {
    assert.ok(one.length > 5 && one.length <= 22, `lunga ${one.length}`)
    assert.ok(!one.slice(5).some((cell) => doors.includes(cell)), 'proprio davanti a una porta')
    for (const [index, cell] of one.slice(1).entries()) {
      const [a, b] = [inLot(one[index]), inLot(cell)]
      assert.equal(Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]), 1, 'ogni casella è accanto a quella prima')
    }
  }
  // una cassa non ancora montata non ha una fila
  const parcel = put(state, ['checkout-compact', 5, 6, N], 'parcel')
  assert.equal(lineSpots(planOf(state)).has(parcel), false)
})

test('regole.md, 9: chi trova la fila più lunga delle sue caselle ci entra da tre passi, aspetta dov’è, e avanza quando si libera un posto', () => {
  const state = newShop(), till = put(state, ['checkout-compact', 9, 9, E]), places = spots(state, till).length
  const people = Array.from({ length: places + 2 }, (_, index) => shopper(state, 3 + (index % 9), 3 + Math.floor(index / 9)))
  pass(state, 30)
  assert.equal(line(state, till).length, places + 2)
  assert.deepEqual(line(state, till).slice(0, places).map((id) => getById(state.people, id, 'il cliente').cell), spots(state, till))
  const outside = line(state, till).slice(places).map((id) => getById(state.people, id, 'il cliente')), end = inLot(spots(state, till).at(-1)!)
  for (const { cell } of outside) { const [col, row] = inLot(cell); assert.ok(Math.abs(col - end[0]) + Math.abs(row - end[1]) <= 3, `(${col}, ${row}) è lontana da (${end})`) }
  const first = people.find(({ id }) => id === line(state, till)[0])!
  leaveLine(state, first)
  leave(state, first)
  pass(state, 5)
  assert.deepEqual(line(state, till).slice(0, places).map((id) => getById(state.people, id, 'il cliente').cell), spots(state, till))
})

test('CO-68 e CL-140: con qualcuno in fila la cassa non si sposta e non si vende; chi ci stava ancora andando sceglie di nuovo', () => {
  const state = newShop(), one = put(state, ['checkout-compact', 9, 9, E]), other = put(state, ['checkout-compact', 4, 9, W]), person = shopper(state, 13, 3)
  pass(state, 1)
  assert.deepEqual(state.lines.map(({ checkout, coming }) => [checkout, coming]), [[one, [person.id]]])
  must(state, { do: 'furniture.move', furniture: one, place: { ...at(9, 4), facing: E } })
  pass(state, 10)
  assert.deepEqual([line(state, one), where(person)], [[person.id], [10, 4, W]], 'l’ha seguita nel posto nuovo')
  const no = { ok: false, why: { code: 'use.queue' } }
  assert.deepEqual(order(state, { do: 'furniture.move', furniture: one, place: { ...at(9, 9), facing: E } }), no)
  assert.deepEqual(order(state, { do: 'furniture.sell', furniture: one, value: 0 }), no)
  const late = shopper(state, 3, 3)
  pass(state, 1)
  assert.deepEqual(state.lines.map(({ checkout }) => checkout), [one, other])
  must(state, { do: 'furniture.sell', furniture: other, value: 0 })
  pass(state, 10)
  assert.deepEqual(line(state, one), [person.id, late.id])
})

test('regole.md, 7: se cambia la pianta la fila si rimette nelle caselle nuove', () => {
  const state = newShop(), till = put(state, ['checkout-compact', 9, 9, E]), people = Array.from({ length: 8 }, (_, index) => shopper(state, 4 + index, 5))
  pass(state, 15)
  const before = spots(state, till)
  put(state, ['gondola-small', 11, 7, S])
  sound(state)
  pass(state, 6)
  assert.notDeepEqual(spots(state, till), before)
  assert.deepEqual(line(state, till).map((id) => getById(people, id, 'il cliente').cell), spots(state, till).slice(0, 8))
})

test('CL-143: riaperta a metà, chi andava alla cassa ci va ancora, e ognuno ha il suo posto in fila', () => {
  const state = newShop()
  put(state, ['checkout-compact', 9, 9, E])
  shopper(state, 12, 5)
  shopper(state, 3, 3)
  shopper(state, 3, 12)
  pass(state, 3.3)
  const again = unpack(JSON.parse(JSON.stringify(pack(state))))
  assert.equal(state.lines[0].people.length > 0 && state.lines[0].coming.length > 0, true, 'uno è in fila, uno no')
  for (const one of [state, again]) pass(one, 12)
  assert.equal(fingerprint(again), fingerprint(state))
  assert.equal(state.people.every(({ cell }) => cell !== cellNumber(at(3, 3))), true)
})
