// Il primo clic, prima del negozio (capitolo 9, AS-117): il browser lascia partire i suoni solo dopo un gesto, e prepararli richiede tempo.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { somebody } from '../../server/somebody'
import { withPage } from '../../setup/browser'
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
const hide = (page: Page, on: boolean): Promise<void> => page.evaluate(`Object.defineProperty(document, 'hidden', { configurable: true, value: ${on} }); document.dispatchEvent(new Event('visibilitychange'))`)
/** Aspetta che i suoni siano pronti: il motore c'è, fermo, e i file sono arrivati tutti. Il brusio no: si scarica quando serve. */
const ready = (page: Page): Promise<unknown> => page.waitForFunction(() => {
  const { engines, prepared } = window as unknown as { engines: AudioContext[]; prepared: number }
  return engines.length === 1 && prepared === 32
}, undefined, { timeout: 10_000 })
/** Quanti suoni sono già pronti. */
const PREPARED = `(() => {
  window.prepared = 0
  const decode = BaseAudioContext.prototype.decodeAudioData
  BaseAudioContext.prototype.decodeAudioData = async function (...how) { const buffer = await decode.apply(this, how); window.prepared++; return buffer }
})()`

test('AS-117: il motore dei suoni nasce mentre la pagina si apre e resta fermo; il primo clic lo accende e basta, e la console resta pulita', () =>
  withPage('/dev/entry', async (page) => {
    const said: string[] = []
    page.on('console', (message) => said.push(message.text()))
    await page.addInitScript({ content: ENGINES })
    await page.addInitScript({ content: PREPARED })
    await page.reload()
    await ready(page)
    // andando via e tornando prima di un gesto resta fermo, e il browser non ha niente da dire
    for (const on of [true, false]) await hide(page, on)
    await page.waitForTimeout(300)
    assert.deepEqual(await engines(page), ['suspended'], 'prima di un gesto il gioco è muto')
    await field(page, 'Email').click()
    await engineIs(page, 'running')
    assert.deepEqual(await engines(page), ['running'], 'il clic ne ha costruito un altro')
    assert.deepEqual(said, [])
  }))

test('AS-117: il primo clic nella pagina di ingresso accende i suoni, e nel negozio il motore è ancora quello', () =>
  withPage('/dev/entry', async (page) => {
    await page.addInitScript({ content: ENGINES })
    await page.reload()
    await field(page, 'Email').waitFor()
    assert.ok(!(await engines(page)).includes('running'), 'prima di un gesto il gioco è muto')
    await field(page, 'Email').click()
    await engineIs(page, 'running')

    // a pagina nascosta il motore si ferma, e tornando riparte
    await hide(page, true)
    await engineIs(page, 'suspended')
    await hide(page, false)
    await engineIs(page, 'running')

    await signUp(page, somebody())
    await button(page, 'Nuova partita').click()
    await nameField(page).fill('Via Roma')
    await create(page).click()
    await inShop(page)
    await button(page, 'Prodotti').click()
    assert.deepEqual(await engines(page), ['running'], 'il motore è uno solo, quello dell’ingresso')
  }))
