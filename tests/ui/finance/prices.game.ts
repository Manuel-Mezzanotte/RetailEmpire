// «Prezzi» (SC-82) e il prezzo nella pagina di un prodotto (SC-84), dentro il gioco e con le regole vere: il decimo giorno, in cui ogni prezzo è
// ancora il consigliato. Costi e consigliati sono quelli del catalogo, riscritti qui a mano: il riso costa 2 € e si consiglia a 3 €.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { withNewGame } from '../entry/new-game-page'
import { createGame, nextSave, show } from '../game-page/saves-page'
import { whereStill } from '../looking'
import { button, inShop, tablet as anySection } from '../shop-page'
import { openFinance, tablet as finance, TENTH_DAY } from './finance-page'

const tablet = (page: Page): Locator => anySection(page, 'Prodotti')
const tab = (page: Page, name: 'Ordina' | 'Magazzino' | 'Prezzi'): Locator => tablet(page).getByRole('navigation', { name: 'Pagine' }).getByRole('button', { name, exact: true })
async function openPrices(page: Page): Promise<void> {
  await button(page, 'Prodotti').click()
  await tab(page, 'Prezzi').click()
  await field(page, 'Riso').waitFor()
}
const inPrices = (run: (page: Page) => Promise<void>): Promise<void> => inShop(async (page) => {
  await openPrices(page)
  await run(page)
}, TENTH_DAY)
const field = (page: Page, product: string): Locator => tablet(page).getByRole('textbox', { name: `Prezzo: ${product}`, exact: true })
/** La tessera di un prodotto. */
const tile = (page: Page, product: string): Locator => tablet(page).getByRole('listitem').filter({ has: page.getByRole('textbox', { name: `Prezzo: ${product}`, exact: true }) })
const plain = (text: string | null): string => (text ?? '').replaceAll('\u00a0', ' ').replaceAll('\u2060', '').replaceAll(/\s*\n\s*/g, ' ')
const press = (page: Page, what: string): Promise<void> => tablet(page).getByRole('button', { name: what, exact: true }).click()
const written = async (page: Page, product: string): Promise<string> => plain(await field(page, product).inputValue())
/** Ciò che si legge nella tessera di un prodotto: costo, consigliato, il prezzo nella casella, quanto resta di un pezzo. */
async function read(page: Page, product: string): Promise<string[]> {
  const facts = await tile(page, product).locator('dd').allInnerTexts(), [, left = ''] = /(guadagni .*|perdi .*)$/.exec(plain(await tile(page, product).innerText())) ?? []
  return [...facts.map(plain), await written(page, product), left]
}
/** «Torna al consigliato», nella tessera di un prodotto. */
const back = (page: Page, product: string): Locator => tablet(page).getByRole('button', { name: `Torna al consigliato: ${product}`, exact: true })
/** Il prezzo che hanno le regole, e non ciò che c'è nella casella: chiudendo il tablet e riaprendolo la pagina lo chiede di nuovo. */
async function ruled(page: Page, product: string): Promise<string> {
  await page.keyboard.press('Escape')
  await tablet(page).waitFor({ state: 'detached' })
  await button(page, 'Prodotti').click()
  await field(page, product).waitFor()
  return written(page, product)
}

test('SC-82, SO-02: una tessera per prodotto con costo, consigliato, prezzo e quanto se ne guadagna; «Torna al consigliato» compare solo dove il prezzo è un altro', async () => {
  await inPrices(async (page) => {
    assert.deepEqual(await tile(page, 'Riso').locator('dt').allInnerTexts(), ['Costo', 'Consigliato'])
    assert.deepEqual(await read(page, 'Riso'), ['2,00 €', '3,00 €', '3,00 €', 'guadagni +1,00 €'])
    assert.deepEqual(await read(page, 'Sale'), ['0,40 €', '0,90 €', '0,90 €', 'guadagni +0,50 €'])
    // le buste non hanno un prezzo: il cliente non le paga
    assert.equal(await field(page, 'Buste di carta').count(), 0)
    const all = tablet(page).getByRole('button', { name: /^Torna al consigliato/ }), before = await whereStill(tile(page, 'Riso'))
    assert.equal(await all.count(), 0)
    await field(page, 'Riso').fill('1,80')
    await page.keyboard.press('Enter')
    // sotto costo si perde: lo dice la parola, e non solo il colore
    assert.deepEqual([await read(page, 'Riso'), await all.count()], [['2,00 €', '3,00 €', '1,80 €', 'perdi −0,20 €'], 1])
    assert.deepEqual(await whereStill(tile(page, 'Riso')), before, 'il pulsante che compare non sposta niente')
    await back(page, 'Riso').click()
    assert.deepEqual([await read(page, 'Riso'), await all.count()], [['2,00 €', '3,00 €', '3,00 €', 'guadagni +1,00 €'], 0])
    assert.equal(await ruled(page, 'Riso'), '3,00 €')
  })
})

