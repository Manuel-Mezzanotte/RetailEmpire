import assert from 'node:assert/strict'
import test from 'node:test'
import { SOUNDS } from '@/shared/sounds'

// La tabella è quella di AS-119. Il codice non sta nel nome della prova: i suoni non ci sono ancora, e `rules:missing` li crederebbe fatti.
test('formati, i suoni: quelli della fase 1 sono 20, tutti diversi', () => {
  assert.equal(SOUNDS.length, 20)
  assert.equal(new Set(SOUNDS).size, 20)
})
