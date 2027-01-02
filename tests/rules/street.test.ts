// La strada davanti al lotto, e chi se ne va: capitolo 2, «Le vie da non chiudere».
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, check, snapshot, takeFrame, type State } from '../../src/rules'
import { goHome } from '../../src/rules/customers/visit'
import { planChanged } from '../../src/rules/walk/plan-changed'
import { planOf } from '../../src/rules/plan/plan'
import { wayInTo, wayOutFrom } from '../../src/rules/plan/street'
import type { PersonState } from '../../src/rules/state'
import { cellNumber } from '../../src/shared/basics'
import { S, put } from './placing'
import { line } from './sales'
import { at, inLot, newShop, sound } from './shop'
import { Viewer } from './viewer'
import { come } from './visits'

const cell = (col: number, row: number): number => cellNumber(at(col, row))
const isThere = (state: State, { id }: PersonState): boolean => state.people.some((person) => person.id === id)

test('CO-51: chi viene a piedi compare sulla casella dell’ultima riga da cui un ingresso è più vicino, e lì sparisce quando esce', () => {
  const state = newShop()
  // l'ingresso è fra le righe 11 e 12, alle colonne 11 e 12. L'ultima riga è la 18: davanti ci sono i posti auto, e il primo passaggio è alla colonna 14
  assert.deepEqual(inLot(wayInTo(planOf(state))), [14, 18])
  for (const [col, row] of [[12, 12], [11, 11], [3, 3], [13, 9]]) assert.deepEqual(inLot(wayOutFrom(planOf(state), cell(col, row))), [14, 18])
  // chiusa quella, la prossima
  put(state, ['bollard', 14, 18, S])
  planChanged(state)
  assert.deepEqual([wayInTo(planOf(state)), wayOutFrom(planOf(state), cell(5, 5))].map(inLot), [[15, 18], [15, 18]])
  // il retro non è un posto da clienti: chiederlo è un difetto
  assert.throws(() => wayOutFrom(planOf(state), cell(16, 3)), /non arriva alla strada/)
})

test('AS-90, CO-51: chi ha pagato esce con la busta e contento, e arrivato alla strada sparisce', () => {
  const state = newShop(), person = come(state, { list: [{ product: 'rice', units: 1, matters: 'normal', went: 'taken' }], taken: [line('rice', 1)] })
  const start = state.now, viewer = new Viewer(state)
  goHome(state, person)
  sound(state)
  const told = viewer.next().changes.filter(({ is }) => is === 'hands' || is === 'mood')
  assert.deepEqual(told.map((change) => ({ ...change, who: 0 })), [{ is: 'hands', at: start, who: 0, holds: { what: 'bag', products: ['rice'], fill: 1 } }])
  // da (8, 8) a (14, 18) sono 16 caselle: 6,4 minuti. Finito l'ultimo passo non c'è più
  for (let step = 0; step < 63; step++) { advance(state, state.now + 100); sound(state) }
  assert.deepEqual([isThere(state, person), inLot(person.cell), state.now - start], [true, [14, 18], 6_300])
  viewer.next()
  viewer.same()
  advance(state, start + 6_400)
  assert.equal(isThere(state, person), false)
  assert.ok(viewer.next().changes.some(({ is }) => is === 'leave'))
  assert.equal(snapshot(state).people.length, 1, 'resta il proprietario')
  assert.deepEqual(check(state), [])
})

test('AS-87, AS-90: chi esce senza niente è scontento, e a mani vuote', () => {
  const state = newShop(), person = come(state, { list: [{ product: 'rice', units: 1, matters: 'normal', went: 'missing' }] })
  takeFrame(state)
  goHome(state, person)
  const told = takeFrame(state).changes.filter(({ is }) => is === 'hands' || is === 'mood')
  assert.deepEqual(told.map((change) => ({ ...change, who: 0 })), [{ is: 'mood', at: state.now, who: 0, face: 'upset', hurry: false }])
})

test('CO-53: se mentre esce la strada cambia, dal passo dopo va per quella nuova, e può sparire altrove', () => {
  const state = newShop(), person = come(state, { taken: [line('rice', 1)] })
  goHome(state, person)
  advance(state, state.now + 4_000)
  put(state, ['bollard', 14, 18, S])
  planChanged(state)
  sound(state)
  // sulla riga 18 ci arriva una colonna più in là
  while (isThere(state, person)) { advance(state, state.now + 100); sound(state) }
  assert.deepEqual(inLot(person.cell), [15, 18])
})
