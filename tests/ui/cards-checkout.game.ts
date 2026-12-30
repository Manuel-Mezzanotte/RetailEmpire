// La scheda di una cassa con «Servi» (capitolo 8, SC-59): con i due esempi, tre clienti che aspettano e una cassa appena montata, senza buste; con le
// regole finte; e con quelle vere nella partita pronta `first-line`, dalla fila al primo scontrino.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { LINE, openCard } from './cards-tools'
import { cutWhenLonger, hardToRead, resize, settled, tooSmall, where, whereStill } from './looking'
import { button, inShop, lines } from './shop-page'
import { card, SMALLEST, USUAL } from './states'

const openCheckout = (page: Page, english = false): Promise<string[]> => openCard(page, english ? 'Checkout 1' : 'Cassa 1', 9, 9)
/** I pulsanti blu: la mossa che ci si aspetta, e mai più di uno (AS-28). */
const blue = (page: Page): Promise<string[]> => card(page).getByRole('button').evaluateAll((all) => all.filter((one) => getComputedStyle(one).backgroundImage.includes('rgb(61, 150, 245)')).map((one) => (one as HTMLElement).innerText))

test('SC-59: di una cassa si leggono la fila, da quanto aspetta il primo, chi serve, le buste e gli scontrini; è blu «Servi» se c’è la fila e nessuno la serve, «Rifornisci» se mancano le buste', async () => {
  await inShop(async (page) => {
    assert.deepEqual(await openCheckout(page), [
      'Cassa 1', '!!', '3 in fila', 'da 4 minuti', 'Non serve nessuno', '340', 'su 500', '38', 'Scontrini oggi',
      'Servi', 'Rifornisci', 'Sposta', 'Prima finisci la fila', 'Vendi',
    ])
    assert.deepEqual(await blue(page), ['Servi'])
  }, 'show=full')
  await inShop(async (page) => {
    assert.deepEqual(await openCheckout(page), [
      'Cassa 1', 'Nessuno in fila', 'Mancano le buste', '!!', '0', 'su 500', '0', 'Scontrini oggi',
      'Rifornisci', 'Servi', 'Sposta', 'Pagato 600 €', 'Vendi',
    ])
    assert.deepEqual(await blue(page), ['Rifornisci'])
  }, 'show=empty')
})

test('SC-57 e SC-59: senza la fila «Servi» è una tessera piccola: premendola si spegne, si legge «Ci stai andando» e poi «Ci sei tu», e nessun pulsante si sposta', async () => {
  await inShop(async (page) => {
    // lo si manda a prendere delle penne: la cassa resta senza nessuno
    await openCard(page, 'Gondola doppia piccola 1', 4, 5)
    await button(page, 'Rifornisci').click()
    await card(page).getByText('Ci stai già portando la merce.').waitFor()
    await page.keyboard.press('Space')
    // quanto basta perché sia già lontano: due minuti di gioco
    await page.waitForTimeout(2_500)
    await openCheckout(page)
    const all = async () => [await whereStill(card(page)), ...await Promise.all(['Servi', 'Rifornisci', 'Sposta', 'Vendi'].map((name) => where(button(page, name))))], before = await all()
    await button(page, 'Servi').click()
    for (const says of ['Ci stai andando', 'Ci sei tu']) {
      await card(page).getByText(says, { exact: true }).waitFor({ timeout: 30_000 })
      assert.deepEqual([await button(page, 'Servi').isEnabled(), await all()], [false, before], says)
    }
  })
})

