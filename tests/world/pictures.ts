// Fotografie della pagina, per i file `*.game.ts` che guardano il negozio disegnato.
import assert from 'node:assert/strict'
import type { Page } from 'playwright-core'

/** Quanta parte è diversa fra due fotografie: 0, niente; 1, tutto. */
export function changed(page: Page, before: Buffer, after: Buffer): Promise<number> {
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

/** Fotografa la pagina finché è come dice `right`, al massimo per venti secondi: con il Mac carico un fotogramma può tardare. */
export async function photo(page: Page, wanted: string, right: (now: Buffer) => Promise<boolean>): Promise<Buffer> {
  const end = Date.now() + 20_000
  for (;;) {
    const now = await page.screenshot()
    if (await right(now)) return now
    assert.ok(Date.now() < end, wanted)
    await page.waitForTimeout(200)
  }
}

/** Aspetta che la pagina abbia ridisegnato, per quanto lenta sia: due fotogrammi del gioco. */
const drawn = (page: Page): Promise<void> => page.evaluate(() => new Promise<void>((wake) => { requestAnimationFrame(() => { requestAnimationFrame(() => { wake() }) }) }))

/** Fotografa la pagina quando non ci si muove più niente: la pausa arriva dopo un po', e quanto dipende da quanto è carico il Mac. */
export async function still(page: Page): Promise<Buffer> {
  let before = await page.screenshot()
  await drawn(page)
  return photo(page, 'in pausa qualcosa si muove', async (now) => {
    const moved = await changed(page, before, now)
    before = now
    await drawn(page)
    return moved === 0
  })
}

/** La pagina di prova del 3D, aperta e ferma: da qui in poi cambia solo ciò che cambia la prova. Dà la sua fotografia. */
export async function stillShop(page: Page): Promise<Buffer> {
  await page.locator('output').filter({ hasText: 'pronto' }).waitFor({ state: 'attached', timeout: 60_000 })
  await page.keyboard.press('Space')
  return still(page)
}
