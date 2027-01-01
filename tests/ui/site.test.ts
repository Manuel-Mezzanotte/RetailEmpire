// Quanto si aspetta il sito (SC-12). Come si vede sul pulsante lo guarda parts.game.ts.
import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { createAsker, inTime } from '@/ui/site'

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

/** Chi chiede al sito da una pagina. `replies`: una risposta per ogni richiesta partita, da dare quando lo dice la prova. */
function page(t: TestContext) {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const reported = t.mock.method(console, 'error', () => {}), shown: string[] = [], got: string[] = [], replies: ((answer: string) => void)[] = [], stopped: number[] = []
  const { ask, end } = createAsker((state) => shown.push(state))
  const settled = (): Promise<void> => new Promise((done) => setImmediate(done))
  return {
    shown, got, replies, stopped, reported: () => reported.mock.callCount(),
    ask: () => ask((signal) => new Promise<string>((done) => {
      const mine = replies.push(done)
      signal.addEventListener('abort', () => stopped.push(mine))
    }), (answer) => got.push(answer)),
    reply: async (which: number, answer: string) => { replies[which - 1](answer); await settled() },
    wait: async (ms: number) => { t.mock.timers.tick(ms); await settled() },
    end: async () => { end(); await settled() },
  }
}

test('una richiesta alla volta: chiedere ancora mentre si aspetta non fa partire niente, e la prima risposta arriva', async (t) => {
  const site = page(t)
  site.ask()
  site.ask()
  assert.equal(site.replies.length, 1)
  await site.reply(1, 'ciao Marta')
  assert.deepEqual([site.shown, site.got], [['waiting', 'still'], ['ciao Marta']])
  // poi si può chiedere ancora
  site.ask()
  await site.reply(2, 'eccoti')
  assert.deepEqual(site.got, ['ciao Marta', 'eccoti'])
})

test('se il sito tace lo si dice e si segnala una volta; riprovando si aspetta la risposta nuova, e quella vecchia non conta più', async (t) => {
  const site = page(t)
  site.ask()
  await site.wait(10_000)
  assert.deepEqual([site.shown, site.stopped, site.reported()], [['waiting', 'silent'], [1], 1])
  site.ask()
  await site.reply(1, 'in ritardo')
  assert.deepEqual([site.shown, site.got], [['waiting', 'silent', 'waiting'], []])
  await site.reply(2, 'in tempo')
  assert.deepEqual([site.shown.at(-1), site.got, site.reported()], ['still', ['in tempo'], 1])
})

test('chiusa la pagina la richiesta si ferma, e non arriva più niente: né la risposta, né un errore', async (t) => {
  const site = page(t)
  site.ask()
  await site.end()
  await site.reply(1, 'ciao Marta')
  await site.wait(10_000)
  assert.deepEqual([site.shown, site.stopped, site.got, site.reported()], [['waiting'], [1], [], 0])
})
