import assert from 'node:assert/strict'
import test from 'node:test'
import { SOUNDS } from '@/shared/sounds'

test('AS-119: i suoni della fase 1 sono 21, tutti diversi', () => {
  assert.equal(SOUNDS.length, 21)
  assert.equal(new Set(SOUNDS).size, 21)
})
