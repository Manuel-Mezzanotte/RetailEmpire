// Quanto si aspetta il sito (SC-12). Come si vede sul pulsante lo guarda parts.game.ts.
import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { inTime } from '@/ui/site'

/** Un sito che risponde dopo un po', o mai. `stopped`: se gli hanno detto di smettere. */
function site(t: TestContext, after: number | null, listens = true) {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const seen = { stopped: false, ended: null as string | null }, stop = new AbortController()
  const request = (signal: AbortSignal) => new Promise<string>((done, fail) => {
    signal.addEventListener('abort', () => {
      seen.stopped = true
      if (listens) fail(signal.reason as Error)
    })
    if (after !== null) setTimeout(() => done('ciao Marta'), after)
  })
  inTime(request, stop).then((answer) => { seen.ended = answer }, (error: Error) => { seen.ended = `errore: ${error.message}` })
  const wait = async (ms: number): Promise<typeof seen> => {
    t.mock.timers.tick(ms)
    await new Promise<void>((done) => setImmediate(done))
    return { ...seen }
  }
  return { wait, stop }
}

test('i dieci secondi di SC-12: una risposta che arriva un attimo prima vale, e il sito non viene fermato', async (t) => {
  const { wait } = site(t, 9_999)
  assert.deepEqual(await wait(9_998), { stopped: false, ended: null })
  assert.deepEqual(await wait(1), { stopped: false, ended: 'ciao Marta' })
  // e dopo non succede più niente
  assert.deepEqual(await wait(60_000), { stopped: false, ended: 'ciao Marta' })
})

test('i dieci secondi di SC-12: passati quelli si smette di aspettare e la richiesta si ferma', async (t) => {
  for (const listens of [true, false]) {
    const { wait } = site(t, null, listens)
    assert.deepEqual(await wait(9_999), { stopped: false, ended: null })
    assert.deepEqual(await wait(1), { stopped: true, ended: 'errore: il sito non ha risposto in 10 secondi' }, listens ? '' : 'anche se la richiesta non dà retta')
    t.mock.timers.reset()
  }
})

test('i dieci secondi di SC-12: una risposta in ritardo non conta più', async (t) => {
  const { wait } = site(t, 10_500, false)
  await wait(10_000)
  assert.match((await wait(1_000)).ended ?? '', /^errore/)
})
