// La schermata del negozio in /dev/ui/shop: si apre, dice a che punto è, e chiudendola non resta acceso niente.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { withPage } from '../setup/browser'
import { graphicsTaken, startCounting, whatRuns } from './what-runs'

const status = (page: Page) => page.getByTestId('status')
const open = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: 'Apri il negozio' }).click()
  await status(page).getByText('aperta', { exact: true }).waitFor()
}
const close = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: 'Chiudi il negozio' }).click()
  await status(page).getByText('chiusa', { exact: true }).waitFor()
}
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
    await withPage(address, async (page) => {
      await open(page)
      assert.deepEqual(await page.locator('canvas').boundingBox(), { x: 0, y: 0, width: 1280, height: 720 })
      await page.waitForTimeout(200)
      assert.ok(await colors(page) > 5, `${address}: la tela è vuota`)
    })
  }
})

test('la schermata del negozio: aperta e chiusa dieci volte di fila, non lascia acceso niente', async () => {
  for (const address of ['/dev/ui/shop', '/dev/ui/shop?rules=real']) {
    await withPage(address, async (page) => {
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

test('la schermata del negozio: anche con il negozio 3D vero, ogni volta che si chiude la scheda grafica torna libera', async () => {
  await withPage('/dev/ui/shop?world=real', async (page) => {
    await startCounting(page)
    await page.getByRole('button', { name: 'Apri il negozio' }).waitFor()
    const before = await whatRuns(page)
    assert.equal(before.graphics, 0)
    for (let times = 1; times <= 10; times++) {
      await open(page)
      if (times === 1) assert.ok((await whatRuns(page)).graphics >= 1, 'il conto non vede la scheda grafica')
      await close(page)
      assert.equal((await whatRuns(page)).graphics, 0, `chiuso ${times} volte, la scheda grafica è ancora occupata`)
    }
    assert.ok(await graphicsTaken(page) >= 10, 'non è il negozio 3D')
    assert.deepEqual(await whatRuns(page), before)
  })
})

test('la schermata del negozio: chiusa mentre si sta ancora aprendo non dice più niente, e non lascia acceso niente', async () => {
  for (const address of ['/dev/ui/shop', '/dev/ui/shop?rules=real']) {
    await withPage(address, async (page) => {
      await startCounting(page)
      await page.getByRole('button', { name: 'Apri il negozio' }).waitFor()
      const before = await whatRuns(page)
      // i due clic arrivano nello stesso istante: le regole non hanno ancora risposto
      for (let times = 0; times < 5; times++) {
        await page.evaluate(() => { for (const name of ['Apri il negozio', 'Chiudi il negozio']) setTimeout(() => [...document.querySelectorAll('button')].find((node) => node.textContent === name)?.click(), name.startsWith('A') ? 0 : 30) })
        await page.waitForTimeout(120)
      }
      await status(page).getByText('chiusa', { exact: true }).waitFor()
      assert.deepEqual(await whatRuns(page), before)
      assert.equal(await status(page).innerText(), 'chiusa')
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
