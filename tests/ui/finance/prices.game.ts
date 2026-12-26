// «Prezzi», in /dev/finance?page=prices: nel tablet vero, con l'esempio delle regole finte. I codici delle regole (SC-82, SC-188) entrano nei nomi
// quando la pagina si apre dal gioco e le regole vere cambiano il prezzo davvero.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { withPage } from '../../setup/browser'
import { button, tablet as anySection } from '../shop-page'

const tablet = (page: Page): Locator => anySection(page, 'Impostazioni')
const inPrices = (run: (page: Page) => Promise<void>, how = ''): Promise<void> => withPage(`/dev/finance?page=prices${how}`, async (page) => {
  await button(page, 'Impostazioni').click()
  await field(page, 'Riso').waitFor()
  await run(page)
})
const field = (page: Page, product: string): Locator => tablet(page).getByRole('textbox', { name: `Prezzo: ${product}`, exact: true })
const row = (page: Page, product: string): Locator => tablet(page).getByRole('row').filter({ has: page.getByRole('textbox', { name: `Prezzo: ${product}`, exact: true }) })
const plain = (text: string | null): string => (text ?? '').replaceAll('\u00a0', ' ')
/** Ciò che si legge nella riga di un prodotto: costo, consigliato con il suo pulsante, prezzo, margine. */
const read = async (page: Page, product: string): Promise<string[]> => {
  const cells = row(page, product).getByRole('cell'), text = async (n: number): Promise<string> => plain(await cells.nth(n).innerText()).replaceAll('\n', ' ')
  return [await text(1), await text(2), plain(await field(page, product).inputValue()), await text(4)]
}
/** I prezzi mandati alle regole, dal primo: «rice 270». */
const given = async (page: Page): Promise<string> => page.getByTestId('asked').innerText()

test('i prezzi: una riga per prodotto con costo, consigliato, prezzo e margine; «Torna al consigliato» c’è solo dove il prezzo è un altro', async () => {
  await inPrices(async (page) => {
    assert.deepEqual(await tablet(page).getByRole('columnheader').allInnerTexts(), ['Prodotto', 'Costo', 'Consigliato', 'Prezzo', 'Margine di un pezzo'])
    assert.deepEqual(await read(page, 'Spaghetti'), ['1,00 €', '1,40 €', '1,40 €', '0,40 €'])
    assert.deepEqual(await read(page, 'Riso'), ['2,00 €', 'Torna al consigliato 3,00 €', '2,70 €', '0,70 €'])
    // sotto costo il margine è sotto zero
    assert.equal((await read(page, 'Sale'))[3].startsWith('−'), true)
    assert.equal(await tablet(page).getByRole('button', { name: 'Torna al consigliato' }).count(), 3)
  })
})

test('scrivendo un prezzo cambia il margine, ma il prezzo vale solo con Invio o uscendo dalla casella', async () => {
  await inPrices(async (page) => {
    await field(page, 'Riso').click()
    // la casella è già tutta scelta: scrivendo si ricomincia da capo
    await page.keyboard.type('1,6')
    assert.deepEqual(await read(page, 'Riso'), ['2,00 €', 'Torna al consigliato 3,00 €', '1,6', '−0,40 €'])
    assert.equal(await given(page), '')
    await page.keyboard.type('5')
    await page.keyboard.press('Enter')
    assert.deepEqual(await read(page, 'Riso'), ['2,00 €', 'Torna al consigliato 3,00 €', '1,65 €', '−0,35 €'])
    assert.equal(await given(page), 'rice 165')
    await field(page, 'Farina').fill('0.9')
    await field(page, 'Sale').click()
    assert.equal(await given(page), 'rice 165, flour 90')
  })
})

test('chi passa a un’altra finestra mentre scrive ritrova ciò che aveva scritto, e intanto vale il prezzo di prima', async () => {
  await inPrices(async (page) => {
    const rice = field(page, 'Riso')
    await rice.click()
    await page.keyboard.type('1')
    // il browser dice che si è usciti dalla casella e poi rientrati, ma la casella è sempre quella
    await rice.evaluate((box) => { for (const what of ['focusout', 'focusin']) box.dispatchEvent(new FocusEvent(what, { bubbles: true })) })
    await page.keyboard.type(',6')
    assert.equal(await rice.inputValue(), '1,6')
    assert.equal(await given(page), '')
  })
})

test('Esc rimette il prezzo di prima e il tablet resta aperto; ciò che non è un prezzo non cambia niente', async () => {
  await inPrices(async (page) => {
    await field(page, 'Riso').fill('9')
    await page.keyboard.press('Escape')
    assert.deepEqual((await read(page, 'Riso')).slice(2), ['2,70 €', '0,70 €'])
    await field(page, 'Riso').fill('tre euro')
    assert.equal((await read(page, 'Riso'))[3], '0,70 €')
    await page.keyboard.press('Enter')
    assert.equal(plain(await field(page, 'Riso').inputValue()), '2,70 €')
    // la stessa cifra, scritta in un altro modo
    await field(page, 'Riso').fill('2.7')
    await page.keyboard.press('Enter')
    assert.equal(plain(await field(page, 'Riso').inputValue()), '2,70 €')
    assert.equal(await given(page), '')
    // il secondo Esc è del tablet
    await field(page, 'Riso').click()
    await page.keyboard.press('Escape')
    await tablet(page).waitFor({ state: 'detached' })
  })
})

test('con «−» e «+» vale subito, dieci centesimi alla volta anche se si preme in fretta, e «Torna al consigliato» rimette il suo', async () => {
  await inPrices(async (page) => {
    const press = (what: string): Promise<void> => tablet(page).getByRole('button', { name: what, exact: true }).click()
    await press('Alza il prezzo: Riso')
    await press('Alza il prezzo: Riso')
    assert.equal(await given(page), 'rice 280, rice 290')
    await press('Abbassa il prezzo: Riso')
    assert.equal(await given(page), 'rice 280, rice 290, rice 280')
    assert.deepEqual((await read(page, 'Riso')).slice(2), ['2,80 €', '0,80 €'])
    await row(page, 'Riso').getByRole('button', { name: 'Torna al consigliato' }).click()
    assert.deepEqual(await read(page, 'Riso'), ['2,00 €', '3,00 €', '3,00 €', '1,00 €'])
    // scritto e non ancora confermato, «+» parte da ciò che si legge
    await field(page, 'Farina').fill('2')
    await press('Alza il prezzo: Farina')
    assert.equal(plain(await field(page, 'Farina').inputValue()), '2,10 €')
  })
})

test('con «−» si arriva a un centesimo e non sotto: lì un altro clic non chiede niente', async () => {
  await inPrices(async (page) => {
    for (let press = 0; press < 5; press++) await tablet(page).getByRole('button', { name: 'Abbassa il prezzo: Sale', exact: true }).click()
    assert.equal(await given(page), 'salt 25, salt 15, salt 5, salt 1')
    assert.equal(plain(await field(page, 'Sale').inputValue()), '0,01 €')
  })
})

test('un prezzo rifiutato torna com’era, e il motivo si legge lì sopra; ciò che intanto si scrive in un’altra riga resta', async () => {
  await inPrices(async (page) => {
    await field(page, 'Riso').fill('99')
    await field(page, 'Farina').fill('2')
    await page.getByText('Il prezzo va da 0,01 € a 16 €', { exact: true }).waitFor()
    assert.equal(plain(await field(page, 'Riso').inputValue()), '2,70 €')
    assert.equal(await field(page, 'Farina').inputValue(), '2')
  }, '&refuse=yes')
})
