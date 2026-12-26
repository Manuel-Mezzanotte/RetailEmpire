// «Conto», in /dev/finance: nel tablet vero, con gli esempi delle regole finte. Il codice della regola (SC-86) entra nei nomi quando la pagina
// si apre dal gioco, con i conti delle regole vere.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { withPage } from '../../setup/browser'
import { button, lines, tablet as anySection } from '../shop-page'

// finché «Finanze» non ha il suo pulsante la apre l'ingranaggio
const tablet = (page: Page): Locator => anySection(page, 'Impostazioni')
const inAccount = (run: (page: Page) => Promise<void>, show = 'full'): Promise<void> => withPage(`/dev/finance?show=${show}`, async (page) => {
  await button(page, 'Impostazioni').click()
  await tablet(page).getByRole('heading', { level: 2 }).waitFor()
  await run(page)
})
const part = (page: Page, name: string): Promise<string[]> => lines(tablet(page).getByRole('region', { name, exact: true }))
const day = async (page: Page): Promise<string> => (await lines(tablet(page).getByRole('heading', { level: 2 }))).join('')
/** Quale giorno si è chiesto alle regole: gli esempi rispondono sempre con lo stesso. */
const asked = (page: Page, wanted: string): Promise<void> => page.getByTestId('asked').getByText(wanted, { exact: true }).waitFor()

test('il conto di un giorno: le righe dagli incassi all’utile, con il segno, e accanto chi ha comprato, chi no e perché', async () => {
  await inAccount(async (page) => {
    assert.equal(await day(page), 'Venerdì · giorno 33')
    assert.deepEqual(await part(page, 'Conto'), [
      'Conto', 'Incassi', '98,80 €', 'Merce venduta', '−50,60 €', 'Margine lordo', '48,20 €', 'Buste', '−2,00 €', 'Trasporto', '−3,00 €', 'Utile', '43,20 €',
    ])
    // i motivi, con chi è uscito perché si chiudeva, fanno gli undici di sopra
    assert.deepEqual(await part(page, 'Clienti'), [
      'Clienti', 'Scontrini', '40', 'Usciti senza comprare', '11',
      'Latte fresco', 'Prodotto mancante · 5 clienti', 'Portami lì', 'Riso', 'Prezzo troppo alto · 3 clienti', 'Portami lì', 'Pasta fresca', 'Prodotto mancante · 2 clienti', 'Portami lì',
      'Il negozio chiudeva · 1 cliente',
    ])
  })
})

test('il conto si gira con ‹ e ›: tornati a oggi si chiede «oggi», che dopo mezzanotte è già il giorno nuovo', async () => {
  await inAccount(async (page) => {
    await asked(page, 'oggi')
    await tablet(page).getByRole('button', { name: 'Il giorno prima' }).click()
    await asked(page, '32')
    await tablet(page).getByRole('button', { name: 'Il giorno dopo' }).click()
    await asked(page, 'oggi')
  })
})

test('il primo giorno: c’è scritto «finora», le righe ci sono già tutte e non c’è un altro giorno da guardare', async () => {
  await inAccount(async (page) => {
    assert.equal(await day(page), 'Lunedì · giorno 1, finora')
    assert.deepEqual((await part(page, 'Conto')).filter((line) => line.endsWith('€')), Array(6).fill('0,00 €'))
    assert.deepEqual(await part(page, 'Clienti'), ['Clienti', 'Scontrini', '0', 'Usciti senza comprare', '0'])
    for (const name of ['Il giorno prima', 'Il giorno dopo']) assert.equal(await tablet(page).getByRole('button', { name }).count(), 0, name)
  }, 'empty')
})

test('«Portami lì»: un ripiano vuoto si va a vedere nel negozio, un prodotto senza ripiano apre la sua pagina, e da lì si torna al conto', async () => {
  await inAccount(async (page) => {
    const go = (product: string): Promise<void> => tablet(page).getByRole('listitem').filter({ hasText: product }).getByRole('button', { name: 'Portami lì' }).click()
    await go('Pasta fresca')
    const products = anySection(page, 'Prodotti')
    await products.getByRole('heading', { name: 'Pasta fresca' }).waitFor()
    await products.getByRole('button', { name: 'Indietro: Conto' }).click()
    await tablet(page).getByRole('heading', { level: 2 }).waitFor()
    await go('Latte fresco')
    // il tablet si chiude, e a destra c'è la scheda dell'arredo
    await tablet(page).waitFor({ state: 'detached' })
    await button(page, 'Indietro: Conto').waitFor()
  })
})
