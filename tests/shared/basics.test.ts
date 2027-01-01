import assert from 'node:assert/strict'
import test from 'node:test'
import { cellCenter, cellFrom, cellNumber, lot } from '@/shared/basics'

test('formati, 1: lot(12, 11) è la casella (60, 77), cioè 48 colonne e 66 righe più in là', () => {
  assert.deepEqual(lot(12, 11), { col: 60, row: 77, floor: 0 })
  assert.deepEqual(lot(14, 18), { col: 62, row: 84, floor: 0 })
  assert.deepEqual(lot(1, 1, 2), { col: 49, row: 67, floor: 2 })
})

test('regole, 7: le caselle si contano da ovest a est, poi da nord a sud, poi un piano dopo l’altro', () => {
  assert.equal(cellNumber({ col: 1, row: 1, floor: 0 }), 0)
  assert.equal(cellNumber({ col: 120, row: 1, floor: 0 }), 119)
  assert.equal(cellNumber({ col: 1, row: 2, floor: 0 }), 120)
  assert.equal(cellNumber({ col: 60, row: 77, floor: 0 }), 9_179)
  // l'ultima del piano terra e la prima del piano dopo: ogni piano ne ha 10 320
  assert.equal(cellNumber({ col: 120, row: 86, floor: 0 }), 10_319)
  assert.equal(cellNumber({ col: 1, row: 1, floor: 1 }), 10_320)
})

test('formati, 1: da un numero si torna alla sua casella, piano compreso, e tutti stanno in 16 bit', () => {
  assert.deepEqual(cellFrom(0), { col: 1, row: 1, floor: 0 })
  assert.deepEqual(cellFrom(119), { col: 120, row: 1, floor: 0 })
  assert.deepEqual(cellFrom(120), { col: 1, row: 2, floor: 0 })
  assert.deepEqual(cellFrom(9_179), { col: 60, row: 77, floor: 0 })
  assert.deepEqual(cellFrom(10_319), { col: 120, row: 86, floor: 0 })
  assert.deepEqual(cellFrom(10_320), { col: 1, row: 1, floor: 1 })
  // l'ultima casella dell'ultimo piano: una strada viaggia in un Uint16Array, che arriva a 65 535
  const last = { col: 120, row: 86, floor: 4 }
  assert.equal(cellNumber(last), 51_599)
  assert.deepEqual(cellFrom(51_599), last)
})

test('formati, 1: il centro della casella (60, 77) è a 59,5 metri verso est e a 76,5 verso sud', () => {
  assert.deepEqual(cellCenter({ col: 60, row: 77, floor: 0 }), { x: 59.5, z: 76.5 })
})
