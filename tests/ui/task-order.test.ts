import assert from 'node:assert/strict'
import { test } from 'node:test'
import { movedTo, placeOf } from '../../src/ui/game/task-order'

// 10 è in corso, 20 e 30 aspettano, 90 è «Servi»
const LIST = [10, 20, 30, 90]

test('SC-231: trascinando una figurina prende il posto dove la si lascia, e le altre si stringono', () => {
  assert.deepEqual(movedTo([10, 20, 30], 30, 1, null), [10, 30, 20])
  assert.deepEqual(movedTo([10, 20, 30], 10, 2, null), [20, 30, 10])
  // fra due posti vale il più vicino, e fuori dalla fila il primo o l'ultimo
  assert.deepEqual(movedTo([10, 20, 30], 30, 0.6, null), [10, 30, 20])
  assert.deepEqual(movedTo([10, 20, 30], 30, -3, null), [30, 10, 20])
  assert.deepEqual(movedTo([10, 20, 30], 10, 9, null), [20, 30, 10])
})

test('SC-231, PA-34: niente va oltre «Servi» che aspetta; se invece è lui quello in corso, gli si può passare davanti', () => {
  assert.deepEqual(movedTo(LIST, 20, 9, 90), [10, 30, 20, 90])
  assert.deepEqual(movedTo(LIST, 10, 3, 90), [20, 30, 10, 90])
  assert.deepEqual(movedTo([90, 20, 30], 30, 0, 90), [30, 90, 20])
  assert.deepEqual(movedTo([90, 20, 30], 20, 5, 90), [90, 30, 20])
})

test('SC-231: il comando dice davanti a chi va il lavoro, o che va in fondo', () => {
  assert.equal(placeOf([30, 10, 20], 30), 10)
  assert.equal(placeOf([10, 30, 20], 20), null)
})
