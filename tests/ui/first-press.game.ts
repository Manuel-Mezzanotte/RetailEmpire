// Ciò che si vede risponde già. Con gli script lenti si preme nello stesso istante in cui il pulsante compare, da dentro la pagina: più
// svelti di così non si può. Un clic o un tasto che si perde zitto è un difetto: o vale subito, o il pulsante non si vede ancora.
//
// Vale sul gioco costruito, quello di `npm run test:game`. Sul sito di sviluppo «Esci dall’account» cade, e non è un difetto: lì React rifà due
// volte gli effetti di ciò che è appena comparso, e la richiesta partita in quell'istante si ferma. Chi gioca non lo vede mai.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { somebody } from '../server/somebody'
import { withPage } from '../setup/browser'
import { button, field, inMenu, signUp } from './entry/entry-page'
import { open } from './shop-page'

/** Preme il pulsante con questo nome appena c'è, una volta sola. È un testo e non una funzione: vedi ./what-runs.ts. */
const press = (name: string): string => `(() => {
  const watcher = new MutationObserver(() => {
    const button = [...document.querySelectorAll('button')].find((one) => one.innerText.trim() === ${JSON.stringify(name)})
    if (!button) return
    watcher.disconnect()
    window.__pressed = true
    button.click()
  })
  watcher.observe(document, { childList: true, subtree: true })
})()`

/** Riapre la pagina con ogni script in ritardo, e preme `name` appena compare. Poi deve succedere `then`. */
async function pressAtOnce(page: Page, name: string, then: () => Promise<unknown>): Promise<void> {
  await page.addInitScript(press(name))
  await page.route('**/*.js', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 100 + Math.random() * 400))
    await route.continue()
  })
  await page.reload()
  await then().catch(() => assert.fail(`«${name}» premuto appena compare non fa niente`))
  assert.ok(await page.evaluate(() => '__pressed' in window) || name === 'Vai al gioco', `«${name}» non è mai stato premuto`)
}
const soon = { timeout: 8_000 }

test('SC-17, SC-18: nelle pagine prima della partita vale anche il primo clic, con gli script ancora in viaggio', async () => {
  const newcomer: [name: string, then: (page: Page) => Promise<unknown>][] = [
    ['Registrati', (page) => page.getByText('Controlla l’email: sembra scritta male.').waitFor(soon)],
    ['Ho già un account', (page) => field(page, 'Nome utente o email').waitFor(soon)],
    ['English', (page) => button(page, 'Sign up').waitFor(soon)],
  ]
  for (const [name, then] of newcomer) await withPage('/', (page) => pressAtOnce(page, name, () => then(page)))
  await withPage('/non-c-e', (page) => pressAtOnce(page, 'Vai al gioco', () => button(page, 'Registrati').waitFor(soon)), /404/)

  // chi è già entrato da qui: il menu, e poi l'accesso
  await withPage('/', async (page) => {
    await signUp(page, somebody())
    await pressAtOnce(page, 'Esci dall’account', () => button(page, 'Accedi').waitFor(soon))
    assert.equal(await inMenu(page).count(), 0)
  })
  for (const [name, then] of [
    ['Accedi', (page) => page.getByText('Nome utente, email o password non corretti.').waitFor(soon)],
    ['Crea un account', (page) => button(page, 'Registrati').waitFor(soon)],
  ] satisfies typeof newcomer) {
    await withPage('/', async (page) => {
      await page.evaluate(() => localStorage.setItem('entered', 'yes'))
      await pressAtOnce(page, name, () => then(page))
    })
  }
})

test('SC-32: nel negozio vale anche il primo clic su «Costruisci»', async () => {
  await withPage('/dev/ui/shop?rules=real&game=new', async (page) => {
    await page.evaluate(press('Costruisci'))
    await open(page)
    await page.getByRole('dialog').waitFor(soon)
  })
})

/** Le pagine delle regole arrivano mezzo secondo dopo, come su un computer lento appena acceso. Tutto il resto arriva subito. */
const LATE_PAGES = `(() => {
  const Real = window.Worker
  window.Worker = class extends Real {
    set onmessage(hear) { super.onmessage = (event) => (event.data?.kind === 'page' ? setTimeout(() => hear(event), 500) : hear(event)) }
  }
})()`

test('PA-45, SC-30: Spazio vale appena si vede il negozio, anche se la barra in alto non è ancora arrivata', async () => {
  await withPage('/dev/ui/shop?rules=real&game=new', async (page) => {
    await page.addInitScript(LATE_PAGES)
    await page.reload()
    await open(page)
    await button(page, 'Costruisci').waitFor()
    await page.keyboard.press('Space')
    await button(page, 'Metti in pausa').waitFor(soon)
  })
})
