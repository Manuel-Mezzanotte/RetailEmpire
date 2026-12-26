// Quanto può chiedere un account, e quanto lo si aspetta (docs/tecnica/salvataggi.md, 7). Qui non serve il database.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setImmediate as breathe } from 'node:timers/promises'
import { readBody, type Refused } from '../../src/server/http'
import { createBudget, createHeavy } from '../../src/server/saves/limits'

const MB = 1_048_576, MINUTE = 60_000, DAY = 86_400_000
/** Il no che lancia `run`: il codice, e fra quanti secondi si può riprovare. */
function noOf(run: () => unknown): unknown {
  try { run() } catch (error) { return seen(error) }
  return assert.fail('non ha detto di no')
}
const seen = (error: unknown) => [(error as Refused).refusal, (error as Refused).retryAfter]

test('salvataggi, 7: 15 MB al minuto e 1 GB al giorno per account, e poi si dice fra quanto si può', () => {
  let now = 1_000_000
  const budget = createBudget(() => now), full = { code: 'TOO_MANY_REQUESTS' }
  for (let i = 0; i < 5; i++) budget.spend('marta', 3 * MB)
  assert.deepEqual(noOf(() => budget.spend('marta', 1)), [full, 60])
  now += 45_500
  assert.deepEqual(noOf(() => budget.spend('marta', 1)), [full, 15], 'si arrotonda in su: chi riprova allora passa')
  budget.spend('luca', 15 * MB)
  // un no non conta: passato il minuto se ne possono scrivere di nuovo quindici
  now += 14_500
  budget.spend('marta', 15 * MB)

  // 1.024 MB: altri 994 dopo i primi trenta
  for (let written = 30; written < 1_020; written += 15) { now += MINUTE; budget.spend('marta', 15 * MB) }
  now += MINUTE
  budget.spend('marta', 4 * MB)
  assert.deepEqual(noOf(() => budget.spend('marta', 1)), [full, (1_000_000 + DAY - now) / 1_000])
  now = 1_000_000 + DAY
  budget.spend('marta', 15 * MB)
})

test('salvataggi, 7: due richieste pesanti per account e otto in tutto; chi finisce lascia il posto, anche se è andata male', async () => {
  const heavy = createHeavy(), ends: (() => void)[] = [], busy = [{ code: 'BUSY' }, 2]
  const start = (player: string) => heavy(player, () => new Promise<string>((done, fail) => { ends.push(ends.length === 0 ? () => fail(new Error('si è rotta')) : () => done('fatta')) }))
  const marta = [start('marta'), start('marta')]
  await assert.rejects(start('marta'), (error) => { assert.deepEqual(seen(error), busy); return true })
  const others = ['luca', 'luca', 'anna', 'anna', 'piero', 'piero'].map(start)
  await assert.rejects(start('sara'), (error) => { assert.deepEqual(seen(error), busy); return true })
  assert.equal(ends.length, 8)

  ends[0]()
  await assert.rejects(marta[0], /si è rotta/)
  const again = start('marta')
  await assert.rejects(start('marta'), 'adesso ne ha di nuovo due')
  for (const end of ends) end()
  assert.deepEqual(await Promise.all([marta[1], again, ...others]), Array.from({ length: 8 }, () => 'fatta'))
  const last = start('sara')
  ends[ends.length - 1]()
  assert.equal(await last, 'fatta')
})

test('salvataggi, 7: chi non finisce mai di mandare lascia il posto dopo un minuto', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let closed = false
  const slow = new ReadableStream<Uint8Array>({ start: (stream) => stream.enqueue(Uint8Array.of(1, 2, 3)), cancel: () => { closed = true } })
  const reading = readBody(new Request('http://localhost/api/saves/1', { method: 'PUT', body: slow, duplex: 'half' } as RequestInit), 100)
  const said = assert.rejects(reading, (error) => { assert.deepEqual(seen(error), [{ code: 'BUSY' }, 5]); return true })
  for (let i = 0; i < 5; i++) await breathe()
  t.mock.timers.tick(59_999)
  for (let i = 0; i < 5; i++) await breathe()
  assert.equal(closed, false)
  t.mock.timers.tick(1)
  await said
  assert.equal(closed, true)
})
