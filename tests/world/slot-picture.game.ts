// L'immagine di uno slot (docs/tecnica/negozio-3d.md, 4.6) nel browser, con il negozio pieno di `/dev/load-test`: P la fa e la mostra.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { withPage } from '../setup/browser'
import { photo } from './pictures'

/** 40 kB, il limite del sito (docs/tecnica/salvataggi.md, 4). */
const HEAVIEST = 40_960
/** Da vicino la merce riempie la vista: è l'immagine più pesante. */
const NEAR = '/dev/load-test?quality=low&x=53&z=71&distance=9&turn=0.35'

/** Fa l'immagine, guarda se è la vista com'è, e dà il suo tipo. */
async function take(page: Page): Promise<string> {
  await page.locator('output').filter({ hasText: 'pronto' }).waitFor({ timeout: 60_000 })
  await page.keyboard.press('KeyP')
  const image = page.getByAltText('L’immagine dello slot'), says = page.locator('figcaption')
  await image.waitFor()
  const kind = await says.innerText(), { weight, size } = await image.evaluate(async (element) => {
    const img = element as HTMLImageElement
    await img.decode()
    // sta sopra il negozio, e nella fotografia lo coprirebbe
    img.closest('figure')?.style.setProperty('visibility', 'hidden')
    return { weight: Number(img.dataset.weight), size: [img.naturalWidth, img.naturalHeight] }
  })
  assert.deepEqual(size, [640, 480])
  assert.ok(weight > 5_000 && weight <= HEAVIEST, `pesa ${weight} byte`)
  // la differenza media di un colore, da 0 a 255, con la fotografia della pagina ritagliata al centro
  await photo(page, 'l’immagine è diversa dalla vista', async (now) => (await image.evaluate(async (element, seen) => {
    const img = element as HTMLImageElement, shot = await createImageBitmap(new Blob([Uint8Array.from(atob(seen), (letter) => letter.charCodeAt(0))]))
    const width = Math.min(shot.width, (shot.height * 4) / 3), height = (width * 3) / 4, colors: Uint8ClampedArray[] = []
    for (const [from, x, y, w, h] of [[img, 0, 0, 640, 480], [shot, (shot.width - width) / 2, (shot.height - height) / 2, width, height]] as const) {
      const pen = new OffscreenCanvas(96, 72).getContext('2d')
      if (!pen) throw new Error('niente tela')
      // senza, di tanta merce piccola resterebbe un punto ogni tanto
      pen.imageSmoothingQuality = 'high'
      pen.drawImage(from, x, y, w, h, 0, 0, 96, 72)
      colors.push(pen.getImageData(0, 0, 96, 72).data)
    }
    let apart = 0
    for (let i = 0; i < colors[0].length; i++) apart += Math.abs(colors[0][i] - colors[1][i])
    return apart / (colors[0].length * 0.75)
  }, now.toString('base64'))) < 12)
  return kind
}

test('PA-87: con il negozio pieno l’immagine dello slot è la vista com’è, 640 × 480, un WebP che sta nei 40 kB', () =>
  withPage(NEAR, async (page) => {
    // più larga di 4:3, se ne perde un po' a sinistra e un po' a destra
    await page.setViewportSize({ width: 1440, height: 900 })
    assert.match(await take(page), /^WebP/)
  }))

// Safari non sa scrivere WebP, e invece di dirlo dà un PNG
test('PA-87: dove non si sa scrivere un WebP l’immagine è un JPEG, e sta nei 40 kB anche lei', () =>
  withPage(NEAR, async (page) => {
    await page.evaluate(() => {
      const write = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'toBlob')?.value as HTMLCanvasElement['toBlob']
      HTMLCanvasElement.prototype.toBlob = function (done, kind, quality?: number) { write.call(this, done, kind === 'image/webp' ? 'image/png' : kind, quality) }
    })
    assert.match(await take(page), /^JPEG/)
  }))
