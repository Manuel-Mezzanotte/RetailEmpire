// La scorta nel tablet (capitolo 8, SC-33, SC-80, SC-84, SC-224): quanti prodotti sono da riordinare, quanto ne serve, il minimo e il massimo, e un
// modulo per chi non ce l'ha. Nel negozio finto: lo zucchero è sotto il minimo; al burro e alla mozzarella manca anche un modulo.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { pages, tablet, tile } from './products-page'
import { button, inShop, lines } from './shop-page'

/** Il negozio aperto su «Prodotti › Magazzino». */
const inStockroom = (run: (page: Page) => Promise<void>): Promise<void> => inShop(async (page) => {
  await button(page, 'Prodotti').click()
  await pages(page).getByRole('button', { name: 'Magazzino' }).click()
  await tablet(page).getByText('Da riordinare', { exact: true }).waitFor()
  await run(page)
})
/** Il numero sul pulsante «Prodotti», nella colonna del tablet; `null` se non c'è. */
const count = async (page: Page): Promise<string | null> => tablet(page).getByRole('button', { name: 'Prodotti', exact: true }).first().getAttribute('title')

test('SC-33, SC-80: in cima ciò che è da riordinare, con quanti ne servono; «Ordina» li mette nel carrello una volta sola, e poi ci porta', async () => {
  await inStockroom(async (page) => {
    assert.deepEqual([await count(page), await lines(tile(page, 'Zucchero')), await lines(tile(page, 'Burro'))], ['3 prodotti da riordinare', ['Zucchero', '18', 'minimo 20', 'Ordina 60'], ['Burro', '0', 'Nessun modulo', 'Ordina 20']])
    await button(page, 'Ordina 60: Zucchero').click()
    await tile(page, 'Zucchero').getByRole('button', { name: 'Carrello' }).click()
    await tablet(page).getByRole('region', { name: 'Scontrino dell’ordine' }).getByText('5 × Zucchero', { exact: true }).waitFor()
    // tornando è ancora da riordinare: finché non si paga non è in viaggio
    await button(page, 'Indietro: Magazzino').click()
    await tile(page, 'Zucchero').getByRole('button', { name: 'Carrello' }).waitFor()
    assert.equal(await count(page), '3 prodotti da riordinare')
  })
})

test('SC-84: minimo e massimo si cambiano nella pagina del prodotto, si vedono subito, e fra i due resta sempre un collo', async () => {
  await inStockroom(async (page) => {
    await button(page, 'Zucchero').click()
    const limit = (name: string): Promise<string[]> => lines(tablet(page).getByRole('group', { name, exact: true }))
    assert.deepEqual([await limit('Minimo'), await limit('Massimo')], [['Minimo', '20'], ['Massimo', '80']])
    // abbassato il minimo sotto ciò che c'è, non è più da riordinare
    await button(page, 'Abbassa il minimo').click()
    assert.deepEqual(await limit('Minimo'), ['Minimo', '15'])
    await tablet(page).locator('button[title="2 prodotti da riordinare"]').waitFor()
    assert.deepEqual(await limit('Minimo'), ['Minimo', '15'])
    // il massimo scende quasi fino a un collo, che sono dodici pezzi, e il minimo lo segue
    for (let clicks = 0; clicks < 12; clicks++) await button(page, 'Abbassa il massimo').click()
    assert.deepEqual([await limit('Minimo'), await limit('Massimo')], [['Minimo', '8'], ['Massimo', '20']])
    await button(page, 'Abbassa il massimo').click()
    await button(page, 'Abbassa il massimo').click()
    assert.deepEqual([await limit('Minimo'), await limit('Massimo'), await button(page, 'Abbassa il massimo').getAttribute('title')], [['Minimo', '0'], ['Massimo', '12'], 'Il massimo va da 12 a 100'])
  })
})

test('SC-224: a un prodotto senza modulo se ne sceglie uno fra quelli liberi, e si torna alla sua pagina con il minimo e il massimo; senza un posto adatto lo si legge', async () => {
  await inStockroom(async (page) => {
    const free = (): Promise<string> => tablet(page).getByText(/moduli? liber[io]$/).innerText(), here = tablet(page).getByRole('button', { name: /^Metti qui/ })
    assert.equal(await free(), '3 moduli liberi')
    await pages(page).getByRole('button', { name: 'Ordina' }).click()
    await button(page, 'Aceto').click()
    await button(page, 'Assegna un modulo').click()
    await tablet(page).getByText('Dove mettiamo l’aceto?', { exact: true }).waitFor()
    assert.equal(await here.count(), 3)
    await here.first().click()
    await tablet(page).getByRole('group', { name: 'Minimo', exact: true }).waitFor()
    await tablet(page).getByRole('heading', { level: 2, name: 'Aceto', exact: true }).waitFor()
    await pages(page).getByRole('button', { name: 'Magazzino' }).click()
    await tablet(page).getByText('2 moduli liberi', { exact: true }).waitFor()
    // la mozzarella vuole il freddo, e negli scaffali del retro non può stare (ME-38)
    await button(page, 'Mozzarella').click()
    await button(page, 'Assegna un modulo').click()
    await tablet(page).getByText('Non c’è un modulo libero per la mozzarella.', { exact: true }).waitFor()
    assert.equal(await here.count(), 0)
    await button(page, 'Annulla').click()
    await tablet(page).getByRole('heading', { level: 2, name: 'Mozzarella', exact: true }).waitFor()
  })
})
