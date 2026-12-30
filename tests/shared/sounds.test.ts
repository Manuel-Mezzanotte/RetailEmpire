import assert from 'node:assert/strict'
import test from 'node:test'
import { CROWDS, SOUNDS } from '@/shared/sounds'

// La tabella è quella di AS-119. Il codice non sta nel nome della prova: che ognuno abbia i suoi file lo guarda tests/audio/files.test.ts.
test('formati, i suoni: quelli della fase 1 sono 16, tutti diversi: 14 che qualcuno chiede e i due cicli del brusio', () => {
  assert.deepEqual([SOUNDS.length, CROWDS.length], [14, 2])
  assert.equal(new Set<string>([...SOUNDS, ...CROWDS]).size, 16)
})
