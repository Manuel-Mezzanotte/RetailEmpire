import assert from 'node:assert/strict'
import test from 'node:test'
import { fits } from '@/ui/window-size'

test('i numeri di SC-169 e SC-173: si gioca da 1152 × 620 punti in su, e con lo zoom al 125% una finestra da 1280 × 720 non basta', () => {
  assert.equal(fits({ width: 1152, height: 620 }), true)
  assert.equal(fits({ width: 1151, height: 620 }), false)
  assert.equal(fits({ width: 1152, height: 619 }), false)
  assert.equal(fits({ width: 1280, height: 720 }), true)
  assert.equal(fits({ width: 1280 / 1.25, height: 720 / 1.25 }), false)
  // larga ma bassa, alta ma stretta
  assert.equal(fits({ width: 1920, height: 600 }), false)
  assert.equal(fits({ width: 1000, height: 1080 }), false)
})
