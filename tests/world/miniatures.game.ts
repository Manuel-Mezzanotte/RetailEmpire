// Le miniature come vengono (docs/tecnica/negozio-3d.md, 4.6). La pagina di prova le chiede allo studio come fa il tablet.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { Color } from 'three'
import { TINTS } from '@/shared/tints'
import { withPage } from '../setup/browser'

/** Gli otto arredi della fase 1. */
const SOLD = ['wall-shelf-small', 'wall-shelf-large', 'gondola-small', 'fridge-single-door', 'fridge-double-door', 'checkout-compact', 'storage-rack-small', 'cold-storage-rack']

/** Un'immagine letta punto per punto: quanto è grande, quanto è pieno il suo bordo, quanta parte è disegnata, e di questa quanta ha ogni tinta (0–359). */
interface Look { readonly size: number; readonly border: number; readonly drawn: number; readonly hues: readonly number[] }

function look(page: Page, which: string): Promise<Look> {
  // qui dentro niente funzioni con un nome: nella pagina il loro nome non arriva
  return page.evaluate(async (selector) => {
    const image = new Image(), place = document.querySelector(selector), hues = Array<number>(360).fill(0)
    image.src = /url\("(.+)"\)/.exec(place ? getComputedStyle(place).backgroundImage : '')?.[1] ?? ''
    await image.decode()
    const { width, height } = image, pen = new OffscreenCanvas(width, height).getContext('2d')
    pen?.drawImage(image, 0, 0)
    const data = pen?.getImageData(0, 0, width, height).data ?? new Uint8ClampedArray()
    let border = 0, drawn = 0
    for (let i = 0; i < data.length; i += 4) {
      const x = (i / 4) % width, y = Math.floor(i / 4 / width), [r, g, b, full] = data.subarray(i, i + 4)
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) border = Math.max(border, full)
      if (full < 250) continue
      drawn++
      const most = Math.max(r, g, b), wide = most - Math.min(r, g, b)
      // i grigi una tinta non ce l'hanno
      if (wide > 60) hues[Math.floor(60 * (most === r ? (g - b) / wide + 6 : most === g ? 2 + (b - r) / wide : 4 + (r - g) / wide)) % 360]++
    }
    return { size: width, border, drawn: drawn / (width * height), hues: hues.map((many) => many / drawn) }
  }, which)
}
/** Quanta parte del disegno ha la tinta di un colore, più chiara o più scura che sia. */
function painted({ hues }: Look, color: string): number {
  const { h } = new Color(color).getHSL({ h: 0, s: 0, l: 0 }), aim = Math.round(h * 360)
  return hues.reduce((sum, many, hue) => (Math.min(Math.abs(hue - aim), 360 - Math.abs(hue - aim)) < 12 ? sum + many : sum), 0)
}
/** Aspetta che il riquadro abbia un'immagine diversa da `before`, e dà il suo indirizzo. */
async function address(page: Page, which: string, before = ''): Promise<string> {
  const now = await page.waitForFunction(([selector, old]) => {
    const place = document.querySelector(selector), shown = place ? getComputedStyle(place).backgroundImage : 'none'
    return shown !== 'none' && shown !== old && shown
  }, [which, before], { timeout: 60_000 })
  return String(await now.jsonValue())
}

test('AS-41: in «Costruisci» ogni arredo ha la sua immagine, tutta intera su fondo trasparente, nei colori aziendali', () =>
  withPage('/dev/style/pictures?main=24&second=25', async (page) => {
    const shelf = '[data-model="wall-shelf-small"]', green = TINTS[24].color, other = TINTS[27].color
    for (const id of SOLD) {
      const which = `[data-model="${id}"]`
      await address(page, which)
      const { size, border, drawn } = await look(page, which)
      assert.equal(size, 512, id)
      // ci può arrivare solo la fine dell'ombra per terra, che non si vede più
      assert.ok(border < 3, `${id} tocca il bordo del riquadro: ${border}`)
      assert.ok(drawn > 0.08 && drawn < 0.7, `${id}: è disegnata la parte ${drawn}`)
    }
    const before = await address(page, shelf), first = await look(page, shelf)
    assert.ok(painted(first, green) > 0.02 && painted(first, other) < 0.002, `${painted(first, green)} ${painted(first, other)}`)
    // la pagina di un arredo ne chiede una più grande, dello stesso
    await address(page, '[data-large="wall-shelf-small"]')
    assert.equal((await look(page, '[data-large="wall-shelf-small"]')).size, 768)
    await page.getByLabel('Principale').selectOption('27')
    await address(page, shelf, before)
    const then = await look(page, shelf)
    assert.ok(painted(then, green) < 0.002 && painted(then, other) > 0.02, `${painted(then, green)} ${painted(then, other)}`)
  }))
