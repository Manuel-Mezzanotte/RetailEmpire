// Gli avvisi di chi da qui non può giocare: un telefono, un browser che non basta. Si leggono prima di chiedere un account.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { BrowserContextOptions, Page } from 'playwright-core'
import { withPage } from '../../setup/browser'
import { button, field } from './entry-page'

const BROWSER = 'Questo browser non riesce a mostrare il negozio.', FINGERS = 'Si gioca da un computer, con mouse e tastiera.'

/** L'avviso c'è, è uno solo, non ha pulsanti, non si chiude, e di quello che c'è sotto non si usa niente. */
async function onlySays(page: Page, title: string, more = ''): Promise<void> {
  const notice = page.getByRole('alertdialog', { name: title })
  await notice.waitFor()
  assert.equal(await page.getByRole('alertdialog').count(), 1)
  assert.equal((await notice.innerText()).trim().replaceAll(/\s+/g, ' '), `${title} ${more}`.trim())
  assert.equal(await notice.getByRole('button').count(), 0)
  await page.keyboard.press('Escape')
  await page.mouse.click(4, 4)
  await page.waitForTimeout(300)
  assert.ok(await notice.isVisible(), 'si chiude')
  assert.equal(await button(page, 'Registrati').count(), 0, 'si può ancora chiedere un account')
  for (let times = 0; times < 6; times++) {
    await page.keyboard.press('Tab')
    assert.ok(await page.evaluate(() => !document.activeElement?.closest('form')), 'con Tab si arriva alle caselle')
  }
}
/** Si può giocare: la registrazione è lì, senza avvisi. */
async function canSignUp(page: Page): Promise<void> {
  await field(page, 'Email').waitFor()
  await page.waitForTimeout(100)
  assert.equal(await page.getByRole('alertdialog').count(), 0)
}

test('SC-20: a un browser senza 3D, processi separati, compressione o memoria per le copie lo si dice prima di chiedere un account', async () => {
  const missing: Readonly<Record<string, string>> = {
    'WebGL 2': `{ const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return kind === 'webgl2' ? null : get.call(this, kind, ...rest) } }`,
    'processi separati': 'delete window.Worker',
    'compressione': 'delete window.CompressionStream',
    'memoria': `Object.defineProperty(window, 'indexedDB', { value: undefined })`,
  }
  for (const [what, remove] of Object.entries(missing)) {
    await withPage('/', async (page) => {
      await canSignUp(page)
      await page.addInitScript(remove)
      await page.reload()
      await onlySays(page, BROWSER, 'Aggiornalo o provane un altro.').catch((error: unknown) => { throw new Error(`senza ${what}`, { cause: error }) })
    })
  }
  // la memoria c'è, ma a questa pagina è vietata
  await withPage('/', async (page) => {
    await page.addInitScript(`Object.defineProperty(window, 'indexedDB', { get() { throw new Error('vietata dalla prova') } })`)
    await page.reload()
    await onlySays(page, BROWSER, 'Aggiornalo o provane un altro.')
  }, /vietata dalla prova/)
})

test('SC-20: guardare se il browser basta non tiene occupata la scheda grafica', async () => {
  await withPage('/', async (page) => {
    await page.addInitScript(`(() => {
      const get = HTMLCanvasElement.prototype.getContext
      window.__cards = []
      HTMLCanvasElement.prototype.getContext = function (...all) { const card = get.apply(this, all); if (all[0] === 'webgl2' && card) window.__cards.push(card); return card }
    })()`)
    await page.reload()
    await canSignUp(page)
    assert.deepEqual(await page.evaluate('window.__cards.length > 0 && window.__cards.every((card) => card.isContextLost())'), true)
  })
})

test('SC-168: da un telefono e da un tablet si legge l’avviso; un computer con lo schermo a tocco si usa con il mouse', async () => {
  const touch: readonly BrowserContextOptions[] = [
    { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true },
    { viewport: { width: 1366, height: 1024 }, isMobile: true, hasTouch: true },
  ]
  await withPage('/', async (page) => {
    await canSignUp(page)
    for (const options of touch) {
      const context = await page.context().browser()?.newContext({ ...options, locale: 'it-IT' }) ?? assert.fail('il browser non c’è più')
      try {
        const phone = await context.newPage()
        await phone.goto(page.url())
        await onlySays(phone, FINGERS)
      } finally {
        await context.close()
      }
    }
    // uno schermo che si può toccare c'è, ma si usa il mouse
    await page.addInitScript(`(() => {
      const ask = window.matchMedia.bind(window)
      window.matchMedia = (question) => ask(question.includes('any-pointer: coarse') ? 'all' : question)
      Object.defineProperty(navigator, 'maxTouchPoints', { value: 10 })
      window.ontouchstart = null
    })()`)
    await page.reload()
    assert.ok(await page.evaluate(() => matchMedia('(any-pointer: coarse)').matches && navigator.maxTouchPoints === 10))
    await canSignUp(page)
  })
})
