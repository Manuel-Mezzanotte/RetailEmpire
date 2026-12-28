// Puntare un muro del negozio 3D con un arredo in mano (CO-40), con le regole vere: dove si vede la parete la sagoma è verde, non solo sul pavimento.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { balance, inShop, take } from '../ui/shop-page'
import { colorsAt, still } from './pictures'

/** La crema di una parete della sala vista da dentro, al sole. */
const WALL = [228, 213, 184] as const

test('CO-40: con uno scaffale in mano, dovunque si punti la parete in fondo si legge il prezzo, e un clic lì lo compra', async () => {
  await inShop(async (page) => {
    const picture = await still(page), spots = Array.from({ length: 60 }, (_, i) => [560, 40 + i * 6] as const), colors = await colorsAt(page, picture, spots)
    const wall = spots.filter((_, i) => colors[i].every((value, channel) => Math.abs(value - WALL[channel]) < 14))
    assert.ok(wall.length > 5, `la parete non si trova: ${JSON.stringify(colors)}`)
    await take(page, 'Scaffale a parete piccolo')
    const beside = page.locator('.pointer-events-none.absolute.w-max')
    for (const [x, y] of wall) {
      await page.mouse.move(x - 3, y)
      await page.mouse.move(x, y)
      await beside.getByText('150 €', { exact: true }).waitFor({ timeout: 5_000 })
    }
    await page.mouse.click(...wall[0])
    await balance(page, '1.350 €')
  }, 'rules=real&world=real&game=new')
})
