// Il gioco in una scheda vera, che si può coprire con un'altra. Playwright alle sue pagine fa credere di essere sempre davanti, e
// così PA-46 non si potrebbe provare: questa scheda la apre il browser da solo, e la prova le parla direttamente.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

export interface RealTab {
  /** Esegue un'espressione nella pagina. */
  js<T>(expression: string): Promise<T>
  /** Aspetta che un'espressione diventi vera. */
  until(expression: string): Promise<void>
  press(code: string): Promise<void>
  /** Apre un'altra scheda e ci passa: la pagina del gioco non si vede più. */
  leave(): Promise<void>
  /** Torna sulla pagina del gioco. */
  back(): Promise<void>
}

/** Apre l'indirizzo e alla fine controlla che la pagina non si sia lamentata. */
export async function withRealTab(address: string, run: (tab: RealTab) => Promise<void>): Promise<void> {
  const site = process.env.GAME_URL
  assert.ok(site, 'il gioco non è acceso: npm run test:game')
  // quello intero: il Chromium ridotto non ha schede che si nascondono
  const browser = await chromium.launch({ channel: 'chromium' })
  try {
    const cdp = await browser.newBrowserCDPSession()
    const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' })
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: false })
    const waiting = new Map<number, (answer: { result?: unknown; error?: unknown }) => void>()
    const problems: string[] = []
    let last = 0
    cdp.on('Target.receivedMessageFromTarget', ({ message }) => {
      const { id, method, params, ...answer } = JSON.parse(message) as { id?: number; method?: string; params?: Record<string, never>; result?: unknown; error?: unknown }
      if (id !== undefined) { waiting.get(id)?.(answer); waiting.delete(id) }
      const { type, entry, exceptionDetails, args } = (params ?? {}) as { type?: string; entry?: { level: string; text: string }; exceptionDetails?: unknown; args?: unknown }
      if (method === 'Runtime.exceptionThrown') problems.push(JSON.stringify(exceptionDetails))
      if (method === 'Runtime.consoleAPICalled' && type === 'error') problems.push(JSON.stringify(args))
      if (method === 'Log.entryAdded' && entry?.level === 'error') problems.push(entry.text)
    })
    const send = async (method: string, params: object = {}): Promise<unknown> => {
      const id = ++last
      const answer = new Promise<{ result?: unknown; error?: unknown }>((resolve) => { waiting.set(id, resolve) })
      await cdp.send('Target.sendMessageToTarget', { sessionId, message: JSON.stringify({ id, method, params }) })
      const { result, error } = await answer
      assert.equal(error, undefined, `${method}: ${JSON.stringify(error)}`)
      return result
    }
    const js = async <T>(expression: string): Promise<T> => {
      const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }) as { result: { value: T }; exceptionDetails?: unknown }
      assert.equal(exceptionDetails, undefined, `${expression}: ${JSON.stringify(exceptionDetails)}`)
      return result.value
    }
    const front = async (id: string): Promise<void> => { await cdp.send('Target.activateTarget', { targetId: id }) }
    const until = async (expression: string): Promise<void> => {
      for (let tries = 0; tries < 300; tries++) {
        if (await js<boolean>(`Boolean(${expression})`)) return
        await new Promise((resolve) => { setTimeout(resolve, 50) })
      }
      assert.fail(`dopo 15 secondi ancora no: ${expression}`)
    }
    for (const domain of ['Runtime', 'Log', 'Page']) await send(`${domain}.enable`)
    await front(targetId)
    await send('Page.navigate', { url: `${site}${address}` })
    await run({
      js, until,
      async press(code) { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, code }) },
      async leave() {
        await front((await cdp.send('Target.createTarget', { url: 'about:blank' })).targetId)
        await until(`document.hidden`)
      },
      async back() {
        await front(targetId)
        await until(`!document.hidden && document.hasFocus()`)
      },
    })
    assert.deepEqual(problems, [], `errori nella pagina ${address}`)
  } finally {
    await browser.close()
  }
}
