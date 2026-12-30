// «Elimina l'account» (PA-12), prima della sua finestra: dal browser si toglie solo dopo che il sito ha detto di sì.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import type { SiteRefusal } from '../../../src/shared/saves'
import { removeAccount } from '../../../src/ui/entry/requests'

test('PA-12: le copie di questo browser si tolgono solo quando il sito ha eliminato l’account; con un no, o se non risponde, resta tutto', async (t) => {
  const player = { id: 'marta', username: 'marta' } as Parameters<typeof removeAccount>[0], password = randomUUID()
  let wiped = 0, answer = (): Promise<Response> => Promise.resolve(Response.json({}))
  const fetching = t.mock.method(globalThis, 'fetch', () => answer())
  const remove = () => removeAccount(player, password, { wipe: () => { wiped++; return Promise.resolve('done') } })(new AbortController().signal)
  const no = (code: SiteRefusal['code'], status: number, seconds = 0) => { answer = () => Promise.resolve(Response.json({ error: { code } }, { status, headers: { 'retry-after': String(seconds) } })) }

  no('WRONG_CREDENTIALS', 401)
  assert.deepEqual(await remove(), { refused: 'wrong' })
  no('TOO_MANY_REQUESTS', 429, 841)
  assert.deepEqual(await remove(), { refused: { minutes: 15 } })
  no('AUTH_REQUIRED', 401)
  assert.equal(await remove(), 'nobody')
  no('ACCOUNT_CHANGED', 409)
  assert.equal(await remove(), 'another')
  no('UNAVAILABLE', 503)
  await assert.rejects(remove(), /UNAVAILABLE/)
  answer = () => Promise.reject(new TypeError('Failed to fetch'))
  await assert.rejects(remove(), /Failed to fetch/)
  assert.equal(wiped, 0)

  answer = () => Promise.resolve(Response.json({}))
  assert.equal(await remove(), 'gone')
  assert.equal(wiped, 1)
  const [address, init] = fetching.mock.calls.at(-1)?.arguments as unknown as [string, RequestInit]
  assert.deepEqual([address, init.method, Reflect.get(init.headers ?? {}, 'x-player'), JSON.parse(String(init.body))], ['/api/account', 'DELETE', 'marta', { password }])
})
