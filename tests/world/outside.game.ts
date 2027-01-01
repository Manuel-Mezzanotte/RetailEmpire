// «Fuori» nel gioco vero (AS-56, SC-34): l'edificio si chiude, ciò che sta sotto il tetto non si clicca, e riaperto il negozio è quello di prima.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { playing, seenAt } from '../ui/real-shop'
import { button } from '../ui/shop-page'
import { changed, photo, still } from './pictures'

test('AS-56: «Fuori» chiude l’edificio e un clic sul tetto non apre niente; riaperto, il negozio è com’era e la cassa si clicca', async () => {
  await playing('first-bags', async (page) => {
    const outside = button(page, 'Fuori'), checkout = page.getByRole('heading', { name: /Cassa/ }), { x, y } = seenAt(page, 9, 9, 0.8)
    const pressed = (): Promise<string | null> => outside.getAttribute('aria-pressed')
    const before = await still(page)
    await outside.click()
    assert.equal(await pressed(), 'true')
    // il tetto prende un bel pezzo della finestra
    await photo(page, 'il tetto non si vede', async (now) => (await changed(page, before, now)) > 0.2)
    await page.mouse.click(x, y)
    await page.waitForTimeout(500)
    assert.deepEqual([await checkout.count(), await pressed()], [0, 'true'])
    await outside.click()
    await page.mouse.move(5, 715)
    // il pulsante su cui si è cliccato può restare un pixel più giù
    await photo(page, 'riaperto non è come prima', async (now) => (await changed(page, before, now)) < 0.001)
    await page.mouse.click(x, y)
    await checkout.waitFor({ timeout: 10_000 })
  })
})
