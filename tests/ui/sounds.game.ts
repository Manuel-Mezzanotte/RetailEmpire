// I suoni collegati al negozio: che cosa chiede la pagina, e quando tace (capitolo 9, AS-115…117). Quali suoni sono e quanto si sentono lo
// guardano le prove di `tests/audio`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { withPage } from '../setup/browser'
import { button, inShop, open, tablet } from './shop-page'

/** Ciò che la pagina ha chiesto dall'ultima volta. Restano fuori quanta gente si vede e ciò che succede nel negozio, che hanno dei numeri: li dice lui. */
const said = (page: Page): Promise<string[]> => page.evaluate("(window.sounds ?? []).splice(0).filter((one) => !/ -?\\d/.test(one) && one !== 'wake')")
/** Aspetta che chieda proprio quello, e dice che cos'altro ha chiesto prima. */
async function until(page: Page, wanted: string): Promise<string[]> {
  await page.waitForFunction((one) => (window as unknown as { sounds?: string[] }).sounds?.includes(one), wanted, { timeout: 5_000 })
  return said(page)
}

test('AS-116: in pausa il negozio tace, con il tablet o il manuale aperti è a metà, a pagina nascosta niente', async () => {
  await inShop(async (page) => {
    // una partita si apre in pausa, e il primo fotogramma è già muto
    assert.deepEqual([...new Set((await said(page)).filter((one) => one.startsWith('hush')))], ['hush shop'])
    await page.keyboard.press('Space')
    await until(page, 'hush none')
    await button(page, 'Prodotti').click()
    assert.deepEqual(await until(page, 'hush half'), ['play tablet', 'hush half'])
    await tablet(page, 'Prodotti').getByRole('button', { name: 'Chiudi' }).click()
    await until(page, 'hush none')
    await button(page, 'Manuale').click()
    await until(page, 'hush half')
    // in pausa il negozio tace anche dietro al tablet
    await page.keyboard.press('Space')
    await until(page, 'hush shop')
    const hide = (on: boolean): Promise<void> => page.evaluate(`Object.defineProperty(document, 'hidden', { configurable: true, value: ${on} }); document.dispatchEvent(new Event('visibilitychange'))`)
    await hide(true)
    await until(page, 'hush all')
    await hide(false)
    await until(page, 'hush shop')
  }, 'sounds=written')
})

test('AS-116: durante il salto niente, e arrivati si sente l’apertura', async () => {
  await inShop(async (page) => {
    // la prima volta si apre a mano; dalla seconda il negozio apre da solo, e il salto arriva lì
    await page.locator('header').first().getByRole('button', { name: 'Chiuso', exact: true }).click()
    await button(page, 'Apri ora').click()
    await button(page, 'Chiudi ora').click()
    await button(page, 'Salta a domani, 08:00').waitFor()
    await said(page)
    await button(page, 'Salta a domani, 08:00').click()
    await page.getByRole('region', { name: 'Martedì 08:00', exact: true }).waitFor()
    assert.deepEqual([...new Set(await said(page))], ['play button', 'hush all', 'hush shop', 'play shopOpen'])
  }, 'sounds=written&rules=real&game=first-delivery')
})

/** Quanti motori dei suoni ci sono, e un orecchio su ciò che va alle casse. È un testo perché `tsx` cambia le funzioni, e nella pagina non girano. */
const EAR = `(() => {
  const connect = AudioNode.prototype.connect
  window.ears = []
  AudioNode.prototype.connect = function (to, ...rest) {
    if (to instanceof AudioDestinationNode) {
      const ear = new AnalyserNode(this.context, { fftSize: 32768 })
      connect.call(this, ear)
      window.ears.push(ear)
    }
    return connect.call(this, to, ...rest)
  }
  window.loudest = () => Math.max(0, ...window.ears.map((ear) => {
    const now = new Float32Array(ear.fftSize)
    ear.getFloatTimeDomainData(now)
    return now.reduce((most, x) => Math.max(most, Math.abs(x)), 0)
  }))
})()`

test('AS-117: nel negozio il motore dei suoni nasce al primo clic, uno solo, e il tablet che si apre si sente davvero', async () => {
  await withPage('/dev/ui/shop', async (page) => {
    await page.addInitScript({ content: EAR })
    await page.reload()
    await open(page)
    assert.equal(await page.evaluate('window.ears.length'), 0, 'il motore c’è già prima del primo clic nel negozio')
    await button(page, 'Prodotti').click()
    await tablet(page, 'Prodotti').waitFor()
    // i suoni si preparano adesso: il tablet si apre e si chiude finché non sono pronti
    for (let tries = 0; tries < 20 && !(await page.evaluate<number>('window.loudest()') > 0.001); tries++) {
      await page.keyboard.press('2')
      await page.waitForTimeout(150)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(150)
    }
    assert.ok(await page.evaluate<number>('window.loudest()') > 0.001, 'non arriva niente alle casse')
    assert.equal(await page.evaluate('window.ears.length'), 1)
  })
})
