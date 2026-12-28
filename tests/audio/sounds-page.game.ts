// La pagina per ascoltare i suoni, nel browser vero: qui si misura ciò che arriva davvero alle casse.
import assert from 'node:assert/strict'
import { it } from 'node:test'
import type { Page } from 'playwright-core'
import { withPage } from '../setup/browser'

/**
 * Un orecchio sulle casse: tutto ciò che va all'uscita passa anche di lì. È scritto come testo perché una funzione, tradotta da tsx, nel browser non parte.
 * `loudest` è il punto più alto degli ultimi sette decimi di secondo; −1 se il motore dei suoni non c'è.
 */
const EAR = `{
  const connect = AudioNode.prototype.connect, ears = []
  AudioNode.prototype.connect = function (to, ...rest) {
    if (to instanceof AudioDestinationNode) {
      const ear = new AnalyserNode(this.context, { fftSize: 32768 })
      connect.call(this, ear)
      ears.push(ear)
    }
    return connect.call(this, to, ...rest)
  }
  window.loudest = () => {
    const last = ears.at(-1), now = new Float32Array(32768)
    if (last) last.getFloatTimeDomainData(now)
    return last ? now.reduce((most, x) => Math.max(most, Math.abs(x)), 0) : -1
  }
}`
async function withEar(page: Page): Promise<void> {
  await page.addInitScript({ content: EAR })
  await page.reload()
}
const loudest = (page: Page): Promise<number> => page.evaluate(() => (window as unknown as { loudest(): number }).loudest())
const heard = (page: Page): Promise<string | null> => page.getByTestId('heard').textContent()
/** Un clic solo, e il suono parte: anche il primo, che accende il motore, appena è pronto. */
async function listen(page: Page, button: string, name: string): Promise<void> {
  await page.getByRole('button', { name: button, exact: true }).click()
  for (let tries = 0; tries < 60 && !(await heard(page))?.endsWith(name); tries++) await page.waitForTimeout(50)
  assert.match(await heard(page) ?? '', new RegExp(`${name}$`), `${button} non è partito`)
}

it('AS-117: prima del primo clic il motore dei suoni non c’è nemmeno, dopo si sentono', async () => {
  await withPage('/dev/sounds?test', async (page) => {
    await withEar(page)
    await page.getByRole('button', { name: 'Incasso A' }).waitFor()
    assert.equal(await loudest(page), -1)
    await listen(page, 'Incasso A', 'sale')
    await page.waitForTimeout(300)
    const loud = await loudest(page)
    assert.ok(loud > 0.02 && loud < 0.5, `alle casse arriva ${loud}`)
  })
})

it('AS-110: con «Generale» a zero alle casse non arriva niente', async () => {
  await withPage('/dev/sounds?test', async (page) => {
    await withEar(page)
    await listen(page, 'Porta', 'entranceDoor')
    await page.getByRole('slider', { name: 'Generale' }).fill('0')
    await page.waitForTimeout(1_200)
    await page.getByRole('button', { name: 'Porta', exact: true }).click()
    await page.waitForTimeout(400)
    assert.ok(await loudest(page) < 0.0005, `alle casse arriva ${await loudest(page)}`)
  })
})

it('il minuto di negozio si ascolta fino in fondo, e le tre proposte per l’incasso ci sono', async () => {
  await withPage('/dev/sounds?test', async (page) => {
    for (const which of ['A', 'B', 'C']) await listen(page, `Incasso ${which}`, 'sale')
    await page.getByRole('button', { name: 'Ascolta', exact: true }).click()
    await page.getByRole('button', { name: 'Ferma', exact: true }).waitFor()
    await page.getByRole('button', { name: 'Ascolta', exact: true }).waitFor({ timeout: 10_000 })
  })
})
