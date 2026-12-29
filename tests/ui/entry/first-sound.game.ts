// Il primo clic, prima del negozio (capitolo 9, AS-117): il browser lascia partire i suoni solo dopo un gesto, e prepararli richiede tempo.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { somebody } from '../../server/somebody'
import { withPage } from '../../setup/browser'
import { EAR } from '../ear'
import { tablet } from '../shop-page'
import { button, field, signUp } from './entry-page'
import { create, inShop, nameField } from './new-game-page'

/** Tiene da parte i motori dei suoni che nascono, per chiedere se sono accesi. */
const ENGINES = `(() => {
  const Engine = window.AudioContext
  window.engines = []
  window.AudioContext = class extends Engine { constructor(...how) { super(...how); window.engines.push(this) } }
})()`
/** Aspetta che il primo motore sia in quello stato. */
const engineIs = (page: Page, wanted: string): Promise<unknown> => page.waitForFunction((state) => (window as unknown as { engines: AudioContext[] }).engines[0]?.state === state, wanted, { timeout: 5_000 })
const engines = (page: Page): Promise<string[]> => page.evaluate("window.engines.map(({ state }) => state)")
/** Il più forte di ciò che si è sentito in tanti millesimi, guardando di continuo. */
const loudestIn = (page: Page, time: number): Promise<number> => page.evaluate(`new Promise((done) => {
  const end = performance.now() + ${time}
  let most = 0
  const look = () => { most = Math.max(most, window.loudest()); performance.now() < end ? requestAnimationFrame(look) : done(most) }
  look()
})`)

test('AS-117: il primo clic nella pagina di ingresso accende i suoni, uno solo, e nel negozio il primo clic si sente subito', () =>
  withPage('/dev/entry', async (page) => {
    await page.addInitScript({ content: EAR })
    await page.addInitScript({ content: ENGINES })
    await page.reload()
    await field(page, 'Email').waitFor()
    assert.deepEqual(await engines(page), [], 'prima di un gesto il gioco è muto')
    await field(page, 'Email').click()
    await engineIs(page, 'running')

    // a pagina nascosta il motore si ferma, e tornando riparte
    const hide = (on: boolean): Promise<void> => page.evaluate(`Object.defineProperty(document, 'hidden', { configurable: true, value: ${on} }); document.dispatchEvent(new Event('visibilitychange'))`)
    await hide(true)
    await engineIs(page, 'suspended')
    await hide(false)
    await engineIs(page, 'running')

    await signUp(page, somebody())
    await button(page, 'Nuova partita').click()
    await nameField(page).fill('Via Roma')
    await create(page).click()
    await inShop(page)
    // un clic solo, il primo nel negozio
    const heard = loudestIn(page, 1_000)
    await button(page, 'Prodotti').click()
    await tablet(page, 'Prodotti').waitFor()
    assert.ok(await heard > 0.001, 'il tablet che si apre non si sente')
    assert.deepEqual(await engines(page), ['running'], 'il motore è uno solo, quello dell’ingresso')
  }))
