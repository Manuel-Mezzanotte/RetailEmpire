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

test('SC-59: di una cassa si leggono la fila, da quanto aspetta il primo, gli scontrini di oggi e le buste; è blu «Servi» se c’è la fila e nessuno la serve, «Rifornisci» se mancano le buste', async () => {
  await inShop(async (page) => {
    assert.deepEqual(await openCheckout(page), [
      'Cassa 1', 'Non serve nessuno: 3 clienti aspettano.', 'In fila', '3', 'Il primo aspetta da', '4 minuti', 'Scontrini di oggi', '38', 'Buste', '340 su 500',
      'Servi', 'Rifornisci', 'Sposta', 'Prima finisci la fila', 'Vendi',
    ])
    assert.deepEqual(await blue(page), ['Servi'])
  }, 'show=full')
  await inShop(async (page) => {
    assert.deepEqual(await openCheckout(page), [
      'Cassa 1', 'Qui mancano le buste di carta.', 'In fila', '0', 'Il primo aspetta da', '—', 'Scontrini di oggi', '0', 'Buste', '0 su 500',
      'Rifornisci', 'Servi', 'Sposta', 'Pagato 600 €', 'Vendi',
    ])
    assert.deepEqual(await blue(page), ['Rifornisci'])
  }, 'show=empty')
})

test('SC-57 e SC-59: «Servi» manda il proprietario alla cassa; al suo posto si legge «Ci stai andando.» e poi «Ci sei tu.», e ciò che si legge sopra non si sposta', async () => {
  await inShop(async (page) => {
    // lo si manda a prendere delle penne: la cassa resta senza nessuno
    await openCard(page, 'Gondola doppia piccola 1', 4, 5)
    await button(page, 'Rifornisci').click()
    await card(page).getByText('Ci stai già portando la merce.').waitFor()
    await page.keyboard.press('Space')
    // quanto basta perché sia già lontano: due minuti di gioco
    await page.waitForTimeout(2_500)
    assert.deepEqual((await openCheckout(page)).slice(8, 12), ['Buste', '340 su 500', 'Servi', 'Rifornisci'])
    // senza la fila «Servi» è uno dei pulsanti piccoli: la riga che ne prende il posto comincia dov'era lui (SC-57)
    const before = await whereStill(button(page, 'Buste')), pressing = await where(button(page, 'Servi'))
    await button(page, 'Servi').click()
    for (const says of ['Ci stai andando.', 'Ci sei tu.']) {
      const line = card(page).getByText(says, { exact: true })
      await line.waitFor({ timeout: 30_000 })
      assert.deepEqual([await button(page, 'Servi').count(), (await where(card(page).locator('.tile').filter({ hasText: says }))).y, await where(button(page, 'Buste'))], [0, pressing.y, before], says)
    }
    assert.equal((await lines(card(page)))[1], 'Tutto a posto.')
  })
})

test('SC-59, SC-57 e SC-165: con la fila e nessuno alla cassa Invio preme «Servi»; il proprietario ci va e serve: la fila si accorcia, gli scontrini crescono, le buste calano, e la scheda non si muove', async () => {
  await inShop(async (page) => {
    const read = await openCheckout(page), waiting = Number(read[3])
    assert.ok(waiting >= 2, read.join())
    assert.match(read[5], /^\d+ minut[oi]$/)
    assert.deepEqual([read[1], ...read.slice(6)], [
      `Non serve nessuno: ${waiting} clienti aspettano.`, 'Scontrini di oggi', '0', 'Buste', '100 su 500', 'Servi', 'Rifornisci', 'Sposta', 'Prima finisci la fila', 'Vendi',
    ])
    assert.deepEqual(await blue(page), ['Servi'])
    const all = async () => [await whereStill(card(page)), await where(button(page, 'Buste')), await where(button(page, 'Rifornisci')), await where(button(page, 'Vendi'))], before = await all()
    await page.keyboard.press('Enter')
    await card(page).getByText('Ci stai andando.', { exact: true }).waitFor()
    // ci sta andando qualcuno: la prima riga non avvisa più
    assert.equal((await lines(card(page)))[1], 'Tutto a posto.')
    await page.keyboard.press('Space')
    await card(page).getByText('Ci sei tu.', { exact: true }).waitFor({ timeout: 30_000 })
    await card(page).getByText('99 su 500').waitFor({ timeout: 60_000 })
    await page.keyboard.press('Space')
    const after = await lines(card(page))
    assert.deepEqual([after.slice(6, 10), after[10]], [['Scontrini di oggi', '1', 'Buste', '99 su 500'], 'Ci sei tu.'])
    assert.deepEqual(await all(), before, 'la scheda si è mossa da sola')
  }, LINE)
})

test('SC-59: se mentre si guarda una cassa resta senza nessuno, la prima riga lo dice e ciò che c’è sotto non si sposta', async () => {
  await inShop(async (page) => {
    await openCheckout(page)
    await page.keyboard.press('Enter')
    await card(page).getByText('Ci stai andando.', { exact: true }).waitFor()
    // riaprendola non ha ancora detto altro che «Tutto a posto.»: la frase che arriva è più lunga
    await page.keyboard.press('Escape')
    await openCheckout(page)
    await resize(page, SMALLEST)
    const says = async (): Promise<string> => (await lines(card(page)))[1], facts = async () => [await whereStill(button(page, 'Buste')), await where(card(page).getByText('In fila', { exact: true }))], before = await facts()
    assert.equal(await says(), 'Tutto a posto.')
    await button(page, 'Rifornisci').click()
    await button(page, 'Servi').waitFor()
    assert.match(await says(), /^Non serve nessuno: \d+ clienti aspettano\.$/)
    assert.deepEqual(await facts(), before)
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
    const hands = card(page).getByText('In your hands', { exact: true }), before = await whereStill(hands), money = page.locator('header').first().getByText(/^€[\d,.]+$/), had = await money.innerText()
    assert.equal((await lines(card(page)))[1], 'You’re serving: Checkout 1.')
    await button(page, 'Stop').click()
    const finishing = card(page).getByText('You’re finishing the receipt: Checkout 1.', { exact: true }).last()
    await finishing.waitFor()
    // smettere ha già smesso: il pulsante non c'è più
    assert.deepEqual([await where(hands), await button(page, 'Stop').count(), await money.innerText()], [before, 0, had])
    await card(page).getByText('You’re not doing anything.', { exact: true }).waitFor({ timeout: 30_000 })
    assert.deepEqual(await where(hands), before)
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
    assert.equal(read[1], english ? 'Nobody is serving: 3 customers are waiting.' : 'Non serve nessuno: 3 clienti aspettano.')
    await resize(page, SMALLEST)
    await settled(page)
    assert.deepEqual([await tooSmall(page), await cutWhenLonger(page), await hardToRead(page)], [[], [], []])
    // ci sta tutta senza scorrere
    assert.ok(await card(page).evaluate((one) => [one, ...one.querySelectorAll('*')].every((node) => node.scrollHeight <= node.clientHeight + 1 || getComputedStyle(node).overflowY !== 'auto')))
  }, 'show=full')
})
