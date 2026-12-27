// Gli scaffali del retro nel tablet (capitolo 8, SC-81), con le regole vere: gli stessi moduli e gli stessi pulsanti della loro scheda.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { DELIVERY, FULL } from './cards-tools'
import { whereStill } from './looking'
import { button, inShop, lines, tablet as anySection } from './shop-page'
import { card } from './states'

const tablet = (page: Page): Locator => anySection(page, 'Prodotti')
const NAME = 'Scaffale industriale piccolo'
/** Uno scaffale nell'elenco, con i suoi moduli. */
const rack = (page: Page, number: number): Locator => tablet(page).getByRole('listitem').filter({ has: page.getByRole('heading', { name: `${NAME} ${number}` }) })
const shelf = (page: Page, number: number, at: number): Locator => rack(page, number).locator(`li[value="${at}"]`)
/** A destra: ciò che si è scelto, e che cosa se ne può fare. */
const beside = (page: Page): Locator => tablet(page).locator('aside')
/** L'elenco dei prodotti, al posto dei pulsanti. */
const list = (page: Page): Locator => tablet(page).getByRole('group', { name: 'Assegna prodotto', exact: true })
const inRacks = (run: (page: Page) => Promise<void>, how: string): Promise<void> => inShop(async (page) => {
  await button(page, 'Prodotti').click()
  await tablet(page).getByRole('navigation', { name: 'Pagine' }).getByRole('button', { name: 'Magazzino' }).click()
  await button(page, 'Scaffali').click()
  await beside(page).getByRole('button').first().waitFor()
  await run(page)
}, how)

test('SC-81: in «Magazzino» si passa dai prodotti agli scaffali del retro, uno per uno, con i moduli al loro posto; da lì si assegnano e si liberano', async () => {
  await inRacks(async (page) => {
    // la linguetta accesa è ancora «Magazzino», e si vede che cosa si guarda
    assert.deepEqual(await tablet(page).getByRole('navigation', { name: 'Pagine' }).locator('[aria-current]').allInnerTexts(), ['Magazzino'])
    assert.deepEqual(await tablet(page).getByRole('group', { name: 'Che cosa si vede' }).getByRole('button').evaluateAll((all) => all.map((one) => [one.textContent, one.getAttribute('aria-pressed')])), [['Prodotti', 'false'], ['Scaffali', 'true']])
    assert.deepEqual(await tablet(page).getByRole('heading', { level: 3 }).allInnerTexts(), [1, 2, 3, 4, 5, 1].map((number) => `${NAME} ${number}`))
    assert.deepEqual(await lines(rack(page, 1)), [`${NAME} 1`, 'Tutto', 'Spaghetti', 'libero', '60/100', 'Penne', 'libero', '72/100'])
    // finché non se ne sceglie uno vale il primo, tutto intero
    assert.deepEqual((await lines(beside(page))).slice(0, 3), [`${NAME} 1`, 'Tutti i moduli', 'Assegna prodotto'])
    const at = await whereStill(beside(page))
    // scegliendo un altro modulo i pulsanti cambiano subito, senza sparire un attimo
    assert.equal(await shelf(page, 2, 1).getByRole('button').first().evaluate((node: HTMLElement) => { node.click(); return new Promise((tell) => requestAnimationFrame(() => tell(document.querySelector('[role=dialog] aside h3')?.textContent))) }), `${NAME} 2`)
    const [before] = (await lines(shelf(page, 2, 1)))
    // l'elenco dei prodotti prende il posto dei pulsanti (SC-61), nello stesso riquadro
    await button(page, 'Assegna prodotto').click()
    await list(page).waitFor()
    const now = await whereStill(beside(page))
    assert.deepEqual([now.x, now.y, now.width, await page.getByRole('dialog').count()], [at.x, at.y, at.width, 1])
    assert.equal(await list(page).getByRole('button', { name: /^Uova/ }).count(), 0, 'le uova vanno al freddo')
    await list(page).getByRole('button', { name: /^Farina/ }).click()
    await list(page).waitFor({ state: 'detached' })
    assert.deepEqual((await lines(shelf(page, 2, 1))).slice(0, 2), [before, 'poi Farina'])
    await button(page, 'Libera').click()
    await button(page, 'Libera').waitFor({ state: 'detached' })
    assert.deepEqual((await lines(shelf(page, 2, 1))).slice(0, 2), [before, 'libero'])
    // e si torna ai prodotti
    await tablet(page).getByRole('group', { name: 'Che cosa si vede' }).getByRole('button', { name: 'Prodotti' }).click()
    await tablet(page).getByRole('table', { name: 'Magazzino' }).waitFor()
  }, FULL)
})

test('SC-81: Esc toglie prima l’elenco dei prodotti e poi il tablet; chi lo ha aperto con la tastiera riparte dal suo pulsante', async () => {
  await inRacks(async (page) => {
    await button(page, 'Assegna prodotto').focus()
    await page.keyboard.press('Enter')
    await list(page).waitFor()
    await page.keyboard.press('Escape')
    await list(page).waitFor({ state: 'detached' })
    assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'Assegna prodotto')
    await button(page, 'Assegna prodotto').click()
    await beside(page).getByRole('button', { name: 'Annulla' }).click()
    await list(page).waitFor({ state: 'detached' })
    // scelto un altro modulo, l'elenco che si leggeva non è più il suo
    await button(page, 'Assegna prodotto').click()
    await list(page).waitFor()
    await shelf(page, 3, 1).getByRole('button').first().click()
    await list(page).waitFor({ state: 'detached' })
    await page.keyboard.press('Escape')
    await tablet(page).waitFor({ state: 'detached' })
  }, FULL)
})

test('SC-161: «Portami lì» chiude il tablet, porta la telecamera sullo scaffale e apre la sua scheda sul modulo scelto; con «‹ Magazzino» si ritrova tutto com’era', async () => {
  await inRacks(async (page) => {
    await shelf(page, 3, 2).getByRole('button').first().click()
    const [about] = (await lines(beside(page))).slice(1)
    await button(page, 'Portami lì').click()
    await tablet(page).waitFor({ state: 'detached' })
    await card(page).waitFor()
    const read = await lines(card(page))
    assert.ok(read.includes(`${NAME} 3`) && read.includes(about), JSON.stringify(read))
    await button(page, 'Indietro: Magazzino').click()
    await beside(page).getByRole('button').first().waitFor()
    assert.deepEqual((await lines(beside(page))).slice(0, 2), [`${NAME} 3`, about])
    // chiuso e riaperto, si riparte da qui (SC-14)
    await page.keyboard.press('Escape')
    await tablet(page).waitFor({ state: 'detached' })
    await page.keyboard.press('2')
    await beside(page).getByRole('button').first().waitFor()
    assert.deepEqual((await lines(beside(page))).slice(0, 2), [`${NAME} 3`, about])
  }, FULL)
})

test('ME-46: anche qui si legge quanti colli aspettano allo scarico, e «Porta in magazzino» manda il proprietario a prenderli', async () => {
  await inRacks(async (page) => {
    const waiting = await lines(beside(page))
    assert.ok(waiting.some((line) => line === 'Allo scarico: 4 colli'), JSON.stringify(waiting))
    await button(page, 'Porta in magazzino').click()
    await beside(page).getByText('La stai già portando dentro.').waitFor()
    assert.equal(await button(page, 'Porta in magazzino').count(), 0)
  }, DELIVERY)
})
