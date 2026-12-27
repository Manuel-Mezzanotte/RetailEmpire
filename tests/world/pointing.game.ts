// Puntare un muro del negozio 3D con un arredo in mano (CO-40), con le regole vere: dove si vede la parete la sagoma è verde, non solo sul pavimento.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { balance, button, inShop, tablet, take } from '../ui/shop-page'
import { changed, colorsAt, photo, still } from './pictures'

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

test('CO-43: con Esc la sagoma sparisce e non si paga niente; riaprendo il tablet si ritrova la stessa categoria', async () => {
  await inShop(async (page) => {
    const names = (): Promise<string[]> => tablet(page).getByRole('listitem').evaluateAll((all) => all.map((node) => node.querySelector('button')?.textContent ?? ''))
    const before = await still(page), beside = page.locator('.pointer-events-none.absolute.w-max')
    await button(page, 'Costruisci').click()
    await tablet(page).getByRole('navigation', { name: 'Categorie' }).getByRole('button', { name: 'Refrigerazione', exact: true }).click()
    const fridge = tablet(page).getByRole('listitem').filter({ has: page.getByRole('button', { name: 'Frigorifero a una porta', exact: true }) })
    await fridge.waitFor()
    const listed = await names()
    await fridge.getByRole('button', { name: 'Compra' }).click()
    await tablet(page).waitFor({ state: 'detached' })
    await page.mouse.move(560, 330)
    await page.mouse.move(562, 332)
    await beside.waitFor()
    await photo(page, 'la sagoma del frigo non si vede', async (now) => (await changed(page, before, now)) > 0.003)
    await page.keyboard.press('Escape')
    await beside.waitFor({ state: 'detached' })
    // sotto il puntatore non resta niente: il negozio è quello di prima, punto per punto
    await page.mouse.move(5, 715)
    await photo(page, 'la sagoma è rimasta lì', async (now) => (await changed(page, before, now)) < 0.0005)
    await balance(page, '1.500 €')
    await button(page, 'Costruisci').click()
    await fridge.waitFor()
    assert.deepEqual(await names(), listed)
  }, 'rules=real&world=real&game=new')
})
