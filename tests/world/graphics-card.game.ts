// La scheda grafica si ferma e riparte mentre il gioco è in pausa (docs/tecnica/negozio-3d.md, 7.6). Succede quando il Mac si sveglia o
// quando un altro programma la occupa. Il negozio è quello finto di `/dev/style`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { withPage } from '../setup/browser'

/** Quanta parte della pagina è diversa fra due fotografie: 0, niente; 1, tutto. */
function changed(page: Page, before: Buffer, after: Buffer): Promise<number> {
  return page.evaluate(async (pictures) => {
    const [one, other] = await Promise.all(pictures.map(async (picture) => {
      const image = await createImageBitmap(new Blob([Uint8Array.from(atob(picture), (letter) => letter.charCodeAt(0))]))
      const pen = new OffscreenCanvas(image.width, image.height).getContext('2d')
      pen?.drawImage(image, 0, 0)
      return pen?.getImageData(0, 0, image.width, image.height).data ?? new Uint8ClampedArray()
    }))
    let count = 0
    for (let i = 0; i < one.length; i += 4) if (Math.abs(one[i] - other[i]) + Math.abs(one[i + 1] - other[i + 1]) + Math.abs(one[i + 2] - other[i + 2]) > 40) count++
    return count / (one.length / 4)
  }, [before, after].map((picture) => picture.toString('base64')))
}

test('negozio-3d, 7.6: se la scheda grafica si ferma e riparte in pausa, il negozio torna com’era', { todo: 'prova-basi-b, 3: resta vuoto finché non si muove la vista' }, () =>
  withPage('/dev/style?quality=medium&x=56&z=72&distance=16&turn=0.35&from=30', async (page) => {
    await page.locator('output').filter({ hasText: 'pronto' }).waitFor({ state: 'attached', timeout: 60_000 })
    await page.keyboard.press('Space')
    await page.waitForTimeout(1_000)
    const before = await page.screenshot()
    assert.equal(await changed(page, before, await page.screenshot()), 0, 'in pausa qualcosa si muove')
    await page.evaluate(async () => {
      const card = document.querySelector('canvas')?.getContext('webgl2')?.getExtension('WEBGL_lose_context')
      card?.loseContext()
      await new Promise((wake) => setTimeout(wake, 500))
      card?.restoreContext()
    })
    await page.waitForTimeout(3_000)
    // chi cammina può ripartire di qualche centimetro
    assert.ok((await changed(page, before, await page.screenshot())) < 0.05, 'il negozio non è tornato')
  }))
