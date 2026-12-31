// La scheda grafica: si ferma e riparte, e torna libera quando si esce (docs/tecnica/negozio-3d.md, 3 e 7.6). Il negozio è quello finto di
// `/dev/style`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { withPage } from '../setup/browser'
import { changed, photo, still, stillShop } from './pictures'

/** Ciò che resta scritto quando si ferma, l'unico errore che queste prove si aspettano. */
const STOPPED = /scheda grafica ferma/
const stopAndRestart = (page: Page): Promise<void> => page.evaluate(async () => {
  const card = document.querySelector('canvas')?.getContext('webgl2')?.getExtension('WEBGL_lose_context')
  card?.loseContext()
  await new Promise((wake) => setTimeout(wake, 500))
  card?.restoreContext()
})

// succede quando il Mac si sveglia, o quando un altro programma la occupa
test('negozio-3d, 7.6: se la scheda grafica si ferma e riparte in pausa, il negozio torna com’era', () =>
  withPage('/dev/style?quality=medium&x=56&z=72&distance=16&turn=0.35&from=30', async (page) => {
    const before = await stillShop(page)
    await stopAndRestart(page)
    // chi cammina può ripartire di qualche centimetro
    await photo(page, 'il negozio non è tornato', async (now) => (await changed(page, before, now)) < 0.05)
  }, STOPPED))

// chi aggiusta il gioco deve sapere su quale scheda succede, e se succede di continuo
test('TECNICA, 8: ogni volta che la scheda grafica si ferma restano scritti il suo nome e quante volte è successo', () =>
  withPage('/dev/style?quality=low', async (page) => {
    await stillShop(page)
    const name = await page.evaluate(() => {
      const card = document.querySelector('canvas')?.getContext('webgl2'), apart = card?.getExtension('WEBGL_debug_renderer_info')
      return String(card && apart && card.getParameter(apart.UNMASKED_RENDERER_WEBGL))
    })
    const written: string[] = []
    page.on('console', (message) => { if (STOPPED.test(message.text())) written.push(message.text()) })
    for (const time of [1, 2]) {
      await stopAndRestart(page)
      await still(page)
      assert.equal(written.length, time)
      assert.ok(written[time - 1].includes(`per la ${time}ª volta: ${name}`), `${name}: ${written[time - 1]}`)
    }
  }, STOPPED))

test('negozio-3d, 3: lasciata la pagina la scheda grafica torna libera subito, senza aspettare il browser', () =>
  withPage('/dev/style?quality=low', async (page) => {
    await stillShop(page)
    const card = await page.evaluateHandle(() => document.querySelector('canvas')?.getContext('webgl2'))
    assert.equal(await card.evaluate((gl) => gl?.isContextLost()), false)
    // si cambia pagina come fa il gioco, senza ricaricare
    await page.evaluate(() => { (window as unknown as { next: { router: { push(to: string): void } } }).next.router.push('/dev/style/pictures') })
    await page.locator('canvas').waitFor({ state: 'detached' })
    // finché la prova tiene `card` il browser non può riprendersela da sé: aspettare di più non nasconde niente, e a Mac carico cinque secondi non bastano
    await page.waitForFunction((gl) => gl?.isContextLost(), card, { timeout: 30_000 })
  }))