test('SC-59, SC-57 e SC-165: con la fila e nessuno alla cassa Invio preme «Servi»; il proprietario ci va e serve: la fila si accorcia, gli scontrini crescono, le buste calano, e la scheda non si muove', async () => {
  await inShop(async (page) => {
    const read = await openCheckout(page)
    assert.match(read[2], /^[2-9] in fila$/)
    assert.match(read[3], /^da \d+ minut[oi]$/)
    assert.deepEqual(read.slice(4), ['Non serve nessuno', '100', 'su 500', '0', 'Scontrini oggi', 'Servi', 'Rifornisci', 'Sposta', 'Prima finisci la fila', 'Vendi'])
    const all = async () => [await whereStill(card(page)), await where(card(page).getByText('su 500')), await where(button(page, 'Rifornisci')), await where(button(page, 'Vendi'))], before = await all()
    await page.keyboard.press('Enter')
    await card(page).getByText('Ci stai andando.', { exact: true }).waitFor()
    // ci sta andando qualcuno: sopra non si avvisa più, e non si legge due volte la stessa cosa
    assert.deepEqual([await card(page).getByText('Non serve nessuno').count(), await card(page).getByText('Ci stai andando').count()], [0, 1])
    await page.keyboard.press('Space')
    await card(page).getByText('Ci sei tu.', { exact: true }).waitFor({ timeout: 30_000 })
    await card(page).getByText('99', { exact: true }).waitFor({ timeout: 60_000 })
    await page.keyboard.press('Space')
    assert.match((await lines(card(page))).join(' '), /99 su 500 1 Scontrino oggi Ci sei tu\./)
    assert.deepEqual(await all(), before, 'la scheda si è mossa da sola')
  }, LINE)
})

test('SC-59: se premendo «Rifornisci» la cassa resta senza nessuno, si legge subito, ma «Servi» compare solo quando il puntatore se n’è andato dai pulsanti', async () => {
  await inShop(async (page) => {
    await openCheckout(page)
    await page.keyboard.press('Enter')
    await card(page).getByText('Ci stai andando.', { exact: true }).waitFor()
    await page.keyboard.press('Escape')
    await openCheckout(page)
    const restock = button(page, 'Rifornisci'), before = await whereStill(restock)
    await restock.click()
    await card(page).getByText('Non serve nessuno').waitFor()
    assert.deepEqual([await where(restock), await button(page, 'Servi').count()], [before, 0])
    await page.mouse.move(600, 300)
    await button(page, 'Servi').waitFor()
    assert.deepEqual(await blue(page), ['Servi'])
  }, LINE)
})

test('PA-33, SC-59: con «Fermati» a metà di uno scontrino si legge che lo si sta finendo, e la scheda non si muove; appena i soldi sono entrati, che non si fa niente', async () => {
  // in inglese, e nella finestra più piccola: sono le frasi più lunghe
  await inShop(async (page) => {
    await page.mouse.move(4, USUAL.height / 2)
    await button(page, 'English').click()
    await openCheckout(page, true)
    await page.keyboard.press('Enter')
    await page.keyboard.press('Space')
    await card(page).getByText('You’re here.', { exact: true }).waitFor({ timeout: 30_000 })
    // il primo della fila è davanti alla cassa: lo scontrino comincia subito, e dura più di due secondi
    await openCard(page, 'You', 8, 9)
    await page.setViewportSize(SMALLEST)
    const hands = card(page).getByText('Empty hands', { exact: true }), before = await whereStill(hands), money = page.locator('header').first().getByText(/^€[\d,.]+$/), had = await money.innerText()
    assert.deepEqual((await lines(card(page))).slice(0, 4), ['You', 'You’re serving', 'Checkout 1', 'Empty hands'])
    await button(page, 'Stop').click()
    const finishing = card(page).getByText('You’re finishing the receipt', { exact: true })
    await finishing.waitFor()
    // smettere ha già smesso: il pulsante non c'è più
    assert.deepEqual([await where(hands), await button(page, 'Stop').count(), await money.innerText()], [before, 0, had])
    await card(page).getByText('You’re not doing anything', { exact: true }).waitFor({ timeout: 30_000 })
    assert.notEqual(await money.innerText(), had)
  }, LINE)
})

test('SC-171 e SC-183: nella scheda di una cassa niente è troppo piccolo, si legge male o si taglia, nella finestra più piccola e nelle due lingue', async () => {
  for (const english of [false, true]) await inShop(async (page) => {
    if (english) {
      await page.mouse.move(4, USUAL.height / 2)
      await button(page, 'English').click()
    }
    const read = await openCheckout(page, english)
    assert.equal(read[4], english ? 'Nobody is serving' : 'Non serve nessuno')
    await resize(page, SMALLEST)
    await settled(page)
    assert.deepEqual([await tooSmall(page), await cutWhenLonger(page), await hardToRead(page)], [[], [], []])
    // ci sta tutta senza scorrere
    assert.ok(await card(page).evaluate((one) => [one, ...one.querySelectorAll('*')].every((node) => node.scrollHeight <= node.clientHeight + 1 || getComputedStyle(node).overflowY !== 'auto')))
  }, 'show=full')
})
