// «Apertura», la finestrella che scende dallo stato del negozio: aprire e chiudere. Qui rispondono le regole finte.
import assert from 'node:assert/strict'
import test from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { button, inShop, lines } from './shop-page'
import { card } from './states'

const state = (page: Page, name: string): Locator => page.locator('header').first().getByRole('button', { name, exact: true })
/** Aspetta la riga dello stato, in cima alla finestrella. */
const says = (page: Page, words: string): Promise<void> => page.getByRole('region', { name: words, exact: true }).waitFor()

test('dallo stato, nella barra in alto, si apre e si chiude il negozio; la prima riga dice fino a quando vale', async () => {
  await inShop(async (page) => {
    await page.mouse.move(640, 400)
    await state(page, 'Aperto').click()
    await says(page, 'Aperto fino alle 20:00.')
    assert.deepEqual(await lines(card(page)), ['Aperto fino alle 20:00.', 'Chiudi ora'])
    // il tempo è fermo e non è ancora entrato nessuno: chiude subito. Di un doppio clic vale solo il primo: il secondo cade su «Apri ora», appena comparso lì
    await button(page, 'Chiudi ora').dblclick()
    await says(page, 'Chiuso. Riapre giovedì alle 08:00.')
    await state(page, 'Chiuso').waitFor()
    assert.deepEqual(await lines(card(page)), ['Chiuso. Riapre giovedì alle 08:00.', 'Apri ora'])
    // Invio apre; premuto ancora non chiude
    await page.keyboard.press('Enter')
    await says(page, 'Aperto fino alle 20:00.')
    await page.keyboard.press('Enter')
    await page.waitForTimeout(400)
    await says(page, 'Aperto fino alle 20:00.')
    // con un cliente dentro non è ancora chiuso, e si può riaprire
    await page.keyboard.press('Space')
    await page.waitForTimeout(2_000)
    await button(page, 'Chiudi ora').click()
    await says(page, 'In chiusura. Riapre giovedì alle 08:00.')
    await state(page, 'In chiusura').waitFor()
    await button(page, 'Apri ora').click()
    await says(page, 'Aperto fino alle 20:00.')
    await state(page, 'Aperto').click()
    await card(page).waitFor({ state: 'detached' })
  })
})
