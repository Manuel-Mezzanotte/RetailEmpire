// Quanto è spesso il contorno, misurato sullo schermo (docs/tecnica/negozio-3d.md, 6.3; AS-101), a gioco fermo: in pausa si vede solo ciò che
// si ridisegna apposta. Il negozio è quello finto di `/dev/style`; si guarda il fianco destro del secondo frigo, che non ha niente accanto.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { withPage } from '../setup/browser'
import { changed, photo, still, stillShop } from './pictures'

/** Riga per riga, dal frigo verso destra: quanti punti sono cambiati, e quanto è chiaro ognuno. In media sulle righe fra `from` e `to`. */
function measure(page: Page, before: Buffer, after: Buffer, from: number, to: number): Promise<{ wide: number; lightFirst: boolean }> {
  return page.evaluate(async ({ pictures, from, to }) => {
    const [one, other] = await Promise.all(pictures.map(async (picture) => {
      const image = await createImageBitmap(new Blob([Uint8Array.from(atob(picture), (letter) => letter.charCodeAt(0))]))
      const pen = new OffscreenCanvas(image.width, image.height).getContext('2d')
      pen?.drawImage(image, 0, 0)
      return pen?.getImageData(0, 0, image.width, image.height).data ?? new Uint8ClampedArray()
    }))
    let count = 0, right = true
    for (let y = from; y < to; y++) {
      const bright: number[] = []
      for (let x = 640; x < 1280; x++) {
        const i = (y * 1280 + x) * 4
        if (Math.abs(one[i] - other[i]) + Math.abs(one[i + 1] - other[i + 1]) + Math.abs(one[i + 2] - other[i + 2]) > 24) bright.push(other[i] + other[i + 1] + other[i + 2])
      }
      count += bright.length
      right &&= bright.indexOf(Math.max(...bright)) < bright.indexOf(Math.min(...bright))
    }
    return { wide: count / (to - from), lightFirst: right }
  }, { pictures: [before, after].map((picture) => picture.toString('base64')), from, to })
}

/** A tutte e due le distanze, un pezzo di pavimento dove non passa nessuno. */
const FLOOR = [900, 420] as const

test('AS-101, SC-35, SC-36: il contorno è sottile su ciò che si indica e più spesso su ciò che è scelto, uguale da vicino e da lontano, e si vede anche in pausa', async () => {
  const seen: Record<'over' | 'chosen', number>[] = []
  // la metà del frigo, sullo schermo, a ogni distanza
  for (const [distance, middle, from, to] of [[9, 230, 180, 280], [26, 310, 290, 325]] as const) {
    await withPage(`/dev/style?quality=low&x=58&z=68&distance=${distance}&turn=0&from=20`, async (page) => {
      const bare = await stillShop(page), lit = (now: Buffer): Promise<boolean> => changed(page, bare, now).then((share) => share > 0.0005)
      await page.mouse.move(640, middle)
      await photo(page, 'passandoci sopra il frigo non si accende', lit)
      const over = await measure(page, bare, await still(page), from, to)
      await page.mouse.click(640, middle)
      // il mouse va via: resta acceso perché è scelto
      await page.mouse.move(...FLOOR)
      const chosen = await measure(page, bare, await still(page), from, to)
      assert.ok(over.lightFirst && chosen.lightFirst, 'il filo scuro non sta fuori da quello chiaro')
      seen.push({ over: over.wide, chosen: chosen.wide })
      // un clic sul pavimento toglie la scelta, e torna tutto com'era
      await page.mouse.click(...FLOOR)
      await photo(page, 'il contorno resta anche senza niente di scelto', async (now) => (await changed(page, bare, now)) === 0)
    })
  }
  for (const { over, chosen } of seen) {
    // un punto e mezzo più uno, e tre più uno; ai bordi un punto può essere coperto solo in parte
    assert.ok(over > 2 && over < 3.6, `su ciò che si indica è di ${over} punti`)
    assert.ok(chosen > 3.6 && chosen < 5.2, `su ciò che è scelto è di ${chosen} punti`)
  }
  assert.ok(Math.abs(seen[0].over - seen[1].over) < 0.6 && Math.abs(seen[0].chosen - seen[1].chosen) < 0.6, `da vicino e da lontano è diverso: ${JSON.stringify(seen)}`)
})
