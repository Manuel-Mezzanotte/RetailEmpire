// Una pagina del gioco in un Chromium senza finestra, per i file `*.game.ts`. Il sito lo accende `npm run test:game`.
import assert from 'node:assert/strict'
import { after } from 'node:test'
import { chromium, type Browser, type Page } from 'playwright-core'

let opened: Promise<Browser> | null = null
after(async () => (await opened)?.close())

/**
 * Apre un indirizzo del gioco (`/dev/ready/first-day`) e alla fine controlla che la pagina non si sia lamentata: nessun
 * errore nella console, nessuna eccezione. `expected` dice quali lamentele la prova si aspetta.
 */
export async function withPage(address: string, run: (page: Page) => Promise<void>, expected: RegExp = /^$/): Promise<void> {
  const site = process.env.GAME_URL
  assert.ok(site, 'il gioco non è acceso: npm run test:game')
  opened ??= chromium.launch()
  const context = await (await opened).newContext({ baseURL: site, viewport: { width: 1280, height: 720 }, locale: 'it-IT' })
  try {
    const page = await context.newPage()
    const problems: string[] = []
    // di un file che non si trova la console scrive l'indirizzo a parte
    page.on('console', (message) => message.type() === 'error' && problems.push(`${message.text()} (${message.location().url})`))
    page.on('pageerror', (error) => problems.push(String(error)))
    await page.goto(address)
    await run(page)
    assert.deepEqual(problems.filter((problem) => !expected.test(problem)), [], `errori nella pagina ${address}`)
  } finally {
    await context.close()
  }
}
