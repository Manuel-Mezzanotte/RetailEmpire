// L'indirizzo a cui risponde chiunque, senza accesso: lo chiedono Docker, l'aggiornamento sul mini PC e la dashboard.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { healthResponse } from '../../src/server/health'

test('/api/health dice che il sito è acceso e nient’altro: né versioni, né di chi è', async () => {
  const response = healthResponse()
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { status: 'ok' })
  assert.deepEqual([...response.headers], [['cache-control', 'no-store'], ['content-type', 'application/json']])
})
