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

/** Che colore hanno questi punti di una fotografia. */
export const colorsAt = (page: Page, picture: Buffer, points: readonly (readonly number[])[]): Promise<number[][]> => page.evaluate(async ({ image, points }) => {
  const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(image), (letter) => letter.charCodeAt(0))])), pen = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')
  pen?.drawImage(bitmap, 0, 0)
  const data = pen?.getImageData(0, 0, bitmap.width, bitmap.height).data ?? new Uint8ClampedArray()
  return points.map(([x, y]) => [...data.slice((y * bitmap.width + x) * 4, (y * bitmap.width + x) * 4 + 3)])
}, { image: picture.toString('base64'), points })

/** Una macchia di un colore solo, in punti della fotografia: il riquadro che la contiene. */
export interface Blob { readonly left: number; readonly top: number; readonly width: number; readonly height: number }
/** Le macchie di questo colore, a meno di `near` per canale, larghe e alte almeno tanto; dall'alto in basso. */
export const blobsOf = (page: Page, picture: Buffer, color: readonly [red: number, green: number, blue: number], near: number, least: { readonly width: number; readonly height: number }): Promise<Blob[]> => page.evaluate(async ({ image, color, near, least }) => {
  const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(image), (letter) => letter.charCodeAt(0))])), { width, height } = bitmap, pen = new OffscreenCanvas(width, height).getContext('2d')
  pen?.drawImage(bitmap, 0, 0)
  const data = pen?.getImageData(0, 0, width, height).data ?? new Uint8ClampedArray(), seen = new Uint8Array(width * height), found = []
  for (let i = 0; i < seen.length; i++) if (Math.max(Math.abs(data[i * 4] - color[0]), Math.abs(data[i * 4 + 1] - color[1]), Math.abs(data[i * 4 + 2] - color[2])) > near) seen[i] = 1
  for (let start = 0; start < seen.length; start++) {
    if (seen[start]) continue
    const next = [start]
    let left = width, right = 0, top = height, bottom = 0
    seen[start] = 1
    for (let at = next.pop(); at !== undefined; at = next.pop()) {
      const x = at % width, y = (at - x) / width
      left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y)
      for (const to of [x ? at - 1 : -1, x < width - 1 ? at + 1 : -1, at - width, at + width]) if (to >= 0 && to < seen.length && !seen[to]) { seen[to] = 1; next.push(to) }
    }
    if (right - left + 1 >= least.width && bottom - top + 1 >= least.height) found.push({ left, top, width: right - left + 1, height: bottom - top + 1 })
  }
  return found
}, { image: picture.toString('base64'), color, near, least })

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
