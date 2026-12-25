// Dalle scelte al negozio aperto: il caricamento, e che cosa si può fare se si ferma. Dove c'entrano i modelli il negozio è quello 3D vero.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { button, inMenu, problem } from './entry-page'
import { create, inShop, nameField, withNewGame } from './new-game-page'

/** A ogni fotogramma del caricamento: che cosa c'è scritto, se si legge già, e a che punto è la barra. È un testo per lo stesso motivo di `what-runs.ts`. */
const WATCH = `(() => {
  window.__loading = []
  const look = () => {
    const words = document.querySelector('[role=status]'), bar = document.querySelector('[role=progressbar]')
    if (words && bar) window.__loading.push({
      at: performance.now(), words: words.textContent, seen: Number(getComputedStyle(words.parentElement).opacity) > 0.02,
      done: Number(bar.getAttribute('aria-valuenow')), wide: bar.firstElementChild.style.width,
    })
    requestAnimationFrame(look)
  }
  requestAnimationFrame(look)
})()`
interface Frame { readonly at: number; readonly words: string; readonly seen: boolean; readonly done: number; readonly wide: string }
declare const window: { readonly __loading: readonly Frame[] }

async function start(page: Page): Promise<void> {
  await nameField(page).fill('Via Roma')
  await create(page).click()
}
/** Non è rimasto acceso niente: né una tela né il processo delle regole. */
async function nothingLeft(page: Page): Promise<void> {
  await inMenu(page).waitFor()
  assert.deepEqual({ canvases: await page.locator('canvas').count(), workers: page.workers().length }, { canvases: 0, workers: 0 })
}

test('PA-18, SC-25: con «Crea partita» si leggono «Scarico i modelli» e «Preparo il negozio», con una barra, e poi si vede il negozio 3D', async () => {
  await withNewGame(async (page) => {
    await page.evaluate(WATCH)
    // una rete lenta: i modelli arrivano uno alla volta
    const network = await page.context().newCDPSession(page)
    await network.send('Network.enable')
    await network.send('Network.emulateNetworkConditions', { offline: false, latency: 100, downloadThroughput: 250_000, uploadThroughput: 250_000 })
    await start(page)
    await inShop(page)
    for (const text of ['Chiuso', 'In pausa', '1.500 €']) await page.getByText(text, { exact: true }).waitFor()

    const frames = await page.evaluate(() => window.__loading), [first] = frames
    assert.deepEqual([...new Set(frames.map(({ words }) => words))], ['Scarico i modelli', 'Preparo il negozio'])
    const download = frames.filter(({ words }) => words === 'Scarico i modelli')
    for (const [i, { done, wide }] of download.entries()) {
      assert.ok(done >= (download[i - 1]?.done ?? 0), 'la barra torna indietro')
      assert.equal(wide, `${done / 10}%`)
    }
    assert.ok(new Set(download.map(({ done }) => done)).size >= 4, 'la barra non segue i modelli che arrivano')
    // le parole compaiono solo se c'è da aspettare: chi i modelli li ha già non le vede passare di corsa
    const seen = frames.find(({ seen }) => seen)
    assert.equal(seen?.words, 'Scarico i modelli')
    assert.ok(seen.at - first.at > 280, `si leggono già dopo ${Math.round(seen.at - first.at)} ms`)

    // aperto il negozio, del caricamento non resta niente sopra
    await page.getByRole('progressbar', { includeHidden: true }).waitFor({ state: 'hidden' })
    assert.equal(await page.evaluate(() => document.elementFromPoint(640, 360)?.tagName), 'CANVAS')
  }, '/')
})

test('SC-25: se i modelli non arrivano lo dice, con «Riprova» e «Torna al menu»; tornata la rete «Riprova» apre il negozio', async () => {
  await withNewGame(async (page) => {
    const words = 'Non riesco a scaricare i modelli.'
    await page.route('**/models/**', (route) => route.abort())
    await start(page)
    await problem(page).getByText(words, { exact: true }).waitFor()
    assert.equal(await page.getByRole('progressbar').count(), 0)
    // non è cambiato niente: si ferma di nuovo, e lo ridice
    await button(page, 'Riprova').click()
    await page.getByRole('progressbar').waitFor()
    await problem(page).getByText(words, { exact: true }).waitFor()

    await button(page, 'Torna al menu').click()
    await nothingLeft(page)
    await button(page, 'Nuova partita').click()
    await start(page)
    await problem(page).getByText(words, { exact: true }).waitFor()
    await page.unroute('**/models/**')
    await button(page, 'Riprova').click()
    await inShop(page)
    assert.equal(await problem(page).count(), 0)
  }, '/', /ERR_FAILED|Failed to fetch/)
})

test('SC-25: se il negozio non si prepara lo dice, con gli stessi due pulsanti', async () => {
  await withNewGame(async (page) => {
    await page.evaluate(() => { WebGL2RenderingContext.prototype.linkProgram = () => { throw new Error('rotto apposta dalla prova') } })
    await start(page)
    await problem(page).getByText('Non riesco a preparare il negozio.', { exact: true }).waitFor()
    await button(page, 'Riprova').waitFor()
    await button(page, 'Torna al menu').click()
    await nothingLeft(page)
  }, '/', /rotto apposta dalla prova/)
})

test('se il negozio si ferma mentre si gioca lo dice, e si può ricominciare o tornare al menu', async () => {
  await withNewGame(async (page) => {
    const breakRules = async () => {
      const [rules] = page.workers()
      await rules.evaluate(() => { setTimeout(() => { throw new Error('rotto apposta dalla prova') }) })
      await page.getByRole('alertdialog', { name: 'Il negozio si è fermato.' }).waitFor()
    }
    await start(page)
    await inShop(page)
    await breakRules()
    await button(page, 'Riprova').click()
    await inShop(page)
    assert.equal(await page.getByRole('alertdialog').count(), 0)
    await breakRules()
    await button(page, 'Torna al menu').click()
    await nothingLeft(page)
  }, '/dev/entry', /rotto apposta dalla prova/)
})
