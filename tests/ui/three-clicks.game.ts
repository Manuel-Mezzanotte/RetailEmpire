// Tre clic al massimo (capitolo 8, SC-160): dal problema alla cosa da cambiare, già scelta e con il suo pulsante davanti.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { inShop, point, tablet } from './shop-page'
import { card } from './states'

/** I clic fatti da quando si è aperto il negozio. */
async function within(clicks: number, how: string, tour: (page: Page, click: (thing: Locator | readonly [col: number, row: number]) => Promise<void>) => Promise<void>): Promise<void> {
  await inShop(async (page) => {
    let done = 0
    await tour(page, async (thing) => {
      done++
      if ('click' in thing) return thing.click()
      const { x, y } = await point(page, ...thing)
      await page.mouse.click(x, y)
    })
    assert.equal(done, clicks)
  }, how)
}
const bell = (page: Page): Locator => page.getByRole('button', { name: /^Avvisi/ })
const notice = (page: Page, says: string): Locator => page.getByRole('region', { name: 'Avvisi' }).getByRole('listitem').filter({ hasText: says }).getByRole('button')

test('SC-160: un prodotto finito in sala, o una fila alla cassa: un clic sull’arredo e uno sul suo pulsante', async () => {
  await within(2, 'rules=real&game=first-delivery', async (page, click) => {
    await click([3, 2])
    await click(card(page).getByRole('button', { name: 'Rifornisci' }))
    await card(page).getByText('Ci stai già portando la merce.').waitFor()
  })
  await within(2, 'rules=real&game=first-line', async (page, click) => {
    await click([9, 9])
    await click(card(page).getByRole('button', { name: 'Servi' }))
    await card(page).getByText('Ci stai andando.').waitFor()
  })
})

test('SC-160: un prodotto finito dappertutto: la campana, l’avviso, «Ordina»; il magazzino pieno: la campana, l’avviso, «Aggiungi uno scaffale»', async () => {
  await within(3, 'rules=real&game=full-plan', async (page, click) => {
    await click(bell(page))
    await click(notice(page, 'Burro: nessun pezzo in sala'))
    await click(tablet(page, 'Prodotti').getByRole('region', { name: 'Dov’è la merce' }).getByRole('button', { name: 'Ordina' }))
    await tablet(page, 'Prodotti').getByRole('button', { name: /^Paga / }).waitFor()
  })
  await within(3, 'show=full', async (page, click) => {
    await click(bell(page))
    await click(notice(page, 'Il magazzino è pieno'))
    await click(card(page).getByRole('button', { name: 'Aggiungi uno scaffale' }))
    await tablet(page).getByRole('button', { name: 'Magazzino' }).and(page.locator('[aria-current]')).waitFor()
  })
})

test('SC-160: qualcuno esce senza comprare: il saldo, e «Portami lì» accanto alla causa', async () => {
  await within(2, 'show=full', async (page, click) => {
    await click(page.locator('header').first().getByRole('button', { name: /€$/ }))
    await click(tablet(page, 'Finanze').getByRole('button', { name: 'Portami lì' }).first())
    // la cosa da cambiare: il suo arredo, o la sua pagina
    await card(page).or(tablet(page, 'Prodotti')).first().waitFor()
  })
})