test('SC-188: scrivendo un prezzo cambia subito quanto se ne guadagna, ma il prezzo vale solo con Invio o uscendo dalla casella', async () => {
  await inPrices(async (page) => {
    await field(page, 'Riso').click()
    // la casella è già tutta scelta: scrivendo si ricomincia da capo
    await page.keyboard.type('1,6')
    // il prezzo che vale è ancora il consigliato, e il pulsante per tornarci non c'è
    assert.deepEqual([await read(page, 'Riso'), await back(page, 'Riso').count()], [['2,00 €', '3,00 €', '1,6', 'perdi −0,40 €'], 0])
    await page.keyboard.type('5')
    await page.keyboard.press('Enter')
    assert.deepEqual([await read(page, 'Riso'), await back(page, 'Riso').count()], [['2,00 €', '3,00 €', '1,65 €', 'perdi −0,35 €'], 1])
    await field(page, 'Farina').fill('0.9')
    await field(page, 'Sale').click()
    assert.equal((await read(page, 'Farina'))[2], '0,90 €')
    assert.deepEqual([await ruled(page, 'Riso'), await written(page, 'Farina')], ['1,65 €', '0,90 €'])
  })
})

test('SC-188: chi passa a un’altra finestra mentre scrive ritrova ciò che aveva scritto, e intanto vale il prezzo di prima', async () => {
  await inPrices(async (page) => {
    const rice = field(page, 'Riso')
    await rice.click()
    await page.keyboard.type('1')
    // il browser dice che si è usciti dalla casella e poi rientrati, ma la casella è sempre quella
    await rice.evaluate((box) => { for (const what of ['focusout', 'focusin']) box.dispatchEvent(new FocusEvent(what, { bubbles: true })) })
    await page.keyboard.type(',6')
    assert.deepEqual((await read(page, 'Riso')).slice(1, 3), ['3,00 €', '1,6'])
  })
})

test('SC-188: Esc rimette il prezzo di prima e il tablet resta aperto; ciò che non è un prezzo non cambia niente', async () => {
  await inPrices(async (page) => {
    await field(page, 'Riso').fill('9')
    await page.keyboard.press('Escape')
    assert.deepEqual((await read(page, 'Riso')).slice(2), ['3,00 €', 'guadagni +1,00 €'])
    await field(page, 'Riso').fill('tre euro')
    assert.equal((await read(page, 'Riso'))[3], 'guadagni +1,00 €')
    await page.keyboard.press('Enter')
    assert.equal(await written(page, 'Riso'), '3,00 €')
    // il secondo Esc è del tablet
    await field(page, 'Riso').click()
    await page.keyboard.press('Escape')
    await tablet(page).waitFor({ state: 'detached' })
  })
})

test('SC-188: con «−» e «+» vale subito, un passo alla volta anche se si preme in fretta', async () => {
  await inPrices(async (page) => {
    await press(page, 'Alza il prezzo: Riso')
    await press(page, 'Alza il prezzo: Riso')
    await press(page, 'Abbassa il prezzo: Riso')
    assert.deepEqual((await read(page, 'Riso')).slice(2), ['3,10 €', 'guadagni +1,10 €'])
    // scritto e non ancora confermato, «+» parte da ciò che si legge
    await field(page, 'Farina').fill('2')
    await press(page, 'Alza il prezzo: Farina')
    assert.deepEqual([await ruled(page, 'Riso'), await written(page, 'Farina')], ['3,10 €', '2,10 €'])
  })
})

