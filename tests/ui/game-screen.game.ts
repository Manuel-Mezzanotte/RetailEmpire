// La schermata del negozio in /dev/ui/shop: si apre, dice a che punto è, e chiudendola non resta acceso niente.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { withPage } from '../setup/browser'
import { close, open, status, withShopPage } from './shop-page'
import { graphicsCards, startCounting, whatRuns } from './what-runs'

/** Quanti colori diversi ha la tela: una vuota ne ha uno. */
const colors = (page: Page): Promise<number> => page.locator('canvas').evaluate((canvas) => {
  const small = document.createElement('canvas')
  small.width = small.height = 64
  const draw = small.getContext('2d')
  draw?.drawImage(canvas as HTMLCanvasElement, 0, 0, 64, 64)
  return new Set(new Uint32Array(draw?.getImageData(0, 0, 64, 64).data.buffer ?? new ArrayBuffer(4))).size
})

test('la schermata del negozio: si apre a tutta finestra con le regole finte, e con quelle vere', async () => {
  for (const address of ['/dev/ui/shop', '/dev/ui/shop?rules=real', '/dev/ui/shop?rules=real&game=new']) {
    await withShopPage(address, async (page) => {
      await open(page)
      assert.deepEqual(await page.locator('canvas').boundingBox(), { x: 0, y: 0, width: 1280, height: 720 })
      await page.waitForTimeout(200)
      assert.ok(await colors(page) > 5, `${address}: la tela è vuota`)
    })
  }
})

test('la schermata del negozio: aperta e chiusa dieci volte di fila, non lascia acceso niente', async () => {
  for (const address of ['/dev/ui/shop', '/dev/ui/shop?rules=real']) {
    await withShopPage(address, async (page) => {
      await startCounting(page)
      await page.getByRole('button', { name: 'Apri il negozio' }).waitFor()
      const before = await whatRuns(page)
      await open(page)
      const during = await whatRuns(page)
      // il conto vede davvero ciò che si accende
      assert.ok(during.drawing && during.canvases === 1 && during.listeners > before.listeners && during.watchers > before.watchers, JSON.stringify({ before, during }))
      assert.ok(address.endsWith('real') ? during.workers === 1 : during.timers === before.timers + 1, JSON.stringify({ before, during }))
      await close(page)
      for (let times = 1; times < 10; times++) {
        await open(page)
        await close(page)
      }
      assert.deepEqual(await whatRuns(page), before)
      assert.deepEqual({ drawing: before.drawing, canvases: before.canvases, workers: before.workers }, { drawing: false, canvases: 0, workers: 0 })
    })
  }
})

test('la schermata del negozio: se il sito non manda il codice del negozio 3D, dopo dieci secondi ci si ferma; riaprendola lo si chiede di nuovo', async () => {
  await withPage('/dev/ui/shop?world=real', async (page) => {
    const start = page.getByRole('button', { name: 'Apri il negozio' }), code = '**/_next/static/**'
    await start.waitFor()
    await page.clock.install()
    // da qui in poi il sito tace: le richieste partono, e nessuno risponde
    let silent = true
    await page.route(code, async (route) => { if (!silent) await route.continue() })
    const asked = page.waitForRequest(code)
    await start.click()
    await asked
    await page.clock.fastForward(9_000)
    // la schermata lo scrive un attimo dopo che la richiesta è partita: su un Mac carico, a leggere subito, non c'è ancora
    await status(page).getByText('scarico 0', { exact: true }).waitFor()
    await page.clock.fastForward(2_000)
    await status(page).getByText('si è fermata: il sito non ha risposto in 10 secondi').waitFor()
    silent = false
    await close(page)
    await open(page)
  }, /il sito non ha risposto in 10 secondi/)
})

test('la schermata del negozio: anche con il negozio 3D vero, ogni volta che si chiude la scheda grafica torna libera', async () => {
  await withPage('/dev/ui/shop?world=real', async (page) => {
    await startCounting(page)
    await page.getByRole('button', { name: 'Apri il negozio' }).waitFor()
    const before = await whatRuns(page)
    assert.equal(before.graphics, 0)
    for (let times = 1; times <= 10; times++) {
      await open(page)
      // una è del negozio. L'altra, che può esserci già o non ancora, è delle miniature: le prepara appena si è entrati, su una tela sua
      const { taken, held, shown } = await graphicsCards(page)
      assert.ok(taken >= times && shown === 1 && held - shown <= 1, `aperto ${times} volte: ${JSON.stringify({ taken, held, shown })}`)
      await close(page)
      assert.equal((await graphicsCards(page)).held, 0, `chiuso ${times} volte, la scheda grafica è ancora occupata`)
    }
    assert.deepEqual(await whatRuns(page), before)
  })
})

/**
 * Apre e chiude dalla pagina, così il tempo in mezzo è quello giusto. Zero: chiude appena compare il pulsante, prima che arrivi altro.
 * È un testo per lo stesso motivo di `what-runs.ts`.
 */
const openAndClose = (page: Page, after: number): Promise<void> => page.evaluate(`new Promise((done) => {
  const find = (name) => [...document.querySelectorAll('button')].find((node) => node.textContent === name)
  const close = () => { find('Chiudi il negozio').click(); done() }
  const watch = new MutationObserver(() => {
    if (!find('Chiudi il negozio')) return
    watch.disconnect()
    ${after ? `setTimeout(close, ${after})` : 'close()'}
  })
  watch.observe(document.body, { childList: true, subtree: true, characterData: true })
  find('Apri il negozio').click()
})`)

test('la schermata del negozio: chiusa mentre si sta ancora aprendo non dice più niente, e non lascia acceso niente', async () => {
  for (const address of ['/dev/ui/shop', '/dev/ui/shop?rules=real', '/dev/ui/shop?rules=real&world=real']) {
    await withShopPage(address, async (page) => {
      await startCounting(page)
      await page.getByRole('button', { name: 'Apri il negozio' }).waitFor()
      const before = await whatRuns(page)
      // subito, mentre arriva il codice, mentre rispondono le regole, mentre arrivano i modelli
      for (const after of [0, 10, 40, 100, 200, 400]) {
        await openAndClose(page, after)
        await page.waitForTimeout(150)
        assert.equal(await status(page).innerText(), 'chiusa', `${address}: chiusa dopo ${after} ms, ma dice ancora qualcosa`)
      }
      await page.waitForTimeout(400)
      assert.equal(await status(page).innerText(), 'chiusa')
      assert.deepEqual(await whatRuns(page), before, address)
      await open(page)
    })
  }
})

test('la schermata del negozio: un salvataggio rovinato non si apre e dice perché', async () => {
  await withPage('/dev/ui/shop?rules=real&game=broken', async (page) => {
    await page.getByRole('button', { name: 'Apri il negozio' }).click()
    await status(page).getByText('non si apre: broken').waitFor()
    // nel gioco costruito i nomi delle classi si accorciano: si riconosce dalla frase
  }, /salvataggi: il file non si legge/)
})

test('la schermata del negozio: se le regole si fermano lo dice a chi l’ha aperta', async () => {
  await withPage('/dev/ui/shop?rules=real&game=missing', async (page) => {
    await page.getByRole('button', { name: 'Apri il negozio' }).click()
    await status(page).getByText(/^si è fermata: .*non-c-e/).waitFor()
  }, /non-c-e/)
})
