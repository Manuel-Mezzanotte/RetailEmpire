// La scheda grafica: si ferma e riparte, e torna libera quando si esce (docs/tecnica/negozio-3d.md, 3 e 7.6). Il negozio è quello finto di
// `/dev/style`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { withPage } from '../setup/browser'
import { changed, photo, stillShop } from './pictures'

// succede quando il Mac si sveglia, o quando un altro programma la occupa
test('negozio-3d, 7.6: se la scheda grafica si ferma e riparte in pausa, il negozio torna com’era', () =>
  withPage('/dev/style?quality=medium&x=56&z=72&distance=16&turn=0.35&from=30', async (page) => {
    await stillShop(page)
    const before = await page.screenshot()
    assert.equal(await changed(page, before, await page.screenshot()), 0, 'in pausa qualcosa si muove')
    await page.evaluate(async () => {
      const card = document.querySelector('canvas')?.getContext('webgl2')?.getExtension('WEBGL_lose_context')
      card?.loseContext()
      await new Promise((wake) => setTimeout(wake, 500))
      card?.restoreContext()
    })
    // chi cammina può ripartire di qualche centimetro
    await photo(page, 'il negozio non è tornato', async (now) => (await changed(page, before, now)) < 0.05)
  }))

test('negozio-3d, 3: lasciata la pagina la scheda grafica torna libera subito, senza aspettare il browser', () =>
  withPage('/dev/style?quality=low', async (page) => {
    await stillShop(page)
    const card = await page.evaluateHandle(() => document.querySelector('canvas')?.getContext('webgl2'))
    assert.equal(await card.evaluate((gl) => gl?.isContextLost()), false)
    // si cambia pagina come fa il gioco, senza ricaricare
    await page.evaluate(() => { (window as unknown as { next: { router: { push(to: string): void } } }).next.router.push('/dev/style/pictures') })
    await page.locator('canvas').waitFor({ state: 'detached' })
    await page.waitForFunction((gl) => gl?.isContextLost(), card, { timeout: 5_000 })
  }))