test('SO-04, SC-39: il prezzo va da un centesimo a dieci volte il consigliato; fuori di lì torna com’era, e il motivo si legge lì sopra', async () => {
  await inPrices(async (page) => {
    await field(page, 'Riso').fill('30,01')
    await field(page, 'Farina').fill('2')
    await page.getByText('Il prezzo va da 0,01 € a 30 €', { exact: true }).waitFor()
    // ciò che intanto si scrive in un'altra riga resta
    assert.deepEqual([await written(page, 'Riso'), await field(page, 'Farina').inputValue()], ['3,00 €', '2'])
    // e chi conferma con Invio, restando lì, rilegge il prezzo che vale
    await field(page, 'Farina').fill('13,01')
    await page.keyboard.press('Enter')
    await page.getByText('Il prezzo va da 0,01 € a 13 €', { exact: true }).waitFor()
    assert.deepEqual((await read(page, 'Farina')).slice(1), ['1,30 €', '1,30 €', 'guadagni +0,75 €'])
    await field(page, 'Riso').fill('30')
    await page.keyboard.press('Enter')
    // da 90 centesimi, cinque alla volta, si arriva a uno e non sotto
    for (let times = 0; times < 20; times++) await press(page, 'Abbassa il prezzo: Sale')
    assert.deepEqual([await ruled(page, 'Riso'), await written(page, 'Sale')], ['30,00 €', '0,01 €'])
  })
})

test('SC-84, SO-05: nella pagina di un prodotto ci sono prezzo, costo, consigliato e quanto se ne guadagna; cambiato lì vale anche in «Prezzi», e al contrario', async () => {
  await inPrices(async (page) => {
    await press(page, 'Alza il prezzo: Riso')
    await button(page, 'Riso').click()
    await tablet(page).getByRole('heading', { name: 'Riso' }).waitFor()
    const said = async (): Promise<string> => plain(await tablet(page).innerText())
    assert.equal(await written(page, 'Riso'), '3,10 €')
    for (const fact of [/costo 2,00 €/i, /consigliato (Torna al consigliato )?3,00 €/i, / \+?1,10 €/]) assert.match(await said(), fact)
    await field(page, 'Riso').fill('3,5')
    assert.match(await said(), / \+?1,50 €/)
    await page.keyboard.press('Enter')
    await tablet(page).getByRole('button', { name: /Prezzi$/ }).first().click()
    await tile(page, 'Riso').waitFor()
    assert.deepEqual((await read(page, 'Riso')).slice(2), ['3,50 €', 'guadagni +1,50 €'])
  })
})

test('SC-161: «Prezzo troppo alto · Portami lì» apre «Prezzi» con la casella già scelta: si scrive subito', async () => {
  await inShop(async (page) => {
    await openFinance(page)
    // l'esempio finto: l'ultimo dei 3 clienti non ha preso il riso
    const reason = finance(page).getByRole('listitem').filter({ hasText: 'Prezzo troppo alto' })
    await reason.getByRole('button', { name: 'Portami lì', exact: true }).click()
    await field(page, 'Riso').waitFor()
    assert.equal(await field(page, 'Riso').evaluate((box) => document.activeElement === box), true)
    await page.keyboard.type('2,5')
    assert.equal(await written(page, 'Riso'), '2,5')
    await page.keyboard.press('Escape')
    // la volta dopo è una pagina come le altre: la riga non si sceglie più da sola
    await tab(page, 'Magazzino').click()
    await tab(page, 'Prezzi').click()
    await field(page, 'Riso').waitFor()
    assert.equal(await tablet(page).getByRole('textbox').evaluateAll((all) => all.includes(document.activeElement as HTMLElement)), false)
  }, 'show=full')
})

test('SO-02, SC-82: un prezzo alzato resta, dopo aver salvato e ricaricato la pagina', async () => {
  await withNewGame(async (page) => {
    await createGame(page, 'Via Roma')
    await openPrices(page)
    await press(page, 'Alza il prezzo: Riso')
    await press(page, 'Alza il prezzo: Riso')
    const saved = nextSave(page)
    await show(page, false)
    await saved
    await show(page, true)
    await page.reload()
    await button(page, 'Continua').click()
    await button(page, 'Prodotti').click()
    await tab(page, 'Prezzi').click()
    await field(page, 'Riso').waitFor()
    assert.deepEqual([await read(page, 'Riso'), await back(page, 'Riso').count()], [['2,00 €', '3,00 €', '3,20 €', 'guadagni +1,20 €'], 1])
  })
})
