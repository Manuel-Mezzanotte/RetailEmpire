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
const hide = (page: Page, on: boolean): Promise<void> => page.evaluate(`Object.defineProperty(document, 'hidden', { configurable: true, value: ${on} }); document.dispatchEvent(new Event('visibilitychange'))`)
/** Il più forte di ciò che si è sentito in tanti millesimi, guardando di continuo. */
const loudestIn = (page: Page, time: number): Promise<number> => page.evaluate(`new Promise((done) => {
  const end = performance.now() + ${time}
  let most = 0
  const look = () => { most = Math.max(most, window.loudest()); performance.now() < end ? requestAnimationFrame(look) : done(most) }
  look()
})`)

/** Aspetta che i suoni siano preparati: il motore c'è, fermo, e chi li prepara ha finito. */
const ready = (page: Page): Promise<unknown> => page.waitForFunction(() => {
  const { engines, prepared } = window as unknown as { engines: AudioContext[]; prepared: number }
  return engines.length === 1 && prepared >= 20
}, undefined, { timeout: 10_000 })
/** Quanti suoni sono già pronti. */
const PREPARED = `(() => {
  window.prepared = 0
  const create = BaseAudioContext.prototype.createBuffer
  BaseAudioContext.prototype.createBuffer = function (...how) { window.prepared++; return create.apply(this, how) }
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

test('AS-117: il primo clic nella pagina di ingresso accende i suoni, uno solo, e nel negozio il primo clic si sente subito', () =>
  withPage('/dev/entry', async (page) => {
    await page.addInitScript({ content: EAR })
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
    // un clic solo, il primo nel negozio
    const heard = loudestIn(page, 1_000)
    await button(page, 'Prodotti').click()
    await tablet(page, 'Prodotti').waitFor()
    assert.ok(await heard > 0.001, 'il tablet che si apre non si sente')
    assert.deepEqual(await engines(page), ['running'], 'il motore è uno solo, quello dell’ingresso')
  }))

test('AS-117, SC-155: con «Tutto a zero» scelto l’altra volta il motore è già pronto, e il primo clic nel negozio non si sente', () =>
  withPage('/dev/entry', async (page) => {
    await page.addInitScript({ content: EAR })
    await page.addInitScript({ content: ENGINES })
    await page.addInitScript({ content: PREPARED })
    await page.addInitScript("localStorage.setItem('volumes', JSON.stringify({ now: { all: 0, buttons: 60 } }))")
    await page.reload()
    await ready(page)
    await signUp(page, somebody())
    await engineIs(page, 'running')
    await button(page, 'Nuova partita').click()
    await nameField(page).fill('Via Roma')
    await create(page).click()
    await inShop(page)
    const heard = loudestIn(page, 1_000)
    await button(page, 'Prodotti').click()
    await tablet(page, 'Prodotti').waitFor()
    assert.equal(await heard, 0)
  }))
